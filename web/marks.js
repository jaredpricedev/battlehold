/* marks.js: a battlefield that keeps its scars.
   1. A persistent decal buffer: one WebGL2 texture over the play area (x -56..56, y -80..0, about 2.8 cm a texel) that the ground shader and the grass
      tufts sample. Stamps go into it once, when they happen, through one instanced draw per frame (and only on frames that have stamps). After that a mark costs nothing.
      Channels: R blood, G churned earth, B trampled and darkened ground, A boot prints. Stamps add; the ground shader turns the sums into
      hand-painted shapes with noisy thresholds, so edges stay crisp at any zoom.
   2. Marks made: every foot that lands (prints, harder in a fight: churned earth, a little trampling), the old short-lived blots (drained from Fight.blots),
      spatter where a blow lands, a pool under each man that dies and drag streaks while he slides, a dark patch where men fell.
   3. Dropped gear: a man's weapon and shield (or bow) leave his hands a moment after he dies, fall, and lie on the ground as static instances
      of the same gear meshes, drawn by the existing renderer in the same pass (they cast shadows, and the pass draws them with the men's own shader).
   Hooks: wraps PLUG.tick and PLUG.wound, wraps Fight.reset (Start again clears everything). Needs three tiny marked patches: paint.js (ground and tuft
   shaders sample the buffer, frame() binds it), main.js (Marks.draw puts the dropped gear into the frame), draw.js (a man whose gear has dropped does not draw it).
   Own random numbers: the fight's random stream is never touched. */
