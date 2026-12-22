// The man told by his joints (web/joints.js): is he the same man in the page as in the solver, does every move do what it must, and does no joint go past what a body can do?
// Then the same measure on the fights as they are, told by hand positions: how often an arm is somewhere no arm goes. node tools/moves/check.js [seconds]
globalThis.self=globalThis;const fs=require('fs'),web=__dirname+'/../../web/',{spawnSync}=require('child_process');
const files=[...fs.readFileSync(web+'index.html','utf8').matchAll(/<script src="(.*?)\.js"/g)].map(m=>m[1]).filter(f=>!['paint','mat','light','draw','land','fx2','gore','main','joints','fence','duel'].includes(f));files.splice(files.indexOf('body')+1,0,'joints');
(0,eval)(files.map(f=>fs.readFileSync(web+f+'.js','utf8')).join('\n')+';Object.assign(globalThis,{Fight,Body,Joints})');
const F=Fight,B=Body,J=JSON.parse(fs.readFileSync(web+'moves.json','utf8'));let bad=0;const say=(ok,t)=>{if(!ok)bad++;console.log((ok?'  ok  ':'  BAD ')+t)};
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],len=a=>Math.hypot(...a),nrm=a=>{const l=len(a)||1;return a.map(v=>v/l)},crs=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
/* one arm, read off the finished body: which way the upper arm goes and how far it is turned about itself, told in the chest's own space (the right arm's; the left is mirrored) */
const Z0=nrm([.25,.60,-.76]),Y0=(()=>{const y=[-.30,.55,1],d=dot(y,Z0);return nrm(y.map((v,i)=>v-Z0[i]*d))})();
function read(M,i){const o=i?60:36,g=i?1:-1,col=(o,c)=>nrm([M[o+c*3],M[o+c*3+1],M[o+c*3+2]]),C=[0,1,2].map(c=>col(12,c)),inC=v=>[dot(v,C[0])*g,dot(v,C[1]),dot(v,C[2])],z=inC(col(o,2)),f=inC(col(o+12,2)),bend=Math.acos(Math.max(-1,Math.min(1,dot(z,f))));
  /* the shortest turn from ease to this arm carries the ease's own fold with it; how far off is the real fold? */
  const ax=crs(Z0,z),s=len(ax),c=dot(Z0,z),k=1/(1+c+1e-6),rot=v=>{const a=crs(ax,v),b=crs(ax,a);return v.map((x,i)=>x+a[i]+b[i]*k)},y=rot(Y0),p=nrm(f.map((v,i)=>v-z[i]*dot(f,z))),tw=bend<.45/* an arm all but straight: its turn is the forearm's as much as the shoulder's, and tells nothing */?0:Math.atan2(dot(crs(y,p),z),dot(y,p));
  return{z,bend,tw,wing:i||1?dot(col(o,2),[0,0,1]):0}}
/* past the limits: turned further than a shoulder turns, behind his back, across his chest, folded too far */
const past=a=>Math.abs(a.tw)>1.13||a.z[1]<-.55||a.z[0]<-.52||a.bend>2.6;
const tally=()=>({n:0,past:0,high:0}),add=(t,a,M)=>{t.n++;if(past(a))t.past++;if(a.z[2]>-.10&&a.bend>1.1)t.high++},pc=(t,k)=>(100*t[k]/t.n).toFixed(1)+'%';

