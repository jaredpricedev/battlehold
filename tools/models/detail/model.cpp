// One solid model, three styles. Signed-distance model of a soldier (3 career stages),
// a castle and field props. render() gives shading buffers, slices() gives voxel layers.
// g++ -O3 -march=native -ffast-math -shared -fPIC model.cpp -o model.so
#include <cmath>
#include <cstdint>
#include <cstring>
#include <algorithm>
using std::min; using std::max;
struct V{float x,y,z; V(float a=0,float b=0,float c=0):x(a),y(b),z(c){} };
static inline V operator+(V a,V b){return V(a.x+b.x,a.y+b.y,a.z+b.z);}
static inline V operator-(V a,V b){return V(a.x-b.x,a.y-b.y,a.z-b.z);}
static inline V operator*(V a,float s){return V(a.x*s,a.y*s,a.z*s);}
static inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
static inline V cross(V a,V b){return V(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);}
static inline float len(V a){return sqrtf(dot(a,a));}
static inline V norm(V a){float l=len(a);return l>1e-9f?a*(1/l):V(0,0,1);}
static inline float clampf(float x,float a,float b){return x<a?a:x>b?b:x;}
static inline float mix(float a,float b,float t){return a+(b-a)*t;}
static inline V mix(V a,V b,float t){return a+(b-a)*t;}
static inline float sstep(float a,float b,float x){float t=clampf((x-a)/(b-a),0,1);return t*t*(3-2*t);}
static inline V rotx(V p,float a){float c=cosf(a),s=sinf(a);return V(p.x,c*p.y-s*p.z,s*p.y+c*p.z);}
static inline V roty(V p,float a){float c=cosf(a),s=sinf(a);return V(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);}
static inline V rotz(V p,float a){float c=cosf(a),s=sinf(a);return V(c*p.x-s*p.y,s*p.x+c*p.y,p.z);}
static inline float hash(int x,int y,int z){uint32_t h=x*374761393u+y*668265263u+z*2147483647u*3u+z*1274126177u;h=(h^(h>>13))*1274126177u;h^=h>>16;return (h&0xffff)/65535.f;}
static float noise(V p){int x=floorf(p.x),y=floorf(p.y),z=floorf(p.z);float u=p.x-x,v=p.y-y,w=p.z-z;u=u*u*(3-2*u);v=v*v*(3-2*v);w=w*w*(3-2*w);
  auto h=[&](int a,int b,int c){return hash(x+a,y+b,z+c);};
  return mix(mix(mix(h(0,0,0),h(1,0,0),u),mix(h(0,1,0),h(1,1,0),u),v),mix(mix(h(0,0,1),h(1,0,1),u),mix(h(0,1,1),h(1,1,1),u),v),w);}
static float fbm(V p){return .55f*noise(p)+.28f*noise(p*2.03f+V(7,3,1))+.17f*noise(p*4.1f+V(1,9,4));}
static inline float rp(float v,float s){return v-s*floorf(v/s+.5f);}
static inline float smin(float a,float b,float k){float h=max(k-fabsf(a-b),0.f)/k;return min(a,b)-h*h*k*.25f;}
static inline float smax(float a,float b,float k){return -smin(-a,-b,k);}
static inline float sph(V p,float r){return len(p)-r;}
static inline float ell(V p,V r){V q(p.x/r.x,p.y/r.y,p.z/r.z);float k0=len(q);V q2(p.x/(r.x*r.x),p.y/(r.y*r.y),p.z/(r.z*r.z));float k1=len(q2);return k1<1e-6f?-min(r.x,min(r.y,r.z)):k0*(k0-1)/k1;}
static inline float box(V p,V b,float r=0){V q(fabsf(p.x)-b.x+r,fabsf(p.y)-b.y+r,fabsf(p.z)-b.z+r);return len(V(max(q.x,0.f),max(q.y,0.f),max(q.z,0.f)))+min(max(q.x,max(q.y,q.z)),0.f)-r;}
static inline float cyl(V p,float r,float h){float a=sqrtf(p.x*p.x+p.y*p.y)-r,b=fabsf(p.z)-h;return min(max(a,b),0.f)+sqrtf(max(a,0.f)*max(a,0.f)+max(b,0.f)*max(b,0.f));}
static inline float tor(V p,float R,float r){float a=sqrtf(p.x*p.x+p.y*p.y)-R;return sqrtf(a*a+p.z*p.z)-r;}
// tapered capsule; t returned for local coords
static inline float cone(V p,V a,V b,float ra,float rb,float*tt=0){V pa=p-a,ba=b-a;float t=clampf(dot(pa,ba)/dot(ba,ba),0,1);if(tt)*tt=t;return len(pa-ba*t)-mix(ra,rb,t);}

enum{M_NONE,SKIN,HAIR,CLOTH,TROUS,LEATH,WOOD,IRON,STEEL,MAIL,SHIELD,CLOAK,FUR,BRASS,SCAR,EYE,WRAP,STONE,SLATE,PLANK,DARK,THATCH,LEAF,BARK,BANNER,LINEN,ROCK,PLUME,SNOW};

struct Ctx{float d;int m;V q;};
static thread_local int gP=-1,sP=-1,sM=-1,xM=-1; static int gBind=0,gNoScar=0,gBare=0;
#define OK_(M) ((sP<0||(sP<100?gP==sP:(gP!=13&&gP!=14)))&&(sM<0||(M)==sM)&&(xM<0||(M)!=xM))
#define ADD(D,M,Q) {float _d=(D);if(_d<c.d&&OK_(M)){c.d=_d;c.m=(M);c.q=(Q);}}
#define GP(x) gP=(x);

struct Pose{V hip;float lean,roll,twist,hyaw,hpit;V fl,fr;float pl,pr;V hl,hr;V wd;V sn;float fall;float sway;};
struct Man{int st;Pose P;V hL,hR,kL,kR,aL,aR,sL,sR,eL,eR,wL,wR;V su,sv,sn,sc;V wx,wy,wz;float cl,sl,ct,st_,cr,sr;float bulk;V hg[2],hk[2],hn[2],hz[2],hx[2];};

static V ik(V a,V b,float l1,float l2,V pole,V&end){V d=b-a;float L=len(d);float mx=(l1+l2)*.995f;if(L>mx){d=d*(mx/L);L=mx;}end=a+d;V u=norm(d);float x=(l1*l1-l2*l2+L*L)/(2*L);float h=sqrtf(max(0.f,l1*l1-x*x));V pr=norm(pole-u*dot(pole,u));return a+u*x+pr*h;}
static V torsoToRoot(const Man&m,V p){ // p relative to hip
  p=roty(p,m.P.roll);p=rotx(p,-m.P.lean);p=rotz(p,m.P.twist);return p+m.P.hip;}
static V rootToTorso(const Man&m,V p){p=p-m.P.hip;p=rotz(p,-m.P.twist);p=rotx(p,m.P.lean);p=roty(p,-m.P.roll);return p;}

static Pose lerpP(const Pose&a,const Pose&b,float t){Pose r;
  r.hip=mix(a.hip,b.hip,t);r.lean=mix(a.lean,b.lean,t);r.roll=mix(a.roll,b.roll,t);r.twist=mix(a.twist,b.twist,t);r.hyaw=mix(a.hyaw,b.hyaw,t);r.hpit=mix(a.hpit,b.hpit,t);
  r.fl=mix(a.fl,b.fl,t);r.fr=mix(a.fr,b.fr,t);r.pl=mix(a.pl,b.pl,t);r.pr=mix(a.pr,b.pr,t);r.hl=mix(a.hl,b.hl,t);r.hr=mix(a.hr,b.hr,t);r.wd=norm(mix(a.wd,b.wd,t));r.sn=norm(mix(a.sn,b.sn,t));r.fall=mix(a.fall,b.fall,t);r.sway=mix(a.sway,b.sway,t);return r;}

static Pose base(int st){Pose p;p.hip=V(0,0,.95f);p.lean=.03f;p.roll=0;p.twist=.12f;p.hyaw=0;p.hpit=0;
  p.fl=V(-.15f,.12f,.07f);p.fr=V(.16f,-.10f,.07f);p.pl=p.pr=0;p.fall=0;p.sway=0;
  p.hpit=-.10f;if(st==0){p.lean=.10f;p.hpit=-.02f;p.hip.z=.935f;p.hl=V(-.34f,.14f,1.00f);p.sn=V(-.80f,.58f,.05f);p.hr=V(.34f,.20f,1.20f);p.wd=V(.02f,.06f,1);}
  if(st==1){p.hl=V(-.30f,.30f,1.12f);p.sn=V(-.45f,.88f,.10f);p.hr=V(.38f,.22f,1.06f);p.wd=V(.30f,.26f,.92f);}
  if(st==2){p.fl=V(-.19f,.14f,.07f);p.fr=V(.20f,-.10f,.07f);p.lean=0;p.hl=V(-.36f,.24f,1.04f);p.sn=V(-.42f,.90f,.08f);p.hr=V(.43f,.20f,1.08f);p.wd=V(.34f,.16f,.93f);p.twist=.16f;}
  return p;}

static Pose pose(int st,int an,float t){ // an 0 idle 1 walk 2 strike 3 fall ; t in 0..1
  Pose p=base(st);
  if(an==0)return p;
  if(an==1){float s=st==0?.27f:.30f;auto leg=[&](float ph,float x,V&f,float&pt){ph-=floorf(ph);if(ph<.5f){f=V(x,mix(s,-s,ph*2),.07f);pt=ph>.38f?-(ph-.38f)*4:0;}else{float u=(ph-.5f)*2;float e=u*u*(3-2*u);f=V(x,mix(-s,s,e),.07f+.15f*sinf(3.14159f*u));pt=mix(-.5f,.3f,u);}};
    leg(t,-.11f,p.fl,p.pl);leg(t+.5f,.11f,p.fr,p.pr);
    p.hip.z=.925f+.022f*cosf(4*3.14159f*t+3.14159f);p.lean+=.07f;p.twist=.10f*cosf(2*3.14159f*t);p.sway=sinf(2*3.14159f*t);
    float sw=.05f*cosf(2*3.14159f*t);p.hr.y+=sw;p.hl.y-=sw;p.hr.z+=.012f*cosf(4*3.14159f*t);return p;}
  if(an==2){Pose k[7];for(auto&x:k){x=p;x.fl=V(-.16f,.24f,.07f);x.fr=V(.17f,-.20f,.07f);x.hip=V(0,0,.90f);x.hl=V(-.26f,.34f,1.14f);x.sn=V(-.30f,.94f,.08f);}
    if(st==0){auto S=[&](int i,V h,V d,float ln,float tw,float hy){k[i].hr=h;k[i].wd=norm(d);k[i].lean=ln;k[i].twist=tw;k[i].hip.y=hy;};
      S(0,V(.30f,.02f,1.10f),V(-.06f,1,.16f),.10f,-.10f,0);S(1,V(.34f,-.20f,1.18f),V(-.08f,1,.10f),.02f,-.45f,-.05f);S(2,V(.34f,-.27f,1.21f),V(-.08f,1,.06f),-.02f,-.55f,-.07f);
      S(3,V(.14f,.52f,1.25f),V(0,1,-.02f),.28f,.35f,.12f);S(4,V(.14f,.50f,1.22f),V(0,1,-.04f),.28f,.32f,.12f);S(5,V(.24f,.20f,1.14f),V(-.04f,1,.08f),.16f,.05f,.05f);k[6]=k[0];}
    else{auto S=[&](int i,V h,V d,float ln,float tw,float hy){k[i].hr=h;k[i].wd=norm(d);k[i].lean=ln;k[i].twist=tw;k[i].hip.y=hy;};
      S(0,V(.33f,.22f,1.14f),V(.12f,.55f,.83f),.08f,-.05f,0);S(1,V(.42f,-.02f,1.60f),V(.22f,-.30f,.92f),-.05f,-.35f,-.04f);S(2,V(.40f,-.10f,1.74f),V(.16f,-.86f,.48f),-.12f,-.48f,-.06f);
      S(3,V(.16f,.50f,1.38f),V(-.12f,.97f,.18f),.22f,.25f,.10f);S(4,V(-.06f,.44f,.96f),V(-.52f,.68f,-.50f),.34f,.50f,.12f);S(5,V(.16f,.34f,1.02f),V(-.10f,.84f,.40f),.20f,.15f,.05f);k[6]=k[0];}
    float f=t*6;int i=min((int)f,5);return lerpP(k[i],k[i+1],f-i);}
  // fall
  Pose a=p,b=p,d=p;a.lean=-.25f;a.hpit=-.3f;a.hl=V(-.55f,.10f,1.25f);a.hr=V(.60f,.02f,1.30f);a.wd=norm(V(.5f,-.2f,.8f));a.sn=norm(V(-.8f,.3f,.4f));a.fl=V(-.16f,.20f,.07f);a.fr=V(.18f,-.22f,.07f);a.hip=V(0,-.05f,.90f);
  b=a;b.fall=.75f;b.lean=-.15f;b.hl=V(-.62f,.15f,1.35f);b.hr=V(.66f,.10f,1.40f);b.hip.z=.86f;b.fl=V(-.18f,.16f,.10f);b.fr=V(.20f,.02f,.06f);b.sn=norm(V(-.5f,.85f,.1f));
  d=b;d.fall=1.50f;d.lean=-.02f;d.hl=V(-.58f,.02f,1.30f);d.hr=V(.64f,-.04f,1.55f);d.wd=norm(V(.75f,.02f,.6f));d.sn=norm(V(-.25f,.96f,.05f));d.hip=V(0,0,.90f);d.fl=V(-.20f,.03f,.06f);d.fr=V(.24f,.10f,.14f);d.hyaw=.6f;
  if(t<.25f)return lerpP(p,a,t*4);if(t<.6f)return lerpP(a,b,(t-.25f)/.35f);return lerpP(b,d,sqrtf(clampf((t-.6f)/.4f,0,1)));}

