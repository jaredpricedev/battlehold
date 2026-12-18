# Second round: ranks and archers. Read /home/claude/game/fight/agents/README.md first (poses, clips, film tool).
Made-up medieval world, NO magic. Hand-painted, bold, stylized. The player looks from above, about 45 degrees down, men are 60 to 200 pixels tall:
so every move must read from its SILHOUETTE (hips, lean, arms wide or tight, weapon line), not from small details.

## What we want the player to see at a glance
- Recruits (st 0): clumsy, frightened, too big wind-ups, off balance.  Veterans (st 1): textbook, the plain engine.
- Legends (st 2): upright, calm, weapon low, tiny movements until the last moment, flows through several men. One legend is worth about five recruits.
- Gifted recruits (st 0 with m.gift): dressed in rags but clearly not clumsy. Each gift stands and moves in its own way. Once awake (m.awake) they fight like legends.

## Plug points (read out/ranks.js, it is short)
- `Ranks.GUARD.green|cower|master` : {kind:[pose or g=>changes,...]}, kind is blade, axe, spear, two, dual or _ (any). Several per kind: the man changes between them every few seconds.
- `Ranks.GIFT[gift]` : {guard:{kind:[...]}, pose(m,P,T,w)} pose() adds small living motion every frame (P = 30 numbers, names from Body: HX HY HZ LEAN ROLL TWIST HYAW HPIT HL HR WD SN; w = 0..1 strength).
- `Ranks.CLIPS.stumble` (functions of side s=1|-1 returning keys), `Ranks.CLIPS.waver` (keys).  `Ranks.POSE.green|master(m,P,T,w)`.
- `Fight.A[name]={...}` adds an attack (same fields as in fight.js `const A={`, also set n:name). Extra fields: `rank:0` only clumsy recruits, `rank:2` only legends and awake gifted men,
  `gift:'sight'` only that gift, `crowd:1` picked when several enemies are near, `wide:1` hits others in front, `ring:1` (with wide) hits all round him. `turn:1` he turns a full circle in the wind-up.
- `Fight.PLUG` holds single hooks used by ranks.js. Do not replace them; if you need more behaviour, wrap: `const old=Fight.PLUG.kill;Fight.PLUG.kill=(a,d)=>{old(a,d);...}`.
- `Fight.play(m,'name',keys,{soft:1|weak:1|down:1})` plays a clip. soft = can be interrupted, weak = helpless while it plays. `Fight.busy(m)`.
- Never use these names on a man for your own data, they are taken: fl fr cl t h hh x y z k b w sh P Q M J V q g gt st. Put your own data in one object, m.my<You>.

## Rules
- Work ONLY in your own folder. It holds a private copy of the game (out/). Deliver ONE new js file, named in your task. Don't edit shared files; if an engine change is needed, describe it in your report in a few lines.
- Renders take turns through a lock, so a film may wait a little. Use one film sheet per check, at most 12 to 18 frames, w=300. Aim for 5 to 9 sheets in total.
- Look at every move you deliver at least once, from the game's camera (pitch .40) and fix what reads badly: hands through the body, weapon through own head or legs, feet sliding, floating.
- Before you finish: `node --check` your file, then `node simr.js 20` in your folder must print `bad 0`.
- Plain, short words in any text the player can read. No "magic", no jokes about real people.
- Report: what you made (names), what you looked at, what you are not happy with. Short.
