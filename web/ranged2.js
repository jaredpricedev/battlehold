/* Archers and crossbowmen, second round: waiting, ducking, fumbles and flourishes by rank, close fighting, drawing the knife, cheering.
   Everything is wired from outside: Ranged.tick, Ranged.equip, Ranged.draw and Fight.cheer are wrapped. Only men with m.shoots are touched. */
const Ranged2=(()=>{
const F=Fight,B=Body,RG=Ranged,{R,rr,mix,sm,clamp}=F,{HL,HR,WD,SN,HX,HZ,LEAN,HPIT,HYAW,AIR}=B;
const ease=(a,b,t)=>sm((t-a)/Math.max(.001,b-a)),nz=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)},mixv=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
const toWorld=(m,v)=>{const a=m.h-Math.PI/2,c=Math.cos(a),s=Math.sin(a);return[c*v[0]-s*v[1],s*v[0]+c*v[1],v[2]]};
const ms=m=>m.myShoot||(m.myShoot={cand:[],nd:99,pnd:99,busyT:0,iw:rr(1.5,5),mc:0,dk:0,sc:0,fum:0,q2:0,side:!!m.side,ov:null,last:''});
const rank=m=>m.st===2||m.gift&&m.awake?2:m.st===0&&!m.gift?0:1;
const ED=[1,0,0];
/* ---- the weapon's own frame, as in RG.tool: s along it, u up, x across; hands can be put on it ---- */
function wframe(P){const O=[P[HR],P[HR+1],P[HR+2]],w=nz([P[WD],P[WD+1],P[WD+2]]),q=w[0],e=nz([1-q*w[0],-q*w[1],-q*w[2]]),n=[e[1]*w[2]-e[2]*w[1],e[2]*w[0]-e[0]*w[2],e[0]*w[1]-e[1]*w[0]];return(s,u,x)=>[0,1,2].map(i=>O[i]+w[i]*s+n[i]*u+e[i]*x)}
/* ---- time tools: squeeze a clip, or open a gap in its body keys ---- */
function retime(c,f){for(let i=1;i<c.keys.length;i++)c.keys[i][0]*=f;if(c.ph)for(const k in c.ph)c.ph[k]*=f;c.Ti*=f;c.dur*=f;if(c.lt)c.lt*=f}
function stretch(c,at,add){for(let i=1;i<c.keys.length;i++)if(c.keys[i][0]>at+1e-6)c.keys[i][0]+=add;c.dur+=add}
/* ---- little falling arrows (a dropped one lies where it falls) ---- */
const falling=[];
function dropArrow(m,p,d,v){const o={p:p.slice(),d:nz(d),s:R(),k:'arrow'};F.stuck.push(o);falling.push({o,v:v.slice(),t:F.T,land:v[2]===0&&v[0]===0&&v[1]===0?F.T:0,m})}
function fallStep(dt,T,m){for(const f of falling){if(f.m!==m||f.land)continue;const o=f.o;f.v[2]-=9.8*dt;for(let j=0;j<3;j++)o.p[j]+=f.v[j]*dt;if(o.p[2]<=.05){o.p[2]=.05;f.land=T;o.d=nz([o.d[0],o.d[1],-.05]);F.dust([o.p[0],o.p[1],.05],2)}else o.d=nz([o.d[0],o.d[1],mix(o.d[2],-.7,.1)])}}
function expire(T){for(let i=falling.length;i--;){const f=falling[i];if(f.land&&T-f.land>12||!f.land&&T-f.t>5){const j=F.stuck.indexOf(f.o);if(j>=0)F.stuck.splice(j,1);falling.splice(i,1)}}}
/* ---- state of the pieces on his body: bow in hand or on his back, knife out or not ---- */
function canon(m){const bow=m.shoots==='bow';if(m.side){m.w=m.st?'w_falch':'w_knife';m.sh=null;m.lh=0;m.slung=bow?'x_slung':'x_slungx'}else{m.slung=null;if(bow){m.w='';m.sh='w_bow';m.lh=0}else{m.w='w_xbow';m.sh=null;m.lh=F.W.w_xbow.lh}}}
const K=(t,o,e)=>[t,o,e||0];
/* =============================== waiting =============================== */
const REST={hl:[-.32,.22,.98],sn:[-.30,.80,-.50],hr:[.34,.06,.94]},QUIV=[.06,-.14,-1];
const hold=(m,v)=>{m.shaft={d:toWorld(m,nz(v))}};
const WAIT={bow:{
 /* tests the string with two fingers, twice, and listens */
 string:{keys:()=>{const a={hl:[-.12,.44,1.20],sn:[-.08,.97,.18],hr:[.10,.30,1.2],twist:-.28,lean:.04,hp:.18,hy:.2,hip:[0,0,.95]};return[K(.55,a),K(1.0,{...a,hy:.24}),K(1.7,{...a,hy:.26,hp:.22}),K(2.3,{...a,hy:.04,hp:.04,roll:.06}),K(2.8,{})]},
  my(m,P,c){const t=c.t,w=ease(.28,.55,t)*(1-ease(2.25,2.6,t));if(w<.01)return;let d=.14,pl=0;for(const[a,b]of[[.8,1.0],[1.55,1.75]]){if(t>=a&&t<b){d=.14+.11*sm((t-a)/(b-a));pl=1}else if(t>=b&&!c['r'+a]){c['r'+a]=1;m.vib=1}}if(pl){m.nock=-d;m.flex=clamp((d-.14)/.5,0,1)}m.rig={bow:d+.045,bw:w,elb:0}}},
 /* wipes his brow with the back of the hand */
 brow:{keys:()=>[K(.38,{hr:[.14,.10,1.58],hp:-.04,lean:-.03,roll:.05,twist:-.12}),K(.74,{hr:[-.02,.16,1.64],hp:-.04,lean:-.03,roll:.05,twist:-.12}),K(1.1,{hr:[.14,.12,1.58],hp:-.04,roll:.05,twist:-.12}),K(1.46,{hr:[-.02,.16,1.64],hp:-.04,roll:.05,twist:-.12}),K(1.85,{hr:[.22,.06,1.30],hp:.20,lean:.05}),K(2.4,{})]},
 /* takes an arrow from the quiver and looks along it */
 arrow:{keys:()=>{const a={twist:-.14,lean:.02,hp:.04};return[K(.35,{...a,hr:[.10,-.19,1.70]}),K(.9,{...a,hr:[.06,.22,1.60],hp:.06,twist:-.2}),K(1.5,{...a,hr:[.05,.24,1.60],hp:.05,hy:-.14,twist:-.2}),K(2.2,{...a,hr:[.06,.24,1.58],hp:.05,hy:.16,twist:-.2}),K(2.7,{...a,hr:[.06,.20,1.50],hy:.0}),K(3.25,{...a,hr:[.10,-.19,1.70]}),K(3.8,{})]},
  my(m,P,c){const t=c.t,L=[-.06,.99,.06];if(t<.3||t>3.3)return;let v;if(t<.9)v=mixv(QUIV,L,ease(.35,.9,t));else if(t<2.7)v=[L[0]+.34*Math.sin((t-.9)*2.4),L[1],L[2]+.03*Math.sin((t-.9)*1.9)];else v=mixv(L,QUIV,ease(2.7,3.25,t));hold(m,v)}},
 /* sticks an arrow in the ground beside him and leans on the bow like a staff */
 plant:{keys:()=>{const a={hp:.3,lean:.36,hip:[0,.04,.80],hy:-.1,twist:-.1};return[K(.35,{hr:[.10,-.19,1.70],twist:-.12,hp:.02}),K(.95,{...a,hr:[.36,.30,.80]}),K(1.12,{...a,hr:[.36,.30,.70]}),K(1.5,{hl:[-.20,.30,.80],sn:[0,1,0],hr:[-.10,.28,1.10],lean:.16,roll:.06,hip:[.04,0,.94],hp:.14,hy:.2}),K(2.7,{hl:[-.20,.30,.80],sn:[0,1,0],hr:[-.10,.28,1.10],lean:.20,roll:.08,hip:[.05,0,.93],hp:.10,hy:-.25}),K(3.2,{})]},
  my(m,P,c){const t=c.t;if(t>=.3&&t<1.12&&!c.pl){hold(m,mixv(QUIV,[0,.05,-1],ease(.35,.95,t)))}if(t>=1.12&&!c.pl){c.pl=1;const h=B.world(m,6,0,0,.31),d=[0,.05,-1],l=.36;dropArrow(m,[h[0]+d[0]*l,h[1]+d[1]*l,h[2]+d[2]*l-.05],d,[0,0,0])}}},
 /* rolls the drawing shoulder, twice round */
 shoulder:{keys:()=>{const f=[.32,.26,1.0],u=[.30,.05,1.30],b=[.30,-.24,1.0],d=[.30,0,.74];return[K(.3,{hr:f,twist:-.10,lean:.02}),K(.52,{hr:u,roll:.10,twist:-.2,hy:-.2}),K(.74,{hr:b,roll:.04,lean:.0}),K(.96,{hr:d,roll:-.05,twist:-.05}),K(1.18,{hr:f,twist:-.12}),K(1.4,{hr:u,roll:.10,twist:-.2,hy:-.2}),K(1.62,{hr:b,roll:.04}),K(1.84,{hr:d,roll:-.05,hy:.1}),K(2.3,{})]}}},
xbow:{
 /* rests the nose on the ground and leans on the butt */
 nose:{keys:()=>{const a={ed:ED,hip:[0,.02,.84],lean:.42,twist:0,hp:.18,hr:[.05,.34,.70],wd:[0,.08,-1]};return[K(.7,a),K(1.5,{...a,lean:.46,hp:.1,hy:.35}),K(2.4,{...a,lean:.45,hy:-.3}),K(3.0,{...a,hy:0}),K(3.6,{})]},
  my(m,P,c){const t=c.t,w=ease(.3,.7,t)*(1-ease(3.0,3.5,t));if(w<.01)return;const on=wframe(P);m.rig={R:[0,0,0],L:on(-.16,.05,-.05),fr:0,fl:w}}},
 /* sights along the stock, left and right, to see that it is straight */
 look:{keys:()=>{const a={ed:ED,hip:[0,-.02,.91],twist:-.42,lean:.07,hy:.08,hp:.30,roll:.16,hr:[.12,.22,1.44]};return[K(.55,{...a,wd:[-.08,.99,.06]}),K(1.1,{...a,wd:[-.22,.97,.08],hy:.16}),K(1.7,{...a,wd:[.04,.99,.10],hy:.02}),K(2.2,{...a,wd:[-.03,.99,.04]}),K(2.9,{})]}},
 /* wipes the groove clean and blows the dust out of it */
 dust:{keys:()=>{const a={ed:ED,hr:[.04,.30,1.14],wd:[-.10,.99,.04],hip:[0,-.02,.92],lean:.10,twist:-.18,hp:.50};return[K(.5,a),K(1.0,a),K(1.35,{...a,hp:.74,lean:.18}),K(1.65,a),K(2.0,{...a,hp:.78,lean:.2}),K(2.35,a),K(2.9,{})]},
  my(m,P,c){const t=c.t,w=ease(.4,.65,t)*(1-ease(2.4,2.8,t));if(w<.01)return;const on=wframe(P),s=t<1?mix(.30,.05,ease(.6,1.0,t)):.05;m.rig={R:[0,0,0],L:on(s,.045,-.08),fr:0,fl:w};for(const k of[1.45,2.1])if(t>=k&&!c['p'+k]){c['p'+k]=1;const p=B.world(m,14,0,.25,.05);for(let i=0;i<5;i++)F.fxp('dust',[p[0],p[1],p[2]],[Math.cos(m.h)*rr(.5,1.2)+rr(-.3,.3),Math.sin(m.h)*rr(.5,1.2)+rr(-.3,.3),rr(.1,.4)],rr(.5,.9))}}},
 /* shades his eyes with the flat of a hand and scans the far side */
 shade:{keys:()=>{const a={ed:ED,hr:[.30,.20,.95],wd:[.1,.55,-.8],lean:-.03,hp:-.06,twist:-.1};return[K(.5,a),K(1.2,{...a,hy:.5}),K(2.0,{...a,hy:-.5}),K(2.6,{...a,hy:.1}),K(3.2,{})]},
  my(m,P,c){const t=c.t,w=ease(.2,.6,t)*(1-ease(2.7,3.1,t));if(w<.01)return;m.rig={R:[0,0,0],L:[-.12+.1*Math.sin(P[B.HYAW]),.22,1.70],fr:0,fl:w}}}}};
