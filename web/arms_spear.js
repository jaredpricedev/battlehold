/* arms_spear.js: round 9, the spear. The most common weapon in the field, so a spearman must fight like one.
   Stance: both hands on the haft (overhand with a shield, two-handed without), the point held at the foe's face.
   Footwork: stands at the point, steps back when a man gets inside it, and uses the shaft when he cannot.
   Rhythm: jab, jab, then lunge (m.spn counts the jabs; the weights and the duel timer follow it).
   Crush: a spearman standing behind a friend who is fighting stabs over his shoulder (second rank).
   Damage: deep punctures that bleed (profile bl), a hard thrust pins a man or drives him back, the shaft bruises.
   Events (Arms.ev): combo {a} (a lunge after two jabs), thrust {a,kind:'jab'|'lunge'|'two'|'over'}, haft {a}, backstep {a}, over {a,m} (second rank stabs),
     pin {m,a}, knock {m,a,dir,force}, down {m,a}, deep {m,a,j} (a deep puncture to the body), spearcut {a}.
   Everything here does nothing when Arms.on is 0. */
(()=>{
if(typeof Arms==='undefined'||typeof Fight==='undefined')return;
const F=Fight,PLUG=F.PLUG,A=F.A,R=F.R,rr=F.rr,gap=F.gap,clamp=F.clamp,P=Arms.P;
const on=()=>Arms.on&&1,X=self.SPX||(typeof process!=='undefined'&&process.env.SPX?JSON.parse(process.env.SPX):{});
const sp=m=>m&&m.w==='w_spear'&&!m.dead;
const foeOf=m=>{const d=m.duel;return d?d.a===m?d.b:d.a:null};
/* ---------- profile ---------- */
Object.assign(P.w_spear,{k:'crush',e:0,v:'bruise',vt:'puncture',pierce:.30,bl:2.0,push:1.0,stun:.8,shd:.5,tw:.96,tr:.94,
 like:{thrust:.8,shigh:.9,slow:.7,lunge:.35,drop:.6,passata:.35,twirl:.5,butt:.8,c_spearcut:.9,under:.9,'*':1}});
/* ---------- moves ---------- */
const add=(n,o)=>{A[n]={...o,n,wpn:['w_spear'],k:['spear']}};/* n last: the moves are spread from shared ones, which carry their own n */
const T=A.thrust,L=A.lunge,D=A.drop,B=A.butt;
/* the jab: short, quick, from the wrist and the front hand; it keeps the foe honest */
add('sp_jab',{...T,say:'jabs the point at his face',wind:{hr:[.32,-.04,1.34],wd:[-.06,1,.06],lean:.04,twist:-.30,hip:[0,-.04,.92]},hit:{lean:.12,twist:.20,hip:[0,.08,.90]},
 end:{hr:[.14,.46,1.30],wd:[-.04,1,.04],lean:.12,twist:.20,hip:[0,.08,.90]},cd:[-.04,1,.04],h:'body',s:0,w:3.4,fast:.78,tw:.8,dmg:.72,stag:0});
/* the lunge: a long step, the whole body behind the point; it drives a man back or pins him */
add('sp_lunge',{...L,say:'drives the point home in a long lunge',w:.7,fast:1.1,tw:1.25,dmg:1.8,push:2.2,far:.6,big:1});
/* overhand over the shield rim (a spearman with a shield holds the spear high, point down at the face) */
add('sp_over',{...D,sh:1,say:'stabs down over the rim of his shield',
 wind:{hr:[.34,-.20,1.80],wd:[-.06,.80,.55],hl:[-.30,.30,1.12],sn:[-.2,.96,.15],lean:-.12,twist:-.40,hip:[0,-.06,.96]},
 hit:{lean:.30,twist:.34,hip:[0,.14,.84],hl:[-.30,.36,1.12],sn:[-.2,.96,.15]},
 end:{hr:[.14,.52,1.62],wd:[-.04,.98,-.14],hl:[-.30,.36,1.12],sn:[-.2,.96,.15],lean:.30,twist:.34,hip:[0,.14,.84]},cd:[-.04,.98,-.14],
 h:'body',w:2.2,dmg:1.3,tw:1.02,tip:1,hi:1});
/* two hands without a shield: the rear hand drives, the front hand steers; heavier than a one-handed thrust */
add('sp_two',{...T,say:'rams the point in with both hands',wind:{hr:[.34,-.30,1.16],wd:[-.06,1,.04],hl:[-.12,.28,1.14],lean:-.04,twist:-.50,hip:[0,-.12,.86]},
 hit:{lean:.40,twist:.52,hip:[0,.24,.74],hl:[-.10,.50,1.16]},end:{hr:[.12,.56,1.20],wd:[-.03,1,0],hl:[-.08,.76,1.20],lean:.44,twist:.52,hip:[0,.24,.74]},cd:[-.04,1,0],
 h:'body',w:2.4,fast:1.05,dmg:1.5,push:1.5,far:.25});
/* the shaft: a man who is inside the point gets the butt in the jaw (stun, push) */
add('sp_haft',{...B,say:'cracks the butt of the haft into him',dmg:.6,stun:1.8,stag:.7,push:1.9,w:1.4,tw:.85,fast:.85});
Clash.V.spear.push(['sp_jab','T','r','c'],['sp_lunge','T','r','c'],['sp_over','H','u','c'],['sp_two','T','r','c'],['sp_haft','M','c','c']);
if(F.frames&&F.frames.rebuild)F.frames.rebuild();
Arms.spx=X;const JAB=new Set(['sp_jab','thrust','shigh','slow','sp_two','sp_over','under']),LUNGE=new Set(['sp_lunge','lunge']),HAFT=new Set(['sp_haft','butt']);
/* recruits know only the plain blows (ranks.js PLAIN); a spearman's drill is plain too: jab, two-handed thrust, overhand over the shield, the butt */
{const o=PLUG.can,OK=new Set(['sp_jab','sp_two','sp_over','sp_haft']);PLUG.can=(a,q,d)=>{const r=o?o(a,q,d):true;if(r||!on()||!q||a.w!=='w_spear'||a.gift)return r;return a.st===0&&OK.has(q.n)}}
/* ---------- how much he wants a move now: rhythm, range, shield ---------- */
{const o=Arms.like;Arms.like=(m,n)=>{const v=o(m,n);if(!on())return n.startsWith('sp_')&&m&&m.w==='w_spear'?0:v;if(!sp(m))return v;
 const sh=F.shieldy(m);if(n==='sp_over'&&!sh||n==='sp_two'&&sh)return 0;
 const fo=foeOf(m),Dd=fo?gap(m,fo)/(m.k||1):2.3,c=m.spn|0;let f=1;
 if(JAB.has(n))f*=c>=2?.12:1;
 if(LUNGE.has(n))f*=c>=2?9:c===1?1.3:.3;
 if(Dd<1.55){if(JAB.has(n)||LUNGE.has(n))f*=LUNGE.has(n)?.12:.4;if(HAFT.has(n))f*=2.6;if(n==='c_spearcut')f*=1.3}
 else if(Dd>2.1){if(LUNGE.has(n))f*=1.5;if(HAFT.has(n))f*=.1}
 if(Dd>1.75&&HAFT.has(n))f=0
 return v*f}}
/* ---------- how it hurts ---------- */
const HARD={sp_lunge:{bl:1.5,push:2.2,pierce:.25},sp_two:{bl:1.25,push:1.6,pierce:.15},sp_jab:{bl:.8,push:.5,pierce:-.12},sp_over:{bl:1.2,push:1,pierce:.1},lunge:{bl:1.3,push:1.6,pierce:.15}};
{const o=Arms.blow;Arms.blow=(a,q)=>{const r=o(a,q);if(!r||!on()||!q||a.w!=='w_spear'||q.off)return r;
  const h=HARD[q.n];if(h){r.bl*=h.bl;r.push*=h.push}
  if(q.n==='c_spearcut'){r.k='cut';r.v='slash';r.e=.04;r.sv=0;r.hd=0;r.bl*=.7}
  else if(q.n==='twirl'||q.n==='sp_haft'||q.n==='butt'){r.k='crush';r.v='bruise';r.e=0;r.stun*=q.n==='sp_haft'?1.6:1.1}
  return r}}
{const o=Arms.arm;Arms.arm=(a,d,q)=>{const h=on()&&a&&a.w==='w_spear'&&q&&!q.off?HARD[q.n]:null;if(h)q={...q,pierce:(q.pierce||0)+h.pierce};return o(a,d,q)}}
/* a blow that lands: a hard thrust pins a man or drives him back. Done a frame later (after hurt() has played his reaction). */
{const o=PLUG.wound;PLUG.wound=(a,d,q,C,dir,dmg)=>{if(o)o(a,d,q,C,dir,dmg);
  if(!on()||!sp(a)||!d||d.dead||!q||q.off)return;const lb=d.lb;if(!lb||lb.T!==F.T||lb.a!==a)return;
  const n=q.n;if(n==='sp_lunge'||n==='lunge'||n==='sp_two'){ const hard=lb.dmg>(n==='sp_lunge'?.6:n==='lunge'?.8:1.0)&&lb.k==='stab';
    if(hard&&!lb.lethal){const ar=lb.ar||0,dir2=Math.atan2(d.y-a.y,d.x-a.x);
      if(ar<1.6&&R()<(n==='sp_lunge'?.6:n==='lunge'?.4:.3)&&!d.sq)d.sq={k:'pin',a,dir:dir2,T:F.T};
      else if(R()<.7&&!d.sq)d.sq={k:'knock',a,dir:dir2,T:F.T,force:n==='sp_lunge'?1.5:n==='lunge'?1.2:1}}
    if(lb.j!==undefined&&lb.j<=2+1&&lb.dmg>1.1&&lb.k==='stab')Arms.ev('deep',{m:d,a,j:lb.j})}
  else if(n==='c_spearcut')Arms.ev('spearcut',{a});
  else if(n==='sp_haft'||n==='butt'){Arms.ev('haft',{a,m:d});if(lb.dmg>.5&&R()<.4&&!d.sq)d.sq={k:'knock',a,dir:Math.atan2(d.y-a.y,d.x-a.x),T:F.T,force:.8}}}}
function applySq(m){const s=m.sq;m.sq=null;if(!s||m.dead||s.T!==F.T&&F.T-s.T>.3)return;const a=s.a;
  if(s.k==='pin'){if(m.clip&&(m.clip.down||m.clip.dead))return;
    const p={lean:.40,hp:.32,hip:[0,.02,.82],hl:[-.06,.34,1.04],hr:[.16,.34,1.0],wd:[.3,.5,-.8],twist:.1};
    F.play(m,'pinned',[[.10,p,1],[.62,{...p,lean:.34},0],[.95,{},0]],{weak:1});m.sq=null;Arms.ev('pin',{m,a})}
  else{const f=s.force||1;
    if(Arms.knock)Arms.knock(m,a,s.dir,f);
    else if(f>=1.4&&R()<.35){F.down(m,s.dir);Arms.ev('down',{m,a})}
    else{F.stagger(m,s.dir,.55+.35*f)}
    Arms.ev('knock',{m,a,dir:s.dir,force:f})}}
/* ---------- rhythm and tempo: jab, jab, lunge; the duel timer follows ---------- */
{const o=PLUG.keys;PLUG.keys=(a,d,q,keys,info)=>{const r=o?o(a,d,q,keys,info):undefined;
  if(!on()||!sp(a)||!q||!q.n)return r;const n=q.n,du=a.duel;if(a.sbT||a.sbE>F.T){a.sbT=0;a.tx=a.x;a.ty=a.y;a.vx*=.2;a.vy*=.2}/*a retreat step must not carry on through the blow*/
  if(JAB.has(n)){a.spn=(a.spn|0)+1;if(du&&(a.spn|0)<=2)du.t=Math.min(du.t,.22+.12*(a.spn|0));
    Arms.ev('thrust',{a,kind:n==='sp_jab'?'jab':n==='sp_two'?'two':n==='sp_over'?'over':'jab'})}
  else if(LUNGE.has(n)){if((a.spn|0)>=2)Arms.ev('combo',{a});a.spn=0;if(du)du.t=Math.max(du.t,.9)*1.2;Arms.ev('thrust',{a,kind:'lunge'})}
  else if(HAFT.has(n)){a.spn=0;Arms.ev('haft',{a})}
  else a.spn=Math.max(0,(a.spn|0)-1);
  return r}}
/* ---------- stance: overhand with a shield, two-handed without; a second-rank man keeps his point level over his friend ---------- */
const GC=new WeakMap();
{const o=PLUG.guard;PLUG.guard=(m,g)=>{const g2=o?o(m,g):g;if(X.ng||!on()||!sp(m)||!m.fight||m.clip&&m.clip.soft)return g2;
  const sh=F.shieldy(m),r2=(m.sp2||0)>F.T;if(sh&&X.nsh||!sh&&X.nns)return g2;const key=(sh?1:0)+(r2?2:0);let c=GC.get(g2);if(!c)GC.set(g2,c={});
  return c[key]||(c[key]=F.over(g2,r2?(sh?{hr:[.34,.08,1.62],wd:[-.06,.98,-.04]}:{hr:[.30,.14,1.34],wd:[-.04,.99,.08],hl:[-.10,.42,1.30]})
    :sh?{hr:[.34,.02,1.60],wd:[-.08,.97,-.16],hip:[0,-.02,.93]}
       :{hr:[.30,.10,1.12],wd:[-.04,.99,.10],hl:[-.10,.44,1.16],hip:[0,-.02,.92],twist:-.18}))}}
/* ---------- spacing: keeps the foe at the point; steps back when a man is inside it ---------- */
function backoff(d,dt){if(X.nb||d.q||!d.cho&&d.t<.45)return;for(const m of[d.a,d.b]){if(!sp(m))continue;const e=m===d.a?d.b:d.a;if(!e||e.dead||F.busy(m)||m.lk||m.clip&&m.clip.weak)continue;
  const Dd=gap(m,e);if(F.reachOf(e)>F.reachOf(m)-.3){m.sbT=0;continue}
  const T=F.T;if(m.sbH>T)continue;
  if(Dd<1.5*(m.k||1)){if(!m.sbT)m.sbT=T;if(T-m.sbT>1.2){m.sbH=T+2.2;m.sbT=0;continue}
    const ux=(m.x-e.x)/(Dd||1),uy=(m.y-e.y)/(Dd||1);m.tx=m.x+ux*1.1;m.ty=m.y+uy*1.1;
    if(!(m.sbE>T)){m.sbE=T+1.6;Arms.ev('backstep',{a:m})}}
  else m.sbT=0}}
{const o=PLUG.duel0;PLUG.duel0=(d,dt)=>{const r=o?o(d,dt):false;if(r&&on())backoff(d,dt);return r}}
{const o=PLUG.duel;PLUG.duel=(d,dt,D)=>{if(on())backoff(d,dt);return o?o(d,dt,D):false}}
/* ---------- in the crush: the second rank stabs over the first ---------- */
let fr=0;
{const o=PLUG.tick;PLUG.tick=(dt,men,T)=>{if(o)o(dt,men,T);if(!on()||X.nt)return;
  for(const m of men)if(m.sq)applySq(m);
  /* spearmen in the second rank: every few frames, a quarter of the men */
  fr=(fr+1)&3;const duels=F.duels;if(!duels.length)return;
  for(let i=fr;i<men.length;i+=4){const m=men[i];if(m.w!=='w_spear'||m.dead||m.duel||m.shoots||m.see||!m.fight)continue;
    if((m.s2T||0)>T)continue;m.s2T=T+.3+rr(0,.25);
    let bf=null,be=null,bg=9;
    for(const d of duels){for(const[f,e]of[[d.a,d.b],[d.b,d.a]]){if(f.t!==m.t||f===m||f.dead||e.dead)continue;const g=gap(m,f);if(g<bg&&g>.7&&g<2.9&&gap(m,e)>g){bg=g;bf=f;be=e}}}
    if(!bf){if((m.sp2||0)>0)m.sp2=0;continue}
    m.sp2=T+.8;
    if(m.clip&&!m.clip.soft||(m.s2A||0)>T||F.busy(m)||m.clip&&m.clip.weak)continue;
    const g2=gap(m,be);if(g2>F.reachOf(m)+.45||g2<.9)continue;
    if(be.clip&&(be.clip.down||be.clip.dead))continue;
    m.s2A=T+rr(1.0,2.2);const nm=F.shieldy(m)?'sp_over':R()<.6?'sp_jab':'sp_two';
    if(F.attack(m,be,{name:nm})!==undefined)Arms.ev('over',{a:m,m:be})}}}
})();
