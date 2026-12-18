/* camp_world.js: the campaign map (README6 lane 1).
   Camp.World.generate(seed) builds a region of 80 x 55 km: fields, forests, hills, marsh, a river with fords and bridges, streams,
   roads, 2-3 towns, 7-9 villages, 1-2 castles with lords and 2-3 bandit camps, all named. Camp.S.world keeps only plain JSON
   (places, roads, lords, crossings, features, parties); the terrain grid, road shapes and the painting are rebuilt from the seed.
   The map is painted in tiles at the zoom you look at (flat tones, ink lines, violet shadows, paper, as in the fight) and cached.
   Movement: A* over a terrain cost grid (roads fast, forest and marsh slow, the river blocked except at fords and bridges).
   The clock (Camp.tick) runs only while the party moves or waits, never while Camp.paused.
   Events out: 'place' {place} on arrival, 'leave' {place} on riding off, 'encounter' {party} on contact (travel stops), 'waited' {hours}.
   API: Camp.World.generate(seed), show(), moveTo(x,y), goTo(placeId), chase(partyId), wait(hours), stop(), resume(), center(x,y),
        speed() (km/h of your company), sight() (km), findPath(ax,ay,bx,by) -> [[x,y],...], pathHours(path), terrainAt(x,y), speedAt(x,y),
        eta(placeId) (hours), at() (the place you are at), visible(party), advance(party,hours) (move any party along party.path by terrain). */
(()=>{
'use strict';
const G=globalThis,Camp=G.Camp;if(!Camp){console.error('camp_world.js: load camp_state.js first');return}
const clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,sm=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)},hyp=Math.hypot,PI=Math.PI;
const W=Camp.World={GEN:1,HOURS_PER_SEC:.8,WAIT_HOURS_PER_SEC:8,fast:1,CONTACT:.9,SAFE:2,BASE_KMH:5};

/* ================= random numbers and noise (own stream, so the world is the same for a seed whatever else uses Camp.rng) ================= */
const mulberry=a=>()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const h2=(x,y,s)=>{let h=Math.imul(x|0,374761393)+Math.imul(y|0,668265263)+Math.imul(s|0,1274126177)|0;h=Math.imul(h^h>>>13,1103515245);h^=h>>>16;return(h>>>0)/4294967296};
const vn=(x,y,s)=>{const ix=Math.floor(x),iy=Math.floor(y);let fx=x-ix,fy=y-iy;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);const a=h2(ix,iy,s),b=h2(ix+1,iy,s),c=h2(ix,iy+1,s),d=h2(ix+1,iy+1,s);return a+(b-a)*fx+(c-a)*fy+(a-b-c+d)*fx*fy};
const fbm=(x,y,s,o)=>{let v=0,a=.5,t=0;for(let i=0;i<o;i++){v+=a*vn(x,y,s+i*31);t+=a;x=x*2.03+17.3;y=y*2.03+9.1;a*=.5}return v/t};
const vn1=(x,s)=>{const i=Math.floor(x);let f=x-i;f=f*f*(3-2*f);const a=h2(i,7,s),b=h2(i+1,7,s);return a+(b-a)*f};

/* ================= small geometry ================= */
function catmull(P,step){const o=[];for(let i=0;i<P.length-1;i++){const p0=P[Math.max(0,i-1)],p1=P[i],p2=P[i+1],p3=P[Math.min(P.length-1,i+2)],n=Math.max(2,Math.ceil(hyp(p2[0]-p1[0],p2[1]-p1[1])/step));
  for(let j=0;j<n;j++){const t=j/n,t2=t*t,t3=t2*t,f=k=>.5*(2*p1[k]+(-p0[k]+p2[k])*t+(2*p0[k]-5*p1[k]+4*p2[k]-p3[k])*t2+(-p0[k]+3*p1[k]-3*p2[k]+p3[k])*t3);o.push([f(0),f(1)])}}o.push([P[P.length-1][0],P[P.length-1][1]]);return o}
function resample(P,step){const o=[[P[0][0],P[0][1]]];let acc=0;for(let i=1;i<P.length;i++){let ax=P[i-1][0],ay=P[i-1][1];const bx=P[i][0],by=P[i][1];let d=hyp(bx-ax,by-ay);
  while(acc+d>=step&&d>0){const t=(step-acc)/d;ax+=(bx-ax)*t;ay+=(by-ay)*t;o.push([ax,ay]);d=hyp(bx-ax,by-ay);acc=0}acc+=d}
  const l=P[P.length-1],q=o[o.length-1];if(hyp(l[0]-q[0],l[1]-q[1])>step*.3)o.push([l[0],l[1]]);return o}
function meander(P,amp,wl,s){const n=P.length,o=[];let arc=0;for(let i=0;i<n;i++){if(i)arc+=hyp(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);const a=P[Math.max(0,i-3)],b=P[Math.min(n-1,i+3)],tx=b[0]-a[0],ty=b[1]-a[1],l=hyp(tx,ty)||1;
  const off=((vn1(arc/wl,s)-.5)*1.4+(vn1(arc/wl*2.3,s+5)-.5)*.6)*amp*sm(0,2,arc);o.push([P[i][0]-ty/l*off,P[i][1]+tx/l*off])}return o}
function chaikin(P,it){for(let k=0;k<it;k++){const o=[P[0]];for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1];o.push([a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25],[a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75])}o.push(P[P.length-1]);P=o}return P}
function simplify(P,eps){if(P.length<3)return P;const keep=new Uint8Array(P.length);keep[0]=keep[P.length-1]=1;const st=[[0,P.length-1]];
  while(st.length){const[a,b]=st.pop();let md=0,mi=-1;const ax=P[a][0],ay=P[a][1],dx=P[b][0]-ax,dy=P[b][1]-ay,L=hyp(dx,dy)||1e-9;
    for(let i=a+1;i<b;i++){const d=Math.abs((P[i][0]-ax)*dy-(P[i][1]-ay)*dx)/L;if(d>md){md=d;mi=i}}if(md>eps){keep[mi]=1;st.push([a,mi],[mi,b])}}return P.filter((_,i)=>keep[i])}
const segD=(px,py,ax,ay,bx,by)=>{const dx=bx-ax,dy=by-ay,l2=dx*dx+dy*dy;const t=l2?clamp(((px-ax)*dx+(py-ay)*dy)/l2,0,1):0;return[hyp(px-ax-dx*t,py-ay-dy*t),t]};
const segX=(a,b,c,d)=>{const r0=b[0]-a[0],r1=b[1]-a[1],s0=d[0]-c[0],s1=d[1]-c[1],den=r0*s1-r1*s0;if(Math.abs(den)<1e-12)return null;
  const t=((c[0]-a[0])*s1-(c[1]-a[1])*s0)/den,u=((c[0]-a[0])*r1-(c[1]-a[1])*r0)/den;return t>=0&&t<=1&&u>=0&&u<=1?[a[0]+r0*t,a[1]+r1*t]:null};
const arcLen=P=>{const A=[0];for(let i=1;i<P.length;i++)A.push(A[i-1]+hyp(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));return A};
const bbox=(P,m)=>{let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const p of P){if(p[0]<x0)x0=p[0];if(p[0]>x1)x1=p[0];if(p[1]<y0)y0=p[1];if(p[1]>y1)y1=p[1]}return{x0:x0-m,y0:y0-m,x1:x1+m,y1:y1+m}};

/* ================= terrain ================= */
const T={FIELD:0,FOREST:1,HILL:2,MARSH:3,WATER:4,FORD:5,BRIDGE:6,ROAD:7,STREAM:8,OUT:9,TOWN:10};
const TNAME=['fields','forest','hills','marsh','river','ford','bridge','road','stream','edge of the map','settlement'];
const TSPEED=[.8,.5,.58,.36,0,.42,1,1,.45,0,1];/* times the road speed */
const CELL=.25,WID=80,HEI=55;
const ISC={town:1.3,village:1.45,castle:1.3,camp:1.4};/* how much bigger than life the place icons are drawn */

/* ================= names ================= */
const NM={
pre:['Ash','Brack','Kel','Hol','Wren','Stan','Harrow','Thorn','Elder','Mar','Cold','Black','Red','Oak','Elm','Fen','Moor','Ald','Bram','Dun','Lang','Hawk','Bur','Crow','Wether','Sal','Lyn','Gar','Brom','Coll','Ever','Fal','Grim','Heath','Iver','Kirk','Lark','Mill','Nor','Pen','Rook','Shep','Thack','Ulf','Wil','Yar','Haw','Bex','Ched','Dray','Frith','Gale','Hart','Ing','Kes','Lud','Mere','Nettle','Quen','Rush','Sedge','Tarn','Wold','Wyn','Brand','Stour','Hag','Swale','Ather','Bly','Cor','Dene','Hen','Ket','Lox','Ock','Ran','Sil','Tid','Wex','Ell','Grey','Sorrel','Aber','Cal','Ebb','Gorse','Rye'],
town:['ford','bridge','bury','wick','minster','holm','caster','borough'],
vil:['by','ham','ton','ley','thorpe','stead','cote','worth','well','den','field','hurst','combe','low','stow','dale','mere','thwaite','sett','wood'],
castle:['hold','keep','crag','scar','gate','mote','tor','fast'],
cpre:['Raven','Storm','Grey','High','Iron','Wolf','Eagle','Stone','Hawk','Cold','Black','Harrow','Dun','Kestrel','Wyvern','Sorrow'],
camp:["Crow's Hollow","Gallows Copse","Hangman's Dell","Wolf Pit","Burnt Chapel","Broken Mill","Rat's Hole","Gibbet Wood","Blind Man's Barrow","Cutthroat Ditch","Black Dog Den","Raven Scar","Beggar's Hide","Thieves' Spinney","Cold Hearth","Knave's Hollow"],
river:['Wend','Sallow','Darrow','Merrin','Aske','Brede','Ivel','Tane','Lisk','Cray','Lenn','Orrin'],
adj:['Cold','Grey','Long','High','Bare','Red','Black','Bitter'],
lm:['Aldous','Edric','Osric','Wystan','Godwin','Hamon','Ranulf','Baldric','Aylmer','Odo','Hubert','Gervase','Thurstan','Ivo','Alard','Fulk','Warin','Guy'],
lf:['Matilda','Isolde','Edith','Avice','Rohese','Maud','Alys','Sibyl','Hawise'],
sur:['Merrow','Harcourt','Dunmere','Ashcombe','Thorne','Blackmoor','Vane','Corbet','Mallory','Stroud','Fennick','Ravell','Wexley','Coldridge','Talbot'],
trade:{village:['grain','sheep and wool','timber','eels and reeds','apples and cider','barley and ale','geese','charcoal','stone','flax'],town:['a weekly market','wool and cloth','a smithy row','a horse fair','salt and fish']}};
const LORD_COL=[['#8c2a1c','#efe4c8'],['#2f4a78','#e9a93a'],['#45622f','#efe4c8'],['#5b2f63','#e9c46a']];
function namer(R){const pick=L=>L[Math.floor(R()*L.length)],usedP=new Set(),used=new Set();
  const pre=L=>{for(let i=0;i<80;i++){const p=pick(L||NM.pre);if(!usedP.has(p)){usedP.add(p);return p}}return pick(L||NM.pre)};
  const glue=(a,b)=>{let s=a[a.length-1].toLowerCase()===b[0]?a+b.slice(1):a+b;return s};
  const uniq=f=>{for(let i=0;i<40;i++){const n=f();if(!used.has(n)){used.add(n);return n}}return f()};
  return{
    town:(suf)=>uniq(()=>glue(pre(),pick(suf||NM.town))),village:()=>uniq(()=>{const p=pre();let s=pick(NM.vil);if(p.toLowerCase().endsWith(s))s='by';return glue(p,s)}),
    castle:()=>uniq(()=>glue(pre(NM.cpre),pick(NM.castle))),camp:()=>uniq(()=>pick(NM.camp)),river:()=>uniq(()=>pick(NM.river)),
    forest:()=>uniq(()=>{const p=pre();return pick([`${p}wood`,`${p} Forest`,`the ${p} Chase`,`${p}holt`,`${p}wood`])}),
    hills:()=>uniq(()=>{const p=pre();return pick([`the ${p} Downs`,`the ${p} Fells`,`the ${pick(NM.adj)} Hills`,`${p} Edge`])}),
    marsh:()=>uniq(()=>{const p=pre();return pick([`${p} Fen`,`the ${p} Moss`,`${p} Mire`])}),
    stream:()=>uniq(()=>{const p=pre();return pick([`${p} Brook`,`${p} Beck`])}),
    region:()=>{const p=pre();return pick([`the ${p}mark`,`${p}dale`,`the March of ${p}`])},
    lord:(fem)=>uniq(()=>`${fem?'Lady':'Lord'} ${pick(fem?NM.lf:NM.lm)} ${pick(NM.sur)}`)}}

/* ================= A* on the grid (shared buffers) ================= */
let AS=null;
function astar(g,cost,s,t,hmin){const{gw,gh,N}=g;if(!AS||AS.N!==N)AS={N,gs:new Float64Array(N),from:new Int32Array(N),seen:new Uint32Array(N),closed:new Uint32Array(N),st:0,heap:new Int32Array(N*8+8),hf:new Float64Array(N*8+8)};
  const A=AS,st=++A.st,heap=A.heap,hf=A.hf,gs=A.gs,tx=t%gw,ty=(t/gw)|0;let n=0;
  const H=i=>{const dx=Math.abs(i%gw-tx),dy=Math.abs(((i/gw)|0)-ty);return(Math.max(dx,dy)+.41421*Math.min(dx,dy))*CELL*hmin};
  const push=(i,f)=>{let k=n++;while(k>0){const p=(k-1)>>1;if(hf[p]<=f)break;heap[k]=heap[p];hf[k]=hf[p];k=p}heap[k]=i;hf[k]=f};
  const pop=()=>{const top=heap[0],li=heap[--n],lf=hf[n];let k=0;for(;;){let c=2*k+1;if(c>=n)break;if(c+1<n&&hf[c+1]<hf[c])c++;if(hf[c]>=lf)break;heap[k]=heap[c];hf[k]=hf[c];k=c}heap[k]=li;hf[k]=lf;return top};
  A.seen[s]=st;gs[s]=0;A.from[s]=-1;push(s,H(s));
  const D=[1,0,1,-1,0,1,0,1,1,0,-1,1,1,1,1.41421,1,-1,1.41421,-1,1,1.41421,-1,-1,1.41421];
  while(n){const c=pop();if(A.closed[c]===st)continue;A.closed[c]=st;if(c===t)break;const cx=c%gw,cy=(c/gw)|0,cc=cost[c];
    for(let k=0;k<24;k+=3){const nx=cx+D[k],ny=cy+D[k+1];if(nx<0||ny<0||nx>=gw||ny>=gh)continue;const j=nx+ny*gw,cj=cost[j];if(!(cj<1e9))continue;
      if(D[k+2]>1&&(!(cost[nx+cy*gw]<1e9)||!(cost[cx+ny*gw]<1e9)))continue;
      const ng=gs[c]+D[k+2]*CELL*(cc+cj)*.5;if(A.seen[j]!==st||ng<gs[j]){A.seen[j]=st;gs[j]=ng;A.from[j]=c;if(n<heap.length)push(j,ng+H(j))}}}
  if(A.closed[t]!==st)return null;const o=[];for(let c=t;c!==-1;c=A.from[c])o.push(c);return o.reverse()}

