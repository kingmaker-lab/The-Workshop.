#ifndef ARGONAUT_H
#define ARGONAUT_H
#include <stdbool.h>
#include <stdint.h>
#include <stddef.h>
#define ARMS 4u
#define REGIMES 3u
#define DIM 4u
typedef struct { double x[DIM]; bool latency_valid; } sample_t;
typedef struct { double center[REGIMES][DIM],scale[DIM],alpha,k,h; unsigned warm,confirm; } config_t;
typedef struct { double mean,var,ref,pos,neg; unsigned n; } tracker_t;
typedef struct { config_t cfg; tracker_t tr[DIM]; unsigned seen,regime,candidate,streak; bool ready; } observer_t;
typedef struct { unsigned regime; bool alarm,changed,ready; } result_t;
void init(observer_t *,const config_t *);
result_t observe(observer_t *,const sample_t *);
bool valid(const sample_t *);
struct moment { double w,mean,m2,w2; };
struct knowledge {struct moment prior,real,transfer; unsigned pulls;};
typedef enum { COLD,WARM,NO_TRANSFER,FULL } policy_t;
struct loop {observer_t o; struct knowledge k[REGIMES][ARMS]; unsigned steps,explores,exploits,changes,cooldown,fallbacks,forget,transfer,arm,context; bool ready; double risk; policy_t policy;};
uint64_t ns(void);
void add(struct moment *,double);
void setup(struct loop *,const config_t *,policy_t);
void prior(struct loop *,unsigned,unsigned,double);
unsigned select_arm(struct loop *,bool *);
void update(struct loop *,unsigned,double);
result_t perceive(struct loop *,const sample_t *,uint64_t *);
#endif
