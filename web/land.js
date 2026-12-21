/* land.js: the modern-style ground and world (lane 3 of round 8). Everything here runs only behind uStyle==1; painted style is untouched.
   1. Ground (FG): reads the painted ground texture as a hint (green = lush grass, pale olive = dry grass, tan/brown = packed dirt and paths,
      deeper brown = mud, blue-grey = water, cream = paper border), bends and softens its borders with noise and paints grass, earth, wet mud
      with puddles and water over it. The detail comes from one 512 px tile that tile() paints at load (grass strokes, earth, two noises), so
      it is mipmapped: crisp close up, calm at the battle zoom. Cost: 4 texture reads a pixel, 5 from 55 px a metre up (relief), 1 more on
      water. The marks decal buffer (Mk) still runs afterwards, on top. Sets `float gRough` (0..1) for the lighting: grass .92, wet mud .40,
      puddles .10; what the marks darkened turns wet too.
   2. Grass tufts (VT/FT): six bent blades to a tuft in the colour of the ground they stand in, none on paths, mud and water, pressed down
      by the marks. 7000 more tufts follow the camera in a 30 m square and only stand up above 48 px a metre.
   3. Props (FM uMode==1): castle stone with coursing, tint, grime and moss; slate; planks; thatch; canvas weave; bark; leaves; rock; poles; gold.
      Sets rough/metal/sss through the variables the lead declared in main().
   Injection: paint.js calls Land.inj(kind,src) on each shader source (one tiny marked patch). Markers: LNDG0 LNDG1 LNDT0 LNDT1 LND0 LND1 (as comments in paint.js).
   Own random numbers: hash functions h1/h3 from paint.js in the shaders, small fixed-seed generators in JS. */
