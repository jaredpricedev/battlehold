# Sixth round: the first playable campaign slice

The user wants to start playing. Build the first slice of the campaign:
1. Ride a hand-painted map, Mount & Blade style.
2. Pay weekly wages.
3. Recruit in a village.
4. Take a bandit contract.
5. Fight every battle up close in our fight engine, with your own named men, then ride on.

Design notes: `/home/claude/battlehold/docs/design/mechanics.md` (read it).

Decisions so far:
- Real-time map travel.
- Your character can die. A named successor takes over; without one, the game ends.
- Your role in battle comes from your background: fighter, commander, balanced or paymaster.
- No supply chains, and no keeping people happy.
- Made-up medieval world, NO magic.
- Hand-painted look, same palette as the fight prototype.

## What already exists (lead's files; do not edit them, ask in your report)
- `out/campaign.html`: the page.
  - It has three full-screen layers:
    - `#world` (the map);
    - `#battle` (hidden; the fight);
    - `#ui` (the interface; pointer events only on its children).
  - It sets the shared CSS variables and classes (`--teal --deep --stone --soft --saf --ink --blood --paper`, `.card`, `button.go`).
  - It loads the whole fight engine except main.js, then `camp_state.js`, `camp_world.js`, `camp_ai.js`, `camp_battle.js`, `camp_towns.js`, `camp_boot.js`.
