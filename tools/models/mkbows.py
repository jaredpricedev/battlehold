"""Bow, crossbow, bolts, strings, quiver, slung bow: built by hand as bent tubes. Merges into men.json."""
from mesh import *
import math
M=MATS
def nrmz(v): return v/(np.linalg.norm(v)+1e-9)
def tubeP(P,R,seg,mat,ref=(0,0,1),flat=1.0,cap=True,part=0,ao=.95):
    P=np.array(P,'f4');R=np.broadcast_to(np.array(R,'f4'),(len(P),));V=[];T=[];N=[]
    for i,p in enumerate(P):
        t=nrmz(P[min(i+1,len(P)-1)]-P[max(i-1,0)]);a=nrmz(np.cross(t,np.array(ref,'f4')));
        if np.linalg.norm(np.cross(t,np.array(ref,'f4')))<.1: a=nrmz(np.cross(t,np.array((1,0,0),'f4')))
        b=np.cross(t,a)
        for k in range(seg):
            q=k/seg*2*math.pi;d=a*math.cos(q)+b*math.sin(q)*flat;V.append(p+d*R[i]);N.append(nrmz(a*math.cos(q)*flat+b*math.sin(q)))
    n=len(P)
    for i in range(n-1):
        for k in range(seg): j=(k+1)%seg;a,b,c,d=i*seg+k,i*seg+j,(i+1)*seg+k,(i+1)*seg+j;T+=[(a,b,c),(b,d,c)]
    if cap:
        for i,s in ((0,-1),(n-1,1)):
            c=len(V);V.append(P[i]);N.append(nrmz(P[i]-P[i-s]) if n>1 else (0,0,1))
            for k in range(seg): j=(k+1)%seg;T.append((c,i*seg+k,i*seg+j) if s>0 else (c,i*seg+j,i*seg+k))
    V=np.array(V,'f4');T=np.array(T,'i4');N=np.array(N,'f4');f=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]);fl=(f*N[T].sum(1)).sum(1)<0;T[fl]=T[fl][:,::-1]
    O=np.zeros((len(V),8),'f4');O[:,:3]=N;O[:,6]=ao;O[:,3]=V[:,0];O[:,4]=V[:,2]*.15;O[:,5]=1;return V,T,O,mat,part
def boxP(c,h,mat,part=0,rot=None,ao=.95):
    c=np.array(c,'f4');h=np.array(h,'f4');V=[];T=[];N=[]
    for ax in range(3):
        for s in (-1,1):
            u,v=[(1,2),(2,0),(0,1)][ax];b=len(V)
            for q,w in ((-1,-1),(1,-1),(1,1),(-1,1)):
                p=np.zeros(3);p[ax]=s*h[ax];p[u]=q*h[u];p[v]=w*h[v];n=np.zeros(3);n[ax]=s;V.append(p);N.append(n)
            T+=[(b,b+1,b+2),(b,b+2,b+3)] if s>0 else [(b,b+2,b+1),(b,b+3,b+2)]
    V=np.array(V,'f4');N=np.array(N,'f4')
    if rot is not None: V=V@np.array(rot,'f4').T;N=N@np.array(rot,'f4').T
    V=V+c;O=np.zeros((len(V),8),'f4');O[:,:3]=N;O[:,6]=ao;O[:,3]=V[:,0];O[:,4]=V[:,1]*.15;O[:,5]=1;return V.astype('f4'),np.array(T,'i4'),O,mat,part