(()=>{
/* classifier shared by ground and tufts: x lush, y dirt-or-mud, z water. Pure function of the painted texel (no noise). */
const CLS=`
vec3 LandCls(vec3 g){float rg=g.r-g.g;float dirt=smoothstep(.075,.115,rg);float wat=smoothstep(.74,.84,g.b/max(g.r,.2))*smoothstep(-.02,.012,g.g-g.r);
 float lush=smoothstep(.72,.62,g.r)*(1.-dirt)*(1.-wat);return vec3(lush,dirt,wat);}`;

const NZD=`
uniform sampler2D uNz;`;
const G0=NZD+CLS+`
float gRough=.9,gLum=.5;
vec3 LandG(vec2 w,vec2 u){
 /* the painted tile (r grass strokes, g earth and pebbles, b and a two smooth noises): once at the size of a blade, once turned and
    3.4 times larger for clumps, once very large for the lie of the land. Mips keep it calm at the battle zoom. */
 vec4 t0=texture(uNz,w*.0231+.37),t2=texture(uNz,mat2(.83,.557,-.557,.83)*w*.131),t1=texture(uNz,w*.443);
 /* the painted map is only 15 texels a metre: a blurred read, bent by the noise, gives soft wandering borders instead of its polygons */
 vec2 wp=(t2.ba-.5)*vec2(2.6,-2.6)+(t0.ba-.5)*2.;vec3 g=textureLod(uG,clamp(u+wp/140.,0.,1.),2.4).rgb;
 float L=dot(g,vec3(.3,.59,.11));vec3 cl=LandCls(g);float wetT=smoothstep(.11,.17,g.r-g.g),pap=smoothstep(.84,.90,g.r);
 float fin=smoothstep(26.,90.,uPx),rel=0.;
 /* relief: how much lower the neighbour towards the sun lies. One more read, close zoom only */
 if(uPx>55.){vec4 ts=texture(uNz,w*.443+uSun.xy*.0062);rel=((t1.r-ts.r)*(1.-cl.y)+(t1.g-ts.g)*cl.y*.6)*smoothstep(55.,130.,uPx);}
 float mid=smoothstep(15.,34.,uPx),st=mix(t2.r,.5+(t1.r-.5)*mix(1.1,.85,fin)+(t2.a-.5)*.40,mid),gp=smoothstep(.22,.78,t0.b*.65+t2.a*.35);
 float lush=smoothstep(.12,.95,cl.x*.95+(t0.a-.5)*.8+(t2.b-.5)*.42+(st-.5)*.25);
 float dirt=smoothstep(.27,.73,cl.y+(t2.a-.5)*.5-(st-.45)*.95*(1.-abs(cl.y*2.-1.)));
 float wat=smoothstep(.35,.65,cl.z+(t2.b-.5)*.1);
 float mud=dirt*smoothstep(.25,.75,wetT+(t2.b-.5)*.9);
 /* grass: straw to meadow green, dark between the blades and warm on their tips */
 vec3 gl=mix(vec3(.215,.285,.125),vec3(.340,.400,.175),gp),gd=mix(vec3(.400,.385,.225),vec3(.560,.515,.320),gp);
 vec3 col=mix(gd,gl,lush);
 /* calm and lively passages, so the ground never shouts all over at once */float bl=clamp((st-.5)*mix(.70,1.35,smoothstep(.3,.75,t2.b))+.5,0.,1.);col*=mix(vec3(.64,.70,.74),vec3(1.26,1.21,1.08),bl);
 col=mix(col,col*vec3(.70,.78,.80),smoothstep(.60,.80,t2.a)*.55);
 if(lush>.45&&uPx>30.){vec2 fc=w*5.;vec2 cell=floor(fc);float hh=h3(vec3(cell,3.));if(hh>.965){vec2 off=vec2(h3(vec3(cell,5.)),h3(vec3(cell,7.)))*.6+.2;float f=smoothstep(.10,.05,length(fract(fc)-off))*lush*smoothstep(30.,60.,uPx);float hc=h3(vec3(cell,9.));col=mix(col,hc<.6?vec3(.80,.77,.62):hc<.85?vec3(.76,.64,.20):vec3(.56,.42,.66),f*.8);}}
 float rough=mix(.94,.90,lush),e1=mix(t2.g,.5+(t1.g-.5)*mix(1.05,.8,fin)+(t2.a-.5)*.36,mid);
 if(dirt>.002){vec3 dc=mix(vec3(.375,.285,.195),vec3(.555,.445,.320),smoothstep(.2,.8,t0.a*.5+t2.b*.5));dc*=mix(vec3(.68,.68,.71),vec3(1.30,1.27,1.22),clamp((e1-.5)*1.25+.5,0.,1.));dc*=clamp(1.+(L-.68)*1.1,.82,1.14);
  /* the worn edge of the turf throws a thin dark lip on the earth */
  col=mix(col,dc,dirt);col*=1.-.20*(1.-abs(dirt*2.-1.))*smoothstep(12.,45.,uPx);}
 float pud=0.;
 if(mud>.002){vec3 mc=mix(vec3(.260,.198,.142),vec3(.415,.322,.232),smoothstep(.2,.8,t2.b*.6+t0.b*.4));mc*=.70+.76*e1;
  /* water stands where both the large and the middle noise lie low; the earth round it is soaked dark first */
  float pd=t0.a*.55+t2.a*.45+(t1.b-.5)*.10+(e1-.5)*.16;pud=smoothstep(.340,.312,pd)*mud;float soak=smoothstep(.46,.35,pd);
  mc*=1.-.24*soak;mc=mix(mc,vec3(.225,.205,.170),pud*.8);col=mix(col,mc,mud);
  rough=mix(rough,mix(.62,.40,soak),mud);rough=mix(rough,.10,pud*.95);}
 if(wat>.002){float rip=texture(uNz,w*vec2(.05,.16)+.2).b*.6+t1.a*.4;
  vec3 wc=mix(vec3(.10,.225,.255),vec3(.28,.40,.38),smoothstep(.66,.74,L)*.8+(rip-.5)*.5);wc*=.85+.3*rip;col=mix(col,wc,wat);rough=mix(rough,.07,wat);pud=max(pud,wat);}
 col=mix(col,gd*.8,pap*(1.-wat));
 col*=clamp(.92+(L-.66)*.55,.84,1.1)*(.90+.2*t0.b);
 col*=1.+clamp(rel*1.15,-.26,.26)*(1.-pud);
 gRough=rough;gLum=dot(col,vec3(.3,.59,.11));return col;}`;
/* after the marks: churned and bloody ground is wet, so what the marks darkened also shines a little */
const G1=`if(uStyle==1)c=LandG(vW.xy,u);`,G2=`if(uStyle==1)gRough=mix(gRough,min(gRough,.46),clamp((gLum-dot(c,vec3(.3,.59,.11)))*4.,0.,1.));`;

/* the tile itself, painted once at load on a 2D canvas with its own random numbers: 512 px over 2.26 m, wrapping at every edge */
const TS=512;
function tile(){let sd=77;const r=()=>(sd=(sd*16807)%2147483647)/2147483647;
 const page=f=>{const c=document.createElement('canvas');c.width=c.height=TS;const g=c.getContext('2d',{willReadFrequently:true});f(g);return g.getImageData(0,0,TS,TS).data};
 const wrap=(g,x,y,m,f)=>{for(const dx of[-TS,0,TS])for(const dy of[-TS,0,TS]){const X=x+dx,Y=y+dy;if(X<-m||Y<-m||X>TS+m||Y>TS+m)continue;f(X,Y)}};
 /* grass: tussocks of tapered strokes, dark ones first and the lit ones on top */
 const gr=page(g=>{g.fillStyle='rgb(66,66,66)';g.fillRect(0,0,TS,TS);const N=1150;for(let i=0;i<N;i++){const x=r()*TS,y=r()*TS,lean=r()*6.283,v=58+150*Math.pow(i/N,.8);for(let b=0;b<6;b++){const a=lean+(r()-.5)*2.3,l=13+r()*27,w=.8+r()*1.2,q=v+(r()-.5)*54|0,cx=(r()-.5)*l*.28,ox=(r()-.5)*9,oy=(r()-.5)*9;g.fillStyle='rgb('+q+','+q+','+q+')';
   wrap(g,x+ox,y+oy,42,(X,Y)=>{const ex=X+Math.cos(a)*l,ey=Y+Math.sin(a)*l,nx=-Math.sin(a),ny=Math.cos(a),mx=(X+ex)/2+nx*cx,my=(Y+ey)/2+ny*cx;g.beginPath();g.moveTo(X-nx*w,Y-ny*w);g.quadraticCurveTo(mx-nx*w,my-ny*w,ex,ey);g.quadraticCurveTo(mx+nx*w,my+ny*w,X+nx*w,Y+ny*w);g.fill()})}}});
 /* earth: broad trowelled dabs, then clods and a few pebbles, each lit from the upper left like everything else */
 const er=page(g=>{g.fillStyle='rgb(126,126,126)';g.fillRect(0,0,TS,TS);for(let i=0;i<900;i++){const x=r()*TS,y=r()*TS,q=126+(r()-.5)*120|0,a=6+r()*26,b=a*(.25+.4*r()),t=r()*3.14;g.fillStyle='rgba('+q+','+q+','+q+',.34)';wrap(g,x,y,34,(X,Y)=>{g.beginPath();g.ellipse(X,Y,a,b,t,0,7);g.fill()})}
  for(let i=0;i<340;i++){const x=r()*TS,y=r()*TS,s=i<310?1.6+r()*r()*5:5+r()*5,q=118+r()*92|0,t=r()*3.14,k=.6+.35*r();wrap(g,x,y,16,(X,Y)=>{const e=(dx,dy,z,c)=>{g.fillStyle=c;g.beginPath();g.ellipse(X+dx,Y+dy,z,z*k,t,0,7);g.fill()};e(s*.4,s*.4,s*1.12,'rgba(60,60,60,.45)');e(0,0,s,'rgb('+q+','+q+','+q+')');e(-s*.24,-s*.24,s*.52,'rgba(226,226,226,.30)')})}});
 /* two smooth noises that wrap */
 const fb=(oc)=>{const o=new Float32Array(TS*TS);let am=1,tot=0;for(const n of oc){const L=new Float32Array(n*n);for(let i=0;i<L.length;i++)L[i]=r();for(let y=0;y<TS;y++){const v=y/TS*n,j=v|0,fy=v-j,sy=fy*fy*(3-2*fy),j1=(j+1)%n;for(let x=0;x<TS;x++){const u=x/TS*n,i=u|0,fx=u-i,sx=fx*fx*(3-2*fx),i1=(i+1)%n,a=L[j*n+i],b=L[j*n+i1],c=L[j1*n+i],d=L[j1*n+i1];o[y*TS+x]+=am*(a+(b-a)*sx+(c-a)*sy+(a-b-c+d)*sx*sy)}}tot+=am;am*=.56}let lo=9,hi=0;for(const v of o){if(v<lo)lo=v;if(v>hi)hi=v}for(let i=0;i<o.length;i++)o[i]=(o[i]-lo)/(hi-lo);return o};
 const A=fb([5,11,23,47]),B=fb([7,13,29,59]),D=new Uint8ClampedArray(TS*TS*4),
  /* both paintings centred on mid grey, so far off (one flat mip) the ground keeps its colour */
  level=(d,sd)=>{let m=0,q=0;const n=TS*TS;for(let i=0;i<n;i++){const v=d[i*4];m+=v;q+=v*v}m/=n;const k=sd/Math.sqrt(q/n-m*m);return Uint8ClampedArray.from({length:n},(_,i)=>127+(d[i*4]-m)*k)},G1_=level(gr,44),E1_=level(er,34);
 for(let i=0;i<TS*TS;i++){D[i*4]=G1_[i];D[i*4+1]=E1_[i];D[i*4+2]=A[i]*255;D[i*4+3]=B[i]*255}return new ImageData(D,TS,TS)}

/* ---- tufts: the vertex stage samples the ground at the root; the fragment stage ramps root to tip and shades with the shadow map ---- */
const VT_DECL=`out vec3 vC;uniform vec4 uTC;uniform float uTP;out vec3 vWp;uniform sampler2D uG;uniform mediump int uStyle;`+NZD+CLS+`
/* what the ground shader finds at the root: the same bent, blurred lookup, so straw grows from straw and nothing from the path. rgb blade colour, a height */
vec4 LandT(vec2 w,float k){vec4 t0=textureLod(uNz,w*.0231+.37,2.),t2=textureLod(uNz,mat2(.83,.557,-.557,.83)*w*.131,1.);
 vec2 wp=(t2.ba-.5)*vec2(2.6,-2.6)+(t0.ba-.5)*2.,u=vec2((w.x+70.)/140.,(45.-w.y)/140.);vec3 cl=LandCls(textureLod(uG,clamp(u+wp/140.,0.,1.),2.4).rgb);
 float lush=smoothstep(.12,.95,cl.x*.95+(t0.a-.5)*.8+(t2.b-.5)*.42+(k-.5)*.2);
 vec3 gl=mix(vec3(.225,.30,.13),vec3(.35,.42,.18),k),gd=mix(vec3(.43,.41,.23),vec3(.60,.55,.33),k);
 return vec4(mix(mix(gd,gl,lush),vec3(.15,.26,.1),cl.z),(1.-smoothstep(.30,.60,cl.y+(t2.a-.5)*.5))*(1.-smoothstep(.1,.4,cl.z))*mix(.8,1.12,lush));}`;
const T0=`in vec3 vC;in vec3 vWp;uniform highp sampler2D uSh;uniform mat4 uL2;uniform vec3 uSun;uniform float uPx;
float lnShade(vec3 w){vec4 l=uL2*vec4(w+vec3(0,0,.05),1);vec3 s=l.xyz*.5+.5;if(s.x<0.||s.y<0.||s.x>1.||s.y>1.||s.z>1.)return 1.;return texture(uSh,s.xy).r+.0011<s.z?0.:1.;}`;
const T1=`if(uStyle==1){float sh=lnShade(vWp);vec3 tc=vC*mix(.62,1.22,vH);tc*=mix(.62,1.,sh);oC=vec4(tc,1);}`;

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
  if(k==='g')return s.replace('c*=1.+k*((ns(p*2.3)','if(uStyle==0)c*=1.+k*((ns(p*2.3)').replace('/*LNDG0*/',G0).replace('/*LNDG1*/',G1).replace('/*LITG1*/',()=>G2+'/*LITG1*/');
  if(k==='m')return s.replace('/*LND0*/',P0).replace('/*LND1*/',P1);
  /* tufts, modern: six bent single-triangle blades to a tuft instead of three spikes. Instances flagged by iA.w>=2 are the near meadow: they
     tile a square round the camera (uTC: its centre, its side, their share of full height), so thick grass costs nothing far away. */
  if(k==='vt')return s.replace('out float vH;','out float vH;'+VT_DECL).replaceAll('iA.xy','tP').replace(/void main\(\)\s*\{/,`void main(){vec2 tP=iA.xy;float near=step(2.,iA.w),nh=1.;if(near>.5){if(uStyle==0||uTC.w<.01){gl_Position=vec4(2.,2.,2.,1.);return;}
 vec2 q=fract((iA.xy-uTC.xy)/uTC.z+.5)-.5;tP=uTC.xy+q*uTC.z;nh=uTC.w*smoothstep(.5,.42,max(abs(q.x),abs(q.y)));}`)
   .replace('p.z=h*t;',`vec4 lt=vec4(0.);if(uStyle==1){lt=LandT(tP,fract(iA.w*91.7));int bi=gl_VertexID/3,cn=gl_VertexID%3;float f=float(bi),r1=fract(iA.w*37.7+f*.618),r2=fract(iA.w*91.3+f*.381);h=iA.z*(near>.5?.55+.75*r1:.55+.7*r1)*nh*lt.a*MkT(tP);t=cn==2?1.:0.;
 vec2 of=vec2(r1-.5,r2-.5)*(near>.5?.16:.13);float wd=max(.0032+.0032*r2,.5/uTP)*(cn==0?-1.:cn==1?1.:0.);p=vec3(tP+of,0.)+R*(wd+t*h*((r2-.5)*1.5+.16*sin(uT*1.7+iA.w*6.3+tP.x*.4)))+vec3(R.y,-R.x,0.)*t*h*(r1-.5)*.8;}p.z=h*t;`)
   .replace('vH=t;gl_Position','vH=t;vWp=p;vC=lt.rgb;gl_Position');
  if(k==='t')return s.replace('/*LNDT0*/',T0).replace('/*LNDT1*/',T1);
  return s}
/* hooks: more tufts behind the page's own list, the tile's texture and the tuft uniforms (Light.com runs for every scene program) */
const NEAR=7000,SIDE=30;
if(typeof Paint!=='undefined'){const oT=Paint.tufts;Paint.tufts=a=>{let s=31;const r=()=>(s=(s*16807)%2147483647)/2147483647,o=new Float32Array(a.length+NEAR*4);o.set(a);for(let i=0,j=a.length;i<NEAR;i++){o[j++]=r()*SIDE;o[j++]=r()*SIDE;o[j++]=.07+.13*r()*r()+.03*r();o[j++]=2+r()*.999}return oT(o)}}
let nz=null;function bind(g,u,V){if(!u.uNz)return;if(!nz){nz=g.createTexture();g.activeTexture(g.TEXTURE15);g.bindTexture(g.TEXTURE_2D,nz);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,tile());g.generateMipmap(g.TEXTURE_2D);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);const x=g.getExtension('EXT_texture_filter_anisotropic');if(x)g.texParameterf(g.TEXTURE_2D,x.TEXTURE_MAX_ANISOTROPY_EXT,2)}
 g.activeTexture(g.TEXTURE15);g.bindTexture(g.TEXTURE_2D,nz);g.uniform1i(u.uNz,15);g.activeTexture(g.TEXTURE0)}
if(self.Light&&Light.com){const oC=Light.com;Light.com=(g,u,ts,R,V)=>{const r=oC(g,u,ts,R,V);bind(g,u,V);
 /* the meadow square covers the screen from about 60 px a metre up; below that its blades sink away (and are skipped in the vertex stage) */
 if(u.uTC){const k=V.ppm/V.dpr;g.uniform4f(u.uTC,V.x,V.y,SIDE,Math.max(0,Math.min(1,(k-48)/22)));g.uniform1f(u.uTP,V.ppm*V.ss)}return r}}
self.Land={inj,G0,P0,CLS,tile};
})();
