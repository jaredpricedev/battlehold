/* moves2: 14 attacks (two signature moves per style), 8 reactions, 6 deaths, 4 dodges, 8 taunts, 8 idles. Pure data pushed into the engine. */
(()=>{
const F=Fight,A=F.A,ST=Lore.STYLES,LIE=F.LIE,ONE=F.ONE;
const soft=[-.55,.28,1.55],sr=[.60,.2,1.62];
/* signature: own style likes it a lot, others hardly ever */
function sig(name,own,other=.1,drill=.3){for(const s in ST)ST[s].like[name]=own[s]??(s==='drill'?drill:other)}
const add=(n,o)=>{A[n]={n,...o}};
/* ---------- attacks ---------- */
/* drill */
add('drop',{k:['spear'],say:'drops the spear from overhead',wind:{hr:[.34,-.10,1.86],wd:[-.06,.66,.75],hl:[-.04,.30,1.78],lean:-.20,twist:-.40,hip:[0,-.06,.98]},hit:{lean:.40,twist:.34,hip:[0,.14,.82]},end:{hr:[.14,.52,1.60],wd:[-.03,.93,-.36],hl:[-.06,.36,1.40],lean:.42,twist:.34,hip:[0,.14,.80]},cd:[-.03,.93,-.36],ed:[0,0,0],h:'body',s:0,w:1.6,tip:1,dmg:1.25});
add('zwerch',{k:ONE,say:'cuts across with raised hands',wind:{hr:[.22,.02,1.86],wd:[-.92,-.12,.30],lean:-.10,twist:-.30,hip:[0,-.04,.95]},hit:{lean:.22,twist:.50,hip:[0,.10,.90]},end:{hr:[-.34,.40,1.70],wd:[-.96,.24,.10],lean:.20,twist:1.0,hip:[0,.10,.90]},cd:[.10,.98,.12],ed:[-1,0,0],h:'head',s:.5,w:1.5,dmg:1.1});
sig('drop',{drill:2.2,wall:2.2,duelist:.9},.1);sig('zwerch',{drill:2.2},.12);
/* wall */
add('shdrop',{k:ONE,sh:1,say:'drops the shield and cuts over it',wind:{hl:[-.26,.30,.88],sn:[-.10,.60,-.80],hr:[.40,-.12,1.80],wd:[.12,-.50,.86],lean:-.14,twist:-.50,hip:[0,-.04,.92]},hit:{lean:.34,twist:.30,hip:[0,.12,.82],hl:[-.30,.40,.80],sn:[-.05,.80,-.58]},end:{hr:[-.04,.46,1.20],wd:[-.40,.60,-.66],hl:[-.30,.40,.80],sn:[-.05,.80,-.58],lean:.40,twist:.40,hip:[0,.12,.80]},cd:[.08,.94,.30],ed:[0,.2,-1],h:'head',s:.5,w:1,dmg:1.2});
add('rollin',{k:ONE,sh:1,say:'rolls his shoulder in and cuts from behind the shield',wind:{hl:[-.06,.34,1.46],sn:[0,1,.22],hr:[.36,-.30,1.12],wd:[.40,-.80,.30],lean:.34,twist:.66,hip:[0,-.08,.72]},hit:{lean:.30,twist:-.50,hip:[0,.14,.76]},end:{hr:[-.24,.34,1.14],wd:[-.92,.34,.06],hl:[-.06,.34,1.46],sn:[0,1,.22],lean:.30,twist:-.80,hip:[0,.12,.76]},cd:[.14,.98,.06],ed:[-1,0,0],h:'body',s:1,w:1,dmg:1.15});
sig('shdrop',{wall:4},.05);sig('rollin',{wall:4},.05);
/* dancer */
add('moulinet',{k:ONE,say:'rolls the blade round his wrist and cuts',wind:{hr:[.46,.24,1.04],wd:[.30,.26,-.92],lean:-.04,twist:-.40,hip:[0,-.02,.95],hl:[-.58,.10,1.34],roll:.12},hit:{lean:.20,twist:.30,hip:[0,.10,.90]},end:{hr:[-.24,.46,1.62],wd:[-.55,.55,.62],lean:.14,twist:.70,hip:[0,.10,.90]},cd:[.14,.94,.30],ed:[-.6,0,-.8],h:'head',s:.5,w:1,dmg:1.1,skill:.3});
add('stamp',{k:ONE,say:'stamps, feints high and slashes across low',wind:{hr:[.44,.04,1.80],wd:[.16,.18,.96],hl:[-.60,-.10,1.22],lean:-.22,roll:.22,twist:-.50,hip:[0,-.06,1.0],air:.06},hit:{lean:.50,twist:.55,hip:[0,.26,.64],hl:[-.46,-.24,1.14]},end:{hr:[-.30,.50,1.04],wd:[-.94,.30,.04],hl:[-.46,-.24,1.14],lean:.50,twist:.70,hip:[0,.26,.64]},cd:[.16,.98,.04],ed:[-1,0,0],h:'body',s:1,w:1,dmg:1.1,far:.35,skill:.3});
sig('moulinet',{dancer:4},.08);sig('stamp',{dancer:4},.08);
/* duelist */
add('imbrocata',{k:['blade','dual'],say:'thrusts down from above',wind:{hr:[.32,.10,1.84],wd:[-.04,.88,-.46],hl:[-.40,-.14,1.14],lean:-.06,twist:.30,hip:[0,-.08,.92]},hit:{lean:.38,twist:.50,hip:[0,.22,.80],hl:[-.40,-.22,1.10]},end:{hr:[.14,.54,1.56],wd:[-.03,.92,-.38],hl:[-.40,-.22,1.10],lean:.38,twist:.50,hip:[0,.22,.80]},cd:[-.03,.92,-.38],ed:[0,0,0],h:'body',s:0,w:1.2,tip:1,dmg:1.25,far:.30});
add('passata',{k:['blade','spear'],say:'drops under and thrusts up',wind:{hr:[.40,-.30,.70],wd:[-.06,.98,.14],hl:[-.46,.20,.92],lean:.40,twist:.10,hip:[0,-.12,.62]},hit:{lean:.62,twist:.40,hip:[0,.26,.54],hl:[-.30,.44,.34]},end:{hr:[.12,.54,1.00],wd:[-.03,.95,.30],hl:[-.30,.44,.34],lean:.62,twist:.40,hip:[0,.26,.54]},cd:[-.03,.95,.30],ed:[0,0,0],h:'body',s:0,w:.7,tip:1,dmg:1.3,far:.45,skill:.3});
sig('imbrocata',{duelist:4},.08);sig('passata',{duelist:4},.08);
/* brawler */
add('reap',{k:ONE,say:'crouches and reaps at the knees',wind:{hr:[.62,-.26,.80],wd:[.80,-.50,.20],hl:[-.44,-.04,.80],lean:.50,twist:-.80,hip:[0,-.08,.54]},hit:{lean:.62,twist:.10,hip:[0,.16,.48],hl:[-.50,.10,.50]},end:{hr:[-.36,.30,.62],wd:[-.92,.36,-.10],hl:[-.50,.10,.50],lean:.62,twist:.90,hip:[0,.12,.48]},cd:[.16,.94,-.30],ed:[-1,0,-.1],h:'legs',s:1,w:.8,wide:1,trip:.45,dmg:.8});
add('haymaker',{k:ONE,say:'swings wild from behind his back',wind:{hr:[.60,-.32,1.50],wd:[.52,-.84,.20],hl:[-.50,.10,1.40],lean:-.36,roll:.30,twist:-1.0,hip:[0,-.14,.90]},hit:{lean:.46,twist:.60,hip:[0,.12,.82]},end:{hr:[-.40,.34,1.40],wd:[-.94,.30,.10],lean:.40,twist:.90,hip:[0,.10,.80]},cd:[.24,.96,.10],ed:[-1,0,0],h:'head',s:1,w:.8,dmg:1.35,tw:1.35,stag:.3});
sig('reap',{brawler:4},.06);sig('haymaker',{brawler:4},.06);
/* reaper */
add('ochs',{k:['two'],say:'thrusts from beside his head',wind:{hr:[.30,.10,1.74],wd:[.10,.88,-.40],lean:-.10,twist:-.30,hip:[0,-.06,.92]},hit:{lean:.34,twist:.34,hip:[0,.20,.78]},end:{hr:[.12,.50,1.70],wd:[-.02,1,-.04],lean:.34,twist:.34,hip:[0,.20,.78]},cd:[-.02,1,-.04],ed:[0,0,0],h:'head',s:0,w:1.2,tip:1,dmg:1.2,far:.2,heavy:1,tw:1.1});
add('pommel',{k:['two'],say:'smashes up under the chin with the pommel',wind:{hr:[.36,-.20,.84],wd:[.60,.05,.80],lean:.10,twist:-.30,hip:[0,-.08,.86]},hit:{hr:[.12,.50,1.36],wd:[.05,-.45,-.89],lean:.24,twist:.40,hip:[0,.14,.84]},end:{hr:[.12,.50,1.36],wd:[.05,-.45,-.89],lean:.20,twist:.50,hip:[0,.12,.86]},ed:[0,0,1],h:'head',s:0,w:1,body:.95,dmg:.6,push:1.3,stag:.6});
sig('ochs',{reaper:3},0);sig('pommel',{reaper:3},0);
/* twin */
add('lift',{k:['dual'],both:1,say:'rips both blades up from below',wind:{hr:[.56,.0,.82],wd:[.78,-.30,-.55],hl:[-.56,.0,.82],sn:[-.78,-.30,-.55],lean:.26,twist:0,hip:[0,-.04,.78]},hit:{lean:.12,twist:0,hip:[0,.12,.88]},end:{hr:[-.14,.40,1.72],wd:[-.50,.40,.77],hl:[.14,.40,1.72],sn:[.50,.40,.77],lean:-.02,twist:0,hip:[0,.12,.92]},cd:[-.28,.93,.24],ed:[0,0,1],h:'head',s:0,w:1,dmg:1.5});
add('pincer',{k:['dual'],both:1,say:'stabs in from both sides',wind:{hr:[.68,-.10,1.20],wd:[.30,.92,.05],hl:[-.68,-.10,1.20],sn:[-.30,.92,.05],lean:-.02,twist:0,hip:[0,-.08,.88]},hit:{lean:.30,twist:0,hip:[0,.20,.80]},end:{hr:[.16,.52,1.22],wd:[-.22,.97,.04],hl:[-.16,.52,1.22],sn:[.22,.97,.04],lean:.32,twist:0,hip:[0,.20,.80]},cd:[-.22,.97,.04],ed:[0,0,0],h:'body',s:0,w:1,tip:1,dmg:1.7});
sig('lift',{twin:4},.0);sig('pincer',{twin:4},.0);
for(const n of['drop','zwerch','shdrop','rollin','moulinet','stamp','imbrocata','passata','reap','haymaker','ochs','pommel','lift','pincer'])A[n].n=n;
/* ---------- reactions (a hit that does not kill or floor him) ---------- */
const R=F.REACTS;
R.push({n:'clutch',w:(loc,dmg)=>loc==='body'&&dmg>.35?.7:0,push:.25,keys:(s)=>[[.12,{lean:.64,hp:.36,hip:[0,-.08,.80],hl:[-.08,.26,1.12],hr:[.12,.26,1.10],wd:[.3,.5,-.8],twist:.15*s},1],[.60,{lean:.54,hp:.30,hip:[0,-.06,.80],hl:[-.08,.26,1.12],hr:[.12,.26,1.10],wd:[.3,.5,-.8]},0],[1.0,{},0]]});
R.push({n:'armgrab',w:(loc,dmg,s)=>s&&(loc==='body'||loc==='head')&&dmg<1.4?.6:0,push:.3,keys:(s)=>[[.12,{lean:.26,twist:.50*s,hy:.5*s,hp:.3,hip:[0,-.10,.84],hl:[.14,.16,1.38],hr:[.40,.18,.84],wd:[.3,.6,-.6]},1],[.58,{lean:.20,twist:.42*s,hy:.4*s,hp:.28,hip:[0,-.08,.85],hl:[.14,.16,1.38],hr:[.40,.18,.84],wd:[.3,.6,-.6]},0],[1.0,{},0]]});
R.push({n:'headhold',w:(loc)=>loc==='head'?.8:0,push:.3,keys:(s)=>[[.10,{hp:.34,hy:.7*s,lean:.20,twist:.40*s,hip:[0,-.12,.84],hl:[-.16,.20,1.64],hr:[.50,.08,1.0]},1],[.60,{hp:.34,hy:.5*s,lean:.14,twist:.30*s,hip:[0,-.08,.86],hl:[-.16,.20,1.64],hr:[.50,.08,1.0]},0],[1.05,{},0]]});
R.push({n:'limp',w:(loc)=>loc==='legs'?.9:0,push:.15,keys:(s)=>[[.14,{hip:[.06*s,-.02,.72],lean:.24,roll:.16*s,hp:.2,hl:[-.50,.20,1.0],hr:[.46,.10,.95]},1],[.70,{hip:[.05*s,-.02,.74],lean:.18,roll:.12*s,hl:[-.46,.20,1.04],hr:[.44,.10,1.0]},0],[1.15,{},0]]});
R.push({n:'painarch',w:(loc,dmg,s,q,d,behind)=>loc==='body'&&dmg>.7?(behind?.2:.6):0,push:.4,keys:(s)=>[[.10,{lean:-.52,hp:-.42,hip:[0,-.10,.92],hl:[-.72,.10,1.30],hr:[.74,.0,1.30],wd:[.5,0,.8],twist:.2*s},1],[.55,{lean:-.34,hp:-.30,hip:[0,-.08,.90],hl:[-.66,.12,1.24],hr:[.68,.04,1.24],wd:[.5,0,.8]},0],[.95,{},0]]});
R.push({n:'numb',w:(loc,dmg)=>dmg<1.2?.45:0,push:.2,keys:(s)=>[[.12,{hr:[.42,.16,.82],wd:[.2,.3,-.95],hl:[-.30,.22,1.10],lean:.16,hp:.2,twist:-.2*s,hip:[0,-.06,.86]},1],[.55,{hr:[.42,.16,.82],wd:[.2,.3,-.95],hl:[-.30,.22,1.10],lean:.14,hp:.24},0],[.80,{hr:[.40,.20,1.1],wd:[.1,.5,.2]},0],[1.05,{},0]]});
R.push({n:'ducking',w:(loc,dmg,s,q,d,behind)=>loc==='head'&&!behind?.6:0,push:.25,keys:(s)=>[[.10,{hip:[0,-.02,.64],lean:.52,hp:.4,twist:-.3*s,hl:[-.06,.28,1.66],hr:[.40,.14,.90]},1],[.55,{hip:[0,-.02,.66],lean:.46,hp:.36,twist:-.3*s,hl:[-.06,.28,1.66],hr:[.40,.14,.90]},0],[.95,{},0]]});
R.push({n:'wheeze',w:(loc,dmg)=>(loc==='legs'&&dmg>.5)||(loc==='body'&&dmg>1)?.5:0,push:.2,keys:(s)=>[[.14,{hip:[.04,-.02,.56],lean:.34,hp:.2,hl:[-.20,.34,.66],hr:[.40,.20,.84]},1],[.85,{hip:[.04,-.02,.56],lean:.30,hp:.1,hl:[-.20,.34,.66],hr:[.40,.20,.84]},0],[1.35,{hip:[0,0,.78],lean:.20},0],[1.7,{},0]]});
/* ---------- deaths (must end lying) ---------- */
const D=F.DEATHS,L=(o)=>({...LIE,...o});
D.push({n:'kneelback',w:(loc,s,q,a,d,behind)=>behind?0:loc==='legs'?1.5:loc==='body'?.8:.6,push:.2,keys:(s)=>[[.15,{lean:.12,hp:.2,hl:[-.30,.22,1.0],hr:[.40,.10,.90],hip:[0,-.04,.80]},1],[.55,{hip:[0,-.04,.50],lean:-.05,hp:-.3,hl:[-.40,.10,.80],hr:[.45,.08,.70],loose:.9},0],[1.0,{hip:[0,-.04,.50],lean:-.22,hp:-.55,hl:[-.60,.10,.90],hr:[.60,.10,.80],loose:.9},0],[1.55,L({fall:1.5,slide:.42,hy:.3}),2],[1.65,L({fall:1.5,slide:.42,hy:.3}),0]]});
D.push({n:'timber',w:(loc,s,q,a,d,behind)=>behind?0:loc==='head'?1.3:.35,push:.15,keys:(s)=>[[.20,{hl:[-.30,.20,1.10],hr:[.40,.10,1.0],wd:[.3,.5,-.7],hp:-.2,loose:0},1],[.75,{hl:[-.32,.10,.95],hr:[.40,.0,.90],wd:[.2,.3,-.9],lean:-.08,hp:.1,hip:[0,-.02,.88]},0],[1.45,L({fall:1.5,slide:.42,hy:.2}),2],[1.55,L({fall:1.5,slide:.42,hy:.2}),0]]});
D.push({n:'backpedal',w:(loc,s,q,a,d,behind)=>behind?0:loc==='legs'?.3:1,push:.1,o:{back:.9,bt:.9,Ti:.9},keys:(s)=>[[.15,{lean:-.30,hp:-.30,hl:[-.60,.10,1.30],hr:[.62,.0,1.30],wd:[.5,-.1,.8],hip:[0,-.06,.88]},1],[.90,{lean:-.22,hp:-.2,hip:[0,-.06,.86],hl:[-.55,.0,1.2],hr:[.60,.0,1.1],wd:[.4,0,.6]},0],[1.20,L({fall:1.5,slide:.42}),2],[1.30,L({fall:1.5,slide:.42}),0]]});
D.push({n:'plunge',w:(loc,s,q,a,d,behind)=>behind?1.6:.3,push:.1,o:{back:-.7,bt:.7,Ti:.7},keys:(s)=>[[.15,{lean:.42,hp:.2,hl:[-.30,.30,1.10],hr:[.40,.30,1.10],hip:[0,.10,.84]},1],[.70,{lean:.62,hip:[0,.10,.80],hl:[-.40,.40,1.0],hr:[.50,.40,1.0]},0],[1.05,{hip:[0,0,.88],fall:-1.5,slide:-.40,lean:.05,hy:-.6,hl:[-.55,.35,1.5],hr:[.5,.4,1.66],wd:[.3,.3,.9],loose:1},2],[1.15,{hip:[0,0,.88],fall:-1.5,slide:-.40,lean:.05,hy:-.6,hl:[-.55,.35,1.5],hr:[.5,.4,1.66],wd:[.3,.3,.9],loose:1},0]]});
D.push({n:'turnaway',w:(loc,s,q,a,d,behind)=>behind||!s?0:1,push:.15,keys:(s)=>[[.22,{twist:-1.1*s,hy:-.6*s,lean:.20,hl:[-.40,.10,1.1],hr:[.45,.0,1.0],hip:[0,-.04,.86]},1],[.75,{twist:-1.3*s,hy:-.7*s,lean:.34,hip:[0,-.02,.72],hl:[-.30,.10,.90],hr:[.40,.0,.80],loose:.5},0],[1.30,{hip:[0,0,.86],fall:-1.5,slide:-.35,lean:.10,twist:-.8*s,hy:.7,hl:[-.20,.26,1.1],hr:sr,wd:[.3,.3,.9],loose:1},2],[1.40,{hip:[0,0,.86],fall:-1.5,slide:-.35,lean:.10,twist:-.8*s,hy:.7,hl:[-.20,.26,1.1],hr:sr,wd:[.3,.3,.9],loose:1},0]]});
D.push({n:'sidereel',w:(loc,s,q,a,d,behind)=>behind||!s?0:1,push:.1,o:{side:.7,bt:.7,Ti:.7},keys:(s)=>[[.15,{roll:.3*s,twist:.3,lean:-.2,hp:-.2,hl:[-.6,.1,1.3],hr:[.62,.0,1.3],hip:[.06*s,-.04,.88]},1],[.70,{roll:.25*s,twist:.3,lean:-.1,hip:[.05*s,-.04,.84],hl:[-.5,.1,1.2],hr:[.56,.0,1.1]},0],[1.15,L({fall:1.5,slide:.38,roll:.25*s,hy:-.5*s}),2],[1.25,L({fall:1.5,slide:.38,roll:.25*s,hy:-.5*s}),0]]});
/* ---------- dodges ---------- */
const X=F.DODGES;
X.push({n:'rollunder',w:(q)=>q.h!=='legs'&&!q.tip&&q.s?1.3:0,pose:{hip:[0,.12,.46],lean:.90,hp:.30,fall:-.40,slide:-.12,loose:.5,hl:[-.30,.40,.64],hr:[.40,.30,.64]},end:.55,back:-.15,say:'rolls under it'});
X.push({n:'kneeldrop',w:(q)=>q.h==='legs'?0:q.s?1:.5,pose:{hip:[0,-.02,.48],lean:.10,hp:-.20,hl:[-.34,.20,.72],hr:[.44,.14,.72],wd:[.3,.6,.2]},end:.55,say:'drops to one knee and lets it pass'});
X.push({n:'leapback',w:(q)=>q.tip||q.far?2.2:q.h==='legs'?1.4:.5,pose:{air:.45,hip:[0,-.12,.86],lean:-.35,hp:-.2,hl:[-.60,.10,1.40],hr:[.62,.10,1.40]},after:[[.18,{air:0,hip:[0,-.10,.78],lean:-.10},2]],end:.5,back:.8,say:'leaps back out of reach'});
X.push({n:'twistaway',w:(q)=>q.tip?1.2:q.h==='body'?.9:.4,pose:{twist:.95,hip:[.08,0,.84],lean:.08,roll:.15,hl:[-.50,.10,1.20],hr:[.50,.0,1.10],hy:-.3},end:.45,side:.5,say:'turns sideways and lets it slide past'});
/* ---------- taunts ---------- */
const T=F.TAUNT;
T.push([[.30,{hr:[.30,.30,1.56],wd:[.02,.05,1],lean:-.05,hp:-.10,hl:[-.34,.10,1.0]},1],[.85,{hr:[.30,.30,1.56],wd:[.02,.05,1],lean:-.06,hp:-.12,hl:[-.34,.10,1.0]},0],[1.15,{hr:[.50,.30,1.10],wd:[.7,.5,-.3],lean:.10,hp:.10},0],[1.45,{},0]]);
T.push([[.20,{hl:[-.34,.50,1.22],lean:-.05,hp:-.10},1],[.36,{hl:[-.30,.36,1.30]},0],[.52,{hl:[-.34,.50,1.22]},0],[.68,{hl:[-.30,.36,1.30]},0],[.84,{hl:[-.34,.50,1.22]},0],[1.15,{},0]]);
T.push([[.18,{hl:[-.12,.18,1.38],lean:-.10,hp:-.15,hip:[0,0,.97]},1],[.28,{hl:[-.02,.14,1.34]},2],[.40,{hl:[-.12,.18,1.38]},0],[.50,{hl:[-.02,.14,1.34]},2],[.62,{hl:[-.12,.18,1.38]},0],[.72,{hl:[-.02,.14,1.34]},2],[1.0,{},0]]);
T.push([[.20,{hr:[.50,.30,1.50],wd:[0,0,1],lean:-.06},1],[.40,{hr:[.50,.30,1.50],wd:[.9,.1,0]},0],[.60,{hr:[.50,.30,1.50],wd:[0,0,-1]},0],[.80,{hr:[.50,.30,1.50],wd:[-.9,.1,0]},0],[1.00,{hr:[.50,.30,1.50],wd:[0,0,1]},0],[1.30,{},0]]);
T.push([[.40,{lean:.66,hip:[0,-.04,.80],hp:.2,hr:[.60,.30,.90],hl:[-.50,.20,.90],wd:[.9,.3,-.1]},0],[1.00,{lean:.66,hip:[0,-.04,.80],hp:.2,hr:[.60,.30,.90],hl:[-.50,.20,.90],wd:[.9,.3,-.1]},0],[1.35,{lean:.05},0],[1.65,{},0]]);
T.push([[.14,{air:.07,hip:[0,0,.95],hl:[-.50,.20,1.30],hr:[.50,.20,1.30],roll:.12},1],[.28,{air:0,hip:[0,0,.92]},2],[.42,{air:.07,hip:[0,0,.95],roll:-.12},1],[.56,{air:0,hip:[0,0,.92]},2],[.70,{air:.07,hip:[0,0,.95],roll:.12},1],[.84,{air:0},2],[1.10,{},0]]);
T.push([[.25,{hl:[.06,.22,1.46],lean:.02,hp:-.05},1],[.50,{hl:[-.22,.22,1.52]},0],[.95,{hl:[-.22,.22,1.52]},0],[1.25,{},0]]);
T.push([[.20,{hr:[.40,.40,1.50],wd:[-.02,1,.05],hy:.3},1],[.50,{hr:[.40,.40,1.50],wd:[-.02,1,.05],hy:-.3},0],[.75,{hr:[.40,.40,1.15],wd:[-.02,.45,-.9],hy:0,lean:.10},1],[1.10,{hr:[.40,.40,1.15],wd:[-.02,.45,-.9],lean:.10},0],[1.40,{},0]]);
/* ---------- idles ---------- */
const AM=F.AMB;
AM.push([[.40,{hl:[-.10,.10,1.65],hp:.10,hy:.2},0],[.60,{hl:[-.14,.12,1.68]},0],[.80,{hl:[-.10,.10,1.65]},0],[1.00,{hl:[-.14,.12,1.68]},0],[1.50,{},0]]);
AM.push([[.40,{twist:.25,hip:[.04,0,.94]},0],[.80,{twist:-.25,hip:[-.04,0,.94]},0],[1.20,{twist:.15},0],[1.70,{},0]]);
AM.push([[.40,{hr:[.34,.28,1.30],wd:[.2,.3,.9],hp:.15},0],[.80,{hr:[.36,.24,1.22],wd:[.05,.1,1],hp:.15},0],[1.40,{},0]]);
AM.push([[.60,{hp:-.55,hy:.2,lean:-.05},0],[2.00,{hp:-.55,hy:.25,lean:-.05},0],[2.60,{},0]]);
AM.push([[.50,{hy:.6,roll:.10},0],[.90,{hy:-.6,roll:-.10},0],[1.30,{hy:0,hp:.4},0],[1.80,{},0]]);
AM.push([[.60,{lean:-.12,hp:-.30,hl:[-.40,.10,1.66],hr:[.40,.10,1.62],wd:[.05,.1,1]},0],[1.40,{lean:-.14,hp:-.35,hl:[-.40,.10,1.66],hr:[.40,.10,1.62],wd:[.05,.1,1]},0],[2.00,{},0]]);
AM.push([[.50,{hl:[.26,.30,1.14],hr:[.34,.26,1.12],wd:[.1,.6,.1],hp:.35},0],[1.50,{hl:[.26,.30,1.14],hr:[.34,.26,1.12],wd:[.1,.6,.1],hp:.35},0],[2.00,{},0]]);
AM.push([[.60,{hip:[.07,0,.92],roll:.10,lean:.04,hr:[.30,.30,1.20],wd:[0,.1,1],hl:[-.20,.25,1.10]},0],[1.80,{hip:[.07,0,.92],roll:.10,lean:.04,hr:[.30,.30,1.20],wd:[0,.1,1],hl:[-.20,.25,1.10]},0],[2.40,{},0]]);
})();
