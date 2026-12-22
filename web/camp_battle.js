/* camp_battle.js: the encounter dialog and the real fight for Battlehold's campaign.
   Camp.on('encounter') (or Camp.Battle.start({party})) -> dialog (fight / flee / pay off) -> the fight in #battle with the real engine
   (Fight, Band, Ranged, Paint, Draw, Marks, FX, cloth) -> Camp.afterBattle(result) -> results card -> Camp.emit('battleEnd',{party,result}) -> back to the map.
   This file COPIES the render loop, camera and overlay out of main.js (the lab's driver) instead of patching it: main.js is one closure bound to the
   lab's DOM and mode machine, so an "embedded mode" would touch half of it. Nothing shared is edited; the lab and tq.py are untouched.
   Public: Camp.Battle = {start({party}), fight(party,opts), headless(party,opts), strength(rolls), active, mercy, _t (test handles)} */
(()=>{
const G=globalThis,C=G.Camp;if(!C)return;
/* camp_state.js reads G.Fight, but Fight is a page-level const and not a property of window: expose it so Camp.roll makes real men (loads before the game starts) */
if(typeof Fight!=='undefined'&&!G.Fight)G.Fight=Fight;
const hasDOM=typeof document!=='undefined'&&!!document.getElementById;
const clamp=(v,a,b)=>v<a?a:v>b?b:v,PI=Math.PI;
const Fx=()=>typeof Fight!=='undefined'?Fight:G.Fight;
const $=i=>document.getElementById(i);
const el=(t,x,c,a)=>{const e=document.createElement(t);if(x!=null)e.textContent=x;if(c)e.className=c;if(a)for(const k in a)e.setAttribute(k,a[k]);return e};
const cap=s=>s?s[0].toUpperCase()+s.slice(1):s;
const R=()=>C.rng();/* campaign dice (saved games stay repeatable); the engine has its own */

const Battle=C.Battle={active:false,rescue:.7,mercy:{0:.35,1:.45,2:.55},fieldCap:20,speed:1};
const ROLE_TEXT={fighter:'Hits hard and is tougher than most.',commander:'Men near him hold steady and hit harder.',paymaster:'A poor fighter. Keep him behind the line.',balanced:'An even hand.'};
const ROLE_NAME={fighter:'Fighter',commander:'Commander',paymaster:'Paymaster',balanced:'All-rounder'};

/* =============================================================== strength ============ */
const power=r=>{r=r.roll||r;const st=r.st||0;let p=[1,2.4,6][st]*(.8+.5*(r.skill||.3));if(r.gift)p*=r.awake?1.35:1.1;if(r.shoots)p*=.8;return p};
const roleBonus={fighter:.12,commander:.14,paymaster:-.05,balanced:.02};
Battle.strength=(rolls,withMe)=>{rolls=rolls.map(r=>r.roll||r);const s=C.AI&&C.AI.strength?C.AI.strength(rolls):rolls.reduce((a,r)=>a+power(r),0);return withMe?s*(1+(roleBonus[C.S&&C.S.role]||0)):s};
const rank3=n=>['recruit','veteran','legend'][n]||'recruit';
function describe(rolls){const n=[0,0,0];let sh=0;for(const r of rolls){n[(r.roll||r).st||0]++;if((r.roll||r).shoots)sh++}
  const p=[];if(n[0])p.push(n[0]+(n[0]===1?' raw recruit':' raw recruits'));if(n[1])p.push(n[1]+(n[1]===1?' veteran':' veterans'));if(n[2])p.push(n[2]+(n[2]===1?' hard old fighter':' hard old fighters'));
  return p.join(', ')+(sh?` (${sh} with bows)`:'')}
const verdict=r=>r>2.4?['You should crush them.','good']:r>1.4?['You have the better of it.','good']:r>.85?['An even fight. Men will die on both sides.','even']:r>.55?['They are stronger than you.','bad']:['They would cut you to pieces.','bad'];

/* =============================================================== helpers on the world ============ */
const partyList=()=>(C.S&&C.S.world&&C.S.world.parties)||[];
const dropParty=p=>{const L=partyList(),i=L.indexOf(p);if(i>=0)L.splice(i,1);else{const j=L.findIndex(q=>q.id===p.id);if(j>=0)L.splice(j,1)}};
const nearPlace=p=>{const W=C.S&&C.S.world;if(!W||!p)return null;let b=null,d=1e9;for(const q of W.places||[]){if(q.kind==='camp')continue;const e=Math.hypot(q.x-p.x,q.y-p.y);if(e<d){d=e;b=q}}return b&&d<9?{place:b,d}:null};
const myMen=()=>C.ready();/* fit to fight */
const foeRolls=p=>(p.men||[]).map(x=>x.roll||x);
function mySpeed(){const S=C.S,n=C.alive().length,hurt=n?(n-C.ready().length)/n:0;const w=C.World&&C.World.speed;if(w)try{return w()}catch(e){}return 5*(1-.012*n)*(1-.3*hurt)}
function fleeChance(p){const n=C.ready().length,m=foeRolls(p).length,sp=p.speed||4.6,r=mySpeed()/sp;return clamp(.5+.8*(r-1)+.02*(n-m),.08,.9)}
function payCost(p){return Math.max(12,Math.round(foeRolls(p).reduce((a,r)=>a+C.WAGE[r.st||0],0)*1.6+8))}
const hold=(p,hours)=>{p.hold=Math.max(p.hold||0,C.S.t+hours)};/* the AI/map should leave this party alone until this hour */

/* =============================================================== the fight: setup ============ */
const C0=[-2,-27];
const EX={0:{none:5,x_sash:2,x_scarf:2,x_roll:1.5,x_belt:1.5,x_bracer:1},1:{x_brig:2,x_lam:2,x_tabard:1.6,x_belt:2.2,x_pauld1:1.4,x_bracer:1.8,x_greave:1.4,x_roll:1,x_scarf:1.2,x_sash:1.2},2:{x_plate:2,x_tabard:1.2,x_scale:1.6,x_trophy:2.4,x_belt:1.6,x_greave:1.6,x_pauld2:1.2,x_bracer:1.2}},CHEST=['x_brig','x_lam','x_plate','x_tabard'],OVER=['x_scale','x_pauld1','x_pauld2'];
/* extra gear by rank, the lab's dress(); drawn once per man and kept on his roll so he looks the same next time */
function dress(m){if(m.look.extra||typeof Paint==='undefined'||!Paint.has)return m;const F=Fx(),n=m.st===0?(F.R()<.6?1:F.R()<.5?2:0):2+(F.R()*2|0),o=[],t=EX[m.st]||EX[0];
  for(let i=0;i<14&&o.length<n;i++){const x=F.pick(t);if(x==='none'){if(F.R()<.5)break;continue}if(o.includes(x)||!Paint.has(x+'_near')||CHEST.includes(x)&&o.some(y=>CHEST.includes(y))||OVER.includes(x)&&(m.st===2&&x!=='x_scale'||o.some(y=>OVER.includes(y)))||x==='x_scale'&&m.look.fur||x==='x_roll'&&m.look.cloak)continue;o.push(x)}
  m.look.extra=o;return m}
const clone=r=>JSON.parse(JSON.stringify(r));

/* build a battle: B holds everything. party.men are rolls; my men are records (their roll goes in). */
function setup(party,o={}){const F=Fx();if(!F)throw Error('no fight engine');
  F.mode="band";F.reset(1+C.ri(1,900000));F.slow=1;F.hold=0;
  const B={party,o,t:0,phase:'fight',done:false,endT:0,mine:[],foes:[],all:[],reserve:[],res:null,log:[],sideN:[0,0],start:[0,0],drops:0,woke:new Set(),T:{},role:C.S.role||'balanced',caught:!!o.caught,retreatAt:-1,hp:0,kills:0};
  const ready=myMen().slice(),me=C.me&&C.me(),meReady=me&&ready.includes(me);
  let myL=ready.map(r=>({rec:r,roll:clone(r.roll),me:r.me})),foeL=foeRolls(party).map((r,i)=>({idx:i,roll:clone(r)}));
  /* field limit: the engine's band tactics suit up to about 20 a side; the rest wait behind and are settled by the result (see finish) */
  const capN=Battle.fieldCap,pw=x=>power(x.roll)+(x.me?100:0);
  myL.sort((a,b)=>pw(b)-pw(a));B.reserve=myL.splice(capN);foeL.sort((a,b)=>power(b.roll)-power(a.roll));B.foeReserve=foeL.splice(capN);
  const place=(L,t)=>{const sg=t?-1:1,sh=L.filter(x=>x.roll.shoots),fr=L.filter(x=>!x.roll.shoots);
    /* strongest in front and in the middle, the rest to the sides and behind */
    fr.sort((a,b)=>pw(b)-pw(a));const n1=fr.length>9?Math.ceil(fr.length*.55):fr.length,rows=[fr.slice(0,n1),fr.slice(n1)];
    const slots=(k)=>{const a=[];for(let i=0;i<k;i++)a.push(i);a.sort((p,q)=>Math.abs(p-(k-1)/2)-Math.abs(q-(k-1)/2)||R()-.5);return a};
    const out=[];rows.forEach((row,ri)=>{const k=row.length,sl=slots(k),d=(B.caught&&t===0?5.2:8)+ri*2.2,dx=1.7;row.forEach((x,i)=>{const s=sl[i];
        out.push({x,px:C0[0]+(s-(k-1)/2)*dx+(R()-.5)*.6,py:C0[1]+sg*(d+(R()-.5)*1),h:sg*-PI/2*1,shoot:false})})});
    sh.forEach((x,i)=>out.push({x,px:C0[0]+(i-(sh.length-1)/2)*3.4+(R()-.5)*.6,py:C0[1]+sg*13.5,h:sg*-PI/2,shoot:true}));
    return out};
  const mk=(p,t)=>{const roll=dress(p.x.roll),k=F.man({...roll,t,x:p.px,y:p.py,h:t?PI/2:-PI/2,kills:0,stay:600,fight:true});if(k.shoots&&typeof Ranged!=='undefined'){Ranged.equip(k,k.shoots);k.hx=k.x;k.hy=k.y}return k};
  const mineP=place(myL,0),foeP=place(foeL,1);
  for(const p of mineP){const m=mk(p,0);m.rec=p.x.rec.id;m.recd=p.x.rec;m.mine=p.x.me?1:0;if(p.x.me){B.me=m}B.mine.push(m);B.all.push(m)}
  for(const p of foeP){const m=mk(p,1);m.pidx=p.x.idx;B.foes.push(m);B.all.push(m)}
  for(const m of B.all){
    if(m.injury){m.q.spd-=.08;m.stam=.72;m.skill=Math.max(.1,m.skill-.06)}
    if(F.shieldy(m)){
      if(!m.shieldHP){m.hadSh=1;m.sh=null}
      else{m.dents=Math.round(9*(1-m.shieldHP));F.syncWear(m)}
    }
    if(m.armorWear)F.wreck.dent(m,m.armorWear);
    if(m.name===party.captain)m.officer=true;
  }
  if(party.campId||party.kind==='patrol'||party.kind==='camp')F.field.install(...C0);
  B.start=[B.mine.length,B.foes.length];
  /* morale: unpaid, tired men fight with less nerve */
  const mor=C.S.morale??.7;
  for(const m of B.mine){m.morale=.5+.5*mor;m.q0={};for(const k of['dmg','steady','timid','def','agg'])m.q0[k]=m.q[k]||0;m.q0.dmg=m.q.dmg||1;m.q0.agg=m.q.agg||1;if(!m.mine&&mor<.5)m.q.timid=m.q0.timid+=(.5-mor)*1.2}
  /* your own man: the role effect */
  if(B.me){const m=B.me,role=B.role;m.q0=m.q0||{};const b=(f,hp,sk)=>{m.q.dmg=(m.q.dmg||1)*f;m.q0.dmg=m.q.dmg;m.max*=hp;m.hp=m.max;m.skill=clamp(m.skill+sk,.05,.95)};
    if(role==='fighter')b(1.25,1.6,.1);else if(role==='paymaster')b(.8,1.05,-.08);else if(role==='commander')b(1,1.35,0);else b(1.03,1.3,.03);
    m.name=m.name||'You'}
  if(!B.me&&me&&!meReady)B.sideline=me;/* hurt: stays behind */
  /* Band tactics: start the lines; a caught party skips the opening march */
  Band.start(B.T,F.men);for(const m of F.men)if(m.shoots){m.hx=m.x;m.hy=m.y}
  if(B.caught){B.T.ph=2;for(const m of F.men)if(m.bd)m.bd.go=m.t===1?R()*.6:R()*1.2}
  B.note=s=>{B.log.unshift(s);if(B.log.length>40)B.log.pop();if(Battle.ui)Battle.ui.say(s)};
  return B}

/* =============================================================== the fight: tick ============ */
const standing=(B,t)=>B.all.filter(m=>m.t===t&&!m.dead&&!m.routed&&!m.flee);
function flee(B,m,delay){if(m.dead||m.flee)return;m.flee=1;m.fleeAt=B.t+(delay||0);if(m.duel)Fx().unpair(m.duel)}
function aura(B){const F=Fx(),me=B.me;if(!me||me.dead||B.role!=='commander')return;
  for(const m of B.mine){if(m===me||m.dead||!m.q0)continue;const near=Math.hypot(m.x-me.x,m.y-me.y)<6.5;m.near=near;m.q.steady=m.q0.steady+(near?.6:0);m.q.timid=Math.max(-.6,m.q0.timid-(near?.7:0));m.q.dmg=m.q0.dmg*(near?1.14:1);m.q.def=m.q0.def+(near?.12:0)}}
/* a badly hurt captain gets one chance: a man at his side hauls him out of the line. He lives, hurt, and is out of the fight (Battle.rescue = chance, 0 turns it off) */
function rescue(B){const me=B.me;if(!me||me.dead||B.rescued||me.flee||me.hp>=me.max*.4)return;const ally=B.mine.find(m=>m!==me&&!m.dead&&!m.routed&&!m.flee&&Math.hypot(m.x-me.x,m.y-me.y)<6);B.rescued=1;
  if(ally&&R()<Battle.rescue){me.hp=Math.max(me.hp,me.max*.22);me.flee=1;me.rest=1;me.fleeAt=B.t;if(me.duel)Fx().unpair(me.duel);B.note(`${first(ally)} hauls ${first(me)} out of the line, alive.`);Fx().slowmo(.9,.3)}}
function fleeMove(B,m){if(B.t<m.fleeAt)return;if(m.clip&&!m.clip.soft)return;const sg=m.t?-1:1;if(m.rest){m.fight=false;m.run=2.8;m.tx=m.x;m.ty=C0[1]+sg*15;m.hh=Math.atan2(m.ty-m.y,m.tx-m.x);if(Math.abs(m.y-m.ty)<1)m.run=0;return}m.fight=false;m.run=3.6;m.tx=m.x+(m.x>C0[0]?1:-1)*3;m.ty=C0[1]+sg*60;m.hh=Math.atan2(m.ty-m.y,m.tx-m.x);
  if(Math.abs(m.y-C0[1])>30&&!m.gone){m.gone=1;const F=Fx(),i=F.men.indexOf(m);if(i>=0)F.men.splice(i,1)}}
function tick(B,dt){const F=Fx();B.t+=dt;
  const a=standing(B,0),b=standing(B,1);
  if(B.phase==='fight'){
    aura(B);rescue(B);
    /* breaking: a beaten side runs; your men run when you sound the retreat or lose their captain */
    if(B.retreatAt<0){
      if(B.start[1]>=4&&b.length<=Math.ceil(B.start[1]*.34)&&a.length>b.length&&!B.foeBroke){B.foeBroke=1;B.note(`${B.party.kind==='rival'?'The rival company':B.party.kind==='patrol'?'The patrol':'The bandits'} break${B.party.kind==='bandits'?'':'s'} and run${B.party.kind==='bandits'?'':'s'}!`);for(const m of b)flee(B,m,R()*1.4)}
      if(B.t>150&&!B.foeBroke&&!B.myBroke){if(a.length>=b.length){B.foeBroke=1;for(const m of b)flee(B,m,R()*1.4)}else Battle.retreat(B,'The fight is going nowhere. Your men pull back.')}
      if(B.start[0]>=3&&(!B.me||B.me.dead)&&a.length<=Math.ceil(B.start[0]*.3)&&b.length>a.length*1.5&&!B.myBroke)Battle.retreat(B,'Without their captain the survivors break and run.')
    }
    const endIt=o=>{B.phase='end';B.endT=0;B.outcome=o;B.endNote()};
    if(B.retreatAt>=0){if(B.t>=B.retreatAt)endIt(B.mine.some(m=>!m.dead)?'fled':'lost')}
    else if(a.length===0||b.length===0)endIt(a.length>0||b.length===0&&a.length===0?'won':'lost')
  }
  const act=B.all.filter(m=>!m.dead&&!m.routed&&!m.flee);
  for(const m of B.all)if(m.flee&&!m.dead&&!m.gone)fleeMove(B,m);
  if(B.phase==='fight'){const A=act.filter(m=>m.t===0),Bb=act.filter(m=>m.t===1);if(A.length&&Bb.length)Band.tick(dt,act,B.T);if(typeof Ranged!=='undefined')Ranged.tick(dt,F.men)}
  else{B.endT+=dt;if(!B.endDone){B.endDone=1;for(const d of[...F.duels])F.unpair(d)}
    const winT=B.outcome==='won'?0:B.outcome==='lost'?1:-1;
    for(const m of B.all){if(m.dead||m.flee)continue;m.fight=false;m.tx=m.x;m.ty=m.y;if(m.t===winT&&B.endT>.5&&R()<dt*.9)F.cheer(m)}
    if(typeof Ranged!=='undefined')for(const m of B.all)if(m.shoots&&!m.dead&&m.side&&!m.clip&&B.endT>.5){m.side=0;Ranged.draw(m)}
    if(B.endT>(B.outcome==='fled'?.5:2.8)&&!B.done)B.done=true}}

/* the retreat: your men turn and run, the fight ends a few seconds later */
Battle.retreat=(B,why)=>{B=B||Battle.cur;if(!B||B.phase!=='fight'||B.retreatAt>=0)return;B.myBroke=1;B.retreatAt=B.t+3.6;B.note(why||'You sound the retreat.');for(const m of B.mine)if(!m.dead)flee(B,m,R()*.9)};

/* =============================================================== results ============ */
/* which limb a lost-joints mask took, in words, or '' */
const lostPart=l=>l&(1<<5|1<<6)?'sword arm':l&(1<<3|1<<4)?'shield arm':l&(1<<10|1<<11)?'right leg':l&(1<<7|1<<8)?'left leg':'';
function finish(B){const S=C.S,F=Fx(),out=B.outcome,won=out==='won',fled=out==='fled',party=B.party;
  const pl=B.near=nearPlace(party),deadFoe=B.foes.filter(m=>m.dead),killsTotal=B.mine.reduce((s,m)=>s+(m.kills||0),0);
  const fieldLoss=B.mine.length?B.mine.filter(m=>m.dead).length/B.mine.length:0;
  const men=[],fell=[],crawled=[],hurt=[],woke=[];
  const maimedOut=[];/* lead, battle damage: a lost head is final; a man who lives through losing a limb leaves the company */
  for(const m of B.mine){const rec=m.recd;let alive=!m.dead,days=0,cause;const lost=m.lost||0,noHead=lost&4;if(noHead)alive=false;
    if(!alive&&won&&!noHead&&!rec.me&&R()<Battle.mercy[rec.roll.st||0]){alive=true;days=5+Math.round(R()*5);crawled.push(rec)}
    else if(!alive){cause=`cut down fighting ${party.name||'the enemy'}`+(B.near?' near '+B.near.place.name:'')}
    if(alive&&!days){const f=m.hp/m.max;if(f<.5)days=Math.max(2,Math.min(10,Math.round(2+(1-f)*8)))}
    const x={id:rec.id,name:rec.roll.name,condition:C.condition(m),alive,kills:m.kills||0,wounded:alive?days:0,cause};
    if(alive&&m.awake&&m.gift&&!rec.roll.awake)x.woke=1;
    if(alive&&m.hp/m.max<.45&&m.scars<4&&R()<.5)x.scars=1;
    if(alive&&lostPart(lost)){x.wounded=Math.max(x.wounded,10);if(rec.me){rec.roll.lost=(rec.roll.lost||0)|lost}else maimedOut.push([rec,lostPart(lost)])}
    if(x.woke)woke.push(rec);if(!alive)fell.push(rec);else if(days&&!crawled.includes(rec))hurt.push(rec);men.push(x)}
  /* the ones who stayed behind the line: they bleed a little with the field */
  for(const x of B.reserve){const rec=x.rec;let alive=true,w=0;if(!fled&&R()<.12+.5*fieldLoss*.3)w=2+(R()*4|0);if(!won&&!fled&&R()<fieldLoss*.2)alive=false;if(!alive)fell.push(rec);men.push({id:rec.id,alive,kills:0,wounded:w,cause:'lost in the rout'})}
  /* loot: the party's purse and what a fallen man carried */
  let loot=0;if(won){loot=party.loot||0;for(const m of deadFoe)loot+=[2+(R()*3|0),6+(R()*7|0),25+(R()*15|0)][m.st||0]||0;for(const x of B.foeReserve||[])loot+=2;loot=Math.round(loot)}
  const myStr=Battle.strength(myMen().map(r=>r.roll),true),foeStr=Battle.strength(foeRolls(party)),stand=clamp(foeStr/Math.max(1,myStr),.4,2.5)*(party.kind==='rival'?1.4:1);
  const witnesses=party.witnesses!=null?party.witnesses:pl&&pl.d<4?clamp(.45-pl.d*.08,.1,.45):0;
  const c0=S.coin,r0=S.renown,res={won,fled,foe:party.kind==='rival'?'the rival company':party.kind==='patrol'?'the patrol':'the bandits',foeStanding:fled?0:stand,witnesses,men,loot,place:pl?pl.place.name:undefined};
  if(fled)res.foeStanding=0;
  const took=[];
  if(won)for(const m of deadFoe){
    const w=m.disarmed||m.w;
    if(m.st!==2||!F.W[w]||m.shoots)continue;
    const name=m.name+"'s "+F.W[w].nm;
    (S.trophies??=[]).push({name,w});took.push(name);C.note('Recovered '+name+'. Hand it out on the Men screen.',1);
  }
  const rival=party.kind==='rival'&&B.foes.find(m=>m.name===party.captain&&!m.dead);
  if(rival){
    const roll=party.men[rival.pidx];
    Object.assign(roll,C.condition(rival));
    roll.encounters=(roll.encounters||0)+1;
    roll.scars=Math.min(4,Math.max(roll.scars,roll.encounters));
    roll.lesson=won?'cautious':'bold';
    party.nemesis=true;
    C.note(roll.name+' survived. Your paths have crossed '+roll.encounters+' times.',1);
  }else party.nemesis=false;
  C.afterBattle(res);
  for(const[rec,part]of maimedOut){if(rec.dead)continue;if(won)C.keepTrophy(rec);rec.dead=true;rec.gone='maimed';rec.left=C.day();C.note(`${rec.roll.name} lived, but lost his ${part}. He leaves the company.`,1)}if(maimedOut.length)C.emit('roster');
  let robbed=0;if(!won&&!fled&&S.coin>0){robbed=Math.round(S.coin*(.2+R()*.2));C.addCoin(-robbed,'robbed');C.note(`${cap(party.name||'The enemy')} strip the dead and take ${robbed} coins.`,1)}
  /* what is left of them */
  if(!won||party.nemesis){const keep=party.men.filter((r,i)=>B.foes.some(m=>m.pidx===i&&!m.dead)||(B.foeReserve||[]).some(x=>x.idx===i));party.men=keep;if(!party.men.length)party.men=[];hold(party,fled?5:12)}
  const rep={won,fled,out,kills:killsTotal,fell:fell.map(r=>r.roll.name),crawled:crawled.map(r=>r.roll.name),hurt:hurt.map(r=>r.roll.name),woke:woke.map(r=>r.roll.name),fought:B.mine.length+B.reserve.length,foes:B.start[1]+(B.foeReserve||[]).length,foesDead:deadFoe.length,loot,robbed,coin:S.coin-c0,renown:Math.round((S.renown-r0)*10)/10,
    top:B.mine.slice().sort((a,b)=>(b.kills||0)-(a.kills||0))[0],took,maimed:maimedOut.map(([r,part])=>[r.roll.name,part]),alive:men.filter(x=>x.alive).length,me:B.me?{dead:!!B.me.dead,hp:B.me.hp/B.me.max}:null};
  rep.res=res;B.report=rep;return rep}

/* end of everything: emit and tidy the party */
function close(B,rep){const party=B.party,S=C.S;
  const result={...rep.res,kills:rep.kills,lost:rep.fell.length,hurt:rep.hurt.length,loot:rep.loot,robbed:rep.robbed,foesDead:rep.foesDead,coin:rep.coin,renown:rep.renown};
  if(B.closed)return;B.closed=true;C.hold=false;
  if(rep.won&&!party.nemesis)party.men=[];
  if(rep.fled)displace(party,1.0);/* before battleEnd: the map then steps you back onto dry land if need be */
  else if(rep.won&&party.nemesis){const d=displace(party,0),W=S.world;party.x=clamp(party.x-d[0]*3,0,W.w||1e9);party.y=clamp(party.y-d[1]*3,0,W.h||1e9);party.path=[]}/* the beaten rival is the one who gives ground */
  C.emit('battleEnd',{party,result});
  if(rep.won&&!party.nemesis)dropParty(party);
  Battle.active=false;Battle.cur=null;
  if(S&&!S.over&&C.tick)C.tick(rep.fled?.4:1);
  C.save&&C.save()}
function displace(party,km){const S=C.S,p=S.party,W=S.world;if(!p||!party)return[0,0];let dx=p.x-party.x,dy=p.y-party.y,l=Math.hypot(dx,dy);if(l<1e-6){const a=R()*PI*2;dx=Math.cos(a);dy=Math.sin(a);l=1}p.x=clamp(p.x+dx/l*km,0,W&&W.w||1e9);p.y=clamp(p.y+dy/l*km,0,W&&W.h||1e9);p.path=[];p.moving=false;return[dx/l,dy/l]}

/* =============================================================== headless: no screen, for tests and for browsers without WebGL 2 ============ */
Battle.headless=(party,o={})=>{const F=Fx(),B=setup(party,o),keep={...F.hooks};B.endNote=()=>{};Battle.cur=B;
  const dtl=o.dt||1/60;let n=0;F.hooks.tick=dt=>tick(B,dt);F.hooks.die=m=>dieHook(B,m);F.hooks.wake=m=>wakeHook(B,m);
  for(;!B.done&&n<60*400;n++)F.step(dtl);
  Object.assign(F.hooks,{tick:keep.tick,die:keep.die,wake:keep.wake});if(!B.done){B.outcome=standing(B,0).length>=standing(B,1).length?'won':'lost'}
  const rep=finish(B);Battle.cur=null;if(o.emit!==false)close(B,rep);else{Battle.active=false}return{B,rep,steps:n}};
function dieHook(B,m){if(!B||!B.mine)return;if(m===B.me){B.note(`${m.name} is dead.`);const F=Fx();F.slowmo(1.8,.2)}
  else if(m.t===0)B.note(`${m.name} falls.`);else if(B.foes&&B.foes.includes(m)&&!B.foeBroke&&standing(B,1).length<=1){Fx().slowmo(1.2,.22)}}
function wakeHook(B,m){if(!B||!B.all||!B.all.includes(m))return;B.woke.add(m);if(Battle.ui&&Battle.ui.wakeFx&&gl)Battle.ui.wakeFx(m)}

/* =============================================================== the screen ============ */
let ui=null,gl=null;/* gl: {cv, ov, ox, V, cam, ...} */
const CSS=`
.bdlg{position:fixed;inset:0;z-index:60;display:grid;place-items:center;padding:14px;background:rgba(10,28,36,.58);overflow:auto}
.bd-card{width:min(560px,100%);display:grid;gap:11px;box-shadow:0 8px 30px #0006;border:2px solid #1b151255}
.bd-card h2{font-size:34px;color:var(--deep)}.bd-card .sub{font-weight:700;color:var(--blood);margin:-6px 0 0;font-size:18px}.bd-card p{margin:0}.bd-card .fl{font-style:italic}
.bd-cmp{display:grid;gap:7px;background:#1b15120d;border-radius:4px;padding:10px 12px}.bd-row{display:grid;grid-template-columns:62px 1fr;gap:3px 10px;align-items:center}.bd-row b{font-size:16px}
.bd-bar{height:14px;background:#1b15121a;border-radius:3px;overflow:hidden;grid-column:2}.bd-bar i{display:block;height:100%;border-radius:3px}.bd-row small{grid-column:2;font-size:15px;opacity:.85;line-height:1.25}
.bd-verdict{font-weight:700;font-size:18px}.bd-verdict.good{color:#1c6a45}.bd-verdict.even{color:#7a5410}.bd-verdict.bad{color:var(--blood)}
.bd-opts{display:grid;gap:8px}.bd-opts button{display:grid;gap:3px;justify-items:start;text-align:left;padding:9px 14px;min-height:54px;background:var(--deep)}.bd-opts button.go{background:var(--saf);color:var(--ink)}
.bd-opts button small{font:500 15px/1.2 "Alegreya Sans",sans-serif;opacity:.85}.bd-opts button:disabled small{opacity:.9}
#battle{background:#d9c998;overflow:hidden;z-index:20}#battle canvas{position:absolute;inset:0;width:100%;height:100%;display:block}#bov{pointer-events:none}#bcv{touch-action:none;cursor:grab}
.bhud{position:absolute;pointer-events:none}.bhud>*{pointer-events:auto}
#bside{left:12px;top:12px;display:grid;gap:6px;width:min(300px,calc(100% - 24px))}
.bchips{display:flex;gap:6px}.bchip{padding:5px 12px;border-radius:4px;font-weight:700;font-size:17px;background:var(--deep);color:var(--stone)}.bchip.foe{background:#6e1f14}.bchip.you{background:var(--saf);color:var(--ink)}
#byou{background:color-mix(in srgb,var(--deep) 90%,transparent);border-radius:4px;padding:7px 11px;font-size:15px;line-height:1.3;display:grid;gap:4px}#byou b{font-size:17px;color:var(--saf)}#byou .hpb{height:6px;background:#0007;border-radius:3px;overflow:hidden}#byou .hpb i{display:block;height:100%;background:#3fa0b6}
#bsay{right:12px;top:12px;width:min(330px,42vw);margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:4px;pointer-events:none}#bsay li{background:color-mix(in srgb,var(--deep) 86%,transparent);padding:6px 11px;border-radius:4px;font-size:16px;line-height:1.3}#bsay li:nth-child(n+4){opacity:.55}#bsay li.big{background:var(--saf);color:var(--ink);font-weight:700}
#bbar{left:12px;right:12px;bottom:12px;display:flex}#bbar .set{display:flex;gap:3px}
#bbar button.danger{background:var(--blood)}#bbar button.danger:hover{background:#a8341f}
#bwake{position:absolute;left:0;right:0;bottom:22%;text-align:center;pointer-events:none;opacity:0;transition:opacity .35s;color:#1b1512;padding:0 16px}#bwake.on{opacity:1}#bwake b{display:block;font:700 clamp(40px,7vw,90px)/.95 "Grenze Gotisch","Alegreya Sans",serif}#bwake span{display:inline-block;margin-top:8px;background:var(--saf);padding:6px 16px;font-size:clamp(18px,2vw,24px);font-weight:700;border-radius:3px}
#bload{position:absolute;inset:0;display:grid;place-content:center;gap:10px;text-align:center;background:var(--deep);font-size:19px;padding:20px;z-index:3}#bload i{display:block;width:min(260px,60vw);height:8px;background:var(--teal);border-radius:4px;overflow:hidden;margin:auto}#bload b{display:block;height:100%;width:0;background:var(--saf)}
.bres{position:absolute;inset:0;display:grid;place-items:center;padding:14px;background:rgba(10,28,36,.5);overflow:auto;z-index:4}
.bres .bd-card h2{font-size:38px}.bres ul{margin:0;padding:0 0 0 18px;display:grid;gap:3px}.bres .big{font-weight:700;font-size:19px}.bres .bad{color:var(--blood);font-weight:700}.bres .nice{color:#1c6a45;font-weight:700}
@media(max-width:760px){.bdlg{place-items:end center;padding:8px}.bd-card{padding:13px 14px;gap:9px}.bd-card h2{font-size:30px}
#bside{width:calc(100% - 16px);left:8px;top:8px}#byou{font-size:14px;padding:5px 9px}#byou span{display:none}#bsay{top:auto;bottom:calc(var(--bar,44px) + 14px);left:8px;right:60px;width:auto}#bsay li{font-size:15px;padding:4px 9px}#bsay li:nth-child(n+3){display:none}
#bbar{left:6px;right:6px;bottom:8px}#bbar .set button{padding:0 8px}.bres{place-items:end center;padding:8px}}
@media(max-width:760px) and (max-height:520px){#bbar{bottom:4px}}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}`;
function css(){if(!hasDOM||$('camp-battle-css'))return;const s=el('style');s.id='camp-battle-css';s.textContent=CSS;document.head.append(s)}

/* ---- the dialog ---- */
function dlg(){let d=$('bdlg');if(!d){d=el('div',null,'bdlg',{id:'bdlg',role:'dialog','aria-modal':'true'});d.id='bdlg';document.body.append(d)}return d}
function dlgClose(){const d=$('bdlg');if(d)d.remove()}
const bar=(label,n,val,max,col,note)=>{const r=el('div',null,'bd-row');r.append(el('b',label),(()=>{const b=el('div',null,'bd-bar');const i=el('i');i.style.cssText=`width:${Math.max(4,Math.min(100,val/max*100))}%;background:${col}`;b.append(i);return b})(),el('small',note));return r};
const KINDS={bandits:{title:'Bandits!',lines:['They step out of the trees and spread across the road.','Rough men with rough steel. They have seen you coming for a while.','A whistle, then the sound of boots in the brush. They mean to rob you.']},
  rival:{title:'A rival company',lines:['Another captain\'s banner on the road, and they have seen yours.','Hard men in good boots. They stop and look you over.']},
  patrol:{title:'A patrol',lines:['A lord\'s patrol rides toward you, spears up.','Armed riders in a lord\'s colours stop in the road ahead.']}};
function scale(n){return n<=2?'two or three men':n<=5?'a handful of men':n<=9?'a band':n<=15?'a large band':'a small army'}
function showDialog(party,o={}){css();const d=dlg();d.replaceChildren();const kind=KINDS[party.kind]||KINDS.bandits,fr=foeRolls(party),ready=myMen(),all=C.alive(),hurtN=all.length-ready.length;
  const my=Battle.strength(ready.map(r=>r.roll),true),th=Battle.strength(fr),ratio=th>0?my/th*Math.pow(ready.length/Math.max(1,fr.length),.5):9,v=verdict(my?ratio:0);
  const card=el('div',null,'card bd-card');card.append(el('h2',kind.title),el('p',party.name?`${party.name}, ${fr.length} ${fr.length===1?'man':'men'}`:`${fr.length} men`,'sub'));
  card.append(el('p',kind.lines[(party.id?String(party.id).length:0)%kind.lines.length],'fl'));
  const cmp=el('div',null,'bd-cmp'),mx=Math.max(my,th,1);
  cmp.append(bar('You',ready.length,my,mx,'#1d5263',`${ready.length} fit to fight${ready.length?': '+describe(ready):''}${hurtN?`. ${hurtN} too hurt to fight.`:''}`),bar('Them',fr.length,th,mx,'#8c2a1c',describe(fr)||'No one'),el('div',v[0],'bd-verdict '+v[1]));
  card.append(cmp);const opts=el('div',null,'bd-opts');
  const mk=(t,s,f,cls)=>{const b=el('button',null,cls);b.append(el('span',t),el('small',s));b.onclick=f;opts.append(b);return b};
  const can=ready.length>0;
  if(party.kind==='patrol'){
    mk('Greet them and ride on','They have no quarrel with you.',()=>peace(party,o),'go');
    mk('Attack the patrol','You would be an outlaw to their lord. Trust with him falls.',()=>{const L=party.lord||(C.S.world.places.find(p=>p.lord)||{}).lord;if(L)C.addTrust(L,-20,`You attacked ${party.name||"a lord's patrol"}.`);launch(party,o)}).disabled=!can;
  }else if(party.kind==='rival'){
    mk('Fight them','Two companies, one road. Only one rides on.',()=>launch(party,o),can?'go':'').disabled=!can;
    mk('Nod and ride on',`They let you pass. Nothing is lost.`,()=>peace(party,o));
  }else{
    const b=mk('Fight',can?'Stand and fight it out on open ground.':'You have no one fit to fight.',()=>launch(party,o),can?'go':'');b.disabled=!can;
    const fc=fleeChance(party),pc=Math.round(fc*100/5)*5;mk('Try to flee',`${fc>=.75?'You should get away':fc>=.5?'Likely':fc>=.3?'Risky':'Unlikely'}: about ${pc} in 100. If they catch you, you fight with them on top of you.`,()=>tryFlee(party,fc,o));
    const cost=payCost(party),rich=C.S.coin>=cost;const pb=mk('Pay them off',rich?`${cost} coins. They take it and leave you alone for a while.`:`${cost} coins. You only have ${C.S.coin}.`,()=>payOff(party,cost,o));pb.disabled=!rich}
  card.append(opts);d.append(card);setTimeout(()=>{const f=card.querySelector('button.go:not(:disabled)')||card.querySelector('button:not(:disabled)');f&&f.focus()},30)}
function outcomeCard(title,lines,btn,fn,sub){const d=dlg();d.replaceChildren();const c=el('div',null,'card bd-card');c.append(el('h2',title));if(sub)c.append(el('p',sub,'sub'));for(const l of lines)c.append(el('p',l));const b=el('button',btn,'go');b.style.justifySelf='start';b.onclick=fn;c.append(b);d.append(c);setTimeout(()=>b.focus(),30)}
function peace(party,o){dlgClose();const result={won:false,fled:false,talked:true,kills:0,lost:0};hold(party,6);const L=party.lord;if(party.kind==='patrol'&&L)C.addTrust(L,1);C.emit('battleEnd',{party,result});Battle.active=false}
function payOff(party,cost,o){C.addCoin(-cost,'paid off');C.note(`You pay ${cost} coins to ${party.name||'the bandits'} and they let you pass.`);hold(party,72);
  outcomeCard('They take the coin',[`${cost} coins change hands. The leader grins and waves you through. They will not bother you for a few days.`],'Ride on',()=>{dlgClose();C.emit('battleEnd',{party,result:{won:false,fled:false,paid:cost,kills:0,lost:0}});Battle.active=false;C.save&&C.save()})}
function tryFlee(party,chance,o){if(R()<chance){C.note(`You slip away from ${party.name||'the bandits'}.`);hold(party,5);
    outcomeCard('You get away',['You turn and ride hard. They shout, but you are faster, and the hills close behind you.'],'Ride on',()=>{dlgClose();displace(party,1.0);C.emit('battleEnd',{party,result:{won:false,fled:true,escaped:true,kills:0,lost:0}});Battle.active=false})}
  else if(!myMen().length)robbed(party,o);
  else outcomeCard('They catch you',['They are on you before your men can form. You will have to fight, and they will have the first blows.'],'Fight',()=>launch(party,{...o,caught:true}))}

/* nobody fit to fight and no way out: they take what they want */
function robbed(party,o){const n=Math.round(C.S.coin*(.25+R()*.2));if(n)C.addCoin(-n,'robbed');C.note(`${cap(party.name||'The bandits')} catch you with no one fit to fight and take ${n} coins.`,1);hold(party,12);
  outcomeCard('They rob you',[`You have no one who can hold a sword. They take ${n} coins and leave you on the road.`],'Ride on',()=>{dlgClose();C.emit('battleEnd',{party,result:{won:false,fled:false,robbed:n,kills:0,lost:0}});Battle.active=false;C.save&&C.save()})}

/* ---- the fight screen ---- */
function build(){if(ui||!hasDOM)return ui;const root=$('battle');if(!root)return null;css();
  const cv=el('canvas',null,null,{id:'bcv',tabindex:'0','aria-label':'The fight, seen from above. Drag to move the view.'}),ov=el('canvas',null,null,{id:'bov','aria-hidden':'true'});
  const side=el('div',null,'bhud',{id:'bside'}),chips=el('div',null,'bchips'),cy=el('span','You 0','bchip you'),cf=el('span','Them 0','bchip foe');chips.append(cy,cf);
  const you=el('div',null,null,{id:'byou'});side.append(chips,you);
  const say=el('ul',null,'bhud',{id:'bsay','aria-live':'polite'});say.id='bsay';
  const bb=el('div',null,'bhud',{id:'bbar'});
  const b=(t,f,cls,lab)=>{const x=el('button',t,cls||null);if(lab)x.setAttribute('aria-label',lab);x.onclick=f;return x};
  const sp=el('div',null,'set',{role:'group','aria-label':'Speed'}),bs=[b('¼×',()=>speed(.25),null,'Slow'),b('1×',()=>speed(1),null,'Normal speed'),b('2×',()=>speed(2),null,'Fast')];sp.append(...bs);
  const zm=el('div',null,'bhud set',{id:'bzoom',role:'group','aria-label':'Camera'}),bl=b('⟲',()=>turn(-1),null,'Turn left'),br=b('⟳',()=>turn(1),null,'Turn right'),bo=b('−',()=>zoom(.8),null,'Zoom out'),bi=b('+',()=>zoom(1.25),null,'Zoom in');zm.append(bl,br,bo,bi);
  const bf=b('Follow me',()=>{gl.cam.mode=gl.cam.mode==='me'?'fight':'me';gl.cam.zu=0;bf.textContent=gl.cam.mode==='me'?'Watch the fight':'Follow me'});
  const rt=b('Retreat',()=>{if(!rt.dataset.sure){rt.dataset.sure=1;rt.textContent='Sure? Retreat';setTimeout(()=>{delete rt.dataset.sure;rt.textContent='Retreat'},3000)}else{Battle.retreat();delete rt.dataset.sure;rt.textContent='Retreat'}},'danger');
  bb.append(sp,bf,rt);
  const wake=el('div',null,null,{id:'bwake',role:'status'}),load=el('div',null,null,{id:'bload',role:'status'});load.append(el('span','Getting the men ready'),(()=>{const i=el('i');i.append(el('b'));return i})());load.id='bload';load.hidden=true;
  root.replaceChildren(cv,ov,side,say,bb,zm,wake,load);Fx().hud(root,bb,zm);
  ui={root,cv,ov,cy,cf,you,say,bb,bs,bf,rt,wake,load,lines:[],
    say:(s,big)=>{ui.lines.unshift([s,big]);ui.lines.length=Math.min(ui.lines.length,6);say.replaceChildren(...ui.lines.map(([t,bg])=>{const l=el('li',t);if(bg)l.className='big';return l}))},
    wakeFx:m=>{const w=ui.wake;const g=(typeof Lore!=='undefined'&&Lore.GIFTS&&Lore.GIFTS[m.gift])||{nm:'A gift wakes',say:''};w.replaceChildren(el('b',m.name),el('span',g.nm));w.classList.add('on');ui.say(`${m.name}: ${g.say||'something wakes.'}`,1);gl.ink={t:0,m};gl.V.foc=m.seed}};
  Battle.ui=ui;pointers(cv);return ui}
function speed(v){Battle.speed=v;if(ui)ui.bs.forEach((x,i)=>x.setAttribute('aria-pressed',[.25,1,2][i]===v))}
let goalYaw=null;function turn(d){const c=gl.cam;c.orbit=false;goalYaw=(goalYaw??c.yaw)+d*PI/4}
function zoom(f){const c=gl.cam;c.z=clamp(c.z*f,10,260);c.zu=1}
function pointers(cv){const c=()=>gl.cam;const fing=new Map();let pin=null,dr=null;const two=()=>{const[a,b]=[...fing.values()];return[Math.hypot(a[0]-b[0],a[1]-b[1]),Math.atan2(b[1]-a[1],b[0]-a[0])]};
  for(const n of['pointerup','pointercancel'])cv.addEventListener(n,e=>{fing.delete(e.pointerId);pin=null;dr=null});
  cv.onpointerdown=e=>{if(e.pointerType==='touch'){fing.set(e.pointerId,[e.clientX,e.clientY]);if(fing.size===2){pin=two();dr=null;c().orbit=false;return}}dr=[e.clientX,e.clientY,e.button===2||e.shiftKey];cv.setPointerCapture(e.pointerId);goalYaw=null};
  cv.onpointermove=e=>{if(fing.has(e.pointerId))fing.set(e.pointerId,[e.clientX,e.clientY]);if(pin&&fing.size===2){const q=two();zoom(q[0]/Math.max(1,pin[0]));c().yaw+=Fx().ang(q[1]-pin[1]);pin=q;return}if(!dr)return;const dx=e.clientX-dr[0],dy=e.clientY-dr[1];dr[0]=e.clientX;dr[1]=e.clientY;const cm=c();
    if(dr[2]){cm.orbit=false;cm.yaw+=dx*.0065;cm.pitch=clamp(cm.pitch+dy*.005,.2,1.2)}else{const r=dx/cm.z,u=-dy/(cm.z*Math.sin(cm.pitch)),C_=Math.cos(cm.yaw),S_=Math.sin(cm.yaw);cm.mode='free';cm.x-=r*C_+u*S_;cm.y-=-r*S_+u*C_;ui.bf.textContent='Follow the fight'}};
  cv.oncontextmenu=e=>e.preventDefault();cv.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0014))},{passive:false})}

