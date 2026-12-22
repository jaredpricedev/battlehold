/* Draws everything live in the hand-painted look: flat tones, ink lines, violet shadows, paper. */
const Paint=(()=>{
const N3=`
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float h1(float n){return fract(sin(n*127.1)*43758.5453);}`;
const CAM=`uniform vec4 uCam;uniform vec4 uPit;uniform vec4 uZ;uniform mat4 uL;uniform bool uShadow;
vec4 cam(vec3 w){if(uShadow)return uL*vec4(w,1);float x=w.x*uCam.x-w.y*uCam.y,y=w.x*uCam.y+w.y*uCam.x;return vec4((x-uCam.z)*uZ.x,(y*uPit.x+w.z*uPit.y-uCam.w)*uZ.y,(y*uPit.y-w.z*uPit.x-uPit.z)/uPit.w,1);}`;
const VM=`#version 300 es
precision highp float;precision highp int;
layout(location=0)in vec3 aP;layout(location=1)in vec2 aM;layout(location=2)in vec3 aN;layout(location=3)in vec3 aQ;layout(location=4)in vec4 aI;layout(location=5)in vec4 aW;layout(location=6)in vec4 iA;layout(location=7)in vec4 iB;
uniform float uS,uT;uniform int uMode,uBone,uFlex;uniform highp sampler2D uB;${CAM}
out vec3 vN,vO,vQ,vW,vON;out float vAO;flat out int vM;flat out vec4 vA,vB;
mat4x3 bone(int b,int r){vec4 a=texelFetch(uB,ivec2(b*3,r),0),c=texelFetch(uB,ivec2(b*3+1,r),0),d=texelFetch(uB,ivec2(b*3+2,r),0);return mat4x3(a.x,c.x,d.x,a.y,c.y,d.y,a.z,c.z,d.z,a.w,c.w,d.w);}
void main(){vec3 p=aP*uS,n=aN;vM=int(aM.x+.5);vAO=aM.y/255.;vQ=aQ*4.;vO=p;vON=n;vA=iA;vB=iB;vec3 w;
 if(uMode==0){int r=int(iA.x+.5);if(uFlex==1){float u=p.z/.80;u*=u;p.y-=iB.z*.26*u;p.z*=1.-.13*iB.z*u;}if(uFlex==2&&p.y>.36&&abs(p.x)>.045){float u=p.x/.40;u*=u;p.y-=iB.z*.12*u;p.x*=1.-.08*iB.z*u;}mat4x3 m;if(uBone>=0)m=bone(uBone,r);else{vec4 k=aW/(aW.x+aW.y+aW.z+aW.w);m=bone(int(aI.x+.5),r)*k.x+bone(int(aI.y+.5),r)*k.y+bone(int(aI.z+.5),r)*k.z+bone(int(aI.w+.5),r)*k.w;}w=m*vec4(p,1);n=mat3(m)*n;}
 else if(uMode==1){if(uBone==1){float u=clamp(p.x,0.,1.);p.y+=u*.13*(sin(p.x*4.2-uT*5.5+iB.y*6.)+.4*sin(p.z*5.+uT*3.));p.z+=u*.04*sin(p.x*3.-uT*4.);}
  float c=cos(iA.z),s=sin(iA.z);p*=iA.w;w=vec3(c*p.x-s*p.y+iA.x,s*p.x+c*p.y+iA.y,p.z);n=vec3(c*n.x-s*n.y,s*n.x+c*n.y,n.z);}
 else{if(iA.w>0.)p.y*=iA.w;vec3 y=normalize(iB.xyz),x=normalize(cross(y,vec3(.01,.02,1.))),z=cross(x,y);w=iA.xyz+x*p.x+y*p.y+z*p.z;n=x*n.x+y*n.y+z*n.z;}
 vN=n;vW=w;gl_Position=cam(w);
 /* the thigh runs just under the skirt: drawn a few centimetres deeper, it cannot prick through cloth that lies on it */
 if(!uShadow&&uMode==0&&uBone<0&&vM==4)gl_Position.z+=.075*smoothstep(.56,.74,aP.z*uS)/uPit.w;}`;
const LIT=`uniform highp sampler2D uSh;uniform mat4 uL2;uniform vec3 uSun;uniform float uPx;
float shade(vec3 w,vec3 n,float b){vec4 l=uL2*vec4(w+n*b,1);vec3 s=l.xyz*.5+.5;if(s.x<0.||s.y<0.||s.x>1.||s.y>1.||s.z>1.)return 1.;float q=0.,e=1.1/2048.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)q+=texture(uSh,s.xy+vec2(i,j)*e).r+.0011<s.z?0.:1.;return q/9.;}`;
const FM=`#version 300 es
precision highp float;precision highp int;
in vec3 vN,vO,vQ,vW,vON;in float vAO;flat in int vM;flat in vec4 vA,vB;uniform vec3 uPal[64];uniform int uMode;uniform float uT;${N3}${LIT}
layout(location=0)out vec4 oC;layout(location=1)out vec4 oX;
float seg(vec3 p,vec3 a,vec3 b){vec3 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
float mark(vec2 p,int team){float m=0.;if(team==0){float a=abs(p.x);if(a<.019&&p.y>-.22&&p.y<.24)m=1.;for(int i=0;i<3;i++){float v=-.15+.12*float(i),l=.20-.045*float(i),x=(p.y-v)*.95;if(p.y>v&&p.y<v+l&&abs(a-x)<.023)m=1.;}}
 else{float r=length(p),an=fract(atan(p.y,p.x)/.785398+16.5)-.5;if(abs(r-.175)<.023||(r<.29&&r>.10&&abs(an)*.785*r<.020))m=1.;}return m;}
uniform int uStyle;
/*MAT0*/
/*LND0*/
/*LIT0*/
/*BL0*/
void main(){vec3 n=normalize(vN);int team=uMode==0?int(vB.x+.5):uMode==1?int(vB.x+.5):0;int M=vM;float seed=uMode==0?vA.y:vB.y;
 /*wreck patch: the dents number also carries cracks (16s), bites (64s) and armour dents (512s); b2 carries a shield's half sizes*/
 float dv=vB.w,dB=mod(dv,16.),dC=floor(mod(dv/16.,4.)),dN=floor(mod(dv/64.,8.)),dA=floor(dv/512.),sx=floor(vB.z/100.)/100.,sy=mod(vB.z,100.)/100.;
 if(uMode==0&&dN>.5){for(int i=0;i<3;i++){if(mod(floor(dN/exp2(float(i))),2.)<.5)continue;float a=h1(seed*7.+float(i)*3.1)*6.2832;vec2 ce=vec2(cos(a)*sx,sin(a)*sy)*.97;float r=.085+.06*h1(seed*3.+float(i)*1.7);if(length(vQ.xy-ce)<r*(.75+.5*ns(vO*42.+seed*5.)))discard;}}
 vec3 c=uPal[(M==30?1:M)+team*32];float rough=.8,metal=0.,sss=0.,emis=0.;/*lead: set by the modern material chunks*/float fine=smoothstep(60.,200.,uPx);float dirt=0.;float spec=0.;vec3 o=vO;float f1=20.,f2=62.;float line=1.;
 if(uMode==0){
  if(M==30||M==1){c*=mix(.62,1.06,fract(seed*7.31));if(M==30){vec3 q=vQ;c=mix(c,c*vec3(1.12,.80,.74),.5*smoothstep(.05,.0,length(vec3(abs(q.x),q.yz)-vec3(.05,.085,-.03))));
    int k=int(vA.w+.5);for(int i=0;i<k&&i<4;i++){float a=h1(seed*9.+float(i)*3.7),b=h1(seed*5.+float(i)*1.9),sd=(i+int(seed*8.))%2==0?1.:-1.;vec3 A=vec3(sd*(.012+.03*a),.118,.062-.05*b),B=vec3(sd*(.052+.028*b),.088,-.030-.035*a);float w=(.0060+.0035*a)*(.7+.6*ns(q*70.));float d=seg(q,A,B);c=mix(c,vec3(.86,.50,.44),smoothstep(w*1.15,w*.8,d));c=mix(c,vec3(.32,.14,.12),.7*smoothstep(w*.55,w*.2,d));}}}
  int code=int(vA.z+.5),pat=code%8,shd=(code/8)%8;bool war=code>=64;float hue=vB.y;vec3 bone=vec3(.86,.80,.66),dark=team==0?vec3(.15,.17,.20):vec3(.16,.13,.13);
  if(M==2){float g=vB.z,t=fract(hue*7.7);vec3 hc=t<.34?vec3(.24,.16,.11):t<.60?vec3(.40,.25,.13):t<.78?vec3(.60,.30,.11):t<.92?vec3(.72,.55,.28):vec3(.12,.10,.10);c=mix(hc,vec3(.74,.71,.66),g);}
  if(M==25){float t=fract(hue*3.3);c=team==0?(t<.4?c:t<.6?vec3(.62,.56,.46):t<.8?vec3(.56,.58,.50):vec3(.70,.56,.34)):(t<.4?c:t<.6?vec3(.42,.34,.30):t<.8?vec3(.58,.42,.22):vec3(.60,.46,.40));}
  if(M==3||M==25){vec3 alt=M==25?c*.58:fract(hue*5.1)<.55?bone:fract(hue*5.1)<.8?dark:mix(c,vec3(.80,.56,.20),.8);float an=atan(o.x,o.y*1.2),k=0.;
   if(pat==1)k=step(0.,o.x);if(pat==2)k=step(.5,fract(an*2.55+.25));if(pat==3)k=step(.55,fract(o.z*5.2));if(pat==4)k=abs(step(0.,o.x)-step(1.16,o.z));if(pat==5)k=abs(step(.5,fract(an*2.23))-step(.5,fract(o.z*6.)));if(pat==6)k=max(step(o.z,.72)*step(.5,o.z),step(1.40,o.z)*step(abs(o.x),.2));
   if(pat==7){vec3 cell=floor(vec3(an*3.,o.z*8.,0.));k=step(.74,h3(cell+seed*9.));alt=c*vec3(.72,.62,.55);}c=mix(c,alt,k*(M==25&&pat!=7?.8:1.));}
  if(M==11){float t=fract(hue*9.1);c=team==0?(t<.45?c:t<.7?vec3(.30,.36,.42):vec3(.46,.44,.26)):(t<.5?c:t<.75?vec3(.46,.12,.10):vec3(.52,.40,.24));}
  if(M==12){float t=fract(hue*2.7);c=t<.5?c:t<.8?vec3(.34,.32,.33):vec3(.66,.60,.50);c*=.8+.4*ns(o*30.);}
  if(M==27){float t=fract(hue*4.9);c=t<.6?c:team==0?vec3(.82,.56,.20):vec3(.66,.14,.10);}
  if(M==30&&war&&vQ.y>.02){float b=smoothstep(.030,.026,abs(vQ.z-.012+.25*abs(vQ.x)-.01));c=mix(c,uPal[10+team*32]*.9,b*.9);}
  if(M==3||M==4)c*=mix(.84,1.12,fract(seed*5.77+float(M)*.37));
  if(M==10){if(vQ.z<-.2)c=uPal[6]*(.75+.35*ns(vec3(vQ.x*60.,vQ.y*5.,2.)));else{vec2 z=vQ.xy;vec3 al=team==0?vec3(.925,.886,.784):vec3(.13,.11,.118);float k=0.;
   if(shd==0)k=mark(z,team);if(shd==1)k=step(0.,z.x);if(shd==2)k=abs(step(0.,z.x)-step(.04,z.y));if(shd==3)k=max(step(abs(z.y+.95*abs(z.x)-.12),.048),step(abs(z.y+.95*abs(z.x)+.06),.048));if(shd==4)k=step(.5,fract(z.x*5.+.25));if(shd==5)k=step(.5,fract(atan(z.y-.02,z.x)*8./6.28318))*step(.11,length(z));if(shd==6)k=step(min(abs(z.x-z.y*.8),abs(z.x+z.y*.8)),.045);if(shd==7)k=max(step(abs(length(z)-.20),.030),step(length(z),.11));
   c=mix(c*(.88+.24*ns(vec3(z*9.,seed*9.))),al,k);
    for(int i=0;i<9;i++){if(float(i)>=dB)break;float a=h1(seed*31.+float(i)),b=h1(seed*17.+float(i)*2.3),t=h1(seed+float(i)*5.1)*3.14;vec2 d=vQ.xy-vec2(a*.5-.25,b*.56-.28);float al=d.x*cos(t)+d.y*sin(t),ac=-d.x*sin(t)+d.y*cos(t);float L=.06+.09*a;if(abs(al)<L)c=mix(c,vec3(.75,.60,.40),smoothstep(.009,.004,abs(ac)+abs(al)/L*.004));}}}
  if(M==10&&dC>.5&&vQ.z>=-.2){for(int i=0;i<3;i++){if(float(i)>=dC)break;float a=h1(seed*13.+float(i)*2.9)*6.2832;vec2 d0=vec2(cos(a),sin(a)),nn=vec2(-d0.y,d0.x),p0=d0*vec2(sx,sy)*.97;float l1=.20+.14*h1(seed+float(i)*4.1),l2=.12+.14*h1(seed*2.+float(i)*1.3);vec2 p1=p0-d0*l1+nn*(h1(seed*5.+float(i))-.5)*.14,p2=p1-d0*l2+nn*(h1(seed*9.+float(i))-.5)*.2,p3=p1+nn*(h1(seed*4.+float(i))-.5)*.2-d0*.02;vec3 q3=vec3(vQ.xy,0.);float dd=min(min(seg(q3,vec3(p0,0.),vec3(p1,0.)),seg(q3,vec3(p1,0.),vec3(p2,0.))),seg(q3,vec3(p1,0.),vec3(p3,0.)));c=mix(c,vec3(.93,.85,.68),.55*smoothstep(.026,.014,dd));c=mix(c,vec3(.07,.05,.045),smoothstep(.0125,.006,dd));}}
  if(uMode==0&&dA>.5&&(M==7||M==8||M==9)){vec3 g=vO*11.+seed*13.;vec3 ce=floor(g),f=fract(g)-.5;if(h3(ce+seed*7.)<min(.7,dA*.085)){vec3 off=(vec3(h3(ce+1.7),h3(ce+3.1),h3(ce+5.3))-.5)*.5;float dd=length(f-off);float dn=smoothstep(.30,.12,dd);c=mix(c,c*.50,dn);c+=vec3(.22,.21,.19)*smoothstep(.38,.30,dd)*(1.-smoothstep(.30,.22,dd));}}
  if(M==9)c*=1.-fine*.30*(1.-smoothstep(.04,.26,abs(length(fract(vQ.xy*95.+vec2(.5*mod(floor(vQ.y*95.),2.),0.))-.5)-.34)));
  if(M==15){float r=length(vQ.xy);c=vQ.z>1.5&&false?vec3(.78,.82,.85):r<.0078?vec3(.12,.09,.09):vec3(.90,.86,.80);}
  if(M==16)c*=.78+.3*abs(sin(vO.z*70.));
  /*MAT1*/
  /*BL1*/
  if(M==7||M==8||M==13)spec=1.;
  dirt=smoothstep(.75,.0,vW.z+.25*ns(vO*9.))*.42;
 }else if(uMode==1){f1=8.;f2=26.;vec3 a=abs(vON);vec2 uv=a.x>a.y?vec2(o.y,o.z):vec2(o.x,o.z);
  if(M==17){if(a.z>.8)uv=o.xy;float r=floor(uv.y/.42),x=uv.x/.95+.5*mod(r,2.)+h1(r)*.3;vec2 fr=vec2(fract(x)*.95,uv.y-r*.42);float e=min(min(fr.x,.95-fr.x),min(fr.y,.42-fr.y));c*=.86+.22*h1(floor(x)*7.+r*13.);float k=smoothstep(8.,22.,uPx);c=mix(c,c*vec3(.50,.43,.46),(1.-smoothstep(.018,.045,e))*.8*k);}
  if(M==18){float z=o.z*2.6,r=floor(z);c*=.82+.3*h1(r*3.+floor((o.x+o.y)*1.5+.5*mod(r,2.)));c*=1.-.45*smoothstep(.86,.97,fract(z));}
  if(M==21)c*=.78+.4*ns(vec3(o.x*11.,o.z*2.,o.y*2.));if(M==19)c*=(.75+.4*h1(floor(uv.x/.24)))*(fract(uv.x/.24)<.10?.5:1.);
  if(M==22){f1=5.;f2=15.;c*=vec3(.92,.98,.9)*(.72+.5*ns(o*3.4+seed*9.));c=mix(c,c*vec3(1.35,1.02,.7),fract(seed*3.3)*.5);}
  if(M==24){if(vB.z>.5){float s=step(.5,fract(atan(o.y,o.x)*6./6.28318));c=mix(c,vec3(.86,.80,.66),s*.75);}else c=mix(c,team==0?vec3(.925,.886,.784):vec3(.13,.11,.118),mark(vec2(vQ.x*.5,vQ.y*.46),team));}
  /*LND1*/
 }else{c=M==6?vec3(.50,.36,.22):M==27?vec3(.88,.84,.74):vec3(.34,.34,.38);}
 /*LIT1*/
 float sh=shade(vW,n,uMode==1?.05:.014);float nl=max(dot(n,uSun),0.);float lit=nl*sh*(.45+.55*vAO);
 float wob=(ns(o*f1+seed*3.)-.5)*.16+(ns(o*f2)-.5)*.12;float v=lit+wob;float w1=smoothstep(.20,.27,v),w2=smoothstep(.60,.70,v);
 c=mix(c,vec3(.40,.31,.21),dirt*(.5+.5*ns(o*14.)));
 float l=dot(c,vec3(.3,.59,.11));vec3 s=l+(c-l)*1.22;
 vec3 a0=s*vec3(.52,.50,.60)+vec3(.035,.028,.060),a1=s*vec3(.90,.88,.86)+.03,a2=min(s*vec3(1.16,1.10,.98)+vec3(.10,.085,.05),1.);
 vec3 r=mix(mix(a0,a1,w1),a2,w2);r*=1.-.38*pow(1.-vAO,1.3);
 if(spec>0.){vec3 h=normalize(uSun+normalize(vec3(uPal[63])));float sp=pow(max(dot(n,h),0.),26.)*sh;r=mix(r,vec3(1.,.98,.92),smoothstep(.22,.36,sp+wob*.4)*.9);}
 r*=1.+(ns(o*f2*1.7)-.5)*.16+(ns(vec3(o.x*f1*.6,o.y*f1*.6,o.z*f1*3.))-.5)*.16;
 /*LIT2*/
 oC=vec4(r,1);oX=vec4(n.xy*.5+.5,(float(M)+.5)/34.,uMode==0?fract(seed*.731+.13)*.8+.1:uMode==1?.95:.02);}`;
const FS=`#version 300 es
precision highp float;void main(){}`;
const VG=`#version 300 es
precision highp float;layout(location=0)in vec2 a;${CAM}out vec3 vW;void main(){vW=vec3(a,0.);gl_Position=cam(vW);}`;
const FG=`#version 300 es
precision highp float;in vec3 vW;uniform sampler2D uG;uniform int uStyle;${N3}${LIT}
/*LNDG0*/
/*LITG0*/
layout(location=0)out vec4 oC;layout(location=1)out vec4 oX;
/*MK0*/
void main(){vec2 u=vec2((vW.x+70.)/140.,(45.-vW.y)/140.);vec3 c=texture(uG,clamp(u,0.,1.)).rgb;
 float k=smoothstep(45.,160.,uPx);vec3 p=vec3(vW.xy,0.);c*=1.+k*((ns(p*2.3)-.5)*.16+(ns(p*9.)-.5)*.13+(ns(vec3(p.x*40.,p.y*13.,1.))-.5)*.10);
 /*LNDG1*/
 /*MK1*/
 /*LITG1*/
 float s=1.-shade(vW,vec3(0,0,1),.004);s=smoothstep(.30,.60,s+(ns(p*3.5)-.5)*.34+(ns(p*13.)-.5)*.14);s*=.52*(.86+.28*ns(p*1.7));
 c=mix(c,vec3(.20,.16,.30),s);
 /*LITG2*/
 oC=vec4(c,1);oX=vec4(.5,.5,0.,0.);}`;
const VT=`#version 300 es
precision highp float;/*MKV*/layout(location=0)in vec2 a;layout(location=6)in vec4 iA;uniform float uT;${CAM}out float vH;
void main(){float b=floor(a.x+.5),t=a.y,w=fract(a.x+.5)-.5;vec3 R=vec3(uCam.x,-uCam.y,0.);float sp=(b-1.)*.055,h=iA.z*(1.-.25*abs(b-1.));/*MKH*/vec3 p=vec3(iA.xy,0.)+R*(sp*(1.+t*1.3)+w*2.*.0075*(1.-t*.75)+t*t*.05*sin(uT*1.7+iA.w*6.3+iA.x*.3));p.z=h*t;vH=t;gl_Position=cam(p);}`;
const FT=`#version 300 es
precision highp float;in float vH;uniform int uStyle;/*LNDT0*/layout(location=0)out vec4 oC;layout(location=1)out vec4 oX;void main(){oC=vec4(mix(vec3(.50,.46,.27),vec3(.66,.62,.36),vH),1);/*LNDT1*/oX=vec4(.5,.5,0.,1.);}`;
const VQ=`#version 300 es
precision highp float;out vec2 u;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);u=p*.5+.5;gl_Position=vec4(p,0,1);}`;
const FP=`#version 300 es
precision highp float;in vec2 u;uniform sampler2D uC,uX,uPa;uniform highp sampler2D uD;uniform vec2 uR;uniform float uPx,uRange,uDpr,uGut;uniform vec2 uOff;uniform float uInk,uFoc;uniform int uStyle;${N3}out vec4 o;
/*POST0*/
float D(vec2 p){return texture(uD,p).r*uRange;}
void main(){vec2 e=1./uR;vec3 c=texture(uC,u).rgb;float d=D(u);vec4 x=texture(uX,u);
 float nz=ns(vec3(u*uR/(9.*uDpr)+uOff,1.));float w=clamp(.0085*uPx,.62*uDpr,2.5*uDpr)*(.62+.8*nz);float sil=0.,mt=0.,cr=0.;
 vec2 K[4];K[0]=vec2(1,0);K[1]=vec2(0,1);K[2]=vec2(.7,.7);K[3]=vec2(.7,-.7);float pz=uPx/uDpr,nr=smoothstep(16.,60.,pz);float th=max(.055,mix(6.,3.2,nr)*w/uPx);
 for(int i=0;i<4;i++){vec2 q=K[i]*w*e;float a=D(u+q),b=D(u-q);vec4 xa=texture(uX,u+q),xb=texture(uX,u-q);if(xa.a<.98&&xb.a<.98)sil=max(sil,smoothstep(th,th*1.7,abs(a+b-2.*d)));
  if(x.b>0.||xa.b>0.||xb.b>0.){mt=max(mt,step(.012,max(abs(xa.b-x.b),abs(xb.b-x.b))));mt=max(mt,1.2*step(.004,max(abs(xa.a-x.a),abs(xb.a-x.a))));}cr=max(cr,length(xa.rg-xb.rg));}
 if(x.a>.98)sil=0.;float far=smoothstep(14.,34.,uPx/uDpr);float I=max(sil*mix(.66,1.,nr),min(mt,1.)*mix(.16,.62,nr));I=max(I,smoothstep(.34,.75,cr)*.34*far);I*=.80+.35*nz;
 if(uInk>.001){float L=dot(c,vec3(.3,.59,.11));vec3 pp=vec3(.95,.89,.76),ik=vec3(.13,.085,.075);float ht=step(.52,fract((u.x*uR.x+u.y*uR.y)/(5.*uDpr)));float t=1.-smoothstep(.17,.24,L)*(1.-ht*.8*(1.-smoothstep(.34,.42,L)));vec3 w=mix(pp,ik,t);float fo=step(abs(x.a-uFoc),.0032);c=mix(c,w,uInk*(1.-fo));c=mix(c,c*1.12+.03,uInk*fo);}
 c=mix(c,vec3(.17,.105,.085),clamp(I,0.,1.)*.94);
 vec3 pa=texture(uPa,u*uR/(512.*uDpr)).rgb;c*=mix(vec3(1.),pa*1.06,.85);
 /*POST1*/
 o=vec4(c,1);}`;
let gl,prog={},mesh={},tex={},fb={},W=1,H=1,ms=0,style=1;/*lead: 1 modern, 0 painted (the old look)*/const MAXM=900;/*marks patch: room for dropped gear rows*/
const RW=Body.RW,BW=RW/4,bones=new Float32Array(MAXM*RW);/* a row per man, three texels per joint (body.js) */
function sh(t,s){const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o)+s.split('\n').slice(0,3).join('|'));return o}
function pr(v,f){const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,v));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,f));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return{p,u:names(p)}}
function names(p){const u={};for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<n;i++){const a=gl.getActiveUniform(p,i),k=a.name.replace('[0]','');u[k]=gl.getUniformLocation(p,a.name)}return u}
/* the men's shader without its discard: only bitten shields need that, and with it a graphics card cannot reject hidden pixels before
   shading them. Built in the background (where the browser can); until it is ready the full shader draws everything. */
