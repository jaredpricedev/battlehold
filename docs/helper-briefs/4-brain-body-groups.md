# Fourth round: smarter fighting and bodies that move like people

Read first:
1. `agents/README.md`: poses, clips and the film tool.
2. `agents/README3.md`: engine features, the PLUG hooks, the wrapping rule and the measures.

## The situation
- The user just rejected a stiff, hand-keyed Godot test as "slop".
- He wants THIS browser prototype pushed further. It is the best-moving thing we have, so do not lose what already works.
- The ground rules are the same as before:
  - Made-up medieval world, NO magic.
  - Hand-painted look.
  - Camera from above (pitch about .40–.50); men are 60 to 200 px tall.
  - Every move must read from its silhouette.

## Who owns what
Five helpers work at the same time. Each delivers ONE new js file, plus at most a tiny clearly-marked hook patch reported as a diff.

1. **brain.js (smarter fighting).** How fighters think in a duel.
   - Read the opponent's wind-up, with a reaction time that depends on rank, gift and fatigue.
   - Misread it into a look-alike blow (wrong guard).
   - Fall for feints, or see through them and recover. Ripostes after a good parry.
   - Learn the opponent's habits during the fight, and vary his own blows so he is not predictable.
   - Bait with an opening. Void by stepping back out of reach instead of parrying.
   - Press when fresher; give ground when tired or hurt.
   - Personalities by style and gift.
   - A viewer must SEE the thinking: short thought captions above the fighters in the duel scenes (wrap `self.FX.draw`), and key moments in the log (`Fight.hooks.say`).
   - clash.js already scripts master duels and decides who wins each blow inside its exchanges. Make your brain the thing that decides those outcomes; a small hook patch to clash.js is fine.
2. **life.js (a living body).** Natural motion layered on every man, every frame, through `PLUG.pose`, `PLUG.walk` and `PLUG.amb`:
   - balance (weight over the feet, shifting from foot to foot), knees that absorb, breathing;
   - head and eyes that stay on the opponent, counter-turning the body;
   - shoulders and hips that separate in turns; arms and weapon that lag and overshoot slightly (overlap);
   - posture that sags with fatigue and wounds; small nervous or confident habits by rank and personality.
   - Cheap: at most .3 ms per step with 500 men. Reduce detail for men far from the camera or in the battle.
3. **react.js (taking blows and falling).**
   - Staggers sized and aimed by the force and direction of the blow; stumbling recovery steps.
   - Knocked off balance; going to one knee and getting up; reeling from a blocked heavy blow.
   - Varied deaths that fall the way the blow pushes: crumple, spin, fall back, fall forward, kneel then topple, drop the weapon.
   - Wounded men who move differently afterwards (limp, guard the hurt side).
   - Hooks: `wound`, `kill`, `clash`, and `play()`.
4. **impact.js (blade physics after contact).**
   - What happens to both blades and arms in the half second after steel meets steel:
     - momentum decides who gives way: a heavy blow drives a light parry back, and a light blow bounces off a firm guard;
     - the attacking blade deflects along the angle of the defending blade, and can slide down it to the crossguard (sliding contact for the effects to use);
     - binds where both press and the stronger lever wins;
     - wrists and elbows take the shock, and the body sways from it.
   - Build it as an additive spring layer on the hand, weapon and torso channels, triggered by `PLUG.clash`. Contact steering must stay exact up to the contact time.
   - Coordinate by reading weight.js and defense.js; do not fight them.
5. **press.js (fighting as a group)**, for the 5v5, 20v20 and 500-man scenes:
   - men who keep a line and close gaps;
   - tired or hurt men who step back and are replaced from the second rank;
   - two men ganging up on one; men helping a downed comrade or dragging him back;
   - a line that bends and gives ground under pressure; shoving with shields;
   - a man who hesitates before stepping into the press.
   - Read band.js first and wrap its hooks; do not rewrite it.

## Rules
1. Work only in `/home/claude/game/fight/agents/<you>/`. It holds a private copy of the game (`out/`) and the tools (`film.py`, `t1.py`, `sim.js`, `simx.js`, `simr.js`, `t15.py`, `tq.py`).
2. Add your file to YOUR copies of:
   - `out/index.html` and `out/view.html`, after fx.js;
   - the file lists in `simx.js` and `simr.js`.
3. The machine has 2 CPU cores shared by five helpers.
   - Renders take turns through a lock.
   - Use film sheets of 12 to 24 frames at w=300: the game camera (pitch .40–.50) plus one close side view. Make 6 to 10 sheets in total.
   - LOOK at every sheet with the Read tool. Fix what reads badly.
4. Measures must hold:
   - `node simx.js 30` and `node simr.js 20` print bad 0.
   - Blade error median stays under 2 cm, and 90% under 9 cm.
   - Every duel still ends.
   - Battle step cost within your budget (see t15.py).
5. `node --check` your file.
6. Final report, short:
   - what you made;
   - the numbers you measured (before and after);
   - the sheets you looked at;
   - any hook patch, as a diff against `/home/claude/game/fight/stage_r4_base/`;
   - what you are not happy with.
