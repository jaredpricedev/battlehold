"""Men and their gear -> men.json. python3 mkmesh.py [target ...]
   no target: build everything. target: man0 man1 man2 (all parts) or man1:4,6 (only those parts, the rest from cache/),
   or a mesh base name (h_bowl, m_cap, sh_round, w_sword, ...). With targets, the other meshes are kept from men.json."""
from mesh import *
import pickle
out={};t0=time.time();L.bare(1)
ARGS=sys.argv[1:]
if ARGS and os.path.exists('men.json'): out=json.load(open('men.json'))
os.makedirs('cache',exist_ok=True)
def want(name): return not ARGS or name in ARGS
# triangle budget by part: (near, far); grid step by part
BUD={1:(6400,640),2:(1600,120),3:(640,60),5:(640,60),4:(1050,70),6:(1050,70),7:(400,44),10:(400,44),8:(520,60),11:(520,60),9:(330,36),12:(330,36),15:(700,150),13:(900,130),14:(420,70)}
HP={1:.004,2:.0032,3:.004,5:.004,4:.0035,6:.0035,8:.004,11:.004}
MW={13:2.2,16:1.4}   # budget weight per material (detail materials can ask for more)
def skirt(v,t,m):
    if m not in (25,3,9): return v,t
    c=v[t].mean(1);t=t[c[:,2]>1.022];u,i=np.unique(t,return_inverse=True);return v[u],i.reshape(-1,3).astype('i4')
def lathe(st,m,seg,rings,top,bot,dr):
    B=(.90,1.04,1.16)[st];V=[];an=np.linspace(0,2*np.pi,seg,endpoint=False)
    for k in range(rings+1):
        u=k/rings;z=top+(bot-top)*u;zz=z+(.016*np.sin(an*5+1)+.010*np.sin(an*11))*(u**3);kz=np.clip(-zz/.4,0,1);r=(.152*B+.016)*(1-kz)+(.262 if st==0 else .250*B)*kz+.011*kz*np.sin(an*8+1)+dr
        V.append(np.stack([np.sin(an)*r,np.cos(an)*r/(1.28*(1-kz)+1.04*kz),1.0+zz],-1))
    V=np.concatenate(V).astype('f4');T=[]
    for k in range(rings):
        for i in range(seg):
            j=(i+1)%seg;a,b,c,d=k*seg+i,k*seg+j,(k+1)*seg+i,(k+1)*seg+j;T+=[(a,c,b),(b,c,d)]
    T=np.array(T,'i4');n=np.zeros_like(V);f=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]])
    if (f[:,:2]*V[T[:,0]][:,:2]).sum()<0: T=T[:,::-1];f=-f
    for q in range(3): np.add.at(n,T[:,q],f)
    n/=np.linalg.norm(n,axis=1)[:,None];O=np.zeros((len(V),8),'f4');O[:,:3]=n;O[:,3]=np.tile(an,rings+1)*.22;O[:,4]=V[:,2]-1;O[:,6]=.92-.22*np.clip((V[:,2]-.9)*-1,0,.3);return V,T,O
MANM=(1,2,3,4,5,6,7,8,9,11,13,15,16,25,27)
def manpart(st,part):
    S=[]
    for m in MANM:
        h=HP.get(part,.0075)
        r=surf(0,st,9,part,m,(-.95,-.75,-.02),(.95,.75,2.2),h,.03)
        if r is not None and len(r[1])>4: S.append((m,r))
    near=[];far=[]
    if not S: return near,far
    S=[(m,skirt(v,t,m) if part==1 else (v,t)) for m,(v,t) in S];S=[(m,(v,t)) for m,(v,t) in S if len(t)>4]
    ar=[np.linalg.norm(np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]),axis=1).sum()**.75 for _,(v,t) in S]
    for k,lst in ((0,near),(1,far)):
        wa=[a*(MW.get(m,1) if k==0 else 1) for (m,_),a in zip(S,ar)];tot=sum(wa)
        for (m,(v,t)),a,x in zip(S,ar,wa):
            cull=(.005,.004)[k]
            if k==1 and (m==15 or a/sum(ar)<.012): continue
            r=finish(0,st,9,part,m,v,t,max(BUD[part][k]*x/tot,40 if k==0 else 12),.035,cull)
            if r: lst.append((*r,30 if (m==1 and part==2) else m,part))
    return near,far