/* ---- loading the pictures and meshes (once) ---- */
let assets=null,progress=null;
function ensureAssets(){if(assets||!hasDOM)return assets;assets=(async()=>{const u=build();if(!u||typeof Paint==='undefined')throw Error('no renderer');
  if(!Paint.init(u.cv))throw Error('webgl');
  const got={},tot={},prog=()=>{let a=0,t=0;for(const k in tot){a+=got[k]||0;t+=tot[k]}progress&&progress(Math.min(1,a/Math.max(t,1)))};
  const bytes=(url,w)=>{tot[url]=w;return fetch(url).then(async r=>{if(!r.ok)return{};let g=0;const ch=[],rd=r.body.getReader();for(;;){const{done,value}=await rd.read();if(done)break;ch.push(value);g+=value.length;got[url]=Math.min(g,w);prog()}got[url]=w;prog();return JSON.parse(await new Blob(ch).text())})};
  const pic=s=>new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>rej(Error(s));i.src=s});
  const[men,ex,wo,g,p]=await Promise.all([bytes('men.json',1.63e6),bytes('men_extra.json',1e6),bytes('world.json',1.6e6),pic('a/p_ground.webp'),pic('a/paper.webp')]);
  Draw.load(men);for(const n in ex)Paint.addMesh(n,ex[n]);for(const n in wo)Paint.addMesh(n,wo[n]);Paint.texImg('g',g);Paint.texImg('p',p,true);
  let s=9;const r=()=>(s=(s*16807)%2147483647)/2147483647,tf=[];for(let i=0;i<9000;i++){const x=r()*136-68+C0[0],y=r()*134-92+C0[1]+27;tf.push(x,y,.10+r()*.16,r())}Paint.tufts(new Float32Array(tf));
  gl={cv:u.cv,ov:u.ov,ox:u.ov.getContext('2d'),V:{yaw:-PI/4,pitch:.5,x:0,y:0,z:.5,ppm:100,w:2,h:2,ss:1,dpr:1,ink:0,foc:0,max:(devicePixelRatio||1)>=1.75?1:1.5},cam:{yaw:-PI/4,pitch:.5,z:50,x:C0[0],y:C0[1],orbit:false,mode:'fight',shake:0,punch:0,zu:0},ink:null,PR:[],pace:Pace.make(),cost:8};
  gl.V.ss=gl.V.max>1?1.25:1;Fx().view=gl.V;/* lead: the camera, for files that need to know what is on screen */return true})();assets.catch(e=>{console.warn('camp_battle: renderer unavailable ('+e.message+'); fights will be settled without the picture.')});return assets}
