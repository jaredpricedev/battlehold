# Eighth round: the premium push (look, detail, effects, sound)

The user liked round 7 ("quite impressive") and asked to "10x it", to "AAA ultra premium". He chose:
1. **Look: "modern classic RTS"**, like Age of Mythology Retold, Age of Empires II: Definitive Edition and Age of Empires IV. That means:
   - real materials and smooth lighting;
   - readable units with strong team colours;
   - lush blended terrain.
   It does NOT mean the hand-painted ink look.
2. **Focus:** the look, more detailed men and effects, and sound.
3. **No downloaded assets:** everything is made in code (procedural textures, procedural sound, script-built meshes). Movement stays as it is this round.

Read first:
1. `agents/README.md`: poses, clips and the film tool.
2. `agents/README3.md`: hooks and the wrapping rule.
3. `agents/README7.md`: last round. Its files are wounds, gore, blood, wreck and fury; read the parts that touch your lane.

## The style switch (lead's work in the base; do not move or rename it)
- `Paint.style`: 1 = modern (the default), 0 = painted (the old look).
  - The page has a "Look" select that sets it, remembered in localStorage.
  - The shaders get `uniform int uStyle`.
- **Every change you make to the look must sit behind `uStyle==1` (or `Paint.style===1` in JS).** With style 0 the game must look exactly as it does now. That is how the user compares.
- Markers in `out/paint.js`, where the shader text is injected at load (`FM.replace('/*MAT1*/', chunk)`, as blood.js and marks.js do):

| Shader | Marker | Purpose | Lane |
|---|---|---|---|
| FM (men, props, arrows) | `/*MAT0*/` | function definitions | 2 |
| FM | `/*LND0*/` | function definitions | 3 |
| FM | `/*LIT0*/` | function definitions | 1 |
| FM | `/*MAT1*/` | end of the men branch (`uMode==0`), before blood | 2 |
| FM | `/*LND1*/` | end of the props branch (`uMode==1`) | 3 |
| FM | `/*LIT1*/ … /*LIT2*/` | brackets the old toon lighting block | 1 |
| FG (ground) | `/*LNDG0*/`, `/*LNDG1*/` | functions; ground colour | 3 |
| FG | `/*LITG0*/`, `/*LITG1*/ … /*LITG2*/` | functions; brackets the ground's toon shading | 1 |
| FT (grass tufts) | `/*LNDT0*/`, `/*LNDT1*/` | tufts | 3 |
| FP (post) | `/*POST0*/`, `/*POST1*/` | functions; before the final write | 1 |

- In FM the lead declared `float rough=.8,metal=0.,sss=0.,emis=0.;` right after the base colour `c`.
  - Material lanes set these, and the base colour, per material id `M`.
  - The lighting lane reads them.
- **Modulate, never replace.** When your chunk runs, `c` already holds team colours, heraldry, the wreck cracks and dents, and scars. Blood is painted after `/*MAT1*/`, on top. Mix and multiply detail into `c`; never overwrite it with a flat value.

## Who owns what (one new file each, plus small marked patches reported as a diff against `/home/claude/game/fight/stage_r8_base/`)

### 1. light.js: light and post-processing (modern style only)
- **Men and props** (inject at `/*LIT0*/`, and in modern style bypass the block between `/*LIT1*/` and `/*LIT2*/`):
  - a smooth physically based shade: warm sun with soft shadows, a cool sky hemisphere, ground bounce, and specular from `rough` and `metal`;
  - the existing per-vertex `vAO`, a rim light for readability, and `sss` for skin and cloth;
  - no toon bands and no paint wobble.
- **Ground** (`/*LITG0*/`, `/*LITG1*/`, `/*LITG2*/`): the same lighting and soft shadows, without the purple toon shadow.
- **Shadows:** softer and steadier, using PCF with a wider kernel or Poisson taps. Shadow edges must not swim when the camera pans.
- **Post (FP, `/*POST0*/` and `/*POST1*/`, plus extra passes in `frame()` and `size()`):**
  - filmic tone mapping (ACES or AgX) and colour grading toward the warm, rich look of Age of Mythology Retold;
  - screen-space ambient occlusion from depth (and normals in `oX` if you need them; in modern style you may repurpose `oX`);
  - bloom on bright highlights and sparks;
  - light distance haze; a slight vignette and sharpen.
  - In modern style: no ink outlines, no paper texture, and no ink "wake" effect. The gift-wake moment can become a short desaturate-and-focus instead.
  - Keep a thin, soft silhouette only where it helps units read against the ground. Retold has none; try both and choose by looking.
