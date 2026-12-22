# battlehold

A medieval castle-and-army game in a made-up world with no magic. It mixes three games:
1. **Stronghold Crusader:** the look, castle design and rival lords.
2. **Total War:** the scale of battles, and generals you grow attached to.
3. **Mount & Blade:** you start with nothing and rise to be a legend.

This repository holds the **fight prototype** and the **first playable campaign slice**. It runs in the browser: plain JavaScript with no framework and no build step, and its own WebGL2 renderer draws the hand-painted men. Motion is computed live every frame. Each pose is 30 numbers, and two-joint IK places hands, feet and blades, so two blades can be steered to meet at an exact contact point.

## Run it

1. Serve the `web` folder:
   ```
   cd web && python3 -m http.server 8000
   ```
2. Open <http://localhost:8000>.

The scenes are a muster, duels, a legend duel, 5 against 5, archers, one against many, 20 against 20, and 500 men outside a castle.

The campaign is at <http://localhost:8000/campaign.html>, or use the "Play the campaign" button. It includes:
1. Picking a background.
2. Riding a hand-painted map.
3. Recruiting in villages and hiring sellswords in towns.
4. Weekly wages.
5. Bounty contracts.
6. Bandits and rival companies.
7. Every fight played out in the fight engine with your own named men.

The game is saved in the browser.

## Speed

Positions, decisions, clips and blows are worked out for every man on every step. In a fight of more than 48 men on a page, the bodies of men who are small on screen, waiting in the ranks or out of view are posed every second to sixth step, by turns, and the bones slide between poses (`PLUG.lod` in `web/fight.js`). Anyone on screen in a blow, hurt or falling is posed on every step, or every second one when small and the machine is slow. When steps take too long, distant men are posed less often; the page never runs extra steps to catch up. Tests have no camera, so there every man is posed on every step.

Men, clips and duels are each made with all their fields at once (`LATE`, `CLIP`, `DUEL` in `web/fight.js`). A field added to a man in the middle of a fight makes the engine recompile, and the step stalls. Name new fields there.

## Layout

