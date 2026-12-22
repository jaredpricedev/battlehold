"""man.py - one man with real joints: where every part of him is, from 28 joint angles, and what it costs him to hold and to move them.
Lengths are the game's own (web/body.js). Man's space: x to his right, y ahead, z up. web/joints.js holds the same forward sums for the page."""
import jax,jax.numpy as jnp,numpy as np
jax.config.update('jax_enable_x64',True)
NQ=28
NAMES='hx hy hz yaw tilt roll  tw flex side  Relev Rprot Ra Rb Rtw Relb Rpron Rdev Rwrist grip  Lelev Lprot La Lb Ltw Lelb Lpron Ldev Lwrist'.split()
IX={n:i for i,n in enumerate(NAMES)}
UA,FA,WR=.30,.28,.062;SC=jnp.array([.022,.035,.452]);C0=jnp.array([.183,-.035,.018]);PIV=.13
n_=lambda v:v/jnp.sqrt((v*v).sum()+1e-12)
def Rx(a):c,s=jnp.cos(a),jnp.sin(a);return jnp.array([[1,0,0],[0,c,-s],[0,s,c]])
def Ry(a):c,s=jnp.cos(a),jnp.sin(a);return jnp.array([[c,0,s],[0,1,0],[-s,0,c]])
def Rz(a):c,s=jnp.cos(a),jnp.sin(a);return jnp.array([[c,-s,0],[s,c,0],[0,0,1]])
# the upper arm at ease: hanging a little forward and out; the forearm folds up and slightly in
Z0=np.array([.25,.60,-.76]);Z0/=np.linalg.norm(Z0);Y0=np.array([-.30,.55,1.]);Y0-=Z0*(Y0@Z0);Y0/=np.linalg.norm(Y0);X0=np.cross(Y0,Z0);A0=jnp.array(np.stack([X0,Y0,Z0],1))
def swing(a,b):# turn about (a,b,0)
    t2=a*a+b*b+1e-12;t=jnp.sqrt(t2);s=jnp.sin(t)/t;c=(1-jnp.cos(t))/t2;K=jnp.array([[0,0,b],[0,0,-a],[-b,a,0]]);return jnp.eye(3)+s*K+c*K@K
def arm(B,Rc,g,q):
    """q: elev prot a b tw elbow pron dev wrist"""
    M=jnp.array([g,1.,1.]);Rk=Rc@Rz(g*q[1])@Ry(-g*q[0]);S=B+Rk@(M*C0);A=A0@swing(q[2],q[3])@Rz(q[4]);x,y,z=A[:,0],A[:,1],A[:,2]
    c,s=jnp.cos(q[5]),jnp.sin(q[5]);z2=z*c+y*s;y2=y*c-z*s;cp,sp=jnp.cos(q[6]),jnp.sin(q[6]);r=y2*cp+x*sp;n=x*cp-y2*sp
    cd,sd=jnp.cos(q[7]),jnp.sin(q[7]);z3=z2*cd+r*sd;r3=r*cd-z2*sd;h=z3*jnp.cos(q[8])+n*jnp.sin(q[8])
    W=lambda v:Rk@(M*v);E=S+W(z)*UA;P=E+W(z2)*(FA-WR);H=P+W(h)*WR
    return dict(S=S,E=E,P=P,H=H,z1=W(z),z2=W(z2),hx=-g*W(x)*-1.,h=W(h),r=W(r3),d=z)# hx: see joints.js
def fk(q):
    Rp=Rz(q[3])@Rx(-q[4])@Ry(q[5]);Rc=Rp@Rz(q[6])@Rx(-q[7])@Ry(q[8]);hip=q[:3];piv=hip+Rp[:,2]*PIV;O=piv-Rc[:,2]*PIV
    B=lambda g:O+Rc@(SC*jnp.array([g,1.,1.]));R=arm(B(1.),Rc,1.,q[9:18]);L=arm(B(-1.),Rc,-1.,q[19:28])
    g=q[18];R['haft']=R['h']*jnp.cos(g)+R['r']*jnp.sin(g);R['edge']=R['h']*jnp.sin(g)-R['r']*jnp.cos(g)
    return dict(Rp=Rp,Rc=Rc,hip=hip,O=O,R=R,L=L,head=O+Rc@jnp.array([0,.03,.76]))
