#include "parser.inc"
#include <pthread.h>
#include <stdatomic.h>
#include <fcntl.h>
#include <poll.h>
#include <sys/epoll.h>
#include <sys/resource.h>
#include <sys/time.h>
#include <time.h>
#include <dirent.h>
#include <inttypes.h>
#define MAXC 24u
#define WORKERS 4u
#define WIN 16384u
#ifndef SEED
#define SEED 2303u
#endif
#define MAXREQ 16u
static void ck(int ok,const char *s){if(!ok){fprintf(stderr,"FAIL: %s errno=%d\n",s,errno);exit(1);}}
#include "aegis_guard.inc"
#include "strategos_sched.inc"
#include "metis_control.inc"
struct counts { uint64_t recv_calls,send_calls,waits,mods,clock_calls,rx_again,tx_again,short_write,inject,pauses,resumes,dead,peer,req,bytes_in,bytes_out,retain_ns,fault_trace,admission_exp,rx_exp,tx_exp,queue_ns,tick_reuses; };
struct conn { int fd,done,close_after,active; size_t pos,len; unsigned char in[WIN]; struct tx tx; struct parser p; struct metrics m; struct counts c; uint64_t accepted,admission_due,req_due,tx_due,rng,tick; struct work_budget budget; uint64_t turns,yields,last_turn,max_work,max_req,max_ops; struct metis_trace trace; };
struct client { unsigned id,requests,ok,fast; int fd; struct sockaddr_in addr; uint64_t lat[MAXREQ]; size_t bytes; };
static struct conn con[MAXC];static struct client clients[MAXC];
static unsigned nc,nreq;static int model,scenario,guarded,listener,policy;static _Atomic unsigned opened,closed;static pthread_barrier_t gate;static unsigned created;static uint64_t loop_waits,loop_mods,loop_clocks,max_scan_ns;
static const char *models[]={"blocking","thread","pool","poll","epoll","steal"};
static const char *scenarios[]={"churn","pipeline","burst","slow","fault","write-timeout","queue-timeout","idle-admission"};
static const char request[]="POST /echo HTTP/1.1\r\nHost: x\r\nContent-Length: 4\r\n\r\nARES";
static const char final_request[]="POST /echo HTTP/1.1\r\nHost: x\r\nContent-Length: 4\r\nConnection: close\r\n\r\nARES";
static char long_request[8300],long_final[8300];
static uint64_t ns(void){struct timespec t;ck(clock_gettime(CLOCK_MONOTONIC,&t)==0,"clock");return (uint64_t)t.tv_sec*UINT64_C(1000000000)+(uint64_t)t.tv_nsec;}
/* mode 0 = single RX deadline from admission; mode 1 = phased/fresh; mode 2 = phased/tick. */
static uint64_t raw_clock(struct conn *c){c->c.clock_calls++;return ns();}
static uint64_t gtime(struct conn *c){if(guarded==2){ck(c->tick!=0,"clock tick initialized");c->c.tick_reuses++;return c->tick;}return raw_clock(c);}
static void turn(struct conn *c){if(guarded==2)c->tick=raw_clock(c);}
static uint64_t loop_tick(void){if(guarded!=2)return 0;loop_clocks++;return ns();}
static void use_tick(struct conn *c,uint64_t tick){if(guarded==2)c->tick=tick;}
static int slow_case(void){return scenario==3||scenario==6||scenario==7;}
static int burst_case(void){return scenario==2||scenario==5;}
static uint64_t rx_budget(void){return slow_case()?150000000u:2000000000u;}
static uint64_t tx_budget(void){return (slow_case()||scenario==5)?250000000u:2000000000u;}
static uint64_t admission_budget(void){return (scenario==6||scenario==7)?30000000u:slow_case()?1500000000u:3000000000u;}
/* Timers are independent: a partial next request may coexist with pending TX. */
static int due_reason(const struct conn *c,uint64_t now){if(!c->active&&c->admission_due&&now>=c->admission_due)return 1;if(c->req_due&&now>=c->req_due)return 2;if(c->tx_due&&now>=c->tx_due)return 3;return 0;}

