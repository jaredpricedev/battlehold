"""film.film(list of (label, setup_js, frames, seconds_between)) -> one contact sheet. Setup js can use two(), go(), run(), F (=Fight), A, B, V."""
import base64,io,sys
from PIL import Image,ImageDraw
from t1 import run as _run
def film(shots,out='sheet.jpg',cols=6,w=300,view=None):
    ims=[]
    def f(pg):
        pg.wait_for_function('window.ready',timeout=60000)
        if view: pg.evaluate('o=>Object.assign(V,o)',view)
        for lab,js,n,dt in shots:
            pg.evaluate('()=>{'+js+'}')
            for k in range(n):
                d=pg.evaluate('dt=>{run(dt);return draw()}',dt);im=Image.open(io.BytesIO(base64.b64decode(d.split(',')[1])));im=im.resize((w,int(w*im.height/im.width)));ImageDraw.Draw(im).text((5,4),f'{lab} {(k+1)*dt:.2f}s',fill=(30,10,10));ims.append(im)
    _run(f,'view.html',700,600)
    if not ims: return print('no frames')
    h=ims[0].height;r=-(-len(ims)//cols);o=Image.new('RGB',(cols*w,r*h))
    for i,im in enumerate(ims): o.paste(im,((i%cols)*w,(i//cols)*h))
    o.save(out,quality=88);print('wrote',out,o.size)
if __name__=='__main__':
    film([('cleave',"two(1,{style:'reaper',w:'w_great'},1,{style:'wall',w:'w_mace'});go('cleave','shield')",6,.14),('cross',"two(1,{style:'twin'},2,{style:'duelist',w:'w_sword'});go('cross','hit')",6,.13),('leap',"go('leap','parry')",6,.14)])