- `out/camp_state.js`: the shared state and rules. READ ALL OF IT FIRST.
  - `Camp.S` is the one saved JSON object.
  - Time and money: `Camp.tick(hours)` drives days and weekly wages, `payday`, desertions, `addCoin`, `addRenown` (witnesses multiply it), `title`, `cap`, `addTrust`.
  - Men: man records hold `roll` (the fight engine's `F.roll` object), with `hire`, `dismiss`, `wound`, `kill` (successor or game over), `afterBattle(result)` (applies deaths, kills, wounds, gift wakes, loot, renown) and `promote`.
  - Also: `note` (the chronicle), events (`Camp.on` / `Camp.emit`), and `save` / `load` in localStorage.
  - `Camp.stubWorld` is a tiny test world, used until `Camp.World.generate` exists.
- `out/camp_boot.js`: calls `Camp.Towns.start()`, or a fallback.

## Shared contracts (keep to these so the four files fit together)
- **Map units** are kilometres. Places are `{id, kind:'town'|'village'|'castle'|'camp', name, x, y, lord?, ...}`. The world is `Camp.S.world = {seed, w, h, places, roads:[[idA,idB],...], lords:[{id,name,title}], parties:[]}`, plus anything else the world file needs, as long as it is plain JSON.
- **Your party** is `Camp.S.party = {x, y, path, moving}`.
- **Other parties** live in `Camp.S.world.parties`: `{id, kind:'bandits'|'rival'|'patrol', name, x, y, men:[rolls], speed, goal, loot}`, plus anything else the AI needs.
- **Events:**
  - `'encounter' {party}`: the map emits it when a party reaches you, or you reach it. The map pauses travel.
  - `'place' {place}`: when you arrive at a place.
  - `'leave'`: when you ride off.
  - `'battleEnd' {party, result}`: the battle emits it after calling `Camp.afterBattle(result)`. `result.won` and `result.fled` are booleans.
- **Each file exposes** `Camp.World`, `Camp.AI`, `Camp.Battle` or `Camp.Towns`, and guards against the others being absent (`Camp.AI&&Camp.AI.x`).
- **Contracts** live in `Camp.S.contracts`: `{id, from:placeId, lord, kind:'bounty', target:partyId, reward, renown, due:hour, status:'open'|'taken'|'done'|'failed'}`.
- **Village and town stock** is `place.stock = {recruits:[man records], until:hour}`. camp_towns.js fills and refreshes it; camp_ai.js may reduce it when bandits raid.

## Who owns what (one file each, plus at most a small marked patch, reported as a diff)
1. **camp_world.js (world): the map.**
   - `Camp.World.generate(seed)` builds a region of about 80 x 55 km:
     - fields, forests, hills, marsh, a river with fords and bridges, roads;
     - 2–3 towns, 7–9 villages, 1–2 castles with lords, 2–3 bandit camps;
     - names that fit the world.
   - Paint it once to an offscreen canvas in the hand-painted style:
     - warm earth and field colours matching the battle ground;
     - soft brush texture; inked outlines and small painted icons for places;
     - roads as worn tracks; forests as clustered painted trees.
   - Draw into `#world`:
     - pan, zoom and pinch;
     - your party token (a banner on a man) and the other parties' tokens (visible within a sight radius);
     - a day and night tint.
   - Movement:
     - click to move, or click a place to go there;
     - A* over a terrain cost grid: roads fast, forest and marsh slow, the river blocked except at fords and bridges;
     - speed drops with party size and the wounded.
   - Time: `Camp.tick(dt)` while moving or waiting, and the clock stops when you stop.
   - API: `moveTo(x,y)`, `goTo(placeId)`, `wait(hours)`, `stop()`.
   - Emit `'place'` and `'encounter'`.
   - Runs with or without the other files.
2. **camp_towns.js (towns): the whole interface in `#ui`.**
   - **Start screen:** Battlehold title, continue, new game, then pick one of the 4 backgrounds as cards (name, blurb, role, starting men and coin), then a name.
   - **Top bar:**
     - coin, wages due, and days to payday;
     - renown, title, and progress to the next title;
     - date and time of day, morale, men and the cap.
   - **Chronicle:** a log of `Camp.note` entries.
   - **Roster screen** (one card per man):
     - name, rank, background line, days with you, fights, kills, scars, wage, wounded until;
     - a gift shown only once it is awake, otherwise unknown;
     - his own log;
     - name him successor, or dismiss him.
   - **Place screens** on `'place'`:
     - **Village:** recruits for hire, which refresh weekly, cost about 10–20, and carry a hidden gift chance; rest to heal; rumours.
     - **Town:**
       - tavern: veteran sellswords at 50–90, and now and then a legend at a high price;
       - market: sell loot;
       - contract board: from `Camp.AI` (accept or decline);
       - rest.
     - **Castle:** the lord. He won't see a nobody; at Sellsword or above he offers paid service, which can be a placeholder in this slice.
     - **Camp:** attack.
   - **Game over screen:** shows the chronicle highlights.
   - Must read well on desktop and phone.
3. **camp_battle.js (battle): the fight.**
   - On `'encounter'`: show a dialog with the enemy, a rough strength comparison, and choices: fight, try to flee (a chance by speed and numbers), or for bandits pay them off.
   - The fight runs in `#battle` with the real engine and renderer (paint.js, draw.js, the FX overlay, cloth, marks):
     - your ready (not wounded) men, built from their `roll`s, against the party's men;
     - your own man on the field, marked, with the role effect: fighter skill, a commander's aura that steadies nearby men, the paymaster's weakness;
     - a camera that follows the fight, slow motion, and a short battle log;
     - when one side is dead or routed, results go to `Camp.afterBattle`: per man alive or dead, kills, wounded if hp is low, gift woke via `Fight.hooks.wake`, new scars; plus loot, renown and witnesses.
   - Then emit `'battleEnd'` and return to the map.
   - main.js is the lab page's driver, not loaded here. Either reuse it by adding an embedded mode as a small marked patch, or copy the parts you need (render loop, camera, draw, overlay) into your file. Explain which.
4. **camp_ai.js (ai): the living world.**
   - **Bandit parties:** they spawn from camps with bandit-flavoured rolls (mostly recruits, a few veterans, rarely a gifted leader), roam near roads and villages, chase you when stronger and flee when weaker, and raid villages (fewer recruits there, plus a rumour).
   - **Contracts:** generated at towns each week. A bounty on a named bandit party or a camp, with a deadline. The reward is scaled by strength, plus renown and trust with the town's lord. Completed on `'battleEnd'` when the target falls; failed when the deadline passes.
   - **A rival captain's company:** it travels, takes the same contracts, recruits, fights bandits (auto-resolved when you are not there) and gains renown.
   - **Helpers:**
     - `Camp.AI.strength(rolls)`: a strength estimate shared by the battle dialog and the AI;
     - `Camp.AI.ladder()`: you and the rivals, by renown, for the interface;
     - `Camp.AI.resolve(a,b)`: auto-resolve.
   - Drive it all from `Camp.on('hour')`.

## Rules
1. Work only in `/home/claude/game/fight/agents/<you>/`. It holds a private copy of the game (`out/`, including the camp files) and the tools (`t1.py`, `cshot.py`, `tq.py`, `film.py`, `fcap.py`, sims).
   - `python3 cshot.py out.png W H "js" seconds` screenshots `campaign.html` after running JS.
   - Node can load the engine plus `camp_state.js`, your file and the stub world, for headless tests. See how `simx.js` evals files.
2. 2 CPU cores are shared by four helpers. Renders take turns through a lock. Keep shots few and small, and LOOK at each one.
3. Quality bar: it must be fun and readable on first play, not a debug page. Plain words in the interface. Desktop and phone.
4. `node --check` your file. The fight lab (`index.html`) must keep working, and `tq.py` must print bad 0, if you touch any shared file.
5. Final report, short:
   - what you made and how to try it;
   - what you tested;
   - shots you looked at;
   - any patch, as a diff against `/home/claude/game/fight/stage_r6_base/`;
   - what you are not happy with.