const Marks=(()=>{
const F=Fight,PLUG=F.PLUG,B=typeof Body!=='undefined'?Body:null;
const X0=-56,Y0=-80,WM=112,HM=80,PPM=(()=>{try{return matchMedia('(pointer:coarse)').matches||Math.min(screen.width,screen.height)<700?20:36}catch(e){return 36}})(),/*smaller buffer on phones: 14 MB instead of 46 MB*/TW=Math.round(WM*PPM),TH=Math.round(HM*PPM);
const CAP=24000,qa=new Float32Array(CAP*12);let nq=0,clr=true,dirty=false,mipT=0,on=true;
let sd=20240611;const rnd=()=>(sd=(Math.imul(sd,1664525)+1013904223)>>>0)/4294967296,rg=(a,b)=>a+(b-a)*rnd();
/* shapes: 0 splat with droplets, 1 round pool, 2 scuffed earth, 3 boot print, 4 soft trampled patch, 5 drag streak */
function stamp(shape,x,y,a,b,ang,r,g,bl,al){if(!(x>X0&&x<X0+WM&&y>Y0&&y<Y0+HM)||nq>=CAP)return;const o=nq++*12;qa[o]=x;qa[o+1]=y;qa[o+2]=a;qa[o+3]=b;qa[o+4]=ang;qa[o+5]=rnd()*50;qa[o+6]=shape;qa[o+7]=0;qa[o+8]=r;qa[o+9]=g;qa[o+10]=bl;qa[o+11]=al}
/* ---------------- the GPU side ---------------- */
let gl=null,tex=null,fbo=null,prog=null,vao=null,buf=null,up={};
const VS=`#version 300 es
precision highp float;layout(location=0)in vec4 iA;layout(location=1)in vec4 iB;layout(location=2)in vec4 iC;uniform vec4 uR;out vec2 q;flat out vec4 vB;flat out vec4 vC;
void main(){vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;q=c*1.3;vec2 p=q*iA.zw;float ca=cos(iB.x),sa=sin(iB.x);vec2 w=iA.xy+vec2(ca*p.x-sa*p.y,sa*p.x+ca*p.y);gl_Position=vec4((w-uR.xy)/uR.zw*2.-1.,0.,1.);vB=iB;vC=iC;}`;
const FS=`#version 300 es
precision highp float;in vec2 q;flat in vec4 vB;flat in vec4 vC;out vec4 o;
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
void main(){float s=vB.y,sh=vB.z,r=length(q),an=atan(q.y,q.x),m=0.;
 if(sh<.5){float e=.56+.16*sin(an*3.+s*17.)+.10*sin(an*7.+s*5.)+.20*(n2(q*2.5+s*9.)-.5);m=smoothstep(e,e*.2,r);
  for(int i=0;i<4;i++){float fi=float(i),aa=h2(vec2(s*7.+fi,1.3))*6.283,dd=.78+.42*h2(vec2(s*3.+fi,2.1)),rad=.045+.07*h2(vec2(s+fi,4.4));m=max(m,smoothstep(rad,rad*.3,length(q-dd*vec2(cos(aa),sin(aa))))*.9);}}
 else if(sh<1.5){float e=.78+.12*sin(an*2.+s*11.)+.10*sin(an*5.+s*3.)+.16*(n2(q*2.+s*5.)-.5);m=smoothstep(e,e*.4,r);}
 else if(sh<2.5){m=smoothstep(1.05,.30,r)*(.45+.9*n2(q*6.+s*7.))*(.8+.2*sin(q.x*16.+s*9.+n2(q*3.)*4.));}
 else if(sh<3.5){vec2 t=vec2((q.x-.30)/.72,q.y/.95),hl=vec2((q.x+.58)/.40,q.y/.70);m=max(smoothstep(1.,.76,length(t)),smoothstep(1.,.76,length(hl)));m*=smoothstep(.15,.5,.5+(n2(q*5.+s)-.5)*.9);}
 else if(sh<4.5){m=pow(max(0.,1.-r),1.5)*(.65+.7*n2(q*3.5+s*3.));}
 else{float w=mix(1.,.45,q.x*.5+.5);m=smoothstep(1.,.6,abs(q.x))*smoothstep(w,w*.25,abs(q.y))*(.55+.7*n2(vec2(q.x*5.,q.y*3.)+s*5.));}
 o=vC*m;}`;
function sh(t,s){const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(x));return x}
function init(){gl=Paint.gl;if(!gl)return false;
  try{const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,VS));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));prog=p;up.R=gl.getUniformLocation(p,'uR');
  const lv=1+Math.floor(Math.log2(Math.max(TW,TH)));tex=gl.createTexture();gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,tex);gl.texStorage2D(gl.TEXTURE_2D,lv,gl.RGBA8,TW,TH);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  const an=gl.getExtension('EXT_texture_filter_anisotropic');if(an)gl.texParameterf(gl.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,8);
  fbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('decal buffer incomplete');
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);vao=gl.createVertexArray();gl.bindVertexArray(vao);buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);for(let l=0;l<3;l++){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,4,gl.FLOAT,false,48,l*16);gl.vertexAttribDivisor(l,1)}gl.bindVertexArray(null);gl.activeTexture(gl.TEXTURE0);clr=true;return true}
  catch(e){console.error('marks: '+e.message);gl=null;on=false;return false}}
/* draw the queued stamps into the buffer: one instanced draw, only when there are stamps */
function flush(){if(!tex&&!init())return;
  if(clr){gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.viewport(0,0,TW,TH);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);clr=false;dirty=true}
  if(!nq)return;gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.viewport(0,0,TW,TH);gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
  gl.useProgram(prog);gl.uniform4f(up.R,X0,Y0,WM,HM);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,qa.subarray(0,nq*12),gl.DYNAMIC_DRAW);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,nq);
  gl.disable(gl.BLEND);gl.bindVertexArray(null);gl.bindFramebuffer(gl.FRAMEBUFFER,null);nq=0;dirty=true}
/* the ground and tuft shaders ask for the buffer each frame; mips are rebuilt at most twice a second, and only when zoomed out far enough to use them */
function bind(g,u,K){if(!on||!tex)return;g.activeTexture(g.TEXTURE7);g.bindTexture(g.TEXTURE_2D,tex);
  if(dirty&&K<44){const t=performance.now();if(t-mipT>450){g.generateMipmap(g.TEXTURE_2D);mipT=t;dirty=false}}
  g.uniform1i(u.uMk,7);g.uniform4f(u.uMkR,X0,Y0,WM,HM);g.uniform1f(u.uMkOn,1)}
