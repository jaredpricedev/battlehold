"""Screenshot the campaign page. Usage:
python3 cshot.py out.png [W H] [js run before the shot] [seconds to wait]
The page is served from ./out by t1.py. Console errors are printed by t1.run."""
import sys,io
import sys,os;sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'));from t1 import run
out=sys.argv[1];W=int(sys.argv[2]) if len(sys.argv)>2 else 1280;H=int(sys.argv[3]) if len(sys.argv)>3 else 800
js=sys.argv[4] if len(sys.argv)>4 else '';wait=float(sys.argv[5]) if len(sys.argv)>5 else 1.5
def f(pg):
    pg.wait_for_timeout(int(wait*1000))
    if js:print('js ->',pg.evaluate('()=>{'+js+'}'))
    pg.wait_for_timeout(600)
    pg.screenshot(path=out);print('wrote',out)
run(f,'campaign.html',W,H)