let gpuMs=0,tq=null;/* the card's own time for a frame, where the browser gives it: one frame in four is timed */
function clockOn(){if(!tq){const x=gl.getExtension('EXT_disjoint_timer_query_webgl2');tq={x,q:x?gl.createQuery():null,st:0,n:0}}if(!tq.x)return;
  if(tq.st===2&&gl.getQueryParameter(tq.q,gl.QUERY_RESULT_AVAILABLE)){tq.st=0;const v=gl.getQueryParameter(tq.q,gl.QUERY_RESULT)/1e6;if(!gl.getParameter(tq.x.GPU_DISJOINT_EXT)&&v>.05&&v<500)gpuMs=gpuMs?gpuMs+(v-gpuMs)*.5:v}
  if(tq.st===0&&++tq.n%4===0){gl.beginQuery(tq.x.TIME_ELAPSED_EXT,tq.q);tq.st=1}}
function clockOff(){if(tq&&tq.st===1){gl.endQuery(tq.x.TIME_ELAPSED_EXT);tq.st=2}}
/* close meshes or far ones: a little slack, so a drifting zoom does not flick between them */
let close=false;const near=z=>close=z>(close?55:58);
let plain=null,plainExt=null;function plainStart(){plainExt=gl.getExtension('KHR_parallel_shader_compile');if(!plainExt)return;const mk=(t,x)=>{const o=gl.createShader(t);gl.shaderSource(o,x);gl.compileShader(o);return o},p=gl.createProgram();gl.attachShader(p,mk(gl.VERTEX_SHADER,VM));gl.attachShader(p,mk(gl.FRAGMENT_SHADER,srcM.replace(/\bdiscard\b/g,'')));gl.linkProgram(p);plain=p}
function plainReady(){if(!plain||!gl.getProgramParameter(plain,plainExt.COMPLETION_STATUS_KHR))return;if(gl.getProgramParameter(plain,gl.LINK_STATUS))prog.n={p:plain,u:names(plain)};plain=null}
const b64=s=>{const b=atob(s),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a};
function addMesh(name,j,turn){const v=b64(j.v),I=b64(j.i);
  if(turn){const d=new DataView(v.buffer);for(let i=0;i<j.n;i++){const o=i*28,a=[0,2,4].map(k=>d.getInt16(o+k,true)),b=turn(a);[0,2,4].forEach((k,q)=>d.setInt16(o+k,b[q],true));const n=[8,9,10].map(k=>d.getInt8(o+k)),m=turn(n);[8,9,10].forEach((k,q)=>d.setInt8(o+k,m[q]))}}
  const vb=gl.createBuffer(),I0=j.w===4?new Uint32Array(I.buffer,0,I.length>>2):new Uint16Array(I.buffer,0,I.length>>1);gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,v,gl.STATIC_DRAW);
  const base=n0(name),mode=/^(man|[hbmx]_)/.test(name)||GEAR[base]?0:name.startsWith('arrow')?2:1,old=mesh[name],m=mesh[name]={vb,s:j.s,mode,bone:mode===0?(GEAR[base]??-1):name==='flag'?1:-1,flex:base==='w_bow'?1:base==='w_xbow'?2:0,data:new Float32Array(64),c:0,cm:0,o:0,i:old?old.i:meshN++,L:[]};
  bounds(m,name,v,j.n);if(j.t>24000&&mode===1)m.big=1;m.L.push(list(m,I0,0));
  /* closed shells: their insides are never seen (cut bodies, cloth sheets and flags are open) */m.cull=mode===0&&!/^(manc|x_cloth|x_tabardc|x_g[bp]\d|x_wk)/.test(name);/* stumps and shield shards are open too */
  /* lighter lists, made in the background (lod.js) */
  if(self.Lod&&j.t>540&&!m.live&&m.bone!==1){const E=/_far$/.test(name)?EF:mode===1?EW:EN;Lod.ask(name+'#'+m.i,v,I0,j.s,E,L=>{let was=j.t;L.forEach((x,k)=>{if(x.length<was*.85){was=x.length;m.L.push(list(m,x,E[k]))}})})}}
