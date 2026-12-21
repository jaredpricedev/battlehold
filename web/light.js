/* light.js: the modern look's light and post-processing (Paint.style 1 only; style 0 is untouched).
   - Men, props, arrows (FM: marker LIT0, and the block between LIT1 and LIT2): linear-space shading with a warm sun, soft PCF shadows,
     a cool sky hemisphere with warm ground bounce, GGX specular and sky reflections from rough/metal, vertex AO, skin/cloth wrap (sss), rim.
     Metal mirrors a painted sky (envR). A cool rim parts the shaded side of a man from the ground, and he darkens towards his feet
     (from vW.z, no extra reads); from afar (under 90 px a metre) both grow stronger so a crowd still reads man by man.
   - Ground (FG: LITG0, and the block between LITG1 and LITG2): the same sun, sky and soft shadows. The land lane may set gRough (wet ground) and gN.
   - Post (FP): the painted main is renamed mainP; modern runs mainM: half-res SSAO, bloom, haze, ACES filmic tone map, grade, sharpen, vignette,
     and the gift-wake as a short desaturate-and-focus.
   - Edges in the post pass are blended along their own direction instead of sharpened (2 more reads, on strong edges only).
   - Paint.quality: 1 high, 0 low (no SSAO, eighth-res bloom, 4 shadow taps). Default 0 on coarse pointers and small screens.
   The framebuffer holds sRGB-encoded linear light (1.0 x albedo = flat ground in full sun), half-float when available,
   so unlit things (grass tufts) still match sunlit ground. */
