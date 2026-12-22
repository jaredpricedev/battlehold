/* rig.js - binds the men's meshes to the finer skeleton (body.js: joints 16 to 32) as they are loaded.
   In men.json nearly every point follows one bone, so arms and legs were stiff pieces that slid into each other. Here a point's share of each
   joint is a smooth function of where it is on the body and of nothing else: two shells that overlap at a joint (sleeve and forearm, arm and
   coat) get the same shares in the same place and bend as one skin. Plates stay stiff and ride on the joint between the two bones.
   The files are not changed. Loaded right after paint.js, so gore.js and cloth.js, which wrap addMesh later, still read the meshes as they were made.
   Far meshes use the first Body.NF joints only. Body.RIG.on=false (…?oldrig in the address) leaves the meshes alone. */
const Rig=(()=>{
const B=Body,ss=(a,b,x)=>{const t=(x-a)/(b-a);return t<=0?0:t>=1?1:t*t*(3-2*t)},HARD=m=>m===7||m===8||m===13;
/* the bones of each build as the meshes were made on them: shoulder, elbow, the lines of upper arm and forearm; hip, knee, thigh, shin, ankle */
const SK=[0,1,2].map(st=>{const b=B.BI[st],o=j=>[b[j*12+9],b[j*12+10],b[j*12+11]],z=j=>[b[j*12+6],b[j*12+7],b[j*12+8]];
  return[0,1].map(i=>{const u=i?5:3,t=i?10:7;return{g:i?1:-1,S:o(u),E:o(u+1),A:z(u),F:z(u+1),K:o(t+1),T:z(t),L:z(t+1),N:o(t+2)}})});
const W=new Float32Array(B.NB),dot=(x,y,z,o,d)=>(x-o[0])*d[0]+(y-o[1])*d[1]+(z-o[2])*d[2],far3=(x,y,z,o)=>Math.hypot(x-o[0],y-o[1],z-o[2]);
/* a slanted cut through the shoulder, from the top of it down into the armpit: before it the coat, behind it the sleeve */
const cut=(k,x,y,z)=>(x-k.S[0])*.906*k.g+(z-k.S[2])*.423;
/* the chain of the shoulder at s: chest side .. arm side, n(ear) with its two extra joints. all: what there is to share out */
function shoulder(i,s,all,near,base){const a=ss(-.055,.0,s),b=ss(-.005,.05,s),h=near?27+i:0;if(near){W[base]+=all*(1-a);W[h]+=all*(a-b*a);W[29+i]+=all*a*b}else{const c=ss(-.04,.035,s);W[base]+=all*(1-c);W[3+i*2]+=all*c}}
function trunk(st,x,y,z,all,near,m){/* hips, waist, chest, and the top of the chest on the collarbones */
  const h=z-1,up=ss(.12,.30,h),lo=1-ss(-.02,.13,h),neck=m===1||m===30?ss(1.55,1.68,z)*(Math.hypot(x,y)<.09?1:0):0;let c=up*all;W[0]+=lo*all;W[16]+=(1-up-lo)*all;if(neck){W[2]+=c*neck;c*=1-neck}
  if(c<=0)return;const i=x>0?1:0,k=SK[st][i],ax=Math.abs(x),scarf=st===0&&m===3,q=(scarf?ss(.02,.10,ax):ss(.055,.15,ax))*ss(1.32,1.42,z),s=cut(k,x,y,z);
  /* the coat at the armhole goes with the sleeve; hard plates of the chest do not, nor the scarf */
  const r=HARD(m)||scarf?0:ss(1.30,1.38,z)*ss(-.055,-.01,s)*ss(.09,.15,ax);W[1]+=c*(1-q)*(1-r);W[17+i]+=c*q*(1-r);if(r>0)shoulder(i,s,c*r,near,17+i)}
function arm(st,i,x,y,z,near,m,gear){const k=SK[st][i],t=dot(x,y,z,k.S,k.A),u=dot(x,y,z,k.E,k.F),up=3+i*2,lo=up+1;
  if(u<.0&&t<.24||gear===1){/* upper arm */
    if(HARD(m)||gear===1){/* pauldron: the cap rides between collarbone and arm, the plates below it on the arm */const a=ss(.045,.11,t);if(near){W[27+i]=1-a;W[29+i]=a}else{W[17+i]=.5*(1-a);W[up]=1-W[17+i]}return}
    const s=Math.max(cut(k,x,y,z),(t-.05)*1.3),r=near?ss(.09,.22,t):0;shoulder(i,s,1-r,near,17+i);W[up]+=r;return}
  const e=t<.30?t-.30:u;
  if(!near){const h=ss(.19,.235,u),a=ss(-.03,.03,e);W[up]=1-a;W[lo]=a*(1-h);W[19+i]=a*h;return}
  if(HARD(m)&&far3(x,y,z,k.E)<.082&&u<.075){W[25+i]=1;return}/* the elbow plate */
  if(e<0){const a=ss(-.055,-.008,e);W[up]=1-a;W[25+i]=a;return}
  /* the bend is done where the sleeve goes into the bracer (u .04), or its edge frays */const a=ss(-.004,.034,u),b=ss(.06,.125,u),c=ss(.125,.19,u),h=ss(.200,.236,u);W[25+i]=1-a;W[lo]=a-b;W[21+i]=b-c;W[23+i]=c-h;W[19+i]=h}
function leg(st,i,x,y,z,near,m){const k=SK[st][i],t=dot(x,y,z,k.K,k.T),u=dot(x,y,z,k.K,k.L),hip=7+i*3,f=ss(.385,.435,u);
  if(!near){const a=ss(-.04,.04,u);W[hip]=1-a;W[hip+1]=a*(1-f);W[hip+2]=a*f;return}
  if(HARD(m)&&far3(x,y,z,k.K)<.095){W[31+i]=1;return}
  if(u<0){const a=ss(-.075,-.01,t);W[hip]=1-a;W[31+i]=a}else{const a=ss(.01,.075,u);W[31+i]=1-a;W[hip+1]=a*(1-f);W[hip+2]=a*f}}
/* what is worn: which joints it may use. Pieces for the head, cloaks and what hangs from the shoulder on a strap stay as they are */
const KEEP=/^(h_|b_|m_|x_g[bp]\d|x_cloak|x_cloth|x_wk|x_slung|x_case|x_qback)/;
function bind(name,j){const base=name.replace(/_(near|far)$/,''),near=!/_far$/.test(name);if(!/^(man|x_)/.test(name)||KEEP.test(base)||!j.v)return j;
  const s=atob(j.v),n=j.n,v=new Uint8Array(s.length);for(let i=0;i<v.length;i++)v[i]=s.charCodeAt(i);const d=new DataView(v.buffer),k=j.s/32767,mt=/^manc?(\d)/.exec(base),st=mt?+mt[1]:/pauld2|plate|greave/.test(base)?2:1,wear=!mt;let any=0;
  for(let p=0;p<n;p++){const o=p*28,x=d.getInt16(o,true)*k,y=d.getInt16(o+2,true)*k,z=d.getInt16(o+4,true)*k,m=v[o+6];if(x||y||z)any=1;W.fill(0);
    /* what he was bound to: trunk (with the skirt's share of the thighs), or one limb */
    let tr=0,l7=0,l10=0,big=0,bw=-1;for(let q=0;q<4;q++){const b=v[o+20+q],w=v[o+24+q]/255;if(!w)continue;if(b<2)tr+=w;else if(b===7)l7+=w;else if(b===10)l10+=w;if(w>bw){bw=w;big=b}}
    if(big===2||big===13||big===14||big===15)continue;
    /* the leather bracer runs on inside the sleeve, up past the elbow, and showed through the cloth of a sharply bent arm: that end is drawn in */
    if(!wear&&m===5&&(big===4||big===6)){const q=SK[st][big>4?1:0],u=dot(x,y,z,q.E,q.F),e=.45*(1-ss(.012,.045,u));if(e>0)[x,y,z].forEach((c,a)=>d.setInt16(o+a*2,Math.round((c-(c-q.E[a]-q.F[a]*u)*e)/k),true))}
    if(big>=3&&big<=6)arm(st,big>4?1:0,x,y,z,near,m,wear&&/pauld/.test(base)?1:0);
    else if(big>=8&&big!==10)leg(st,big>9?1:0,x,y,z,near,m);
    else if((big===7||big===10)&&tr===0&&(big===7?l7:l10)>.99)leg(st,big===10?1:0,x,y,z,near,m);
    else{trunk(st,x,y,z,tr,near,wear?7:m);W[7]+=l7;W[10]+=l10}
    /* the four largest, to 255 */
    const id=[0,0,0,0],wt=[0,0,0,0];let sum=0;for(let q=0;q<4;q++){let b=-1,w=.004;for(let i=0;i<W.length;i++)if(W[i]>w){w=W[i];b=i}if(b<0)break;id[q]=b;wt[q]=w;sum+=w;W[b]=0}
    let left=255;for(let q=3;q>0;q--){const w=Math.round(wt[q]/sum*255);v[o+20+q]=id[q];v[o+24+q]=w;left-=w}v[o+20]=id[0];v[o+24]=left}
  if(!any)return j;/* a live mesh, filled in later */let t='';for(let i=0;i<v.length;i+=8192)t+=String.fromCharCode.apply(null,v.subarray(i,i+8192));return{...j,v:btoa(t)}}
if(typeof Paint!=='undefined'&&B.RIG.on){const add=Paint.addMesh;Paint.addMesh=(n,j,turn)=>add(n,bind(n,j),turn)}
return{bind,SK}})();
