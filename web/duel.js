/* duel.js: the duel on the page is fought by fence.js: two men told by their joints, whose blades and shields really meet.
   fence.js knows how a fight looks: who strikes, what is parried, what lands. What a blow does stays with the game: fight.js deals the wound, wears the shield, wakes a gift, kills.
   Falls, deaths, cheers and walks are still the old clips, so a man goes over to them and comes back: his pose is told in the old numbers first (Joints.carry) and the bones cross over
   in a fifth of a second (m.jw). Only in mode 'duel'. Anybody fence.js cannot help (an archer, a man with an arm gone, a man the player holds) fights the old way. */
const Duel=(()=>{
const F=Fight,B=Body,P=F.PLUG,A=F.A,J=Joints,K={on:!(typeof location!=='undefined'&&/oldduel/.test(location.href)),in:.26,out:.20,throw:7},{min,max,hypot,cos,sin}=Math,cl=(v,a,b)=>v<a?a:v>b?b:v;
const Duel_=self.Duel={},OF=new Map();/* man -> his fight */
const live=()=>K.on&&F.mode==='duel'&&J.ways;
/* are the moves he needs there? */
const known=o=>[o.a,o.b].every(w=>J.ways[w]&&J.ways[w].moves.thrust&&J.ways[w].moves.low);
/* can he fight this way now? */
const can=m=>!m.dead&&!m.shoots&&!m.maim&&!m.lost&&!m.lk&&!m.rig&&!!Fence.WPN[m.w]&&!(m.sh&&!Fence.BOARD[m.sh]&&!Fence.OFFB[m.sh])&&!F.orders?.player?.(m)&&known(who(m));
/* who he is, for fence.js: how he moves follows from how good he is; one with a gift moves like nobody taught him to, long before it wakes */
function who(m){const w=m.w,sh=m.sh||null,spear=w==='w_spear',both=!spear&&!!m.lh&&!sh,s=both?'2':sh?spear?'P':'S':'',gifted=!!m.gift&&(m.st===0||m.awake),k=cl((m.skill-.30)/.55,0,1),o={st:m.st,w,sh,both,sk:cl((m.skill-.18)/.72,.02,1),gift:gifted?1:0};
  if(spear&&!sh)return{...o,a:'spear',b:'spear',k:0};
  const own=gifted&&(s===''||s==='S');return{...o,a:(own?'gift':'raw')+s,b:'master'+s,k:own?m.awake?max(.55,k):.06:k,sk:gifted?max(o.sk,m.awake?.88:.50):o.sk}}
const key=m=>[m.w,m.sh,!!m.lh,!!m.awake,Math.round(m.skill*25)].join();
/* which of the game's blows this is: it says how hard, how it is told and what may come off */
const BLOW={blade:{over:'over',right:'right',back:'back',low:'low',thrust:'thrust'},spear:{over:'shigh',low:'slow',thrust:'thrust'},two:{over:'cleave',right:'sweep',back:'sweep',low:'sweep',thrust:'thrust'}};
const LOWCUT={...A.sweep,h:'legs',say:'sweeps at his legs'},BACKCUT={...A.sweep,s:-1};
const blow=(m,l)=>{const k=F.kindOf(m);if(k==='two')return l==='low'?LOWCUT:l==='back'?BACKCUT:A[BLOW.two[l]];return A[(k==='spear'?BLOW.spear:BLOW.blade)[l]]};

/* the game does its part of a blow. The old duel's own next moves (a lock, a quick answer) are left out: fence.js has already decided what follows */
function tell(L,e,how){const a=e.a.m,d=e.d.m,q=blow(a,e.line),u=a.duel,v=d.duel;J.carry(a);J.carry(d);a.duel=d.duel=null;try{F.land(a,d,q,q.n,how,e.C,{})}finally{if(!a.dead||u)a.duel=u;d.duel=v}
  /* thrown off his feet, or dead: the old clips have him now. Every lighter hurt is shown by his joints */
  for(const f of[e.d,e.a]){const m=f.m;if(f.away)continue;if(m.dead||m.clip&&m.clip.down)go(L,f);else{m.clip=null;m.kx=m.ky=0}}
  if(d.dead||a.dead){L.over=1e-6;L.won=d.dead?e.a:e.d}L.S.stop=0}
const on=L=>({strike:(f,l,left)=>{const m=f.m;L.whoosh.push([L.S.t+left-.13,m]);m.stam=max(.15,m.stam-(f.arm.two?.10:.075))},clash:e=>{e.d.m.stam=max(.1,e.d.m.stam-.045*(1+e.hard*.04));tell(L,e,e.shield?'shield':e.off?'off':'parry')},land:e=>tell(L,e,'hit'),miss:(a,d)=>{a.m.stam=max(.1,a.m.stam-.04);F.hooks.say?.(`${d.m.name} slips the blow.`)}});
/* over to the old way. dead or down he keeps the clip that was just started; a winner walks off */
function go(L,f){Duel_.note?.('go',f.m);const m=f.m;Fence.leave(f,L.S);m.jw=min(m.jw,.999);f.out=1;feet(f);thrown(m)}
/* thrown, not shot: the old push starts at fifteen metres a second */
function thrown(m){const v=hypot(m.kx||0,m.ky||0);if(v>K.throw){m.kx*=K.throw/v;m.ky*=K.throw/v}}
function feet(f){const m=f.m;for(const i of[0,1]){const p=f.feet[1-i],g=m.feet[i];g.x=p.x;g.y=p.y;g.z=.07+p.z;g.h=p.h;g.u=1;g.pit=0}}
/* and back again */
function come(L,f){Duel_.note?.('come',f.m);const m=f.m;f.out=0;f.lx=f.ly=undefined;m.jq=f.q;Fence.back(f,L.S);m.jw=.001}
function begin(d){Duel_.note?.('begin',d.a);const{a,b}=d,L={d,over:0,whoosh:[],keys:[key(a),key(b)]};for(const m of[a,b]){m.clip=null;m.jw=.001;m.jq=null;m.jl=null}L.S=Fence.open(a,who(a),b,who(b),on(L),F.R()*1e9|0);L.S.wait=.35;L.S.tempo=1.5;OF.set(a,L);OF.set(b,L);return L}
/* it is over, or not ours any more */
function end(L,why){Duel_.note?.('end '+why,L.S.a.m);if(Duel_.log)Duel_.log(L,why);for(const f of[L.S.a,L.S.b]){const m=f.m;if(OF.get(m)===L)OF.delete(m);if(m.jq&&!f.out){J.carry(m);feet(f);f.out=1}if(m.jq)LEFT.add(m)}L.done=1}
/* the game may have parted them and put them together again as a new pair */
function relink(L){const d=L.S.a.m.duel;if(d&&d===L.S.b.m.duel){L.d=d;L.lost=0;return true}return(L.lost=(L.lost||0)+1)<20}
const LEFT=new Set();/* men whose bones are still on their way back to the old pose */
function tick(dt){if(!(dt>0))return;const men=F.men;
  for(const m of LEFT){m.jw-=dt/K.out;if(m.jw<=0||!men.includes(m)){m.jw=1;m.jq=null;LEFT.delete(m)}}
  for(const L of new Set(OF.values())){const{S}=L,two=[S.a,S.b];if(!live()||two.some(f=>!men.includes(f.m))){end(L,'gone');continue}
    /* he bled to death, or somebody else killed him */
    if(!L.over&&two.some(f=>f.m.dead)){L.over=1e-6;const x=two.find(f=>f.m.dead);L.won=two.find(f=>!f.m.dead);if(!x.away)go(L,x)}
    if(L.over){/* he looks at the man on the ground a moment longer, and is let go when the game wants him for something else */L.over+=dt;if(L.over>1.0||L.over>.5&&L.won?.m.clip){end(L,'over');continue}if(L.over>.5&&L.won&&!L.won.away)J.carry(L.won.m)/* a cheer starts from where his hands are */}
    else if(!F.duels.includes(L.d)&&!relink(L)||!two.every(f=>f.away?f.m.clip||can(f.m):can(f.m))||hypot(S.a.m.x-S.b.m.x,S.a.m.y-S.b.m.y)>6){end(L,'cannot');continue}
    two.forEach((f,i)=>{const m=f.m,o=two[1-i].m;if(f.away){thrown(m);if(m.jq&&f.out){m.jw-=dt/K.out;if(m.jw<=0){m.jw=1;m.jq=null}}if(!m.dead&&!m.clip&&!m.jq&&!L.over)come(L,f);return}
      const c=m.clip;if(c&&!L.over){if(c.soft)m.clip=null;else{J.carry(m);go(L,f);return}}
      if(m.jw<1)m.jw=min(1,m.jw+dt/K.in);f.will=cl(m.stam*m.q.agg*(m.blind>F.T?.4:1)*(m.awe>F.T?.5:1),0,1.5);/* breath: every blow and every block costs some, and the longer it goes on the less comes back */f.fresh=cl(m.stam*1.25-.10-max(0,S.t-6)/36+(m.insp>F.T?.15:0),0,1);const k=key(m);if(k!==L.keys[i]&&!L.over){L.keys[i]=k;const w=who(m);if(w.gift&&f.gift&&!m.awake){w.k=max(w.k,f.k);w.sk=max(w.sk,f.sk)}Fence.suit(f,w,S)}});
    if(two.every(f=>f.away))continue;Fence.step(dt,S);
    for(const w of L.whoosh)if(S.t>w[0]&&w[1]){F.sound?.play('whoosh',{x:w[1].x,y:w[1].y,v:F.kindOf(w[1])==='two'?.5:.3,r:F.kindOf(w[1])==='two'?.9:1.05});w[1]=null}L.whoosh=L.whoosh.filter(w=>w[1]);
    for(const f of two)if(!f.away){const m=f.m;m.vx=(m.x-(f.lx??m.x))/dt;m.vy=(m.y-(f.ly??m.y))/dt;f.lx=m.x;f.ly=m.y;trail(L,f)}}}
/* the streak behind a blade, where it really is */
function trail(L,f){const m=f.m,g=f.mv;if(!g||!f.line||!g.steps.length||L.S.stop>0)return;const t=(f.t-g.hit)/f.rate;if(t<-.15||t>.09||f.line==='thrust'||f.arm.poke)return;const s=Fence.sword(f,f.q),n=f.arm.tip,at=k=>[0,1,2].map(i=>s.H[i]+s.w[i]*k);m.trail.push([at(n*.5),at(n),F.T,f.arm.two?1:0,.22]);if(m.trail.length>26)m.trail.shift()}

P.use('tick','duel',1,inner=>(dt,men,T)=>{tick(dt);if(inner)inner(dt,men,T)});
P.use('duel0','duel',300,inner=>(d,dt)=>{if(live()){const L=OF.get(d.a);if(L&&!L.done&&(L.d===d||L===OF.get(d.b)&&relink(L)))return true;
    if(!L&&!OF.has(d.b)&&can(d.a)&&can(d.b)&&!(d.a.clip&&!d.a.clip.soft)&&!(d.b.clip&&!d.b.clip.soft)&&!LEFT.has(d.a)&&!LEFT.has(d.b)){const g=F.gap(d.a,d.b);if(g<4.2&&g>1){d.cho=0;d.myClash=null;d.q=null;begin(d);return true}}}
  return inner?inner(d,dt):false});
/* nobody else starts a blow or a gesture of the old kind on two men who are at it. A fall still takes them */
const held=m=>{const L=OF.get(m);return!!L&&!L.done&&!L.over};
{const at=F.attack,pl=F.play;F.attack=(a,d,o)=>held(a)||held(d)?undefined:at(a,d,o);F.play=(m,n,k,o)=>{const was=m.clip,c=pl(m,n,k,o);if(m.jq&&held(m)&&!c.down&&!c.dead)m.clip=was;return c}}
/* the last word on where they are: the old steering has moved them meanwhile */
P.use('solid','duel',999,inner=>(men,dt,lod,eye)=>{if(inner)inner(men,dt,lod,eye);for(const[m,L]of OF){const f=L.S.a.m===m?L.S.a:L.S.b;if(f.away)continue;m.x=m.tx=f.x;m.y=m.ty=f.y;m.h=m.hh=f.h;m.fall=m.slide=m.air=0;m.kx=m.ky=0}});
return Object.defineProperty(Object.assign(Duel_,{cfg:K,can,who,of:m=>OF.get(m)}),'fights',{get:()=>[...new Set(OF.values())]})})();
