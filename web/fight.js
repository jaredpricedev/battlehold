/* The fight engine. Every fight is a duel: one man picks a move, the other picks an answer, and both bodies are
   steered so that blade, shield or flesh really is at the contact point when the blow lands. */
const Fight=(()=>{
const B=Body,{HX,HY,HZ,LEAN,ROLL,TWIST,HYAW,HPIT,HL,HR,WD,SN,ED}=B,{BUILDS,STYLES,TRAITS,GIFTS,SIGNS,FIRST,LAST}=Lore,FALL=25,SLIDE=26,LOOSE=27,AIR=28,NP=30;
let sd=7,cineT=0,cineS=1;const R=()=>(sd=(sd*16807)%2147483647)/2147483647,rr=(a,b)=>a+(b-a)*R(),pick=o=>{let t=0;for(const k in o)t+=o[k];let r=R()*t;for(const k in o)if((r-=o[k])<=0)return k;return Object.keys(o)[0]},one=a=>a[R()*a.length|0];
const clamp=(x,a,b)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t,sm=t=>t<=0?0:t>=1?1:t*t*(3-2*t),ang=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a};
const W={w_sword:{L:.84,r:.60,reach:1.42,kind:'blade',spd:1,dmg:1.25,nm:'Sword'},w_long:{L:1.0,r:.72,reach:1.55,kind:'blade',spd:.95,dmg:1.5,nm:'Longsword'},w_falch:{L:.76,r:.56,reach:1.38,kind:'blade',spd:1.02,dmg:1.35,nm:'Falchion'},w_axe:{L:.64,r:.55,reach:1.32,kind:'axe',spd:.88,dmg:1.7,nm:'Axe'},w_mace:{L:.68,r:.60,reach:1.34,kind:'axe',spd:.9,dmg:1.5,crush:.25,nm:'Mace'},w_club:{L:.64,r:.54,reach:1.32,kind:'axe',spd:.95,dmg:1.1,nm:'Nailed club'},w_spear:{L:1.33,r:1.24,reach:2.0,kind:'spear',spd:1.05,dmg:1.4,nm:'Spear'},
 w_great:{L:1.24,r:.90,reach:1.88,kind:'two',spd:.84,dmg:1.95,lh:-.22,nm:'Greatsword'},w_pole:{L:1.10,r:1.0,reach:1.92,kind:'two',spd:.80,dmg:2.05,lh:-.46,nm:'Poleaxe'},w_maul:{L:1.02,r:.98,reach:1.80,kind:'two',spd:.74,dmg:2.1,crush:.5,lh:-.30,nm:'Maul'}};
const OFF={o_knife:{L:.52,r:.40},o_falch:{L:.76,r:.54}},shieldy=m=>!!m.sh&&m.sh.startsWith('sh_'),kindOf=m=>OFF[m.sh]?'dual':W[m.w]?W[m.w].kind:'bow',reachOf=m=>(W[m.w]?.reach||1.2)*(m.k||1);
/* ranks.js plugs in here: how each rank stands, times his blows and copes with a crowd */
const PLUG={},NT={w:1,r:1,big:1,p:0},tame=(w,k)=>{const o={...w};if(o.twist)o.twist*=k;if(o.lean)o.lean*=k;if(o.hr){const j=k<1?.45+.55*k:1+(k-1)*.45;o.hr=o.hr.map((v,i)=>mix([.30,.22,1.2][i],v,j))}return o};
// Stable entry points let later legacy wrappers keep their captured references.
// A higher priority wraps the lower layers. Equal priorities sort by owner.
const chains=new Map();
PLUG.use=(hook,owner,priority,wrap)=>{
  if(!Number.isFinite(priority)||!owner||typeof wrap!=='function')throw TypeError('Invalid hook registration');
  let group=chains.get(hook);
  if(!group){
    group={base:PLUG[hook],layers:[]};
    chains.set(hook,group);
    PLUG[hook]=(a,b,c,d,e,f,g)=>group.run(a,b,c,d,e,f,g);/* the longest hook takes seven; gathering them in an array for every man was dear */
  }
  if(group.layers.some(x=>x.owner===owner))throw Error('Duplicate hook '+hook+' / '+owner);
  const layers=[...group.layers,{owner,priority,wrap}].sort((a,b)=>a.priority-b.priority||(a.owner<b.owner?-1:1));
  const run=layers.reduce((inner,x)=>x.wrap(inner),group.base);
  if(typeof run!=='function')throw TypeError('Expected a hook function');
  Object.assign(group,{layers,run});
};
PLUG.order=hook=>chains.get(hook)?.layers.map(x=>x.owner)||[];

/* ---- poses ---- */
const F={hip:[HX,3],lean:[LEAN,1],roll:[ROLL,1],twist:[TWIST,1],hy:[HYAW,1],hp:[HPIT,1],hl:[HL,3],hr:[HR,3],wd:[WD,3],sn:[SN,3],ed:[ED,3],fall:[FALL,1],slide:[SLIDE,1],loose:[LOOSE,1],air:[AIR,1]};
function over(base,o){const p=Float32Array.from(base);for(const k in o){const[f,n]=F[k],v=o[k];if(v===undefined)continue;if(n===1)p[f]=v;else for(let i=0;i<n;i++)p[f+i]=v[i]}return p}
const Z=new Float32Array(NP);Z[HZ]=.93;
const G={blade:[{hr:[.38,.22,1.06],wd:[.16,.50,.85],hl:[-.26,.35,1.18],sn:[-.24,.96,.10],lean:.08,twist:-.12},{hr:[.36,.00,1.60],wd:[.14,-.34,.93],hl:[-.20,.40,1.22],sn:[-.12,.98,.12],lean:.04,twist:-.25},{hr:[.46,-.04,.86],wd:[.30,.66,-.42],hl:[-.16,.42,1.24],sn:[-.10,.98,.14],lean:.14,twist:-.32},{hr:[.27,.20,1.34],wd:[-.10,.95,.28],hl:[-.24,.38,1.12],sn:[-.18,.97,.06],lean:.10,twist:-.18}],
 spear:[{hr:[.28,.00,1.10],wd:[-.06,1,.12],hl:[-.28,.32,1.12],sn:[-.35,.92,.08],lean:.10,twist:-.22},{hr:[.36,-.04,1.66],wd:[-.10,1,-.14],hl:[-.22,.38,1.18],sn:[-.2,.96,.1],lean:.06,twist:-.28},{hr:[.30,-.06,.92],wd:[-.05,1,.26],hl:[-.26,.34,1.16],sn:[-.3,.94,.1],lean:.16,twist:-.25}],
 two:[{hr:[.22,.32,1.04],wd:[-.18,.60,.78],lean:.10,twist:-.10},{hr:[.36,.06,1.42],wd:[.12,-.42,.90],lean:.06,twist:-.32},{hr:[.30,.16,.84],wd:[.34,.74,-.42],lean:.18,twist:-.30,hip:[0,0,.86]},{hr:[.06,.40,1.18],wd:[-.10,.94,.30],lean:.08,twist:-.05}],
 dual:[{hr:[.40,.20,1.08],wd:[.10,.58,.80],hl:[-.30,.36,1.16],sn:[.12,.72,.66],lean:.10,twist:-.05},{hr:[.40,.00,1.52],wd:[.10,-.22,.95],hl:[-.18,.44,1.04],sn:[.20,.92,.22],lean:.08,twist:-.22},{hr:[.46,.08,.90],wd:[.24,.80,-.30],hl:[-.44,.10,.92],sn:[-.24,.80,-.30],lean:.20,twist:0,hip:[0,0,.84]}]};
G.axe=[G.blade[0],G.blade[1],{hr:[.48,-.10,1.12],wd:[.55,-.45,.62],hl:[-.18,.42,1.22],sn:[-.1,.98,.12],lean:.1,twist:-.34}];
const GS={wall:[{hl:[-.08,.36,1.34],sn:[-.04,1,.10],hr:[.36,-.08,1.04],wd:[.02,.96,.22],lean:.18,twist:-.34,hip:[0,0,.83]},{hl:[-.06,.38,1.40],sn:[0,.98,.2],hr:[.40,-.06,1.50],wd:[.02,.60,.75],lean:.14,twist:-.36,hip:[0,0,.84]}],
 dancer:[{hr:[.52,.10,1.32],wd:[.36,.14,.92],hl:[-.46,.20,1.16],sn:[-.5,.85,.1],lean:-.02,twist:-.12,hip:[0,0,.955]},{hr:[.26,-.06,1.74],wd:[-.55,.42,.70],hl:[-.40,.30,1.04],sn:[-.4,.9,.1],lean:-.05,twist:-.35,hip:[0,0,.95]},{hr:[.54,-.16,1.00],wd:[.55,-.60,.45],hl:[-.30,.38,1.20],sn:[-.3,.95,.1],lean:.04,twist:-.55,hip:[0,0,.93]}],
 duelist:[{hr:[.26,.42,1.26],wd:[-.08,.98,.14],hl:[-.38,-.04,1.00],sn:[-.7,.7,0],lean:-.03,twist:.42,hip:[0,0,.92]},{hr:[.34,.22,1.52],wd:[-.10,.97,-.20],hl:[-.40,-.02,1.06],sn:[-.7,.7,0],lean:-.04,twist:.30,hip:[0,0,.93]},{hr:[.36,.30,.96],wd:[-.06,.92,.38],hl:[-.38,-.02,1.0],sn:[-.7,.7,0],lean:.04,twist:.36,hip:[0,0,.90]}],
 brawler:[{hr:[.50,.06,1.16],wd:[.46,.10,.88],hl:[-.38,.36,1.22],sn:[-.3,.9,.2],lean:.28,twist:.10,hip:[0,0,.80]},{hr:[.46,-.02,1.42],wd:[.35,-.35,.87],hl:[-.34,.42,1.06],sn:[-.2,.95,.1],lean:.32,twist:-.10,hip:[0,0,.78]}]};
const REST=[{hr:[.34,.20,1.18],wd:[.02,.06,1],hl:[-.34,.14,1.00],sn:[-.80,.58,.05],lean:.06,twist:.05},{hr:[.40,.12,.90],wd:[.28,.62,-.50],hl:[-.33,.20,1.02],sn:[-.6,.8,.06],lean:.02,twist:.05},{hr:[.42,.16,.96],wd:[.2,.5,.8],hl:[-.36,.22,1.02],sn:[-.5,.86,.06],lean:0,twist:.06}],REST2={hr:[.30,.20,1.06],wd:[.10,.08,1],lean:.02,twist:.04},RESTD={hr:[.42,.12,.90],wd:[.22,.62,-.55],hl:[-.42,.12,.90],sn:[-.22,.62,-.55],lean:.02};
const BOW={hl:[-.32,.22,.98],sn:[-.30,.80,-.50],hr:[.34,.06,.94],wd:[0,.4,-1],lean:.02,twist:-.05},BOWR={hl:[-.24,.40,1.12],sn:[-.36,.92,-.16],hr:[.16,.16,1.10],wd:[0,.4,-1],lean:.04,twist:-.30,hy:.05},XB={hr:[.16,.22,1.00],wd:[-.45,.62,.62],ed:[1,0,0],lean:.02,twist:-.10},XBR={hr:[.14,.24,1.18],wd:[-.20,.96,.10],ed:[1,0,0],lean:.07,twist:-.28,hp:.02};
const C9=a=>a.map(o=>over(Z,{hip:[0,0,.90],...o})),GP={},GSP={};for(const k in G)GP[k]=C9(G[k]);for(const k in GS)GSP[k]=C9(GS[k]);const RP=REST.map(o=>over(Z,{hip:[0,0,.955],...o})),RP2=over(Z,{hip:[0,0,.955],...REST2}),RPD=over(Z,{hip:[0,0,.955],...RESTD}),BP=over(Z,{hip:[0,0,.955],...BOW}),BPR=over(Z,{hip:[0,0,.93],...BOWR}),XP=over(Z,{hip:[0,0,.955],...XB}),XPR=over(Z,{hip:[0,0,.92],...XBR});
/* ---- attacks. k: which weapon kinds can do it. cd: where the weapon points when it lands. s: the side it comes in on ---- */
const ONE=['blade','axe','dual'],A={
 over:{k:ONE,say:'cuts down',wind:{hr:[.32,-.06,1.80],wd:[.14,-.80,.55],lean:-.14,twist:-.50,hip:[0,-.06,.95]},hit:{lean:.28,twist:.24,hip:[0,.11,.85]},end:{hr:[-.08,.46,.92],wd:[-.45,.70,-.55],lean:.38,twist:.55,hip:[0,.12,.82]},cd:[-.08,.95,.22],ed:[0,.2,-1],h:'head',s:0,w:3},
 right:{k:ONE,say:'swings from the right',wind:{hr:[.62,-.14,1.38],wd:[.72,-.60,.34],lean:.02,twist:-.80,hip:[.02,-.05,.90]},hit:{lean:.14,twist:.10,hip:[0,.08,.88]},end:{hr:[-.36,.34,1.16],wd:[-.92,.34,.05],lean:.14,twist:.85,hip:[0,.08,.88]},cd:[.16,.98,.06],ed:[-1,0,0],h:'body',s:1,w:3},
 back:{k:['blade','dual'],say:'cuts backhand',wind:{hr:[-.30,.26,1.42],wd:[-.84,-.25,.46],lean:.04,twist:.70,hip:[0,0,.90]},hit:{lean:.12,twist:-.05,hip:[0,.08,.88]},end:{hr:[.66,.20,1.20],wd:[.92,.30,.14],lean:.08,twist:-.68,hip:[0,.06,.89]},cd:[-.18,.98,.06],ed:[1,0,0],h:'body',s:-1,w:2},
 neck:{k:ONE,say:'swings at the neck',wind:{hr:[.58,-.18,1.62],wd:[.66,-.66,.34],lean:-.06,twist:-.76,hip:[0,-.04,.94]},hit:{lean:.10,twist:.12,hip:[0,.10,.92]},end:{hr:[-.40,.28,1.44],wd:[-.92,.30,.10],lean:.10,twist:.82,hip:[0,.08,.91]},cd:[.16,.97,.14],ed:[-1,0,0],h:'head',s:1,w:2},
 low:{k:ONE,say:'cuts at the legs',wind:{hr:[.60,-.10,1.16],wd:[.70,-.55,.45],lean:.16,twist:-.68,hip:[0,-.02,.82]},hit:{lean:.46,twist:.15,hip:[0,.10,.70]},end:{hr:[-.34,.40,.70],wd:[-.90,.38,-.10],lean:.46,twist:.74,hip:[0,.08,.72]},cd:[.14,.93,-.32],ed:[-1,0,-.1],h:'legs',s:1,w:1.6},
 rise:{k:ONE,say:'cuts upward',wind:{hr:[.56,-.16,.82],wd:[.50,-.50,-.66],lean:.28,twist:-.66,hip:[0,-.02,.78]},hit:{lean:.08,twist:.10,hip:[0,.08,.90]},end:{hr:[-.06,.40,1.78],wd:[-.35,.30,.90],lean:-.12,twist:.48,hip:[0,.06,.96]},cd:[.10,.97,.16],ed:[-.5,0,1],h:'body',s:1,w:1.4},
 flick:{k:['blade','dual'],say:'flicks a fast cut',wind:{hr:[.40,.16,1.40],wd:[.26,.06,.96],lean:.04,twist:-.26,hip:[0,0,.91]},hit:{lean:.10,twist:.16,hip:[0,.08,.90]},end:{hr:[.06,.48,1.20],wd:[-.55,.80,-.10],lean:.10,twist:.32,hip:[0,.08,.90]},cd:[.06,.98,.14],ed:[-.5,0,-.8],h:'body',s:.6,w:1,dmg:.55,fast:.62},
 thrust:{k:['blade','spear','two','dual'],say:'lunges with the point',wind:{hr:[.36,-.26,1.22],wd:[-.06,1,.04],lean:0,twist:-.70,hip:[0,-.10,.88]},hit:{lean:.28,twist:.42,hip:[0,.18,.82]},end:{hr:[.12,.54,1.22],wd:[-.04,1,0],lean:.28,twist:.42,hip:[0,.18,.82]},cd:[-.05,1,.01],ed:[0,0,0],h:'body',s:0,w:2,tip:1,dmg:1.15},
 lunge:{k:['blade','spear'],say:'lunges from far out',wind:{hr:[.38,-.18,1.24],wd:[-.05,1,.02],lean:-.12,twist:-.60,hip:[0,-.14,.86]},hit:{lean:.48,twist:.60,hip:[0,.30,.66],hl:[-.50,-.40,1.12]},end:{hr:[.10,.56,1.22],wd:[-.03,1,0],lean:.48,twist:.60,hip:[0,.30,.66],hl:[-.50,-.40,1.12]},cd:[-.04,1,0],ed:[0,0,0],h:'body',s:0,w:.8,tip:1,dmg:1.35,far:.55},
 under:{k:['blade','spear','dual'],sh:1,say:'stabs under the shield',wind:{hr:[.40,-.20,.86],wd:[-.06,.98,.06],hl:[-.06,.46,1.42],sn:[0,1,.2],lean:.20,twist:-.50,hip:[0,-.04,.80]},hit:{lean:.36,twist:.30,hip:[0,.14,.72],hl:[-.10,.48,1.36],sn:[0,1,.2]},end:{hr:[.16,.50,.80],wd:[-.04,.99,.06],lean:.36,twist:.30,hip:[0,.14,.72],hl:[-.10,.48,1.36],sn:[0,1,.2]},cd:[-.05,.99,.08],ed:[0,0,0],h:'legs',s:.3,w:.5,tip:1,dmg:1.2},
 shigh:{k:['spear'],say:'stabs high',wind:{hr:[.38,-.28,1.70],wd:[-.09,1,-.10],lean:-.04,twist:-.66,hip:[0,-.08,.93]},hit:{lean:.24,twist:.40,hip:[0,.16,.86]},end:{hr:[.14,.50,1.56],wd:[-.04,1,-.08],lean:.24,twist:.40,hip:[0,.16,.86]},cd:[-.05,1,-.05],ed:[0,0,0],h:'head',s:0,w:2,tip:1},
 slow:{k:['spear'],say:'stabs at the legs',wind:{hr:[.36,-.26,1.10],wd:[-.06,1,-.12],lean:.10,twist:-.60,hip:[0,-.08,.84]},hit:{lean:.42,twist:.40,hip:[0,.16,.74]},end:{hr:[.14,.50,.92],wd:[-.04,.95,-.25],lean:.42,twist:.40,hip:[0,.16,.74]},cd:[-.05,.95,-.26],ed:[0,0,0],h:'legs',s:0,w:1.5,tip:1},
 twirl:{k:['spear'],say:'whirls the spear at his knees',wind:{hr:[.44,-.06,1.30],wd:[.80,-.50,.30],lean:.04,twist:-.80,hip:[0,0,.88]},hit:{lean:.36,twist:.14,hip:[0,.08,.76]},end:{hr:[-.30,.36,.86],wd:[-.94,.30,-.10],lean:.34,twist:.80,hip:[0,.06,.78]},cd:[.18,.94,-.28],ed:[-1,0,0],h:'legs',s:1,w:.6,turn:1,wide:1,trip:.35},
 spin:{k:['blade','axe','dual'],say:'spins and cuts',wind:{hr:[.50,-.10,1.40],wd:[.80,-.40,.30],lean:.02,twist:-.86,hip:[0,0,.90]},hit:{lean:.14,twist:.20,hip:[0,.08,.88]},end:{hr:[-.40,.30,1.16],wd:[-.92,.30,.05],lean:.12,twist:.86,hip:[0,.06,.88]},cd:[.16,.98,.06],ed:[-1,0,0],h:'body',s:1,w:.6,turn:1,skill:.45,dmg:1.15},
 slide:{k:['blade','axe','dual'],say:'slips to the side and cuts',wind:{hr:[-.28,.24,1.36],wd:[-.80,-.30,.50],lean:.12,twist:.72,hip:[.04,0,.82]},hit:{lean:.18,twist:-.05,hip:[0,.08,.84]},end:{hr:[.64,.18,1.18],wd:[.92,.28,.14],lean:.14,twist:-.66,hip:[0,.06,.86]},cd:[-.18,.98,.04],ed:[1,0,0],h:'body',s:-1,w:.6,side:.85,edge:-.10},
 leap:{k:['blade','axe','dual','two'],say:'leaps in',wind:{hr:[.26,-.10,1.92],wd:[.08,-.86,.50],lean:-.22,twist:-.40,hip:[0,-.04,1.0],air:.34,hl:[-.50,.10,1.40]},hit:{lean:.46,twist:.26,hip:[0,.12,.76],air:.04},end:{hr:[-.06,.50,.76],wd:[-.30,.80,-.52],lean:.52,twist:.50,hip:[0,.12,.68],air:0},cd:[-.06,.93,.32],ed:[0,.2,-1],h:'head',s:0,w:.5,skill:.4,dmg:1.45,far:.50,heavy:1,tw:1.15},
 cleave:{k:['two'],say:'brings it down with both hands',wind:{hr:[.14,-.10,1.88],wd:[.06,-.90,.40],lean:-.22,twist:-.30,hip:[0,-.06,.98]},hit:{lean:.42,twist:.14,hip:[0,.14,.80]},end:{hr:[.06,.50,.74],wd:[-.08,.84,-.54],lean:.54,twist:.24,hip:[0,.14,.72]},cd:[0,.93,.34],ed:[0,.2,-1],h:'head',s:0,w:3,heavy:1,tw:1.2},
 sweep:{k:['two'],say:'sweeps wide',wind:{hr:[.46,-.18,1.26],wd:[.82,-.52,.20],lean:.08,twist:-1.0,hip:[0,-.04,.86]},hit:{lean:.18,twist:.10,hip:[0,.08,.86]},end:{hr:[-.40,.26,1.22],wd:[-.95,.14,.22],lean:.14,twist:1.05,hip:[0,.06,.87]},cd:[.20,.97,.04],ed:[-1,0,0],h:'body',s:1,w:3,heavy:1,wide:1,tw:1.1},
 hook:{k:['two'],say:'hooks the leg',wind:{hr:[.44,-.06,1.10],wd:[.66,-.56,.46],lean:.20,twist:-.80,hip:[0,-.02,.80]},hit:{lean:.46,twist:.10,hip:[0,.10,.70]},end:{hr:[-.20,.12,.86],wd:[-.60,.76,-.22],lean:.10,twist:.70,hip:[0,-.12,.80]},cd:[.16,.92,-.34],ed:[-1,-.3,0],h:'legs',s:1,w:1.5,trip:.6,dmg:.7},
 butt:{k:['two','spear'],say:'drives the haft into him',wind:{hr:[.34,.06,1.30],wd:[-.10,.30,.95],lean:0,twist:-.40,hip:[0,-.06,.90]},hit:{lean:.22,twist:.60,hip:[0,.14,.86]},end:{hr:[.10,.40,1.30],wd:[.10,-.92,.36],lean:.22,twist:.66,hip:[0,.12,.86]},cd:[.10,-.92,.36],ed:[0,0,1],h:'body',s:0,w:1,butt:.42,dmg:.4,push:1.6,stag:.5},
 whirl:{k:['two'],say:'turns the whole circle',wind:{hr:[.40,-.06,1.24],wd:[.88,-.36,.16],lean:.06,twist:-.95,hip:[0,0,.84]},hit:{lean:.20,twist:.20,hip:[0,.08,.84]},end:{hr:[-.40,.24,1.20],wd:[-.95,.16,.20],lean:.12,twist:1.0,hip:[0,.06,.86]},cd:[.18,.97,.02],ed:[-1,0,0],h:'body',s:1,w:.8,turn:1,heavy:1,wide:1,skill:.4,dmg:1.15},
 offcut:{k:['dual'],off:1,say:'cuts with the other hand',wind:{hl:[-.58,-.08,1.36],sn:[-.74,-.50,.44],lean:.04,twist:.62,hip:[0,0,.90]},hit:{lean:.12,twist:-.15,hip:[0,.10,.88]},end:{hl:[.30,.36,1.12],sn:[.92,.34,.04],lean:.12,twist:-.66,hip:[0,.08,.88]},cd:[-.16,.98,.06],ed:[0,0,0],h:'body',s:-1,w:2,dmg:.85,fast:.8},
 cross:{k:['dual'],both:1,say:'shears with both blades',wind:{hr:[.68,-.04,1.42],wd:[.82,-.16,.54],hl:[-.68,-.04,1.42],sn:[-.82,-.16,.54],lean:-.10,twist:0,hip:[0,-.06,.94]},hit:{lean:.28,twist:0,hip:[0,.14,.84]},end:{hr:[-.16,.48,1.10],wd:[-.72,.68,-.10],hl:[.16,.48,1.10],sn:[.72,.68,-.10],lean:.34,twist:0,hip:[0,.14,.82]},cd:[-.30,.95,.06],ed:[-1,0,0],h:'body',s:0,w:1.2,dmg:1.6},
 bash:{sh:1,say:'slams with the shield',wind:{hl:[-.34,.06,1.16],sn:[-.1,1,.05],lean:-.06,twist:.48,hip:[0,-.08,.90]},hit:{lean:.30,twist:-.48,hip:[0,.18,.86]},end:{hl:[-.06,.56,1.26],sn:[0,1,.1],lean:.24,twist:-.42,hip:[0,.14,.87]},h:'body',s:0,w:1,shield:1,dmg:.35,push:1.5,stag:.4},
 rim:{sh:1,say:'punches the shield rim at his face',wind:{hl:[-.36,.02,1.30],sn:[-.2,.7,-.7],lean:-.04,twist:.50,hip:[0,-.06,.92]},hit:{lean:.24,twist:-.50,hip:[0,.18,.90]},end:{hl:[-.04,.58,1.54],sn:[0,.35,-.94],lean:.22,twist:-.44,hip:[0,.14,.90]},h:'head',s:0,w:.5,shield:1,rim:1,dmg:.6,stag:.45},
 kick:{say:'kicks',wind:{lean:-.06,twist:.15,hip:[0,-.04,.94]},hit:{lean:-.32,twist:-.10,hip:[0,.10,.95]},end:{lean:-.05,twist:0,hip:[0,.06,.93]},h:'body',s:0,w:.8,kick:.92,dmg:.25,push:1.5,stag:.35},
 trip:{say:'kicks his feet out',wind:{lean:.10,twist:.30,hip:[0,-.02,.84]},hit:{lean:-.10,twist:-.30,hip:[.04,.08,.78]},end:{lean:.04,twist:0,hip:[0,.04,.88]},h:'legs',s:0,w:.4,kick:.26,dmg:.15,trip:.6},
 headbutt:{say:'cracks his head into him',wind:{lean:-.30,hp:-.40,twist:0,hip:[0,-.10,.92],hl:[-.40,.36,1.2],hr:[.44,.26,1.1]},hit:{lean:.46,hp:.50,twist:0,hip:[0,.20,.90],hl:[-.40,.30,1.16],hr:[.44,.24,1.08]},end:{lean:.30,hp:.10,hip:[0,.12,.89]},h:'head',s:0,w:.3,body:.52,dmg:.55,stag:.6},
 tackle:{say:'charges into him',wind:{lean:.10,twist:-.30,hip:[0,-.12,.82],hl:[-.30,.30,1.1],hr:[.40,.10,1.0]},hit:{lean:.74,twist:.30,hip:[0,.26,.72],hl:[-.22,.44,1.2],hr:[.30,.36,1.1]},end:{lean:.62,twist:.20,hip:[0,.20,.62]},h:'body',s:0,w:.25,body:.50,dmg:.35,trip:.75,push:2,far:.7},
 dirt:{say:'kicks dirt in his eyes',wind:{lean:.06,twist:.20,hip:[0,-.04,.86]},hit:{lean:-.16,twist:-.16,hip:[0,.04,.90]},end:{lean:.04,hip:[0,0,.90]},h:'head',s:0,w:.2,kick:.34,dirt:1,dmg:0,far:.5}};
for(const n in A)A[n].n=n;
/* where a blow lands, in the struck man's own space: [on shield, on weapon, on the body] */
const SPOT={head:s=>[[-.04-.16*s,.44,1.60],[.04-.26*s,.40,1.66],[-.08*s,.12,1.60]],body:s=>[[-.06-.18*s,.46,1.24],[-.02-.32*s,.40,1.28],[-.15*s,.12,1.20]],legs:s=>[[-.10-.12*s,.42,.66],[-.02-.22*s,.44,.62],[-.13*s-.02,.14,.52]]};
const SHN={head:[0,.80,.60],body:[0,1,.08],legs:[0,.95,-.18]},PAR={head:s=>s?[-.15*s,.15,.98]:[-.93,.26,.22],body:s=>[-.10*s-.1,.16,.97],legs:s=>[-.15,.40,-.90]},OPAR={head:s=>s?[.15,.20,.96]:[.90,.30,.28],body:s=>[.12,.20,.96],legs:s=>[.15,.45,-.86]};
/* plug-ins: other files push entries here */
const DEATHS=[],REACTS=[],DODGES=[];
/* ---- men ---- */
let men=[],duels=[],arrows=[],stuck=[],fx=[],blots=[],mode='duel',T=0,slow=1,hold=0,hooks={};
const HP=[2.2,3.4,5];
function nameOf(){return one(FIRST)+' '+one(LAST)}
function roll(st,o={}){/* dream up a whole man */const bw={};BUILDS.forEach((b,i)=>bw[i]=b.w);const b=BUILDS[o.build??pick(bw)],sw={};for(const k in STYLES)sw[k]=STYLES[k].w*(st===0&&(k==='twin'||k==='reaper')?.6:1);const style=o.style||pick(sw),S=STYLES[style],tr=[];const tk=Object.keys(TRAITS),n=R()<.45?1:R()<.75?2:3;while(tr.length<n){const t=one(tk);if(!tr.includes(t)&&!(t==='hot'&&tr.includes('careful'))&&!(t==='careful'&&tr.includes('hot'))&&!(t==='quick'&&tr.includes('clumsy'))&&!(t==='clumsy'&&tr.includes('quick')))tr.push(t)}
  const gift=o.gift===undefined?(R()<.10?one(Object.keys(GIFTS)):null):o.gift;let w=o.w,sh=o.sh;const big=b.n==='huge'||b.n==='barrel-chested';
  if(!w){if(S.two)w=pick({w_great:st?3:.4,w_pole:2,w_maul:big?3:1});else if(S.twin)w='w_falch';else if(style==='duelist')w=pick({w_sword:4,w_spear:1.5,w_falch:1});else if(style==='brawler')w=pick({w_club:st?1:4,w_axe:3,w_mace:2,w_falch:1});else if(style==='wall')w=pick({w_spear:3,w_sword:2,w_mace:2,w_axe:1});else if(style==='dancer')w=pick({w_falch:3,w_sword:3,w_spear:1.5});else w=st?pick({w_sword:4,w_spear:2,w_axe:2,w_mace:1.5,w_falch:1.5}):pick({w_spear:4,w_club:2,w_axe:2,w_sword:1.5})}
  let fz=0;if(!o.w&&self.Arms&&Arms.force&&Arms.force.length){w=Arms.force[Arms.fi=((Arms.fi|0)+1)%Arms.force.length];fz=1}/*lead r9: test hook*/const two=W[w].kind==='two';if(two)sh=null;else if(sh===undefined)sh=S.twin?(R()<.6?'o_knife':'o_falch'):style==='duelist'&&w!=='w_spear'?null:style==='brawler'&&R()<.45?null:style==='dancer'?(R()<.4?null:'sh_plank'):SHS[st];if(st===2&&w==='w_sword'&&!fz)w='w_long';
  return{st,w,sh,style:two&&!S.two?'reaper':sh&&OFF[sh]?'twin':style==='reaper'&&!two?'drill':style==='twin'&&!(sh&&OFF[sh])?'dancer':style,tr,gift,b,k:b.k*rr(.975,1.025),bk:b.bk,hd:b.hd,sw:1+(b.bk-1)*.55,skill:[rr(.22,.42),rr(.46,.66),rr(.74,.90)][st]+(gift?.04:0),look:look(st,style,b),sign:gift?one(Lore.GIFTSIGNS?.[gift]||[GIFTS[gift].sign]):one(SIGNS),name:nameOf(),from:Lore.HOMES&&one(Lore.HOMES),why:Lore.WHY&&one(Lore.WHY),grey:st===2?rr(.3,1):R()<.12?rr(.4,1):0,scars:st===2?1+(R()*2|0):R()<(st?.4:.08)?1:0,dents:st*2,hue:R()}}
const SHS=['sh_plank','sh_round','sh_kite'];
function look(st,style,b){const hair=pick({h_bowl:3,h_long:2.5,h_knot:style==='brawler'||style==='dancer'?3:1,h_curl:2,h_braid:1.2,none:1}),young=b.n==='half-grown',beard=young?'none':pick(st===0?{none:6,b_tash:1.2,b_short:2,b_long:.5}:st===1?{none:2,b_tash:2,b_short:4,b_long:1,b_fork:1}:{b_tash:1.2,b_short:1,b_long:3,b_fork:2.5});
  const helm=pick(st===0?{none:6,m_hood:2,m_fur:1.4,m_kettle:.9}:st===1?{m_cap:4,m_kettle:3,m_great:1,m_hood:1,m_fur:1,none:1.5,m_crest:.4}:{m_tail:3,m_wolf:2.4,m_crest:2.4,m_great:2,none:1.2});
  return{hair:helm==='none'?hair:helm==='m_kettle'||helm==='m_hood'||helm==='m_fur'?'h_back':helm==='m_wolf'||helm==='m_great'||helm==='m_crest'||helm==='m_cap'?'none':'h_back',top:hair,beard:helm==='m_great'?'none':beard,helm,cloak:st===2?R()<.8:R()<.07,fur:st===2?R()<.65:R()<.05,pat:+pick(st===0?{0:5,7:2.5,6:1,3:.8}:{0:3,1:2,2:1.6,3:1.6,4:1.6,5:1.2,6:2}),shd:R()*8|0,war:(style==='brawler'||style==='dancer')&&R()<.30}}
/* add up everything he is into the numbers the engine uses */
const TIMES={dmg:1,hp:1,reg:1,agg:1,flank:1,dodge:1};
function tally(m){const o={dmg:1,spd:0,hp:1,reg:1,agg:STYLES[m.style]?.agg||1,def:0,luck:0,steady:0,feint:STYLES[m.style]?.feint||0,flank:1,arrow:0,loyal:0,timid:0,rip:STYLES[m.style]?.rip||0,crush:W[m.w]?.crush||0,dodge:1,crit:0},add=q=>{if(!q)return;for(const k of['dmg','hp','reg','agg','flank','dodge'])if(q[k])o[k]*=q[k];for(const k of['spd','def','luck','steady','feint','arrow','loyal','timid','rip','crush','crit'])if(q[k])o[k]+=q[k]};add(m.b);add(STYLES[m.style]?.bal);(m.tr||[]).forEach(t=>add(TRAITS[t]));if(m.awake)add(GIFTS[m.gift]);
  // A camp role, an injury, low morale or being the last man changes q and max from outside. Picking up another weapon must not wipe that.
  const was=m.q,b=m.qb;m.qb={...o};
  if(was&&b)for(const k in o)if(was[k]!==b[k])o[k]=TIMES[k]?o[k]*was[k]/b[k]:o[k]+was[k]-b[k];
  const max=HP[m.st]*m.qb.hp*(m.hero||1);m.max=m.maxb?max*(m.max/m.maxb):max;m.maxb=max;m.q=o;return o}
// Every system hangs its own field on a man. Naming them all here, in one order, keeps one object shape for the whole army:
// 500 men with 160 different shapes made every property read in the step a slow lookup.
const LATE={};for(const k of 'sign from why stay q qb max maxb hp lh feet c f r jx jy show myFX mk braced pw myGait myLife pt _cl pr lk po bm foeMove ex rx wm wq wr kx ky rf imp tool lb wnd gore wbl wbo bleed wA maim run dropW dropS wp wml t0 z dieAs poke akCh flashing myWeight frN myCrowd bd pun awake epi awe routed hero officer post holdPost chop staked shoots loaded vib flex cool side slung pack stance myShoot hx hy fled rig shaft footR boltOn nock arcNow stuckN len mud height decision reading s2T sp2 spn sbT s2A fy wbs bj myMo tk bs bsc frd skN akb akd hadSh sbE myMaster mine rq myLh sq steadied wdie wdieT learn risen disarmed flee rest myD _dw row nextFlash akK akLg akdL akOpen sbH hkGo hkFoe hooked lost wcut wend wsh fled0 fleeAt gone broke unarm plN plT plG plA plY calm myClash see miss home out next fast gx gy rec recd q0 bld fx2 sndC sndF sndS sndH sndD sndT sndV _g _impT _nose ct hv hvx hvy'.split(' '))LATE[k]=undefined;
LATE.jq=LATE.jf=LATE.jh=LATE.jl=null;LATE.jw=1;/* joints.js */LATE.kx=LATE.ky=LATE.pt=0;/* written every step: they start as numbers, so a new value needs no new box */
LATE.pace=1;LATE.due=LATE.pdt=LATE.hotT=LATE.left=LATE.now=0;LATE.M2=null;LATE.sdD=LATE.sdS=LATE.sdL=LATE.hrl=null;LATE.sdF=LATE.sdN=0;LATE.svx=LATE.svy=LATE.svh=NaN;/* how often he is worked, see below */
const blank=o=>({x:0,y:0,h:0,hh:0,vx:0,vy:0,tx:0,ty:0,t:0,st:0,sh:'sh_plank',w:'w_spear',style:'drill',tr:[],gift:null,b:BUILDS[0],look:{hair:'h_bowl',beard:'none',helm:'none',pat:0,shd:0},hue:R(),skill:.35,seed:R(),k:1,bk:1,hd:1,sw:1,air:0,scars:0,morale:1,shieldHP:1,dents:0,grey:0,kills:0,g:0,gt:rr(1,4),fight:false,clip:null,duel:null,dead:false,P:new Float32Array(NP),Q:null,M:new Float32Array(192),fl:[0,0,0,0],fr:[0,0,0,0],cl:[0,0],clv:[0,0],J:new Float32Array(6),V:new Float32Array(6),fall:0,slide:0,ph:R()*9,amb:rr(0,6),trail:[],stam:1,last:'',name:'',insp:0,blind:0,...LATE,...o});
function man(o){const m=blank(o);m.q=m.qb=m.maxb=undefined;
 tally(m);m.hp=m.max;m.h=m.hh=o.h??0;m.tx=m.x;m.ty=m.y;m.lh=W[m.w]?.lh||0;m.Q=Float32Array.from(guard(m));m.feet=[foot(m,0),foot(m,1)];men.push(m);return m}
const guard=m=>{const g=guard0(m);return PLUG.guard?PLUG.guard(m,g):g},guard0=m=>{if(m.w==='')return m.fight?BPR:BP;const k=kindOf(m);if(k==='xbow')return m.fight?XPR:XP;if(!m.fight)return k==='two'?RP2:k==='dual'?RPD:RP[m.w==='w_spear'?0:Math.max(1,m.st)];const a=(k==='blade'||k==='axe')&&GSP[m.style]&&(m.style!=='wall'||shieldy(m))?GSP[m.style]:GP[k];return a[m.g%a.length]};
const STF={_:[[-.15,.25],[.17,-.21]],wall:[[-.17,.22],[.20,-.18]],duelist:[[-.10,-.24],[.10,.32]],dancer:[[-.11,.22],[.12,-.20]],brawler:[[-.21,.20],[.23,-.18]],reaper:[[-.18,.26],[.20,-.24]],bow:[[-.05,.24],[.10,-.20]],xbow:[[-.11,.22],[.16,-.18]],kneel:[[-.13,.30],[.15,-.34]],xload:[[-.19,-.04],[.12,.20]]},STR=[[-.14,.06],[.15,-.06]];
function ideal(m,i){if(PLUG.ideal){const p=PLUG.ideal(m,i);if(p)return p}const s=(m.fight?STF[m.stance]||STF[m.style]||STF._:STR)[i],k=m.k*(m.fight&&!m.stance&&PLUG.wideness?PLUG.wideness(m):1),a=m.h-Math.PI/2,c=Math.cos(a),n=Math.sin(a);return[m.x+(c*s[0]-n*s[1])*k+m.vx*.17,m.y+(n*s[0]+c*s[1])*k+m.vy*.17]}
function foot(m,i){const p=ideal(m,i);return{x:p[0],y:p[1],z:.07,h:m.h+(i?-.25:.15),u:1,pit:0}}
const toL=(m,p)=>{const a=-(m.h-Math.PI/2),c=Math.cos(a),n=Math.sin(a),x=p[0]-m.x,y=p[1]-m.y,k=1/(m.k||1);return[(c*x-n*y)*k,(n*x+c*y)*k,p[2]*k]},toW=(m,p)=>{const k=m.k||1,a=m.h-Math.PI/2,c=Math.cos(a)*k,n=Math.sin(a)*k;return[m.x+c*p[0]-n*p[1],m.y+n*p[0]+c*p[1],p[2]*k]};
const busy=m=>m.clip&&!m.clip.soft,gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),jolt=(m,o)=>{const s=m.q.steady?.6:1;for(const k in o)m.V[k]+=o[k]*s*rr(.8,1.2)};
/* jolt channels: 0 lean 1 roll 2 twist 3 back/forth 4 down 5 head */
// Clips and duels are read many times a step as well, and get their fields up front for the same reason.
const CLIP={},DUEL={};for(const k of 'name t keys dur Ti on fire con con2 lunge lt side turn kick swing off face heavy gold long back bt kd turn2 soft weak guarding locked down dead rate whirl wt react pulses pdir frd wk sF sFz sFt sk skD pun maim myD defName ph len chk probe keep flinch fl akDown akL0 akL1 my my2 dr blockreel mine fin finDone kickFirst slip kst pl sl bk graze cMute stabAfter'.split(' '))CLIP[k]=undefined;
for(const k of 'a b t q lock ang cx cy want turn free age tempo myClash my tac qt bindW resume cho pw dr lam uu sd'.split(' '))DUEL[k]=undefined;
CLIP.t=CLIP.dur=0;CLIP.Ti=1e9;
const clipOf=(name,keys,o)=>({...CLIP,name,t:0,keys,...o}),duelOf=(a,b,o)=>({...DUEL,a,b,...o});
// The first time a field holds a new kind of value (a fraction where there were whole numbers, a man where there was nothing), the
// browser throws away the fast code of everything that reads such a record, and the step takes three times as long while it is made
// again. That happened all through a battle. One spare record of each sort is written in every way before the first fight.
function season(o){for(const k in o){const v=o[k];if(typeof v==='number'){o[k]=v+.5;o[k]=.25}else if(v===undefined||v===null||typeof v!=='object'){o[k]=.5;o[k]='';o[k]={};o[k]=null}else{o[k]=null;o[k]=v}}return o}
{const s=sd;season(blank({}));sd=s;season(clipOf('',[],{}));season(duelOf(null,null,{}))}
function play(m,name,keys,o={}){const g=guard(m);const c=clipOf(name,[[0,Float32Array.from(m.Q),0],...keys.map(([t,p,e])=>[t,over(g,p),e||0])],o);c.dur=keys[keys.length-1][0];c.Ti??=1e9;m.clip=c;return c}
const say=(m,s)=>{if(mode==='duel')hooks.say?.(`${m.name} ${s}`)},note=s=>{if(s&&(mode==='band'||mode==='duel'||mode==='shoot'))hooks.say?.(s)},hit=s=>{if(mode==='duel'||mode==='band')hold=Math.max(hold,s)},shake=s=>hooks.shake?.(s);
/* ---- what can he do right now, and what does he feel like doing ---- */
function choices(a,d){const k=kindOf(a),S=STYLES[a.style]||STYLES.drill,D=gap(a,d)/a.k,c={};for(const n in A){const q=A[n];if(q.k&&!q.k.includes(k))continue;if(q.wpn&&(!self.Arms||!Arms.on||!q.wpn.includes(a.w)))continue;/*lead r9*/if(q.sh&&!shieldy(a))continue;if(q.skill&&a.skill<q.skill)continue;if(n===a.last||PLUG.can&&!PLUG.can(a,q,d))continue;if((q.shield||q.kick||q.body)&&D>1.72+(q.far||0))continue;const w=q.w*(S.like[n]??1)*(a.learn?.[n]||1)*(PLUG.like?PLUG.like(a,q,d):1);if(w>0)c[n]=w}return c}
/* ---- one exchange ---- */
// Shield condition is a fraction of the original board, shared with wreck and campaign saves.
function wear(d,force){
  const next=(d.shieldHP??1)-force/(Fight.shields?.[d.sh]?.dur||1);
  d.shieldHP=next<1e-8?0:Math.min(1,next);
  d.dents=Math.max(d.dents||0,Math.round(9*(1-d.shieldHP)));/* an old scarred board doesn't heal at the first blow */
}
function quality(a,d,q){
  if(q.kick||q.body||q.shield||q.butt)return 1;
  const w=(q.off&&OFF[a.sh])||W[a.w],sweet=q.tip?w.L:w.r;
  const contact=gap(a,d)/a.k-.65;
  const shaft=a.w==='w_spear'||a.w==='w_pole';
  const miss=Math.max(0,Math.abs(contact-sweet)-.24)/w.L;
  return clamp(1.04-miss*(shaft?1.05:.52),shaft?.32:.62,1.04);
}
function canBack(m,len=.72){
  const x=m.x-Math.cos(m.h)*len,y=m.y-Math.sin(m.h)*len;
  return !Fight.obstacles.some(([ox,oy,w,h])=>Math.abs(x-ox)<w+.25&&Math.abs(y-oy)<h+.25)
    && !men.some(b=>b!==m&&!b.see&&Math.hypot(x-b.x,y-b.y)<(b.dead?.57:.65));
}
function attack(a,d,o={}){PLUG.begin&&PLUG.begin(a,d,o);const w=W[a.w],c=choices(a,d),n=o.name||pick(c),q=A[n];if(!q)return;a.last=n;d.foeMove=n;const M=a.q,E=d.q;
  const timing=PLUG.time?PLUG.time(a,d,q,o):NT,fatigue=clamp((.42-a.stam)*3,0,1),rk={...timing,w:timing.w*(1+.23*fatigue),r:timing.r*(1+.35*fatigue)},tired=1-a.stam,v=w.spd*(1+.25*a.skill-.22*tired+M.spd)*rr(.9,1.12)/(q.fast||1),Tw=(o.quick?.20:.36)*(q.tw||1)*rk.w/v,Ts=(q.tip?.13:.155)/v,Ti=Tw+Ts+(q.turn?.16:0);
  const fh=Math.atan2(a.y-d.y,a.x-d.x),off=Math.abs(ang(fh-d.h)),feint=o.feint,side=(off>2?.34:off>1?.16:0)*(PLUG.side?PLUG.side(d):1);
  const modifier=PLUG.def?PLUG.def(d,a,q,o):0;
  let p=.56+.34*(d.skill-a.skill)+(shieldy(d)?.10:0)+E.def+(d.insp>T?.12:0)-.18*(1-d.stam)-(feint?.16:0)-side*M.flank-(d.blind>T?.34:0)-(q.kick||q.shield||q.body?.12:0)+(q.edge||0)+(o.edge||0)-(a.insp>T?.06:0)-rk.p+modifier;const initial=p;let how='hit';
  if(d.clip&&!d.clip.soft&&!o.force)p=PLUG.caught&&PLUG.caught(d)?p*.85:d.clip.name==='cover'?.3:d.clip.down?0:.06;
  const busyChance=p;let held=false;
  if((d.bd||d.c!==undefined)&&side)Fight.orders?.rally(d,-side*M.flank*.64);
  if(!d.t&&Fight.orders?.order==='Shield Wall'&&shieldy(d))p+=.12;
  if(Fight.orders?.player(d)){
    const guard=busy(d)?'':Fight.orders.guard,expected=q.h==='legs'?'low':q.h==='head'?'over':q.s<0?'back':'right';
    p+=guard===expected?.42:guard?-.08:-.22;held=guard===expected&&!q.kick&&!q.body;
  }
  if(R()<p){const z={},S=STYLES[d.style]||STYLES.drill,dk=kindOf(d),low=q.h==='legs';if(shieldy(d)&&!q.kick&&!q.body)z.shield=(low?3:5)*S.def.shield*(d.gift==='wind'&&d.awake?.3:1);if(!q.shield&&!q.kick&&!q.body&&!q.dirt&&W[d.w])z.parry=(dk==='spear'?1.2:3)*S.def.parry;if(dk==='dual'&&!q.shield&&!q.kick&&!q.body)z.off=S.def.off||1.5;z.dodge=(q.kick||q.body?4:q.tip?1.6:1.1+d.skill)*S.def.dodge*E.dodge;how=pick(z)}
  if(held&&how==='dodge')how=shieldy(d)?'shield':'parry';/* he is holding that line: the blow meets it */
  if(o.how)how=o.how;if(how==='shield'&&!shieldy(d))how='parry';if(how==='off'&&kindOf(d)!=='dual')how='parry';
  if(Fight.inspecting){
    const skill=.34*(d.skill-a.skill),shield=shieldy(d)?.10:0,stamina=-.18*(1-d.stam),flank=-side*M.flank,bait=feint?-.16:0;
    const other=initial-(.56+skill+shield+stamina+flank+bait+modifier);
    d.decision={at:T,n,how,chance:clamp(p,0,1),forced:!!o.how,
      parts:{base:.56,skill,shield,stamina,flank,feint:bait,hooks:modifier,other,busy:busyChance-initial,orders:p-busyChance}};
  }
  const D={x:d.x,y:d.y,h:fh,k:d.k},sp=SPOT[q.h](q.s),lc=how==='shield'?sp[0]:how==='parry'||how==='off'?sp[1]:sp[2],C=toW(D,[lc[0]+rr(-.03,.03),lc[1],lc[2]+rr(-.05,.05)]);
  let cd=q.cd||[0,1,0];const ow=q.off?OFF[a.sh]:w,r=q.butt?-q.butt:q.tip?ow.L:ow.r,sideL=(q.side||0)*(R()<.5?1:-1),H0=Math.atan2(d.y-a.y,d.x-a.x),ax=a.x+Math.sin(H0)*sideL,ay=a.y-Math.cos(H0)*sideL,H=Math.atan2(d.y-ay,d.x-ax),L=toL({x:ax,y:ay,h:H,k:a.k},C);
  /* low targets: tip the blade down so the hand stays where an arm can reach */
  if(!q.butt&&r>0&&L[2]<.86*a.k){const z=Math.max(-.85,(L[2]/a.k-.86)/r),h=Math.sqrt(Math.max(.05,1-z*z)/(cd[0]*cd[0]+cd[1]*cd[1]||1));cd=[cd[0]*h,cd[1]*h,z]}const need=(q.kick?L[1]-.86:q.shield?L[1]-.66:q.body?L[1]-q.body:L[1]-cd[1]*r-.60)*a.k,lunge=clamp(need,-.12,1.15+(q.far||0));
  const w0=tame(q.wind,rk.big*1.09),wind=o.quick&&w0.twist?{...w0,twist:w0.twist*.8}:w0,nocon=q.kick||q.body;let con=nocon?null:q.shield?{k:'shield',C,n:q.rim?[0,.35,-.94]:[0,1,0],e:q.rim?.24:0}:q.off?{k:'off',C,d:cd,r}:{k:'weapon',C,d:cd,r};const con2=q.both&&OFF[a.sh]?{k:'off',C,d:[-cd[0],cd[1],cd[2]],r:OFF[a.sh].r}:null;
  let t1=feint?.06:0;const keys=feint?[[Tw*.55,tame(A[feint].wind,1.09),1],[Tw+.06,wind,1]]:q.air||q.n==='leap'?[[Tw*.45,{...wind,air:0,hip:[0,-.02,.72],lean:.2},0],[Tw,wind,1]]:[[Tw+(q.turn?.16:0),wind,1]],hitP={...q.hit,...(q.shield?{hl:q.end.hl,sn:q.end.sn}:nocon?{}:q.off?{hl:q.end.hl,sn:cd}:{hr:q.end.hr,wd:cd,...(q.both?{hl:q.end.hl,sn:con2?con2.d:undefined}:{})}),ed:q.ed};
  const blocked=how==='shield'||how==='parry'||how==='off';keys.push([Ti+t1,hitP,2]);
  if(blocked&&!q.shield&&!q.off)keys.push([Ti+t1+.09,{hr:[mix(q.wind.hr[0],.34,.4),.12,mix(q.wind.hr[2],1.2,.3)],wd:[q.wind.wd[0]*.6+.05,.25,q.wind.wd[2]+.35],lean:.02,twist:(q.wind.twist||0)*.45,hip:[0,-.02,.90]},1],[Ti+t1+.42*rk.r/v,{},0]);
  else{const x=q.heavy?1.35:1;keys.push([Ti+t1+.13,{...q.end,ed:q.ed},1],[Ti+t1+(how==='dodge'?.30:.16)*x*rk.r,{...q.end,ed:q.ed},0],[Ti+t1+(how==='dodge'?.68:.50)*x*rk.r/v,{},0])}
  let xo=null;if(PLUG.keys){const r=PLUG.keys(a,d,q,keys,{Ti:Ti+t1,how,o,blocked,v,Tw,Ts});if(r){if(r.shift)t1+=r.shift;xo=r.opts||null}}
  play(a,n,keys,{Ti:Ti+t1,con:con&&{...con,hold:blocked?.03:.05},con2:con2&&{...con2,hold:.05},lunge,lt:Math.min(q.far?.34:.24,Ti),side:sideL,turn:q.turn?1:0,kick:q.kick,swing:!nocon&&!q.shield&&!q.tip&&!q.butt,off:q.off,face:H,heavy:q.heavy,gold:o.flash,long:q.ring||q.turn&&q.wide?1:0,...(xo||{})});
  a.stam=Math.max(.15,a.stam-(q.heavy?.15:.10));const react=clamp(.30-.10*d.skill,.16,.3),De=Ti+t1,be=Math.max(0,De-react);
  if(PLUG.defend&&PLUG.defend(d,a,q,how,{be,De,react,lc,C,fh,o}));
  else if(how==='shield'){const n_=SHN[q.h],lw=q.h==='legs';play(d,'block',[[be,{},0],[De,{hip:[0,-.04,lw?.78:q.h==='head'?.88:.87],lean:lw?.30:.10,twist:.22,hl:[lc[0],lc[1]-.1,lc[2]],sn:n_,hp:.05},1],[De+.16,{hl:[lc[0]*.8,lc[1]-.20,lc[2]-.02],sn:n_,hip:[0,-.08,.86],lean:.02,twist:.16},1],[De+.40,{},0]],{Ti:De,con:{k:'shield',C,n:n_,hold:.05},guarding:1,face:fh})}
  else if(how==='parry'){const pd=PAR[q.h](q.s),tw=kindOf(d)==='two',rp=tw?.16:W[d.w].kind==='spear'?.30:W[d.w].L*.42;play(d,'parry',[[be,{},0],[De,{hip:[0,-.02,q.h==='legs'?.80:.90],lean:.06,twist:q.s>0?.35:-.15,wd:pd,hr:[lc[0]-pd[0]*rp,lc[1]-pd[1]*rp,lc[2]-pd[2]*rp]},1],[De+.14,{wd:[pd[0]-.3*(q.s||1),pd[1]+.2,pd[2]],hr:[lc[0]-pd[0]*rp-.12*(q.s||-1),lc[1]-.02,lc[2]-pd[2]*rp],twist:q.s>0?.5:-.3,lean:.05},1],[De+.38,{},0]],{Ti:De,con:{k:'weapon',C,d:pd,r:rp,hold:.05},face:fh})}
  else if(how==='off'){const pd=OPAR[q.h](q.s),rp=OFF[d.sh].L*.5;play(d,'catch',[[be,{},0],[De,{hip:[0,-.02,q.h==='legs'?.80:.90],lean:.08,twist:-.2,sn:pd,hl:[lc[0]-pd[0]*rp,lc[1]-pd[1]*rp,lc[2]-pd[2]*rp],hr:[.50,-.02,1.2],wd:[.4,-.2,.9]},1],[De+.14,{sn:[-.5,.4,.75],hl:[-.46,.34,1.3],hr:[.46,.0,1.24],wd:[.3,-.1,.95],twist:.2},1],[De+.36,{},0]],{Ti:De,con:{k:'off',C,d:pd,r:rp,hold:.05},face:fh})}
  else if(how==='dodge'){const lw=q.h==='legs',hd=q.h==='head',z={back:1.2};if(lw)z.hop=2.5;if(hd&&q.s)z.duck=3;if(!lw)z.lean=hd?1.4:.7;if(q.tip||!q.s)z.step=2.6;if(d.gift==='wind'&&d.awake)z.step=(z.step||0)+6;for(const x of DODGES){const w=x.w(q,d);if(w>0)z[x.n]=w}if(!canBack(d)){for(const x of DODGES)if(x.back)delete z[x.n];delete z.back;z.duck??=1}const kd=pick(z),XD=DODGES.find(x=>x.n===kd),P=XD?XD.pose:{back:{hip:[0,-.12,.92],lean:-.10,hp:-.1,hl:[-.34,.26,1.22]},lean:{hip:[0,-.04,.88],lean:-.62,hp:.30,twist:rr(-.2,.2),hl:[-.50,.26,1.0],hr:[.56,.10,1.05]},duck:{hip:[0,.04,.56],lean:.55,hp:-.3,hl:[-.24,.42,1.0],hr:[.40,.10,.80]},hop:{air:.42,hip:[0,0,.80],lean:.16,hl:[-.46,.24,1.30],hr:[.52,.10,1.3]},step:{hip:[.06,0,.84],lean:.10,twist:.55,roll:.12}}[kd];if(XD)play(d,'dodge',[[be,XD.pre||{},0],[De,P,1],...(XD.after||[]).map(([t,p,e])=>[De+t,p,e]),[De+(XD.end||.4),{},0]],{Ti:De,back:XD.back||0,side:(XD.side||0)*(R()<.5?1:-1),bt:react+.04,kd,turn2:XD.spin||0});else play(d,'dodge',[[be,kd==='hop'?{hip:[0,0,.74],lean:.2}:{},0],[De,P,1],...(kd==='hop'?[[De+.16,{hip:[0,0,.74],lean:.24,air:0},2]]:[]),[De+.36,{},0]],{Ti:De,back:kd==='back'?.62:kd==='lean'?.12:0,side:kd==='step'?(R()<.5?.75:-.75):0,bt:react+.04,kd,face:kd==='step'?undefined:fh})}
  a.clip.on=()=>land(a,d,q,n,how,C,o);return Ti+t1}
