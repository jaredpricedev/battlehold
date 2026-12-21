/* gait.js: how men carry their weight. Walking, running, turning on the spot, standing, fighting stance and duel footwork.
   Hooks: PLUG.feet (where each foot goes and when), PLUG.walk (what the body does above the feet), PLUG.duel (rhythm around the duel target).
   The feet are planted for real: a foot never slides while it is down. A step starts when the foot is far behind (or turned away) and
   lands ahead of where the body will be. The hips sink to what the planted legs allow, so knees never lock, and that gives the bob.
   Per man data lives in m.myGait. Its own random numbers, so the engine's random stream is not disturbed. */
(()=>{
const F=Fight,PLUG=F.PLUG,{clamp,mix,sm,ang}=F,STF=F.STF,PI=Math.PI,sin=Math.sin,cos=Math.cos,hyp=(a,b)=>sqrt(a*a+b*b),sqrt=Math.sqrt,B=Body;
const {HX,HY,HZ,LEAN,ROLL,TWIST,HYAW,HPIT,HL,HR,WD,PELV}=B;
const STR=[[-.13,.06],[.13,-.06]];
const green=m=>m.st===0&&!m.gift&&!m.shoots,master=m=>m.st===2||!!m.awake;
const rd=g=>(g.s=g.s*16807%2147483647)/2147483647;
const AG={dancer:1,duelist:.85,twin:.6,brawler:.35,reaper:.25,wall:.25,drill:.3};
function init(m){let s=(m.ph*9973|0)%2147483000+11;const g=m.myGait={s,ok:0,run:0,rt:0,sv:0,sp:0,vf:0,rf:0,fg:0,fw:0,dh:0,hx:0,ro:0,tw:0,ln:0,ld:0,ldT:0,ldN:2,ph:m.ph,aw:0,
  lt:[-9,-9],lf:[.06,.06],o:[0,0,0,0,0,0],hx2:[0,0],hy2:[0,0],yw:[0,0],bx:[0,0],by:[0,0],ste:[0,0],su:[1,1],lg:null,si:null,dust:0,wv:1,lead:0,stop:0,still:0,fr:0,rs:0,bn:0,cap:9,vx:m.vx,vy:m.vy,ac:.8+m.ph%1*.45,lm:0,bad:1,dip:0,fsw:0,
  /* set later, named here so that every man's record has one shape; NaN keeps the number fields numbers */hp:NaN,hq:NaN,hs:NaN,hc:NaN,hT:-1,den:NaN,lnA:0,ic:0,sk:0,tb:null,rr:0,wf:1,lf2:1,ag:0,rk:1,shl:1,two:1,wp:1,gr:0,ma:0,stl:'',stn:0,sti:0,stp:0,ldP:undefined};
  g.wv=green(m)?(rd(g)<.35?.72:rd(g)<.5?1.18:1):1;g.ldN=1+rd(g)*3;return g}
F.season(init({ph:1,vx:0,vy:0,st:1}));
const fm=(m,g)=>m.fight?1:0;
/* where foot i wants to rest, relative to the body (lateral, forward) */
function info(m,g){const t=STF[m.stance]||STF[m.style]||STF._;g.tb=t;g.rr=t[0][1]<t[1][1]?0:1;g.wf=(!m.stance&&PLUG.wideness?PLUG.wideness(m):1)*g.wv;g.lf2=green(m)?1.12:master(m)?.86:1;g.ic=20+(rd(g)*20|0);g.ag=m.fight?(AG[m.style]||.3):0;g.rk=m.st===2||m.awake?.65:m.st===0&&!m.gift?.5:1;g.shl=m.sh&&m.sh.startsWith('sh_')?.3:1;g.two=m.lh?.2:1;g.wp=m.w?.65:1;g.gr=green(m)?1:0;g.ma=master(m)?1:0;g.stl=m.style;
  /* a bad leg: which one, and how much he spares it */const w=m.wm;g.lm=w&&w.leg>.05?clamp(w.leg*.55+.25*(1-m.hp/m.max),0,1):0;if(w)g.bad=w.legS>0?1:0}
function home(m,g,i,k,fmix,hs,hc,s){
  let sx,sy;const t=g.tb;
  if(fmix>0){const w=g.wf,lf=g.lf2;sx=t[i][0]*w;sy=t[i][1]*lf;
    if(fmix<1){const a=s>1.6?.09:.13,wx=i?a:-a,wy=i?-.04:.04;sx=mix(wx,sx,fmix);sy=mix(wy,sy,fmix)}}
  else{const a=s>2?.085:s>.5?.115:.135;sx=i?a:-a;sy=i?-.05:.05}
  const o=g.o,ox=o[i*3]*k,oy=o[i*3+1]*k;
  g.hx2[i]=m.x+(hs*sx+hc*sy)*k+hs*ox+hc*oy+g.bx[i];g.hy2[i]=m.y+(-hc*sx+hs*sy)*k-hc*ox+hs*oy+g.by[i]}
/* rear foot of the stance (the one with the smaller forward number) */

function yawT(m,g,i,fmix){const side=i?-1:1;if(fmix>0.5){const r=g.rr===i,st=m.style;const a=r?(st==='duelist'?.95:green(m)?(g.wv<1?.2:.8):master(m)?.38:.55):.08;return m.h+side*a}return m.h+side*(i?.16:.11)}
function lift(m,g,i,d,lf,T){const q=m.feet[i];q.u=0;q.d=d;q.sx=q.x;q.sy=q.y;q.sh=q.h;g.lf[i]=lf}
function land(m,g,i,T,run,still,big){const q=m.feet[i];g.lt[i]=T;q.z=.07;
  if(still){const o=g.o,a=master(m)?.4:green(m)?1.3:1;o[i*3]=(rd(g)-.5)*.06*a;o[i*3+1]=(rd(g)-.5)*.08*a;g.ste[i]=0}
  if(big&&F.fx.length<120){F.dust([q.x,q.y,.05],big)}
  else if(run&&g.rf>.7&&F.fx.length<80&&rd(g)<.07)F.dust([q.x,q.y,.05],1)}
function hold(m,g,c,dt){
  /* a man needs a few strides to reach his pace: the engine gives him full speed in a tenth of a second. Duels keep their quick feet */
  {const v2=m.vx*m.vx+m.vy*m.vy;if((!c||c.soft)&&!m.duel&&v2>.2&&v2>g.vx*g.vx+g.vy*g.vy){const ax=m.vx-g.vx,ay=m.vy-g.vy,a=hyp(ax,ay),mx=(m.routed?7:4.6)*g.ac*dt;if(a>mx){const q=1-mx/a;m.vx-=ax*q;m.vy-=ay*q;m.x-=ax*q*dt;m.y-=ay*q*dt}}
  g.vx=m.vx;g.vy=m.vy}
  /* turning: the engine swings the body round in about a tenth of a second; hold that to a believable turn rate so the feet can pivot */
  if(g.hp!==g.hp)g.hp=m.h;
  if(!c||c.soft){const dh=ang(m.h-g.hp),mx=(m.fight?6:hyp(m.vx,m.vy)>.3?4.6:3.8)*dt;if(dh>mx)m.h=g.hp+mx;else if(dh<-mx)m.h=g.hp-mx}
  g.hp=m.h;}
/* for a man whose feet are worked less often than he moves (fight.js) */
PLUG.hold=(m,dt)=>{const g=m.myGait,c=m.clip;if(!g||m.dead||m.maim||c&&c.down||m.fall>.12||m.fall<-.12||m.air>.03)return;g.hT=F.T;hold(m,g,c,dt)};
const oldFeet=PLUG.feet;
PLUG.feet=(m,dt)=>{
  if(oldFeet&&oldFeet(m,dt))return true;
  if(m.dead)return true;
  const g=m.myGait||init(m),c=m.clip;
  if(c&&c.down||m.fall>.12||m.fall<-.12||m.air>.03){g.ok=0;return false}
  if(g.hT!==F.T)hold(m,g,c,dt);
  /* a man standing still with settled feet needs a check only now and then */
  if((!c||c.soft)&&m.feet[0].u>=1&&m.feet[1].u>=1&&m.vx*m.vx+m.vy*m.vy<4e-4&&!m.kx&&!m.ky&&g.hs===g.hs&&Math.abs(m.h-g.hq)<.004&&g.sk>0){g.sk--;g.ok=1;g.sv=0;g.vf=0;g.run=0;g.rt=0;return true}
  g.sk=m.pace>1?1:5;g.hq=m.h;
  const f=m.feet,k=m.k||1,T=F.T,wx=m.vx+(m.kx||0),wy=m.vy+(m.ky||0),spd=hyp(wx,wy),s=spd/k,hs=sin(m.h),hc=cos(m.h);
  if(--g.ic<=0||!g.tb)info(m,g);
  g.ok=1;g.sv=s;g.hs=hs;g.hc=hc;g.vf=(wx*hc+wy*hs)/k;
  /* running needs speed held for a moment, so a short lunge is not a sprint */
  if(s>2.3)g.rt=Math.min(1,g.rt+dt*4);else g.rt=Math.max(0,g.rt-dt*3);
  if(!g.run&&g.rt>=1){g.run=1}else if(g.run&&s<1.8){g.run=0;g.stop=1}
  let lw=0,bw=0;if(c){if((c.lunge||c.side)&&c.lt&&c.t<c.Ti&&c.t>c.Ti-c.lt)lw=1;else if((c.back||c.side)&&c.bt&&c.t<c.Ti+.04&&c.t>c.Ti-c.bt)bw=1}
  const commit=c&&!c.soft&&!c.guarding&&!lw&&!bw,run=g.run,fmix=m.fight?1-clamp((s-1.2)/1.1,0,1):0,mov=spd>.15;
  /* stride: step length follows speed, plant time share (duty) is shorter when running */
  const L=Math.min(.55*sqrt(Math.max(s,.05))*(run?1.12:1),run?1.5:1.1)*k,duty=run?.35:.6,Ae=(lw?.24*k:duty*L*.86)*sm(clamp(spd/.4,0,1)),Be=Math.min(duty*L,.46*k);
  g.den=Be*2;const ux=mov?wx/spd:hc,uy=mov?wy/spd:hs,dd=mov?clamp(2*L/spd*(1-duty),.17,spd<.8?.3:.5):.24;
  g.fg+=(fmix-g.fg)*Math.min(1,dt*6);

  /* needs: 1 or more means this foot wants to step */
  home(m,g,0,k,fmix,hs,hc,s);home(m,g,1,k,fmix,hs,hc,s);
  const yw0=yawT(m,g,0,fmix),yw1=yawT(m,g,1,fmix),th=(commit?.30:fmix>0?.10:.11)*k;
  let n0=0,n1=0;
  for(let i=0;i<2;i++){const q=f[i];if(q.u<1)continue;const ex=q.x-g.hx2[i],ey=q.y-g.hy2[i];let n;
    if(mov&&!commit){const al=ex*ux+ey*uy,pe=Math.abs(ex*uy-ey*ux);n=Math.max(-al/Math.max(Be,.08*k),pe/(.2*k));if(g.lm&&i===g.bad)n*=1+.7*g.lm}else n=hyp(ex,ey)/th;
    const yw=Math.abs(ang(q.h-(i?yw1:yw0)))/(commit?1.1:.45);if(yw>n)n=yw;
    if(g.ste[i]>0&&!commit)n=Math.max(n,1.01);
    if(T-g.lt[i]<.07)n=0;
    if(i)n1=n;else n0=n}
  /* lunge: the front foot goes first, the rear foot pushes and trails */
  const fr=g.rr?0:1,rr_=1-fr;
  if(lw&&g.lg!==c){const q=f[fr],o=f[rr_];if(q.u>=1&&o.u>=1){g.lg=c;lift(m,g,fr,Math.min(c.lt*.85,.3),.07*k,T);g.stp=0;g.dust=1;if(F.fx.length<120)F.dust([f[rr_].x,f[rr_].y,.05],2);n0=n1=0}}
  else if(c&&c.swing&&g.si!==c&&c.t<.2&&c.Ti>.3&&!c.lunge&&!c.side&&!c.back){
    g.si=c;const q=f[fr],o=f[rr_];if(q.u>=1&&o.u>=1&&T-g.lt[fr]>.07){const st=(master(m)?.08:.13)*k;g.bx[fr]=hc*st;g.by[fr]=hs*st;lift(m,g,fr,.17,.04*k,T);n0=n1=0}}
  if(!(lw&&g.lg===c&&f[fr].u<1)){
    const first=n0>=n1?0:1;
    for(let z=0;z<2;z++){const i=z?1-first:first,n=i?n1:n0;if(n<1)continue;const q=f[i],o=f[1-i];if(q.u<1)continue;
      if(o.u<1&&!(run&&o.u>.5)&&!(n>1.25&&o.u>.6))continue;
      if(lw&&i===fr)continue;
      if(mov){const lm=g.lm,sp_=i===g.bad;/* off a bad leg the good foot hurries down; the bad one is dragged through */lift(m,g,i,dd*(sp_?1+.2*lm:1-.32*lm),(run?Math.min(.20+.05*(s-2.2),.32):.05+.022*Math.min(s,1.6))*k*(sp_?1-.6*lm:1)*/* tired feet hardly leave the ground */(m.stam<.5?.5+m.stam:1),T)}
      else lift(m,g,i,fmix>0?.2:.26,.05*k,T);
      if(!commit){g.bx[i]=0;g.by[i]=0}
      g.ste[i]=0;break}}
  /* update the feet */
  let su0=1,su1=1;
  for(let i=0;i<2;i++){const q=f[i],o=f[1-i];
    if(q.u<1){const fo=lw&&i===fr;
      q.u=Math.min(1,q.u+dt/q.d);const u=q.u,e=sm(u),rem=q.d*(1-u),Ai=mov?(g.lm&&i!==g.bad?Ae*(1-.6*g.lm):Ae):0;
      const tx=g.hx2[i]+wx*rem+ux*Ai,ty=g.hy2[i]+wy*rem+uy*Ai;
      q.x=mix(q.sx,tx,e);q.y=mix(q.sy,ty,e);q.h=mix(q.sh,q.sh+ang((i?yw1:yw0)-q.sh),e);
      const lf=g.lf[i];/* a runner's heel flicks up behind him early, then the knee drives through */q.z=.07+lf*(run?sin(PI*sqrt(u)*(.55+.45*u)):sin(PI*(u*sqrt(sqrt(u)))));
      const toe=run?1.25:.65,hl=run?-.12:-.32;let p=u<.35?toe*(1-u/.35):0;if(u>.65)p+=hl*sm((u-.65)/.35);q.pit=p;
      if(p>0)q.z+=.1*sin(p);
      if(u>=1){q.u=1;land(m,g,i,T,run,!mov,fo?(g.dust?2:0):g.stop&&run===0?2:0);g.dust=0;g.stop=0}
      if(q.u<1)su0=i?su0:0}
    else{
      const tl=T-g.lt[i];let p=0;
      if(tl<.14)p=(run?-.1:-.28)*(1-sm(tl/.14));
      if(mov){const al=(q.x-g.hx2[i])*ux+(q.y-g.hy2[i])*uy,fr_=clamp((-al/Math.max(Be,.1*k)-.3)/.7,0,1);p+=(run?.5:.6)*sm(fr_)}
      if(lw&&i!==fr)p=.75;
      /* the foot that carries less weight turns on its toe a little; dancers rise on the toes */
      const unl=g.ld*(i?-1:1);if(unl>0)p+=.14*unl*(1-g.sp*.3);
      if(m.fight&&g.rr===i)p+=g.bn*.3;
      q.pit+=(p-q.pit)*Math.min(1,dt*28);
      q.z=.07+(q.pit>0?.1*sin(q.pit):.06*sin(-q.pit))}
  }
  /* support: how much each foot is on the ground, for the body above */
  g.su[0]=f[0].u>=1?1:0;g.su[1]=f[1].u>=1?1:0;
  return true};
/* ---- the body above the feet ---- */
const oldWalk=PLUG.walk;
let cdt=-1,r6,r7,r9,r10,r14,r20,r22,r30;
PLUG.walk=(m,P,dt,T,sp)=>{
  if(oldWalk)oldWalk(m,P,dt,T,sp);
  const g=m.myGait;if(!g)return;const c=m.clip,k=m.k||1,f=m.feet,ok=g.ok;g.ok=0;
  if(dt!==cdt){cdt=dt;const e=x=>Math.min(1,dt*x);r6=e(6);r7=e(7);r9=e(9);r10=e(10);r14=e(14);r20=e(20);r22=e(22);r30=e(30)}
  const fre=ok&&(!c||c.soft||c.guarding);g.fw+=((fre?1:0)-g.fw)*r9;const fw=g.fw;
  if(fw<.002&&!ok)return;
  const fight=m.fight,ag=fight?(AG[m.style]||.3):0,rank=g.rk,gr=g.gr,ma=g.ma;
  g.sp+=(g.sv-g.sp)*r7;g.rf+=((g.run?1:0)-g.rf)*r6*.9;
  const sv=g.sp,wk=sv>=.5?1:sv<=0?0:sm(sv*2),rf=g.rf,fgt=g.fg,sw=1-wk,run=g.run;
  const hs=g.hs,hc=g.hc;
  /* feet front-to-back along his facing, -1..1: + the left foot is ahead */
  let ln=((f[0].x-f[1].x)*hc+(f[0].y-f[1].y)*hs)/Math.max(.3*k,g.den);ln=ln>1?1:ln<-1?-1:ln;
  g.ln+=(ln-g.ln)*r30;ln=g.ln;
  /* weight: loaded side (+1 right foot). Standing: shifts now and then. Fighting: a rhythm. */
  let ldT=0;
  if(fight&&!g.run){g.stn=(g.stn||1)-dt;if(g.stn<0){g.stn=(ag>.5?.55+rd(g)*.5:ag>.2?1.0+rd(g)*1.2:1.6+rd(g)*2)*(gr?.8:ma?1.25:1);g.sti=1-(g.sti||0);g.ste[g.sti]=1}
    const w=2*PI*((m.style==='dancer'?.95:m.style==='duelist'?.8:m.style==='brawler'?.65:.5)*(.85+.3*rank)),a=T*w+g.ph*3;ldT=(sin(a)*.8+(gr?sin(a*1.9+1)*.35:0))*(gr?.85:ma?.55:1);g.bn=(.5+.5*sin(a*2+1.2))*(ag>.5?1:ag>.2?.4:.15)}
  else{g.ldN-=dt;if(g.ldN<0){g.ldN=2.2+rd(g)*3.8;const r2=rd(g);g.ldT=r2<.4?-1:r2<.8?1:0;if(g.ldT===g.ldP)g.ldT=-g.ldT||1;g.ldP=g.ldT;
      /* now and then the foot that carries less weight shuffles to a new place */
      if(g.ldT&&rd(g)<.55)g.ste[g.ldT>0?0:1]=1}
    ldT=g.ldT*sw;g.bn*=.9}
  g.ld+=(ldT-g.ld)*(fight?r6:Math.min(1,dt*2.4));
  const wl=g.ld;
  /* lean follows speed */
  let lv=g.vf*.055;lv=lv>.085?.085:lv<-.035?-.035:lv;const lnT=lv*(1-.5*fgt)+rf*.20;g.lnA=(g.lnA||0)+(lnT-(g.lnA||0))*r6;
  P[LEAN]+=g.lnA*fw;
  /* hips: walk sinks the pelvis a little, run more; fight bounce for light styles; the planted legs set the lowest point */
  const sink=(.028*wk*(1-.6*fgt)+.045*rf)*fw,bop=fight&&!run?(ag>.5?.02:.006)*rank*(gr?.6:1):0,bounce=bop?(g.bn*2-1)*bop:0;
  const hz0=P[HZ]-sink+bounce*fw;
  let cap=9;const Lm=fight&&!run?.81:.79+.066*wk,L2=Lm*Lm,i0=1/k;
  for(let i=0;i<2;i++){const q=f[i];if(q.u<.82)continue;const dx=q.x-m.x,dy=q.y-m.y,ex=(dx*hs-dy*hc)*i0-P[HX]-(i?.10:-.10),ey=(dx*hc+dy*hs)*i0-P[HY];let l=L2-ex*ex-ey*ey;if(l<.05)l=.05;const cp=q.z*i0+.07+sqrt(l);if(cp<cap)cap=cp}
  let tgt=hz0<cap?hz0:cap;if(cap>8&&rf>.3)tgt=hz0+.035*rf;if(tgt<hz0-.07)tgt=hz0-.07;
  {const e=(tgt-P[HZ])*fw-g.dh;g.dh+=e*(e>0&&rf>.3?r10:r22)}P[HZ]+=g.dh;
  /* sway over the planted foot, small roll of the trunk toward it, pelvis turn with the stride */
  const sup=g.su[1]-g.su[0],swy=(sup*.032*wk*(1-.5*rf)+wl*(fight?.030*rank:.05))*fw;
  g.hx+=(swy-g.hx)*r14;P[HX]+=g.hx;
  const roT=(sup*.03*wk+wl*(fight?.03:.05))*fw;g.ro+=(roT-g.ro)*r10;P[ROLL]+=g.ro;
  const twT=ln*(.12*wk+.20*rf)*(fight?.55:1)*fw;g.tw+=(twT-g.tw)*r20;P[TWIST]+=g.tw;
  /* the hips turn the other way, with the leg that reaches */P[PELV]-=g.tw*1.15;
  /* a limp: he drops and tips over the bad leg while it carries him, and catches himself on the good one */
  if(g.lm>.02||g.dip>.002){const b=g.bad,on=f[b].u>=1&&f[1-b].u<1?1:0;g.dip+=(on*g.lm*(.35+.65*wk)-g.dip)*r14;const d=g.dip*fw,s=b?1:-1;P[HZ]-=.10*d;P[ROLL]+=s*.21*d;P[HX]+=s*.045*d;P[LEAN]+=.12*d+.06*g.lm*fw;P[HPIT]+=.12*d}
  P[HYAW]+=g.tw*.2;P[HPIT]-=g.lnA*.25*fw;
  /* idle sway */
  if(sw>0&&!fight){const a=T*.55+g.ph*2;P[HX]+=sin(a)*.006*sw*fw;P[LEAN]+=sin(a*1.3+1)*.008*sw*fw;if(!m.shoots)P[HYAW]+=sin(T*.37+g.ph)*.05*sw*fw}
  /* arms swing against the legs, less with a guard up, not at all in a duel. A weapon nods with the hand */
  const free=(!c||c.soft)&&!m.duel&&!m.shoots&&!m.rig;g.aw+=((free?fight?.55:1:0)-g.aw)*r7;
  if(g.aw>.01&&wk>.02){const aw=g.aw,y=(.10*wk+.17*rf)*ln*aw,two=g.two,shl=g.two<1?0:g.shl,wp=g.wp,ay=y<0?-y:y;
    P[HR+1]+=y*two*wp;P[HL+1]-=y*shl;P[HR+2]+=ay*.25*two*wp*(ln>0?0:1)+rf*.12*aw*two;P[HL+2]+=shl*(ay*.25*(ln>0?1:0)+rf*.12*aw);
    const nod=m.w==='w_spear'?.2:.9*two;P[WD+1]-=y*nod;P[WD+2]+=y*nod;
    if(rf>.05){P[HR+1]+=.07*rf*aw*two;P[HL+1]+=.07*rf*aw*shl}}
};
/* ---- duel footwork: rhythm around the place the engine picked (not when a duel is choreographed) ---- */
const oldDuel=PLUG.duel;
PLUG.duel=(d,dt,D)=>{
  if(!d.cho&&!d.lock){const a=d.a,b=d.b,q=d.my||(d.my={t:0,until:0,mode:0,ph:0,env:0,dir:1,s:(d.age*1e4|0)%2147483000+5,ps:0,pm:0});
    if(!a.myGait)init(a);if(!b.myGait)init(b);
    q.t+=dt;if(q.t>q.until){q.s=q.s*16807%2147483647;const r=q.s/2147483647;q.s=q.s*16807%2147483647;const r2=q.s/2147483647,ag=Math.max(AG[a.style]||.3,AG[b.style]||.3);
      q.mode=r<.25+.1*(1-ag)?0:r<.62?1:2;q.dir=r2<.5?-1:1;q.until=q.t+1.2+r2*1.9;q.pm=(q.mode===1?.14+.1*ag:.06+.05*ag)}
    const A=a.style,B_=b.style,ag=((AG[A]||.3)+(AG[B_]||.3))/2,eco=(master(a)?.7:1)*(master(b)?.7:1)*(green(a)||green(b)?1.15:1);
    const fixed=m=>F.busy(m)&&!m.clip.guarding;const busy=fixed(a)||fixed(b);
    q.env+=((busy||q.mode===0?0:1)-q.env)*Math.min(1,dt*(busy?7:2.5));
    q.ph+=dt*(2*PI*(.45+.5*ag));
    if(q.env>.01){const ax=Math.cos(d.ang),ay=Math.sin(d.ang),e=q.env*eco;let sx=0,sy=0;
      if(q.mode===1){const s=sin(q.ph)*q.pm*e;sx=ax*s;sy=ay*s;if(!fixed(a)){a.tx+=sx;a.ty+=sy}if(!fixed(b)){b.tx+=sx;b.ty+=sy}}
      else{const s=q.dir*q.pm*e;if(!fixed(a)){a.tx+=-ay*s;a.ty+=ax*s}if(!fixed(b)){b.tx+=ay*s;b.ty+=-ax*s}}}}
  return oldDuel?oldDuel(d,dt,D):undefined};
})();
