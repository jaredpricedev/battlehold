/* wounds.js (round 7, lane 1): where blows land and what they do to a living man. Replaces wounds_stub.js and keeps its whole
   contract: m.lost m.wnd m.bleed m.gore m.maim, Fight.gore, Fight.sever/addWound/maim, hooks.sever/wounded/maimed (see the stub).
   - Where: a blow lands on the body part nearest its contact point (limbs are capsules between joint origins, the head a sphere,
     torso and pelvis boxes); arrows and bolts land where fight.js stuck them. Kind (cut, stab, crush, arrow) comes from the weapon;
     armour from rank and helmet; mail and plate turn many cuts into crushes (a broken arm that hangs, not a cut).
   - Living with wounds: bleeding by severity and place (m.bleed, drained every step, clotting over ~8 s); a bad weapon arm gives
     slower, weaker blows and hangs between them; a bad shield arm sags, then lets the shield fall; a leg wound feeds react.js's limp
     and slows the feet; a head blow dazes.
   - Cutting off (gore 2): only edges, only big blows (heavy, crit, two-handed, axe) against little armour; heads only on a killing
     blow from a heavy edge. Weapon arm or leg off: he goes down maimed. Shield arm off: he may fight on, bleeding hard.
   - Maimed and dying (gore >= 1): some killing blows (gut, leg, arm) put him down alive for a few seconds. He is out of his duel and
     of band targeting, others can finish him. Puppet clips with planted hands and knees: kneeling and clutching, crawling on hands
     and knees, dragging himself on his belly, writhing, reaching out. He dies through Fight.hurt with his maimer as the attacker.
   Hooks, all wrapped: PLUG.wound tough kill tick pose feet duel0 dmg time def; Band.tick (maimed men are not fighters);
   Fight.reset (own random stream: wound decisions never shift the fight's own draws). Death clips: DEATHS w_expire w_bleed w_headless.
   Extra data (not contract, may change): m.wq {arm,sh,leg,dz} how his wounds hamper him; m.wp his puppet while maimed (wp.act.n = kneel,
   crawl, drag, writhe, reach or a fall); m.maim.end when he will die; a wound made by a cut gets w.stump = the joint that came off.
   self.Wounds: cfg (rate knobs: cut, head, maim, bleed, dur, crawl, maxDying), stat (counters), prof (timing), where(m,C), wq(m). */