- **`Paint.quality`:** 1 = high, 0 = low for phones (no SSAO, cheaper bloom, fewer shadow taps). Default 1 on desktop and 0 on coarse-pointer or small screens.
- **Budget:** the modern frame at 1300x800, quality 1, costs at most about 1.6x the painted frame in this software renderer. Measure both, back to back.

### 2. mat.js: materials on the men and their gear (modern style, `uMode==0`)
- Inject at `/*MAT0*/` and `/*MAT1*/`. Read the FM men branch first to learn every material id `M` (skin 1/30, hair 2, mail 9, plate 7/8, wood, leather, cloth, team colours 3/10/11/24/25/27, …).
- Procedural detail per material, crisp at close zoom and calm at game zoom (fade detail with `uPx`), and `rough` and `metal` set for each:
  - mail rings;
  - brushed plate with edge wear;
  - leather grain and stitching;
  - wool and linen weave, and quilted gambeson;
  - skin tone variation with `sss`, and hair strands;
  - wood grain on shafts and shields;
  - painted heraldry with crisp edges and a little wear;
  - dirt and mud rising on boots and hems.
- Team colours stay strong and saturated, so you can tell sides apart at the battle zoom.
- **Budget:** keep the branch cheap. A handful of noise calls per pixel, no loops over 8.

### 3. land.js: the ground and the world (modern style)
- **Ground (FG, `/*LNDG0*/` and `/*LNDG1*/`):**
  - Turn the painted ground texture into terrain materials: read its colour as a hint of grass or dirt, then blend detailed procedural layers (lush grass, dry grass, packed dirt paths, mud, rock and pebbles) with soft noisy transitions.
  - Keep `Mk(c,…)` (the marks decal buffer: blood, prints) working on top.
  - Set a ground roughness for the lighting lane: wet mud shines a little.
- **Grass tufts (FT, `/*LNDT0*/`, `/*LNDT1*/`):** blades that match the ground colour, with tip highlights.
- **Props (FM `uMode==1`, `/*LND0*/` and `/*LND1*/`):** castle stone with mortar and moss, wood planks and beams, roof and tent canvas, tree bark and leaves with some light through them, and rocks.
- **Shader work only. Do not rebuild world meshes**; the detail lane owns the model tools.
- **Budget:** cheap per pixel. The ground covers most of the screen.

### 4. Detail: more detailed men and gear (meshes; works in BOTH styles)
- **The builders:**
  - men: `/home/claude/game/fight/mkmesh.py`, `mesh.py` and `model.cpp` (signed distance field models, meshed with triangle budgets);
  - extra gear: `agents/gear/mkextra.py` with `agents/gear/model.cpp` and `extra*.inc`.
  - FIRST check that rebuilding from the current sources reproduces the current `men.json` and `men_extra.json`, or close to it. Copy the tools into your own folder; never edit the originals.
- **Add:**
  - hands with a thumb and grouped fingers that grip;
  - faces with brow, nose, cheekbones, jaw and ears;
  - armour pieces with thickness: pauldrons, couters, belts with buckles, pouches, straps, mail hems;
  - helmet rivets, nasals and rims;
  - weapon fullers, crossguards and pommels;
  - shield rims and bosses.
- **Budgets:** near meshes at most about 1.7x the current triangles per man; far meshes unchanged.
- **Keep:** the vertex format, material ids, bone ids, part names (`man0_near`, …), LOD names and bind pose. Everything else depends on them:
  - gore.js measures the meshes at load for its stumps;
  - cloth.js hides cloak and skirt triangles;
  - wreck.js cuts shields into shards;
  - blood.js paints in bind space.
  Check each of these still works, with films.
