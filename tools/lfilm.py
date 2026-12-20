"""Lead's film tool: run a page mode, take screenshots every `gap` seconds of fight time, write a contact sheet.
python3 lfilm.py out.jpg mode frames gap start [zoom] [W] [H]
zoom: camera z (smaller = closer), or 0 to leave the page's own camera."""
import sys, io, json
from t1 import run
from PIL import Image
out, mode = sys.argv[1], sys.argv[2]
N, gap, start = int(sys.argv[3]), float(sys.argv[4]), float(sys.argv[5])
zoom = float(sys.argv[6]) if len(sys.argv) > 6 else 0
W = int(sys.argv[7]) if len(sys.argv) > 7 else 1300
H = int(sys.argv[8]) if len(sys.argv) > 8 else 800
JS = sys.argv[9] if len(sys.argv) > 9 else ''
ims, log = [], []


def f(pg):
    pg.wait_for_function('self.__t&&__t.ready', timeout=90000)
    pg.evaluate('''__t.stop=true;window.run=(s,dt=1/60)=>{for(let t=0;t<s-1e-6;t+=dt){__t.inkStep(dt);Fight.step(dt);__t.camstep(dt)}}''')
    pg.evaluate("__t.setMode('%s')" % mode)
    if zoom:
        pg.evaluate('__t.cam.z=%f;__t.cam.zLock=1' % zoom)
    pg.evaluate('run(%f)' % start)
    if JS:
        print('js ->', pg.evaluate(JS))
    for i in range(N):
        pg.evaluate('__t.draw()')
        ims.append(Image.open(io.BytesIO(pg.screenshot())))
        st = pg.evaluate('''(()=>{const F=Fight,W=self.Wounds,G=self.Gore;return {t:+F.T.toFixed(1),men:F.men.length,dead:F.men.filter(m=>m.dead).length,
          maim:F.men.filter(m=>m.maim&&!m.dead).length,lost:F.men.filter(m=>m.lost).length,pieces:G?G.pieces.length:-1,
          berr:self.Blood&&Blood.err?String(Blood.err):null,werr:F.wreckErr?String(F.wreckErr):null,wc:F.wreckCount||null}})()''')
        log.append(st)
        if i < N - 1:
            pg.evaluate('run(%f)' % gap)


run(f, 'index.html', W, H)
print(json.dumps(log))
if ims:
    cols = 2
    w = W // 2
    th = [im.resize((w, int(w * im.height / im.width))) for im in ims]
    h = th[0].height
    r = -(-len(th) // cols)
    o = Image.new('RGB', (cols * w, r * h))
    for i, im in enumerate(th):
        o.paste(im, ((i % cols) * w, (i // cols) * h))
    o.save(out, quality=85)
    print(out, o.size)