/* shader text, injected by paint.js: declarations, ground use, tuft use */
const DECL=`uniform sampler2D uMk;uniform vec4 uMkR;uniform float uMkOn;`;
const GR=DECL+`
vec3 Mk(vec3 c,vec2 w){vec2 uv=(w-uMkR.xy)/uMkR.zw;if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.)return c;vec4 d=texture(uMk,uv);if(d.r+d.g+d.b+d.a<.004)return c;
 vec3 p=vec3(w,1.7);float f=smoothstep(30.,200.,uPx);
 float n=(ns(p*vec3(8.,8.,1.))-.5)*.34+(ns(p*vec3(27.,27.,3.))-.5)*.28+(ns(p*vec3(90.,90.,5.))-.5)*.22*f;
 float tm=smoothstep(.04,.95,d.b+n*.3);float L=dot(c,vec3(.3,.59,.11));c=mix(c,mix(c,vec3(L)*vec3(1.04,.90,.70)*.60,.62),tm*.82);
 float pm=smoothstep(.16,.32,d.a+n*.3);c=mix(c,c*vec3(.60,.52,.46),pm*.62);
 float gv=d.g+n*.55,cm=smoothstep(.26,.52,gv),rim=smoothstep(.16,.28,gv)*(1.-cm);
 vec3 e=mix(vec3(.23,.155,.095),vec3(.40,.29,.18),ns(p*vec3(21.,21.,2.9)));e*=.80+.40*ns(p*vec3(58.,58.,4.));e=mix(e,e*vec3(.62,.58,.56),smoothstep(.6,.9,gv)*.6);
 c=mix(c,c*.62,rim*.7);c=mix(c,e,cm*.88);
 float bv=d.r+n*.75,bm=smoothstep(.34,.42,bv),core=smoothstep(.60,.90,bv);vec3 bc=mix(vec3(.37,.078,.062),vec3(.19,.04,.04),core);bc=mix(bc,c*.5,.16);c=mix(c,bc,bm*.93);
 return c;}`;
const VTD=DECL+`float MkT(vec2 w){if(uMkOn<.5)return 1.;vec2 uv=(w-uMkR.xy)/uMkR.zw;if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.)return 1.;vec4 d=textureLod(uMk,uv,1.);return 1.-.9*clamp(d.g*2.4+d.r*3.+d.b*.9+d.a*.3,0.,1.);}`;
/* ---------------- the marks ---------------- */
const sub=(m)=>m.k||1;
function blot(b){/* [x,y,rot,size,seed] from fight.js drops(): the old short-lived blots, now permanent */
  const s=b[3],a=.13+.11*s;stamp(0,b[0],b[1],a,a*rg(.7,1.15),b[2],.85,0,0,0)}
function foot(m,q,j,k){const mv=Math.hypot(m.vx+(m.kx||0),m.vy+(m.ky||0))/sub(m),fighting=m.fight||m.duel,ks=sub(m);
  stamp(3,q.x,q.y,.17*ks,.07*ks,q.h,0,0,0,mv<.4?.05:fighting?.10:Math.min(.42,.26+mv*.05));
  if(fighting){const push=Math.hypot(m.kx||0,m.ky||0);stamp(2,q.x,q.y,rg(.14,.24),rg(.11,.19),rnd()*6.28,0,.05+Math.min(.12,push*.05),0,0);if(m.fight)stamp(4,q.x,q.y,.45,.45,0,0,0,.004,0)}
  else if(mv>2.2)stamp(2,q.x,q.y,rg(.1,.16),rg(.08,.12),q.h,0,.06,0,0)}
