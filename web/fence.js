/* fence.js: two men told by their joints (joints.js) fight each other, and their blades really meet.
   Each man follows one of his moves. On top of it lie: a turn of the joints worked out so that this blow reaches this man, or this parry is where that blade will be (cor);
   what is left of what he was doing before, dying away (off, vel); and his feet, which stay where they stand until they step.
   A blow that will be parried: his blade's path is known, so the place and moment where the parry crosses it are worked out when it starts. At that moment the blow of one blade on the other
   goes through both arms as an impulse: the wrist gives most, the shoulder some, the hips hardly. Afterwards neither blade may pass through the other, so they slide, bind or part.
   How good a man is (sk 0..1) changes how he moves (his mix of ways), when he starts, how firm he is behind the blade, where he looks and what he dares. */
const Fence=(()=>{
const J=Joints,NQ=28,{sin,cos,abs,min,max,hypot,PI,exp,sqrt}=Math,clamp=(v,a,b)=>v<a?a:v>b?b:v,ss=x=>(x=clamp(x,0,1),x*x*(3-2*x));
let seed=1;const rnd=()=>{seed=(seed+0x6D2B79F5)|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296},rr=(a,b)=>a+(b-a)*rnd(),pick=a=>a[rnd()*a.length|0];
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],crs=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>hypot(a[0],a[1],a[2]),nrm=a=>{const l=len(a)||1;return[a[0]/l,a[1]/l,a[2]/l]};
/* the joints that may be bent a little to make a blow or a parry fit, how readily, and how heavy each is to a knock on the blade (kg m2, the hips kg) */
const DOF=[0,1,2,6,7,8,9,10,11,12,13,14,15,16,17,18],EASY=[.012,.014,.010,.25,.12,.08,.12,.18,1,1,.9,1,.7,.3,.45,.12],HEAVY=[80,80,80,5,10,10,1.6,1.6,1.1,1.1,.40,.55,.12,.30,.26,.55],THICK=.024,
/* what he fights with. lo, tip: the stretch of it that can meet another blade; cut, stab: where up it a cut or a thrust lands; s, k: where it is best met, and where it best meets; room: the distance he likes */
ARM={sword:{w:'w_sword',lo:.07,tip:.87,cut:.62,stab:.84,s:[.28,.74,.52],k:[.10,.42,.20],room:2.12},spear:{w:'w_spear',lo:-.55,tip:1.33,cut:1.30,stab:1.30,two:1,s:[.55,1.18,.86],k:[.30,1.05,.66],room:2.62}};
/* how fast what he was doing dies away, by joint */
const DIE=Array.from({length:NQ},(_,i)=>i<3?8:i<6?9:i<9?10:i<11||i>18&&i<21?12:i<14||i>20&&i<24?14:15);

/* ---- who he is ---- */
const KIND={raw:{say:'Raw recruit',a:'raw',k:0,sk:.08,st:0},able:{say:'Soldier',a:'raw',k:.62,sk:.52,st:1},master:{say:'Master',a:'raw',k:1,sk:.95,st:2},gift:{say:'Gifted recruit',a:'gift',k:.06,sk:.66,st:0,gift:1},spear:{say:'Spearman',a:'spear',b:'spear',k:0,sk:.56,st:1,arm:'spear'}};
const ways=d=>J.mix(d.a,d.b||'master',d.k),blows=f=>Object.keys(f.set.moves).filter(n=>f.set.moves[n].steps.length),reach=(f,l)=>l==='thrust'?f.arm.stab:f.arm.cut;
function fighter(m,kind,x,y,h){const d=KIND[kind],f={m,kind,...d,arm:ARM[d.arm||'sword'],set:ways(d),x,y,h,go:null,mv:null,t:0,rate:1,hold:null,cor:null,off:new Float64Array(NQ),vel:new Float64Array(NQ),q:new Float64Array(NQ),qp:new Float64Array(NQ),qd:new Float64Array(NQ),feet:[],sw:rr(0,9),slow:1,read:{},hits:0,tired:0};
  m.jq=f.q;m.jf=[[0,0,0,0,0],[0,0,0,0,0]];for(const i of[0,1]){const p=home(f,i);f.feet.push({x:p[0],y:p[1],z:0,h:p[2],go:null})}pose(f,0,f.q);f.qp.set(f.q);return f}
/* his own space to the field and back */
const W=(r,p)=>{const s=sin(r.h),c=cos(r.h);return[r.x+p[0]*s+p[1]*c,r.y-p[0]*c+p[1]*s,p[2]]},Wd=(r,v)=>{const s=sin(r.h),c=cos(r.h);return[v[0]*s+v[1]*c,-v[0]*c+v[1]*s,v[2]]};
const turnTo=(a,b)=>{let d=(b-a)%(2*PI);if(d>PI)d-=2*PI;if(d<-PI)d+=2*PI;return d};
/* where he stands dt from now */
function root(f,dt=0){const g=f.go;if(!g)return f;const u=ss((g.t+dt)/g.d);return{x:g.x0+(g.x1-g.x0)*u,y:g.y0+(g.y1-g.y0)*u,h:g.h0+(g.h1-g.h0)*u}}
const rootEnd=f=>f.go?{x:f.go.x1,y:f.go.y1,h:f.go.h1}:f;
function home(f,i,dy=0,dx=0,dr=0){const r=rootEnd(f),s=f.set.stand[i],p=W(r,[s[0]+dx,s[1]+dy,0]);return[p[0],p[1],r.h+s[3]+dr]}
/* what he would be doing dt from now: his move, his breath, the fitting turn, and what is left of before */
const tmp=new Float64Array(NQ);
function track(f,t,o){if(f.hold)o.set(f.hold);else if(f.mv)J.sample(f.mv,t,o);else o.set(f.set.guard);
  const w=S.t*1+f.sw,raw=1-f.sk,e=f.mv?.35:1,g=f.gift?1:0;/* standing is never still: a recruit's sword shakes and his shoulders heave, a master hardly stirs, the gifted one sways like someone listening to music */
  o[7]+=(.008+.022*raw*(1-g))*sin(w*2.1)*e;o[9]+=.03*raw*(1-g)*sin(w*2.1+.6)*e;o[11]+=.045*raw*(1-g)*sin(w*3.7)*sin(w*.9)*e;o[17]+=.05*raw*(1-g)*sin(w*4.6+1)*e;o[0]+=(.008+.022*g)*sin(w*(1.1+.5*g))*e;o[1]+=(.010+.006*g)*sin(w*.8+1)*e;o[2]-=(.004+.010*g)*(1+sin(w*(2.2+g)))*e;o[12]+=.06*g*sin(w*1.6)*e;o[16]+=(.02+.05*g)*sin(w*1.3)*e}
function fit(f,t){const c=f.cor;return c?t<=c.tc?ss((t-c.t0)/(c.tc-c.t0||1e-6)):1-ss((t-c.tc)/c.out):0}
function pose(f,dt,o){const t=f.t+dt*f.rate;track(f,t,o);const w=fit(f,t);for(let i=0;i<NQ;i++){const k=DIE[i]*f.slow,x=f.off[i],v=f.vel[i];if(w)o[i]+=f.cor.d[i]*w;if(dt>=0)o[i]+=(x+(v+k*x)*dt)*exp(-k*dt)}for(let i=0;i<NQ;i++)o[i]=clamp(o[i],J.LO[i],J.HI[i]);return o}
/* his sword on the field: hand and direction */
function sword(f,q,r=f){const p=J.parts(q);return{H:W(r,p.H),w:Wd(r,p.w),e:Wd(r,p.e),p,r,lo:f.arm.lo,tip:f.arm.tip}}
/* start something else from however he is now: the difference becomes something that dies away, so nothing ever jumps */
const b0=new Float64Array(NQ),b1=new Float64Array(NQ);
function begin(f,mv,t=0,o={}){const q=f.q.slice(),qd=f.qd;f.mv=mv;f.t=t;f.rate=o.rate||1;f.hold=o.hold||null;f.cor=o.cor||null;f.slow=o.slow||1;f.off.fill(0);f.vel.fill(0);const h=1/240;pose(f,0,b0);pose(f,h,b1);for(let i=0;i<NQ;i++){f.off[i]=q[i]-b0[i];f.vel[i]=clamp(qd[i]-(b1[i]-b0[i])/h,-22,22)}if(mv&&!o.keep)for(const s of mv.steps)if(s[2]>t)f.plan.push({i:s[0],a:S.t+(s[1]-t)/f.rate,b:S.t+(s[2]-t)/f.rate,dx:s[3],dy:s[4],dr:s[5],mv})}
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
  const r=f,s=sin(r.h),c=cos(r.h);for(const i of[0,1]){const p=F[i],x=p.x-r.x,y=p.y-r.y,o=f.m.jf[i];o[0]=x*s-y*c;o[1]=x*c+y*s;o[2]=p.z;o[3]=turnTo(r.h,p.h);o[4]=p.go?.25*sin(PI*clamp((S.t-p.go.a)/(p.go.b-p.go.a),0,1)):0}}

