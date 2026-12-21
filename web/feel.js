/* feel.js: how a blow is felt, how the camera watches, and which names are shown. Shared by the fight page and the campaign battle.
   1. Contact: what met what (steel, wood, shield) and which way the edge was travelling. fx.js and fx2.js draw from this.
   2. Hit-stop governor: many files ask for F.hold. Here one stop at a time gets through, with a rest after it, so a crowd never stutters.
   3. Camera: a directional kick on a damped spring (screen pixels, so it feels the same at any zoom) and a slow push-in on locks and
      decisive moments. Never while the user has his hands on the camera, never with prefers-reduced-motion.
   4. Name plates: laid out by importance; a plate that would cover another plate or a face steps up, fades or shrinks to its health bar.
   Without a page camera (Fight.view) nothing here changes the fight, so the sims are untouched. Never reads the fight's random stream. */
(()=>{
const F=Fight,PLUG=F.PLUG,H=F.hooks,cl=F.clamp,hyp=Math.hypot;
const mq=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion:reduce)'):{matches:false};
const view=()=>{const V=F.view;return V&&V.ppm&&V.w>10?V:null},kpm=()=>{const V=view();return V?V.ppm/V.dpr:0};
let clock=0;

/* ---------- 1. what met what ---------- */
/* steel in the striking end, and in the part a man parries with (a haft is wood) */
const HEAD={w_sword:1,w_long:1,w_falch:1,w_great:1,w_axe:1,w_pole:1,w_mace:1,w_maul:.8,w_spear:.8,w_knife:1,o_knife:1,o_falch:1,w_club:.25},
  BLADE={w_sword:1,w_long:1,w_falch:1,w_great:1,w_knife:1,o_knife:1,o_falch:1,w_mace:.35,w_axe:.25,w_pole:.2,w_maul:.15,w_spear:.1,w_club:.1};
const recent=[];for(let i=0;i<6;i++)recent.push({x:0,y:0,z:0,T:-9,t:0});let ri=0;
/* steel 0..1, the unit axis sparks leave along (the edge's travel, a little up the blade), the tip's speed */
const hitInfo={steel:0,wood:0,ax:0,ay:0,az:0,v:0};
function contact(a,d,q,how,C,dir){
  const o=hitInfo,off=!!q.off,hand=q.kick||q.body||q.shield||q.butt,e=hand?0:HEAD[off?a.sh:a.w]??0,
    g=how==='shield'?.12:how==='off'?BLADE[d.sh]??1:how==='parry'?BLADE[d.w]??0:d.st===2?.5:d.st===1?.3:0;
  o.steel=e*g;o.wood=hand?0:how==='shield'?1:how==='hit'?0:1-Math.min(1,g*1.5);
  let x=Math.cos(dir),y=Math.sin(dir),z=0,v=4;const tr=a.trail,l=tr[tr.length-1];
  if(l&&!hand&&typeof Body!=='undefined'){const b=off?13:14,L=off?F.OFF[a.sh]?.L||.5:F.W[a.w]?.L||.8,p=Body.world(a,b,0,L,0),h=Body.world(a,b,0,L*.4,0),dt=Math.max(.004,F.T-l[2]);
    let vx=(p[0]-l[1][0])/dt,vy=(p[1]-l[1][1])/dt,vz=(p[2]-l[1][2])/dt;const s=hyp(vx,vy,vz);
    if(s>1&&s<60){v=s;const u=hyp(p[0]-h[0],p[1]-h[1],p[2]-h[2])||1;x=vx/s+(p[0]-h[0])/u*.45;y=vy/s+(p[1]-h[1])/u*.45;z=vz/s+(p[2]-h[2])/u*.45}}
  z+=.12;const n=hyp(x,y,z)||1;o.ax=x/n;o.ay=y/n;o.az=z/n;o.v=v;
  const r=recent[ri++%recent.length];r.x=C[0];r.y=C[1];r.z=C[2]??1.1;r.T=F.T;r.t=d.t;r.a=a;r.d=d;return o}
/* the engine throws its own round burst of sparks at the same contact: this says which ones are already drawn */
function near(p){for(const r of recent)if(F.T-r.T<.1&&F.T>=r.T&&Math.abs(p[0]-r.x)<.45&&Math.abs(p[1]-r.y)<.45&&Math.abs(p[2]-r.z)<.6)return r;return null}

/* the overlay has no depth. Is this point behind that man, seen from the camera? (a standing man is a pillar of a hand and a half) */
let ec=1,es=0,ex=0,ey=0,eT=-1;
function behind(m,x,y,z){if(!m||m.row<0||m.fall>.6||m.fall<-.6)return false;const V=F.view;if(!V)return false;if(eT!==clock){eT=clock;ec=Math.max(.05,Math.cos(V.pitch));es=Math.sin(V.pitch);ex=-Math.sin(V.yaw);ey=-Math.cos(V.yaw)}
  const dx=m.x-x,dy=m.y-y,al=dx*ex+dy*ey;if(al<.12)return false;const k=m.k||1,h=(z+al/ec*es)/k,w=Math.abs(dx*ey-dy*ex)/k;return h<1.78&&w<(h>1.5?.13:.23)}

/* ---------- 2. hit-stop ---------- */
let used=0,stopping=false,ended=-9,ramp=0;
function govern(dt){const V=view();clock+=dt;if(!V||V.ink>0)return 1;   /* the gift's ink moment holds time on purpose */
  let h=F.hold;const m=F.mode;
  if(h>0){const strong=h>=.14,crowd=m!=='duel',far=m==='battle'&&kpm()<80;
    if(far)h=0;
    else if(!stopping){const gap=m==='duel'?.3:m==='band'||m==='alone'||m==='shoot'?.6:.9,s=clock-ended;
      if(s<gap&&!strong){h*=(s/gap)**2;if(h<.02)h=0}
      if(h>0){stopping=true;used=0}}
    h=Math.min(h,Math.max(0,(strong?.24:crowd?.07:.12)-used));F.hold=h;used+=dt;if(h>0)return 1}
  if(stopping){stopping=false;ended=clock;ramp=used>.05?.08:0}
  if(ramp>0){ramp-=dt;return 1-.55*Math.max(0,ramp)/.08}   /* weight comes off the blade over a few frames, not in one */
  return 1}
const oS=F.step;F.step=dt=>oS(dt*govern(dt));

/* ---------- 3. the camera ---------- */
const K={x:0,y:0,vx:0,vy:0,ox:0,oy:0,at:-9,s:0},P={v:0,s:0,to:0,until:-9};
let handsAt=-99,down=false;
if(typeof window!=='undefined'&&window.addEventListener){const on=(n,f)=>window.addEventListener(n,f,{capture:true,passive:true});
  on('pointerdown',()=>{down=true;handsAt=clock});on('pointerup',()=>{down=false;handsAt=clock});on('pointercancel',()=>{down=false});on('wheel',()=>{handsAt=clock})}
const hands=()=>down||clock-handsAt<1.5;
/* s: 0..1.3, how hard. dir: the way the blow travels in the world, or nothing for a plain jolt (the ground comes up) */
function kick(dir,s){const V=view();if(mq.matches||!V||!(s>.04)||hands())return;
  const crowd=F.mode==='duel'?1:.55;s=Math.min(1.3,s);
  if(clock-K.at<.28&&s<=K.s*1.15)return;   /* one blow at a time: a weaker one behind it is not felt */
  K.at=clock;K.s=s;const A=s*11*crowd*30*2.1,Y=V.yaw,C=Math.cos(Y),S=Math.sin(Y);
  if(dir==null){K.vy=-A*.6;return}
  const x=Math.cos(dir),y=Math.sin(dir);K.vx=(x*C-y*S)*A;K.vy=(x*S+y*C)*A*.7}
function push(amt,secs){if(!mq.matches){P.to=Math.max(clock<P.until?P.to:0,amt);P.until=Math.max(P.until,clock+secs)}}
function onView(x,y,f){const V=view();if(!V)return false;const C=Math.cos(V.yaw),S=Math.sin(V.yaw),dx=x-V.x,dy=y-V.y;return Math.abs(dx*C-dy*S)<V.w/V.ppm*.5*f&&Math.abs((dx*S+dy*C)*Math.sin(V.pitch))<V.h/V.ppm*.5*f}
function camOff(cam){if(K.ox||K.oy){cam.x-=K.ox;cam.y-=K.oy;K.ox=K.oy=0}}
function camOn(cam,dt){
  /* shakes that still arrive the old way (campaign page) become one kick */
  if(cam.shake>.03)kick(cam.dir,cam.shake);cam.shake=0;
  const n=Math.max(1,Math.ceil(dt*120)),h=dt/n,w=30,z=.62;for(let i=0;i<n;i++){K.vx+=(-w*w*K.x-2*z*w*K.vx)*h;K.vy+=(-w*w*K.y-2*z*w*K.vy)*h;K.x+=K.vx*h;K.y+=K.vy*h}
  if(Math.abs(K.x)+Math.abs(K.y)+Math.abs(K.vx)+Math.abs(K.vy)<.05)K.x=K.y=K.vx=K.vy=0;
  if(K.x||K.y){const C=Math.cos(cam.yaw),S=Math.sin(cam.yaw),u=K.x/cam.z,v=K.y/(cam.z*Math.max(.35,Math.sin(cam.pitch)));K.ox=u*C+v*S;K.oy=-u*S+v*C;cam.x+=K.ox;cam.y+=K.oy}
  /* two men locked blade to blade: lean in */
  if(F.mode==='duel')for(const d of F.duels){const k=d.a.lk;if(k&&k.t>.12&&!d.a.see){push(.09,.25);break}}
  const to=mq.matches||hands()||clock>P.until?0:P.to,r=to>P.v?5:2.6;   /* eased at both ends (critically damped) */
  for(let i=0;i<n;i++){P.s+=((to-P.v)*r*r-2*r*P.s)*h;P.v+=P.s*h}if(P.v<1e-4&&!to)P.v=P.s=0;
  if(P.v>0)cam.punch=Math.max(cam.punch,P.v)}
if(self.FX2&&FX2.cam1){const c0=FX2.cam0,c1=FX2.cam1;FX2.cam0=cam=>{camOff(cam);c0(cam)};FX2.cam1=(cam,dt,mode,V)=>{c1(cam,dt,mode,V);camOn(cam,dt)}}
/* ---------- moments: a kill, a shield split, a weapon struck away ---------- */
/* The two men it concerns hang on the contact for a few frames, blade still in it, while everyone round them fights on. Slowing the whole field
   for one of ten pairs made the other nine stutter, so the engine cuts those stops to nothing in a crowd, and the blow that mattered passed unseen */
const STILL=[];
function still(m,s){if(!m||!view())return;for(const q of STILL)if(q.m===m){q.t=Math.max(q.t,s);return}STILL.push({m,t:s,T:F.T})}
PLUG.use('tick','feel',95,o=>(dt,men,T)=>{if(o)o(dt,men,T);
  for(let i=STILL.length;i--;){const q=STILL[i],c=q.m.clip;if(T<q.T||(q.t-=dt)<=0){STILL[i]=STILL[STILL.length-1];STILL.pop();continue}
    /* never back across the contact, or it would land twice; let go softly */
    if(c&&!c.locked&&(c.Ti>1e8||c.t>c.Ti)){const k=.9*Math.min(1,q.t/.03);c.t=Math.max(c.Ti>1e8?0:c.Ti+1e-4,c.t-dt*k)}}});
const midst=(x,y)=>onView(x,y,.7),few=()=>{let n=0;for(const d of F.duels)if(!d.a.dead&&!d.b.dead)n++;return n<=3};
function moment(a,d,s,amt,secs){if(!view()||!d||F.mode==='battle'&&kpm()<80||!midst(d.x,d.y))return;still(a,s);still(d,s);
  if(F.mode==='duel')push(amt,secs);else if(few())push(amt*.5,secs*.8)}
PLUG.use('kill','feel',30,o=>(a,d)=>{if(o)o(a,d);const c=a&&a.clip;moment(c&&c.swing?a:null,d,.075,.08,1)});
if(self.Arms)Arms.hear.push((n,o)=>{if((n==='shatter'||n==='disarm')&&o&&o.d){const u=o.d.duel,a=o.a||(u?u.a===o.d?u.b:u.a:null);moment(a,o.d,n==='shatter'?.07:.055,.06,.5)}});
/* critically damped follow: starts and stops softly, never overshoots. s holds the speed between frames */
function follow(cam,x,y,dt,w){const s=cam.fv||(cam.fv=[0,0]),e=Math.exp(-w*dt);
  let c=cam.x-x,t=(s[0]+w*c)*dt;s[0]=(s[0]-w*t)*e;cam.x=x+(c+t)*e;c=cam.y-y;t=(s[1]+w*c)*dt;s[1]=(s[1]-w*t)*e;cam.y=y+(c+t)*e}

/* ---------- 4. name plates ---------- */
const wide=new Map,L=[],box=[],heads=[];let nL=0,nH=0,plT=0;
function width(g,font,s){const k=font+s;let w=wide.get(k);if(w===undefined){if(wide.size>400)wide.clear();g.font=font;w=g.measureText(s).width;wide.set(k,w)}return w}
function plate(m,p,text,o){let q=L[nL];if(!q)q=L[nL]={};nL++;q.m=m;q.x=p[0];q.y=p[1];q.s=text;q.pri=o.pri+(m.plA>.5?.4:0);q.a=o.a??1;q.fs=o.fs;q.bg=o.bg;q.fg=o.fg;q.bar=o.bar;q.bw=o.bw;q.hp=cl(m.hp/m.max,0,1);q.sel=o.sel}
const over=(a,x0,y0,x1,y1)=>a[0]<x1&&a[2]>x0&&a[1]<y1&&a[3]>y0;
function hits(set,n,x0,y0,x1,y1,skip){for(let i=0;i<n;i++)if(set[i].m!==skip&&over(set[i],x0,y0,x1,y1))return true;return false}
const slot=(set,i)=>set[i]||(set[i]=[0,0,0,0]);
/* a head and shoulders nobody's plate should hide */
function head(m,p,k){const q=slot(heads,nH++);q.m=m;q[0]=p[0]-k*.24;q[1]=p[1]+k*.12;q[2]=p[0]+k*.24;q[3]=p[1]+k*.72}
function plates(g){const dt=cl(clock-plT,0,.1);plT=clock;const E=1-Math.exp(-dt*9);let nb=0;
  const A=L.slice(0,nL).sort((a,b)=>b.pri-a.pri);nL=0;const nh=nH;nH=0;g.textAlign='center';g.textBaseline='middle';
  for(const q of A){const m=q.m,font=`700 ${q.fs}px "Alegreya Sans",Optima,sans-serif`,w=width(g,font,q.s)+13,h=q.fs+8,bar=q.bar?11:2;
    let dy=0,name=q.a,ok=false;for(let i=0;i<(q.pri>=2?3:2);i++){dy=-i*(h*.62+4);if(!hits(box,nb,q.x-w/2-2,q.y-h+dy-2,q.x+w/2+2,q.y+bar+dy,m)){ok=true;break}}
    if(!ok){dy=0;name=q.pri>=4?name:0}
    else if(q.pri<4&&hits(heads,nh,q.x-w/2,q.y-h+dy,q.x+w/2,q.y+dy,m))name=0;   /* never over a face: the bar is enough */
    /* a change of mind has to last a moment, or a plate at the edge of its room would blink */
    if(name!==m.plN){m.plN=name;m.plT=clock}if(m.plG===undefined||clock-m.plT>.2){m.plG=name}name=m.plG;
    if(m.plA===undefined||m.plA!==m.plA){m.plA=name;m.plY=dy}else{m.plA+=(name-m.plA)*E;m.plY+=(dy-m.plY)*E}
    const a=m.plA,y=q.y+m.plY,b=slot(box,nb++);b.m=m;const half=name>.1?w/2:q.bw/2;b[0]=q.x-half;b[1]=name>.1?q.y-h+dy:q.y+dy;b[2]=q.x+half;b[3]=q.y+bar+dy;
    if(a>.04){g.globalAlpha=a;g.fillStyle=q.bg;g.beginPath();g.roundRect(q.x-w/2,y-h,w,h,3);g.fill();if(q.sel){g.strokeStyle='#fff6dc';g.lineWidth=2;g.stroke()}g.font=font;g.fillStyle=q.fg;g.fillText(q.s,q.x,y-h/2+.5)}
    if(q.bar){g.globalAlpha=Math.max(.55,Math.min(1,a+.2));g.fillStyle='#1b1512';g.fillRect(q.x-q.bw/2-1,y+3,q.bw+2,6);g.fillStyle=q.bar;g.fillRect(q.x-q.bw/2,y+4,q.bw*q.hp,4)}}
  g.globalAlpha=1}

const oR=F.reset;F.reset=(...a)=>{K.x=K.y=K.vx=K.vy=K.ox=K.oy=0;K.at=ended=P.until=-9;P.v=P.s=P.to=0;stopping=false;ramp=0;for(const r of recent){r.T=-9;r.a=r.d=null}return oR(...a)};
self.Feel={contact,still,near,behind,kick,push,follow,plate,plates,head,hands,onView,get clock(){return clock},get stopping(){return stopping},get pushed(){return P.v},get off(){return[K.x,K.y]}};
})();
