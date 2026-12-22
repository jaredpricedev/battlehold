/* ranks_master: what makes a legend (st 2) or an awakened gifted man look unlike everyone else.
   Calm tall guards with the weapon low or on the shoulder, 12 blows of tiny effort (5 against crowds),
   a still body that turns its head from man to man, and a quiet moment after a kill. Data only, plus three small wraps. */
(()=>{
const F=Fight,B=Body,{A,PLUG,R,rr,gap,busy,play,kindOf,reachOf,clamp,ang}=F,{HZ,LEAN,HYAW,HPIT,ROLL}=B,Rk=Ranks,master=Rk.master;
const my=m=>m.myMaster||(m.myMaster={tg:null,until:0,yaw:0,pit:0,t0:0,nx:null,after:0});
/* ---------- 1. guards: tall, calm, weapon low or on the shoulder, shield hanging ---------- */
const G=Rk.GUARD.master;
G.blade=[
 {hip:[0,0,.97],lean:-.02,twist:-.04,hp:-.03,hr:[.34,.12,.86],wd:[.18,.70,-.68],hl:[-.34,.04,.84],sn:[-.78,.45,-.35]},
 {hip:[0,0,.97],lean:-.03,twist:-.08,hp:-.02,hr:[.32,.02,1.34],wd:[.22,-.52,.82],hl:[-.30,.02,.86],sn:[-.80,.40,-.30]},
 {hip:[0,0,.96],lean:0,twist:-.16,hp:.02,hr:[.40,-.04,.80],wd:[.30,-.45,-.84],hl:[-.38,.10,.94],sn:[-.70,.60,-.20]}];
G.axe=G.blade;
G.spear=[
 {hip:[0,0,.96],lean:-.02,twist:-.10,hp:-.02,hr:[.32,.06,.84],wd:[-.04,.80,-.60],hl:[-.34,.06,.88],sn:[-.80,.40,-.30]},
 {hip:[0,0,.97],lean:-.03,twist:-.08,hp:-.03,hr:[.30,.06,1.34],wd:[.10,-.30,.95],hl:[-.32,.08,.90],sn:[-.80,.40,-.30]},
 {hip:[0,0,.96],lean:-.02,twist:-.12,hp:0,hr:[.36,.10,.98],wd:[-.03,.90,.40],hl:[-.34,.10,.94],sn:[-.74,.50,-.25]}];
G.two=[
 {hip:[0,0,.97],lean:-.03,twist:-.10,hp:-.02,hr:[.26,.04,1.38],wd:[.10,-.45,.89]},
 {hip:[0,0,.96],lean:-.02,twist:-.06,hp:.02,hr:[.16,.24,.90],wd:[.08,.35,-.93]},
 {hip:[0,0,.96],lean:-.01,twist:-.14,hp:0,hr:[.36,.10,.94],wd:[.62,.20,-.75]}];
G.dual=[
 {hip:[0,0,.97],lean:-.02,twist:0,hr:[.40,.10,.84],wd:[.22,.62,-.75],hl:[-.40,.10,.84],sn:[-.22,.62,-.75]},
 {hip:[0,0,.97],lean:-.03,twist:-.04,hr:[.30,.02,1.34],wd:[.20,-.50,.84],hl:[-.40,.10,.84],sn:[-.20,.70,-.70]},
 {hip:[0,0,.96],lean:-.01,twist:0,hr:[.44,-.04,.84],wd:[.30,-.50,-.80],hl:[-.44,-.04,.84],sn:[-.30,-.50,-.80]}];
/* ---------- 2. attacks (rank 2: legends and awake gifted men only) ---------- */
const ONE=['blade','axe','dual'],add=(n,o)=>{A[n]={n,rank:2,...o}};
/* against crowds */
add('mflat',{k:ONE,say:'draws one flat cut across three men',wind:{hr:[.56,-.04,1.28],wd:[.90,-.30,.10],lean:-.02,twist:-.70,hip:[0,-.02,.95]},hit:{lean:.08,twist:.10,hip:[0,.08,.92]},end:{hr:[-.46,.30,1.28],wd:[-.95,.25,.10],lean:.06,twist:.95,hip:[0,.08,.92]},cd:[.16,.98,.04],ed:[-1,0,0],h:'body',s:1,w:1.4,crowd:1,wide:1,dmg:1.1});
add('mround',{k:ONE,say:'turns low and cuts all round him',wind:{hr:[.60,-.10,.92],wd:[.86,-.40,-.10],lean:.14,twist:-.90,hip:[0,-.02,.78]},hit:{lean:.18,twist:.20,hip:[0,.06,.76]},end:{hr:[-.42,.30,.86],wd:[-.94,.30,-.06],lean:.16,twist:.95,hip:[0,.06,.76]},cd:[.16,.95,-.20],ed:[-1,0,-.1],h:'legs',s:1,w:1.2,turn:1,crowd:1,wide:1,ring:1,trip:.35,dmg:.9});
add('mspear',{k:['spear'],say:'whirls the spear round his whole body',wind:{hr:[.46,-.04,1.18],wd:[.86,-.46,.14],lean:0,twist:-.90,hip:[0,0,.92]},hit:{lean:.08,twist:.20,hip:[0,.06,.90]},end:{hr:[-.34,.34,1.10],wd:[-.94,.30,.06],lean:.08,twist:.90,hip:[0,.06,.90]},cd:[.18,.94,.06],ed:[-1,0,0],h:'body',s:1,w:1.3,turn:1,crowd:1,wide:1,ring:1,dmg:1.0});
add('mwheel',{k:['two'],say:'wheels the long blade round at the waist',wind:{hr:[.42,-.06,1.12],wd:[.90,-.34,.10],lean:.02,twist:-.95,hip:[0,0,.88]},hit:{lean:.12,twist:.20,hip:[0,.06,.88]},end:{hr:[-.42,.24,1.14],wd:[-.95,.16,.12],lean:.10,twist:1.0,hip:[0,.06,.88]},cd:[.18,.97,.02],ed:[-1,0,0],h:'body',s:1,w:1.2,turn:1,crowd:1,wide:1,ring:1,heavy:1,dmg:1.1});
add('mopen',{k:['dual'],both:1,say:'opens both blades outward at once',wind:{hr:[-.22,.40,1.18],wd:[-.50,.80,.10],hl:[.22,.40,1.18],sn:[.50,.80,.10],lean:-.02,twist:0,hip:[0,-.04,.94]},hit:{lean:.08,twist:0,hip:[0,.08,.92]},end:{hr:[.66,.20,1.22],wd:[.95,.20,.10],hl:[-.66,.20,1.22],sn:[-.95,.20,.10],lean:.06,twist:0,hip:[0,.08,.92]},cd:[.45,.88,.06],ed:[1,0,0],h:'body',s:0,w:1.4,crowd:1,wide:1,ring:1,dmg:1.3});
/* tiny-effort single blows */
add('msidestep',{k:ONE,say:'steps off the line and cuts short as the man goes by',wind:{hr:[.40,.10,1.14],wd:[.55,.35,.30],lean:0,twist:.20,hip:[.10,0,.92]},hit:{lean:.06,twist:-.20,hip:[.04,.08,.90]},end:{hr:[.56,.30,1.10],wd:[.92,.30,.04],lean:.08,twist:-.40,hip:[.04,.08,.90]},cd:[.25,.95,.05],ed:[-1,0,0],h:'body',s:-.3,w:1.2,side:.7,edge:.08,dmg:1.1});
add('mrimthrust',{k:['blade','spear','dual'],sh:1,say:'thrusts over the rim of his shield',wind:{hr:[.30,-.02,1.50],wd:[-.05,.99,-.05],hl:[-.12,.36,1.38],sn:[0,1,.2],lean:-.02,twist:-.20,hip:[0,-.04,.94]},hit:{lean:.12,twist:.20,hip:[0,.14,.92],hl:[-.12,.38,1.38],sn:[0,1,.2]},end:{hr:[.14,.54,1.52],wd:[-.04,1,-.06],hl:[-.12,.38,1.38],sn:[0,1,.2],lean:.12,twist:.20,hip:[0,.14,.92]},cd:[-.04,1,-.06],ed:[0,0,0],h:'head',s:0,w:1.0,tip:1,far:.15,dmg:1.2});
add('mbeat',{k:ONE,say:'knocks the weapon aside and cuts in the same motion',wind:{hr:[.30,.20,1.14],wd:[-.55,.78,.30],lean:0,twist:.15,hip:[0,-.02,.93]},hit:{lean:.10,twist:.20,hip:[0,.10,.90]},end:{hr:[.14,.50,1.38],wd:[.10,.90,-.42],lean:.12,twist:.30,hip:[0,.10,.90]},cd:[.10,.97,.10],ed:[0,.2,-1],h:'head',s:.3,w:1.3,edge:.14,dmg:1.15});
add('mhalf',{k:['two'],say:'jabs with the point, hand on the blade',wind:{hr:[.18,.30,1.30],wd:[.05,.90,.20],lean:0,twist:-.10,hip:[0,-.02,.95]},hit:{lean:.08,twist:.14,hip:[0,.10,.92]},end:{hr:[.10,.54,1.30],wd:[-.02,1,-.05],lean:.10,twist:.14,hip:[0,.10,.92]},cd:[-.03,1,0],ed:[0,0,0],h:'head',s:0,w:1.2,tip:1,far:.1,fast:.8,dmg:1.15});
add('mshove',{k:[...ONE,'two'],say:'shoves him away with the flat of the blade',wind:{hr:[.32,.22,1.18],hl:[-.22,.26,1.34],wd:[-.80,.18,.56],lean:0,twist:-.12,hip:[0,-.04,.92]},hit:{hr:[.28,.50,1.16],hl:[-.20,.52,1.32],wd:[-.92,.10,.36],lean:.16,twist:.05,hip:[0,.12,.90]},end:{hr:[.28,.50,1.16],hl:[-.20,.52,1.32],wd:[-.92,.10,.36],lean:.18,twist:.05,hip:[0,.12,.90]},ed:[0,1,0],h:'body',s:0,w:.8,body:.6,dmg:.3,push:1.8,stag:.7});
add('mslap',{k:['blade','axe'],nosh:1,say:'slaps him across the face with his free hand',wind:{hl:[-.50,.10,1.30],lean:0,twist:.30,hip:[0,-.02,.95]},hit:{lean:.04,twist:-.20,hip:[0,.08,.94]},end:{hl:[.04,.56,1.52],lean:.06,twist:-.30,hip:[0,.08,.94]},ed:[0,0,0],h:'head',s:0,w:.6,body:.52,dmg:.2,push:.6,stag:.8});
add('mkneekick',{say:'kicks the knee out, then cuts',wind:{lean:-.04,twist:.15,hip:[0,-.04,.95]},hit:{lean:-.08,twist:-.10,hip:[0,.10,.94]},end:{lean:-.02,twist:0,hip:[0,.06,.94]},h:'legs',s:0,w:.8,kick:.92,dmg:.25,push:1.2,stag:.5,trip:.5,then:1});
const THEN={blade:'over',axe:'over',dual:'flick',spear:'thrust',two:'cleave'};
/* shield men do not slap */
const oc=PLUG.can;PLUG.can=(a,q,d)=>oc(a,q,d)&&!(q.nosh&&a.sh&&a.sh.startsWith('sh_'));
/* ---------- 3. pose: nearly still, slow breath, head turns calmly from man to man ---------- */
Rk.POSE.master=(m,P,T,w)=>{const s=my(m),dt=clamp(T-s.t0,0,.1);s.t0=T;
 if(T>s.until){s.until=T+rr(1,2);let b=[];for(const e of F.men)if(e.t!==m.t&&!e.dead&&!e.see){const g=gap(m,e);if(g<9)b.push([g,e])}b.sort((x,y)=>x[0]-y[0]);s.tg=b.length?b[R()*Math.min(3,b.length)|0][1]:null}
 let ty=0,tp=0;if(s.tg&&!s.tg.dead){ty=clamp(ang(Math.atan2(s.tg.y-m.y,s.tg.x-m.x)-m.h-(P[B.TWIST]||0)*.2),-1,1);tp=-.04}else ty=.25*Math.sin(T*.5+m.ph);
 const k=1-Math.exp(-dt*3.2);s.yaw+=(ty-s.yaw)*k;s.pit+=(tp-s.pit)*k;
 P[HYAW]+=s.yaw*w;P[HPIT]+=s.pit*w;P[HZ]+=.007*w*Math.sin(T*1.5+m.ph);P[LEAN]+=.012*w*Math.sin(T*1.5+m.ph+.6);P[ROLL]+=.01*w*Math.sin(T*.7+m.ph)};
/* ---------- 4. after a kill: a quiet moment, only when nobody is close ---------- */
const nearest=(m,r)=>{let b=null,bd=r;for(const e of F.men)if(e.t!==m.t&&!e.dead&&!e.see){const g=gap(m,e);if(g<bd){bd=g;b=e}}return b};
const yawTo=(m,e)=>clamp(ang(Math.atan2(e.y-m.y,e.x-m.x)-m.h),-1,1);
const QUIET=[
 m=>['mflick',[[.20,{hr:[.48,.26,.98],wd:[.40,.30,-.85],lean:-.02,hp:.10},1],[.34,{hr:[.54,.28,.94],wd:[.92,.30,-.20],lean:-.02,hp:.10},1],[.60,{hr:[.46,.20,.90],wd:[.30,.60,-.74],hp:.06},0],[1.0,{},0]]],
 m=>['mrest',[[.40,{hr:[.30,.0,1.38],wd:[.20,-.55,.80],lean:-.03,hip:[0,0,.97],hp:-.02},0],[1.20,{hr:[.30,.0,1.38],wd:[.20,-.55,.80],lean:-.03,hip:[0,0,.97],hp:-.02},0],[1.60,{},0]]],
 m=>{const e=nearest(m,14),y=e?yawTo(m,e):.5;return['mlook',[[.45,{hy:y,hp:-.04,hip:[0,0,.97],lean:-.03},0],[1.40,{hy:y,hp:-.04,hip:[0,0,.97],lean:-.03},0],[1.80,{},0]]]},
 m=>['mroll',[[.45,{hip:[0,0,.96],lean:-.05,hp:-.16,hy:-.35},0],[.90,{hip:[0,0,.97],lean:-.03,hp:.04,hy:.35},0],[1.30,{hy:0},0],[1.65,{},0]]]];
const ok=PLUG.kill;PLUG.kill=(a,d)=>{ok(a,d);if(master(a)&&a.fight&&!a.shoots&&R()<.5)my(a).after=F.T+rr(.35,.6)};
/* tick: the quiet clip, and the quick cut that follows a knee kick */
const ot=PLUG.tick;PLUG.tick=(dt,men,T)=>{ot(dt,men,T);for(const m of Rk.masters){if(m.dead||m.shoots||!m.fight||!m.myMaster)continue;const s=m.myMaster,c=m.clip;
 if(s.nx){const e=s.nx.e;if(e.dead||T-s.nx.t>1.2)s.nx=null;else if((!busy(m)||c&&!c.weak&&!c.dead&&!c.locked&&c.t>c.Ti+.10)&&gap(m,e)<reachOf(m)+.6){s.nx=null;F.attack(m,e,{quick:1,name:THEN[kindOf(m)]||'over'});continue}}
 if(s.after&&T>=s.after){if(busy(m)&&!c.soft){if(T-s.after>1.2)s.after=0;continue}s.after=0;if(!nearest(m,3)){const[n,k]=F.one(QUIET)(m);play(m,n,k,{soft:1})}}}};
/* a knee kick that lands is followed by a cut */
const ol=PLUG.land;PLUG.land=(a,d,q,how,du)=>{ol(a,d,q,how,du);if(q.then&&how==='hit'&&master(a)&&!d.dead)my(a).nx={e:d,t:F.T}};
})();
