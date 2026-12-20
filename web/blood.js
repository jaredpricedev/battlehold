/* blood.js: blood you can see. Particles (arcs, streaks, mist, spurts, drips), the ground (decal-buffer stamps, growing pools, crawl trails)
   and blood painted on bodies and blades (through one marked patch in paint.js's man shader and a small per-row wound texture).
   Needs: Fight.hooks.wounded / sever (wounds_stub.js or wounds.js), Marks.stamp. Reads Fight.gore (0: nothing here, old restrained blood only).
   Loaded after marks + wounds. Wraps PLUG.wound / PLUG.kill / PLUG.tick, hooks.wounded / hooks.sever, FX.draw, Marks.draw. Own random numbers.
   In the sims (no Paint, no document) it installs nothing, unless globalThis.BLOOD_SIM is set (to time the logic).
   TEST-ONLY: Blood.test=true makes PLUG.wound add wounds itself (wounds.js does that for real). Off by default. */
const Blood=(()=>{
const F=Fight,PLUG=F.PLUG,H=F.hooks,B=typeof Body!=='undefined'?Body:null;
const VIS=typeof Paint!=='undefined'||!!self.BLOOD_SIM;
const WW=26,TAU=Math.PI*2,cl=(v,a,b)=>v<a?a:v>b?b:v;
let sd=0x2545f491;const rnd=()=>{sd^=sd<<13;sd^=sd>>>17;sd^=sd<<5;return((sd>>>0)%100000)/100000},rr=(a,b)=>a+(b-a)*rnd();
const api={WW,rows:typeof Float32Array!=='undefined'&&typeof Paint!=='undefined'?new Float32Array(Paint.MAXM*WW*4):null,test:false,FS:'',on:true,get n(){return P.length},ms:0,prof:false,cost:0,steps:0,seg:[0,0,0]};
const gore=()=>F.gore==null?2:F.gore;
if(!VIS)return api;
/* ---- ground shader: fresher, redder blood in the decal buffer (marks.js keeps its own copy; this only changes the colour string) ---- */
if(typeof Marks!=='undefined'&&Marks.GR&&!Marks.GR.includes('/*bld*/')){try{Marks.GR=Marks.GR.replace('vec3 bc=mix(vec3(.37,.078,.062),vec3(.19,.04,.04),core);bc=mix(bc,c*.5,.16);','/*bld*/vec3 bc=mix(vec3(.66,.075,.055),vec3(.40,.05,.05),smoothstep(.45,.80,bv));bc=mix(bc,vec3(.13,.025,.03),core);bc=mix(bc,c*.5,.06);')}catch(e){}}
/* ---- the shader piece paint.js injects (see the paint.js patch). Row layout, 26 texels: 8 wounds x 3, then 2 totals.
   wound texel 0: bind-space point xyz, w = severity(.05..1)+2*kind (0 cut,1 stab,2 crush,3 arrow)
   wound texel 1: blade direction xyz (bind space, unit), w = time of the wound
   wound texel 2: drip direction xyz (unit), w = drip length (m)
   totals 24: x weapon blood, y shield blood, z hands, w legs     totals 25: x gore, y bleed, z,w spare */
api.FS=`uniform highp sampler2D uWd;uniform int uBone;
vec3 Bld(vec3 c,int M,vec3 o,float seed){if(uMode!=0)return c;int r=int(vA.x+.5);vec4 tA=texelFetch(uWd,ivec2(24,r),0),tB=texelFetch(uWd,ivec2(25,r),0);
 bool steel=(M==7||M==8||M==9),skin=(M==1||M==30);
 if(uBone==14){if(tA.x>.01&&steel){float n=ns(o*vec3(60.,7.,60.)+seed*5.)*.7+ns(o*vec3(160.,18.,160.))*.3,cov=min(tA.x,.85)*1.2-.12+(clamp(o.y,0.,1.4)-.6)*.8;c=mix(c,vec3(.30,.035,.04),step(n,cov)*.9);c=mix(c,vec3(.62,.06,.05),step(n+.12,cov)*step(.8,ns(o*vec3(90.,9.,90.)))*.9);}return c;}
 if(uBone==13){if(tA.y>.01){float n=ns(o*vec3(24.)+seed*3.);c=mix(c,vec3(.42,.05,.05),step(1.-tA.y*.5,n)*.92);c=mix(c,vec3(.70,.07,.05),step(1.-tA.y*.16,ns(o*vec3(52.)+seed))*.9);}return c;}
 if(uBone>=0)return c;
 float nz=ns(o*26.+seed*7.);
 for(int i=0;i<8;i++){vec4 a=texelFetch(uWd,ivec2(i*3,r),0);if(a.w<=0.)break;vec4 b=texelFetch(uWd,ivec2(i*3+1,r),0),dv=texelFetch(uWd,ivec2(i*3+2,r),0);
  int k=int(a.w*.5);float s=a.w-2.*float(k),age=max(uT-b.w,0.);vec3 d=o-a.xyz;float al=dot(d,b.xyz);vec3 pe=d-al*b.xyz;
  float st=k==0?1.9:(k==2?1.4:1.),dd=length(vec2(al/st,length(pe)));
  float rad=(.072+.125*s)*(k==1?.72:(k==3?.55:1.))*(.80+.55*ns(o*31.+float(i)*3.7+seed))*(.55+.45*smoothstep(0.,.7,age));
  float fr=1.-smoothstep(2.,20.,age);vec3 oc=mix(vec3(.42,.05,.05),vec3(.80,.06,.045),fr),ic=oc*vec3(.58,.60,.62);if(k==2){oc=mix(oc,vec3(.40,.10,.16),.55);ic=oc*.70;}
  float blob=1.-smoothstep(rad*.93,rad,dd),core=1.-smoothstep(rad*.50,rad*.58,dd),inn=1.-smoothstep(rad*.76,rad*.84,dd);if(!skin&&!steel){oc=mix(oc,vec3(.14,.012,.02),.78)*(.9+.3*step(.78,ns(o*55.+float(i))));}ic=oc*vec3(.62,.62,.62);
  vec3 sd=normalize(cross(dv.xyz,vec3(0.,1.,.0001))),dn=dv.xyz;float a2=dot(d,dn),u=dot(d,sd),dep=abs(dot(d,cross(sd,dn))),L=dv.w*(.22+.78*smoothstep(0.,9.,age));
  float ln=floor(u/.028),lf=fract(u/.028),hh=h1(ln*3.1+float(i)*7.7+seed*13.),lenL=L*(.35+.65*hh);
  float drip=step(.30,hh)*step(.18,lf)*step(lf,.82)*step(0.,a2)*step(a2,lenL-.012*(1.-lf))*step(abs(u),rad*1.25+.02)*step(dep,.07)*step(.05,s);
  float m=max(blob,drip*.95);float al2=steel?.0:(skin?.92:1.);
  if(steel){float bead=step(.60,nz)*step(dd,rad*1.4);c=mix(c,oc,bead*.8);}
  else{c=mix(c,oc*.50,max(blob-inn,0.)*al2);c=mix(c,oc,max(inn,drip*.95)*al2);c=mix(c,ic,core*al2*.85);c=mix(c,vec3(.95,.55,.45),step(.84,ns(o*70.+float(i)))*blob*fr*.45*step(dd,rad*.8));}}
 float g=min(tB.x,.6);/*lead: capped, and smears rather than dots*/if(g>.01){float n1=ns(o*vec3(18.,18.,7.)+seed*9.),n2=ns(o*vec3(64.,64.,16.)+seed*3.),sp=max(step(1.-g*.42,n1)*.85,step(1.-g*.14,n2)*.8);sp*=steel?.45:1.;c=mix(c,vec3(.50,.055,.05)*(.8+.4*n2),clamp(sp,0.,1.)*.88);}
 if(tA.z>.01&&abs(o.x)>.40&&o.z>.80){float n=ns(o*vec3(42.)+seed*4.);c=mix(c,vec3(.52,.055,.05),step(1.-tA.z*.85,n)*.9);}
 if(tA.w>.01&&o.z<.58){float n=ns(o*vec3(36.)+seed*6.);c=mix(c,vec3(.36,.05,.05),step(1.-tA.w*.75,n)*.9);}
 return c;}`;
/* ---- particles ---- */
const CAP=240,P=[],SP=[],LAND=[],POOL=[];
/* kind: 0 droplet, 1 streak, 2 mist, 3 big drop. col: 0 bright, 1 dark */
let ring=0;function add(k,x,y,z,vx,vy,vz,r,l,col=0){const o={k,x,y,z,vx,vy,vz,r,l,t:0,col};if(P.length>=CAP){if(k===2)return;P[ring++%CAP]=o;return}P.push(o)}
const wpos=(m,j,lp)=>B.world(m,j,lp[0],lp[1],lp[2]);
const stamp=(shape,x,y,a,b,ang,r)=>{if(typeof Marks!=='undefined'&&Marks.stamp)Marks.stamp(shape,x,y,a,b,ang,r,0,0,0)};
function land(p){const sp=Math.hypot(p.vx,p.vy),ang=Math.atan2(p.vy,p.vx);
  if(p.k===2)return;const big=p.k===3?1.5:p.k===1?.9:1,a=(.035+.03*p.r*20)*big;
  if(sp>1.6)stamp(0,p.x,p.y,a*(1+Math.min(.9,sp*.14)),a*.72,ang,.8);else stamp(0,p.x,p.y,a,a*rr(.8,1.1),rnd()*6.28,.8);
  if(LAND.length<110)LAND.push({x:p.x,y:p.y,r:a*.5,ang,e:sp>1.6?1.7:1,t:0,l:rr(.7,1.1)});
  if(rnd()<.12)legs(p.x,p.y,.5,.05)}
function legs(x,y,rad,amt){const L=F.men,r2=rad*rad;for(let i=0;i<L.length;i++){const m=L[i],dx=m.x-x,dy=m.y-y;if(dx*dx+dy*dy<r2&&!m.dead){const b=bd(m);b.l=Math.min(1,b.l+amt)}}}
const mk=()=>({w:0,s:0,h:0,l:0,pool:null,ax:0,lx:null,ly:null,acc:0,sp:0,dn:0});
const bd=m=>m.bld||(m.bld=mk());
/* an arc of droplets along the blade's travel (dir radians) */
function fan(x,y,z,dir,n,spd,spread,kind){for(let i=0;i<n;i++){const a=dir+rr(-spread,spread),s=rr(.5,1)*spd,el=rr(.15,.9);add(rnd()<.18?3:0,x+rr(-.08,.08),y+rr(-.08,.08),z+rr(-.1,.1),Math.cos(a)*s,Math.sin(a)*s,rr(.6,2.6)*(.6+el)+s*.18,rr(.012,.034)*(kind==='stab'?.9:1),rr(.7,1.3),rnd()<.25?1:0)}}
function streaks(x,y,z,dir,n,spd){for(let i=0;i<n;i++){const a=dir+rr(-.35,.35),s=rr(.7,1)*spd;add(1,x,y,z+rr(-.05,.05),Math.cos(a)*s,Math.sin(a)*s,rr(.2,1.6),rr(.014,.026),rr(.25,.45),0)}}
function mist(x,y,z,dir,n){for(let i=0;i<n;i++){const a=dir+rr(-1,1),s=rr(1,3.4);add(2,x+rr(-.1,.1),y+rr(-.1,.1),z+rr(-.1,.1),Math.cos(a)*s,Math.sin(a)*s,rr(-.2,1.4),rr(.012,.026),rr(.22,.5),0)}}
/* ---- spurts: arterial, pulsing about 1.3 times a second ---- */
const CH={3:4,4:13,5:6,6:14,7:8,8:9,10:11,11:12};
function spurt(m,j,life,amp,wp,dirv){SP.push({m,j,wp:wp||null,t:0,life,amp,ph:rnd(),d:dirv||null,acc:0});if(SP.length>24)SP.shift()}
function spurtTick(dt){for(let i=SP.length;i--;){const s=SP[i],m=s.m;s.t+=dt;if(s.t>s.life||!m){SP.splice(i,1);continue}
  const u=1-s.t/s.life,pw=Math.pow(u,1.15)*s.amp;let o,d;
  if(s.wp){o=wpos(m,s.wp.j,s.wp.lp);d=s.d||[0,0,1]}
  else{o=B.world(m,s.j,0,0,0);const c=CH[s.j];if(c!=null){const q=B.world(m,c,0,0,0);d=[q[0]-o[0],q[1]-o[1],q[2]-o[2]];const l=Math.hypot(d[0],d[1],d[2])||1;d=[d[0]/l,d[1]/l,d[2]/l]}else d=[0,0,1]}
  const p=(s.t*1.3+s.ph)%1,pulse=p<.22?1-p/.22*.4:0;let n=(pulse>0?55*pw:5*pw*.5)*dt+s.acc;const k=Math.floor(n);s.acc=n-k;
  const vx=m.vx||0,vy=m.vy||0;
  for(let q=0;q<k;q++){const sp=(pulse>0?rr(2.0,4.2)*(.55+.6*pw):rr(.4,1.1)),a=Math.atan2(d[1],d[0])+rr(-.28,.28),h=Math.hypot(d[0],d[1]),el=d[2]+rr(-.1,.2);
    add(pulse>0&&rnd()<.3?3:0,o[0]+rr(-.03,.03),o[1]+rr(-.03,.03),Math.max(.06,o[2]),Math.cos(a)*h*sp+vx*.5,Math.sin(a)*h*sp+vy*.5,el*sp+(pulse>0?rr(.9,2.1):.4),rr(.016,.03),rr(.8,1.4),rnd()<.2?1:0)}}}
/* ---- hooks ---- */
let inSever=false;
function burstWound(m,w){if(gore()<1||!B)return;const P0=wpos(m,w.j,w.lp),a=w.a,dir=a?Math.atan2(m.y-a.y,m.x-a.x):rnd()*TAU,s=w.s,k=w.k;
  if(k==='cut'){const n=Math.round(3+4*s);fan(P0[0],P0[1],P0[2],dir,n,2.4+3.2*s,.5,'cut');streaks(P0[0],P0[1],P0[2],dir,1+Math.round(s),5+3*s);if(s>.6)for(let i=0;i<2;i++)add(3,P0[0],P0[1],P0[2],Math.cos(dir+rr(-.4,.4))*rr(1.5,3),Math.sin(dir+rr(-.4,.4))*rr(1.5,3),rr(.8,2),rr(.035,.05),rr(.7,1))
    if(a&&B){const L=((F.W&&F.W[a.w]&&F.W[a.w].L)||.8)*(a.k||1);for(let i=0;i<1+Math.round(2*s);i++){const u=rr(.1,.9)*L*.8,s2=rr(2,4.6);add(0,P0[0]-Math.cos(dir)*u,P0[1]-Math.sin(dir)*u,P0[2]+rr(-.15,.15),Math.cos(dir+rr(-.3,.3))*s2,Math.sin(dir+rr(-.3,.3))*s2,rr(.2,1.6),rr(.014,.026),rr(.5,.9))}}
    if(s>.55)mist(P0[0],P0[1],P0[2],dir,10)}
  else if(k==='stab'||k==='arrow'){const back=dir+Math.PI;fan(P0[0],P0[1],P0[2],back,Math.round(2+4*s),1.6+1.8*s,.7,'stab');spurt(m,w.j,1.2+2.4*s,.45+.5*s,w,[Math.cos(back)*.8,Math.sin(back)*.8,.25]);if(s>.5)mist(P0[0],P0[1],P0[2],back,6)}
  else{fan(P0[0],P0[1],P0[2],dir,Math.round(2+3*s),1.4+1.6*s,.9,'crush');if(w.j===2||s>.65)mist(P0[0],P0[1],P0[2],dir,8)}
  /* the one who struck is spattered, and the blade takes it */
  if(a){const A=bd(a),sev=k==='crush'?.4:1;A.w=Math.min(1,A.w+.08*s*sev+.02);A.h=Math.min(1,A.h+.10*s);a.gore=Math.min(1,(a.gore||0)+.06*s*sev);if(Math.hypot(a.x-m.x,a.y-m.y)<1.6&&rnd()<.5)A.s=Math.min(1,A.s+.08*s)}}
const oWd=H.wounded;H.wounded=(m,w)=>{if(oWd)oWd(m,w);if(!api.on||gore()<1||inSever)return;try{burstWound(m,w)}catch(e){api.err=e}};
const oSv=H.sever;H.sever=(m,j,dir,a,q,C)=>{if(oSv)oSv(m,j,dir,a,q,C);if(!api.on||gore()<2||!B)return;try{
  const o=B.world(m,j,0,0,0),d=typeof dir==='number'?dir:rnd()*TAU,head=j===2;
  fan(o[0],o[1],o[2],d,9,3.4,.8,'cut');streaks(o[0],o[1],o[2],d,2,6.5);mist(o[0],o[1],o[2],d,8);
  spurt(m,j,head?6:5,head?1:.9,null,null);if(CH[j]!=null||head)spurt(m,j,2.2,.6);
  const bl=bd(m);bl.dn=1;m.gore=Math.min(1,(m.gore||0)+.3);if(a){const A=bd(a);A.w=Math.min(1,A.w+.2);A.h=Math.min(1,A.h+.3);a.gore=Math.min(1,(a.gore||0)+.2)}
  /* blood around the cut on the body, painted by the shader */
  if(!(m.wnd&&m.wnd.some(w=>(w.j===j||w.stump===j)&&F.T-w.t<.05&&w.s>.8))&&F.addWound){inSever=true;try{F.addWound(m,j,[0,0,0],1,'cut',a,[Math.cos(d),Math.sin(d),0])}finally{inSever=false}}
  stamp(0,m.x+Math.cos(d)*.3,m.y+Math.sin(d)*.3,.2,.16,d,.8);pooling(m,1.35)}catch(e){api.err=e}};
/* ---- pools and trails ---- */
function pooling(m,boost){const b=bd(m);if(b.pool&&!boost)return;const g=Math.min(1,(m.gore||0)+.2*((m.wnd&&m.wnd.length)||0)+(m.lost?.35:0)),bt=F.mode==='battle'?.85:1;
  const R=(.42+.55*g)*Math.min(1.25,boost||1)*rr(.9,1.15)*bt;if(b.pool){b.pool.R=Math.max(b.pool.R,R);b.pool.l=Math.max(b.pool.l,b.pool.t+8);return}
  b.pool={R,r:.12,t:0,l:rr(10,18),nx:0,x:m.x,y:m.y};if(POOL.length>40)POOL.shift();POOL.push(b.pool)}
function poolTick(dt){for(let i=POOL.length;i--;){const p=POOL[i];p.t+=dt;if(p.t>p.l){POOL.splice(i,1);continue}const u=p.t/p.l;p.r=p.R*(1-(1-u)*(1-u));p.nx-=dt;
  if(p.nx<=0){p.nx=.38;const a=rnd()*TAU,d=p.r*rr(.05,.45),rd=Math.max(.1,p.r*rr(.4,.65)),A=rd/.6;stamp(1,p.x+Math.cos(a)*d,p.y+Math.sin(a)*d,A,A*rr(.8,1.1),rnd()*6.28,.46)}}}
/* ---- per step ---- */
const tipPrev=new WeakMap();let mAcc=0,mN=0;
function tick(dt,men,T){if(gore()<1||!api.on)return;const t0=api.prof?performance.now():0;
  /* particles */
  const dr=Math.exp(-dt*3.2);for(let i=P.length;i--;){const p=P[i];p.t+=dt;let dead=p.t>p.l;
    if(!dead){if(p.k===2){p.vx*=dr;p.vy*=dr;p.vz=p.vz*dr-1.6*dt}else p.vz-=9.8*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;if(p.z<.02){p.z=.02;dead=true}}
    if(dead){if(p.k!==2)land(p);const l=P.pop();if(i<P.length)P[i]=l}}
  for(let i=LAND.length;i--;){const l=LAND[i];l.t+=dt;if(l.t>l.l){const q=LAND.pop();if(i<LAND.length)LAND[i]=q}}
  const t1=api.prof?performance.now():0;spurtTick(dt);poolTick(dt);const t2=api.prof?performance.now():0;
  mAcc+=dt;if(++mN%4){if(api.prof){const t3=performance.now();api.cost+=t3-t0;api.steps++;api.seg[0]+=t1-t0;api.seg[1]+=t2-t1}return}const dtm=mAcc;mAcc=0;
  for(let i=0;i<men.length;i++){const m=men[i],b=m.bld,w=m.wnd;
    if(m.dead){if(b&&b.dn)continue;if(!b&&!w&&!(m.gore>0))continue}else if(!w&&!m.maim&&!(b&&(b.w>.3||b.pool)))continue;
    const B2=b||bd(m);
    if(m.dead||m.maim){if(!B2.pool&&((m.gore||0)>.05||(m.wnd&&m.wnd.length)||m.maim||m.lost))pooling(m,m.maim?1.1:1);if(m.dead&&!B2.dn){B2.dn=1;if(B2.pool)B2.pool.l=Math.max(B2.pool.l,B2.pool.t+rr(9,16))}}
    /* trail while crawling or dragging */
    if(!m.dead&&m.maim){if(B2.lx==null){B2.lx=m.x;B2.ly=m.y;B2.tl=0}else{const dx=m.x-B2.lx,dy=m.y-B2.ly,l=Math.hypot(dx,dy);
      if(l>.3){const sp=l/dtm;if(sp<.9&&B2.tl<4&&rnd()<.7){const f=1-B2.tl/4,g=Math.min(1,(m.gore||0)+.3);if(rnd()<.55)stamp(5,(m.x+B2.lx)/2,(m.y+B2.ly)/2,l*.3*rr(.5,1)+.05,(.04+.035*g)*f+.015,Math.atan2(dy,dx)+rr(-.25,.25),.6);else stamp(0,m.x+rr(-.05,.05),m.y+rr(-.05,.05),(.05+.05*g)*f+.02,(.04+.04*g)*f+.015,rnd()*6.28,.8);B2.tl+=l}B2.lx=m.x;B2.ly=m.y}}}
    /* drips from the wounds of the living (and a little after death) */
    if(m.wnd&&m.wnd.length&&(!m.dead||T-m.t0<4)&&B){let rate=Math.min(5,(m.bleed||0)*.7);for(let q=m.wnd.length;q--&&q>=m.wnd.length-3;){const w=m.wnd[q];const age=T-w.t;if(age<14&&w.s>.15)rate+=Math.max(0,.9*w.s*(1-age/14))}
      if(rate>0){B2.acc+=rate*dtm;while(B2.acc>=1){B2.acc-=1;const w=m.wnd[m.wnd.length-1-(rnd()*Math.min(3,m.wnd.length)|0)],o=wpos(m,w.j,w.lp);add(0,o[0],o[1],Math.max(.05,o[2]),(m.vx||0)*.4+rr(-.15,.15),(m.vy||0)*.4+rr(-.15,.15),rr(-.2,.4),rr(.016,.028),1.6,rnd()<.5?1:0)}}}
    /* a bloody blade flings drops when it swings */
    if(B2.w>.3&&!m.dead&&m.clip&&m.row>=0&&B){const L=((F.W&&F.W[m.w]&&F.W[m.w].L)||.8)*(m.k||1),tp=B.world(m,14,0,L*.9,0),pv=tipPrev.get(m);tipPrev.set(m,tp);
      if(pv){const dx=tp[0]-pv[0],dy=tp[1]-pv[1],dz=tp[2]-pv[2],sp=Math.hypot(dx,dy,dz)/dtm;if(sp>5&&rnd()<.5*B2.w){const a=Math.atan2(dy,dx);add(0,tp[0],tp[1],tp[2],Math.cos(a)*sp*.3+rr(-.3,.3),Math.sin(a)*sp*.3+rr(-.3,.3),rr(-.2,1),rr(.014,.022),.8,1)}}}
    if(B2.w>0)B2.w*=1-dtm*.004;
    if(api.test&&m.bleed>0){m.bleed*=Math.exp(-dtm/5);if(m.bleed<.05)m.bleed=0}}
  if(api.prof){const t3=performance.now();api.cost+=t3-t0;api.steps++;api.seg[0]+=t1-t0;api.seg[1]+=t2-t1;api.seg[2]+=t3-t2}}
const oT=PLUG.tick;PLUG.tick=(dt,men,T)=>{const r=oT?oT(dt,men,T):undefined;try{tick(dt,men,T)}catch(e){api.err=e}return r};
const oK=PLUG.kill;PLUG.kill=(a,d)=>{if(oK)oK(a,d);try{if(gore()<1||!a)return;const A=bd(a);A.w=Math.min(1,A.w+.1);A.h=Math.min(1,A.h+.18);a.gore=Math.min(1,(a.gore||0)+.14);bd(d);if(Math.hypot(a.x-d.x,a.y-d.y)<1.8)A.l=Math.min(1,A.l+.1)}catch(e){}};
/* TEST-ONLY: until wounds.js exists nothing records wounds on a hit. Blood.test=true does it here, from the blow's contact point. */
const oW=PLUG.wound;PLUG.wound=(a,d,q,C,dir,dmg)=>{if(oW)oW(a,d,q,C,dir,dmg);if(!api.test||!C||!d||!B||!F.addWound||(q&&(q.kick||q.shield||q.body)))return;try{
  let bj=1,bd2=9;for(const j of[0,1,2,3,4,5,6,7,8,10,11]){const o=B.world(d,j,0,0,0),e=Math.hypot(o[0]-C[0],o[1]-C[1],(o[2]-(C[2]??1))*.6);if(e<bd2){bd2=e;bj=j}}
  const kd=(F.W[a.w]||{}).kind,k=kd==='spear'?'stab':kd==='mace'||kd==='club'||(F.W[a.w]||{}).crush?'crush':'cut',s=cl(.3+(dmg||1)*.18+(q&&q.heavy?.2:0),.2,1),dr=typeof dir==='number'?dir:0;
  F.addWound(d,bj,B.local(d,bj,C,false),s,k,a,[Math.cos(dr),Math.sin(dr),-.1]);d.bleed=Math.min(6,(d.bleed||0)+1.2*s*3)}catch(e){api.err=e}};
/* ---- drawing: particles and fresh splashes on the overlay (called at the end of FX.draw) ---- */
const INK='#2a0b09',BR='#cf2218',DK='#8a1611';
function draw(g,pr,k,V){if(gore()<1||!api.on||(!P.length&&!LAND.length))return;const kk=V&&V.ppm?V.ppm/V.dpr:k;if(kk<14)return;const t0=api.prof?performance.now():0;g.save();g.lineCap='round';g.lineJoin='round';
  for(let i=0;i<LAND.length;i++){const l=LAND[i],q=l.t/l.l,p=pr([l.x,l.y,.02]),r=Math.max(1.4,kk*l.r*(1-q*.3));g.globalAlpha=1-q*q;g.fillStyle=BR;g.strokeStyle=INK;g.lineWidth=Math.max(.8,kk*.006);g.beginPath();g.ellipse(p[0],p[1],r*l.e,r*.62,-Math.atan2(Math.sin(l.ang)*.5,Math.cos(l.ang))*.4,0,TAU);g.fill();g.stroke()}
  g.globalAlpha=1;
  for(let i=0;i<P.length;i++){const s=P[i],p=pr([s.x,s.y,s.z]);
    if(s.k===2){const q=s.t/s.l;g.globalAlpha=(1-q)*.8;g.fillStyle=BR;g.beginPath();g.arc(p[0],p[1],Math.max(.9,kk*s.r),0,TAU);g.fill();continue}
    const w=Math.max(1.8,kk*s.r*(s.k===3?2.2:2)),q=s.t/s.l,sp=Math.hypot(s.vx,s.vy,s.vz),stretch=s.t<.08&&sp>3.2?Math.min(2*w,(s.k===1?3:1)*w):0;g.globalAlpha=q>.8?(1-q)/.2:1;
    if(stretch>1){const b=pr([s.x-s.vx/sp*stretch/Math.max(kk,1),s.y-s.vy/sp*stretch/Math.max(kk,1),s.z-s.vz/sp*stretch/Math.max(kk,1)]);g.strokeStyle=INK;g.lineWidth=w+Math.max(1.2,kk*.006);g.beginPath();g.moveTo(p[0],p[1]);g.lineTo(b[0],b[1]);g.stroke();g.strokeStyle=s.col?DK:BR;g.lineWidth=w;g.stroke();continue}
    g.fillStyle=s.col?DK:BR;g.strokeStyle=INK;g.lineWidth=Math.max(1,kk*.005);g.beginPath();g.arc(p[0],p[1],w*.5,0,TAU);g.fill();g.stroke();
    if(w>3.6&&!s.col){g.fillStyle='#f06a50';g.beginPath();g.arc(p[0]-w*.15,p[1]-w*.15,w*.14,0,TAU);g.fill()}}
  g.restore();if(api.prof)api.ms=performance.now()-t0}
if(typeof FX!=='undefined'&&FX.draw){const oD=FX.draw;FX.draw=function(g,pr,k,V,mode){oD.call(this,g,pr,k,V,mode);try{draw(g,pr,k,V)}catch(e){api.err=e}}}
/* ---- wound rows for the man shader: called through Marks.draw, after the men's rows are known and before Paint.frame ---- */
let lastN=0;
const TAUK={cut:0,stab:1,crush:2,arrow:3};
function fillRows(){const R=api.rows;if(!R)return;if(lastN)R.fill(0,0,lastN*WW*4);lastN=0;if(gore()<1||!api.on)return;
  /* lead: one row per man, and the same wounds on every cut piece gore.js draws (Gore.extra: [row, man]) */
  const one=(m,r)=>{if(r==null||r<0||r>=Paint.MAXM)return;const b=m.bld,w=m.wnd;if(!b&&!w&&!(m.gore>0))return;
    const o=r*WW*4;if(r>=lastN)lastN=r+1;
    if(w)for(let q=0;q<w.length&&q<8;q++){const x=w[q],c=o+q*12,bp=x.bp,dr=x.dir||[0,0,-1],dl=Math.hypot(dr[0],dr[1],dr[2])||1,dp=dripDir(x);
      R[c]=bp[0];R[c+1]=bp[1];R[c+2]=bp[2];R[c+3]=Math.max(.05,x.s)+2*(TAUK[x.k]||0);R[c+4]=dr[0]/dl;R[c+5]=dr[1]/dl;R[c+6]=dr[2]/dl;R[c+7]=x.t;R[c+8]=dp[0];R[c+9]=dp[1];R[c+10]=dp[2];R[c+11]=.10+.28*x.s}
    const c=o+24*4;if(b){R[c]=b.w;R[c+1]=b.s;R[c+2]=b.h;R[c+3]=b.l}R[c+4]=m.gore||0;R[c+5]=Math.min(1,(m.bleed||0)/4)};
  const men=F.men;for(let i=0;i<men.length;i++)one(men[i],men[i].row);
  if(typeof Gore!=='undefined'&&Gore.extra)for(const x of Gore.extra)one(x[1],x[0])}
/* which way a drip runs from a wound, in bind space: toward the hand or foot on a limb, down elsewhere */
function dripDir(w){const j=w.j;if(j===3||j===4)return[-1,0,-.35];if(j===5||j===6)return[1,0,-.35];return[0,0,-1]}
if(typeof Marks!=='undefined'&&Marks.draw){const oM=Marks.draw;Marks.draw=function(n,near,vis){try{fillRows()}catch(e){api.err=e}return oM.call(this,n,near,vis)}}
const oRs=F.reset;F.reset=function(s){P.length=SP.length=LAND.length=POOL.length=0;lastN=lastN;return oRs.call(this,s)};
Object.assign(api,{P,SP,POOL,spurt,fan,burstWound,fillRows});
return api})();
self.Blood=Blood;
