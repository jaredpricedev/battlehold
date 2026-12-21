// Campaign rules without a screen: promotion, trophies, old saves, rivals, and that every sound is finite and ends in silence.
globalThis.self=globalThis;
const fs=require('fs'),assert=require('node:assert/strict'),web=__dirname+'/../../web/';
const files=[...fs.readFileSync(web+'index.html','utf8').matchAll(/<script src="(.*?)\.js"/g)]
  .map(m=>m[1]).filter(f=>!['paint','mat','light','draw','land','fx2','gore','main'].includes(f));
(0,eval)(files.map(f=>fs.readFileSync(web+f+'.js','utf8')).join('\n')+';globalThis.Fight=Fight;globalThis.Band=Band;globalThis.Ranged=Ranged');
let save=null;globalThis.localStorage={setItem(k,v){save=v},getItem(){return save},removeItem(){save=null}};
for(const f of['camp_state','camp_world','camp_ai','camp_battle','camp_glue'])(0,eval)(fs.readFileSync(web+f+'.js','utf8'));
const C=Camp,join=(st,o,x)=>{const m=C.makeMan(st,o,x);C.S.men.push(m);return m};

C.newGame('knight','T',35);
{const a=join(0,{style:'drill',w:'w_sword'},{fights:9,kills:9,joined:-40});C.promote(a);assert.equal(a.roll.st,1);
 const b=join(1,{style:'drill',w:'w_sword'},{fights:30,kills:30,joined:-400});C.promote(b);assert.equal(b.roll.st,2);assert(Number.isFinite(C.wagesDue()))}
console.log('A promotion is one rank');

{const m=join(1,{style:'wall',w:'w_mace'}),own=[m.roll.w,m.roll.sh,m.roll.style];
 C.S.trophies=[{name:'G',w:'w_great'},{name:'S',w:'w_sword'}];
 C.claimWeapon(m,0);assert(m.roll.w==='w_great'&&!m.roll.sh);
 C.claimWeapon(m,0);assert(m.roll.named==='S'&&m.roll.sh===own[1]&&C.S.trophies.length===1);
 C.ownArms(m);assert.deepEqual([m.roll.w,m.roll.sh,m.roll.style],own);assert.equal(C.S.trophies.length,2);
 C.claimWeapon(m,0);C.dismiss(m.id);assert.equal(C.S.trophies.length,2);
 const n=join(1,{style:'drill'});C.claimWeapon(n,0);C.afterBattle({won:true,men:[{id:n.id,alive:false}]});assert.equal(C.S.trophies.length,2);
 const l=join(1,{style:'drill'});C.claimWeapon(l,0);C.afterBattle({won:false,men:[{id:l.id,alive:false}]});assert.equal(C.S.trophies.length,1)}
console.log('Trophies are neither copied nor lost');

{const s=JSON.parse(JSON.stringify(C.S));s.coin=null;s.men[1].roll.st=3;delete s.trophies;for(const m of s.men)for(const k of['shieldHP','armorWear','injury'])delete m.roll[k];
 save=JSON.stringify(s);assert(C.load());assert(C.S.coin===0&&C.S.men[1].roll.st===2&&Number.isFinite(C.wagesDue()));
 const B=C.Battle._t.setup(C.S.world.parties[0]);assert(B.mine.every(m=>m.shieldHP===1&&!m.injury))}
console.log('Old saves load whole');

C.newGame('sergeant','T',35);
{const r=C.S.world.parties.find(p=>p.kind==='rival'),at=[C.S.party.x,C.S.party.y];for(let i=0;i<8;i++)join(2);
 const {rep}=C.Battle.headless(r);assert(rep.won&&r.nemesis&&r.men.some(m=>m.encounters===1));
 assert.deepEqual([C.S.party.x,C.S.party.y],at);assert(!C.hold)}
C.newGame('merchant','T',77);
for(let d=0;d<200;d++){C.S.over=null;C.S.coin=300;C.tick(24);
  for(const p of C.S.world.parties){assert(p.men.every(m=>m.st<3));if(p.kind==='rival'&&p.men.length)assert(p.men.some(m=>m.name===p.captain))}}
console.log('A beaten rival gives ground, and every company keeps a captain');

for(const n of Fight.soundNames){const b=Fight.soundTake(n);let top=0;for(const v of b){assert(Number.isFinite(v),n);top=Math.max(top,Math.abs(v))}
  assert(top<=1.0001&&top>.9,n);if(n!=='feet'&&n!=='din')assert(Math.abs(b[0])<.1&&Math.abs(b[b.length-1])<.001,n)}
console.log(Fight.soundNames.length+' sounds finite, level and silent at the end');