/* ---- small sums: bend the joints as little as can be so that the wanted things come true ---- */
function solveN(A,b){const n=b.length;for(let i=0;i<n;i++){let p=i;for(let j=i+1;j<n;j++)if(abs(A[j][i])>abs(A[p][i]))p=j;[A[i],A[p]]=[A[p],A[i]];[b[i],b[p]]=[b[p],b[i]];for(let j=i+1;j<n;j++){const k=A[j][i]/A[i][i];for(let l=i;l<n;l++)A[j][l]-=k*A[i][l];b[j]-=k*b[i]}}for(let i=n;i--;){for(let j=i+1;j<n;j++)b[i]-=A[i][j]*b[j];b[i]/=A[i][i]}return b}
/* err(sword)->list of misses. Gives back the turn of the joints and what is still missing */
function bend(f,q0,r,err,n=9,most=1){const q=q0.slice(),h=1e-4;let e;for(let it=0;it<n;it++){e=err(sword(f,q,r));const m=e.length,Jm=DOF.map(d=>{q[d]+=h;const a=err(sword(f,q,r));q[d]-=h;return a.map((v,i)=>(v-e[i])/h)}),A=[];for(let i=0;i<m;i++){A.push([]);for(let j=0;j<m;j++){let s=i===j?4e-4:0;for(let d=0;d<DOF.length;d++)s+=Jm[d][i]*EASY[d]*Jm[d][j];A[i].push(s)}}
    const l=solveN(A,e.map(v=>-v));for(let d=0;d<DOF.length;d++){let s=0;for(let i=0;i<m;i++)s+=Jm[d][i]*l[i];const k=DOF[d],lim=(k<3?.12:.9)*most;q[k]=clamp(clamp(q[k]+clamp(s*EASY[d],-.35,.35),q0[k]-lim,q0[k]+lim),J.LO[k],J.HI[k])}}
  e=err(sword(f,q,r));const d=new Float64Array(NQ);for(const k of DOF)d[k]=q[k]-q0[k];return{d,e,q}}
