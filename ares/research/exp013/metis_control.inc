/* Bounded, server-side service latency: first parsed byte to response handed to TCP.
 * This is not client-observed latency or remote delivery confirmation. */
struct metis_trace {uint64_t started,end[MAXREQ],start[MAXREQ],lat[MAXREQ];unsigned queued,completed,observed;};
static void trace_enqueue(struct metis_trace *t,uint64_t end,uint64_t now){ck(t->queued<MAXREQ,"trace capacity");t->end[t->queued]=end;t->start[t->queued++]=t->started?t->started:now;t->started=0;}
static int trace_pending(const struct metis_trace *t,uint64_t sent){return t->completed<t->queued&&sent>=t->end[t->completed];}
static void trace_complete(struct metis_trace *t,uint64_t sent,uint64_t now){while(trace_pending(t,sent)){unsigned i=t->completed++;ck(now>=t->start[i],"monotonic sample");t->lat[i]=now-t->start[i];}}
struct metis_control {unsigned scale,regime,streak,dwell;uint64_t cost_milli,p99_ns;};
/* Nearest-rank p99 for at most 384 observations: keep the four largest.
 * No qsort or heap allocation on the observation path. */
static uint64_t metis_p99(const uint64_t *samples,size_t n){ck(n>0&&n<=384,"p99 sample bounds");size_t k=n-(n*99+99)/100+1;uint64_t top[4]={0};ck(k<=4,"p99 rank");for(size_t i=0;i<n;i++){uint64_t v=samples[i];for(size_t j=0;j<k;j++)if(v>top[j]){uint64_t old=top[j];top[j]=v;v=old;}}return top[k-1];}
static void metis_step(struct metis_control *c,uint64_t *samples,size_t n,uint64_t elapsed,uint64_t stress,unsigned live,unsigned backlog,unsigned paused){
 /* Regimes derive from observed backlog, pause and deadline events, not scenario IDs.
    Cost targets are engineering choices, not learned optima. */
 unsigned regime=(paused||stress)?2u:backlog?1u:0u;
 if(regime!=c->regime){c->regime=regime;c->streak=0;c->dwell=0;}
 c->dwell++;
 if(n>=8&&elapsed){c->p99_ns=metis_p99(samples,n);double p99=(double)c->p99_ns/1000.0;double rate=(double)n*1e9/(double)elapsed;double target_p99=regime==2?50000.0:2000.0;double target_rate=regime==2?500.0:10000.0;
 double tail=p99/target_p99, throughput=target_rate/(rate>1.0?rate:1.0);if(tail>10)tail=10;if(throughput>10)throughput=10;
 double pressure=(double)stress/(double)(n+live+1);if(pressure>1)pressure=1;
 double cost=0.5*tail+0.3*throughput+0.2*pressure;c->cost_milli=(uint64_t)(cost*1000.0);
 int reduce=regime==2&&cost>0.65;int increase=regime!=2&&cost<0.55;
 if(reduce||increase){c->streak++;if(c->streak>=2&&c->dwell>=2){if(reduce)c->scale=c->scale>65?c->scale-15:50;else c->scale=c->scale<90?c->scale+10:100;c->streak=0;c->dwell=0;}}else c->streak=0;
 }else if(stress>=2&&live>1&&regime==2){/* sparse windows can use pressure, never a fabricated p99 */if(++c->streak>=2&&c->dwell>=2){c->scale=c->scale>65?c->scale-15:50;c->streak=0;c->dwell=0;}}else c->streak=0;
}