static Pose bindPose(){Pose p;p.hip=V(0,0,1.0f);p.lean=p.roll=p.twist=p.hyaw=p.hpit=0;p.fl=V(-.13f,0,.07f);p.fr=V(.13f,0,.07f);p.pl=p.pr=0;p.fall=0;p.sway=0;p.hl=V(-.64f,0,1.09f);p.hr=V(.64f,0,1.09f);p.wd=V(0,1,0);p.sn=V(0,1,0);return p;}
static Man build(int st,int an,float t){Man m;m.st=st;m.P=an==9?bindPose():pose(st,an,t);const Pose&P=m.P;m.bulk=st==0?.90f:st==1?1.04f:1.16f;
  m.hL=torsoToRoot(m,V(-.10f,0,-.02f));m.hR=torsoToRoot(m,V(.10f,0,-.02f));
  m.kL=ik(m.hL,P.fl+V(0,-.01f,.05f),.44f,.43f,V(-.12f,1,0),m.aL);m.kR=ik(m.hR,P.fr+V(0,-.01f,.05f),.44f,.43f,V(.12f,1,0),m.aR);
  float sw=.205f*(st==0?.94f:st==1?1.03f:1.12f);
  m.sL=torsoToRoot(m,V(-sw,0,.47f));m.sR=torsoToRoot(m,V(sw,0,.47f));
  m.eL=ik(m.sL,P.hl,.30f,.28f,V(-.7f,-.5f,-.6f),m.wL);m.eR=ik(m.sR,P.hr,.30f,.28f,V(.7f,-.6f,-.5f),m.wR);
  {const V po[2]={V(-.7f,-.5f,-.6f),V(.7f,-.6f,-.5f)};for(int s=0;s<2;s++){V S=s?m.sR:m.sL,E=s?m.eR:m.eL,W=s?m.wR:m.wL;V u=norm(W-S);V pp=norm(po[s]-u*dot(po[s],u));V X=norm(cross(u,pp)),Z=norm(W-E),Y=cross(Z,X);
    // grip axis in the forearm frame: thumb toward the upper arm side, 25 deg toward the forearm (natural hammer grip)
    V g=norm(Y*.906f+Z*.423f);V k=norm(Z-g*dot(Z,g));V n=norm(cross(k,g));if(!s)n=n*-1;m.hx[s]=X;m.hg[s]=g;m.hk[s]=k;m.hn[s]=n;m.hz[s]=Z;}}
  m.sn=norm(P.sn);m.su=norm(cross(V(0,0,1),m.sn))*-1;m.sv=cross(m.sn,m.su);if(m.sv.z<0){m.sv=m.sv*-1;m.su=m.su*-1;} m.sc=m.wL+m.sn*.07f;
  m.wy=norm(P.wd);V h=fabsf(m.wy.z)>.95f?V(0,1,0):V(0,0,1);m.wx=norm(cross(m.wy,V(1,0,.0f)));if(len(cross(m.wy,V(1,0,0)))<.2f)m.wx=norm(cross(m.wy,h));m.wz=cross(m.wx,m.wy);
  return m;}

static inline float tri(float x){return fabsf(rp(x,1.f))*2;} // 0..1 zigzag
// a belt buckle on the front of a belt: q relative to its centre (x along the belt, y out, z up); the strap end hangs through it
static void buckle(V q,float s,int frame,int strap,float hang,Ctx&c){
  float fr=box(q,V(.022f*s,.0042f,.027f*s),.0028f);fr=smax(fr,-box(q,V(.0125f*s,.02f,.0165f*s),.002f),.002f);ADD(fr,frame,q);
  ADD(cone(q,V(-.0115f*s,.004f,0),V(.017f*s,.0075f,0),.0034f,.0028f),frame,q);
  if(hang>0){float tg=box(q-V(.004f*s,-.0005f,-hang*.5f+.006f),V(.0122f*s,.0034f,hang*.5f),.002f);ADD(tg,strap,q);ADD(box(q-V(.004f*s,.0005f,-hang+.008f),V(.0136f*s,.0046f,.011f),.002f),frame,q);}}
// a pouch hanging from a belt: q local (x across, y out, z up), top at z=0; a flap over the front with a stud
static void pouch(V q,float w,float h,float d,int m,int stud,Ctx&c){
  float bg=box(q-V(0,0,-h),V(w,d,h),.012f);float fl=box(q-V(0,d+.001f,-h*.62f),V(w+.002f,.0045f,h*.62f),.004f);fl=smin(fl,box(q-V(0,d*.3f,-.004f),V(w+.002f,d*.75f+.003f,.006f),.004f),.004f);
  ADD(min(bg,fl),m,q);ADD(sph(q-V(0,d+.007f,-h*1.12f),.0072f),stud,q);}
// a gripping hand: grip axis g through W (thumb and blade side +g), knuckles toward k, back of the hand toward n
static void handSD(V p,V W,V g,V k,V n,V Z,int st,float B,bool fine,Ctx&c){V d=p-W;if(len(d)>.16f)return;float a=dot(d,g),b=dot(d,k),cc=dot(d,n);
  int sk=st==0?SKIN:LEATH;
  // four curled fingers around the grip, squared a little at the knuckles
  static const float fa[4]={.0270f,.0085f,-.0095f,-.0262f},fr[4]={.0108f,.0113f,.0105f,.0093f},ft[4]={-2.75f,-2.72f,-2.62f,-2.45f};
  float rho=sqrtf(b*b+cc*cc),ph=atan2f(cc,b);float fing=1e9f;
  for(int i=0;i<4;i++){float da=a-fa[i];if(fabsf(da)>.03f)continue;float R=.0262f*(1+.085f*(.5f+.5f*cosf(4*(ph-.785f))));float r=fr[i]*(1+.10f*sstep(.5f,1.05f,ph));float pk=1.05f;
    float dd;if(ph<=pk&&ph>=ft[i])dd=sqrtf((rho-R)*(rho-R)+da*da)-r;else{float e=ph>pk?pk:ft[i];float Re=.0262f*(1+.085f*(.5f+.5f*cosf(4*(e-.785f))));V q(da,b-cosf(e)*Re,cc-sinf(e)*Re);dd=len(q)-r*(e==pk?1.08f:.92f);}
    fing=smin(fing,dd*.92f,.0035f);}
  // palm and back of the hand, arched across
  float ca=cc+5.f*a*a;float palm=box(V(a-.001f,b+.019f,ca-.0300f),V(.0345f,.039f,.0128f),.0105f);
  float th=ell(V(a-.029f,b+.033f,cc-.004f),V(.017f,.025f,.018f));palm=smin(palm,th,.012f);
  // thumb wrapped over the index finger
  V t0(.038f,-.024f,-.004f),t1(.041f,-.002f,-.022f),t2(.035f,.018f,-.029f);V hq(a,b,cc);
  float tb=smin(cone(hq,t0,t1,.0118f,.0106f),cone(hq,t1,t2,.0106f,.0086f),.006f);palm=smin(palm,tb,.007f);
  // wrist: joins the forearm
  V Wr=W-Z*.062f;float wr=cone(p,Wr-Z*.03f,Wr+Z*.012f,.036f*B,.031f*B);
  float hand=smin(smin(palm,fing,.005f),wr,.016f);
  if(fine&&st==0)hand-=.0012f*noise(d*160);
  ADD(hand,sk,V(a,b,cc));
  if(st>=1){// cuff: glove (leather) or gauntlet (steel), flared
    V q=p-Wr;float z=dot(q,Z);float rr=len(q-Z*z);float R0=(st==1?.041f:.046f)*B,R1=(st==1?.049f:.060f)*B;float u=clampf((z+.040f)/.052f,0,1);float Rz=mix(R0,R1,u*u);
    float cf=max(fabsf(rr-Rz)-(st==1?.0045f:.0055f),fabsf(z+.014f)-.026f);
    if(st==2){cf=min(cf,max(fabsf(rr-Rz-.004f)-.0055f,fabsf(z-.010f)-.0045f));}
    ADD(cf*.9f,st==1?LEATH:STEEL,V(a,b,9));
    if(st==2){// plate over the back of the hand with a ridge, and a knuckle lame
      float sh=box(V(a,b+.020f,ca-.045f),V(.033f,.036f,.0040f),.003f);sh=min(sh,box(V(a,b-.020f,ca-.0435f),V(.035f,.010f,.0045f),.003f));
      float rg=fine?.0022f*(1-sstep(0,.006f,fabsf(a))):0;ADD((sh-rg)*.9f,STEEL,V(a,b,9));
      for(int i=0;i<4;i++){float aa=fa[i];V q2(a-aa,b-cosf(.9f)*.0262f*1.06f,cc-sinf(.9f)*.0262f*1.06f);ADD((len(q2)-fr[i]*.95f)*.9f,STEEL,V(a,b,9));}}
  }
}
static inline float kite(float u,float v,float y1,float r1,float y2,float r2){ // 2D tapered capsule vertical
  float t=clampf((v-y1)/(y2-y1),0,1);float dy=v-mix(y1,y2,t);return (sqrtf(u*u+dy*dy)-mix(r1,r2,t))*.93f;}

