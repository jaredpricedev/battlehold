// How often things pass through each other. node tools/clip.js [seconds per fight] [seeds] [--worst]
// Shapes: a man is capsules (trunk, head, arms, legs), a weapon a segment, a shield a disc of points. Depth is how far one is inside the other.
// Prints, per scene and pair of things: share of man-frames deeper than 3 cm, share deeper than 8 cm, and the 95% depth in cm.
// A blade in the body it is hitting (.07 s before to .16 s after contact) is a wound, not a fault, and is left out.
globalThis.self=globalThis;
const fs=require('fs'),web=__dirname+'/../web/';
const files=[...fs.readFileSync(web+'index.html','utf8').matchAll(/<script src="(.*?)\.js"/g)].map(m=>m[1]).filter(f=>!['paint','mat','light','draw','land','fx2','gore','main','lod','pace','hud','inspector','sound'].includes(f)&&fs.existsSync(web+f+'.js'));
(0,eval)(files.map(f=>fs.readFileSync(web+f+'.js','utf8')).join('\n')+';globalThis.Fight=Fight;globalThis.Body=Body;globalThis.Band=Band');
const F=Fight,B=Body,SEC=+process.argv[2]||12,SEEDS=+process.argv[3]||4,worst=process.argv.includes('--worst');
/* [name, joint, from, to, radius] in the joint's own space; null: to the origin of joint `to` */
const CAP=[['trunk',1,[0,0,.06],[0,0,.42],.135],['head',2,[0,.01,.06],[0,.01,.15],.10],['uarmL',3,null,4,.05],['farmL',4,[0,0,0],[0,0,.25],.042],['uarmR',5,null,6,.05],['farmR',6,[0,0,0],[0,0,.25],.042],
 ['thighL',7,null,8,.075],['shinL',8,null,9,.055],['thighR',10,null,11,.075],['shinR',11,null,12,.055]];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cl=x=>x<0?0:x>1?1:x;
function segseg(p,q,r,s){const d=sub(q,p),e=sub(s,r),w=sub(p,r),a=dot(d,d),b=dot(e,e),f=dot(e,w);let u,v;if(a<1e-9){u=0;v=b>1e-9?cl(f/b):0}else{const c=dot(d,w);if(b<1e-9){v=0;u=cl(-c/a)}else{const g=dot(d,e),n=a*b-g*g;u=n>1e-9?cl((g*f-c*b)/n):0;v=(g*u+f)/b;if(v<0){v=0;u=cl(-c/a)}else if(v>1){v=1;u=cl((g-c)/a)}}}
 return Math.hypot(w[0]+d[0]*u-e[0]*v,w[1]+d[1]*u-e[1]*v,w[2]+d[2]*u-e[2]*v)}
