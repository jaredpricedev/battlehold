/* blood.js: blood you can see. Particles (arcs, streaks, mist, spurts, drips), the ground (decal-buffer stamps, growing pools, crawl trails)
   and blood painted on bodies and blades (through one marked patch in paint.js's man shader and a small per-row wound texture).
   Needs: Fight.hooks.wounded / sever (wounds_stub.js or wounds.js), Marks.stamp. Reads Fight.gore (0: nothing here, old restrained blood only).
   Loaded after marks + wounds. Wraps PLUG.wound / PLUG.kill / PLUG.tick, hooks.wounded / hooks.sever, FX.draw, Marks.draw. Own random numbers.
   In the sims (no Paint, no document) it installs nothing, unless globalThis.BLOOD_SIM is set (to time the logic).
   TEST-ONLY: Blood.test=true makes PLUG.wound add wounds itself (wounds.js does that for real). Off by default. */
const Blood=(()=>{
const F=Fight,PLUG=F.PLUG,H=F.hooks,B=typeof Body!=='undefined'?Body:null;
const VIS=typeof Paint!=='undefined'||!!self.BLOOD_SIM;
const WW=26,TAU=Math.PI*2,cl=(v,a,b)=>v<a?a:v>b?b:v;
let sd=0x2545f491;const rnd=()=>{sd^=sd<<13;sd^=sd>>>17;sd^=sd<<5;return((sd>>>0)%100000)/100000},rr=(a,b)=>a+(b-a)*rnd();
const api={WW,rows:typeof Float32Array!=='undefined'&&typeof Paint!=='undefined'?new Float32Array(Paint.MAXM*WW*4):null,test:false,FS:'',on:true,get n(){return P.length},ms:0,prof:false,cost:0,steps:0,seg:[0,0,0]};
const gore=()=>F.gore==null?2:F.gore;
if(!VIS)return api;
/* ---- ground shader: fresher, redder blood in the decal buffer (marks.js keeps its own copy; this only changes the colour string) ---- */
if(typeof Marks!=='undefined'&&Marks.GR&&!Marks.GR.includes('/*bld*/')){try{Marks.GR=Marks.GR.replace('vec3 bc=mix(vec3(.37,.078,.062),vec3(.19,.04,.04),core);bc=mix(bc,c*.5,.16);','/*bld*/vec3 bc=mix(vec3(.66,.075,.055),vec3(.40,.05,.05),smoothstep(.45,.80,bv));bc=mix(bc,vec3(.13,.025,.03),core);bc=mix(bc,c*.5,.06);')}catch(e){}}
/* ---- the shader piece paint.js injects (see the paint.js patch). Row layout, 26 texels: 8 wounds x 3, then 2 totals.
   wound texel 0: bind-space point xyz, w = severity(.05..1)+2*kind (0 cut,1 stab,2 crush,3 arrow)
   wound texel 1: blade direction xyz (bind space, unit), w = time of the wound
   wound texel 2: drip direction xyz (unit), w = drip length (m)
   totals 24: x weapon blood, y shield blood, z hands, w legs     totals 25: x gore, y bleed, z,w spare */
/*r9 looks: each wound draws by its look (w.v), not only by its kind. Row layout, 26 texels: 8 wounds x 3, then 2 totals.
   wound texel 0: bind-space point xyz, w = severity(.05..1) + 2*look + 16*side  (look 0 slash,1 chop,2 puncture,3 tear,4 bruise,5 smash,6 stump;
                  side: 0 body, 1 left arm, 2 right arm, 3 head, 4 leg: which way blood runs, and how big a shape is)
   wound texel 1: blade direction xyz (bind space, unit), w = time of the wound
   wound texel 2: surface normal at the wound xyz (bind space, unit), w = spare
   totals 24: x weapon blood, y shield blood, z hands, w legs     totals 25: x gore, y bleed, z,w spare
   Shapes are measured in the surface's tangent plane at the wound, and every line keeps a floor in screen pixels (uPx), so a slash,
   a chop or a puncture still reads at the 20v20 camera. Blood is wet (low rough, not metal) in the modern look.
   Bld(c,M,o,seed) stays the call paint.js makes; a macro passes rough, metal and the shading normal along (paint.js unchanged). */
api.FS=`uniform highp sampler2D uWd;uniform int uBone;
float bE(float d,float w,float px){return clamp((w-d)/px+.5,0.,1.);}
/* runs below a wound: q lateral, a down the run; a run starts at a0=off+cx*sl+rc*sqrt(1-(cx/ext)^2) */
float bRun(float gu,float ga,float ext,float sl,float rc,float off,float Lm,float thr,float wf,float hs,float px){
 float cw=max(.024,px*3.4),x=gu/cw+(ns(vec3(ga*8.,hs*11.,2.))-.5)*.55,ci=floor(x),h=h1(ci*3.17+hs*41.),h2=h1(ci*7.31+hs*13.);
 if(h<thr)return 0.;float cc=(h2-.5)*.45,cx=(ci+.5+cc)*cw;if(abs(cx)>ext)return 0.;
 float a0=off+cx*sl+rc*sqrt(max(1.-cx*cx/(ext*ext),0.)),t=ga-a0;if(t<-.003)return 0.;
 float Lr=Lm*(.3+.7*fract(h*7.13+h2*3.1)),w=max((.0024+.0042*h2)*wf*(1.-.5*clamp(t/Lr,0.,1.)),px*.85),dx=(x-ci-.5-cc)*cw;
 return max(step(t,Lr)*bE(abs(dx),w,px),bE(length(vec2(dx,(t-Lr)*.8)),w*1.5,px));}
vec3 BldR(vec3 c,int M,vec3 o,float seed,inout float rough,inout float metal,inout vec3 nn){if(uMode!=0)return c;int r=int(vA.x+.5);vec4 tA=texelFetch(uWd,ivec2(24,r),0),tB=texelFetch(uWd,ivec2(25,r),0);
 bool steel=(M==7||M==8||M==9),skin=(M==1||M==30),plate=(M==7||M==8||M==13),mail=M==9,cloth=!steel&&!skin&&M!=13;
 if(uBone==14){if(tA.x>.01&&steel){float n=ns(o*vec3(60.,7.,60.)+seed*5.)*.7+ns(o*vec3(160.,18.,160.))*.3,cov=min(tA.x,.85)*1.2-.12+(clamp(o.y,0.,1.4)-.6)*.8;c=mix(c,vec3(.30,.035,.04),step(n,cov)*.9);c=mix(c,vec3(.62,.06,.05),step(n+.12,cov)*step(.8,ns(o*vec3(90.,9.,90.)))*.9);}return c;}
 if(uBone==13){if(tA.y>.01){float n=ns(o*vec3(20.,20.,7.)+seed*3.)*.72+ns(o*vec3(75.,75.,18.)+seed)*.28;c=mix(c,vec3(.42,.05,.05),step(1.-tA.y*.5,n)*.92);c=mix(c,vec3(.66,.06,.045),step(1.-tA.y*.2,n)*.85);}return c;}/*r9 looks: smears, not dots*/
 if(uBone>=0)return c;
 float px=1./max(uPx,1.),wet=0.,cv=0.,fb=clamp(150.*px,1.,1.6);bool pt=uStyle==0;vec3 n0=normalize(vON);/* fb: shapes grow a little at the far camera so they still read */
 for(int i=0;i<8;i++){vec4 a=texelFetch(uWd,ivec2(i*3,r),0);if(a.w<=0.)break;vec3 d=o-a.xyz;if(dot(d,d)>.30)continue;
  vec4 b=texelFetch(uWd,ivec2(i*3+1,r),0),e=texelFetch(uWd,ivec2(i*3+2,r),0);vec3 nw=e.xyz;float dn=dot(d,nw);
  int jc=int(a.w*.0625);float q=a.w-16.*float(jc);int L=int(q*.5);float s=q-2.*float(L);
  if(L!=6&&(abs(dn)>.085||dot(n0,nw)<-.3))continue;
  float age=max(uT-b.w,0.),hs=fract(b.w*.618034+float(i)*.37),gr=smoothstep(0.,8.,age),fr=1.-smoothstep(4.,30.,age);
  vec3 tb=b.xyz-nw*dot(b.xyz,nw);float tl=length(tb);tb=tl>.2?tb/tl:normalize(cross(nw,vec3(.31,.27,.91)));vec3 xb=cross(nw,tb);
  vec3 g=jc==1?vec3(-.76,-.1,-.65):jc==2?vec3(.77,-.1,-.64):vec3(0.,0.,-1.);/* the bind pose holds the arms out and down */g-=nw*dot(g,nw);float gl=length(g);g=gl>.15?g/gl:-tb;vec3 eg=cross(nw,g);
  float al=dot(d,tb),ac=dot(d,xb),gu=dot(d,eg),ga=dot(d,g),dp=length(vec2(al,ac)),te=dot(tb,eg),tg=dot(tb,g);
  vec3 DK=pt?vec3(.42,.05,.05):vec3(.30,.02,.018),BR=mix(DK,pt?vec3(.80,.06,.045):vec3(.58,.03,.024),fr),BK=pt?vec3(.13,.012,.02):vec3(.06,.005,.007);
  /* op: the open wound (dp: 0 at its rim, 1 deep inside), bl: wet blood welling around it, so: soaked cloth, rn: runs */
  float pz=jc==3?.6:jc==1||jc==2?.8:jc==4?.85:1.,Z=pz*fb,Za=pz*sqrt(fb),sd=dot(xb,g)<0.?-1.:1.,op=0.,dpt=0.,bl=0.,so=0.,sf=0.,rn=0.,bz=0.;
  if(L==0){/* slash: a long thin cut along the blade, lips a little open, blood welling over the lower lip and running down */
   float hl=(.085+.105*s)*Z,u=al/hl,tp=max(1.-u*u,0.),in1=step(abs(u),1.),nz=ns(vec3(al*24./Z,hs*9.,1.)),x=(ac+(ns(vec3(al*38.,hs*7.,3.))-.5)*.006*s)*sd,ax=abs(x);
   float wo=max((.0016+.0040*s)*sqrt(tp)*(.55+.9*nz)*smoothstep(0.,.25,age),px*.7*min(1.,tp*5.));op=bE(ax,wo,px)*in1;dpt=1.-ax/max(wo,1e-4);
   float lo=(.0025+.0065*s)*Z*(.35+.9*ns(vec3(al*31./Z,hs*3.,5.)))*sqrt(tp)*smoothstep(0.,1.5,age);bl=(x>0.?bE(x,wo+lo+px*.5,px):bE(-x,wo+.001+px*.4,px))*step(abs(u),1.02);
   float sw=(.006+.016*s)*Za*(.3+ns(vec3(al*14.,hs,ac*20.)))*(.3+.7*gr);so=(x>0.?bE(x,wo+lo+sw,px*2.):bE(-x,wo+.002+.004*nz,px*2.))*step(abs(u),1.06);sf=clamp((abs(x)-wo)/(lo+sw),0.,1.);
   float k=abs(te)>.22?tg/te:0.;rn=bRun(gu,ga,abs(te)>.22?hl*abs(te)*.9:.006,k,0.,abs(te)>.22?0.:hl*abs(tg),(.05+.17*s)*Z*(.15+.85*gr),.42,.85,hs,px);}
  else if(L==1){/* chop: short, wide and deep, ragged lips; torn cloth or burst mail around it; blood pouring over the lower lip */
   float hl=max((.040+.042*s)*Z,px*3.5),u=al/hl,hw=max((.012+.020*s)*Z*smoothstep(0.,.3,age),px*1.8),ln=hw*sqrt(max(1.-u*u,0.))*(.75+.5*ns(vec3(al*30.,hs*5.,2.))),x=ac*sd,
   dl=abs(x)-ln+(ns(d*70.+hs*7.)-.5)*.0035;op=bE(dl,0.,px)*step(abs(u),1.);dpt=clamp(1.-abs(x)/max(ln,1e-4),0.,1.);
   float lo=(.004+.010*s)*Z*(.4+.9*ns(vec3(al*26.,hs*3.,7.)))*smoothstep(0.,1.2,age);bl=(x>0.?bE(dl,lo,px):bE(dl,.0015+px*.5,px))*step(abs(u),1.1);
   float rs=(.028+.045*s)*Za*(.45+.55*gr),ds=length(vec2(gu*1.05,ga>0.?ga*.38:ga*1.7))+(ns(d*24.+hs*5.)-.5)*.035;so=bE(ds,rs,px*2.);sf=clamp(ds/rs,0.,1.);
   if(cloth){float t=bE(dl-.004-.008*ns(d*150.+hs),0.,px)*step(abs(u),1.15)*(1.-op);c=mix(c,c*.25,t);}
   if(mail){float t=bE(dp,hl*1.15+.01,px)*(1.-op);float k=ns(o*230.+hs*9.);c=mix(c,c*.25,t*step(k,.45));c=mix(c,vec3(.78,.76,.72),t*step(.78,k)*.8);}
   float R0=max(hl*abs(te),hw);rn=bRun(gu,ga,R0+.006,0.,R0*.5,0.,(.10+.20*s)*Z*(.2+.8*gr),.25,1.4,hs,px);}
  else if(L==2){/* puncture: a small dark round hole, blood welling below it, one trickle running down; burst rings on mail */
   float an=atan(ac,al),rh=max((.0055+.0055*s)*sqrt(Z)*(.85+.3*ns(vec3(an*1.6,hs*9.,1.))),px*1.25);op=bE(dp,rh,px);dpt=1.-dp/rh;
   if(skin)c=mix(c,c*vec3(.86,.58,.58),(1.-smoothstep(rh*1.6,rh*5.,dp))*.5);
   float wr=(.0015+.0035*s)*Z*smoothstep(0.,1.,age),dw=length(vec2(gu,(ga-rh*.6-wr*.8)*(ga>rh*.6+wr*.8?.45:1.)));bl=max(bE(dw,rh*.75+wr,px),bE(dp,rh+.0007+px*.3,px));
   float rs=rh*2.2+.011*s*Za*(.4+.6*gr),ds=dw+(ns(d*60.+hs*3.)-.5)*.012;so=bE(ds,rs,px*2.);sf=clamp(ds/rs,0.,1.);
   if(mail){float t=bE(dp,rh*3.6,px)*(1.-op);float k=ns(o*230.+hs*9.);c=mix(c,c*.25,t*step(k,.5));c=mix(c,vec3(.80,.78,.74),t*step(.76,k)*.8);}
   float Lr=(.07+.19*s)*Z*(.15+.85*gr),t=ga-rh*.3,dx=gu+(ns(vec3(ga*11.,hs*7.,4.))-.5)*.008*clamp(t*12.,0.,1.),w=max((.0024+.0022*s)*(1.-.45*clamp(t/Lr,0.,1.)),px*.85);
   rn=max(step(0.,t)*step(t,Lr)*bE(abs(dx),w,px),bE(length(vec2(dx,(t-Lr)*.8)),w*1.5,px)*step(0.,t));
   if(s>.55){float L2=Lr*.55,dx2=dx-rh*1.1*sign(hs-.5),t2=t-rh*.6;rn=max(rn,step(0.,t2)*step(t2,L2)*bE(abs(dx2),w*.7,px));}}
  else if(L==3){/* tear: three or four ragged parallel rakes, torn skin between, blood from each */
   float nr=hs>.45?4.:3.,sp=max(.024*sqrt(Z),px*3.6),kf=clamp(floor(ac/sp+nr*.5),0.,nr-1.),dx=ac-(kf-(nr-1.)*.5)*sp,hk=h1(kf*5.3+hs*19.),hk2=h1(kf*2.1+hs*5.);
   float hl=(.045+.05*s)*Z*(.6+.6*hk),u=(al-(hk2-.5)*.04*Z)/hl,tp=max(1.-u*u,0.),in1=step(abs(u),1.),jg=ns(vec3(al*55.,kf*3.,hs*9.));
   float x=(dx+(ns(vec3(al*26.,kf,2.))-.5)*.006)*sd,wo=max((.0022+.0042*s)*(.3+1.*jg)*sqrt(tp)*smoothstep(0.,.25,age),px*.8*min(1.,tp*5.)*step(.18,jg));
   op=bE(abs(x),wo,px)*in1;dpt=1.-abs(x)/max(wo,1e-4);bl=(x>0.?bE(x,wo+(.0015+.003*s)*jg+px*.4,px):bE(-x,wo+.0008+px*.3,px))*in1;
   float zone=bE(abs(ac),nr*.5*sp,px)*bE(abs(al),(.05+.05*s)*Z,px);if(skin)c=mix(c,c*vec3(.86,.56,.52),zone*.45);
   float rs=nr*.5*sp+(.003+.008*s)*Za,ds=length(vec2(gu*.9,ga>0.?ga*.6:ga*1.3))+(ns(d*40.+hs)-.5)*.03;so=bE(ds,rs,px*2.)*(cloth?.75:.5);sf=.35+.65*clamp(ds/rs,0.,1.);
   float R0=nr*.5*sp*max(abs(dot(xb,eg)),.35)+.05*Z*abs(te);rn=bRun(gu,ga,R0,0.,R0*.4,0.,(.05+.14*s)*Z*(.2+.8*gr),.40,.85,hs,px);}
  else if(L==4){/* bruise: dark swollen red-purple skin, no open line; on cloth a dark crushed scuff; on the face, a split lip and nose blood */
   float R=(.035+.05*s)*Za*(.55+.45*smoothstep(0.,.3,age)),ds=dp+(ns(d*38.+hs*3.)-.5)*.024;bz=1.-smoothstep(R*.25,R,ds);
   float bc=1.-smoothstep(0.,R*.55,ds);if(skin){c=mix(c,vec3(.40,.13,.22),bz*.8);c=mix(c,vec3(.22,.05,.12),bc*bz*.65);}
   else if(steel||plate)c*=1.-.3*bz;else{float lm=dot(c,vec3(.3,.59,.11));c=mix(c,vec3(.16,.05,.09)+lm*vec3(.30,.15,.19),bz*.72);c=mix(c,vec3(.15,.04,.08),bc*bz*.35);}}
  else if(L==5){/* smash: a wide crushed dark patch, split skin, blood bursting out */
   float R=(.035+.045*s)*Za*(.6+.4*smoothstep(0.,.3,age)),ds=dp+(ns(d*30.+hs*5.)-.5)*.03,m=bE(ds,R,px),dpp=1.-smoothstep(0.,R*.75,ds);
   if(plate){c*=1.-.42*m*(.5+.5*dpp);}
   else{float lm=dot(c,vec3(.3,.59,.11));c=mix(c,cloth?mix(vec3(lm*.38,lm*.20,lm*.22),vec3(.11,.03,.04),dpp):mix(vec3(.34,.08,.15),vec3(.12,.02,.05),dpp),m*.9);
    float th=atan(ac,al)/6.2832+hs,k=floor(th*5.),hk=h1(k*2.9+hs*7.),tc=(k+.5+(hk-.5)*.7)/5.,da=(th-tc)*6.2832,ra=dp*cos(da),pe=abs(dp*sin(da)+(ns(vec3(ra*70.,k,hs*3.))-.5)*.009+(fract(ra*90.+hk)-.5)*.003),ln=R*(.5+.8*fract(hk*7.7));
    float w=max((.0026+.0035*s)*Za*(1.-ra/ln)*smoothstep(0.,.25,age),px*.85*step(ra,ln*.85));op=bE(pe,w,px)*step(0.,ra)*step(ra,ln);dpt=1.-pe/max(w,1e-4);bl=bE(pe,w+(.002+.003*s)*Za+px*.4,px)*step(0.,ra)*step(ra,ln*1.05);}
   rn=bRun(gu,ga,R*.7,0.,R*.45,0.,(.05+.13*s)*Z*(.2+.8*gr),.5,1.,hs,px);}
  else{/* a stump: the sleeve and skin soaked around the cut, runs below */
   float t=abs(dn)+(ns(o*40.+hs)-.5)*.03;so=bE(t,.055+.03*s,px)*step(dot(d,d),.03);rn=bRun(gu,ga,.06,0.,0.,.0,.22*(.2+.8*gr),.3,1.4,hs,px)*step(.0,-dn);}
  if(jc==3&&(L==4||L==5)){/* the face: nose blood and a split lip (also drawn after the loop for a helmet blow) */
   float zt=1.672,ze=zt-.09*(.25+.75*gr),dx1=abs(abs(o.x)-.012),inZ=step(ze,o.z)*step(o.z,zt)*step(.12,o.y),w=max(.0026,px*.8)*(1.-.4*(zt-o.z)/.09);
   rn=max(rn,bE(dx1,w,px)*inZ);rn=max(rn,bE(length(vec2(dx1,(o.z-ze)*.8)),w*1.5,px)*step(.12,o.y)*step(ze-.01,o.z));
   float sl=bE(length(vec2((o.x-.016)*.45,o.z-1.638)),max(.0035,px*.8),px)*step(.12,o.y);op=max(op,sl);dpt=max(dpt,sl*.5);}
  /* paint: soaked cloth, runs, wet blood around the wound, then the wound itself, darker the deeper */
  if(cloth)c=mix(c,mix(DK*(pt?1.:1.05),mix(c*.28,DK*.72,.6),smoothstep(.15,1.,sf)),so*(pt?.92:.92-.3*smoothstep(.55,1.,sf)));else if(skin)c=mix(c,mix(c,BR,.5),so*.6);else if(plate||mail)c=mix(c,BR*.8,so*.7*step(.45,ns(o*80.+hs)));
  c=mix(c,cloth?BR*.75:BR,rn*.95);c=mix(c,BR,bl*.95);
  vec3 wc=pt?(dpt>.45?BK:DK*1.05):mix(mix(BR,DK*.8,smoothstep(.15,.55,dpt)),BK,smoothstep(.5,.95,dpt));c=mix(c,wc,op);
  float k2=max(max(bl,rn),max(op,so*.6));wet=max(wet,k2*fr*(cloth&&op<.5?.55:1.));cv=max(cv,k2);}
 if(tB.z>0.&&o.y>.12&&o.z>1.5&&o.z<1.68){/*r9 looks: a caved or knocked helmet (Arms event 'helm'): nose blood*/float gr=smoothstep(0.,8.,max(uT-tB.z,0.)),zt=1.672,ze=zt-.09*(.25+.75*gr),dx1=abs(abs(o.x)-.012),w=max(.0026,px*.8)*(1.-.4*(zt-o.z)/.09),r2=max(bE(dx1,w,px)*step(ze,o.z)*step(o.z,zt),bE(length(vec2(dx1,(o.z-ze)*.8)),w*1.5,px)*step(ze-.01,o.z));
  c=mix(c,pt?vec3(.80,.06,.045):vec3(.58,.03,.024),r2*.95);wet=max(wet,r2);cv=max(cv,r2);}
 if(!pt&&cv>0.){rough=mix(rough,.16,wet);metal*=1.-cv;nn=normalize(mix(nn,normalize(vN),cv));}/* blood fills the weave: the cloth bump goes */
 float g=min(tB.x,.6);/*lead: capped, and smears rather than dots*/if(g>.01){float n1=ns(o*vec3(18.,18.,6.)+seed*9.),n2=ns(o*vec3(70.,70.,9.)+seed*3.),sp=step(1.-g*.42,n1*.7+n2*.3)*.85;/*r9 looks: ragged smears and runs, no dots*/sp*=steel?.45:1.;c=mix(c,vec3(.50,.055,.05)*(.8+.4*n2),clamp(sp,0.,1.)*.88);}
 if(tA.z>.01&&abs(o.x)>.40&&o.z>.80){float n=ns(o*vec3(42.)+seed*4.);c=mix(c,vec3(.52,.055,.05),step(1.-tA.z*.85,n)*.9);}
 if(tA.w>.01&&o.z<.58){float n=ns(o*vec3(36.)+seed*6.);c=mix(c,vec3(.36,.05,.05),step(1.-tA.w*.75,n)*.9);}
 return c;}
#define Bld(c,M,o,s) BldR(c,M,o,s,rough,metal,n)
`;
/* ---- particles ---- */
const CAP=240,P=[],SP=[],LAND=[],POOL=[];
/* kind: 0 droplet, 1 streak, 2 mist, 3 big drop. col: 0 bright, 1 dark */
let sA=null,sD=null;/* the bleeding man and the one who struck him: drops behind either are not drawn */
let ring=0;function add(k,x,y,z,vx,vy,vz,r,l,col=0){const o={k,x,y,z,vx,vy,vz,r,l,t:0,col,A:sA,D:sD};if(P.length>=CAP){if(k===2)return;P[ring++%CAP]=o;return}P.push(o)}
const wpos=(m,j,lp)=>B.world(m,j,lp[0],lp[1],lp[2]);
const stamp=(shape,x,y,a,b,ang,r)=>{if(typeof Marks!=='undefined'&&Marks.stamp)Marks.stamp(shape,x,y,a,b,ang,r,0,0,0)};
function land(p){const sp=Math.hypot(p.vx,p.vy),ang=Math.atan2(p.vy,p.vx);
  if(p.k===2)return;const big=p.k===3?1.5:p.k===1?.9:1,a=(.035+.03*p.r*20)*big;
  if(sp>1.6)stamp(0,p.x,p.y,a*(1+Math.min(.9,sp*.14)),a*.72,ang,.8);else stamp(0,p.x,p.y,a,a*rr(.8,1.1),rnd()*6.28,.8);
  if(LAND.length<110)LAND.push({x:p.x,y:p.y,r:a*.5,ang,e:sp>1.6?1.7:1,t:0,l:rr(.7,1.1)});
  if(rnd()<.12)legs(p.x,p.y,.5,.05)}
function legs(x,y,rad,amt){const L=F.men,r2=rad*rad;for(let i=0;i<L.length;i++){const m=L[i],dx=m.x-x,dy=m.y-y;if(dx*dx+dy*dy<r2&&!m.dead){const b=bd(m);b.l=Math.min(1,b.l+amt)}}}
const mk=()=>({w:0,s:0,h:0,l:0,pool:null,ax:0,lx:null,ly:null,acc:0,sp:0,dn:0});
const bd=m=>m.bld||(m.bld=mk());
/* an arc of droplets along the blade's travel (dir radians) */
function fan(x,y,z,dir,n,spd,spread,kind){for(let i=0;i<n;i++){const a=dir+rr(-spread,spread),s=rr(.5,1)*spd,el=rr(.15,.9);add(rnd()<.18?3:0,x+rr(-.08,.08),y+rr(-.08,.08),z+rr(-.1,.1),Math.cos(a)*s,Math.sin(a)*s,rr(.6,2.6)*(.6+el)+s*.18,rr(.012,.034)*(kind==='stab'?.9:1),rr(.7,1.3),rnd()<.25?1:0)}}
function streaks(x,y,z,dir,n,spd){for(let i=0;i<n;i++){const a=dir+rr(-.35,.35),s=rr(.7,1)*spd;add(1,x,y,z+rr(-.05,.05),Math.cos(a)*s,Math.sin(a)*s,rr(.2,1.6),rr(.014,.026),rr(.25,.45),0)}}
function mist(x,y,z,dir,n){for(let i=0;i<n;i++){const a=dir+rr(-1,1),s=rr(1,3.4);add(2,x+rr(-.1,.1),y+rr(-.1,.1),z+rr(-.1,.1),Math.cos(a)*s,Math.sin(a)*s,rr(-.2,1.4),rr(.012,.026),rr(.22,.5),0)}}
/* ---- spurts: arterial, pulsing about 1.3 times a second ---- */
const CH={3:4,4:13,5:6,6:14,7:8,8:9,10:11,11:12};
function spurt(m,j,life,amp,wp,dirv,jet){SP.push({m,j,wp:wp||null,t:0,life,amp,ph:rnd(),d:dirv||null,acc:0,jet:jet||0});if(SP.length>24)SP.shift()}
function spurtTick(dt){for(let i=SP.length;i--;){const s=SP[i],m=s.m;s.t+=dt;sA=m;if(s.t>s.life||!m){SP.splice(i,1);continue}
  const u=1-s.t/s.life,pw=Math.pow(u,1.15)*s.amp;let o,d;
  if(s.wp){o=wpos(m,s.wp.j,s.wp.lp);d=s.d||[0,0,1]}
  else{o=B.world(m,s.j,0,0,0);const c=CH[s.j];if(c!=null){const q=B.world(m,c,0,0,0);d=[q[0]-o[0],q[1]-o[1],q[2]-o[2]];const l=Math.hypot(d[0],d[1],d[2])||1;d=[d[0]/l,d[1]/l,d[2]/l]}else d=[0,0,1]}
  const p=(s.t*1.3+s.ph)%1,pulse=s.jet?(s.t<s.jet?1:0):p<.22?1-p/.22*.4:0;let n=(pulse>0?(s.jet?90:55)*pw:5*pw*.5)*dt+s.acc;const k=Math.floor(n);s.acc=n-k;/*r9 looks: a jet is one hard push, then drips*/
  const vx=m.vx||0,vy=m.vy||0;
  const spr=s.jet?.1:.28;for(let q=0;q<k;q++){const sp=(pulse>0?rr(2.0,4.2)*(.55+.6*pw)*(s.jet?1.25:1):rr(.4,1.1)),a=Math.atan2(d[1],d[0])+rr(-spr,spr),h=Math.hypot(d[0],d[1]),el=d[2]+rr(-.1,.2)*(s.jet?.4:1);
    add(pulse>0&&rnd()<.3?3:0,o[0]+rr(-.03,.03),o[1]+rr(-.03,.03),Math.max(.06,o[2]),Math.cos(a)*h*sp+vx*.5,Math.sin(a)*h*sp+vy*.5,el*sp+(pulse>0?rr(.9,2.1):.4),rr(.016,.03),rr(.8,1.4),rnd()<.2?1:0)}}}
/* ---- hooks ---- */
let inSever=false;
/*r9 looks: the spray at the moment of the hit follows the wound's look: a fan along the swing (slash), a heavy gout with chunks (chop),
  a jet as the point comes out and then drips (puncture), flecks (tear), nothing or spit (bruise), a burst and mist (smash).
  Directions come from the wound itself: the blade's travel and the surface normal, turned from bind space into the world. */
function wvec(m,j,v){const B0=B.BI[m.st|0]||B.BI[0],o=j*12,l0=B0[o]*v[0]+B0[o+1]*v[1]+B0[o+2]*v[2],l1=B0[o+3]*v[0]+B0[o+4]*v[1]+B0[o+5]*v[2],l2=B0[o+6]*v[0]+B0[o+7]*v[1]+B0[o+8]*v[2],
  p=B.world(m,j,0,0,0),q=B.world(m,j,l0*.3,l1*.3,l2*.3),x=q[0]-p[0],y=q[1]-p[1],z=q[2]-p[2],h=Math.hypot(x,y,z)||1;return[x/h,y/h,z/h]}
function spray(x,y,z,d,n,spd,spread,up,r0,r1,big,dark){for(let i=0;i<n;i++){const a=Math.atan2(d[1],d[0])+rr(-spread,spread),h=Math.max(.25,Math.hypot(d[0],d[1])),sp=rr(.55,1)*spd;
  add(rnd()<big?3:0,x+rr(-.04,.04),y+rr(-.04,.04),z+rr(-.05,.05),Math.cos(a)*h*sp,Math.sin(a)*h*sp,(d[2]+rr(-.2,.35))*sp+up*rr(.5,1.2),rr(r0,r1),rr(.7,1.2),rnd()<dark?1:0)}}
function burstWound(m,w){sA=m;sD=w.a;try{burst(m,w)}finally{sA=sD=null}}
function burst(m,w){if(gore()<1||!B)return;const P0=wpos(m,w.j,w.lp),a=w.a,dir=a?Math.atan2(m.y-a.y,m.x-a.x):rnd()*TAU,s=w.s,k=w.k,v=w.stump!=null?'chop':w.v||'slash',x=P0[0],y=P0[1],z=P0[2];
  let tv=null,nv=null;try{tv=wvec(m,w.j,w.dir||[0,0,-1]);nv=wvec(m,w.j,w._n||(w._n=normalOf(m,w)))}catch(e){}
  if(!tv||tv.some(isNaN))tv=[Math.cos(dir),Math.sin(dir),0];if(!nv||nv.some(isNaN))nv=[-Math.cos(dir),-Math.sin(dir),.2];
  const td=Math.atan2(tv[1],tv[0]);
  if(v==='slash'){/* a thin fan thrown along the swing, drops strung out along the cut */
    spray(x,y,z,[tv[0]+nv[0]*.35,tv[1]+nv[1]*.35,tv[2]*.5+.15],Math.round(4+5*s),3.0+3.2*s,.32,.6,.010,.024,.06,.15);streaks(x,y,z,td,1+Math.round(s*1.5),5+3*s);
    for(let i=0;i<1+Math.round(2*s);i++){const u=rr(-.12,.12)*(1+s);add(0,x+tv[0]*u,y+tv[1]*u,z+tv[2]*u,tv[0]*rr(2,4)+nv[0],tv[1]*rr(2,4)+nv[1],rr(.2,1.4),rr(.012,.022),rr(.5,.9))}
    if(s>.7)mist(x,y,z,td,5)}
  else if(v==='chop'){/* a heavy gout: big slow drops and dark chunks, pouring out and down */
    spray(x,y,z,[nv[0]*.8+tv[0]*.4,nv[1]*.8+tv[1]*.4,.1],Math.round(4+6*s),1.6+1.8*s,.65,.9,.022,.042,.45,.35);
    for(let i=0;i<1+Math.round(2*s);i++)add(3,x,y,z,nv[0]*rr(.6,1.4),nv[1]*rr(.6,1.4),rr(.2,.9),rr(.045,.06),rr(.8,1.1),1);
    if(s>.6){spurt(m,w.j,.9+1.4*s,.55+.4*s,w,[nv[0]*.7,nv[1]*.7,.3]);mist(x,y,z,td,6)}}
  else if(v==='puncture'){/* the point comes out: a jet back along the thrust, then drips */
    spurt(m,w.j,.22+.25*s,.8+.6*s,w,[nv[0]*.9,nv[1]*.9,nv[2]*.5+.12],.12+.12*s);
    if(s>.5)spurt(m,w.j,1+1.6*s,.35+.3*s,w,[nv[0]*.5,nv[1]*.5,-.4])}
  else if(v==='tear'){/* flecks: many small drops, wide and quick */
    spray(x,y,z,[tv[0]+nv[0]*.5,tv[1]+nv[1]*.5,.2],Math.round(7+8*s),2.2+2.4*s,.9,.5,.007,.014,0,.3)}
  else if(v==='bruise'){/* nothing; a blow to the head makes him spit blood */
    if(w.j===2&&s>.25){const f=wvec(m,2,[0,1,0]),mo=B.world(m,2,0,.11,.03);spray(mo[0],mo[1],mo[2],[f[0],f[1],.15],Math.round(3+4*s),1.6+1.4*s,.45,.4,.006,.013,0,.2);mist(mo[0],mo[1],mo[2],Math.atan2(f[1],f[0]),3)}}
  else{/* smash: a burst all round the blow, and a mist */
    for(let i=0;i<Math.round(7+9*s);i++){const an=rnd()*TAU,ux=-nv[1],uy=nv[0],r=rr(.5,1.3),dx=nv[0]+Math.cos(an)*ux*r,dy=nv[1]+Math.cos(an)*uy*r,dz=nv[2]+Math.sin(an)*r*.8,sp=rr(1.6,3.6)*(.7+.5*s);
      add(rnd()<.15?3:0,x,y,z,dx*sp,dy*sp,dz*sp+rr(.4,1.4),rr(.010,.024),rr(.6,1),rnd()<.3?1:0)}
    mist(x,y,z,Math.atan2(nv[1],nv[0]),8+Math.round(6*s))}
  /* the one who struck is spattered, and the blade takes it */
  if(a){const A=bd(a),sev=v==='bruise'?.15:k==='crush'?.4:1;A.w=Math.min(1,A.w+.08*s*sev+.02);A.h=Math.min(1,A.h+.10*s);a.gore=Math.min(1,(a.gore||0)+.06*s*sev);if(Math.hypot(a.x-m.x,a.y-m.y)<1.6&&rnd()<.5)A.s=Math.min(1,A.s+.08*s)}}
const oWd=H.wounded;H.wounded=(m,w)=>{if(oWd)oWd(m,w);if(!api.on||gore()<1||inSever)return;try{burstWound(m,w)}catch(e){api.err=e}};
const oSv=H.sever;H.sever=(m,j,dir,a,q,C)=>{if(oSv)oSv(m,j,dir,a,q,C);if(!api.on||gore()<2||!B)return;try{
  const o=B.world(m,j,0,0,0),d=typeof dir==='number'?dir:rnd()*TAU,head=j===2;
  fan(o[0],o[1],o[2],d,9,3.4,.8,'cut');streaks(o[0],o[1],o[2],d,2,6.5);mist(o[0],o[1],o[2],d,8);
  spurt(m,j,head?6:5,head?1:.9,null,null);if(CH[j]!=null||head)spurt(m,j,2.2,.6);
  const bl=bd(m);bl.dn=1;m.gore=Math.min(1,(m.gore||0)+.3);if(a){const A=bd(a);A.w=Math.min(1,A.w+.2);A.h=Math.min(1,A.h+.3);a.gore=Math.min(1,(a.gore||0)+.2)}
  /* blood around the cut on the body, painted by the shader */
  if(!(m.wnd&&m.wnd.some(w=>(w.j===j||w.stump===j)&&F.T-w.t<.05&&w.s>.8))&&F.addWound){inSever=true;try{F.addWound(m,j,[0,0,0],1,'cut',a,[Math.cos(d),Math.sin(d),0])}finally{inSever=false}}
  stamp(0,m.x+Math.cos(d)*.3,m.y+Math.sin(d)*.3,.2,.16,d,.8);pooling(m,1.35)}catch(e){api.err=e}};
/* ---- pools and trails ---- */
function pooling(m,boost){const b=bd(m);if(b.pool&&!boost)return;const g=Math.min(1,(m.gore||0)+.2*((m.wnd&&m.wnd.length)||0)+(m.lost?.35:0)),bt=F.mode==='battle'?.85:1;
  const R=(.42+.55*g)*Math.min(1.25,boost||1)*rr(.9,1.15)*bt;if(b.pool){b.pool.R=Math.max(b.pool.R,R);b.pool.l=Math.max(b.pool.l,b.pool.t+8);return}
  b.pool={R,r:.12,t:0,l:rr(10,18),nx:0,x:m.x,y:m.y};if(POOL.length>40)POOL.shift();POOL.push(b.pool)}
function poolTick(dt){for(let i=POOL.length;i--;){const p=POOL[i];p.t+=dt;if(p.t>p.l){POOL.splice(i,1);continue}const u=p.t/p.l;p.r=p.R*(1-(1-u)*(1-u));p.nx-=dt;
  if(p.nx<=0){p.nx=.38;const a=rnd()*TAU,d=p.r*rr(.05,.45),rd=Math.max(.1,p.r*rr(.4,.65)),A=rd/.6;stamp(1,p.x+Math.cos(a)*d,p.y+Math.sin(a)*d,A,A*rr(.8,1.1),rnd()*6.28,.46)}}}
/* ---- per step ---- */
const tipPrev=new WeakMap();let mAcc=0,mN=0;
function tick(dt,men,T){if(gore()<1||!api.on)return;const t0=api.prof?performance.now():0;
  /* particles */
  const dr=Math.exp(-dt*3.2);for(let i=P.length;i--;){const p=P[i];p.t+=dt;let dead=p.t>p.l;
    if(!dead){if(p.k===2){p.vx*=dr;p.vy*=dr;p.vz=p.vz*dr-1.6*dt}else p.vz-=9.8*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;if(p.z<.02){p.z=.02;dead=true}}
    if(dead){if(p.k!==2)land(p);const l=P.pop();if(i<P.length)P[i]=l}}
  for(let i=LAND.length;i--;){const l=LAND[i];l.t+=dt;if(l.t>l.l){const q=LAND.pop();if(i<LAND.length)LAND[i]=q}}
  const t1=api.prof?performance.now():0;spurtTick(dt);sA=null;poolTick(dt);const t2=api.prof?performance.now():0;
  mAcc+=dt;if(++mN%4){if(api.prof){const t3=performance.now();api.cost+=t3-t0;api.steps++;api.seg[0]+=t1-t0;api.seg[1]+=t2-t1}return}const dtm=mAcc;mAcc=0;
  for(let i=0;i<men.length;i++){const m=men[i],b=m.bld,w=m.wnd;
    if(m.dead){if(b&&b.dn)continue;if(!b&&!w&&!(m.gore>0))continue}else if(!w&&!m.maim&&!(b&&(b.w>.3||b.pool)))continue;
    const B2=b||bd(m);
    if(m.dead||m.maim){if(!B2.pool&&((m.gore||0)>.05||(m.wnd&&m.wnd.length)||m.maim||m.lost))pooling(m,m.maim?1.1:1);if(m.dead&&!B2.dn){B2.dn=1;if(B2.pool)B2.pool.l=Math.max(B2.pool.l,B2.pool.t+rr(9,16))}}
    /* trail while crawling or dragging */
    if(!m.dead&&m.maim){if(B2.lx==null){B2.lx=m.x;B2.ly=m.y;B2.tl=0}else{const dx=m.x-B2.lx,dy=m.y-B2.ly,l=Math.hypot(dx,dy);
      if(l>.3){const sp=l/dtm;if(sp<.9&&B2.tl<4&&rnd()<.7){const f=1-B2.tl/4,g=Math.min(1,(m.gore||0)+.3);if(rnd()<.55)stamp(5,(m.x+B2.lx)/2,(m.y+B2.ly)/2,l*.3*rr(.5,1)+.05,(.04+.035*g)*f+.015,Math.atan2(dy,dx)+rr(-.25,.25),.6);else stamp(0,m.x+rr(-.05,.05),m.y+rr(-.05,.05),(.05+.05*g)*f+.02,(.04+.04*g)*f+.015,rnd()*6.28,.8);B2.tl+=l}B2.lx=m.x;B2.ly=m.y}}}
    /* drips from the wounds of the living (and a little after death) */
    if(m.wnd&&m.wnd.length&&(!m.dead||T-m.t0<4)&&B){let rate=Math.min(5,(m.bleed||0)*.7);for(let q=m.wnd.length;q--&&q>=m.wnd.length-3;){const w=m.wnd[q];const age=T-w.t;if(age<14&&w.s>.15)rate+=Math.max(0,.9*w.s*(1-age/14))}
      if(rate>0){B2.acc+=rate*dtm;while(B2.acc>=1){B2.acc-=1;const w=m.wnd[m.wnd.length-1-(rnd()*Math.min(3,m.wnd.length)|0)],o=wpos(m,w.j,w.lp);sA=m;add(0,o[0],o[1],Math.max(.05,o[2]),(m.vx||0)*.4+rr(-.15,.15),(m.vy||0)*.4+rr(-.15,.15),rr(-.2,.4),rr(.010,.018),1.6,rnd()<.5?1:0)/*r9 looks: smaller drips*/;sA=null}}}
    /* a bloody blade flings drops when it swings */
    if(B2.w>.3&&!m.dead&&m.clip&&m.row>=0&&B){const L=((F.W&&F.W[m.w]&&F.W[m.w].L)||.8)*(m.k||1),tp=B.world(m,14,0,L*.9,0),pv=tipPrev.get(m);tipPrev.set(m,tp);
      if(pv){const dx=tp[0]-pv[0],dy=tp[1]-pv[1],dz=tp[2]-pv[2],sp=Math.hypot(dx,dy,dz)/dtm;if(sp>5&&rnd()<.5*B2.w){const a=Math.atan2(dy,dx);add(0,tp[0],tp[1],tp[2],Math.cos(a)*sp*.3+rr(-.3,.3),Math.sin(a)*sp*.3+rr(-.3,.3),rr(-.2,1),rr(.014,.022),.8,1)}}}
    if(B2.w>0)B2.w*=1-dtm*.004;
    if(api.test&&m.bleed>0){m.bleed*=Math.exp(-dtm/5);if(m.bleed<.05)m.bleed=0}}
  if(api.prof){const t3=performance.now();api.cost+=t3-t0;api.steps++;api.seg[0]+=t1-t0;api.seg[1]+=t2-t1;api.seg[2]+=t3-t2}}
const oT=PLUG.tick;PLUG.tick=(dt,men,T)=>{const r=oT?oT(dt,men,T):undefined;try{tick(dt,men,T)}catch(e){api.err=e}return r};
const oK=PLUG.kill;PLUG.kill=(a,d)=>{if(oK)oK(a,d);try{if(gore()<1||!a)return;const A=bd(a);A.w=Math.min(1,A.w+.1);A.h=Math.min(1,A.h+.18);a.gore=Math.min(1,(a.gore||0)+.14);bd(d);if(Math.hypot(a.x-d.x,a.y-d.y)<1.8)A.l=Math.min(1,A.l+.1)}catch(e){}};
/* TEST-ONLY: until wounds.js exists nothing records wounds on a hit. Blood.test=true does it here, from the blow's contact point. */
const oW=PLUG.wound;PLUG.wound=(a,d,q,C,dir,dmg)=>{if(oW)oW(a,d,q,C,dir,dmg);if(!api.test||!C||!d||!B||!F.addWound||(q&&(q.kick||q.shield||q.body)))return;try{
  let bj=1,bd2=9;for(const j of[0,1,2,3,4,5,6,7,8,10,11]){const o=B.world(d,j,0,0,0),e=Math.hypot(o[0]-C[0],o[1]-C[1],(o[2]-(C[2]??1))*.6);if(e<bd2){bd2=e;bj=j}}
  const kd=(F.W[a.w]||{}).kind,k=kd==='spear'?'stab':kd==='mace'||kd==='club'||(F.W[a.w]||{}).crush?'crush':'cut',s=cl(.3+(dmg||1)*.18+(q&&q.heavy?.2:0),.2,1),dr=typeof dir==='number'?dir:0;
  F.addWound(d,bj,B.local(d,bj,C,false),s,k,a,[Math.cos(dr),Math.sin(dr),-.1]);d.bleed=Math.min(6,(d.bleed||0)+1.2*s*3)}catch(e){api.err=e}};
/* ---- drawing: particles and fresh splashes on the overlay (called at the end of FX.draw) ---- */
const INK='#2a0b09',BR='#cf2218',DK='#8a1611',WET='#a3160f',OLD='#6d100c';/* modern look: blood in the air is dark and small, not red confetti */
/*r9 looks: drops are drawn as short motion streaks along their flight (no more round balls); in the modern look without ink, smaller,
  and the fresh splashes on the ground are small and soft */
/* seen from afar every drop is the same hairline: those go out as one path per colour instead of two strokes each. bat: x,y (drop), x,y (tail) */
const bat=[[],[]];function thin(g,L,col,w){if(!L.length)return;g.globalAlpha=1;g.strokeStyle=col;g.lineWidth=w*.55;g.beginPath();for(let i=0;i<L.length;i+=4){g.moveTo(L[i],L[i+1]);g.lineTo(L[i+2],L[i+3])}g.stroke();
  g.lineWidth=w;g.beginPath();for(let i=0;i<L.length;i+=4){g.moveTo(L[i],L[i+1]);g.lineTo(L[i]+(L[i+2]-L[i])*.25,L[i+1]+(L[i+3]-L[i+1])*.25)}g.stroke();L.length=0}
function draw(g,pr,k,V){if(gore()<1||!api.on||(!P.length&&!LAND.length))return;const kk=V&&V.ppm?V.ppm/V.dpr:k;if(kk<14)return;const t0=api.prof?performance.now():0;g.save();g.lineCap='round';g.lineJoin='round';
  const md=typeof Paint!=='undefined'&&Paint.style===1,sw=V&&V.w?V.w/V.dpr+30:1e5,sh=V&&V.w?V.h/V.dpr+30:1e5,off=p=>p[0]<-30||p[0]>sw||p[1]<-30||p[1]>sh;
  for(let i=0;i<LAND.length;i++){const l=LAND[i],q=l.t/l.l,p=pr([l.x,l.y,.02]);if(off(p))continue;const r=Math.max(1.2,kk*l.r*(md?.7:1)*(1-q*.3));g.globalAlpha=md?(1-q)*.85:1-q*q;g.fillStyle=md?DK:BR;g.beginPath();g.ellipse(p[0],p[1],r*l.e,r*.62,-Math.atan2(Math.sin(l.ang)*.5,Math.cos(l.ang))*.4,0,TAU);g.fill();if(!md){g.strokeStyle=INK;g.lineWidth=Math.max(.8,kk*.006);g.stroke()}}
  g.globalAlpha=1;
  for(let i=0;i<P.length;i++){const s=P[i],p=pr([s.x,s.y,s.z]);if(off(p)||s.z>.3&&self.Feel&&(s.A||s.D)&&(Feel.behind(s.A,s.x,s.y,s.z)||Feel.behind(s.D,s.x,s.y,s.z)))continue;
    if(s.k===2){const q=s.t/s.l;g.globalAlpha=(1-q)*(md?.5:.8);g.fillStyle=md?WET:BR;g.beginPath();g.arc(p[0],p[1],Math.max(.9,kk*s.r*(md?.8:1)),0,TAU);g.fill();continue}
    const w=Math.max(md?1.1:1.6,kk*s.r*(md?s.k===3?.95:.8:s.k===3?1.9:1.5)),col=md?s.col?OLD:WET:s.col?DK:BR,q=s.t/s.l,sp=Math.hypot(s.vx,s.vy,s.vz);g.globalAlpha=q>.8?(1-q)/.2:1;
    const tl=Math.min(sp*(s.k===1?.035:md?.02:.014),s.k===1?.15:md?.09:.06);
    if(tl*kk>w*.6){const b=pr([s.x-s.vx/sp*tl,s.y-s.vy/sp*tl,s.z-s.vz/sp*tl]);if(md&&w===1.1&&q<=.8){bat[s.col?1:0].push(p[0],p[1],b[0],b[1]);continue}if(!md&&s.k===3){g.strokeStyle=INK;g.lineWidth=w+Math.max(1.2,kk*.006);g.beginPath();g.moveTo(p[0],p[1]);g.lineTo(b[0],b[1]);g.stroke()}
      g.strokeStyle=col;g.beginPath();g.moveTo(p[0],p[1]);g.lineTo(b[0],b[1]);g.lineWidth=w*.55;g.stroke();g.lineWidth=w;g.beginPath();g.moveTo(p[0],p[1]);g.lineTo(p[0]+(b[0]-p[0])*.25,p[1]+(b[1]-p[1])*.25);g.stroke();continue}
    g.fillStyle=col;g.beginPath();g.arc(p[0],p[1],w*.5,0,TAU);g.fill();if(!md){g.strokeStyle=INK;g.lineWidth=Math.max(1,kk*.005);g.stroke()}}
  thin(g,bat[0],WET,1.1);thin(g,bat[1],OLD,1.1);g.restore();if(api.prof)api.ms=performance.now()-t0}
if(typeof FX!=='undefined'&&FX.draw){const oD=FX.draw;FX.draw=function(g,pr,k,V,mode){oD.call(this,g,pr,k,V,mode);try{draw(g,pr,k,V)}catch(e){api.err=e}}}
/* ---- wound rows for the man shader: called through Marks.draw, after the men's rows are known and before Paint.frame ---- */
let lastN=0;
function fillRows(){const R=api.rows;if(!R)return;if(lastN)R.fill(0,0,lastN*WW*4);lastN=0;if(gore()<1||!api.on)return;
  /* lead: one row per man, and the same wounds on every cut piece gore.js draws (Gore.extra: [row, man]) */
  const one=(m,r)=>{if(r==null||r<0||r>=Paint.MAXM)return;const b=m.bld,w=m.wnd;if(!b&&!w&&!(m.gore>0))return;
    const o=r*WW*4;if(r>=lastN)lastN=r+1;
    if(w)for(let q=0;q<w.length&&q<8;q++){const x=w[q],c=o+q*12,bp=x.bp,dr=x.dir||[0,0,-1],dl=Math.hypot(dr[0],dr[1],dr[2])||1,nm=x._n||(x._n=normalOf(m,x));/*r9 looks: look, side and normal*/
      R[c]=bp[0];R[c+1]=bp[1];R[c+2]=bp[2];R[c+3]=Math.max(.05,Math.min(1,x.s))+2*(x.stump!=null?6:LOOK[x.v]??TAUK2[x.k]??0)+16*SIDE(x.j);R[c+4]=dr[0]/dl;R[c+5]=dr[1]/dl;R[c+6]=dr[2]/dl;R[c+7]=x.t;R[c+8]=nm[0];R[c+9]=nm[1];R[c+10]=nm[2];R[c+11]=0}
    const c=o+24*4;if(b){R[c]=b.w;R[c+1]=b.s;R[c+2]=b.h;R[c+3]=b.l}R[c+4]=m.gore||0;R[c+5]=Math.min(1,(m.bleed||0)/4);R[c+6]=m._nose||0};/*r9 looks: nose blood after a helmet blow*/
  const men=F.men;for(let i=0;i<men.length;i++)one(men[i],men[i].row);
  if(typeof Gore!=='undefined'&&Gore.extra)for(const x of Gore.extra)one(x[1],x[0])}
/*r9 looks: look ids for the shader, the side blood runs to (0 down the body, 1 left arm, 2 right arm, 3 face), and the surface normal at
  the wound in bind space (from where wounds.js put it: on a limb capsule, the head sphere or the torso box), cached on the wound as w._n */
const LOOK={slash:0,chop:1,puncture:2,tear:3,bruise:4,smash:5},TAUK2={cut:0,stab:2,crush:4,arrow:2},SIDE=j=>j===3||j===4?1:j===5||j===6?2:j===2?3:j>=7&&j<=12?4:0;
function normalOf(m,x){const j=x.j,l=x.lp||[0,.1,0];let n;
  if(x.stump!=null){const B0=B.BI[m.st|0]||B.BI[0],o=x.stump*12;return[B0[o+6],B0[o+7],B0[o+8]]}
  if(j===2)n=[l[0],l[1]-.02,l[2]-.11];else if(j<=1)n=[l[0]/.19,(l[1]-.01)/.14,l[2]>.53?.8:0];else if(j===9||j===12||j>=13)n=[0,1,0];else n=[l[0],l[1],0];
  let h=Math.hypot(n[0],n[1],n[2]);if(h<1e-4){n=[0,1,0];h=1}const B0=B.BI[m.st|0]||B.BI[0],o=j*12,a=n[0]/h,b=n[1]/h,cc=n[2]/h,
  X=B0[o]*a+B0[o+3]*b+B0[o+6]*cc,Y=B0[o+1]*a+B0[o+4]*b+B0[o+7]*cc,Z=B0[o+2]*a+B0[o+5]*b+B0[o+8]*cc,k=Math.hypot(X,Y,Z)||1;return[X/k,Y/k,Z/k]}
if(typeof Marks!=='undefined'&&Marks.draw){const oM=Marks.draw;Marks.draw=function(n,near,vis){try{fillRows()}catch(e){api.err=e}return oM.call(this,n,near,vis)}}
/*r9 looks: weapon events. A caved or knocked helmet ('helm') bloodies the nose and makes him spit; a pinned man ('pin') jets again.*/
if(typeof Arms!=='undefined'&&Arms.hear)Arms.hear.push((n,o)=>{if(!api.on||gore()<1||!o||!o.m||!B)return;const m=o.m;
  if(n==='helm'){if(!m._nose||F.T-m._nose>20)m._nose=F.T;const f=wvec(m,2,[0,1,0]),mo=B.world(m,2,0,.11,.03);spray(mo[0],mo[1],mo[2],[f[0],f[1],.15],4,2,.45,.4,.006,.013,0,.2)}
  else if(n==='pin'){const w=m.wnd&&m.wnd[m.wnd.length-1];if(w&&w.v==='puncture'&&F.T-w.t<.3){const nv=wvec(m,w.j,w._n||(w._n=normalOf(m,w)));spurt(m,w.j,.3,1,w,[nv[0],nv[1],.2],.2)}}});
const oRs=F.reset;F.reset=function(s){P.length=SP.length=LAND.length=POOL.length=0;lastN=lastN;return oRs.call(this,s)};
Object.assign(api,{P,SP,POOL,spurt,fan,burstWound,fillRows});
return api})();
self.Blood=Blood;
