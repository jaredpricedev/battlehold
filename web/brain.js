/* brain.js - how fighters THINK in a duel, and the thinking shown on screen.
   Load after clash.js and fx.js. Wraps PLUG.begin / like / def / keys / defend / land / dmg / tick / duel, adds PLUG.brain / brainW / hitW
   (the three small hooks in clash.js, see brain.patch) and the exchange EX.bait. Captions are drawn by wrapping FX.draw.

   The model, per blow (read(d,a,q,o)):
   - the defender sees the tell of the wind-up after a reaction time (rank, gift, fatigue); a parry that starts after the blow is due fails ("a beat late");
   - in time, he reads the line right with a chance by skill, practice with this very blow (he counts what he has seen) and breath; otherwise he
     misreads it as a look-alike (other height, other side) and takes the wrong guard, drawn on screen;
   - too late to read, a man who has seen his foe's habit twice guesses it: right if the habit holds, wrong if the foe varies;
   - a feint shows one blow then switches: a defender who committed to the shown blow bites unless he sees the switch in time;
   - a skilled man may void (step out of reach) instead of parrying; a parried blow is remembered and the attacker drifts to other lines;
   - a man who parries may riposte at once; a tired man breaks measure to breathe; a bait (EX.bait) offers a line to see who bites.
   The engine's own pacing is kept: in clash.js the chance that a blow lands stays what the pace controller says, scaled by how well this read went. */