/* ================= building the region ================= */
function build(seed){
  seed=(seed>>>0)||1;const R=mulberry(seed^0x5bd1e995),rr=(a,b)=>a+(b-a)*R(),ri=(a,b)=>a+Math.floor(R()*(b-a+1)),pick=L=>L[Math.floor(R()*L.length)];
  const w=WID,h=HEI,gw=Math.round(w/CELL),gh=Math.round(h/CELL),N=gw*gh,ns=(seed%7919)*7+3,nm=namer(R);
  const g={seed,w,h,gw,gh,N,ns};
  const ins=(t,s)=>1.1+(vn1(t*.42,s)-.5)*1.9+(vn1(t*1.9,s+1)-.5)*.55;
  const margin=g.margin=(x,y)=>Math.min(y-ins(x,ns+1),h-ins(x,ns+2)-y,x-ins(y,ns+3),w-ins(y,ns+4)-x);
  const ci=g.ci=(x,y)=>clamp(Math.floor(x/CELL),0,gw-1)+clamp(Math.floor(y/CELL),0,gh-1)*gw;
  const cxy=i=>[(i%gw+.5)*CELL,(Math.floor(i/gw)+.5)*CELL];
  /* the torn edge of the painted land, as a polygon (for clipping rivers and roads) */
  const land=[];for(let x=-1;x<=w+1;x+=.3)land.push([x,ins(x,ns+1)]);for(let y=-1;y<=h+1;y+=.3)land.push([w-ins(y,ns+4),y]);
  for(let x=w+1;x>=-1;x-=.3)land.push([x,h-ins(x,ns+2)]);for(let y=h+1;y>=-1;y-=.3)land.push([ins(y,ns+3),y]);g.land=land;

  /* ---- the river: from the north edge to the south (or east) edge, with meanders ---- */
  let river=null;
  for(let t=0;t<60&&!river;t++){const east=R()<.3,st=[rr(.3,.56)*w,-2.5],en=east?[w+2.5,rr(.58,.82)*h]:[rr(.4,.7)*w,h+2.5];
    const dx=en[0]-st[0],dy=en[1]-st[1],L=hyp(dx,dy),nx=-dy/L,ny=dx/L,C=[st];for(let i=1;i<5;i++){const f=i/5,o=rr(-6,6);C.push([st[0]+dx*f+nx*o,st[1]+dy*f+ny*o])}C.push(en);
    const P=resample(meander(resample(catmull(C,.25),.2),2.3,5.5,ns+40+t),.15);let bad=false;
    for(let i=0;i<P.length&&!bad;i++){const[x,y]=P[i];if(y>4&&y<h-4&&(x<8||x>w-8)&&!(east&&i>P.length*.8))bad=true}
    for(let i=0;i<P.length&&!bad;i+=2)for(let j=i+30;j<P.length;j+=2)if(hyp(P[i][0]-P[j][0],P[i][1]-P[j][1])<2.2){bad=true;break}
    if(!bad)river=P}
  if(!river)river=resample([[w*.45,-2.5],[w*.5,h/2],[w*.55,h+2.5]],.15);
  const rA=arcLen(river),rL=rA[rA.length-1];for(let i=0;i<river.length;i++)river[i][2]=.24+.22*rA[i]/rL;

  /* ---- distance fields (exact within a window) ---- */
  /* exact distance to a set of polylines within maxD km, then (if far) a chamfer pass for the rest */
  const field=(lines,maxD,far)=>{const D=new Float32Array(N).fill(99),Wd=new Float32Array(N);
    for(const P of lines){for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1],ax=a[0],ay=a[1],dx=b[0]-ax,dy=b[1]-ay,l2=dx*dx+dy*dy||1e-12,x0=Math.max(0,Math.floor((Math.min(ax,b[0])-maxD)/CELL)),x1=Math.min(gw-1,Math.floor((Math.max(ax,b[0])+maxD)/CELL)),
        y0=Math.max(0,Math.floor((Math.min(ay,b[1])-maxD)/CELL)),y1=Math.min(gh-1,Math.floor((Math.max(ay,b[1])+maxD)/CELL));
        for(let cy=y0;cy<=y1;cy++){const py=(cy+.5)*CELL-ay;for(let cx=x0;cx<=x1;cx++){const px=(cx+.5)*CELL-ax;let t=(px*dx+py*dy)/l2;t=t<0?0:t>1?1:t;const ex=px-dx*t,ey=py-dy*t,d2=ex*ex+ey*ey,j=cx+cy*gw;
          if(d2<D[j]*D[j]){D[j]=Math.sqrt(d2);Wd[j]=a[2]+(b[2]-a[2])*t}}}}}
    if(far){const c1=CELL,c2=CELL*1.4142;for(let y=1;y<gh;y++)for(let x=1;x<gw-1;x++){const j=x+y*gw;let v=D[j];v=Math.min(v,D[j-1]+c1,D[j-gw]+c1,D[j-gw-1]+c2,D[j-gw+1]+c2);D[j]=v}
      for(let y=gh-2;y>=0;y--)for(let x=gw-2;x>=1;x--){const j=x+y*gw;let v=D[j];v=Math.min(v,D[j+1]+c1,D[j+gw]+c1,D[j+gw+1]+c2,D[j+gw-1]+c2);D[j]=v}}
    return{D,Wd}};
  const RF=field([river],3.5,1),rD=RF.D,rW=RF.Wd;
  /* which side of the river a point is on (1 or -1) */
  const bank=g.bank=(x,y)=>{let bd=1e9,bi=0;for(let i=0;i<river.length-1;i+=2){const d=hyp(river[i][0]-x,river[i][1]-y);if(d<bd){bd=d;bi=i}}
    const a=river[Math.max(0,bi-2)],b=river[Math.min(river.length-1,bi+2)];return((b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]))>0?1:-1};

  /* ---- streams: one or two, from the edge of the map into the river ---- */
  const streams=[];{const nS=R()<.6?2:1,s0=R()<.5?-1:1;
    for(let k=0;k<nS;k++){const side=k?-s0:s0;for(let t=0;t<40;t++){const ji=Math.floor(rr(.25,.75)*river.length),J=river[ji];
      const S0=[side<0?-2.5:w+2.5,clamp(J[1]+rr(-14,14),7,h-7)],dx=J[0]-S0[0],dy=J[1]-S0[1],L=hyp(dx,dy);if(L<10||L>48)continue;
      const nx=-dy/L,ny=dx/L,C=[S0];for(let i=1;i<3;i++){const f=i/3,o=rr(-4,4);C.push([S0[0]+dx*f+nx*o,S0[1]+dy*f+ny*o])}C.push([J[0],J[1]]);
      const P=resample(meander(resample(catmull(C,.25),.2),1,2.6,ns+60+k*13+t),.12),A=arcLen(P),SL=A[A.length-1];let ok=true;
      for(let i=0;i<P.length&&ok;i+=2){if(A[i]>SL-1.4)break;const j=ci(P[i][0],P[i][1]);if(rD[j]<1.3)ok=false;for(const o of streams)for(const q of o)if(hyp(q[0]-P[i][0],q[1]-P[i][1])<2){ok=false;break}}
      if(!ok)continue;for(let i=0;i<P.length;i++)P[i][2]=.07+.06*A[i]/SL;streams.push(P);break}}}
  const SF=field(streams,3),sD=SF.D;

  /* ---- height, wetness, woods ---- */
  const elev=new Float32Array(N),moist=new Float32Array(N),mv=new Float32Array(N),inland=new Uint8Array(N),mg=new Float32Array(N);
  for(let j=0;j<N;j++){const[x,y]=cxy(j),m=margin(x,y);mg[j]=m;inland[j]=m>.6?1:0;
    let e=fbm(x/15,y/15,ns+100,4)*.72+fbm(x/5,y/5,ns+110,3)*.28;e=e*.7+.3*sm(0,15,rD[j])-.1*(1-sm(0,2.5,sD[j]));elev[j]=e;
    moist[j]=fbm(x/8.5,y/8.5,ns+200,4)*.78+fbm(x/2.4,y/2.4,ns+210,2)*.22;
    mv[j]=(1-sm(.8,5.5,rD[j]))*.55+(1-sm(.2,2.2,sD[j]))*.3+(fbm(x/3.5,y/3.5,ns+300,3)-.5)*1.1-(e-.4)*.8}
  const q=(A,f)=>{const L=[];for(let j=0;j<N;j+=3)if(inland[j])L.push(A[j]);L.sort((a,b)=>a-b);return L[Math.floor(L.length*f)]};
  const hT=q(elev,.84),fT=q(moist,.67),mT=q(mv,.955);
  let hillW=new Float32Array(N),forestW=new Float32Array(N),marshW=new Float32Array(N);
  for(let j=0;j<N;j++){hillW[j]=sm(hT-.025,hT+.035,elev[j]);marshW[j]=rD[j]>rW[j]/2+.15?sm(mT-.04,mT+.03,mv[j]):0;forestW[j]=sm(fT-.03,fT+.04,moist[j])*(1-marshW[j])}
  const at=(A,x,y)=>A[ci(x,y)];

  /* ---- places ---- */
  const compass={x:6.4,y:h-6.6,r:2.3};g.compass=compass;
  const okBase=(x,y,m)=>margin(x,y)>m&&hyp(x-compass.x,y-compass.y)>compass.r+3.5;
  const towns=[],castles=[],vils=[],camps=[],all=()=>towns.concat(castles,vils,camps);
  const minD=(L,x,y)=>{let m=1e9;for(const p of L)m=Math.min(m,hyp(p.x-x,p.y-y));return m};
  const bankCount=(L,b)=>L.filter(p=>p.bank===b).length;
  /* a town beside the river, with the bridge */
  for(let t=0;t<300&&!towns.length;t++){const i=Math.floor(rr(.3,.7)*river.length),p=river[i],a=river[Math.max(0,i-3)],b=river[Math.min(river.length-1,i+3)];
    let tx=b[0]-a[0],ty=b[1]-a[1];const l=hyp(tx,ty)||1;tx/=l;ty/=l;const side=R()<.5?1:-1,off=1.65+p[2]/2,x=p[0]-ty*side*off,y=p[1]+tx*side*off;
    if(!okBase(x,y,9)&&t<250)continue;const j=ci(x,y);if((rD[j]<off-.3||at(marshW,x,y)>.3||at(hillW,x,y)>.5)&&t<250)continue;towns.push({x,y,ri:i,bank:bank(x,y)})}
  const nT=R()<.55?3:2;
  while(towns.length<nT){let best=null,bs=-1e9;for(let t=0;t<500;t++){const x=rr(7,w-7),y=rr(7,h-7);if(!okBase(x,y,7))continue;const j=ci(x,y);
      if(!inland[j]||rD[j]<2.4||hillW[j]>.4||marshW[j]>.2||sD[j]<.7)continue;const md=minD(towns,x,y);if(md<22)continue;const b=bank(x,y);
      const sc=Math.min(md,34)+rr(0,6)+(bankCount(towns,b)<bankCount(towns,-b)?7:0);if(sc>bs){bs=sc;best={x,y,bank:b}}}if(!best)break;towns.push(best)}
  const nC=towns.length>=3?2:(R()<.55?2:1);
  for(let k=0;k<nC;k++){let best=null,bs=-1e9;for(let t=0;t<700;t++){const x=rr(5,w-5),y=rr(5,h-5);if(!okBase(x,y,5))continue;const j=ci(x,y);
      if(!inland[j]||rD[j]<2.6||marshW[j]>.1||sD[j]<.8)continue;const dn=minD(towns,x,y);if(dn<7||dn>(t<500?20:30))continue;if(minD(castles,x,y)<18)continue;
      const b=bank(x,y),sc=hillW[j]*4+elev[j]*3-Math.abs(dn-11)*.08+rr(0,.6)+(castles.length&&castles[0].bank!==b?1.5:0);if(sc>bs){bs=sc;best={x,y,bank:b}}}if(best)castles.push(best)}
  const nV=ri(7,9);
  for(let k=0;k<nV;k++){let best=null,bs=-1e9;for(let t=0;t<900;t++){const relax=t>500?1:0,x=rr(4,w-4),y=rr(4,h-4);if(!okBase(x,y,4.5))continue;const j=ci(x,y);
      if(!inland[j]||rD[j]<1.2||sD[j]<.5||marshW[j]>.3||hillW[j]>.55)continue;
      const dT=minD(towns,x,y),dC=minD(castles,x,y),dV=minD(vils,x,y);if(dT<5.5-relax||dC<3.5||dV<6.5-relax*1.5)continue;
      const b=bank(x,y),sc=Math.min(Math.min(dT,dC,dV),14)+(rD[j]<5?2:0)+rr(0,2.5)+(bankCount(vils,b)<bankCount(vils,-b)?3:0);if(sc>bs){bs=sc;best={x,y,bank:b}};if(t>60&&best&&!relax)break}
    if(best)vils.push(best)}
  const nB=ri(2,3);
  for(let k=0;k<nB;k++){let best=null,bs=-1e9;for(let t=0;t<700;t++){const x=rr(3.5,w-3.5),y=rr(3.5,h-3.5);if(!okBase(x,y,3.5))continue;const j=ci(x,y);
      if(!inland[j]||rD[j]<1.3||sD[j]<.4)continue;const dT=minD(towns,x,y);if(dT<11||minD(castles,x,y)<9||minD(vils,x,y)<4.5||minD(camps,x,y)<14)continue;
      const sc=forestW[j]*3+hillW[j]*1.6+marshW[j]*1.2+Math.min(dT,22)/8+rr(0,1);if(sc>bs){bs=sc;best={x,y,bank:bank(x,y)}}}if(best)camps.push(best)}

  /* names, lords, ids */
  const places=[];towns.forEach((p,i)=>{p.id='t'+(i+1);p.kind='town';p.name=nm.town(i===0?['bridge','ford']:null)});
  castles.forEach((p,i)=>{p.id='c'+(i+1);p.kind='castle';p.name=nm.castle()});vils.forEach((p,i)=>{p.id='v'+(i+1);p.kind='village';p.name=nm.village()});
  camps.forEach((p,i)=>{p.id='b'+(i+1);p.kind='camp';p.name=nm.camp()});
  const lords=castles.map((c,i)=>{const fem=i>0&&R()<.35,nmL=nm.lord(fem),col=LORD_COL[(i+(seed%3))%LORD_COL.length];c.lord='l'+(i+1);
    return{id:'l'+(i+1),name:nmL,title:`${fem?'Lady':'Lord'} of ${c.name}`,seat:c.id,color:col[0],color2:col[1]}});
  for(const p of towns.concat(vils)){let b=null,bd=1e9;for(const c of castles){const d=hyp(c.x-p.x,c.y-p.y);if(d<bd){bd=d;b=c}}if(b)p.lord=b.lord}
  for(const p of vils){const j=ci(p.x,p.y);let tr;if(forestW[j]>.15||minD([],0,0)<0)tr='timber';else if(rD[j]<4)tr=pick(['eels and reeds','barley and ale','grain','geese']);else if(hillW[j]>.2)tr=pick(['sheep and wool','stone']);else tr=pick(NM.trade.village);p.trade=tr}
  for(const p of towns)p.trade=pick(NM.trade.town);
  for(const p of all())places.push(p);

  /* clear woods and marsh around settlements; worn ground near them */
  const settleW=new Float32Array(N);const RAD={town:[2.6,4],village:[1.5,2.8],castle:[1.1,2],camp:[.35,.8]};
  for(const p of places){const[r0,r1]=RAD[p.kind];const x0=Math.max(0,Math.floor((p.x-r1)/CELL)),x1=Math.min(gw-1,Math.floor((p.x+r1)/CELL)),y0=Math.max(0,Math.floor((p.y-r1)/CELL)),y1=Math.min(gh-1,Math.floor((p.y+r1)/CELL));
    for(let cy=y0;cy<=y1;cy++)for(let cx=x0;cx<=x1;cx++){const j=cx+cy*gw,d=hyp((cx+.5)*CELL-p.x,(cy+.5)*CELL-p.y),v=1-sm(r0,r1,d);if(v>settleW[j])settleW[j]=v;
      forestW[j]*=1-v;marshW[j]*=1-v*.95;if(p.kind!=='castle')hillW[j]*=1-v*.7}}
  const blur=(A,r,pass)=>{let a=A,b=new Float32Array(N);for(let p=0;p<pass;p++){for(let y=0;y<gh;y++){let s=0;const o=y*gw;for(let x=-r;x<=r;x++)s+=a[o+clamp(x,0,gw-1)];for(let x=0;x<gw;x++){b[o+x]=s/(2*r+1);s+=a[o+clamp(x+r+1,0,gw-1)]-a[o+clamp(x-r,0,gw-1)]}}
      for(let x=0;x<gw;x++){let s=0;for(let y=-r;y<=r;y++)s+=b[clamp(y,0,gh-1)*gw+x];for(let y=0;y<gh;y++){a[y*gw+x]=s/(2*r+1);s+=b[clamp(y+r+1,0,gh-1)*gw+x]-b[clamp(y-r,0,gh-1)*gw+x]}}}return a};
  blur(forestW,2,2);blur(hillW,2,2);blur(marshW,1,2);blur(settleW,1,1);

  /* ---- the grid of terrain kinds ---- */
  const terr=new Uint8Array(N);
  for(let j=0;j<N;j++){if(!inland[j]||mg[j]<1.4)terr[j]=T.OUT;else if(rD[j]<rW[j]/2+.14)terr[j]=T.WATER;else if(sD[j]<.12)terr[j]=T.STREAM;
    else if(marshW[j]>.5)terr[j]=T.MARSH;else if(forestW[j]>.5)terr[j]=T.FOREST;else if(hillW[j]>.5)terr[j]=T.HILL;else terr[j]=T.FIELD}
  const FOOT={town:1.15*ISC.town,village:.6*ISC.village,castle:.75*ISC.castle,camp:.35*ISC.camp};
  for(const p of places){const r=FOOT[p.kind];for(let cy=Math.floor((p.y-r)/CELL);cy<=Math.floor((p.y+r)/CELL);cy++)for(let cx=Math.floor((p.x-r)/CELL);cx<=Math.floor((p.x+r)/CELL);cx++){
    if(cx<0||cy<0||cx>=gw||cy>=gh)continue;const j=cx+cy*gw;if(terr[j]!==T.WATER&&terr[j]!==T.OUT&&hyp((cx+.5)*CELL-p.x,(cy+.5)*CELL-p.y)<r)terr[j]=p.kind==='camp'?T.FIELD:T.TOWN}}

  /* ---- crossings: the bridge by the river town, then fords spaced along the river ---- */
  const cross=[];const T1=towns[0];if(T1&&T1.ri!=null)cross.push({ri:T1.ri,x:river[T1.ri][0],y:river[T1.ri][1],town:T1.id});
  const nX=ri(3,4);
  for(let k=0;k<nX;k++){let best=-1,bs=-1e9;for(let i=8;i<river.length-8;i+=3){const[x,y]=river[i];if(margin(x,y)<5)continue;if(cross.some(c=>Math.abs(rA[c.ri]-rA[i])<9))continue;
      const a=river[i-3],b=river[i+3],l=hyp(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/l,ny=(b[0]-a[0])/l;let bad=false;
      for(const s of[-1.2,1.2]){const j=ci(x+nx*s,y+ny*s);if(marshW[j]>.4||terr[j]===T.OUT)bad=true}if(bad)continue;
      let sc=rr(0,.6);for(const p of places)if(p.kind!=='camp'){const d=hyp(p.x-x,p.y-y);if(d<9)sc+=(9-d)/9}if(sc>bs){bs=sc;best=i}}
    if(best>=0)cross.push({ri:best,x:river[best][0],y:river[best][1]})}
  const crossId=new Int8Array(N).fill(-1);
  cross.forEach((c,k)=>{const r=.55;for(let cy=Math.floor((c.y-r)/CELL);cy<=Math.floor((c.y+r)/CELL);cy++)for(let cx=Math.floor((c.x-r)/CELL);cx<=Math.floor((c.x+r)/CELL);cx++){
    if(cx<0||cy<0||cx>=gw||cy>=gh)continue;const j=cx+cy*gw;if(terr[j]===T.WATER&&hyp((cx+.5)*CELL-c.x,(cy+.5)*CELL-c.y)<r){terr[j]=T.FORD;crossId[j]=k}}});

  /* ---- roads: a spanning tree plus town-to-town roads, each routed by A* (roads join where they can) ---- */
  const nodes=places.filter(p=>p.kind!=='camp'),E=[];
  for(let i=0;i<nodes.length;i++)for(let j=i+1;j<nodes.length;j++){const a=nodes[i],b=nodes[j],d=hyp(a.x-b.x,a.y-b.y);E.push([d+(a.bank!==b.bank?7:0),a,b,d])}
  E.sort((a,b)=>a[0]-b[0]);const par={};const find=x=>par[x]===x||par[x]==null?(par[x]=x):(par[x]=find(par[x]));const pairs=new Map(),key=(a,b)=>a.id<b.id?a.id+'|'+b.id:b.id+'|'+a.id;
  const addE=(a,b)=>{const k=key(a,b);if(!pairs.has(k))pairs.set(k,[a,b])};
  for(const[,a,b]of E){if(find(a.id)!==find(b.id)){par[find(a.id)]=find(b.id);addE(a,b)}}
  for(let i=0;i<towns.length;i++)for(let j=i+1;j<towns.length;j++)if(hyp(towns[i].x-towns[j].x,towns[i].y-towns[j].y)<46)addE(towns[i],towns[j]);
  for(const c of castles){let b=null,bd=1e9;for(const t of towns){const d=hyp(t.x-c.x,t.y-c.y);if(d<bd){bd=d;b=t}}if(b)addE(c,b)}
  const deg=p=>[...pairs.values()].filter(([a,b])=>a===p||b===p).length;
  for(const v of vils)if(deg(v)===1&&R()<.5){let b=null,bd=1e9;for(const o of nodes){if(o===v||pairs.has(key(v,o)))continue;const d=hyp(o.x-v.x,o.y-v.y);if(d<bd){bd=d;b=o}}if(b&&bd<14&&b.bank===v.bank)addE(v,b)}
  const RC={[T.FIELD]:1,[T.TOWN]:1,[T.HILL]:2.4,[T.FOREST]:2,[T.MARSH]:4.5,[T.STREAM]:2.4,[T.FORD]:1.6,[T.WATER]:Infinity,[T.OUT]:Infinity};
  const rc=new Float32Array(N);for(let j=0;j<N;j++)rc[j]=RC[terr[j]]??1;
  const imp=([a,b])=>(a.kind==='town'&&b.kind==='town'?0:a.kind!=='village'&&b.kind!=='village'?1:2)*1000+hyp(a.x-b.x,a.y-b.y);
  const order=[...pairs.values()].sort((p,q)=>imp(p)-imp(q)),roads=[],wr=[];
  const mark=(pts,fn)=>{for(let i=0;i<pts.length-1;i++){const a=pts[i],b=pts[i+1],n=Math.max(1,Math.ceil(hyp(b[0]-a[0],b[1]-a[1])/.08));for(let k=0;k<=n;k++)fn(ci(a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n))}};
  for(const[a,b]of order){const cells=astar(g,rc,ci(a.x,a.y),ci(b.x,b.y),.45);if(!cells)continue;
    let pts=cells.map(cxy);pts[0]=[a.x,a.y];pts[pts.length-1]=[b.x,b.y];pts=chaikin(simplify(pts,.1),3);
    roads.push({a:a.id,b:b.id,pts,main:a.kind!=='village'&&b.kind!=='village'});wr.push([a.id,b.id]);
    mark(pts,j=>{if(rc[j]<1e9)rc[j]=Math.min(rc[j],.45)})}
  /* mark road cells; decide bridges and fords; little bridges over streams */
  const byId={};for(const p of places)byId[p.id]=p;
  for(const r of roads)mark(r.pts,j=>{const t=terr[j];if(t===T.FIELD||t===T.FOREST||t===T.HILL||t===T.MARSH||t===T.STREAM)terr[j]=T.ROAD});
  cross.forEach((c,k)=>{const used=roads.filter(r=>r.pts.some(p=>hyp(p[0]-c.x,p[1]-c.y)<.8));c.road=used.length>0;
    c.kind=k===0||used.some(r=>byId[r.a].kind!=='village'||byId[r.b].kind!=='village')?'bridge':'ford';
    const i=c.ri,a=river[Math.max(0,i-2)],b=river[Math.min(river.length-1,i+2)];c.ra=Math.atan2(b[1]-a[1],b[0]-a[0]);c.a=c.ra+PI/2;c.bx=c.x;c.by=c.y;c.wid=river[i][2];
    outer:for(const r of used)for(let s=0;s<r.pts.length-1;s++){const p=r.pts[s],q=r.pts[s+1];if(hyp(p[0]-c.x,p[1]-c.y)>1.5)continue;for(let m=Math.max(0,i-12);m<Math.min(river.length-1,i+12);m++){const X=segX(p,q,river[m],river[m+1]);if(X){c.bx=X[0];c.by=X[1];c.a=Math.atan2(q[1]-p[1],q[0]-p[0]);c.wid=river[m][2];break outer}}}});
  for(let j=0;j<N;j++)if(crossId[j]>=0&&cross[crossId[j]].kind==='bridge')terr[j]=T.BRIDGE;
  const sbr=[];for(const r of roads)for(const S of streams)for(let i=0;i<r.pts.length-1;i++)for(let m=0;m<S.length-1;m++){const X=segX(r.pts[i],r.pts[i+1],S[m],S[m+1]);if(X&&margin(X[0],X[1])>1.5)sbr.push({x:X[0],y:X[1],a:Math.atan2(r.pts[i+1][1]-r.pts[i][1],r.pts[i+1][0]-r.pts[i][0]),wid:S[m][2]})}
  const speed=new Float32Array(N),tc=new Float32Array(N);for(let j=0;j<N;j++){speed[j]=TSPEED[terr[j]];tc[j]=speed[j]>0?1/speed[j]:Infinity}
  const RDF=field(roads.map(r=>r.pts.map(p=>[p[0],p[1],0])),1.2),roadD=RDF.D;
  /* door points: where a party stands when it is at a place */
  const GATE={town:1.7,village:1.15,castle:1.55,camp:.85};
  for(const p of places){let gx=p.x,gy=p.y;for(const a of[.5,.3,.8,PI-.5,PI-.3,PI-.8,1.1,PI-1.1,0,PI,-.3,PI+.3]){const x=p.x+Math.cos(a)*GATE[p.kind],y=p.y+Math.sin(a)*GATE[p.kind]*.55;if(tc[ci(x,y)]<1e9&&terr[ci(x,y)]!==T.FORD){gx=x;gy=y;break}}p.gx=+gx.toFixed(3);p.gy=+gy.toFixed(3)}

  /* ---- things painted on the land ---- */
  const bil=(A,x,y)=>{const fx=clamp(x/CELL-.5,0,gw-1.001),fy=clamp(y/CELL-.5,0,gh-1.001),ix=fx|0,iy=fy|0,tx=fx-ix,ty=fy-iy,j=ix+iy*gw;return A[j]*(1-tx)*(1-ty)+A[j+1]*tx*(1-ty)+A[j+gw]*(1-tx)*ty+A[j+gw+1]*tx*ty};
  const nearPlace=(x,y,f)=>places.some(p=>hyp(p.x-x,p.y-y)<FOOT[p.kind]*f+.2);
  const trees=[],hills=[],reeds=[],pools=[],fields=[];
  for(let y=.5;y<h;y+=.34)for(let x=.5+(Math.round(y/.34)%2)*.17;x<w;x+=.34){const px=x+rr(-.13,.13),py=y+rr(-.13,.13),j=ci(px,py),t=terr[j];
    if(t===T.OUT||t===T.WATER||t===T.FORD||t===T.BRIDGE||t===T.STREAM||t===T.TOWN||mg[j]<1.6)continue;if(roadD[j]<.3||rD[j]<rW[j]/2+.3||sD[j]<.25)continue;
    const fw=bil(forestW,px,py),v=fw+(vn(px*1.4,py*1.4,ns+21)-.5)*.45,hw=bil(hillW,px,py);
    if(v>.5&&R()<.62+.35*fw){if(nearPlace(px,py,1.15))continue;trees.push({x:px,y:py,r:rr(.15,.25)*(hw>.5?.9:1),v:ri(0,3),c:hw>.5&&R()<.7?1:0})}
    else if((t===T.FIELD||t===T.HILL)&&R()<.016&&!nearPlace(px,py,1.6))trees.push({x:px,y:py,r:rr(.12,.16),v:ri(0,3),c:0,lone:1})}
  for(let y=.8,row=0;y<h;y+=1.2,row++)for(let x=.8+(row%2)*.7;x<w;x+=1.45){const px=x+rr(-.6,.6),py=y+rr(-.45,.45),j=ci(px,py);
    if(terr[j]===T.OUT||terr[j]===T.WATER||mg[j]<2.2)continue;const hw=bil(hillW,px,py);if(hw<.5+R()*.3||R()<.18)continue;const wd=rr(1.1,2.4)*(.75+.35*hw),ht=wd*rr(.26,.44);
    if(roadD[j]<wd*.42||rD[j]<1.1||sD[j]<.5||places.some(p=>hyp(p.x-px,p.y-py)<(p.kind==='castle'?1.7:FOOT[p.kind]+wd*.6)))continue;hills.push({x:px,y:py,w:wd,h:ht,v:R()})}
  for(let y=.4;y<h;y+=1.1)for(let x=.4;x<w;x+=1.1){const px=x+rr(-.4,.4),py=y+rr(-.4,.4),j=ci(px,py);if(terr[j]!==T.MARSH||R()>.5||roadD[j]<.6)continue;
    const r=rr(.16,.4),pts=[];for(let k=0;k<9;k++){const a=k/9*PI*2;pts.push([Math.cos(a)*r*(.75+.5*R())*1.3,Math.sin(a)*r*(.75+.5*R())*.8])}pools.push({x:px,y:py,r,pts})}
  for(let y=.2;y<h;y+=.3)for(let x=.2;x<w;x+=.3){const px=x+rr(-.12,.12),py=y+rr(-.12,.12),j=ci(px,py);if(marshW[j]<.42||terr[j]===T.WATER||terr[j]===T.OUT||terr[j]===T.ROAD||R()>.36)continue;if(pools.some(p=>hyp(p.x-px,p.y-py)<p.r*1.1))continue;reeds.push({x:px,y:py,s:rr(.8,1.25)})}
  const FC=[['#cdac6c','#aa8b52'],['#a98a5c','#87694a'],['#aca869','#8e8c51'],['#d3b46f','#b69657'],['#b99d63','#9a7c4c']];
  for(const p of places){if(p.kind==='camp')continue;const n=p.kind==='town'?ri(12,17):p.kind==='village'?ri(8,12):ri(2,4),R0=FOOT[p.kind]+.35,base=rr(0,PI);
    for(let k=0,t=0;k<n&&t<n*12;t++){const a=rr(0,PI*2),d=rr(R0,R0+(p.kind==='town'?2.7:2.2)),x=p.x+Math.cos(a)*d,y=p.y+Math.sin(a)*d*.85,j=ci(x,y),fw=rr(.5,1.1),fh=rr(.35,.75);
      if(terr[j]!==T.FIELD&&terr[j]!==T.ROAD)continue;if(forestW[j]>.3||hillW[j]>.55||marshW[j]>.2||rD[j]<rW[j]/2+.7||sD[j]<.5||mg[j]<2)continue;
      if(fields.some(f=>hyp(f.x-x,f.y-y)<(f.w+fw)*.42)||places.some(q=>hyp(q.x-x,q.y-y)<FOOT[q.kind]+.25))continue;
      const c=pick(FC),jt=[];for(let i=0;i<8;i++)jt.push(rr(-.05,.05));fields.push({x,y,w:fw,h:fh,a:base+rr(-.22,.22)+(R()<.3?PI/2:0),c1:c[0],c2:c[1],sp:rr(.04,.06),jt});k++}}

  /* ---- named features: woods, hills, marsh (largest patches) ---- */
  const features=[];{const seen=new Uint8Array(N),comps={[T.FOREST]:[],[T.HILL]:[],[T.MARSH]:[]};
    for(let j=0;j<N;j++){const t=terr[j];if(seen[j]||!(t in comps))continue;const st=[j],cells=[];seen[j]=1;
      while(st.length){const c=st.pop();cells.push(c);const cx=c%gw,cy=(c/gw)|0;for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=cx+dx,ny=cy+dy;if(nx<0||ny<0||nx>=gw||ny>=gh)continue;const k=nx+ny*gw;if(!seen[k]&&(terr[k]===t||terr[k]===T.ROAD&&t!==T.MARSH)){seen[k]=1;st.push(k)}}}
      comps[t].push(cells)}
    const lab=(L,kind,minA,max,fn)=>{L.sort((a,b)=>b.length-a.length);for(const c of L.slice(0,max)){if(c.length*CELL*CELL<minA)break;let sx=0,sy=0;for(const k of c){const p=cxy(k);sx+=p[0];sy+=p[1]}sx/=c.length;sy/=c.length;
      let b=c[0],bd=1e9;for(const k of c){const p=cxy(k);const d=hyp(p[0]-sx,p[1]-sy);if(d<bd&&terr[k]!==T.ROAD){bd=d;b=k}}const p=cxy(b);if(places.some(q=>hyp(q.x-p[0],q.y-p[1])<3.2))continue;features.push({kind,name:fn(),x:+p[0].toFixed(2),y:+p[1].toFixed(2),area:Math.round(c.length*CELL*CELL)})}};
    lab(comps[T.FOREST],'forest',18,3,nm.forest);lab(comps[T.HILL],'hills',14,2,nm.hills);lab(comps[T.MARSH],'marsh',6,2,nm.marsh)}
  const riverName=nm.river(),streamNames=streams.map(()=>nm.stream()),region=nm.region();
  /* where to write the river's name: a long open stretch near the middle */
  let rl=-1,rls=-1e9;for(let i=40;i<river.length-80;i+=5){const[x,y]=river[i];if(margin(x,y)<6)continue;const m=river[i+35];const sc=-places.reduce((s,p)=>s+Math.max(0,6-hyp(p.x-m[0],p.y-m[1])),0)-Math.abs(rA[i]-rL*.45)*.05;if(sc>rls){rls=sc;rl=i}}

  /* ---- river outline with a slight wobble, and its light ripples ---- */
  const side=(P,f)=>{const L=[],Rr=[];for(let i=0;i<P.length;i++){const a=P[Math.max(0,i-2)],b=P[Math.min(P.length-1,i+2)],tx=b[0]-a[0],ty=b[1]-a[1],l=hyp(tx,ty)||1,hw=P[i][2]/2*(1+(vn1(i*.13,ns+700)-.5)*f);
    L.push([P[i][0]-ty/l*hw,P[i][1]+tx/l*hw]);Rr.push([P[i][0]+ty/l*hw,P[i][1]-tx/l*hw])}return L.concat(Rr.reverse())};
  const rivPoly=side(river,.35),rip=[];for(let i=2;i<river.length-2;i+=2){const p=river[i],a=river[i-2],b=river[i+2],an=Math.atan2(b[1]-a[1],b[0]-a[0]);for(let k=0;k<2;k++){const o=rr(-.35,.35)*p[2];rip.push({x:p[0]-Math.sin(an)*o,y:p[1]+Math.cos(an)*o,a:an,r:rr(.04,.11)*(1+p[2]),l:R()<.7})}}

  /* place layouts (houses, towers, tents) so every place looks the same each time */
  const lay={};for(const p of places){const L=lay[p.id]={items:[],v:R()};const RR=mulberry((seed*31+p.id.charCodeAt(0)*977+(+p.id.slice(1))*131)>>>0),r2=(a,b)=>a+(b-a)*RR();
    if(p.kind==='town'){const rx=1.05,ry=.62;for(let t=0;t<220&&L.items.length<16;t++){const x=r2(-.85,.85)*rx,y=r2(-.85,.8)*ry;if((x/(rx*.8))**2+(y/(ry*.72))**2>1)continue;if(Math.abs(x)<.2&&y>ry*.35)continue;if(Math.hypot(x-.05,(y+ry*.28)*1.6)<.3)continue;
        if(L.items.some(o=>Math.abs(o.x-x)<.2&&Math.abs(o.y-y)<.13))continue;L.items.push({x,y,w:r2(.15,.24),g:RR()<.5,roof:Math.floor(RR()*4),wall:Math.floor(RR()*3)})}
      L.church={x:r2(-.25,.25),y:-ry*.28}}
    else if(p.kind==='village'){for(let t=0;t<120&&L.items.length<5;t++){const x=r2(-.42,.42),y=r2(-.25,.22);if(L.items.some(o=>Math.abs(o.x-x)<.24&&Math.abs(o.y-y)<.15))continue;L.items.push({x,y,w:r2(.18,.25),g:RR()<.6,roof:Math.floor(RR()*3)})}
      L.tree={x:r2(-.5,.5),y:r2(-.32,-.15)};L.hay={x:r2(-.4,.4),y:r2(.18,.3)}}
    else if(p.kind==='camp'){for(let k=0;k<3;k++)L.items.push({x:[-.24,.02,.25][k]+r2(-.04,.04),y:[-.05,-.16,-.02][k]+r2(-.03,.03),w:r2(.2,.27),c:Math.floor(RR()*3)})}}

  /* ---- spatial index of everything painted ---- */
  const BK=4,nbx=Math.ceil((w+16)/BK),nby=Math.ceil((h+16)/BK);
  const mkIdx=()=>({b:Array.from({length:nbx*nby},()=>[])}),put=(I,o)=>{for(let by=Math.max(0,Math.floor((o.y0+8)/BK));by<=Math.min(nby-1,Math.floor((o.y1+8)/BK));by++)for(let bx=Math.max(0,Math.floor((o.x0+8)/BK));bx<=Math.min(nbx-1,Math.floor((o.x1+8)/BK));bx++)I.b[bx+by*nbx].push(o)};
  const flat=mkIdx(),stand=mkIdx();let oid=0;
  for(const f of fields){const r=Math.max(f.w,f.h)*.75;f.t='field';f.x0=f.x-r;f.x1=f.x+r;f.y0=f.y-r;f.y1=f.y+r;f.id=oid++;put(flat,f)}
  for(const p of pools){p.t='pool';p.x0=p.x-p.r*1.8;p.x1=p.x+p.r*1.8;p.y0=p.y-p.r*1.3;p.y1=p.y+p.r*1.3;p.id=oid++;put(flat,p)}
  for(const r of reeds){r.t='reed';r.x0=r.x-.12;r.x1=r.x+.12;r.y0=r.y-.2;r.y1=r.y+.03;r.id=oid++;put(flat,r)}
  for(const r of rip){r.t='rip';r.x0=r.x-r.r*2;r.x1=r.x+r.r*2;r.y0=r.y-r.r*2;r.y1=r.y+r.r*2;r.id=oid++;put(flat,r)}
  for(const t of trees){t.t='tree';t.x0=t.x-t.r*1.2;t.x1=t.x+t.r*1.9;t.y0=t.y-t.r*2.3;t.y1=t.y+t.r*.7;t.id=oid++;put(stand,t)}
  for(const o of hills){o.t='hill';o.x0=o.x-o.w*.6;o.x1=o.x+o.w*.85;o.y0=o.y-o.h*1.1;o.y1=o.y+o.w*.2;o.id=oid++;put(stand,o)}
  const PR={town:[1.6,1.4,1.7,.5],village:[.85,.7,1,.4],castle:[1.25,1.35,1.3,.45],camp:[.7,.75,.8,.35]};for(const k in PR)PR[k]=PR[k].map(v=>v*ISC[k]);
  for(const p of places){const[a,b,c,d]=PR[p.kind],o={t:'place',p,x:p.x,y:p.y,x0:p.x-a,x1:p.x+c,y0:p.y-b,y1:p.y+d+.3,id:oid++};put(stand,o)}

  Object.assign(g,{river,rivPoly,rip,riverName,streams,streamNames,region,cross,sbr,roads,terr,speed,tc,forestW,hillW,marshW,settleW,places,lay,trees,hills,reeds,pools,fields,features,
    flat,stand,BK,nbx,nby,rl,bil});
  const world={seed,gen:W.GEN,w,h,name:region,river:riverName,places,roads:wr,lords,parties:[],
    crossings:cross.map(c=>({x:+c.bx.toFixed(3),y:+c.by.toFixed(3),kind:c.kind})),features:features.concat([{kind:'river',name:'the '+riverName,x:+river[Math.max(0,rl)][0].toFixed(2),y:+river[Math.max(0,rl)][1].toFixed(2)}]),
    start:towns[0]?towns[0].id:places[0].id};
  for(const p of places){delete p.ri;delete p.bank}
  g.places=places;return{g,world}}