/* start loading a few seconds after the game starts, so the first encounter does not wait */
if(hasDOM){const pre=()=>setTimeout(()=>{try{ensureAssets()}catch(e){}},2500);for(const e of['new','load'])C.on(e,pre)}

/* ---- scenery: a ring of trees, rocks and bushes around the open ground ---- */
function scenery(B){let s=1+((C.S.t*7919|0)^((B.party.id+'').length*977))%2147483000;const r=()=>(s=(s*16807)%2147483647)/2147483647,q=(a,b)=>a+(b-a)*r(),PR=[];
  const free=(x,y)=>Math.abs(x-C0[0])>25||Math.abs(y-C0[1])>22;
  for(let i=0;i<14;i++){const cx=C0[0]+q(-70,70),cy=C0[1]+q(-60,60);if(free(cx,cy)&&Math.hypot(cx-C0[0],cy-C0[1])>32)for(let j=0;j<11;j++){const a=r()*6.28,d=Math.sqrt(r())*11,X=cx+Math.cos(a)*d,Y=cy+Math.sin(a)*d*.8;if(free(X,Y))PR.push([r()<.38?'pine':'tree',X,Y,r()*6.28,q(.75,1.12),r()])}}
  for(let i=0;i<70;i++){const X=C0[0]+q(-64,64),Y=C0[1]+q(-56,56);if(free(X,Y))PR.push([r()<.45?'rock':'bush',X,Y,r()*6.28,q(.6,1.3),r()])}
  return PR}