const Light=(()=>{
const SH=`
uniform highp sampler2DShadow uShC;uniform vec4 uShP;uniform int uQ;uniform vec3 uVw,uSunC,uSkyC,uGndC,uFill;uniform float uGA,uGW;
const vec2 PD8[8]=vec2[8](vec2(-.369,.825),vec2(.827,.079),vec2(-.844,-.443),vec2(.475,-.870),vec2(-.216,-.718),vec2(.014,.211),vec2(-.670,.215),vec2(.565,.743));
const vec2 PD4[4]=vec2[4](vec2(.62,.24),vec2(-.24,.62),vec2(-.62,-.24),vec2(.24,-.62));
vec3 lin3(vec3 c){return pow(max(c,0.),vec3(2.2));}
vec3 enc3(vec3 c){return pow(max(c,0.),vec3(1./2.2));}
#define SUNC uSunC
vec3 hemi(vec3 n){return mix(uGndC,uSkyC,smoothstep(-.85,.95,n.z));}
/* soft sun shadow: rad = penumbra radius in metres (held between 1.2 and 3.4 shadow texels), b = normal offset, zb = depth bias in metres */
float lsh(vec3 w,vec3 n,float nl,float rad,float b,float zb){float tx=1./2048.,r=clamp(rad*uShP.x,1.2*tx,3.4*tx);
 vec4 l=uL2*vec4(w+n*(b+(1.-clamp(nl,0.,1.))*r/uShP.x*.8),1);vec3 s=l.xyz*.5+.5;if(s.x<0.||s.y<0.||s.x>1.||s.y>1.||s.z>1.)return 1.;
 float z=s.z-uShP.y*zb,q=0.;if(uQ>0){for(int i=0;i<4;i++)q+=texture(uShC,vec3(s.xy+PD8[i]*r,z));if(q<.001||q>3.999)return q*.25;for(int i=4;i<8;i++)q+=texture(uShC,vec3(s.xy+PD8[i]*r,z));return q*.125;}
 for(int i=0;i<4;i++)q+=texture(uShC,vec3(s.xy+PD4[i]*r,z));return q*.25;}
vec2 envB(float ro,float nv){vec4 r=ro*vec4(-1,-.0275,-.572,.022)+vec4(1,.0425,1.04,-.04);float a=min(r.x*r.x,exp2(-9.28*nv))*r.x+r.y;return vec2(-1.04,1.04)*a+r.zw;}
/* the painted sky that metal and water mirror: dark earth, a hard bright horizon, blue above, a warm glow round the sun */
vec3 envR(vec3 r,float a){float s=max(dot(r,uSun),0.);vec3 sk=mix(vec3(1.10,1.04,.94),vec3(.30,.43,.72),smoothstep(.02,.62,r.z))+vec3(.75,.58,.34)*s*s*s*s;vec3 e=mix(vec3(.10,.080,.055),sk,smoothstep(-.16-a*.3,.08+a*.3,r.z));return mix(e,hemi(r)*1.5,a);}
/* sun specular (GGX, Smith-Schlick), pi folded in because the diffuse term is albedo x irradiance */
vec3 ggx(vec3 n,vec3 v,vec3 L,float a,vec3 F0,float nl,float nv){vec3 h=normalize(L+v);float nh=max(dot(n,h),0.),vh=max(dot(v,h),0.),a2=a*a,d=nh*nh*(a2-1.)+1.,k=a*.5;
 float D=a2/(3.14159*d*d),G=.25/((nl*(1.-k)+k)*(nv*(1.-k)+k));return min(D*G*3.14159,24.)*(F0+(1.-F0)*pow(1.-vh,5.))*nl;}
`;
/* FM: men, props and arrows */
const FM0=SH+`
vec3 litM(vec3 c,vec3 n,vec3 v,vec3 w,float ao,float ro,float me,float ss,float em,float b){vec3 al=lin3(c);

 float far=1.-smoothstep(28.,90.,uPx),nl=dot(n,uSun),nv=max(dot(n,v),.03);vec3 dn=fwidth(n);ro=clamp(sqrt(ro*ro+min(dot(dn,dn)*1.5,.3)),.08,1.);float a=ro*ro;
 float sh=lsh(w,n,nl,.040,b,.05),ao2=mix(.20,1.,ao*ao*(3.-2.*ao)),wr=ss*.5,df=max((nl+wr)/(1.+wr),0.)*sh;vec3 dif=al*mix(1.,.3,me),F0=mix(vec3(.04),al,me);
 /* the ground and the neighbours take the sky from a man's legs: he darkens towards his feet, more so in a crowd seen from afar */
 if(uMode==0){float g=smoothstep(-.05,1.05,w.z);ao2*=mix(.45,1.,g);dif*=mix(1.,mix(.64,1.20,g),far);}
 vec3 col=dif*(SUNC*df*(.8+.2*ao)+hemi(n)*ao2+uFill*max(dot(n,v),0.)*ao2*mix(1.,.4,smoothstep(60.,240.,uPx)));
 col+=dif*ss*vec3(.50,.14,.07)*SUNC*smoothstep(-.4,.15,nl)*(1.-smoothstep(.15,.7,nl))*(.35+.65*sh);
 col+=ggx(n,v,uSun,a,F0,max(nl,0.),nv)*SUNC*sh*(.6+.4*ao);
 vec2 ab=envB(ro,nv);col+=envR(reflect(-v,n),a)*(F0*ab.x+ab.y)*ao2*mix(.55,1.,me);
 /* rim: cool light from the side the sun does not reach, so the shaded edge of a man still parts from the ground behind him */
 float fr=1.-nv;fr*=fr*fr;col+=fr*(vec3(.13,.14,.16)*(.35+.65*smoothstep(-.2,.6,n.z))+vec3(.30,.40,.58)*max(dot(n,vec3(-uSun.xy*1.1,.35)),0.)*(1.+far))*ao2*mix(.35,1.,al.g*.6+.4);
 return col+al*em*3.;}
`;
const FM1=`vec3 Rm;if(uStyle==1){
 if(rough==.8&&metal==0.){if(uMode==0){if(M==7){metal=1.;rough=.46;}else if(M==8){metal=1.;rough=.30;}else if(M==9){metal=1.;rough=.52;}else if(M==13){metal=1.;rough=.34;}else if(M==1||M==30){rough=.6;sss=max(sss,.6);}else if(M==4||M==5){rough=.62;}else if(M==15){rough=.3;}else if(M==2){rough=.55;}}
  else if(uMode==2&&M!=6&&M!=27){metal=1.;rough=.4;}}
 vec3 vv=normalize(uVw);Rm=enc3(litM(c,n,vv,vW,vAO,rough,metal,sss,emis,uMode==1?.05:.014));
 vec3 ex=normalize(vec3(-vv.y,vv.x,0.));n=vec3(dot(n,ex),dot(n,cross(vv,ex)),0.);
}else{
`;
const FM2=`Rm=r;}vec3 r=Rm;
`;
/* FG: the ground */
const FG0=SH+`
GROUGH vec3 gN=vec3(0,0,1);/*light lane: the ground's roughness gRough (land.js declares and sets it) and normal gN*/
vec3 litG(vec3 c,vec3 w){vec3 al=lin3(c)*uGA,n=normalize(gN),v=normalize(uVw);float nl=dot(n,uSun),sh=lsh(w,n,1.,.055,.004,.012);
 vec3 col=al*(SUNC*max(nl,0.)*sh+hemi(n));
 if(gRough<.85){float a=gRough*gRough,nv=max(dot(n,v),.05);vec3 F0=vec3(.03);col+=ggx(n,v,uSun,a,F0,max(nl,0.),nv)*SUNC*sh;vec2 ab=envB(gRough,nv);col+=envR(reflect(-v,n),a)*(F0*ab.x+ab.y)*(.38+uGW*smoothstep(.22,.05,gRough))*vec3(1.04,1.,.84);}
 return col;}
`;
const FG1=`if(uStyle==1){c=enc3(litG(c,vW));}else{
`;
const FG2=`}
`;
/* FT (grass tufts): the same light as flat ground. LightT(albedo, sun shadow 0..1) returns the framebuffer value (land.js calls it in its tuft chunk) */
const FT0=`
#define LIGHT_T 1
uniform vec3 uLgS,uLgK;uniform float uLgA;
vec3 LightT(vec3 c,float sh){return pow(pow(max(c,0.),vec3(2.2))*uLgA*(uLgS*sh+uLgK),vec3(1./2.2));}
`;
/* FP: modern post. uLP: exposure, bloom, haze amount, haze per metre. uLP2: lift, saturation, vignette, sharpen. */
const FP0=`uniform sampler2D uAO,uBl;uniform vec4 uLP,uLP2,uLP3;uniform vec3 uTn0,uTn1;uniform vec2 uOR;uniform int uQ;
vec3 acesT(vec3 v){const mat3 I=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),O=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
 v=I*v;v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081);return clamp(O*v,0.,1.);}
void mainM(){vec2 e=1./uOR;vec3 c=texture(uC,u).rgb;
 vec3 cE=texture(uC,u+vec2(e.x,0)).rgb,cW=texture(uC,u-vec2(e.x,0)).rgb,cN=texture(uC,u+vec2(0,e.y)).rgb,cS=texture(uC,u-vec2(0,e.y)).rgb,nb=cE+cW+cN+cS;
 /* edges: where the four neighbours differ strongly, blend along the edge instead of sharpening across it (two reads, on edges only) */
 {const vec3 Y=vec3(.3,.59,.11);float lE=dot(cE,Y),lW=dot(cW,Y),lN=dot(cN,Y),lS=dot(cS,Y),lC=dot(c,Y),mx=max(max(max(lE,lW),max(lN,lS)),lC),mn=min(min(min(lE,lW),min(lN,lS)),lC),ed=smoothstep(.10,.26,(mx-mn)/(mx+.12));
  c=max(c+(c-nb*.25)*uLP2.w*(1.-ed),0.);
  if(ed>0.){vec2 t=vec2(lS-lN,lE-lW);float tl=length(t);if(tl>1e-3){t*=e*.85/tl;c=mix(c,(texture(uC,u+t).rgb+texture(uC,u-t).rgb+c)*.3333,ed*.85);}}}vec3 L=pow(c,vec3(2.2));
 if(uQ>0){vec2 h=2./uR;float ao=(texture(uAO,u+h*vec2(-.9,-.9)).r+texture(uAO,u+h*vec2(.9,-.9)).r+texture(uAO,u+h*vec2(-.9,.9)).r+texture(uAO,u+h*vec2(.9,.9)).r)*.25;L*=ao;}
 L+=texture(uBl,u).rgb*uLP.y;
 float d=texture(uD,u).r*uRange,hz=uLP.z*(1.-exp(-max(d-130.+4.,0.)*uLP.w));L=mix(L,vec3(.50,.61,.76),hz);/* the near ground keeps its warmth and weight */L*=1.-.16*smoothstep(0.,-26.,d-130.);
 vec3 g=pow(acesT(L*uLP.x),vec3(1./2.2));g=g*(1.-uLP2.x)+uLP2.x;
 float l=dot(g,vec3(.2126,.7152,.0722));g=max(mix(vec3(l),g,uLP2.y),0.);g*=mix(uTn0,uTn1,smoothstep(.12,.85,l));
 vec4 x=texture(uX,u);if(uLP3.x>0.&&x.a>.05&&x.a<.98){float sl=0.;for(int i=0;i<4;i++){vec2 k=i==0?vec2(e.x,0):i==1?vec2(-e.x,0):i==2?vec2(0,e.y):vec2(0,-e.y);sl=max(sl,smoothstep(.12,.5,texture(uD,u+k*uLP3.y).r*uRange-d));}g*=1.-uLP3.x*sl*(1.-smoothstep(70.,190.,uPx/uDpr));}
 if(uInk>.001){float fo=step(abs(x.a-uFoc),.0032),fr=smoothstep(.06,.42,length((u-uLP3.zw)*vec2(uOR.x/uOR.y,1.)));vec3 gr=vec3(l)*vec3(1.03,1.,.94)*.62+.29;g=mix(g,gr,uInk*(1.-fo)*(.55+.40*fr));g=mix(g,g*1.08+.02,uInk*fo);}
 vec2 q=u-.5;g*=1.-uLP2.z*dot(q,q)*(1.+uInk*1.6);o=vec4(g,1);}
`;
const FPM=`
void main(){if(uStyle==1)mainM();else mainP();}`;
/* extra passes */
const VQ=`#version 300 es
precision highp float;out vec2 u;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);u=p*.5+.5;gl_Position=vec4(p,0,1);}`;
const AOS=`#version 300 es
precision highp float;in vec2 u;uniform highp sampler2D uD;uniform sampler2D uX;uniform vec2 uR;uniform float uK;uniform vec4 uP;out vec4 o;
const vec3 KS[8]=vec3[8](vec3(-.232,.039,-.115),vec3(.066,.080,-.278),vec3(.328,-.023,.135),vec3(.034,.356,.253),vec3(-.034,.271,.469),vec3(.297,.585,-.146),vec3(.442,-.695,.025),vec3(-.554,-.723,.413));
void main(){float d=texture(uD,u).r*260.;if(d>259.5){o=vec4(1);return;}vec4 x=texture(uX,u);vec3 n;
 if(x.a<.005)n=vec3(0.,uP.y,-uP.x);else{n.xy=x.rg*2.-1.;n.z=-sqrt(max(0.,1.-dot(n.xy,n.xy)));}
 vec3 P=vec3((u-.5)*uR/uK,d);float r=uP.z;ivec2 ip=ivec2(gl_FragCoord.xy)&3;float an=float(ip.x*4+ip.y)*2.3998+float(ip.y)*.31,ca=cos(an),sa=sin(an),oc=0.;
 for(int i=0;i<8;i++){vec3 k=KS[i];k.xy=vec2(ca*k.x-sa*k.y,sa*k.x+ca*k.y);if(dot(k,n)<0.)k=-k;vec3 S=P+(k+n*.06)*r;
  float sd=texture(uD,S.xy*uK/uR+.5).r*260.,dz=S.z-sd;oc+=step(.02*r,dz)*smoothstep(0.,1.,r*1.2/max(abs(P.z-sd),1e-3));}
 o=vec4(vec3(clamp(1.-oc*.125*uP.w,0.,1.)),1);}`;
const BRS=`#version 300 es
precision highp float;in vec2 u;uniform sampler2D uC;uniform vec2 uT;uniform float uTh;out vec4 o;
vec3 tap(vec2 p){vec3 c=pow(max(texture(uC,p).rgb,0.),vec3(2.2));float l=max(c.r,max(c.g,c.b));return c*(max(l-uTh,0.)/max(l,1e-4))/(1.+l*.5);}
void main(){vec3 c=tap(u+uT*vec2(-1,-1))+tap(u+uT*vec2(1,-1))+tap(u+uT*vec2(-1,1))+tap(u+uT*vec2(1,1));o=vec4(c*.25,1);}`;
const BLS=`#version 300 es
precision highp float;in vec2 u;uniform sampler2D uS;uniform vec2 uDir;out vec4 o;
void main(){vec3 c=texture(uS,u).rgb*.2270+(texture(uS,u+uDir*1.3846).rgb+texture(uS,u-uDir*1.3846).rgb)*.3162+(texture(uS,u+uDir*3.2308).rgb+texture(uS,u-uDir*3.2308).rgb)*.0703;o=vec4(c,1);}`;
/* tuning, all in one place */
const K={sun:[1.10,.95,.76],sunI:1.62,sky:[.25,.33,.48],skyI:.60,gnd:[.19,.14,.085],exp:1.0,bloom:.22,th:1.15,haze:.62,hazeK:.0085,lift:.018,sat:1.06,vig:.30,sharp:.30,aoR:.42,aoS:.9,aoPx:44,sil:.3,silW:1,fill:.34,gAlb:.80,wet:.7,tn0:[.98,1,1.03],tn1:[1.02,1,.97]};
let fc=null,gl=null,P=null,samp=null,vao=null,hd=null,Q=1,on=true;const T={w:0,h:0,q:-1};
try{Q=(matchMedia('(pointer:coarse)').matches||Math.min(screen.width,screen.height)<600)?0:1}catch(e){Q=1}
function inj(k,s){if(!on)return s;
  if(k==='m')return s.replace('/*LIT0*/',FM0).replace('/*LIT1*/',FM1).replace('/*LIT2*/',FM2);
  if(k==='g'){const own=!/float\s+gRough\b/.test(s)&&!(self.Land&&s.includes('/*LNDG0*/'));return s.replace('/*LITG0*/',FG0.replace('GROUGH',own?'float gRough=.92;':'')).replace('/*LITG1*/',FG1).replace('/*LITG2*/',FG2)}
  if(k==='t')return s.replace('uniform int uStyle;','uniform int uStyle;'+FT0).replace('tc*=mix(.62,1.,sh);','tc=LightT(tc,sh);');
  if(k==='p')return s.replace('/*POST0*/',FP0).replace(/void main\(\)\s*\{/,'void mainP(){')+FPM;
  return s}
function hdr(g){if(hd===null)hd=!!(g&&g.getExtension('EXT_color_buffer_float'));return hd}
function init(g,h){gl=g;hdr(g);samp=g.createSampler();for(const[k,v]of[[g.TEXTURE_COMPARE_MODE,g.COMPARE_REF_TO_TEXTURE],[g.TEXTURE_COMPARE_FUNC,g.LEQUAL],[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_MAG_FILTER,g.LINEAR],[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE]])g.samplerParameteri(samp,k,v);
  vao=g.createVertexArray();try{P={ao:h.pr(VQ,AOS),br:h.pr(VQ,BRS),bl:h.pr(VQ,BLS)}}catch(e){console.error('light: '+e.message);P=null}}
/* every scene program: the shadow sampler (unit 8, compare mode), quality, view direction */
const SUNZ=.6573;/*paint.js sun height (z of its normalised sun vector)*/
function com(g,u,ts,R,V){if(u.uLgS){g.uniform3fv(u.uLgS,K.sun.map(x=>x*K.sunI*SUNZ));g.uniform3fv(u.uLgK,K.sky.map(x=>x*K.skyI));g.uniform1f(u.uLgA,K.gAlb)}if(!u.uShC)return;g.activeTexture(g.TEXTURE8);g.bindTexture(g.TEXTURE_2D,ts);g.bindSampler(8,samp);g.uniform1i(u.uShC,8);g.activeTexture(g.TEXTURE0);
  g.uniform4f(u.uShP,.5/R,.5/70,0,0);g.uniform1i(u.uQ,Q);const se=Math.sin(V.pitch),ce=Math.cos(V.pitch);g.uniform3f(u.uVw,-Math.sin(V.yaw)*ce,-Math.cos(V.yaw)*ce,se);g.uniform3fv(u.uSunC,K.sun.map(x=>x*K.sunI));g.uniform3fv(u.uSkyC,K.sky.map(x=>x*K.skyI));g.uniform3fv(u.uGndC,K.gnd.map(x=>x*K.skyI));g.uniform3fv(u.uFill,K.sky.map(x=>x*K.fill));if(u.uGA)g.uniform1f(u.uGA,K.gAlb);if(u.uGW)g.uniform1f(u.uGW,K.wet)}
function tgt(g,w,h,f){const t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);const hf=f&&hd;g.texImage2D(g.TEXTURE_2D,0,hf?g.RGBA16F:g.RGBA8,w,h,0,g.RGBA,hf?g.HALF_FLOAT:g.UNSIGNED_BYTE,null);
  for(const[k,v]of[[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_MAG_FILTER,g.LINEAR],[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE]])g.texParameteri(g.TEXTURE_2D,k,v);
  const f2=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,f2);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,t,0);g.drawBuffers([g.COLOR_ATTACHMENT0]);return{t,f:f2,w,h}}
