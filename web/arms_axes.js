/* arms_axes.js: round 9, lane 3. The axe and the poleaxe fight, and hurt, in their own ways.
   AXE (w_axe, one hand + shield): short and heavy. Stands low and square with the axe cocked behind the shoulder, presses in close, slow wind-up.
     Signature: ax_hook (the beard catches the shield rim and drags it aside: event 'hook'; the shield man is open for ~1.5 s, for everybody),
     ax_hew (the overhead hew that follows the hook, deep chop, can split shields/take limbs and heads), ax_hack (low, under the shield, at the thigh/knee).
     Rhythm: hew . hook . hew (hook sets up the hew, the hew sets up the next hook). Damage: chop, deep and bleeding, splits shields ('split'), armour turns it.
   POLEAXE (w_pole, two hands): keeps a step further off, long point guard. Chooses the head by the foe's armour:
     hammer (pl_hammer: crush, dents, rattles: 'daze', 'helm', 'hammer') against plate and mail, axe blade (pl_blade: chop) against cloth,
     top spike (pl_spike: thrust, puncture, high pierce: 'spike') into the gaps, hook (pl_hook, 'trip') at the leg, gaff (pl_gaff, 'gaff') at the neck,
     butt spike (pl_butt) when the foe is inside the head. In the crush the wide sweep takes several men ('cleave').
   Everything here does nothing when Arms.on is 0. Events: hook split hew trip gaff daze helm hammer spike cleave. */
