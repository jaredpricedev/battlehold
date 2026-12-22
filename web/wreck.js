/* wreck.js (lane 4, round 7): gear that breaks.
   1. Shields take damage from every blocked blow (most from axes, two-handers and heavy blows). The damage shows as scratches, then cracks, then bites out of the rim
      (Paint.put is wrapped so the shield's dents number also carries cracks, bites and armour dents; the shader reads them, see the paint.js patch).
      At full damage the shield splits into two or three pieces that fly, bounce and lie where they land. The man fights on without it (m.sh=null, m.hadSh=1, so shieldy(m) is false at once).
      The engine's own shield break (fight.js land()) is caught as well and drawn the same way.
   2. A hard blow to the head can knock the helmet off. It flies, bounces and stays. m.look.helm becomes 'none' (his hair or h_back shows) and m.look.helmLost keeps the old name,
      so wounds.js reads the lost head armour straight from m.look.
   3. Spear and pole shafts snap on hard parries (axes and two-handers most). The head half flies off; the man keeps a broken haft (a short weapon, W.x_sp0..2 / x_pl0..2)
      or throws it away and draws a knife.
   4. Armour gets dents as it is hit (m.wr.ad, drawn by the shader on steel).
   5. Arrows stay: arrows stuck in a shield go with the broken pieces; arrows in bodies keep being drawn when fight.js has dropped them from its list of 420.
   Flying pieces are drawn through extra bone rows after Marks' rows (Marks.draw is wrapped). Settled pieces cost one row copy a frame.
   Own random numbers: the fight's random stream is never touched. In the sims there is no Paint: the logic runs, nothing is drawn. */