const EN=[.003,.006,.012],EF=[.012,.022],EW=[.010,.020],n0=n=>n.replace(/_(near|far)$/,'');let meshN=0;
/* one index list over a mesh's vertices. A big mesh (the castle) is cut into blocks of ground, so only the blocks in view are drawn */
function list(m,I,e){const l={e,n:I.length,t:I.BYTES_PER_ELEMENT===4?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,z:I.BYTES_PER_ELEMENT,off:-1,b:null,a:gl.createVertexArray()};
  if(m.big){const P=m.P,B=new Map();for(let t=0;t<I.length;t+=3){const k=Math.floor(P[I[t]*3]/6)*4096+Math.floor(P[I[t]*3+1]/6);let q=B.get(k);if(!q)B.set(k,q=[]);q.push(I[t],I[t+1],I[t+2])}
    const J=new I.constructor(I.length);let o=0;l.b=[];for(const q of B.values()){const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(const i of q)for(let c=0;c<3;c++){const p=P[i*3+c];if(p<lo[c])lo[c]=p;if(p>hi[c])hi[c]=p}J.set(q,o);l.b.push({o,n:q.length,x:(lo[0]+hi[0])/2,y:(lo[1]+hi[1])/2,z:(lo[2]+hi[2])/2,r:Math.hypot(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2])/2});o+=q.length}I=J}
  gl.bindVertexArray(l.a);gl.bindBuffer(gl.ARRAY_BUFFER,m.vb);const at=(k,n,t,nm,o)=>{gl.enableVertexAttribArray(k);gl.vertexAttribPointer(k,n,t,nm,28,o)};
  at(0,3,gl.SHORT,true,0);at(1,2,gl.UNSIGNED_BYTE,false,6);at(2,3,gl.BYTE,true,8);at(3,3,gl.SHORT,true,12);at(4,4,gl.UNSIGNED_BYTE,false,20);at(5,4,gl.UNSIGNED_BYTE,true,24);for(const k of[6,7]){gl.enableVertexAttribArray(k);gl.vertexAttribDivisor(k,1)}
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,I,gl.STATIC_DRAW);gl.bindVertexArray(null);return l}
/* a ball that holds one copy of the mesh, for telling whether it is on screen: a point carried by one bone, and a reach */
function bounds(m,name,v,n){const d=new DataView(v.buffer,v.byteOffset),k=m.s/32767,P=new Float32Array(n*3);let any=0;for(let i=0;i<n;i++)for(let c=0;c<3;c++)any|=P[i*3+c]=d.getInt16(i*28+c*2,true)*k;for(let i=0;i<n*3&&!any;i++)if(P[i])any=1;
  m.live=!any;if(!any)return;const dom=i=>{let b=0;for(let q=1;q<4;q++)if(v[i*28+24+q]>v[i*28+24+b])b=q;return v[i*28+20+b]};
  let b=m.bone,x=P[0],y=P[1],z=P[2],one=true;if(m.mode===0){if(b<0){b=dom(0);for(let i=1;i<n&&one;i++)if(dom(i)!==b)one=false}else{x=y=z=0}if(/^manc?\d/.test(name)){b=1;x=y=0;z=1.15}}else x=y=0;
  let r=0;for(let i=0;i<n;i++)r=Math.max(r,Math.hypot(P[i*3]-x,P[i*3+1]-y,P[i*3+2]-z));m.cb=b;m.cx=x;m.cy=y;m.cz=z;m.r=m.mode===0?(one?r*1.2+.1:Math.max(1.8,r*1.2)):r+(m.bone===1?.5:.05);if(m.mode===1&&n>20000)m.P=P}
