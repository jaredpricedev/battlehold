/* land.js: the modern-style ground and world (lane 3 of round 8). Everything here runs only behind uStyle==1; painted style is untouched.
   1. Ground (FG): reads the painted ground texture as a hint (green = lush grass, pale olive = dry grass, tan/brown = packed dirt and paths,
      deeper brown = mud, blue-grey = water, cream = paper border) and blends detailed procedural layers with noisy transitions: lush and dry
      grass with clumps, blades and a few meadow flowers; dirt with pebbles; wet mud with puddles; shallow water. The marks decal buffer (Mk)
      still runs afterwards, on top. Sets the global `float gRough` (0..1) for the lighting lane: grass .95, dirt .85, wet mud .35, puddles/water .08.
   2. Grass tufts (VT/FT): blades take the ground's colour at their root (same classifier), vanish on paths, mud and water, and get a dark
      root to bright tip ramp with shadow-map shading.
   3. Props (FM uMode==1): castle stone with coursing, tint, grime and moss; slate; planks; thatch; canvas weave; bark; leaves; rock; poles; gold.
      Sets rough/metal/sss through the variables the lead declared in main().
   Injection: paint.js calls Land.inj(kind,src) on each shader source (one tiny marked patch). Markers: LNDG0 LNDG1 LNDT0 LNDT1 LND0 LND1 (as comments in paint.js).
   Own random numbers: shaders only (hash functions h1/h3 from paint.js); no JS randomness. */
