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
def moves(way):
    w=WAYS[way]
    if way=='spear':return spear(w)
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
