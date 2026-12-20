# Ninth round: every weapon fights its own way and hurts its own way

The user's words: "I think each weapon should have its own style of how you fight, including how it damages."

Today the ten melee weapons share four fighting kinds (`blade`, `axe`, `spear`, `two`), and damage is one of three kinds (cut, stab, crush). A mace fights like an axe. A maul jabs with a thrust that leaves a puncture. A sword does as well against plate as a mace does. This round fixes that. When you watch a fight, you should be able to tell the weapon from the way the man moves, and from what the blow does to the other man.

Read first:
1. `agents/README.md`: poses, clips, the film tool.
2. `agents/README3.md`: hooks and the wrapping rule (always wrap, never replace).
3. `agents/README7.md`: wounds, gore, blood, wreck and fury.
4. `agents/README8.md`: the look switch and the sound engine.
5. **`out/arms.js` in your folder: the lead's core for this round. Read all of it.**

Your folder `agents/<lane>/` is a copy of the base (`/home/claude/game/fight/stage_r9_base/`): `out/` (the game) plus the tools. Work only in your folder. Run every tool from your folder.

## The core (lead's work; do not move or rename it)
- `Arms.P[w]`: one profile per weapon. You own the profiles of your weapons; change their numbers freely.

| Field | Meaning |
|---|---|
| `k` | what a swing does: `cut` or `crush` (points always `stab`) |
| `e` | edge sharpness, for severing (the old EDGE table) |
| `v` / `vt` | how a swing's / a point's wound looks: `slash`, `chop`, `puncture`, `tear`, `bruise`, `smash` |
| `sv`, `hd`, `big` | severing x; may take a head; counts as a big blow |
| `turn` | how easily armour turns the edge into a bruise (x) |
| `pierce` | how much armour still counts: 0 = all of it, 1 = none, below 0 = extra |
| `bl`, `stun`, `push`, `shd` | bleeding x; rattle x; shove x; shield damage x |
| `tw`, `tr` | wind-up and recovery time x |
| `like` | move weight x by move name; `'*'` for moves not named |

- A move (`Fight.A[name]`) may carry: `wpn:['w_axe']` (only these weapons may use it), `kk` (`cut`/`stab`/`crush`, overrides the weapon), `v` (wound look), `pierce` (added), `sv`, `bl`, `stun`, `push`, `shd`, `big`, `hd`. Add moves like moves2.js does: `A[n]={n,...o}` (the `n` field is required).
- Duel moves come from `Clash.V[kind]` lines `[name, line, from, to]` (see clash.js `V`). Push your own lines there, and give the move a `wpn` list.
- `Arms.blow(a,q)` decides kind and look. wounds.js calls it. Every wound now has `w.v`. Every blow that lands leaves **`d.lb`** = `{a, q, b, w, k, v, j, lp, ar, dmg, lethal, T, s, wnd}` (b is the blow; j the joint; ar the armour there; k and v after armour had its say). Wrap `PLUG.wound`, call the old one first, then read `d.lb` if `d.lb.T===Fight.T`.
- `Arms.arm(a,d,q)` is the armour factor in fight.js; `Arms.shd` scales shield damage in wreck.js `hard()`.
- **Events: `Arms.ev(name, info)`** counts into `Arms.stat` and calls the listeners in `Arms.hear`. Fire one for every special thing your weapons do, so sound and blood can follow. Names in use: `knock` {m,a,dir,force}, `down` {m,a}, `bone` {m,a,j}, `daze` {m,t}, `hook` {m,a} (shield pulled), `trip` {m,a}, `cleave` {a,ms} (one blow, two men), `pin` {m,a}, `halfsword` {a}, `mordhau` {a}, `split` {m,a} (shield split), `helm` {m,a} (helmet caved or knocked). Add your own names and list them in your report.
- `Arms.force=['w_axe','w_mace']` hands out these weapons in turn when men are made. `Arms.on=0` turns the round off; **everything you add must do nothing when `Arms.on` is 0**, so the old game can be compared.
- Test tool: **`node armstat.js [fights] [seed] [weapons] [foe weapon]`** prints, per weapon, against each armour rank: wins, seconds, the wounds he made by look, limbs and heads off, his top moves, his blade error, and `Arms.stat`. Run it before you start and keep the numbers.
- Film recipe: `python3 lfilm.py out.jpg duel 8 .4 1 2.6 1300 800 "Arms.force=['w_axe','w_mace'];__t.setMode('duel');run(3);'ok'"`. Use `skirmish` or `battle` mode the same way to see your weapons in the crush.

