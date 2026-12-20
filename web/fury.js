/* fury.js - the feel of a fight where men get hurt for real (lane 5 of the battle-damage round).
   1. Finishers: a free man (in no duel, not busy) near a maimed or dying enemy may walk up and finish him: a downward stab, an overhead chop,
      a stamp, or a kick then a stab. About 42% of maimed men are marked "to be finished" when they go down (own random numbers). The
      finisher never leaves his own duel. The kill goes through Fight.hurt with the finisher as attacker, so kills and gifts still count.
   2. Others react: when a man loses a limb or his head (hooks.sever), men of his side within 3 m flinch back and hesitate .6-1.2 s
      (a weak clip; recruits always, veterans sometimes, legends rarely). Sometimes the man who did it roars.
   3. Time and camera (only when the page has a camera V, never in the sims): hitstop scaled by blow weight, a short slow motion and
      a shake for a cut or a head coming off on screen near the view centre (slow motion at most once every 6 s), no camera move.
   4. Words: short brutal captions through Fight.note, one per man, rate-limited.
   Wraps hooks.sever / hooks.maimed, PLUG.wound, PLUG.tick, Fight.reset. Touches no WebGL and no document. */
(()=>{
const F=Fight,H=F.hooks,PLUG=F.PLUG,B=Body,{clamp,W,kindOf}=F,hyp=Math.hypot,at2=Math.atan2,cos=Math.cos,sin=Math.sin;
const CFG=F.FURY={stat:{fin:0,react:0,roar:0},on:true,fin:.5,finRange:6.5,react:3.0,slowGap:6,capGap:2.4,hold:true};
/* own random numbers: the fight's stream is never touched */
let sd=1234567;const R=()=>{sd^=sd<<13;sd^=sd>>>17;sd^=sd<<5;return((sd>>>0)%100000)/100000},rr=(a,b)=>a+(b-a)*R(),one=a=>a[R()*a.length|0];
let MA=[],lastSlow=-99,lastCap=-99,lastHold=-99;
const busy=m=>m.clip&&!m.clip.soft;
const cam=()=>{const V=F.view;return V&&V.ppm&&V.w>10?V:null};/* lead: Fight.view is the page's camera (main.js, camp_battle.js) */
function onScreen(x,y,f){const V=cam();if(!V)return false;const C=cos(V.yaw),S=sin(V.yaw),dx=x-V.x,dy=y-V.y,sx=dx*C-dy*S,sy=(dx*S+dy*C)*sin(V.pitch);return Math.abs(sx)<V.w/V.ppm*.5*f&&Math.abs(sy)<V.h/V.ppm*.5*f}
const nm=m=>m&&m.name||'He';
function caption(m,txt){if(!m||m.fy&&m.fy.cap||F.T-lastCap<CFG.capGap)return;if(m.row!==undefined&&m.row<0)return;(m.fy||(m.fy={})).cap=1;lastCap=F.T;F.note(txt)}
const st=m=>m.fy||(m.fy={});
/* ---------------- hitstop scaled by blow weight ---------------- */
const owd=PLUG.wound;PLUG.wound=(a,d,q,C,dir,dmg)=>{if(owd)owd(a,d,q,C,dir,dmg);
  if(!CFG.on||!CFG.hold||!cam()||!q||q.tap||!d||!C)return;const k=W[a.w]&&W[a.w].kind,w=(dmg||0)*(q.heavy?1.35:1)*(k==='axe'||k==='two'?1.2:1);if(w<.55)return;
  if(F.mode==='duel'){F.hit(clamp(.012+.034*w,.02,.085));return}
  if(F.T-lastHold<.35||!onScreen(d.x,d.y,.8))return;lastHold=F.T;F.hit(clamp(.01+.03*w,.02,.07))};
/* ---------------- others react ---------------- */
const RECOIL=(s)=>[[.10,{lean:-.34,hip:[0,-.12,.86],hl:[-.52,.24,1.28],hr:[.52,.22,1.30],hp:-.22,hy:.5*s,twist:.3*s},1],[.34,{lean:-.22,hip:[0,-.10,.86],hl:[-.48,.28,1.22],hr:[.50,.24,1.22],hp:-.12,hy:.35*s,twist:.2*s},0]];
function flinchAt(v,j,a){const near=F.men;for(const m of near){if(m===v||m.dead||m.see||m.t!==v.t||m.maim||busy(m)||m.gift&&m.awake)continue;const d=hyp(m.x-v.x,m.y-v.y);if(d>CFG.react)continue;
    const p=m.st===0?1:m.st===1?.45:.12;if(R()>p)continue;const T=rr(.6,1.2),s=R()<.5?1:-1,k=RECOIL(s);k.push([T*.7,{lean:-.12,hip:[0,-.06,.88],hp:-.05},0],[T,{},0]);
    const away=at2(m.y-v.y,m.x-v.x);CFG.stat.react++;F.play(m,'recoil',k,{weak:1,soft:0});F.shove(m,away,.35+.25*(1-d/CFG.react))}
  if(a&&!a.dead&&!a.see&&!busy(a)&&a.t!==v.t&&R()<.45){const hi=R()<.5;F.play(a,'roar',[[.20,{lean:-.18,hp:-.34,hr:[.36,.16,1.88],wd:[.1,.1,1],hl:[-.5,.2,1.3],hip:[0,-.04,.88]},1],[.62,{lean:-.14,hp:-.30,hr:[.36,.16,1.84],wd:[.1,.1,1],hl:[-.5,.2,1.3]},0],[.95,{},0]].map(x=>hi?x:[x[0],{...x[1],hr:[.4,.2,1.5],wd:[.3,.2,1]},x[2]]),{soft:1})}}
const SEVER={3:'arm off at the shoulder',5:'arm off at the shoulder',4:'arm off at the elbow',6:'arm off at the elbow',7:'leg off at the hip',10:'leg off at the hip',8:'leg off at the knee',11:'leg off at the knee',2:'head off'};
const oS=H.sever;H.sever=(m,j,dir,a,q,C)=>{if(oS)oS(m,j,dir,a,q,C);if(!CFG.on)return;
  const head=j===2,heavy=q&&q.heavy||a&&W[a.w]&&(W[a.w].kind==='two'||W[a.w].kind==='axe');
  if(cam()){F.hit(head?.24:heavy?.20:.16);const sc=onScreen(m.x,m.y,.45);if(sc&&F.T-lastSlow>CFG.slowGap){lastSlow=F.T;F.slowmo(head?.45:.35,head?.22:.25)}}
  F.shake(head?1.2:.9);flinchAt(m,j,a);
  const w=SEVER[j];if(w)caption(m,a?`${nm(a)} takes ${nm(m)}'s ${w}.`:`${nm(m)} loses his ${w.replace(' off','')}.`)};
/* ---------------- maimed: marked for finishing ---------------- */
const oM=H.maimed;H.maimed=m=>{if(oM)oM(m);if(!CFG.on||!m)return;const s=st(m);s.fin=R()<CFG.fin;s.t0=F.T;s.by=null;if(MA.indexOf(m)<0)MA.push(m);
  const k=m.maim&&m.maim.k,a=m.maim&&m.maim.a;if(a&&F.T-lastCap>CFG.capGap*1.6){if(k==='gut')caption(m,`${nm(a)} opens ${nm(m)} up.`);else if(k==='leg')caption(m,`${nm(a)} cripples ${nm(m)}.`)}};
/* ---------------- finishers ---------------- */
const KINDS=m=>{const k=kindOf(m);return k==='spear'?['stab','stab','kickstab']:k==='axe'?['chop','chop','stamp','kickstab']:k==='two'?['chop','stab','stamp']:k==='dual'?['stab','stab','stamp']:['stab','stab','chop','kickstab','stamp']};
const FINCAP={stab:['drives it down through him','puts the point through him','finishes him on the ground'],chop:['chops him down where he lies','splits him open','finishes it with one blow'],stamp:['stamps the life out of him','stamps him into the dirt'],kickstab:['kicks him over and finishes him','boots him and stabs him through']};
function target(v){/* the body to hit, in the world */const p=B.world(v,1,0,0,0);return[p[0],p[1],clamp(p[2],.16,.9)]}
function plan(m,v,type){/* where to stand and the clip keys for one blow on v */
  const w=W[m.w]||{L:.8,r:.55},k=m.k||1,C=target(v),Cz=C[2]/k;
  if(type==='stamp')return{C,ly:.78,type,keys:[[.24,{lean:-.12,hip:[0,-.06,.92],hp:.1},1],[.46,{lean:-.22,hip:[0,.05,.92],hp:.3},2],[.70,{lean:-.08,hip:[0,0,.92]},0],[1.0,{},0]],o:{Ti:.46,kick:.2,face:null}};
  const chop=type==='chop',Rt=chop?clamp(w.r*.95,.45,1.0):clamp(w.L*.80,.5,1.05),Hx=.28,Hy=.40,Hz=Math.min(1.5,Cz+Rt*(chop?.85:.62)),dz=Hz-Cz,ly=Hy+Math.sqrt(Math.max(.01,Rt*Rt-Hx*Hx-dz*dz));
  const d=[-Hx,ly-Hy,-dz],n=hyp(...d),dn=[d[0]/n,d[1]/n,d[2]/n];
  const wind=chop?{hr:[.34,.04,1.86],wd:[.05,-.12,1],lean:-.20,hip:[0,-.05,.90],hp:-.10,hl:[-.36,.12,1.5]}:{hr:[.30,.10,1.36],wd:[0,.15,.55],lean:-.14,hip:[0,-.04,.88],hp:.06,hl:[-.40,.18,1.2]};
  const hit={hr:[Hx,Hy,Hz],wd:dn,lean:.40,hip:[0,.08,.78],hp:.28,twist:-.10,hl:[-.34,.26,.98]};
  return{C,ly,type,r:n,d:dn,keys:[[.36,wind,1],[.50,hit,2],[.66,{...hit,lean:.34},0],[1.12,{},0]],o:{Ti:.50}}}
function strike(m,v,type){const p=plan(m,v,type),c=F.play(m,'fin_'+type,p.keys,{...p.o,face:m.hh,swing:0});
  if(p.d)c.con={k:'weapon',C:p.C,d:p.d,r:p.r,hold:.14};c.fin=v;c.finDone=0;return c}
function release(m){if(m.fy){m.fy.fv=null;m.fy.ph=0}}
function pick(v){let best=null,bd=CFG.finRange;for(const m of F.men){if(m.dead||m.see||m.t===v.t||m.maim||(m.duel&&m.duel.a!==v&&m.duel.b!==v)||busy(m)||!m.fight||m.gift&&m.awake)continue;if(m.fy&&m.fy.fv)continue;if(m.clip&&m.clip.weak)continue;const d=hyp(m.x-v.x,m.y-v.y);if(d<bd){bd=d;best=m}}return best}
function ending(v){const f=v.fy;for(let i=F.men.length;i--;){const m=F.men[i];if(m.fy&&m.fy.fv===v)release(m)}}
function finish(m,v,type){/* the blow lands */
  CFG.stat.fin++;
  if(v.dead)return;const dir=at2(v.y-m.y,v.x-m.x),C=target(v);F.hurt(v,'body',v.hp+5,dir,m,{n:'finish',s:0,h:'body',finish:1},C);
  if(v.dead&&Math.abs(v.fall||0)>.5){/* he is already flat: stay flat, do not rise into a death clip */const fl=v.fall,sl=v.slide||0,P={...F.LIE,fall:fl,slide:sl};F.play(v,'finished',[[.22,{...P,hy:rr(-.5,.5)},2],[.7,{...P,hl:[-.3,.3,1.1]},0],[90,P,0]],{down:1})}
  if(cam()){F.hit(.09);F.shake(.35)}
  caption(m,`${nm(m)} ${one(FINCAP[type]||FINCAP.stab)}.`)}
PLUG.tick=(old=>(dt,men,T)=>{if(old)old(dt,men,T);if(!CFG.on||!MA.length)return;
  for(let i=MA.length;i--;){const v=MA[i];if(v.dead||!v.maim){MA.splice(i,1);ending(v);continue}const s=st(v);
    if(!s.fin||T-s.t0<.9&&F.T-s.t0<.9)continue;
    /* find or keep a finisher */
    let f=s.who;if(f&&(f.dead||f.see||f.maim||f.fy&&f.fy.fv!==v)){s.who=f=null}
    if(!f){s.nx=(s.nx||0)-dt;if(s.nx>0)continue;s.nx=.3;f=pick(v);if(!f)continue;s.who=f;const y=st(f);y.fv=v;y.ph=0;y.type=F.FURY.force||one(KINDS(f));y.t0=T;y.cd=0;s.nx=0}
    const y=st(f);
    if(f.duel){if(f.duel.a===v||f.duel.b===v)F.unpair(f.duel);else{release(f);s.who=null;s.fin=R()<.5;continue}}
    if(T-y.t0>9){release(f);s.who=null;s.fin=false;continue}
    const c=f.clip;
    if(y.ph===0){/* walk to the spot */
      if(c&&!c.soft&&!c.weak)continue;if(c&&c.weak)continue;
      const p=plan(f,v,y.type),k=f.k||1,dx=p.C[0]-f.x,dy=p.C[1]-f.y,d=hyp(dx,dy)||1;let ux=dx/d,uy=dy/d;
      if(Math.abs(v.fall||0)>.5){/* flat on the ground: stand at his side, not on his legs */const px=-sin(v.h),py=cos(v.h),sg=(f.x-p.C[0])*px+(f.y-p.C[1])*py>=0?1:-1;ux=-px*sg;uy=-py*sg}
      const tx=p.C[0]-ux*p.ly*k,ty=p.C[1]-uy*p.ly*k;
      f.tx=tx;f.ty=ty;f.run=d>3?3.2:2.0;f.hh=at2(p.C[1]-f.y,p.C[0]-f.x);f.fight=true;
      if(hyp(tx-f.x,ty-f.y)<.14&&hyp(f.vx,f.vy)<.9&&Math.abs(F.ang(f.hh-f.h))<.5){f.tx=f.x;f.ty=f.y;f.run=0;y.ph=1;const cl=strike(f,v,y.type==='kickstab'?'stamp':y.type);cl.kickFirst=y.type==='kickstab';if(y.type==='kickstab')cl.kick=.34}}
    else if(y.ph===1){
      if(!c||!c.fin||c.fin!==v){release(f);s.who=null;continue}
      f.hh=at2(v.y-f.y,v.x-f.x);
      if(!c.finDone&&c.t>=c.Ti){c.finDone=1;const nextStab=c.kickFirst;if(nextStab){y.ph=2;y.t1=T;/* the kick lands; now the stab */F.hit&&cam()&&F.hit(.05)}else{finish(f,v,y.type);y.ph=3}}}
    else if(y.ph===2){
      if(T-y.t1>.45&&(!f.clip||f.clip.t>f.clip.Ti+.2)){const cl=strike(f,v,'stab');y.ph=4;y.type='stab';cl.stabAfter=1}}
    else if(y.ph===4){
      const cl=f.clip;if(!cl||cl.fin!==v){release(f);s.who=null;continue}if(!cl.finDone&&cl.t>=cl.Ti){cl.finDone=1;finish(f,v,'kickstab');y.ph=3}}
  }
})(PLUG.tick);
const oR=F.reset;F.reset=(...a)=>{MA=[];lastSlow=lastCap=lastHold=-99;sd=1234567;return oR&&oR(...a)};
})();