(()=>{
const F=Fight,PLUG=F.PLUG,H=F.hooks,W=F.W,B=typeof Body!=='undefined'?Body:null;
const GL=typeof Paint!=='undefined'&&typeof document!=='undefined'&&!!B;
let sd=7771331;const rnd=()=>(sd=(Math.imul(sd,1664525)+1013904223)>>>0)/4294967296,rg=(a,b)=>a+(b-a)*rnd(),pk=a=>a[rnd()*a.length|0];
const clamp=(v,a,b)=>v<a?a:v>b?b:v,hyp=Math.hypot,shieldy=F.shieldy;
/* ---- weapons that are left when a shaft snaps ---- */
const STUBS={w_spear:{base:'x_sp',cuts:[.30,.50,.70],ring:.022,nm:'Broken spear'},w_pole:{base:'x_pl',cuts:[.45,.65,.85],ring:.028,nm:'Broken pole'}};
for(const k in STUBS)STUBS[k].cuts.forEach((c,i)=>{W[STUBS[k].base+i]={L:.30+c*.7,r:.42+c*.2,reach:1.14+c*.25,kind:'axe',spd:1.04,dmg:.82,nm:STUBS[k].nm}});
/* shield stuff: half sizes (for the bites), how much it takes before it splits */
const SHD={sh_plank:{x:.26,y:.26,dur:.95},sh_round:{x:.35,y:.35,dur:1.15},sh_kite:{x:.29,y:.46,dur:1.25},sh_buck:{x:.18,y:.18,dur:.75},sh_tower:{x:.27,y:.52,dur:1.65},sh_heat:{x:.26,y:.42,dur:1.2}};
/* ---------------------------------------------------------------- per man state */
const wrBy=new Map(),pend=[],pendSnap=[];
const blank=m=>({sd:0,cr:0,nm:0,ad:0,sh:m.sh,w0:m.w,stub:0,helm:null,done:0,hit:undefined,snapped:undefined,shBroke:undefined});F.season(blank({}));
const S=m=>{let w=m.wr;if(!w){w=m.wr=blank(m);wrBy.set(m.seed,m)}return w};
/* ---------------------------------------------------------------- logic: damage to gear */
const KIND=a=>W[a.w]?W[a.w].kind:'';
F.shields=SHD;
F.syncWear=m=>{
  const w=S(m);w.sd=1-m.shieldHP;
  if(m.shieldHP>0&&shieldy(m)){w.done=0;w.sh=m.sh}/* a new board after the old one split */
  w.cr=w.sd>.78?3:w.sd>.55?2:w.sd>.30?1:0;
  w.nm=(w.sd>.86?4:0)|(w.sd>.66?2:0)|(w.sd>.46?1:0);
};
function onClash(a,d,q,how,C,dir,push){if(!a||!d||!q)return;
  if(how==='shield'&&shieldy(d)){const w=S(d),sh=SHD[d.sh]||SHD.sh_plank;if(!w.sh)w.sh=d.sh;w.sh=d.sh;
    const dm=1-d.shieldHP-w.sd;F.syncWear(d);
    if(pend.indexOf(d)<0)pend.push(d);w.hit={dir,C:C&&C.slice(),a};if(F.gore!==0&&GL&&C&&w.sd>.3&&rnd()<.5*Math.min(1,dm*8))F.chips(C,dir,2+(dm*10|0))}
  else if((how==='parry'||how==='off')&&d.w&&STUBS[d.w]&&how==='parry'){const k=KIND(a),n=a.w;let p=k==='axe'?(n==='w_axe'?.075:.05):k==='two'?(n==='w_maul'?.09:.10):k==='blade'?.016:0;if(q.heavy)p*=1.6;if(d.w==='w_pole')p*=.8;
    p*=4*(d.st===0?1.15:d.st===1?1:.85);if(F.gore===0)p=0;if(p>0&&rnd()<p&&pendSnap.findIndex(x=>x.d===d)<0)pendSnap.push({d,a,C:C&&C.slice(),dir})}}
/* a blow lands on the body: armour dents, helmet knocked off */
function onWound(a,d,q,C,dir,dmg){if(!a||!d||!q||d.dead)return;const k=KIND(a),n=a.w;
  const arm=d.st>=2?1:d.st===1?.8:.35+(d.look&&d.look.helm!=='none'?.4:0);
  if(d.st>=1||d.look&&d.look.helm&&d.look.helm!=='none'){const w=S(d);w.ad=Math.min(9,w.ad+(q.heavy?.6:.3)*(k==='axe'||k==='two'?1.35:k==='spear'?.7:1)*arm*(dmg>1.6?1.3:1)*rg(.6,1.3))}
  if(q.h==='head'&&!q.kick&&!q.shield&&d.look&&d.look.helm&&d.look.helm!=='none'&&F.gore!==0){
    const sp=k==='axe'||k==='two'?1.4:k==='blade'?1:k==='spear'?.6:.9,hv=({m_hood:1.35,m_fur:1.2,m_cap:1.15,m_kettle:1,m_great:.5,m_wolf:.65,m_crest:.6,m_tail:.6})[d.look.helm]||1;
    let p=Math.max(0,dmg-.55)*.20*sp*hv+(q.heavy?.07:0);if(d.hp-dmg<=0)p=p*1.9+.05;if(F.mode==='battle')p*=.8;
    if(rnd()<Math.min(.55,p))pendHelm.push({d,a,C:C&&C.slice(),dir,dmg})}}
const pendHelm=[];
/* ---------------------------------------------------------------- the mesh side (browser only): cut the shield, spear and pole meshes into pieces */
const SRC={},KEEP=/^(sh_(plank|round|kite|buck|tower|heat)|w_spear|w_pole|m_[a-z]+)_(near|far)$/;
const b64=s=>{const b=atob(s),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a};
const b64e=u=>{let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(s)};
let oAdd=null;
function decode(name){const s=SRC[name];if(!s)return null;if(s.d)return s.d;const j=s.j,v=b64(j.v),I=b64(j.i),dv=new DataView(v.buffer);
  if(s.turn){for(let i=0;i<j.n;i++){const o=i*28,a=[0,2,4].map(k=>dv.getInt16(o+k,true)),b=s.turn(a);[0,2,4].forEach((k,q)=>dv.setInt16(o+k,b[q],true));const n=[8,9,10].map(k=>dv.getInt8(o+k)),m=s.turn(n);[8,9,10].forEach((k,q)=>dv.setInt8(o+k,m[q]))}}
  const idx=j.w===4?new Uint32Array(I.buffer,0,I.length/4):new Uint16Array(I.buffer,0,I.length/2),k=j.s/32767,P=new Float32Array(j.n*3);
  for(let i=0;i<j.n;i++)for(let c=0;c<3;c++)P[i*3+c]=dv.getInt16(i*28+c*2,true)*k;
  return s.d={j,v,dv,idx,P,n:j.n,s:j.s}}
/* a sub-mesh: the triangles that pass, with every vertex bound to `bone`; ring: add a ragged crown of splinters at y=cut (dir +1 points the splinters up) */
function build(name,src,pass,bone,crown){const D=decode(src);if(!D)return null;const tri=[],T=D.idx.length/3;for(let t=0;t<T;t++){const a=D.idx[t*3],b=D.idx[t*3+1],c=D.idx[t*3+2];
    const x=(D.P[a*3]+D.P[b*3]+D.P[c*3])/3,y=(D.P[a*3+1]+D.P[b*3+1]+D.P[c*3+1])/3,z=(D.P[a*3+2]+D.P[b*3+2]+D.P[c*3+2])/3;if(pass(x,y,z))tri.push(a,b,c)}
  if(tri.length<6)return null;
  let extra=0;const cr=crown;if(cr)extra=cr.k*2+1;const N=D.n+extra,v=new Uint8Array(N*28);v.set(D.v);const dv=new DataView(v.buffer),ks=32767/D.s;
  for(let i=0;i<D.n;i++){v[i*28+20]=bone;v[i*28+21]=0;v[i*28+22]=0;v[i*28+23]=0;v[i*28+24]=255;v[i*28+25]=0;v[i*28+26]=0;v[i*28+27]=0}
  const idx=tri.slice();
  if(cr){const put=(i,p,nrm)=>{const o=i*28;for(let c=0;c<3;c++)dv.setInt16(o+c*2,Math.round(p[c]*ks),true);v[o+6]=17;v[o+7]=255;for(let c=0;c<3;c++)dv.setInt8(o+8+c,Math.round(nrm[c]*120));for(let c=0;c<3;c++)dv.setInt16(o+12+c*2,0,true);v[o+20]=bone;v[o+24]=255};
    const ring=[];for(let q=0;q<cr.k;q++){const an=(q+rnd()*.4)/cr.k*6.2832,p=[Math.cos(an)*cr.r,cr.y,Math.sin(an)*cr.r];put(D.n+q,p,[Math.cos(an),0,Math.sin(an)]);ring.push(an)}
    for(let q=0;q<cr.k;q++){const a0=ring[q],a1=ring[(q+1)%cr.k],am=(a0+(a1<a0?a1+6.2832:a1))/2,tip=[Math.cos(am)*cr.r*rg(.1,.8),cr.y+cr.dir*rg(.035,.11),Math.sin(am)*cr.r*rg(.1,.8)];put(D.n+cr.k+q,tip,[0,cr.dir,0]);idx.push(D.n+q,D.n+(q+1)%cr.k,D.n+cr.k+q)}}
  const ib=new Uint8Array(idx.length*2),iv=new DataView(ib.buffer);for(let i=0;i<idx.length;i++)iv.setUint16(i*2,idx[i],true);
  /* the box and the middle of it */
  let mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];for(let i=0;i<tri.length;i++){const a=tri[i];for(let c=0;c<3;c++){const p=D.P[a*3+c];if(p<mn[c])mn[c]=p;if(p>mx[c])mx[c]=p}}
  oAdd(name,{v:b64e(v),i:b64e(ib),n:N,t:idx.length,w:2,s:D.s},null);
  return{name,mn,mx,tris:tri.length/3}}
const have={};
/* shield pieces: variant k of shield type base. Returns {cls(x,z), parts:[{base,mn,mx}]} */
const hz=(x,z,s)=>{const v=Math.sin(x*127.1+z*311.7+s*74.7)*43758.5453;return v-Math.floor(v)},nz=(x,z,s)=>{const X=x*16,Z=z*16,ix=Math.floor(X),iz=Math.floor(Z),fx=X-ix,fz=Z-iz,u=fx*fx*(3-2*fx),w=fz*fz*(3-2*fz);return(hz(ix,iz,s)*(1-u)+hz(ix+1,iz,s)*u)*(1-w)+(hz(ix,iz+1,s)*(1-u)+hz(ix+1,iz+1,s)*u)*w};
function shards(base,k){const key=base+k;if(have[key])return have[key];if(!decode(base+'_near'))return null;const sh=SHD[base]||SHD.sh_plank;let r=k*7.31+base.length,three=k%2===1,cls,n=three?3:2;
  const th=hz(r,1,3)*6.283,dx=(hz(r,2,5)-.5)*.14,cx=(hz(r,3,7)-.5)*.14,cz=(hz(r,4,9)-.5)*.14,b1=th+1.9+hz(r,5,2)*.7,b2=th+4.1+hz(r,6,3)*.8,TAU=6.2832;
  const ox=sh.x*.0,oz=base==='sh_heat'?-.17:0;
  if(!three)cls=(x,z)=>{x-=ox;z-=oz;return(x*Math.cos(th)+z*Math.sin(th)-dx+(nz(x,z,r)-.5)*.10)>0?1:0};
  else cls=(x,z)=>{x-=ox+cx;z-=oz+cz;let a=Math.atan2(z,x)+(nz(x,z,r)-.5)*.5-th;a=((a%TAU)+TAU)%TAU;const e1=b1-th,e2=b2-th;return a<e1?0:a<e2?1:2};
  const out={cls,parts:[]};
  for(let p=0;p<n;p++){const nm='x_wk_'+base+'_'+k+'_'+p;const a=build(nm+'_near',base+'_near',(x,y,z)=>cls(x,z)===p,0,null);if(!a){have[key]=null;return null}build(nm+'_far',base+'_far',(x,y,z)=>cls(x,z)===p,0,null);out.parts.push({name:nm,mn:a.mn,mx:a.mx})}
  return have[key]=out}
/* spear and pole halves: the head half (flies) and the haft in the man's hand (bone 14) */
function haft(src,i){const key='h'+src+i;if(have[key]!==undefined)return have[key];const S0=STUBS[src],yc=S0.cuts[i];if(!decode(src+'_near'))return have[key]=null;
  const hdn='x_wkh_'+S0.base+i,stn=S0.base+i;let head=null;
  for(const q of['near','far']){const h=build(hdn+'_'+q,src+'_'+q,(x,y,z)=>y>=yc,0,{k:5,r:S0.ring,y:yc,dir:-1});build(stn+'_'+q,src+'_'+q,(x,y,z)=>y<yc&&y>-.3,14,{k:5,r:S0.ring,y:yc,dir:1});if(q==='near')head=h}
  return have[key]=head?{head:hdn,stub:stn,mn:head.mn,mx:head.mx,yc}:null}
/* ---------------------------------------------------------------- pieces: little rigid bodies */
const pieces=[],MAXP=170,GZ=.012;
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],nrm=a=>{const l=hyp(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]};
/* R <- rot(axis,ang) * R, R row-major 3x3 */
function rotR(R,ax,ang){const c=Math.cos(ang),s=Math.sin(ang),t=1-c,x=ax[0],y=ax[1],z=ax[2],
  a=[t*x*x+c,t*x*y-s*z,t*x*z+s*y,t*x*y+s*z,t*y*y+c,t*y*z-s*x,t*x*z-s*y,t*y*z+s*x,t*z*z+c];const o=R.slice();
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)R[i*3+j]=a[i*3]*o[j]+a[i*3+1]*o[3+j]+a[i*3+2]*o[6+j]}
const mulv=(R,v)=>[R[0]*v[0]+R[1]*v[1]+R[2]*v[2],R[3]*v[0]+R[4]*v[1]+R[5]*v[2],R[6]*v[0]+R[7]*v[1]+R[8]*v[2]];
/* o: parts [mesh base names], bone, fr (12 floats row-major 3x4), mn,mx (box in mesh space), mode, key (mesh axis), v, w, own (the man it came from), arrows */
function mkPiece(o){const f=o.fr,X=[f[0],f[4],f[8]],Y=[f[1],f[5],f[9]],Z=[f[2],f[6],f[10]],O=[f[3],f[7],f[11]],lc=[(o.mn[0]+o.mx[0])/2,(o.mn[1]+o.mx[1])/2,(o.mn[2]+o.mx[2])/2];
  const wd=p=>[X[0]*p[0]+Y[0]*p[1]+Z[0]*p[2],X[1]*p[0]+Y[1]*p[1]+Z[1]*p[2],X[2]*p[0]+Y[2]*p[1]+Z[2]*p[2]];
  const c0=wd(lc).map((v,i)=>v+O[i]),E=[];for(let i=0;i<8;i++)E.push(wd([(i&1?o.mx[0]:o.mn[0])-lc[0],(i&2?o.mx[1]:o.mn[1])-lc[1],(i&4?o.mx[2]:o.mn[2])-lc[2]]));
  const m=o.own,L=m.look||{};
  const p={parts:o.parts,bone:o.bone,X,Y,Z,lc,c:c0,v:o.v,w:o.w,R:[1,0,0,0,1,0,0,0,1],E,A0:wd,mode:o.mode,key:o.key,rest:false,al:null,cache:null,t0:F.T,arrows:[],team:m.t,hue:m.hue||0,seed:(m.seed||0)+1e-6,code:(L.pat||0)+8*(L.shd||0)+(L.war?64:0),dents:Math.min(9,m.dents||0),tgt:o.tgt||0,
    hp:0,age:0,out:o.out||0};
  pieces.push(p);if(pieces.length>MAXP)pieces.shift();return p}