def man(st,parts=None):
    near=[];far=[]
    for part in (1,2,3,4,5,6,7,8,9,10,11,12):
        fn=f'cache/man{st}_{part}.pkl'
        if parts is None or part in parts or not os.path.exists(fn):
            n,f=manpart(st,part);pickle.dump((n,f),open(fn,'wb'))
        else: n,f=pickle.load(open(fn,'rb'))
        near+=n;far+=f
    lo=(-.36,-.34,-.44)[st];m=25 if st==0 else 3
    near.append((*lathe(st,m,44,9,.05,lo,0),m,1));far.append((*lathe(st,m,12,3,.05,lo,0),m,1))
    if st==2: near.append((*lathe(2,9,40,3,-.28,lo-.09,-.018),9,1));far.append((*lathe(2,9,12,1,-.30,lo-.09,-.018),9,1))
    for n,l in (('near',near),('far',far)): out[f'man{st}_{n}']=pack(l,2.5);print('man',st,n,out[f'man{st}_{n}']['t']//3,int(time.time()-t0),flush=True)
def gear(name,k,a,b,part,lo,hi,tri,h=.005,off=(0,0,0),perm=None,mats=(5,6,7,8,10,13,27),mb=None):
    if not want(name): return
    S={}
    for m in mats:
        r=surf(k,a,b,part,m,lo,hi,h,.02)
        if r is not None: S[m]=r
    for q,n in enumerate(('near','far')):
        l=[]
        for m in mats:
            if m not in S: continue
            r=S[m];bt=(mb or {}).get(m,tri)[q]
            if bt<=0: continue
            r=finish(k,a,b,part,m,r[0],r[1],bt,.03,.004)
            if r:
                v,t,O=r;v=v-np.array(off,'f4')
                l.append((v,t,O,m,0))
        out[f'{name}_{n}']=pack(l,2.5);print(name,n,out[f'{name}_{n}']['t']//3,flush=True)
for st in range(3):
    sel=[x for x in ARGS if x==f'man{st}' or x.startswith(f'man{st}:')]
    if not ARGS: man(st)
    elif sel:
        x=sel[0];man(st,None if ':' not in x else [int(p) for p in x.split(':')[1].split(',')])
WL=L
def extra(name,k,a,part,mats,tri,lo,hi,h=.006):
    if not want(name): return
    n=[];f=[]
    S=[]
    for m in mats:
        r=surf(k,a,0 if k==4 else 9,part if k==0 else -1,m,lo,hi,h,.03)
        if r is not None and len(r[1])>4: S.append((m,r))
    ar=[np.linalg.norm(np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]),axis=1).sum()**.75 for _,(v,t) in S];tot=sum(ar)
    for (m,(v,t)),x in zip(S,ar):
        for q,l in ((0,n),(1,f)):
            if q==1 and x/tot<.05: continue
            r=finish(k,a,0 if k==4 else 9,part if k==0 else -1,m,v,t,max(tri[q]*x/tot,40 if q==0 else 12),.03,.004)
            if r: l.append((*r,m,part))
    out[name+'_near']=pack(n,2.5);out[name+'_far']=pack(f,2.5);print(name,out[name+'_near']['t']//3,out[name+'_far']['t']//3,int(time.time()-t0),flush=True)
extra('x_cloak',0,2,15,(11,),(760,150),(-.95,-.75,-.02),(.95,.75,2.2),.0075);extra('x_fur',0,2,1,(12,),(520,90),(-.95,-.75,-.02),(.95,.75,2.2),.0075)
HB=((-.34,-.42,1.25),(.34,.42,2.25))
for i,nm in ((0,'h_bowl'),(1,'h_long'),(2,'h_knot'),(3,'h_curl'),(4,'h_braid'),(5,'h_back'),(10,'b_short'),(11,'b_long'),(12,'b_fork'),(13,'b_tash')): extra(nm,4,i,2,(2,5,13),(760,60) if nm[0]=='h' else (620,36),*HB,h=.0038)
for i,nm in ((20,'m_cap'),(21,'m_tail'),(22,'m_kettle'),(23,'m_hood'),(24,'m_fur'),(25,'m_great'),(26,'m_wolf'),(27,'m_crest')): extra(nm,4,i,2,(3,5,7,8,9,12,13,20,27),(1550,130),*HB,h=.003)
# bind hands: matches bindPose()
import math
def hand(sx):
    sh=np.array([sx,0,1.47]);tg=np.array([math.copysign(.64,sx),0,1.09]);d=tg-sh;l=np.linalg.norm(d);mx=.58*.995;return sh+d*min(1,mx/l)
SW={0:.205*.94,1:.205*1.03,2:.205*1.12}
SHB={0:{6:(650,70),5:(300,62),7:(520,70),13:(200,0)},1:{10:(520,90),7:(560,90),13:(420,0),5:(120,0)},2:{10:(520,90),7:(700,90),13:(380,60),5:(120,0)}}
for st,n in ((0,'plank'),(1,'round'),(2,'kite')): gear('sh_'+n,0,st,9,13,(-1.2,-.1,.3),(-.2,.35,1.8),((420,70) if st==0 else (520,90)),.003,hand(-SW[st]),mb=SHB[st])
WB={'w_spear':{6:(170,36),8:(300,36),7:(280,36)},'w_sword':{8:(260,36),7:(300,36),5:(220,36)},'w_long':{8:(260,36),13:(320,36),5:(220,36)},
 'w_axe':{6:(200,40),5:(220,0),8:(260,44),7:(250,40),13:(40,0)},'w_mace':{6:(250,70),5:(300,0),7:(600,70),8:(420,70)},'w_great':{8:(420,60),5:(500,60),13:(600,60)},
 'w_pole':{6:(300,80),8:(520,80),7:(600,80),5:(380,0)},'w_maul':{6:(250,52),7:(450,55),13:(450,45),5:(330,45)},'w_knife':{8:(260,44),7:(400,44),5:(200,44)},
 'w_club':{6:(420,60),7:(420,60),5:(200,0)},'w_falch':{8:(300,50),13:(550,50),5:(250,50)}}
for st,n in ((0,'spear'),(1,'sword'),(2,'long')): gear('w_'+n,0,st,9,14,(.45,-1.2,.8),(.85,1.6,1.4),(170,36),.0025,hand(SW[st]),mb=WB['w_'+n])
gear('w_axe',3,0,0,-1,(-.1,-.3,-.2),(.1,.8,.3),(200,44),.0025,mb=WB['w_axe']);gear('w_bow',3,1,0,-1,(-.1,-.7,-.3),(.1,.7,.1),(160,40),.004)
for i,nm,tri,hi in ((3,'w_mace',(420,70),.8),(4,'w_great',(420,60),1.35),(5,'w_pole',(520,80),1.5),(6,'w_maul',(320,60),1.2),(7,'w_knife',(260,44),.6),(8,'w_club',(420,60),.75),(9,'w_falch',(300,50),.85)): gear(nm,3,i,0,-1,(-.22,-.75,-.24),(.22,hi,.30),tri,.0025,mb=WB[nm])
gear('arrow',3,2,0,-1,(-.06,-.45,-.06),(.06,.5,.06),(60,24),.003)
json.dump(out,open('men.json','w'));print('size',os.path.getsize('men.json')/1e6,int(time.time()-t0),STAT)
