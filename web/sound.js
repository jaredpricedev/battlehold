/* sound.js (round 8, lane 6): every sound of the fight, synthesised in code with Web Audio. No files, no samples.
   Synthesis (plain JS into AudioBuffers, a few variants each, made in small slices after the first click):
     steel     modal: the edge-wise bending partials of a free-free bar (1, 2.76, 5.40, 8.93 ...) with beating pairs and a few
               torsional modes, one set per blade; heavier weapons ring lower and shorter; a hard blow excites the high partials more.
     scrape    friction grains (stick-slip) through the blade's partials as narrow resonators, plus a sweeping band ("shing");
               a bind is the same at a slow, uneven grain rate.
     wood      plate modes and a pitch-dropping thump (shields, shafts, stocks); bosses and bucklers ring as steel plates.
     flesh     thwack (falling sine + low noise), slice (torn high noise), squelch (band sweeping down), droplet ticks; a stab adds
               the withdraw, a crush a bone crack, a cut-off part a long cascade of cracks with gristle and spatter.
     mail      showers of tiny high pings; plate small clanks; earth footsteps are a heel thump with grit grains.
     bows      Karplus-Strong strings with a slap on the bracer; the crossbow a latch click, a short heavy string and a wooden stock.
     voices    a glottal pulse (jitter, shimmer, roughness) through four Klatt formant resonators: short grunts, pain, death,
               roars and cheers, kept low in the mix; a man keeps his own voice.
     beds      three loops: a crowd of shouting voices, distant melee, wind; and a field reverb (synthetic impulse).
   Mixing: each voice is placed by where it is on screen (pan) and its distance from the view centre and zoom (gain, low-pass,
     reverb send). 24 pooled voice chains with stealing by loudness; token buckets per kind (the loudest footsteps win);
     what is too far or over budget is folded into the beds, which grow with the number of men fighting near the view.
     Slow motion lowers new sounds. Master: compressor, then a fast limiter.
   Hooks (all wrapped): PLUG.clash, PLUG.wound, PLUG.tick, hooks.wounded, hooks.sever, hooks.wrecked. Reads F.contactSlide,
     F.arrows, F.stuck, Marks.items, m.myGait, m.clip, m.fall, m.air. Own random numbers; the fight's stream is never touched.
     Without a page (the sims) it wraps the hooks but does nothing: no AudioContext, no document.
   Page: Sound.controls() makes the Sound button and volume slider (localStorage battlehold.sound, battlehold.vol). The context
     starts on the first click or key. For tests: Sound.gen, Sound.capture, Sound.offline, Sound.solo, Sound.stat. */
