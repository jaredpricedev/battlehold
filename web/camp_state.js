/* camp_state.js: the campaign's shared state and rules. Every other camp_*.js file reads and changes the game through this.
   One plain JSON object (Camp.S) holds everything that is saved. Time is in hours. Coin is whole coins. Renown is a number.
   Files attach their own parts as Camp.World, Camp.Towns, Camp.Battle, Camp.AI and must guard for each other's absence. */
(()=>{
const G=globalThis,Camp=G.Camp={V:1};
/* Fight and Lore are top-level consts in their files, so they are not on globalThis in a browser: look them up by name */
const FG=()=>typeof Fight!=='undefined'?Fight:G.Fight;
const R=()=>Camp.rng(),clamp=(v,a,b)=>v<a?a:v>b?b:v;

/* ---------- seeded random numbers for the campaign (the fight engine has its own) ---------- */
let rs=1;Camp.seed=s=>{rs=(s>>>0)||1};Camp.rng=()=>{rs^=rs<<13;rs>>>=0;rs^=rs>>>17;rs^=rs<<5;rs>>>=0;return rs/4294967296};
Camp.rr=(a,b)=>a+(b-a)*R();Camp.ri=(a,b)=>a+Math.floor(R()*(b-a+1));Camp.pick=L=>L[Math.floor(R()*L.length)];

/* ---------- events: Camp.on('week',fn), Camp.emit('week',data) ---------- */
const H={};Camp.on=(e,f)=>{(H[e]||(H[e]=[])).push(f);return f};Camp.off=(e,f)=>{const L=H[e];if(L){const i=L.indexOf(f);if(i>=0)L.splice(i,1)}};
Camp.emit=(e,d)=>{for(const f of(H[e]||[]).slice())try{f(d)}catch(x){console.error('Camp event',e,x)}};
/* events used: 'new' (game started), 'load', 'hour' {dt}, 'day' {day}, 'week' {week}, 'coin' {delta,why}, 'renown' {delta,why},
   'roster' (men changed), 'log' {entry}, 'rank' {title}, 'death' {man,cause}, 'desert' {man}, 'gameover' {why}, 'encounter' {party}, 'place' {place} (entered), 'leave' */

/* ---------- tables ---------- */
Camp.WAGE=[3,8,20];/* coins a week for a recruit, veteran, legend. Your own character draws no wage. */
Camp.TITLES=[['Nobody',0],['Sellsword',25],['Captain',100],['Knight',300],['Lord',800],['Great lord',2000]];
Camp.ROLE={fighter:'A strong fighter himself; weak at command',commander:'Men near him hold the line and fight better; an average fighter',balanced:'Grows the way you play',paymaster:'A weak fighter; good at paying and keeping men'};
/* backgrounds: you = your own man (rank, style hints), men = starting company, coin, renown, morale */
Camp.BG={
  knight:{name:"Disgraced knight's son",role:'fighter',blurb:'Your father lost his lands and his name. You kept his sword and two men who would not leave you.',
    you:{st:2,style:'duelist',w:'w_long'},men:[[1,{}],[1,{}]],coin:120,renown:20,morale:.7,trust:-10},
  sergeant:{name:'Mercenary sergeant',role:'commander',blurb:'Twelve years in other men\'s wars. Your captain is dead and the company is yours, what is left of it.',
    you:{st:1,style:'drill'},men:[[1,{}],[1,{}],[0,{}],[0,{}],[0,{}]],coin:60,renown:10,morale:.75,trust:0},
  survivor:{name:'Sole survivor of a burned village',role:'balanced',blurb:'A lord\'s men burned your village. Four others lived. You have a name to remember.',
    you:{st:0,style:'brawler'},men:[[0,{}],[0,{}],[0,{}],[0,{}]],coin:30,renown:0,morale:.85,trust:0,grudge:1},
  merchant:{name:"Merchant's heir",role:'paymaster',blurb:'Your father\'s money buys swords. It does not buy respect. Not yet.',
    you:{st:0,style:'drill',w:'w_sword'},men:[[1,{}],[0,{}],[0,{}],[0,{}]],coin:400,renown:0,morale:.55,trust:5}};

/* ---------- making men: a man record keeps his fight-engine roll (F.roll) plus his service ---------- */
let nid=1;
Camp.roll=(st,o={})=>{const F=FG();if(F&&F.roll){const r=F.roll(st,o);return JSON.parse(JSON.stringify(r))}
  return{st,name:'Man '+(nid),style:o.style||'drill',w:o.w||'w_sword',sh:null,skill:.2+.3*st,gift:null,scars:0,tr:[],look:{}}};
Camp.makeMan=(st,o={},extra={})=>({id:'m'+(Camp.S?Camp.S.nid++:nid++),roll:Camp.roll(st,o),joined:Camp.S?Camp.day():0,fights:0,kills:0,woundUntil:0,traits:[],log:[],dead:false,...extra});
Camp.rankOf=m=>m.roll.st;Camp.wageOf=m=>m.me?0:Camp.WAGE[m.roll.st]*(m.wageMul||1);
Camp.alive=()=>Camp.S.men.filter(m=>!m.dead);
Camp.ready=()=>Camp.alive().filter(m=>m.woundUntil<=Camp.S.t);/* fit to fight now */
Camp.me=()=>Camp.S.men.find(m=>m.me&&!m.dead);
Camp.find=id=>Camp.S.men.find(m=>m.id===id);

/* ---------- a new game ---------- */
Camp.newGame=(bgKey,yourName,seed)=>{const bg=Camp.BG[bgKey];if(!bg)throw Error('no background '+bgKey);seed=seed||(Date.now()%1e9)|0;Camp.seed(seed);
  {const F=FG();if(F&&F.reset)F.reset(seed%1e6+1)}
  Camp.S={v:Camp.V,seed,nid:1,t:8,bg:bgKey,role:bg.role,coin:bg.coin,renown:bg.renown,morale:bg.morale,owed:0,men:[],log:[],trust:{},grudge:bg.grudge?1:0,
    successor:null,over:null,party:{x:0,y:0,path:[],moving:false},world:null,contracts:[],loot:[],flags:{}};
  const you=Camp.makeMan(bg.you.st,{style:bg.you.style,...(bg.you.w?{w:bg.you.w}:{}),gift:null},{me:true});if(yourName)you.roll.name=yourName;Camp.S.men.push(you);
  for(const[st,o]of bg.men)Camp.S.men.push(Camp.makeMan(st,{gift:null,...o}));
  (Camp.World&&Camp.World.generate?Camp.World.generate:Camp.stubWorld)(seed);
  Camp.note(`${you.roll.name}, ${bg.name.toLowerCase()}, sets out with ${Camp.S.men.length-1} men and ${Camp.S.coin} coins.`);
  Camp.emit('new',Camp.S);Camp.emit('roster');Camp.save();return Camp.S};

/* a tiny world for testing when camp_world.js is absent: places on a 60 x 40 km map. Real worlds come from Camp.World.generate(seed). */
Camp.stubWorld=seed=>{const W=Camp.S.world={seed,w:60,h:40,places:[
  {id:'t1',kind:'town',name:'Ashford',x:18,y:20,lord:'l1'},{id:'t2',kind:'town',name:'Kelmarsh',x:46,y:14,lord:'l1'},
  {id:'v1',kind:'village',name:'Brackley',x:10,y:28},{id:'v2',kind:'village',name:'Hollin',x:26,y:31},{id:'v3',kind:'village',name:'Wrenby',x:38,y:24},
  {id:'v4',kind:'village',name:'Stokes',x:52,y:30},{id:'c1',kind:'castle',name:'Harrowgate',x:33,y:9,lord:'l1'},{id:'b1',kind:'camp',name:'Bandit camp',x:30,y:36}],
  roads:[['t1','v1'],['t1','v2'],['t1','c1'],['c1','t2'],['t2','v3'],['v3','v2'],['t2','v4']],lords:[{id:'l1',name:'Lord Aldous Merrow',title:'Lord of Harrowgate'}],parties:[]};
  Camp.S.party.x=18;Camp.S.party.y=21;return W};
Camp.place=id=>Camp.S.world.places.find(p=>p.id===id);

/* ---------- time ---------- */
Camp.day=()=>Math.floor(Camp.S.t/24);Camp.hourOfDay=()=>Camp.S.t%24;
Camp.dateText=()=>{const d=Camp.day(),h=Math.floor(Camp.hourOfDay());return`Day ${d+1}, ${h<5||h>=21?'night':h<12?'morning':h<17?'afternoon':'evening'}`};
/* advance the clock (the map calls this while the party moves or waits) */
Camp.tick=dt=>{const S=Camp.S;if(!S||S.over)return;const d0=Camp.day();S.t+=dt;Camp.emit('hour',{dt});
  for(let d=d0+1;d<=Camp.day();d++){Camp.emit('day',{day:d});if(d%7===0)Camp.payday(d/7)}};
Camp.wagesDue=()=>Camp.alive().reduce((s,m)=>s+Camp.wageOf(m),0);

/* weekly wages; unpaid weeks cost morale and men */
Camp.payday=week=>{const S=Camp.S,due=Camp.wagesDue()+S.owed;
  if(S.coin>=due){S.coin-=due;S.owed=0;S.morale=clamp(S.morale+.04+(S.role==='paymaster'?.04:0),0,1);Camp.note(`Wages paid: ${due} coins.`);Camp.emit('coin',{delta:-due,why:'wages'})}
  else{const paid=S.coin;S.owed=due-paid;S.coin=0;S.morale=clamp(S.morale-.18,0,1);Camp.note(`Wages short by ${S.owed} coins. The men grumble.`,1);Camp.emit('coin',{delta:-paid,why:'wages'});Camp.desertions()}
  if(S.morale<.25)Camp.desertions();Camp.emit('week',{week});Camp.save()};
/* men leave when morale is low or pay is owed: the best paid go first, since others will hire them */
Camp.desertions=()=>{const S=Camp.S,L=Camp.alive().filter(m=>!m.me).sort((a,b)=>Camp.wageOf(b)-Camp.wageOf(a));
  for(const m of L){const p=(S.owed>0?.25:0)+(S.morale<.25?.3:0)-(m.loyal||0)-(Camp.day()-m.joined)/400;if(R()<p){m.dead=true;m.gone='deserted';m.left=Camp.day();
    Camp.note(`${m.roll.name} ${m.roll.st===2?'walks out. A legend does not wait for pay.':'slips away in the night.'}`,1);Camp.emit('desert',{man:m})}}
  Camp.emit('roster')};

/* ---------- coin, renown, trust ---------- */
Camp.addCoin=(n,why)=>{const S=Camp.S;S.coin=Math.max(0,Math.round(S.coin+n));if(S.owed>0&&S.coin>0){const p=Math.min(S.owed,S.coin);S.coin-=p;S.owed-=p}Camp.emit('coin',{delta:n,why})};
/* renown: deeds are multiplied by witnesses (0 alone .. 1 a crowd or two armies) and by the foe's standing */
Camp.addRenown=(base,why,o={})=>{const S=Camp.S,k=(1+1.5*(o.witnesses||0))*(o.foe||1),n=Math.round(base*k*10)/10,t0=Camp.title();
  S.renown=Math.max(0,S.renown+n);Camp.emit('renown',{delta:n,why});if(why)Camp.note(`${why} (+${n} renown)`);
  const t1=Camp.title();if(t1!==t0){Camp.note(`They call you ${t1.toLowerCase()} now.`,1);Camp.emit('rank',{title:t1})}return n};
Camp.title=()=>{let t=Camp.TITLES[0][0];for(const[n,a]of Camp.TITLES)if(Camp.S.renown>=a)t=n;return t};
Camp.nextTitle=()=>Camp.TITLES.find(([n,a])=>a>Camp.S.renown)||null;
/* how many men will follow a captain of your standing */
Camp.cap=()=>Math.min(60,8+Math.floor(Camp.S.renown/8)+(Camp.S.flags.castle?20:0));
Camp.addTrust=(lord,n,why)=>{const T=Camp.S.trust;T[lord]=clamp((T[lord]||0)+n,-100,100);if(why)Camp.note(why)};

/* ---------- hiring, wounds, deaths ---------- */
Camp.canHire=cost=>Camp.alive().length<Camp.cap()&&Camp.S.coin>=cost;
Camp.hire=(man,cost,where)=>{if(!Camp.canHire(cost))return false;Camp.S.coin-=cost;man.joined=Camp.day();man.hiredAt=where||'';Camp.S.men.push(man);
  Camp.note(`${man.roll.name} joins${where?' at '+where:''} for ${cost} coins.`);Camp.emit('coin',{delta:-cost,why:'hire'});Camp.emit('roster');return true};
Camp.dismiss=id=>{const m=Camp.find(id);if(!m||m.me||m.dead)return;Camp.keepTrophy(m);m.dead=true;m.gone='dismissed';m.left=Camp.day();Camp.note(`${m.roll.name} is let go.`);Camp.emit('roster')};
Camp.wound=(id,days)=>{const m=Camp.find(id);if(m){m.woundUntil=Math.max(m.woundUntil,Camp.S.t+days*24);Camp.emit('roster')}};
Camp.kill=(id,cause)=>{const S=Camp.S,m=Camp.find(id);if(!m||m.dead)return;m.dead=true;m.died=Camp.day();m.cause=cause||'fell';
  Camp.note(`${m.roll.name} is dead${cause?': '+cause:''}. ${m.fights} fights, ${m.kills} killed, ${Camp.day()-m.joined} days with you.`,1);Camp.emit('death',{man:m,cause});
  if(m.me){const s=S.successor&&Camp.find(S.successor);if(s&&!s.dead){s.me=true;S.successor=null;S.role=s.roll.st===2?'fighter':s.roll.st===1?'commander':'balanced';
      S.renown=Math.round(S.renown*.6);Camp.note(`${s.roll.name} takes the company. Some of the name goes into the ground with you.`,1);Camp.emit('roster')}
    else{S.over={day:Camp.day(),why:`${m.roll.name} died ${cause||'in battle'}, and no one was named to follow.`};Camp.emit('gameover',S.over)}}
  Camp.emit('roster')};
Camp.nameSuccessor=id=>{const m=Camp.find(id);if(m&&!m.dead&&!m.me){Camp.S.successor=id;Camp.note(`${m.roll.name} is named to lead if you fall.`)}};

/* ---------- after a fight: the battle file reports what happened, this applies it ---------- */
/* r = {won:bool, fled:bool, foe:'bandits'|..., foeStanding:1, witnesses:0..1, men:[{id,alive,kills,wounded,woke,scars}], loot:coins, place:'name'} */
// Save plain values only. Old saves have full condition and no injuries.
Camp.condition=m=>({
  scars:m.scars||0,
  shieldHP:m.hadSh&&!m.sh?0:m.shieldHP??1,
  armorWear:Math.min(9,Math.round(Math.max(m.armorWear||0,m.wr?.ad||0)+Math.floor(3*(1-Math.max(0,m.hp/m.max))))),
  injury:m.injury||m.hp<m.max*.45
});
Camp.mend=r=>{r.injury=false;r.armorWear=0;r.shieldHP=1};
Camp.treat=()=>{
  for(const m of Camp.alive())Camp.mend(m.roll);
  Camp.note('The healer tends old wounds and the smith repairs your gear.');
  Camp.emit('roster');Camp.save();
};
/* trophies. A man who takes one up leaves his own arms in the wagon (r.kit), so nothing is lost when he puts it down again. */
Camp.putDown=r=>{
  if(!r.named)return false;
  (Camp.S.trophies??=[]).push({name:r.named,w:r.w});
  const kit=r.kit||{w:'w_sword',sh:null,style:'drill'};/* saves from before the wagon: he gets a plain sword */
  r.w=kit.w;r.sh=kit.sh;r.style=kit.style;delete r.named;delete r.kit;
  return true;
};
Camp.claimWeapon=(m,i)=>{
  const list=Camp.S.trophies,item=list?.[i],r=m.roll,w=item&&FG().W[item.w];
  if(!w||m.dead||r.shoots)return false;
  list.splice(i,1);Camp.putDown(r);
  r.kit={w:r.w,sh:r.sh,style:r.style};
  r.w=item.w;r.named=item.name;
  if(w.kind==='two'){r.sh=null;r.style='reaper'}
  else if(r.style==='reaper')r.style='drill';
  else if(r.style==='twin'&&w.kind!=='blade'){r.sh=null;r.style='brawler'}/* a second blade only goes with a first one */
  Camp.note(r.name+' takes up '+item.name+'.');Camp.emit('roster');Camp.save();return true;
};
Camp.ownArms=m=>{const n=m.roll.named;if(m.dead||!Camp.putDown(m.roll))return false;
  Camp.note(`${m.roll.name} puts ${n} back in the wagon.`);Camp.emit('roster');Camp.save();return true};
/* he is leaving or lies on a field you hold: his trophy stays with the company */
Camp.keepTrophy=m=>{const n=m.roll.named;if(Camp.putDown(m.roll))Camp.note(`${n} stays with the company.`)};
Camp.afterBattle=r=>{const S=Camp.S;for(const x of r.men||[]){const m=Camp.find(x.id);if(!m||m.dead)continue;
    if(!x.alive){if(r.won)Camp.keepTrophy(m);Camp.kill(m.id,x.cause||`cut down ${r.place?'near '+r.place:'in the fight'}`);continue}
    if(x.condition)Object.assign(m.roll,x.condition);
    m.fights++;m.kills+=x.kills||0;if(x.scars){m.roll.scars=(m.roll.scars||0)+x.scars}if(x.wounded)m.woundUntil=Math.max(m.woundUntil,S.t+24*(x.wounded===true?3:x.wounded));
    if(x.woke&&m.roll.gift&&!m.roll.awake){m.roll.awake=true;m.log.push(`Day ${Camp.day()+1}: his gift woke.`);Camp.note(`Something wakes in ${m.roll.name}.`,1)}
    if(x.kills)m.log.push(`Day ${Camp.day()+1}: killed ${x.kills} ${r.place?'near '+r.place:''}.`);Camp.promote(m)}
  if(r.won){if(r.loot)Camp.addCoin(r.loot,'loot');Camp.addRenown(r.renown??(4*(r.foeStanding||1)),`Victory over ${r.foe||'the enemy'}${r.place?' near '+r.place:''}`,{witnesses:r.witnesses||0})}
  S.morale=clamp(S.morale+(r.won?.06:-.12),0,1);Camp.emit('roster');Camp.save()};
/* one rank up: the engine changes his look, gear and epithet. It raises st itself and wants to see kills; its battle numbers are not kept. */
Camp.raise=r=>{const F=FG(),st=r.st,w=r.w;if(F&&F.promote){try{const t={...r,kills:99};F.promote(t);for(const k of['kills','hp','max','q','lh'])delete t[k];Object.assign(r,JSON.parse(JSON.stringify(t)))}catch(e){}}
  r.st=st+1;if(r.named)r.w=w;if(r.kit&&F&&(r.kit.sh||'').startsWith('sh_'))r.kit.sh=F.SHS[r.st]};
/* length of service and deeds raise rank; a woken gift opens the way to legend */
Camp.promote=m=>{const st=m.roll.st,days=Camp.day()-m.joined;let up=false;
  if(st===0&&(m.fights>=6||m.kills>=4)&&days>=20)up=true;else if(st===1&&m.fights>=18&&m.kills>=10&&(days>=90||m.roll.awake))up=true;
  if(!up)return false;Camp.raise(m.roll);
  m.roll.skill=Math.max(m.roll.skill||0,[.2,.5,.8][st+1]);m.log.push(`Day ${Camp.day()+1}: became a ${['recruit','veteran','legend'][st+1]}.`);
  Camp.note(`${m.roll.name} is a ${st+1===2?'legend':'veteran'} now.`,1);return true};

/* ---------- the chronicle ---------- */
Camp.note=(text,big)=>{const e={day:Camp.S?Camp.day():0,text,big:!!big};if(Camp.S){Camp.S.log.push(e);if(Camp.S.log.length>400)Camp.S.log.splice(0,100)}Camp.emit('log',{entry:e})};

/* ---------- save / load (local to this browser; may be unavailable) ---------- */
const KEY='battlehold.save.v1';
/* hold: a battle is being settled. Its results reach the save all together (camp_battle.js), never half of them. */
Camp.hold=false;
Camp.save=()=>{if(Camp.hold)return;try{localStorage.setItem(KEY,JSON.stringify(Camp.S))}catch(e){}};
/* saves from before round 16: a promotion could skip a rank (st 3), and his wage then turned the purse into NaN, which JSON writes as null */
const fix=s=>{const n=(k,d)=>{if(!Number.isFinite(s[k]))s[k]=d};n('coin',0);n('owed',0);n('morale',.5);n('renown',0);
  for(const m of s.men){if(m.roll.st>2)m.roll.st=2;for(const k of['hp','max','q'])delete m.roll[k]}};
Camp.hasSave=()=>{try{return!!localStorage.getItem(KEY)}catch(e){return false}};
Camp.load=()=>{try{const s=JSON.parse(localStorage.getItem(KEY));if(!s||s.v!==Camp.V)return false;fix(s);Camp.S=s;Camp.seed(s.seed+s.t*7919);Camp.emit('load',s);Camp.emit('roster');return true}catch(e){return false}};
Camp.wipe=()=>{try{localStorage.removeItem(KEY)}catch(e){}};
})();