/* ================= the live world ================= */
let geo=null,geoVer=0;
const S=()=>Camp.S;
function useGeo(g){geo=g;geoVer++;if(V){V.tiles.clear();V.dirty=true;V.need=true}}
function ensureGeo(){const s=S();if(!s||!s.world)return null;if(geo&&geo.seed===((s.world.seed>>>0)||1)&&s.world.gen===W.GEN)return geo;
  if(s.world.gen!==W.GEN){W.generate(s.world.seed||s.seed||1,true);return geo}
  const{g}=build(s.world.seed);g.places=s.world.places;useGeo(g);return geo}

W.generate=(seed,keepParty)=>{const s=S();const{g,world}=build(seed);
  if(s){s.world=world;const st=world.places.find(p=>p.id===world.start);if(!keepParty||!s.party){s.party={x:st.gx,y:st.gy,path:[],moving:false,at:st.id,goal:null}}
    else Object.assign(s.party,{x:st.gx,y:st.gy,path:[],moving:false,at:st.id,goal:null})}
  g.places=world.places;useGeo(g);if(V)centerOn(s&&s.party?s.party.x:g.w/2,s&&s.party?s.party.y:g.h/2,true);return world};

/* ---- terrain lookups ---- */
const cellAt=(x,y)=>geo?geo.ci(x,y):0;
W.terrainAt=(x,y)=>{if(!ensureGeo())return'fields';if(x<0||y<0||x>geo.w||y>geo.h)return TNAME[T.OUT];return TNAME[geo.terr[cellAt(x,y)]]};
W.speedAt=(x,y)=>{if(!ensureGeo())return 1;if(x<0||y<0||x>geo.w||y>geo.h)return 0;return geo.speed[cellAt(x,y)]};
const nearestOpen=(i)=>{const g=geo,cx=i%g.gw,cy=(i/g.gw)|0;for(let r=1;r<40;r++){let best=-1,bd=1e9;for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;const x=cx+dx,y=cy+dy;if(x<0||y<0||x>=g.gw||y>=g.gh)continue;const j=x+y*g.gw;if(g.tc[j]<1e9){const d=dx*dx+dy*dy;if(d<bd){bd=d;best=j}}}if(best>=0)return best}return-1};
/* cost of a straight line: walk the exact cells it passes through (blocked anywhere = Infinity); corners count as both neighbours */
const lineCost=(ax,ay,bx,by)=>{const g=geo,tc=g.tc,d=hyp(bx-ax,by-ay);let cx=Math.floor(ax/CELL),cy=Math.floor(ay/CELL);const ex=Math.floor(bx/CELL),ey=Math.floor(by/CELL);
  const cost=(x,y)=>x<0||y<0||x>=g.gw||y>=g.gh?Infinity:tc[x+y*g.gw];if(d<1e-9)return 0;
  const dx=(bx-ax)/d,dy=(by-ay)/d,sx=dx>0?1:-1,sy=dy>0?1:-1,tdx=dx?Math.abs(CELL/dx):Infinity,tdy=dy?Math.abs(CELL/dy):Infinity;
  let tmx=dx?((dx>0?(cx+1)*CELL-ax:ax-cx*CELL)/Math.abs(dx)):Infinity,tmy=dy?((dy>0?(cy+1)*CELL-ay:ay-cy*CELL)/Math.abs(dy)):Infinity,t=0,c=0;
  for(let n=0;n<4000;n++){const v=cost(cx,cy);if(!(v<1e9))return Infinity;const nt=Math.min(tmx,tmy,d);c+=v*(nt-t);t=nt;if(t>=d||cx===ex&&cy===ey&&n>0&&t>=d)break;
    if(Math.abs(tmx-tmy)<1e-9){if(!(cost(cx+sx,cy)<1e9)||!(cost(cx,cy+sy)<1e9))return Infinity;cx+=sx;cy+=sy;tmx+=tdx;tmy+=tdy}else if(tmx<tmy){cx+=sx;tmx+=tdx}else{cy+=sy;tmy+=tdy}}
  return c};