/* every move of every way of moving, and the soldier, who is a mix of two of them */
Joints.data=J;const ALL=[];for(const w in J.ways)for(const k in J.ways[w].moves)ALL.push([w,k,Object.assign(J.ways[w].moves[k],{stand:J.ways[w].stand})]);
/* ---- the page's sums against the solver's ---- */
const m={jq:new Float64Array(28),jf:[[0,0,0,0,0],[0,0,0,0,0]]};
{const py=process.env.PYTHON||'python3',src=`import sys,json;sys.path.insert(0,${JSON.stringify(__dirname)})
from man import *
J=json.load(open(sys.argv[1]));o=[]
for v in [v for w in J['ways'].values() for v in w['moves'].values()]:
    q=jnp.array(v['C']).reshape(-1,28)[len(v['C'])//56];f=fk(q);o.append([np.asarray(x).tolist() for x in(f['R']['H'],f['R']['haft'],f['R']['edge'],f['L']['H'],f['R']['E'],f['L']['E'])])
print(json.dumps(o))`,r=spawnSync(py,['-c',src,web+'moves.json'],{encoding:'utf8'});
  if(r.status)console.log('  --  the solver is not installed here (pip install jax scipy), so its sums were not compared');
  else{const o=JSON.parse(r.stdout);let e=0;ALL.forEach(([,,v],n)=>{const k=Math.floor(v.C.length/56)*28;for(let i=0;i<28;i++)m.jq[i]=v.C[k+i];for(let i=0;i<2;i++)for(let j=0;j<4;j++)m.jf[i][j]=v.stand[i][j];const f=Joints.frames(m),at=(o,i)=>[f[o+i],f[o+i+1],f[o+i+2]];
    [at(168,9),at(168,3),at(168,0),at(156,9),at(72,9),at(48,9)].forEach((a,i)=>e=Math.max(e,len(sub(a,o[n][i]))))});say(e<1e-5,'the page and the solver agree on hands, elbows and sword to '+(e*1000).toFixed(4)+' mm')}}
/* ---- every move ---- */
{const S=Joints.mix('raw','master',.62);for(const k in S.moves)ALL.push(['mixed',k,S.moves[k]])}
const N=tally();for(const[w,k,v]of ALL){let tip=0,top=0,a0=null,slide=0,turn=0,pf=null;
  for(let t=0;t<=v.T+1e-9;t+=1/60){Joints.sample(v,t,m.jq,m.jf);const M=Float64Array.from(Joints.frames(m));for(let i=0;i<192;i++)if(!Number.isFinite(M[i]))bad++;for(const i of[0,1])add(N,read(M,i),M);
    const p=[0,1,2].map(i=>M[177+i]+M[171+i]*.6);if(a0)top=Math.max(top,len(sub(p,a0))*60);a0=p;
    /* a foot on the ground stays there */if(pf)for(const i of[0,1])if(m.jf[i][2]<.002&&pf[i][2]<.002)slide=Math.max(slide,Math.hypot(m.jf[i][0]-pf[i][0],m.jf[i][1]-pf[i][1]));pf=m.jf.map(f=>f.slice())}
  say(slide<.004,`${w.padEnd(6)} ${k.padEnd(7)} ${v.T.toFixed(2)} s, blade at its fastest ${top.toFixed(1)} m/s, a planted foot slides ${(slide*1000).toFixed(1)} mm a frame at most`)}
say(N.past===0,`new: arm past its limits in ${pc(N,'past')} of ${N.n} looks; elbow bent and up at the shoulder in ${pc(N,'high')}`);
/* ---- the fights as they are ---- */
const secs=+process.argv[2]||40,O=tally(),G=tally();for(const seed of[5,9,14,23]){F.reset(seed);F.mode='duel';const a=F.man({...F.roll(1,{style:'duelist',w:'w_sword',sh:null}),gift:null,t:0,x:-1.6,y:0,h:0}),b=F.man({...F.roll(1,{style:'duelist',w:'w_sword',sh:null}),gift:null,t:1,x:1.6,y:0,h:Math.PI});for(const m of[a,b])m.sh=null;F.pair(a,b,{});
  for(let t=0;t<secs/4;t+=1/60){for(const m of[a,b]){m.hp=99;m.dead=false}F.step(1/60);for(const m of[a,b])if(Math.abs(m.fall)<.2)for(const i of[0,1])add(m.clip?O:G,read(m.M,i),m.M)}}
console.log(`  --  old, in a move: past its limits ${pc(O,'past')}, elbow bent and up at the shoulder ${pc(O,'high')} (${O.n} looks)`);console.log(`  --  old, on guard:  past its limits ${pc(G,'past')}, elbow bent and up at the shoulder ${pc(G,'high')} (${G.n} looks)`);
console.log('bad '+bad);process.exit(bad?1:0);
