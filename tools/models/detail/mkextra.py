from mesh import *
import sys
out={};t0=time.time();L.bare(1)
def piece(name,idn,subs,tri,h=.006):
    S=[]
    for part,mats,lo,hi in subs:
        for m in mats:
            r=surf(5,idn,0,part,m,lo,hi,h,.03)
            if r is not None and len(r[1])>4: S.append((part,m,r))
    ar=[np.linalg.norm(np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]),axis=1).sum()**.75 for _,_,(v,t) in S];tot=sum(ar)
    wn=[x*(2.0 if m==13 else 1) for (_,m,_),x in zip(S,ar)];totn=sum(wn)
    n=[];f=[]
    for (part,m,(v,t)),x,xn in zip(S,ar,wn):
        for q,l in ((0,n),(1,f)):
            if q==1 and x/tot<.04: continue
            r=finish(5,idn,0,part,m,v,t,max((tri[q]*xn/totn) if q==0 else tri[q]*x/tot,40 if q==0 else 12),.03,.004)
            if r: l.append((*r,m,part))
    out[name+'_near']=pack(n,2.5);out[name+'_far']=pack(f,2.5)
    print(name,out[name+'_near']['t']//3,out[name+'_far']['t']//3,int(time.time()-t0),flush=True)
TOR=((-.32,-.34,.00),(.32,.34,.66))
def torso(name,i,mats,tri,lo=(-.32,-.34,.0),hi=(.32,.34,.66)): piece(name,i,[(1,mats,lo,hi)],tri)
def both(name,i,mats,tri,lo,hi,pr=5,pl=3,h=.006):  # lo/hi given for the right side (x>0); mirrored for the left
    mx=lambda a,b:((-b[0],a[1],a[2]),(-a[0],b[1],b[2]))
    l2,h2=mx(lo,hi)
    piece(name,i,[(pr,mats,lo,hi),(pl,mats,l2,h2)],tri,h)
def shield(name,i,mats,tri): piece(name,i,[(13,mats,(-.4,-.15,-.65),(.4,.2,.65))],tri,.003)
ALL={
 'x_brig':lambda:torso('x_brig',0,(3,5,13),(620,100),(-.32,-.34,1.04),(.32,.34,1.44)) if False else piece('x_brig',0,[(1,(3,5,13),(-.32,-.34,1.04),(.32,.34,1.44))],(620,100)),
 'x_belt':lambda:piece('x_belt',12,[(1,(5,13,16),(-.45,-.45,.68),(.45,.45,1.15))],(1100,110),.0032),
 'x_pauld2':lambda:both('x_pauld2',6,(7,8,13),(900,100),(.02,-.25,1.1),(.5,.25,1.7),h=.004),
 'sh_tower':lambda:shield('sh_tower',21,(7,10,13),(1450,150)),
 'x_lam':lambda:piece('x_lam',1,[(1,(5,7),(-.32,-.34,1.04),(.32,.34,1.44))],(520,90)),
 'x_plate':lambda:piece('x_plate',2,[(1,(5,8,13),(-.32,-.34,1.04),(.32,.34,1.62))],(560,100)),
 'x_tabard':lambda:piece('x_tabard',3,[(1,(3,27),(-.2,-.34,.6),(.2,.34,1.66))],(560,100)),
 'x_pauld1':lambda:piece('x_pauld1',5,[(5,(8,13),(.02,-.25,1.1),(.5,.25,1.7))],(420,80)),
 'x_bracer':lambda:both('x_bracer',7,(5,13),(420,80),(.3,-.2,.9),(.75,.1,1.4),6,4),
 'x_greave':lambda:both('x_greave',8,(5,8,13),(640,100),(.0,-.2,.05),(.3,.3,.7),11,8),
 'sh_buck':lambda:shield('sh_buck',20,(7,8,13),(860,90)),
 'sh_heat':lambda:shield('sh_heat',22,(7,10,13),(1300,130)),
 'x_scale':lambda:piece('x_scale',4,[(1,(7,8,5),(-.45,-.34,1.24),(.45,.34,1.7))],(620,110)),
 'x_roll':lambda:piece('x_roll',9,[(1,(3,16,5,13),(-.3,-.45,1.06),(.3,.1,1.55))],(480,80)),
 'x_sash':lambda:piece('x_sash',11,[(1,(3,),(-.32,-.34,.64),(.32,.34,1.5))],(420,70)),
 'x_scarf':lambda:piece('x_scarf',13,[(1,(3,),(-.28,-.28,1.1),(.28,.28,1.7))],(480,80)),
 'x_trophy':lambda:piece('x_trophy',14,[(1,(5,13,16,27),(-.25,-.02,1.03),(.25,.3,1.5))],(420,80)),
}
sel=sys.argv[1:] or list(ALL)
import os
if os.path.exists('out/men_extra.json') and sys.argv[1:]: out.update(json.load(open('out/men_extra.json')))
for k in sel: ALL[k]()
json.dump(out,open('out/men_extra.json','w'));print('size',os.path.getsize('out/men_extra.json')/1e6,int(time.time()-t0))
