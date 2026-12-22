/* gore.js (lane 2, drawing only): lost parts, stumps, cut pieces that fly and lie, and bodies that stay on the field.
   1. Lost parts: wraps Draw.man. After the original has written the man's bone row, the rows of his lost joints collapse
      (zero linear part, translation at the cut). The man mesh is rigidly skinned per limb, so a lost segment simply vanishes.
      At the shoulder and the hip the limb is not removed but shortened to a stub (its row is squeezed along the bone), so an arm
      "off at the shoulder" reads as a stub, not a dot, and a leg off at the hip still shows below the skirt. Everything worn on a lost part goes with it (hair, beard, helmet,
      bracers, greaves, pauldrons, an arrow held in a lost right hand); stuck arrows on a lost part move to the cut piece.
   2. Stumps: small procedural meshes built at load from the men's own meshes (limb radius and ends are measured), added with
      Paint.addMesh in the 28-byte layout: ragged red flesh swelling out of the sleeve into a wet dome (29), a splintered pale
      bone sticking out (17) with a dark red marrow dot; the neck shows the spine (17) and a dark windpipe (20).
      One mesh per build, joint and side (near and far): x_gb<st>_<j> on the body, x_gp<st>_<j> on the piece.
   3. Cut pieces: on hooks.sever the man's row is snapshotted; the piece keeps only the joints just lost, every other joint
      collapses to the cut. A small rigid body (contact spheres on the ground, impulses, friction, rolling, sleep) throws it
      along the blow with spin and lift; when it rests its row is cached. Drawn with the man's own meshes through extra bone
      rows: wraps Marks.draw, adds rows first (they matter more than dropped gear), then calls the original. Up to K.pieces.
   4. Bodies stay: a dead man's m.stay is set very high, so fight.js no longer sinks him; past K.cap (K.capDuel in the duel ring)
      the oldest sink the old way. A corpse that has settled reuses a cached bone row in Draw.man (no solve). A settled corpse
      older than K.cold seconds is "cold": F.step (wrapped) takes him out of Fight.men for the length of the step only, so the
      engine's own per-man work (move, feet, pose, solve) and the scene ticks skip him. PLUG.tick is still given every man, cold
      corpses included (Marks and blood keep their pools going). Outside the step (drawing, overlays, blood rows) he is an
      ordinary dead man in F.men.
   Reads Fight.gore every frame: below 2 nothing is hidden and no piece is drawn (they come back at 2). Bodies stay at every level.
   API (self.Gore): K (tuning), pieces (each {m, j, p (centre), rest, row}), bodies, extra ([row, man] of every extra row drawn
   this frame: a piece uses its man's bind space, so his blood rows fit it), stump(m,j) and pieceEnd(piece) -> {p,d} world point
   and outward direction of a raw end (for spurts and drips), stats().
   Not loaded in the sims (no Paint): returns an inert object. Own random numbers. */
