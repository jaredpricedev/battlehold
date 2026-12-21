/* fx2.js: modern-style effects and camera moments (round 8, lane 5). Only active when Paint.style===1 and the page has a camera (Fight.view).
   In the sims (no Paint, no view) every hook returns at once, and nothing here touches document or canvas until the first draw.
   1. Soft lit dust puffs from feet, falls, shield thumps and heavy blows; dust rings on the ground.
   2. Drifting battlefield haze, and low dust clouds over big melees.
   3. Sparks: a short thin stream along the edge's travel, only where steel meets steel, with a glint no bigger than a hand at the contact.
   4. Wood chips, pale splinters and paint flakes (shields, hafts, wrecks), shaded and tumbling; a puff of lint where cloth is struck.
   5. Camera moments: a short eased push-in on a legend's kill, a head coming off, or a gift waking (once per 12 s, never while dragging or zooming).
   In modern style this file takes over fx.js's burst/dust/spark drawing and the engine's F.fx sparks, chips and dust (fx.js keeps its hit-stop, shake, weapon trails).
   Painted style: nothing here runs; fx.js and main.js draw as before. Wraps PLUG.clash / wound / kill / tick, hooks.sever, FX.draw, Fight.reset.
   Slow motion is fury.js's; this file adds none. Own random numbers. */
