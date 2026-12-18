import ctypes as C,numpy as np,time,json,base64,sys,os
from skimage.measure import marching_cubes
import fast_simplification as fs
from concurrent.futures import ThreadPoolExecutor
L=C.CDLL('./model.so');f=C.c_float;I=C.c_int
L.field.argtypes=[I]*5+[f]*4+[I]*5+[C.c_void_p];L.verts.argtypes=[I]*5+[f,I,C.c_void_p,C.c_void_p]
def field(k,a,b,part,mat,o,h,n):
    out=np.zeros((n[2],n[1],n[0]),'f4')
    with ThreadPoolExecutor(2) as ex: list(ex.map(lambda z:L.field(k,a,b,part,mat,o[0],o[1],o[2],h,n[0],n[1],n[2],z,z+1,out.ctypes.data),range(n[2])))
    return out
def surf(k,a,b,part,mat,lo,hi,h,coarse):
    lo=np.array(lo,'f4');hi=np.array(hi,'f4');n=np.ceil((hi-lo)/coarse).astype(int)+1
    d=field(k,a,b,part,mat,lo,coarse,n);w=np.argwhere(d<coarse*1.1)
    if len(w)==0: return None
    mn=lo+(w.min(0)[::-1]-1.5)*coarse;mx=lo+(w.max(0)[::-1]+1.5)*coarse;n=np.ceil((mx-mn)/h).astype(int)+1
    d=field(k,a,b,part,mat,mn,h,n)
    if d.min()>=0: return None
    v,t,_,_=marching_cubes(np.clip(d,-.5,.5),0.);v=v[:,::-1]*h+mn;return v.astype('f4'),t[:,::-1].astype('i4')
def finish(k,a,b,part,mat,v,t,tri,aoh,cull):
    if len(t)>tri: v=v+np.random.default_rng(1).normal(0,3e-4 if k!=1 else 2e-3,v.shape).astype('f4')
    for ag in (5,7,9,10,10,10):
        if len(t)<=tri*1.15: break
        v,t=fs.simplify(v.astype('f4'),t.astype('i4'),target_count=int(max(tri,8)),agg=ag)
    v=v.astype('f4').copy();O=np.zeros((len(v),8),'f4');L.verts(k,a,b,part,mat,aoh,len(v),v.ctypes.data,O.ctypes.data)
    # orient outward
    fn=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]);av=O[t[:,0],:3]+O[t[:,1],:3]+O[t[:,2],:3];fl=(fn*av).sum(1)<0;t=t.copy();t[fl]=t[fl][:,::-1]
    hid=O[:,7]<-cull;keep=~(hid[t].all(1));t=t[keep]
    if len(t)==0: return None
    u,inv=np.unique(t,return_inverse=True);return v[u],inv.reshape(-1,3),O[u]
MATS=dict(SKIN=1,HAIR=2,CLOTH=3,TROUS=4,LEATH=5,WOOD=6,IRON=7,STEEL=8,MAIL=9,SHIELD=10,CLOAK=11,FUR=12,BRASS=13,EYE=15,WRAP=16,STONE=17,SLATE=18,PLANK=19,DARK=20,THATCH=21,LEAF=22,BARK=23,BANNER=24,LINEN=25,ROCK=26,PLUME=27)
HIP=np.array([0,0,1.0])
def ss(a,b,x):
    t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def weights(part,v):
    n=len(v);bi=np.zeros((n,4),'u1');bw=np.zeros((n,4),'f4')
    if part==1:
        z=v[:,2]-1.0;bi[:]=(1,0,7,10);up=ss(-.05,.16,z);kz=np.clip(-z/.42,0,1);lg=.62*kz**.9;s=ss(-.12,.12,v[:,0]);bw[:,0]=up;lo=1-up;bw[:,1]=lo*(1-lg);bw[:,2]=lo*lg*(1-s);bw[:,3]=lo*lg*s
    elif part==15:
        u=np.clip((1.5-v[:,2])/1.2,0,1);bi[:]=(1,15,0,0);w=ss(.02,.55,u);bw[:,0]=1-w;bw[:,1]=w
    else: bi[:,0]=part;bw[:,0]=1
    return bi,bw
def pack(parts,scale):
    V=[];T=[];o=0
    for v,t,O,m,part in parts:
        n=len(v);r=np.zeros(n,dtype=[('p','<i2',3),('m','u1'),('ao','u1'),('n','i1',4),('q','<i2',4),('bi','u1',4),('bw','u1',4)])
        r['p']=np.clip(np.round(v/scale*32767),-32767,32767);r['m']=m;r['ao']=np.round(O[:,6]*255);r['n'][:,:3]=np.round(O[:,:3]*127);r['q'][:,:3]=np.clip(np.round(O[:,3:6]/4*32767),-32767,32767)
        bi,bw=weights(part,v);r['bi']=bi;r['bw']=np.round(bw*255);V.append(r);T.append(t+o);o+=n
    V=np.concatenate(V);T=np.concatenate(T).astype('<u4' if o>65535 else '<u2')
    return dict(n=int(o),t=int(T.size),w=4 if o>65535 else 2,s=scale,v=base64.b64encode(V.tobytes()).decode(),i=base64.b64encode(T.tobytes()).decode())