const Gore=(()=>{
const F=Fight,H=F.hooks,PAGE=typeof Paint!=='undefined'&&typeof Draw!=='undefined'&&typeof Body!=='undefined';
const K={cap:300,capDuel:8,pieces:120,cold:4,settle:.6,shoulder:.46,hip:.62,on:1,all:1,lod:150,scan:60};
const pieces=[],bodies=[],extra=[];let prof=false,stT=0,stN=0,drT=0,drN=0,nCold=0;
const api={K,pieces,bodies,extra,stump:()=>null,stats(){const r={pieces:pieces.length,bodies:bodies.length,cold:nCold,stepMs:stN?stT/stN:0,drawMs:drN?drT/drN:0};stT=stN=drT=drN=0;return r},get prof(){return prof},set prof(v){prof=!!v;stT=stN=drT=drN=0}};
if(!PAGE)return api;
let sd=0x2f6b1d35;const rnd=()=>{sd^=sd<<13;sd^=sd>>>17;sd^=sd<<5;return(sd>>>0)/4294967296},rr=(a,b)=>a+(b-a)*rnd();
const gore=()=>F.gore==null?2:F.gore,clock=()=>performance.now();
/* settled corpses and cut pieces use the far meshes unless the camera is close (css px per metre below K.lod) */
const lodNear=near=>{if(!near)return false;const V=F.view;return!V||!V.ppm||V.ppm/(V.dpr||1)>=K.lod};
/* ---------------- the skeleton ---------------- */
const PAR=[-1,0,1,1,3,1,5,0,7,8,0,10,11,4,6,1],CUTS=[2,3,4,5,6,7,8,10,11],NEXT={2:2,3:4,4:13,5:6,6:14,7:8,8:9,10:11,11:12};
/* the joints only the drawing has (body.js extra()): each with the joints it lies between */
const RW=Body.RW,BTW=[[16,1,1],[17,1,1],[18,1,1],[19,4,4],[20,6,6],[21,4,4],[22,6,6],[23,4,4],[24,6,6],[25,3,4],[26,5,6],[27,3,3],[28,5,5],[29,3,3],[30,5,5],[31,7,8],[32,10,11]];
const KIDS={2:[2],3:[3,4,13],4:[4,13],5:[5,6,14],6:[6,14],7:[7,8,9],8:[8,9],10:[10,11,12],11:[11,12]},KB={};for(const j in KIDS)KB[j]=KIDS[j].reduce((a,b)=>a|1<<b,0);
const COMP=j=>j===3||j===5?K.shoulder:j===7||j===10?K.hip:0;/* share of the upper arm (thigh) left on the body after a cut at the shoulder (hip): a stub, not a dot */
const rootOf=(b,L)=>{while(PAR[b]>=0&&(L>>PAR[b]&1))b=PAR[b];return b};
/* ---------------- measures of the men's meshes (bind space), filled at load ---------------- */
const SEG=[0,1,2].map(()=>({})),NECK=[{top:1.7,r:.064},{top:1.7,r:.064},{top:1.7,r:.064}];/* SEG[st][j]={hmin,hmax,r0 (radius near the start),r1 (near the end),len} */
const MASK={};/* mesh base name -> bones it uses */
const b64d=s=>{const b=atob(s),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a};
const b64e=a=>{let s='';for(let i=0;i<a.length;i+=0x8000)s+=String.fromCharCode.apply(null,a.subarray(i,i+0x8000));return btoa(s)};
const pct=(a,q)=>{if(!a.length)return 0;a.sort((x,y)=>x-y);return a[Math.min(a.length-1,a.length*q|0)]};
function learnMan(st,j){const v=b64d(j.v),dv=new DataView(v.buffer),n=j.n,s=j.s/32767,B=Body.BI[st];
  for(const c of CUTS){const o=c*12,ax=B[o+6],ay=B[o+7],az=B[o+8],cx=B[o+9],cy=B[o+10],cz=B[o+11],H_=[],R_=[],lim=c===2?.3:.13;
    for(let i=0;i<n;i++){const q=i*28;let w=0;for(let k=0;k<4;k++)if(v[q+20+k]===c)w+=v[q+24+k];if(w<128)continue;
      const x=dv.getInt16(q,true)*s-cx,y=dv.getInt16(q+2,true)*s-cy,z=dv.getInt16(q+4,true)*s-cz,h=x*ax+y*ay+z*az,r=Math.sqrt(Math.max(0,x*x+y*y+z*z-h*h));if(r<lim){H_.push(h);R_.push(r)}}
    if(H_.length<8)continue;let h0=1e9,h1=-1e9;for(const h of H_){if(h<h0)h0=h;if(h>h1)h1=h}
    const near=(a,b)=>{const o=[];for(let i=0;i<H_.length;i++)if(H_[i]>=a&&H_[i]<=b)o.push(R_[i]);return o};
    const nx=NEXT[c],len=c===2?.3:Math.hypot(B[nx*12+9]-cx,B[nx*12+10]-cy,B[nx*12+11]-cz);
    if(c===2){/* the torso carries a skin neck inside the head: find its top */let zt=0,rs=[];for(let i=0;i<n;i++){const q=i*28;let w1=0;for(let k=0;k<4;k++)if(v[q+20+k]===1)w1+=v[q+24+k];if(w1<128)continue;const x=dv.getInt16(q,true)*s,y=dv.getInt16(q+2,true)*s-.012,z=dv.getInt16(q+4,true)*s,r=Math.hypot(x,y);if(r<.075&&z>1.5){if(z>zt)zt=z;if(z>1.6&&z<1.66)rs.push(r)}}NECK[st]={top:zt||1.7,r:pct(rs,.8)||.064}}
    SEG[st][c]={hmin:h0,hmax:h1,r0:pct(near(h0,h0+.07),.8)||.06,r1:pct(near(h1-.09,h1-.01),.8)||.06,rn:pct(near(h0,h0+.04),.5)||.06,len}}}
function learnMask(name,j){const v=b64d(j.v),n=j.n;let m=0;for(let i=0;i<n;i++){const q=i*28;for(let k=0;k<4;k++)if(v[q+24+k]>0)m|=1<<v[q+20+k]}MASK[name]=m}
/* ---------------- stump meshes ---------------- */
function geo(){return{p:[],n:[],mat:[],ao:[],bn:[],idx:[]}}
/* one stump: o bind point of the cut, a outward unit axis, R radius, q axial stretch (undone by a squeezed row), kind 'limb'|'neck'.
   Built in a local frame (x,y across, h along a); normals come from the faces, turned to point away from a point inside (0,0,-.6R). */
function stump(G,bone,o,a,R,q,kind,seg,fr){const ref=Math.abs(a[2])<.9?[0,0,1]:[0,1,0];let u=[a[1]*ref[2]-a[2]*ref[1],a[2]*ref[0]-a[0]*ref[2],a[0]*ref[1]-a[1]*ref[0]];const ul=Math.hypot(...u);u=u.map(x=>x/ul);const w=[a[1]*u[2]-a[2]*u[1],a[2]*u[0]-a[0]*u[2],a[0]*u[1]-a[1]*u[0]];
  if(fr){/* neck: w forward (+y), so the spine sits behind and the windpipe in front */const f=[0,1,0],d=f[0]*a[0]+f[1]*a[1]+f[2]*a[2];let ww=[f[0]-a[0]*d,f[1]-a[1]*d,f[2]-a[2]*d];const l=Math.hypot(...ww);if(l>.3){ww=ww.map(x=>x/l);w[0]=ww[0];w[1]=ww[1];w[2]=ww[2];u=[w[1]*a[2]-w[2]*a[1],w[2]*a[0]-w[0]*a[2],w[0]*a[1]-w[1]*a[0]]}}
  const neck=kind!=='limb';
  /* a part: local vertices [x,y,h], triangles; normals accumulated, oriented away from c, then written in bind space */
  const part=(L,tri,mat,ao,c)=>{const N=L.map(()=>[0,0,0]);for(let t=0;t<tri.length;t+=3){const A=L[tri[t]],B=L[tri[t+1]],C=L[tri[t+2]],e1=[B[0]-A[0],B[1]-A[1],B[2]-A[2]],e2=[C[0]-A[0],C[1]-A[1],C[2]-A[2]],n=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]];for(const k of[tri[t],tri[t+1],tri[t+2]]){const v=L[k],d=(v[0]-c[0])*n[0]+(v[1]-c[1])*n[1]+(v[2]-c[2])*n[2],sg=d<0?-1:1;for(let i=0;i<3;i++)N[k][i]+=n[i]*sg}}
    const base=G.p.length/3;L.forEach((v,k)=>{const n=N[k],x=n[0],y=n[1],h=n[2]*q,P=[o[0]+u[0]*v[0]+w[0]*v[1]+a[0]*v[2]*q,o[1]+u[1]*v[0]+w[1]*v[1]+a[1]*v[2]*q,o[2]+u[2]*v[0]+w[2]*v[1]+a[2]*v[2]*q],D=[u[0]*x+w[0]*y+a[0]*h,u[1]*x+w[1]*y+a[1]*h,u[2]*x+w[2]*y+a[2]*h],l=Math.hypot(...D)||1;
      G.p.push(...P);G.n.push(D[0]/l,D[1]/l,D[2]/l);G.mat.push(typeof mat==='function'?mat(k):mat);G.ao.push(typeof ao==='function'?ao(k):ao);G.bn.push(bone)});for(const t of tri)G.idx.push(base+t)};
  /* rings -> vertices and quads; ring = [r, h, jitter r, jitter h, cx, cy] */
  const rings=(R_,sg,cap)=>{const L=[],tri=[];R_.forEach(([r,h,jr=0,jh=0,cx=0,cy=0],ri)=>{for(let i=0;i<sg;i++){const an=(i+(ri&1)*.5)/sg*6.2832,rj=r*(1+rr(-jr,jr)),hj=h+rr(-jh,jh);L.push([cx+Math.cos(an)*rj,cy+Math.sin(an)*rj,hj])}});
    for(let r=0;r<R_.length-1;r++)for(let i=0;i<sg;i++){const a0=r*sg+i,a1=r*sg+(i+1)%sg,b0=a0+sg,b1=(r+1)*sg+(i+1)%sg;tri.push(a0,b0,a1,a1,b0,b1)}
    if(cap){const l=R_[R_.length-1],c=L.length;L.push([l[4]||0,l[5]||0,cap]);const s0=(R_.length-1)*sg;for(let i=0;i<sg;i++)tri.push(s0+i,s0+(i+1)%sg,c)}return[L,tri]};
  /* flesh: swells out of the sleeve, then a wet dome */
  {const f=neck?.8:1,[L,t]=rings([[R*.98,-.34*R],[R*1.15,-.15*R,.06,.04*R],[R*1.10,.05*R*f,.07,.05*R],[R*.86,.22*R*f,.08,.04*R],[R*.55,.34*R*f,.08,.03*R],[R*.24,.40*R*f,.1,.02*R]],seg,.42*R*f);
    part(L,t,29,k=>k<seg?200:k<seg*2?225:255,[0,0,-.6*R])}
  /* bone: sticks out, splintered; the neck shows the spine behind */
  {const rb=Math.max(.011,R*(neck?.24:.31)),by=neck?-R*.36:0,sg=Math.max(5,seg>>1),top=neck?.52*R:.86*R,L=[],tri=[];
    for(let i=0;i<sg;i++){const an=i/sg*6.2832;L.push([Math.cos(an)*rb,by+Math.sin(an)*rb,.10*R])}
    for(let i=0;i<sg;i++){const an=i/sg*6.2832,hh=top-(i&1?rr(.10,.22)*R:0);L.push([Math.cos(an)*rb*.94,by+Math.sin(an)*rb*.94,hh])}
    for(let i=0;i<sg;i++){const j=(i+1)%sg;tri.push(i,sg+i,j,j,sg+i,sg+j)}const c=L.length;L.push([0,by,top-.08*R]);for(let i=0;i<sg;i++)tri.push(sg+i,sg+(i+1)%sg,c);
    part(L,tri,17,k=>k<sg?200:255,[0,by,-.6*R]);
    if(!neck){const mr=rb*.5,[M2,t2]=rings([[mr,top-.075*R]],5,top-.07*R);part(M2,t2,29,150,[0,0,-.6*R])}}
  if(neck){/* windpipe: a dark ring in front */const[L,t]=rings([[R*.20,.25*R*.55+.01*R,0,0,0,R*.40]],6,.25*R*.55+.012*R);part(L,t,20,140,[0,R*.4,-.6*R])}}
