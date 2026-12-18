# long unattended run of every scene, no drawing, then one drawn frame each
from t1 import run
def f(pg):
    pg.wait_for_function('self.__t&&__t.ready',timeout=90000)
    pg.evaluate('''__t.stop=true;window.run=(s,dt=1/60)=>{for(let t=0;t<s-1e-6;t+=dt){__t.inkStep(dt);Fight.step(dt);__t.camstep(dt)}}''')
    for m,w,t in (('muster',None,20),('duel',None,60),('skirmish',None,120),('band',None,120),('shoot',None,200),('alone','legend',60),('alone','gifted',60),('battle',None,60)):
        print(m,w or '',pg.evaluate('''([m,w,t])=>{if(w)__t.who=w;__t.setMode(m);if(m==='muster')__t.card(__t.S.men[4]);const a=performance.now();let bad=0,far=0;for(let i=0;i<t;i++){run(1);for(const x of Fight.men){for(const v of x.M)if(!(Math.abs(v)<500)){bad++;break}if(!x.dead&&Math.hypot(x.x+2,x.y+27)>60)far++}if(m==='muster'&&i%6===5)__t.card(__t.S.men[i%12])}const ms=(performance.now()-a)/t/60;__t.draw();return{ms:+ms.toFixed(3),bad,far,men:Fight.men.length,dead:Fight.men.filter(x=>x.dead).length,stuck:Fight.stuck.length,arrows:Fight.arrows.length,wave:__t.S.wave,round:__t.S.round,say:[...document.querySelectorAll("#say li")].slice(0,2).map(l=>l.textContent)}}''',[m,w,t]))
run(f,'index.html',1200,800)