static void sleep_ms(long ms){struct timespec t={ms/1000,(ms%1000)*1000000};while(nanosleep(&t,&t)<0&&errno==EINTR){}}
static unsigned fd_count(void){DIR *d=opendir("/proc/self/fd");ck(d!=NULL,"fd snapshot");unsigned n=0;struct dirent *e;while((e=readdir(d)))if(strcmp(e->d_name,".")&&strcmp(e->d_name,".."))n++;ck(closedir(d)==0,"closedir");return n;}
static int sock(void){int fd=socket(AF_INET,SOCK_STREAM,0);ck(fd>=0,"socket");atomic_fetch_add(&opened,1);return fd;}
static void shut(int fd){ck(close(fd)==0,"close");atomic_fetch_add(&closed,1);}
static void configure(int fd,int nb){struct timeval tv={3,0};int b=4096;ck(setsockopt(fd,SOL_SOCKET,SO_RCVTIMEO,&tv,sizeof tv)==0,"recv timeout");ck(setsockopt(fd,SOL_SOCKET,SO_SNDTIMEO,&tv,sizeof tv)==0,"send timeout");ck(setsockopt(fd,SOL_SOCKET,SO_SNDBUF,&b,sizeof b)==0,"send buffer");if(nb){int f=fcntl(fd,F_GETFL);ck(f>=0&&fcntl(fd,F_SETFL,f|O_NONBLOCK)==0,"nonblocking");}}
static int send_client(int fd,const char *p,size_t n){while(n){ssize_t k=send(fd,p,n,0);if(k<0&&errno==EINTR)continue;if(k<=0)return 0;p+=k;n-=(size_t)k;}return 1;}
static size_t body_size(void){return burst_case()?60000u:128u;}
static int response(int fd,size_t *bytes){char line[256];size_t n=0;while(n+1<sizeof line){ssize_t k=recv(fd,line+n,1,0);if(k<0&&errno==EINTR)continue;if(k<=0){ck(n==0,"truncated header");return 0;}n++;if(n>=4&&!memcmp(line+n-4,"\r\n\r\n",4))break;}line[n]=0;int status=0;size_t length=0;ck(sscanf(line,"HTTP/1.1 %d",&status)==1&&status==200,"response status");char *cl=strstr(line,"Content-Length: ");ck(cl&&sscanf(cl,"Content-Length: %zu",&length)==1&&length==body_size(),"response length");size_t left=length;char buf[4096];while(left){ssize_t k=recv(fd,buf,left<sizeof buf?left:sizeof buf,0);if(k<0&&errno==EINTR)continue;ck(k>0,"response body");for(ssize_t j=0;j<k;j++)ck(buf[j]=='A',"response content");left-=(size_t)k;}*bytes+=n+length;return 1;}
static void *client_main(void *v){struct client *c=v;int r=pthread_barrier_wait(&gate);ck(r==0||r==PTHREAD_BARRIER_SERIAL_THREAD,"barrier");int fd=sock();c->fd=fd;configure(fd,0);if(burst_case()){int b=8192;ck(setsockopt(fd,SOL_SOCKET,SO_RCVBUF,&b,sizeof b)==0,"client recv buffer");}ck(connect(fd,(struct sockaddr*)&c->addr,sizeof c->addr)==0,"connect");
 if(scenario==7&&!c->fast){sleep_ms(100);shut(fd);return NULL;}
 if(slow_case()&&!c->fast){for(unsigned j=0;j<14;j++){if(!send_client(fd,request+j,1))break;sleep_ms(25);}shut(fd);return NULL;}
 if(scenario==4&&(c->id+SEED)%4==0){(void)send_client(fd,long_request,128);struct linger l={1,0};ck(setsockopt(fd,SOL_SOCKET,SO_LINGER,&l,sizeof l)==0,"linger");shut(fd);return NULL;}
 uint64_t start[MAXREQ];unsigned sent=0;for(unsigned i=0;i<c->requests;i++){const char *p=scenario==4?(i+1==c->requests?long_final:long_request):(i+1==c->requests?final_request:request);start[i]=ns();if(!send_client(fd,p,strlen(p)))break;sent++;}
 if(scenario==5){/* Verify prefix of a possibly incomplete response after real TX timeout. */
  sleep_ms(400);char hdr[128];int hn=snprintf(hdr,sizeof hdr,"HTTP/1.1 200 OK\r\nContent-Length: %zu\r\nConnection: close\r\n\r\n",body_size());ck(hn>0&&(size_t)hn<sizeof hdr,"expected header");unsigned char b[4096];size_t total=0;for(;;){ssize_t k=recv(fd,b,sizeof b,0);if(k<0&&errno==EINTR)continue;ck(k>=0,"drain timeout response");if(!k)break;for(ssize_t j=0;j<k;j++,total++)ck(total<(size_t)hn+body_size()&&b[j]==(unsigned char)(total<(size_t)hn?hdr[total]:'A'),"timeout response prefix");}c->bytes=total;if(total==(size_t)hn+body_size()){c->ok=1;c->lat[0]=ns()-start[0];}shut(fd);return NULL;}
 if(scenario==2)sleep_ms(30);
 for(unsigned i=0;i<sent;i++){if(!response(fd,&c->bytes))break;c->lat[c->ok++]=ns()-start[i];}
 ck(c->ok==c->requests||slow_case(),"missing response");shut(fd);return NULL;}
