/* life.js - a living body under every man. Layered on PLUG.pose (after every other lane) and PLUG.amb (idle clips).
   What it adds, each frame, to the 30-number pose P that fight.js has just built from the clip, gait.js, weight.js and ranks.js:
   1. overlap: damped springs follow the torso, hips, head, hands, weapon direction and shield. The follower lags and overshoots, and the
      difference is added back. Heavy weapons and big bodies lag more; legends are crisper, recruits floppier.
      The springs fade to zero offset on the hand/weapon/shield channels around a contact (see fade()), so steering stays exact.
   2. head and eyes: the head locks on the opponent (or the man he is working toward). The torso counter-turns a little under the head,
      the head leads a turn of the whole body and the chest lags it (hip/shoulder separation).
   3. knees: every footfall and every hard stop drops the hips through a spring, and the body leans into stops and back from starts.
   4. breath: rate and depth follow stamina; shoulders and head move with it.
   5. posture: fatigue and wounds lower the hips, stoop the trunk, drop the head, the hands and the weapon tip, and list the man to one side.
   6. habits: recruits fidget, glance about and tremble; veterans are economical with a rare shoulder roll; legends hold still and then go off.
   Cost control: level 0 full, 1 springs on half the frames (battle men in a duel), 2 posture+breath+head only (far battle men).
   Own random numbers (L.s), so the engine's random stream is untouched. Switch off with Fight.LIFE.on=false (for before/after films). */
