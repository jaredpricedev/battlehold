/* poise.js - poise and frame data.
   POISE: every man has poise. Rank, build, armour, style, shield and breath set how much; blows that land and heavy blows that are blocked spend it;
   it comes back fast when nobody is pressing him. Spent poise shows on the body (no bars): the guard opens, he sways, the blade tip drops,
   he gives half a step. Break it and he staggers through react.js's directed reactions (we only build the same `rx` record react.js reads and start
   the engine's 'stagger' clip; react.js swaps it for the clip that fits the blow). A legend shrugs a recruit's light blows (a flinch at most),
   two-handers break guards, a shield man has more poise while he is guarding, a tired man has less.
   FRAME DATA: Fight.FRAMES[blow] = startup / active / recovery (hit, dodged, blocked) for every blow in Fight.A (the engine's and clash.js's), derived from the
   clip formulas in fight.js attack(); Fight.frames(m,n) scales it to a man; PLUG.keys records what each blow really got (m.frd) and stretches the recovery
   of committed blows (leap, vault, lunge, whirl, tackle...) and shortens it for snaps (flick, thrust). A man caught in recovery can be punished:
   engine duels queue a riposte with a bonus, clash.js exchanges get a better hit chance through PLUG.brain, and brain.js's riposte memory (parriedAt) is set.
   Hooks wrapped: wound, clash, tough, land, keys, def, begin, brain, tick, pose.  Load after press.js, before life.js. */