function land(a,d,q,n,how,C,o){if(d.dead||Fight.field?.intercept(a,d,q))return;const dir=Math.atan2(d.y-a.y,d.x-a.x),du=a.duel&&a.duel===d.duel?a.duel:null,M=a.q,E=d.q,rp=E.rip+(E.def>.2?.1:0);grow(a,d,n);PLUG.land?.(a,d,q,how,du);
  if((q.wide||PLUG.wide&&PLUG.wide(a,q))&&!o.splash)for(const e of men)if(e!==d&&e.t!==a.t&&!e.dead&&!e.see&&Math.hypot(e.x-a.x,e.y-a.y)<reachOf(a)+.45&&Math.abs(ang(Math.atan2(e.y-a.y,e.x-a.x)-dir))<(q.ring?3.2:1.5)&&!(e.clip&&e.clip.down)&&R()<.7)R()<.45?hurt(e,q.h,W[a.w].dmg*.6,Math.atan2(e.y-a.y,e.x-a.x),a,q,null):stagger(e,Math.atan2(e.y-a.y,e.x-a.x),.4);
  if(q.dirt){dust([C[0],C[1],.3],10);for(let i=0;i<12;i++)fxp('dust',[mix(a.x,C[0],.5),mix(a.y,C[1],.5),.2],[Math.cos(dir)*rr(1,3),Math.sin(dir)*rr(1,3),rr(1.5,3.2)],rr(.3,.6));if(how==='hit'){d.blind=T+rr(1.2,2);say(a,`${q.say}. ${d.name} can't see!`);play(d,'wince',[[.12,{hl:[-.06,.26,1.60],hp:.3,hy:.5,lean:-.08,twist:.4},1],[.62,{hl:[-.04,.24,1.62],hp:.2,hy:-.3,lean:-.04,twist:.3},0],[.95,{},0]],{weak:1});if(du)du.q=[a,d,{quick:1}]}else say(a,`${q.say}, but ${d.name} turns his head.`);return}
  if(how==='dodge'){const kd=d.clip?.kd;say(a,`${q.say}. ${d.name} ${{duck:'ducks under it',lean:'leans away',hop:'jumps over it',step:'steps aside',back:'is gone'}[kd]||DODGES.find(x=>x.n===kd)?.say||'slips it'}.`);a.stam=Math.max(.1,a.stam-.05);if(du&&R()<.28+.5*d.skill+rp)du.q=[d,a,{quick:1,edge:-.18}];return}
  const push=(q.push||1)*(1+M.crush*.8)*(W[a.w].kind==='axe'?1.2:q.heavy?1.45:1);
  const I=Fight.Defense?.impactOf(a,q)??push;
  if(how==='shield')wear(d,self.Arms?Arms.shd(a,q,.14*I):.14*I);
  PLUG.clash?.(a,d,q,how,C,dir,push);
  const mass=({w_maul:1.5,w_pole:1.3,w_axe:1.25,w_great:1.2})[a.w]||1;
  const stop=clamp(.032*mass*I*(q.heavy?1.3:1),.008,.13);
  if(du&&(how!=='shield'||d.shieldHP>0)&&!a.lk&&!d.clip?.weak&&!a.dead&&!d.maim&&(how==='off'||how==='parry'||how==='shield'&&shieldy(a))
     &&gap(a,d)<1.95&&Fight.Defense?.catches(d,I)&&R()<.33&&lock(a,d,q)){
    du.myClash=null;du.cho=0;du.q=null;du.lock=0;
    self.Arms?.ev('contact',{a,d,q,how,I});return;
  }
  if(how!=='hit')self.Arms?.ev('contact',{a,d,q,how,I});
  if(mode==='duel'||q.heavy)hit(stop);

  if(how==='shield'){jolt(d,{0:-1.6*push,3:-1.5*push,4:-.8,2:-2*(q.s||.4)});jolt(a,{2:-2.2*(q.s||.5),3:-.6});shove(d,dir,.16*push);chips(C,dir,q.shield?3:q.heavy?16:9);if(q.heavy){shake(.5)}
    if(d.shieldHP<=0){Fight.orders?.rally(d,-.33);d.hadSh=1;d.sh=null;chips(C,dir,26);chips(C,dir,20);hit(.12);hooks.shake?.(.8,dir);self.Arms?.ev('shatter',{d});note(`${a.name||'A blow'} breaks ${d.name?d.name+"'s":'the'} shield!`);stagger(d,dir,.6);return}
    say(a,`${q.say}. ${d.name} takes it on his shield.`);if(R()<(q.stag||0)+(q.heavy?.25:0))stagger(d,dir,.5);else if(du&&R()<.14+.32*d.skill+rp)du.q=[d,a,{quick:1}];else if(du&&R()<.20+.3*a.skill)du.q=[a,d,{quick:1}]}
  else if(how==='parry'||how==='off'){jolt(d,{0:-.8*push,2:-2.4*(q.s||.5),3:-.6*push});jolt(a,{2:-2.4*(q.s||.5),0:-.8});sparks(C,dir,q.heavy?18:9);say(a,`${q.say}. ${d.name} ${how==='off'?'catches it on his off hand':'turns the blade'}.`);if(du){if(how==='off'&&R()<.75)du.q=[d,a,{quick:1,edge:-.12}];else if(R()<.15&&blade(a)&&blade(d))du.lock=1;else if(R()<.24+.42*d.skill+rp)du.q=[d,a,{quick:1,edge:-.06}]}}
  else{let dmg=(q.kick||q.shield||q.body?q.dmg*1.2:W[a.w].dmg*(q.dmg||1)*(q.off?.75:1))*M.dmg*rr(.95,1.05)*quality(a,d,q)*(q.h==='head'?1.15:1)*(PLUG.dmg?PLUG.dmg(a,d):1),arm=self.Arms?Arms.arm(a,d,q):[1,.74,.60][d.st]/*lead r9: weapon vs armour*/,crit=R()<M.crit;if(crit)dmg*=1.6,arm=1;dmg*=arm;PLUG.wound?.(a,d,q,C,dir,dmg);self.Arms?.ev('contact',{a,d,q,how,I});say(a,`${q.say}${q.kick||q.body||q.shield||q.n==='cross'?'':` and hits ${d.name}`}${crit?', straight through the gap':''}.`);if(q.heavy||crit||dmg>1.6){hit(stop);hooks.shake?.(.5,dir)}hurt(d,q.h,dmg,dir,a,q,C)
    if(q.body===.50&&!a.dead)play(a,'sprawl',/* driven back and let go; if the other man falls, contact.js takes him down too */[[.16,{lean:0.76,hip:[0,.18,.64],twist:.1,hp:-.25,hl:[-.30,.44,.90],hr:[.34,.40,.90]},1],[0.36,{lean:.44,hip:[0,.06,.70],hl:[-.32,.42,1.0],hr:[.42,.24,.98]},0],[0.66,{},0]],{weak:1})
    if(du&&!d.dead&&!busy(d)===false&&R()<.12+.3*a.skill+(q.n==='offcut'||kindOf(a)==='dual'?.2:0))du.q=[a,d,{quick:1}]}}