| Path | What it is |
|---|---|
| `web/index.html`, `web/main.js` | Page, scenes, camera and controls |
| `web/paint.js`, `web/draw.js`, `web/body.js` | WebGL2 renderer, drawing and the body skinning |
| `web/joints.js`, `web/fence.js`, `web/moves.json` | Men told by the angles of their joints, whose blades and shields really meet; see "New fighters" below |
| `web/duel.js` | Puts those men into the page's duels: what a blow does, and the way over to a fall and back. Must load last before `main.js` |
| `web/one.html` | Two of them on an empty field, any weapon against any other. New moves are looked at here before they go into the game |
| `web/lod.js` | Makes the lighter copies of every mesh, in a worker while the page loads |
| `web/pace.js` | Keeps the frame rate by changing how many pixels are drawn |
| `web/men.json`, `web/world.json`, `web/men_extra.json` | Pre-built meshes: men, gear, the castle, props |
| `web/fight.js` | Fight engine: poses, clips, IK, contact steering, duels |
| `web/lore.js`, `web/lore2.js` | Names, gifts and traits |
| `web/moves2.js` | Extra blows |
| `web/ranks*.js` | How recruits, veterans, legends and gifted men fight differently |
| `web/band.js`, `web/press.js`, `web/crowd.js` | Group fighting: lines, flanks, rotation, pressure; neighbour grid, avoidance, melee slots |
| `web/ranged.js`, `web/ranged2.js` | Archers and crossbowmen |
| `web/gait.js`, `web/weight.js`, `web/life.js` | Walking, stance, footwork, weight behind blows, a living body |
| `web/defense.js`, `web/clash.js`, `web/impact.js`, `web/scrape.js` | Blocks and parries, master duels, blade physics after contact, scraping sparks |
| `web/brain.js` | Duel thinking: reading wind-ups, feints, habits, ripostes, captions |
| `web/react.js`, `web/poise.js` | Staggers, knockdowns, deaths, wounds; poise and frame data (`Fight.FRAMES`) |
| `web/cloth.js` | Verlet cloaks, tunic skirts, tabards and banners, drawn through the painted shader |
| `web/marks.js` | Persistent ground marks (decal buffer) and dropped weapons and shields |
| `web/fx.js` | Impact effects on the overlay |
| `web/strike.js`, `web/binds.js`, `web/motion.js` | The arc of every blow; locks, reactions and blending between clips; body language of orders, fatigue and routs |
| `web/feel.js`, `web/tactics.js` | Impact kinds, hit-stop, camera and name plates; duel phases, learning and group fighting |
| `web/solid.js` | Keeps hands, weapons, shields and men from passing through each other: the last word on a pose. Must load after `tactics.js` |
| `web/contact.js` | Makes blows without a blade land on the man: the last step in, the lean, and the hand, brow or shoulder brought to where they touch; a tackler holds on, drives and goes down with his man. Must load after `solid.js` |
| `web/orders.js`, `web/field.js` | Company orders, morale and the possessed captain; wooden hurdles that can be broken |
| `web/hud.js`, `web/inspector.js` | The control row, camera rail and touch pad; the combat inspector |
| `web/sound.js`, `web/sounds.mp3`, `web/sounds.json` | Sound: short takes made from recordings of steel, wood, mail, bodies and boots, layered by weapon, target and force; the MP3 holds them all, the JSON says where each one is |
| `web/credits.txt` | Who recorded the sounds and under what licence. Some ask to be named, so ship this file with the game |
| `web/campaign.html`, `web/camp_state.js` | Campaign page and the shared rules: coin, wages, renown, trust, men, death and succession, saving |
| `web/camp_world.js` | The painted map: world generation, travel, time, encounters |
| `web/camp_towns.js` | The interface: start screen, top bar, roster, chronicle, village, town, castle and camp screens |
| `web/camp_ai.js` | Bandits, raids, contracts, rival companies, strength and auto-resolve |
| `web/camp_battle.js` | Encounter dialog and the campaign battle in the fight engine |
| `web/camp_glue.js`, `web/camp_boot.js` | Adapters between the campaign files, and start-up |
| `tools/` | Headless tests and film tools (see below) |
| `tools/models/` | The mesh builder that made `men.json` and `world.json` |
| `docs/helper-briefs/` | Engine notes: pose numbers, hooks, rules for adding a file |
| `docs/design/` | Game design notes |

## Tests

Run these from anywhere with Node 18 or newer:

| Command | What it checks |
|---|---|
| `node tools/simx.js 30` | Duel stats by rank pair: length, contacts, blade error. It must print `bad 0`. |
| `node tools/clip.js 12 4` | How often things pass through each other, by kind and depth: limbs, weapons, shields, cloaks, skirts, men in a grapple or falling; `--worst` lists the moves. It must print `bad 0`. |
| `node tools/simr.js 20` | One man against many. It must print `bad 0`. |
| `node tools/sim.js 200` | The original duel test |
| `node tools/battle.js battle 12` | Milliseconds per step of any of the page's scenes, with a hash of the whole fight. A change that should only be faster must leave the hash alone; `--cam` adds the page's camera, and with it the saving on men seen small or not at all; `--vs=DIR` compares another checkout by turns |
| `node tools/rounds.js` | Focused checks of orders, shields, hooks, the inspector and campaign wear |
| `node tools/campaign/check.js` | Campaign rules without a screen: promotion, trophies, old saves, rivals over 200 days; every sound the page asks for is in the bank, level and click-free |
| `node tools/close.js [bouts]` | Headbutts, tackles, kicks, shoves and shield blows: how far each ends from the man it hits, and how deep the two bodies overlap. `NOCONTACT=1` runs it without `contact.js`, `--move=tackle` picks moves, `--when` shows the timing |
| `node tools/moves/check.js` | The new fighters' moves: joints stay inside what a body can do, planted feet stay put, the page and the solver agree. Also prints how often arms in the present fights go past those limits. It must print `bad 0` |
| `node tools/moves/fence.js [seconds]` | The new fighters against each other, every weapon: do the blades touch when they should, does nothing pass through anything, shields too. Name kinds (`rawS,spear`) to run a few; `SIZES=1` puts a huge man against a small one. It must print `bad 0` |
| `node tools/duel.js [duels] [seed] [ranks]` | The page's real duels, fought to the death: does each one end, does nobody jump or stretch, who wins and how long it takes. `2,0` sets legend against recruit, `old` runs the duel as it was, for comparison. It must print `bad 0` |
| `python3 tools/moves/solve.py [way/move or way]` | Works the moves out again and writes `web/moves.json` (needs jax and scipy; about a minute a move, four at a time) |
| `python3 tools/sound/make.py` | Rebuilds the sound bank from the recordings in `tools/sound/src` (needs numpy, scipy and ffmpeg). `--look=x.png clash punch` also draws the takes of those kinds |

