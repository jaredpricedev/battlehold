/* A man's pose is 25 numbers (and slot 29, PELV: how far the hips turn on their own, against the shoulders). solve() turns it into 16 joint matrices, with arms and legs that reach for exact points. */
const Body=(()=>{
const PELV=29,N=25,HX=0,HY=1,HZ=2,LEAN=3,ROLL=4,TWIST=5,HYAW=6,HPIT=7,HL=8,HR=11,WD=14,SN=17,ED=20,PL=23,PR=24;
const sin=Math.sin,cos=Math.cos,sq=Math.sqrt;
/* a frame is 12 numbers: x axis, y axis, z axis, origin */
const set=(f,o,ax,ay,az,bx,by,bz,cx,cy,cz,x,y,z)=>{f[o]=ax;f[o+1]=ay;f[o+2]=az;f[o+3]=bx;f[o+4]=by;f[o+5]=bz;f[o+6]=cx;f[o+7]=cy;f[o+8]=cz;f[o+9]=x;f[o+10]=y;f[o+11]=z};
const SW=[.205*.94,.205*1.03,.205*1.12];
const jt=new Float32Array(9);
/* two-bone reach from s to t; writes the joint, the reached end and the hinge axis */
function reach(sx,sy,sz,tx,ty,tz,l1,l2,px,py,pz){let dx=tx-sx,dy=ty-sy,dz=tz-sz,L=sq(dx*dx+dy*dy+dz*dz)||1e-4;const m=(l1+l2)*.995;let k=1;if(L>m){k=m/L;L=m}dx*=k;dy*=k;dz*=k;const ux=dx/L,uy=dy/L,uz=dz/L;let x=(l1*l1-l2*l2+L*L)/(2*L),h=sq(Math.max(0,l1*l1-x*x));const d=px*ux+py*uy+pz*uz;px-=ux*d;py-=uy*d;pz-=uz*d;const q=1/(sq(px*px+py*py+pz*pz)||1);px*=q;py*=q;pz*=q;
  jt[0]=sx+ux*x+px*h;jt[1]=sy+uy*x+py*h;jt[2]=sz+uz*x+pz*h;jt[3]=sx+dx;jt[4]=sy+dy;jt[5]=sz+dz;jt[6]=uy*pz-uz*py;jt[7]=uz*px-ux*pz;jt[8]=ux*py-uy*px}
function limb(f,o,ax,ay,az,bx,by,bz){let zx=bx-ax,zy=by-ay,zz=bz-az,l=1/(sq(zx*zx+zy*zy+zz*zz)||1);zx*=l;zy*=l;zz*=l;const x=jt[6],y=jt[7],z=jt[8];set(f,o,x,y,z,zy*z-zz*y,zz*x-zx*z,zx*y-zy*x,zx,zy,zz,ax,ay,az)}
const F=new Float32Array(192);
function frames(P,st,fl,fr,cloak,wide=1,lh=0,rig=null){const f=F,sl=sin(-P[LEAN]),cl=cos(-P[LEAN]),sr=sin(P[ROLL]),cr=cos(P[ROLL]),st_=sin(P[TWIST]),ct=cos(P[TWIST]);
  /* torso turn = turn z by twist, then x by -lean, then y by roll */
  const r=(x,y,z,q)=>{const a=cr*x+sr*z,c=-sr*x+cr*z,b=cl*y-sl*c,d=sl*y+cl*c;q[0]=ct*a-st_*b;q[1]=st_*a+ct*b;q[2]=d};const X=[0,0,0],Y=[0,0,0],Z=[0,0,0];r(1,0,0,X);r(0,1,0,Y);r(0,0,1,Z);
  const hx=P[0],hy=P[1],hz=P[2],at=(x,y,z,k)=>(k===0?hx:k===1?hy:hz)+X[k]*x+Y[k]*y+Z[k]*z;
  const pt=P[TWIST]*.35+(P[PELV]||0),ps=sin(pt),pc=cos(pt);set(f,0,pc,ps,0,-ps,pc,0,0,0,1,hx,hy,hz);set(f,12,X[0],X[1],X[2],Y[0],Y[1],Y[2],Z[0],Z[1],Z[2],hx,hy,hz);
  {const a=P[HYAW]-P[TWIST]*.8,b=-(P[HPIT]-P[LEAN]*.7),ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b);/* Rz(a)*Rx(b) inside the torso */const m=[[ca,sa,0],[-sa*cb,ca*cb,sb],[sa*sb,-ca*sb,cb]];for(let i=0;i<3;i++)for(let k=0;k<3;k++)f[24+i*3+k]=X[k]*m[i][0]+Y[k]*m[i][1]+Z[k]*m[i][2];for(let k=0;k<3;k++)f[33+k]=at(0,.012,.60,k)}
  const s=SW[st]*wide,tw=P[TWIST]*.7,tc=cos(tw),ts=sin(tw);
  let wq=0,wl=null;for(let q=0;q<2;q++){const i=rig&&rig.bow!=null?q:1-q,g=i?1:-1,h=i?HR:HL,sx=at(g*s,0,.47,0),sy=at(g*s,0,.47,1),sz=at(g*s,0,.47,2);let px=g*.7,py=i?-.6:-.5,pz=i?-.5:-.6;const qx=tc*px-ts*py,qy=ts*px+tc*py;let hx_=P[h],hy_=P[h+1],hz_=P[h+2];if(rig){if(i&&rig.elb){/* drawing arm: elbow up and back */}if(i&&rig.bow!=null&&rig.bw>0){const w=rig.bw,f_=f;hx_+=(f_[165]-f_[159]*rig.bow-hx_)*w;hy_+=(f_[166]-f_[160]*rig.bow-hy_)*w;hz_+=(f_[167]-f_[161]*rig.bow-hz_)*w}else if(rig.R){if(i){hx_+=(rig.R[0]-hx_)*rig.fr;hy_+=(rig.R[1]-hy_)*rig.fr;hz_+=(rig.R[2]-hz_)*rig.fr}else{const a=P[HR]+wq[3]*lh,b=P[HR+1]+wq[4]*lh,c=P[HR+2]+wq[5]*lh;hx_=a+(rig.L[0]-a)*rig.fl;hy_=b+(rig.L[1]-b)*rig.fl;hz_=c+(rig.L[2]-c)*rig.fl}}}
    if(i===0&&lh&&!(rig&&rig.R)){hx_=wq[0]+wq[3]*lh;hy_=wq[1]+wq[4]*lh;hz_=wq[2]+wq[5]*lh}const eb=i&&rig&&rig.elb?rig.elb:0;reach(sx,sy,sz,hx_,hy_,hz_,.30,.28,qx,qy-eb*1.25,pz+eb*.62);const o=i?60:36;limb(f,o,sx,sy,sz,jt[0],jt[1],jt[2]);limb(f,o+12,jt[0],jt[1],jt[2],jt[3],jt[4],jt[5]);
    let wx=jt[3],wy=jt[4],wz=jt[5];if(i&&rig&&rig.R){wx=P[HR];wy=P[HR+1];wz=P[HR+2]}if(i===0){let a=P[SN],b=P[SN+1],c=P[SN+2];const l=1/(Math.hypot(a,b,c)||1);a*=l;b*=l;c*=l;/* u = n x z */let ux=b,uy=-a,uz=0,q=Math.hypot(ux,uy);if(q<.05){ux=1;uy=0;q=1}ux/=q;uy/=q;set(f,156,ux,uy,uz,a,b,c,uy*c-uz*b,uz*a-ux*c,ux*b-uy*a,wx,wy,wz)}
    else{let a=P[WD],b=P[WD+1],c=P[WD+2];const l=1/(Math.hypot(a,b,c)||1);a*=l;b*=l;c*=l;wq=[wx,wy,wz,a,b,c];let ex=P[ED],ey=P[ED+1],ez=P[ED+2];const d=ex*a+ey*b+ez*c;ex-=a*d;ey-=b*d;ez-=c*d;let q=Math.hypot(ex,ey,ez);if(q<.05){ex=-c*a;ey=-c*b;ez=1-c*c;q=Math.hypot(ex,ey,ez);if(q<.05){ex=0;ey=1;ez=0;q=1}}ex/=q;ey/=q;ez/=q;set(f,168,ex,ey,ez,a,b,c,ey*c-ez*b,ez*a-ex*c,ex*b-ey*a,wx,wy,wz)}}
  for(let i=0;i<2;i++){const g=i?1:-1,q=i?fr:fl,sx=hx+pc*g*.10,sy=hy+ps*g*.10,sz=hz-.02,ya=q[3]||0;reach(sx,sy,sz,q[0],q[1]-.01,q[2]+.05,.44,.43,g*.12-sin(ya)*.8,cos(ya),0);const o=i?120:84;limb(f,o,sx,sy,sz,jt[0],jt[1],jt[2]);limb(f,o+12,jt[0],jt[1],jt[2],jt[3],jt[4],jt[5]);const p=-P[PL+i],cp=cos(p),sp=sin(p),cy=cos(ya),sy_=sin(ya);set(f,o+24,cy,sy_,0,-sy_*cp,cy*cp,sp,sy_*sp,-cy*sp,cp,jt[3],jt[4],jt[5])}
  {const a=P[TWIST]*.6,ca=cos(a),sa=sin(a),b=cloak[0],cb=cos(b),sb=sin(b),c=cloak[1],cc=cos(c),sc=sin(c);/* Rz(a)*Rx(b)*Ry(c) */const m=(x,y,z,o)=>{const x1=cc*x+sc*z,z1=-sc*x+cc*z,y2=cb*y-sb*z1,z2=sb*y+cb*z1;f[o]=ca*x1-sa*y2;f[o+1]=sa*x1+ca*y2;f[o+2]=z2};m(1,0,0,180);m(0,1,0,183);m(0,0,1,186);for(let k=0;k<3;k++)f[189+k]=at(0,-.12,.50,k)}
  return f}
const bindP=new Float32Array(N);bindP[HZ]=1;bindP.set([-.64,0,1.09],HL);bindP.set([.64,0,1.09],HR);bindP.set([0,1,0],WD);bindP.set([0,1,0],SN);bindP.set([1,0,0],ED);
const BI=[0,1,2].map(s=>{const f=Float32Array.from(frames(bindP,s,[-.13,0,.07,0],[.13,0,.07,0],[0,0]));return f});
/* root = {x,y,h,fall,slide,spin}; writes 3 rows of 4 per joint */
const LIMB=[0,0,0,1,1,1,1,1,1,0,1,1,0,0,0,0];
function solve(m,row,out){const f=frames(m.P,m.st,m.fl,m.fr,m.cl,m.sw||1,m.lh||0,m.rig),B=BI[m.st],M=m.M,k=m.k||1,bk=m.bk||1,hd=m.hd||1;const a=m.h-Math.PI/2,ca=cos(a),sa=sin(a),fa=m.fall,cf=cos(fa),sf=sin(fa),lift=.13*k*Math.min(1,Math.abs(fa)/1.5)*(fa<0?1.25:1)+(m.z||0)+(m.air||0),sl=m.slide*k;
  for(let b=0;b<16;b++){const o=b*12;for(let i=0;i<4;i++){const x=f[o+i*3]*k,y=f[o+i*3+1]*k,z=f[o+i*3+2]*k,y1=cf*y-sf*z+(i===3?sl:0),z1=sf*y+cf*z+(i===3?lift:0);M[o+i*3]=ca*x-sa*y1+(i===3?m.x:0);M[o+i*3+1]=sa*x+ca*y1+(i===3?m.y:0);M[o+i*3+2]=z1}
    if(row<0)continue;const t=row*192+b*12;if(b===13||b===14){for(let k=0;k<3;k++){out[t+k*4]=M[o+k];out[t+k*4+1]=M[o+3+k];out[t+k*4+2]=M[o+6+k];out[t+k*4+3]=M[o+9+k]}}
    else{const u=b===2?hd:b<2||LIMB[b]||b===15?bk:Math.sqrt(bk),v=b===15?1:u,w=b===2?hd:1;for(let k=0;k<3;k++){const A=M[o+k]*u,C=M[o+3+k]*v,D=M[o+6+k]*w;const e=A*B[o]+C*B[o+3]+D*B[o+6],g=A*B[o+1]+C*B[o+4]+D*B[o+7],h=A*B[o+2]+C*B[o+5]+D*B[o+8];out[t+k*4]=e;out[t+k*4+1]=g;out[t+k*4+2]=h;out[t+k*4+3]=M[o+9+k]-(e*B[o+9]+g*B[o+10]+h*B[o+11])}}}}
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
return{brace,PELV,N,HX,HY,HZ,LEAN,ROLL,TWIST,HYAW,HPIT,HL,HR,WD,SN,ED,PL,PR,solve,world,local,turnD,BI,toBind}})();