# ---- weights: kilograms at points
# kilograms along each weapon, by metres from the middle of the grip (minus is behind the hand)
ARMS=dict(sword=[(-.12,.38),(.05,.36),(.25,.20),(.50,.15),(.78,.10)],axe=[(-.15,.12),(.10,.13),(.35,.13),(.58,.72)],mace=[(-.15,.14),(.10,.16),(.35,.15),(.60,.85)],spear=[(-.90,.25),(-.45,.28),(.0,.30),(.45,.28),(.90,.25),(1.25,.34)],great=[(-.32,.45),(-.08,.50),(.20,.45),(.55,.40),(1.0,.40)])
SHIELD=[False]# a round board of .33 m held by its middle, 3.2 kg
SWORD=list(ARMS['sword'])
# a weapon for two hands: how far up the shaft from the right hand the left may hold (it may slide between)
TWO=dict(spear=(.30,.78),great=(-.34,-.20));both=[None]
ALONG=dict(spear=(-.75,-.45,-.15,.25,.60,1.0),great=(-.30,.15,.40,.70,1.05));along=[None]
def take(w,shield=False):SWORD[:]=ARMS[w];both[0]=None if shield else TWO.get(w);along[0]=ALONG.get(w,(-.13,.15,.35,.55,.80));SHIELD[0]=shield
def grip2(f):
    """the left hand's hold on the shaft: 0 when the palm is on it with the thumb towards the point"""
    lo,hi=both[0];R,L=f['R'],f['L'];v=L['H']-R['H'];s=v@R['haft'];p=v-s*R['haft'];a=jnp.cross(L['h'],L['r'])
    return 900*(p**2).sum()+300*(jax.nn.relu(lo-s)**2+jax.nn.relu(s-hi)**2)+7*(R['haft']@a)**2+7*jax.nn.relu(.30-R['haft']@L['r'])**2
def masses(q,feet):
    f=fk(q);pts=[];m=[]
    def add(p,w):pts.append(p);m.append(w)
    Rp,Rc,h,O=f['Rp'],f['Rc'],f['hip'],f['O']
    for s in(1,-1):add(h+Rp@jnp.array([.09*s,0,.03]),5.)
    add(O+Rc@jnp.array([0,.02,.16]),7.)
    for s in(1,-1):
        for t in(1,-1):add(O+Rc@jnp.array([.12*s,.07*t,.34]),5.5)
    add(f['head'],5.5)
    for A in(f['R'],f['L']):
        add(A['S']+A['z1']*.08,1.2);add(A['S']+A['z1']*.21,1.1);add(A['E']+A['z2']*.06,.8);add(A['E']+A['z2']*.18,.6);add(A['H'],.5)
    for r,w in SWORD:add(f['R']['H']+f['R']['haft']*r,w)
    if SHIELD[0]:
        L=f['L'];c=L['H']+L['h']*.05;x=jnp.cross(L['r'],L['h'])
        for u in(L['r'],-L['r'],x,-x):add(c+u*.20,.8)
    for i,s in((0,1),(1,-1)):
        j=h+Rp@jnp.array([.10*s,0,-.02]);a=feet[i,:3]+jnp.array([0,-.01,.05]);add(j+(a-j)*.38,7.5);add(j+(a-j)*.78,3.3);add(a,1.)
    return jnp.stack(pts),jnp.array(m)
# ---- what each joint can do: [low, high, at ease, how much it minds, strength N m]
J=dict(tw=(-.60,.60,0,.6,140),flex=(-.22,.75,.06,1.,230),side=(-.32,.32,0,1.5,170),
 elev=(-.06,.55,.02,2.,110),prot=(-.35,.45,.05,1.5,110),a=(-2.3,2.3,0,.10,80),b=(-2.3,2.3,0,.10,80),tw_=(-.95,.95,0,.8,50),elb=(.14,2.45,1.35,.12,65),pron=(-1.25,1.25,0,.35,14),dev=(-.62,.32,-.12,1.2,17),wrist=(-.95,.60,-.15,1.,13),grip=(.42,1.40,1.05,1.5,11),
 yaw=(-1.1,1.1,0,0.,120),tilt=(-.12,.35,.03,2.,1e9),roll=(-.14,.14,0,4.,1e9))
