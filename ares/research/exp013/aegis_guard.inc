#define TX_CAP 65536u
#define HIGH 49152u
#define LOW 16384u
struct tx { unsigned char buf[TX_CAP]; size_t head,tail,queued,peak; int paused; };
static void put(struct tx *t,const unsigned char *p,size_t n){
    ck(n<=TX_CAP-t->queued,"TX capacity");
    size_t first=TX_CAP-t->tail;if(first>n)first=n;
    memcpy(t->buf+t->tail,p,first);memcpy(t->buf,p+first,n-first);
    t->tail=(t->tail+n)%TX_CAP;t->queued+=n;if(t->queued>t->peak)t->peak=t->queued;
}
static void drop(struct tx *t,size_t n){ck(n<=t->queued,"TX consume");t->head=(t->head+n)%TX_CAP;t->queued-=n;}
static uint64_t next_rng(uint64_t *s){uint64_t x=*s;x^=x<<13;x^=x>>7;x^=x<<17;return *s=x;}
static uint64_t deadline(uint64_t now,uint64_t span){return UINT64_MAX-now<span?UINT64_MAX:now+span;}
