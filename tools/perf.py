"""Cost of one engine step in the 500-man battle, in ms, for four spans of four seconds. python3 tools/perf.py"""
from t1 import run
def f(pg):
    pg.wait_for_function('self.__t&&__t.ready',timeout=90000)
    print('ms per step',pg.evaluate("""()=>{__t.stop=true;__t.setMode('battle');const r=[];for(let k=0;k<4;k++){const a=performance.now();for(let i=0;i<240;i++)Fight.step(1/60);r.push(+((performance.now()-a)/240).toFixed(2))}return r}"""))
run(f)