ORD=['yaw','tilt','roll','tw','flex','side','elev','prot','a','b','tw_','elb','pron','dev','wrist','grip','elev','prot','a','b','tw_','elb','pron','dev','wrist']
LO,HI,NE,CW,ST=[jnp.array([0.]*3+[J[k][i] for k in ORD]) for i in range(5)];ST=ST.at[:3].set(1e9)
def bad(f,q,feet,sword=True):
    """how far outside what a body can do: joints, arms through the trunk, blade through himself. 0 for a sound pose"""
    over=jax.nn.relu(q-HI)+jax.nn.relu(LO-q);over=over.at[:3].set(0.);c=(over**2).sum()*60
    for A in(f['R'],f['L']):
        d=A['d'];c+=(60 if both[0] is None else 400)*(jax.nn.relu(-.45-d[1])**2+jax.nn.relu(-.42-d[0])**2)# the upper arm: not far behind him, not far across him
    if both[0] is not None:# a shaft pulls the arms across him: no further than a shoulder goes, told by the chest as check.js does
        for A,g in((f['R'],1.),(f['L'],-1.)):c+=2500*jax.nn.relu(-.49-g*(f['Rc'].T@A['z1'])[0])**2
    def trunk(p,r):v=f['Rc'].T@(p-f['O']);e=1-jnp.sqrt((v[0]/(.205+r))**2+(v[1]/(.165+r))**2+1e-9);w=jax.nn.sigmoid((v[2]+.10)*40)*jax.nn.sigmoid((.56-v[2])*40);return jax.nn.relu(e)**2*w
    def ball(p,o,r):return jax.nn.relu(r-jnp.sqrt(((p-o)**2).sum()+1e-9))**2
    for A in(f['R'],f['L']):
        c+=40*trunk(A['E'],.02)+90*trunk(A['E']+A['z2']*.12,.045)+90*trunk(A['H'],.05)
        for p in(A['H'],A['E']+A['z2']*.12,A['E']):c+=220*ball(p,f['head'],.21)
    R,L=f['R'],f['L']
    two=both[0] is not None
    if two:c+=grip2(f)
    if sword:
        for r in along[0]:
            p=R['H']+R['haft']*r;c+=120*trunk(p,.04)+300*ball(p,f['head'],.22)
            for k in(() if two else (0,.12,.22)):c+=300*ball(p,L['E']+L['z2']*k,.10)
            for i,s in((0,1.),(1,-1.)):
                j=f['hip']+f['Rp']@jnp.array([.10*s,0,-.02]);a=feet[i,:3]
                for k in(.15,.4,.7):c+=250*ball(p,j+(a-j)*k+jnp.array([0,.05,0]),.14)
    for k in(0,.12,.25):
        for l in(0,.12,.25):c+=300*ball(R['E']+R['z2']*k,L['E']+L['z2']*l,.105)
    if SHIELD[0]:# his own shield: his arm and blade go round it, and its rim stays off his body
        n=L['h'];C=L['H']+n*.05;x=jnp.cross(L['r'],n)
        def board(p,m):v=p-C;d=v@n;l=jnp.sqrt(((v-d*n)**2).sum()+1e-9);return jax.nn.relu(1-jnp.sqrt((d/(.06+m))**2+(l/(.32+m))**2+1e-9))**2
        for q_ in(R['E'],R['E']+R['z2']*.13,R['H']):c+=60*board(q_,.05)
        for r in along[0]:c+=60*board(R['H']+R['haft']*r,.02)
        for u in(L['r'],-L['r'],x,-x):c+=60*trunk(C+u*.28,.0)+60*ball(C+u*.28,f['head'],.14)
    for i,s in((0,1.),(1,-1.)):# legs neither overstretched nor squashed
        j=f['hip']+f['Rp']@jnp.array([.10*s,0,-.02]);l=jnp.sqrt(((j-feet[i,:3]-jnp.array([0,-.01,.05]))**2).sum());c+=400*(jax.nn.relu(l-.845)**2+jax.nn.relu(.60-l)**2)
    return c
def ease(q):return (CW*(q-NE)**2)[3:].sum()
G=jnp.array([0,0,9.81])