/* ---- the picture ---- */
function size(){const{cv,ov,V}=gl,r=cv.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);V.dpr=d;V.w=Math.max(2,Math.round(r.width*d));V.h=Math.max(2,Math.round(r.height*d));if(cv.width!==V.w||cv.height!==V.h){cv.width=ov.width=V.w;cv.height=ov.height=V.h}}
const pr=p=>Paint.project(gl.V,p[0],p[1],p[2]);
function draw(B){const F=Fx(),{V,cam}=gl;size();const sx=cam.shake*(cam.dir==null?Math.random()*.1-.05:.05*Math.cos(cam.dir)),sy=cam.shake*(cam.dir==null?Math.random()*.1-.05:.05*Math.sin(cam.dir)),z=cam.z*(1+cam.punch);
  Object.assign(V,{yaw:cam.yaw,pitch:cam.pitch,x:cam.x+sx,y:cam.y+sy,z:.5,ppm:z*V.dpr});const near=Paint.near(cam.z),Cc=Math.cos(V.yaw),Sn=Math.sin(V.yaw),se=Math.sin(V.pitch),hw=V.w/V.ppm/2+3,hh=V.h/V.ppm/2+3;
  const vis=(x,y,r=0)=>{const dx=x-V.x,dy=y-V.y;return Math.abs(dx*Cc-dy*Sn)<hw+r&&Math.abs((dx*Sn+dy*Cc)*se)<hh+r};let n=0;
  for(const m of F.men){m.row=-1;if(m.gone||!vis(m.x,m.y,m.z>1?6:0)||n>=Paint.MAXM)continue;Draw.man(m,n++,near)}
  const lod=near?'_near':'_far',an='arrow'+lod,bn='arrow_bolt'+lod;for(const a of F.arrows)Paint.put(a.k==='bolt'?bn:an,a.p[0]+a.v[0]*a.t,a.p[1]+a.v[1]*a.t,a.p[2]+a.v[2]*a.t-4.9*a.t*a.t,0,a.v[0],a.v[1],a.v[2]-9.8*a.t,0);
  for(const s of F.stuck){if(s.m){if(s.m.row<0)continue;const p=Body.world(s.m,s.b,...s.p),d=Body.turnD(s.m,s.b,s.d);Paint.put(s.k==='bolt'?bn:an,p[0],p[1],p[2],0,d[0],d[1],d[2],s.s)}else Paint.put(s.k==='bolt'?bn:an,s.p[0],s.p[1],s.p[2],0,s.d[0],s.d[1],s.d[2],s.s)}
  if(self.Marks)n=Marks.draw(n,near,vis);
  for(const b of F.blots)Paint.put('blot',b[0],b[1],b[2],b[3],0,b[4],0,0);
  for(const p of gl.PR)if(vis(p[1],p[2],8))Paint.put(p[0],p[1],p[2],p[3],p[4],0,p[5],0,0);
  Paint.put('flag',C0[0]-9,C0[1]+10,.785,1,0,.2,0,0);Paint.put('flag',C0[0]+9,C0[1]-12,.785,1,1,.7,0,0);
  F.field.draw();Paint.frame(V,n,F.T);over(B)}
