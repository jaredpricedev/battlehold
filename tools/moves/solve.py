"""solve.py - finds how a man makes a blow: nobody types in where his hands go. The blow says only what must be true (at this moment the edge is here,
moving that way, this fast; the feet step so) and the least-effort movement of a body with weight that starts and ends on guard is worked out."""
import sys,json,time,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from man import *
from scipy.optimize import minimize
from functools import partial
DT=1/60;N=24# control points of every move: the same number, so that one way of moving can be mixed with another
def basis(n,T):# uniform cubic B-spline with n control points over T seconds: position, speed, acceleration at every frame
    t=np.arange(0,round(T/DT)+1)*DT;h=T/(n-3);u=t/h;k=np.minimum(u.astype(int),n-4);x=u-k;B=np.zeros((3,len(t),n))
    P=[[(1-x)**3/6,(3*x**3-6*x**2+4)/6,(-3*x**3+3*x**2+3*x+1)/6,x**3/6],[-(1-x)**2/2,(9*x**2-12*x)/6,(-9*x**2+6*x+3)/6,x**2/2],[1-x,3*x-2,1-3*x,x]]
    for d in range(3):
        for j in range(4):B[d,np.arange(len(t)),k+j]=P[d][j]/h**d
    return t,[jnp.array(b) for b in B]
ss=lambda x:np.clip(x,0,1)**2*(3-2*np.clip(x,0,1))
GUARD_FEET=np.array([[.11,.27,0,-.06],[-.13,-.27,0,.75]])# right, left: x y z turn (each way of moving sets its own, see WAYS in moves.py)
def feet(t,steps):
    """steps: (foot, lift time, land time, dx, dy, dturn)"""
    F=np.repeat(GUARD_FEET[None],len(t),0).copy()
    for i,a,b,dx,dy,dr in steps:
        u=(t-a)/(b-a);s=ss(u);F[:,i,0]+=dx*s;F[:,i,1]+=dy*s;F[:,i,3]+=dr*s;F[:,i,2]+=.075*np.sin(np.pi*np.clip(u,0,1))**1.3
    return F
# ---------------------------------------------------------------- the guard he starts from and comes back to
def guard(g={}):
    """g: hand, aim (where the point looks), left (the free hand), hip height, turn, lean, and which joints are held stiffer or elsewhere (at)"""
    ft=jnp.array(GUARD_FEET);V=lambda k,d:jnp.array(g.get(k,d),float);CX=[(IX[k],v) for k,v in g.get('at',{}).items()]
    def cost(q):
        f=fk(q);R,L=f['R'],f['L'];X,m=masses(q,ft);com=(X*m[:,None]).sum(0)/m.sum();aim=n_(V('aim',[-.02,1.75,1.42])-R['H'])
        c=bad(f,q,ft)*30+ease(q)*.35+200*((com[:2]-V('com',[-.01,.02]))**2).sum()+120*((R['haft']-aim)**2).sum()/2+40*((R['edge']-n_(jnp.array([.25,.3,-1.])))**2).sum()/2
        c+=60*((R['H']-V('hand',[.20,.46,1.04]))**2).sum()+45*((L['H']-V('left',[-.10,.26,1.17]))**2).sum()+sum(40*(q[i]-v)**2 for i,v in CX)+g.get('facew',6)*((L['h']-n_(V('face',[.35,.75,.45])))**2).sum()+30*(q[2]-g.get('hip',.875))**2+3*(q[3]+q[6]-g.get('turn',.50))**2+6*(f['Rc'][2,1]+g.get('lean',.09))**2
        T=jax.vjp(lambda q:masses(q,ft)[0],q)[1](m[:,None]*G)[0];return c+.6*((T/ST)[6:]**2).sum()
    q=np.zeros(NQ);q[2]=.88;q[3]=.3;q[14]=q[24]=1.4;q[18]=1.05;fg=jax.jit(jax.value_and_grad(cost))
    r=minimize(lambda x:[np.asarray(v,float) for v in fg(x)],q,jac=True,method='L-BFGS-B',options=dict(maxiter=600));return r.x,r.fun
