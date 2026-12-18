/* ranks_green: recruits (st 0, no gift) look untrained and frightened. Guards, 8 clumsy blows, stumbles, wavers, nervous body motion.
   Not done: nervous idles for marching men. think() in fight.js plays one(AMB) with its own play() for every man who is not fighting, so no rank test is possible without an engine change. */
(()=>{
const F=Fight,R=Ranks,A=F.A,B=Body,{HX,HZ,ROLL,HYAW,HL,HR,WD}=B,ONE=['blade','axe','dual'];
/* ---- guards ---- */
const G=R.GUARD;
G.green.blade=[
 {hip:[0,-.08,.84],lean:.22,hp:.20,twist:-.10,hr:[.32,.44,1.14],wd:[0,.97,.16],hl:[-.34,.28,1.30],sn:[-.2,.95,.1]},                     /* hunched, blade out like a broom */
 {hip:[0,-.04,.88],lean:.06,hp:.12,roll:.06,twist:-.06,hr:[.30,.10,1.14],wd:[.28,.25,.92],hl:[-.12,.40,1.64],sn:[-.05,.98,.15]},        /* shield up over his face, blade at chest */
 {hip:[.07,-.14,.85],lean:.30,hp:.25,roll:-.12,twist:-.30,hr:[.58,.16,1.16],wd:[.35,.50,.75],hl:[-.52,.14,1.12],sn:[-.4,.9,.1]}];      /* backside out, elbows wide, weight on the wrong leg */
G.green.axe=[
 {hip:[0,-.06,.85],lean:.20,hp:.18,hr:[.30,.12,1.18],wd:[.30,.10,.94],hl:[-.30,.30,1.26],sn:[-.2,.95,.1]},
 {hip:[.05,-.14,.84],lean:.32,hp:.2,roll:-.10,twist:-.2,hr:[.34,.40,1.02],wd:[0,.90,-.40],hl:[-.46,.20,1.16],sn:[-.3,.9,.1]},
 {hip:[0,-.04,.88],lean:.08,hp:.14,roll:.07,hr:[.56,.08,1.26],wd:[.40,.20,.90],hl:[-.14,.40,1.62],sn:[-.05,.98,.15]}];
G.green.spear=[
 {hip:[0,-.08,.84],lean:.20,hp:.18,twist:-.1,hr:[.30,.50,1.20],wd:[-.04,1,.04],hl:[-.30,.30,1.2],sn:[-.3,.9,.1]},
 {hip:[0,-.04,.88],lean:.08,hp:.12,roll:.05,hr:[.36,.10,1.24],wd:[-.20,.30,.93],hl:[-.12,.40,1.62],sn:[-.05,.98,.15]},
 {hip:[.07,-.14,.84],lean:.30,hp:.22,roll:-.12,twist:-.25,hr:[.42,.20,.90],wd:[-.05,.95,-.30],hl:[-.5,.16,1.12],sn:[-.4,.9,.1]}];
G.green.two=[
 {hip:[0,-.08,.85],lean:.20,hp:.18,twist:-.10,hr:[.20,.40,1.20],wd:[-.10,.90,.35]},
 {hip:[0,-.04,.88],lean:.08,hp:.14,roll:.05,hr:[.28,.12,1.22],wd:[.30,.15,.94]},
 {hip:[.07,-.15,.84],lean:.32,hp:.24,roll:-.12,twist:-.25,hr:[.36,.20,.86],wd:[.30,.80,-.50]}];
G.green.dual=[
 {hip:[0,-.08,.84],lean:.20,hp:.18,hr:[.40,.40,1.16],wd:[.10,.95,.20],hl:[-.40,.40,1.16],sn:[-.10,.95,.20]},
 {hip:[0,-.04,.88],lean:.08,hp:.14,hr:[.14,.14,1.20],wd:[-.40,.30,.85],hl:[-.14,.14,1.20],sn:[.40,.30,.85]},
 {hip:[.07,-.14,.85],lean:.30,hp:.25,roll:-.12,twist:-.2,hr:[.58,.12,1.00],wd:[.50,.40,.70],hl:[-.58,.14,1.22],sn:[-.50,.50,.60]}];
G.cower.blade=[
 {hip:[0,-.18,.79],lean:-.14,hp:.12,twist:-.30,hr:[.28,.02,1.10],wd:[.10,.10,.99],hl:[-.20,.62,1.30],sn:[0,1,.1]},
 {hip:[.04,-.12,.72],lean:-.04,hp:.20,hy:.7,twist:.20,roll:.08,hr:[.20,-.04,1.04],wd:[.10,.05,1],hl:[-.14,.34,1.58],sn:[0,.8,.5]}];
G.cower.axe=G.cower.blade;
G.cower.spear=[
 {hip:[0,-.18,.79],lean:-.14,hp:.12,twist:-.30,hr:[.26,.04,1.14],wd:[-.10,.50,.86],hl:[-.20,.62,1.30],sn:[0,1,.1]},
 {hip:[.04,-.12,.72],lean:-.04,hp:.2,hy:.7,twist:.2,hr:[.20,-.02,1.06],wd:[-.1,.30,.95],hl:[-.14,.34,1.58],sn:[0,.8,.5]}];
G.cower.two=[
 {hip:[0,-.18,.78],lean:-.12,hp:.12,twist:-.30,hr:[.20,.06,1.16],wd:[0,.20,.98]},
 {hip:[.04,-.12,.72],lean:-.02,hp:.2,hy:.7,twist:.2,hr:[.18,.0,1.08],wd:[.10,.10,.99]}];
G.cower.dual=[
 {hip:[0,-.18,.79],lean:-.14,hp:.12,twist:-.3,hr:[.26,.0,1.10],wd:[.10,.20,.97],hl:[-.22,.56,1.26],sn:[-.1,.95,.2]},
 {hip:[.04,-.12,.72],lean:-.04,hp:.2,hy:.7,twist:.2,hr:[.18,-.04,1.04],wd:[.1,.1,.99],hl:[-.16,.10,1.04],sn:[.1,.2,.97]}];
/* ---- blows ---- */
const add=(n,o)=>{A[n]={n,rank:0,...o}};
add('g_chop',{k:[...ONE,'two'],say:'swings the weapon high over his head, and nearly falls over with it',wind:{hr:[.30,-.30,2.0],wd:[.10,-.95,.30],hl:[-.50,0,1.5],lean:-.50,twist:-.35,hip:[0,-.14,1.0]},hit:{lean:.26,twist:.30,hip:[0,.04,.82]},end:{hr:[-.04,.50,.66],wd:[-.30,.80,-.65],lean:.58,twist:.40,hip:[0,.06,.68]},cd:[-.08,.95,.22],ed:[0,.2,-1],h:'head',s:0,w:2,dmg:1.3,tw:1.1});
add('g_wild',{k:[...ONE,'two','spear'],say:'swings wildly with his head turned away',wind:{hr:[.70,-.20,1.40],wd:[.85,-.45,.25],lean:.05,twist:-1.05,hip:[.04,-.04,.90],hy:-.8},hit:{lean:.14,twist:.20,hip:[0,.08,.86],hy:-.9},end:{hr:[-.36,.34,1.16],wd:[-.92,.34,.05],lean:.18,twist:.95,hip:[0,.08,.86],hy:-.9},cd:[.16,.98,.06],ed:[-1,0,0],h:'body',s:1,w:2.5,dmg:.9});
add('g_poke',{k:['blade','spear','two','dual'],say:'pokes from too far away, with his backside stuck out',wind:{hr:[.30,-.10,1.10],wd:[-.04,1,.10],lean:.30,twist:-.30,hip:[0,-.16,.84]},hit:{lean:.46,twist:.20,hip:[0,-.04,.80]},end:{hr:[.20,.56,1.12],wd:[-.04,1,.02],lean:.50,twist:.25,hip:[0,-.02,.80]},cd:[-.05,1,.01],ed:[0,0,0],h:'body',s:0,w:2.5,tip:1,dmg:.8,far:.25});
add('g_two',{k:['blade','axe'],say:'grabs his weapon with both hands and chops',wind:{hr:[.12,-.14,1.80],wd:[0,-.85,.50],hl:[.04,-.10,1.74],sn:[0,-.5,.8],lean:-.20,twist:-.20,hip:[0,-.05,.95]},hit:{lean:.38,twist:.10,hip:[0,.12,.84],hl:[0,.34,.96],sn:[0,.9,-.3]},end:{hr:[.06,.46,.92],wd:[-.30,.80,-.50],hl:[0,.40,.90],sn:[0,.9,-.3],lean:.50,twist:.15,hip:[0,.14,.78]},cd:[-.06,.95,.22],ed:[0,.2,-1],h:'head',s:0,w:1.5,dmg:1.0});
add('g_run',{k:['blade','axe','dual','two','spear'],say:'runs in waving his weapon about',wind:{hr:[.62,-.30,1.50],wd:[.60,-.60,.50],hl:[-.70,-.10,1.20],lean:.22,twist:-.60,hip:[0,-.12,.80],air:.05},hit:{lean:.20,twist:.30,hip:[0,.06,.82],hl:[-.64,.10,1.10]},end:{hr:[-.20,.46,1.00],wd:[-.80,.50,-.20],hl:[-.64,.10,1.10],lean:.34,twist:.60,hip:[0,.08,.78]},cd:[.10,.97,.08],ed:[-1,0,0],h:'body',s:1,w:1.5,dmg:.9,far:.6,tw:.8});
add('g_flat',{k:['blade','axe','dual','two'],say:'swings, but the flat of the weapon is what hits',wind:{hr:[.58,-.10,1.36],wd:[.70,-.50,.30],lean:.04,twist:-.80,hip:[0,-.04,.90]},hit:{lean:.12,twist:.10,hip:[0,.08,.88]},end:{hr:[-.36,.34,1.16],wd:[-.92,.34,.05],lean:.14,twist:.85,hip:[0,.08,.88]},cd:[.16,.98,.06],ed:[0,0,1],h:'body',s:1,w:1.2,dmg:.7});
add('g_eyes',{k:['blade','spear','two','dual'],say:'stabs with his eyes shut',wind:{hr:[.32,-.12,1.10],wd:[-.04,1,.10],lean:-.16,twist:-.50,hip:[0,-.10,.84],hy:.7,hp:.25},hit:{lean:.30,twist:.35,hip:[0,.10,.80],hy:.8,hp:.30},end:{hr:[.14,.52,1.14],wd:[-.04,1,0],lean:.30,twist:.40,hip:[0,.10,.80],hy:.8,hp:.30},cd:[-.05,1,.02],ed:[0,0,0],h:'body',s:0,w:1.2,tip:1,dmg:.9});
add('g_blind',{k:['blade','axe'],sh:1,say:'swings over the top of his shield without looking',wind:{hl:[-.14,.40,1.66],sn:[-.05,.98,.20],hr:[.40,-.04,1.62],wd:[.20,-.50,.80],lean:-.05,twist:-.45,hip:[0,-.06,.88],hp:.15},hit:{lean:.20,twist:.30,hip:[0,.10,.84],hl:[-.14,.42,1.64],sn:[-.05,.98,.20]},end:{hr:[-.10,.42,1.30],wd:[-.50,.80,-.10],hl:[-.14,.42,1.64],sn:[-.05,.98,.20],lean:.24,twist:.50,hip:[0,.10,.84]},cd:[.10,.97,.08],ed:[-1,0,0],h:'body',s:.7,w:1.5,dmg:.85});
/* ---- clips ---- */
const C=R.CLIPS;
C.stumble.push(
 s=>[[.15,{lean:.80,hip:[0,.18,.74],hl:[-.30,.55,.60],hr:[.50,.30,1.20],wd:[.3,.3,.9],hp:-.2,twist:.2*s},1],[.42,{lean:.95,hip:[0,.22,.60],hl:[-.26,.52,.30],hr:[.52,.30,1.10],wd:[.3,.3,.9],hp:-.3},0],[.80,{lean:.90,hip:[0,.20,.62],hl:[-.26,.52,.30]},0],[1.2,{lean:.35,hip:[0,.06,.80]},0],[1.5,{},0]],
 s=>[[.20,{twist:1.1*s,lean:.30,hip:[0,.06,.82],hr:[.50,.10,1.30],wd:[-.7*s,.3,.5],hy:.6*s,hl:[-.60,.10,1.20]},1],[.50,{twist:1.9*s,lean:.20,hip:[0,.02,.84],hr:[.50,.20,1.20],wd:[-.9*s,.2,.3],hy:.5*s,hl:[-.56,.20,1.20]},0],[.90,{twist:.6*s,lean:.10,hy:.3*s},0],[1.25,{},0]],
 s=>[[.16,{lean:.50,hip:[.04*s,.10,.66],hl:[-.18,.28,.62],hr:[.46,.20,1.0],hp:.2},1],[.40,{lean:.30,hip:[.04*s,.06,.50],hl:[-.20,.24,.66],hr:[.40,.20,.90],hp:.30},0],[.95,{lean:.28,hip:[.04*s,.04,.52],hp:.30,hl:[-.20,.24,.68]},0],[1.3,{lean:.10,hip:[0,0,.80]},0],[1.6,{},0]],
 s=>[[.16,{lean:.50,hip:[0,.14,.78],hr:[.34,.54,.62],wd:[0,.40,-.90],hl:[-.30,.50,.80],hp:.2},1],[.45,{lean:.40,hip:[0,.14,.78],hr:[.34,.50,.62],wd:[0,.40,-.90]},0],[.70,{lean:.18,hip:[0,-.04,.82],hr:[.32,.24,1.0],wd:[0,.40,-.90],hp:.25},0],[.92,{lean:.48,hip:[0,.12,.78],hr:[.34,.48,.64],wd:[0,.40,-.90]},0],[1.12,{lean:-.34,hip:[0,-.18,.88],hr:[.42,-.02,1.30],wd:[.1,-.3,.95],hl:[-.50,.20,1.2],hp:-.1},2],[1.6,{},0]]);
C.waver.push(
 [[.30,{hip:[0,-.20,.85],lean:-.12,hy:.9,hp:-.05,hr:[.36,.10,1.0],wd:[.1,.3,.95],hl:[-.30,.34,1.1]},0],[.75,{hip:[0,-.20,.85],lean:-.12,hy:-.9,hp:-.05},0],[1.15,{hip:[0,-.16,.86],hy:.5},0],[1.6,{},0]],
 [[.22,{hip:[0,-.06,.78],lean:.10,hp:.22,hl:[-.10,.25,1.90],sn:[0,.20,.98],hr:[.30,.04,1.10],wd:[.1,.1,.99]},1],[1.0,{hip:[0,-.06,.78],lean:.10,hp:.22,hl:[-.10,.25,1.90],sn:[0,.20,.98],hr:[.30,.04,1.10]},0],[1.4,{},0]],
 [[.2,{hr:[.12,.30,1.16],hl:[-.12,.30,1.16],wd:[.3,.2,.9],lean:.08,hp:.30},0],[.35,{hr:[.06,.32,1.14],hl:[-.06,.30,1.18],wd:[.3,.2,.9],hp:.30},0],[.5,{hr:[.12,.30,1.18],hl:[-.12,.30,1.14],wd:[.3,.2,.9],hp:.30},0],[.65,{hr:[.06,.32,1.14],hl:[-.06,.30,1.18],wd:[.3,.2,.9],hp:.30},0],[.8,{hr:[.12,.30,1.16],hl:[-.12,.30,1.16],wd:[.3,.2,.9],hp:.28,hy:.4},0],[1.3,{},0]],
 [[.16,{hr:[.38,.10,.86],wd:[.5,.2,-.8],hp:.30,lean:.12,hip:[0,-.02,.86]},1],[.30,{hr:[.34,.20,.96],wd:[.4,.3,-.5],hl:[0,.30,1.0],hp:.34,lean:.14},2],[.55,{hr:[.34,.12,1.10],wd:[.2,.3,.9],hl:[-.06,.30,1.04],hp:.30,lean:.10},0],[1.0,{hp:.2},0],[1.3,{},0]]);
/* ---- small nervous motion on top of the old one ---- */
const old=R.POSE.green;
R.POSE.green=(m,P,T,w)=>{old(m,P,T,w);const f=w*(m.awe>F.T?1.9:1),ph=m.ph||0;
 const tr=Math.sin(T*41+ph*5);P[HR]+=tr*.010*f;P[HR+2]+=Math.sin(T*37+ph)*.010*f;P[HL]+=Math.sin(T*43+ph*3)*.010*f;P[HL+2]+=Math.sin(T*39+ph*2)*.010*f;P[WD]+=tr*.03*f;
 const k=Math.floor(T*.34+ph*3),u=T*.34+ph*3-k,hv=Math.sin(k*12.9898+ph*78.2)*43758.5,hh=hv-Math.floor(hv);
 if(u<.14&&(hh<.7||m.awe>F.T)){const s=Math.sin(Math.PI*u/.14);P[HYAW]+=(hh<.35?-1:1)*1.05*s*w}
 const sh=Math.sin(T*3.7+ph*2);P[ROLL]+=.045*sh*f;P[HX]+=.030*sh*f;P[HZ]-=.012*Math.abs(Math.cos(T*3.7+ph*2))*f};
})();