## Lanes (one new file each, plus small marked patches reported as a diff against `stage_r9_base/out`)

Every weapon lane delivers, for each of its weapons:
1. **A stance of its own**: guard and ready pose (wrap `PLUG.guard`, only for your weapons), footwork and spacing (how far he likes to stand, whether he presses in or keeps away), tempo.
2. **Moves of its own**: 2 to 4 signature moves per weapon (attacks, and where it fits, a special defence or bind), with `say` lines, poses that hit (blade error stays low), plus the weights that make the weapon prefer what it is good at and drop what it can't do.
3. **A rhythm**: how it chains blows (a mace hammers the same spot; a spear jabs, jabs, then lunges; a longsword winds in the bind).
4. **Its place in the crush**: what it does in skirmish and battle, not only in duels.
5. **How it hurts**: the profile numbers, the wound look, and the effects that only it has (below). Fire `Arms.ev` for each.
6. **Proof**: armstat before and after (against all three armour ranks), films of each weapon in a duel and in the crush, the checks below.

### 1. blades (opus): sword, longsword, falchion, greatsword; `arms_blades.js`
- **Sword** (one hand, usually a shield): quick cut-and-thrust, shield and sword together (cut from behind the shield, point under or over it). Clean slashes, the point finds gaps. Poor against plate.
- **Longsword**: winding and binding, long reaching cuts, thrusts. Against armour: **half-swording** (left hand on the blade, a strong thrust into the gaps: high pierce) and the **murder-stroke** (holds the blade, strikes with the cross and pommel: a crush that dents helmets). Picks the armour answer when the foe wears plate.
- **Falchion**: a chopper with the weight at the tip. Big forward-weighted chops and draw-cuts, almost no thrusting. Deep chop wounds; bites shields; armour turns it.
- **Greatsword**: wide arcs that keep men off, needs room. Can **cut two men with one blow** in the crush (`cleave`). Half-sword grip in close. Big cuts, takes limbs and heads.
- If you have time: the twin off-hand knife (`o_knife`): stabs in close, under the guard.

### 2. blunt (opus): mace, maul, nailed club; `arms_blunt.js`
- **You own the shared impact helpers.** Export from your file: `Arms.knock(m,a,dir,force)` (shoved back; past a threshold, knocked down and gets up again, or flung), `Arms.breakBone(m,j,a)` (a broken arm hangs and drops what it holds or the shield drops; a broken leg limps or goes down), `Arms.daze(m,t)` (rattled: slow guard, staggers). Build them on what exists (wounds `wq`, react, poise, fury) rather than from scratch. The other lanes call them if present (`Arms.knock?.(...)`).
- **Mace** (one hand, often a shield): short, tight, hammering blows that come again and again; fights close; doesn't parry much, beats the guard aside. Armour barely helps against it. Bruises, broken bones, dazed men, dented helmets (`helm`), little blood.
- **Maul**: slow and huge, overhead smashes and swings that send men off their feet (`knock`, `down`), smash shields to pieces, crush through any armour (`smash`). Long recovery: a quick man can punish a miss. In the crush, it clears space.
- **Nailed club**: wild, crude, peasant swings, fast but sloppy. Nails rake and tear (`tear`: ragged, bleeding wounds), catch in cloth. Weak against mail and plate (`pierce` below 0).

### 3. axes (sonnet): axe, poleaxe; `arms_axes.js`
- **Axe** (one hand, usually a shield): **hooks the shield** with the beard and pulls it aside (`hook`), then chops into the opening. Heavy chops that bite deep (`chop`), split shields (`split`), take limbs, can take a head. Little thrusting.
- **Poleaxe**: three heads. It picks one by the foe: against plate, the **hammer** (crush, dents, `daze`); against little armour, the **axe blade** (chop); the **top spike** to thrust (puncture, high pierce); the butt spike behind. Also **hooks the leg** to trip (`trip`) and hooks the neck. Two-handed: no shield.

