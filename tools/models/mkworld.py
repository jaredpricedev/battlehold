from mesh import *
out={};t0=time.time()
def obj(name,k,a,lo,hi,h,coarse,mats,tri,scale,aoh,cull=.02):
    l=[];S=[]
    for m in mats:
        r=surf(k,a,0,-1,m,lo,hi,h,coarse)
        if r is not None and len(r[1])>4: S.append((m,r))
    ar=[np.linalg.norm(np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]),axis=1).sum()**.85 for _,(v,t) in S];tot=sum(ar)
    for (m,(v,t)),x in zip(S,ar):
        r=finish(k,a,0,-1,m,v,t,max(tri*x/tot,60),aoh,cull)
        if r: l.append((*r,m,0))
    out[name]=pack(l,scale);print(name,out[name]['t']//3,int(time.time()-t0),flush=True)
obj('castle',1,0,(-16.6,-14.6,-.15),(16.6,13.6,19),.085,.4,(6,13,17,18,19,20,21,24),62000,20,.28)
obj('tree',2,0,(-3.2,-3.2,-.1),(3.2,3.2,6.4),.09,.3,(22,23),1500,10,.3)
obj('pine',2,1,(-2,-2,-.1),(2,2,8.4),.09,.3,(22,23),1300,10,.3)
obj('rock',2,2,(-1.2,-1.2,-.1),(1.4,1.2,1),.05,.2,(26,),160,10,.2)
obj('bush',2,3,(-1.2,-1.2,-.1),(1.4,1.2,1.2),.05,.2,(22,),260,10,.2)
obj('tent',2,5,(-2.6,-2.6,-.1),(2.6,2.6,4),.05,.2,(6,24),700,10,.3)
obj('flag',2,4,(-.3,-.5,-.05),(1.8,.5,4.1),.025,.1,(6,13,24),420,10,.15,.01)

# flag: cloth from the model, pole made by hand
import math
l=[]
for m in (13,24):
    r=surf(2,4,0,-1,m,(-.3,-.5,-.05),(1.8,.5,4.1),.025,.1);r=finish(2,4,0,-1,m,r[0],r[1],60 if m==13 else 260,.15,.5);l.append((*r,m,0))
n=8;V=[];T=[]
for z,rad in ((0,.045),(3.95,.034)):
    for i in range(n): a=i/n*2*math.pi;V.append((rad*math.cos(a),rad*math.sin(a),z))
for i in range(n): j=(i+1)%n;T+=[(i,j,n+i),(j,n+j,n+i)]
V=np.array(V,'f4');O=np.zeros((len(V),8),'f4');O[:,:2]=V[:,:2]/np.linalg.norm(V[:,:2],axis=1)[:,None];O[:,6]=.95;l.append((V,np.array(T,'i4'),O,6,0));out['flag']=pack(l,10)
json.dump(out,open('world.json','w'));print('size',os.path.getsize('world.json')/1e6)
