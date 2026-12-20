# Seventh round: battle damage

The user asked for "whatever will make the fighting seem more intense and feel more like you are watching a fight with real destruction and battle damage (limb loss, blood, etc)".

That is the whole goal of this round. A fight should look and feel like real men are getting hurt:
- blood that you see from the game camera;
- limbs and heads that come off;
- men who go down maimed and crawl;
- shields that splinter and helmets that fly;
- bodies that stay on the field.

Read first:
1. `agents/README.md`: poses, clips and the film tool.
2. `agents/README3.md`: engine features, the PLUG hooks, the wrapping rule and the measures.
3. `agents/README5.md`: the round that added cloth, poise, crowds and marks, and how files are added.
4. `out/wounds_stub.js`: THE SHARED CONTRACT FOR THIS ROUND. Read every line.

## What changed in the base (lead's work; do not edit these files, ask in your report)
- **`body.js`** now exports:
  - `Body.BI`: the bind frames per build;
  - `Body.toBind(st, j, lp)`: turns a point in joint j's own space (what `Body.local` gives) into bind-pose model space, which is where mesh vertices live (`vO` in paint.js).
- **`marks.js`** exports `Marks.dropGear(m, w, s)`: drops a living man's weapon (w=1) and/or shield (s=1) now, using the existing dropped-gear items.
- **`wounds_stub.js`** is loaded after `marks.js` in `index.html`, `view.html`, `campaign.html`, `simx.js` and `simr.js`.
  - It defines the data on a man (`m.lost`, `m.wnd`, `m.bleed`, `m.gore`, `m.maim`) and the level switch `Fight.gore` (0, 1, 2).
  - It defines the calls `Fight.sever`, `Fight.addWound` and `Fight.maim`, and the events `hooks.sever`, `hooks.wounded` and `hooks.maimed`.
  - It does the least that lets you test: it sets the data, drops gear from a lost hand and fires the events. It changes no fight logic.
  - Every lane except wounds tests against the stub, for example `F.sever(F.men[1],6,0.5)` in a film script, or `F.maim(m,'leg')`.
  - wounds.js replaces the stub at merge and keeps every name and meaning.

## Look rules
- Same look as now: painted, bold, readable from above at pitch .40–.50, with men 60–200 px tall.
- **The old "dark and restrained blood" rule is lifted.**
  - Blood should be red and plentiful, and you should see it at the game camera.
  - Keep it painted, not photographic: flat shapes, crisp edges, two or three tones (bright arterial red, dark clotted red, near-black where it pools).
- Cut parts must read as what they are from above: an arm with a hand, a leg with a boot, a head with hair or helmet. A cut end shows red flesh and a pale bone core.
- Made-up medieval world, NO magic.

## Gore levels (`Fight.gore`; every file reads it every time, never caches it)
1. **0:** no cutting, no maiming; blood as before this round.
2. **1:** full blood, wounds and maiming, but nothing comes off.
3. **2 (default):** everything.

## Who owns what
Five helpers work at the same time. Each delivers ONE new file, plus at most a small clearly-marked patch, reported as a diff against `/home/claude/game/fight/stage_r7_base/`.

Load order in your copy of `out/index.html`, `out/view.html` and `out/campaign.html`:

`… marks, wounds(_stub), blood, wreck, fury, life, draw, gore, main`

- gore.js loads after draw.js because it wraps `Draw.man`.
- In `simx.js` and `simr.js`, add your file after `'wounds_stub'` (wounds lane: replace `'wounds_stub'` with `'wounds'`).
  - gore.js is not loaded in the sims.
  - A file that also runs in the sims must not touch `document`, `Paint` or WebGL there (guard with `typeof Paint!=='undefined'`).

### 1. wounds.js: where blows land and what they do to a man (the simulation)
- **Where a blow lands.**
  - Use the contact point C when there is one: find the body part nearest to it. Limbs are capsules between joint origins, the head is a sphere, the torso and pelvis are boxes.
  - Otherwise fall back to `q.h` and the side the blow came from.
  - Arrows and bolts land too; find where ranged.js and ranged2.js hurt men.
  - Record each hit with `Fight.addWound`: joint, point in the joint's own space, severity, kind (cut, stab, crush or arrow), blade travel direction.
- **Kind and armour.**
  - Kind comes from the weapon (`W[a.w].kind`, read fight.js `W`):
    - edges cut;
    - points stab;
    - maces, mauls and clubs crush.
  - Armour comes from rank (`m.st`: recruits cloth, veterans mail, legends plate) and from the helmet (`m.look.helm`).
  - Mail and plate turn many cuts into crushes: a broken arm that hangs, not a cut.