function grow(a,d,n){for(const[x,y,mv]of[[a,d,null],[d,a,n]]){if(x.dead||!x.gift||!x.awake)continue;if(x.gift==='still'){x.skill=Math.min(.99,x.skill+.02);x.stam=1}if(x.gift==='hands'){x.skill=Math.min(.97,x.skill+.022);if(mv){x.learn??={};x.learn[mv]=4}}}d.ex=(d.ex||0)+1;a.ex=(a.ex||0)+1}
const blade=m=>m.w&&W[m.w].kind!=='spear',shove=(m,dir,v)=>{v/=Math.sqrt(m.bk*m.k);m.kx=(m.kx||0)+Math.cos(dir)*v*9;m.ky=(m.ky||0)+Math.sin(dir)*v*9};
/* ---- the gift wakes ---- */
function wake(m){if(!m.gift||m.awake||m.dead)return false;m.awake=true;if(m.bd||m.c!==undefined)Fight.orders?.pulse(m,.5);const f=m.hp/m.max;tally(m);m.hp=Math.max(m.hp,m.max*Math.max(f,.55));m.skill=Math.min(.95,m.skill+.22);m.stam=1;if(GIFTS[m.gift].aura)for(const q of men)if(q.t===m.t&&q!==m&&!q.dead&&gap(q,m)<7){q.insp=T+20;q.hp=Math.min(q.max,q.hp+.8);cheer(q)}hold=Math.max(hold,mode==='battle'?0:.0);hooks.wake?.(m,GIFTS[m.gift]);return true}
function hurt(d,loc,dmg,dir,a,q,C){if(d.dead)return;d.hp-=dmg;d.stam=Math.max(.1,d.stam-.15);const body=q&&(q.kick||q.shield||q.body);if(C&&!body)drops(C,dir,dmg);else if(body)dust([d.x,d.y,.1],3);hooks.hit?.(d);
  if(d.gift&&!d.awake&&mode!=='sim0'&&d.hp<d.max*.55&&(d.hp<=0?R()<.72:R()<.6)){d.hp=Math.max(d.hp,.4);wake(d)}
  const s=q?q.s:0;if(d.hp<=0){if(d.awake&&d.gift==='rise'&&!d.risen){d.risen=1;d.hp=d.max*.5;d.hh=d.h;note(`${d.name||'He'} is down… and he's getting up!`);play(d,'rise',[[.12,{lean:-.3,hip:[0,-.1,.88],hl:[-.62,.1,1.3],hr:[.64,.0,1.35],fall:.25,slide:.1,loose:.4},1],[.5,{...LIE,fall:1.5,slide:.42},2],[1.5,{...LIE,fall:1.5,slide:.42},0],[2.3,{fall:.75,slide:.30,hip:[0,-.1,.62],lean:.55,hl:[-.45,-.25,.75],hr:[.3,.3,.9],loose:.7},0],[2.9,{hip:[0,0,.60],lean:.5,hp:-.3},0],[3.5,{},0]],{weak:1,down:1});return}return die(d,loc,dir,a,q)}
  if(loc==='head'&&dmg>.3&&d.scars<4&&R()<.75)d.scars++;const E=d.q,behind=Math.cos(ang(dir-d.h))>.35;
  if(PLUG.tough&&PLUG.tough(d,dmg,a)){jolt(d,{0:-1.4,2:1.6*(s||.5),5:.6});return}
  if(a&&a.awake&&a.gift==='thunder'&&!body)return fling(d,dir);
  if(q&&q.trip&&R()<q.trip*(E.steady?.6:1))return down(d,dir);if(((q&&q.heavy&&dmg>1.2&&R()<.35)||(dmg>1.15&&R()<.16))&&!E.steady)return R()<.4?fling(d,dir):down(d,dir);if(q&&q.stag&&R()<q.stag)return stagger(d,dir,.7);
  {const z={_:1};REACTS.forEach((x,i)=>{const w=x.w(loc,dmg,s,q,d,behind);if(w>0)z[i]=w});const r=pick(z);if(r!=='_'){const x=REACTS[r];play(d,x.n,x.keys(s||(R()<.5?1:-1),d),{weak:1,...(x.o||{})});shove(d,dir,(x.push??.3)+.14*dmg);return}}
  if(behind)play(d,'lurch',[[.12,{lean:.55,hp:-.35,hip:[0,.14,.84],hl:[-.50,.30,1.0],hr:[.52,.26,1.0]},1],[.40,{lean:.30,hip:[0,.06,.84]},0],[.75,{},0]],{weak:1});
  else if(loc==='legs')play(d,'kneel',[[.14,{hip:[.03,-.02,.60],lean:.34,twist:.2,hp:.1,hl:[-.22,.36,1.0],hr:[.40,.18,.82],wd:[.2,.8,.1]},1],[.75,{hip:[.02,-.02,.58],lean:.28,hp:-.15,hl:[-.16,.40,1.12]},0],[1.15,{},0]],{weak:1});
  else if(loc==='head')play(d,'reel',[[.09,{hp:-.60,hy:-.8*(s||.3),lean:-.30,twist:-.5*(s||.5),hip:[0,-.12,.90],hl:[-.48,.18,1.10],hr:[.54,.02,1.0]},1],[.42,{hp:-.2,hy:.3*(s||.3),lean:-.12,hip:[0,-.08,.88],hl:[-.40,.24,1.0]},0],[.80,{},0]],{weak:1});
  else if(s&&dmg>.9&&R()<.3){const c=play(d,'spun',[[.14,{lean:.16,twist:-.9*s,hl:[-.56,.1,1.2],hr:[.6,.1,1.2],hip:[0,0,.88]},1],[.50,{lean:.20,hip:[0,-.04,.84]},0],[.80,{},0]],{weak:1});c.whirl=-2*Math.PI*s;c.wt=.5}
  else play(d,'flinch',[[.10,{lean:.44,twist:-.46*(s||.4),hip:[0,-.14,.84],hl:[-.22,.26,.98],hr:[.30,.16,.90],hp:.25},1],[.38,{lean:.26,hip:[0,-.08,.85],hp:0},0],[.74,{},0]],{weak:1});
  shove(d,dir,.30+.14*dmg)}
