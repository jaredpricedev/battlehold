import sys,io
import sys,os;sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'));from t1 import run
from PIL import Image
W=int(sys.argv[1]) if len(sys.argv)>1 else 1280;H=int(sys.argv[2]) if len(sys.argv)>2 else 800;tag=sys.argv[3] if len(sys.argv)>3 else 'd'
def shot(pg,n):pg.wait_for_timeout(700);pg.screenshot(path=f'/tmp/fl_{tag}_{n}.png');print('shot',n)
def f(pg):
    pg.wait_for_timeout(2500)
    pg.evaluate("localStorage.clear()")
    cards=pg.locator('#ui button, #ui [role=button], #ui .card').all();print('clickables',len(cards))
    # pick the sergeant card and ride out
    pg.get_by_text('Mercenary sergeant').first.click();pg.get_by_text('Ride out').first.click();pg.wait_for_timeout(1500)
    shot(pg,1)
    v=pg.evaluate("()=>{const v=Camp.S.world.places.filter(p=>p.kind==='village');return v.map(p=>p.id+':'+p.name).join(',')}");print('villages',v)
    pg.evaluate("()=>{const v=Camp.S.world.places.find(p=>p.kind==='village');Camp.World.goTo(v.id)}")
    for i in range(60):
        pg.wait_for_timeout(500)
        st=pg.evaluate("()=>({t:Camp.S.t.toFixed(1),moving:Camp.S.party.moving,paused:!!Camp.paused,battle:!document.getElementById('battle').hidden})")
        if st['paused'] or st['battle']: break
    print('state',st);shot(pg,2)
    print(pg.evaluate("()=>JSON.stringify({coin:Camp.S.coin,men:Camp.alive().length,parties:Camp.S.world.parties.length,contracts:Camp.S.contracts.length})"))
run(f,'campaign.html',W,H)