function minZ(p){let z=1e9;for(let i=0;i<8;i++){const e=p.E[i],r=p.R,w=r[6]*e[0]+r[7]*e[1]+r[8]*e[2];if(w<z)z=w}return z}
function align(p){/* the nearest way to lie: tells the piece how far to turn about which axis */
  const k=mulv(p.R,p.A0(p.key));let u=nrm(k),t;
  if(p.mode==='flat')t=[0,0,u[2]>=0?1:-1];
  else if(p.mode==='long'){const h=hyp(u[0],u[1]);t=h<.05?[Math.cos(rnd()*6.28),Math.sin(rnd()*6.28),0]:[u[0]/h,u[1]/h,0]}
  else{const pk_=p.tgt===0?[0,0,1]:p.tgt===1?[0,0,-1]:null;if(pk_)t=pk_;else{const h=hyp(u[0],u[1]);t=h<.05?[1,0,0]:[u[0]/h,u[1]/h,0]}}
  const ax=cross(u,t),s=hyp(ax[0],ax[1],ax[2]),d=u[0]*t[0]+u[1]*t[1]+u[2]*t[2];if(s<1e-4&&d>0)return null;const a=Math.atan2(s,d);return{ax:s<1e-4?[1,0,0]:[ax[0]/s,ax[1]/s,ax[2]/s],rem:a}}