const WN={bow:Object.keys(WAIT.bow),xbow:Object.keys(WAIT.xbow)};
function wait(m,n){const s=ms(m),k=m.shoots,W=WAIT[k];if(!n){do n=F.one(WN[k]);while(n===s.last&&WN[k].length>1)}s.last=n;const w=W[n],keys=w.keys(),c=F.play(m,'w_'+n,keys,{soft:1,my2:1,my:w.my});s.busyT=F.T+c.dur;return c}
/* =============================== ducking and being startled =============================== */
function duck(m){const bow=m.shoots==='bow',a={hip:[0,.04,.62],lean:.5,hp:.4,twist:-.1,...(bow?{hl:[-.22,.30,1.55],sn:[0,.9,.3],hr:[.22,.26,1.52]}:{ed:ED,hr:[.10,.30,1.5],wd:[0,.4,.9]})};F.play(m,'duck',[K(.13,a,1),K(.34,{...a,hp:.46}),K(.66,{})],{soft:1,my2:1})}
function startle(m,hard){const bow=m.shoots==='bow',k=hard?1:.35,d=R()<.5?1:-1,a={lean:-.22*k,hip:[0,-.12*k,.96-.06*k],hp:-.12*k,hy:.3*d*k,twist:.12*k,...(bow?{hl:mixv(REST.hl,[-.44,.30,1.30],k),sn:mixv(REST.sn,[-.3,.9,.2],k),hr:mixv(REST.hr,[.46,.22,1.30],k)}:{ed:ED,hr:mixv([.16,.22,1.0],[.30,.26,1.3],k),wd:mixv([-.45,.62,.62],[-.2,.7,.7],k)})};F.play(m,'startle',[K(.10,a,1),K(.36,{...a,hy:-.2*d*k}),K(.66,{})],{soft:1,my2:1})}
/* =============================== cheering =============================== */
function cheer(m){const bow=m.shoots==='bow',up=(z,air,hip)=>bow?{hl:[-.04,.10,1.90+z],sn:[.25,0,-.97],hr:[.30,.10,1.97+z],lean:-.08,hp:-.25,hip:[0,0,hip],air}:{ed:ED,hr:[.28,.12,2.0+z],wd:[.15,.25,.96],lean:-.1,hp:-.25,hip:[0,0,hip],air},ks=[K(.28,up(-.12,0,.84),1),K(.48,up(.04,.14,.96)),K(.68,up(-.08,0,.84)),K(.88,up(.04,.14,.96)),K(1.08,up(-.04,0,.86)),K(1.7,up(.02,0,.94)),K(2.2,{})];F.play(m,bow?'cel_bow':'cel_xbow',ks,{soft:1,my2:1,my:bow?null:(m,P,c)=>{m.rig={R:[0,0,0],L:[-.28,.08,1.02],fr:0,fl:ease(.1,.3,c.t)*(1-ease(1.9,2.2,c.t))}}})}
/* =============================== close fighting before the knife =============================== */
const STUB={raise:-9,grab:-9,nock:-9,draw:-9,rel:-9};
function melee(m,e,fo){const s=ms(m),bow=m.shoots==='bow',a=Math.atan2(e.y-m.y,e.x-m.x);let keys,Ti,reach,n;
 if(bow){n='whack';Ti=.34;reach=2.1;keys=[K(.20,{hl:[.12,.08,1.88],sn:[0,.5,.87],hr:[.46,-.14,1.35],lean:-.06,twist:-.55,hip:[0,-.06,.92],hp:-.05}),K(Ti,{hl:[.10,.50,1.26],sn:[0,.12,-.99],hr:[.40,0,1.1],lean:.24,twist:-.2,hip:[0,.10,.86],hp:.12},2),K(.50,{hl:[.02,.46,1.0],sn:[0,.3,-.95],lean:.16,twist:-.1,hip:[0,.04,.88]}),K(.92,{})]}
 else if(fo==='ram'||!fo&&R()<.45){n='ram';Ti=.30;reach=1.7;keys=[K(.18,{ed:ED,hr:[.16,-.08,1.12],wd:[-.04,.8,.05],twist:-.3,hip:[0,-.06,.92]}),K(Ti,{ed:ED,hr:[.14,.46,1.14],wd:[-.04,1,.04],lean:.2,twist:-.1,hip:[0,.10,.88]},2),K(.46,{ed:ED,hr:[.14,.40,1.14],wd:[-.04,1,.04],lean:.16,hip:[0,.06,.88]}),K(.85,{})]}
 else{n='butt';Ti=.36;reach=1.7;keys=[K(.24,{ed:ED,hr:[.22,.0,1.58],wd:[.1,-.2,-.97],twist:-.5,lean:-.08}),K(Ti,{ed:ED,hr:[.14,.38,1.14],wd:[.05,-.78,.62],twist:0,lean:.28,hip:[0,.10,.86]},2),K(.52,{ed:ED,hr:[.14,.34,1.12],wd:[.05,-.78,.62],lean:.22,hip:[0,.06,.88]}),K(.92,{})]}
 const c=F.play(m,bow?'bowshot':'xshoot',keys,{my2:1,my(m,P,c){m.rig=null;m.shaft=null},ph:{...STUB},len:.6,Ti,face:a,lunge:.22,lt:.2,melee:n});
 c.on=()=>{if(m.dead||e.dead||e.t===m.t)return;const d=F.gap(m,e),dir=Math.atan2(e.y-m.y,e.x-m.x);if(d>reach||Math.abs(Math.atan2(Math.sin(dir-m.h),Math.cos(dir-m.h)))>1.2)return;F.hurt(e,'body',rr(.15,.4),dir,m,null,null);if(!e.dead&&R()<.8)F.stagger(e,dir,.55);F.jolt(m,{0:.8,2:-1});F.shove(m,dir+Math.PI,.6)};
 return c}