function room(g,W,H){if(T.w===W&&T.h===H&&T.q===Q)return;for(const k of['ao','b1','b2'])if(T[k]){g.deleteTexture(T[k].t);g.deleteFramebuffer(T[k].f);T[k]=null}
  T.w=W;T.h=H;T.q=Q;const d=Q?4:8;if(Q)T.ao=tgt(g,Math.max(1,W>>1),Math.max(1,H>>1),false);T.b1=tgt(g,Math.max(1,Math.round(W/d)),Math.max(1,Math.round(H/d)),true);T.b2=tgt(g,T.b1.w,T.b1.h,true)}
function quad(g,p,o){g.bindFramebuffer(g.FRAMEBUFFER,o.f);g.viewport(0,0,o.w,o.h);g.useProgram(p.p);g.drawArrays(g.TRIANGLES,0,3)}
/* after the scene, before the final post: SSAO (half res) and bloom (quarter res, or eighth on low) */
function passes(g,fb,W,H,Kp,V){if(!P||!on)return;room(g,W,H);g.disable(g.DEPTH_TEST);g.disable(g.BLEND);g.bindVertexArray(vao);
  const bt=(n,x,un,p)=>{g.activeTexture(g.TEXTURE0+n);g.bindTexture(g.TEXTURE_2D,x);g.uniform1i(p.u[un],n)};
  if(Q&&T.ao){const p=P.ao;g.useProgram(p.p);bt(11,fb.d,'uD',p);bt(12,fb.x,'uX',p);g.uniform2f(p.u.uR,W,H);g.uniform1f(p.u.uK,Kp);g.uniform4f(p.u.uP,Math.sin(V.pitch),Math.cos(V.pitch),Math.min(K.aoR,K.aoPx/Kp),K.aoS);quad(g,p,T.ao)}
  {const p=P.br;g.useProgram(p.p);bt(13,fb.c,'uC',p);g.uniform2f(p.u.uT,1/W,1/H);g.uniform1f(p.u.uTh,K.th);quad(g,p,T.b1)}
  {const p=P.bl;g.useProgram(p.p);bt(14,T.b1.t,'uS',p);g.uniform2f(p.u.uDir,1/T.b1.w,0);quad(g,p,T.b2);bt(14,T.b2.t,'uS',p);g.uniform2f(p.u.uDir,0,1/T.b1.h);quad(g,p,T.b1)}
  g.activeTexture(g.TEXTURE14);g.bindTexture(g.TEXTURE_2D,null);g.activeTexture(g.TEXTURE13);g.bindTexture(g.TEXTURE_2D,null);g.activeTexture(g.TEXTURE0);g.bindVertexArray(null)}
