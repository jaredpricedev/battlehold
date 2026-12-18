import sys
import sys,os;sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'));from t1 import run
W=int(sys.argv[1]) if len(sys.argv)>1 else 1280;H=int(sys.argv[2]) if len(sys.argv)>2 else 800;tag=sys.argv[3] if len(sys.argv)>3 else 'd'
def shot(pg,n):pg.wait_for_timeout(600);pg.screenshot(path=f'/tmp/fl_{tag}_{n}.png');print('shot',n)
def st(pg):return pg.evaluate("()=>({t:+Camp.S.t.toFixed(1),coin:Camp.S.coin,men:Camp.alive().length,paused:!!Camp.paused,battle:!document.getElementById('battle').hidden,renown:Camp.S.renown})")
def f(pg):
    pg.wait_for_timeout(2500);pg.evaluate("localStorage.clear()")
    pg.get_by_text('Mercenary sergeant').first.click();pg.get_by_text('Ride out').first.click();pg.wait_for_timeout(1200)
    try: pg.locator('#ui button:has-text("×")').first.click(timeout=1500)
    except Exception: pass
    # chase the nearest bandit party
    print(pg.evaluate("()=>{const P=Camp.S.world.parties.filter(p=>p.kind==='bandits'),me=Camp.S.party;P.sort((a,b)=>Math.hypot(a.x-me.x,a.y-me.y)-Math.hypot(b.x-me.x,b.y-me.y));const p=P[0];if(!p)return 'none';me.x=p.x+3;me.y=p.y+1.5;me.at=null;Camp.World.chase(p.id);return p.name+' '+p.men.length+' at '+Math.hypot(p.x-me.x,p.y-me.y).toFixed(1)+'km'}"))
    for i in range(120):
        pg.wait_for_timeout(500);s=st(pg)
        if s['paused'] or s['battle']:break
    print('after chase',s);shot(pg,3)
    try:
        pg.get_by_role('button',name='Fight').first.click(timeout=3000);print('clicked Fight')
    except Exception as e: print('no fight button',str(e)[:120])
    pg.wait_for_timeout(9000);shot(pg,4)
    try: pg.get_by_text('Fast').first.click(timeout=1500)
    except Exception: pass
    for i in range(90):
        pg.wait_for_timeout(1000)
        done=pg.evaluate("()=>!!document.querySelector('#battle') && /Ride on/.test(document.getElementById('battle').innerText+document.getElementById('ui').innerText)")
        if done:break
    shot(pg,5);print('battle text',pg.evaluate("()=>document.getElementById('battle').innerText.slice(0,500)"))
    try: pg.get_by_role('button',name='Ride on').first.click(timeout=3000)
    except Exception as e: print('no ride on',str(e)[:100])
    pg.wait_for_timeout(1500);shot(pg,6);print('end',st(pg))
    print(pg.evaluate("()=>Camp.S.log.slice(-8).map(e=>e.text).join(' | ')"))
run(f,'campaign.html',W,H)