/* a path of waypoints from (ax,ay) to (bx,by), following roads and fords; null if there is no way */
W.findPath=(ax,ay,bx,by)=>{if(!ensureGeo())return[[bx,by]];const g=geo;let s=g.ci(ax,ay),t=g.ci(bx,by),exact=true;
  if(!(g.tc[s]<1e9))s=nearestOpen(s);if(!(g.tc[t]<1e9)){t=nearestOpen(t);exact=false}if(s<0||t<0)return null;
  const cells=astar(g,g.tc,s,t,1);if(!cells)return null;const cc=i=>[(i%g.gw+.5)*CELL,(Math.floor(i/g.gw)+.5)*CELL];
  const P=cells.map(cc);P[0]=[ax,ay];if(exact)P[P.length-1]=[bx,by];if(P.length===1)P.push(exact?[bx,by]:cc(t));
  const cum=[0];for(let i=1;i<P.length;i++)cum.push(cum[i-1]+lineCost(P[i-1][0],P[i-1][1],P[i][0],P[i][1]));
  const out=[P[0]];let i=0;while(i<P.length-1){let best=i+1,fails=0;for(let j=i+2;j<P.length&&j<i+140;j++){const lc=lineCost(P[i][0],P[i][1],P[j][0],P[j][1]);if(lc<=(cum[j]-cum[i])*1.01+1e-6){best=j;fails=0}else if(++fails>14)break}out.push(P[best]);i=best}
  return out.map(p=>[+p[0].toFixed(3),+p[1].toFixed(3)])};
/* hours to ride a path at your company's speed */
W.pathHours=(path,kmh)=>{if(!path||path.length<2||!ensureGeo())return 0;kmh=kmh||W.speed();let c=0;for(let i=1;i<path.length;i++){const lc=lineCost(path[i-1][0],path[i-1][1],path[i][0],path[i][1]);c+=lc<1e9?lc:hyp(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1])*2}return c/kmh};
/* km per hour for your company: big companies and the wounded are slower */
W.speed=()=>{const s=S();if(!s)return W.BASE_KMH;const al=Camp.alive(),n=al.length||1,hurt=al.filter(m=>m.woundUntil>s.t).length;return W.BASE_KMH*(1-clamp((n-5)*.011,0,.35))*(1-.4*hurt/n)};
W.eta=id=>{const s=S(),p=Camp.place(id);if(!s||!p)return null;if(s.party.at===id)return 0;const P=W.findPath(s.party.x,s.party.y,p.gx??p.x,p.gy??p.y);return P?W.pathHours(P):null};
W.at=()=>{const s=S();return s&&s.party&&s.party.at?Camp.place(s.party.at):null};
const dark=hr=>{hr=((hr%24)+24)%24;if(hr<4.5||hr>=21)return 1;if(hr<7)return 1-sm(4.5,7,hr);if(hr<18)return 0;return sm(18,21,hr)};
W.darkness=()=>S()?dark(Camp.hourOfDay()):0;
W.sight=()=>lerp(9,5,W.darkness());
W.visible=p=>{const s=S();return!!(s&&p&&p.x!=null&&hyp(p.x-s.party.x,p.y-s.party.y)<W.sight())};
/* move any party (AI helper): along p.path at kmh (default p.speed) scaled by terrain; returns true when the path is done */
W.advance=(p,hours,kmh)=>{let left=hours;kmh=kmh||p.speed||4;while(left>1e-9&&p.path&&p.path.length){const[tx,ty]=p.path[0],d=hyp(tx-p.x,ty-p.y),v=kmh*Math.max(.25,W.speedAt(p.x,p.y)),can=v*left;
  if(can>=d){p.x=tx;p.y=ty;p.path.shift();left-=d/v}else{p.x+=(tx-p.x)/d*can;p.y+=(ty-p.y)/d*can;left=0}}return!(p.path&&p.path.length)};

/* ---- your party: orders ---- */
const mv={waiting:0,waited:0,sup:new Map(),replan:0,msg:null,msgT:0};
function plan(goal){const s=S();if(!s||s.over||!ensureGeo())return false;const P=s.party;
  const path=W.findPath(P.x,P.y,goal.x,goal.y);if(!path){say('No way through there.');return false}
  P.path=path.slice(1);P.goal=goal;P.moving=P.path.length>0;P.paused=false;mv.waiting=0;mv.replan=s.t+.4;if(V){V.dirty=true}
  if(!P.moving&&goal.kind==='place')arrive();return true}
W.moveTo=(x,y)=>{if(!ensureGeo())return false;x=clamp(x,0,geo.w);y=clamp(y,0,geo.h);return plan({kind:'point',x,y})};
W.goTo=id=>{const s=S(),p=Camp.place(id);if(!s||!p)return false;if(s.party.at===id&&!s.party.moving){Camp.emit('place',{place:p});return true}return plan({kind:'place',id,x:p.gx??p.x,y:p.gy??p.y})};
W.chase=id=>{const s=S();const p=s&&(s.world.parties||[]).find(q=>q.id===id);if(!p)return false;return plan({kind:'party',id,x:p.x,y:p.y})};
W.stop=()=>{const s=S();if(!s)return;const P=s.party;P.moving=false;P.path=[];P.goal=null;P.paused=false;mv.waiting=0;if(V)V.dirty=true};
W.resume=()=>{const s=S();if(!s||!s.party.goal)return false;const g=s.party.goal;if(g.kind==='place')return W.goTo(g.id);if(g.kind==='party')return W.chase(g.id);return plan(g)};
W.wait=hours=>{const s=S();if(!s||s.over)return;const P=s.party;P.moving=false;P.path=[];P.goal=null;mv.waiting=Math.max(0,+hours||0);mv.waited=0;if(V)V.dirty=true};
W.waiting=()=>mv.waiting;
function say(t){mv.msg=t;mv.msgT=2.2;if(V)V.dirty=true}
function arrive(){const s=S(),P=s.party,g=P.goal;P.moving=false;P.path=[];if(g&&g.kind==='place'){const p=Camp.place(g.id);P.goal=null;if(p){P.at=p.id;Camp.emit('place',{place:p})}}else if(g&&g.kind==='point'){P.goal=null}}
/* contact with another party: bandits always; anyone else only when you ride at them or they are marked hostile. Nobody starts a fight at a town or castle gate. */
function checkEncounters(){const s=S();if(!s||s.over||!s.world)return false;const P=s.party,L=s.world.parties||[];
  const safe=s.world.places.some(q=>(q.kind==='town'||q.kind==='castle')&&hyp(q.x-P.x,q.y-P.y)<W.SAFE);
  for(const[id]of mv.sup){const p=L.find(q=>q.id===id);if(!p||hyp(p.x-P.x,p.y-P.y)>W.CONTACT+.9)mv.sup.delete(id)}
  for(const p of L){if(!p||p.x==null||mv.sup.has(p.id)||(p.hold!=null&&s.t<p.hold))continue;const d=hyp(p.x-P.x,p.y-P.y);if(d>W.CONTACT)continue;
    const targeted=P.goal&&P.goal.kind==='party'&&P.goal.id===p.id,hostile=p.kind==='bandits'||p.hostile;if(!targeted&&!(hostile&&!safe))continue;
    mv.sup.set(p.id,1);P.moving=false;P.paused=!!P.path.length;mv.waiting=0;if(V)V.dirty=true;Camp.emit('encounter',{party:p});return true}return false}
Camp.on('hour',()=>{if(V)V.dirty=true;checkEncounters()});
/* one step of real time (seconds): ride, or wait, and run the clock. Nothing moves while Camp.paused or the battle is on. */
function step(dt){const s=S();if(!s||!s.world||s.over||Camp.paused||!ensureGeo())return;const P=s.party;
  if(mv.msgT>0){mv.msgT-=dt;if(V)V.dirty=true}
  if(P.moving){if(P.at){const pl=Camp.place(P.at);P.at=null;Camp.emit('leave',{place:pl});if(!P.moving||Camp.paused)return}
    const g=P.goal;if(g&&g.kind==='party'){const q=(s.world.parties||[]).find(o=>o.id===g.id);if(!q||!W.visible(q)){say(q?'They are out of sight.':'They are gone.');W.stop();return}
      if(s.t>=mv.replan||hyp(q.x-g.x,q.y-g.y)>.8){g.x=q.x;g.y=q.y;const path=W.findPath(P.x,P.y,q.x,q.y);mv.replan=s.t+.4;if(path)P.path=path.slice(1)}}
    const hrs=dt*W.HOURS_PER_SEC*W.fast,kmh=W.speed();let left=hrs,used=0;
    while(left>1e-9&&P.path.length){const[tx,ty]=P.path[0],d=hyp(tx-P.x,ty-P.y),v=kmh*Math.max(.2,W.speedAt(P.x,P.y)),can=v*left;
      if(can>=d){P.x=tx;P.y=ty;P.path.shift();left-=d/v;used+=d/v}else{P.x+=(tx-P.x)/d*can;P.y+=(ty-P.y)/d*can;used+=left;left=0}}
    if(used>0)Camp.tick(used);
    if(P.moving&&!P.path.length){if(P.goal&&P.goal.kind==='party'){P.moving=false;P.goal=null}else arrive()}}
  else if(mv.waiting>0){const hrs=Math.min(mv.waiting,dt*W.WAIT_HOURS_PER_SEC*W.fast);mv.waiting-=hrs;mv.waited+=hrs;Camp.tick(hrs);if(mv.waiting<=1e-9){mv.waiting=0;Camp.emit('waited',{hours:mv.waited})}}}
W._step=step;

/* =====================================================================================================
   THE VIEW: painted tiles, tokens, labels, day and night, and input
   ===================================================================================================== */
const HAS_DOM=typeof document!=='undefined'&&typeof window!=='undefined'&&!!document.createElement;
let V=null;
const LV=[8,16,32,64,128,256],TILE=256,SHEET=3.2,INK='#1b1512';
const mk=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const rgba=(hex,a)=>{const n=parseInt(hex.slice(1),16);return`rgba(${n>>16},${n>>8&255},${n&255},${a})`};
const MEAD=[[209,195,140],[199,187,130],[185,178,114],[171,167,103],[157,156,93]];