(()=>{
const F=Fight,B=Body,H=F.hooks,PLUG=F.PLUG,W=F.W,PI=Math.PI,hyp=Math.hypot,sin=Math.sin,cos=Math.cos;
const clamp=(x,a,b)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t,sm=t=>t<=0?0:t>=1?1:t*t*(3-2*t),ang=F.ang;
const{HX,HY,HZ,LEAN,ROLL,TWIST,HYAW,HPIT,HL,HR,WD,SN,PL}=B,FALL=25,SLIDE=26,LOOSE=27,AIR=28,NP=30;
if(F.gore==null)F.gore=2;
const KIDS={2:[2],3:[3,4,13],4:[4,13],5:[5,6,14],6:[6,14],7:[7,8,9],8:[8,9],10:[10,11,12],11:[11,12]};F.LOST_KIDS=KIDS;
const STUMP={2:1,3:1,4:3,5:1,6:5,7:0,8:7,10:0,11:10};
/* tunables and counters */
const K={cut:1,head:1,maim:1,bleed:1,dur:1,crawl:1,maxDying:8};
const ST={wounds:0,cuts:0,heads:0,maims:0,expired:0,bled:0,arrows:0,byJ:{},byKind:{},err:0,last:null};
/* own random stream */
let sd=48271;const r=()=>(sd=(sd*16807)%2147483647)/2147483647,rr=(a,b)=>a+(b-a)*r();
const BL=[],ML=[],LG=[];
{const o=F.reset;F.reset=s=>{const x=o(s);if(s){sd=(Math.imul(Math.round(s)|0,2654435761)>>>0)%2147483646+1;for(let i=0;i<4;i++)r()}BL.length=ML.length=LG.length=0;return x}}
/* ---------------------------------------------------------------- armour and weapons */
const HELM={none:0,m_hood:.2,m_fur:.2,m_cap:1,m_kettle:1.1,m_crest:1.7,m_tail:1.7,m_wolf:1.5,m_great:2};
function armAt(m,j){if(j===2){const h=m.look&&m.look.helm;return!h?0:HELM[h]??1}const s=m.st|0;return j<=1?[0,1,2][s]:[0,.75,1.7][s]}
const EDGE={w_sword:.5,w_long:.6,w_falch:.65,w_axe:1,w_great:.9,w_pole:.85,w_knife:.12,o_falch:.4,o_knife:.08},BLUNT={w_mace:1,w_club:1,w_maul:1};
function blowOf(a,q){if(self.Arms&&Arms.on){const z=Arms.blow(a,q);if(z)return z}/*lead r9*/if(q.kick||q.body||q.shield||q.butt)return{k:'crush',w:'',e:0};const w=q.off?a.sh:a.w;if(q.tip)return{k:'stab',w,e:0};
  if(BLUNT[w]||w==='w_spear'||!EDGE[w])return{k:'crush',w,e:0};return{k:'cut',w,e:EDGE[w]}}
/* ---------------------------------------------------------------- where it lands */
const SEG=[[3,4,.062],[4,13,.052],[5,6,.062],[6,14,.052],[7,8,.08],[8,9,.062],[10,11,.08],[11,12,.062]];
const BOX={1:[-.19,.19,-.13,.15,.06,.56],0:[-.17,.17,-.12,.13,-.16,.08]},HC=[0,.02,.11],HRAD=.115;
const org=(m,j)=>{const M=m.M,o=j*12;return[M[o+9],M[o+10],M[o+11]]};
function where(m,C){const k=m.k||1;let bj=1,bd=1e9,bl=[0,.14,.3];
  for(const j of[1,0]){const l=B.local(m,j,C),b=BOX[j],p=[clamp(l[0],b[0],b[1]),clamp(l[1],b[2],b[3]),clamp(l[2],b[4],b[5])];let d=hyp(l[0]-p[0],l[1]-p[1],l[2]-p[2]);
    if(d===0){const f=[l[0]-b[0],b[1]-l[0],l[1]-b[2],b[3]-l[1],l[2]-b[4],b[5]-l[2]];let i=0;for(let n=1;n<6;n++)if(f[n]<f[i])i=n;d=-f[i];p[i>>1]=b[i]}
    if(d<bd){bd=d;bj=j;bl=p}}
  {const l=B.local(m,2,C),dx=l[0]-HC[0],dy=l[1]-HC[1],dz=l[2]-HC[2],n=hyp(dx,dy,dz)||1,d=n-HRAD;if(d<bd){bd=d;bj=2;bl=[HC[0]+dx/n*HRAD,HC[1]+dy/n*HRAD,HC[2]+dz/n*HRAD]}}
  for(const[j,e,rad]of SEG){const a=org(m,j),b=org(m,e),len=hyp(b[0]-a[0],b[1]-a[1],b[2]-a[2])/k,l=B.local(m,j,C),z=clamp(l[2],0,len),n=hyp(l[0],l[1]),d=hyp(n,l[2]-z)-rad;
    if(d<bd){bd=d;bj=j;bl=n>1e-4?[l[0]*rad/n,l[1]*rad/n,z]:[0,rad,z]}}
  if(!(bd<1e8)||bl.some(v=>!(Math.abs(v)<5)))return null;return{j:bj,lp:bl,d:bd*k}}
/* a swing meets an arm or leg on its way in before it reaches the body: walk back along the blade's travel from the contact */
function onPath(m,C,v){const k=m.k||1;let best=null;for(let t=.26;t>.02;t-=.06){const P=[C[0]-v[0]*t*k,C[1]-v[1]*t*k,C[2]-v[2]*t*k];
  for(const[j,e,rad]of SEG){if(e===9||e===12)continue;const a=org(m,j),b=org(m,e),len=hyp(b[0]-a[0],b[1]-a[1],b[2]-a[2])/k,l=B.local(m,j,P),z=clamp(l[2],0,len),n=hyp(l[0],l[1]),d=hyp(n,l[2]-z)-rad;
    if(d<.035){best={j,lp:n>1e-4?[l[0]*rad/n,l[1]*rad/n,z]:[0,rad,z],d:d*k,path:t};break}}if(best)break}return best}
function guess(m,q){const h=q&&q.h||'body';if(h==='head')return{j:2,lp:[rr(-.08,.08),.1,.13]};if(h==='legs'){const j=(r()<.5?7:10)+(r()<.55?1:0);return{j,lp:[0,.07,.18]}}
  return r()<.78?{j:1,lp:[rr(-.15,.15),.15,rr(.15,.45)]}:{j:r()<.5?3:5,lp:[0,.06,.15]}}
const isNeck=(j,lp)=>j===2&&lp[2]<.05||j===1&&lp[2]>.5&&Math.abs(lp[0])<.1;
/* blade travel: the edge direction of the move in the attacker's frame, plus the push */
function travel(a,q,dir){const e=q&&q.ed;let v;if(a&&e&&(e[0]||e[1]||e[2])){const h=a.h-PI/2,c=cos(h),s=sin(h);v=[c*e[0]-s*e[1],s*e[0]+c*e[1],e[2]]}else v=[0,0,0];
  v[0]+=cos(dir)*.35;v[1]+=sin(dir)*.35;const n=hyp(v[0],v[1],v[2])||1;return[v[0]/n,v[1]/n,v[2]/n]}
function bindDir(m,j,v){const l=B.local(m,j,v,true),Bf=B.BI[m.st|0]||B.BI[0],o=j*12,x=Bf[o]*l[0]+Bf[o+3]*l[1]+Bf[o+6]*l[2],y=Bf[o+1]*l[0]+Bf[o+4]*l[1]+Bf[o+7]*l[2],z=Bf[o+2]*l[0]+Bf[o+5]*l[1]+Bf[o+8]*l[2],n=hyp(x,y,z);
  return n>1e-6?[x/n,y/n,z/n]:[0,0,-1]}
/* ---------------------------------------------------------------- bleeding */
const KB={cut:.011,stab:.013,crush:.002,arrow:.008},PLB={0:1.1,1:1,2:.9,3:.8,4:.6,5:.8,6:.6,7:1.3,8:.7,9:.4,10:1.3,11:.7,12:.4},TAU=8;
const upd=m=>{m.bleed=(m.wbl||0)+(m.wbs||0)};
function bleedOn(m){if(!m.wbo){m.wbo=1;BL.push(m)}upd(m)}
/* ---------------------------------------------------------------- the contract calls */
F.addWound=(m,j,lp,s=.5,k='cut',a=null,dir3=[0,0,-1],x=null)=>{if(!m)return null;m.wnd=m.wnd||[];const bp=B.toBind(m.st|0,j,lp),w={j,lp,bp,dir:dir3,s,k,t:F.T,a,v:x&&x.v||({cut:'slash',stab:'puncture',crush:'bruise',arrow:'puncture'})[k]||'slash'};/*lead r9: w.v*/
  m.wnd.push(w);if(m.wnd.length>8)m.wnd.shift();m.gore=Math.min(1,(m.gore||0)+.12*s);ST.wounds++;ST.byKind[k]=(ST.byKind[k]||0)+1;
  if(!m.dead){const v=Math.pow(s,1.6)*(KB[k]||.006)*(PLB[j]||1)*(isNeck(j,lp)?2:1)*(m.max||2.5)*K.bleed*(x&&x.bl||1);if(v>0){m.wbl=(m.wbl||0)+v;bleedOn(m)}if(a)m.wA=a}
  H.wounded?.(m,w);return w};
let quiet=0;
F.sever=(m,j,dir=0,a=null,q=null,C=null)=>{if(!m||!KIDS[j]||F.gore<2)return false;let b=0;for(const k of KIDS[j])b|=1<<k;if(((m.lost||0)&b)===b)return false;
  m.lost=(m.lost||0)|b;ST.cuts++;ST.byJ[j]=(ST.byJ[j]||0)+1;
  const wHand=b&(1<<14),sHand=b&(1<<13);
  if(wHand||sHand){if(self.Marks&&Marks.dropGear)Marks.dropGear(m,wHand?1:0,sHand?1:0);else{if(wHand&&m.w)m.dropW=1;if(sHand&&m.sh)m.dropS=1}
    if(sHand&&m.sh&&!m.dead){if(F.shieldy(m))m.hadSh=1;m.sh=null}}
  /* the stump: a full-severity cut on the part that stays, at the joint that came off */
  try{const s=STUMP[j],lp=B.local(m,s,org(m,j)),dv=typeof dir==='number'?[cos(dir),sin(dir),-.3]:[0,0,-1],w=F.addWound(m,s,lp,1,'cut',a,bindDir(m,s,dv));if(w)w.stump=j}catch(e){}
  if(a)a.gore=Math.min(1,(a.gore||0)+.15);
  H.sever?.(m,j,dir,a,q,C);
  if(!quiet&&!m.dead)after(m,j,a);
  return true};
/* what a man does after losing a part */
function after(m,j,a){const D=d=>d*K.dur*(m.st===2?1.4:1);
  if(j===2){expire(m,'head');return}
  const two=F.kindOf(m)==='two'||m.sh==='w_bow'||m.shoots||m.wsh,warm=j===5||j===6||(j===3||j===4)&&two;
  if(warm){F.maim(m,'arm',a,{dur:D(rr(4,12)),j});return}
  if(j===3||j===4){if(m.maim)return;if(r()<[.45,.25,.08][m.st|0]){F.maim(m,'arm',a,{dur:D(rr(6,14)),j});return}
    /* fights on, weakened and bleeding hard */
    const q=wq(m);q.sh=2;q.arm=Math.max(q.arm,.25);m.wend=F.T+D(rr(8,20));m.wbs=Math.max(m.hp,.05)/(m.wend-F.T);m.wA=a||m.wA;bleedOn(m);return}
  F.maim(m,'leg',a,{dur:D(rr(6,14)),j})}
F.maim=(m,k='dying',a=null,o)=>{if(!m||m.dead||m.maim||F.gore<1)return false;const T=F.T,dur=o&&o.dur||rr(...({dying:[3,10],gut:[5,12],leg:[6,14],arm:[4,12],head:[3,8]}[k]||[4,10]))*K.dur*(m.st===2?1.25:1);
  m.maim={k,t:T,a,end:T+dur};ST.maims++;if(a)m.wA=a;
  if(m.duel)F.unpair(m.duel);if(m.lk)m.lk=null;m.fight=false;m.run=0;m.trail&&(m.trail.length=0);
  if(m.shoots){m.wsh=m.shoots;m.shoots=null}
  if(self.Marks&&Marks.dropGear)Marks.dropGear(m,1,1);else{if(m.w)m.dropW=1;if(m.sh)m.dropS=1}
  if(m.hp<=0)m.hp=Math.max(.05,.25*(m.max||2.5));bleedOn(m);
  startPuppet(m,k,o&&o.j);battleFile(m);if(!m.wml){m.wml=1;ML.push(m)}
  H.maimed?.(m);return true};
/* the 500-man battle keeps each file's front man at index 0 of __t.S.files: a maimed man goes to the back of his file */
function battleFile(m){try{const S=self.__t&&self.__t.S;if(!S||!S.files||m.c===undefined)return;const L=S.files[m.t+'|'+m.c+'|'+m.f];if(!L)return;const i=L.indexOf(m);if(i>=0&&i<L.length-1){L.splice(i,1);L.push(m)}}catch(e){}}
/* ---------------------------------------------------------------- death */
const QB={n:'bleed',s:0,h:'body',bleed:1};
function expire(m,why){if(m.dead)return;const a=m.maim&&m.maim.a||m.wA||null,dir=a?Math.atan2(m.y-a.y,m.x-a.x):m.h+PI;
  m.wdie=why||(m.maim?'expire':'bleed');m.wdieT=F.T;if(m.rx)m.rx.done=1;if(m.maim)ST.expired++;else ST.bled++;
  const g=m.gift,hold=F.hold,sh=H.shake;m.gift=null;H.shake=null;
  try{F.hurt(m,m.maim&&m.maim.k==='leg'?'legs':'body',Math.max(0,m.hp)+5,dir,a,QB,null)}finally{H.shake=sh;F.hold=hold;m.gift=g}
  if(!m.dead){m.dead=true;m.t0=F.T}}
const SOFT=[-.55,.28,1.55],SR=[.60,.2,1.62];
function poseOf(A){return{hip:[A[0],A[1],A[2]],lean:A[3],roll:A[4],twist:A[5],hy:A[6],hp:A[7],hl:[A[8],A[9],A[10]],hr:[A[11],A[12],A[13]],wd:[A[14],A[15],A[16]],sn:[A[17],A[18],A[19]],ed:[A[20],A[21],A[22]],fall:A[25],slide:A[26],loose:A[27],air:A[28]}}
const faceDown=(g,o)=>({hip:[0,0,.86],fall:-1.5,slide:-.36,lean:.15,roll:.12*g,hy:.6*g,hp:-.1,twist:0,hl:SOFT,hr:SR,wd:[.3,.3,.9],sn:[-.25,.96,.05],loose:1,air:0,...o});
function expireKeys(d){const wp=d.wp,A=wp?wp.A:d.Q,p=poseOf(A),n=wp&&wp.act?wp.act.n:'',g=wp?wp.g:1;
  if(n==='drag'||A[FALL]<-1)return[[.3,{...p,hp:.3,hy:p.hy*.5,roll:p.roll*.4,loose:1,hl:[p.hl[0]*1.1,p.hl[1]+.06,p.hl[2]-.12],hr:[p.hr[0]*1.1,p.hr[1]+.06,p.hr[2]-.12]},0],[1.0,{...p,hp:.42,hy:p.hy*.4,roll:p.roll*.3,lean:.06,loose:1,hl:[p.hl[0]*1.15,p.hl[1]+.08,p.hl[2]-.2],hr:[p.hr[0]*1.15,p.hr[1]+.08,p.hr[2]-.2]},0]];
  if(A[FALL]>1){const L={...p,lean:0,roll:0,twist:0,hp:.05,hy:.6*g,hl:[-.62,.04,1.28],hr:[.66,-.02,1.46],loose:1,fall:1.5,slide:.42,hip:[0,0,.88]};return[[.35,{...p,lean:p.lean*.5,roll:p.roll*.5,hp:.15,hy:.5*g,hl:[mix(p.hl[0],-.62,.6),mix(p.hl[1],.04,.6),mix(p.hl[2],1.28,.6)],hr:[mix(p.hr[0],.66,.6),mix(p.hr[1],-.02,.6),mix(p.hr[2],1.46,.6)],loose:1},2],[1.0,L,0]]}
  if(n==='crawl')return[[.22,{...p,hip:[0,0,.40],lean:1.42,hp:.2,hl:[-.44,.46,.12],hr:[.44,.46,.12],loose:.9},1],[.66,faceDown(g),2],[.76,faceDown(g,{hp:-.05}),0]];
  /* kneeling or standing: slumps, then over on his face or his side */
  const side=r()<.4;return[[.22,{...p,lean:.55,hp:.65,hip:[0,-.03,Math.min(p.hip[2],.56)],hl:[-.30,.22,.72],hr:[.36,.16,.66],loose:.95},1],
    [.80,side?{...faceDown(g),fall:-1.1,roll:.7*g,slide:-.28,hip:[.08*g,0,.80]}:faceDown(g),2],[.92,side?{...faceDown(g),fall:-1.1,roll:.72*g,slide:-.28,hip:[.08*g,0,.80]}:faceDown(g,{hp:-.05}),0]]}
const BLEEDK=[[.25,{lean:.32,hp:.35,hip:[0,-.06,.82],hl:[-.08,.24,1.0],hr:[.40,.10,.85],wd:[.3,.5,-.7],twist:.1},1],[.55,{lean:.20,hp:.15,hip:[.03,-.05,.76],hl:[-.4,.2,1.0],hr:[.5,.1,.8],wd:[.3,.5,-.7],twist:-.1,loose:.3},0],
  [1.0,{hip:[0,-.04,.52],lean:.30,hp:.55,hl:[-.32,.22,.70],hr:[.40,.12,.62],wd:[.3,.4,-.8],loose:.9},2],[1.55,faceDown(1),2],[1.65,faceDown(1,{hp:-.05}),0]];
function headlessKeys(d){const back=r()<.42,g=r()<.5?1:-1;if(back)return[[.10,{lean:-.25,hip:[0,-.08,.88],hl:[-.62,.1,1.25],hr:[.64,0,1.3],hp:-.6,loose:.4},5],[.30,{lean:-.35,hip:[0,-.14,.80],hl:[-.7,.1,1.1],hr:[.7,0,1.15],loose:.7},0],[.66,{...F.LIE,fall:1.5,slide:.44,hy:.6*g},2],[.74,{...F.LIE,fall:1.44,slide:.44,hy:.6*g},1],[.84,{...F.LIE,fall:1.5,slide:.44,hy:.6*g},0]];
  /* the body stands a beat, arms jerking out, then the knees go and it pitches onto its face */
  return[[.10,{hip:[0,.02,.90],lean:-.06,hl:[-.62,.20,1.22],hr:[.64,.16,1.18],wd:[.7,.3,.2],hp:.6,loose:.1},5],[.34,{hip:[0,.03,.88],lean:.05,hl:[-.50,.24,1.0],hr:[.54,.2,.96],wd:[.6,.4,-.5],hp:.6,loose:.2},0],
    [.66,{hip:[0,.02,.52],lean:.32,hl:[-.46,.22,.72],hr:[.50,.16,.66],wd:[.5,.5,-.6],hp:.7,loose:.9},2],[.84,{hip:[0,.04,.50],lean:.55,hl:[-.46,.3,.6],hr:[.50,.24,.55],hp:.8,loose:.9},0],[1.25,faceDown(g,{hp:0}),2],[1.35,faceDown(g,{hp:.05}),0]]}
F.DEATHS.push({n:'w_expire',w:(l,s,q,a,d)=>d.maim?1e6:0,keys:(s,d)=>expireKeys(d),push:0},
  {n:'w_bleed',w:(l,s,q,a,d)=>!d.maim&&d.wdie==='bleed'&&d.wdieT===F.T?1e6:0,keys:()=>BLEEDK,push:.05},
  {n:'w_headless',w:(l,s,q,a,d)=>!d.maim&&(d.wcut&&d.wcut.T===F.T||d.wdie==='head'&&d.wdieT===F.T)?1e6:0,keys:(s,d)=>headlessKeys(d),push:.35});
/* ---------------------------------------------------------------- a blow lands */
let NW=0;const wq=m=>m.wq||(NW++,m.wq={arm:0,sh:0,leg:0,dz:0});
const JC={3:.65,4:1,5:.65,6:1,7:.45,8:.75,10:.45,11:.75},MJ={0:'gut',1:'gut',3:'arm',4:'arm',5:'arm',6:'arm',7:'leg',8:'leg',9:'leg',10:'leg',11:'leg',12:'leg'};
const bigOf=(a,q,dmg)=>{const w=a.w,kw=W[w]&&W[w].kind;return!!(q.heavy||q.big||self.Arms&&Arms.on&&Arms.of(a)?.big||/*lead r9*/kw==='two'||w==='w_axe'||dmg>=2.1||a.clip&&a.clip.cFin)};
/* only edges cut, and only big blows (heavy, crit, two-handed, axe, or the killing blow) against little armour; a killing blow finds the gaps */
function cutChance(a,d,q,b,j,dmg,ar,lethal){if(b.k!=='cut'||!JC[j])return 0;const st=a.st|0,big=lethal||bigOf(a,q,dmg),nb=big?1:dmg>=1.3?[0,.2,.35][st]:0;if(!nb)return 0;
  const af=ar<.4?1:ar<1.2?(lethal?.6:.35):(lethal?.4:.07),rk=[.5,1,1.3][st]*(a.awake?1.25:1),pw=clamp((dmg/[1,.74,.6][d.st|0]-.6)/1.1,0,1.5);
  return clamp(1.45*K.cut*b.e*JC[j]*af*rk*pw*(lethal?(st===2?3.2:2):1)*nb*(b.sv??1)/*lead r9*/,0,.85)}
function headChance(a,d,q,b,j,dmg){if(b.k!=='cut'||!(j===2||q.h==='head'&&(j===1||j===3||j===5)))return 0;const kw=W[a.w]&&W[a.w].kind;if(b.hd===0&&self.Arms&&Arms.on)return 0;/*lead r9*/
  if(!(kw==='two'||a.w==='w_axe'||b.hd||q.heavy&&b.e>=.5||dmg>=2.4&&b.e>=.5))return 0;const h=armAt(d,2),af=h<.4?1:h<1.3?.3:.08;
  return clamp(.30*K.head*b.e*af*[.6,1,1.6][a.st|0],0,.6)}
function blow(a,d,q,C,dir,dmg){if(!d||d.dead||!q||!a)return;const b=blowOf(a,q);
  if(q.kick||q.body||q.shield&&!q.rim||q.dirt){if(q.n==='headbutt'||q.rim){const z=wq(d);z.dz=Math.max(z.dz,F.T+.5)}return}
  const v=travel(a,q,dir),loc=(C&&!q.tip&&q.ed&&(q.ed[0]||q.ed[2])&&onPath(d,C,v))||(C&&where(d,C))||guess(d,q),j=loc.j,lp=loc.lp,ar=armAt(d,j),lethal=d.hp-dmg<=0,T=F.T;d.lb={a,q,b,w:b.w,k:b.k,v:b.v,j,lp,ar,dmg,lethal,T,how:'wound'};/*lead r9: the last blow, for the weapon lanes*/
  if(d.maim){F.addWound(d,j,lp,clamp(dmg/2,.3,1),b.k,a,bindDir(d,j,v));return}
  const gifted=d.gift&&!d.awake||d.awake&&d.gift==='rise'&&!d.risen,canMaim=F.gore>=1&&!gifted&&F.mode!=='sim0';
  /* a head comes off: a killing blow from a heavy edge to the head or neck */
  if(lethal&&F.gore>=2&&r()<headChance(a,d,q,b,j,dmg)){d.wcut={j:2,T,a,q,dir,C};a.gore=Math.min(1,(a.gore||0)+.2);return}
  /* a limb comes off */
  const pc=F.gore>=1?cutChance(a,d,q,b,j,dmg,ar,lethal):0;
  if(JC[j]){ST.lh=(ST.lh||0)+1;if(b.k==='cut'){ST.lc=(ST.lc||0)+1;if(bigOf(a,q,dmg))ST.lcb=(ST.lcb||0)+1;ST.lp=(ST.lp||0)+pc}}
  if(pc>0&&(canMaim||!lethal)&&r()<pc){const cj=j===4||j===6||j===8||j===11?(r()<.3?j-1:j):j===3||j===5||j===7||j===10?(r()<.25?j+1:j):j;
    if(F.gore>=2){if(lethal&&canMaim)d.hp=dmg+.3*(d.max||2.5);quiet=lethal&&!canMaim?1:0;try{F.sever(d,cj,dir,a,q,C)}finally{quiet=0}return}
    /* gore 1: nothing comes off, the limb is ruined */
    const z=wq(d);F.addWound(d,j,lp,1,'cut',a,bindDir(d,j,v));if(lethal&&canMaim){d.hp=dmg+.3*(d.max||2.5);F.maim(d,MJ[j]||'dying',a,{j})}
    else if(j>=7)F.maim(d,'leg',a,{j});else if(j===5||j===6)z.arm+=1.2;else{z.sh+=1.5;shieldGo(d,1)}return}
  /* armour turns cuts into crushes, plate turns points */
  let k=b.k;const crit=dmg>=2.1;if(k==='cut'&&ar>0){const pc2=(ar>=1.6?.85:ar>=.9?.55:.3*ar)*(crit?.45:1)*(bigOf(a,q,dmg)?.75:1)*(b.turn??1);if(r()<pc2)k='crush'}
  else if(k==='stab'&&ar>=1.6&&!crit&&r()<.45*(b.turn??1))k='crush';
  const wv=k===b.k?b.v:'bruise';d.lb.k=k;d.lb.v=wv;/*lead r9: a turned edge leaves a bruise*/
  const s=lethal?1:clamp(.12+dmg/((d.max||2.5)*.7),.1,1),w=F.addWound(d,j,lp,s,k,a,bindDir(d,j,v),{v:wv,bl:b.bl});d.lb.s=s;d.lb.wnd=w;
  if(a&&(k==='cut'||k==='stab'))a.gore=Math.min(1,(a.gore||0)+.035*s);
  effects(d,j,s,k,ar,dmg,q);
  /* some killing blows put him down alive */
  if(lethal&&canMaim&&j!==2&&ML.length<(F.mode==='battle'?K.maxDying*.6:K.maxDying)){const mk=MJ[j]||'dying',over=dmg-d.hp>.6*(d.max||2.5);let p=({gut:.36,leg:.42,arm:.3})[mk]||.3;p*=K.maim*(over?.45:1)*(k==='crush'?.75:1)*(F.mode==='battle'?.8:1);
    if(r()<p){d.hp=dmg+.3*(d.max||2.5);F.maim(d,r()<.18?'dying':mk,a,{j})}}}
/* only real wounds change how he fights: a scratch (severity under ~.25) does nothing here */
function effects(d,j,s,k,ar,dmg,q){const T=F.T,e=Math.max(0,s-.22)*(k==='crush'?1.4:1.1);if(e<=0)return;const z=wq(d);
  if(j===5||j===6)z.arm=Math.min(1.6,z.arm+e);
  else if(j===3||j===4){z.sh=Math.min(2,z.sh+e);if(z.sh>1.05)shieldGo(d,.65)}
  else if(j>=7&&j<=12){z.leg=Math.min(2,z.leg+e);if(!z.lg){z.lg=1;LG.push(d)}
    /* react.js keeps the limp: tell it the leg was hit even when the blow was aimed at the body */
    const w=d.wm;if(w&&q&&q.h!=='legs'){w.leg=Math.min(2,w.leg+dmg*.7);w.legS=j>=10?1:-1;if(q.h!=='head')w.side=Math.max(0,w.side-dmg*.5)}}
  else if(j===2){const t=(.3+1.2*e)*(k==='crush'?1.3:ar>=1?1:.7);z.dz=Math.max(z.dz,T+t)}}
function shieldGo(m,p){if(m.dead||!F.shieldy(m)||r()>p)return;if(self.Marks&&Marks.dropGear)Marks.dropGear(m,0,1);else m.dropS=1;m.hadSh=1;m.sh=null;F.note(`${m.name||'He'} can't hold his shield up any more. It falls.`)}
/* arrows and bolts: fight.js sticks them in a body part, then hurts the man */
function arrows(){const S=F.stuck;if(!S)return;let i=S.length-1;for(;i>=0&&!S[i].w7;i--){const o=S[i];o.w7=1;const m=o.m,j=o.b;if(!m||j===13||j===14||!(j>=0)||!o.p||!o.d)continue;
  const dep=j===1?.30:.26,lp=[o.p[0]+o.d[0]*dep,o.p[1]+o.d[1]*dep,o.p[2]+o.d[2]*dep],bolt=o.k==='bolt';let dv=[0,0,-1];try{dv=bindDir(m,j,B.turnD(m,j,o.d))}catch(e){}
  F.addWound(m,j,lp,bolt?.7:.5,'arrow',null,dv);ST.arrows++;if(!m.dead&&j>=7){const z=wq(m);z.leg=Math.min(2,z.leg+.5);if(!z.lg){z.lg=1;LG.push(m)}}}}
/* ---------------------------------------------------------------- the maimed: puppet clips with planted hands and knees */
const near=(m,dmax)=>{let e=null,bd=dmax*dmax;for(const o of F.men){if(o.t===m.t||o.dead||o.maim||o.see)continue;const d=(o.x-m.x)**2+(o.y-m.y)**2;if(d<bd){bd=d;e=o}}return e};
function fallL(m,p,fa,sl){const k=m.k||1,a=m.h-PI/2,ca=cos(a),sa=sin(a),dx=p[0]-m.x,dy=p[1]-m.y,x=ca*dx+sa*dy,y1=-sa*dx+ca*dy,cf=cos(fa),sf=sin(fa),lift=.13*k*Math.min(1,Math.abs(fa)/1.5)*(fa<0?1.25:1)+(m.z||0)+(m.air||0),Y=y1-sl*k,Z=p[2]-lift;
  return[x/k,(cf*Y+sf*Z)/k,(-sf*Y+cf*Z)/k]}
function fallW(m,l,fa,sl){const k=m.k||1,a=m.h-PI/2,ca=cos(a),sa=sin(a),cf=cos(fa),sf=sin(fa),lift=.13*k*Math.min(1,Math.abs(fa)/1.5)*(fa<0?1.25:1)+(m.z||0)+(m.air||0),x=l[0]*k,y=l[1]*k,z=l[2]*k,y1=cf*y-sf*z+sl*k;
  return[m.x+ca*x-sa*y1,m.y+sa*x+ca*y1,sf*y+cf*z+lift]}
const toW=(m,l)=>F.toW(m,l),toL=(m,p)=>F.toL(m,p);
/* where his hands go to hold the wound, in his own (pre-fall) space, from the last solved frame */
function clutch(m,wp){const L=m.lost||0,lostR=L&(1<<5)||L&(1<<6),lostL=L&(1<<3)||L&(1<<4),fa=m.fall||0,sl=m.slide||0,at=(j,x,y,z)=>fallL(m,B.world(m,j,x,y,z),fa,sl);
  let a=null,b=null;
  if(lostR||lostL){const s=lostR?(L&(1<<5)?5:6):(L&(1<<3)?3:4),p=at(s===5||s===3?1:s-1,...(s===5?[.17,.04,.46]:s===3?[-.17,.04,.46]:[0,0,.27]));const o=lostR?[-.04,.04,0]:[.04,.04,0];
    const h=[p[0]+o[0],p[1]+o[1],p[2]+o[2]],q=at(lostR?5:3,0,0,0),stump=[q[0]+(lostR?.05:-.05),q[1]+.12,q[2]-.48];return lostR?{hl:h,hr:stump}:{hl:stump,hr:h}}
  const j=wp.j;if(j>=7&&j<=12){const t=j>=10?10:7,p=at(t,0,.07,.16);return{hl:[p[0]-.05,p[1]+.02,p[2]+.02],hr:[p[0]+.05,p[1]+.02,p[2]-.02]}}
  if(j===3||j===4||j===5||j===6){const s=j<5?-1:1,p=at(j<5?3:5,0,.07,.10);return s>0?{hl:[p[0]-.03,p[1]+.03,p[2]],hr:[.30,.16,.95]}:{hl:[-.30,.16,.95],hr:[p[0]+.03,p[1]+.03,p[2]]}}
  const p=at(1,0,.17,.22);return{hl:[p[0]-.07,p[1]+.01,p[2]+.02],hr:[p[0]+.08,p[1],p[2]-.02]}}
const PLAN={arm:()=>['fallArm','kneel','crawl'],leg:()=>r()<.6?['fallLeg','drag']:['fallBack','writhe','reach'],gut:()=>r()<.55?['fallGut','kneel','topBack','writhe','reach']:['fallGut','kneel','crawl'],
  dying:()=>{const u=r();return u<.35?['fallGut','kneel','crawl']:u<.7?['fallBack','reach']:['fallGut','kneel','topBack','writhe']},head:()=>['fallBack','reach']};
const LEN={kneel:[1.4,3],writhe:[1.8,3.6],crawl:[1e9,1e9],drag:[1e9,1e9],reach:[1e9,1e9]};
function startPuppet(m,k,j){const A=Float32Array.from(m.Q),c={name:'maimed',t:0,keys:[[0,A,0],[1e4,A,0]],dur:1e4,Ti:1e9,weak:1,down:1,maim:1,rate:36};
  const lostR=(m.lost||0)&((1<<5)|(1<<6)),lostL=(m.lost||0)&((1<<3)|(1<<4)),lostLeg=(m.lost||0)&((1<<7)|(1<<8)|(1<<10)|(1<<11));
  let plan=(PLAN[k]||PLAN.dying)();if(lostLeg&&plan.includes('crawl'))plan=['fallLeg','drag'];if(lostR&&lostL)plan=plan.map(x=>x==='crawl'?'reach':x);
  const g=lostR?1:lostL?-1:j>=10||j===5||j===6?1:j===7||j===8||j===3||j===4?-1:r()<.5?1:-1;
  m.wp={A,c,plan,i:-1,act:null,t:0,g,j:j==null?1:j,k,tmp:new Float32Array(NP),from:new Float32Array(NP),tr:1,trd:0,ph:r(),fh:m.h,fhT:-9,
    plant:[[0,0,0],[0,0,0]],ps:[[0,0,0],[0,0,0]],pe:[[0,0,0],[0,0,0]],sw:[0,0],feet:[[0,0,.07],[0,0,.07]],fp:[[0,0,0],[0,0,0]],fs:[[0,0,0],[0,0,0]],fe:[[0,0,0],[0,0,0]],fsw:[0,0],f0:null,lostR,lostL,lostLeg,ft:0};
  for(let i=0;i<2;i++){const f=m.feet[i];m.wp.feet[i]=[f.x,f.y,f.z||.07]}
  {const e=near(m,14);if(e)m.wp.fh=Math.atan2(m.y-e.y,m.x-e.x)+m.wp.g*.35}
  m.clip=c;m.vx*=.3;m.vy*=.3;next(m);if(k==='arm'||k==='gut'||k==='dying')F.shove(m,m.h+PI,.35)}
function next(m){const wp=m.wp;wp.i++;const n=wp.plan[Math.min(wp.i,wp.plan.length-1)],act=ACT[n];wp.from.set(wp.A);wp.t=0;wp.act=act;wp.len=act.seq?0:rr(...(LEN[n]||[2,3]));
  wp.f0=wp.feet.map(f=>f.slice());if(act.seq){wp.seq={keys:[[0,Float32Array.from(wp.A),0],...act.seq(m,wp).map(([t,o,e])=>[t,F.over(wp.A,o),e])]};wp.len=wp.seq.keys[wp.seq.keys.length-1][0];wp.tr=1;wp.trd=0}
  else{wp.tr=0;wp.trd=act.blend||.6}if(act.init)act.init(m,wp)}
const dn=(c,z)=>({hl:[c.hl[0],c.hl[1],c.hl[2]-z],hr:[c.hr[0],c.hr[1],c.hr[2]-z]}),CL=(m,wp)=>{if(!wp.cl||F.T-wp.clT>.09||F.T<wp.clT){wp.cl=clutch(m,wp);wp.clT=F.T}return wp.cl};
/* keyed falls (from whatever pose he is in) */
const ACT={
 fallArm:{n:'fallArm',seq:(m,wp)=>{const g=wp.g,c=CL(m,wp),c1=dn(c,.1),c2=dn(c,.36);return[[.10,{hip:[-.04*g,-.14,.88],lean:-.32,twist:.5*g,roll:-.12*g,hp:-.4,hy:.45*g,hl:g>0?[-.10,.30,1.30]:[-.66,.1,1.3],hr:g>0?[.66,.1,1.3]:[.10,.30,1.30],loose:.2},5],
   [.45,{hip:[0,-.10,.80],lean:.42,twist:.30*g,roll:.10*g,hp:.45,hy:.25*g,...c1,loose:.3},0],[.95,{hip:[0,-.05,.52],lean:.34,twist:.16*g,roll:.08*g,hp:.5,hy:.1*g,...c2,loose:.92},2]]}},
 fallGut:{n:'fallGut',seq:(m,wp)=>{const c=CL(m,wp);return[[.12,{lean:.66,hp:.35,hip:[0,-.08,.80],twist:.1*wp.g,...dn(c,.14),loose:.2},5],[.55,{hip:[0,-.06,.66],lean:.60,hp:.5,...dn(c,.26),loose:.5},0],[.95,{hip:[0,-.04,.52],lean:.52,hp:.55,...dn(c,.4),loose:.92},2]]}},
 fallLeg:{n:'fallLeg',seq:(m,wp)=>{const g=wp.g;return[[.12,{hip:[.08*g,0,.74],roll:.3*g,lean:.2,hl:[-.5,.32,1.2],hr:[.55,.32,1.15],hp:-.2,loose:.5},5],[.40,{hip:[.06*g,.04,.70],roll:.2*g,lean:.35,hl:[-.42,.40,1.0],hr:[.46,.40,.98],hp:-.3,fall:-.7,slide:-.15,loose:.7},0],
   [.62,{fall:-1.5,slide:-.34,hip:[0,0,.86],lean:.12,roll:.15*g,hl:[-.30,.24,1.70],hr:[.30,.24,1.70],hp:-.35,loose:.6},2]]}},
 fallBack:{n:'fallBack',seq:(m,wp)=>{const c=CL(m,wp);return[[.12,{lean:-.35,hp:-.45,hip:[0,-.10,.88],hl:[-.62,.1,1.3],hr:[.64,0,1.36],loose:.4},5],[.62,{fall:1.5,slide:.40,hip:[0,0,.86],lean:.15,hp:.2,hl:[-.45,.25,1.2],hr:[.5,.25,1.2],loose:.6},2],[.95,{fall:1.5,slide:.40,hip:[0,0,.86],lean:.25,hp:.35,...c,loose:.6},0]]}},
 topBack:{n:'topBack',seq:(m,wp)=>{const c=CL(m,wp);return[[.35,{hip:[0,-.10,.66],lean:-.30,hp:-.2,hl:[-.55,.05,.9],hr:[.6,0,.9],loose:.9},1],[.85,{fall:1.5,slide:.40,hip:[0,0,.86],lean:.2,hp:.3,hl:[-.5,.2,1.1],hr:[.5,.2,1.1],loose:.6},2],[1.15,{fall:1.5,slide:.40,hip:[0,0,.86],lean:.25,hp:.35,...c,loose:.6},0]]}},
 /* on his knees, holding the wound, rocking */
 kneel:{n:'kneel',blend:.5,pose(m,wp,dt,T,o){const g=wp.g,t=wp.t,c=CL(m,wp),gut=wp.k==='gut'||wp.k==='dying';
   o[HX]=.02*g*sin(t*1.3);o[HY]=-.04;o[HZ]=.50+.012*sin(t*9);o[LEAN]=(gut?.62:.40)+.14*sin(t*2.1)+.025*sin(t*9);o[ROLL]=.10*g*sin(t*1.3);o[TWIST]=.14*g+.06*sin(t*1.7);
   const e=wp.look;o[HYAW]=e?clamp(ang(Math.atan2(e.y-m.y,e.x-m.x)-m.h),-1,1)*.8*sm((t-.6)/.5)*(1-sm((t-2.2)/.4)):.1*g;o[HPIT]=(gut?.55:.42)+.1*sin(t*1.9)-(e?.25*sm((t-.6)/.5)*(1-sm((t-2.2)/.4)):0);
   o.set(c.hl,HL);o.set(c.hr,HR);o[LOOSE]=.92;o[FALL]=0;o[SLIDE]=0;o[AIR]=0},init(m,wp){wp.look=near(m,6)}},
 /* on hands and knees, away from his enemies: diagonal pairs, each hand and knee planted on the ground while the body passes over it */
 crawl:{n:'crawl',blend:.55,init(m,wp){const one=wp.lostR||wp.lostL;wp.cy=one?1.6:1.25;wp.v=(one?.17:.27)*K.crawl;wp.ph=0;for(let i=0;i<2;i++){wp.plant[i]=toW(m,CR.h[i]);wp.fp[i]=toW(m,CR.f[i]);wp.sw[i]=0;wp.fsw[i]=0}},
   pose(m,wp,dt,T,o){const ph=wp.ph,t=wp.t,g=wp.g,one=wp.lostR?1:wp.lostL?0:-1,w=sin(2*PI*ph);
    o[HX]=.0;o[HY]=-.02;o[HZ]=.47+.016*sin(4*PI*ph)+(one>=0?.02*w:0);o[LEAN]=1.26+.03*sin(4*PI*ph);o[ROLL]=(one>=0?.12:.06)*w;o[TWIST]=.10*w;o[HYAW]=.15*sin(t*.7);o[HPIT]=-.5+.06*sin(4*PI*ph);
    for(let i=0;i<2;i++){const p=wp.plant[i],l=toL(m,p);if(i===one){l[0]=i?.16:-.16;l[1]=.30;l[2]=.80}o.set(l,i?HR:HL)}
    o[LOOSE]=0;o[FALL]=0;o[SLIDE]=0;o[AIR]=0}},
 /* on his belly, pulling himself along hand over hand, legs dragging */
 drag:{n:'drag',blend:.6,init(m,wp){wp.cy=2.3;wp.v=.24*K.crawl;wp.ph=0;for(let i=0;i<2;i++){wp.plant[i]=fallW(m,DR.reach[i],-1.5,-.34);wp.sw[i]=0}},
   pose(m,wp,dt,T,o){const ph=wp.ph,t=wp.t,g=wp.g,w=sin(2*PI*ph);
    o[HX]=0;o[HY]=0;o[HZ]=.86;o[LEAN]=.14+.03*sin(4*PI*ph);o[ROLL]=.12*w;o[TWIST]=.10*w;o[HYAW]=.25*w;o[HPIT]=-.42+.08*sin(4*PI*ph);o[FALL]=-1.5;o[SLIDE]=-.34;o[LOOSE]=0;o[AIR]=0;
    for(let i=0;i<2;i++){const l=fallL(m,wp.plant[i],-1.5,-.34);if(wp.sw[i]>0)l[1]-=.10*sin(PI*wp.sw[i]);o.set(l,i?HR:HL)}}},
 /* on his back: knees drawn up, rolling from side to side, hands on the wound */
 writhe:{n:'writhe',blend:.5,pose(m,wp,dt,T,o){const t=wp.t,g=wp.g,c=CL(m,wp),u=sin(t*2.9),cu=.5+.5*sin(t*1.9);
   o[HX]=.04*u;o[HY]=0;o[HZ]=.86;o[LEAN]=.20+.34*cu;o[ROLL]=.46*u;o[TWIST]=.22*u;o[HYAW]=.6*sin(t*1.6+1);o[HPIT]=.25+.35*cu;o[FALL]=1.5;o[SLIDE]=.40;o[LOOSE]=0;o[AIR]=0;
   o.set(c.hl,HL);o.set(c.hr,HR)}},
 /* on his back, one arm reaching up and out, slowly giving up */
 reach:{n:'reach',blend:.7,pose(m,wp,dt,T,o){const t=wp.t,g=wp.g,c=CL(m,wp),left=m.maim?Math.max(.01,m.maim.end-F.T):3,f=clamp(left/3,0,1),tr=.018*sin(t*13)+.012*sin(t*7.3);
   o[HX]=0;o[HY]=0;o[HZ]=.86;o[LEAN]=.18+.16*f;o[ROLL]=.12*g*f;o[TWIST]=.1*g;o[HYAW]=.35*g*f;o[HPIT]=.15+.3*f;o[FALL]=1.5;o[SLIDE]=.40;o[LOOSE]=0;o[AIR]=0;
   const lost=g>0?wp.lostR:wp.lostL,R_=lost?-g:g,hand=[R_*mix(.28,.46,f)+tr,mix(.22,.50,f)+tr,mix(1.10,1.62,f)];if(R_>0){o.set(hand,HR);o.set(c.hl,HL)}else{o.set(hand,HL);o.set(c.hr,HR)}}}};
/* crawl rest offsets: hands under the shoulders, the ankle behind the knee; drag: where a hand reaches */
const CR={h:[[-.22,.52,.02],[.22,.52,.02]],f:[[-.14,-.40,.07],[.14,-.40,.07]]},DR={reach:[[-.27,.26,1.92],[.27,.26,1.92]]};
/* knees (as ankles) for each posture, in his own pre-fall space */
const KNEEL=[[-.13,-.40,.07],[.13,-.40,.07]];
function feetTarget(m,wp,i){const n=wp.act&&wp.act.n;
  if(n==='crawl')return wp.fp[i];
  if(n==='drag'){const l=[i?.14:-.12,.06,.06+(i===(wp.g>0?1:0)&&wp.lostLeg?.3:0)];return toW(m,l)}
  if(n==='writhe'){const s=sin(wp.t*2.2+i*PI),l=[i?.18:-.18,-.08+.12*Math.max(0,s),mix(.08,.42,.5+.5*s)];return toW(m,l)}
  if(n==='reach'){const l=[i?.16:-.16,-.08,i===(wp.g>0?1:0)?.34:.10];return toW(m,l)}
  if(n==='kneel')return toW(m,KNEEL[i]);return null}
/* every step for each maimed man */
function puppet(m,dt,T){const wp=m.wp;if(!wp)return;const act=wp.act;wp.t+=dt;wp.ft+=dt;
  if(m.clip!==wp.c){wp.c.t=0;m.clip=wp.c}
  /* the dying bleed so that they run out at the end */
  m.wbs=Math.max(0,m.hp)/Math.max(.2,m.maim.end-T);upd(m);
  /* he turns away from his enemy while he falls and while he kneels (nothing is planted then), only slowly once he crawls */
  const tr=act.seq?(act.n==='topBack'?0:2.2):act.n==='kneel'?.8:0;if(tr){const dh=clamp(ang(wp.fh-m.h),-tr*dt,tr*dt);m.h+=dh;m.hh=m.h}
  if(act.seq){F.sampleClip(wp.seq,wp.t,wp.A);if(wp.t>=wp.len)next(m);return}
  if(wp.i<wp.plan.length-1&&wp.t>=wp.len)return next(m);
  /* crawling men head away from the nearest enemy, turning slowly; the body moves only while a hand or knee is planted */
  const mv=act.n==='crawl'||act.n==='drag';
  if(mv){if(T-wp.fhT>1.2){wp.fhT=T;const e=near(m,14);if(e)wp.fh=m.h+clamp(ang(Math.atan2(m.y-e.y,m.x-e.x)+wp.g*.35-m.h),-.6,.6)}
    const e=sm(wp.tr/Math.max(.01,wp.trd));if(e>=1){const v=wp.v*(.65+.35*sm(wp.t/1.2)),tr2=act.n==='drag'?.07:.2,dh=clamp(ang(wp.fh-m.h),-tr2*dt,tr2*dt);m.h+=dh;m.hh=m.h;
      const adv=act.n==='drag'?v*(.55+.45*Math.abs(sin(2*PI*wp.ph))):v;m.x+=cos(m.h)*adv*dt;m.y+=sin(m.h)*adv*dt;wp.ph=(wp.ph+dt/wp.cy)%1;gait(m,wp,act.n)}}
  act.pose(m,wp,dt,T,wp.tmp);
  if(wp.tr<wp.trd){wp.tr+=dt;const e=sm(wp.tr/wp.trd);for(let i=0;i<NP;i++)wp.A[i]=mix(wp.from[i],wp.tmp[i],e)}else wp.A.set(wp.tmp)}
/* which hand or knee swings now: for the crawl, left hand with right knee, then right hand with left knee (each swings 40% of the cycle);
   for the drag, one hand reaches while the other pulls */
function gait(m,wp,n){const ph=wp.ph,one=wp.lostR?1:wp.lostL?0:-1;
  if(n==='crawl'){for(let i=0;i<2;i++){const s0=i?.5:0,u=(ph-s0+1)%1;/* hand i swings in [s0,s0+.4) */
      if(u<.4){if(!wp.sw[i]){wp.sw[i]=1e-4;wp.ps[i]=wp.plant[i].slice();const ahead=wp.v*wp.cy*.55;wp.pe[i]=toW(m,[CR.h[i][0],CR.h[i][1]+ahead,CR.h[i][2]])}const e=sm(u/.4);wp.sw[i]=u/.4;
        if(i!==one)for(let k=0;k<3;k++)wp.plant[i][k]=mix(wp.ps[i][k],wp.pe[i][k],e);if(i!==one)wp.plant[i][2]=.02+.09*sin(PI*e)}else wp.sw[i]=0;
      /* the knee on the other side swings with it */
      const f=1-i;if(u<.4){if(!wp.fsw[f]){wp.fsw[f]=1e-4;wp.fs[f]=wp.fp[f].slice();const ahead=wp.v*wp.cy*.55;wp.fe[f]=toW(m,[CR.f[f][0],CR.f[f][1]+ahead,CR.f[f][2]])}const e=sm(u/.4);wp.fsw[f]=u/.4;
        for(let k=0;k<2;k++)wp.fp[f][k]=mix(wp.fs[f][k],wp.fe[f][k],e);wp.fp[f][2]=.07+.05*sin(PI*e)}else wp.fsw[f]=0}}
  else{for(let i=0;i<2;i++){const s0=i?0:.5,u=(ph-s0+1)%1;/* hand i reaches in [s0,s0+.45) */
      if(u<.45){if(!wp.sw[i]){wp.sw[i]=1e-4;wp.ps[i]=wp.plant[i].slice();wp.pe[i]=fallW(m,[DR.reach[i][0],DR.reach[i][1],DR.reach[i][2]+wp.v*wp.cy*.22],-1.5,-.34)}const e=sm(u/.45);wp.sw[i]=Math.max(1e-4,u/.45);
        for(let k=0;k<3;k++)wp.plant[i][k]=mix(wp.ps[i][k],wp.pe[i][k],e)}else wp.sw[i]=0}}}
/* ---------------------------------------------------------------- hooks */
const safe=f=>(...a)=>{try{return f(...a)}catch(e){ST.err++;ST.last=e;if(self.WDEBUG)throw e}};
{const bS=safe((a,d,q,C,dir,dmg)=>blow(a,d,q,C,dir,dmg));PLUG.use('wound','wounds',30,o=>(a,d,q,C,dir,dmg)=>{if(o)o(a,d,q,C,dir,dmg);bS(a,d,q,C,dir,dmg)})}
{const o=PLUG.tough;PLUG.tough=(d,dmg,a)=>{if(d.maim&&!d.dead)return true;return o?o(d,dmg,a):false}}
{const o=PLUG.kill;PLUG.kill=(a,d)=>{safe(()=>{const c=d.wcut,now=c&&c.T===F.T;if((d.maim||now||d.wdieT===F.T)&&d.rx)d.rx.done=1;
  if(now&&F.gore>=2){F.sever(d,2,c.dir,c.a,c.q,c.C);ST.heads++}})();return o?o(a,d):undefined}}
{const o=PLUG.duel0;PLUG.duel0=(d,dt)=>{if(d.a.maim&&!d.a.dead||d.b.maim&&!d.b.dead){F.unpair(d);return true}return o?o(d,dt):false}}
{const o=PLUG.dmg;PLUG.dmg=(a,d)=>{const v=o?o(a,d):1,q=a.wq;return q?v*(1-.4*clamp(q.arm-.2,0,1))*(q.dz>F.T?.85:1):v}}
PLUG.use('time','wounds',20,o=>(a,d,q,op)=>{const v=o?o(a,d,q,op):{w:1,r:1,big:1,p:0},z=a.wq;if(!z)return v;const f=.35*clamp(z.arm-.2,0,1.2)+(z.dz>F.T?.18:0)+.08*clamp(z.leg,0,1.5);if(f<=0)return v;return{...v,w:v.w*(1+f),r:v.r*(1+.8*f),p:(v.p||0)-.12*f}});
PLUG.use('def','wounds',20,o=>(d,a,q,op)=>{const v=o?o(d,a,q,op):0,z=d.wq;if(!z)return v;return v-(z.dz>F.T?.16:0)-.05*clamp(z.leg,0,1.5)-(F.shieldy(d)?.07*clamp(z.sh,0,1.5):0)-.06*clamp(z.arm-.3,0,1)});
{const o=PLUG.feet,fS=safe((m,dt)=>feetOf(m,dt));PLUG.feet=(m,dt)=>{if(ML.length&&m.maim&&!m.dead&&m.wp){fS(m,dt);return true}return o?o(m,dt):false}}
function feetOf(m,dt){const wp=m.wp;for(let i=0;i<2;i++){const t=feetTarget(m,wp,i),f=m.feet[i];if(t){const e=wp.trd>0?sm(wp.tr/wp.trd):1,s=wp.f0[i];wp.feet[i]=[mix(s[0],t[0],e),mix(s[1],t[1],e),mix(s[2],t[2],e)]}
  const p=wp.feet[i];f.x=p[0];f.y=p[1];f.z=p[2];f.h=m.h;f.u=1;f.pit=wp.act&&(wp.act.n==='crawl'||wp.act.n==='kneel')?1.25:wp.act&&wp.act.n==='drag'?.9:0}}
{const o=PLUG.pose,pS=safe((m,P,dt,T)=>posePuppet(m,P,dt,T)),hS=safe((m,P,dt,T,z)=>poseHurt(m,P,dt,T,z));PLUG.pose=(m,P,dt,T)=>{if(o)o(m,P,dt,T);if(!NW)return;if(ML.length&&m.maim){if(m.wp)pS(m,P,dt,T);return}const z=m.wq;if(z&&(z.arm>.7||z.sh>.3||z.dz>T))hS(m,P,dt,T,z)}}
/* the maimed: his own pose only (no limp, fight stance or walk on top), panting */
function posePuppet(m,P,dt,T){const Q=m.Q,A=m.wp.A;for(let i=0;i<29;i++)P[i]=Q[i];for(let k=0;k<3;k++){P[HL+k]=A[HL+k];P[HR+k]=A[HR+k]}const b=sin(T*8.5+(m.ph||0));P[LEAN]+=.014*b;P[HPIT]+=.03*b;
  if(!(m.wp.act&&(m.wp.act.n==='crawl'||m.wp.act.n==='drag'))){P[HL+2]+=.008*b;P[HR+2]+=.008*b}}
/* a bad weapon arm hangs between blows, a bad shield arm sags, a dazed head wobbles (contact steering still wins at the blow) */
function poseHurt(m,P,dt,T,z){const c=m.clip,busy=c&&!c.soft&&!c.weak;
  if(z.arm>.7&&!busy){const k=clamp((z.arm-.7)*1.4,0,1);P[HR]=mix(P[HR],.30,.5*k);P[HR+1]=mix(P[HR+1],.10,.5*k);P[HR+2]=mix(P[HR+2],.88,.6*k);P[WD+2]=mix(P[WD+2],-.6,.5*k)}
  if(z.sh>.3&&F.shieldy(m)){const k=clamp((z.sh-.3)*.9,0,1);P[HL+2]-=.16*k;P[HL]-=.04*k;P[SN+2]=mix(P[SN+2],-.45,.6*k)}
  if(z.dz>T){const k=clamp((z.dz-T)*1.6,0,1);P[HYAW]+=.28*k*sin(T*3.1);P[ROLL]+=.06*k*sin(T*2.3);P[HPIT]+=.14*k;P[LEAN]+=.04*k*sin(T*1.7)}}
/* every step: arrows, bleeding, the maimed, slow feet */
let tk=0;const PR={on:false,ms:0,n:0},now=()=>typeof performance!=='undefined'?performance.now():Date.now();
{const o=PLUG.tick,tS=safe((dt,men,T)=>tick(dt,men,T));PLUG.tick=(dt,men,T)=>{if(o)o(dt,men,T);if(PR.on){const t=now();tS(dt,men,T);PR.ms+=now()-t;PR.n++}else tS(dt,men,T)}}
function tick(dt,men,T){arrows();
  /* bleeding: the maimed and the arm-cut every step, the others in four interleaved quarters (four times the step) */
  const par=(++tk)&3,ex2=Math.exp(-4*dt/TAU);
  for(let i=BL.length;i--;){const m=BL[i];if(m.dead){m.wbo=0;BL.splice(i,1);continue}if(!m.maim&&!m.wend&&(i&3)!==par)continue;const d2=m.maim||m.wend?dt:4*dt;
    if(m.wbl){m.wbl*=m.maim||m.wend?Math.exp(-dt/TAU):ex2;if(m.wbl<.0012)m.wbl=0}if(m.wend&&!m.maim)m.wbs=Math.max(0,m.hp)/Math.max(.2,m.wend-T);upd(m);
    m.hp-=m.bleed*d2;if(m.bleed>0)m.gore=Math.min(1,(m.gore||0)+m.bleed/(m.max||2.5)*d2*.5);
    if(!m.maim&&(m.hp<=0||m.wend&&T>=m.wend)){expire(m);continue}if(!m.bleed&&!m.maim){m.wbo=0;BL.splice(i,1)}}
  for(let i=ML.length;i--;){const m=ML[i];if(m.dead||!m.maim){m.wml=0;ML.splice(i,1);continue}if(m.hp<=0||T>=m.maim.end){expire(m);continue}puppet(m,dt,T)}
  /* a wounded leg: slower feet (the engine blends velocity at rate 9; damp it so the steady speed drops to s) */
  if(LG.length){const k=1-Math.exp(-dt*9);for(let i=LG.length;i--;){const m=LG[i],z=m.wq;if(m.dead||!z){LG.splice(i,1);continue}if(m.maim)continue;const c=m.clip;if(c&&(c.lunge||c.back||c.side)&&c.t<(c.Ti||0)+.05)continue;
    const s=1-.38*clamp(z.leg-.15,0,1.2)/1.2;if(s>=.995)continue;const f=Math.max(0,(1-k/s)/(1-k));m.vx*=f;m.vy*=f}}}
/* Band: a maimed man is not a fighter and nobody's target */
if(typeof Band!=='undefined'&&Band.tick&&!Band.tick.w7){const ob=Band.tick,FL=[];const f=(dt,men,S)=>{if(!ML.length)return ob(dt,men,S);FL.length=0;
  for(const m of men)if(!(m.maim&&!m.dead))FL.push(m);for(const m of FL){const b=m.bd;if(!b)continue;if(b.tg&&b.tg.maim)b.tg=null;if(b.res&&b.res.maim)b.res=null;if(b.swap&&b.swap.maim)b.swap=null;if(b.bbp&&b.bbp.maim)b.bbp=null}
  return ob(dt,FL,S)};f.w7=1;Band.tick=f}
/* Ranged: archers and their knife-men leave the maimed alone (finishing them is fury.js's work) */
if(typeof Ranged!=='undefined'&&Ranged.tick&&!Ranged.tick.w7){const ob=Ranged.tick,FL=[];const f=(dt,men,S)=>{if(!ML.length)return ob(dt,men,S);FL.length=0;for(const m of men)if(!(m.maim&&!m.dead))FL.push(m);return ob(dt,FL,S)};f.w7=1;Ranged.tick=f}
self.Wounds={cfg:K,stat:ST,prof:PR,where,armAt,expire,wq,get maimed(){return ML},get bleeding(){return BL}};
})();
