// ---- extra worn pieces, built in BIND space (T = p - hip). Included from model.cpp before struct Scene.
static const float XBK=1.16f;
static inline float rep(float v,float s){return v-s*floorf(v/s+.5f);}
static inline void tShape(float z,float&rx,float&ry){
  if(z>=.02f){rx=XBK*(.150f+.028f*clampf((z-.02f)/.38f,0,1));ry=rx/1.3f;}
  else{float kz=clampf(-z/.4f,0,1);rx=XBK*mix(.152f,.246f,kz)+.012f*kz;ry=rx/mix(1.28f,1.02f,kz);}}
// distance outside the fattest body (stage 2), roughly metres
static inline float tD(V T){
  if(T.z>.40f){float rx0=XBK*.178f,ry0=rx0/1.3f,zz=T.z-.40f;float k=sqrtf(T.x*T.x/(rx0*rx0)+T.y*T.y/(ry0*ry0)+zz*zz/(.178f*.178f));return (k-1)*ry0*.9f;}
  float rx,ry;tShape(T.z,rx,ry);float k=sqrtf(T.x*T.x/(rx*rx)+T.y*T.y/(ry*ry));return (k-1)*ry*.9f;}
static inline float tShell(V T,float a,float b){return fabsf(tD(T)-.5f*(a+b))-.5f*(b-a);}
static inline float tAng(V T){return atan2f(T.x,T.y*1.3f);}
static inline float zTopArm(float x){return .40f-.06f*sstep(.10f,.20f,fabsf(x));}

static void xBrig(V p,bool fine,Ctx&c){GP(1)V T=p-V(0,0,1);
  if(T.z<.04f||T.z>.45f||fabsf(T.x)>.30f||fabsf(T.y)>.30f)return;
  float zt=zTopArm(T.x),zb=.075f,ang=tAng(T);
  float sm=fine?.004f*(1-sstep(0,.007f,fabsf(rep(ang,.39f))*.2f)):0;
  float sh=tShell(T,.008f,.032f-sm);sh=smax(sh,max(zb-T.z,T.z-zt),.008f);ADD(sh*.85f,CLOTH,p);
  float ba=max(tShell(T,.008f,.037f),max(T.z-zt,zt-.026f-T.z));ADD(ba*.85f,LEATH,T);
  float jr=clampf(roundf((T.z-.115f)/.075f),0,3),zc=.115f+.075f*jr;
  if(zc<zt-.02f){float ac=(floorf(ang/.39f)+.5f)*.39f;float du=(ang-ac)*.2f,dv=T.z-zc,dh=tD(T)-.032f;ADD((sqrtf(du*du+dv*dv+dh*dh)-.0105f)*.8f,BRASS,T);}
}

static void xBelt(V p,bool fine,Ctx&c){GP(1)V T=p-V(0,0,1);
  if(T.z<-.30f||T.z>.20f||fabsf(T.x)>.45f||fabsf(T.y)>.45f)return;
  float z0=.035f;
  float bd=max(tShell(T,.050f,.072f),fabsf(T.z-z0)-.036f);ADD(bd*.85f,LEATH,V(T.x,T.z,T.y));
  buckle(T-V(0,.2235f,z0),1.25f,BRASS,LEATH,.12f,c);
  const float rx=.176f,ry=.136f;
  auto pt=[&](float th,float o,float z){return V(sinf(th)*(rx+o),cosf(th)*(ry+o),z);};
  auto loc=[&](V v,float th,V&o){o=V(v.x*cosf(th)-v.y*sinf(th),v.x*sinf(th)+v.y*cosf(th),v.z);};
  // two pouches on the right hip
  for(int i=0;i<2;i++){float th=i?1.75f:.95f;V cn=pt(th,.085f,i?-.02f:-.01f);V v=T-cn,o;loc(v,th,o);
    float hh=i?.044f:.052f;ADD(box(o-V(0,0,0),V(.040f,.026f,hh),.012f)*.85f,LEATH,V(o.x,o.z,0));
    ADD(box(o-V(0,.012f,hh-.02f),V(.043f,.020f,.026f),.010f)*.85f,LEATH,V(o.x,o.z,1));
    ADD(sph(o-V(0,.034f,hh-.05f),.012f),BRASS,o);}
  // knife on the left front
  {float th=-.80f;V a=pt(th,.085f,.02f);V sc=T-a;ADD(cone(sc,V(0,0,0),V(-.03f,.05f,-.24f),.022f,.014f),LEATH,T);
   ADD(cone(sc,V(0,0,.0f),V(0,0,.13f),.015f,.014f),WRAP,T);ADD(box(sc-V(0,0,.05f),V(.034f,.011f,.009f),.004f),BRASS,T);ADD(sph(sc-V(0,0,.135f),.020f),BRASS,T);}
  // horn on the left rear
  {float th=-2.25f;V a=pt(th,.085f,.04f);V h=T-a;V B=V(-.06f,-.07f,-.11f),Tp=B+V(-.03f,-.06f,.02f);
   float hd=cone(h,V(0,0,.03f),B,.030f,.024f);hd=smin(hd,cone(h,B,Tp,.024f,.008f),.02f);ADD(hd*.9f,WRAP,h);
   ADD(tor(h-V(0,0,.03f),.026f,.008f),BRASS,h);ADD(cone(h,V(0,0,.0f),V(0,.0f,.10f),.011f,.011f),LEATH,h);}
}