/* nearest points of two blades */
function near(a,b,a0=a.lo,a1=a.tip,b0=b.lo,b1=b.tip){const w=sub(a.H,b.H),B=dot(a.w,b.w),d=dot(a.w,w),e=dot(b.w,w),D=max(1e-5,1-B*B);let s=clamp((B*e-d)/D,a0,a1),t=clamp(B*s+e,b0,b1);s=clamp(B*t-d,a0,a1);const P=add(a.H,a.w,s),Q=add(b.H,b.w,t);return{s,t,P,Q,d:len(sub(Q,P)),in:s>a0+.002&&s<a1-.002&&t>b0+.002&&t<b1-.002}}

/* ---- the fight ---- */
let S={t:0,on:{},ev:[]};
const at=(t,fn)=>{S.ev.push({t,fn});S.ev.sort((a,b)=>a.t-b.t)},drop=()=>{S.ev=S.ev.filter(e=>e.stay)};
/* where on him a blow is meant to land, on the field */
function mark(d,line,dt=0){const q=pose(d,dt,new Float64Array(NQ)),r=root(d,dt),p=J.parts(q),c=(x,y,z)=>W(r,add(add(add(p.O,p.R.slice(0,3),x),p.R.slice(3,6),y),p.R.slice(6,9),z));
  return line==='over'?W(r,add(p.N,other(d).arm.two?[0,.10,.13]:[.03,.05,.24])):line==='right'?c(-.20,.05,.42):line==='back'?c(.20,.05,.42):line==='low'?W(r,[-.13,q[1]+.16,.62]):c(0,.15,.34)}