/* ---- the wash: watercolour ground, worked out per pixel at half size ---- */
let WC=null;
function wash(x,k,ox,oy){const n=TILE/2+2,kk=k/2;if(!WC){const c=mk(n,n);WC={c,x:c.getContext('2d')};WC.img=WC.x.createImageData(n,n)}
  const d=WC.img.data,g=geo,{w,h,ns,gw,gh,forestW:FW,hillW:HW,marshW:MW,settleW:SW}=g,oct=k>=64?3:2;
  for(let j=0;j<n;j++){const y=oy+(j-.5)/kk;for(let i=0;i<n;i++){const X=ox+(i-.5)/kk,o=(j*n+i)*4;
    if(X<-SHEET||y<-SHEET||X>w+SHEET||y>h+SHEET){d[o+3]=0;continue}
    const m=(X<5||y<5||X>w-5||y>h-5)?g.margin(X,y):9,gr=(h2(Math.floor(X*k),Math.floor(y*k),77)-.5)*9;let r,G,B;
    if(m<0){const pv=vn(X*.7,y*.7,ns+900)*.6+vn(X*2.6,y*2.6,ns+901)*.4;r=236-pv*16;G=225-pv*16;B=194-pv*18;if(m>-.4){const e=1+m/.4;r-=e*e*30;G-=e*e*32;B-=e*e*30}}
    else{const v=fbm(X/2.7,y/2.7,ns+500,oct),v2=vn(X*1.6,y*1.6,ns+520),u=clamp((v*.85+v2*.15-.33)/.36,0,.9999),b5=(u*5)|0,f=u*5-b5,c=MEAD[b5],rim=f>.84?(f-.84)*.5:0;
      r=c[0]*(1-rim);G=c[1]*(1-rim);B=c[2]*(1-rim);
      const fx=clamp(X/CELL-.5,0,gw-1.001),fy=clamp(y/CELL-.5,0,gh-1.001),ix=fx|0,iy=fy|0,tx=fx-ix,ty=fy-iy,q=ix+iy*gw,a00=(1-tx)*(1-ty),a10=tx*(1-ty),a01=(1-tx)*ty,a11=tx*ty;
      const fw=FW[q]*a00+FW[q+1]*a10+FW[q+gw]*a01+FW[q+gw+1]*a11,hw=HW[q]*a00+HW[q+1]*a10+HW[q+gw]*a01+HW[q+gw+1]*a11,mw=MW[q]*a00+MW[q+1]*a10+MW[q+gw]*a01+MW[q+gw+1]*a11,sw=SW[q]*a00+SW[q+1]*a10+SW[q+gw]*a01+SW[q+gw+1]*a11;
      const fe=sm(.36,.6,fw+(v2-.5)*.3)*.82;if(fe>0){const dk=b5*4;r=lerp(r,118-dk,fe);G=lerp(G,131-dk,fe);B=lerp(B,74-dk,fe)}
      const he=sm(.25,.75,hw+(v2-.5)*.2)*.5;if(he>0){r=lerp(r,198,he);G=lerp(G,172,he);B=lerp(B,116,he)}
      const me=sm(.32,.6,mw+(v2-.5)*.3)*.75;if(me>0){r=lerp(r,140,me);G=lerp(G,153,me);B=lerp(B,118,me)}
      const se=sm(.4,.95,sw)*.42;if(se>0){r=lerp(r,190,se);G=lerp(G,160,se);B=lerp(B,108,se)}
      if(m<.45){const e=1-m/.45;r-=e*e*26;G-=e*e*26;B-=e*e*20}}
    d[o]=r+gr;d[o+1]=G+gr;d[o+2]=B+gr;d[o+3]=255}}
  WC.x.putImageData(WC.img,0,0);x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';x.drawImage(WC.c,1,1,n-2,n-2,0,0,TILE,TILE)}

/* ---- the drawn things ---- */
let QS=1;
function query(I,x0,y0,x1,y1){const g=geo,out=[],st=++QS;for(let by=Math.max(0,Math.floor((y0+8)/g.BK));by<=Math.min(g.nby-1,Math.floor((y1+8)/g.BK));by++)for(let bx=Math.max(0,Math.floor((x0+8)/g.BK));bx<=Math.min(g.nbx-1,Math.floor((x1+8)/g.BK));bx++)
  for(const o of I.b[bx+by*g.nbx]){if(o._q===st)continue;o._q=st;if(o.x1>=x0&&o.x0<=x1&&o.y1>=y0&&o.y0<=y1)out.push(o)}return out}
const pathOf=(P,close)=>{const p=new Path2D();p.moveTo(P[0][0],P[0][1]);for(let i=1;i<P.length;i++)p.lineTo(P[i][0],P[i][1]);if(close)p.closePath();return p};
function geoPaths(){const g=geo;if(g._p)return g._p;return g._p={land:pathOf(g.land,true),river:pathOf(g.rivPoly,true),streams:g.streams.map(s=>pathOf(s))}}
const TREEC=['#62763a','#587035','#6c7d3e','#526a37'],TREEL=['#8d9d51','#84984c','#98a558','#7f9449'],ROOF=['#a04a2f','#8c3b2a','#b5653a','#7d4a35'],WALL=['#eadcb8','#e2d2aa','#efe3c4'],THATCH=['#c9a55c','#b8904c','#d1b066'];
function paintTile(L,tx,ty){const k=LV[L],tk=TILE/k,ox=-SHEET+tx*tk,oy=-SHEET+ty*tk,c=mk(TILE,TILE),x=c.getContext('2d');
  wash(x,k,ox,oy);x.setTransform(k,0,0,k,-ox*k,-oy*k);vectors(x,k,ox,oy,ox+tk,oy+tk);return c}
function vectors(x,k,X0,Y0,X1,Y1){const g=geo,px=1/k,ink=clamp(.45+k*.006,.55,2.1)*px,P=geoPaths(),m=1.6;
  const flats=query(g.flat,X0-m,Y0-m,X1+m,Y1+m),stands=query(g.stand,X0-m,Y0-m,X1+m,Y1+m);
  x.lineJoin='round';x.lineCap='round';
  const edge=X0<5||Y0<5||X1>g.w-5||Y1>g.h-5;x.save();if(edge)x.clip(P.land);
  /* fields */
  for(const f of flats){if(f.t!=='field')continue;x.save();x.translate(f.x,f.y);x.rotate(f.a);const hw=f.w/2,hh=f.h/2,j=f.jt,q=new Path2D();q.moveTo(-hw+j[0],-hh+j[1]);q.lineTo(hw+j[2],-hh+j[3]);q.lineTo(hw+j[4],hh+j[5]);q.lineTo(-hw+j[6],hh+j[7]);q.closePath();
    if(f.sp*k>=2.2){x.fillStyle=f.c1;x.fill(q);x.save();x.clip(q);x.fillStyle=rgba(f.c2,.85);x.beginPath();for(let s=-hw-.1;s<hw+.1;s+=f.sp*2)x.rect(s,-hh-.1,f.sp,f.h+.2);x.fill();x.restore()}
    else{x.fillStyle=f.c1;x.fill(q);x.fillStyle=rgba(f.c2,.45);x.fill(q)}
    x.strokeStyle='rgba(60,42,22,.38)';x.lineWidth=ink;x.stroke(q);x.restore()}
  /* marsh */
  for(const p of flats){if(p.t!=='pool')continue;x.save();x.translate(p.x,p.y);const q=new Path2D();const n=p.pts.length;q.moveTo((p.pts[0][0]+p.pts[n-1][0])/2,(p.pts[0][1]+p.pts[n-1][1])/2);
    for(let i=0;i<n;i++){const a=p.pts[i],b=p.pts[(i+1)%n];q.quadraticCurveTo(a[0],a[1],(a[0]+b[0])/2,(a[1]+b[1])/2)}x.fillStyle='#8aa49c';x.fill(q);
    if(k>=20){x.fillStyle='rgba(190,206,190,.55)';x.beginPath();x.ellipse(-p.r*.15,-p.r*.1,p.r*.55,p.r*.22,0,0,7);x.fill()}x.strokeStyle='rgba(40,56,48,.55)';x.lineWidth=ink;x.stroke(q);x.restore()}
  if(k>=14){x.beginPath();for(const r of flats){if(r.t!=='reed')continue;const s=r.s*.11;x.moveTo(r.x-s*.5,r.y);x.lineTo(r.x-s*.9,r.y-s*1.1);x.moveTo(r.x,r.y);x.lineTo(r.x+s*.05,r.y-s*1.45);x.moveTo(r.x+s*.5,r.y);x.lineTo(r.x+s*.95,r.y-s*1.05)}
    x.strokeStyle='rgba(58,70,40,.6)';x.lineWidth=Math.max(ink,.013);x.stroke()}
  /* streams */
  g.streams.forEach((S,i)=>{const b=S._b||(S._b=bbox(S,.3));if(b.x1<X0||b.x0>X1||b.y1<Y0||b.y0>Y1)return;const wd=S[S.length-1][2];
    x.strokeStyle='rgba(84,96,58,.45)';x.lineWidth=wd*2.2+.05;x.stroke(P.streams[i]);x.strokeStyle='rgba(45,60,52,.8)';x.lineWidth=Math.max(wd+.035,1.6*px);x.stroke(P.streams[i]);
    x.strokeStyle='#8eaaa3';x.lineWidth=Math.max(wd,.9*px);x.stroke(P.streams[i]);if(k>=48){x.strokeStyle='rgba(200,214,200,.5)';x.lineWidth=wd*.3;x.stroke(P.streams[i])}});
  /* the river */
  {const b=g._rb||(g._rb=bbox(g.rivPoly,.5));if(!(b.x1<X0||b.x0>X1||b.y1<Y0||b.y0>Y1)){
    x.strokeStyle='rgba(84,96,58,.42)';x.lineWidth=.2;x.stroke(P.river);x.fillStyle='#8ca8a2';x.fill(P.river);
    x.save();x.clip(P.river);if(k>=20){for(const r of flats){if(r.t!=='rip')continue;x.fillStyle=r.l?'rgba(190,206,192,.62)':'rgba(96,124,120,.35)';x.beginPath();x.ellipse(r.x,r.y,r.r*1.7,r.r*.55,r.a,0,7);x.fill()}}
    x.strokeStyle='rgba(70,94,92,.35)';x.lineWidth=.12;x.stroke(P.river);x.restore();x.strokeStyle='rgba(34,46,44,.75)';x.lineWidth=ink*1.1;x.stroke(P.river)}}
  /* roads: worn tracks of uneven width */
  for(const r of g.roads){const b=r._b||(r._b=bbox(r.pts,.3));if(b.x1<X0||b.x0>X1||b.y1<Y0||b.y0>Y1)continue;const P2=r.pts,base=r.main?.16:.12,seed=r._s||(r._s=(r.a.charCodeAt(1)*7+r.b.charCodeAt(1)*13+r.pts.length)%997);
    const pass=(col,wm,min)=>{x.strokeStyle=col;for(let i=0;i<P2.length-1;i++){const a=P2[i],c=P2[i+1];if(Math.max(a[0],c[0])<X0-.3||Math.min(a[0],c[0])>X1+.3||Math.max(a[1],c[1])<Y0-.3||Math.min(a[1],c[1])>Y1+.3)continue;
      x.lineWidth=Math.max(min,base*wm*(.78+.44*vn1(i*.19,seed)));x.beginPath();x.moveTo(a[0],a[1]);x.lineTo(c[0],c[1]);x.stroke()}};
    pass('rgba(110,80,46,.5)',1.55,2.4*px);pass('#dcc394',1,1.4*px);if(k>=40)pass('rgba(238,222,182,.6)',.35,.6*px)}
  /* fords and bridges */
  for(const c of g.cross){if(c.bx<X0-1||c.bx>X1+1||c.by<Y0-1||c.by>Y1+1)continue;x.save();x.translate(c.bx,c.by);
    if(c.kind==='ford'){x.rotate(c.ra);x.fillStyle='rgba(214,198,150,.8)';x.beginPath();x.ellipse(0,0,.26,c.wid*.75+.08,0,0,7);x.fill();x.strokeStyle='rgba(60,70,60,.35)';x.lineWidth=ink;x.stroke();
      if(k>=12){for(let i=-2;i<=2;i++){x.fillStyle='#8f8b7c';x.beginPath();x.ellipse(((i*37)%5)*.02,i*c.wid*.32,.035,.028,0,0,7);x.fill();x.strokeStyle='rgba(27,21,18,.6)';x.lineWidth=ink*.8;x.stroke()}}}
    else{x.rotate(c.a);const L2=c.wid/2+.2,wd=.11;x.fillStyle='rgba(66,48,90,.3)';x.fillRect(-L2+.04,-wd+.05,L2*2,wd*2);x.fillStyle='#c8bc9e';x.fillRect(-L2,-wd,L2*2,wd*2);
      if(k>=40){x.strokeStyle='rgba(90,72,50,.45)';x.lineWidth=ink*.7;x.beginPath();for(let s=-L2+.05;s<L2;s+=.05){x.moveTo(s,-wd);x.lineTo(s,wd)}x.stroke()}
      x.strokeStyle='#8b7a5e';x.lineWidth=.025;x.beginPath();x.moveTo(-L2,-wd);x.lineTo(L2,-wd);x.moveTo(-L2,wd);x.lineTo(L2,wd);x.stroke();
      x.strokeStyle=rgba(INK,.75);x.lineWidth=ink;x.strokeRect(-L2,-wd,L2*2,wd*2)}x.restore()}
  for(const b of g.sbr){if(b.x<X0-1||b.x>X1+1||b.y<Y0-1||b.y>Y1+1)continue;x.save();x.translate(b.x,b.y);x.rotate(b.a);const L2=b.wid/2+.1,wd=.07;x.fillStyle='#a88a62';x.fillRect(-L2,-wd,L2*2,wd*2);x.strokeStyle=rgba(INK,.7);x.lineWidth=ink;x.strokeRect(-L2,-wd,L2*2,wd*2);x.restore()}
  x.restore();
  /* the compass */
  {const c=g.compass;if(c.x+c.r>X0&&c.x-c.r<X1&&c.y+c.r>Y0&&c.y-c.r<Y1){x.save();x.translate(c.x,c.y);x.strokeStyle='rgba(27,21,18,.45)';x.lineWidth=ink;x.beginPath();x.arc(0,0,c.r,0,7);x.stroke();x.beginPath();x.arc(0,0,c.r*.86,0,7);x.stroke();
    x.lineWidth=ink*.7;x.beginPath();for(let i=0;i<32;i++){const a=i/32*PI*2,r0=c.r*.86,r1=i%4?c.r*.93:c.r;x.moveTo(Math.cos(a)*r0,Math.sin(a)*r0);x.lineTo(Math.cos(a)*r1,Math.sin(a)*r1)}x.stroke();
    for(let i=0;i<8;i++){const a=i/8*PI*2-PI/2,L2=i%2?c.r*.5:c.r*.82,wd=i%2?.13:.2;for(const sd of[-1,1]){x.beginPath();x.moveTo(0,0);x.lineTo(Math.cos(a)*L2,Math.sin(a)*L2);x.lineTo(Math.cos(a+sd*PI/2)*wd,Math.sin(a+sd*PI/2)*wd);x.closePath();
      x.fillStyle=sd>0?'rgba(27,21,18,.62)':'rgba(240,230,204,.8)';x.fill();x.strokeStyle='rgba(27,21,18,.6)';x.stroke()}}
    x.fillStyle='rgba(140,42,28,.85)';x.beginPath();x.arc(0,0,.09,0,7);x.fill();x.restore();
    const sx=(c.x-X0)*k,sy=(c.y-c.r-.45-Y0)*k,fs=clamp(.75*k,9,60);x.save();x.setTransform(1,0,0,1,0,0);x.font=`600 ${fs}px "Grenze Gotisch",Georgia,serif`;x.textAlign='center';x.textBaseline='middle';x.fillStyle='rgba(27,21,18,.7)';x.fillText('N',sx,sy);x.restore()}}
  /* standing things, back to front: shadows first, then the things */
  stands.sort((a,b)=>a.y-b.y||a.id-b.id);
  x.fillStyle='rgba(72,52,100,.22)';x.beginPath();
  for(const o of stands){if(o.t==='tree'){if(o.r*k<1.6)continue;x.moveTo(o.x+o.r*1.6,o.y+o.r*.12);x.ellipse(o.x+o.r*.55,o.y+o.r*.12,o.r*1.05,o.r*.42,0,0,7)}
    else if(o.t==='hill'){x.moveTo(o.x+o.w*.75,o.y+.02);x.ellipse(o.x+o.w*.18,o.y+.02,o.w*.57,o.w*.12,0,0,7)}
    else if(o.p.kind==='castle'){const p=o.p,s=ISC.castle;x.moveTo(p.x+s*1.45,p.y+s*.3);x.ellipse(p.x+s*.35,p.y+s*.3,s*1.1,s*.2,0,0,7)}}
  x.fill();
  const small=[],mid=[];
  for(const o of stands){if(o.t==='tree'){const pr=o.r*k;if(pr<3.2){small.push(o);continue}if(small.length)flushSmall(x,small);if(pr<6.5){tree(x,o,k,ink,1);continue}tree(x,o,k,ink,0)}
    else{if(small.length)flushSmall(x,small);if(o.t==='hill')hill(x,o,k,ink);else place(x,o.p,k,ink)}}
  if(small.length)flushSmall(x,small);
  void mid}
function flushSmall(x,L){x.fillStyle='#5f7339';x.beginPath();for(const o of L){x.moveTo(o.x+o.r,o.y-o.r*.9);x.arc(o.x,o.y-o.r*.9,o.r,0,7)}x.fill();
  x.fillStyle='rgba(150,162,90,.75)';x.beginPath();for(const o of L){x.moveTo(o.x-o.r*.25+o.r*.4,o.y-o.r*1.2);x.arc(o.x-o.r*.25,o.y-o.r*1.2,o.r*.4,0,7)}x.fill();L.length=0}
function tree(x,o,k,ink,simple){const r=o.r,cx=o.x,cy=o.y-r*.95,v=o.v;
  if(o.c){x.fillStyle='#6b5034';x.fillRect(cx-r*.08,o.y-r*.35,r*.16,r*.35);x.beginPath();x.moveTo(cx,cy-r*1.25);x.lineTo(cx+r*.72,o.y-r*.25);x.lineTo(cx-r*.72,o.y-r*.25);x.closePath();x.fillStyle=['#4f6538','#56693a','#4a5f36','#5a6d3c'][v];x.fill();
    x.beginPath();x.moveTo(cx,cy-r*1.25);x.lineTo(cx-r*.72,o.y-r*.25);x.lineTo(cx-r*.1,o.y-r*.3);x.closePath();x.fillStyle='rgba(150,165,95,.55)';x.fill();
    x.beginPath();x.moveTo(cx,cy-r*1.25);x.lineTo(cx+r*.72,o.y-r*.25);x.lineTo(cx-r*.72,o.y-r*.25);x.closePath();x.strokeStyle='rgba(27,21,18,.55)';x.lineWidth=ink;x.stroke();return}
  if(!simple&&r*k>8){x.fillStyle='#6b5034';x.fillRect(cx-r*.1,o.y-r*.5,r*.2,r*.5)}
  x.beginPath();if(simple){x.arc(cx,cy,r,0,7)}else{x.arc(cx-r*.38,cy+r*.12,r*.64,0,7);x.moveTo(cx+r*1.02,cy+r*.15);x.arc(cx+r*.4,cy+r*.15,r*.62,0,7);x.moveTo(cx+r*.7,cy-r*.3);x.arc(cx,cy-r*.3,r*.7,0,7)}
  x.fillStyle=TREEC[v];x.fill();x.strokeStyle='rgba(27,21,18,.5)';x.lineWidth=ink;x.stroke();x.fillStyle=TREEC[v];x.fill();
  x.fillStyle=TREEL[v];x.globalAlpha=.85;x.beginPath();x.arc(cx-r*.25,cy-r*.38,r*.38,0,7);if(!simple){x.moveTo(cx+r*.4,cy-r*.05);x.arc(cx+r*.25,cy-r*.05,r*.15,0,7)}x.fill();x.globalAlpha=1;
  if(!simple&&r*k>14){x.strokeStyle='rgba(40,50,24,.35)';x.lineWidth=ink*.8;x.beginPath();x.arc(cx+r*.15,cy+r*.1,r*.45,.2,1.6);x.stroke()}}
function hill(x,o,k,ink){const{x:hx,y:hy,w,h:ht,v}=o,pk=hx+w*(v-.5)*.3,top=new Path2D();top.moveTo(hx-w/2,hy);top.bezierCurveTo(hx-w*.3,hy-ht*.18,pk-w*.24,hy-ht,pk,hy-ht);top.bezierCurveTo(pk+w*.24,hy-ht,hx+w*.3,hy-ht*.18,hx+w/2,hy);
  const body=new Path2D(top);body.closePath();x.fillStyle=v<.5?'#cdb47b':'#c7ad73';x.fill(body);
  x.save();x.clip(body);x.fillStyle='rgba(150,124,80,.62)';x.beginPath();x.moveTo(pk+w*.02,hy-ht*1.1);x.bezierCurveTo(pk+w*.12,hy-ht*.5,pk-w*.02,hy-ht*.2,pk+w*.1,hy+.05);x.lineTo(hx+w,hy+.1);x.lineTo(hx+w,hy-ht*1.2);x.closePath();x.fill();
  if(w*k>36){x.strokeStyle='rgba(60,44,26,.35)';x.lineWidth=ink*.8;x.beginPath();for(let i=1;i<=5;i++){const t=i/6,sx=lerp(pk,hx+w/2,t),sy=hy-ht*(1-t)*(1-t*.2)*.95;x.moveTo(sx,sy);x.lineTo(sx+w*.03,sy+ht*.28*(1-t*.5))}x.stroke()}
  x.fillStyle='rgba(240,228,190,.35)';x.beginPath();x.moveTo(pk,hy-ht);x.bezierCurveTo(pk-w*.2,hy-ht*.95,hx-w*.3,hy-ht*.3,hx-w*.36,hy-ht*.12);x.bezierCurveTo(hx-w*.2,hy-ht*.45,pk-w*.1,hy-ht*.8,pk,hy-ht);x.fill();x.restore();
  x.strokeStyle='rgba(27,21,18,.72)';x.lineWidth=ink*1.25;x.stroke(top)}

/* place icons, drawn in km at the place's centre */
function inkS(x,ink,a){x.strokeStyle=rgba(INK,a??.8);x.lineWidth=ink;x.stroke()}
function house(x,cx,by,w,ht,roof,wall,gable,ink,k,thatch){const rh=thatch?ht*1.45:ht*1.25;x.beginPath();x.rect(cx-w/2,by-ht,w,ht);x.fillStyle=wall;x.fill();x.fillStyle='rgba(90,70,60,.18)';x.fillRect(cx+w*.15,by-ht,w*.35,ht);inkS(x,ink,.7);
  x.beginPath();if(thatch){x.moveTo(cx-w/2-.02,by-ht+.01);x.quadraticCurveTo(cx-w*.45,by-ht-rh*.9,cx,by-ht-rh);x.quadraticCurveTo(cx+w*.45,by-ht-rh*.9,cx+w/2+.02,by-ht+.01);x.closePath()}
  else if(gable){x.moveTo(cx-w/2-.015,by-ht);x.lineTo(cx,by-ht-rh);x.lineTo(cx+w/2+.015,by-ht);x.closePath()}else{x.moveTo(cx-w/2-.015,by-ht);x.lineTo(cx-w/2+.035,by-ht-rh*.8);x.lineTo(cx+w/2-.035,by-ht-rh*.8);x.lineTo(cx+w/2+.015,by-ht);x.closePath()}
  x.fillStyle=roof;x.fill();x.save();x.clip();x.fillStyle='rgba(40,20,20,.2)';x.fillRect(cx+(gable||thatch?0:w*.2),by-ht-rh-.05,w,rh+.1);x.restore();inkS(x,ink,.78);
  if(k>=90){x.fillStyle='#3a2a22';x.fillRect(cx-w*.08,by-ht*.62,w*.14,ht*.62)}}
function tower(x,bx,by,tw,th,roof,ink,flag){x.beginPath();x.rect(bx-tw/2,by-th,tw,th);x.fillStyle='#d8ceb4';x.fill();x.fillStyle='rgba(80,64,60,.22)';x.fillRect(bx,by-th,tw/2,th);inkS(x,ink,.75);
  x.beginPath();x.moveTo(bx-tw/2-.02,by-th);x.lineTo(bx,by-th-tw*1.15);x.lineTo(bx+tw/2+.02,by-th);x.closePath();x.fillStyle=roof;x.fill();inkS(x,ink,.8);
  if(flag)banner(x,bx,by-th-tw*1.15,flag,ink)}
function banner(x,bx,top,col,ink){x.strokeStyle='#3a2c22';x.lineWidth=Math.max(ink,.012);x.beginPath();x.moveTo(bx,top+.02);x.lineTo(bx,top-.2);x.stroke();
  x.beginPath();x.moveTo(bx,top-.2);x.quadraticCurveTo(bx+.08,top-.23,bx+.17,top-.19);x.lineTo(bx+.15,top-.14);x.lineTo(bx+.17,top-.09);x.quadraticCurveTo(bx+.08,top-.12,bx,top-.1);x.closePath();x.fillStyle=col[0];x.fill();inkS(x,ink,.7);
  x.fillStyle=col[1];x.fillRect(bx+.02,top-.165,.11,.025)}
function lordCol(p){const s=S(),L=s&&s.world&&s.world.lords&&s.world.lords.find(l=>l.id===p.lord);return L?[L.color,L.color2]:['#8c2a1c','#efe4c8']}
function burned(p){const s=S();if(!s)return false;return!!((p.ai&&(p.ai.deadUntil>s.t||p.ai.burnedUntil>s.t))||(p.clearedDay!=null&&Camp.day()-p.clearedDay<14))}
function place(x,p,k,ink){const L=geo.lay[p.id]||{items:[]},cx=p.x,cy=p.y,z=ISC[p.kind]||1;x.save();x.translate(cx,cy);x.scale(z,z);x.translate(-cx,-cy);ink/=z;k*=z;
  if(p.kind==='town'){const rx=1.05,ry=.62,wh=.12;
    x.fillStyle='rgba(176,140,92,.22)';x.beginPath();x.ellipse(cx,cy+.05,rx*1.25,ry*1.4,0,0,7);x.fill();x.fillStyle='rgba(200,174,124,.6)';x.beginPath();x.ellipse(cx,cy,rx*1.01,ry*1.01,0,0,7);x.fill();
    x.fillStyle='rgba(72,52,100,.16)';x.beginPath();x.ellipse(cx+.18,cy+.1,rx*1.05,ry*1.05,0,0,7);x.fill();
    const E=t=>[cx+rx*Math.cos(t),cy+ry*Math.sin(t)];
    /* the back wall: its inner face */
    x.beginPath();for(let i=0;i<=24;i++){const[a,b]=E(PI+i/24*PI);i?x.lineTo(a,b-wh):x.moveTo(a,b-wh)}for(let i=24;i>=0;i--){const[a,b]=E(PI+i/24*PI);x.lineTo(a,b)}x.closePath();x.fillStyle='#c2b699';x.fill();inkS(x,ink,.6);
    const TW=[3.55,4.25,5.0,5.75];for(const t of TW){const[a,b]=E(t);tower(x,a,b,.13,.22,'#7d3a28',ink)}
    const items=L.items.slice().sort((a,b)=>a.y-b.y),ch=L.church;let chDone=false;
    for(const o of items){if(!chDone&&ch&&o.y>ch.y){church(x,cx+ch.x,cy+ch.y,ink,lordCol(p));chDone=true}house(x,cx+o.x,cy+o.y,o.w,.085,ROOF[o.roof],WALL[o.wall],o.g,ink,k)}
    if(!chDone&&ch)church(x,cx+ch.x,cy+ch.y,ink,lordCol(p));
    /* the front wall: outer face, then crenels */
    x.beginPath();for(let i=0;i<=24;i++){const[a,b]=E(i/24*PI);i?x.lineTo(a,b-wh):x.moveTo(a,b-wh)}for(let i=24;i>=0;i--){const[a,b]=E(i/24*PI);x.lineTo(a,b+.01)}x.closePath();x.fillStyle='#d9cfb5';x.fill();
    x.save();x.clip();x.fillStyle='rgba(80,64,60,.2)';x.fillRect(cx,cy-ry-1,rx*2,ry*3);x.restore();inkS(x,ink,.8);
    if(k>=36){x.beginPath();for(let i=1;i<24;i++){const[a,b]=E(i/24*PI);x.moveTo(a,b-wh);x.lineTo(a,b-wh-.035)}x.strokeStyle=rgba(INK,.55);x.lineWidth=ink*1.6;x.stroke()}
    for(const t of[.25,1.0,2.15,2.9]){const[a,b]=E(t);tower(x,a,b+.01,.15,.26,'#8c3b2a',ink)}
    const[gx,gy]=E(PI/2);x.fillStyle='#2b211c';x.beginPath();x.moveTo(gx-.07,gy+.01);x.lineTo(gx-.07,gy-.06);x.arc(gx,gy-.06,.07,PI,0);x.lineTo(gx+.07,gy+.01);x.fill();
    tower(x,gx-.13,gy+.02,.11,.2,'#8c3b2a',ink);tower(x,gx+.13,gy+.02,.11,.2,'#8c3b2a',ink,lordCol(p))}
  else if(p.kind==='village'){x.fillStyle='rgba(176,142,94,.38)';x.beginPath();x.ellipse(cx,cy+.02,.62,.4,0,0,7);x.fill();
    const t=L.tree;if(t)tree(x,{x:cx+t.x,y:cy+t.y+.12,r:.13,v:1},k,ink,0);
    for(const o of L.items.slice().sort((a,b)=>a.y-b.y))house(x,cx+o.x,cy+o.y,o.w,.08,THATCH[o.roof],WALL[0],o.g,ink,k,1);
    const hy=L.hay;if(hy){x.beginPath();x.ellipse(cx+hy.x,cy+hy.y-.04,.06,.06,0,PI,0);x.lineTo(cx+hy.x+.06,cy+hy.y);x.lineTo(cx+hy.x-.06,cy+hy.y);x.closePath();x.fillStyle='#d3b264';x.fill();inkS(x,ink,.6)}}
  else if(p.kind==='castle'){const col=lordCol(p);
    const mound=new Path2D();mound.moveTo(cx-1.05,cy+.28);mound.bezierCurveTo(cx-.9,cy+.05,cx-.75,cy-.14,cx-.55,cy-.16);mound.lineTo(cx+.55,cy-.16);mound.bezierCurveTo(cx+.75,cy-.14,cx+.9,cy+.05,cx+1.05,cy+.28);mound.closePath();
    x.fillStyle='#b8a172';x.fill(mound);x.save();x.clip(mound);x.fillStyle='rgba(120,98,64,.55)';x.fillRect(cx+.15,cy-.3,1.2,.7);x.restore();inkS(x,ink,0);x.strokeStyle=rgba(INK,.7);x.lineWidth=ink;x.stroke(mound);
    if(k>=30){x.strokeStyle='rgba(60,44,26,.35)';x.beginPath();for(let i=0;i<5;i++){const t=i/5;x.moveTo(cx+.55+t*.4,cy-.14+t*.32);x.lineTo(cx+.6+t*.4,cy+.04+t*.3);x.moveTo(cx-.55-t*.4,cy-.14+t*.32);x.lineTo(cx-.53-t*.4,cy+.0+t*.3)}x.stroke()}
    tower(x,cx-.42,cy-.33,.15,.3,'#59616b',ink);tower(x,cx+.42,cy-.33,.15,.3,'#59616b',ink);
    /* the keep */
    x.beginPath();x.rect(cx-.22,cy-.82,.44,.56);x.fillStyle='#d4cab0';x.fill();x.fillStyle='rgba(80,64,60,.22)';x.fillRect(cx+.02,cy-.82,.2,.56);inkS(x,ink,.8);
    x.fillStyle='#d4cab0';for(let i=0;i<5;i++){x.beginPath();x.rect(cx-.22+i*.1,cy-.87,.05,.05);x.fill();inkS(x,ink,.6)}
    if(k>=40){x.fillStyle='#2b211c';x.fillRect(cx-.1,cy-.66,.025,.07);x.fillRect(cx+.07,cy-.66,.025,.07)}banner(x,cx,cy-.87,col,ink);
    /* the curtain wall */
    x.beginPath();x.rect(cx-.5,cy-.36,1,.22);x.fillStyle='#ddd3b9';x.fill();x.fillStyle='rgba(80,64,60,.2)';x.fillRect(cx+.1,cy-.36,.4,.22);inkS(x,ink,.8);
    x.fillStyle='#ddd3b9';for(let i=0;i<10;i++){x.beginPath();x.rect(cx-.5+i*.1+.02,cy-.4,.05,.04);x.fill();inkS(x,ink,.55)}
    x.fillStyle='#2b211c';x.beginPath();x.moveTo(cx-.065,cy-.14);x.lineTo(cx-.065,cy-.22);x.arc(cx,cy-.22,.065,PI,0);x.lineTo(cx+.065,cy-.14);x.fill();
    tower(x,cx-.52,cy-.12,.18,.36,'#59616b',ink);tower(x,cx+.52,cy-.12,.18,.36,'#59616b',ink)}
  else if(p.kind==='camp'){const b=burned(p);x.fillStyle=b?'rgba(70,60,52,.45)':'rgba(120,96,62,.42)';x.beginPath();x.ellipse(cx,cy,.5,.32,0,0,7);x.fill();
    x.strokeStyle='#5d4630';x.lineWidth=Math.max(ink,.018);x.beginPath();for(let i=0;i<=14;i++){const a=PI+.25+i/14*(PI-.5),sx=cx+Math.cos(a)*.48,sy=cy+Math.sin(a)*.3;if(b&&i%3===1)continue;x.moveTo(sx,sy);x.lineTo(sx+.005,sy-(b?.05:.11))}x.stroke();
    for(const o of L.items){const tx=cx+o.x,ty=cy+o.y;x.beginPath();if(b){x.moveTo(tx-o.w/2,ty);x.lineTo(tx-o.w*.1,ty-.06);x.lineTo(tx+o.w/2,ty);x.closePath();x.fillStyle='#3d332c';x.fill();inkS(x,ink,.7);continue}
      x.moveTo(tx-o.w/2,ty);x.lineTo(tx,ty-o.w*.78);x.lineTo(tx+o.w/2,ty);x.closePath();x.fillStyle=['#8d7556','#9b8160','#7a6a52'][o.c];x.fill();x.save();x.clip();x.fillStyle='rgba(40,30,20,.2)';x.fillRect(tx,ty-.3,.3,.3);x.restore();inkS(x,ink,.8);
      x.beginPath();x.moveTo(tx,ty-o.w*.78);x.lineTo(tx-.03,ty);x.lineTo(tx+.03,ty);x.closePath();x.fillStyle='#2b211c';x.fill()}
    const fx=cx+.05,fy=cy+.13;
    if(!b){x.fillStyle='rgba(233,169,58,.35)';x.beginPath();x.arc(fx,fy-.02,.1,0,7);x.fill();x.fillStyle='#d8662a';x.beginPath();x.moveTo(fx-.04,fy);x.quadraticCurveTo(fx-.03,fy-.07,fx,fy-.1);x.quadraticCurveTo(fx+.03,fy-.07,fx+.04,fy);x.closePath();x.fill();
      x.fillStyle='#f0c050';x.beginPath();x.moveTo(fx-.018,fy);x.quadraticCurveTo(fx,fy-.06,fx+.018,fy);x.fill();
      x.strokeStyle='#3a2c22';x.lineWidth=Math.max(ink,.012);x.beginPath();x.moveTo(cx-.36,cy+.05);x.lineTo(cx-.36,cy-.42);x.stroke();
      x.beginPath();x.moveTo(cx-.36,cy-.42);x.lineTo(cx-.2,cy-.4);x.lineTo(cx-.24,cy-.36);x.lineTo(cx-.19,cy-.31);x.lineTo(cx-.36,cy-.33);x.closePath();x.fillStyle='#2a2320';x.fill();x.fillStyle='#8c2a1c';x.fillRect(cx-.34,cy-.385,.12,.02)}
    x.strokeStyle=b?'rgba(70,64,60,.4)':'rgba(110,104,96,.35)';x.lineWidth=.035;x.beginPath();x.moveTo(fx,fy-.08);x.bezierCurveTo(fx+.08,fy-.25,fx-.08,fy-.35,fx+.04,fy-.55);x.stroke()}
  x.restore()}
function church(x,cx,by,ink,col){x.beginPath();x.rect(cx-.13,by-.13,.26,.13);x.fillStyle='#e3d6b6';x.fill();x.fillStyle='rgba(80,64,60,.2)';x.fillRect(cx+.02,by-.13,.11,.13);inkS(x,ink,.75);
  x.beginPath();x.moveTo(cx-.14,by-.13);x.lineTo(cx-.08,by-.21);x.lineTo(cx+.14,by-.21);x.lineTo(cx+.15,by-.13);x.closePath();x.fillStyle='#6d7176';x.fill();inkS(x,ink,.75);
  x.beginPath();x.rect(cx-.21,by-.32,.1,.32);x.fillStyle='#e8dcbe';x.fill();inkS(x,ink,.75);x.beginPath();x.moveTo(cx-.225,by-.32);x.lineTo(cx-.16,by-.52);x.lineTo(cx-.095,by-.32);x.closePath();x.fillStyle='#5d6268';x.fill();inkS(x,ink,.8)}

/* ---- tiles: cache, fallbacks, and a time budget for painting ---- */
const ntx=L=>Math.ceil((geo.w+2*SHEET)*LV[L]/TILE),nty=L=>Math.ceil((geo.h+2*SHEET)*LV[L]/TILE);
function getTile(L,tx,ty){const key=geoVer+'|'+L+'|'+tx+'|'+ty,c=V.tiles.get(key);if(c){V.tiles.delete(key);V.tiles.set(key,c)}return c}
function putTile(L,tx,ty,c){const key=geoVer+'|'+L+'|'+tx+'|'+ty;V.tiles.set(key,c);const max=V.cw*V.ch>600000?150:100;
  while(V.tiles.size>max){let drop=null;for(const k of V.tiles.keys()){if(!k.startsWith(geoVer+'|0|')){drop=k;break}}if(!drop)break;V.tiles.delete(drop)}}
function warmL0(){for(let ty=0;ty<nty(0);ty++)for(let tx=0;tx<ntx(0);tx++)if(!getTile(0,tx,ty))putTile(0,tx,ty,paintTile(0,tx,ty))}
/* invalidate painted tiles over a place (a camp burned or rebuilt) */
function repaintPlace(p){const r=1.6;for(const k of[...V.tiles.keys()]){const[ver,L,tx,ty]=k.split('|').map(Number);if(ver!==geoVer)continue;const tk=TILE/LV[L],x0=-SHEET+tx*tk,y0=-SHEET+ty*tk;
  if(p.x+r>x0&&p.x-r<x0+tk&&p.y+r>y0&&p.y-r<y0+tk){if(L===0)putTile(0,tx,ty,paintTile(0,tx,ty));else V.tiles.delete(k)}}V.dirty=true}

/* ---- camera ---- */
function insets(){const ph=V&&V.cw<=700;return{top:ph?118:58,bottom:ph?64:0}}
function clampCam(){const c=V.cam,g=geo;if(!g)return;const ins=insets(),vh=V.ch-ins.top-ins.bottom,sMin=Math.min(V.cw/(g.w+2*SHEET),vh/(g.h+2*SHEET))*.98;c.s=clamp(c.s,sMin,170);
  const hw=V.cw/2/c.s,hh=V.ch/2/c.s,X0=-SHEET,X1=g.w+SHEET,Y0=-SHEET-ins.top/c.s,Y1=g.h+SHEET+ins.bottom/c.s;
  c.x=X1-X0<2*hw?(X0+X1)/2:clamp(c.x,X0+hw,X1-hw);c.y=Y1-Y0<2*hh?(Y0+Y1)/2:clamp(c.y,Y0+hh,Y1-hh)}
/* put a map point in the middle of the visible part of the screen (below the top bar) */
function centerOn(x,y,setZoom){if(!V)return;if(setZoom){V.cam.s=V.cw<=700?V.cw/13:Math.max(V.cw/24,V.ch/17)}const ins=insets();V.cam.x=x;V.cam.y=y+(ins.bottom-ins.top)/2/V.cam.s;clampCam();V.dirty=true}
W.center=(x,y)=>{const s=S();if(!V||!s)return;centerOn(x??s.party.x,y??s.party.y,false)};
const toS=(wx,wy)=>[(wx-V.cam.x)*V.cam.s+V.cw/2,(wy-V.cam.y)*V.cam.s+V.ch/2];
const toW=(sx,sy)=>[(sx-V.cw/2)/V.cam.s+V.cam.x,(sy-V.ch/2)/V.cam.s+V.cam.y];
function zoomAt(sx,sy,f){const[wx,wy]=toW(sx,sy);V.cam.s*=f;clampCam();const[nx,ny]=toW(sx,sy);V.cam.x+=wx-nx;V.cam.y+=wy-ny;clampCam();V.dirty=true}

/* ---- tokens ---- */
const PCOL={me:{tunic:'#1d5263',flag:'#e9a93a',dev:'#143d4b'},bandits:{tunic:'#5a4634',flag:'#2a2320',dev:'#8c2a1c'},rival:{tunic:'#5b3a5e',flag:'#7a3f80',dev:'#e9c46a'},patrol:{tunic:'#2f4a78',flag:'#2f4a78',dev:'#e9a93a'}};
function token(c,sx,sy,sc,col,t,walk,small){const sw=walk?Math.sin(t*9)*2.2*sc:0;
  c.fillStyle='rgba(60,40,90,.35)';c.beginPath();c.ellipse(sx+3*sc,sy+1*sc,9*sc,3*sc,0,0,7);c.fill();
  c.lineCap='round';c.strokeStyle='#3b2c22';c.lineWidth=2.3*sc;c.beginPath();c.moveTo(sx-1.4*sc,sy-8*sc);c.lineTo(sx-2.6*sc+sw,sy);c.moveTo(sx+1.4*sc,sy-8*sc);c.lineTo(sx+2.6*sc-sw,sy);c.stroke();
  c.beginPath();c.moveTo(sx-4*sc,sy-17*sc);c.lineTo(sx+4*sc,sy-17*sc);c.lineTo(sx+5*sc,sy-7*sc);c.lineTo(sx-5*sc,sy-7*sc);c.closePath();c.fillStyle=col.tunic;c.fill();c.strokeStyle=INK;c.lineWidth=1.1*sc;c.stroke();
  c.fillStyle='#e2b98f';c.beginPath();c.arc(sx,sy-20.5*sc,3.3*sc,0,7);c.fill();c.stroke();
  if(small)return;
  const px=sx+6*sc,top=sy-36*sc;c.strokeStyle='#4a3524';c.lineWidth=1.7*sc;c.beginPath();c.moveTo(px,sy+1.5*sc);c.lineTo(px,top);c.stroke();
  c.strokeStyle=INK;c.lineWidth=1.6*sc;c.beginPath();c.moveTo(sx+3.2*sc,sy-15*sc);c.lineTo(px,sy-14*sc);c.stroke();
  const n=7,fw=15*sc,fh=10*sc,wv=i=>Math.sin(t*5-i*.9)*1.4*sc*(i/n);c.beginPath();c.moveTo(px,top);for(let i=1;i<=n;i++)c.lineTo(px+fw*i/n,top+wv(i));c.lineTo(px+fw*.82,top+fh*.5+wv(n));c.lineTo(px+fw,top+fh+wv(n));for(let i=n;i>=0;i--)c.lineTo(px+fw*i/n,top+fh+wv(i));c.closePath();
  c.fillStyle=col.flag;c.fill();c.strokeStyle=INK;c.lineWidth=1*sc;c.stroke();c.fillStyle=col.dev;c.beginPath();c.moveTo(px+3*sc,top+fh*.5+wv(2));c.lineTo(px+7*sc,top+2.5*sc+wv(4));c.lineTo(px+11*sc,top+fh*.5+wv(6));c.lineTo(px+7*sc,top+fh-2.5*sc+wv(4));c.closePath();c.fill()}
function plaque(c,sx,sy,text,fg,bg){c.font='700 11px "Alegreya Sans",sans-serif';const w=c.measureText(text).width+8;c.fillStyle=bg||'rgba(239,228,200,.92)';c.beginPath();c.roundRect?c.roundRect(sx-w/2,sy,w,15,3):c.rect(sx-w/2,sy,w,15);c.fill();
  c.strokeStyle='rgba(27,21,18,.45)';c.lineWidth=1;c.stroke();c.fillStyle=fg||INK;c.textAlign='center';c.textBaseline='middle';c.fillText(text,sx,sy+8)}

/* ---- labels ---- */
const KIND={town:'Town',village:'Village',castle:'Castle',camp:'Bandit camp'};
function labelText(c,text,sx,sy,font,fill,halo,lw){c.font=font;c.lineJoin='round';c.textAlign='center';c.textBaseline='top';c.strokeStyle=halo;c.lineWidth=lw;c.strokeText(text,sx,sy);c.fillStyle=fill;c.fillText(text,sx,sy)}
function drawLabels(c,dk){const s=V.cam.s,g=geo,st=S(),boxes=[],hit=(x0,y0,x1,y1)=>{for(const b of boxes)if(x0<b[2]&&x1>b[0]&&y0<b[3]&&y1>b[1])return true;boxes.push([x0,y0,x1,y1]);return false};
  const halo=`rgba(239,228,200,${.88-dk*.25})`,ink=dk>.5?'#24190f':INK;
  const order=st.world.places.slice().sort((a,b)=>({town:0,castle:1,village:2,camp:3}[a.kind]-{town:0,castle:1,village:2,camp:3}[b.kind]));
  for(const p of order){if((p.kind==='village'||p.kind==='camp')&&s<6.5)continue;const off={town:.72,castle:.36,village:.34,camp:.32}[p.kind]*ISC[p.kind];const[sx,sy0]=toS(p.x,p.y+off);const sy=sy0+4;
    if(sx<-100||sx>V.cw+100||sy<-30||sy>V.ch+30)continue;
    const big=p.kind==='town'?(s<10?16:19):p.kind==='castle'?(s<10?14:16):s<12?13:14;
    const font=p.kind==='town'||p.kind==='castle'?`600 ${big}px "Grenze Gotisch",Georgia,serif`:p.kind==='camp'?`italic 700 ${big}px "Alegreya Sans",sans-serif`:`500 ${big}px "Alegreya Sans",sans-serif`;
    c.font=font;const tw=c.measureText(p.name).width;if(hit(sx-tw/2-2,sy,sx+tw/2+2,sy+big+2))continue;
    labelText(c,p.name,sx,sy,font,p.kind==='camp'?(burned(p)?'#5a4a40':'#8c2a1c'):ink,halo,4)}
  /* woods, hills, marsh and the river, in faint italic */
  if(s>=6&&s<=75){c.save();if('letterSpacing'in c)c.letterSpacing='2px';const a=.62-dk*.2;
    for(const f of st.world.features||[]){if(f.kind==='river')continue;const[sx,sy]=toS(f.x,f.y);if(sx<-150||sx>V.cw+150||sy<-30||sy>V.ch+30)continue;const fs=s<14?12:13,font=`italic 500 ${fs}px "Alegreya Sans",sans-serif`;c.font=font;const tw=c.measureText(f.name).width;if(hit(sx-tw/2,sy-2,sx+tw/2,sy+fs+2))continue;
      labelText(c,f.name,sx,sy,font,`rgba(36,28,18,${a})`,`rgba(236,224,190,${a*.55})`,3)}
    c.restore();riverLabel(c,a)}}
function riverLabel(c,a){const g=geo;if(g.rl<0)return;const text=('River '+g.riverName).split(''),s=V.cam.s;c.save();c.font=`italic 600 ${s<14?13:15}px "Alegreya Sans",sans-serif`;c.fillStyle=`rgba(32,52,56,${a+.1})`;c.strokeStyle=`rgba(200,214,200,${a*.6})`;c.lineWidth=3;c.textAlign='center';c.textBaseline='middle';
  const spacing=3;let i=g.rl,carry=0;const pts=g.river,first=toS(pts[i][0],pts[i][1]);if(first[0]<-200||first[0]>V.cw+200||first[1]<-200||first[1]>V.ch+200){c.restore();return}
  const L=[];for(let j=i;j<pts.length-1&&L.length<200;j++){const[x,y]=toS(pts[j][0],pts[j][1]);L.push([x,y])}
  /* walk the river on screen and set one letter at a time; flip so the text never reads upside down */
  const ang=Math.atan2(L[L.length>20?20:L.length-1][1]-L[0][1],L[L.length>20?20:L.length-1][0]-L[0][0]),flip=Math.abs(ang)>PI/2;if(flip)L.reverse();
  let li=0,pos=0;const at=d=>{while(li<L.length-1){const seg=hyp(L[li+1][0]-L[li][0],L[li+1][1]-L[li][1]);if(pos+seg>=d){const t=(d-pos)/seg;return[lerp(L[li][0],L[li+1][0],t),lerp(L[li][1],L[li+1][1],t),Math.atan2(L[li+1][1]-L[li][1],L[li+1][0]-L[li][0])]}pos+=seg;li++}return null};
  let d=12+carry;const off=-((g.river[i][2]||.3)*s/2+9);for(const ch of text){const w=c.measureText(ch).width;const p=at(d+w/2);if(!p)break;c.save();c.translate(p[0]+Math.sin(p[2])*-off,p[1]-Math.cos(p[2])*-off);c.rotate(p[2]);c.strokeText(ch,0,0);c.fillText(ch,0,0);c.restore();d+=w+spacing}
  c.restore()}

/* ---- hover card ---- */
function card(c,sx,sy,lines){c.save();const pad=9;let w=0;const fonts=['700 16px "Alegreya Sans",sans-serif','500 14px "Alegreya Sans",sans-serif','italic 500 14px "Alegreya Sans",sans-serif'];
  lines.forEach((l,i)=>{c.font=fonts[Math.min(i,2)];w=Math.max(w,c.measureText(l).width)});w+=pad*2;const hgt=pad*2+18+(lines.length-1)*18,ins=insets();
  let x=sx+16,y=sy+14;if(x+w>V.cw-6)x=sx-w-16;if(y+hgt>V.ch-ins.bottom-6)y=sy-hgt-14;y=Math.max(ins.top+6,y);x=Math.max(6,x);
  c.fillStyle='rgba(0,0,0,.25)';c.fillRect(x+3,y+4,w,hgt);c.fillStyle='#efe4c8';c.fillRect(x,y,w,hgt);c.strokeStyle='rgba(27,21,18,.45)';c.lineWidth=1;c.strokeRect(x+.5,y+.5,w-1,hgt-1);
  c.textAlign='left';c.textBaseline='top';lines.forEach((l,i)=>{c.font=fonts[Math.min(i,2)];c.fillStyle=i===0?INK:i===1?'#3d3128':'#6b5a48';c.fillText(l,x+pad,y+pad+(i?2:0)+i*18)});c.restore()}
const fmtH=h=>{if(h==null)return'';if(h<.75)return'less than an hour';if(h<20)return`about ${Math.round(h)} hour${Math.round(h)===1?'':'s'}`;const d=Math.floor(h/24),r=Math.round(h-d*24);return d?`about ${d} day${d>1?'s':''}${r>=2?' '+r+' hours':''}`:`about ${Math.round(h)} hours`};
function hoverLines(hv){const s=S();if(hv.me){const P=s.party;const at=W.at();return['Your company',`${Camp.alive().length} men · ${W.speed().toFixed(1)} km an hour on a road`,P.moving?'Click your banner to stop.':at?`At ${at.name}. Click your banner to go in.`:mv.waiting>0?'Waiting.':'Click the map to ride.']}
  if(hv.place){const p=hv.place,L=s.world.lords&&s.world.lords.find(l=>l.id===p.lord);let sub=KIND[p.kind]||'';if(p.kind==='castle'&&L)sub=`Castle of ${L.name}`;else if(L)sub+=` · held by ${L.name}`;if(p.trade)sub+=` · ${p.trade}`;
    if(p.kind==='camp'&&burned(p))sub='A burned-out bandit camp';
    const key=p.id+'|'+s.party.x.toFixed(2)+','+s.party.y.toFixed(2);if(V.etaKey!==key){V.etaKey=key;V.etaVal=W.eta(p.id)}
    return[p.name,sub,s.party.at===p.id?'You are here. Click to go in.':V.etaVal==null?'No way there.':`${fmtH(V.etaVal)} away`]}
  if(hv.party){const p=hv.party,n=(p.men||[]).length,A=Camp.AI;let cmp='';if(A&&A.strength){const a=A.strength(p.men),b=A.playerStrength?A.playerStrength():A.strength(Camp.ready().map(m=>m.roll));cmp=a>b*1.25?'They look stronger than you.':a<b*.8?'They look weaker than you.':'An even match, by the look of them.'}
    const kind=p.kind==='bandits'?'Bandits':p.kind==='rival'?'A rival company':p.kind==='patrol'?'A patrol':'A party';return[cap(p.name||kind),`${kind} · about ${n} men`,cmp||'Click to ride at them.']}
  return null}
const cap=s=>s?s[0].toUpperCase()+s.slice(1):s;

/* ---- hit testing (screen px) ---- */
const RAD={town:1.15*ISC.town,village:.6*ISC.village,castle:.85*ISC.castle,camp:.5*ISC.camp};
function hitTest(sx,sy){const s=S();if(!s||!geo)return null;const P=s.party,sc=tokScale();
  const[mx,my]=toS(P.x,P.y);if(hyp(sx-mx-2*sc,sy-my+16*sc)<16*sc+4)return{me:true};
  for(const p of s.world.parties||[]){if(!W.visible(p))continue;const[x,y]=toS(p.x,p.y);if(hyp(sx-x,sy-y+12*sc)<15*sc+4)return{party:p}}
  let best=null,bd=1e9;for(const p of s.world.places){const[x,y]=toS(p.x,p.y-RAD[p.kind]*.25),r=Math.max(18,RAD[p.kind]*V.cam.s*.95),d=hyp(sx-x,sy-y);if(d<r&&d<bd){bd=d;best=p}}
  return best?{place:best}:null}
const tokScale=()=>clamp(V.cam.s/40,.8,1.35);

/* ---- drawing a frame ---- */
function draw(t){const{ctx:c,cv,dpr}=V,cw=V.cw,ch=V.ch,s=V.cam.s,st=S(),g=geo;
  c.setTransform(1,0,0,1,0,0);c.fillStyle='#143d4b';c.fillRect(0,0,cv.width,cv.height);
  if(!st||!g)return;
  c.setTransform(dpr,0,0,dpr,0,0);
  {const[a,b]=toS(-SHEET,-SHEET),[e,f]=toS(g.w+SHEET,g.h+SHEET);c.fillStyle='rgba(0,0,0,.32)';c.fillRect(a+5,b+7,e-a,f-b);c.fillStyle='#e6d9b8';c.fillRect(a,b,e-a,f-b)}
  /* tiles */
  const ds=s*dpr;let L=0;while(L<LV.length-1&&LV[L]<ds*.9)L++;const tk=TILE/LV[L],[wx0,wy0]=toW(0,0),[wx1,wy1]=toW(cw,ch);
  const tx0=Math.max(0,Math.floor((wx0+SHEET)/tk)),tx1=Math.min(ntx(L)-1,Math.floor((wx1+SHEET)/tk)),ty0=Math.max(0,Math.floor((wy0+SHEET)/tk)),ty1=Math.min(nty(L)-1,Math.floor((wy1+SHEET)/tk));
  c.setTransform(1,0,0,1,0,0);c.imageSmoothingEnabled=true;const want=[];
  const dX=wx=>Math.round(((wx-V.cam.x)*s+cw/2)*dpr),dY=wy=>Math.round(((wy-V.cam.y)*s+ch/2)*dpr);
  for(let ty=ty0;ty<=ty1;ty++)for(let tx=tx0;tx<=tx1;tx++){const x0=dX(-SHEET+tx*tk),x1=dX(-SHEET+(tx+1)*tk),y0=dY(-SHEET+ty*tk),y1=dY(-SHEET+(ty+1)*tk);const tile=getTile(L,tx,ty);
    if(tile){c.drawImage(tile,x0,y0,x1-x0,y1-y0);continue}want.push([L,tx,ty,hyp(tx+.5-(V.cam.x+SHEET)/tk,ty+.5-(V.cam.y+SHEET)/tk)]);
    for(let l=L-1;l>=0;l--){const tl=TILE/LV[l],px=Math.floor(tx*tk/tl),py=Math.floor(ty*tk/tl),pt=getTile(l,px,py);if(!pt)continue;const k2=LV[l],sx=(tx*tk-px*tl)*k2,sy=(ty*tk-py*tl)*k2,sw=tk*k2;c.drawImage(pt,sx,sy,sw,sw,x0,y0,x1-x0,y1-y0);break}}
  V.want=want.sort((a,b)=>a[3]-b[3]);
  c.setTransform(dpr,0,0,dpr,0,0);
  /* paper grain */
  if(V.grain){c.save();c.globalCompositeOperation='multiply';c.globalAlpha=.55;const m=new DOMMatrix();const[gx,gy]=toS(0,0);m.translateSelf(((gx%512)+512)%512,((gy%512)+512)%512);V.grain.setTransform(m);c.fillStyle=V.grain;c.fillRect(0,0,cw,ch);c.restore()}
  const P=st.party,dk=dark(Camp.hourOfDay()),sc=tokScale();
  /* hover ring and destination */
  const hv=V.hover;if(hv&&hv.place){const p=hv.place,[x,y]=toS(p.x,p.y-RAD[p.kind]*.15),r=Math.max(16,RAD[p.kind]*s*1.15);c.strokeStyle='rgba(233,169,58,.9)';c.lineWidth=2.5;c.setLineDash([7,5]);c.beginPath();c.ellipse(x,y,r,r*.72,0,0,7);c.stroke();c.setLineDash([])}
  if(P.path&&P.path.length&&(P.moving||P.paused)){c.save();c.strokeStyle='rgba(27,21,18,.62)';c.lineWidth=2.6;c.setLineDash([.5,7]);c.lineCap='round';c.beginPath();const[a,b]=toS(P.x,P.y);c.moveTo(a,b);for(const q of P.path){const[x,y]=toS(q[0],q[1]);c.lineTo(x,y)}c.stroke();c.restore();
    const e=P.path[P.path.length-1],[ex,ey]=toS(e[0],e[1]);if(!(P.goal&&P.goal.kind==='place')){c.strokeStyle='#8c2a1c';c.lineWidth=2.5;c.beginPath();c.moveTo(ex-5,ey-5);c.lineTo(ex+5,ey+5);c.moveTo(ex+5,ey-5);c.lineTo(ex-5,ey+5);c.stroke()}
    if(V.etaT==null||t-V.etaT>400){V.etaT=t;V.etaTxt=fmtH(W.pathHours([[P.x,P.y],...P.path]))}if(V.etaTxt)plaque(c,ex,ey+(P.goal&&P.goal.kind==='place'?6:9),V.etaTxt.replace('about ','~').replace(' hours',' h').replace(' hour',' h').replace('less than an hour','<1 h'))}
  for(const r of V.ripples){const a=(t-r.t)/550;if(a>1)continue;const[x,y]=toS(r.x,r.y);c.strokeStyle=`rgba(233,169,58,${1-a})`;c.lineWidth=2.5;c.beginPath();c.ellipse(x,y,6+a*22,(6+a*22)*.6,0,0,7);c.stroke()}
  V.ripples=V.ripples.filter(r=>t-r.t<550);
  /* parties, back to front */
  const list=[];const sight=W.sight();
  for(const p of st.world.parties||[]){if(!p||p.x==null)continue;const d=hyp(p.x-P.x,p.y-P.y);if(d>sight)continue;const prev=V.last.get(p.id),walk=prev&&hyp(prev[0]-p.x,prev[1]-p.y)>1e-4;V.last.set(p.id,[p.x,p.y,walk?t:(prev?prev[2]:0)]);
    list.push({p,y:p.y,a:clamp((sight-d)/1.2,0,1),walk:walk||(prev&&t-prev[2]<200)})}
  list.push({me:true,y:P.y,a:1,walk:P.moving&&!Camp.paused});list.sort((a,b)=>a.y-b.y);
  for(const o of list){if(o.me){const[x,y]=toS(P.x,P.y);if(mv.waiting>0||(!P.moving&&dk>.5&&!P.at)){c.fillStyle='rgba(240,170,60,.5)';c.beginPath();c.arc(x+12*sc,y-1,4*sc,0,7);c.fill()}
      token(c,x,y,sc,PCOL.me,t/1000,o.walk);if(V.hover&&V.hover.me||s<9)plaque(c,x,y+5*sc,`${Camp.alive().length}`,'#efe4c8','rgba(20,61,75,.92)')}
    else{const p=o.p,on=st.world.places.find(q=>hyp(q.x-p.x,q.y-p.y)<.45),[x,y]=on?toS(2*on.x-(on.gx??on.x),on.gy??on.y):toS(p.x,p.y),col=p.color?{tunic:p.color,flag:p.color,dev:p.color2||'#efe4c8'}:PCOL[p.kind]||PCOL.bandits,n=(p.men||[]).length;c.globalAlpha=o.a;
      if(n>=6)token(c,x-7*sc,y-3*sc,sc*.85,col,t/1000+1.3,o.walk,true);token(c,x,y,sc,col,t/1000+(p.id.length*.7),o.walk);
      plaque(c,x,y+5*sc,String(n),p.kind==='bandits'?'#efe4c8':INK,p.kind==='bandits'?'rgba(120,32,22,.92)':'rgba(239,228,200,.92)');c.globalAlpha=1}}
  /* day and night: one multiply pass, lighter around your company; lamps in settlements */
  const warm=Math.max(0,1-Math.abs(Camp.hourOfDay()-6.2)/1.6)+Math.max(0,1-Math.abs(Camp.hourOfDay()-19.2)/1.8);
  if(dk>.01||warm>.01){const mix=(a,b,t)=>a.map((v,i)=>Math.round(lerp(v,b[i],t)));let far=mix([255,255,255],[62,76,128],.6*dk);far=mix(far,[255,204,150],.32*warm);let near=mix([255,255,255],[62,76,128],.28*dk);near=mix(near,[255,214,165],.25*warm);
    const[px,py]=toS(P.x,P.y),R=sight*s,gr=c.createRadialGradient(px,py,R*.15,px,py,R*1.05);gr.addColorStop(0,`rgb(${near})`);gr.addColorStop(1,`rgb(${far})`);c.save();c.globalCompositeOperation='multiply';c.fillStyle=gr;c.fillRect(0,0,cw,ch);c.restore();
    if(dk>.05){c.save();c.globalCompositeOperation='lighter';for(const p of st.world.places){if(p.kind==='camp'&&burned(p))continue;const[x,y]=toS(p.x,p.y-.1),r=({town:1.6,village:.8,castle:1.1,camp:.5})[p.kind]*s*(1+.04*Math.sin(t/180+p.x));if(x<-r||x>cw+r||y<-r||y>ch+r)continue;
      const gg=c.createRadialGradient(x,y,0,x,y,r);gg.addColorStop(0,`rgba(255,170,70,${.32*dk})`);gg.addColorStop(1,'rgba(255,170,70,0)');c.fillStyle=gg;c.fillRect(x-r,y-r,r*2,r*2)}c.restore()}}
  drawLabels(c,dk);
  if(mv.msgT>0&&mv.msg){const ins=insets();c.save();c.globalAlpha=clamp(mv.msgT,0,1);plaque(c,cw/2,ins.top+14,mv.msg);c.restore()}
  if(V.hover&&V.mouse){const l=hoverLines(V.hover);if(l)card(c,V.mouse[0],V.mouse[1],l)}}

/* ---- the loop ---- */
function busyPaint(){if(!V.want||!V.want.length)return false;const t0=performance.now(),budget=V.cw*V.ch>600000?9:6;let n=0;
  while(V.want.length&&(n===0||performance.now()-t0<budget)){const[L,tx,ty]=V.want.shift();if(!getTile(L,tx,ty)){putTile(L,tx,ty,paintTile(L,tx,ty));n++}}if(n)V.dirty=true;return true}
function hidden(){return!!(V&&(V.host.hidden||V.host.offsetParent===null&&getComputedStyle(V.host).display==='none'))}
function loop(t){requestAnimationFrame(loop);const dt=Math.min(.1,(t-(V.lt||t))/1000);V.lt=t;const st=S();
  if(!st||!st.world){if(V.shown){V.shown=false;draw(t)}return}if(!ensureGeo())return;
  if(hidden()){V.wasHidden=true;return}if(V.wasHidden){V.wasHidden=false;resize()}
  if(V.need){V.need=false;warmL0();V.shown=true;V.dirty=true}
  step(dt);
  const P=st.party;if(P.moving&&!Camp.paused&&t-V.userPan>2500){const ins=insets(),[x,y]=toS(P.x,P.y),bx=V.cw*.22,top=ins.top+(V.ch-ins.top-ins.bottom)*.25,bot=V.ch-ins.bottom-(V.ch-ins.top-ins.bottom)*.25,cx=V.cw/2,k=Math.min(1,dt*2.5);
    let mx=0,my=0;if(x<cx-bx)mx=x-(cx-bx);else if(x>cx+bx)mx=x-(cx+bx);if(y<top)my=y-top;else if(y>bot)my=y-bot;if(mx||my){V.cam.x+=mx/V.cam.s*k;V.cam.y+=my/V.cam.s*k;clampCam()}}
  for(const p of st.world.places)if(p.kind==='camp'){const b=burned(p);if(V.burn.get(p.id)!==b){if(V.burn.has(p.id))repaintPlace(p);V.burn.set(p.id,b)}}
  const busy=P.moving||mv.waiting>0||V.ripples.length||V.drag||mv.msgT>0;
  if(V.dirty||busy||t-V.lastDraw>70){draw(t);V.lastDraw=t;V.dirty=false}
  busyPaint()}

function resize(){const r=V.host.getBoundingClientRect(),dpr=Math.min(2,G.devicePixelRatio||1);V.dpr=dpr;V.cw=Math.max(1,r.width);V.ch=Math.max(1,r.height);V.cv.width=Math.round(V.cw*dpr);V.cv.height=Math.round(V.ch*dpr);if(geo)clampCam();V.dirty=true}
function mount(){if(V||!HAS_DOM)return V;const host=document.getElementById('world');if(!host)return null;
  const cv=document.createElement('canvas');cv.setAttribute('aria-label','The map. Click or tap to ride; drag to look around; scroll or pinch to zoom.');cv.tabIndex=0;
  cv.style.cssText='position:absolute;left:0;top:0;width:100%;height:100%;display:block;touch-action:none;cursor:pointer;outline:none;-webkit-tap-highlight-color:transparent;user-select:none';host.style.background='#143d4b';host.appendChild(cv);
  V={host,cv,ctx:cv.getContext('2d'),dpr:1,cw:1,ch:1,cam:{x:40,y:27,s:20},tiles:new Map(),want:[],dirty:true,lastDraw:0,hover:null,mouse:null,ptrs:new Map(),drag:null,userPan:-1e9,ripples:[],grain:null,last:new Map(),burn:new Map(),need:true,shown:false};
  resize();addEventListener('resize',resize);if(G.ResizeObserver)new ResizeObserver(resize).observe(host);
  const img=new Image();img.onload=()=>{try{V.grain=V.ctx.createPattern(img,'repeat');V.dirty=true}catch(e){}};img.src='a/paper.webp';
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{V.dirty=true});
  const pos=e=>{const r=cv.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
  cv.addEventListener('pointerdown',e=>{if(e.button>0&&e.pointerType==='mouse')return;try{cv.setPointerCapture(e.pointerId)}catch(_){}const[x,y]=pos(e);V.ptrs.set(e.pointerId,{x,y});
    if(V.ptrs.size===1)V.drag={x0:x,y0:y,x,y,moved:false,t0:performance.now(),touch:e.pointerType!=='mouse'};else if(V.ptrs.size===2){const[a,b]=[...V.ptrs.values()];V.drag={pinch:true,d:hyp(a.x-b.x,a.y-b.y),mx:(a.x+b.x)/2,my:(a.y+b.y)/2,moved:true}}});
  cv.addEventListener('pointermove',e=>{const[x,y]=pos(e);if(e.pointerType==='mouse'){V.mouse=[x,y];const h=V.drag&&V.drag.moved?null:hitTest(x,y);const key=h?(h.me?'me':h.place?h.place.id:h.party.id):'';if(key!==(V.hkey||'')){V.hkey=key;V.hover=h;V.dirty=true}else if(h){V.hover=h;V.dirty=true}cv.style.cursor=V.drag&&V.drag.moved?'grabbing':'pointer'}
    const p=V.ptrs.get(e.pointerId);if(!p)return;p.x=x;p.y=y;const D=V.drag;if(!D)return;
    if(D.pinch&&V.ptrs.size>=2){const[a,b]=[...V.ptrs.values()],d=hyp(a.x-b.x,a.y-b.y),mx=(a.x+b.x)/2,my=(a.y+b.y)/2;V.cam.x-=(mx-D.mx)/V.cam.s;V.cam.y-=(my-D.my)/V.cam.s;if(D.d>10)zoomAt(mx,my,d/D.d);D.d=d;D.mx=mx;D.my=my;V.userPan=performance.now();V.dirty=true;return}
    if(!D.moved&&hyp(x-D.x0,y-D.y0)>(D.touch?10:5))D.moved=true;if(D.moved){V.cam.x-=(x-D.x)/V.cam.s;V.cam.y-=(y-D.y)/V.cam.s;clampCam();V.userPan=performance.now();V.dirty=true}D.x=x;D.y=y});
  const up=e=>{const D=V.drag;V.ptrs.delete(e.pointerId);if(!D)return;if(D.pinch){if(V.ptrs.size===0)V.drag=null;else{const[a]=[...V.ptrs.values()];V.drag={x0:a.x,y0:a.y,x:a.x,y:a.y,moved:true}}return}
    V.drag=null;if(e.type==='pointerup'&&!D.moved&&performance.now()-D.t0<900)click(D.x0,D.y0);cv.style.cursor='pointer'};
  cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);cv.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'){V.hover=null;V.hkey='';V.mouse=null;V.dirty=true}});
  cv.addEventListener('wheel',e=>{e.preventDefault();const[x,y]=pos(e);zoomAt(x,y,Math.exp(-clamp(e.deltaY*(e.deltaMode?40:1),-200,200)*.0017));V.userPan=performance.now()},{passive:false});
  cv.addEventListener('contextmenu',e=>e.preventDefault());
  addEventListener('keydown',e=>{const tg=e.target;if(tg&&(/INPUT|TEXTAREA|SELECT|BUTTON/.test(tg.tagName)||tg.isContentEditable))return;if(hidden()||Camp.paused||!S())return;
    const k=e.key,pan=80/V.cam.s;if(k==='+'||k==='=')zoomAt(V.cw/2,V.ch/2,1.25);else if(k==='-'||k==='_')zoomAt(V.cw/2,V.ch/2,.8);
    else if(k==='ArrowLeft')V.cam.x-=pan;else if(k==='ArrowRight')V.cam.x+=pan;else if(k==='ArrowUp')V.cam.y-=pan;else if(k==='ArrowDown')V.cam.y+=pan;
    else if(k===' '){const P=S().party;if(P.moving)W.stop();else if(P.paused||P.goal)W.resume();else W.center()}else if(k==='Home')W.center();else return;e.preventDefault();V.userPan=performance.now();clampCam();V.dirty=true});
  requestAnimationFrame(loop);return V}
