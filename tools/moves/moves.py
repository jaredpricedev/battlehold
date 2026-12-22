"""moves.py - what each move must achieve, and the ways men have of doing it. Not how: solve.py finds that.
hits: at time t the edge (r metres up the blade) is at a place, moving in a direction at least v m/s fast. point: which way the blade points then.
via: a loose wish on the way (where the blade points at the top of the wind-up). steps: foot (0 right, 1 left), leaves, lands, by how much.
Places are in his own space, metres: x to his right, y ahead, z up, measured from between his feet on guard. The other man stands at y 1.75.
The blow falls (or the parry is there) at the same fraction HIT of every move, whoever makes it. So a man can be anywhere between two ways: his angles are the mix of theirs."""
HIT=.40
# stiff: joints he clenches (times the usual). k: how much he minds effort, jerks and so on. back: how far the wind-up goes. late: his step lands this long after the blow
WAYS=dict(
 # a recruit: square feet, straight clenched arms, sword held up and away from him, weight on his heels. Swings from the arm alone, from far back, and steps after the blow
 raw=dict(T=1.50,Tp=1.20,v=.72,back=2.6,late=.10,lunge=.30,stand=[[.17,.12,0,.10],[-.17,-.12,0,.30]],
  guard=dict(hand=[.16,.52,1.20],aim=[-.05,1.20,2.05],left=[-.24,.34,1.02],hip=.905,turn=.16,lean=-.05,com=[0.,-.05],at=dict(Relev=.24,Lelev=.24)),
  stiff=dict(tw=7,yaw=1,Rwrist=7,Rdev=5,grip=8,Rprot=3,Relev=5,Lelev=5,La=6,Lb=6,Lelb=4),k=dict(effort=.75,jerk=.55,calm=.6,balance=.35),after=dict(point=[-.35,.35,-.85],w=2.,lean=.34)),
 # a master: narrow target, elbow under, point at the other man's face. Little wind-up; the foot lands with the blow
 master=dict(T=1.15,Tp=.95,v=1.0,back=.6,late=-.015,lunge=.44,stand=[[.10,.29,0,-.04],[-.12,-.29,0,.85]],
  guard=dict(hand=[.17,.47,1.06],aim=[-.02,1.75,1.45],left=[-.12,.22,1.14],hip=.855,turn=.58,lean=.08),stiff={},k=dict(calm=1.2)),
 # one with the gift, untaught: stands easy, sword low, one shoulder down, nothing clenched. Then it is simply there: late, loose and very fast, with the whole body behind it
 gift=dict(T=1.12,slow=dict(over=1.28,low=1.08),wind=dict(over=.2),Tp=.85,v=1.0,back=.9,late=-.01,lunge=.46,stand=[[.14,.20,0,.05],[-.15,-.22,0,.62]],
  guard=dict(hand=[.27,.33,.90],aim=[.10,1.55,.72],left=[-.27,.10,.86],hip=.885,turn=.42,lean=.04,com=[-.02,0.]),stiff=dict(tw=.4,yaw=.4,Rwrist=.4,Rdev=.5),k=dict(effort=.8,jerk=1.1,ease=.7)),
)
# a soldier with a spear in both hands: left foot and left hand forward, the butt under his right arm
WAYS['spear']=dict(arm='spear',T=1.20,Tp=1.00,lunge=.42,stand=[[.15,-.32,0,-.80],[-.08,.30,0,.02]],
 guard=dict(hand=[.24,-.04,.99],aim=[.02,2.2,1.42],left=[.17,.48,1.12],hip=.875,turn=-.55,lean=.06),stiff={},k={})
def spear(w):
    T,P=w['T'],w['Tp'];t,p=T*HIT,P*HIT;L=w['lunge'];step=[(1,t-.28,t-.01,0.,L,0.),(1,t+.20,t+.48,0.,-L,0.)]
    A=lambda at,point,v=4.2,wind=(.02,1.,.12):dict(T=T,hit=t,hits=[dict(t=t,at=at,dir=point,v=v,r=1.30,edge=0,point=point,pw=60)],via=[dict(t=t*.5,point=list(wind),w=1.5)],steps=step)
    G=lambda hand,point,hold=.14:dict(T=P,hit=p,via=[dict(t=p-.02,hold=hold,hand=hand,point=point,w=2.5)],steps=[])
    return dict(thrust=A([.02,2.06,1.32],[-.05,1.,.08]),over=A([.02,1.97,1.54],[-.05,1.,.24],wind=(.02,1.,.20)),low=A([.0,1.98,.80],[-.05,1.,-.20],wind=(.0,1.,-.05)),
     high=G([.26,.14,1.52],[-.78,.60,.08]),side=G([.06,.10,1.00],[-.36,.72,.60]),out=G([.02,.08,1.02],[.16,.80,.58]),down=G([.20,.10,1.16],[-.22,.86,-.46]))