The page tools (`tq.py`, `film.py`, `fcap.py`, `t15.py`) use Python with Playwright and Pillow, and serve `web/` themselves. `python3 tools/tq.py` runs every scene in the page and reports the cost of each step.

## Adding to the fight engine

Each system is its own file that wraps hooks on `Fight.PLUG`. Wrap a hook; never replace it:

```js
const old = PLUG.x;
PLUG.x = (...a) => { /* ... */ return old ? old(...a) : undefined };
```

See `docs/helper-briefs/1-engine-notes.md` and `docs/helper-briefs/3-movement-and-impact.md` for the pose numbers, the hooks and the measures every change must pass.

## The men's skeleton

The fight works with 16 joints (`m.M`, from `Body.solve`). The drawn man has 33: a waist, collarbones, wrists, forearms that turn with the hand, and joints between the bones at shoulder, elbow and knee. `extra()` in `web/body.js` works those out from the 16 when he is drawn, so moves and rules need not know of them. `web/rig.js` shares each mesh point among the joints as the meshes load; `men.json` is not changed by it.

- `Body.SZ` holds how thick arms and legs are on each build, measured on the meshes. `solid.js` and `cloth.js` keep things apart by it. Measure again if the meshes change.
- Add `?oldrig` to the address, or set `OLDRIG=1` for the tools, to see the skeleton as it was before.

## New fighters

Everywhere but in a duel, the men are told where their hands are, and the rest of each arm is guessed from that. In a move, an arm is past what a shoulder can do about a quarter of the time (`tools/moves/check.js`).

The duels, the legend duel and the muster's ring go the other way. A man has 28 joint angles, each kept inside a body's limits, and the weapon follows from the hand that holds it. Nobody types in poses and nothing is motion captured. `tools/moves/moves.py` says only what a move must achieve: where the edge is at the moment of the blow, which way and how fast it moves, and where the feet step. `tools/moves/solve.py` finds the least-effort movement of a body with weight that does it, starting and ending on guard. With a spear or a two-handed weapon, both hands stay on the shaft and share its load.

**Skill.** There are three ways of moving with a sword: `raw`, `master` and `gift` (`WAYS` in `moves.py`). A shield (`S`), a spear with a shield (`P`) and a weapon in two hands (`2`) have their own versions, such as `masterS`. They differ in guard, stance, what is clenched, how far the wind-up goes and when the foot lands. The blow falls at the same fraction of every move, so any mix of two ways is a move again: a soldier is 62% of the way from raw to master, and a gifted recruit drifts towards master while he fights.

**Blades that meet.** `web/fence.js` runs the fight. A blow's path is known, so a parry is aimed at where that blade will be. The clash goes through both arms as an impulse, and after it neither blade may pass through the other or sink into a man.

A blow can also be taken on the shield or a second blade; the board is driven back by it. No weapon passes through its owner's own shield.

