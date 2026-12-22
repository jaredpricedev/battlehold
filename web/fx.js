/* fx.js: impact on the overlay. Blade bursts, sparks, blood, dust, speed lines, brush trails, hit-stop and camera punch.
   No glow, no energy: hot metal, ink, dust. Defines self.FX={draw,stroke}; wraps PLUG.clash / wound / kill / tick. */
(()=>{
const F=Fight,PLUG=F.PLUG,mq=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion:reduce)'):{matches:false},calm=()=>mq.matches;
const CAP=400,PI=Math.PI,TAU=PI*2,cl=(v,a,b)=>v<a?a:v>b?b:v;
let sd=0x9e3779b9;const rnd=()=>{sd^=sd<<13;sd^=sd>>>17;sd^=sd<<5;return((sd>>>0)%100000)/100000},rr=(a,b)=>a+(b-a)*rnd();   /* own random stream: never touches the fight's */
const ISM=m=>typeof Ranks!=="undefined"&&Ranks.master?Ranks.master(m):m.st===2||!!m.awake;
const T_=()=>self.__t,zoom=()=>{const t=T_();return t&&t.cam?t.cam.z:100};
const Sp=[],Dr=[],Du=[],Ln=[],Gr=[],Bs=[],Ev=[];   /* sparks, drops, dust, speed lines, ground rings, bursts, delayed events */
const total=()=>Sp.length+Dr.length+Du.length+Ln.length+Gr.length;
const INK='rgba(34,21,15,',INKS='#22150f';
let zf=1,lastTick=0;
const zfact=()=>{const k=zoom(),b=F.mode==='battle';let f=cl(k/100,.3,1.25);if(b&&k<45)f*=.5;if(calm())f*=.4;return f};

/* ---------- who counts as "involved" for camera and hold ---------- */
function involved(a,d){const t=T_(),S=t&&t.S,me=S&&S.me,hero=S&&S.hero,m=F.mode;
  if(me&&!me.dead&&(a===me||d===me))return 1;if(hero&&(a===hero||d===hero))return 1;
  if(m==='duel')return 1;if(m==='band'||m==='alone'||m==='shoot')return .55;return 0}
function feel(p,inv,a,d,dir){   /* hit-stop, kick, punch: nothing for a light touch, then growing with the force */
  const m=F.mode,k=zoom();if(m==='battle'&&!inv&&k<70)return;
  const w=inv>=1?1:inv>0?.6:.3,hs=cl((p-.55)*.075,0,.1)*(inv>=1?1.1:.8);if(hs>.012&&(inv>=.5||m!=='battle'))F.hold=Math.max(F.hold,hs);
  if(calm()||inv<=0&&k<80)return;
  if(self.Feel)Feel.kick(dir,(p-.35)*.75*w);
  const t=T_(),c=t&&t.cam;if(c&&p>.8)c.punch=Math.min(.05,c.punch+(p-.6)*.022*w)}

/* ---------- spawners ---------- */
function spark(x,y,z,dir,p,n,wide){for(let i=0;i<n&&total()<CAP;i++){const a=wide?rr(0,TAU):dir+rr(-.4,.4)+(rnd()<.15?PI:0),s=rr(1.6,3.6+3*p),l=rr(.16,.34+.14*p);
  Sp.push({x,y,z,vx:Math.cos(a)*s,vy:Math.sin(a)*s,vz:rr(.6,2.4+2*p),t:0,l,b:0,w:rnd()})}}
function drop(x,y,z,dir,n,sp){for(let i=0;i<n&&total()<CAP;i++){const a=dir+rr(-.9,.9),s=rr(1.2,3.4+sp);Dr.push({x,y,z,vx:Math.cos(a)*s,vy:Math.sin(a)*s,vz:rr(1.4,3.6+sp*.5),t:0,l:rr(.5,.8),r:rr(.7,1.3),sq:0})}}
function puff(x,y,n,sz,sp,z=.05){for(let i=0;i<n&&total()<CAP;i++){const a=rnd()*TAU,s=rr(.2,1)*sp;Du.push({x:x+Math.cos(a)*.1,y:y+Math.sin(a)*.1,z,vx:Math.cos(a)*s,vy:Math.sin(a)*s,vz:rr(.1,.55),t:0,l:rr(.35,.7),r:sz*rr(.6,1.2)})}}
function ring(x,y,r0,r1,l,w){if(total()<CAP+20)Gr.push({x,y,r0,r1,t:0,l,w:w||1})}
function lines(x,y,z,dx,dy,n,len,h){for(let i=0;i<n&&total()<CAP;i++){const o=rr(-.45,.45),px=-dy*o,py=dx*o,L=len*rr(.6,1.2),z0=z+rr(-h,h);Ln.push({x:x+px,y:y+py,z:z0,ex:dx*L,ey:dy*L,t:0,l:rr(.14,.24),w:rr(.6,1.4)})}}
function burst(o){if(Bs.length>=28)return;o.t=0;o.a=o.a??rnd()*TAU;o.sp=[];const n=o.n||11;for(let i=0;i<n*2;i++)o.sp.push(i&1?rr(.3,.5):rr(.85,1.25));o.ln=[];if(o.rays)for(let i=0;i<o.rays;i++)o.ln.push([rnd()*TAU,rr(1.15,1.5),rr(1.6,2.3)]);Bs.push(o)}

/* ---------- hooks ---------- */
const inked=()=>!(self.FX2&&FX2.on),NOC={steel:1,wood:0,ax:0,ay:0,az:0,v:0};   /* the modern look is drawn by fx2.js: spawn nothing here that it would throw away */
const POW={shield:.7,parry:.65,off:.55,hit:.8};
function seen(a,d){return !(a.row<0&&d.row<0)}
const oc=PLUG.clash;PLUG.clash=(a,d,q,how,C,dir,push)=>{if(oc)oc(a,d,q,how,C,dir,push);try{if(!C||how==='hit'||!seen(a,d))return;
  const m2=(ISM(a)?1:0)+(ISM(d)?1:0),hv=q&&q.heavy?1:0,p=cl((POW[how]||.6)*(1+.4*hv)*(1+.18*m2)*cl((push||1)*.8+.2,.8,1.7),.3,1.9),inv=involved(a,d),f=zfact(),k=zoom(),x=C[0],y=C[1],z=C[2]??1.1;
  if(F.mode==='battle'&&k<14)return;if(!inked()){if(!(q&&q.tap))feel(p,inv,a,d,dir);return}
  const ct=self.Feel?Feel.contact(a,d,q,how,C,dir):NOC,st=ct.steel;
  if(q&&q.tap){const f2=cl(f,.3,1);if(st>.3){burst({k:'clash',x,y,z,R:.05,l:.07,n:7,rays:2});spark(x,y,z,dir,.2,Math.round(2*f2)+1,0)}return}
  if(how==='shield'){
    ring(x,y,.15,.5+.35*p,.28,1);puff(x,y,Math.round((3+4*p)*f),.22,1.2,.15);
    burst({k:'thump',x,y,z,R:.07+.05*p,l:.12,n:9,rays:0});
    if(hv){ring(x,y,.2,1.2+.4*p,.4,1.4);puff(d.x,d.y,Math.round(5*f),.3,1.6)}}
  else{
    const R=.05+.045*p;if(st>.3)burst({k:'clash',x,y,z,R,l:.07+.02*p,n:9,rays:Math.round(2+2*p)});else burst({k:'thump',x,y,z,R:R*.8,l:.09,n:7,rays:0});
    if(st>.12)spark(x,y,z,Math.atan2(ct.ay,ct.ax),p,Math.round((3+6*p)*st*f),0);
    if(hv&&z<.5||F.mode!=='battle'&&p>1.2)puff(x,y,Math.round(3*f),.18,1)}
  if(hv&&(z<.45||q.h==='legs')){ring(x,y,.2,1.5,.38,1.6);puff(x,y,Math.round(6*f),.3,2)}
  feel(p,inv,a,d,dir)}catch(e){F.fxErr=e}};

const ow=PLUG.wound;PLUG.wound=(a,d,q,C,dir,dmg)=>{if(ow)ow(a,d,q,C,dir,dmg);try{if(!C||!seen(a,d))return;
  const hv=q&&q.heavy?1:0,body=q&&(q.kick||q.shield||q.body),f=zfact(),inv=involved(a,d),x=C[0],y=C[1],z=C[2]??1.1,
  p=cl(.5+Math.min(.55,(dmg||1)*.12)+hv*.4+(ISM(a)?.15:0),.35,1.6);
  if(!inked()){feel(p,inv,a,d,dir);return}
  burst({k:body?'thud':'hit',x,y,z,R:.05+.05*p,l:.1,n:9,rays:body?3:4,dir});
  if(!body){drop(x,y,z,dir,Math.round((4+5*p)*f),p*1.6);burst({k:'splash',x,y,z,R:.14+.1*p,l:.18,dir,rays:4})}
  puff(d.x,d.y,Math.round((2+2*p)*f),.2,.9);
  if(hv&&(q.h==='legs'||z<.45)){ring(x,y,.25,1.7,.4,1.6);puff(x,y,Math.round(6*f),.3,2.2)}
  if(F.mode!=='battle'||inv)lines(x,y,z,Math.cos(dir),Math.sin(dir),Math.round(5*f),.9+.5*p,.25);
  feel(p,inv,a,d,dir)}catch(e){F.fxErr=e}};

const ok=PLUG.kill;PLUG.kill=(a,d)=>{if(ok)ok(a,d);try{if(!seen(a,d))return;const inv=involved(a,d),f=zfact();
  if(inked()){puff(d.x,d.y,Math.round(5*f),.28,1.4);Ev.push({at:F.T+.5,k:'thud',x:d.x,y:d.y,h:d.h,hv:!!(a.awake||ISM(a))})}feel(1.1+(ISM(a)?.2:0),inv,a,d,a&&a!==d?Math.atan2(d.y-a.y,d.x-a.x):null)}catch(e){}};

/* movement: speed lines, feet dust, landings */
const ot=PLUG.tick;PLUG.tick=(dt,men,T)=>{if(ot)ot(dt,men,T);try{update(dt,men,T)}catch(e){}};
function update(dt,men,T){
  if(!inked())return;
  /* the engine's own round burst at a contact already drawn above: keep a few */
  if(self.Feel)for(let i=F.fx.length;i--;){const f=F.fx[i];if(f.t===0&&f.k==='spark'&&Feel.near(f.p)&&rnd()<.8)F.fx.splice(i,1)}
  for(let i=Sp.length;i--;){const s=Sp[i];s.t+=dt;if(s.t>s.l){Sp.splice(i,1);continue}s.vz-=9.5*dt;s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;
    if(s.z<.02){if(!s.b){s.b=1;s.z=.02;s.vz*=-.32;s.vx*=.6;s.vy*=.6}else{s.z=.02;s.vz=0;s.vx*=.8;s.vy*=.8}}}
  for(let i=Dr.length;i--;){const s=Dr[i];s.t+=dt;if(s.t>s.l){Dr.splice(i,1);continue}if(s.sq)continue;s.vz-=9.8*dt;s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;if(s.z<.02){s.z=.02;s.sq=1;s.t=0;s.l=.7;s.vx=s.vy=0}}
  for(let i=Du.length;i--;){const s=Du[i];s.t+=dt;if(s.t>s.l){Du.splice(i,1);continue}const dr=Math.exp(-dt*3);s.vx*=dr;s.vy*=dr;s.vz*=dr;s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt}
  for(let i=Ln.length;i--;){const s=Ln[i];s.t+=dt;if(s.t>s.l)Ln.splice(i,1)}
  for(let i=Gr.length;i--;){const s=Gr[i];s.t+=dt;if(s.t>s.l)Gr.splice(i,1)}
  for(let i=Bs.length;i--;){const s=Bs[i];s.t+=dt;if(s.t>s.l)Bs.splice(i,1)}
  for(let i=Ev.length;i--;){const e=Ev[i];if(T>=e.at){Ev.splice(i,1);const f=zfact();ring(e.x,e.y,.2,e.hv?1.4:.9,.34,e.hv?1.3:.9);puff(e.x,e.y,Math.round((e.hv?7:5)*f),.28,1.5)}}
  const k=zoom();if(F.mode==='battle'&&k<40)return;if(calm()&&k<60)return;const f=zfact();
  for(let i=0;i<men.length;i++){const m=men[i];if(m.row<0||m.dead||m.see)continue;let w=m.myFX;if(!w)w=m.myFX={px:m.x,py:m.y,air:0,ln:0,fd:0,u0:1,u1:1,v:0};
    const dx=m.x-w.px,dy=m.y-w.py;w.px=m.x;w.py=m.y;const sp=dt>1e-5?Math.hypot(dx,dy)/dt:0,spd=w.v+(Math.min(sp,14)-w.v)*Math.min(1,dt*14);w.v=spd;
    const air=m.air||0,fall=(w.air-air)/Math.max(dt,1e-4);
    if(w.air>.12&&air<.05&&fall>0){const s=cl(w.air*2,.4,1.2);puff(m.x,m.y,Math.round(7*f*s),.26,2*s);ring(m.x,m.y,.15,.7+.5*s,.3,.8*s)}
    w.air=air;
    const dash=spd>3.6||(spd>2.6&&air>.1),a=Math.atan2(dy,dx);
    if(dash&&sp>2){w.ln-=dt;if(w.ln<=0){w.ln=.045;lines(m.x-Math.cos(a)*.3,m.y-Math.sin(a)*.3,.95*(m.k||1)+air,-Math.cos(a),-Math.sin(a),Math.round(2*f)+1,1.3+spd*.12,.65);
      if(air<.05&&spd>3.8&&rnd()<.6)puff(m.x,m.y,1,.2,.7)}}
    const fe=m.feet;if(fe&&fe.length&&spd>2.1){for(let j=0;j<fe.length&&j<2;j++){const ft=fe[j],u=ft.u,pl=j?w.u1:w.u0;if(pl<1&&u>=1&&air<.05)puff(ft.x,ft.y,Math.round(2*f)+1,.16,.9);if(j)w.u1=u;else w.u0=u}}else{w.u0=w.u1=1}}}

/* ---------- drawing ---------- */
const SKIN=['#fffbe8','#ffe27a','#f5a030','#b8431c'];
function star(g,cx,cy,r,a,sp,k){const n=sp.length;g.beginPath();for(let i=0;i<n;i++){const t=a+i/n*TAU,rr_=r*sp[i];g.lineTo(cx+Math.cos(t)*rr_,cy+Math.sin(t)*rr_*k)}g.closePath()}
function drawBurst(g,pr,kk,b){const q=b.t/b.l,c=pr([b.x,b.y,b.z]),s=q<.15?.55+q/.15*.55:1.1-.32*(q-.15)/.85,r=b.R*kk*s,al=q>.78?(1-q)/.22:1,lw=Math.max(1.6,kk*.011);if(r<2)return;g.globalAlpha=al;g.lineJoin='miter';g.miterLimit=3;
  if(b.k==='clash'){
    const rl=b.ln;g.fillStyle=INK+'.88)';for(let i=0;i<rl.length;i++){const l=rl[i],a=l[0]+b.a,r0=r*(l[1]+.25*q),r1=r*(l[2]+.9*q),w=.05+.02*(i&1);g.beginPath();g.moveTo(c[0]+Math.cos(a)*r1,c[1]+Math.sin(a)*r1*.8);g.lineTo(c[0]+Math.cos(a-w)*r0,c[1]+Math.sin(a-w)*r0*.8);g.lineTo(c[0]+Math.cos(a+w)*r0,c[1]+Math.sin(a+w)*r0*.8);g.closePath();g.fill()}
    if(b.sl){const L=r*(b.big?2.3:1.7),a=b.ang+.4*(1-s);for(let j=0;j<2;j++){const aa=a+j*1.25,l=j?L*.55:L,w=r*(j?.1:.14);g.beginPath();g.moveTo(c[0]-Math.cos(aa)*l,c[1]-Math.sin(aa)*l*.8);g.lineTo(c[0]-Math.sin(aa)*w,c[1]+Math.cos(aa)*w*.8);g.lineTo(c[0]+Math.cos(aa)*l,c[1]+Math.sin(aa)*l*.8);g.lineTo(c[0]+Math.sin(aa)*w,c[1]-Math.cos(aa)*w*.8);g.closePath();g.fillStyle='#fffdf2';g.strokeStyle=INKS;g.lineWidth=lw*.8;g.fill();g.stroke()}}
    star(g,c[0],c[1],r,b.a,b.sp,.8);g.fillStyle='#e6741d';g.strokeStyle=INKS;g.lineWidth=lw*1.3;g.fill();g.stroke();
    star(g,c[0],c[1],r*.66,b.a+.2,b.sp,.8);g.fillStyle='#f9d34a';g.lineWidth=lw*.5;g.fill();g.strokeStyle='rgba(34,21,15,.5)';g.stroke();
    star(g,c[0],c[1],r*.36,b.a-.3,b.sp,.8);g.fillStyle='#fffdf0';g.fill()}
  else if(b.k==='ringb'){g.strokeStyle=INK+(.7*(1-q))+')';g.lineWidth=lw*2*(1-q)+1;g.beginPath();g.ellipse(c[0],c[1],r*(1+1.5*q),r*(1+1.5*q)*.8,0,0,TAU);g.stroke();g.strokeStyle='rgba(255,250,232,'+.9*(1-q)+')';g.lineWidth=Math.max(1,lw*.8*(1-q));g.stroke()}
  else if(b.k==='thump'){g.strokeStyle=INK+'.8)';g.lineWidth=lw*2.2*(1-q*.6)+1;g.fillStyle='rgba(230,205,150,'+.55*(1-q)+')';g.beginPath();g.ellipse(c[0],c[1],r*(1+q),r*(1+q)*.8,0,0,TAU);g.fill();g.stroke();star(g,c[0],c[1],r*.7,b.a,b.sp,.8);g.fillStyle='#fff6dc';g.lineWidth=lw*.8;g.fill();g.stroke()}
  else if(b.k==='hit'||b.k==='thud'){
    const rl=b.ln;g.fillStyle=INK+'.8)';for(let i=0;i<rl.length;i++){const l=rl[i],a=l[0]+b.a,r0=r*(l[1]+.2*q),r1=r*(l[2]*.8+.6*q),w=.06;g.beginPath();g.moveTo(c[0]+Math.cos(a)*r1,c[1]+Math.sin(a)*r1*.8);g.lineTo(c[0]+Math.cos(a-w)*r0,c[1]+Math.sin(a-w)*r0*.8);g.lineTo(c[0]+Math.cos(a+w)*r0,c[1]+Math.sin(a+w)*r0*.8);g.closePath();g.fill()}
    star(g,c[0],c[1],r,b.a,b.sp,.8);g.fillStyle=b.k==='hit'?'#f1e3c8':'#e2cfa6';g.strokeStyle=INKS;g.lineWidth=lw*1.2;g.fill();g.stroke();star(g,c[0],c[1],r*.5,b.a+.3,b.sp,.8);g.fillStyle='#fffdf2';g.fill()}
  else if(b.k==='splash'){const p1=pr([b.x+Math.cos(b.dir),b.y+Math.sin(b.dir),b.z]),da=Math.atan2(p1[1]-c[1],p1[0]-c[0]),rl=b.ln;g.fillStyle='#7c1f17';g.strokeStyle=INKS;g.lineWidth=Math.max(1,lw*.6);
    for(let i=0;i<rl.length;i++){const a=da+(rl[i][0]%1.6-.8)*.9,len=r*(.5+.9*(rl[i][1]-1.15)*2)*(.5+.5*q),w=r*.1;g.beginPath();g.moveTo(c[0],c[1]);g.quadraticCurveTo(c[0]+Math.cos(a-.25)*len*.55,c[1]+Math.sin(a-.25)*len*.5,c[0]+Math.cos(a)*len,c[1]+Math.sin(a)*len*.8);g.quadraticCurveTo(c[0]+Math.cos(a+.25)*len*.55,c[1]+Math.sin(a+.25)*len*.5+w,c[0],c[1]+w);g.closePath();g.fill();g.stroke()}}
  g.globalAlpha=1}
function drawGround(g,pr,kk,s){const q=s.t/s.l,r=s.r0+(s.r1-s.r0)*(1-(1-q)*(1-q)),n=22,pts=[];for(let i=0;i<n;i++){const a=i/n*TAU;pts.push(pr([s.x+Math.cos(a)*r,s.y+Math.sin(a)*r,.03]))}
  g.beginPath();g.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<n;i++)g.lineTo(pts[i][0],pts[i][1]);g.closePath();g.fillStyle='rgba(215,194,150,'+.2*(1-q)+')';g.fill();
  g.strokeStyle=INK+.55*(1-q)*Math.min(1,s.w)+')';g.lineWidth=Math.max(1,kk*.02*s.w*(1-q));g.stroke();g.strokeStyle='rgba(246,232,196,'+.7*(1-q)+')';g.lineWidth=Math.max(.8,kk*.008*s.w*(1-q));g.stroke()}