function stepPiece(p,dt){if(p.rest)return;p.age+=dt;const R=p.R,w=p.w,wl=hyp(w[0],w[1],w[2]);
  if(wl>1e-3)rotR(R,[w[0]/wl,w[1]/wl,w[2]/wl],wl*dt);
  p.v[2]-=9.8*dt;p.c[0]+=p.v[0]*dt;p.c[1]+=p.v[1]*dt;p.c[2]+=p.v[2]*dt;
  if(p.al){const a=p.al.rem*Math.min(1,dt*13);rotR(R,p.al.ax,a);p.al.rem-=a;if(p.al.rem<.004)p.al=null}
  const lo=minZ(p);
  if(p.c[2]+lo<=GZ){p.c[2]=GZ-lo;
    if(p.v[2]<-.8){p.v[2]=-p.v[2]*.30;p.v[0]*=.62;p.v[1]*=.62;p.hp++;for(let i=0;i<3;i++)w[i]*=.45;if(p.hp===1||p.hp===2)p.al=align(p)}
    else{p.v[2]=0;p.v[0]*=Math.exp(-5*dt);p.v[1]*=Math.exp(-5*dt);for(let i=0;i<3;i++)w[i]*=Math.exp(-7*dt);if(!p.hp){p.hp=1;p.al=align(p)}}
    if(!p.al&&hyp(p.v[0],p.v[1],p.v[2])<.12&&hyp(w[0],w[1],w[2])<.5){if(p.hp<3){p.hp=3;p.al=align(p)}if(!p.al){p.rest=true;p.v[0]=p.v[1]=p.v[2]=0;w[0]=w[1]=w[2]=0;p.cache=null}}}
  if(p.age>9&&!p.rest){p.rest=true;p.al=null;p.c[2]=GZ-minZ(p)}}
