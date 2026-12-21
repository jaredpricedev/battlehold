// Team zero follows the player's orders. Formation coordinates use Band's
// forward and lateral axes, so the same orders work on rotated battlefields.
(()=>{
 const F=Fight,labels=['Hold','Advance','Shield Wall','Wedge Charge','Flank','Focus Archers'];
 let order='',captain,controlled=false,nextHorn=0,side,bar,help,guard='',pending;
 const living=m=>!m.dead&&!m.flee&&!m.maim&&!m.see;
 function rally(m,n){
   m.morale=F.clamp(m.morale+n,0,1);
   if(m.routed&&m.morale>.42){m.routed=false;m.fight=true;m.run=0;F.note(m.name+' rallies.')}
 }
 function pulse(m,n){
   for(const e of F.men)if(e.t===m.t&&living(e)&&F.gap(e,m)<7)rally(e,n);
 }
 function setup(S,men){
   side=S;
   const own=men.filter(m=>!m.t&&living(m)&&!m.routed);
   captain=own.find(m=>m.mine)||own.filter(m=>!m.shoots).sort((a,b)=>b.st-a.st||b.skill-a.skill)[0];
   if(captain)captain.officer=true;
   if(bar)bar.children[7].disabled=!captain;
   controlled=false;guard='';pending=null;order='';nextHorn=0;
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
     controlled=!controlled;guard='';pending=null;
     if(controlled&&captain.shoots&&!captain.side)Ranged.knife(captain);
   }else{
     order=name;side.ph=2;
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
 function tick(dt,men){
   if(!side)return;
   if(bar&&captain)bar.children[7].disabled=!living(captain)||!!captain.routed;
   if(controlled&&(!living(captain)||captain.routed)){controlled=false;refresh()}
   for(const m of men){
     if(!living(m)||(!m.bd&&m.c===undefined))continue;
     if(side.files&&m.routed&&Math.abs(m.y-side.line)>13)rally(m,.55);
     if(m.morale<.28&&!m.routed&&m.morale>0){m.run=1.3;m.stam=Math.max(.1,m.stam-.05*dt)}
     if(m.morale<=0&&!m.routed){
       m.routed=true;m.fight=false;
       if(m.duel)F.unpair(m.duel);
       F.note(m.name+' breaks and runs.');
     }
     if(m.routed){
       const v=m.t?1:-1;
       m.tx=m.x+side.ux*v*5;m.ty=m.y+side.uy*v*5;m.run=3.6;m.hh=Math.atan2(side.uy*v,side.ux*v);
     }else if(player(m)){
       m.tx=m.x+(+keys.has('d')-keys.has('a'))*2;
       m.ty=m.y+(+keys.has('s')-keys.has('w'))*2;m.run=3.5;
       const e=m.duel?(m.duel.a===m?m.duel.b:m.duel.a):F.crowd?.nearest(m.x,m.y,2.5,b=>b.t&&living(b)&&!b.routed);
       if(e&&pending&&pending.until>F.T&&!F.busy(m)&&F.gap(m,e)<F.reachOf(m)+.65){
         F.attack(m,e,pending);pending=null;
       }
     }
   }
   if(bar){const horn=bar.children[6];horn.disabled=nextHorn>F.T}
 }
 const keys=new Set(),moves={ArrowLeft:'back',ArrowRight:'right',ArrowUp:'over',ArrowDown:'low',k:'kick'};
 const player=m=>controlled&&m===captain;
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
 },setup,issue,position,file,player,pulse,rally,tick,mount,get order(){return order},get guard(){return guard},
   reset(){side=null;order='';controlled=false;keys.clear();if(bar){bar.style.display=['band','skirmish','alone','battle'].includes(F.mode)?'flex':'none';refresh()}}};
 if(typeof document==='undefined')return;
 const parent=document.querySelector('#bar');if(parent)mount(parent);
 window.addEventListener('keydown',e=>{
   if(!controlled||!bar?.offsetWidth||e.ctrlKey||e.metaKey||e.altKey)return;
   const k=e.key.length===1?e.key.toLowerCase():e.key;
   keys.add(k);if(!moves[k])return;
   e.preventDefault();e.stopPropagation();
   if(e.shiftKey)guard=moves[k];
   else pending={name:moves[k],feint:keys.has('f')?(k==='ArrowUp'?'right':'over'):null,until:F.T+.5};
 },true);
 window.addEventListener('keyup',e=>{keys.delete(e.key.toLowerCase());if(e.key==='Shift'||moves[e.key]===guard)guard=''});
 window.addEventListener('blur',()=>{keys.clear();guard=''});
})();