function drawDust(g,pr,kk,s){const q=s.t/s.l,p=pr([s.x,s.y,s.z]),r=kk*s.r*(.6+1.1*q);if(r<1)return;const a=(1-q)*(1-q)*.62;g.fillStyle='rgba(212,190,148,'+a*.8+')';g.beginPath();g.arc(p[0],p[1],r,0,TAU);g.fill();
  if(r>4){g.strokeStyle='rgba(84,60,40,'+a*.55+')';g.lineWidth=Math.max(1,kk*.007);g.beginPath();g.arc(p[0],p[1],r,.3,2.6);g.stroke()}}
function drawLines(g,pr,kk,s){const q=s.t/s.l,a=pr([s.x,s.y,s.z]),b=pr([s.x+s.ex,s.y+s.ey,s.z]),al=(1-q)*(q<.1?q*10:1)*.8,dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy);if(L<3)return;const w=Math.max(1.2,kk*.016*s.w)*.5,nx=-dy/L*w,ny=dx/L*w,t0=Math.min(1,q*1.4);
  /* a tapered wedge, fat at the man, a point behind. It shortens from the tail as it ages */
  const tx=a[0]+dx*(1-t0*.5),ty=a[1]+dy*(1-t0*.5);g.fillStyle=INK+al*.85+')';g.beginPath();g.moveTo(a[0]+nx,a[1]+ny);g.lineTo(tx,ty);g.lineTo(a[0]-nx,a[1]-ny);g.closePath();g.fill()}
