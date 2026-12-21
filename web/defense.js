/* defense.js - how men block, parry and catch. Plugs into Fight.PLUG.defend (the defender's whole clip), PLUG.clash (being driven back) and PLUG.pose (second hand on the blade or haft).
   Every variant keeps the blade, haft or shield exactly at the contact point C at time De (the `con` steering of the engine does the last centimetres; the variant chooses the angle, the grip and the body around it).
   Variants (blades): hang, roof, cross, beat, sweep, lowward, half, catch, turn, stepback, slip, flail
   (shields): brace, deflect, punch, kneel, wall, lowshield, cower     (two blades): xblock, trap, coming     (haft): hafth, haftv, haftslant */
(()=>{
if(typeof Fight==='undefined')return;
const F=Fight,PLUG=F.PLUG,W=F.W,OFF=F.OFF,A=F.A,{kindOf,shieldy,play,clamp,mix,sm,R,rr,jolt,shove}=F,hyp=Math.hypot;
const N=v=>{const l=hyp(v[0],v[1],v[2])||1;return[v[0]/l,v[1]/l,v[2]/l]};
const FLD={hip:[0,3],lean:[3,1],roll:[4,1],twist:[5,1],hy:[6,1],hp:[7,1],hl:[8,3],hr:[11,3],wd:[14,3],sn:[17,3],ed:[20,3]};
const gv=(g,f)=>{const[o,n]=FLD[f];return n===1?g[o]:[g[o],g[o+1],g[o+2]]};
/* blend two pose objects (a missing field means the guard value) */
function mixP(a,b,t,g){const o={};for(const f in a)o[f]=1;for(const f in b)o[f]=1;for(const f in o){const x=a[f]!==undefined?a[f]:gv(g,f),y=b[f]!==undefined?b[f]:gv(g,f);o[f]=Array.isArray(x)?x.map((v,i)=>v+(y[i]-v)*t):x+(y-x)*t}return o}
const master=m=>m.st===2||!!m.awake,green=m=>m.st===0&&!m.gift&&!m.shoots;
const STAT={},tally=(n,lv)=>{const k=n+':'+'RVL'[lv];STAT[k]=(STAT[k]||0)+1};
/* ---- what kind of blow is coming: V down, D diagonal, H across, L low across, T point, B body or shield ---- */
function pathOf(q){if(q.shield||q.rim||q.kick||q.body)return'B';if(q.tip||q.butt)return'T';if(q.h==='legs')return'L';const e=q.ed||[0,0,0],z=Math.abs(e[2]);return z>.75?'V':z<.35?'H':'D'}
/* how hard it lands (about 0.5 light .. 3 heavy cleave) and how well he stands against it */
function impactOf(a,q){const w=W[a.w]||{dmg:1,kind:'blade'},M=a.q||{},push=(q.push||1)*(1+(M.crush||0)*.8)*(w.kind==='axe'?1.2:q.heavy?1.45:1);
  if(q.kick||q.shield||q.body)return Math.max(.5,.62*push);return Math.max(.4,w.dmg*(q.dmg||1)*(M.dmg||1)*(q.heavy?1.25:1)*(.7+.3*push))}
function resistOf(d){const lv=master(d)?2:green(d)?0:1;return[.85,1,1.6][lv]*(d.bk||1)*(d.k||1)*(d.q&&d.q.steady?1.25:1)*(.75+.25*(d.stam??1))}
const distOf=(I,res,rf)=>{const x=I/(res*rf);return Math.min(.62,.07*x*x)};
/* the other man's blade direction, seen from the defender */
function dirL(fh,cd,H){const a=H-Math.PI/2,c=Math.cos(a),s=Math.sin(a),wx=c*cd[0]-s*cd[1],wy=s*cd[0]+c*cd[1],b=-(fh-Math.PI/2),cb=Math.cos(b),sb=Math.sin(b);return[cb*wx-sb*wy,sb*wx+cb*wy,cd[2]]}
/* ---- the context of one block ---- */
function mkctx(d,a,q,how,inf){
  const g=F.guard(d),k=kindOf(d),lv=master(d)?2:green(d)?0:1,w=W[d.w]||{L:.8,r:.6,kind:'blade'},P=pathOf(q),sd=q.s||0,sg=sd>.15?1:sd<-.15?-1:0;
  const f9=(1-Math.exp(-9*inf.De))/9,px=d.x+((d.kx||0)+(d.vx||0))*f9,py=d.y+((d.ky||0)+(d.vy||0))*f9,lcp=F.toL({x:px,y:py,h:inf.fh,k:d.k},inf.C);
  const c={px,py,d,a,q,how,De:inf.De,react:inf.react,lc:lcp,C:inf.C,fh:inf.fh,g,k,lv,w,L:w.L||.8,sh:shieldy(d),P,h:q.h,sd,sg,sg0:sg||(R()<.5?1:-1),I:impactOf(a,q),res:resistOf(d),style:d.style,sw:.205*[.94,1.03,1.12][d.st||0]*(d.sw||1),Ce:lcp.slice(),rf:1,opt:{},get pb(){return clamp(distOf(this.I,this.res,this.rf)/.5,0,1)}};
  if(c.lc[1]>.58){const need=Math.min(1.0,c.lc[1]-.46);c.opt={lunge:need,lt:Math.min(.26,Math.max(.1,inf.De-.06))};c.lc=[c.lc[0],c.lc[1]-need*.9,c.lc[2]];c.Ce=c.lc.slice();c.far=need}
  c.haft=k==='spear'||(k==='two'&&(w.r||0)>.95);c.blade=!c.haft;return c}
/* where a shoulder is, given the body pose fields */
function sho(c,st,right){const hip=st.hip||[0,0,.9],ln=st.lean??0,tw=st.twist??0,s=(right?1:-1)*c.sw,sl=Math.sin(ln),cl=Math.cos(ln),ct=Math.cos(tw),sn=Math.sin(tw);
  return[hip[0]+ct*s-sn*sl*.47,hip[1]+sn*s+ct*sl*.47,hip[2]+cl*.47]}
const dst=(a,b)=>hyp(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
/* the right hand for a blade (or haft) crossing the contact point: picks how far along the weapon the contact is so the arm can reach */
function hand(c,st,dir,r0,o={}){const C=o.C||c.Ce,lo=o.min??.04,hi=Math.max(lo,Math.min(o.max??9,c.L*.94));let br=r0,bc=1e9,H;
  for(let it=0;it<9;it++){const S=sho(c,st,true);bc=1e9;
    for(let i=0;i<=30;i++){const r=lo+(hi-lo)*i/30,h=[C[0]-dir[0]*r,C[1]-dir[1]*r,C[2]-dir[2]*r],cost=Math.max(0,dst(h,S)-.50)*12+Math.abs(r-r0)*.8;if(cost<bc){bc=cost;br=r;H=h}}
    if(dst(H,S)<=.535||o.fixed)break;
    /* the arm cannot reach: lean in, step the hips forward, turn the chest towards the contact */
    st.lean=(st.lean||0)+.07;st.hip=[st.hip?st.hip[0]:0,(st.hip?st.hip[1]:0)+.02,st.hip?st.hip[2]:.9];st.twist=(st.twist||0)+(C[0]<0?.06:-.02)}
  return{r:br,hr:H}}
/* body stance, then rank: recruits flinch and look away, legends keep it small */
function stance(c,s){const o={...s};
  if(c.lv===0){o.hy=c.sg0*(.45+.15*R());o.hp=(o.hp||0)+.20;o.lean=(o.lean||0)-.07;if(o.hip)o.hip=[o.hip[0],o.hip[1]-.02,o.hip[2]-.02]}
  else if(c.lv===2){if(o.lean!==undefined)o.lean*=.7;if(o.hip)o.hip=[o.hip[0],o.hip[1]*.6,.93-(.93-o.hip[2])*.6];o.hp=Math.min(o.hp||0,.04)}
  return o}
/* the arms and knees give under the blow */
function give(c,con,o={}){const p=c.pbv,hip=con.hip||[0,0,.9],r={...con};
  r.hip=[hip[0],hip[1]-.05-.11*p,hip[2]-.055-.19*p];r.lean=(con.lean||0)-.07-.18*p;
  if(con.hr&&!o.keep){r.hr=[mix(con.hr[0],.28,.16+.28*p),mix(con.hr[1],.16,.22+.36*p),con.hr[2]-.04-.16*p];if(con.wd)r.wd=N([con.wd[0],con.wd[1]-.45*p,con.wd[2]-.30*p])}
  if(con.hl&&c.sh&&!o.keepL){r.hl=[mix(con.hl[0],-.20,.18+.24*p),mix(con.hl[1],.20,.34+.40*p),con.hl[2]-.05-.14*p]}
  return{...r,...(o.set||{})}}
/* assemble the clip */
function finish(c,name,v){
  const De=c.De,lv=c.lv,rc=c.react,ts=clamp(De-rc*(lv===2?1.55:lv===0?.5:1)*(v.early||1),.02,De-.07),tm=ts+(De-ts)*(lv===0?.6:.55),sc=lv===0?1.3:lv===2?.8:1,g=c.g;
  let pre=v.pre;if(lv===2)pre=mixP(pre,v.con,.62,g);else if(lv===0)pre=mixP(v.con,pre,1.4,g);
  const keys=[[ts,{},0],[tm,pre,lv===0?5:1],[De,v.con,lv===0?1:2]];
  const aft=v.after||[[.09*sc,v.give,1],[.24*sc,v.rec||mixP(v.give,{},.5,g),3]];for(const[t,p,e]of aft)keys.push([De+t,p,e]);
  const endT=(v.end||.46)*sc;if(lv===0)keys.push([De+.36*sc,{lean:.16,hip:[0,-.06,.84],hp:.2,hl:[-.2,.3,1.1]},0]);keys.push([De+endT+(lv===0?.1:0),{},0]);
  const hold=v.hold??.07,o={Ti:De,face:c.fh,...c.opt,...(v.opts||{})};
  const con=v.conk;con.hold=hold;o.con=con;if(v.con2){v.con2.hold=hold;o.con2=v.con2}
  
  const dist=distOf(c.I,c.res,c.rf);
  o.myD={...(v.myD||{}),v:name,dist,pb:clamp(dist/.5,0,1),lv,rf:c.rf};
  const cl=play(c.d,v.clipName||(c.how==='shield'?'block':c.how==='off'?'catch':'parry'),keys,o);tally(name,lv);cl.defName=name;return cl}
const wcon=(c,dir,r,k,C)=>({k:k||'weapon',C:C||c.C,d:dir,r});
const sgn=x=>x>0?1:x<0?-1:0;
/* the free left hand of a one-hander without shield */
function fh(c,p){return(c.sh||c.k==='dual'||c.k==='two')?{}:{hl:p,sn:[-.5,.8,0]}}
/* ---------- BLADES ---------- */
const BL={};
/* hanging guard: hilt high, point down, against a cut from above */
BL.hang=c=>{const dir=N([-.30*c.sg0,.45,-.84]),s=stance(c,{hip:[0,-.05,.92],lean:-.08,twist:c.sg>0?.28:-.10});c.pbv=c.pb;const h=hand(c,s,dir,.24);
  const con={...s,hr:h.hr,wd:dir,ed:[0,.3,1],...fh(c,[-.28,.30,1.48])},pre={hip:[0,-.04,.93],hr:[.34,.12,1.72],wd:N([0,.5,.8]),lean:-.04,...fh(c,[-.26,.30,1.30])};
  return{con,conk:wcon(c,dir,h.r),pre,give:give(c,con),end:.5}};
/* roof: blade flat above the head */
BL.roof=c=>{const dir=N([-.94,.22,.10+.22*c.sg]),s=stance(c,{hip:[0,-.03,.92],lean:-.06,twist:c.sg*.18});c.pbv=c.pb;const h=hand(c,s,dir,.20);
  const con={...s,hr:h.hr,wd:dir,ed:[0,.2,1],...fh(c,[-.34,.36,1.52])},pre={hip:[0,-.02,.93],hr:[.30,.12,1.40],wd:N([-.2,.9,.4]),...fh(c,[-.30,.30,1.30])};
  return{con,conk:wcon(c,dir,h.r),pre,give:give(c,con),end:.46}};
/* crossing parry: blade slanted across the line of the cut */
BL.cross=c=>{let dir;const low=c.h==='body'&&R()<.5;if(c.P==='H'||c.P==='D')dir=low?N([-.16*c.sg0,.25,-.95]):N([-.20*c.sg0,.20,.95]);else dir=N([-.52*c.sg0,.20,.85]);
  const s=stance(c,{hip:[0,-.03,low?.86:.92],lean:low?.12:.0,twist:c.sg*.25});c.pbv=c.pb;const h=hand(c,s,dir,.34);
  const con={...s,hr:h.hr,wd:dir,ed:[-.6*c.sg0,.8,0],...fh(c,[-.28,.30,1.22])},pre={hip:[0,-.03,.92],hr:[.42,.10,1.18],wd:N([.3,.5,.8]),twist:-.2,...fh(c,[-.30,.30,1.2])};
  return{con,conk:wcon(c,dir,h.r),pre,give:give(c,con),end:.46}};
/* beat: the blade sweeps across and bats the other blade away, and carries on */
BL.beat=c=>{const sg=c.sg0,tip=c.P==='T',dir=tip?N([-.52*sg,.50,.55]):N([-.40*sg,.35,.84]),s=stance(c,{hip:[0,-.02,.90],lean:.05,twist:-.20*sg});c.pbv=c.pb*.7;c.rf=.9;const h=hand(c,s,dir,.34);
  const con={...s,hr:h.hr,wd:dir,ed:[-sg*.7,.7,0],...fh(c,[-.30,.40,1.28])};
  const pre={hip:[0,-.04,.90],hr:[sg>0?.50:-.10,.10,1.04],wd:N([sg>0?.5:-.1,.3,.85]),twist:.24*sg,lean:.04,...fh(c,[-.40,.30,1.1])};
  const aftr=give(c,{...con,twist:(con.twist||0)+.4*sg},{keep:1,set:{hr:[h.hr[0]-.30*sg,h.hr[1]+.02,h.hr[2]-.04],wd:N([-.92*sg,.34,.14]),twist:.5*sg}});
  return{con,conk:wcon(c,dir,h.r),pre,give:aftr,end:.46,early:.85}};
/* sweep down against a low cut */
BL.sweep=c=>{const dir=N([-.22*c.sg0,.50,-.84]),s=stance(c,{hip:[0,-.04,.80],lean:.30,twist:c.sg*.15});c.pbv=c.pb;const h=hand(c,s,dir,.46);
  const con={...s,hr:h.hr,wd:dir,ed:[0,1,0],...fh(c,[-.24,.34,1.0])},pre={hip:[0,-.03,.86],hr:[.46,.08,1.40],wd:N([.25,.2,.95]),lean:.10,...fh(c,[-.30,.30,1.2])};
  const af=give(c,con,{keep:1,set:{hr:[.34+.06*c.sg0,.22,.92],wd:N([-.5*c.sg0,.35,-.78]),lean:.44,hip:[0,.0,.70]}});
  return{con,conk:wcon(c,dir,h.r),pre,give:af,end:.48}};
/* point down in front of the knees */
BL.lowward=c=>{const dir=N([-.12*c.sg0,.30,-.95]),s=stance(c,{hip:[0,-.06,.74],lean:.30,twist:c.sg*.12});c.pbv=c.pb;c.rf=1.15;const h=hand(c,s,dir,.52);
  const con={...s,hr:h.hr,wd:dir,ed:[0,1,0],...fh(c,[-.22,.30,.86])},pre={hip:[0,-.03,.84],hr:[.40,.14,1.06],wd:N([.1,.6,-.2]),lean:.12,...fh(c,[-.30,.3,1.1])};
  return{con,conk:wcon(c,dir,h.r),pre,give:give(c,con),end:.5}};
/* half-sword: left hand on the blade, against a heavy cut */
BL.half=c=>{const horiz=c.P==='V'||c.P==='D',dir=horiz?N([-.95,.22,.12+.12*c.sg]):N([-.10,.22,.97]),s=stance(c,{hip:[0,-.05,.80],lean:.06,twist:c.sg*.2});c.pbv=c.pb;c.rf=1.35;const lh=.40,h=hand(c,s,dir,horiz?.20:.28,{max:c.L-lh+.1});
  const con={...s,hr:h.hr,wd:dir,ed:[0,.4,1]},pre={hip:[0,-.04,.86],hr:[.34,.14,1.30],wd:N([-.4,.9,.2]),lean:.02};
  return{con,conk:wcon(c,dir,h.r),pre,give:give(c,con,{set:{hip:[0,-.08,.64+.12*(1-c.pbv)]}}),myD:{lh},end:.54}};
/* catch the blow on the crossguard, then push through */
BL.catch=c=>{const dir=N([-.12*c.sg0,.15,.98]),s=stance(c,{hip:[0,0,.90],lean:.05,twist:c.sg*.15});c.pbv=c.pb;c.rf=1.1;const h=hand(c,s,dir,.07,{min:.03,max:.12});
  const con={...s,hr:h.hr,wd:dir,ed:[0,1,0],...fh(c,[-.26,.34,1.24])},pre={hip:[0,-.02,.92],hr:[.36,.16,1.12],wd:N([.1,.3,.95]),...fh(c,[-.30,.3,1.15])};
  const g1=give(c,con),push={...g1,hr:[g1.hr[0]*.8-.02,g1.hr[1]+.10,g1.hr[2]+.04],wd:N([-.1*c.sg0,.45,.88])};
  return{con,conk:wcon(c,dir,h.r),pre,give:g1,after:[[.08,g1,1],[.20,push,3]],end:.5}};
/* turning parry: the blade goes round into the wind-up of the answer */
const ANS={blade:['over','right','back','neck','flick','slide'],axe:['over','right','back','neck'],two:['cleave','sweep','whirl'],dual:['over','right','back','flick']};
BL.turn=c=>{const nm=ANS[c.k]||ANS.blade,cand=nm.filter(n=>A[n]&&(!PLUG.can||PLUG.can(c.d,A[n]))&&(!A[n].skill||A[n].skill<=c.d.skill)&&!A[n].sh&&!A[n].off);if(!cand.length)return null;
  const an=cand[R()*cand.length|0],wind=A[an].wind,vert=c.P==='V'||c.P==='D',dir=vert?N([-.94,.24,.12+.2*c.sg]):N([-.15*c.sg0,.18,.97]),s=stance(c,{hip:[0,-.02,.92],lean:0,twist:c.sg*.2});c.pbv=c.pb*.6;const h=hand(c,s,dir,.34);
  const con={...s,hr:h.hr,wd:dir,ed:[0,.5,.8],...fh(c,[-.30,.34,1.30])},pre={hip:[0,-.02,.93],hr:[.38,.10,1.2],wd:N([.1,.6,.7]),...fh(c,[-.3,.3,1.2])};
  const w=F.tame?F.tame(wind,.9):wind,ansP=mixP({},w,.9,c.g);if(c.k==='dual'||c.sh){delete ansP.hl;delete ansP.sn}
  const mid=mixP(con,ansP,.4,c.g);return{con,conk:wcon(c,dir,h.r),pre,give:mid,after:[[.07,mid,1],[.17,ansP,3],[.38,mixP(ansP,{},.25,c.g),0]],end:.58,myD:{ans:an}}};
/* parry while stepping back */
BL.stepback=c=>{if(!F.canBack(c.d,.42)||c.far||c.lc[1]>.46||c.lc[2]>1.5)return null;const back=.13,bt=.24;c.opt={back,bt};c.Ce=[c.lc[0],c.lc[1]+back*(bt-.03)/bt,c.lc[2]];c.rf=.8;
  const dir=c.P==='V'?N([-.94,.22,.14+.2*c.sg]):c.P==='T'?N([-.5*c.sg0,.5,.6]):N([-.2*c.sg0,.2,.96]),s=stance(c,{hip:[0,-.09,.90],lean:-.12,twist:c.sg*.2});c.pbv=c.pb;const h=hand(c,s,dir,.30);
  const con={...s,hr:h.hr,wd:dir,ed:[0,.5,.8],...fh(c,[-.3,.3,1.3])},pre={hip:[0,-.06,.90],hr:[.36,.12,1.25],wd:N([0,.5,.8]),lean:-.06,...fh(c,[-.3,.3,1.2])};
  return{con,conk:wcon(c,dir,h.r),pre,give:give(c,con),end:.5,early:1.1}};
/* parry while slipping off the line, to the side */
BL.slip=c=>{if(c.far)return null;const sideD=clamp(c.lc[0]-.14,-.22,.22);if(Math.abs(sideD)<.06)return null;const bt=.22;c.opt={side:sideD,bt};c.Ce=[c.lc[0]-sideD*(bt-.03)/bt,c.lc[1],c.lc[2]];
  const tt=sgn(sideD),dir=c.P==='T'?N([-.5,.5,.6]):c.P==='V'?N([-.92,.22,.24]):N([-.25,.2,.95]),s=stance(c,{hip:[sideD*.35,-.03,.88],lean:.04,twist:.38*tt,roll:.10*tt});c.pbv=c.pb;c.rf=.9;const h=hand(c,s,dir,.30);
  const con={...s,hr:h.hr,wd:dir,ed:[0,.5,.8],...fh(c,[-.40,.20,1.2])},pre={hip:[sideD*.2,-.02,.9],hr:[.40,.14,1.2],wd:N([0,.6,.7]),...fh(c,[-.3,.3,1.2])};
  return{con,conk:wcon(c,dir,h.r),pre,give:give(c,con),end:.5,early:1.05}};
/* recruit: eyes shut, arm thrown up anywhere */
BL.flail=c=>{const dir=N([-.55*c.sg0,.20,.78]),s=stance(c,{hip:[0,-.08,.88],lean:-.14,twist:c.sg*.2});c.pbv=c.pb*1.3;const h=hand(c,s,dir,.32);
  const con={...s,hr:h.hr,wd:dir,ed:[0,.5,.8],...fh(c,[-.10,.30,1.62])},pre={hip:[0,-.12,.88],hr:[.62,-.10,1.88],wd:N([.8,-.4,.5]),lean:-.20,...fh(c,[-.50,.2,1.5])};
  return{con,conk:wcon(c,dir,h.r),pre,give:give(c,con),end:.55}};
/* ---------- HAFT (spear, polearm): both hands, the second hand slides onto the shaft ---------- */
BL.hafth=c=>{const dir=N([-.97,.15,.10+.16*c.sg]),s=stance(c,{hip:[0,-.04,.88],lean:.0,twist:c.sg*.15});c.pbv=c.pb;c.rf=1.15;const lh=.46,h=hand(c,s,dir,.22,{max:c.L-lh});
  const con={...s,hr:h.hr,wd:dir,ed:[0,0,1]},pre={hip:[0,-.03,.9],hr:[.30,.10,1.40],wd:N([-.5,.8,.3]),lean:.02};
  return{con,conk:wcon(c,dir,h.r),pre,give:give(c,con),myD:{lh},end:.52}};
BL.haftv=c=>{const cx=c.Ce[0],tx=clamp(cx*1.4,-.5,.35),lh=.42;let best=null;
  for(const up of[1,-1]){const dir=N([tx,.10,up*.96]),s=stance(c,{hip:[0,-.05,.86],lean:.04,twist:c.sg*.15}),h=hand(c,s,dir,up>0?.20:.30,{max:c.L-lh}),d_=dst(h.hr,sho(c,s,true));if(!best||d_<best.d-.03||(Math.abs(d_-best.d)<.03&&R()<.5))best={dir,s,h,d:d_}}
  const{dir,s,h}=best;c.pbv=c.pb;c.rf=1.15;const con={...s,hr:h.hr,wd:dir,ed:[1,0,0]},pre={hip:[0,-.03,.9],hr:[.30,.14,1.30],wd:N([0,.7,.7]),lean:.02};
  return{con,conk:wcon(c,dir,h.r),pre,give:give(c,con),myD:{lh},end:.52}};
BL.haftslant=c=>{const dir=N([-.35*c.sg0,.45,-.82]),s=stance(c,{hip:[0,-.05,.78],lean:.30,twist:c.sg*.15});c.pbv=c.pb;c.rf=1.1;const lh=.44,h=hand(c,s,dir,.50,{max:c.L-lh});
  const con={...s,hr:h.hr,wd:dir,ed:[0,1,0]},pre={hip:[0,-.03,.86],hr:[.40,.12,1.2],wd:N([0,.8,.3]),lean:.12};
  return{con,conk:wcon(c,dir,h.r),pre,give:give(c,con),myD:{lh},end:.52}};
/* ---------- SHIELDS ---------- */
const hl_=(c,n)=>[c.Ce[0]-n[0]*.095,c.Ce[1]-n[1]*.095,c.Ce[2]-n[2]*.095];
/* pull the body forward until the shield hand can reach */
function reachL(c,s,n){for(let i=0;i<9;i++){const h=hl_(c,n),S=sho(c,s,false);if(dst(h,S)<.53)break;const up=h[2]-S[2]>.22;s.lean=(s.lean||0)+(up?.0:.07);s.hip=[s.hip?s.hip[0]:0,(s.hip?s.hip[1]:0)+.015,Math.min(.93,(s.hip?s.hip[2]:.9)+(up?.04:0))]}return s}
const shcon=(c,n)=>({k:'shield',C:c.C,n});
const SHP=(c,s,n,extra)=>{reachL(c,s,n);return{...s,hl:hl_(c,n),sn:n,...extra}};
const sword=(h,w)=>({hr:h,wd:w});
BL.brace=c=>{const n=N([0,1,.08]),s=stance(c,{hip:[0,-.07,.74],lean:.30,twist:-.30,hp:.10});c.pbv=c.pb;c.rf=1.7;
  const con=SHP(c,s,n,sword([.30,-.02,1.08],N([0,.9,.4]))),pre={hip:[0,-.02,.86],lean:.12,twist:.1,hl:[-.30,.22,1.2],sn:N([-.1,.9,.2]),...sword([.30,.02,1.1],N([0,.9,.4]))};
  const gvn=give(c,con,{set:{hl:[-.16,.26,con.hl[2]-.04],twist:-.22,lean:.20,hip:[0,-.12-.06*c.pbv,.62+.14*(1-c.pbv)]}}),rec={...con,hip:[0,-.02,.80],lean:.26,hl:[-.10,.44,con.hl[2]]};
  return{con,conk:shcon(c,n),pre,give:gvn,rec,end:.5,guarding:1}};
BL.deflect=c=>{let n;if(c.P==='V')n=N([0,.55,.84]);else if(c.P==='T'||c.sg===0)n=N([.55*c.sg0,.82,.08]);else n=N([-.55*c.sg,.82,.10]);
  const s=stance(c,{hip:[0,-.04,.86],lean:.10,twist:-.20+.12*c.sg,hp:.05});c.pbv=c.pb*.8;c.rf=1.1;
  const con=SHP(c,s,n,sword([.34,.0,1.12],N([0,.9,.3]))),pre={hip:[0,-.03,.88],lean:.08,hl:[-.32,.22,1.22],sn:N([0,.9,.2]),...sword([.34,.02,1.12],N([0,.9,.3]))};
  const n2=c.P==='V'?N([0,.30,.95]):N([n[0]*1.7,n[1],.12]);
  const gvn=give(c,con,{set:{hl:[con.hl[0]+(c.P==='V'?0:-.10*c.sg0),con.hl[1]-.12,con.hl[2]+(c.P==='V'?.05:0)],sn:n2,twist:-.34+.1*c.sg}});
  return{con,conk:shcon(c,n),pre,give:gvn,end:.46,guarding:1}};
BL.punch=c=>{const n=N([0,1,.06]);if(!c.far){c.opt={lunge:.08,lt:.14};c.Ce=[c.lc[0],c.lc[1]-.07,c.lc[2]]}c.rf=1.05;
  const s=stance(c,{hip:[0,.02,.86],lean:.22,twist:-.40,hp:.05});c.pbv=c.pb*.7;
  const con=SHP(c,s,n,sword([.32,-.04,1.10],N([0,.9,.4]))),pre={hip:[0,-.04,.90],lean:.04,twist:.20,hl:[-.30,.06,1.14],sn:N([-.2,.8,.3]),...sword([.32,.0,1.1],N([0,.9,.4]))};
  const gvn=give(c,con,{set:{hl:[con.hl[0],con.hl[1]+.04,con.hl[2]],twist:-.50,lean:.30,hip:[0,.04-.10*c.pbv,.84-.1*c.pbv]}}),rec={...con,hl:[-.30,.30,con.hl[2]],hip:[0,-.02,.88],lean:.12};
  return{con,conk:shcon(c,n),pre,give:gvn,rec,end:.46,guarding:1,early:.8}};
BL.kneel=c=>{const n=N([0,.42,.90]),s=stance(c,{hip:[0,-.03,.64],lean:.40,twist:-.25,hp:.10});c.pbv=c.pb;c.rf=1.5;
  const con=SHP(c,s,n,sword([.34,.08,.92],N([.3,.7,.1]))),pre={hip:[0,-.04,.80],lean:.20,hl:[-.30,.26,1.3],sn:N([0,.8,.5]),...sword([.34,.08,1.0],N([.3,.7,.1]))};
  const gvn=give(c,con,{set:{hip:[0,-.04,.54],lean:.50,hl:[con.hl[0]*.8,con.hl[1]-.12,con.hl[2]-.10],hp:.2}}),rec={...con,hip:[0,-.03,.70],lean:.34};
  return{con,conk:shcon(c,n),pre,give:gvn,rec,end:.62,guarding:1}};
BL.wall=c=>{const n=N([0,1,.12]),s=stance(c,{hip:[0,0,.83],lean:.18,twist:-.34});c.pbv=c.pb;c.rf=1.9;
  const con=SHP(c,s,n,sword([.36,-.06,1.06],N([.02,.96,.22]))),pre={hip:[0,0,.84],lean:.16,twist:-.30,hl:[-.10,.34,1.30],sn:N([0,1,.12]),...sword([.36,-.06,1.04],N([.02,.96,.22]))};
  const gvn={...con,hl:[con.hl[0],con.hl[1]-.06-.05*c.pbv,con.hl[2]],hip:[0,-.03-.05*c.pbv,.83-.05*c.pbv],lean:.20+.06*c.pbv};
  return{con,conk:shcon(c,n),pre,give:gvn,end:.38,guarding:1}};
BL.lowshield=c=>{const n=N([0,.80,-.58]),s=stance(c,{hip:[0,-.04,.72],lean:.42,twist:-.25});c.pbv=c.pb;c.rf=1.2;
  const con=SHP(c,s,n,sword([.40,.10,.92],N([.2,.9,-.2]))),pre={hip:[0,-.02,.84],lean:.2,hl:[-.30,.30,1.1],sn:N([0,.9,-.2]),...sword([.40,.1,1.0],N([.2,.9,-.2]))};
  const gvn=give(c,con,{set:{hl:[con.hl[0],con.hl[1]-.10,con.hl[2]+.02],lean:.5}});
  return{con,conk:shcon(c,n),pre,give:gvn,end:.5,guarding:1}};
BL.cower=c=>{const n=N([0,1,.25]),s=stance(c,{hip:[0,-.12,.80],lean:-.04,twist:-.45,hp:.30});c.pbv=c.pb*1.4;c.rf=.9;
  const con=SHP(c,s,n,sword([.26,.10,1.0],N([0,.3,.95]))),pre={hip:[0,-.14,.82],lean:-.12,hl:[-.10,.16,1.6],sn:N([0,.7,.7]),...sword([.20,.1,1.0],N([0,.3,.95]))};
  const gvn=give(c,con,{set:{hl:[-.26,.14,con.hl[2]+.06],lean:-.24,hip:[0,-.22,.74],hp:.4}});
  return{con,conk:shcon(c,n),pre,give:gvn,end:.6,guarding:1}};
/* ---------- TWO BLADES ---------- */
const OL=d=>OFF[d.sh]?OFF[d.sh].L:.5;
BL.xblock=c=>{const low=c.P==='L',dr=low?N([-.55,.32,-.78]):N([-.62,.30,.72]),dl=low?N([.55,.32,-.78]):N([.62,.30,.72]),s=stance(c,{hip:[0,-.05,low?.80:.88],lean:low?.28:.04});c.pbv=c.pb;c.rf=1.2;
  const rl=Math.min(.3,OL(c.d)*.8),hr=hand(c,s,dr,.30),hl=[c.Ce[0]-dl[0]*rl,c.Ce[1]-dl[1]*rl,c.Ce[2]-dl[2]*rl];
  const con={...s,hr:hr.hr,wd:dr,hl,sn:dl,ed:[0,.3,1]},pre={hip:[0,-.03,.9],hr:[.50,.08,1.30],wd:N([.7,.3,.65]),hl:[-.50,.08,1.30],sn:N([-.7,.3,.65])};
  const gvn=give(c,con,{set:{hl:[mix(hl[0],-.18,.2+.3*c.pbv),mix(hl[1],.16,.2+.4*c.pbv),hl[2]-.04-.14*c.pbv]}}),rec={...mixP(gvn,{},.3,c.g),hr:[.52,.30,1.2],wd:N([.8,.45,.2]),hl:[-.52,.30,1.2],sn:N([-.8,.45,.2])};
  return{con,conk:wcon(c,dr,hr.r),con2:wcon(c,dl,rl,'off'),pre,give:gvn,rec,end:.5}};
/* catch with one blade, pin with the other */
function toWorldPt(c,p){return F.toW({x:c.px,y:c.py,h:c.fh,k:c.d.k},p)}
BL.trap=c=>{const main=c.how==='off'?'off':'weapon',cd=c.q.cd||[0,1,0],aW=dirL(c.fh,cd,c.fh+Math.PI),Cl=c.Ce,Pl=[Cl[0]-aW[0]*.15,Cl[1]-aW[1]*.15,Cl[2]-aW[2]*.15];
  const s=stance(c,{hip:[0,-.04,.88],lean:.08,twist:.0});c.pbv=c.pb;c.rf=1.1;const sw=c.sg0,dm=N([.30*(-sw),.30,.95]),dt=N([-.55*sw,.4,.45]),rM=Math.min(.28,OL(c.d)*.6);
  const back=(dir,r,C0)=>[C0[0]-dir[0]*r,C0[1]-dir[1]*r,C0[2]-dir[2]*r];let con,conk,con2;
  /* main = the blade that meets the blow at C; second = the other blade, pinning near it */
  if(main==='off'){const h2=hand(c,s,dt,.3,{C:Pl});con={...s,hl:back(dm,rM,Cl),sn:dm,hr:h2.hr,wd:dt,ed:[0,1,0]};conk=wcon(c,dm,rM,'off');con2=wcon(c,dt,h2.r,'weapon',toWorldPt(c,Pl))}
  else{const h=hand(c,s,dm,.30),rl=Math.min(.28,OL(c.d)*.6);con={...s,hr:h.hr,wd:dm,hl:back(dt,rl,Pl),sn:dt,ed:[0,1,0]};conk=wcon(c,dm,h.r);con2=wcon(c,dt,rl,'off',toWorldPt(c,Pl))}
  const pre={hip:[0,-.04,.9],hr:[.46,.10,1.2],wd:N([.4,.4,.8]),hl:[-.46,.10,1.2],sn:N([-.4,.4,.8])};
  const gvn=give(c,con,{set:{hr:[con.hr[0]*.9,con.hr[1]+.04,con.hr[2]-.06],hl:[con.hl[0]*.9,con.hl[1]+.04,con.hl[2]-.06]}});
  return{con,conk,con2,pre,give:gvn,end:.5,clipName:'catch'}};
/* one blade parries, the other is already on its way */
BL.coming=c=>{const dir=c.P==='V'?N([-.62,.24,.74]):c.P==='L'?N([-.2,.4,-.9]):N([-.18*c.sg0,.2,.97]),s=stance(c,{hip:[0,-.03,.90],lean:.08,twist:c.sg*.2});c.pbv=c.pb*.7;c.rf=1;const h=hand(c,s,dir,.30);
  const lb=N([.05,.97,.08]),con={...s,hr:h.hr,wd:dir,hl:[-.22,.40,1.06],sn:lb,ed:[0,.5,.8]},pre={hip:[0,-.03,.9],hr:[.40,.10,1.2],wd:N([.2,.5,.8]),hl:[-.36,.14,1.00],sn:N([-.2,.5,.5])};
  const gvn=give(c,con,{set:{hl:[-.12,.58,1.10],sn:lb}});gvn.hr=[mix(con.hr[0],.3,.3),con.hr[1]-.02,con.hr[2]-.05];
  return{con,conk:wcon(c,dir,h.r),pre,give:gvn,rec:{hl:[-.10,.56,1.12],sn:lb,hip:[0,.04,.88],lean:.16},end:.5}};
/* ---------- which one, when ---------- */
const WT={
 hang:c=>c.blade&&c.h==='head'&&(c.P==='V'||c.P==='D')&&c.how==='parry'?(c.lv===2?2.2:3.2):0,
 roof:c=>c.blade&&c.h==='head'&&c.P==='V'&&c.how==='parry'?2.6:0,
 cross:c=>c.blade&&c.how==='parry'&&c.h!=='legs'&&c.P!=='T'&&c.P!=='L'?(c.P==='H'||c.P==='D'?3.4:1):0,
 beat:c=>(c.blade||c.k==='spear')&&c.how==='parry'&&c.h!=='legs'&&(c.P==='H'||c.P==='D'||c.P==='T')?(c.P==='T'?3.4:2.6):0,
 sweep:c=>c.blade&&c.how==='parry'&&c.h==='legs'?4:0,
 lowward:c=>c.blade&&c.how==='parry'&&c.h==='legs'?(c.lv===0?3:1.8):0,
 half:c=>c.blade&&!c.sh&&c.k!=='dual'&&c.how==='parry'&&c.h!=='legs'&&c.P!=='T'?(c.I>1.7?5:c.P==='V'&&c.h==='head'?1.4:.5):0,
 catch:c=>c.blade&&c.how==='parry'&&c.h!=='legs'&&c.P!=='T'?2.2:0,
 turn:c=>c.lv>=1&&c.blade&&c.how==='parry'&&c.h!=='legs'&&c.P!=='T'&&c.k!=='spear'?(c.lv===2?4.2:2.0):0,
 stepback:c=>c.lv>=1&&c.blade&&c.how==='parry'&&c.h!=='legs'&&(c.P==='V'||c.P==='T'||c.P==='D')?(c.lv===2?2.4:1.6):0,
 slip:c=>c.lv>=1&&c.blade&&c.how==='parry'&&c.h!=='legs'&&(c.P==='V'||c.P==='T')?(c.lv===2?2.6:1.2):0,
 flail:c=>c.lv===0&&c.blade&&c.how==='parry'&&c.h!=='legs'?5:0,
 hafth:c=>c.haft&&!c.sh&&c.how==='parry'&&(c.P==='V'||c.P==='D')&&c.h!=='legs'?6:0,
 haftv:c=>c.haft&&!c.sh&&c.how==='parry'&&(c.P==='H'||c.P==='D'||c.P==='T')&&c.h!=='legs'?5:0,
 haftslant:c=>c.haft&&!c.sh&&c.how==='parry'&&c.h==='legs'?6:0,
 brace:c=>c.how==='shield'?(c.I>1.6?5.5:c.I>1.1?1.6:.4):0,
 deflect:c=>c.how==='shield'&&c.P!=='B'?(c.h==='legs'?.2:3):0,
 punch:c=>c.how==='shield'&&c.h!=='legs'&&c.lv>=1&&c.I<2.4?2.4:0,
 kneel:c=>c.how==='shield'&&c.h==='head'&&c.P==='V'?(c.I>1.4?5:1.8):0,
 wall:c=>c.how==='shield'&&c.h!=='legs'&&c.I<2.2?(c.style==='wall'?7:c.style==='drill'?3:.5):0,
 lowshield:c=>c.how==='shield'&&c.h==='legs'?5:0,
 cower:c=>c.how==='shield'&&c.lv===0&&c.h!=='legs'?5:0,
 xblock:c=>c.k==='dual'&&(c.how==='off'||c.how==='parry')&&(c.P==='V'||c.P==='D'||c.P==='L')?(c.I>1.4?5:3):0,
 trap:c=>c.k==='dual'&&(c.how==='off'||c.how==='parry')&&c.h!=='legs'&&(c.P==='H'||c.P==='T'||c.P==='D')?4:0,
 coming:c=>c.k==='dual'&&c.how==='parry'&&c.lv>=1&&c.P!=='T'?(c.lv===2?4:2.4):0};
/* style and rank preferences */
const STY={wall:{wall:3,brace:1.4,kneel:1.2,deflect:.8,punch:.8},drill:{wall:1.6,deflect:1.2},dancer:{slip:3,stepback:2,beat:1.6,turn:1.5,sweep:1.2},duelist:{beat:2,turn:2.4,slip:1.6,catch:1.4,stepback:1.3},brawler:{brace:1.8,punch:2.6,catch:.6,turn:.4},reaper:{half:2.2,hang:1.3},twin:{xblock:1.6,trap:1.6,coming:2.2}};
function choose(c,skip){const o=F.Defense&&F.Defense.only;if(o&&WT[o]&&WT[o](c)>0&&!(skip&&skip.has(o)))return o;const z={},sty=STY[c.style]||{};let any=0;
  for(const n in WT){if(skip&&skip.has(n))continue;let w=WT[n](c);if(!(w>0))continue;w*=sty[n]||1;if((c.d.braced||!c.d.t&&F.orders?.order==='Shield Wall')&&(n==='wall'||n==='brace'))w*=4;if(c.lv===2){if(n==='flail'||n==='cower')w=0;if(n==='brace'||n==='kneel'||n==='half')w*=.7}z[n]=w;any=1}
  return any?F.pick(z):null}
const RF={beat:.9,lowward:1.15,half:1.35,catch:1.1,stepback:.8,slip:.9,hafth:1.15,haftv:1.15,haftslant:1.1,brace:1.7,deflect:1.1,punch:1.05,kneel:1.5,wall:1.9,lowshield:1.2,cower:.9,xblock:1.2,trap:1.1};
/* ---------- the hook ---------- */
function defend(d,a,q,how,inf){
  if(how!=='shield'&&how!=='parry'&&how!=='off')return false;if(d.dead)return false;
  if(how!=='shield'&&!W[d.w])return false;if(how==='off'&&!OFF[d.sh])return false;if(how==='shield'&&!shieldy(d))return false;
  const c=mkctx(d,a,q,how,inf),skip=new Set();let nm,v=null;
  for(let i=0;i<4;i++){nm=choose(c,skip);if(!nm)return false;c.opt={};c.Ce=c.lc.slice();c.rf=RF[nm]||1;v=BL[nm](c);if(v)break;skip.add(nm)}
  if(!v)return false;
  if(v.myD&&v.myD.lh!==undefined)v.myD.lh0=(W[d.w]&&W[d.w].lh)||0;
  finish(c,nm,v);return true}
PLUG.use('defend','defense',10,oldD=>(d,a,q,how,inf)=>{let r=false;try{r=defend(d,a,q,how,inf)}catch(e){F.defErr=(F.defErr||0)+1;F.defErrLast=e;if(F.defDebug)throw e}return r||(oldD?oldD(d,a,q,how,inf):false)});
/* the blow drives him back, his knees give */
const oldC=PLUG.clash;PLUG.clash=(a,d,q,how,C,dir,push)=>{const c=d.clip,my=c&&c.myD;
  if(my&&my.v&&(how==='shield'||how==='parry'||how==='off')){const eng=how==='shield'?.16*push/Math.sqrt(d.bk*d.k):0,extra=my.dist-eng;if(extra>.004)shove(d,dir,extra*Math.sqrt(d.bk*d.k));if(my.pb>.05)jolt(d,{4:-3.6*my.pb*(my.lv===0?1.3:1),0:-1.2*my.pb})}
  return oldC?oldC(a,d,q,how,C,dir,push):undefined};
/* second hand on the haft or the blade, only while the block lasts */
const oldP=PLUG.pose;PLUG.pose=(m,P,dt,T)=>{const c=m.clip,my=c&&c.myD;
  if(my&&my.lh!==undefined){const t=c.t-c.Ti,w=sm((t+.22)/.16)*sm((.40-t)/.18);
    /* a man with no second grip in guard reaches for the weapon (binds.js moves the hand): switching m.lh on would snap it there in one frame */
    if(my.lh0||!F.BINDS){m.lh=mix(my.lh0,my.lh,w);m.myLh=1}else if(m.bj){m.bj.gw=w;m.bj.gd=my.lh}}
  else if(m.myLh){m.lh=(W[m.w]&&W[m.w].lh)||0;m.myLh=0}
  if(oldP)oldP(m,P,dt,T)};
F.Defense={catches:(d,I)=>["half","trap","xblock"].includes(d.clip?.myD?.v)||I>1.9,variants:BL,weights:WT,stat:STAT,impactOf,resistOf,distOf,pathOf,choose};
})();
