// Team zero follows the player's orders. Formation coordinates use Band's
// forward and lateral axes, so the same orders work on rotated battlefields.
(()=>{
 const F=Fight,labels=['Hold','Advance','Shield Wall','Wedge Charge','Flank','Focus Archers'];
 let order='',captain,controlled=false,nextHorn=0,side,bar,help,guard='',pending;
 const living=m=>!m.dead&&!m.flee&&!m.maim&&!m.see;
 function rally(m,n){
   m.morale=F.clamp(m.morale+n,player(m)?.05:0,1);/* the man you control runs only when you say so */
   if(m.routed&&m.morale>.42){m.routed=false;m.fight=true;m.run=0;m.fled0=null;F.note(m.name+' rallies.')}
 }
 function pulse(m,n){
   // One man of six is a sixth of the company, one of fifty in a packed line is not: the more friends stand round him, the less each one feels it.
   let k=0;for(const e of F.men)if(e.t===m.t&&living(e)&&F.gap(e,m)<7)k++;
   n*=Math.min(1,8/k);
   for(const e of F.men)if(e.t===m.t&&living(e)&&F.gap(e,m)<7)rally(e,n);
 }
 function setup(S,men){
   side=S;
   const own=men.filter(m=>!m.t&&living(m)&&!m.routed);
   const kept=controlled&&own.includes(captain)&&captain;/* the next wave doesn't take him out of your hands */
   captain=kept||own.find(m=>m.mine)||own.filter(m=>!m.shoots).sort((a,b)=>b.st-a.st||b.skill-a.skill)[0];
   if(captain)captain.officer=true;
   if(bar)bar.children[7].disabled=!captain;
   controlled=!!kept;guard='';pending=null;order='';nextHorn=0;
   refresh();
 }
 function issue(name){
   if(!side)return;
   if(name==='Rally Horn'){
     if(F.T<nextHorn)return;
     nextHorn=F.T+18;
     for(const m of F.men)if(!m.t&&living(m))rally(m,.55);
     self.Arms?.ev('horn',{});F.note('The rally horn sounds.');
   }else if(name==='Possess Captain'){
     if(!captain||!living(captain)||captain.routed)return;
     controlled=!controlled;guard='';pending=null;keys.clear();
     if(captain.clip?.held)captain.clip=null;
     follow(controlled);
     if(controlled&&captain.shoots&&!captain.side)Ranged.knife(captain);
   }else{
     order=order===name?'':name;side.ph=2;/* the same order again lifts it */
     if(!order){for(const m of F.men)m.post=m.holdPost=null;return refresh()}
     if(side.files){for(const m of F.men)m.holdPost=null;return refresh()}
     const line=F.men.filter(m=>!m.t&&living(m)&&!m.shoots).sort((a,b)=>a.bd.lat-b.bd.lat);
     const x=line.reduce((v,m)=>v+m.x,0)/(line.length||1),y=line.reduce((v,m)=>v+m.y,0)/(line.length||1);
     line.forEach((m,i)=>{
       const l=i-(line.length-1)/2;
       m.post={start:F.T,x:m.x,y:m.y,cx:x,cy:y,l};m.bd.go=0;m.bd.tg=null;
     });
   }
   refresh();
 }
 // The castle has fixed files and a replacement line, unlike a free company.
 function file(m,x,y){
   if(!order||m.t||m.duel||F.busy(m)||m.routed)return;
   const lateral=m.f-3.5;
   if(order==='Hold'){
     m.holdPost??=[m.x,m.y];[m.tx,m.ty]=m.holdPost;
   }else{
     m.holdPost=null;
     if(order==='Shield Wall'){m.tx=x-lateral*.27;m.ty=y-m.r*.1}
     if(order==='Advance')m.ty=y-.55;
     if(order==='Wedge Charge'){m.ty=y-1.55+Math.abs(lateral)*.46;m.run=3.7}
     if(order==='Flank'&&(m.c===0||m.c===4)){m.tx=x+(m.c===0?-1:1)*1.5;m.ty=y-1.65}
   }
 }
 function position(m){
   if(m.t||m.duel||!m.post||!order||m.routed||F.busy(m))return;
   const {x,y,cx,cy,l}=m.post,{ux,uy,px,py}=side;
   if(order==='Hold'){m.tx=x;m.ty=y;m.run=2;return}
   if(order==='Shield Wall'){
     m.tx=cx+px*l*.94;m.ty=cy+py*l*.94;m.run=2.4;
     m.hh=Math.atan2(uy,ux);return;
   }
   const e=m.bd.tg;
   if(!e||F.gap(m,e)<3)return;
   if(order==='Wedge Charge'){
     const depth=Math.min(14,(F.T-m.post.start)*4)-Math.abs(l)*.8;
     if(depth<13-Math.abs(l)*.8){
       m.tx=cx+ux*depth+px*l;m.ty=cy+uy*depth+py*l;m.run=4;
     }
   }else if(order==='Flank'&&!m.post.turned){
     const sign=l<0?-1:1;
     m.tx=e.x+px*sign*4+ux;m.ty=e.y+py*sign*4+uy;m.run=3.6;
     if(Math.hypot(m.tx-m.x,m.ty-m.y)<1||F.T-m.post.start>5)m.post.turned=true;
   }else if(order==='Advance')m.run=3.2;
 }
 /* ---- the captain in the player's hands ---- */
 // What each key means for the weapon he holds: the first blow in the list that this kind of weapon can do.
 const BLOWS={over:['over','cleave','shigh'],right:['right','sweep','thrust'],back:['back','c_twoback','c_spearcut','slide'],low:['low','hook','slow'],kick:['kick']};
 const blowOf=(m,n)=>BLOWS[n].find(x=>{const q=F.A[x];return q&&(!q.k||q.k.includes(F.kindOf(m)))})||'kick';
 // A held guard, one per line. A shield man covers with the board, the rest with the weapon.
 const HELD={
   over:[{hl:[-.08,.36,1.56],sn:[0,.80,.60],hr:[.40,-.02,1.10],hip:[0,-.02,.86],lean:.06,hp:-.06},{hr:[.32,.36,1.62],wd:[-.93,.26,.22],hl:[-.24,.36,1.30],hip:[0,-.02,.87],lean:.04}],
   right:[{hl:[-.28,.36,1.26],sn:[-.42,.90,.08],hr:[.42,-.04,1.10],hip:[0,-.02,.85],lean:.10,twist:.18},{hr:[-.10,.38,1.02],wd:[-.20,.16,.97],hl:[-.30,.28,1.16],hip:[0,-.02,.87],lean:.08,twist:.30}],
   back:[{hl:[.12,.42,1.26],sn:[.36,.93,.06],hr:[.46,-.08,1.06],hip:[0,-.02,.85],lean:.10,twist:-.30},{hr:[.38,.34,1.00],wd:[.05,.16,.98],hl:[-.24,.36,1.20],hip:[0,-.02,.87],lean:.08,twist:-.22}],
   low:[{hl:[-.12,.36,.78],sn:[0,.95,-.18],hr:[.40,-.02,1.06],hip:[0,-.03,.76],lean:.28,hp:-.12},{hr:[.16,.42,1.04],wd:[-.15,.40,-.90],hl:[-.26,.34,1.06],hip:[0,-.03,.78],lean:.20,hp:-.08}]};
 function follow(on){/* the camera goes with him, close enough to see his hands */
   const g=self.Camp?.Battle?._t?.gl;if(g&&on){g.cam.mode='fight';g.cam.zu=0}
   const t=self.__t;if(!t||!t.cam||!t.S)return;
   if(on){t.S.me=captain;t.cam.follow=true;t.cam.z=Math.max(t.cam.z,72)}else if(t.S.me===captain)t.S.me=null;
 }
 // He may start the next blow as soon as the last one has bitten and begun to come back, not only when he stands in guard again.
 const ready=m=>{const c=m.clip;return !c||c.soft||!c.weak&&!c.dead&&!c.locked&&c.Ti<1e8&&c.t>c.Ti+.16};
 // The enemy he means: near, and where he is heading.
 function target(m,dx,dy){
   let best=null,bs=1e9;
   for(const e of F.men){
     if(e.t===m.t||!living(e)||e.routed)continue;
     const x=e.x-m.x,y=e.y-m.y,d=Math.hypot(x,y);if(d>4.5)continue;
     const s=d-(dx||dy?1.3*(x*dx+y*dy)/(d||1):0)-(m.duel&&(m.duel.a===e||m.duel.b===e)?.6:0);
     if(s<bs){bs=s;best=e}
   }
   return best;
 }
 // Nobody there: the blow still comes, and cuts air.
 function swing(m,n){
   const q=F.A[n],v=F.W[m.w]?.spd||1,a=.26/v,b=a+.14/v;
   F.play(m,n,[[a,F.tame(q.wind,1.09),1],[b,{...q.hit,...(q.kick?{}:{hr:q.end.hr,wd:q.cd}),ed:q.ed},2],[b+.13,{...q.end,ed:q.ed},1],[b+.52/v,{},0]],
     {Ti:b,swing:!q.kick&&!q.tip,kick:q.kick,heavy:q.heavy,face:m.h,lunge:.3,lt:.2});
   m.stam=Math.max(.15,m.stam-.07);
 }
 let last=-9;
 function drive(m){
   const V=F.view,yaw=V?V.yaw:0,sx=+keys.has('d')-keys.has('a'),sy=+keys.has('w')-keys.has('s');
   // Up is up on the screen, whichever way the camera looks.
   const C=Math.cos(yaw),S=Math.sin(yaw),l=Math.hypot(sx,sy)||1;
   let dx=(V?sx*C+sy*S:sx)/l,dy=(V?-sx*S+sy*C:-sy)/l;
   m.run=guard?2:3.5;m.tx=m.x+dx*2;m.ty=m.y+dy*2;
   const e=target(m,dx,dy);
   if(!m.duel){
     if(e)m.hh=Math.atan2(e.y-m.y,e.x-m.x);else if(sx||sy)m.hh=Math.atan2(dy,dx);
     m.fight=true;
     if(e&&!e.duel&&!F.busy(e)&&!e.shoots&&F.gap(m,e)<2.8)F.pair(m,e);/* whoever he walks up to fights back */
   }
   const c=m.clip;
   if(pending){
     if(pending.until<=F.T)pending=null;
     else if(ready(m)){
       const n=blowOf(m,pending.name),d=e?F.gap(m,e):9,quick=F.T-last<.35?1:0;
       if(e&&d<F.reachOf(m)+.65){
         F.attack(m,e,{name:n,quick,feint:pending.feint?blowOf(m,pending.feint):null});pending=null;last=F.T+(m.clip?.Ti||0);return;
       }
       if(!e||pending.until-F.T<.2){swing(m,n);pending=null;return}
       m.tx=e.x;m.ty=e.y;/* a step short: close in while the key is still warm */
     }
     return;
   }
   if(guard&&HELD[guard]){
     /* a blow still being drawn can be given up for the guard; one that has started down can't */
     const early=c&&!c.weak&&!c.dead&&!c.locked&&c.Ti<1e8&&c.t<c.Ti-.28;
     if((ready(m)||early)&&!(c&&c.held===guard)){
       const p=HELD[guard][F.shieldy(m)?0:1];
       F.play(m,'guard',[[.12,p,1],[60,p,0]],{soft:1,guarding:1,held:guard,rate:26});
     }
   }else if(c&&c.held)m.clip=null;
 }
 // The dead leave holes. A shield wall closes on its middle.
 function closeRanks(men){
   let n=0;for(const m of men)if(!m.t&&m.post&&living(m)&&!m.routed&&!m.shoots)n++;
   const line=[];for(const m of men)if(!m.t&&m.post&&living(m)&&!m.routed&&!m.shoots)line.push(m);
   line.sort((a,b)=>a.post.l-b.post.l).forEach((m,i)=>m.post.l=i-(n-1)/2);
 }
 function breaks(m){
   m.routed=true;m.fight=false;m.fled0=[m.x,m.y];m.broke=(m.broke||0)+1;m.post=null;
   if(m.duel)F.unpair(m.duel);
   if(side.files){/* the man behind steps into his place: he comes back, if he does, at the tail of the file */
     const L=side.files[m.t+'|'+m.c+'|'+m.f],i=L?L.indexOf(m):-1;
     if(i>=0){L.splice(i,1);L.push(m)}
   }
   F.note(m.name+' breaks and runs.');
 }
 function run(m,dt,stands){
   if(m.duel)F.unpair(m.duel);
   const v=m.t?1:-1,far=m.fled0?Math.hypot(m.x-m.fled0[0],m.y-m.fled0[1]):0;
   m.run=3.6;m.ty=m.y+side.uy*v*5;m.tx=m.x+side.ux*v*5;
   if(F.field?.way&&!side.ux){const x=F.field.way(m,Math.sign(side.uy*v));if(x!==m.x){m.tx=x;if(Math.abs(x-m.x)>.5)m.ty=m.y+side.uy*v*.4}}
   m.hh=Math.atan2(m.ty-m.y,m.tx-m.x);
   if(side.files){if(Math.abs(m.y-side.line)>13)rally(m,.55);return true}
   // Once out of reach he gets his breath and may turn back, one time, if there is still a fight to come back to.
   if(stands&&m.broke<2&&far>6&&!F.crowd?.nearest(m.x,m.y,7,e=>e.t!==m.t&&!e.routed))rally(m,.11*dt);
   return far<30;
 }
 let clock=0;
 const stand=[0,0];
 function tick(dt,men){
   if(!side)return;
   if(bar&&captain)bar.children[7].disabled=!living(captain)||!!captain.routed;
   if(controlled&&(!living(captain)||captain.routed)){controlled=false;follow(false);refresh()}
   if(order==='Shield Wall'&&!side.files&&(clock-=dt)<0){clock=.5;closeRanks(men)}
   stand[0]=stand[1]=0;for(const m of men)if(!m.routed&&living(m))stand[m.t]++;
   for(let i=men.length;i--;){
     const m=men[i];
     if(!living(m)||(!m.bd&&m.c===undefined))continue;
     if(player(m)){drive(m);continue}
     if(m.morale<.28&&!m.routed&&m.morale>0){m.run=1.3;m.stam=Math.max(.1,m.stam-.05*dt)}
     if(m.morale<=0&&!m.routed)breaks(m);
     if(m.routed&&!run(m,dt,stand[m.t])){m.gone=1;men.splice(i,1)}/* off the field, alive */
   }
   if(bar){const horn=bar.children[6];horn.disabled=nextHorn>F.T}
 }
 const keys=new Set(),moves={ArrowLeft:'back',ArrowRight:'right',ArrowUp:'over',ArrowDown:'low',k:'kick'};
 const player=m=>controlled&&m===captain;
 function press(n,shift,feint){
   if(!n)return;
   if(shift){if(HELD[n])guard=n}
   else pending={name:n,feint:feint&&n!=='kick'?(n==='over'?'right':'over'):null,until:F.T+.6};
 }
 function refresh(){
   if(!bar)return;
   for(const b of bar.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.textContent===order||b.textContent==='Possess Captain'&&controlled));
   help.hidden=!controlled;
   if(controlled)help.textContent=captain.name+' · WASD move · Arrows strike · Shift + arrow guard · F + arrow feint · K kick';
 }
 function mount(parent){
   bar=document.createElement('div');bar.className='orders';
   bar.style.cssText='display:flex;order:5;gap:4px;max-width:100%;box-sizing:border-box;overflow:auto;flex:1 0 100%;padding:3px;background:#112e35eb;border-radius:6px';
   for(const name of [...labels,'Rally Horn','Possess Captain']){
     const b=document.createElement('button');b.textContent=name;b.style.cssText='flex:1 0 auto;min-height:34px;font-size:14px;padding:0 10px';
     b.onclick=()=>issue(name);bar.append(b);
   }
   help=document.createElement('small');help.style.cssText='order:6;background:#112e35;color:white;padding:5px';
   parent.append(bar,help);refresh();
 }
 F.orders={leaveField(){
   for(let i=F.men.length-1;i>=0;i--)if(F.men[i].routed)F.men.splice(i,1);
 },setup,issue,position,file,player,press,release(){guard=''},keys,pulse,rally,tick,mount,get order(){return order},get guard(){return guard},
   reset(){side=null;order='';controlled=false;captain=null;guard='';pending=null;nextHorn=0;last=-9;clock=0;keys.clear();if(bar){bar.style.display=['band','skirmish','alone','battle'].includes(F.mode)?'flex':'none';refresh()}}};
 if(typeof document==='undefined')return;
 const parent=document.querySelector('#bar');if(parent)mount(parent);
 window.addEventListener('keydown',e=>{
   if(!controlled||!bar?.offsetWidth||e.ctrlKey||e.metaKey||e.altKey)return;
   const k=e.key.length===1?e.key.toLowerCase():e.key;
   if(!moves[k]&&!'wasdf'.includes(k))return;
   keys.add(k);e.preventDefault();e.stopPropagation();/* or the page would pan the camera with the same keys */
   if(moves[k]&&!e.repeat||pending===null)press(moves[k],e.shiftKey,keys.has('f'));
 },true);
 window.addEventListener('keyup',e=>{keys.delete(e.key.length===1?e.key.toLowerCase():e.key);if(e.key==='Shift'||moves[e.key]===guard)guard=''});
 window.addEventListener('blur',()=>{keys.clear();guard=''});
})();