- Film close-ups at ppm 250–350 in both styles, and at the game camera.

### 5. fx2.js: effects and camera
- **Effects** that suit the modern look:
  - soft lit dust puffs from feet, falls and impacts;
  - drifting battlefield haze and smoke in the big scenes;
  - bright sparks with a glow (additive on the overlay) for steel on steel;
  - wood chips and splinters;
  - small embers.
  - Read fx.js, blood.js and wreck.js and do not duplicate them. In painted style keep fx.js as it is.
- **Camera:** short close-up moments on a legend's kill, a head coming off or a gift waking, near the view centre: an eased push-in for about .8–1.2 s, then a return.
  - Rate-limited (at most once every 12 s), never while the user is dragging or zooming, and never in the 500-man battle unless it is close to the camera.
  - Coordinate with fury.js's slow motion (use it, do not stack another).
  - This needs a small marked patch to `main.js` `camera()` (and the same in camp_battle.js), as a diff.
- **Budget:** about .1 ms per step. Cap particles.

### 6. sound.js: sound, synthesised in code with Web Audio
- **What makes sound:**
  - steel on steel: blade clashes, binds and scrapes, using modal synthesis with inharmonic partials so it rings like steel, not a beep;
  - parries;
  - shield thuds (wood, with a metal boss);
  - flesh hits: cut, stab and crush, plus a bone crunch for a cut-off part;
  - armour jingle when men move;
  - footsteps on earth;
  - bow and crossbow release, arrow whoosh, and arrow hits (flesh, shield, ground);
  - bodies falling;
  - grunts and shouts (formant synthesis; keep them short and believable, and leave them out rather than ship silly ones);
  - a battle bed that grows with how many men are fighting near the view.
- **Mixing:** place sounds by screen position (pan) and distance from the view centre and zoom (gain and low-pass).
  - Cap the voices (about 24) and pool the nodes.
  - In the 500-man battle, fold distant blows into the bed instead of playing them one by one.
  - Use a master compressor, never clip, and use your own random numbers.
- **Start the AudioContext on the first click or key** (browsers block audio before that).
  - Add a Sound on/off button and a volume control to the page bar, remembered in localStorage.
  - In the campaign, read the same setting.
  - Both as marked patches to `index.html` and `campaign.html`.
- **No AudioContext in the sims:** guard everything.
- **Verify without ears:**
  - Render each sound offline in the headless browser (OfflineAudioContext), write WAV files and spectrogram PNGs, look at them, and check peak and RMS.
  - Save the WAVs as `sounds/*.wav` in your folder so the lead and user can listen.
- **Budget:** about .1 ms per step for the logic.

## Rules
1. Work only in `/home/claude/game/fight/agents/<you>/`. It holds a private copy of the game (`out/`) and the tools (`film.py`, `t1.py`, `sim.js`, `simx.js`, `simr.js`, `t15.py`, `tq.py`, `fcap.py`, `lfilm.py`).
   - `lfilm.py` films the real page: `python3 lfilm.py out.jpg mode frames gap start [zoom] [W] [H] [js]`. zoom is the camera's pixels per metre, or 0 to keep the page's own.
   - The style is set in the page with `Paint.style=1` or `0`. Pass it in `js`, or edit your copy.
2. **Six helpers share 2 CPU cores.**
   - Renders take turns through the lock (`/tmp/render.lock`).
   - While developing, run `node simx.js 8`. Run the full measures once, at the end.
   - Keep film sheets small, 6 to 12 frames. LOOK at every sheet with the Read tool and fix what reads badly.
   - Film in modern style at the game camera (duel, 20 against 20, 500 men), close-ups, and one painted-style check that nothing changed there.
3. **Measures must hold:**
   - `node simx.js 30` and `node simr.js 20` print bad 0;
   - `python3 tq.py` prints bad 0 in every scene;
   - your budget, measured back to back with and without your file.
4. `node --check` your file. Wrap hooks, never replace them. Use your own random numbers.
5. **Final report, short (under 400 words):**
   - what you made;
   - numbers before and after;
   - sheets you looked at, with paths;
   - patches, as diff file paths;
   - what you are not happy with.