const PALB={1:[206,154,118],2:[74,52,36],4:[96,80,62],5:[98,62,38],6:[152,112,70],7:[104,108,114],8:[146,154,166],9:[112,118,128],12:[112,90,68],13:[204,158,64],16:[176,156,116],17:[206,192,162],18:[72,92,108],19:[124,90,58],20:[26,22,28],21:[196,164,86],22:[112,112,52],23:[98,80,62],25:[196,178,142],26:[158,148,132]};
const T0={3:[38,96,116],10:[34,92,114],11:[196,134,42],24:[38,100,122],27:[236,226,204],29:[112,26,20]},T1={3:[150,48,34],10:[156,46,30],11:[58,48,52],24:[160,46,30],25:[138,104,78],27:[40,34,36],2:[44,34,30],29:[112,26,20]};
const pal=new Float32Array(192);[T0,T1].forEach((t,i)=>{for(const[k,v]of Object.entries({...PALB,...t}))for(let j=0;j<3;j++)pal[(i*32+ +k)*3+j]=v[j]/255});
function texImg(n,i,rep){const t=tex[n]=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,i);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);const a=gl.getExtension('EXT_texture_filter_anisotropic');if(a)gl.texParameterf(gl.TEXTURE_2D,a.TEXTURE_MAX_ANISOTROPY_EXT,8);if(!rep)for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)}
function rt(w,h,i,f,t){const x=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,x);gl.texImage2D(gl.TEXTURE_2D,0,i,w,h,0,f,t,null);const lin=i===gl.RGBA8?gl.LINEAR:gl.NEAREST;for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,lin],[gl.TEXTURE_MAG_FILTER,lin],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);return x}
function size(w,h,ss){w=Math.max(2,w|0);h=Math.max(2,h|0);const hd=style===1&&!!self.Light&&Light.hdr(gl);/*light patch: half-float colour in modern style*/if(fb.w===w&&fb.h===h&&fb.ss===ss&&fb.hd===hd)return;fb.hd=hd;for(const k of['c','x','d'])if(fb[k])gl.deleteTexture(fb[k]);if(fb.f)gl.deleteFramebuffer(fb.f);fb.w=w;fb.h=h;fb.ss=ss;W=Math.round(w*ss);H=Math.round(h*ss);fb.c=hd?rt(W,H,gl.RGBA16F,gl.RGBA,gl.HALF_FLOAT):rt(W,H,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE);if(hd)for(const k of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);/*light patch*/fb.x=rt(W,H,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);fb.d=rt(W,H,gl.DEPTH_COMPONENT24,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT);
  fb.f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb.f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,fb.c,0);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.TEXTURE_2D,fb.x,0);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,fb.d,0);gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1])}
