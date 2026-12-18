import sys,io,json
from t1 import run
from PIL import Image,ImageDraw
W=int(sys.argv[1]) if len(sys.argv)>1 else 1300;H=int(sys.argv[2]) if len(sys.argv)>2 else 800;out=sys.argv[3] if len(sys.argv)>3 else 'caps.jpg';MAXF=int(sys.argv[4]) if len(sys.argv)>4 else 12;SEED=sys.argv[5] if len(sys.argv)>5 else '4'
ims=[]
def f(pg):
    pg.wait_for_function('self.__t&&__t.ready',timeout=90000)
    pg.evaluate('''__t.stop=true;window.run=(s,dt=1/60)=>{for(let t=0;t<s-1e-6;t+=dt){__t.inkStep(dt);Fight.step(dt);__t.camstep(dt)}};window.vis=()=>{let n=[];for(const m of Fight.men){const b=m.bm;if(!b||m.dead||m.see)continue;for(const c of b.cap)if(Fight.T>=c.at&&Fight.T-c.at<1.2)n.push(m.name+': '+c.txt)}return n}''')
    pg.evaluate("__t.setMode('%s')"%(sys.argv[6] if len(sys.argv)>6 else 'legends'))
    last=-9;t=0;log=[]
    for i in range(400):
        pg.evaluate('run(.2)');t+=.2
        v=pg.evaluate('vis()')
        if v and t-last>=.55 and len(ims)<MAXF:
            pg.evaluate('__t.draw()')
            im=Image.open(io.BytesIO(pg.screenshot()));ims.append(im);last=t;log.append((round(t,1),v))
        if pg.evaluate('Fight.men.some(m=>m.dead&&!m.see)') or len(ims)>=MAXF: break
    print(json.dumps(log))
run(f,'index.html',W,H)
if ims:
    c=2 if W>800 else 4;w=ims[0].width*(1 if W<800 else 0)+ (W//2 if W>800 else W)
    th=[im.resize((w,int(w*im.height/im.width))) for im in ims]
    cols=2 if W>800 else 4;h=th[0].height;r=-(-len(th)//cols);o=Image.new('RGB',(cols*w,r*h))
    for i,im in enumerate(th):o.paste(im,((i%cols)*w,(i//cols)*h))
    o.save(out,quality=85);print(out,o.size)