static void xPauld2(V p,bool fine,Ctx&c){
  for(int s=-1;s<=1;s+=2){GP(s<0?3:5)V T=p-V(0,0,1);V m(s*T.x,T.y,T.z);V q=m-V(.2296f,0,.47f);
    if(len(q)>.45f)continue;
    // top plate: dome over the shoulder joint
    V pd=q-V(.02f,0,.02f);float e=ell(pd,V(.158f,.153f,.138f));float sh=fabsf(e+.009f)-.009f;
    float pl=(pd.z+.065f+.30f*pd.x)*.958f;float st=max(sh,-pl);ADD(st*.9f,STEEL,m);
    ADD(max(max(fabsf(e+.009f)-.0105f,pl-.020f),-pl)*.9f,BRASS,m);
    // lames down the arm
    V u=norm(V(.707f,-.26f,-.657f));
    for(int i=0;i<2;i++){float t0=i?.165f:.085f,t1=t0+.105f;float ta=dot(q,u);V r=q-u*ta;float rho=len(r);float R=(i?.100f:.112f)+.012f*(ta-t0)/.105f;
      float ld=max(fabsf(rho-R)-.0075f,max(t0-ta,ta-t1));ADD(ld*.9f,STEEL,m);
      float rim=max(fabsf(rho-R-.002f)-.009f,max(t1-.012f-ta,ta-t1));ADD(rim*.9f,i?BRASS:IRON,m);
      {V w0=norm(cross(u,V(0,1,0)));V w1=cross(u,w0);float an=atan2f(dot(r,w1),dot(r,w0));float ac=roundf(an/.6f)*.6f;V d3=u*(ta-t0-.035f)+(r-(w0*cosf(ac)+w1*sinf(ac))*(R+.0065f));ADD(len(d3)-.0062f,BRASS,m);}}
  }
}

// shields: local coordinates relative to the hand, +y outward, x sideways, z up
static void xTower(V p,bool fine,Ctx&c){GP(13)V s=p-V(0,.07f,0);float u=-s.x,v=s.z-.04f,w=s.y;
  if(fabsf(u)>.40f||fabsf(v)>.65f||fabsf(w)>.30f)return;
  float w2=w+u*u*1.5f+v*v*.06f;
  float qx=fabsf(u)-.26f+.04f,qy=fabsf(v)-.525f+.04f;float e=sqrtf(max(qx,0.f)*max(qx,0.f)+max(qy,0.f)*max(qy,0.f))+min(max(qx,qy),0.f)-.04f;
  float d=smax(e,fabsf(w2)-.016f,.008f);ADD(d*.7f,SHIELD,V(u,v,clampf(w2*30,-1.f,1.f)));
  float rim=len(V(max(fabsf(e+.003f)-.0075f,0.f),max(fabsf(w2)-.0115f,0.f),0))-.0090f;ADD(rim*.7f,IRON,V(u,v,9));
  float sp=max(max(fabsf(u)-.020f,e+.004f),max(w2-.028f,-w2));ADD(sp*.7f,IRON,V(u,v,5));
  for(int i=-2;i<=2;i++){if(i==0)continue;V r(u,v-i*.20f,w2-.030f);ADD(sph(r,.011f)*.8f,BRASS,r);}
  V bq(u,v-.02f,w2-.014f);ADD(max(ell(bq,V(.080f,.080f,.062f)),-bq.z)*.7f,IRON,bq);
  float cb=max(fabsf(fabsf(v)-.30f)-.022f,max(e+.004f,max(w2-.024f,-w2)));ADD(cb*.7f,IRON,V(u,v,5));
}

#include "extra2.inc"
#include "extra3.inc"
static void mapExtra(int id,V p,bool fine,Ctx&c){
  if(id==4)xScale(p,fine,c);if(id==9)xRoll(p,fine,c);if(id==11)xSash(p,fine,c);if(id==13)xScarf(p,fine,c);if(id==14)xTrophy(p,fine,c);
  if(id==0)xBrig(p,fine,c);if(id==1)xLam(p,fine,c);if(id==2)xPlate(p,fine,c);if(id==3)xTabard(p,fine,c);if(id==5)xPauld1(p,fine,c);if(id==7)xBracer(p,fine,c);if(id==8)xGreave(p,fine,c);if(id==20)xBuck(p,fine,c);if(id==22)xHeat(p,fine,c);
  if(id==6)xPauld2(p,fine,c);
  if(id==12)xBelt(p,fine,c);
  if(id==21)xTower(p,fine,c);
}