function drawSparks(g,pr,kk){if(!Sp.length)return;g.lineCap='round';const near=kk>70;
  for(let i=0;i<Sp.length;i++){const s=Sp[i],q=s.t/s.l,tl=.04+.035*s.w,p=pr([s.x,s.y,s.z]),b=pr([s.x-s.vx*tl,s.y-s.vy*tl,s.z-s.vz*tl]),col=SKIN[q<.22?0:q<.5?1:q<.8?2:3],al=q>.85?(1-q)/.15:1,w=Math.max(1.2,kk*.011*(1-q*.4));
    g.globalAlpha=al;if(near){g.strokeStyle='rgba(34,21,15,.8)';g.lineWidth=w+kk*.006+1;g.beginPath();g.moveTo(p[0],p[1]);g.lineTo(b[0],b[1]);g.stroke()}
    g.strokeStyle=col;g.lineWidth=w;g.beginPath();g.moveTo(p[0],p[1]);g.lineTo(b[0],b[1]);g.stroke()}g.globalAlpha=1}
function drawDrops(g,pr,kk){for(let i=0;i<Dr.length;i++){const s=Dr[i],q=s.t/s.l,p=pr([s.x,s.y,s.z]);
  if(s.sq){const r=kk*.035*s.r,al=1-q*q;g.globalAlpha=al;g.fillStyle='#6e1a14';g.beginPath();g.ellipse(p[0],p[1],r*1.4,r*.7,0,0,TAU);g.fill();g.globalAlpha=1;continue}
  const b=pr([s.x-s.vx*.03,s.y-s.vy*.03,s.z-s.vz*.03]),r=Math.max(1.2,kk*.017*s.r);g.lineCap='round';g.strokeStyle=INKS;g.lineWidth=r*2+1.6;g.beginPath();g.moveTo(p[0],p[1]);g.lineTo(b[0],b[1]);g.stroke();g.strokeStyle='#9c2a1e';g.lineWidth=r*1.6;g.stroke()}}

