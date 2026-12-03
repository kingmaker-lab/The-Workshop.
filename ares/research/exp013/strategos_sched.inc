/* Budget covers bytes read, fed and written; generation copies are not charged. */
struct work_budget {size_t max_bytes,max_reqs,max_ops,bytes,reqs,ops;int enabled;};
static void work_reset(struct work_budget *b,unsigned scale){ck(scale>=50&&scale<=125,"scale");*b=(struct work_budget){16384u*scale/100u,4u*scale/100u,8u,0,0,0,1};}
static int work_can(const struct work_budget *b){return !b->enabled||(b->bytes<b->max_bytes&&b->reqs<b->max_reqs&&b->ops<b->max_ops);}
static size_t work_limit(const struct work_budget *b,size_t n){if(!b->enabled)return n;size_t left=b->max_bytes-b->bytes;return n<left?n:left;}
static void work_bytes(struct work_budget *b,size_t n){if(b->enabled)b->bytes+=n;}
static void work_req(struct work_budget *b){if(b->enabled)b->reqs++;}
static void work_op(struct work_budget *b){if(b->enabled)b->ops++;}
struct feedback {unsigned scale,healthy;int prefer_event;};
static int feedback_step(struct feedback *f,uint64_t req,uint64_t stress,unsigned live){unsigned old=f->scale;/* pressure assessed even without completions */
 if(stress>req/4u+1u){f->scale=f->scale>65?f->scale-15:50;f->healthy=0;f->prefer_event=1;}
 else if(!stress&&req){if(++f->healthy>=2){f->scale=f->scale<90?f->scale+10:100;f->healthy=0;}if(live<=4)f->prefer_event=0;}
 else if(live>4)f->prefer_event=1;
 return old!=f->scale;}