function pack(G,s=2.5){const n=G.p.length/3,v=new Uint8Array(n*28),dv=new DataView(v.buffer),cl=x=>x<-1?-1:x>1?1:x;
  for(let i=0;i<n;i++){const o=i*28;for(let k=0;k<3;k++)dv.setInt16(o+k*2,Math.round(cl(G.p[i*3+k]/s)*32767),true);v[o+6]=G.mat[i];v[o+7]=G.ao[i];for(let k=0;k<3;k++)dv.setInt8(o+8+k,Math.round(cl(G.n[i*3+k])*127));v[o+20]=G.bn[i];v[o+24]=255}
  return{n,t:G.idx.length,w:2,s,v:b64e(v),i:b64e(new Uint8Array(new Uint16Array(G.idx).buffer))}}
const SPEC=[{},{},{}];/* SPEC[st][j]={b:{bone,o,a,R,q,kind},p:{...}} body side and piece side */
function specs(st){const B=Body.BI[st],S=SEG[st],ax=j=>[B[j*12+6],B[j*12+7],B[j*12+8]],org=j=>[B[j*12+9],B[j*12+10],B[j*12+11]],at=(j,h)=>{const a=ax(j),c=org(j);return[c[0]+a[0]*h,c[1]+a[1]*h,c[2]+a[2]*h]},neg=a=>a.map(x=>-x);
  for(const j of CUTS){const s=S[j]||{hmin:0,hmax:.3,r0:.06,r1:.06,rn:.07,len:.3},p=PAR[j],sp={};
    if(j===2){const nk=NECK[st],R=nk.r*1.04,c2=org(2);sp.b={bone:1,o:[c2[0],c2[1],nk.top-.024],a:[0,0,1],R,q:1,kind:'neck',fr:1};sp.p={bone:2,o:at(2,s.hmin+.004),a:[0,0,-1],R:Math.max(.055,Math.min(.075,s.rn*.8)),q:1,kind:'neck',fr:1}}
    else if(COMP(j)){const c=COMP(j);sp.b={bone:j,o:at(j,s.hmax-.25*s.r1),a:ax(j),R:s.r1*1.06,q:1/c,kind:'limb'};sp.p={bone:j,o:at(j,s.hmin+.25*s.r0),a:neg(ax(j)),R:s.r0*1.05,q:1/(1-c),kind:'limb'}}
    else{const ps=S[p];if(p===0)sp.b={bone:0,o:at(j,s.hmin+.02),a:ax(j),R:s.r0*1.05,q:1,kind:'limb'};else{const pr=ps||s;sp.b={bone:p,o:at(p,pr.hmax-.30*pr.r1),a:ax(p),R:pr.r1*1.06,q:1,kind:'limb'}}
      sp.p={bone:j,o:at(j,s.hmin+.28*s.r0),a:neg(ax(j)),R:s.r0*1.05,q:1,kind:'limb'}}
    SPEC[st][j]=sp}}
