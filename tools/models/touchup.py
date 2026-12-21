"""Finishing touches on men.json (run after mkmesh.py; needs only numpy). Usage: python3 touchup.py path/to/men.json (rewrites it; a second
run does nothing).
1. Thighs. The mesher drops every face the static skirt hides, so the trousers ended in an open tube just above the knee: once the cloth
skirt swings away in a deep lunge, the front leg read as a loose arch. This closes each leg with a tube from the hip joint into
the trousers, bound to the thigh bone alone.
2. The great helm. Its crown meets the wall in a crease one ragged triangle wide, and polished steel mirrored that as white teeth;
   its normals are evened out over the neighbouring vertices."""
import json,base64,sys
import numpy as np
HIP=np.array([.10,0.,.98]);KNEE=np.array([.1228,.0583,.5445])      # body.js bind pose, right leg
R=(.0725,.0838,.0865)                                              # the trousers' own radius just above the knee, by build
def tube(r,segs,rings):
    ax=KNEE-HIP;ax/=np.linalg.norm(ax);u=np.cross([0.,1.,0.],ax);u/=np.linalg.norm(u);w=np.cross(ax,u);L=np.linalg.norm(KNEE-HIP)
    P,N,A,T=[],[],[],[]
    # slim at the hip, so a raised thigh stays under the belt and the cloth, and full from the middle down into the trouser leg
    prof=[(-.02,.25),(.0,.42)]+[(t*.80*L,.98-.52*(1-min(1,t/.9))**1.5) for t in np.linspace(.12,1,rings)]
    for k,(s,q) in enumerate(prof):
        for i in range(segs):
            a=2*np.pi*i/segs;d=u*np.cos(a)+w*np.sin(a);P.append(HIP+ax*s+d*r*q);n=d-ax*(1.2 if k==0 else .5 if k==1 else .25*max(0,1-s/(.55*L)));N.append(n/np.linalg.norm(n));A.append(120+90*min(1,max(0,s/L)))
    for k in range(len(prof)-1):
        for i in range(segs):
            a,b=k*segs+i,k*segs+(i+1)%segs;T+=[a,b,a+segs,b,b+segs,a+segs]
    return np.array(P),np.array(N),np.array(A),np.array(T)
def main(path):
    men=json.load(open(path))
    for st in range(3):
        for q,segs,rings in(('near',12,5),('far',6,2)):
            j=men[f'man{st}_{q}']
            if j.get('thigh'):continue
            v=base64.b64decode(j['v']);ix=np.frombuffer(base64.b64decode(j['i']),np.uint32 if j['w']==4 else np.uint16);n=j['n']
            for g,bone in((1,10),(-1,7)):
                P,N,A,T=tube(R[st],segs,rings);P=P*[g,1,1];N=N*[g,1,1]
                if g<0:T=T.reshape(-1,3)[:,::-1].ravel()
                o=np.zeros((len(P),28),np.uint8);o[:,0:6]=np.round(P/j['s']*32767).astype(np.int16).view(np.uint8).reshape(-1,6)
                o[:,6]=4;o[:,7]=A;o[:,8:11]=np.round(N*127).astype(np.int8).view(np.uint8);o[:,20]=bone;o[:,24]=255
                v+=o.tobytes();ix=np.concatenate([ix,(T+n).astype(ix.dtype)]);n+=len(P)
            assert j['w']==4 or n<65536
            j.update(n=n,t=int(len(ix)),v=base64.b64encode(v).decode(),i=base64.b64encode(ix.tobytes()).decode(),thigh=1);print('man',st,q,n,'vertices',len(ix)//3,'triangles')
    for q in('near','far'):
        j=men['m_great_'+q]
        if j.get('even'):continue
        v=np.frombuffer(base64.b64decode(j['v']),np.uint8).reshape(-1,28).copy();ix=np.frombuffer(base64.b64decode(j['i']),np.uint32 if j['w']==4 else np.uint16).reshape(-1,3)
        N=v[:,8:11].copy().view(np.int8)/127.;_,wd=np.unique(v[:,0:6],axis=0,return_inverse=True);wd=wd.ravel();k=wd.max()+1
        for _i in range(3):
            S=np.zeros((k,3));W=np.zeros(k)
            for a in range(3):
                for b in range(3):np.add.at(S,wd[ix[:,a]],N[ix[:,b]]);np.add.at(W,wd[ix[:,a]],1)
            S/=np.maximum(np.linalg.norm(S,axis=1,keepdims=True),1e-6);n=S[wd];n[(n*N).sum(1)<.2]=N[(n*N).sum(1)<.2];N=n
        v[:,8:11]=np.round(N*127).astype(np.int8).view(np.uint8);j.update(v=base64.b64encode(v.tobytes()).decode(),even=1);print('great helm',q)
    json.dump(men,open(path,'w'))
main(sys.argv[1] if len(sys.argv)>1 else 'men.json')