static void mapMan(const Man&m,V p,bool fine,Ctx&c){
  const Pose&P=m.P;int st=m.st;
  if(P.fall>0){ // rotate whole body backwards about the heels
    p.y-=P.fall*.50f;p.z-=.0f;p=rotx(p-V(0,0,.13f*sstep(0,1.5f,P.fall)),-P.fall);}
  V p0=p;
  float B=m.bulk;
  V T=rootToTorso(m,p); // torso space, hip origin
  // --- legs
  {V leg=(m.hL+m.hR)*.5f;float bd=len(p-V(leg.x,leg.y,.5f))-.72f;if(bd<c.d){
    for(int s=0;s<2;s++){V h=s?m.hR:m.hL,k=s?m.kR:m.kL,a=s?m.aR:m.aL;GP(s?10:7)float t;float d=cone(p,h,k,.092f*B,.070f*B,&t);V q((p.x-h.x),t,p.y-h.y);
      if(fine)d-=.004f*noise(p*28);d=max(d,T.z-(st==0?-.31f:st==1?-.26f:-.38f));
      ADD(d,TROUS,q);
      GP(s?11:8)float t2;float sh=cone(p,k,a,.068f*B,.046f,&t2);
      if(st==0){float w=.004f*fabsf(sinf((t2*.43f+p.x*.25f)*70));ADD(sh-.006f-(fine?w:0),WRAP,V(p.x-a.x,t2,0));}
      else {ADD(sh-.012f,(gNoScar||t2>.22f)?LEATH:TROUS,V(p.x-a.x,t2,1));
        if(st==2){V sd=norm(a-k);V fr=p-mix(k,a,.5f);float gd=cone(p,k+V(0,.02f,-.02f),a+V(0,.015f,.06f),.083f,.062f);gd=max(gd,-(dot(fr,norm(V(0,1,0)-sd*sd.y))-.012f));ADD(gd,STEEL,V(p.x-k.x,t2*.43f,2));
          {V q=p-k-V(0,.030f,.004f);float cu=fabsf(len(q)-.058f)-.0060f;cu=max(cu,-(q.y+.004f));ADD(cu*.9f,STEEL,q);float sd=s?1.f:-1.f;V wc=q-V(sd*.058f,-.004f,0);float wg=max(fabsf(wc.x)-.0045f,len(V(0,wc.y,wc.z))-.040f);ADD(wg*.9f,STEEL,q);ADD(sph(q-V(sd*.066f,-.004f,0),.0080f),BRASS,q);}}
        if(st>=1){float tb;float cf=cone(p,k,a,.075f*B,.056f,&tb);ADD(max(fabsf(cf-.014f)-.006f,fabsf(tb-.24f)*.43f-.018f)*.9f,LEATH,V(p.x-a.x,tb,1));} }
      GP(s?12:9)V f=p-a;float pt=s?P.pr:P.pl;f=rotx(f,pt);float ft=ell(f-V(0,.065f,-.065f),V(.058f,.135f,.058f));ft=smin(ft,sph(f,.055f),.05f);ft=max(ft,-(f.z+.118f));ADD(ft,LEATH,f);}
  }}
  // --- torso, skirt, cloak
  GP(1)
  {float bd=len(T-V(0,0,.12f))-.85f;if(bd<c.d){
    V q(T.x/B,T.y/B*1.30f,T.z);
    float body=cone(q,V(0,0,.02f),V(0,0,.40f),.150f,.178f)*.80f; // squashed
    body=smin(body,cone(T,V(-.15f*B,0,.455f),V(.15f*B,0,.455f),.085f*B,.085f*B),.10f);
    float ang=atan2f(T.x,T.y*1.3f);
    // skirt follows the legs
    float lo=st==0?-.36f:st==1?-.34f:-.44f;float kz=clampf(-T.z/.4f,0,1);
    V kk=((m.kL+m.kR)*.5f-P.hip)*kz;V qs(T.x-kk.x,(T.y-kk.y*.8f)*mix(1.28f,1.02f,kz),T.z);
    float rr=mix(.152f*B,st==0?.258f:.246f*B,kz)+(fine||1?.012f*kz*sinf(ang*7+1):0)+fabsf(P.fl.y-P.fr.y)*.20f*kz;
    float sk=(sqrtf(qs.x*qs.x+qs.y*qs.y)-rr)*.80f;sk=max(sk,T.z-.10f);sk=max(sk,lo+.012f*sinf(ang*9)+.02f*noise(V(ang*5,0,1))*(st==2?2.2f:1)-T.z);sk=max(sk,-(sqrtf(qs.x*qs.x+qs.y*qs.y)-rr+.022f+max(0.f,(T.z+.06f)*1.f)));
    float tun=smin(body,sk,.03f);
    if(st==0){ADD(tun-(fine?.006f*noise(T*16)+.002f*noise(T*60):0),LINEN,V(ang,T.z,T.x));
      ADD(tor(V(T.x,T.y*1.16f,T.z-.03f),.168f,.016f)*.85f,WRAP,V(ang*.17f,T.z*3,3));
      {V f(T.x*.92f,T.y*1.05f-.005f,T.z-.515f);f=rotx(f,.30f);ADD(tor(f,.098f,.040f)*.85f-(fine?.008f*noise(T*26):.004f),CLOTH,V(ang,T.z,1));
       ADD(cone(T,V(.05f,.150f,.46f),V(.085f,.185f,.26f),.030f,.040f)-(fine?.006f*noise(T*26):0),CLOTH,T);
       V a(-.16f,.0f,.47f),b(.17f,.02f,.03f);(void)a;(void)b;}
      {float kn=ell(T-V(.07f,.150f,.030f),V(.022f,.016f,.020f));kn=smin(kn,cone(T,V(.07f,.150f,.03f),V(.085f,.185f,-.16f),.013f,.012f),.008f);kn=smin(kn,cone(T,V(.066f,.152f,.02f),V(.048f,.175f,-.11f),.012f,.010f),.008f);ADD(kn,WRAP,T);}
      {float th=1.12f;V o=rotz(T-V(sinf(th)*.178f,cosf(th)*.178f/1.16f,.018f),th);pouch(o,.034f,.040f,.016f,LEATH,WRAP,c);}}
    if(st==1){float ql=fine?.011f*powf(fabsf(cosf(ang*9)),.5f)*(T.z>-.40f?1:0):.006f;ADD(tun-ql,CLOTH,V(ang,T.z,1));
      ADD(tor(V(T.x,T.y*1.16f,T.z-.035f),.180f,.024f)*.85f,LEATH,V(ang*.18f,T.z,3));buckle(T-V(0,.181f,.035f),1.f,BRASS,LEATH,.10f,c);
      {float th=.86f;V o=rotz(T-V(sinf(th)*.186f,cosf(th)*.186f/1.16f,.020f),th);pouch(o,.042f,.050f,.022f,LEATH,BRASS,c);}
      // mail collar
      float col=cone(V(T.x,T.y*1.1f,T.z),V(0,0,.43f),V(0,0,.585f),.205f,.105f);col=max(col,.413f+.016f*tri(ang*4.8f)-T.z);ADD(col*.85f,MAIL,V(ang*.16f,T.z,0));}
    if(st==2){// mail skirt below, surcoat above
      float ms=max(sk-.0f,T.z+.30f);(void)ms;ADD(tun-.004f-(fine?.005f*noise(T*14):0),CLOTH,V(ang,T.z,2));
      float ml=(sqrtf(qs.x*qs.x+qs.y*qs.y)-rr+.016f)*.8f;ml=max(ml,T.z-.0f);ml=max(ml,lo-.088f+.018f*tri(ang*6.4f)-T.z);ml=max(ml,-(sqrtf(qs.x*qs.x+qs.y*qs.y)-rr+.034f));ADD(ml,MAIL,V(ang*.22f,T.z,0));
      ADD(tor(V(T.x,T.y*1.16f,T.z-.035f),.198f,.027f)*.85f,LEATH,V(ang*.2f,T.z,3));buckle(T-V(0,.201f,.035f),1.2f,BRASS,LEATH,.13f,c);
      {float ph=atan2f(T.x,T.y*1.16f);float pc=roundf(ph/.27f)*.27f;if(fabsf(pc)>.2f&&fabsf(pc)<1.5f){V q=T-V(sinf(pc)*.226f,cosf(pc)*.226f/1.16f,.035f);ADD(sph(q,.0068f),BRASS,T);}}
      // baldric
      {V a(-.17f,.13f,.46f),b(.17f,.17f,.04f);float bl=cone(T,a,mix(a,b,.5f)+V(0,.075f,0),.020f,.020f);bl=min(bl,cone(T,mix(a,b,.5f)+V(0,.075f,0),b,.020f,.020f));ADD(bl,LEATH,T);
       V m0=mix(a,b,.30f)+V(0,.075f*.6f+.012f,0);V dd=norm(V(.34f,.04f,-.42f));V q=T-m0;V q2(dot(q,V(dd.z*-1,0,dd.x)),q.y,dot(q,dd));buckle(V(q2.x,q2.y-.010f,q2.z),.8f,BRASS,LEATH,0,c);}
      // trophies on belt: three ribbons
      for(int i=0;i<3;i++){V a(.10f+.035f*i,.165f-.03f*i,.02f);ADD(cone(T,a,a+V(.012f*i,.03f,-.15f-.03f*i),.013f,.015f),i==1?BRASS:PLUME,T);}
      // fur collar
      {V f(T.x*.82f,T.y*.98f+.015f,T.z-.485f);f=rotx(f,.34f);float fu=tor(f,.160f,.052f)*.80f;ADD(fu-.020f*noise(T*34)-.012f*noise(T*80),FUR,T);}
      // cloak: curved sheet behind
      {GP(15)float z=T.z;float u=clampf((.50f-z)/1.28f,0,1);float back=-(.155f+.10f*u+.16f*u*u)-.05f*fabsf(P.sway)*u-P.lean*-.0f;float w=mix(.235f,.40f,sqrtf(u));
        float fold=.022f*u*sinf(T.x*26+2*sinf(z*4))+.018f*u*sinf(T.x*11+P.sway*1.5f);float cv=back+T.x*T.x*mix(1.9f,.55f,u)+fold+.04f*P.sway*u*T.x*4;
        float cd=fabsf(T.y-cv)-.013f;cd=max(cd,fabsf(T.x)-w);cd=max(cd,z-.53f);float hem=-.755f+.05f*noise(V(T.x*14,3,1))+.07f*max(0.f,noise(V(T.x*9,8,1))-.55f)*3;cd=max(cd,hem-z);
        float zz=p0.z-.03f;cd=max(cd,-zz);ADD(cd*.62f,CLOAK,V(T.x,z,u));GP(1)}
    }
    if(st>=1){// scabbard on left hip
      V a(-.185f*B,-.02f,.02f),b(-.24f*B,-.40f,-.42f);float sc=cone(T,a,b,.028f,.018f);ADD(sc,LEATH,T);ADD(sph(T-b,.026f),BRASS,T);float tt;float lk=cone(T,a,b,.032f,.022f,&tt);ADD(max(lk,fabsf(tt-.07f)*len(b-a)-.022f),BRASS,T);ADD(max(lk,fabsf(tt-.86f)*len(b-a)-.045f),BRASS,T);}
  }}
  // --- arms
  for(int s=0;s<2;s++){V S=s?m.sR:m.sL,E=s?m.eR:m.eL,W=s?m.wR:m.wL;float bd=len(p-E)-.45f;if(bd>=c.d)continue;
    V Wr=W-m.hz[s]*.062f;GP(s?5:3)float t,t2;float up=cone(p,S,E,.072f*B,.058f*B,&t),lo=cone(p,E,Wr,.054f*B,.037f*B,&t2);
    if(st==0){ADD(up-.004f-(fine?.005f*noise(p*22):0),LINEN,V(p.x,t,2));GP(s?6:4)float slv=max(lo-.010f,t2-.25f);ADD(slv,LINEN,V(p.x,t2,2));ADD(lo,SKIN,V(1,t2,0));}
    if(st==1){ADD(up-.010f,t<.0f?MAIL:CLOTH,V(atan2f(p.x-S.x,p.y-S.y),t,1));ADD(max(up-.020f,(t-.72f)*.30f+.012f*tri(atan2f(p.x-S.x,p.y-S.y)*1.6f)),MAIL,V(p.x-S.x,t*.3f,0));GP(s?6:4)ADD(lo-.004f,LEATH,V(p.x,t2,0));}
    if(st==2){ADD(up-.010f,MAIL,V(p.x-S.x,t*.3f,0));GP(s?6:4)ADD(lo-.012f,STEEL,V(p.x,t2*.3f,1));{V X=m.hx[s]*(s?-1.f:1.f);V ua=norm(E-S),fz=m.hz[s];V pe=norm(ua-fz);V q=p-E;float cu=fabsf(len(q-pe*.008f)-.056f)-.0055f;cu=max(cu,-(dot(q,pe)+.012f));ADD(cu*.9f,STEEL,q);
       V wc=q-X*.050f-pe*.010f;float wg=max(fabsf(dot(wc,X))-.0045f,len(wc-X*dot(wc,X))-.044f);wg=smax(wg,-(len(wc-X*dot(wc,X))-.020f),.004f)*0+wg;ADD(wg*.9f,STEEL,q);ADD(sph(q-X*.058f-pe*.010f,.0085f),BRASS,q);
       ADD(max(tor(V(dot(q,X),dot(q,cross(fz,X)),dot(q,fz)-.045f),.066f*B,.0055f),-1.f),STEEL,q);}GP(s?5:3)
      V pd=p-S-V(s?.012f:-.012f,0,.015f);float pa=ell(pd,V(.125f,.135f,.115f));pa=max(pa,-.035f-pd.z-fabsf(pd.x)*.2f);pa=max(pa,-(ell(pd,V(.105f,.115f,.095f))));ADD(pa*.9f,STEEL,V(pd.x,pd.z,3));
      float lm=tor(V(pd.x,pd.y,pd.z+.035f),.122f,.012f);ADD(lm*.9f,BRASS,pd);
      {float a2=atan2f(pd.y,pd.x);float ac=roundf(a2/.75f)*.75f;V q=pd-V(cosf(ac)*.121f,sinf(ac)*.131f,-.016f);ADD(sph(q,.0075f),BRASS,pd);}
      V ua=norm(E-S);for(int i=0;i<2;i++){float t0=i?.135f:.075f,t1=t0+.075f;V q=p-S;float ta=dot(q,ua);float rho=len(q-ua*ta);float Rr=(i?.0995f:.1065f)-.02f*(ta-t0);
        float ld=max(fabsf(rho-Rr)-.0055f,max(t0-ta,ta-t1));ADD(ld*.9f,STEEL,V(pd.x,pd.z,3));float rl=len(V(rho-Rr-.002f,ta-t1+.004f,0))-.0070f;ADD(rl*.9f,i?BRASS:STEEL,V(pd.x,pd.z,3));}}
    GP(s?6:4)handSD(p,W,m.hg[s],m.hk[s],m.hn[s],m.hz[s],st,B,fine,c);}
  // --- head
  GP(2)
  {V H=T-V(0,.02f,.715f);float bd=len(H)-.36f;if(bd<c.d){H=rotz(H,-P.hyaw+P.twist*.8f);H=rotx(H,P.hpit-P.lean*.7f);H=H*(1/1.16f);float k=1.16f;
    float nk=cone(T,V(0,0,.50f),V(0,.015f,.64f),.066f,.062f);GP(1)ADD(nk,SKIN,V(0,0,0));GP(2)
    float sk=ell(H-V(0,-.005f,.025f),V(.098f,.115f,.118f));V M(fabsf(H.x),H.y,H.z);
    // lower face: a jaw with an angle, a squared chin
    float jaw=ell(H-V(0,.026f,-.053f),V(.067f,.074f,.070f));jaw=smin(jaw,cone(M,V(.068f,-.002f,-.052f),V(.026f,.080f,-.106f),.019f,.016f),.028f);
    jaw=smin(jaw,ell(H-V(0,.091f,-.103f),V(.029f,.019f,.021f)),.018f);float hd=smin(sk,jaw,.05f);
    // brow ridge over each eye, a dip between, temples
    hd=smin(hd,ell(M-V(.036f,.098f,.037f),V(.037f,.021f,.013f)),.020f);hd=smin(hd,ell(H-V(0,.104f,.040f),V(.016f,.012f,.010f)),.010f);
    hd=smax(hd,-sph(M-V(.040f,.122f,.008f),.0190f),.016f); // sockets
    hd=smin(hd,ell(M-V(.057f,.083f,-.006f),V(.026f,.017f,.013f)),.018f); // cheekbones
    // nose: bridge, tip, wings, nostrils
    {float ns=cone(H,V(0,.111f,.024f),V(0,.135f,-.013f),.0084f,.0108f);ns=smin(ns,sph(H-V(0,.1345f,-.021f),.0116f),.007f);ns=smin(ns,ell(M-V(.0125f,.1245f,-.0275f),V(.0084f,.0078f,.0072f)),.006f);
     hd=smin(hd,ns,.012f);}
    // mouth: lips, the line between them turned a little down at the corners
    {hd=smin(hd,ell(H-V(0,.111f,-.051f),V(.025f,.011f,.0125f)),.011f);float zm=-.0535f-2.2f*H.x*H.x;hd=smax(hd,-max(max(fabsf(H.z-zm)-.0013f,fabsf(H.x)-.0225f),.104f-H.y),.0015f);}
    // ears: a rim and a hollow
    {V e=M-V(.099f,-.008f,.001f);e=rotz(e,-.25f);float er=ell(e,V(.012f,.023f,.034f));er=smax(er,-ell(e-V(.008f,.003f,.002f),V(.0065f,.012f,.019f)),.004f);hd=smin(hd,er,.009f);}
    int mt=SKIN;
    if(st>=1&&!gNoScar){ // scars
      V a=st==1?V(-.072f,.085f,.012f):V(.020f,.125f,.085f),b=st==1?V(-.030f,.115f,-.052f):V(.062f,.095f,-.060f);float sd=cone(H,a,b,.0f,.0f);float w=st==1?.0085f:.0125f;w*=.75f+.6f*noise(H*70);
      if(sd<w+.012f){if(sd<w)mt=SCAR;if(fine)hd+=.005f*(1-sstep(0,w,sd))-.0025f*(sstep(w*.7f,w*1.1f,sd)-sstep(w*1.1f,w*1.9f,sd));}
      if(st==2){float s2=cone(H,V(-.085f,.07f,-.010f),V(-.055f,.105f,-.045f),0,0);if(s2<.0065f)mt=SCAR;}}
    ADD(hd*k,mt,H);
    for(int s=-1;s<=1;s+=2){V e=H-V(s*.038f,.096f,.010f);bool blind=st==2&&s==1;ADD(sph(e,.0165f)*k,EYE,V(e.x,e.z+.0025f,blind?2:1));
      int lm=SKIN;if(st>=1&&!gNoScar){V a=st==1?V(-.072f,.085f,.012f):V(.020f,.125f,.085f),b=st==1?V(-.030f,.115f,-.052f):V(.062f,.095f,-.060f);if(cone(H,a,b,0,0)<(st==1?.008f:.013f))lm=SCAR;}
      float zl=(blind?-.0005f:.0029f)+.30f*s*e.x;ADD(max(sph(e,.0196f),zl-e.z)*k*.9f,lm,H);ADD(max(sph(e,.0188f),e.z+.0071f)*k*.9f,lm,H);
      // brows
      if(st>=1){V a(s*.014f,.118f,.031f),b(s*.064f,.100f,.045f);float bt;V Hb(H.x,H.y,H.z+(H.z-.038f)*.5f);float br=cone(Hb,a,b,.0072f,.0048f,&bt);bool gap=!gNoScar&&st==2&&s==1&&fabsf(bt-.42f)<.17f;if(!gap)ADD((br-(fine?.004f*noise(V(H.x*120,H.y*60,H.z*60)):0))*k*.85f,HAIR,H);}}
    // mouth line handled by shade; hair
    if(gBare&&st==0)for(int s=-1;s<=1;s+=2){V a(s*.014f,.118f,.031f),b(s*.064f,.100f,.045f);V Hb(H.x,H.y,H.z+(H.z-.038f)*.5f);ADD((cone(Hb,a,b,.0072f,.0048f)-(fine?.004f*noise(V(H.x*120,H.y*60,H.z*60)):0))*k*.85f,HAIR,H);}
    if(!gBare&&st==0){float hr=ell(H-V(0,-.018f,.045f),V(.112f,.122f,.122f));float cut=H.y*.9f-H.z*.55f-.045f;hr=smax(hr,cut,.02f);hr=max(hr,-.075f-H.z);ADD((hr-(fine?.012f*noise(V(H.x*60,H.y*22,H.z*22)):.004f)-.004f*sinf(H.x*70))*k*.8f,HAIR,H);
      ADD(cone(H,V(-.066f,.112f,.046f),V(-.018f,.126f,.045f),.006f,.007f)*k,HAIR,H);ADD(cone(H,V(.066f,.112f,.046f),V(.018f,.126f,.045f),.006f,.007f)*k,HAIR,H);}
    if(!gBare&&st==1){float bd2=ell(H-V(0,.040f,-.078f),V(.076f,.080f,.062f));bd2=smax(bd2,H.z+.036f-fabsf(H.x)*.55f,.012f);ADD((bd2-(fine?.010f*noise(V(H.x*70,H.y*30,H.z*26)):.004f))*k*.85f,HAIR,H);
      ADD(cone(V(fabsf(H.x),H.y,H.z),V(.008f,.126f,-.037f),V(.044f,.106f,-.052f),.010f,.007f)*k,HAIR,H);}
    if(!gBare&&st==2){float bd2=cone(H,V(0,.050f,-.070f),V(0,.085f,-.190f),.074f,.026f);bd2=smax(bd2,H.z+.030f-fabsf(H.x)*.60f,.012f);ADD((bd2-(fine?.013f*noise(V(H.x*64,H.y*30,H.z*18)):.005f))*k*.85f,HAIR,V(H.x,H.y,H.z));
      ADD(cone(V(fabsf(H.x),H.y,H.z),V(.008f,.128f,-.036f),V(.056f,.108f,-.066f),.013f,.008f)*k,HAIR,H);
      float lh=ell(H-V(0,-.045f,-.045f),V(.110f,.085f,.115f));ADD((lh-(fine?.012f*noise(V(H.x*60,H.y*40,H.z*14)):.004f))*k*.85f,HAIR,H);}
    if(!gBare&&st>=1){ // helmet
      V h=rotx(H-V(0,-.012f,.066f),-.16f);float z=h.z;float cap=ell(h,V(.124f,.137f,st==1?.150f:.142f));cap=max(cap,-z-.002f);
      float rib=fine?.004f*(1-sstep(.0f,.012f,fabsf(h.x)))+.003f*(1-sstep(0,.010f,fabsf(h.y))):0;
      ADD((cap-rib)*k*.9f,st==1?IRON:STEEL,V(h.x,h.y,z));
      ADD(tor(V(h.x/1.0f,h.y*.905f,z-.004f),.124f,.0115f)*k*.88f,st==1?IRON:BRASS,V(h.x,h.y,9));
      ADD(box(h-V(0,.143f,-.040f),V(.0095f,.007f,.046f),.004f)*k,st==1?IRON:BRASS,V(h.x,h.y,9));
      if(st==2){for(int s=-1;s<=1;s+=2){V q=h-V(s*.112f,.030f,-.062f);float ck=box(rotz(q,s*.32f),V(.010f,.040f,.058f),.009f);ADD(ck*k,STEEL,q);}
        // horse tail from a brass socket
        ADD(cone(h,V(0,-.01f,.135f),V(0,-.02f,.185f),.020f,.016f)*k,BRASS,V(h.x,h.y,9));
        float sw=.03f*P.sway;float tl=cone(h,V(0,-.02f,.185f),V(sw*.3f,-.085f,.225f),.020f,.036f);tl=smin(tl,cone(h,V(sw*.3f,-.085f,.225f),V(sw,-.205f,.120f),.036f,.044f),.03f);tl=smin(tl,cone(h,V(sw,-.205f,.120f),V(sw*2.2f,-.265f,-.120f),.044f,.014f),.03f);
        ADD((tl-.016f*noise(V(h.x*60,h.y*26,h.z*14))-(fine?.004f*sinf(h.x*260):0))*k*.75f,PLUME,h);}
      if(st==1){float av=cone(V(H.x,H.y+.01f,H.z),V(0,-.005f,.03f),V(0,-.015f,-.12f),.108f,.125f);av=max(av,H.y-.030f-max(0.f,-H.z-.06f)*.9f);ADD(av*k*.85f,MAIL,V(atan2f(H.x,H.y)*.13f,H.z,0));}}
  }}
  // --- shield
  GP(13)
  {V s=p-m.sc;float R=st==0?.25f:st==1?.34f:.30f;float bd=len(s)-(st==2?.62f:.45f);if(bd<c.d){float u=dot(s,m.su),v=dot(s,m.sv),w=dot(s,m.sn);w+=(u*u+(st==2?.2f:1)*v*v)*(st==2?.9f:.45f);
    float e=st==2?kite(u,v-.02f,.16f,.285f,-.46f,.045f):sqrtf(u*u+v*v)-R;
    if(st>=1){ // notches hacked into the rim
      struct N{float u,v,a,w;};static const N nv[3]={{.22f,.26f,.8f,.016f},{-.30f,.13f,2.6f,.013f},{.1f,-.33f,-1.2f,.012f}};static const N nl[6]={{.20f,.375f,1.0f,.022f},{-.27f,.27f,2.5f,.020f},{.275f,.02f,.1f,.020f},{-.20f,-.12f,3.3f,.017f},{.12f,-.30f,-.4f,.018f},{-.09f,.44f,1.8f,.014f}};
      int n=st==1?3:6;const N*q=st==1?nv:nl;for(int i=0;i<n;i++){float du=u-q[i].u,dv=v-q[i].v;float al=du*cosf(q[i].a)+dv*sinf(q[i].a),ac=-du*sinf(q[i].a)+dv*cosf(q[i].a);float nd=max(fabsf(ac)-q[i].w*clampf((al+.06f)*12,0.f,1.6f),-al-.055f);e=max(e,-nd);}}
    float th=st==0?.016f:.014f;float pl=fabsf(w)-th;float d=smax(e,pl,.008f);
    float rr=sqrtf(u*u+v*v),an=atan2f(v,u);
    if(st==0){// planks with soft seams, a stitched rawhide rim
      float gx=fabsf(rp(u+.0425f,.085f));d=smax(d,-(len(V(max(gx-.0015f,0.f),w-th-.0022f,0))-.0062f),.002f);ADD(d*.8f,WOOD,V(u,v,0));
      float rim=len(V(max(fabsf(e+.004f)-.006f,0.f),max(fabsf(w)-.012f,0.f),0))-.0075f;ADD(rim*.8f,LEATH,V(u,v,0));
      if(fine){float ac=(floorf(an/.3927f)+.5f)*.3927f;V q(u-cosf(ac)*(R-.009f),v-sinf(ac)*(R-.009f),fabsf(w)-.0195f);ADD((len(q)-.0072f)*.85f,IRON,V(u,v,9));}}
    else{ADD(d*.75f,(gNoScar||w>0)?SHIELD:WOOD,V(u,v,gNoScar?clampf(w*30,-1.f,1.f):0));
      float rim=len(V(max(fabsf(e+.003f)-.0075f,0.f),max(fabsf(w)-.0105f,0.f),0))-.0085f;ADD(rim*.75f,IRON,V(u,v,9));
      if(st==1&&fine){float ac=(floorf(an/.3307f)+.5f)*.3307f;V q(u-cosf(ac)*(R-.010f),v-sinf(ac)*(R-.010f),w-.0200f);ADD((len(q)-.0072f)*.85f,BRASS,V(u,v,9));}}
    if(st==2){float a=fabsf((u*.94f+v*.34f)-.02f)-.018f;float sb=max(max(a,e+.006f),max(w-.023f,-w));sb=len(V(max(a+.004f,0.f),max(max(e+.010f,w-.019f),0.f),0))-.004f+min(max(a+.004f,max(e+.010f,w-.019f)),0.f);sb=max(sb,-w);ADD(sb*.75f,IRON,V(u,v,5));
      for(int i=-2;i<=2;i++){V r(u-.02f*.94f+i*.105f*.34f,v-.02f*.34f-i*.105f*.94f,w-.024f);ADD(sph(r,.010f)*.8f,BRASS,r);}}
    // boss: a dome on a riveted flange, a ridge where they meet
    float bv=st==2?.06f:0;float br=sqrtf(u*u+(v-bv)*(v-bv));V bq(u,v-bv,w-.012f);float bs=ell(bq,V(.062f,.062f,.054f));ADD(max(bs,-bq.z-.0f)*.8f,IRON,bq);
    float bf=len(V(max(br-.084f,0.f),max(fabsf(w-.0155f)-.0025f,0.f),0))-.003f;ADD(bf*.8f,IRON,V(u,v,9));
    ADD(tor(V(u,v-bv,w-.020f),.061f,.0055f)*.85f,IRON,V(u,v,9));
    {float ba=atan2f(v-bv,u);float ac=(floorf(ba/1.5708f+.5f))*1.5708f+.7854f;V q(u-cosf(ac)*.074f,v-bv-sinf(ac)*.074f,w-.020f);ADD(sph(q,.0092f)*.85f,BRASS,V(u,v,9));}
    // back: a grip bar where the hand is, on two short posts
    if(w<0||true){float gb=cone(V(u,v-bv*.0f,w),V(-.068f,0,-.060f),V(.068f,0,-.060f),.0125f,.0125f);gb=smin(gb,cone(V(fabsf(u),v,w),V(.066f,0,-.062f),V(.092f,0,-.010f),.012f,.010f),.012f);ADD(gb*.85f,st==0?WOOD:LEATH,V(u,v,-1));}
  }}
  // --- weapon
  GP(14)
  {V w=p-m.wR;V q(dot(w,m.wx),dot(w,m.wy),dot(w,m.wz));float bd=sqrtf(q.x*q.x+q.z*q.z)-.2f;if(bd<c.d){
    float rq=sqrtf(q.x*q.x+q.z*q.z);
    if(st==0){float a=q.y;float d=max(rq-.0165f,fabsf(a-.06f)-1.05f);ADD(d,WOOD,V(q.x,a*.15f,1));
      float u=clampf((a-1.09f)/.26f,0,1);float wd=.046f*sinf(3.14159f*powf(u,.6f))+.004f;float bl=max((fabsf(q.x)+fabsf(q.z)*2.6f-wd-.010f)*.355f,max(a-1.35f,1.09f-a)*.9f);
      bl=smin(bl,max((fabsf(q.x)*2.2f+fabsf(q.z)*1.2f-.010f*(1-u)-.004f)*.45f,max(a-1.33f,1.08f-a)),.004f);ADD(bl,STEEL,V(q.x,a,7)); // blade with a raised midrib
      float so=max(rq-.0205f+.010f*sstep(1.03f,1.12f,a),fabsf(a-1.065f)-.050f);so=min(so,tor(V(q.x,q.z,a-1.022f),.0215f,.0042f));
      so=min(so,sph(V(fabsf(q.x),q.y-1.04f,q.z)-V(.0205f,0,0),.0052f));ADD(so,IRON,q);
      ADD(max(rq-.019f+.006f*sstep(-.93f,-1.0f,a),fabsf(a+.955f)-.04f),IRON,q);} // butt ferrule
    else{float L=st==1?.80f:.95f;float a=q.y;float tw=sstep(.80f,1.f,a/(L+.07f));float wd=(st==1?.030f:.036f)*(1-tw*.92f);float bl=max((fabsf(q.z)+fabsf(q.x)*2.8f-wd-.011f)*.335f,max(.065f-a,a-L-.07f)*.9f);
      // fuller down both flats
      {float ht=(wd+.011f)/2.8f;float f0=.105f,f1=L*(st==1?.66f:.70f);float aa=clampf(a,f0,f1);float Rg=.030f,dg=.0042f*(1-sstep(f1-.15f,f1,a));
       float gr=len(V(q.z,fabsf(q.x)-(ht+Rg-dg),a-aa))-Rg;bl=smax(bl,-gr,.002f);}
      ADD(bl,STEEL,V(q.z,a,7));
      // crossguard: a block in the middle, quillons that thin out and turn toward the blade, knobbed ends
      {float hl=st==1?.104f:.132f;V g(q.x,q.y,fabsf(q.z));float cg=box(g-V(0,.066f,0),V(.017f,.019f,.024f),.006f);
       V c0(0,.066f,.012f),c1(0,.068f+(st==1?.004f:0),hl*.55f),c2(0,.066f+(st==1?.022f:.006f),hl);
       cg=smin(cg,smin(cone(g,c0,c1,.0135f,.0115f),cone(g,c1,c2,.0115f,.0095f),.006f),.006f);cg=smin(cg,sph(g-c2-V(0,.002f,.004f),.0135f),.006f);
       ADD(cg,st==1?IRON:BRASS,V(q.x,q.y,9));}
      // grip with three risers
      {float gp=cone(q,V(0,-.088f,0),V(0,.052f,0),.0168f,.0160f);for(int i=0;i<3;i++)gp=smin(gp,tor(V(q.x,q.z,a-(-.058f+.038f*i)),.0168f,.0040f),.004f);ADD(gp,LEATH,V(q.x,q.y,5));}
      // pommel: a wheel (sword) or a pear with a peen (longsword)
      if(st==1){V pq(q.x,q.y+.118f,q.z);float pm=len(V(max(sqrtf(pq.y*pq.y+pq.z*pq.z)-.026f,0.f),max(fabsf(pq.x)-.0085f,0.f),0))-.0065f;pm=smin(pm,len(V(max(sqrtf(pq.y*pq.y+pq.z*pq.z)-.010f,0.f),max(fabsf(pq.x)-.0145f,0.f),0))-.004f,.004f);
        pm=smin(pm,cone(q,V(0,-.088f,0),V(0,-.096f,0),.015f,.013f),.003f);ADD(pm,IRON,V(q.x,q.y,9));}
      else{float pm=cone(q,V(0,-.098f,0),V(0,-.145f,0),.024f,.031f);pm=smin(pm,sph(q-V(0,-.150f,0),.026f),.012f);pm=smin(pm,cone(q,V(0,-.088f,0),V(0,-.098f,0),.016f,.019f),.004f);pm=smin(pm,cone(q,V(0,-.170f,0),V(0,-.184f,0),.011f,.008f),.004f);ADD(pm,BRASS,V(q.x,q.y,9));}}
  }}
}

