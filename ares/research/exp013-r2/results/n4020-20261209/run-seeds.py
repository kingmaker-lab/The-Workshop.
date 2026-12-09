import csv, os, statistics as st, subprocess, signal, time, sys
from pathlib import Path
r=Path.cwd()
sensor=Path('/sys/class/thermal/thermal_zone7/temp')
assert sensor.with_name('type').read_text().strip()=='x86_pkg_temp'
def temp(): return int(sensor.read_text())/1000
def mem(): return int(next(x.split()[1] for x in Path('/proc/meminfo').read_text().splitlines() if x.startswith('MemAvailable:')))
peak=temp()
deadline=time.monotonic()+300
code="""import os
from pathlib import Path
f=Path('evaluate.py').resolve()
s=f.read_text()
s=s.replace("else {'C4':12}","else {os.environ['ARES_CASE']:40}").replace("seeds=SEEDS if not args.quick else SEEDS[:1]","seeds=(int(os.environ['ARES_SEED']),)")
s=s.replace("for s in SEEDS)","for s in (int(os.environ['ARES_SEED']),))")
exec(compile(s,str(f),'exec'),{'__file__':str(f),'__name__':'__main__','os':os})"""
def run(args, env=None):
 global peak
 proc=subprocess.Popen(args,env=env,start_new_session=True)
 try:
  while proc.poll() is None:
   t=temp(); peak=max(t,peak)
   if t>=85 or mem()<220000 or time.monotonic()>=deadline:
    why='thermal' if t>=85 else 'low_memory' if mem()<220000 else 'budget'
    print('GUARD',why,t,mem(),flush=True)
    os.killpg(proc.pid,signal.SIGTERM)
    try: proc.wait(timeout=2)
    except subprocess.TimeoutExpired:
     os.killpg(proc.pid,signal.SIGKILL)
     proc.wait()
    return 125
   time.sleep(.20)
  return proc.returncode
 finally:
  if proc.poll() is None:
   os.killpg(proc.pid,signal.SIGKILL); proc.wait()
def summarize(case,seed):
 d=sorted((r/'results/runs').glob('*_live_*'))[-1]
 dec=list(csv.DictReader((d/'ablation.csv').open()))
 net=list(csv.DictReader((d/'live_tcp.csv').open()))
 assert len(net)==320 and all(int(x['fd_open'])==int(x['fd_close']) for x in net)
 full=next(x for x in dec if x['policy']=='full')
 def view(arm):
  z=[x for x in net if x['policy']==arm]
  p=[float(x['p99_us']) for x in z]
  return round(st.median(p),2)
 fixed=','.join(f"{a}:{float(full[a]):.6f}" for a in ('epoll','poll','pool','steal'))
 print(f"STUDY {case} seed={seed} windows=40 engines={len(net)} replies={sum(int(x['req_ok']) for x in net)} fd={sum(int(x['fd_open']) for x in net)} minfixed={full['best_seed_static']} fixed={fixed} adaptive={float(full['adaptive']):.6f} p99_batch_median_us full={view('full')} poll={view('poll')} epoll={view('epoll')} temp={temp()} peak={peak}",flush=True)
def main():
 if temp()>75 or mem()<400000:
  print('start guard:',temp(),mem(),flush=True)
  return
 if run(['make','r2-gcc']) or run(['./r2-gcc','test']):
  print('build/test unavailable',flush=True); return
 n=0
 for case in ('C4','C3'):
  for seed in range(2303,2323,2):
   if time.monotonic()>=deadline:
    print('time budget reached',flush=True); return
   while temp()>72 and time.monotonic()<deadline:time.sleep(2)
   if time.monotonic()>=deadline or mem()<300000:
    print('between-seed guard:',temp(),mem(),flush=True); return
   if not (r/f'engine-{seed}').exists() and run(['make',f'engine-{seed}']):
    print('engine build stopped',seed,flush=True); return
   status=run([sys.executable,'-c',code,'live'],env=dict(os.environ,ARES_CASE=case,ARES_SEED=str(seed)))
   if status:
    print('sequence stopped',case,seed,status,flush=True);return
   summarize(case,seed)
   n+=1
   time.sleep(.75)
 print('COMPLETED',n,flush=True)
main()
