/* arms.js: round 9, "each weapon has its own way of fighting, and its own way of hurting".
   Lead's core. One profile per weapon (Arms.P) and the plumbing that makes the engine read it:
   - Move choice: Arms.like(m,name) multiplies a move's weight in fight.js choices() (through PLUG.like) and in clash.js choose().
     A move may name the only weapons that may use it: A[name].wpn=['w_axe'] (checked in fight.js choices() and clash.js okMove()).
     Per-weapon clash moves: push [name,line,from,to] into Clash.V[kind] and give A[name] a wpn list.
   - Timing: profile tw (wind-up) and tr (recovery) multiply PLUG.time's answer.
   - Armour: Arms.arm(a,d,q) replaces fight.js's flat [1,.74,.60][d.st]. Profile pierce (plus the move's pierce) sets how much armour
     still counts: 0 = all of it, 1 = none, below 0 = it counts extra.
   - Damage: Arms.blow(a,q) replaces wounds.js blowOf(). It gives the engine kind k (cut, stab, crush) and also v, how the wound
     looks: slash, chop, puncture, tear, bruise, smash. Every wound gets w.v. Every blow that lands leaves d.lb (the last blow).
   - Shields: Arms.shd(a,q,p) scales wreck.js hard() by the profile's shd.
   - Events: Arms.ev(name,info) counts into Arms.stat and calls every listener in Arms.hear.
   - Arms.force=['w_axe','w_mace'] is a test hook: roll() hands out these weapons in turn. Arms.on=0 turns all of this off.
   Loaded after clash.js, before fx.js. The weapon lanes load later, change P and add moves. */
(()=>{
const F=Fight,PLUG=F.PLUG;
const P={
 /* k: what a swing does (cut or crush; points always stab). e: edge, for severing. v: the look of a swing's wound; vt: of a point's.
    sv: severing x; hd: may take a head; big: counts as a big blow; turn: how easily armour turns the edge (x); bl: bleeding x;
    stun, push: how hard it rattles and shoves; shd: shield damage x; pierce: see above; tw, tr: wind-up and recovery x;
    like: move weights x ('*' for moves not named). */
 w_sword:{k:'cut',e:.5,v:'slash',vt:'puncture',pierce:.1,like:{}},
 w_long:{k:'cut',e:.6,v:'slash',vt:'puncture',pierce:.15,like:{}},
 w_falch:{k:'cut',e:.65,v:'chop',vt:'puncture',pierce:.1,bl:1.15,like:{}},
 w_axe:{k:'cut',e:1,v:'chop',vt:'puncture',pierce:.3,big:1,hd:1,bl:1.2,shd:1,like:{}},
 w_mace:{k:'crush',e:0,v:'bruise',pierce:.65,stun:1.5,push:1.2,like:{}},
 w_club:{k:'crush',e:0,v:'tear',pierce:-.3,bl:1,stun:1.1,like:{}},
 w_spear:{k:'crush',e:0,v:'bruise',vt:'puncture',pierce:.3,bl:1.3,like:{}},
 w_great:{k:'cut',e:.9,v:'chop',vt:'puncture',pierce:.2,big:1,hd:1,bl:1.2,push:1.2,like:{}},
 w_pole:{k:'cut',e:.85,v:'chop',vt:'puncture',pierce:.5,big:1,hd:1,stun:1.2,push:1.2,like:{}},
 w_maul:{k:'crush',e:0,v:'smash',pierce:.8,stun:2,push:2,like:{}},
 o_knife:{k:'cut',e:.08,v:'slash',vt:'puncture',pierce:.2,bl:1.2,like:{}},
 o_falch:{k:'cut',e:.4,v:'chop',vt:'puncture',pierce:.05,like:{}}};
const Arms=self.Arms={on:1,P,force:null,fi:0,err:null,stat:{},hear:[],
 /* weapon events: the weapon lanes call Arms.ev('knock',{m,a,...}); sound, blood and others listen with Arms.hear.push((name,info)=>...) */
 ev(n,o){Arms.stat[n]=(Arms.stat[n]||0)+1;for(const f of Arms.hear)try{f(n,o||{})}catch(e){Arms.err=e}},
 of:m=>m&&P[m.w]||null,
 like(m,n){if(!Arms.on||!m)return 1;const p=P[m.w];if(!p||!p.like)return 1;const v=p.like[n];return v??p.like['*']??1},
 arm(a,d,q){const intact=[1,.74,.60][d.st|0],base=intact+(1-intact)*(d.armorWear||0)/12;if(!Arms.on||!a)return base;const p=P[q&&q.off?a.sh:a.w]||{};
   const x=Math.max(-.6,Math.min(1,(p.pierce||0)+(q&&q.pierce||0)));return x>=0?base+(1-base)*x:base*(1+.5*x)},
 blow(a,q){if(!Arms.on||!a||!q)return null;
   if(q.kick||q.body||q.shield||q.butt)return{k:'crush',w:'',e:0,v:q.v||'bruise',sv:0,hd:0,big:0,turn:1,bl:.3,stun:q.stun??1,push:q.push??1};
   const w=q.off?a.sh:a.w,p=P[w];if(!p)return null;const k=q.kk||(q.tip?'stab':p.k||'crush');
   const v=q.v||(k==='stab'?p.vt||'puncture':p.v||(k==='cut'?'slash':'bruise'));
   return{k,w,e:k==='cut'?(q.e??p.e??.5):0,v,sv:(q.sv??1)*(p.sv??1),hd:q.hd??p.hd??0,big:q.big??p.big??0,turn:(q.turn??1)*(p.turn??1),
     bl:(q.bl??1)*(p.bl??1),stun:(q.stun??1)*(p.stun??1),push:(q.push??1)*(p.push??1)}},
 shd(a,q,p0){if(!Arms.on||!a)return p0;const p=P[a.w];return p0*(p&&p.shd||1)*(q&&q.shd||1)}};
/* move weights, both paths: fight.js choices() reads PLUG.like; clash.js choose() calls Arms.like itself */
{const o=PLUG.like;PLUG.like=(a,q,d)=>(o?o(a,q,d):1)*(q&&q.n?Arms.like(a,q.n):1)}
/* timing */
PLUG.use('time','arms',10,o=>(a,d,q,op)=>{const v=o?o(a,d,q,op):{w:1,r:1,big:1,p:0};if(!Arms.on)return v;const p=P[a.w];if(!p||!(p.tw||p.tr))return v;
  return{...v,w:v.w*(p.tw||1),r:v.r*(p.tr||1)}});
})();