/* =============================== drawing the knife, and putting it away =============================== */
function kclip(m,back){const bow=m.shoots==='bow',S=bow?'x_slung':'x_slungx',kw=m.st?'w_falch':'w_knife',belt=[.28,-.02,.95];let keys,st;
 if(!back){ if(bow){keys=[K(.17,{hl:[-.22,.30,1.25],sn:[-.2,.9,.2],hr:belt,lean:.04,twist:-.1,hip:[0,-.02,.94]}),K(.34,{hl:[-.28,-.05,1.62],sn:[-.5,-.2,.8],hr:belt,lean:-.02,twist:-.25}),K(.46,{hl:[-.30,.10,1.2],hr:[.34,.20,1.04],wd:[.2,.9,.1],twist:-.1}),K(.64,{})];
   st=t=>t<.30?['','w_bow',null,0]:t<.40?['',null,S,0]:[kw,null,S,0]}
  else{keys=[K(.16,{hr:[.30,-.10,1.28],wd:[0,-.7,.7],ed:ED,twist:-.2}),K(.32,{hr:[.34,-.30,1.52],wd:[.3,-.9,.2],twist:-.3,lean:-.04}),K(.44,{hr:belt,wd:[.2,.9,.1],twist:-.1,lean:.04}),K(.52,{hr:[.34,.20,1.04],wd:[.2,.9,.1]}),K(.66,{})];
   st=t=>t<.30?['w_xbow',null,null,F.W.w_xbow.lh]:t<.43?['',null,S,0]:[kw,null,S,0]}}
 else{ if(bow){keys=[K(.04,{hr:[.34,.20,1.04],wd:[.2,.9,.1],hl:[-.30,.10,1.2]}),K(.18,{hr:belt,wd:[.2,.9,.1]}),K(.32,{hl:[-.28,-.05,1.62],sn:[-.5,-.2,.8],hr:[.34,.06,.94],twist:-.25}),K(.46,{hl:[-.12,.40,1.15],sn:[-.1,.95,.0],hr:[.3,.12,1.0],twist:-.2}),K(.62,{})];
   st=t=>t<.17?[kw,null,S,0]:t<.34?['',null,S,0]:['','w_bow',null,0]}
  else{keys=[K(.04,{hr:[.34,.20,1.04],wd:[.2,.9,.1]}),K(.18,{hr:belt,wd:[.2,.9,.1]}),K(.34,{hr:[.34,-.30,1.52],wd:[.3,-.9,.2],ed:ED,twist:-.3}),K(.48,{hr:[.16,.22,1.0],wd:[-.45,.62,.62],ed:ED,twist:-.1}),K(.64,{})];
   st=t=>t<.17?[kw,null,S,0]:t<.36?['',null,S,0]:['w_xbow',null,null,F.W.w_xbow.lh]}}
 const c=F.play(m,back?'kback':'kdraw',keys,{my2:1,kst:(m,c)=>{const[w,sh,sl,lh]=st(c.t);m.w=m.duel&&!F.W[w]?kw:w;m.sh=sh;m.slung=sl;m.lh=lh}});ms(m).ov=c;c.kst(m,c);return c}
