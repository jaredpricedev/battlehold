/* motion.js - what a man's body says about his orders and his nerve. Five carriages, chosen a few times a second for every man:
     wall    Shield Wall: knees bent, shield up to the eyes and across the next man, weapon ready over the rim
     charge  running at the enemy: weight thrown forward, shield in front, weapon levelled or cocked
     waver   courage nearly gone: shrinks behind his shield, weight on the back foot, looks over his shoulder for a way out
     rout    running for his life: no guard, arms loose and flailing, stumbling, glancing back
     march   not fighting and on the way somewhere: each weapon carried the way it is carried
   The carriage is a guard pose (PLUG.guard, so clips start from it and return to it) plus living motion on top (PLUG.pose, after life.js).
   The last thing done to every near man is ground(): the hips never stand higher than the planted legs can reach, so no foot is dragged.
   Per man data in m.myMo, with its own small random numbers. No state changes the odds of a fight. */
(()=>{
const F=Fight,PLUG=F.PLUG,B=Body,{HX,HY,HZ,LEAN,ROLL,TWIST,HYAW,HPIT,HL,HR,WD,PELV}=B,{clamp,sm,ang}=F,sin=Math.sin,cos=Math.cos,sqrt=Math.sqrt;
const WALL=1,CHARGE=2,WAVER=3,ROUT=4,MARCH=5,TRAIL=6;
/* ---- the carriages ---- */
const one=(hr,wd,o)=>({hr,wd,...o});
const POSES={
 [WALL]:{hip:[0,.03,.74],lean:.27,twist:-.22,hp:.05,hl:[-.15,.46,1.17],sn:[.04,.99,.12],_:one([.40,.06,1.42],[-.02,.72,.42]),spear:one([.36,.02,1.48],[-.05,.98,-.06]),two:one([.26,.20,1.06],[-.10,.92,.30],{hl:undefined,twist:-.12}),dual:one([.36,.20,1.22],[-.1,.85,.4],{hl:[-.24,.36,1.30],sn:[.35,.55,.75]})},
 [CHARGE]:{hip:[0,.04,.88],lean:.24,twist:-.24,hl:[-.22,.38,1.24],sn:[-.10,.98,.14],_:one([.46,-.16,1.44],[.10,-.42,.90]),spear:one([.32,.10,1.12],[-.05,1,.02]),two:one([.36,.02,1.42],[.22,-.62,.75],{hl:undefined,twist:-.34}),dual:one([.48,-.10,1.30],[.34,-.45,.82],{hl:[-.44,.24,1.26],sn:[-.30,.62,.72]})},
 [WAVER]:{hip:[0,-.09,.79],lean:.04,twist:.10,hp:.20,hl:[-.10,.30,1.26],sn:[-.05,.98,.12],_:one([.30,.02,1.04],[.16,.42,.86]),spear:one([.28,.06,1.12],[-.10,.45,.88]),two:one([.18,.18,1.10],[.05,.30,.95],{hl:undefined}),dual:one([.28,.10,1.12],[-.1,.5,.8],{hl:[-.20,.26,1.20],sn:[.1,.5,.8]})},
 [ROUT]:{hip:[0,.02,.90],lean:.22,twist:0,hp:-.10,hl:[-.46,.06,1.02],sn:[-.92,.25,-.15],_:one([.48,-.02,1.04],[.40,-.35,-.60]),spear:one([.42,.02,.92],[.16,.96,-.10]),two:one([.24,.24,1.02],[.60,.10,.72],{hl:undefined}),dual:one([.48,.02,1.06],[.42,-.30,-.6],{hl:[-.48,.02,1.06],sn:[-.42,-.30,-.6]})},
 /* a greatsword or a maul rides on the shoulder, a spear at the trail when he runs with it */
 [MARCH]:{hip:[0,0,.955],lean:.03,twist:0,_:null,spear:null,dual:null,two:one([.25,.25,1.20],[.10,-.70,.70],{lean:.04})},
 [TRAIL]:{hip:[0,0,.955],lean:.03,twist:-.06,_:null,two:null,dual:null,spear:one([.38,.02,.96],[-.04,.95,.20])}};
const cache=new WeakMap();
function carry(m,g,s){const S=POSES[s],k=F.kindOf(m),o=k==='two'?S.two:k==='spear'?S.spear:k==='dual'?S.dual:S._;if(!o)return g;
  let c=cache.get(g);if(!c)cache.set(g,c={});const bare=k!=='dual'&&k!=='two'&&!F.shieldy(m),key=s+k+(bare?'b':'');if(c[key])return c[key];
  const p={...S,...o};delete p._;delete p.spear;delete p.two;delete p.dual;if(p.hl===undefined)delete p.hl;
  /* a man with nothing in his left hand holds it out for balance, or in front of him */
  if(bare)p.hl=s===ROUT?[-.50,.02,1.10]:s===WAVER?[-.20,.36,1.26]:[-.34,.26,1.16];
  return c[key]=F.over(g,p)}
PLUG.use('guard','motion',90,inner=>(m,g)=>{const r=inner?inner(m,g):g,M=m.myMo;if(!M||!M.s)return r;
  /* asked for every man every frame, so the last answer is kept */
  if(M.cg!==r||M.cs!==M.s||M.cw!==m.w||M.ch!==m.sh){M.cg=r;M.cs=M.s;M.cw=m.w;M.ch=m.sh;M.cv=carry(m,r,M.s)}return M.cv});
/* ---- which carriage ---- */
const rd=M=>(M.r=M.r*16807%2147483647)/2147483647;
const init=m=>m.myMo={s:0,l:0,v:m.ph%1,r:(m.ph*214748364|0)%2147483000+23,w:0,gz:0,gt:.4+m.ph%1,gs:1,nx:0,fl:m.ph*2,fw:0,gd:0,gv:0,near:1,cg:null,cs:0,cw:'',ch:'',cv:null};
F.season(init({ph:1}));
function choose(m,M,wall){const s=m.vx*m.vx+m.vy*m.vy;
  if(m.routed||m.flee&&!m.rest&&!m.fight&&s>1)return ROUT;
  if(!m.fight){const far=(m.tx-m.x)**2+(m.ty-m.y)**2;return s>(M.s>=MARCH?.1:.8)&&(M.s>=MARCH||far>2.2)?m.w==='w_spear'&&s>(M.s===TRAIL?3:6)?TRAIL:MARCH:0}
  if(m.morale<.28&&m.morale>0)return WAVER;
  if(m.duel)return M.s===WALL&&wall&&!m.t?WALL:0;
  if(s>(M.s===CHARGE?4:6.2)&&m.vx*cos(m.h)+m.vy*sin(m.h)>1.6)return CHARGE;
  if(wall&&!m.t&&(m.post||m.c!==undefined&&m.r<2))return WALL;
  return 0}
let fr=0,CAM=null,field=null,BIG=false;const RUN=[],LINE=[],BACK=[];
PLUG.use('tick','motion',90,inner=>(dt,men,T)=>{if(inner)inner(dt,men,T);fr++;CAM=typeof V!=='undefined'&&V&&V.ppm?V:F.view||null;BIG=men.length>80;
  const wall=F.orders&&F.orders.order==='Shield Wall';
  if(men!==field){field=men;RUN.length=LINE.length=BACK.length=0}
  /* six turns to look at everybody; only the routed and the wall need care on every step */
  if(fr===1||fr%6===0)for(let i=RUN.length;i--;)if(!RUN[i].routed||RUN[i].dead)RUN.splice(i,1);
  for(let i=fr%6;i<men.length;i+=6){const m=men[i];if(m.dead||m.see||m.maim)continue;const c=m.clip,v2=m.vx*m.vx+m.vy*m.vy;
    if(m.routed&&!RUN.includes(m))RUN.push(m);
    /* nobody scratches his nose or stops to look about while he is on the move */
    if(!m.fight&&v2>.25){if(m.amb<1)m.amb=1;if(c&&c.soft&&c.name==='idle')m.clip=null}
    const M=m.myMo||init(m),s=m.shoots&&!m.side?0:choose(m,M,wall);M.near=m.duel||!BIG||v2>.01&&(!CAM||CAM.ppm>=38&&Math.abs(m.x-CAM.x)+Math.abs(m.y-CAM.y)<26)?1:0;
    if(s!==M.s){M.s=s;if(s===WAVER||s===ROUT){rd(M);M.gz=0;M.gt=.2+rd(M)*1.6}}}
  for(const m of RUN){m.fight=false;m.amb=2;if(m.clip&&m.clip.soft)m.clip=null}
  if(wall){if(fr%60===0)slots(men);hold(LINE);hold(BACK)}else if(LINE.length)LINE.length=BACK.length=0});
/* in his place in the wall a man holds the line: the crowd's sidestepping would leave it ragged */
function hold(L){for(const m of L){const p=m.post;if(p&&p.wx!==undefined&&!m.duel&&!m.routed&&!m.dead&&(m.x-p.wx)**2+(m.y-p.wy)**2<.5){m.tx=p.wx;m.ty=p.wy}}}
/* ---- living motion ---- */
/* the hips stand no higher than the planted legs can reach. l: longest leg allowed, a touch under full stretch */
function ground(m,P,M,dt){const f=m.feet,k=1/(m.k||1),a=m.h,hs=sin(a),hc=cos(a),pt=P[TWIST]*.35+P[PELV],px=cos(pt)*.10,py=sin(pt)*.10;let cap=9;
  for(let i=0;i<2;i++){const q=f[i];if(q.u<.65)continue;const g=i?1:-1,dx=q.x-m.x,dy=q.y-m.y,ex=(dx*hs-dy*hc)*k-P[HX]-g*px,ey=(dx*hc+dy*hs)*k-.01-P[HY]-g*py;let l=.7434-ex*ex-ey*ey;if(l<.2)l=.2;const cp=q.z*k+.07+sqrt(l)+(1-q.u)*.9;/* a foot about to land is allowed for ahead of time */if(cp<cap)cap=cp}
  let d=P[HZ]-cap;if(d<0)d=0;else if(d>.16)d=.16;/* down as fast as the leg needs it, up again with a soft start */
  if(d>=M.gd){M.gd=Math.min(d,M.gd+2.6*dt);M.gv=0}else{M.gv=Math.min(M.gv+12*dt,(M.gd-d)*14);M.gd-=M.gv*dt}P[HZ]-=M.gd}
/* a look over the shoulder: the head goes, the shoulders follow a little */
function glance(m,P,M,dt,w,every,len,yaw){M.gt-=dt;if(m.duel)M.gt=.8;if(M.gt<0){if(M.gz>0){M.gz=0;M.gt=every*(.6+rd(M)*.9)}else{M.gz=1;M.gs=rd(M)<.5?-1:1;M.gt=len*(.8+rd(M)*.5)}}
  M.fw+=((M.gz?M.gs:0)-M.fw)*Math.min(1,dt*9);const q=M.fw*w,a=q<0?-q:q;P[HYAW]=P[HYAW]*(1-a)+yaw*q;P[TWIST]+=.50*q;P[ROLL]-=.09*q;P[HPIT]-=.05*a}
PLUG.use('pose','motion',90,inner=>(m,P,dt,T)=>{if(inner)inner(m,P,dt,T);const M=m.myMo;if(!M||!(dt>0))return;
  /* in a big battle a man who stands in the ranks, or is far from the camera, needs no more than his carriage */
  if(!M.near&&M.gd<.001&&(M.w<.01||BIG&&!M.s))return;if(m.maim)return;
  const c=m.clip,hard=c&&!c.soft;
  /* fade the old carriage's motion out before the new one's comes in */
  M.w+=((M.s&&M.s===M.l&&!hard&&M.near?1:0)-M.w)*Math.min(1,dt*(hard?14:M.s===M.l?6:10));if(M.l!==M.s&&M.w<.04)M.l=M.s;
  const s=M.l,w=M.w,G=m.myGait;
  if(w>.01&&G){const ln=G.ln,rf=G.rf;
    if(s===ROUT){/* arms thrown about by the legs, not pumped; the odd stumble; the head jerks round to see who is behind */
      const t=T*(8.6+M.v*.9)+M.fl,fl=sin(t)*rf*w,f2=sin(t*.63+1)*rf*w;
      P[HR]+=.05*f2;P[HR+1]+=ln*.20*w;P[HR+2]+=(.10*fl+.07*ln)*w;P[HL]-=.05*fl;P[HL+1]-=ln*.18*w;P[HL+2]+=(.09*f2-.08*ln)*w;
      const sw=m.w==='w_spear'?.3:1;P[WD]+=.22*f2*sw;P[WD+2]+=.30*fl*sw;P[ROLL]+=.07*f2+ln*.05*w;P[TWIST]+=ln*.10*w;P[LEAN]+=(.06*sin(t*.37)+.04)*w*rf;P[HPIT]-=.06*w;
      glance(m,P,M,dt,w,1.5,.42,1.75)}
    else if(s===WAVER){/* he shakes, rocks onto the back foot and hunches */
      const q=sin(T*1.7+M.fl);P[HY]-=(.03+.025*q)*w;P[LEAN]-=.05*q*w;P[HR+2]+=sin(T*19+M.fl)*.007*w;P[HL+2]+=sin(T*17+M.fl)*.006*w;
      /* not with a man in front of him: the head comes back at once */if(m.duel)M.gz=0;glance(m,P,M,dt,w,m.duel?9:.8,.6,1.9)}
    else if(s===CHARGE){/* the last strides: lower, harder, head down behind the shield */
      const tg=m.bd&&m.bd.tg;let near=0;if(tg){const dx=tg.x-m.x,dy=tg.y-m.y;near=1-clamp((sqrt(dx*dx+dy*dy)-2.6)/3.5,0,1)}
      M.nx+=(near-M.nx)*Math.min(1,dt*5);const n=M.nx*w;P[LEAN]+=.03*w+.14*n;P[HZ]-=.05*n;P[HPIT]-=.10*w+.05*n;P[HL+1]+=.05*n;P[HL+2]+=.05*n}
    else if(s===WALL){/* the line breathes and leans on its shields, each man in his own time */
      const q=sin(T*(.9+M.v*.3)+M.fl);P[LEAN]+=.035*q*w;P[HY]+=.02*q*w;P[HL+1]+=.02*q*w;P[HL+2]+=.012*sin(T*1.4+M.fl*2)*w}
  }
  if(m.fall<.1&&m.fall>-.1&&m.air<.02&&P[27]<.05)ground(m,P,M,dt)});
/* ---- a shield wall stands shoulder to shoulder: shields in front, rim to rim, and the men without one a step behind the gaps.
   When a man falls the others close up ---- */
function slots(men){LINE.length=BACK.length=0;for(const m of men)if(!m.t&&m.post&&!m.dead&&!m.routed&&!m.flee&&!m.maim)(F.shieldy(m)?LINE:BACK).push(m);
  if(!LINE.length){LINE.push(...BACK);BACK.length=0}const by=(a,b)=>a.post.l-b.post.l;LINE.sort(by);BACK.sort(by);
  LINE.forEach((m,i)=>{m.post.sl=(i-(LINE.length-1)/2)*.84;m.post.sd=0});BACK.forEach((m,i)=>{m.post.sl=(i-(BACK.length-1)/2)*1.4;m.post.sd=-1.3})}
if(F.orders){const old=F.orders.position;F.orders.position=m=>{old(m);
  const p=m.post;if(!p||m.t||m.duel||m.routed||F.orders.order!=='Shield Wall'||F.busy(m))return;
  if(p.sl===undefined)slots(F.men);if(p.sl===undefined)return;
  /* the engine has just turned him to face along the line's front */const ux=cos(m.hh),uy=sin(m.hh);
  m.tx=p.wx=p.cx-uy*p.sl+ux*p.sd;m.ty=p.wy=p.cy+ux*p.sl+uy*p.sd}}
F.motion={name:m=>['','wall','charge','waver','rout','march','trail'][m.myMo?.s||0]};
})();