const MEET={over:'high',right:'side',back:'out',thrust:'side',low:'down'},meet=(a,l)=>a.arm.two&&l==='over'?'side':MEET[l],ANSWER={high:['over','right','right'],side:['back','thrust','over'],out:['right','over','thrust'],down:['over','thrust','back']},answer=(f,p)=>f.arm.two?blows(f):ANSWER[p].filter(l=>f.set.moves[l]);
const other=f=>f===S.a?S.b:S.a,gap=()=>hypot(S.a.x-S.b.x,S.a.y-S.b.y);
/* he strikes. skip: how much of the wind-up is already done (an answer straight out of a parry) */
function strike(a,line,o={}){S.busy=1;const d=other(a),mv=a.set.moves[line];
  /* too far for a lunge: he steps in first, and the blow starts while the back foot is still coming */
  if(!o.skip&&!o.near){const q=new Float64Array(NQ);J.sample(mv,mv.hit,q);const y=add(J.parts(q).H,J.parts(q).w,reach(a,line))[1],e=gap()-y;if(e>.24){const T=.30+.10*(1-a.sk);step(a,0,min(.7,e-.08),T,d);at(S.t+T*(.62+.3*(1-a.sk)),()=>strike(a,line,{...o,near:1}));return}}
  const t0=o.skip?mv.hit*o.skip:0,rate=o.rate||1,left=(mv.hit-t0)/rate,far=reach(a,line);
  begin(a,mv,t0,{rate,slow:o.skip?1.25:1});a.line=line;
  /* he comes as near as this blow needs */
  const q=new Float64Array(NQ);J.sample(mv,mv.hit,q);const y=add(J.parts(q).H,J.parts(q).w,far)[1],rd=rootEnd(d),ra=root(a),D=hypot(rd.x-ra.x,rd.y-ra.y),h=Math.atan2(rd.y-ra.y,rd.x-ra.x),go=clamp(D-y-(line==='low'?.10:.02),-.25,1.0);walk(a,ra.x+cos(h)*go,ra.y+sin(h)*go,h,max(.24,left*.92));
  if(o.skip&&abs(go)>.08&&!a.plan.length){const S0=a.set.stand;a.plan.push({i:0,a:S.t,b:S.t+left*.8,dy:0},{i:1,a:S.t+left*.7,b:S.t+left*1.4})}
  const aim=()=>{const dt=(mv.hit-a.t)/a.rate,T=mark(d,line,max(0,dt)),q0=new Float64Array(NQ);J.sample(mv,mv.hit,q0);const r=root(a,dt),n=sword(a,q0,r).w,s=bend(a,q0,r,k=>{const p=sub(add(k.H,k.w,far),T);return[...p,...sub(k.w,n).map(v=>v*.10)]});refit(a,s.d,a.t,mv.hit,.30);return hypot(s.e[0],s.e[1],s.e[2])};
  a.miss=aim();const tc=S.t+left;
  /* what the other man makes of it */
  const seen=o.fake?0:d.read[line]||0,quick=d.sk+(d.gift?.15:0)+min(.25,seen*.07)-(o.skip?.12:0)-a.sk*.28,p=clamp(.60+quick*.55,.18,.97),roll=rnd();let how=o.how||(roll<p?'parry':roll<p+(1-p)*(.25+.5*d.sk)&&!o.skip?'void':'hit');d.read[line]=(d.read[line]||0)+1;
  S.on.strike?.(a,line,left);
  if(o.fake)return fake(a,d,line,mv,left);
  if(how==='parry'&&!parry(a,d,line,mv,tc))how=o.skip?'hit':'void';
  if(how==='void'){const w=max(S.t,tc-.30-.08*d.sk);at(w,()=>{if(d.mv)begin(d,null);step(d,0,-.52,.34,a);const q=d.vel;q[7]-=1.4;q[4]-=.5});at(tc+.02,()=>passed(a,d))}
  else if(how==='hit'){/* he tries, too late or on the wrong side */const w=pick(['high','side','out']),g=d.set.moves[w],late=.10+.12*(1-d.sk);at(max(S.t+.02,tc-g.hit+late),()=>begin(d,g,0));at(tc-.05,()=>aim());at(tc,()=>landed(a,d,line))}
  return how}