- **Living with wounds** (wrap hooks; react.js already has a limp and "wounded men move differently", so read it and build on it rather than doubling it):
  - bleeding, by severity and place (`m.bleed`, drained every step);
  - a bad weapon-arm wound: slower, weaker blows;
  - a bad shield-arm wound: the shield sags, then drops (`Marks.dropGear(m,0,1)`);
  - a leg wound: limp and slower feet;
  - a head blow: dazed for a moment.
- **Cutting off** (`Fight.sever`, only at `Fight.gore>=2`):
  - Only edged weapons cut. Spears never do, and blunt weapons break bone instead.
  - Cuts come only from big blows: heavy, crit, two-handed or axe, against little armour. Limbs come off far more often than heads.
  - A head comes off only on a killing blow from a heavy edge to the head or neck.
  - Target rates at gore 2:
    - a 20v20 loses roughly one part per 4–6 deaths;
    - a legend's duel sometimes ends with a cut, not every time;
    - recruit against recruit rarely cuts anything.
  - Joints: 3 or 5 at the shoulder, 4 or 6 at the elbow, 7 or 10 at the hip, 8 or 11 at the knee, 2 for the head.
- **What a man does after losing a part:**
  - **Weapon arm:** he drops the weapon, reels, clutches the stump, sinks to his knees and tries to crawl away. He bleeds out in about 4–12 s.
  - **Shield arm:** he may keep fighting, weakened and bleeding hard, and dies in about 8–20 s. A legend can last longer.
  - **Leg:** he falls, crawls or drags himself, and bleeds out.
  - **Head:** dead.
- **Maimed and dying** (`Fight.maim`):
  - Some killing blows (gut, leg, arm) put a man into 'dying' instead of instant death: he goes down and writhes, clutches, crawls or reaches out for 3–10 s, then dies.
  - Head blows still kill at once.
  - A maimed man is out of his duel and out of band targeting as an attacker. He is still a man on the field that others can finish (fury.js does finishers).
  - Make the clips for kneeling and clutching, crawling on hands and knees, dragging a cut leg, and writhing. Use real foot and hand placement, not sliding.
  - When he finally dies, kill him through `Fight.hurt` with the man who maimed him as attacker, so kills and gifts still count.
- **Sims:** every duel must still end (a maimed man ends it). Report win rates by rank pair before and after.
- **Budget:** about .1 ms per step with 500 men.

### 2. gore.js: cut parts, stumps and bodies that stay (drawing)
- **Hiding a lost part.**
  - Wrap `Draw.man`. After the original has written the man's bone row, rewrite the rows of lost joints so the part collapses to the cut point: zero linear part, translation at the stump joint's world origin. Skin near the cut then tapers.
  - Check every piece worn on a lost part: hair, beard and helmet on a lost head, and cloak, cloth.js meshes, slung or packed gear. Nothing may float.
- **Stumps.** Build small procedural meshes at load: a ragged flesh ring, a pale bone core and a wet red face.
  - Use `Paint.addMesh` with the same 28-byte vertex layout (read `addMesh`).
  - Use existing palette ids, not a paint.js patch: 29 is deep red, 1 is skin, 17 is pale bone, 2 is dark brown.
  - Place one at each cut, on the body and on the cut piece.
- **The cut piece.**
  - On `hooks.sever`, snapshot the man's bone row and make a piece that keeps only the lost joints; every other joint collapses to its cut end.
  - Give it a rigid motion: launched along the blow with spin and a little lift, then gravity, bounces, rolls, and at rest on the ground.
  - Draw it with the man's own meshes: body, plus helmet, hair and beard for a head, plus a hand's gear if it was not dropped.
  - Draw it through extra bone rows after Marks' rows: wrap `Marks.draw(n,near,vis)`, add your rows, return the new n, and respect `Paint.MAXM`.
  - Keep up to about 120 pieces; the oldest go.
- **Bodies stay.**
  - Today the engine sinks the dead into the ground about 9 s after death and removes them (fight.js `step`, `m.stay`).
  - Keep bodies on the field for the whole battle, up to a cap (about 300); only the oldest sink.
  - Make it cheap: a corpse that has settled reuses a cached bone row instead of being solved every frame.
  - Check band.js, crowd.js and press.js for loops over `F.men` that would slow down with hundreds of dead, and report the cost.
- **Budget:** settled pieces and corpses cost almost nothing per frame. Measure the frame and step cost in the battle scene, before and after.

### 3. blood.js: blood you can see (particles, ground, bodies, blades)
- **Particles** (fx.js and fight.js `drops`, `fxp`; read them):
  - On cuts, an arc of droplets thrown along the blade's travel, with a few streaks. Stabs spurt, heavy hits add a fine mist, and crushes splatter less.
  - Arterial spurts from stumps and from a cut neck: pulsing about 1.3 times a second, fading over 4–6 s.
  - Drips from the wounds of living men, and from cut pieces.