# ---- a shield on the left arm: left foot forward, the board between him and the other man, the weapon ready behind it. Blocks are the shield's
WAYS['rawS']=dict(shield=True,T=1.50,Tp=1.15,v=.72,back=2.2,late=.10,lunge=.28,stand=[[.17,-.12,0,-.35],[-.17,.12,0,-.05]],
 guard=dict(hand=[.36,.10,1.26],aim=[.20,1.0,2.6],left=[-.10,.36,1.32],face=[.05,.98,.12],facew=20,hip=.905,turn=-.10,lean=-.04,com=[0.,-.04],at=dict(Relev=.22,Lelev=.26)),
 stiff=dict(tw=7,Rwrist=7,Rdev=5,grip=8,Rprot=3,Relev=5,Lelev=5),k=dict(effort=.75,jerk=.55,calm=.6,balance=.35),after=dict(point=[-.30,.45,-.80],w=1.6,lean=.32))
WAYS['masterS']=dict(shield=True,T=1.15,Tp=.90,v=.95,back=.6,late=-.015,lunge=.42,stand=[[.14,-.28,0,-.78],[-.10,.29,0,.0]],
 guard=dict(hand=[.33,.16,1.08],aim=[.05,1.7,1.72],left=[-.17,.44,1.20],face=[-.05,.98,.14],facew=20,hip=.855,turn=-.38,lean=.08),stiff={},k=dict(calm=1.2))
WAYS['giftS']=dict(shield=True,T=1.18,Tp=.85,v=.95,back=.5,late=-.01,lunge=.44,stand=[[.16,-.22,0,-.62],[-.13,.21,0,-.03]],
 guard=dict(hand=[.36,.08,.90],aim=[.30,1.5,.80],left=[-.32,.32,.98],face=[-.30,.90,-.05],facew=14,hip=.885,turn=-.22,lean=.04,com=[-.02,0.]),stiff=dict(tw=.4,yaw=.4,Rwrist=.4,Rdev=.5),k=dict(effort=.8,ease=.7))
# ---- a spear in the right hand alone, over or beside the shield
WAYS['rawP']={**WAYS['rawS'],'arm':'spear','T':1.40,'guard':{**WAYS['rawS']['guard'],'hand':[.32,.04,1.12],'aim':[.05,2.0,1.60]}}
WAYS['masterP']={**WAYS['masterS'],'arm':'spear','T':1.10,'guard':{**WAYS['masterS']['guard'],'hand':[.31,.04,1.06],'aim':[.0,2.1,1.45]}}
# ---- both hands on a long hilt or haft, the left at its end: greatsword, poleaxe, maul
WAYS['raw2']=dict(arm='great',T=1.70,Tp=1.25,v=.70,back=2.2,late=.10,lunge=.30,stand=[[.17,-.12,0,-.35],[-.17,.12,0,.0]],
 guard=dict(hand=[.20,.40,1.20],aim=[.10,.95,2.3],left=[.14,.24,1.02],face=[.35,.75,.45],facew=0,hip=.905,turn=-.05,lean=-.04,com=[0.,-.04],at=dict(Relev=.22,Lelev=.22)),
 stiff=dict(tw=6,Rwrist=6,Rdev=4,Relev=5,Lelev=5),k=dict(effort=.65,jerk=.55,calm=.6,balance=.35),after=dict(point=[-.30,.45,-.80],w=1.6,lean=.36))
WAYS['master2']=dict(arm='great',T=1.32,Tp=1.00,v=.90,back=.8,late=-.015,lunge=.42,stand=[[.14,-.28,0,-.78],[-.10,.29,0,.0]],
 guard=dict(hand=[.16,.38,1.08],aim=[.0,1.8,1.75],left=[.14,.17,1.00],facew=0,hip=.855,turn=-.25,lean=.08),stiff={},k={})
def lunge(w,t):l=w['late'];return [(1,max(.04,t-.27+l),t+l,0.,w['lunge'],0.),(1,t+.20+max(0,l),min(w['T']-.04,t+.46+max(0,l)),0.,-w['lunge'],0.)]
def shield(w):
    """what a shield stops, whatever is in the other hand"""
    P=w['Tp'];p=P*HIT;G=lambda left,face,hold=.15:dict(T=P,hit=p,via=[dict(t=p-.02,hold=hold,left=left,face=face,w=2.5)],steps=[])
    return dict(high=G([-.06,.42,1.58],[.03,.76,.62]),side=G([-.30,.36,1.24],[-.50,.86,.06]),out=G([.06,.46,1.26],[.42,.90,.06]),down=G([-.18,.44,.84],[-.25,.96,-.10]))