# ---------------------------------------------------------------- one move
def solve(mv,q0,n=None,it=700,log=False):
    T=mv['T'];n=n or round(T/.055)+3;t,(B0,B1,B2)=basis(n,T);ft=jnp.array(feet(t,mv.get('steps',[])));K=n-6;Q0=jnp.array(q0);ti=lambda x:int(round(x/DT))
    grounded=jnp.array((np.asarray(ft[:,:,2])<.004)*1.)
    pos=jax.vmap(lambda q,f:masses(q,f)[0]);M=masses(Q0,ft[0])[1];tot=M.sum();FK=jax.vmap(fk)
    allk=lambda x:jnp.concatenate([jnp.tile(Q0,(3,1)),Q0+x.reshape(K,NQ)*SCL,jnp.tile(Q0,(3,1))])
    SCL=jnp.array([.05]*3+[.2]*(NQ-3));wy=mv.get('way',{});kw=wy.get('k',{});stiff=jnp.ones(NQ)
    for k,v in wy.get('stiff',{}).items():stiff=stiff.at[IX[k]].set(v)
    cw=CW*(stiff-1.)# joints this man holds on to: what he will not let go costs him more to move away from his guard
    two=both[0] is not None;nx=K*NQ;rel=lambda q:(lambda f:f['L']['H']-f['R']['H']-f['R']['haft']*jax.lax.stop_gradient((f['L']['H']-f['R']['H'])@f['R']['haft']))(fk(q))
    def parts(x):
        FL=x[nx:].reshape(-1,3)*20;x=x[:nx];C=allk(x);q,v,a=B0@C,B1@C,B2@C
        X=pos(q,ft);A=jnp.zeros_like(X).at[1:-1].set((X[2:]-2*X[1:-1]+X[:-2])/DT**2);F=M[None,:,None]*(A+G)
        tau=jax.vmap(lambda q,f,F:jax.vjp(lambda q:masses(q,f)[0],q)[1](F)[0])(q,ft,F)
        if two:tau=tau+jax.vmap(lambda q,f:jax.vjp(rel,q)[1](f)[0])(q,B0@FL)# the left hand carries its share of the shaft
        tau=tau/ST;tj=tau[:,3:]
        o={};o['effort']=(tj**2).sum()*DT*2.2;o['jerk']=((tj[1:]-tj[:-1])**2).sum()/DT*.0035;o['calm']=(v[:,3:]**2).sum()*DT*.004
        f=FK(q);o['ease']=jax.vmap(ease)(q).sum()*DT*1.3+((cw*(q-Q0)**2)[:,3:]).sum()*DT*1.3;o['sound']=jax.vmap(bad)(f,q,ft).sum()*DT*60
        # the ground: he can push on it, not pull, and only where his feet are
        W=F.sum(1);fz=W[:,2];o['push']=((W[:,:2]/500)**2).sum()*DT*.5+(((fz-tot*9.81)/700)**2).sum()*DT*.6+(jax.nn.relu(.35*tot*9.81-fz)**2).sum()*DT*1e-4
        z=jnp.stack([(X[:,:,i]*F[:,:,2]-X[:,:,2]*F[:,:,i]).sum(1)/fz for i in(0,1)],1);a_,b_=ft[:,0,:2],ft[:,1,:2];w=grounded+1e-3;d=b_-a_;u=((z-a_)*d).sum(1)/(d*d).sum(1)
        lo=jnp.where(grounded[:,0]>.5,0.,1.);hi=jnp.where(grounded[:,1]>.5,1.,0.);u=jnp.clip(u,lo,hi);near=a_+d*u[:,None];o['balance']=(jax.nn.relu(jnp.sqrt(((z-near)**2).sum(1)+1e-9)-.11)**2).sum()*DT*260
        R=f['R'];c=0.
        for h in mv.get('hits',[]):
            i=ti(h['t']);P=lambda k:R['H'][k]+R['haft'][k]*h.get('r',.60);vel=(P(i+1)-P(i-1))/(2*DT);D=n_(jnp.array(h['dir'],float));s=vel@D
            c+=900*((P(i)-jnp.array(h['at'],float))**2).sum()+.25*jax.nn.relu(h['v']-s)**2+.10*((vel-D*s)**2).sum()
            if h.get('edge',1):c+=9*((R['edge'][i]-D)**2).sum()
            if 'point' in h:c+=h.get('pw',14)*((R['haft'][i]-n_(jnp.array(h['point'],float)))**2).sum()
        for h in mv.get('via',[]):
            i=ti(h['t']);w=h.get('w',1.)
            if 'point' in h:c+=5*w*((R['haft'][i]-n_(jnp.array(h['point'],float)))**2).sum()
            if 'edge' in h:c+=5*w*((R['edge'][i]-n_(jnp.array(h['edge'],float)))**2).sum()
            if 'hand' in h:c+=60*w*((R['H'][i]-jnp.array(h['hand'],float))**2).sum()
            if 'left' in h:
                j=ti(h['t']+h.get('hold',0))+1;c+=60*w*((f['L']['H'][i:j]-jnp.array(h['left'],float))**2).mean(0).sum()
                if 'face' in h:c+=9*w*((f['L']['h'][i:j]-n_(jnp.array(h['face'],float)))**2).mean(0).sum()
            if 'lean' in h:c+=8*w*(f['Rc'][i][2,1]+h['lean'])**2
            if h.get('still'):c+=.6*w*(((R['H'][i+1]-R['H'][i-1])/(2*DT))**2).sum()
            if 'hold' in h and 'hand' in h:
                j=ti(h['t']+h['hold']);c+=60*w*((R['H'][i:j]-jnp.array(h['hand'],float))**2).mean(0).sum()+5*w*((R['haft'][i:j]-n_(jnp.array(h['point'],float)))**2).mean(0).sum()
        o['task']=c;return {k:v*kw.get(k,1.) for k,v in o.items()}
    val=jax.jit(jax.value_and_grad(lambda x:sum(parts(x).values())));x=np.zeros(nx+(n*3 if two else 0));t0=time.time();r=minimize(lambda x:[np.asarray(v,float) for v in val(x)],x,jac=True,method='L-BFGS-B',options=dict(maxiter=it,maxfun=it*2,maxcor=25))
    p={k:round(float(v),2) for k,v in jax.jit(parts)(r.x).items()};C=np.asarray(allk(r.x[:nx]));print(f"{mv['name']:8s} {time.time()-t0:5.1f}s it {r.nit} cost {r.fun:.2f} {p}",flush=True)
    return dict(name=mv['name'],T=T,C=C,feet=np.asarray(ft),q=np.asarray(B0@C),t=t,parts=p)