- **Ground.**
  - Every droplet that lands stamps the decal buffer (`Marks.stamp`; channel R is blood).
  - Pools under the dead and dying grow over 10–20 s, bigger and redder than now.
  - Crawling men leave trails.
- **On bodies.** Patch paint.js's man shader (one marked patch).
  - Add a small RGBA32F wound texture, bound like the bone texture: one row per man row, a few texels per wound with `bp` and severity, plus one texel of totals (weapon blood, shield blood, hands, legs).
  - Paint blood around each wound in bind space (`vO`), with drips running down. It soaks cloth, smears on skin and beads on steel.
  - Add general spatter from `m.gore`. Killers get spattered by their victims.
  - The row is `vA.x`.
- **On blades.** Weapons and shields share the man's row, so read the totals texel. Blood builds up toward the edge or tip of the weapon as he kills.
- **gore.js stumps:** gore.js owns those meshes; you own only the shader. Agree nothing with gore.js except through the contract.
- **Budget:** about .1 ms per step. Cap the particles. Keep the shader loop at 8 wounds at most.

### 4. wreck.js: gear that breaks
- **Shields.**
  - They take damage from blocked blows, most from axes and two-handers. Show it: cracks and chips, using the existing dents field if that reads, then missing chunks.
  - A shield that breaks splits into 2–3 pieces that fly and lie on the ground. The man fights on without it.
  - Find how fight.js decides `shieldy(m)`, and make the logic agree with what you see.
- **Helmets.**
  - Hard head blows can knock a helmet off. It flies, lands and stays. The man shows his hair, or `h_back`, and has less head armour afterwards; tell wounds.js through `m.look`.
- **Weapons.**
  - Spear and pole shafts can snap on hard blocks and axe cuts: the head half falls, and the man fights with what is left, or drops it and draws a knife or fights with fists.
  - Swords do not break.
- **Armour** gets more dents as it is hit.
- **Arrows** stick in shields and bodies, and stay on the bodies that now stay.
- **Your own debris:** flying rigid pieces drawn through extra rows, by wrapping `Marks.draw` the same way gore.js does. You don't edit marks.js.
- **Budget:** about .05 ms per step.

### 5. fury.js: the feel of it
- **Finishers.**
  - A free man (in no duel) next to a maimed or dying enemy may step in and finish him: a downward stab, an overhead chop, a stamp, or a kick then a stab.
  - Kill through `Fight.hurt` with him as attacker.
  - About 35–50% of the time. Never leave your own duel to do it.
- **Others react.**
  - When a man loses a limb or his head, nearby men see it. Recruits on his side within about 3 m flinch back and hesitate for .6–1.2 s (a `weak` clip).
  - Sometimes the man who did it roars or raises his weapon.
- **Time and camera.**
  - Hitstop scaled by blow weight; `F.hit` exists.
  - For a cut or a head coming off on screen and near the view centre, a short slow motion (`F.slowmo(t,s)`, for example .35 s at .25 speed), at most once every 6 s.
  - A small shake (`F.shake`).
  - Do not change the camera's zoom or position.
- **Words.** Short brutal captions for the big moments, for example "takes his arm off at the elbow". Use one caption per man and rate-limit them; read brain.js's caption rules.
- **Budget:** about .05 ms per step.

## Rules
1. Work only in `/home/claude/game/fight/agents/<you>/`. It holds a private copy of the game (`out/`) and the tools (`film.py`, `t1.py`, `sim.js`, `simx.js`, `simr.js`, `t15.py`, `tq.py`, `fcap.py`, `mcap.py`).
2. **Five helpers share 2 CPU cores.**
   - Renders take turns through the lock (`/tmp/render.lock`).
   - While developing, run `node simx.js 12` and `node simr.js 8`. Run the full checks once, at the end.
   - Films: sheets of 12 to 24 frames at w=300, from the game camera (pitch .40–.50), plus close views. Make 6 to 12 sheets in total.
   - `fcap.py` films the real page: `python3 fcap.py W H out.jpg frames seed mode`.
   - LOOK at every sheet with the Read tool, and fix what reads badly.
   - Film at least:
     - one close duel that ends in a cut (use `F.sever` or `F.maim` from the stub if your lane needs one);
     - one 5v5;
     - one view of the battle scene at the game camera.
3. **Measures must hold:**
   - `node simx.js 30` and `node simr.js 20` print bad 0.
   - Blade error median stays under 2 cm, and 90% under 9 cm.
   - Every duel ends.
   - `python3 tq.py` prints bad 0 in every scene.
   - Battle step and frame cost stay within your budget. Measure them against your copy without your file, back to back.
4. `node --check` your file. Wrap hooks, never replace them. Use your own random numbers for anything visual, so the fight's random stream is not changed by drawing.
5. **Final report, short:**
   - what you made;
   - numbers before and after;
   - sheets you looked at, with paths;
   - any patch, as a diff;
   - what you are not happy with.