/* ---------- weapon trails ---------- */
/* A smear is the air the outer blade has just swept: it starts at the blade as it is now, follows the recorded path (the blade turned
   about the hand between samples, not a chain of straight bits), narrows to nothing behind, and only shows while the tip is really fast. */
function ingest(m,t){let w=m.myFX;if(!w)w=m.myFX={px:m.x,py:m.y,air:0,ln:0,fd:0,u0:1,u1:1,v:0};const tr=w.tr||(w.tr=[]);let i=t.length;while(i>0&&t[i-1][2]>(w.lt??-1))i--;
  for(;i<t.length;i++){const q=t[i],l=tr[tr.length-1],dt=l?q[2]-l.T:0,sp=l&&dt>1e-5&&dt<.1?Math.hypot(q[1][0]-l.b[0],q[1][1]-l.b[1],q[1][2]-l.b[2])/dt:l?l.v:0;
    tr.push({a:q[0],b:q[1],T:q[2],kd:q[3],long:q[4]>.3,v:l?l.v*.4+sp*.6:sp})}
  if(t.length)w.lt=t[t.length-1][2];const life=tr.length&&tr[tr.length-1].long?.26:.15;while(tr.length&&F.T-tr[0].T>life)tr.shift();while(tr.length>40)tr.shift();return tr}
