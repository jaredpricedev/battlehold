/* impact.js: what blades, hands, arms and bodies do in the half second after steel meets steel.
   At every stopped blow (PLUG.clash) each blade gets a momentum: weapon mass, one or two hands, strength, rank and
   stamina, times the blade speed read off the clip (path from the wind-up to the contact over the strike time).
   The defender's guard gets a firmness: weapon and arm mass, two hands, lever (contact near his crossguard is firm,
   near his point is weak), rank, the block variant. The weaker side gives way:
     - a heavy blow drives a light parry back toward the man (hands and blade pushed, wrist bent, torso swaying);
     - a light blow bounces off a firm guard (the attacker's wrist recoils, his blade flips back);
     - the attacking blade keeps the part of its motion ALONG the defending blade (it scrapes along it toward the
       crossguard, where the guard stops it, or off the point) and loses or reverses the part ACROSS it.
   Binds (clash.js c_bind, engine locks, pressing taps): the man with the better lever works his strong against the
   other's weak, pushes the crossing toward him and down, and turns his point in; the weaker man's point is pushed out.
   Everything is an additive damped spring on the hand / weapon / shield / torso channels, applied AFTER the engine's
   contact steering (through m.tool), starting at the contact and gone in about half a second; offsets fade out
   before any later contact of a new clip, so contact steering stays exact up to and at the contact time.
   Exposes Fight.contactSlide: live crossing points after contact ({p,v,on,t,s,k,a,d}), for sparks along the scrape.
   Tuning and switch: Fight.IMPACT. */
