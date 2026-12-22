// Men striking each other with their bodies: do they touch, and do they stop at the skin? node tools/close.js [bouts per move] [--when] [--move=a,b] [--seed=n]
// Every move below is forced between men of all three builds, some dodged and most landed, and followed until both stand again or lie still.
// 'gap' is how far the striking part (forehead, shoulder, foot, hand or shield) is from the other man when the blow lands: below 0 it is inside him.
// Then, for each pair of things, the deepest they are inside each other in a bout: the median bout, the worst tenth, and the share of bouts deeper than 5 cm.
// --when tells in which moment after the landing the trunks and heads are deepest, and in which clips.
globalThis.self=globalThis;
const fs=require('fs'),web=__dirname+'/../web/',opt=k=>(process.argv.find(a=>a.startsWith('--'+k+'='))||'').split('=')[1];
const files=[...fs.readFileSync(web+'index.html','utf8').matchAll(/<script src="(.*?)\.js"/g)].map(m=>m[1]).filter(f=>!['paint','mat','light','draw','land','fx2','gore','main','lod','pace','hud','inspector','sound'].includes(f)&&fs.existsSync(web+f+'.js'));
(0,eval)(files.map(f=>fs.readFileSync(web+f+'.js','utf8')).join('\n')+';globalThis.Fight=Fight;globalThis.Body=Body;globalThis.Contact=Contact;globalThis.Solid=Solid');
if(typeof Contact!=='undefined'){Contact.K.debug=1;if(process.env.NOCONTACT)Contact.K.on=false}const F=Fight,B=Body,N=+process.argv[2]||24,SEED=+opt('seed')||1;if(process.env.OLDRIG)B.RIG.on=false;
const MOVES=(opt('move')||'headbutt,tackle,kick,trip,bash,rim,pommel,mslap,mkneekick,mshove,g_rise_shoulder').split(',').filter(n=>F.A[n]);
const CAP=[['trunk',0,[0,0,.05],[1,0,0,.42],.135],['head',2,[0,.01,.06],[0,.01,.15],.10],['uarmL',3,null,4,.05],['farmL',4,[0,0,0],[0,0,.25],.042],['uarmR',5,null,6,.05],['farmR',6,[0,0,0],[0,0,.25],.042],
 ['thighL',7,null,8,.075],['shinL',8,null,9,.055],['thighR',10,null,11,.075],['shinR',11,null,12,.055]];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cl=x=>x<0?0:x>1?1:x,O=[0,0,0];
function segseg(p,q,r,s){const d=sub(q,p),e=sub(s,r),w=sub(p,r),a=dot(d,d),b=dot(e,e),f=dot(e,w);let u,v;if(a<1e-9){u=0;v=b>1e-9?cl(f/b):0}else{const c=dot(d,w);if(b<1e-9){v=0;u=cl(-c/a)}else{const g=dot(d,e),n=a*b-g*g;u=n>1e-9?cl((g*f-c*b)/n):0;v=(g*u+f)/b;if(v<0){v=0;u=cl(-c/a)}else if(v>1){v=1;u=cl((g-c)/a)}}}
 return Math.hypot(w[0]+d[0]*u-e[0]*v,w[1]+d[1]*u-e[1]*v,w[2]+d[2]*u-e[2]*v)}
