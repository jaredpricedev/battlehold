/* react.js - taking blows and falling.
   Staggers sized and aimed by the force and direction of the blow, stumbling steps with real foot placement,
   being driven back by a blocked heavy blow, dropping to a knee and getting up, varied deaths that fall the way the blow pushed,
   and wounded men who move differently afterwards.
   Hooks used (all wrapped): PLUG.wound (read the blow), PLUG.tick (swap the engine's reaction clip for ours, timed shoves),
   PLUG.clash (blocked heavy blows), PLUG.ideal (foot targets while reeling), PLUG.pose (limp, guard the hurt side), PLUG.keys (slower guard when hurt).
   Fight logic is unchanged: every reaction is a `weak` clip, so a reeling man cannot act until it ends (clash.js / band.js read clip.weak). */
(()=>{
const F=Fight,B=Body,{PLUG,W,R,rr,clamp,mix,ang,play,shove,toL}=F,{HZ,LEAN,ROLL,HL,HR}=B;
const PI=Math.PI,LIE=F.LIE,sgn=x=>x<0?-1:1;
const SOFT=[-.55,.28,1.55],SR=[.60,.2,1.62];
const lie=(o)=>({...LIE,...o});
/* ---------- reading the blow ---------- */
function frame(d,dir){const o=toL(d,[d.x,d.y,0]),p=toL(d,[d.x+Math.cos(dir),d.y+Math.sin(dir),0]);let lx=p[0]-o[0],ly=p[1]-o[1];const l=Math.hypot(lx,ly)||1;return[lx/l,ly/l]}
function force(a,dmg,q){let f=dmg/1.25;if(q){if(q.heavy)f+=.3;if(q.kick||q.shield)f+=.1;if(q.n==='cross')f*=.9}if(a&&W[a.w]&&W[a.w].kind==='two')f*=1.1;return clamp(f,.25,1.9)}
const oW=PLUG.wound;
PLUG.wound=(a,d,q,C,dir,dmg)=>{if(oW)oW(a,d,q,C,dir,dmg);
  if(!d||d.dead)return;const[lx,ly]=frame(d,dir);const f=force(a,dmg,q);
  d.rx={T:F.T,dir,f,dmg,lx,ly,loc:q?q.h:'body',s:q&&q.s||0,q,a,k0:[d.kx||0,d.ky||0],done:0,lat:C?sgn(toL(d,C)[0]||lx):0};
  /* what this blow left behind */
  const w=d.wm||(d.wm={leg:0,legS:1,side:0,sideS:0,arm:0,head:0});const cl=C?toL(d,C):[0,0,0],lat=C?sgn(cl[0]||lx):sgn(lx||1);
  if(q&&q.h==='legs'){w.leg=Math.min(2,w.leg+dmg*.7);w.legS=lat}else if(q&&q.h==='head')w.head=Math.min(1.5,w.head+dmg*.35);else{w.side=Math.min(1.6,w.side+dmg*.5);w.sideS=lat}};
/* ---------- the clips ---------- */
/* shorthand: bw = pushed back, fw = pushed forward (hit from behind), sd = pushed toward his right */
function ctx(m,rx){const bw=Math.max(0,-rx.ly),fw=Math.max(0,rx.ly),sd=rx.lx,sg=Math.abs(sd)>.2?sgn(sd):(rx.s||(R()<.5?1:-1));return{bw,fw,sd,sg,lat:rx.lat||sg,drive:!!(rx.q&&(rx.q.tip||rx.q.kick||rx.q.butt||rx.q.body||rx.q.shield)),f:rx.f,loc:rx.loc,head:rx.loc==='head',legs:rx.loc==='legs'}}
const tier=f=>f<.72?0:f<1.15?1:2;
/* pulses: [time, metres] shoves along the push, one per stumbling step */
/* Where he is struck decides the shape, so three hits read as three hits from above:
   head: the skull goes first and the body trails it, then it rolls back past the middle;
   body: a driving blow (point, boot, shield) folds him at the belly, a cut turns the struck shoulder away;
   legs: the knee on that side goes, he drops onto it and hops the other foot under himself.
   Every shape swings a little past the guard on its way back. */
function lightClip(m,c){const{bw,fw,sd,sg,lat,f}=c,a=.8+.35*Math.min(1.2,f);let k,j;
  if(c.head){k={hp:(-.62*bw+.5*fw-.1)*a,hy:-sg*.62*a,roll:sg*-.14*a,lean:(-.24*bw+.24*fw)*a,twist:-sg*.36*a,hip:[sd*.05,-.09*bw+.08*fw,.88],hl:[-.52,.22,1.24],hr:[.60,.06,1.10],wd:[.5,.3,.75]};
    j={hp:.20,hy:sg*.22,roll:sg*.06,lean:.10*bw,twist:sg*.10,hip:[0,-.03,.86],hl:R()<.45?[-.10,.22,1.56]:[-.40,.26,1.16],hr:[.48,.14,1.06],wd:[.3,.5,.75]}}
  else if(c.legs){k={hip:[lat*.10,-.03,.68],roll:lat*.26*a,lean:.30*a,twist:lat*.24,hp:.28,hy:lat*.2,hl:lat<0?[-.24,.24,.74]:[-.58,.18,1.12],hr:[.56,.14,.92],wd:[.45,.75,-.1]};
    j={hip:[-lat*.07,-.02,.82],roll:-lat*.12,lean:.16,twist:-lat*.08,hl:[-.46,.22,1.06],hr:[.48,.14,1.0]}}
  else if(c.drive||R()<.3){k={lean:(.46*bw-.24*fw)*a,hip:[sd*.05,-.17*bw+.12*fw,.80],hp:.34*bw-.3*fw,twist:-sg*.20,roll:sd*.1,hl:[-.16,.26,1.02],hr:[.34,.20,.92],wd:[.35,.8,-.1]};
    j={lean:.12,hip:[0,-.04,.86],hp:-.08,twist:sg*.08,hl:[-.28,.28,1.08],hr:[.42,.16,1.02]}}
  else{k={twist:-sg*(.66+.2*f)*a,hy:sg*.10,hp:.16,roll:sg*.20*a,lean:-.10*bw+.18*fw,hip:[sd*.08,-.08*bw+.07*fw,.85],hl:[-.60,.10,1.14],hr:[.64,-.04,1.04],wd:[.65,.1,.6]};
    j={twist:sg*.18,roll:-sg*.06,lean:.10,hip:[0,-.02,.87],hl:[-.40,.24,1.14],hr:[.46,.16,1.08]}}
  return{keys:[[.06,k,5],[.13,{...k,hp:(k.hp||0)*.6},0],[.29,j,0],[.46,{},0]],pulses:[[.02,.08+.13*f]],o:{}}}
function mediumClip(m,c){const{bw,fw,sd,sg,lat,f}=c;let k1,k2;
  const k3={lean:.12*bw-.1*fw,twist:-sg*.08,hip:[0,0,.84],hl:[-.46,.22,1.14],hr:[.52,.12,1.08],wd:[.35,.35,.8],hp:0,hy:0};
  if(c.head){k1={hp:-.75*bw+.45*fw-.1,hy:-sg*.75,roll:-sg*.24,lean:-.44*bw+.40*fw,twist:-sg*.62,hip:[sd*.08,-.18*bw+.16*fw,.89],hl:[-.74,.10,1.38],hr:[.74,.02,1.24],wd:[.6,-.05,.75]};
    k2={hp:.30,hy:sg*.30,roll:sg*.10,lean:-.06*bw+.14*fw,twist:sg*.22,hip:[-sd*.05,-.08*bw+.06*fw,.80],hl:R()<.5?[-.08,.22,1.56]:[-.60,.10,1.0],hr:[.60,.06,1.02],wd:[.55,.4,.5]}}
  else if(c.legs){/* down on the struck knee for a moment, a hand on it */
    k1={hip:[lat*.12,-.05,.58],lean:.40,roll:lat*.30,twist:lat*.26,hp:.34,hy:lat*.2,hl:lat<0?[-.24,.28,.62]:[-.60,.22,.98],hr:[.54,.20,.80],wd:[.4,.75,-.4]};
    k2={hip:[lat*.06,-.02,.66],lean:.34,roll:lat*.14,twist:lat*.10,hp:.05,hl:lat<0?[-.24,.26,.70]:[-.50,.26,1.0],hr:[.50,.18,.86],wd:[.4,.75,-.2]}}
  else if(c.drive&&bw>.2||f>.9&&R()<.35){/* doubled over */
    k1={lean:.66,hp:.46,twist:-sg*.16,hip:[sd*.06,-.24*bw,.78],hl:[-.10,.24,1.02],hr:[.20,.24,.96],wd:[.35,.6,-.7]};
    k2={lean:.52,hp:.10,twist:sg*.10,hip:[0,-.12,.74],hl:[-.08,.24,.98],hr:[.34,.18,.90],wd:[.35,.7,-.4]}}
  else{k1={twist:-sg*.92,hy:sg*.15,hp:-.12,roll:sg*.28,lean:-.28*bw+.34*fw,hip:[sd*.12,-.16*bw+.15*fw,.86],hl:[-.72,.02,1.26],hr:[.76,-.10,1.20],wd:[.75,-.15,.6]};
    k2={twist:sg*.30,hp:.14,roll:-sg*.12,lean:.02*bw+.2*fw,hip:[sd*.06,-.10*bw+.1*fw,.80],hl:[-.24,.20,1.0],hr:[.58,.06,1.08],wd:[.5,.3,.7]}}
  return{keys:[[.08,k1,5],[.16,k1,0],[.34,k2,0],[.56,k3,0],[.80,{},0]],pulses:[[.03,.30*f],[.28,.26*f]],o:{},steps:2}}
function heavyClip(m,c){const{bw,fw,sd,sg,f}=c,tired=m.stam<.45,fall=f>1.35||tired&&R()<.5||R()<.18;
  const k1={lean:-.62*bw+.56*fw,twist:-sg*.75,hy:-sg*.5,hp:-.5*bw+.3*fw,roll:sd*.3,hip:[sd*.12,-.22*bw+.2*fw,.90],hl:[-.8,.05,1.46],hr:[.82,.02,1.52],wd:[.6,-.2,.7]};
  if(c.legs)Object.assign(k1,{hip:[sd*.1,-.06,.62],lean:.44,hp:.2,hl:[-.4,.3,.9],hr:[.5,.2,.9],wd:[.3,.6,-.3]});
  const e=(bw?'back':fw>.4?'fwd':'side');
  if(fall||c.legs){/* drops to a knee, a hand out, then drags himself up */
    const kn={hip:[sd*.05,-.06*bw+.1*fw,.56],lean:.3+.3*fw,hp:.1,hl:[-.34,.34,.52],hr:[.42,.24,.62],wd:[.3,.45,-.7],roll:sd*.12,twist:-sg*.2,loose:.4};
    return{keys:[[.10,k1,5],[.34,{...k1,lean:-.2*bw+.3*fw,hip:[sd*.08,-.1*bw+.1*fw,.76],hl:[-.7,.1,1.1],hr:[.7,.04,1.5]},0],[.56,kn,2],[.88,{...kn,lean:.42,hp:.25},0],[1.12,{hip:[0,0,.72],lean:.3,hl:[-.45,.2,.95],hr:[.5,.14,.9]},0],[1.36,{},0]],pulses:[[.04,.5*Math.min(1.2,f)],[.34,.3]],o:{},steps:2,kneel:1}}
  if(e==='fwd'){return{keys:[[.10,k1,5],[.34,{lean:.84,hip:[0,.2,.62],hp:.35,hl:[-.3,.5,.55],hr:[.36,.5,.56],wd:[.3,.7,-.4],twist:-sg*.2},2],[.62,{lean:.6,hip:[0,.14,.70],hl:[-.4,.3,.8],hr:[.5,.2,.8]},0],[.86,{lean:.2,hip:[0,.04,.82]},0],[1.1,{},0]],pulses:[[.04,.5],[.26,.4],[.46,.3]],o:{},steps:3}}
  const k2={lean:-.42*bw+.4*fw,twist:sg*.4,roll:-sd*.2,hip:[sd*.12,-.15*bw+.15*fw,.84],hl:[-.68,.1,1.0],hr:[.7,.04,1.56],wd:[.5,0,.9],hy:sg*.2,hp:-.2};
  const k3={lean:-.2*bw+.2*fw,twist:-sg*.3,roll:sd*.12,hip:[sd*.1,-.1*bw+.1*fw,.78],hl:[-.72,.1,1.52],hr:[.68,.1,1.0],wd:[.5,.1,.5],hy:0,hp:0};
  const k4={lean:.24*bw-.1*fw,twist:0,roll:0,hip:[0,.02,.80],hl:[-.55,.2,1.15],hr:[.58,.12,1.1],wd:[.4,.3,.8],hp:.05};
  return{keys:[[.10,k1,5],[.34,k2,0],[.60,k3,0],[.86,k4,3],[1.12,{},0]],pulses:[[.04,.56*Math.min(1.25,f)],[.32,.44*Math.min(1.25,f)],[.58,.34*Math.min(1.25,f)]],o:{},steps:3}}
/* ---- knocked off his feet: he falls the way he was pushed, then gets up ---- */
function alignWhirl(m,hT,maxr){let r=ang(hT-m.h);return Math.abs(r)<.12?0:clamp(r,-maxr,maxr)}
function downClip(m,c,rx){const back=c.bw>=c.fw,fs=back?1:-1,hT=back?rx.dir+PI:rx.dir,w=alignWhirl(m,hT,1.7);
  const arms=fs>0?{hl:[-.66,.1,1.34],hr:[.68,.0,1.4]}:{hl:[-.5,.3,1.0],hr:[.5,.3,1.0]};
  const lyi=fs>0?lie({fall:1.5,slide:.42}):lie({fall:-1.5,slide:-.36,hl:SOFT,hr:SR,hy:.6,wd:[.3,.3,.9]});
  /* up again in stages, each with something to push on: elbow, hand, knee, then the weapon planted point down */
  const knee={hip:[-.03,.04,.55],lean:.42,hp:.22,hl:[-.20,.30,.66],hr:[.38,.34,.74],wd:[.10,.20,-.97],loose:.3};
  const up=fs>0?[[1.24,{...lyi,fall:1.22,lean:.30,hp:.35,hl:[-.52,-.26,1.02],hr:[.46,.16,1.0],hy:.2},0],[1.56,{fall:.62,slide:.26,hip:[0,-.08,.60],lean:.60,hp:.2,roll:-.16,twist:.3,hl:[-.46,-.24,.62],hr:[.36,.30,.86],loose:.7},0],[1.88,{...knee,fall:.06},0]]:[[1.22,{...lyi,fall:-1.24,lean:-.16,hp:-.3,hl:[-.34,.34,1.0],hr:[.38,.32,1.0]},0],[1.54,{fall:-.66,slide:-.2,hip:[0,.08,.60],lean:.66,hl:[-.32,.36,.60],hr:[.34,.36,.62],wd:[.6,.7,-.2],loose:.7},0],[1.88,{...knee,fall:-.06},0]];
  const keys=[[.12,{lean:fs>0?-.4:.45,hip:[0,fs>0?-.1:.1,.88],...arms,fall:fs>0?.25:-.25,slide:fs*.1,loose:.4,hp:fs>0?.3:-.3},5],[.44,{...lyi,hp:fs>0?-.35:0},2],[.52,{...lyi,fall:fs*1.40,air:.02,hp:.15,hl:fs>0?[-.62,.14,1.2]:lyi.hl},1],[.62,lyi,0],[1.0,{...lyi,hy:(lyi.hy||0)-.3*rx.s,hl:fs>0?[-.30,.36,1.2]:lyi.hl},0],...up,[2.22,{hip:[.02,0,.74],lean:.34,hp:.1,hr:[.40,.30,.92],wd:[.15,.45,-.8],hl:[-.26,.30,.86]},0],[2.5,{},0]];
  return{keys,pulses:[[.05,.35]],o:{down:1},whirl:w,wt:.28}}
/* ---- deaths. Each returns keys and notes: fs = which way he lies (+ on his back, - on his face) ---- */
function deathKeys(m,c,rx){const{bw,fw,sd,sg,f}=c,L2=lie,heavy=f>1.3;const K={};
  const fallBack=(fa,sl,extra)=>L2({fall:fa,slide:sl,...extra});
  const side=Math.abs(sd)>.5&&bw<.7&&fw<.7;
  /* topple: stiff, arms thrown out, goes over like a felled post */
  K.topple={fs:1,align:1,w:(bw>.3?1.4:0)*(1+f*.5),keys:()=>[[.12,{lean:-.3,hp:-.4,hl:[-.66,.1,1.34],hr:[.7,.0,1.4],wd:[.5,-.2,.8],hip:[0,-.06,.88]},5],[.36,{lean:-.58,hp:-.5,hip:[0,-.14,.88],hl:[-.74,.1,1.52],hr:[.78,.08,1.58],wd:[.6,-.2,.8],loose:.7,air:heavy?.1:0},0],[.78,fallBack(1.5,.46),2],[.88,fallBack(1.42,.47,{air:.03}),1],[.98,fallBack(1.5,.46),0]],push:.4,pulses:[[.05,.3]]};
  /* backstep: three stumbling steps back, then over */
  K.backstep={fs:1,align:1,w:(bw>.3?(f<1.2?1.2:.6):0),keys:()=>[[.12,{lean:-.32,hp:-.3,hl:[-.7,.1,1.4],hr:[.74,.0,1.4],wd:[.5,-.1,.8],hip:[0,-.08,.88]},5],[.40,{lean:-.2,hip:[sd*.06,-.08,.82],hl:[-.62,.1,1.04],hr:[.68,.0,1.5],wd:[.4,0,.8],roll:-sd*.12},0],[.72,{lean:-.1,hip:[0,-.04,.76],hl:[-.58,.1,1.4],hr:[.6,.0,1.1],hp:.1},0],[1.10,fallBack(1.5,.44),2],[1.2,fallBack(1.5,.44),0]],push:.1,pulses:[[.04,.45],[.30,.4],[.56,.34]],o:{}};
  /* kneel, hang there a moment, then fall forward */
  K.kneelfall={fs:-1,align:0,w:.9+(c.legs?1.2:0)+(c.loc==='body'?.4:0),keys:()=>[[.16,{lean:.14,hp:.2,hl:[-.3,.22,1.0],hr:[.4,.1,.9],hip:[0,-.04,.80]},1],[.52,{hip:[0,-.02,.50],lean:.0,hp:-.1,hl:[-.4,.1,.8],hr:[.45,.08,.70],wd:[.3,.5,-.5],loose:.9},2],[.96,{hip:[0,-.02,.50],lean:.28,hp:.5,hl:[-.34,.2,.7],hr:[.4,.1,.56],wd:[.2,.4,-.9],loose:.9},0],[1.34,L2({hip:[0,0,.84],fall:-1.5,slide:-.35,lean:.2,hy:.6,hl:SOFT,hr:SR,wd:[.3,.3,.9]}),2],[1.44,L2({hip:[0,0,.84],fall:-1.5,slide:-.35,lean:.2,hy:.6,hl:SOFT,hr:SR,wd:[.3,.3,.9]}),0]],push:.1};
  /* knees go: straight down, then slumps over to one side */
  K.crumple={fs:-1,align:0,w:(c.head?1.2:.3)+(c.legs?1.5:0)+(side?.8:.2),keys:()=>[[.10,{hp:-.4,hy:.5*sg,lean:-.08,hip:[0,-.04,.86]},1],[.44,{hip:[0,-.02,.50],lean:.10,hp:.4,hl:[-.36,.1,.70],hr:[.4,.08,.72],wd:[.4,.7,-.4],loose:.9,roll:sd*.1},2],[.80,{hip:[sd*.06,-.02,.46],lean:.34,hp:.5,roll:sd*.3,hl:[-.34,.12,.66],hr:[.38,.1,.68],loose:.9},0],[1.24,L2({hip:[0,0,.84],fall:-1.5,slide:-.3,lean:.1,roll:sd*.3,hy:.7*sg,hl:SOFT,hr:SR,wd:[.3,.3,.9]}),2],[1.34,L2({hip:[0,0,.84],fall:-1.5,slide:-.3,lean:.1,roll:sd*.3,hy:.7*sg,hl:SOFT,hr:SR,wd:[.3,.3,.9]}),0]],push:.12};
  /* spin and drop: the blow turns him all the way round */
  K.spindrop={fs:1,align:1,spin:1,w:(Math.abs(sd)>.25?1.6:.4)+(rx.s?.5:0),keys:()=>[[.16,{lean:.04,twist:-1.1*sg,roll:.3*sg,hl:[-.7,.1,1.4],hr:[.74,.1,1.34],hip:[0,0,.88],hp:-.2,hy:.5*sg},5],[.50,{twist:-.7*sg,lean:-.2,hl:[-.7,.2,1.3],hr:[.74,.1,1.3],hip:[0,-.04,.86],loose:.6},0],[.86,fallBack(1.5,.34,{roll:.2*sg,hy:-.7*sg}),2],[.96,fallBack(1.46,.34,{roll:.2*sg,hy:-.7*sg}),0]],push:.3,pulses:[[.04,.2]]};
  /* drops the weapon: the arm lets go, he clutches the wound, sinks, goes down on his face */
  K.dropweapon={fs:-1,align:0,w:.5+(c.loc==='body'?.8:0)+(side?.5:0),keys:()=>[[.12,{lean:.30,hp:.3,hr:[.9,.1,1.0],wd:[.9,.1,-.4],hl:[-.08,.26,1.02],hip:[0,-.06,.82]},5],[.50,{lean:.40,hp:.4,hr:[.56,.1,.64],wd:[.2,.1,-1],hl:[-.08,.26,1.0],hip:[0,-.04,.70],loose:.4},0],[.92,{lean:.5,hp:.5,hr:[.82,.2,.5],wd:[.6,.2,-.8],hl:[-.1,.28,.96],hip:[0,-.02,.52],loose:.9},0],[1.36,L2({hip:[0,0,.84],fall:-1.5,slide:-.36,lean:.2,hy:.6*sg,hl:[-.2,.26,1.1],hr:[.9,.4,.3],wd:[.95,.3,.05]}),2],[1.46,L2({hip:[0,0,.84],fall:-1.5,slide:-.36,lean:.2,hy:.6*sg,hl:[-.2,.26,1.1],hr:[.9,.4,.3],wd:[.95,.3,.05]}),0]],push:.1};
  /* pitch: struck from behind, arches, then goes down on his face with arms ahead */
  K.pitch={fs:-1,align:1,w:(fw>.3?2.6:0),keys:()=>[[.12,{lean:-.4,hp:-.5,hl:[-.7,.1,1.5],hr:[.74,.1,1.5],wd:[.5,-.2,.9],hip:[0,.08,.90]},5],[.40,{lean:.2,hip:[0,.12,.84],hl:[-.6,.3,1.2],hr:[.62,.3,1.2],hp:-.1},0],[.70,{lean:.64,hip:[0,.14,.78],hl:[-.5,.4,1.0],hr:[.5,.4,1.0],hp:.1},0],[1.0,L2({hip:[0,0,.88],fall:-1.5,slide:-.42,lean:.05,hy:-.6,hl:[-.55,.35,1.5],hr:[.5,.4,1.66],wd:[.3,.3,.9]}),2],[1.1,L2({hip:[0,0,.88],fall:-1.5,slide:-.42,lean:.05,hy:-.6,hl:[-.55,.35,1.5],hr:[.5,.4,1.66],wd:[.3,.3,.9]}),0]],push:.35,pulses:[[.05,.3],[.35,.25]]};
  /* sidefall: caught on the flank, reels sideways, drops over his shoulder */
  K.sidefall={fs:1,align:1,w:side?2.4:0,keys:()=>[[.14,{roll:.4*sd,twist:.4*sg,lean:-.14,hl:[-.7,.1,1.34],hr:[.72,.0,1.3],hip:[sd*.1,-.04,.88]},5],[.50,{roll:.3*sd,twist:.3*sg,lean:-.1,hip:[sd*.1,-.04,.82],hl:[-.55,.1,1.2],hr:[.6,.0,1.1],loose:.5},0],[.90,fallBack(1.5,.3,{roll:.25*sd,hy:-.5*sg}),2],[1.0,fallBack(1.48,.3,{roll:.25*sd,hy:-.5*sg}),0]],push:.35,pulses:[[.05,.35],[.34,.25]]};
  /* gutfold: a driving blow in the belly. He folds round it, walks back on his heels, sits, and rolls over */
  K.gutfold={fs:1,align:1,w:c.drive&&bw>.4&&!c.head?2.6:0,keys:()=>[[.10,{lean:.72,hp:.5,hip:[0,-.24,.80],hl:[-.08,.24,.98],hr:[.16,.24,.94],wd:[.4,.6,-.7]},5],[.40,{lean:.60,hp:.3,hip:[sd*.05,-.16,.70],hl:[-.08,.22,.92],hr:[.20,.22,.88],wd:[.4,.6,-.7]},0],[.74,{lean:.44,hp:.4,hip:[0,-.26,.40],hl:[-.10,.22,.66],hr:[.34,.10,.58],wd:[.5,.7,-.3],loose:.75},2],[.94,{lean:.26,hp:.0,hip:[0,-.24,.37],hl:[-.12,.22,.64],hr:[.40,.0,.50],wd:[.5,.7,-.2],loose:.8,roll:.1*sg},0],[1.32,fallBack(1.5,.30,{roll:.22*sg,hy:-.6*sg,hl:[-.16,.24,1.05]}),2],[1.42,fallBack(1.5,.30,{roll:.22*sg,hy:-.6*sg,hl:[-.16,.24,1.05]}),0]],push:.12,pulses:[[.03,.34],[.24,.26]]};
  /* poleaxed: a square blow to the head. The head goes back, the legs run on without him */
  K.poleaxed={fs:1,align:1,w:c.head&&bw>.5?1.2+f:0,keys:()=>[[.07,{hp:-.8,lean:-.40,hip:[0,-.04,.88],hl:[-.50,.20,1.16],hr:[.60,.10,1.10],wd:[.6,.3,.4]},5],[.24,{hp:-.7,lean:-.62,hip:[0,.10,.70],fall:.40,hl:[-.66,.22,1.22],hr:[.74,.16,1.30],wd:[.6,.0,.8],loose:.8},0],[.52,fallBack(1.5,.30,{hp:-.4,hy:.2*sg}),2],[.60,fallBack(1.40,.31,{hp:.2,air:.03}),1],[.72,fallBack(1.5,.31,{hy:.5*sg}),2]],push:.12};
  /* legcut: the leg goes from under him and he comes down on that side */
  K.legcut={fs:1,align:0,w:c.legs?2.6:0,keys:()=>[[.10,{hip:[c.lat*.14,-.02,.62],roll:c.lat*.46,lean:.20,twist:c.lat*.3,hl:[-.60,.24,1.0],hr:[.62,.18,.92],wd:[.6,.5,-.2],loose:.4},5],[.40,{hip:[c.lat*.22,-.04,.36],roll:c.lat*.80,lean:.10,hp:-.2,hl:[-.50,.16,.60],hr:[.54,.14,.56],wd:[.6,.6,-.3],loose:.9},2],[.72,{hip:[c.lat*.20,-.06,.32],roll:c.lat*.66,lean:.24,hp:.2,hl:[-.22,.30,.42],hr:[.40,.20,.44],loose:.9},0],[1.20,fallBack(1.48,.24,{roll:c.lat*.30,hy:c.lat*.5,hl:[-.3,.2,1.0]}),0],[1.30,fallBack(1.5,.24,{roll:c.lat*.30,hy:c.lat*.5,hl:[-.3,.2,1.0]}),0]],push:.08};
  return K}
function deathClip(m,c,rx){const K=deathKeys(m,c,rx);const z={};for(const n in K){if(K[n].w>0)z[n]=K[n].w}if(!Object.keys(z).length)z.topple=1;
  const how=F.pick(z),x=K[how];const o={dead:1};const cl={name:how,keys:x.keys(),o,push:x.push,pulses:x.pulses||[]};
  /* line him up so the fall goes the way the blow pushed him */
  if(x.align){const hT=x.fs>0?rx.dir+PI:rx.dir;let r=ang(hT-m.h);if(x.spin){r+=(Math.abs(c.sg)?-c.sg:1)*2*PI*(Math.abs(r)>PI*.7?0:1);cl.whirl=r;cl.wt=.55}else{cl.whirl=clamp(r,-2.1,2.1);cl.wt=.3}}
  return cl}
/* ---------- blocked heavy blows ---------- */
function blockClip(m,c,f){const{bw,sd,sg}=c;
  const k1={lean:-.4*bw,twist:-sg*.4,hip:[sd*.06,-.14,.88],hl:[-.74,.1,1.4],hr:[.6,.1,1.3],wd:[.5,-.1,.8],hp:-.2,roll:sd*.14};
  const k2={lean:-.22,twist:sg*.2,hip:[0,-.1,.82],hl:[-.6,.16,1.12],hr:[.62,.06,1.2],hp:0};
  return{keys:[[.09,k1,5],[.30,k2,0],[.50,{lean:.1,hip:[0,0,.84],hl:[-.52,.2,1.15],hr:[.56,.1,1.1]},3],[.70,{},0]],pulses:[[.03,.34*Math.min(1.3,f)],[.28,.24*Math.min(1.3,f)]],steps:2}}
/* ---------- starting a clip ---------- */
function start(m,cl,rx,extra){const c=play(m,cl.name||m.clip?.name||'reel',cl.keys,{weak:1,react:1,...(cl.o||{}),...(extra||{})});if(cl.whirl){c.whirl=cl.whirl;c.wt=cl.wt||.3}
  c.pulses=cl.pulses?cl.pulses.map(p=>[p[0],p[1],0]):[];c.pdir=rx.dir;m.rf=cl.steps?{dir:rx.dir,f:rx.f,until:c.dur}:null;if(m.rf)m.rf.c=c;return c}
const NAMES=new Set(['flinch','reel','kneel','lurch','spun','stagger','down']);
function names(){if(NAMES.has('clutch'))return;for(const r of F.REACTS)NAMES.add(r.n)}
function swap(m,rx){names();const c=m.clip;if(!c)return;
  if(c.dead&&c.name==='die'){if(m.dieAs==='flung')return;
    m.kx=rx.k0[0];m.ky=rx.k0[1];const cx=ctx(m,rx),cl=deathClip(m,cx,rx);m.dieAs=cl.name;
    const n=play(m,'die',cl.keys,{dead:1,react:1});if(cl.whirl){n.whirl=cl.whirl;n.wt=cl.wt}n.pulses=cl.pulses.map(p=>[p[0],p[1],0]);n.pdir=rx.dir;shove(m,rx.dir,cl.push*Math.min(1.4,.6+rx.f*.5));m.kx+=(m.vx||0)*.7;m.ky+=(m.vy||0)*.7;/* a running man falls on the run */return}
  if(!c.weak||c.react||!NAMES.has(c.name)||c.t>.12)return;
  m.kx=rx.k0[0];m.ky=rx.k0[1];const cx=ctx(m,rx),t=tier(cx.f);let cl;
  if(c.name==='down'){cl=cx.f>1.3||R()<.35?downClip(m,cx,rx):heavyClip(m,{...cx,f:Math.max(cx.f,1.2)});if(cl.o&&cl.o.down)start(m,cl,rx,{down:1});else start(m,cl,rx);return}
  cl=t===0?lightClip(m,cx):t===1?mediumClip(m,cx):heavyClip(m,cx);start(m,cl,rx)}
/* ---------- tick: swap clips, fire step pulses ---------- */
const oT=PLUG.tick;
PLUG.tick=(dt,men,T)=>{if(oT)oT(dt,men,T);
  for(let i=0;i<men.length;i++){const m=men[i],rx=m.rx;
    if(rx&&!rx.done){if(T-rx.T>.12)rx.done=1;else if(m.clip&&m.clip.name!=='rise'){const n=m.clip;swap(m,rx);if(m.clip!==n)rx.done=1}}
    const c=m.clip;if(c&&c.pulses&&c.pulses.length){for(const p of c.pulses)if(!p[2]&&c.t>=p[0]){p[2]=1;shove(m,c.pdir,p[1])}}
    if(m.rf&&(!c||c!==m.rf.c))m.rf=null}};
/* ---------- feet: a stumbling man's steps land wide, the downstream foot reaching first ---------- */
const oI=PLUG.ideal;
PLUG.ideal=(m,i)=>{const rf=m.rf;if(!rf||m.dead){return oI?oI(m,i):undefined}
  const S=F.STF[m.stance]||F.STF[m.style]||F.STF._;if(!S)return oI?oI(m,i):undefined;const s=S[i],o=S[1-i],k=m.k||1;
  const fr=frame(m,rf.dir),dn=(s[0]-o[0])*fr[0]+(s[1]-o[1])*fr[1]>0,a=m.h-PI/2,cs=Math.cos(a),sn=Math.sin(a);
  const w=1.3,bx=s[0]*w,by=s[1]*(dn?1:.9),px=Math.cos(rf.dir)*(dn?.2:-.04)*rf.f,py=Math.sin(rf.dir)*(dn?.2:-.04)*rf.f;
  return[m.x+(cs*bx-sn*by)*k+px+m.vx*.17,m.y+(sn*bx+cs*by)*k+py+m.vy*.17]};
/* ---------- a blocked heavy blow still drives him back ---------- */
const oC=PLUG.clash;
PLUG.clash=(a,d,q,how,C,dir,push)=>{if(oC)oC(a,d,q,how,C,dir,push);
  if(how==='hit'||!d||d.dead||q.tap||(d.clip&&(d.clip.react||d.clip.down||d.clip.dead)))return;
  const hv=q.heavy||push>1.5;if(!hv)return;const kind=W[a.w]&&W[a.w].kind;
  const p=clamp((push-1.1)*.6,0,.85)*(d.q&&d.q.steady?.45:1)*(1-.5*(d.skill||0))*(d.stam<.4?1.3:1)*(kind==='two'?1.2:1);
  if(R()>p)return;const[lx,ly]=frame(d,dir),rx={dir,f:clamp(push*.62,.7,1.5),lx,ly,s:q.s||0},cx=ctx(d,rx);
  cx.bw=Math.max(cx.bw,.5);const cl=blockClip(d,cx,rx.f);if(d.clip)d.clip=null;start(d,cl,rx,{blockreel:1});
  if(F.mode==='duel'&&F.hooks.say)F.hooks.say(`${d.name||'He'} reels from the blow, guard knocked wide.`)};
/* ---------- wounded men move differently ---------- */
const oP=PLUG.pose;
PLUG.pose=(m,P,dt,T)=>{if(oP)oP(m,P,dt,T);const w=m.wm;if(!w||m.dead)return;
  const sev=clamp(1-m.hp/m.max,0,1),c=m.clip,con=c&&c.con&&!c.weak;
  if(w.leg>.05||sev>.5){const sp=Math.hypot(m.vx,m.vy),lm=clamp(w.leg*.5+sev*.25,0,1),mv=clamp(sp/1.2,0,1)*.7+.3,ph=Math.sin(T*(4.4+sp*1.6)+m.ph||0);
    P[HZ]-=.035*lm*mv*(.6+.4*ph);P[ROLL]+=w.legS*.06*lm*mv*ph}
  if(!con&&(w.side>.05||sev>.3)){const g=clamp(w.side*.45+sev*.35,0,1),s=w.sideS||1;
    P[LEAN]+=.07*g;P[ROLL]+=s*.04*g;
    if(!c){const h=s>0?HR:HL;P[h]=mix(P[h],s>0?.30:-.30,.45*g);P[h+1]=mix(P[h+1],.10,.35*g);P[h+2]-=.09*g}}};
/* ---------- a hurt man's guard is slower ---------- */
const oK=PLUG.keys;
PLUG.keys=(a,d,q,keys,info)=>{const r=oK?oK(a,d,q,keys,info):undefined;const w=a.wm;if(!w)return r;
  const sev=clamp(1-a.hp/a.max,0,1),g=clamp(sev*.7+w.leg*.15+w.side*.2,0,1);if(g<.25)return r;
  const o=Object.assign({},r&&r.opts||{});o.rate=Math.min(o.rate||60,60-30*g);return{...(r||{}),opts:o}};
PLUG.reactInfo=()=>({NAMES:[...NAMES]});
})();
