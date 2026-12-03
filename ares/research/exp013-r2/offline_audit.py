"""Independent post-hoc audit: no controller invocation or oracle feedback."""
import csv,math,statistics,sys
from pathlib import Path
ARMS=('epoll','poll','pool','steal')
POLS=('cold','warm','no_transfer','full')
# Student t df=9, simultaneous Bonferroni 95% family across four comparators.
T=3.1109348231794756
for d in map(Path,sys.argv[1:]):
 s=list(csv.DictReader((d/'ablation.csv').open()));rows=[];groups={};total=0
 for f in sorted((d/'raw').glob('*.csv')):
  for r in csv.DictReader(f.open()):
   key=(r['case'],r['seed'],r['policy']);i=int(r['step']);n,ex,cool,fb,arm=groups.get(key,(0,0,0,0,0));e=int(r['explore']);a=int(r['arm']);c=int(r['cooldown']);b=int(r['fallbacks']);assert i==n+1 and 0<=a<4 and e in (0,1);ex+=e;assert ex<=i//10
   assert int(r['switch'])==int(i>1 and a!=arm)
   if cool:assert a==0 and e==0 and int(r['cooldown_before_outcome'])==cool-1
   if b>fb:assert b==fb+1 and c==12
   assert abs(float(r['adjusted'])-float(r['actual'])-(int(r['decision_ns'])+int(r['obs_ns'])+int(r['knowledge_ns']))/1e9)<1e-12
   groups[key]=(i,ex,c,b,a);total+=1
 for case in sorted({x['case'] for x in s}):
  for pol in POLS:
   z=[x for x in s if x['case']==case and x['policy']==pol];assert len(z)==10
   for arm in ARMS:
    ds=[100*(float(x['adaptive'])/float(x[arm])-1) for x in z];m=statistics.mean(ds);h=T*statistics.stdev(ds)/math.sqrt(10);rows.append(dict(case=case,policy=pol,static=arm,mean_pct=m,ci95_simultaneous_low_pct=m-h,ci95_simultaneous_high_pct=m+h,wins=sum(v<0 for v in ds)))
 with (d/'pairwise_simultaneous.csv').open('w',newline='') as f:w=csv.DictWriter(f,fieldnames=list(rows[0]));w.writeheader();w.writerows(rows)
 print(d.name,'offline decision audit',total,'PASS')
 for case in sorted({x['case'] for x in rows}):
  z=[x for x in rows if x['case']==case and x['policy']=='full'];print(case,[(x['static'],round(x['mean_pct'],3),round(x['ci95_simultaneous_high_pct'],3)) for x in z])
