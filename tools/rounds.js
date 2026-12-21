// Focused checks for mechanics that aggregate win rates don't exercise reliably.
globalThis.self=globalThis;
const fs=require('fs'), assert=require('node:assert/strict');
const web=__dirname+'/../web/';
const files=[...fs.readFileSync(web+'index.html','utf8').matchAll(/<script src="(.*?)\.js"/g)]
  .map(m=>m[1]).filter(f=>!['paint','mat','light','draw','land','fx2','gore','main'].includes(f));
(0,eval)(files.map(f=>fs.readFileSync(web+f+'.js','utf8')).join('\n')+';globalThis.Fight=Fight;globalThis.Band=Band');
const F=Fight;
F.reset(35);
const man=(t,x,w)=>F.man({...F.roll(1,{gift:null}),w,sh:'sh_round',t,x,y:0,h:t?Math.PI:0});
const a=man(0,0,'w_spear'),b=man(1,1.9,'w_sword');
const sweet=F.quality(a,b,{tip:1});
b.x=.75;
assert(F.quality(a,b,{tip:1})<sweet*.7);
F.wear(b,.23);
assert(Math.abs(b.shieldHP-.8)<1e-6);
assert(F.canBack(a));
const ally=man(0,-.65,'w_mace');
assert(!F.canBack(a));ally.dead=true;assert(!F.canBack(a));
a.w='w_long';b.x=1.3;
F.pair(a,b,{free:1});
assert(F.lock(a,b));
assert(a.lk.D>=.5&&a.lk.D<=1.5);
for(let i=0;i<100;i++)F.step(1/60);
assert(!a.lk&&!b.lk);
assert(F.disarm(a)||a.disarmed);
assert(F.W[a.w]&&a.w!==a.disarmed);
assert(!F.disarm(a));
console.log('Reach, shield wear, retreat, bind release and fallback passed');
F.reset(21);F.mode='band';
const leader=man(0,0,'w_sword'),soldier=man(0,2,'w_sword'),foe=man(1,9,'w_axe');
leader.mine=1;
const S={};Band.start(S,F.men);
F.orders.issue('Shield Wall');
assert.equal(S.ph,2);
F.orders.position(soldier);
assert(soldier.post&&Number.isFinite(soldier.tx));
F.orders.issue('Possess Captain');
assert(F.orders.player(leader));
F.orders.rally(soldier,-1);
F.orders.tick(.01,F.men);
assert(soldier.routed&&!soldier.dead);
F.orders.issue('Rally Horn');
assert(!soldier.routed);
console.log('Orders, possession, rout and rally passed');
F.field.install(0,0);
leader.x=foe.x=2.4;leader.y=-1;foe.y=1;
for(let i=0;i<12;i++)F.field.intercept(leader,foe,F.A.over);
assert.equal(F.obstacles.length,5);
console.log('Wooden barrier breached');
let save;
globalThis.localStorage={setItem(k,v){save=v},getItem(){return save}};
for(const file of ['camp_state','camp_battle'])(0,eval)(fs.readFileSync(web+file+'.js','utf8'));
Camp.newGame(Object.keys(Camp.BG)[0],'Tester',35);
const rival={kind:'rival',name:'Company',captain:'Rival',x:5,y:5,men:[Camp.roll(2),Camp.roll(2)]};
rival.men[0].name='Rival';rival.men[1].name='Master';
const t=Camp.Battle._t,battle=t.setup(rival);
battle.foes.find(m=>m.name==='Master').dead=true;
battle.me.hp=.3*battle.me.max;battle.me.shieldHP=.25;battle.me.scars=2;
battle.outcome='won';t.finish(battle);
assert(rival.nemesis&&rival.men[0].encounters===1);
assert(Camp.load());
const hero=Camp.me();
assert(hero.roll.injury&&hero.roll.scars>=2&&hero.roll.shieldHP===.25);
assert.equal(Camp.S.trophies.length,1);
Camp.claimWeapon(hero,0);assert(hero.roll.named.includes('Master'));
Camp.treat();assert(!hero.roll.injury&&hero.roll.shieldHP===1);
console.log('Campaign save, wear, injury, treatment, trophies and rival passed');
assert.deepEqual(F.PLUG.order('time'),['arms','wounds']);
assert.deepEqual(F.PLUG.order('wound'),['poise','marks','wounds']);
F.PLUG.use('sample','outer',20,next=>()=>next()+'B');
F.PLUG.use('sample','inner',10,()=>()=>'A');
assert.equal(F.PLUG.sample(),'AB');
assert.throws(()=>F.PLUG.use('sample','inner',30,()=>()=>{}));
F.reset(33);F.mode='duel';F.inspecting=true;
const x=man(0,0,'w_sword'),y=man(1,1.5,'w_sword');
F.pair(x,y);
F.attack(x,y,{name:'right'});
const sum=Object.values(y.decision.parts).reduce((n,v)=>n+v,0);
assert(Math.abs(F.clamp(sum,0,1)-y.decision.chance)<1e-6);
assert(y.reading&&Number.isFinite(y.reading.chance));
console.log('Hook order, duplicate rejection, inspector and AI read passed');

