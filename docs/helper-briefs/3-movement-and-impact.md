# Third round: movement, weight, blocks, legend duels, impact. Read agents/README.md first (poses, clips, film tool), then this.
Made-up medieval world, NO magic: no glowing blades, no energy. The "lightsaber duel" feeling must come from speed, rhythm, weight, blade on blade, sparks, acrobatic footwork and camera.
The player looks from above (pitch about .40-.50), men 60 to 200 px tall: every move must read from its SILHOUETTE. Exaggerate like a good animator: anticipation, follow-through, overlap, squash of the knees, hips leading.

## New engine features (already in your copy of out/fight.js)
- Easing on a key (3rd item): 0 smooth, 1 fast start, 2 fast finish, 3 overshoot then settle, 4 heavy (slow start, very fast end), 5 snap.
- Clip offsets: a clip may carry `off:{hip,torso,head,armR,armL}` in seconds. That group of channels samples the clip at t+off: + leads, - lags. E.g. `off:{hip:.06,torso:.03,armR:-.04}` = hips start the turn, the sword arm whips after. Contact steering still puts the blade at the contact point at Ti, so offsets never break contact.
- `c.rate`: how fast the body follows the clip (default 60, soft clips 16). Lower = floatier.
- `Fight.slowmo(seconds,scale)`: real slow motion, e.g. slowmo(.5,.25). `Fight.hold=s`: hit-stop (time nearly frozen for s). `Fight.hooks.shake(s)`: camera shake. Use sparingly.
- `Fight.EASE`, `Fight.sampleClip`, `Fight.ideal(m,i)` (default foot target), `Fight.foot`, `Fight.STF` (fighting stance foot offsets by style/stance), `Fight.SHN`, `Fight.PAR`, `Fight.OPAR` (default block/parry directions), `Fight.GP/GSP/RP` (guard poses), `Fight.LIE`.

## Hooks (all on Fight.PLUG). Several files share them: ALWAYS wrap, never replace: `const old=PLUG.x;PLUG.x=(...a)=>{ ...; return old?old(...a):undefined }`
- `walk(m,P,dt,T,sp)` replaces the default walking motion of the body (P = the 30-number pose being built this frame; sp = speed 0..1).
- `feet(m,dt)` return true to replace the default stepping for this man this frame. Feet live in `m.feet[i]` = {x,y,z,h,u,pit,sx,sy,sh,d}: u<1 means the foot is in the air, going from (sx,sy) to the target over d seconds. `ideal(m,i)` may return [x,y] to override where a foot wants to be.
- `keys(a,d,q,keys,info)` is called for every attack just before it plays. keys = [[time, pose-object, ease],...] (times from the start of the clip; the engine adds the current pose at time 0). info={Ti (contact time),how ('hit','shield','parry','off','dodge'),o (attack options: quick, flurry, feint...),blocked,v (speed factor),Tw,Ts}. Change keys in place. If you add time before the blow, add the same seconds to EVERY key time and return {shift:seconds}; return {opts:{...}} to add fields to the clip (off, rate...). The defender's answer is timed from the shifted contact.
- `defend(d,a,q,how,info)` return true if you played the defender's clip yourself. info={be (when he starts to move),De (contact time),react,lc (contact point in his own space),C (world point),fh (direction to face),o}. Your clip must keep the blade, shield or off-hand weapon AT C at time De: options `{Ti:De, face:fh, con:{k:'weapon',C,d:[dir of blade, own space],r:(distance from hand to contact point),hold:.05}}` or `con:{k:'shield',C,n:[shield normal],hold:.05}` or `con:{k:'off',C,d,r,hold}`; add `guarding:1` for shield blocks. Look at the shield/parry/off branches in `function attack` for working examples.
- `clash(a,d,q,how,C,dir,push)`: a blow was stopped by shield, blade or off hand at world point C. `wound(a,d,q,C,dir,dmg)`: a blow hit the body.
- `duel0(d,dt)` return true to take full control of a duel this frame. `duel(d,dt,D)` is called at the moment a duel would choose its next blow (after positioning); return true if you handled it. Duel d={a,b,t (timer to next blow),q ([attacker,defender,opts] queued answer),lock,ang,cx,cy (centre the pair drifts around),want (distance wanted),turn,free,age}. Set `d.cho=1` while your choreography controls a duel.
- `tick(dt,men,T)`, `pose(m,P,dt,T)` (small living motion), `kill(a,d)`, `land(a,d,q,how,du)`, `begin(a,d,o)`, `time`, `def`, `can`, `like`: see out/ranks.js.
- `Fight.attack(x,y,{name,how,quick,force,flurry,feint,edge})` starts a blow now and returns its contact time. `how` forces the answer. `force:1` lets it start even if the defender is busy.
- For effects: define `self.FX={draw(g,pr,k,V,mode),stroke(g,m,k,pr,V)}`. main.js calls them on the 2D overlay: g = canvas context, pr([x,y,z]) = screen point, k = pixels per metre.

## Who owns what (5 helpers work at the same time; each delivers ONE file)
- gait.js: walking, running, turning, idle stance, fighting stance, footwork in duels (only when !d.cho).
- weight.js: the body mechanics of every blow (anticipation, hips leading, stepping in, follow-through, recovery, the attacker's rebound when blocked).
- defense.js: how men block, parry and catch (many variants, being driven back by heavy blows, ready to answer).
- clash.js: long, spectacular blade fights between masters (legends, awake gifted men; lighter for veterans).
- fx.js: what impact looks like on the overlay: clash bursts, sparks, smears, dust, shock, camera punch.
Stay in your lane; if you need something from another lane, write it in your report.

## Measure
- `node simx.js 30` duel stats by rank pair (length, contacts, blows a minute, blade error, bad numbers). Blade error median must stay under 2 cm, 90% under 9 cm. `bad 0` always.
- `node simr.js 20` one against many; `node sim.js 200` the old duel test. All must print bad 0.
- Performance: the 500-man battle runs about 2.8 ms per engine step; your file may add at most .4 ms (test with the page: see t15.py in /home/claude/game/fight for how to time it, or time Fight.step in node with 500 men).

## Rules (as before)
- Work ONLY in your own folder (/home/claude/game/fight/agents/<you>/). It holds a private copy of the game in out/. Deliver ONE new js file. Don't edit shared files.
- Renders take turns through a lock. Film sheets: 12 to 24 frames, w=300, at the game's camera (pitch .40-.50) AND one close side view. 6 to 10 sheets total. LOOK at every sheet with the Read tool and fix what reads badly.
- `node --check` your file. Report: what you made (names), what you measured (numbers), what you looked at, what you are not happy with. Short.