// ---------------- castle ----------------
static float brick(float u,float v,float*tone,float L=.95f,float Hh=.42f){float r=floorf(v/Hh);float x=u/L+(((int)r)&1?.5f:0)+hash((int)r,7,3)*.3f;float cx=floorf(x);float fu=(x-cx)*L,fv=v-r*Hh;float e=min(min(fu,L-fu),min(fv,Hh-fv));*tone=hash((int)cx,(int)r,11);return e;}
static void wallSeg(V p,float hx,float hy,float h,bool fine,Ctx&c,float seed){ // wall with battlements on both edges; along x
  float d=box(p-V(0,0,h*.5f),V(hx,hy,h*.5f),.02f);float bat=0;{float t=clampf(p.z/1.6f,0,1);bat=.30f*(1-t);}d=max(fabsf(p.y)-hy-bat,max(fabsf(p.x)-hx,max(p.z-h,-p.z)))*.95f;
  float per=1.55f;float mx=fmodf(p.x+200*per+per*.5f,per)-per*.5f;float yy=fabsf(p.y)-(hy-.19f);
  float me=box(V(mx,yy,p.z-h-.30f),V(.48f,.20f,.32f),.03f);me=max(me,fabsf(p.x)-hx);float pa=box(V(p.x,yy,p.z-h-.02f),V(hx,.20f,.16f),.02f);
  float w=min(d,min(me,pa));if(fine){float tn;float e=brick(p.x+seed*3.1f,p.z,&tn);w+=.035f*(1-sstep(.0f,.05f,e))-.03f*tn-.02f*noise(p*5);}
  // arrow slits
  {float sx=fmodf(p.x+200*4.4f+2.2f,4.4f)-2.2f;float sl=box(V(sx,yy-.2f,p.z-h*.56f),V(.075f,.45f,.55f));if(sl<w*1&&w<.3f){w=max(w,-sl);if(w<.08f&&sl<.06f){ADD(w,DARK,p);return;}}}
  ADD(w,STONE,V(p.x+seed*3.1f,p.z,p.y));}
