import ctypes as C,numpy as np,time,json,base64,sys,os
from skimage.measure import marching_cubes
from scipy.ndimage import map_coordinates
import fast_simplification as fs
from concurrent.futures import ThreadPoolExecutor
L=C.CDLL('./model.so');f=C.c_float;I=C.c_int
L.field.argtypes=[I]*5+[f]*4+[I]*5+[C.c_void_p];L.verts.argtypes=[I]*5+[f,I,C.c_void_p,C.c_void_p]
L.pts.argtypes=[I]*6+[C.c_void_p,C.c_void_p]
EX=ThreadPoolExecutor(2)
def field(k,a,b,part,mat,o,h,n):
    out=np.zeros((n[2],n[1],n[0]),'f4')
    list(EX.map(lambda z:L.field(k,a,b,part,mat,o[0],o[1],o[2],h,n[0],n[1],n[2],z,z+1,out.ctypes.data),range(n[2])))
    return out
def points(k,a,b,part,mat,P):
    P=np.ascontiguousarray(P,'f4');out=np.zeros(len(P),'f4');m=len(P);ch=max(1,(m+15)//16)
    def go(i):
        s=slice(i,min(m,i+ch));L.pts(k,a,b,part,mat,s.stop-s.start,P[s].ctypes.data,out[s].ctypes.data)
    list(EX.map(go,range(0,m,ch)));return out
STAT={'dense':0,'sparse':0}
def surf(k,a,b,part,mat,lo,hi,h,coarse):
    lo=np.array(lo,'f4');hi=np.array(hi,'f4');n=np.ceil((hi-lo)/coarse).astype(int)+1
    d=field(k,a,b,part,mat,lo,coarse,n);w=np.argwhere(d<coarse*1.1)
    if len(w)==0: return None
    mn=lo+(w.min(0)[::-1]-1.5)*coarse;mx=lo+(w.max(0)[::-1]+1.5)*coarse;n=np.ceil((mx-mn)/h).astype(int)+1
    if n.prod()<6000000:
        g=field(k,a,b,part,mat,mn,h,n);STAT['dense']+=int(n.prod())
    else:
        # sparse: coarse field upsampled, exact values only in a band around the surface
        g=np.empty((n[2],n[1],n[0]),'f4');band=coarse*2.5;h32=np.float32(h);m32=mn.astype('f4')
        xs=(mn[0]+np.arange(n[0])*h-lo[0])/coarse;ys=(mn[1]+np.arange(n[1])*h-lo[1])/coarse
        for z0 in range(0,n[2],24):
            z1=min(n[2],z0+24);zs=(mn[2]+np.arange(z0,z1)*h-lo[2])/coarse
            Z,Y,X=np.meshgrid(zs,ys,xs,indexing='ij')
            dc=map_coordinates(d,[Z.ravel(),Y.ravel(),X.ravel()],order=1,mode='nearest').astype('f4')
            sel=np.abs(dc)<band
            if sel.any():
                zi,yi,xi=np.unravel_index(np.nonzero(sel)[0],Z.shape)
                P=np.stack([m32[0]+xi.astype('f4')*h32,m32[1]+yi.astype('f4')*h32,m32[2]+(zi+z0).astype('f4')*h32],-1)
                dc[sel]=points(k,a,b,part,mat,P);STAT['sparse']+=int(sel.sum())
            g[z0:z1]=dc.reshape(Z.shape)
    if g.min()>=0: return None
    v,t,_,_=marching_cubes(np.clip(g,-.5,.5),0.);v=v[:,::-1]*h+mn;return v.astype('f4'),t[:,::-1].astype('i4')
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