let grd,tuf,srcM='';
function init(cv){gl=cv.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:false});if(!gl)return false;
  const LD=(k,x)=>self.Land?Land.inj(k,x):x;/*land patch*/const LT=(k,x)=>self.Light?Light.inj(k,x):x;/*light patch: modern lighting and post chunks*/const FMM=FM.replace('/*MAT0*/',()=>(self.Mat?Mat.F0:'')).replace('/*MAT1*/',()=>self.Mat?Mat.F1:'')/*mat patch: modern materials*/;prog.m=pr(VM,srcM=LT('m',LD('m',self.Blood&&Blood.FS?FMM.replace('/*BL0*/',Blood.FS).replace('/*BL1*/','c=Bld(c,M,vO,seed);'):FMM)));/*blood patch: wound texture + blood in the man shader*/prog.ms=pr(VM,FS);prog.g=pr(VG,LT('g',LD('g',self.Marks?FG.replace('/*MK0*/',Marks.GR).replace('/*MK1*/','if(uMkOn>.5)c=Mk(c,vW.xy);'):FG)));prog.t=pr(LD('vt',self.Marks?VT.replace('/*MKV*/',Marks.VTD).replace('/*MKH*/','h*=MkT(iA.xy);'):VT),LT('t',LD('t',FT)));/*marks patch: decal buffer sampled by ground and tufts*/prog.p=pr(VQ,LT('p',FP));if(self.Light)Light.init(gl,{pr});/*light patch*/plainStart();
  if(self.Blood&&Blood.FS){tex.w=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex.w);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,Blood.WW,MAXM,0,gl.RGBA,gl.FLOAT,null);for(const k of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST)}/*blood patch*/
  tex.b=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex.b);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,BW,MAXM,0,gl.RGBA,gl.FLOAT,null);for(const k of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
  ms=2048;tex.s=rt(ms,ms,gl.DEPTH_COMPONENT24,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT);fb.s=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb.s);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,tex.s,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
  grd={a:gl.createVertexArray()};gl.bindVertexArray(grd.a);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-110,-135,110,-135,-110,85,110,85]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  const q=[];for(let b=0;b<3;b++)q.push(b-.499,0,b+.499,0,b-.499,1,b+.499,0,b+.499,1,b-.499,1);tuf={a:gl.createVertexArray(),n:18};gl.bindVertexArray(tuf.a);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(q),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);tuf.i=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,tuf.i);gl.enableVertexAttribArray(6);gl.vertexAttribPointer(6,4,gl.FLOAT,false,0,0);gl.vertexAttribDivisor(6,1);gl.bindVertexArray(null);return true}