/* the lab's brush strokes for blade trails, copied as the fallback when fx.js has none */
const lerp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
function stroke(g,m,k){const t=m.trail,n=t.length;if(n<3)return;const F=Fx(),P=t.map(q=>{const a=pr(q[0]),b=pr(q[1]);return[a,b,Math.max(0,1-(F.T-q[2])/q[4])]}),gift=m.awake||t[n-1][3]===2,hv=t[n-1][3]===1;g.lineJoin='round';
  for(let i=1;i<n;i++){const f=P[i][2]*Math.sin(Math.PI*Math.min(1,(i+1)/n*.9+.08));if(f<=.02)continue;g.beginPath();g.moveTo(...P[i-1][0]);g.lineTo(...P[i-1][1]);g.lineTo(...P[i][1]);g.lineTo(...P[i][0]);g.closePath();g.fillStyle=gift?`rgba(240,176,62,${.62*f})`:`rgba(255,250,232,${.58*f})`;g.fill()}
  const N=hv?11:8;for(let j=0;j<N;j++){const u=.08+.92*j/(N-1),edge=j===N-1;for(let i=1;i<n;i++){const w=P[i][2]*(i/n);if(w<.06||!edge&&Math.sin(j*12.9+i*(1.1+j*.37))>.35-.5*w)continue;g.beginPath();g.moveTo(...lerp(P[i-1][0],P[i-1][1],u));g.lineTo(...lerp(P[i][0],P[i][1],u));g.strokeStyle=`rgba(38,22,16,${(edge?.92:.55)*w})`;g.lineWidth=Math.max(.7,k*(edge?(hv?.030:.020):.008)*w);g.lineCap='round';g.stroke()}}}