/* a blow shown and not given: at the top of it he goes somewhere else */
function fake(a,d,line,mv,left){const g=d.set.moves[meet(a,line)],real=pick(answer(a,meet(a,line)).filter(l=>l!==line&&l!=='thrust')),fooled=rnd()<.75-.6*d.sk+(d.gift?-.15:0),w=S.t+left*.60;at(max(S.t+.01,S.t+left-g.hit),()=>begin(d,g,0));at(w,()=>{a.plan=a.plan.filter(p=>p.dy>0);strike(a,real,{skip:.42,how:fooled?'hit':'parry'})})}
/* he will be parried: where and when the two blades cross. Tries the last tenth of a second of the blow and takes the crossing that asks least of the parry */
function parry(a,d,line,mv,tc){const g=d.set.moves[meet(a,line)],qa=new Float64Array(NQ),qd=new Float64Array(NQ);J.sample(g,g.hit,qd);
  const plan=()=>{const now=S.t;let best=null;const r0=rootEnd(d);
    for(let e=.008;e<.10;e+=.012){const dt=tc-e-now;if(dt<.02)continue;const A=sword(a,pose(a,dt,qa),root(a,dt)),A0=sword(a,pose(a,dt-.006,qa.slice()),root(a,dt-.006)),n0=J.parts(qd);
      for(const back of S.locked!=null?[S.locked]:[0,-.10,-.20,-.30,-.42,.10]){const r={x:r0.x+cos(r0.h)*back,y:r0.y+sin(r0.h)*back,h:r0.h},N=sword(d,qd,r),c=near(A,N,a.arm.s[0],a.arm.s[1],d.arm.k[0],d.arm.k[1]+.25*(1-d.sk)),v=nrm(sub(add(A.H,A.w,c.s),add(A0.H,A0.w,c.s))),m=len(sub(c.P,c.Q))+abs(back+.06)*.10+.26*abs(c.s-a.arm.s[2])+.10*abs(c.t-(d.arm.k[2]+.2*(1-d.sk)))+(line!=='thrust'&&e<.02?.05:0),x=len(sub(c.P,W(r,n0.N)));if(x<.20)continue;if(!best||m<best.m)best={m,A,N,r,s:c.s,k:c.t,v,back,tx:tc-e}}}
    if(!best)return null;const{A,N,r,s,k,v}=best;let n=crs(A.w,N.w);n=nrm(n);if(dot(n,v)<0)n=n.map(x=>-x);const X=add(add(A.H,A.w,s),n,THICK),left=new Float64Array(NQ),z0=(()=>{if(d.mv!==g)return;const dt=best.tx-S.t;for(let i=0;i<NQ;i++){const k=DIE[i]*d.slow,x=d.off[i];left[i]=(x+(d.vel[i]+k*x)*dt)*exp(-k*dt)}})(),z=bend(d,qd.map((v,i)=>v+left[i]),r,K=>[...sub(add(K.H,K.w,k),X),...sub(K.w,N.w).map(x=>x*.09)],10);best.d=z.d;best.miss=hypot(z.e[0],z.e[1],z.e[2]);best.n=n;return best};
  S.locked=null;let P=plan();if(!P||P.miss>.05)return false;
  const need=g.hit/(P.tx-S.t),rate=clamp(need,.9,1.55),lag=max(0,P.tx-g.hit/rate-S.t);S.locked=P.back;const back=P.back;
  at(S.t+lag,()=>{const t0=max(0,g.hit-(P.tx-S.t)*rate);if(abs(back)>.05){const r=rootEnd(d);walk(d,r.x+cos(r.h)*back,r.y+sin(r.h)*back,r.h,max(.2,(P.tx-S.t)*.95));if(!d.plan.length)d.plan.push({i:back<0?1:0,a:S.t,b:S.t+max(.16,(P.tx-S.t)*.8)},{i:back<0?0:1,a:P.tx-.02,b:P.tx+.2})}S.locked=0;begin(d,g,t0,{rate,cor:{d:P.d,t0,tc:g.hit,out:.30}});});
  /* look again on the way: the other man moved a little too */
  const again=()=>{if(d.mv!==g)return;S.locked=0;const tx=P.tx,N=plan();if(N&&N.miss<.05){P={...N};if(abs(P.tx-tx)>1e-6)d.rate=clamp((g.hit-d.t)/max(.01,P.tx-S.t),.5,2.2);refit(d,P.d,d.t,g.hit,.30)}};
  const wait=()=>{if(S.t<P.tx-1e-9){at(P.tx,wait);return}clash(a,d,P,line,g)};at(S.t+lag+.02,again);at(P.tx-.10,again);at(P.tx-.045,again);at(P.tx,wait);return true}
