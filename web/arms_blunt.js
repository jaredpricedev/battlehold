/* arms_blunt.js: round 9, lane 2 (blunt). The mace, the maul and the nailed club each fight and hurt their own way,
   and the shared impact helpers the other weapon lanes call if present:
   - Arms.knock(m,a,dir,force): a shove that grows into a knockdown. Returns the tier: 0 rocked (shove and jolt), 1 driven back
     (react.js's stumbling heavy clip), 2 knocked down (falls on his back along dir, lies, gets up), 3 flung (off his feet, lands
     1-2 m away, lies longer). force 1 = a solid blow; it is divided by his build, rank, steadiness, guard and breath.
   - Arms.breakBone(m,j,a,o): j 5/6 weapon arm (hangs; drops the weapon if o.drop and he is out of the fight), 3/4 shield arm
     (hangs, the shield falls), 7-9/10-12 a leg (goes down, limps after; o.drop: can't stand), 0/1 ribs (winded), 2 skull (long daze).
   - Arms.daze(m,t,a): rattled for t seconds: head lolls, body sways, guard sags, stumbling steps, slower and worse guard.
   Mace: close, short hammer blows that come again and again on the same spot, beats the guard aside. Armour barely helps.
     Bruises, broken bones, dazed men, dented helmets, little blood.
   Maul: slow and huge. Overhead smash, wide swing. Knocks men off their feet, shatters shields, crushes through any armour.
     A miss buries the head in the ground and leaves him open. In the crush the swing clears space. A man he floors gets the maul again.
   Nailed club: wild, fast, sloppy peasant swings in bursts. Nails rake and tear (bleeding), catch in cloth; skid off mail and plate.
   Events (Arms.ev): knock, down, bone, daze, helm, beat (guard beaten aside), shatter (shield smashed to pieces), snag (nails catch),
     pound (maul brought down on a fallen man), quake (a missed maul hits the ground).
   Everything does nothing when Arms.on is 0. Own random numbers. No document, Paint or WebGL. */