/* =============================== rank: fumbles and flourishes =============================== */
/* a recruit nocks, the arrow slips from his fingers and falls; then he takes another (the shot that follows is the plain one) */
function fumble(m,o){const D=1.55,g={grab:.30,over:.52,nock:.74,raise:9,draw:10,rel:1.0};const a={hl:[-.10,.44,1.20],sn:[-.16,.98,-.06]};
 const c=F.play(m,'bowshot',[K(.30,{hl:[-.22,.38,1.06],sn:[-.42,.88,-.22],hr:[.10,-.19,1.70],twist:-.12,lean:.02,hp:.02,hip:[0,0,.94]}),K(.52,{hl:[-.20,.42,1.12],sn:[-.34,.92,-.12],hr:[.20,.10,1.80],twist:-.20,lean:.05,hp:.18}),K(.74,{...a,hr:[-.06,.26,1.21],twist:-.34,lean:.09,hp:.46,hy:.06}),K(1.0,{...a,hr:[.04,.26,1.16],twist:-.34,hp:.50,hy:.06}),K(1.25,{hl:[-.26,.30,1.0],sn:[-.3,.8,-.5],hr:[.20,.10,.92],twist:-.1,hp:.58,lean:.14,hy:0}),K(1.6,{hp:.5,lean:.10,hr:[.12,-.19,1.60]}),K(D,{})],{my2:1,ph:g,len:.6,face:o.face,my(m,P,c){m.rig=c.t>g.rel?null:m.rig;if(c.t>=g.rel&&!c.dr){c.dr=1;const p=B.world(m,13,0,m.nock,0),d=B.turnD(m,13,[0,1,0]);dropArrow(m,p,d,[rr(-.3,.3),rr(-.3,.3),-.5])}}});return c}