/* tufts of grass, sorted into blocks of ground; the blocks in view are packed into the buffer when that set changes, not every frame */
/* land.js marks tufts that follow the camera with a fourth number of 2 or more: they have no fixed block, and only stand up from 48 px a metre */
function tufts(a){const B=new Map(),near={near:1,l:[],on:-1};for(let i=0;i<a.length;i+=4){if(a[i+3]>=2){near.l.push(a[i],a[i+1],a[i+2],a[i+3]);continue}const k=Math.floor(a[i]/8)+','+Math.floor(a[i+1]/8);let q=B.get(k);if(!q)B.set(k,q={x:Math.floor(a[i]/8)*8+4,y:Math.floor(a[i+1]/8)*8+4,l:[],on:-1});q.l.push(a[i],a[i+1],a[i+2],a[i+3])}
  tuf.b=[...B.values()];if(near.l.length)tuf.b.push(near);tuf.d=new Float32Array(a.length);tuf.c=0;gl.bindBuffer(gl.ARRAY_BUFFER,tuf.i);gl.bufferData(gl.ARRAY_BUFFER,a.length*4,gl.DYNAMIC_DRAW)}
function tuftView(V){let ch=false;for(const b of tuf.b){const v=b.near?+(V.ppm/V.dpr>48):seen(b.x,b.y,0,6.2)===2?1:0;if(v!==b.on){b.on=v;ch=true}}if(!ch)return;let o=0;for(const b of tuf.b)if(b.on){tuf.d.set(b.l,o);o+=b.l.length}tuf.c=o/4;if(o){gl.bindBuffer(gl.ARRAY_BUFFER,tuf.i);gl.bufferSubData(gl.ARRAY_BUFFER,0,tuf.d,0,o)}}
/* queue one copy of a mesh; a and b are its two sets of four numbers */
function put(n,a0,a1,a2,a3,b0,b1,b2,b3){const m=mesh[n];if(!m)return;let d=m.data,o=m.c*8;if(o+8>d.length){const e=new Float32Array(d.length*2);e.set(d);d=m.data=e}d[o]=a0;d[o+1]=a1;d[o+2]=a2;d[o+3]=a3;d[o+4]=b0;d[o+5]=b1;d[o+6]=b2;d[o+7]=b3;if(!m.c++)act.push(m)}
const GEAR={w_xbow:14,sh_buck:13,sh_tower:13,sh_heat:13,o_knife:13,o_falch:13,w_mace:14,w_great:14,w_pole:14,w_maul:14,w_knife:14,w_club:14,w_falch:14,sh_plank:13,sh_round:13,sh_kite:13,w_bow:13,w_spear:14,w_sword:14,w_long:14,w_axe:14};
/* ---- what is drawn: every copy is tested against the screen and against the ground its shadow falls on. One buffer holds all copies of
   the frame: those on screen first, then those that only throw a shadow into it; the sun's pass draws both, the main pass the first part. */
