// Cost of one engine step in the page's own scenes, and a hash of everything the fight is made of.
//   node tools/battle.js [scene=battle] [seconds=12] [seed=5] [options]
//     --cam        a camera as the page has one (men far away or off screen may get less care); without it every man gets full care
//     --z=N        camera zoom in css pixels per metre (default: what the page picks)
//     --hash       print the hash after every second as well
//     --web=DIR    run another checkout's web folder, for before and after
//     --vs=DIR     run this one and DIR's by turns in fresh processes (--turns=N, 4), and print both. The run is the same every time,
//                  so the least a step ever took is its cost, and what is left standing out is a real spike and not the machine's
// Scenes are built by main.js itself, on a page made of nothing, so this never drifts from the game. The random stream and the clock
// are fixed: two runs print the same hash, and a change that should only be faster must leave it alone.
globalThis.self=globalThis.window=globalThis;globalThis.innerWidth=1200;globalThis.innerHeight=750;
const fs=require('fs'),path=require('path'),vm=require('vm');
const args=process.argv.slice(2),pos=args.filter(a=>!a.startsWith('--')),opt=Object.fromEntries(args.filter(a=>a.startsWith('--')).map(a=>{const[k,...v]=a.slice(2).split('=');return[k,v.length?v.join('='):true]}));
const scene=pos[0]||'battle',seconds=+pos[1]||12,seed=+pos[2]||5,web=path.resolve(opt.web||path.join(__dirname,'../web'));

// The first second warms the compiler up and is not counted.
const SKIP=Math.min(60,seconds*15);
function stats(ms){const s=Array.from(ms).slice(SKIP).sort((a,b)=>a-b),q=p=>s[Math.min(s.length-1,s.length*p|0)].toFixed(2);
  return `ms per step: mean ${(s.reduce((x,y)=>x+y,0)/s.length).toFixed(2)}  p50 ${q(.5)}  p95 ${q(.95)}  p99 ${q(.99)}  max ${q(1)}`}
const slowest=ms=>Array.from(ms,(v,i)=>[v,i]).filter(x=>x[1]>=SKIP).sort((a,b)=>b[0]-a[0]).slice(0,5).map(x=>x[1]+' ('+x[0].toFixed(1)+')').join(' ');

if(opt.vs){
  // Two versions by turns, so that a busy machine slows both alike.
  const {spawnSync}=require('child_process'),pass=args.filter(a=>!/^--(vs|web|turns)/.test(a)),rows=[[],[]];
  for(let i=0;i<(+opt.turns||4);i++)for(const k of i&1?[1,0]:[0,1]){
    const r=spawnSync(process.execPath,[__filename,...pass,'--json','--web='+(k?path.join(path.resolve(opt.vs),'web'):web)],{encoding:'utf8',maxBuffer:1e8});
    if(r.status)throw Error(r.stderr);
    rows[k].push(JSON.parse(r.stdout.trim().split('\n').pop()))}
  const say=(n,L)=>{const s=L[0].ms.map((v,i)=>Math.min(...L.map(r=>r.ms[i])));console.log(n.padEnd(8),stats(s),' hash',[...new Set(L.map(r=>r.hash))].join(','),' slowest at',slowest(s))};
  console.log(scene,seconds+'s','seed',seed,opt.cam?'with a camera':'without a camera');say('before',rows[1]);say('after',rows[0]);
  process.exit(0)}

/* ---- a page made of nothing: every element answers every question with itself ---- */
const W=1280,H=860,box={left:0,top:0,width:W,height:H};
const els={};
const element=()=>{const own={value:'any',dataset:{},style:{},classList:{add(){},remove(){},toggle(){},contains(){return false}},getBoundingClientRect:()=>box,querySelectorAll:()=>[],width:0,height:0,hidden:false,textContent:''};
  const p=new Proxy(function(){},{get:(t,k)=>k in own?own[k]:k===Symbol.toPrimitive?()=>'':k===Symbol.iterator?undefined:k==='then'?undefined:p,set:(t,k,v)=>{own[k]=v;if(k==='id')els[v]=p;return true},apply:()=>p,construct:()=>p,has:()=>true});return p};
