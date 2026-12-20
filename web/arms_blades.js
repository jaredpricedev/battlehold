/* arms_blades.js: round 9, blades lane. Sword, longsword, falchion and greatsword each stand, move, chain blows and hurt their own way.
   - Sword (one hand, mostly with a shield): shield up, sword cocked over or under it; presses in close; quick cut-and-thrust
     (a short cut over the shield, then the point under it; a shield punch to open him). Clean slashes; the point finds gaps (gap).
     Cuts are poor against armour; in the crush he works short thrusts over and under the shield.
   - Longsword (two hands; a wall-style man keeps his shield and fights one-handed): moves through roof, ox, plough and fool guards,
     keeps the long distance, long wrath-cuts with a passing step, winds in the bind to the face. Against armour he takes the blade in
     his left hand (halfsword: a strong thrust into the gaps) or turns the sword round and strikes with the cross (mordhau: a crush that
     caves helmets, helm, and dazes).
   - Falchion: weight forward, blade cocked high; presses in; chop, chop, draw. Deep chop wounds that take limbs, a draw-cut that bleeds,
     no thrusting. Bites into shields (bite). Armour turns it.
   - Greatsword: low wide stance, keeps men off at the end of the blade (steps back when crowded, stop-hits a man walking in); wide
     figure-eight arcs; in the crush one arc can cut two men (cleave); cramped by friends at his side he shortens his grip (halfsword).
   Wraps: PLUG.guard, pose, wideness, begin, keys, defend, duel, duel0, land, wound, wide, can; Arms.like, Arms.blow, Arms.arm; F.man, F.promote.
   Events (Arms.ev): halfsword {a,d,w}, mordhau {a,d}, helm {m,a}, daze {m,t,a} (only if Arms.daze is missing), cleave {a,ms},
   gap {m,a,j}, bite {m,a}, drawcut {m,a}, bind {a,d}.
   Everything here does nothing while Arms.on is 0. Blades.stat counts what happened, for tests. */
