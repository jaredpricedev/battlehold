/* A man's pose is 25 numbers (and slot 29, PELV: how far the hips turn on their own, against the shoulders). solve() turns it into 16 joint matrices, with arms and legs that reach for exact points.
   The fight knows those 16 joints (m.M). The drawn man has more (joints 16 to 32, extra() below), worked out from the 16 when he is drawn:
   16 the waist; then left and right of each: 17 collarbone, 19 hand, 21 and 23 the forearm turned half and all the way with the hand,
   25 elbow, 27 and 29 the shoulder half and all the way to the arm, 31 knee. rig.js binds the meshes to them. */
const Body=(()=>{
/* the new joints. false: the old man, whose trunk is one piece, whose shoulders are nailed on and whose fist is part of his forearm */
const RIG={on:!(typeof location!=='undefined'&&/oldrig/.test(location.href))&&!(typeof process!=='undefined'&&process.env&&process.env.OLDRIG)};
const NB=33,RW=NB*12,NF=21;/* joints in a row of the bones texture, numbers in a row, joints the far meshes use */
const PELV=29,N=25,HX=0,HY=1,HZ=2,LEAN=3,ROLL=4,TWIST=5,HYAW=6,HPIT=7,HL=8,HR=11,WD=14,SN=17,ED=20,PL=23,PR=24;
const sin=Math.sin,cos=Math.cos,sq=Math.sqrt;
/* a frame is 12 numbers: x axis, y axis, z axis, origin */
const set=(f,o,ax,ay,az,bx,by,bz,cx,cy,cz,x,y,z)=>{f[o]=ax;f[o+1]=ay;f[o+2]=az;f[o+3]=bx;f[o+4]=by;f[o+5]=bz;f[o+6]=cx;f[o+7]=cy;f[o+8]=cz;f[o+9]=x;f[o+10]=y;f[o+11]=z};
const SW=[.205*.94,.205*1.03,.205*1.12];
const jt=new Float32Array(9);
/* Math.hypot to the last bit (V8 scales by the largest and carries the rounding error), without its call: three times as fast here */
function hyp3(a,b,c){a=a<0?-a:a;b=b<0?-b:b;c=c<0?-c:c;let m=a>b?a:b;if(c>m)m=c;if(!(m>0))return m===0?0:NaN;a/=m;b/=m;c/=m;const s=a*a,t=b*b,p=s+t,u=c*c-((p-s)-t);return sq(p+u)*m}
/* two-bone reach from s to t; writes the joint, the reached end and the hinge axis */
function reach(sx,sy,sz,tx,ty,tz,l1,l2,px,py,pz){let dx=tx-sx,dy=ty-sy,dz=tz-sz,L=sq(dx*dx+dy*dy+dz*dz)||1e-4;const m=(l1+l2)*.995;let k=1;if(L>m){k=m/L;L=m}dx*=k;dy*=k;dz*=k;const ux=dx/L,uy=dy/L,uz=dz/L;let x=(l1*l1-l2*l2+L*L)/(2*L),h=sq(Math.max(0,l1*l1-x*x));const d=px*ux+py*uy+pz*uz;px-=ux*d;py-=uy*d;pz-=uz*d;const q=1/(sq(px*px+py*py+pz*pz)||1);px*=q;py*=q;pz*=q;
  jt[0]=sx+ux*x+px*h;jt[1]=sy+uy*x+py*h;jt[2]=sz+uz*x+pz*h;jt[3]=sx+dx;jt[4]=sy+dy;jt[5]=sz+dz;jt[6]=uy*pz-uz*py;jt[7]=uz*px-ux*pz;jt[8]=ux*py-uy*px}
/* half the width and half the depth of the trunk by build, with an arm's thickness on it */
const TX=[.185,.205,.225],TY=[.155,.175,.195];
/* half the thickness of upper arm, forearm, thigh and shin by build, measured on the meshes (clothes and plate with them): what solid.js and cloth.js keep apart */
const SZ=[[.068,.046,.070,.066],[.090,.055,.084,.078],[.104,.068,.088,.088]];
/* An elbow goes round the trunk, never into it: turned about the line from shoulder to hand, outwards, just as far as it takes. Without this
   every man with both hands on one haft had his left elbow in the middle of his own chest. */
function elbow(f,g,st,sx,sy,sz){const A=TX[st],D=TY[st],ex=jt[3],ey=jt[4],ez=jt[5];let ax=ex-sx,ay=ey-sy,az=ez-sz;const l=1/(sq(ax*ax+ay*ay+az*az)||1);ax*=l;ay*=l;az*=l;
  const t=(jt[0]-sx)*ax+(jt[1]-sy)*ay+(jt[2]-sz)*az,cx=sx+ax*t,cy=sy+ay*t,cz=sz+az*t;let px=jt[0]-cx,py=jt[1]-cy,pz=jt[2]-cz;const h=sq(px*px+py*py+pz*pz);if(h<.02)return;let hit=0;
  /* a hand that reaches across to the other hip takes the elbow round the front, any other takes it out to the side */
  let fw=-((ex-f[21])*f[12]+(ey-f[22])*f[13]+(ez-f[23])*f[14])*g/.16+.35;fw=fw<0?0:fw>1?1:fw;
  for(let n=0;n<4;n++){let most=0,ahead=0;
    for(let q=0;q<3;q++){/* the elbow, and a third and two thirds down the forearm */const w=1-q*.33,x=cx+px+(ex-cx-px)*(1-w)-f[21],y=cy+py+(ey-cy-py)*(1-w)-f[22],z=cz+pz+(ez-cz-pz)*(1-w)-f[23];
      const v=(x*f[15]+y*f[16]+z*f[17])/D,u=(x*f[12]+y*f[13]+z*f[14])*g,o=x*f[18]+y*f[19]+z*f[20];if(v>=1||v<=-1||o<-.12||o>.60)continue;
      const e=(A*sq(1-v*v)-u)*Math.min(1,(o+.12)*12,(.60-o)*12);if(e>0&&e/w>most)most=e/w;if(fw>0&&e>0){const c=u/A,a=(D*sq(Math.max(0,1-c*c))-v*D)*Math.min(1,(o+.12)*12,(.60-o)*12);if(a/w>ahead)ahead=a/w}}
    if(most<.002)break;hit=1;most=Math.min(most,.22)*g*(1-fw);ahead=Math.min(ahead,.25)*fw;px+=f[12]*most+f[15]*ahead;py+=f[13]*most+f[16]*ahead;pz+=f[14]*most+f[17]*ahead;const d=px*ax+py*ay+pz*az;px-=ax*d;py-=ay*d;pz-=az*d;const k=h/(sq(px*px+py*py+pz*pz)||1);px*=k;py*=k;pz*=k}
  if(!hit)return;const k=1/h;px*=k;py*=k;pz*=k;jt[0]=cx+px*h;jt[1]=cy+py*h;jt[2]=cz+pz*h;jt[6]=ay*pz-az*py;jt[7]=az*px-ax*pz;jt[8]=ax*py-ay*px}
function limb(f,o,ax,ay,az,bx,by,bz){let zx=bx-ax,zy=by-ay,zz=bz-az,l=1/(sq(zx*zx+zy*zy+zz*zz)||1);zx*=l;zy*=l;zz*=l;const x=jt[6],y=jt[7],z=jt[8];set(f,o,x,y,z,zy*z-zz*y,zz*x-zx*z,zx*y-zy*x,zx,zy,zz,ax,ay,az)}
const F=new Float32Array(192);
/* the right hand and the way its weapon points: the left one may have to follow it down the shaft. Nothing in here is allocated: this runs for every man, every step */
const wq=new Float64Array(6);
/* What a hand holds, for the turn of his wrist: 1 the right hand a haft; the left 2 a shield, 4 a second blade, 6 a bow */
const KL={w_bow:6};
const kind=m=>(m.w&&!m.dropW&&m.w!=='w_xbow'?1:0)+(m.lh?0:m.sh&&!m.dropS?KL[m.sh]||(m.sh[0]==='s'?2:4):0);
/* The wrist. The haft lies across the palm, 65 degrees off the line of the hand. The forearm rolls some way towards it (70 degrees at most), then the
   hand bends to it, up to 50 degrees whichever way. A fist looks the same on a haft whose head is at the thumb or at the little finger, so of the two it takes
   the one that asks less of the arm. In: the forearm's direction z and hinge x, the haft's direction a, how firmly it is held w.
   Out in hnd: the line of the hand, and the way across the palm. The line of the hand never jumps; the way across it may (extra() eases it). */
const hnd=new Float64Array(6),bz=new Float64Array(6),WR=.062,CG=.4226,SG=.9063,DC=.6428,DS=.766;
/* the line of the hand z and the way across it r, turned as the palm turns from g to a */
function bend(zx,zy,zz,rx,ry,rz,ax,ay,az){const gx=zx*CG+rx*SG,gy=zy*CG+ry*SG,gz=zz*CG+rz*SG;let c=gx*ax+gy*ay+gz*az,nx=gy*az-gz*ay,ny=gz*ax-gx*az,nz=gx*ay-gy*ax,s=sq(nx*nx+ny*ny+nz*nz);if(s<1e-5){bz[0]=zx;bz[1]=zy;bz[2]=zz;bz[3]=rx;bz[4]=ry;bz[5]=rz;return}nx/=s;ny/=s;nz/=s;if(c<DC){c=DC;s=DS}
  const d=(nx*zx+ny*zy+nz*zz)*(1-c);bz[0]=zx*c+(ny*zz-nz*zy)*s+nx*d;bz[1]=zy*c+(nz*zx-nx*zz)*s+ny*d;bz[2]=zz*c+(nx*zy-ny*zx)*s+nz*d;const e=(nx*rx+ny*ry+nz*rz)*(1-c);bz[3]=rx*c+(ny*rz-nz*ry)*s+nx*e;bz[4]=ry*c+(nz*rx-nx*rz)*s+ny*e;bz[5]=rz*c+(nx*ry-ny*rx)*s+nz*e}
function wrist(zx,zy,zz,xx,xy,xz,ax,ay,az,w){const yx=zy*xz-zz*xy,yy=zz*xx-zx*xz,yz=zx*xy-zy*xx;/* forearm's own y */
  const c=ax*zx+ay*zy+az*zz,px=ax*xx+ay*xy+az*xz,py=ax*yx+ay*yy+az*yz,r=1.4*px/(sq(px*px+py*py)+.2),co=cos(r),si=sin(r);
  /* how much better the haft lies with its head at the thumb */let u=.5-(2*(CG*c+SG*py*co)+.15)/.5;u=u<0?0:u>1?1:u*u*(3-2*u);let hx=0,hy=0,hz=0;
  for(let q=0;q<2;q++){const k=q?u:1-u,a=q?-si:si,e=q?-1:1;if(k<=0)continue;bend(zx,zy,zz,xx*a+yx*co,xy*a+yy*co,xz*a+yz*co,ax*e,ay*e,az*e);hx+=bz[0]*k;hy+=bz[1]*k;hz+=bz[2]*k;if(k>=.5){hnd[3]=bz[3];hnd[4]=bz[4];hnd[5]=bz[5]}}
  hx=hx*w+zx*(1-w);hy=hy*w+zy*(1-w);hz=hz*w+zz*(1-w);const l=1/(sq(hx*hx+hy*hy+hz*hz)||1);hnd[0]=hx*l;hnd[1]=hy*l;hnd[2]=hz*l}
/* the shoulder: it hangs on the collarbone, whose inner end is fast to the breastbone, and goes forward, up or back with the hand */
/* arm along EA, elbow towards EO (right arm; the chest's own turn) */const EA=[.3262,.9220,-.2085],EO=[.7832,-.3871,-.4866];const SCX=.022,SCY=.035,SCZ=.452,CHP=.26,CHB=.35;
function frames(P,st,fl,fr,cloak,wide=1,lh=0,rig=null,kd=1){const f=F,on=RIG.on;let xl=0,xr=0;if(on){xl=P[LEAN]*CHB;xl=xl>.2?.2:xl<-.2?-.2:xl;xr=P[ROLL]*CHB;xr=xr>.15?.15:xr<-.15?-.15:xr}
  const sl=sin(-P[LEAN]-xl),cl=cos(-P[LEAN]-xl),sr=sin(P[ROLL]+xr),cr=cos(P[ROLL]+xr),st_=sin(P[TWIST]),ct=cos(P[TWIST]);
  /* torso turn = turn z by twist, then x by -lean, then y by roll. X, Y and Z are the images of the three axes */
  const Xc=-sr+0,Xb=0-sl*Xc,X0=ct*cr-st_*Xb,X1=st_*cr+ct*Xb,X2=sl*0+cl*Xc,Y0=ct*0-st_*cl,Y1=st_*0+ct*cl,Y2=sl+0,Zb=0-sl*cr,Z0=ct*sr-st_*Zb,Z1=st_*sr+ct*Zb,Z2=sl*0+cl*cr;
  const hx=P[0],hy=P[1],hz=P[2];
  /* The back bends: the chest leans further than the line from the hips to it. Its frame is still told from the hips, as if the chest went all the way down */
  let ox=hx,oy=hy,oz=hz;if(xl||xr){const a=sin(-P[LEAN]),b=cos(-P[LEAN]),c=sin(P[ROLL]),d=cos(P[ROLL]),e=-a*d;ox+=(ct*c-st_*e-Z0)*CHP;oy+=(st_*c+ct*e-Z1)*CHP;oz+=(b*d-Z2)*CHP}
  const pt=P[TWIST]*.35+(P[PELV]||0),ps=sin(pt),pc=cos(pt);set(f,0,pc,ps,0,-ps,pc,0,0,0,1,hx,hy,hz);set(f,12,X0,X1,X2,Y0,Y1,Y2,Z0,Z1,Z2,ox,oy,oz);
  {const a=P[HYAW]-P[TWIST]*.8,b=-(P[HPIT]-P[LEAN]*.7-xl),ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b);/* Rz(a)*Rx(b) inside the torso */
    const m3=-sa*cb,m4=ca*cb,m6=sa*sb,m7=-ca*sb;
    set(f,24,X0*ca+Y0*sa+Z0*0,X1*ca+Y1*sa+Z1*0,X2*ca+Y2*sa+Z2*0,X0*m3+Y0*m4+Z0*sb,X1*m3+Y1*m4+Z1*sb,X2*m3+Y2*m4+Z2*sb,X0*m6+Y0*m7+Z0*cb,X1*m6+Y1*m7+Z1*cb,X2*m6+Y2*m7+Z2*cb,ox+Y0*.012+Z0*.60,oy+Y1*.012+Z1*.60,oz+Y2*.012+Z2*.60)}
  const s=SW[st]*wide,tw=P[TWIST]*.7,tc=cos(tw),ts=sin(tw);
  for(let q=0;q<2;q++){const i=rig&&rig.bow!=null?q:1-q,g=i?1:-1,h=i?HR:HL,gs=g*s;let sx=ox+X0*gs+Z0*.47,sy=oy+X1*gs+Z1*.47,sz=oz+X2*gs+Z2*.47;const px=g*.7,py=i?-.6:-.5,pz=i?-.5:-.6;let qx=tc*px-ts*py,qy=ts*px+tc*py,qz=pz;let hx_=P[h],hy_=P[h+1],hz_=P[h+2];if(rig){if(i&&rig.elb){/* drawing arm: elbow up and back */}if(i&&rig.bow!=null&&rig.bw>0){const w=rig.bw,f_=f;hx_+=(f_[165]-f_[159]*rig.bow-hx_)*w;hy_+=(f_[166]-f_[160]*rig.bow-hy_)*w;hz_+=(f_[167]-f_[161]*rig.bow-hz_)*w}else if(rig.R){if(i){hx_+=(rig.R[0]-hx_)*rig.fr;hy_+=(rig.R[1]-hy_)*rig.fr;hz_+=(rig.R[2]-hz_)*rig.fr}else{const a=P[HR]+wq[3]*lh,b=P[HR+1]+wq[4]*lh,c=P[HR+2]+wq[5]*lh;hx_=a+(rig.L[0]-a)*rig.fl;hy_=b+(rig.L[1]-b)*rig.fl;hz_=c+(rig.L[2]-c)*rig.fl}}}
    if(i===0&&lh&&!(rig&&rig.R)){hx_=wq[0]+wq[3]*lh;hy_=wq[1]+wq[4]*lh;hz_=wq[2]+wq[5]*lh}const eb=i&&rig&&rig.elb?rig.elb:0;
    if(on){/* the shoulder goes after the hand, and further when the arm is at its end */const dx=hx_-sx,dy=hy_-sy,dz=hz_-sz,L=sq(dx*dx+dy*dy+dz*dz)||1e-4,q=1/(L>.58?L:.58),u=(dx*X0+dy*X1+dz*X2)*g*q,v=(dx*Y0+dy*Y1+dz*Y2)*q,w=(dx*Z0+dy*Z1+dz*Z2)*q;let k=(L-.48)/.12;k=k<0?0:k>1?1:k;k=k*k*(3-2*k)*.03;
      const a=s-SCX,b=-SCY+(v>0?.045*v:.030*v)+(u<0?-.03*u:0)+v*k,c=.47-SCZ+(w>0?.055*w:.012*w)+w*k,e=sq((a*a+SCY*SCY+(.47-SCZ)*(.47-SCZ))/(a*a+b*b+c*c)),x=g*(SCX+a*e),y=SCY+b*e,z=SCZ+c*e;
      sx=ox+X0*x+Y0*y+Z0*z;sy=oy+X1*x+Y1*y+Z1*z;sz=oz+X2*x+Y2*y+Z2*z}
    /* the way the thing in this hand lies */
    let ga=0,gb=0,gc=0,gw=0,ux=1,uy=0,na=0,nb=0,nc=0;if(i===0){na=P[SN];nb=P[SN+1];nc=P[SN+2];const l=1/(hyp3(na,nb,nc)||1);na*=l;nb*=l;nc*=l;/* u = n x z */ux=nb;uy=-na;let q=hyp3(ux,uy,0);if(q<.05){ux=1;uy=0;q=1}ux/=q;uy/=q}
    if(on){if(i){if(kd&1){gw=1;ga=P[WD];gb=P[WD+1];gc=P[WD+2]}if(rig){if(rig.R)gw*=1-rig.fr;else if(rig.bow!=null)gw*=1-(rig.bw>0?rig.bw:0)}}
      else{if(lh){gw=1;ga=wq[3];gb=wq[4];gc=wq[5]}else if(kd&6){gw=1;if((kd&6)===2){ga=ux;gb=uy}else if((kd&6)===4){ga=na;gb=nb;gc=nc}else{ga=uy*nc;gb=-ux*nc;gc=ux*nb-uy*na}}if(rig&&rig.R)gw*=1-rig.fl}
      if(gw>.01){const l=1/(sq(ga*ga+gb*gb+gc*gc)||1);ga*=l;gb*=l;gc*=l}else gw=0}
    if(on){/* The elbow is carried round with the arm: from the way it points when the arm lies along EA, by the shortest turn from there to where the arm
       is now. A pole fixed in space flips the elbow when the hand passes it; this one only could straight behind the back, where no hand goes */
      const a=g*EA[0],b=EA[1],c=EA[2],u=g*EO[0],v=EO[1],w=EO[2],X=tc*a-ts*b,Y=ts*a+tc*b,U=tc*u-ts*v,V=ts*u+tc*v;let dx=hx_-sx,dy=hy_-sy,dz=hz_-sz;const l=1/(sq(dx*dx+dy*dy+dz*dz)||1);dx*=l;dy*=l;dz*=l;
      let k=1+X*dx+Y*dy+c*dz;k=(U*dx+V*dy+w*dz)/(k>.06?k:.06);qx=U-(X+dx)*k;qy=V-(Y+dy)*k;qz=w-(c+dz)*k}
    reach(sx,sy,sz,hx_,hy_,hz_,.30,.28,qx,qy-eb*1.25,qz+eb*.62);let vx=0,vy=0,vz=0;
    if(gw){const l=1/.28;wrist((jt[3]-jt[0])*l,(jt[4]-jt[1])*l,(jt[5]-jt[2])*l,jt[6],jt[7],jt[8],ga,gb,gc,gw);vx=hnd[0]*WR;vy=hnd[1]*WR;vz=hnd[2]*WR;reach(sx,sy,sz,hx_-vx,hy_-vy,hz_-vz,.30,.28-WR,qx,qy-eb*1.25,qz+eb*.62)}
    elbow(f,g,st,sx,sy,sz);const o=i?60:36;limb(f,o,sx,sy,sz,jt[0],jt[1],jt[2]);limb(f,o+12,jt[0],jt[1],jt[2],jt[3],jt[4],jt[5]);
    let wx=jt[3]+vx,wy=jt[4]+vy,wz=jt[5]+vz;if(i&&rig&&rig.R){wx=P[HR];wy=P[HR+1];wz=P[HR+2]}if(i===0)set(f,156,ux,uy,0,na,nb,nc,uy*nc,-ux*nc,ux*nb-uy*na,wx,wy,wz);
    else{let a=P[WD],b=P[WD+1],c=P[WD+2];const l=1/(hyp3(a,b,c)||1);a*=l;b*=l;c*=l;wq[0]=wx;wq[1]=wy;wq[2]=wz;wq[3]=a;wq[4]=b;wq[5]=c;let ex=P[ED],ey=P[ED+1],ez=P[ED+2];const d=ex*a+ey*b+ez*c;ex-=a*d;ey-=b*d;ez-=c*d;let q=hyp3(ex,ey,ez);if(q<.05){ex=-c*a;ey=-c*b;ez=1-c*c;q=hyp3(ex,ey,ez);if(q<.05){ex=0;ey=1;ez=0;q=1}}ex/=q;ey/=q;ez/=q;set(f,168,ex,ey,ez,a,b,c,ey*c-ez*b,ez*a-ex*c,ex*b-ey*a,wx,wy,wz)}}
  for(let i=0;i<2;i++){const g=i?1:-1,q=i?fr:fl,sx=hx+pc*g*.10,sy=hy+ps*g*.10,sz=hz-.02,ya=q[3]||0;reach(sx,sy,sz,q[0],q[1]-.01,q[2]+.05,.44,.43,g*.12-sin(ya)*.8,cos(ya),0);const o=i?120:84;limb(f,o,sx,sy,sz,jt[0],jt[1],jt[2]);limb(f,o+12,jt[0],jt[1],jt[2],jt[3],jt[4],jt[5]);const p=-P[PL+i],cp=cos(p),sp=sin(p),cy=cos(ya),sy_=sin(ya);set(f,o+24,cy,sy_,0,-sy_*cp,cy*cp,sp,sy_*sp,-cy*sp,cp,jt[3],jt[4],jt[5])}
  {const a=P[TWIST]*.6,ca=cos(a),sa=sin(a),b=cloak[0],cb=cos(b),sb=sin(b),c=cloak[1],cc=cos(c),sc=sin(c);/* Rz(a)*Rx(b)*Ry(c), a column at a time */let x=cc,z=-sc+0,y=0-sb*z;f[180]=ca*x-sa*y;f[181]=sa*x+ca*y;f[182]=0+cb*z;f[183]=0-sa*cb;f[184]=0+ca*cb;f[185]=sb;x=sc;z=cc;y=0-sb*z;f[186]=ca*x-sa*y;f[187]=sa*x+ca*y;f[188]=0+cb*z;f[189]=ox+Y0*-.12+Z0*.50;f[190]=oy+Y1*-.12+Z1*.50;f[191]=oz+Y2*-.12+Z2*.50}
  return f}
const bindP=new Float32Array(N);bindP[HZ]=1;bindP.set([-.64,0,1.09],HL);bindP.set([.64,0,1.09],HR);bindP.set([0,1,0],WD);bindP.set([0,1,0],SN);bindP.set([1,0,0],ED);
/* The joints only the drawing has, from the sixteen the fight knows (M, axes as long as the man's size k). gr, gl: how firmly each hand holds what kind() says.
   A sleeve has to turn from the way the chest faces to the way the elbow bends. Told by the arm's direction alone, that turn has one bad spot on the ball of
   directions, and here it lies behind the back and up, where no arm goes. */
const E=new Float32Array(RW),D0=[0,1,2].map(()=>new Float64Array(3)),RF=[.550,.600,-.581],R1=[.737,-.676,0];let D0st=-1;
function half(o,xx,xy,xz,ax,ay,az,bx,by,bz,k,x,y,z){/* a hinge: halfway between two bones that share the axis x */let zx=ax+bx,zy=ay+by,zz=az+bz;const l=1/(sq(zx*zx+zy*zy+zz*zz)||1);zx*=l;zy*=l;zz*=l;const q=1/k;set(E,o,xx,xy,xz,(zy*xz-zz*xy),(zz*xx-zx*xz),(zx*xy-zy*xx),zx*k,zy*k,zz*k,x,y,z)}
function swing(o,dx,dy,dz,g,ax,ay,az,bx,by,bz,cx,cy,cz,k,x,y,z){/* the frame that goes with an arm pointing to d, told in the collarbone's own axes a b c */
  const s=1/(1+RF[0]*dx+RF[1]*dy+RF[2]*dz+1e-3),h=(dx*R1[0]+dy*R1[1]+dz*R1[2])*s;let ux=R1[0]-h*(RF[0]+dx),uy=R1[1]-h*(RF[1]+dy),uz=R1[2]-h*(RF[2]+dz);const e=ux*dx+uy*dy+uz*dz;ux-=dx*e;uy-=dy*e;uz-=dz*e;const l=1/(sq(ux*ux+uy*uy+uz*uz)||1);ux*=l;uy*=l;uz*=l;
  const vx=dy*uz-dz*uy,vy=dz*ux-dx*uz,vz=dx*uy-dy*ux,w=(p,q,r,i)=>{p*=g;E[i]=(ax*p+bx*q+cx*r)*k;E[i+1]=(ay*p+by*q+cy*r)*k;E[i+2]=(az*p+bz*q+cz*r)*k};w(ux,uy,uz,o);w(vx,vy,vz,o+3);w(dx,dy,dz,o+6);E[o+9]=x;E[o+10]=y;E[o+11]=z}
function extra(M,st,k,kd,lh,gr,gl,near,mem,T,qh){const q=1/k;
  {/* waist: a bow from the hips to the bottom of the chest */let zx=M[6]+M[18],zy=M[7]+M[19],zz=M[8]+M[20];const l=1/(sq(zx*zx+zy*zy+zz*zz)||1);zx*=l;zy*=l;zz*=l;let yx=M[3]+M[15],yy=M[4]+M[16],yz=M[5]+M[17];const d=yx*zx+yy*zy+yz*zz;yx-=zx*d;yy-=zy*d;yz-=zz*d;const n=1/(sq(yx*yx+yy*yy+yz*yz)||1);yx*=n;yy*=n;yz*=n;
    set(E,192,(yy*zz-yz*zy)*k,(yz*zx-yx*zz)*k,(yx*zy-yy*zx)*k,yx*k,yy*k,yz*k,zx*k,zy*k,zz*k,(M[9]+M[21]+M[18]*CHP)*.5+(M[6]-M[18])*CHP*.125,(M[10]+M[22]+M[19]*CHP)*.5+(M[7]-M[19])*CHP*.125,(M[11]+M[23]+M[20]*CHP)*.5+(M[8]-M[20])*CHP*.125)}
  for(let i=0;i<2;i++){const g=i?1:-1,o=i?60:36,u=o+12,c=(17+i)*12,X=M[21]+M[12]*g*SCX+M[15]*SCY+M[18]*SCZ,Y=M[22]+M[13]*g*SCX+M[16]*SCY+M[19]*SCZ,Z=M[23]+M[14]*g*SCX+M[17]*SCY+M[20]*SCZ,sx=M[o+9],sy=M[o+10],sz=M[o+11];
    /* collarbone */let ax=(sx-X)*g,ay=(sy-Y)*g,az=(sz-Z)*g;{const l=1/(sq(ax*ax+ay*ay+az*az)||1);ax*=l;ay*=l;az*=l}let cx=M[18]*q,cy=M[19]*q,cz=M[20]*q;{const d=ax*cx+ay*cy+az*cz;cx-=ax*d;cy-=ay*d;cz-=az*d;const l=1/(sq(cx*cx+cy*cy+cz*cz)||1);cx*=l;cy*=l;cz*=l}const bx=cy*az-cz*ay,by=cz*ax-cx*az,bz=cx*ay-cy*ax;
    set(E,c,ax*k,ay*k,az*k,bx*k,by*k,bz*k,cx*k,cy*k,cz*k,X,Y,Z);
    /* hand */const zx=M[u+6]*q,zy=M[u+7]*q,zz=M[u+8]*q,xx=M[u]*q,xy=M[u+1]*q,xz=M[u+2]*q,w=i?gr:gl,n=i||lh?171:(kd&6)===2?156:(kd&6)===4?159:162,yx=zy*xz-zz*xy,yy=zz*xx-zx*xz,yz=zx*xy-zy*xx;
    let r=0,hx=zx,hy=zy,hz=zz;if(w>.01){wrist(zx,zy,zz,xx,xy,xz,M[n]*q,M[n+1]*q,M[n+2]*q,w);hx=hnd[0];hy=hnd[1];hz=hnd[2];
      /* how far the forearm has rolled: the way across the palm, with the bend of the wrist taken out */const a=hnd[3],b=hnd[4],c=hnd[5],e=(a*zx+b*zy+c*zz)/(1+hx*zx+hy*zy+hz*zz),x=a-(hx+zx)*e,y=b-(hy+zy)*e,z=c-(hz+zz)*e;r=Math.atan2(x*xx+y*xy+z*xz,x*yx+y*yy+z*yz)*w}
    /* a man told by his joints (joints.js) has said how his hands lie */
    if(qh){const j=i*3,s=sin(qh[j]),c=cos(qh[j]),d=qh[j+1],e=qh[j+2],a=cos(d)*cos(e),b=sin(d)*cos(e),n=sin(e)*g;r=qh[j];hx=zx*a+(yx*c+xx*s)*b+(xx*c-yx*s)*n;hy=zy*a+(yy*c+xy*s)*b+(xy*c-yy*s)*n;hz=zz*a+(yz*c+xz*s)*b+(xz*c-yz*s)*n}
    /* the roll of each forearm as it was last drawn: a changed grip takes a moment */
    else if(mem){const d=T-mem[2+i];if(d>=0&&d<.25)r=mem[i]+(r-mem[i])*(1-Math.exp(-d*28));mem[i]=r;mem[2+i]=T}
    const co=cos(r),si=sin(r),rx=xx*si+yx*co,ry=xy*si+yy*co,rz=xz*si+yz*co,d=(rx*hx+ry*hy+rz*hz)/(1+hx*zx+hy*zy+hz*zz);let px=rx-(hx+zx)*d,py=ry-(hy+zy)*d,pz=rz-(hz+zz)*d;const l=1/(sq(px*px+py*py+pz*pz)||1);px*=l;py*=l;pz*=l;
    const ex=M[u+9],ey=M[u+10],ez=M[u+11],fl=(.28-WR)*k;
    set(E,(19+i)*12,(py*hz-pz*hy)*k,(pz*hx-px*hz)*k,(px*hy-py*hx)*k,px*k,py*k,pz*k,hx*k,hy*k,hz*k,ex+zx*fl+hx*WR*k,ey+zy*fl+hy*WR*k,ez+zz*fl+hz*WR*k);
    if(!near)continue;
    /* the forearm rolls with the hand */set(E,(23+i)*12,(ry*zz-rz*zy)*k,(rz*zx-rx*zz)*k,(rx*zy-ry*zx)*k,rx*k,ry*k,rz*k,zx*k,zy*k,zz*k,ex,ey,ez);
    {const c=cos(r*.5),e=sin(r*.5),a=xx*e+yx*c,b=xy*e+yy*c,g_=xz*e+yz*c;set(E,(21+i)*12,(b*zz-g_*zy)*k,(g_*zx-a*zz)*k,(a*zy-b*zx)*k,a*k,b*k,g_*k,zx*k,zy*k,zz*k,ex,ey,ez)}
    /* elbow */half((25+i)*12,M[u],M[u+1],M[u+2],M[o+6],M[o+7],M[o+8],M[u+6],M[u+7],M[u+8],k,ex,ey,ez);
    /* shoulder */const tx=M[o+6]*q,ty=M[o+7]*q,tz=M[o+8]*q,dx=(tx*ax+ty*ay+tz*az)*g,dy=tx*bx+ty*by+tz*bz,dz=tx*cx+ty*cy+tz*cz,B=D0[st];if(D0st===st){B[0]=dx;B[1]=dy;B[2]=dz}
    swing((29+i)*12,dx,dy,dz,g,ax,ay,az,bx,by,bz,cx,cy,cz,k,sx,sy,sz);{let a=dx+B[0],b=dy+B[1],d=dz+B[2];const l=1/(sq(a*a+b*b+d*d)||1);swing((27+i)*12,a*l,b*l,d*l,g,ax,ay,az,bx,by,bz,cx,cy,cz,k,sx,sy,sz)}
    /* knee */const h=i?120:84,j=h+12;half((31+i)*12,M[j],M[j+1],M[j+2],M[h+6],M[h+7],M[h+8],M[j+6],M[j+7],M[j+8],k,M[j+9],M[j+10],M[j+11])}
  return E}
/* the meshes were made on the old man: his shoulders where they are nailed */
const BI=[0,1,2].map(s=>{const f=new Float32Array(RW),on=RIG.on;RIG.on=false;f.set(frames(bindP,s,[-.13,0,.07,0],[.13,0,.07,0],[0,0],1,0,null,0));RIG.on=on;D0st=s;extra(f,s,1,0,0,0,0,true);D0st=-1;f.set(E.subarray(192),192);return f});
/* root = {x,y,h,fall,slide,spin}; writes 3 rows of 4 per joint */
const LIMB=[0,0,0,1,1,1,1,1,1,0,1,1,0,0,0,0];
function solve(m,row,out){
  if(row>=0&&m.svx===m.x&&m.svy===m.y&&m.svh===m.h)return pack(m,row,out);/* nothing has moved him since the step: the frames are there already, and for a man seen less often they are the ones to show */
  const f=m.jq?m.jw<1?RIG.over(frames(m.P,m.st,m.fl,m.fr,m.cl,m.sw||1,m.lh||0,m.rig,kind(m)),RIG.q(m),m.jw):RIG.q(m):frames(m.P,m.st,m.fl,m.fr,m.cl,m.sw||1,m.lh||0,m.rig,kind(m)),M=m.M,k=m.k||1;const a=m.h-Math.PI/2,ca=cos(a),sa=sin(a),fa=m.fall,cf=cos(fa),sf=sin(fa),lift=.13*k*Math.min(1,Math.abs(fa)/1.5)*(fa<0?1.25:1)+(m.z||0)+(m.air||0),sl=m.slide*k,X=m.x,Y=m.y;
  for(let o=0;o<192;o+=12){
    for(let i=o;i<o+9;i+=3){const x=f[i]*k,y=f[i+1]*k,z=f[i+2]*k,y1=cf*y-sf*z+0;M[i]=ca*x-sa*y1+0;M[i+1]=sa*x+ca*y1+0;M[i+2]=sf*y+cf*z+0}
    const x=f[o+9]*k,y=f[o+10]*k,z=f[o+11]*k,y1=cf*y-sf*z+sl;M[o+9]=ca*x-sa*y1+X;M[o+10]=sa*x+ca*y1+Y;M[o+11]=sf*y+cf*z+lift}
  if(row>=0)pack(m,row,out)}
/* the frames as the bones texture wants them: against the bind pose, three rows of four a joint. near false: only the joints the far meshes use */
function pack(m,row,out,near=true){const M=m.M,B=BI[m.st],bk=m.bk||1,hd=m.hd||1,rb=sq(bk),end=near?NB:NF,at=row*RW,r=m.rig,kd=kind(m),lh=m.lh||0;
  extra(M,m.st,m.k||1,kd,lh,kd&1?r?r.R?1-r.fr:r.bow!=null&&r.bw>0?1-r.bw:1:1:0,lh||kd&6?r&&r.R?1-r.fl:1:0,near,m.hrl||(m.hrl=new Float64Array([0,0,-9,-9])),typeof Fight!=='undefined'?Fight.T:0,m.jq&&!(m.jw<.5)?m.jh:null);
  for(let b=0;b<end;b++){const o=b*12,t=at+o,N=b<16?M:E;if(b===13||b===14){for(let k=0;k<3;k++){out[t+k*4]=M[o+k];out[t+k*4+1]=M[o+3+k];out[t+k*4+2]=M[o+6+k];out[t+k*4+3]=M[o+9+k]}continue}
    const u=b===2?hd:b<2||b>15||LIMB[b]||b===15?bk:rb,v=b===15?1:u,w=b===2?hd:1;for(let k=0;k<3;k++){const A=N[o+k]*u,C=N[o+3+k]*v,D=N[o+6+k]*w,e=A*B[o]+C*B[o+3]+D*B[o+6],g=A*B[o+1]+C*B[o+4]+D*B[o+7],h=A*B[o+2]+C*B[o+5]+D*B[o+8];out[t+k*4]=e;out[t+k*4+1]=g;out[t+k*4+2]=h;out[t+k*4+3]=N[o+9+k]-(e*B[o+9]+g*B[o+10]+h*B[o+11])}}}
/* point given in a joint's own space to the world, after solve() */
const world=(m,b,x,y,z)=>{const M=m.M,o=b*12;return[M[o]*x+M[o+3]*y+M[o+6]*z+M[o+9],M[o+1]*x+M[o+4]*y+M[o+7]*z+M[o+10],M[o+2]*x+M[o+5]*y+M[o+8]*z+M[o+11]]};
const local=(m,b,p,dir)=>{const M=m.M,o=b*12,q=1/(dir?(m.k||1):(m.k||1)**2),x=(p[0]-(dir?0:M[o+9]))*q,y=(p[1]-(dir?0:M[o+10]))*q,z=(p[2]-(dir?0:M[o+11]))*q;return[M[o]*x+M[o+1]*y+M[o+2]*z,M[o+3]*x+M[o+4]*y+M[o+5]*z,M[o+6]*x+M[o+7]*y+M[o+8]*z]};
const turnD=(m,b,v)=>{const M=m.M,o=b*12;return[M[o]*v[0]+M[o+3]*v[1]+M[o+6]*v[2],M[o+1]*v[0]+M[o+4]*v[1]+M[o+7]*v[2],M[o+2]*v[0]+M[o+5]*v[1]+M[o+8]*v[2]]};
/* a point in joint b's own space (as local() gives it) to the bind-pose model space of build st, where the mesh vertices live (paint.js vO) */
const toBind=(st,b,l)=>{const B=BI[st],o=b*12;return[B[o]*l[0]+B[o+3]*l[1]+B[o+6]*l[2]+B[o+9],B[o+1]*l[0]+B[o+4]*l[1]+B[o+7]*l[2]+B[o+10],B[o+2]*l[0]+B[o+5]*l[1]+B[o+8]*l[2]+B[o+11]]};
// Shift the hips toward a shield contact beyond arm reach. Use the same
// shoulder transform as frames(), without lengthening either arm segment.
function brace(m,P,w){
  const x=-SW[m.st]*(m.sw||1),a=Math.cos(P[ROLL])*x+Math.sin(P[ROLL])*.47;
  const c=-Math.sin(P[ROLL])*x+Math.cos(P[ROLL])*.47,b=Math.sin(P[LEAN])*c;
  const co=Math.cos(P[TWIST]),si=Math.sin(P[TWIST]);
  const dx=P[HL]-P[HX]-co*a+si*b,dy=P[HL+1]-P[HY]-si*a-co*b;
  const dz=P[HL+2]-P[HZ]-Math.cos(P[LEAN])*c,L=Math.hypot(dx,dy,dz);
  if(L<=.575)return;
  const k=Math.min(.115,L-.575)*w/L;
  P[HX]+=dx*k;P[HY]+=dy*k;P[HZ]+=dz*k;
}
return{SZ,RIG,NB,RW,NF,kind,wrist,hnd,brace,frames,PELV,N,HX,HY,HZ,LEAN,ROLL,TWIST,HYAW,HPIT,HL,HR,WD,SN,ED,PL,PR,solve,pack,world,local,turnD,BI,toBind}})();