### 4. spear (sonnet): spear; `arms_spear.js`
- The most common weapon in battle. **Reach**: keeps the foe at the point; backs off when crowded; jabs, jabs, then lunges. Overhand with a shield, two-handed without. Deep punctures that bleed a lot (`puncture`, high `bl`). A hard thrust can **pin** or push a man back (`pin`, `knock`). Weak in close: once a man gets past the point, he uses the shaft (butt, haft blocks).
- **In the crush: the second rank stabs over the first.** Spearmen in a line keep their points level and work together. Check what band.js and crowd.js already do and build on it.

### 5. looks (opus): how each wound looks and bleeds; `blood.js` and `gore.js` patches, or a new `woundlook.js`
- Read `w.v` and draw each look on the body (the wound texture in blood.js, shader `Bld()`), readable at the 20v20 game zoom, not only up close:
  - `slash`: a long thin clean line along the blade's path, lips slightly open, blood running from it.
  - `chop`: short, wide, gaping and deep; torn cloth or burst mail around it; lots of blood.
  - `puncture`: a small dark round hole; a trickle running down; burst mail rings around it.
  - `tear`: three or four ragged parallel rakes.
  - `bruise`: dark swollen red-purple skin with no open line; on the face, a split lip or nose blood.
  - `smash`: a wide crushed dark patch with split skin; blood bursting.
- Spray and drops at the moment of the hit, by look: a fan along the swing (slash), a heavy gout with chunks (chop), a jet as the point comes out and then drips (puncture), flecks (tear), nothing or spit (bruise), a burst and mist (smash).
- Listen to `Arms.hear` for the weapon lanes' events (for example a broken bone, a caved helmet) and show them if it helps.
- Works in both looks (modern and painted). Tests with `Arms.force` and forced wounds (`Fight.addWound(m,j,lp,s,k,a,dir,{v:'chop'})`).

### 6. sound9 (sonnet): sound by weapon; `sound.js` patches
- Swings by weapon: a knife flicks, a sword swishes, a longsword whooshes long, a greatsword booms low, an axe or mace swings short and heavy, a maul pushes air slowly, a spear hisses on the thrust, a club whoofs rough.
- Hits by `d.lb` (`v` and the armour `ar`, and the rank `d.st`): slash on cloth and flesh; chop with a bone crunch; puncture wet, with a squelch as it comes out; tear a rip; bruise a dull thud, on mail a jingle, on plate a dull dent clang; smash a crack and a heavy thud; a mace on a helmet rings.
- Weapon on weapon: blade on blade rings; axe or mace on a blade clanks; on a haft, a wooden knock; spear shafts clack.
- Listen to `Arms.hear` for the weapon lanes' events (`knock`, `down`, `bone`, `helm`, `split`, `hook`, `trip`, `cleave`, `pin`) and give each a sound.
- Render the same kind of WAV mixes as round 8 (tools are in `agents/sound/`), one per weapon family, to `agents/sound9/`.

## Rules
- Wrap, never replace. Only touch men with your weapons. Respect `Arms.on`.
- Put your file in the script order in `index.html` and `campaign.html`: the weapon lanes right after `fury.js` (`arms_blades`, `arms_blunt`, `arms_axes`, `arms_spear`; armstat.js, simx.js and simr.js already list these names). The looks and sound lanes patch existing files.
- Small marked patches to shared files are fine (`/*r9 <lane>: why*/`). List each one in your report. Keep them small: other lanes patch the same files.
- Don't change other lanes' weapons. If you need something from another lane, call it if present and fall back if not.
- Poses: keep the blade error rules (simx: median under 2 cm, 90% under 9 cm). Check your own moves with armstat's error column.
- Balance: no weapon should win everything. The table should read like the real thing: a mace or poleaxe hammer does well against plate, a sword does well against no armour, a spear wins at range and loses up close, a maul wins if it lands and loses if it misses.
- Speed: the battle frame (tq.py battle) must stay within about 5% of the base (8–9.5 ms here).

## Checks before you report
1. `node simx.js 30` and `node simr.js 20`: bad 0, the error rules hold.
2. `python3 tq.py`: bad 0 in every scene, no new errors.
3. `node armstat.js 16`: your weapons' rows, before and after.
4. Films (contact sheets) of each of your weapons in a duel (modern look) and one in skirmish or battle, saved in your folder, and look at them yourself.
5. A short report: what each weapon now does (fight and damage), the events you fire, every patch to a shared file, what you are unsure about.
