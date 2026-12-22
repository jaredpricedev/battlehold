/* contact.js - men meet at the skin. Blows with the body, and two bodies that want the same place.
   A blade is steered onto its mark (strike.js). A forehead, a shoulder, a boot, a shield or a pommel was only acted out, at a distance guessed when
   the move began: it stopped short of a man who stepped back, and went into one who did not. Here
     aim    he closes the last step so that the part he strikes with arrives where the other man is at that moment, and the man who
            has not seen it coming stands his ground. Marks of weapons that are going to hit travel with the man too;
     meet   in the last tenth of a second the pose gives what is left: hips and lean for a head or a shoulder, the leg for a boot, the hand for the rest;
     bodies trunks and heads stop at each other. Hips and backs give way at once, the feet follow in their own time. A man lies on a fallen one, not in him.
   Must load after solid.js, which has the last word on hands, weapons and shields. How to measure: tools/close.js. */
const Contact=(()=>{
const F=Fight,B=Body,{HX,HY,HZ,LEAN,HL,HR,WD}=B,A=F.A,PLUG=F.PLUG,sq=Math.sqrt,abs=Math.abs,cos=Math.cos,sin=Math.sin,PI=Math.PI,clamp=F.clamp,sm=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const K={on:true,aim:true,marks:true,bodies:true,win:.34,hang:.15,keep:7,feet:6,most:.17};
/* what each one strikes with, where, and (in scripted moves without a landing time) when */
const BY={headbutt:['head'],tackle:['shoulder'],g_rise_shoulder:['shoulder'],kick:['foot'],c_kick:['foot',.24],mkneekick:['foot'],trip:['foot'],bash:['board'],c_bash:['board',.24],rim:['rim'],
  pommel:['butt'],c_pommel:['butt',.24],mslap:['palm'],c_elbow:['elbow',.24],mshove:['push'],c_shove:['push',.22]};
/* half width and half depth of a dressed trunk by build; a head with what is on it */
const TX=[.150,.170,.190],TY=[.125,.143,.160],HEAD=.108,NP=B.N;
const LIVE=[],pose=new Float32Array(NP);
const bones=(m,P)=>B.frames(P,m.st,m.fl,m.fr,m.cl,m.sw||1,m.lh||0,m.rig,B.kind(m));
const standing=m=>!m.dead&&!m.see&&!m.maim&&abs(m.fall)<.45&&!(m.rig&&m.rig.R);
/* a point in a man's own space, into the world: his facing may be told apart from the one he has */
const W3=new Float64Array(3);
function out(m,x,y,z,h=m.h){const k=m.k||1,a=h-PI/2,c=cos(a)*k,s=sin(a)*k;W3[0]=m.x+c*x-s*y;W3[1]=m.y+s*x+c*y;W3[2]=z*k+(m.z||0)+(m.air||0);return W3}

/* ---------------------------------------------------------------- where the other man can be touched */
/* the skin of d as seen from direction n (unit, level, from him to the other): at height z in the world, or his face. Fills q */
const q=new Float64Array(3);
function skin(d,what,z,nx,ny){const f=bones(d,d.P),k=d.k||1;
  if(what==='face'){const p=out(d,f[33]+f[30]*.105,f[34]+f[31]*.105,f[35]+f[32]*.105),r=HEAD*k;q[0]=p[0]+nx*r;q[1]=p[1]+ny*r;q[2]=p[2]-.01;return}
  if(what==='leg'){/* the nearer leg, at that height */let best=-9;const x0=[f[93],f[94],f[95],f[105],f[106],f[107],f[117],f[118],f[119],f[129],f[130],f[131],f[141],f[142],f[143],f[153],f[154],f[155]];
    for(let i=0;i<2;i++)for(let j=0;j<2;j++){const o=i*9+j*3,a=[...out(d,x0[o],x0[o+1],x0[o+2])],b=out(d,x0[o+3],x0[o+4],x0[o+5]),u=clamp((z-a[2])/((b[2]-a[2])||1e-6),0,1),x=a[0]+(b[0]-a[0])*u,y=a[1]+(b[1]-a[1])*u,v=(x-d.x)*nx+(y-d.y)*ny-abs(a[2]+(b[2]-a[2])*u-z)*3;
      if(v>best){best=v;q[0]=x+nx*(j?.055:.08)*k;q[1]=y+ny*(j?.055:.08)*k;q[2]=a[2]+(b[2]-a[2])*u}}return}
  const ax=f[9],ay=f[10],az=f[11],bx=f[21]+f[18]*.44,by=f[22]+f[19]*.44,bz=f[23]+f[20]*.44,x0=f[12],x1=f[13],u=clamp((z/k-az)/((bz-az)||1e-6),0,1);const p=out(d,ax+(bx-ax)*u,ay+(by-ay)*u,az+(bz-az)*u);
  const px=p[0],py=p[1],pz=p[2],r=girth(d,x0,x1,nx,ny);q[0]=px+nx*r;q[1]=py+ny*r;q[2]=pz}
/* how thick a trunk is towards n: an oval, broad across the shoulders. x0, x1: its own sideways axis in the man's space */
function girth(d,x0,x1,nx,ny){const a=d.h-PI/2,c=cos(a),s=sin(a),X=c*x0-s*x1,Y=s*x0+c*x1,u=X*nx+Y*ny,w=sq(d.bk||1)*(d.k||1);return sq(TX[d.st]*TX[d.st]*u*u+TY[d.st]*TY[d.st]*Math.max(0,1-u*u))*w}
/* his board, if it is held in between */
function before(d,nx,ny){if(!F.shieldy(d)||!d.M)return -9;const x=d.M[165]-d.x,y=d.M[166]-d.y,l=abs(x*ny-y*nx);return l<.26*(d.k||1)?x*nx+y*ny+.07:-9}

/* ---------------------------------------------------------------- what he strikes with, in his own space, in pose P: the point that touches. Fills s */
const s=new Float64Array(3);
const LEN={w_great:.35,w_pole:.62,w_maul:.40,w_spear:.9,w_long:.17};
/* where on the weapon: the pommel is behind the hand; a shove is with the middle of what lies across his chest */
const along=(a,by)=>by==='butt'?-(LEN[a.w]||.14):.27;
function part(a,by,P,R){
  if(by==='foot'){const z=(R.z??.92);s[0]=.05;s[1]=.80+.075;s[2]=z;return}
  if(R.k){/* a hand with a contact of its own: it will be there, in front of him, at the height the clip has it */const h=R.k==='weapon'?HR:HL,l=R.k==='weapon'?along(a,by):0,w=R.k==='weapon'?WD:B.SN,g=by==='board'?.085:by==='butt'||by==='push'?.02:.05;s[0]=clamp(P[h]+P[w]*l,-.10,.10);s[1]=Math.max(.52,P[h+1]+P[w+1]*l+g);s[2]=P[h+2]+P[w+2]*l;return}
  if(by==='board'||by==='rim'){s[0]=P[HL];s[1]=P[HL+1]+(by==='rim'?.225:.085);s[2]=P[HL+2]+(by==='rim'?.084:0);return}
  const f=bones(a,P);if(by==='head'){s[0]=f[33]+f[30]*.105;s[1]=f[34]+f[31]*.105+HEAD;s[2]=f[35]+f[32]*.105;return}
  const o=R.right?69:45;s[0]=f[o]*.8;s[1]=f[o+1]+.085;s[2]=f[o+2]-.03}
const AT={head:'face',rim:'face',butt:'face',palm:'face',elbow:'face'};

/* ---------------------------------------------------------------- aim */
function start(a,d,q_,c,how,C){const b=BY[c.name];if(!b&&!C)return;
  if(b)for(let i=LIVE.length;i--;)if(LIVE[i].a===a)LIVE.splice(i,1);
  const by=b&&b[0],k=by==='butt'||by==='push'?'weapon':by==='palm'||by==='elbow'?'off':by==='board'&&!c.con?'shield':0;if(b&&b[1])c.Ti=b[1];
  LIVE.push({a,d,c,how,C,by,k:how==='hit'?k:0,T:b&&b[1],e:new Float64Array(3),q:q_,right:b&&b[0]==='shoulder'&&(!F.shieldy(a)?1:0),z:!q_?.92:q_.n==='mkneekick'?.52:q_.kick,x:d.x,y:d.y,h:0,hung:0,w:0,o:new Float64Array(4)});
  if(by==='shoulder'&&how==='hit'){const R=LIVE[LIVE.length-1];hold(R);HOLD.find(H=>H.a===a).T=F.T+(R.T||c.Ti)-c.t;HOLD.find(H=>H.a===a).on=0}}
PLUG.use('defend','contact',95,inner=>(d,a,q_,how,i)=>{const r=inner?inner(d,a,q_,how,i):false,c=a.clip;try{if(K.on&&c&&c.name===q_.n&&!c.locked)start(a,d,q_,c,how,how==='hit'||how==='shield'&&q_.shield?i.C:null)}catch(e){K.err=e;if(K.debug)throw e}return r});
const free=d=>!d.dead&&(!d.clip||d.clip.soft||d.clip.guarding)&&!d.lk;
function aim(R,dt){const{a,d,c}=R;if(a.clip!==c||a.dead||d.see)return false;const Tc=R.T||c.Ti,t=c.t-Tc,hit=R.how==='hit';if(t>.34)return false;
  if(!R.by){/* a weapon: its mark goes with the man, and so does the man who strikes */
    if(!K.marks||t>=0||t<-.5)return t<0;const mx=d.x-R.x,my=d.y-R.y;R.x=d.x;R.y=d.y;R.C[0]+=mx;R.C[1]+=my;if(t>-.4){a.x+=mx*.85;a.y+=my*.85}return true}
  if(t>=0)return true;const win=Math.min(K.win,Tc-.04);
  if(hit&&t>-win-.12&&free(d)&&!d.run){d.hv=F.T+dt*1.5;d.hvx=d.hvy=0}/* he has not seen it coming: he does not walk away from it */
  if(t<-win)return true;
  /* a man who slips it is gone from there: the blow goes where he was */
  if(!hit&&t>-.16&&R.g){a.hv=F.T+dt*1.5;return true}
  const h=Math.atan2(d.y-a.y,d.x-a.x);if(R.by==='shoulder'){/* the head goes past the other man's side, the shoulder into him */if(!R.g)R.h=h}else R.h=h;c.face=R.h;
  const nx=-cos(R.h),ny=-sin(R.h);F.sampleClip(c,Tc,pose);part(a,R.by,pose,R);if(!R.g)R.g=[0,0,0];R.g[0]=s[0];R.g[1]=s[1];R.g[2]=s[2];mark(R,nx,ny,s[2]);
  if(R.by==='head'){level(a,pose,q[2],R.e[2]);R.g[1]=s[1];R.g[2]=s[2]}/* a tall man bows lower, a short one stands up to it: that is another reach */
  for(let i=0;i<2;i++)R.g[i]+=R.e[i];/* and what springs and carriage take from the clip or add to it */
  if(R.k)hand(R,nx,ny);
  if(R.C&&(R.by==='board'||R.by==='rim')){const e=R.by==='board'?.01:0;R.C[0]=q[0]-nx*e;R.C[1]=q[1]-ny*e;R.C[2]=q[2]}/* strike.js steers the shield to its mark: here is the mark */
  const p=out(a,R.g[0],R.g[1],R.g[2],R.h);let ex=q[0]-p[0],ey=q[1]-p[1];
  const e=sq(ex*ex+ey*ey),rem=Math.max(-t,dt),most=R.by==='shoulder'?5:4.3;let v=e/rem;if(v>most)v=most;const back=ex*nx+ey*ny>0;if(back&&v>2.6)v=2.6;
  a.hv=F.T+dt*1.5;if(e>1e-4){a.hvx=ex/e*v;a.hvy=ey/e*v}else a.hvx=a.hvy=0;
  /* not there yet: the last moment waits for him */
  if(hit&&!back&&-t<=dt*1.6&&e>.06&&R.hung<K.hang){const g=Math.min(dt*.8,K.hang-R.hung);c.t-=g;R.hung+=g;for(const H of HOLD)if(H.R===R)H.T+=g}
  return true}
/* bring the brows of pose P to height z (world) with the back, and with the knees if that is not enough. The head is then in s */
const NO={};function level(a,P,z,e){part(a,'head',P,NO);z=z/(a.k||1)-e;for(let n=0;n<2;n++){const f=Math.max(.22,s[1]-HEAD-P[HY]),dz=z-s[2];if(abs(dz)<.01)return;const dl=clamp(-dz/f,-.30,.40),was=P[LEAN];P[LEAN]=clamp(was+dl,.06,.95);part(a,'head',P,NO)}
  const g=clamp(z-s[2],-.16,.05);P[HZ]+=g;s[2]+=g}
/* where the hand has to be for that: a contact like a blade's, which fight.js steers to and solid.js respects */
function hand(R,nx,ny){const{a,c,by,k}=R;let g=c.con;if(!g||g!==R.con){const w=k==='weapon'?WD:B.SN,d=[pose[w],pose[w+1],pose[w+2]],l=1/(sq(d[0]*d[0]+d[1]*d[1]+d[2]*d[2])||1);for(let i=0;i<3;i++)d[i]*=l;
    g=R.con=c.con=k==='shield'?{k,C:[0,0,0],n:[0,1,.1],hold:.05}:{k,C:[0,0,0],d,r:k==='weapon'?along(a,by):0,hold:.05}}
  const o=by==='board'?-.01:by==='butt'||by==='push'?.02:.05;g.C[0]=q[0]+nx*o;g.C[1]=q[1]+ny*o;g.C[2]=q[2]}
/* the point to be touched, in q */
function mark(R,nx,ny,z){const{d,a,by}=R,w=AT[by]||(by==='foot'&&R.z<.6?'leg':'trunk');skin(d,w,z*(a.k||1),nx,ny);
  if(R.how==='shield'){/* two shields meet an arm's length before him */q[0]+=nx*.32*(d.k||1);q[1]+=ny*.32*(d.k||1);return}
  if(by==='board'||by==='rim'||by==='shoulder'){const b=before(d,nx,ny),u=(q[0]-d.x)*nx+(q[1]-d.y)*ny;if(b>u){q[0]+=nx*(b-u);q[1]+=ny*(b-u)}}}

/* ---------------------------------------------------------------- meet */
function meet(R){const{a,c}=R,Tc=R.T||c.Ti,t=c.t-Tc;if(a.clip!==c||!R.by||R.how!=='hit')return;const w=t<-.10?0:t<0?sm((t+.10)/.10):t<.05?1:1-sm((t-.05)/.16);if(w<=0)return;
  const P=a.P,nx=-cos(a.h),ny=-sin(a.h),o=R.o;
  if(R.k||R.by==='board'||R.by==='rim'){if(R.k!=='shield'&&R.k)reach(a,P,R.k==='weapon'?HR:HL);return}
  if(R.by==='foot'){if(t<.02){mark(R,nx,ny,R.z);const l=F.toL(a,q),hx=.10,hz=P[HZ]-.02,x=l[0]-hx,y=l[1]-.075-P[HY],z=l[2]-hz,r=sq(x*x+y*y+z*z),k=r>.86?.86/r:1;o[0]=hx+x*k;o[1]=P[HY]+y*k;o[2]=hz+z*k}
    const f=a.fr;for(let i=0;i<3;i++)f[i]+=(o[i]-f[i])*w;return}
  /* head and shoulder: hips and back. After the landing he keeps what he gave, and lets go of it */
  if(t<.02){const x0=P[HX],y0=P[HY],z0=P[HZ],l0=P[LEAN];part(a,R.by,P,R);mark(R,nx,ny,s[2]);if(R.by==='head')level(a,P,q[2],0);const l=F.toL(a,q);o[0]=clamp(l[0]-s[0],-.13,.13);o[1]=clamp(l[1]-s[1],-.17,.20);o[2]=P[HZ]-z0;o[3]=P[LEAN]-l0;P[HX]=x0;P[HY]=y0;P[HZ]=z0;P[LEAN]=l0}
  P[HX]+=o[0]*w;P[HY]+=o[1]*w;P[HZ]+=o[2]*w;P[LEAN]+=o[3]*w}
/* how far the pose he is really in is from the one his clip has now */
function learn(R,dt){const{a,c}=R,Tc=R.T||c.Ti,t=c.t-Tc;if(!R.by||R.by==='foot'||R.k||a.clip!==c||t<-.2||t>=0||!R.g)return;F.sampleClip(c,c.t,pose);part(a,R.by,pose,R);const x=s[0],y=s[1],z=s[2];part(a,R.by,a.P,R);const e=R.e,g=1-Math.exp(-dt*30);e[0]+=(s[0]-x-e[0])*g;e[1]+=(s[1]-y-e[1])*g;e[2]+=(s[2]-z-e[2])*g}
/* an arm too short for it: the hips go after the hand */
function reach(m,P,h){const f=bones(m,P),i=h===HR?69:45,x=P[h]-f[i],y=P[h+1]-f[i+1],z=P[h+2]-f[i+2],l=sq(x*x+y*y+z*z);if(l<.56)return;const g=Math.min(.14,l-.555)/l;P[HX]+=x*g;P[HY]+=y*g}

/* ---------------------------------------------------------------- hold */
/* a tackle is not a bump: from just before the shoulder lands his arms go round the other man's waist, he drives on with him for a moment, and lets go
   when he has him down or has lost him. The hand on a shield stays with the shield */
const HOLD=[];
/* down with him, on his knees over his legs, then up again */
const DOWN=[[.16,{lean:.84,hip:[0,.14,.62],twist:.1,hp:-.25,hl:[-.30,.46,.80],hr:[.34,.42,.80]},1],[.42,{lean:.88,hip:[0,.18,.46],twist:0,hp:-.45,hl:[-.32,.52,.46],hr:[.36,.48,.48],wd:[.45,.88,.10]},2],[0.66,{lean:0.52,hip:[0,.06,0.62],hp:-.3,hl:[-.28,.40,.80],hr:[.38,.24,.80],wd:[.35,.85,.35]},0],[0.92,{},0]];
function hold(R){for(const H of HOLD)if(H.a===R.a){H.R=R;H.d=R.d;H.T=F.T;H.u=0;return}HOLD.push({R,a:R.a,d:R.d,T:F.T,u:0,x:0,y:0,on:0})}
function drive(H,dt){const{a,d,R}=H,t=F.T-H.T,c=a.clip;if(t<0)return true;if(!c||a.dead||d.see||c!==R.c&&c.name!=='sprawl'||t>.62)return false;
  if(c===R.c)return t<.3;if(!H.on){H.on=1;H.x=a.x-d.x;H.y=a.y-d.y;H.dn=0;return true}
  if(!H.dn&&t<.34&&(d.fall>.12||d.dead&&d.clip&&d.clip.t>.05)){H.dn=1;F.play(a,'sprawl',DOWN,{weak:1,face:c.face})}
  if(t<.34){const r=sq(H.x*H.x+H.y*H.y)||1,close=H.dn?.86:1,ex=d.x+H.x*close-a.x,ey=d.y+H.y*close-a.y,e=sq(ex*ex+ey*ey),v=Math.min(e/.05,3.4);a.hv=F.T+dt*1.5;a.hvx=e>1e-3?ex/e*v:0;a.hvy=e>1e-3?ey/e*v:0;c.face=Math.atan2(-H.y,-H.x);if(r>1.6)return false}
  return true}
const wv=[0,0,0];
function arms(H){const{a,d,R}=H,t=F.T-H.T,c=a.clip;if(!d.M||t<-.12)return;const lost=c===R.c?0:d.fall>.9||Math.hypot(a.x-d.x,a.y-d.y)>1.15*(a.k||1);H.u+=((lost||t>.36?0:1)-H.u)*(lost?.25:1);
  const w=sm((t+.12)/.13)*H.u*(1-sm((t-.30)/.22));if(w<.02)return;
  /* his waist, and to both sides of it as seen from here */
  const P=a.P,f=d.M,k=a.k||1,wx=f[9]+f[6]*.16,wy=f[10]+f[7]*.16,wz=f[11]+f[8]*.16,h=Math.atan2(wy-a.y,wx-a.x),nx=cos(h),ny=sin(h),g=girth(d,1,0,-ny,nx)+.055*k,g2=TY[d.st]*(d.k||1);
  for(let i=0;i<2;i++){if(i?a.lh:F.shieldy(a)&&a.sh)continue;const sd=i?1:-1,j=i?HR:HL;wv[0]=wx+ny*sd*g+nx*(i?.02:g2*.7);wv[1]=wy-nx*sd*g+ny*(i?.02:g2*.7);wv[2]=wz+(i?.02:-.02);const l=F.toL(a,wv);
    /* no further than an arm is long */const fr=bones(a,P),o=i?69:45;let x=l[0]-fr[o],y=l[1]-fr[o+1],z=l[2]-fr[o+2];const r=sq(x*x+y*y+z*z),q_=r>.55?.55/r:1;x=fr[o]+x*q_;y=fr[o+1]+y*q_;z=fr[o+2]+z*q_;
    P[j]+=(x-P[j])*w;P[j+1]+=(y-P[j+1])*w;P[j+2]+=(z-P[j+2])*w;
    if(i){/* the weapon sticks out past his side */P[WD]+=(.42-P[WD])*w;P[WD+1]+=(.88-P[WD+1])*w;P[WD+2]+=(.18-P[WD+2])*w;const n=1/(sq(P[WD]*P[WD]+P[WD+1]*P[WD+1]+P[WD+2]*P[WD+2])||1);P[WD]*=n;P[WD+1]*=n;P[WD+2]*=n}}}

/* ---------------------------------------------------------------- bodies */
/* m.ct: 0-2 hips, 3-5 top of the chest, 6-8 head, 9 and 10 the chest's sideways axis, all in the world; 12-14 how far he has given way (world), 15 how much he bows for it */
const PAIR=[],WHO=[];let stamp=0;
/* a man in the middle of a roll or a fall is where his bones were a moment ago; he can only be moved as a whole */
const tilted=m=>abs(m.fall)>.10&&m.M;
function body(m){if(tilted(m))return;const c=m.ct,f=bones(m,m.P);let p=out(m,f[9],f[10],f[11]);c[0]=p[0];c[1]=p[1];c[2]=p[2];p=out(m,f[21]+f[18]*.40,f[22]+f[19]*.40,f[23]+f[20]*.40);c[3]=p[0];c[4]=p[1];c[5]=p[2];
  p=out(m,f[33]+f[30]*.115,f[34]+f[31]*.115,f[35]+f[32]*.115);c[6]=p[0];c[7]=p[1];c[8]=p[2];c[9]=f[12];c[10]=f[13]}
function lying(m){const c=m.ct,M=m.M;for(let i=0;i<3;i++){c[i]=M[9+i];c[3+i]=M[21+i]+M[18+i]*.40;c[6+i]=M[33+i]+M[30+i]*.115}c[9]=0;c[10]=0}
const v=new Float64Array(5);
function near2(p,a,b,r,c,d){const ax=p[a],ay=p[a+1],az=p[a+2],cx=r[c],cy=r[c+1],cz=r[c+2],ux=p[b]-ax,uy=p[b+1]-ay,uz=p[b+2]-az,wx=r[d]-cx,wy=r[d+1]-cy,wz=r[d+2]-cz,rx=ax-cx,ry=ay-cy,rz=az-cz,A_=ux*ux+uy*uy+uz*uz+1e-9,E=wx*wx+wy*wy+wz*wz+1e-9,b_=ux*wx+uy*wy+uz*wz,c_=ux*rx+uy*ry+uz*rz,g=wx*rx+wy*ry+wz*rz,n=A_*E-b_*b_;
  let S=E<1e-6?clamp(-c_/A_,0,1):n>1e-7?clamp((b_*g-c_*E)/n,0,1):0,t=E<1e-6?0:(b_*S+g)/E;/* a head is a point, not a stretch */if(t<0){t=0;S=clamp(-c_/A_,0,1)}else if(t>1){t=1;S=clamp((b_-c_)/A_,0,1)}
  v[0]=rx+ux*S-wx*t;v[1]=ry+uy*S-wy*t;v[2]=rz+uz*S-wz*t;v[3]=S;v[4]=t;return sq(v[0]*v[0]+v[1]*v[1]+v[2]*v[2])}
/* move his upper body by x,y,z (world) from a touch at height u of his trunk (0 hips, 1 shoulders, 1.3 head): partly the hips, partly the back */
function give(m,x,y,z,u){const c=m.ct;if(tilted(m)){m.x+=x;m.y+=y;for(let i=0;i<9;i+=3){c[i]+=x;c[i+1]+=y}return}
  let nx=c[12]+x,ny=c[13]+y,nz=clamp(c[14]+z,-.10,.24);const l=sq(nx*nx+ny*ny);if(l>K.most){/* more than hips can give: the man himself is moved */const g=K.most/l,ox=nx*(1-g),oy=ny*(1-g);nx*=g;ny*=g;m.x+=ox;m.y+=oy}
  x=nx-c[12];y=ny-c[13];z=nz-c[14];c[12]=nx;c[13]=ny;c[14]=nz;bend(m,x,y,z,u)}
function bend(m,x,y,z,u){const c=m.ct,P=m.P,k=1/(m.k||1),a=m.h-PI/2,cs=cos(a),sn=sin(a),lx=(cs*x+sn*y)*k,ly=(-sn*x+cs*y)*k,b=.5*Math.min(1,u);
  P[HX]+=lx;P[HY]+=ly*(1-b);P[HZ]+=z*k;const dl=clamp(c[15]+ly*b/.58,-.32,.32)-c[15];c[15]+=dl;P[LEAN]+=dl}
function bodies(men,dt,lod){stamp++;PAIR.length=0;WHO.length=0;const near=Solid.near;
  const add=m=>{let c=m.ct;if(!c)c=m.ct=new Float64Array(18);if(c[16]!==stamp){c[16]=stamp;WHO.push(m)}return c};
  for(const m of men){const c=m.ct;if(c&&(c[12]||c[13]||c[14]||c[15]))add(m);if(lod&&m.now!==1||!standing(m)||m.lk)continue;const busy=m.clip&&!m.clip.soft||m.duel;
    near(m,o=>{if(o===m||o.see||o.maim)return;const up=standing(o);if(!busy&&(up||!o.dead&&!(abs(o.fall)>.45)))return;const x=o.x-m.x,y=o.y-m.y;if(x*x+y*y>(up?1.45:4))return;if(!up&&!o.M)return;if(up&&(o.clip&&!o.clip.soft||o.duel)&&o.seed<m.seed)return;add(m);add(o);PAIR.push(m,o)})}
  if(!WHO.length)return;const kp=Math.exp(-dt*K.keep);
  for(const m of WHO){const c=m.ct;if(!standing(m)){c[12]=c[13]=c[14]=c[15]=0;if(m.M)lying(m);continue}
    c[17]=lod&&m.now!==1?0:1;/* not his turn: he is as he was */
    if(c[17]){const x=c[12]*kp,y=c[13]*kp,z=c[14]*kp,b=c[15]*kp,k=1/(m.k||1),a=m.h-PI/2,P=m.P;c[12]=abs(x)<5e-4?0:x;c[13]=abs(y)<5e-4?0:y;c[14]=abs(z)<5e-4?0:z;c[15]=abs(b)<5e-4?0:b;
      const lx=(cos(a)*c[12]+sin(a)*c[13])*k,ly=(-sin(a)*c[12]+cos(a)*c[13])*k;P[HX]+=lx;P[HY]+=ly-c[15]*.58;P[HZ]+=c[14]*k;P[LEAN]+=c[15]}
    if(tilted(m)){c[12]=c[13]=c[14]=c[15]=0;lying(m)}else body(m)}
  for(let n=0;n<4;n++){let any=0;
    for(let i=0;i<PAIR.length;i+=2){const a=PAIR[i],b=PAIR[i+1],p=a.ct,r=b.ct,ua=standing(a)&&p[17],ub=standing(b)&&r[17];if(!ua&&!ub)continue;
      /* the deepest of trunk and head against trunk and head */
      let most=.004,X=0,Y=0,Z=0,su=0,sv=0;const ka=a.k||1,kb=b.k||1,flat=!standing(b);
      for(let j=0;j<4;j++){const ha=j&1,hb=j>>1,l=near2(p,ha?6:0,ha?6:3,r,hb?6:0,hb?6:3);if(l>.5||l<1e-5)continue;const h=sq(v[0]*v[0]+v[1]*v[1])||1e-6,nx=v[0]/h,ny=v[1]/h,ra=ha?HEAD*ka:girth(a,p[9],p[10],nx,ny),rb=hb?HEAD*kb:flat?TY[b.st]*kb:girth(b,r[9],r[10],nx,ny),e=ra+rb-l;
        if(e>most){most=e;su=ha?1.3:v[3];sv=hb?1.3:v[4];if(flat){X=v[0]/l;Y=v[1]/l;Z=v[2]/l}else{/* two men on their feet: apart, not up */X=nx;Y=ny;Z=0;most=Math.min(.35,ha||hb?sq(Math.max(0,(ra+rb)*(ra+rb)-v[2]*v[2]))-h:e)}}}
      if(most<=.004||!X&&!Y&&!Z)continue;any=1;
      /* who gives way: before a blow lands the one who strikes stops; afterwards the one who is struck is moved */
      let wa=.5;if(!ua)wa=0;else if(!ub)wa=1;else{const sa=striking(a),sb=striking(b);if(sa!==sb)wa=clamp(.5+.3*(sa-sb),.15,.85)}
      if(wa>0)give(a,X*most*wa,Y*most*wa,Z*most*wa,su);if(wa<1)give(b,-X*most*(1-wa),-Y*most*(1-wa),-Z*most*(1-wa),sv);
      if(wa>0)body(a);if(wa<1)body(b)}
    if(!any)break}}
/* +1: he is coming in; -1: his blow has landed and he goes through; 0: neither */
function striking(m){const c=m.clip;if(!c||c.soft||c.weak)return 0;const T=BY[c.name]&&BY[c.name][1]||c.Ti;if(!(T<1e8))return 0;const t=c.t-T;return t<0?1:t<.25&&BY[c.name]?-1:0}
/* the feet go after the hips */
function follow(m,dt){const c=m.ct;if(!c||!c[12]&&!c[13])return;const l=sq(c[12]*c[12]+c[13]*c[13]);if(l<.012)return;const g=Math.min(1,dt*K.feet),x=c[12]*g,y=c[13]*g;m.x+=x;m.y+=y;c[12]-=x;c[13]-=y}

/* ---------------------------------------------------------------- hooks */
PLUG.use('tick','contact',94,inner=>(dt,men,T)=>{if(inner)inner(dt,men,T);if(!K.on||!(dt>0))return;
  for(const m of men){const c=m.clip;if(c&&BY[c.name]&&BY[c.name][1]&&c.mine&&c.t<.06&&!LIVE.some(R=>R.c===c)){const D=m.duel,o=D&&(D.a===m?D.b:D.a);if(o)start(m,o,null,c,'hit',null)}if(m.ct&&K.bodies)follow(m,dt)}
  if(K.aim)for(let i=LIVE.length;i--;){let ok=false;try{ok=aim(LIVE[i],dt)}catch(e){K.err=e;if(K.debug)throw e}if(!ok){LIVE[i]=LIVE[LIVE.length-1];LIVE.pop()}}
  for(let i=HOLD.length;i--;)if(!drive(HOLD[i],dt)){HOLD[i]=HOLD[HOLD.length-1];HOLD.pop()}});
const o=PLUG.solid;PLUG.solid=(men,dt,lod,eye)=>{if(K.on&&dt>0)try{if(K.aim)for(const R of LIVE)if(!lod||R.a.now===1){learn(R,dt);meet(R)}for(const H of HOLD)if(!lod||H.a.now===1)arms(H);if(K.bodies&&!(lod&&eye.px<Solid.K.near))bodies(men,dt,lod)}catch(e){K.err=e;if(K.debug)throw e}return o?o(men,dt,lod,eye):undefined};
return{K,BY,LIVE}})();