function stagger(d,dir,v){if(d.dead)return;play(d,'stagger',[[.12,{lean:-.36,hip:[0,-.16,.90],hl:[-.60,.10,1.24],hr:[.62,.0,1.20],hp:-.1},1],[.45,{lean:.10,hip:[0,-.04,.86],hl:[-.44,.22,1.1],hr:[.5,.14,1.0]},0],[.75,{},0]],{weak:1});shove(d,dir,v)}
const LIE={loose:1,hl:[-.60,.02,1.30],hr:[.66,-.04,1.50],wd:[.75,.02,.6],sn:[-.25,.96,.05],hip:[0,0,.90],lean:-.02,hy:.5};
function down(d,dir){hooks.shake?.(.4,dir);say(d,'goes down!');d.hh=d.h;play(d,'down',[[.10,{lean:-.3,hip:[0,-.1,.88],hl:[-.62,.1,1.3],hr:[.64,.0,1.35],fall:.25,slide:.1,loose:.4},1],[.46,{...LIE,fall:1.50,slide:.42},2],[1.05,{...LIE,fall:1.48,slide:.42,hy:-.3,hl:[-.30,.36,1.2]},0],[1.45,{fall:.75,slide:.30,hip:[0,-.1,.62],lean:.55,hl:[-.45,-.25,.75],hr:[.3,.3,.9],loose:.7},0],[1.95,{},0]],{weak:1,down:1});shove(d,dir,.3)}
function fling(d,dir){say(d,'is thrown off his feet!');hit(.10);hooks.shake?.(.8,dir);d.h=d.hh=dir+Math.PI;play(d,'flung',[[.16,{lean:-.5,hip:[0,-.1,.9],hl:[-.7,.2,1.4],hr:[.7,.2,1.5],fall:.7,air:.5,loose:.8},1],[.46,{...LIE,fall:1.55,slide:.42,air:.02},2],[1.35,{...LIE,fall:1.48,slide:.42,hy:-.3},0],[1.85,{fall:.75,slide:.30,hip:[0,-.1,.62],lean:.55,hl:[-.45,-.25,.75],hr:[.3,.3,.9],loose:.7},0],[2.4,{},0]],{weak:1,down:1});shove(d,dir,1.5)}
function die(d,loc,dir,a,q){d.dead=true;d.t0=T;const s=q?q.s||0:0;if(a){a.kills++;PLUG.kill?.(a,d)}say(d,'falls.');if(mode==='band'||mode==='shoot')note(a?`${a.name} ${q&&q.n?'cuts down':'shoots'} ${d.name}.`:`${d.name} falls.`);hit(.14);shake(.6);const K={back:1};if(loc==='head')K.crumple=2;if(loc==='legs'||!s)K.fold=1.6;if(s)K.spin=1.6;K.totter=1;if(q&&q.heavy||a&&a.awake&&a.gift==='thunder')K.flung=5;if(Math.cos(ang(dir-d.h))>.35){for(const k in K)delete K[k];K.pitch=3;K.crumple=1}for(const x of DEATHS){const w=x.w(loc,s,q,a,d,Math.cos(ang(dir-d.h))>.35);if(w>0)K[x.n]=w}const how=pick(K),XX=DEATHS.find(x=>x.n===how),soft=[-.55,.28,1.55],sr=[.60,.2,1.62];let k;d.dieAs=how;
  if(how==='back')k=[[.16,{lean:-.28,hp:-.35,hl:[-.60,.1,1.3],hr:[.62,.0,1.36],wd:[.5,-.2,.8],hip:[0,-.06,.88]},1],[.62,{...LIE,fall:1.50,slide:.45},2],[.72,{...LIE,fall:1.44,slide:.45},1],[.82,{...LIE,fall:1.50,slide:.45},0]];
  if(how==='crumple')k=[[.12,{hp:-.5,hy:.6,lean:-.10,hip:[0,-.04,.86]},1],[.50,{hip:[0,-.02,.50],lean:.12,hp:.45,hl:[-.36,.10,.70],hr:[.40,.08,.72],wd:[.4,.7,-.4],loose:.9},2],[.85,{hip:[0,-.02,.50],lean:.30,hp:.5,hl:[-.34,.12,.66],hr:[.38,.10,.68],loose:.9},0],[1.30,{hip:[0,0,.86],fall:-1.50,slide:-.35,lean:.05,hy:.7,hl:soft,hr:sr,wd:[.3,.3,.9],loose:1},2]];
  if(how==='fold')k=[[.16,{lean:.60,hip:[0,-.12,.78],hl:[-.10,.24,1.02],hr:[.14,.24,1.0],wd:[.6,.6,-.3],hp:.3},1],[.62,{lean:.66,hip:[0,-.04,.50],hl:[-.08,.22,.78],hr:[.14,.22,.76],loose:.9,hp:.4},0],[1.15,{hip:[0,0,.84],fall:-1.50,slide:-.35,lean:.22,roll:.25,hy:-.6,hl:[-.20,.26,1.1],hr:sr,loose:1},2]];
  if(how==='spin')k=[[.20,{lean:.06,twist:-1.0*s,roll:.25*s,hl:[-.64,.1,1.35],hr:[.66,.1,1.30],hip:[0,0,.88],hp:-.2},1],[.70,{...LIE,fall:1.50,slide:.30,roll:.2*s,hy:-.7*s},2],[.80,{...LIE,fall:1.50,slide:.30,roll:.2*s,hy:-.7*s},0]];
  if(how==='totter')k=[[.14,{lean:-.2,hp:-.2,hl:[-.12,.22,1.14],hr:[.5,.1,.9],hip:[0,-.08,.88]},1],[.9,{lean:.18,hp:.3,hl:[-.08,.22,1.12],hr:[.5,.1,.8],wd:[.3,.5,-.8],hip:[.03,0,.84]},0],[1.25,{hip:[0,-.02,.52],lean:.1,hl:[-.10,.22,.86],hr:[.46,.06,.7],loose:.9},2],[1.9,{hip:[0,-.02,.50],lean:-.1,hp:-.4,hl:[-.14,.2,.84],hr:[.48,.04,.66],loose:.9},0],[2.5,{...LIE,hip:[0,0,.84],fall:1.46,slide:.2,hl:[-.2,.2,1.1]},2]];
  if(how==='flung')k=[[.16,{lean:-.5,hip:[0,-.1,.9],hl:[-.7,.2,1.4],hr:[.7,.2,1.5],fall:.7,air:.6,loose:.8},1],[.50,{...LIE,fall:1.60,slide:.45,air:.02},2],[.60,{...LIE,fall:1.40,slide:.45,air:.07},1],[.72,{...LIE,fall:1.50,slide:.45},2]];
  if(how==='pitch')k=[[.14,{lean:.5,hp:-.5,hl:[-.6,.1,1.2],hr:[.62,.1,1.2],hip:[0,.1,.86]},1],[.60,{hip:[0,0,.88],fall:-1.50,slide:-.40,lean:.05,hy:-.6,hl:[-.55,.35,1.5],hr:[.5,.4,1.66],wd:[.3,.3,.9],loose:1},2],[.7,{hip:[0,0,.88],fall:-1.50,slide:-.40,lean:.05,hy:-.6,hl:[-.55,.35,1.5],hr:[.5,.4,1.66],wd:[.3,.3,.9],loose:1},0]];
  if(XX)k=XX.keys(s||(R()<.5?1:-1),d);const c=play(d,'die',k,{dead:1,...(XX?.o||{})});if(how==='spin'){c.whirl=-2.4*s;c.wt=.6}if(how==='totter'){c.back=.7;c.bt=.7;c.Ti=.85}d.hh=d.h;shove(d,dir,XX?(XX.push??.28):how==='flung'?1.7:.28);d.trail.length=0;hooks.die?.(d,a)}