/* the final post's own uniforms (both styles, so the sampler units are always valid) */
function fin(g,u,V){if(!u.uAO)return;g.activeTexture(g.TEXTURE9);g.bindTexture(g.TEXTURE_2D,T.ao?T.ao.t:null);g.uniform1i(u.uAO,9);g.activeTexture(g.TEXTURE10);g.bindTexture(g.TEXTURE_2D,T.b1?T.b1.t:null);g.uniform1i(u.uBl,10);g.activeTexture(g.TEXTURE0);
  g.uniform1i(u.uQ,Q&&T.ao?1:0);g.uniform4f(u.uLP,K.exp/.6,P&&T.b1?K.bloom:0,K.haze,K.hazeK);g.uniform4f(u.uLP2,K.lift,K.sat,K.vig,K.sharp);let fx=.5,fy=.5;if(V.ink>.001&&typeof Fight!=='undefined'){if(!fc||fc.seed!==V.foc)fc=Fight.men.find(m=>m.seed===V.foc)||null;if(fc){const p=Paint.project(V,fc.x,fc.y,1.1);fx=p[0]*V.dpr/V.w;fy=1-p[1]*V.dpr/V.h}}g.uniform4f(u.uLP3,K.sil,K.silW,fx,fy);g.uniform3fv(u.uTn0,K.tn0);g.uniform3fv(u.uTn1,K.tn1);g.uniform2f(u.uOR,V.w,V.h)}
const L={inj,init,hdr,com,passes,fin,K,get on(){return on},set on(v){on=!!v}};
if(typeof Paint!=='undefined')Object.defineProperty(Paint,'quality',{get(){return Q},set(v){Q=v?1:0},enumerable:true});
return L})();
self.Light=Light;