/* the 3x4 of this piece into the bones texture row `row`, at bone p.bone */
function frame(p,out,row){const t=row*Body.RW+p.bone*12;if(p.rest&&p.cache){for(let i=0;i<12;i++)out[t+i]=p.cache[i];return}
  const R=p.R,X=mulv(R,p.X),Y=mulv(R,p.Y),Z=mulv(R,p.Z),l=p.lc,b=[0,1,2].map(i=>p.c[i]-(X[i]*l[0]+Y[i]*l[1]+Z[i]*l[2]));
  const a=p.rest?(p.cache=new Float32Array(12)):null;for(let i=0;i<3;i++){const v=[X[i],Y[i],Z[i],b[i]];for(let k=0;k<4;k++){out[t+i*4+k]=v[k];if(a)a[i*4+k]=v[k]}}}
/* ---------------------------------------------------------------- making pieces out of events */
const tmp=GL?new Float32Array(Body.RW*2):null;
const gearFrame=(m,j)=>{const M=m.M,o=j*12;return[M[o],M[o+3],M[o+6],M[o+9],M[o+1],M[o+4],M[o+7],M[o+10],M[o+2],M[o+5],M[o+8],M[o+11]]};
function fling(p,dir,sp,up,spin){p.v=[Math.cos(dir)*sp*rg(.6,1.2)+rg(-.8,.8),Math.sin(dir)*sp*rg(.6,1.2)+rg(-.8,.8),up*rg(.7,1.2)];const a=nrm([rg(-1,1),rg(-1,1),rg(-1,1)]),s=spin*rg(.6,1.2);p.w=[a[0]*s,a[1]*s,a[2]*s]}
function spawnShield(m,name,dir,C){if(!GL)return;const base=name.replace(/_(near|far)$/,'');const sh=SHD[base];if(!sh)return;
  try{B.solve(m,-1,null);const k=(rnd()*4|0),V=shards(base,k);if(!V)return;const fr=gearFrame(m,13),made=[];
    for(let p=0;p<V.parts.length;p++){const pt=V.parts[p],q=mkPiece({parts:[pt.name],bone:0,fr,mn:pt.mn,mx:pt.mx,mode:'flat',key:[0,1,0],own:m,v:[0,0,0],w:[0,0,0]});
      /* push each piece outward from the middle of the shield, along the blow */
      const lc=q.lc,mid=q.A0([lc[0],0,lc[2]]),l=hyp(mid[0],mid[1])||1,sp=rg(1.6,3.4);
      fling(q,dir+rg(-.5,.5),sp*.6,rg(1.6,3.2),rg(8,17));q.v[0]+=mid[0]/l*rg(.6,1.6);q.v[1]+=mid[1]/l*rg(.6,1.6);q.dents=0;made.push(q)}
    /* arrows that were stuck in the shield go with the piece they are in */
    for(let i=F.stuck.length;i--;){const s=F.stuck[i];if(s.m===m&&s.b===13){F.stuck.splice(i,1);const pi=V.cls(s.p[0],s.p[2]);const q=made[Math.min(made.length-1,pi)];if(q)q.arrows.push({p:s.p.slice(),d:s.d.slice(),s:s.s,k:s.k})}}
  }catch(e){F.wreckErr=e}}
