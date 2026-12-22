/* joints.js: a man told by the angles of his joints instead of by where his hands are.
   The old way (Body.frames) is given a place for each hand and guesses the rest of the arm. Here nothing is guessed: collarbone, shoulder, elbow, forearm and
   wrist each have their own angle, kept inside what a body can do, and the sword follows from the hand that holds it.
   tools/moves/man.py holds the same sums, and tools/moves/solve.py works the moves out with them. The two must stay alike (tools/moves/check.js compares them).
   A man with m.jq (28 angles) is drawn this way; every other man as before. m.jf: his feet, [x,y,z,turn] right then left. m.jl: a point in his own space he looks at.
   Moves (moves.json): each is a smooth curve through a few sets of angles, C, spread evenly over T seconds, and the steps his feet take.
   There is a set of them for each way of moving: raw, master, gift. */
const Joints=(()=>{
const B=Body,NQ=28,UA=.30,FA=.28,WR=.062,PIV=.13,sin=Math.sin,cos=Math.cos,sq=Math.sqrt;
const mul=(a,b)=>{const o=new Float64Array(9);for(let c=0;c<3;c++)for(let r=0;r<3;r++)o[c*3+r]=a[r]*b[c*3]+a[3+r]*b[c*3+1]+a[6+r]*b[c*3+2];return o};/* columns one after another, like the frames in body.js */
const Rx=a=>{const c=cos(a),s=sin(a);return[1,0,0, 0,c,s, 0,-s,c]},Ry=a=>{const c=cos(a),s=sin(a);return[c,0,-s, 0,1,0, s,0,c]},Rz=a=>{const c=cos(a),s=sin(a);return[c,s,0, -s,c,0, 0,0,1]};
const tv=(m,x,y,z)=>[m[0]*x+m[3]*y+m[6]*z,m[1]*x+m[4]*y+m[7]*z,m[2]*x+m[5]*y+m[8]*z],nrm=v=>{const l=1/(Math.hypot(v[0],v[1],v[2])||1);return[v[0]*l,v[1]*l,v[2]*l]},crs=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const Z0=nrm([.25,.60,-.76]),Y0=(()=>{const y=[-.30,.55,1],d=y[0]*Z0[0]+y[1]*Z0[1]+y[2]*Z0[2];return nrm([y[0]-Z0[0]*d,y[1]-Z0[1]*d,y[2]-Z0[2]*d])})(),X0=crs(Y0,Z0),A0=[...X0,...Y0,...Z0];
function swing(a,b){const t2=a*a+b*b+1e-12,t=sq(t2),s=sin(t)/t,c=(1-cos(t))/t2;return[1-c*b*b,c*a*b,-s*b, c*a*b,1-c*a*a,s*a, s*b,-s*a,1-c*t2]}
const f=new Float32Array(192),put=(o,x,y,z,p)=>{f[o]=x[0];f[o+1]=x[1];f[o+2]=x[2];f[o+3]=y[0];f[o+4]=y[1];f[o+5]=y[2];f[o+6]=z[0];f[o+7]=z[1];f[o+8]=z[2];f[o+9]=p[0];f[o+10]=p[1];f[o+11]=p[2]};
const at=(p,v,k)=>[p[0]+v[0]*k,p[1]+v[1]*k,p[2]+v[2]*k];
/* one arm: writes its two frames, gives back the hand */
function arm(o,O,R,g,q,i,wd=1){/* wd: how broad his shoulders are */const Rk=mul(mul(R,Rz(g*q[i+1])),Ry(-g*q[i])),b=tv(R,g*.022,.035,.452),c=tv(Rk,g*.183*wd,-.035,.018),S=[O[0]+b[0]+c[0],O[1]+b[1]+c[1],O[2]+b[2]+c[2]],A=mul(mul(A0,swing(q[i+2],q[i+3])),Rz(q[i+4]));
  const W=v=>tv(Rk,v[0]*g,v[1],v[2]),X=W([A[0]*g,A[1]*g,A[2]*g]),y=W([A[3],A[4],A[5]]),z=W([A[6],A[7],A[8]]),E=at(S,z,UA),cf=cos(q[i+5]),sf=sin(q[i+5]),z2=[0,1,2].map(k=>z[k]*cf+y[k]*sf),y2=[0,1,2].map(k=>y[k]*cf-z[k]*sf);
  put(o,X,y,z,S);put(o+12,X,y2,z2,E);const r=g*q[i+6],cr=cos(r),sr=sin(r),cd=cos(q[i+7]),sd=sin(q[i+7]),cw=cos(q[i+8]),sw=sin(q[i+8]),P=at(E,z2,FA-WR),h=[],t=[];
  for(let k=0;k<3;k++){const a=y2[k]*cr+X[k]*sr,n=g*(X[k]*cr-y2[k]*sr);t[k]=a*cd-z2[k]*sd;h[k]=(z2[k]*cd+a*sd)*cw+n*sw}
  return{H:at(P,h,WR),h,t}}
/* thigh and shin to a foot that stands where it stands; the knee goes the way the foot points */
function leg(o,h,R,g,q){const s=tv(R,g*.10,0,-.02),S=[h[0]+s[0],h[1]+s[1],h[2]+s[2]],ya=q[3]||0,T=[q[0],q[1]-.01,q[2]+.05],l1=.44,l2=.43;let lift=0,d=[T[0]-S[0],T[1]-S[1],T[2]-S[2]],L=Math.hypot(...d);
  /* a leg at its end comes up on the ball of the foot */
  const m=.852;if(L>m){lift=Math.min(.10,(L-m)*1.6);T[2]+=lift;T[0]-=sin(ya)*lift*.35;T[1]+=cos(ya)*lift*.35;d=[T[0]-S[0],T[1]-S[1],T[2]-S[2]];L=Math.hypot(...d)}
  if(L>.866){d=d.map(v=>v*.866/L);L=.866}const u=nrm(d),x=(l1*l1-l2*l2+L*L)/(2*L),k=sq(Math.max(0,l1*l1-x*x)),p=[g*.12-sin(ya)*.8+R[3]*.5,cos(ya)*.8+R[4]*.5,0],e=p[0]*u[0]+p[1]*u[1]+p[2]*u[2],w=nrm([p[0]-u[0]*e,p[1]-u[1]*e,p[2]-u[2]*e]),K=[0,1,2].map(i=>S[i]+u[i]*x+w[i]*k),A=at(S,d,1),X=crs(u,w),z=nrm([K[0]-S[0],K[1]-S[1],K[2]-S[2]]),z2=nrm([A[0]-K[0],A[1]-K[1],A[2]-K[2]]);
  put(o,X,crs(z,X),z,S);put(o+12,X,crs(z2,X),z2,K);const pt=-Math.min(1,lift*7+(q[4]||0)),cp=cos(pt),sp=sin(pt),cy=cos(ya),sy=sin(ya);put(o+24,[cy,sy,0],[-sy*cp,cy*cp,sp],[sy*sp,-cy*sp,cp],A)}
function frames(m){const q=m.jq,wd=m.sw||1,hands=m.jh||(m.jh=new Float64Array(6)),kd=B.kind(m)&6,h=[q[0],q[1],q[2]],Rp=mul(mul(Rz(q[3]),Rx(-q[4])),Ry(q[5])),R=mul(mul(mul(Rp,Rz(q[6])),Rx(-q[7])),Ry(q[8])),O=[0,1,2].map(k=>h[k]+(Rp[6+k]-R[6+k])*PIV);
  put(0,Rp,Rp.slice(3),Rp.slice(6),h);put(12,R,R.slice(3),R.slice(6),O);
  const n=tv(R,0,.012,.60),N=[O[0]+n[0],O[1]+n[1],O[2]+n[2]],t=m.jl||[0,1.8,1.45];/* the head: towards what he watches, a little of the way still with the chest, never further than a neck goes */
  {let d=nrm([t[0]-N[0],t[1]-N[1],t[2]-N[2]-.12]);d=nrm([d[0]*.85+R[3]*.15,d[1]*.85+R[4]*.15,d[2]*.85+R[5]*.15]);const c=d[0]*R[3]+d[1]*R[4]+d[2]*R[5];if(c<.34){const s=nrm([d[0]-R[3]*c,d[1]-R[4]*c,d[2]-R[5]*c]);d=[0,1,2].map(k=>R[3+k]*.34+s[k]*.94)}
    const up=nrm([R[6]*.5,R[7]*.5,R[8]*.5+.5]),x=nrm(crs(d,up));put(24,x,d,crs(x,d),N)}
  const L=arm(36,O,R,-1,q,19,wd),A=arm(60,O,R,1,q,9,wd),cg=cos(q[18]),sg=sin(q[18]),w=[0,1,2].map(k=>A.h[k]*cg+A.t[k]*sg),e=[0,1,2].map(k=>A.h[k]*sg-A.t[k]*cg);
  hands[0]=-q[25];hands[1]=q[26];hands[2]=q[27];hands[3]=q[15];hands[4]=q[16];hands[5]=q[17];
  leg(84,h,Rp,-1,m.jf[1]);leg(120,h,Rp,1,m.jf[0]);if(kd===2){/* a shield faces the way the fist does and hangs upright */const n=L.h,l=Math.hypot(n[0],n[1])||1e-6,ux=n[1]/l,uy=-n[0]/l;put(156,[ux,uy,0],n,[uy*n[2],-ux*n[2],ux*n[1]-uy*n[0]],L.H)}else put(156,crs(L.t,L.h),L.t,L.h,L.H);put(168,e,w,crs(e,w),A.H);
  const c=tv(R,0,-.12,.50);put(180,R,R.slice(3),R.slice(6),[O[0]+c[0],O[1]+c[1],O[2]+c[2]]);return f}
B.RIG.q=frames;
/* from the old way of posing him to this one or back, w of the way here: every bone turns and moves straight across. Into b, the frames made here */
const LIMB=[[36,165],[60,177],[84,117],[120,153]],dst=(a,i,j)=>Math.hypot(a[i]-a[j],a[i+1]-a[j+1],a[i+2]-a[j+2]);
/* elbows and knees: as long as his arms and legs are, bent to the side they were going to */
function limb(b,o,e,l1,l2){const s=o+9,k=o+21,u=[b[e]-b[s],b[e+1]-b[s+1],b[e+2]-b[s+2]],L=Math.hypot(...u)||1e-6,d=Math.max(Math.abs(l1-l2)+1e-3,Math.min(l1+l2,L));for(let i=0;i<3;i++)u[i]/=L;
  const v=[b[k]-b[s],b[k+1]-b[s+1],b[k+2]-b[s+2]],n=v[0]*u[0]+v[1]*u[1]+v[2]*u[2],p=nrm([v[0]-u[0]*n,v[1]-u[1]*n,v[2]-u[2]*n]),x=(l1*l1-l2*l2+d*d)/(2*d),h=sq(Math.max(0,l1*l1-x*x)),K=[0,1,2].map(i=>b[s+i]+u[i]*x+p[i]*h);
  const turn=(z,a,c,A,C)=>{const p=nrm([c[0]-a[0],c[1]-a[1],c[2]-a[2]]),q=nrm([C[0]-A[0],C[1]-A[1],C[2]-A[2]]);for(let i=0;i<3;i++)b[z+i]+=q[i]-p[i]},S=[b[s],b[s+1],b[s+2]],E=[b[k],b[k+1],b[k+2]],H=[b[e],b[e+1],b[e+2]];turn(o+6,S,E,S,K);turn(o+18,E,H,K,H);for(let i=0;i<3;i++)b[k+i]=K[i]}
const LEN=new Float64Array(8);
B.RIG.over=(a,b,w)=>{w=w*w*(3-2*w);LIMB.forEach(([o,e],i)=>{const m=(p,q)=>{const u=dst(a,p,q);return u+(dst(b,p,q)-u)*w};LEN[i*2]=m(o+9,o+21);LEN[i*2+1]=m(o+21,e)});for(let i=0;i<192;i++)b[i]=a[i]+(b[i]-a[i])*w;LIMB.forEach(([o,e],i)=>limb(b,o,e,LEN[i*2],LEN[i*2+1]));
  for(let o=0;o<192;o+=12){let x=b[o+6],y=b[o+7],z=b[o+8],l=1/(Math.hypot(x,y,z)||1);x*=l;y*=l;z*=l;b[o+6]=x;b[o+7]=y;b[o+8]=z;let u=b[o+3],v=b[o+4],t=b[o+5];const d=u*x+v*y+t*z;u-=x*d;v-=y*d;t-=z*d;l=1/(Math.hypot(u,v,t)||1);u*=l;v*=l;t*=l;b[o+3]=u;b[o+4]=v;b[o+5]=t;b[o]=v*z-t*y;b[o+1]=t*x-u*z;b[o+2]=u*y-v*x}return b};
/* his pose here told in the old way's numbers (body.js), so that a fall or a cheer of the old kind starts from where his limbs really are */
function carry(m){const f=frames(m),P=m.Q,q=m.jq,cap=(v,k)=>Math.abs(v)>k*1.35/.35?v-Math.sign(v)*k:v/1.35;P.fill(0);P[0]=q[0];P[1]=q[1];P[2]=q[2];const L=-Math.asin(Math.max(-1,Math.min(1,f[17]))),c=Math.max(.2,cos(L));P[3]=cap(L,.2);P[4]=cap(Math.asin(Math.max(-1,Math.min(1,-f[14]/c))),.15);P[5]=Math.atan2(-f[15],f[16]);
  for(let i=0;i<3;i++){P[8+i]=f[165+i];P[11+i]=f[177+i];P[14+i]=f[171+i];P[17+i]=f[159+i];P[20+i]=f[168+i]}m.P.set(P);m.J.fill(0);m.V.fill(0)}

/* the parts that meet other things, in his own space, without drawing him: H his sword hand, w up the blade, e the edge, O and R the chest, N the neck, L the free hand */
function parts(q,left,wd=1){const Rp=mul(mul(Rz(q[3]),Rx(-q[4])),Ry(q[5])),R=mul(mul(mul(Rp,Rz(q[6])),Rx(-q[7])),Ry(q[8])),O=[q[0]+(Rp[6]-R[6])*PIV,q[1]+(Rp[7]-R[7])*PIV,q[2]+(Rp[8]-R[8])*PIV],keep=f.slice(0,96),A=arm(60,O,R,1,q,9,wd),cg=cos(q[18]),sg=sin(q[18]),E=[f[81],f[82],f[83]],l=left?arm(36,O,R,-1,q,19,wd):null;f.set(keep);
  return{l,H:A.H,w:[0,1,2].map(k=>A.h[k]*cg+A.t[k]*sg),e:[0,1,2].map(k=>A.h[k]*sg-A.t[k]*cg),O,R,E,N:at(O,tv(R,0,.012,.60),1)}}
/* what each angle may be: the same limits as in man.py */
const LO=[-9,-9,.45,-1.1,-.12,-.14,-.6,-.22,-.32,-.06,-.35,-2.3,-2.3,-.95,.14,-1.25,-.62,-.95,.42,-.06,-.35,-2.3,-2.3,-.95,.14,-1.25,-.62,-.95],HI=[9,9,.95,1.1,.35,.14,.6,.75,.32,.55,.45,2.3,2.3,.95,2.45,1.25,.32,.6,1.4,.55,.45,2.3,2.3,.95,2.45,1.25,.32,.6];

/* ---------------------------------------------------------------- moves */
let K=null;const base=(typeof document!=='undefined'&&document.currentScript&&document.currentScript.src||'').replace(/[^/]*$/,'');
const ready=typeof fetch==='undefined'||typeof document==='undefined'?null:fetch(base+'moves.json').then(r=>r.json()).then(j=>K=j).catch(()=>null);/* without it nobody is told by his joints: the old duel goes on */
const st=x=>x<=0?0:x>=1?1:x*x*(3-2*x),bs=new Float64Array(4);
/* a man's own set of moves, somewhere between two ways of moving (k 0 the first, 1 the second). Every move has the same number of curve points and its blow at the same fraction, so the mix of two is a move again */
function mix(a,b,k){const A=K.ways[a],B=K.ways[b],l=(x,y)=>Array.isArray(x)?x.map((v,i)=>l(v,y[i])):x+(y-x)*k,o={guard:l(A.guard,B.guard),stand:l(A.stand,B.stand),arm:B.arm,moves:{}};
  for(const n in A.moves){const p=A.moves[n],q=B.moves[n];if(q)o.moves[n]={name:n,T:l(p.T,q.T),hit:l(p.hit,q.hit),C:l(p.C,q.C),steps:p.steps.map((s,i)=>l(s,q.steps[i])),stand:o.stand}}return o}
/* the angles of move v at t seconds, into q (28), and its feet, into qf (two feet) if wanted */
function sample(v,t,q,qf){const C=v.C,n=C.length/NQ,h=v.T/(n-3),u=Math.min(Math.max(t,0),v.T)/h,k=Math.min(u|0,n-4),x=u-k;bs[0]=(1-x)**3/6;bs[1]=(3*x**3-6*x*x+4)/6;bs[2]=(-3*x**3+3*x*x+3*x+1)/6;bs[3]=x**3/6;
  for(let i=0;i<NQ;i++)q[i]=bs[0]*C[k*NQ+i]+bs[1]*C[(k+1)*NQ+i]+bs[2]*C[(k+2)*NQ+i]+bs[3]*C[(k+3)*NQ+i];
  if(!qf)return;for(let i=0;i<2;i++)for(let j=0;j<4;j++)qf[i][j]=v.stand[i][j];
  for(const[i,a,b,dx,dy,dr]of v.steps){const w=(t-a)/(b-a),s=st(w);qf[i][0]+=dx*s;qf[i][1]+=dy*s;qf[i][3]+=dr*s;if(w>0&&w<1)qf[i][2]+=.075*sin(Math.PI*w)**1.3}}
return{NQ,LO,HI,frames,parts,carry,mix,sample,ready,get ways(){return K&&K.ways},set data(v){K=v}}})();