/* he flinches as the string slaps his arm */
function flinch(m,P,c){const r=c.ph.rel,t=c.t-r;if(t<.0||t>.7)return;if(!c.fl){c.fl=1;F.jolt(m,{0:-1.6,2:2,4:-1.5,5:1.2})}const w=ease(.0,.08,t)*(1-ease(.25,.7,t));for(let i=0;i<3;i++)P[HL+i]=mix(P[HL+i],[-.06,.16,1.12][i],w*.85);P[LEAN]-=.14*w;P[HPIT]+=.3*w;P[HYAW]+=.45*w;P[B.TWIST]+=.25*w}
/* the string slips from the notch: he pulls twice. The body keys are stretched; the string follows a bent clock. */
function slip(m,c){const h=c.ph,add=.8;stretch(c,h.haul,add);c.slip={a:h.haul,b:h.click,add}}
const wu=u=>u<.38?.72*sm(u/.38):u<.44?.72+(.04-.72)*((u-.38)/.06):u<.60?.04+.06*((u-.44)/.16):.10+.90*sm((u-.60)/.40);
function sidestep(m,c){c.lunge=0;c.side=(R()<.5?1:-1)*1.5;c.lt=Math.min(.9,c.Ti*.8)}
function dbl(m,c){retime(c,.85);const o=c.on;c.on=()=>{o();if(m.dead)return;c.dur=Math.min(c.dur,c.Ti+.3);m.cool=0;ms(m).q2=F.T+1}}
/* decide what the plain clip that the old code just started should become. f forces a variant (for filming) */
function decorate(m,c,f){const s=ms(m),rk=rank(m),T=F.T;c.chk=1;
 if(c.name==='bowshot'){
  if(f==='fumble'||!f&&rk===0&&s.fum<T&&R()<.16){s.fum=T+8;return fumble(m,c)}
  if(f==='flinch'||!f&&rk===0&&R()<.25)c.flinch=1;
  if(f==='double'||f==='side'||!f&&rk===2&&m.stance!=='kneel'){const q=f||(R()<.22?'double':R()<.3?'side':'');if(q==='double')dbl(m,c);else if(q==='side')sidestep(m,c)}
  if(s.q2>T){retime(c,.62);s.q2=0}}
 else if(c.name==='xshoot'){if(f==='side'||!f&&rk===2&&m.stance!=='kneel'&&R()<.25)sidestep(m,c)}
 else if(c.name==='xload'){if(f==='slip'||!f&&rk===0&&R()<.3)slip(m,c);else if(f==='fast'||!f&&rk===2)retime(c,.58)}
 return c}