(()=>{
const F=Fight,PLUG=F.PLUG,H=F.hooks,PI=Math.PI,TAU=PI*2,cl=(v,a,b)=>v<a?a:v>b?b:v,hyp=Math.hypot;
let sd=0x2545f491;const rnd=()=>{sd^=sd<<13;sd^=sd>>>17;sd^=sd<<5;return((sd>>>0)%100000)/100000},rr=(a,b)=>a+(b-a)*rnd();
const mq=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion:reduce)'):{matches:false};
const ISM=m=>typeof Ranks!=="undefined"&&Ranks.master?Ranks.master(m):m.st===2||!!m.awake;
const view=()=>{const V=F.view;return V&&V.ppm&&V.w>10?V:null};
const ON=()=>typeof Paint!=='undefined'&&Paint.style===1&&!!view();
const kpm=()=>{const V=view();return V?V.ppm/V.dpr:0};
const CAP=300;
const P=[];           /* every particle: k 0 dust, 1 smoke, 2 spark, 3 chip, 4 ember */
const FL=[],RG=[],HZ=[],Ev=[];   /* flashes, ground rings, haze blobs, delayed events */
let budget=0,clock=0,lastM=-99,wx=.4,wy=.15,hazeT=0,dustAcc=0;
const count=()=>P.length;
function add(o){if(budget<=0||P.length>=CAP)return false;budget--;o.t=0;o.A=mA;o.D=mD;P.push(o);return true}
let mA=null,mD=null;/* the two men at the contact being drawn: sparks, chips and lint behind either of them are not seen */
const hid=s=>(s.A||s.D)&&self.Feel&&(Feel.behind(s.A,s.x,s.y,s.z)||Feel.behind(s.D,s.x,s.y,s.z));
const zfact=()=>{const k=kpm(),b=F.mode==='battle';let f=cl(k/100,.3,1.25);if(b&&k<45)f*=.5;if(mq.matches)f*=.4;return f};

/* ---------- spawners ---------- */
function dust(x,y,n,r,sp,z=.06,a=1){for(let i=0;i<n;i++){const an=rnd()*TAU,s=rr(.2,1)*sp;add({k:0,x:x+Math.cos(an)*.08,y:y+Math.sin(an)*.08,z,vx:Math.cos(an)*s,vy:Math.sin(an)*s,vz:rr(.12,.5),l:rr(.55,1.05),r:r*rr(.7,1.25),r1:rr(1.8,2.6),rot:rnd()*TAU,v:rnd()*3|0,a:a*rr(.7,1)})}}
function smoke(x,y,z,n,r,a){for(let i=0;i<n;i++)add({k:1,x:x+rr(-.05,.05),y:y+rr(-.05,.05),z,vx:rr(-.1,.1),vy:rr(-.1,.1),vz:rr(.35,.7),l:rr(.9,1.6),r:r*rr(.7,1.1),r1:rr(2,3),rot:rnd()*TAU,v:0,a})}
/* chips of hot steel: a narrow stream along the edge's travel, a few the other way; short and thin */
function spark(x,y,z,c,p,n){for(let i=0;i<n;i++){const bk=rnd()<.16?-.45:1,s=rr(2.2,4.4+2.6*p)*bk,j=.3+.5*rnd()*rnd();
  add({k:2,x,y,z,vx:(c.ax+rr(-j,j))*s,vy:(c.ay+rr(-j,j))*s,vz:(c.az+rr(-j,j)*.8)*Math.abs(s)+rr(0,1.1),l:rr(.12,.24+.1*p),w:rnd(),b:0})}}
/* t: the side whose painted board it came from, for the odd coloured flake */
function chip(x,y,z,dir,n,sp,t=-1){for(let i=0;i<n;i++){const a=dir+PI+rr(-1.3,1.3),s=rr(.5,2.2)*sp;const sp2=rnd()<.55;
  add({k:3,x,y,z,vx:Math.cos(a)*s,vy:Math.sin(a)*s,vz:rr(.8,3),l:rr(.8,1.3),s:sp2?rr(.07,.17):rr(.02,.045)/*lead: smaller*/,sp:sp2,rot:rnd()*TAU,av:rr(-14,14),ph:rnd()*TAU,b:0,c:rnd(),pt:!sp2&&rnd()<.5?t:-1})}}
/* a small puff off cloth or a board, pushed the way the blow goes */
function lint(x,y,z,dir,n,r,a){for(let i=0;i<n;i++){const s=rr(.5,1.7),b=dir+rr(-.6,.6);add({k:0,x,y,z:z+rr(-.05,.05),vx:Math.cos(b)*s,vy:Math.sin(b)*s,vz:rr(.05,.5),l:rr(.22,.42),r:r*rr(.7,1.2),r1:rr(1.6,2.2),rot:rnd()*TAU,v:rnd()*3|0,a})}}
function ember(x,y,z,n,gold){for(let i=0;i<n;i++)add({k:4,x:x+rr(-.12,.12),y:y+rr(-.12,.12),z,vx:rr(-.3,.3),vy:rr(-.3,.3),vz:rr(.5,1.6),l:rr(.9,2.2),w:rnd(),gold:gold?1:0,s:rr(.7,1.2)})}
function flash(x,y,z,R,l,kind){if(FL.length<20)FL.push({x,y,z,R,l,t:0,k:kind||0,a:rnd()*PI,A:mA,D:mD})}
function ring(x,y,r0,r1,l,a){if(RG.length<24)RG.push({x,y,r0,r1,l,t:0,a:a??1})}

/* ---------- hooks ---------- */
const seen=(a,d)=>!(a.row<0&&d.row<0);
const oc=PLUG.clash;PLUG.clash=(a,d,q,how,C,dir,push)=>{if(oc)oc(a,d,q,how,C,dir,push);try{if(!ON()||!C||how==='hit'||!seen(a,d))return;
  const k=kpm();if(F.mode==='battle'&&k<14)return;
  const m2=(ISM(a)?1:0)+(ISM(d)?1:0),hv=q&&q.heavy?1:0,p=cl(({shield:.7,parry:.65,off:.55}[how]||.6)*(1+.4*hv)*(1+.18*m2)*cl((push||1)*.8+.2,.8,1.7),.3,1.9),f=zfact(),x=C[0],y=C[1],z=C[2]??1.1;
  mA=a;mD=d;const ct=self.Feel?Feel.contact(a,d,q,how,C,dir):NOC,st=ct.steel;
  if(q&&q.tap){if(st>.3)spark(x,y,z,ct,.2,1+Math.round(2*f*st));return}
  if(how==='shield'){/* the board takes it: splinters and a puff of its dust; the rim or the boss may ring */
    lint(x,y,z,dir,Math.round((1+1.5*p)*f),.07+.03*p,.5);chip(x,y,z,dir,Math.round((1+3*p)*f),.7+.3*p,d.t);
    if(st>.08&&rnd()<.3)spark(x,y,z,ct,.3,2);
    if(hv){ring(d.x,d.y,.2,1+.4*p,.42,.6);dust(d.x,d.y,Math.round(3*f),.24,1.3)}}
  else{
    if(st>.12){if(st>.3)flash(x,y,z,.04+.03*p*st,.045+.02*p,0);spark(x,y,z,ct,p,Math.round((2+7*p)*(1+.2*m2)*st*f)+1)}
    if(ct.wood>.3){chip(x,y,z,dir+rr(-.5,.5),Math.round((1+3*p)*ct.wood*f),.8);lint(x,y,z,dir,1,.06,.4)}
    if(hv&&z<.5)dust(x,y,Math.round(3*f),.18,1)}
  if(hv&&(z<.45||q.h==='legs')){mA=mD=null;ring(x,y,.2,1.5,.42,.9);dust(x,y,Math.round(5*f),.3,2)}}catch(e){F.fx2Err=e}mA=mD=null};
const NOC={steel:1,wood:0,ax:0,ay:0,az:1,v:4};

const ow=PLUG.wound;PLUG.wound=(a,d,q,C,dir,dmg)=>{if(ow)ow(a,d,q,C,dir,dmg);try{if(!ON()||!C||!seen(a,d))return;
  const hv=q&&q.heavy?1:0,body=q&&(q.kick||q.shield||q.body),f=zfact(),p=cl(.5+Math.min(.55,(dmg||1)*.12)+hv*.4,.35,1.6),x=C[0],y=C[1],z=C[2]??1,
    bl=self.Arms&&q&&Arms.blow(a,q),blunt=!!body||bl&&bl.k==='crush',turned=!blunt&&d.lb&&d.lb.v==='bruise';
  /* blood is blood.js's. Here: dust knocked out of the cloth, more for a blunt blow; steel on mail or plate rings, most when it turns the edge */
  mA=a;mD=d;lint(x,y,z,dir,Math.round((blunt?2+2.5*p:1+p)*f),blunt?.1:.065,blunt?.6:.4);
  const ct=self.Feel&&!body?Feel.contact(a,d,q,'hit',C,dir):null;if(ct&&d.st>0&&(turned||ct.steel>.2&&rnd()<.45))spark(x,y,z,ct,p*.6,Math.round((turned?3+3*p:2)*f)+1);
  mA=mD=null;if(hv)dust(d.x,d.y,Math.round(2*f),.18,.8,.08,.5);
  if(hv&&(q.h==='legs'||z<.45)){ring(x,y,.25,1.7,.44,.9);dust(x,y,Math.round(5*f),.3,2.1)}}catch(e){F.fx2Err=e}mA=mD=null};

/* camera moments are only requested here; cam1 decides (it knows the camera and the user's hands) */
let pend=null;
function want(x,y,kind){pend={x,y,kind,at:clock}}
const ok=PLUG.kill;PLUG.kill=(a,d)=>{if(ok)ok(a,d);try{if(!ON()||!seen(a,d))return;const f=zfact();
  dust(d.x,d.y,Math.round(5*f),.3,1.4,.08,1);Ev.push({at:F.T+.45,x:d.x,y:d.y,hv:!!(a.awake||ISM(a))});
  if(a.awake||a.st===2&&ISM(a))want(d.x,d.y,'legend')}catch(e){F.fx2Err=e}};
const oS=H.sever;H.sever=(m,j,dir,a,q,C)=>{if(oS)oS(m,j,dir,a,q,C);try{if(!ON())return;if(j===2)want(m.x,m.y,'head')}catch(e){F.fx2Err=e}};

/* ---------- update ---------- */
const oT=PLUG.tick;PLUG.tick=(dt,men,T)=>{if(oT)oT(dt,men,T);const t0=performance.now();try{update(dt,men,T)}catch(e){F.fx2Err=e}const u=performance.now()-t0;FX2.upd+=(u-FX2.upd)*.02};
function drain(){/* the engine's own sparks, chips and dust: take them over, so no ink strokes are drawn in modern style */
  const a=F.fx;if(!a||!a.length)return;
  let nc=0;for(const f of a)if(f.k==='chip'&&f.t===0)nc++;const keep=nc>30?.7:.3;   /* a board that breaks throws everything; a board that is hit throws a few */
  for(let i=a.length;i--;){const f=a[i];
    if(f.k==='spark'){a.splice(i,1);if(budget>0&&P.length<CAP&&!(self.Feel&&Feel.near(f.p))&&rnd()<.6){budget--;P.push({k:2,x:f.p[0],y:f.p[1],z:f.p[2],vx:f.v[0],vy:f.v[1],vz:f.v[2],l:f.l*.8,t:f.t,w:rnd(),b:0})}}
    else if(f.k==='chip'){a.splice(i,1);if(budget>0&&P.length<CAP&&(kpm()>30||rnd()<.25)&&rnd()<keep){budget--;const sp=rnd()<.45,r=self.Feel&&Feel.near(f.p);P.push({k:3,x:f.p[0],y:f.p[1],z:f.p[2],vx:f.v[0],vy:f.v[1],vz:f.v[2],l:f.l*1.4,t:f.t,s:sp?rr(.06,nc>30?.24:.14):rr(.018,nc>30?.07:.042)/*lead: smaller*/,sp,rot:rnd()*TAU,av:rr(-14,14),ph:rnd()*TAU,b:0,c:rnd(),pt:r&&!sp&&rnd()<.5?r.t:-1,A:r&&r.a,D:r&&r.d})}}
    else if(f.k==='dust'){a.splice(i,1);if(budget>0&&P.length<CAP&&rnd()<.6){budget--;P.push({k:0,x:f.p[0],y:f.p[1],z:f.p[2],vx:f.v[0],vy:f.v[1],vz:f.v[2],l:f.l*1.2,t:f.t,r:rr(.12,.2),r1:rr(1.8,2.4),rot:rnd()*TAU,v:rnd()*3|0,a:.7})}}}}
function onView(x,y,f){const V=view();if(!V)return false;const C=Math.cos(V.yaw),S=Math.sin(V.yaw),dx=x-V.x,dy=y-V.y,sx=dx*C-dy*S,sy=(dx*S+dy*C)*Math.sin(V.pitch);return Math.abs(sx)<V.w/V.ppm*.5*f&&Math.abs(sy)<V.h/V.ppm*.5*f}
function update(dt,men,T){
  if(!ON()){if(P.length||FL.length||RG.length||HZ.length){P.length=FL.length=RG.length=HZ.length=Ev.length=0}return}
  budget=40;
  /* wind drifts slowly */
  wx=.4+.18*Math.sin(F.T*.11);wy=.15+.12*Math.sin(F.T*.07+1);
  drain();
  const k=kpm(),big=F.mode==='battle';
  for(let i=P.length;i--;){const s=P[i];s.t+=dt;if(s.t>s.l){P.splice(i,1);if(s.k===4&&rnd()<.35)smoke(s.x,s.y,s.z,1,.08,.1);continue}
    if(s.k===0||s.k===1){const dr=Math.exp(-dt*(s.k?1.2:2.6));s.vx=s.vx*dr+wx*.25*dt;s.vy=s.vy*dr+wy*.25*dt;s.vz*=dr;s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt}
    else if(s.k===2){s.vz-=9.5*dt;s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;if(s.z<.02){s.z=.02;if(!s.b){s.b=1;s.vz*=-.3;s.vx*=.6;s.vy*=.6}else{s.vz=0;s.vx*=.7;s.vy*=.7}}}
    else if(s.k===3){if(s.z>.025||s.vz>0){s.vz-=9.5*dt;s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;s.rot+=s.av*dt;s.ph+=s.av*dt*.8;if(s.z<.02){s.z=.02;if(!s.b){s.b=1;s.vz*=-.28;s.vx*=.5;s.vy*=.5;s.av*=.4}else{s.vz=0;s.vx=s.vy=0;s.av=0}}}}
    else{s.vz+=(.2-s.vz)*dt*.8;s.vx+=(wx*.8-s.vx)*dt;s.vy+=(wy*.8-s.vy)*dt;s.x+=s.vx*dt+Math.sin(T*3+s.w*20)*.15*dt;s.y+=s.vy*dt;s.z+=s.vz*dt}}
  for(let i=FL.length;i--;){const s=FL[i];s.t+=dt;if(s.t>s.l)FL.splice(i,1)}
  for(let i=RG.length;i--;){const s=RG[i];s.t+=dt;if(s.t>s.l)RG.splice(i,1)}
  for(let i=Ev.length;i--;){const e=Ev[i];if(T>=e.at){Ev.splice(i,1);const f=zfact();ring(e.x,e.y,.2,e.hv?1.5:1,.46,e.hv?1:.75);dust(e.x,e.y,Math.round((e.hv?7:5)*f),.3,1.6)}}
  /* haze and the dust over a melee */
  const V=view();hazeUpdate(dt,V,big,k);
  if(big&&k>=14&&k<160){dustAcc+=dt*(k<60?34:16)*(mq.matches?.4:1);while(dustAcc>1){dustAcc--;const m=men[(rnd()*men.length)|0];
    if(m&&!m.dead&&m.row>=0&&!m.see&&hyp(m.vx||0,m.vy||0)>.6&&onView(m.x,m.y,.95))dust(m.x,m.y,1,.34,.6,.2,.55)}}
  /* men: feet, landings, runs, gifts waking */
  if(k<40&&big||mq.matches&&k<60)return;const f=zfact();
  for(let i=0;i<men.length;i++){const m=men[i];if(m.row<0||m.dead||m.see)continue;
    let w=m.fx2;if(!w)w=m.fx2={px:m.x,py:m.y,air:0,u0:1,u1:1,v:0,rn:0,aw:!!m.awake};
    if(m.awake&&!w.aw){w.aw=true;wake(m)}
    const dx=m.x-w.px,dy=m.y-w.py;w.px=m.x;w.py=m.y;if(Math.abs(dx)+Math.abs(dy)<1e-4&&!(m.air>0)&&w.air<.05&&w.v<.2)continue;
    const sp=dt>1e-5?hyp(dx,dy)/dt:0,spd=w.v+(Math.min(sp,14)-w.v)*Math.min(1,dt*14);w.v=spd;
    if(!onView(m.x,m.y,1.05)){w.air=m.air||0;continue}
    const air=m.air||0,fall=(w.air-air)/Math.max(dt,1e-4);
    if(w.air>.12&&air<.05&&fall>0){const s=cl(w.air*2,.4,1.2);dust(m.x,m.y,Math.round(7*f*s),.28,2*s);ring(m.x,m.y,.15,.8+.5*s,.4,.8*s)}
    w.air=air;
    if(spd>3.6&&sp>2&&air<.05){w.rn-=dt;if(w.rn<=0){w.rn=.13;const a=Math.atan2(dy,dx);dust(m.x-Math.cos(a)*.3,m.y-Math.sin(a)*.3,1,.17,.7,.05,.6)}}
    const fe=m.feet;if(fe&&fe.length&&spd>1.9){for(let j=0;j<fe.length&&j<2;j++){const ft=fe[j],u=ft.u,pl=j?w.u1:w.u0;if(pl<1&&u>=1&&air<.05)dust(ft.x,ft.y,Math.round(1.6*f)+1,.11+.015*Math.min(spd,6),.6+.1*spd,.04,.55);if(j)w.u1=u;else w.u0=u}}else{w.u0=w.u1=1}}}
function wake(m){/* a gift wakes: he stamps and the dust jumps round him. No light, no magic */
  if(!ON())return;const x=m.x,y=m.y;budget=Math.max(budget,24);ring(x,y,.3,2.2,.7,.9);dust(x,y,10,.3,2);want(x,y,'wake')}
function hazeUpdate(dt,V,big,k){
  const want_=mq.matches?0:big?(k<70?14:18):F.mode==='duel'||F.mode==='muster'?0:k>180?0:8;
  const span=Math.max(V.w,V.h)/V.ppm*.75+4;
  while(HZ.length<want_)HZ.push({x:V.x+rr(-span,span),y:V.y+rr(-span,span),z:rr(.4,1.8),r:rr(5,11),a:rr(.5,1),rot:rnd()*TAU,vz:0});
  if(HZ.length>want_)HZ.length=want_;
  for(const h of HZ){h.x+=(wx*.5+Math.sin(h.rot)*.05)*dt;h.y+=(wy*.5+Math.cos(h.rot)*.05)*dt;
    const dx=h.x-V.x,dy=h.y-V.y;if(Math.abs(dx)>span*1.15||Math.abs(dy)>span*1.15){const side=rnd()<.5;/* re-enter upwind */h.x=V.x+(side?-span*Math.sign(wx)*1.05:rr(-span,span));h.y=V.y+(side?rr(-span,span):-span*Math.sign(wy)*1.05);h.r=rr(5,11);h.a=rr(.5,1);h.rot=rnd()*TAU}}}

/* ---------- camera moments ---------- */
const CM={on:false,t:0,x:0,y:0,ox:0,oy:0,kind:''},UI={down:false,wheel:-99,bound:false};
const D=1.5,sm=u=>u*u*(3-2*u);
function bind(){if(UI.bound||typeof window==='undefined'||!window.addEventListener)return;UI.bound=true;
  window.addEventListener('pointerdown',()=>{UI.down=true},true);window.addEventListener('pointerup',()=>{UI.down=false},true);window.addEventListener('pointercancel',()=>{UI.down=false},true);
  window.addEventListener('wheel',()=>{UI.wheel=clock},{capture:true,passive:true})}
const V_w=()=>{const V=view();return V?V.w/V.dpr:1000};
function cam0(cam){if(CM.ox||CM.oy){cam.x-=CM.ox;cam.y-=CM.oy;CM.ox=CM.oy=0}}
function cam1(cam,dt,mode){
  clock+=dt;bind();
  const mine=ON();
  if(!mine){CM.on=false;pend=null;return}
  if(pend&&clock-pend.at>.35)pend=null;
  const busy=UI.down||clock-UI.wheel<2;
  if(!CM.on&&pend&&!busy&&clock-lastM>=12&&mode!=='muster'&&!mq.matches){
    const big=mode==='battle',V=view();
    if(V&&onView(pend.x,pend.y,big?.3:.5)&&(!big||cam.z>=45)){CM.on=true;CM.t=0;CM.x=pend.x;CM.y=pend.y;CM.kind=pend.kind;lastM=clock;pend=null}}
  if(CM.on){
    if(busy){CM.on=false;return}
    CM.t+=dt;const t=CM.t/D;if(t>=1){CM.on=false;return}
    const u=t<.36?sm(t/.36):t<.66?1:sm(1-(t-.66)/.34);
    const push=cl(300/cam.z-1,0,.2)*(CM.kind==='head'?1.1:1);
    cam.punch=Math.max(cam.punch,push*u);
    const sh=u*Math.min(.55,.12*V_w()/(cam.z*(hyp(CM.x-cam.x,CM.y-cam.y)+.01)));/* a glance towards him, never a lurch across the field */CM.ox=(CM.x-cam.x)*sh;CM.oy=(CM.y-cam.y)*sh;cam.x+=CM.ox;cam.y+=CM.oy}
  /* the engine's sparks, chips and dust that arrived after the last step: take them over before they are drawn as ink */
  budget=Math.max(budget,12);drain()}

/* ---------- drawing ---------- */
let SP=null;
function mk(sz,fn){const c=document.createElement('canvas');c.width=c.height=sz;fn(c.getContext('2d'),sz);return c}
function rg(g,x,y,r,stops){const q=g.createRadialGradient(x,y,0,x,y,r);for(const[o,c]of stops)q.addColorStop(o,c);return q}
function sprites(){if(SP)return SP;let s2=0x1234567;const r2=()=>{s2^=s2<<13;s2^=s2>>>17;s2^=s2<<5;return((s2>>>0)%100000)/100000};
  const cloud=(rgb,hi,lo,n)=>mk(96,(g,S)=>{const c=S/2;for(let i=0;i<n;i++){const a=r2()*TAU,d=r2()*.3*c,x=c+Math.cos(a)*d,y=c+Math.sin(a)*d,r=c*(.42+r2()*.3);g.fillStyle=rg(g,x,y,r,[[0,`rgba(${rgb},.55)`],[.55,`rgba(${rgb},.22)`],[1,`rgba(${rgb},0)`]]);g.fillRect(0,0,S,S)}
    g.globalCompositeOperation='source-atop';g.fillStyle=rg(g,c*.7,c*.6,c*.9,[[0,hi],[1,'rgba(0,0,0,0)']]);g.fillRect(0,0,S,S);g.fillStyle=rg(g,c*1.3,c*1.45,c*.95,[[0,lo],[1,'rgba(0,0,0,0)']]);g.fillRect(0,0,S,S)});
  const dustS=[0,1,2].map(()=>cloud('222,198,152','rgba(255,244,214,.6)','rgba(96,72,46,.35)',7));
  SP={dust:dustS,haze:cloud('222,222,214','rgba(255,252,240,.4)','rgba(120,120,120,.2)',6),smoke:cloud('86,80,74','rgba(160,150,140,.35)','rgba(20,18,16,.45)',6),
    glow:mk(64,(g,S)=>{g.fillStyle=rg(g,S/2,S/2,S/2,[[0,'rgba(255,255,244,1)'],[.12,'rgba(255,236,170,.85)'],[.35,'rgba(255,160,60,.32)'],[1,'rgba(255,100,20,0)']]);g.fillRect(0,0,S,S)}),
    gold:mk(64,(g,S)=>{g.fillStyle=rg(g,S/2,S/2,S/2,[[0,'rgba(255,252,220,1)'],[.14,'rgba(255,226,120,.9)'],[.4,'rgba(240,170,40,.32)'],[1,'rgba(220,120,10,0)']]);g.fillRect(0,0,S,S)}),
    ring:mk(96,(g,S)=>{g.fillStyle=rg(g,S/2,S/2,S/2,[[0,'rgba(210,186,142,0)'],[.55,'rgba(210,186,142,0)'],[.8,'rgba(214,190,146,.55)'],[1,'rgba(214,190,146,0)']]);g.fillRect(0,0,S,S)})};return SP}
const SC=[[255,250,225],[255,214,120],[255,140,40],[200,64,22]];
function sc(q){const f=q*3,i=Math.min(2,f|0),u=f-i,a=SC[i],b=SC[i+1];return[a[0]+(b[0]-a[0])*u|0,a[1]+(b[1]-a[1])*u|0,a[2]+(b[2]-a[2])*u|0]}

function draw2(g,pr,k,V,mode){
  const t0=performance.now(),kk=V.ppm/V.dpr;if(kk<14)return;const S=sprites(),W=V.w/V.dpr,Hh=V.h/V.dpr,se=Math.sin(V.pitch),pad=80;
  g.save();const B=g.getTransform(),bs=B.a,at=(x,y,a,b,c,d)=>g.setTransform(bs*a,bs*b,bs*c,bs*d,bs*x+B.e,bs*y+B.f),home=()=>g.setTransform(bs,0,0,bs,B.e,B.f);/* one matrix call a sprite, not save, move, turn, restore */
  /* haze first: wide, low and faint, thinner the closer the camera */
  if(HZ.length){const fa=cl(1.25-kk/230,.2,1),base=(F.mode==='battle'?.27:.18)*fa;
    for(const h of HZ){const p=pr([h.x,h.y,h.z]),r=kk*h.r;if(p[0]<-r||p[0]>W+r||p[1]<-r||p[1]>Hh+r)continue;g.globalAlpha=base*h.a;const co=Math.cos(h.rot*.3),si=Math.sin(h.rot*.3);at(p[0],p[1],co,.62*si,-si,.62*co);g.drawImage(S.haze,-r,-r,r*2,r*2)}home()}
  /* ground rings of dust */
  for(const s of RG){const q=s.t/s.l,r=s.r0+(s.r1-s.r0)*(1-(1-q)*(1-q)),p=pr([s.x,s.y,.03]),R=kk*r*1.25;if(R<2)continue;g.globalAlpha=.7*s.a*(1-q)*(1-q);g.save();g.translate(p[0],p[1]);g.scale(1,se);g.drawImage(S.ring,-R,-R,R*2,R*2);g.restore()}
  /* dust and smoke */
  for(let i=0;i<P.length;i++){const s=P[i];if(s.k>1||hid(s))continue;const q=s.t/s.l,p=pr([s.x,s.y,s.z]),r=kk*s.r*(.55+(s.r1-.55)*Math.sqrt(q))*cl(42/kk,1,2.2);if(r<1.5||p[0]<-r||p[0]>W+r||p[1]<-r||p[1]>Hh+r)continue;
    const a=(1-q)*(1-q)*Math.min(1,q*10+.15)*(s.k?.34:.62)*(s.a??1)*(F.mode==='battle'?1.5:1);g.globalAlpha=a;const im=s.k?S.smoke:S.dust[s.v||0];
    const co=Math.cos(s.rot||0),si=Math.sin(s.rot||0);at(p[0],p[1],co,si,-si,co);g.drawImage(im,-r,-r,r*2,r*2)}
  home();
  /* wood chips and splinters (shaded, tumbling) */
  for(let i=0;i<P.length;i++){const s=P[i];if(s.k!==3||hid(s))continue;const q=s.t/s.l,p=pr([s.x,s.y,s.z]);const al=q>.75?(1-q)/.25:1;if(al<=0||p[0]<-pad||p[0]>W+pad||p[1]<-pad||p[1]>Hh+pad)continue;
    const L=Math.max(1.4,kk*s.s*(s.sp?1:1)),cs=Math.cos(s.ph),w=s.sp?Math.max(1.1,L*.2):Math.max(1,L*Math.abs(cs)*.7),lit=cs>0?1:.72;
    const sh=lit*(.85+.3*s.c),pn=s.pt===0?0:s.pt===1?1:-1,r=(pn<0?s.sp?168:122:pn?128:48)*sh|0,gg=(pn<0?s.sp?128:86:pn?40:104)*sh|0,b=(pn<0?s.sp?84:54:pn?30:122)*sh|0;/*lead: darker wood; fresh splinters are pale, paint flakes keep the shield's colour*/g.globalAlpha=al;const co=Math.cos(s.rot),si=Math.sin(s.rot);at(p[0],p[1],co,si,-si,co);g.fillStyle=`rgb(${r},${gg},${b})`;
    if(s.sp){g.beginPath();g.moveTo(-L*.5,0);g.lineTo(L*.5,-w*.5);g.lineTo(L*.5,w*.5);g.closePath();g.fill()}else{g.fillRect(-L*.5,-w*.5,L,w);g.fillStyle=`rgba(255,226,168,${.5*lit})`;g.fillRect(-L*.5,-w*.5,L,Math.max(.6,w*.25))}}
  home();
  /* everything that glows */
  g.globalCompositeOperation='lighter';g.lineCap='round';
  for(let i=0;i<P.length;i++){const s=P[i];if(s.k!==2||hid(s))continue;const q=s.t/s.l,tl=.022+.02*s.w,p=pr([s.x,s.y,s.z]),b=pr([s.x-s.vx*tl,s.y-s.vy*tl,s.z-s.vz*tl]),c=sc(Math.min(.99,.12+q*.88)),al=q>.6?(1-q)/.4:1,wd=Math.max(.9,kk*.0055*(1-q*.4));
    if(p[0]<-pad||p[0]>W+pad||p[1]<-pad||p[1]>Hh+pad)continue;
    g.globalAlpha=al*.9;g.strokeStyle=`rgb(${c[0]},${c[1]},${c[2]})`;g.lineWidth=wd;g.beginPath();g.moveTo(p[0],p[1]);g.lineTo(b[0],b[1]);g.stroke()}
  for(let i=0;i<P.length;i++){const s=P[i];if(s.k!==4)continue;const q=s.t/s.l,p=pr([s.x,s.y,s.z]),fl=.65+.35*Math.sin(s.t*23+s.w*40),al=(q<.1?q*10:1-Math.pow(q,1.5))*fl,R=Math.max(2.5,kk*.03*s.s);
    if(al<=.02)continue;g.globalAlpha=al;g.drawImage(s.gold?S.gold:S.glow,p[0]-R,p[1]-R,R*2,R*2)}
  for(const s of FL){if(hid(s))continue;const q=s.t/s.l,p=pr([s.x,s.y,s.z]),R=kk*s.R*(.7+.8*q),al=(1-q)*(1-q);if(R<2)continue;g.globalAlpha=al*(s.k===1?.5:.9);g.drawImage(s.k===2?S.gold:S.glow,p[0]-R*1.4,p[1]-R*1.4,R*2.8,R*2.8);}
  g.restore();FX2.ms=performance.now()-t0}

/* take over fx.js's drawing in modern style: its bursts, dust and ink sparks are cleared; its weapon trails still draw */
if(self.FX&&FX.draw){const od=FX.draw;FX.draw=(g,pr,k,V,mode)=>{if(!ON()){od(g,pr,k,V,mode);return}FX.clear();od(g,pr,k,V,mode);draw2(g,pr,k,V,mode)}}

const oR=F.reset;F.reset=(...a)=>{P.length=FL.length=RG.length=HZ.length=Ev.length=0;pend=null;CM.on=false;CM.ox=CM.oy=0;lastM=-99;sd=0x2545f491;return oR&&oR(...a)};
self.FX2={get on(){return ON()},cam0,cam1,ms:0,upd:0,get n(){return P.length+FL.length+RG.length+HZ.length},get dbg(){const c={};for(const s of P)c[s.k]=(c[s.k]||0)+1;return{c,hz:HZ.length,fl:FL.length,rg:RG.length}},want,get moment(){return CM.on},get last(){return lastM},clear(){P.length=FL.length=RG.length=HZ.length=Ev.length=0}};
})();
