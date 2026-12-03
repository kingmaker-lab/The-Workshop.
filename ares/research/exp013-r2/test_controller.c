#define _POSIX_C_SOURCE 200809L
#include "argonaut.h"
#include <assert.h>
#include <math.h>
#include <pthread.h>
#include <stdio.h>
#include <string.h>
#include <errno.h>

static config_t config(void) {
    return (config_t){.center={{6.9247,11.3915,.0157,.0150},{6.5316,3.8422,.0150,.6637},{10.3448,5.9390,.9022,.0172}},
                      .scale={1.7124,3.1819,.4181,.3052}, .alpha=.4,.k=.25,.h=3,.warm=12,.confirm=2};
}
static void *worker(void *raw) {
    unsigned *result=raw;
    config_t cfg=config();struct loop c;setup(&c,&cfg,FULL);
    for(unsigned r=0;r<REGIMES;r++)for(unsigned a=0;a<ARMS;a++)for(unsigned n=0;n<16;n++)prior(&c,r,a,.1+.02*a);
    for(unsigned i=0;i<600;i++){
        sample_t s=i<200||i>=400?(sample_t){{1000,90000,.01,.01},true}:(sample_t){{700,45,.01,.66},true};
        bool e=false;unsigned a=select_arm(&c,&e);assert(a<ARMS);
        update(&c,a,a?.35:.1);uint64_t k=0;(void)perceive(&c,&s,&k);
        assert(c.explores<=c.steps/10);
    }
    assert(c.forget==2&&c.transfer==2&&c.fallbacks>0&&c.context==0);
    *result=1;return NULL;
}
static int launch(unsigned fail_at) {
    pthread_t t[4];unsigned done[4]={0};unsigned created=0;int err=0;
    for(;created<4;created++){
        int rc=created==fail_at?EAGAIN:pthread_create(&t[created],NULL,worker,&done[created]);
        if(rc){err=rc;break;}
    }
    /* Workers are finite; wait for the ones successfully started. */
    for(unsigned j=0;j<created;j++){int rc=pthread_join(t[j],NULL);if(rc||done[j]!=1)return 1;}
    if(fail_at<4)return !(created==fail_at&&err==EAGAIN);
    return err!=0||created!=4;
}
int main(void){for(unsigned n=0;n<=4;n++)if(launch(n))return 1;
    struct loop c;config_t cfg=config();setup(&c,&cfg,COLD);update(&c,0,.1);update(&c,1,.4);assert(c.cooldown==12&&c.fallbacks==1);
    for(unsigned i=0;i<12;i++){bool e;assert(select_arm(&c,&e)==0&&!e);update(&c,0,.1);assert(c.cooldown==11-i);}
    puts("PASS: FULL observers; 4 simulated partial pthread_create failures; finite fallback cooldown");return 0;}