/* how a push of 1 N s along n at a place r up his blade turns each joint */
function give(f,q,r,n){const h=1e-4,p=k=>{const s=sword(f,k);return dot(add(s.H,s.w,r),n)},a=p(q),k=q.slice();let m=0;const g=DOF.map((d,i)=>{k[d]+=h;const j=(p(k)-a)/h;k[d]=q[d];const w=j/(HEAVY[i]*(d>14?.55+.9*f.sk:1));m+=j*w;return w});return{g,m}}
const speed=(f,r,q=f.q)=>{const a=sword(f,q),o=q.slice();for(let i=0;i<NQ;i++)o[i]-=f.qd[i]*.002;const b=sword(f,o);return sub(add(a.H,a.w,r),add(b.H,b.w,r)).map(v=>v/.002)};
/* the blades meet */
function clash(a,d,P,line,g){pose(a,0,a.q);pose(d,0,d.q);const A=sword(a,a.q);let D=sword(d,d.q),c=near(A,D);let n=crs(A.w,D.w);n=nrm(n);
  /* a hand's breadth out, because one of them was pushed on the way: the parry closes the gap in this same instant */
  if(abs(c.d-THICK)>.008){const N=dot(n,P.n)<0?n.map(x=>-x):n,X=add(c.P,N,THICK),k=c.t,z=bend(d,d.q,d,K=>[...sub(add(K.H,K.w,k),X),...sub(K.w,D.w).map(x=>x*.05)],6,.6);if(hypot(z.e[0],z.e[1],z.e[2])<c.d){d.q.set(z.q);for(let i=0;i<NQ;i++)d.off[i]+=z.d[i];D=sword(d,d.q);c=near(A,D);n=nrm(crs(A.w,D.w))}}
  const va=speed(a,c.s),vd=speed(d,c.t);if(dot(n,va)<0)n=n.map(x=>-x);const hard=max(0,dot(sub(va,vd),n)),ga=give(a,a.q,c.s,n),gd=give(d,d.q,c.t,n),e=.22,l=(1+e)*hard/(ga.m+gd.m);
  DOF.forEach((k,i)=>{a.qd[k]=clamp(a.qd[k]-ga.g[i]*l,-26,26);d.vel[k]=clamp(d.vel[k]+gd.g[i]*l*.8,-14,14)});S.side=1;S.n=n;S.gapAt=c.d;S.stop=clamp(hard*.0045,.02,.06);S.log.push({t:S.t,line,gap:c.d,hard,s:c.s,k:c.t,tx:P.tx});
  S.on.clash?.({C:add(c.P,sub(c.Q,c.P),.5),n,v:va,hard,a,d,line});
  const bold=d.sk+(d.gift?.2:0),hot=a.sk,bind=rnd()<.24&&line!=='low',ripost=!bind&&rnd()<.18+.62*bold,push=hold=>{const q=a.q.slice();return q};
  if(d.gift&&d.k<.9){d.k=min(.9,d.k+.035);d.sk=min(.97,d.sk+.012);d.set=ways(d);S.on.learn?.(d)}
  /* a recruit's arm is thrown about, and he with it */
  if(d.sk<.3&&!d.gift&&hard>5){d.slow=.55;at(S.t+.05,()=>step(d,rr(-.08,.08),-.28,.36,a))}
  if(bind){press(a,d,n);return}
  if(ripost){/* out of the parry straight into his own blow; the other has to get his blade back in time */begin(a,null,0,{slow:.62});const l2=pick(answer(d,meet(a,line)));at(S.t+.07+.10*(1-d.sk),()=>{S.chain=(S.chain||0)+1;strike(d,l2,{skip:.40,rate:.96,how:S.chain>4?'parry':undefined})});return}
  const again=rnd()<.20+.35*hot&&(S.chain||0)<4;if(again){S.chain=(S.chain||0)+1;begin(a,null,0,{slow:.62});const l2=pick(blows(a).filter(l=>l!==line&&(a.arm.two||l!=='thrust')));at(S.t+.12+.16*(1-hot),()=>strike(a,l2,{skip:line==='low'?.2:.30,rate:.95}));return}
  begin(a,null,0,{slow:.62+.28*hot});rest(.35)}
/* crossed at the hilts: each leans on the other's blade until one gives */
function press(a,d,n){const T=rr(.45,.95),lean=(f,k)=>{const q=f.q.slice(),z=bend(f,q,f,K=>{const w=sword(f,q);return[...sub(add(K.H,K.w,.3),add(add(w.H,w.w,.3),n,k)),...sub(K.w,w.w).map(v=>v*.3)]},5);return z.q};
  begin(a,null,0,{hold:lean(a,.07),slow:.8});begin(d,null,0,{hold:lean(d,-.05),slow:.8});S.bind={t:S.t,T,n};S.on.bind?.(a,d);
  at(S.t+T,()=>{S.bind=null;const win=rnd()<.5+.5*(a.sk-d.sk)?a:d,lose=other(win);begin(win,null,0,{slow:.8});begin(lose,null,0,{slow:.5});const s=win===a?1:-1;DOF.forEach((k,i)=>{if(k>10)lose.vel[k]+=give(lose,lose.q,.35,n.map(v=>v*s)).g[i]*1.3});step(lose,0,-.30,.34,win);if(rnd()<.35+.5*win.sk){const l=pick(blows(win));at(S.t+.10,()=>strike(win,l,{skip:.25}))}else rest(.3)})}
function passed(a,d){S.on.miss?.(a);begin(a,a.mv,a.t,{keep:1,slow:.8});if(rnd()<.30+.6*d.sk){const l=pick(blows(d));at(S.t+.05,()=>{step(d,0,.10,.24,a);strike(d,l,{skip:.25})})}else rest(.5)}
function landed(a,d,line){pose(a,0,a.q);const A=sword(a,a.q),C=mark(d,line),far=reach(a,line),v=speed(a,far),n=nrm(v),hard=len(v),g=give(a,a.q,far,n);DOF.forEach((k,i)=>a.qd[k]=clamp(a.qd[k]-g.g[i]*1.05*hard/(g.m+.12),-26,26));a.hits++;S.stop=.05;S.on.land?.({a,d,C,v,hard,line});
  /* the blow goes into him: chest and hips give the way it came */
  const s=sin(d.h),c=cos(d.h),x=n[0]*s-n[1]*c,y=n[0]*c+n[1]*s,V=d.vel;V[8]+=x*2.4;V[7]+=(y<0?-1.2:1.6)*abs(y)-n[2]*1.8;V[6]-=x*2.2;V[0]+=x*.5;V[1]+=y*.7;V[2]-=.35;begin(a,null,0,{slow:.6});step(d,clamp(x*.2,-.15,.15),-.34,.40,a);rest(1.1);at(S.t+.25,()=>step(a,0,-.25,.45,d))}