(()=>{
if(typeof Fight==='undefined')return;
const F=Fight,B=Body,{PLUG,W,OFF,A,kindOf,shieldy,clamp,mix,sm}=F,{HY,HZ,LEAN,TWIST,HL,HR,WD,SN}=B;
const K=F.IMPACT=Object.assign({on:1,gain:1,bind:1,cap:.32,rot:.85},F.IMPACT||{});
const hyp=Math.hypot,master=m=>m.st===2||!!m.awake,green=m=>m.st===0&&!m.gift,ex=Math.exp;
/* weapon masses (kg, a little head-heavy for axes and maces) */
const MW={w_sword:1.2,w_long:1.5,w_falch:1.35,w_axe:1.7,w_mace:1.9,w_club:1.4,w_spear:1.9,w_great:2.6,w_pole:3.0,w_maul:3.6},OW={o_knife:.35,o_falch:1.2};
const BONE=[14,13,13],HC=[HR,HL,HL],DC=[WD,SN,SN],KN=['weapon','off','shield'];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
const nrm=v=>{const l=hyp(v[0],v[1],v[2]);return l>1e-6?[v[0]/l,v[1]/l,v[2]/l]:[0,0,0]},crs=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
/* directions between the world and a man's own space (own space is in his own metres: divided by his size k) */
const dL=(m,v)=>{const a=-(m.h-Math.PI/2),c=Math.cos(a),n=Math.sin(a),k=1/(m.k||1);return[(c*v[0]-n*v[1])*k,(n*v[0]+c*v[1])*k,v[2]*k]};
const dW=(m,v)=>{const k=m.k||1,a=m.h-Math.PI/2,c=Math.cos(a)*k,n=Math.sin(a)*k;return[c*v[0]-n*v[1],n*v[0]+c*v[1],v[2]*k]};
/* a solved bone's axis (0 x, 1 y, 2 z) and origin, in the world */
const axis=(m,b,i)=>{const M=m.M,o=b*12+i*3;return nrm([M[o],M[o+1],M[o+2]])},org=(m,b)=>{const M=m.M,o=b*12+9;return[M[o],M[o+1],M[o+2]]};
/* strength: build, size, rank, wind, gift */
const str=m=>(m.bk||1)*(m.k||1)*[.9,1,1.12][m.st||0]*(.7+.3*(m.stam??1))*(m.awake?1.15:1);
const twoH=m=>{const k=kindOf(m);return k==='two'||k==='spear'&&!shieldy(m)};

/* ---------- momentum of a swinging blade ---------- */
function chOf(m,how,att,q){const c=m.clip,con=c&&c.con;if(att){if(con&&con.C)return con.k==='weapon'?0:con.k==='off'?1:2;return q&&q.off?1:q&&q.shield?2:0}return how==='shield'?2:how==='off'?1:0}
function rOf(m,ch,C){const c=m.clip,con=c&&c.con;if(ch===2)return .1;if(con&&con.k===KN[ch]&&con.C&&con.r>0)return Math.max(.06,con.r);
  const b=BONE[ch],O=org(m,b),Y=axis(m,b,1);return clamp(((C[0]-O[0])*Y[0]+(C[1]-O[1])*Y[1]+(C[2]-O[2])*Y[2])/(m.k||1),.06,1.3)}
/* world velocity of m's contact point as the blow arrives: direction from the edge and the swing path, speed from the clip */
function vel(m,q,ch,C){const c=m.clip,b=BONE[ch],Y=axis(m,b,1),k=m.k||1,thr=q&&(q.tip||q.butt);let sp=0,cw=null;
  if(c&&c.keys&&c.Ti<1e8){const ks=c.keys;let i=-1,be=.06;for(let j=1;j<ks.length;j++){const e=Math.abs(ks[j][0]-c.Ti);if(e<be){be=e;i=j}}
    if(i>0){const wk=c.wk/*strike.js redraws the clip densely: the wind-up pose and strike time it was given*/,P=wk?wk[0]:ks[i-1][1],H=HC[ch],D=DC[ch],r=ch===2?.1:(c.con&&c.con.r>0?c.con.r:.6),l=hyp(P[D],P[D+1],P[D+2])||1,pc=F.toL(m,C);
      const ch_=[pc[0]-P[H]-P[D]/l*r,pc[1]-P[H+1]-P[D+1]/l*r,pc[2]-P[H+2]-P[D+2]/l*r],T=wk?wk[1]:Math.max(.07,c.Ti-ks[i-1][0]);cw=dW(m,ch_);sp=hyp(cw[0],cw[1],cw[2])*(thr?1:1.3)/T}}
  let v;
  if(thr){v=mul(Y,q.butt?-1:1);sp=clamp(sp||5,2,8)}
  else if(ch===2){v=cw?nrm(cw):nrm([Math.cos(m.h),Math.sin(m.h),0]);sp=clamp(sp||4,2,7)}
  else{let c2=cw?nrm(add(cw,Y,-dot(cw,Y))):null;const E=axis(m,b,0),e=nrm(add(E,Y,-dot(E,Y)));
    if(!c2||hyp(...c2)<.5)c2=hyp(...e)>.5?e:nrm([Math.cos(m.h),Math.sin(m.h),-.3]);
    v=hyp(...e)>.5&&dot(e,c2)>-.1?nrm(add(c2,e,.8)):c2;sp=clamp(sp||8,3,13)}
  return mul(v,sp)}
/* effective mass behind a moving blade at the contact */
function massA(m,q,ch){const k=kindOf(m),mw=ch===2?4.5:ch===1?(OW[m.sh]||1):(MW[m.w]||1.3),arm=ch===2?2.6:twoH(m)?2.4:1.3,body=q&&q.heavy?1.6:q&&q.far?.8:0;
  return(mw+arm+body)*str(m)*(1+.6*((m.q&&m.q.crush)||0))*(k==='dual'&&ch===0?.9:1)}
/* how firm a standing guard is at the contact: mass, hands, lever, rank, the block variant */
function massD(m,ch,r){const c=m.clip,my=c&&c.myD,rf=my&&my.rf||1,lv=master(m)?1.35:green(m)?.75:1;
  if(ch===2)return(5+2.5*rf)*str(m)*lv*(m.q&&m.q.steady?1.2:1);
  const L=ch===1?((OFF[m.sh]||{}).L||.5):((W[m.w]||{}).L||.8),mw=ch===1?(OW[m.sh]||.8):(MW[m.w]||1.3),two=ch===0&&(twoH(m)||my&&my.lh!==undefined),arm=two?2.6:1.2;
  return(mw+arm)*clamp(.5*L/Math.max(.08,r),.55,2.2)*lv*rf*str(m)}

/* ---------- per-man spring state ---------- */
const ACT=[],PAIRS=[],BINDS=[];
function rec(m){let r=m.imp;if(!r){r=m.imp={c:[null,null,null],tx:[0,0,0,0],tv:[0,0,0,0],clip:null,t:9,on:0,bd:null}}
  if(!(m.tool&&m.tool.imp)){const base=m.tool,f=(m,P,dt)=>{if(base)base(m,P,dt);apply(m,P)};f.imp=1;m.tool=f}return r}
function chan(r,i){return r.c[i]||(r.c[i]={x:[0,0,0],v:[0,0,0],xa:[0,0,0],y:[0,0,0],yv:[0,0,0],r:.5,al:.4,w:14,z:.5,fu:null,lo:-1,hi:1,tc:0,on:0})}
function kick(m,ch,V,o){const r=rec(m);
  /* a new clip: what is left of the last impact was already faded out for this contact, so start clean */
  if(r.clip!==m.clip){for(const s of r.c)if(s){s.x.fill(0);s.v.fill(0);s.xa.fill(0);s.y.fill(0);s.yv.fill(0);s.on=0}r.tx.fill(0);r.tv.fill(0)}
  const s=chan(r,ch),v=dL(m,V);for(let i=0;i<3;i++)s.v[i]+=v[i];s.r=o.r;s.al=o.al;s.w=o.w;s.z=o.z;s.tc=o.tc||0;s.fu=o.fu||null;s.lo=o.lo??-1;s.hi=o.hi??1;s.on=1;
  if(o.tilt){const y=dL(m,o.tilt);for(let i=0;i<3;i++)s.yv[i]+=y[i]}r.clip=m.clip;r.t=0;r.on=1;if(!ACT.includes(m))ACT.push(m);return s}

/* ---------- the moment of contact ---------- */
function impact(a,d,q,how,C,dir,push){
  if(!K.on||K.spring===0||!C||how==='hit'||how==='dodge'||!a||!d||a.dead||d.dead||!a.M||!d.M)return;
  const ca=chOf(a,how,1,q),cd=chOf(d,how,0,q);
  if(cd===0&&!W[d.w]||cd===1&&!OFF[d.sh]||ca===0&&!W[a.w]&&!(q.kick||q.body))return;
  const ka=a.k||1,kd=d.k||1,tap=!!q.tap,body=!!(q.kick||q.body);
  let va=body?mul(nrm([d.x-a.x,d.y-a.y,0]),3.5):vel(a,q,ca,C);
  if(tap)va=mul(nrm(va),q.n==='beat'?4.5:q.n==='press'?1.4:2.2);
  const dc=d.clip,dq=dc&&A[dc.name],moving=dc&&dc.swing&&dc.Ti<1e8&&Math.abs(dc.t-dc.Ti)<.05,vd=moving?vel(d,dq,0,C):[0,0,0];
  const ra=rOf(a,ca,C),rd=rOf(d,cd,C),ma=body?22*str(a):massA(a,q,ca)*(tap?.6:1),md=moving?massA(d,dq,cd):massD(d,cd,rd);
  const U=axis(d,BONE[cd],1),rv=add(va,vd,-1);let n,vn;
  /* a shield takes most of any blow (wood bites, the rim catches) and is pushed partly along the blow's own line */
  if(cd===2){const sp=hyp(...rv),vh=sp>.1?mul(rv,1/sp):mul(U,-1);vn=Math.max(-dot(rv,U),.65*sp);n=nrm(add(mul(U,-.6),vh,.4))}else{const vt=dot(rv,U),pv=add(rv,U,-vt);vn=hyp(...pv);n=vn>.4?mul(pv,1/vn):null}
  if(!n||vn<.4){n=nrm([d.x-a.x,d.y-a.y,0]);if(cd!==2)n=nrm(add(n,U,-dot(n,U)));vn=Math.max(vn,.4)}
  const rho=ma/md,e=cd===2?.18:ca===2?.22:clamp(.62-.26*(rho-.4),.1,.66),u1=dot(va,n),u2=dot(vd,n),S=ma+md;
  const w1=(ma*u1+md*u2-md*e*(u1-u2))/S,w2=(ma*u1+md*u2+ma*e*(u1-u2))/S,mu=cd===2?.55:.35;
  const ta=mul(add(va,n,-u1),1-mu),td=mul(add(vd,n,-u2),1-mu),G=K.gain;
  const VA=mul(add(ta,n,w1),G*(body?.4:1)),VD=mul(add(td,n,w2),G);
  /* attacker: in contact the blade rides on (slides along the other blade, stopped by the crossguard) */
  const drive=clamp(rho-.8,0,1.5),fuL=cd===2?null:nrm(dL(a,U));
  const Ld=cd===1?((OFF[d.sh]||{}).L||.5):((W[d.w]||{}).L||.8),sc=kd/ka;
  /* a guard that gives way is a soft spring (slow, deep, little overshoot); a firm one rings back fast */
  const dv=Math.min(1,drive),wd_=(cd===2?11.5:twoH(d)?12.5:15)*(1-.42*dv),zd=.46+.2*dv;
  if(!body)kick(a,ca,VA,{r:ra,al:ca===2?1:rho<.6?.22:.30+.18*dv,w:rho>1?wd_:(twoH(a)?12:ca===2?12:14.5),z:rho>1?zd:.48,tc:.05+.10*dv,fu:fuL,lo:-Math.max(0,rd-.11)*sc,hi:(Ld-rd+.06)*sc});
  /* defender: the guard is driven back; a shield also tilts round the point it was struck */
  /* the shield face turns with the blow: its normal is swept along the blow's travel across the face */
  let tilt=null;if(cd===2){const tg=add(va,U,-dot(va,U)),tl=hyp(...tg);if(tl>.3)tilt=mul(tg,clamp(w2,0,7)*1.2/tl*kd)}
  kick(d,cd,VD,{r:rd,al:cd===2?1:clamp(.34+.22*drive+(twoH(d)?.1:0),.3,.7),w:wd_,z:cd===2?.55+.1*dv:zd,tilt});
  /* contact phase: the blade rides the other blade (or the shield face) and scrapes along it; longer for a blow that
     drives through or comes in at a slant; a light square blow leaves at once */
  const sp=hyp(...va)||1,gl=clamp(Math.abs(dot(va,U))/sp,0,1),tc=body?0:clamp(.03+.12*dv+.07*(cd===2?1-gl:gl)*(rho>.35?1:.4),.03,.17);
  let su=U,sv=dot(va,U)*(1-mu)*G,smin=-Math.max(0,rd-.12)*kd,smax=(Ld-rd+.02)*kd;
  if(cd===2){const tg=add(va,U,-dot(va,U)),tl=hyp(...tg);su=tl>.2?mul(tg,1/tl):[0,0,1];sv=tl*(1-mu)*G;smin=0;smax=.22*kd}
  const pr={a,d,ca,cd,ra,rd,t:0,tc,su,sv,sl:0,smin,smax,s:clamp(ma*vn/55,.15,1),k:cd===2?'shield':'blade',p:C.slice(),pp:C.slice(),on:1,v:[0,0,0],n,U,caught:0};
  for(let i=PAIRS.length;i--;)if(PAIRS[i].a===a||PAIRS[i].d===d&&PAIRS[i].a===a)PAIRS.splice(i,1);PAIRS.push(pr);if(PAIRS.length>48)PAIRS.shift();
  F.IMPACT.last={rho,ma,md,vn,w1,w2,e,ca,cd,ra,rd}}
PLUG.clash=(old=>(a,d,q,how,C,dir,push)=>{if(old)old(a,d,q,how,C,dir,push);try{impact(a,d,q||{},how,C,dir,push)}catch(e){F.impErr=(F.impErr||0)+1;F.impErrLast=e;if(F.impDebug)throw e}})(PLUG.clash);

/* ---------- the attacker's scripted rebound follows the momentum ----------
   weight.js throws every blocked blade back. A blow that is much heavier than the guard drives on through it
   instead: its rebound keys are pulled toward the hit pose (the spring then carries the blade on through). A light
   blow keeps weight.js's full rebound and gets the spring's bounce on top. Only the pose of keys after the contact
   is touched, never any key time, the contact or anything before it. */
const FLD={hip:3,lean:1,roll:1,twist:1,hy:1,hp:1,hl:3,hr:3,wd:3,sn:3,ed:3};
function blendP(p,h,t){const o={...p};for(const f in h){if(!(f in FLD)||p[f]===undefined)continue;const x=p[f],y=h[f];o[f]=Array.isArray(x)?x.map((v,i)=>v+(y[i]-v)*t):x+(y-x)*t}return o}
PLUG.keys=(old=>(a,d,q,keys,info)=>{const r0=old?old(a,d,q,keys,info):undefined;
  try{if(!K.on||K.keys===0||!info||!info.blocked||!q||q.tap||q.shield||q.off||q.kick||q.body||!d||!W[a.w])return r0;
    const Ti=info.Ti+(r0&&r0.shift||0),chd=info.how==='shield'?2:info.how==='off'?1:0;if(chd===0&&!W[d.w])return r0;
    const L=chd===1?((OFF[d.sh]||{}).L||.5):((W[d.w]||{}).L||.8),rho=massA(a,q,0)*(info.o&&info.o.quick?.8:1)/massD(d,chd,.42*L),dr=clamp((rho-.9)/1.1,0,1);
    let hi=-1;for(let i=0;i<keys.length;i++)if(Math.abs(keys[i][0]-Ti)<.02){hi=i;break}if(hi<0)return r0;
    /* inside a choreographed exchange the beat is fixed: only the size of the rebound changes there, not its timing */
    /* timing is never changed (a later or earlier recovery changes when he can answer the next blow); only the size */
    if(dr>0){const h=keys[hi][1];let n=0;for(let i=hi+1;i<keys.length&&n<3;i++){const k=keys[i];if(k[1]&&Object.keys(k[1]).length){k[1]=blendP(k[1],h,[.8,.8,.45][n]*dr);n++}}}
  }catch(e){F.impErr=(F.impErr||0)+1;F.impErrLast=e}return r0})(PLUG.keys);

/* ---------- springs ---------- */
PLUG.tick=(old=>(dt,men,T)=>{if(old)old(dt,men,T);if(!ACT.length&&!PAIRS.length)return;const cap=K.cap;
  for(let j=ACT.length;j--;){const m=ACT[j],r=m.imp;if(!r){ACT.splice(j,1);continue}r.t+=dt;
    /* the first 1/60 game-second after contact stays as steered (in a hit-stop or slow motion that is the freeze-frame) */
    if(r.t<.0166)continue;let any=0;const h=[0,0,0];
    for(let ch=0;ch<3;ch++){const s=r.c[ch];if(!s||!s.on)continue;const w=s.w,z=s.z,x=s.x,v=s.v;
      if(s.fu&&r.t<s.tc+.06){const f=s.fu,vp=dot(v,f),xp=dot(x,f),fr=r.t<s.tc?1-ex(-dt/.07):0;
        /* friction along the other blade while they touch; the crossguard stops the slide; off the point it is free */
        let dv=-vp*fr;if(xp<s.lo){for(let i=0;i<3;i++)x[i]+=f[i]*(s.lo-xp);if(vp<0)dv=-vp}else if(xp>s.hi)s.fu=null;for(let i=0;i<3;i++)v[i]+=f[i]*dv}
      for(let i=0;i<3;i++){v[i]+=(-w*w*x[i]-2*z*w*v[i])*dt;x[i]+=v[i]*dt;s.yv[i]+=(-w*w*s.y[i]-2*z*w*s.yv[i])*dt;s.y[i]+=s.yv[i]*dt}
      const l=hyp(x[0],x[1],x[2]);if(l>(r.ride>F.T?.5:cap)){const cap=r.ride>F.T?.5:K.cap;const q=cap/l;for(let i=0;i<3;i++){x[i]*=q;v[i]*=.5}}
      const ly=hyp(s.y[0],s.y[1],s.y[2]);if(ly>.6){for(let i=0;i<3;i++){s.y[i]*=.6/ly;s.yv[i]*=.5}}
      const g=ch===2?.9:.75;for(let i=0;i<3;i++)h[i]+=x[i]*g;if(r.t>1.1){s.on=0;x.fill(0);v.fill(0);s.y.fill(0);s.yv.fill(0)}else any=1}
    /* the torso follows the hands a moment later: pushed back = leans back, pushed across = chest turns, knees give */
    const tg=[clamp(1.05*h[1],-.30,.22),clamp(-1.25*h[0],-.32,.32),clamp(.30*h[1],-.06,.04),-clamp(.28*hyp(h[0],h[1],h[2]),0,.05)],wt=15,zt=.72;
    for(let i=0;i<4;i++){r.tv[i]+=(wt*wt*(tg[i]-r.tx[i])-2*zt*wt*r.tv[i])*dt;r.tx[i]+=r.tv[i]*dt}
    if(!any&&r.t>1.1){r.on=0;r.tx.fill(0);r.tv.fill(0);ACT.splice(j,1)}}
  for(let i=PAIRS.length;i--;){const p=PAIRS[i];p.t+=dt;if(p.t>.7||p.a.dead||p.d.dead){PAIRS.splice(i,1);continue}if(p.t<p.tc&&p.t>=.0166)ride(p,dt)}
})(PLUG.tick);

/* the attacker's contact point is held on the other blade's line (as it is now) at the place it has slid to */
function ride(p,dt){const{a,d}=p,ra_=a.imp,s=ra_&&ra_.c[p.ca];if(!s||!s.on||ra_.clip!==a.clip||(ra_.g??1)<.99)return;const ka=a.k||1,kd=d.k||1;
  p.sv*=ex(-dt/.09);p.sl+=p.sv*dt;if(p.sl<p.smin){p.sl=p.smin;if(p.sv<0){p.sv=0;p.caught=1}}else if(p.sl>p.smax){p.tc=p.t;return}
  /* where his blade was at the last solve, less the offset that was on it then = where the clip alone puts it */
  const Pa=B.world(a,BONE[p.ca],0,p.ca===2?.1:p.ra,0),base=add(Pa,dW(a,s.xa),-1);
  /* where the other blade will be this frame: as last solved, moved on by the change of its own offset since */
  const sd=d.imp&&d.imp.c[p.cd],gd=d.imp&&d.imp.g!=null?d.imp.g:1,mv=add(sd?dW(d,[sd.x[0]*gd-sd.xa[0],sd.x[1]*gd-sd.xa[1],sd.x[2]*gd-sd.xa[2]]):[0,0,0],[((d.kx||0)+(d.vx||0))*dt,((d.ky||0)+(d.vy||0))*dt,0]);let T;
  if(p.cd===2){const U=axis(d,13,1),cen=add(add(org(d,13),U,.095*kd),mv),h=dot(add(base,cen,-1),U),q=add(base,U,-h);T=add(q,p.su,p.sl);const r=add(T,cen,-1),rl=hyp(...r);if(rl>.3*kd)T=add(cen,r,.3*kd/rl)}
  else{const b=BONE[p.cd],U=axis(d,b,1),O=org(d,b);T=add(add(O,U,clamp(p.rd*kd+p.sl,.1*kd,((p.cd===1?(OFF[d.sh]||{}).L:(W[d.w]||{}).L)||.8)*kd)),mv)}
  const xn=dL(a,add(T,base,-1)),l=hyp(...xn);if(l>.5){p.tc=p.t;return}
  for(let i=0;i<3;i++){const v=(xn[i]-s.x[i])/dt;s.v[i]=clamp(v,-9,9);s.x[i]=xn[i]}ra_.ride=F.T+.05}

/* ---------- binds: the better lever moves the crossing ---------- */
/* who wins the bind: the same things clash.js weighs (skill, wind, blood, build) and the lever itself (two hands, weight) */
function lever(m){const k=kindOf(m),hp=clamp(m.hp/(m.max||1),0,1);return(.25+(m.skill||.3))**2*(.45+.55*(m.stam??1))*(.35+.65*hp)*((m.q&&m.q.agg)||1)**.5*((m.bk||1)*(m.k||1))**.7*(twoH(m)?1.3:k==='dual'?.92:1)*Math.pow(MW[m.w]||1.3,.2)}
function bindOf(m,o,c){const r=m.imp;if(r.bd&&r.bd.c===c)return r.bd;const ob=o.imp&&o.imp.bd;let s,ph;
  if(ob&&ob.o===m&&F.T-ob.t0<1.2&&ob.c===o.clip){s=-ob.s;ph=ob.ph}else{const lm=lever(m),lo=lever(o),bw=m.duel&&m.duel.bindW;s=clamp((lm-lo)/(lm+lo)*3,-1,1);
    /* if the choreography has already decided who wins this bind, show that man winning it */
    if(bw===m)s=Math.max(.35,Math.abs(s));else if(bw===o)s=-Math.max(.35,Math.abs(s));ph=(m.seed||.5)*40%6.28}
  r.bd={c,o,s,ph,t0:F.T,p:null,u:0};if(!BINDS.includes(m))BINDS.push(m);return r.bd}
function bindApply(m,P,c){if(!K.bind||!W[m.w])return;let C,d0,r0,o,w,amp=1;
  if(c.name==='lock'){const k=m.lk;if(!k||!k.bl||!k.C)return;C=k.C;o=k.a===m?k.b:k.a;d0=[-.30,.42,.86];r0=W[m.w].L*.36;w=sm(c.t/.22)*sm((k.D+.1-c.t)/.1)*sm((c.t-.12)/.4)}
  else{const con=c.con;if(!con||con.k!=='weapon'||!con.C)return;const t=c.t-c.Ti;if(t<.02)return;C=con.C;d0=con.d;r0=con.r;w=(t<con.hold?1:sm(1-(t-con.hold)/.15))*sm((t-.02)/.35);const du=m.duel;o=du?(du.a===m?du.b:du.a):null;if(c.name==='press')amp=.55}
  if(!o||o.dead||w<=0)return;const bd=bindOf(m,o,c),s=bd.s,tb=F.T-bd.t0,g=1-ex(-tb/.6),pu=.55*Math.sin(bd.ph+tb*5.3)+.45*Math.sin(bd.ph*1.3+tb*2.1),as=Math.abs(s);
  /* the crossing goes toward the weaker man and down */
  const dx=o.x-m.x,dy=o.y-m.y,dl=hyp(dx,dy)||1,sg=s>=0?1:-1,dsw=[dx/dl*sg,dy/dl*sg,0],sh=(.10*as*g+.035*pu)*amp,dW_=[dsw[0]*sh,dsw[1]*sh,-.035*as*g*amp*(m.k||1)];
  const CL=F.toL(m,[C[0]+dW_[0],C[1]+dW_[1],C[2]+dW_[2]]),rr_=clamp(r0*(1-.32*s*g*amp),.12,(W[m.w].L||.8)*.85);
  /* the stronger man turns his point in at the other's face, the weaker man's point is pushed out of line */
  const hO=F.toL(m,[o.x,o.y,1.55*(o.k||1)]);let qv=add(hO,CL,-1);qv=nrm(add(qv,d0,-dot(qv,d0)));const dd=nrm(add(d0,qv,.42*s*g*amp+.08*pu*amp));
  const tr=.004*Math.sin(F.T*37+bd.ph);
  for(let i=0;i<3;i++){P[HR+i]=mix(P[HR+i],CL[i]-dd[i]*rr_+(i===2?tr:0),w);P[WD+i]=mix(P[WD+i],dd[i],w)}
  P[LEAN]+=(.08*s*g+.03*pu)*w*amp;P[HY]+=.045*s*g*w*amp;P[HZ]-=.035*as*g*w*amp*(s<0?1.4:.5);P[TWIST]+=.06*pu*w*amp;
  bd.p=[C[0]+dW_[0],C[1]+dW_[1],C[2]+dW_[2]];bd.u=F.T;bd.w=w;bd.pu=pu}

/* ---------- applied after the engine's contact steering ---------- */
function apply(m,P){const r=m.imp;if(!r||m.dead)return;const c=m.clip;if(K.dbg){const s0=P[HR]+P[WD]+P[HL]+P[SN]+P[LEAN]+P[HZ]+P[HR+1]+P[WD+2];apply0(m,P,r,c);if(Math.abs(P[HR]+P[WD]+P[HL]+P[SN]+P[LEAN]+P[HZ]+P[HR+1]+P[WD+2]-s0)>1e-7)m._impT=F.T;return}apply0(m,P,r,c)}
function apply0(m,P,r,c){
  if(r.on){let g=1;if(c!==r.clip&&c&&c.con&&c.Ti<1e8){const t=c.t-c.Ti;g=clamp((-t-.1)/.1,0,1)}r.g=g;
    if(g>0){const rot=K.rot;for(let ch=0;ch<3;ch++){const s=r.c[ch];if(!s||!s.on)continue;const H=HC[ch],D=DC[ch],x0=s.x[0]*g,x1=s.x[1]*g,x2=s.x[2]*g;s.xa[0]=x0;s.xa[1]=x1;s.xa[2]=x2;if(Math.abs(x0)+Math.abs(x1)+Math.abs(x2)+Math.abs(s.y[0])+Math.abs(s.y[1])+Math.abs(s.y[2])<1e-6)continue;
      if(ch===2||s.al>=1){P[H]+=x0;P[H+1]+=x1;P[H+2]+=x2;P[D]+=s.y[0]*g;P[D+1]+=s.y[1]*g;P[D+2]+=s.y[2]*g;continue}
      let ux=P[D],uy=P[D+1],uz=P[D+2];const l=hyp(ux,uy,uz)||1;ux/=l;uy/=l;uz/=l;
      const pa=x0*ux+x1*uy+x2*uz,px=x0-pa*ux,py=x1-pa*uy,pz=x2-pa*uz,al=s.al;let q=(1-al)/Math.max(.15,s.r);const pl=hyp(px,py,pz)*q;if(pl>rot)q*=rot/pl;
      /* the hand takes part of it (elbow), the wrist turns the blade for the rest, so the contact point moves by the full offset */
      q*=l;P[H]+=al*px+pa*ux;P[H+1]+=al*py+pa*uy;P[H+2]+=al*pz+pa*uz;P[D]+=px*q;P[D+1]+=py*q;P[D+2]+=pz*q}
      P[LEAN]+=r.tx[0]*g;P[TWIST]+=r.tx[1]*g;P[HY]+=r.tx[2]*g;P[HZ]+=r.tx[3]*g}}
  if(c&&(c.locked||c.name==='press'&&c.probe)&&c.name!=='c_corps')bindApply(m,P,c)}

/* ---------- for the effects: where the blades cross now ---------- */
let lastT=-1;const LIVE=[];
function seg(m,ch){const b=BONE[ch],O=org(m,b),Y=axis(m,b,1),k=m.k||1,L=ch===1?((OFF[m.sh]||{}).L||.5):((W[m.w]||{}).L||.8);return[add(O,Y,.1*k),add(O,Y,L*k)]}
function closest(p0,p1,q0,q1){const d1=add(p1,p0,-1),d2=add(q1,q0,-1),r=add(p0,q0,-1),a=dot(d1,d1),e=dot(d2,d2),f=dot(d2,r),c=dot(d1,r),b=dot(d1,d2),den=a*e-b*b;
  let s=den>1e-9?clamp((b*f-c*e)/den,0,1):0,t=(b*s+f)/(e||1);if(t<0){t=0;s=clamp(-c/(a||1),0,1)}else if(t>1){t=1;s=clamp((b-c)/(a||1),0,1)}const P=add(p0,d1,s),Q=add(q0,d2,t);return[add(P,add(Q,P,-1),.5),hyp(P[0]-Q[0],P[1]-Q[1],P[2]-Q[2])]}
function live(){if(F.T===lastT)return LIVE;const dt=Math.max(1e-3,F.T-lastT);lastT=F.T;LIVE.length=0;
  for(const p of PAIRS){const{a,d}=p;let pt,dist;
    if(p.cd===2){const s=seg(a,p.ca===2?0:p.ca),U=axis(d,13,1),cen=add(org(d,13),U,.095*(d.k||1));let best=1e9;pt=s[1];for(let i=0;i<=6;i++){const x=add(s[0],add(s[1],s[0],-1),i/6),h=dot(add(x,cen,-1),U);if(Math.abs(h)<best){best=Math.abs(h);pt=add(x,U,-h)}}dist=best}
    else{const s=seg(a,p.ca===2?0:p.ca),t=seg(d,p.cd);[pt,dist]=closest(s[0],s[1],t[0],t[1])}
    p.v=mul(add(pt,p.pp,-1),1/dt);p.pp=pt;p.p=pt;p.on=dist<.07*((a.k+d.k)/2)&&p.t<.45;
    LIVE.push({k:p.k,a,d,p:pt,v:p.v,on:p.on,t:p.t,s:p.s*Math.max(0,1-p.t/.6)})}
  for(let i=BINDS.length;i--;){const m=BINDS[i],b=m.imp&&m.imp.bd;if(!b||F.T-b.u>.1){BINDS.splice(i,1);continue}if(b.s>=0&&b.p)LIVE.push({k:'bind',a:m,d:b.o,p:b.p,v:[0,0,0],on:true,t:F.T-b.t0,s:clamp(.25+.5*Math.abs(b.pu)*b.w,0,1)})}
  return LIVE}
Object.defineProperty(F,'contactSlide',{get:live,configurable:true});
F.IMPACT.state=()=>({act:ACT.length,pairs:PAIRS.length,binds:BINDS.length});
})();