def main():
    """solve.py [way/move..]: works the moves out side by side and writes web/moves.json. A move named alone (or a way, to do all of its moves) is put into the file that is there."""
    import subprocess,man
    from moves import WAYS,moves
    global GUARD_FEET
    here=os.path.dirname(os.path.abspath(__file__));out=os.path.join(here,'..','..','web','moves.json');tmp=os.environ.get('MOVES_TMP') or os.path.join(here,'build');os.makedirs(tmp,exist_ok=True);a=sys.argv[1:];P=lambda n,e='json':os.path.join(tmp,n.replace('/','_')+'.'+e)
    if a and a[0]=='--one':
        way,k=a[1].split('/');w=WAYS[way];man.take(w.get('arm','sword'),w.get('shield',False));GUARD_FEET=np.array(w['stand'],float)
        if k=='guard':q,c=guard(w['guard']);np.save(P(a[1],'npy'),q);print(way,'guard',round(c,3),flush=True);return
        mv=moves(way)[k];r=solve({**mv,'name':a[1],'way':w},np.load(P(way+'/guard','npy')),n=N,it=int(os.environ.get('ITER','400')))
        json.dump(dict(T=r['T'],hit=mv['hit'],C=r['C'].round(3).ravel().tolist(),steps=[list(s) for s in mv.get('steps',[])]),open(P(a[1]),'w'));return
    every=[w+'/'+k for w in WAYS for k in moves(w)];want=[e for e in every if not a or e in a or e.split('/')[0] in a];env={**os.environ,'MOVES_TMP':tmp,'XLA_FLAGS':'--xla_cpu_multi_thread_eigen=false intra_op_parallelism_threads=1','OMP_NUM_THREADS':'1'}
    def go(todo):
        run=[]
        while todo or run:
            while todo and len(run)<4:run.append(subprocess.Popen([sys.executable,__file__,'--one',todo.pop(0)],env=env))
            time.sleep(.1);run=[p for p in run if p.poll() is None]
    if want!=['--join']:go([w+'/guard' for w in dict.fromkeys(e.split('/')[0] for e in want) if not a or w in a or not os.path.exists(P(w+'/guard','npy'))]);go(want)
    J={w:dict(arm=WAYS[w].get('arm','sword'),guard=np.load(P(w+'/guard','npy')).round(3).tolist(),stand=WAYS[w]['stand'],moves={k:json.load(open(P(w+'/'+k))) for k in moves(w) if os.path.exists(P(w+'/'+k))}) for w in WAYS if os.path.exists(P(w+'/guard','npy'))}
    json.dump(dict(ways=J),open(out,'w'),separators=(',',':'));print('wrote',os.path.normpath(out),os.path.getsize(out)//1024,'KB')
if __name__=='__main__':main()
