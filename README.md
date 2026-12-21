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

## Layout

| Path | What it is |
|---|---|
| `web/index.html`, `web/main.js` | Page, scenes, camera and controls |
| `web/paint.js`, `web/draw.js`, `web/body.js` | WebGL2 renderer, drawing and the body skinning |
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
| `node tools/simr.js 20` | One man against many. It must print `bad 0`. |
| `node tools/sim.js 200` | The original duel test |

The page tools (`tq.py`, `film.py`, `fcap.py`, `t15.py`) use Python with Playwright and Pillow, and serve `web/` themselves. `python3 tools/tq.py` runs every scene in the page and reports the cost of each step.

## Adding to the fight engine

Each system is its own file that wraps hooks on `Fight.PLUG`. Wrap a hook; never replace it:

```js
const old = PLUG.x;
PLUG.x = (...a) => { /* ... */ return old ? old(...a) : undefined };
```

See `docs/helper-briefs/1-engine-notes.md` and `docs/helper-briefs/3-movement-and-impact.md` for the pose numbers, the hooks and the measures every change must pass.

## Rebuilding the meshes

`tools/models/` holds a C++ signed-distance field builder (`model.cpp`), with Python wrapped around it for marching cubes and simplification. It needs numpy, scikit-image and fast-simplification.

```
cd tools/models && g++ -O3 -march=native -shared -fPIC model.cpp -o model.so
python3 mkmesh.py && python3 mkworld.py && python3 mkbows.py && python3 mkstake.py && python3 fixprops.py
```

The scripts write `men.json` and `world.json` next to themselves and into `out/`. Copy them into `web/`.

## Battle controls and campaign equipment

In company battles, give orders along the bottom of the screen. Scroll the command row on small screens. Hold keeps current positions, Shield Wall closes ranks, Wedge Charge pushes the middle forward, and Flank sends the wings around. Focus Archers changes target selection. Rally Horn restores morale and takes 18 seconds to recharge. The 500-man scene uses fixed files and reinforcements, so orders adjust their positions and archers keep their posts.

Choose **Possess Captain** for keyboard control. Use WASD to move, arrow keys to strike, Shift plus an arrow to guard, F plus an arrow to feint, and K to kick. Move within reach to land a blow. Select the button again to return control to the AI.

Press **I** or choose **Inspect** and select a fighter. The inspector records incoming attacks while open. The signed numbers are percentage points. A scripted response or a tell read can override the ordinary defense roll. Sound starts after a gesture and can be muted on either battle screen.

Rest at a town inn for a day to repair equipment and treat lingering injuries. Ordinary wounds still take time to heal. Equip recovered weapons on the roster. Surviving rival captains remember prior encounters.

## Hook order and deployment

Register new combat wrappers using a unique owner per hook. Higher numbers wrap lower numbers. Calling the inner function first runs lower priorities first. Equal priorities sort by owner name. Existing wrappers around the dispatcher keep working.

```js
Fight.PLUG.use('wound', 'example', 40, inner => (...args) => {
  inner?.(...args)
  // Observe the wound after poise, marks and wound processing.
})
```

Use `Fight.PLUG.order('wound')` to inspect registered layers. Run `node tools/rounds.js` for focused mechanics checks.

Publish the contents of `web/` as a static GitHub Pages artifact, or serve the repository root and open `/battlehold/web/`. All game URLs are relative. There is no build or dependency installation step.
