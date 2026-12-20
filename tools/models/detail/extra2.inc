static void xLam(V p,bool fine,Ctx&c){GP(1)V T=p-V(0,0,1);
  if(T.z<.04f||T.z>.45f||fabsf(T.x)>.30f||fabsf(T.y)>.30f)return;
  float zt=zTopArm(T.x),zb=.075f,row=.052f;float rr=(T.z-zb)/row;float fr=rr-floorf(rr);
  float bt=.020f+.011f*(1-fr);float sh=tShell(T,.008f,bt);sh=smax(sh,max(zb-T.z,T.z-zt),.006f);
  float ir=max(tShell(T,.008f,bt+.0035f),(fr-.17f)*row);ir=max(ir,max(zb-T.z,T.z-zt));ADD(ir*.85f,IRON,T);
  ADD(sh*.85f,LEATH,V(T.x,T.z,T.y));
}
static void xPlate(V p,bool fine,Ctx&c){GP(1)V T=p-V(0,0,1);
  if(T.z<.04f||T.z>.62f||fabsf(T.x)>.30f||fabsf(T.y)>.30f)return;
  float ang=tAng(T),fa=fabsf(ang),zt=zTopArm(T.x),zb=.085f+.05f*powf(fminf(fabsf(T.x)/.2f,1.f),2);
  float rid=.017f*(1-sstep(0,.05f,fabsf(T.x)))*sstep(-.02f,.08f,T.y);
  float lim=max(zb-T.z,T.z-zt);
  float sf=tShell(T,.010f,.027f+rid);sf=smax(sf,max((fa-1.18f)*.12f,lim),.008f);
  float sb=tShell(T,.010f,.026f);sb=smax(sb,max((3.14159f-fa-1.02f)*.12f,max(zb-T.z,T.z-zt+.01f)),.008f);
  ADD(min(sf,sb)*.85f,STEEL,p);
  for(int s=-1;s<=1;s+=2){float sd=max(max(fabsf(T.x-s*.10f)-.019f,tShell(T,.010f,.024f)),.385f-T.z);ADD(sd*.85f,LEATH,T);}
  for(int i=0;i<2;i++){float zs=i?.30f:.15f;float sd=max(tShell(T,.010f,.022f),fabsf(T.z-zs)-.017f);ADD(sd*.85f,LEATH,V(T.x,T.z,T.y));
    ADD(box(T-V(-.205f,0,zs),V(.012f,.016f,.022f),.004f),BRASS,T);}
}
static void xTabard(V p,bool fine,Ctx&c){GP(1)V T=p-V(0,0,1);
  if(fabsf(T.x)>.20f||T.z<-.40f||T.z>.66f||fabsf(T.y)>.34f)return;
  float hw=.125f,hem=-.30f+(fine?.010f*sinf(T.x*38):0.f);
  float sd=tShell(T,.011f,.026f);sd=max(sd,max(fabsf(T.x)-hw,hem-T.z));
  float neck=max(sqrtf(T.x*T.x+(T.y-.01f)*(T.y-.01f))-.085f,.40f-T.z);sd=max(sd,-neck);
  ADD(sd*.85f,CLOTH,p);
  float st=max(max(fabsf(T.x)-.024f,tShell(T,.011f,.030f)),max(hem-T.z,T.z-.58f));st=max(st,-neck);ADD(st*.85f,PLUME,T);
  float hb=max(max(fabsf(T.x)-hw,tShell(T,.011f,.029f)),max(hem-T.z,T.z-hem-.038f));ADD(hb*.85f,PLUME,T);
}
static void xPauld1(V p,bool fine,Ctx&c){GP(5)V T=p-V(0,0,1);V q=T-V(.2296f,0,.47f);if(len(q)>.45f)return;
  V pd=q-V(.02f,0,.02f);float e=ell(pd,V(.176f,.171f,.156f));float pl=(pd.z+.075f+.30f*pd.x)*.958f;
  ADD(max(fabsf(e+.009f)-.0105f,max(pl-.024f,-pl))*.9f,BRASS,T);
  ADD(max(fabsf(e+.009f)-.009f,-pl)*.9f,STEEL,T);
  ADD(sph(pd-V(0,0,.158f),.024f)*.9f,BRASS,T);
  for(int i=0;i<3;i++){float a=.5f+i*.9f;V r=pd-V(.13f*sinf(a),.13f*cosf(a)*.9f,.06f-.0f);ADD(sph(r,.011f),BRASS,r);}
}
static void xBracer(V p,bool fine,Ctx&c){
  for(int s=-1;s<=1;s+=2){GP(s<0?4:6)V T=p-V(0,0,1);V m(s*T.x,T.y,T.z);V E(.4416f,-.078f,.273f),W(.64f,0,.09f);
    if(len(m-(E+W)*.5f)>.3f)continue;float t;float d=cone(m,E,W,.0826f,.0664f,&t);float Ln=.284f;
    float sh=max(fabsf(d-.011f)-.011f,max((.14f-t)*Ln,(t-.88f)*Ln));ADD(sh*.9f,LEATH,m);
    float rg=max(fabsf(d-.012f)-.013f,max(fabsf(t-.14f)*Ln-.012f,0.f));ADD(rg*.9f,BRASS,m);
    float rg2=max(fabsf(d-.012f)-.013f,fabsf(t-.88f)*Ln-.011f);ADD(rg2*.9f,BRASS,m);
    for(int i=0;i<3;i++){float tt=.3f+.2f*i;V A=E+(W-E)*tt;V o=m-A-V(0,0,mix(.0826f,.0664f,tt)+.021f);ADD(sph(o,.0085f),BRASS,o);}}
}
static void xGreave(V p,bool fine,Ctx&c){
  for(int s=-1;s<=1;s+=2){GP(s<0?8:11)V m(s*p.x,p.y,p.z);V K(.1226f,.0565f,.5442f),A(.13f,-.01f,.12f);
    if(len(m-(K+A)*.5f)>.38f)continue;
    V ax=norm(A-K);V f=norm(V(0,1,0)-ax*ax.y);float t;float d=cone(m,K,A,.1009f,.068f,&t);float Ln=len(A-K);
    V pa=m-mix(K,A,t);float sh=max(fabsf(d-.009f)-.009f,max((.06f-t)*Ln,(t-.92f)*Ln));sh=max(sh,-(dot(pa,f)+.05f));ADD(sh*.9f,STEEL,m);
    for(int i=0;i<2;i++){float t0=i?.72f:.32f;float rg=max(fabsf(d-.013f)-.013f,fabsf(t-t0)*Ln-.016f);ADD(rg*.9f,LEATH,m);}
    V q=m-K-V(0,.04f,.01f);float e=ell(q,V(.112f,.087f,.100f));float cup=max(fabsf(e)-.008f,-(q.y+.012f));
    ADD(max(max(fabsf(e)-.0095f,q.y+.012f-.022f),-(q.y+.012f))*.9f,BRASS,m);ADD(cup*.9f,STEEL,m);ADD(sph(q-V(0,.088f,.0f),.012f),BRASS,m);}
}
static void xBuck(V p,bool fine,Ctx&c){GP(13)V s=p-V(0,.07f,0);float u=-s.x,v=s.z,w=s.y;if(fabsf(u)>.3f||fabsf(v)>.3f||fabsf(w)>.2f)return;
  float r2=u*u+v*v,w2=w+r2*.8f,e=sqrtf(r2)-.17f;
  ADD(smax(e,fabsf(w2)-.013f,.006f)*.8f,STEEL,V(u,v,clampf(w2*30,-1.f,1.f)));
  ADD((len(V(max(fabsf(e+.003f)-.0070f,0.f),max(fabsf(w2)-.0095f,0.f),0))-.0085f)*.8f,IRON,V(u,v,9));
  V bq(u,v,w2-.012f);ADD(max(ell(bq,V(.088f,.088f,.075f)),-bq.z)*.8f,IRON,bq);
  float a=atan2f(v,u),ac=roundf(a/1.0472f)*1.0472f;V r(u-.128f*cosf(ac),v-.128f*sinf(ac),w2-.018f);ADD(sph(r,.0095f)*.8f,BRASS,r);}