function leverage(m,q={}){
  const wt=Fight.weightOf?.(m,q)||.5,poise=self.Poise?.of(m)??1;
  return m.bk*m.k*(.28+.3*wt+.38*m.stam+.34*poise+.22*m.skill);
}
function disarm(l){
  if(l.disarmed||!W[l.w]||l.shoots)return false;
  l.disarmed=l.w;
  self.Marks?.dropGear(l,1,0);
  l.dropW=0;l.w=l.sh==='o_falch'?'w_falch':'w_club';
  if(l.sh==='o_falch')l.sh=null;
  l.lh=0;l.trail.length=0;l.style=shieldy(l)?'drill':'brawler';
  const hp=l.hp/l.max;tally(l);l.hp=l.max*hp;
  note(`${l.name} loses his weapon and draws a ${W[l.w].nm.toLowerCase()}.`);
  self.Arms?.ev('disarm',{d:l});return true;
}
// Let go: whoever still leans on the other man's blade straightens up at once instead of pushing at nothing.
function unlock(k){
  for(const m of [k.a,k.b]){
    if(m.lk===k)m.lk=null;
    if(!m.lk&&m.clip?.name==='lock')m.clip=null;
  }
}
function resolveLock(d,k){
  const {a,b}=k;
  if(a.clip?.name!=='lock'||b.clip?.name!=='lock')return unlock(k);
  a.lk=b.lk=null;
  const x=leverage(a,k.q),y=leverage(b),w=R()<x*x/(x*x+y*y)?a:b,l=w===a?b:a;
  const dir=Math.atan2(l.y-w.y,l.x-w.x);
  w.clip=l.clip=null;
  for(const m of [a,b]){
    m.stam=Math.max(.1,m.stam-(m===w?.06:.13));
    self.Poise?.strain(m);
  }
  const roll=R();
  if(roll<.045&&disarm(l))stagger(l,dir,.42);
  else if(roll<.43){
    attack(w,l,{name:roll<.23||!A.pommel?'headbutt':'pommel',quick:1,edge:-.3});
  }else if(roll<.72)d.q=[w,l,{quick:1,edge:-.24}];
  else{
    play(w,'shove',[[.12,{hl:[-.14,.60,1.28],hr:[.2,.46,1.3],lean:.34},1],[.42,{},0]]);
    stagger(l,dir,.75);
  }
  d.t=.12;d.resume=T+.85;
}
function lock(a,b,q){const bl=blade(a)&&blade(b)&&(R()<.7||!shieldy(a)||!shieldy(b)),D=rr(.55,1.4),n=bl?'blades':'shields';if(!bl&&!(shieldy(a)&&shieldy(b)))return false;a.lk=b.lk={a,b,q,bl,t:0,D,s:R()*6};for(const m of[a,b])play(m,'lock',[[.22,bl?{hr:[.10,.40,1.16],wd:[-.2,.5,.84],lean:.30,twist:.18,hip:[0,.08,.84]}:{hl:[-.06,.46,1.22],sn:[0,1,.06],lean:.36,twist:-.2,hip:[0,.10,.80],hr:[.46,-.06,1.0]},1],[D,bl?{hr:[.10,.40,1.2],wd:[-.2,.5,.84],lean:.38,twist:.24,hip:[0,.10,.82]}:{hl:[-.06,.46,1.22],sn:[0,1,.06],lean:.44,twist:-.24,hip:[0,.12,.78],hr:[.46,-.06,1.0]},0],[D+.12,{},0]],{locked:1});say(a,`and ${b.name} lock ${n}.`);return true}
/* ---- pairs of fighters ---- */
function pair(a,b,o={}){if(a.duel)unpair(a.duel);if(b.duel)unpair(b.duel);const d=duelOf(a,b,{t:rr(.2,.9),q:null,lock:0,ang:Math.atan2(b.y-a.y,b.x-a.x),cx:(a.x+b.x)/2,cy:(a.y+b.y)/2,want:0,turn:rr(-.25,.25),free:o.free,age:0});a.duel=b.duel=d;a.fight=b.fight=true;duels.push(d);return d}
function unpair(d){for(const m of[d.a,d.b])if(m.duel===d){m.duel=null;if(m.lk)unlock(m.lk)}const i=duels.indexOf(d);if(i>=0)duels.splice(i,1)}
const TAUNT=[[[.25,{hl:[-.62,.12,1.2],hr:[.66,.1,1.2],wd:[.5,.1,.85],lean:-.14,hp:-.2},1],[.75,{hl:[-.64,.1,1.24],hr:[.68,.08,1.24],wd:[.5,.1,.85],lean:-.16,hp:-.25},0],[1.05,{},0]],
 [[.2,{hr:[.2,.34,1.2],wd:[-.7,.6,.2]},1],[.32,{hr:[.06,.40,1.2],wd:[-.8,.5,.1]},2],[.5,{hr:[.2,.34,1.2],wd:[-.7,.6,.2]},0],[.62,{hr:[.06,.40,1.2],wd:[-.8,.5,.1]},2],[.95,{},0]],
 [[.22,{hr:[.40,.46,1.38],wd:[-.05,1,.1],lean:.05,twist:.3},1],[.60,{hr:[.40,.48,1.42],wd:[-.05,1,.12],lean:.02,twist:.34,hp:-.12},0],[.95,{},0]],
 [[.16,{hr:[.44,.22,1.2],wd:[.6,.2,.75]},0],[.30,{hr:[.44,.22,1.2],wd:[.5,.2,-.8]},0],[.44,{hr:[.44,.22,1.2],wd:[-.5,.3,-.7]},0],[.58,{hr:[.44,.22,1.2],wd:[-.5,.3,.8]},0],[.8,{},0]],
 [[.22,{hr:[.10,.30,1.62],wd:[.02,.05,1],hip:[0,0,.97],lean:0},1],[.62,{hr:[.10,.30,1.62],wd:[.02,.05,1],hip:[0,0,.97],hp:.15},0],[.86,{hr:[.44,.30,.96],wd:[.4,.6,-.5]},1],[1.1,{},0]],
 [[.2,{roll:.22,hy:.3,hip:[.06,0,.90]},0],[.5,{roll:-.22,hy:-.3,hip:[-.06,0,.90]},0],[.85,{},0]]];
