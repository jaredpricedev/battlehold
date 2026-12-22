/* cloth.js - Verlet cloth: cloaks, tunic skirts with tabard flaps, and the field banners.
   Simulated for the men nearest the camera (every duel man in a node run); the rest keep the static cloak and skirt and
   fight.js's cheap cloak sway. Drawn as live meshes through paint.js's own painted shader, so the team colours, patterns,
   light, shadow and ink line are the men's own: each cloth point is written into the bind space of the bone it hangs from
   (torso for a cloak, pelvis for a skirt) and the man's own bone matrix puts it back in the world.
   No change to paint.js: the live vertex buffers are ordinary paint.js meshes whose buffer is rewritten each frame.
   Hooks (all wrapped, never replaced): Fight.step (cloth moves after the bodies are solved), Draw.man and Paint.put (hide the
   static pieces it replaces), Paint.addMesh (cut copies of the bodies, the tabard and the flag), Paint.frame (upload and queue). */
const Cloth=(()=>{
const F=Fight,PAGE=typeof Paint!=='undefined',TAU=Math.PI*2,sqrt=Math.sqrt,sin=Math.sin,cos=Math.cos;
/* max: men simulated at once. ppm: css pixels per metre below which nobody is. sub/it: substeps and passes per engine step */
const K={on:1,max:12,min:4,budget:.30,ppm:22,sub:2,it:1,ban:1,banMax:4,banPpm:30,wind:.9,keep:2.6};
const clock=typeof performance!=='undefined'?()=>performance.now():()=>Date.now();
/* ---------------------------------------------------------------- shapes (bone-local, bind units, before the man's bulk) */
/* skirt per body: material, waist and hem ellipses, hem height, how far in it may hang (0 waist .. 1 static hem), thigh radius */
const SK=[{mat:25,top:[.150,.116],hz:.62,hem:[.255,.245],q:.55,tr:.088},{mat:3,top:[.176,.136],hz:.635,hem:[.255,.240],q:.55,tr:.090},{mat:3,top:[.192,.150],hz:.535,hem:[.300,.290],q:1.02,tr:.165}];
const ZCUT=1.04,ZTOP=.065,CC=6,CR=6,NCk=CC*CR,SC=10,SR=4,NSk=SC*SR;
/* a template: rest points R, pins, constraints [a,b,lo,hi,kc,ks] (squeezed below lo, pulled above hi), one side's triangles */
function mk(nc,nr,wrap,pt){const n=nc*nr,R=new Float32Array(n*3),pin=new Uint8Array(n),C=[];for(let r=0;r<nr;r++)for(let c=0;c<nc;c++){const i=r*nc+c;R.set(pt(c,r),i*3);pin[i]=r===0?1:0}
  const add=(a,b,kc,ks,lo,hi)=>{if(pin[a]&&pin[b])return;const l=Math.hypot(R[a*3]-R[b*3],R[a*3+1]-R[b*3+1],R[a*3+2]-R[b*3+2]);C.push(a,b,lo??l,hi??l,kc,ks)};
  const tri=[],cw=wrap?nc:nc-1;for(let r=0;r<nr-1;r++)for(let c=0;c<cw;c++){const a=r*nc+c,b=r*nc+(c+1)%nc,e=a+nc,f=b+nc;if((c+r)%2)tri.push(a,e,b,e,f,b);else tri.push(a,e,f,a,f,b)}
  return{nc,nr,n,R,pin,C,add,tri,wrap}}
/* constraints as flat arrays (ia/ib point offsets x3, cp = lo,hi,kc,ks,share a,share b); tethers: every free point to the top of its column */
function pack(T,teth){const C=T.C,nk=C.length/6;T.nk=nk;T.ia=new Int32Array(nk);T.ib=new Int32Array(nk);T.cp=new Float32Array(nk*6);T.w=new Float32Array(T.n);for(let i=0;i<T.n;i++)T.w[i]=T.pin[i]?0:1;
  for(let k=0;k<nk;k++){const a=C[k*6],b=C[k*6+1],wa=T.w[a],wb=T.w[b],w=wa+wb||1;T.ia[k]=a*3;T.ib[k]=b*3;T.cp.set([C[k*6+2],C[k*6+3],C[k*6+4],C[k*6+5],wa/w,wb/w],k*6)}delete T.C;
  T.ta=new Int32Array(T.n).fill(-1);T.tl=new Float32Array(T.n);if(teth)for(let i=T.nc;i<T.n;i++){const c=i%T.nc;let l=0;for(let j=c+T.nc;j<=i;j+=T.nc)l+=Math.hypot(T.R[j*3]-T.R[j*3-T.nc*3],T.R[j*3+1]-T.R[j*3+1-T.nc*3],T.R[j*3+2]-T.R[j*3+2-T.nc*3]);T.ta[i]=c*3;T.tl[i]=l*teth}return T}
/* rest distance between each point's row neighbours, for how bunched the cloth is (fold depth) */
function widths(T){T.rw=new Float32Array(T.n);for(let i=0;i<T.n;i++){const r=i/T.nc|0,c=i-r*T.nc,a=r*T.nc+(T.wrap?(c+1)%T.nc:Math.min(T.nc-1,c+1)),b=r*T.nc+(T.wrap?(c+T.nc-1)%T.nc:Math.max(0,c-1));T.rw[i]=Math.hypot(T.R[a*3]-T.R[b*3],T.R[a*3+1]-T.R[b*3+1],T.R[a*3+2]-T.R[b*3+2])||1}}
function fin(T,teth){pack(T,teth);widths(T);const i=(T.nr>>1)*T.nc+(T.wrap?0:T.nc>>1),g=new Float32Array(3);T.sg=1;nrm(T,T.R,i,g);T.sg=T.out(T.R[i*3],T.R[i*3+1],T.R[i*3+2],g)>0?1:-1;return T}
/* the cloak: six columns round the back, six rows from the shoulders to below the knee, pleated so it hangs in folds */
function cloakT(st){const sw=[.94,1.03,1.12][st],T=mk(CC,CR,0,(c,r)=>{const t=r/(CR-1),u=c/(CC-1)*2-1,th=(1.30-.24*t)*u,rx=.212*sw+.21*t,ry=.15+.10*t,pl=1+((c%2)?.08:-.06)*t*(1-.4*Math.abs(u));return[rx*sin(th)*pl,-.025-ry*cos(th)*pl-.07*t*t,.50-1.10*t]});
  for(let r=0;r<CR;r++)for(let c=0;c<CC;c++){const i=r*CC+c;if(c<CC-1)T.add(i,i+1,.85,1);if(c<CC-2&&r>1)T.add(i,i+2,.5,0);if(r<CR-1)T.add(i,i+CC,.6,1);if(c<CC-1&&r<CR-1){if((c+r)%2)T.add(i,i+CC+1,.25,.25);else T.add(i+1,i+CC,.25,.25)}if(r<CR-2)T.add(i,i+2*CC,.2,.2)}
  T.out=(x,y,z,g)=>-g[1];T.bone=1;T.mat=11;T.ao=i=>i<CC?150:i<2*CC?190:215;T.aoIn=85;T.cd=.22;T.cdn=1.5;T.pl=.065;T.cpl=.7;T.th=.006;return fin(T,1.04)}
/* the skirt: a ring of ten columns from under the belt to the hem; the rings may stretch to flare and go slack to hang */
function skirtT(st){const s=SK[st],z0=ZTOP,z1=s.hz-1,ell=(t,k)=>{const a=s.top[0]*.965,b=s.top[1]*.965;return[a+(s.hem[0]-a)*t*k,b+(s.hem[1]-b)*t*k]},ang=c=>(c+.5)/SC*TAU;
  const T=mk(SC,SR,1,(c,r)=>{const t=r/(SR-1),[ax,ay]=ell(t,1),a=ang(c);return[ax*cos(a),ay*sin(a),z0+(z1-z0)*t]});T.rmin=new Float32Array(SR*2);
  for(let r=0;r<SR;r++){const e=ell(r/(SR-1),s.q);T.rmin[r*2]=e[0];T.rmin[r*2+1]=e[1]}
  for(let r=0;r<SR;r++)for(let c=0;c<SC;c++){const i=r*SC+c,j=r*SC+(c+1)%SC;if(r<SR-1)T.add(i,i+SC,.5,1);if(r<SR-2)T.add(i,i+2*SC,.3,.3);
    if(r>0){const e=ell(r/(SR-1),s.q),lo=Math.hypot(e[0]*(cos(ang(c+1))-cos(ang(c))),e[1]*(sin(ang(c+1))-sin(ang(c))));T.add(i,j,.15,1,lo*.98,Math.hypot(T.R[i*3]-T.R[j*3],T.R[i*3+1]-T.R[j*3+1])*1.38)}}
  T.out=(x,y,z,g)=>x*g[0]+y*g[1];T.bone=0;T.mat=s.mat;T.ao=i=>i<SC?175:225;T.aoIn=55;T.cd=.9;T.pl=.028;T.cpl=4.5;T.th=.005;return fin(T,1.03)}
/* unit outward normal at point i of a grid of points P */
function nrm(T,P,i,g){const nc=T.nc,r=i/nc|0,c=i-r*nc;let a,b;if(T.wrap){a=r*nc+(c+1)%nc;b=r*nc+(c+nc-1)%nc}else{a=r*nc+(c<nc-1?c+1:c);b=r*nc+(c>0?c-1:c)}const u=r<T.nr-1?i+nc:i,d=r>0?i-nc:i;
  const ux=P[a*3]-P[b*3],uy=P[a*3+1]-P[b*3+1],uz=P[a*3+2]-P[b*3+2],vx=P[u*3]-P[d*3],vy=P[u*3+1]-P[d*3+1],vz=P[u*3+2]-P[d*3+2];let x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;const l=T.sg/(sqrt(x*x+y*y+z*z)||1);g[0]=x*l;g[1]=y*l;g[2]=z*l;return g}
/* drawing grid: twice the columns and rows (Catmull-Rom between points), with pleats pushed in and out along the normal */
function refine(T,p,G,tmp){const nc=T.nc,nr=T.nr,RC=T.RC,RR=T.RR,w=T.wrap,cr=(a,b,c,d)=>(9*(b+c)-a-d)*.0625;
  const P=(r,c,k)=>{if(w)return p[(r*nc+((c%nc)+nc)%nc)*3+k];if(c<0)return 2*p[r*nc*3+k]-p[(r*nc+1)*3+k];if(c>=nc)return 2*p[(r*nc+nc-1)*3+k]-p[(r*nc+nc-2)*3+k];return p[(r*nc+c)*3+k]};
  for(let r=0;r<nr;r++)for(let c=0;c<RC;c++){const o=(r*RC+c)*3;for(let k=0;k<3;k++)tmp[o+k]=c%2?cr(P(r,(c>>1)-1,k),P(r,c>>1,k),P(r,(c>>1)+1,k),P(r,(c>>1)+2,k)):P(r,c>>1,k)}
  const Q=(r,c,k)=>r<0?2*tmp[c*3+k]-tmp[(RC+c)*3+k]:r>=nr?2*tmp[((nr-1)*RC+c)*3+k]-tmp[((nr-2)*RC+c)*3+k]:tmp[(r*RC+c)*3+k];
  for(let r=0;r<RR;r++)for(let c=0;c<RC;c++){const o=(r*RC+c)*3,q=r>>1;for(let k=0;k<3;k++)G[o+k]=r%2?cr(Q(q-1,c,k),Q(q,c,k),Q(q+1,c,k),Q(q+2,c,k)):Q(q,c,k)}}
function gridT(T,rc,rr,wrap){return{nc:rc,nr:rr,wrap,sg:T.sg}}
function render(T){T.RC=T.wrap?T.nc*2:T.nc*2-1;T.RR=T.nr*2-1;T.RN=T.RC*T.RR;T.G=gridT(T,T.RC,T.RR,T.wrap);const G=new Float32Array(T.RN*3),tmp=new Float32Array(T.nc*T.nr*6+T.RC*T.nr*3);refine(T,T.R,G,tmp);
  T.grw=new Float32Array(T.RN);for(let i=0;i<T.RN;i++){const r=i/T.RC|0,c=i-r*T.RC,a=r*T.RC+(T.wrap?(c+1)%T.RC:Math.min(T.RC-1,c+1)),b=r*T.RC+(T.wrap?(c+T.RC-1)%T.RC:Math.max(0,c-1));T.grw[i]=Math.hypot(G[a*3]-G[b*3],G[a*3+1]-G[b*3+1],G[a*3+2]-G[b*3+2])||1}
  const tri=[],cw=T.wrap?T.RC:T.RC-1;for(let r=0;r<T.RR-1;r++)for(let c=0;c<cw;c++){const a=r*T.RC+c,b=r*T.RC+(c+1)%T.RC,e=a+T.RC,f=b+T.RC;if((c+r)%2)tri.push(a,e,b,e,f,b);else tri.push(a,e,f,a,f,b)}T.gtri=tri;return T}
const CLOAK=[0,1,2].map(cloakT).map(render),SKIRT=[0,1,2].map(skirtT).map(render),RCk=CLOAK[0].RN,RSk=SKIRT[0].RN;
/* tabard flaps ride on the skirt: three columns at the front and three at the back, lifted off it */
const TABC=[[1,2,3],[6,7,8]];
/* ---------------------------------------------------------------- per man */
const ACT=[];let camV=null,stepN=0,simN=0,spent=0,spB=0,steps=0,ema=.02;
const F0=new Float32Array(12),F1=new Float32Array(12),CAP=new Float32Array(7*24);let CN=5;/* 0 trunk, 1-2 thighs, 3-4 shins, 5-8 arms, then whoever stands close */
function frame12(m,b,o){const M=m.M,j=b*12;for(let i=0;i<12;i++)o[i]=M[j+i];return o}
/* local (bind units) to world through bone frame f (its axes carry the man's size) */
const toW=(f,x,y,z,o,i)=>{o[i]=f[9]+f[0]*x+f[3]*y+f[6]*z;o[i+1]=f[10]+f[1]*x+f[4]*y+f[7]*z;o[i+2]=f[11]+f[2]*x+f[5]*y+f[8]*z};
function piece(T){return{T,p:new Float32Array(T.n*3),q:new Float32Array(T.n*3),pp:new Float32Array(T.n*3),pc:new Float32Array(T.n*3),go:0}}
function keyOf(m){const L=m.look||{};return(m.st|0)+(L.cloak?'c':'')+(L.extra&&L.extra.includes('x_tabard')?'t':'')}
function inst(m){let I=m._cl;const k=keyOf(m);if(I&&I.key===k)return I;const st=Math.max(0,Math.min(2,m.st|0)),L=m.look||{};
  if(I){I.on=0;free(I);const a=ACT.indexOf(I);if(a>=0)ACT.splice(a,1)}I={m,key:k,st,ck:L.cloak?piece(CLOAK[st]):null,sk:piece(SKIRT[st]),tab:k.endsWith('t'),on:0,slot:-1,fz:0,fzz:0,dirty:1};m._cl=I;return I}
/* collision capsules [a,b,r]: torso, left thigh, right thigh, left shin, right shin */
function caps(m,I,f1){const M=m.M,k=m.k||1,bk=m.bk||1;let o=0;const put=(ax,ay,az,bx,by,bz,r)=>{CAP[o]=ax;CAP[o+1]=ay;CAP[o+2]=az;CAP[o+3]=bx;CAP[o+4]=by;CAP[o+5]=bz;CAP[o+6]=r;o+=7};
  put(f1[9]-f1[6]*.14,f1[10]-f1[7]*.14,f1[11]-f1[8]*.14,f1[9]+f1[6]*.33,f1[10]+f1[7]*.33,f1[11]+f1[8]*.33,.158*k*bk);
  const tr=SK[I.st].tr*k;put(M[93],M[94],M[95],M[105],M[106],M[107],tr);put(M[129],M[130],M[131],M[141],M[142],M[143],tr);put(M[105],M[106],M[107],M[117],M[118],M[119],.066*k);put(M[141],M[142],M[143],M[153],M[154],M[155],.066*k);
  /* his own arms, and the legs, arms and trunks of men close enough to touch his cloth */
  const arms=(M,k,z)=>{for(let q=36;q<=60;q+=24){const h=q+12;put(M[q+9],M[q+10],M[q+11],M[h+9],M[h+10],M[h+11],z[0]*.9*k);put(M[h+9],M[h+10],M[h+11],M[h+9]+M[h+6]*.27,M[h+10]+M[h+7]*.27,M[h+11]+M[h+8]*.27,z[1]*k)}};arms(M,k,Body.SZ[I.st]);CN=9;
  if(m.dead)return;for(const e of F.men){if(e===m||CN>=22)continue;const x=e.x-m.x,y=e.y-m.y;if(x*x+y*y>1||e.dead)continue;const N=e.M,j=e.k||1,z=Body.SZ[e.st];for(let q=84;q<=120;q+=36){put(N[q+9],N[q+10],N[q+11],N[q+21],N[q+22],N[q+23],z[2]*j);put(N[q+21],N[q+22],N[q+23],N[q+33],N[q+34],N[q+35],z[3]*j)}arms(N,j,z);CN+=8}}
/* Corners can all be outside while a knee comes through the middle of the square between them. So the middles of the edges and of the squares
   are kept out as well, and what they are pushed by is shared among their corners (ThreadFit, github.com/ycwdjb599-hub/ThreadFit, names the
   same trap; the way of doing it here is our own). f: the frame that says which way is out of the clothes: away from the pelvis for a skirt,
   back from the chest for a cloak. A limb that is through already is not pushed farther through: the sheet comes round to its outer side. */
/* the list of middles for one cut of cloth: corners (repeated for an edge), and the share that makes the middle itself move all the way */
function middles(T){const nc=T.nc,nr=T.nr,W=T.w,cw=T.wrap?nc:nc-1,L=[],G=[],add=(...q)=>{const w=q.reduce((s,i)=>s+W[i],0);if(!w)return;L.push(...(q.length===2?[q[0],q[1],q[0],q[1]]:q).map(i=>i*3));G.push(Math.min(1.7,q.length/w))};
  for(let r=0;r<nr;r++)for(let c=0;c<nc;c++){const a=r*nc+c,b=r*nc+(c+1)%nc;if(r>0&&c<cw)add(a,b);if(r<nr-1){add(a,a+nc);if(c<cw)add(a,b,a+nc,b+nc)}}
  T.ml=Int16Array.from(L);T.mg=Float32Array.from(G);T.mf=Uint8Array.from(L.map(j=>W[j/3]?1:0));return T.ml}
const MID=new Float32Array(3*200),THI=0.088;
function between(T,p,q0,sk,f){const ml=T.ml||middles(T),mg=T.mg,mf=T.mf,n=mg.length,fk=1/(f[0]*f[0]+f[1]*f[1]+f[2]*f[2]);
  let lx=1e9,ly=1e9,lz=1e9,hx=-1e9,hy=-1e9,hz=-1e9;for(let i=0,j=0,a=0;i<n;i++,j+=4,a+=3){const A=ml[j],B=ml[j+1],C=ml[j+2],D=ml[j+3],x=(p[A]+p[B]+p[C]+p[D])*.25,y=(p[A+1]+p[B+1]+p[C+1]+p[D+1])*.25,z=(p[A+2]+p[B+2]+p[C+2]+p[D+2])*.25;MID[a]=x;MID[a+1]=y;MID[a+2]=z;if(x<lx)lx=x;if(x>hx)hx=x;if(y<ly)ly=y;if(y>hy)hy=y;if(z<lz)lz=z;if(z>hz)hz=z}
  for(let q=sk?1:0;q<CN;q++){const o=q*7,ax=CAP[o],ay=CAP[o+1],az=CAP[o+2],bx=CAP[o+3],by=CAP[o+4],bz=CAP[o+5],R=q===1||q===2?Math.min(CAP[o+6],THI*sqrt(sqrt(1/fk))):CAP[o+6];/* the leg itself: the wider one of the corners would hold the whole skirt up */
    const x0=(ax<bx?ax:bx)-R,x1=(ax>bx?ax:bx)+R,y0=(ay<by?ay:by)-R,y1=(ay>by?ay:by)+R,z0=(az<bz?az:bz)-R,z1=(az>bz?az:bz)+R;if(x0>hx||x1<lx||y0>hy||y1<ly||z0>hz||z1<lz)continue;
    const dx=bx-ax,dy=by-ay,dz=bz-az,dd=1/(dx*dx+dy*dy+dz*dz+1e-9),mine=q<9;
    for(let i=0;i<n;i++){const a=i*3;let x=MID[a],y=MID[a+1],z=MID[a+2];if(z<z0||z>z1||x<x0||x>x1||y<y0||y>y1)continue;
      const j=i*4,A=ml[j],B=ml[j+1],C=ml[j+2],D=ml[j+3];x=(p[A]+p[B]+p[C]+p[D])*.25;y=(p[A+1]+p[B+1]+p[C+1]+p[D+1])*.25;z=(p[A+2]+p[B+2]+p[C+2]+p[D+2])*.25;/* its neighbours may have moved it already */
      let t=((x-ax)*dx+(y-ay)*dy+(z-az)*dz)*dd;t=t<0?0:t>1?1:t;const X=ax+dx*t,Y=ay+dy*t,Z=az+dz*t,vx=x-X,vy=y-Y,vz=z-Z,l2=vx*vx+vy*vy+vz*vz;if(l2>=R*R)continue;
      let ox,oy,oz;if(sk){const u=X-f[9],v=Y-f[10],e=Z-f[11],h=(u*f[6]+v*f[7]+e*f[8])*fk;ox=u-f[6]*h;oy=v-f[7]*h;oz=e-f[8]*h}else{ox=-f[3];oy=-f[4];oz=-f[5]}
      const ol=sqrt(ox*ox+oy*oy+oz*oz),d=ol>1e-5?(vx*ox+vy*oy+vz*oz)/ol:1,l=sqrt(l2),w=mg[i];let gx,gy,gz;
      if(mine&&d<0&&ol>.04){const e=Math.min(R,R*.35-d)/ol*w;gx=ox*e;gy=oy*e;gz=oz*e}else if(l>1e-5){const e=(R-l)/l*w;gx=vx*e;gy=vy*e;gz=vz*e}else continue;
      if(sk){const h=(gx*f[6]+gy*f[7]+gz*f[8])*fk;if(h>0){gx-=f[6]*h*0;gy-=f[7]*h*0;gz-=f[8]*h*0}}/* out, not up: a knee does not carry the hem */
      const e=ml[j]===ml[j+2]?2:4;for(let k=0;k<e;k++)if(mf[j+k]){const c=ml[j+k];p[c]+=gx;p[c+1]+=gy;p[c+2]+=gz;q0[c]+=gx*0.9;q0[c+1]+=gy*0.9;q0[c+2]+=gz*0.9}}}}
function lie(T,p,f0,f1,sT,st,kk,bk){const ml=T.ml||middles(T),mg=T.mg,mf=T.mf;for(let i=0;i<mg.length;i++){const j=i*4,A=ml[j],B=ml[j+1],C=ml[j+2],D=ml[j+3],w=mg[i],e=A===C?2:4;for(let h=0;h<2;h++){const x=(p[A]+p[B]+p[C]+p[D])*.25,y=(p[A+1]+p[B+1]+p[C+1]+p[D+1])*.25,z=(p[A+2]+p[B+2]+p[C+2]+p[D+2])*.25;if(h?!sT||!over(x,y,z,f0,sT,kk,bk):!back(x,y,z,f1,st,kk,bk))continue;for(let k=0;k<e;k++)if(mf[j+k]){const c=ml[j+k];p[c]+=OV[0]*w;p[c+1]+=OV[1]*w;p[c+2]+=OV[2]*w}}}}
/* a shaft that has gone through a cloak: the near side of the cloth is swept past it, as an arm and a spear sweep it back */
const SHF=[];
function shafts(m){SHF.length=0;const E=typeof Solid!=="undefined"?Solid.EXT:null;if(!E||m.dead)return;for(const e of F.men){if(e.dead||!E[e.w]||e.shoots)continue;const x=e.x-m.x,y=e.y-m.y;if(x*x+y*y>6)continue;const M=e.M,a=E[e.w];SHF.push([M[177]+M[171]*a[0],M[178]+M[172]*a[0],M[179]+M[173]*a[0],M[177]+M[171]*a[1],M[178]+M[172]*a[1],M[179]+M[173]*a[1]])}}
/* a shaft across a skirt presses the cloth in, or lies on it: no cloth stays outside a shaft that is outside the legs */
function press(P,f,k){const T=P.T,p=P.p,W=T.w,kk=1/(k*k);for(const s of SHF){const ux=s[0]-f[9],uy=s[1]-f[10],uz=s[2]-f[11],dx=s[3]-s[0],dy=s[4]-s[1],dz=s[5]-s[2];
  const a=(ux*f[0]+uy*f[1]+uz*f[2])*kk,b=(ux*f[3]+uy*f[4]+uz*f[5])*kk,c=(ux*f[6]+uy*f[7]+uz*f[8])*kk,A=(dx*f[0]+dy*f[1]+dz*f[2])*kk,B=(dx*f[3]+dy*f[4]+dz*f[5])*kk,C=(dx*f[6]+dy*f[7]+dz*f[8])*kk,e=A*A+B*B;if(e<1e-6)continue;let t=-(a*A+b*B)/e;t=t<0?0:t>1?1:t;
  const x=a+A*t,y=b+B*t,z=c+C*t,l=sqrt(x*x+y*y);if(l>.62||l<.10||z>.12||z<-.75)continue;const nx=x/l,ny=y/l;
  for(let i=0;i<T.n;i++){if(!W[i])continue;const j=i*3,qx=p[j]-f[9],qy=p[j+1]-f[10],qz=p[j+2]-f[11],mx=(qx*f[0]+qy*f[1]+qz*f[2])*kk,my=(qx*f[3]+qy*f[4]+qz*f[5])*kk,mz=(qx*f[6]+qy*f[7]+qz*f[8])*kk,o=mx*nx+my*ny-l+.02;if(o<=0||o>.40)continue;
    /* the place on the shaft beside this point */let v=((mx-a)*A+(my-b)*B+(mz-c)*C)/(e+C*C);if(v<-.05||v>1.05)continue;v=v<0?0:v>1?1:v;const h=Math.abs(mz-c-C*v);if(h>.24)continue;const g=-o*(h<.12?1:2-h/.12);p[j]+=(f[0]*nx+f[3]*ny)*g;p[j+1]+=(f[1]*nx+f[4]*ny)*g;p[j+2]+=(f[2]*nx+f[5]*ny)*g}}}
function sweep(P,f,k){const T=P.T,p=P.p,W=T.w,nc=T.nc,nr=T.nr;for(const s of SHF){const dx=s[3]-s[0],dy=s[4]-s[1],dz=s[5]-s[2],L=sqrt(dx*dx+dy*dy+dz*dz);let hr=-1,hc=0,ht=0;
  for(let r=0;r<nr-1&&hr<0;r++)for(let c=0;c<nc-1&&hr<0;c++)for(let h=0;h<2;h++){const A=(h?r*nc+c+1:r*nc+c)*3,B=(h?(r+1)*nc+c+1:r*nc+c+1)*3,C=((r+1)*nc+c)*3,ex=p[B]-p[A],ey=p[B+1]-p[A+1],ez=p[B+2]-p[A+2],gx=p[C]-p[A],gy=p[C+1]-p[A+1],gz=p[C+2]-p[A+2],qx=dy*gz-dz*gy,qy=dz*gx-dx*gz,qz=dx*gy-dy*gx,D=ex*qx+ey*qy+ez*qz;if(D<1e-9&&D>-1e-9)continue;
    const sx=s[0]-p[A],sy=s[1]-p[A+1],sz=s[2]-p[A+2],u=(sx*qx+sy*qy+sz*qz)/D;if(u<0||u>1)continue;const wx=sy*ez-sz*ey,wy=sz*ex-sx*ez,wz=sx*ey-sy*ex,v=(dx*wx+dy*wy+dz*wz)/D;if(v<0||u+v>1)continue;const t=(gx*wx+gy*wy+gz*wz)/D;if(t<0||t>1)continue;hr=r;hc=c+(h?1-u*0-v:u);ht=t;break}
  if(hr<0)continue;const end=Math.min(ht,1-ht)*L;
  if(end<.28*k){/* only the tip or the pommel: the cloth lies over it */const g=(ht>.5?1:-1)*(end+.02)/L,c=Math.max(0,Math.min(nc-2,hc|0));for(let a=0;a<2;a++)for(let b=0;b<2;b++){const i=(hr+a)*nc+c+b;if(W[i]){p[i*3]+=dx*g;p[i*3+1]+=dy*g;p[i*3+2]+=dz*g}}continue}
  /* the upright plane the shaft lies in: the cloth on its short side comes across */
  let nx=dy*f[8]-dz*f[7],ny=dz*f[6]-dx*f[8],nz=dx*f[7]-dy*f[6];const nl=sqrt(nx*nx+ny*ny+nz*nz);if(nl<.15*L)continue;nx/=nl;ny/=nl;nz/=nl;const right=hc>(nc-1)/2;const at=i=>(p[i*3]-s[0])*nx+(p[i*3+1]-s[1])*ny+(p[i*3+2]-s[2])*nz,mid=at(hr*nc+(right?0:nc-1)),sg=mid<0?-1:1;
  for(let r=1;r<nr;r++)for(let c=0;c<nc;c++){const i=r*nc+c,e=at(i)*sg-.02;if(e<0&&-e<.42*k){const j=i*3;p[j]-=nx*sg*e;p[j+1]-=ny*sg*e;p[j+2]-=nz*sg*e}}}}
/* push point i out of capsules c0..c1-1 (0 torso, 1-2 thighs, 3-4 shins) */
function capPush(p,i,c0,c1){for(let o=c0*7;o<c1*7;o+=7){const ax=CAP[o],ay=CAP[o+1],az=CAP[o+2],dx=CAP[o+3]-ax,dy=CAP[o+4]-ay,dz=CAP[o+5]-az,r=CAP[o+6];let px=p[i]-ax,py=p[i+1]-ay,pz=p[i+2]-az;const dd=dx*dx+dy*dy+dz*dz;let t=dd>1e-9?(px*dx+py*dy+pz*dz)/dd:0;t=t<0?0:t>1?1:t;px-=dx*t;py-=dy*t;pz-=dz*t;const l2=px*px+py*py+pz*pz;if(l2<r*r&&l2>1e-12){const s=r/sqrt(l2)-1;p[i]+=px*s;p[i+1]+=py*s;p[i+2]+=pz*s}}}
/* wind: a light breeze that wanders, with gusts */
const wind=new Float32Array(3);function blow(T){const a=.785+.35*sin(T*.071)+.15*sin(T*.23),g=.65+.35*sin(T*.9+sin(T*.37)*2)+.2*sin(T*2.3);wind[0]=cos(a)*g;wind[1]=sin(a)*g}
const PN=new Float32Array(64*3);
/* one piece through one engine step of h seconds in n substeps; pins slide from last step's place to this step's */
function sim(P,m,h,n,bk,sk,f0,f1){const sT=m._cl&&m._cl.skT,ih=1/h,cs=Math.min(.5,P.T.cpl*h/n);const T=P.T,N=T.n,p=P.p,q=P.q,pp=P.pp,pc=P.pc,W=T.w,ia=T.ia,ib=T.ib,cp=T.cp,nk=T.nk,ta=T.ta,tl=T.tl,IT=K.it,s=h/n,dm=1-1.1*s,dead=m.dead,cd=T.cd*(dead?.6:1),wx=wind[0]*K.wind,wy=wind[1]*K.wind,g=-9.8*s*s,k=m.k||1,kk=1/(k*k),rm=T.rmin,c0=sk?1:0,shr=dead?.8*bk:bk;
  const cn=T.cdn||0;if(cn)for(let i=0;i<N;i++){nrm(T,p,i,tN);PN[i*3]=tN[0];PN[i*3+1]=tN[1];PN[i*3+2]=tN[2]}
  for(let u=0;u<n;u++){const a=(u+1)/n;
    for(let i=0,j=0;i<N;i++,j+=3){if(W[i]===0){p[j]=pp[j]+(pc[j]-pp[j])*a;p[j+1]=pp[j+1]+(pc[j+1]-pp[j+1])*a;p[j+2]=pp[j+2]+(pc[j+2]-pp[j+2])*a;continue}
      let vx=(p[j]-q[j])/s-wx,vy=(p[j+1]-q[j+1])/s-wy,vz=(p[j+2]-q[j+2])/s;const sp=sqrt(vx*vx+vy*vy+vz*vz);let e=1-cd*sp*s;e=e<.1?.1:e;vx*=e;vy*=e;vz*=e;
      if(cn){/* a sheet pushes air mostly face-on: drag along the normal; edge-on it slips through */const nx=PN[j],ny=PN[j+1],nz=PN[j+2],vn=vx*nx+vy*ny+vz*nz;let dn=cn*vn*(vn<0?-vn:vn)*s;if(dn>0?dn>vn:dn<vn)dn=vn*.9;vx-=nx*dn;vy-=ny*dn;vz-=nz*dn}
      vx+=wx;vy+=wy;{const A=ta[i];vx+=((pc[A]-pp[A])*ih-vx)*cs;vy+=((pc[A+1]-pp[A+1])*ih-vy)*cs;vz+=((pc[A+2]-pp[A+2])*ih-vz)*cs}vx*=dm;vy*=dm;vz*=dm;
      q[j]=p[j];q[j+1]=p[j+1];q[j+2]=p[j+2];p[j]+=vx*s;p[j+1]+=vy*s;p[j+2]+=vz*s+g}
    for(let it=0;it<IT;it++)for(let o=0,e=0;o<nk;o++,e+=6){const A=ia[o],B=ib[o],dx=p[B]-p[A],dy=p[B+1]-p[A+1],dz=p[B+2]-p[A+2],l2=dx*dx+dy*dy+dz*dz,lo=cp[e]*k,hi=cp[e+1]*k;let d;
      if(l2>hi*hi){const l=sqrt(l2);d=(l-hi)*cp[e+3]/l}else if(l2<lo*lo){if(l2<1e-14)continue;const l=sqrt(l2);d=(l-lo)*cp[e+2]/l}else continue;const da=d*cp[e+4],db=d*cp[e+5];p[A]+=dx*da;p[A+1]+=dy*da;p[A+2]+=dz*da;p[B]-=dx*db;p[B+1]-=dy*db;p[B+2]-=dz*db}
    for(let i=0,j=0;i<N;i++,j+=3){if(W[i]===0)continue;
      {const A=ta[i],dx=p[j]-p[A],dy=p[j+1]-p[A+1],dz=p[j+2]-p[A+2],l2=dx*dx+dy*dy+dz*dz,L=tl[i]*k;if(l2>L*L){const f=L/sqrt(l2);p[j]=p[A]+dx*f;p[j+1]=p[A+1]+dy*f;p[j+2]=p[A+2]+dz*f}}
      if(sk){/* outside the hips and mail: an ellipse in the pelvis frame per row, and never above the belt */const r=i/SC|0,ox=p[j]-f0[9],oy=p[j+1]-f0[10],oz=p[j+2]-f0[11],lx=(ox*f0[0]+oy*f0[1]+oz*f0[2])*kk,ly=(ox*f0[3]+oy*f0[4]+oz*f0[5])*kk,lz=(ox*f0[6]+oy*f0[7]+oz*f0[8])*kk,ax=rm[r*2]*shr,ay=rm[r*2+1]*shr,e2=lx*lx/(ax*ax)+ly*ly/(ay*ay);
        if(e2<1&&e2>1e-8){const sc=1/sqrt(e2)-1;p[j]+=(f0[0]*lx+f0[3]*ly)*sc;p[j+1]+=(f0[1]*lx+f0[4]*ly)*sc;p[j+2]+=(f0[2]*lx+f0[5]*ly)*sc}
        if(lz>ZTOP){const dz=lz-ZTOP;p[j]-=f0[6]*dz;p[j+1]-=f0[7]*dz;p[j+2]-=f0[8]*dz}}
      else{/* a cloak stays behind the chest and below the shoulders: it may swing out to the sides, not over them */const ox=p[j]-f1[9],oy=p[j+1]-f1[10],oz=p[j+2]-f1[11],lx=(ox*f1[0]+oy*f1[1]+oz*f1[2])*kk,ly=(ox*f1[3]+oy*f1[4]+oz*f1[5])*kk,lz=(ox*f1[6]+oy*f1[7]+oz*f1[8])*kk,ax=lx<0?-lx:lx,ym=-.05+.6*(ax>.2?ax-.2:0),dy=ly>ym?ym-ly:0,dz=lz>.46?.46-lz:0;
        if(dy||dz){p[j]+=f1[3]*dy+f1[6]*dz;p[j+1]+=f1[4]*dy+f1[7]*dz;p[j+2]+=f1[5]*dy+f1[8]*dz}
        if(i>=CC&&back(p[j],p[j+1],p[j+2],f1,m.st,kk,bk)){p[j]+=OV[0];p[j+1]+=OV[1];p[j+2]+=OV[2]}
        if(skOn&&sT&&over(p[j],p[j+1],p[j+2],f0,sT,kk,bk)){p[j]+=OV[0];p[j+1]+=OV[1];p[j+2]+=OV[2]}}
      if(sk)capPush(p,j,1,3);else{const r=i/CC|0;capPush(p,j,0,r<2?1:r<4?3:5);capPush(p,j,5,CN)}if(p[j+2]<.014){p[j+2]=.014;q[j]+=(p[j]-q[j])*.7;q[j+1]+=(p[j+1]-q[j+1])*.7;q[j+2]=p[j+2]}}
    if(!dead&&u===n-1){if(SHF.length&&!sk)sweep(P,f1,k);between(T,p,q,sk,sk?f0:f1);if(!sk)lie(T,p,f0,f1,skOn?sT:null,m.st,kk,bk);if(SHF.length&&sk){press(P,f0,k);for(let j=0;j<N*3;j+=3)if(W[j/3])capPush(p,j,1,3)}}}}
/* pins from the posed bones (all points on a fresh start) */
function pins(P,f,bk,all){const T=P.T,R=T.R,W=T.w;for(let i=0,j=0;i<T.n;i++,j+=3){if(W[i]===0){P.pp[j]=P.pc[j];P.pp[j+1]=P.pc[j+1];P.pp[j+2]=P.pc[j+2];toW(f,R[j]*bk,R[j+1]*bk,R[j+2],P.pc,j);if(all){P.pp[j]=P.p[j]=P.q[j]=P.pc[j];P.pp[j+1]=P.p[j+1]=P.q[j+1]=P.pc[j+1];P.pp[j+2]=P.p[j+2]=P.q[j+2]=P.pc[j+2]}}
  else if(all){toW(f,R[j]*bk,R[j+1]*bk,R[j+2],P.p,j);P.q[j]=P.p[j];P.q[j+1]=P.p[j+1];P.q[j+2]=P.p[j+2]}}}
function bad(P){const p=P.p;for(let i=0;i<p.length;i++)if(!(Math.abs(p[i])<1e4))return true;return false}
/* the skirt's current size per row, as a scale on its hanging ellipse, for the cloak to slide over */
const SKS=new Float32Array(SR*SC);let skOn=0;
function measure(P,f0,k){const T=P.T,p=P.p,kk=1/(k*k);skOn=1;for(let r=0;r<SR;r++)for(let c=0;c<SC;c++){const j=(r*SC+c)*3,ox=p[j]-f0[9],oy=p[j+1]-f0[10],oz=p[j+2]-f0[11],lx=(ox*f0[0]+oy*f0[1]+oz*f0[2])*kk/T.rmin[r*2],ly=(ox*f0[3]+oy*f0[4]+oz*f0[5])*kk/T.rmin[r*2+1];SKS[r*SC+c]=r?sqrt(lx*lx+ly*ly):1}
  for(let c=0;c<SC;c++){let z=0;for(let r=SR-1;r<SR;r++){const j=(r*SC+c)*3;z=((p[j]-f0[9])*f0[6]+(p[j+1]-f0[10])*f0[7]+(p[j+2]-f0[11])*f0[8])*kk}SKH[c]=z}}
/* a point of the cloak against his back: the same oval as in body.js, and the plates on it */
const BKX=[.185,.205,.225],BKY=[.155,.175,.195];
function back(x,y,z,f1,st,kk,bk){const qx=x-f1[9],qy=y-f1[10],qz=z-f1[11],mz=(qx*f1[6]+qy*f1[7]+qz*f1[8])*kk;if(mz<-.05||mz>.44)return false;const mx=(qx*f1[0]+qy*f1[1]+qz*f1[2])*kk,my=(qx*f1[3]+qy*f1[4]+qz*f1[5])*kk,g=mz>.34?1-(mz-.34)*3:1,ax=BKX[st]*bk*g,ay=(BKY[st]*bk+.02)*g,e2=mx*mx/(ax*ax)+my*my/(ay*ay);if(e2>=1||my>.02)return false;
  /* straight back, never round the side */const w=1-mx*mx/(ax*ax),d=-ay*sqrt(w>0?w:0)-my;if(d>=0)return false;OV[0]=f1[3]*d;OV[1]=f1[4]*d;OV[2]=f1[5]*d;return true}
/* a point of the cloak against the skirt under it, on that side of him and at that height: true if it must move, by OV */
const OV=[0,0,0],SKH=new Float32Array(SC);
function over(x,y,z,f0,sT,kk,bk){const qx=x-f0[9],qy=y-f0[10],qz=z-f0[11],mz=(qx*f0[6]+qy*f0[7]+qz*f0[8])*kk,z0=sT.R[2];if(mz>=z0)return false;
  const mx=(qx*f0[0]+qy*f0[1]+qz*f0[2])*kk,my=(qx*f0[3]+qy*f0[4]+qz*f0[5])*kk,R=sT.rmin;let a=Math.atan2(my/R[2*SR-1],mx/R[2*SR-2])/TAU*SC-.5;if(a<0)a+=SC;const c=(a|0)%SC,d=(c+1)%SC,v=a-(a|0),h=SKH[c]*(1-v)+SKH[d]*v;/* the hem hangs here */
  if(mz<h-.05)return false;let t=(z0-mz)/(z0-h)*(SR-1);t=t>SR-1?SR-1:t;const r=t|0,u=t-r,g=r<SR-1?r+1:r,s0=SKS[r*SC+c]*(1-v)+SKS[r*SC+d]*v,s1=SKS[g*SC+c]*(1-v)+SKS[g*SC+d]*v,s=s0*(1-u)+s1*u,ax=(R[r*2]*(1-u)+R[g*2]*u)*s+0.035,ay=(R[r*2+1]*(1-u)+R[g*2+1]*u)*s+0.035,e2=mx*mx/(ax*ax)+my*my/(ay*ay);
  if(e2>=1||e2<1e-8)return false;const xx=mx/ax;if(xx<0.95&&xx>-0.95){const d=-ay*sqrt(1-xx*xx)-my;if(d>=0)return false;OV[0]=f0[3]*d;OV[1]=f0[4]*d;OV[2]=f0[5]*d;return true}/* straight back: a cloak never comes round to the front */const q=1/sqrt(e2)-1;OV[0]=(f0[0]*mx+f0[3]*my)*q;OV[1]=(f0[1]*mx+f0[4]*my)*q;OV[2]=(f0[2]*mx+f0[5]*my)*q;return true}
function one(P,m,f,bk,sk,f0,f1,h,n){if(!P)return;const fresh=!P.go;pins(P,f,bk,fresh);P.go=1;if(!fresh){const dx=P.pc[0]-P.pp[0],dy=P.pc[1]-P.pp[1],dz=P.pc[2]-P.pp[2];if(dx*dx+dy*dy+dz*dz>1.4){pins(P,f,bk,1);return}}sim(P,m,h,n,bk,sk,f0,f1);if(bad(P)){P.go=0;pins(P,f,bk,1)}}
function stepMan(I,h){const m=I.m,bk=m.bk||1,n=Math.max(1,Math.min(4,Math.round(h*60*K.sub)));frame12(m,0,F0);frame12(m,1,F1);caps(m,I,F1);shafts(m);skOn=0;one(I.sk,m,F0,bk,1,F0,F1,h,n);if(I.sk.go)measure(I.sk,F0,m.k||1);I.skT=I.sk.T;one(I.ck,m,F1,bk,0,F0,F1,h,n)}
/* ---------------------------------------------------------------- who gets cloth */
const CND=[];
function choose(){const men=F.men,on=new Set();CND.length=0;
  if(K.on){if(camV){const ppm=camV.ppm/(camV.dpr||1);if(ppm>=K.ppm){const cx=camV.x,cy=camV.y,hw=(camV.w/camV.ppm)*.5+1.5,hh=(camV.h/camV.ppm)/Math.max(.3,sin(camV.pitch))*.5+1.5,C=cos(camV.yaw),S=sin(camV.yaw);
      for(const m of men){if(!(m.row>=0)||m.z<-.05)continue;const dx=m.x-cx,dy=m.y-cy,sx=dx*C-dy*S,sy=dx*S+dy*C;if(Math.abs(sx)>hw||Math.abs(sy)>hh)continue;let d=dx*dx+dy*dy;if(m.see)d+=6;if(m.dead&&F.T-m.t0>K.keep+2)d+=4;if(m._cl&&m._cl.on)d-=1.5;CND.push([d,m])}}}
    else for(const m of men)if(m.duel||m.dead&&m._cl&&m._cl.on&&F.T-m.t0<K.keep+1)CND.push([m.duel?0:1,m]);
    CND.sort((a,b)=>a[0]-b[0]);const mx=Math.max(K.min,Math.min(K.max,Math.floor(K.budget/ema)));for(let i=0;i<CND.length&&i<mx;i++)on.add(inst(CND[i][1]))}
  const live=new Set(men);for(let i=ACT.length;i--;){const I=ACT[i];if(!on.has(I)||!live.has(I.m)||I.m._cl!==I){I.on=0;free(I);if(I.ck)I.ck.go=0;I.sk.go=0;ACT.splice(i,1)}}
  for(const I of on)if(!I.on){if(PAGE&&!grab(I))continue;I.on=1;I.fz=0;ACT.push(I)}}
function step(h){if(!K.on&&!ACT.length)return;const t0=clock();blow(F.T);if(stepN++%6===0)choose();simN=0;
  for(const I of ACT){const m=I.m;if(I.fz)continue;if(m.dead&&F.T-m.t0>K.keep){/* lying still: stop working, keep drawing */let v=0;for(const P of[I.ck,I.sk])if(P)for(let i=0;i<P.p.length;i++){const d=Math.abs(P.p[i]-P.q[i]);if(d>v)v=d}if(v<.0015||F.T-m.t0>K.keep+2.5){I.fz=1;I.fzz=m.z||0;continue}}stepMan(I,h);simN++}
  const t1=clock();if(simN)ema+=((t1-t0)/simN-ema)*.03;if(PAGE&&K.ban)for(const b of BAN.values())if(b.ok&&F.T-b.seen<1.5)simBan(b,h);
  const t2=clock();spent+=t2-t0;spB+=t2-t1;steps++}
/* ---------------------------------------------------------------- drawing (page only) */
const SLOTS=20,OFF={ck:0,sk:RCk*2,tb:RCk*2+RSk*2},NV=OFF.tb+48,SL=[],code=m=>{const L=m.look||{};return(L.pat||0)+8*(L.shd||0)+(L.war?64:0)};
function b64(u8){let s='';for(let i=0;i<u8.length;i+=8192)s+=String.fromCharCode.apply(null,u8.subarray(i,i+8192));return btoa(s)}
/* a paint.js mesh whose vertex buffer we keep: catch the first buffer addMesh makes */
function liveMesh(name,nv,idx,s){const gl=Paint.gl,got=[],ocb=gl.createBuffer;gl.createBuffer=function(){const b=ocb.call(gl);got.push(b);return b};
  try{Paint.addMesh(name,{v:b64(new Uint8Array(nv*28)),i:b64(new Uint8Array(new Uint16Array(idx).buffer)),n:nv,t:idx.length,s,w:2})}finally{delete gl.createBuffer;if(gl.createBuffer!==ocb)gl.createBuffer=ocb}
  const buf=new ArrayBuffer(nv*28);return{name,vb:got[0],buf,i16:new Int16Array(buf),i8:new Int8Array(buf),u8:new Uint8Array(buf),nv,s,used:null}}
function slots(){if(SL.length||!Paint.gl)return;const I=[],sides=(tri,o,n)=>{for(let k=0;k<tri.length;k+=3){I.push(tri[k]+o,tri[k+1]+o,tri[k+2]+o,tri[k]+o+n,tri[k+2]+o+n,tri[k+1]+o+n)}};
  sides(CLOAK[0].gtri,OFF.ck,RCk);sides(SKIRT[0].gtri,OFF.sk,RSk);const ft=[];for(let f=0;f<2;f++)for(let r=0;r<3;r++)for(let c=0;c<2;c++){const a=f*12+r*3+c;ft.push(a,a+3,a+1,a+3,a+4,a+1)}sides(ft,OFF.tb,24);
  for(let i=0;i<SLOTS;i++)SL.push(liveMesh('x_cloth'+i,NV,I,2.5));for(let i=0;i<12;i++)BS.push(liveMesh('bnr'+i,BANT.n*2,banTri(),5))}
function grab(I){if(I.slot>=0)return true;slots();for(let i=0;i<SL.length;i++)if(!SL[i].used){SL[i].used=I;I.slot=i;I.dirty=1;return true}return false}
function free(I){if(I.slot>=0&&SL[I.slot]&&SL[I.slot].used===I)SL[I.slot].used=null;I.slot=-1}
/* the fixed attributes of a slot: material, ao, bone, weight */
function dress(S,I){const u8=S.u8,setv=(v,mat,ao,bone)=>{const o=v*28;u8[o+6]=mat;u8[o+7]=ao;u8[o+20]=bone;u8[o+21]=u8[o+22]=u8[o+23]=0;u8[o+24]=255;u8[o+25]=u8[o+26]=u8[o+27]=0};
  const C=CLOAK[I.st],Sk=SKIRT[I.st];for(let i=0;i<RCk;i++){const r=i/C.RC|0;setv(OFF.ck+i,11,r<1?140:r<3?185:215,1);setv(OFF.ck+RCk+i,11,C.aoIn,1)}for(let i=0;i<RSk;i++){const r=i/Sk.RC|0;setv(OFF.sk+i,Sk.mat,r<1?170:r<2?205:228,0);setv(OFF.sk+RSk+i,Sk.mat,Sk.aoIn,0)}
  for(let i=0;i<24;i++){setv(OFF.tb+i,3,i%12<3?185:228,0);setv(OFF.tb+24+i,3,120,0)}I.dirty=0}
const Ai=new Float32Array(12),tN=new Float32Array(3);
/* inverse of the skin matrix of bone b on row r: world -> bind */
function inv(row,b){const B=Paint.bones,o=row*Body.RW+b*12,a=B[o],c=B[o+1],d=B[o+2],e=B[o+4],f=B[o+5],g=B[o+6],h=B[o+8],i=B[o+9],j=B[o+10];
  const A=f*j-g*i,Bc=-(e*j-g*h),C=e*i-f*h,det=a*A+c*Bc+d*C;if(!(Math.abs(det)>1e-9))return false;const k=1/det;
  Ai[0]=A*k;Ai[1]=-(c*j-d*i)*k;Ai[2]=(c*g-d*f)*k;Ai[3]=Bc*k;Ai[4]=(a*j-d*h)*k;Ai[5]=-(a*g-d*e)*k;Ai[6]=C*k;Ai[7]=-(a*i-c*h)*k;Ai[8]=(a*f-c*e)*k;Ai[9]=B[o+3];Ai[10]=B[o+7];Ai[11]=B[o+11];return true}
const cl16=v=>v>32767?32767:v<-32767?-32767:v;
function wv(S,v,x,y,z,nx,ny,nz,k16){const o=v*14,X=x-Ai[9],Y=y-Ai[10],Z=z-Ai[11];S.i16[o]=cl16((Ai[0]*X+Ai[1]*Y+Ai[2]*Z)*k16);S.i16[o+1]=cl16((Ai[3]*X+Ai[4]*Y+Ai[5]*Z)*k16);S.i16[o+2]=cl16((Ai[6]*X+Ai[7]*Y+Ai[8]*Z)*k16);
  const a=Ai[0]*nx+Ai[1]*ny+Ai[2]*nz,b=Ai[3]*nx+Ai[4]*ny+Ai[5]*nz,c=Ai[6]*nx+Ai[7]*ny+Ai[8]*nz,l=127/(sqrt(a*a+b*b+c*c)||1),q=v*28;S.i8[q+8]=a*l;S.i8[q+9]=b*l;S.i8[q+10]=c*l}
function zero(S,v0,n){for(let v=v0;v<v0+n;v++){const o=v*14;S.i16[o]=S.i16[o+1]=S.i16[o+2]=0}}
/* drawn sheet: refined grid, pleats along the normal (deep where the cloth is bunched, nearly flat where it is pulled taut,
   none at the pins), then both faces a few millimetres apart. Pleat depth varies by column so the folds are not a comb. */
const GA=new Float32Array(400*3),GB=new Float32Array(400*3),GT=new Float32Array(400*3),HS=[.9,.55,1,.7,.85,.6,1,.75,.95,.65,.8,.5];
function gn(T,G,i,g){return nrm(T,G,i,g)}
function sheet(S,P,o,b,row,dz,k,k16,seed){const T=P&&P.T,n=T?T.RN:0;if(!P||!P.go||!inv(row,b)){if(T)zero(S,o,n*2);return}const p=P.p,th=T.th*k,Gt=T.G,RC=T.RC,sh=(seed*11|0),pa=T.pl*k;
  refine(T,p,GA,GT);
  for(let i=0,j=0;i<n;i++,j+=3){const r=i/RC|0,c=i-r*RC;gn(Gt,GA,i,tN);const a=r*RC+(T.wrap?(c+1)%RC:Math.min(RC-1,c+1)),bb=r*RC+(T.wrap?(c+RC-1)%RC:Math.max(0,c-1)),ux=GA[a*3]-GA[bb*3],uy=GA[a*3+1]-GA[bb*3+1],uz=GA[a*3+2]-GA[bb*3+2],ul=sqrt(ux*ux+uy*uy+uz*uz);
    let bu=1.55-ul/(T.grw[i]*k);bu=bu<.15?.15:bu>1?1:bu;const edge=!T.wrap&&(c===0||c===RC-1)?.4:1,d=pa*bu*edge*Math.min(1,r/(T.RR-1)*1.6)*(c%2?1:0)*HS[((c>>1)+sh)%12];
    GB[j]=GA[j]+tN[0]*d;GB[j+1]=GA[j+1]+tN[1]*d;GB[j+2]=GA[j+2]+tN[2]*d}
  for(let i=0,j=0;i<n;i++,j+=3){gn(Gt,GB,i,tN);const x=GB[j],y=GB[j+1],z=GB[j+2]+dz,a=tN[0],b_=tN[1],c=tN[2];wv(S,o+i,x+a*th,y+b_*th,z+c*th,a,b_,c,k16);wv(S,o+n+i,x-a*th,y-b_*th,z-c*th,-a,-b_,-c,k16)}}
function fill(I){const S=SL[I.slot],m=I.m,row=m.row,k=m.k||1,k16=32767/S.s,dz=I.fz?(m.z||0)-I.fzz:0;if(I.dirty)dress(S,I);
  if(I.ck)sheet(S,I.ck,OFF.ck,1,row,dz,k,k16,m.seed);else zero(S,OFF.ck,RCk*2);sheet(S,I.sk,OFF.sk,0,row,dz,k,k16,m.seed);
  /* tabard flaps: the skirt's front and back columns, lifted 2 cm, ending a little above its hem */
  if(I.tab&&I.sk.go&&inv(row,0)){const P=I.sk,T=P.T,p=P.p,lift=.022*k;for(let f=0;f<2;f++){const cs=TABC[f];for(let r=0;r<4;r++)for(let c=0;c<3;c++){const t=r?.88:1,i=r*SC+cs[c],j=i*3,u=(r?r-1:0)*SC+cs[c],ju=u*3;nrm(T,p,i,tN);
      const x=p[ju]+(p[j]-p[ju])*t,y=p[ju+1]+(p[j+1]-p[ju+1])*t,z=p[ju+2]+(p[j+2]-p[ju+2])*t+dz,l=lift*(r?1:.3),v=f*12+r*3+c;
      wv(S,OFF.tb+v,x+tN[0]*l,y+tN[1]*l,z+tN[2]*l,tN[0],tN[1],tN[2],k16);wv(S,OFF.tb+24+v,x+tN[0]*(l-.008),y+tN[1]*(l-.008),z+tN[2]*(l-.008),-tN[0],-tN[1],-tN[2],k16)}}}else zero(S,OFF.tb,48);
  const gl=Paint.gl;gl.bindBuffer(gl.ARRAY_BUFFER,S.vb);gl.bufferSubData(gl.ARRAY_BUFFER,0,S.u8)}
/* ---------------------------------------------------------------- banners: the flags on poles in the band, skirmish and battle fields */
const BAN=new Map(),BS=[],BC=8,BR=6,BW=1.35,BH=1.25,BZ=3.8;
function banTri(){const t=[],n=BC*BR;for(let r=0;r<BR-1;r++)for(let c=0;c<BC-1;c++){const a=r*BC+c,b=a+1,e=a+BC,f=e+1;t.push(a,e,b,e,f,b,a+n,b+n,e+n,e+n,b+n,f+n)}return t}
const BANT=(()=>{const T=mk(BC,BR,0,(c,r)=>[c/(BC-1)*BW,0,BZ-r/(BR-1)*BH]);T.pin.fill(0);for(let r=0;r<BR;r++)T.pin[r*BC]=1;
  for(let r=0;r<BR;r++)for(let c=0;c<BC;c++){const i=r*BC+c;if(c<BC-1)T.add(i,i+1,1,1);if(r<BR-1)T.add(i,i+BC,1,1);if(c<BC-1&&r<BR-1){if((c+r)%2)T.add(i,i+BC+1,.5,.5);else T.add(i+1,i+BC,.5,.5)}if(c<BC-2)T.add(i,i+2,.2,.2)}
  T.sg=1;return pack(T,0)})();
function banner(x,y,rot,team,seed){const key=Math.round(x*10)+','+Math.round(y*10);let b=BAN.get(key);if(!b){b={key,x,y,team,seed,p:new Float32Array(BANT.n*3),q:new Float32Array(BANT.n*3),seen:F.T,ph:seed*9};
    const R=BANT.R,c=cos(rot),s=sin(rot);for(let i=0;i<BANT.n;i++){const j=i*3;b.p[j]=x+c*R[j];b.p[j+1]=y+s*R[j];b.p[j+2]=R[j+2]}b.q.set(b.p);BAN.set(key,b)}b.seen=F.T;b.team=team;b.seed=seed;return b}
/* a banner is worked only while it is on screen */
function seen(b){const V=camV;if(!V)return true;const C=cos(V.yaw),S=sin(V.yaw),dx=b.x-V.x,dy=b.y-V.y,sx=dx*C-dy*S,sy=(dx*S+dy*C)*sin(V.pitch)+3*cos(V.pitch);return Math.abs(sx)<V.w/V.ppm*.5+2&&Math.abs(sy)<V.h/V.ppm*.5+4}
const BN=new Float32Array(48*3),BL=[];
/* which banners are worked: the few nearest the middle of the view, only when they are big enough to see it; the rest keep
   paint.js's own waving flag */
function banPick(){const V=camV;BL.length=0;for(const b of BAN.values()){b.ok=0;if(V&&V.ppm/(V.dpr||1)>=K.banPpm&&F.T-b.seen<.5&&seen(b))BL.push([(b.x-V.x)**2+(b.y-V.y)**2,b])}BL.sort((a,b)=>a[0]-b[0]);for(let i=0;i<BL.length&&i<K.banMax;i++)BL[i][1].ok=1}
function simBan(b,h){const T=BANT,N=T.n,p=b.p,q=b.q,ia=T.ia,ib=T.ib,cp=T.cp,nk=T.nk,n=Math.max(1,Math.min(3,Math.round(h*60))),s=h/n,g=-9.8*s*s,wl=Math.hypot(wind[0],wind[1])||1,ws=3.4+1.4*sin(F.T*.5+b.ph)+.8*sin(F.T*1.7+b.ph*2),wx=wind[0]/wl*ws,wy=wind[1]/wl*ws,d=1-.6*s;
  for(let i=0;i<N;i++){nrm(T,p,i,tN);BN[i*3]=tN[0];BN[i*3+1]=tN[1];BN[i*3+2]=tN[2]}
  for(let u=0;u<n;u++){for(let i=0,j=0;i<N;i++,j+=3){if(T.w[i]===0){p[j]=q[j]=b.x;p[j+1]=q[j+1]=b.y;p[j+2]=q[j+2]=BZ-(i/BC|0)/(BR-1)*BH;continue}
      tN[0]=BN[j];tN[1]=BN[j+1];tN[2]=BN[j+2];const vx=(p[j]-q[j])/s,vy=(p[j+1]-q[j+1])/s,vz=(p[j+2]-q[j+2])/s,rx=wx-vx,ry=wy-vy,rz=-vz,vn=rx*tN[0]+ry*tN[1]+rz*tN[2],col=(i%BC)/(BC-1);
      const fl=1.6*col*sin(col*5.5-F.T*7.5+b.ph+(i/BC|0)*.6),fn=vn*Math.abs(vn)*1.1+fl*ws*.55,ax=tN[0]*fn+rx*.35,ay=tN[1]*fn+ry*.35,az=tN[2]*fn+rz*.35;
      q[j]=p[j];q[j+1]=p[j+1];q[j+2]=p[j+2];p[j]+=(vx*d+ax*s)*s;p[j+1]+=(vy*d+ay*s)*s;p[j+2]+=(vz*d+az*s)*s+g}
    for(let it=0;it<2;it++)for(let o=0,e=0;o<nk;o++,e+=6){const A=ia[o],B=ib[o],dx=p[B]-p[A],dy=p[B+1]-p[A+1],dz=p[B+2]-p[A+2],l=sqrt(dx*dx+dy*dy+dz*dz);if(l<1e-7)continue;const lo=cp[e],dd=(l-lo)*(l>lo?cp[e+3]:cp[e+2])/l,da=dd*cp[e+4],db=dd*cp[e+5];p[A]+=dx*da;p[A+1]+=dy*da;p[A+2]+=dz*da;p[B]-=dx*db;p[B+1]-=dy*db;p[B+2]-=dz*db}
    for(let j=2;j<N*3;j+=3)if(p[j]<.02)p[j]=.02}
  for(let i=0;i<p.length;i++)if(!(Math.abs(p[i])<1e4)){BAN.delete(b.key);return}}
let banUsed=0;function drawBan(b){if(banUsed>=BS.length)return;const S=BS[banUsed++],T=BANT,n=T.n,p=b.p,R=T.R,k16=32767/S.s;
  for(let i=0,j=0;i<n;i++,j+=3){nrm(T,p,i,tN);const x=p[j]-b.x,y=p[j+1]-b.y,z=p[j+2],u=R[j]/BW-.5,v=.5-(BZ-R[j+2])/BH;
    for(let sd=0;sd<2;sd++){const g=sd?-1:1,oo=(i+sd*n)*14,qb=oo*2;S.i16[oo]=(x+tN[0]*.008*g)*k16;S.i16[oo+1]=(y+tN[1]*.008*g)*k16;S.i16[oo+2]=(z+tN[2]*.008*g)*k16;S.i8[qb+8]=tN[0]*127*g;S.i8[qb+9]=tN[1]*127*g;S.i8[qb+10]=tN[2]*127*g;S.u8[qb+6]=24;S.u8[qb+7]=235;S.i16[oo+6]=u/4*32767;S.i16[oo+7]=v/4*32767;S.i16[oo+8]=0;S.u8[qb+24]=255}}
  const gl=Paint.gl;gl.bindBuffer(gl.ARRAY_BUFFER,S.vb);gl.bufferSubData(gl.ARRAY_BUFFER,0,S.u8);Paint.put(S.name,b.x,b.y,0,1,b.team,b.seed,0,0)}
/* ---------------------------------------------------------------- hooks */
const oStep=F.step;F.step=dt=>{const t0=F.T;oStep(dt);const h=F.T-t0;if(h>0&&h<.2)step(h)};
if(PAGE){
  /* cut copies: bodies without the skirt below the belt, the tabard without its flaps, the flag without its cloth */
  const CUT={man0:[[25],ZCUT],man1:[[3],ZCUT],man2:[[3,27],ZCUT],x_tabard:[[3,27],1.0],flag:[[24],99]},RED={};
  function cut(j,mats,zc){const v=Uint8Array.from(atob(j.v),c=>c.charCodeAt(0)),dv=new DataView(v.buffer),ib=Uint8Array.from(atob(j.i),c=>c.charCodeAt(0)),w=j.w===4?4:2,I=w===4?new Uint32Array(ib.buffer):new Uint16Array(ib.buffer),out=[],zs=j.s/32767;
    const low=k=>mats.includes(v[k*28+6])&&dv.getInt16(k*28+4,true)*zs<zc;for(let t=0;t<j.t;t+=3){const a=I[t],b=I[t+1],c=I[t+2];if(low(a)&&low(b)&&low(c))continue;out.push(a,b,c)}
    const O=w===4?new Uint32Array(out):new Uint16Array(out);return{...j,i:b64(new Uint8Array(O.buffer)),t:out.length}}
  const oAdd=Paint.addMesh;Paint.addMesh=(n,j,turn)=>{hookDraw();const r=oAdd(n,j,turn),base=n.replace(/_(near|far)$/,''),cu=CUT[base];
    if(cu&&j&&j.v&&j.i){try{const nn=base==='flag'?'flagpole':n.replace(base,base==='x_tabard'?'x_tabardc':base.replace('man','manc'));oAdd(nn,cut(j,cu[0],cu[1]),turn);RED[n]=nn}catch(e){console.warn('cloth: cut',n,e)}}return r};
  /* draw.js may load after this file: wrap Draw.man as soon as it exists (meshes are added through it before anything is drawn) */
  let CUR=null,fid=0,hooked=0;function hookDraw(){if(hooked||typeof Draw==='undefined')return;hooked=1;const oMan=Draw.man;Draw.man=(m,i,near)=>{m._dw=fid;const I=m._cl;CUR=I&&I.on&&I.slot>=0?I:null;try{return oMan(m,i,near)}finally{CUR=null}}}hookDraw();
  const oPut=Paint.put;Paint.put=(n,a0,a1,a2,a3,b0,b1,b2,b3)=>{if(CUR!==null){if(CUR.ck&&(n==='x_cloak_near'||n==='x_cloak_far'))return;const r=RED[n];if(r!==undefined)n=r}
    else if(n==='flag'&&K.ban&&RED.flag){const b=banner(a0,a1,a2,b0,b1);if(b.ok){b.drawn=1;n='flagpole'}}return oPut(n,a0,a1,a2,a3,b0,b1,b2,b3)};
  const oFrame=Paint.frame;Paint.frame=(V,n,t)=>{hookDraw();camV=hooked?V:null;banUsed=0;try{for(const I of ACT){const m=I.m;if(I.on&&I.slot>=0&&m._dw===fid&&m.row>=0&&m.row<n){fill(I);oPut(SL[I.slot].name,m.row,m.seed,code(m),m.scars,m.t,m.hue,m.grey,m.dents)}}
      for(const b of BAN.values())if(b.drawn){b.drawn=0;drawBan(b)}banPick()}catch(e){console.warn('cloth: draw',e);K.on=0}fid++;return oFrame(V,n,t)}}
return{K,ACT,BAN,wind,get active(){return ACT.length},get sims(){return simN},stats(){const r={steps,ms:steps?spent/steps:0,ban:steps?spB/steps:0,active:ACT.length,sim:simN};spent=spB=0;steps=0;return r}}})();