def cuts(w,far,y,m=.60,back=True):
    """blows with the left foot forward. far: how far up the blade; y: how far ahead it lands"""
    T=w['T'];t=T*HIT;v,b=w['v'],w['back'];up=t*.52;af=[dict(t=t+.16,**w['after'])] if 'after' in w else [];y+=w['lunge']-.42
    A=lambda at,dir,sp,point,wind,**k:dict(T=T,hit=t,via=[dict(t=up,point=wind,w=b)]+af,hits=[dict(t=t,at=at,dir=dir,v=sp*v,point=point,r=far,**k)],steps=lunge(w,t))
    o=dict(over=A([.02,y,1.56],[-.12,.45,-1.],12.5,[-.05,.90,.40],[.15,-.70,.70]),right=A([.05,y-.04,1.30],[-1.,.35,-.25],12.,[.15,.98,.10],[.75,-.45,.55]),low=A([.05,y-.10,.80],[-.90,.35,-.45],10.5,[.12,.93,-.34],[.70,-.35,.62]))
    if back:o['back']=A([-.03,y-.04,1.30],[1.,.25,-.20],11.,[-.15,.98,.10],[-.75,-.40,.55])
    return o
def stabs(w,far,y,high=True,v=4.):
    T=w['T'];t=T*HIT;v*=w['v'];y+=w['lunge']-.42;A=lambda at,point,wind:dict(T=T,hit=t,via=[dict(t=t*.5,point=wind,w=1.5)],hits=[dict(t=t,at=at,dir=point,v=v,r=far,edge=0,point=point,pw=60)],steps=lunge(w,t))
    o=dict(thrust=A([.04,y,1.32],[-.06,1.,.06],[.0,1.,.08]))
    if high:o|=dict(over=A([.04,y-.04,1.56],[-.06,1.,.12],[.0,1.,.18]),low=A([.0,y-.10,.82],[-.05,1.,-.22],[.0,1.,-.02]))
    return o
def moves(way):
    w=WAYS[way]
    if way=='spear':return spear(w)
    if way in('rawS','masterS','giftS'):return {**cuts(w,.60,1.44,back=False),**stabs(w,.84,1.62,high=False),**shield(w)}
    if way in('rawP','masterP'):return {**stabs(w,1.30,1.98),**shield(w)}
    if way in('raw2','master2'):
        P=w['Tp'];p=P*HIT;G=lambda hand,point,hold=.16:dict(T=P,hit=p,via=[dict(t=p-.02,hold=hold,hand=hand,point=point,w=2.5)],steps=[])
        return {**cuts(w,.90,1.72),**stabs(w,1.20,1.96,high=False),**dict(high=G([.22,.42,1.56],[-.80,.48,.25]),side=G([-.10,.44,1.10],[.02,.34,.94]),out=G([.30,.42,1.12],[.0,.34,.94]),down=G([.02,.46,1.04],[-.30,.48,-.78]))}
    T,P=w['T'],w['Tp'];t,p=T*HIT,P*HIT;v,b,l=w['v'],w['back'],w['late'];L=w['lunge'];up=t*.52
    step=[(0,max(.04,t-.27+l),t+l,0.,L,0.),(0,t+.20+max(0,l),min(T-.04,t+.46+max(0,l)),0.,-L,0.)];af=[dict(t=t+.16,**w['after'])] if 'after' in w else []
    def slower(m,k):# out of a low guard the way up is long: the same blow, given more time
        s=lambda h:{**h,**{x:h[x]*k for x in('t',) if x in h}};return {**m,'T':m['T']*k,'hit':m['hit']*k,'hits':[s(h) for h in m['hits']],'via':[s(h) for h in m['via']],'steps':[(f,a*k,b*k,x,y,r) for f,a,b,x,y,r in m['steps']]}
    A=lambda at,dir,sp,point,wind,**k:dict(T=T,hit=t,via=[dict(t=up,point=wind,w=k.pop('w',b))]+af,hits=[dict(t=t,at=at,dir=dir,v=sp*v,point=point,**k)],steps=step)
    G=lambda hand,point,hold=.16:dict(T=P,hit=p,via=[dict(t=p-.02,hold=hold,hand=hand,point=point,w=2.5)],steps=[])
    y=1.62 if L>.4 else 1.46
    o=dict(
     over=A([0.,y,1.56],[-.15,.45,-1.],13,[-.05,.90,.40],[.15,-.75,.65],w=w.get('wind',{}).get('over',b)),
     right=A([.03,y-.04,1.30],[-1.,.30,-.25],13,[.15,.98,.10],[.75,-.50,.50]),
     back=A([-.03,y-.04,1.30],[1.,.25,-.20],11.5,[-.15,.98,.10],[-.80,-.45,.45]),
     low=A([.05,y-.08,.78],[-.90,.35,-.45],11.5,[.12,.93,-.34],[.70,-.35,.62]),
     thrust={**A([0.,y+.16,1.30],[0.,1.,.03],3.6,[-.03,1.,.06],[-.05,1.,.05],r=.84,edge=0,pw=60)},
     high=G([.24,.44,1.62],[-.88,.34,.30]),
     side=G([-.20,.46,1.12],[.04,.34,.94]),
     out=G([.38,.44,1.12],[-.02,.34,.94]),
     down=G([-.02,.48,1.00],[-.42,.42,-.80]))
    return {k:slower(m,w['slow'][k]) if k in w.get('slow',{}) else m for k,m in o.items()}
