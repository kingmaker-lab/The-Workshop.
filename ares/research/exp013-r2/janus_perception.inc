#define DIM 4u
#define REGIMES 3u
typedef struct { double x[DIM]; bool latency_valid; } sample_t;
typedef struct { double center[REGIMES][DIM], scale[DIM]; double alpha,k,h; unsigned warm,confirm; } config_t;
typedef struct { double mean,var,ref,pos,neg; unsigned n; } tracker_t;
typedef struct { config_t cfg; tracker_t tr[DIM]; unsigned seen,regime,candidate,streak; bool ready; } observer_t;
typedef struct { unsigned regime; bool alarm,changed,ready; } result_t;
static bool valid(const sample_t *s) {
    for(size_t j=0;j<DIM;j++) if(!isfinite(s->x[j]) || s->x[j]<0.0 || s->x[j]>1e9) return false;
    return s->x[2]<=1.0 && s->x[3]<=1.0;
}
static void features(const sample_t *s,double x[DIM]) {
    x[0]=log1p(s->x[0]); x[1]=log1p(s->x[1]); x[2]=s->x[2]; x[3]=s->x[3];
}
static void init(observer_t *o,const config_t *c) { memset(o,0,sizeof *o);o->cfg=*c; }
static bool tracker_step(tracker_t *t,double x,const config_t *c,double scale,bool armed) {
    if(!t->n) { t->mean=t->ref=x;t->n=1;return false; }
    if(t->n<UINT_MAX) t->n++;
    double d=x-t->mean;
    t->mean+=c->alpha*d;
    t->var=(1-c->alpha)*(t->var+c->alpha*d*d);
    if(!armed) {t->ref=t->mean;t->pos=t->neg=0;return false;}
    double z=(x-t->ref)/scale;
    t->pos=fmax(0,t->pos+z-c->k);t->neg=fmax(0,t->neg-z-c->k);
    return t->pos>=c->h || t->neg>=c->h;
}
static result_t observe(observer_t *o,const sample_t *s) {
    double x[DIM];features(s,x); bool alarm=false; unsigned best=0;double bestd=INFINITY;
    bool armed=o->seen>=o->cfg.warm;
    for(size_t j=0;j<DIM;j++) if(j!=0||s->latency_valid) {
        if(tracker_step(&o->tr[j],x[j],&o->cfg,o->cfg.scale[j],armed)) alarm=true;
    }
    if(o->seen<UINT_MAX)o->seen++;
    if(alarm) for(size_t j=0;j<DIM;j++) {o->tr[j].ref=o->tr[j].mean;o->tr[j].pos=o->tr[j].neg=0;}
    for(unsigned r=0;r<REGIMES;r++) {
        double d=0;
        for(size_t j=0;j<DIM;j++) if((j!=0||s->latency_valid)&&o->tr[j].n) {
            double z=(o->tr[j].mean-o->cfg.center[r][j])/o->cfg.scale[j];d+=z*z;
        }
        if(d<bestd){bestd=d;best=r;}
    }
    bool changed=false;
    if(o->seen>=o->cfg.warm) {
        if(!o->ready){o->regime=best;o->candidate=best;o->streak=0;o->ready=true;}
        else if(best==o->regime){o->streak=0;o->candidate=best;}
        else {if(o->candidate!=best){o->candidate=best;o->streak=0;}if(++o->streak>=o->cfg.confirm){o->regime=best;o->streak=0;changed=true;}}
    }
    return (result_t){o->regime,alarm,changed,o->ready};
}
