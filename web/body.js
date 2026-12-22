/* A man's pose is 25 numbers (and slot 29, PELV: how far the hips turn on their own, against the shoulders). solve() turns it into 16 joint matrices, with arms and legs that reach for exact points. */
const Body=(()=>{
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
function frames(P,st,fl,fr,cloak,wide=1,lh=0,rig=null){const f=F,sl=sin(-P[LEAN]),cl=cos(-P[LEAN]),sr=sin(P[ROLL]),cr=cos(P[ROLL]),st_=sin(P[TWIST]),ct=cos(P[TWIST]);
  /* torso turn = turn z by twist, then x by -lean, then y by roll. X, Y and Z are the images of the three axes */
  const Xc=-sr+0,Xb=0-sl*Xc,X0=ct*cr-st_*Xb,X1=st_*cr+ct*Xb,X2=sl*0+cl*Xc,Y0=ct*0-st_*cl,Y1=st_*0+ct*cl,Y2=sl+0,Zb=0-sl*cr,Z0=ct*sr-st_*Zb,Z1=st_*sr+ct*Zb,Z2=sl*0+cl*cr;
  const hx=P[0],hy=P[1],hz=P[2];
  const pt=P[TWIST]*.35+(P[PELV]||0),ps=sin(pt),pc=cos(pt);set(f,0,pc,ps,0,-ps,pc,0,0,0,1,hx,hy,hz);set(f,12,X0,X1,X2,Y0,Y1,Y2,Z0,Z1,Z2,hx,hy,hz);
  {const a=P[HYAW]-P[TWIST]*.8,b=-(P[HPIT]-P[LEAN]*.7),ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b);/* Rz(a)*Rx(b) inside the torso */
    const m3=-sa*cb,m4=ca*cb,m6=sa*sb,m7=-ca*sb;
    set(f,24,X0*ca+Y0*sa+Z0*0,X1*ca+Y1*sa+Z1*0,X2*ca+Y2*sa+Z2*0,X0*m3+Y0*m4+Z0*sb,X1*m3+Y1*m4+Z1*sb,X2*m3+Y2*m4+Z2*sb,X0*m6+Y0*m7+Z0*cb,X1*m6+Y1*m7+Z1*cb,X2*m6+Y2*m7+Z2*cb,hx+Y0*.012+Z0*.60,hy+Y1*.012+Z1*.60,hz+Y2*.012+Z2*.60)}
  const s=SW[st]*wide,tw=P[TWIST]*.7,tc=cos(tw),ts=sin(tw);
  for(let q=0;q<2;q++){const i=rig&&rig.bow!=null?q:1-q,g=i?1:-1,h=i?HR:HL,gs=g*s,sx=hx+X0*gs+Z0*.47,sy=hy+X1*gs+Z1*.47,sz=hz+X2*gs+Z2*.47;const px=g*.7,py=i?-.6:-.5,pz=i?-.5:-.6;const qx=tc*px-ts*py,qy=ts*px+tc*py;let hx_=P[h],hy_=P[h+1],hz_=P[h+2];if(rig){if(i&&rig.elb){/* drawing arm: elbow up and back */}if(i&&rig.bow!=null&&rig.bw>0){const w=rig.bw,f_=f;hx_+=(f_[165]-f_[159]*rig.bow-hx_)*w;hy_+=(f_[166]-f_[160]*rig.bow-hy_)*w;hz_+=(f_[167]-f_[161]*rig.bow-hz_)*w}else if(rig.R){if(i){hx_+=(rig.R[0]-hx_)*rig.fr;hy_+=(rig.R[1]-hy_)*rig.fr;hz_+=(rig.R[2]-hz_)*rig.fr}else{const a=P[HR]+wq[3]*lh,b=P[HR+1]+wq[4]*lh,c=P[HR+2]+wq[5]*lh;hx_=a+(rig.L[0]-a)*rig.fl;hy_=b+(rig.L[1]-b)*rig.fl;hz_=c+(rig.L[2]-c)*rig.fl}}}
    if(i===0&&lh&&!(rig&&rig.R)){hx_=wq[0]+wq[3]*lh;hy_=wq[1]+wq[4]*lh;hz_=wq[2]+wq[5]*lh}const eb=i&&rig&&rig.elb?rig.elb:0;reach(sx,sy,sz,hx_,hy_,hz_,.30,.28,qx,qy-eb*1.25,pz+eb*.62);elbow(f,g,st,sx,sy,sz);const o=i?60:36;limb(f,o,sx,sy,sz,jt[0],jt[1],jt[2]);limb(f,o+12,jt[0],jt[1],jt[2],jt[3],jt[4],jt[5]);
    let wx=jt[3],wy=jt[4],wz=jt[5];if(i&&rig&&rig.R){wx=P[HR];wy=P[HR+1];wz=P[HR+2]}if(i===0){let a=P[SN],b=P[SN+1],c=P[SN+2];const l=1/(hyp3(a,b,c)||1);a*=l;b*=l;c*=l;/* u = n x z */let ux=b,uy=-a,uz=0,q=hyp3(ux,uy,0);if(q<.05){ux=1;uy=0;q=1}ux/=q;uy/=q;set(f,156,ux,uy,uz,a,b,c,uy*c-uz*b,uz*a-ux*c,ux*b-uy*a,wx,wy,wz)}
    else{let a=P[WD],b=P[WD+1],c=P[WD+2];const l=1/(hyp3(a,b,c)||1);a*=l;b*=l;c*=l;wq[0]=wx;wq[1]=wy;wq[2]=wz;wq[3]=a;wq[4]=b;wq[5]=c;let ex=P[ED],ey=P[ED+1],ez=P[ED+2];const d=ex*a+ey*b+ez*c;ex-=a*d;ey-=b*d;ez-=c*d;let q=hyp3(ex,ey,ez);if(q<.05){ex=-c*a;ey=-c*b;ez=1-c*c;q=hyp3(ex,ey,ez);if(q<.05){ex=0;ey=1;ez=0;q=1}}ex/=q;ey/=q;ez/=q;set(f,168,ex,ey,ez,a,b,c,ey*c-ez*b,ez*a-ex*c,ex*b-ey*a,wx,wy,wz)}}
  for(let i=0;i<2;i++){const g=i?1:-1,q=i?fr:fl,sx=hx+pc*g*.10,sy=hy+ps*g*.10,sz=hz-.02,ya=q[3]||0;reach(sx,sy,sz,q[0],q[1]-.01,q[2]+.05,.44,.43,g*.12-sin(ya)*.8,cos(ya),0);const o=i?120:84;limb(f,o,sx,sy,sz,jt[0],jt[1],jt[2]);limb(f,o+12,jt[0],jt[1],jt[2],jt[3],jt[4],jt[5]);const p=-P[PL+i],cp=cos(p),sp=sin(p),cy=cos(ya),sy_=sin(ya);set(f,o+24,cy,sy_,0,-sy_*cp,cy*cp,sp,sy_*sp,-cy*sp,cp,jt[3],jt[4],jt[5])}
  {const a=P[TWIST]*.6,ca=cos(a),sa=sin(a),b=cloak[0],cb=cos(b),sb=sin(b),c=cloak[1],cc=cos(c),sc=sin(c);/* Rz(a)*Rx(b)*Ry(c), a column at a time */let x=cc,z=-sc+0,y=0-sb*z;f[180]=ca*x-sa*y;f[181]=sa*x+ca*y;f[182]=0+cb*z;f[183]=0-sa*cb;f[184]=0+ca*cb;f[185]=sb;x=sc;z=cc;y=0-sb*z;f[186]=ca*x-sa*y;f[187]=sa*x+ca*y;f[188]=0+cb*z;f[189]=hx+Y0*-.12+Z0*.50;f[190]=hy+Y1*-.12+Z1*.50;f[191]=hz+Y2*-.12+Z2*.50}
  return f}
const bindP=new Float32Array(N);bindP[HZ]=1;bindP.set([-.64,0,1.09],HL);bindP.set([.64,0,1.09],HR);bindP.set([0,1,0],WD);bindP.set([0,1,0],SN);bindP.set([1,0,0],ED);
const BI=[0,1,2].map(s=>{const f=Float32Array.from(frames(bindP,s,[-.13,0,.07,0],[.13,0,.07,0],[0,0]));return f});
/* root = {x,y,h,fall,slide,spin}; writes 3 rows of 4 per joint */
const LIMB=[0,0,0,1,1,1,1,1,1,0,1,1,0,0,0,0];
function solve(m,row,out){
  if(row>=0&&m.svx===m.x&&m.svy===m.y&&m.svh===m.h)return pack(m,row,out);/* nothing has moved him since the step: the frames are there already, and for a man seen less often they are the ones to show */
  const f=frames(m.P,m.st,m.fl,m.fr,m.cl,m.sw||1,m.lh||0,m.rig),M=m.M,k=m.k||1;const a=m.h-Math.PI/2,ca=cos(a),sa=sin(a),fa=m.fall,cf=cos(fa),sf=sin(fa),lift=.13*k*Math.min(1,Math.abs(fa)/1.5)*(fa<0?1.25:1)+(m.z||0)+(m.air||0),sl=m.slide*k,X=m.x,Y=m.y;
  for(let o=0;o<192;o+=12){
    for(let i=o;i<o+9;i+=3){const x=f[i]*k,y=f[i+1]*k,z=f[i+2]*k,y1=cf*y-sf*z+0;M[i]=ca*x-sa*y1+0;M[i+1]=sa*x+ca*y1+0;M[i+2]=sf*y+cf*z+0}
    const x=f[o+9]*k,y=f[o+10]*k,z=f[o+11]*k,y1=cf*y-sf*z+sl;M[o+9]=ca*x-sa*y1+X;M[o+10]=sa*x+ca*y1+Y;M[o+11]=sf*y+cf*z+lift}
  if(row>=0)pack(m,row,out)}
/* the frames as the bones texture wants them: against the bind pose, three rows of four a joint */
function pack(m,row,out){const M=m.M,B=BI[m.st],bk=m.bk||1,hd=m.hd||1,rb=Math.sqrt(bk);
  for(let b=0;b<16;b++){const o=b*12,t=row*192+o;if(b===13||b===14){for(let k=0;k<3;k++){out[t+k*4]=M[o+k];out[t+k*4+1]=M[o+3+k];out[t+k*4+2]=M[o+6+k];out[t+k*4+3]=M[o+9+k]}}
    else{const u=b===2?hd:b<2||LIMB[b]||b===15?bk:rb,v=b===15?1:u,w=b===2?hd:1;for(let k=0;k<3;k++){const A=M[o+k]*u,C=M[o+3+k]*v,D=M[o+6+k]*w;const e=A*B[o]+C*B[o+3]+D*B[o+6],g=A*B[o+1]+C*B[o+4]+D*B[o+7],h=A*B[o+2]+C*B[o+5]+D*B[o+8];out[t+k*4]=e;out[t+k*4+1]=g;out[t+k*4+2]=h;out[t+k*4+3]=M[o+9+k]-(e*B[o+9]+g*B[o+10]+h*B[o+11])}}}}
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
return{brace,frames,PELV,N,HX,HY,HZ,LEAN,ROLL,TWIST,HYAW,HPIT,HL,HR,WD,SN,ED,PL,PR,solve,pack,world,local,turnD,BI,toBind}})();