(()=>{
if(!self.Arms||typeof Fight==='undefined')return;
const F=Fight,PLUG=F.PLUG,A=F.A,W=F.W,Ar=self.Arms,P=Ar.P,{R,rr,clamp,mix,sm,ang,gap,shieldy,kindOf}=F,PI=Math.PI,hyp=Math.hypot,at2=Math.atan2,cos=Math.cos,sin=Math.sin;
const MINE={w_sword:1,w_long:1,w_falch:1,w_great:1};
const mine=m=>!!(m&&Ar.on&&MINE[m.w]&&!m.shoots);
/* per-man state lives in a WeakMap, not on the man: new fields on men objects would split their hidden classes and slow every engine loop */
const SM=new WeakMap(),st=m=>{let s=SM.get(m);if(!s)SM.set(m,s={seq:null,si:0,se:0,dec:-1,cr:null,wind:-9,ctr:-9,foe:null,stop:-9,lg:undefined,sh0:null,gR:null,gG:-1,gS:null,gW:null,gT:-1,gV:null});return s};
const green=m=>m.st===0&&!m.gift&&!m.shoots;
const two=m=>m.w==='w_great'||m.w==='w_long'&&!shieldy(m)&&!F.OFF[m.sh];
const helmed=m=>!!(m&&m.look&&m.look.helm&&m.look.helm!=='none'&&m.look.helm!=='m_hood'&&m.look.helm!=='m_fur');
const foeOf=m=>m.duel?(m.duel.a===m?m.duel.b:m.duel.a):st(m).foe;
const B9=self.Blades={stat:{},err:null};const cnt=k=>{B9.stat[k]=(B9.stat[k]||0)+1};

/* ---------------------------------------------------------------- how each blade hurts */
Object.assign(P.w_sword,{k:'cut',e:.5,v:'slash',vt:'puncture',pierce:-.12,turn:1.3,bl:1.2,stun:.8,push:.85,shd:.8,tw:.88,tr:.85,
 like:{'*':1,thrust:1.3,under:1.5,flick:1.3,right:1.1,back:1.1,neck:.8,low:.8,rise:.7,spin:.2,leap:.3,haymaker:.25,reap:.3,stamp:.5,moulinet:.7,zwerch:.6,lunge:1.1,imbrocata:1.2,passata:1.1,bash:1.7,rim:1.3,c_vault:.3,c_spincut:.4}});
Object.assign(P.w_long,{k:'cut',e:.62,v:'slash',vt:'puncture',pierce:.1,turn:1.1,bl:1.1,sv:1.05,tw:.96,tr:.92,
 like:{'*':1,thrust:1.3,over:1.1,zwerch:1.7,neck:1.1,back:1.1,flick:.5,spin:.3,leap:.4,haymaker:.15,reap:.25,stamp:.35,moulinet:.9,lunge:1.2,imbrocata:.7,passata:.5,c_whip:.8,c_spincut:.5,c_vault:.4}});
Object.assign(P.w_falch,{k:'cut',e:.72,v:'chop',vt:'puncture',pierce:-.05,turn:1.45,bl:1.35,sv:1.0,shd:1.45,push:1.1,stun:1.1,tw:1.04,tr:1.08,
 like:{'*':1,thrust:.06,lunge:.05,imbrocata:.05,passata:.05,under:.05,flick:.45,over:1.25,right:1.3,back:1.1,low:1.2,rise:.8,haymaker:1.2,neck:1.2,moulinet:.7,c_whip:.6,zwerch:.7}});
Object.assign(P.w_great,{k:'cut',e:.9,v:'chop',vt:'puncture',pierce:.22,big:1,hd:1,sv:.45,bl:1.25,push:1.45,shd:1.35,stun:1.2,tw:1.08,tr:1.15,
 like:{'*':1,sweep:1.1,cleave:1.4,whirl:1.1,hook:.12,butt:.15,thrust:.8,ochs:.8,pommel:1,mhalf:1.2,c_upcut:1,c_twoback:1.2,leap:.5,c_vault:.5}});
/* extra pierce for the point, by weapon (Arms.arm): a sword's point finds the gaps its edge cannot */
const TIPP={w_sword:.42,w_long:.2,w_great:.12,w_falch:-.1};

/* ---------------------------------------------------------------- moves */
const add=(n,o)=>{A[n]={n,...o}};
/* sword: shield and sword together */
add('s_snap',{k:['blade'],wpn:['w_sword'],sh:1,bPlain:1,say:'snaps a short cut over his shield',
 wind:{hr:[.36,-.12,1.72],wd:[.30,-.55,.78],hl:[-.08,.38,1.36],sn:[0,1,.16],lean:0,twist:-.42,hip:[0,-.04,.90]},
 hit:{lean:.26,twist:.22,hip:[0,.12,.85],hl:[-.06,.42,1.34],sn:[0,1,.16]},
 end:{hr:[.06,.46,1.02],wd:[-.40,.72,-.56],hl:[-.06,.42,1.30],sn:[0,1,.12],lean:.30,twist:.40,hip:[0,.12,.84]},
 cd:[-.08,.95,.22],ed:[0,.2,-1],h:'head',s:0,w:2,dmg:.95,fast:.82});
add('s_gut',{k:['blade'],wpn:['w_sword'],sh:1,bPlain:1,say:'crouches behind his shield and drives the point in under the rim',
 wind:{hr:[.40,-.22,1.02],wd:[-.10,.97,.20],hl:[-.06,.40,1.46],sn:[0,1,.25],lean:.24,twist:-.46,hip:[0,-.06,.80]},
 hit:{lean:.38,twist:.32,hip:[0,.16,.74],hl:[-.08,.46,1.40],sn:[0,1,.22]},
 end:{hr:[.16,.52,.98],wd:[-.05,.99,.10],hl:[-.08,.46,1.40],sn:[0,1,.22],lean:.38,twist:.32,hip:[0,.16,.74]},
 cd:[-.05,.99,.10],ed:[0,0,0],h:'body',s:.3,w:1.6,tip:1,dmg:1.15});
add('s_overthr',{k:['blade'],wpn:['w_sword'],sh:1,say:'stabs down over the rim of his shield',
 wind:{hr:[.30,-.10,1.78],wd:[-.06,.86,-.50],hl:[-.08,.40,1.34],sn:[0,1,.1],lean:-.04,twist:-.40,hip:[0,-.06,.90]},
 hit:{lean:.32,twist:.38,hip:[0,.16,.84],hl:[-.08,.44,1.30],sn:[0,1,.1]},
 end:{hr:[.14,.50,1.52],wd:[-.03,.94,-.33],hl:[-.08,.44,1.30],sn:[0,1,.1],lean:.32,twist:.38,hip:[0,.16,.84]},
 cd:[-.03,.94,-.33],ed:[0,0,0],h:'body',s:0,w:1.2,tip:1,dmg:1.1});
/* longsword */
add('l_zorn',{k:['blade'],wpn:['w_long'],bPlain:1,say:'throws a long wrath-cut from the shoulder',
 wind:{hr:[.30,-.06,1.80],wd:[.38,-.60,.70],lean:-.10,twist:-.62,hip:[0,-.08,.92]},
 hit:{lean:.34,twist:.34,hip:[0,.20,.80]},
 end:{hr:[-.16,.44,1.00],wd:[-.62,.52,-.58],lean:.40,twist:.52,hip:[0,.20,.78]},
 cd:[.06,.96,.26],ed:[-.6,.1,-.8],h:'head',s:.6,w:2.2,dmg:1.12,far:.35,tw:1.05});
add('l_wind',{k:['blade'],wpn:['w_long'],say:'winds in the bind and sets the point at his face',
 wind:{hr:[.08,.26,1.56],wd:[-.55,.62,.56],lean:.12,twist:-.10,hip:[0,0,.88]},
 hit:{lean:.32,twist:.34,hip:[0,.16,.84]},
 end:{hr:[.18,.44,1.64],wd:[-.08,.98,-.10],lean:.32,twist:.34,hip:[0,.16,.84]},
 cd:[-.07,.99,-.08],ed:[0,0,0],h:'head',s:0,w:.8,tip:1,dmg:1.05,fast:.85});
add('l_half',{k:['blade'],wpn:['w_long'],bHalf:1,bGap:1,say:'takes the blade in his left hand and drives the point into the gap',
 wind:{hr:[.20,-.10,1.30],wd:[-.10,.94,.32],lean:.06,twist:-.50,hip:[0,-.08,.84]},
 hit:{lean:.30,twist:.22,hip:[0,.16,.80]},
 end:{hr:[.10,.30,1.30],wd:[-.05,.98,.12],lean:.32,twist:.22,hip:[0,.16,.80]},
 cd:[-.06,.98,.10],ed:[0,0,0],h:'body',s:0,w:.5,tip:1,dmg:.9,pierce:.6,tw:1.08});
add('l_visor',{k:['blade'],wpn:['w_long'],bHalf:1,bGap:1,say:'half-swords the point at the slit of his visor',
 wind:{hr:[.18,-.12,1.44],wd:[-.10,.96,.20],lean:.04,twist:-.50,hip:[0,-.08,.86]},
 hit:{lean:.18,twist:.30,hip:[0,.14,.88]},
 end:{hr:[.10,.32,1.52],wd:[-.05,.99,-.04],lean:.32,twist:.26,hip:[0,.16,.82]},
 cd:[-.06,.99,-.06],ed:[0,0,0],h:'head',s:0,w:.3,tip:1,dmg:.95,pierce:.6,tw:1.08});
add('l_mord',{k:['blade'],wpn:['w_long'],bHalf:1,bMord:1,say:'turns the sword round and smashes the cross down on him',
 wind:{hr:[.20,-.20,1.84],wd:[-.05,.80,-.60],lean:-.16,twist:-.40,hip:[0,-.06,.94]},
 hit:{lean:.22,twist:.26,hip:[0,.14,.88]},
 end:{hr:[.08,.40,1.20],wd:[.05,-.88,.46],lean:.46,twist:.30,hip:[0,.16,.78]},
 cd:[.04,-.90,.44],ed:[0,.3,-1],h:'head',s:.15,w:.3,butt:.14,dmg:1.12,pierce:.7,heavy:1,tw:1.15,kk:'crush',v:'smash',stun:1.8,push:1.3});
/* falchion */
add('f_chop',{k:['blade','dual'],wpn:['w_falch'],bPlain:1,say:'brings the falchion down like a cleaver',
 wind:{hr:[.30,-.24,1.86],wd:[.16,-.86,.48],lean:-.18,twist:-.46,hip:[0,-.06,.94]},
 hit:{lean:.30,twist:.26,hip:[0,.14,.84]},
 end:{hr:[.02,.46,.80],wd:[-.25,.62,-.74],lean:.56,twist:.40,hip:[0,.16,.72]},
 cd:[-.06,.94,.32],ed:[0,.25,-1],h:'head',s:.25,w:2.4,dmg:1.2,heavy:1,tw:1.12,shd:1.3,sv:1.15});
add('f_draw',{k:['blade','dual'],wpn:['w_falch'],bDraw:1,say:'lays the edge on him and draws it back across',
 wind:{hr:[.52,.06,1.46],wd:[.62,.55,.56],lean:.04,twist:-.55,hip:[0,-.02,.90]},
 hit:{lean:.16,twist:.05,hip:[0,.06,.88]},
 end:{hr:[.40,-.10,1.06],wd:[.12,.96,-.22],lean:0,twist:-.42,hip:[0,-.10,.90]},
 cd:[.28,.95,.10],ed:[0,-1,0],h:'body',s:.8,w:1.4,dmg:.88,fast:.9,v:'slash',bl:1.6});
add('f_hew',{k:['blade','dual'],wpn:['w_falch'],bPlain:1,say:'hews low at his leg',
 wind:{hr:[.58,-.20,1.30],wd:[.62,-.66,.42],lean:.12,twist:-.72,hip:[0,-.04,.84]},
 hit:{lean:.52,twist:.18,hip:[0,.14,.68]},
 end:{hr:[-.30,.38,.68],wd:[-.86,.40,-.30],lean:.52,twist:.70,hip:[0,.10,.68]},
 cd:[.14,.93,-.32],ed:[-1,0,-.2],h:'legs',s:1,w:1.2,dmg:1.15});
/* greatsword */
add('g_arc',{k:['two'],wpn:['w_great'],bArc:1,bPlain:1,say:'swings the greatsword round in a wide arc',
 wind:{hr:[.44,-.24,1.30],wd:[.80,-.56,.22],lean:.06,twist:-1.10,hip:[0,-.06,.84]},
 hit:{lean:.20,twist:.12,hip:[0,.10,.84]},
 end:{hr:[-.42,.22,1.22],wd:[-.95,.10,.25],lean:.16,twist:1.10,hip:[0,.08,.85]},
 cd:[.20,.97,.04],ed:[-1,0,0],h:'body',s:1,w:2.4,heavy:1,dmg:1.08,tw:1.12,far:.2});
add('g_back',{k:['two'],wpn:['w_great'],bArc:1,say:'brings it whirling back the other way',
 wind:{hr:[-.30,.10,1.32],wd:[-.88,-.36,.30],lean:.06,twist:.95,hip:[0,-.02,.86]},
 hit:{lean:.18,twist:-.06,hip:[0,.08,.85]},
 end:{hr:[.52,.16,1.20],wd:[.94,.20,.20],lean:.14,twist:-.90,hip:[0,.06,.86]},
 cd:[-.20,.97,.06],ed:[1,0,0],h:'body',s:-1,w:1.2,heavy:1,dmg:1.0});
add('g_half',{k:['two'],wpn:['w_great'],bHalf:1,bGap:1,say:'shortens his grip on the blade and stabs in close',
 wind:{hr:[.16,-.12,1.20],wd:[-.08,.95,.30],lean:.08,twist:-.50,hip:[0,-.08,.82]},
 hit:{lean:.32,twist:.24,hip:[0,.16,.78]},
 end:{hr:[.10,.30,1.20],wd:[-.04,.99,.10],lean:.32,twist:.24,hip:[0,.16,.78]},
 cd:[-.05,.99,.08],ed:[0,0,0],h:'body',s:0,w:.5,tip:1,dmg:.95,pierce:.45,fast:.92});
const MV=['s_snap','s_gut','s_overthr','l_zorn','l_wind','l_half','l_visor','l_mord','f_chop','f_draw','f_hew','g_arc','g_back','g_half'];
/* the choreographed duels (clash.js) draw blows from these lines: [name, line, from, to] */
if(self.Clash&&Clash.V){const V=Clash.V,BL=[['s_snap','H','u','l'],['s_gut','T','r','c'],['s_overthr','T','u','c'],['l_zorn','H','r','l'],['l_wind','T','l','c'],['l_half','T','c','c'],['l_visor','T','c','c'],['l_mord','H','u','c'],['f_chop','H','u','c'],['f_draw','M','r','r'],['f_hew','L','r','l']];
  if(V.blade)V.blade.push(...BL);if(V.dual&&V.dual!==V.blade)V.dual.push(...BL.filter(e=>e[0][0]==='f'));if(V.two)V.two.push(['g_arc','M','r','l'],['g_back','M','l','r'],['g_half','T','c','c'])}
const LH={l_half:.46,l_visor:.46,l_mord:.40,g_half:.34};
const ARC={g_arc:1,g_back:1,sweep:1,whirl:1,c_twoback:1},BIG={spin:1,leap:1,haymaker:1,stamp:1,whirl:1,moulinet:1,c_vault:1,c_spincut:1,reap:1};

/* ---------------------------------------------------------------- who is near him (cached) */
function crowdOf(m){const s=st(m);if(s.cr&&F.T-s.cr.t<.4&&F.T>=s.cr.t)return s.cr;let e=0,f=0;const cx=cos(m.h),cy=sin(m.h);
  const fn=o=>{if(o===m||o.dead||o.see)return;const dx=o.x-m.x,dy=o.y-m.y,d2=dx*dx+dy*dy;if(d2>7.84)return;if(o.t!==m.t)e++;else if(d2<1.69){const fw=dx*cx+dy*cy,lat=Math.abs(-dx*cy+dy*cx);if(lat<1.25&&fw>-.5&&fw<1)f++}};
  if(F.near)F.near(m.x,m.y,2.8,fn);else for(const o of F.men)fn(o);return s.cr={t:F.T,e,f}}

/* ---------------------------------------------------------------- what he likes against this man, here */
function dyn(m,n){const q=A[n];if(!q)return 1;const f=foeOf(m),pl=!!f&&f.st===2,ml=!!f&&f.st===1,un=!f||f.st===0&&!helmed(f),
  cut=!q.tip&&!q.butt&&!q.shield&&!q.kick&&!q.body&&!q.dirt,D=f?gap(m,f)/(m.k||1):2,c=F.mode!=='duel'?crowdOf(m):null;let k=1;
  if(m.w==='w_sword'){if(q.tip)k*=pl?2.2:ml?1.5:1;else if(cut)k*=pl?.55:un?1.3:1;
    if(c&&(c.e>1||c.f>0)){if(q.tip||n==='s_snap'||n==='bash')k*=1.8;if(BIG[n])k*=.15}}
  else if(m.w==='w_long'){if(LH[n]){if(!two(m)||D>1.8)return 0;k*=pl?4.5:ml?1.3:.1;if(n==='l_mord')k*=helmed(f)?1.3:.4;if(n==='l_visor')k*=helmed(f)?1:.3}
    else if(cut)k*=pl?.4:un?1.25:1;else if(q.tip)k*=pl?.7:1.15;
    if(c&&c.e>1&&BIG[n])k*=.3}
  else if(m.w==='w_falch'){if(q.tip)k*=.4;if(n==='f_chop'&&f&&shieldy(f))k*=1.5;if(pl&&cut)k*=.85;if(c&&c.f>0&&BIG[n])k*=.4}
  else if(m.w==='w_great'){const close=D<1.45;if(n==='g_half'&&D>1.65)return 0;if(n==='g_half'||n==='pommel'||n==='mhalf')k*=close?4:.25;else if(ARC[n])k*=close?.35:1.2;
    if(c){if(c.f>0){if(ARC[n])k*=.3;if(n==='g_half'||n==='thrust'||n==='ochs'||n==='cleave')k*=1.8}else if(c.e>1&&ARC[n])k*=2.2}
    if(pl&&(n==='g_half'||n==='mhalf'))k*=1.8}
  return k}
const MVS=new Set(MV);
{const o=Ar.like;Ar.like=(m,n)=>{const v=o(m,n);if(!Ar.on)return MVS.has(n)?0:v;if(!v||!mine(m))return v;try{return v*dyn(m,n)}catch(e){B9.err=e;return v}}}
/* recruits may use the plain signature blows of their own weapon */
{const o=PLUG.can;PLUG.can=(a,q,d)=>{const r=o?o(a,q,d):true;if(r)return r;return!!(q&&q.bPlain&&mine(a)&&green(a)&&q.wpn&&q.wpn.includes(a.w))}}
/* the point finds the gaps; the half-sword goes into them; plate cannot turn it */
{const o=Ar.arm;Ar.arm=(a,d,q)=>{if(!mine(a)||!q||q.off||!q.tip)return o(a,d,q);const x=TIPP[a.w]||0;return x?o(a,d,{...q,pierce:(q.pierce||0)+x}):o(a,d,q)}}
{const o=Ar.blow;Ar.blow=(a,q)=>{const z=o(a,q);if(!z||!mine(a)||!q)return z;if(q.bGap)z.turn*=.2;else if(q.tip&&a.w==='w_sword')z.turn*=.6;return z}}

/* ---------------------------------------------------------------- stance: guards */
const GD={
 sword:[{hip:[0,-.02,.86],lean:.14,twist:-.30,hl:[-.10,.38,1.30],sn:[0,1,.14],hr:[.28,-.02,1.60],wd:[-.15,.95,-.05]},
        {hip:[0,-.03,.85],lean:.18,twist:-.26,hl:[-.08,.40,1.22],sn:[.05,1,.05],hr:[.36,.10,1.04],wd:[-.25,.92,.28]}],
 long:[{hip:[0,-.02,.88],lean:.06,twist:-.34,hr:[.24,.02,1.60],wd:[.05,-.25,.97]},
       {hip:[0,-.02,.88],lean:.08,twist:-.30,hr:[.18,.06,1.66],wd:[-.25,.90,-.30]},
       {hip:[0,-.03,.86],lean:.12,twist:-.22,hr:[.16,.24,1.08],wd:[-.15,.90,.40]},
       {hip:[0,-.03,.86],lean:.10,twist:-.18,hr:[.14,.28,.98],wd:[-.05,.70,-.71]}],
 falchS:[{hip:[0,.02,.85],lean:.22,twist:-.36,hr:[.36,-.10,1.64],wd:[.28,-.55,.79],hl:[-.10,.40,1.24],sn:[0,1,.1]},
         {hip:[0,0,.84],lean:.24,twist:-.30,hr:[.40,.12,1.00],wd:[.25,.80,-.55],hl:[-.10,.40,1.26],sn:[0,1,.1]}],
 falch:[{hip:[0,.02,.85],lean:.22,twist:-.36,hr:[.36,-.10,1.64],wd:[.28,-.55,.79],hl:[-.30,.32,1.10]},
        {hip:[0,0,.84],lean:.24,twist:-.30,hr:[.40,.12,1.00],wd:[.25,.80,-.55],hl:[-.32,.30,1.14]}],
 great:[{hip:[0,-.03,.84],lean:.14,twist:-.16,hr:[.14,.30,1.08],wd:[-.12,.88,.46]},
        {hip:[0,-.02,.85],lean:.10,twist:-.40,hr:[.28,.06,1.42],wd:[.18,-.62,.76]},
        {hip:[0,-.04,.82],lean:.16,twist:-.48,hr:[.32,-.02,1.00],wd:[.42,-.78,-.46]}]};
const gkey=m=>m.w==='w_sword'?(shieldy(m)?'sword':null):m.w==='w_long'?(two(m)?'long':null):m.w==='w_falch'?(F.OFF[m.sh]?null:shieldy(m)?'falchS':'falch'):m.w==='w_great'?'great':null;
const GC=new WeakMap();
function myGuard(m,g){const s=st(m);if(s.gR===g&&s.gG===m.g&&s.gS===m.sh&&s.gW===m.w&&s.gT===m.st)return s.gV;s.gR=g;s.gG=m.g;s.gS=m.sh;s.gW=m.w;s.gT=m.st;return s.gV=myGuard0(m,g)}
function myGuard0(m,g){const k=gkey(m);if(!k)return g;const L=GD[k],i=(m.g|0)%L.length,gr=green(m)?1:0;let c=GC.get(g);if(!c)GC.set(g,c={});const key=k+i+gr;if(c[key])return c[key];
  let o=L[i];if(gr)o={...o,hip:[o.hip[0],o.hip[1]-.03,o.hip[2]-.03],lean:o.lean+.10,hp:.14,hr:[o.hr[0]+.03,o.hr[1]-.04,o.hr[2]-.06]};return c[key]=F.over(g,o)}
{const o=PLUG.guard;PLUG.guard=(m,g)=>{const r=o?o(m,g):g;if(!mine(m)||!m.fight||m.w===''||m.gift&&typeof Ranks!=='undefined'&&Ranks.GIFT&&Ranks.GIFT[m.gift])return r;try{return myGuard(m,r)}catch(e){B9.err=e;return r}}}
/* feet: the greatsword stands wide and low, the sword compact behind the shield */
const WIDE={w_great:1.28,w_long:1.1,w_sword:.93,w_falch:1.1};
{const o=PLUG.wideness;PLUG.wideness=m=>{const v=o?o(m):1;return mine(m)&&m.fight?v*(WIDE[m.w]||1):v}}
/* hands: two on the longsword's grip; the left hand on the blade for the half-sword and the murder-stroke */
{const o=PLUG.pose;PLUG.pose=(m,P_,dt,T)=>{if(o)o(m,P_,dt,T);if(!Ar.on||!MINE[m.w]||m.shoots)return;const c=m.clip;
  if(m.w==='w_long'){const s=st(m);if(s.lg!==m.sh){s.lg=m.sh;if(shieldy(m)&&m.style!=='wall')longGrip(m)}}
  if(c&&c.myD&&c.myD.lh!==undefined)return;
  let lh=m.w==='w_great'?(W.w_great.lh||-.22):m.w==='w_long'&&two(m)&&m.fight?-.17:0;
  if(c&&LH[c.name]!==undefined&&c.Ti<1e8&&two(m)){const t=c.t,Ti=c.Ti,w=sm(t/Math.max(.08,Ti*.6))*(1-sm((t-Ti-.2)/.24));lh=mix(lh,LH[c.name],w);if(Math.abs(lh)<.03)lh=lh<0?-.03:.03}
  m.lh=lh}}
function longGrip(m){if(!shieldy(m)||m.style==='wall')return;const s=st(m);s.sh0=m.sh;m.sh=null;s.lg=null;try{m.Q=Float32Array.from(F.guard(m))}catch(e){}}
{const o=F.man;F.man=x=>{const m=o(x);if(Ar.on&&m&&m.w==='w_long'&&!m.shoots)longGrip(m);return m}}
{const o=F.promote;if(o)F.promote=m=>{const r=o(m);if(Ar.on&&r&&m.w==='w_long')longGrip(m);return r}}

/* ---------------------------------------------------------------- rhythm: how each blade chains its blows */
const RH={
 sword:[[['s_snap','s_gut'],3],[['bash','s_gut'],2],[['right','s_overthr'],1.4],[['flick','flick','s_gut'],1.2],[['s_gut'],1],[['s_snap','back','s_gut'],1],[['bash','s_snap'],1]],
 swordN:[[['flick','thrust'],2],[['right','back','thrust'],1.5],[['thrust','flick'],1],[['lunge'],1]],
 long:[[['l_zorn','l_wind'],3],[['l_zorn','zwerch'],1.5],[['thrust','l_zorn'],1],[['over','l_wind'],1.2],[['l_half','l_half'],2],[['l_half','l_mord'],1.5],[['l_mord'],1],[['l_visor','l_half'],1],[['l_zorn','l_half'],1]],
 longS:[[['over','thrust'],2],[['right','back'],1.5],[['zwerch','thrust'],1]],
 falch:[[['f_chop','right','f_draw'],3],[['f_chop','f_chop'],2],[['f_hew','f_chop'],1.5],[['right','back','f_chop'],1.2],[['f_chop','f_draw'],2]],
 great:[[['g_arc','g_back'],3],[['g_arc','g_back','cleave'],2],[['cleave'],1],[['g_arc'],1.5],[['g_half','pommel'],1],[['g_half','g_arc'],1],[['g_half'],1]]};
const rkey=m=>m.w==='w_sword'?(shieldy(m)?'sword':'swordN'):m.w==='w_long'?(two(m)?'long':'longS'):m.w==='w_falch'?'falch':'great';
const SEQP={w_sword:.6,w_long:.65,w_falch:.7,w_great:.72},CONT={w_sword:.72,w_long:.62,w_falch:.78,w_great:.8};
function okMove(a,d,n){const q=A[n];if(!q)return false;const k=kindOf(a);if(q.k&&!q.k.includes(k))return false;if(q.wpn&&!q.wpn.includes(a.w))return false;if(q.sh&&!shieldy(a))return false;
  if(q.skill&&a.skill<q.skill)return false;if(PLUG.can&&!PLUG.can(a,q,d))return false;if((q.shield||q.kick||q.body)&&gap(a,d)/a.k>1.72+(q.far||0))return false;return Ar.like(a,n)>0}
function newSeq(a,d){const L=RH[rkey(a)];if(!L)return null;let t=0;const z=[];for(const[s,w]of L){if(!okMove(a,d,s[0]))continue;const x=w*Ar.like(a,s[0]);if(x>0){z.push([s,x]);t+=x}}
  if(!t)return null;let r=R()*t;for(const[s,x]of z)if((r-=x)<=0)return s;return z[z.length-1][0]}
{const o=PLUG.begin;PLUG.begin=(a,d,op)=>{if(o)o(a,d,op);if(!Ar.on)return;try{
  if(d&&mine(d))st(d).seq=null;/* a blow at him breaks his own chain */
  if(!mine(a)||!op||op.name||op.flash||!d)return;const s=st(a);s.foe=d;
  if(a.w==='w_long'&&F.T-s.wind<.9&&okMove(a,d,'l_wind')){s.wind=-9;op.name='l_wind';s.seq=null;Ar.ev('bind',{a,d});cnt('wind');return}
  if(s.seq&&s.si<s.seq.length&&F.T<s.se){const n=s.seq[s.si++];if(okMove(a,d,n)){op.name=n;cnt('chain');return}s.seq=null}
  s.seq=null;if(R()<SEQP[a.w]*(green(a)?.6:1)){const q=newSeq(a,d);if(q){s.seq=q;s.si=1;s.dec=-1;op.name=q[0];cnt('seq')}}}catch(e){B9.err=e}}}
{const o=PLUG.keys;PLUG.keys=(a,d,q,keys,inf)=>{const r=o?o(a,d,q,keys,inf):undefined;if(!mine(a)||!q)return r;try{const s=st(a);s.se=F.T+(inf.Ti||0)+(r&&r.shift||0)+1.1;
  if(LH[q.n]&&two(a)){if(q.bMord){Ar.ev('mordhau',{a,d});flipKeys(keys,inf.Ti+(r&&r.shift||0))}else Ar.ev('halfsword',{a,d,w:a.w})}}catch(e){B9.err=e}return r}}
/* the murder-stroke turns the sword round: put the hilt over the top on the way in, and turn it back after */
function flipKeys(keys,Ti){let hi=-1,b=1e9;for(let i=0;i<keys.length;i++){const e=Math.abs(keys[i][0]-Ti);if(e<b){b=e;hi=i}}if(hi<1)return;
  const t0=keys[hi-1][0],t1=keys[hi][0];if(t1-t0>.04)keys.splice(hi,0,[t1-(t1-t0)*.45,{hr:[.18,.28,1.92],wd:[0,-.18,-.98],lean:.10,twist:-.10,hip:[0,.02,.88]},0]);
  const n=keys.length;if(n>=3){const a=keys[n-2][0],z=keys[n-1][0];if(z-a>.08)keys.splice(n-1,0,[a+(z-a)*.45,{hr:[.20,.30,1.30],wd:[0,.12,.99],lean:.16,hip:[0,.04,.86]},0])}}
/* the half-sword is fought close: hands drawn in, so he steps in further than for a thrust at arm's length */
function closeIn(a,k0){const c=a.clip;if(!c||!c.con||c.face===undefined||c.con.k!=='weapon')return;const L=F.toL({x:a.x,y:a.y,h:c.face,k:a.k},c.con.C),r=c.con.r/a.k,need=(L[1]-c.con.d[1]*r-.60)*a.k;
  c.lunge=clamp(need+k0*a.k,-.5,1.15+(A[c.name]&&A[c.name].far||0));if(!c.lt)c.lt=Math.min(.24,c.Ti)}
/* a push from the last contact may still carry him back: step in by what it will take (clash.js does the same for its own blows) */
function drift(a,q){const c=a.clip;if(!c||c.lunge===undefined||c.face===undefined||!(a.kx||a.ky)||a.duel&&a.duel.cho)return;const t=c.Ti,f9=(1-Math.exp(-9*t))/9,dr=((a.kx||0)*cos(c.face)+(a.ky||0)*sin(c.face))*f9;if(Math.abs(dr)>.01)c.lunge=clamp(c.lunge-dr,-.5,1.3+(q.far||0))}
{const o=PLUG.defend;PLUG.defend=(d,a,q,how,inf)=>{if(mine(a)&&q)try{if(q.bHalf&&!q.bMord&&two(a))closeIn(a,.22);drift(a,q)}catch(e){B9.err=e}return o?o(d,a,q,how,inf):false}}

/* ---------------------------------------------------------------- footwork, distance and tempo in the plain duel */
const TEMPO={w_sword:.8,w_long:.95,w_falch:.88,w_great:1.2},DT=new WeakMap();
function pref(m,f){const r=F.reachOf(m),k=m.k||1,fr=F.reachOf(f);if(m.w==='w_great')return r+.3*k;if(m.w==='w_long')return two(m)?r+.22*k:r;if(m.w==='w_sword')return shieldy(m)?(fr>1.7*k?r*.82:r*.88):r+.08*k;return r*.92}
{const o=PLUG.duel;PLUG.duel=(d,dt,D)=>{if(o&&o(d,dt,D))return true;if(!Ar.on||d.cho)return false;const{a,b}=d;if(!mine(a)&&!mine(b))return false;try{
  /* tempo: a fresh wait between blows is scaled by the blades in the pair */
  {let q=DT.get(d);if(!q)DT.set(d,q={t:-1});if(d.t>q.t+1e-6)d.t*=((MINE[a.w]?TEMPO[a.w]:1)+(MINE[b.w]?TEMPO[b.w]:1))/2;q.t=d.t}
  for(const m of[a,b]){if(!mine(m)||m.dead)continue;const f=m===a?b:a,s=st(m),c=m.clip,free=!c||c.soft||c.guarding;
    /* distance between blows: the sword and falchion press in, the longsword and greatsword keep the long distance */
    if(!d.want&&!d.lock&&free&&!m.lk){const near=Math.max(F.reachOf(a),F.reachOf(b))*.98+.42,p=pref(m,f);let sh=clamp((near-p)*.7,-.5,.6);
      if(m.w==='w_great'&&D<p-.55*m.k&&!(c&&c.soft&&c.name==='breathe'))sh=-clamp((p-D)*.6,.2,.6);
      if(Math.abs(sh)>.01&&D>.3){const ux=(f.x-m.x)/D,uy=(f.y-m.y)/D;m.tx+=ux*sh;m.ty+=uy*sh}}
    /* the greatsword stops a man walking in on him */
    if(m.w==='w_great'&&d.want&&d.t<=0&&free&&!F.busy(f)&&F.T-s.stop>1.2&&D<F.reachOf(m)+.05&&D>1.15*m.k&&d.want<F.reachOf(m)-.2){s.stop=F.T;if(R()<.35+.4*m.skill){d.t=rr(.3,.6);d.want=0;cnt('stop');F.attack(m,f,{quick:1});return true}}
    if(d.q){if(d.q[0]===m&&(d.qt||0)>.25&&D>F.reachOf(m)+.45){d.q=null;d.qt=0;s.seq=null;cnt('qdrop')}continue}
    /* sword and shield: he takes it on the shield and cuts at once */
    if(F.T-s.ctr<.45&&(!c||c.soft||c.guarding||c.t>c.dur-.12)){s.ctr=-9;const n=okMove(m,f,'s_gut')&&R()<.6?'s_gut':'s_snap';if(okMove(m,f,n)){d.q=[m,f,{quick:1,name:n}];cnt('counter');continue}}
    /* longsword: out of a bind, he winds */
    if(m.w==='w_long'&&F.T-s.wind<.6&&!F.busy(m)){d.q=[m,f,{quick:1}];continue}
    /* the rest of his chain */
    if(s.seq&&s.si<s.seq.length&&F.T<s.se&&s.dec!==s.si&&!f.dead&&D<F.reachOf(m)+.3&&(!c||c.soft||c.Ti<1e8&&c.t>c.Ti+.08&&!c.weak)){s.dec=s.si;if(R()<CONT[m.w]*(.8+.3*m.skill))d.q=[m,f,{quick:1}];else s.seq=null}}}catch(e){B9.err=e}return false}}

/* ---------------------------------------------------------------- what follows a blow */
function yank(a){const c=a.clip;if(!c||c.dead||c.weak||c.down)return;F.play(a,'f_yank',[[.10,{hr:[.30,.36,1.24],wd:[-.1,.9,.3],lean:.26,twist:.12,hip:[0,.10,.86]},1],[.30,{hr:[.40,-.04,1.22],wd:[.25,.66,.70],lean:-.16,twist:-.30,hip:[0,-.10,.90]},4],[.60,{},0]],{})}
{const o=PLUG.land;PLUG.land=(a,d,q,how,du)=>{const r=o?o(a,d,q,how,du):undefined;if(!Ar.on||!q||!a||!d)return r;try{
  const dir=at2(d.y-a.y,d.x-a.x);
  if(mine(a)){
    /* the falchion bites into the shield; he has to wrench it free and the shield comes with it */
    if(a.w==='w_falch'&&how==='shield'&&!q.tip&&!q.shield&&!q.kick&&!q.body&&R()<(q.n==='f_chop'?.45:.2)){Ar.ev('bite',{m:d,a});cnt('bite');F.jolt(d,{0:.9,2:1.4});F.shove(d,dir+PI,.22);yank(a);if(F.mode==='duel')F.note(`The falchion bites deep into ${d.name}'s shield.`)}
    /* the greatsword's arcs keep men off */
    if(a.w==='w_great'&&ARC[q.n]&&how!=='hit'){F.shove(d,dir,how==='dodge'?.22:.38);cnt('keepoff')}
    /* the longsword turned: he stays on the blade and winds */
    if(a.w==='w_long'&&how==='parry'&&!q.tip&&two(a)&&R()<.5)st(a).wind=F.T}
  if(mine(d)){if(d.w==='w_long'&&how==='parry'&&two(d)&&R()<.3)st(d).wind=F.T;if(d.w==='w_sword'&&how==='shield'&&du&&R()<.4)st(d).ctr=F.T}}catch(e){B9.err=e}return r}}
/* the master's blows that sweep through a crowd: the greatsword's own arcs do it their own way (cleave) */
{const o=PLUG.wide;PLUG.wide=(a,q)=>mine(a)&&q&&q.bArc?false:o?o(a,q):false}

/* ---------------------------------------------------------------- what the blow does to him */
function daze(m,t,a){if(Ar.daze)return Ar.daze(m,t,a);m.wq=m.wq||{arm:0,sh:0,leg:0,dz:0};m.wq.dz=Math.max(m.wq.dz||0,F.T+t);Ar.ev('daze',{m,t,a})}
let inCl=0;
function cleave(a,d,q,dir){if(F.mode==='sim0')return;const s=q.s||1,rch=F.reachOf(a)+.35;let best=null,bs=1e9;
  const fn=e=>{if(e===d||e===a||e.dead||e.see||e.t===a.t||e.maim||e.clip&&(e.clip.down||e.clip.dead))return;const dx=e.x-a.x,dy=e.y-a.y,D=hyp(dx,dy);if(D>rch||D<.45)return;
    const rel=ang(at2(dy,dx)-dir)*(s>=0?1:-1);if(rel<-.45||rel>1.6)return;const sc=D+Math.abs(rel)*.5;if(sc<bs){bs=sc;best=e}};
  if(F.near)F.near(a.x,a.y,rch,fn);else for(const o of F.men)fn(o);if(!best)return;
  if(R()>[.85,.62,.36][d.st|0])return;const e=best,dir2=at2(e.y-a.y,e.x-a.x),k=e.k||1,C2=[e.x-cos(dir2)*.16*k,e.y-sin(dir2)*.16*k,(q.h==='legs'?.6:q.h==='head'?1.55:1.15)*k];
  const dm=W[a.w].dmg*(q.dmg||1)*(a.q&&a.q.dmg||1)*rr(.55,.85)*(PLUG.dmg?PLUG.dmg(a,e):1)*Ar.arm(a,e,q);
  inCl=1;try{PLUG.wound&&PLUG.wound(a,e,q,C2,dir2,dm)}finally{inCl=0}
  Ar.ev('cleave',{a,ms:[d,e]});cnt('cleave');F.hurt(e,q.h,dm,dir2,a,q,C2);F.note(`${a.name||'The greatsword'} cuts through ${d.name||'one man'} and into ${e.name||'the next'}!`)}
{const o=PLUG.wound;PLUG.wound=(a,d,q,C,dir,dmg)=>{const r=o?o(a,d,q,C,dir,dmg):undefined;if(inCl||!q||!mine(a)||!d)return r;try{
  const lb=d.lb&&d.lb.T===F.T&&d.lb.a===a?d.lb:null;
  if(lb&&q.tip&&lb.k==='stab'&&lb.ar>=.7&&(q.bGap||a.w==='w_sword')){Ar.ev('gap',{m:d,a,j:lb.j});cnt('gap')}
  if(q.bMord){if(lb&&lb.j===2&&helmed(d)){Ar.ev('helm',{m:d,a,dent:1});cnt('helm');d.dents=Math.min(9,(d.dents||0)+2);if(d.wr)d.wr.ad=Math.min(9,(d.wr.ad||0)+1.5);if(F.mode==='duel')F.note(`The cross caves in ${d.name}'s helm.`)}daze(d,lb&&lb.j===2?1.3:.6,a)}
  if(q.bDraw&&lb&&lb.v==='slash'){Ar.ev('drawcut',{m:d,a});cnt('drawcut')}
  if(a.w==='w_great'&&ARC[q.n]&&!d.see)cleave(a,d,q,dir)}catch(e){B9.err=e}return r}}

/* ---------------------------------------------------------------- set pieces in the choreographed duels (clash.js) */
if(self.Clash&&Clash.EX&&Clash.CFG){
  let curD=null;{const o=PLUG.duel0;PLUG.duel0=(d,dt)=>{curD=d;return o?o(d,dt):false}}
  const has=(S,w,f)=>{for(const m of[S.a,S.b])if(mine(m)&&m.w===w&&(!f||f(m)))return m;return null};
  const hp=m=>clamp(m.hp/m.max,0,1);
  function res(S,x,y,mul){const e=clamp(1+2.2*(x.skill-y.skill),.25,2.2)*(1+.55*(x.stam-y.stam))*(1+.7*(1-hp(y)))*(1-.3*(1-hp(x)));let p=mul*(S.C.hit*S.k*e+(S.urge||0));if(y.blind>F.T)p+=.25;
    if(R()<clamp(p,0,.9))return'hit';if(shieldy(y)&&R()<.6)return'shield';if(kindOf(y)==='dual'&&R()<.35)return'off';return'parry'}
  const down=m=>m.dead||!!(m.clip&&(m.clip.weak||m.clip.down||m.clip.dead));
  function cb(S,x,y,n,o={}){if(down(x)||down(y)||!okMove(x,y,n))return null;let how=o.how||res(S,x,y,o.mul??.4);if(how==='shield'&&!shieldy(y))how='parry';if(how==='off'&&kindOf(y)!=='dual')how='parry';
    for(const m of[x,y]){m.vx*=.25;m.vy*=.25}const t=F.attack(x,y,{name:n,how,quick:o.quick??1,flurry:1,force:1});if(typeof t!=='number')return null;const c=x.clip;
    if(c&&c.con&&c.con.k==='weapon'&&c.face!==undefined&&c.lunge!==undefined&&!LH[n]){const L=F.toL({x:x.x,y:x.y,h:c.face,k:x.k},c.con.C),r=c.con.r/x.k,hx=L[0]-c.con.d[0]*r,hy=L[1]-c.con.d[1]*r,hz=L[2]-c.con.d[2]*r,lat=(hx-.22)**2+(hz-1.36)**2;
      if(lat<.30){const f=(hy-.08-Math.sqrt(.30-lat))*x.k;if(f>c.lunge+.02)c.lunge=Math.min(f,1.15+(A[n].far||0))}}
    if(c&&c.lunge!==undefined&&c.face!==undefined&&(x.kx||x.ky)){const f9=(1-Math.exp(-9*t))/9,dr=((x.kx||0)*cos(c.face)+(x.ky||0)*sin(c.face))*f9;c.lunge=clamp(c.lunge-dr,-.55,1.3+(A[n].far||0))}
    Clash.stat.blows++;if(how==='hit'){Clash.stat.hits++;S.hits+=PLUG.hitW?PLUG.hitW(x,y):1;S.hx=1}return{t,how}}
  const km=S=>(S.a.k+S.b.k)/2,reachTo=m=>(1+(kindOf(m)==='spear'?.95:W[m.w].r*.95))*m.k,engage=S=>(reachTo(S.a)+reachTo(S.b))/2;
  function* near(S,dist,v=1.6,tmax=1){S.wantT=dist;S.wv=v;S.spin=0;const t0=S.t;yield()=>Math.abs(gap(S.a,S.b)-dist)<.14||S.t-t0>tmax}
  const oth=(S,m)=>m===S.a?S.b:S.a,note=s=>{if(F.mode==='duel')F.note(s)};
  function* answer(S,y,x,k){for(let i=0;i<k;i++){yield rr(.05,.12);const n=['right','over','back','thrust','neck'].find(z=>okMove(y,x,z)&&R()<.5)||'right';const r=cb(S,y,x,n,{mul:.3});if(!r)return true;yield r.t;if(r.how==='hit'){yield .5;return true}}return false}
  const EX=Clash.EX;
  /* sword and shield: a short cut over the shield, the shield punched into him, the point under the rim */
  EX.b_sword=function*(S){const x=has(S,'w_sword',shieldy);if(!x)return;const y=oth(S,x);yield*near(S,engage(S)-.12*km(S),1.6,1.1);note(`${x.name} comes in behind his shield.`);
    let r=cb(S,x,y,'s_snap',{mul:.25});if(!r)return;yield r.t;if(r.how==='hit'){yield .5;return}yield .04;
    r=cb(S,x,y,okMove(x,y,'bash')?'bash':'s_snap',{mul:.3,how:okMove(x,y,'bash')?(R()<.7?'hit':'dodge'):null});if(r){yield r.t;yield .05}
    r=cb(S,x,y,'s_gut',{mul:.75,quick:1});if(!r)return;yield r.t;if(r.how==='hit'){yield .5;return}yield*answer(S,y,x,1)};
  /* longsword: against armour the half-sword and the murder-stroke; otherwise the long cut, the bind and the wind to the face */
  EX.b_long=function*(S){const x=has(S,'w_long',two);if(!x)return;const y=oth(S,x);
    if(y.st>=1&&R()<(y.st===2?.85:.4)){yield*near(S,engage(S)-.3*km(S),1.4,1.2);note(`${x.name} takes his blade in the left hand.`);
      for(let i=0,n=R()<.5?2:1;i<n;i++){const r=cb(S,x,y,R()<.25&&helmed(y)?'l_visor':'l_half',{mul:.55});if(!r)return;yield r.t;if(r.how==='hit'){yield .5;return}yield rr(.08,.16)}
      if(helmed(y)&&R()<.7){yield .05;const r=cb(S,x,y,'l_mord',{mul:.7,quick:0});if(!r)return;yield r.t;if(r.how==='hit'){yield .6;return}}yield*answer(S,y,x,1);return}
    yield*near(S,engage(S)+.1*km(S),1.6,1.1);let r=cb(S,x,y,'l_zorn',{mul:.2,how:R()<.8?'parry':null,quick:0});if(!r)return;yield r.t;if(r.how==='hit'){yield .5;return}
    if(r.how==='parry'){Ar.ev('bind',{a:x,d:y});note('The blades bind; he winds.');yield .12}
    r=cb(S,x,y,'l_wind',{mul:.7});if(!r)return;yield r.t;if(r.how==='hit'){yield .5;return}yield*answer(S,y,x,R()<.5?1:2)};
  /* falchion: he hacks his way in, chop, chop, draw; the other gives ground */
  EX.b_falch=function*(S){const x=has(S,'w_falch');if(!x)return;const y=oth(S,x);yield*near(S,engage(S)-.1*km(S),1.6,1.1);note(`${x.name} hacks his way in.`);
    const L=R()<.5?['f_chop','right','f_draw']:['f_chop','f_chop','f_draw'];
    for(let i=0;i<L.length;i++){const last=i===L.length-1,r=cb(S,x,y,L[i],{mul:last?.6:.18,quick:i?1:0});if(!r)return;yield r.t;if(r.how==='hit'){yield .5;return}
      F.shove(y,at2(y.y-x.y,y.x-x.x),rr(.35,.5));yield rr(.06,.12)}yield*answer(S,y,x,1)};
  /* greatsword: wheel after wheel at the end of the blade; the other is driven back, then he tries to get inside */
  EX.b_great=function*(S){const x=has(S,'w_great');if(!x)return;const y=oth(S,x);yield*near(S,engage(S)+.25*km(S),1.6,1.1);
    for(let i=0,n=R()<.5?3:2;i<n;i++){const r=cb(S,x,y,i%2?'g_back':'g_arc',{mul:.15,how:R()<.45?'dodge':null,quick:i?1:0});if(!r)return;yield r.t;if(r.how==='hit'){yield .5;return}
      F.shove(y,at2(y.y-x.y,y.x-x.x),rr(.3,.45));yield .04}
    yield .1;S.wantT=1.15*km(S);S.wv=2.4;yield .3;
    if(R()<.5){const r=cb(S,x,y,'g_half',{mul:.6});if(!r)return;yield r.t;if(r.how==='hit'){yield .5;return}}else{const r=cb(S,y,x,['thrust','right','over'].find(z=>okMove(y,x,z))||'right',{mul:.5});if(!r)return;yield r.t;if(r.how==='hit'){yield .5;return}}
    yield*answer(S,y,x,1)};
  const WT={b_sword:['w_sword',1.2,shieldy],b_long:['w_long',1.3,two],b_falch:['w_falch',1.1,null],b_great:['w_great',1.3,null]};
  for(const t in Clash.CFG){const ex=Clash.CFG[t].ex;if(!ex)continue;for(const k in WT)Object.defineProperty(ex,k,{enumerable:true,configurable:true,get(){const d=curD;if(!Ar.on||!d||!d.a||!d.b)return 0;const[w,v,f]=WT[k];for(const m of[d.a,d.b])if(mine(m)&&m.w===w&&(!f||f(m)))return v*(t==='3'?1.4:1);return 0}})}
}
})();