const SM=160,sx0=new Float32Array(SM),sy0=new Float32Array(SM),sx1=new Float32Array(SM),sy1=new Float32Array(SM),sv=new Float32Array(SM),sh=new Float32Array(SM),D0=[0,0,0],D1=[0,0,0],H0=[0,0,0],H1=[0,0,0],PT=[0,0,0],PB=[0,0,0];
/* a sample holds the blade at 45% and at the tip: from those the hand and the direction. Returns the length */
function hp3(q,D,H){const x=q.b[0]-q.a[0],y=q.b[1]-q.a[1],z=q.b[2]-q.a[2],l=Math.hypot(x,y,z)||1;D[0]=x/l;D[1]=y/l;D[2]=z/l;const L=l/.55;for(let j=0;j<3;j++)H[j]=q.b[j]-D[j]*L;return L}
const WOOD={w_club:1,w_maul:.6,w_pole:.3,w_spear:.5};
function drawTrail(g,m,tr,kk,pr){const n=tr.length;if(n<3)return;const last=tr[n-1],hv=last.kd===1,ink=inked(),life=last.long?.22:hv?.13:.1,head=1-(F.T-last.T)/.06;if(head<=.03)return;
  let i0=n-1;while(i0>0&&F.T-tr[i0-1].T<life&&n-i0<30)i0--;if(n-i0<3)return;
  /* between two samples the hand moves straight and the blade turns: a fast cut covers a quarter turn in one step, and a straight line
     from tip to tip would cut across it */
  const foe=m.duel?(m.duel.a===m?m.duel.b:m.duel.a):null;let N=0;const c=n-i0;for(let i=0;i<c-1&&N<SM-12;i++){const p=tr[i0+i],q=tr[i0+i+1],L0=hp3(p,D0,H0),L1=hp3(q,D1,H1),dt=cl(D0[0]*D1[0]+D0[1]*D1[1]+D0[2]*D1[2],-1,1),th=Math.acos(dt),sn=Math.sin(th),K=Math.max(2,Math.min(10,Math.ceil(th/.12))),end=i===c-2?1:0;
    for(let s=0;s<K+end;s++){const u=s/K,f=sn<.02?1-u:Math.sin((1-u)*th)/sn,e=sn<.02?u:Math.sin(u*th)/sn,L=L0+(L1-L0)*u;for(let j=0;j<3;j++){PT[j]=H0[j]+(H1[j]-H0[j])*u+(D0[j]*f+D1[j]*e)*L*.45;PB[j]=PT[j]+(D0[j]*f+D1[j]*e)*L*.55}
      sh[N]=self.Feel&&(Feel.behind(m,PB[0],PB[1],PB[2])||foe&&Feel.behind(foe,PB[0],PB[1],PB[2]))?0:1;const v=pr(PT);sx0[N]=v[0];sy0[N]=v[1];const w=pr(PB);sx1[N]=w[0];sy1[N]=w[1];sv[N]=p.v+(q.v-p.v)*u;N++}}
  let vm=0;for(let i=0;i<N;i++)if(sv[i]>vm)vm=sv[i];const fast=cl((vm-3.4)/6.5,0,1);if(fast<=.02)return;
  /* the part of the path behind a body is not drawn: the ribbon thins to nothing as it passes behind him */
  for(let q=0;q<2;q++)for(let t=1;t<N;t++){const i=q?N-1-t:t,j=q?i+1:i-1;sh[i]=Math.min(sh[i],sh[j]+.34)}
  const wd=WOOD[m.w]||0,rgb=ink?'255,250,232':wd>.5?'214,196,164':'232,236,238',W=(hv?.75:.6)*(.6+.4*fast),al=(ink?.55:hv?.48:.42)*head*fast;
  /* three ribbons, each shorter than the last, so it thins out behind without a hard end */
  for(let r=0;r<3;r++){const s0=Math.floor((N-1)*(r===0?0:r===1?.35:.65)),M=N-1-s0;if(M<2)continue;g.beginPath();
    for(let i=0;i<=M;i++){const x=i/M,k=s0+i,e=W*Math.pow(x,.8)*(r===0?1:r===1?.8:.55)*sh[k],X=sx1[k]+(sx0[k]-sx1[k])*e,Y=sy1[k]+(sy0[k]-sy1[k])*e;i?g.lineTo(X,Y):g.moveTo(X,Y)}
    for(let i=M;i>=0;i--)g.lineTo(sx1[s0+i],sy1[s0+i]);g.closePath();g.fillStyle=`rgba(${rgb},${al*(r===0?.55:.6)})`;g.fill()}
  /* the edge: one thin line, fat at the blade and a hair at the tail; dark only in the ink look */
  const w=kk*(hv?.016:.009)*(.5+.5*fast);g.beginPath();for(let q=0;q<2;q++)for(let t=0;t<N;t++){const i=q?N-1-t:t,h=Math.max(0,i-1),j=Math.min(N-1,i+1),dx=sx1[j]-sx1[h],dy=sy1[j]-sy1[h],l=Math.hypot(dx,dy)||1,e=w*(i/(N-1))*sh[i]*(q?-1:1),X=sx1[i]-dy/l*e,Y=sy1[i]+dx/l*e;t||q?g.lineTo(X,Y):g.moveTo(X,Y)}
  g.closePath();g.fillStyle=ink?`rgba(34,21,15,${.75*head*fast})`:`rgba(250,250,244,${.5*head*fast})`;g.fill()}

