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
