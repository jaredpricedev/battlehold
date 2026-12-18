# Fifth round: cloth, poise, crowds that don't pile up, a battlefield that keeps its marks

Read first:
1. `agents/README.md`: poses, clips and the film tool.
2. `agents/README3.md`: engine features, the PLUG hooks, the wrapping rule and the measures.
3. `agents/README4.md`: the last round, and how files are added.

Your private copy already holds round 4. Load order in `index.html`, `view.html`, `simx.js` and `simr.js`:
`... fx, react, brain, impact, scrape, press, life`.
Put your file after `press.js` and before `life.js`, unless your lane says otherwise.

## The situation
- The user likes this browser prototype.
- Round 4 added:
  - duel thinking with captions (`brain.js`);
  - a living-body spring layer (`life.js`);
  - hit reactions and deaths (`react.js`);
  - blade physics after contact (`impact.js`), with `Fight.contactSlide`;
  - slide sparks (`scrape.js`);
  - group fighting (`press.js`).
- What is still weak:
  - Body motion barely reads from the game camera; cloth will.
  - Light blows and binds are subtle.
  - 5v5 and 20v20 still collapse into a pile after about 15 s.
  - Dropped weapons don't exist.
  - Ground marks are few and short-lived.
- Ground rules are unchanged:
  - Made-up medieval world, NO magic.
  - Hand-painted look.
  - Camera from above (pitch .40–.50); men are 60 to 200 px tall.
  - Silhouettes must read.

## Who owns what
Four helpers work at the same time. Each delivers ONE new file, plus at most a small clearly-marked patch, reported as a diff against `/home/claude/game/fight/stage_r5_base/`.

1. **cloth.js: Verlet cloth for capes, cloaks, tabards and banners.**
   - Model each piece as a small grid of Verlet points pinned to the body. Pin points:
     - shoulders or neck for a cloak;
     - belt for a tabard skirt;
     - pole for a banner.
   - Drive it with gravity, drag, a little wind, and collision with the legs and body as spheres and capsules.
   - Draw it with the same painted look as the men:
     - preferably as a dynamic mesh through paint.js's shader, with team colours and outline;
     - otherwise as a well-drawn 2D layer, if the 3D route is impossible.
   - The pieces must swing on turns, flare in spins and lunges, trail when running, and settle when still.
   - Hide or shrink the static cloak or skirt triangles in the men mesh where your cloth replaces them. Read how `men.json` parts and paint.js work.
   - Budget: about .3 ms per step with 500 men. Simulate cloth only for men near the camera or in duels; use a cheap sway for the rest.
2. **poise.js: poise and frame data.**
   - Every man has poise by rank, build, armour and stance. Blows and blocked heavy blows spend it, and it comes back quickly.
   - Breaking poise causes a stagger, through react.js's reactions or a call to them.
   - A legend shrugs off a recruit's light blows with a flinch at most. Two-handers break guards. Shield men have more poise while guarding.
   - Make the poise state readable from above: the guard opens, the man sways or drops his tip. No HUD bars.
   - Formalise frame data for every blow: startup (wind-up), active (contact window) and recovery, as one table that brain.js and poise.js read. Use it so that blows with long recovery can be punished.
   - Coordinate with react.js, brain.js and defense.js by wrapping their hooks.
3. **crowd.js: crowds that keep their shape.**
   - A spatial hash grid for neighbour queries.
   - ORCA-style or simpler velocity-obstacle avoidance, so men don't overlap or orbit each other.
   - Proper melee slots around each enemy: at most 2–3 attackers, front and flanks, with queuing behind instead of piling on.
   - Fix the 5v5 and 20v20 collapse into a pile. The lines should still read as lines after 30–60 s.
   - Read band.js and press.js. A small patch to band.js for the flank cap (`bd.cap`, recomputed in `Band.tick`) is allowed.
   - Budget: about .3 ms per step with 500 men.
4. **marks.js: a battlefield that keeps its scars.**
   - A persistent decal buffer: render ground marks into a texture (WebGL2 framebuffer) that the ground samples, so marks stay forever at no per-frame cost. Marks include:
     - blood, as dark and restrained as the current style;
     - scuffed and churned earth where men fought;
     - footprints and drag marks;
     - scorched or darkened patches where many died.
   - Dropped weapons and shields stay on the ground where men fell, as static mesh instances from `men.json` gear.
   - Death currently keeps the weapon in hand. Add a hook to drop it (react.js already has a drop-the-weapon death pose).
   - Replace or absorb the existing short-lived `blots` if that is cleaner.
   - Budget: near zero per frame. The work happens when a mark is made.

## Rules
1. Work only in `/home/claude/game/fight/agents/<you>/`. It holds a private copy of the game (`out/`) and the tools (`film.py`, `t1.py`, `sim.js`, `simx.js`, `simr.js`, `t15.py`, `tq.py`, `fcap.py`).
2. Add your file to YOUR copies of `out/index.html`, `out/view.html`, `simx.js` and `simr.js`.
3. The machine has 2 CPU cores shared by four helpers.
   - Renders take turns through a lock.
   - Use film sheets of 12 to 24 frames at w=300, from the game camera (pitch .40–.50), plus one close view. Make 6 to 10 sheets in total.
   - `fcap.py` films the real page: `python3 fcap.py W H out.jpg frames seed mode`.
   - LOOK at every sheet with the Read tool, and fix what reads badly.
4. Measures must hold:
   - `node simx.js 30` and `node simr.js 20` print bad 0.
   - Blade error median stays under 2 cm, and 90% under 9 cm.
   - Every duel ends.
   - `python3 tq.py` prints bad 0 in every scene.
   - Battle step cost stays within your budget. Measure it against your copy without your file, back to back.
5. `node --check` your file.
6. Final report, short:
   - what you made;
   - numbers before and after;
   - sheets you looked at;
   - any patch, as a diff;
   - what you are not happy with.
