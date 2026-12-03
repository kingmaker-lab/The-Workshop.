#!/usr/bin/env python3
"""R2: causal controller subprocesses; offline comparator, no labels in protocol."""
import argparse,csv,datetime,hashlib,math,os,random,statistics,subprocess,time
from pathlib import Path
R=Path(__file__).resolve().parent
ARMS=('epoll','poll','pool','steal'); IDS=(4,3,2,5); POL=('cold','warm','no_transfer','full')
SEEDS=tuple(range(2303,2323,2)); CASES={'C1':600,'C2':1200,'C3':1200,'C4':120}
HEADER=(R/'../exp009/matrix.sh').read_text().split("printf '",1)[1].split("\\n'",1)[0].split(',')[:-1]
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def write(p,rows):
 if rows:
  with p.open('w',newline='') as f:w=csv.DictWriter(f,fieldnames=list(rows[0]));w.writeheader();w.writerows(rows)
def workload(case,i,n,seed):
 if case=='C1':return 0,False,i in (n//4,n//4+1,n//2)
 if case=='C4':return (2 if i in (n//2,n//2+1) else 0),False,False
 if i<n//5:return 0,False,i in (n//10,n//10+1)
 if case=='C2':return (1 if seed%4==3 else 2),False,False
 if i<3*n//5:return (1 if seed%4==3 else 2),False,False
 return 0,True,False
def synthetic(r,a,rng,drift,jitter,case):
 p,t,b,d=[(1000,90000,.01,.01),(700,45,.01,.66),(31000,380,.9,.01)][r]
 p*=math.exp(rng.gauss(0,.12));t*=math.exp(rng.gauss(0,.12));b=min(1,max(0,b+rng.gauss(0,.015)));d=min(1,max(0,d+rng.gauss(0,.015)))
 m=[[.010,.014,.019,.023],[.32,.24,.18,.27],[.075,.048,.09,.10]][r][a]
 if drift:m=[.011,.017,.024,.026][a]
 if case=='C4':m=[1,1.001,1.002,1.003][a]*([.010,.32,.075][r])
 if jitter:p*=5;t*=.35;m*=1.3
 return max(.00001,m*(1+rng.gauss(0,.025))),[p,t,b,d,1]
def live(seed,r,a):
 t=time.monotonic_ns();v=subprocess.check_output([str(R/f'engine-{seed}'),str(IDS[a]),'1',str([1,3,2][r])],text=True,timeout=10).strip().split(',');wall=time.monotonic_ns()-t
 if len(v)!=len(HEADER):raise RuntimeError('engine schema mismatch')
 x=dict(zip(HEADER,v));n=int(x['req_ok']);expected=[128,8,12][r];assert n==expected and x['fd_open']==x['fd_close'];con=int(x['connections']);cost=n/max(float(x['req_s']),1e-9)+float(x['p99_us'])/1e6+.1*max(0,expected-n)
 return cost,[float(x['p99_us']),float(x['req_s']),min(1,int(x['pause'])/con),min(1,int(x['deadline_closed'])/con),1],wall,x
class Controller:
 def __init__(self,exe,policy,cfg,prior):
  self.p=subprocess.Popen([str(exe),policy,str(cfg),str(prior)],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True,bufsize=1)
  s=self.p.stdout.readline().strip().split(',');assert s[0]=='READY';self.load=int(s[1]);self.ex=0;self.cool=0;self.fb=0
 def choose(self,i):
  a,e,ctx,ready,sw,dec,cool=map(int,self.p.stdout.readline().split(','));self.ex+=e;assert 0<=a<4 and self.ex<=i//10
  if self.cool:assert a==0 and e==0 and cool==self.cool-1
  return a,e,ctx,ready,sw,dec,cool
 def observe(self,s,c):
  self.p.stdin.write(' '.join(map(str,[*s,c]))+'\n');self.p.stdin.flush();reg,alarm,sw,obs,know,fb,exploits,cool=map(int,self.p.stdout.readline().split(','));assert fb in (self.fb,self.fb+1)
  if fb>self.fb:assert cool==12
  self.fb=fb;self.cool=cool;return reg,alarm,sw,obs,know,fb,exploits,cool
 def close(self):
  self.p.stdin.close();self.p.stdout.read();self.p.stdout.close();assert self.p.wait(timeout=10)==0

def main():
 ap=argparse.ArgumentParser();ap.add_argument('dataset',choices=['synthetic','live']);ap.add_argument('--exe',default='r2-gcc');ap.add_argument('--quick',action='store_true');args=ap.parse_args();exe=(R/args.exe).resolve();kind=args.dataset
 sha=subprocess.check_output(['git','rev-parse','--short','HEAD'],cwd=R,text=True).strip() if (R/'../../.git').exists() else 'no-git'
 rid=datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%S.%fZ')+'_'+sha+'_'+kind+('_quick' if args.quick else '')+'_'+str(os.getpid());out=R/'results/runs'/rid;raw=out/'raw';raw.mkdir(parents=True,exist_ok=False)
 subprocess.run(['sha256sum','-c','hashes.sha256'],cwd=R,check=True,stdout=(out/'input_check.log').open('w'))
 cfg=R/'fixtures'/('synthetic-config.txt' if kind=='synthetic' else 'historical-config.txt');prior=R/'fixtures'/('synthetic-priors.txt' if kind=='synthetic' else 'live-priors.txt');cal=sum(float(l.split()[2]) for l in prior.read_text().splitlines());files=[exe,cfg,prior,R/'hashes.sha256',R/'parser.inc',R/'evaluate.py',R/'../exp013/exp009.c']
 if kind=='live':files.extend(R/f'engine-{s}' for s in SEEDS)
 manifest={str(p.relative_to(R)) if p.is_relative_to(R) else str(p):digest(p) for p in files};(out/'run_inputs.sha256').write_text(''.join(f'{h}  {p}\n' for p,h in manifest.items()))
 cases=CASES if kind=='synthetic' else {'C4':12};seeds=SEEDS if not args.quick else SEEDS[:1];summ=[];allrows=[];phys=[]
 for case,N in cases.items():
  for seed in seeds:
   n=min(N,60) if args.quick else N;rng=random.Random(seed+10000*int(case[1:]));controllers={p:Controller(exe,p,cfg,prior) for p in POL};rows=[]
   try:
    for i in range(n):
     r,drift,jitter=workload(case,i,n,seed);choices={p:c.choose(i+1) for p,c in controllers.items()}
     if kind=='synthetic':
      outcomes=[synthetic(r,a,rng,drift,jitter,case) for a in range(4)];static=[v[0] for v in outcomes];actual={p:(*outcomes[z[0]],0) for p,z in choices.items()}
     else:
      order=list(ARMS)+list(POL);rng.shuffle(order);result={}
      for pol in order:
       a=ARMS.index(pol) if pol in ARMS else choices[pol][0];cost,s,wall,x=live(seed,r,a);result[pol]=(cost,s,wall);phys.append(dict(case=case,seed=seed,step=i+1,policy=pol,arm=a,wall_ns=wall,**x))
      static=[result[p][0] for p in ARMS];actual={p:result[p] for p in POL}
     for p,c in controllers.items():
      a,e,ctx,ready,sw,dec,cool0=choices[p];cost,s,wall=actual[p];reg,alarm,rs,obs,know,fb,exploits,cool=c.observe(s,cost);over=(dec+obs+know)/1e9
      rows.append(dict(case=case,seed=seed,step=i+1,policy=p,truth=r,drift=int(drift),jitter=int(jitter),arm=a,explore=e,inferred_before=ctx,ready=ready,switch=sw,regime_after=reg,alarm=alarm,regime_switch=rs,obs_ns=obs,knowledge_ns=know,decision_ns=dec,overhead_s=over,fallbacks=fb,exploits=exploits,cooldown_before_outcome=cool0,cooldown=cool,actual=cost,adjusted=cost+over,actual_wall_ns=wall,**dict(zip(ARMS,static))))
   finally:
    for c in controllers.values():c.close()
   write(raw/f'{case}-{seed}.csv',rows);allrows.extend(rows)
   for p,c in controllers.items():
    z=[x for x in rows if x['policy']==p];tot={a:sum(x[a] for x in z) for a in ARMS};best=min(tot,key=tot.get);load=c.load/1e9;d=[x['adjusted']-x[best] for x in z];summ.append(dict(case=case,seed=seed,policy=p,steps=n,**tot,best_seed_static=best,oracle=sum(min(x[a] for a in ARMS) for x in z),adaptive=sum(x['adjusted'] for x in z)+load,prior_load_ns=c.load,prior_full_cost=0 if p=='cold' else cal,net_seed_best=sum(d)+load,regret_seed_best=sum(max(0,x) for x in d)+load,explores=sum(x['explore'] for x in z),exploits=z[-1]['exploits'],switches=sum(x['switch'] for x in z),fallbacks=z[-1]['fallbacks'],regime_switches=sum(x['regime_switch'] for x in z),wrong_ready=sum(x['ready'] and x['truth']!=x['inferred_before'] for x in z),control_ns=sum(x['obs_ns']+x['knowledge_ns']+x['decision_ns'] for x in z),control_p99_ns=sorted(x['obs_ns']+x['knowledge_ns']+x['decision_ns'] for x in z)[math.ceil(.99*n)-1]))
   print(kind,case,seed,'ok',flush=True)
 write(out/'ablation.csv',summ);write(out/'live_tcp.csv',phys)
 conf=[];regret=[]
 for case in cases:
  z=[x for x in summ if x['case']==case and x['policy']=='full'];global_best=min(ARMS,key=lambda a:sum(x[a] for x in z))
  for p in POL:
   q=[x for x in summ if x['case']==case and x['policy']==p];diffs=[x['adaptive']-x[global_best] for x in q];pct=[100*d/x[global_best] for d,x in zip(diffs,q)];mean=statistics.mean(pct);half=2.262157*statistics.stdev(pct)/math.sqrt(len(pct)) if len(pct)==10 else float('nan');conf.append(dict(case=case,policy=p,best_global_static=global_best,seeds=len(q),mean_delta_pct=mean,ci95_low_pct=mean-half,ci95_high_pct=mean+half,wins=sum(d<0 for d in diffs),net_total=sum(diffs),net_with_full_calibration=sum(diffs)+sum(x['prior_full_cost'] for x in q),net_epoll=sum(x['adaptive']-x['epoll'] for x in q),explores=sum(x['explores'] for x in q),exploits=sum(x['exploits'] for x in q),switches=sum(x['switches'] for x in q),fallbacks=sum(x['fallbacks'] for x in q)))
   for x in q:
    zz=[v for v in allrows if v['case']==case and v['seed']==x['seed'] and v['policy']==p];regret.append(dict(case=case,seed=x['seed'],policy=p,best_global_static=global_best,positive_regret=sum(max(0,v['adjusted']-v[global_best]) for v in zz)+x['prior_load_ns']/1e9,net=x['adaptive']-x[global_best]))
 write(out/'confidence.csv',conf);write(out/'regret.csv',regret)
 for p,h in manifest.items():assert digest(R/p)==h
 with (out/'audit.log').open('w') as f:f.write(f'PASS input hashes before/after; {len(allrows)} decisions, {len(phys)} TCP executions; exploration prefixes and cooldown audited; FDs opened/closed {sum(int(x["fd_open"]) for x in phys)}/{sum(int(x["fd_close"]) for x in phys)}; HTTP responses {sum(int(x["req_ok"]) for x in phys)}\n')
 print('RUN',out,flush=True)
if __name__=='__main__':main()