function spawnHelm(m,name,dir){if(!GL)return;try{const D=decode(name+'_near');if(!D)return;B.solve(m,0,tmp);const t=2*12,fr=Array.from(tmp.subarray(t,t+12));
    let mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];for(let i=0;i<D.n;i++)for(let c=0;c<3;c++){const p=D.P[i*3+c];if(p<mn[c])mn[c]=p;if(p>mx[c])mx[c]=p}
    const tall=mx[2]-mn[2]>.95*Math.max(mx[0]-mn[0],mx[1]-mn[1]);/* a hood or a mailed helmet tips over, a round cap sits on its rim */
    const p=mkPiece({parts:[name],bone:2,fr,mn,mx,mode:tall?'long':'dome',key:[0,0,1],own:m,v:[0,0,0],w:[0,0,0],tgt:pk([0,1,2,2])});fling(p,dir,rg(1.6,3.2),rg(2.0,3.4),rg(9,19));p.dents=0;return p}catch(e){F.wreckErr=e}}
function spawnHead(m,src,i,dir,C){if(!GL)return;try{const h=haft(src,i);if(!h)return;B.solve(m,-1,null);const fr=gearFrame(m,14),p=mkPiece({parts:[h.head],bone:0,fr,mn:h.mn,mx:h.mx,mode:'long',key:[0,1,0],own:m,v:[0,0,0],w:[0,0,0]});
    fling(p,dir+rg(-.6,.6),rg(1.4,3.2),rg(1.6,3.2),rg(7,15));p.dents=0;return p}catch(e){F.wreckErr=e}}
function spawnStub(m,name,src,i,dir){if(!GL)return;try{const h=haft(src,i);if(!h)return;const D=decode(name+'_near')||decode(src+'_near');B.solve(m,-1,null);const fr=gearFrame(m,14);
    /* the whole haft as a piece: bone 14 meshes carry bone 14, so write the frame to bone 14 */
    const p=mkPiece({parts:[h.stub],bone:14,fr,mn:[-.05,-.3,-.05],mx:[.05,h.yc,.05],mode:'long',key:[0,1,0],own:m,v:[0,0,0],w:[0,0,0]});fling(p,dir+rg(-.5,.5),rg(.8,2),rg(1.2,2.4),rg(5,12));p.dents=0;return p}catch(e){F.wreckErr=e}}
/* the events themselves */
const CNT=F.wreckCount={shield:0,helm:0,haft:0};const say=(k,m,a)=>{CNT[k]++;try{H.wrecked&&H.wrecked(k,m,a)}catch(e){}};
function loseShield(m,dir,C,a,engine){const w=S(m),name=w.sh||'sh_plank';if(!engine){m.sh=null}m.hadSh=1;m.shieldHP=0;w.done=1;w.sd=1;
  if(GL)spawnShield(m,name,dir,C);else for(let i=F.stuck.length;i--;){const s=F.stuck[i];if(s.m===m&&s.b===13)F.stuck.splice(i,1)}
  const p=m.hurtPos||[m.x,m.y,1.2];if(F.chips){try{F.chips(C||[m.x,m.y,1.2],dir,18);F.chips(C||[m.x,m.y,1.2],dir,12)}catch(e){}}
  if(!engine){if(F.hit)F.hit(.1);H.shake?.(.7,dir);self.Arms?.ev('shatter',{d:m})}
  w.shBroke=(w.shBroke||0)+1;say('shield',m,a)}
function loseHelm(e){const{d,a,C,dir}=e;const L=d.look;if(!L||!L.helm||L.helm==='none'||d.dead&&d.t0&&F.T-d.t0>1.5)return;const name=L.helm;
  d.look={...L,helm:'none',hair:L.top&&L.top!=='none'?L.top:'h_back',helmLost:name,bareHead:1};const w=S(d);w.helm=name;w.ad=Math.max(0,w.ad-1);
  spawnHelm(d,name,dir);try{F.sparks(C||[d.x,d.y,1.7],dir,10)}catch(x){}if(F.hit)F.hit(.07);if(F.shake)F.shake(.5);say('helm',d,a)}
