/* binds.js - men locked together, and what comes of it.
   1. Struggle: two men in a lock (engine lock(), clash.js c_bind / c_corps) share one struggle. Its state is one number, S.ad: +1 = a has him, -1 = b
      has him. It is a spring chasing a short list of surges, and the last surge belongs to the man who will win, so the end can be read before it comes.
      Everything follows from it: where the crossing is, how far each blade has slid down the other, who leans in and who bends back, whose knees go,
      which way the pair is driven, and the short digging steps under them.
   2. The break: same odds as the engine's resolveLock, but it starts from the pose they are really in: driven off, butted, beaten aside or disarmed.
   3. Disarm: the weapon is wrenched away and flies, the hand is jarred, and he reaches to his belt and draws what is left.
   4. No pops: when a man's clip changes, whatever the old clip's contact steering was still adding is carried over and eased out (seam()).
   Hooks wrapped: PLUG.tick, PLUG.feet, PLUG.pose; Fight.disarm. The last word on the pose is a layer on m.tool, after the contact steering and impact.js. */
(()=>{
const F=Fight,PLUG=F.PLUG,B=Body,{W,OFF,A,R,rr,clamp,mix,sm,ang,play,shove,shieldy,kindOf}=F,{HX,HY,HZ,LEAN,ROLL,TWIST,HYAW,HPIT,HL,HR,WD,SN}=B;
const sin=Math.sin,cos=Math.cos,hyp=Math.hypot,PI=Math.PI,abs=Math.abs,NS=23;
const cfg=F.BINDS={on:1,seam:1,force:null,stat:{}};/* force: shove, butt, beat or disarm, for films */

/* ---------------------------------------------------------------- the struggle */
/* a surge: [when, who (+1 a, -1 b), how far it carries] */
function begin(a,b,kind,D,win){
  const s=win===a?1:-1,first=R()<.5?s:-s,three=D>1.15,sg=[[.16,first,.55+.2*R()]];
  if(three)sg.push([D*.42,-first,.35+.35*R()]);
  sg.push([D-(D>1?.44:.34),s,1]);
  return{a,b,kind,D,win,ra:0,rb:0,t:0,ad:0,av:0,sg,i:-1,ph:R()*6,low:kind===0&&R()<.4?1:0,C:new Float64Array(3),K:(a.k+b.k)/2,T:-1,ux:1,uy:0,gap:2,slip:0,pin:0}}
const reachK=S=>S.K*(S.kind===2?.9:1);
function advance(S,dt){
  S.t+=dt;const n=S.sg.length;
  while(S.i+1<n&&S.t>=S.sg[S.i+1][0]){S.i++;const l=S.sg[S.i][1]>0?S.b:S.a;S.pin=F.canBack(l,.6)?0:1}
  const g=S.i<0?null:S.sg[S.i],tg=g&&S.t>g[0]+.09?g[1]*g[2]:S.ad*.6;/* nobody shoves without gathering first */
  S.av+=((tg-S.ad)*95-S.av*12.5)*dt;S.ad+=S.av*dt;
  const{a,b}=S,dx=b.x-a.x,dy=b.y-a.y,l=hyp(dx,dy)||1;S.ux=dx/l;S.uy=dy/l;S.gap=l/reachK(S);
  /* they give and take ground as one; a wall or a man behind stops it */
  if(S.kind<3&&!S.held){let v=S.t<.18?0:clamp(.80*S.ad*abs(S.ad)+.09*S.av,-1.05,1.05)*S.K;if(S.pin)v=0;
    a.x+=S.ux*v*dt;a.y+=S.uy*v*dt;b.x+=S.ux*v*dt;b.y+=S.uy*v*dt;S.v=v;
    const d=a.duel;if(d&&d===b.duel){d.cx+=S.ux*v*dt;d.cy+=S.uy*v*dt}
    if(l>1.42*S.K){const c=Math.min(l-1.3*S.K,2.6*dt);a.x+=S.ux*c*.5;a.y+=S.uy*c*.5;b.x-=S.ux*c*.5;b.y-=S.uy*c*.5}}
  /* steel slips when the pressure changes hands */
  if(S.kind!==1){S.slip+=abs(S.av)*dt;if(S.slip>.42&&S.t>.2){S.slip=0;if(S.C[2])F.sparks(S.C,Math.atan2(S.uy,S.ux)+PI/2*(S.av>0?1:-1),4)}}}
/* the one point both men are steered to */
function cross(S){if(S.T===F.T)return S.C;S.T=F.T;const{a,b,ad,t,ph,K}=S,m=.13*ad*K,q=(.045*sin(t*2.9+ph)+.03*sin(t*1.7+ph*2))*K,C=S.C;
  const x=(a.x+b.x)/2,y=(a.y+b.y)/2;C[0]=x+S.ux*m-S.uy*q;C[1]=y+S.uy*m+S.ux*q;
  const sk=S.low*sm((abs(ad)-.45)/.5)*(ad*(S.win===a?1:-1)>0?1:0);S.sink=sk;
  C[2]=K*(S.kind===1?1.22+.03*sin(t*4+ph)-.03*abs(ad):S.kind===2?1.36+.02*sin(t*4+ph):1.43-.04*abs(ad)-.20*sk+.012*sin(t*8.5+ph));
  return C}
const loc=new Float64Array(3);
function toLoc(m,x,y,z){const a=PI/2-m.h,c=cos(a),n=sin(a),k=1/(m.k||1);x-=m.x;y-=m.y;loc[0]=(c*x-n*y)*k;loc[1]=(n*x+c*y)*k;loc[2]=z*k}
/* if the arm cannot get there the hips go: never a hand short of the blade */
function lend(m,P,H,side){const s=side*.205*(m.sw||1),ln=P[LEAN],tw=P[TWIST],cl=cos(ln),sl=sin(ln)*.47,ct=cos(tw),st=sin(tw);
  const dx=P[H]-(P[HX]+ct*s-st*sl),dy=P[H+1]-(P[HY]+st*s+ct*sl),dz=P[H+2]-(P[HZ]+cl*.47),l=hyp(dx,dy,dz);if(l<.555)return;
  const k=Math.min(.16,l-.555)/l;P[HX]+=dx*k;P[HY]+=dy*k;P[HZ]+=dz*k*.6}
function gather(S,me){/* the dip before a man's own surge, then the drive: -1 .. +1 */
  if(S.i<0)return 0;const g=S.sg[S.i];if(g[1]!==me)return 0;const u=S.t-g[0];return u<.12?-sin(PI*u/.12):u<.42?sin(PI*(u-.12)/.30):0}
function wrestle(m,P,S){
  const c=m.clip,fade=S.kind&&S.kind===2?sm((c.dur-c.t)/.12):1,w=sm(S.t/.20)*sm((1.62-S.gap)/.25)*fade;if(w<=0)return;
  const isA=m===S.a,me0=S.ad*(isA?1:-1),me=clamp(me0,-1.1,1.1),up=Math.max(0,me),dn=Math.max(0,-me),o=isA?S.b:S.a,t=S.t,ph=S.ph+(isA?0:2.1),C=cross(S),pu=gather(S,isA?1:-1),sk=S.sink*(dn>0?1:0);
  const tr=(.5+.5*abs(S.ad))*(sin(t*51+ph)+sin(t*37+ph*3))*.0035;/* the shake of men at full strain */
  const put=(j,v)=>{P[j]+=(v-P[j])*w};
  const cor=S.kind===2;
  put(HX,.03*sin(t*2.3+ph));put(HY,(cor?.03:.08)+.10*up-.07*dn+.05*pu);put(HZ,.835-.05*up-.085*dn-.17*sk+.035*pu+tr);
  put(LEAN,(cor?.16:.34)+.22*up-.52*dn*(1-.35*sk)+.08*pu);put(ROLL,.07*sin(t*2.6+ph)+.05*me);
  if(S.kind===1){/* shoulder behind the shield */
    put(TWIST,-.34-.14*up+.10*dn+.10*sin(t*3.3+ph));put(HYAW,.10*sin(t*2+ph));put(HPIT,.10*up-.16*dn);
    const tl=-.24*me,l=hyp(1,tl),ny=1/l,nz=tl/l,q=.035*sin(t*3.7+S.ph)*(isA?1:-1);toLoc(m,C[0],C[1],C[2]);
    put(HL,loc[0]+q-.02);put(HL+1,loc[1]-ny*.095);put(HL+2,loc[2]-nz*.095+tr);put(SN,.10*sin(t*2.2+S.ph)*(isA?1:-1));put(SN+1,ny);put(SN+2,nz);
    put(HR,.46+.06*dn);put(HR+1,-.10*up+.04*dn+.05*pu);put(HR+2,1.02+.36*up-.08*dn);put(WD,.18+.3*dn);put(WD+1,.10+.25*dn);put(WD+2,.95-.5*dn);
    if(w>.5)lend(m,P,HL,-1);return}
  put(TWIST,.20+.20*up-.16*dn+.09*sin(t*2.7+ph)+.10*pu);put(HYAW,.05*sin(t*1.9+ph)+.24*dn);put(HPIT,.06*up-.20*dn);
  /* blades: the winner's leans over the other man, the loser's is folded back toward his own shoulder; each slides along the other */
  let dx=cor?-.12:-.36-.06*up,dy=cor?.12:.40+.24*up-.46*dn,dz=cor?.98:.84-.10*up+.10*dn;const both=kindOf(m)==='two'||kindOf(m)==='spear';if(both){/* both hands well out in front, or his left arm lies across his own chest */dy-=.22;put(LEAN,(cor?.10:.22)+.22*up-.46*dn*(1-.35*sk)+.08*pu);put(TWIST,.02+.20*up-.10*dn+.09*sin(t*2.7+ph))}const l=1/hyp(dx,dy,dz);dx*=l;dy*=l;dz*=l;
  const L=W[m.w].L,r=cor?.12:clamp(L*(.36-.14*up+.13*dn+.025*sin(t*5.3+S.ph)),.12,.62);if(isA)S.ra=r;else S.rb=r;/* solid.js turns the blade about this point only */toLoc(m,C[0],C[1],C[2]);
  put(HR,loc[0]-dx*r);put(HR+1,loc[1]-dy*r);put(HR+2,loc[2]-dz*r+tr);put(WD,dx);put(WD+1,dy);put(WD+2,dz);
  if(w>.5)lend(m,P,HR,1);
  const k=kindOf(m);if(k==='two'||k==='spear')return;
  if(shieldy(m)){/* the shield is jammed in between, or thrown out for balance */put(HL,-.32-.12*dn);put(HL+1,.30+.12*up-.10*dn);put(HL+2,1.10+.08*pu);return}
  if(OFF[m.sh]){put(HL,-.42);put(HL+1,.12+.14*up);put(HL+2,1.0);return}
  /* free hand: on top he claws at the other's sword wrist; going under he gets it to his own pommel and holds with both */
  const M=o.M,g=sm((me+.35)/.4);toLoc(m,M[177],M[178],M[179]);
  const px=P[HR]-dx*.09-.05,py=P[HR+1]-dy*.09,pz=P[HR+2]-dz*.09;
  put(HL,mix(px,loc[0]-.03,g));put(HL+1,mix(py,loc[1]-.05,g));put(HL+2,mix(pz,loc[2]-.04,g));put(SN,.2);put(SN+1,.8);put(SN+2,.5)}

/* ---- feet: a wide brace, the rear foot dug in on its ball, short quick steps when the ground is lost ---- */
const HOT=[];/* the men in a struggle now, and below the men without a weapon: a look at a man is dear, 500 a step, a look at a short list is not */
const oF=PLUG.feet;
PLUG.feet=(m,dt)=>{const S=HOT.length&&HOT.includes(m)?m.bs:null;if(!S||S.kind===2||!m.clip||m.clip!==m.bsc||m.dead||S.gap>1.75)return oF?oF(m,dt):undefined;
  const f=m.feet,k=m.k||1,me=S.ad*(m===S.a?1:-1),up=Math.max(0,me),dn=Math.max(0,-me),hc=cos(m.h),hs=sin(m.h),v=(S.v||0)*(m===S.a?1:-1);let far=-1,fd=.13*k;
  for(let i=0;i<2;i++){const q=f[i],sx=(i?.17:-.17),sy=i?-.36-.10*up-.04*dn:.26+.08*up-.02*dn,hx=m.x+(hs*sx+hc*sy)*k,hy=m.y+(-hc*sx+hs*sy)*k,yw=m.h+(i?-.55:.12);
    if(q.u<1){q.u=Math.min(1,q.u+dt/q.d);const e=sm(q.u),lead=v*.12;q.x=mix(q.sx,hx+hc*lead,e);q.y=mix(q.sy,hy+hs*lead,e);q.h=mix(q.sh,q.sh+ang(yw-q.sh),e);q.z=.07+.055*k*sin(PI*q.u);q.pit=.35*(1-q.u);
      if(q.u>=1&&F.fx.length<90)F.dust([q.x,q.y,.04],1)}
    else{const d=hyp(q.x-hx,q.y-hy)+(abs(ang(q.h-yw))>.6?.1:0);if(d>fd&&f[1-i].u>=1){fd=d;far=i}
      const p=i?.45+.25*up:-.05*dn;q.pit+=(p-q.pit)*Math.min(1,dt*14);q.z=.07+(q.pit>0?.1*sin(q.pit):0)}}
  if(far>=0){const q=f[far];q.u=0;q.d=.17;q.sx=q.x;q.sy=q.y;q.sh=q.h}
  if(m.myGait)m.myGait.hp=m.h;return true};

/* ---------------------------------------------------------------- the break */
const dirTo=(w,l)=>Math.atan2(l.y-w.y,l.x-w.x);
/* start the next clip from the pose he is really in, not from the guard the steering was hiding */
const settle=m=>{for(let j=0;j<NS;j++)m.Q[j]=m.P[j]};
function reelFrom(l,dir,f,s){const o=F.toL(l,[l.x+cos(dir),l.y+sin(dir),0]),n=hyp(o[0],o[1])||1;
  l.rx={T:F.T,dir,f,dmg:0,lx:o[0]/n,ly:o[1]/n,loc:'body',s,q:null,a:null,k0:[l.kx||0,l.ky||0],done:0};F.stagger(l,dir,.1)}
function resolve(d,S,k){
  const w=S.win,l=w===S.a?S.b:S.a,dir=dirTo(w,l),bl=S.kind===0;k.a.lk=k.b.lk=null;d.bindW=null;
  for(const m of[w,l]){settle(m);m.clip=null;m.stam=Math.max(.1,m.stam-(m===w?.06:.13));self.Poise?.strain(m)}
  const roll=R(),x=cfg.force||(roll<.05?'disarm':roll<.43?'butt':roll<.72?'beat':'shove');let how=x;d.t=.12;d.resume=F.T+.85;
  if(how==='disarm'&&!(bl&&F.disarm(l,dir)))how='shove';
  if(how==='disarm'){/* the wrench carries his blade across, then the point comes back on the empty-handed man */
    play(w,'wrest',[[.12,{hr:[-.26,.44,1.34],wd:[-.82,.42,.38],twist:.62,lean:.24,hip:[0,.10,.86]},5],[.40,{hr:[-.20,.38,1.30],wd:[-.70,.60,.36],twist:.48,lean:.14},0],[.72,{hr:[.28,.44,1.28],wd:[-.06,1,.08],twist:.12,lean:.12,hip:[0,.04,.88]},0],[1.05,{hr:[.28,.42,1.26],wd:[-.06,1,.10],lean:.10},0],[1.3,{},0]],{soft:1,rate:40});
    d.t=.95;d.resume=F.T+1.1}
  else if(how==='butt')F.attack(w,l,{name:R()<.53||!A.pommel||bl===false?'headbutt':'pommel',quick:1,edge:-.3});
  else if(how==='beat'){/* his blade is thrown wide and the cut comes in over it */
    const s=bl?1:-1;play(l,'unbound',[[.10,{hr:[.64,.02,1.02],wd:[.88,.25,-.05],lean:-.16,twist:-.42*s,hip:[0,-.12,.84],hl:shieldy(l)?[-.52,.10,1.06]:[-.44,.16,1.24],hp:-.12},5],[.28,{hr:[.56,.10,1.10],wd:[.7,.4,.5],lean:.04,twist:-.2*s,hip:[0,-.05,.84]},0],[.52,{},0]],{soft:1,rate:40});
    shove(l,dir,.26);d.q=[w,l,{quick:1,edge:-.24}]}
  else{const sh=S.kind===1;/* he straightens through the man in front of him and follows in */
    play(w,'shove',[[.09,sh?{hl:[-.10,.62,1.30],sn:[0,1,.12],lean:.52,twist:-.40,hip:[0,.20,.82]}:{hl:[-.16,.60,1.30],hr:[.14,.58,1.24],wd:[-.35,.35,.87],lean:.50,hip:[0,.20,.82],twist:.06},5],[.24,sh?{hl:[-.10,.58,1.30],sn:[0,1,.12],lean:.44,twist:-.34,hip:[0,.16,.80]}:{hl:[-.16,.54,1.28],hr:[.16,.52,1.22],wd:[-.3,.4,.87],lean:.42,hip:[0,.16,.80]},0],[.52,{},0]]);
    shove(w,dir,.16);reelFrom(l,dir,S.sink>.3?1.2:.85+.25*R(),bl?-1:1)}
  cfg.stat[how]=(cfg.stat[how]||0)+1}

/* ---------------------------------------------------------------- disarmed */
/* the weapon's flight: Marks owns the fallen gear, we only carry this piece through the air until it lies where Marks would have put it */
const FLY=[],UN=[];
const disarm0=F.disarm;
F.disarm=(l,dir)=>{const it=self.Marks?.items,n=it?it.length:0,last=n?it[n-1]:null;if(!disarm0(l))return false;
  if(dir===undefined&&l.duel){const o=l.duel.a===l?l.duel.b:l.duel.a;dir=dirTo(o,l)}
  const g=it&&it.length?it[it.length-1]:null;if(g&&g!==last){const side=(dir||0)+1.25,s=g.s,v=1.7+.7*((l.seed||.5)*7%1);
    FLY.push({g,s,t:0,T:.74,x:s[3][0],y:s[3][1],z:s[3][2],vx:cos(side)*v,vy:sin(side)*v,ax:-sin(side),ay:cos(side),e:[g.e[0],g.e[1],g.e[2],g.e[3].slice()]});
    const f=FLY[FLY.length-1];f.vz=(f.e[3][2]-f.z)/f.T+4.9*f.T;f.e[3][0]=f.x+f.vx*f.T;f.e[3][1]=f.y+f.vy*f.T;g.x=f.e[3][0];g.y=f.e[3][1]}
  l.dropW=1;l.unarm={T:F.T};if(!UN.includes(l))UN.push(l);if(l.clip)settle(l);
  play(l,'wrench',[[.08,{hr:[.70,.12,1.50],wd:[.9,.1,.5],twist:-.70,lean:-.24,roll:.14,hip:[.04,-.12,.87],hl:shieldy(l)?[-.42,.26,1.20]:[-.52,.14,1.24],hp:-.16,hy:-.5},5],[.24,{hr:[.36,.24,1.18],twist:-.30,lean:.06,hip:[0,-.10,.82],hp:.30,hy:-.35},0],[.42,{hr:[.24,.26,1.08],twist:-.05,lean:.14,hip:[0,-.05,.83],hp:.34,hl:shieldy(l)?[-.22,.42,1.26]:[.06,.30,1.08]},0],[.56,{},0]],{weak:1});
  shove(l,dir||l.h+PI,.34);return true};
const vrot=(v,x,y,a)=>{/* turn v about the horizontal axis (x,y,0) */const c=cos(a),s=sin(a),d=(v[0]*x+v[1]*y)*(1-c);return[v[0]*c+y*v[2]*s+x*d,v[1]*c-x*v[2]*s+y*d,v[2]*c+(x*v[1]-y*v[0])*s]};
function fly(dt){for(let i=FLY.length;i--;){const f=FLY[i],g=f.g;f.t+=dt;const u=Math.min(1,f.t/f.T);g.t0=F.T-g.dur-1;
  if(u>=1){g.fin=f.e;FLY.splice(i,1);F.dust([f.e[3][0],f.e[3][1],.05],4);continue}
  const a=11*f.t,q=sm((u-.7)/.3),n3=(p,e)=>{const x=mix(p[0],e[0],q),y=mix(p[1],e[1],q),z=mix(p[2],e[2],q),l=hyp(x,y,z)||1;return[x/l,y/l,z/l]};
  const X=n3(vrot(f.s[0],f.ax,f.ay,a),f.e[0]);let Y=n3(vrot(f.s[1],f.ax,f.ay,a),f.e[1]);const d=X[0]*Y[0]+X[1]*Y[1]+X[2]*Y[2],Yx=[Y[0]-X[0]*d,Y[1]-X[1]*d,Y[2]-X[2]*d],l=hyp(...Yx)||1;Y=[Yx[0]/l,Yx[1]/l,Yx[2]/l];
  g.fin=[X,Y,[X[1]*Y[2]-X[2]*Y[1],X[2]*Y[0]-X[0]*Y[2],X[0]*Y[1]-X[1]*Y[0]],[f.x+f.vx*f.t,f.y+f.vy*f.t,f.z+f.vz*f.t-4.9*f.t*f.t]]}}
/* hand to the belt, then the spare comes out across him. Anything that needs the weapon sooner has it at once. */
function rearm(m){const u=m.unarm,c=m.clip,n=c&&c.name;if(m.dead||m.maim||m.lost){m.unarm=null;return}
  const show=()=>{m.dropW=0;m.unarm=null};
  if(n==='draw'){if(c.t>.27)show();return}
  if(n==='wrench'){if(c.t<.40)return}
  else if(c&&!c.soft){if(!c.weak||F.T-u.T>2.2)show();return}
  const sh=shieldy(m),of=OFF[m.sh];settle(m);
  play(m,'draw',[[.17,{hr:[.02,.20,.96],wd:[-.3,-.6,-.7],twist:.34,lean:.20,hp:.26,hip:[0,-.03,.84],hl:sh?[-.16,.42,1.28]:of?undefined:[-.30,.10,.94]},0],[.28,{hr:[-.17,.12,.93],wd:[-.45,-.75,-.48],twist:.48,lean:.22,hp:.30,hip:[0,-.04,.83],hl:sh?[-.14,.43,1.30]:of?undefined:[-.28,.12,.92]},0],[.44,{hr:[.10,.36,1.22],wd:[-.80,.10,.58],twist:.10,lean:.08},4],[.60,{hr:[.50,.12,1.44],wd:[.45,.05,.9],twist:-.30,lean:.0,hip:[0,0,.90]},1],[.84,{},0]],{soft:1,rate:45})}

/* ---------------------------------------------------------------- seams between clips */
/* seam: at a change of clip the drawn pose may jump, because contact steering, springs or a hold ended with the old clip.
   Keep the difference (and some of the speed he had) and let it die away. Trunk, left hand and right hand each have their own clock,
   because a hand on its way to a contact must be free before it, and the other hand need not hurry with it.
   The left hand of a two-handed grip is drawn on the shaft (m.lh), not at P[HL]. While it travels to or from the shaft we steer it ourselves
   and hide m.lh from the solver; it is given back at the start of the next step. */
const HID=[];
const GP=[[0,1,2,3,4,5,6,7],[8,9,10],[11,12,13]],DIRS=[null,17,14];/* and the way the shield and the blade point: kept as a turn, for a direction eased in a straight line would flip half way */
/* the turn that takes direction a[i..] to b[i..], as an axis times an angle, added into o with weight k */
function turnTo(a,b,i,o,k,q){const x=a[i],y=a[i+1],z=a[i+2],X=b[i],Y=b[i+1],Z=b[i+2],cx=y*Z-z*Y,cy=z*X-x*Z,cz=x*Y-y*X,s=hyp(cx,cy,cz),c=x*X+y*Y+z*Z,w=s>1e-6?Math.atan2(s,c)/s*k:0;o[q]=cx*w;o[q+1]=cy*w;o[q+2]=cz*w}
function turnBy(P,i,x,y,z){const a=hyp(x,y,z);if(a<1e-4)return;const c=cos(a),s=sin(a)/a,k=(1-c)/(a*a),X=P[i],Y=P[i+1],Z=P[i+2],d=(x*X+y*Y+z*Z)*k;P[i]=X*c+(y*Z-z*Y)*s+x*d;P[i+1]=Y*c+(z*X-x*Z)*s+y*d;P[i+2]=Z*c+(x*Y-y*X)*s+z*d}
function open(s,P,dt,g,D){const G=GP[g],x=s.X,o=s.O,o2=s.V,k=1/s.dt,w=DIRS[g];let on=0;s.D[g]=0;if(D<.04)return;
  for(let i=0;i<G.length;i++){const j=G[i],v=(o[j]-o2[j])*k;x[j]=o[j]+v*dt-P[j];s.U[j]=clamp(v,-4,4)*D*.6;if(abs(x[j])>.004||abs(s.U[j])>.03)on=1}
  if(w){turnTo(P,o,w,x,1,w);turnTo(o2,o,w,s.U,k,w);const l=hyp(s.U[w],s.U[w+1],s.U[w+2]),q=l>1e-6?Math.min(l,9)/l:0;for(let j=w;j<w+3;j++){x[j]+=s.U[j]*q*dt;s.U[j]*=q*D*.6;if(abs(x[j])>.01||abs(s.U[j])>.05)on=1}}
  if(on){s.D[g]=D;s.t[g]=0}}
function seam(m,P,dt,S){const s=m.bj,c=m.clip,T=F.T,lh=m.rig?0:m.lh||0,ok=T-s.T<.06&&s.n>1&&cfg.seam;
  for(let i=14;i<20;i+=3){const l=1/(hyp(P[i],P[i+1],P[i+2])||1);P[i]*=l;P[i+1]*=l;P[i+2]*=l}
  if(lh)for(let i=0;i<3;i++)P[HL+i]=P[HR+i]+P[WD+i]*lh;
  if(ok&&(c!==s.c||S!==s.S)){const n=c&&(c.dead||c.react||c.weak)?.13:.18,con=c&&c.con&&c.Ti<1e8?c.con.k:null,tl=con?Math.min(n,c.Ti-c.t-.02):n;
    open(s,P,dt,0,n);open(s,P,dt,1,con&&(con!=='weapon'||c.con2||lh)?tl:n);open(s,P,dt,2,con==='weapon'||c&&c.con2?tl:n)}
  else if(ok&&abs(lh-s.lh)>.1)open(s,P,dt,1,.16);
  let left=0;
  for(let g=0;g<3;g++)if(s.D[g]>0){const u=s.t[g]/s.D[g];if(u>=1){s.D[g]=0;continue}
    const q=(1-u)*(1-u),e=(1+2*u)*q,h=u*q,x=s.X,y=s.U,G=GP[g],w=DIRS[g];for(let i=0;i<G.length;i++){const j=G[i];P[j]+=x[j]*e+y[j]*h}
    if(w)turnBy(P,w,x[w]*e+y[w]*h,x[w+1]*e+y[w+1]*h,x[w+2]*e+y[w+2]*h);s.t[g]+=dt;if(g===1)left=1}
  if(left&&lh){m.lh=0;s.hid=lh;HID.push(m)}
  if(dt>.004){const o=s.V;s.V=s.O;s.O=o;o.set(P);s.dt=dt;s.n=T-s.T<.06?s.n+1:0;s.T=T}
  s.c=c;s.S=S;s.lh=lh}
/* the last layer on a man: it must stay outermost, whoever else puts a tool on him */
function layer(m){m.bj={f:null,wr:0,gw:0,gd:0,c:m.clip,S:null,T:-9,on:0,n:0,lh:0,hid:0,dt:1,D:[0,0,0],t:[0,0,0],O:new Float32Array(30),V:new Float32Array(30),X:new Float32Array(NS),U:new Float32Array(NS)};return m.bj}
/* in the 500-man battle only the men the camera can really see get their seams */
let near=null;const none=()=>false;
const seen=m=>{const V=F.view;return abs(m.x-V.x)<14&&abs(m.y-V.y)<14};
function wrapTool(m){const base=m.tool,f=(m,P,dt)=>{if(base)base(m,P,dt);const s=m.bj;if(s.f!==f)return;const S=HOT.length&&HOT.includes(m)&&m.clip&&m.clip===m.bsc?m.bs:null;if(S){wrestle(m,P,S);const bd=m.imp&&m.imp.bd;if(bd&&bd.p){bd.p[0]=S.C[0];bd.p[1]=S.C[1];bd.p[2]=S.C[2]}}
  if(s.gw>0){const w=s.gw,l=hyp(P[WD],P[WD+1],P[WD+2])||1,q=s.gd/l;for(let i=0;i<3;i++)P[HL+i]=mix(P[HL+i],P[HR+i]+P[WD+i]*q,w);s.gw=0}/* second hand onto the haft for a block */
  s.on--;if(s.on>0||s.D[0]+s.D[1]+s.D[2]>0)seam(m,P,dt,S)};
  if(base)Object.assign(f,base);f.own=f;m.bj.f=f;m.tool=f}

/* ---------------------------------------------------------------- every step, before the duels think */
const hot=(a,b)=>{if(!HOT.includes(a))HOT.push(a);if(!HOT.includes(b))HOT.push(b)};
const oT=PLUG.tick;
PLUG.tick=(dt,men,T)=>{while(HID.length){const m=HID.pop(),s=m.bj;if(!m.lh)m.lh=s.hid;s.hid=0}
  if(oT)oT(dt,men,T);if(!cfg.on)return;
  near=F.mode==='battle'&&F.view&&F.view.ppm?F.view.ppm<45?none:seen:null;
  for(let i=UN.length;i--;){const m=UN[i];if(m.unarm)rearm(m);if(!m.unarm)UN.splice(i,1)}
  for(let i=HOT.length;i--;){const m=HOT[i];if(!m.clip||!m.clip.locked){m.bs=null;HOT.splice(i,1)}}
  for(let i=0;i<men.length;i++){const m=men[i],c=m.clip;if(!c&&!m.duel||near&&!near(m)&&!(c&&c.locked))continue;/* most of a battle is men who do neither, or whom nobody sees: they never get the layer */
    const s=m.bj||layer(m),t=m.tool;if(!t||t.own!==t&&s.wr<6){s.wr++;wrapTool(m)}
    s.on=4;/* a few frames more than the clip, for the seam out of it */
    if(c&&c.name==='lock'&&!m.lk&&!m.dead){settle(m);m.clip=null}}/* the other man is gone: he does not go on pushing the air */
  if(FLY.length)fly(dt);
  const D=F.duels;for(let i=D.length;i--;){const d=D[i],{a,b}=d,k=a.lk,ca=a.clip,cb=b.clip;
    if(k){if(!ca||!cb||ca.name!=='lock'||cb.name!=='lock'||a.dead||b.dead)continue;/* someone broke it up: the engine lets go */
      let S=k.bs;
      if(!S){const x=F.leverage(a,k.q||{}),y=F.leverage(b);k.D=clamp(k.D+.3,.95,1.5);S=k.bs=begin(a,b,k.bl?0:1,k.D,R()<x*x/(x*x+y*y)?a:b);a.bs=b.bs=S;hot(a,b);d.bindW=S.win;
        const g=k.bl?{hr:[.10,.42,1.16],wd:[-.36,.42,.84],lean:.34,twist:.20,hip:[0,.08,.83]}:{hl:[-.02,.50,1.20],sn:[0,1,.04],lean:.36,twist:-.34,hip:[0,.08,.83],hr:[.46,-.04,1.04]};
        for(const m of[a,b])m.bsc=play(m,'lock',[[.20,g,1],[k.D+.3,g,0],[k.D+.5,{},0]],{locked:1})}
      advance(S,dt);if(k.t+dt>=k.D)resolve(d,S,k)}
    else if(ca&&cb&&ca.locked&&cb.locked&&ca.mine&&ca.name===cb.name&&d.bindW){/* clash.js: it moves the pair and ends the bind, we only fight it */
      const kind=ca.name==='c_corps'?2:0;let S=a.bs;if(!S||S.b!==b&&S.a!==b||S.kc!==ca){S=begin(a,b,kind,Math.max(.6,ca.dur-.34),d.bindW);S.held=1;S.kc=ca;S.low=0;a.bs=b.bs=S;hot(a,b);a.bsc=ca;b.bsc=cb}advance(S,dt)}}};
const oR=F.reset;F.reset=(...a)=>{FLY.length=HID.length=HOT.length=UN.length=0;return oR&&oR(...a)};
})();
