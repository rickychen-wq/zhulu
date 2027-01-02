/* 環境遮蔽：每個點往外打很多條線，看有多少被自己擋住。輸入：nv nt 點(6 float) 面(3 int)；輸出：每點一個 float */
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
typedef float f; 
int main(int c, char**v){ FILE*fp=fopen(v[1],"rb"); int nv,nt; fread(&nv,4,1,fp); fread(&nt,4,1,fp); f*P=malloc(nv*24); int*T=malloc(nt*12); fread(P,24,nv,fp); fread(T,12,nt,fp); fclose(fp);
 int N=160; f*D=malloc(N*12); for(int i=0;i<N;i++){ f y=1-2*(i+.5f)/N,r=sqrtf(1-y*y),a=i*2.399963f; D[i*3]=r*cosf(a);D[i*3+1]=y;D[i*3+2]=r*sinf(a);} 
 f*E=malloc(nt*36); f*BB=malloc(nt*16); for(int t=0;t<nt;t++){ f*a=P+6*T[t*3],*b=P+6*T[t*3+1],*d=P+6*T[t*3+2]; for(int k=0;k<3;k++){E[t*9+k]=a[k];E[t*9+3+k]=b[k]-a[k];E[t*9+6+k]=d[k]-a[k];} f cx=0; f m[3]; for(int k=0;k<3;k++){m[k]=(a[k]+b[k]+d[k])/3;BB[t*4+k]=m[k];} for(int j=0;j<3;j++){f*q=P+6*T[t*3+j];f s=0;for(int k=0;k<3;k++)s+=(q[k]-m[k])*(q[k]-m[k]);if(s>cx)cx=s;} BB[t*4+3]=cx; }
 f MAX=.62f; f*O=malloc(nv*4);
 for(int i=0;i<nv;i++){ f*p=P+i*6,*n=p+3; f o[3]; for(int k=0;k<3;k++)o[k]=p[k]+n[k]*.012f; f sum=0,occ=0; 
  for(int r=0;r<N;r++){ f*d=D+r*3; f w=d[0]*n[0]+d[1]*n[1]+d[2]*n[2]; if(w<=.05f)continue; w*= .55f+.45f*(d[1]*.5f+.5f)*1.4f; sum+=w; f best=MAX; 
   if(d[1]<0){ f tt=-o[1]/d[1]; if(tt>0&&tt<best) best=tt*1.0f; }
   for(int t=0;t<nt;t++){ f*b=BB+t*4; f vx=b[0]-o[0],vy=b[1]-o[1],vz=b[2]-o[2],q=vx*d[0]+vy*d[1]+vz*d[2],s=vx*vx+vy*vy+vz*vz-q*q; if(s>b[3])continue; f*e=E+t*9; f h0=d[1]*e[8]-d[2]*e[7],h1=d[2]*e[6]-d[0]*e[8],h2=d[0]*e[7]-d[1]*e[6],a=e[3]*h0+e[4]*h1+e[5]*h2; if(fabsf(a)<1e-9f)continue; f g=1/a,s0=o[0]-e[0],s1=o[1]-e[1],s2=o[2]-e[2],u=g*(s0*h0+s1*h1+s2*h2); if(u<0||u>1)continue; f q0=s1*e[5]-s2*e[4],q1=s2*e[3]-s0*e[5],q2=s0*e[4]-s1*e[3],vv=g*(d[0]*q0+d[1]*q1+d[2]*q2); if(vv<0||u+vv>1)continue; f tt=g*(e[6]*q0+e[7]*q1+e[8]*q2); if(tt>1e-4f&&tt<best)best=tt; }
   if(best<MAX) occ+=w*(1-best/MAX*.75f); }
  O[i]=sum>0?1-occ/sum:1; }
 fp=fopen(v[2],"wb"); fwrite(O,4,nv,fp); fclose(fp); return 0; }