(()=>{
const F=Fight,{PLUG,A,R,rr,one,pick,clamp,gap,play,kindOf,shieldy,busy}=F,Rk=typeof Ranks!=='undefined'?Ranks:null,master=m=>Rk?Rk.master(m):m.st===2||!!m.awake,green=m=>Rk?Rk.green(m):m.st===0&&!m.gift;
const Brain=globalThis.Brain={stat:{},cfg:{pref:.25,graze:.4,grazeP:.6,grazeM:.45,hitMul:{3:2.6,2:1.35,1:.95},tell:.35,pt:.07},reset(){for(const k in Brain.stat)delete Brain.stat[k]},cap:null};
const st=k=>{Brain.stat[k]=(Brain.stat[k]||0)+1};
const live=()=>F.mode==='duel'||F.mode==='alone';
/* ---------- personalities: by style (and a little by gift) ---------- */
const PERS={drill:{fe:1,vo:.7,gu:1,ba:.6},wall:{fe:.3,vo:.15,gu:.8,ba:.8},dancer:{fe:1.2,vo:2.2,gu:1.1,ba:1.1},duelist:{fe:2.2,vo:1.4,gu:.7,ba:1.6},brawler:{fe:.3,vo:.15,gu:1.5,ba:.2},reaper:{fe:0,vo:.5,gu:1,ba:.3},twin:{fe:1,vo:1,gu:1,ba:1}};
const pers=m=>{
  const p=PERS[m.style]||PERS.drill;
  if(!m.encounters)return p;
  const factor=1+Math.min(.65,.18*m.encounters);
  return m.lesson==='cautious'?{...p,vo:p.vo*factor,gu:p.gu*factor}:{...p,fe:p.fe*factor,ba:p.ba*factor};
};
/* ---------- memory: what each man has seen of the other ---------- */
const bm=m=>m.bm||(m.bm={foe:null,fam:{},tr:{},prev:null,ff:0,par:{},last:null,last2:null,parriedAt:-9,cap:[],cl:null,fbite:0,frec:0,hurt:{},rest:-9,baitSeen:0,noteAt:-9,pend:null,pk:null});
Fight.season?.(bm({}));/* the record has one shape from the first meeting on */
const meet=(m,foe)=>{const b=bm(m);if(b.foe!==foe){b.foe=foe;b.fam={};b.tr={};b.prev=null;b.ff=0;b.par={};b.fbite=0;b.frec=0;b.hurt={};b.baitSeen=0}return b};
/* ---------- names of blows for captions ---------- */
const LBL={over:'overhead',neck:'neck cut',zwerch:'cross-cut',moulinet:'moulinet',mbeat:'beat',c_whip:'backhand',right:'cut from the right',back:'backhand',flick:'flick',rise:'rising cut',low:'low cut',reap:'low cut',thrust:'thrust',imbrocata:'thrust',cleave:'cleave',sweep:'sweep',hook:'low hook',shigh:'high thrust',slow:'low thrust',haymaker:'haymaker',slide:'slash',offcut:'off-hand cut',cross:'cross cut',lift:'lift',pincer:'pincer',c_upcut:'upcut',c_twoback:'backswing',passata:'thrust',drop:'drop thrust',twirl:'low cut',under:'low thrust',lunge:'lunge',leap:'leap',spin:'spinning cut',c_spincut:'spinning cut',c_vault:'vaulting cut'};
const label=q=>(q&&LBL[q.n])||(!q?'blow':q.tip?'thrust':q.h==='head'?'high cut':q.h==='legs'?'low cut':'flank cut');
const lineName=q=>q.h==='head'?'head':q.h==='legs'?'legs':'flank';
/* ---------- timing ---------- */
const sig=x=>1/(1+Math.exp(-x));
function timing(a,d,q,o){const W=F.W[a.w]||{spd:1},tired=1-a.stam,rk=master(a)?Rk.TM:green(a)?Rk.TG:{w:1};
  const v=Math.max(.3,W.spd*(1+.25*a.skill-.22*tired+a.q.spd)/(q.fast||1)),Tw=(o.quick?.20:.36)*(q.tw||1)*rk.w/v,Ts=(q.tip?.13:.155)/v;return{Tw,Ti:Tw+Ts+(q.turn?.16:0)}}
const reactT=d=>Math.max(.04,(.16-.10*d.skill)*(1+.9*(1-d.stam))*(d.gift==='sight'&&d.awake?.6:1)*(d.awe>F.T?1.4:1)*(d.blind>F.T?2.2:1));
/* cut twice on the same line by this man, and not stopped it since: he waits for it now, and meets it another way */
const wary=(b,q)=>(b.hurt[q.h]||0)>=2;
function readP(d,a,q,o,b){let p=.36+.62*d.skill-.18*a.skill;const fam=b.fam[q.n]||0;p+=Math.min(.14,.045*fam)*(d.gift==='hands'&&d.awake?2:1);if(wary(b,q))p+=.22;p-=.20*(1-d.stam);if(o.rip||o.riposte)p-=.07;if(q.heavy)p+=.05;
  if(d.gift==='sight'&&d.awake)p+=.10;if(d.gift==='still'&&d.awake)p+=.05;if(a.gift&&a.awake)p-=.04;if(d.blind>F.T)p-=.3;if(d.awe>F.T)p-=.1;if(shieldy(d))p+=.04;return clamp(p,.12,.96)}
function habit(b){if(!b.prev)return null;let best=null,tot=0,bc=0;for(const k in b.tr){if(k.startsWith(b.prev+'>')){const c=b.tr[k];tot+=c;if(c>bc){bc=c;best=k.slice(b.prev.length+1)}}}return bc>=2&&bc/tot>=.5?{n:best,s:bc/tot}:null}
/* a look-alike of this blow: other height on the same side, or the other side at the same height */
function lookalike(a,q){const k=kindOf(a),c=[];for(const n in A){const x=A[n];if(!x||x===q||x.w<=0&&!x.n||x.k&&!x.k.includes(k)||x.wpn&&!(self.Arms&&Arms.on&&x.wpn.includes(a.w))/*lead r9: no other weapon's moves*/||x.kick||x.body||x.shield||x.dirt||x.air||x.turn||x.gift||x.rank)continue;if(!x.h)continue;const dh=x.h!==q.h?1:0,ds=Math.abs((x.s||0)-(q.s||0))>.5?1:0;if(dh+ds===1&&!!x.tip===!!q.tip)c.push(x)}return c.length?one(c):q.h==='head'?A.right||q:A.over||q}
/* ---------- the read ---------- */
function leaves(d,a,q,o){const b=meet(d,a),ba=meet(a,d),tm=timing(a,d,q,o),rt=reactT(d),pt=Brain.cfg.pt,tell=Brain.cfg.tell,L=[],ad=(k,w,fail,x)=>{if(w>1e-4)L.push({k,w,fail,...x})};
  let pr=readP(d,a,q,o,b);const late=sig(-(tm.Ti-(tell*tm.Tw+rt+pt))/.03),P=pers(d),hb=habit(b);let rest=1;
  if(o.feint&&A[o.feint]){const g=A[o.feint],sl2=sig((tm.Ti+.06-(.7*tm.Tw+.03+rt*1.15+pt))/.03),pcm=clamp(.86-.55*d.skill+(P.gu-1)*.18-(master(d)?.05:0),.12,.9)*Math.pow(.85,Math.min(4,b.ff)),pf=clamp(.40+.5*d.skill-.1*a.skill+.05*Math.min(3,b.ff),.2,.95),rec=sl2*pf;
    ad('bite',pcm*(1-rec),1,{q2:g});ad('recover',pcm*rec,0);rest=1-pcm;pr=clamp(pr-.08,.1,.96)}
  const tip=q.tip||q.heavy||q.leap,pv=!F.canBack(d)?0:clamp((tip?.30:.12)*P.vo*(.4+.8*d.skill)*(master(d)?1:.6)*(shieldy(d)?.3:1)*(o.fl?.2:1)*(d.stam<.25?.4:1),0,.35);
  const w1=rest*late;if(w1>0){const pg=hb?clamp(.5*hb.s*(.6+.4*d.skill),0,.6):0;if(hb&&hb.n===q.n)ad('guessok',w1*pg,0);else if(hb)ad('guessbad',w1*pg,1,{q2:A[hb.n]||lookalike(a,q)});ad('late',w1*(1-pg),1,{late:1})}
  const w2=rest*(1-late);ad('void',w2*pv*pr,0);ad('read',w2*(1-pv)*pr,0);ad('mis',w2*(1-pr),1,{q2:lookalike(a,q)});
  return{L,pf:L.reduce((s,x)=>s+(x.fail?x.w:0),0),tm,rt}}
function guard(d,q){const S=F.STYLES[d.style]||F.STYLES.drill,low=q.h==='legs',z={};
  if(shieldy(d)&&!q.kick&&!q.body)z.shield=(low?3:5)*S.def.shield*(d.gift==='wind'&&d.awake?.3:1);
  if(!q.shield&&!q.kick&&!q.body&&!q.dirt&&F.W[d.w])z.parry=(kindOf(d)==='spear'?1.2:3)*S.def.parry;
  if(kindOf(d)==='dual'&&!q.shield&&!q.kick&&!q.body)z.off=S.def.off||1.5;
  z.dodge=.3*S.def.dodge;if(d.bm&&wary(d.bm,q)){if(z.shield)z.shield*=2;else if(F.canBack(d))z.dodge+=4}if(q.kick||q.body)return'dodge';const h=pick(z);return h||'parry'}
function sample(L,gf,gs){let t=0;const w=L.map(x=>{const v=x.w*(x.fail?gf:gs);t+=v;return v});let r=R()*t;for(let i=0;i<L.length;i++){r-=w[i];if(r<=0)return L[i]}return L[L.length-1]}
/* decide this blow: returns {how,leaf}. pace: a hit chance fixed by the pace controller (clash.js), or null for the engine */
function decide(d,a,q,o,pace,tr){const R_=leaves(d,a,q,o);
  if(Brain.force){const k=Brain.force,tm=R_.tm,leaf=k==='bite'&&o.feint&&A[o.feint]?{k,fail:1,q2:A[o.feint]}:k==='mis'?{k,fail:1,q2:lookalike(a,q)}:k==='late'?{k,fail:1,late:1}:{k,fail:0};return{how:leaf.fail?'hit':k==='void'?'dodge':guard(d,q),leaf,tm,rt:R_.rt}}let gf=1,gs=1;
  if(pace!=null){const want=clamp(pace*(Brain.cfg.hitMul[tr]||1)*clamp(R_.pf/Brain.cfg.pref,.25,3.2),0,.92);gf=R_.pf>1e-4?want/R_.pf:0;gs=R_.pf<.9999?(1-want)/(1-R_.pf):1}
  const leaf=sample(R_.L,gf,gs);let how;
  if(leaf.fail)how='hit';else if(leaf.k==='void')how='dodge';else how=guard(d,q);
  return{how,leaf,tm:R_.tm,rt:R_.rt,defense:(1-R_.pf)*gs/Math.max(.0001,R_.pf*gf+(1-R_.pf)*gs)}}
/* ---------- captions ---------- */
const LIFE=1.5;
function cap(m,txt,pri,delay,kind){if(!live()||!m.duel)return;const b=bm(m),L=b.cap,T0=F.T+(delay||0);let at=T0;
  while(L.length&&F.T-L[0].at>LIFE+.4)L.shift();const p=pri===2&&(kind==='r')?3:pri,l=L[L.length-1];
  if(l&&l.at+.8>at){if(p>l.p){l.end=Math.min(l.end||9e9,at+.3)}else if(p===l.p&&p>1){at=l.at+.8;if(at-T0>1.0)return}else return}
  else if(p<2&&R()<.3)return;
  if(L.length>3)L.shift();L.push({at,txt,k:kind||'n',p,end:9e9})}
function noteLog(s){if(!live()||F.T>=(Brain.noteAt||0)&&F.T-(Brain.noteAt||-9)<2.4)return;Brain.noteAt=F.T;F.note(s)}
Brain.cap=cap;
const STORY={
 read:(d,a,q,x)=>[`reads the ${label(q)}`,1,'g'],guessok:(d,a,q)=>[`knew the ${label(q)} was coming`,2,'g'],recover:()=>['sees the feint, recovers',2,'g'],void:(d,a,q)=>[q.tip?'steps out of the thrust':`voids the ${label(q)}`,2,'b'],
 mis:(d,a,q,x)=>[`takes it for a ${label(x.q2)}`,2,'r'],bite:()=>['bites on the feint',2,'r'],late:(d)=>[d.stam<.5?'tired, a beat late':'a beat late',2,'r'],guessbad:(d,a,q,x)=>['guesses wrong',2,'r']};
/* ---------- hooks: the attacker ---------- */
const ob=PLUG.begin;PLUG.begin=(a,d,o)=>{if(ob)ob(a,d,o);if(!a.duel||a.duel!==d.duel||!live())return;const b=meet(a,d);
  if(!o.force&&!o.name&&!o.feint&&!o.how&&a.skill>.45&&!shieldy(a)&&kindOf(a)!=='spear'&&kindOf(a)!=='two'){const pf=(.06+.14*a.skill)*pers(a).fe*(1+.3*b.fbite-.35*b.frec);if(R()<pf)o.feint=one(kindOf(a)==='axe'?['over','right']:['over','right','back'])}
  if(F.T-b.parriedAt<.9&&(o.quick||o.flurry)&&!o.feint&&F.T-(b.ripAt||-9)>2.5){o.rip=1;b.ripAt=F.T;st('ripostes');if(F.T-(b.ripCap||-99)>7){b.ripCap=F.T;cap(a,'ripostes',2,.05,'g')}}
  if(o.feint&&A[o.feint]){st('feints');cap(a,`feints ${label(A[o.feint])}`,2,.05,'a')}};
const ol=PLUG.like;PLUG.like=(a,q,d)=>{let w=ol?ol(a,q,d):1;if(!d||!a.duel||a.duel!==d.duel)return w;const b=bm(a),bd=bm(d);if(b.foe===d){w/=1+.5*(b.par[q.n]||0)}if(bd.foe===a){w/=1+.22*(bd.fam[q.n]||0)}if(q.n===b.last2)w*=.6;return w};
PLUG.brainW=(x,n)=>{if(!x.duel)return 1;const y=x.duel.a===x?x.duel.b:x.duel.a,b=bm(x),by=bm(y);let w=1;if(b.foe===y)w/=1+.5*(b.par[n]||0);if(by.foe===x)w/=1+.22*(by.fam[n]||0);if(n===b.last2)w*=.5;return w};
const ok=PLUG.keys;PLUG.keys=(a,d,q,keys,inf)=>{const r=ok?ok(a,d,q,keys,inf):undefined;if(a.duel&&a.duel===d.duel&&!q.tap){const b=meet(d,a),ba=bm(a);b.fam[q.n]=(b.fam[q.n]||0)+1;if(b.prev)b.tr[b.prev+'>'+q.n]=(b.tr[b.prev+'>'+q.n]||0)+1;b.prev=q.n;if(inf.o&&inf.o.feint)b.ff++;if(ba.last&&ba.last!==q.n)ba.last2=ba.last;ba.last=q.n}return r};
/* ---------- hooks: the defender ---------- */
function setPend(d,a,dec,q,o){if(F.inspecting)d.reading={at:F.T,k:dec.leaf.k,chance:dec.defense};const b=bm(d),L=dec.leaf;const learnt=!L.fail&&L.k==='read'&&wary(b,q);b.pend={a,T:F.T,k:L.k,q2:L.q2||null,late:L.late?(.07+.06*R()):0,void:L.k==='void',graze:L.fail&&R()<(L.k==='late'?Brain.cfg.grazeP:L.k==='mis'||L.k==='guessbad'?Brain.cfg.grazeM:0),feint:o.feint||null};
  const [txt,pri,kind]=learnt?[`has learned the ${label(q)}`,2,'g']:(STORY[L.k]||STORY.read)(d,a,q,L);if(learnt)st('learned');const at=Math.max(.02,dec.tm.Tw*Brain.cfg.tell+dec.rt);
  if(learnt||!(L.k==='read'&&(o.fl||o.quick)&&R()<.7)){cap(d,txt,pri,at,kind)}
  switch(L.k){case'read':st('reads');break;case'guessok':st('reads');st('guesses');break;case'recover':st('reads');st('recovers');break;case'void':st('reads');st('voids');break;case'mis':st('misreads');break;case'bite':st('bites');break;case'late':st('lates');if(b.pend.graze)st('grazes');break;case'guessbad':st('guesses');st('misreads');break}
  if(L.fail&&pri>1&&!o.fl){if(L.k==='bite')noteLog(`${d.name} bites on ${a.name}'s feint.`);else if(L.k==='mis')noteLog(`${d.name} takes the ${label(q)} for a ${label(L.q2)}.`);else if(L.k==='late')noteLog(`${d.name} is a beat late.`)}
  else if(L.k==='void'&&pri>1)noteLog(`${d.name} steps out of reach.`)}
const skipQ=q=>q.kick||q.body||q.shield||q.dirt||q.off;
const odf=PLUG.def;PLUG.def=(d,a,q,o)=>{const base=odf?odf(d,a,q,o):0;if(!live()||!a.duel||a.duel!==d.duel||d.shoots||!F.W[d.w]||skipQ(q))return base;
  if(o.how||F.orders?.player(d)){return base}   /* clash.js decided with PLUG.brain below: only the picture is ours */
  if(d.clip&&!d.clip.soft&&!o.force)return base;
  meet(d,a);const dec=decide(d,a,q,o,null);o.how=dec.how;setPend(d,a,dec,q,o);return base};
PLUG.brain=(S,x,y,q,o,p)=>{if(F.orders?.player(y)||o.fin||q.kick||q.body||q.shield||q.dirt||!F.W[y.w])return null;
  if(!o.feint&&!o.how&&x.skill>.45&&kindOf(x)!=='spear'&&kindOf(x)!=='two'&&!q.heavy&&!q.turn&&!q.air){const bx=meet(x,y),pf=(o.fl?.05:.22)*pers(x).fe*(.6+.6*x.skill)*Math.max(.3,1+.5*bx.fbite-.4*bx.frec);if(R()<pf)o.feint=one(kindOf(x)==='axe'?['over','right']:['over','right','back'])}const dec=decide(y,x,q,o,p,S.tr);PLUG._bd=dec;return dec.how};
PLUG.hitW=(x,y)=>x.clip&&x.clip.graze?Brain.cfg.graze:1;
/* the picture: wrong guard, late guard, void */
const od=PLUG.defend;PLUG.defend=(d,a,q,how,inf)=>{const b=d.bm;let p=b&&b.pend;
  /* clash.js path: the decision came from PLUG.brain just before F.attack: make the pend now */
  if(!p&&PLUG._bd&&live()&&a.duel&&a.duel===d.duel){const dec=PLUG._bd;PLUG._bd=null;if(dec&&(dec.how===how)){setPend(d,a,dec,q,inf.o||{});p=bm(d).pend}}
  PLUG._bd=null;if(!p||p.a!==a||F.T-p.T>.08){return od?od(d,a,q,how,inf):false}b.pend=null;
  if(a.clip){a.clip.bk=p.k;if(p.graze)a.clip.graze=1}
  const De=inf.De,be=inf.be,fh=inf.fh;
  if(p.void&&how==='dodge'){play(d,'dodge',[[be,{},0],[De,{hip:[0,-.12,.92],lean:-.10,hp:-.1,hl:[-.34,.26,1.22]},1],[De+.36,{},0]],{Ti:De,back:.8,bt:inf.react+.04,kd:'back',face:fh});return true}
  if(how==='hit'&&(p.q2||p.late)&&F.W[d.w]){const q2=p.q2||q,L=p.late||0,dz=(q2.h==='head'?.28:q2.h==='legs'?-.5:0)-(q.h==='head'?.28:q.h==='legs'?-.5:0),lc=[inf.lc[0]+(p.q2?((q2.s||0)-(q.s||0))*-.18:0),inf.lc[1],inf.lc[2]+(p.q2?dz:0)];
    if(shieldy(d)){const n_=F.SHN[q2.h],lw=q2.h==='legs';play(d,'block',[[be+L,{},0],[De+L*.6,{hip:[0,-.04,lw?.78:q2.h==='head'?.88:.87],lean:lw?.30:.10,twist:.22,hl:[lc[0],lc[1]-.1,lc[2]],sn:n_,hp:.05},1],[De+L+.16,{hl:[lc[0]*.8,lc[1]-.20,lc[2]-.02],sn:n_,hip:[0,-.08,.86],lean:.02,twist:.16},1],[De+L+.40,{},0]],{Ti:De+L*.6,face:fh});return true}
    const pd=F.PAR[q2.h](q2.s),tw=kindOf(d)==='two',rp=tw?.16:F.W[d.w].kind==='spear'?.30:F.W[d.w].L*.42;
    play(d,'parry',[[be+L,{},0],[De+L*.6,{hip:[0,-.02,q2.h==='legs'?.80:.90],lean:.06,twist:q2.s>0?.35:-.15,wd:pd,hr:[lc[0]-pd[0]*rp,lc[1]-pd[1]*rp,lc[2]-pd[2]*rp]},1],[De+L+.14,{wd:[pd[0]-.3*(q2.s||1),pd[1]+.2,pd[2]]},1],[De+L+.40,{},0]],{Ti:De+L*.6,face:fh});return true}
  return od?od(d,a,q,how,inf):false};
const oland=PLUG.land;PLUG.land=(a,d,q,how,du)=>{if(oland)oland(a,d,q,how,du);if(!du||!live()||q.tap||a.clip&&a.clip.probe)return;const b=meet(a,d),bd=bm(d),k=a.clip&&a.clip.bk;
  if(how!=='hit'){b.par[q.n]=(b.par[q.n]||0)+1;if(how!=='dodge')bd.parriedAt=F.T;if(k==='recover')b.frec++;const r=meet(d,a);if(r.hurt[q.h])r.hurt[q.h]=Math.max(0,r.hurt[q.h]-.75)}
  else{b.par[q.n]=Math.max(0,(b.par[q.n]||0)-2);if(k==='bite')b.fbite++;const r=meet(d,a);r.hurt[q.h]=(r.hurt[q.h]||0)+1;if(a.clip&&a.clip.rip){noteLog(`${a.name}'s riposte lands.`)}}};
const odm=PLUG.dmg;PLUG.dmg=(a,d)=>(odm?odm(a,d):1)*(a.clip&&a.clip.graze?Brain.cfg.graze:1);
/* ---------- the tired man breaks measure; clips he starts show as thoughts ---------- */
const CLIPCAP={c_breath:['breaks measure to breathe',2,'b'],breathe:['breaks measure to breathe',2,'b'],c_feint:['feints',1,'a'],c_leapback:['springs clear',1,'b'],c_bind:['binds the blades',1,'n'],c_spinout:['spins out of reach',1,'b'],c_turn:['turns his back on him',2,'a']};
const otk=PLUG.tick;PLUG.tick=(dt,men,T)=>{if(otk)otk(dt,men,T);if(!live())return;for(const m of men){if(m.dead||m.see||!m.duel)continue;const b=bm(m),c=m.clip;if(c!==b.cl){b.cl=c;const e=c&&CLIPCAP[c.name];if(e&&(c.name!=='c_breath'&&c.name!=='breathe'||m.stam<.8)&&(c.name!=='c_breath'||F.T-b.rest>1.5)){if(c.name==='c_breath'||c.name==='breathe'){b.rest=F.T;st('breathes')}cap(m,e[0],e[1],0,e[2])}}
    const S=m.duel.myClash;if(S&&m===m.duel.a&&S.name!==b.sn){b.sn=S.name;if(S.name==='press'&&S.gen){const x=S.cap||null}}}};
/* engine duels: a tired man steps back to breathe, the fresh one presses */
const odu=PLUG.duel;PLUG.duel=(d,dt,D)=>{if(odu&&odu(d,dt,D))return true;if(d.cho||d.q||!live())return false;const{a,b}=d;if(busy(a)||busy(b)||D>3.2)return false;
  for(const[t,f]of[[a,b],[b,a]])if(t.stam<.45&&f.stam-t.stam>.18&&F.T-bm(t).rest>3&&R()<dt*.7&&F.W[t.w]){bm(t).rest=F.T;st('breathes');d.t=Math.max(d.t,1.4);
    play(t,'breathe',[[.4,{lean:.38,hip:[0,-.04,.84],hp:-.15,hr:[.34,.16,.86]},0],[1.1,{lean:.30,hip:[0,-.04,.86],hp:-.2},0],[1.5,{},0]],{soft:1});cap(t,'breaks measure to breathe',2,0,'b');cap(f,'presses while he is tired',1,.3,'a');d.want=0;return false}
  return false};
/* ---------- the bait: an opening is offered; a man who reads it lets it be, one who bites is answered at once ---------- */
const CFG=globalThis.Clash&&Clash.CFG;if(CFG){CFG[3].ex.bait=1.4;CFG[2].ex.bait=1.0;CFG[1].ex.bait=.8;CFG[3].ex.feint=1.8;CFG[2].ex.feint=1.5}
const reachTo=m=>(1.0+(kindOf(m)==='spear'?.95:F.W[m.w].r*.95))*m.k;
function* baitEx(S){const{a,b}=S,ia=a.skill*(.4+.6*a.stam)*(.6+.8*pers(a).ba)+R()*.15,ib=b.skill*(.4+.6*b.stam)*(.6+.8*pers(b).ba)+R()*.15,x=ia>=ib?a:b,y=x===a?b:a;
  if(!F.W[x.w]||!F.W[y.w]||x.dead||y.dead||busy(x)||busy(y))return;const eng=(reachTo(a)+reachTo(b))/2;S.wantT=eng+.25;S.wv=1.4;S.spin=0;const t0=S.t;yield()=>Math.abs(gap(a,b)-S.wantT)<.16||S.t-t0>1.1;
  if(x.dead||y.dead||busy(x)||busy(y))return;st('baits');const line=R()<.6?'head':'flank',op=line==='head'?{hip:[0,0,.92],lean:-.02,hr:[.46,.16,.84],wd:[.45,.55,-.7],hl:[-.34,.2,.96]}:{hip:[0,0,.93],lean:-.04,hr:[.30,.14,1.62],wd:[.1,-.2,.97],hl:[-.30,.2,1.34]};
  play(x,'c_bait',[[.22,op,1],[.95,op,0],[1.25,{},0]],{soft:1,mine:1,rate:30});cap(x,`baits the ${line}`,2,.1,'a');F.T>0&&0;yield .35;
  const b0=bm(y),see=clamp(y.skill*.85-.1*x.skill+(master(y)?.05:0)+.18*Math.min(2,b0.baitSeen)-(y.stam<.4?.1:0),.05,.92),take=clamp((1-see)*(.55+.4*pers(y).gu-.2*pers(y).ba)+.05,.04,.9);b0.baitSeen++;
  if(R()>take){cap(y,'sees the bait',2,0,'g');st('baitsRefused');yield .8;return}
  const pickBlow=(m,f,ln)=>{const c=F.choices(m,f),z={};for(const n in c){const q=A[n];if(q&&q.wind&&q.wind.hr&&q.end&&q.end.hr&&q.cd&&!q.off&&!q.both&&(!ln||q.h===ln)&&!q.heavy&&!q.turn&&!q.air&&!q.gift&&!q.kick&&!q.body&&!q.shield&&!q.dirt&&!q.rank&&!q.far&&!q.tip===!q.tip)z[n]=c[n]}return Object.keys(z).length?pick(z):null};
  const nm=pickBlow(y,x,line==='head'?'head':'body');if(!nm)return;cap(y,'takes the bait',2,0,'r');st('baitTaken');
  const voidIt=F.canBack(x)&&R()<.5,t1=F.attack(y,x,{name:nm,how:voidIt?'dodge':'parry',quick:1,force:1});if(typeof t1!=='number')return;
  if(voidIt){bm(x).pend={a:y,T:F.T,k:'void',void:true,q2:null,late:0,graze:0};st('voids')}
  S.ok=1;yield t1+.08;if(x.dead||y.dead)return;{const bx=bm(x);if(F.T-(bx.ripCap||-99)>7){bx.ripCap=F.T;cap(x,'ripostes',2,0,'g')}}st('ripostes');bm(x).ripAt=F.T;const hitIt=R()<.72,n2=pickBlow(x,y,null);if(!n2){S.ok=0;return}const t2=F.attack(x,y,{name:n2,quick:1,force:1,how:hitIt?'hit':'parry'});if(typeof t2!=='number'){S.ok=0;return}
  if(hitIt)noteLog(`${x.name} baits ${y.name} and punishes it.`);yield t2+.3;S.ok=0}
if(globalThis.Clash&&Clash.EX)Clash.EX.bait=baitEx;
/* ---------- the captions on the overlay ---------- */
const COL={g:['#e9f1d2','#3b6b2c'],r:['#f6dcd2','#a2321f'],a:['#f7ebc4','#b5801d'],b:['#dbe9ef','#2f6a84'],n:['#f1e8d2','#6b5a42']};
function drawCaps(g,pr,k,V,mode){if(mode!=='duel'&&mode!=='alone')return;const cw=V.w/(V.dpr||1),fs=clamp(Math.round(cw/46),14,21),T=F.T;
  g.save();g.font=`italic 700 ${fs}px "Alegreya Sans",Optima,sans-serif`;g.textAlign='center';g.textBaseline='middle';
  for(const m of F.men){const b=m.bm;if(!b||!b.cap.length||m.dead||m.see||!m.duel)continue;
    const vis=b.cap.filter(c=>T>=c.at&&T-c.at<LIFE&&T<c.end+.3).slice(-1);if(!vis.length)continue;const p=pr([m.x,m.y,(2.16+.12)*m.k+(m.z>1?m.z:0)]),f=m.duel.a===m?m.duel.b:m.duel.a,pf=pr([f.x,f.y,2.2*f.k]),sg=Math.abs(pf[0]-p[0])<8?(m.t?1:-1):(p[0]<pf[0]?-1:1),base=p[1]-fs-38;
    for(let i=0;i<vis.length;i++){const c=vis[vis.length-1-i],age=T-c.at,al=Math.min(age>LIFE-.4?(LIFE-age)/.4:1,c.end<9e9?Math.max(0,(c.end+.3-T)/.3):1,age/.08),rise=10*(1-Math.pow(1-Math.min(1,age/.5),2)),y0=base-rise,top=(fs+8)/2+4,y=y0>=top?y0:Math.max(top,pr([m.x,m.y,0])[1]+fs+12-rise*.3),w=g.measureText(c.txt).width+16,h=fs+8,col=COL[c.k]||COL.n,x=p[0];
      g.globalAlpha=Math.max(0,al)*(i?.75:1);g.fillStyle=col[0];g.strokeStyle=col[1];g.lineWidth=2;g.beginPath();g.roundRect(x-w/2,y-h/2,w,h,h/2);g.fill();g.stroke();
      if(i===0&&y0>=top){g.beginPath();g.moveTo(x-5,y+h/2-1);g.lineTo(x,y+h/2+6);g.lineTo(x+5,y+h/2-1);g.closePath();g.fillStyle=col[0];g.fill();g.stroke();g.beginPath();g.moveTo(x-4,y+h/2-1.5);g.lineTo(x+4,y+h/2-1.5);g.strokeStyle=col[0];g.lineWidth=3;g.stroke()}
      g.fillStyle='#2a1a12';g.fillText(c.txt,x,y+.5)}}
  g.restore()}
if(self.FX){const od=FX.draw;FX.draw=(g,pr,k,V,mode)=>{if(od)od(g,pr,k,V,mode);try{drawCaps(g,pr,k,V,mode)}catch(e){}}}
Brain.leaves=leaves;Brain.decide=decide;Brain.bm=bm;Brain.label=label;
})();
