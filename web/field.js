// Low wooden hurdles. A gap between pairs leaves space for two shields.
(()=>{
 const F=Fight;
 let rails=[];
 function install(x,y){
   rails=[-7,-4.7,-2.4,2.4,4.7,7].map(dx=>({x:x+dx,y,hp:6,box:[x+dx,y,1.14,.35]}));
   F.obstacles.push(...rails.map(r=>r.box));
 }
 function damage(r,m,I){
   if(r.hp<=0)return;
   r.hp-=I;
   const C=[m.x,r.y,.78];
   F.chips(C,m.h,r.hp<=0?24:5);
   self.Arms?.ev(r.hp<=0?'shatter':'contact',{a:m,d:m,I,how:'shield'});
   if(r.hp<=0){
     F.obstacles=F.obstacles.filter(b=>b!==r.box);
     F.note('A gap opens in the stakes.');
   }
 }
 function intercept(a,d,q){
   for(const r of rails){
     if(r.hp<=0||(a.y-r.y)*(d.y-r.y)>=0)continue;
     const x=a.x+(d.x-a.x)*(r.y-a.y)/(d.y-a.y);
     if(Math.abs(x-r.x)>1.14)continue;
     damage(r,a,Arms.shd(a,q,F.Defense.impactOf(a,q)));return true;
   }
   return false;
 }
 function tick(m){
   if(!rails.length||m.dead||m.see)return;
   m.braced=false;
   for(const r of rails){
     if(r.hp<=0||Math.abs(m.x-r.x)>1.14)continue;
     const dy=m.y-r.y;
     if(Math.abs(dy)<1.4)m.braced=true;
     const lim=dy<0?.82:.6;/* the points lean out .53 on the far side: a man stands clear of them, not in them */
     if(Math.abs(dy)>lim)continue;
     const dx=m.x-r.x,side=1.14-Math.abs(dx);
    if(side<lim-Math.abs(dy)){m.x+=dx<0?-side:side;continue}/* he came round the end: slide him back along it, never across */
    m.y=r.y+(dy<0?-lim:lim);
     if(Math.abs(m.vy)>2.5&&!(m.staked>F.T)){
       m.staked=F.T+2;
       F.hurt(m,'legs',.38,dy<0?-Math.PI/2:Math.PI/2,null,null,null);
     }
     if(!m.dead&&!m.duel&&!F.busy(m)&&!m.routed&&!m.shoots&&!(m.chop>F.T)){
       m.chop=F.T+1.15;
       const c=F.play(m,'breach',[[.27,{hr:[.3,.1,1.75],wd:[0,-.4,1],twist:.5},1],
         [.46,{hr:[.28,.51,.96],wd:[0,.9,-.4],lean:.34},2],[.84,{},0]],{Ti:.46,face:dy<0?Math.PI/2:-Math.PI/2});
       c.on=()=>damage(r,m,Arms.shd(m,{},F.W[m.w]?.dmg||1));
     }
   }
 }
 // Where to run so as to cross the line at y: straight on if nothing is in the way, else the nearest end of a rail.
 function way(m,dir){
   let ahead=false,best=m.x,d=1e9;
   for(const r of rails)if(r.hp>0&&(r.y-m.y)*dir>0&&(r.y-m.y)*dir<4&&Math.abs(m.x-r.x)<1.3)ahead=true;
   if(!ahead)return m.x;
   for(const r of rails)if(r.hp>0)for(const x of [r.x-1.45,r.x+1.45]){
     if(rails.some(o=>o.hp>0&&Math.abs(o.x-x)<1.3)||Math.abs(x-m.x)>=d)continue;
     d=Math.abs(x-m.x);best=x;
   }
   return best;
 }
 F.field={install,way,intercept,tick,reset(){rails=[]},draw(){
   for(const r of rails)if(r.hp>0)Paint.put('stake',r.x,r.y,Math.PI,Math.min(1,.68+r.hp*.08),0,.4,0,0);
 }};
})();