/* nothing more follows: they find their distance again and look at each other */
function rest(t){at(S.t+t,()=>{S.busy=0;S.chain=0;S.locked=null;S.wait=rr(.35,1.5)*(1.25-.5*max(S.a.sk,S.b.sk))})}
function think(dt){if(S.busy)return;S.wait-=dt;S.feel-=dt;const{a,b}=S,D=gap();
  if(S.feel<=0){S.feel=rr(.35,.95);const f=rnd()<.5?a:b,o=other(f);if(!f.go&&!f.plan.length){const want=max(a.arm.room,b.arm.room)+.16*(1-min(a.sk,b.sk)),e=D-want,side=rnd()<.6?rr(-.26,.26):0,back=f.sk<.3&&!f.gift&&rnd()<.3?-.12:0;step(f,side,clamp(e*.7,-.32,.36)+back,.34+.12*(1-f.sk),o)}}
  if(S.wait<=0){const p=.5+.32*(a.sk-b.sk)+(a.gift?.06:0)-(b.gift?.06:0)+(S.last===a?-.14:.14),f=rnd()<p?a:b;S.last=f;const D=gap();if(D>f.arm.room+.75){step(f,0,D-f.arm.room-.1,.5,other(f));S.wait=.3;return}
    const L=f.arm.two?['thrust','thrust','over','low']:f.sk<.3&&!f.gift?['over','over','right','right','back']:['over','right','back','low','thrust','right'],l=pick(L);strike(f,l,{fake:f.sk>.6&&l!=='thrust'&&l!=='low'&&rnd()<.22})}}
/* neither blade goes through the other: the sword that would is turned back by its own arm, a little each, the firmer man less */
const q0=new Float64Array(NQ);
function apart(){const{a,b}=S,A=sword(a,a.q),B=sword(b,b.q),c=near(A,B);S.near=c;let n=crs(A.w,B.w);const l=len(n);if(l<.12||!c.in){if(!c.in||c.d>.4)S.sg=0;return}n=n.map(v=>v/l);const s=dot(sub(c.Q,c.P),n);if(!S.sg){S.sg=s<0?-1:1;return}const k=s*S.sg;if(k>=THICK)return;if(k<-.16){S.through++;S.thr.push([S.t,k]);S.sg=s<0?-1:1;return}
  const m=(THICK-k)*S.sg,ga=give(a,a.q,c.s,n),gb=give(b,b.q,c.t,n),L=m/(ga.m+gb.m);DOF.forEach((d,i)=>{const x=clamp(-ga.g[i]*L,-.2,.2),y=clamp(gb.g[i]*L,-.2,.2);a.q[d]=clamp(a.q[d]+x,J.LO[d],J.HI[d]);b.q[d]=clamp(b.q[d]+y,J.LO[d],J.HI[d]);a.off[d]+=x;b.off[d]+=y});S.touch=1}
/* a blade stops at the other man's body: it lies on him, it does not sink in. Chest and belly, head, thighs */
function skin(f,o){const A=sword(f,f.q),p=J.parts(o.q),r=o,hip=[o.q[0],o.q[1],o.q[2]],c=cos(r.h),s=sin(r.h);let deep=0,N=null,R=0;
  const hit=(d,n,k)=>{if(d>deep){deep=d;N=n;R=k}};
  for(let k=A.tip;k>max(.12,A.lo);k-=.09){const P=add(A.H,A.w,k),dx=P[0]-r.x,dy=P[1]-r.y,x=[dx*s-dy*c,dx*c+dy*s,P[2]];
    let v=sub(x,p.O),u=[dot(v,p.R.slice(0,3)),dot(v,p.R.slice(3,6)),dot(v,p.R.slice(6,9))];if(u[2]>-.05&&u[2]<.50){const e=hypot(u[0]/.195,u[1]/.145);if(e<1){const n=nrm([u[0]/.195**2,u[1]/.145**2,0]);hit((1-e)*.15,add(add([0,0,0],p.R.slice(0,3),n[0]),p.R.slice(3,6),n[1]),k)}}
    v=sub(x,add(p.N,[0,.02,.13]));let l=len(v);if(l<.125)hit(.125-l,nrm(v),k);
    for(const i of[0,1]){const a=[hip[0]+(i?-.10:.10),hip[1],hip[2]-.04],b=o.m.jf[i],d=sub([b[0],b[1],.35],a),t=clamp(dot(sub(x,a),d)/dot(d,d),0,1);v=sub(x,add(a,d,t));l=len(v);if(l<.085)hit(.085-l,nrm(v),k)}}
  if(!N)return 0;const n=Wd(r,N),g=give(f,f.q,R,n),L=min(deep,.10)/(g.m+1e-6);DOF.forEach((d,i)=>{const x=clamp(g.g[i]*L,-.25,.25);f.q[d]=clamp(f.q[d]+x,J.LO[d],J.HI[d]);f.off[d]+=x*.5});return deep}