function buildStumps(st,add){learnMan(st,MAN[st]);specs(st);
  for(const j of CUTS)for(const side of['b','p'])for(const lod of['near','far']){const s=SPEC[st][j][side];sd=(st*977+j*131+(side==='b'?7:3))|1;const G=geo();stump(G,s.bone,s.o,s.a,s.R,s.q,s.kind,lod==='near'?12:7,s.fr);add(`x_g${side}${st}_${j}_${lod}`,pack(G))}
  sd=0x2f6b1d35^(Date.now()&0xffff)|1}
const MAN=[null,null,null];
{const oAdd=Paint.addMesh;Paint.addMesh=(n,j,turn)=>{const r=oAdd(n,j,turn);
  try{const base=n.replace(/_(near|far)$/,'');if(j&&j.v&&/_near$/.test(n)&&/^(man\d|[hbmx]_)/.test(base)&&!n.startsWith('x_g'))learnMask(base,j);
    const mm=/^man(\d)_near$/.exec(n);if(mm&&j&&j.v){MAN[+mm[1]]=j;buildStumps(+mm[1],(nm,g)=>oAdd(nm,g,null))}}catch(e){console.warn('gore: mesh',n,e)}return r}}
/* ---------------- hiding lost parts in a row ---------------- */
function cutPoint(m,r,out){/* world point a lost root collapses to (stub end for a squeezed shoulder) */const M=m.M,o=r*12,c=COMP(r);let h=0;if(c){const s=SEG[m.st][r];h=c*(s?s.hmax:.3)}
  out[0]=M[o+9]+M[o+6]*h;out[1]=M[o+10]+M[o+7]*h;out[2]=M[o+11]+M[o+8]*h;return out}
function squeeze(R,o,st,b,s,pivotH){/* squeeze row b (at offset o) along its bind axis by s, about the bind point at height pivotH */const B=Body.BI[st],q=b*12,a0=B[q+6],a1=B[q+7],a2=B[q+8],ac=a0*B[q+9]+a1*B[q+10]+a2*B[q+11]+pivotH;
  for(let k=0;k<3;k++){const r=o+k*4,La=R[r]*a0+R[r+1]*a1+R[r+2]*a2;R[r]+=(s-1)*La*a0;R[r+1]+=(s-1)*La*a1;R[r+2]+=(s-1)*La*a2;R[r+3]+=(1-s)*La*ac}}
/* they stay with whichever neighbour is left, are squeezed with a stub, and vanish with what is gone. has(b): joint b is there; cut(b): where it went; sq: [joint, share, pivot] of the stub */
function between(R,base,st,has,cut,sq){for(const[h,a,b]of BTW){const o=base+h*12,A=has(a),B=has(b);if(A&&B){if(sq&&sq[0]===a&&a===b)squeeze(R,o,st,a,sq[1],sq[2]);continue}
    if(A||B){const f=base+(A?a:b)*12;for(let i=0;i<12;i++)R[o+i]=R[f+i];continue}const p=cut(b);for(let k=0;k<3;k++){R[o+k*4]=R[o+k*4+1]=R[o+k*4+2]=0;R[o+k*4+3]=p[k]}}}
function hide(m,R,base,L){const cp=[];for(let b=0;b<16;b++){if(!(L>>b&1))continue;const r=rootOf(b,L),o=base+b*12;
    if(r===b&&COMP(b)){squeeze(R,o,m.st,b,COMP(b),0);continue}
    const p=cp[r]||(cp[r]=cutPoint(m,r,[0,0,0]));for(let k=0;k<3;k++){R[o+k*4]=R[o+k*4+1]=R[o+k*4+2]=0;R[o+k*4+3]=p[k]}}
  /* a stub at the shoulder or the hip is still there, down to its end */
  const at=b=>{const r=rootOf(b,L);return cp[r]||(cp[r]=cutPoint(m,r,[0,0,0]))},stub=b=>rootOf(b,L)===b&&COMP(b)>0;
  between(R,base,m.st,b=>!(L>>b&1),b=>at(b),null);for(const b of[3,5])if(L>>b&1&&stub(b))for(const h of b===3?[27,29]:[28,30]){const o=base+h*12,f=base+b*12;for(let i=0;i<12;i++)R[o+i]=R[f+i]}}
const code=m=>{const L=m.look||{};return(L.pat||0)+8*(L.shd||0)+(L.war?64:0)};
function stumpsOf(m,row,L,q){for(const j of CUTS)if(L>>j&1&&!(L>>PAR[j]&1))Paint.put(`x_gb${m.st}_${j}${q}`,row,m.seed,code(m),m.scars,m.t,m.hue,m.grey,m.dents)}
api.pieceEnd=P=>{/* world point and outward direction of a cut piece's raw end (for drips and spurts) */const Q=P.Q,g=P.g0,c=P.cp,o=P.j*12,S=P.MS,x=c[0]-g[0],y=c[1]-g[1],z=c[2]-g[2],l=Math.hypot(S[o+6],S[o+7],S[o+8])||1,ax=-S[o+6]/l,ay=-S[o+7]/l,az=-S[o+8]/l;
  return{p:[Q[0]*x+Q[1]*y+Q[2]*z+P.p[0],Q[3]*x+Q[4]*y+Q[5]*z+P.p[1],Q[6]*x+Q[7]*y+Q[8]*z+P.p[2]],d:[Q[0]*ax+Q[1]*ay+Q[2]*az,Q[3]*ax+Q[4]*ay+Q[5]*az,Q[6]*ax+Q[7]*ay+Q[8]*az]}};