(()=>{
const F=Fight,PLUG=F.PLUG,B=Body,{HX,HY,HZ,LEAN,ROLL,TWIST,HYAW,HPIT,HL,HR,WD,SN}=B,{clamp,sm,ang,W}=F,sin=Math.sin,cos=Math.cos,hyp=Math.hypot,at2=Math.atan2;
const LIFE=F.LIFE={on:true,lod:true,force:-1};
const FALLI=25,LOOSEI=27,AIRI=28;
/* spring channels -> index into P. The shield channels come last and are skipped for men with no shield or off-hand blade. */
const CHP=[HX,LEAN,ROLL,TWIST,HYAW,HPIT,HL,HL+1,HL+2,HR,HR+1,HR+2,WD,WD+1,WD+2,HY,SN,SN+1,SN+2],NC=CHP.length,NA=16;
/* per channel: omega, zeta, gain, cap (max offset), fade kind (0 free, 1 trunk: reduced at contact, 2 arm: zero at contact) */
const A_=[16,.38,.95,.16,2],WP=[13,.30,1.0,.50,2];
const GRP=[[11,.65,.75,.05,1],[9,.45,.85,.20,1],[9,.50,.80,.16,1],[9,.45,.80,.26,1],[16,.55,.70,.45,0],[16,.55,.70,.35,0],
  A_,A_,A_,A_,A_,A_,WP,WP,WP,[10,.7,.8,.07,1],[12,.45,.85,.35,2],[12,.45,.85,.35,2],[12,.45,.85,.35,2]];
const GN=Float64Array.from(GRP,g=>g[2]),LM=Float64Array.from(GRP,g=>g[3]),KD=Int8Array.from(GRP,g=>g[4]);
const rk=m=>m.st===2||m.awake?2:m.st===1?1:0;
const rd=L=>(L.s=L.s*16807%2147483647)/2147483647;
function init(m){const L=m.myLife={t:-9,s:(m.ph*7919|0)%2147483000+17,S:new Float64Array(NC),V:new Float64Array(NC),D:new Float64Array(NC),om2:new Float64Array(NC),zw:new Float64Array(NC),nc:NC,c4:0,d4:new Float64Array(4),dP:new Float64Array(30),sn:new Float64Array(30),
  kz:0,kv:0,pu:[1,1],bph:m.ph*3,gt:1,gy:0,gya:0,gh:0,gz:null,lw:0,h0:m.h,wh:0,sag:0,hpf:0,fa:1,acc:0,pvf:0,still:9,lc:null,bur:0,fn:2,lod:0,skip:0,dtA:0,rk:-1,w0:null,hv:1,bd:1};
  L.gt=1+rd(L)*3;L.fn=1+rd(L)*3;L.side=m.ph*7%1<.5?-1:1;setup(m,L);return L}
F.season(init({ph:1,h:0,clip:null,st:1}));
function setup(m,L){const r=rk(m),b=m.bk||1,w=W[m.w],hv=w?clamp(.8+.45*(w.L-.6)+(w.kind==='two'?.15:0),.8,1.5):1,lag=(r===0?1.15:r===1?1:.85)*(1+.3*(b-1));
  L.rk=r;L.w0=m.w;L.hv=hv;L.nc=m.sh?NC:NA;for(let i=0;i<NC;i++){const g=GRP[i],lg=lag*(i>=12&&i<15?hv:i>=16?1+.3*(hv-1):1),om=g[0]/Math.sqrt(lg);L.om2[i]=om*om;L.zw[i]=2*g[1]*om}
  L.bd=r===0?1.15:r===1?1:.8}
/* ---- per frame: camera and mode (for the level of detail) ---- */
let CAM=null,MODE='';
const oldTick=PLUG.tick;
PLUG.tick=(dt,men,T)=>{if(oldTick)oldTick(dt,men,T);MODE=F.mode;CAM=typeof V!=='undefined'&&V&&V.ppm?V:null};
function level(m){if(LIFE.force>=0)return LIFE.force;if(!LIFE.lod)return 0;
  if(MODE==='battle'){if(CAM){if(CAM.ppm>=95&&hyp(m.x-CAM.x,m.y-CAM.y)<16)return 0;return m.duel&&CAM.ppm>=40?1:2}return m.duel?1:2}
  return CAM&&CAM.ppm<45?1:0}
/* contact fade: 1 = free, 0 = blade/shield is being steered to the contact point */
function fade(c){if(!c)return 1;if(c.locked||c.dead)return 0;let f=1;
  for(let k=0;k<2;k++){const o=k?c.con2:c.con;if(!o||!(c.Ti<1e8))continue;const t=c.t-c.Ti,h=o.hold||.05,x=t<0?sm(-t/.28):t<h?0:sm((t-h)/.22);if(x<f)f=x}return f}
function glanceTarget(m,L){const a=F.men,n=a.length;if(n<2)return null;const o=a[(rd(L)*n)|0];if(!o||o===m||o.dead||o.see)return null;return hyp(o.x-m.x,o.y-m.y)<7?o:null}
/* posture (fatigue, wounds) and breath */
function posture(m,P,L,dt,fa,ft,gate,r,shoot){const tired=clamp(1-m.stam,0,.9),hpf=m.max>0?clamp(1-m.hp/m.max,0,1):0;
  const ks=Math.min(1,dt*1.2);L.sag+=(tired-L.sag)*ks;L.hpf+=(hpf-L.hpf)*ks;const hw=L.hpf,pst=L.sag*(r===2?.7:r===1?.9:1.1);
  P[HZ]-=(.075*pst+.045*hw)*ft*gate;P[LEAN]+=(.21*pst+.17*hw)*ft*gate;P[HPIT]+=(.30*pst+.16*hw)*gate;
  if(!shoot){P[HR+2]-=.09*pst*fa*gate;P[HL+2]-=.08*pst*fa*gate;P[WD+2]-=.18*pst*fa*gate;P[HX]+=L.side*.016*hw*ft*gate;P[ROLL]+=L.side*.05*hw*ft*gate}
  L.bph+=(2.0+5.2*tired+(m.fight?.8:0))*L.bd*dt;if(L.bph>6.2832)L.bph-=6.2832;
  const s=sin(L.bph),/* a spent man heaves with his whole back */ab=(.010+.060*tired*tired+.02*tired)*(r===2?.8:1)*gate;P[LEAN]+=s*ab;P[HZ]-=(.5+.5*s)*(.004+.014*tired)*gate;P[HPIT]+=s*(.008+.05*tired)*gate;
  if(!shoot){const q=s*(.007+.036*tired)*fa*gate;P[HR+2]+=q;P[HL+2]+=q}}
const POSEW=PLUG.pose;
PLUG.pose=(m,P,dt,T)=>{if(POSEW)POSEW(m,P,dt,T);if(!LIFE.on||!(dt>0))return;const L=m.myLife||init(m),lv=level(m);
  /* cached frames first: far men (every 4th frame computed) and near battle men (every other frame) reuse the last additions */
  if(lv===2&&L.lod===2&&T-L.t<.35&&m.pace===1){L.dtA+=dt;L.t=T;if((L.c4=(L.c4+1)&3)!==0){const d4=L.d4;P[HZ]+=d4[0];P[LEAN]+=d4[1];P[HPIT]+=d4[2];P[HYAW]+=d4[3];return}}
  else if(lv===1&&L.lod===1&&m.pace===1&&T-L.t<.35&&(L.c4^=1)){L.dtA+=dt;L.t=T;const q=L.dP;for(let i=0;i<30;i++)P[i]+=q[i];return}
  if(T-L.t>.35||T<L.t){for(let i=0;i<NC;i++){L.S[i]=P[CHP[i]];L.V[i]=0;L.D[i]=0}L.d4.fill(0);L.dP.fill(0);L.kz=L.kv=0;L.h0=m.h;L.acc=0;L.dtA=0;L.pu[0]=m.feet[0].u>=1?1:0;L.pu[1]=m.feet[1].u>=1?1:0;L.lc=m.clip}
  if(L.w0!==m.w||L.rk!==rk(m))setup(m,L);L.t=T;
  const c=m.clip,r=L.rk,shoot=m.shoots&&!m.side||m.rig;if(L.lod===2&&lv<2){for(let i=0;i<NC;i++){L.S[i]=P[CHP[i]];L.V[i]=0;L.D[i]=0}L.dtA=0;L.h0=m.h}L.lod=lv;
  const gate=1-clamp(Math.max(Math.abs(P[FALLI])*3.3,P[LOOSEI],P[AIRI]*3),0,1);if(gate<=.001){L.c4=0;return}
  const fa=lv===2?1:fade(c),ft=.3+.7*fa;L.fa=fa;
  if(lv===2){/* far battle men: posture, breath and head lock, recomputed every 4th frame */
    const d4=L.d4,z0=P[HZ],l0=P[LEAN],p0=P[HPIT],y0=P[HYAW],h=L.dtA+dt*0;L.dtA=0;posture(m,P,L,h||dt,fa,ft,gate,r,shoot);head(m,P,L,h||dt,c,gate,1);
    d4[0]=P[HZ]-z0;d4[1]=P[LEAN]-l0;d4[2]=P[HPIT]-p0;d4[3]=P[HYAW]-y0;return}
  if(lv===1){const q=L.dP,sn=L.sn;for(let i=0;i<30;i++)sn[i]=P[i];const h=L.dtA||dt;L.dtA=0;full(m,P,L,h,T,c,fa,ft,gate,r,shoot);for(let i=0;i<30;i++)q[i]=P[i]-sn[i];return}
  L.dtA=0;full(m,P,L,dt,T,c,fa,ft,gate,r,shoot)};
function full(m,P,L,dt,T,c,fa,ft,gate,r,shoot){
  posture(m,P,L,dt,fa,ft,gate,r,shoot);
  /* ---- motion of the whole man: heading rate, acceleration, footfalls ---- */
  const rate=ang(m.h-L.h0)/dt;L.h0=m.h;L.wh+=(clamp(rate,-9,9)-L.wh)*Math.min(1,dt*10);
  const vf=m.vx*cos(m.h)+m.vy*sin(m.h),af=clamp((vf-L.pvf)/dt,-16,16);L.pvf=vf;L.acc+=(af-L.acc)*Math.min(1,dt*9);
  const sp=Math.min(1,hyp(m.vx,m.vy)/1.8),f0=m.feet[0],f1=m.feet[1],bkm=.8+.3*(m.bk||1);
  if(L.pu[0]<1&&f0.u>=1||L.pu[1]<1&&f1.u>=1)L.kv-=(.45+1.5*sp+(m.run?.6:0))*bkm*(r===0?1.2:r===2?.7:1)*gate;
  L.pu[0]=f0.u>=1?1:0;L.pu[1]=f1.u>=1?1:0;
  if(af<-4)L.kv-=(-af-4)*dt*.55*bkm;
  if(L.kz>-1e-5&&L.kz<1e-5&&L.kv>-1e-4&&L.kv<1e-4){L.kz=L.kv=0}else{L.kv+=(-700*L.kz-16.6*L.kv)*dt;L.kz+=L.kv*dt}if(L.kz<-.07){L.kz=-.07;if(L.kv<0)L.kv=0}else if(L.kz>.02)L.kz=.02;
  /* knees give: the hips only drop (a raised pelvis would pull a planted foot off the ground) */
  P[HZ]+=(L.kz<0?L.kz:0)*gate*(c&&!c.soft&&!c.guarding?.5:1);
  /* he throws his weight forward to get going, sits back on his heels to stop, and leans into a turn at speed */
  P[LEAN]+=clamp(L.acc*.022,-.17,.20)*ft*gate*(c&&!c.soft||m.duel?.4:1);
  P[ROLL]-=clamp(L.wh*vf*.022,-.20,.20)*ft*gate;
  P[TWIST]-=clamp(L.wh*.035,-.16,.16)*ft*gate;P[HYAW]+=clamp(L.wh*.05,-.3,.3)*gate;
  head(m,P,L,dt,c,gate,0);
  if(!shoot)habits(m,P,L,dt,T,c,fa,gate,r);
  /* ---- overlap springs ---- */
  const S=L.S,V=L.V,D=L.D,h=dt,nc=L.nc;const ns=h>.026?(h>.052?3:2):1,hs=h/ns,om2=L.om2,zw=L.zw;
  if(L.bur>0)L.bur=L.bur>.02?L.bur-dt*2.2:0;const bg=1+L.bur*.7,kf0=bg,kf1=ft*bg,kf2=shoot?0:fa*bg;
  for(let i=0;i<nc;i++){const idx=CHP[i],p=P[idx];let sv=S[i],vv=V[i];const a=om2[i],z=zw[i];
    vv+=(a*(p-sv)-z*vv)*hs;sv+=vv*hs;if(ns>1)for(let k=1;k<ns;k++){vv+=(a*(p-sv)-z*vv)*hs;sv+=vv*hs}
    const lim=LM[i],e=sv-p;if(e>lim)sv=p+lim;else if(e<-lim)sv=p-lim;else if(e<1e-5&&e>-1e-5&&vv<1e-4&&vv>-1e-4){sv=p;vv=0}S[i]=sv;V[i]=vv;
    const kd=KD[i],o=(sv-p)*GN[i]*gate*(kd===2?kf2:kd===1?kf1:kf0);D[i]=o;P[idx]=p+o}
};
/* the head follows the opponent; the chest turns a little under it */
function head(m,P,L,dt,c,gate,cheap){let lk=null;const d=m.duel;if(d)lk=d.a===m?d.b:d.a;else if(m.bd&&m.bd.tg&&!m.bd.tg.dead&&m.fight)lk=m.bd.tg;
  let lwT=0,phi=0;
  if(lk&&!lk.dead&&!lk.see){const dx=lk.x-m.x,dy=lk.y-m.y;if(dx*dx+dy*dy<256){phi=ang(at2(dy,dx)-m.h);if(phi<2.1&&phi>-2.1)lwT=d?.9:.6}}
  L.lw+=(lwT-L.lw)*Math.min(1,dt*(lwT>L.lw?9:3));const lw=L.lw*gate;
  if(lw>.01){const yaw=clamp(phi-.2*P[TWIST],-1.05,1.05);P[HYAW]=P[HYAW]*(1-lw*.85)+yaw*lw*.85;P[HPIT]=P[HPIT]*(1-lw*.5)+(.04+.07*L.sag)*lw*.5;
    if(!c&&!cheap)P[TWIST]+=clamp(phi*.16,-.18,.18)*lw}
  else if(!cheap&&!m.shoots){/* idle: now and then he looks at a neighbour, or glances about */
    L.gt-=dt;if(L.gt<0){const r=L.rk,o=rd(L)<(r===0?.55:r===1?.35:.15)?glanceTarget(m,L):null;L.gz=o;
      if(o)L.gy=clamp(ang(at2(o.y-m.y,o.x-m.x)-m.h),-1,1);else L.gy=(rd(L)-.5)*(r===0?1.5:r===1?.9:.4);
      L.gt=r===0?1.2+rd(L)*2.6:r===1?3+rd(L)*5:6+rd(L)*8;L.gh=.7+rd(L)*1.6}
    if(L.gh>0){L.gh-=dt;if(L.gh<=0){L.gy=0;L.gz=null}}
    L.gya+=(L.gy-L.gya)*Math.min(1,dt*(L.rk===2?3:7));
    if(L.gz&&!L.gz.dead)L.gy=clamp(ang(at2(L.gz.y-m.y,L.gz.x-m.x)-m.h),-1,1);
    P[HYAW]+=L.gya*gate;if(L.gya>.1||L.gya<-.1)P[TWIST]+=L.gya*.12*gate}}
/* personal habits */
function habits(m,P,L,dt,T,c,fa,gate,r){const ph=m.ph,idle=!c||c.soft,hv=L.hv;
  /* the weapon tip is never dead still: a recruit's wobbles and trembles, a legend's hangs steady */
  const w=idle?1:.35,a1=r===0?.032:r===1?.016:.007,tr=r===0?.011+.014*L.sag+.01*L.hpf:r===1?.004:.0015;
  const slow=a1*(.6+.4*hv)*w*fa*gate,tm=tr*w*fa*gate;
  P[WD]+=sin(T*1.7+ph)*slow+sin(T*17+ph*3)*tm;P[WD+2]+=sin(T*1.3+ph*2)*slow*.7;P[WD+1]+=sin(T*2.1+ph*5)*slow*.4;
  if(r===0){P[HR]+=sin(T*13+ph*2)*.004*fa*gate;P[HL+2]+=sin(T*11+ph)*.004*fa*gate}
  /* fidgets: impulses into the hand, hip and head springs. They ring out, so it reads as a shift, not a wobble */
  L.fn-=dt;if(L.fn<0){const q=rd(L);L.fn=r===0?(m.fight?2.5:1.1)+rd(L)*2.8:r===1?(m.fight?6:3)+rd(L)*6:9+rd(L)*10;
    if(idle){const k=r===0?1:r===1?.55:.3,V=L.V;if(q<.35)for(let i=9;i<12;i++)V[i]+=(rd(L)-.5)*.9*k;else if(q<.6)for(let i=6;i<9;i++)V[i]+=(rd(L)-.5)*.9*k;
      else if(q<.8){V[0]+=(rd(L)-.5)*.35*k;V[2]+=(rd(L)-.5)*.5*k}else{V[2]+=(rd(L)-.5)*.6*k;V[5]+=(rd(L)-.3)*.7*k;V[1]+=(rd(L)-.5)*.5*k}}}
  /* a still man who suddenly acts: legends coil, then the springs take the burst */
  if(c!==L.lc){if(c&&!L.lc){const st=L.still,b=r===2?clamp((st-1)/3,0,1):r===1?clamp((st-2)/6,0,.5):0;if(b>0){L.bur=Math.max(L.bur,b);L.kv-=1.1*b}}L.lc=c;if(c)L.still=0}
  if(!c&&!m.fight)L.still+=dt;else if(!c)L.still+=dt*.4;else L.still=0}
/* ---- idle clips: more than head turns ---- */
const KN=[
 [[.35,{lean:-.04,roll:.08,hl:[-.34,.14,1.10],hr:[.36,.20,1.28]},0],[.7,{lean:-.02,roll:.02,hl:[-.34,.14,1.02],hr:[.36,.20,1.20]},0],[1.1,{},0]],
 [[.5,{hp:.38,hy:.3,lean:.05,hr:[.30,.28,1.20],wd:[.22,.44,.88],hl:[-.22,.30,1.06]},0],[1.7,{hp:.40,hy:.3,lean:.05,hr:[.30,.30,1.22],wd:[.24,.44,.88],hl:[-.22,.30,1.06]},0],[2.2,{},0]],
 [[.5,{hp:.25,hy:.55,roll:.05},0],[1.0,{hp:-.18,hy:-.45,roll:-.06},0],[1.5,{hp:.02,hy:0},0],[2.0,{},0]],
 [[.6,{hip:[.06,0,.94],roll:-.05,lean:.02},0],[1.8,{hip:[.06,0,.94],roll:-.05,lean:.02},0],[2.5,{},0]],
 [[.5,{hl:[-.16,.26,1.34],lean:.04,hp:.25,hy:.2},0],[1.3,{hl:[-.12,.24,1.38],lean:.04,hp:.25,hy:.2},0],[1.9,{},0]]];
const KR=[
 [[.7,{lean:-.14,hp:-.3,hl:[-.54,.12,1.34],hr:[.56,.14,1.34]},0],[1.6,{lean:-.15,hp:-.32,hl:[-.58,.10,1.36],hr:[.60,.12,1.36]},0],[2.2,{},0]],
 [[.35,{lean:.12,hp:.35,hl:[-.10,.32,1.06],hr:[.12,.30,1.05]},0],[.7,{lean:.08,hp:.18,hl:[-.2,.30,1.04],hr:[.20,.30,1.04]},0],[1.1,{},0]]];
const oldAmb=PLUG.amb;
PLUG.amb=m=>{const base=oldAmb?oldAmb(m):null;if(!LIFE.on||m.shoots)return base;const r=rk(m);if(r===2)return base;
  if(r===1)return base?base.concat(KN):KN;return base?base.concat(KN.slice(0,3),KR):KN.concat(KR)};
LIFE.stat=()=>{const o={};for(const m of F.men)if(m.myLife)o[m.myLife.lod]=(o[m.myLife.lod]||0)+1;return o};
})();