/* two hands on one shaft: whatever the right does, the left arm goes with it */
const LEFT=[19,20,21,22,23,24,25,26,27],LEASY=[.12,.18,1,1,.9,1,.8,.3,.45];
function hold2(f){const q=f.q,h=1e-4,err=()=>{const p=J.parts(q,1),v=sub(p.l.H,p.H),s=dot(v,p.w),z=sub(v,p.w.map(x=>x*s)),n=crs(p.l.h,p.l.t);return[...z,s<.30?s-.30:s>.78?s-.78:0,dot(p.w,n)*.10]};
  for(let it=0;it<4;it++){const e=err();if(hypot(...e)<.0015)break;const Jm=LEFT.map(d=>{q[d]+=h;const a=err();q[d]-=h;return a.map((v,i)=>(v-e[i])/h)}),m=e.length,A=[];for(let i=0;i<m;i++){A.push([]);for(let j=0;j<m;j++){let s=i===j?3e-4:0;for(let d=0;d<9;d++)s+=Jm[d][i]*LEASY[d]*Jm[d][j];A[i].push(s)}}const l=solveN(A,e.map(v=>-v));LEFT.forEach((k,d)=>{let s=0;for(let i=0;i<m;i++)s+=Jm[d][i]*l[i];q[k]=clamp(q[k]+clamp(s*LEASY[d],-.4,.4),J.LO[k],J.HI[k])})}
  const e=err();f.loose=hypot(e[0],e[1],e[2])}
function man(f,dt){f.t+=dt*f.rate;if(f.go){const g=f.go;g.t+=dt;const r=root(f);f.x=r.x;f.y=r.y;f.h=r.h;if(g.t>=g.d)f.go=null}
  for(let i=0;i<NQ;i++){const k=DIE[i]*f.slow,x=f.off[i],v=f.vel[i],e=exp(-k*dt),b=v+k*x;f.off[i]=(x+b*dt)*e;f.vel[i]=(v-k*b*dt)*e}
  if(f.mv&&f.t>=f.mv.T-1e-6){const g=f.mv;f.mv=null;f.t=0;f.cor=null;f.rate=1;f.slow=1}
  if(!f.go&&!f.mv){const o=other(f),h=Math.atan2(o.y-f.y,o.x-f.x),d=turnTo(f.h,h);f.h+=d*min(1,dt*5)}}
function step1(dt){let left=dt;S.touch=0;if(S.stop>0){const k=min(S.stop,dt);S.stop-=k;left-=k*.92}
  while(left>1e-9){const e=S.ev[0],n=e?clamp(e.t-S.t,0,left):left;if(n>0){S.t+=n;for(const f of[S.a,S.b])man(f,n);left-=n}if(e&&e.t<=S.t+1e-9){S.ev.shift();e.fn();if(S.stop>0&&left>0){left=0}}}
  think(dt);for(const f of[S.a,S.b]){f.qp.set(f.q);pose(f,0,f.q)}for(let i=0;i<2;i++){skin(S.a,S.b);skin(S.b,S.a);apart()}for(const f of[S.a,S.b])if(f.arm.two)hold2(f);
  for(const f of[S.a,S.b]){for(let i=0;i<NQ;i++)f.qd[i]=(f.q[i]-f.qp[i])/dt;feet(f,dt);const o=other(f),m=f.m;m.x=f.x;m.y=f.y;m.h=f.h;
    /* where he looks: a recruit stares at the sword, the others at the man */
    const s=sword(o,o.q),e=f.sk<.3&&!f.gift?add(s.H,s.w,.7):W(o,[0,0,1.46]),x=e[0]-f.x,y=e[1]-f.y,sn=sin(f.h),cs=cos(f.h),L=m.jl||(m.jl=[0,2,1.4]),k=min(1,dt*(f.sk<.3?7:14));L[0]+=(x*sn-y*cs-L[0])*k;L[1]+=(max(.6,x*cs+y*sn)-L[1])*k;L[2]+=(e[2]-L[2])*k}}
function start(ma,ka,mb,kb,on={},s=1,cx=0,cy=0){seed=s;S={t:0,on,ev:[],log:[],thr:[],through:0,wait:.9,feel:.4,busy:0,stop:0,sg:0,chain:0,locked:null};S.a=fighter(ma,ka,cx-1.1,cy,0);S.b=fighter(mb,kb,cx+1.1,cy,PI);S.a.plan=[];S.b.plan=[];return S}
return{KIND,ARM,blows,hold2,ways,start,step:step1,sword,near,fighter,begin,strike,get S(){return S}}})();