/* ---- rounds 10-15 review: one check for each bug that was found and fixed ---- */
const fails=[];
const check=(name,f)=>{try{F.inspecting=false;F.mode='band';f()}catch(e){fails.push(name);console.log('FAIL '+name+': '+e.message.split('\n')[0])}};
const steps=n=>{for(let i=0;i<n;i++)F.step(1/60)};
const locked=()=>{const p=man(0,0,'w_sword'),q=man(1,1.1,'w_sword');F.pair(p,q,{free:1});assert(F.lock(p,q));steps(6);return[p,q]};
check('a lock lets go of both men when the pair is parted',()=>{
  F.reset(5);const[p,q]=locked();F.unpair(p.duel);
  assert(!p.lk&&!q.lk&&p.clip?.name!=='lock'&&q.clip?.name!=='lock');
});
check('a lock lets go of the living man when the other dies',()=>{
  F.reset(6);const[p,q]=locked();q.dead=true;steps(3);
  assert(!p.lk&&p.clip?.name!=='lock');
});
check('pairing a man anew ends his old duel',()=>{
  F.reset(7);const p=man(0,0,'w_sword'),q=man(1,1.5,'w_sword'),r=man(1,1.6,'w_sword');
  F.pair(p,q);F.pair(p,r);
  assert.equal(F.duels.length,1);assert(!q.duel&&r.duel===p.duel);
});
check('a lost weapon keeps what camp, wounds and morale added',()=>{
  F.reset(8);const p=man(0,0,'w_long');
  p.q.dmg*=1.3;p.q.steady+=.6;p.max*=1.6;p.hp=p.max;
  F.disarm(p);
  const plain=man(0,5,p.w);for(const k of ['style','b','tr'])plain[k]=p[k];F.tally(plain);/* the same man, untouched */
  assert(Math.abs(p.max/plain.max-1.6)<1e-6,'max '+p.max+' against '+plain.max);
  assert(Math.abs(p.q.dmg/plain.q.dmg-1.3)<1e-6&&Math.abs(p.q.steady-plain.q.steady-.6)<1e-6);
  const dmg=p.q.dmg;F.tally(p);F.tally(p);
  assert(Math.abs(p.q.dmg-dmg)<1e-9,'and it does not add up');
});
check('an old scarred board does not heal at the first blow',()=>{
  F.reset(9);const p=man(0,0,'w_sword');p.dents=4;F.wear(p,.05);assert(p.dents>=4);
});
check('a new shield is a whole shield',()=>{
  F.reset(10);const p=man(0,0,'w_sword');F.wear(p,.6);F.wreck.breakShield(p);
  p.sh='sh_kite';p.shieldHP=1;F.syncWear(p);
  assert(!p.wr.done&&p.wr.sh==='sh_kite'&&p.wr.sd===0);
});
check('a routed man leaves the field, and is not dead',()=>{
  F.reset(11);const p=man(0,0,'w_sword');man(0,1,'w_sword');const q=man(1,9,'w_sword');
  Band.start({},F.men);p.morale=0;p.broke=1;q.fight=false;let n=0;
  while(F.men.includes(p)&&n++<60*30)F.step(1/60);
  assert(!F.men.includes(p)&&!p.dead,'still running after '+n);
});
check('a routed front man gives his place to the man behind',()=>{
  F.reset(12);F.mode='battle';const L=[man(0,0,'w_sword'),man(0,1,'w_sword')];
  L.forEach((m,i)=>{m.c=m.f=0;m.r=i});const front=L[0];
  F.orders.setup({files:{'0|0|0':L},line:0,ux:0,uy:-1},F.men);
  front.morale=0;F.orders.tick(.01,F.men);
  assert(front.routed&&L[0]!==front&&L.length===2);
});
check('a rail pushes a man out the short way',()=>{
  F.reset(13);F.field.install(0,0);const r=F.field.rails?F.field.rails[0]:{x:2.4,y:0};
  const p=man(0,r.x-1.10,'w_sword');p.y=r.y+.05;const y=p.y;F.field.tick(p);
  assert(Math.abs(p.y-y)<.1&&p.x<r.x-1.1,'moved to '+p.x+','+p.y);
});
check('one death shakes a band, not a whole packed line',()=>{
  const fear=n=>{F.reset(14);const L=[];for(let i=0;i<n;i++)L.push(man(0,(i%10)*.6,'w_sword')),L[i].y=(i/10|0)*.6;F.orders.pulse(L[0],-.23);return 1-L[1].morale};
  assert(Math.abs(fear(6)-.23)<1e-9);assert(fear(50)<.05,'fear '+fear(50));
});
check('the captain stays in hand from one wave to the next',()=>{
  F.reset(16);const p=man(0,0,'w_sword');p.mine=1;man(1,9,'w_sword');Band.start({},F.men);
  F.orders.issue('Possess Captain');Band.start({},F.men);assert(F.orders.player(p));
});
/* a captain in the player's hands, an enemy in reach */
const possess=()=>{
  F.view=null;const p=man(0,0,'w_sword'),q=man(1,1.5,'w_sword');p.mine=1;
  Band.start({},F.men);F.orders.issue('Possess Captain');return[p,q];
};
check('a key becomes a blow at once',()=>{
  F.reset(17);const[p]=possess();F.orders.press('over');steps(2);
  assert(p.clip&&F.A[p.clip.name],'clip '+p.clip?.name);
});
check('a held guard is seen, and taken down again',()=>{
  F.reset(18);const[p,q]=possess();q.fight=false;q.stay=1;F.orders.press('low',true);steps(2);
  assert(p.clip?.guarding&&p.clip.held==='low');
  F.orders.release();steps(2);assert(!p.clip?.held);
});
check('up on the keys is up on the screen',()=>{
  F.reset(19);const[p,q]=possess();q.x=30;F.view={yaw:-Math.PI/4};const x=p.x,y=p.y;
  F.orders.keys.add('w');steps(60);const dx=p.x-x,dy=p.y-y,C=Math.cos(-Math.PI/4),S=Math.sin(-Math.PI/4);
  F.view=null;F.orders.keys.clear();assert(dx*S+dy*C>.5&&Math.abs(dx*C-dy*S)<.3,'went '+dx+','+dy);
});
check('one blow does not stop a whole crowd again and again',()=>{
  F.reset(20);for(let i=0;i<6;i++){const p=man(0,i*6,'w_sword'),q=man(1,i*6+1.4,'w_sword');F.pair(p,q)}
  let n=0;for(let i=0;i<600;i++){if(i%6===0)F.hold=.12;F.step(1/60);if(F.hold>0)n++}
  assert(n<90,'held '+n+' of 600');
});
if(fails.length){console.log(fails.length+' review checks failed');process.exit(1)}
console.log('Locks, pairs, wear, rout, rails, reset and the captain in hand passed');
