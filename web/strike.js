/* strike.js: the path of every blow. The other files say WHERE a blow winds up, lands and ends (key poses, times, the result);
   this file says HOW the body travels between them. The engine eased from key to key, so a blow was a held pose, one or two
   frames of blade, and another held pose. Here each attack clip is redrawn once, just after it starts, as one continuous motion:
     - wind-up: a small counter-motion, weight onto the back foot, then the weapon keeps drifting back until it is already coming
       round; heavy and overhead blows sometimes wheel the weapon through a whole circle instead of stopping and reversing;
     - strike: hips, chest, hands and blade start one after another and accelerate into the contact, on arcs, not straight lines;
     - contact: the clip itself ends at the real contact point, so steering has almost nothing left to pull;
     - after: the speed left over depends on the result. Flesh drags, a shield stops the blade while the body still comes on and
       then throws the arms back, a parry slides him off line, a miss carries him round and he has to catch himself.
   Every other clip (guards, parries, clashes, reactions) is redrawn too, further down: directions turn on arcs and no blade jumps.
   Times are never changed: contact, recovery and fight length stay as they were. Own small random numbers, so the engine's
   random stream is untouched. Fight.STRIKE.on=0 switches it off for before/after films. */
(()=>{
const F=Fight,B=Body,{PLUG,A,W,OFF,EASE,clamp,mix,sm,kindOf,toL,toW}=F,{HX,HY,HZ,LEAN,ROLL,TWIST,HYAW,HPIT,HL,HR,WD,SN,ED}=B,AIR=28,NP=30,hyp=(x,y,z)=>Math.sqrt(x*x+y*y+z*z),PI=Math.PI;
const K=F.STRIKE={on:1,err:null,stat:{built:0,wheel:0}};
/* a straight line between dense keys (the engine's own eases would stop at every key) */
const LIN=EASE.push(u=>u)-1;
const master=m=>m.st===2||!!m.awake,green=m=>m.st===0&&!m.gift;
/* channel -> group: 0 hips, 1 trunk, 2 head, 3 left arm, 4 left hand's weapon or shield, 5 right hand, 6 right weapon */
const G=new Uint8Array(NP).fill(1);G[HX]=G[HY]=G[HZ]=0;G[HYAW]=G[HPIT]=2;for(let i=0;i<3;i++){G[HL+i]=3;G[SN+i]=4;G[HR+i]=5;G[WD+i]=G[ED+i]=6}

/* ---------- arcs ---------- */
/* turn direction a toward b (both at p[i..i+2]); lengths are ignored, the result is a unit vector */
function slerp(a,i,b,j,t,o,k){let ax=a[i],ay=a[i+1],az=a[i+2],bx=b[j],by=b[j+1],bz=b[j+2],l=1/(hyp(ax,ay,az)||1);ax*=l;ay*=l;az*=l;l=1/(hyp(bx,by,bz)||1);bx*=l;by*=l;bz*=l;
  const c=clamp(ax*bx+ay*by+az*bz,-1,1),w=Math.acos(c),s=Math.sin(w);let p=1-t,q=t;if(s>.02){p=Math.sin((1-t)*w)/s;q=Math.sin(t*w)/s}
  else if(c<0){/* exactly opposite: go over the top */const z=Math.sin(t*PI),y=Math.cos(t*PI);o[k]=ax*y;o[k+1]=ay*y;o[k+2]=az*y+z;return}
  o[k]=ax*p+bx*q;o[k+1]=ay*p+by*q;o[k+2]=az*p+bz*q}
/* hands swing round the shoulder instead of cutting the corner */
const u1=[0,0,0],u2=[0,0,0],u3=[0,0,0];
function arc(a,i,b,j,t,o,k,side){const x=.17*side,z=1.42;u1[0]=a[i]-x;u1[1]=a[i+1];u1[2]=a[i+2]-z;u2[0]=b[j]-x;u2[1]=b[j+1];u2[2]=b[j+2]-z;const r1=hyp(u1[0],u1[1],u1[2]),r2=hyp(u2[0],u2[1],u2[2]);
  const w=sm((Math.min(r1,r2)-.16)/.2);slerp(u1,0,u2,0,t,u3,0);const r=mix(r1,r2,t);
  o[k]=mix(mix(a[i],b[j],t),x+u3[0]*r,w);o[k+1]=mix(mix(a[i+1],b[j+1],t),u3[1]*r,w);o[k+2]=mix(mix(a[i+2],b[j+2],t),z+u3[2]*r,w)}
/* one pose from a to b, each group of channels at its own progress e[] */
function blend(a,b,e,o,offBlade){for(let j=0;j<NP;j++){const g=G[j];if(g===5||g===6&&j<ED||offBlade&&(g===3||g===4))continue;o[j]=a[j]+(b[j]-a[j])*e[g]}
  arc(a,HR,b,HR,e[5],o,HR,1);slerp(a,WD,b,WD,e[6],o,WD);if(offBlade){arc(a,HL,b,HL,e[3],o,HL,-1);slerp(a,SN,b,SN,e[4],o,SN)}return o}

/* ---------- which blows, and what is known about them ---------- */
const PEND=[],LIVE=[];
PLUG.use('keys','strike',90,inner=>(a,d,q,keys,info)=>{const r=inner?inner(a,d,q,keys,info):undefined;
  if(K.on&&q&&!q.tap&&q.wind&&q.end)PEND.push({m:a,q,how:info.how,o:info.o||{},T:F.T});return r});

/* blows that do not go through the engine's attack(): the maul on a fallen man, the finishers. Same rules, given the clip they made */
K.redraw=(m,q)=>{if(K.on)PEND.push({m,q:{h:'body',s:0,...q},how:'hit',o:{},T:F.T})};
F.play=(old=>(m,name,keys,o)=>{const c=old(m,name,keys,o);if(name==='fin_stab'||name==='fin_chop')K.redraw(m,{n:name,tip:name==='fin_stab'});return c})(F.play);

/* where he will stand when the blow lands: the step in, and what is left of the last push */
function standAt(m,c){const f=c.face??m.h,t=c.Ti-c.t,lt=c.lt||.24,lg=(c.lunge||0)*(1-1/(40*lt)),sd=(c.side||0)*(1-1/(40*lt)),e=(1-Math.exp(-9*Math.max(0,t)))/9;
  return{x:m.x+Math.cos(f)*lg+Math.sin(f)*sd+(m.kx||0)*e,y:m.y+Math.sin(f)*lg-Math.cos(f)*sd+(m.ky||0)*e,h:f,k:m.k}}
/* put a pose's hand and weapon on the contact, exactly as the engine's steering will */
function onto(P,con,L){if(con.k==='shield'){const u=con.e?[0,.94,.35]:con.n,e=con.e||.095;for(let i=0;i<3;i++){P[HL+i]=L[i]-u[i]*e;P[SN+i]=con.n[i]}}
  else{const h=con.k==='off'?HL:HR,w=con.k==='off'?SN:WD;for(let i=0;i<3;i++){P[h+i]=L[i]-con.d[i]*con.r;P[w+i]=con.d[i]}}}
/* if the arm is too short for it, the hips and chest go the rest of the way (at most a hand's breadth or two) */
const SW=[.193,.211,.230];
function follow(m,P,h){for(let n=0;n<2;n++){const x=(h===HR?1:-1)*SW[m.st]*(m.sw||1),cr=Math.cos(P[ROLL]),sr=Math.sin(P[ROLL]),a=cr*x+sr*.47,c=-sr*x+cr*.47,b=Math.sin(P[LEAN])*c,co=Math.cos(P[TWIST]),si=Math.sin(P[TWIST]);
  const dx=P[h]-P[HX]-co*a+si*b,dy=P[h+1]-P[HY]-si*a-co*b,dz=P[h+2]-P[HZ]-Math.cos(P[LEAN])*c,l=hyp(dx,dy,dz);if(l<.565)return;const k=Math.min(.12,l-.56)/l;P[HX]+=dx*k*.8;P[HY]+=dy*k;P[HZ]+=clamp(dz*k,-.10,.05)}}

const e1=new Float64Array(7),e2=new Float64Array(7),t1=new Float32Array(NP),t2=new Float32Array(NP);
const copy=p=>Float32Array.from(p),unit=(p,i)=>{const l=1/(hyp(p[i],p[i+1],p[i+2])||1);p[i]*=l;p[i+1]*=l;p[i+2]*=l};

/* in the 500-man battle, men too small on the screen for anyone to see the difference */
const far=m=>{const V=F.view;return F.mode==='battle'&&!!V&&!!V.ppm&&(V.ppm<60||Math.abs(m.x-V.x)+Math.abs(m.y-V.y)>18)};

/* ---------- redraw one attack ---------- */
function build(R){const{m,q,how,o}=R,c=m.clip;if(!c||c.sk||c.name!==q.n||m.dead||!(c.Ti<1e8)||c.t>.06||c.keys.length<3)return;
  const ks=c.keys,Ti=c.Ti,st=m.st,mm=master(m),gr=green(m),wt=F.weightOf?F.weightOf(m,q,o):.5,two=kindOf(m)==='two',quick=!!(o.quick||o.flurry),body=!!(q.kick||q.body||q.dirt),con=c.con,thrust=!!(q.tip||q.butt);
  let hi=1;for(let i=1;i<ks.length;i++)if(Math.abs(ks[i][0]-Ti)<Math.abs(ks[hi][0]-Ti))hi=i;
  /* poise.js stretches a committed blow from its unshifted contact time, which can push the hit key itself past the real contact: take it back */
  if(Math.abs(ks[hi][0]-Ti)>.06){hi=1;while(hi<ks.length-1&&ks[hi][0]<Ti)hi++}
  const Th=ks[hi][0];if(hi<2||hi>ks.length-2||Math.abs(Th-Ti)>.2)return;
  /* his own dice: the same man's nth blow always looks the same, and no two of his in a row do */
  let sd=1+((m.seed*1e6|0)+(m.skN=(m.skN|0)+1)*7919)%2147483646;const r01=()=>(sd=sd*16807%2147483647)/2147483647,rs=()=>r01()*2-1;r01();
  const S=ks[0][1],H=copy(ks[hi][1]),staged=!!(o.feint||q.air||q.n==='leap'),wi=q.bMord&&hi>2?hi-2:hi-1,Wd=copy(ks[wi][1]),first=staged&&wi>1?ks[1]:null,mid=wi<hi-1?ks[hi-1][1]:null;
  c.wk=[ks[hi-1][1],Math.max(.07,Ti-ks[hi-1][0])];/* impact.js reads the speed of the blow from the wind-up it was given */
  /* ---- the strike's length: longer for weight, never more than the blow has time for ---- */
  let D=(thrust?.19:.20)+.13*Math.min(1.1,wt);if(two&&!quick)D+=.02;if(gr)D*=1.08;if(mm)D*=.92;D*=1+.10*rs();
  D=Math.min(D,.60*Ti);if(first)D=Math.min(D,Math.max(.12,Ti-first[0]-.05));if(D<.1)D=Math.min(.1,Ti*.7);
  /* ---- size and variety ---- */
  const amp=(mm?.55:gr?1.2:1)*(quick?.55:1),j=amp*(quick?.6:1);
  if(!body){const sg=Wd[TWIST]<0?-1:1;Wd[TWIST]+=sg*(.14+.10*r01())*amp*(thrust?.5:1);Wd[HY]-=(.05+.06*wt)*amp;Wd[HZ]-=(Wd[HR+2]>1.7?0:.03+.02*wt)*amp;Wd[LEAN]-=(q.h==='legs'?.02:.08+.08*wt)*amp;Wd[ROLL]+=.05*rs()*j-(q.s||0)*.05*amp;
    const h=q.off?HL:HR,w=q.off?SN:WD;if(!q.shield){Wd[h]+=.05*rs()*j;Wd[h+1]-=.02*amp;Wd[h+2]+=.05*rs()*j;Wd[w]+=.16*rs()*j;Wd[w+2]+=.14*rs()*j;unit(Wd,w)}
    H[HY]+=(.03+.03*wt)*amp;H[HZ]-=(.02+.05*wt)*amp;H[LEAN]+=(.06+.08*wt)*amp;if(!thrust&&!q.both)H[TWIST]-=sg*.12*amp;H[ROLL]+=(q.s||0)*.05*amp+.03*rs()*j}
  /* ---- the real contact ---- */
  H[AIR]=0;/* a leap lands with the blow: the steering knows nothing of the height he still has, and missed by exactly that */
  let at=null;if(con&&con.C){at=standAt(m,c);onto(H,con,toL(at,con.C));if(c.con2)onto(H,c.con2,toL(at,c.con2.C));follow(m,H,con.k==='weapon'?HR:HL)}
  /* ---- a wheel: overhead and wide blows by men who know how sometimes carry the weapon round in one circle ---- */
  let via=null;const bk=Wd[WD+1]<-.35&&!thrust&&!q.off&&!q.both&&!body&&!q.shield&&!mid&&!first&&!q.turn;
  if(bk&&!gr&&!quick&&Ti-D>.33&&S[WD+1]>0&&r01()<(K.wheel??(two?.6:.4))){
    if(Math.abs(q.s||0)<.3){via=[[1,.12,-.36],[.45,-.75,-.65]];R.hv=[.40,.10,1.06]}/* tip falls outside his right leg, swings behind and up */
    else if(q.s>0&&two&&q.h!=='legs'){via=[[-.85,.35,.45],[-.45,-.95,.35]];R.hv=[.05,.12,2.02]}/* round over his head */
    if(via)K.stat.wheel++}
  /* ---- group timing: hips, chest, hands, blade. s = when each starts (share of D before contact), p = how hard it accelerates ---- */
  const ld=gr?.35:mm?1.15:1,ss=[1+.30*ld,1+.14*ld,1.2,1.15,1.0,1.0,1-.10*ld],pw=thrust?[1.2,1.4,1,1.5,1.5,1.9,1.4]:[1.15,1.45,1,1.3,1.4,1.75+.15*wt,2.15+.35*wt];
  if(q.shield){ss[3]=ss[4]=1;pw[3]=pw[4]=1.9}if(q.off||q.both){ss[4]=ss[6];pw[3]=pw[5];pw[4]=pw[6]}
  const offB=!!(q.off||q.both),lateA=[1.05,.85,1,.75,.6,.62,.5],T0=first?first[0]:0,from=first?first[1]:S;
  const cp=[0,0,0,0,0,0],buf=[[0,0,0],[0,0,0],[0,0,0],[0,0,0]];
  function pre(t,P){
    /* 1. toward the wind-up; every group arrives only after its own strike has begun, so nothing ever stands still */
    if(first&&t<T0){const u=sm(t/T0);e1.fill(u);blend(S,first[1],e1,P,offB);return P}
    for(let g=0;g<7;g++){const te=Math.max(.05,Ti-D*lateA[g]);const x=clamp((t-T0)/(te-T0),0,1);e1[g]=g===0||g===1?1-(1-sm(x))**1.25:sm(x)}
    blend(from,Wd,e1,t1,offB);
    if(via){const x=e1[6];for(let i=0;i<3;i++){buf[0][i]=S[WD+i];buf[1][i]=via[0][i];buf[2][i]=via[1][i];buf[3][i]=Wd[WD+i]}
      for(let n=3;n>0;n--)for(let i=0;i<n;i++)slerp(buf[i],0,buf[i+1],0,x,buf[i],0);for(let i=0;i<3;i++)t1[WD+i]=buf[0][i];
      const b=4*e1[5]*(1-e1[5]);for(let i=0;i<3;i++)t1[HR+i]=mix(t1[HR+i],R.hv[i],b*.8)}
    /* the small move the other way that starts it */
    if(!first){const x=clamp(t/(.42*(Ti-D)),0,1),b=Math.sin(PI*x)**2*amp*(quick?.5:1);t1[HY]+=.030*b;t1[HZ]-=(.025+.03*wt)*b;t1[TWIST]-=(Wd[TWIST]-S[TWIST])*.10*b;t1[LEAN]+=.05*b*(.4+wt);if(!body&&!via){const h=q.off||q.shield?HL:HR;for(let i=0;i<3;i++)t1[h+i]-=(Wd[h+i]-S[h+i])*.10*b}}
    /* 2. the strike */
    let src=t1;if(mid){const x=clamp((t-(Ti-D))/(D*.6),0,1);e2.fill(sm(x));blend(t1,mid,e2,t2,offB);src=t2}
    for(let g=0;g<7;g++){const x=clamp(1-(Ti-t)/(D*ss[g]*(mid?.7:1)),0,1);e2[g]=g===0?1-(1-Math.pow(x,1.3))**1.3:Math.pow(x,pw[g])}
    return blend(src,H,e2,P,offB)}
  const out=[ks[0]],P=new Float32Array(NP);
  /* no arm carries a tip much over 40 m/s: a wide blow with little time starts its hands sooner and spreads the speed */
  if(!body)for(let k=0;k<4;k++){let v=0,q=null;for(let t=Math.max(0,Ti-D*1.25);t<=Ti+1e-6;t+=1/60){const p=copy(pre(t,P));if(q)v=Math.max(v,travel(m,q,p));q=p}if(v<.62)break;
    for(const g of offB?[3,4,5,6]:[5,6]){pw[g]=1+(pw[g]-1)*.72;ss[g]*=1.13}}
  const tw=Math.max(0,Ti-D*1.05),thin=far(m)?2:1,/* small on the screen: fewer keys */n1=Math.max(2,Math.round(tw/.034/thin)),n2=Math.max(4,Math.round((Ti-tw)/.0167/thin));
  for(let i=1;i<=n1;i++){const t=tw*i/n1;out.push([t,copy(pre(t,P)),LIN])}
  for(let i=1;i<n2;i++){const t=tw+(Ti-tw)*i/n2;out.push([t,copy(pre(t,P)),LIN])}
  const Hn=copy(H);unit(Hn,WD);out.push([Ti,Hn,LIN]);
  /* ---- after the contact: one smooth curve through the poses the other files chose ---- */
  const tk=(ks[ks.length-1][0]-Ti)/(ks[ks.length-1][0]-Th),N=[],stop=how==='shield'||how==='parry'||how==='off',post=[];for(let i=hi+1;i<ks.length;i++)post.push([(ks[i][0]-Th)*tk,copy(ks[i][1])]);
  while(post.length>1&&(post[0][0]<.03||same(post[0][1],ks[hi][1])))post.shift();
  const end=post[post.length-1][0],lim=x=>Math.min(x,end*.35);
  if(post.length>1&&!body){const f=post[0][1],h=q.off?HL:HR,w=q.off?SN:WD;
    if(stop&&!q.shield){
      /* stopped: for a moment the body still comes on and the elbows fold, then the shock goes back up the arms */
      const x=copy(H);x[HY]+=.035+.03*wt;x[LEAN]+=.05+.05*wt;x[HZ]-=.03*wt;x[TWIST]+=(H[TWIST]-Wd[TWIST])*.06;x[HPIT]+=.08*wt;N.push([lim(.035+.02*wt),x]);
      if(how!=='shield'&&!thrust&&r01()<.65){/* turned aside: the blade runs off the other's guard and takes his arms and chest with it */
        const s=q.s>.3?-1:q.s<-.3?1:r01()<.7?1:-1,k=.7+.3*wt;f[h]=H[h]+.20*s*k;f[h+1]=H[h+1]-.05;f[h+2]=H[h+2]-.16*k;f[w]=H[w]+.75*s*k;f[w+1]=.62;f[w+2]=-.42*k+.12*rs();unit(f,w);f[TWIST]=H[TWIST]-.34*s*k;f[LEAN]=H[LEAN]+.06*wt;f[ROLL]=.10*s*k;f[HY]=H[HY]+.02;f[HZ]=H[HZ]-.02}
      else{f[ROLL]+=.06*rs();f[w]+=.25*rs();f[h+2]+=.05*wt;unit(f,w)}
      post[0][0]=lim(Math.max(post[0][0],.10+.045*wt))}
    else if(how==='dodge'){/* nothing stopped it: the weight goes on round, pulls him forward and he catches himself on a bent knee */
      const k=(gr?1.3:mm?.45:1)*(.35+.75*wt);f[TWIST]+=(f[TWIST]-H[TWIST])*.25*k;f[LEAN]+=.10*k;f[HY]+=.06*k;f[HZ]-=.05*k;f[ROLL]+=(q.s||rs()*.6)*-.12*k;f[HPIT]+=.10*k;post[0][0]=lim(Math.max(post[0][0],.15+.08*wt));
      /* then the weapon sinks, too heavy to stop, and he hauls it back up from there */
      if(post.length>2&&!q.shield&&!thrust){const z=post[1][1],u=k*(q.h==='head'&&!q.s?.5:1);z[h+2]=Math.max(.72,z[h+2]-.26*u);z[h+1]=Math.max(.2,z[h+1]-.06*u);z[w+2]-=.55*u;z[LEAN]+=.12*u;z[HZ]-=.05*u;z[HPIT]+=.10*u;unit(z,w)}}
    else{/* through flesh: slower than in the air, longer the heavier the weapon */
      f[ROLL]-=(q.s||0)*.05;post[0][0]=lim(Math.max(post[0][0],.13+.05*wt));
      if(thrust){const x=copy(f);x[h+1]-=.30;x[h+2]-=.02;x[LEAN]*=.6;x[HY]*=.4;x[TWIST]=f[TWIST]*.3;const t=lim(.28);if(post[1][0]>t+.08)post.splice(1,0,[t,x])}}
    for(let i=1;i<post.length;i++)if(post[i][0]<post[i-1][0]+.045&&i<post.length-1){post.splice(i--,1)}}
  for(const p of post)N.push(p);
  /* speed carried through the contact, by result */
  const cr=(W[m.w]&&W[m.w].crush||0)>.2?.6:1,keep=body?[.4,.3,.3,.3,.3,.3,.3]:stop?[.75,.45,.3,.2,.15,.10,.02]:how==='dodge'?[.9,.95,.5,.6,.6,.95,.95]:[.8,.6,.4,.5,.4,.42*cr,.42*cr];
  pre(Ti-.012,P);const nodes=[[0,Hn],...N];for(let i=nodes.length-2;i>0;i--)if(nodes[i+1][0]-nodes[i][0]<.012)nodes.splice(i,1);/* two poses at one moment have no speed between them */
  for(let i=1;i<nodes.length;i++){unit(nodes[i][1],WD);if(offB)unit(nodes[i][1],SN)}
  /* a blade that has a long way back to the guard spends the whole recovery on it, round in front of him, not in one flip at the end */
  const w=q.off?SN:WD,last=nodes[nodes.length-1],b0=how==='dodge'&&nodes.length>4&&!thrust?2:stop&&!q.shield?2:1;
  if(!body&&nodes.length>b0+1){const a=nodes[b0],b=last[1],d=a[1][w]*b[w]+a[1][w+1]*b[w+1]+a[1][w+2]*b[w+2];
    if(d<.5){const o=Math.max(.15,.6-d);for(let i=0;i<3;i++)u1[i]=a[1][w+i]+b[w+i]+[.35,.8,.35][i]*o;const p0=a[1].slice(w,w+3),p1=u1.slice();
      for(let i=b0+1;i<nodes.length;i++){if(nodes[i][0]-nodes[i-1][0]>.09&&nodes.length<16){const P1=nodes[i-1],P2=nodes[i];nodes.splice(i,0,[(P1[0]+P2[0])/2,P1[1].map((v,j)=>(v+P2[1][j])/2)])}
        if(i<nodes.length-1){const x=(nodes[i][0]-a[0])/(last[0]-a[0]),z=mix(x,sm(x),.5);slerp(p0,0,p1,0,z,u2,0);slerp(p1,0,b,w,z,u3,0);slerp(u2,0,u3,0,z,nodes[i][1],w)}}}}
  /* no turn of the blade in less time than an arm needs for it, and every wide one on an arc */
  if(!body)share(m,nodes,1,.5,1.6);
  for(let i=1;i<nodes.length&&nodes.length<26;i++){const a=nodes[i-1],b=nodes[i];if(b[0]-a[0]<.03||Math.max(turnOf(a[1],b[1],WD),turnOf(a[1],b[1],SN))<.75)continue;
    const p=a[1].map((v,j)=>(v+b[1][j])/2);slerp(a[1],WD,b[1],WD,.5,p,WD);slerp(a[1],SN,b[1],SN,.5,p,SN);nodes.splice(i--,0,[(a[0]+b[0])/2,p])}
  const nn=nodes.length,Lw=W[m.w]?W[m.w].L:0;
  const M=nodes.map(()=>new Float64Array(NP));
  for(let j=0;j<NP;j++)for(let i=0;i<nn;i++){if(i===nn-1){M[i][j]=0;continue}const h1=nodes[i+1][0]-nodes[i][0],s1=(nodes[i+1][1][j]-nodes[i][1][j])/h1;let v;
    if(i===0){v=(Hn[j]-P[j])/.012*keep[G[j]];/* carry on only as far as the next pose allows */const l=Math.abs(s1)*3+(how==='dodge'?.3:.12);v=v*s1<0?v*.35:v;v=clamp(v,-l,l)}
    else{const h0=nodes[i][0]-nodes[i-1][0],s0=(nodes[i][1][j]-nodes[i-1][1][j])/h0;v=s0*s1<=0?0:3*(h0+h1)/((2*h1+h0)/s0+(h1+2*h0)/s1)}
    M[i][j]=v}
  /* hips and chest settle first, hands and blade last */
  const lag=[.03,.015,.02,-.01,-.015,-.015-.012*wt,-.025-.03*wt],eg=nodes[nn-1][0];
  const nt=Math.max(6,Math.ceil(Math.min(eg,.36)/.0225/thin)),nr=Math.max(0,Math.ceil((eg-.36)/.042/thin));
  for(let n=1;n<=nt+nr;n++){const t=n<=nt?Math.min(eg,.36)*n/nt:.36+(eg-.36)*(n-nt)/nr,p=new Float32Array(NP),rp=sm(t/.14)*sm((eg-t)/.12);
    for(let g=0;g<7;g++){const x=clamp(t+lag[g]*rp,0,eg);let i=0;while(i<nn-2&&x>nodes[i+1][0])i++;const h=nodes[i+1][0]-nodes[i][0],u=(x-nodes[i][0])/h,uu=u*u,u3=uu*u,a=nodes[i][1],b=nodes[i+1][1],ma=M[i],mb=M[i+1],h0=2*u3-3*uu+1,h1=u3-2*uu+u,h2=3*uu-2*u3,h3=u3-uu;
      for(let j=0;j<NP;j++)if(G[j]===g)p[j]=a[j]*h0+ma[j]*h1*h+b[j]*h2+mb[j]*h3*h}
    const lo=p[HR+2]+p[WD+2]*Lw;if(lo<.05&&Lw){unit(p,WD);const z=Math.min(.9,(.05-p[HR+2])/Lw);if(p[WD+2]<z){const h=Math.sqrt((1-z*z)/Math.max(.01,1-p[WD+2]**2));p[WD]*=h;p[WD+1]*=h;p[WD+2]=z}}/* the ground stops it */
    out.push([Ti+t,p,LIN])}
  /* the step that carries the blow: gait.js lifts the front foot as the lunge starts; here it only reaches further and comes up higher */
  const g=m.myGait;if(g&&!q.turn&&!body&&c.lunge!==undefined&&!q.air){const i=g.rr?0:1,st=(.05+.09*wt)*amp*(m.k||1);g.bx[i]=Math.cos(m.h)*st;g.by[i]=Math.sin(m.h)*st;c.sF=i+1;c.sFz=(.03+.07*wt)*amp;c.sFt=Ti-D*1.5}
  c.keys=out;c.sk=1;c.off=undefined;c.rate=240;c.skD=D;
  if(c.lt&&!q.far&&(c.lunge||0)>.05)c.lt=clamp(D*1.05,c.lt,Math.max(c.lt,Math.min(.36,Ti)));
  m.gt=Math.max(m.gt||0,c.dur-c.t+.25);/* the clip ends on the guard he has now: he does not pick another one before he is back in it */
  K.stat.built++;
  if(con&&con.C&&(con.k!=='shield')){con.hold=stop||con.hold>.1?Math.max(con.hold||0,lim(.03+.025*wt)):thrust?.05:cr<1?.045:.02;/* flesh lets an edge go on at once, a crushing head sits in the blow */
    /* the steering target follows the clip and only closes the small gap that is left, instead of dragging the blade ahead of its swing */
    const L=toL(at,con.C),tc=con.C,td=con.d;R.s='con';R.C=tc;R.d=td;R.L=L;R.miss=how==='dodge';R.hold=con.hold;c.con={...con,C:tc.slice(),d:td.slice(),hold:con.hold+(R.miss?0:REL)};R.c=c;LIVE.push(R)}}
const same=(a,b)=>{let s=0;for(let i=0;i<17;i++)s+=Math.abs(a[i]-b[i]);return s<.02};

/* ---------- everything that is not a blow: guards, parries, clashes, reactions, returns to guard ---------- */
/* A direction eased in a straight line from one key to the next shrinks to nothing half way, and what is left of it swings round in one frame.
   So no clip is played as it was written: between two keys the blade and the shield turn on an arc, and if a turn would still be faster than an
   arm can make it (.5 m of the tip in one frame), it gets the time from the pauses beside it. */
const turnOf=(a,b,i)=>{const l=hyp(a[i],a[i+1],a[i+2])*hyp(b[i],b[i+1],b[i+2]);return l>1e-6?Math.acos(clamp((a[i]*b[i]+a[i+1]*b[i+1]+a[i+2]*b[i+2])/l,-1,1)):0};
const PEAK=[1.5,2,2.2,4.7,3,4,1];/* fastest part of each ease, against an even one */
const lenR=m=>W[m.w]?W[m.w].L:.6,lenL=m=>OFF[m.sh]?OFF[m.sh].L:.35;
function travel(m,a,b){return Math.max(turnOf(a,b,WD)*lenR(m)+hyp(a[HR]-b[HR],a[HR+1]-b[HR+1],a[HR+2]-b[HR+2]),turnOf(a,b,SN)*lenL(m)+hyp(a[HL]-b[HL],a[HL+1]-b[HL+1],a[HL+2]-b[HL+2]))}
/* Give every turn from key i0 on the time an arm needs for it, taken from the pauses; the last key stays where it is. A pose there is no time for
   at all is left out, the one that lies furthest from the way first */
function share(m,ks,i0,top,peak){for(;;){const n=ks.length;if(n-i0<2)return;const need=[],d=[];let lack=0,slack=0,sum=0,all=0;
    for(let i=i0;i<n;i++){const x=ks[i][0]-ks[i-1][0],w=Math.max(Math.min(x,.03),travel(m,ks[i-1][1],ks[i][1])*(ks[i][2]===undefined?peak:ks[i][2]===LIN?1:1.5)/top/60);d.push(x);need.push(w);sum+=w;all+=x;if(w>x)lack+=w-x;else slack+=x-w}
    if(lack<=0)return;
    if(sum>all*1.05&&n-i0>2){let b=-1,q=.12;for(let i=i0;i<n-1;i++){const v=travel(m,ks[i-1][1],ks[i][1])+travel(m,ks[i][1],ks[i+1][1])-travel(m,ks[i-1][1],ks[i+1][1]);if(v>q){q=v;b=i}}if(b>=0){ks.splice(b,1);continue}}
    const end=ks[n-1][0];let t=ks[i0-1][0];for(let i=0;i<d.length;i++){t+=lack>slack?need[i]*all/sum:need[i]>d[i]?need[i]:d[i]-(d[i]-need[i])*lack/slack;const k=ks[i+i0];if(k[2]!==undefined&&k[2]!==LIN&&need[i]>d[i])k[2]=0;k[0]=t}
    ks[n-1][0]=end;return}}
/* the keys from i0 on, redrawn into out */
function arcs(m,ks,i0,out,top){
  /* an ease with a sharp peak in it only if the turn is small enough for it */
  for(let i=i0;i<ks.length;i++){const k=ks[i];if(k[2]!==LIN&&travel(m,ks[i-1][1],k[1])*(PEAK[k[2]]||1.5)/Math.max(1,(k[0]-ks[i-1][0])*60)>top)k[2]=0}
  share(m,ks,i0,top);const T=ks.map(k=>k[0]),Z=ks.map(k=>k[2]);
  for(let i=i0;i<ks.length;i++){const a=ks[i-1][1],b=ks[i][1],q=Math.max(turnOf(a,b,WD),turnOf(a,b,SN));
    if(q<.35){out.push([T[i],b,Z[i]]);continue}
    const n=clamp(Math.ceil((T[i]-T[i-1])/.03),2,9),f=EASE[Z[i]]||EASE[0];
    for(let k=1;k<=n;k++){const u=f(k/n),p=new Float32Array(NP);for(let j=0;j<NP;j++)p[j]=a[j]+(b[j]-a[j])*u;slerp(a,WD,b,WD,u,p,WD);slerp(a,SN,b,SN,u,p,SN);out.push([T[i-1]+(T[i]-T[i-1])*k/n,p,LIN])}}
  return out}
/* a clip that has to meet something at Ti: its poses run into each other, so the arm makes one movement of it, and the blade is already on its line
   when the contact steering takes hold */
function ward(m,c){
  const con=c.con,ks=c.keys,Ti=c.Ti;let hi=1;for(let i=1;i<ks.length;i++)if(Math.abs(ks[i][0]-Ti)<Math.abs(ks[hi][0]-Ti))hi=i;
  if(Math.abs(ks[hi][0]-Ti)>.03||hi>ks.length-2||Ti-c.t<.05)return false;
  const sh=con.k==='shield',h=con.k==='weapon'?HR:HL,w=con.k==='weapon'?WD:SN,r=sh?.095:con.r,dir=sh?con.n:con.d,H=copy(ks[hi][1]);
  /* the pose was made for the place he will stand on; if it plainly was not, put it there */
  const at=standAt(m,c),L=toL(at,con.C),e=hyp(H[h]+dir[0]*r-L[0],H[h+1]+dir[1]*r-L[1],H[h+2]+dir[2]*r-L[2]);
  for(let i=0;i<3;i++)H[w+i]=dir[i];if(e>.16)for(let i=0;i<3;i++)H[h+i]=L[i]-dir[i]*r;unit(H,w);follow(m,H,h);
  const pre=ks.slice(0,hi).map(k=>k[1]),t=ks.slice(0,hi+1).map(k=>k[0]),swing=c.swing?1.9:c.defName==='beat'||c.name==='beat'?1.5:1;pre.push(H);
  if(c.swing)c.wk=[ks[hi-1][1],Math.max(.07,Ti-ks[hi-1][0])];/* impact.js reads the speed of the blow from the wind-up it was given */
  const P=new Float32Array(NP),n=Math.max(4,Math.ceil(Ti/.0167)),off=con.k==='off'||!!c.con2||!!OFF[m.sh]||sh;let path,best=1e9;
  /* as he was told to, unless the blade could then only jump. Then he skips the way back to his guard, spreads what is left over the time he has,
     and at last goes straight there */
  for(let k=0;k<5;k++){let S=pre,s=t;if(k&&hi>2){S=[pre[0],...pre.slice(2)];s=[0,...t.slice(2)]}const z=S.length-1;if(k>1)s=S.map((x,i)=>Ti*(i<z?i*.8:i)/z);
    if(k>2)S=S.map((x,i)=>{if(!i||i===z)return x;const o=new Float32Array(NP);e1.fill(k>3?1:.5);blend(x,blend(pre[0],H,e2.fill(i/z),new Float32Array(NP),off),e1,o,off);return o});
    const p1=[];let q=pre[0],v=0;
    for(let i=1;i<=n;i++){const x=Ti*i/n;P.set(S[0]);
      for(let j=1;j<=z;j++){const s0=j>1?s[j-1]-.45*(s[j-1]-s[j-2]):0,u=clamp((x-s0)/Math.max(.02,s[j]-s0),0,1);if(u<=0)break;e1.fill(j===z&&swing>1?Math.pow(u,swing):sm(u));blend(P,S[j],e1,t2,off);P.set(t2)}
      const p=copy(P);v=Math.max(v,travel(m,q,p)/(Ti/n*60));p1.push([x,p,LIN]);q=p}
    if(v<best-.03){best=v;path=p1}if(v<.42)break}
  const out=[ks[0],...path];ks[hi]=[Ti,H,LIN];arcs(m,ks,hi+1,out,.45);
  c.keys=out;c.rate=240;c.off=undefined;track(m,c,'con',H,L);if(c.con2&&c.con2.C)track(m,c,'con2',H,L);return true}
/* let the steering follow the clip to this contact and away from it again */
function track(m,c,s,H,L){const con=c[s],sh=con.k==='shield',h=con.k==='weapon'?HR:HL,w=con.k==='weapon'?WD:SN,r=sh?.095:con.r,D=sh?con.n:con.d,R={m,c,s,C:con.C,d:D,r,h,w,miss:false,L:[H[h]+H[w]*r,H[h+1]+H[w+1]*r,H[h+2]+H[w+2]*r]};
  if(sh&&con.e)return;R.hold=con.hold||0;c[s]={...con,C:con.C.slice(),[sh?'n':'d']:Array.from(D),hold:R.hold+REL};LIVE.push(R)}
function redraw(m){const c=m.clip;c.sk=c.sk||2;const con=c.con;if(c.locked||c.maim||c.keys.length<2||c.dur>50)return;
  for(const k of c.keys){k[1]=copy(k[1]);unit(k[1],WD);unit(k[1],SN)}
  if(con&&con.C&&c.Ti<1e8&&!c.kick&&ward(m,c))return;
  c.keys=arcs(m,c.keys,1,[c.keys[0]],c.dead?.7:.5)}

/* ---------- steering that travels with the blade ---------- */
const REL=.17;/* he lets go over this long; con.hold is stretched by it, so the engine does not fade the same thing a second time */
const ps=new Float32Array(NP),me={x:0,y:0,h:0,k:1};
function guide(R,dt){const{m,c}=R;if(m.clip!==c||m.dead)return false;const t=c.t+dt-c.Ti,g=c[R.s||'con'];if(t<-.1)return true;if(!g)return false;
  const D=g.k==='shield'?g.n:g.d,pin=t>=0&&t<Math.max(dt,R.miss?0:R.hold);
  if(t>(R.miss?.24:R.hold+REL+.16))return false;
  if(pin){g.C[0]=R.C[0];g.C[1]=R.C[1];g.C[2]=R.C[2];D[0]=R.d[0];D[1]=R.d[1];D[2]=R.d[2];return true}
  F.sampleClip(c,c.t+dt,ps);const h=g.k==='weapon'?HR:HL,w=g.k==='weapon'?WD:SN,r=g.k==='shield'?.095:g.r;unit(ps,w);
  me.x=m.x+m.vx*dt;me.y=m.y+m.vy*dt;me.h=m.h;me.k=m.k;const L=toL(me,R.C);
  /* before: only the gap that is left. After a dodge: carried on. After a stop: he takes his weapon off the other's along the way the clip goes */
  if(t<0||R.miss){const z=t<0?sm((t+.1)/.1):1-sm(t/.14);for(let i=0;i<3;i++){D[i]=ps[w+i];u1[i]=ps[h+i]+ps[w+i]*r+(L[i]-R.L[i])*z}}
  else{const z=1-sm((t-R.hold)/REL);u3[0]=R.d[0];u3[1]=R.d[1];u3[2]=R.d[2];slerp(ps,w,u3,0,z,D,0);for(let i=0;i<3;i++)u1[i]=mix(ps[h+i],L[i]-R.d[i]*r,z)+D[i]*r}
  const C=toW(me,u1);g.C[0]=C[0];g.C[1]=C[1];g.C[2]=C[2];return true}
/* the pose he is drawn in is eased after the clip: keep its directions whole, or a slow filter would do what the keys no longer do */
PLUG.use('pose','strike',90,inner=>(m,P,dt,T)=>{const Q=m.Q;for(let i=WD;i<=SN;i+=3){const l=hyp(Q[i],Q[i+1],Q[i+2]);if(l>1e-4&&Math.abs(l-1)>.01){const k=1/l;for(let j=i;j<i+3;j++){Q[j]*=k;P[j]*=k}}}if(inner)inner(m,P,dt,T)});

PLUG.use('feet','strike',90,inner=>(m,dt)=>{const r=inner?inner(m,dt):false,c=m.clip;
  if(c&&c.sF&&c.t<c.Ti+.05&&m.feet){const f=m.feet[c.sF-1];if(f.u<1)f.z+=c.sFz*Math.sin(PI*f.u);
    else if(c.t>c.sFt&&c.t<c.Ti-.04)f.pit+=(.5-f.pit)*Math.min(1,dt*14)/* the weight has gone back: the front heel comes up */}
  return r});

function other(m){const c=m.clip;if(!K.on||m.shoots||c.t>.06)return;try{if(far(m))c.sk=2;else redraw(m)}catch(e){K.err=e;if(K.debug)throw e}}
/* most clips are thrown between this file's tick and the pose of the same step, and must not show one frame of the keys they were written with */
PLUG.use('guard','strike',95,inner=>(m,g)=>{const c=m.clip;if(c&&!c.sk&&c.t>0&&c.t<.06){const i=PEND.findIndex(R=>R.m===m);if(i>=0){const R=PEND[i];PEND.splice(i,1);try{build(R)}catch(e){K.err=e;if(K.debug)throw e}}if(!c.sk)other(m)}return inner?inner(m,g):g});
PLUG.use('tick','strike',90,inner=>(dt,men,T)=>{if(inner)inner(dt,men,T);
  if(PEND.length){for(const R of PEND)if(T-R.T<.2&&T>=R.T)try{build(R)}catch(e){K.err=e;if(K.debug)throw e}PEND.length=0}
  for(const m of men)if(m.clip&&!m.clip.sk)other(m);
  for(let i=LIVE.length;i--;)if(!guide(LIVE[i],dt)){LIVE[i]=LIVE[LIVE.length-1];LIVE.pop()}});
})();
