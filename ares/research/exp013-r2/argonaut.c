#define _POSIX_C_SOURCE 200809L
#include "argonaut.h"
#include <math.h>
#include <stdlib.h>
#include <time.h>
#include <assert.h>
#include <string.h>
uint64_t ns(void){struct timespec t;if(clock_gettime(CLOCK_MONOTONIC,&t))abort();return (uint64_t)t.tv_sec*1000000000u+(uint64_t)t.tv_nsec;}
void add(struct moment *m,double x){double d=x-m->mean;m->w+=1;m->w2+=1;m->mean+=d/m->w;m->m2+=d*(x-m->mean);}
static void scale(struct moment *m,double f){m->w*=f;m->w2*=f*f;m->m2*=f;if(m->w<1e-12)*m=(struct moment){0};}
static struct moment merge(struct moment a,struct moment b){if(!a.w)return b;if(!b.w)return a;double w=a.w+b.w,d=b.mean-a.mean;return (struct moment){w,a.mean+d*b.w/w,a.m2+b.m2+d*d*a.w*b.w/w,a.w2+b.w2};}
static struct moment combined(struct knowledge *k){return merge(merge(k->prior,k->real),k->transfer);}
static double error(struct moment m){if(m.w<8||m.w2<=0)return INFINITY;double n=m.w*m.w/m.w2,df=m.w-m.w2/m.w;if(n<8||df<=0)return INFINITY;return 2*sqrt(fmax(0,m.m2/df)/n);}
static void transition(struct loop *c,unsigned from,unsigned to){for(unsigned a=0;a<ARMS;a++){struct knowledge *k=&c->k[to][a];scale(&k->real,.96);scale(&k->prior,.96);struct moment src=c->k[from][a].real;if(c->policy==FULL && src.w>=2){scale(&src,fmin(.25,2/src.w));k->transfer=src;}else k->transfer=(struct moment){0};}c->forget++;if(c->policy==FULL)c->transfer++;}
unsigned select_arm(struct loop *c,bool *explore){*explore=false;if(!c->ready)return 0;if(c->cooldown){--c->cooldown;return 0;}unsigned r=c->context,least=1;for(unsigned a=2;a<ARMS;a++)if(c->k[r][a].pulls<c->k[r][least].pulls)least=a;if(c->explores<(c->steps+1)/10&&c->k[r][least].pulls<16){++c->explores;*explore=true;return least;}struct moment b=combined(&c->k[r][0]);double lower=b.mean-error(b),best=lower-.0001;unsigned arm=0;for(unsigned a=1;a<ARMS;a++){struct moment m=combined(&c->k[r][a]);double u=m.mean+error(m);/* transferred evidence does not qualify on its own */if(c->k[r][a].real.w+c->k[r][a].prior.w>=8&&u<best){best=u;arm=a;}}if(arm)++c->exploits;return arm;}
void update(struct loop *c,unsigned a,double cost){struct knowledge *k=&c->k[c->context][a];struct moment base=combined(&c->k[c->context][0]);if(a&&base.w){c->risk+=fmax(0,cost-base.mean);if(c->risk>=.2){c->risk=0;c->cooldown=12;c->fallbacks++;}}scale(&k->prior,.96);scale(&k->transfer,.96);add(&k->real,cost);k->pulls++;c->steps++;assert(c->explores<=c->steps/10);}

void setup(struct loop *c,const config_t *cfg,policy_t p){memset(c,0,sizeof *c);c->policy=p;init(&c->o,cfg);c->ready=p==COLD||p==WARM;}
void prior(struct loop *c,unsigned r,unsigned a,double cost){if(c->policy==COLD)return;if(c->policy==WARM)r=0;add(&c->k[r][a].prior,cost);}
result_t perceive(struct loop *c,const sample_t *s,uint64_t *knowledge){if(c->policy==COLD||c->policy==WARM)return (result_t){0,false,false,true};result_t v=observe(&c->o,s);uint64_t t=ns();if(v.changed)transition(c,c->context,v.regime);c->context=v.regime;c->ready=v.ready;*knowledge+=ns()-t;return v;}
