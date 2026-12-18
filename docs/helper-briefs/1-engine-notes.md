# Fight engine notes for helpers
Medieval fighters, made-up world, NO magic. Hand-painted look, stylized and bold. Plain JS files loaded with <script>; no build step.
Work ONLY inside your own folder (/home/claude/game/fight/agents/<you>/). Never edit the shared files in /home/claude/game/fight/out.
The machine has 2 CPU cores shared by several helpers: never start more than one browser or render at a time, keep film sheets small, do not loop.

## Pose numbers (fight.js, `over()` and table `F` near the top)
A pose is an object with any of: hip:[x,y,z] (z .90 standing, .50 kneeling), lean (+ forward, radians), roll, twist (+ turns the chest to his LEFT),
hy (head yaw), hp (head pitch, + down), hl:[x,y,z] left hand, hr:[x,y,z] right hand (metres, in the man's own space: x right, y forward, z up; shoulder height 1.45, reach about .57 from the shoulder at x +-.21),
wd:[x,y,z] right weapon direction, sn:[x,y,z] shield facing (or the left blade's direction for two-blade men), ed (edge direction),
fall (1.5 = flat on his back, -1.5 = flat on his face), slide (shift along facing while falling, about .42 with fall 1.5, -.35 with -1.5), loose (1 = feet no longer planted), air (metres off the ground).
A clip is keys: [[time, pose, ease], ...] ease 0 smooth, 1 fast start, 2 fast finish. Last key is usually [t, {}, 0] (back to guard). Deaths end lying down instead.
Existing examples for every kind: search fight.js for `const A={`, `TAUNT=`, `AMB=`, `function hurt`, `function die`.

## Film tool
`python3 -c "from film import film; film([('label',\"two(1,{style:'reaper',w:'w_great'},1,{style:'wall',w:'w_mace'});go('cleave','shield')\",6,.14)],out='sheet.jpg')"` then look at sheet.jpg with the Read tool.
`two(rankA,{style,w,sh},rankB,{...})` sets up Blue (A, left) and Red (B). `go(attack, answer, rev)` runs one attack; answer is 'hit','shield','parry','off','dodge'. `run(seconds)`, `F` is Fight, `V` is the camera ({ppm:pixels per metre, yaw, pitch, x, y}).
Styles: drill wall dancer duelist brawler reaper(two-handed) twin(two blades). Weapons: w_sword w_long w_falch w_axe w_mace w_club w_spear | two-handed w_great w_pole w_maul. Shields sh_plank sh_round sh_kite; off-hand o_knife o_falch.
`node sim.js 300` runs 300 duels without drawing and prints variety, contact accuracy and any bad numbers.