function click(sx,sy){const s=S();if(!s||s.over||Camp.paused||!geo)return;const h=hitTest(sx,sy),[wx,wy]=toW(sx,sy);V.ripples.push({x:wx,y:wy,t:performance.now()});V.dirty=true;
  if(h&&h.me){const P=s.party;if(P.moving)W.stop();else if(P.at)W.goTo(P.at);else if(mv.waiting>0)mv.waiting=0;return}
  if(h&&h.place){W.goTo(h.place.id);return}if(h&&h.party){W.chase(h.party.id);return}W.moveTo(wx,wy)}

/* show the map (towns calls this after a new game or continue; also on 'new' and 'load') */
W.show=()=>{if(!HAS_DOM)return;mount();if(!V||!S()||!S().world)return;ensureGeo();V.need=true;const P=S().party;centerOn(P.x,P.y,true);V.dirty=true};
W.redraw=()=>{if(V)V.dirty=true};
/* paint every tile the view needs now (tests and screenshots) */
W.flush=()=>{if(!V||!geo)return;if(V.need){V.need=false;warmL0()}for(let i=0;i<4;i++){draw(performance.now());while(V.want&&V.want.length){const[L,tx,ty]=V.want.shift();if(!getTile(L,tx,ty))putTile(L,tx,ty,paintTile(L,tx,ty))}}draw(performance.now())};
W._view=()=>V;W._geo=()=>geo;W._mv=mv;W.T=T;