function tickDuel(d,dt){const{a,b}=d;if(a.dead||b.dead)return unpair(d);d.age+=dt;
  const player=Fight.orders?.player;
  if(!a.lk&&player&&(player(a)||player(b))){
    const hero=player(a)?a:b,enemy=hero===a?b:a,dist=gap(a,b);
    if(d.cho||d.myClash){d.cho=0;d.myClash=null;d.q=null;d.want=0}/* he takes the reins: drop the choreography that was running */
    hero.hh=Math.atan2(enemy.y-hero.y,enemy.x-hero.x);enemy.hh=hero.hh+Math.PI;
    if(dist>5)return unpair(d);
    if(dist>reachOf(enemy)+.2){enemy.tx=hero.x;enemy.ty=hero.y}
    else{enemy.tx=enemy.x;enemy.ty=enemy.y}
    // The queued answer belongs to the enemy only. The player answers with his own hands.
    if(d.q&&(d.q[0]!==enemy||(d.qt=(d.qt||0)+dt)>1.1)){d.q=null;d.qt=0}
    const near=dist<reachOf(enemy)+.45,able=!enemy.clip||enemy.clip.soft||d.q&&!enemy.clip.weak&&enemy.clip.t>enemy.clip.Ti+.10;
    if(near&&able){
      if(d.q){const o=d.q[2];d.q=null;d.qt=0;attack(enemy,hero,o);d.t=rr(.45,1.2)}
      else if((d.t-=dt)<0&&!busy(hero)){attack(enemy,hero);d.t=rr(.45,1.2)}
    }
    return;
  }
  if(!a.lk&&!(d.resume>T)&&PLUG.duel0&&PLUG.duel0(d,dt))return;const D=gap(a,b),ra=reachOf(a),rb=reachOf(b);const A_=Math.atan2(b.y-a.y,b.x-a.x);a.hh=A_;b.hh=A_+Math.PI;
  const near=d.want||Math.max(ra,rb)*.98+.42;if(a.lk){const k=a.lk;k.t+=dt;const p=Math.sin(k.t*5+k.s)*.25+Math.sin(k.t*2.3+k.s)*.35,v=p*(a===k.a?1:-1);const mx=(a.x+b.x)/2+Math.cos(A_)*v*dt*1.2,my=(a.y+b.y)/2+Math.sin(A_)*v*dt*1.2,h=(k.bl?.62:.60)*(a.k+b.k)/2;a.tx=mx-Math.cos(A_)*h;a.ty=my-Math.sin(A_)*h;b.tx=mx+Math.cos(A_)*h;b.ty=my+Math.sin(A_)*h;k.C=[(a.x+b.x)/2,(a.y+b.y)/2,(k.bl?1.46+.05*Math.sin(k.t*7):1.24)*(a.k+b.k)/2];if(k.bl&&R()<dt*9)sparks(k.C,A_,2);
    if(k.t>k.D||a.clip?.name!=='lock'||b.clip?.name!=='lock')resolveLock(d,k);
    return}
  const dr=((STYLES[a.style]?.drift||1)+(STYLES[b.style]?.drift||1))/2;if(d.free){d.ang=A_+d.turn*dr*dt*(d.want?0:1);if(R()<dt*.4)d.turn=rr(-.45,.45)}else d.ang=A_;
  const mx=d.free?mix((a.x+b.x)/2,d.cx,dt*.4):(a.x+b.x)/2*.5+d.cx*.5,my=d.free?mix((a.y+b.y)/2,d.cy,dt*.4):(a.y+b.y)/2*.5+d.cy*.5,h=near/2;const fixed=m=>busy(m)&&!m.clip.guarding;
  if(!fixed(a)){a.tx=mx-Math.cos(d.ang)*h;a.ty=my-Math.sin(d.ang)*h}if(!fixed(b)){b.tx=mx+Math.cos(d.ang)*h;b.ty=my+Math.sin(d.ang)*h}
  if(PLUG.duel&&PLUG.duel(d,dt,D))return;
  if(d.q){const[x,y,o]=d.q;if(!x.dead&&!y.dead&&(!busy(x)||x.clip.t>x.clip.Ti+.10)&&!(x.clip&&x.clip.weak)){const r=reachOf(x);d.want=r;if(D<r+.45||d.qt>.5){d.q=null;d.qt=0;attack(x,y,o);return}}d.qt=(d.qt||0)+dt;if(d.qt>1.1){d.q=null;d.qt=0}return}
  if(busy(a)||busy(b))return;for(const m of[a,b])if(m.gift&&!m.awake&&(m.ex||0)>7&&R()<.10){wake(m);d.t=.6;return}if(d.lock){d.lock=0;if(D<2.4&&lock(a,b))return}
  d.t-=dt*(d.tempo||1);if(d.t>0)return;const ia=(.35+a.skill)*a.stam*a.q.agg*(a.blind>T?.2:1)*(a.awe>T?.35:1),ib=(.35+b.skill)*b.stam*b.q.agg*(b.blind>T?.2:1)*(b.awe>T?.35:1);let x=R()<ia/(ia+ib)?a:b,y=x===a?b:a;const r=reachOf(x);
  if(x.stam<.35&&R()<.7){d.want=0;d.t=rr(.8,1.6);play(x,'breathe',[[.4,{lean:.38,hip:[0,-.04,.84],hp:-.15,hr:[.34,.16,.86]},0],[1.1,{lean:.30,hip:[0,-.04,.86],hp:-.2},0],[1.5,{},0]],{soft:1});return}
  const u=R();if(u<.08&&D<3&&!d.want){d.t=rr(.4,.9);play(x,'taunt',one(TAUNT),{soft:1});return}
  const far=x.style==='duelist'||x.style==='dancer'?(R()<.3?.5:0):0;d.want=r+far;/* A polearm can keep both men just outside measure. Commit to a short lunge after two seconds. */if(D>r+far+(d.t< -2?.56:.16))return;d.want=0;d.t=rr(.35,1.25)*(1.2-.5*Math.max(a.skill,b.skill))/Math.sqrt((a.q.agg+b.q.agg)/2);if(u<.15&&(blade(a)&&blade(b)||shieldy(a)&&shieldy(b))&&lock(a,b))return;
  const o={};if(far){const c=choices(x,y),f={};for(const n of['lunge','leap','dirt'])if(c[n])f[n]=c[n];if(Object.keys(f).length)o.name=pick(f)}if(!o.name&&kindOf(x)!=='spear'&&kindOf(x)!=='two'&&R()<(x.skill>.45?.16:0)+x.q.feint)o.feint=one(kindOf(x)==='axe'?['over','right']:['over','right','back']);attack(x,y,o);if(R()<.16+.35*x.skill+(kindOf(x)==='dual'?.3:0))d.q=[x,y,{quick:1}]}