(()=>{
/* classifier shared by ground and tufts: x lush, y dirt-or-mud, z water. Pure function of the painted texel (no noise). */
const CLS=`
vec3 LandCls(vec3 g){float rg=g.r-g.g;float dirt=smoothstep(.075,.115,rg);float wat=smoothstep(.74,.84,g.b/max(g.r,.2))*smoothstep(-.02,.012,g.g-g.r);
 float lush=smoothstep(.72,.62,g.r)*(1.-dirt)*(1.-wat);return vec3(lush,dirt,wat);}`;

const G0=CLS+`
float gRough=.9;
float lnF(vec3 p,float a){return ns(p)*a+ns(p*2.13+5.1)*(1.-a);}
vec3 LandG(vec2 w,vec2 u){
 vec3 g=(texture(uG,clamp(u,0.,1.)).rgb+texture(uG,clamp(u+vec2(.0030,.0017),0.,1.)).rgb+texture(uG,clamp(u+vec2(-.0030,.0017),0.,1.)).rgb+texture(uG,clamp(u+vec2(.0,-.0034),0.,1.)).rgb)*.25;float L=dot(g,vec3(.3,.59,.11));
 vec3 cl=LandCls(g);float rg=g.r-g.g;float wetT=smoothstep(.11,.17,rg);float pap=smoothstep(.84,.90,g.r);
 float mid=smoothstep(10.,40.,uPx),fin=smoothstep(55.,170.,uPx);
 vec3 p=vec3(w,0.);
 float n1=ns(p*.31+7.),n2=ns(p*1.6+3.),n3=ns(p*5.7+1.);
 /* soft noisy transitions between the layers */
 float lush=smoothstep(.30,.70,cl.x+(n2-.5)*.55+(n3-.5)*.25*mid);
 float dirt=smoothstep(.35,.65,cl.y+(n3-.5)*.34+(n2-.5)*.18);
 float wat=smoothstep(.35,.65,cl.z+(n3-.5)*.12);
 float mud=dirt*smoothstep(.30,.70,wetT+(n2-.5)*.4);
 /* grass: broad patches, clumps (~20 cm) and, up close, blades */
 float cl2=mid>0.?ns(p*vec3(11.,11.,2.)):.5;float bl=fin>0.?ns(p*vec3(46.,46.,3.)):.5;
 float gp=smoothstep(.2,.8,n1*.6+n2*.4);
 vec3 gl=mix(vec3(.235,.37,.095),vec3(.36,.49,.15),gp);
 gl*=.84+.34*cl2*mid+.0;gl*=1.+(bl-.5)*.34*fin;gl=mix(gl,gl*vec3(.78,.9,.7),smoothstep(.62,.8,n3)*.5);
 vec3 gd=mix(vec3(.58,.52,.265),vec3(.73,.65,.35),gp);
 gd*=.86+.30*cl2*mid;gd*=1.+(bl-.5)*.36*fin;gd=mix(gd,vec3(.50,.43,.22),smoothstep(.7,.9,n3)*.5);
 vec3 col=mix(gd,gl,lush);
 float fin2=smoothstep(130.,300.,uPx);if(fin2>0.){float b2=ns(p*vec3(125.,125.,5.)),b3=h3(vec3(floor(w*85.),21.));col*=1.+(b2-.5)*.34*fin2+(b3-.5)*.14*fin2;col=mix(col,col*vec3(1.12,1.1,.8),smoothstep(.8,.95,b3)*.5*fin2);}
 /* meadow flowers: sparse small dots in the lush grass, fade out with distance */
 if(lush>.4&&mid>.3){vec2 fc=w*7.;vec2 cell=floor(fc);float hh=h3(vec3(cell,3.));if(hh>.955){vec2 off=vec2(h3(vec3(cell,5.)),h3(vec3(cell,7.)))*.6+.2;float d=length(fract(fc)-off);float f=smoothstep(.10,.05,d)*mid*lush;float hc=h3(vec3(cell,9.));vec3 fcol=hc<.5?vec3(.80,.76,.60):hc<.8?vec3(.76,.66,.18):vec3(.56,.42,.66);col=mix(col,fcol,f*.8);}}
 /* packed dirt: dusty tone, pebbles, fine grain */
float peb=0.;vec3 dc=vec3(0.);if(dirt>.002){ dc=mix(vec3(.55,.43,.295),vec3(.69,.57,.41),smoothstep(.2,.8,n1*.5+n2*.5));
 dc*=.86+.28*ns(p*vec3(17.,17.,2.))*mid;dc*=clamp(1.+(L-.68)*1.3,.82,1.18);
 {vec2 fc=w*8.;vec2 cell=floor(fc);float hh=h3(vec3(cell,11.));if(hh>.6){vec2 off=vec2(h3(vec3(cell,13.)),h3(vec3(cell,17.)))*.4+.3;float d=length(fract(fc)-off);float r=.13+.15*h3(vec3(cell,19.));peb=smoothstep(r,r*.55,d)*mid;float pt=h3(vec3(cell,23.));dc=mix(dc,mix(vec3(.37,.34,.31),vec3(.62,.58,.52),pt),peb*.85);dc*=1.-.28*smoothstep(r*1.5,r*.9,d)*(1.-peb)*mid;}}
 dc*=1.+(bl-.5)*.22*fin;
 col=mix(col,dc,dirt*(1.-mud));}
 /* wet mud with puddles */
 float pud=0.;float rough=mix(mix(.96,.90,1.-lush),.86,dirt);
 if(mud>.002){vec3 mc=mix(vec3(.27,.195,.125),vec3(.40,.29,.19),smoothstep(.2,.8,n2));mc*=.88+.24*ns(p*vec3(9.,9.,1.))*mid;
 pud=smoothstep(.68,.74,n1*.55+n2*.45)*mud;/*lead: fewer, smaller puddles*/mc=mix(mc,vec3(.11,.09,.07),pud*.75);
 col=mix(col,mc,mud);rough=mix(rough,mix(.55,.30,smoothstep(.2,.8,n2)),mud);rough=mix(rough,.08,pud*.9);}
 /* water: deep teal, lighter shallows from the painted lightness, soft ripples */
 if(wat>.002){float rip=ns(p*vec3(2.4,7.,1.))*.5+ns(p*vec3(9.,3.,2.))*.5;
 vec3 wc=mix(vec3(.12,.265,.295),vec3(.32,.45,.41),smoothstep(.66,.74,L)*.8+(rip-.5)*.5*mid);wc*=.9+.2*rip;
 col=mix(col,wc,wat);rough=mix(rough,.06,wat);}
 /* paper border outside the painted land: dry meadow in shade */
 col=mix(col,gd*.8,pap*(1.-wat));
 /* keep a hint of the painted large-scale lightness */
 col*=clamp(.92+(L-.66)*.55,.84,1.1);
 gRough=rough;return col;}`;
const G1=`if(uStyle==1)c=LandG(vW.xy,u);`;

/* ---- tufts: the vertex stage samples the ground at the root; the fragment stage ramps root to tip and shades with the shadow map ---- */
const VT_DECL=`out vec3 vC;out vec3 vWp;uniform sampler2D uG;uniform mediump int uStyle;`+CLS+`
vec2 LandUV(vec2 w){return vec2((w.x+70.)/140.,(45.-w.y)/140.);}
vec3 LandTC(vec4 a){vec3 g=texture(uG,clamp(LandUV(a.xy),0.,1.)).rgb;vec3 cl=LandCls(g);float k=fract(a.w*91.7);
 vec3 gl=mix(vec3(.17,.31,.065),vec3(.29,.43,.11),k),gd=mix(vec3(.50,.45,.20),vec3(.66,.58,.28),k);vec3 c=mix(gd,gl,cl.x);c=mix(c,vec3(.15,.26,.1),cl.z);return c;}
float LandH(vec2 w){vec3 g=texture(uG,clamp(LandUV(w),0.,1.)).rgb;vec3 cl=LandCls(g);return (1.-smoothstep(.30,.60,cl.y))*(1.-smoothstep(.1,.4,cl.z))*mix(.8,1.12,cl.x);}`;
const T0=`in vec3 vC;in vec3 vWp;uniform highp sampler2D uSh;uniform mat4 uL2;uniform vec3 uSun;uniform float uPx;
float lnShade(vec3 w){vec4 l=uL2*vec4(w+vec3(0,0,.05),1);vec3 s=l.xyz*.5+.5;if(s.x<0.||s.y<0.||s.x>1.||s.y>1.||s.z>1.)return 1.;return texture(uSh,s.xy).r+.0011<s.z?0.:1.;}`;
const T1=`if(uStyle==1){float sh=lnShade(vWp);vec3 tc=vC*mix(.50,1.16,vH);tc+=vec3(.085,.08,.025)*smoothstep(.72,1.,vH);tc*=mix(.62,1.,sh);oC=vec4(tc,1);}`;

/* ---- props ---- */
const P0=`
void LandP(inout vec3 c,int M,vec3 o,vec3 w,vec3 vn,vec2 uv,float seed,inout float rough,inout float metal,inout float sss,inout float emis){
 vec3 a=abs(vn);float fn=smoothstep(8.,36.,uPx),fi=smoothstep(36.,130.,uPx);
 if(M==17){ /* castle stone */
  if(a.z>.8)uv=o.xy;
  float r=floor(uv.y/.42),x=uv.x/.95+.5*mod(r,2.)+h1(r)*.3;vec2 fr=vec2(fract(x)*.95,uv.y-r*.42);
  float e=min(min(fr.x,.95-fr.x),min(fr.y,.42-fr.y));float bid=h1(floor(x)*7.+r*13.);
  c=mix(c,vec3(dot(c,vec3(.3,.59,.11))),.38);c*=.78*mix(vec3(.88,.88,.88),vec3(1.06,1.02,.94),bid);
  float pit=ns(w*vec3(7.,7.,7.));c*=.88+.24*pit*fn+.10*(ns(w*23.)-.5)*fi;
  float st=ns(vec3(w.x*2.+w.y*2.,w.z*.32,1.7));float gr=smoothstep(.45,.8,st)*.38+.28*(1.-smoothstep(0.,2.4,w.z));
  c=mix(c,c*vec3(.55,.52,.48),gr*fn);
  float mo=smoothstep(.66,.86,ns(w*1.35+4.)+(1.-smoothstep(0.,2.2,w.z))*.26+(vn.z>.5?.18:0.)+(ns(w*8.)-.5)*.2*fn);
  vec3 mc=vec3(.19,.285,.085)*(.8+.4*ns(w*19.));c=mix(c,mc,mo*.7);
  rough=mix(.97,.80,smoothstep(.02,.06,e));rough=mix(rough,.96,mo);
 }else if(M==18){ /* slate roof */
  float rh=.16,r=floor(uv.y/rh),x=uv.x/.28+.5*mod(r,2.);vec2 fr=vec2(fract(x),fract(uv.y/rh));float tn=h1(floor(x)*3.1+r*7.7);
  c*=mix(.78,1.14,tn)*vec3(.96,1.,1.06);c*=1.-.40*smoothstep(.40,.0,fr.y)*(.4+.6*fn);c*=1.-.35*smoothstep(.07,.0,min(fr.x,1.-fr.x))*fn;
  float li=smoothstep(.66,.8,ns(w*2.2+9.));c=mix(c,vec3(.30,.38,.2)*(.8+.4*tn),li*.45);
  rough=.55+.3*li;
 }else if(M==19||M==5){ /* wood planks and beams */
  float pid=floor(uv.x/.24);float gn=ns(vec3(uv.x*26.+pid*13.,uv.y*1.5,pid));
  float kn=smoothstep(.80,.92,ns(vec3(uv*vec2(3.,2.)+pid*2.,5.)));
  c*=.80+.38*gn;c=mix(c,c*.45,kn*fn);c=mix(c,vec3(.42,.37,.31)*(.7+.5*gn),.30*ns(w*1.9));
  rough=.78;
 }else if(M==21){ /* straw plaster and thatch */
  float s1=ns(vec3(uv.x*38.,uv.y*3.,1.)),s2=ns(vec3(uv.x*9.,uv.y*1.1,4.));
  c*=.78*(.80+.30*s1*fi+.5*(s2-.5)+.2*s1*(1.-fi));c*=1.-.3*(1.-smoothstep(0.,3.,w.z))*fn;rough=.98;
 }else if(M==22){ /* leaves */
  vec3 hue=pow(clamp(c/vec3(.44,.44,.2),.25,1.6),vec3(.65));
  float t=.5*ns(w*.9)+.3*h3(floor(w*8.)+3.)+.2*ns(w*3.1+2.);
  float ht=smoothstep(.2,4.5,w.z);
  vec3 lc=mix(vec3(.085,.17,.04),vec3(.285,.375,.10),t);lc*=.55+.55*ht;lc+=vec3(.05,.045,.0)*smoothstep(.72,.95,t);
  lc*=.86+.34*clamp(vn.z,0.,1.);c=lc*hue;sss=.55;rough=.62;
 }else if(M==23){ /* bark */
  float f1=ns(vec3(o.x*15.,o.y*15.,o.z*1.4)),f2=ns(vec3(o.x*44.,o.y*44.,o.z*3.));
  float ridge=smoothstep(.30,.7,f1);c*=.78;c*=.55+.65*ridge;c*=.88+.24*f2*fn;
  c=mix(c,vec3(.26,.30,.12),smoothstep(.62,.8,ns(w*2.3))*.25*(1.-smoothstep(0.,1.2,w.z)));rough=.95;
 }else if(M==26){ /* rock */
  float st=ns(vec3(w.xy*1.4,w.z*6.));float rd=abs(ns(w*4.7)-.5)*2.;
  c*=.78*(.82+.34*st);c*=.9+.2*ns(w*26.)*fi+.1*ns(w*9.)*fn;c*=1.-.40*smoothstep(.10,.0,rd)*fn;
  float mo=smoothstep(.45,.85,vn.z)*smoothstep(.42,.7,ns(w*3.3+1.));c=mix(c,vec3(.21,.285,.095)*(.8+.4*ns(w*15.)),mo*.8);
  c=mix(c,c*vec3(.66,.62,.56),smoothstep(.0,1.,1.-smoothstep(0.,.8,w.z))*.35);rough=mix(.88,.96,mo);
 }else if(M==24){ /* canvas: team colour kept, weave and folds on top */
  float wv=h3(floor(vec3(uv*vec2(150.,150.),1.)));float fold=ns(vec3(w.xy*1.2,w.z*.9));
  c*=(.93+.14*fold)*(1.+(wv-.5)*.12*fi);
  c*=1.-.18*smoothstep(.02,.0,abs(fract(uv.x/.55)-.5)-.47)*fn;
  rough=.9;sss=.35;
 }else if(M==6){ /* poles, stakes */
  float gn=ns(vec3(o.x*30.,o.y*30.,o.z*3.));c*=.78+.40*gn;rough=.8;
 }else if(M==27){ c*=.96+.08*ns(w*14.);rough=.92;sss=.25;
 }else if(M==13){ c*=1.;metal=.9;rough=.32;
 }else if(M==20){ c*=.85;rough=.92;}
}`;
const P1=`if(uStyle==1)LandP(c,M,o,vW,vON,uv,seed,rough,metal,sss,emis);`;

function inj(k,s){
  if(typeof s!=='string')return s;
  if(k==='g')return s.replace('c*=1.+k*((ns(p*2.3)','if(uStyle==0)c*=1.+k*((ns(p*2.3)').replace('/*LNDG0*/',G0).replace('/*LNDG1*/',G1);
  if(k==='m')return s.replace('/*LND0*/',P0).replace('/*LND1*/',P1);
  if(k==='vt')return s.replace('out float vH;','out float vH;'+VT_DECL).replace('vec3 p=vec3(iA.xy,0.)+R*','if(uStyle==1)h*=LandH(iA.xy);vec3 p=vec3(iA.xy,0.)+R*').replace('vH=t;gl_Position','vH=t;vWp=p;vC=LandTC(iA);gl_Position');
  if(k==='t')return s.replace('/*LNDT0*/',T0).replace('/*LNDT1*/',T1);
  return s}
self.Land={inj,G0,P0,CLS};
})();