const act=[],st={calls:0,tris:0,sTris:0,inst:0,cut:0};let tol=0,ibuf=null,all=new Float32Array(8192),tmp=new Float32Array(2048);
const vw={C:1,S:0,se:0,ce:1,x:0,y:0,z:0,hw:0,hh:0,ax:0,ay:0};
/* 2 on screen, 1 only its shadow, 0 neither. ax, ay: how far a shadow runs across the screen for a metre of height */
function seen(x,y,z,r){const w=vw,dx=x-w.x,dy=y-w.y,sx=dx*w.C-dy*w.S,g=(dx*w.S+dy*w.C)*w.se,sy=g+(z-w.z)*w.ce;
  if(sx<w.hw+r&&sx>-w.hw-r&&sy<w.hh+r&&sy>-w.hh-r)return 2;const h=z+r,ex=sx+w.ax*h,ey=sy+w.ay*h;
  return(sx<ex?sx:ex)<w.hw+r&&(sx>ex?sx:ex)>-w.hw-r&&(sy<ey?sy:ey)<w.hh+r&&(sy>ey?sy:ey)>-w.hh-r?1:0}
function gather(){let o=0;act.sort((a,b)=>a.i-b.i);st.inst=st.cut=0;
  for(const m of act){const d=m.data,c=m.c,need=o+c*8;if(need>all.length){const e=new Float32Array(need*2);e.set(all);all=e}if(c*8>tmp.length)tmp=new Float32Array(c*16);
    m.o=o;m.bite=false;let sN=0;for(let i=0;i<c;i++){const q=i*8;let f=2;if(d[q+7]>=64&&(d[q+7]>>6&7)&&m.mode===0)m.bite=true;
      if(m.live||m.big);else if(m.mode===0){const b=d[q]*RW+m.cb*12,x=m.cx,y=m.cy,z=m.cz;f=seen(bones[b]*x+bones[b+1]*y+bones[b+2]*z+bones[b+3],bones[b+4]*x+bones[b+5]*y+bones[b+6]*z+bones[b+7],bones[b+8]*x+bones[b+9]*y+bones[b+10]*z+bones[b+11],m.r)}
      else if(m.mode===1)f=seen(d[q],d[q+1],m.cz*d[q+3],m.r*d[q+3]);else f=seen(d[q],d[q+1],d[q+2],m.r*Math.max(1,d[q+3]));
      if(f===2)for(let k=0;k<8;k++)all[o++]=d[q+k];else if(f===1){for(let k=0;k<8;k++)tmp[sN+k]=d[q+k];sN+=8}else st.cut++}
    m.cm=(o-m.o)>>3;for(let k=0;k<sN;k++)all[o++]=tmp[k];m.c=(o-m.o)>>3;st.inst+=m.c}
  if(!ibuf)ibuf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,ibuf);gl.bufferData(gl.ARRAY_BUFFER,all.subarray(0,o),gl.DYNAMIC_DRAW)}
/* e: how far (metres) a drawn surface may lie from the true one in this pass */
function drawAll(P,e,sun,bite){const u=P.u;let S=P.S;if(!S)S=P.S={s:-1,m:-1,f:-1,b:-9};let cull=false;
  for(const m of act){const c=sun?m.c:m.cm;if(!c||bite!==undefined&&bite!==m.bite)continue;let l=m.L[0];for(let k=1;k<m.L.length&&m.L[k].e<=e;k++)l=m.L[k];
    if(S.s!==m.s)gl.uniform1f(u.uS,S.s=m.s);if(S.m!==m.mode)gl.uniform1i(u.uMode,S.m=m.mode);if(S.f!==m.flex&&u.uFlex)gl.uniform1i(u.uFlex,S.f=m.flex);if(S.b!==m.bone)gl.uniform1i(u.uBone,S.b=m.bone);
    if(!sun&&cull!==m.cull){cull=m.cull;cull?gl.enable(gl.CULL_FACE):gl.disable(gl.CULL_FACE)}
    gl.bindVertexArray(l.a);if(l.off!==m.o){l.off=m.o;gl.vertexAttribPointer(6,4,gl.FLOAT,false,32,m.o*4);gl.vertexAttribPointer(7,4,gl.FLOAT,false,32,m.o*4+16)}
    if(l.b&&c===1){/* blocks of a big mesh (one copy, unturned): neighbours in the list go out in one call */let a=-1,z=0;for(let k=0;k<=l.b.length;k++){const b=l.b[k],on=b&&seen(b.x,b.y,b.z,b.r)>(sun?0:1);if(on&&a>=0&&b.o===z){z+=b.n;continue}if(a>=0){gl.drawElementsInstanced(gl.TRIANGLES,z-a,l.t,a*l.z,1);st.calls++;st[sun?'sTris':'tris']+=(z-a)/3}if(on){a=b.o;z=a+b.n}else a=-1}continue}
    gl.drawElementsInstanced(gl.TRIANGLES,l.n,l.t,0,c);st.calls++;st[sun?'sTris':'tris']+=l.n/3*c}
  if(cull)gl.disable(gl.CULL_FACE)}
const sun=[-.60,-.60,.74];{const c=Math.cos(Math.PI/4),s=Math.sin(Math.PI/4),x=sun[0],y=sun[1],l=Math.hypot(...sun);sun[0]=(x*c-y*s)/l;sun[1]=(x*s+y*c)/l;sun[2]/=l}
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],nrm=a=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l)};
/* the wound rows change for few men: send only the rows that differ from last time, in runs */
let wPrev=null;function wounds(R,w,n){if(!wPrev)wPrev=new Float32Array(R.length);const P=wPrev,go=(a,b)=>gl.texSubImage2D(gl.TEXTURE_2D,0,0,a,w/4,b-a,gl.RGBA,gl.FLOAT,R,a*w);let a=-1,z=0;
  for(let r=0;r<n;r++){let d=false;for(let i=r*w,e=i+w;i<e;i++)if(P[i]!==R[i]){d=true;P[i]=R[i]}if(!d)continue;if(a>=0&&r-z>12){go(a,z);a=-1}if(a<0)a=r;z=r+1}if(a>=0)go(a,z)}
