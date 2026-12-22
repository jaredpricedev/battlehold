/* sound.js: plays the sound bank in sounds.mp3, which holds recordings of steel, wood, mail, bodies, boots and men (who recorded them: credits.txt).
   tools/sound/make.py lays them into short takes, several of each kind; sounds.json says where in the file each take is.
   The files are fetched once the page is quiet, and opened at the first click or key press.
   A blow plays one to three takes on top of each other, chosen by weapon, by what it met and by force; the same take never twice running, and never at quite the same pitch.
   Everything goes through distance (quieter, duller, to the side, more of the field's echo), a cap on how many sound at once, and a gentle limiter.
   Nothing sounds before a gesture. The choice of on or off is remembered. It has its own dice, so the fight's rolls never move.
   F.sound: {on, set(v), play(name,o), test(fn,secs)} (test renders offline for the checks). */
(()=>{
const F=Fight,clamp=F.clamp;
let sd=7919;const rnd=()=>(sd=sd*16807%2147483647)/2147483647,rr=(a,b)=>a+(b-a)*rnd();
if(typeof window==='undefined')return;

/* ---------------------------------------------------------------- the bank */
const base=(document.currentScript&&document.currentScript.src||'').replace(/[^/]*$/,'');
let files=null;
const grab=()=>files=files||Promise.all([fetch(base+'sounds.json').then(r=>{if(!r.ok)throw Error('sounds.json '+r.status);return r.json()}),
  fetch(base+'sounds.mp3').then(r=>{if(!r.ok)throw Error('sounds.mp3 '+r.status);return r.arrayBuffer()})]).catch(e=>{files=null;throw e});
async function fill(G){
  const[I,raw]=await grab(),B=await G.ctx.decodeAudioData(raw.slice(0)),a=B.getChannelData(0),n=Math.min(a.length,B.sampleRate*.27|0);
  /* browsers put more or less silence in front of an MP3; the click at the head of the file says how much */
  let k=0;for(let i=0;i<n;i++)if(Math.abs(a[i])>Math.abs(a[k]))k=i;const off=k/B.sampleRate-I.click;
  G.buf=B;G.cuts={};for(const q in I.cuts)G.cuts[q]=I.cuts[q].map(([t,s])=>[t+off,s])}

/* ---------------------------------------------------------------- the graph */
const AC=window.AudioContext||window.webkitAudioContext,KEY='battlehold.sound',MAX=30;
let on=true;try{on=localStorage.getItem(KEY)!=='0'}catch(e){}
let g=null;/* {ctx, bus, out, air, buf, cuts, live, loops} */
/* the field answers: a few single echoes, then a short dull tail, different in each ear */
function field(ctx){const sr=ctx.sampleRate,n=sr*.75|0,b=ctx.createBuffer(2,n,sr);
  for(let c=0;c<2;c++){const h=b.getChannelData(c);let l=0,m=0;for(let i=0;i<n;i++){const t=i/sr;l+=.22*((rnd()*2-1)-l);m+=.012*(l-m);h[i]=(l-m)*.16*Math.exp(-t/.15)*Math.min(1,t/.02)}
    for(let k=0;k<9;k++){const i=rr(.009,.085)*sr|0,a=rr(.15,.4)*(rnd()<.5?-1:1);for(let j=0;j<12;j++)h[i+j]+=a*Math.exp(-j/4)*.3}}
  return b}
function graph(ctx){
  const bus=ctx.createGain(),lim=ctx.createDynamicsCompressor(),clip=ctx.createWaveShaper(),out=ctx.createGain(),air=ctx.createConvolver(),wet=ctx.createGain();
  lim.threshold.value=-11;lim.knee.value=12;lim.ratio.value=5;lim.attack.value=.003;lim.release.value=.16;
  /* straight up to two thirds, then rounded: whatever the limiter lets by is bent, never cut */
  const c=new Float32Array(2049);for(let i=0;i<2049;i++){const x=(i/1024-1)*2,a=Math.abs(x);c[i]=(a<.66?a:.66+.3*Math.tanh((a-.66)/.3))*Math.sign(x)}clip.curve=c;
  const half=ctx.createGain();half.gain.value=.5;/* the curve is drawn for -2..2 */
  bus.gain.value=2;out.gain.value=.9;wet.gain.value=.55;air.buffer=field(ctx);air.connect(wet).connect(bus);
  bus.connect(lim).connect(half).connect(clip).connect(out).connect(ctx.destination);
  return{ctx,bus,out,air,lim,buf:null,cuts:{},live:[],loops:null}}
let err=null;
function unlock(){
  if(!AC||!on||document.hidden)return;
  if(!g){const G=g=graph(new AC());open(G)}
  else if(!g.buf&&err)open(g);
  if(g.ctx.state!=='running')g.ctx.resume().catch(()=>{})}
function open(G){err=null;fill(G).then(()=>loops(G),e=>{err=e})}
for(const e of ['pointerdown','keydown'])window.addEventListener(e,unlock,{passive:true,capture:true});
if(AC)window.addEventListener('load',()=>setTimeout(()=>{if(on)grab().catch(()=>{})},2500));
document.addEventListener('visibilitychange',()=>{if(g)(document.hidden||!on?g.ctx.suspend():g.ctx.resume()).catch(()=>{})});
const buttons=[];
function set(v){on=!!v;try{localStorage.setItem(KEY,on?'1':'0')}catch(e){}
  if(on)unlock();if(g){const G=g;G.out.gain.setTargetAtTime(on?.9:0,G.ctx.currentTime,.015);if(!on)setTimeout(()=>{if(!on)G.ctx.suspend().catch(()=>{})},150)}
  buttons.forEach(f=>f())}
F.soundButton=parent=>{const b=document.createElement('button');b.disabled=!AC;b.onclick=()=>set(!on);
  const label=()=>{b.textContent=AC?'Sound: '+(on?'on':'off'):'No sound here';b.setAttribute('aria-pressed',String(on&&!!AC))};buttons.push(label);label();parent.append(b);
  const c=document.createElement('a');c.href=base+'credits.txt';c.target='_blank';c.rel='noopener';c.textContent='Sound credits';c.style.cssText='font-size:.8em;opacity:.75;color:inherit;align-self:center';parent.append(c)};
const awake=()=>on&&g&&g.buf&&g.ctx.state==='running';

/* ---------------------------------------------------------------- where you are listening from */
/* the camera hangs over the field; closer zoom is closer ears. Returns loudness 0..1 and fills ear.pan and ear.far */
const ear={pan:0,far:0};
function hear(x,y){const V=F.view;ear.pan=ear.far=0;if(!V||!V.ppm||x===undefined)return 1;
  const px=V.ppm/(V.dpr||1),up=620/Math.max(8,px),dx=x-V.x,dy=y-V.y,d=Math.sqrt(dx*dx+dy*dy+up*up);
  ear.pan=clamp((dx*Math.cos(V.yaw)-dy*Math.sin(V.yaw))/(up*1.5+4),-1,1)*.65;ear.far=d;return 1/(1+Math.pow(d/13,1.7))}
const last={},prev={};let busy=[];
/* o: {x,y} on the field, v loudness, r pitch, d delay in seconds */
function play(name,o={}){
  const G=g,C=G&&G.cuts[name];if(!C||!(G.test||awake()))return false;
  const now=G.ctx.currentTime,t=now+(o.d||0),v=(o.v??1)*hear(o.x,o.y);if(v<.015)return false;
  if(t-(last[name]??-9)<.022&&t>=(last[name]||0)&&v<.5)return false;/* two of a kind in one frame only blur */
  /* in a press of men the small sounds give way to the large ones, or it all runs together into a hiss */
  busy=busy.filter(q=>q>now-.25&&q<=now+1);if(busy.length>9&&v<.02*busy.length)return false;busy.push(t);last[name]=t;
  const L=G.live;for(let i=L.length;i--;)if(L[i].end<now)L.splice(i,1);
  if(L.length>=MAX){let q=L[0];for(const x of L)if(x.v<q.v)q=x;if(q.v>=v)return false;/* the quietest makes room */
    q.gain.gain.setTargetAtTime(0,now,.006);q.src.stop(now+.04);L.splice(L.indexOf(q),1)}
  let i=rnd()*C.length|0;if(C.length>1&&i===prev[name])i=(i+1)%C.length;prev[name]=i;
  const s=G.ctx.createBufferSource(),f=G.ctx.createBiquadFilter(),a=G.ctx.createGain(),p=G.ctx.createStereoPanner?G.ctx.createStereoPanner():null,w=G.ctx.createGain();
  const slow=F.slow*F.cine<.8&&!G.test?.74:1,rate=(o.r||1)*rr(.95,1.05)*slow,[at,secs]=C[i];
  s.buffer=G.buf;s.playbackRate.value=rate;f.type='lowpass';f.Q.value=.3;f.frequency.value=clamp(19000/(1+ear.far/20),800,16000)*slow;a.gain.value=v*rr(.86,1.06);w.gain.value=.16+.5*Math.min(1,ear.far/45);
  s.connect(f).connect(a);a.connect(w).connect(G.air);if(p){p.pan.value=ear.pan;a.connect(p).connect(G.bus)}else a.connect(G.bus);
  s.start(t,at,secs);L.push({src:s,gain:a,v,end:t+secs/rate});return true}

/* ---------------------------------------------------------------- what a blow sounds like */
/* what strikes, pitch, weight; and whether he parries with wood */
const ARM={w_sword:['blade',1.06,.8],w_long:['blade',.97,1],w_falch:['blade',1,.95],w_axe:['axe',.95,1.15,1],w_mace:['blunt',1,1.1],w_club:['club',1.05,.85,1],w_spear:['spear',1.1,.75,1],
  w_great:['blade',.88,1.3],w_pole:['axe',.88,1.35,1],w_maul:['blunt',.84,1.6,1],o_knife:['blade',1.25,.5],o_falch:['blade',1.08,.8]},FIST=['fist',1,.8];
function blow({a,d,q,how,I}){
  if(!a||!d)return;q=q||{};const x=d.x,y=d.y,bare=q.kick||q.body||q.shield||q.butt,[k,r0,w]=bare?FIST:ARM[q.off?a.sh:a.w]||FIST;
  const p=clamp((I||1)*w,.35,2.8),v=.42+.24*p,r=r0*(1.06-.05*p),on_=(n,vv,rr_=1,dd=0)=>play(n,{x,y,v:vv,r:rr_,d:dd});
  if(how==='shield'){
    const s=(({sh_kite:.9,sh_round:1,sh_plank:1.06})[d.sh]||1)*(1.08-.07*p);
    if(k==='fist')on_('bash',v,s*1.05);
    else if(k==='blunt'||k==='club'){on_('bash',v,s);on_('shield',v*.5,s*.9)}
    else{on_('shield',v*1.05,s);if(p>1.35)on_('bash',v*.6,s);if(k==='blade')on_('tick',v*.3,r)}
    if((d.shieldHP??1)<.4)on_('crack',v*.4,1.15,.012);/* a board near its end complains */
    return}
  if(how==='parry'||how==='off'){
    const D=(how==='off'?ARM[d.sh]:ARM[d.w])||FIST,wood=D[3]||k==='spear'||k==='club'||k==='fist';
    if(wood){on_('haft',v,(1.1-.07*p)*(k==='fist'?.85:1));if(k!=='club'&&k!=='fist')on_('tick',v*.35,r);if(p>1.3)on_('shield',v*.4,1.2)}
    else if(k==='blade'&&D[0]==='blade'){const s=Math.sqrt(r*D[1])*(how==='off'?1.08:1);p>1.4?on_('bigclash',v,s*1.05):on_(q.tip?'tick':'clash',q.tip?v*1.3:v,s)}
    else on_('clang',v,r);
    if(a.lk)on_('scrape',.6,r,.07);return}
  /* it landed: what he wears, then what is under it */
  const b=self.Arms&&Arms.blow(a,q),crush=(b?b.k:'crush')==='crush',turned=d.lb&&d.lb.v==='bruise'&&!crush,head=q.h==='head',helm=head&&d.look&&d.look.helm&&!['none','m_hood','m_fur'].includes(d.look.helm);
  const iron=helm||d.st===2,soft=iron?(turned?.35:.62):d.st===1?.75:1;
  if(iron)on_('plate',v*(turned?1:.85)*(k==='fist'?.6:1),helm?1.18:1);else if(d.st===1)on_('mail',v*(turned?1:.7),1);
  if(turned&&iron)on_('tick',v*.6,r);
  if(k==='fist'){on_('punch',v*soft*1.05,q.kick||q.body?.9:1.04);if(head&&q.body)on_('bone',v*.6,1.05);/* brow on brow */else if(q.body)on_('thump',v*.9,.95)}
  else if(crush){on_('punch',v*soft,.88);on_('thump',v*.7,1.1-.08*p)}
  else on_(q.tip?'stab':'cut',v*soft*1.05,q.tip?1:k==='axe'?.88:1);
  if(p>1.9)on_('thump',v*.7,.88)}
Arms.hear.push((n,o)=>{
  if(!g||!(g.test||awake()))return;const m=o.m||o.d||o.a,x=m&&m.x,y=m&&m.y,at=(name,v,r,d)=>play(name,{x,y,v,r,d});
  if(n==='contact')blow(o);
  else if(n==='horn')play('horn',{v:.8});
  else if(n==='shatter'){at('crack',1,.9);at('crack',.7,.72,.05);at('bash',.8,.85)}
  else if(n==='disarm'){at('tick',.7,.9,.05);at('clang',.32,1.3,.4);at('tick',.4,.75,.53)}/* it leaves his hand, then lands */
  else if(n==='bone')at('bone',.8,1,.012);
  else if(n==='helm')at('plate',.6,o.caved?.95:1.3,.004);
  else if(n==='quake'||n==='pound')at('thump',1,.75)});

/* ---------------------------------------------------------------- swings, falls, steps, voices and the crowd, read off the men each step */
function loops(G){const mk=n=>{const c=G.cuts[n][0],s=G.ctx.createBufferSource(),a=G.ctx.createGain();s.buffer=G.buf;s.loop=true;s.loopStart=c[0];s.loopEnd=c[0]+c[1];a.gain.value=0;s.connect(a).connect(G.bus);s.start(0,c[0]+rnd()*c[1]);return a};G.loops={feet:mk('feet'),din:mk('din')}}
let beat=0,nArrow=0,nStuck=0,mouth=0,shout=0;
/* each man keeps his own pitch; one who has just cried out does not at once cry again */
const throat=m=>m.sndV||(m.sndV=clamp(1.04-.35*((m.bk||1)-1)+rr(-.09,.09),.84,1.16));
function scan(men){
  const G=g,t=G.ctx.currentTime,few=men.length<26;let feet=0,din=0;const mass=t>beat;
  for(let i=0;i<men.length;i++){const m=men[i],c=m.clip;if(m.see)continue;
    if(c&&c.swing&&c!==m.sndC&&c.t>c.Ti-.17){m.sndC=c;const w=c.off?ARM.o_falch:ARM[m.w];if(w){const big=c.heavy||w[2]>1.25;play(big?'sweep':'whoosh',{x:m.x,y:m.y,v:big?.62:.34*w[2],r:big?1.12-.12*w[2]:1.25-.25*w[2]})}}
    const lie=m.fall>1.15||m.fall<-1.15;
    if(lie&&!m.sndF){m.sndF=1;play('fall',{x:m.x,y:m.y,v:.8,r:1.08-.1*(m.bk||1)});if(m.st)play(m.st===2?'rattle':'jingle',{x:m.x,y:m.y,v:m.st===2?.75:.6,r:.95,d:.02})}
    else if(m.sndF&&!lie&&m.fall<.4&&m.fall>-.4)m.sndF=0;
    /* pain, by what it cost him. The first look at a man only takes his measure. */
    const h=m.hp/(m.max||1),was=m.sndH;m.sndH=h;
    if(m.dead){if(!m.sndD){m.sndD=1;if(was!==undefined&&was-h>.02&&t>shout&&rnd()<.7&&play('cry',{x:m.x,y:m.y,v:.55,r:throat(m),d:.05})){shout=t+(few?.5:.9);mouth=t+.5}}continue}
    if(m.sndD)m.sndD=0;
    if(was-h>.05&&t>mouth&&t>(m.sndT||0)&&rnd()<.25+2.2*(was-h)&&play('hurt',{x:m.x,y:m.y,v:.34+.7*Math.min(.35,was-h),r:throat(m),d:.045})){mouth=t+(few?.25:.4);m.sndT=t+1.4}
    if(few&&m.feet){let s=0;for(let j=0;j<2;j++)if(m.feet[j].u<1)s|=1<<j;const down=(m.sndS|0)&~s;
      if(down){const run=m.run>1;play('step',{x:m.x,y:m.y,v:run?.42:.2,r:1.1-.1*(m.bk||1)});if(m.st&&rnd()<(run?.8:.4))play(m.st===2?'rattle':'jingle',{x:m.x,y:m.y,v:run?.15:.08,r:rr(.95,1.15),d:.02})}m.sndS=s}
    if(mass){const v=hear(m.x,m.y);if(m.vx*m.vx+m.vy*m.vy>.35)feet+=v*(m.run>1?1.6:1);if(m.duel||c&&c.swing)din+=v}}
  const A=F.arrows,na=A.length,ns=F.stuck.length;
  if(na>nArrow){const s=A[na-1].p;for(let i=0;i<Math.min(3,na-nArrow);i++)play('twang',{x:s[0],y:s[1],v:.6,r:A[na-1].k==='bolt'?.75:1,d:i*.03})}nArrow=na;
  if(ns>nStuck){const s=F.stuck[ns-1],p=s.m||{x:s.p[0],y:s.p[1]};play(s.m&&s.b!==13?'stab':'thock',{x:p.x,y:p.y,v:s.m?.7:.35})}nStuck=ns;
  if(mass&&G.loops){beat=t+.2;
    /* each beat sets the level and books its own fade, so a paused or closed fight falls silent by itself */
    for(const [n,v] of [['feet',few?0:.4*Math.min(1,Math.sqrt(feet)/5)],['din',few?0:.75*Math.min(1,Math.sqrt(din)/5)]]){const q=G.loops[n].gain;q.cancelScheduledValues(t);q.setTargetAtTime(v,t,.35);q.setTargetAtTime(0,t+.8,.25)}}}
F.PLUG.use('tick','sound',5,next=>(dt,men,T)=>{next?.(dt,men,T);if(awake())scan(men)});

/* render something offline: fn gets play and blow; returns {peak, rms, jump, bad} */
async function test(fn,secs=2){const G=graph(new OfflineAudioContext(2,44100*secs,44100));G.test=true;await fill(G);
  const keep=g,k0={...last},b0=busy;busy=[];for(const k in last)delete last[k];g=G;
  try{fn(play,blow,(n,v)=>{if(!G.loops)loops(G);G.loops[n].gain.value=v},G)}finally{g=keep;busy=b0;for(const k in last)delete last[k];Object.assign(last,k0)}
  const B=await G.ctx.startRendering();let peak=0,sum=0,jump=0,bad=0;const L=B.getChannelData(0),R=B.getChannelData(1);
  for(let i=0;i<L.length;i++){const v=L[i];if(!Number.isFinite(v)||!Number.isFinite(R[i])){bad++;continue}peak=Math.max(peak,Math.abs(v),Math.abs(R[i]));sum+=v*v;if(i)jump=Math.max(jump,Math.abs(v-L[i-1]))}
  return{peak,rms:Math.sqrt(sum/L.length),jump,bad,voices:G.live.length,end:Math.abs(L[L.length-1]),data:L,right:R}}
F.sound={get on(){return on},set,play,test,scan,get graph(){return g},get err(){return err}};
})();