Camp.on('new',()=>{mv.sup.clear();mv.waiting=0;if(HAS_DOM)W.show()});
Camp.on('load',()=>{const s=S();mv.sup.clear();mv.waiting=0;if(s&&s.party){s.party.moving=false;s.party.paused=!!(s.party.path&&s.party.path.length)}if(s&&s.world&&s.world.gen!==W.GEN)W.generate(s.world.seed||s.seed,true);else ensureGeo();if(HAS_DOM)W.show()});
for(const ev of['roster','place','week','day'])Camp.on(ev,()=>{if(V)V.dirty=true});
/* after a fight: travel stays stopped until you click; if a flee pushed the party into the river or off the map, step back onto dry land */
Camp.on('battleEnd',()=>{const s=S();if(!s||!s.party||!ensureGeo())return;const P=s.party;P.moving=false;
  if(!(W.speedAt(P.x,P.y)>0)){const j=nearestOpen(geo.ci(P.x,P.y));if(j>=0){P.x=(j%geo.gw+.5)*CELL;P.y=(Math.floor(j/geo.gw)+.5)*CELL}}
  if(P.path&&P.path.length&&P.goal)P.paused=true;else{P.path=[];P.paused=false}if(V){V.dirty=true;V.wasHidden=true}});
if(HAS_DOM){if(document.readyState==='loading')addEventListener('DOMContentLoaded',()=>mount());else mount()}
})();
