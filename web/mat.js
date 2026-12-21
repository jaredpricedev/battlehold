/* mat.js: modern-style materials for the men and their gear (round 8, lane 2).
   Two GLSL chunks for the FM shader: Mat.F0 (functions, injected at the MAT0 marker) and Mat.F1 (per-material detail, injected at the MAT1 marker, end of the men branch).
   Everything sits behind uStyle==1. It modulates the colour c that is already there (team colours, heraldry, wreck cracks, scars),
   sets rough/metal/sss per material, adds a bump to the shading normal n (screen-derivative bump, so no tangents are needed),
   and paints mud rising from the ground. Blood paints after it.
   Material ids: 1,30 skin, 2 hair, 3 cloth, 4 trousers, 5 leather, 6 wood, 7 iron, 8 steel, 9 mail, 10 shield face, 11 cloak wool, 12 fur,
   13 brass, 15 eye, 16 wrap, 25 linen, 27 plume/dyed cloth. Detail fades with uPx (pixels per metre): crisp at ppm 250+, calm at the battle zoom. */
self.Mat=(()=>{
const F0=`
float mfd(float s){return smoothstep(1.3,4.2,s*uPx);}
vec2 mtp(vec3 o,vec3 a){return a.z>max(a.x,a.y)?o.xy:(a.x>a.y?o.yz:o.xz);}
float mfb(vec3 p){return .55*ns(p)+.30*ns(p*2.13+7.1)+.15*ns(p*4.7+3.3);}
float mring(vec2 p){vec2 f=fract(p)-.5;float d=abs(length(f)-.30);return smoothstep(.17,.03,d);}
`;
const F1=`
 if(uStyle==1){
  /* from afar (a man under some 60 pixels) every weave, ring and scratch is smaller than a pixel: one noise and the plain material values
     stand in for them, with the materials pulled further apart in value so steel, cloth and leather still read */
  if(uPx<34.){float q=ns(vO*11.+seed*5.);float mm=smoothstep(.55,.0,vW.z+.3*q);bool cl=M==3||M==4||M==25||M==27||M==16||M==11;
   if(M==8){c*=1.08;rough=.24;metal=.95;}else if(M==7){c*=.98;rough=.42;metal=.8;}else if(M==9){c*=.62+.35*q;rough=.42;metal=.62;}else if(M==13){rough=.3;metal=.9;}
   else if(M==1||M==30){c*=1.04;rough=.55;sss=.7;}else if(M==5){c*=.70+.28*q;rough=.6;}else if(M==12){c*=.7+.6*q;rough=.92;}else if(M==15){rough=.1;}
   else if(cl||M==10){float l=dot(c,vec3(.3,.59,.11));c=max(l+(c-l)*1.14,0.)*(.90+.2*q);rough=M==10?.6:.92;sss=M==10?0.:.12;}
   c=mix(c,vec3(.25,.19,.13),mm*.55);metal*=1.-mm*.8;
  }else{
  vec3 mo=vO;vec3 ma=abs(vON);vec2 uv=mtp(mo,ma);float hg=0.,bs=1.;
  float cv=length(fwidth(n))*uPx*.012;float edge=smoothstep(.35,1.6,cv);
  float lum0=dot(c,vec3(.3,.59,.11));
  float mud=smoothstep(.62,.0,vW.z+.32*ns(mo*9.+3.))*.9;
  float mudk=1.;
  if(M==1||M==30){
   float t1=mfb(mo*7.+seed*5.),t2=ns(mo*22.);
   c*=vec3(1.+.10*(t1-.5),1.-.05*(t1-.5)+.03*(t2-.5),1.-.12*(t1-.5));
   float fr=mfd(.006);float pore=ns(mo*210.);c*=1.-.07*fr*(pore-.5);hg+=.0004*fr*(pore-.5);
   if(M==1&&ns(mo*34.+seed)>.74)c=mix(c,c*vec3(.82,.66,.56),.4*fr);/*freckles and spots*/
   c=mix(c,c*vec3(1.08,.80,.74),.35*smoothstep(.5,.9,ns(mo*13.+9.)));/*blood in the skin*/
   rough=.52;sss=.75;mudk=.45;}
  else if(M==2){
   float fr=mfd(.004);float st=ns(vec3(mo.xy*260.,mo.z*34.));float st2=ns(vec3(mo.xy*95.,mo.z*12.));
   c*=.72+.5*st2+.25*fr*(st-.5);hg+=.0006*fr*(st-.5);rough=.42;sss=.12;mudk=.3;}
  else if(M==3||M==4||M==25||M==27||M==16){
   float pt=M==4?150.:M==3?130.:M==27?170.:M==16?100.:190.;
   vec2 p=uv*pt;float fr=mfd(1./pt);
   float chk=M==4?step(2.,mod(floor(p.x+p.y),4.)):mod(floor(p.x)+floor(p.y),2.);
   vec2 f=fract(p);float hx=sin(3.1416*f.x),hy=sin(3.1416*f.y);float wv=chk>.5?hx:hy;
   float th=h1(floor(p.x)*1.7+floor(p.y)*9.3+seed);
   float slub=M==25?ns(vec3(uv.x*17.,uv.y*140.,1.))*ns(vec3(uv.x*150.,uv.y*20.,4.)):0.;
   c*=1.-.20*fr*(1.-wv)+.10*fr*(th-.5)+(M==25?.22*(slub-.2):0.);hg+=.0011*fr*wv;
   if(M==3&&o.z>.8&&o.z<1.46){/*quilted gambeson on some tunics*/
    float qm=step(fract(seed*17.3),.45)*smoothstep(.8,.92,o.z)*smoothstep(1.46,1.36,o.z);
    if(qm>0.){vec2 q=vec2(uv.x+uv.y,uv.x-uv.y)*17.;float pu=sin(q.x)*sin(q.y);float seam=smoothstep(.0,.30,abs(sin(q.x))*abs(sin(q.y)));
     c*=1.+qm*(.20*pu-.28*(1.-seam));hg+=qm*.006*(pu*.5+.5)*mfd(.04);rough=.97;}}
   if(M==16){float d=sin((uv.x+uv.y*.6)*95.);c*=1.+.10*fr*d;hg+=.0018*fr*d;}
   rough=M==4?.96:.9;sss=M==25?.18:.10;
   /*dye variation: faded, sun-bleached patches*/
   float fade=smoothstep(.45,.9,ns(mo*6.+seed*3.));c=mix(c,vec3(lum0)*1.02,.14*fade);
   mudk=1.;}
  else if(M==11){
   float fz=ns(mo*140.);float fr=mfd(.004);
   c*=.84+.30*mfb(mo*26.)+.10*fr*(fz-.5);hg+=.0015*fr*(fz-.5);
   vec2 p=uv*70.;float tw=sin((p.x+p.y)*3.1416);c*=1.+.05*mfd(.014)*tw;
   rough=.97;sss=.22;}
  else if(M==12){
   /*locks of hair hanging down, not spots*/float cl=ns(vec3(mo.xy*62.,mo.z*15.)+ns(mo*19.)*1.6),fz=ns(vec3(mo.xy*260.,mo.z*46.));float fr=mfd(.005);
   c*=.58+.80*cl;c=mix(c,c*1.35,.45*fr*smoothstep(.55,.9,fz));c*=.88+.24*fz*fr+.12*(1.-fr);hg+=.003*fr*(fz-.5)+.004*(cl-.5);
   rough=.92;sss=.3;mudk=.6;}
  else if(M==5){
   float gr=ns(mo*170.),gr2=ns(mo*61.);float fr=mfd(.0045);
   float crack=1.-abs(2.*ns(mo*95.+1.)-1.);crack=smoothstep(.62,.95,crack);
   c*=.82+.30*gr2;c*=1.-.22*fr*crack;hg+=.0007*fr*(gr-.5)-.0009*fr*crack;
   float wear=smoothstep(.6,.9,mfb(mo*12.+seed*2.))*.5+edge*.7;
   c=mix(c,c*vec3(1.35,1.22,1.05)+.02,clamp(wear,0.,1.)*.55);rough=.55+.25*wear;
   /*stitching along the edge: short dashes that follow the rim*/
   float eb=smoothstep(.22,.30,edge)*smoothstep(.55,.40,edge);float dash=step(.5,fract((mo.x+mo.y+mo.z)*95.));
   c=mix(c,c*vec3(1.4,1.3,1.1),.5*eb*dash*mfd(.01));
   sss=0.;mudk=1.;}
  else if(M==6){
   float ax=mo.z;float g=ns(vec3(mo.x*55.,mo.y*55.,mo.z*5.5));float g2=ns(vec3(mo.x*190.,mo.y*190.,mo.z*18.));float ring=sin((g*7.+mo.x*22.)*3.1416);
   c*=.80+.38*g+.12*(g2-.5)*mfd(.004);c*=1.-.10*smoothstep(.6,1.,ring)*mfd(.008);
   hg+=.0008*mfd(.005)*(g2-.5);rough=.68+.15*(1.-g);sss=0.;mudk=.5;}
  else if(M==7||M==8||M==13||M==9){
   float fr=mfd(.006);
   if(M==9){
    vec2 p=uv*72.;float a=mring(p),b=mring(p*vec2(1.,1.)+vec2(.5,.5)+vec2(.0,.0));float rs=max(a,b);
    float fm=mfd(.014);float row=floor(p.y);float rt=h1(row*3.3+floor(p.x)*7.1);
    float m=mix(1.,.30+.95*rs,fm);m*=1.+fm*.14*(rt-.5);c*=m*(.9+.25*mfb(mo*9.));hg+=.0020*fm*rs;
    c=mix(c,c*vec3(.82,.60,.46),.18*smoothstep(.62,.9,ns(mo*17.+4.))*fm);/*rust-brown tint at the ring joints*/
    rough=.42;metal=.62;mudk=.6;}
   else{
    vec2 q=uv;float br=ns(vec3(q.x*420.,q.y*12.,seed))*.55+ns(vec3(q.x*130.,q.y*7.,seed+2.))*.45;/*brushed along x*/
    float dent=mfb(mo*16.+seed*4.);float hammer=ns(mo*52.);
    float sc=smoothstep(.80,.93,ns(vec3(uv*vec2(60.,8.)+vec2(seed*9.,0.),1.)))+smoothstep(.82,.94,ns(vec3(uv.yx*vec2(48.,6.),seed)));
    if(M==13){
     c*=.85+.30*dent;c=mix(c,c*vec3(.80,.74,.60),.35*smoothstep(.55,.85,ns(mo*23.))*fr);/*tarnish*/
     c*=1.+.12*fr*(br-.5);rough=.26+.12*dent;metal=.92;c*=1.12;mudk=.35;}
    else{
     bool st=M==8;
     c=mix(c,vec3(lum0),.35);c*=.88+.24*dent+(st?.05:.04)*fr*(br-.5)*2.;
     hg+=.0012*(dent-.5)+.0004*fr*(hammer-.5)*2.;
     c=mix(c,c*1.5+.04,clamp(sc,0.,1.)*.45*fr);/*scratches*/
     float wear=clamp(edge*.6,0.,.6);c=mix(c,c*vec3(1.16,1.16,1.18)+.02,wear*.5);/*bright worn edges; gentle, the measure is one value per triangle*/
     if(!st){float rs=smoothstep(.60,.82,mfb(mo*14.+seed*6.));c=mix(c,vec3(.36,.20,.11)*(.8+.4*lum0),rs*.55);rough=.46+.4*rs;metal=.72*(1.-.8*rs);}
     else{float rs=smoothstep(.76,.9,mfb(mo*11.+seed*6.));c=mix(c,vec3(.34,.24,.17)*(.9+.5*lum0),rs*.35);rough=.25+.1*(1.-br)+.5*rs;metal=.95*(1.-.6*rs);c*=1.08;}
     mudk=.55;}}
   }
  else if(M==10){
   float face=vQ.z>=-.2?1.:0.;
   float g=ns(vec3(mo.x*30.,mo.y*30.,mo.z*4.)),g2=ns(vec3(mo.x*150.,mo.y*150.,mo.z*14.));
   float chip=smoothstep(.62,.82,mfb(mo*17.+seed*3.))*.55+edge*.6;/*paint chipped to bare wood at the rim and in patches*/
   vec3 wood=vec3(.52,.38,.22)*(.8+.4*g);
   float stroke=ns(vec3(uv*vec2(190.,18.),seed));
   if(face>.5){c*=.93+.14*stroke*mfd(.006)+.1*(g-.5);c=mix(c,wood,clamp(chip,0.,1.)*.6);rough=.62+.2*chip;hg+=.0008*mfd(.006)*(g2-.5);}
   else{c*=.76+.4*g;c*=1.-.08*mfd(.008)*smoothstep(.6,1.,sin((g*6.+mo.x*18.)*3.1416));rough=.78;}
   sss=0.;mudk=.7;}
  else if(M==15){rough=.06;metal=0.;sss=0.;mudk=0.;}
  /*mud and dust rising from the ground on boots, hems and low armour*/
  float mm=clamp(mud*mudk,0.,1.);vec3 mc=vec3(.30,.23,.16)*(.7+.5*ns(mo*40.));
  c=mix(c,mc,mm*.62);rough=mix(rough,.95,mm);metal*=1.-mm*.9;hg*=1.-mm*.4;
  /*bump: the height hg is in metres, the gradient comes from screen derivatives*/
  {vec3 dpx=dFdx(vW),dpy=dFdy(vW);vec3 r1=cross(dpy,n),r2=cross(n,dpx);float det=dot(dpx,r1);
   if(abs(det)>1e-12){vec3 gr=sign(det)*(dFdx(hg)*r1+dFdy(hg)*r2);n=normalize(abs(det)*n-gr*bs);}}
 }}
`;
return{F0,F1}})();