const O=[0,0,0];
function caps(m){const k=m.k||1,bk=Math.sqrt(m.bk||1);return CAP.map(([n,j,a,b,r])=>({n,a:B.world(m,j,...(a||O)),b:typeof b==='number'?B.world(m,b,0,0,0):B.world(m,j,...b),r:r*k*(n==='trunk'?(m.bk||1):bk)}))}
/* how far each weapon really reaches behind and before the hand, and half the size of each shield: from the meshes */
const EXT={w_spear:[-1,1.35],w_sword:[-.15,.87],w_long:[-.19,1.02],w_axe:[-.19,.65],w_mace:[-.19,.70],w_great:[-.37,1.22],w_pole:[-.70,1.36],w_maul:[-.42,1.07],w_knife:[-.13,.52],w_club:[-.13,.64],w_falch:[-.14,.74]};
const wpn=m=>{const e=EXT[m.w];return e&&!m.shoots?[B.world(m,14,0,e[0],0),B.world(m,14,0,e[1],0)]:null};
const isSh=m=>m.sh&&/^sh_/.test(m.sh),SR={sh_buck:[.18,.18],sh_plank:[.26,.26],sh_round:[.35,.35],sh_kite:[.29,.48],sh_heat:[.26,.46],sh_tower:[.27,.52]};
/* how far inside the rim a blade crosses the board; 0 if it does not cross */
function cross(o,w){const u=B.local(o,13,w[0]),v=B.local(o,13,w[1]),y0=u[1]-.07,y1=v[1]-.07;if(y0*y1>=0)return 0;const t=y0/(y0-y1),x=u[0]+(v[0]-u[0])*t,z=u[2]+(v[2]-u[2])*t,r=SR[o.sh]||[.25,.25],q=Math.hypot(x/r[0],z/r[1]);return q<1?(1-q)*r[0]:0}
const shd=m=>{if(!isSh(m))return null;const r=SR[m.sh]||[.25,.25],p=[];for(let i=0;i<8;i++)p.push(B.world(m,13,Math.cos(i*Math.PI/4)*r[0]*.92,.05,Math.sin(i*Math.PI/4)*r[1]*.92));p.push(B.world(m,13,0,.05,0));return p};
let S,wst=[];const add=(k,d,m,o)=>{const e=S[k]||(S[k]={n:0,a:0,b:0,h:[]});e.a+=d>.03;e.b+=d>.08;if(d>.0)e.h.push(d);if(worst&&d>.12)wst.push([k,+(d*100).toFixed(0),+F.T.toFixed(2),m.clip&&m.clip.name,o&&o.clip&&o.clip.name,m.w,m.sh])};
const hitting=m=>{const c=m.clip;return c&&c.con&&c.Ti<1e8&&c.t>c.Ti-.07&&c.t<c.Ti+.16};
let NOW=0;function look(){NOW++;const L=F.men.filter(m=>!m.dead&&!m.see&&!m.maim&&Math.abs(m.fall||0)<.3);for(const m of L){m._c=caps(m);m._w=wpn(m);m._s=shd(m)}S.frames=(S.frames||0)+L.length;
 for(const m of L){const c=m._c;let d;
  if(m._w){d=0;for(const q of c)if(q.n!=='farmR'&&q.n!=='farmL'&&q.n!=='uarmR')d=Math.max(d,q.r-segseg(...m._w,q.a,q.b));add('own weapon in own body',d,m)}
  for(const i of[3,5]){d=0;for(const j of[0,1])d=Math.max(d,c[i].r+c[j].r-.03-segseg(c[i].a,c[i].b,c[j].a,c[j].b));add('own '+(i===3?'left':'right')+' forearm in own trunk or head',d,m)}
  if(m._w)add('weapon in the ground',Math.max(0,-m._w[1][2],-m._w[0][2]),m);if(m._s)add('shield in the ground',Math.max(0,...m._s.map(p=>-p[2])),m);
  if(m._s){d=0;for(const p of m._s)for(const q of c)if(!/L$/.test(q.n)||/thigh|shin/.test(q.n))d=Math.max(d,q.r-segseg(p,p,q.a,q.b));add('own shield in own body',d,m);if(m._w){let e=0;e=cross(m,m._w);add('own weapon through own shield',e,m)}}
  d=0;for(const[i,j]of[[6,8],[6,9],[7,8],[7,9]])d=Math.max(d,c[i].r+c[j].r-segseg(c[i].a,c[i].b,c[j].a,c[j].b));add('legs through each other',d,m);
  for(const o of L){if(o===m||Math.hypot(o.x-m.x,o.y-m.y)>3)continue;
   if(m._w&&o.t!==m.t&&hitting(m)&&!m.clip.blocked){d=0;const u=B.turnD(m,14,[0,1,0]);for(const q of o._c.slice(0,2)){const ax=sub(q.b,q.a),l=Math.hypot(...ax)||1,al=Math.abs(dot(ax,u)/l),x=q.r-segseg(...m._w,q.a,q.b);d=Math.max(d,x)}add('striking weapon in trunk or head',d,m,o)}
   if(m._w&&o._w&&o.seed>m.seed){/* two shafts passing through each other: which side one is on flips while they cross */const p=m._w,q=o._w,d1=sub(p[1],p[0]),d2=sub(q[1],q[0]),w=sub(q[0],p[0]),n=[d1[1]*d2[2]-d1[2]*d2[1],d1[2]*d2[0]-d1[0]*d2[2],d1[0]*d2[1]-d1[1]*d2[0]],l=Math.hypot(...n)||1e-9,h=dot(w,n)/l,X=l>.05&&Math.abs(segseg(p[0],p[1],q[0],q[1])-Math.abs(h))<1e-3,G=m._g||(m._g=new Map()),was=G.get(o);if(X){if(was&&was[1]===NOW-1&&was[0]*h<0&&Math.abs(h)+Math.abs(was[0])>.04)add('weapon passes through weapon',.09,m,o);G.set(o,[h,NOW])}}
   if(m._w&&o.t!==m.t&&!hitting(m)){d=0;for(const q of o._c)d=Math.max(d,q.r-segseg(...m._w,q.a,q.b));add('weapon through a foe',d,m,o)}
   if(m._w&&o.t===m.t){d=0;for(const q of o._c)d=Math.max(d,q.r-segseg(...m._w,q.a,q.b));add('weapon through a friend',d,m,o)}
   if(m._w&&o._s){const e=cross(o,m._w);add("weapon through another's shield",e,m,o)}
   if(m._s){d=0;for(const p of m._s)for(const q of o._c)d=Math.max(d,q.r-segseg(p,p,q.a,q.b));add('shield in another man',d,m,o)}
   if(o.seed>m.seed){d=0;for(const p of c)for(const q of o._c)d=Math.max(d,p.r+q.r-segseg(p.a,p.b,q.a,q.b));add('body in body',d,m,o)}}}}