const lingering=new Set;
function stroke(g,m,k,pr,V){const kk=V&&V.ppm?V.ppm/V.dpr:k,tr=ingest(m,m.trail);if(tr.length>=3)drawTrail(g,m,tr,kk,pr);if(m.trail.length===0)lingering.delete(m);else lingering.add(m)}

function draw(g,pr,k,V,mode){const t0=performance.now();const kk=V&&V.ppm?V.ppm/V.dpr:k;
  /* tails that outlive the engine's own trail */
  if(lingering.size){for(const m of lingering){const tr=m.myFX&&m.myFX.tr;if(tr&&tr.length&&tr[tr.length-1].T>F.T+.01)tr.length=0;/* a new fight sets the clock back: what hung in the air goes */if(m.trail.length||!tr||m.row<0){if(!tr||!tr.length)lingering.delete(m);continue}while(tr.length&&F.T-tr[0].T>.26)tr.shift();if(tr.length>=3)drawTrail(g,m,tr,kk,pr);else lingering.delete(m)}}
  if(kk<14)return;g.save();
  for(let i=0;i<Gr.length;i++)drawGround(g,pr,kk,Gr[i]);
  for(let i=0;i<Du.length;i++)drawDust(g,pr,kk,Du[i]);
  for(let i=0;i<Ln.length;i++)drawLines(g,pr,kk,Ln[i]);
  drawDrops(g,pr,kk);drawSparks(g,pr,kk);
  for(let i=0;i<Bs.length;i++)drawBurst(g,pr,kk,Bs[i]);
  g.restore();FX.ms=performance.now()-t0}

self.FX={draw,stroke,get n(){return total()+Bs.length},clear(){Sp.length=Dr.length=Du.length=Ln.length=Gr.length=Bs.length=Ev.length=0},ms:0};
})();