/* ---- arrows ---- */
function shoot(from,m,team){const T_=Math.max(.5,Math.hypot(m.x-from[0],m.y-from[1])/rr(24,29)),miss=R()<.30,to=[m.x+(miss?rr(-.9,.9):0),m.y+(miss?rr(-.9,.9):0),miss?.02:rr(1.0,1.5)*m.k];const g=9.8,vz=(to[2]-from[2])/T_+.5*g*T_;arrows.push({p:from.slice(),v:[(to[0]-from[0])/T_,(to[1]-from[1])/T_,vz],t:0,T:T_,m:miss?null:m,to,team})}
function arrive(w){const d=[w.v[0],w.v[1],w.v[2]-9.8*w.T],l=Math.hypot(...d),n=d.map(v=>v/l),m=w.m,add=o=>{stuck.push(o);if(stuck.length>420)stuck.shift()};
  if(!m||m.dead||Math.hypot(m.x-w.to[0],m.y-w.to[1])>.55){const p=w.to;add({p:[p[0],p[1],w.k==='bolt'?.08:.22],d:n,s:R(),k:w.k});dust([p[0],p[1],.05],3);return}
  const front=Math.cos(m.h)*-n[0]+Math.sin(m.h)*-n[1],cov=m.clip&&m.clip.name==='cover';
  if(m.awake&&m.gift==='sight'||m.awake&&m.gift==='wind'&&R()<.7){sparks([m.x,m.y,1.3],Math.atan2(n[1],n[0]),7);say(m,'knocks an arrow out of the air!');if(!busy(m))play(m,'swat',[[.08,{hr:[-.2,.5,1.4],wd:[-.8,.4,.4],twist:.5},1],[.4,{},0]]);return}
  if(shieldy(m)&&(cov||(front>.3&&R()<.34+.3*m.skill+m.q.arrow))){const u=rr(-.16,.16),v=rr(-.18,.16),ld=B.local(m,13,n,true),q=ld[1]>-.2?[0,-1,0]:ld;const bolt=w.k==='bolt',dp=bolt?.10:.20;add({m,b:13,p:[u-q[0]*dp,.07-q[1]*dp,v-q[2]*dp],d:q,s:R(),k:w.k});if(bolt){jolt(m,{0:-1.2,3:-1.4});shove(m,Math.atan2(n[1],n[0]),.25);if(R()<.38){say(m,'is hit right through his shield.');note(mode!=='duel'?`A bolt goes through ${m.name}'s shield.`:'');hurt(m,'body',rr(.5,1.1)*[1.1,.8,.6][m.st],Math.atan2(n[1],n[0]),w.by||null,null,B.world(m,1,0,.1,.3));return}}jolt(m,{0:-1.2,3:-.9,4:-.5});wear(m,bolt?.17:.075);Fight.syncWear?.(m);if(!m.shieldHP){if(Fight.wreck)Fight.wreck.breakShield(m);else m.sh=null}chips(B.world(m,13,u,.09,v),Math.atan2(n[1],n[0]),4);say(m,'catches an arrow on his shield.');return}
  const b=R()<.72?1:R()<.5?7:10,ld=B.local(m,b,n,true),at=b===1?[rr(-.1,.1),0,rr(.12,.36)]:[0,0,.20],dep=b===1?.30:.26;add({m,b,p:[at[0]-ld[0]*dep,at[1]-ld[1]*dep,at[2]-ld[2]*dep],d:ld,s:R(),k:w.k});say(m,b===1?'takes an arrow in the body.':'takes an arrow in the leg.');{const bolt=w.k==='bolt',by=w.by||null,cr=by&&R()<by.q.crit;if(bolt)shove(m,Math.atan2(n[1],n[0]),.35);hurt(m,b===1?'body':'legs',(bolt?rr(1.4,2.7)*[1.1,.85,.68][m.st]:rr(.95,2.0)*[1.1,.72,.48][m.st])*(cr?1.6:1)*(by?by.q.dmg:1),Math.atan2(n[1],n[0]),by,bolt&&R()<.5?{stag:.6,s:0}:null,B.world(m,b,...at))}}
function tickArrows(dt){for(let i=arrows.length;i--;){const w=arrows[i];w.t+=dt;const m=w.m;if(m&&!m.dead&&!w.al&&w.T-w.t<.46){w.al=1;if(shieldy(m)&&!busy(m)&&R()<.28+.62*m.skill+m.q.arrow){const n=[-w.v[0],-w.v[1],-(w.v[2]-9.8*w.T)],l=Math.hypot(...n),u=n.map(v=>v/l),C=[m.x+u[0]*.42,m.y+u[1]*.42,(1.34+u[2]*.46)*m.k],a=toL({h:m.h,x:0,y:0,k:1},u),De=Math.max(.12,w.T-w.t);play(m,'cover',[[De*.8,{hl:[-.02,.34,1.50],sn:a,lean:.16,hip:[0,-.04,.76],hp:.15,twist:.2},1],[De+.5,{hl:[-.02,.34,1.46],sn:a,lean:.18,hip:[0,-.04,.76],hp:.1,twist:.2},0],[De+.85,{},0]],{Ti:De,con:{k:'shield',C,n:a,hold:.45},guarding:1})}}
    if(w.t>=w.T){arrows.splice(i,1);arrive(w)}}}
/* ---- paint flecks ---- */
const fxp=(k,p,v,l)=>{if(fx.length<300)fx.push({k,p:p.slice(),v,l,t:0})};
function sparks(p,dir,n=9){for(let i=0;i<n;i++){const a=dir+rr(-2.6,2.6),s=rr(1,4.4);fxp('spark',p,[Math.cos(a)*s,Math.sin(a)*s,rr(.5,3.8)],rr(.12,.36))}}
function chips(p,dir,n){for(let i=0;i<n;i++){const a=dir+Math.PI+rr(-1.2,1.2),s=rr(.5,2.4);fxp('chip',p,[Math.cos(a)*s,Math.sin(a)*s,rr(.6,3)],rr(.4,.8))}}
function drops(p,dir,d){for(let i=0;i<3+d*4;i++){const a=dir+rr(-.8,.8),s=rr(.4,2.2);fxp('drop',p,[Math.cos(a)*s,Math.sin(a)*s,rr(.2,2)],rr(.35,.6))}if(mode!=='battle'||R()<.3){const s=rr(.4,1.1);blots.push([p[0]+Math.cos(dir)*s,p[1]+Math.sin(dir)*s,R()*6.28,rr(.5,1)*Math.min(1.5,.5+d*.4),R()]);if(blots.length>170)blots.shift()}}
function dust(p,n){for(let i=0;i<n;i++)fxp('dust',[p[0]+rr(-.2,.2),p[1]+rr(-.2,.2),.05],[rr(-.4,.4),rr(-.4,.4),rr(.15,.5)],rr(.4,.8))}
/* ---- every man, every frame ---- */
const AMB=[[[.5,{hy:.5,twist:.15},0],[1.3,{hy:.55,twist:.15},0],[1.8,{},0]],[[.5,{hy:-.5,twist:-.05},0],[1.4,{hy:-.45},0],[1.9,{},0]],[[.5,{hip:[.05,0,.94],roll:.06},0],[1.6,{hip:[.05,0,.94],roll:.05},0],[2.1,{},0]],[[.4,{hp:.35,lean:.10},0],[1.2,{hp:.38,lean:.12},0],[1.6,{},0]],[[.3,{hp:-.3,lean:-.08,hl:[-.5,.1,1.1]},0],[.9,{hp:-.35,lean:-.10,hl:[-.52,.08,1.14]},0],[1.4,{},0]]];
const CHEER=[[.18,{hr:[.34,.10,1.86],wd:[.1,.05,1],lean:-.14,hp:-.3,hl:[-.5,.2,1.2]},1],[.36,{hr:[.34,.16,1.62],wd:[.1,.2,1],lean:-.02,hp:-.2,hl:[-.5,.2,1.1]},0],[.54,{hr:[.34,.10,1.90],wd:[.1,.05,1],lean:-.14,hp:-.3,hl:[-.5,.2,1.25]},1],[.95,{},0]],JUMP=[[.14,{hip:[0,0,.78],lean:.16},0],[.34,{hip:[0,0,.97],air:.28,hr:[.36,.08,1.90],wd:[.1,0,1],hl:[-.52,.14,1.5],lean:-.10},1],[.52,{hip:[0,0,.80],air:0,lean:.12,hr:[.36,.1,1.7],wd:[.1,0,1]},2],[.85,{},0]],BANG=[[.2,{hr:[.22,.30,1.24],wd:[-.7,.5,.5],hl:[-.22,.36,1.12],sn:[0,1,0]},1],[.30,{hr:[.06,.42,1.22],wd:[-.8,.5,.3],hl:[-.22,.36,1.12],sn:[0,1,0]},2],[.46,{hr:[.22,.30,1.24],wd:[-.7,.5,.5],hl:[-.22,.36,1.12],sn:[0,1,0]},0],[.56,{hr:[.06,.42,1.22],wd:[-.8,.5,.3],hl:[-.22,.36,1.12],sn:[0,1,0]},2],[.95,{},0]];
const cheer=m=>{if(!m.clip&&!m.dead)play(m,'cheer',R()<.45?CHEER:R()<.5||!shieldy(m)?JUMP:BANG,{soft:1})};
function think(m,dt){m.gt-=dt;m.stam=Math.min(1,m.stam+dt*(m.clip?.02:.12)*m.q.reg);if(m.gt<0){m.gt=rr(1.4,4.5);m.g=R()*4|0}if(!m.fight&&!m.clip&&(m.amb-=dt)<0){m.amb=rr(3,11);play(m,'idle',one(PLUG.amb&&PLUG.amb(m)||AMB),{soft:1})}
  if(m.awake&&m.gift==='heart'&&R()<dt*1.5)for(const q of men)if(q.t===m.t&&q!==m&&!q.dead&&gap(q,m)<5)q.insp=T+2}
function move(m,dt){const c=m.clip;let vx=0,vy=0;const al=c&&c.face!==undefined?c.face:m.h,led=m.hv>T;if(led){/* contact.js takes him the last step to the man he strikes, or keeps him where he is struck */vx=m.hvx;vy=m.hvy}
  else if(c&&(c.lunge||c.side)&&c.lt&&c.t<c.Ti&&c.t>c.Ti-c.lt){const v=c.lunge/c.lt,s=(c.side||0)/c.lt;vx=Math.cos(al)*v+Math.sin(al)*s;vy=Math.sin(al)*v-Math.cos(al)*s}
  else if(c&&(c.back||c.side)&&c.bt&&c.t<c.Ti+.04&&c.t>c.Ti-c.bt){const pace=m.mud?.58:1,v=-(c.back||0)*pace/c.bt,s=(c.side||0)*pace/c.bt;vx=Math.cos(m.h)*v+Math.sin(m.h)*s;vy=Math.sin(m.h)*v-Math.cos(m.h)*s}
  else if(!m.dead&&(!c||c.soft||c.guarding||c.locked)){const dx=m.tx-m.x,dy=m.ty-m.y,d=Math.hypot(dx,dy),s=Math.min(d*5,(m.run||(m.fight?2.1:1.45))*(1+m.q.spd));if(d>.015){vx=dx/d*s;vy=dy/d*s}}
  const k=1-Math.exp(-dt*(led||c&&(c.lunge||c.back||c.side)?40:9));m.vx+=(vx-m.vx)*k;m.vy+=(vy-m.vy)*k;if(m.kx||m.ky){const e=Math.exp(-dt*9);m.x+=m.kx*dt;m.y+=m.ky*dt;m.kx*=e;m.ky*=e;if(Math.abs(m.kx)+Math.abs(m.ky)<.02)m.kx=m.ky=0}
  m.x+=m.vx*dt;m.y+=m.vy*dt;if(c&&c.whirl&&c.t<c.wt)m.h+=c.whirl*dt/c.wt;else if(!m.dead){if(c&&c.turn&&c.t<c.Ti-.05)m.h+=dt*Math.PI*2/(c.Ti-.05);else if(!c||!c.down)m.h+=ang((c&&c.face!==undefined&&c.t<c.Ti+.1?c.face:m.hh)-m.h)*(1-Math.exp(-dt*(c&&c.face!==undefined?16:9)))}}
function feet(m,dt){if(PLUG.feet&&PLUG.feet(m,dt))return;const sp=Math.hypot(m.vx,m.vy)+Math.hypot(m.kx||0,m.ky||0)*.7,f=m.feet;for(let i=0;i<2;i++){const q=f[i],p=ideal(m,i),hh=m.h+(i?-.28:.14);if(q.u<1){q.u=Math.min(1,q.u+dt/q.d);const e=sm(q.u);q.x=mix(q.sx,p[0],e);q.y=mix(q.sy,p[1],e);q.z=.07+(.07+sp*.045)*Math.sin(Math.PI*q.u);q.h=mix(q.sh,q.sh+ang(hh-q.sh),e);q.pit=Math.sin(q.u*Math.PI*2)*-.35*Math.min(1,sp)}
    else{const d=Math.hypot(p[0]-q.x,p[1]-q.y),o=f[1-i];q.pit*=.8;if((d>.12+sp*.06||Math.abs(ang(hh-q.h))>.5)&&(o.u>=1||o.u>.82)&&(i===0||Math.hypot(ideal(m,0)[0]-f[0].x,ideal(m,0)[1]-f[0].y)<=d||f[0].u<1)){q.u=0;q.d=clamp(.30-sp*.045,.15,.30);q.sx=q.x;q.sy=q.y;q.sh=q.h}}}}