const first=m=>(m.name||'').split(' ')[0];
function over(B){const F=Fx(),{V,cam,ox:g}=gl,d=V.dpr,k=cam.z;g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,V.w,V.h);
  if(k>26)for(const m of F.men)if(m.row>=0&&m.trail.length)(self.FX&&FX.stroke?FX.stroke(g,m,k,pr,V):stroke(g,m,k));
  if(k>13)for(const a of F.arrows){const bolt=a.k==='bolt',at=t=>[a.p[0]+a.v[0]*t,a.p[1]+a.v[1]*t,a.p[2]+a.v[2]*t-4.9*t*t],n=5,L=bolt?.085:.075;for(let i=0;i<n;i++){const t1=a.t-L*i/n,t0=a.t-L*(i+1)/n;if(t0<0)break;const p=pr(at(t0)),q=pr(at(t1)),f=1-i/n;g.strokeStyle=`rgba(255,250,232,${.62*f})`;g.lineWidth=Math.max(.8,k*(bolt?.034:.024)*f);g.lineCap='butt';g.beginPath();g.moveTo(...p);g.lineTo(...q);g.stroke()}}
  if(k>24)for(const f of F.fx){const p=pr(f.p),q=1-f.t/f.l,r=k*.02;if(f.k==='spark'){const b=pr([f.p[0]-f.v[0]*.04,f.p[1]-f.v[1]*.04,f.p[2]-f.v[2]*.04]);g.strokeStyle='#3a2418';g.lineWidth=r*1.6;g.beginPath();g.moveTo(...p);g.lineTo(...b);g.stroke();g.strokeStyle=q>.5?'#fff3b8':'#f2a93c';g.lineWidth=r*.9;g.stroke()}
    else if(f.k==='dust'){g.fillStyle=`rgba(214,192,150,${.6*q})`;g.beginPath();g.arc(p[0],p[1],r*(2+5*(1-q)),0,7);g.fill()}else{g.fillStyle=f.k==='chip'?'#c79b62':'#7c1f17';g.strokeStyle='#2c1a15';g.lineWidth=Math.max(.6,r*.25);g.beginPath();f.k==='chip'?g.rect(p[0]-r,p[1]-r*.5,r*2,r):g.arc(p[0],p[1],r*.75*(.5+q*.5),0,7);g.fill();g.stroke()}}
  /* your man: a ring on the ground and, for a commander, the circle he steadies */
  const me=B&&B.me;if(me&&!me.dead&&me.row>=0){const ring=(R_,fill,line,w,dash)=>{g.beginPath();for(let i=0;i<=48;i++){const a=i/48*PI*2,p=pr([me.x+Math.cos(a)*R_,me.y+Math.sin(a)*R_,.03]);i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1])}g.closePath();if(fill){g.fillStyle=fill;g.fill()}g.setLineDash(dash||[]);g.strokeStyle=line;g.lineWidth=w;g.stroke();g.setLineDash([])};
    const pulse=.5+.5*Math.sin(F.T*3);if(B.role==='commander'){ring(6.5,`rgba(233,169,58,${.09+.04*pulse})`,`rgba(233,169,58,${.7})`,2.5,[10,8])}ring(.95,`rgba(233,169,58,${.25+.1*pulse})`,'#e9a93a',3)}
  const pulse=.5+.5*Math.sin(F.T*4);
  for(const m of F.men){if(m.row<0||m.dead||m.gone)continue;const you=m===me,f=Math.max(0,Math.min(1,m.hp/m.max)),p=pr([m.x,m.y,(2.16+(m.look.helm==='m_tail'||m.look.helm==='m_crest'?.12:0))*m.k]),bw=you?54:m.t?30:38;
    const showName=you||m.awake||m.t===0&&(m.kills>0||m.st===2)&&k>=40||m.t===0&&k>85;
    let y=p[1];if(showName){const s=you?`${first(m)} (you)`:(m.awake?'★ ':'')+first(m)+(m.kills?', '+m.kills:''),fs=you?16:14;g.font=`700 ${fs}px "Alegreya Sans",Optima,sans-serif`;const w=g.measureText(s).width+13,h=fs+8;g.fillStyle=you||m.awake?'#ffc94a':m.t?'#6e1f14':'#143d4b';g.beginPath();g.roundRect(p[0]-w/2,p[1]-h-(you?9:0),w,h,3);g.fill();g.fillStyle=you||m.awake?'#1b1512':'#f8efd8';g.textAlign='center';g.textBaseline='middle';g.fillText(s,p[0],p[1]-h/2+.5-(you?9:0));y=p[1]+(you?-9:0)}
    if(you){g.fillStyle='#ffc94a';g.strokeStyle='#1b1512';g.lineWidth=1.5;g.beginPath();g.moveTo(p[0]-6,p[1]-7);g.lineTo(p[0]+6,p[1]-7);g.lineTo(p[0],p[1]+2+2*pulse);g.closePath();g.fill();g.stroke()}
    g.fillStyle='#1b1512';g.fillRect(p[0]-bw/2-1,p[1]+3,bw+2,you?7:6);g.fillStyle=m.t?'#d24a32':you?'#ffc94a':'#3fa0b6';g.fillRect(p[0]-bw/2,p[1]+4,bw*f,you?5:4)}
  if(self.FX&&FX.draw)FX.draw(g,pr,k,V,'band')}

