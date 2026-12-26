#include <stdint.h>
#include <stddef.h>
static uint64_t vi(const uint8_t*b,size_t*p){uint64_t r=0;int s=0;for(;;){uint8_t c=b[(*p)++];r|=(uint64_t)(c&127)<<s;if(c<128)return r;s+=7;}}
/* primitive block: find ways whose keys/vals contain kg->vh. writes (offset,len) pairs */
int find(const uint8_t*b,size_t n,uint64_t kg,uint64_t vh,int64_t*out,int max){int c=0;size_t p=0;
 while(p<n){uint64_t t=vi(b,&p);int w=t&7;if(w==0){vi(b,&p);continue;}uint64_t l=vi(b,&p);if((t>>3)!=2){p+=l;continue;}
  size_t e=p+l;while(p<e){uint64_t t2=vi(b,&p);if((t2&7)==0){vi(b,&p);continue;}uint64_t l2=vi(b,&p);size_t e2=p+l2,q=p;if((t2>>3)!=3){p=e2;continue;}
   size_t k0=0,k1=0,v0=0;while(q<e2){uint64_t t3=vi(b,&q);if((t3&7)==0){vi(b,&q);continue;}uint64_t l3=vi(b,&q);if((t3>>3)==2){k0=q;k1=q+l3;}if((t3>>3)==3){v0=q;break;}q+=l3;}
   if(k1&&v0){size_t a=k0,v=v0;while(a<k1){uint64_t k=vi(b,&a),x=vi(b,&v);if(k==kg){if(x==vh&&c<max){out[2*c]=p;out[2*c+1]=l2;c++;}break;}}}
   p=e2;}p=e;}
 return c;}
