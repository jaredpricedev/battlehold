/* How the ranks differ in a fight. Recruits are clumsy and afraid, veterans are the textbook (the plain engine), legends are calm
   and can hold off several men. A gifted man has his own way of standing long before he knows what he is.
   Other files add to GUARD, GIFT, MOVE_LIKE and CLIPS below. */
const Ranks=(()=>{
const F=Fight,{PLUG,A,R,rr,mix,clamp,sm,ang,over,gap,busy,play,kindOf}=F,B=Body,{HX,HY,HZ,LEAN,ROLL,TWIST,HYAW,HPIT,HL,HR,WD,SN}=B;
const green=m=>m.st===0&&!m.gift&&!m.shoots,master=m=>m.st===2||!!m.awake,gifted=m=>!!m.gift;
/* guards: absolute poses per weapon kind (blade, axe, spear, two, dual). A function gets the textbook pose (30 numbers) and returns changes */
const GUARD={
 green:{_:[g=>({hip:[0,-.05,.83],lean:g[LEAN]+.16,hp:.16,twist:g[TWIST]*1.35,hr:[g[HR]+.06,g[HR+1]-.04,g[HR+2]+.07],hl:[g[HL]+.07,g[HL+1]+.05,g[HL+2]+.11]})]},
 cower:{_:[g=>({hip:[0,-.16,.80],lean:-.06,hp:.10,twist:-.30,hr:[.34,.02,1.16],hl:[-.10,.48,1.30]})]},
 master:{blade:[{hip:[0,0,.95],lean:-.03,twist:-.06,hr:[.42,.14,.84],wd:[.24,.78,-.58],hl:[-.36,.18,1.00],sn:[-.55,.83,0]},{hip:[0,0,.95],lean:-.04,twist:-.10,hr:[.30,.12,1.28],wd:[.20,-.60,.77],hl:[-.35,.20,1.00],sn:[-.5,.86,0]}],
  spear:[{hip:[0,0,.95],lean:-.03,twist:-.10,hr:[.33,.12,1.00],wd:[-.06,.72,.69],hl:[-.36,.18,1.0],sn:[-.55,.83,0]},{hip:[0,0,.95],lean:-.02,twist:-.05,hr:[.36,.12,.94],wd:[.05,.93,-.36],hl:[-.36,.18,1.0],sn:[-.55,.83,0]}],
  two:[{hip:[0,0,.95],lean:-.04,twist:-.12,hr:[.24,.14,1.24],wd:[.18,-.64,.75]},{hip:[0,0,.94],lean:-.02,twist:-.20,hr:[.28,.18,.86],wd:[.26,.70,-.66]}],
  dual:[{hip:[0,0,.95],lean:-.03,twist:0,hr:[.43,.12,.86],wd:[.30,.74,-.60],hl:[-.43,.12,.86],sn:[-.30,.74,-.60]}]}};
GUARD.master.axe=GUARD.master.blade;
/* one entry per gift: guard (same shape as above), pose(m,P,T,w) for small living motion, move (name of his signature blow), say */
const GIFT={
 sight:{guard:{_:[g=>({hip:[0,0,.95],lean:-.05,hp:-.06,roll:.08,hr:[g[HR],g[HR+1],Math.max(.84,g[HR+2]-.22)],hl:[g[HL]-.06,g[HL+1]-.08,g[HL+2]-.14]})]}},
 thunder:{guard:{_:[g=>({hip:[0,0,.86],lean:.16,twist:-.46,hr:[.40,-.10,1.62],wd:[.16,-.66,.73]})]}},
 rise:{guard:{_:[g=>({hip:[0,0,.93],lean:-.04,hp:-.14,hl:[g[HL]-.12,g[HL+1]-.06,g[HL+2]-.08]})]}},
 wind:{guard:{_:[g=>({hip:[0,0,.955],lean:-.02})]},pose:(m,P,T,w)=>{P[HZ]+=.022*w*Math.sin(T*8.5+m.ph);P[ROLL]+=.05*w*Math.sin(T*4.2+m.ph)}},
 heart:{guard:{_:[g=>({hip:[0,0,.955],lean:0,hp:-.10,hr:[.36,.10,1.64],wd:[.10,.20,.97],hl:[g[HL],g[HL+1]+.08,g[HL+2]+.05]})]}},
 still:{guard:{_:[g=>({hip:[0,0,.945],lean:0,twist:0,hp:.04,hr:[.15,.34,1.08],wd:[0,.10,.995]})]}},
 hands:{guard:{_:[g=>({hip:[0,0,.93],lean:.02})]},pose:(m,P,T,w)=>{const u=((T*.42+m.ph)%1)*2.4;if(u<1&&w>.3){const a=u*Math.PI*2,c=Math.cos(a),s=Math.sin(a),y=P[WD+1],z=P[WD+2];P[WD+1]=y*c-z*s;P[WD+2]=y*s+z*c}}},
 gap:{guard:{_:[g=>({hip:[0,0,.92],lean:.02,twist:-.16,hr:[.20,.36,1.38],wd:[-.05,1,.05]})]}}};
const CLIPS={stumble:[s=>[[.16,{lean:.74,hip:[0,.16,.76],hl:[-.46,.40,.92],hr:[.50,.34,.80],hp:-.25,twist:.3*s},1],[.50,{lean:.52,hip:[.04*s,.06,.72],hl:[-.50,.30,.90],hr:[.52,.26,.86]},0],[.92,{},0]]],waver:[[[.18,{lean:-.18,hip:[0,-.16,.84],hl:[-.10,.50,1.34],hr:[.36,.02,1.2],hp:.1},1],[.6,{lean:-.12,hip:[0,-.12,.83],hl:[-.12,.48,1.32],hy:.3},0],[.95,{},0]]]};
const FLASH=['Nobody taught him that.','Where did he learn that?','That was no recruit\'s blow.','The old hands stop and look.','He does not seem to know how he did it.','Remember that one\'s name.'];
/* ---- guards ---- */
const cache=new WeakMap(),pickG=(set,kind,i,g,key)=>{const L=set[kind]||set._;if(!L)return g;const n=i%L.length,k=key+kind+n;let c=cache.get(g);if(!c)cache.set(g,c={});return c[k]||(c[k]=over(g,typeof L[n]==='function'?L[n](g):L[n]))};
PLUG.guard=(m,g)=>{if(!m.fight||m.shoots&&!m.side||m.w==='')return g;const k=kindOf(m);if(m.gift&&GIFT[m.gift])return pickG(GIFT[m.gift].guard,k,m.g,g,m.gift);if(m.st===2)return pickG(GUARD.master,k,m.g,g,'M');if(m.st===0)return m.awe>F.T?pickG(GUARD.cower,k,m.g,g,'C'):pickG(GUARD.green,k,m.g,g,'G');return g};
PLUG.wideness=m=>green(m)?1.22:m.st===2?.70:m.gift?(m.gift==='wind'||m.gift==='still'?.66:.85):1;
/* ---- which blows he knows ---- */
const PLAIN=new Set(['over','right','thrust','low','shigh','slow','bash','kick','tackle','cleave','sweep','haymaker','butt','headbutt','under','rim','shove']);
const crowd=(m,r=2.6)=>{let n=0;for(const e of F.men)if(e.t!==m.t&&!e.dead&&!e.see&&gap(m,e)<r)n++;return n};
PLUG.can=(a,q)=>q.gift?q.gift===a.gift&&(a.awake||a.flashing):q.rank===2?master(a):q.rank===0?green(a):green(a)?PLAIN.has(q.n):true;
PLUG.like=(a,q)=>q.gift?(a.flashing?60:2):q.crowd?(crowd(a)>1?5:.25):1;
/* ---- timing: w wind-up length, r recovery length, big how far he winds up, p how hard the blow is to stop ---- */
const TG={w:1.34,r:1.5,big:1.28,p:-.05},TM={w:.74,r:.70,big:.66,p:.10},TF={w:.66,r:.72,big:.6,p:.22},TV={w:1,r:1,big:1,p:0};
/* now and then a gifted man does something he should not be able to do */
PLUG.begin=(a,d,o)=>{if(a.gift&&!a.awake&&!o.name&&!o.flash&&!(a.nextFlash>F.T)&&R()<.22){o.flash=1;a.flashing=true;a.nextFlash=F.T+rr(3,6);if(F.mode!=='battle'&&R()<.6)F.note(`${a.name}: ${F.one(GIFT[a.gift]?.tell||FLASH)}`)}};
PLUG.time=(a,d,q,o)=>{a.flashing=false;return o.flash?TF:master(a)?TM:green(a)?TG:TV};
PLUG.def=(d,a)=>master(d)?(d.st===2?.05:.12)+(green(a)?.13:0):green(d)?-.05:0;
PLUG.side=d=>master(d)?(d.st===2?.55:.2):1;
PLUG.caught=d=>{const c=d.clip;return master(d)&&!c.weak&&!c.dead&&!c.locked&&(c.t<c.Ti-.10||c.t>c.Ti+.06)};
PLUG.dmg=(a,d)=>(master(a)?(d.st===0?1.35:1.1):green(a)?.80:1);
PLUG.wide=(a,q)=>master(a)&&q.s&&!q.tip&&!q.shield&&!q.kick&&!q.body&&!q.butt&&R()<.55;
PLUG.tough=(d,dmg,a)=>{const c=d.gift==='rise'?.6:d.st===2?.22:master(d)?.42:0;return dmg<1.5&&R()<c};
/* ---- what follows a blow ---- */
PLUG.land=(a,d,q,how,du)=>{if(how!=='hit'&&master(d)&&!d.dead&&!du&&R()<.8)d.rq=[a,F.T];if(how==='dodge'&&green(a)&&!a.dead&&R()<.5){const f=F.one(CLIPS.stumble);play(a,'stumble',f(R()<.5?1:-1),{weak:1});F.shove(a,a.h,.34)}if(how!=='hit'&&(q.heavy||d.gift==='thunder')){}if(a.gift==='thunder'&&!a.awake&&how!=='dodge'&&how!=='hit'&&!q.tip)F.shove(d,a.h,.5)};
PLUG.kill=(a,d)=>{if(!master(a))return;let b=null,bd=2.5;for(const e of F.men)if(e.t!==a.t&&!e.dead&&!e.see){const g=gap(a,e);if(g<bd){bd=g;b=e}if(g<4.6&&green(e)){e.awe=F.T+rr(.9,1.9);if(R()<.55&&!busy(e))play(e,'waver',F.one(CLIPS.waver),{soft:1})}}if(b)a.rq=[b,F.T]};
/* ---- a master deals with everyone around him ---- */
const masters=[];/* the few legends and awake men on the field, listed once a step for every file that asks */
PLUG.tick=(dt,men,T)=>{masters.length=0;for(const m of men)if((m.st===2||m.awake)&&!m.dead&&!m.see&&!m.shoots)masters.push(m);
 for(const m of masters){if(m.dead||m.shoots||!m.fight)continue;const c=m.clip,free=!busy(m)||!c.weak&&!c.dead&&!c.locked&&c.t>c.Ti+.10;
  if(m.rq){const[e,t]=m.rq;if(e.dead||T-t>1.1)m.rq=null;else if(free&&gap(m,e)<F.reachOf(m)+.7){m.rq=null;F.attack(m,e,{quick:1});continue}}
  if(m.duel&&!busy(m)&&R()<dt*1.3){const foe=m.duel.a===m?m.duel.b:m.duel.a;let b=null,bd=F.reachOf(m)+.35;for(const e of men)if(e.t!==m.t&&!e.dead&&!e.see&&e!==foe){const g=gap(m,e);if(g<bd){bd=g;b=e}}if(b)F.attack(m,b,{quick:1})}
  if(R()<dt*2)for(const e of men)if(e.t!==m.t&&green(e)&&!e.dead&&!busy(e)&&!(e.awe>T)&&gap(m,e)<2.9&&Math.abs(ang(Math.atan2(e.y-m.y,e.x-m.x)-m.h))<.6&&R()<.30)e.awe=T+rr(.4,1.1)}};
/* ---- small living motion ---- */
const POSE={green:(m,P,T,w)=>{const f=w*(1.1-m.skill)*(m.awe>F.T?1.7:1),a=T*23+m.ph*7;P[HR]+=Math.sin(a)*.010*f;P[HR+2]+=Math.sin(a*1.3)*.012*f;P[WD]+=Math.sin(a*.9)*.05*f;P[HL+2]+=Math.sin(a*1.1+1)*.010*f;P[HYAW]+=Math.sin(T*1.9+m.ph)*Math.sin(T*.7+m.ph)*.35*w;P[HX]+=Math.sin(T*3.1+m.ph)*.018*w}};
PLUG.pose=(m,P,dt,T)=>{if(!m.fight||m.shoots&&!m.side)return;m.pw=(m.pw||0)+((m.clip?0:1)-(m.pw||0))*Math.min(1,dt*7);const w=m.pw;if(w<.02)return;if(m.gift)GIFT[m.gift]?.pose?.(m,P,T,w);else if(m.st===0)POSE.green(m,P,T,w);else if(m.st===2)POSE.master?.(m,P,T,w)};
/* ---- between blows: the blades touch. Probing taps, beats and pressing, so steel meets steel all through a fight ---- */
const TAPRATE=m=>m.shoots?0:green(m)?.45:master(m)?2.0:1.25,bladed=m=>F.W[m.w]&&!m.shoots;
function tap(d){const{a,b}=d;if(!bladed(a)||!bladed(b)||busy(a)||busy(b))return false;const D=gap(a,b),la=F.W[a.w].L,lb=F.W[b.w].L,rOf=x=>F.W[x.w].L*.62,reach=x=>(.50+.8*rOf(x))*x.k;const gapL=Math.max(0,D-reach(a)-reach(b)+.04);if(gapL>.7||D<1.0)return false;
  const ux=(b.x-a.x)/D,uy=(b.y-a.y)/D,f=(reach(a)+(D-reach(a)-reach(b))*reach(a)/(reach(a)+reach(b)))/D,side=rr(-.12,.12),z=rr(1.18,1.52)*(a.k+b.k)/2,C=[a.x+ux*D*f-uy*side,a.y+uy*D*f+ux*side,z],kind=R()<.25&&(master(a)||master(b))?'press':R()<.5?'beat':'tap';
  const T0=kind==='press'?.30:.20,hold=kind==='press'?rr(.35,.7):.05,dur=T0+hold+.34,lead=R()<.5?a:b;
  for(const m of[a,b]){const s=m===a?1:-1,dd=[-.30,.80,.42+(kind==='press'?.1:0)],r=rOf(m),mine=m===lead,big=kind==='beat'&&mine;
    const key={hip:[0,.06+(kind==='press'?.08:0),.9],lean:.14+(kind==='press'?.12:0),twist:-.18*(mine?1:.4)},wind={hip:[0,-.02,.92],lean:.04,twist:big?-.45:-.2,hr:[.42,.10,1.32],wd:[.30,.30,.90]};
    const c=play(m,kind,[[T0*.55,wind,big?1:0],[T0,key,big?4:2],[T0+hold,{...key,lean:key.lean+.02},0],[T0+hold+.12,{hip:[0,-.04,.91],lean:.02,twist:.15*s},1],[dur,{},0]],{Ti:T0,lunge:gapL*reach(m)/(reach(a)+reach(b)),lt:T0*.8,con:{k:'weapon',C,d:dd,r,hold},face:Math.atan2((m===a?b.y-a.y:a.y-b.y),(m===a?b.x-a.x:a.x-b.x)),soft:0,probe:1});
    if(m===a)c.on=()=>{F.sparks(C,Math.atan2(uy,ux)+Math.PI/2,kind==='beat'?7:4);F.jolt(a,{2:-1.2*s,0:-.3});F.jolt(b,{2:1.2,0:-.3});PLUG.clash?.(lead,lead===a?b:a,{n:kind,tap:1,s:0,h:'body'},'parry',C,Math.atan2(uy,ux),kind==='beat'?.6:.3);if(kind==='beat'&&R()<.45){const v=lead===a?b:a;d.q=[lead,v,{quick:1,edge:-.10}]}}}
  d.t=Math.max(d.t,.15);return true}
const od=PLUG.duel;PLUG.duel=(d,dt,D)=>{if(od&&od(d,dt,D))return true;if(d.cho||d.q||d.t<.22||F.mode==='battle'&&R()<.6)return false;const r=(TAPRATE(d.a)+TAPRATE(d.b))/2;if(R()<dt*r)tap(d);return false};
/* shows his hand against the air: used at the muster */
function show(m){if(busy(m))return;const k=kindOf(m),g=m.gift&&R()<.45;m.flashing=g;const z={};for(const n in A){const q=A[n];if(q.k&&!q.k.includes(k)||q.sh&&!F.shieldy(m)||q.shield||q.kick||q.body||q.dirt||!q.end||!q.cd||q.off||q.both||q.skill>m.skill||!PLUG.can(m,q))continue;z[n]=q.w*(q.gift?60:1)*(F.STYLES[m.style]?.like[n]??1)}m.flashing=false;const n=F.pick(z),q=A[n];if(!q)return;
  const t=g?TF:master(m)?TM:green(m)?TG:{w:1,r:1,big:1},Tw=.40*(q.tw||1)*t.w*(q.fast||1)+(q.turn?.16:0),Ti=Tw+.15,h=F.tame(q.wind,t.big),keys=[[Tw,h,1],[Ti,{...q.hit,hr:q.end.hr,wd:q.cd,ed:q.ed},2],[Ti+.13,{...q.end,ed:q.ed},1],[Ti+.13+.14*t.r,{...q.end,ed:q.ed},0]];if(green(m)&&R()<.5){const s=F.one(CLIPS.stumble)(R()<.5?1:-1);for(const[a,p,e]of s)keys.push([Ti+.27+a,p,e])}else keys.push([Ti+.13+.5*t.r,{},0]);
  play(m,'show',keys,{Ti,swing:!q.tip&&!q.butt,lunge:.22,lt:.2,turn:q.turn?1:0,face:m.hh,heavy:q.heavy,gold:g})}
/* waiting men: recruits fidget, legends do not */
const NERVES=[[[.3,{hp:.30,hl:[-.10,.30,1.06],hr:[.14,.28,1.04],lean:.10},0],[.9,{hp:.34,hl:[-.06,.28,1.10],hr:[.10,.28,1.08],lean:.12},0],[1.3,{},0]],[[.25,{hy:.75,twist:.2},1],[.7,{hy:.8,twist:.2},0],[.95,{hy:-.7,twist:-.1},1],[1.5,{hy:-.7,twist:-.1},0],[1.9,{},0]],[[.3,{hip:[.07,0,.93],roll:.08},0],[.6,{hip:[-.07,0,.93],roll:-.08},0],[.9,{hip:[.07,0,.93],roll:.08},0],[1.2,{hip:[-.07,0,.93],roll:-.08},0],[1.6,{},0]]],
 CALM=[[[.8,{hy:.45,hp:-.04},0],[2.2,{hy:.45,hp:-.04},0],[3,{},0]],[[.9,{hy:-.40},0],[2.4,{hy:-.40},0],[3.2,{},0]]];
PLUG.amb=m=>m.shoots?null:m.st===2||m.awake?CALM:green(m)&&R()<.6?NERVES:null;
return{masters,show,tap,GUARD,GIFT,CLIPS,POSE,FLASH,PLAIN,master,green,crowd,TG,TM,TF}})();