function pool(m,k,st){const f=k.bl,bt=F.mode==='battle'?.8:1,r=(.17+.07*st)*(.7+.5*f)*bt,x=m.x+rg(-.12,.12),y=m.y+rg(-.12,.12);stamp(1,x,y,r,r*rg(.8,1.1),rnd()*6.28,.34*f+.12,0,0,0)}
function deadTick(m,k,T){const age=T-m.t0;
  if(!k.d0){k.d0=1;k.lx=m.x;k.ly=m.y;k.bl=rg(.45,1);const bt=F.mode==='battle'?.7:1;stamp(2,m.x,m.y,.5,.32,m.h,0,.30,0,0);stamp(4,m.x,m.y,1.1,1.1,0,0,0,.06*bt,0);
    k.dd=(m.dieAs==='dropweapon'?.12:rg(.28,.55))}
  if(age<3.2){const dx=m.x-k.lx,dy=m.y-k.ly,l=Math.hypot(dx,dy);if(l>.16){stamp(5,(m.x+k.lx)/2,(m.y+k.ly)/2,l/2+.12,.13,Math.atan2(dy,dx),k.bl*.22*(age<1.6?1:.5),.5,0,0);k.lx=m.x;k.ly=m.y}}
  if(!k.dr&&age>=k.dd)drop(m,k,T);
  if(!k.p1&&age>.55){k.p1=1;pool(m,k,0)}else if(!k.p2&&age>2.4){k.p2=1;pool(m,k,1)}else if(!k.p3&&age>5){k.p3=1;pool(m,k,2)}}
/* ---------------- dropped gear ---------------- */
const E=(a)=>[a[2],a[1],-a[3],a[5],a[4],-a[0]],/* meshes that are turned by draw.js (edgeZ) swap x and z */
  RAW={sh_plank:[-.26,.02,-.26,.26,.14,.26],sh_round:[-.35,0,-.35,.35,.14,.35],sh_kite:[-.29,-.03,-.49,.29,.13,.47],sh_tower:[-.27,-.07,-.49,.27,.15,.57],sh_buck:[-.18,.03,-.18,.18,.16,.18],sh_heat:[-.26,-.05,-.65,.26,.14,.31],
    w_spear:[-.02,-.99,-.05,.02,1.35,.05],w_sword:[-.11,-.15,-.03,.10,.87,.03],w_long:[-.14,-.14,-.03,.14,1.02,.03],w_bow:[-.02,-.10,-.83,.02,.05,.83],w_xbow:[-.40,-.36,-.11,.40,.67,.04]},
  EDG={w_axe:[-.03,-.16,-.05,.03,.66,.18],w_mace:[-.08,-.14,-.09,.08,.70,.09],w_great:[-.03,-.37,-.17,.03,1.22,.17],w_pole:[-.03,-.62,-.17,.03,1.36,.22],w_maul:[-.08,-.40,-.15,.08,1.06,.15],w_knife:[-.02,-.12,-.06,.02,.52,.06],w_club:[-.07,-.12,-.08,.08,.64,.08],w_falch:[-.03,-.14,-.08,.03,.74,.08]},
  BB={...RAW};for(const n in EDG)BB[n]=E(EDG[n]);BB.o_knife=BB.w_knife;BB.o_falch=BB.w_falch;
const MAXI=1000,items=[];
const nrm=a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]},crs=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function rest(name,k,x,y){/* the pose it lies in: thinnest direction up, a random heading; returns frame axes (unit), origin */
  const bb=BB[name],ex=[bb[3]-bb[0],bb[4]-bb[1],bb[5]-bb[2]];const mn=Math.min(...ex),c=[0,1,2].filter(i=>ex[i]<=mn*1.35);const A=c[rnd()*c.length|0],sg=rnd()<(name.startsWith('sh_')?.55:.5)?1:-1,th=rnd()*6.283;
  const cb=Math.cos(th),sb=Math.sin(th),Bw=[cb,sb,0],Aw=[0,0,sg],Cw=crs(Aw,Bw);const ax=[null,null,null],Bi=(A+1)%3,Ci=(A+2)%3;ax[A]=Aw;ax[Bi]=Bw;ax[Ci]=Cw;
  let zmin=1e9;for(let i=0;i<8;i++){const p=[i&1?bb[3]:bb[0],i&2?bb[4]:bb[1],i&4?bb[5]:bb[2]];const z=k*(p[0]*ax[0][2]+p[1]*ax[1][2]+p[2]*ax[2][2]);if(z<zmin)zmin=z}
  return{ax,o:[x,y,.012-zmin]}}