function snapHaft(e){const{d,a,C,dir}=e;if(d.dead||!STUBS[d.w])return;const src=d.w,S0=STUBS[src];let yc=.55;if(B&&C){try{B.solve(d,-1,null);yc=B.local(d,14,C)[1]}catch(x){}}
  let bi=0,bd=9;S0.cuts.forEach((c,i)=>{if(Math.abs(c-yc)<bd){bd=Math.abs(c-yc);bi=i}});const w=S(d),name=S0.base+bi,drop=rnd()<(d.st>0?.4:.3),knife=d.st?'w_falch':'w_knife';
  spawnHead(d,src,bi,dir,C);try{F.sparks(C||[d.x,d.y,1.3],dir+3.14,8);F.chips(C||[d.x,d.y,1.3],dir,12)}catch(x){}
  if(drop){spawnStub(d,name,src,bi,dir+rg(-.8,.8));d.w=knife;w.stub=0}else{d.w=name;w.stub=1}
  d.lh=W[d.w].lh||0;F.tally(d);try{d.Q=Float32Array.from(F.guard(d))}catch(x){}
  if(F.hit)F.hit(.08);if(F.shake)F.shake(.6);w.snapped=(w.snapped||0)+1;say('haft',d,a)}
/* test flag (off by default): F.wreckTest=n forces a shield break / haft snap / helmet knock roughly every n seconds on random men */
let tf=0;
/* ---------------------------------------------------------------- the tick */
let tickN=0;const seenS=typeof WeakSet!=='undefined'?new WeakSet():null,pins=[];
const oT=PLUG.tick;PLUG.tick=(dt,men,T)=>{const r=oT?oT(dt,men,T):undefined;tickN++;
  try{
    if(F.wreckTest&&(tf-=dt)<=0){tf=F.wreckTest;const L=men.filter(m=>!m.dead&&!m.see),m=L[rnd()*L.length|0];if(m){if(shieldy(m)&&rnd()<.4)F.wreck.breakShield(m,rnd()*6.28);else if(STUBS[m.w]&&rnd()<.6)F.wreck.snap(m,null,rnd()*6.28);else F.wreck.knock(m,rnd()*6.28)}}
    for(let i=pend.length;i--;){const d=pend[i],w=d.wr;if(!w){pend.splice(i,1);continue}
      if(w.done||!d.sh&&!shieldy(d)){if(!d.sh&&w.sh&&!w.done){loseShield(d,w.hit?w.hit.dir:d.h,w.hit?w.hit.C:null,w.hit?w.hit.a:null,true)}pend.splice(i,1);continue}
      if(w.sd>=1&&shieldy(d)&&!d.dead){const h=w.hit||{};loseShield(d,h.dir??d.h,h.C,h.a,false);pend.splice(i,1)}}
    if(pendHelm.length){for(const e of pendHelm)loseHelm(e);pendHelm.length=0}
    if(pendSnap.length){for(const e of pendSnap)snapHaft(e);pendSnap.length=0}
    if(GL){for(let i=0;i<pieces.length;i++)stepPiece(pieces[i],dt);
      /* arrows stuck in bodies: keep the ones fight.js forgets */
      const st=F.stuck;if(seenS){for(let i=st.length-1;i>=0;i--){const s=st[i];if(seenS.has(s))break;seenS.add(s);if(s.m&&(s.k==='arrow'||s.k==='bolt'||s.k===undefined)){pins.push({o:s,gone:false});if(pins.length>700)pins.shift()}}}
      if(st.length>=395&&tickN%15===0){const set=new Set(st);for(const p of pins)p.gone=!set.has(p.o)}else if(st.length<380&&tickN%15===0)for(const p of pins)p.gone=false;
      if(tickN%60===0){for(let i=pins.length;i--;){const m=pins[i].o.m;if(m.z<-.4||F.men.indexOf(m)<0)pins.splice(i,1)}}}
  }catch(e){F.wreckErr=e}
  return r};