const SX=nrm(cross([0,0,1],sun)),SY=cross(sun,SX),Lm=new Float32Array(16);
/* view: {yaw,pitch,x,y,z,ppm(device px per metre),w,h,ss,dpr} */
function frame(V,nMen,t){size(V.w,V.h,V.ss);clockOn();const C=Math.cos(V.yaw),S=Math.sin(V.yaw),se=Math.sin(V.pitch),ce=Math.cos(V.pitch),K=V.ppm*V.ss;
  {const w=vw,l=1/sun[2];w.C=C;w.S=S;w.se=se;w.ce=ce;w.x=V.x;w.y=V.y;w.z=V.z;w.hw=W/K/2;w.hh=H/K/2;w.ax=-(sun[0]*C-sun[1]*S)*l;w.ay=-(sun[0]*S+sun[1]*C)*se*l-ce;st.calls=st.tris=st.sTris=0;gather()}
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex.b);if(nMen)gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,BW,nMen,gl.RGBA,gl.FLOAT,bones);
  if(tex.w&&Blood.rows&&nMen){gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,tex.w);wounds(Blood.rows,Blood.WW*4,nMen);gl.activeTexture(gl.TEXTURE0)}/*blood patch*/
  /* sun's view */
  const R=Math.min(62,Math.max(W/K,H/K/se)*.56+2.5),ux=SX,uy=SY;const tx=2*R/ms,c0=[V.x,V.y,0],a=Math.round((c0[0]*ux[0]+c0[1]*ux[1])/tx)*tx,b=Math.round((c0[0]*uy[0]+c0[1]*uy[1]+c0[2]*uy[2])/tx)*tx,dz=70;
  for(let i=0;i<3;i++){Lm[i*4]=ux[i]/R;Lm[i*4+1]=uy[i]/R;Lm[i*4+2]=-sun[i]/dz}Lm[12]=-a/R;Lm[13]=-b/R;Lm[14]=(c0[0]*sun[0]+c0[1]*sun[1])/dz;Lm[15]=1;
  const com=(P,shd)=>{gl.useProgram(P.p);const u=P.u;gl.uniform4f(u.uCam,C,S,V.x*C-V.y*S,(V.x*S+V.y*C)*se+V.z*ce);gl.uniform4f(u.uPit,se,ce,(V.x*S+V.y*C)*ce-V.z*se,130);gl.uniform4f(u.uZ,2*K/W,2*K/H,0,0);gl.uniformMatrix4fv(u.uL,false,Lm);gl.uniform1i(u.uShadow,shd?1:0);if(u.uT)gl.uniform1f(u.uT,t);if(u.uStyle)gl.uniform1i(u.uStyle,style);if(u.uB)gl.uniform1i(u.uB,0);if(u.uSh){gl.uniform1i(u.uSh,1);gl.uniformMatrix4fv(u.uL2,false,Lm);gl.uniform3fv(u.uSun,sun);gl.uniform1f(u.uPx,K)}if(self.Light)Light.com(gl,u,tex.s,R,V)/*light patch*/};
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb.s);gl.viewport(0,0,ms,ms);gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.5,2);com(prog.ms,true);drawAll(prog.ms,.8*tx,true);{const e=.45/V.ppm;if(!(Math.abs(e/tol-1)<.07))tol=e}gl.disable(gl.POLYGON_OFFSET_FILL);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb.f);gl.viewport(0,0,W,H);gl.clearColor(.92,.87,.74,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,tex.s);gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,tex.g);
  pal[189]=S*ce*-1;pal[190]=-C*ce;pal[191]=se;
  const men=(P,bite)=>{com(P,false);gl.uniform3fv(P.u.uPal,pal);if(tex.w&&P.u.uWd)gl.uniform1i(P.u.uWd,4);/*blood patch*/drawAll(P,tol,false,bite)};
  if(plain)plainReady();if(prog.n){men(prog.n,false);let b=false;for(const m of act)b=b||m.bite;if(b)men(prog.m,true)}else men(prog.m);
  com(prog.g,false);gl.uniform1i(prog.g.u.uG,2);if(self.Marks)Marks.bind(gl,prog.g.u,K);/*marks patch*/gl.bindVertexArray(grd.a);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  if(tuf.b&&V.ppm>16)tuftView(V);if(tuf.c&&V.ppm>16){com(prog.t,false);if(prog.t.u.uG)gl.uniform1i(prog.t.u.uG,2);/*land patch*/if(self.Marks)Marks.bind(gl,prog.t.u,K);/*marks patch*/gl.bindVertexArray(tuf.a);gl.drawArraysInstanced(gl.TRIANGLES,0,tuf.n,tuf.c)}
  if(style===1&&self.Light)Light.passes(gl,fb,W,H,K,V);/*light patch: SSAO and bloom*/gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,V.w,V.h);gl.disable(gl.DEPTH_TEST);gl.useProgram(prog.p.p);const u=prog.p.u;[['uC',fb.c],['uX',fb.x],['uD',fb.d],['uPa',tex.p]].forEach(([n,x],i)=>{gl.activeTexture(gl.TEXTURE3+i);gl.bindTexture(gl.TEXTURE_2D,x);gl.uniform1i(u[n],3+i)});gl.uniform2f(u.uR,W,H);gl.uniform1f(u.uPx,K);gl.uniform1f(u.uRange,260);gl.uniform1f(u.uDpr,V.dpr*V.ss);gl.uniform2f(u.uOff,0,0);gl.uniform1f(u.uInk,V.ink||0);if(u.uStyle)gl.uniform1i(u.uStyle,style);gl.uniform1f(u.uFoc,(((V.foc||0)*.731+.13)%1)*.8+.1);if(self.Light)Light.fin(gl,u,V);/*light patch*/gl.bindVertexArray(grd.a);gl.drawArrays(gl.TRIANGLES,0,3);
  clockOff();gl.bindVertexArray(null);for(const m of act)m.c=0;act.length=0}
/* world point to CSS pixels */
let pw=NaN,pt=NaN,pC=1,pS=0,ps=0,pc=1;
function project(V,x,y,z){if(V.yaw!==pw||V.pitch!==pt){pw=V.yaw;pt=V.pitch;pC=Math.cos(pw);pS=Math.sin(pw);ps=Math.sin(pt);pc=Math.cos(pt)}const k=V.ppm/V.dpr,dx=x-V.x,dy=y-V.y;return[V.w/V.dpr/2+(dx*pC-dy*pS)*k,V.h/V.dpr/2-((dx*pS+dy*pC)*ps+(z-V.z)*pc)*k]}
return{stats:st,near,get gpuMs(){return gpuMs},get style(){return style},set style(v){style=v?1:0},has:n=>!!mesh[n],init,addMesh,texImg,tufts,put,frame,project,bones,MAXM,get gl(){return gl}}})();