static void finish(struct conn *c,int why){if(c->done)return;if(why>=1&&why<=3){c->c.dead++;if(why==1)c->c.admission_exp++;if(why==2)c->c.rx_exp++;if(why==3)c->c.tx_exp++;}if(why==4)c->c.peer++;c->c.retain_ns=raw_clock(c)-c->accepted;(void)shutdown(c->fd,SHUT_WR);shut(c->fd);c->done=1;}
static void setup(struct conn *c,unsigned i){int fd;do{fd=accept(listener,NULL,NULL);}while(fd<0&&errno==EINTR);ck(fd>=0,"accept");atomic_fetch_add(&opened,1);c->fd=fd;configure(fd,1);c->accepted=raw_clock(c);c->rng=SEED+i+1;meter=&c->m;sink=CHECKSUM;reset(&c->p);if(guarded==0)c->req_due=deadline(c->accepted,rx_budget());else c->admission_due=deadline(c->accepted,admission_budget());}
static int expired(struct conn *c){uint64_t now=gtime(c);int why=due_reason(c,now);if(why){finish(c,why);return 1;}return 0;}
static int activate(struct conn *c){if(c->active)return 1;uint64_t now=gtime(c);int why=due_reason(c,now);if(why){finish(c,why);return 0;}c->active=1;c->c.queue_ns=now-c->accepted;c->admission_due=0;if(guarded!=0)c->req_due=deadline(now,rx_budget());return 1;}
static size_t need(void){return body_size()+128u;}
static int read_ok(const struct conn *c){return !c->close_after&&!c->tx.paused&&TX_CAP-c->tx.queued>=need();}
static short interest(const struct conn *c){return (short)((read_ok(c)?POLLIN:0)|(c->tx.queued?POLLOUT:0));}
static void prepare(struct conn *c){ck(c->p.state==READY&&c->p.body==4&&c->p.digest==UINT64_C(2060820742570633242),"parser result");unsigned char hdr[128];size_t body=body_size();int n=snprintf((char*)hdr,sizeof hdr,"HTTP/1.1 200 OK\r\nContent-Length: %zu\r\nConnection: %s\r\n\r\n",body,c->p.close?"close":"keep-alive");ck(n>0&&(size_t)n<sizeof hdr&&body+(size_t)n<=TX_CAP-c->tx.queued,"response bound");if(!c->tx.queued)c->tx_due=deadline(gtime(c),tx_budget());put(&c->tx,hdr,(size_t)n);unsigned char block[1024];memset(block,'A',sizeof block);while(body){size_t k=body<sizeof block?body:sizeof block;put(&c->tx,block,k);body-=k;}trace_enqueue(&c->trace,c->c.bytes_out+c->tx.queued,raw_clock(c));c->c.req++;c->close_after=c->p.close;reset(&c->p);if(c->tx.queued>=HIGH&&!c->tx.paused){c->tx.paused=1;c->c.pauses++;}c->req_due=(c->close_after||(guarded!=0&&c->tx.paused))?0:deadline(gtime(c),rx_budget());}
/* Faults apply to BOTH modes. Per accepted slot PRNG; actual scheduling determines operation sequence. */
static int fault(struct conn *c,int tx,size_t *len){if(scenario!=4)return 0;unsigned r=(unsigned)(next_rng(&c->rng)%32u);if(r>=5)return 0;c->c.inject++;c->c.fault_trace=(c->c.fault_trace*UINT64_C(1099511628211))^((uint64_t)r<<48)^((uint64_t)tx<<40)^c->tx.queued^c->p.state;if(r<2)return EINTR;if(r<4)return EAGAIN;if(*len>7)*len=7;return 0;}
static void step(struct conn *c,short ready){if(c->done||!activate(c)||expired(c))return;meter=&c->m;sink=CHECKSUM;
 if(c->tx.queued&&(ready&POLLOUT)){size_t n=TX_CAP-c->tx.head;if(n>c->tx.queued)n=c->tx.queued;n=work_limit(&c->budget,n);size_t asked=n;int f=fault(c,1,&n);work_op(&c->budget);ssize_t k=-1;if(f)errno=f;else{c->c.send_calls++;k=send(c->fd,c->tx.buf+c->tx.head,n,0);}if(k<0){if(errno==EAGAIN||errno==EWOULDBLOCK){if(!f)c->c.tx_again++;}else if(errno!=EINTR){finish(c,4);return;}}else if(k==0){finish(c,4);return;}else{if((size_t)k<asked)c->c.short_write++;drop(&c->tx,(size_t)k);c->c.bytes_out+=(size_t)k;if(trace_pending(&c->trace,c->c.bytes_out))trace_complete(&c->trace,c->c.bytes_out,raw_clock(c));work_bytes(&c->budget,(size_t)k);if(c->tx.paused&&c->tx.queued<=LOW){c->tx.paused=0;c->c.resumes++;if(guarded!=0&&!c->close_after&&!c->req_due)c->req_due=deadline(gtime(c),rx_budget());}if(!c->tx.queued)c->tx_due=0;}}
 if(c->close_after&&!c->tx.queued){finish(c,0);return;}
 if(read_ok(c)&&work_can(&c->budget)&&c->pos==c->len&&(ready&POLLIN)){c->pos=c->len=0;size_t n=work_limit(&c->budget,slow_case()?3u:WIN);int f=fault(c,0,&n);work_op(&c->budget);ssize_t k=-1;if(f)errno=f;else{c->c.recv_calls++;k=recv(c->fd,c->in,n,0);}if(k<0){if(errno==EAGAIN||errno==EWOULDBLOCK){if(!f)c->c.rx_again++;}else if(errno!=EINTR){finish(c,4);return;}}else if(!k){if(c->p.state!=REQUEST_LINE||c->p.len||c->p.cr)eof(&c->p);c->close_after=1;c->req_due=0;if(!c->tx.queued)finish(c,0);return;}else{c->len=(size_t)k;c->c.bytes_in+=(size_t)k;work_bytes(&c->budget,(size_t)k);}}
 while(read_ok(c)&&work_can(&c->budget)&&c->pos<c->len){if(!c->trace.started)c->trace.started=raw_clock(c);size_t k=feed(&c->p,c->in+c->pos,work_limit(&c->budget,c->len-c->pos));work_bytes(&c->budget,k);ck(k>0,"parser progress");c->pos+=k;if(c->p.state==ERROR_STATE){finish(c,4);return;}if(c->p.state==READY){prepare(c);work_req(&c->budget);}}
 if(!c->done&&(ready&(POLLERR|POLLNVAL))){finish(c,4);return;}
}
static int timeout_ms(struct conn *c){uint64_t now=gtime(c),d=c->req_due;if(c->tx_due&&(!d||c->tx_due<d))d=c->tx_due;if(!d)return 1000;if(d<=now)return 0;uint64_t ms=(d-now+999999u)/1000000u;return ms>1000?1000:(int)ms;}
static void *dedicated(void *v){struct conn *c=v;while(!c->done){turn(c);step(c,0);if(c->done)break;struct pollfd p={c->fd,interest(c),0};ck(p.events!=0,"interest");c->c.waits++;int n=poll(&p,1,timeout_ms(c));if(n<0&&errno==EINTR)continue;ck(n>=0,"poll single");turn(c);step(c,(short)(p.revents|((p.revents&POLLHUP)?POLLIN:0)));}return NULL;}
static _Atomic unsigned next_job;
static void *pool_worker(void *v){(void)v;for(;;){unsigned i=atomic_fetch_add(&next_job,1);if(i>=nc)break;dedicated(&con[i]);}return NULL;}
static uint32_t ep_events(short s){return ((s&POLLIN)?EPOLLIN:0u)|((s&POLLOUT)?EPOLLOUT:0u);}
/* One owner per connection. Workers are sharded, not migrated. */
struct shard {unsigned first,stride; uint64_t waits,mods,clocks,sweeps,evictions,adjustments,decisions,decision_ns,windows,recommend_event,recommend_pool; unsigned min_scale,max_scale; uint64_t metis_samples,metis_windows,metis_cost_milli,metis_p99_ns,steals,jobs;};
static struct shard shards[WORKERS];
static uint64_t shard_clock(struct shard *s){s->clocks++;return ns();}
static int rank_conn(const struct conn *c){if(c->tx.paused)return 2;if(c->tx.queued&&c->tx.queued<=4096u)return 0;return 1;}
static void run_turn(struct conn *c,short ready,uint64_t tick,uint64_t round,unsigned scale){
 use_tick(c,tick);work_reset(&c->budget,scale);step(c,ready);c->turns++;c->last_turn=round;
 ck(c->budget.bytes<=c->budget.max_bytes&&c->budget.reqs<=c->budget.max_reqs&&c->budget.ops<=c->budget.max_ops,"strict work budget");
 if(!work_can(&c->budget))c->yields++;
 if(c->budget.bytes>c->max_work)c->max_work=c->budget.bytes;
 if(c->budget.reqs>c->max_req)c->max_req=c->budget.reqs;
 if(c->budget.ops>c->max_ops)c->max_ops=c->budget.ops;
}
struct turn_job {unsigned id;short ready;};
static struct {pthread_mutex_t mu;pthread_cond_t work,done;struct turn_job j[MAXC];unsigned taken[MAXC],n,left,stop;uint64_t tick,round;unsigned scale;uint64_t steals[WORKERS],jobs[WORKERS];pthread_t threads[WORKERS];unsigned ids[WORKERS];} jq;
static void lockq(void){ck(pthread_mutex_lock(&jq.mu)==0,"job lock");}
static void unlockq(void){ck(pthread_mutex_unlock(&jq.mu)==0,"job unlock");}
static void *steal_worker(void *v){unsigned me=*(unsigned*)v;lockq();for(;;){unsigned k=MAXC;while(!jq.stop){for(unsigned pass=0;pass<2&&k==MAXC;pass++)for(unsigned j=0;j<jq.n;j++)if(!jq.taken[j]&&(pass||jq.j[j].id%WORKERS==me)){k=j;break;}if(k!=MAXC)break;ck(pthread_cond_wait(&jq.work,&jq.mu)==0,"job wait");}if(jq.stop)break;
 struct turn_job job=jq.j[k];jq.taken[k]=1;uint64_t tick=jq.tick,round=jq.round;unsigned scale=jq.scale;jq.jobs[me]++;if(job.id%WORKERS!=me)jq.steals[me]++;unlockq();run_turn(&con[job.id],job.ready,tick,round,scale);lockq();ck(jq.left>0,"pending jobs");if(!--jq.left)ck(pthread_cond_signal(&jq.done)==0,"job done");}unlockq();return NULL;}