**In the game.** `web/fence.js` decides who strikes, what is parried and what lands. `web/fight.js` still deals the wound, wears out the shield, wakes a gift and kills. Falls, deaths and cheers are the old clips: `web/duel.js` writes the man's pose into the old numbers, and his bones cross over in a fifth of a second (`m.jw`). A man who has lost a limb, an archer, or a man the player holds fights the old way, and so does whoever faces him. `?oldduel` in the address brings the old duel back.

A man with `m.jq` set is drawn the new way, and any other man as before. Battles, bands and the campaign do not use it yet.

## Rebuilding the meshes

`tools/models/` holds a C++ signed-distance field builder (`model.cpp`), with Python wrapped around it for marching cubes and simplification. It needs numpy, scikit-image and fast-simplification.

```
cd tools/models && g++ -O3 -march=native -shared -fPIC model.cpp -o model.so
python3 mkmesh.py && python3 mkworld.py && python3 mkbows.py && python3 mkstake.py && python3 fixprops.py
python3 touchup.py men.json
```

The scripts write `men.json` and `world.json` next to themselves and into `out/`. Copy them into `web/`.

## Battle controls and campaign equipment

One row of controls sits at the foot of the fight, on the fight page and in campaign battles. It holds the company orders, the scene's own buttons and **More** (look, gore, sound, inspector). On phones and narrow windows the orders fold into an **Orders** button. The camera buttons are at the right edge.

Orders apply in 5 against 5, one against many, 20 against 20, 500 men and campaign battles:

| Order | What it does |
|---|---|
| Hold | Men keep the ground they stand on |
| Advance | Men close at a run |
| Shield Wall | Ranks close up, and shields stop more |
| Wedge Charge | The middle runs ahead of the wings |
| Flank | The wings swing round the sides |
| Focus Archers | Men prefer enemy archers as targets |
| Rally Horn | Raises morale and brings routed men back. It takes 18 seconds to recover. |
| Possess Captain | You control the captain. Choose it again to give him back. |

In the 500-man scene men stand in fixed files, so orders shift their places in the file, and archers keep their posts.

With the captain possessed: WASD moves, the arrow keys strike, Shift plus an arrow guards, F plus an arrow feints, K kicks. A touch screen shows a pad with the same actions. A strike waits half a second for a man to come within reach.

Press **I** or choose **Inspect** under More, then select a fighter. The panel shows the last attack made on him while it was open. The signed numbers are percentage points of defense. A scripted response or a tell he read can override the roll.

Sound is worked out in the browser; there are no recordings. It starts after the first click or key press, and the on/off choice is remembered.

In the campaign:

- Shields, armor and injuries carry over from battle to battle. A day or more at a **town inn** repairs gear and treats lingering injuries. A village barn does not. Days needed to mend a wound still have to pass.
- Winning a battle recovers the weapon of every fallen enemy **legend**. Hand trophies out on the Men screen. A man's own arms wait in the wagon until he wants them back. A trophy stays with the company when its bearer is dismissed, or falls in a battle you win. It is lost if you lose or flee, or if he deserts.
- A rival captain who survives a battle against you keeps his surviving men and remembers you: he fights more cautiously after a defeat and more boldly after a win. If he dies in a fight you did not see, his best man takes over the company.
- The game saves when you meet an enemy and again when the results are settled. Closing the page during a battle takes you back to the meeting.

## Hook order and deployment

Register new combat wrappers using a unique owner per hook. Higher numbers wrap lower numbers. Calling the inner function first runs lower priorities first. Equal priorities sort by owner name. Existing wrappers around the dispatcher keep working.

```js
Fight.PLUG.use('wound', 'example', 40, inner => (...args) => {
  inner?.(...args)
  // Observe the wound after poise, marks and wound processing.
})
```

Use `Fight.PLUG.order('wound')` to list the registered layers. Files that still assign `PLUG.x=` directly are not in that list; those loaded later wrap the whole chain.

Publish the contents of `web/` as a static GitHub Pages artifact, or serve the repository root and open `/battlehold/web/`. All game URLs are relative. There is no build or dependency installation step.
