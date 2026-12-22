/* fence.js: two men told by their joints (joints.js) fight each other, and their blades really meet.
   Each man follows one of his moves. On top of it lie: a turn of the joints worked out so that this blow reaches this man, or this parry is where that blade will be (cor);
   what is left of what he was doing before, dying away (off, vel); and his feet, which stay where they stand until they step.
   A blow that will be parried: his blade's path is known, so the place and moment where the parry crosses it are worked out when it starts. At that moment the blow of one blade on the other
   goes through both arms as an impulse: the wrist gives most, the shoulder some, the hips hardly. Afterwards neither blade may pass through the other, so they slide, bind or part.
   How good a man is (sk 0..1) changes how he moves (his mix of ways), when he starts, how firm he is behind the blade, where he looks and what he dares. */
const Fence=(()=>{
const J=Joints,NQ=28,{sin,cos,abs,min,max,hypot,PI,exp,sqrt}=Math,clamp=(v,a,b)=>v<a?a:v>b?b:v,ss=x=>(x=clamp(x,0,1),x*x*(3-2*x));
let S={t:0,on:{},ev:[],seed:1};/* the fight being worked on: open() makes one, step() is told which */
const rnd=()=>{const seed=S.seed=(S.seed+0x6D2B79F5)|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296},rr=(a,b)=>a+(b-a)*rnd(),pick=a=>a[rnd()*a.length|0];
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],crs=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>hypot(a[0],a[1],a[2]),nrm=a=>{const l=len(a)||1;return[a[0]/l,a[1]/l,a[2]/l]};
/* the joints that may be bent a little to make a blow or a parry fit, how readily, and how heavy each is to a knock on the blade (kg m2, the hips kg) */
const DOF=[0,1,2,6,7,8,9,10,11,12,13,14,15,16,17,18],EASY=[.012,.014,.010,.25,.12,.08,.12,.18,1,1,.9,1,.7,.3,.45,.12],HEAVY=[80,80,80,5,10,10,1.6,1.6,1.1,1.1,.40,.55,.12,.30,.26,.55],THICK=.024,
/* what he fights with. lo, tip: the stretch of it that can meet another blade; cut, stab: where up it a cut or a thrust lands (no stab: it has no point); s: where it is best met, k: where it best
   meets, each as [from, to, best]; room: the distance he likes; hold: both hands on it, the left this far from the right; poke: he fights with the point */
WPN={w_sword:{lo:.07,tip:.87,cut:.62,stab:.84,s:[.28,.74,.52],k:[.10,.42,.20],room:2.12},w_long:{lo:.07,tip:1.02,cut:.72,stab:.98,s:[.32,.87,.60],k:[.11,.49,.24],room:2.24},w_falch:{lo:.07,tip:.74,cut:.55,stab:.71,s:[.24,.63,.44],k:[.09,.36,.18],room:2.04},w_knife:{lo:.06,tip:.52,cut:.40,stab:.50,s:[.18,.44,.32],k:[.07,.28,.15],room:1.88},
 w_axe:{lo:.07,tip:.65,cut:.55,s:[.20,.52,.38],k:[.12,.46,.26],room:2.04},w_mace:{lo:.07,tip:.70,cut:.60,s:[.22,.58,.42],k:[.12,.48,.28],room:2.08},w_club:{lo:.07,tip:.64,cut:.54,s:[.20,.52,.38],k:[.12,.46,.26],room:2.04},
 w_knife:{lo:.06,tip:.50,cut:.38,stab:.47,s:[.16,.42,.30],k:[.08,.26,.14],room:1.88},x_sp0:{lo:.06,tip:.51,cut:.44,s:[.18,.42,.32],k:[.10,.36,.20],room:1.92},x_sp1:{lo:.06,tip:.65,cut:.55,s:[.20,.52,.38],k:[.12,.46,.26],room:2.02},x_sp2:{lo:.06,tip:.79,cut:.66,s:[.24,.64,.46],k:[.12,.50,.28],room:2.12},
 x_pl0:{lo:.06,tip:.61,cut:.52,s:[.20,.50,.36],k:[.12,.44,.24],room:2.00},x_pl1:{lo:.06,tip:.75,cut:.63,s:[.24,.62,.44],k:[.12,.50,.28],room:2.10},x_pl2:{lo:.06,tip:.89,cut:.72,s:[.28,.74,.52],k:[.12,.54,.30],room:2.18},
 w_spear:{lo:-.55,tip:1.33,cut:1.30,stab:1.30,poke:1,hold:[.30,.78],s:[.55,1.18,.86],k:[.30,1.05,.66],room:2.62},
 w_great:{lo:.10,tip:1.22,cut:.92,stab:1.19,hold:[-.34,-.20],s:[.40,1.04,.72],k:[.14,.62,.32],room:2.52},w_pole:{lo:-.10,tip:1.36,cut:1.00,stab:1.32,hold:[-.34,-.20],s:[.40,.95,.68],k:[.16,.74,.42],room:2.60},w_maul:{lo:-.10,tip:1.07,cut:.96,hold:[-.34,-.20],s:[.40,.88,.66],k:[.16,.74,.42],room:2.56}},
/* what is on his left arm: half its width and half its height. A second blade is told by its length */
BOARD={sh_buck:[.18,.18],sh_plank:[.26,.26],sh_round:[.35,.35],sh_kite:[.29,.48],sh_heat:[.26,.46],sh_tower:[.27,.52]},OFFB={o_knife:.52,o_falch:.76};
/* this man's own, in metres: a big man's sword is as big as he is */
function armOf(w,sh,z=1,both=0){const p=WPN[w],o={w,z};if(both&&!p.hold)o.hold=[-.19,-.15];/* a long hilt taken in both hands */for(const n in p)o[n]=n==='hold'||n==='poke'?p[n]:Array.isArray(p[n])?p[n].map(v=>v*z):p[n]*z;if(sh){delete o.hold;if(o.poke)o.room=2.46*z;if(BOARD[sh])o.board=BOARD[sh].map(v=>v*z);else o.off=OFFB[sh]*z}o.two=!!o.hold;o.left=!!(o.board||o.off);return o}
/* how fast what he was doing dies away, by joint */
const DIE=Array.from({length:NQ},(_,i)=>i<3?8:i<6?9:i<9?10:i<11||i>18&&i<21?12:i<14||i>20&&i<24?14:15);

/* ---- who he is: which ways of moving he mixes (a, b, k), how good he is (sk), what he carries (w, sh) ---- */
const KIND={raw:{say:'Raw recruit',a:'raw',k:0,sk:.08,st:0},able:{say:'Soldier',a:'raw',k:.62,sk:.52,st:1},master:{say:'Master',a:'raw',k:1,sk:.95,st:2},gift:{say:'Gifted recruit',a:'gift',k:.06,sk:.66,st:0,gift:1},spear:{say:'Spearman',a:'spear',b:'spear',k:0,sk:.56,st:1,w:'w_spear'},
 rawS:{say:'Recruit, shield',a:'rawS',b:'masterS',k:0,sk:.08,st:0,sh:'sh_plank'},ableS:{say:'Soldier, shield',a:'rawS',b:'masterS',k:.62,sk:.52,st:1,sh:'sh_round'},masterS:{say:'Master, shield',a:'rawS',b:'masterS',k:1,sk:.95,st:2,sh:'sh_kite'},giftS:{say:'Gifted recruit, shield',a:'giftS',b:'masterS',k:.06,sk:.66,st:0,gift:1,sh:'sh_plank'},axeS:{say:'Axe and shield',a:'rawS',b:'masterS',k:.62,sk:.52,st:1,w:'w_axe',sh:'sh_round'},spearS:{say:'Spear and shield',a:'rawP',b:'masterP',k:.62,sk:.52,st:1,w:'w_spear',sh:'sh_round'},twin:{say:'Two blades',a:'rawS',b:'masterS',k:.7,sk:.58,st:1,w:'w_falch',sh:'o_knife'},
 long:{say:'Longsword in both hands',a:'raw2',b:'master2',k:1,sk:.95,st:2,w:'w_long',both:1},great:{say:'Two-handed sword',a:'raw2',b:'master2',k:.7,sk:.58,st:1,w:'w_great'},pole:{say:'Poleaxe',a:'raw2',b:'master2',k:.7,sk:.58,st:1,w:'w_pole'},maul:{say:'Maul',a:'raw2',b:'master2',k:.35,sk:.35,st:1,w:'w_maul'},knife:{say:'A dagger and nothing else',a:'raw',k:.3,sk:.35,st:0,w:'w_knife'}};
const ways=d=>J.mix(d.a,d.b||'master',d.k),blows=f=>Object.keys(f.set.moves).filter(n=>f.set.moves[n].steps.length&&(n!=='thrust'||f.arm.stab)),reach=(f,l)=>l==='thrust'&&f.arm.stab||f.arm.cut/* a shaft that broke in the middle of a thrust ends it with the stump */,PT=(f,q,left)=>J.parts(q,left,f.sw_);
/* d: the name of one of these, or the same told in full */
function fighter(m,d,x,y,h){const kind=typeof d==='string'?d:'';if(kind)d=KIND[kind];const z=m.k||1,f={m,kind,...d,z,sw_:m.sw||1,arm:armOf(d.w||'w_sword',d.sh,z,d.both),set:ways(d),x,y,h,plan:[],go:null,mv:null,t:0,rate:1,hold:null,cor:null,off:new Float64Array(NQ),vel:new Float64Array(NQ),q:new Float64Array(NQ),qp:new Float64Array(NQ),qd:new Float64Array(NQ),feet:[],sw:rr(0,9),slow:1,read:{},hits:0,tired:0};
  m.jq=f.q;m.jf=[[0,0,0,0,0],[0,0,0,0,0]];for(const i of[0,1]){const p=home(f,i);f.feet.push({x:p[0],y:p[1],z:0,h:p[2],go:null})}pose(f,0,f.q);f.qp.set(f.q);return f}
/* his own space to the field and back (z: his size) */
const W=(r,p)=>{const z=r.z||1,s=sin(r.h)*z,c=cos(r.h)*z;return[r.x+p[0]*s+p[1]*c,r.y-p[0]*c+p[1]*s,p[2]*z]},Wd=(r,v)=>{const s=sin(r.h),c=cos(r.h);return[v[0]*s+v[1]*c,-v[0]*c+v[1]*s,v[2]]};
const turnTo=(a,b)=>{let d=(b-a)%(2*PI);if(d>PI)d-=2*PI;if(d<-PI)d+=2*PI;return d};
/* where he stands dt from now */
function root(f,dt=0){const g=f.go;if(!g)return f;const u=ss((g.t+dt)/g.d);return{x:g.x0+(g.x1-g.x0)*u,y:g.y0+(g.y1-g.y0)*u,h:g.h0+(g.h1-g.h0)*u,z:f.z}}
const rootEnd=f=>f.go?{x:f.go.x1,y:f.go.y1,h:f.go.h1,z:f.z}:f;
function home(f,i,dy=0,dx=0,dr=0){const r=rootEnd(f),s=f.set.stand[i],p=W(r,[s[0]+dx,s[1]+dy,0]);return[p[0],p[1],r.h+s[3]+dr]}
/* what he would be doing dt from now: his move, his breath, the fitting turn, and what is left of before */
const tmp=new Float64Array(NQ);
function track(f,t,o){if(f.hold)o.set(f.hold);else if(f.mv)J.sample(f.mv,t,o);else o.set(f.set.guard);
  const w=S.t*1+f.sw,raw=1-f.sk,e=f.mv?.35:1,g=f.gift?1:0;/* standing is never still: a recruit's sword shakes and his shoulders heave, a master hardly stirs, the gifted one sways like someone listening to music */
  o[7]+=(.008+.022*raw*(1-g))*sin(w*2.1)*e;o[9]+=.03*raw*(1-g)*sin(w*2.1+.6)*e;o[11]+=.045*raw*(1-g)*sin(w*3.7)*sin(w*.9)*e;o[17]+=.05*raw*(1-g)*sin(w*4.6+1)*e;o[0]+=(.008+.022*g)*sin(w*(1.1+.5*g))*e;o[1]+=(.010+.006*g)*sin(w*.8+1)*e;o[2]-=(.004+.010*g)*(1+sin(w*(2.2+g)))*e;o[12]+=.06*g*sin(w*1.6)*e;o[16]+=(.02+.05*g)*sin(w*1.3)*e}
function fit(f,t){const c=f.cor;return c?t<=c.tc?ss((t-c.t0)/(c.tc-c.t0||1e-6)):1-ss((t-c.tc)/c.out):0}
function pose(f,dt,o){if(o===f.q)f.post=0;const t=f.t+dt*f.rate;track(f,t,o);const w=fit(f,t);for(let i=0;i<NQ;i++){const k=DIE[i]*f.slow,x=f.off[i],v=f.vel[i];if(w)o[i]+=f.cor.d[i]*w;if(dt>=0)o[i]+=(x+(v+k*x)*dt)*exp(-k*dt)}for(let i=0;i<NQ;i++)o[i]=clamp(o[i],J.LO[i],J.HI[i]);return o}
/* his sword on the field: hand and direction */
function sword(f,q,r=f){const p=PT(f,q);return{H:W(r,p.H),w:Wd(r,p.w),e:Wd(r,p.e),p,r,lo:f.arm.lo,tip:f.arm.tip}}
/* what his left arm stops blows with: C the middle of it, n the way it faces, u the way it is long (a second blade has no face, only a length). The shield hangs upright, as it is drawn */
function guardL(f,q,r=f){const l=PT(f,q,1).l,H=W(r,l.H),n=Wd(r,l.h);if(f.arm.off)return{C:add(H,Wd(r,l.t),f.arm.off*.5),n,u:Wd(r,l.t),R:[f.arm.off*.42,.03]};const u=[-n[0]*n[2],-n[1]*n[2],1-n[2]*n[2]];return{C:add(H,n,.075*f.z),n,u:nrm(u),R:f.arm.board}}
/* start something else from however he is now: the difference becomes something that dies away, so nothing ever jumps */
const b0=new Float64Array(NQ),b1=new Float64Array(NQ);
function begin(f,mv,t=0,o={}){if(f.post&&f.hd)f.hd.fill(0);const q=f.q.slice(),qd=f.qd;f.mv=mv;f.t=t;f.rate=o.rate||1;f.hold=o.hold||null;f.cor=o.cor||null;f.slow=o.slow||1;f.off.fill(0);f.vel.fill(0);const h=1/240;pose(f,0,b0);pose(f,h,b1);for(let i=0;i<NQ;i++){f.off[i]=q[i]-b0[i];f.vel[i]=clamp(qd[i]-(b1[i]-b0[i])/h,-22,22)}if(mv&&!o.keep)for(const s of mv.steps)if(s[2]>t)f.plan.push({i:s[0],a:S.t+(s[1]-t)/f.rate,b:S.t+(s[2]-t)/f.rate,dx:s[3],dy:s[4],dr:s[5],mv})}
/* change the fitting turn on the way without a jump */
function refit(f,d,t0,tc,out){const w0=fit(f,f.t),old=f.cor;f.cor={d,t0:old?old.t0:t0,tc,out};const w1=fit(f,f.t);for(let i=0;i<NQ;i++)f.off[i]+=(old?old.d[i]*w0:0)-d[i]*w1}

/* ---- feet ---- */
function walk(f,x,y,h,d){const g=root(f);f.x=g.x;f.y=g.y;f.h=g.h;f.go={x0:f.x,y0:f.y,h0:f.h,x1:x,y1:y,h1:f.h+turnTo(f.h,h),t:0,d};}
/* a step of the whole man: the foot on the side he goes to leaves first */
function step(f,dx,dy,d,o){const r=rootEnd(f),p=W(r,[dx,dy,0]),h=Math.atan2(o.y-p[1],o.x-p[0]);walk(f,p[0],p[1],h,d);const S0=f.set.stand,lead=dy>.03?(S0[0][1]>S0[1][1]?0:1):dy<-.03?(S0[0][1]>S0[1][1]?1:0):dx>0?0:1;if(f.plan.length)return;f.plan.push({i:lead,a:S.t,b:S.t+d*.56},{i:1-lead,a:S.t+d*.44,b:S.t+d})}
function feet(f,dt){const F=f.feet;for(const p of f.plan)if(p.a<=S.t&&!p.on){p.on=1;const c=F[p.i],D=f.lead||(f.lead=[0,0]);D[p.i]+=p.dy||0;const t=home(f,p.i,D[p.i],p.dx||0,p.dr||0);c.go={x0:c.x,y0:c.y,h0:c.h,x1:t[0],y1:t[1],h1:c.h+turnTo(c.h,t[2]),a:p.a,b:max(p.b,p.a+.12)}}
  f.plan=f.plan.filter(p=>!p.on);
  for(const c of F){const g=c.go;if(!g){c.z=0;continue}const u=clamp((S.t-g.a)/(g.b-g.a),0,1),s=ss(u),l=hypot(g.x1-g.x0,g.y1-g.y0);c.x=g.x0+(g.x1-g.x0)*s;c.y=g.y0+(g.y1-g.y0)*s;c.h=g.h0+(g.h1-g.h0)*s;c.z=min(.09,.028+l*.13)*(1+.5*(1-f.sk)*(f.gift?0:1))*sin(PI*u)**1.2;if(u>=1){c.go=null;c.z=0;S.on.step?.(f,l)}}
  /* a foot left somewhere it should not be comes home when nothing else is asked of it */
  if(!f.plan.length&&!F[0].go&&!F[1].go&&(!f.mv||f.t>f.mv.T-.02||f.mv.steps.length===0)){f.lead=[0,0];let w=-1,b=.05+.03*(1-f.sk);for(const i of[0,1]){const h=home(f,i),d=hypot(F[i].x-h[0],F[i].y-h[1])+abs(turnTo(F[i].h,h[2]))*.18;if(d>b){b=d;w=i}}if(w>=0)f.plan.push({i:w,a:S.t,b:S.t+min(.30,.17+b*.28)})}
  const r=f,s=sin(r.h),c=cos(r.h);for(const i of[0,1]){const p=F[i],x=p.x-r.x,y=p.y-r.y,o=f.m.jf[i];o[0]=(x*s-y*c)/f.z;o[1]=(x*c+y*s)/f.z;o[2]=p.z;o[3]=turnTo(r.h,p.h);o[4]=p.go?.25*sin(PI*clamp((S.t-p.go.a)/(p.go.b-p.go.a),0,1)):0}}

/* ---- small sums: bend the joints as little as can be so that the wanted things come true ---- */
function solveN(A,b){const n=b.length;for(let i=0;i<n;i++){let p=i;for(let j=i+1;j<n;j++)if(abs(A[j][i])>abs(A[p][i]))p=j;[A[i],A[p]]=[A[p],A[i]];[b[i],b[p]]=[b[p],b[i]];for(let j=i+1;j<n;j++){const k=A[j][i]/A[i][i];for(let l=i;l<n;l++)A[j][l]-=k*A[i][l];b[j]-=k*b[i]}}for(let i=n;i--;){for(let j=i+1;j<n;j++)b[i]-=A[i][j]*b[j];b[i]/=A[i][i]}return b}
const RIGHT={dof:DOF,easy:EASY,heavy:HEAVY,at:sword},SHLD={dof:[0,1,2,6,7,8,19,20,21,22,23,24,25,26,27],easy:[.012,.014,.012,.22,.10,.08,.2,.3,1,1,.9,1,.6,.3,.45],heavy:[80,80,80,5,10,10,2,2,1.6,1.6,.6,.9,.3,.5,.5],at:guardL};
/* err(sword or shield)->list of misses. Gives back the turn of the joints and what is still missing */
function bend(f,q0,r,err,n=9,most=1,T=RIGHT){const DOF=T.dof,EASY=T.easy,sword=T.at;const q=q0.slice(),h=1e-4;let e;for(let it=0;it<n;it++){e=err(sword(f,q,r));const m=e.length,Jm=DOF.map(d=>{q[d]+=h;const a=err(sword(f,q,r));q[d]-=h;return a.map((v,i)=>(v-e[i])/h)}),A=[];for(let i=0;i<m;i++){A.push([]);for(let j=0;j<m;j++){let s=i===j?4e-4:0;for(let d=0;d<DOF.length;d++)s+=Jm[d][i]*EASY[d]*Jm[d][j];A[i].push(s)}}
    const l=solveN(A,e.map(v=>-v));for(let d=0;d<DOF.length;d++){let s=0;for(let i=0;i<m;i++)s+=Jm[d][i]*l[i];const k=DOF[d],lim=(k<3?.12:.9)*most;q[k]=clamp(clamp(q[k]+clamp(s*EASY[d],-.35,.35),q0[k]-lim,q0[k]+lim),J.LO[k],J.HI[k])}}
  e=err(sword(f,q,r));const d=new Float64Array(NQ);for(const k of DOF)d[k]=q[k]-q0[k];return{d,e,q}}
/* nearest points of two blades */
function near(a,b,a0=a.lo,a1=a.tip,b0=b.lo,b1=b.tip){const w=sub(a.H,b.H),B=dot(a.w,b.w),d=dot(a.w,w),e=dot(b.w,w),D=max(1e-5,1-B*B);let s=clamp((B*e-d)/D,a0,a1),t=clamp(B*s+e,b0,b1);s=clamp(B*t-d,a0,a1);const P=add(a.H,a.w,s),Q=add(b.H,b.w,t);return{s,t,P,Q,d:len(sub(Q,P)),in:s>a0+.002&&s<a1-.002&&t>b0+.002&&t<b1-.002}}

/* ---- the fight ---- */
const at=(t,fn)=>{S.ev.push({t,fn});S.ev.sort((a,b)=>a.t-b.t)},drop=()=>{S.ev=S.ev.filter(e=>e.stay)};
/* where on him a blow is meant to land, on the field */
function mark(d,line,dt=0){const q=pose(d,dt,new Float64Array(NQ)),r=root(d,dt),p=PT(d,q),c=(x,y,z)=>W(r,add(add(add(p.O,p.R.slice(0,3),x),p.R.slice(3,6),y),p.R.slice(6,9),z));
  /* over the rim of a shield there is only his head */
  if(d.arm.board&&line!=='low'&&line!=='over')return W(r,add(p.N,line==='thrust'?[0,.10,.13]:[line==='right'?-.08:.08,.05,.12]));
  return line==='over'?W(r,add(p.N,other(d).arm.poke?[0,.10,.13]:[.03,.05,.24])):line==='right'?c(-.20,.05,.42):line==='back'?c(.20,.05,.42):line==='low'?W(r,[-.13,q[1]+.16,.62]):c(0,.15,.34)}
const MEET={over:'high',right:'side',back:'out',thrust:'side',low:'down'},meet=(a,l)=>other(a).arm.board?l==='thrust'?'out':MEET[l]:a.arm.poke&&l==='over'?'side':MEET[l],ANSWER={high:['over','right','right'],side:['back','thrust','over'],out:['right','over','thrust'],down:['over','thrust','back']},answer=(f,p)=>f.arm.poke||f.arm.left?blows(f):ANSWER[p].filter(l=>f.set.moves[l]&&(l!=='thrust'||f.arm.stab));
const other=f=>f===S.a?S.b:S.a,gap=()=>hypot(S.a.x-S.b.x,S.a.y-S.b.y);
/* he strikes. skip: how much of the wind-up is already done (an answer straight out of a parry) */
/* how far in front of him this blow lands */
const ahead=(a,mv,far)=>{const q=new Float64Array(NQ);J.sample(mv,mv.hit,q);const p=PT(a,q);return p.H[1]*a.z+p.w[1]*far};
function strike(a,line,o={}){S.busy=1;const d=other(a),mv=a.set.moves[line];if(d.away||a.away)return;
  /* too far for a lunge: he steps in first, and the blow starts while the back foot is still coming */
  if(!o.skip&&!o.near){const y=ahead(a,mv,reach(a,line)),e=gap()-y;if(e>.24){const T=.30+.10*(1-a.sk);step(a,0,min(.7,e-.08),T,d);at(S.t+T*(.62+.3*(1-a.sk)),()=>strike(a,line,{...o,near:1}));return}}
  const t0=o.skip?mv.hit*o.skip:0,rate=o.rate||1,left=(mv.hit-t0)/rate,far=reach(a,line);
  begin(a,mv,t0,{rate,slow:o.skip?1.25:1});a.line=line;
  /* he comes as near as this blow needs */
  const y=ahead(a,mv,far),rd=rootEnd(d),ra=root(a),D=hypot(rd.x-ra.x,rd.y-ra.y),h=Math.atan2(rd.y-ra.y,rd.x-ra.x),go=clamp(D-y-(line==='low'?.10:.02),-.25,1.0);walk(a,ra.x+cos(h)*go,ra.y+sin(h)*go,h,max(.24,left*.92));
  if(o.skip&&abs(go)>.08&&!a.plan.length){const S0=a.set.stand;a.plan.push({i:0,a:S.t,b:S.t+left*.8,dy:0},{i:1,a:S.t+left*.7,b:S.t+left*1.4})}
  const aim=()=>{const dt=(mv.hit-a.t)/a.rate,T=mark(d,line,max(0,dt)),q0=new Float64Array(NQ);J.sample(mv,mv.hit,q0);const r=root(a,dt),n=sword(a,q0,r).w,s=bend(a,q0,r,k=>{const p=sub(add(k.H,k.w,far),T);return[...p,...sub(k.w,n).map(v=>v*.10)]});refit(a,s.d,a.t,mv.hit,.30);return hypot(s.e[0],s.e[1],s.e[2])};
  a.miss=aim();const tc=S.t+left;
  /* what the other man makes of it */
  const seen=o.fake?0:d.read[line]||0,quick=d.sk+(d.gift?.15:0)+min(.25,seen*.07)-(o.skip?.12:0)-a.sk*.28,worn=1-(d.fresh??1),/* a tired man is late */p=clamp(.60+(quick-worn*.75)*.55,.18,.97-.30*worn),roll=rnd();let how=o.how||(roll<p?'parry':roll<p+(1-p)*(.25+.5*d.sk)&&!o.skip?'void':'hit');d.read[line]=(d.read[line]||0)+1;
  S.on.strike?.(a,line,left);
  if(o.fake)return fake(a,d,line,mv,left);
  if(how==='parry'&&!parry(a,d,line,mv,tc,d.arm.left&&!(d.arm.off&&line==='low')?shieldPlan:bladePlan))how=o.skip?'hit':'void';
  if(how==='void'){const w=max(S.t,tc-.30-.08*d.sk);at(w,()=>{if(d.mv)begin(d,null);step(d,0,-.52,.34,a);const q=d.vel;q[7]-=1.4;q[4]-=.5});at(tc+.02,()=>passed(a,d))}
  else if(how==='hit'){/* he tries, too late or on the wrong side */const w=d.arm.board?line==='low'?'high':'down':pick(['high','side','out']),g=d.set.moves[w],late=d.arm.board?-.06:.10+.12*(1-d.sk);/* a shield that went the wrong way is out of the way by then */at(max(S.t+.02,tc-g.hit+late),()=>begin(d,g,0));at(tc-.05,()=>aim());at(tc,()=>landed(a,d,line))}
  return how}
/* a blow shown and not given: at the top of it he goes somewhere else */
function fake(a,d,line,mv,left){const g=d.set.moves[meet(a,line)],real=pick(answer(a,meet(a,line)).filter(l=>l!==line&&l!=='thrust')),fooled=rnd()<.75-.6*d.sk+(d.gift?-.15:0),w=S.t+left*.60;at(max(S.t+.01,S.t+left-g.hit),()=>begin(d,g,0));at(w,()=>{a.plan=a.plan.filter(p=>p.dy>0);strike(a,real,{skip:.42,how:fooled?'hit':'parry'})})}
/* he will be parried: where and when the two blades cross. Tries the last tenth of a second of the blow and takes the crossing that asks least of the parry */
const qA=new Float64Array(NQ),qD=new Float64Array(NQ);
/* what is left at time tx of what he was doing before he began on g */
function rest0(d,g,tx){const o=new Float64Array(NQ);if(d.mv!==g)return o;const dt=tx-S.t;for(let i=0;i<NQ;i++){const k=DIE[i]*d.slow,x=d.off[i];o[i]=(x+(d.vel[i]+k*x)*dt)*exp(-k*dt)}return o}
function bladePlan(a,d,line,tc,g){const now=S.t;let best=null;const r0=rootEnd(d),k3=d.arm.k;J.sample(g,g.hit,qD);
  for(let e=.008;e<.10;e+=.012){const dt=tc-e-now;if(dt<.02)continue;const A=sword(a,pose(a,dt,qA),root(a,dt)),A0=sword(a,pose(a,dt-.006,qA.slice()),root(a,dt-.006)),n0=PT(d,qD);
    for(const back of S.locked!=null?[S.locked]:[0,-.10,-.20,-.30,-.42,.10]){const r={x:r0.x+cos(r0.h)*back,y:r0.y+sin(r0.h)*back,h:r0.h,z:d.z},N=sword(d,qD,r),c=near(A,N,a.arm.s[0],a.arm.s[1],k3[0],k3[1]+.25*(1-d.sk)),v=nrm(sub(add(A.H,A.w,c.s),add(A0.H,A0.w,c.s))),m=len(sub(c.P,c.Q))+abs(back+.06)*.10+.26*abs(c.s-a.arm.s[2])+.10*abs(c.t-(k3[2]+.2*(1-d.sk)))+(line!=='thrust'&&e<.02?.05:0),x=len(sub(c.P,W(r,n0.N)));if(x<.20)continue;if(!best||m<best.m)best={m,A,N,r,s:c.s,k:c.t,v,back,tx:tc-e}}}
  if(!best)return null;const{A,N,r,s,k,v}=best;let n=crs(A.w,N.w);n=nrm(n);if(dot(n,v)<0)n=n.map(x=>-x);const X=add(add(A.H,A.w,s),n,THICK),left=rest0(d,g,best.tx),z=bend(d,qD.map((v,i)=>v+left[i]),r,K=>[...sub(add(K.H,K.w,k),X),...sub(K.w,N.w).map(x=>x*.09)],10);best.d=z.d;best.miss=hypot(z.e[0],z.e[1],z.e[2]);best.n=n;return best}
/* the same with what is on his left arm: the shield is under the blow, square to it, and the blow falls well inside the rim */
const FACE=.03;
function shieldMiss(K,X,nT,w){if(!nT)return null;const v=sub(X,K.C),a=dot(v,K.n),p=sub(v,K.n.map(x=>x*a)),l=len(p)||1e-6,over=max(0,l-K.R[0]*.62)/l;return[a-FACE,...p.map(x=>x*over),...sub(K.n,nT).map(x=>x*w)]}
function offMiss(K,X,far){const v=sub(X,K.C),a=clamp(dot(v,K.u),-K.R[0]*.6,K.R[0]),p=sub(v,K.u.map(x=>x*a));return[...p,0]}
function shieldPlan(a,d,line,tc,g){const now=S.t,off=d.arm.off,far=reach(a,line);let best=null;const r0=rootEnd(d);J.sample(g,g.hit,qD);const neck=PT(d,qD).N;
  for(let e=.004;e<.075;e+=.012){const dt=tc-e-now;if(dt<.02)continue;const A=sword(a,pose(a,dt,qA),root(a,dt)),A0=sword(a,pose(a,dt-.006,qA.slice()),root(a,dt-.006));
    for(const back of S.locked!=null?[S.locked]:[0,-.10,-.20,-.32]){const r={x:r0.x+cos(r0.h)*back,y:r0.y+sin(r0.h)*back,h:r0.h,z:d.z},N=guardL(d,qD,r);
      for(const s of line==='thrust'?[far]:[far,far*.86,far*.72]){const X=add(A.H,A.w,s),v=nrm(sub(X,add(A0.H,A0.w,s))),y=sub(X,N.C),al=dot(y,N.n),ip=len(sub(y,N.n.map(x=>x*al)));if(len(sub(X,W(r,neck)))<.21)continue;const m=abs(al)+max(0,ip-N.R[0]*.6)+abs(back+.04)*.12+(far-s)*.15+e*.4;if(!best||m<best.m)best={m,A,N,r,s,k:0,v,back,tx:tc-e,X}}}}
  if(!best)return null;const{A,N,r,X,v,tx}=best;let nT=line==='thrust'||a.arm.poke?A.w.map(x=>-x):nrm(sub(A.w.map(x=>x*dot(v,A.w)),v));nT=nrm(add(nT,N.n,.8));const left=rest0(d,g,tx),n=nT.map(x=>-x);
  const X1=off?add(X,n,THICK):X,z=bend(d,qD.map((v,i)=>v+left[i]),r,off?K=>offMiss(K,X1):K=>shieldMiss(K,X1,nT,.10),10,1,SHLD);best.d=z.d;best.miss=off?hypot(z.e[0],z.e[1],z.e[2]):hypot(z.e[0],z.e[1],z.e[2],z.e[3]);best.n=n;best.X=X1;best.nT=nT;best.shield=1;return best}
function parry(a,d,line,mv,tc,how=bladePlan){const g=d.set.moves[meet(a,line)],plan=()=>how(a,d,line,tc,g);
  S.locked=null;let P=plan();if(!P||P.miss>.05)return false;
  const need=g.hit/(P.tx-S.t),rate=clamp(need,.9,1.55),lag=max(0,P.tx-g.hit/rate-S.t);S.locked=P.back;const back=P.back;
  at(S.t+lag,()=>{const t0=max(0,g.hit-(P.tx-S.t)*rate);if(abs(back)>.05){const r=rootEnd(d);walk(d,r.x+cos(r.h)*back,r.y+sin(r.h)*back,r.h,max(.2,(P.tx-S.t)*.95));if(!d.plan.length)d.plan.push({i:back<0?1:0,a:S.t,b:S.t+max(.16,(P.tx-S.t)*.8)},{i:back<0?0:1,a:P.tx-.02,b:P.tx+.2})}S.locked=0;begin(d,g,t0,{rate,cor:{d:P.d,t0,tc:g.hit,out:.30}});});
  /* look again on the way: the other man moved a little too */
  const again=()=>{if(d.mv!==g)return;S.locked=0;const tx=P.tx,N=plan();if(N&&N.miss<.05){P={...N};if(abs(P.tx-tx)>1e-6)d.rate=clamp((g.hit-d.t)/max(.01,P.tx-S.t),.5,2.2);refit(d,P.d,d.t,g.hit,.30)}};
  const wait=()=>{if(S.t<P.tx-1e-9){at(P.tx,wait);return}clash(a,d,P,line,g)};at(S.t+lag+.02,again);at(P.tx-.10,again);at(P.tx-.045,again);at(P.tx,wait);return true}
/* how a push of 1 N s along n at a place r up his blade turns each joint */
function give(f,q,r,n,T=RIGHT){const DOF=T.dof,HEAVY=T.heavy,h=1e-4,p=T===SHLD?k=>dot(guardL(f,k).C,n):k=>{const s=sword(f,k);return dot(add(s.H,s.w,r),n)},a=p(q),k=q.slice();let m=0;const g=DOF.map((d,i)=>{k[d]+=h;const j=(p(k)-a)/h;k[d]=q[d];const w=j/(HEAVY[i]*(d>14&&d<19||d>24?.55+.9*f.sk:1));m+=j*w;return w});return{g,m}}
const speed=(f,r,q=f.q)=>{const a=sword(f,q),o=q.slice();for(let i=0;i<NQ;i++)o[i]-=f.qd[i]*.002;const b=sword(f,o);return sub(add(a.H,a.w,r),add(b.H,b.w,r)).map(v=>v/.002)};
/* a gifted man gets better at it while he does it */
function learn(d){if(d.gift&&d.k<.9){d.k=min(.9,d.k+.035);d.sk=min(.97,d.sk+.012);d.set=ways(d);S.on.learn?.(d)}}
/* the blades meet */
function clash(a,d,P,line,g){pose(a,0,a.q);pose(d,0,d.q);if(P.shield){thud(a,d,P,line);return}const A=sword(a,a.q);let D=sword(d,d.q),c=near(A,D);let n=crs(A.w,D.w);n=nrm(n);
  /* a hand's breadth out, because one of them was pushed on the way: the parry closes the gap in this same instant */
  if(abs(c.d-THICK)>.008){const N=dot(n,P.n)<0?n.map(x=>-x):n,X=add(c.P,N,THICK),k=c.t,z=bend(d,d.q,d,K=>[...sub(add(K.H,K.w,k),X),...sub(K.w,D.w).map(x=>x*.05)],6,.6);if(hypot(z.e[0],z.e[1],z.e[2])<c.d){d.q.set(z.q);for(let i=0;i<NQ;i++)d.off[i]+=z.d[i];D=sword(d,d.q);c=near(A,D);n=nrm(crs(A.w,D.w))}}
  const va=speed(a,c.s),vd=speed(d,c.t);if(dot(n,va)<0)n=n.map(x=>-x);const hard=max(0,dot(sub(va,vd),n)),ga=give(a,a.q,c.s,n),gd=give(d,d.q,c.t,n),e=.22,l=(1+e)*hard/(ga.m+gd.m);
  DOF.forEach((k,i)=>{a.qd[k]=clamp(a.qd[k]-ga.g[i]*l,-26,26);d.vel[k]=clamp(d.vel[k]+gd.g[i]*l*.8,-14,14)});S.side=1;S.n=n;S.gapAt=c.d;S.stop=clamp(hard*.0045,.02,.06);S.log.push({t:S.t,line,gap:c.d,hard,s:c.s,k:c.t,tx:P.tx});
  S.on.clash?.({C:add(c.P,sub(c.Q,c.P),.5),n,v:va,hard,a,d,line});
  after(a,d,line,hard,n,1)}
/* what comes of it */
function after(a,d,line,hard,n,steel){if(a.away||d.away)return;
  const bold=d.sk+(d.gift?.2:0),hot=a.sk,bind=rnd()<.24&&line!=='low'&&steel&&!a.arm.left&&!d.arm.left,ripost=!bind&&rnd()<.18+.62*bold;
  learn(d);
  /* a recruit's arm is thrown about, and he with it */
  if(d.sk<.3&&!d.gift&&hard>5){d.slow=.55;at(S.t+.05,()=>step(d,rr(-.08,.08),-.28,.36,a))}
  if(bind){press(a,d,n);return}
  if(ripost){/* out of the parry straight into his own blow; the other has to get his blade back in time */begin(a,null,0,{slow:.62});const l2=pick(answer(d,meet(a,line)));at(S.t+.07+.10*(1-d.sk),()=>{S.chain=(S.chain||0)+1;strike(d,l2,{skip:.40,rate:.96,how:S.chain>4?'parry':undefined})});return}
  const again=rnd()<.20+.35*hot&&(S.chain||0)<4;if(again){S.chain=(S.chain||0)+1;begin(a,null,0,{slow:.62});const l2=pick(blows(a).filter(l=>l!==line&&(a.arm.poke||l!=='thrust')));at(S.t+.12+.16*(1-hot),()=>strike(a,l2,{skip:line==='low'?.2:.30,rate:.95}));return}
  begin(a,null,0,{slow:.62+.28*hot});rest(.35)}
/* a blow into a shield (or caught on the second blade): the arm behind it gives, wood stops a blade dead */
function thud(a,d,P,line){const A=sword(a,a.q),off=d.arm.off,X=add(A.H,A.w,P.s),miss=off?K=>offMiss(K,add(X,P.n,THICK)):K=>shieldMiss(K,X,P.nT,.05);let K=guardL(d,d.q);const m0=miss(K),g0=hypot(...m0.slice(0,off?3:4));
  if(g0>.006){const z=bend(d,d.q,d,miss,6,.6,SHLD);if(hypot(...z.e.slice(0,off?3:4))<g0){d.q.set(z.q);for(let i=0;i<NQ;i++)d.off[i]+=z.d[i];K=guardL(d,d.q)}}
  const n=P.n,va=speed(a,P.s),hard=max(0,dot(va,n)),ga=give(a,a.q,P.s,n),gd=give(d,d.q,0,n,SHLD),l=(off?1.2:1.06)*hard/(ga.m+gd.m),e=miss(K),gapNow=off?abs(hypot(e[0],e[1],e[2])):hypot(e[0],e[1],e[2],e[3]);
  DOF.forEach((k,i)=>a.qd[k]=clamp(a.qd[k]-ga.g[i]*l,-26,26));SHLD.dof.forEach((k,i)=>{const c=k<21?9:k<23?7:4.5;/* the board is driven back, it does not spin on his fist */d.vel[k]=clamp(d.vel[k]+gd.g[i]*l*(k<23?.8:.45),-c,c)});S.stop=clamp(hard*.0045,.02,.06);S.log.push({t:S.t,line,gap:THICK+gapNow,hard,s:P.s,k:0,tx:P.tx,shield:1,g0});
  S.on.clash?.({C:X,n,v:va,hard,a,d,line,shield:!off,off:!!off});learn(d);if(d.sk<.3&&!d.gift&&hard>6){d.slow=.6;at(S.t+.05,()=>step(d,rr(-.06,.06),-.26,.36,a))}after(a,d,line,hard,n,0)}
/* crossed at the hilts: each leans on the other's blade until one gives */
function press(a,d,n){const T=rr(.45,.95),lean=(f,k)=>{const q=f.q.slice(),z=bend(f,q,f,K=>{const w=sword(f,q);return[...sub(add(K.H,K.w,.3),add(add(w.H,w.w,.3),n,k)),...sub(K.w,w.w).map(v=>v*.3)]},5);return z.q};
  begin(a,null,0,{hold:lean(a,.07),slow:.8});begin(d,null,0,{hold:lean(d,-.05),slow:.8});S.bind={t:S.t,T,n};S.on.bind?.(a,d);
  at(S.t+T,()=>{S.bind=null;const win=rnd()<.5+.5*(a.sk-d.sk)?a:d,lose=other(win);begin(win,null,0,{slow:.8});begin(lose,null,0,{slow:.5});const s=win===a?1:-1;DOF.forEach((k,i)=>{if(k>10)lose.vel[k]+=give(lose,lose.q,.35,n.map(v=>v*s)).g[i]*1.3});step(lose,0,-.30,.34,win);if(rnd()<.35+.5*win.sk){const l=pick(blows(win));at(S.t+.10,()=>strike(win,l,{skip:.25}))}else rest(.3)})}
function passed(a,d){S.on.miss?.(a,d);if(a.away||d.away)return;begin(a,a.mv,a.t,{keep:1,slow:.8});if(rnd()<.30+.6*d.sk){const l=pick(blows(d));at(S.t+.05,()=>{step(d,0,.10,.24,a);strike(d,l,{skip:.25})})}else rest(.5)}
function landed(a,d,line){pose(a,0,a.q);const A=sword(a,a.q),C=mark(d,line),far=reach(a,line),v=speed(a,far),n=nrm(v),hard=len(v),g=give(a,a.q,far,n);DOF.forEach((k,i)=>a.qd[k]=clamp(a.qd[k]-g.g[i]*1.05*hard/(g.m+.12),-26,26));a.hits++;S.stop=.05;S.on.land?.({a,d,C,v,hard,line});if(d.away){begin(a,null,0,{slow:.6});at(S.t+.22,()=>step(a,0,-.30,.42,d));return}
  /* the blow goes into him: chest and hips give the way it came */
  const s=sin(d.h),c=cos(d.h),x=n[0]*s-n[1]*c,y=n[0]*c+n[1]*s,V=d.vel;V[8]+=x*2.4;V[7]+=(y<0?-1.2:1.6)*abs(y)-n[2]*1.8;V[6]-=x*2.2;V[0]+=x*.5;V[1]+=y*.7;V[2]-=.35;begin(a,null,0,{slow:.6});step(d,clamp(x*.2,-.15,.15),-.34,.40,a);rest(1.1);at(S.t+.25,()=>step(a,0,-.25,.45,d))}
/* the game takes one of them over (he falls, he dies): the other stands back with his guard up until he is here again */
function leave(f,fight){if(fight)S=fight;f.away=1;S.ev=[];S.bind=null;S.busy=1;S.sg=0;S.locked=null;const o=other(f);if(!o.away){if(o.mv&&!o.mv.steps.length)begin(o,null);o.plan=o.plan.filter(p=>p.on)}return f}
function back(f,fight){if(fight)S=fight;const m=f.m;f.away=0;f.x=m.x;f.y=m.y;f.h=m.h;f.go=f.mv=f.cor=f.hold=null;f.t=0;f.plan=[];f.off.fill(0);f.vel.fill(0);f.qd.fill(0);plant(f);pose(f,0,f.q);f.qp.set(f.q);if(!other(f).away){S.busy=0;S.chain=0;S.wait=rr(.4,.9);S.feel=.3}}
/* his feet are where the game had them (left first there) */
function plant(f){const G=f.m.feet;if(G&&G.length===2)for(const i of[0,1]){const g=G[1-i],p=f.feet[i];p.x=g.x;p.y=g.y;p.h=g.h;p.z=0;p.go=null}}
/* he has other things in his hands, or is a better man, than when the fight began */
function suit(f,d,fight){if(fight)S=fight;Object.assign(f,{sh:undefined,w:undefined,both:undefined},d);const two=f.arm.two;f.arm=armOf(d.w||'w_sword',d.sh,f.z,d.both);if(f.arm.two&&!two)f.grip=0;f.set=ways(f);if(!f.away){begin(f,null,0,{slow:.7});for(let i=19;i<28;i++)f.vel[i]=clamp(f.vel[i],-8,8)}}
/* nothing more follows: they find their distance again and look at each other */
function rest(t){at(S.t+t,()=>{S.busy=0;S.chain=0;S.locked=null;S.wait=rr(.35,1.5)*(1.25-.5*max(S.a.sk,S.b.sk))/(S.tempo||1)})}
function think(dt){if(S.busy||S.a.away||S.b.away)return;S.wait-=dt;S.feel-=dt;const{a,b}=S,D=gap();
  if(S.feel<=0){S.feel=rr(.35,.95);const f=rnd()<.5?a:b,o=other(f);if(!f.go&&!f.plan.length){const want=max(a.arm.room,b.arm.room)+.16*(1-min(a.sk,b.sk)),e=D-want,side=rnd()<.6?rr(-.26,.26):0,back=f.sk<.3&&!f.gift&&rnd()<.3?-.12:0;step(f,side,clamp(e*.7,-.32,.36)+back,.34+.12*(1-f.sk),o)}}
  if(S.wait<=0){const p=.5+.32*(a.sk-b.sk)+(a.gift?.06:0)-(b.gift?.06:0)+(S.last===a?-.14:.14)+.3*((a.will??1)-(b.will??1)),f=rnd()<p?a:b;S.last=f;const D=gap();if(D>f.arm.room+.75){step(f,0,D-f.arm.room-.1,.5,other(f));S.wait=.3;return}
    const L=(f.arm.poke?['thrust','thrust','over','low']:f.sk<.3&&!f.gift?['over','over','right','right','back']:['over','right','back','low','thrust','right']).filter(n=>f.set.moves[n]&&(n!=='thrust'||f.arm.stab)),l=pick(L);strike(f,l,{fake:f.sk>.6&&l!=='thrust'&&l!=='low'&&rnd()<.22})}}
/* neither blade goes through the other: the sword that would is turned back by its own arm, a little each, the firmer man less */
const q0=new Float64Array(NQ);
function apart(){const{a,b}=S,A=sword(a,a.q),B=sword(b,b.q),c=near(A,B);S.near=c;let n=crs(A.w,B.w);const l=len(n);if(l<.12||!c.in){if(!c.in||c.d>.4)S.sg=0;return}n=n.map(v=>v/l);const s=dot(sub(c.Q,c.P),n);if(!S.sg){S.sg=s<0?-1:1;return}const k=s*S.sg;if(k>=THICK)return;if(k<-.16){S.through++;S.thr.push([S.t,k]);S.sg=s<0?-1:1;return}
  const m=(THICK-k)*S.sg,ga=give(a,a.q,c.s,n),gb=give(b,b.q,c.t,n),L=m/(ga.m+gb.m);DOF.forEach((d,i)=>{const x=clamp(-ga.g[i]*L,-.2,.2),y=clamp(gb.g[i]*L,-.2,.2);a.q[d]=clamp(a.q[d]+x,J.LO[d],J.HI[d]);b.q[d]=clamp(b.q[d]+y,J.LO[d],J.HI[d]);a.off[d]+=x;b.off[d]+=y});S.touch=1}
/* a blade stops at the other man's body: it lies on him, it does not sink in. Chest and belly, head, thighs */
function skin(f,o){const A=sword(f,f.q),p=PT(o,o.q),r=o,z=1/o.z,K=o.arm.board?guardL(o,o.q):null,hip=[o.q[0],o.q[1],o.q[2]],c=cos(r.h),s=sin(r.h);let deep=0,N=null,R=0;
  const hit=(d,n,k)=>{if(d>deep){deep=d;N=n;R=k}};
  for(let k=A.tip;k>max(.12,A.lo);k-=.09){const P=add(A.H,A.w,k),dx=P[0]-r.x,dy=P[1]-r.y,x=[(dx*s-dy*c)*z,(dx*c+dy*s)*z,P[2]*z];
    let v=sub(x,p.O),u=[dot(v,p.R.slice(0,3)),dot(v,p.R.slice(3,6)),dot(v,p.R.slice(6,9))];if(u[2]>-.05&&u[2]<.50){const e=hypot(u[0]/.195,u[1]/.145);if(e<1){const n=nrm([u[0]/.195**2,u[1]/.145**2,0]);hit((1-e)*.15,add(add([0,0,0],p.R.slice(0,3),n[0]),p.R.slice(3,6),n[1]),k)}}
    v=sub(x,add(p.N,[0,.02,.13]));let l=len(v);if(l<.125)hit(.125-l,nrm(v),k);
    for(const i of[0,1]){const a=[hip[0]+(i?-.10:.10),hip[1],hip[2]-.04],b=o.m.jf[i],d=sub([b[0],b[1],.35],a),t=clamp(dot(sub(x,a),d)/dot(d,d),0,1);v=sub(x,add(a,d,t));l=len(v);if(l<.085)hit(.085-l,nrm(v),k)}}
  let n=N&&Wd(r,N);
  /* and at his shield, from the front */
  if(K&&dot(sub(A.H,K.C),K.n)>0){const s_=crs(K.u,K.n);for(let k=A.tip;k>max(.12,A.lo);k-=.09){const v=sub(add(A.H,A.w,k),K.C),e=dot(v,K.n);if(e>FACE-.01||e<-.22||(dot(v,s_)/K.R[0])**2+(dot(v,K.u)/K.R[1])**2>.9)continue;const d=FACE-.01-e;if(d>deep){deep=d;n=K.n;R=k}}}
  if(!n)return 0;const g=give(f,f.q,R,n),L=min(deep,.06)/(g.m+1e-6);DOF.forEach((d,i)=>{const x=clamp(g.g[i]*L,-.25,.25);f.q[d]=clamp(f.q[d]+x,J.LO[d],J.HI[d]);f.off[d]+=x*.5});return deep}
/* nor does his own weapon go through his own shield: it goes round the nearest rim, the board gives way as much as the sword */
function own(f){const A=sword(f,f.q),K=guardL(f,f.q),ws=dot(A.w,K.n);if(abs(ws)<1e-3)return;const r=-dot(sub(A.H,K.C),K.n)/ws;if(r<max(.02,A.lo)||r>A.tip-.02)return;
  const s_=crs(K.u,K.n),v=sub(add(A.H,A.w,r),K.C),x=dot(v,s_)/K.R[0],y=dot(v,K.u)/K.R[1],e=hypot(x,y);if(e>1.06)return;const n=nrm(add(s_.map(q=>q*(x+1e-4)/K.R[0]),K.u,y/K.R[1])),deep=min(.07,(1.06-e)*min(K.R[0],K.R[1])*1.1),N=n.map(q=>-q),g=give(f,f.q,r,n),b=give(f,f.q,0,N,SHLD),L=deep/(g.m+b.m+1e-6);
  for(const[T,G]of[[RIGHT,g],[SHLD,b]])T.dof.forEach((d,i)=>{if(d<9)return;const z=clamp(G.g[i]*L,-.14,.14);f.q[d]=clamp(f.q[d]+z,J.LO[d],J.HI[d]);f.off[d]+=z*.7})}
/* two hands on one shaft: whatever the right does, the left arm goes with it */
const LEFT=[19,20,21,22,23,24,25,26,27],LEASY=[.12,.18,1,1,.9,1,.8,.3,.45];
const PRE=new Float64Array(NQ),BOTH=[...LEFT,9,10,11,12,13,14,15,16,17,18],BEASY=[...LEASY,.12,.18,1,1,.9,1,.7,.3,.45,.12];
function hold2(f){const d=f.hd||(f.hd=new Float64Array(NQ)),q=f.q,q1=PRE;q1.set(q);for(let i=9;i<28;i++)q[i]=clamp(q[i]+d[i]*.97,J.LO[i],J.HI[i]);/* on from how he held it a moment ago: there is more than one way to, and he does not flit between them */
  grab(f,LEFT,LEASY,4);if(f.loose>.004)grab(f,BOTH,BEASY,5);/* the left arm is at its end: the right brings the shaft back to it */for(let i=9;i<28;i++)d[i]=q[i]-q1[i];f.post=1}
function grab(f,LEFT,LEASY,N){const q=f.q,h=1e-4,[lo,hi]=f.arm.hold,err=()=>{const p=PT(f,q,1),v=sub(p.l.H,p.H),s=dot(v,p.w),z=sub(v,p.w.map(x=>x*s)),n=crs(p.l.h,p.l.t);return[...z,s<lo?s-lo:s>hi?s-hi:0,dot(p.w,n)*.10]};
  for(let it=0;it<N;it++){const e=err();if(hypot(...e)<.0015)break;const Jm=LEFT.map(d=>{q[d]+=h;const a=err();q[d]-=h;return a.map((v,i)=>(v-e[i])/h)}),m=e.length,A=[];for(let i=0;i<m;i++){A.push([]);for(let j=0;j<m;j++){let s=i===j?3e-4:0;for(let d=0;d<LEFT.length;d++)s+=Jm[d][i]*LEASY[d]*Jm[d][j];A[i].push(s)}}const l=solveN(A,e.map(v=>-v));LEFT.forEach((k,d)=>{let s=0;for(let i=0;i<m;i++)s+=Jm[d][i]*l[i];q[k]=clamp(q[k]+clamp(s*LEASY[d],-.4,.4),J.LO[k],J.HI[k])})}
  const e=err();f.loose=hypot(e[0],e[1],e[2])}
function man(f,dt){if(f.away)return;f.t+=dt*f.rate;if(f.go){const g=f.go;g.t+=dt;const r=root(f);f.x=r.x;f.y=r.y;f.h=r.h;if(g.t>=g.d)f.go=null}
  for(let i=0;i<NQ;i++){const k=DIE[i]*f.slow,x=f.off[i],v=f.vel[i],e=exp(-k*dt),b=v+k*x;f.off[i]=(x+b*dt)*e;f.vel[i]=(v-k*b*dt)*e}
  if(f.mv&&f.t>=f.mv.T-1e-6){const g=f.mv;f.mv=null;f.t=0;f.cor=null;f.rate=1;f.slow=1}
  if(!f.go&&!f.mv){const o=other(f),h=Math.atan2(o.y-f.y,o.x-f.x),d=turnTo(f.h,h);f.h+=d*min(1,dt*5)}}
function step1(dt,fight){if(fight)S=fight;let left=dt;for(const f of[S.a,S.b])if(f.away){f.x=f.m.x;f.y=f.m.y;f.h=f.m.h}S.touch=0;if(S.stop>0){const k=min(S.stop,dt);S.stop-=k;left-=k*.92}
  while(left>1e-9){const e=S.ev[0],n=e?clamp(e.t-S.t,0,left):left;if(n>0){S.t+=n;for(const f of[S.a,S.b])man(f,n);left-=n}if(e&&e.t<=S.t+1e-9){S.ev.shift();e.fn();if(S.stop>0&&left>0){left=0}}}
  think(dt);const men=[S.a,S.b].filter(f=>!f.away);for(const f of men){f.qp.set(f.q);pose(f,0,f.q)}if(men.length===2)for(let i=0;i<2;i++){skin(S.a,S.b);skin(S.b,S.a);apart()}for(const f of men)if(f.arm.board){own(f);own(f)}for(const f of men)if(f.arm.two){if(f.grip<1){/* his shield is gone and the hand is on its way to the shaft */f.grip=min(1,f.grip+dt/.30);const g=f.grip,w=g*g*(3-2*g),was=LEFT.map(k=>f.q[k]);hold2(f);LEFT.forEach((k,i)=>f.q[k]=was[i]+(f.q[k]-was[i])*w)}else hold2(f)}
  for(const f of men){for(let i=0;i<NQ;i++)f.qd[i]=(f.q[i]-f.qp[i])/dt;feet(f,dt);const o=other(f),m=f.m;m.x=f.x;m.y=f.y;m.h=f.h;
    /* where he looks: a recruit stares at the sword, the others at the man */
    const s=o.away?0:sword(o,o.q),e=s&&f.sk<.3&&!f.gift?add(s.H,s.w,.7):W(o,[0,0,1.46]),x=(e[0]-f.x)/f.z,y=(e[1]-f.y)/f.z,sn=sin(f.h),cs=cos(f.h),L=m.jl||(m.jl=[0,2,1.4]),k=min(1,dt*(f.sk<.3?7:14));L[0]+=(x*sn-y*cs-L[0])*k;L[1]+=(max(.6,x*cs+y*sn)-L[1])*k;L[2]+=(e[2]/f.z-L[2])*k}return S}
/* a fight between two men from wherever they stand (m.x, m.y, m.h). start() sets them opposite each other first */
function open(ma,da,mb,db,on={},s=1,fresh=false){S={t:0,seed:s,on,ev:[],log:[],thr:[],through:0,wait:.9,feel:.4,busy:0,stop:0,sg:0,chain:0,locked:null};S.a=fighter(ma,da,ma.x,ma.y,ma.h);S.b=fighter(mb,db,mb.x,mb.y,mb.h);if(!fresh){plant(S.a);plant(S.b)}return S}
function start(ma,ka,mb,kb,on={},s=1,cx=0,cy=0){Object.assign(ma,{x:cx-1.1,y:cy,h:0});Object.assign(mb,{x:cx+1.1,y:cy,h:PI});return open(ma,ka,mb,kb,on,s,true)}
return{KIND,WPN,BOARD,OFFB,armOf,blows,hold2,ways,start,open,leave,back,suit,step:step1,guardL,sword,near,fighter,begin,strike,get S(){return S}}})();
