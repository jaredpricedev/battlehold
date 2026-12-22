/* clash.js: long, choreographed blade fights between masters (legends and awake gifted men); a lighter version for veterans;
   a legend against a veteran sits between. Recruits and mismatched fights are left to the engine.
   A fight is a string of exchanges. Each exchange is a short script (a generator): it starts blows with Fight.attack,
   plays our own clips (binds, flourishes, spins, leaps, recoveries) and yields how long to wait before the next beat.
   Who wins each blow and each exchange follows skill, stamina and wounds, so the fight stays a contest and someone falls. */
(()=>{
const F=Fight,{A,PLUG,R,rr,one,pick,clamp,gap,play,kindOf,shieldy}=F,Rk=Ranks,master=Rk.master,W=F.W,PI=Math.PI,TAU=2*PI;
const{cos,sin,hypot:hyp,atan2:at2,min,max,abs}=Math;
const G=globalThis,Clash=G.Clash={stat:{ex:{},tm:{},bl:{},blows:0,hits:0,slow:0},force:[],only:{},CFG:null,EX:null};/* force/only: for tests and films */

/* ---------- new blows (w:0: only the choreography uses them) ---------- */
const add=(n,o)=>{A[n]={n,w:0,...o}};
add('c_spincut',{k:['blade','axe','dual'],rank:2,say:'spins right round and cuts backhand',wind:{hr:[-.34,.20,1.38],wd:[-.86,-.30,.40],lean:.06,twist:.86,hip:[0,0,.88]},hit:{lean:.14,twist:-.10,hip:[0,.08,.88]},end:{hr:[.66,.22,1.16],wd:[.92,.30,.10],lean:.10,twist:-.80,hip:[0,.06,.88]},cd:[-.18,.98,.06],ed:[1,0,0],h:'body',s:-1,turn:1,skill:.45,dmg:1.15});
add('c_vault',{k:['blade','axe','dual','two'],rank:2,air:1,say:'vaults high and brings it down',wind:{hr:[.24,-.12,1.98],wd:[.06,-.88,.46],lean:-.26,twist:-.36,hip:[0,-.04,1.0],air:.55,hl:[-.52,.06,1.48]},hit:{lean:.50,twist:.24,hip:[0,.14,.74],air:.06},end:{hr:[-.06,.50,.72],wd:[-.30,.80,-.52],lean:.56,twist:.48,hip:[0,.12,.64],air:0},cd:[-.06,.93,.32],ed:[0,.2,-1],h:'head',s:0,skill:.5,dmg:1.5,far:.75,heavy:1,tw:1.2});
add('c_upcut',{k:['blade','axe','dual','two'],say:'cuts up out of a crouch',wind:{hr:[.52,-.06,.72],wd:[.55,-.35,-.76],lean:.42,twist:-.55,hip:[0,-.02,.62]},hit:{lean:.10,twist:.20,hip:[0,.10,.86]},end:{hr:[-.10,.42,1.76],wd:[-.40,.35,.85],lean:-.10,twist:.50,hip:[0,.08,.95]},cd:[.10,.97,.20],ed:[-.5,0,1],h:'body',s:1,dmg:1.1});
add('c_whip',{k:['blade','dual'],say:'whips a backhand at his head',wind:{hr:[-.24,.22,1.52],wd:[-.86,-.20,.46],lean:.02,twist:.62,hip:[0,0,.92]},hit:{lean:.16,twist:-.20,hip:[0,.10,.90]},end:{hr:[.58,.30,1.40],wd:[.92,.30,.18],lean:.10,twist:-.62,hip:[0,.08,.90]},cd:[-.30,.86,.41],ed:[1,0,0],h:'head',s:-.4,fast:.85});
add('c_twoback',{k:['two'],say:'rips the long blade back across',wind:{hr:[-.20,.22,1.36],wd:[-.84,-.30,.44],lean:.04,twist:.75,hip:[0,0,.88]},hit:{lean:.16,twist:-.05,hip:[0,.08,.86]},end:{hr:[.56,.20,1.16],wd:[.92,.30,.10],lean:.14,twist:-.75,hip:[0,.06,.86]},cd:[-.20,.97,.06],ed:[1,0,0],h:'body',s:-1,tw:1.05});
add('c_spearcut',{k:['spear'],say:'slashes with the spearhead',wind:{hr:[.10,.20,1.30],wd:[-.85,.40,.30],lean:.04,twist:.60,hip:[0,0,.90]},hit:{lean:.14,twist:-.10,hip:[0,.08,.88]},end:{hr:[.48,.24,1.20],wd:[.80,.55,.10],lean:.12,twist:-.55,hip:[0,.06,.88]},cd:[-.30,.95,.05],ed:[1,0,0],h:'head',s:-1});

/* ---------- blow vocabulary per weapon kind: [name, line, comes from, ends on]. Lines H head, M middle, L low, T thrust.
   Sides r right, l left, u above, c centre: chaining a blow that starts where the last one ended keeps the steel flowing ---------- */
const VB=[['over','H','u','l'],['neck','H','r','l'],['zwerch','H','u','l'],['moulinet','H','r','l'],['mbeat','H','c','c'],['c_whip','H','l','r'],['right','M','r','l'],['back','M','l','r'],['flick','M','r','c'],['rise','M','r','u'],['low','L','r','l'],['reap','L','r','l'],['thrust','T','r','c'],['imbrocata','T','u','c']];
const V={blade:VB,
 axe:[['over','H','u','l'],['neck','H','r','l'],['zwerch','H','u','l'],['moulinet','H','r','l'],['mbeat','H','c','c'],['haymaker','H','r','l'],['right','M','r','l'],['rise','M','r','u'],['slide','M','l','r'],['low','L','r','l'],['reap','L','r','l']],
 dual:[...VB,['offcut','M','l','r'],['cross','M','c','c'],['lift','H','c','u'],['pincer','T','c','c']],
 two:[['cleave','H','u','c'],['sweep','M','r','l'],['c_twoback','M','l','r'],['hook','L','r','l'],['thrust','T','r','c'],['ochs','T','u','c'],['mhalf','T','c','c'],['c_upcut','M','r','u']],
 spear:[['thrust','T','r','c'],['shigh','H','r','c'],['slow','L','r','c'],['drop','T','u','c'],['c_spearcut','H','l','r'],['twirl','L','r','l'],['passata','T','r','c']]};
Clash.V=V;/*lead r9: weapon lanes push their own lines*/
const okMove=(x,n)=>{const q=A[n];if(!q)return false;if(q.k&&!q.k.includes(kindOf(x)))return false;if(q.wpn&&(!self.Arms||!Arms.on||!q.wpn.includes(x.w)))return false;/*lead r9: weapon-only moves exist only while the styles are on*/if(q.sh&&!shieldy(x))return false;if(q.rank===2&&!master(x))return false;if(q.rank===0)return false;if(q.skill&&x.skill<q.skill)return false;if(q.gift&&!(x.gift===q.gift&&x.awake))return false;return true};
const me=m=>m.myClash||(m.myClash={to:'c',last:''});
function choose(x,o={}){const L=V[kindOf(x)]||VB,my=me(x),z={};for(const e of L){if(!okMove(x,e[0]))continue;if(o.ln&&e[1]!==o.ln&&e[2]!==o.ln)continue;if(o.no&&o.no.includes(e[0]))continue;
  let w=(e[2]===my.to||my.to==='c'||e[2]==='c'?3:1)*(e[0]===my.last?.15:1)*(A[e[0]].turn?.35:1)*(PLUG.brainW?PLUG.brainW(x,e[0]):1)*(self.Arms?Arms.like(x,e[0]):1);/*brain hook; lead r9: weapon*/if(A[e[0]].heavy&&!o.acc)w*=.6;z[e[0]]=w}
  let n=Object.keys(z).length?pick(z):null;if(!n&&o.ln)return choose(x,{...o,ln:null});
  if(o.acc&&x.gift&&x.awake&&R()<.35){const g=Object.keys(A).filter(k=>A[k].gift===x.gift&&okMove(x,k));if(g.length)n=one(g)}return n}
const lineOf=n=>{for(const k in V)for(const e of V[k])if(e[0]===n)return e;return null};

/* ---------- who is stronger right now ---------- */
const hp=m=>clamp(m.hp/m.max,0,1),init=m=>(.25+m.skill)**2*(.45+.55*m.stam)*(.35+.65*hp(m))*(m.q.agg||1)**.5*(m.awe>F.T?.4:1)*(m.blind>F.T?.3:1);
function lead(S,f){const{a,b}=S,ok=m=>!f||f(m);if(!ok(a)&&!ok(b))return null;if(!ok(a))return[b,a];if(!ok(b))return[a,b];const ia=init(a),ib=init(b);return R()<ia/(ia+ib)?[a,b]:[b,a]}
const guardHow=(y,q)=>{if(q.kick||q.body)return'dodge';if(shieldy(y)&&!q.shield&&R()<(q.h==='legs'?.35:.6))return'shield';if(kindOf(y)==='dual'&&R()<.35)return'off';return'parry'};
/* pace: the chance that a blow gets through is scaled so a fight of this tier lasts about S.L seconds; skill, breath and wounds still decide who is hit */
const edge=(x,y)=>clamp(1+2.2*(x.skill-y.skill),.25,2.2)*(1+.55*(x.stam-y.stam))*(1+.7*(1-hp(y)))*(1-.3*(1-hp(x)));
/* one clean hit from the end: the decisive moment is kept for the climax (if one is still to come) */
const kr=(m,o)=>m.hp<dmgOn(o,m)*1.3,clxMax=S=>S.tr===3?2:S.tr===2?1:0;
function res(S,x,y,q,o){const m=o.mul??1;let p=m*(S.C.hit*S.k*edge(x,y)+S.urge)+(o.bonus||0)*(.5+.5*S.k);if(y.blind>F.T)p+=.25;if(!o.fin&&S.clx<clxMax(S)&&kr(y,x)&&S.t<S.L*1.6)p*=.25;
  if(PLUG.brain){const bh=PLUG.brain(S,x,y,q,o,clamp(p,0,.9));if(bh)return bh}/*brain hook*/
  if(R()<clamp(p,0,.9))return'hit';if(o.dodge&&R()<o.dodge)return'dodge';return guardHow(y,q)}
const dmgOn=(x,y)=>W[x.w].dmg*(x.q.dmg||1)*(master(x)?(y.st===0?1.35:1.1):1)*[1,.74,.6][y.st]*1.05;
/* ---------- one blow ---------- */
const hurtNow=m=>m.dead||!!(m.clip&&(m.clip.weak||m.clip.down||m.clip.dead));
function blow(S,x,y,o={}){if(x.dead||y.dead||hurtNow(x)||y.clip&&(y.clip.down||y.clip.dead))return null;
  const n=o.name&&okMove(x,o.name)?o.name:choose(x,o);if(!n)return null;const q=A[n];let how=o.how||res(S,x,y,q,o);
  if(how==='shield'&&!shieldy(y))how='parry';if(how==='off'&&kindOf(y)!=='dual')how='parry';if((q.kick||q.body)&&how!=='hit')how='dodge';
  /* in a flurry the cuts are short snaps from the wrist: quicker than the same blow thrown alone */
  for(const m of[x,y]){m.vx*=.25;m.vy*=.25}/* both plant their feet as the blow starts: no drift between the start of a blow and the meeting of steel */
  const f0=q.fast,snap=o.fl&&!o.acc&&o.quick!==0?(S.tr===3?.72:S.tr===2&&master(x)?.8:.86):1;if(snap<1)q.fast=(f0||1)*snap;
  let t;try{t=F.attack(x,y,{name:n,how,quick:o.quick===0?0:1,flurry:o.fl?1:0,force:1,feint:o.feint})}finally{q.fast=f0}if(typeof t!=='number')return null;
  const c=x.clip;if(c&&n==='c_spincut'){c.turn=0;c.whirl=-TAU;c.wt=max(.1,c.Ti-.05)}if(c&&o.mute)c.cMute=1;
  /* a push from the last contact may still be carrying him back: step in by what it will take from him before the steel meets */
  if(c&&c.lunge!==undefined&&c.face!==undefined&&(x.kx||x.ky)){const f9=(1-Math.exp(-9*t))/9,dr=((x.kx||0)*cos(c.face)+(x.ky||0)*sin(c.face))*f9;c.lunge=clamp(c.lunge-dr,-.55,1.3+(q.far||0))}
  /* the engine sizes the step as if every target were straight ahead; a target off to the side or high needs a deeper step for the arm to reach it */
  if(c&&c.con&&c.con.k==='weapon'&&!q.side&&c.face!==undefined&&c.lunge!==undefined){const L=F.toL({x:x.x,y:x.y,h:c.face,k:x.k},c.con.C),r=c.con.r/x.k,hx=L[0]-c.con.d[0]*r,hy=L[1]-c.con.d[1]*r,hz=L[2]-c.con.d[2]*r,lat=(hx-.22)**2+(hz-1.36)**2;
    if(lat<.30){const f=(hy-.08-Math.sqrt(.30-lat))*x.k;if(f>c.lunge+.02)c.lunge=min(f,1.15+(q.far||0))}}
  /* too close: a master cuts while stepping back to his distance (the engine only lets him give 12 cm) */
  if(c&&c.con&&c.con.k==='weapon'&&c.lunge<=-.11&&c.face!==undefined){const L=F.toL({x:x.x,y:x.y,h:c.face,k:x.k},c.con.C),need=(L[1]-c.con.d[1]*c.con.r/x.k-.60)*x.k;if(need<-.12)c.lunge=max(need,-.55)}
  x.stam=min(1,x.stam+S.C.refund*(q.heavy?1.4:1));const e=lineOf(n),my=me(x);my.to=e?e[3]:'c';my.last=n;
  Clash.stat.blows++;Clash.stat.bl[S.name]=(Clash.stat.bl[S.name]||0)+1;if(how==='hit'){Clash.stat.hits++;S.hits+=PLUG.hitW?PLUG.hitW(x,y):1;S.hx=1}/*brain hook*/return{t,how,n,q,C:c&&c.con&&c.con.C,dir:at2(y.y-x.y,y.x-x.x)}}
/* a strong contact: a little hit-stop, shake and more sparks (only in the duel ring, where one fight has the screen) */
function accent(S,r,k=1){if(!r||r.how==='hit'||r.how==='dodge')return;if(r.C)F.sparks(r.C,r.dir+PI/2,(6*k)|0);if(F.mode==='duel'){F.hold=max(F.hold,.035*k);F.shake(.18*k)}}

/* ---------- poses ---------- */
/* guards he waits in: 0 point up, 1 over the head with the point at the other's face, 2 low, 3 on the shoulder, 4 behind him, 5 point straight at the man */
const OL={hl:[-.26,.28,1.16],sn:[-.3,.9,.1]},HG={blade:[{hip:[0,0,.90],lean:.07,twist:-.18,hr:[.30,.14,1.40],wd:[.10,.45,.89],...OL},{hip:[0,0,.89],lean:.06,twist:-.22,hr:[.28,.18,1.56],wd:[-.06,.92,-.38],...OL},
  {hip:[0,.02,.88],lean:.12,twist:-.10,hr:[.32,.26,1.00],wd:[.10,.84,-.53],...OL},{hip:[0,-.04,.90],lean:.03,twist:-.34,hr:[.36,.02,1.46],wd:[.30,-.42,.86],...OL},{hip:[0,-.05,.88],lean:.08,twist:-.52,hr:[.42,-.12,1.02],wd:[.52,-.66,-.54],hl:[-.22,.34,1.20],sn:[-.3,.9,.1]},{hip:[0,.03,.89],lean:.09,twist:-.12,hr:[.26,.36,1.24],wd:[-.06,.97,.22],...OL}],
 two:[{hip:[0,0,.89],lean:.07,twist:-.22,hr:[.24,.16,1.30],wd:[.12,.48,.87]},{hip:[0,0,.88],lean:.06,twist:-.28,hr:[.30,.12,1.58],wd:[.05,.90,-.42]},
  {hip:[0,.02,.88],lean:.12,twist:-.10,hr:[.20,.28,1.02],wd:[.06,.86,-.50]},{hip:[0,-.04,.91],lean:.03,twist:-.36,hr:[.30,.08,1.44],wd:[.34,-.46,.82]},{hip:[0,-.05,.87],lean:.10,twist:-.56,hr:[.36,.02,1.00],wd:[.62,-.60,-.50]},{hip:[0,.03,.89],lean:.10,twist:-.14,hr:[.18,.34,1.18],wd:[-.02,.95,.30]}],
 spear:[{hip:[0,0,.88],lean:.09,twist:-.28,hr:[.32,-.04,1.16],wd:[-.08,.97,.20],hl:[-.24,.34,1.20],sn:[-.3,.9,.1]},{hip:[0,0,.87],lean:.08,twist:-.30,hr:[.34,-.06,1.52],wd:[-.08,.97,-.18],hl:[-.22,.36,1.30],sn:[-.3,.9,.1]},{hip:[0,.02,.86],lean:.13,twist:-.24,hr:[.30,-.02,1.04],wd:[-.06,.95,-.30],hl:[-.24,.34,1.12],sn:[-.3,.9,.1]}],
 dual:[{hip:[0,0,.90],lean:.06,twist:-.04,hr:[.34,.14,1.36],wd:[.10,.42,.90],hl:[-.32,.22,1.16],sn:[-.26,.66,.70]},{hip:[0,0,.89],lean:.07,twist:-.06,hr:[.36,.16,1.50],wd:[-.10,.90,-.40],hl:[-.34,.18,1.04],sn:[.10,.92,.36]},{hip:[0,.02,.87],lean:.13,twist:.10,hr:[.40,.06,1.06],wd:[.20,.80,-.56],hl:[-.26,.34,1.32],sn:[.12,.86,.50]},{hip:[0,-.03,.90],lean:.04,twist:-.22,hr:[.40,.02,1.50],wd:[.30,-.36,.88],hl:[-.24,.36,1.14],sn:[.06,.98,.18]}]};
/* which of them a man of this style likes; twice is twice as often */
const FOND={wall:[0,1,1,5,5,2],drill:[0,0,1,3,5,2],duelist:[5,5,1,0,2,4],dancer:[4,2,3,5,1,0],reaper:[3,3,4,4,0,2],brawler:[2,3,3,4,0],twin:[2,3,0,1]};
HG.axe=HG.blade;
const SHUP={hl:[-.10,.36,1.28],sn:[0,1,.12]},kk=m=>kindOf(m),ONEK=m=>['blade','axe','dual'].includes(kk(m)),notSpear=m=>kk(m)!=='spear';
const withSh=(m,p)=>shieldy(m)?{...p,...SHUP}:p;
/* Waiting is not standing still: the weight goes from foot to foot, the point wanders, he gives and takes a hand of ground,
   and sooner or later he tries another guard. Never the one the other man stands in, and not the one he held last */
function guardOf(m){const L=HG[kk(m)]||HG.blade,o=m.duel&&(m.duel.a===m?m.duel.b:m.duel.a),bad=[m.hgN,o&&o.clip&&o.clip.name==='c_raise'?o.hgN:-1],w=(FOND[m.style]||FOND.drill).filter(i=>i<L.length&&!bad.includes(i));return m.hgN=w.length?one(w):R()*L.length|0}
function raise(m,dur){const L=HG[kk(m)]||HG.blade,calm=master(m)?.7:1;let g=withSh(m,L[guardOf(m)]),t=.35,s=R()<.5?1:-1,held=0;const keys=[[t,g,1]];
  while(t<dur-.2){t=min(dur,t+rr(.34,.62));if(++held>1&&t<dur-.3&&R()<.42){held=0;t+=.1;g=withSh(m,L[guardOf(m)])}s=-s;const u=s*rr(.6,1.2)*calm,v=rr(-1,1)*calm,z=rr(0,1);
    keys.push([t,{...g,hip:[g.hip[0]+.045*u,g.hip[1]+.03*v,g.hip[2]-.025*z],lean:g.lean+.03+.03*v,roll:-.035*u,twist:g.twist+.07*u,hy:-.05*u,hr:[g.hr[0]+.03*u,g.hr[1]+.045*v,g.hr[2]-.035*z],wd:[g.wd[0]+.13*u,g.wd[1],g.wd[2]+.14*v],hl:g.hl?[g.hl[0]+.02*u,g.hl[1]+.02*v,g.hl[2]-.02*z]:undefined},0])}
  keys.push([t+.4,{},0]);play(m,'c_raise',keys,{soft:1,mine:1,rate:22})}
function breathe(m,dur){const n=max(1,Math.round(dur/.9)),k=[];for(let i=0;i<n;i++)k.push([i*.9+.45,{lean:.26,hip:[0,-.03,.86],hp:.14,hr:[.38,.14,.98],wd:[.25,.6,-.75]},0],[i*.9+.9,{lean:.16,hip:[0,-.02,.89],hp:.04},0]);k.push([n*.9+.35,{},0]);play(m,'c_breath',k,{soft:1,mine:1})}
function salute(m){const k=kk(m),sh=shieldy(m)?{hl:[-.30,.10,1.02],sn:[-.7,.7,0]}:{},up=k==='spear'?{hr:[.26,.14,1.22],wd:[0,.05,1],hl:[-.30,.10,1.0]}:k==='two'?{hr:[.12,.26,1.34],wd:[0,.10,.99]}:{hr:[.10,.24,1.52],wd:[.02,.10,.99],hl:[-.30,.10,1.0],sn:k==='dual'?[-.2,.1,-.97]:undefined},
  down=k==='spear'?{hr:[.30,.0,1.12],wd:[-.08,.97,.2]}:k==='two'?{hr:[.30,.30,.95],wd:[.30,.60,-.74]}:{hr:[.44,.26,.98],wd:[.62,.55,-.56]};
  return play(m,'c_salute',[[.30,{hip:[0,0,.95],lean:-.02,twist:-.05,hp:.14,...up,...sh},1],[.95,{hip:[0,0,.95],lean:-.02,twist:-.05,hp:.18,...up,...sh},0],[1.30,{lean:.02,hp:0,...down,...sh},1],[1.65,{},0]],{soft:1,mine:1,rate:30}).dur}
/* a flourish: the blade rolls round the wrist at his side, or the long weapon wheels over his head */
function twirl(m){const k=kk(m),over=k==='two'||k==='spear'||R()<.25,keys=[],n=over?12:16,T0=.16,st=over?.075:.06;
  for(let i=0;i<=n;i++){const a=i/8*TAU,t=T0+i*st;keys.push([t,over?{hr:[.18,.06,1.92],wd:[cos(a),sin(a),.22],lean:-.06,hp:-.10,hip:[0,0,.93],twist:-.1+.08*sin(a)}:{hr:[.46,.20,1.20],wd:[.16,sin(a),cos(a)],lean:.02,twist:-.10,hip:[0,0,.92]},0])}
  keys.push([T0+n*st+.32,{},0]);if(over)keys[0][2]=1;return play(m,'c_twirl',keys,{soft:1,mine:1,rate:40}).dur}

/* ---------- the duel state ---------- */
Clash.CFG={
 3:{open:1,len:[42,66],fl:[6,12],pr:[7,11],stare:[.3,.6],hit:.12,refund:.06,tire:.55,long:68,bindT:[1.1,1.8],stareP:.16,shove:[.6,.78],ex:{flurry:5,press:1.6,bind:.85,hilo:1.1,feint:1,spin:.9,leap:.8,sweep:.8,duck:.8,back:.6,meet:.8}},
 2:{open:0,len:[13,22],fl:[3,6],pr:[4,6],stare:[.4,.9],hit:.16,refund:.05,tire:.4,long:22,bindT:[.9,1.4],stareP:.25,shove:[.5,.65],ex:{flurry:3,press:1.8,bind:.7,hilo:1,feint:1,leap:.5,sweep:.5,duck:.5,meet:.4}},
 1:{open:0,len:[11,18],fl:[3,5],pr:[3,5],stare:[.35,.8],hit:.18,refund:.04,tire:.4,long:18,bindT:[.8,1.2],stareP:.25,shove:[.45,.6],ex:{flurry:3,press:1.2,bind:.8,hilo:1,feint:.9,sweep:.3,duck:.3}}};
const melee=m=>!m.shoots&&!m.see&&!!W[m.w]&&!m.dead;
function tier(a,b){if(!melee(a)||!melee(b))return 0;const ma=master(a),mb=master(b),va=!ma&&a.st===1,vb=!mb&&b.st===1;return ma&&mb?3:(ma&&vb)||(mb&&va)?2:va&&vb?1:0}
const km=S=>(S.a.k+S.b.k)/2,ri=([a,b])=>a+Math.floor(R()*(b-a+1));
/* where his blows land from: chest to contact point */
const reachTo=m=>(1.0+(kk(m)==='spear'?.95:W[m.w].r*.95))*m.k,engage=S=>(reachTo(S.a)+reachTo(S.b))/2;
/* a bout that starts again (a weapon struck away, another picked up) has only as much of its length left as the men have blood left */
function init0(d,tr){const C=Clash.CFG[tr],{a,b}=d,ct=0,al=1,need=min(a.hp/dmgOn(b,a),b.hp/dmgOn(a,b))*(tr===2?1.5:1.9),L=rr(...C.len)*clamp(.15+min(a.hp/a.max,b.hp/b.max),.35,1);return{tr,C,L,rate:need/L,k:1,hits:0,t:0,n:0,gen:null,name:'',wait:0,cond:null,cw:0,want:gap(d.a,d.b),wantT:gap(d.a,d.b),wv:1.5,spin:0,ck:3,fix:0,tick:null,ct,al,home:[d.cx,d.cy],rad:F.mode==='duel'?3.0:4.5,last:[],slow:0,clx:0,xt:0,ok:0,rest:0,after:0,urge:0,opened:0,d,a:d.a,b:d.b}}
function stop(S){S.cor=0;S.gen=null;S.cond=null;S.tick=null;S.spin=0;S.fix=0;S.ok=0;S.ck=3;S.xt=0;S.rest=0;S.after=1}
const free=m=>{const c=m.clip;if(!c)return true;if(c.dead||c.down)return false;if(c.weak)return c.t>c.dur-.1;if(c.soft)return true;return c.Ti<1e8?c.t>c.Ti+.14:c.t>c.dur-.15};
function place(d,S,dt,A_){const{a,b}=d,mx=(a.x+b.x)/2,my=(a.y+b.y)/2;
  if(!S.fix){const k=1-Math.exp(-dt*S.ck);d.cx+=(mx-d.cx)*k;d.cy+=(my-d.cy)*k}
  const hx=d.cx-S.home[0],hy=d.cy-S.home[1],h0=hyp(hx,hy);if(h0>S.rad&&!S.fix){const k=min(1,dt*1.2)*(h0-S.rad)/h0;d.cx-=hx*k;d.cy-=hy*k}
  if(S.spin)d.ang+=S.spin*dt;else d.ang+=F.ang(A_-d.ang)*min(1,dt*6);
  S.want+=clamp(S.wantT-S.want,-S.wv*dt,S.wv*dt);const h=S.want/2,c=cos(d.ang),s=sin(d.ang);a.tx=d.cx-c*h;a.ty=d.cy-s*h;b.tx=d.cx+c*h;b.ty=d.cy+s*h;d.want=S.want}
function pickEx(S){const{a,b,C}=S;if(Clash.force.length)return Clash.force.shift();
  if(!S.opened){S.opened=1;if(S.d.age<2.5&&(C.open&&F.mode!=='battle'||S.tr===2&&F.mode==='duel'&&R()<.5))return'open';return'stare'}
  if(S.clx<clxMax(S)&&S.n>(S.tr===3?4:2)&&((kr(a,b)||kr(b,a))&&R()<.85||S.t>S.L*1.4&&R()<.3))return'climax';
  const z={};for(const k in C.ex){if(CAN[k]&&!CAN[k](S))continue;z[k]=C.ex[k]*(S.last.includes(k)?.2:1)}const n=pick(z);S.last.unshift(n);S.last.length=min(S.last.length,2);return n}
const CAN={bind:S=>notSpear(S.a)&&notSpear(S.b),spin:S=>ONEK(S.a)||ONEK(S.b),leap:S=>notSpear(S.a)||notSpear(S.b),duck:S=>ONEK(S.a)||ONEK(S.b),back:S=>(notSpear(S.a)&&!shieldy(S.a)||notSpear(S.b)&&!shieldy(S.b))&&(ONEK(S.a)||ONEK(S.b)||kk(S.a)==='two'||kk(S.b)==='two'),meet:S=>notSpear(S.a)&&notSpear(S.b)};
function start(S,n){S.name=n;S.gen=EX[n](S);S.n++;S.hx=0;S.xt=0;S.wait=0;Clash.stat.ex[n]=(Clash.stat.ex[n]||0)+1}
function drive(d,S,dt){const{a,b}=d;S.t+=dt;d.q=null;d.lock=0;S.a=a;S.b=b;S.d=d;const A_=at2(b.y-a.y,b.x-a.x);a.hh=A_;b.hh=A_+PI;
  S.urge=max(0,(S.t-S.L*1.8)/40)*.2;S.k=clamp(1+.7*(S.t*S.rate-S.hits),.2,6);
  {const cap=1-S.C.tire*min(1,S.t/(S.L*1.3));for(const m of[a,b]){if(S.rest)m.stam+=dt*.09*m.q.reg;m.stam=min(m.stam,cap+.25*(m.q.reg-1))}}
  const reel=m=>hurtNow(m)&&!free(m);if(S.gen&&!S.ok&&(reel(a)||reel(b)))stop(S);
  if(S.tick)S.tick(dt);place(d,S,dt,A_);
  /* never walk into each other: 0.75 m between centres (more with long weapons), 0.55 m only hilt to hilt */
  {const D=gap(a,b),lw=['two','spear'].includes(kk(a))||['two','spear'].includes(kk(b)),mn=(S.cor?.55:lw?.9:.75)*km(S);if(D<mn&&D>1e-3){const k=(mn-D)/2/D,dx=(b.x-a.x)*k,dy=(b.y-a.y)*k;a.x-=dx;a.y-=dy;b.x+=dx;b.y+=dy}}
  {const st=Clash.stat.tm,k=S.gen?S.name:'(wait)';st[k]=(st[k]||0)+dt}
  if(!S.gen){const fa=free(a),fb=free(b),down=a.clip&&a.clip.down||b.clip&&b.clip.down;
    /* between exchanges: after a wound always a pause; otherwise sometimes a stare-down, sometimes a step back, often straight on */
    if(S.after){S.after=0;if(S.name!=='stare'&&S.name!=='reset'&&S.name!=='open'){const u=R();S.pause=S.hx?(u<.35?'stare':'reset'):u<S.C.stareP?'stare':u<S.C.stareP+.2?'reset':null}}
    if(S.pause){if((fa||fb)&&!down){start(S,S.pause);S.pause=null}}else if(fa&&fb)start(S,pickEx(S))}
  if((S.xt+=dt)>18){stop(S);return}
  if(S.cond){if(!S.cond()&&(S.cw-=dt)>0)return;S.cond=null;S.wait=0}else S.wait-=dt;
  for(let i=0;i<12&&S.gen&&S.wait<=0;i++){const r=S.gen.next();if(r.done){stop(S);break}const v=r.value;
    if(typeof v==='number')S.wait+=v;else if(typeof v==='function'){if(v())continue;S.cond=v;S.cw=2.5;S.wait=0;break}}}

/* ---------- small helpers for the scripts ---------- */
function* near(S,dist,v=1.8,tmax=1.0){S.wantT=dist;S.wv=v;S.spin=0;const t0=S.t;yield()=>abs(gap(S.a,S.b)-dist)<.14||S.t-t0>tmax}
const gapT=(u,acc)=>(acc?.065:.04)-.03*u+rr(-.008,.01);
const other=(S,m)=>m===S.a?S.b:S.a;
function note(s){if(F.mode==='duel')F.note(s)}
/* both men spring back out of distance */
function spring(S,ms){for(const m of ms||[S.a,S.b]){if(hurtNow(m))continue;const c=play(m,'c_leapback',[[.08,{hip:[0,0,.80],lean:.14},0],[.20,{hip:[0,-.06,.92],air:.14,lean:-.16,hr:[.40,.10,1.40],wd:[.1,.4,.9],hl:[-.40,.20,1.30]},1],[.36,{hip:[0,-.04,.80],air:0,lean:.10},2],[.62,{},0]],{mine:1,Ti:.32,back:rr(.7,.95),bt:.30})}S.wantT=engage(S)+.9;S.wv=2.5}
/* the man is thrown back off balance */
function reel(m,dir,v){play(m,'c_reel',[[.10,{lean:-.36,hip:[0,-.16,.90],hl:[-.58,.10,1.24],hr:[.62,.02,1.22],hp:-.12},1],[.42,{lean:.08,hip:[0,-.06,.86],hl:[-.44,.22,1.12],hr:[.52,.14,1.04]},0],[.70,{},0]],{mine:1});F.shove(m,dir,v)}
function snap(m,dir,v){play(m,'c_snap',[[.07,{hp:-.60,hy:.35,lean:-.28,hip:[0,-.12,.90],hl:[-.52,.16,1.18],hr:[.58,.04,1.10]},1],[.38,{hp:-.18,hy:.1,lean:-.08,hip:[0,-.06,.88]},0],[.68,{},0]],{mine:1});F.shove(m,dir,v);m.hp=max(.05,m.hp-.12*[1,.74,.6][m.st])}
/* bend a push so the pair stays on the ground they have (the ring) */
function bend(S,y,dir){const px=y.x+cos(dir)*.7-S.home[0],py=y.y+sin(dir)*.7-S.home[1],r=hyp(px,py),lim=S.rad+1.3;if(r<lim)return dir;const t1=dir+.55,t2=dir-.55,d1=hyp(y.x+cos(t1)*.7-S.home[0],y.y+sin(t1)*.7-S.home[1]),d2=hyp(y.x+cos(t2)*.7-S.home[0],y.y+sin(t2)*.7-S.home[1]);return d1<d2?t1:t2}
const room=(S,y,dir)=>{let r=0;for(;r<8;r+=.5){if(hyp(y.x+cos(dir)*r-S.home[0],y.y+sin(dir)*r-S.home[1])>S.rad+1.6)break}return r};

/* ---------- the exchanges ---------- */
const EX=Clash.EX={};
/* opening: weapons up, circling at distance, a salute or a flourish each, a slow step in, the blades touch */
EX.open=function*(S){const{a,b,d}=S;S.wantT=max(gap(a,b),3.1*km(S));S.wv=1.2;S.spin=(R()<.5?1:-1)*rr(.4,.55);raise(a,3);yield rr(.1,.25);raise(b,3);yield rr(.2,.4);
  const[x,y]=R()<.5?[a,b]:[b,a];let t=R()<.5?salute(x):twirl(x);yield t*.55;t=R()<.3?salute(y):R()<.55?twirl(y):0;yield max(.3,t*.5);
  S.spin*=.4;raise(a,1.6);raise(b,1.6);S.spin=0;yield*near(S,engage(S)+.35,1.1,1.6);
  for(let i=0;i<2;i++){if(Rk.tap&&Rk.tap(d))yield .7;else break}}
/* stare-down: apart, circling, breathing; the tired man heaves; now and then a flourish */
EX.stare=function*(S){const{a,b}=S,fat=1-min(a.stam,b.stam);S.rest=1;S.ok=1;S.wantT=rr(2.5,3.1)*km(S);S.wv=1.6;S.spin=(R()<.5?1:-1)*rr(.5,.8)*(S.tr===3?1:.7);
  const T=min(1.1,rr(...S.C.stare)*(1+fat*.7));for(const m of[a,b])if(!free(m)||m.clip&&!m.clip.soft&&m.clip.weak);else if(m.stam<.66&&R()<.85)breathe(m,T+.6);else raise(m,T+.6);
  yield T*.45;if(S.tr>=2&&R()<.35){const m=master(a)&&(!master(b)||R()<.5)?a:b;if(m.stam>.4&&free(m))twirl(m)}
  S.spin*=.4;yield T*.55;S.rest=0;S.spin=0;yield*probe(S)}
/* measuring: step in until the blades can touch, and touch them once or twice before anything is thrown */
function* probe(S){if(!Rk.tap||R()<.25||S.t-(S.pt||-9)<4)return;S.pt=S.t;yield*near(S,engage(S)+.3,1.8,.8);for(let i=0,n=R()<.25?2:1;i<n;i++){if(!Rk.tap(S.d))return;yield rr(.42,.5)}}
EX.reset=function*(S){S.wantT=engage(S)+.5;S.wv=1.8;S.rest=1;S.ok=1;yield rr(.2,.38);S.rest=0;if(R()<.25)yield*probe(S)}
/* flurry: blows trade very fast, nearly all turned, building to a hard last one. Rhythms: da-da-DA, high-low-high, left-right-overhead */
const RHY=[['M','M','H!'],['H','L','H!'],['r','l','u!'],['M','H','M','L','H!'],['H','H','M!'],['T','M','H!'],['r','l','r','l','u!'],['l','r','T!']];
EX.flurry=function*(S){const p=lead(S);if(!p)return;let[x,y]=p;const n=ri(S.C.fl),rh=one(RHY);if(R()<.2&&gap(x,y)>engage(S)+.15)yield*probe(S);yield*near(S,engage(S),1.5,1.1);let same=0;
  for(let i=0;i<n;i++){const last=i===n-1,tok=rh[i%rh.length],acc=tok.endsWith('!')||last;
    const r=blow(S,x,y,{ln:tok[0],quick:acc&&R()<.55?0:1,fl:1,acc,mul:last?1:acc?.25:.06,mute:!acc&&R()<.75});if(!r)return;yield r.t;
    if(r.how==='hit'){yield .5;return}if(acc)accent(S,r,last?1.4:.8);
    const keep=same<2&&R()<.42*init(x)/(init(x)+init(y));if(keep)same++;else{same=0;[x,y]=[y,x]}yield gapT(i/n,acc)}
  yield .12;if(R()<.3){spring(S);yield .5}}
/* press: one man drives the other back across the ground, blow after blow; the other gives ground, then turns it round */
EX.press=function*(S){const p=lead(S);if(!p)return;let[x,y]=p;let n=ri(S.C.pr),dir=at2(y.y-x.y,y.x-x.x);const rm=room(S,y,dir);
  if(rm<2.5&&room(S,x,dir+PI)>rm+1&&R()<.6){[x,y]=[y,x];dir+=PI}
  yield*near(S,engage(S),1.5,1.1);if(R()<.5)note(`${x.name} drives ${y.name} back.`);S.ck=6;
  for(let i=0;i<n;i++){const r=blow(S,x,y,{quick:1,fl:1,mul:i===n-1?.6:.12,bonus:i===n-1?.04:0,acc:i===n-1,mute:R()<.7});if(!r)return;yield r.t;if(r.how==='hit'){yield .5;return}
    F.shove(y,bend(S,y,at2(y.y-x.y,y.x-x.x)),rr(...S.C.shove));if(i===n-1)accent(S,r,.7);
    if(i>1&&i<n-1&&R()<.22){yield .2;const q=blow(S,y,x,{quick:1,fl:1,mul:.15});if(!q)return;yield q.t;if(q.how==='hit'){yield .5;return}}
    yield rr(.18,.24)}
  if(R()<.65){yield .05;const k=ri([1,3]);for(let i=0;i<k;i++){const r=blow(S,y,x,{quick:1,fl:1,mul:i===k-1?.8:.2,acc:i===k-1});if(!r)return;yield r.t;if(r.how==='hit'){yield .5;return}
      F.shove(x,bend(S,x,at2(x.y-y.y,x.x-y.x)),rr(.25,.35));if(i===k-1)accent(S,r,1);yield rr(.18,.24)}}
  S.ck=3}
/* bind: the blades meet and stay; the two push and wheel round each other; it breaks with a shove, a kick, an elbow,
   a pommel, a shield or a spin away; sometimes the blades slide down to the hilts first (corps-a-corps) */
const BD=[-.30,.42,.86];
function bindPose(m,dur,C,lean){const g={hip:[0,.04,.85],lean,twist:.18,hr:[.12,.40,1.24],wd:BD,hl:shieldy(m)?[-.14,.34,1.20]:kk(m)==='dual'?[-.30,.30,1.00]:[-.02,.30,1.16],sn:shieldy(m)?[0,1,.1]:[-.2,.6,-.77]};
  return play(m,'c_bind',[[.16,g,1],[dur*.5,{...g,lean:lean+.07,twist:.24,hip:[0,.09,.82]},0],[dur,{...g,lean:lean+.02},0],[dur+.14,{},0]],{mine:1,locked:1,guarding:1,Ti:.26,con:{k:'weapon',C,d:BD,r:W[m.w].L*.36,hold:dur-.26}})}
EX.bind=function*(S){const{a,b,d}=S;const p=lead(S);if(!p)return;const[x,y]=p;yield*near(S,engage(S),1.5,1.1);
  const r=blow(S,x,y,{ln:'H',quick:0,how:R()<.9?'parry':null,mul:.2});if(!r)return;yield r.t;if(r.how==='hit'||r.how==='dodge'){yield .5;return}accent(S,r,1);
  const dur=min(1.5,rr(...S.C.bindT)),BC=[(a.x+b.x)/2,(a.y+b.y)/2,1.42*km(S)];S.ok=1;bindPose(a,dur+.2,BC,.20);bindPose(b,dur+.2,BC,.20);if(R()<.5)note('The blades bind.');
  S.fix=1;S.wantT=1.32*km(S);S.wv=2.2;S.spin=Clash.only.spin??(R()<.5?1:-1)*rr(.45,.9)*(S.tr===3?1:.6);const c0=[(a.x+b.x)/2,(a.y+b.y)/2],sa=F.leverage(a),sb=F.leverage(b),bw=R()<sa/(sa+sb)?a:b,gain=(bw===a?1:-1)*max(.12,abs(sa-sb)/(sa+sb));S.bindW=d.bindW=bw;/*bind winner: decided once, shown by impact.js, used by breakBind*/let ph=R()*6,dr=0;
  S.tick=dt=>{ph+=dt;dr+=gain*dt*.35;const push=sin(ph*2.4)*.10+sin(ph*.9)*.06+dr;d.cx=c0[0]+cos(d.ang)*push;d.cy=c0[1]+sin(d.ang)*push;BC[0]=(a.x+b.x)/2;BC[1]=(a.y+b.y)/2;BC[2]=(1.40+.06*sin(ph*4.3))*km(S);
    if(R()<dt*7)F.sparks(BC,d.ang+PI/2,2);if(R()<dt*5)for(const m of[a,b])F.jolt(m,{0:rr(-.25,.25),2:rr(-.4,.4)})};
  yield dur*.55;if(hurtNow(a)||hurtNow(b))return;
  if(Clash.only.corps??(S.tr>=2&&R()<.4)){yield*corps(S,BC);return}
  yield dur*.45;S.tick=null;S.fix=0;S.spin=0;S.ok=0;yield*breakBind(S)}
function* corps(S,BC){const{a,b,d}=S;S.cor=1;S.fix=0;S.tick=null;S.spin=0;S.wantT=.90*km(S);S.wv=1.1;const dur=rr(1.0,1.8),CD=[.08,.10,.99];if(R()<.6)note('Hilt to hilt.');
  for(const m of[a,b]){const g={hip:[0,.02,.84],lean:.14,twist:.10,hr:[.04,.32,1.24],wd:CD,hl:shieldy(m)?[-.10,.36,1.24]:[-.06,.30,1.26],sn:shieldy(m)?[0,1,.1]:[-.2,.6,-.77],hp:-.10};play(m,'c_corps',[[.3,g,0],[dur*.5,{...g,lean:.18,hip:[0,.04,.82]},0],[dur,{...g,lean:.15},0],[dur+.1,{},0]],{mine:1,locked:1,guarding:1,Ti:.3,con:{k:'weapon',C:BC,d:CD,r:.11,hold:dur-.3}})}
  let ph=0;S.ok=1;S.tick=dt=>{ph+=dt;BC[0]=(a.x+b.x)/2;BC[1]=(a.y+b.y)/2;BC[2]=mix(BC[2],1.36*km(S),min(1,dt*4));if(R()<dt*8)for(const m of[a,b])F.jolt(m,{0:rr(-.35,.35),2:rr(-.6,.6),5:rr(-.2,.2)});if(R()<dt*3)F.sparks(BC,d.ang+PI/2,1)};
  yield dur;S.tick=null;S.ok=0;spring(S);yield .7}
const mix=(x,y,t)=>x+(y-x)*t;
function* breakBind(S){const{a,b}=S,sa=F.leverage(a),sb=F.leverage(b),w=S.bindW&&!S.bindW.dead?S.bindW:R()<sa/(sa+sb)?a:b,l=other(S,w),dir=at2(l.y-w.y,l.x-w.x);S.bindW=null;if(S.d)S.d.bindW=null;
  const lost=R()<.025&&F.disarm(l);/* the wrench is his reaction: nothing else may play over it */
  const z={shove:1,kick:1,elbow:kk(w)==='two'||shieldy(w)?0:1,pommel:kk(w)==='spear'?0:1,spin:1,bash:shieldy(w)?2:0},k=Clash.only.brk||pick(z);let T=.24;
  if(k==='spin'&&!lost){const s=R()<.5?1:-1;play(l,'c_spinout',[[.12,{hip:[0,0,.84],lean:.12,twist:-.35,hr:[.52,.10,1.22],wd:[.85,.3,.3]},1],[.36,{hip:[0,0,.88],lean:.04,twist:.2,hr:[.48,.12,1.30],wd:[.6,.4,.6]},0],[.62,{},0]],{mine:1,whirl:s*TAU,wt:.46});F.shove(l,dir+s*.9,.95);S.wantT=engage(S)+.8;S.wv=2;yield .75;return}
  if(k==='kick')play(w,'c_kick',[[.12,{lean:-.06,twist:.15,hip:[0,-.04,.94],hr:[.42,.05,1.35],wd:[.3,.3,.9]},1],[.24,{lean:-.34,twist:-.10,hip:[0,.10,.95],hl:[-.4,.2,1.2]},2],[.42,{lean:-.10,hip:[0,.06,.93]},0],[.7,{},0]],{mine:1,kick:.92,Ti:.24,face:dir});
  else if(k==='shove')play(w,'c_shove',[[.10,{lean:-.04,hip:[0,-.03,.90],hr:[.20,.24,1.24],hl:[-.18,.24,1.24]},1],[.22,{lean:.30,hip:[0,.16,.86],hr:[.24,.54,1.18],hl:[-.20,.55,1.34],wd:[-.90,.10,.40]},2],[.6,{},0]],{mine:1,face:dir}),T=.22;
  else if(k==='elbow')play(w,'c_elbow',[[.12,{twist:.55,hl:[-.48,.0,1.42],lean:.05},1],[.24,{twist:-.50,hl:[.02,.46,1.56],lean:.26,hip:[0,.14,.88]},2],[.40,{twist:-.4,hl:[.06,.40,1.50]},0],[.7,{},0]],{mine:1,face:dir});
  else if(k==='pommel')play(w,'c_pommel',[[.12,{hr:[.36,-.10,1.0],wd:[.55,.10,.83],twist:-.3},1],[.24,{hr:[.14,.50,1.42],wd:[.05,-.45,-.89],lean:.24,twist:.35,hip:[0,.14,.86]},2],[.40,{hr:[.14,.46,1.40],wd:[.05,-.45,-.89]},0],[.75,{},0]],{mine:1,face:dir});
  else play(w,'c_bash',[[.12,{hl:[-.34,.06,1.16],sn:[-.1,1,.05],twist:.45,lean:-.05},1],[.24,{hl:[-.06,.58,1.28],sn:[0,1,.1],twist:-.45,lean:.30,hip:[0,.18,.86]},2],[.6,{},0]],{mine:1,face:dir});
  S.ok=1;yield T;if(F.mode==='duel')F.shake(.25);if(lost);else if(k==='elbow'||k==='pommel')snap(l,dir,.42);else reel(l,dir,k==='kick'?1.0:k==='bash'?.9:.8);if(k==='kick')F.dust([l.x,l.y,.1],4);
  S.wantT=engage(S)+.4;S.wv=2;yield .24;S.ok=0;const r=blow(S,w,l,{quick:1,mul:1,bonus:.16,acc:1});if(!r)return;yield r.t;if(r.how!=='hit')accent(S,r,1);yield .45}
/* spinning disengage: he turns a cut, spins right out of distance, and comes back in with a spinning cut */
EX.spin=function*(S){const p=lead(S,ONEK);if(!p)return;const[x,y]=p;yield*near(S,engage(S),1.5,1.1);
  let r=blow(S,y,x,{quick:1,fl:1,mul:.3});if(!r)return;yield r.t;if(r.how==='hit'){yield .5;return}yield .04;
  const s=R()<.5?1:-1,dir=at2(x.y-y.y,x.x-y.x);play(x,'c_spinout',[[.12,{hip:[0,0,.84],lean:.12,twist:-.35,hr:[.52,.10,1.22],wd:[.85,.3,.3]},1],[.36,{hip:[0,0,.88],lean:.04,twist:.2,hr:[.48,.12,1.30],wd:[.6,.4,.6]},0],[.62,{},0]],{mine:1,whirl:s*TAU,wt:.46});
  F.shove(x,dir+s*.8,.85);S.wantT=engage(S)+.7;S.wv=2;yield .52;
  r=blow(S,x,y,{name:master(x)&&R()<.5?'c_spincut':'spin',quick:0,mul:.6,acc:1});if(!r)return;yield r.t;if(r.how==='hit'){yield .5;return}accent(S,r,1.2);
  for(let i=0,k=ri([2,4]),[u,v]=[y,x];i<k;i++,[u,v]=[v,u]){yield gapT(i/k,0);const q=blow(S,u,v,{quick:1,fl:1,mul:i===k-1?.6:.25,mute:R()<.6});if(!q)return;yield q.t;if(q.how==='hit'){yield .5;return}}}
/* leap in: from out of distance, a leaping cut from high; caught high with a crash; an answer at once */
EX.leap=function*(S){const p=lead(S,notSpear);if(!p)return;const[x,y]=p;yield*near(S,engage(S)+.85,1.8,1.3);
  const r=blow(S,x,y,{name:master(x)&&R()<.55&&okMove(x,'c_vault')?'c_vault':okMove(x,'leap')?'leap':null,ln:'H',quick:0,mul:.7,dodge:.18,acc:1});if(!r)return;yield r.t;if(r.how==='hit'){yield .6;return}accent(S,r,1.6);if(r.how!=='dodge')F.shove(x,r.dir+PI,.45);
  yield .1;for(let i=0,k=ri([1,3]),[u,v]=[y,x];i<k;i++,[u,v]=[v,u]){const q=blow(S,u,v,{quick:1,fl:1,mul:i===0?.6:.3,mute:i>0});if(!q)return;yield q.t;if(q.how==='hit'){yield .5;return}yield gapT(.5,0)}}
/* a low sweep, jumped over; the jumper answers from above as he lands */
function hop(y,t,dir){if(t<.22)return;play(y,'dodge',[[t-.22,{hip:[0,0,.76],lean:.22,hr:[.42,.1,1.3]},0],[t-.03,{hip:[0,0,.86],air:.48,lean:.10,hl:[-.46,.24,1.30],hr:[.50,.10,1.44],wd:[.3,.4,.85]},1],[t+.14,{hip:[0,0,.86],air:.40,lean:.12},0],[t+.30,{air:0,hip:[0,0,.76],lean:.20},2],[t+.55,{},0]],{Ti:t,kd:'hop',face:dir,mine:1})}
function duck(y,t,dir){if(t<.16)return;play(y,'dodge',[[t-.16,{},0],[t-.02,{hip:[0,.06,.58],lean:.58,hp:-.28,hl:[-.26,.40,1.0],hr:[.42,.14,.84],wd:[.4,.6,-.3]},1],[t+.16,{hip:[0,.06,.58],lean:.52,hp:-.2},0],[t+.45,{},0]],{Ti:t,kd:'duck',face:dir,mine:1})}
EX.sweep=function*(S){const p=lead(S);if(!p)return;const[x,y]=p;yield*near(S,engage(S),1.5,1.1);
  const r=blow(S,x,y,{ln:'L',quick:R()<.5?1:0,how:R()<.12+.3*max(0,x.skill-y.skill)?'hit':'dodge'});if(!r)return;if(r.how==='dodge')hop(y,r.t,at2(x.y-y.y,x.x-y.x));yield r.t;if(r.how==='hit'){yield .5;return}
  yield .16;const q=blow(S,y,x,{ln:'H',quick:1,mul:.7,bonus:.04,acc:1});if(!q)return;yield q.t;if(q.how==='hit'){yield .5;return}accent(S,q,1);yield .1;
  const u=blow(S,x,y,{quick:1,fl:1,mul:.3});if(u){yield u.t;if(u.how==='hit'){yield .5;return}}yield .15;if(R()<.6){spring(S);yield .5}}
/* a flat cut at the head, ducked; the ducking man rips up from the crouch */
EX.duck=function*(S){const p=lead(S,ONEK);if(!p)return;const[x,y]=p;yield*near(S,engage(S),1.5,1.1);
  const r=blow(S,x,y,{name:one(['neck','zwerch','c_whip','haymaker'].filter(n=>okMove(x,n))),quick:1,how:R()<.1+.3*max(0,x.skill-y.skill)?'hit':'dodge'});if(!r)return;if(r.how==='dodge')duck(y,r.t,at2(x.y-y.y,x.x-y.x));yield r.t;if(r.how==='hit'){yield .5;return}
  yield .06;const q=blow(S,y,x,{name:okMove(y,'c_upcut')?'c_upcut':null,ln:'L',quick:1,mul:.8,bonus:.05,acc:1});if(!q)return;yield q.t;if(q.how==='hit'){yield .5;return}accent(S,q,1);
  yield gapT(.5,0);const u=blow(S,x,y,{quick:1,fl:1,mul:.3});if(u){yield u.t;if(u.how==='hit'){yield .5;return}}yield .15;if(R()<.6){spring(S);yield .5}}
/* high-low-high: one man runs a combination on three lines, the last one hard; then the answer */
EX.hilo=function*(S){const p=lead(S);if(!p)return;const[x,y]=p,L=one([['H','L','H'],['L','H','T'],['H','M','L'],['M','H','L','H']]);yield*near(S,engage(S),1.5,1.1);
  for(let i=0;i<L.length;i++){const last=i===L.length-1,r=blow(S,x,y,{ln:L[i],quick:1,fl:1,mul:last?.75:.3,acc:last});if(!r)return;yield r.t;if(r.how==='hit'){yield .5;return}if(last)accent(S,r,1);yield rr(.05,.09)}
  const q=blow(S,y,x,{quick:1,mul:.6});if(q){yield q.t;if(q.how==='hit')yield .5}}
/* feint, feint, strike */
function feintClip(x,n){const q=A[n];if(!q||!q.wind)return .2;play(x,'c_feint',[[.13,F.tame(q.wind,.55),1],[.27,{},2]],{mine:1,rate:45});return .27}
function twitch(y,s){play(y,'c_twitch',[[.10,{hr:[.34-.16*s,.26,1.30],wd:[-.18*s,.20,.96],lean:-.04,hip:[0,-.03,.90]},1],[.32,{},0]],{soft:1,mine:1,rate:30})}
EX.feint=function*(S){const p=lead(S);if(!p)return;const[x,y]=p;yield*near(S,engage(S),1.5,1.1);
  const f1=choose(x,{}),e1=lineOf(f1);let t=feintClip(x,f1);yield .08;twitch(y,e1&&e1[2]==='l'?-1:1);yield t-.06;
  const f2=one((V[kk(x)]||VB).filter(e=>!A[e[0]]||!A[e[0]].wpn||self.Arms&&Arms.on&&A[e[0]].wpn.includes(x.w)))[0]/*lead r9: no other weapon's feint*/,r=blow(S,x,y,{feint:A[f2]&&A[f2].wind?f2:null,ln:e1&&e1[1]==='H'?'L':'H',quick:1,mul:1,bonus:.10,acc:1});if(!r)return;yield r.t;if(r.how==='hit'){yield .5;return}accent(S,r,1);
  for(let i=0,k=ri([1,3]),[u,v]=[y,x];i<k;i++,[u,v]=[v,u]){yield gapT(.4,0);const q=blow(S,u,v,{quick:1,fl:1,mul:.3,mute:i>0});if(!q)return;yield q.t;if(q.how==='hit'){yield .5;return}}}
/* he turns his back on purpose; the cut at his back meets his blade laid over his shoulder; he comes the rest of the way round cutting */
function backParry(y,x,t,s){const c0=x.clip,C=c0&&c0.con&&c0.con.C;if(!C)return false;const away=at2(x.y-y.y,x.x-y.x)+PI,hi=A[c0.name]&&A[c0.name].h==='head',
  d=hi?[-1,.05,.18]:[.16*s,-.10,-.98],r=hi?.34:.30,hold={hip:[0,-.02,.88],lean:.14,twist:-.1*s,hy:.95*s,hp:-.05,hr:hi?[.30,-.36,1.62]:[.30*s,-.36,1.58],wd:d};
  play(y,'parry',[[max(0,t-.2),{hy:.8*s},0],[t,hold,1],[t+.2,hold,0],[t+.4,{hy:.6*s},0]],{Ti:t,face:away,con:{k:'weapon',C,d,r,hold:.06},mine:1});return true}
EX.back=function*(S){const fit=m=>notSpear(m)&&!shieldy(m)&&master(m);const p=lead(S);if(!p)return;let[x,y]=p;if(!fit(y))[x,y]=[y,x];if(!fit(y))return;
  yield*near(S,engage(S),1.5,1.1);let r=blow(S,x,y,{quick:1,fl:1,how:'parry'});if(!r)return;yield r.t+.03;
  const s=kk(y)==='blade'||kk(y)==='dual'?(R()<.5?1:-1):1,away=at2(x.y-y.y,x.x-y.x)+PI;
  play(y,'c_turn',[[.10,{hip:[0,0,.86],lean:.10,hr:[.46,.1,1.28]},1],[.30,{hip:[0,0,.90],lean:.04,hy:.9*s},0],[.9,{hy:.9*s},0]],{mine:1,whirl:s*PI,wt:.26,face:away});yield .14;
  r=blow(S,x,y,{name:one(['over','neck','over','right','cleave','sweep'].filter(n=>okMove(x,n))),quick:1,how:'parry',acc:1});if(!r)return;backParry(y,x,r.t,s);yield r.t;accent(S,r,1.3);yield .14;
  r=blow(S,y,x,{name:s>0?(okMove(y,'neck')?'neck':okMove(y,'sweep')?'sweep':null):'back',quick:1,mul:.7,bonus:.06,acc:1});if(!r)return;const c=y.clip;if(c){c.whirl=s*PI;c.wt=min(.22,max(.08,c.Ti-.07))}yield r.t;if(r.how==='hit'){yield .5;return}accent(S,r,1);
  yield gapT(.5,0);const u=blow(S,x,y,{quick:1,fl:1,mul:.3});if(u){yield u.t;if(u.how==='hit')yield .5}}
/* both swing at once: the blades crash together between them and both are thrown back */
EX.meet=function*(S){const{a,b,d}=S,ra=W[a.w].r*.9*a.k,rb=W[b.w].r*.9*b.k,DD=[-.45,.62,.64],fa=(.40+.62*ra/a.k)*a.k,fb=(.40+.62*rb/b.k)*b.k;yield*near(S,fa+fb+.5,1.5,1.2);
  const D=gap(a,b),la=clamp((D-fa-fb)/2,-.2,.8),u=[(b.x-a.x)/D,(b.y-a.y)/D],C=[a.x+u[0]*(la+fa),a.y+u[1]*(la+fa),1.48*km(S)],Ti=rr(.34,.40);
  for(const m of[a,b]){const k=kk(m),w=(A[k==='two'?'sweep':'neck']||A.right).wind,r=m===a?ra:rb,L=[0,(m===a?fa:fb)/m.k,1.48],hd=[L[0]-DD[0]*r/m.k,L[1]-DD[1]*r/m.k,L[2]-DD[2]*r/m.k];
    play(m,'c_meet',[[Ti*.6,F.tame(w,1.1),1],[Ti,{hr:hd,wd:DD,lean:.22,twist:.18,hip:[0,.12,.86]},2],[Ti+.10,{hr:[hd[0]+.12,hd[1]-.10,hd[2]+.12],wd:[.1,.4,.9],lean:.02,twist:-.2,hip:[0,-.04,.90]},1],[Ti+.5,{},0]],{mine:1,Ti,con:{k:'weapon',C,d:DD,r,hold:.04},lunge:la,lt:.22,face:at2((m===a?b:a).y-m.y,(m===a?b:a).x-m.x),swing:1,heavy:1})}
  a.stam=max(.1,a.stam-.06);b.stam=max(.1,b.stam-.06);Clash.stat.blows+=2;yield Ti;
  const dir=at2(b.y-a.y,b.x-a.x),q={n:'c_meet',h:'body',s:1,heavy:1};F.sparks(C,dir+PI/2,20);PLUG.clash?.(a,b,q,'parry',C,dir,1.5);F.jolt(a,{0:-1.2,2:-2});F.jolt(b,{0:-1.2,2:-2});F.shove(a,dir+PI,.32);F.shove(b,dir,.32);
  if(F.mode==='duel'){F.hold=max(F.hold,.07);F.shake(.45)}note('The blades crash together.');yield .45;if(R()<.5){spring(S);yield .5}}
/* the decisive moment: a last flurry, a blow that smashes his guard open, and the finishing cut, slowed */
function broken(m,dir){const sh=shieldy(m);play(m,'c_broken',[[.08,{hr:[.70,-.20,1.40],wd:[.80,-.40,.45],twist:.6,lean:-.25,hip:[0,-.12,.90],hl:sh?[-.66,-.06,1.12]:[-.52,.15,1.2],sn:sh?[-.9,.25,.2]:undefined,hp:-.15},1],[.50,{hr:[.62,-.10,1.20],wd:[.7,-.2,.6],twist:.4,lean:-.15,hip:[0,-.08,.88]},0],[.85,{},0]],{mine:1});F.shove(m,dir,.36)}
EX.climax=function*(S){const{a,b}=S;S.clx++;const ia=init(a)**1.5*(kr(b,a)?2.5:1),ib=init(b)**1.5*(kr(a,b)?2.5:1),w=R()<ia/(ia+ib)?a:b,l=other(S,w);yield*near(S,engage(S),1.5,1.1);
  let x=R()<.6?w:l,y=other(S,x);const n=ri([4,7]);for(let i=0;i<n;i++){const r=blow(S,x,y,{quick:1,fl:1,mul:.15,mute:R()<.6});if(!r)return;yield r.t;if(r.how==='hit'){yield .5;return}[x,y]=[y,x];yield gapT(i/n,0)*.8}
  const r=blow(S,w,l,{ln:'H',quick:0,how:shieldy(l)?'shield':'parry',acc:1});if(!r)return;yield r.t;accent(S,r,1.8);S.ok=1;broken(l,r.dir);yield .14;
  const pf=clamp((kr(l,w)?.7:.45)+.6*(init(w)-init(l))/(init(w)+init(l))+S.urge,.25,.95),fin=blow(S,w,l,{ln:R()<.5?'H':'T',quick:1,how:R()<pf?'hit':guardHow(l,{h:'body'}),acc:1,fin:1});S.ok=0;if(!fin)return;if(w.clip)w.clip.cFin=1;
  if(F.mode==='duel')globalThis.Feel?.push(.05,fin.t+.25);/* the eye is drawn in while he winds up, not after it has landed */
  if(F.mode==='duel'&&S.slow<2&&fin.t>.14){yield fin.t-.12;F.slowmo(.85,.22);S.slow++;Clash.stat.slow++;yield .12}else yield fin.t;if(fin.how!=='hit')accent(S,fin,1.6);yield .7}

/* ---------- hooks ---------- */
/* a long set piece only while the two are alone: when a third man closes in, the engine fights the crowd as before */
const alone=(d,S)=>{if(F.mode==='duel')return true;if((S.ct-=1)>0)return S.al;S.ct=20;const{a,b}=d;let n=0;for(const e of F.men)if(e!==a&&e!==b&&!e.dead&&!e.see&&!e.shoots&&(gap(e,a)<3.6||gap(e,b)<3.6))n++;return S.al=n===0};
const o0=PLUG.duel0;PLUG.duel0=(d,dt)=>{if(o0&&o0(d,dt))return true;const tr=tier(d.a,d.b);let S=d.myClash;
  if(!tr){if(S){d.myClash=null;d.cho=0}return false}if(!S||S.tr!==tr)S=d.myClash=init0(d,tr);
  if(!alone(d,S)){if(d.cho){stop(S);d.cho=0}S.t+=dt;return false}d.cho=1;wrapSay();drive(d,S,dt);return true};
/* the finishing cut of a climax goes in with everything behind it */
const od=PLUG.dmg;PLUG.dmg=(a,d)=>(od?od(a,d):1)*(a.clip&&a.clip.cFin?1.45:1);
/* at our pace the plain blow-by-blow lines would flood the log: most flurry blows stay quiet */
let mute=-1;const ol=PLUG.land;PLUG.land=(a,d,q,how,du)=>{if(a.clip&&a.clip.cMute&&how!=='hit')mute=F.T;return ol?ol(a,d,q,how,du):undefined};
function wrapSay(){const h=F.hooks;if(!h.say||h.say.cWrap)return;const s0=h.say,f=s=>{if(mute===F.T){mute=-1;return}return s0(s)};f.cWrap=1;h.say=f}
})();
