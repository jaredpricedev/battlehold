/* press.js: how men fight as a group. Wraps PLUG.tick and PLUG.kill; sets only targets, duel centres and a few blows.
   5v5 and 20v20 (Band): hesitation, second rank behind a busy friend, room round a legend, ground given and taken, shield bashes,
   a surge when a man falls, a comrade pulled up.
   500 men: the whole grid slides and bends (ground given, gaps closed beside a hole, room round a legend), tired or hurt men
   are swapped with the second rank, a free man steps onto the flank of his neighbour's foe, new recruits hesitate. */
(()=>{
if(self.NOPRESS||(self.location&&/nopress/.test(location.search)))return;
const F=Fight,PLUG=F.PLUG,R=F.R,rr=F.rr,hyp=Math.hypot,cl=(x,a,b)=>x<a?a:x>b?b:x;
const OFFF=self.PRESSOFF||{};
const green=m=>Ranks.green(m),master=m=>Ranks.master(m);
const P=m=>m.pr||(m.pr={hu:0,hn:0,bs:0,gu:0,rt:0,sg:0,wv:0,fl:null,flT:0,help:null,helpT:0,hp:0,lam:undefined,sl:undefined});
F.season(P({}));
const pw=m=>m&&!m.dead?(m.hp/m.max)*(.55+.45*m.stam)*(.75+.5*m.skill)*(master(m)?1.35:1):0;
const oth=(d,m)=>d.a===m?d.b:d.a;
const hurtc=m=>!!(m.clip&&(m.clip.down||m.clip.weak));
const ST={swap:0,drag:0,flank:0,hes:0,bash:0,help:0,surge:0,ms:0,n:0};
const bash=(m,e)=>{if(F.busy(m)||F.busy(e)||!F.shieldy(m)||hurtc(e))return false;if(F.gap(m,e)>F.reachOf(m)+.55)return false;F.attack(m,e,{name:'bash'});ST.bash++;return true};

/* ================= 500 men ================= */
const LINE=-36,OFF=[.5,-.7,.3,.9,-.5],NF=8,N=40,slotX=(c,f)=>(c-2)*11.6+(f-3.5)*1.28;
const sy=new Float32Array(N),sx=new Float32Array(N),tsy=new Float32Array(N),tsx=new Float32Array(N),gr=new Float32Array(N),wv=new Float32Array(N),hole=new Float32Array(N),sg=new Float32Array(2*N),raw=new Float32Array(N);
const KEY=[[],[]];for(let t=0;t<2;t++)for(let i=0;i<N;i++)KEY[t][i]=t+'|'+(i>>3)+'|'+(i&7);
let acc=0,lastBattle=-1;
function resetBattle(){sy.fill(0);sx.fill(0);tsy.fill(0);tsx.fill(0);gr.fill(0);wv.fill(0);hole.fill(0);sg.fill(0)}

function bthink(S,T,dt){
  const files=S.files;
  for(let i=0;i<N;i++){
    const A=files[KEY[0][i]],B=files[KEY[1][i]];if(!A||!B)continue;
    const a=A[0],b=B[0];let pa=pw(a),pb=pw(b);if(!a)pa=.1;if(!b)pb=.1;
    let w=(pa-pb)/(pa+pb+.25)+sg[i]-sg[N+i];w=cl(w,-1,1);wv[i]=w;
    gr[i]=cl(gr[i]*(1-.03*dt)-w*.3*dt,-3,3);raw[i]=gr[i]-w*1.1;
    hole[i]=a&&b&&!a.duel&&!b.duel?1:0;
    sg[i]*=Math.exp(-dt/3.5);sg[N+i]*=Math.exp(-dt/3.5);
  }
  for(let pass=0;pass<2;pass++)for(let i=0;i<N;i++){const f=i&7,l=f?raw[i-1]:raw[i],r=f<7?raw[i+1]:raw[i];tsy[i]=.5*raw[i]+.25*(l+r)}
  for(let i=0;i<N;i++)raw[i]=tsy[i];for(let i=0;i<N;i++){const f=i&7,l=f?raw[i-1]:raw[i],r=f<7?raw[i+1]:raw[i];tsy[i]=.5*raw[i]+.25*(l+r)}
  /* lateral: close up beside a hole, open up round a legend */
  tsx.fill(0);
  for(let i=0;i<N;i++){const f=i&7;
    if(hole[i]){if(f>0)tsx[i-1]+=.5;if(f<7)tsx[i+1]-=.5}
    const A=files[KEY[0][i]][0],B=files[KEY[1][i]][0];
    if(A&&B&&(master(A)||master(B))&&(A.duel||B.duel)){if(f>0)tsx[i-1]-=.7;if(f<7)tsx[i+1]+=.7;if(f>1)tsx[i-2]-=.3;if(f<6)tsx[i+2]+=.3}}
  /* swaps with the second rank, ganging up, bashes */
  for(let t=0;t<2;t++)for(let i=0;i<N;i++){
    const L=files[KEY[t][i]],E=files[KEY[1-t][i]];
    /* the front man has run: the next one steps up at once, and the runner falls in at the back if he rallies.
       Every filled gap is two more men fighting (about 1 ms a step over the whole front), so only where the camera looks */
    if(L[0]&&L[0].routed&&!L[0].duel&&(!F.view||Math.abs(L[0].x-F.view.x)<8)){const k=L.findIndex(c=>!c.routed&&!c.dead&&!c.maim);if(k>0){const r=L.splice(0,k);L.push(...r);L[0].run=2.7;ST.fill=(ST.fill||0)+1}}
    const m=L[0];if(!m||m.dead)continue;const p=P(m);
    if(!m.duel&&!F.busy(m)){
      if(p.fl&&(p.fl.dead||T>p.flT))p.fl=null;
      if(!p.fl&&p.hu<=T){const f=i&7;let be=null,bd=3.7;
        for(const j of[f>0?i-1:-1,f<7?i+1:-1]){if(j<0)continue;const e=files[KEY[1-t][j]][0];if(!e||e.dead||!e.duel||hurtc(e))continue;const d=F.gap(m,e);if(d<bd){bd=d;be=e}}
        if(be){p.fl=be;p.flT=T+2.6}}}
    if(m.duel&&!F.busy(m)&&T>p.rt){
      const down=m.clip&&m.clip.down,weak=(m.hp<.34*m.max||m.stam<.16)&&!master(m)||m.hp<.2*m.max;
      if(down||weak){let k=-1,bv=pw(m)+(down?0:.22);
        for(let j=1;j<4&&j<L.length;j++){const c=L[j];if(!c||c.dead||F.busy(c)||c.duel||(c.pr&&c.pr.rt>T))continue;const v=pw(c);if(v>bv){bv=v;k=j}}
        if(k>0){const c=L[k];L[0]=c;L[k]=m;F.unpair(m.duel);ST.swap++;if(down)ST.drag++;p.rt=T+7;P(c).rt=T+3;c.run=2.9;m.run=2.3;
          if(down)F.shove(m,Math.atan2(m.y-E[0].y,m.x-E[0].x),1.1);continue}}}
    if(m.duel&&F.shieldy(m)&&T>p.bs&&wv[i]*(t?-1:1)>.05){p.bs=T+rr(9,18);const e=oth(m.duel,m);if(e&&R()<.7)bash(m,e)}
  }
}
function battle(dt,men,T){
  const S=self.__t&&self.__t.S;if(!S||!S.files)return;
  if(S!==lastBattle){lastBattle=S;resetBattle();acc=0}
  acc+=dt;if(acc>=.25){bthink(S,T,acc);acc=0}
  const k=1-Math.exp(-dt*.8),pl=F.orders&&F.orders.player;
  for(let i=0;i<N;i++){sy[i]+=(tsy[i]-sy[i])*k;sx[i]+=(tsx[i]-sx[i])*k}
  for(let n=0;n<men.length;n++){const m=men[n];if(m.c===undefined||m.dead||m.routed||pl&&pl(m))continue;const i=m.c*NF+m.f,d=m.duel;
    if(d){if(m.r===0&&m===d.a){d.cy=LINE+OFF[m.c]+sy[i];d.cx=slotX(m.c,m.f)+sx[i];d.tempo=1.35+.3*Math.abs(wv[i])}continue}
    const p=m.pr;
    if(!F.busy(m)){m.tx+=sx[i];m.ty+=sy[i]}
    if(m.r===0){
      /* a recruit stepping into the press stops and looks first */
      if(m.run&&!(p&&p.hu)&&(!p||T>p.hn)&&green(m)){const y0=LINE+OFF[m.c]+sy[i];if(Math.abs(m.y-y0)<4.6){const q=P(m);q.hn=T+14;if(R()<.7){q.hu=T+rr(.6,1.6)*(1+(m.q.timid||0)*.4);ST.hes++}}}
      if(p&&p.hu>T){m.tx=m.x;m.ty=m.y;m.run=0;m.fight=true}
      else if(p&&p.hu&&p.hu<=T){p.hu=0;m.run=2.4}
      if(p&&p.fl&&!F.busy(m)){const e=p.fl,dx=m.x-e.x,dy=m.y-e.y,l=hyp(dx,dy)||1,x=e.x+dx/l*1.55,y=e.y+dy/l*1.55;m.tx=x;m.ty=y;m.run=2.5;m.hh=Math.atan2(e.y-m.y,e.x-m.x);m.fight=true;
        const g=F.gap(m,e);if(T>p.gu&&g<=F.reachOf(m)+.35&&g>=.85&&F.busy(e)){F.attack(m,e,{flank:1});ST.flank++;p.gu=T+rr(.8,1.9)}}}
  }
}

/* ================= Band: 5v5, 20v20 ================= */
let acc2=0,masters=[];
function bandTick(dt,men,T){
  const BS=Band.live(),bt=BS?BS.t:T;
  masters.length=0;
  for(const m of Ranks.masters)if(!m.dead&&!m.routed&&m.bd)masters.push(m);
  for(let n=0;n<men.length;n++){const m=men[n];if(m.dead||m.routed||!m.bd||m.see||m.shoots)continue;const b=m.bd,tg=b.tg,p=P(m);
    if(b.go>bt)continue;
    const free=!m.duel&&!(m.clip&&!m.clip.soft);
    if(free&&tg&&!tg.dead&&b.role!=='rescue'&&b.role!=='fall'&&b.role!=='rest'){
      /* a recruit stops short of the press and looks first */
      if(!OFFF.hes&&green(m)&&!p.help){
        if(p.hu>T){m.tx=m.x;m.ty=m.y;m.run=0;m.fight=true}
        else if(T>p.hn){const d=F.gap(m,tg);if(d<5.2&&d>3.1&&(tg.duel||master(tg))){p.hn=T+9;if(R()<.6){p.hu=T+rr(.5,1.3)*(1+(m.q.timid||0)*.5);ST.hes++}}}}
      /* the spare men stand behind their busy friend, in a second rank */
      if(!OFFF.queue&&b.role==='wait'&&tg.duel&&p.hu<=T&&!p.help){const f=oth(tg.duel,tg);
        if(f&&f.t===m.t&&!f.dead){const vx=f.x-tg.x,vy=f.y-tg.y,l=hyp(vx,vy)||1,ux=vx/l,uy=vy/l,s=Math.sin(m.ph*5)>0?1:-1,k=((m.ph*3)%1);
          m.tx=f.x+ux*(1.5+.35*k)-uy*s*(.8+.3*k);m.ty=f.y+uy*(1.5+.35*k)+ux*s*(.8+.3*k);m.run=2.2}}
      /* room round a legend */
      if(!OFFF.room&&masters.length&&b.role==='wait')for(const M of masters){if(M.t===m.t)continue;const dx=m.tx-M.x,dy=m.ty-M.y,d=hyp(dx,dy);if(d<4.1&&d>.01){m.tx=M.x+dx/d*4.1;m.ty=M.y+dy/d*4.1}}}
    /* a man coming up keeps his place in the line */
    if(BS&&p.sl!==undefined&&free&&b.role!=='wait'&&b.role!=='flank'&&b.role!=='rescue'&&b.role!=='fall'&&b.role!=='rest'&&p.hu<=T&&!p.help&&!(b.bbp&&bt<b.bbT)){const k=cl((p.sl-(m.x*BS.px+m.y*BS.py))*.6,-2.2,2.2);m.tx+=BS.px*k;m.ty+=BS.py*k}
    /* pace of a duel: a surge speeds it, a waver slows it */
    if(m.duel&&m===m.duel.a){const d=m.duel,q=P(d.b);let f=1;if(p.sg>T||q.sg>T)f*=p.sg>T&&q.sg>T?1:1.22;if(p.wv>T||q.wv>T)f*=.82;d.tempo*=f}
  }
  /* the pair stays in its place in the line */
  if(BS)for(const d of F.duels){const a=d.a,b=d.b;if(!a.bd||a.dead||b.dead||d.cho||a.lk)continue;const pa=a.pr,pb=b.pr;if(!pa||!pb||pa.sl===undefined||pb.sl===undefined)continue;
    const e=(pa.sl+pb.sl)/2-(d.cx*BS.px+d.cy*BS.py);if(Math.abs(e)>.25){const k=e*Math.min(1,dt*.9);d.cx+=BS.px*k;d.cy+=BS.py*k}}
  acc2+=dt;if(acc2>=.25){bandThink(men,T,acc2,BS);acc2=0}
}
const srt=[[],[]];
function bandThink(men,T,dt,BS){
  /* places in the line: the living men of a side, sorted across the front, spaced evenly about their middle (gaps close) */
  if(BS){srt[0].length=srt[1].length=0;for(const m of men)if(!m.dead&&!m.routed&&!m.maim&&m.bd&&!m.see&&!m.shoots&&m.hp>0)srt[m.t].push(m);
    for(let t=0;t<2;t++){const L=srt[t],n=L.length;if(!n)continue;for(const m of L)m.pr?0:P(m),m.pr.lam=m.x*BS.px+m.y*BS.py;L.sort((a,b)=>a.pr.lam-b.pr.lam);let mid=0;for(const m of L)mid+=m.pr.lam;mid/=n;const sp=n>8?.95:1.75;L.forEach((m,i)=>{m.pr.sl=mid+(i-(n-1)/2)*sp})}}
  const dl=[];
  for(const d of F.duels){const{a,b}=d;if(!a.bd||a.dead||b.dead||d.cho)continue;const x=a.t?b:a,y=a.t?a:b;
    d.pw=cl((pw(x)-pw(y))/(pw(x)+pw(y)+.25),-1,1);dl.push(d)}
  for(const d of dl){const{a,b}=d,D=hyp(b.x-a.x,b.y-a.y)||1;
    if(BS){/* the section of the line pushes together: neighbours' fights count, the loser's side is driven back along the axis */
      let sw=0,sn=0;for(const o of dl){const g=hyp(o.cx-d.cx,o.cy-d.cy);if(g<4.5){const k=1/(1+g);sw+=o.pw*k;sn+=k}}
      const wr=sw/sn,mv=cl(wr*.5*dt,-.2,.2),dr=cl((d.dr||0)+mv,-3.2,3.2);if(!a.lk){d.cx+=BS.ux*(dr-(d.dr||0));d.cy+=BS.uy*(dr-(d.dr||0))}d.dr=dr}
    else if(!(a.lk)&&!OFFF.drift){const w=a.t?-d.pw:d.pw;d.cx+=(b.x-a.x)/D*w*.28*dt;d.cy+=(b.y-a.y)/D*w*.28*dt}
    const w=a.t?-d.pw:d.pw;
    for(const[m,e,s]of[[a,b,w],[b,a,-w]]){const p=P(m);if(!OFFF.bash&&T>p.bs&&s>0&&F.shieldy(m)){p.bs=T+rr(6,12);if(R()<.7)bash(m,e)}}}
  /* a comrade down with no foe on him: a friend comes, crouches and pulls him up or back */
  if(!OFFF.help)for(const m of men){if(m.dead||!m.bd||m.see||m.shoots||!m.clip||!m.clip.down||m.duel)continue;const p=P(m);if(p.helpT>T)continue;
    let near=false;for(const e of men)if(e.t!==m.t&&!e.dead&&!e.see&&F.gap(e,m)<1.8){near=true;break}if(near)continue;
    let h=null,hd=7;for(const c of men){if(c===m||c.t!==m.t||c.dead||c.see||c.shoots||c.duel||hurtc(c)||F.busy(c)||!c.bd||c.bd.role==='rescue'||c.bd.role==='fall'||c.routed||c.bd.go>(BS?BS.t:T))continue;const d=F.gap(c,m);if(d<hd){hd=d;h=c}}
    if(!h)continue;p.helpT=T+5;const q=P(h);q.help=m;q.helpT=T+3}
  for(const m of men){const p=m.pr;if(!p||!p.help)continue;const d0=p.help;
    if(m.dead||d0.dead||T>p.helpT||m.duel||F.busy(m)&&!m.clip.soft){p.help=null;continue}
    const g=F.gap(m,d0);m.hh=Math.atan2(d0.y-m.y,d0.x-m.x);
    if(g>1.15){m.tx=d0.x-(d0.x-m.x)/g*.85;m.ty=d0.y-(d0.y-m.y)/g*.85;m.run=3;continue}
    m.tx=m.x;m.ty=m.y;m.run=0;
    F.play(m,'helpup',[[.28,{lean:.62,hip:[0,.1,.66],hl:[-.2,.62,.62],hr:[.3,.62,.62],hp:.28},0],[.8,{lean:.34,hip:[0,.0,.76],hl:[-.1,.5,.95],hr:[.24,.5,.95]},0],[1.15,{},0]],{soft:1});
    if(d0.clip&&d0.clip.down){if(d0.hp<d0.max*.5){let cx=0,cy=0,n=0;for(const e of men)if(e.t!==m.t&&!e.dead&&!e.see){cx+=e.x;cy+=e.y;n++}if(n){F.shove(d0,Math.atan2(d0.y-cy/n,d0.x-cx/n),1.4);m.tx=m.x+(d0.x-cx/n)*.1;m.ty=m.y+(d0.y-cy/n)*.1}}
      if(d0.clip.t<1.2)d0.clip.t=Math.max(d0.clip.t,1.2)}
    p.help=null;ST.help++}
}

/* ================= hooks ================= */
const ot=PLUG.tick;
PLUG.tick=(dt,men,T)=>{if(ot)ot(dt,men,T);const q0=self.PRESSTIME?performance.now():0;try{const md=F.mode;if(md==='battle')battle(dt,men,T);else if(md==='band'||md==='skirmish')bandTick(dt,men,T)}catch(e){if(self.PRESSDBG)console.error(e)}if(q0){ST.ms+=performance.now()-q0;ST.n++}};
const ok=PLUG.kill;
PLUG.kill=(a,d)=>{if(ok)ok(a,d);try{const md=F.mode;
  if(d.bd||d.c!==undefined){F.orders?.pulse(d,d.officer||d.st===2?-.46:-.23);if(a.officer||a.st===2)F.orders?.pulse(a,.4)}
  if(md==='battle'&&d.c!==undefined){const i=d.c*NF+d.f,t=1-d.t;sg[t*N+i]=Math.min(1.2,sg[t*N+i]+.9);if(d.f>0)sg[t*N+i-1]=Math.min(1.2,sg[t*N+i-1]+.45);if(d.f<7)sg[t*N+i+1]=Math.min(1.2,sg[t*N+i+1]+.45)}
  else if(!OFFF.kill&&(md==='band'||md==='skirmish')&&a&&d.bd){const T=F.T;
    for(const du of F.duels){for(const[m,e]of[[du.a,du.b],[du.b,du.a]]){if(m.dead||e.dead||du.cho)continue;const D=hyp(e.x-m.x,e.y-m.y)||1;
      if(m.t===a.t&&F.gap(m,a)<7){du.cx+=(e.x-m.x)/D*.6;du.cy+=(e.y-m.y)/D*.6;P(m).sg=T+2.5;break}
      if(m.t!==a.t&&F.gap(m,d)<6){du.cx-=(e.x-m.x)/D*.5;du.cy-=(e.y-m.y)/D*.5;P(m).wv=T+1.6;break}}}}
}catch(e){}};
self.Press={sy,sx,wv,gr,ST};
})();