/* ---- the camera ---- */
function camera(B,dt){const F=Fx(),{cam,V}=gl;self.FX2&&FX2.cam0(cam);/*fx2*/cam.shake*=Math.exp(-dt*9);cam.punch*=Math.exp(-dt*7);
  if(goalYaw!=null){cam.yaw+=(goalYaw-cam.yaw)*(1-Math.exp(-dt*7));if(Math.abs(goalYaw-cam.yaw)<.002)goalYaw=null}
  const act=B.all.filter(m=>!m.dead&&!m.routed&&!m.flee&&!m.gone);const L=act.length?act:B.all.filter(m=>!m.gone);let x,y,rad=8;
  if(L.length){x=y=0;for(const m of L){x+=m.x;y+=m.y}x/=L.length;y/=L.length;const ds=L.map(m=>Math.hypot(m.x-x,m.y-y)).sort((p,q)=>p-q);rad=Math.max(rad,ds[Math.min(ds.length-1,Math.floor(ds.length*.85))]*1.15)}else{x=cam.x;y=cam.y}
  const w=V.w/V.dpr,h=V.h/V.dpr;let zt=clamp(Math.min(w/(rad*2.6+6),h/((rad*2.6+6)*.62)),Math.min(30,w/14),82);
  let mode=cam.mode;if(mode==='me'&&(!B.me||B.me.dead))mode='fight';
  const own=F.men.find(m=>F.orders.player(m));if(own&&mode==='fight')mode='me';
  if(mode==='me'){const p=own||B.me;x=p.x;y=p.y;zt=clamp(Math.min(w/16,h/9.5),40,95)}
  if(gl.ink&&gl.ink.m&&!gl.ink.m.dead){x=gl.ink.m.x;y=gl.ink.m.y}
  if(mode!=='free'||gl.ink){const k=1-Math.exp(-dt*(gl.ink?6:2.2));cam.x+=(x-cam.x)*k;cam.y+=(y-cam.y)*k}
  if(!cam.zu)cam.z+=(zt-cam.z)*(1-Math.exp(-dt*1.4));self.FX2&&FX2.cam1(cam,dt,'band',V)/*fx2*/}
function inkStep(dt){const k=gl.ink;if(!k){gl.V.ink=0;return}const F=Fx();k.t+=dt;gl.V.ink=k.t<.12?k.t/.12:k.t<1.7?1:Math.max(0,1-(k.t-1.7)/.7);F.hold=k.t<1.55?.05:0;if(k.t>1.6)ui.wake.classList.remove('on');if(k.t>2.4){gl.ink=null;gl.V.ink=0}}