const tmp=new Float32Array(NP);
function steer(m,P,con,w){const L=toL(m,con.C);if(con.k==='weapon'||con.k==='off'){const H=con.k==='off'?HL:HR,D=con.k==='off'?SN:WD;for(let i=0;i<3;i++){P[H+i]=mix(P[H+i],L[i]-con.d[i]*con.r,w);P[D+i]=mix(P[D+i],con.d[i],w)}}else{const u=con.e?[0,.94,.35]:con.n,e=con.e?con.e:.095;for(let i=0;i<3;i++){P[HL+i]=mix(P[HL+i],L[i]-u[i]*e,w);P[SN+i]=mix(P[SN+i],con.n[i],w)}}}
/* ease: 0 smooth, 1 fast start, 2 fast finish, 3 overshoot then settle, 4 heavy (slow start, very fast end), 5 snap (very fast start) */
const EASE=[u=>u*u*(3-2*u),u=>1-(1-u)*(1-u),u=>u*u*(.4+.6*u),u=>{const v=u-1;return 1+2.70158*v*v*v+1.70158*v*v},u=>u*u*u,u=>1-(1-u)**4];
/* channel groups for clip offsets: c.off={hip,torso,head,armR,armL} in seconds; + leads the clip, - lags behind it */
const GRP={hip:[0,3],torso:[3,6],head:[6,8],armL:[8,11],armR:[11,17],armL2:[17,20]};
function sampleClip(c,t,out,j0=0,j1=NP){const k=c.keys;let i=1;while(i<k.length-1&&t>k[i][0])i++;const a=k[i-1],b=k[i];let u=clamp((t-a[0])/Math.max(1e-4,b[0]-a[0]),0,1);u=(EASE[b[2]]||EASE[0])(u);for(let j=j0;j<j1;j++)out[j]=a[1][j]+(b[1][j]-a[1][j])*u}
function poseMan(m,dt){const c=m.clip;let g=guard(m),rate=m.fight?10:7,tgt=g;if(c){sampleClip(c,c.t,tmp);if(c.off)for(const n in c.off){const o=c.off[n],r=GRP[n];if(o&&r){sampleClip(c,clamp(c.t+o,0,c.dur),tmp,r[0],r[1]);if(n==='armL')sampleClip(c,clamp(c.t+o,0,c.dur),tmp,17,20)}}tgt=tmp;rate=c.rate||(c.soft?16:60)}
  const Q=m.Q,e=1-Math.exp(-dt*rate);for(let j=0;j<NP;j++)Q[j]+=(tgt[j]-Q[j])*e;
  const P=m.P;P.set(Q);const dn=m.fight&&m.style==='dancer',br=Math.sin(T*(dn?7:2.1+(1-m.stam)*3.4)+m.ph),am=.006+.014*(1-m.stam);if(!m.dead){P[HZ]+=br*(dn?.016:am*.6);P[LEAN]+=br*am;P[HR+2]+=br*am*.8;P[HL+2]+=br*am*.8;const sp=Math.min(1,Math.hypot(m.vx,m.vy)/1.6);if(PLUG.walk)PLUG.walk(m,P,dt,T,sp);else if(sp>.08){P[HZ]-=sp*.018;P[TWIST]+=sp*.10*(m.feet[0].u<1?1:m.feet[1].u<1?-1:0)*Math.sin(Math.PI*(m.feet[0].u<1?m.feet[0].u:m.feet[1].u));P[LEAN]+=sp*.07*((m.vx*Math.cos(m.h)+m.vy*Math.sin(m.h))>=0?1:-.6)}}
  if(!m.dead&&(!c||c.soft)){const sag=Math.max(0,.45-m.stam);P[HL+2]-=.48*sag;P[HR+2]-=.38*sag;P[LEAN]+=.18*sag}
  if(!m.dead)PLUG.pose?.(m,P,dt,T);
  const J=m.J,V=m.V,jn=dt>.045?Math.ceil(dt/.034):1,jd=dt/jn;/* the springs need short steps */for(let n=0;n<jn;n++)for(let i=0;i<6;i++){V[i]+=(-170*J[i]-17*V[i])*jd;J[i]+=V[i]*jd}P[LEAN]+=J[0];P[ROLL]+=J[1];P[TWIST]+=J[2];P[HY]+=J[3]*.6;P[HZ]+=J[4]*.6;P[HPIT]+=J[5];
  /* steer hand and weapon so the contact is real */
  if(c){for(const con of[c.con,c.con2])if(con){const t=c.t-c.Ti,w=t<-.08?0:t<0?sm((t+.08)/.08):t<con.hold?1:sm(1-(t-con.hold)/.15);if(w>0){steer(m,P,con,w);if(con.k==="shield"&&!con.e)B.brace(m,P,w)}}
   if(c.locked&&m.lk&&m.lk.C){const k=m.lk;steer(m,P,k.bl?{k:'weapon',C:k.C,d:[-.30,.42,.86],r:W[m.w].L*.36}:{k:'shield',C:k.C,n:[0,1,.04]},sm(c.t/.22)*sm((k.D+.1-c.t)/.1))}}
  if(m.tool)m.tool(m,P,dt);
  m.fall=P[FALL];m.slide=P[SLIDE];m.air=P[AIR]*m.k;const lo=Math.max(P[LOOSE],clamp(m.air*3,0,.7)),f=m.feet;for(let i=0;i<2;i++){const q=f[i],l=toL(m,[q.x,q.y,q.z]),o=i?m.fr:m.fl,rx=i?.22:-.20,ry=m.fall<-.2||(lo>.5&&P[HZ]<.7)?-.34:i?.10:.03;o[0]=mix(l[0],rx,lo);o[1]=mix(l[1],ry,lo);o[2]=mix(l[2],(i?.11:.07)+(m.air>.05&&m.fall<.2?.14:0),lo);o[3]=ang(q.h-m.h)*(1-lo);P[B.PL+i]=q.pit*(1-lo)}
  if(m.footR){const q=m.footR;for(let i=0;i<3;i++)m.fr[i]=mix(m.fr[i],q.p[i],q.w)}
  if(c&&c.kick){const t=c.t,k=sm((t-c.Ti+.22)/.2)*sm((c.Ti+.30-t)/.22);if(k>0){m.fr[0]=mix(m.fr[0],.06,k);m.fr[1]=mix(m.fr[1],.80,k);m.fr[2]=mix(m.fr[2],c.kick,k);P[B.PR]=mix(P[B.PR],c.kick>.5?.9:.3,k);f[1].u=1}}
  const vf=m.vx*Math.cos(m.h)+m.vy*Math.sin(m.h),ct=m.dead?0:clamp(-vf*.34-Math.abs(P[TWIST]-(m.pt||0))/Math.max(dt,.001)*.02,-.50,.1);m.pt=P[TWIST];for(let i=0;i<2;i++){const t=i?clamp(-(P[TWIST]-m.cl[1])*.5,-.4,.4):ct;m.clv[i]+=((t-m.cl[i])*60-m.clv[i]*9)*dt;m.cl[i]=clamp(m.cl[i]+m.clv[i]*dt,i?-.45:-.58,i?.45:.12)}}
/* ---- how often each man is worked ----
   Where a man is, what he does and when his blow lands are worked out for everybody on every step. The costly part is his body: feet,
   carriage, springs and the reach of his limbs. In a big fight the page shows most men small, standing in the ranks, or not at all, so a
   body is worked only as often as the eye could tell. Between two of his turns the bones on screen slide from the last pose to the new one,
   so nobody ticks. Anyone in a blow, hurt or falling on screen has every step. The turns are spread, so that no step does everybody's.
   Without a page camera, or in a small fight, every man has every step and none of this runs. */
const LOD=PLUG.lod={on:true,few:48,strain:0,ms:0,budget:5,longest:.1,n:0,living:0};
const EYE={x:0,y:0,c:1,s:0,p:1,w:0,h:0,px:0};let turn=0,count=0;
function eye(){const V=Fight.view;if(!LOD.on||!V||!V.ppm||!(V.w>10))return false;
  if(--count<=0){count=20;let n=0;for(const m of men)if(!m.dead&&!m.see)n++;LOD.living=n}
  if(LOD.living<=LOD.few)return false;
  EYE.x=V.x;EYE.y=V.y;EYE.c=Math.cos(V.yaw);EYE.s=Math.sin(V.yaw);EYE.p=Math.sin(V.pitch);EYE.px=V.ppm/(V.dpr||1);EYE.w=V.w/V.ppm/2+5;EYE.h=V.h/V.ppm/2+5;return true}
const onScreen=m=>{const x=m.x-EYE.x,y=m.y-EYE.y,r=m.z>1?6:0;return Math.abs(x*EYE.c-y*EYE.s)<EYE.w+r&&Math.abs((x*EYE.s+y*EYE.c)*EYE.p)<EYE.h+r};
/* a blow, a wound, a fall, a bow being drawn: motion quick enough to need every step */
const quick=m=>{const c=m.clip;if(m.dead)return !c||c.t<c.dur+.6;if(c&&!m.maim&&(!c.soft||m.shoots)||m.lk||m.rig)return true;const V=m.V;return Math.abs(V[0])+Math.abs(V[2])+Math.abs(V[3])>.5};
/* steps between two of his turns. The bones slide in straight lines between them, which misses the true path by about a h h / 8: a stride
   (30 m/s2) worked every third step is off by a centimetre, a man who only breathes by nothing at all */
function paceOf(m,dt){const seen=onScreen(m),px=EYE.px,k=LOD.strain;let n;
  if(m.hotT>T)n=seen?k>1&&px<30?2:1:2+k;
  else if(m.duel)n=seen?(px<40?2:1)+(k&&px<70?1:0):3+k;
  else if(m.maim||m.clip&&!m.dead||m.vx*m.vx+m.vy*m.vy>.01||m.feet[0].u<1||m.feet[1].u<1)n=(seen?px<35?3:px<70?2:1:4)+k;
  else n=(seen?px<35?4:px<70?3:2:6)+k;
  const most=dt>0?Math.max(1,LOD.longest/dt|0):n;if(n>most)n=most;
  return seen?n:-n}
function work(m,dt){m.pdt+=dt;if(quick(m))m.hotT=T+.25;
  if(m.pace>1&&PLUG.hold)PLUG.hold(m,dt);/* his speed and turning are held to what legs can do on every step */
  if(--m.due>0&&(m.hotT<=T||m.pace<=2)){m.now=0;return}
  const n=paceOf(m,dt),d=m.pdt,was=m.pace;m.pdt=0;m.now=n<0?2:1;m.pace=n<0?-n:n;m.due=m.pace;
  if(was===1&&m.pace>2)m.due=1+(turn=(turn+1)%m.pace);/* a line that comes to rest together does not take its turns together */
  if(m.pace===1&&was>1&&n>0&&!(m.clip&&m.clip.Ti-m.clip.t<.08))m.left=3;/* what he is shown is a little behind what he does: catch up in three steps */
  LOD.n++;feet(m,d);poseMan(m,d)}
function show(m){const a=m.now;
  if(a===2||a===1&&m.pace===1&&!m.left||m.svx!==m.svx/* he has only just come on */){B.solve(m,-1);m.left=0}
  else{if(a){const M=m.M;m.M=m.M2||(m.M2=new Float32Array(192));B.solve(m,-1);m.M=M;if(m.pace>1)m.left=m.due}
    if(m.left>0){const M=m.M,N=m.M2,k=1/m.left--;if(k===1)M.set(N);else for(let i=0;i<192;i++)M[i]+=(N[i]-M[i])*k}}}
/* a slow machine: when the step itself eats the frame the far men are worked less still. The fight never runs more steps to catch up */
function strain(ms){const L=LOD;L.ms+=(ms-L.ms)*.04;const b=L.budget;if(L.ms>b*(1+L.strain)){if(L.strain<2){L.strain++;L.ms=b*.8*(1+L.strain)}}else if(L.strain&&L.ms<b*.7*L.strain)L.strain--}
const clock=typeof performance!=='undefined'?()=>performance.now():()=>0;
// Hit-stop sells the one blow the eye is on. With several fights at once every blow would freeze men who have nothing to do with it,
// and the field stutters, so in a crowd the stops are short and there is a breath between them.
let held=0,rest=9;
function step(dt){
  const lod=eye(),t0=lod?clock():0;LOD.n=0;
  if(hold>0&&duels.length>2&&!(Fight.view&&Fight.view.ink>0)){if(!held&&rest<.7)hold=0;else hold=Math.min(hold,.05)}
  if(hold>0){held=1;rest=0}else{held=0;rest+=dt}
  if(hold>0){hold-=dt;dt*=.07}if(cineT>0){cineT-=dt;dt*=cineS}dt*=slow;T+=dt;hooks.tick?.(dt);PLUG.tick?.(dt,men,T);Fight.orders?.tick(dt,men);for(let i=duels.length;i--;)if(duels[i])tickDuel(duels[i],dt);tickArrows(dt);
  for(const m of men){if(!m.dead)think(m,dt);if(m.clip&&!m.lk&&m.clip.name==='lock')m.clip=null;const c=m.clip;if(c){const was=c.t;c.t+=dt;if(was<c.Ti&&c.t>=c.Ti&&c.on)c.fire=1;if(c.t>=c.dur&&!c.dead)m.clip=null}move(m,dt);Fight.field?.tick(m);if(lod)work(m,dt);else{m.pace=1;m.due=m.left=0;let d=dt;if(m.pdt){d+=m.pdt;m.pdt=0}feet(m,d);poseMan(m,d)}}
  PLUG.solid?.(men,dt,lod,EYE);/* nothing goes through anything: solid.js */
  for(const m of men){if(lod)show(m);else B.solve(m,-1);m.svx=m.x;m.svy=m.y;m.svh=m.h}for(const m of men){const c=m.clip;if(c&&c.fire){c.fire=0;const f=c.on;c.on=null;f()}
    if(c&&c.swing&&c.t>c.Ti-(c.long?.36:.18)&&c.t<c.Ti+.13){const b=c.off?13:14,L=c.off?OFF[m.sh]?.L||.5:W[m.w].L;m.trail.push([B.world(m,b,0,L*.45,0),B.world(m,b,0,L,0),T,c.gold?2:c.heavy?1:0,c.long?.46:.26]);if(m.trail.length>(c.long?34:26))m.trail.shift()}while(m.trail.length&&T-m.trail[0][2]>m.trail[0][4])m.trail.shift()}
  for(let i=fx.length;i--;){const f=fx[i];f.t+=dt;if(f.t>f.l){fx.splice(i,1);continue}if(f.k!=='dust')f.v[2]-=9*dt;for(let j=0;j<3;j++)f.p[j]+=f.v[j]*dt;if(f.p[2]<.02)f.p[2]=.02}
  for(let i=men.length;i--;){const m=men[i];if(m.dead&&T-m.t0>(m.stay||9)){m.z=-(T-m.t0-(m.stay||9))*.25;if(m.z<-.45){men.splice(i,1);for(let j=stuck.length;j--;)if(stuck[j].m===m)stuck.splice(j,1)}}}
  if(lod)strain(clock()-t0);else LOD.strain=0}
/* ---- a man's road: gifted men rise fast, ordinary men rise by surviving ---- */
function promote(m){const g=m.gift&&m.awake,need=m.st===0?(g?1:3):m.st===1?(g?4:12):1e9;if(m.kills<need)return 0;m.st++;const S=STYLES[m.style];if(shieldy(m)||(m.sh===null&&m.hadSh))m.sh=SHS[m.st];if(m.st===2&&m.w==='w_sword')m.w='w_long';if(m.w==='w_club')m.w='w_mace';m.skill=Math.min(.95,m.skill+.15);const b=m.look.beard,pat=m.look.pat;m.look=look(m.st,m.style,m.b);if(b!=='none'&&m.look.helm!=='m_great')m.look.beard=m.st===2&&b==='b_short'?'b_long':b;if(pat&&pat!==7)m.look.pat=pat;if(m.st===2){m.look.cloak=true;m.grey=Math.max(m.grey,rr(.15,.5));m.epi=g?one(Lore.GIFTEPI?.[m.gift]||[GIFTS[m.gift].epi]):one(Lore.EPITHETS||['the Old Guard','Last of the Line','the Patient','Many-Winters','the Stubborn'])}m.shieldHP=1;m.dents=0;if(m.wr)Fight.syncWear(m);m.lh=W[m.w]?.lh||0;const f=m.hp/m.max;tally(m);m.hp=m.max*Math.max(f,.8);return m.st}
return{leverage,disarm,wear,quality,land,canBack,obstacles:[],get men(){return men},get duels(){return duels},get arrows(){return arrows},get stuck(){return stuck},get fx(){return fx},get blots(){return blots},get T(){return T},set slow(v){slow=v},get slow(){return slow},set hold(v){hold=v},get hold(){return hold},set mode(v){mode=v},get mode(){return mode},get cine(){return cineT>0?cineS:1},slowmo(t,s){if(t>cineT||s<cineS||cineT<=0){cineT=t;cineS=s}},EASE,sampleClip,ideal,foot,STF,SHN,PAR,OPAR,LIE,GP,GSP,RP,hooks,PLUG,tame,STYLES,over,hit,shake,jolt,man,roll,look,tally,TAUNT,AMB,DEATHS,REACTS,DODGES,LIE,ONE,fxp,dust,sparks,chips,season,clipOf,clamp,mix,sm,ang,shove,wake,promote,pair,unpair,attack,lock,shoot,cheer,step,play,W,A,OFF,SHS,kindOf,guard,shieldy,reachOf,choices,nameOf,R,rr,one,pick,gap,busy,down,hurt,fling,stagger,toW,toL,note,
 reset(s){Fight.orders?.reset();Fight.field?.reset();Fight.obstacles=[];cineT=0;men=[];duels=[];arrows=[];stuck=[];fx=[];blots=[];T=0;hold=held=0;rest=9;if(s)sd=s}}})();