(()=>{
if(typeof Fight==='undefined')return;
const F=Fight,PLUG=F.PLUG,H=F.hooks,G=globalThis;
const PAGE=typeof window!=='undefined'&&typeof document!=='undefined'&&typeof document.createElement==='function';
const AC=PAGE?(G.AudioContext||G.webkitAudioContext):null;
const{sin,cos,exp,abs,min,max,sqrt,PI,round,pow,hypot:hyp}=Math,TAU=2*PI,clamp=(v,a,b)=>v<a?a:v>b?b:v;

/* =================================================================== synthesis toolkit (plain JS) */
let SR=48000,rnd=Math.random;
const mulb=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const ur=(a,b)=>a+(b-a)*rnd(),wn=()=>2*rnd()-1,gs=()=>(rnd()+rnd()+rnd()+rnd()-2)*1.73,pk=a=>a[rnd()*a.length|0];
const N=s=>max(1,round(s*SR)),mk=s=>new Float32Array(N(s));
function peak(x){let p=0;for(let i=0;i<x.length;i++){const v=abs(x[i]);if(v>p)p=v}return p}
function norm(x,p=1){const q=peak(x);if(q>1e-9){const k=p/q;for(let i=0;i<x.length;i++)x[i]*=k}return x}
/* add x (normalised to peak g) into o at t0 */
function lay(o,x,g=1,t0=0){tail(x,.003);norm(x,g);const n0=round(t0*SR);for(let i=0,n=min(x.length,o.length-n0);i<n;i++)o[n0+i]+=x[i];return o}
function tail(x,s){const k=min(x.length>>1,N(s));for(let i=0;i<k;i++)x[x.length-1-i]*=i/k;return x}
function fin(o,p=.9,fi=.0004,fo=.012){const a=N(fi),b=N(fo),n=o.length;for(let i=0;i<a&&i<n;i++)o[i]*=i/a;for(let i=0;i<b&&i<n;i++)o[n-1-i]*=i/b;return norm(o,p)}
function noise(s){const x=mk(s);for(let i=0;i<x.length;i++)x[i]=wn();return x}
function pink(s){const x=mk(s);let b0=0,b1=0,b2=0,b3=0,b4=0,b5=0,b6=0;for(let i=0;i<x.length;i++){const w=wn();b0=.99886*b0+w*.0555179;b1=.99332*b1+w*.0750759;b2=.969*b2+w*.153852;b3=.8665*b3+w*.3104856;b4=.55*b4+w*.5329522;b5=-.7616*b5-w*.016898;x[i]=(b0+b1+b2+b3+b4+b5+b6+w*.5362)*.2;b6=w*.115926}return x}
/* envelope: linear attack a, hold h, then exponential decay with time constant d */
function env(x,a,d,h=0){for(let i=0;i<x.length;i++){const t=i/SR;x[i]*=t<a?t/a:t<a+h?1:exp(-(t-a-h)/d)}return x}
/* RBJ biquads */
function bq(t,f,Q,g=0){const w=TAU*clamp(f,10,SR*.49)/SR,cw=cos(w),al=sin(w)/(2*Q),A=pow(10,g/40);let b0,b1,b2,a0,a1,a2;
  if(t==='lp'){b0=(1-cw)/2;b1=1-cw;b2=b0;a0=1+al;a1=-2*cw;a2=1-al}else if(t==='hp'){b0=(1+cw)/2;b1=-(1+cw);b2=b0;a0=1+al;a1=-2*cw;a2=1-al}
  else if(t==='bp'){b0=al;b1=0;b2=-al;a0=1+al;a1=-2*cw;a2=1-al}else{b0=1+al*A;b1=-2*cw;b2=1-al*A;a0=1+al/A;a1=-2*cw;a2=1-al/A}
  return[b0/a0,b1/a0,b2/a0,a1/a0,a2/a0]}
function filt(x,c){let x1=0,x2=0,y1=0,y2=0;const[b0,b1,b2,a1,a2]=c;for(let i=0;i<x.length;i++){const v=x[i],y=b0*v+b1*x1+b2*x2-a1*y1-a2*y2;x2=x1;x1=v;y2=y1;y1=y;x[i]=y}return x}
const lpf=(x,f,Q=.707)=>filt(x,bq('lp',f,Q)),hpf=(x,f,Q=.707)=>filt(x,bq('hp',f,Q)),bpf=(x,f,Q=1)=>filt(x,bq('bp',f,Q));
/* a filter whose frequency follows fq(t) */
function sweep(x,t,fq,Q){let c=null,x1=0,x2=0,y1=0,y2=0;for(let i=0;i<x.length;i++){if(!(i&31))c=bq(t,fq(i/SR),Q);const v=x[i],y=c[0]*v+c[1]*x1+c[2]*x2-c[3]*y1-c[4]*y2;x2=x1;x1=v;y2=y1;y1=y;x[i]=y}return x}
/* one decaying partial (a modal resonance struck at t0): amplitude a, 60 dB decay in t60 seconds */
function mode(o,t0,f,a,t60,ph=0){if(f<=20||f>=SR*.46||!a)return;const n0=round(t0*SR);if(n0>=o.length)return;const w=TAU*f/SR,r=exp(-6.9078/(t60*SR)),c=2*r*cos(w),r2=r*r,n1=min(o.length,n0+round(t60*1.15*SR));
  let y1=a*sin(ph),y2=a*sin(ph-w)/r;for(let i=n0;i<n1;i++){o[i]+=y1;const y=c*y1-r2*y2;y2=y1;y1=y}}
/* driven resonators (friction through a blade) */
function reso(x,fs,bw,g){const o=new Float32Array(x.length);for(let k=0;k<fs.length;k++){const f=fs[k];if(f>=SR*.45)continue;const r=exp(-PI*bw[k]/SR),c1=2*r*cos(TAU*f/SR),c2=-r*r,gg=g[k]*(1-r);let y1=0,y2=0;for(let i=0;i<x.length;i++){const y=gg*x[i]+c1*y1+c2*y2;y2=y1;y1=y;o[i]+=y}}return o}
function burst(s,tau,f1,f2,a=.0003){const x=env(noise(s),a,tau);if(f1>30)hpf(x,f1);if(f2<SR*.45)lpf(x,f2);return tail(x,s*.25)}
function thump(s,f0,f1,tau,a=.0015,nz=.45){const x=mk(s),q=lpf(noise(s),f0*2.2,.9);norm(q,1);let ph=0;for(let i=0;i<x.length;i++){const t=i/SR,f=f1+(f0-f1)*exp(-t/(tau*.7));ph+=TAU*f/SR;x[i]=(sin(ph)*(1-nz)+q[i]*nz*1.6)*(t<a?t/a:exp(-(t-a)/tau))}return tail(x,min(.012,s*.3))}
/* n short band-noise ticks over span (k>1: denser at the start) */
function grains(s,n,span,f1,f2,len,k=1.6,Q=1.4,t0=0){const o=mk(s);for(let j=0;j<n;j++){const t=t0+span*pow(rnd(),k),g=burst(len,len/3,0,SR/2);bpf(g,ur(f1,f2),Q);norm(g,ur(.2,1));const n0=round(t*SR);for(let i=0;i<g.length&&n0+i<o.length;i++)o[n0+i]+=g[i]}return o}
/* n tiny resonant ticks (bone, splinters, rings of mail) */
function pings(s,n,span,f1,f2,t1,t2,k=1.5,t0=0){const o=mk(s);for(let j=0;j<n;j++){const t=t0+span*pow(rnd(),k);mode(o,t,ur(f1,f2),ur(.2,1),ur(t1,t2),rnd()<.5?0:ur(0,TAU))}return o}
/* a plucked string */
function ks(s,f,loss,bright){const o=mk(s),L=max(2,round(SR/f)),d=new Float32Array(L);let p=0;for(let i=0;i<L;i++){p+=(wn()-p)*bright;d[i]=p}let j=0;for(let i=0;i<o.length;i++){const a=d[j],b=d[(j+1)%L];o[i]=a;d[j]=loss*.5*(a+b);j=(j+1)%L}return hpf(o,40)}
/* a shaft quivering after it sticks */
function buzz(s,f,tau){const x=mk(s);for(let i=0;i<x.length;i++){const t=i/SR;x[i]=(sin(TAU*f*t)+.45*sin(TAU*2.01*f*t+1)+.2*sin(TAU*3.03*f*t+2))*exp(-t/tau)*(t<.002?t/.002:1)}return tail(x,.01)}
/* torn noise: random gating in short slices */
function tear(x,l0,l1,lo=.25){for(let i=0,g=1,gl=0;i<x.length;i++){if(--gl<=0){gl=round(ur(l0,l1)*SR);g=ur(lo,1)}x[i]*=g}return x}
const lin=(P,u)=>{if(u<=P[0][0])return P[0][1];for(let i=1;i<P.length;i++)if(u<=P[i][0]){const[a,x]=P[i-1],[b,y]=P[i];return x+(y-x)*(u-a)/(b-a||1)}return P[P.length-1][1]};

/* ---------- voices: glottal pulses through a Klatt formant cascade ---------- */
const VW={a:[730,1090,2440,3400],A:[820,1200,2600,3500],u:[620,1180,2390,3350],o:[560,860,2400,3350],U:[340,880,2250,3300],e:[530,1800,2480,3450],E:[500,1450,2500,3450]},VB=[80,95,140,220];
function vox(dur,o){const n=N(dur),x=new Float32Array(n),eff=o.eff||.5,rough=o.rough||0,oq=.66-.24*eff,tp=oq*.7,tn=oq*.3;
  let ph=0,jit=1,sh=1,k=0,sub=1,prev=0;const asp=lpf(hpf(noise(dur),500),6000);
  const d1=ur(3,5),d2=ur(6,9),p1=ur(0,TAU),p2=ur(0,TAU),dd=ur(.012,.025);
  for(let i=0;i<n;i++){const u=i/n,t=i/SR,f=o.f0*lin(o.fp,u)*(1+(o.trem||0)*sin(TAU*5.3*t)+dd*(.6*sin(TAU*d1*t+p1)+.4*sin(TAU*d2*t+p2)));ph+=f*jit/SR;
    if(ph>=1){ph-=1;k++;jit=1+gs()*.012*(1+2.5*rough);sh=1+gs()*.06*(1+1.5*rough);sub=k&1?1:1-.45*rough}
    const g=ph<tp?.5*(1-cos(PI*ph/tp)):ph<tp+tn?cos(PI*(ph-tp)/(2*tn)):0,v=g*sh*sub*lin(o.av,u);
    x[i]=(v-prev)*SR/f*.1+asp[i]*lin(o.ah,u)*(.3+.7*g)*.12;prev=v}
  const vs=o.vs,fq=(u,q)=>{if(u<=vs[0][0])return VW[vs[0][1]][q];for(let i=1;i<vs.length;i++)if(u<=vs[i][0]){const a=VW[vs[i-1][1]][q],b=VW[vs[i][1]][q],t=(u-vs[i-1][0])/(vs[i][0]-vs[i-1][0]||1);return a+(b-a)*t}return VW[vs[vs.length-1][1]][q]};
  const sc=o.fs||1;for(let q=0;q<4;q++){let A=0,B=0,C=0,y1=0,y2=0;for(let i=0;i<n;i++){if(!(i&63)){const Fq=fq(i/n,q)*sc,bw=VB[q]*(1+.35*eff);C=-exp(-TAU*bw/SR);B=2*exp(-PI*bw/SR)*cos(TAU*Fq/SR);A=1-B-C}const y=A*x[i]+B*y1+C*y2;y2=y1;y1=y;x[i]=y}}
  return hpf(x,85)}
const VOC={
  grunt:()=>vox(ur(.15,.24),{f0:ur(100,135),fp:[[0,1.15],[.35,1.06],[1,.8]],vs:[[0,'u'],[1,'E']],av:[[0,0],[.1,1],[.55,.75],[1,0]],ah:[[0,.7],[.18,.22],[1,.5]],eff:.75,rough:.2,fs:ur(.95,1.05)}),
  pain:()=>vox(ur(.3,.48),{f0:ur(135,185),fp:[[0,1.12],[.22,1.32],[.6,1.12],[1,.8]],vs:[[0,'A'],[.55,'a'],[1,'u']],av:[[0,0],[.07,1],[.65,.8],[1,0]],ah:[[0,.8],[.12,.3],[1,.55]],eff:.85,rough:.5,fs:ur(.95,1.05)}),
  death:()=>vox(ur(.55,.85),{f0:ur(105,135),fp:[[0,1.18],[.25,1.05],[1,.6]],vs:[[0,'a'],[.45,'u'],[1,'o']],av:[[0,0],[.08,1],[.5,.6],[1,0]],ah:[[0,.6],[.2,.3],[1,.7]],eff:.5,rough:.6,trem:.025,fs:ur(.95,1.04)}),
  roar:()=>vox(ur(.6,.85),{f0:ur(150,200),fp:[[0,.88],[.18,1.08],[.7,1.05],[1,.82]],vs:[[0,'u'],[.16,'A'],[1,'A']],av:[[0,0],[.12,1],[.78,.9],[1,0]],ah:[[0,.8],[.14,.2],[1,.35]],eff:1,rough:.35,fs:ur(.96,1.05)}),
  cheer:()=>vox(ur(.34,.5),{f0:ur(165,215),fp:[[0,.92],[.32,1.12],[1,.88]],vs:[[0,'U'],[.38,'A'],[1,'a']],av:[[0,0],[.14,1],[.72,.9],[1,0]],ah:[[0,.85],[.14,.2],[1,.35]],eff:.9,rough:.25,fs:ur(.96,1.05)})};

/* =================================================================== the sounds */
const BEAM=[1,2.757,5.404,8.933,13.344,18.637,24.81,31.87,39.81,48.7];
/* one struck blade: L how long it rings, grip how much the hand damps it, hard how bright the blow */
function bladeM(s,f0,L,grip,hard){const o=mk(s),p=ur(.12,.88),tl=(.55+.3*L)*grip;
  for(let k=0;k<BEAM.length;k++){const f=f0*BEAM[k]*(1+ur(-.025,.025));if(f>15000)break;
    const a=(.25+.75*abs(sin((k+1)*PI*p)))*pow(f/1500,.4*hard)/(1+pow(f/(4500+3500*hard),2))*(f<450?.3:1)*ur(.5,1),t60=tl/(1+f/2600)*ur(.7,1.3)*(f<800?.5:1);
    mode(o,0,f,a,t60);mode(o,0,f*(1+ur(.0007,.0035)),a*ur(.3,.8),t60*ur(.75,1.1),ur(0,TAU))}
  const ft=ur(1300,2400);for(let j=1;j<=3;j++)mode(o,0,ft*j*(1+ur(-.01,.01)),.3*hard/j,.25*tl);return o}
function plateM(s,f0,R,t1,t2,bt=.003){const m=mk(s);for(const r of R){const f=f0*r*ur(.97,1.03),t=ur(t1,t2)/(1+f/6000),a=ur(.3,1)/(1+f/5000);mode(m,0,f,a,t);mode(m,0,f*(1+ur(.001,bt)),a*ur(.3,.6),t*ur(.8,1.05),ur(0,TAU))}return m}
const PLATE=[1,1.48,2.06,2.6,3.3,4.1,5.0,6.2,7.5],BOSS=[1,1.68,2.3,3.1,4.2,5.3,6.6],HELM=[1,1.52,2.2,2.9,3.65,4.6,5.7];
const clash=L=>()=>{const s=[.5,.9,1.15][L],o=mk(s);
  lay(o,burst(.008,[.0007,.001,.0014][L],1800,16000),[.35,.5,.6][L]);
  lay(o,bladeM(s,ur(165,250),L,1,[.55,.8,1][L]),1);
  lay(o,bladeM(s,ur(185,290),L*.8,.85,[.45,.7,.9][L]),.7);
  if(L){const h=mk(.25);for(let k=0;k<4;k++)mode(h,0,ur(280,800),1,ur(.05,.12));lay(o,h,.16*L);lay(o,pings(.08,2+L*2,.05,2500,7000,.004,.012,1,.006),.1*L)}
  return fin(o,.92)};
/* shields: a wooden plate with a hide face */
const shield=L=>()=>{const s=.5,o=mk(s);lay(o,burst(.01,.0012,300,6000),.5);lay(o,thump(.25,ur(130,160),ur(60,75),L>1?.05:.035),.8);
  const m=mk(s),f0=ur(95,140);for(const r of[1,1.59,2.14,2.65,3.16,3.65,4.5,5.4,6.6]){const f=f0*r*ur(.95,1.05);mode(m,0,f,ur(.4,1)/sqrt(r),ur(.05,.13)/sqrt(r))}lay(o,m,.85);
  const k=mk(.15);for(let j=0;j<4;j++)mode(k,0,ur(350,1400),1,ur(.02,.05));lay(o,k,.7);
  lay(o,bpf(burst(.05,.015,0,SR/2),ur(700,1500),.7),.4);
  if(L>1){lay(o,pings(.05,6,.025,1800,5000,.002,.006,1),.3);lay(o,thump(.3,90,45,.08),.6)}
  return fin(o,.92)};
const fall=A=>()=>{const s=1.1,o=mk(s),T=[0,ur(.07,.13),ur(.17,.3)],Gn=[1,ur(.55,.8),ur(.3,.5)];
  for(let j=0;j<3;j++){lay(o,thump(.25,ur(70,90),ur(32,40),.045,.0015,.65),Gn[j],T[j]);lay(o,lpf(burst(.08,.03,0,SR/2),260),Gn[j]*.8,T[j]);lay(o,lpf(burst(.03,.01,0,SR/2),900),Gn[j]*.35,T[j])}
  lay(o,lpf(grains(s,40,.35,400,2800,.003,1.4),4000),.3,.005);lay(o,bpf(burst(.3,.08,0,SR/2),1800,.6),.1,.01);
  if(A===1)for(let j=0;j<3;j++)lay(o,pings(.2,ur(20,40)|0,.05,2500,8500,.003,.012,1.8),.32*Gn[j],T[j]+.003);
  if(A===2)for(let j=0;j<3;j++)lay(o,plateM(.4,ur(380,650),PLATE.slice(0,6),.08,.2),.42*Gn[j],T[j]+.004);
  return fin(o,.92)};
const step=run=>()=>{const s=run?.2:.24,o=mk(s);lay(o,lpf(burst(.05,run?.012:.016,0,SR/2),ur(160,240)),1);lay(o,thump(.06,ur(75,95),ur(50,60),.018),.55);
  lay(o,lpf(grains(s,run?ur(18,30)|0:ur(10,18)|0,run?.06:.09,500,3200,.002,1.8,1.5,.004),4500),run?.55:.42);lay(o,hpf(burst(.06,.02,0,SR/2),3500),.08);return fin(o,.9)};
/* a weapon through the air: k 0 a light blade, 1 a heavy head, 2 a thrust */
const swing=k=>()=>{const s=[ur(.22,.3),ur(.34,.48),ur(.14,.2)][k],x=pink(s),n=x.length,[fl,fh]=[[450,2600],[200,1150],[900,3000]][k],pp=[.62,.6,.55][k],bell=u=>u<pp?u/pp:max(0,(1-u)/(1-pp));
  for(let i=0;i<n;i++){const u=i/n;x[i]*=u<pp?pow(u/pp,2.2):pow(max(0,(1-u)/(1-pp)),1.6)}
  sweep(x,'bp',t=>{const b=bell(t/s);return fl+(fh-fl)*b*b},k===1?1.4:2.6);const o=norm(x);
  if(k===0){const w=noise(s);for(let i=0;i<n;i++){const u=i/n;w[i]*=u<pp?pow(u/pp,3):pow(max(0,(1-u)/(1-pp)),2)}sweep(w,'bp',t=>fh*1.25*(.6+.4*bell(t/s)),14);lay(o,w,.16)}
  if(k===1){const w=lpf(pink(s),220);for(let i=0;i<n;i++){const u=i/n;w[i]*=u<pp?pow(u/pp,2):pow(max(0,(1-u)/(1-pp)),1.4)}lay(o,w,.5)}
  return fin(o,.85,.002,.02)};
const vo=k=>()=>fin(VOC[k](),.9,.002,.02);

const SYN={
  clash0:clash(0),clash1:clash(1),clash2:clash(2),
  /* blunt steel heads (mace, maul, axe and poleaxe heads): lower, shorter, a heavier knock */
  clank:()=>{const s=.9,o=mk(s);lay(o,burst(.012,.002,600,12000),.6);lay(o,thump(.15,180,90,.03),.5);lay(o,plateM(s,ur(240,360),[1,1.71,2.44,3.32,4.18,5.27,6.6],.15,.45),1);lay(o,bladeM(s,ur(180,260),.6,.6,.6),.45);return fin(o,.92)},
  /* a blade on a wooden shaft (spear parry, a club) */
  wparry:()=>{const s=.7,o=mk(s);lay(o,burst(.01,.0015,500,9000),.7);const w=mk(.3),f0=ur(260,420);for(const r of[1,2.76,5.4,8.9])mode(w,0,f0*r*ur(.96,1.04),1/pow(r,.3),ur(.03,.08));lay(o,w,1);lay(o,thump(.12,200,120,.02),.3);lay(o,bladeM(s,ur(170,260),.5,.7,.6),.35);return fin(o,.9)},
  scrape:()=>{const s=ur(.32,.55),x=mk(s),n=x.length,r0=ur(2200,4200),r1=ur(500,900);let t=0;
    while(t<s*.82){const u=t/s;x[round(t*SR)]+=ur(.3,1)*(u<.08?u/.08:1-.6*u);t+=ur(.5,1.5)/(r0+(r1-r0)*u)}
    const nz=noise(s);for(let i=0;i<n;i++){const u=i/n;nz[i]*=.2*(u<.06?u/.06:u<.8?1:max(0,(1-u)/.2))}hpf(nz,1500);for(let i=0;i<n;i++)x[i]+=nz[i];
    const f0=ur(170,250),fs=[],bw=[],g=[];for(let k=1;k<BEAM.length;k++){const f=f0*BEAM[k]*ur(.98,1.02);if(f>14000)break;fs.push(f);bw.push(ur(6,18));g.push(ur(.4,1)*pow(f/2000,.3))}
    const o=norm(reso(x,fs,bw,g)),z=noise(s),fa=ur(2500,4000),fb=fa*(rnd()<.6?ur(1.3,1.8):ur(.55,.75));env(z,.02,s*.4);sweep(z,'bp',t=>fa+(fb-fa)*t/s,11);lay(o,z,.18);return fin(o,.85,.002,.03)},
  grind:()=>{const s=.6,x=mk(s);let t=.02;while(t<s*.9){x[round(t*SR)]+=ur(.2,1)*sin(PI*t/(s*.9));t+=ur(.002,.012)}
    const nz=hpf(noise(s),800);for(let i=0;i<nz.length;i++)x[i]+=nz[i]*.06*sin(PI*min(1,i/nz.length/.9));
    const f0=ur(160,230),fs=[],bw=[],g=[];for(let k=1;k<7;k++){fs.push(f0*BEAM[k]*ur(.98,1.02));bw.push(ur(10,30));g.push(ur(.3,1))}
    const o=norm(reso(x,fs,bw,g));lay(o,lpf(grains(s,25,s*.8,200,700,.006,1),900),.25,.02);return fin(o,.8,.01,.05)},
  shield:shield(1),shield2:shield(2),
  boss:()=>{const o=shield(1)();lay(o,plateM(.6,ur(420,620),BOSS,.15,.4),.6);return fin(o,.92)},
  buckler:()=>{const s=.9,o=mk(s);lay(o,burst(.008,.001,1200,15000),.45);lay(o,plateM(s,ur(650,950),[1,1.62,2.33,2.98,3.9,4.7,5.6,6.8,8.1],.3,.7,.004),1);lay(o,thump(.15,200,110,.02),.3);return fin(o,.92)},
  shaxe:()=>{const o=shield(2)();lay(o,pings(.12,28,.08,1500,6000,.0015,.005,1.3),.4);lay(o,burst(.05,.012,800,4000),.3,.004);return fin(o,.92)},
  cut:()=>{const s=.5,o=mk(s);lay(o,thump(.15,ur(140,170),ur(65,80),.03),.9);lay(o,lpf(burst(.06,.012,0,SR/2),1300),.5);
    lay(o,tear(burst(.15,.035,2000,9000,.003),.0008,.0025,.3),.5);
    const w=noise(.2),am=ur(28,50);env(w,.01,.05);for(let i=0;i<w.length;i++)w[i]*=.65+.35*sin(TAU*am*i/SR);sweep(w,'bp',t=>1600*exp(-t/.06)+380,5);lay(o,w,.45,.008);
    for(let j=0,n=3+(rnd()*4|0);j<n;j++)lay(o,lpf(bpf(burst(.012,.002,0,SR/2),ur(1500,3500),3),4000),ur(.03,.08),ur(.06,.28));return fin(o,.92)},
  stab:()=>{const s=.5,o=mk(s);lay(o,thump(.2,ur(110,130),ur(50,60),.045),1);lay(o,lpf(burst(.05,.01,0,SR/2),900),.45);lay(o,bpf(burst(.05,.015,0,SR/2),ur(2200,3200),1.2),.3);
    const w=noise(.22);env(w,.015,.06);sweep(w,'bp',t=>1200*exp(-t/.07)+300,5);lay(o,w,.5,.01);const w2=noise(.15);env(w2,.03,.04);sweep(w2,'bp',t=>500+900*t/.15,4);lay(o,w2,.22,ur(.17,.26));return fin(o,.92)},
  crush:()=>{const s=.55,o=mk(s);lay(o,thump(.3,ur(95,115),ur(38,45),.07),1);lay(o,lpf(burst(.1,.03,0,SR/2),650),.6);lay(o,bpf(burst(.12,.05,0,SR/2),ur(350,500),2),.35);lay(o,pings(.06,5+(rnd()*6|0),.03,1000,4000,.002,.004,1.2),.4,.003);return fin(o,.92)},
  /* a part comes off: the chop, a cascade of bone cracks, gristle, the wet, spatter */
  crunch:()=>{const s=.75,o=mk(s);lay(o,thump(.25,ur(150,180),ur(55,70),.05),.9);lay(o,lpf(burst(.08,.015,0,SR/2),1500),.5);
    lay(o,pings(.25,14+(rnd()*12|0),ur(.08,.16),800,5000,.0012,.005,.8),.75,.004);
    const tr=bpf(noise(.2),ur(900,1700),.9);env(tr,.01,.06);tear(tr,.002,.01,0);lay(o,tr,.35,.02);
    const w=noise(.3);env(w,.02,.08);sweep(w,'bp',t=>1400*exp(-t/.08)+300,4.5);lay(o,w,.5,.03);
    for(let j=0,n=5+(rnd()*5|0);j<n;j++)lay(o,lpf(bpf(burst(.012,.002,0,SR/2),ur(1200,3200),3),4000),ur(.03,.08),ur(.08,.45));return fin(o,.95)},
  kick:()=>{const s=.3,o=mk(s);lay(o,thump(.2,ur(110,140),ur(50,60),.04),1);lay(o,lpf(burst(.05,.01,0,SR/2),1200),.5);lay(o,bpf(burst(.02,.006,0,SR/2),ur(1200,2000),1),.3);return fin(o,.9)},
  mailhit:()=>{const s=.25,o=mk(s);lay(o,pings(s,50+(rnd()*40|0),.06,2800,9500,.004,.015,2.2),1);lay(o,lpf(burst(.04,.01,0,SR/2),500),.3);lay(o,hpf(burst(.05,.015,0,SR/2),5000),.12);return fin(o,.85)},
  platehit:()=>{const s=.6,o=mk(s);lay(o,burst(.008,.0012,1000,14000),.45);lay(o,thump(.15,160,90,.025),.6);lay(o,plateM(s,ur(380,600),PLATE,.12,.32),.85);return fin(o,.9)},
  helmhit:()=>{const s=.9,o=mk(s);lay(o,burst(.008,.001,900,14000),.4);lay(o,thump(.12,170,100,.02),.45);lay(o,plateM(s,ur(600,900),HELM,.35,.6),1);return fin(o,.9)},
  /* armour as men move */
  jingle:()=>{const s=.3,o=mk(s);lay(o,pings(s,14+(rnd()*12|0),.06,2500,8500,.003,.012,1.4),1);lay(o,pings(s,10+(rnd()*10|0),.07,2500,8500,.003,.01,1.4,ur(.07,.13)),.7);lay(o,bpf(burst(.12,.04,0,SR/2),2500,.7),.1);return fin(o,.8)},
  clink:()=>{const s=.25,o=mk(s);for(let j=0,n=1+(rnd()*3|0);j<n;j++){const t=ur(0,.08),f0=ur(1200,2300),m=mk(s);for(const r of[1,1.5,2.3,3.1])mode(m,t,f0*r*ur(.97,1.03),ur(.4,1),ur(.04,.12));lay(o,m,ur(.4,1))}lay(o,bpf(burst(.06,.02,0,SR/2),600,1),.12);return fin(o,.8)},
  step:step(0),run:step(1),
  land:()=>{const s=.3,o=mk(s);for(const[t,g]of[[0,1],[ur(.02,.05),.8]]){lay(o,lpf(burst(.05,.016,0,SR/2),200),g,t);lay(o,thump(.07,85,50,.02),g*.5,t)}lay(o,grains(s,24,.1,500,3000,.002,1.6),.45,.005);return fin(o,.9)},
  kneel:()=>{const s=.35,o=mk(s);lay(o,lpf(burst(.06,.02,0,SR/2),220),1);lay(o,thump(.1,80,45,.03),.6);lay(o,grains(s,18,.12,400,2400,.003,1.5),.35,.004);return fin(o,.9)},
  fall0:fall(0),fall1:fall(1),fall2:fall(2),
  swing:swing(0),swingh:swing(1),thrust:swing(2),
  dodge:()=>{const s=.42,x=pink(.3),am=ur(14,22);for(let i=0;i<x.length;i++){const u=i/x.length;x[i]*=sin(PI*u)*(.75+.25*sin(TAU*am*i/SR))}sweep(x,'bp',t=>300+700*sin(PI*min(1,t/.3)),.8);const o=mk(s);lay(o,x,.8);lay(o,grains(.2,20,.12,700,2500,.004,1.2,1.2),.5,ur(.1,.16));lay(o,lpf(burst(.04,.012,0,SR/2),220),.45,ur(.12,.18));return fin(o,.8,.004,.02)},
  bow:()=>{const s=.7,o=mk(s),st=ks(s,ur(85,120),ur(.992,.995),.6);env(st,.001,.09);lay(o,st,.7);lay(o,thump(.12,ur(140,170),ur(85,100),.022),.8);lay(o,lpf(burst(.03,.008,0,SR/2),1100),.6);
    const wh=lpf(noise(.08),420);env(wh,.012,.02);lay(o,wh,.35);lay(o,hpf(burst(.03,.008,0,SR/2),3000),.22,.006);return fin(o,.9)},
  xbow:()=>{const s=.6,o=mk(s),c=mk(.05);for(const f of[ur(2400,3000),ur(3900,4600),ur(5800,6600)])mode(c,0,f,1,ur(.006,.012));lay(o,c,.4);lay(o,hpf(burst(.004,.0008,0,SR/2),2000),.35);
    const st=ks(.35,ur(55,75),.985,.8);env(st,.001,.05);lay(o,st,.7,.003);lay(o,lpf(burst(.05,.012,0,SR/2),1500),1,.003);
    const w=mk(.2);mode(w,0,ur(170,200),1,.05);mode(w,0,ur(400,460),.7,.035);mode(w,0,ur(900,1000),.5,.025);lay(o,w,.6,.003);
    const p=mk(s),f0=ur(600,800);for(const r of[1,2.7,5.2])mode(p,0,f0*r,1/r,.25);lay(o,p,.14,.004);return fin(o,.92)},
  xspan:()=>{const s=1,o=mk(s);let t=.05;while(t<.9){const c=mk(.03);mode(c,0,ur(1800,2600),1,.004);mode(c,0,ur(3500,4500),.6,.003);lay(o,c,ur(.25,.4),t);t+=ur(.055,.085)}
    const x=mk(s);let u=0;while(u<.92){x[round(u*SR)]+=ur(.3,1);u+=ur(.5,1.5)/ur(40,90)}lay(o,reso(x,[ur(280,340),ur(650,760),ur(1300,1500)],[20,30,50],[1,.6,.3]),.35);return fin(o,.8,.005,.05)},
  latch:()=>{const s=.15,o=mk(s);for(const t of[0,ur(.02,.035)]){const c=mk(.05);mode(c,0,ur(2000,2800),1,.006);mode(c,0,ur(4200,5200),.7,.004);mode(c,0,ur(900,1200),.5,.012);lay(o,c,t?.7:1,t)}return fin(o,.85)},
  bowdraw:()=>{const s=.7,x=mk(s);let u=.02;const ra=ur(25,40);while(u<.65){x[round(u*SR)]+=ur(.4,1)*sin(PI*u/.65);u+=ur(.6,1.4)/(ra*(1+u))}return fin(reso(x,[ur(200,240),ur(480,560),ur(1000,1200)],[15,25,40],[1,.6,.35]),.7,.01,.05)},
  awhoosh:()=>{const s=ur(.3,.45),x=pink(s),n=x.length,pp=ur(.7,.8),fm=ur(38,55),f1=ur(1400,2000);
    for(let i=0;i<n;i++){const u=i/n,a=u<pp?pow(u/pp,2.5):pow(max(0,1-(u-pp)/(1-pp)),.8);x[i]*=a*(.75+.25*sin(TAU*fm*i/SR))}
    sweep(x,'bp',t=>{const u=t/s;return u<pp?f1*(1+.2*u):f1*1.2*exp(-(u-pp)*5)+500},2.2);const o=norm(x),w=noise(s);
    for(let i=0;i<n;i++){const u=i/n;w[i]*=u<pp?pow(u/pp,3):max(0,1-(u-pp)/(1-pp))}sweep(w,'bp',t=>{const u=t/s;return u<pp?2600:2600*exp(-(u-pp)*2)},18);lay(o,w,.12);return fin(o,.8,.005,.01)},
  aflesh:()=>{const s=.35,o=mk(s);lay(o,thump(.1,ur(170,200),ur(90,110),.02),1);lay(o,lpf(burst(.03,.006,0,SR/2),1800),.5);const w=noise(.12);env(w,.006,.03);sweep(w,'bp',t=>900*exp(-t/.04)+350,4);lay(o,w,.35,.004);lay(o,buzz(.2,ur(70,110),.06),.18,.005);return fin(o,.9)},
  ashield:()=>{const s=.4,o=mk(s);lay(o,burst(.006,.0008,800,12000),.55);const m=mk(.2),f0=ur(350,520);for(const r of[1,1.6,2.4,3.3,4.4])mode(m,0,f0*r*ur(.96,1.04),1/sqrt(r),ur(.03,.07));lay(o,m,1);lay(o,thump(.08,220,140,.015),.4);lay(o,buzz(.35,ur(80,140),.12),.28,.004);return fin(o,.92)},
  aground:()=>{const s=.3,o=mk(s);lay(o,lpf(burst(.04,.012,0,SR/2),320),1);lay(o,thump(.06,ur(110,130),ur(60,70),.02),.5);lay(o,grains(s,14,.06,600,2600,.002,1.8),.32,.004);lay(o,buzz(.25,ur(90,140),.07),.14,.005);return fin(o,.85)},
  clatm:()=>{const s=.7,o=mk(s),T=[0,ur(.12,.2)];T.push(T[1]+ur(.07,.12));const gg=[1,.45,.2];for(let j=0;j<3;j++){lay(o,bladeM(.4,ur(180,260),.2,.5,.7),gg[j],T[j]);lay(o,lpf(burst(.03,.008,0,SR/2),400),gg[j]*.4,T[j])}return fin(o,.85)},
  clatw:()=>{const s=.5,o=mk(s);for(const[t,g]of[[0,1],[ur(.1,.16),.4]]){const m=mk(.2),f0=ur(180,300);for(const r of[1,1.7,2.6,3.6])mode(m,0,f0*r*ur(.95,1.05),1/r,ur(.03,.07));lay(o,m,g,t);lay(o,lpf(burst(.04,.012,0,SR/2),300),g*.6,t)}return fin(o,.85)},
  wbreak:()=>{const s=.8,o=mk(s);lay(o,burst(.004,.0006,0,SR/2),.7);lay(o,shield(2)(),.7);lay(o,pings(.3,35+(rnd()*25|0),.16,1200,6500,.001,.004,1.7,.002),.7);
    const cr=bpf(noise(.25),ur(500,900),1.5);tear(cr,.003,.015,.05);env(cr,.002,.08);lay(o,cr,.3,.02);return fin(o,.95)},
  snap:()=>{const s=.4,o=mk(s);lay(o,burst(.003,.0005,0,SR/2),1);lay(o,pings(.06,8+(rnd()*8|0),.025,1500,6000,.001,.004,1.3),.7);const m=mk(.2),f0=ur(260,420);for(const r of[1,2.76,5.4])mode(m,0,f0*r,1/r,ur(.03,.06));lay(o,m,.6);lay(o,thump(.1,160,90,.02),.4);return fin(o,.92)},
  grunt:vo('grunt'),pain:vo('pain'),death:vo('death'),roar:vo('roar'),cheer:vo('cheer'),
  /* a few men at once */
  crowdch:()=>{const s=1.3,o=mk(s);for(let j=0;j<7;j++){const k=pk(['cheer','cheer','roar']),x=VOC[k]();lay(o,x,ur(.4,1),ur(0,.35))}return fin(lpf(o,4500),.9,.005,.05)}};
/* ---- r9 sound9: every weapon sounds like itself ---- */
/* a weapon through the air: how long (s0..s1), the band it sweeps (fl..fh, Q), where the peak sits (pp); o: hi flick, low push of air (lf its low-pass), rough gating, a, d envelope powers */
const swingW=(s0,s1,fl,fh,Q,pp,o={})=>()=>{const s=ur(s0,s1),x=pink(s),n=x.length,bell=u=>u<pp?u/pp:max(0,(1-u)/(1-pp)),sh=(u,a,d)=>u<pp?pow(u/pp,a):pow(max(0,(1-u)/(1-pp)),d);
  for(let i=0;i<n;i++)x[i]*=sh(i/n,o.a||2.2,o.d||1.6);sweep(x,'bp',t=>{const b=bell(t/s);return fl+(fh-fl)*b*b},Q);if(o.rough)tear(x,.004,.014,o.rough);const out=norm(x);
  if(o.hi){const w=noise(s);for(let i=0;i<n;i++)w[i]*=sh(i/n,3,2);sweep(w,'bp',t=>fh*1.3*(.6+.4*bell(t/s)),12);lay(out,w,o.hi)}
  if(o.low){const w=lpf(pink(s),o.lf||200);for(let i=0;i<n;i++)w[i]*=sh(i/n,2,1.4);lay(out,w,o.low)}
  return fin(out,.85,.002,.02)};
/* the wet of a blow: a sweep of noise that falls (or rises) */
const wet=(len,a,f0,f1,tc,Q,g)=>{const w=noise(len);env(w,a,len*.3);sweep(w,'bp',t=>f1+(f0-f1)*exp(-t/tc),Q);return w};
Object.assign(SYN,{
  sw_knife:swingW(.11,.16,1700,5200,3,.55,{hi:.2,a:2.5,d:2}),
  sw_sword:swingW(.19,.26,650,3200,2.6,.6,{hi:.15}),
  sw_long:swingW(.32,.42,380,2200,2.2,.6,{hi:.1,low:.18,lf:300}),
  sw_falch:swingW(.24,.32,330,1700,1.8,.62,{low:.3,lf:240}),
  sw_great:swingW(.5,.65,110,900,1.3,.55,{low:.9,lf:150,a:2}),
  sw_axe:swingW(.19,.26,240,1250,1.5,.62,{low:.5,lf:200,d:2}),
  sw_pole:swingW(.28,.38,260,1500,1.6,.6,{low:.4,lf:220,hi:.1}),
  sw_mace:swingW(.15,.2,220,950,1.2,.65,{low:.6,lf:180,d:2.4}),
  sw_maul:swingW(.6,.78,85,520,1,.7,{low:1,lf:110,a:2.4,d:1.3}),
  sw_spear:swingW(.12,.17,1600,4600,.9,.45,{hi:.3,a:2,d:2.2}),
  sw_club:swingW(.22,.3,190,1100,1.1,.6,{low:.4,lf:220,rough:.3}),
  /* hits by how the wound looks */
  hslash:()=>{const s=.45,o=mk(s);lay(o,thump(.12,ur(150,180),ur(70,85),.025),.45);lay(o,lpf(burst(.05,.01,0,SR/2),1500),.3);lay(o,tear(burst(.16,.04,2200,10000,.002),.001,.003,.45),.6);
    lay(o,wet(.2,.006,2400,500,.05,4),.5,.004);for(let j=0,n=2+(rnd()*3|0);j<n;j++)lay(o,lpf(bpf(burst(.012,.002,0,SR/2),ur(1500,3500),3),4000),ur(.03,.07),ur(.08,.3));return fin(o,.92)},
  hchop:()=>{const s=.55,o=mk(s);lay(o,thump(.22,ur(120,150),ur(48,60),.05),.95);lay(o,lpf(burst(.08,.015,0,SR/2),1200),.5);lay(o,pings(.12,5+(rnd()*4|0),.07,700,3200,.002,.006,.9,.003),.5);
    lay(o,tear(burst(.1,.03,1500,8000,.002),.001,.003,.4),.3);lay(o,wet(.25,.015,1300,300,.08,4.5),.4,.01);return fin(o,.92)},
  hpunct:()=>{const s=.45,o=mk(s);lay(o,thump(.18,ur(105,125),ur(48,58),.04),.85);lay(o,lpf(burst(.05,.01,0,SR/2),800),.4);lay(o,bpf(burst(.03,.01,0,SR/2),ur(2000,3000),1.2),.2);
    lay(o,wet(.25,.012,1000,250,.09,5),.7,.008);lay(o,grains(.15,6,.08,500,1500,.006,1,2),.2,.05);return fin(o,.92)},
  pullout:()=>{const s=.32,o=mk(s),w=noise(.22);env(w,.03,.07);sweep(w,'bp',t=>350+900*min(1,t/.15),4.5);tear(w,.004,.012,.3);lay(o,w,.7);lay(o,lpf(burst(.05,.015,0,SR/2),500),.3,.01);return fin(o,.8,.004,.03)},
  htear:()=>{const s=.4,o=mk(s);lay(o,tear(burst(.2,.06,1200,8000,.002),.0008,.004,.15),.9);lay(o,tear(burst(.14,.05,300,1500,.002),.002,.008,.2),.4,.01);lay(o,thump(.1,ur(130,160),ur(65,80),.025),.45);
    lay(o,wet(.15,.01,1100,350,.06,4),.3,.03);return fin(o,.9)},
  hbruise:()=>{const s=.38,o=mk(s);lay(o,thump(.22,ur(95,115),ur(42,50),.06,.002,.3),1);lay(o,lpf(burst(.08,.03,0,SR/2),450),.5);lay(o,lpf(burst(.03,.008,0,SR/2),1800),.15);return fin(o,.92)},
  hsmash:()=>{const s=.7,o=mk(s);lay(o,burst(.005,.0009,500,9000),.4);lay(o,thump(.4,ur(80,95),ur(32,38),.1,.002,.4),1);lay(o,lpf(burst(.18,.05,0,SR/2),520),.7);
    lay(o,pings(.15,4+(rnd()*4|0),.06,500,2600,.003,.01,1),.5,.002);lay(o,wet(.2,.02,800,250,.07,3),.15,.03);return fin(o,.95)},
  mailthud:()=>{const s=.3,o=mk(s);lay(o,pings(s,28+(rnd()*20|0),.05,2800,9000,.004,.014,2),.55);lay(o,thump(.15,ur(110,130),ur(55,65),.04),.8);lay(o,lpf(burst(.06,.02,0,SR/2),600),.4);return fin(o,.88)},
  dent:()=>{const s=.5,o=mk(s);lay(o,burst(.008,.0012,500,9000),.35);lay(o,thump(.14,ur(140,160),ur(70,85),.03),.7);lay(o,plateM(s,ur(220,340),PLATE.slice(0,5),.05,.14),.8);return fin(o,.9)},
  helmring:()=>{const s=1.2,o=mk(s);lay(o,burst(.008,.001,700,13000),.35);lay(o,thump(.15,ur(150,180),ur(80,95),.03),.7);lay(o,plateM(s,ur(500,760),HELM,.5,.9),1);return fin(o,.9)},
  helmdent:()=>{const s=.8,o=mk(s);lay(o,burst(.01,.002,500,10000),.5);lay(o,thump(.18,ur(130,150),ur(65,80),.035),.7);lay(o,plateM(s,ur(300,460),HELM,.1,.25),.75);lay(o,pings(.2,14,.12,1500,6000,.002,.006,1.2,.01),.4);return fin(o,.92)},
  /* wood on wood: shafts and clubs */
  clack:()=>{const s=.4,o=mk(s);lay(o,burst(.008,.0012,600,8000),.55);const w=mk(.25),f0=ur(300,560);for(const r of[1,2.3,4.1,6.2])mode(w,0,f0*r*ur(.97,1.03),1/pow(r,.5),ur(.02,.05)/(1+r*.3));lay(o,w,1);lay(o,thump(.1,230,140,.015),.4);return fin(o,.9)},
  /* events */
  bonecrack:()=>{const s=.4,o=mk(s);lay(o,burst(.004,.0007,600,9000),.7);lay(o,pings(.14,5+(rnd()*4|0),.05,800,4500,.002,.007,.9),.9);lay(o,thump(.14,ur(120,140),ur(60,70),.035),.5);lay(o,lpf(burst(.1,.03,0,SR/2),500),.3,.02);return fin(o,.92)},
  shove:()=>{const s=.4,o=mk(s);lay(o,thump(.3,ur(85,100),ur(40,48),.06),.8);lay(o,lpf(burst(.14,.04,0,SR/2),1100),.5);lay(o,grains(.3,16,.12,400,2200,.003,1.5),.3,.004);const w=lpf(pink(.25),900);env(w,.02,.08);lay(o,w,.3);return fin(o,.9)},
  shsplit:()=>{const s=.65,o=mk(s);lay(o,burst(.005,.0008,500,9000),.6);const cr=bpf(noise(.35),ur(700,1100),1.8);tear(cr,.003,.014,.05);env(cr,.002,.12);lay(o,cr,.5,.004);
    lay(o,pings(.25,16+(rnd()*10|0),.15,1000,5000,.001,.004,1.6,.003),.6);lay(o,thump(.2,ur(140,160),ur(70,85),.04),.5);const w=mk(.3);for(const r of[1,1.5,2.2])mode(w,0,ur(190,330)*r,1/r,.15);lay(o,w,.3,.01);return fin(o,.93)},
  hook:()=>{const s=.55,o=mk(s);lay(o,hpf(grains(.35,30,.25,800,3500,.004,1.2),600),.5);lay(o,burst(.01,.002,700,7000),.35,.02);const w=mk(.25),f0=ur(380,520);for(const r of[1,2.7,5.1])mode(w,0,f0*r,1/r,.06);lay(o,w,.6,.27);lay(o,thump(.12,140,80,.025),.6,.27);return fin(o,.9)},
  trip:()=>{const s=.5,o=mk(s),w=noise(.25);env(w,.03,.08);sweep(w,'bp',t=>600+1200*min(1,t/.2),1.2);lay(o,w,.35);lay(o,thump(.2,ur(100,120),ur(48,58),.04),.9,.08);lay(o,lpf(burst(.08,.03,0,SR/2),700),.4,.08);const c=lpf(pink(.3),1500);env(c,.05,.1);lay(o,c,.25,.1);return fin(o,.9)},
  cleave:()=>{const s=.8,o=mk(s);lay(o,SYN.swingh(),.8);lay(o,thump(.25,ur(95,110),ur(45,55),.06),.5,.12);return fin(o,.88)},
  pin:()=>{const s=.7,o=mk(s);lay(o,thump(.25,ur(95,110),ur(42,50),.07),1);lay(o,wet(.3,.02,1000,260,.1,5),.5,.012);lay(o,lpf(burst(.1,.03,0,SR/2),600),.4);lay(o,buzz(.45,ur(60,85),.15),.28,.03);return fin(o,.92)}});
/* the beds: stereo loops (wrapped, so they loop without a seam) */
function wrapAdd(L,R,x,t0,g,pan){const n=L.length,n0=round(t0*SR),gl=g*cos((pan+1)*PI/4),gr=g*sin((pan+1)*PI/4);for(let i=0;i<x.length;i++){const j=(n0+i)%n;L[j]+=x[i]*gl;R[j]+=x[i]*gr}}
function cyc(x,fn){const n=x.length,y=new Float32Array(2*n);y.set(x);y.set(x,n);fn(y);x.set(y.subarray(n));return x}
/* make a noise loop seamless: the last xf seconds are faded into the start */
function loopify(x,xf){const k=N(xf),n=x.length-k,o=new Float32Array(n);for(let i=0;i<n;i++)o[i]=x[i];for(let i=0;i<k;i++){const u=i/k;o[i]=x[i]*sin(u*PI/2)+x[n+i]*cos(u*PI/2)}return o}
function smear(x){const n=x.length,y=Float32Array.from(x);for(const[d,g]of[[.023,.35],[.041,.27],[.067,.2],[.097,.14],[.13,.1]]){const k=round(d*SR);for(let i=0;i<n;i++)y[i]+=g*x[(i-k+n)%n]}x.set(y);return x}
const BED={
  crowd:function*(){const s=8,L=mk(s),R=mk(s);for(let j=0;j<72;j++){const k=pk(['roar','roar','cheer','pain','grunt']),d=ur(.5,1.6),f0=ur(120,215),x=vox(d,{f0,fp:[[0,.9],[.3,ur(1,1.15)],[1,ur(.75,.95)]],vs:[[0,pk(['u','U','a'])],[.25,pk(['A','a','o','e'])],[1,pk(['a','o','u'])]],av:[[0,0],[.15,1],[.75,.8],[1,0]],ah:[[0,.7],[.15,.25],[1,.35]],eff:ur(.7,1),rough:ur(.2,.5)});
      wrapAdd(L,R,x,ur(0,s),ur(.25,1)*(k==='grunt'?.5:1),ur(-.9,.9));yield}
    const h=loopify(lpf(pink(s+.5),900),.5);for(let i=0;i<h.length;i++)h[i]*=.6+.4*sin(TAU*i/h.length*3);
    for(const x of[L,R]){cyc(x,y=>lpf(y,3200));smear(x);norm(x,1);for(let i=0;i<x.length;i++)x[i]+=h[i]*.25}yield;return[norm(L,.6),norm(R,.6)]},
  clatter:function*(){const s=8,L=mk(s),R=mk(s);for(let j=0;j<120;j++){const r=rnd(),x=r<.45?SYN.clash1():r<.75?SYN.shield():r<.85?SYN.clank():r<.93?SYN.cut():SYN.kick();lpf(x,ur(1400,3000));wrapAdd(L,R,x,ur(0,s),ur(.06,.45),ur(-.9,.9));yield}
    for(const x of[L,R])smear(x);return[norm(L,.6),norm(R,.6)]},
  wind:function*(){const s=10,a=ur(0,TAU),b=ur(0,TAU),out=[];for(let c=0;c<2;c++){const y=mk(s+1);let p=0;for(let i=0;i<y.length;i++){p=p*.998+wn()*.06;y[i]=p}hpf(y,30);lpf(y,380);const x=norm(loopify(y,1),1);
      const hi=norm(loopify(lpf(hpf(noise(s+1),2500),7000),1),1);for(let i=0;i<x.length;i++){const t=i/SR,g=.55+.45*(.5*sin(TAU*t/s+a)+.3*sin(TAU*t/s*2+b)+.2*sin(TAU*t/s*5));x[i]=x[i]*g+hi[i]*g*g*.05}out.push(x);yield}
    return[norm(out[0],.5),norm(out[1],.5)]},
  ir:function*(){const s=1.5,L=mk(s),R=mk(s);for(const o of[L,R]){const n=o.length,p0=N(.012);for(let i=p0;i<n;i++){const t=i/SR;o[i]=wn()*exp(-t/.19)*min(1,(t-.012)/.025)}
      let y=0;for(let i=0;i<n;i++){const t=i/SR,a=exp(-TAU*(9000*exp(-t/.35)+600)/SR);y=a*y+(1-a)*o[i];o[i]=y}
      for(const[t,g]of[[ur(.004,.007),.5],[ur(.015,.03),.25],[ur(.03,.06),.18],[ur(.05,.09),.12]])o[N(t)]+=g*(rnd()<.5?-1:1)*.2;yield}return[L,R]}};
/* level, kind (for the budgets), how much a culled one feeds the bed, pitch spread, priority, variants */
const DEF={};
for(const[n,v,lvl,cat,fold,vr,pr]of[
  ['clash0',4,.5,'clash',.3,.05,2],['clash1',4,.78,'clash',1,.05,3],['clash2',4,.95,'clash',1.2,.04,4],['clank',3,.9,'clash',1,.05,3],['wparry',3,.75,'clash',.8,.06,3],
  ['scrape',4,.34,'clash',.2,.05,2],['grind',3,.3,'clash',.1,.06,1],['shield',4,.9,'clash',1,.06,3],['shield2',3,1,'clash',1.2,.05,4],['boss',3,.85,'clash',1,.05,3],['buckler',2,.8,'clash',1,.05,3],['shaxe',2,1,'clash',1.2,.05,4],
  ['cut',4,.85,'hit',.8,.06,4],['stab',3,.8,'hit',.7,.06,4],['crush',3,.95,'hit',.9,.06,4],['crunch',3,1,'hit',1,.04,5],['kick',3,.7,'hit',.5,.07,3],
  ['mailhit',3,.45,'hit',.2,.05,2],['platehit',3,.6,'hit',.3,.05,3],['helmhit',2,.7,'hit',.4,.05,3],
  ['jingle',5,.13,'jingle',0,.08,0],['clink',4,.11,'jingle',0,.08,0],['step',6,.16,'foot',0,.08,0],['run',4,.23,'foot',0,.08,0],['land',2,.4,'foot',0,.06,1],['kneel',2,.4,'fall',0,.06,2],
  ['fall0',3,.75,'fall',.4,.05,3],['fall1',3,.8,'fall',.4,.05,3],['fall2',3,.85,'fall',.4,.05,3],
  ['swing',4,.36,'whoosh',0,.07,1],['swingh',3,.46,'whoosh',0,.06,1],['thrust',3,.32,'whoosh',0,.07,1],['dodge',3,.28,'whoosh',0,.07,1],
  ['bow',3,.5,'arrow',.1,.05,2],['xbow',3,.7,'arrow',.1,.04,2],['xspan',2,.22,'gear',0,.04,0],['latch',2,.32,'gear',0,.04,1],['bowdraw',2,.14,'gear',0,.05,0],
  ['awhoosh',4,.32,'arrow',0,.08,1],['aflesh',3,.6,'arrow',.2,.06,3],['ashield',3,.68,'arrow',.2,.06,2],['aground',3,.32,'arrow',0,.08,1],
  ['clatm',3,.45,'gear',0,.06,2],['clatw',2,.4,'gear',0,.06,1],['wbreak',2,1,'hit',1,.04,5],['snap',2,.85,'hit',.6,.05,4],
  ['grunt',6,.17,'voice',0,0,2],['pain',6,.21,'voice',0,0,3],['death',4,.2,'voice',0,0,3],['roar',3,.26,'voice',0,0,3],['cheer',4,.16,'voice',0,0,2],['crowdch',2,.4,'voice',0,.04,3]
])DEF[n]={n:v,lvl,cat,fold,vr,pr};
/*r9 sound9: weapon sounds (level, kind, fold, pitch spread, priority)*/
for(const[n,v,lvl,cat,fold,vr,pr]of[
  ['sw_knife',2,.3,'whoosh',0,.07,1],['sw_sword',3,.34,'whoosh',0,.07,1],['sw_long',2,.38,'whoosh',0,.06,1],['sw_falch',2,.4,'whoosh',0,.06,1],['sw_great',2,.42,'whoosh',0,.05,1],['sw_axe',3,.4,'whoosh',0,.06,1],
  ['sw_pole',2,.4,'whoosh',0,.06,1],['sw_mace',3,.38,'whoosh',0,.06,1],['sw_maul',2,.42,'whoosh',0,.05,1],['sw_spear',3,.3,'whoosh',0,.07,1],['sw_club',3,.38,'whoosh',0,.07,1],
  ['hslash',3,.8,'hit',.8,.06,4],['hchop',3,.9,'hit',.9,.06,4],['hpunct',3,.8,'hit',.7,.06,4],['pullout',2,.35,'hit',.2,.06,2],['htear',3,.8,'hit',.8,.06,4],['hbruise',3,.85,'hit',.8,.06,4],['hsmash',3,.95,'hit',1,.05,5],
  ['mailthud',2,.5,'hit',.2,.05,2],['dent',2,.65,'hit',.3,.05,3],['helmring',2,.75,'hit',.4,.05,3],['helmdent',2,.75,'hit',.4,.05,3],['clack',3,.75,'clash',.8,.06,3],
  ['bonecrack',3,.8,'ev',.6,.05,4],['shove',3,.7,'ev',.5,.06,3],['shsplit',2,.9,'ev',1,.05,4],['hook',2,.6,'ev',.5,.05,3],['trip',2,.6,'ev',.4,.06,3],['cleave',2,.45,'ev',0,.05,2],['pin',2,.8,'ev',.7,.05,4]
])DEF[n]={n:v,lvl,cat,fold,vr,pr};

/* the order they are made in after the first click: the common ones first */
const ORDER=['clash1','shield','cut','step','swing','clash2','clash0','run','stab','crush','sw_sword','sw_axe','sw_spear','sw_mace','hslash','hchop','hpunct','hbruise','hsmash','clack','sw_long','sw_club','sw_knife','sw_falch','sw_great','sw_pole','sw_maul','htear','pullout','mailthud','dent','helmring','helmdent','bonecrack','shove','shsplit','hook','trip','cleave','pin','jingle','fall0','fall1','fall2','swingh','thrust','shield2','boss','scrape','mailhit','platehit','bow','xbow','awhoosh','aflesh','ashield','aground','clank','wparry','crunch','kick','helmhit','clink','land','kneel','dodge','grind','buckler','shaxe','clatm','clatw','wbreak','snap','latch','xspan','bowdraw','grunt','pain','death','roar','cheer','crowdch'];
const CACHE={};
/* one variant as samples (cached per rate) */
function gen(n,i,sr){const c=CACHE[sr]||(CACHE[sr]={}),k=n+'#'+i;if(c[k])return c[k];SR=sr;let h=7;for(const ch of n)h=(h*31+ch.charCodeAt(0))|0;rnd=mulb(h*977+i*7919+11);
  let r=SYN[n]?SYN[n]():null;if(!r&&BED[n]){const it=BED[n]();let x;while(!(x=it.next()).done);r=x.value}rnd=Math.random;return c[k]=r}

/* =================================================================== the engine: a graph on any BaseAudioContext */
const NV=24;
function Engine(ctx,o={}){const E={ctx,bank:{},bed:{},voices:[],jobs:[],ready:false,stole:0,drop:0};const sr=ctx.sampleRate;
  /* volume first, then a gentle compressor that glues, then a fast limiter that never lets it clip */
  const M=ctx.createGain();M.gain.value=o.vol??1;E.M=M;
  const comp=ctx.createDynamicsCompressor();comp.threshold.value=-16;comp.knee.value=10;comp.ratio.value=2.5;comp.attack.value=.005;comp.release.value=.25;
  const lim=ctx.createDynamicsCompressor();lim.threshold.value=-6;lim.knee.value=0;lim.ratio.value=20;lim.attack.value=.001;lim.release.value=.1;
  M.connect(comp);comp.connect(lim);lim.connect(ctx.destination);
  const dry=ctx.createGain();dry.gain.value=1;dry.connect(M);
  const rin=ctx.createGain(),conv=ctx.createConvolver(),wet=ctx.createGain();wet.gain.value=.5;rin.connect(conv);conv.connect(wet);wet.connect(M);
  const bus=ctx.createGain(),blp=ctx.createBiquadFilter();blp.type='lowpass';blp.frequency.value=9000;bus.connect(blp);blp.connect(M);const bs=ctx.createGain();bs.gain.value=.2;blp.connect(bs);bs.connect(rin);E.blp=blp;
  for(let i=0;i<NV;i++){const lp=ctx.createBiquadFilter();lp.type='lowpass';lp.Q.value=.5;lp.frequency.value=18000;const g=ctx.createGain();g.gain.value=0;const s=ctx.createGain();s.gain.value=0;lp.connect(g);
    let p=null;if(ctx.createStereoPanner){p=ctx.createStereoPanner();g.connect(p);p.connect(dry);p.connect(s)}else{g.connect(dry);g.connect(s)}s.connect(rin);E.voices.push({lp,g,p,s,end:0,t0:0,lvl:0,len:1,src:null})}
  const buf=(x)=>{const st=Array.isArray(x),b=ctx.createBuffer(st?2:1,(st?x[0]:x).length,sr);if(st){b.getChannelData(0).set(x[0]);b.getChannelData(1).set(x[1])}else b.getChannelData(0).set(x);return b};
  /* jobs: every variant of every sound, then the reverb and the beds */
  for(const n of ORDER)for(let i=0;i<DEF[n].n;i++)E.jobs.push(['s',n,i]);
  E.jobs.splice(6,0,['ir','ir',0]);if(o.bed!==false)E.jobs.push(['b','wind',0],['b','clatter',0],['b','crowd',0]);
  let cur=null;
  E.work=ms=>{const t0=performance.now();while(E.jobs.length&&(ms===undefined||performance.now()-t0<ms)){const j=E.jobs[0];const C=CACHE[sr]||(CACHE[sr]={}),key=j[1]+'#'+j[2];
      if(j[0]==='s'||C[key]){const x=gen(j[1],j[2],sr);done(j,x);continue}
      /* the big ones are made a slice at a time */
      if(!cur){SR=sr;rnd=mulb(j[1].length*131+17);cur=BED[j[1]]();cur.rnd=rnd}rnd=cur.rnd;SR=sr;const r=cur.next();rnd=Math.random;if(r.done){C[key]=r.value;cur=null;done(j,r.value)}}
    E.ready=!!E.bank.clash1;return!E.jobs.length};
  function done(j,x){E.jobs.shift();if(!o.keep){const C=CACHE[sr];if(C)delete C[j[1]+'#'+j[2]]}if(j[0]==='s'){(E.bank[j[1]]||(E.bank[j[1]]=[])).push(buf(x));return}if(j[0]==='ir'){conv.buffer=buf(x);return}
    const src=ctx.createBufferSource();src.buffer=buf(x);src.loop=true;const g=ctx.createGain();g.gain.value=0;src.connect(g);g.connect(bus);src.start(ctx.currentTime+.05,ur(0,4));E.bed[j[1]]={src,g}}
  const last={};
  E.play=(n,t,g,pan,lp,send,rate,pr,v,ck)=>{const B=E.bank[n];if(!B||!B.length){E.drop++;return false}let i=v===undefined?(Math.random()*B.length|0):v%B.length;if(v===undefined&&B.length>1&&i===last[n])i=(i+1)%B.length;last[n]=i;const b=B[i];
    t=max(t,ctx.currentTime);if(ck)for(const x of E.voices)if(x.ck===ck&&x.end>t+.05){try{x.g.gain.cancelScheduledValues(t);x.g.gain.setTargetAtTime(0,t,.035);x.src.stop(t+.25)}catch(e){}x.end=t+.25;x.lvl*=.3;x.ck=0}let V=null,bl=1e9,bv=null;const lv=g*(1+pr*.25);for(const x of E.voices){if(x.end<=t){V=x;break}const l=x.lvl*exp(-3*(t-x.t0)/x.len);if(l<bl){bl=l;bv=x}}
    if(!V){if(bl>lv*.7){E.drop++;return false}V=bv;E.stole++;try{V.g.gain.cancelScheduledValues(t);V.g.gain.setTargetAtTime(0,t,.003);V.src.stop(t+.015)}catch(e){}t+=.016}
    V.g.gain.setValueAtTime(g,t);V.lp.frequency.setValueAtTime(lp,t);if(V.p)V.p.pan.setValueAtTime(pan,t);V.s.gain.setValueAtTime(send,t);
    const s=ctx.createBufferSource();s.buffer=b;s.playbackRate.value=rate;s.connect(V.lp);s.start(t);s.onended=()=>{try{s.disconnect()}catch(e){}};
    V.src=s;V.t0=t;V.len=b.duration/rate;V.end=t+V.len;V.lvl=lv;V.ck=ck||0;return true};
  E.bedSet=(t,cr,cl,wi,lp)=>{const L=[['crowd',cr*.34],['clatter',cl*.3],['wind',wi*.12]];for(const[k,v]of L){const b=E.bed[k];if(b)b.g.gain.setTargetAtTime(v,max(t,ctx.currentTime),.45)}if(lp)blp.frequency.setTargetAtTime(lp,max(t,ctx.currentTime),.3)};
  E.vol=v=>M.gain.setTargetAtTime(v,ctx.currentTime,.05);
  return E}

/* =================================================================== state, settings */
const S={on:false/*lead r9: off unless the player turns it on*/,vol:.7,seen:0,rest:0,kz:1,rind:1e9,I:0,Id:0,E:null,ctx:null,err:null,rec:null,brec:null,vt:0,V:null,rk:1,bt:-9,fold:0,foldR:0,tok:{},uis:[],
  stat:{play:0,cull:0,fold:0,over:0,ms:0,steps:0,by:{}},chq:[],drops:[],aSeen:null,aArr:null,sSeen:null,sArr:null,iSeen:null,iArr:null};
try{const a=PAGE&&localStorage.getItem('battlehold.sound2'),b=PAGE&&localStorage.getItem('battlehold.vol');if(a!==null&&a!==false)S.on=a!=='0';if(b!==null&&b!==false&&isFinite(+b))S.vol=clamp(+b,0,1)}catch(e){}
let mr=mulb(90210);const R=()=>mr(),rr=(a,b)=>a+(b-a)*R();/* own random numbers for every mixing choice */
const curve=v=>2*v*v;/* the slider is in loudness steps; .7 is about unity */
function start(){if(!AC||!S.on)return;try{if(!S.ctx){S.ctx=new AC({latencyHint:'interactive'});S.E=Engine(S.ctx,{vol:curve(S.vol)});pump()}if(S.ctx.state!=='running')S.ctx.resume()}catch(e){S.err=e}}
const SLICE=PAGE&&G.matchMedia&&matchMedia('(pointer:coarse)').matches?3:5;
function pump(){const E=S.E;if(!E)return;const end=E.work(SLICE);if(!end)setTimeout(pump,14)}
if(PAGE&&AC){const go=()=>{start();if(S.ctx&&S.ctx.state==='running')for(const k of['pointerdown','keydown','touchend'])removeEventListener(k,go,true)};for(const k of['pointerdown','keydown','touchend'])addEventListener(k,go,true);
  document.addEventListener('visibilitychange',()=>{if(!S.ctx)return;if(document.hidden)S.ctx.suspend();else if(S.on)S.ctx.resume()});
  setInterval(()=>{const c=S.ctx;if(c&&c.state==='running'&&S.E&&!S.E.jobs.length&&!view()&&c.currentTime-(S.seen||0)>4){S.rest=1;c.suspend()}},2000)}

/* =================================================================== mixing */
const now=()=>S.rec?S.vt:S.ctx?S.ctx.currentTime:0;
function view(){const V=F.view;if(V&&V.ppm&&V.w>10)return V;const B=G.Camp&&G.Camp.Battle;if(B&&B.cur&&B._t){const gl=B._t.gl,bt=PAGE&&document.getElementById('battle');if(gl&&gl.V&&gl.V.w>10&&!(bt&&bt.hidden))return gl.V}return null}
const live=()=>S.on&&(S.rec||S.E&&S.E.ready&&S.ctx.state==='running');
const REF=6;
function place(V,x,y,z){const C=cos(V.yaw),Sn=sin(V.yaw),dx=x-V.x,dy=y-V.y,sx=dx*C-dy*Sn,gy=dx*Sn+dy*C,hw=V.w/V.ppm*.5,hh=V.h/V.ppm*.5/max(.25,sin(V.pitch)),hl=.7*sqrt(hw*hh)+1.5,d=sqrt(sx*sx+gy*gy+hl*hl+(z||0)*(z||0)*.2);
  let g=pow(min(1,REF/d),.85);const ex=max(0,abs(sx)-hw)/hw+max(0,abs(gy)-hh)/hh;if(ex>0)g*=exp(-1.3*ex);
  return{g,pan:clamp(sx/(hw*1.15),-1,1)*.8,lp:clamp(20000*exp(-(d-4)/45),700,20000),send:clamp(.08+d/90,.08,.55),d,dg:sqrt(sx*sx+gy*gy)}}
const BUD={clash:[26,8],hit:[22,6],foot:[16,5],jingle:[9,3],whoosh:[14,4],arrow:[16,6],fall:[8,3],voice:[2.2,2],gear:[8,3],ev:[8,4]};
function take(c){const b=BUD[c];if(!b)return true;const t=now();let k=S.tok[c];if(!k)k=S.tok[c]={n:b[1],t};k.n=min(b[1],k.n+(t-k.t)*b[0]*S.kz);k.t=t;if(k.n<1)return false;k.n-=1;return true}
/* o: g gain, rate, dl delay (s), v variant, lp scale */
function emit(n,x,y,z,o={}){const V=S.V,d=DEF[n];if(!V||!d)return 0;const P=place(V,x,y,z);let g=P.g*(o.g??1)*d.lvl;
  /* zoomed out, only what happens near the middle of the view is heard one by one: the rest is the bed */
  if(g<.012||P.dg>S.rind){S.fold+=g*d.fold;S.stat.cull++;return 0}
  if(!take(d.cat)){S.fold+=g*d.fold;S.stat.over++;return 0}
  const rate=(o.rate??1)*(d.vr?rr(1-d.vr,1+d.vr):1)*S.rk,t=now()+(o.dl||0)+.004,lp=min(20000,P.lp*(o.lp||1)),send=P.send*(S.rk<1?1.6:1);
  S.stat.play++;S.stat.by[n]=(S.stat.by[n]||0)+1;
  if(S.rec){S.rec.push([t,n,g,P.pan,lp,send,rate,d.pr,o.v,o.ck]);return g}
  if(S.E)S.E.play(n,t,g,P.pan,lp,send,rate,d.pr,o.v,o.ck);return g}
const at=(m,n,o)=>emit(n,m.x,m.y,1,o);
const lc=(n,C,o)=>C?emit(n,C[0],C[1],C[2],o):0;

/* what the weapons are made of */
const MAT={w_sword:'steel',w_long:'steel',w_falch:'steel',w_great:'steel',w_knife:'steel',o_knife:'steel',o_falch:'steel',w_axe:'head',w_pole:'head',w_mace:'blunt',w_maul:'blunt',w_club:'wood',w_spear:'wood',w_xbow:'wood'};
const mat=(m,off)=>off?(MAT[m.sh]||'steel'):(MAT[m.w]||'steel');
const heavyW=m=>{const k=F.W[m.w]&&F.W[m.w].kind;return k==='two'||k==='axe'};
/* a voice: one man keeps his own (variant from his seed, a little pitch of his own), at most one shout every 1.6 s each */
function voice(m,n,p,o={}){if(R()>p)return;const s=SM.get(m);if(s&&now()-s.vc<1.6)return;if(m.lost&&m.lost&4)return;if(s)s.vc=now();const sd=(m.seed||0)>>>0;emit(n,m.x,m.y,1.6,{v:sd%7,rate:.9+(sd%11)*.02*(m.st===2?.8:1),...o})}

/* =================================================================== hooks */
let inW=null;
const oC=PLUG.clash;PLUG.clash=(a,d,q,how,C,dir,push)=>{const r=oC?oC(a,d,q,how,C,dir,push):undefined;if(live())try{clashS(a,d,q||{},how,C,push||1)}catch(e){S.err=e}return r};
const pairK=(a,d)=>{const x=(a.seed||1)>>>0,y=(d.seed||2)>>>0;return x<y?x*7919+y:y*7919+x};
function clashS(a,d,q,how,C,push){if(!S.V||!C)return;const ck=pairK(a,d);const im=F.IMPACT&&F.IMPACT.last,hv=q.heavy||push>1.35,e=clamp(.55+.12*(im?im.vn:2.5)+(hv?.3:0)+(q.tap?-.35:0),.3,1.3);
  if(how==='shield'){const sh=d.sh||'';if(q.kick){lc('kick',C,{g:.9});lc('shield',C,{g:.6});return}if(q.shield){lc('shield',C,{g:.9,rate:.9});lc('shield',C,{g:.5,dl:.012});return}
    const ma=mat(a,q.off);if(sh==='sh_buck'){lc('buckler',C,{g:e});return}
    lc(ma==='head'&&!q.tap?'shaxe':hv||e>1?'shield2':'shield',C,{g:e*(ma==='blunt'?1.1:1)});
    if((sh==='sh_round'||sh==='sh_heat'||sh==='sh_kite')&&R()<.3)lc('boss',C,{g:e*.6,dl:.002});else if(ma==='steel'&&R()<.25)lc('clash0',C,{g:.25});return}
  /* blade, haft or off hand */
  const ma=mat(a,q.off),md=how==='off'?mat(d,1):mat(d,0);
  if(q.tap){lc('clash0',C,{g:q.n==='beat'?.75:q.n==='press'?.4:.55,ck,rate:rr(1,1.15)});if(q.n==='press')lc('scrape',C,{g:.4});return}
  if(G.Arms&&G.Arms.on&&clashR9(a,d,q,how,C,e,hv,ck,ma,md))return;/*r9 sound9: by weapon pair*/
  if(md==='wood'||ma==='wood'){lc('wparry',C,{g:e,ck});return}
  if(ma==='blunt'||md==='blunt'||ma==='head'){lc('clank',C,{g:e,ck,rate:ma==='blunt'?.9:1});return}
  lc(hv||e>1.05?'clash2':'clash1',C,{g:e,ck,rate:(F.W[a.w]&&F.W[a.w].kind==='two')?rr(.85,.92):1})}
/*r9 sound9: weapon on weapon, by the pair. Returns true when it made the sound.*/
const LIGHT={w_knife:1.18,o_knife:1.18,w_sword:1.08,o_falch:1,w_falch:.98,w_long:1,w_great:.86};
function clashR9(a,d,q,how,C,e,hv,ck,ma,md){const wa=q.off?a.sh:a.w,wd=how==='off'?d.sh:d.w;
  if(ma==='wood'&&md==='wood'){lc('clack',C,{g:e,ck,rate:wa==='w_club'||wd==='w_club'?.88:1.05});return true}
  if(ma==='wood'||md==='wood'){const o=ma==='wood'?md:ma;if(o==='steel')return false;lc('clack',C,{g:e,ck,rate:.92});lc('clank',C,{g:e*.5,ck,rate:.9,dl:.004});return true}
  if(ma==='steel'&&md==='steel'){const r=((LIGHT[wa]||1)+(LIGHT[wd]||1))/2;lc(hv||e>1.05||r<.93?'clash2':'clash1',C,{g:e,ck,rate:r});return true}
  /* a heavy head on a blade: it clanks, the blade rings under it. Head on head: two dull knocks. */
  if(ma==='steel'||md==='steel'){const hd=ma==='steel'?md:ma;lc('clank',C,{g:e,ck,rate:hd==='blunt'?.88:1});lc('clash0',C,{g:.3,ck,rate:.8,dl:.003});return true}
  lc('clank',C,{g:e*1.05,ck,rate:.85});lc('clank',C,{g:e*.4,ck,rate:.72,dl:.014});return true}
/* a blow on the body: the wound lane has decided the kind (it may turn a cut into a crush on mail) and whether a part came off */
const oW=PLUG.wound;PLUG.wound=(a,d,q,C,dir,dmg)=>{if(!live())return oW?oW(a,d,q,C,dir,dmg):undefined;const w0=inW;inW={d,w:null,sev:0};let r;try{r=oW?oW(a,d,q,C,dir,dmg):undefined}finally{const I=inW;inW=w0;try{woundS(a,d,q||{},C,dmg||0,I)}catch(e){S.err=e}}return r};
function woundS(a,d,q,C,dmg,I){if(!S.V)return;const P=C||[d.x,d.y,1.2],w=I.w,k=w?w.k:(F.W[a.w]?{blade:'cut',two:a.w==='w_maul'?'crush':'cut',axe:a.w==='w_axe'?'cut':'crush',spear:'stab'}[F.W[a.w].kind]:'crush')||'crush';
  if(q.kick||q.body){lc('kick',P,{g:clamp(.6+dmg*.3,.5,1.1)});voice(d,'grunt',.35,{dl:.03});return}
  if(q.shield){lc('shield',P,{g:.7});lc('kick',P,{g:.8});return}
  const s=w?w.s:clamp(dmg/2,.2,1),g=clamp(.55+.5*s,.5,1.15);
  if(I.sev){lc('crunch',P,{g:1.1});lc(k==='crush'?'crush':'cut',P,{g:.8});return}
  /* gore off: dry blows, no wet */
  const head=w&&w.j===2,helm=d.look&&d.look.helm&&d.look.helm!=='none'&&d.look.helm!=='m_hood';
  const A9=G.Arms,lb=A9&&A9.on&&d.lb&&d.lb.T===F.T&&d.lb.a===a?d.lb:null;
  if(lb&&F.gore!==0){hitR9(a,d,lb,P,g,head&&helm,w);return}
  if(F.gore===0)lc(k==='crush'?'crush':'kick',P,{g:g*.9});else lc(k==='stab'?'stab':k==='crush'?'crush':'cut',P,{g});
  if(head&&helm)lc('helmhit',P,{g:g*(k==='crush'?1:.7)});else if(d.st===2)lc('platehit',P,{g:g*.7});else if(d.st===1)lc('mailhit',P,{g:g*.8})}
/*r9 sound9: a blow by how the wound looks (lb.v), the armour it met (lb.ar, d.st) and the weapon*/
const FLV={slash:'hslash',chop:'hchop',puncture:'hpunct',tear:'htear',bruise:'hbruise',smash:'hsmash'},WRT={w_maul:.88,w_mace:.95,w_great:.92,w_pole:.96,w_falch:.96,w_knife:1.1,o_knife:1.1,w_sword:1.03};
function hitR9(a,d,lb,P,g,hm,w){const v=lb.v,n=FLV[v]||'hbruise',dull=v==='bruise'||v==='smash',ar=lb.ar==null?1:lb.ar,armd=d.st>=1&&ar<.97,rt=WRT[lb.w]||1;
  lc(n,P,{g:g*(armd?(dull?.8:.9):1),rate:rt});
  if(v==='puncture'&&!lb.lethal)lc('pullout',P,{g:g*.6,dl:rr(.16,.26)});
  if(!armd)return;const ag=clamp(.6+(1-ar)*1.2,.6,1.1);
  if(hm)lc(dull?'helmring':'helmhit',P,{g:g*ag*(dull?.85:.7)});else if(d.st===2)lc(dull?'dent':'platehit',P,{g:g*ag*.7});else lc(dull?'mailthud':'mailhit',P,{g:g*ag*.8})}
/*r9 sound9: the weapon lanes' events (Arms.ev) each get a sound; nothing when Arms.on is 0*/
function hearR9(n,o){const A=G.Arms;if(!A||!A.on||!live()||!S.V)return;const m=o.m,a=o.a;
  switch(n){
    case'knock':if(m){at(m,'shove',{g:clamp(.55+.3*(o.force||1),.5,1)});if(m.st>=1)at(m,m.st===2?'clink':'jingle',{g:.6,dl:.02});voice(m,'grunt',.5,{dl:.03})}break;
    case'down':if(m){at(m,'kneel',{g:.9,dl:.1});voice(m,'pain',.6,{dl:.08})}break;
    case'bone':if(m){at(m,'bonecrack',{g:1});voice(m,'pain',.8,{dl:.05})}break;
    case'helm':if(m)emit('helmdent',m.x,m.y,1.7,{g:1});break;
    case'split':if(m)at(m,'shsplit',{g:1});break;
    case'hook':if(m)at(m,'hook',{g:1});break;
    case'trip':if(m){at(m,'trip',{g:1});voice(m,'grunt',.6,{dl:.12})}break;
    case'cleave':if(a)at(a,'cleave',{g:.9});if(o.ms)for(let i=0;i<o.ms.length&&i<3;i++)at(o.ms[i],'hchop',{g:.8,dl:.025+.03*i});break;
    case'pin':if(m){at(m,'pin',{g:1});voice(m,'pain',.6,{dl:.06})}break;
    case'halfsword':if(a)at(a,'scrape',{g:.3,rate:.8});break;
    case'mordhau':if(a)at(a,'clank',{g:.6,rate:.95});break}}
if(G.Arms&&G.Arms.hear)G.Arms.hear.push(hearR9);
const oWd=H.wounded;H.wounded=(m,w)=>{if(oWd)oWd(m,w);if(inW&&inW.d===m&&!inW.w)inW.w=w};
const oSv=H.sever;H.sever=(m,j,dir,a,q,C)=>{if(oSv)oSv(m,j,dir,a,q,C);if(!live())return;if(inW&&inW.d===m){inW.sev=j;return}try{if(S.V){lc('crunch',C||[m.x,m.y,1],{g:1})}}catch(e){S.err=e}};
const oWr=H.wrecked;H.wrecked=(k,m,a)=>{if(oWr)oWr(k,m,a);if(!live()||!S.V||!m)return;try{if(k==='shield')at(m,'wbreak',{g:1.1});else if(k==='haft')at(m,'snap',{g:1});else if(k==='helm'){at(m,'helmhit',{g:1.1});S.drops.push([F.T+rr(.45,.7),m.x+rr(-.8,.8),m.y+rr(-.8,.8),'clatm'])}}catch(e){S.err=e}};

/* the tick: footsteps, armour, swings, falls, arrows, dropped gear, scrapes and binds, the bed */
const HZ=typeof Body!=='undefined'?Body.HZ:2,BANGT=[.30,.56];
const oT=PLUG.tick;PLUG.tick=(dt,men,T)=>{const r=oT?oT(dt,men,T):undefined;if(live()){const t0=S.prof?performance.now():0;try{tick(dt,men||F.men,T)}catch(e){S.err=e}if(S.prof){S.stat.ms+=performance.now()-t0;S.stat.steps++}}else{S.V=null;if(S.rest&&S.on&&S.ctx&&S.ctx.state==='suspended'&&!document.hidden&&view()){S.rest=0;S.ctx.resume()}}return r};
const SM=new WeakMap(),mkS=m=>({m,tk:-9,vc:-9,c:null,f:0,air:0,hz:1,l0:-9,l1:-9,u0:1,u1:1,sw:0,ph:0,bang:null,bd:-9,sc:-9,fT:-9,kT:-9});let tickN=0,nearN=-99;const NEAR=[];
function seen(key,arr){/* new entries since last look; on a new array everything already in it counts as old */if(S[key+'Arr']!==arr){S[key+'Arr']=arr;S[key+'Seen']=new WeakSet(arr);return null}return S[key+'Seen']}
function tick(dt,men,T){const V=S.V=view();if(!V)return;S.seen=now();S.rk=(F.cine<1?.74:1)*(F.slow<1?.86:1);
  const hw=V.w/V.ppm*.5,hh=V.h/V.ppm*.5/max(.25,sin(V.pitch)),ext=sqrt(hw*hh);S.kz=clamp(13/ext,.35,1);S.rind=max(14,.42*ext);const r2=(max(hw,hh)*1.6+8)**2,k2=hw*hh*1.5+16,tn=now(),steps=[];
  /* every sixth step: how many men fight near the view (for the bed), and who is near the middle (heard one by one) */
  let I=S.I,Id=S.Id;const rd2=(S.rind+3)**2;
  if(tickN-nearN>=6||men.length<40){nearN=tickN;I=0;Id=0;NEAR.length=0;
    for(const m of men){if(m.dead&&T-(m.t0||0)>3)continue;const dx=m.x-V.x,dy=m.y-V.y,d2=dx*dx+dy*dy;if(d2>r2)continue;
      if(!m.dead&&(m.duel||m.fight)){const w=1/(1+d2/k2);I+=w;if(m.duel)Id+=w}
      if(d2<rd2){let s=SM.get(m);if(!s){s=mkS(m);SM.set(m,s)}NEAR.push(s)}}}
  /* with many men near, a half or a third of them each step (a footstep heard two frames late does not matter) */
  const sd=NEAR.length>200?3:NEAR.length>70?2:1,ph=++tickN%sd;
  for(let i=ph;i<NEAR.length;i+=sd){const s=NEAR[i],m=s.m;if(m.dead&&T-(m.t0||0)>3)continue;
    const stale=tickN-s.tk>sd;s.tk=tickN;
    const g=m.myGait,c=m.clip,f=abs(m.fall||0),air=m.air||0,hz=m.P?m.P[HZ]:1;
    if(stale){s.c=c;s.f=f;s.air=air;s.hz=hz;if(g&&g.lt){s.l0=g.lt[0];s.l1=g.lt[1]}else if(m.feet){s.u0=m.feet[0].u;s.u1=m.feet[1].u}continue}
    /* feet */
    if(!m.dead&&!m.maim){let st=0;if(g&&g.lt){if(g.lt[0]!==s.l0){s.l0=g.lt[0];st++}if(g.lt[1]!==s.l1){s.l1=g.lt[1];st++}}else if(m.feet){const u0=m.feet[0].u,u1=m.feet[1].u;if(u0>=1&&s.u0<1)st++;if(u1>=1&&s.u1<1)st++;s.u0=u0;s.u1=u1}
      if(st){const vx=m.vx||0,vy=m.vy||0,sp=sqrt(vx*vx+vy*vy),run=g?g.run:sp>2.4,gg=(.45+.55*min(1,sp/1.8))*(m.bk||1)*(m.k||1);steps.push([gg,m,run,sp])}}
    /* clips */
    if(c!==s.c){s.c=c;s.sw=0;s.ph=0;s.bang=null;if(c)onClip(m,c,s)}
    if(c){if(!s.sw&&c.Ti<1e8&&F.A[c.name]&&!c.kick){const q=F.A[c.name],th=!!(q.tip&&!c.swing),hv=c.heavy||heavyW(m),ld=th?.09:hv?.25:.16;if(q.shield||q.body){s.sw=1}else if(c.t>c.Ti+.05)s.sw=1;else if(c.t>=c.Ti-ld){s.sw=1;at(m,swName(m,q,th,hv),{g:c.gold?1.1:.85+.2*R()});if(!m.shoots)voice(m,'grunt',hv?.3:.07)}}
      if(s.bang){while(s.bang.length&&c.t>=s.bang[0]){s.bang.shift();at(m,'shield',{g:.5,rate:rr(1,1.1)})}}
      if(c.ph){if(c.name==='xload'){if(!(s.ph&1)&&c.t>=c.ph.bend){s.ph|=1;at(m,'xspan',{g:.9})}if(!(s.ph&2)&&c.t>=c.ph.click){s.ph|=2;at(m,'latch',{g:.9})}}
        else if(c.name==='bowshot'&&!(s.ph&1)&&c.t>=c.ph.raise){s.ph|=1;at(m,'bowdraw',{g:.9})}}
      /* fury.js finishers kill through Fight.hurt (no PLUG.wound): the blow lands when it marks finDone */
      if(c.fin&&c.finDone&&!(s.ph&4)){s.ph|=4;const v=c.fin,P=[v.x,v.y,.4],k=c.name;if(c.kickFirst||k==='fin_kick'){lc('kick',P,{g:1});voice(v,'pain',.5)}else if(k==='fin_stamp'){lc('crush',P,{g:1});lc('kick',P,{g:.7})}else{lc(F.gore===0?'kick':k==='fin_stab'?'stab':'cut',P,{g:1.05});if(F.gore>=2&&R()<.35)lc('crunch',P,{g:.7})}}}
    /* falls: the body reaches the ground; knees; landing from a jump */
    if(f>1.15&&s.f<=1.15&&tn-s.fT>1.5){s.fT=tn;at(m,'fall'+clamp(m.st|0,0,2),{g:.7+.3*(m.bk||1)*(m.k||1)})}s.f=f;
    if(hz<.62&&s.hz>=.62&&tn-s.kT>1&&(m.dead||m.maim||c&&(c.down||c.weak||c.dead))){s.kT=tn;at(m,'kneel',{g:.8})}s.hz=hz;
    if(s.air>.06&&air<.015&&!m.dead)at(m,'land',{g:.8});s.air=air}
  /* the loudest steps first, within the budget; armour moves with them */
  if(steps.length){steps.sort((a,b)=>b[0]-a[0]);for(const[gg,m,run,sp]of steps){if(!emit(run?'run':'step',m.x,m.y,0,{g:gg}))continue;if(m.st>=1&&R()<(sp>.3?.75:.35))emit(m.st===2&&R()<.6?'clink':'jingle',m.x,m.y,1,{g:.6+.5*min(1,sp/2),dl:.01})}}
  /* arrows: the release, the whoosh before they land, where they land */
  const A=F.arrows;if(A){const ss=seen('a',A);for(const w of A){if(ss&&!ss.has(w)){ss.add(w);if(w.by)emit(w.k==='bolt'?'xbow':'bow',w.p[0],w.p[1],w.p[2],{})}
      if(!w.sndW&&w.T-w.t<.32){w.sndW=1;const u=w.T-.12;emit('awhoosh',w.p[0]+w.v[0]*u,w.p[1]+w.v[1]*u,1,{g:rr(.7,1)})}}}
  const St=F.stuck;if(St){const ss=seen('s',St);if(ss)for(let i=St.length-1,n=0;i>=0&&n<40;i--,n++){const e=St[i];if(ss.has(e))break;ss.add(e);const m=e.m;
      if(!m){if(e.p)emit('aground',e.p[0],e.p[1],0,{g:e.k==='bolt'?1.1:.9})}else if(!m.piece){if(e.b===13)at(m,'ashield',{g:e.k==='bolt'?1.15:1});else{at(m,'aflesh',{g:e.k==='bolt'?1.1:1});if(m.st===2&&R()<.5)at(m,'platehit',{g:.35});voice(m,'pain',.35,{dl:.05})}}}}
  /* dropped gear lands */
  const Mk=G.Marks;if(Mk&&Mk.items){const L=Mk.items,ss=seen('i',L);if(ss)for(let i=L.length-1,n=0;i>=0&&n<20;i--,n++){const it=L[i];if(ss.has(it))break;ss.add(it);if(it.n)S.drops.push([it.t0+(it.dur||.3),it.x,it.y,/^(w_(sword|long|falch|great|knife|axe|mace|maul|xbow)|o_)/.test(it.n)?'clatm':'clatw'])}}
  for(let i=S.drops.length;i--;){const q=S.drops[i];if(T>=q[0]){S.drops.splice(i,1);emit(q[3],q[1],q[2],0,{g:.9})}else if(T<q[0]-5)S.drops.splice(i,1)}
  /* blades sliding on each other, and binds */
  const Ls=tickN&1?F.contactSlide:null;if(Ls&&Ls.length)for(const c of Ls){if(!c.on||!c.p)continue;const sn=SM.get(c.a);if(!sn||tickN-sn.tk>4)continue;
    if(c.k==='bind'){if(tn-sn.bd>.42){sn.bd=tn;emit('grind',c.p[0],c.p[1],c.p[2],{g:.5+.6*c.s})}}
    else if(c.k==='blade'&&c.t<.2){const v=c.v,sp=sqrt(v[0]*v[0]+v[1]*v[1]+v[2]*v[2]);if(sp>1&&tn-sn.sc>.45){sn.sc=tn;emit('scrape',c.p[0],c.p[1],c.p[2],{g:clamp(sp/3,.35,1)*(.6+.6*c.s)})}}}
  /* cheers: several at once are a crowd */
  if(S.chq.length&&tn-S.chq[0][0]>.15){const q=S.chq;S.chq=[];if(q.length>=3){let x=0,y=0;for(const e of q){x+=e[1].x;y+=e[1].y}emit('crowdch',x/q.length,y/q.length,1.6,{g:min(1.3,.6+q.length*.06)})}else for(const e of q)voice(e[1],'cheer',.3)}
  /* the bed, ten times a second */
  S.I=I;S.Id=Id;if(tn-S.bt>=.1){S.bt=tn;S.foldR=S.foldR*exp(-.1/1.4)+S.fold;S.fold=0;const cr=pow(clamp((I-8)/50,0,1),.8)*.9+clamp(S.foldR/8,0,.3),cl=pow(clamp((Id-5)/35,0,1),.8)*.85+clamp(S.foldR/5,0,.5),du=F.cine<1?.5:1,wi=.6-.35*cr;
    const v=[tn,cr*du,min(1,cl)*du,wi,F.cine<1?2500:9000];if(S.brec)S.brec.push(v);else if(S.E)S.E.bedSet(...v)}}
/*r9 sound9: which swing sound a weapon makes*/
const SWN={w_knife:'sw_knife',o_knife:'sw_knife',w_sword:'sw_sword',w_long:'sw_long',w_falch:'sw_falch',w_great:'sw_great',w_axe:'sw_axe',w_pole:'sw_pole',w_mace:'sw_mace',w_maul:'sw_maul',w_club:'sw_club'};
function swName(m,q,th,hv){const A=G.Arms,old=th?'thrust':hv?'swingh':'swing';if(!A||!A.on)return old;const w=q.off?m.sh:m.w;
  if(th)return w==='w_spear'?'sw_spear':w==='w_knife'||w==='o_knife'?'sw_knife':old;return SWN[w]||old}
function onClip(m,c,s){const n=c.name;
  if(n==='cheer'){if(c.keys&&c.keys.length===6&&F.shieldy(m))s.bang=BANGT.slice();else if(R()<.55)S.chq.push([now(),m]);return}
  if(n==='roar'){voice(m,'roar',.9);return}
  if(n==='dodge'){at(m,'dodge',{g:.9});return}
  if(c.dead){if(!(m.lost&4))voice(m,'death',.3,{dl:.05});return}
  if(c.weak&&!c.down)voice(m,'pain',.3,{dl:.04});else if(c.down)voice(m,'pain',.5)}

/* =================================================================== page controls */
function setOn(v){S.on=!!v;try{localStorage.setItem('battlehold.sound2',S.on?'1':'0')}catch(e){}if(S.on)start();else if(S.ctx)S.ctx.suspend();for(const u of S.uis)u()}
function setVol(v){S.vol=clamp(+v,0,1);try{localStorage.setItem('battlehold.vol',String(S.vol))}catch(e){}if(S.E)S.E.vol(curve(S.vol));for(const u of S.uis)u()}
function controls(){const d=document.createElement('div');d.className='set snd';d.setAttribute('role','group');d.setAttribute('aria-label','Sound');
  const b=document.createElement('button');b.type='button';b.textContent='Sound';const r=document.createElement('input');r.type='range';r.min='0';r.max='100';r.step='5';r.setAttribute('aria-label','Volume');
  const upd=()=>{b.setAttribute('aria-pressed',String(S.on));r.value=String(round(S.vol*100));r.setAttribute('aria-valuetext',round(S.vol*100)+'%')};
  b.onclick=()=>setOn(!S.on);r.oninput=()=>{setVol(r.value/100);if(!S.on)setOn(true)};upd();S.uis.push(upd);const w=document.createElement('span');w.className='vol';w.append(r);d.append(b,w);return d}

/* =================================================================== tests: render without ears */
async function offline(rec,brec,dur,sr=48000,o={}){const ctx=new OfflineAudioContext(2,round(dur*sr),sr),E=Engine(ctx,{vol:o.vol??curve(.7),bed:o.bed,keep:1});E.work();
  for(const b of brec||[])E.bedSet(...b);for(const e of rec||[])E.play(e[1],e[0],e[2],e[3],e[4],e[5],e[6],e[7],e[8],e[9]);const out=await ctx.startRendering();return{buf:out,stole:E.stole,drop:E.drop}}
/* one sound alone, near the view centre */
function solo(n,v,o={}){const d=DEF[n];return offline([[.05,n,(o.g??.85)*d.lvl,0,20000,o.send??.12,1,d.pr,v]],null,o.dur||1.8,o.sr||48000,{bed:false})}

G.Sound={get on(){return S.on},set:setOn,volume:setVol,start,controls,S,DEF,SYN:Object.keys(SYN),BED:Object.keys(BED),gen,Engine,offline,solo,
  get stat(){return S.stat},get err(){return S.err},
  capture(on){if(on){S.rec=[];S.brec=[];S.vt=0;S.tok={};S.bt=-9}else{const r={rec:S.rec,brec:S.brec};S.rec=S.brec=null;return r}},
  set vt(v){S.vt=v},get vt(){return S.vt}};
})();
