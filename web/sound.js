/* sound.js: every sound is worked out here from numbers; there are no recordings.
   At the first click or key press the page fills a small bank of short sounds (metal, wood, mail, plate, flesh, falls, steps), a few takes of each.
   A blow plays two to four of them on top of each other, chosen by weapon, by what it met and by force, with a little change in pitch each time.
   Everything goes through distance (quieter, duller, to the side), a limit on how many voices sound at once, and a limiter.
   Nothing exists before a gesture. The choice of on or off is remembered. It has its own dice, so the fight's rolls never move.
   F.sound: {on, set(v), play(name,o), test(fn,secs)} (test renders offline for the checks). */
(()=>{
const F=Fight,clamp=F.clamp,PI=Math.PI,SR=32000;
let sd=7919;const rnd=()=>(sd=sd*16807%2147483647)/2147483647,rr=(a,b)=>a+(b-a)*rnd();

/* ---------------------------------------------------------------- the bank: sounds as arrays */
/* a struck bar or plate: each mode a dying sine. at: seconds, list: [hz, loudness, seconds to die] */
function ring(b,at,list,gain=1){const i0=at*SR|0;
  for(const [f,a,d] of list){if(f>SR*.45)continue;const w=2*PI*f/SR,r=Math.exp(-1/(d*SR)),c=2*r*Math.cos(w),r2=r*r,n=Math.min(b.length,i0+d*7*SR|0);
    let y1=0,y2=-Math.sin(w)*a*gain/r;for(let i=i0;i<n;i++){const y=c*y1-r2*y2;b[i]+=y;y2=y1;y1=y}}}
/* a burst of noise through a band (twice, so little hiss is left outside it). up: seconds to rise, d: seconds to die, f1: where the band has moved by the end */
function hiss(b,at,f,q,a,d,up=.001,f1=f){const i0=at*SR|0,n=Math.min(b.length-i0,(up+d*6)*SR|0);let l=0,m=0,l2=0,m2=0,k=0;
  for(let i=0;i<n;i++){if(!(i&31))k=2*Math.sin(PI*Math.min(SR/6.5,f*Math.pow(f1/f,i/n))/SR);
    const t=i/SR,x=rnd()*2-1;h=x-l-m/q;m+=k*h;l+=k*m;m2+=k*(m-l2-m2/q);l2+=k*m2;b[i0+i]+=m2*a*1.3*(t<up?t/up:Math.exp(-(t-up)/d))}}
/* a low blow: a sine that sinks */
function thud(b,at,f0,f1,a,d){const i0=at*SR|0,n=Math.min(b.length-i0,d*6*SR|0);let p=0;for(let i=0;i<n;i++){const t=i/SR;p+=2*PI*(f1+(f0-f1)*Math.exp(-t/.03))/SR;b[i0+i]+=Math.sin(p)*a*Math.min(1,t/.002)*Math.exp(-t/d)}}
const BAR=[1,2.76,5.4,8.93],jig=(x,k=.03)=>x*rr(1-k,1+k);
const bar=(f,d,a=[1,.8,.5,.25])=>BAR.flatMap((m,i)=>[[jig(f*m,.015),a[i],d/(1+i*.8)],[jig(f*m*1.009,.004),a[i]*.6,d/(1+i*.7)]]);
/* name: [takes, seconds, how to make one] */
const BANK={
  clash:[6,.75,b=>{const f=rr(820,1250);hiss(b,0,4200,1.2,1.1,.006);ring(b,0,bar(f,rr(.13,.2)));ring(b,rr(.014,.034),bar(f*rr(1.1,1.3),.06),.35);hiss(b,.004,2300,1,.4,.02);thud(b,0,260,150,.5,.02)}],
  clang:[4,.6,b=>{const f=rr(430,560);hiss(b,0,2600,1,1,.01);ring(b,0,[[f,1,.11],[f*1.58,.8,.09],[f*2.31,.7,.07],[f*3.9,.4,.05],[f*5.7,.25,.03]]);thud(b,0,210,95,1,.035)}],
  tick:[5,.2,b=>{const f=rr(1900,2900);hiss(b,0,5200,1.4,.9,.004);ring(b,0,[[f,.7,.025],[f*1.9,.4,.016],[f*.53,.5,.02]])}],
  scrape:[3,.6,b=>{const g=rr(38,60);hiss(b,0,3400,2.2,1,.12,.04,5200);for(let i=0;i<b.length;i++)b[i]*=.55+.45*Math.sin(i/SR*2*PI*g+2*Math.sin(i/SR*31));ring(b,.02,bar(rr(900,1200),.12),.1)}],
  wood:[6,.35,b=>{const f=rr(135,185);thud(b,0,f*1.5,f*.7,1,.045);ring(b,0,[[f*2.2,.8,.035],[f*3.7,.6,.024],[f*6.1,.35,.014]]);hiss(b,0,1100,.8,.9,.012);hiss(b,.003,420,.9,.5,.035)}],
  crack:[4,.6,b=>{for(let i=0,t=0;i<9;i++){hiss(b,t,rr(900,2800),1.5,rr(.5,1)*(1-i*.07),.007);ring(b,t,[[rr(280,900),.5*(1-i*.08),.02]]);t+=rr(.006,.045)*(1+i*.12)}thud(b,0,190,70,1,.06);hiss(b,.02,3000,.8,.25,.09)}],
  knock:[5,.2,b=>{const f=rr(360,470);ring(b,0,[[f,1,.022],[f*2.6,.6,.014],[f*4.4,.3,.009]]);hiss(b,0,1700,1,.5,.006)}],
  mail:[5,.32,b=>{for(let i=0;i<16;i++)ring(b,Math.pow(rnd(),1.7)*.11,[[rr(2700,7600),rr(.12,.34),rr(.008,.026)]]);hiss(b,0,3600,.8,.4,.03);hiss(b,0,520,.8,1,.025);thud(b,0,150,80,.7,.03)}],
  plate:[5,.45,b=>{const f=rr(330,430);ring(b,0,[[f,.9,.05],[f*1.83,.8,.065],[f*3.1,.6,.05],[f*4.7,.45,.035],[f*7.2,.25,.02]]);hiss(b,0,2100,.9,.8,.012);thud(b,0,180,80,1,.04)}],
  flesh:[6,.34,b=>{thud(b,0,170,62,1,.045);hiss(b,0,380,.7,1.5,.03);hiss(b,.006,950,.9,.8,.05,.012,420);for(let i=0;i<4;i++)hiss(b,rr(.02,.12),rr(700,1700),2.5,rr(.1,.3),.008)}],
  bone:[4,.2,b=>{for(let i=0,t=0;i<4;i++){hiss(b,t,rr(1300,2600),1.6,1-i*.18,.004);ring(b,t,[[rr(500,900),.5,.01]]);t+=rr(.008,.022)}hiss(b,0,300,.8,.7,.03)}],
  thump:[4,.4,b=>{thud(b,0,150,48,1.2,.075);hiss(b,0,240,.7,1.1,.035)}],
  whoosh:[5,.5,b=>{const f=rr(330,440);hiss(b,0,f,1,1,.07,.16,f*2.3);hiss(b,.02,f*2.6,.9,.16,.05,.15,f*3.6)}],
  fall:[5,.85,b=>{thud(b,0,120,44,1.3,.08);hiss(b,0,260,.7,1.1,.05);const t=rr(.08,.15);thud(b,t,130,55,.6,.05);hiss(b,t,420,.7,.5,.05);hiss(b,.03,1300,.6,.22,.11,.03);for(let i=0;i<6;i++)ring(b,rr(.01,.3),[[rr(1500,4200),rr(.04,.12),.015]])}],
  step:[8,.16,b=>{thud(b,0,120,60,.6,.018);hiss(b,0,rr(280,420),.8,1,.014,.003);hiss(b,rr(.012,.03),rr(1500,2600),.7,.3,.02,.004);hiss(b,rr(.04,.065),rr(500,800),.8,.35,.014,.003)}],
  twang:[4,.35,b=>{const f=rr(105,135);ring(b,0,[[f,1,.05],[f*2.02,.7,.035],[f*3.1,.4,.02]]);hiss(b,0,1500,.9,.5,.01);hiss(b,.01,2600,.8,.16,.07,.03,1200)}],
  thock:[4,.22,b=>{ring(b,0,[[rr(230,300),1,.028],[rr(520,680),.6,.02],[rr(1250,1600),.3,.012]]);hiss(b,0,2200,1,.6,.006)}],
  breath:[4,.55,b=>{hiss(b,0,rr(700,950),1.2,1,.09,.07,520);hiss(b,.01,2100,1,.3,.07,.08)}],
  horn:[1,2.1,b=>{let p=0;for(let i=0;i<b.length;i++){const t=i/SR,f=t<.62?164:t<.68?164+81*(t-.62)/.06:245;p+=2*PI*f*(1+.004*Math.sin(t*34)*Math.min(1,t))/SR;
      const e=Math.min(1,t/.07)*clamp((2.05-t)/.5,0,1),br=Math.sqrt(e*(t<.7?.6:.8));let y=0,a=1;for(let k=1;k<9;k++){a*=br;y+=Math.sin(p*k)*a}b[i]+=y*e}}],
  /* loops: many feet, and the murmur of a fight too far off to tell apart. Grains wrap round the end, so the seam is silent. */
  feet:[1,2.8,b=>{const g=new Float32Array(SR*.2|0);for(let k=0;k<170;k++){g.fill(0);hiss(g,0,rr(170,520),.7,rr(.3,1),.016,.004);if(rnd()<.35)hiss(g,.02,rr(1400,3200),.8,.16,.018,.004);if(rnd()<.12)ring(g,.01,[[rr(2300,4800),.10,.012]]);const o=rnd()*b.length|0;for(let i=0;i<g.length;i++)b[(o+i)%b.length]+=g[i]}}],
  din:[1,3.7,b=>{const g=new Float32Array(SR*.6|0);for(let k=0;k<52;k++){g.fill(0);const u=rnd();if(u<.4)hiss(g,0,rr(260,620),2.4,rr(.4,.8),.08,.09,rr(260,560));else if(u<.7)ring(g,0,bar(rr(700,1500),.05),rr(.05,.13));else ring(g,0,[[rr(140,260),rr(.3,.6),.03],[rr(400,700),.2,.02]]);const o=rnd()*b.length|0;for(let i=0;i<g.length;i++)b[(o+i)%b.length]+=g[i]}}]};
const LOOP={feet:1,din:1};
/* every take leaves at the same peak and dies to nothing before its end, so no sound starts or stops with a click */
function take(name){const [,secs,make]=BANK[name],b=new Float32Array(secs*SR|0);make(b);let top=1e-6;for(let i=0;i<b.length;i++)top=Math.max(top,Math.abs(b[i]));
  const n=b.length,e=.03*SR|0;for(let i=0;i<n;i++)b[i]*=LOOP[name]?1/top:Math.min(1,(i+1)/16,(n-1-i)/e)/top;return b}
F.soundTake=take;F.soundNames=Object.keys(BANK);/* for the checks in node */
if(typeof window==='undefined')return;

/* ---------------------------------------------------------------- the graph */
const AC=window.AudioContext||window.webkitAudioContext,KEY='battlehold.sound',MAX=26;
let on=true;try{on=localStorage.getItem(KEY)!=='0'}catch(e){}
let g=null;/* {ctx, bus, out, bank, live, loops} */
function graph(ctx){
  const bus=ctx.createGain(),lim=ctx.createDynamicsCompressor(),clip=ctx.createWaveShaper(),out=ctx.createGain();
  lim.threshold.value=-15;lim.knee.value=8;lim.ratio.value=14;lim.attack.value=.002;lim.release.value=.14;
  const c=new Float32Array(1025);for(let i=0;i<1025;i++){const x=(i/512-1)*1.5;c[i]=Math.tanh(x)*.9}clip.curve=c;/* whatever the limiter lets by is rounded off, never cut */
  bus.gain.value=.62;out.gain.value=.85;bus.connect(lim).connect(clip).connect(out).connect(ctx.destination);
  return{ctx,bus,out,bank:{},live:[],loops:null}}
function fill(G,name){const L=[];for(let i=0;i<BANK[name][0];i++){const a=take(name),b=G.ctx.createBuffer(1,a.length,SR);b.copyToChannel(a,0);L.push(b)}G.bank[name]=L}
function unlock(){
  if(!AC||!on||document.hidden)return;
  if(!g){g=graph(new AC());
    /* one kind at a time between frames: the blows first, so the first swing already sounds */
    const todo=Object.keys(BANK),G=g,next=()=>{if(todo.length){fill(G,todo.shift());setTimeout(next,4)}else loops(G)};next()}
  if(g.ctx.state!=='running')g.ctx.resume().catch(()=>{})}
for(const e of ['pointerdown','keydown'])window.addEventListener(e,unlock,{passive:true,capture:true});
document.addEventListener('visibilitychange',()=>{if(g)(document.hidden||!on?g.ctx.suspend():g.ctx.resume()).catch(()=>{})});
const buttons=[];
function set(v){on=!!v;try{localStorage.setItem(KEY,on?'1':'0')}catch(e){}
  if(on)unlock();if(g){const G=g;G.out.gain.setTargetAtTime(on?.85:0,G.ctx.currentTime,.015);if(!on)setTimeout(()=>{if(!on)G.ctx.suspend().catch(()=>{})},150)}
  buttons.forEach(f=>f())}
F.soundButton=parent=>{const b=document.createElement('button');b.disabled=!AC;b.onclick=()=>set(!on);
  const label=()=>{b.textContent=AC?'Sound: '+(on?'on':'off'):'No sound here';b.setAttribute('aria-pressed',String(on&&!!AC))};buttons.push(label);label();parent.append(b)};
const awake=()=>on&&g&&g.ctx.state==='running';

/* ---------------------------------------------------------------- where you are listening from */
/* the camera hangs over the field; closer zoom is closer ears. Returns loudness 0..1 and fills ear.pan and ear.far */
const ear={pan:0,far:0};
function hear(x,y){const V=F.view;ear.pan=ear.far=0;if(!V||!V.ppm||x===undefined)return 1;
  const px=V.ppm/(V.dpr||1),up=620/Math.max(8,px),dx=x-V.x,dy=y-V.y,d=Math.sqrt(dx*dx+dy*dy+up*up);
  ear.pan=clamp((dx*Math.cos(V.yaw)-dy*Math.sin(V.yaw))/(up*1.5+4),-1,1)*.65;ear.far=d;return 1/(1+Math.pow(d/13,1.7))}
const last={};
/* o: {x,y} on the field, v loudness, r pitch, d delay in seconds */
function play(name,o={}){
  const G=g,B=G&&G.bank[name];if(!B||!(G.test||awake()))return false;
  const t=G.ctx.currentTime+(o.d||0),v=(o.v??1)*hear(o.x,o.y);if(v<.012)return false;
  if(t-(last[name]??-9)<.022&&t>=(last[name]||0)&&v<.5)return false;last[name]=t;/* two of a kind in one frame only blur */
  const L=G.live;for(let i=L.length;i--;)if(L[i].end<G.ctx.currentTime)L.splice(i,1);
  if(L.length>=MAX){let q=L[0];for(const x of L)if(x.v<q.v)q=x;if(q.v>=v)return false;/* the quietest makes room */
    q.gain.gain.setTargetAtTime(0,G.ctx.currentTime,.006);q.src.stop(G.ctx.currentTime+.04);L.splice(L.indexOf(q),1)}
  const s=G.ctx.createBufferSource(),f=G.ctx.createBiquadFilter(),a=G.ctx.createGain(),p=G.ctx.createStereoPanner?G.ctx.createStereoPanner():null;
  const slow=F.slow*F.cine<.8&&!G.test?.74:1,rate=(o.r||1)*rr(.94,1.06)*slow;
  s.buffer=B[rnd()*B.length|0];s.playbackRate.value=rate;f.type='lowpass';f.frequency.value=clamp(17000/(1+ear.far/17),700,15000)*slow;a.gain.value=v*rr(.88,1.05);
  s.connect(f).connect(a);if(p){p.pan.value=ear.pan;a.connect(p).connect(G.bus)}else a.connect(G.bus);
  s.start(t);L.push({src:s,gain:a,v,end:t+s.buffer.duration/rate});return true}

/* ---------------------------------------------------------------- what a blow sounds like */
/* head: what strikes, pitch, weight; haft: he parries with wood */
const ARM={w_sword:['blade',1.1,.8],w_long:['blade',.96,1],w_falch:['blade',1.02,.95],w_axe:['axe',.92,1.15,1],w_mace:['blunt',1,1.1],w_club:['club',1.05,.85,1],w_spear:['spear',1.12,.75,1],
  w_great:['blade',.76,1.3],w_pole:['axe',.8,1.35,1],w_maul:['blunt',.72,1.6,1],o_knife:['blade',1.35,.5],o_falch:['blade',1.1,.8]},FIST=['fist',1,.8];
function blow({a,d,q,how,I}){
  if(!a||!d)return;q=q||{};const x=d.x,y=d.y,bare=q.kick||q.body||q.shield||q.butt,[k,r0,w]=bare?FIST:ARM[q.off?a.sh:a.w]||FIST;
  const p=clamp((I||1)*w,.35,2.8),v=.34+.27*p,r=r0*(1.1-.09*p),on_=(n,vv,rr_=1,dd=0)=>play(n,{x,y,v:vv,r:rr_,d:dd});
  if(how==='shield'){
    on_('wood',v*1.05,(({sh_kite:.86,sh_round:1,sh_plank:1.1})[d.sh]||1)*(1.12-.1*p));
    if(k==='fist'){on_(q.shield?'wood':'thump',v*.7,1.15);return}
    if(k==='blade')on_('tick',v*.42,r);else if(k==='axe')on_('knock',v*.6,.8);else if(k==='blunt'){on_('thump',v*.75,1.1);on_('clang',v*.22,1.1)}else on_('knock',v*.5,r);
    if(p>1.5)on_('thump',v*.6,.95);if((d.shieldHP??1)<.4&&a!==d)on_('crack',v*.35,1.25,.012);/* a board near its end complains */
    return}
  if(how==='parry'||how==='off'){
    const D=(how==='off'?ARM[d.sh]:ARM[d.w])||FIST,wood=D[3]||k==='spear'||k==='club'||k==='fist';
    if(wood){on_('knock',v*.95,(1.15-.1*p)*(k==='fist'?.8:1));if(k!=='club'&&k!=='fist')on_('tick',v*.45,r);if(p>1.3)on_('wood',v*.4,1.3)}
    else if(k==='blade'&&D[0]==='blade'){on_('clash',v,Math.sqrt(r*D[1])*(how==='off'?1.12:1));if(p>1.4)on_('clang',v*.45,.95)}
    else{on_('clang',v,r);on_('clash',v*.35,r*1.15)}
    if(a.lk)on_('scrape',.34,r,.06);return}
  /* it landed: what he wears, then what is under it */
  const b=self.Arms&&Arms.blow(a,q),crush=(b?b.k:'crush')==='crush',turned=d.lb&&d.lb.v==='bruise'&&!crush,head=q.h==='head',helm=head&&d.look&&d.look.helm&&!['none','m_hood','m_fur'].includes(d.look.helm);
  if(helm)on_('plate',v*.85,1.5);else if(d.st===2)on_('plate',v*(turned?.95:.6),1.02);else if(d.st===1)on_('mail',v*(turned?.95:.65),1);
  if(turned)on_(k==='blade'?'clash':'clang',v*.45,r*1.1);
  else if(crush){on_('thump',v*(k==='fist'?.75:1),1.2-.1*p);on_('flesh',v*.6,.85)}
  else on_('flesh',v*(q.tip?.75:1),q.tip?1.25:k==='axe'?.85:1);
  if(p>1.9)on_('thump',v*.7,.85)}
let puff=0;
Arms.hear.push((n,o)=>{
  if(!g||!(g.test||awake()))return;const m=o.m||o.d||o.a,x=m&&m.x,y=m&&m.y,at=(name,v,r,d)=>play(name,{x,y,v,r,d});
  if(n==='contact'){blow(o);const t=g.ctx.currentTime,a=o.a;if(a&&a.stam<.34&&t>puff){puff=t+1.3;play('breath',{x:a.x,y:a.y,v:.2,r:1.05-.1*(a.bk||1),d:.14})}}
  else if(n==='horn')play('horn',{v:.62});
  else if(n==='shatter'){at('crack',.95,.95);at('wood',.7,.7);at('thump',.5,1)}
  else if(n==='disarm'){at('tick',.5,.9,.05);at('clang',.3,1.4,.38);at('tick',.3,.7,.5)}/* it leaves his hand, then lands */
  else if(n==='bone')at('bone',.6,1,.01);
  else if(n==='helm')at('plate',.5,o.caved?1.1:1.6,.004);
  else if(n==='quake'||n==='pound')at('thump',.8,.75)});

/* ---------------------------------------------------------------- swings, falls, steps and the crowd, read off the men each step */
function loops(G){const mk=n=>{const s=G.ctx.createBufferSource(),a=G.ctx.createGain();s.buffer=G.bank[n][0];s.loop=true;a.gain.value=0;s.connect(a).connect(G.bus);s.start(0,rnd()*2);return a};G.loops={feet:mk('feet'),din:mk('din')}}
let beat=0,nArrow=0,nStuck=0;
function scan(men){
  const G=g,t=G.ctx.currentTime,few=men.length<26;let feet=0,din=0;const mass=t>beat;
  for(let i=0;i<men.length;i++){const m=men[i],c=m.clip;if(m.see)continue;
    if(c&&c.swing&&c!==m.sndC&&c.t>c.Ti-.17){m.sndC=c;const w=c.off?ARM.o_falch:ARM[m.w];if(w){const big=c.heavy||w[2]>1.25;play('whoosh',{x:m.x,y:m.y,v:big?.42:.13*w[2],r:big?.95-.18*w[2]:1.5-.3*w[2]})}}
    const lie=m.fall>1.15||m.fall<-1.15;
    if(lie&&!m.sndF){m.sndF=1;play('fall',{x:m.x,y:m.y,v:.62,r:1.12-.12*(m.bk||1)});if(m.st)play(m.st===2?'plate':'mail',{x:m.x,y:m.y,v:.24,r:.85,d:.03})}
    else if(m.sndF&&!lie&&m.fall<.4&&m.fall>-.4)m.sndF=0;
    if(m.dead)continue;
    if(few&&m.feet){let s=0;for(let j=0;j<2;j++)if(m.feet[j].u<1)s|=1<<j;const down=(m.sndS|0)&~s;if(down)play('step',{x:m.x,y:m.y,v:m.run>1?.2:.1,r:1.1-.1*(m.bk||1)});m.sndS=s}
    if(mass){const v=hear(m.x,m.y);if(m.vx*m.vx+m.vy*m.vy>.35)feet+=v*(m.run>1?1.6:1);if(m.duel||c&&c.swing)din+=v}}
  const A=F.arrows,na=A.length,ns=F.stuck.length;
  if(na>nArrow){const s=A[na-1].p;for(let i=0;i<Math.min(3,na-nArrow);i++)play('twang',{x:s[0],y:s[1],v:.4,r:A[na-1].k==='bolt'?.75:1,d:i*.03})}nArrow=na;
  if(ns>nStuck){const s=F.stuck[ns-1],p=s.m||{x:s.p[0],y:s.p[1]};play(s.m&&s.b!==13?'flesh':'thock',{x:p.x,y:p.y,v:s.m?.45:.16})}nStuck=ns;
  if(mass&&G.loops){beat=t+.2;
    /* each beat sets the level and books its own fade, so a paused or closed fight falls silent by itself */
    for(const [n,v] of [['feet',men.length>8?.17*Math.min(1,Math.sqrt(feet)/5):0],['din',men.length>14?.15*Math.min(1,Math.sqrt(din)/5):0]]){const q=G.loops[n].gain;q.cancelScheduledValues(t);q.setTargetAtTime(v,t,.35);q.setTargetAtTime(0,t+.8,.25)}}}
F.PLUG.use('tick','sound',5,next=>(dt,men,T)=>{next?.(dt,men,T);if(awake())scan(men)});

/* render something offline: fn gets play and blow; returns {peak, rms, jump, bad} */
async function test(fn,secs=2){const keep=g,k0={...last};for(const k in last)delete last[k];const G=g=graph(new OfflineAudioContext(2,44100*secs,44100));G.test=true;for(const n in BANK)fill(G,n);
  try{fn(play,blow,(n,v)=>{loops(G);G.loops[n].gain.value=v},G)}finally{g=keep;for(const k in last)delete last[k];Object.assign(last,k0)}
  const B=await G.ctx.startRendering();let peak=0,sum=0,jump=0,bad=0;const L=B.getChannelData(0),R=B.getChannelData(1);
  for(let i=0;i<L.length;i++){const v=L[i];if(!Number.isFinite(v)||!Number.isFinite(R[i])){bad++;continue}peak=Math.max(peak,Math.abs(v),Math.abs(R[i]));sum+=v*v;if(i)jump=Math.max(jump,Math.abs(v-L[i-1]))}
  return{peak,rms:Math.sqrt(sum/L.length),jump,bad,voices:G.live.length,end:Math.abs(L[L.length-1]),data:L}}
F.sound={get on(){return on},set,play,test,scan,get graph(){return g}};
})();
