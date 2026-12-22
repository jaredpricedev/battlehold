/* solid.js - men, weapons and shields are solid. The last word on a pose before it is drawn.
   Clips, springs and contact steering put hands and blades wherever they like, and nothing kept them out of a body. Here every man is a set of
   simple shapes (an oval trunk, a head, four limbs, a shaft, a board), and what is found inside something else is pushed out: position-based
   dynamics, the way the physics engines settle contacts. Each push is remembered and the next step starts from it, so a
   hilt that went round the left of a chest stays on the left, and nothing flickers from one side to the other.
   Own body: hands, forearms, shaft and board against trunk, head and thighs; the shaft against his own board; the shaft against the ground.
   Others: bodies are moved apart, shafts are kept out of other men and stopped by their boards, boards kept off bodies.
   A blow that lands keeps its contact point: only its slant gives way, about that point. How to measure: tools/clip.js. */
const Solid=(()=>{
const F=Fight,B=Body,sq=Math.sqrt,abs=Math.abs,min=Math.min,max=Math.max,cl=(x,a,b)=>x<a?a:x>b?b:x,sm=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const{HL,HR,WD,SN,ROLL}=B,K={on:true,rounds:3,keep:9,quick:4,soft:60,men:true,near:38};
/* behind and before the hand, from the meshes */
const EXT={w_spear:[-1,1.35],w_sword:[-.15,.87],w_long:[-.19,1.02],w_axe:[-.19,.65],w_mace:[-.19,.70],w_great:[-.37,1.22],w_pole:[-.70,1.36],w_maul:[-.42,1.07],w_knife:[-.13,.52],w_club:[-.13,.64],w_falch:[-.14,.74]};
const BRD={sh_buck:[.18,.18],sh_plank:[.26,.26],sh_round:[.35,.35],sh_kite:[.29,.48],sh_heat:[.26,.46],sh_tower:[.27,.52]};
/* half width and half depth of the trunk by build, bare */
const TX=[.150,.170,.190],TY=[.120,.138,.156],HEAD=.112,FL=.035;
const ext=m=>m.w&&!m.shoots?EXT[m.w]||(F.W[m.w]?[-.14,F.W[m.w].L]:null):null;
/* ---- shapes, in the man's own space ---- */
const n3=new Float64Array(3);/* the way out, and pushOut's answer is how far */
function outTrunk(f,st,x,y,z,r){const X=x-f[21],Y=y-f[22],Z=z-f[23],o=X*f[18]+Y*f[19]+Z*f[20];if(o<-.10-r||o>.50+r)return 0;
  const A=TX[st]+r+FL*sm((o-.24)/.16),D=TY[st]+r;/* wider at the shoulders */
  const u=X*f[12]+Y*f[13]+Z*f[14],v=X*f[15]+Y*f[16]+Z*f[17],e=sq(u*u/(A*A)+v*v/(D*D));if(e>=1)return 0;let gu=u/(A*A),gv=v/(D*D);if(e<.12)gv+=(.12-e)/D;const g=sq(gu*gu+gv*gv)||1,d=(1-e)*max(e,.12)/g*1.0;gu/=g;gv/=g;
  n3[0]=f[12]*gu+f[15]*gv;n3[1]=f[13]*gu+f[16]*gv;n3[2]=f[14]*gu+f[17]*gv;return min(d,D)*min(1,(o+.10+r)*10,(.50+r-o)*10)}
let S0=0,T0=0;/* where on each of two segments they come nearest */
const v3=new Float64Array(3);
function near2(ax,ay,az,bx,by,bz,cx,cy,cz,ex,ey,ez){const ux=bx-ax,uy=by-ay,uz=bz-az,wx=ex-cx,wy=ey-cy,wz=ez-cz,rx=ax-cx,ry=ay-cy,rz=az-cz,a=ux*ux+uy*uy+uz*uz+1e-9,e=wx*wx+wy*wy+wz*wz+1e-9,b=ux*wx+uy*wy+uz*wz,c=ux*rx+uy*ry+uz*rz,g=wx*rx+wy*ry+wz*rz,n=a*e-b*b;
  let s=n>1e-7?cl((b*g-c*e)/n,0,1):0,t=(b*s+g)/e;if(t<0){t=0;s=cl(-c/a,0,1)}else if(t>1){t=1;s=cl((b-c)/a,0,1)}S0=s;T0=t;
  v3[0]=rx+ux*s-wx*t;v3[1]=ry+uy*s-wy*t;v3[2]=rz+uz*s-wz*t;return sq(v3[0]*v3[0]+v3[1]*v3[1]+v3[2]*v3[2])}
/* ---- giving way ---- */
/* the shaft is pushed at a point s along it: near the hand the hand goes, near the tip it turns. piv: the point that must stay (a landed blow) */
function shaft(P,s,x,y,z,piv){if(piv>-9){const q=s-piv;if(abs(q)<.08)return;const k=1/q,dx=x*k,dy=y*k,dz=z*k;P[WD]+=dx;P[WD+1]+=dy;P[WD+2]+=dz;P[HR]-=dx*piv;P[HR+1]-=dy*piv;P[HR+2]-=dz*piv;unit(P,WD);return}
  const c=.09,q=1/(s*s+c),h=c*q,r=s*q;P[HR]+=x*h;P[HR+1]+=y*h;P[HR+2]+=z*h;P[WD]+=x*r;P[WD+1]+=y*r;P[WD+2]+=z*r;unit(P,WD)}
function unit(P,i){const l=1/(sq(P[i]*P[i]+P[i+1]*P[i+1]+P[i+2]*P[i+2])||1);P[i]*=l;P[i+1]*=l;P[i+2]*=l}
/* how firmly a contact holds him: the weapon hand, then the shield hand */
let cw=0,cs=0,cr=-99;const held=()=>cr>0||cr<0&&cr>-9;/* behind the hand too: a pommel or the butt of a haft */
function grip(m){cw=cs=0;cr=-99;const c=m.clip;if(!c)return;for(let i=0;i<2;i++){const q=i?c.con2:c.con;if(!q)continue;const t=c.t-c.Ti,w=t<-.08?0:t<0?sm((t+.08)/.08):t<q.hold?1:sm(1-(t-q.hold)/.15);if(q.k==='weapon'){if(w>cw){cw=w;cr=q.r}}else if(w>cs)cs=w}
  /* crossed blades: his weapon is held where they cross, his other hand is his own; shield on shield: the other way about */
  const S=m.bs;if(m.lk||S&&c.locked){if(!S){cw=cs=1;cr=0}else if(S.kind===1){cs=1;cw=0}else{cw=1;cs=0;cr=m===S.a?S.ra||0:S.rb||0}}}
/* the foot in the air goes round the standing leg */
function legs(m,P){const a=m.feet[0].u<1,b=m.feet[1].u<1;if(a===b||m.rig)return;const f=B.frames(P,m.st,m.fl,m.fr,m.cl,m.sw||1,m.lh||0,null,B.kind(m)),l=near2(f[93],f[94],f[95],f[117],f[118],f[119],f[129],f[130],f[131],f[153],f[154],f[155]),l2=near2(f[105],f[106],f[107],f[117],f[118],f[119],f[141],f[142],f[143],f[153],f[154],f[155]),d=.125-min(l,l2);if(d<=0)return;
  const c=Math.cos(P[B.TWIST]*.35),n=Math.sin(P[B.TWIST]*.35),q=a?m.fl:m.fr,k=(a?-1:1)*min(d*1.6,.16);q[0]+=c*k;q[1]+=n*k}
/* his legs against the legs of a man close to him: each foot is set down a little to its own side. Kept from step to step in m.sdL */
/* joints in sdS: hip, knee, ankle of the left leg 6 7 8, of the right 9 10 11 */
function shins(m,P,near,dt){const D=m.sdL||(m.sdL=new Float32Array(4)),s=m.sdS;if(m.rig||!s)return;let on=abs(D[0])+abs(D[1])+abs(D[2])+abs(D[3])>1e-4;let wx=0,wy=0,vx=0,vy=0;
  if(m.sdF>=stamp-1)for(const o of near){if(!o.sdS||o.sdF<stamp-2)continue;const x=o.x-m.x,y=o.y-m.y;if(x*x+y*y>1.3)continue;const w=o.sdS;
    for(let i=0;i<2;i++)for(let a=0;a<2;a++){const p=(6+i*3+a)*3,ra=a?.06:.08;for(let j=0;j<2;j++)for(let b=0;b<2;b++){const q=(6+j*3+b)*3,l=near2(s[p],s[p+1],s[p+2],s[p+3],s[p+4],s[p+5],w[q],w[q+1],w[q+2],w[q+3],w[q+4],w[q+5]),d=ra+(b?.06:.08)-l;if(d<=.005)continue;
      const h=sq(v3[0]*v3[0]+v3[1]*v3[1]),t=a?1/max(.4,S0*.5+.5):2;/* a push at the knee needs twice as much at the foot */let ux,uy;if(h>.02){ux=v3[0]/h;uy=v3[1]/h}else{const g=sq(x*x+y*y)||1;ux=-x/g;uy=-y/g}
      const e=min(d*t,.2);if(i){if(e*e>vx*vx+vy*vy){vx=ux*e;vy=uy*e}}else if(e*e>wx*wx+wy*wy){wx=ux*e;wy=uy*e}}}}
  if(!on&&!wx&&!wy&&!vx&&!vy)return;
  const g=min(1,dt*18),f=Math.exp(-dt*5);toMan(m,wx,wy,0);const a0=lv[0],a1=lv[1];toMan(m,vx,vy,0);D[0]+=a0*g;D[1]+=a1*g;D[2]+=lv[0]*g;D[3]+=lv[1]*g;/* what still overlaps is added, the rest dies away */
  for(let i=0;i<4;i+=2){if(!(i?vx||vy:wx||wy)){D[i]*=f;D[i+1]*=f}const l=sq(D[i]*D[i]+D[i+1]*D[i+1]);if(l>.22){D[i]*=.22/l;D[i+1]*=.22/l}}
  m.fl[0]+=D[0];m.fl[1]+=D[1];m.fr[0]+=D[2];m.fr[1]+=D[3]}
/* ---- one man against himself ---- */
function own(m,P,rounds){const st=m.st,e=ext(m),two=!!(m.lh&&e),br=BRD[m.sh],piv=cw>.5&&held()?cr:-99;let moved=0;
  for(let n=0;n<rounds;n++){let any=0;const f=B.frames(P,st,m.fl,m.fr,m.cl,m.sw||1,m.lh||0,null,B.kind(m));
    /* hands and forearms out of the trunk and off the face */
    for(let i=0;i<2;i++){const o=i?72:48,hung=two&&piv>0,free=hung?1:i||two?1-cw:1-cs;/* both hands on a haft that is held at the crossing: they swing about it */if(free<.05)continue;/* the reached hand is the forearm's end */
      const w=i?177:165,ax=f[o+9],ay=f[o+10],az=f[o+11],hx=f[w],hy=f[w+1],hz=f[w+2];
      for(let q=0;q<3;q++){const t=1-q*.3,x=ax+(hx-ax)*t,y=ay+(hy-ay)*t,z=az+(hz-az)*t;let d=outTrunk(f,st,x,y,z,.045);
        if(d<.002){const X=x-f[33]-f[30]*.10-f[27]*.01,Y=y-f[34]-f[31]*.10-f[28]*.01,Z=z-f[35]-f[32]*.10-f[29]*.01,l=sq(X*X+Y*Y+Z*Z)||1;d=HEAD+.045-l;if(d<.002)continue;n3[0]=X/l;n3[1]=Y/l;n3[2]=Z/l}
        any=1;d*=free/max(.5,t);const a=n3[0]*d,b=n3[1]*d,c=n3[2]*d;if(hung)shaft(P,i?0:m.lh,a,b,c,piv);else if(i||two){P[HR]+=a;P[HR+1]+=b;P[HR+2]+=c}else{P[HL]+=a;P[HL+1]+=b;P[HL+2]+=c}break}}
    if(e){/* the shaft */const wx=P[WD],wy=P[WD+1],wz=P[WD+2],hx=f[177],hy=f[178],hz=f[179],lo=e[0],L=e[1]-e[0];let bd=.004,bs=0,bx=0,by=0,bz=0;
      for(let s=lo;s<=e[1]+.001;s+=L/14){const d=outTrunk(f,st,hx+wx*s,hy+wy*s,hz+wz*s,.02);if(d>bd){bd=d;bs=s;bx=n3[0];by=n3[1];bz=n3[2]}}
      const ax=hx+wx*lo,ay=hy+wy*lo,az=hz+wz*lo,ex=hx+wx*e[1],ey=hy+wy*e[1],ez=hz+wz*e[1];
      const test=(cx,cy,cz,dx,dy,dz,r)=>{const l=near2(ax,ay,az,ex,ey,ez,cx,cy,cz,dx,dy,dz);if(r-l>bd&&l>1e-5){bd=r-l;bs=lo+S0*L;bx=v3[0]/l;by=v3[1]/l;bz=v3[2]/l}};
      test(f[33]+f[30]*.05,f[34]+f[31]*.05,f[35]+f[32]*.05,f[33]+f[30]*.15,f[34]+f[31]*.15,f[35]+f[32]*.15,HEAD+.015);
      for(let i=84;i<=120;i+=36){test(f[i+9],f[i+10],f[i+11],f[i+21],f[i+22],f[i+23],.09);test(f[i+21],f[i+22],f[i+23],f[i+33],f[i+34],f[i+35],.065)}
      if(!two)test(f[45],f[46],f[47],f[57],f[58],f[59],.06);
      if(bd>.004){any=1;shaft(P,bs,bx*bd,by*bd,bz*bd,piv)}
      /* the ground stops a shaft */
      if(abs(m.fall)<.25){const g=.03-(m.z||0)-(m.air||0),t=hz+P[WD+2]*e[1],b=hz+P[WD+2]*lo;if(t<g)shaft(P,e[1],0,0,g-t,piv);else if(b<g)shaft(P,lo,0,0,g-b,piv)}
      if(br){const d=board(f,157-1,br,ax,ay,az,ex,ey,ez,lo,L);if(d){any=1;const k=.5;shaft(P,bS,bX*(1-k),bY*(1-k),bZ*(1-k),piv);const j=k*(1-cs);P[HL]-=bX*j;P[HL+1]-=bY*j;P[HL+2]-=bZ*j}}}
    if(br&&cs<.95){/* the board off his own trunk, face and legs */const q=156;let bd=.004,bx=0,by=0,bz=0;const R=max(br[0],br[1])+.02,near=(i,r)=>{const x=f[q+9]-f[i],y=f[q+10]-f[i+1],z=f[q+11]-f[i+2];return x*x+y*y+z*z<(R+r)*(R+r)},hd=near(33,.27),lg=[near(93,.31)||near(105,.31),near(105,.29)||near(117,.29),near(129,.31)||near(141,.31),near(141,.29)||near(153,.29)],lo=near(21,.50);
      if(hd||lo)for(let i=0;i<9;i++){const a=i*.7853981634,X=i<8?Math.cos(a)*br[0]*.92:0,Z=i<8?Math.sin(a)*br[1]*.92:0,x=f[q+9]+f[q]*X+f[q+3]*.05+f[q+6]*Z,y=f[q+10]+f[q+1]*X+f[q+4]*.05+f[q+7]*Z,z=f[q+11]+f[q+2]*X+f[q+5]*.05+f[q+8]*Z;
        let d=outTrunk(f,st,x,y,z,.01);if(d>bd){bd=d;bx=n3[0];by=n3[1];bz=n3[2]}
        const t=(cx,cy,cz,dx,dy,dz,r)=>{const l=near2(x,y,z,x,y,z,cx,cy,cz,dx,dy,dz);if(r-l>bd&&l>1e-5){bd=r-l;bx=v3[0]/l;by=v3[1]/l;bz=v3[2]/l}};
        if(hd)t(f[33]+f[30]*.05,f[34]+f[31]*.05,f[35]+f[32]*.05,f[33]+f[30]*.15,f[34]+f[31]*.15,f[35]+f[32]*.15,HEAD);
        for(let j=84;j<=120;j+=36){const u=j===84?0:2;if(lg[u])t(f[j+9],f[j+10],f[j+11],f[j+21],f[j+22],f[j+23],.085);if(lg[u+1])t(f[j+21],f[j+22],f[j+23],f[j+33],f[j+34],f[j+35],.06)}}
      if(bd>.004){any=1;bd*=1-cs;P[HL]+=bx*bd;P[HL+1]+=by*bd;P[HL+2]+=bz*bd}}
    if(!any)break;moved=1}
  return moved}
/* a shaft through a board: the shorter way out, off the rim or back to the side the hand is on. Frame at f[o]; answer is the push at bS */
let bS=0,bX=0,bY=0,bZ=0;
function board(f,o,br,ax,ay,az,ex,ey,ez,lo,L){const fx=f[o+9]+f[o+3]*.07,fy=f[o+10]+f[o+4]*.07,fz=f[o+11]+f[o+5]*.07,nx=f[o+3],ny=f[o+4],nz=f[o+5],a=(ax-fx)*nx+(ay-fy)*ny+(az-fz)*nz,b=(ex-fx)*nx+(ey-fy)*ny+(ez-fz)*nz;if(a*b>=0)return 0;
  const t=a/(a-b),x=ax+(ex-ax)*t-fx,y=ay+(ey-ay)*t-fy,z=az+(ez-az)*t-fz,u=(x*f[o]+y*f[o+1]+z*f[o+2])/br[0],v=(x*f[o+6]+y*f[o+7]+z*f[o+8])/br[1],r=sq(u*u+v*v);if(r>=1.04)return 0;
  /* which end is through: the one farther from the hand */
  const h=-lo/L,tip=t>=h,back=(tip?abs(b):abs(a))+.02,rim=(1.05-r)*min(br[0],br[1]);
  if(rim<back){const g=r>.05?1/r:0,gu=g?u*g:1,gv=v*g;bS=lo+t*L;bX=(f[o]*gu+f[o+6]*gv)*rim;bY=(f[o+1]*gu+f[o+7]*gv)*rim;bZ=(f[o+2]*gu+f[o+8]*gv)*rim}
  else{const s=(tip?-Math.sign(b):-Math.sign(a))*back;bS=tip?lo+L:lo;bX=nx*s;bY=ny*s;bZ=nz*s}return 1}
/* ---- one man against the others ---- */
/* his shapes in the world: hips, chest, head, limbs' joints, the shaft's ends, the board's frame */
const SH=64,JT=[9,33,45,57,69,81,93,105,117,129,141,153],LB=[[2,3,0],[4,5,0],[6,7,2],[7,8,3],[9,10,2],[10,11,3]];/* from joint, to joint, which size of Body.SZ */
function shape(m,P){const o=m.sdS||(m.sdS=new Float64Array(SH)),f=B.frames(P,m.st,m.fl,m.fr,m.cl,m.sw||1,m.lh||0,m.rig,B.kind(m)),k=m.k||1,a=m.h-Math.PI/2,c=Math.cos(a)*k,s=Math.sin(a)*k,z=(m.z||0)+(m.air||0),e=ext(m);
  const put=(i,x,y,w)=>{o[i]=m.x+c*x-s*y;o[i+1]=m.y+s*x+c*y;o[i+2]=w*k+z},dir=(i,x,y,w)=>{const q=1/k;o[i]=(c*x-s*y)*q;o[i+1]=(s*x+c*y)*q;o[i+2]=w};
  for(let i=0;i<12;i++){const j=JT[i];put(i*3,f[j],f[j+1],f[j+2])}
  for(let i=0;i<2;i++){const j=i?72:48;put((i?5:3)*3,f[j+9]+f[j+6]*.25,f[j+10]+f[j+7]*.25,f[j+11]+f[j+8]*.25)}
  put(3*2,f[57],f[58],f[59]);put(3*4,f[81],f[82],f[83]);
  put(36,f[21]+f[18]*.44,f[22]+f[19]*.44,f[23]+f[20]*.44);put(39,f[33]+f[30]*.13,f[34]+f[31]*.13,f[35]+f[32]*.13);
  if(e){const L=e;put(42,f[177]+f[171]*L[0],f[178]+f[172]*L[0],f[179]+f[173]*L[0]);put(45,f[177]+f[171]*L[1],f[178]+f[172]*L[1],f[179]+f[173]*L[1])}
  if(BRD[m.sh]){dir(48,f[156],f[157],f[158]);dir(51,f[159],f[160],f[161]);dir(54,f[162],f[163],f[164]);put(57,f[165],f[166],f[167])}
  m.sdF=stamp;return o}
let stamp=0;
/* a man going down is no longer upright in his own frame: his shapes are read off the bones as they were last drawn. The others give way to him, he to nobody */
const downed=m=>!m.see&&!m.maim&&m.M&&(m.dead?F.T-m.t0<1.2:abs(m.fall)>=.45||m.rig&&m.rig.R);
function lying(m){const o=m.sdS||(m.sdS=new Float64Array(SH)),M=m.M,k=m.k||1;for(let i=0;i<12;i++){const j=JT[i];o[i*3]=M[j];o[i*3+1]=M[j+1];o[i*3+2]=M[j+2]}
  for(let q=0;q<3;q++){o[15+q]=M[81+q]+M[78+q]*.25;o[9+q]=M[57+q]+M[54+q]*.25;o[6+q]=M[57+q];o[12+q]=M[81+q];o[36+q]=M[21+q]+M[18+q]*.44;o[39+q]=M[33+q]+M[30+q]*.13;o[42+q]=o[45+q]=M[177+q];o[57+q]=-99}m.sdF=stamp}
const lv=new Float64Array(3);
function toMan(m,x,y,z){const q=1/(m.k||1),a=m.h-Math.PI/2,c=Math.cos(a),s=Math.sin(a);lv[0]=(c*x+s*y)*q;lv[1]=(-s*x+c*y)*q;lv[2]=z*q}
const CLOSE=/grab|hold|hook|tackle|trip|throw|lock|press|kick|bash|charge|pommel|headb|butt/;
/* a board that takes a blow lies along the blade, so that the blade rests on it and not in it */
function meet(m,P,near){for(const o of near){const c=o.clip;if(!c||!c.con||c.con.k!=='weapon'||!o.sdS||!ext(o)||abs(c.t-c.Ti)>.3)continue;const q=c.con.C,w=o.sdS,M=m.clip.con&&m.clip.con.k==='shield'?m.clip.con:m.clip.con2;if(!M||!M.C||!q||abs(q[0]-M.C[0])+abs(q[1]-M.C[1])+abs(q[2]-M.C[2])>.12)continue;
    toMan(m,w[45]-w[42],w[46]-w[43],w[47]-w[44]);const l=1/(sq(lv[0]*lv[0]+lv[1]*lv[1]+lv[2]*lv[2])||1),x=lv[0]*l,y=lv[1]*l,z=lv[2]*l,a=P[SN],b=P[SN+1],n=P[SN+2],d=x*a+y*b+z*n+.05;if(d>=0)return;const k=max(d,-.75)*.9*cs;P[SN]-=x*k;P[SN+1]-=y*k;P[SN+2]-=z*k;unit(P,SN);for(let i=0;i<3;i++)P[HL+i]+=((i?i>1?n:b:a)-P[SN+i])*.095;return}}
function others(m,P,near){const e=ext(m),br=BRD[m.sh];let moved=0;const R=br?max(br[0],br[1])+.62:0,k=m.k||1,piv=cw>.5&&held()?cr:-99,wound=m.clip&&m.clip.con&&!m.clip.blocked&&m.clip.t>m.clip.Ti-.09&&m.clip.t<m.clip.Ti+(m.clip.con.hold||.06)+.12;
  for(let n=0;n<2;n++){let any=0;const s=shape(m,P);
    for(const o of near){if(!o.sdS||o.sdF<stamp-2)continue;const w=o.sdS;
      /* seen from above: is the shaft, is the board, anywhere about him? */
      const cx=(w[36]+w[0])/2,cy=(w[37]+w[1])/2;let by_=false;if(e){const x=s[45]-s[42],y=s[46]-s[43],t=cl(((cx-s[42])*x+(cy-s[43])*y)/(x*x+y*y+1e-9),0,1),a=s[42]+x*t-cx,b=s[43]+y*t-cy;by_=a*a+b*b<.72}
      if((s[36]-w[36])*(s[36]-w[36])+(s[37]-w[37])*(s[37]-w[37])<1.1)for(let i=0;i<2;i++){/* his forearms go round the other man, not into him */const fr=(i?1-cw:m.lh?0:1-cs);if(fr<.05)continue;const p=(i?4:2)*3,k0=B.SZ[m.st][1]*k*.8,q=o.k||1;let bd=.008,bx=0,by=0,bz=0;
        for(let h=0;h<2;h++){const l=near2(s[p],s[p+1],s[p+2],s[p+3],s[p+4],s[p+5],w[h?39:0],w[h?40:1],w[h?41:2],w[h?39:36],w[h?40:37],w[h?41:38]),r=k0+(h?HEAD-.01:TY[o.st])*q;if(r-l>bd&&l>1e-4){bd=r-l;bx=v3[0]/l;by=v3[1]/l;bz=v3[2]/l}}
        if(bd>.008){any=1;bd=min(bd,.16)*fr/max(.45,S0);toMan(m,bx*bd,by*bd,bz*bd);const j=i?HR:HL;P[j]+=lv[0];P[j+1]+=lv[1];P[j+2]+=lv[2]}}
      if(e&&by_){const L=e[1]-e[0];let bd=.006,bs=0,bx=0,by=0,bz=0;const ob=BRD[o.sh];
        if(ob&&board(w,48,ob,s[42],s[43],s[44],s[45],s[46],s[47],e[0]*k,L*k)){toMan(m,bX,bY,bZ);any=1;shaft(P,bS/k,lv[0],lv[1],lv[2],piv)}
        else if(!wound){const t=(a,b,r)=>{const l=near2(s[42],s[43],s[44],s[45],s[46],s[47],w[a],w[a+1],w[a+2],w[b],w[b+1],w[b+2]);if(r-l>bd&&l>1e-4){bd=r-l;bs=e[0]+S0*L;bx=v3[0]/l;by=v3[1]/l;bz=v3[2]/l}};
          const q=o.k||1;t(0,36,(TX[o.st]-.01)*q);t(39,39,(HEAD+.01)*q);for(const c of LB)t(c[0]*3,c[1]*3,B.SZ[o.st][c[2]]*q);
          if(bd>.006){any=1;bd=min(bd,.25);toMan(m,bx*bd,by*bd,bz*bd);shaft(P,bs,lv[0],lv[1],lv[2],piv)}}}
      if(br&&cs<.95&&(s[57]-cx)*(s[57]-cx)+(s[58]-cy)*(s[58]-cy)<R*R){let bd=.006,bx=0,by=0,bz=0;const q=o.k||1;for(let i=0;i<9;i++){const a=i*.7853981634,X=i<8?Math.cos(a)*br[0]*.92*k:0,Z=i<8?Math.sin(a)*br[1]*.92*k:0,x=s[57]+s[48]*X+s[51]*.06+s[54]*Z,y=s[58]+s[49]*X+s[52]*.06+s[55]*Z,z=s[59]+s[50]*X+s[53]*.06+s[56]*Z;
          for(let j=0;j<8;j++){const c=j>1?LB[j-2]:null,a_=c?c[0]*3:j?39:0,b_=c?c[1]*3:j?39:36,r=(c?B.SZ[o.st][c[2]]:j?HEAD:TX[o.st]-.01)*q,l=near2(x,y,z,x,y,z,w[a_],w[a_+1],w[a_+2],w[b_],w[b_+1],w[b_+2]);if(r-l>bd&&l>1e-4){bd=r-l;bx=v3[0]/l;by=v3[1]/l;bz=v3[2]/l}}}
        if(bd>.006){any=1;bd=min(bd,.2)*(1-cs);toMan(m,bx*bd,by*bd,bz*bd);P[HL]+=lv[0];P[HL+1]+=lv[1];P[HL+2]+=lv[2]}}}
    if(!any)break;moved=1}
  return moved}
/* two bodies in one place: both step apart, the one who is held by a blow less */
function apart(a,b,dt){const p=a.sdS,q=b.sdS,ka=a.k||1,kb=b.k||1;let most=.015;{const x=p[36]-q[36],y=p[37]-q[37],u=p[39]-q[39],v=p[40]-q[40],a=p[0]-q[0],b=p[1]-q[1];if(x*x+y*y>.36&&u*u+v*v>.36&&a*a+b*b>.36)return}
  let bx=0,by=0;const t=(i,j,k,l,r)=>{const d=near2(p[i],p[i+1],p[i+2],p[j],p[j+1],p[j+2],q[k],q[k+1],q[k+2],q[l],q[l+1],q[l+2]);if(r-d>most){most=r-d;bx=v3[0];by=v3[1]}};
  const ra=TX[a.st]*ka*.92,rb=TX[b.st]*kb*.92;t(0,36,0,36,ra+rb);t(39,39,39,39,HEAD*(ka+kb));t(39,39,0,36,HEAD*ka+rb);t(0,36,39,39,ra+HEAD*kb);
  if(most<=.015)return;const c=a.clip,e=b.clip;const near=c&&CLOSE.test(c.name)||e&&CLOSE.test(e.name);if(near){most-=.02;if(most<=0)return}
  let l=sq(bx*bx+by*by);if(l<.01){bx=a.x-b.x;by=a.y-b.y;l=sq(bx*bx+by*by)||1}const s=min(most*.6,dt*(near?4.5:2.2))/l;let wa=.5;if(!fit(b))wa=1;else if(a.lk||a.dead)wa=0;else if(b.lk||b.dead)wa=1;
  a.x+=bx*s*wa;a.y+=by*s*wa;b.x-=bx*s*(1-wa);b.y-=by*s*(1-wa)}
/* ---- every step, after the poses and before the bones ---- */
const G=new Map(),cells=[],NB=[],P0=new Float32Array(30),CH=[HL,HL+1,HL+2,HR,HR+1,HR+2,WD,WD+1,WD+2];
const fit=m=>!m.dead&&!m.see&&!m.maim&&abs(m.fall)<.45&&!(m.rig&&m.rig.R);
function tick(men,dt,lod,eye){if(!K.on||!(dt>0))return;stamp++;const L=[];for(const m of men)if(fit(m))L.push(m);else{m.sdD&&m.sdD.fill(0)}
  /* small on the screen, three centimetres are less than a pixel: one look at himself, every other time in a blow and every fourth without, and nothing about the others */
  const far=lod&&eye.px<K.near;
  /* neighbours by a grid of three-metre squares */
  if(!far){for(let i=0;i<cells.length;i++)cells[i].length=0;G.clear();let c=0;for(const m of L){const k=(m.x/3|0)*4096+(m.y/3|0);let g=G.get(k);if(!g){g=cells[c]||(cells[c]=[]);c++;G.set(k,g)}g.push(m)}
    for(const m of men)if(downed(m)&&(!lod||m.now===1)){lying(m);const k=(m.x/3|0)*4096+(m.y/3|0);let g=G.get(k);if(!g){g=cells[c]||(cells[c]=[]);c++;G.set(k,g)}g.push(m)}}
  for(const m of L){if(lod&&!m.now)continue;const P=m.P,D=m.sdD||(m.sdD=new Float32Array(9)),full=!far&&(m.fight||m.clip),calm=far&&((m.sdN=(m.sdN+1)&3)&(m.clip?1:3))!==0;
    if(lod&&m.now===2)continue;
    for(let i=0;i<9;i++)P0[i]=P[CH[i]];grip(m);
    /* start from where the last step left him */
    const kp=calm?1:Math.exp(-dt*K.keep),a=kp*(1-cw),b=kp*(1-cs),two=m.lh;for(let i=0;i<9;i++)P[CH[i]]+=D[i]*(i<3?b:a);unit(P,WD);if(calm){for(let i=0;i<9;i++)D[i]=P[CH[i]]-P0[i];continue}
    own(m,P,far?1:K.rounds);
    if(full&&K.men){NB.length=0;const X=m.x/3|0,Y=m.y/3|0;for(let i=X-1;i<=X+1;i++)for(let j=Y-1;j<=Y+1;j++){const g=G.get(i*4096+j);if(g)for(const o of g)if(o!==m){const x=o.x-m.x,y=o.y-m.y;if(x*x+y*y<6.3)NB.push(o)}}
      if(cs>.05&&m.clip&&!m.lk&&BRD[m.sh]&&NB.length){meet(m,P,NB);for(let i=0;i<3;i++)P0[i]=P[HL+i]}
      if(NB.length&&others(m,P,NB))own(m,P,1)}
    /* no hand is thrown aside faster than an arm can go */
    /* what must be met is met exactly, and only the slant differs */
    if(cw>.2&&held()){/* the slant gives way only as far as a wrist turns and the arm still reaches */
      let x=P[WD]-P0[6],y=P[WD+1]-P0[7],z=P[WD+2]-P0[8];const l=sq(x*x+y*y+z*z),most=.42+(1-cw)*1.2;if(l>most){const k=most/l;x*=k;y*=k;z*=k}
      if(l>.01){const f=B.frames(P,m.st,m.fl,m.fr,m.cl,m.sw||1,m.lh||0,null,B.kind(m)),sx=f[69],sy=f[70],sz=f[71],at=k=>{const u=P0[3]-x*k*cr-sx,v=P0[4]-y*k*cr-sy,w=P0[5]-z*k*cr-sz;return u*u+v*v+w*w},lim=max(.572*.572,at(0));let k=1;for(let n=0;n<5&&at(k)>lim;n++)k-=.2;if(k<.05)k=0;P[WD]=P0[6]+x*k;P[WD+1]=P0[7]+y*k;P[WD+2]=P0[8]+z*k;unit(P,WD)}}
    if(cw>0){const w=cw,r=held()?cr:0;for(let i=0;i<3;i++){const t=P0[3+i]+(P0[6+i]-P[WD+i])*r;P[HR+i]+=(t-P[HR+i])*w}}if(cs>0)for(let i=0;i<3;i++)P[HL+i]+=(P0[i]-P[HL+i])*cs;
    if(!far){legs(m,P);if(full&&K.men&&NB.length||m.sdL)shins(m,P,full&&K.men?NB:[],dt)}
    const q0=K.quick*dt;for(let g=0;g<9;g+=3){const hold=g===0?cs:cw,q=q0*(1+hold*20);let x=P[CH[g]]-P0[g]-D[g],y=P[CH[g+1]]-P0[g+1]-D[g+1],z=P[CH[g+2]]-P0[g+2]-D[g+2];const l=sq(x*x+y*y+z*z),w=g===6?q*2.2:q;if(l>w){const k=w/l;for(let i=g;i<g+3;i++){const j=CH[i],t=(P[j]-P0[i]-D[i])*k;P[j]=P0[i]+D[i]+t}}const e=hold>=1?1:1-Math.exp(-dt*(K.soft+hold*160));for(let i=g;i<g+3;i++){const j=CH[i],t=P[j]-P0[i];D[i]+=(t-D[i])*e;P[j]=P0[i]+D[i]}}
    unit(P,WD);if(!far)shape(m,P)}
}
/* before anyone aims his blow, so that a man who is moved still strikes where he meant to */
function part(dt){const L=[];for(const m of F.men)if(m.sdS&&m.sdF===stamp&&fit(m))L.push(m);for(const m of L){const X=m.x/3|0,Y=m.y/3|0;for(let i=X-1;i<=X+1;i++)for(let j=Y-1;j<=Y+1;j++){const g=G.get(i*4096+j);if(g)for(const o of g)if((o.seed>m.seed||!fit(o))&&o.sdS&&o.sdF>stamp-3){const x=o.x-m.x,y=o.y-m.y;if(x*x+y*y<1.7)apart(m,o,dt)}}}}
F.PLUG.solid=tick;
F.PLUG.use('tick','solid',95,inner=>(dt,men,T)=>{if(K.on&&dt>0)part(dt);if(inner)inner(dt,men,T)});
/* whoever stood within about three metres of him at the last step */
const near=(m,fn)=>{const X=m.x/3|0,Y=m.y/3|0;for(let i=X-1;i<=X+1;i++)for(let j=Y-1;j<=Y+1;j++){const g=G.get(i*4096+j);if(g)for(const o of g)fn(o)}};
return{K,tick,near,EXT,BRD}})();
