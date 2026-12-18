from t1 import run
def f(pg):
    pg.wait_for_function('self.__t&&__t.ready',timeout=90000)
    pg.evaluate('''__t.stop=true;window.run=(s,dt=1/60)=>{for(let t=0;t<s-1e-6;t+=dt){__t.inkStep(dt);Fight.step(dt);__t.camstep(dt)}};0''')
    for m in ('legends','band','muster','alone','shoot','skirmish','battle'):
        print(m,pg.evaluate('''m=>{__t.setMode(m);if(m==='muster')__t.card(__t.S.men[3]);let bad=0;const a=performance.now();for(let i=0;i<25;i++){run(1);for(const x of Fight.men)for(const v of x.M)if(!(Math.abs(v)<500)){bad++;break}}__t.draw();return{bad,ms:((performance.now()-a)/1500).toFixed(2),men:Fight.men.length,dead:Fight.men.filter(x=>x.dead).length}}''',m))
    pg.evaluate("__t.setMode('legends');run(6);__t.draw()");pg.screenshot(path='shots/l1.png')
run(f,'index.html',1300,800)