(()=>{
const F=Fight,B=Body,{PLUG,W,A,R,rr,clamp,mix,shove,toL,kindOf,shieldy}=F,{LEAN,ROLL,HPIT,HL,HR,WD,SN}=B;
const PI=Math.PI,sgn=x=>x<0?-1:1,live=()=>F.mode==='duel'||F.mode==='alone';
const Poise=globalThis.Poise={stat:{br:{},shrug:{},hit:{},pun:{offered:0,taken:0,landed:0},guard:{}},cfg:{base:[34,58,100],regen:.30,regenPressed:.05,calm:.9,half:.55,shrugR:.115,on:1},
  reset(){const s=Poise.stat;s.br={};s.shrug={};s.hit={};s.guard={};s.pun={offered:0,taken:0,landed:0}},of:m=>m.po?m.po.v/cap(m):1};
const bump=(o,k,n=1)=>{o[k]=(o[k]||0)+n};
/* ---------------------------------------------------------------- how much a man has */
const STY={wall:1.15,brawler:1.1,drill:1,duelist:.92,dancer:.86,reaper:1.06,twin:.94};
function init(m){const C=Poise.cfg,st=m.st|0,arm=[1,.74,.60][st]||1,bd=Math.sqrt((m.bk||1)*(m.k||1));
  let mx=C.base[st]*bd*(1+(1-arm)*.5)*(STY[m.style]||1)*(m.awake?1.15:1)*(m.gift==='still'&&m.awake?1.2:1)*(shieldy(m)?1.10:1);
  return m.po={mx,v:mx,t:-9,brk:-9,half:0,fl:0,fs:1,fol:null,verdict:null,vT:-9}}
F.season(init({st:1,sh:null}));
/* what he has right now: a tired or hurt man has less */
const cap=m=>{const p=m.po||init(m);return p.mx*(.62+.38*(m.stam==null?1:m.stam))*(.82+.18*clamp(m.hp/(m.max||1),0,1))};
/* a guard in the air is worth more: shield up, or a man set in a shield block */
const guarding=m=>{const c=m.clip;return !!(c&&(c.guarding||c.name==='block'))};
/* ---------------------------------------------------------------- what a blow costs */
const AR=[.72,1,1.35];
const mass=a=>{const w=W[a.w];return w?w.dmg:1.1};
function cost(a,q,heavyBlock){const bd=.8+.2*Math.sqrt((a.bk||1)*(a.k||1));
  let c=7.5*mass(a)*(AR[a.st|0]||1)*bd*(a.awake?1.15:1)*(1+.25*(a.skill-.5));
  if(q){if(q.heavy)c*=1.7;if(q.tip)c*=.65;if(q.kick||q.shield||q.body)c*=(q.push||1)*1.25*(q.stag?1+q.stag:1);if(q.n==='whirl'||q.n==='sweep')c*=1.1}
  return c}
/* ---------------------------------------------------------------- poise state in, a break out */
function spend(d,c,dir,why,a){const p=d.po||init(d),T=F.T,cp=cap(d);if((d.height||0)>(a?.height||0))c*=.85;if(T<p.brk)c*=.5;p.v-=c;p.t=T;const over=-p.v;
  if(p.v<=0){p.v=.45*cp;p.brk=T+1.35;p.half=1;return Math.max(.01,over/cp)}
  if(p.v/cp<Poise.cfg.half&&!p.half){p.half=1;if(dir!=null&&(!d.clip||!d.clip.weak&&!d.clip.con))shove(d,dir,.10)}/* half a step back */
  return 0}
function frameOf(d,dir){const o=toL(d,[d.x,d.y,0]),p=toL(d,[d.x+Math.cos(dir),d.y+Math.sin(dir),0]);let lx=p[0]-o[0],ly=p[1]-o[1];const l=Math.hypot(lx,ly)||1;return[lx/l,ly/l]}
/* build the record react.js reads (same fields as its own PLUG.wound) and start the engine's stagger: react.js's tick swaps it for the directed clip */
function stagger(d,a,q,dir,f,loc){if(d.dead)return;const c=d.clip;if(c&&(c.react||c.down||c.dead))return;const[lx,ly]=frameOf(d,dir);
  d.rx={T:F.T,dir,f,dmg:0,lx,ly,loc:loc||'body',s:q&&q.s||0,q,a,k0:[d.kx||0,d.ky||0],done:0,poise:1};if(d.clip)d.clip=null;F.stagger(d,dir,.1)}
const say=s=>{if(live()&&F.hooks.say)F.hooks.say(s)};
const cap2=(m,t,k)=>{if(typeof Brain!=='undefined'&&Brain.cap&&live()&&m.duel)Brain.cap(m,t,2,.05,k||'r')};
/* ---------------------------------------------------------------- blows that land */

PLUG.use('wound','poise',10,ow=>(a,d,q,C,dir,dmg)=>{if(ow)ow(a,d,q,C,dir,dmg);if(!Poise.cfg.on||!d||d.dead||!a)return;
  const p=d.po||init(d),cp=cap(d),c=cost(a,q)*(1+clamp((dmg||1)-1,-.5,1)*.25),r=c/cp,before=p.v/cp,pk=a.st+'>'+d.st;
  const over=spend(d,c,dir,'hit',a);bump(Poise.stat.hit,pk);
  if(over){const f=clamp(1.0+over*1.4+(q&&q.heavy?.2:0),1.0,1.7);if(d.rx)d.rx.f=Math.max(d.rx.f,f);p.verdict='break';p.vT=F.T;bump(Poise.stat.br,pk+':hit');if(live()){say(`${d.name||'He'} loses his footing.`);cap2(d,'knocked off balance')}return}
  const light=!(q&&(q.heavy||q.kick||q.body||q.shield||q.trip))&&(dmg||0)<1.6;
  if(light&&before>.5&&p.v/cp>.4&&R()<clamp((Poise.cfg.shrugR-r)/.06,0,1)){p.verdict='shrug';p.vT=F.T;p.fl=1;p.fs=sgn(q&&q.s||R()-.5);bump(Poise.stat.shrug,pk);if(d.rx)d.rx.f=Math.min(d.rx.f,.5);return}
  p.verdict='norm';p.vT=F.T});
/* a shrugged blow is only a jolt (the engine's own 'tough' path); a break must not be shrugged by ranks.js's dice */
const ot=PLUG.tough;PLUG.tough=(d,dmg,a)=>{const p=d.po;if(p&&p.vT===F.T){if(p.verdict==='shrug')return true;if(p.verdict==='break')return false}return ot?ot(d,dmg,a):false};
/* ---------------------------------------------------------------- blows that are blocked */

PLUG.use('clash','poise',10,oc=>(a,d,q,how,C,dir,push)=>{if(oc)oc(a,d,q,how,C,dir,push);if(!Poise.cfg.on||how==='hit'||!d||d.dead||!a||q.tap)return;
  const p=d.po||init(d),hv=q.heavy||push>1.5,two=kindOf(a)==='two';
  let c=cost(a,q)*(hv?.70:.12)*(two?2.8:1);if(how==='shield'){c/=(guarding(d)?1.45:1.2)}else if(how==='off')c*=.8;if(d.clip&&d.clip.react)c*=.6;
  const over=spend(d,c,dir,'block',a),du=a.duel&&a.duel===d.duel?a.duel:null;
  if(!over)return;bump(Poise.stat.br,a.st+'>'+d.st+':block');bump(Poise.stat.guard,how);
  const f=clamp(1.0+over*1.2+(two?.25:0)+(hv?.1:0),1.0,1.6);stagger(d,a,q,dir,f);
  if(d.clip&&d.clip.react&&F.hooks.shake)F.hooks.shake(.4);
  p.verdict='break';p.vT=F.T;p.fol={a,T:F.T};
  if(live()){say(`${a.name||'A blow'} ${how==='shield'?'beats '+(d.name?d.name+"'s":'the')+' shield aside':'knocks '+(d.name?d.name+"'s":'the')+' guard wide'}.`);cap2(d,how==='shield'?'shield beaten wide':'guard broken')}});
/* low poise = open guard: he parries worse (the engine adds this to his chance of defending) */
PLUG.use('def','poise',10,od=>(d,a,q,o)=>{const b=od?od(d,a,q,o):0;const p=d.po;if(!p||!Poise.cfg.on)return b;const f=p.v/cap(d);return f<.55?b-.30*(.55-f)/.55:b});
/* ---------------------------------------------------------------- frame data */
/* fight.js attack(): Tw=(quick?.20:.36)*tw/v, Ts=(tip?.13:.155)/v, Ti=Tw+Ts(+.16 if turn), v=spd*(..)/fast. Keys after Ti: unblocked: end at Ti+.50*x (dodged .68*x), x=heavy?1.35:1; blocked: Ti+.42. */
/* a blocked blow normally recovers in .42s; committed blows add to it (the defender is free .10s after contact, so extra here is the window) */
const RECB=n=>{const q=A[n];let e=0;if(q.heavy)e+=.18;if(q.turn)e+=.10;if(q.far)e+=q.far*.4;if(q.air||n==='leap')e+=.12;if(n==='tackle')e+=.12;if(q.tip&&!q.far)e-=.04;if(q.fast&&q.fast<.9)e-=.06;return clamp(.42+e,.34,.95)};
const RECX=n=>{const q=A[n];let m=1;if(q.heavy)m*=1.12;if(q.turn)m*=1.12;if(q.far)m*=1+q.far*.4;if(q.air||n==='leap')m*=1.1;if(q.tip&&!q.far)m*=.92;if(q.fast&&q.fast<.9)m*=.88;if(q.kick||q.body)m*=1.05;if(n==='tackle')m*=1.2;return clamp(m,.8,1.6)};
function build(){const T=Fight.FRAMES;for(const n in A){const q=A[n];if(!q||!q.wind||!q.end||!q.hit)continue;const fa=q.fast||1,x=q.heavy?1.35:1,tw=q.tw||1,tn=q.turn?.16:0,Ts=(q.tip?.13:.155)*fa,m=RECX(n);
  const su=.36*tw*fa+tn,suQ=.20*tw*fa+tn,ti=su+Ts,tiQ=suQ+Ts,rh=.50*x*fa*m,rd=.68*x*fa*m,rb=RECB(n)*fa;
  T[n]={n,su:+su.toFixed(3),suQuick:+suQ.toFixed(3),ti:+ti.toFixed(3),tiQuick:+tiQ.toFixed(3),act:.08,rec:{hit:+rh.toFixed(3),dodge:+rd.toFixed(3),block:+rb.toFixed(3)},recMul:+m.toFixed(3),
   total:+(ti+rh).toFixed(3),/* seconds a dodged blow leaves him open beyond what a quick answer needs (he is free .10s after contact, the answer takes .36s) */punish:+Math.max(0,rd-.10-.39).toFixed(3),punishBlock:+Math.max(0,rb-.10-.39).toFixed(3),heavy:!!q.heavy,tip:!!q.tip,turn:!!q.turn}}
  return T}
Fight.FRAMES={};Fight.frames=(m,n,o={})=>{const T=Fight.FRAMES[n];if(!T)return null;const w=W[m.w]||{spd:1},q=A[n],v=(w.spd||1)*(1+.25*(m.skill||0)-.22*(1-(m.stam==null?1:m.stam)))/(q.fast||1),s=(q.fast||1)/v,k=o.quick?T.suQuick:T.su,ti=o.quick?T.tiQuick:T.ti;
  return{su:k*s,ti:ti*s,act:T.act,rec:{hit:T.rec.hit*s,dodge:T.rec.dodge*s,block:T.rec.block*s},punish:T.punish*s}};
Fight.frames.rebuild=build;build();
/* what the blow really got, and its phase now */
Fight.phase=m=>{const f=m.frd,c=m.clip;if(!f||!c||c.name!==f.n||c.frd!==f)return null;const t=c.t,left=Math.max(0,c.dur-t);return t<f.Ti-.03?{ph:'startup',left:f.Ti-.03-t,rec:f.end-f.Ti}:t<=f.Ti+.05?{ph:'active',left:f.Ti+.05-t,rec:f.end-f.Ti}:{ph:'recovery',left,rec:f.end-f.Ti}};
Fight.recovery=m=>{const p=Fight.phase(m);return p&&p.ph==='recovery'?p.left:0};
/* the window a defender has now: how much longer his foe stays stuck than the time a quick answer needs */
Fight.punish=d=>{const u=d.pun;return u&&u.until>F.T&&!u.a.dead?{a:u.a,left:u.until-F.T,edge:u.edge}:null};
const ok=PLUG.keys;
PLUG.keys=(a,d,q,keys,info)=>{let r=ok?ok(a,d,q,keys,info):undefined;if(!Poise.cfg.on||q.tap||q.probe)return r;const T=Fight.FRAMES[q.n];if(!T)return r;
  /* committed blows stay open longer, snaps recover sooner: stretch the keys after contact (the blocked case half as much) */
  const sh=r&&r.shift||0,Ti=info.Ti+sh,m=info.blocked?T.rec.block/(.42*(q.fast||1)):T.recMul;if(Math.abs(m-1)>.02)for(const k of keys)if(k[0]>Ti+.001)k[0]=Ti+(k[0]-Ti)*m;
  let end=0;for(const k of keys)if(k[0]>end)end=k[0];
  if(info.o&&info.o.pun)r=Object.assign({},r||{},{opts:Object.assign({},r&&r.opts||{},{pun:1})});
  a.frd={n:q.n,T0:F.T,Ti,end,how:info.how,v:info.v,Tw:info.Tw,blocked:!!info.blocked,heavy:!!q.heavy,quick:!!(info.o&&info.o.quick)};a.frN=q.n;return r};
/* the clip that was just made carries its frame record */
let fc=0;const otk=PLUG.tick;
PLUG.tick=(dt,men,T)=>{if(otk)otk(dt,men,T);if(!Poise.cfg.on)return;const C=Poise.cfg;fc=(fc+1)%3;
  for(let i=0;i<men.length;i++){const m=men[i],p=m.po,c=m.clip;
    if(m.frd&&c&&c.frd!==m.frd&&c.name===m.frd.n&&c.t<.1&&F.T-m.frd.T0<.2)c.frd=m.frd;
    if(!p||m.dead)continue;
    /* the punish answer is queued after land() has made its own choices */
    const pn=m.pun;if(pn&&!pn.done&&T-pn.T<.25){const du=m.duel;if(du&&du===pn.a.duel&&!du.cho&&!m.dead&&!pn.a.dead&&!(m.clip&&m.clip.weak)&&pn.go){pn.done=1;du.q=[m,pn.a,{quick:1,edge:pn.edge,pun:1}];Poise.stat.pun.taken++}else if(T-pn.T>.2)pn.done=1}
    const f0=p.fol;if(f0&&T-f0.T<.25){const du=m.duel,a=f0.a;if(du&&du===a.duel&&!du.cho&&!a.dead&&!(a.clip&&a.clip.weak)&&(!du.q||du.q[0]!==a)){du.q=[a,m,{quick:1,edge:.18}]}}else if(f0)p.fol=null;
    if((i+fc)%3)continue;/* regrowth and the flinch run every third frame */
    const cp=cap(m);dt*=3;if(p.v<cp){const pressed=T-p.t<C.calm,rate=pressed?C.regenPressed:C.regen+.25*(m.stam==null?1:m.stam);p.v=Math.min(cp,p.v+rate*cp*dt*((c&&c.weak)?.5:1));if(p.half&&p.v>.85*cp)p.half=0}
    else if(p.v>cp)p.v=cp;
    dt/=3}};
/* ---------------------------------------------------------------- punish: land() has told us how the blow ended; see whether the blower is stuck */
const ol=PLUG.land;
PLUG.land=(a,d,q,how,du)=>{if(ol)ol(a,d,q,how,du);if(!Poise.cfg.on||q.tap||how==='hit'||!du||!a.frd||a.dead||d.dead)return;const c=a.clip,fr=a.frd;if(!c||c.name!==fr.n)return;
  const recA=Math.max(0,c.dur-c.t),dc=d.clip,free=dc&&!dc.dead?(dc.Ti<1e8?Math.max(0,dc.Ti+.10-dc.t):Math.max(0,dc.dur-dc.t)):0,win=recA-(free+.39)+(a.stam<.26||a.po?.brk>F.T?.18:0);if(win<.04)return;
  const edge=-clamp(.08+win*.6,.08,.35),sk=d.skill||.4,p=clamp(.10+.40*sk+win*1.5+(fr.heavy?.12:0)-(1-d.stam)*.3,0,.92),pn={a,T:F.T,until:F.T+win,edge,go:R()<(Poise.cfg.punP==null?p:Poise.cfg.punP),done:0};d.pun=pn;Poise.stat.pun.offered++;
  if(pn.go&&typeof Brain!=='undefined'&&Brain.bm){Brain.bm(d).parriedAt=F.T}};
/* the answer says what it is, once it starts */
const ob=PLUG.begin;PLUG.begin=(a,d,o)=>{if(ob)ob(a,d,o);if(o&&o.pun&&live()){cap2(a,'punishes the open blow','g');o.rip=1}};
/* the answer that was a punish lands: count it */
const ow2=PLUG.dmg;PLUG.dmg=(a,d)=>{if(a.clip&&a.clip.pun)Poise.stat.pun.landed++;return ow2?ow2(a,d):1};
/* clash.js exchanges: a man still in recovery, or with his guard open, is easier to hit */
const obr=PLUG.brain;
PLUG.brain=(S,x,y,q,o,p)=>{if(!Poise.cfg.on)return obr?obr(S,x,y,q,o,p):null;let b=0;const ph=Fight.phase(y);
  if(ph&&ph.ph==='recovery'){const win=ph.left-.39;if(win>0)b+=clamp(win/.5,0,1)*.22}
  if(y.po){const f=y.po.v/cap(y);if(f<.5)b+=.25*(.5-f)/.5}
  return obr?obr(S,x,y,q,o,b?clamp(p+b,0,.92):p):null};
/* ---------------------------------------------------------------- what poise looks like from above */
const op=PLUG.pose;
PLUG.pose=(m,P,dt,T)=>{if(op)op(m,P,dt,T);const p=m.po;if(!p||m.dead||!Poise.cfg.on)return;if(p.fl>0)p.fl=p.fl>.004?p.fl*Math.exp(-dt*7):0;const cp=cap(m),f=clamp(p.v/cp,0,1),s=clamp((.72-f)/.72,0,1);if(s<.01&&p.fl<.01)return;
  const c=m.clip;if(c&&(c.dead||c.down||c.react))return;
  /* never touch a blow's contact steering (from .1s before contact to .17s after), and never bend the hands in a blow's own clip */
  if(c&&c.con){const t=c.t-c.Ti;if(t>-.1&&t<(c.con.hold||.05)+.17)return}
  const blow=!!(c&&c.Ti<1e8&&!c.soft);
  const sw=Math.sin(T*2.7+(m.ph||0)),sw2=Math.sin(T*1.9+(m.ph||0)*1.7+1);
  if(s>=.01){const e=s*s;P[ROLL]+=.11*e*sw;P[LEAN]+=-.05*s+.04*e*sw2;P[HPIT]+=.10*e*sw2;
    if(!blow&&!(c&&c.weak)){/* the guard opens: hands drop and spread, the tip falls, the shield tilts away */
      P[HL]-=.18*s;P[HL+2]-=.22*s;P[HR]+=.14*s;P[HR+2]-=.16*s;
      P[WD+2]=mix(P[WD+2],-.62,.65*s);P[WD+1]=mix(P[WD+1],.5,.25*s);
      if(shieldy(m)){P[SN+2]=mix(P[SN+2],-.55,.65*s);P[SN]-=.45*s}}}
  if(p.fl>.01){P[HPIT]-=.20*p.fl;P[LEAN]-=.07*p.fl;P[ROLL]+=p.fs*.08*p.fl}};
Poise.strain=m=>spend(m,4,null,"bind",null);
Poise.cap=cap;Poise.init=init;Poise.cost=cost;
})();
