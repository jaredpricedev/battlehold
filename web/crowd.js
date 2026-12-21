/* crowd.js: crowds that keep their shape.
   1. A spatial hash grid of every standing man, rebuilt once per step. Other files may ask:
        Fight.near(x,y,r,fn)  calls fn(man,dist2) for every living man within r (fn returns true to stop)
        Fight.nearest(x,y,r,pred)  closest living man within r (pred(man) may reject)
        Fight.crowd.count(x,y,r,team)  how many men of a team (or any if team undefined) are within r
   2. Avoidance: men on the move choose a velocity that keeps off everybody else (sampled velocity obstacles with inertia).
      It only bends m.tx,m.ty, so every other file keeps working.
   3. Band, skirmish: melee slots. A man who attacks an enemy that is busy takes a place at his side (front is the friend
      already fighting him); the rest queue in a second and third rank behind that friend. Pairs keep a lane each and the
      front is kept straight, so two lines meet and stay lines.
   Wraps PLUG.tick (after press.js). Switch off with ?nocrowd or self.NOCROWD=1. */
(()=>{
if(self.NOCROWD||(self.location&&/nocrowd/.test(location.search)))return;
const F=Fight,PLUG=F.PLUG,hyp=Math.hypot,PI=Math.PI,cos=Math.cos,sin=Math.sin,sqrt=Math.sqrt;
const OFFF=self.CROWDOFF||{};
const CELL=2,GB=7,GN=1<<GB,GM=GN-1;
const head=new Int32Array(GN*GN).fill(-1),used=new Int32Array(GN*GN);let nused=0,nxt=new Int32Array(1024),mem=[],nm=0;
const cell=(x,y)=>((Math.floor(x/CELL)&GM)<<GB)|(Math.floor(y/CELL)&GM);
function build(men){
  for(let i=0;i<nused;i++)head[used[i]]=-1;nused=0;nm=0;
  if(nxt.length<men.length)nxt=new Int32Array(men.length*2);
  for(let i=0;i<men.length;i++){const m=men[i];if(m.dead||m.see)continue;const c=cell(m.x,m.y);if(head[c]<0)used[nused++]=c;nxt[nm]=head[c];head[c]=nm;mem[nm++]=m}
}
function near(x,y,r,fn){
  const r2=r*r,x0=Math.floor((x-r)/CELL),x1=Math.floor((x+r)/CELL),y0=Math.floor((y-r)/CELL),y1=Math.floor((y+r)/CELL);
  for(let cx=x0;cx<=x1;cx++)for(let cy=y0;cy<=y1;cy++)for(let j=head[((cx&GM)<<GB)|(cy&GM)];j>=0;j=nxt[j]){const o=mem[j],dx=o.x-x,dy=o.y-y,d2=dx*dx+dy*dy;if(d2<=r2&&fn(o,d2)===true)return}
}
function nearest(x,y,r,pred){let b=null,bd=r*r+1e-9;near(x,y,r,(o,d2)=>{if(d2<bd&&(!pred||pred(o))){bd=d2;b=o}});return b}
function count(x,y,r,t){let n=0;near(x,y,r,o=>{if(t===undefined||o.t===t)n++});return n}
F.near=near;F.nearest=nearest;

const C=m=>m.myCrowd||(m.myCrowd={vx:0,vy:0,q:0,qs:-1,sl:null,slw:null,hold:0,rank:undefined,dd:undefined,bent:undefined});
F.season(C({}));
const oth=(d,m)=>d.a===m?d.b:d.a;
const hurtc=m=>!!(m.clip&&(m.clip.down||m.clip.weak));
const two=m=>F.kindOf(m)==='two';
const master=m=>Ranks.master(m);
const ST={moved:0,bent:0,flank:0,queue:0,lane:0,ms:0,n:0};
let tk=0;

/* ---------- avoidance ---------- */
const NB=10,nx=new Float32Array(NB),ny=new Float32Array(NB),nvx=new Float32Array(NB),nvy=new Float32Array(NB),nR=new Float32Array(NB);
const AN=[0,.4,-.4,.85,-.85,1.4,-1.4],AS=[1,.5];
const H=1.4;
/* lim: the cost already beaten; every term adds, so stop there */
function pen(vx,vy,k,lim){let c=0;
  for(let i=0;i<k;i++){
    const px=nx[i],py=ny[i],R=nR[i],ux=vx-nvx[i],uy=vy-nvy[i],uu=ux*ux+uy*uy,pl=hyp(px,py);
    let t=uu>1e-6?(px*ux+py*uy)/uu:0;if(t<0)t=0;else if(t>H)t=H;
    const dm=hyp(px-ux*t,py-uy*t);
    if(dm<R)c+=3.2*(R-dm)/R/(.35+t);
    if(pl<R)c+=2.5*(R-pl)/R+Math.max(0,(px*ux+py*uy)/pl)*1.5;
    if(c>=lim)return c}
  return c}
function avoid(m,dt,rad){
  const b=m.bd,c=C(m),tg=b?b.tg:null;
  const dx=m.tx-m.x,dy=m.ty-m.y,d=hyp(dx,dy);
  const cap=(m.run||(m.fight?2.1:1.45))*(1+m.q.spd);
  let v0x=0,v0y=0;if(d>.015){const s=Math.min(d*5,cap);v0x=dx/d*s;v0y=dy/d*s}
  const v0=hyp(v0x,v0y);
  /* gather neighbours */
  let k=0;const r2=rad*rad,ri=two(m)?.55:.4;
  const x0=Math.floor((m.x-rad)/CELL),x1=Math.floor((m.x+rad)/CELL),y0=Math.floor((m.y-rad)/CELL),y1=Math.floor((m.y+rad)/CELL);
  for(let cx=x0;cx<=x1&&k<NB;cx++)for(let cy=y0;cy<=y1&&k<NB;cy++)for(let j=head[((cx&GM)<<GB)|(cy&GM)];j>=0&&k<NB;j=nxt[j]){
    const o=mem[j];if(o===m||o===tg)continue;const ex=o.x-m.x,ey=o.y-m.y,e2=ex*ex+ey*ey;if(e2>r2||e2<1e-6)continue;
    if(v0>.05&&e2>1.2&&ex*v0x+ey*v0y<0)continue;/* behind him and not close: no concern */
    if(m.duel&&o===oth(m.duel,m))continue;
    let R=ri+(two(o)?.55:.4)+.04;if(o.t!==m.t){R-=.08;if(o.bd&&master(o)&&b&&!master(m)&&(!tg||o!==tg))R=3.0}
    nx[k]=ex;ny[k]=ey;nvx[k]=o.duel||o.clip&&!o.clip.soft&&!o.clip.guarding?0:o.vx||0;nvy[k]=o.duel||o.clip&&!o.clip.soft&&!o.clip.guarding?0:o.vy||0;nR[k]=R;k++}
  if(!k){c.vx=v0x;c.vy=v0y;return false}
  if(v0>.05&&pen(v0x,v0y,k,.02)<.02){c.vx=v0x;c.vy=v0y;return false}
  /* pick the velocity */
  let best=1e9,bx=v0x,by=v0y;const base=Math.atan2(v0y,v0x),sp0=v0>.05?v0:Math.min(cap,1.2)*.0;
  const nS=v0>.05?2:1,nA=v0>.05?7:1;
  for(let si=0;si<nS;si++){const sp=v0*AS[si];
    for(let ai=0;ai<nA;ai++){
      const a=base+AN[ai],vx=cos(a)*sp,vy=sin(a)*sp;
      let cost=hyp(vx-v0x,vy-v0y)+.45*hyp(vx-c.vx,vy-c.vy)+(AN[ai]>0?.0:.05*Math.abs(AN[ai]));
      if(cost>=best)continue;cost+=pen(vx,vy,k,best-cost);
      if(cost<best){best=cost;bx=vx;by=vy}}}
  c.vx=bx;c.vy=by;
  const moved=hyp(bx-v0x,by-v0y)>.12;
  if(moved){m.tx=m.x+bx*.2;m.ty=m.y+by*.2;ST.bent++}
  return moved;
}

/* ---------- melee slots ---------- */
const FA2=1.9,FA=1.05,FR=1.5;/* flank slot: 60 degrees from the line, 1.5 m from the enemy */
let nt=null,nr=0;
function near3(e){let n=0;near(e.x,e.y,3.2,o=>{if(o.t===e.t&&o!==e&&++n>=2)return true});return n>=2}
function slots(men,T,BS){
  for(let n=0;n<men.length;n++){const m=men[n];
    if(m.dead||m.routed||!m.bd||m.see||m.shoots||m.duel)continue;const b=m.bd;if(b.go>BS.t||b.bbp&&BS.t<b.bbT)continue;
    if(m.clip&&!m.clip.soft&&!m.clip.guarding)continue;
    const p=m.pr;if(p&&(p.hu>T||p.help))continue;
    const tg=b.tg;if(!tg||tg.dead||!tg.duel)continue;
    const f=oth(tg.duel,tg);if(!f||f.t!==m.t||f.dead||f===m)continue;
    const ex=f.x-tg.x,ey=f.y-tg.y,l=hyp(ex,ey)||1,ux=ex/l,uy=ey/l;
    if(b.role==='flank'&&!OFFF.flank){
      const s=b.side||1,r=Math.max(1.35,Math.min(2,F.reachOf(m)*.9+.1));
      /* with his own line beside him the enemy is taken from the side; alone, he is wrapped from behind */
      const fa=b.slot===2?PI*.94:near3(tg)?FA:FA2;/* the third man on a master goes behind him, not into the second man's place */
      m.tx=tg.x+ux*r*cos(fa)-uy*s*r*sin(fa);m.ty=tg.y+uy*r*cos(fa)+ux*s*r*sin(fa);ST.flank++}
    else if(b.role==='wait'&&!OFFF.queue){
      const cf=C(f);if(cf.qs!==tk){cf.qs=tk;cf.q=0}
      const q=cf.q++,rank=1+(q>>1)%3,s=q&1?1:-1;
      const back=1.4+1.0*(rank-1),lat=.85+.15*(rank-1);
      m.tx=f.x+ux*back-uy*s*lat;m.ty=f.y+uy*back+ux*s*lat;m.run=2.4;m.hh=Math.atan2(tg.y-m.y,tg.x-m.x);ST.queue++}
  }
}

/* ---------- places in the line: press.js spaces a big side .95 m, which is shoulder to shoulder; open it to the width of a pair ---------- */
const grp=[[[],[]],[[],[]]];
function respace(men,BS){
  /* ranks: once, when the lines are set, the nearer half of a big side is the front rank, the rest the rear rank */
  if(!BS.cr&&self.CROWDRANKS){BS.cr=1;const E=[[0,0,0],[0,0,0]];
    for(const m of men)if(!m.dead&&m.bd&&!m.shoots&&!m.see){const e=E[m.t];e[0]+=m.x;e[1]+=m.y;e[2]++}
    for(let t=0;t<2;t++){const o=E[1-t],on=o[2]||1,L=[];for(const m of men)if(!m.dead&&m.bd&&!m.shoots&&!m.see&&m.t===t)L.push(m);
      if(L.length<=8){for(const m of L)C(m).rank=0;continue}
      for(const m of L)m.myCrowd=C(m),m.myCrowd.dd=hyp(m.x-o[0]/on,m.y-o[1]/on);
      L.sort((p,q)=>p.myCrowd.dd-q.myCrowd.dd);const h=Math.ceil(L.length/2);L.forEach((m,i)=>m.myCrowd.rank=i<h?0:1)}}
  let ch=false;
  for(const m of men){const p=m.pr;if(!m.dead&&p&&p.sl!==undefined&&m.bd&&C(m).slw!==p.sl){ch=true;break}}
  if(!ch)return;
  for(let t=0;t<2;t++)for(let r=0;r<2;r++)grp[t][r].length=0;
  let n=[0,0];
  for(const m of men){const p=m.pr;if(m.dead||!p||p.sl===undefined||!m.bd||m.shoots||m.see)continue;n[m.t]++;grp[m.t][C(m).rank===1?1:0].push(m)}
  for(let t=0;t<2;t++){
    const L=grp[t][0].concat(grp[t][1]),k=L.length;if(!k)continue;
    if(n[t]<=8){for(const m of L)C(m).slw=m.pr.sl;continue}
    L.sort((a,b)=>a.pr.lam-b.pr.lam);let mid=0;for(const m of L)mid+=m.pr.lam;mid/=k;
    L.forEach((m,i)=>{m.pr.sl=mid+(i-(k-1)/2)*SLK*.95;C(m).slw=m.pr.sl})}
}
const SLK=self.CROWDSLK||1.4,CAPN=self.CROWDCAPN||999;
/* ---------- lanes: pairs keep room beside each other and the front stays straight ---------- */
const lane=[];
const PAIRD=self.CROWDPD||1.9;
/* two pairs whose lines of fight cross: in a quiet moment for all four the men take the one in front of them instead */
const calm=d=>d.age>.8&&!d.q&&!F.busy(d.a)&&!F.busy(d.b)&&!F.orders?.player(d.a)&&!F.orders?.player(d.b);
const turn=(p,q,r)=>(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x);
function uncross(){for(let i=0;i<lane.length;i++){const p=lane[i];if(!calm(p))continue;
  for(let j=i+1;j<lane.length;j++){const q=lane[j],dx=q.cx-p.cx,dy=q.cy-p.cy;if(dx*dx+dy*dy>9||!calm(q))continue;
    const a=p.a.t?p.b:p.a,b=p.a.t?p.a:p.b,c=q.a.t?q.b:q.a,e=q.a.t?q.a:q.b;
    if(turn(a,b,c)*turn(a,b,e)>=0||turn(c,e,a)*turn(c,e,b)>=0||F.gap(a,e)>3.4||F.gap(c,b)>3.4)continue;
    F.unpair(p);F.unpair(q);lane.splice(j,1);lane.splice(i,1);lane.push(F.pair(a,e),F.pair(c,b));a.bd.tg=e;e.bd.tg=a;c.bd.tg=b;b.bd.tg=c;ST.uncross=(ST.uncross||0)+1;return}}}
function lanes(dt,BS){
  lane.length=0;
  for(const d of F.duels){const a=d.a,b=d.b;if(!a.bd||a.dead||b.dead||d.cho||a.lk||a.see)continue;lane.push(d)}
  if(tk%10===0)uncross();
  const k=Math.min(1,dt*5),n=lane.length;
  for(let i=0;i<n;i++){const p=lane[i];
    for(let j=i+1;j<n;j++){const q=lane[j];let dx=q.cx-p.cx,dy=q.cy-p.cy;const d2=dx*dx+dy*dy;if(d2>=PAIRD*PAIRD)continue;
      let d=sqrt(d2);if(d<.01){dx=BS.px;dy=BS.py;d=1}else{dx/=d;dy/=d}
      /* push mostly along the line, a little along the axis */
      const lat=dx*BS.px+dy*BS.py,ax=dx*BS.ux+dy*BS.uy,w=Math.min(1,Math.abs(lat)*1.2+.3);
      const s=(PAIRD-d)*.5*k;p.cx-=dx*s;p.cy-=dy*s;q.cx+=dx*s;q.cy+=dy*s;ST.lane++}}
  /* straighten: a pair is drawn toward the axial place of the pairs beside it that stand at about the same depth */
  if(!OFFF.straight&&n>2){
    for(let i=0;i<n;i++){const p=lane[i];p.lam=p.cx*BS.px+p.cy*BS.py;p.uu=p.cx*BS.ux+p.cy*BS.uy}
    for(let i=0;i<n;i++){const p=lane[i];let s=0,w=0;
      for(let j=0;j<n;j++){if(j===i)continue;const q=lane[j],dl=Math.abs(q.lam-p.lam),du=q.uu-p.uu;if(dl<4&&Math.abs(du)<1.3){const ww=1/(1+dl);s+=du*ww;w+=ww}}
      p.sd=w?s/(w+1):0}
    /* and the whole line may not tilt: take out the slope of the fit */
    let ml=0,mu=0;for(const p of lane){ml+=p.lam;mu+=p.uu}ml/=n;mu/=n;let cv=0,vr=0;for(const p of lane){cv+=(p.lam-ml)*(p.uu-mu);vr+=(p.lam-ml)**2}
    const be=vr>6?cv/vr:0,tilt=Math.abs(be)>.04?be:0;
    for(let i=0;i<n;i++){const p=lane[i],mv=p.sd*Math.min(1,dt*1.2)-tilt*(p.lam-ml)*Math.min(1,dt*.9);p.cx+=BS.ux*mv;p.cy+=BS.uy*mv}}
}

let led=null;const steady=m=>{if(m!==led&&m.t===led.t&&m.morale<1&&(m.bd||m.c!==undefined)&&m.steadied!==tk){m.steadied=tk;F.orders.rally(m,.015)}};
const old=PLUG.tick;
PLUG.tick=(dt,men,T)=>{
  if(old)old(dt,men,T);
  const q0=self.CROWDTIME?performance.now():0;
  try{
    tk++;const qb=q0?performance.now():0;build(men);if(q0)ST.msb=(ST.msb||0)+performance.now()-qb;
    const md=F.mode,BS=Band.live();
    if(BS&&(md==='band'||md==='skirmish'||md==='alone'||md==='shoot')){if(!OFFF.respace)respace(men,BS);slots(men,T,BS);if(!OFFF.lane)lanes(dt,BS)}
    if(F.orders&&md!=='battle')for(const m of men)if(m.bd)F.orders.position(m);
    if(!OFFF.avoid)for(let n=0;n<men.length;n++){const m=men[n];
      if(m.dead||m.see||m.duel||m.hero===undefined&&0)continue;
      const c=m.clip;if(c&&!c.soft&&!c.guarding&&!c.locked)continue;
      if(md==='battle'&&!m.run)continue;
      if(!m.run&&hyp(m.tx-m.x,m.ty-m.y)<.12&&!(BS&&m.bd&&m.bd.go<=BS.t))continue;
      ST.moved++;
      /* in the 500-man battle every second man steers each step and keeps his last bend in between */
      if(md==='battle'&&((n+tk)&1)){const q=C(m);if(q.bent){m.tx=m.x+q.vx*.2;m.ty=m.y+q.vy*.2}continue}
      C(m).bent=avoid(m,dt,2.0)}
    /* an officer or a legend steadies the men about him: ask from the few leaders, not from every shaken man */
    if(F.orders&&tk%12===0)for(const e of men)if((e.officer||e.st===2)&&!e.dead&&!e.routed&&!e.see&&!e.maim){led=e;near(e.x,e.y,5,steady)}
  }catch(e){if(self.CROWDDBG)console.error(e)}
  if(q0){ST.ms+=performance.now()-q0;ST.n++}
};
/* flank cap (read by Band.tick): a man in a big line takes one flanker, not two; small bands and the last man keep the old rule */
F.crowdCap=(m,c0,c1)=>!OFFF.cap&&(m.t?c1:c0)>=CAPN?1:0;
F.crowd={near,nearest,count,ST};
})();