/* =============================== the wiring =============================== */
const oldTick=RG.tick,oldEquip=RG.equip,oldDraw=RG.draw,oldCheer=F.cheer,G=new Map();let acc=0;
const key=(x,y)=>(x+4096)*8192+y+4096;
const free=c=>!c||c.soft||(c.name==='bowshot'||c.name==='xshoot')&&!c.my2&&c.t>c.Ti+.22;
function startable(m){return!m.dead&&!m.side&&!m.duel&&free(m.clip)}
function scan(men,T){G.clear();const sh=[];for(const m of men){if(m.dead)continue;const k=key(Math.floor(m.x/6),Math.floor(m.y/6));let a=G.get(k);if(!a)G.set(k,a=[]);a.push(m);if(m.shoots)sh.push(m)}if(!sh.length)return;
 for(const m of sh){const s=ms(m),cx=Math.floor(m.x/6),cy=Math.floor(m.y/6),c=s.cand;c.length=0;let nd=99;for(let i=-1;i<2;i++)for(let j=-1;j<2;j++){const a=G.get(key(cx+i,cy+j));if(a)for(const e of a){if(e.t===m.t)continue;const d=F.gap(m,e);if(d<6.5){c.push(e);if(d<nd)nd=d}}}
  s.pnd=s.nd;s.nd=nd;if(nd<4.4&&s.pnd>=4.4&&T>s.sc){s.stp=T+1.2;s.stf=R()<[.95,.5,.15][rank(m)]}if(s.stp>T&&s.stf&&nd<4.4&&startable(m)){s.stp=0;s.sc=T+3;startle(m,rank(m)<2)}}
 for(const a of F.arrows){const rem=a.T-a.t;if(rem<.1||rem>.55)continue;const tg=a.m;if(tg){if(tg.shoots&&tg.t!==a.team)scare(tg,T)}else{const to=a.to,cx=Math.floor(to[0]/6),cy=Math.floor(to[1]/6);for(let i=-1;i<2;i++)for(let j=-1;j<2;j++){const g=G.get(key(cx+i,cy+j));if(g)for(const m of g)if(m.shoots&&m.t!==a.team&&Math.hypot(m.x-to[0],m.y-to[1])<1.8)scare(m,T)}}}}
