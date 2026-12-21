/* Band: group tactics for small fights (3..20 a side). Runs before the engine moves anyone each frame.
   It only sets targets (tx,ty,hh,run), pairs and unpairs duels, nudges duel centres, and fires flank blows. */
const Band=(()=>{
const F=Fight,PI=Math.PI,hyp=Math.hypot,at2=Math.atan2,cos=Math.cos,sin=Math.sin,sqrt=Math.sqrt;
const R=()=>F.R(),rr=(a,b)=>F.rr(a,b),cl=(x,a,b)=>x<a?a:x>b?b:x;
const gap=(a,b)=>hyp(a.x-b.x,a.y-b.y);
const hl=m=>!!(m.clip&&(m.clip.down||m.clip.weak));
const two=m=>F.kindOf(m)==='two';
const oth=(d,m)=>d.a===m?d.b:d.a;
const newB=(ph=rr(0,6))=>({tg:null,tgT:-9,role:'',nx:0,side:0,rt:0,fell:0,go:0,att:0,ex:0,xl:[null,null],lastX:null,wn:0,pur:0,l:0,dp:0,sp:2,res:null,swap:null,resT:0,swapT:0,fchk:0,fx:0,fy:0,fEnd:0,restT:0,rest0:0,heal:0,bbp:null,bbT:0,bbs:0,bax:0,bay:1,bmx:0,bmy:0,bbL:-9,bbQ:0,bbR:-9,ang:0,angT:0,hx:0,hy:0,beat:0,bAt:0,sur:-99,ch:-1,ph,pa:0,slot:undefined,resBy:undefined});F.season(newB(0));
const cap=e=>e.bd.cap;
const stub=m=>m.tr&&m.tr.includes('stubborn');
const runC=m=>3.0+.4*cl(m.q.agg,.5,1.6);

function say(S,s,p){const t=S.t;if(t-S.ln>=1.5){F.note(s);S.ln=t;S.q=null}else if(!S.q||p>=S.q.p)S.q={s,p,e:t+2.6}}

function start(S,men){
  S.t=0;S.ph=0;S.ln=-9;S.q=null;S.rt=0;S.bbt=0;S.pt=0;S.adv=0;S.done=0;S.lm=[0,0];S.k=0;
  if(F.hooks.say&&!S.wrap){const o=F.hooks.say;S.wrap=1;F.hooks.say=x=>{S.ln=S.t;o(x)}}
  S.st={resc:0,fall:0,bb:0,fl:new Set(),strikes:0,sur:0};S.L=[[],[]];S.all=[];
  const T=[[],[]],c=[{x:0,y:0},{x:0,y:0}];
  for(const m of men)if(!m.dead){T[m.t].push(m);c[m.t].x+=m.x;c[m.t].y+=m.y}
  for(let t=0;t<2;t++){const n=T[t].length||1;c[t].x/=n;c[t].y/=n}
  let ux=c[1].x-c[0].x,uy=c[1].y-c[0].y;const l=hyp(ux,uy)||1;ux/=l;uy/=l;if(l<.01){ux=1;uy=0}
  S.c=c;S.ux=ux;S.uy=uy;S.px=-uy;S.py=ux;
  F.orders?.setup(S,men);
  for(let t=0;t<2;t++){const a=T[t],n=a.length;for(const m of a){m.bd=newB();m.fight=true;m.bd.lat=(m.x-c[t].x)*S.px+(m.y-c[t].y)*S.py}
    a.sort((p,q)=>p.bd.lat-q.bd.lat);const rk=n>8,cols=rk?Math.ceil(n/2):n;
    a.forEach((m,i)=>{const b=m.bd,col=rk?i>>1:i,r=rk?i&1:0;b.l=(col-(cols-1)/2)*1.75+(rk&&r?.8:0);b.dp=rr(-.5,.3)-r*1.7;b.sp=rr(1.8,2.3)})}
}

/* ---- opening ---- */
function opening(dt,S,all,L){
  const ph=S.ph;
  if(ph===0){
    S.adv+=1.3*dt;
    for(const m of all){const b=m.bd,f=m.t?-1:1,c=S.c[m.t];
      m.tx=c.x+S.ux*f*(S.adv+b.dp)+S.px*b.l+Math.sin(S.t*.9+b.ph)*.12;m.ty=c.y+S.uy*f*(S.adv+b.dp)+S.py*b.l;m.run=b.sp;m.hh=at2(S.uy*f,S.ux*f)}
    let mn=1e9;const A=L[0],B=L[1];for(const a of A)for(const b of B){const d=gap(a,b);if(d<mn)mn=d}
    if(mn<6.3){S.ph=1;S.pt=0;S.bt=rr(1.5,2.3);for(const m of all){const b=m.bd;b.hx=m.x;b.hy=m.y;b.beat=0;b.bAt=rr(.1,S.bt-.5);m.run=0;m.hh=at2(S.uy*(m.t?-1:1),S.ux*(m.t?-1:1))}
      say(S,'The lines halt and the shields begin to beat.',2)}
  }else{
    S.pt+=dt;
    for(const m of all){const b=m.bd;m.tx=b.hx;m.ty=b.hy;m.run=0;
      if(!b.beat&&S.pt>=b.bAt&&!m.clip){b.beat=1;if(R()<.55)F.cheer(m);else F.play(m,'taunt',F.one(F.TAUNT),{soft:1})}}
    if(S.pt>=S.bt){S.ph=2;for(const m of all){const b=m.bd;b.go=S.t+cl(.9-(m.q.agg-1),0,2.2)*rr(.7,1.2)+.3*m.q.timid;b.role=''}}
  }
}

/* ---- scoring a target ---- */
function score(m,e,S){
  const b=m.bd,g=e.bd;let s=gap(m,e);
  if(S.wide)s+=.7*Math.abs((e.x-m.x)*S.px+(e.y-m.y)*S.py);/* in a line the man straight ahead is his, not one across his neighbour */
  if(e.duel){const p=oth(e.duel,e);const own=b.tg===e&&b.role==='flank'?1:0;
    if(g.ex-own>=g.cap)s+=40;else s+=1.2+(g.ex-own)*2.2;
    const th=(1-p.hp/p.max)*2.5+(p.bd.att>=2?1.5:0)+(hl(p)?2:0);s-=th*(1+.5*m.q.loyal)}
  else s+=(g.pur-(b.tg===e?1:0))*2.4;
  if(b.tg===e)s-=2;if(!m.t&&F.orders?.order==='Focus Archers'&&e.shoots)s-=16;
  return s}

/* ---- extras ---- */
function flankStep(m,tg,S){
  const b=m.bd,g=tg.bd,t=S.t;
  if(!b.side){let o=0;for(let i=0;i<2&&i<g.ex;i++){const x=g.xl[i];if(x&&x!==m&&x.bd.side)o=x.bd.side}
    b.side=o?-o:((cos(tg.h)*(m.y-tg.y)-sin(tg.h)*(m.x-tg.x))>=0?1:-1)}
  else if(g.ex>1&&g.xl[0]!==m){const o=g.xl[0];if(o&&o.bd.side===b.side)b.side=-b.side}
  const r=cl(F.reachOf(m)*.95+.1,1.5,2.1)+(m.awe>F.T?.9:0)+(Ranks.green(m)&&Ranks.master(tg)?.22:0),a=tg.h+(b.slot===2?PI+.25*b.side:b.side*1.9),sh=sin(t*1.3+b.ph)*.5;
  m.tx=tg.x+cos(a)*r+cos(a+PI/2)*sh;m.ty=tg.y+sin(a)*r+sin(a+PI/2)*sh;
  const d=gap(m,tg);m.run=d>3?3.2:2.4;m.hh=at2(tg.y-m.y,tg.x-m.x);
  if(t>=b.nx&&!(m.awe>F.T)&&d<=F.reachOf(m)+.35&&d>=.85&&!F.busy(m)&&!hl(m)&&F.busy(tg)&&(g.lastX!==m||g.ex<2)){
    F.attack(m,tg,{flank:1});b.nx=t+rr(.8,2.0)*(Ranks.master(tg)&&Ranks.green(m)?2.2:1);g.lastX=m;S.st.fl.add(m);S.st.strikes++}
}
function waitStep(m,tg,S,own){
  const b=m.bd,g=tg.bd,t=S.t;let a;
  if(g.cap!==2){const k=Math.max(3,own.length+1);a=t*.15+g.wn*(2*PI/k)+g.ph}
  else{if(t>b.angT){b.angT=t+rr(1.5,2.6);b.ang=at2(m.y-tg.y,m.x-tg.x)+rr(-.5,.5)}a=b.ang}
  g.wn++;
  m.tx=tg.x+cos(a)*3.3;m.ty=tg.y+sin(a)*3.3;m.run=2;m.hh=at2(tg.y-m.y,tg.x-m.x)}

/* ---- rescue and falling back ---- */
function clearR(m){const b=m.bd;if(b.role==='rescue')b.role='';b.res=null;b.swap=null}
function beginFall(f,S,s){
  const b=f.bd;b.role='fall';b.fell=1;b.tg=null;b.swap=null;S.st.fall++;
  const foes=S.L[1-f.t],own=S.L[f.t];let cx=0,cy=0,n=0;
  for(const e of foes)if(gap(e,f)<10){cx+=e.x;cy+=e.y;n++}
  if(!n){for(const e of foes){cx+=e.x;cy+=e.y;n++}}
  cx/=n;cy/=n;let wx=f.x-cx,wy=f.y-cy;const l=hyp(wx,wy)||1;wx/=l;wy/=l;
  let far=0;for(const o of own)if(o!==f&&gap(o,f)<10){const p=(o.x-f.x)*wx+(o.y-f.y)*wy;if(p>far)far=p}
  const d=cl(far+2.5,3.5,8);b.fx=f.x+wx*d;b.fy=f.y+wy*d;b.fEnd=S.t+5;
  say(S,s?`${f.name} falls back and ${s.name} steps in.`:`${f.name} falls back.`,4)}
function nearFoe(m,foes){let b=null,bd=1e9;for(const e of foes){const d=gap(m,e);if(d<bd){bd=d;b=e}}return b}
function fallStep(m,S,foes){
  const b=m.bd,t=S.t,e=nearFoe(m,foes);
  if(e)m.hh=at2(e.y-m.y,e.x-m.x);
  m.tx=b.fx;m.ty=b.fy;m.run=2.3;
  if(hyp(b.fx-m.x,b.fy-m.y)<.6||t>b.fEnd){b.role='rest';b.rest0=t;b.restT=t+rr(3,5);b.heal=.15*m.max/(b.restT-t);m.tx=m.x;m.ty=m.y;m.run=0}}
function restStep(m,S,foes){
  const b=m.bd,t=S.t,e=nearFoe(m,foes);
  if(e)m.hh=at2(e.y-m.y,e.x-m.x);
  m.tx=b.fx;m.ty=b.fy;m.run=1.2;
  if(!m.clip)F.play(m,'breathe',[[.4,{lean:.38,hip:[0,-.04,.84],hp:-.15,hr:[.34,.16,.86]},0],[1.1,{lean:.30,hip:[0,-.04,.86],hp:-.2},0],[1.5,{},0]],{soft:1});
  m.hp=Math.min(m.max,m.hp+b.heal*dtOf);
  if(t>=b.restT){b.role='';b.tg=null;b.rt=0}}
let dtOf=1/60;
function rescueStep(m,S){
  const b=m.bd,t=S.t,e=b.tg,f=b.res,sw=b.swap;
  if(!e||e.dead||t>b.resT||(f&&f.dead)){if(sw&&sw.bd.swap===m)sw.bd.swap=null;clearR(m);return false}
  const d=gap(m,e);m.hh=at2(e.y-m.y,e.x-m.x);
  if(d<2.9){let ok=false;
    if(!e.duel)ok=true;
    else{const p=oth(e.duel,e);
      if(sw||(p===f&&(hl(f)||f.hp<f.max*.4||f.bd.att>=2)))ok=true;
      else{clearR(m);b.tg=e;b.role='';return false}}
    if(ok){if(e.duel)F.unpair(e.duel);F.pair(m,e);
      if(sw){beginFall(sw,S,m)}else{S.st.resc++}
      b.role='duel';b.res=null;b.swap=null;b.tg=e;m.run=0;return true}}
  const k=d>0?1.8/d:0;m.tx=e.x+(m.x-e.x)*k;m.ty=e.y+(m.y-e.y)*k;m.run=3.6;return true}

function findRescues(S){
  const t=S.t;
  for(let tm=0;tm<2;tm++){const own=S.L[tm],foes=S.L[1-tm];
    for(const f of own){const fb=f.bd;
      if(fb.role==='fall'||fb.role==='rest')continue;
      const need=(f.clip&&(f.clip.down||f.clip.name==='kneel'))||(fb.att>=2&&(f.hp<f.max/3||f.morale<.32));
      if(!need)continue;
      if(fb.resBy&&!fb.resBy.dead&&fb.resBy.bd.role==='rescue'&&fb.resBy.bd.res===f)continue;
      let r=null,rs=1e9;
      for(const c of own){if(c===f||c.duel||hl(c))continue;const cb=c.bd,ro=cb.role;if(ro!==''&&ro!=='flank'&&ro!=='wait')continue;if(t<cb.go)continue;
        const d=gap(c,f),lim=6.5+6*c.q.loyal;if(d>lim)continue;const s=d/(1+c.q.loyal);if(s<rs){rs=s;r=c}}
      if(!r)continue;
      let a=null,ad=1e9;
      for(const e of foes){const hit=(e.duel&&oth(e.duel,e)===f)||(!e.duel&&e.bd.role==='flank'&&e.bd.tg===f);if(!hit)continue;const d=gap(e,r);if(d<ad){ad=d;a=e}}
      if(!a)continue;
      const rb=r.bd;rb.role='rescue';rb.tg=a;rb.res=f;rb.swap=null;rb.resT=t+6;fb.resBy=r;
      say(S,`${r.name} runs to help ${f.name}.`,5)}}
}
function checkFall(m,S,own){
  const b=m.bd,t=S.t;
  if(b.swap){const s=b.swap;if(s.dead||s.bd.swap!==m||t>b.swapT){b.swap=null;b.fchk=t+1.5}else return}
  if(b.fell||m.awake||stub(m)||t<b.fchk)return;
  b.fchk=t+.3;
  if(m.hp>(.30+.12*m.q.timid)*m.max)return;
  let s=null,sd=10;
  for(const c of own){if(c===m||c.duel||c.shoots||hl(c)||c.dead)continue;const ro=c.bd.role;if(ro!==''&&ro!=='flank'&&ro!=='wait')continue;if(S.t<c.bd.go)continue;const d=gap(c,m);if(d<sd){sd=d;s=c}}
  if(!s)return;
  const e=oth(m.duel,m),sb=s.bd;sb.role='rescue';sb.tg=e;sb.swap=m;sb.res=m;sb.resT=t+5;b.swap=s;b.swapT=t+6}

/* ---- back to back ---- */
function detectBB(S){
  const t=S.t;
  for(let tm=0;tm<2;tm++){const own=S.L[tm],foes=S.L[1-tm];
    for(const m of own){const b=m.bd;if(b.bbR===t)continue;const ro=b.role;if(ro==='fall'||ro==='rest'||ro==='rescue'||hl(m))continue;
      let f=null,fd=2.4;for(const c of own){if(c===m||hl(c))continue;const cr=c.bd.role;if(cr==='fall'||cr==='rest'||cr==='rescue')continue;const d=gap(c,m);if(d<fd){fd=d;f=c}}
      if(!f)continue;
      const mx=(m.x+f.x)/2,my=(m.y+f.y)/2;let E=0,Fc=0;
      for(const e of foes)if(hyp(e.x-mx,e.y-my)<4.6)E++;
      for(const c of own)if(hyp(c.x-mx,c.y-my)<5.5)Fc++;
      if(Fc!==2||E<3)continue;
      /* nobody comes at them (a held line stays in its place): after a few seconds they go forward instead of standing there for good */
      const fb=f.bd;if(m.duel||f.duel||!(t-b.bbL<2))b.bbQ=t;b.bbL=fb.bbL=t;fb.bbQ=b.bbQ;if(t-b.bbQ>3.5)continue;
      let A=null,ad=1e9;for(const e of foes){const d=hyp(e.x-mx,e.y-my);if(d<ad&&d<6){ad=d;A=e}}
      if(!A)continue;
      let B2=null,bd=0;for(const e of foes){if(e===A)continue;const d=gap(e,A);if(hyp(e.x-mx,e.y-my)<6&&d>bd){bd=d;B2=e}}
      let ax,ay;if(B2&&bd>1.5){ax=B2.x-A.x;ay=B2.y-A.y}else{ax=-(A.y-my);ay=A.x-mx}
      const l=hyp(ax,ay)||1;ax/=l;ay/=l;
      const fresh=b.bbp!==f||t>b.bbT;
      const s=(m.x-mx)*ax+(m.y-my)*ay>=0?1:-1;
      for(const[x,sg]of[[m,s],[f,-s]]){const xb=x.bd;xb.bbp=x===m?f:m;xb.bbT=t+1.6;xb.bbs=sg;xb.bax=ax;xb.bay=ay;xb.bmx=mx;xb.bmy=my;xb.bbR=t}
      if(fresh){S.st.bb++;say(S,`${m.name} and ${f.name} stand back to back.`,3)}}}
}
function bbSpot(m){const b=m.bd;return[b.bmx+b.bax*b.bbs*.32,b.bmy+b.bay*b.bbs*.32]}

/* ---- one man's decision ---- */
function seek(m,S,foes,own){
  const b=m.bd,t=S.t;let tg=b.tg;
  if(tg&&tg.routed&&!tg.dead){/* he turned his back: one cut after him if he is still in reach, but nobody leaves the fight to run him down */
    b.tg=null;if(!F.busy(m)&&!(m.morale<.4)&&gap(m,tg)<F.reachOf(m)+.7&&R()<.7){m.hh=at2(tg.y-m.y,tg.x-m.x);F.attack(m,tg,{quick:1,flank:1});S.st.part=(S.st.part||0)+1;return}
    tg=null}
  if(!tg||tg.dead||(t>=b.rt&&t-b.tgT>1)){
    b.rt=t+rr(.3,.6);let best=null,bs=1e9;
    for(const e of foes){const s=score(m,e,S);if(s<bs){bs=s;best=e}}
    if(best&&best!==tg){if(b.role==='flank'||b.role==='wait')b.role='';b.tg=tg=best;b.tgT=t;b.side=0;if(!best.duel)best.bd.pur++}
  }
  if(!tg||tg.routed){b.tg=null;return}
  const d=gap(m,tg);m.hh=at2(tg.y-m.y,tg.x-m.x);
  if(!tg.duel){
    if(b.role==='flank'||b.role==='wait')b.role='';
    if(d<2.9){F.pair(m,tg);b.role='duel';m.run=0;return}
    const k=d>0?1.8/d:0;m.tx=tg.x+(m.x-tg.x)*k;m.ty=tg.y+(m.y-tg.y)*k;m.run=d>4?runC(m):0;
  }else{
    const g=tg.bd;
    if(b.role!=='flank'){if(g.ex<g.cap){b.role='flank';b.side=0;b.slot=g.ex;if(g.ex<2)g.xl[g.ex]=m;g.ex++;g.att++}else b.role='wait'}
    if(b.role==='flank')flankStep(m,tg,S);else waitStep(m,tg,S,own)}
}
function act(m,S,foes,own,dt){
  const b=m.bd,t=S.t;
  if(F.orders?.player(m)||m.shoots&&!m.side&&!m.duel)return;
  if(t<b.go){m.tx=b.hx;m.ty=b.hy;m.run=0;return}
  if(m.duel){
    m.duel.tempo=S.tempo||1.5;b.role='duel';m.run=0;b.tg=oth(m.duel,m);
    if(b.bbp&&t<b.bbT){const sp=bbSpot(m),d=m.duel,k=Math.min(1,dt*2)*.5;d.cx+=(sp[0]-m.x)*k;d.cy+=(sp[1]-m.y)*k}
    checkFall(m,S,own);return}
  if(b.role==='duel')b.role='';
  if(hl(m)){if(b.role==='rescue'){if(b.swap&&b.swap.bd.swap===m)b.swap.bd.swap=null;clearR(m)}return}
  const ro=b.role;
  if(ro==='fall')return fallStep(m,S,foes);
  if(ro==='rest')return restStep(m,S,foes);
  if(ro==='rescue'&&rescueStep(m,S))return;
  if(b.bbp&&t<b.bbT){const sp=bbSpot(m);m.tx=sp[0];m.ty=sp[1];m.run=2.6;m.hh=b.bbs>0?at2(b.bay,b.bax):at2(-b.bay,-b.bax);return}
  seek(m,S,foes,own)
}

/* ---- keep men apart ---- */
function separate(all,dt,t){
  const k0=Math.min(1,dt*30),n=all.length;
  for(let i=0;i<n;i++){const a=all[i];
    for(let j=i+1;j<n;j++){const b=all[j];
      if(a.duel&&a.duel===b.duel)continue;
      let dx=a.x-b.x,dy=a.y-b.y;const d2=dx*dx+dy*dy;if(d2>1.69)continue;
      let sep=.8;
      if(a.t===b.t&&(two(a)||two(b)))sep=1.3;
      if(a.bd.bbp===b&&t<a.bd.bbT)sep=.6;
      if(d2>=sep*sep)continue;
      let d=sqrt(d2);if(d<.01){dx=(i&1?1:-1)*.01;dy=.005;d=.011}
      const k=d<.62?1:k0,ov=sep-d,nx=dx/d,ny=dy/d,wa=hl(a)?0:1,wb=hl(b)?0:1,s=wa+wb;if(!s)continue;
      const pa=ov*wa/s*k,pb=ov*wb/s*k;
      a.x+=nx*pa;a.y+=ny*pa;b.x-=nx*pb;b.y-=ny*pb;
      if(a.duel){a.duel.cx+=nx*pa;a.duel.cy+=ny*pa}
      if(b.duel){b.duel.cx-=nx*pb;b.duel.cy-=ny*pb}}}
}

function tick(dt,men,S){
  if(!S.st)start(S,men);
  dtOf=dt;const t=S.t+=dt;cur=S;seen=F.T;
  const L=S.L,all=S.all,L0=L[0],L1=L[1];L0.length=L1.length=all.length=0;
  for(let i=0;i<men.length;i++){const m=men[i];if(m.dead||m.routed)continue;const b=m.bd||(m.bd=newB());(m.t?L1:L0).push(m);all.push(m);b.att=0;b.ex=0;b.pur=0;b.wn=0;b.cap=1}
  if(S.q&&t-S.ln>=1.5){if(t<S.q.e){F.note(S.q.s);S.ln=t}S.q=null}
  if(!L0.length||!L1.length){
    if(!S.done){S.done=1;for(const m of all){m.bd.ch=t+rr(.6,2.2);m.run=0;m.tx=m.x;m.ty=m.y}}
    for(const m of all){const b=m.bd;if(b.ch>0&&t>b.ch){b.ch=-1;if(R()<.6)F.cheer(m)}}
    return}
  if(S.ph<2){opening(dt,S,all,L);separate(all,dt,t);return}
  const c0=L0.length,c1=L1.length;
  /* cap on a target = 1 extra if he is the last of his side, else 2 */
  for(const m of all)m.bd.cap=(F.crowdCap&&F.crowdCap(m,c0,c1))||((m.t?c1:c0)===1?(Ranks.master(m)?3:1):2);/* CROWD PATCH */
  for(const m of all){const b=m.bd;if(m.duel)b.att++;else if(b.role==='flank'&&b.tg&&!b.tg.dead){const g=b.tg.bd;if(g.ex<2)g.xl[g.ex]=m;g.ex++;g.att++}else if(b.tg&&!b.tg.dead&&b.role!=='rescue'&&b.role!=='fall'&&b.role!=='rest')b.tg.bd.pur++}
  /* last man */
  for(let tm=0;tm<2;tm++){const n=L[tm].length,o=L[1-tm].length;if(n===1&&o>=2&&!S.lm[tm]){S.lm[tm]=1;const m=L[tm][0];m.q.agg*=1.15;m.q.def+=.03;say(S,`${m.name} is the last man standing.`,6)}}
  if((S.rt-=dt)<=0){S.rt=.2;findRescues(S)}
  if((S.bbt-=dt)<=0){S.bbt=.3;detectBB(S)}
  S.wide=c0>4&&c1>4;const n=all.length,k0=S.k++%n;
  for(let i=0;i<n;i++){const m=all[(i+k0)%n];act(m,S,L[1-m.t],L[m.t],dt)}
  for(const m of all){const b=m.bd;if(b.att>=3&&t-b.sur>10){b.sur=t;S.st.sur++;say(S,`${m.name} is surrounded.`,3)}}
  separate(all,dt,t);
}
/* the company fight going on right now, once the lines have met (press.js and crowd.js keep its shape), or null.
   Its times (go, bbT) are counted on S.t, which starts again with every round, not on Fight.T */
let cur=null,seen=-9;
const live=()=>cur&&cur.ph>=2&&F.T-seen>=0&&F.T-seen<.2?cur:null;
return{tick,start,live}})();