static void xHeat(V p,bool fine,Ctx&c){GP(13)V s=p-V(0,.07f,0);float u=-s.x,v=s.z,w=s.y;if(fabsf(u)>.34f||v>.45f||v<-.65f||fabsf(w)>.3f)return;
  float W=.25f*powf(clampf((v+.54f)/.52f,0,1),.72f);float qe=fabsf(u)-W;float e=smax(qe*.8f,v-.30f,.03f);
  float w2=w+u*u*.9f+v*v*.22f;float d=smax(e,fabsf(w2)-.016f,.008f);ADD(d*.75f,SHIELD,V(u,v,clampf(w2*30,-1.f,1.f)));
  ADD((len(V(max(fabsf(e+.003f)-.0075f,0.f),max(fabsf(w2)-.0115f,0.f),0))-.0090f)*.75f,IRON,V(u,v,9));
  float sp=max(max(fabsf(u)-.02f,e+.004f),max(w2-.027f,-w2));ADD(sp*.75f,IRON,V(u,v,5));
  V bq(u,v-.04f,w2-.014f);ADD(max(ell(bq,V(.075f,.075f,.058f)),-bq.z)*.75f,IRON,bq);
  for(int i=-1;i<=1;i+=2){V r(u-i*.16f,v-.20f,w2-.022f);ADD(sph(r,.011f)*.8f,BRASS,r);}}
