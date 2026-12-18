import http.server,threading,sys,os,fcntl
_HERE=os.path.dirname(os.path.abspath(__file__));_L=open('/tmp/render.lock','w');fcntl.flock(_L,fcntl.LOCK_EX)  # one render at a time on this machine
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k): super().__init__(*a,directory=os.path.join(_HERE,'..','web'),**k)
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8124),Q);threading.Thread(target=srv.serve_forever,daemon=True).start()
def run(fn,url='index.html',w=1280,h=860,dpr=1):
    with sync_playwright() as p:
        b=p.chromium.launch(args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);pg=b.new_context(viewport={'width':w,'height':h},device_scale_factor=dpr).new_page();e=[]
        pg.on('console',lambda m:e.append(m.text) if m.type in('error','warning') else None);pg.on('pageerror',lambda x:e.append('PE '+str(x)))
        pg.goto('http://127.0.0.1:8124/'+url,wait_until='commit')
        try: fn(pg)
        except Exception as x: print('EX',str(x)[:500])
        print('errors',e[:6]);b.close()