out=json.load(open('men.json'))
def put(name,near,far): out[name+'_near']=pack(near,2.5);out[name+'_far']=pack(far,2.5);print(name,out[name+'_near']['t']//3,out[name+'_far']['t']//3)
# longbow. x side, y toward the target, z up; hand at the origin
by=lambda u:.02-.20*u*u+.085*max(0,abs(u)-.72)/.28*(1 if abs(u)>.72 else 0)
def bow(n,seg):
    us=np.linspace(-1,1,n);P=[(0,by(u),u*.80) for u in us];R=[.0185-.0105*abs(u)**1.4 for u in us]
    return [tubeP(P,R,seg,M['WOOD'],ref=(1,0,0),flat=.82)]
put('w_bow',bow(33,8)+[tubeP([(0,.02,-.075),(0,.021,0),(0,.02,.075)],.0245,8,M['LEATH'],ref=(1,0,0)),tubeP([(0,by(.93),.744),(0,by(1),.83)],[.0135,.006],6,M['BRASS'],ref=(1,0,0)),tubeP([(0,by(.93),-.744),(0,by(1),-.83)],[.0135,.006],6,M['BRASS'],ref=(1,0,0))],bow(9,4))
# crossbow. y along the stock, x sideways (the bow arms), z up; trigger at the origin
def prod(n,seg): us=np.linspace(-1,1,n);return tubeP([(u*.40,.50-.11*u*u,.012) for u in us],[.021-.010*abs(u)**1.3 for u in us],seg,M['IRON'],ref=(0,0,1),flat=1.35)
stock=[tubeP([(0,-.34,-.055),(0,-.20,-.030),(0,-.05,0),(0,.18,.004),(0,.50,.004)],[.036,.030,.027,.026,.028],8,M['WOOD'],ref=(1,0,0),flat=1.15)]
st=[(math.sin(a)*.062,.525+.075*(1-math.cos(a)),.004) for a in np.linspace(-.45,2*math.pi+.45-math.pi*.0,1)]
loop=[(.052*math.sin(a),.600-.068*math.cos(a),.004) for a in np.linspace(.42,2*math.pi-.42,14)]
near=stock+[prod(21,7),tubeP(loop,.0085,6,M['IRON'],ref=(0,0,1)),boxP((0,.50,.004),(.034,.030,.034),M['LEATH']),boxP((0,.12,.032),(.013,.020,.010),M['BRASS']),tubeP([(0,-.01,-.02),(0,-.07,-.075),(0,-.15,-.085)],[.008,.008,.006],5,M['IRON'],ref=(1,0,0)),boxP((0,-.345,-.055),(.030,.014,.052),M['BRASS'])]
put('w_xbow',near,[tubeP([(0,-.34,-.05),(0,.50,.004)],.030,4,M['WOOD'],ref=(1,0,0)),prod(5,4)])
def fletch(y,r,h): return [boxP((0,y,h/2+.004),(.002,r,h/2),M['PLUME']),boxP((h/2*.87,y,-h/4),(h/2*.87,r,.002),M['PLUME']),boxP((-h/2*.87,y,-h/4),(h/2*.87,r,.002),M['PLUME'])]
put('arrow_bolt',[tubeP([(0,-.17,0),(0,.15,0)],.0095,6,M['WOOD'],ref=(1,0,0)),tubeP([(0,.14,0),(0,.16,0),(0,.23,0)],[.012,.018,.002],6,M['IRON'],ref=(1,0,0))]+fletch(-.115,.045,.030),[tubeP([(0,-.17,0),(0,.23,0)],.011,3,M['WOOD'],ref=(1,0,0))]+fletch(-.115,.045,.034)[:2])
put('arrow_cord',[tubeP([(0,0,0),(0,1,0)],.0042,4,M['PLUME'],ref=(1,0,0),cap=False)],[tubeP([(0,0,0),(0,1,0)],.0060,3,M['PLUME'],ref=(1,0,0),cap=False)])
# worn pieces, in bind space (hips at z=1): quiver over the right shoulder, bolt case on the hip, slung bow and crossbow
a,b=np.array((-.10,-.205,1.06)),np.array((.135,-.225,1.50));d=nrmz(b-a);q=[tubeP([a,a+d*.03,b-d*.02,b],[.044,.052,.060,.064],9,M['LEATH'],ref=(0,1,0),part=1),tubeP([b-d*.035,b-d*.005],.069,9,M['BRASS'],ref=(0,1,0),part=1),tubeP([a+d*.10,a+d*.125],.060,9,M['BRASS'],ref=(0,1,0),part=1)]
rg=np.random.default_rng(3);ar=[]
for i in range(6):
    o=np.array((rg.uniform(-.028,.028),rg.uniform(-.028,.028),0));e=b+o;h=e+d*rg.uniform(.16,.24);ar.append(tubeP([e-d*.05,h],.006,4,M['WOOD'],ref=(0,1,0),part=1))
    u=nrmz(np.cross(d,(0,1,0)));w=np.cross(d,u);g=rg.uniform(0,3.1)
    for k in range(2):
        s=(u*math.cos(g+k*1.57)+w*math.sin(g+k*1.57));R=np.stack([s,d,np.cross(s,d)],-1);ar.append(boxP(h-d*.045,(.024,.042,.002),M['PLUME'],1,R))
strap=tubeP([(.10,-.17,1.46),(.17,-.06,1.51),(.12,.12,1.44),(0,.178,1.28),(-.13,.15,1.12),(-.20,.0,1.05),(-.14,-.165,1.08)],.014,5,M['LEATH'],ref=(0,0,1),flat=1.6,part=1)
put('x_qback',q+ar+[strap],[tubeP([a,b],.060,5,M['LEATH'],ref=(0,1,0),part=1),tubeP([b,b+d*.19],[.034,.040],4,M['PLUME'],ref=(0,1,0),part=1)])
a,b=np.array((.215,-.02,.70)),np.array((.205,.01,.98));d=nrmz(b-a);cs=[tubeP([a,b],[.040,.052],8,M['LEATH'],ref=(0,1,0),flat=1.35,part=1),tubeP([b-d*.04,b-d*.012],.057,8,M['BRASS'],ref=(0,1,0),flat=1.3,part=1)]
for i in range(5): e=b+np.array((rg.uniform(-.025,.025),rg.uniform(-.04,.04),0));cs+=[tubeP([e-d*.03,e+d*.055],.007,4,M['WOOD'],ref=(0,1,0),part=1),boxP(e+d*.035,(.016,.002,.024),M['PLUME'],1)]
put('x_case',cs,[tubeP([a,b],.050,4,M['LEATH'],ref=(0,1,0),part=1)])
R=lambda u:(u*.80*.55,-.215-(by(u)-.02)*.25-.02,1.27+u*.80*.83)
us=np.linspace(-1,1,17);put('x_slung',[tubeP([R(u) for u in us],[.0185-.0105*abs(u)**1.4 for u in us],6,M['WOOD'],ref=(0,1,0),part=1),tubeP([R(-1),R(1)],.004,3,M['PLUME'],ref=(0,1,0),part=1)],[tubeP([R(-1),R(0),R(1)],[.008,.018,.008],3,M['WOOD'],ref=(0,1,0),part=1)])
X=lambda x,y:(x*.80+y*.60,-.235,1.27-x*.60+y*.80);us=np.linspace(-1,1,11)
put('x_slungx',[tubeP([X(0,-.34),X(0,.50)],.030,7,M['WOOD'],ref=(0,1,0),part=1),tubeP([X(u*.40,.50-.11*u*u) for u in us],[.021-.010*abs(u)**1.3 for u in us],6,M['IRON'],ref=(0,1,0),part=1)],[tubeP([X(0,-.34),X(0,.50)],.030,3,M['WOOD'],ref=(0,1,0),part=1),tubeP([X(-.4,.39),X(0,.5),X(.4,.39)],.016,3,M['IRON'],ref=(0,1,0),part=1)])
json.dump(out,open('men.json','w'));json.dump(out,open('out/men.json','w'));print(os.path.getsize('men.json')/1e6)