api.stump=(m,j)=>{if(!m||!m.M)return null;const c=COMP(j),p=cutPoint(m,j,[0,0,0]),b=c||j===2?j:j===7||j===10?j:PAR[j],o=b*12,M=m.M,l=Math.hypot(M[o+6],M[o+7],M[o+8])||1;let d=[M[o+6]/l,M[o+7]/l,M[o+8]/l];if(j===2){const t=1*12;const l2=Math.hypot(M[t+6],M[t+7],M[t+8])||1;d=[M[t+6]/l2,M[t+7]/l2,M[t+8]/l2]}return{p,d}};
/* ---------------- Draw.man: hide, stumps, cached rows for settled corpses ---------------- */
const SIG=[0,2,9,12,13,14];
function sig(m,out){const M=m.M;let i=0;for(const b of SIG){const o=b*12+9;out[i++]=M[o];out[i++]=M[o+1];out[i++]=M[o+2]}return out}
function sigDiff(m,a){const M=m.M;let i=0,d=0;for(const b of SIG){const o=b*12+9;for(let k=0;k<3;k++){const e=Math.abs(M[o+k]-a[i++]);if(e>d)d=e}}return d}
const G0=()=>({dt:0,fz:0,row:null,lost:-1,sg:new Float32Array(18),still:0,tl:-1,key:[0,0,0,0,0],sink:0,seen:0,cold:0});
let CM=null,CR=null,SOLVE=null;const copySolve=(m,row,out)=>{if(m===CM&&out&&row>=0){out.set(CR,row*RW);return}return SOLVE(m,row,out)};
{const oMan=Draw.man;Draw.man=(m,i,near)=>{const t0=prof?clock():0,L=gore()>=2&&K.on?(m.lost||0):0,q=near?'_near':'_far',R=Paint.bones;let r;
  const g=m.dead?(m._g||(m._g=G0())):null;
  if(g&&g.fz&&g.lost===L){/* settled corpse: no solve, lighter meshes */const nr=lodNear(near);CM=m;CR=g.row;SOLVE=Body.solve;Body.solve=copySolve;try{r=oMan(m,i,nr)}finally{Body.solve=SOLVE;CM=null;CR=null}if(L)stumpsOf(m,i,L,nr?'_near':'_far');if(prof){drT+=clock()-t0;drN++}return r}
  let sh;if(L&(1<<5|1<<6)&&m.shaft){sh=m.shaft;m.shaft=null}
  try{r=oMan(m,i,near)}finally{if(sh)m.shaft=sh}
  if(L){hide(m,R,i*RW,L);stumpsOf(m,i,L,q)}
  if(g&&g.fz&&i>=0){/* the gore level changed: the cache follows */g.row.set(R.subarray(i*RW,i*RW+RW));g.lost=L}
  if(prof){drT+=clock()-t0;drN++}return r}}
const ROW=new Float32Array(RW);
function settle(m,g,T){/* in the step, from the frames fight.js solved: a corpse that has stopped moving gets a cached row */const d=g.tl<0?1:sigDiff(m,g.sg);
  if(g.fz){if(d>2e-3){g.fz=0;g.still=0}}
  else if(d<2e-4){g.still+=Math.max(0,T-g.tl);if(g.still>K.settle&&T-m.t0>1.2&&!g.sink){const L=gore()>=2&&K.on?(m.lost||0):0;Body.solve(m,0,ROW);if(L)hide(m,ROW,0,L);(g.row||(g.row=new Float32Array(RW))).set(ROW);g.fz=1;g.lost=L;g.key=[m.x,m.y,m.z||0,m.h,m.fall]}}
  else g.still=0;
  if(!g.fz)sig(m,g.sg);g.tl=T}
/* ---------------- cut pieces ---------------- */
const LAUNCH={2:[1.8,3.4,1.7,2.8,8,15],3:[1.3,2.5,1.1,2.0,6,11],4:[1.7,3.0,1.3,2.4,8,14],7:[.4,1.0,.3,.8,2,5],8:[.7,1.5,.5,1.1,3,7]};LAUNCH[5]=LAUNCH[3];LAUNCH[6]=LAUNCH[4];LAUNCH[10]=LAUNCH[7];LAUNCH[11]=LAUNCH[8];
const TMP=new Float32Array(RW);
function contacts(m,j,kept){/* world contact spheres of the cut part: [x,y,z,r]... */const W=(b,x,y,z)=>Body.world(m,b,x,y,z),c=[],add=(p,r)=>c.push(p[0],p[1],p[2],r),k=m.k||1,L=m.look||{};
  const has=b=>kept>>b&1,cut=cutPoint(m,j,[0,0,0]);
  if(j===2){const hr=(L.helm&&L.helm!=='none'?.135:.115)*k;add(W(2,0,.02,.13),hr);add(W(2,0,.01,0),.055*k);add(W(2,0,.08,.06),.06*k);return c}
  add(cut,.055*k);
  if(j===3||j===5){if(has(j+1))add(W(j+1,0,0,0),.05*k);if(has(j===3?13:14))add(W(j===3?13:14,0,0,0),.045*k)}
  if(j===4||j===6){const h=j===4?13:14;add(W(j,0,0,.14),.05*k);if(has(h))add(W(h,0,0,0),.045*k)}
  if(j===7||j===10||j===8||j===11){const kn=j===7||j===10?j+1:j,an=kn+1;if(kn!==j&&has(kn))add(W(kn,0,0,0),.065*k);if(has(an)){add(W(an,0,0,0),.05*k);add(W(an,0,.15,-.085),.035*k);add(W(an,0,-.05,-.085),.035*k)}}
  return c}