(()=>{
if(typeof Fight==='undefined'||typeof Arms==='undefined')return;
const F=Fight,PLUG=F.PLUG,A=F.A,W=F.W,B=Body,H=F.hooks,{clamp,mix,sm,ang,shieldy,kindOf,play,shove,jolt}=F;
const{HX,HY,HZ,LEAN,ROLL,TWIST,HYAW,HPIT,HL,HR,WD,SN}=B,FALL=25;
const PI=Math.PI,hyp=Math.hypot,cos=Math.cos,sin=Math.sin,at2=Math.atan2;
let sd=424243;const r=()=>(sd=(sd*16807)%2147483647)/2147483647,rr=(a,b)=>a+(b-a)*r(),one=a=>a[r()*a.length|0];
const MINE={w_mace:'mace',w_maul:'maul',w_club:'club'},MV={},on=()=>!!Arms.on;
const ST=Arms.blunt={err:0,last:null};const safe=f=>(...x)=>{try{return f(...x)}catch(e){ST.err++;ST.last=e;Arms.err=e}};
const ev=(n,o)=>Arms.ev(n,o),busy=F.busy,green=m=>m.st===0&&!m.gift,master=m=>m.st===2||!!m.awake;
const wq=m=>self.Wounds&&Wounds.wq?Wounds.wq(m):(m.wq||(m.wq={arm:0,sh:0,leg:0,dz:0}));
const say=s=>{if(s)F.note(s)},nm=m=>m&&m.name||'He';
/* ================================================================ profiles */
const P=Arms.P;
Object.assign(P.w_mace,{k:'crush',e:0,v:'bruise',pierce:.82,bl:.35,stun:1.7,push:1.3,shd:1.15,tw:.82,tr:.85,
  like:{mc_hammer:1,mc_beat:1,mc_crack:1,over:.45,right:.5,neck:.15,low:.3,rise:.2,spin:.08,slide:.08,leap:.3,zwerch:.15,moulinet:.1,stamp:.1,reap:.25,haymaker:.25,shdrop:.6,rollin:.6,bash:1.3,rim:1.2,'*':.6}});
Object.assign(P.w_maul,{k:'crush',e:0,v:'smash',vt:'bruise',pierce:.92,bl:2.4,stun:2.4,push:2.3,shd:1.6,big:1,tw:1.22,tr:1.45,
  like:{ml_smash:1,ml_swing:1,ml_upper:1,cleave:.4,sweep:.45,whirl:.35,butt:1.6,pommel:0,thrust:0,ochs:0,mhalf:0,hook:0,g_poke:0,g_still_point:0,leap:.3,c_vault:.5,c_upcut:.25,c_twoback:.45,'*':.7}});
Object.assign(P.w_club,{k:'crush',e:0,v:'tear',pierce:-.4,bl:4.2,stun:1,push:1,shd:.85,tw:.8,tr:1.15,
  like:{cb_wild:1,cb_flail:1,cb_rake:1,haymaker:1.5,g_wild:1.5,over:.45,right:.45,neck:.1,low:.3,rise:.3,spin:0,c_spincut:0,c_vault:0,mbeat:.3,slide:.12,leap:.3,zwerch:.08,moulinet:.04,stamp:.08,reap:.5,tackle:1.4,headbutt:1.3,kick:1.2,'*':.7}});
/* ================================================================ moves (akw: whose, ak: which, akSl: defender's edge against it) */
const add=(n,o)=>{A[n]={n,...o};MV[n]=1};
add('mc_hammer',{k:['axe'],wpn:['w_mace'],akw:'mace',ak:'hammer',say:'hammers down at his head',
 wind:{hr:[.28,.04,1.66],wd:[.06,-.94,.34],lean:.04,twist:-.36,hip:[0,-.03,.90]},hit:{lean:.32,twist:.20,hip:[0,.13,.83]},
 end:{hr:[.08,.44,1.02],wd:[-.26,.74,-.62],lean:.36,twist:.36,hip:[0,.12,.82]},cd:[-.06,.95,.26],ed:[0,.2,-1],h:'head',s:0,w:4,dmg:1,fast:.84,akSl:-.05});
add('mc_crack',{k:['axe'],wpn:['w_mace'],akw:'mace',ak:'crack',say:'cracks it down on his shoulder',
 wind:{hr:[.46,-.02,1.70],wd:[.40,-.70,.59],lean:0,twist:-.50,hip:[0,-.03,.91]},hit:{lean:.28,twist:.20,hip:[0,.12,.85]},
 end:{hr:[-.10,.40,.96],wd:[-.60,.55,-.58],lean:.32,twist:.45,hip:[0,.12,.83]},cd:[.12,.95,.28],ed:[-.5,0,-.85],h:'body',s:.5,w:2,dmg:.9,fast:.9,akSl:-.02});
add('mc_beat',{k:['axe'],wpn:['w_mace'],akw:'mace',ak:'beat',say:'smashes at his guard',
 wind:{hr:[.56,-.06,1.52],wd:[.70,-.44,.56],lean:.04,twist:-.62,hip:[0,-.04,.90]},hit:{lean:.24,twist:.20,hip:[0,.11,.86]},
 end:{hr:[-.22,.34,1.12],wd:[-.90,.36,-.10],lean:.22,twist:.60,hip:[0,.10,.86]},cd:[.16,.98,.06],ed:[-1,0,0],h:'body',s:1,w:1.6,dmg:.8,push:1.5,akSl:-.08});
add('ml_smash',{k:['two'],wpn:['w_maul'],akw:'maul',ak:'smash',say:'heaves the maul up and brings it crashing down',
 wind:{hr:[.14,-.08,1.66],wd:[.06,-.80,.60],lean:-.30,twist:-.18,hip:[0,-.08,.97],hp:-.12},hit:{lean:.52,twist:.12,hip:[0,.16,.76]},
 end:{hr:[.06,.55,.70],wd:[-.02,.70,-.71],lean:.62,twist:.18,hip:[0,.16,.68]},cd:[0,.93,.34],ed:[0,.2,-1],h:'head',s:0,w:3.2,heavy:1,tw:1.3,dmg:1.15,akSl:.18});
add('ml_swing',{k:['two'],wpn:['w_maul'],akw:'maul',ak:'swing',say:'swings the maul round in a wide arc',
 wind:{hr:[.42,-.20,1.12],wd:[.72,-.58,.38],lean:.10,twist:-1.1,hip:[0,-.06,.84]},hit:{lean:.20,twist:.15,hip:[0,.10,.84]},
 end:{hr:[-.36,.28,1.10],wd:[-.96,.20,.16],lean:.16,twist:1.1,hip:[0,.08,.85]},cd:[.20,.97,.04],ed:[-1,0,0],h:'body',s:1,w:2,heavy:1,wide:1,tw:1.15,dmg:1,akSl:.06});
add('ml_upper',{k:['two'],wpn:['w_maul'],akw:'maul',ak:'upper',say:'rips the maul head up into his ribs',
 wind:{hr:[.48,-.04,.80],wd:[.50,-.30,-.81],lean:.40,twist:-.55,hip:[0,-.02,.66]},hit:{lean:.10,twist:.20,hip:[0,.10,.86]},
 end:{hr:[-.08,.42,1.70],wd:[-.40,.35,.85],lean:-.10,twist:.50,hip:[0,.08,.95]},cd:[.10,.97,.20],ed:[-.5,0,1],h:'body',s:1,w:1.3,dmg:.85,tw:.95,akSl:0});
add('cb_wild',{k:['axe'],wpn:['w_club'],akw:'club',ak:'wild',say:'swings the club wild over his head',
 wind:{hr:[.44,-.22,1.84],wd:[.30,-.66,.69],hl:[-.54,.18,1.32],lean:-.30,roll:.20,twist:-.78,hip:[0,-.10,.94]},hit:{lean:.48,twist:.45,hip:[0,.14,.80]},
 end:{hr:[-.30,.40,.82],wd:[-.70,.50,-.50],hl:[-.50,.10,1.0],lean:.56,twist:.80,hip:[0,.14,.76]},cd:[.10,.94,.32],ed:[-.6,.1,-.8],h:'head',s:.6,w:3,dmg:1.05,fast:.86,akSl:.10});
add('cb_flail',{k:['axe'],wpn:['w_club'],akw:'club',ak:'flail',say:'flails a backhand at him',
 wind:{hr:[-.34,.10,1.56],wd:[-.80,-.48,.36],lean:-.04,roll:-.10,twist:.80,hip:[0,-.02,.90]},hit:{lean:.20,twist:-.20,hip:[0,.10,.86]},
 end:{hr:[.62,.18,1.30],wd:[.90,.12,.40],lean:.16,twist:-.70,hip:[0,.08,.86]},cd:[-.18,.98,.06],ed:[1,0,0],h:'body',s:-1,w:2,dmg:.8,fast:.78,akSl:.04});
add('cb_rake',{k:['axe'],wpn:['w_club'],akw:'club',ak:'rake',say:'rakes the nails down across him',
 wind:{hr:[.32,.02,1.84],wd:[.08,.20,.98],lean:-.12,twist:-.30,hip:[0,-.04,.93]},hit:{lean:.40,twist:.10,hip:[0,.14,.80]},
 end:{hr:[.24,.10,.86],wd:[.20,.40,-.89],lean:.34,twist:.12,hip:[0,.06,.82]},cd:[.02,.90,.42],ed:[0,-.3,-1],h:'body',s:.3,w:1.6,dmg:.9,akSl:.04});
/* recruits know only plain blows: these are plain */
if(typeof Ranks!=='undefined'&&Ranks.PLAIN)for(const n in MV)Ranks.PLAIN.add(n);
/* clash.js lines: [name, line, from, to] */
if(typeof Clash!=='undefined'&&Clash.V){const V=Clash.V;V.axe&&V.axe.push(['mc_hammer','H','u','l'],['mc_crack','M','l','r'],['mc_beat','M','r','l'],['cb_wild','H','r','l'],['cb_flail','M','l','r'],['cb_rake','M','u','c']);
  V.two&&V.two.push(['ml_smash','H','u','c'],['ml_swing','M','r','l'],['ml_upper','M','r','u'])}
/* with Arms off the new blows do not exist; in clash exchanges a man may be focused on a few blows (x.akFocus) */
{const o=PLUG.can;PLUG.can=(a,q,d)=>{if(q&&MV[q.n]&&!Arms.on)return false;return o?o(a,q,d):true}}
{const o=PLUG.brainW;PLUG.brainW=(x,n)=>{const v=o?o(x,n):1;if(MV[n]&&!Arms.on)return 0;if(Arms.on&&x.akFocus&&MINE[x.w]){const f=x.akFocus;return v*(f[n]??f['*']??1)}return v}}
/* ================================================================ guards and stance */
const GD={
 mace:{f:[{hip:[0,0,.86],lean:.17,twist:-.22,hp:.04,hr:[.30,.04,1.48],wd:[.10,-.42,.90],hl:[-.16,.40,1.24],sn:[-.12,.98,.12]},
          {hip:[0,0,.86],lean:.15,twist:-.30,hr:[.36,.14,1.14],wd:[.34,.32,.88],hl:[-.14,.42,1.26],sn:[-.10,.98,.14]}],
       r:{hr:[.40,.10,.92],wd:[.20,.30,-.93],hl:[-.33,.20,1.02],sn:[-.6,.8,.06],lean:.02,twist:.05,hip:[0,0,.955]}},
 maul:{f:[{hip:[0,0,.86],lean:.10,twist:-.30,hr:[.24,.18,1.30],wd:[.10,-.62,.78]},{hip:[0,0,.87],lean:.15,twist:-.16,hr:[.20,.30,1.06],wd:[.16,.62,-.77]}],
       r:{hr:[.26,.12,1.36],wd:[.05,-.55,.83],lean:.03,twist:.04,hip:[0,0,.955]}},
 club:{f:[{hip:[0,0,.84],lean:.24,twist:-.36,roll:.04,hp:.08,hr:[.40,-.04,1.66],wd:[.24,-.40,.88],hl:[-.34,.34,1.20],sn:[-.2,.95,.1]},
          {hip:[0,0,.85],lean:.26,twist:-.20,hr:[.46,.14,1.00],wd:[.50,.50,-.70],hl:[-.36,.36,1.18],sn:[-.2,.95,.1]}],
       r:{hr:[.30,.10,1.40],wd:[.10,-.45,.88],hl:[-.34,.14,1.0],sn:[-.8,.58,.05],lean:.06,twist:.05,hip:[0,0,.955]}}};
const FIST=[-.24,.34,1.30],GC=new WeakMap(),AGG={mace:1.25,club:1.25,maul:.85};
function myGuard(m,g){const k=MINE[m.w],S=GD[k],sh=shieldy(m),i=m.fight?(m.g|0)%S.f.length:-1,rk=m.st===0?'g':m.st===2?'m':'v',key=k+i+(sh?'s':'n')+rk;
  let c=GC.get(g);if(!c)GC.set(g,c={});if(c[key])return c[key];
  const p=JSON.parse(JSON.stringify(i<0?S.r:S.f[i]));
  if(i>=0){if(!sh&&p.hl&&k!=='maul'){p.hl=FIST.slice();delete p.sn}
    if(rk==='g'){p.hip[2]-=.03;p.lean+=.06;p.hp=(p.hp||0)+.06}else if(rk==='m'){p.hip[2]+=.05;p.lean-=.06;p.hp=(p.hp||0)-.03}}
  return c[key]=F.over(g,p)}
{const o=PLUG.guard;PLUG.guard=(m,g)=>{const r0=o?o(m,g):g;if(!Arms.on)return r0;const k=MINE[m.w];if(!k||m.shoots||m.w===''||m.fight&&m.gift)return r0;
  if(m.q&&!m.q.akA){m.q.akA=1;m.q.agg*=AGG[k]}return myGuard(m,g)}}
/* footwork: a maul wants room, a club man spreads his feet, a mace man stands tight */
{const o=PLUG.wideness;PLUG.wideness=m=>{const v=o?o(m):1;if(!Arms.on)return v;const k=MINE[m.w];return k==='maul'?v*1.22:k==='club'?v*1.1:k==='mace'?v*.92:v}}
/* spacing and tempo in engine duels: the mace presses in close, the club comes in, the maul keeps the end of the haft on him.
   Tempo: mace and club exchanges come faster, maul exchanges slower. */
const GAP={mace:1.22,club:1.32,maul:1.92},TEMPO={mace:1.3,club:1.22,maul:.72};
{const o=PLUG.duel;PLUG.duel=(d,dt,D)=>{if(Arms.on&&!d.cho&&!d.lock)space(d,dt);return o?o(d,dt,D):false}}
const space=safe((d,dt)=>{const a=d.a,b=d.b,ka=MINE[a.w],kb=MINE[b.w];if(!ka&&!kb)return;
  const fx=m=>busy(m)&&!m.clip.guarding;
  if(!fx(a)&&!fx(b)){let G=1e9;if(ka)G=Math.min(G,GAP[ka]*a.k);if(kb)G=Math.min(G,GAP[kb]*b.k);if(a.maim||b.maim)return;
    const mx=(a.tx+b.tx)/2,my=(a.ty+b.ty)/2,c=cos(d.ang),s=sin(d.ang),h=G/2;a.tx=mx-c*h;a.ty=my-s*h;b.tx=mx+c*h;b.ty=my+s*h}
  if(!d.q&&!busy(a)&&!busy(b)){const t=(ka?TEMPO[ka]:1)*(kb?TEMPO[kb]:1);if(t!==1)d.t-=dt*(d.tempo||1)*(t-1)}});
/* a defender's edge against blows that telegraph (maul smash, wild club) or the lack of it (mace); an open guard */
{const o=PLUG.def;PLUG.def=(d,a,q,op)=>{let v=o?o(d,a,q,op):0;if(!Arms.on)return v;if(d.akOpen>F.T)v-=.35;if(q&&q.akSl&&a&&MINE[a.w])v+=q.akSl;return v}}
/* clash.js exchanges: a dazed man or one whose guard was beaten aside is easier to hit */
{const o=PLUG.brain;PLUG.brain=(S,x,y,q,op,p)=>{if(Arms.on&&y&&typeof p==='number'){let b=0;if(y.akOpen>F.T)b+=.12;if(y.akd&&y.akd.until>F.T)b+=.06*y.akd.s;if(b)p=clamp(p+b,0,.92)}return o?o(S,x,y,q,op,p):null}}
/* nails bite through cloth; a man with broken ribs hits softer */
{const o=PLUG.dmg;PLUG.dmg=(a,d)=>{let v=o?o(a,d):1;if(!Arms.on)return v;if(a.w==='w_club'&&(d.st|0)===0)v*=1.2;else if(a.w==='w_maul')v*=.7;if(a.akb&&a.akb.rib)v*=.88;return v}}
/* the maul's wide swing is what he reaches for in a crowd */
const crowdN=m=>{const t=1-m.t;if(F.crowd&&F.crowd.count)return F.crowd.count(m.x,m.y,2.7,t);let n=0;for(const e of F.men)if(e.t===t&&!e.dead&&hyp(e.x-m.x,e.y-m.y)<2.7)n++;return n};
{const o=PLUG.like;PLUG.like=(a,q,d)=>{const v=o?o(a,q,d):1;if(!Arms.on||!q||!q.akw||!(v>0))return v;if(q.ak==='swing'&&F.mode!=='duel'&&crowdN(a)>1)return v*3.5;return v}}
/* ================================================================ the helpers */
const KQ=[],DZ=[],LGB=[],CQ=[],GQ=[],FLAT=[];
/* ---- knock ---- */
const LIEP={...F.LIE,fall:1.5,slide:.42};
function downKeys(fl,lie){const s=r()<.5?1:-1,L=LIEP;
  const k0=fl?[[.14,{lean:-.55,hip:[0,-.1,.9],hl:[-.7,.2,1.4],hr:[.7,.2,1.5],fall:.7,air:.55,loose:.8,hp:-.4},1],[.50,{...L,fall:1.6,air:.03},2],[.60,{...L,fall:1.40,air:.09},1],[.72,L,2]]
    :[[.10,{lean:-.45,hip:[0,-.12,.88],hl:[-.66,.1,1.34],hr:[.68,0,1.40],fall:.3,slide:.1,loose:.45,hp:-.4},5],[.44,L,2],[.53,{...L,fall:1.43},1],[.62,L,0]];
  const t0=k0[k0.length-1][0],t1=t0+lie;
  return{t0,t1,keys:[...k0,[t0+lie*.5,{...L,hy:.45*s,hp:-.15,hl:[-.40,.30,1.20]},0],[t1,{...L,hy:-.2*s,hl:[-.30,.36,1.1],hr:[.62,.1,1.3]},0],
    [t1+.45,{fall:.75,slide:.30,hip:[0,-.1,.62],lean:.55,hl:[-.45,-.25,.75],hr:[.3,.3,.9],loose:.7},0],[t1+.85,{hip:[0,.04,.56],lean:.4,fall:.1,hl:[-.34,.34,.56],hr:[.4,.24,.64],loose:.3},0],
    [t1+1.2,{hip:[0,0,.74],lean:.28},0],[t1+1.5,{},0]]}}
function knock(m,a,dir,force){if(!Arms.on||!m||m.dead||m.maim||m.see||!(force>0))return 0;
  if(dir==null||!(Math.abs(dir)<100))dir=a?at2(m.y-a.y,m.x-a.x):m.h+PI;
  const c=m.clip;if(c&&c.dead)return 0;
  const res=Math.sqrt((m.bk||1)*(m.k||1))*[1,1.08,1.22][m.st|0]*(m.q&&m.q.steady?1.3:1)*(m.awake?1.3:1)*(c&&(c.guarding||c.name==='block')?1.15:1)*(m.stam<.35?.85:1)*(m.akb&&(m.akb.ll||m.akb.rl)?.75:1);
  const f=force/res;
  if(c&&c.akDown||m.akK&&m.akK.T===F.T){shove(m,dir,Math.min(.5,.12*f));return 2}
  const tier=f<.55?0:f<1.1?1:f<1.75?2:3;ev('knock',{m,a,dir,force:f,tier});
  if(m.lk){const k=m.lk;k.a.lk=k.b.lk=null}
  if(tier===0){shove(m,dir,.10+.12*f);jolt(m,{0:-1.2*f,3:-1.4*f,5:-.4});return 0}
  if(tier===1){shove(m,dir,.20*f);const rx=m.rx,fr=frame(m,dir);
    if(rx&&rx.T===F.T&&!rx.done){rx.f=Math.max(rx.f,1.25+.3*(f-.55));rx.dir=dir;rx.lx=fr[0];rx.ly=fr[1]}
    else if(!(c&&(c.react||c.down))){m.rx={T:F.T,dir,f:1.3,dmg:0,lx:fr[0],ly:fr[1],loc:'body',s:0,q:null,a,k0:[m.kx||0,m.ky||0],done:0};if(m.clip)m.clip=null;F.stagger(m,dir,.1)}
    return 1}
  /* off his feet: the clip starts at the next step (after the blow has been resolved), a hit that lands now plays no other reaction */
  const fl=tier===3,lie=fl?rr(1.0,1.6):clamp(rr(.7,1.1)*(1+.4*(f-1.1)),.6,1.6);
  m.akK={T:F.T,a,dir,f,fl,lie,c:null,pound:0};KQ.push(m);
  shove(m,dir,fl?clamp(.9+.6*(f-1.75),.9,1.8):.45+.15*(f-1.1));
  if(m.duel&&m.duel.q&&m.duel.q[0]===m)m.duel.q=null;
  ev('down',{m,a,flung:fl});if(F.mode==='duel'||F.mode==='band')say(`${nm(m)} ${fl?'is thrown off his feet':'is knocked off his feet'}!`);
  return tier}
function frame(d,dir){const o=F.toL(d,[d.x,d.y,0]),p=F.toL(d,[d.x+cos(dir),d.y+sin(dir),0]);let lx=p[0]-o[0],ly=p[1]-o[1];const l=hyp(lx,ly)||1;return[lx/l,ly/l]}
function startDown(m){const K=m.akK;if(!K||m.dead||m.maim||K.c)return;const D=downKeys(K.fl,K.lie),c=play(m,K.fl?'ak_flung':'ak_down',D.keys,{weak:1,down:1,react:1,akDown:1,akL0:D.t0-.2,akL1:D.t1});
  c.whirl=clamp(ang(K.dir+PI-m.h),-1.7,1.7);c.wt=.25;m.hh=m.h+c.whirl;K.c=c;if(m.rx)m.rx.done=1;
  GQ.push({T:F.T+(K.fl?.5:.44),f:()=>{if(m.clip===c){F.dust([m.x,m.y,.05],K.fl?12:8);if(K.fl){F.hit(.05);F.shake(.45)}}}});
  KQ2.push(m);if(a_maul(K.a)&&r()<.3)K.pound=1}
const a_maul=a=>a&&a.w==='w_maul'&&!a.dead&&!a.maim;
Arms.knock=(m,a,dir,force=1)=>{try{return knock(m,a,dir,force)}catch(e){ST.err++;ST.last=e;Arms.err=e;return 0}};
/* a man who was floored just now plays no other reaction; a man lying in our clip stays down when he is hit */
{const o=PLUG.tough;PLUG.tough=(d,dmg,a)=>{if(Arms.on&&!d.dead&&(d.akK&&d.akK.T===F.T||d.clip&&d.clip.akDown))return true;return o?o(d,dmg,a):false}}
/* a man killed while he lies flat stays flat */
{const o=PLUG.kill;PLUG.kill=(a,d)=>{if(Arms.on&&d&&(d.clip&&d.clip.akDown&&Math.abs(d.fall||0)>.8))FLAT.push(d);return o?o(a,d):undefined}}
/* ---- daze ---- */
const DAZEK=sh=>[[.15,{hl:sh?[-.30,.30,1.0]:[-.10,.28,1.64],hp:.35,hy:.3,lean:.05,hip:[0,-.04,.86],hr:[.40,.10,1.0],wd:[.3,.5,-.6]},1],
  [.55,{hl:sh?[-.32,.28,.96]:[-.10,.28,1.62],hp:.28,hy:-.45,lean:-.04,roll:.1,hip:[.03,-.04,.85],hr:[.42,.10,.96],wd:[.3,.5,-.7]},0],
  [.95,{hl:sh?[-.32,.28,.96]:[-.10,.28,1.62],hp:.32,hy:.45,roll:-.1,hip:[-.03,-.04,.85],hr:[.42,.10,.96],wd:[.3,.5,-.7]},0],[1.25,{},0]];
function daze(m,t,a){if(!Arms.on||!m||m.dead||m.maim)return 0;t=clamp(+t||1.5,.2,6);const T=F.T,z=wq(m),o=m.akd,was=o&&o.until>T;
  z.dz=Math.max(z.dz||0,T+t);m.akd={t0:was?o.t0:T,until:Math.max(was?o.until:0,T+t),s:clamp(t/2.5,.35,1),nx:T+rr(.35,.6),clip:was?o.clip:T+.32,a};if(!m.akdL){m.akdL=1;DZ.push(m)}
  m.awe=Math.max(m.awe||0,T+t*.3);if(m.po&&m.po.v>0)m.po.v*=.6;ev('daze',{m,t,a});return t}
Arms.daze=(m,t,a)=>{try{return daze(m,t,a)}catch(e){ST.err++;ST.last=e;Arms.err=e;return 0}};
/* ---- broken bones ---- */
function breakBone(m,j,a,o={}){if(!Arms.on||!m||m.dead)return null;j=j|0;
  const part=j===5||j===6||j===14?'wa':j===3||j===4||j===13?'sa':j>=7&&j<=9?'ll':j>=10&&j<=12?'rl':j===2?'skull':'rib',b=m.akb||(m.akb={});if(b[part])return null;b[part]=F.T;
  ev('bone',{m,a,j,part});const z=wq(m),dir=a?at2(m.y-a.y,m.x-a.x):m.h+PI,tell=F.mode==='duel'||F.mode==='band';
  if(part==='wa'){z.arm=Math.max(z.arm||0,1.6);
    if(o.drop&&!m.maim&&F.gore>=1){if(tell)say(`${nm(m)}'s weapon arm breaks. He drops his weapon.`);F.maim(m,'arm',a,{j:j===14?6:j,dur:rr(6,12)})}
    else if(tell)say(`${nm(m)}'s arm breaks. It hangs.`)}
  else if(part==='sa'){z.sh=2;if(shieldy(m)){if(self.Marks&&Marks.dropGear)Marks.dropGear(m,0,1);else m.dropS=1;m.hadSh=1;m.sh=null;if(tell)say(`${nm(m)}'s shield arm snaps. The shield falls.`)}}
  else if(part==='ll'||part==='rl'){z.leg=Math.max(z.leg||0,2);const w=m.wm||(m.wm={leg:0,legS:1,side:0,sideS:0,arm:0,head:0});w.leg=2;w.legS=part==='rl'?1:-1;if(!m.akLg){m.akLg=1;LGB.push(m)}
    if(o.drop&&!m.maim&&F.gore>=1){if(tell)say(`${nm(m)}'s leg breaks under him.`);F.maim(m,'leg',a,{j,dur:rr(6,12)})}else{if(tell)say(`${nm(m)}'s knee goes.`);knock(m,a,dir,2)}}
  else if(part==='rib'){m.stam=Math.max(.1,(m.stam||1)-.35);if(m.po)m.po.v*=.5;z.dz=Math.max(z.dz||0,F.T+.4);if(!m.clip||m.clip.soft)play(m,'ak_wind',WINDED,{weak:1});if(tell)say(`Ribs crack. ${nm(m)} can't get his breath.`)}
  else daze(m,3,a);
  return part}
const WINDED=[[.14,{lean:.60,hp:.40,hip:[0,-.06,.78],hl:[-.06,.24,1.10],hr:[.36,.16,.90],wd:[.3,.5,-.8]},1],[.70,{lean:.52,hp:.32,hip:[0,-.05,.80],hl:[-.06,.24,1.08]},0],[1.1,{},0]];
Arms.breakBone=(m,j,a,o)=>{try{return breakBone(m,j,a,o||{})}catch(e){ST.err++;ST.last=e;Arms.err=e;return null}};
/* ---- the guard beaten aside (mace) ---- */
function beat(d,a,dir){if(d.dead||d.maim||d.clip&&(d.clip.down||d.clip.dead))return;const sh=shieldy(d);d.akOpen=F.T+.75;if(d.po&&self.Poise&&Poise.cap)d.po.v=Math.min(d.po.v,.25*Poise.cap(d));
  play(d,'ak_wide',[[.08,{hr:[.70,-.10,1.36],wd:[.85,-.30,.40],hl:sh?[-.66,.0,1.10]:[-.5,.1,1.2],sn:sh?[-.92,.30,.20]:undefined,twist:.45,lean:-.18,hip:[0,-.10,.90],hp:-.1},1],
    [.45,{hr:[.60,0,1.2],wd:[.7,-.2,.6],hl:sh?[-.56,.10,1.10]:[-.45,.15,1.15],sn:sh?[-.8,.5,.2]:undefined,twist:.3,lean:-.1,hip:[0,-.06,.88]},0],[.7,{},0]],{weak:1,react:1});
  shove(d,dir,.28);ev('beat',{m:d,a});if(F.mode==='duel')say(`${nm(a)} beats ${nm(d)}'s guard aside.`)}
/* ================================================================ what each weapon does when it lands, is blocked, or misses */
/* nails skid off mail and plate: a bruise that hardly bleeds */
{const o=F.addWound;if(o)F.addWound=(m,j,lp,s,k,a,dir,x)=>{if(Arms.on&&a&&a.w==='w_club'&&k==='crush'&&m&&!(x&&x.ak)){const ar=self.Wounds&&Wounds.armAt?Wounds.armAt(m,j):[0,.75,1.7][m.st|0];
  if(ar>=.75)x={...(x||{}),v:'bruise',bl:.25}}return o(m,j,lp,s,k,a,dir,x)}}
{const o=PLUG.wound;PLUG.wound=(a,d,q,C,dir,dmg)=>{if(o)o(a,d,q,C,dir,dmg);if(Arms.on&&a&&d&&MINE[a.w]&&q&&!q.kick&&!q.body&&!q.dirt&&!(q.shield&&!q.rim))onHit(a,d,q,C,dir,dmg)}}
const onHit=safe((a,d,q,C,dir,dmg)=>{const lb=d.lb&&d.lb.T===F.T&&d.lb.a===a?d.lb:null,k=MINE[a.w];if(!lb||d.dead)return;
  if(lb.wnd&&lb.wnd.v!==lb.v)lb.v=lb.wnd.v;/* club on mail: the look the wound really got */
  if(q.ak==='pound')return;if(k==='mace'&&lb.lethal&&lb.j===2&&lb.wnd){lb.wnd.v=lb.v='smash'}/* a killing mace blow caves the skull in */
  const j=lb.j,s=lb.s||.4,lethal=lb.lethal,maimed=d.maim&&d.maim.t===F.T,helm=d.look&&d.look.helm&&d.look.helm!=='none',arm=j>=3&&j<=6,leg=j>=7&&j<=12,body=j<=1;
  if(lethal||maimed)return;
  if(k==='mace'){
    if(j===2){if(helm){ev('helm',{m:d,a,dent:1});F.wreck&&F.wreck.dent&&F.wreck.dent(d,1.2)}daze(d,(.55+1.05*s)*(helm?1:1.3),a)}
    else if(arm&&r()<clamp(.08+.5*s,0,.6)*(j===4||j===6?1:.8))breakBone(d,j,a,{drop:j>=5&&r()<.35});
    else if(leg&&r()<clamp(.04+.3*s,0,.4))breakBone(d,j,a,{});
    else if(body&&r()<clamp(.05+.28*s,0,.35))breakBone(d,1,a,{});
    knock(d,a,dir,.3+.36*dmg*(q.ak==='beat'?1.3:1))}
  else if(k==='maul'){
    if(j===2&&helm){ev('helm',{m:d,a,caved:1});F.wreck&&F.wreck.dent&&F.wreck.dent(d,2);if(r()<.35&&F.wreck&&F.wreck.knock)F.wreck.knock(d,dir)}
    if(j===2)daze(d,1.5+1.5*s,a);
    else if(arm&&r()<clamp(.25+.6*s,0,.85))breakBone(d,j,a,{drop:j>=5&&r()<.6});
    else if(leg&&r()<clamp(.2+.5*s,0,.75))breakBone(d,j,a,{drop:r()<.45});
    else if(body&&r()<clamp(.15+.45*s,0,.6))breakBone(d,1,a,{});
    if(!d.maim)knock(d,a,q.ak==='swing'?dir+(q.s||1)*.9:dir,.55+.4*dmg+(q.heavy?.2:0)+(q.ak==='swing'?.35:0))}
  else{/* club */
    const ar=lb.ar||0;if(j===2&&!helm)daze(d,.5+.8*s,a);
    if(ar<.5&&r()<(q.ak==='rake'?.65:.22))snag(a,d,dir,lb);
    if(arm&&r()<clamp(.03+.15*s,0,.2))breakBone(d,j,a,{});
    knock(d,a,dir,.25+.3*dmg)}
  /* drive him back a step (the mace walks him backwards) */
  if(k==='mace')shove(d,dir,.12)});
function snag(a,d,dir,lb){shove(d,dir+PI,.24);jolt(d,{0:1.0,3:1.3});jolt(a,{0:-.6,3:-.9});
  if(d.wbo&&lb&&lb.s)d.wbl=(d.wbl||0)+.0045*lb.s*(d.max||2.5);ev('snag',{m:d,a});if(F.mode==='duel')say(`The nails catch in ${nm(d)}'s clothes and tear free.`)}
/* blocked */
{const o=PLUG.clash;PLUG.clash=(a,d,q,how,C,dir,push)=>{if(o)o(a,d,q,how,C,dir,push);if(Arms.on&&a&&d&&MINE[a.w]&&q&&!q.tap&&how!=='hit'&&how!=='dodge')onBlock(a,d,q,how,C,dir)}}
const onBlock=safe((a,d,q,how,C,dir)=>{const k=MINE[a.w];if(d.dead||d.maim)return;
  if(k==='mace'){/* a mace is not stopped, it is slowed: the guard is beaten aside */
    if(d.po)d.po.v-=(self.Poise?Poise.cost(a,q):8)*.35;shove(d,dir,.14);
    const p=(q.ak==='beat'?.8:.16)+(green(d)?.15:0)-(master(d)?.12:0);if(r()<p){beat(d,a,dir);const du=a.duel&&a.duel===d.duel?a.duel:null;if(du&&!du.cho)CQ.push({du,a,d,o:{quick:1,name:'mc_hammer',edge:.2,akc:1},T:F.T,ov:1})}}
  else if(k==='maul'){const heavy=q.heavy||q.ak==='swing';
    if(how==='shield'&&shieldy(d)&&heavy){const w=d.wr,p=.32+(w?.4*clamp(w.sd,0,1):0)+(d.sh==='sh_plank'?.12:0);if(r()<p&&F.wreck&&F.wreck.breakShield){F.wreck.breakShield(d,dir,C);ev('shatter',{m:d,a});if(F.mode==='duel'||F.mode==='band')say(`The maul smashes ${nm(d)}'s shield to pieces.`)}}
    knock(d,a,dir,heavy?.95+.25*r():.6);if(how==='parry'&&heavy&&r()<.35)daze(d,.8,a)}
  else{/* club: the nails bite into the shield rim and tug */
    if(how==='shield'&&r()<.3){shove(d,dir+PI,.12);jolt(d,{0:.6,2:.8});ev('snag',{m:d,a,shield:1})}}});
/* missed */
{const o=PLUG.land;PLUG.land=(a,d,q,how,du)=>{if(o)o(a,d,q,how,du);if(Arms.on&&a&&MINE[a.w]&&q&&q.n&&!q.tap)onLand(a,d,q,how,du)}}
const onLand=safe((a,d,q,how,du)=>{const k=MINE[a.w];
  if(k==='maul'&&how==='dodge'&&(q.ak==='smash'||q.n==='cleave')){GQ.push({T:F.T+.12,f:()=>{if(a.dead)return;const p=B.world(a,14,0,(W[a.w].L||1)*.9,0);F.dust([p[0],p[1],.05],14);F.dust([p[0],p[1],.05],8);F.chips&&F.chips([p[0],p[1],.08],a.h,6);F.shake(.35);ev('quake',{a});
    for(const e of F.men)if(e!==a&&!e.dead&&!e.see&&hyp(e.x-p[0],e.y-p[1])<1.1&&e.t!==a.t)knock(e,a,at2(e.y-p[1],e.x-p[0]),.5)}});if(F.mode==='duel')say(`The maul buries itself in the ground.`)}
  if(k==='maul'&&q.ak==='swing'&&how!=='dodge'&&d){/* the sweep carries on into the men beside him */
    const dir0=at2(d.y-a.y,d.x-a.x),R0=F.reachOf(a)+.45;for(const e of F.men){if(e===d||e.t===a.t||e.dead||e.see||e.maim)continue;const g=hyp(e.x-a.x,e.y-a.y);if(g>R0)continue;const de=at2(e.y-a.y,e.x-a.x);if(Math.abs(ang(de-dir0))<1.5&&r()<.65)knock(e,a,de+.6*(q.s||1),.9+.5*r())}}
  /* rhythm in engine duels: the mace hammers the same spot again, the club flails on */
  if(!du||du.cho||a.dead||d.dead)return;
  if(k==='mace'){if((a.akCh|0)<2&&how!=='dodge'&&r()<.55){a.akCh=(a.akCh|0)+1;CQ.push({du,a,d,o:{quick:1,akc:1,name:q.h==='head'||r()<.5?'mc_hammer':one(['mc_crack','mc_beat']),edge:.05},T:F.T})}else a.akCh=0}
  else if(k==='club'){const n=a.akCh|0;if(n<3&&r()<.62-.12*n){a.akCh=n+1;CQ.push({du,a,d,o:{quick:1,akc:1,name:one(['cb_flail','cb_wild','cb_flail','haymaker'])},T:F.T})}else{a.akCh=0;du.t=Math.max(du.t,.6);a.stam=Math.max(.15,a.stam-.06)}}});
{const o=PLUG.begin;PLUG.begin=(a,d,op)=>{if(o)o(a,d,op);if(Arms.on&&a&&!(op&&op.akc))a.akCh=0}}
/* shape of the blows: the maul's weight comes down late and hard; a missed smash stays in the ground; a missed wild swing carries him on */
{const o=PLUG.keys;PLUG.keys=(a,d,q,keys,info)=>{const r0=o?o(a,d,q,keys,info):undefined;if(Arms.on&&q&&q.akw)shape(a,q,keys,info,r0);return r0}}
const shape=safe((a,q,keys,info,r0)=>{const Ti=info.Ti+(r0&&r0.shift||0);let hi=-1,best=1e9;for(let i=0;i<keys.length;i++){const e=Math.abs(keys[i][0]-Ti);if(e<best){best=e;hi=i}}if(hi<1||best>.02)return;
  if(q.ak==='smash')keys[hi][2]=4;
  if(info.how==='dodge'&&(q.ak==='smash'||q.akw==='club'&&q.ak!=='flail')){const x=q.ak==='smash'?1.3:1.2;for(let i=hi+1;i<keys.length;i++)keys[i][0]=Ti+(keys[i][0]-Ti)*x}});
/* close in, a blow to the side or high needs a deeper step, and one too close needs a step back (as clash.js does for its own blows;
   our men stand closer than the engine sizes its steps for) */
{const o=PLUG.defend;PLUG.defend=(d,a,q,how,info)=>{const v=o?o(d,a,q,how,info):undefined;if(Arms.on&&a&&d&&(MINE[a.w]||MINE[d.w])&&q&&!q.kick&&!q.body&&!q.shield)reach(a,q);return v}}
const reach=safe((x,q)=>{const c=x.clip;if(!c||!c.con||c.con.k!=='weapon'||c.face===undefined||c.lunge===undefined||q.side)return;const L=F.toL({x:x.x,y:x.y,h:c.face,k:x.k},c.con.C),rr_=c.con.r/x.k,
  hx=L[0]-c.con.d[0]*rr_,hy=L[1]-c.con.d[1]*rr_,hz=L[2]-c.con.d[2]*rr_,lat=(hx-.22)**2+(hz-1.36)**2;
  if(lat<.30){const f=(hy-.08-Math.sqrt(.30-lat))*x.k;if(f>c.lunge+.02)c.lunge=Math.min(f,1.15+(q.far||0))}
  if(c.lunge<=-.11){const need=(hy-.60)*x.k;if(need<-.12)c.lunge=Math.max(need,-.55)}});
/* ================================================================ every step */
{const o=PLUG.tick;PLUG.tick=(dt,men,T)=>{if(o)o(dt,men,T);if(Arms.on)tick(dt,T)}}
const tick=safe((dt,T)=>{
  if(KQ.length){for(const m of KQ)try{startDown(m)}catch(e){ST.err++;ST.last=e}KQ.length=0}
  if(GQ.length)for(let i=GQ.length;i--;){const g=GQ[i];if(T>=g.T){GQ.splice(i,1);try{g.f()}catch(e){ST.err++;ST.last=e}}}
  if(FLAT.length){for(const d of FLAT)if(d.dead){const L=LIEP;play(d,'die',[[.25,{...L,hy:rr(-.5,.5)},2],[.8,{...L,hl:[-.3,.3,1.1]},0],[90,L,0]],{dead:1})}FLAT.length=0}
  /* chained blows: queued after land() has made its own choices */
  for(let i=CQ.length;i--;){const c=CQ[i];if(T-c.T>.45){CQ.splice(i,1);continue}const du=c.du;if(c.a.dead||c.d.dead||c.a.duel!==du){CQ.splice(i,1);continue}
    if((!du.q||c.ov&&du.q[0]!==c.a)&&T>c.T&&hyp(c.a.x-c.d.x,c.a.y-c.d.y)<F.reachOf(c.a)+.3){du.q=[c.a,c.d,c.o];du.qt=0;CQ.splice(i,1)}}
  /* a chained blow whose man has been driven out of reach is dropped (the engine would throw it at the air) */
  /* the same for any queued blow in a duel with one of our weapons: our blows throw men back out of reach */
  for(const du of F.duels){const q=du.q;if(q&&(q[2]&&q[2].akc||MINE[du.a.w]||MINE[du.b.w])&&((du.qt||0)>.25||q[1].clip&&q[1].clip.akDown)&&hyp(q[0].x-q[1].x,q[0].y-q[1].y)>F.reachOf(q[0])+.4){du.q=null;du.qt=0}}
  /* the knocked down: a maul man brings it down again on a man he floored */
  for(const m of KQ2){const K=m.akK;if(!K||!K.c||m.clip!==K.c||m.dead){continue}if(K.pound===1&&tryPound(K.a,m,K))K.pound=2}
  if(KQ2.length>40)KQ2.splice(0,KQ2.length-40);for(let i=KQ2.length;i--;){const m=KQ2[i],K=m.akK;if(!K||!K.c||m.clip!==K.c||m.dead){KQ2.splice(i,1);continue}
    /* nobody queues a standing blow at a man on the ground */const du=m.duel;if(du&&du.q&&du.q[1]===m)du.q=null}
  /* the dazed: stumbling steps, a hand to the head */
  for(let i=DZ.length;i--;){const m=DZ[i],z=m.akd;if(m.dead||!z||z.until<T||m.maim){m.akdL=0;DZ.splice(i,1);continue}const c=m.clip,free=!c||c.soft;
    if(z.clip&&T>=z.clip&&free){z.clip=0;play(m,'ak_dazed',DAZEK(shieldy(m)),{soft:1,rate:30})}
    if(T>=z.nx){z.nx=T+rr(.45,.85);if(!c||c.soft||c.name==='ak_dazed'){const k=clamp((z.until-T)/1.2,0,1)*z.s;shove(m,m.h+(r()<.5?1:-1)*PI/2+rr(-.5,.5),.08+.12*k)}}}
  /* broken legs: slower feet (the engine blends velocity at rate 9; damp it so the steady speed drops) */
  if(LGB.length){const k=1-Math.exp(-dt*9);for(let i=LGB.length;i--;){const m=LGB[i];if(m.dead||m.maim){LGB.splice(i,1);continue}const c=m.clip;if(c&&(c.lunge||c.back||c.side)&&c.t<(c.Ti||0)+.05)continue;const s=.62,f=Math.max(0,(1-k/s)/(1-k));m.vx*=f;m.vy*=f}}});
const KQ2=[];
/* ---- the maul brought down on a fallen man ---- */
function tryPound(a,v,K){if(!a_maul(a)||v.dead||a.duel&&a.duel.a!==v&&a.duel.b!==v)return false;const c=a.clip;
  const free=!c||c.soft||!c.weak&&!c.down&&!c.dead&&c.Ti<1e8&&c.t>c.Ti+.4;if(!free)return false;const vc=v.clip;if(!vc||!vc.akDown)return false;
  const left=vc.akL1-vc.t;if(left<.5||vc.t<vc.akL0)return false;
  const p=B.world(v,1,0,.05,.18),k=a.k||1,C=[p[0],p[1],clamp(p[2],.16,.9)],Cz=C[2]/k,Rt=clamp(W[a.w].r*.95,.45,1.0),Hx=.20,Hy=.40,Hz=Math.min(1.5,Cz+Rt*.85),dz=Hz-Cz,ly=Hy+Math.sqrt(Math.max(.01,Rt*Rt-Hx*Hx-dz*dz)),d0=[-Hx,ly-Hy,-dz],n=hyp(d0[0],d0[1],d0[2]),dn=[d0[0]/n,d0[1]/n,d0[2]/n];
  const dist=hyp(C[0]-a.x,C[1]-a.y),face=at2(C[1]-a.y,C[0]-a.x),lunge=dist-ly*k;if(lunge>2.4||lunge<-.4)return false;const Ti=.6+Math.max(0,lunge-1)*.3;
  const wind={hr:[.14,-.08,1.66],wd:[.06,-.80,.60],lean:-.28,hip:[0,-.06,.96],twist:-.16,hp:.12},hit={hr:[Hx,Hy,Hz],wd:dn,lean:.50,hip:[0,.12,.74],hp:.38,twist:-.05};
  const cl=play(a,'ml_pound',[...(Ti>.65?[[Ti-.4,{lean:.25,hip:[0,.06,.86],hr:[.24,.16,1.32],wd:[.10,-.62,.78]},0]]:[]),[Ti-.2,wind,1],[Ti,hit,4],[Ti+.16,{...hit,lean:.55},0],[Ti+.75,{},0]],{Ti,face,lunge,lt:clamp(.3+.2*lunge,.2,.8),swing:1,heavy:1});cl.con={k:'weapon',C,d:dn,r:n,hold:.12};F.STRIKE?.redraw(a,{n:'ml_pound',heavy:1});
  cl.on=()=>poundHit(a,v,C);/* he stays down until it lands */const need=Ti+.3-left;if(need>0){for(const k2 of vc.keys)if(k2[0]>vc.t)k2[0]+=need;vc.dur+=need;vc.akL1+=need}
  if(a.duel&&!a.duel.cho)a.duel.t=Math.max(a.duel.t,.5);if(F.mode==='duel'||F.mode==='band')say(`${nm(a)} raises the maul over ${nm(v)}.`);return true}
const poundHit=safe((a,v,C)=>{if(v.dead||a.dead)return;const dir=at2(v.y-a.y,v.x-a.x),q={n:'ml_pound',h:'body',s:0,heavy:1,akw:'maul',ak:'pound',ed:[0,.2,-1],say:'brings the maul down on him'};
  let dmg=W[a.w].dmg*.8*rr(.8,1.2)*(a.q&&a.q.dmg||1)*(PLUG.dmg?PLUG.dmg(a,v):1)*Arms.arm(a,v,q);
  PLUG.wound&&PLUG.wound(a,v,q,C,dir,dmg);F.dust([C[0],C[1],.05],12);F.hit(.1);F.shake(.6);ev('pound',{m:v,a});F.hurt(v,'body',dmg,dir,a,q,C)});
/* ================================================================ how they look while it lasts */
{const o=PLUG.pose;PLUG.pose=(m,P,dt,T)=>{if(o)o(m,P,dt,T);if(!Arms.on||m.dead)return;if(m.akd&&m.akd.until>T||m.akb)look(m,P,T);else if(m.fight&&MINE[m.w]&&!m.clip)idle(m,P,T)}}
const look=safe((m,P,T)=>{const c=m.clip;if(c&&(c.dead||c.down||c.maim))return;if(c&&c.con){const t=c.t-c.Ti;if(t>-.12&&t<(c.con.hold||.05)+.17)return}
  const blow=!!(c&&c.Ti<1e8&&!c.soft&&!c.weak),z=m.akd,ph=m.ph||0;
  if(z&&z.until>T){const k=clamp((z.until-T)/1.0,0,1)*z.s*clamp((T-z.t0)/.25,0,1);
    P[ROLL]+=.11*k*sin(T*2.6+ph);P[LEAN]+=.06*k*sin(T*1.9+ph+1);P[HYAW]+=.32*k*sin(T*1.7+ph);P[HPIT]+=.20*k+.1*k*sin(T*2.3+ph);P[HZ]-=.03*k*(1+sin(T*2.6+ph));P[HX]+=.03*k*sin(T*1.3+ph);
    if(!blow){P[HR+2]-=.15*k;P[HL+2]-=.18*k;P[HL]-=.06*k;P[WD+2]=mix(P[WD+2],-.5,.4*k)}}
  const b=m.akb;if(b){if(b.sa&&!(c&&c.con&&(c.con.k==='shield'||c.con.k==='off'))){const w=.03*sin(T*3.1+ph);P[HL]=mix(P[HL],-.30,.85);P[HL+1]=mix(P[HL+1],.04+w,.85);P[HL+2]=mix(P[HL+2],.80,.85)}
    if(b.wa&&!blow){P[HR]=mix(P[HR],.32,.6);P[HR+1]=mix(P[HR+1],.08,.6);P[HR+2]=mix(P[HR+2],.82,.7);P[WD+2]=mix(P[WD+2],-.8,.6)}
    if((b.ll||b.rl)&&!blow){P[HZ]-=.03;P[ROLL]+=(b.rl?1:-1)*.05}
    if(b.rib&&!blow){P[LEAN]+=.06;P[HPIT]+=.05}}});
/* small living motion between blows: the mace head bobs, the club man can't keep still, the maul's weight shifts */
function idle(m,P,T){const k=MINE[m.w],ph=m.ph||0;
  if(k==='club'){P[HX]+=.03*sin(T*3.3+ph);P[ROLL]+=.05*sin(T*3.3+ph);P[HR+2]+=.035*sin(T*4.1+ph);P[WD]+=.08*sin(T*2.2+ph)}
  else if(k==='mace'){P[HR+2]+=.025*Math.max(0,sin(T*4.6+ph));P[LEAN]+=.015*sin(T*2.3+ph)}
  else{P[HZ]-=.012*(1+sin(T*1.4+ph));P[TWIST]+=.04*sin(T*.9+ph)}}
/* ================================================================ clash.js: the exchanges of veterans and legends */
if(typeof Clash!=='undefined'&&Clash.EX){const EX=Clash.EX,EXo={};const gp=(a,b)=>hyp(a.x-b.x,a.y-b.y);
  const reachTo=m=>(1.0+(kindOf(m)==='spear'?.95:W[m.w].r*.95))*m.k,eng=S=>(reachTo(S.a)+reachTo(S.b))/2;
  const hpf=m=>clamp(m.hp/m.max,0,1),ini=m=>(.25+m.skill)**2*(.45+.55*m.stam)*(.35+.65*hpf(m))*(m.q.agg||1)**.5*(m.awe>F.T?.4:1)*(m.blind>F.T?.3:1);
  function* near(S,dist,v,tmax){S.wantT=dist;S.wv=v;S.spin=0;const t0=S.t;yield()=>Math.abs(gp(S.a,S.b)-dist)<.14||S.t-t0>tmax}
  function chow(S,x,y,q,o){const ed=clamp(1+2.2*(x.skill-y.skill),.25,2.2)*(1+.55*(x.stam-y.stam))*(1+.7*(1-hpf(y)))*(1-.3*(1-hpf(x)));
    let p=(o.mul??1)*(S.C.hit*S.k*ed+S.urge)+(o.bonus||0)*(.5+.5*S.k);if(y.blind>F.T)p+=.25;
    if(PLUG.brain){const bh=PLUG.brain(S,x,y,q,o,clamp(p,0,.9));if(bh)return bh}
    if(r()<clamp(p,0,.9))return'hit';if(o.dodge&&r()<o.dodge)return'dodge';if(q.kick||q.body)return'dodge';if(shieldy(y)&&!q.shield&&r()<(q.h==='legs'?.35:.6))return'shield';if(kindOf(y)==='dual'&&r()<.35)return'off';return'parry'}
  const hurtNow=m=>m.dead||!!(m.clip&&(m.clip.weak||m.clip.down||m.clip.dead));
  function cblow(S,x,y,name,o={}){if(hurtNow(x)||y.dead||y.clip&&(y.clip.down||y.clip.dead))return null;
    if(!name){const c=F.choices(x,y);let t=0;for(const n in c)t+=c[n];if(!(t>0))return null;let u=r()*t;for(const n in c)if((u-=c[n])<=0){name=n;break}if(!name)name=Object.keys(c)[0]}
    const q=A[name];if(!q)return null;let how=o.how||chow(S,x,y,q,o);if(how==='shield'&&!shieldy(y))how='parry';if(how==='off'&&kindOf(y)!=='dual')how='parry';if((q.kick||q.body)&&how!=='hit')how='dodge';
    for(const m of[x,y]){m.vx*=.25;m.vy*=.25}const t=F.attack(x,y,{name,how,quick:o.quick===0?0:1,flurry:o.fl?1:0,force:1});if(typeof t!=='number')return null;
    x.stam=Math.min(1,x.stam+S.C.refund*(q.heavy?1.4:1));Clash.stat.blows++;Clash.stat.bl[S.name]=(Clash.stat.bl[S.name]||0)+1;if(how==='hit'){Clash.stat.hits++;S.hits+=PLUG.hitW?PLUG.hitW(x,y):1;S.hx=1}
    return{t,how,n:name,q,dir:at2(y.y-x.y,y.x-x.x)}}
  function* answer(S,y,x,k,bonus){for(let i=0;i<k;i++){const q=cblow(S,y,x,null,{quick:1,fl:1,bonus,mul:i===k-1?.7:.3});if(!q)return 1;yield q.t;if(q.how==='hit'){yield .5;return 1}yield rr(.12,.2)}return 0}
  /* mace: in close, hammer after hammer on the same spot, the man driven back under it; sometimes his guard is beaten aside first */
  function* hammer(S,x,y){yield*near(S,eng(S)*.8,1.7,1.0);const n=3+(r()*3|0);if(F.mode==='duel'&&r()<.5)say(`${nm(x)} comes in hammering.`);S.ck=6;x.akFocus={mc_hammer:6,mc_crack:3,mc_beat:3,'*':.2};
    try{for(let i=0;i<n;i++){const last=i===n-1,name=i===0&&r()<.45?'mc_beat':last||r()<.6?'mc_hammer':'mc_crack',rb=cblow(S,x,y,name,{quick:1,fl:1,mul:last?.75:.16,bonus:y.akOpen>F.T?.2:0,acc:last});
      if(!rb)return;yield rb.t;if(rb.how==='hit'){yield .45;return}if(rb.how!=='dodge')F.shove(y,rb.dir,rr(.28,.42));yield rr(.08,.14)}}finally{x.akFocus=null;S.ck=3}
    yield .08;yield*answer(S,y,x,1+(r()*2|0),.06)}
  /* maul: he stalks, heaves it up, and brings it down. A dodge buries it and the other man punishes him. */
  function* smash(S,x,y){yield*near(S,eng(S)+.2,1.2,1.2);S.spin=(r()<.5?1:-1)*.35;yield rr(.3,.6);S.spin=0;
    if(r()<.3){const f=cblow(S,x,y,'ml_swing',{quick:1,mul:.3,dodge:.5});if(!f)return;yield f.t;if(f.how==='hit'){yield .8;return}yield .25}
    const dodge=clamp(.45+.45*y.skill-.25*(1-y.stam),.2,.85),rb=cblow(S,x,y,'ml_smash',{quick:0,mul:.7,dodge,acc:1});if(!rb)return;yield rb.t;
    if(rb.how==='hit'){yield .9;return}if(rb.how==='dodge'){yield .3;yield*answer(S,y,x,2,.42);return}
    yield .45;if(!(yield*answer(S,y,x,1+(r()*2|0),.1))&&r()<.35){const q=cblow(S,x,y,r()<.5?'ml_swing':'ml_upper',{quick:1,mul:.4});if(q){yield q.t;if(q.how==='hit')yield .6}}}
  /* club: a burst of wild blows, most of them wasted, then he is blown and gets punished */
  function* flail(S,x,y){yield*near(S,eng(S)*.9,1.8,1.0);const n=3+(r()*2|0);x.akFocus={cb_wild:4,cb_flail:4,cb_rake:2,haymaker:3,'*':.2};
    try{for(let i=0;i<n;i++){const last=i===n-1,name=i%2?'cb_flail':one(['cb_wild','cb_wild','haymaker','cb_rake']),rb=cblow(S,x,y,name,{quick:1,fl:1,mul:last?.45:.15,dodge:.4,acc:last});
      if(!rb)return;yield rb.t;if(rb.how==='hit'){yield .45;return}yield rr(.03,.08)}}finally{x.akFocus=null}
    x.stam=Math.max(.15,x.stam-.1);yield .15;yield*answer(S,y,x,1+(r()*2|0),.12)}
  const RUN={mace:hammer,maul:smash,club:flail},BIAS={mace:1.0,club:1.1,maul:.8};
  /* who leads: if one man is blunt, he takes the lead by initiative (or the other man's own exchange runs) */
  function bl(S){const ka=MINE[S.a.w],kb=MINE[S.b.w];if(!ka&&!kb)return null;const ia=ini(S.a)*(ka?BIAS[ka]:1),ib=ini(S.b)*(kb?BIAS[kb]:1),x=r()<ia/(ia+ib)?S.a:S.b;return MINE[x.w]?[x,x===S.a?S.b:S.a]:null}
  for(const n of['flurry','press','hilo','bind']){const o=EX[n];if(!o)continue;EXo[n]=o;EX[n]=function*(S){if(Arms.on){const p=bl(S);if(p){yield*RUN[MINE[p[0].w]](S,p[0],p[1]);return}
      if(n==='bind'&&(MINE[S.a.w]||MINE[S.b.w])){yield*EXo.flurry(S);return}}yield*o(S)}}}
/* ================================================================ wreck.js: what our weapons broke */
{const o=H.wrecked;H.wrecked=(k,m,a)=>{if(o)o(k,m,a);if(!Arms.on||!a||!MINE[a.w])return;if(k==='helm')ev('helm',{m,a,off:1});else if(k==='shield'&&a.w==='w_maul')ev('shatter',{m,a})}}
/* ================================================================ reset */
{const o=F.reset;F.reset=s=>{const x=o(s);if(s)sd=(Math.imul(Math.round(s)|0,2654435761)>>>0)%2147483646+7;KQ.length=DZ.length=LGB.length=CQ.length=GQ.length=FLAT.length=KQ2.length=0;return x}}
})();