const SC={duel(i){const st=i%3,a=F.man({...F.roll(st,{gift:null}),t:0,x:-1.6,y:0,h:0,stay:.1}),b=F.man({...F.roll(st,{gift:null}),t:1,x:1.6,y:0,h:Math.PI,stay:.1});F.mode='duel';F.pair(a,b,{free:1})}};
function lines(n){const mk=(t,i)=>F.man({...F.roll(i%5===0?2:i%2,{gift:null}),t,x:t?2.4:-2.4,y:(i-n/2)*1.05,h:t?Math.PI:0,stay:.1,fight:true});const L=[];for(let t=0;t<2;t++)for(let i=0;i<n;i++)L.push(mk(t,i));return L}
let nan=0;
for(const sc of['duel','band']){S={};wst=[];for(let s=0;s<SEEDS*(sc==='duel'?3:1);s++){F.reset(11+s*7);let St=null;
  if(sc==='duel')SC.duel(s);else{F.mode='skirmish';St={};lines(8);Band.start(St,F.men)}
  for(let i=0;i<SEC*60;i++){if(St)Band.tick(1/60,F.men,St);F.step(1/60);if(i>60&&(i%2||sc==='duel'))look();for(const m of F.men)for(const v of m.M)if(!(Math.abs(v)<500))nan++}}
 console.log('== '+sc+': '+S.frames+' man-frames');for(const k in S)if(k!=='frames'){const e=S[k];e.h.sort((a,b)=>a-b);console.log(k.padEnd(34),(100*e.a/S.frames).toFixed(1).padStart(5)+'% >3cm',(100*e.b/S.frames).toFixed(1).padStart(5)+'% >8cm','  95% '+(100*(e.h[e.h.length*.95|0]||0)).toFixed(0)+' cm')}
 if(worst){const g={};for(const w of wst){const k=w[0]+' | '+w[3]+' | '+w[4];g[k]=(g[k]||0)+1}console.log(Object.entries(g).sort((a,b)=>b[1]-a[1]).slice(0,28).map(x=>x[1]+'  '+x[0]).join('\n'))}}
console.log('bad',nan);