(()=>{
const F=Fight,PLUG=F.PLUG,A=F.A,Arms=self.Arms;if(!Arms)return;
const AXE='w_axe',POL='w_pole',P=Arms.P,ONE=F.ONE;
const add=(n,o)=>{A[n]={n,...o}};
const mine=m=>m&&(m.w===AXE||m.w===POL);
const foeOf=m=>{const d=m.duel;if(d)return d.a===m?d.b:d.a;const t=m.bd&&m.bd.tg;return t&&!t.dead?t:null};

/* ---------------------------------------------------------------- how they hurt: the profiles */
Object.assign(P[AXE],{k:'cut',e:1.05,v:'chop',vt:'puncture',sv:1.5,hd:1,big:1,turn:1.35,pierce:.12,bl:1.5,shd:1.3,stun:1.2,push:1.15,tw:1.15,tr:1.12,
 like:{ax_hew:1,ax_hook:1,ax_hack:1,over:1.1,right:.9,neck:.6,low:.35,rise:.3,spin:.2,slide:.3,leap:.6,moulinet:.15,stamp:.2,zwerch:.6,haymaker:1,reap:.5,mbeat:.5,'*':.7}});
Object.assign(P[POL],{k:'cut',e:.9,v:'chop',vt:'puncture',sv:1.2,hd:1,big:1,turn:1.1,pierce:.5,bl:1.3,stun:1.2,push:1.2,tw:1.0,tr:1.06,shd:1.3,
 like:{pl_hammer:1,pl_blade:1,pl_spike:1,pl_hook:1,pl_gaff:1,pl_butt:1,cleave:.4,sweep:.5,hook:0,thrust:.2,butt:0,whirl:.45,ochs:.2,pommel:.25,leap:.4,c_twoback:.8,c_upcut:.8,mhalf:.2,'*':.6}});

/* ---------------------------------------------------------------- moves */
/* axe */
add('ax_hew',{k:['axe'],wpn:[AXE],say:'hews down with his whole weight',wind:{hr:[.30,-.20,1.95],wd:[.10,-.95,.30],lean:-.30,twist:-.45,hip:[0,-.10,1.0]},hit:{lean:.52,twist:.30,hip:[0,.16,.76]},end:{hr:[-.06,.50,.80],wd:[-.40,.75,-.55],lean:.56,twist:.60,hip:[0,.14,.70]},cd:[-.08,.95,.25],ed:[0,.2,-1],h:'head',s:0,w:2.8,heavy:1,tw:1.3,dmg:1.3,v:'chop',sv:1.6,bl:1.5,hd:1,shd:1.2,pierce:.1});
add('ax_hook',{k:['axe'],wpn:[AXE],say:'hooks the shield rim with the beard and drags it aside',wind:{hr:[.52,.04,1.38],wd:[.42,.82,.30],lean:.06,twist:-.55,hip:[0,-.04,.84]},hit:{lean:.24,twist:.10,hip:[0,.12,.80]},end:{hr:[-.04,.10,1.18],wd:[-.62,.70,-.10],lean:.30,twist:.50,hip:[0,.06,.80]},cd:[.28,.94,-.04],ed:[1,0,0],h:'body',s:.6,w:2.6,dmg:.5,shd:.4,v:'chop',stun:1.4,push:.6});
add('ax_hack',{k:['axe'],wpn:[AXE],say:'hacks low under the shield',wind:{hr:[.64,-.12,1.10],wd:[.76,-.50,.38],lean:.22,twist:-.70,hip:[0,-.02,.76]},hit:{lean:.52,twist:.15,hip:[0,.12,.64]},end:{hr:[-.34,.40,.64],wd:[-.90,.38,-.12],lean:.50,twist:.76,hip:[0,.08,.66]},cd:[.14,.93,-.32],ed:[-1,0,-.1],h:'legs',s:1,w:1.2,dmg:1.15,v:'chop',sv:1.5,bl:1.6,pierce:-.1});
/* poleaxe */
add('pl_hammer',{k:['two'],wpn:[POL],say:'brings the hammer down',wind:{hr:[.20,-.14,1.92],wd:[.04,-.92,.38],lean:-.22,twist:-.30,hip:[0,-.06,.98]},hit:{lean:.46,twist:.14,hip:[0,.14,.78]},end:{hr:[.06,.52,.72],wd:[-.06,.80,-.60],lean:.54,twist:.24,hip:[0,.14,.70]},cd:[0,.93,.34],ed:[0,.2,-1],h:'head',s:0,w:2.2,heavy:1,tw:1.2,dmg:1.15,kk:'crush',v:'bruise',sv:0,hd:0,bl:.35,stun:2.4,push:1.5,pierce:.2});
add('pl_blade',{k:['two'],wpn:[POL],say:'chops with the axe blade',wind:{hr:[.50,-.16,1.70],wd:[.70,-.55,.45],lean:-.04,twist:-.90,hip:[0,-.04,.92]},hit:{lean:.30,twist:.20,hip:[0,.10,.82]},end:{hr:[-.34,.30,.95],wd:[-.88,.40,-.25],lean:.34,twist:.90,hip:[0,.08,.84]},cd:[.14,.96,.12],ed:[-1,0,0],h:'body',s:1,w:2.2,heavy:1,tw:1.1,dmg:1.25,kk:'cut',v:'chop',sv:1.5,bl:1.5,hd:1,pierce:-.3});
add('pl_spike',{k:['two'],wpn:[POL],say:'drives the spike in through the gap',wind:{hr:[.34,-.30,1.24],wd:[-.05,1,.04],lean:.02,twist:-.80,hip:[0,-.10,.88]},hit:{lean:.32,twist:.46,hip:[0,.20,.80]},end:{hr:[.12,.56,1.24],wd:[-.04,1,0],lean:.32,twist:.46,hip:[0,.20,.80]},cd:[-.05,1,.01],ed:[0,0,0],h:'body',s:0,w:2,tip:1,fast:.85,far:.25,dmg:1.15,v:'puncture',bl:1.3,sv:0,hd:0,pierce:.35});
add('pl_hook',{k:['two'],wpn:[POL],say:'hooks the leg with the beak',wind:{hr:[.44,-.06,1.10],wd:[.66,-.56,.46],lean:.20,twist:-.80,hip:[0,-.02,.80]},hit:{lean:.46,twist:.10,hip:[0,.10,.70]},end:{hr:[-.20,.12,.86],wd:[-.60,.76,-.22],lean:.10,twist:.70,hip:[0,-.12,.80]},cd:[.16,.92,-.34],ed:[-1,-.3,0],h:'legs',s:1,w:1.3,dmg:.55,trip:.7,v:'chop',sv:.3,bl:.8});
add('pl_gaff',{k:['two'],wpn:[POL],say:'hooks the neck and hauls him down',wind:{hr:[.46,-.10,1.62],wd:[.55,-.50,.66],lean:.02,twist:-.70,hip:[0,-.04,.90]},hit:{lean:.28,twist:.16,hip:[0,.10,.84]},end:{hr:[.14,.04,1.30],wd:[-.30,.50,.80],lean:-.06,twist:.30,hip:[0,-.06,.88]},cd:[.12,.93,.34],ed:[-1,0,.3],h:'head',s:1,w:.8,dmg:.5,trip:.5,v:'chop',sv:.2,hd:0,bl:.9,stun:1.4});
add('pl_butt',{k:['two'],wpn:[POL],say:'spins the haft and drives in the butt spike',wind:{hr:[.34,.06,1.30],wd:[-.10,.30,.95],lean:0,twist:-.50,hip:[0,-.06,.90]},hit:{lean:.22,twist:.66,hip:[0,.14,.86]},end:{hr:[.10,.40,1.30],wd:[.10,-.92,.36],lean:.22,twist:.70,hip:[0,.12,.86]},cd:[.10,-.92,.36],ed:[0,0,1],h:'body',s:0,w:.8,butt:.42,dmg:.6,push:1.3,stag:.5,kk:'stab',v:'puncture',bl:1.2,pierce:.3});
/* with Arms.on=0 these moves are not allowed to anybody (fight.js choices and clash.js okMove read q.wpn) */
for(const n of['ax_hew','ax_hook','ax_hack','pl_hammer','pl_blade','pl_spike','pl_hook','pl_gaff','pl_butt']){const l=A[n].wpn;Object.defineProperty(A[n],'wpn',{get:()=>Arms.on?l:[],enumerable:true})}
/* the duel vocabulary (clash.js V): [name, line, comes from, ends on] */
{const V=self.Clash&&Clash.V;if(V){V.axe.push(['ax_hew','H','u','l'],['ax_hook','M','r','c'],['ax_hack','L','r','l']);
 V.two.push(['pl_hammer','H','u','c'],['pl_blade','M','r','l'],['pl_spike','T','r','c'],['pl_hook','L','r','l'],['pl_gaff','H','r','l'],['pl_butt','M','c','c'])}}

/* ---------------------------------------------------------------- what he feels like doing: weights by foe, distance and rhythm */
const armOf=f=>f?(f.st|0)+((f.look&&f.look.helm&&f.look.helm!=='none')?.0:0):0;
const nFoes=m=>{let n=0;const r=(F.W[m.w]?F.W[m.w].reach:1.9)*(m.k||1)+.45;for(const e of F.men)if(e!==m&&e.t!==m.t&&!e.dead&&!e.see&&Math.abs(e.x-m.x)<r&&Math.abs(e.y-m.y)<r&&Math.hypot(e.x-m.x,e.y-m.y)<r)n++;return n};
function axW(m,n,f){const T=F.T,sh=f&&F.shieldy(f),st=armOf(f),hk=f&&f.hooked>T,last=m.last;
 if(n==='ax_hook'){if(!sh||hk)return 0;return 1.5*(st>=1?1.3:1)*(last==='ax_hew'||last==='ax_hack'?1.8:1)}
 if(n==='ax_hew'){let w=1;if(hk)w=m.hkGo?16:4;if(st===2)w*=.6;if(sh)w*=1.15;if(last==='ax_hook')w*=3;return w}
 if(n==='ax_hack'){return (st>=1?1.5:1)*(sh?1.6:1)*(last==='ax_hook'?.3:1)}
 if(last==='ax_hook'&&hk)return .15;return 1}
function polW(m,n,f){const st=armOf(f),last=m.last,D=f?Math.hypot(m.x-f.x,m.y-f.y)/(m.k||1):1.6;
 if(n==='pl_hammer'){let w=[.9,2.0,3.4][st];if(last==='pl_spike')w*=1.7;if(last==='pl_hook'||last==='pl_gaff')w*=2.2;return w}
 if(n==='pl_blade'){let w=[2.8,1.1,.22][st];if(last==='pl_spike')w*=1.4;return w}
 if(n==='pl_spike'){let w=[1.0,1.7,2.2][st];if(D>1.5)w*=1.6;if(last==='pl_hammer')w*=1.6;if(D<.9)w*=.3;return w}
 if(n==='pl_hook'){return(f&&F.shieldy(f)?1.6:1)*(D>1.1?1:.5)*(f&&f.clip&&f.clip.down?0:1)}
 if(n==='pl_gaff'){return(st>=1?1.2:.8)*(f&&f.clip&&f.clip.down?0:1)*(last==='pl_hook'?.3:1)}
 if(n==='pl_butt'){return D<1.0?4:D<1.3?1:.1}
 if(n==='sweep'||n==='whirl'){return nFoes(m)>=2?3.2:1}
 return 1}
const L0=Arms.like;
Arms.like=(m,n)=>{const v=L0(m,n);if(!Arms.on||!m||!(m.w===AXE||m.w===POL))return v;const f=foeOf(m);return v*(m.w===AXE?axW(m,n,f):polW(m,n,f))};

/* ---------------------------------------------------------------- stance: the guard, the feet, the spacing */
{const og=PLUG.guard;
 const AXEG=[{hr:[.50,-.14,1.40],wd:[.45,-.62,.64],lean:.17,twist:-.42,hip:[0,-.02,.83]},{hr:[.44,.04,1.02],wd:[.30,.72,-.52],lean:.20,twist:-.36,hip:[0,-.02,.82]}],
 POLG=[{hr:[.20,.28,1.18],wd:[-.06,.92,.36],lean:.12,twist:-.18,hip:[0,-.02,.88]},{hr:[.34,.04,1.50],wd:[.16,-.46,.88],lean:.08,twist:-.34,hip:[0,0,.90]},{hr:[.28,.22,.92],wd:[.10,.86,-.45],lean:.16,twist:-.22,hip:[0,0,.84]}];
 PLUG.guard=(m,g)=>{const r=og?og(m,g):g;if(!Arms.on||!m||!m.fight||!(m.w===AXE||m.w===POL))return r;
  const L=m.w===AXE?AXEG:POLG,p=L[((m.g|0)+(m.w===AXE&&m.last==='ax_hew'?1:0))%L.length];return F.over(r,p)}}
{const oi=PLUG.ideal,STX={[AXE]:[[-.25,.20],[.27,-.15]],[POL]:[[-.15,.36],[.19,-.40]]};
 PLUG.ideal=(m,i)=>{if(!Arms.on||!m||!m.fight||m.stance||!(m.w===AXE||m.w===POL))return oi?oi(m,i):undefined;
  const s=STX[m.w][i],k=m.k,a=m.h-Math.PI/2,c=Math.cos(a),n=Math.sin(a);return[m.x+(c*s[0]-n*s[1])*k+m.vx*.17,m.y+(n*s[0]+c*s[1])*k+m.vy*.17]}}
/* spacing and tempo: the axe presses in, the poleaxe keeps its distance. plain duels move the two men; clash duels shift the wanted gap a little (the scripts wait for +-.14) */
const delta=d=>{let x=0;for(const m of[d.a,d.b]){if(m.w===POL)x+=.22;else if(m.w===AXE)x-=.24}return x};
{const od=PLUG.duel;PLUG.duel=(d,dt,D)=>{if(Arms.on&&!d.cho&&(mine(d.a)||mine(d.b))){const x=delta(d);if(x){const A_=Math.atan2(d.b.y-d.a.y,d.b.x-d.a.x),c=Math.cos(A_)*x/2,s=Math.sin(A_)*x/2,{a,b}=d;if(!(a.clip&&!a.clip.soft&&!a.clip.guarding)){a.tx-=c;a.ty-=s}if(!(b.clip&&!b.clip.soft&&!b.clip.guarding)){b.tx+=c;b.ty+=s}}
   d.tempo=(d.a.w===AXE||d.b.w===AXE?.9:1)*(d.a.w===POL||d.b.w===POL?.95:1)}return od?od(d,dt,D):false}}
{const o0=PLUG.duel0;PLUG.duel0=(d,dt)=>{const r=o0?o0(d,dt):false;if(r&&Arms.on&&d.myClash&&d.cho&&(mine(d.a)||mine(d.b))){const S=d.myClash,x=Math.max(-.12,Math.min(.12,delta(d)*.5));if(S.wantT&&!S._ax){S._ax=1;S.wantT+=x}}
  if(d.myClash&&d.myClash._ax&&F.T%1<dt)d.myClash._ax=0;return r}}

/* ---------------------------------------------------------------- what the blows do besides wounding */
const watch=[],hkList=[];
const hasDaze=()=>typeof Arms.daze==='function';
function daze(d,a,t){if(!d||d.dead)return;if(hasDaze())Arms.daze(d,t);else{d.awe=Math.max(d.awe||0,F.T+t);Arms.ev('daze',{m:d,t})}}
function hook(a,d){d.hooked=F.T+1.5;a.hkGo=F.T+.45;a.hkFoe=d;if(hkList.indexOf(a)<0)hkList.push(a);Arms.ev('hook',{m:d,a});
 if(!d.dead&&(!d.clip||d.clip.soft||d.clip.guarding||d.clip.name==='block'))F.play(d,'hooked',[[.12,{hl:[-.58,.22,.74],sn:[-.72,.34,-.58],lean:.22,twist:.50,hip:[0,.04,.82],hp:.08},1],[1.0,{hl:[-.52,.24,.78],sn:[-.70,.36,-.55],lean:.18,twist:.44,hip:[0,.02,.84]},0],[1.5,{},0]],{soft:1,mine:1,rate:30})}
const ol=PLUG.land;
PLUG.land=(a,d,q,how,du)=>{if(ol)ol(a,d,q,how,du);if(!Arms.on||!a||!d||!q||!q.n||!mine(a))return;const n=q.n,dir=Math.atan2(d.y-a.y,d.x-a.x);
 if(n==='ax_hook'){if(F.shieldy(d)&&(how==='shield'||how==='hit'))hook(a,d)}
 else if(n==='ax_hew'&&how==='hit')Arms.ev('hew',{m:d,a});
 else if(n==='pl_hook'||n==='pl_gaff'){const p=(n==='pl_hook'?.72:.55)*(d.q&&d.q.steady?.6:1);const hit=how==='hit',tr=hit&&F.R()<p;q.trip=tr?9:0;if(tr){Arms.ev('trip',{m:d,a});if(n==='pl_gaff')Arms.ev('gaff',{m:d,a})}}
 else if(n==='pl_hammer'&&how==='hit'){Arms.ev('hammer',{m:d,a});if(d.st>=1||d.look&&d.look.helm&&d.look.helm!=='none')daze(d,a,q.h==='head'?1.6:.9);else daze(d,a,.6);
  if(q.h==='head'&&d.look&&d.look.helm&&d.look.helm!=='none'&&F.gore!==0&&F.R()<(d.st>=1?.32:.2)){if(F.wreck&&F.wreck.knock)F.wreck.knock(d,dir);Arms.ev('helm',{m:d,a})}
  if(Arms.knock&&d.st>=1)Arms.knock(d,a,dir,.5)}
 else if(n==='pl_spike'&&how==='hit'&&d.st>=1)Arms.ev('spike',{m:d,a});
 else if((n==='sweep'||n==='whirl')&&a.w===POL&&how!=='dodge'){let ms=[];const r=(F.W[a.w].reach)*a.k+.45;for(const e of F.men)if(e!==d&&e.t!==a.t&&!e.dead&&!e.see&&Math.hypot(e.x-a.x,e.y-a.y)<r)ms.push(e);if(ms.length)Arms.ev('cleave',{a,ms})}};
/* a shield that goes to pieces under an axe */
const oc=PLUG.clash;
PLUG.clash=(a,d,q,how,C,dir,push)=>{if(oc)oc(a,d,q,how,C,dir,push);if(Arms.on&&a&&d&&how==='shield'&&a.w===AXE&&F.shieldy(d)&&watch.length<40)watch.push({d,a,t:F.T+.8})};
/* an opened shield: everybody gets in; the hooker chops straight in */
{const od=PLUG.def;PLUG.def=(d,a,q,o)=>(od?od(d,a,q,o):0)+(Arms.on&&d.hooked>F.T?(a.w===AXE?.5:.28):0)}
{const ob=PLUG.brain;PLUG.brain=(S,x,y,q,o,p)=>{const r=ob?ob(S,x,y,q,o,p):undefined;if(r)return r;if(Arms.on&&y.hooked>F.T&&F.R()<(x.w===AXE?.8:.4))return'hit'}}
{const ot=PLUG.tick;PLUG.tick=(dt,men,T)=>{if(ot)ot(dt,men,T);if(!Arms.on)return;
  for(let i=watch.length-1;i>=0;i--){const w=watch[i];if(!F.shieldy(w.d)&&w.d.hadSh){Arms.ev('split',{m:w.d,a:w.a});watch.splice(i,1)}else if(T>w.t||w.d.dead)watch.splice(i,1)}
  for(let i=hkList.length-1;i>=0;i--){const a=hkList[i],d=a.hkFoe;if(!a.hkGo||a.dead||!d||d.dead){a.hkGo=0;hkList.splice(i,1);continue}
   if(T>=a.hkGo){a.hkGo=0;hkList.splice(i,1);const du=a.duel;if(du&&!du.cho&&!du.q&&d.hooked>T&&!(a.clip&&!a.clip.soft)){du.q=[a,d,{name:'ax_hew',quick:1,how:F.R()<.85?'hit':undefined}]}}}}}
})();