/* ---- the loop ---- */
let raf=0,last=0,cur=null;
function frame(now){if(!cur||cur.stopped)return;raf=requestAnimationFrame(frame);if(document.hidden){last=now;return}const raw=Math.max(0,now-last);if(gl.pace.skip(raw))return;last=now;/* a frame's own time can lie before the moment the fight was set up; a step backwards flings every man off the field */const dt=Math.min(.04,raw/1000),B=cur,F=Fx(),gp=gl;
  gp.pace.frame(gp.V,raw,gp.cost,Paint.gpuMs);const t0=performance.now();
  inkStep(dt);const n=Battle.speed>1&&!B.done?2:1;for(let i=0;i<n;i++)F.step(dt*Math.min(1,Battle.speed));
  camera(B,dt);draw(B);hud(B,dt);gp.cost=performance.now()-t0;
  if(B.done&&!B.shown){B.shown=true;results(B)}}
let hudT=0;function hud(B,dt){hudT-=dt;if(hudT>0)return;hudT=.15;const a=standing(B,0).length,b=standing(B,1).length;ui.cy.textContent=`Your men ${B.mine.filter(m=>!m.dead).length+B.reserve.length}`;ui.cf.textContent=`Enemy ${b+(B.foeReserve||[]).length}`;
  const me=B.me;if(me){const f=Math.max(0,me.hp/me.max);ui.you.replaceChildren(el('b',`${first(me)} (you): ${ROLE_NAME[B.role]||'Fighter'}`),el('span',ROLE_TEXT[B.role]||''),(()=>{const h=el('div',null,'hpb');const i=el('i');i.style.width=(f*100)+'%';h.append(i);return h})());ui.you.hidden=false}
  else{ui.you.hidden=true}}

/* ---- results card ---- */
function results(B){const rep=finishOnce(B),root=ui.root;gl.ink=null;gl.V.ink=0;ui.wake.classList.remove('on');Fx().hold=0;const wrap=el('div',null,'bres'),c=el('div',null,'card bd-card');
  const title=rep.won?'Victory':rep.fled?'You pulled out':'Defeat';c.append(el('h2',title));
  const sb=el('p',rep.won?`${rep.foesDead} of ${rep.foes} of the enemy fell. The rest scattered.`:rep.fled?'You broke off and got your men away.':'Your men were beaten. The field is theirs.','sub');sb.style.color=rep.won?'#1c6a45':rep.fled?'#7a5410':'';c.append(sb);
  const ul=el('ul'),li=(t,cls)=>ul.append(el('li',t,cls));
  li(`${rep.alive} of ${rep.fought} came through.`);
  if(rep.fell.length)li(`${rep.fell.length} fell: ${rep.fell.join(', ')}.`,'bad');
  for(const[n,part]of rep.maimed)li(`${n} lost his ${part} and leaves the company.`,'bad');
  if(rep.crawled.length)li(`${rep.crawled.join(', ')} ${rep.crawled.length>1?'were':'was'} found alive, badly hurt.`,'nice');
  if(rep.hurt.length)li(`Wounded and resting: ${rep.hurt.join(', ')}.`);
  if(rep.top&&rep.top.kills>0)li(`${rep.top.name} cut down ${rep.top.kills}.`);
  for(const n of rep.woke)li(`Something woke in ${n}.`,'nice');
  if(rep.won&&rep.loot)li(`Loot: ${rep.loot} coins.`,'nice');if(rep.took.length)li(`Recovered ${rep.took.join(', ')}. Hand out trophies on the Men screen.`,'nice');if(rep.robbed)li(`They took ${rep.robbed} coins from you.`,'bad');
  if(rep.renown>0)li(`Renown +${rep.renown}.`,'nice');
  if(rep.me&&rep.me.dead)li(`${first(B.me)} is dead.`,'bad');
  c.append(ul);const b=el('button','Ride on','go');b.style.justifySelf='start';b.onclick=()=>leave(B);c.append(b);wrap.append(c);root.append(wrap);setTimeout(()=>b.focus(),30)}
function finishOnce(B){if(!B.report)finish(B);return B.report}
/* the tab may close while the results are up: put them in the save now, whole. Mid-fight nothing is saved, so the meeting happens again. */
if(hasDOM)addEventListener('pagehide',()=>{if(cur&&cur.report)close(cur,cur.report)});
function leave(B){const rep=B.report;cur=null;B.stopped=true;cancelAnimationFrame(raf);layer(false);if(ui){ui.root.querySelectorAll('.bres').forEach(e=>e.remove());ui.wake.classList.remove('on')}
  restoreHooks();close(B,rep);}

/* ---- layers and hooks ---- */
let savedHooks=null;
function layer(on){if(!hasDOM)return;const w=$('world'),b=$('battle'),u=$('ui');if(b)b.hidden=!on;if(w)w.hidden=on;if(u)u.style.visibility=on?'hidden':''}
function bindHooks(B){const F=Fx();savedHooks={tick:F.hooks.tick,die:F.hooks.die,wake:F.hooks.wake,say:F.hooks.say,shake:F.hooks.shake,hit:F.hooks.hit};
  F.hooks.tick=dt=>tick(B,dt);F.hooks.die=m=>dieHook(B,m);F.hooks.wake=(m)=>wakeHook(B,m);F.hooks.say=s=>B.note(cap(s));F.hooks.shake=(s,dir)=>{if(self.Feel)return Feel.kick(dir,s);if(gl)gl.cam.dir=dir;if(gl)gl.cam.shake=Math.min(1.2,gl.cam.shake+s)};F.hooks.hit=undefined}
function restoreHooks(){const F=Fx();if(savedHooks){for(const k in savedHooks)F.hooks[k]=savedHooks[k];savedHooks=null}F.slow=1;F.hold=0}

/* =============================================================== entry points ============ */
/* launch(): from the dialog (or Camp.Battle.fight) into the fight */
function launch(party,o={}){dlgClose();const u=hasDOM?build():null;if(!u){return Battle.headless(party,o)}C.save();C.hold=true;
  u.load.hidden=false;u.load.querySelector('b').style.width='0';progress=f=>{u.load.querySelector('b').style.width=Math.round(f*100)+'%'};layer(true);
  ensureAssets().then(()=>{try{go(party,o)}catch(e){console.error(e);noScreen(party,o)}},()=>noScreen(party,o))}
function go(party,o){const u=ui;u.load.hidden=true;progress=null;
  size();const F=Fx(),B=setup(party,o);cur=B;Battle.cur=B;gl.PR=scenery(B);gl.ink=null;gl.cam.mode='fight';gl.cam.zu=0;gl.cam.x=C0[0];gl.cam.y=C0[1];gl.cam.yaw=-PI/4;gl.cam.pitch=.5;goalYaw=null;
  u.lines.length=0;document.getElementById('bsay').replaceChildren();u.bf.textContent='Follow me';u.bf.hidden=!B.me;speed(1);B.endNote=()=>{const w=B.outcome;B.note(w==='won'?'The field is yours.':w==='fled'?'You break off and run.':'Your men are beaten.')};
  bindHooks(B);B.shown=false;
  size();const w=gl.V.w/gl.V.dpr,h=gl.V.h/gl.V.dpr;gl.cam.z=clamp(Math.min(w/20,h/12),24,60);
  B.note(`${B.mine.length+B.reserve.length} against ${B.foes.length+(B.foeReserve||[]).length}.`);
  if(B.me)B.note(B.role==='fighter'?`${first(B.me)} fights in front. Watch the gold ring.`:B.role==='commander'?`${first(B.me)} steadies the men near him.`:B.role==='paymaster'?`${first(B.me)} is no fighter. Keep him safe.`:`${first(B.me)} fights beside you.`);
  else if(B.sideline)B.note(`${first(B.sideline.roll)} is hurt and stays out of it.`);
  if(B.caught)B.note('They caught you in the open!');
  gl.pace.fresh(gl.V);layer(true);last=performance.now();cancelAnimationFrame(raf);raf=requestAnimationFrame(frame)}
/* no WebGL 2: settle it with the engine and no picture, then show the same results card */
function noScreen(party,o){const u=ui;if(u)u.load.hidden=true;layer(false);const r=Battle.headless(party,{...o,emit:false});const B=r.B;B.shown=true;cur=B;
  layer(true);const root=ui?ui.root:null;if(root){root.hidden=false;const bl=el('div',null,'bhud');root.append(bl)}
  results(B)}
Battle.fight=(party,o)=>{if(Battle.active)return;Battle.active=true;launch(party,o)};
Battle.start=(o={})=>{const party=o.party;if(!party||Battle.active||!C.S||C.S.over)return false;
  /* nothing to meet (a held-off or empty party): tell the map it can carry on */
  if(foeRolls(party).length===0&&party.kind!=='patrol'||party.hold&&C.S.t<party.hold&&!o.force){C.emit('battleEnd',{party,result:{won:false,fled:false,ignored:true,kills:0,lost:0}});return false}
  C.hold=false;Battle.active=true;if(!hasDOM)return true;ensureAssets();showDialog(party,o);return true};
C.on('encounter',e=>{if(e&&e.party)Battle.start({party:e.party})});
Battle._t={setup,tick,finish,standing,fleeChance,payCost,showDialog,power,get cur(){return cur},get gl(){return gl},get ui(){return ui},ensureAssets,noScreen};
})();
