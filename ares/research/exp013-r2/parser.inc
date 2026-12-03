#define _POSIX_C_SOURCE 200809L
#include <arpa/inet.h>
#include <errno.h>
#include <signal.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/socket.h>
#include <sys/wait.h>
#include <unistd.h>

/* EXP-003 instrumentation; HTTP validation inherited from EXP-002. */
struct metrics { uint64_t ingress, transport_copy, transport_ops, move_bytes, move_ops, line_copy, line_ops, norm_copy, norm_ops, sink_copy, sink_ops, reset_bytes, wraps, resets, bumps, peak_used, peak_extent; };
static _Thread_local struct metrics *meter;
enum sink_mode { DISCARD, CHECKSUM, COPY };
static _Thread_local enum sink_mode sink;
static _Thread_local unsigned char *sink_buffer;
static const size_t sink_cap = 1024u * 1024u;

#define REQUEST_MAX 2048u
#define LINE_MAX_BYTES 8192u
#define HEADER_MAX 64u
#define HEAD_BYTES_MAX 32768u
#define BODY_MAX (1024u * 1024u)
#define CHUNK_META_MAX 65536u
#define CHUNK_MAX 4096u
#define REQUESTS_MAX 32u

enum state { REQUEST_LINE, HEADERS, FIXED, CHUNK_SIZE, CHUNK_DATA,
             CHUNK_CR, CHUNK_LF, TRAILER_END, READY, ERROR_STATE };
