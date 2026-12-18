from mesh import *
import math
src=open('mkbows.py').read().split("out=json.load")[0];exec(src)
w=json.load(open('world.json'));P=[]
rg=np.random.default_rng(7)
for i in range(4):
    x=-.84+i*.56+rg.uniform(-.05,.05);L=rg.uniform(1.5,1.75);a=np.array((x,-.22,-.06));d=nrmz(np.array((rg.uniform(-.09,.09),.34,.94)));P.append(tubeP([a,a+d*(L-.34)],[.060,.052],7,M['WOOD'],ref=(1,0,0)));P.append(tubeP([a+d*(L-.36),a+d*L],[.054,.004],7,M['PLUME'],ref=(1,0,0)))
for y,z,q in((-.08,.42,.03),): P.append(tubeP([(-1.0,y,z+q),(1.0,y,z-q)],.030,6,M['WOOD'],ref=(0,0,1)))
for x in(-.84,.84): P.append(tubeP([(x,.50,-.05),(x*.97,-.04,.62)],.036,6,M['WOOD'],ref=(1,0,0)))
w['stake']=pack(P,10);json.dump(w,open('world.json','w'));json.dump(w,open('out/world.json','w'));print(w['stake']['t']//3)
