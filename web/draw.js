/* Puts one man on screen from his pieces: body, hair, beard, helmet, cloak, weapon, shield or second blade. */
const Draw=(()=>{
const edgeZ=a=>[a[2],a[1],-a[0]],EDGE=/^w_(axe|mace|great|pole|maul|knife|club|falch)/;
function load(men){for(const n in men)Paint.addMesh(n,men[n],EDGE.test(n)?edgeZ:null);for(const q of['near','far'])for(const k of['knife','falch'])Paint.addMesh('o_'+k+'_'+q,men['w_'+k+'_'+q],edgeZ)}
function man(m,i,near){const q=near?'_near':'_far',L=m.look||{},code=(L.pat||0)+8*(L.shd||0)+(L.war?64:0),put=n=>Paint.put(n+q,i,m.seed,code,m.scars,m.t,m.hue,m.grey,m.dents);m.row=i;Body.solve(m,i,Paint.bones);put('man'+m.st);
  if(L.hair&&L.hair!=='none')put(L.hair);if(L.beard&&L.beard!=='none')put(L.beard);if(L.helm&&L.helm!=='none')put(L.helm);if(L.cloak)put('x_cloak');if(L.fur)put('x_fur');if(L.extra)for(const x of L.extra)put(x);const bend=n=>Paint.put(n+q,i,m.seed,code,0,m.t,m.hue,m.flex||0,0);if(m.sh&&!m.dropS)m.sh==='w_bow'?bend(m.sh):put(m.sh);if(m.w&&!m.dropW)m.w==='w_xbow'?bend(m.w):put(m.w);/*marks patch: dropped gear lies on the ground*/if(m.slung)put(m.slung);if(m.pack)put(m.pack);if(m.sh==='w_bow'&&!m.dropS)bowString(m,q);if(m.w==='w_xbow'&&!m.dropW)crossString(m,q)}
const cord=(a,b,q)=>{const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]];Paint.put('arrow_cord'+q,a[0],a[1],a[2],Math.hypot(...d),d[0],d[1],d[2],0)};
/* the string runs from tip to tip through wherever the fingers are */
function bowString(m,q){const f=m.flex||0,z=.80*(1-.13*f),y=-.095-.26*f,n=Body.world(m,13,0,m.nock??-.14,0);cord(Body.world(m,13,0,y,z),n,q);cord(Body.world(m,13,0,y,-z),n,q);shaft(m,q,'arrow',.36)}
function crossString(m,q){const f=m.flex||0,x=.40*(1-.08*f),y=.39-.12*f,n=Body.world(m,14,0,m.nock??.385,.030);cord(Body.world(m,14,x,y,.012),n,q);cord(Body.world(m,14,-x,y,.012),n,q);shaft(m,q,'arrow_bolt',.17);if(m.boltOn){const p=Body.world(m,14,0,.30,.045),d=Body.turnD(m,14,[0,1,0]);Paint.put('arrow_bolt'+q,p[0],p[1],p[2],0,d[0],d[1],d[2],0)}}
/* an arrow or bolt held in the right hand or resting on the string */
function shaft(m,q,n,l){const s=m.shaft;if(!s)return;let p,d;if(s.on){p=Body.world(m,13,.012,m.nock,0);d=Body.turnD(m,13,[0,1,0])}else{const o=180;p=Body.world(m,6,0,0,.31);d=s.d}const k=1/(Math.hypot(...d)||1);d=d.map(v=>v*k);Paint.put(n+q,p[0]+d[0]*l,p[1]+d[1]*l,p[2]+d[2]*l,0,d[0],d[1],d[2],0)}
return{load,man}})();
