import http.server,threading,sys,os,fcntl
import tempfile,time
_HERE=os.path.dirname(os.path.abspath(__file__))
def _slot():  # at most BH_RENDERS (default 2) renders at a time on this machine
    fs=[open(os.path.join(tempfile.gettempdir(),f'battlehold-render-{i}.lock'),'w') for i in range(int(os.environ.get('BH_RENDERS','2')))]
    while True:
        for f in fs:
            try: fcntl.flock(f,fcntl.LOCK_EX|fcntl.LOCK_NB);return f
            except OSError: pass
        time.sleep(.2)
_L=_slot()
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k): super().__init__(*a,directory=os.path.join(_HERE,'..','web'),**k)
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),Q);threading.Thread(target=srv.serve_forever,daemon=True).start()
def _chrome(p):  # the bundled browser if it is there, else the machine's own
    own='/opt/pw-browsers/chromium'
    return None if os.path.exists(p.chromium.executable_path) else os.environ.get('BH_CHROME') or (own if os.path.exists(own) else None)
def run(fn,url='index.html',w=1280,h=860,dpr=1):
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=_chrome(p),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);pg=b.new_context(viewport={'width':w,'height':h},device_scale_factor=dpr).new_page();e=[]
        pg.on('console',lambda m:e.append(m.text) if m.type in('error','warning') else None);pg.on('pageerror',lambda x:e.append('PE '+str(x)))
        pg.goto(f'http://127.0.0.1:{srv.server_port}/'+url,wait_until='commit')
        try: fn(pg)
        except Exception as x: print('EX',str(x)[:500])
        print('errors',e[:6]);b.close()