function give(m,name,b,T){if(!name||!BB[name])return;const k=m.k||1,M=m.M,o=b*12;
  const hx=nrm([M[o],M[o+1],M[o+2]]),hy=nrm([M[o+3],M[o+4],M[o+5]]),hz=nrm([M[o+6],M[o+7],M[o+8]]),h0=[M[o+9],M[o+10],M[o+11]];
  if(!(Math.abs(h0[0])<500&&Math.abs(h0[2])<50))return;
  const d=rnd()*6.283,l=rg(.15,.7),x=h0[0]+Math.cos(d)*l,y=h0[1]+Math.sin(d)*l,r=rest(name,k,x,y),L=m.look||{},code=(L.pat||0)+8*(L.shd||0)+(L.war?64:0);
  const it={n:name,b,t0:T,dur:.28+Math.max(0,h0[2])*.12,s:[hx,hy,hz,h0],e:[r.ax[0],r.ax[1],r.ax[2],r.o],k,x,y,seed:m.seed||0,code,t:m.t,hue:m.hue||0,fin:null};
  items.push(it);if(items.length>MAXI)items.shift()}
/* lead: drop a living man's weapon (w) and/or shield (s) now, e.g. when the hand that holds it is cut off */
function dropGear(m,w=1,s=1){const T=F.T;if(B)try{B.solve(m,-1,null)}catch(e){}if(w&&m.w&&!m.dropW){if(on&&B)give(m,m.w,m.w==='w_bow'?13:14,T);m.dropW=1}if(s&&m.sh&&!m.dropS){if(on&&B)give(m,m.sh,/^(sh_|o_)/.test(m.sh)||m.sh==='w_bow'?13:14,T);m.dropS=1}}
function drop(m,k,T){k.dr=1;if(!B)return;try{B.solve(m,-1,null)}catch(e){return}
  if(m.w&&!m.dropW){give(m,m.w,m.w==='w_bow'?13:14,T);m.dropW=1}
  if(m.sh&&!m.dropS){give(m,m.sh,/^(sh_|o_)/.test(m.sh)||m.sh==='w_bow'?13:14,T);m.dropS=1}}
function itemFrame(it,T,out,row){/* writes the 3x4 of the gear bone into the bones texture, row-major as Draw.man's solve() does */
  let X,Y,Z,O;const u=(T-it.t0)/it.dur;
  if(u>=1){if(!it.fin){it.fin=[it.e[0],it.e[1],it.e[2],it.e[3]]}[X,Y,Z,O]=it.fin}
  else{const s=it.s,e=it.e,v=u<0?0:u;let a=[0,1,2].map(i=>s[0][i]+(e[0][i]-s[0][i])*v),b=[0,1,2].map(i=>s[1][i]+(e[1][i]-s[1][i])*v);a=nrm(a);const d=a[0]*b[0]+a[1]*b[1]+a[2]*b[2];b=nrm([b[0]-a[0]*d,b[1]-a[1]*d,b[2]-a[2]*d]);X=a;Y=b;Z=crs(a,b);
    const q=1-(1-v)*(1-v),w=v*v;O=[s[3][0]+(e[3][0]-s[3][0])*q,s[3][1]+(e[3][1]-s[3][1])*q,s[3][2]*(1-w)+e[3][2]*w]}
  const k=it.k,t=row*Body.RW+it.b*12;for(let i=0;i<3;i++){out[t+i*4]=X[i]*k;out[t+i*4+1]=Y[i]*k;out[t+i*4+2]=Z[i]*k;out[t+i*4+3]=O[i]}}
