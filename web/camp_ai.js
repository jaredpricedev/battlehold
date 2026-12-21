/* camp_ai.js: the living world. Bandit parties, the contract board, rival captains. Driven by Camp.on('hour').
   Everything lives in plain JSON: Camp.S.ai (our own bookkeeping), Camp.S.world.parties (moving parties), Camp.S.contracts, and place.ai on camps.
   Public helpers (Camp.AI): strength(rolls), ladder(), resolve(a,b), contractsAt(placeId), accept(id), decline(id), abandon(id), taken(),
   describe(c), danger(c), rumoursAt(placeId,n), campParty(campId), partiesNear(x,y,r), playerStrength().
   Party shape: {id,kind:'bandits'|'rival',name,x,y,men:[rolls],speed,goal,loot, mode,path,home,...}. Map units are km, times are hours.
   Tuning lives in Camp.AI.opt. */
(()=>{
const Camp=globalThis.Camp;if(!Camp)return;
const A=Camp.AI={};
const opt=A.opt={
  rivals:2,            /* how many rival companies */
  banditSpeed:3.6,chaseSpeed:4.4,rivalSpeed:3.8, /* km per hour */
  sight:9,giveUp:15,chaseMax:30, /* km, km, hours */
  maxParties:4,        /* bandit parties at once at the start; grows with days and renown */
  campCap:12,spawnChance:.5,
  raidChance:.35,raidRange:30,
  contractsPerTown:3,contractDays:[10,16],
  rewardBase:12,rewardPerStr:4.2,campReward:28,campPerStr:5,
  rivalGrowth:.6,rivalClaimDelay:48};
const R=()=>Camp.rng(),rr=(a,b)=>Camp.rr(a,b),ri=(a,b)=>Camp.ri(a,b),pick=L=>Camp.pick(L);
const clamp=(v,a,b)=>v<a?a:v>b?b:v,d2=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const S=()=>Camp.S,W=()=>Camp.S.world,P=()=>Camp.S.world.parties;

/* ---------- strength: one number for a group of rolls ---------- */
const WT=[1,2.6,6.5];
const manW=r=>{const st=r.st|0,sk=r.skill==null?[.32,.56,.82][st]:r.skill;return WT[st]*(.85+.6*(sk-[.32,.56,.82][st]))*(r.gift?(r.awake?1.25:1.05):1)*(1+.04*(r.scars||0))};
A.strength=rolls=>{let s=0;for(const r of rolls||[])s+=manW(r.roll||r);return Math.round(s*10)/10};
A.playerStrength=()=>Math.max(1,A.strength(Camp.ready().map(m=>m.roll)));
const pstr=p=>A.strength(p.men);

/* ---------- auto-resolve: a fight nobody watches. Does not change its inputs. a, b: arrays of rolls or parties.
   Returns {winner:'a'|'b'|null, a:{men:[survivors],dead:[..],routed}, b:{...}, rounds}. The winner's fallen get back up a third of the time (wounded). ---------- */
A.resolve=(a,b,o={})=>{
  const side=x=>{const L=(x&&x.men)||x||[];return L.map(r=>({r,w:manW(r.roll||r),hp:manW(r.roll||r)+.8,alive:true}))};
  const A_=side(a),B_=side(b),pw=s=>s.reduce((q,m)=>q+(m.alive?m.w*Math.min(1,.4+m.hp/(m.w+.8)):0),0);
  const a0=pw(A_),b0=pw(B_);let rounds=0,routA=false,routB=false;
  const hit=(att,def,k)=>{const live=def.filter(m=>m.alive);if(!live.length)return;const n=Math.max(0,Math.round(pw(att)*k*rr(.5,1.5)));
    for(let i=0;i<n&&live.length;i++){const m=live[Math.floor(R()*live.length)];m.hp-=1.2;if(m.hp<=0){m.alive=false;live.splice(live.indexOf(m),1)}}};
  while(rounds<24){rounds++;const k=o.k||.16;hit(A_,B_,k);hit(B_,A_,k);const pa=pw(A_),pb=pw(B_);
    if(pa<=0||pb<=0)break;
    if(pa<.4*a0&&pa<pb){routA=true;break}if(pb<.4*b0&&pb<pa){routB=true;break}}
  const pa=pw(A_),pb=pw(B_);const win=pa<=0&&pb<=0?null:pa<=0||routA?'b':pb<=0||routB?'a':pa/Math.max(1,a0)>=pb/Math.max(1,b0)?'a':'b';
  const fin=(s,won)=>{const men=[],dead=[];for(const m of s){if(m.alive)men.push(m.r);else if(won&&R()<.33)men.push(m.r);else dead.push(m.r)}return{men,dead}};
  return{winner:win,rounds,a:{...fin(A_,win==='a'),routed:routA,str0:Math.round(a0*10)/10},b:{...fin(B_,win==='b'),routed:routB,str0:Math.round(b0*10)/10}}};

/* ---------- state ---------- */
function st(){const s=S();return s.ai||(s.ai={init:0,nid:1,rumours:[],stats:{spawned:0,raids:0,raidedMen:0,visits:0,chases:0,byPlayer:0,byRival:0,disbanded:0,contracts:0,done:0,failed:0,rivalDone:0,fled:0},rivals:[],names:[],cid:1})}
const nid=p=>p+(st().nid++);
const places=k=>W().places.filter(p=>p.kind===k);
const camps=()=>places('camp');
function nearestNamed(c){let b=null,bd=1e9;for(const p of W().places)if(p.kind!=='camp'){const d=d2(p,c);if(d<bd){bd=d;b=p}}return b||{name:'old'}}
const pcampName=c=>c.name&&!/^bandit camp$/i.test(c.name)?c.name:'the '+nearestNamed(c).name+' camp';
A.campName=pcampName;

/* ---------- roads ---------- */
let RG=null,RGk='';
function graph(){const w=W(),key=w.seed+':'+(w.roads||[]).length+':'+w.places.length;if(RG&&RGk===key)return RG;RGk=key;
  const adj={};for(const[a,b]of w.roads||[]){const pa=Camp.place(a),pb=Camp.place(b);if(!pa||!pb)continue;const d=d2(pa,pb);(adj[a]||(adj[a]=[])).push([b,d]);(adj[b]||(adj[b]=[])).push([a,d])}return RG=adj}
function nearNode(x,y){const g=graph();let b=null,bd=1e9;for(const id in g){const p=Camp.place(id),d=Math.hypot(p.x-x,p.y-y);if(d<bd){bd=d;b=p}}return b?[b,bd]:[null,1e9]}
function dijk(a,b){const g=graph(),dist={[a]:0},prev={},q=[a],done={};
  while(q.length){let bi=0;for(let i=1;i<q.length;i++)if(dist[q[i]]<dist[q[bi]])bi=i;const u=q.splice(bi,1)[0];if(done[u])continue;done[u]=1;if(u===b)break;
    for(const[v,d]of g[u]||[]){const nd=dist[u]+d;if(dist[v]==null||nd<dist[v]){dist[v]=nd;prev[v]=u;q.push(v)}}}
  if(dist[b]==null)return null;const out=[];for(let u=b;u!=null;u=prev[u])out.unshift(u);return[out,dist[b]]}
/* waypoints from (x,y) to (tx,ty): by roads when that is not much longer than straight */
A.route=(x,y,tx,ty)=>{const direct=Math.hypot(tx-x,ty-y);if(direct<6)return[[tx,ty]];
  const[a,da]=nearNode(x,y),[b,db]=nearNode(tx,ty);if(!a||!b)return[[tx,ty]];
  const r=a.id===b.id?[[a.id],0]:dijk(a.id,b.id);if(!r)return[[tx,ty]];
  const len=da+r[1]+db;if(len>direct*1.5||da>direct*.8)return[[tx,ty]];
  const pts=r[0].map(id=>{const p=Camp.place(id);return[p.x,p.y]});pts.push([tx,ty]);return pts};

function go(p,tx,ty,mode){p.path=A.route(p.x,p.y,tx,ty);p.goal={x:tx,y:ty};if(mode)p.mode=mode}
function advance(p,dt,speed){let rem=(speed||p.speed)*dt;const w=W();
  while(rem>1e-6&&p.path&&p.path.length){const[tx,ty]=p.path[0],d=Math.hypot(tx-p.x,ty-p.y);
    if(d<=rem){p.x=tx;p.y=ty;rem-=d;p.path.shift()}else{p.x+=(tx-p.x)/d*rem;p.y+=(ty-p.y)/d*rem;rem=0}}
  p.x=clamp(p.x,0,w.w||1e9);p.y=clamp(p.y,0,w.h||1e9);return!(p.path&&p.path.length)}

/* ---------- rolls ---------- */
function banditRoll(rank,leader){const o={gift:null};if(R()<.55)o.style='brawler';
  let r=Camp.roll(rank,o);
  if(leader&&R()<.14){for(let i=0;i<30;i++){const g=Camp.roll(rank,{});if(g.gift){r=g;break}}}
  return r}
const NOUN=['cutthroats','wolves','reavers','robbers','knives','outlaws','ravens','hounds','thorns'];
function bandName(c){const base=nearestNamed(c).name,used=st().names;let s;for(let i=0;i<12;i++){s=`the ${base} ${pick(NOUN)}`;if(!used.includes(s))break}if(used.includes(s))s=`the ${pick(['Black','Red','Grey','Hollow'])} ${pick(NOUN)} of ${base}`;
  used.push(s);if(used.length>40)used.shift();return s}

/* ---------- camps: men waiting inside, who go out as parties and come back ---------- */
function campAI(c){return c.ai||(c.ai={men:[],deadUntil:0,loot:0})}
function growCamp(c){const a=campAI(c);if(a.deadUntil>S().t)return;if(a.deadUntil){a.deadUntil=0;for(let i=0;i<4;i++)a.men.push(banditRoll(R()<.85?0:1))}const cap=Math.min(opt.campCap+Math.floor(Camp.day()/45),18);
  for(let k=0;k<2;k++)if(a.men.length<cap&&R()<(k?.4:.9))a.men.push(banditRoll(R()<.8?0:1));if(a.men.length>cap)a.men.splice(0,a.men.length-cap)}
/* the camp's defenders, as a party the battle file can fight (always at least three men). Its id is 'camp:<id>' and it has campId. */
A.campParty=id=>{const c=Camp.place(id);if(!c||c.kind!=='camp')return null;const a=campAI(c);const men=a.men.slice();while(men.length<3)men.push(banditRoll(0));
  men.sort((x,y)=>manW(y)-manW(x));return{id:'camp:'+id,kind:'bandits',name:'the garrison of '+pcampName(c),x:c.x,y:c.y,men,speed:0,goal:null,loot:a.loot||ri(20,50),campId:id,leader:men[0]&&men[0].name}};
function clearCamp(c,by){const a=campAI(c);a.men=[];a.loot=0;a.deadUntil=S().t+24*ri(8,12);rumour(c,`${cap1(pcampName(c))} has been burned out${by?' by '+by:''}.`,'camp')}

function spawnParty(c){const a=campAI(c);if(a.men.length<4)return null;
  const big=5+Math.floor(S().renown/45)+Math.floor(Camp.day()/28),n=Math.min(a.men.length,ri(4,Math.max(4,big)));
  a.men.sort((x,y)=>manW(y)-manW(x));const men=[];while(men.length<n)men.push(a.men.splice(R()<.5?0:Math.floor(R()*a.men.length),1)[0]);
  const p={id:nid('bp'),kind:'bandits',name:a.name&&R()<.5?a.name:bandName(c),x:c.x,y:c.y,men,speed:opt.banditSpeed,goal:null,loot:ri(4,14),home:c.id,mode:'roam',path:[],born:S().t,wait:0,raids:0,pause:0,leader:men[0]&&men[0].name};
  a.name=p.name;P().push(p);st().stats.spawned++;pickTarget(p);return p}
function maxParties(){return Math.min(8,opt.maxParties+Math.floor(Camp.day()/35)+Math.floor(S().renown/120))}
const banditParties=()=>P().filter(p=>p.kind==='bandits');

/* ---------- bandit behaviour (one step of dt hours) ---------- */
function pickTarget(p){const home=Camp.place(p.home)||p,L=[];
  for(const q of W().places){if(q.kind==='camp'||q.kind==='castle')continue;const d=d2(q,home);if(d>opt.raidRange)continue;
    let w=(q.kind==='village'?3:1)/(1+d/12);if(q.ai&&q.ai.raidedAt!=null&&S().t-q.ai.raidedAt<24*4)w*=.25;if(q.id===p.last)w*=.2;L.push([q,w])}
  if(!L.length){p.mode='return';go(p,home.x,home.y);return}
  let tot=0;for(const[,w]of L)tot+=w;let r=R()*tot,t=L[0][0];for(const[q,w]of L){r-=w;if(r<=0){t=q;break}}
  p.target=t.id;p.mode='roam';go(p,t.x,t.y)}
function nearCastle(q){for(const c of places('castle'))if(d2(c,q)<14)return true;return false}
const cap1=s=>s.charAt(0).toUpperCase()+s.slice(1);
function raid(p,v){const t=S().t,a=v.ai||(v.ai={});const guard=nearCastle(v)?.4:1,weak=p.men.length<4?.5:1;
  if(a.raidedAt!=null&&t-a.raidedAt<24*4||R()>opt.raidChance*guard*weak)return false;
  a.raidedAt=t;a.raids=(a.raids||0)+1;p.raids++;p.lastRaid=t;
  let gone=0;const rec=v.stock&&v.stock.recruits;if(rec&&rec.length){const k=Math.min(rec.length,Math.max(1,Math.round(rec.length*rr(.4,.8))));
    for(let i=0;i<k;i++){const m=rec.splice(Math.floor(R()*rec.length),1)[0];gone++;if(m&&m.roll&&R()<.25&&p.men.length<14)p.men.push(m.roll)}}
  p.loot+=ri(5,16);const s=st().stats;s.raids++;s.raidedMen+=gone;
  rumour(v,pick([`${cap1(p.name)} raided ${v.name}${gone?` and drove off ${gone} of the young men`:''}.`,`Riders hit ${v.name} in the night. People say it was ${p.name}.`,`${cap1(p.name)} burned a barn at ${v.name} and took what they could carry.`]),'raid',{party:p.id});
  return true}

let PS=1;
function banditStep(p,dt){const t=S().t,pl=S().party,bs=pstr(p),ps=PS,dp=d2(p,pl),sp=opt.banditSpeed;
  if(p.pause>t)return;
  const safe=W().places.some(q=>(q.kind==='town'||q.kind==='castle')&&d2(q,pl)<2.2);/* nobody hunts a man at a town gate (the map stands you about 1.5 km from the centre) */
  if(p.mode!=='flee'&&p.mode!=='hide'&&dp<opt.sight&&!safe&&!S().over){
    if(bs>=1.15*ps&&p.mode!=='chase'){p.mode='chase';p.chaseT=0;st().stats.chases++}else if(bs<.75*ps&&bs<ps){p.mode='flee';const h=Camp.place(p.home)||p;go(p,h.x,h.y)}}
  switch(p.mode){
  case'chase':{p.chaseT=(p.chaseT||0)+dt;
    if(dp>opt.giveUp||p.chaseT>opt.chaseMax||safe||bs<ps*.9){p.mode='roam';p.pause=t+12;pickTarget(p);break}
    p.path=[[pl.x,pl.y]];advance(p,dt,opt.chaseSpeed);break}
  case'flee':{const h=Camp.place(p.home)||p;if(advance(p,dt,opt.chaseSpeed)||d2(p,h)<.6){p.mode='hide';p.wait=24}break}
  case'hide':{p.wait-=dt;if(p.wait<=0||dp>opt.sight*1.3){p.mode='roam';pickTarget(p)}break}
  case'lurk':{p.wait-=dt;if(p.wait<=0)pickTarget(p);break}
  case'return':{if(advance(p,dt,sp)){const c=Camp.place(p.home);
      if(c&&(R()<.7||p.men.length<3)){const a=campAI(c);for(const m of p.men)a.men.push(m);a.loot=(a.loot||0)+p.loot;a.men.sort((x,y)=>manW(y)-manW(x));if(a.men.length>opt.campCap+4)a.men.length=opt.campCap+4;
        const i=P().indexOf(p);if(i>=0)P().splice(i,1);st().stats.disbanded++}
      else pickTarget(p)}break}
  default:{ /* roam */
    if(advance(p,dt,sp)){const v=Camp.place(p.target);
      if(v&&v.kind==='village'){st().stats.visits++;if(d2(p,pl)>1.5)raid(p,v)}
      if(v)p.last=v.id;
      const old=S().t-p.born>24*ri(5,9)||p.raids>=3||p.men.length<3;p.mode=old||R()<.08?'return':'lurk';p.wait=ri(5,16);if(p.mode==='return'){const h=Camp.place(p.home)||p;go(p,h.x,h.y)}}}}}

/* ---------- rumours ---------- */
function rumour(at,text,kind,extra){const s=st();s.rumours.push({t:S().t,day:Camp.day(),x:at.x,y:at.y,place:at.id,text,kind,...(extra||{})});if(s.rumours.length>40)s.rumours.shift();
  const pl=S().party;if(pl&&d2(at,pl)<35)Camp.note(text);Camp.emit('rumour',{text,kind})}
/* what folk at a place are saying: recent news, nearest and newest first */
A.rumoursAt=(placeId,n=3)=>{const q=Camp.place(placeId);if(!q)return[];const t=S().t;
  return st().rumours.filter(r=>t-r.t<24*14&&d2(r,q)<45).map(r=>({r,sc:(t-r.t)/24+d2(r,q)/10+(r.place===placeId?-3:0)})).sort((a,b)=>a.sc-b.sc).slice(0,n).map(o=>o.r.text)};

/* ---------- contracts ---------- */
const contractOf=id=>S().contracts.find(c=>c.id===id);
const targetParty=c=>c.targetKind==='camp'?null:P().find(p=>p.id===c.target);
function targeted(id){return S().contracts.some(c=>c.target===id&&(c.status==='open'||c.status==='taken'))}
function rewardFor(str,lord,camp){const tr=clamp(1+(S().trust[lord]||0)/200,.75,1.25),rk=1+Math.min(S().renown,300)/600;
  const base=camp?opt.campReward+opt.campPerStr*str:opt.rewardBase+opt.rewardPerStr*str;return Math.round(base*tr*rk*rr(.9,1.12)/5)*5}
function makeContract(town){const t=S().t,ps=A.playerStrength(),lord=town.lord||null,cands=[];
  for(const p of banditParties()){if(targeted(p.id))continue;const d=d2(p,town);if(d>48)continue;const str=pstr(p);
    const fit=Math.exp(-Math.abs(Math.log(str/(ps*.9))));const wgt=fit*(1+(p.lastRaid&&t-p.lastRaid<24*8?1.2:0))/(1+d/30);cands.push({kind:'party',p,str,wgt})}
  for(const c of camps()){if(targeted(c.id))continue;const a=campAI(c);if(a.men.length<4||a.deadUntil>t)continue;const d=d2(c,town);if(d>55)continue;const str=A.strength(a.men);
    if(str>ps*2.2)continue;const fit=Math.exp(-Math.abs(Math.log(str/(ps*1.3))));cands.push({kind:'camp',p:c,str,wgt:fit*.45/(1+d/40)})}
  if(!cands.length)return null;let tot=0;for(const c of cands)tot+=c.wgt;let r=R()*tot,pk=cands[0];for(const c of cands){r-=c.wgt;if(r<=0){pk=c;break}}
  const camp=pk.kind==='camp',nm=camp?pcampName(pk.p):pk.p.name,reward=rewardFor(pk.str,lord,camp),renown=Math.round(Math.min(10,1+.35*pk.str)*(camp?1.5:1)*10)/10;
  const days=camp?ri(18,26):ri(opt.contractDays[0],opt.contractDays[1]);
  const c={id:'c'+(st().cid++),from:town.id,lord,kind:'bounty',target:pk.p.id,targetKind:camp?'camp':'party',targetName:nm,reward,renown,due:t+24*days,made:t,status:'open',str:pk.str,
    text:camp?`Burn out ${nm}. The roads are not safe while it stands.`:`Hunt down ${nm}. ${(pk.p.raids||0)?'They have been raiding.':'They prey on the roads.'}`};
  S().contracts.push(c);st().stats.contracts++;return c}
function validTarget(c){if(c.targetKind==='camp'){const p=Camp.place(c.target);return!!p&&campAI(p).men.length>=3}return!!targetParty(c)}
function rivalLive(c){return P().some(p=>p.id===c.rival)}
function refreshBoards(){const t=S().t;
  S().contracts=S().contracts.filter(c=>c.status==='open'||c.status==='taken'||t-(c.closed||0)<24*14);
  for(const c of S().contracts)if(c.status==='open'&&(t>c.due||c.rival&&!rivalLive(c)||!validTarget(c)||t-c.made>24*10&&R()<.5))c.status='gone';
  S().contracts=S().contracts.filter(c=>c.status!=='gone');
  for(const town of places('town')){const open=S().contracts.filter(c=>c.from===town.id&&c.status==='open'&&!c.rival).length,want=ri(2,opt.contractsPerTown);
    for(let i=open;i<want;i++)if(!makeContract(town))break}}

A.contractsAt=placeId=>S().contracts.filter(c=>c.from===placeId&&c.status==='open'&&!c.rival&&S().t<c.due);
A.taken=()=>S().contracts.filter(c=>c.status==='taken');
A.accept=id=>{const c=contractOf(id);A.err='';if(!c||c.status!=='open'||c.rival){A.err='That job is gone.';return false}
  if(A.taken().length>=4){A.err='You already carry four jobs.';return false}
  c.status='taken';c.takenAt=S().t;Camp.note(`You take the work at ${(Camp.place(c.from)||{}).name}: ${c.targetKind==='camp'?'clear':'hunt'} ${c.targetName}, ${c.reward} coins, ${Math.round((c.due-S().t)/24)} days.`);Camp.emit('contract',{contract:c});return true};
A.decline=id=>{const c=contractOf(id);if(!c||c.status!=='open')return false;S().contracts.splice(S().contracts.indexOf(c),1);return true};
A.abandon=id=>{const c=contractOf(id);if(!c||c.status!=='taken')return false;c.status='failed';c.closed=S().t;st().stats.failed++;if(c.lord)Camp.addTrust(c.lord,-3,`You walk away from the work on ${c.targetName}.`);return true};
/* where the target was last heard of: for the board and the map */
A.describe=c=>{if(c.targetKind==='camp'){const p=Camp.place(c.target);return p?`${c.targetName}, ${Math.round(d2(p,S().party))} km from you.`:c.targetName}
  const p=targetParty(c);if(!p)return`${c.targetName}, whereabouts unknown.`;const near=W().places.filter(q=>q.kind!=='camp').sort((a,b)=>d2(a,p)-d2(b,p))[0];
  return`${c.targetName}: last seen near ${near?near.name:'the roads'}, ${p.men.length} men.`};
/* how hard the job looks against your company now: easy, fair, hard, deadly */
A.danger=c=>{let s=c.str;if(c.targetKind==='camp'){const p=Camp.place(c.target);if(p)s=A.strength(campAI(p).men)}else{const p=targetParty(c);if(p)s=pstr(p)}
  const r=s/A.playerStrength();return r<.5?'easy':r<.9?'fair':r<1.3?'hard':'deadly'};
A.partiesNear=(x,y,r)=>P().filter(p=>Math.hypot(p.x-x,p.y-y)<=r);

function closeContract(c,ok,msg){c.status=ok?'done':'failed';c.closed=S().t;if(ok)st().stats.done++;else st().stats.failed++;if(msg)Camp.note(msg,ok)}
/* the battle file emits 'battleEnd' {party,result}. We pay out, drop the party, clear camps. */
Camp.on('battleEnd',({party,result}={})=>{if(!S()||!S().ai||!party)return;const r=result||{},t=S().t;
  const campId=party.campId||(party.id&&String(party.id).startsWith('camp:')?String(party.id).slice(5):null);
  const real=campId?null:P().find(p=>p.id===party.id);
  if(r.won){
    if(real&&real.kind==='bandits'){removeParty(real);st().stats.byPlayer++}
    else if(real&&real.kind==='rival'){if(!real.nemesis)real.men.splice(0,Math.ceil(real.men.length*.5));real.renown=Math.max(0,real.renown*.85);real.pause=t+24;real.mode='down';real.wait=24;real.contract=null;real.hunt=null}
    if(campId){const c=Camp.place(campId);if(c){clearCamp(c,'you');st().stats.byPlayer++}}
    for(const c of S().contracts){if(c.status!=='taken')continue;
      if(c.target===party.id||campId&&c.target===campId){const town=Camp.place(c.from);
        Camp.addCoin(c.reward,'bounty');Camp.addRenown(c.renown,`Bounty done: ${c.targetName}`,{witnesses:.1});if(c.lord)Camp.addTrust(c.lord,4+Math.round(c.str/4));
        closeContract(c,true,`${town?town.name:'The board'} pays ${c.reward} coins for ${c.targetName}.`);Camp.emit('contractDone',{contract:c})}}}
  else if(r.fled){if(real){real.pause=t+8;st().stats.fled++}}
  else if(real&&r.paid){real.pause=t+72;if(real.kind==='bandits'){real.mode='return';const h=Camp.place(real.home);if(h)go(real,h.x,h.y)}}
  else if(real){real.pause=t+24;if(real.kind==='bandits'){real.mode='return';const h=Camp.place(real.home);if(h)go(real,h.x,h.y)}else{real.renown+=3;leadRival(real)}}});
Camp.on('encounter',({party}={})=>{if(!S()||!S().ai||!party)return;const p=P().find(q=>q.id===party.id);if(p)p.pause=Math.max(p.pause||0,S().t+1)});
function removeParty(p){const i=P().indexOf(p);if(i>=0)P().splice(i,1)}
function failOverdue(){const t=S().t;for(const c of S().contracts){if(c.status!=='taken')continue;
  if(!validTarget(c)&&t<=c.due){closeContract(c,false,`Word comes that ${c.targetName} is finished: someone else got there first. The work is void.`);continue}
  if(t>c.due){if(c.lord)Camp.addTrust(c.lord,-6-Math.round(c.str/6));closeContract(c,false,`The time is up on ${c.targetName}. ${(Camp.place(c.from)||{}).name} will remember.`);Camp.emit('contractFailed',{contract:c})}}}

/* ---------- rival captains ---------- */
const RFIRST=['Aldric','Roland','Garrick','Hector','Osmund','Teodor','Wulfric','Brannoc','Lucan','Edric','Marek'],RLAST=['Vance','Harl','Corbin','Stannard','Redfern','Dray','Kestrel','Marrow','Thorne','Veyl'],RCO=['Free Company','Lances','Company','Sellswords','Blades'];
function makeRival(i){const towns=places('town');const home=towns[i%Math.max(1,towns.length)]||W().places[0];
  const cap=Camp.roll(i?1:2,{gift:null}),men=[cap];for(const s of(i?[1,0,0,0]:[1,1,0,0,0]))men.push(Camp.roll(s,{gift:null}));
  const nm=`${pick(RFIRST)} ${pick(RLAST)}`;cap.name=nm;
  const p={id:nid('r'),kind:'rival',name:`${nm}'s ${pick(RCO)}`,captain:nm,x:home.x,y:home.y,men,speed:opt.rivalSpeed,goal:null,loot:0,mode:'idle',path:[],wait:ri(2,10),renown:i?4:12,coin:i?40:70,pause:0,
    contract:null,hunt:null,at:home.id,fights:0,wins:0,born:S().t};
  P().push(p);st().rivals.push(p.id);return p}
const rivals=()=>P().filter(p=>p.kind==='rival');
const rivalCap=r=>Math.min(40,6+Math.floor(r.renown/9));
const rivalWage=r=>r.men.reduce((s,m)=>s+Camp.WAGE[m.st|0],0);
A.titleOf=v=>{let t=Camp.TITLES[0][0];for(const[n,a]of Camp.TITLES)if(v>=a)t=n;return t};
function rivalGain(r,base){const n=Math.round(base*opt.rivalGrowth*10)/10,t0=A.titleOf(r.renown);r.renown+=n;if(A.titleOf(r.renown)!==t0)rumour(r,`${r.name} is called ${A.titleOf(r.renown).toLowerCase()} now.`,'rival')}
function promoteRival(r){const m=r.men[Math.floor(R()*r.men.length)];if(!m||(m.st|0)>=2||R()>.1)return;Camp.raise(m);m.skill=Math.max(m.skill||0,[.2,.5,.8][m.st])}
/* a company always has a captain. When he falls in a fight you did not see, the best man left takes his place and his banner. */
function leadRival(r){if(!r.men.length||r.men.some(m=>m.name===r.captain))return;const was=r.captain,m=r.men.reduce((a,b)=>manW(b)>manW(a)?b:a);r.captain=m.name;
  r.name=`${m.name}'s ${r.name.split("'s ").pop()}`;r.nemesis=false;rumour(r,`${was} is dead. ${m.name} leads his company now.`,'rival')}
function rivalRecruit(r,town){let bought=0;const cap=rivalCap(r);
  while(r.men.length<cap&&r.coin>=25&&bought<3){const rec=town&&town.stock&&town.stock.recruits;let roll;
    if(rec&&rec.length){const m=rec.splice(Math.floor(R()*rec.length),1)[0];roll=m.roll;r.coin-=14}
    else if(r.coin>=70&&R()<.4&&town&&town.kind==='town'){roll=Camp.roll(1,{gift:null});r.coin-=65}
    else if(town&&town.kind==='town'){roll=Camp.roll(0,{gift:null});r.coin-=14}else break;
    r.men.push(roll);bought++}}
function huntStr(c){if(c.targetKind==='camp'){const p=Camp.place(c.target);return A.strength(campAI(p).men)}const p=targetParty(c);return pstr(p)}
function claim(r){const rs=pstr(r);let best=null,bv=0;
  for(const c of S().contracts){if(c.status!=='open'||c.rival||S().t>=c.due||S().t-c.made<opt.rivalClaimDelay||!validTarget(c))continue;
    if(huntStr(c)>rs*(c.targetKind==='camp'?.85:.95))continue;if(c.targetKind==='camp'&&(r.renown<50||R()<.6))continue;const tgt=c.targetKind==='camp'?Camp.place(c.target):targetParty(c),v=c.reward/(10+d2(r,tgt));if(v>bv){bv=v;best=c}}
  if(best){best.rival=r.id;r.contract=best.id;r.hunt=best.target;r.huntKind=best.targetKind;return true}return false}
function rivalTarget(r){if(!r.hunt)return null;if(r.huntKind==='camp')return Camp.place(r.hunt);return P().find(q=>q.id===r.hunt)||null}
function nearestTown(p){return places('town').sort((a,b)=>d2(a,p)-d2(b,p))[0]||W().places[0]}
function rivalStep(r,dt){const t=S().t;if(r.pause>t)return;
  if(r.mode==='down'){r.wait-=dt;if(r.wait<=0){r.mode='idle';r.wait=0}return}
  if(r.mode==='idle'){r.wait-=dt;if(r.wait>0)return;
    const town=Camp.place(r.at);if(town&&town.kind==='town')rivalRecruit(r,town);
    let have=r.contract&&contractOf(r.contract);if(have&&(have.status!=='open'||!validTarget(have))){r.contract=null;r.hunt=null;have=null}
    if(!have)r.hunt=null;
    if(!r.hunt&&R()<.5)claim(r);
    if(!r.hunt&&R()<.06){let bp=null,bd=1e9;for(const p of banditParties()){const d=d2(r,p);if(d<bd&&d<45&&pstr(p)<pstr(r)*.85){bd=d;bp=p}}if(bp){r.hunt=bp.id;r.huntKind='party'}}
    if(r.hunt){r.mode='hunt';r.rt=0;const tg=rivalTarget(r);if(tg)go(r,tg.x,tg.y);else{r.hunt=null;r.mode='idle';r.wait=6}}
    else{const L=places('town').filter(q=>q.id!==r.at),q=L.length?pick(L):town;if(q){r.at=q.id;go(r,q.x,q.y);r.mode='travel'}r.wait=ri(6,20)}
    return}
  if(r.mode==='travel'){if(advance(r,dt))r.mode='idle';return}
  if(r.mode==='hunt'){const tg=rivalTarget(r);if(!tg){r.hunt=null;r.contract=null;r.mode='idle';r.wait=4;return}
    r.rt=(r.rt||0)+dt;
    if(r.rt>60){r.hunt=null;const c=r.contract&&contractOf(r.contract);if(c)c.rival=null;r.contract=null;r.mode='idle';r.wait=6;return}
    if(Math.floor(r.rt/4)!==Math.floor((r.rt-dt)/4)||!r.path||!r.path.length)go(r,tg.x,tg.y);
    advance(r,dt);if(d2(r,tg)<1.3)rivalFight(r,tg)}}
function rivalFight(r,tg){const t=S().t,camp=tg.kind==='camp',def=camp?A.campParty(tg.id):tg;
  const res=A.resolve(r.men,def.men);r.fights++;const won=res.winner==='a';r.men=res.a.men;leadRival(r);
  const c=r.contract&&contractOf(r.contract);
  if(won){r.wins++;r.coin+=def.loot||0;
    if(camp)clearCamp(tg,r.captain+"'s company");else{removeParty(def);st().stats.byRival++;rumour(def,`${r.name} ran down ${def.name} near ${nearestNamed(def).name}.`,'rival')}
    let renown=4;if(c&&c.rival===r.id&&(c.target===def.id||c.target===tg.id)){r.coin+=c.reward;renown+=c.renown;closeContract(c,true);st().stats.rivalDone++;rumour(r,`${r.name} collected the bounty on ${c.targetName}.`,'rival')}
    rivalGain(r,renown);promoteRival(r);r.contract=null;r.hunt=null;
    const town=nearestTown(r);r.at=town.id;go(r,town.x,town.y);r.mode='travel';r.wait=ri(30,72)}
  else{if(!camp){def.men=res.b.men;def.pause=t+12;def.mode='return';const h=Camp.place(def.home);if(h)go(def,h.x,h.y)}
    if(c)c.rival=null;r.contract=null;r.hunt=null;r.renown=Math.max(0,r.renown-2);
    const town=nearestTown(r);r.at=town.id;go(r,town.x,town.y);r.mode='travel';r.wait=ri(48,96)}}
function rivalWeek(r){const w=rivalWage(r);
  if(r.coin>=w)r.coin-=w;else{r.coin=0;r.men.sort((a,b)=>(b.name===r.captain)-(a.name===r.captain)||(b.st|0)-(a.st|0));r.men.splice(1,Math.min(Math.ceil(r.men.length*.2),Math.max(0,r.men.length-2)))}/* the best paid walk first, never the captain */
  r.men.forEach(Camp.mend);/* a week is time enough for his smith too */
  r.coin+=Math.round(w*.3);r.renown+=1.2;/* escort and garrison work between fights *//* a lord's retainer, a merchant's thanks: a rival is never quite broke */
  if(r.men.length<3){r.coin+=40;rivalRecruit(r,nearestTown(r));while(r.men.length<4)r.men.push(Camp.roll(0,{gift:null}));r.renown*=.9}leadRival(r)}

/* ---------- the ladder: you and the rivals by renown ---------- */
A.ladder=()=>{const me=Camp.me(),L=[{id:'you',name:me?me.roll.name:'You',you:true,renown:Math.round(S().renown*10)/10,title:Camp.title(),men:Camp.alive().length}];
  for(const r of rivals())L.push({id:r.id,name:r.captain||r.name,company:r.name,rival:true,renown:Math.round(r.renown*10)/10,title:A.titleOf(r.renown),men:r.men.length});
  return L.sort((a,b)=>b.renown-a.renown).map((x,i)=>({...x,rank:i+1}))};

/* ---------- start and the clock ---------- */
function init(){const s=st();if(s.init||!S()||!S().world)return;s.init=1;const w=W();if(!w.parties)w.parties=[];if(!S().contracts)S().contracts=[];
  for(const c of camps()){const a=campAI(c),n=ri(7,10);for(let i=0;i<n;i++)a.men.push(banditRoll(R()<.75?0:1));a.loot=ri(15,40)}
  for(const c of camps()){const p=spawnParty(c);if(p){const L=w.places.filter(q=>q.kind==='village');if(L.length){const q=pick(L);p.x=(p.x+q.x)/2;p.y=(p.y+q.y)/2;p.path=[];pickTarget(p)}}}
  for(let i=0;i<opt.rivals;i++)makeRival(i);
  refreshBoards()}
Camp.on('new',()=>{RG=null;init()});Camp.on('load',()=>{RG=null;init();for(const r of rivals()){for(const m of r.men)if(m.st>2)m.st=2;leadRival(r)}});

function daily(){for(const c of camps())growCamp(c);
  const bp=banditParties(),cnt={};for(const p of bp)cnt[p.home]=(cnt[p.home]||0)+1;
  if(bp.length<maxParties()){for(const c of camps().sort(()=>R()-.5)){if((cnt[c.id]||0)>=2)continue;if(R()<opt.spawnChance){if(spawnParty(c))break}}}
  while(rivals().length<opt.rivals)makeRival(rivals().length);
  failOverdue()}
Camp.on('day',()=>{if(!S()||!S().world)return;init();daily()});
Camp.on('week',()=>{if(!S()||!S().world)return;init();for(const r of rivals())rivalWeek(r);refreshBoards()});

/* movement and fights, in steps of at most 1.5 hours so a long wait still behaves */
A.step=dt=>{if(!S()||!S().world)return;init();PS=A.playerStrength();const n=Math.max(1,Math.ceil(dt/1.5)),h=dt/n;
  for(let i=0;i<n;i++){for(const p of P().slice()){if(p.kind==='bandits')banditStep(p,h);else if(p.kind==='rival')rivalStep(p,h)}
    /* a rival meeting a bandit party on the road settles it unwatched */
    for(const r of rivals()){if(r.pause>S().t||r.mode==='down'||r.mode==='hunt')continue;for(const b of banditParties()){if(d2(r,b)<1.2&&(b.slip||0)<S().t){b.slip=S().t+12;if(R()<.3&&pstr(r)>pstr(b)*.8){rivalFight(r,b);break}}}}}
  failOverdue()};
Camp.on('hour',({dt}={})=>{if(dt>0)A.step(dt)});
})();
