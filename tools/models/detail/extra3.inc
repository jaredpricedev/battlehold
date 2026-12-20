static void xScale(V p,bool fine,Ctx&c){GP(1)V T=p-V(0,0,1);
  if(T.z<.26f||T.z>.70f||fabsf(T.x)>.42f||fabsf(T.y)>.30f)return;
  float zb=.30f+(fine?.010f*sinf(T.x*47+T.y*31):0.f),row=.046f,rr=(T.z-zb)/row,fr=rr-floorf(rr);
  float bt=.022f+.010f*(1-fr);float d=tShell(T,.010f,bt);
  for(int s=-1;s<=1;s+=2){V q=T-V(s*.24f,0,.49f);float th=bt-.010f;d=min(d,(fabsf(ell(q,V(.158f+th*.5f,.164f+th*.5f,.143f+th*.5f))-th*.5f)));}
  d=max(d,zb-T.z);d=max(d,T.z-.66f);d=max(d,-(sqrtf(T.x*T.x+(T.y-.01f)*(T.y-.01f))-.085f));
  ADD(max(d,(.18f-fr)*row)*.85f,IRON,T);ADD(d*.85f,STEEL,p);ADD(tor(T-V(0,.01f,.585f),.095f,.018f)*.85f,LEATH,T);
}
static void xRoll(V p,bool fine,Ctx&c){GP(1)V T=p-V(0,0,1);
  if(T.y>-.02f&&T.z<.5f&&fabsf(T.x)>.2f)return;
  V cn(0,-.252f,.335f);float rd=cone(T,V(-.15f,-.252f,.335f),V(.15f,-.252f,.335f),.085f,.085f)-(fine?.004f*fbm(T*25):0.f);ADD(rd*.9f,CLOTH,p);
  for(int s=-1;s<=1;s+=2){V q(T.y+.252f,T.z-.335f,T.x-s*.115f);ADD(tor(q,.090f,.0095f)*.9f,WRAP,T);
    float sd=max(max(fabsf(T.x-s*.115f)-.020f,tShell(T,.010f,.023f)),max(.09f-T.z,T.z-.50f));if(T.y<-.0f&&T.z<.30f)sd=1.f;ADD(sd*.85f,LEATH,T);
    ADD(box(T-V(s*.115f,.18f,.12f),V(.014f,.012f,.018f),.004f),BRASS,T);}
}
static void xSash(V p,bool fine,Ctx&c){GP(1)V T=p-V(0,0,1);
  if(fabsf(T.x)>.30f||T.z<-.35f||T.z>.50f||fabsf(T.y)>.34f)return;
  float pl=.795f*T.x-.607f*T.z+.1497f;
  float bd=max(max(fabsf(pl)-.034f,tShell(T,.010f,.028f+(fine?.003f*sinf(T.x*60):0.f)*0)),max(.08f-T.z,T.z-.43f));ADD(bd*.85f,CLOTH,p);
  V kn=T-V(-.15f,.15f,.04f);ADD(ell(kn,V(.045f,.036f,.040f))*.85f,CLOTH,p);
  for(int i=0;i<2;i++){float xc=i?-.215f:-.145f,zend=i?-.15f:-.28f;float tl=max(max(fabsf(T.x-xc)-.026f,tShell(T,.012f,.026f+.004f*i)),max(T.y<0?1.f:-1.f,max(T.z-.03f,zend+fabsf(T.x-xc)*.9f-T.z)));ADD(tl*.85f,CLOTH,p);}
}
static void xScarf(V p,bool fine,Ctx&c){GP(1)V T=p-V(0,0,1);
  if(T.z<.10f||T.z>.70f||fabsf(T.x)>.25f||fabsf(T.y)>.26f)return;
  float an=atan2f(T.x,T.y);V q=T-V(0,.01f,.565f);float r1=tor(V(q.x,q.y,q.z),.112f+.006f*sinf(an*5),.040f);
  V q2=rotx(T-V(0,.01f,.535f),.2f);float r2=tor(q2,.122f+.005f*sinf(an*4+1),.036f);
  ADD(smin(r1,r2,.02f)*.85f,CLOTH,T);
  ADD(ell(T-V(-.085f,.15f,.50f),V(.042f,.036f,.042f))*.85f,CLOTH,p);
  for(int i=0;i<2;i++){float xc=i?-.035f:-.09f,zend=i?.28f:.15f,hw=i?.026f:.030f;
    float tl=max(max(fabsf(T.x-xc)-hw,tShell(T,.010f+.004f*i,.028f+.004f*i)),max(T.y<0?1.f:-1.f,max(T.z-.50f,zend+fabsf(T.x-xc)*.9f-T.z)));ADD(tl*.85f,CLOTH,p);}
}
static void xTrophy(V p,bool fine,Ctx&c){GP(1)V T=p-V(0,0,1);
  if(T.y<-.02f||fabsf(T.x)>.22f||T.z<.04f||T.z>.50f)return;
  float zc=.17f+7.7f*(T.x+.01f)*(T.x+.01f);float cd=sqrtf(powf(tD(T)-.02f,2)+(T.z-zc)*(T.z-zc))-.0075f;cd=max(cd,max(-.14f-T.x,T.x-.17f));ADD(cd*.8f,LEATH,T);
  const float xs[6]={-.115f,-.07f,-.025f,.02f,.065f,.11f};
  for(int i=0;i<6;i++){float xi=xs[i];float zi=.17f+7.7f*(xi+.01f)*(xi+.01f);V q(T.x-xi,T.z-zi,tD(T)-.02f);
    if(i%3==0){ADD(cone(q,V(0,-.005f,0),V(0,-.065f,0),.013f,.003f)*.9f,WRAP,T);}
    else if(i%3==1){V c2(q.x,q.y+.038f,q.z);ADD(cyl(c2,.019f,.0045f)*.9f,BRASS,T);}
    else {V b(q.x,q.y+.055f,q.z);float bx=box(b,V(.010f,.055f,.004f),.002f);bx=max(bx,-(b.y+.045f-fabsf(b.x)*-3.f)*0-(-b.y-.05f+fabsf(b.x)*2.f)*0);ADD(bx*.9f,PLUME,T);}}
}
