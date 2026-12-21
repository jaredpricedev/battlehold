/* weight.js: body mechanics for every blow. Anticipation, hips lead / chest follows / arm whips last, step in,
   follow-through and a recovery that shows the cost, rebound when blocked. Works through PLUG.keys / PLUG.land / PLUG.clash / PLUG.tick,
   so all blows (also ones other files add) get it without being edited. Never changes the contact time or point. */
(()=>{
const F=Fight,B=Body,{PLUG,A,W,R,rr,mix,clamp,kindOf,jolt,shove}=F,{HX,HZ,LEAN,TWIST,HL,HR,WD,SN}=B;
const TUNE=Fight.WEIGHT=Fight.WEIGHT||{ant:1,tail:1,follow:1,pace:1};
const master=m=>m.st===2||!!m.awake,green=m=>m.st===0&&!m.gift;
const n3=v=>{const l=Math.hypot(v[0],v[1],v[2])||1;return[v[0]/l,v[1]/l,v[2]/l]};
const mx3=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
const add3=(a,b,k)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
const my=m=>m.myWeight||(m.myWeight={bf:1,wt:0,t0:0,miss:0});
/* how heavy is this blow (0..1.2) */
function weightOf(a,q,o){const w=W[a.w],k=kindOf(a);let x=q.heavy||k==='two'?1:w&&w.crush?.85:k==='axe'?.7:k==='spear'?.45:k==='dual'?.35:.45;
  if(q.kick||q.body||q.shield||q.dirt)x=Math.min(x,.35);if(q.far)x+=.1;if(o&&o.quick)x*=.55;return x}
/* rank and style: amp = how big the body moves, spd = how fast the weight comes, bal = how well he keeps balance */
F.weightOf=weightOf;
function who(a){const st=a.style,r=master(a)?{amp:.55,sec:.55,bal:1.5,fol:.5,lead:1.6,bad:0}:green(a)?{amp:1.5,sec:1.25,bal:.4,fol:1.35,lead:.1,bad:1}:a.gift?{amp:.9,sec:.8,bal:1,fol:.8,lead:1.1,bad:0}:{amp:1,sec:1,bal:1,fol:1,lead:1,bad:0};
  const S={reaper:{amp:1.2,fol:1.3,hd:1.5,tw:1.1},brawler:{amp:1,fol:.9,hd:1.1,lean:.08},duelist:{amp:.8,fol:.7,hd:.6,tw:.8},dancer:{amp:.85,fol:1,hd:.6},wall:{amp:.8,fol:.8,hd:1,sh:1},twin:{amp:.95,fol:1,hd:.9}}[st];
  return{...r,amp:r.amp*(S?.amp||1),fol:r.fol*(S?.fol||1),hd:S?.hd||1,tw:S?.tw||1,lean:S?.lean||0,sh:S?.sh||0}}
const gH=(g,i)=>[g[i],g[i+1],g[i+2]];

PLUG.keys=(old=>(a,d,q,keys,info)=>{
  const r0=old?old(a,d,q,keys,info):undefined;let shift=r0&&r0.shift||0,opts=r0&&r0.opts||null;
  if(!q||q.tap||!q.wind||!q.end)return r0;;
  const o=info.o||{},how=info.how,blocked=info.blocked,v=info.v||1,g=F.guard(a),Ti0=info.Ti+shift;
  let hi=-1,best=1e9;for(let i=0;i<keys.length;i++){const e=Math.abs(keys[i][0]-Ti0);if(e<best){best=e;hi=i}}
  if(hi<1||best>.02)return r0;
  const K=F.WEIGHT,wt=weightOf(a,q,o),rk=who(a),amp=rk.amp,fl=!!o.flurry,quick=!!o.quick;
  const pre=keys.slice(0,hi),Ti=keys[hi][0],Tend=keys[keys.length-1][0],tail=Tend-Ti,hitK=keys[hi];
  const windK=pre[pre.length-1],wp=windK[1],hp=hitK[1],ep=q.end;
  const plain=pre.length===1&&!o.feint&&!q.air&&q.n!=='leap'&&q.n!=='turn'&&!q.turn;
  const weapon=!(q.kick||q.body||q.dirt);
  /* ---------- 1. anticipation ---------- */
  let s=0;if(!fl&&plain){s=(.045+.095*wt)*rk.sec*(quick?.35:1)*K.ant/Math.sqrt(v);if(q.kick||q.body)s*=.6;if(master(a))s*=.8}
  const A_=Math.min(1.5,(.25+.85*wt)*amp*(quick?.5:1)*K.ant);
  const out=[];
  if(s>.012){
    const hw=wp.hip||gH(g,HX),lw=wp.lean??g[LEAN],tw=wp.twist??g[TWIST];
    const ant={hip:[hw[0]*.6,hw[1]-.045*A_,hw[2]-.055*A_*rk.hd],lean:lw*.35+.05*A_*(wt>.6?1:.6),twist:tw*.38,ed:wp.ed};
    if(wp.hr&&weapon){const gh=gH(g,HR),h0=mx3(gh,wp.hr,.4);ant.hr=[h0[0],h0[1]-.05*A_,h0[2]-.05*A_];if(wp.wd)ant.wd=n3(mx3(gH(g,WD),wp.wd,.4))}
    out.push([s,ant,0]);
    const w2={...wp},h2=wp.hip||[0,0,.9];
    if(wp.hr&&weapon)w2.hr=[wp.hr[0]+(wp.hr[0]>0?.02:-.02)*A_,wp.hr[1]-.05*A_*(.6+wt),wp.hr[2]+(wp.hr[2]>1.2?.04:-.02)*A_];
    if(wp.twist!==undefined)w2.twist=wp.twist*(1+.08*A_*rk.tw);
    w2.hip=[h2[0],h2[1]-.015*A_,h2[2]-.02*A_*rk.hd];
    out.push([windK[0]+s,w2,(wt>.55||rk.bad)&&!quick?3:1]);
  }else{s=0;for(const k of pre)out.push(k)}
  const bs=blocked?.5:1,kd=master(a)?.5:green(a)?0:1,os=K.os||{hip:1,torso:1,armR:1},oh=bs*(fl?0:.05*rk.lead*(1+.5*wt)*(green(a)?.3:1)),ot=bs*(fl?0:.028*rk.lead*(1+.4*wt)),oa=bs*(green(a)?.022:-.04*(1+.5*wt)*(.6+.4*kd)),hold=Math.max(0,oh*os.hip,ot*os.torso)+.006;
  opts={...(opts||{}),off:{hip:oh*os.hip,torso:ot*os.torso,armR:oa*os.armR,...(opts&&opts.off)}};
  /* ---------- 2/3. strike: hips lead, weight forward into the blow ---------- */
  const hh=hp.hip||[0,.08,.88],hit={...hp};
  if(weapon&&!q.kick&&!K.nohit){hit.hip=[hh[0],hh[1]+.035*wt*rk.amp,hh[2]-.02*wt];hit.lean=(hp.lean??.2)+(.04*wt+rk.lean)*(1);}
  const strike=K.noease?2:wt>.55&&!quick?4:master(a)?5:2;
  out.push([Ti+s,hit,strike==5?2:strike]);
  /* ---------- 4/5. follow-through, recovery or rebound ---------- */
  const T1=Ti+s;
  if(blocked&&!q.shield&&!q.off){
    /* the weapon is thrown back by the contact; chest and arms go with it */
    const bw=wp,hr=hp.hr||ep.hr,rb=Math.min(1.6,(.5+.8*wt)*(green(a)?1.4:master(a)?.7:1));
    const reb={hr:hr?mx3(hr,bw.hr||hr,.5+.2*wt):undefined,wd:n3(mx3(q.cd||[0,1,0],bw.wd||[0,.3,.9],.6)),lean:-.06-.10*rb,twist:(bw.twist||0)*.5,hip:[0,-.05-.05*rb,.92+.02*rb],hp:-.10*rb,hl:q.sh?undefined:[-.40,.10,1.28],ed:q.ed};
    if(!reb.hr)delete reb.hr;if(!reb.hl)delete reb.hl;
    const shud={...reb,hr:reb.hr&&[reb.hr[0]+.03,reb.hr[1]-.03,reb.hr[2]-.03],wd:n3(add3(reb.wd,[.12,0,-.1],1)),twist:(reb.twist||0)*.5,lean:reb.lean*.5,hip:[0,-.03,.90],hp:0};
    const rec={hip:[0,-.03,.88-.03*wt],lean:.06+.05*wt,twist:(bw.twist||0)*.2};
    const L=Math.max(.26,tail);
    out.push([T1+hold,hit,0],[T1+hold+.04,reb,5],[T1+hold+.11,shud,3],[T1+hold+.2+.08*wt,rec,0],[T1+L*(.85*K.tail),{},0]);
  }else{
    const F_=Math.min(1.6,(.35+.75*wt)*rk.fol*K.follow)*(how==='dodge'?1.5:1)*(how==='hit'&&master(a)?.8:1),mis=how==='dodge';
    /* carry on past the target: end pose pushed on along the line from the hit to the end */
    const ext=(p,prev,k)=>{const f={...p};for(const n of['lean','twist'])if(p[n]!==undefined&&prev[n]!==undefined)f[n]=p[n]+(p[n]-prev[n])*k;
      if(p.hip&&prev.hip)f.hip=[p.hip[0]+(p.hip[0]-prev.hip[0])*k,p.hip[1]+(p.hip[1]-prev.hip[1])*k+.05*F_,p.hip[2]+(p.hip[2]-prev.hip[2])*k-.025*F_];
      if(p.hr&&wp.hr)f.hr=add3(p.hr,[p.hr[0]-wp.hr[0],p.hr[1]-wp.hr[1],p.hr[2]-wp.hr[2]],k*.28);
      if(p.wd&&prev.wd)f.wd=n3(add3(p.wd,[p.wd[0]-prev.wd[0],p.wd[1]-prev.wd[1],p.wd[2]-prev.wd[2]],k*.6));return f};
    const fk=ext({...ep,ed:q.ed},{...hit,hr:ep.hr,wd:q.cd||ep.wd},.28*F_);
    if(rk.bad&&weapon){fk.roll=.12*(R()<.5?1:-1);fk.hip=[fk.hip[0]+.04*(R()<.5?1:-1),fk.hip[1],fk.hip[2]]}
    const t1=hold+Math.min(.09+.02*wt,tail*.3),Lt=tail*K.tail*(master(a)?.85:green(a)?1.0:1)*(mis?1+.2*wt:1);
    out.push([T1+hold,hit,0],[T1+t1,fk,1]);
    /* settle: weight lands on the front leg, then he rises */
    const sl={...fk,hip:[fk.hip[0]*.6,fk.hip[1]*.8,fk.hip[2]-.01],lean:(fk.lean??.2)*.92+(mis?.1*wt:0),twist:(fk.twist||0)*.85};
    out.push([T1+Lt*.42,sl,0]);
    if(mis&&wt>.45&&rk.bal<1.2){const d2={...sl,lean:(sl.lean||0)+.16*wt/rk.bal,hip:[sl.hip[0]+(R()<.5?.05:-.05),sl.hip[1]+.04*wt,sl.hip[2]-.04*wt],roll:.1*(R()<.5?1:-1),hp:.12};out.push([T1+Lt*.66,d2,0])}
    else out.push([T1+Lt*.7,{hip:[0,.02,.88],lean:.1,twist:(fk.twist||0)*.3},0]);
    out.push([T1+Lt,{},0]);
  }
  /* ---------- write back ---------- */
  keys.length=0;for(const k of out)keys.push(k);
  if(!blocked&&wt>.5&&!opts.lt&&!K.nolt)opts.lt=Math.min(.30,Ti+s);
  my(a).wt=wt;
  return{shift:shift+s,opts};
})(PLUG.keys);

/* ---------- blocked: the attacker is thrown back; hit: weight sinks into it; miss: dragged on ---------- */
PLUG.clash=(old=>(a,d,q,how,C,dir,push)=>{if(old)old(a,d,q,how,C,dir,push);if(a.dead||q.tap||a.clip&&a.clip.probe)return;const wt=weightOf(a,q,null),g=green(a),mm=master(a);
  const k=(g?1.5:mm?.6:1)*wt*Math.min(1.5,push);
  jolt(a,{0:-3.2*k,4:1.8*k,5:-1.4*k,1:(R()<.5?1:-1)*1.2*k*(g?1.5:1),2:-1.8*k});
  shove(a,dir+Math.PI,(.05+.10*wt)*(g?1.4:mm?.5:1));
  PLUG.myImpact&&PLUG.myImpact(a,d,how)})(PLUG.clash);
PLUG.land=(old=>(a,d,q,how,du)=>{if(old)old(a,d,q,how,du);if(a.dead||q.tap||a.clip&&a.clip.probe)return;const wt=weightOf(a,q,null),dir=Math.atan2(d.y-a.y,d.x-a.x),g=green(a),mm=master(a),m=my(a);
  if(how==='hit'){jolt(a,{0:1.4*wt,4:-1.6*wt});shove(a,dir,.02+.04*wt*(mm?.5:1))}
  else if(how==='dodge'){const k=wt*(g?1.5:mm?.4:1);jolt(a,{0:2.6*k,2:(R()<.5?1:-1)*1.5*k,4:-1.2*k});shove(a,dir,.04+.2*wt*(g?1.3:mm?.5:1));m.miss=F.T}})(PLUG.land);

/* ---------- feet: back heel comes up as the weight goes into the blow, front foot plants ---------- */
PLUG.tick=(old=>(dt,men,T)=>{if(old)old(dt,men,T);
  for(const m of men){const c=m.clip;if(!c||c.probe||!c.Ti||c.Ti>1e8||c.guarding||!A[c.name]||m.dead)continue;const t=c.t-c.Ti,w=my(m).wt;if(t<-.28||t>.32||w<.2)continue;
    const k=t<-.04?clamp((t+.28)/.24,0,1):clamp(1-(t-.1)/.2,0,1);if(k<=0)continue;
    const p0=F.ideal(m,0),p1=F.ideal(m,1),fr=(p0[0]-p1[0])*Math.cos(m.h)+(p0[1]-p1[1])*Math.sin(m.h)>=0?0:1,f=m.feet;
    const bk=f[1-fr],ft=f[fr];if(bk.u>=1)bk.pit=Math.min(bk.pit,-.7*k*Math.min(1,w+.2));
    if(ft.u>=1&&t>-.06)ft.pit=Math.max(ft.pit,.35*clamp(1-t/.3,0,1)*Math.min(1,w+.3))}})(PLUG.tick);
})();