static void steal_start(void){ck(pthread_mutex_init(&jq.mu,NULL)==0&&pthread_cond_init(&jq.work,NULL)==0&&pthread_cond_init(&jq.done,NULL)==0,"job init");for(unsigned i=0;i<WORKERS;i++){jq.ids[i]=i;ck(pthread_create(&jq.threads[i],NULL,steal_worker,&jq.ids[i])==0,"steal worker");created++;}}
static void steal_batch(const struct turn_job *j,unsigned n,uint64_t tick,uint64_t round,unsigned scale){if(!n)return;lockq();ck(jq.left==0,"barrier");memcpy(jq.j,j,n*sizeof *j);memset(jq.taken,0,sizeof jq.taken);jq.n=jq.left=n;jq.tick=tick;jq.round=round;jq.scale=scale;ck(pthread_cond_broadcast(&jq.work)==0,"job broadcast");while(jq.left)ck(pthread_cond_wait(&jq.done,&jq.mu)==0,"job barrier");jq.n=0;unlockq();}
static void steal_stop(struct shard *s){lockq();jq.stop=1;ck(pthread_cond_broadcast(&jq.work)==0,"stop jobs");unlockq();for(unsigned i=0;i<WORKERS;i++){ck(pthread_join(jq.threads[i],NULL)==0,"steal join");s->steals+=jq.steals[i];s->jobs+=jq.jobs[i];}ck(pthread_cond_destroy(&jq.done)==0&&pthread_cond_destroy(&jq.work)==0&&pthread_mutex_destroy(&jq.mu)==0,"job destroy");}
static void *fair_loop(void *arg){
 struct shard *sh=arg;struct pollfd fds[MAXC];short prev[MAXC]={0},ready[MAXC];int ep=-1;
 struct feedback fb={.scale=100};struct metis_control mc={.scale=100};sh->min_scale=sh->max_scale=100;uint64_t round=0,last_window=shard_clock(sh),old_req=0,old_stress=0;
 if(model==5)steal_start();
 if(model==4){ep=epoll_create1(EPOLL_CLOEXEC);ck(ep>=0,"epoll fair");atomic_fetch_add(&opened,1);}
 for(unsigned i=sh->first;i<nc;i+=sh->stride){fds[i]=(struct pollfd){con[i].fd,POLLIN,0};prev[i]=POLLIN;if(ep>=0){struct epoll_event ev={.events=EPOLLIN,.data.u32=i};ck(epoll_ctl(ep,EPOLL_CTL_ADD,con[i].fd,&ev)==0,"fair epoll add");sh->mods++;}}
 for(;;){uint64_t tick=shard_clock(sh);unsigned live=0;int timeout=10;sh->sweeps++;int immediate=0;uint64_t req=0,stress=0;unsigned backlog=0,paused=0;
  for(unsigned i=sh->first;i<nc;i+=sh->stride){struct conn *c=&con[i];if(!c->done){use_tick(c,tick);if(!c->active&&c->admission_due&&tick>=c->admission_due){finish(c,1);sh->evictions++;}else if(c->active) (void)expired(c);}
   req+=c->c.req;stress+=c->c.dead+c->c.pauses;
   if(c->done){fds[i].fd=-1;continue;}live++;backlog+=(c->pos<c->len);paused+=(c->tx.paused!=0);short e=interest(c);ck(e!=0,"fair interest");fds[i].events=e;fds[i].revents=0;
   if(ep>=0&&e!=prev[i]){struct epoll_event ev={.events=ep_events(e),.data.u32=i};ck(epoll_ctl(ep,EPOLL_CTL_MOD,c->fd,&ev)==0,"fair epoll mod");sh->mods++;prev[i]=e;}
   if(c->active&&read_ok(c)&&c->pos<c->len)immediate=1;
   if(c->active){int t=timeout_ms(c);if(t<timeout)timeout=t;}else if(c->admission_due){uint64_t d=c->admission_due>tick?c->admission_due-tick:0;int t=(int)((d+999999u)/1000000u);if(t<timeout)timeout=t;}
  }
  if(!live)break;
  if(policy==2&&(tick-last_window>=10000000u||req-old_req>=8u)){uint64_t begin=ns();int change=feedback_step(&fb,req-old_req,stress-old_stress,live);sh->decision_ns+=ns()-begin;sh->decisions++;sh->adjustments+=(unsigned)change;sh->windows++;if(fb.prefer_event)sh->recommend_event++;else sh->recommend_pool++;if(fb.scale<sh->min_scale)sh->min_scale=fb.scale;if(fb.scale>sh->max_scale)sh->max_scale=fb.scale;last_window=tick;old_req=req;old_stress=stress;}
  if(policy==3&&(tick-last_window>=10000000u||req-old_req>=8u)){uint64_t begin=ns(),samples[MAXC*MAXREQ];size_t count=0;
   for(unsigned i=sh->first;i<nc;i+=sh->stride){struct metis_trace *t=&con[i].trace;while(t->observed<t->completed){ck(count<MAXC*MAXREQ,"sample capacity");samples[count++]=t->lat[t->observed++];}}
   unsigned old=mc.scale;metis_step(&mc,samples,count,tick-last_window,stress-old_stress,live,backlog,paused);fb.scale=mc.scale;sh->metis_samples+=count;sh->metis_windows+=count>=8;if(count>=8){if(mc.cost_milli>sh->metis_cost_milli)sh->metis_cost_milli=mc.cost_milli;if(mc.p99_ns>sh->metis_p99_ns)sh->metis_p99_ns=mc.p99_ns;}sh->decision_ns+=ns()-begin;sh->decisions++;sh->adjustments+=(old!=mc.scale);if(mc.scale<sh->min_scale)sh->min_scale=mc.scale;if(mc.scale>sh->max_scale)sh->max_scale=mc.scale;last_window=tick;old_req=req;old_stress=stress;}
  memset(ready,0,sizeof ready);sh->waits++;
  if(ep>=0){struct epoll_event ev[MAXC];int n=epoll_wait(ep,ev,MAXC,immediate?0:timeout);if(n<0&&errno==EINTR)continue;ck(n>=0,"fair epoll wait");for(int j=0;j<n;j++){uint32_t e=ev[j].events;ready[ev[j].data.u32]=(short)(((e&(EPOLLIN|EPOLLHUP))?POLLIN:0)|((e&EPOLLOUT)?POLLOUT:0)|((e&EPOLLERR)?POLLERR:0));}}
  else{struct pollfd compact[MAXC];unsigned ids[MAXC],nfd=0;for(unsigned i=sh->first;i<nc;i+=sh->stride)if(!con[i].done){compact[nfd]=fds[i];ids[nfd++]=i;}int n=poll(compact,nfd,immediate?0:timeout);if(n<0&&errno==EINTR)continue;ck(n>=0,"fair poll");for(unsigned j=0;j<nfd;j++)ready[ids[j]]=(short)(compact[j].revents|((compact[j].revents&POLLHUP)?POLLIN:0));}
  tick=shard_clock(sh);round++;unsigned used[MAXC]={0};struct turn_job jobs[MAXC];unsigned nj=0;
  for(;;){unsigned best=MAXC;uint64_t age=0;int rank=3;for(unsigned i=sh->first;i<nc;i+=sh->stride){struct conn *c=&con[i];if(used[i]||c->done||(!ready[i]&&!(c->active&&read_ok(c)&&c->pos<c->len)))continue;uint64_t a=round-c->last_turn;int r=rank_conn(c);if(best==MAXC||a>age||(a==age&&r<rank)){best=i;age=a;rank=r;}}if(best==MAXC)break;
   struct conn *c=&con[best];used[best]=1;use_tick(c,tick);if(!c->active&&c->admission_due&&tick>=c->admission_due){finish(c,1);sh->evictions++;continue;}if(model==5){jobs[nj++]=(struct turn_job){best,ready[best]};}else run_turn(c,ready[best],tick,round,fb.scale);
  }
  if(model==5)steal_batch(jobs,nj,tick,round,fb.scale);
 }
 if(model==5)steal_stop(sh);
 if(ep>=0)shut(ep);
 return NULL;
}
static void fair_server(void){unsigned workers=model==2?WORKERS:1u;pthread_t ts[WORKERS];for(unsigned i=0;i<workers;i++){shards[i].first=i;shards[i].stride=workers;if(workers==1)fair_loop(&shards[i]);else{ck(pthread_create(&ts[i],NULL,fair_loop,&shards[i])==0,"fair worker");created++;}}if(workers>1)for(unsigned i=0;i<workers;i++)ck(pthread_join(ts[i],NULL)==0,"fair join");for(unsigned i=0;i<workers;i++){loop_waits+=shards[i].waits;loop_mods+=shards[i].mods;loop_clocks+=shards[i].clocks;}}
static void *server(void *v){(void)v;pthread_t ts[MAXC];for(unsigned i=0;i<nc;i++)setup(&con[i],i);if(policy){fair_server();return NULL;}if(model==0){for(unsigned i=0;i<nc;i++)dedicated(&con[i]);}else if(model==1){for(unsigned i=0;i<nc;i++){ck(pthread_create(&ts[i],NULL,dedicated,&con[i])==0,"thread");created++;}for(unsigned i=0;i<nc;i++)ck(pthread_join(ts[i],NULL)==0,"join");}else if(model==2){for(unsigned i=0;i<WORKERS;i++){ck(pthread_create(&ts[i],NULL,pool_worker,NULL)==0,"pool");created++;}for(unsigned i=0;i<WORKERS;i++)ck(pthread_join(ts[i],NULL)==0,"join pool");}else{int ep=-1;struct pollfd fds[MAXC];short prev[MAXC];if(model==4){ep=epoll_create1(EPOLL_CLOEXEC);ck(ep>=0,"epoll");atomic_fetch_add(&opened,1);}for(unsigned i=0;i<nc;i++){prev[i]=POLLIN;fds[i]=(struct pollfd){con[i].fd,POLLIN,0};if(ep>=0){struct epoll_event ev={.events=EPOLLIN,.data.u32=i};ck(epoll_ctl(ep,EPOLL_CTL_ADD,con[i].fd,&ev)==0,"epoll add");loop_mods++;}}
 for(;;){unsigned live=0;int timeout=1000;uint64_t tick=loop_tick();for(unsigned i=0;i<nc;i++){struct conn *c=&con[i];if(!c->done){use_tick(c,tick);step(c,0);}if(c->done){fds[i].fd=-1;continue;}live++;short s=interest(c);ck(s!=0,"event interest");fds[i].events=s;if(ep>=0&&s!=prev[i]){struct epoll_event ev={.events=ep_events(s),.data.u32=i};ck(epoll_ctl(ep,EPOLL_CTL_MOD,c->fd,&ev)==0,"epoll mod");loop_mods++;prev[i]=s;}int t=timeout_ms(c);if(t<timeout)timeout=t;}if(!live)break;if(guarded==2){uint64_t fresh=loop_tick();uint64_t span=fresh-tick;if(span>max_scan_ns)max_scan_ns=span;timeout=1000;for(unsigned i=0;i<nc;i++)if(!con[i].done){use_tick(&con[i],fresh);int t=timeout_ms(&con[i]);if(t<timeout)timeout=t;}}loop_waits++;if(ep<0){int n=poll(fds,nc,timeout);if(n<0&&errno==EINTR)continue;ck(n>=0,"poll");tick=loop_tick();for(unsigned i=0;i<nc;i++)if(fds[i].revents&&!con[i].done){use_tick(&con[i],tick);step(&con[i],(short)(fds[i].revents|((fds[i].revents&POLLHUP)?POLLIN:0)));}}else{struct epoll_event ev[MAXC];int n=epoll_wait(ep,ev,MAXC,timeout);if(n<0&&errno==EINTR)continue;ck(n>=0,"epoll wait");tick=loop_tick();for(int j=0;j<n;j++){uint32_t e=ev[j].events;short s=(short)(((e&(EPOLLIN|EPOLLHUP))?POLLIN:0)|((e&EPOLLOUT)?POLLOUT:0)|((e&EPOLLERR)?POLLERR:0));use_tick(&con[ev[j].data.u32],tick);step(&con[ev[j].data.u32],s);}}}if(ep>=0)shut(ep);}return NULL;}