const $=id=>els[id]||(els[id]=element());
let now=1e6;/* our own clock: anything that looks at the time sees the simulated one */
const real=performance.now.bind(performance);
const def=(k,v)=>Object.defineProperty(globalThis,k,{value:v,writable:true,configurable:true});
def('document',{getElementById:$,createElement:element,querySelector:()=>element(),querySelectorAll:()=>[],addEventListener(){},body:element(),documentElement:element(),hidden:false});
def('matchMedia',()=>({matches:false,addEventListener(){}}));def('addEventListener',()=>{});def('requestAnimationFrame',()=>0);def('devicePixelRatio',1);
def('location',{search:'',href:'',pathname:'/'});def('localStorage',{getItem:()=>null,setItem(){}});def('Image',element);def('navigator',{});
def('performance',{now:()=>now});Date.now=()=>seed-1;
const has=new Set(['men','men_extra','world'].flatMap(f=>{const j=JSON.parse(fs.readFileSync(path.join(web,f+'.json'),'utf8'));return Object.keys(j)}));
for(const n of[...has])if(/^w_(knife|falch)_/.test(n))has.add('o_'+n.slice(2));

// The page's own list of scripts, less the ones that only paint.
const PAINT=['paint','mat','light','draw','land','fx2','gore','hud','sound','inspector'];
const list=[...fs.readFileSync(path.join(web,'index.html'),'utf8').matchAll(/<script src="(.*?)\.js"/g)].map(m=>m[1]).filter(f=>!PAINT.includes(f));
const load=f=>vm.runInThisContext(fs.readFileSync(path.join(web,f+'.js'),'utf8'),{filename:path.join(web,f+'.js')});
for(const f of list){
  if(f==='main'){def('Paint',{has:n=>has.has(n),init:()=>false,near:z=>z>55,MAXM:900,bones:new Float32Array(192*1200),put(){},frame(){},project:()=>[0,0]});def('Draw',{man(m,i){m.row=i},load(){}})}
  load(f)}
vm.runInThisContext('globalThis.Fight=Fight;globalThis.Body=Body');
const F=Fight,T=self.__t;
if(!opt.cam)F.view=undefined;
T.setMode(scene==='legends'?'legends':scene);
if(opt.z){T.cam.z=+opt.z;T.cam.zu=1}

// FNV over the numbers themselves, so the smallest difference in the smallest place shows.
const buf=new Float64Array(1),b32=new Uint32Array(buf.buffer);
let h=2166136261;const eat=v=>{buf[0]=+v||0;h=Math.imul(h^b32[0],16777619);h=Math.imul(h^b32[1],16777619)},word=s=>{for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619)};
function hash(){h=2166136261;eat(F.T);eat(F.men.length);eat(F.duels.length);
  for(const m of F.men){for(const k of['x','y','h','hh','vx','vy','kx','ky','tx','ty','hp','stam','fall','slide','air','kills','morale','shieldHP','row'])if(k!=='row')eat(m[k]);
    for(const v of m.M)eat(v);for(const v of m.P)eat(v);for(const v of m.Q)eat(v);for(const f of m.feet){eat(f.x);eat(f.y);eat(f.z);eat(f.h);eat(f.u);eat(f.pit)}
    if(m.clip){word(m.clip.name);eat(m.clip.t);eat(m.clip.Ti)}eat(m.dead?1:0);eat(m.fight?1:0);eat(m.trail.length)}
  for(const a of F.arrows)eat(a.t);for(const f of F.fx)eat(f.t);return(h>>>0).toString(16).padStart(8,'0')}

const steps=Math.round(seconds*60),ms=new Float64Array(steps),t0=F.men.length;let bad=0;
for(let i=0;i<steps;i++){
  now+=1000/60;const a=real();F.step(1/60);ms[i]=real()-a;
  if(opt.cam){T.camstep(1/60);T.draw()}
  if(i%30===0)for(const m of F.men)for(const v of m.M)if(!(Math.abs(v)<500)){bad++;break}
  if(opt.hash&&i%60===59)console.log(String((i+1)/60).padStart(4),hash())}
if(opt.json)console.log(JSON.stringify({ms:Array.from(ms,v=>+v.toFixed(3)),hash:hash()}));
else{console.log(`${scene}, ${t0} men, seed ${seed}, ${seconds}s${opt.cam?', camera at '+T.cam.z.toFixed(0)+' px/m':''}`);
  console.log(stats(ms));console.log('slowest steps',slowest(ms));console.log('hash '+hash());console.log('bad '+bad)}
if(bad)process.exitCode=1;
