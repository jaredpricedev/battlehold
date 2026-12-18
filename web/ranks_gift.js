/* ranks_gift: how each of the 8 gifts stands, moves and strikes. Loaded after ranks.js. Plain data plus a little motion.
   A gifted recruit wears rags, but you can tell from his stance that something is different. Once awake he strikes like a legend.
   Ranks.GIFT[g] gets: guard (2-3 per weapon kind), pose (living motion), tell (two lines a watching soldier might say). */
(()=>{
const F=Fight,A=F.A,B=Body,{HX,HY,HZ,LEAN,ROLL,TWIST,HYAW,HPIT,HL,HR,WD,SN}=B,G=Ranks.GIFT;
const sin=Math.sin,cos=Math.cos;
const nrm=(P,i)=>{const l=Math.hypot(P[i],P[i+1],P[i+2])||1;P[i]/=l;P[i+1]/=l;P[i+2]/=l};
/* ---------- guards. Kinds: blade, axe (same as blade), spear, two, dual. hl/sn is the shield arm (or the left blade for dual) ---------- */
const guards={
 /* sight: weapon hangs low, head tilted, he just waits and watches your shoulders */
 sight:{blade:[{hip:[0,0,.95],lean:-.03,roll:.12,hy:.22,hp:-.02,twist:-.05,hr:[.30,.10,.78],wd:[.14,.52,-.84],hl:[-.30,.16,.88],sn:[-.35,.9,-.2]},
   {hip:[.02,0,.94],lean:-.05,roll:-.12,hy:-.2,hp:.03,twist:-.10,hr:[.38,.04,.74],wd:[.22,.20,-.95],hl:[-.34,.10,.86],sn:[-.4,.85,-.3]}],
  spear:[{hip:[0,0,.95],lean:-.03,roll:.12,hy:.2,twist:-.08,hr:[.32,.12,.96],wd:[-.04,.55,-.83],hl:[-.30,.20,.96],sn:[-.35,.9,-.2]},
   {hip:[0,0,.94],lean:-.05,roll:-.10,hy:-.2,twist:-.12,hr:[.34,.08,.90],wd:[.10,.30,-.95],hl:[-.30,.16,.90],sn:[-.4,.85,-.2]}],
  two:[{hip:[0,0,.95],lean:-.03,roll:.12,hy:.2,twist:-.10,hr:[.26,.14,.82],wd:[.20,.40,-.89]},{hip:[0,0,.94],lean:-.05,roll:-.12,hy:-.2,twist:-.12,hr:[.30,.08,.78],wd:[.26,.12,-.96]}],
  dual:[{hip:[0,0,.95],lean:-.03,roll:.12,hy:.2,hr:[.38,.10,.78],wd:[.22,.45,-.86],hl:[-.38,.10,.78],sn:[-.22,.45,-.86]},{hip:[0,0,.94],lean:-.05,roll:-.12,hy:-.2,hr:[.34,.05,.72],wd:[.14,.20,-.97],hl:[-.34,.05,.76],sn:[-.14,.25,-.96]}]},
 /* thunder: coiled low, weapon cocked far back, all his weight behind it */
 thunder:{blade:[{hip:[0,-.06,.74],lean:.22,twist:-.80,hp:.08,hr:[.58,-.40,1.46],wd:[.55,-.82,.20],hl:[-.30,.30,1.10],sn:[-.3,.9,.1]},
   {hip:[0,-.08,.76],lean:.10,twist:-.65,hp:.05,hr:[.44,-.32,1.84],wd:[.14,-.90,.42],hl:[-.30,.34,1.12],sn:[-.3,.9,.1]}],
  spear:[{hip:[0,-.10,.74],lean:.18,twist:-.85,hp:.08,hr:[.44,-.44,1.28],wd:[-.04,1,.08],hl:[-.30,.26,1.20],sn:[-.3,.9,.1]},
   {hip:[0,-.08,.76],lean:.12,twist:-.70,hr:[.46,-.40,1.55],wd:[-.06,1,-.06],hl:[-.30,.28,1.24],sn:[-.3,.9,.1]}],
  two:[{hip:[0,-.06,.74],lean:.18,twist:-.80,hp:.08,hr:[.46,-.34,1.50],wd:[.72,-.66,.18]},{hip:[0,-.08,.76],lean:.08,twist:-.60,hr:[.34,-.30,1.86],wd:[.16,-.92,.38]}],
  dual:[{hip:[0,-.06,.76],lean:.18,twist:-.40,hr:[.62,-.20,1.44],wd:[.72,-.60,.30],hl:[-.62,-.20,1.44],sn:[-.72,-.60,.30]},{hip:[0,-.08,.74],lean:.20,twist:-.70,hr:[.54,-.36,1.50],wd:[.60,-.76,.22],hl:[-.40,-.10,1.20],sn:[-.5,-.5,.7]}]},
 /* rise: chin out, chest thrown open, arms wide, weapon low and out to the side: come on then */
 rise:{blade:[{hip:[0,0,.96],lean:-.12,hp:-.26,twist:.08,hr:[.62,.10,1.14],wd:[.84,.38,-.34],hl:[-.64,.12,1.18],sn:[-.9,.4,0]},
   {hip:[0,0,.95],lean:-.14,hp:-.30,twist:.05,roll:.06,hr:[.66,.06,1.30],wd:[.50,.30,-.80],hl:[-.66,.04,1.30],sn:[-.9,.4,.1]}],
  spear:[{hip:[0,0,.96],lean:-.12,hp:-.26,hr:[.50,.08,1.20],wd:[.46,.60,.66],hl:[-.64,.10,1.22],sn:[-.9,.4,0]},{hip:[0,0,.95],lean:-.14,hp:-.30,hr:[.60,.04,1.0],wd:[.58,.40,-.70],hl:[-.66,.04,1.30],sn:[-.9,.4,.1]}],
  two:[{hip:[0,0,.96],lean:-.12,hp:-.26,twist:.06,hr:[.52,.10,1.04],wd:[.72,.30,-.62]},{hip:[0,0,.95],lean:-.14,hp:-.30,twist:.1,hr:[.56,.06,1.20],wd:[.60,.50,.62]}],
  dual:[{hip:[0,0,.96],lean:-.12,hp:-.26,hr:[.70,.06,1.22],wd:[.88,.30,.36],hl:[-.70,.06,1.22],sn:[-.88,.30,.36]},{hip:[0,0,.95],lean:-.14,hp:-.30,hr:[.68,.06,1.08],wd:[.84,.40,-.36],hl:[-.68,.06,1.08],sn:[-.84,.40,-.36]}]},
 /* wind: high on his toes, side-on, light as a cat; the weapon barely rests in his fingers */
 wind:{blade:[{hip:[0,0,1.0],lean:.04,twist:.70,hr:[.30,.34,1.32],wd:[-.06,.97,.22],hl:[-.42,-.02,.98],sn:[-.92,.38,.02]},
   {hip:[0,0,1.0],lean:.02,twist:.82,roll:.06,hr:[.42,.12,1.48],wd:[.20,.34,.92],hl:[-.40,.22,1.20],sn:[-.8,.6,.1]}],
  spear:[{hip:[0,0,1.0],lean:.04,twist:.64,hr:[.30,.20,1.32],wd:[-.06,1,.30],hl:[-.42,-.02,.98],sn:[-.92,.38,.02]},{hip:[0,0,1.0],lean:.02,twist:.80,hr:[.40,.10,1.50],wd:[.05,.8,.58],hl:[-.40,.20,1.24],sn:[-.8,.6,.1]}],
  two:[{hip:[0,0,1.0],lean:.04,twist:.60,hr:[.22,.30,1.24],wd:[-.10,.64,.76]},{hip:[0,0,1.0],lean:.02,twist:.74,hr:[.30,.16,1.44],wd:[.10,.30,.95]}],
  dual:[{hip:[0,0,1.0],lean:.04,twist:.66,hr:[.40,.30,1.34],wd:[.04,.90,.40],hl:[-.50,.0,1.56],sn:[-.3,.8,.5]},{hip:[0,0,1.0],lean:.02,twist:.80,hr:[.46,.10,1.46],wd:[.30,.34,.90],hl:[-.46,.20,1.30],sn:[-.30,.50,.80]}]},
 /* heart: tallest man on the field, chest open, weapon held high, chin up */
 heart:{blade:[{hip:[0,0,1.0],lean:-.08,hp:-.16,twist:-.05,hr:[.34,.12,1.82],wd:[.08,.30,.95],hl:[-.52,.16,1.66],sn:[-.9,.3,.3]},
   {hip:[0,0,1.0],lean:-.10,hp:-.20,twist:0,hr:[.52,.06,1.84],wd:[.40,.12,.91],hl:[-.52,.24,1.40],sn:[-.9,.4,.2]}],
  spear:[{hip:[0,0,1.0],lean:-.08,hp:-.16,hr:[.30,.10,1.76],wd:[.02,.22,.98],hl:[-.52,.16,1.62],sn:[-.9,.3,.3]},{hip:[0,0,1.0],lean:-.10,hp:-.20,hr:[.34,.14,1.68],wd:[.30,.40,.86],hl:[-.52,.24,1.40],sn:[-.9,.4,.2]}],
  two:[{hip:[0,0,1.0],lean:-.08,hp:-.16,hr:[.24,.14,1.74],wd:[.04,.26,.97]},{hip:[0,0,1.0],lean:-.10,hp:-.20,hr:[.34,.10,1.78],wd:[.34,.10,.94]}],
  dual:[{hip:[0,0,1.0],lean:-.08,hp:-.16,hr:[.50,.08,1.82],wd:[.30,.20,.93],hl:[-.50,.08,1.82],sn:[-.30,.20,.93]},{hip:[0,0,1.0],lean:-.10,hp:-.20,hr:[.46,.12,1.76],wd:[.16,.30,.94],hl:[-.60,.10,1.40],sn:[-.70,.4,.58]}]},
 /* still: upright, weapon straight up in front of his face. nothing moves */
 still:{blade:[{hip:[0,0,.945],lean:0,twist:0,hp:.02,hr:[.10,.34,1.40],wd:[0,.04,1],hl:[-.12,.30,1.22],sn:[-.1,.6,.8]},
   {hip:[0,0,.945],lean:0,twist:0,hp:.03,hr:[.08,.34,1.24],wd:[0,.06,1],hl:[-.12,.26,1.16],sn:[-.1,.6,.8]}],
  spear:[{hip:[0,0,.945],lean:0,twist:0,hr:[.12,.34,1.20],wd:[0,.02,1],hl:[-.10,.34,1.28],sn:[-.1,.6,.8]}],
  two:[{hip:[0,0,.945],lean:0,twist:0,hp:.02,hr:[.08,.34,1.30],wd:[0,.04,1]},{hip:[0,0,.945],lean:0,twist:-.04,hr:[.06,.32,1.18],wd:[.02,.05,1]}],
  dual:[{hip:[0,0,.945],lean:0,twist:0,hr:[.16,.30,1.34],wd:[.06,.06,1],hl:[-.16,.30,1.34],sn:[-.06,.06,1]},{hip:[0,0,.945],lean:0,twist:0,hr:[.12,.34,1.22],wd:[.02,.06,1],hl:[-.12,.34,1.22],sn:[-.02,.06,1]}]},
 /* hands: loose, almost careless; the weapon turns in the fingers all the time (see pose) */
 hands:{blade:[{hip:[0,0,.93],lean:.03,twist:-.18,roll:.05,hr:[.40,.26,1.12],wd:[.10,.62,.78],hl:[-.46,.20,1.06],sn:[-.5,.8,.1]},
   {hip:[0,0,.92],lean:.04,twist:-.30,roll:-.05,hr:[.34,.30,1.22],wd:[.30,.50,.80],hl:[-.50,.24,1.18],sn:[-.5,.8,.1]}],
  spear:[{hip:[0,0,.93],lean:.03,twist:-.20,hr:[.34,.22,1.14],wd:[.10,.9,.42],hl:[-.46,.20,1.08],sn:[-.5,.8,.1]},{hip:[0,0,.92],lean:.04,twist:-.30,hr:[.38,.20,1.24],wd:[.20,.8,.55],hl:[-.50,.24,1.18],sn:[-.5,.8,.1]}],
  two:[{hip:[0,0,.93],lean:.03,twist:-.16,hr:[.30,.26,1.10],wd:[.10,.66,.74]},{hip:[0,0,.92],lean:.04,twist:-.28,hr:[.34,.24,1.24],wd:[.30,.50,.80]}],
  dual:[{hip:[0,0,.93],lean:.03,twist:-.10,hr:[.44,.26,1.14],wd:[.16,.62,.76],hl:[-.44,.26,1.10],sn:[-.20,.66,.72]},{hip:[0,0,.92],lean:.04,twist:-.20,hr:[.40,.30,1.22],wd:[.30,.50,.80],hl:[-.48,.18,1.02],sn:[-.30,.60,.74]}]},
 /* gap: one long straight line from his hand to your visor, arm out, eyes down the blade */
 gap:{blade:[{hip:[0,0,.90],lean:.06,twist:-.14,hp:.08,hr:[.20,.42,1.50],wd:[-.03,1,.10],hl:[-.32,.12,1.04],sn:[-.5,.8,0]},
   {hip:[0,0,.90],lean:.08,twist:-.20,hp:.10,hr:[.26,.34,1.66],wd:[-.05,1,-.06],hl:[-.32,.14,1.06],sn:[-.5,.8,0]}],
  spear:[{hip:[0,0,.90],lean:.06,twist:-.16,hp:.08,hr:[.24,.38,1.54],wd:[-.04,1,.05],hl:[-.30,.30,1.40],sn:[-.5,.8,0]},{hip:[0,0,.90],lean:.08,twist:-.22,hr:[.28,.32,1.62],wd:[-.05,1,-.04],hl:[-.30,.34,1.44],sn:[-.5,.8,0]}],
  two:[{hip:[0,0,.90],lean:.06,twist:-.14,hp:.08,hr:[.18,.40,1.48],wd:[-.04,1,.08]},{hip:[0,0,.90],lean:.08,twist:-.20,hp:.10,hr:[.22,.34,1.62],wd:[-.05,1,-.05]}],
  dual:[{hip:[0,0,.90],lean:.06,twist:-.14,hp:.08,hr:[.20,.42,1.52],wd:[-.03,1,.06],hl:[-.40,.20,1.10],sn:[-.22,.90,.02]},{hip:[0,0,.90],lean:.08,twist:-.20,hr:[.26,.36,1.64],wd:[-.05,1,-.05],hl:[-.36,.30,1.30],sn:[-.20,.96,.0]}]}};
for(const g in guards){const o=guards[g];o.axe=o.blade;G[g].guard=o}
/* ---------- living motion. w is 0..1 (0 while a blow is playing). All small, so from above it reads as a rhythm ---------- */
const slow=(T,m,f,k=0)=>sin(T*f+m.ph+k);
G.sight.pose=(m,P,T,w)=>{/* head drifts to the side, slow, and stops dead as if he heard a twig */
 const u=slow(T,m,.9)*sin(T*.37+m.ph*2);P[HYAW]+=.42*w*u;P[ROLL]+=.05*w*slow(T,m,.7,1);P[HPIT]+=.04*w*sin(T*.6+m.ph);P[HX]+=.012*w*slow(T,m,.5)};
G.thunder.pose=(m,P,T,w)=>{/* slow heavy breath, weight sinking, the cocked arm trembling with held strength */
 const b=slow(T,m,2.3);P[HZ]+=.016*w*b;P[LEAN]+=.025*w*b;P[HR+2]+=.012*w*sin(T*31+m.ph);P[HR+1]+=.008*w*sin(T*27+m.ph*2);P[TWIST]+=.03*w*slow(T,m,1.1)};
G.rise.pose=(m,P,T,w)=>{/* chest heaves, the chin lifts and drops: a nod that says come on */
 const k=Math.max(0,sin(T*1.9+m.ph)),n=k*k;P[HPIT]-=.16*w*n;P[LEAN]-=.07*w*n;P[HR+1]+=.05*w*n;P[HL+1]+=.05*w*n;P[HL+2]+=.05*w*sin(T*3.4+m.ph);P[HZ]+=.012*w*slow(T,m,3.8)};
G.wind.pose=(m,P,T,w)=>{/* bounce on his toes, quick, with a loose sway side to side */
 const a=T*8.2+m.ph;P[HZ]+=.034*w*Math.abs(sin(a))-.012*w;P[HX]+=.05*w*sin(T*2.6+m.ph);P[ROLL]+=.07*w*sin(T*2.6+m.ph+1);P[TWIST]+=.06*w*sin(T*3.3+m.ph);P[HL+2]+=.06*w*sin(a+1.2)};
G.heart.pose=(m,P,T,w)=>{/* big slow breaths, the raised weapon lifts a little with each, the head turns across the line like a man counting his own */
 const b=slow(T,m,1.5);P[HZ]+=.014*w*b;P[LEAN]-=.03*w*b;P[HR+2]+=.05*w*b;P[HL+2]+=.04*w*b;P[HYAW]+=.40*w*sin(T*.55+m.ph)};
G.still.pose=(m,P,T,w)=>{/* total stillness: take out even the breathing the engine adds */
 const Q=m.Q;for(const j of[HX,HY,HZ,LEAN,ROLL,TWIST,HYAW,HPIT,HL,HL+1,HL+2,HR,HR+1,HR+2,WD,WD+1,WD+2])P[j]+=(Q[j]-P[j])*w};
G.hands.pose=(m,P,T,w)=>{/* the weapon turns in the hand: its tip goes round in a small cone; shoulders roll slowly, the fingers tap */
 const a=T*5.2+m.ph*3,r=.5*w;P[WD]+=r*cos(a);P[WD+2]+=r*sin(a);P[WD+1]+=.1*w*sin(a*2);nrm(P,WD);P[HR+2]+=.03*w*sin(a);P[HR]+=.02*w*cos(a);P[ROLL]+=.07*w*slow(T,m,1.3);P[TWIST]+=.09*w*slow(T,m,1.3,1.6);P[HL+2]+=.03*w*sin(a*1.7)};
G.gap.pose=(m,P,T,w)=>{/* nothing but the blade tip: it searches in a tiny figure, hunting the open place */
 const a=T*3.1+m.ph;P[WD]+=.05*w*sin(a);P[WD+2]+=.04*w*sin(a*1.3+1);nrm(P,WD);P[HYAW]+=.03*w*sin(T*.8+m.ph);P[HZ]+=.004*w*slow(T,m,2)};
/* ---------- what a soldier says the first time he sees it ---------- */
G.sight.tell=['He watches my shoulders. Not my hands.','Odd lad. Head cocked, like he is listening.'];
G.thunder.tell=['Look at how far back he holds that.','He stands like a drawn bow. Keep clear.'];
G.rise.tell=['He opens his chest to a man with a sword.','That one is daring you. Who taught him that?'];
G.wind.tell=['Never flat on his heels, that one.','He stands like a dancer. Light as a cat.'];
G.heart.tell=['He holds it high and stands tall. Strange.','The lads near him stand straighter. Have you seen?'];
G.still.tell=['He has not moved. Not once. Is he breathing?','Stands like a post. Hand does not even shake.'];
G.hands.tell=['That blade never stays still in his hand.','Turns it like a toy. Gives me the shivers.'];
G.gap.tell=['He points it right at your face. Never wavers.','Look down his blade. It goes right to the eye.'];
/* ---------- signature blows ---------- */
const ONE=['blade','axe','dual'],add=(g,n,o)=>{const k='g_'+g+'_'+n;A[k]={n:k,gift:g,w:1,...o}};
/* sight: he is already out of the way, and the answer is short */
add('sight','slip',{k:ONE,say:'steps out of the way and cuts the open side',wind:{hip:[.10,-.04,.92],roll:.20,lean:.04,twist:.46,hy:.3,hr:[-.12,.24,1.18],wd:[-.62,.40,.62]},hit:{lean:.18,twist:-.10,hip:[-.04,.10,.86]},end:{hr:[.62,.22,1.18],wd:[.92,.30,.10],lean:.14,twist:-.70,hip:[0,.08,.88]},cd:[-.18,.98,.05],ed:[1,0,0],h:'body',s:-1,side:.85,far:.15,edge:.06,fast:.7,dmg:1.2});
add('sight','eye',{k:['blade','dual','spear','two'],say:'slips the point to the eye, hardly moving',wind:{hr:[.30,.12,.94],wd:[-.04,.96,-.22],lean:.02,twist:-.28,hip:[0,-.04,.93]},hit:{lean:.30,twist:.40,hip:[0,.18,.84]},end:{hr:[.12,.56,1.52],wd:[-.03,1,.06],lean:.30,twist:.40,hip:[0,.18,.84]},cd:[-.03,1,.06],ed:[0,0,0],h:'head',s:0,tip:1,far:.35,edge:.06,fast:.7,dmg:1.3});
add('sight','hook',{k:['axe'],say:'ducks the swing and hooks the neck',wind:{hr:[.50,-.12,1.30],wd:[.60,-.56,.40],lean:.10,twist:-.60,hip:[0,-.04,.86],roll:.12},hit:{lean:.20,twist:.20,hip:[0,.10,.82]},end:{hr:[-.34,.34,1.44],wd:[-.92,.30,.10],lean:.20,twist:.80,hip:[0,.08,.84]},cd:[.16,.97,.14],ed:[-1,0,0],h:'head',s:1,edge:.06,fast:.7,dmg:1.2});
/* thunder: everything he has coiled goes at once */
add('thunder','down',{k:ONE,say:'brings it down with all he has',wind:{hr:[.40,-.30,1.95],wd:[.10,-.85,.52],lean:-.26,twist:-.55,hip:[0,-.10,.76]},hit:{lean:.50,twist:.30,hip:[0,.16,.74]},end:{hr:[-.04,.50,.80],wd:[-.30,.80,-.56],lean:.60,twist:.34,hip:[0,.16,.70]},cd:[0,.93,.34],ed:[0,.2,-1],h:'head',s:0,heavy:1,dmg:1.7,push:1.6,stag:.7,tw:.9});
add('thunder','sweep',{k:ONE,say:'swings from far back and sweeps',wind:{hr:[.66,-.40,1.35],wd:[.85,-.50,.10],lean:.10,twist:-1.0,hip:[0,-.08,.76]},hit:{lean:.22,twist:.15,hip:[0,.08,.80]},end:{hr:[-.40,.30,1.20],wd:[-.95,.22,.12],lean:.20,twist:1.15,hip:[0,.06,.80]},cd:[.20,.97,.04],ed:[-1,0,0],h:'body',s:1,wide:1,heavy:1,dmg:1.6,push:1.8,stag:.6,tw:.9});
add('thunder','cleave',{k:['two'],say:'brings it down so hard the dust jumps',wind:{hr:[.20,-.20,1.92],wd:[.08,-.92,.38],lean:-.26,twist:-.30,hip:[0,-.10,.78]},hit:{lean:.46,twist:.14,hip:[0,.16,.76]},end:{hr:[.06,.52,.72],wd:[-.08,.84,-.54],lean:.58,twist:.24,hip:[0,.16,.70]},cd:[0,.93,.34],ed:[0,.2,-1],h:'head',s:0,heavy:1,dmg:1.75,push:1.6,stag:.7,tw:.9});
add('thunder','mow',{k:['two'],say:'mows the line with one big swing',wind:{hr:[.50,-.30,1.30],wd:[.86,-.52,.18],lean:.08,twist:-1.05,hip:[0,-.08,.76]},hit:{lean:.18,twist:.10,hip:[0,.08,.80]},end:{hr:[-.40,.26,1.22],wd:[-.95,.14,.22],lean:.16,twist:1.1,hip:[0,.06,.82]},cd:[.20,.97,.04],ed:[-1,0,0],h:'body',s:1,wide:1,heavy:1,dmg:1.7,push:1.9,stag:.6,tw:.9});
add('thunder','drive',{k:['spear','blade'],say:'drives the point in with his whole weight',wind:{hr:[.44,-.46,1.28],wd:[-.05,1,.10],lean:.14,twist:-.95,hip:[0,-.16,.76]},hit:{lean:.50,twist:.60,hip:[0,.30,.70]},end:{hr:[.12,.58,1.24],wd:[-.04,1,.02],lean:.52,twist:.60,hip:[0,.30,.68]},cd:[-.04,1,.02],ed:[0,0,0],h:'body',s:0,tip:1,far:.45,heavy:1,dmg:1.8,push:2,stag:.6,tw:.9});
/* rise: arms open, chin out, and he comes in whatever you do */
add('rise','open',{k:ONE,say:'throws his arms wide, then cuts across',wind:{hr:[.72,.05,1.15],wd:[.90,.20,.20],hl:[-.72,.05,1.15],lean:-.18,hp:-.25,twist:.10,hip:[0,-.04,.97]},hit:{lean:.14,twist:.30,hip:[0,.12,.88]},end:{hr:[-.30,.44,1.30],wd:[-.90,.40,.10],lean:.20,twist:.90,hip:[0,.10,.88]},cd:[.14,.98,.04],ed:[-1,0,0],h:'head',s:1,dmg:1.3,stag:.3});
add('rise','open2',{k:['two'],say:'opens his chest, then swings through',wind:{hr:[.62,-.04,1.20],wd:[.90,-.12,.40],lean:-.18,hp:-.25,twist:.10,hip:[0,-.04,.97]},hit:{lean:.16,twist:.30,hip:[0,.12,.88]},end:{hr:[-.34,.34,1.22],wd:[-.95,.26,.12],lean:.20,twist:.95,hip:[0,.10,.88]},cd:[.20,.97,.04],ed:[-1,0,0],h:'body',s:1,heavy:1,dmg:1.4,stag:.3});
add('rise','run',{k:['spear'],say:'walks onto the point and stabs back',wind:{hr:[.50,.06,1.14],wd:[.24,.80,.54],hl:[-.64,.10,1.24],lean:-.16,hp:-.25,hip:[0,-.04,.97]},hit:{lean:.34,twist:.40,hip:[0,.20,.84]},end:{hr:[.14,.54,1.30],wd:[-.03,1,.02],lean:.34,twist:.40,hip:[0,.20,.84]},cd:[-.03,1,.02],ed:[0,0,0],h:'body',s:0,tip:1,far:.30,dmg:1.35});
add('rise','shoulder',{say:'lowers his shoulder and drives through',wind:{lean:-.10,twist:-.30,hp:-.20,hip:[0,-.10,.84],hl:[-.50,.10,1.20],hr:[.50,.00,1.20]},hit:{lean:.70,twist:.30,hip:[0,.26,.72],hl:[-.30,.40,1.20],hr:[.34,.36,1.10]},end:{lean:.54,twist:.20,hip:[0,.20,.66]},h:'body',s:0,body:.50,dmg:.6,trip:.6,push:2,far:.6,stag:.6});
/* wind: he is round the side before the guard moves */
add('wind','dart',{k:['blade','dual','spear'],say:'darts in and out before the guard moves',wind:{hr:[.34,.20,1.40],wd:[-.04,.98,.18],lean:-.14,twist:.40,hip:[0,-.12,1.0],air:.05},hit:{lean:.46,twist:.55,hip:[0,.30,.72]},end:{hr:[.12,.56,1.30],wd:[-.03,1,.04],lean:.46,twist:.55,hip:[0,.30,.72]},cd:[-.03,1,.04],ed:[0,0,0],h:'body',s:0,tip:1,far:.65,fast:.55,tw:.7,dmg:1.15});
add('wind','round',{k:ONE,say:'spins past and cuts from behind the shoulder',wind:{hr:[.50,-.10,1.40],wd:[.80,-.40,.30],lean:.02,twist:-.90,hip:[0,0,.99],air:.05},hit:{lean:.14,twist:.20,hip:[0,.10,.92]},end:{hr:[-.40,.30,1.16],wd:[-.92,.30,.05],lean:.12,twist:.90,hip:[0,.08,.92]},cd:[.16,.98,.06],ed:[-1,0,0],h:'body',s:1,turn:1,side:.5,far:.30,fast:.6,dmg:1.15});
add('wind','twirl',{k:['two','spear'],say:'skips round the circle, the long weapon hissing',wind:{hr:[.40,-.06,1.30],wd:[.86,-.36,.20],lean:.04,twist:-.95,hip:[0,0,.98],air:.04},hit:{lean:.18,twist:.20,hip:[0,.08,.90]},end:{hr:[-.40,.24,1.20],wd:[-.95,.16,.20],lean:.12,twist:1.0,hip:[0,.06,.90]},cd:[.18,.97,.02],ed:[-1,0,0],h:'body',s:1,turn:1,wide:1,far:.30,fast:.6,dmg:1.15});
/* heart: tall overhead blow in front of everyone, cutting through the men beside his enemy too */
add('heart','down',{k:ONE,say:'brings it down from the full height of him',wind:{hr:[.30,-.04,1.96],wd:[.05,-.60,.80],hl:[-.50,.10,1.76],lean:-.22,twist:-.30,hip:[0,-.04,1.0]},hit:{lean:.36,twist:.20,hip:[0,.12,.86]},end:{hr:[0,.48,.90],wd:[-.45,.70,-.55],lean:.38,twist:.34,hip:[0,.12,.82]},cd:[-.06,.95,.22],ed:[0,.2,-1],h:'head',s:0,wide:1,dmg:1.4,stag:.4});
add('heart','across',{k:ONE,say:'cuts across with his chest open',wind:{hr:[-.30,.22,1.62],wd:[-.80,-.20,.58],hl:[-.60,.10,1.60],lean:-.14,twist:.70,hip:[0,-.02,.98]},hit:{lean:.12,twist:-.05,hip:[0,.10,.92]},end:{hr:[.66,.20,1.34],wd:[.92,.30,.14],lean:.10,twist:-.68,hip:[0,.08,.92]},cd:[-.18,.98,.06],ed:[1,0,0],h:'body',s:-1,wide:1,dmg:1.3,stag:.3});
add('heart','cleave',{k:['two'],say:'lifts it high and brings it down on the man in front',wind:{hr:[.16,-.06,1.94],wd:[.05,-.90,.42],lean:-.24,twist:-.20,hip:[0,-.04,1.0]},hit:{lean:.40,twist:.14,hip:[0,.14,.84]},end:{hr:[.06,.50,.76],wd:[-.08,.84,-.54],lean:.50,twist:.24,hip:[0,.14,.76]},cd:[0,.93,.34],ed:[0,.2,-1],h:'head',s:0,heavy:1,wide:1,dmg:1.5,stag:.4});
add('heart','plant',{k:['spear'],say:'lifts the spear high and plants it in his chest',wind:{hr:[.30,-.12,1.86],wd:[-.02,.50,.86],hl:[-.50,.10,1.76],lean:-.18,hip:[0,-.04,1.0]},hit:{lean:.28,twist:.30,hip:[0,.16,.88]},end:{hr:[.14,.52,1.50],wd:[-.04,.99,-.12],lean:.28,twist:.30,hip:[0,.16,.88]},cd:[-.04,.99,-.12],ed:[0,0,0],h:'head',s:0,tip:1,wide:1,dmg:1.35});
/* still: nothing wasted. He is upright and the blow is simply there */
add('still','drop',{k:ONE,say:'lets the blade fall straight down, no wind-up',wind:{hr:[.10,.26,1.54],wd:[0,-.20,.98],lean:0,twist:-.08,hip:[0,-.02,.945]},hit:{lean:.14,twist:.10,hip:[0,.10,.90]},end:{hr:[.06,.48,1.00],wd:[-.04,.75,-.65],lean:.16,twist:.16,hip:[0,.10,.88]},cd:[-.03,.96,.25],ed:[0,.2,-1],h:'head',s:0,tw:.6,fast:.75,dmg:1.3});
add('still','point',{k:['blade','dual','spear','two'],say:'tips the point down into him as if it were nothing',wind:{hr:[.12,.30,1.52],wd:[0,.30,.95],lean:0,twist:-.06,hip:[0,-.02,.945]},hit:{lean:.18,twist:.16,hip:[0,.12,.90]},end:{hr:[.12,.56,1.42],wd:[-.02,1,.02],lean:.18,twist:.16,hip:[0,.12,.90]},cd:[-.02,1,.02],ed:[0,0,0],h:'head',s:0,tip:1,tw:.6,fast:.75,far:.2,dmg:1.3});
add('still','fall',{k:['two'],say:'lets it fall, and the weight does the rest',wind:{hr:[.08,.30,1.56],wd:[0,-.10,1],lean:0,twist:-.04,hip:[0,-.02,.945]},hit:{lean:.18,twist:.08,hip:[0,.12,.88]},end:{hr:[.06,.52,.80],wd:[-.04,.86,-.50],lean:.22,twist:.10,hip:[0,.12,.84]},cd:[0,.93,.34],ed:[0,.2,-1],h:'head',s:0,heavy:1,tw:.6,fast:.8,dmg:1.4});
/* hands: the weapon turns in his fingers and the cut comes from where you did not look */
add('hands','turn',{k:ONE,say:'turns the blade in his fingers and cuts up',wind:{hr:[.40,.20,1.28],wd:[.70,.20,-.65],roll:.10,lean:.02,twist:-.40,hip:[0,-.02,.93]},hit:{lean:.18,twist:.30,hip:[0,.10,.88]},end:{hr:[-.30,.46,1.42],wd:[-.62,.55,.55],lean:.14,twist:.70,hip:[0,.10,.88]},cd:[.14,.94,.20],ed:[-.6,0,-.8],h:'head',s:.5,fast:.7,dmg:1.2});
add('hands','flip',{k:['blade','dual','spear'],say:'flips his grip and stabs from the wrong side',wind:{hr:[-.30,.30,1.30],wd:[-.80,.40,.40],lean:.04,twist:.60,hip:[0,-.02,.92]},hit:{lean:.28,twist:-.30,hip:[0,.16,.84]},end:{hr:[.08,.54,1.30],wd:[.20,.97,.08],lean:.28,twist:-.30,hip:[0,.16,.84]},cd:[.20,.97,.08],ed:[0,0,0],h:'body',s:-.4,tip:1,far:.30,fast:.7,dmg:1.25});
add('hands','mill',{k:['two','spear'],say:'spins the long weapon round his hand and strikes',wind:{hr:[.30,.20,1.30],wd:[.86,.30,-.40],lean:.02,twist:-.50,hip:[0,-.02,.92],roll:.1},hit:{lean:.18,twist:.30,hip:[0,.10,.88]},end:{hr:[-.30,.40,1.30],wd:[-.70,.60,.40],lean:.14,twist:.80,hip:[0,.10,.88]},cd:[.16,.96,.12],ed:[-.7,0,-.7],h:'head',s:.5,turn:1,fast:.7,dmg:1.2});
/* gap: one straight line, to the one place the armor does not cover */
add('gap','visor',{k:['blade','dual','spear','two'],say:'sends the point straight down the line to the visor',wind:{hr:[.20,.30,1.44],wd:[-.05,1,.08],lean:-.04,twist:-.20,hip:[0,-.10,.90]},hit:{lean:.34,twist:.30,hip:[0,.20,.84]},end:{hr:[.14,.58,1.52],wd:[-.03,1,.05],lean:.34,twist:.30,hip:[0,.20,.84]},cd:[-.03,1,.05],ed:[0,0,0],h:'head',s:0,tip:1,far:.45,fast:.7,tw:.8,dmg:1.5});
add('gap','pit',{k:['blade','dual','spear','two'],say:'steps in and puts the point under his arm',wind:{hr:[.44,.10,1.62],wd:[.05,.95,-.30],lean:-.04,twist:-.30,hip:[0,-.08,.88]},hit:{lean:.36,twist:.40,hip:[0,.20,.80]},end:{hr:[.20,.56,1.34],wd:[-.04,.97,-.18],lean:.36,twist:.40,hip:[0,.20,.80]},cd:[-.04,.97,-.18],ed:[0,0,0],h:'body',s:.6,tip:1,far:.40,fast:.7,tw:.8,dmg:1.5});
add('gap','knot',{k:['axe'],say:'puts the axe through the one gap in the plates',wind:{hr:[.56,-.16,1.62],wd:[.60,-.66,.34],lean:-.04,twist:-.70,hip:[0,-.06,.90]},hit:{lean:.14,twist:.14,hip:[0,.10,.90]},end:{hr:[-.40,.28,1.44],wd:[-.92,.30,.10],lean:.14,twist:.82,hip:[0,.08,.90]},cd:[.16,.97,.14],ed:[-1,0,0],h:'head',s:1,fast:.7,tw:.8,dmg:1.5});
})();