function caps(m){const k=m.k||1,bk=Math.sqrt(m.bk||1);return CAP.map(([n,j,a,b,r])=>({n,a:B.world(m,j,...(a||O)),b:typeof b==='number'?B.world(m,b,0,0,0):b.length>3?B.world(m,...b):B.world(m,j,...b),r:r*k*(n==='trunk'?(m.bk||1):bk)}))}
const EXT={w_spear:[-1,1.35],w_sword:[-.15,.87],w_long:[-.19,1.02],w_axe:[-.19,.65],w_mace:[-.19,.70],w_great:[-.37,1.22],w_pole:[-.70,1.36],w_maul:[-.42,1.07],w_knife:[-.13,.52],w_club:[-.13,.64],w_falch:[-.14,.74]};
const depth=(p,q)=>p.r+q.r-segseg(p.a,p.b,q.a,q.b),deep=(P,Q)=>{let d=-9;for(const p of P)for(const q of Q)d=Math.max(d,depth(p,q));return d};
const part=(c,re)=>c.filter(p=>re.test(p.n)),pt=(m,j,x,y,z,r)=>({a:B.world(m,j,x,y,z),b:B.world(m,j,x,y,z),r});
/* what he strikes with, and what it is to meet */
const tool=(m,q,c)=>q.kick?[pt(m,12,0,.06,0,.05)]:q.rim?[pt(m,13,0,.04,.32,.03),pt(m,13,0,.04,-.32,.03)]:q.shield?[pt(m,13,0,.06,0,.02)]:q.n==='headbutt'?part(c,/head/):q.n==='mslap'?[pt(m,4,0,0,.27,.04)]:q.n==='mshove'?[pt(m,14,0,.27,0,.02)]:q.n!=='pommel'&&q.body?part(c,/head|trunk|uarm/):[pt(m,14,0,(EXT[m.w]||[-.15])[0],0,.02),pt(m,14,0,0,0,.05)];
const mark=(q,c)=>q.n==='headbutt'?part(c,/head/):q.h==='legs'?part(c,/thigh|shin/):part(c,/trunk|head/);
const KEYS=['trunk/head in trunk/head','arm in him','leg in him','weapon in him'];
const pc=(a,q)=>{a=a.slice().sort((x,y)=>x-y);return a.length?a[Math.min(a.length-1,a.length*q|0)]:0},cm=v=>(v*100).toFixed(0).padStart(4);
let bad=0;const WEAP=['w_sword','w_axe','w_mace','w_spear','w_great','w_pole','w_maul','w_club'];
for(const n of MOVES){const q=F.A[n],G=[],MX=KEYS.map(()=>[]),when={},GD=[];let done=0,hits=0;
 for(let i=0;done<N&&i<N*6;i++){F.reset(SEED*1000+i*13+7);F.mode='duel';
  const two=q.k&&!q.k.some(x=>x==='blade'||x==='axe'),w=q.wpn?q.wpn[i%q.wpn.length]:two?(q.k.includes('two')?'w_great':'w_spear'):q.sh||q.k&&!q.k.includes('two')?['w_sword','w_axe'][i%2]:WEAP[i%WEAP.length];
  const a=F.man({...F.roll(i%3,{gift:null,w,...(q.sh?{sh:'sh_round'}:{})}),t:0,x:-.75,y:0,h:0,stay:.1}),b=F.man({...F.roll((i/3|0)%3,{gift:null}),t:1,x:.75,y:0,h:Math.PI,stay:.1});F.pair(a,b,{free:1});a.hp=b.hp=99;
  /* as far apart as in real fights: 1.1 to 1.7 of a man's size, a charge from 1.3 to 2.3 */const du=a.duel,D=(q.far?1.3+(i*.37%1):1.1+.6*(i*.37%1))*a.k;for(let t=0;t<40;t++){du.t=9;du.q=null;F.step(1/60);const x=(a.x+b.x)/2,y=(a.y+b.y)/2,h=Math.atan2(b.y-a.y,b.x-a.x);if(t===30){a.x=x-Math.cos(h)*D/2;a.y=y-Math.sin(h)*D/2;b.x=x+Math.cos(h)*D/2;b.y=y+Math.sin(h)*D/2}else if(t>30){const g=Math.hypot(a.x-b.x,a.y-b.y);if(g>D){a.x+=Math.cos(h)*(g-D);a.y+=Math.sin(h)*(g-D)}}}if(a.clip||b.clip||a.lk)continue;
  const how=i%5===4?'dodge':'hit';F.attack(a,b,{name:n,how,force:1});if(!a.clip||a.clip.name!==n)continue;done++;hits+=how==='hit';const c0=a.clip,T0=F.T,Ti=c0.Ti;let landed=0;const mx=KEYS.map(()=>-9);let at=null;
  for(let t=0;t<60*3.2;t++){du.t=9;du.q=null;du.resume=F.T+1;F.step(1/60);for(const m of[a,b])for(const v of m.M)if(!(Math.abs(v)<500))bad++;
   if(a.see||b.see||a.maim||b.maim)break;const ca=caps(a),cb=caps(b),el=F.T-T0;
   if(!landed&&(c0.t>=Ti||a.clip!==c0)){landed=1;let g=-deep(tool(a,q,ca),mark(q,cb));if(a.clip===c0||a.clip&&a.clip.name==='sprawl'){/* a shield or a shoulder may meet his shield first */if((q.shield||q.body===.5||q.body===.50)&&F.shieldy(b))for(const p of tool(a,q,ca))for(const e of[p.a,p.b]){const l=B.local(b,13,e),r=Solid.BRD[b.sh]||[.3,.3];if(Math.hypot(l[0]/r[0],l[2]/r[1])<1.1)g=Math.min(g,Math.abs(l[1]-.06)-p.r)}(how==='hit'?G:GD).push(g)}}
   const body=/trunk|head/,arm=/arm/,leg=/thigh|shin/,tb=deep(part(ca,body),part(cb,body)),ar=Math.max(deep(part(ca,arm),cb),deep(ca,part(cb,arm)))-.02,lg=Math.max(deep(part(ca,leg),part(cb,/trunk|head|thigh|shin/)),deep(part(ca,body),part(cb,leg)))-.02;
   let wp=-9;for(const[u,v,cv]of[[a,b,cb],[b,a,ca]]){const e=EXT[u.w];if(e&&!u.dropW&&!u.shoots)wp=Math.max(wp,deep([{a:B.world(u,14,0,e[0],0),b:B.world(u,14,0,e[1],0),r:-.01}],cv))}
   [tb,ar,lg,wp].forEach((v,j)=>{if(v>mx[j]){mx[j]=v;if(!j)at=[(el-Ti),a.clip&&a.clip.name,b.clip&&b.clip.name,v]}});
   if(landed&&!a.clip&&!b.clip&&el>Ti+.4)break}
  mx.forEach((v,j)=>MX[j].push(Math.max(0,v)));if(at&&at[3]>.05){const k=(Math.floor(at[0]*5)/5).toFixed(1)+' s '+at[1]+' / '+at[2];(when[k]=when[k]||[]).push(at[3])}}
 if(!done){console.log(n.padEnd(10)+' never came off');continue}
 console.log(n.padEnd(10)+` ${String(hits).padStart(3)} landed, gap median${cm(pc(G,.5))} (${cm(pc(G,.1)).trim()} to ${cm(pc(G,.9)).trim()}) cm, over 8 cm off ${(100*G.filter(g=>g>.08).length/(G.length||1)).toFixed(0)}%`);
 KEYS.forEach((k,j)=>console.log('   '+k.padEnd(26)+cm(pc(MX[j],.5))+cm(pc(MX[j],.9))+' cm  '+(100*MX[j].filter(v=>v>.05).length/done).toFixed(0).padStart(3)+'% over 5 cm'));
 if(process.argv.includes('--when'))for(const[k,v]of Object.entries(when).sort((x,y)=>y[1].length-x[1].length).slice(0,6))console.log('      '+String(v.length).padStart(3)+' x  '+k+'  up to'+cm(Math.max(...v))+' cm')}
console.log('bad',bad);