function newPiece(m,j,bits,dir){if(!SEG[m.st][j]&&j!==2)return null;
  Body.solve(m,0,TMP);/* the row as it is now; also refreshes m.M */
  const S=new Float32Array(TMP),prev=(m.lost||0)&~bits,cp=cutPoint(m,j,[0,0,0]),c=COMP(j);
  /* every joint not kept collapses: below an earlier cut, to that cut; elsewhere, to this cut */
  for(let b=0;b<16;b++){if(bits>>b&1)continue;const o=b*12;let p=cp;if(prev>>b&1){const r=rootOf(b,prev);if(bits>>PAR[r]&1)p=cutPoint(m,r,[0,0,0])}for(let k=0;k<3;k++){S[o+k*4]=S[o+k*4+1]=S[o+k*4+2]=0;S[o+k*4+3]=p[k]}}
  if(c){const s=SEG[m.st][j];squeeze(S,j*12,m.st,j,1-c,s?s.len:.3)}
  {const s=SEG[m.st][j];between(S,0,m.st,b=>bits>>b&1,()=>cp,c?[j,1-c,s?s.len:.3]:null)}
  const C=contacts(m,j,bits),n=C.length/4,g0=[0,0,0];for(let i=0;i<n;i++)for(let k=0;k<3;k++)g0[k]+=C[i*4+k]/n;
  const Lp=new Float32Array(n*4);let I=0;for(let i=0;i<n;i++){for(let k=0;k<3;k++)Lp[i*4+k]=C[i*4+k]-g0[k];Lp[i*4+3]=C[i*4+3];I+=Lp[i*4]**2+Lp[i*4+1]**2+Lp[i*4+2]**2}I=Math.max(.006,I/n+.004);
  const lv=LAUNCH[j],down=m.dead||(m.clip&&m.clip.down)||m.maim?.6:1,sp=Math.max(j===2?.9:.4,rr(lv[0],lv[1])*down),d=dir+rr(-.35,.35),up=rr(lv[2],lv[3])*(m.dead?.6:1);
  const v=[Math.cos(d)*sp+(m.vx||0)*.6,Math.sin(d)*sp+(m.vy||0)*.6,up],wm=rr(lv[4],lv[5])*down,sg=rnd()<.5?-1:1,w=[-Math.sin(d)*wm*sg+rr(-2,2),Math.cos(d)*wm*sg+rr(-2,2),rr(-3,3)*(j===2?1.6:.6)];
  const L=m.look||{},nm=[];/* meshes: the body, the head's hair, beard and helmet, gear worn only on limbs */
  if(bits&4){for(const h of[L.hair,L.beard,L.helm])if(h&&h!=='none')nm.push(h)}
  if(L.extra)for(const x of L.extra){const mk=MASK[x];if(mk!=null&&(mk&bits)&&!(mk&3))nm.push(x)}
  const gear=[];if(bits>>14&1&&m.w&&!m.dropW&&m.w!=='w_xbow')gear.push(m.w);if(bits>>13&1&&m.sh&&!m.dropS&&m.sh!=='w_bow')gear.push(m.sh);
  const stp=[`x_gp${m.st}_${j}`];for(const r of CUTS)if(prev>>r&1&&!(prev>>PAR[r]&1)&&bits>>PAR[r]&1)stp.push(`x_gb${m.st}_${r}`);
  const P={m,j,st:m.st,bits,S,MS:new Float32Array(m.M),g0,p:g0.slice(),v,Q:new Float32Array([1,0,0,0,1,0,0,0,1]),w,Lp,n,I,rest:0,still:0,age:0,row:-1,R2:null,nm,gear,stp,
    a:[m.seed,code(m),j===2?m.scars:0,m.t,m.hue,m.grey,m.dents],px:null,x:g0[0],y:g0[1],cp:cp.slice()};
  /* stuck arrows on the lost part go with it */
  const st=F.stuck;for(const s of st)if(s.m===m&&bits>>s.b&1){if(!P.px)P.px={M:new Float32Array(m.M),row:-1,k:m.k||1,dead:true,x:g0[0],y:g0[1],t:m.t,piece:1};s.m=P.px}
  return P}
function stepPiece(P,dt){if(P.rest)return;P.age+=dt;if(P.Qb){flop(P,dt);return}const n=P.n,L=P.Lp,Q=P.Q,p=P.p,v=P.v,w=P.w,I=P.I,steps=Math.max(1,Math.ceil(dt/(1/120))),h=dt/steps;
  for(let s=0;s<steps;s++){v[2]-=9.8*h;p[0]+=v[0]*h;p[1]+=v[1]*h;p[2]+=v[2]*h;
    /* rotate: Q += h*[w]x Q, then orthonormalise */
    const wx=w[0]*h,wy=w[1]*h,wz=w[2]*h;for(let c=0;c<3;c++){const a=Q[c],b=Q[3+c],e=Q[6+c];Q[c]=a+(wy*e-wz*b);Q[3+c]=b+(wz*a-wx*e);Q[6+c]=e+(wx*b-wy*a)}ortho(Q);
    let pen=0,touch=0,thud=0;
    for(let i=0;i<n;i++){const lx=L[i*4],ly=L[i*4+1],lz=L[i*4+2],r=L[i*4+3],rx=Q[0]*lx+Q[1]*ly+Q[2]*lz,ry=Q[3]*lx+Q[4]*ly+Q[5]*lz,rz=Q[6]*lx+Q[7]*ly+Q[8]*lz-r,z=p[2]+rz;if(z>=0)continue;touch=1;if(-z>pen)pen=-z;
      /* contact at r=(rx,ry,rz): normal impulse with a little bounce, then friction */
      const vx=v[0]+w[1]*rz-w[2]*ry,vy=v[1]+w[2]*rx-w[0]*rz,vz=v[2]+w[0]*ry-w[1]*rx;if(vz>=0)continue;
      const kn=1+(rx*rx+ry*ry)/I,e=vz<-1.5?.18:0,jn=-(1+e)*vz/kn;v[2]+=jn;w[0]+=ry*jn/I;w[1]-=rx*jn/I;if(vz<-1){/* a thud: flesh soaks up the spin */thud=1}
      const tx=vx,ty=vy,tl=Math.hypot(tx,ty);if(tl>1e-5){const kt=1+(rz*rz+(rx*ty/tl-ry*tx/tl)**2)/I,jt=Math.min(.8*jn,tl/kt),fx=-tx/tl*jt,fy=-ty/tl*jt;v[0]+=fx;v[1]+=fy;w[0]+=(-rz*fy)/I;w[1]+=(rz*fx)/I;w[2]+=(rx*fy-ry*fx)/I}}
    if(pen>0)p[2]+=pen;if(thud){w[0]*=.5;w[1]*=.5;w[2]*=.6;v[0]*=.7;v[1]*=.7}
    if(touch){/* flesh does not roll far: strong rolling drag, a little sliding drag */const e=Math.exp(-h*6.5);w[0]*=e;w[1]*=e;w[2]*=Math.exp(-h*8);const f=Math.exp(-h*3.5);v[0]*=f;v[1]*=f}
    P.touch=touch}
  const sp=Math.hypot(v[0],v[1],v[2]),sw=Math.hypot(w[0],w[1],w[2]);if(P.touch&&sp<.08&&sw<.6)P.still+=dt;else P.still=0;
  if(P.still>.35||P.age>8||p[2]<-1){if(P.j===2&&!P.Qb&&p[2]>-1)flopStart(P);else{P.rest=1;rest(P)}}
  P.x=p[0];P.y=p[1];if(P.px)proxy(P)}