static void roundTower(V p,float r,float h,int roof,bool fine,Ctx&c,float seed){float a=atan2f(p.y,p.x),R=sqrtf(p.x*p.x+p.y*p.y);float bd=max(R-r-1.2f,p.z-h-7);if(bd>c.d)return;
  float bat=.45f*(1-clampf(p.z/2.2f,0,1));float d=max(R-r-bat,max(p.z-h,-p.z))*.93f;
  float cor=max(max(R-r-.34f,fabsf(p.z-h-.05f)-.42f),-0.f);float cb=max(R-r-.34f*clampf((p.z-h+1.1f)/.7f,0,1),max(p.z-h+.35f,h-1.1f-p.z));float co=fabsf(fmodf(a*9/3.14159f+40,1.f)-.5f);cb=max(cb,(co-.28f)*.3f*r);
  int n=10;float an=fmodf(a*n/6.28318f+20+.5f,1.f)-.5f;float m=max(max(R-r-.34f,r-.10f-R),max(fabsf(an)*6.28318f/n*r-.42f,max(p.z-h-1.35f,h-p.z)));
  float w=min(min(d,cor),min(cb*.8f,m));if(roof)w=min(w,max(R-r-.1f,max(p.z-h-1.5f,h-p.z)));
  if(!roof)w=max(w,-max(R-r+.10f,h+.42f-p.z));
  bool top=R<r-.12f&&p.z>h-.6f;float bu=top?p.x+50:a*r+seed*5,bv=top?p.y+50:p.z;if(fine){float tn;float e=brick(bu,bv,&tn,.85f,.40f);w+=.035f*(1-sstep(.0f,.05f,e))-.03f*tn-.02f*noise(p*5);}
  {float sa=fmodf(a*4/6.28318f+20.5f,1.f)-.5f;float ss=sa*6.28318f/4*r;for(int i=0;i<2;i++){float sl=max(fabsf(ss)-.08f,max(fabsf(p.z-h*(i?.80f:.42f))-.55f,r-.5f-R));if(w<.3f){w=max(w,-sl);if(w<.08f&&sl<.06f){ADD(w,DARK,p);return;}}}}
  ADD(w,STONE,V(bu,bv,0));
  if(roof){float z=p.z-h-1.35f;float ht=r*1.95f;float rr=(r+.75f)*(1-z/ht);float f=(R-rr-.10f*sinf(clampf(z/ht,0,1)*3.14f)*-3)*.45f;f=max(f,-z);float sh=fine?.035f*(1-fabsf(fmodf(z*2.6f+20,1.f)))+.02f*hash((int)floorf(a*18*(1-z/ht*.6f)+100),(int)floorf(z*2.6f),5):0;ADD(f-sh,SLATE,V(a*r*2,z,0));
    ADD(cone(p,V(0,0,h+1.3f+ht-.3f),V(0,0,h+1.3f+ht+1.0f),.06f,.02f),BRASS,p);}}
static void gable(V p,float hx,float hy,float h,float rh,int wm,int rm,bool fine,Ctx&c,float seed){ // ridge along x
  float bd=len(V(max(fabsf(p.x)-hx,0.f),max(fabsf(p.y)-hy,0.f),max(p.z-h-rh,0.f)))-.9f;if(bd>c.d)return;
  float y=fabsf(p.y);float top=h+rh*(1-y/hy);float d=max(max(fabsf(p.x)-hx,y-hy),max((p.z-top)*.6f,-p.z));
  if(fine){float tn;float q=fabsf(p.x)-hx>y-hy?p.y:p.x;if(wm==STONE){float e=brick(q+seed*3,p.z,&tn);d+=.03f*(1-sstep(0,.05f,e))-.02f*tn;}}
  ADD(d,wm,V(fabsf(p.x)-hx>y-hy?p.y:p.x,p.z,seed));
  float rt=h+rh*(1-y/hy)+.16f;float f=max(fabsf(p.z-rt)*.62f-.14f,max(fabsf(p.x)-hx-.45f,y-hy-.5f));float sl=y*1.25f;if(fine)f-=.03f*(1-fabsf(fmodf(sl*(rm==SLATE?2.6f:1.4f)+20,1.f)))+.03f*noise(V(p.x*(rm==THATCH?9:3),sl*2,1));
  ADD(f*.9f,rm,V(p.x,sl,seed));}
static void flag(V p,float h,float fx,float wave,int mat,Ctx&c,float sw=1.5f,float sh=.95f){float bd=len(V(p.x-sw*.5f*fx,p.y,max(fabsf(p.z-h*.5f)-h*.5f,0.f)))-sw*.8f;if(bd>c.d)return;ADD(cone(p,V(0,0,0),V(0,0,h),.045f,.035f),WOOD,V(p.x,p.z*.3f,1));ADD(sph(p-V(0,0,h+.05f),.075f),BRASS,p);
  float u=p.x*fx;float y=p.y-.16f*sinf(u*4.2f-wave)*clampf(u,0,1);float tail=.22f*sh*(1-fabsf(p.z-(h-.1f-sh*.5f)-.05f*sinf(u*3-wave))*2/sh);float d=max(fabsf(y)-.018f,max(-u,max(u-sw+max(0.f,tail)*1.6f,fabsf(p.z-(h-.1f-sh*.5f)-.05f*sinf(u*3-wave))-sh*.5f)));ADD(d*.65f,mat,V(u/sw-.5f,(p.z-(h-.1f-sh*.5f))/sh,0));}
static void mapCastle(V p,bool fine,Ctx&c){
  const float X=13,Y=10,H=5.0f;
  wallSeg(p-V(-8.0f,-Y,0),5.2f,.85f,H,fine,c,1);wallSeg(p-V(8.0f,-Y,0),5.2f,.85f,H,fine,c,2);wallSeg(p-V(0,Y,0),X,.85f,H,fine,c,3);
  wallSeg(rotz(p-V(-X,0,0),-1.5708f),Y,.85f,H,fine,c,4);wallSeg(rotz(p-V(X,0,0),-1.5708f),Y,.85f,H,fine,c,5);
  roundTower(p-V(-X,-Y,0),2.35f,7.6f,1,fine,c,1);roundTower(p-V(X,-Y,0),2.35f,7.6f,0,fine,c,2);roundTower(p-V(-X,Y,0),2.35f,7.2f,0,fine,c,3);roundTower(p-V(X,Y,0),2.35f,8.2f,1,fine,c,4);
  // gatehouse: two drum towers and a block with an arch
  {V g=p-V(0,-Y-.5f,0);roundTower(g-V(-2.75f,-.6f,0),1.75f,7.4f,0,fine,c,7);roundTower(g-V(2.75f,-.6f,0),1.75f,7.4f,0,fine,c,8);
    float d=box(g-V(0,.8f,3.1f),V(2.6f,2.2f,3.1f),.02f);float aw=1.15f;float ar=g.z<2.0f?fabsf(g.x)-aw:len(V((fabsf(g.x)+.55f)*1.f,0,g.z-2.0f))-aw-.55f;ar=max(ar,-g.z-1);float pas=max(ar,fabsf(g.y-.8f)-3.5f);d=max(d,-pas);
    float per=1.3f;float mx=fmodf(g.x+65+per*.5f,per)-per*.5f;float me=box(V(mx,fabsf(g.y-.8f)-2.0f,g.z-6.55f),V(.40f,.2f,.5f),.02f);me=max(me,fabsf(g.x)-2.6f);d=min(d,me);
    if(fine){float tn;float e=brick(g.x+9,g.z,&tn);d+=.035f*(1-sstep(0,.05f,e))-.03f*tn;}ADD(d*.9f,STONE,V(g.x+9,g.z,0));
    // portcullis, half raised; and dark passage
    float gx=fabsf(fmodf(g.x+40,.42f)-.21f),gz=fabsf(fmodf(g.z+40,.5f)-.25f);float pc=max(min(gx,gz)-.05f,fabsf(g.y+.6f)-.06f);pc=max(pc,max(ar,1.25f-g.z));ADD(pc*.9f,PLANK,V(g.x,g.z,1));ADD(max(ar,fabsf(g.y-2.4f)-.1f),DARK,g);
    // hung banner over gate
    float bn=max(fabsf(g.y+1.46f-.03f*sinf(g.x*6))-.03f,max(fabsf(g.x)-.62f,fabsf(g.z-4.75f+fabsf(g.x)*.0f)-1.15f));ADD(bn*.8f,BANNER,V(g.x/1.24f,(g.z-4.75f)/2.3f,0));}
  // keep
  {V k=p-V(-5.2f,3.6f,0);float bd=len(V(max(fabsf(k.x)-3.8f,0.f),max(fabsf(k.y)-3.8f,0.f),max(k.z-17,0.f)))-.6f;if(bd<c.d){float h=10.6f;float ba=.4f*(1-clampf(k.z/2.5f,0,1));float ax=fabsf(k.x),ay=fabsf(k.y);float d=max(max(ax,ay)-3.3f-ba,k.z-h);d=min(d,box(V(ax-3.2f,ay-3.2f,k.z-h*.5f),V(.55f,.55f,h*.5f+.3f),.03f));float q=ax>ay?k.y:k.x;float ms=fmodf(q+65+.75f,1.5f)-.75f;float me=max(fabsf(max(ax,ay)-3.35f)-.22f,max(fabsf(ms)-.42f,max(k.z-h-.95f,h-.2f-k.z)));d=min(d,me);d=min(d,max(max(ax,ay)-3.55f,fabsf(k.z-h+.15f)-.28f));
      for(int i=0;i<2;i++){float wx=fabsf(q)-1.5f;float wz=k.z-(i?8.2f:5.2f);float wi=max(fabsf(wx)-.28f,max(wz>.35f?len(V(wx,0,wz-.35f))-.28f:-1.f,fabsf(wz)-.75f));wi=max(wi,2.9f-max(ax,ay));if(d<.4f){d=max(d,-wi);if(d<.09f&&wi<.08f){ADD(d,DARK,k);}}}
      if(fine){float tn;float e=brick(q+3,k.z,&tn,1.1f,.5f);d+=.035f*(1-sstep(0,.05f,e))-.03f*tn-.02f*noise(k*5);}ADD(d*.9f,STONE,V(q+3,k.z,3));
      float z=k.z-h-.1f;float rr=2.9f*(1-z/4.2f);float f=max((max(ax,ay)-rr)*.75f,-z);if(fine)f-=.035f*(1-fabsf(fmodf(z*2.6f+20,1.f)));ADD(f,SLATE,V(q*2,z,1));flag(k-V(0,0,h+3.6f),3.4f,1,1.2f,BANNER,c,2.0f,1.2f);}}
  // hall, barn, well
  gable(p-V(5.8f,4.6f,0),3.9f,2.2f,2.6f,2.3f,PLANK,THATCH,fine,c,2);gable(rotz(p-V(8.6f,-3.2f,0),-1.5708f),2.6f,1.7f,2.2f,1.8f,PLANK,SLATE,fine,c,5);
  {V w=p-V(1.4f,-1.6f,0);float d=max(fabsf(sqrtf(w.x*w.x+w.y*w.y)-.75f)-.16f,max(w.z-.8f,-w.z));ADD(d,STONE,V(atan2f(w.y,w.x),w.z,0));}
  // courtyard floor
  ADD(box(p-V(0,0,-.2f),V(X,Y,.24f)),ROCK,p);
}
static void mapProp(int k,float t,V p,bool fine,Ctx&c){
  if(k==0||k==1){ // broadleaf / tall tree
    float s=k?1.f:1.f;float h=k?4.6f:3.0f;ADD(cone(p,V(0,0,0),V(.15f,0,h),.22f,.10f)-.04f*noise(p*6),BARK,p);ADD(cone(p,V(.05f,0,h*.45f),V(.9f,.2f,h*.8f),.09f,.05f),BARK,p);
    static const float b0[9][4]={{0,0,3.6f,1.35f},{1.1f,.2f,3.2f,1.0f},{-1.1f,-.1f,3.1f,1.05f},{.2f,-1.0f,3.0f,1.0f},{.1f,1.0f,3.2f,1.0f},{.5f,-.3f,4.5f,.95f},{-.6f,.3f,4.4f,.9f},{-.6f,-.9f,3.6f,.8f},{.9f,-.8f,3.8f,.8f}};
    static const float b1[9][4]={{0,0,3.0f,.95f},{.25f,0,4.2f,.95f},{-.15f,.1f,5.3f,.80f},{.1f,-.1f,6.3f,.58f},{.65f,.1f,3.3f,.6f},{-.6f,-.2f,3.7f,.62f},{.4f,-.4f,5.0f,.5f},{0,0,7.0f,.34f},{-.35f,-.4f,4.6f,.5f}};
    float d=1e9;for(int i=0;i<9;i++){const float*q=k?b1[i]:b0[i];d=smin(d,sph(p-V(q[0],q[1],q[2]),q[3]),.25f);}(void)s;if(d<.9f)d-=.30f*noise(p*2.6f+V(k*5,0,0))+.16f*noise(p*6.5f)+(fine?.07f*noise(p*16):.03f);ADD(d*.62f,LEAF,p);}
  if(k==2){float d=ell(p-V(0,0,.15f),V(.75f,.55f,.50f));d=smin(d,ell(p-V(.6f,.2f,.05f),V(.45f,.4f,.35f)),.1f);ADD((d-.22f*noise(p*2.4f)-(fine?.05f*noise(p*9):0))*.7f,ROCK,p);}
  if(k==3){float d=sph(p-V(0,0,.28f),.42f);d=smin(d,sph(p-V(.4f,.1f,.2f),.32f),.1f);d=smin(d,sph(p-V(-.35f,-.1f,.2f),.33f),.1f);ADD((d-.16f*noise(p*4.5f)-.08f*noise(p*12))*.6f,LEAF,p);}
  if(k==4)flag(p,3.9f,1,t*6.28318f,BANNER,c,1.35f,1.25f);
  if(k==5){ // tent
    float R=sqrtf(p.x*p.x+p.y*p.y),a=atan2f(p.y,p.x);float z=p.z;float rr=z<1.5f?1.7f+.1f*(1-z/1.5f):1.95f*(1-(z-1.5f)/1.9f)-.12f*sinf(clampf((z-1.5f)/1.9f,0,1)*3.14f);rr+=.05f*sinf(a*12);float d=max((R-rr)*.6f,-z);ADD(d,BANNER,V(fmodf(a*6/3.14159f+24,2.f)<1?3.f:4.f,z,5));ADD(cone(p,V(0,0,3.2f),V(0,0,3.9f),.05f,.03f),WOOD,p);}
}

