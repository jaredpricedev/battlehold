/* tactics.js - the rhythm of a duel, on top of the engine's own pairs and clash.js's exchanges.
   A bout runs in phrases: the two measure each other out of distance, somebody commits, two to five blows are traded, they break apart
   and get their breath. Early on they are careful, a tired man needs longer, a man near his end throws everything into it.
   How far they stand off, how much they circle, how long they wait and how much they put into one phrase comes from the two styles.
   What they throw follows what they can see: a splitting shield and a shaken guard draw heavy blows, a lame leg draws low ones, and
   a blow that has been answered with a wound twice is left alone.
   Wraps duel0, duel, begin, land, like, brainW, and the two pauses of clash.js. Loads last. */
(()=>{
const F=Fight,{PLUG,R,rr,clamp,gap,busy,play,shieldy}=F,{cos,sin,atan2,min,max,abs}=Math;
const G=globalThis,Tactics=G.Tactics={stat:{phrases:0,links:0,rests:0,follows:0,drops:0,lastStand:0}},ST=Tactics.stat;
const oth=(d,m)=>d.a===m?d.b:d.a,hurtc=m=>!!(m.clip&&(m.clip.weak||m.clip.down||m.clip.dead));
/* wide: metres he stands off beyond striking distance; turn: circling; rest: how long he waits; n: blows in a phrase; feel: how long he sounds a man out */
const PROF={drill:{wide:.55,turn:.8,rest:1,n:[2,4],feel:1},wall:{wide:.30,turn:.25,rest:1.25,n:[2,3],feel:1.2},dancer:{wide:.85,turn:1.9,rest:.8,n:[2,4],feel:1},
 duelist:{wide:.95,turn:1.1,rest:1.3,n:[2,3],feel:1.6},brawler:{wide:.20,turn:.5,rest:.6,n:[3,6],feel:.35},reaper:{wide:.90,turn:.6,rest:1.25,n:[2,3],feel:.9},twin:{wide:.35,turn:1.4,rest:.65,n:[4,6],feel:.7}};
const prof=m=>PROF[m.style]||PROF.drill,mid=(d,k)=>(prof(d.a)[k]+prof(d.b)[k])/2;
const hp=m=>clamp(m.hp/m.max,0,1),poise=m=>G.Poise?Poise.of(m):1;
const cap=(m,s,k)=>{if(G.Brain&&Brain.cap&&m.duel)Brain.cap(m,s,2,0,k||'n')};

/* ---------- what one man can see is wrong with the other: 0 nothing, 1 falling apart ---------- */
function opening(m){let o=0;if(shieldy(m)&&m.shieldHP<.5)o+=.35;if(poise(m)<.5)o+=.3;if(m.stam<.35)o+=.3;if(m.wq&&(m.wq.leg>.2||m.wq.arm>.2))o+=.2;if(m.blind>F.T)o+=.4;return min(1,o)}
/* a man near his end: he can still win only by going all in */
const last=m=>hp(m)<.34&&m.stam>.2&&!(m.q.timid>0);

/* ---------- the state of one bout ---------- */
const tac=d=>d.tac||(d.tac={n:0,chain:0,goal:0,ph:'rest',until:-1,wide:0,spin:R()<.5?1:-1,phrases:0,hit:0,t:-9});
const roll=(d,T)=>{const a=prof(d.a).n,b=prof(d.b).n;T.goal=Math.round(rr((a[0]+b[0])/2,(a[1]+b[1])/2)+(last(d.a)||last(d.b)?1:0))};
/* how long the next pause is, against a plain one of 1 */
function patience(d,T){let k=mid(d,'rest');if(T.phrases<2)k*=.7+.6*mid(d,'feel');
  const s=min(d.a.stam,d.b.stam);if(s<.5)k*=1+(.5-s)*1.6;
  /* the fresher man does not wait for an opening to close */
  const oa=opening(d.a),ob=opening(d.b);if(abs(oa-ob)>.25)k*=.62;
  if(last(d.a)||last(d.b))k*=.55;
  /* the longer it has gone on without an end, the less either of them stands and looks */
  const S=d.myClash;if(S&&S.L)k*=clamp(1.75-S.t/S.L,.4,1);return k*rr(.75,1.3)}
/* which way they circle: the better man goes round toward the arm that is hurt. + is toward the other man's left */
function side(d,T){const w=opening(d.a)>opening(d.b)?d.a:d.b,q=w.wq;if(q&&q.arm>.2)T.spin=-1;else if(q&&q.sh>.5||w.hadSh&&!w.sh)T.spin=1;else if(R()<.45)T.spin*=-1}
function stand(d,T){if(T.said||!(last(d.a)||last(d.b)))return;T.said=1;ST.lastStand++;cap(last(d.a)?d.a:d.b,'throws everything into it','a')}

/* ---------- clash.js bouts (veterans and better) ---------- */
const tail=m=>{const c=m.clip;/* clash.js calls a man free in the last tenth of a stagger but cancels any exchange begun while he is still staggered: let the end of it go */
  if(c&&c.weak&&!c.down&&!c.dead&&c.t>c.dur-.1)c.weak=0};
/* each bout bends its own copy of the exchange table; names that arms_*.js computes on the fly are left alone */
const LEAN={feel:{feint:1.7,bait:1.8,press:.35,flurry:.7,hilo:.8,leap:.6,meet:.4},press:{press:2.2,flurry:1.3,bait:.4,feint:.7},tired:{press:.6,flurry:.75,bind:1.8,bait:1.4,spin:.4,leap:.3,back:.4},last:{press:1.8,flurry:1.5,meet:2,leap:1.4,bait:.2,feint:.6}};
function bend(S,d,T){const base=Clash.CFG[S.tr];if(!base)return;if(S.tacC!==base){S.tacC=base;S.C=Object.create(base);S.C.ex=Object.create(base.ex)}
  const s=min(d.a.stam,d.b.stam),o=abs(opening(d.a)-opening(d.b)),k=last(d.a)||last(d.b)?'last':T.phrases<2?'feel':o>.3?'press':s<.5?'tired':'';
  if(S.lean===k)return;S.lean=k;S.C.ex=Object.create(base.ex);const L=LEAN[k];if(L)for(const n in L)if(typeof base.ex[n]==='number'&&!Object.getOwnPropertyDescriptor(base.ex,n).get)S.C.ex[n]=base.ex[n]*L[n]}
const PAUSE={stare:1,reset:1,open:1};
function clashAfter(d,S,T){if(PAUSE[S.name])return;if(S.name==='t_follow')T.n=0;T.chain+=T.n;
  /* two or three short exchanges run together until the phrase is done; a wound always ends it */
  if(!S.hx&&T.chain<T.goal&&d.a.stam>.25&&d.b.stam>.25){S.after=0;S.pause=null;ST.links++;return}
  /* he has hurt him: a man with the wind for it goes after the other while he reels */
  const x=T.by,y=x&&oth(d,x);if(S.hx&&!T.fol&&y&&!x.dead&&!y.dead&&hurtc(y)&&!y.clip.down&&!hurtc(x)&&x.stam>.34&&R()<.30+.28*(x.q.agg||1)){T.fol=1;S.after=0;S.pause='t_follow';ST.follows++;return}
  T.fol=0;T.chain=0;T.phrases++;ST.phrases++;roll(d,T);T.k=patience(d,T);side(d,T);stand(d,T);S.after=0;S.pause=T.k>.45?'stare':'reset';ST.rests++}
PLUG.use('duel0','tactics',90,old=>(d,dt)=>{tail(d.a);tail(d.b);const S0=d.myClash,g=S0&&S0.gen;const r=old?old(d,dt):false;
  const S=d.myClash;if(!r||!S||F.mode==='battle')return r;const T=tac(d);if(!T.goal)roll(d,T);bend(S,d,T);
  if(g&&S.gen!==g&&S===S0){if(!S.gen)clashAfter(d,S,T);T.n=0}
  return r});
/* the pauses themselves: the same script, slower or quicker, nearer or wider, circling as the styles do */
const EX=G.Clash&&Clash.EX;
function slowed(name,f){const old=EX[name];EX[name]=function*(S){const it=old(S),T=S.d&&S.d.tac;let r=it.next();if(!T||F.mode==='battle'){while(!r.done){yield r.value;r=it.next()}return}
  const k=f(S,T);let i=0;while(!r.done){yield typeof r.value==='number'&&i<2?r.value*k:r.value;i++;r=it.next();if(name==='stare'&&S.spin)S.spin=clamp(S.spin,-.8,.8)}}}
if(EX){const crowd=()=>F.mode==='duel'?1:.6,near=S=>(F.reachOf(S.a)+F.reachOf(S.b))/2+.45;
 slowed('stare',(S,T)=>{const k=clamp(T.k||1,.35,2.4)*crowd();S.wantT=min(3.7,near(S)+mid(S.d,'wide')+(min(S.a.stam,S.b.stam)<.4?.25:0));S.spin=T.spin*clamp(.5*mid(S.d,'turn'),.1,.8);return k*1.3});
 slowed('reset',(S,T)=>clamp(T.k||1,.4,1.2)*crowd())}

/* the follow-up: quick cuts at a man who is still reeling. He gets something in the way of nearly all of them, going back, and may turn it round */
const quickBlow=(x,y)=>{const c=F.choices(x,y),z={};let any=0;for(const n in c){const q=F.A[n];if(!q||!q.wind||!q.wind.hr||!q.end||!q.end.hr||!q.cd||q.heavy||q.turn||q.air||q.off||q.both||q.kick||q.body||q.shield||q.dirt||q.butt||q.far||q.side||q.gift)continue;z[n]=c[n];any=1}return any?F.pick(z):null};
const standOff=S=>((1+(F.kindOf(S.a)==='spear'?.95:F.W[S.a.w].r*.95))*S.a.k+(1+(F.kindOf(S.b)==='spear'?.95:F.W[S.b.w].r*.95))*S.b.k)/2;
if(EX)EX.t_follow=function*(S){const T=S.d.tac;let x=T.by,y=x===S.a?S.b:S.a;if(!x||!F.W[S.a.w]||!F.W[S.b.w])return;
  S.ok=1;S.spin=0;S.wantT=standOff(S);S.wv=2.6;const t0=S.t;
  yield()=>x.dead||y.dead||hurtc(x)||S.t-t0>.9||(!hurtc(y)||!y.clip.down&&y.clip.t>.36)&&gap(x,y)<S.wantT+.35;
  const n=2+(R()<.4?1:0);for(let i=0;i<n;i++){if(x.dead||y.dead||hurtc(x)||y.clip&&y.clip.down||gap(x,y)>S.wantT+.7)break;
    const nm=quickBlow(x,y);if(!nm)break;const hit=i===n-1&&hp(y)>.4&&R()<.22,t=F.attack(x,y,{name:nm,quick:1,flurry:1,force:1,how:hit?'hit':shieldy(y)&&R()<.7?'shield':'parry'});
    if(typeof t!=='number')break;if(hit)S.hits++;yield t;if(!hit&&y.clip)F.shove(y,atan2(y.y-x.y,y.x-x.x),.22);yield hit?.4:.10;if(hit)break;
    if(i&&x.stam<y.stam+.2&&R()<.4)[x,y]=[y,x]}
  S.ok=0};

/* ---------- plain engine bouts (recruits, and uneven pairs) ---------- */
const third=d=>{const x=d.a.bd,y=d.b.bd;return x&&y&&(x.att>1||y.att>1)};
PLUG.use('duel','tactics',90,old=>(d,dt,D)=>{if(d.cho||F.mode==='battle'||d.a.shoots||d.b.shoots||third(d))return old?old(d,dt,D):false;
  const T=tac(d),{a,b}=d,now=F.T;if(!T.goal){roll(d,T);T.until=now+rr(.5,1.1)*mid(d,'feel');T.wide=mid(d,'wide')}
  if(T.ph==='fight'){
    if(d.q||busy(a)||busy(b))return old?old(d,dt,D):false;
    if(T.n&&(T.hit&&(T.hit=0,R()<.55)||T.n>=T.goal||now-T.t>2.6)){/* the phrase is over: both give ground */
      T.phrases++;ST.phrases++;T.ph='rest';T.n=T.hit=0;roll(d,T);side(d,T);stand(d,T);
      /* against a much weaker man there is nothing to wait for */const calm=clamp(1.15-abs(a.skill-b.skill)*1.3,.3,1),m=F.mode==='duel'?1:.55;T.until=now+1.1*patience(d,T)*calm*m;T.wide=mid(d,'wide')*calm*(m<1?.6:1);
      for(const x of[a,b])if(x.stam<.45&&!x.clip&&F.W[x.w])play(x,'breathe',[[.4,{lean:.34,hip:[0,-.04,.85],hp:-.12,hr:[.34,.16,.88]},0],[1,{lean:.27,hip:[0,-.04,.87],hp:-.16},0],[1.35,{},0]],{soft:1});
    }else{if(T.n&&now-T.t<1.6&&d.t>.22)d.t=rr(.06,.22);return old?old(d,dt,D):false}}
  if(now>=T.until||d.q){T.ph='fight';T.t=now;if(!d.q){d.want=0;d.t=min(d.t,rr(.05,.3))}return old?old(d,dt,D):false}
  /* standing off: out of reach, stepping round each other */
  d.want=max(F.reachOf(a),F.reachOf(b))*.98+.42+T.wide;d.t=max(d.t,.3);
  const w=.13*mid(d,'turn')*T.spin,A=atan2(b.y-a.y,b.x-a.x),nx=-sin(A)*w,ny=cos(A)*w;
  if(!busy(a)){a.tx-=nx;a.ty-=ny}if(!busy(b)){b.tx+=nx;b.ty+=ny}
  return old?old(d,dt,D):false});

/* ---------- what is remembered of each blow ---------- */
PLUG.use('begin','tactics',90,old=>(a,d,o)=>{if(a.duel&&a.duel===d.duel){const T=tac(a.duel);T.n++;T.t=F.T}return old?old(a,d,o):undefined});
const mem=(m,foe)=>{const t=m.tk||(m.tk={foe:null,bad:{},n:'',t:-9});if(t.foe!==foe){t.foe=foe;t.bad={};t.n=''}return t};
PLUG.use('land','tactics',90,old=>(a,d,q,how,du)=>{if(old)old(a,d,q,how,du);if(!du||q.tap)return;const T=tac(du);
  if(how!=='hit'){const t=mem(a,d);t.n=q.n;t.t=F.T;return}
  T.hit=1;T.by=a;const t=mem(d,a);/* he was hit in answer to a blow of his own that did not land: he will think before throwing it again */
  if(t.n&&F.T-t.t<1.3){const c=t.bad[t.n]=(t.bad[t.n]||0)+1;if(c===2){ST.drops++;if(G.Brain)cap(d,`gives up the ${Brain.label(F.A[t.n])}`,'n')}t.n=''}});
function bias(a,q,d){let w=1;const t=a.tk;if(t&&t.foe===d){const c=t.bad[q.n];if(c)w*=c>1?.08:.5}
  const big=q.heavy||F.W[a.w]&&F.W[a.w].kind==='axe'&&!q.kick&&!q.body;
  if(shieldy(d)&&d.shieldHP<.5&&big)w*=1.8;
  if((q.heavy||q.shield||q.kick)&&d.po&&poise(d)<.45)w*=1.7;
  if(q.h==='legs'&&d.wq&&d.wq.leg>.2)w*=1.8;
  if(a.stam<.32){if(q.heavy||q.turn||q.air||q.far)w*=.35}else if(q.heavy&&last(a))w*=1.6;
  return w}
PLUG.use('like','tactics',90,old=>(a,q,d)=>{const w=old?old(a,q,d):1;return d?w*bias(a,q,d):w});
PLUG.use('brainW','tactics',90,old=>(x,n)=>{const w=old?old(x,n):1,q=F.A[n];return x.duel&&q?w*bias(x,q,oth(x.duel,x)):w});

/* ---------- the player's line under orders: a wall or a held line stays a line while it fights ---------- */
const O=F.orders,held=m=>!m.t&&m.post&&!m.routed&&(O.order==='Hold'||O.order==='Shield Wall');
const spot=m=>{const p=m.post,S=G.Band&&Band.live();if(O.order==='Hold'||!S)return[p.x,p.y];const l=p.l*.94;return[p.cx+S.px*l,p.cy+S.py*l]};
if(O){const place=O.position;
 /* a free man may leave his place by a step to help the man beside him */
 O.position=m=>{if(held(m)&&m.bd&&(m.bd.role==='flank'||m.bd.role==='rescue')){const e=m.bd.tg,p=spot(m);if(e&&!e.dead&&!e.routed&&Math.hypot(e.x-p[0],e.y-p[1])<2.9)return}place(m)};
 PLUG.use('tick','tactics',90,old=>(dt,men,T)=>{if(old)old(dt,men,T);const S=G.Band&&Band.live();if(!S||O.order!=='Hold'&&O.order!=='Shield Wall')return;
  /* his fight is drawn back to his place: pairs do not wander off in front of the wall */
  for(const d of F.duels){if(d.cho&&F.mode==='duel')continue;const m=held(d.a)?d.a:held(d.b)?d.b:null;if(!m||O.player(m))continue;const p=spot(m),ax=(p[0]-m.x)*S.ux+(p[1]-m.y)*S.uy,la=(p[0]-m.x)*S.px+(p[1]-m.y)*S.py,k=min(1,dt*1.6),u=clamp(ax,-1.2,1.2)*k,v=clamp(la,-1.2,1.2)*k*.6;d.cx+=S.ux*u+S.px*v;d.cy+=S.uy*u+S.py*v}})}
Tactics.PROF=PROF;Tactics.opening=opening;
})();