/* a head that stops face down or upright rolls onto its side: face and the cut neck show from the camera */
const mv=(Q,x)=>[Q[0]*x[0]+Q[1]*x[1]+Q[2]*x[2],Q[3]*x[0]+Q[4]*x[1]+Q[5]*x[2],Q[6]*x[0]+Q[7]*x[1]+Q[8]*x[2]],mm=(A,B)=>{const C=new Float32Array(9);for(let i=0;i<3;i++)for(let j=0;j<3;j++)C[i*3+j]=A[i*3]*B[j]+A[i*3+1]*B[3+j]+A[i*3+2]*B[6+j];return C};
function rot(ax,an){const[x,y,z]=ax,c=Math.cos(an),s=Math.sin(an),t=1-c;return new Float32Array([t*x*x+c,t*x*y-s*z,t*x*z+s*y,t*x*y+s*z,t*y*y+c,t*y*z-s*x,t*x*z-s*y,t*y*z+s*x,t*z*z+c])}
function flopStart(P){const S=P.MS,o=2*12,nz=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)},up0=nz([S[o+6],S[o+7],S[o+8]]),fw0=nz([S[o+3],S[o+4],S[o+5]]);
  let up=mv(P.Q,up0);const t=rr(-.12,.30),e=Math.asin(Math.max(-1,Math.min(1,up[2])));let ax=[up[1],-up[0],0];/* up x Z */const al=Math.hypot(ax[0],ax[1]);ax=al>1e-3?[ax[0]/al,ax[1]/al,0]:[1,0,0];
  let Q1=mm(rot(ax,-(t-e)),P.Q);up=mv(Q1,up0);if(up[2]<Math.sin(t)-.05){Q1=mm(rot(ax,2*(t-e)),P.Q);up=mv(Q1,up0)}
  /* roll about the neck axis so the face looks sideways and a little up */let best=null,bs=-9;for(let i=0;i<12;i++){const R=mm(rot(nz(up),i/12*6.2832),Q1),f=mv(R,fw0),sc=-Math.abs(f[2]-.35);if(sc>bs){bs=sc;best=R}}
  P.Qa=new Float32Array(P.Q);P.Qb=best;P.fl=0;P.v.fill(0);P.w.fill(0)}
function flop(P,dt){P.fl=Math.min(1,P.fl+dt/.32);const u=P.fl*P.fl*(3-2*P.fl),Q=P.Q;for(let i=0;i<9;i++)Q[i]=P.Qa[i]+(P.Qb[i]-P.Qa[i])*u;ortho(Q);
  let lo=1e9;const L=P.Lp;for(let i=0;i<P.n;i++){const z=P.p[2]+Q[6]*L[i*4]+Q[7]*L[i*4+1]+Q[8]*L[i*4+2]-L[i*4+3];if(z<lo)lo=z}P.p[2]-=lo;P.x=P.p[0];P.y=P.p[1];
  if(P.fl>=1){P.Qb=null;P.rest=1;rest(P)}else if(P.px)proxy(P)}
function ortho(Q){/* rows of Q */let l=Math.hypot(Q[0],Q[1],Q[2]);Q[0]/=l;Q[1]/=l;Q[2]/=l;let d=Q[0]*Q[3]+Q[1]*Q[4]+Q[2]*Q[5];Q[3]-=d*Q[0];Q[4]-=d*Q[1];Q[5]-=d*Q[2];l=Math.hypot(Q[3],Q[4],Q[5]);Q[3]/=l;Q[4]/=l;Q[5]/=l;
  Q[6]=Q[1]*Q[5]-Q[2]*Q[4];Q[7]=Q[2]*Q[3]-Q[0]*Q[5];Q[8]=Q[0]*Q[4]-Q[1]*Q[3]}
function rest(P){/* lie on the ground: lowest sphere touching, no float */let lo=1e9;const L=P.Lp,Q=P.Q;for(let i=0;i<P.n;i++){const z=P.p[2]+Q[6]*L[i*4]+Q[7]*L[i*4+1]+Q[8]*L[i*4+2]-L[i*4+3];if(z<lo)lo=z}if(lo<1e8)P.p[2]-=lo-.004;
  P.v.fill(0);P.w.fill(0);P.R2=new Float32Array(RW);pieceRow(P,P.R2,0,true);if(P.px)proxy(P)}
function pieceRow(P,out,o,force){if(P.R2&&!force){out.set(P.R2,o);return}const S=P.S,Q=P.Q,g=P.g0,p=P.p;
  for(let b=0;b<Body.NB;b++){const s=b*12,d=o+s,tx=S[s+3]-g[0],ty=S[s+7]-g[1],tz=S[s+11]-g[2];
    for(let k=0;k<3;k++){const q0=Q[k*3],q1=Q[k*3+1],q2=Q[k*3+2];out[d+k*4]=q0*S[s]+q1*S[s+4]+q2*S[s+8];out[d+k*4+1]=q0*S[s+1]+q1*S[s+5]+q2*S[s+9];out[d+k*4+2]=q0*S[s+2]+q1*S[s+6]+q2*S[s+10];out[d+k*4+3]=q0*tx+q1*ty+q2*tz+p[k]}}}
function proxy(P){/* world joint frames of the piece, for arrows stuck in it (Body.world reads m.M) */const M=P.px.M,S=P.MS,Q=P.Q,g=P.g0,p=P.p;
  for(let b=0;b<16;b++){if(!(P.bits>>b&1))continue;const o=b*12;for(let a=0;a<3;a++){const x=S[o+a*3],y=S[o+a*3+1],z=S[o+a*3+2];for(let k=0;k<3;k++)M[o+a*3+k]=Q[k*3]*x+Q[k*3+1]*y+Q[k*3+2]*z}
    const x=S[o+9]-g[0],y=S[o+10]-g[1],z=S[o+11]-g[2];for(let k=0;k<3;k++)M[o+9+k]=Q[k*3]*x+Q[k*3+1]*y+Q[k*3+2]*z+p[k]}P.px.x=p[0];P.px.y=p[1]}