static int cmp(const void *a,const void *b){uint64_t x=*(const uint64_t*)a,y=*(const uint64_t*)b;return (x>y)-(x<y);}
static double pct(uint64_t *a,size_t n,unsigned p){return n?a[(n*p+99)/100-1]/1000.0:0;}
static void build_long(char *buf,int last){int n=snprintf(buf,8300,"POST /echo HTTP/1.1\r\nHost: x\r\nX-Large: ");ck(n>0,"header");memset(buf+n,'x',8170);n+=8170;int k=snprintf(buf+n,8300-(size_t)n,"\r\nTransfer-Encoding: chunked\r\n%s\r\n2\r\nAR\r\n2\r\nES\r\n0\r\n\r\n",last?"Connection: close\r\n":"");ck(k>0&&(size_t)(n+k)<8300,"long request");}
static int selftest(void){struct conn c={0};c.admission_due=150;ck(due_reason(&c,149)==0&&due_reason(&c,150)==1,"admission boundary");c.active=1;c.admission_due=0;c.req_due=300;c.tx_due=200;ck(due_reason(&c,199)==0&&due_reason(&c,200)==3,"independent TX");c.tx_due=0;ck(due_reason(&c,299)==0&&due_reason(&c,300)==2,"RX boundary");c.req_due=0;ck(due_reason(&c,UINT64_MAX)==0,"disarmed");ck(deadline(UINT64_MAX-1,5)==UINT64_MAX,"saturating deadline");struct work_budget b;work_reset(&b,50);ck(work_limit(&b,99999)==8192,"quantum clamp");work_bytes(&b,8192);ck(!work_can(&b),"budget exhaustion");struct feedback f={.scale=100};ck(feedback_step(&f,0,3,24)&&f.scale==85&&f.prefer_event,"feedback without completions");for(unsigned i=0;i<10;i++)(void)feedback_step(&f,0,3,24);ck(f.scale==50,"floor");for(unsigned i=0;i<10;i++)(void)feedback_step(&f,8,0,2);ck(f.scale==100&&!f.prefer_event,"recovery");uint64_t sample[384];for(size_t i=0;i<384;i++)sample[i]=i+1;ck(metis_p99(sample,384)==381&&metis_p99(sample,8)==8,"p99 ranks");struct metis_control mc={.scale=100};uint64_t stressed[8];for(unsigned i=0;i<8;i++)stressed[i]=100000000u;metis_step(&mc,stressed,8,10000000u,8,24,0,4);ck(mc.scale==100,"hysteresis holds");metis_step(&mc,stressed,8,10000000u,8,24,0,4);ck(mc.scale==85&&mc.p99_ns==100000000u,"contextual reduction");uint64_t healthy[8];for(unsigned i=0;i<8;i++)healthy[i]=1000;metis_step(&mc,healthy,8,100000u,0,8,1,0);ck(mc.scale==85,"regime dwell");metis_step(&mc,healthy,8,100000u,0,8,1,0);ck(mc.scale==95,"contextual recovery");puts("PASS: phase, budget, reactive feedback, p99 ranks, contextual hysteresis and recovery");return 0;}
int main(int argc,char **argv){if(argc==2&&!strcmp(argv[1],"--selftest"))return selftest();ck(argc==4,"usage exp009 MODEL 2-5 POLICY 1-3 SCENARIO 0-7");model=atoi(argv[1]);policy=atoi(argv[2]);guarded=2;scenario=atoi(argv[3]);ck((model>=2&&model<=5)&&policy>=1&&policy<=3&&scenario>=0&&scenario<8,"args");alarm(10);ck(signal(SIGPIPE,SIG_IGN)!=SIG_ERR,"signal");nc=scenario==1?8u:burst_case()?12u:scenario==4?16u:MAXC;nreq=scenario==1?16u:scenario==4?2u:1u;build_long(long_request,0);build_long(long_final,1);unsigned baseline=fd_count();listener=sock();struct sockaddr_in addr={.sin_family=AF_INET,.sin_addr.s_addr=htonl(INADDR_LOOPBACK)};ck(bind(listener,(struct sockaddr*)&addr,sizeof addr)==0,"bind");ck(listen(listener,MAXC)==0,"listen");socklen_t len=sizeof addr;ck(getsockname(listener,(struct sockaddr*)&addr,&len)==0,"getsockname");ck(pthread_barrier_init(&gate,NULL,nc+1)==0,"barrier init");pthread_t srv,ct[MAXC];ck(pthread_create(&srv,NULL,server,NULL)==0,"server");for(unsigned i=0;i<nc;i++){clients[i]=(struct client){.id=i,.requests=nreq,.addr=addr,.fast=(!slow_case()||((i+SEED)%24u)>=16u)};ck(pthread_create(&ct[i],NULL,client_main,&clients[i])==0,"client thread");}uint64_t start=ns();int r=pthread_barrier_wait(&gate);ck(r==0||r==PTHREAD_BARRIER_SERIAL_THREAD,"barrier main");for(unsigned i=0;i<nc;i++)ck(pthread_join(ct[i],NULL)==0,"client join");ck(pthread_join(srv,NULL)==0,"server join");uint64_t elapsed=ns()-start;shut(listener);ck(pthread_barrier_destroy(&gate)==0,"barrier destroy");ck(atomic_load(&opened)==atomic_load(&closed)&&fd_count()==baseline,"FD balance");uint64_t lat[MAXC*MAXREQ];size_t count=0,bytes=0,peak=0;unsigned started=0;struct counts c={0};for(unsigned i=0;i<nc;i++){ck(con[i].done,"slot reclaimed");started+=(unsigned)con[i].active;for(unsigned j=0;j<clients[i].ok;j++)lat[count++]=clients[i].lat[j];bytes+=clients[i].bytes;if(con[i].tx.peak>peak)peak=con[i].tx.peak;
#define ADD(f) c.f+=con[i].c.f
 ADD(recv_calls);ADD(send_calls);ADD(waits);ADD(clock_calls);ADD(rx_again);ADD(tx_again);ADD(short_write);ADD(inject);ADD(pauses);ADD(resumes);ADD(dead);ADD(peer);ADD(req);ADD(bytes_in);ADD(bytes_out);ADD(retain_ns);ADD(fault_trace);ADD(admission_exp);ADD(rx_exp);ADD(tx_exp);ADD(queue_ns);ADD(tick_reuses);
#undef ADD
 }ck(peak<=TX_CAP&&nc<=MAXC,"budget");if(scenario==5){ck(count+c.tx_exp==nc&&c.bytes_out==bytes,"write deadline accounting");}else if(!slow_case()){size_t expected=scenario==4?24u:(size_t)nc*nreq;ck(count==expected&&c.req==expected&&c.bytes_out==bytes,"accounting");}else{ck(count<=8,"slow accounting");}ck(c.dead==c.admission_exp+c.rx_exp+c.tx_exp,"deadline accounting");if(scenario==6&&!policy&&(model==0||model==2))ck(c.admission_exp>0,"queue deadline observed");qsort(lat,count,sizeof *lat,cmp);struct rusage u;ck(getrusage(RUSAGE_SELF,&u)==0,"rusage");printf("%s,%s,%s,%u,%zu,%.3f,%.3f,%.3f,%.3f,%.3f,%" PRIu64 ",%" PRIu64 ",%" PRIu64 ",%" PRIu64 ",%" PRIu64 ",%" PRIu64 ",%" PRIu64 ",%" PRIu64 ",%" PRIu64 ",%" PRIu64 ",%" PRIu64 ",%" PRIu64 ",%" PRIu64 ",%zu,%u,%u,%ld,%zu,%u,%.3f,%" PRIu64 ",%" PRIu64 ",%" PRIu64 ",%" PRIu64 ",%" PRIu64 ",%.3f,%" PRIu64 ",%" PRIu64 ",%" PRIu64 ",%u",models[model],policy==1?"fixed":policy==2?"reactive":"contextual",scenarios[scenario],nc,count,(double)count*1e9/elapsed,(double)(c.bytes_in+c.bytes_out)*1e9/elapsed/1048576.0,pct(lat,count,50),pct(lat,count,95),pct(lat,count,99),c.clock_calls+loop_clocks,c.recv_calls,c.send_calls,c.waits+loop_waits,loop_mods,c.pauses,c.resumes,c.dead,c.peer,c.rx_again,c.tx_again,c.short_write,c.inject,peak,atomic_load(&opened),atomic_load(&closed),u.ru_maxrss,sizeof(struct conn),created,(double)c.retain_ns/nc/1e6,c.req,c.fault_trace,c.admission_exp,c.rx_exp,c.tx_exp,(double)c.queue_ns/(started?started:1)/1e6,c.tick_reuses,loop_clocks,max_scan_ns,started);
 uint64_t turns=0,yields=0,work=0,reqmax=0,ops=0,sweeps=0,evicts=0,adj=0,decisions=0,dns=0,event=0,pool=0,samples=0,windows=0,steals=0,jobs=0,cost=0,tail=0;unsigned minscale=100,maxscale=100;
 for(unsigned i=0;i<nc;i++){turns+=con[i].turns;yields+=con[i].yields;if(con[i].max_work>work)work=con[i].max_work;if(con[i].max_req>reqmax)reqmax=con[i].max_req;if(con[i].max_ops>ops)ops=con[i].max_ops;}
 for(unsigned i=0;i<(model==2?WORKERS:1u);i++){struct shard *z=&shards[i];sweeps+=z->sweeps;evicts+=z->evictions;adj+=z->adjustments;decisions+=z->decisions;dns+=z->decision_ns;event+=z->recommend_event;pool+=z->recommend_pool;samples+=z->metis_samples;windows+=z->metis_windows;steals+=z->steals;jobs+=z->jobs;if(z->metis_cost_milli>cost)cost=z->metis_cost_milli;if(z->metis_p99_ns>tail)tail=z->metis_p99_ns;if(z->min_scale&&z->min_scale<minscale)minscale=z->min_scale;if(z->max_scale>maxscale)maxscale=z->max_scale;}
 printf(",%" PRIu64 ",%" PRIu64 ",%" PRIu64 ",%" PRIu64 ",%" PRIu64 ",%" PRIu64 ",%" PRIu64 ",%" PRIu64 ",%" PRIu64 ",%" PRIu64 ",%u,%u,%" PRIu64 ",%" PRIu64 ",%" PRIu64 ",%" PRIu64 ",%" PRIu64 ",%" PRIu64 ",%" PRIu64 ",%" PRIu64 "\n",turns,yields,work,reqmax,ops,sweeps,evicts,adj,decisions,dns,minscale,maxscale,event,pool,samples,windows,steals,jobs,cost,tail);return 0;}