function scare(m,T){const s=ms(m);if(T<s.dk||!startable(m))return;s.dk=T+1.4;if(R()<[.85,.5,.2][rank(m)])duck(m)}
function tick(dt,men,S){const T=F.T;if((acc+=dt)>=.12){acc=0;scan(men,T)}
 for(const m of men){if(!m.shoots||m.dead||m.routed||F.orders?.player(m))continue;const s=ms(m),c=m.clip;if(m.side||m.duel)continue;
  if(s.cand.length&&T>s.mc&&free(c)){let e=null,nd=9;for(const q of s.cand)if(!q.dead){const d=F.gap(m,q);if(d<nd){nd=d;e=q}}if(e&&nd<2.45){s.mc=T+3.5;if(R()<.8)melee(m,e)}}
  else if(!c&&!s.cand.length&&T-s.busyT>s.iw){s.iw=rr(2.5,6.5);wait(m)}}
 oldTick(dt,men,S);
 for(const m of men){if(!m.shoots)continue;const s=ms(m),c=m.clip;if(m.dead)continue;
  if(s.ov&&!F.W[m.w])m.w=m.st?'w_falch':'w_knife';/* the engine looks his weapon up before the clip draws it */
  if(!!m.side!==s.side){s.side=!!m.side;if(!m.clip)kclip(m,!m.side)}
  if(c){if(!c.soft)s.busyT=F.T;if(!c.chk&&!c.my2&&c.t<.1){const n=decorate(m,c);if(n!==c)n.chk=1}}}
 if(falling.length)expire(T)}