static void mapGear(int k,V p,bool fine,Ctx&c){
  if(k==0){ // bearded axe: haft with a wrapped grip and a knob, a wedge head with a poll and langets
    float rr0=sqrtf(p.x*p.x+p.z*p.z);ADD(max(rr0-.017f,fabsf(p.y-.24f)-.40f),WOOD,V(p.x,p.y*.15f,1));
    {float gw=cone(p,V(0,-.15f,0),V(0,.06f,0),.0190f,.0185f);for(int i=0;i<4;i++)gw=smin(gw,tor(V(p.x,p.z,p.y-(-.12f+.055f*i)),.0190f,.0032f),.003f);ADD(gw,LEATH,V(p.x,p.y,5));
     ADD(sph(V(p.x,(p.y+.170f)*1.25f,p.z),.025f),IRON,p);}
    float u=(p.z-.03f)/.17f;float w=mix(.035f,.125f,clampf(u,0,1));w+=.035f*sstep(.35f,1.f,u)*sstep(.0f,-.10f,p.y-.55f); // beard drops lower
    float ed=.175f-.9f*(p.y-.55f)*(p.y-.55f);float h=max(max(p.z-ed,-.045f-p.z),max(fabsf(p.y-.55f+.012f*sstep(.3f,1.f,u))-w,(fabsf(p.x)-.020f*(1-clampf(u,0,1)*.75f))*.9f));
    ADD(h*.8f,STEEL,V(p.z,p.y,7));
    float eye=len(V(max(rr0-.026f,0.f),max(fabsf(p.y-.55f)-.050f,0.f),0))-.003f;eye=smin(eye,box(V(p.x,p.y-.55f,p.z+.040f),V(.021f,.042f,.020f),.006f),.006f); // eye and poll
    for(int s=-1;s<=1;s+=2)eye=min(eye,box(V(p.x,p.y-.43f,p.z-s*.0175f),V(.0075f,.080f,.0035f),.002f)); // langets
    ADD(eye,IRON,p);
    ADD(sph(V(p.x>0?p.x-.026f:p.x+.026f,p.y-.55f,p.z+.040f),.0055f),BRASS,p);}
  if(k==1){float y=p.y;float z0=-.16f*(1-(y/.62f)*(y/.62f))+.0f;float d=sqrtf(p.x*p.x+(p.z-z0)*(p.z-z0))-mix(.017f,.008f,fabsf(y)/.62f);ADD(max(d*.85f,fabsf(y)-.62f),WOOD,V(p.x,p.y*.15f,1));ADD(max(sqrtf(p.x*p.x+(p.z-z0)*(p.z-z0))-.022f,fabsf(y)-.06f),LEATH,p);}
  if(k==2){ADD(max(sqrtf(p.x*p.x+p.z*p.z)-.0085f,fabsf(p.y)-.36f),WOOD,V(p.x,p.y*.15f,1));float a=p.y-.36f;ADD(max((sqrtf(p.x*p.x+p.z*p.z)-.020f*(1-a/.09f))*.8f,max(-a,a-.09f)),IRON,p);for(int i=0;i<3;i++){V q=V(p.x*cosf(i*2.094f)-p.z*sinf(i*2.094f),p.y+.28f,p.x*sinf(i*2.094f)+p.z*cosf(i*2.094f));ADD(box(q-V(0,0,.022f),V(.0035f,.065f,.022f)),PLUME,p);}}
  float rr=sqrtf(p.x*p.x+p.z*p.z);
  auto haft=[&](float a,float b,float r){ADD(max(rr-r,fabsf(p.y-(a+b)*.5f)-(b-a)*.5f),WOOD,V(p.x,p.y*.15f,1));};
  // blade: width along z, thickness along x; fuller from f0 to f1 (y), half width fw, depth fd
  auto edge=[&](float L,float w0,float w1,float th,float y0,float curve,float f0=0,float f1=0,float fw=0,float fd=0){float a=clampf((p.y-y0)/(L-y0),0,1);float w=mix(w0,w1,a)*(1-sstep(.86f,1.f,a)*.95f);float z=p.z-curve*a*a;
    float d=max((fabsf(z)+fabsf(p.x)*th-w-.010f)*.33f,max(y0-p.y,p.y-L)*.9f);
    if(f1>f0){float ht=(w+.010f)/th;float Rg=(fw*fw+fd*fd)/(2*fd);float yy=clampf(p.y,f0,f1);float dd=fd*(1-sstep(f1-.12f,f1,p.y));float gr=len(V(z,fabsf(p.x)-(ht+Rg-dd),p.y-yy))-Rg;d=smax(d,-gr,.002f);}
    ADD(d,STEEL,V(z,p.y,7));};
  // grip: leather with risers; cross: block and quillons turned toward the blade; pommels
  auto grip=[&](float y0,float y1,float r,int n){float g=cone(p,V(0,y0,0),V(0,y1,0),r,r*.96f);for(int i=0;i<n;i++)g=smin(g,tor(V(p.x,p.z,p.y-mix(y0,y1,(i+.5f)/n)),r,.0038f),.004f);ADD(g,LEATH,V(p.x,p.y,5));};
  auto cross=[&](float y,float hl,float bend,float r,int m){V g(p.x,p.y,fabsf(p.z));float cg=box(g-V(0,y,0),V(r+.004f,r+.006f,.022f),.006f);V c1(0,y+bend*.2f,hl*.55f),c2(0,y+bend,hl);
    cg=smin(cg,smin(cone(g,V(0,y,.01f),c1,r,r*.86f),cone(g,c1,c2,r*.86f,r*.72f),.006f),.006f);cg=smin(cg,sph(g-c2-V(0,.002f,.003f),r*1.0f),.005f);ADD(cg,m,V(p.x,p.y,9));};
  auto wheel=[&](float y,float R,float t,int m){V q(p.x,p.y-y,p.z);float pm=len(V(max(sqrtf(q.y*q.y+q.z*q.z)-R,0.f),max(fabsf(q.x)-t,0.f),0))-.0065f;pm=smin(pm,len(V(max(sqrtf(q.y*q.y+q.z*q.z)-R*.4f,0.f),max(fabsf(q.x)-t-.006f,0.f),0))-.004f,.004f);ADD(pm,m,V(p.x,p.y,9));};
  if(k==3){haft(-.14f,.52f,.017f);grip(-.14f,.06f,.0185f,3);ADD(cone(p,V(0,-.15f,0),V(0,-.175f,0),.023f,.018f),IRON,p);ADD(tor(V(p.x,p.z,p.y-.085f),.020f,.0055f),IRON,p);
    ADD(sph(p-V(0,.585f,0),.050f),IRON,p);ADD(cone(p,V(0,.50f,0),V(0,.54f,0),.024f,.032f),IRON,p);
    for(int i=0;i<6;i++){float a=i*1.0472f;V q(p.x*cosf(a)-p.z*sinf(a),p.y-.585f,p.x*sinf(a)+p.z*cosf(a));ADD(max(fabsf(q.x)-.007f,max(fabsf(q.y)-.072f+q.z*.35f,max(-q.z,q.z-.094f)))*.85f,STEEL,q);}ADD(cone(p,V(0,.64f,0),V(0,.70f,0),.018f,.004f),IRON,p);} // mace
  if(k==4){edge(1.22f,.040f,.030f,2.6f,.10f,0,.30f,.86f,.017f,.0045f);ADD(box(p-V(0,.155f,0),V(.021f,.055f,.053f),.006f),LEATH,V(p.x,p.y,5)); // ricasso wrap
    {V g(p.x,p.y,fabsf(p.z));ADD(cone(g,V(0,.235f,.025f),V(0,.215f,.072f),.011f,.006f),BRASS,p);} // parrying lugs
    cross(.085f,.17f,.022f,.014f,BRASS);grip(-.30f,.07f,.018f,4);wheel(-.330f,.030f,.011f,BRASS);} // greatsword
  if(k==5){haft(-.62f,1.06f,.019f);float u=clampf((p.z-.03f)/.20f,0,1);float w=mix(.045f,.175f,u*u);float h=max(max(p.z-(.215f-1.2f*(p.y-1.0f)*(p.y-1.0f)),-.03f-p.z),max(fabsf(p.y-1.0f)-w,(fabsf(p.x)-.020f*(1-u*.75f))*.9f));ADD(h*.75f,STEEL,V(p.z,p.y,7));
    ADD(cone(p,V(0,1.0f,-.02f),V(0,.985f,-.16f),.030f,.005f),STEEL,p);ADD(cone(p,V(0,1.05f,0),V(0,1.36f,0),.024f,.003f),STEEL,p);ADD(max(rr-.028f,fabsf(p.y-1.0f)-.09f),IRON,p);
    for(int s=-1;s<=1;s+=2)ADD(box(V(p.x-s*.0205f,p.y-.80f,p.z),V(.0035f,.13f,.0075f),.002f),IRON,p); // langets
    ADD(cone(p,V(0,.20f,0),V(0,.215f,0),.050f,.050f),IRON,p);grip(-.40f,.10f,.020f,4);ADD(cone(p,V(0,-.62f,0),V(0,-.70f,0),.021f,.004f),IRON,p);} // poleaxe with a rondel and a butt spike
  if(k==6){haft(-.40f,.92f,.021f);float hb=box(p-V(0,.98f,0),V(.072f,.080f,.145f),.018f);ADD(hb,IRON,p);
    for(int s=-1;s<=1;s+=2){ADD(box(V(p.x,p.y-.98f,p.z-s*.118f),V(.079f,.087f,.012f),.005f),BRASS,p);for(int t=-1;t<=1;t+=2)ADD(sph(V(fabsf(p.x)-.082f,p.y-.98f-t*.045f,p.z-s*.118f),.0075f),BRASS,p);}
    ADD(max(rr-.030f,fabsf(p.y-.86f)-.05f),LEATH,p);for(int s=-1;s<=1;s+=2)ADD(box(V(p.x-s*.0225f,p.y-.80f,p.z),V(.0035f,.07f,.008f),.002f),IRON,p);grip(-.40f,-.12f,.0225f,3);} // maul with banded ends
  if(k==7){edge(.52f,.030f,.026f,2.6f,.05f,.02f);cross(.045f,.055f,.010f,.010f,IRON);grip(-.085f,.04f,.016f,2);ADD(cone(p,V(0,-.088f,0),V(0,-.105f,0),.017f,.021f),IRON,p);ADD(sph(p-V(0,-.110f,0),.018f),IRON,p);} // long knife
  if(k==8){float r=mix(.018f,.052f,sstep(-.1f,.62f,p.y));ADD((max(rr-r-(fine?.008f*noise(p*30):.003f),fabsf(p.y-.26f)-.38f))*.85f,WOOD,V(p.x,p.y*.15f,1));for(int i=0;i<7;i++){float a=i*2.4f,y=.40f+.035f*i;V d(cosf(a),0,sinf(a));ADD(cone(p,d*.03f+V(0,y,0),d*.078f+V(0,y+.01f,0),.008f,.002f),IRON,p);}
    {float gw=cone(p,V(0,-.11f,0),V(0,.05f,0),.0215f,.0225f);for(int i=0;i<3;i++)gw=smin(gw,tor(V(p.x,p.z,p.y-(-.08f+.05f*i)),.0215f,.0035f),.003f);ADD(gw,LEATH,V(p.x,p.y,5));}} // nailed club
  if(k==9){edge(.74f,.026f,.052f,2.9f,.06f,.030f,.10f,.42f,.008f,.0030f);cross(.055f,.085f,.016f,.012f,BRASS);grip(-.09f,.05f,.0165f,3);wheel(-.112f,.026f,.0095f,BRASS);} // falchion
}
static void mapHead(int id,V p,bool fine,Ctx&c){V H=(p-V(0,.02f,1.715f))*(1/1.16f);float k=1.16f;auto hn=[&](float a,float b,float d,float q){return fine?q*noise(V(H.x*a,H.y*b,H.z*d)):q*.4f;};
  V hh=rotx(H-V(0,-.012f,.066f),-.16f);
  auto scalp=[&](float g){float hr=ell(H-V(0,-.018f,.045f),V(.110f+g,.120f+g,.120f+g));float cut=H.y*.9f-H.z*.55f-.045f;return smax(hr,cut,.02f);};
  if(id==0){float hr=max(scalp(.002f),-.075f-H.z);ADD((hr-hn(60,22,22,.012f)-.004f*sinf(H.x*70))*k*.8f,HAIR,H);} // bowl
  if(id==1){float hr=max(scalp(.004f),-.02f-H.z);float l=ell(H-V(0,-.050f,-.070f),V(.122f,.088f,.165f));l=max(l,H.y-.030f);l=max(l,-.205f-H.z+.012f*sinf(H.x*60));hr=smin(hr,l,.05f);ADD((hr-hn(64,40,12,.014f))*k*.8f,HAIR,H);} // long
  if(id==2){float hr=max(scalp(-.002f),max(.035f-H.z-H.y*.2f,fabsf(H.x)-.066f));hr=smin(hr,ell(H-V(0,-.085f,.165f),V(.036f,.042f,.040f)),.03f);hr=smin(hr,cone(H,V(0,-.11f,.16f),V(0,-.175f,.02f),.026f,.010f),.03f);ADD((hr-hn(80,20,30,.010f))*k*.8f,HAIR,H);} // topknot, shaved sides
  if(id==3){float hr=max(scalp(.014f),-.055f-H.z);float cu=fine?.020f*noise(H*42)+.010f*noise(H*80):.012f;ADD((hr-cu)*k*.7f,HAIR,H);} // curls
  if(id==4){float hr=max(scalp(.001f),-.045f-H.z);float b=1e9;for(int i=0;i<6;i++)b=smin(b,ell(H-V(0,-.125f-.012f*i,-.03f-.052f*i),V(.028f-.002f*i,.024f,.036f)),.012f);hr=smin(hr,b,.02f);ADD((hr-hn(70,30,30,.009f))*k*.8f,HAIR,H);ADD(tor(H-V(0,-.19f,-.315f),.016f,.007f)*k,LEATH,H);} // braid
  if(id==5){float lh=ell(H-V(0,-.045f,-.045f),V(.110f,.085f,.115f));ADD((lh-hn(60,40,14,.012f))*k*.85f,HAIR,H);} // back of the neck, for under helmets
  if(id==10){float b=ell(H-V(0,.040f,-.078f),V(.076f,.080f,.062f));b=smax(b,H.z+.036f-fabsf(H.x)*.55f,.012f);ADD((b-hn(70,30,26,.010f))*k*.85f,HAIR,H);ADD(cone(V(fabsf(H.x),H.y,H.z),V(.008f,.126f,-.037f),V(.044f,.106f,-.052f),.010f,.007f)*k,HAIR,H);}
  if(id==11){float b=cone(H,V(0,.050f,-.070f),V(0,.085f,-.190f),.074f,.026f);b=smax(b,H.z+.030f-fabsf(H.x)*.60f,.012f);ADD((b-hn(64,30,18,.013f))*k*.85f,HAIR,H);ADD(cone(V(fabsf(H.x),H.y,H.z),V(.008f,.128f,-.036f),V(.056f,.108f,-.066f),.013f,.008f)*k,HAIR,H);}
  if(id==12){V M(fabsf(H.x),H.y,H.z);float b=ell(H-V(0,.045f,-.080f),V(.074f,.078f,.056f));b=smax(b,H.z+.034f-fabsf(H.x)*.55f,.012f);b=smin(b,cone(M,V(.026f,.085f,-.115f),V(.044f,.100f,-.235f),.026f,.011f),.02f);ADD((b-hn(70,30,30,.010f))*k*.85f,HAIR,H);ADD(cone(M,V(.008f,.128f,-.036f),V(.052f,.108f,-.062f),.012f,.007f)*k,HAIR,H);V m=M-V(.040f,.098f,-.195f);ADD(tor(m,.014f,.006f)*k,BRASS,m);} // forked, ringed
  if(id==13){V M(fabsf(H.x),H.y,H.z);float b=cone(M,V(.006f,.130f,-.034f),V(.050f,.112f,-.050f),.015f,.011f);b=smin(b,cone(M,V(.050f,.112f,-.050f),V(.078f,.086f,-.125f),.011f,.005f),.02f);ADD((b-hn(90,40,40,.006f))*k*.85f,HAIR,H);} // great moustache
  auto cap=[&](float rx,float ry,float rz,int m){V h=hh;float z=h.z;float q=ell(h,V(rx,ry,rz));q=max(q,-z-.002f);float rib=fine?.004f*(1-sstep(.0f,.012f,fabsf(h.x)))+.003f*(1-sstep(0,.010f,fabsf(h.y))):0;ADD((q-rib)*k*.9f,m,h);};
  auto rim=[&](int m,float nas){V h=hh;float R=sqrtf(h.x*h.x+(h.y*.905f)*(h.y*.905f));
    float band=len(V(max(fabsf(R-.1265f)-.0040f,0.f),max(fabsf(h.z-.005f)-.0115f,0.f),0))-.0035f;ADD(band*k*.88f,m,V(h.x,h.y,9)); // brow band
    {float a=atan2f(h.y*.905f,h.x);float ac=(floorf(a/.3927f)+.5f)*.3927f;if(nas>0&&fabsf(ac-1.5708f)<.3f)ac+=a>1.5708f?.3927f:-.3927f;V q(h.x-cosf(ac)*.1330f,h.y*.905f-sinf(ac)*.1330f,h.z-.005f);ADD((len(q)-.0062f)*k*.9f,m,V(h.x,h.y,9));} // rivets
    if(nas>0){V n=h-V(0,.1425f,-.039f);float wd=.0085f+.0055f*sstep(.03f,-.045f,n.z);float ns=box(n,V(wd,.0050f,.043f),.003f);ns=smin(ns,sph(n-V(0,.004f,.030f),.0060f),.003f);ADD(ns*k,m,V(h.x,h.y,9));} // nasal, flared at the tip, riveted
  };
  auto mail=[&](){float av=cone(V(H.x,H.y+.01f,H.z),V(0,-.005f,.03f),V(0,-.015f,-.12f),.108f,.125f);av=max(av,H.y-.030f-max(0.f,-H.z-.06f)*.9f);ADD(av*k*.85f,MAIL,V(atan2f(H.x,H.y)*.13f,H.z,0));};
  if(id==20){cap(.124f,.137f,.150f,IRON);rim(IRON,.046f);mail();V h=hh;
    {float sb=1e9f;for(int i=0;i<2;i++){float th=.7854f+i*1.5708f;float lat=fabsf(-sinf(th)*h.x+cosf(th)*h.y*.905f);sb=min(sb,lat);}float st=max(max(ell(h,V(.1285f,.1415f,.1545f)),sb-.0095f),-h.z-.0f);ADD(st*k*.9f,IRON,V(h.x,h.y,9));
     for(int i=0;i<4;i++){float th=.7854f+i*1.5708f;V q=h-V(cosf(th)*.112f,sinf(th)*.124f,.060f);ADD((len(q)-.0062f)*k*.9f,IRON,V(h.x,h.y,9));}
     ADD(cone(h,V(0,0,.140f),V(0,0,.168f),.016f,.007f)*k,IRON,V(h.x,h.y,9));}}
  if(id==21){cap(.124f,.137f,.142f,STEEL);rim(BRASS,.046f);V h=hh;for(int s=-1;s<=1;s+=2){V q=h-V(s*.112f,.030f,-.062f);ADD(box(rotz(q,s*.32f),V(.010f,.040f,.058f),.009f)*k,STEEL,q);}ADD(cone(h,V(0,-.01f,.135f),V(0,-.02f,.185f),.020f,.016f)*k,BRASS,V(h.x,h.y,9));float tl=cone(h,V(0,-.02f,.185f),V(0,-.085f,.225f),.020f,.036f);tl=smin(tl,cone(h,V(0,-.085f,.225f),V(0,-.205f,.120f),.036f,.044f),.03f);tl=smin(tl,cone(h,V(0,-.205f,.120f),V(0,-.265f,-.120f),.044f,.014f),.03f);ADD((tl-.016f*noise(V(h.x*60,h.y*26,h.z*14))-(fine?.004f*sinf(h.x*260):0))*k*.75f,PLUME,h);}
  if(id==22){V h=hh-V(0,0,.012f);float q=max(ell(h,V(.118f,.130f,.112f)),-h.z);ADD(q*k*.9f,IRON,h);float R=sqrtf(h.x*h.x+h.y*h.y*.86f);float b=max(fabsf(h.z+(R-.11f)*.42f-.004f)-.0075f,max(R-.205f,.10f-R));ADD(b*k*.7f,IRON,h);ADD(tor(V(h.x,h.y*.92f,h.z-.012f),.121f,.009f)*k*.9f,LEATH,h);
    {float RR=sqrtf(h.x*h.x+h.y*h.y*.86f);ADD((len(V(RR-.203f,h.z+(.203f-.11f)*.42f-.004f,0))-.0085f)*k*.85f,IRON,h);
     float rg=max(ell(h,V(.122f,.134f,.116f)),fabsf(h.x)-.007f);rg=max(rg,-h.z);ADD(rg*k*.9f,IRON,h);
     float a=atan2f(h.y*.93f,h.x);float ac=(floorf(a/.5236f)+.5f)*.5236f;V q(h.x-cosf(ac)*.117f,h.y*.93f-sinf(ac)*.117f,h.z-.022f);ADD((len(q)-.0060f)*k*.9f,IRON,h);}} // kettle hat
  if(id==23){float o=ell(H-V(0,-.020f,.020f),V(.132f,.142f,.158f));float q=max(o,-ell(H-V(0,.085f,-.020f),V(.092f,.120f,.112f)));float pk=cone(H,V(0,-.10f,.125f),V(0,-.21f,.085f),.045f,.014f);q=smin(q,pk,.05f);q=max(q,-ell(H-V(0,.02f,.0f),V(.106f,.122f,.128f)));float sk=cone(H,V(0,-.005f,-.10f),V(0,0,-.175f),.118f,.165f);sk=max(sk,-cone(H,V(0,.005f,-.09f),V(0,.005f,-.19f),.104f,.152f));q=smin(q,max(sk,H.z+.075f),.03f);ADD((q-(fine?.007f*noise(H*18):0))*k*.75f,CLOTH,V(H.x,H.z,3));} // hood
  if(id==24){V h=hh;float q=max(ell(h-V(0,0,.005f),V(.128f,.140f,.125f)),-h.z+.02f);ADD(q*k*.9f,LEATH,h);float f=tor(V(h.x,h.y*.90f,h.z-.004f),.126f,.038f);ADD((f-(fine?.014f*noise(H*40)+.010f*noise(H*85):.010f))*k*.75f,FUR,h);} // fur cap
  if(id==25){V h=H-V(0,-.002f,.020f);float R=sqrtf(h.x*h.x+h.y*h.y*.82f);float q=max(R-.128f-.010f*(1-fabsf(h.y)*3),max(h.z-.075f,-.150f-h.z));float d=max(ell(h-V(0,0,.070f),V(.130f,.142f,.085f)),-h.z+.070f);q=min(q,d);float sl=max(fabsf(h.z-.006f)-.0085f,max(.02f-h.y,fabsf(fabsf(h.x)-.048f)-.036f));q=max(q,-sl);bool dk=fabsf(h.z-.006f)<.009f&&h.y>.03f&&fabsf(fabsf(h.x)-.048f)<.037f;q=max(q,-(R-.112f>0?1.f:0.f)*0-1.f);ADD(q*k*.85f,STEEL,h);(void)dk;float cr=min(box(h-V(0,.140f,-.030f),V(.010f,.010f,.110f),.004f),box(h-V(0,.130f,.028f),V(.100f,.016f,.007f),.003f));ADD(cr*k*.9f,BRASS,h);for(int i=0;i<6;i++){V o=h-V((i%2?-1:1)*(.035f+.018f*(i/2)),.128f-.01f*(i/2),-.065f-.012f*(i%3));ADD((len(o)-.0065f)*k,DARK,o);}} // great helm
  if(id==26){cap(.126f,.139f,.150f,IRON);V h=hh;float pe=ell(h-V(0,-.03f,.060f),V(.146f,.175f,.120f));pe=max(pe,-(h.z+.005f-.35f*max(0.f,-h.y)));float sn=cone(h,V(0,.095f,.125f),V(0,.205f,.070f),.062f,.034f);pe=smin(pe,sn,.05f);for(int s=-1;s<=1;s+=2)pe=smin(pe,cone(h,V(s*.062f,-.02f,.155f),V(s*.080f,-.045f,.238f),.030f,.009f),.02f);float tl=cone(h,V(0,-.14f,.05f),V(0,-.19f,-.24f),.110f,.135f);tl=max(tl,h.y+.085f);pe=smin(pe,tl,.06f);ADD((pe-(fine?.013f*noise(H*36)+.008f*noise(V(H.x*80,H.y*80,H.z*30)):.008f))*k*.7f,FUR,h);ADD(sph(h-V(0,.222f,.078f),.017f)*k,DARK,h);for(int s=-1;s<=1;s+=2){ADD(sph(h-V(s*.044f,.135f,.135f),.011f)*k,BRASS,h);V t=h-V(s*.030f,.195f,.044f);ADD(cone(t,V(0,0,.006f),V(0,.004f,-.030f),.007f,.002f)*k,STEEL,t);}} // wolf pelt
  if(id==27){cap(.124f,.137f,.146f,STEEL);rim(BRASS,.0f);V h=hh;float cr=max(fabsf(h.x)-.0085f-(fine?.002f*sinf(h.y*160):0),max(len(V(0,h.y+.02f,h.z-.05f))-.205f,.135f-len(V(0,h.y+.02f,h.z-.05f))));cr=max(cr,-h.z+.06f-.4f*h.y);ADD(cr*k*.8f,PLUME,h);V M(fabsf(h.x),h.y,h.z);float g=max(fabsf(ell(M-V(.045f,.110f,-.030f),V(.042f,.040f,.032f)))-.006f,-(M.y-.110f));ADD(g*k*.8f,BRASS,h);mail();} // fan crest, goggled
}
#include "extra.inc"
struct Scene{int kind;Man man;int prop;float t;};
static inline void mapAll(const Scene&s,V p,bool fine,Ctx&c){if(s.kind==0)mapMan(s.man,p,fine,c);else if(s.kind==1)mapCastle(p,fine,c);else if(s.kind==3)mapGear(s.prop,p,fine,c);else if(s.kind==4)mapHead(s.prop,p,fine,c);else if(s.kind==5)mapExtra(s.prop,p,fine,c);else mapProp(s.prop,s.t,p,fine,c);}
static inline float dist(const Scene&s,V p,bool fine){Ctx c{1e9f,0,V()};mapAll(s,p,fine,c);return c.d;}

