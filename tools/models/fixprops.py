from mesh import *
import math
w=json.load(open('world.json'))
def part(V,T,m,q=None,ao=.95,flip=False):
    V=np.array(V,'f4');T=np.array(T,'i4');n=np.zeros_like(V);f=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]])
    for k in range(3): np.add.at(n,T[:,k],f)
    n/=np.linalg.norm(n,axis=1)[:,None]+1e-9
    if flip: n=-n
    O=np.zeros((len(V),8),'f4');O[:,:3]=n;O[:,6]=ao
    if q is not None:O[:,3:6]=q
    return V,T,O,m,0
def tube(prof,seg,sc=0):
    V=[];T=[]
    for z,r in prof:
        for i in range(seg):
            a=i/seg*2*math.pi;k=r*(1+sc*math.cos(a*12)*(1 if 1.2<z<1.7 else .25));V.append((k*math.cos(a),k*math.sin(a),z))
    for k in range(len(prof)-1):
        for i in range(seg): j=(i+1)%seg;a,b,c,d=k*seg+i,k*seg+j,k*seg+seg+i,k*seg+seg+j;T+=[(a,b,c),(b,d,c)]
    return V,T
def cloth(side):
    V=[];T=[];Q=[];nx,ny=12,6
    for j in range(ny+1):
        for i in range(nx+1):
            u=i/nx;v=j/ny;L=1.35-.42*(1-abs(v-.5)*2)*(1 if True else 0)
            x=u*L;V.append((x,side*.008,3.80-1.25*(1-v)));Q.append((x/1.35-.5,v-.5,0))
    for j in range(ny):
        for i in range(nx): a=j*(nx+1)+i;T+=[(a,a+1,a+nx+1),(a+1,a+nx+2,a+nx+1)] if side<0 else [(a,a+nx+1,a+1),(a+1,a+nx+1,a+nx+2)]
    return part(V,T,24,np.array(Q,'f4'))
w['flag']=pack([cloth(-1),cloth(1),part(*tube([(0,.045),(3.95,.034)],8),6),part(*tube([(3.93,.01),(3.97,.06),(4.03,.06),(4.07,.005)],8),13)],10)
w['tent']=pack([part(*tube([(0,1.82),(.7,1.76),(1.44,1.72),(1.38,2.02),(1.56,1.96),(1.9,1.44),(2.3,.98),(2.8,.50),(3.25,.06)],48,.035),24),part(*tube([(3.1,.05),(3.95,.03)],6),6)],10)
rg=np.random.default_rng(4);V=[(0,0,.014)];T=[];n=22
for i in range(n): a=i/n*2*math.pi;r=.16*(.55+.9*rg.random()**1.6);V.append((r*math.cos(a),r*math.sin(a),.012))
for i in range(n): T.append((0,1+i,1+(i+1)%n))
for q in range(5):
    a=rg.random()*6.28;d=.2+.12*rg.random();r=.012+.022*rg.random();b=len(V);V.append((d*math.cos(a),d*math.sin(a),.013))
    for i in range(7): t=i/7*6.283;V.append((d*math.cos(a)+r*math.cos(t),d*math.sin(a)+r*math.sin(t),.012))
    for i in range(7): T.append((b,b+1+i,b+1+(i+1)%7))
w['blot']=pack([part(V,T,29)],10)
json.dump(w,open('world.json','w'));json.dump(w,open('out/world.json','w'));print(w['flag']['t']//3,w['tent']['t']//3)