RG.tick=tick;
RG.equip=(m,k)=>{const r=oldEquip(m,k),base=m.tool;m.myShoot=null;ms(m);
 m.tool=(m,P,dt)=>{const c=m.clip,s=m.myShoot;
  if(c&&c.slip&&c.name==='xload'){const w=c.slip,t=c.t;let tt=t;if(t>w.a){const L=w.b-w.a+w.add;tt=t>=w.a+L?t-w.add:w.a+wu((t-w.a)/L)*(w.b-w.a);if(t<w.a+L&&!c.sl&&(t-w.a)/L>.38){c.sl=1;m.vib=1;F.jolt(m,{0:-1.4,4:-1.2,5:.8})}}c.t=tt;base(m,P,dt);c.t=t}else base(m,P,dt);
  if(falling.length)fallStep(dt,F.T,m);if(s&&s.ov&&m.clip!==s.ov){s.ov=null;canon(m)}
  if(!c)return;if(c.flinch)flinch(m,P,c);if(typeof c.my==='function')c.my(m,P,c,dt);if(c.kst)c.kst(m,c)};return r};
RG.draw=m=>{const was=m.myShoot&&m.myShoot.side;oldDraw(m);if(was&&!m.side){m.myShoot.side=false;if(!m.clip)kclip(m,true)}};
F.cheer=m=>{if(m.shoots&&!m.dead&&!m.side&&!m.clip&&m.myShoot){cheer(m);return}oldCheer(m)};
return{wait,duck,startle,cheer,melee,kclip,decorate,WAIT:WN}})();