/* called by main.js draw() before Paint.frame: flush the stamps, then add the dropped gear as instances after the men's rows */
function draw(n,near,vis){if(!on)return n;flush();if(!items.length)return n;const q=near?'_near':'_far',T=F.T,out=Paint.bones;
  for(let i=items.length-1;i>=0&&n<Paint.MAXM;i--){const it=items[i];if(vis&&!vis(it.x,it.y,2))continue;if(!Paint.has(it.n+q))continue;itemFrame(it,T,out,n);Paint.put(it.n+q,n,it.seed,it.code,0,it.t,it.hue,0,0);n++}
  return n}
/* ---------------- hooks ---------------- */
let prof=false,cost=0,steps=0;
const oT=PLUG.tick;PLUG.tick=(dt,men,T)=>{const r=oT?oT(dt,men,T):undefined;if(!on)return r;const t0=prof?performance.now():0;
  try{const bl=F.blots;if(bl.length){for(let i=0;i<bl.length;i++)blot(bl[i]);bl.length=0}
    for(let i=0;i<men.length;i++){const m=men[i];let k=m.mk;if(!k)k=m.mk={u0:0,u1:0};
      if(m.dead){deadTick(m,k,T);continue}
      const f=m.feet;if(!f)continue;const a=f[0].u<1,b=f[1].u<1;if(k.u0&&!a)foot(m,f[0],0,k);if(k.u1&&!b)foot(m,f[1],1,k);k.u0=a;k.u1=b}
  }catch(e){F.marksErr=e}
  if(prof){cost+=performance.now()-t0;steps++}
  return r};
PLUG.use('wound','marks',20,oW=>(a,d,q,C,dir,dmg)=>{if(oW)oW(a,d,q,C,dir,dmg);if(!on)return;
  try{if(typeof dir!=='number'||!d)return;const n=1+Math.min(3,(dmg||.3)*4|0);for(let i=0;i<n;i++){const l=rg(.35,1.3),s=dir+rg(-.5,.5),r=rg(.04,.09);stamp(0,d.x+Math.cos(s)*l,d.y+Math.sin(s)*l,r,r*rg(.8,1.4),s,.8,0,0,0)}}catch(e){F.marksErr=e}});
/* Start again (or another scene) clears the scars. A scene that restarts itself after a battle (20v20, archers, one against many) keeps them. */
let lastMode=null,clickT=-1e9;const dom=typeof document!=='undefined';
if(dom)document.addEventListener('click',e=>{const t=e.target;if(t&&(t.id==='again'||t.closest&&t.closest('#mode,#solo,#fm')))clickT=performance.now()},true);
const oR=F.reset;F.reset=function(s){if(!dom||F.mode!==lastMode||performance.now()-clickT<1500)clear();lastMode=F.mode;return oR.call(this,s)};
function clear(){nq=0;clr=true;dirty=true;items.length=0}
function stats(x0,y0,x1,y1){/* mean and share over .05 of each channel in a world rectangle (a test helper, reads the buffer back) */
  flush();const px0=Math.round((x0-X0)*PPM),py0=Math.round((y0-Y0)*PPM),w=Math.round((x1-x0)*PPM),h=Math.round((y1-y0)*PPM),d=new Uint8Array(w*h*4);gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.readPixels(px0,py0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,d);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  const m=[0,0,0,0],c=[0,0,0,0],n=w*h;for(let i=0;i<n;i++)for(let k=0;k<4;k++){const v=d[i*4+k]/255;m[k]+=v;if(v>.3)c[k]++}return{mean:m.map(v=>+(v/n).toFixed(3)),over:c.map(v=>+(v/n).toFixed(3))}}
return{get prof(){return prof},set prof(v){prof=!!v;cost=steps=0},get costMs(){return steps?cost/steps:0},stats,draw,bind,flush,clear,stamp,dropGear,GR,VTD,get items(){return items},get queued(){return nq},get on(){return on},set on(v){on=!!v},get size(){return[TW,TH]},rect:[X0,Y0,WM,HM]}})();
self.Marks=Marks;