function dropPiece(P){if(P.px){const st=F.stuck;for(let i=st.length;i--;)if(st[i].m===P.px)st.splice(i,1)}}
/* hooks.sever: the stub (or wounds.js) has set m.lost and dropped the gear of a lost hand */
{const oS=H.sever;H.sever=(m,j,dir,a,q,C)=>{if(oS)oS(m,j,dir,a,q,C);
  try{const g=m._g||(m._g=G0()),bits=(m.lost||0)&~(g.seen||0)&(KB[j]||0);g.seen=m.lost||0;if(!bits||!K.on)return;if(g.fz){g.fz=0;g.still=0;scanN=0}
    const P=newPiece(m,j,bits,typeof dir==='number'?dir:rr(0,6.283));if(!P)return;pieces.push(P);while(pieces.length>K.pieces)dropPiece(pieces.shift())}catch(e){console.warn('gore: sever',e);F.goreErr=e}}}
/* extra rows: pieces before Marks' dropped gear */
{const oD=Marks.draw;Marks.draw=(n,near,vis)=>{extra.length=0;
  if(gore()>=2&&K.on&&pieces.length){const t0=prof?clock():0,q=lodNear(near)?'_near':'_far',R=Paint.bones,MX=Paint.MAXM;
    for(let i=pieces.length-1;i>=0&&n<MX;i--){const P=pieces[i];if(vis&&!vis(P.x,P.y,1.5)){if(P.px)P.px.row=-1;continue}
      pieceRow(P,R,n*RW);const a=P.a;Paint.put('man'+P.st+q,n,a[0],a[1],a[2],a[3],a[4],a[5],a[6]);for(const x of P.nm)Paint.put(x+q,n,a[0],a[1],a[2],a[3],a[4],a[5],a[6]);
      for(const x of P.gear)Paint.put(x+q,n,a[0],a[1],0,a[3],a[4],0,a[6]);for(const x of P.stp)Paint.put(x+q,n,a[0],a[1],a[2],a[3],a[4],a[5],a[6]);
      P.row=n;if(P.px)P.px.row=n;extra.push([n,P.m]);n++}
    if(prof){drT+=clock()-t0}}
  return oD(n,near,vis)}}
/* ---------------- bodies stay; settled old corpses sit out the step ----------------
   No loop over every man each step (property reads on men are slow: hundreds of shapes). Every K.scan steps one pass finds the new
   dead and sorts corpses into HOTD (still moving or young) and COLD (settled, old, kept at the tail of F.men). Each step the cold
   tail is cut off for the length of the step and put back after; PLUG.tick gets it back for its own call (K.all). */
let rr3=0;const COLD=[],HOTD=[];let scanN=0,lastMen=null,inStep=null;
function died(m,g){g.dt=1;g.stay0=m.stay;m.stay=1e9;bodies.push(m)}
function sinkOldest(){const cap=F.mode==='duel'?K.capDuel:K.cap;let i=0;
  while(bodies.length>cap&&i<bodies.length){const m=bodies.shift(),g=m._g;if(!m.dead||!g||g.sink)continue;g.sink=1;g.fz=0;m.stay=Math.max(0,F.T-m.t0);scanN=0}}
const moved=(m,g)=>{const k=g.key;return m.x!==k[0]||m.y!==k[1]||(m.z||0)!==k[2]||m.h!==k[3]||m.fall!==k[4]};
function scan(men,T){HOTD.length=0;COLD.length=0;let j=0;
  for(let i=0;i<men.length;i++){const m=men[i];if(m.dead){const g=m._g||(m._g=G0());if(!g.dt)died(m,g);
      if(g.fz&&!g.sink&&T-m.t0>K.cold&&!(m._cl&&m._cl.on)){/* (a corpse whose cloak cloth.js still simulates stays in, so the cloak does not snap) */
        if(moved(m,g)){g.fz=0;g.still=0}else{g.cold=1;COLD.push(m);continue}}
      g.cold=0;if(!g.sink)HOTD.push(m)}
    men[j++]=m}
  men.length=j;for(let i=0;i<COLD.length;i++)men.push(COLD[i])}
const tailOK=men=>{const c=COLD.length,n=men.length-c;if(n<0)return false;for(let i=0;i<c;i++)if(men[n+i]!==COLD[i])return false;return true};
{const oT=F.PLUG.tick;F.PLUG.tick=(dt,men,T)=>{if(!K.all||!COLD.length||men!==inStep)return oT?oT(dt,men,T):undefined;
  const n=men.length,c=COLD.length;for(let i=0;i<c;i++)men.push(COLD[i]);
  try{return oT?oT(dt,men,T):undefined}finally{let ok=men.length>=n+c;for(let i=0;ok&&i<c;i++)if(men[n+i]!==COLD[i])ok=false;
    if(ok)men.splice(n,c);else for(let i=men.length;i--;){const g=men[i]._g;if(g&&g.cold)men.splice(i,1)}}}}
{const oStep=F.step;F.step=dt=>{const t0=prof?clock():0,men=F.men,T=F.T;
  if(men!==lastMen){lastMen=men;COLD.length=0;HOTD.length=0;scanN=0}
  if(--scanN<=0||!tailOK(men)){scanN=K.scan;scan(men,T)}
  for(let i=(++rr3)%3;i<HOTD.length;i+=3){const m=HOTD[i],g=m._g;if(m.dead&&!g.sink)settle(m,g,T)}
  const c=COLD.length;men.length-=c;nCold=c;inStep=men;
  let r;const tp=prof?clock():0;try{r=oStep(dt)}finally{inStep=null;if(F.men===men)for(let i=0;i<c;i++)men.push(COLD[i]);else{COLD.length=0;HOTD.length=0}}
  const t1=prof?clock():0;
  try{const h=F.T-T;if(h>0&&h<.3)for(let i=0;i<pieces.length;i++){const P=pieces[i];if(!P.rest)stepPiece(P,h)}if(bodies.length>(F.mode==='duel'?K.capDuel:K.cap))sinkOldest()}catch(e){console.warn('gore: step',e);F.goreErr=e}
  if(prof){stT+=(tp-t0)+(clock()-t1);stN++}return r}}
{const oR=F.reset;F.reset=function(s){for(const P of pieces)dropPiece(P);pieces.length=0;bodies.length=0;extra.length=0;return oR.call(this,s)}}
return api})();
self.Gore=Gore;