struct parser {
    enum state state;
    unsigned char line[LINE_MAX_BYTES];
    size_t len, header_bytes, chunk_meta, headers, chunks, remaining, body;
    int cr, host, cl, te, close, error;
    const char *reason;
    uint64_t digest;
};
static int fail(struct parser *p, int status, const char *why) {
    p->state = ERROR_STATE; p->error = status; p->reason = why; return -1;
}
static int digit(unsigned char c) { return c >= '0' && c <= '9'; }
static int alpha(unsigned char c) { return (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z'); }
static int token(unsigned char c) {
    return alpha(c) || digit(c) || (c != 0 && strchr("!#$%&'*+-.^_`|~", c) != NULL);
}
static unsigned char lower(unsigned char c) { return c >= 'A' && c <= 'Z' ? (unsigned char)(c+32) : c; }
static int eq(const unsigned char *s, size_t n, const char *v) {
    if (n != strlen(v)) return 0;
    for (size_t i=0;i<n;i++) if (lower(s[i]) != (unsigned char)v[i]) return 0;
    return 1;
}
static int hex(unsigned char c) {
    if (digit(c)) return c-'0';
    c=lower(c); return c>='a' && c<='f' ? c-'a'+10 : -1;
}
static int port_ok(const unsigned char *s,size_t n) {
    unsigned v=0; if (!n || n>5) return 0;
    for(size_t i=0;i<n;i++){if(!digit(s[i]))return 0;v=v*10u+(unsigned)(s[i]-'0');}
    return v<=65535u;
}
/* Deliberately limited Host grammar: DNS-like name/IPv4 or bracketed IPv6, optional port. */
static int host_ok(const unsigned char *s,size_t n) {
    if(!n)return 0;
    if(s[0]=='['){size_t i=1;while(i<n&&s[i]!=']')i++;
        if(i==n||i==1||i>=INET6_ADDRSTRLEN)return 0;
        char ip[INET6_ADDRSTRLEN];struct in6_addr addr;
        memcpy(ip,s+1,i-1);ip[i-1]=0;
        if(meter){meter->norm_copy+=i-1;meter->norm_ops++;}
        if(inet_pton(AF_INET6,ip,&addr)!=1)return 0;
        return i+1==n||(s[i+1]==':'&&port_ok(s+i+2,n-i-2));
    }
    size_t i=0;while(i<n&&s[i]!=':'){if(!alpha(s[i])&&!digit(s[i])&&s[i]!='.'&&s[i]!='-')return 0;i++;}
    return i>0&&(i==n||port_ok(s+i+1,n-i-1));
}
static int request_line(struct parser *p) {
    const unsigned char *s=p->line;size_t n=p->len,i=0;
    while(i<n&&token(s[i]))i++;
    if(!i||i==n||s[i]!=' ')return fail(p,400,"method");
    if(!((i==3&&memcmp(s,"GET",3)==0)||(i==4&&memcmp(s,"POST",4)==0)||(i==7&&memcmp(s,"OPTIONS",7)==0)))return fail(p,501,"method unsupported");
    size_t start=++i;while(i<n&&s[i]!=' '){
        if(s[i]<=32||s[i]>=127)return fail(p,400,"target byte");
        if(s[i]=='%'&&(i+2>=n||hex(s[i+1])<0||hex(s[i+2])<0))return fail(p,400,"percent escape");
        i++;
    }
    if(i==start||i==n)return fail(p,400,"target");
    if(s[start]!='/'&&!(i-start==1&&s[start]=='*'&&start==8&&memcmp(s,"OPTIONS",7)==0))return fail(p,400,"target form");
    for(size_t j=start;j<i;j++)if(!alpha(s[j])&&!digit(s[j])&&strchr("-._~!$&'()*+,;=:@/%?",s[j])==NULL)return fail(p,400,"target character");
    i++;
    if(n-i!=8||memcmp(s+i,"HTTP/1.1",8)!=0){
        if(n-i==8&&memcmp(s+i,"HTTP/",5)==0&&digit(s[i+5])&&s[i+6]=='.'&&digit(s[i+7]))return fail(p,505,"version");
        return fail(p,400,"version syntax");
    }
    p->state=HEADERS;return 0;
}
static int header(struct parser *p) {
    if(!p->len){
        if(!p->host)return fail(p,400,"missing Host");
        if(p->cl&&p->te)return fail(p,400,"ambiguous framing");
        p->state=p->te?CHUNK_SIZE:p->remaining?FIXED:READY;return 0;
    }
    if(++p->headers>HEADER_MAX)return fail(p,431,"header count");
    const unsigned char *s=p->line;size_t i=0,n=p->len;
    while(i<n&&token(s[i]))i++;
    if(!i||i==n||s[i]!=':')return fail(p,400,"header name");
    size_t a=i+1,b=n;while(a<b&&(s[a]==' '||s[a]=='\t'))a++;
    while(b>a&&(s[b-1]==' '||s[b-1]=='\t'))b--;
    for(size_t j=a;j<b;j++)if((s[j]<32&&s[j]!='\t')||s[j]==127)return fail(p,400,"header value");
    if(eq(s,i,"host")){
        if(p->host||!host_ok(s+a,b-a))return fail(p,400,"Host");
        p->host=1;
    }else if(eq(s,i,"content-length")){
        if(p->cl||p->te||a==b)return fail(p,400,"Content-Length framing");
        p->cl=1;size_t v=0;
        for(size_t j=a;j<b;j++)if(!digit(s[j]))return fail(p,400,"Content-Length syntax");
        for(size_t j=a;j<b;j++){unsigned d=(unsigned)(s[j]-'0');if(v>(BODY_MAX-d)/10u)return fail(p,413,"body limit");v=v*10u+d;}
        p->remaining=v;
    }else if(eq(s,i,"transfer-encoding")){
        if(p->te||p->cl)return fail(p,400,"Transfer-Encoding framing");
        if(!eq(s+a,b-a,"chunked"))return fail(p,501,"unsupported transfer coding");
        p->te=1;
    }else if(eq(s,i,"connection")){
        /* Only the two supported connection directives; no arbitrary option lists. */
        if(eq(s+a,b-a,"close"))p->close=1;
        else if(!eq(s+a,b-a,"keep-alive"))return fail(p,400,"Connection options");
    }else if(eq(s,i,"expect"))return fail(p,417,"Expect unsupported");
    else if(eq(s,i,"upgrade")||eq(s,i,"trailer"))return fail(p,501,"unsupported header");
    return 0;
}
static int chunk_line(struct parser *p) {
    size_t v=0;if(!p->len)return fail(p,400,"empty chunk size");
    for(size_t i=0;i<p->len;i++)if(hex(p->line[i])<0)return fail(p,400,"chunk syntax/extensions unsupported");
    for(size_t i=0;i<p->len;i++){unsigned d=(unsigned)hex(p->line[i]);if(v>(BODY_MAX-d)/16u)return fail(p,413,"chunk size");v=v*16u+d;}
    if(v>BODY_MAX-p->body)return fail(p,413,"decoded body limit");
    if(v&&++p->chunks>CHUNK_MAX)return fail(p,413,"chunk count");
    p->remaining=v;p->state=v?CHUNK_DATA:TRAILER_END;return 0;
}
/* Consume exactly one byte in line states. CR/LF can span feed calls. */
static int line_byte(struct parser *p,unsigned char c) {
    enum state s=p->state;
    if(s==HEADERS&&++p->header_bytes>HEAD_BYTES_MAX)return fail(p,431,"header block");
    if((s==CHUNK_SIZE||s==TRAILER_END)&&++p->chunk_meta>CHUNK_META_MAX)return fail(p,413,"chunk metadata");
    if(p->cr){if(c!='\n')return fail(p,400,"CR without LF");p->cr=0;
        int rc=s==REQUEST_LINE?request_line(p):s==HEADERS?header(p):s==CHUNK_SIZE?chunk_line(p):p->len?fail(p,501,"trailers unsupported"):(p->state=READY,0);
        p->len=0;return rc;
    }
    if(c=='\r'){p->cr=1;return 0;}if(c=='\n'||c==0)return fail(p,400,"bare LF or NUL");
    size_t lim=s==REQUEST_LINE?REQUEST_MAX:s==CHUNK_SIZE?32u:LINE_MAX_BYTES;
    if(p->len==lim)return fail(p,s==REQUEST_LINE?414:s==HEADERS?431:413,"line limit");
    p->line[p->len++]=c;if(meter){meter->line_copy++;meter->line_ops++;}return 0;
}
/* No body allocation: count and consume slices. Return exact consumed length. */
static size_t feed(struct parser *p,const unsigned char *buf,size_t n) {
    size_t i=0;while(i<n&&p->state!=READY&&p->state!=ERROR_STATE){
        switch(p->state){
        case FIXED:case CHUNK_DATA:{size_t k=n-i;if(k>p->remaining)k=p->remaining;
            if(sink==CHECKSUM){for(size_t j=0;j<k;j++){p->digest^=buf[i+j];p->digest*=UINT64_C(1099511628211);}}
            else if(sink==COPY){if(p->body>sink_cap||k>sink_cap-p->body||!sink_buffer){fail(p,413,"sink limit");break;}memcpy(sink_buffer+p->body,buf+i,k);if(meter){meter->sink_copy+=k;meter->sink_ops++;}}
            i+=k;p->remaining-=k;p->body+=k;if(!p->remaining)p->state=p->state==FIXED?READY:CHUNK_CR;break;}
        case CHUNK_CR:if(++p->chunk_meta>CHUNK_META_MAX)fail(p,413,"chunk metadata");else if(buf[i]!='\r')fail(p,400,"chunk CR");else p->state=CHUNK_LF;i++;break;
        case CHUNK_LF:if(++p->chunk_meta>CHUNK_META_MAX)fail(p,413,"chunk metadata");else if(buf[i]!='\n')fail(p,400,"chunk LF");else p->state=CHUNK_SIZE;i++;break;
        default:line_byte(p,buf[i++]);break;
        }
    }return i;
}
static void reset(struct parser *p){memset(p,0,sizeof *p);p->digest=UINT64_C(14695981039346656037);if(meter)meter->reset_bytes+=sizeof *p;}
static void eof(struct parser *p){if(p->state!=READY&&p->state!=ERROR_STATE)fail(p,400,"truncated request");}