PLUG.clash=((o)=>(a,d,q,how,C,dir,push)=>{if(o)o(a,d,q,how,C,dir,push);try{onClash(a,d,q,how,C,dir,push)}catch(e){F.wreckErr=e}})(PLUG.clash);
PLUG.wound=((o)=>(a,d,q,C,dir,dmg)=>{if(o)o(a,d,q,C,dir,dmg);try{onWound(a,d,q,C,dir,dmg)}catch(e){F.wreckErr=e}})(PLUG.wound);
const oR=F.reset;F.reset=function(s){pieces.length=0;pins.length=0;pend.length=0;pendSnap.length=0;pendHelm.length=0;wrBy.clear();CNT.shield=CNT.helm=CNT.haft=0;return oR.call(this,s)};
/* ---------------------------------------------------------------- the drawing side */
if(GL){
  oAdd=Paint.addMesh;Paint.addMesh=(name,j,turn)=>{oAdd(name,j,turn);if(KEEP.test(name)&&!SRC[name])SRC[name]={j,turn}};
  /* the dents number carries more: 0-15 scratches, 16s cracks (0-3), 64s bites (0-7), 512s armour dents. The shield also gets its size in b2. */
  const oPut=Paint.put;Paint.put=function(n,a0,a1,a2,a3,b0,b1,b2,b3){if(wrBy.size){const m=wrBy.get(a1);if(m!==undefined&&a0>=0&&a0<900){const w=m.wr;if(w){let e=b3||0;const ad=w.ad>.5?Math.min(10,Math.round(w.ad)):0;if(ad)e+=512*ad;
    if(n.charCodeAt(0)===115&&n.startsWith('sh_')&&(w.cr||w.nm)){const s=SHD[n.slice(0,-5)]||SHD.sh_plank;e+=16*w.cr+64*w.nm;b2=Math.floor(s.x*100)*100+Math.floor(s.y*100)}b3=e}}}
    return oPut.call(Paint,n,a0,a1,a2,a3,b0,b1,b2,b3)};
  const oD=Marks.draw;Marks.draw=(n,near,vis)=>{n=oD?oD(n,near,vis):n;try{return drawAll(n,near,vis)}catch(e){F.wreckErr=e;return n}};
  const bolt=a=>a==='bolt';
  function drawAll(n,near,vis){const q=near?'_near':'_far',out=Paint.bones,T=F.T;
    for(let i=pieces.length-1;i>=0&&n<Paint.MAXM;i--){const p=pieces[i];if(vis&&!vis(p.c[0],p.c[1],2))continue;let ok=true;for(const nm of p.parts)if(!Paint.has(nm+q)){ok=false;break}if(!ok)continue;
      frame(p,out,n);for(const nm of p.parts)Paint.put(nm+q,n,p.seed,p.code,0,p.team,p.hue,0,p.dents);n++;
      if(p.arrows.length){const R=p.R;for(const a of p.arrows){const ln=p.lc,lp=[a.p[0]-ln[0],a.p[1]-ln[1],a.p[2]-ln[2]],X=p.X,Y=p.Y,Z=p.Z,wl=[X[0]*lp[0]+Y[0]*lp[1]+Z[0]*lp[2],X[1]*lp[0]+Y[1]*lp[1]+Z[1]*lp[2],X[2]*lp[0]+Y[2]*lp[1]+Z[2]*lp[2]],r=mulv(R,wl),dd=[X[0]*a.d[0]+Y[0]*a.d[1]+Z[0]*a.d[2],X[1]*a.d[0]+Y[1]*a.d[1]+Z[1]*a.d[2],X[2]*a.d[0]+Y[2]*a.d[1]+Z[2]*a.d[2]],d=mulv(R,dd);
        Paint.put(bolt(a.k)?'arrow_bolt'+q:'arrow'+q,p.c[0]+r[0],p.c[1]+r[1],p.c[2]+r[2],0,d[0],d[1],d[2],a.s)}}}
    for(const pn of pins){if(!pn.gone)continue;const s=pn.o,m=s.m;if(m.row<0||m.z<-.4)continue;const p=B.world(m,s.b,...s.p),d=B.turnD(m,s.b,s.d);Paint.put(s.k==='bolt'?'arrow_bolt'+q:'arrow'+q,p[0],p[1],p[2],0,d[0],d[1],d[2],s.s)}
    return n}
}
/* ---------------------------------------------------------------- for the film scripts and the other lanes */
F.wreck={get pieces(){return pieces},get pins(){return pins},breakShield:(m,dir=0,C=null)=>{if(m&&shieldy(m)){S(m).sh=m.sh;loseShield(m,dir,C,null,false)}},snap:(m,C=null,dir=0)=>snapHaft({d:m,a:null,C,dir}),knock:(m,dir=0)=>loseHelm({d:m,a:null,C:null,dir}),hurtShield:(m,v)=>{if(!shieldy(m))return;F.wear(m,v*(SHD[m.sh]?.dur||1));F.syncWear(m);m.wr.sh=m.sh;if(!m.shieldHP)loseShield(m,m.h,null,null,false)},dent:(m,v)=>{const w=S(m);w.ad=Math.min(9,w.ad+v)},STUBS,state:m=>m.wr||null};
})();