// detail value 0..255 per material, in local coordinates
static bool chunky=false;
static int detail(int m,V q,V p){auto B=[&](float x){return (int)(clampf(x,0,1)*255);};
  switch(m){
    case SHIELD:{ // bits 0-1: our mark / their mark, bit 2: scratch, rest noise
      float u=q.x,v=q.y;float au=fabsf(u);if(chunky){bool a=(au<.030f&&v>-.22f&&v<.26f)||(v>-.12f&&v<.16f&&fabsf(au-(v+.12f)*.9f)<.034f);float r=sqrtf(u*u+v*v);bool b=fabsf(r-.18f)<.036f;return (a?1:0)|(b?2:0)|(14<<3);}bool a=au<.017f&&v>-.22f&&v<.24f;for(int i=0;i<3;i++){float v0=-.15f+.12f*i,ln=.20f-.045f*i;float x=(v-v0)*.95f;if(v>v0&&v<v0+ln&&fabsf(au-x)<.021f)a=true;}
      float r=sqrtf(u*u+v*v);bool b=fabsf(r-.175f)<.021f;float an=fmodf(atan2f(v,u)/.785398f+16.5f,1.f)-.5f;if(r<.29f&&r>.10f&&fabsf(an)*.785f*r<.018f)b=true;
      bool s=false;for(int i=0;i<7;i++){float h1=hash(i,1,9)*.5f-.25f,h2=hash(i,2,9)*.6f-.3f,an2=hash(i,3,9)*3.1f,L=.05f+.08f*hash(i,4,9);float du=u-h1,dv=v-h2;float al=du*cosf(an2)+dv*sinf(an2),ac=-du*sinf(an2)+dv*cosf(an2);if(fabsf(al)<L&&fabsf(ac)<.0055f*(1-fabsf(al)/L)+.0012f)s=true;}
      int n=(int)(clampf(fbm(V(u*9,v*9,3)),0,1)*31);return (a?1:0)|(b?2:0)|(s?4:0)|(n<<3);}
    case BANNER:{float u=q.x,v=q.y;if(q.z>4)return ((q.x>3.5f)?4:0)|((int)(fbm(p*2)*31)<<3);float au=fabsf(u);v*=.9f;bool a=au<.05f&&v>-.34f&&v<.34f;for(int i=0;i<3;i++){float v0=-.24f+.18f*i,ln=.30f-.06f*i;float x=(v-v0)*.95f;if(v>v0&&v<v0+ln&&fabsf(au-x)<.05f)a=true;}float r=sqrtf(u*u+v*v);bool b=fabsf(r-.24f)<.045f;float an=fmodf(atan2f(v,u)/.785398f+16.5f,1.f)-.5f;if(r<.40f&&r>.10f&&fabsf(an)*.785f*r<.032f)b=true;int n=(int)(clampf(fbm(p*3),0,1)*31);return (a?1:0)|(b?2:0)|(n<<3);}
    case MAIL:{float u=q.x*95,v=q.y*95;float r=floorf(v);float x=u+(((int)r)&1?.5f:0);float fx=x-floorf(x)-.5f,fy=v-r-.5f;float d=fabsf(sqrtf(fx*fx+fy*fy)-.34f);return B(.25f+.75f*(1-sstep(.05f,.24f,d)));}
    case LINEN:case CLOTH:case CLOAK:case TROUS:case BARK:return B(fbm(p*7)*.7f+.3f*noise(V(p.x*70,p.y*70,p.z*22)));
    case WRAP:return B(.5f+.5f*sinf((q.y*.43f+q.x*.25f)*70*2)*.6f);
    case WOOD:{float b=q.z==0?hash((int)floorf((q.x+1)/.085f),3,1):.5f;return B(.35f*b+.65f*fbm(V(q.x*60,q.y*6,b*9)));}
    case STONE:{float tn;float e=brick(q.x,q.y,&tn);float mo=1-sstep(.0f,.045f,e);return B((.25f+.55f*tn+.3f*(fbm(p*1.6f)-.5f))*(1-.65f*mo));}
    case SLATE:{float r=floorf(q.y*2.6f);return B(.2f+.6f*hash((int)floorf(q.x*1.7f+(((int)r)&1?.5f:0)+90),(int)r,3)+.25f*(fbm(p*2)-.4f));}
    case THATCH:return B(fbm(V(q.x*11,q.y*1.6f,2)));
    case PLANK:{float b=floorf(q.x/.24f);float f=q.x/.24f-b;return B((.35f+.35f*hash((int)b,4,4)+.3f*fbm(V(q.x*12,q.y*1.2f,b)))*(f<.10f?.35f:1));}
    case HAIR:case FUR:case PLUME:return B(.5f*noise(V(p.x*90,p.y*90,p.z*28))+.5f*noise(p*30));
    case LEAF:return B(.6f*noise(p*9)+.4f*noise(p*2));
    case STEEL:case IRON:return B(.45f+.4f*(fbm(p*16)-.4f)+(hash((int)(p.x*300+p.z*90),(int)(p.z*60),2)>.93f?-.22f:0));
    case EYE:{float r=sqrtf(q.x*q.x+q.y*q.y);return q.z>1.5f?230:(r<.0075f?20:200);}
    case ROCK:return B(fbm(p*1.8f));
    default:return B(fbm(p*10));}
}
struct Px{uint8_t mat,det;int8_t nx,ny,nz;uint8_t dif,ao,spec;float depth;uint8_t gsh,pad[3];};
static Scene mk(int kind,int a,int b,float t){Scene s;s.kind=kind;s.prop=a;s.t=t;if(kind==0)s.man=build(a,b,t);return s;}
extern "C" {
int pxsize(){return sizeof(Px);}
// kind 0 man(a=stage,b=anim,t) 1 castle 2 prop(a) ; ang heading in radians, forward = (cos,sin) with y away from viewer
void render(int kind,int a,int b,float t,float ang,float S,int W,int H,float cx,float cy,int y0,int y1,Px*out){
  Scene sc=mk(kind,a,b,t);const float el=.5235988f;float ce=cosf(el),se=sinf(el);float rot=kind==0?ang-1.5707963f:ang;
  auto toObj=[&](V v){return rotz(v,-rot);};V F=toObj(V(0,ce,-se)),R=toObj(V(1,0,0)),U=toObj(V(0,se,ce));V L0=norm(V(-.60f,-.60f,.74f));V L=toObj(L0);
  float big=kind==1?60:kind==2?14:4.5f;float eps=.5f/S;float ms=kind==1?26:kind==2?8:2.6f;V Hv=norm(L-F);
  for(int y=y0;y<y1;y++)for(int x=0;x<W;x++){Px&o=out[(size_t)y*W+x];memset(&o,0,sizeof(Px));
    float sx=(x+.5f-cx)/S,sy=(cy-y-.5f)/S;V ro=R*sx+U*sy-F*big;float tt=0;bool hit=false;float tg=-dot(ro,V(0,0,1))/F.z; // ground
    for(int i=0;i<220;i++){V p=ro+F*tt;float d=dist(sc,p,false);if(d<eps*.6f){hit=true;break;}tt+=d*.86f;if(tt>tg+.02f)break;}
    if(!hit||tt>tg+.02f){ // ground shadow
      V g=ro+F*tg;float s=1,q=kind==0?.02f:.1f;for(int i=0;i<60&&q<ms;i++){V p=g+L*q;float d=dist(sc,p,false);s=min(s,(d+.004f)*(kind==0?14.f:8.f)/q);if(d<eps*.5f){s=0;break;}q+=clampf(d*.9f,kind==0?.012f:.06f,kind==0?.25f:2.f);}
      float ao=1;{V u(0,0,1);float k=kind==0?.10f:.5f;float d=dist(sc,g+u*k,false);ao=clampf(d/k,0,1);}
      float v=clampf(1-min(max(s,0.f),1.f),0,1);v=max(v,(1-ao)*.55f);o.gsh=(uint8_t)(v*255);continue;}
    V p=ro+F*tt;Ctx c{1e9f,0,V()};mapAll(sc,p,true,c);o.mat=c.m;o.det=detail(c.m,c.q,p);
    float e=max(eps*.8f,kind==0?.0025f:.015f);V n(0,0,0);{const V k[4]={V(1,-1,-1),V(-1,-1,1),V(-1,1,-1),V(1,1,1)};for(int i=0;i<4;i++)n=n+k[i]*dist(sc,p+k[i]*e,true);}n=norm(n);
    if(dot(n,F)>0)n=norm(n-F*(1.02f*dot(n,F)));
    float nl=dot(n,L);float s=1;if(nl>0){float q=kind==0?.015f:.07f;V pp=p+n*(kind==0?.006f:.03f);for(int i=0;i<48&&q<ms;i++){float d=dist(sc,pp+L*q,false);s=min(s,(d+.002f)*(kind==0?16.f:10.f)/q);if(d<eps*.4f){s=0;break;}q+=clampf(d*.9f,kind==0?.012f:.06f,kind==0?.25f:2.f);}}
    float ao=0,w=1,k=kind==0?.035f:.28f;for(int i=1;i<=4;i++){float h=k*i;ao+=w*(h-min(dist(sc,p+n*h,false),h))/h;w*=.72f;}ao=clampf(1-ao*.42f,0,1);ao*=mix(1.f,clampf(p.z*(kind==0?2.4f:.5f)+.55f,0,1),.5f);
    float sp=powf(max(0.f,dot(n,Hv)),28.f)*max(0.f,s);
    V nc=rotz(n,rot);o.nx=nc.x*127;o.ny=nc.y*127;o.nz=nc.z*127;o.dif=(uint8_t)(clampf(nl,0,1)*clampf(s,0,1)*255);o.ao=(uint8_t)(ao*255);o.spec=(uint8_t)(clampf(sp,0,1)*255);o.depth=tt;}
}
// voxel layers: out[nz][ny][nx][4] = mat, det, shade, filled
void slices(int kind,int a,int b,float t,float vox,int nx,int ny,int nz,int z0,int z1,uint8_t*out){chunky=true;Scene sc=mk(kind,a,b,t);
  V L=norm(V(-.3f,.2f,.9f));
  for(int z=z0;z<z1;z++)for(int y=0;y<ny;y++)for(int x=0;x<nx;x++){uint8_t*o=out+(((size_t)z*ny+y)*nx+x)*4;o[0]=o[1]=o[2]=o[3]=0;V p((x+.5f-nx*.5f)*vox,(ny*.5f-y-.5f)*vox,(z+.5f)*vox);
    Ctx c{1e9f,0,V()};mapAll(sc,p,false,c);bool thin=(c.m==STEEL&&c.q.z==7)||(c.m==WOOD&&c.q.z==1&&kind==0);if(c.d>vox*(thin?.62f:.42f))continue;if(c.d<-vox*1.9f&&kind!=0){o[0]=c.m;o[3]=1;continue;}
    // snap to surface for colour
    float e=vox*.5f;V n;{const V k[4]={V(1,-1,-1),V(-1,-1,1),V(-1,1,-1),V(1,1,1)};n=V(0,0,0);for(int i=0;i<4;i++)n=n+k[i]*dist(sc,p+k[i]*e,false);}n=norm(n);V ps=p-n*c.d;
    float ao=0;for(int i=1;i<=3;i++){float h=vox*1.6f*i;ao+=(h-min(dist(sc,ps+n*h,false),h))/h*(1.f/i);}ao=clampf(1-ao*.45f,0,1);
    float sh=kind==0?.62f+.26f*max(n.z,0.f)+.10f*min(n.z,0.f)+.08f*clampf(p.z/1.8f,0,1):.52f+.28f*n.z+.15f*dot(n,L);o[0]=c.m;o[1]=detail(c.m,c.q,ps);o[2]=(uint8_t)(clampf(sh*(kind==0?.72f+.28f*ao:.45f+.55f*ao),0,1)*255);o[3]=255;}
}

void bare(int v){gBare=v;}
// distance at a list of points (sparse fine grids)
void pts(int kind,int a,int b,int part,int mat,int n,const float*P,float*out){gNoScar=1;Scene sc=mk(kind,a,b,0);sP=part;sM=mat;xM=-1;
  for(int i=0;i<n;i++){Ctx c{1e9f,0,V()};gP=-1;mapAll(sc,V(P[i*3],P[i*3+1],P[i*3+2]),true,c);out[i]=min(c.d,9.f);}sP=sM=-1;}
void field(int kind,int a,int b,int part,int mat,float x0,float y0,float z0,float h,int nx,int ny,int nz,int k0,int k1,float*out){gNoScar=1;Scene sc=mk(kind,a,b,0);sP=part;sM=mat;xM=-1;
  for(int k=k0;k<k1;k++)for(int j=0;j<ny;j++)for(int i=0;i<nx;i++){Ctx c{1e9f,0,V()};gP=-1;mapAll(sc,V(x0+i*h,y0+j*h,z0+k*h),true,c);out[((size_t)k*ny+j)*nx+i]=min(c.d,9.f);}sP=sM=-1;}
// per vertex: normal3, q3, ao, depth inside the other materials of the part
void verts(int kind,int a,int b,int part,int mat,float aoh,int n,const float*P,float*O){gNoScar=1;Scene sc=mk(kind,a,b,0);
  for(int i=0;i<n;i++){V p(P[i*3],P[i*3+1],P[i*3+2]);float*o=O+i*8;sP=part;sM=mat;xM=-1;Ctx c{1e9f,0,V()};mapAll(sc,p,true,c);const V k[4]={V(1,-1,-1),V(-1,-1,1),V(-1,1,-1),V(1,1,1)};V nn;float e=kind==1?.03f:kind==2?.05f:.004f;for(int j=0;j<4;j++)nn=nn+k[j]*dist(sc,p+k[j]*e,true);nn=norm(nn);
    sM=-1;xM=mat;Ctx c2{1e9f,0,V()};mapAll(sc,p,true,c2);xM=-1;sP=part>=0&&part!=13&&part!=14?100:part;float ao=0,w=1;for(int j=1;j<=4;j++){float hh=aoh*j;ao+=w*(hh-min(dist(sc,p+nn*(hh+.004f),false),hh))/hh;w*=.72f;}sP=-1;
    o[0]=nn.x;o[1]=nn.y;o[2]=nn.z;o[3]=c.q.x;o[4]=c.q.y;o[5]=c.q.z;o[6]=clampf(1-ao*.42f,0,1);o[7]=c2.d;}}
}
