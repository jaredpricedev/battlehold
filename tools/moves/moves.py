"""moves.py - what each move of the one-handed sword must achieve. Not how: solve.py finds that.
hits: at time t the edge (r metres up the blade) is at a place, moving in a direction at least v m/s fast. point: which way the blade points then.
via: a loose wish on the way (where the blade points at the top of the wind-up). steps: foot (0 right, 1 left), leaves, lands, by how much.
Places are in his own space, metres: x to his right, y ahead, z up, measured from between his feet on guard. The other man stands at y 1.6."""
LUNGE=[(0,.20,.44,.0,.42,0.),(0,.66,.92,.0,-.42,0.)]
M=dict(
 over=dict(T=1.20,hits=[dict(t=.46,at=[.0,1.52,1.58],dir=[-.15,.45,-1.],v=13,point=[-.05,.90,.40])],via=[dict(t=.24,point=[.15,-.75,.65],w=1.)],steps=LUNGE),
 right=dict(T=1.20,hits=[dict(t=.46,at=[.05,1.48,1.28],dir=[-1.,.30,-.25],v=13,point=[.15,.98,.10])],via=[dict(t=.24,point=[.75,-.50,.50],w=1.)],steps=LUNGE),
 back=dict(T=1.20,hits=[dict(t=.46,at=[-.05,1.46,1.28],dir=[1.,.25,-.20],v=11.5,point=[-.15,.98,.10])],via=[dict(t=.24,point=[-.80,-.45,.45],w=4.)],steps=LUNGE),
 thrust=dict(T=1.15,hits=[dict(t=.44,at=[.0,1.72,1.30],dir=[0.,1.,.03],v=3.6,r=.84,edge=0,point=[-.03,1.,.06],pw=60)],via=[dict(t=.22,point=[-.05,1.,.05],w=1.5)],steps=[(0,.16,.44,.0,.50,0.),(0,.64,.92,.0,-.50,0.)]),
 high=dict(T=1.00,via=[dict(t=.26,hold=.16,hand=[.24,.42,1.66],point=[-.88,.30,.30],w=2.5)],steps=[]),
 side=dict(T=.95,via=[dict(t=.24,hold=.14,hand=[-.22,.46,1.12],point=[.02,.30,.95],w=2.5)],steps=[]),
)
