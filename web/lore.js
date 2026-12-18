/* Who a man is: his build, his looks, his fighting style, his traits, and now and then a gift. Everything here is data, so adding more variety means adding lines. */
const Lore=(()=>{
const BUILDS=[{n:'ordinary',w:9,k:1,bk:1,hd:1},{n:'scrawny',w:3,k:.97,bk:.80,hd:1.06,hp:.85,spd:.06},{n:'lanky',w:3,k:1.07,bk:.86,hd:.97,reach:.05},{n:'stocky',w:3,k:.92,bk:1.22,hd:1.04,hp:1.12},{n:'barrel-chested',w:2,k:.98,bk:1.32,hd:.98,hp:1.2,dmg:1.1,spd:-.05},{n:'half-grown',w:2,k:.88,bk:.86,hd:1.12,hp:.8,spd:.08},{n:'huge',w:1,k:1.16,bk:1.30,hd:.94,hp:1.45,dmg:1.22,spd:-.10,reach:.08}];
/* styles: how he stands, what he likes to do, how he answers */
const STYLES={
 drill:{nm:'Drilled',say:'Fights the way he was taught.',w:5,like:{},def:{shield:1,parry:1,dodge:1},agg:1,drift:1},
 wall:{nm:'Wall',say:'Hides behind his shield and waits for you to tire.',w:3,like:{bash:3,rim:3,under:4,thrust:2,over:.8,spin:0,leap:0,slide:.3},def:{shield:2.4,parry:.6,dodge:.3},agg:.7,drift:.4,rip:.18,pb:.06,shield:1},
 dancer:{nm:'Dancer',say:'Never stands where you aimed.',w:2.4,like:{spin:5,slide:5,leap:2.4,flick:3,back:1.5,over:.5,bash:.2,kick:.5,twirl:3,offcut:1.5},def:{shield:.5,parry:.8,dodge:3.2},agg:1.1,drift:2.6,rip:.10},
 duelist:{nm:'Duelist',say:'Patient point, sudden lunge.',w:2.4,like:{lunge:6,flick:4,thrust:3,shigh:3,over:.4,right:.5,bash:.1,kick:.2},def:{shield:.7,parry:2.8,dodge:1.3},agg:.85,drift:1.3,rip:.24,feint:.45,bal:{def:-.06}},
 brawler:{nm:'Brawler',say:'Boots, elbows, dirt in the eyes.',w:2.6,like:{headbutt:7,tackle:5,dirt:4,trip:6,kick:5,bash:3,over:1.3,flick:.2,thrust:.4,butt:2},def:{shield:1,parry:.6,dodge:.7},agg:1.5,drift:.8,bal:{hp:1.22,def:.06}},
 reaper:{nm:'Reaper',say:'Two hands, wide arcs. Stand well back.',w:2.2,like:{sweep:2,cleave:1.6,whirl:1.5},def:{shield:0,parry:1.6,dodge:1},agg:1.15,drift:1,two:1},
 twin:{nm:'Two blades',say:'One hand asks, the other answers.',w:1.6,like:{offcut:2,cross:2.4,flick:2,spin:1.5},def:{shield:0,parry:1,dodge:1.3,off:3},agg:1.3,drift:1.6,rip:.15,twin:1}};
const TRAITS={strong:{nm:'Strong',dmg:1.22},quick:{nm:'Quick',spd:.12},tough:{nm:'Tough',hp:1.35},tireless:{nm:'Tireless',reg:2},hot:{nm:'Hot-headed',agg:1.45,def:-.06},careful:{nm:'Careful',agg:.7,def:.07},steady:{nm:'Steady',steady:1},lucky:{nm:'Lucky',luck:.14},sharp:{nm:'Sharp-eyed',arrow:.4,def:.02},sly:{nm:'Sly',feint:.35,flank:1.35},clumsy:{nm:'Clumsy',spd:-.07,def:-.05},stubborn:{nm:'Stubborn',hp:1.12,steady:1},cruel:{nm:'Cruel',dmg:1.1,agg:1.15},loyal:{nm:'Loyal',loyal:1},timid:{nm:'Timid',agg:.55,def:.03,timid:1}};
/* gifts: rare, hidden until a fight brings them out. Talent, not magic. */
const GIFTS={
 sight:{nm:'Sees it coming',epi:'the Unseen',say:'He moves before the blow does.',sign:'Watches your shoulders, not your hands.',def:.24,rip:.5},
 thunder:{nm:'Thunder arm',epi:'Shieldbreaker',say:'Shields split and men fly.',sign:'Snapped two practice swords this morning.',dmg:1.45,crush:1},
 rise:{nm:'Won’t stay down',epi:'the Unkillable',say:'He was dead. He’s getting up.',sign:'Has been given up for dead twice.',hp:1.1,rise:1},
 wind:{nm:'Quick as wind',epi:'the Wind',say:'He’s behind you already.',sign:'Nobody saw him join the line.',spd:.32,dodge:4,def:.08},
 heart:{nm:'Men follow him',epi:'Ironheart',say:'Every man near him stands taller.',sign:'The others go quiet when he talks.',aura:1,reg:1.8,def:.06},
 still:{nm:'Better every minute',epi:'the Long Day',say:'The longer it goes, the worse for you.',sign:'Breathing slowly after the run. Too slowly.',still:1,reg:6},
 hands:{nm:'Learns in a glance',epi:'the Mirror',say:'He just used your own move on you.',sign:'Copies the sergeant’s grip without being told.',learn:1},
 gap:{nm:'Always finds the gap',epi:'the Needle',say:'There’s a gap in every armor. He sees it.',sign:'Hit the same knot in the post nine times.',crit:.38}};
const SIGNS=['Chews straw and says little.','Asks when supper is.','Holds his weapon a hand too high.','Keeps looking back at the road home.','Laughs at everything the sergeant says.','Has good boots. Won’t say from where.','Stands like he’s carrying water.','Counts the men opposite, twice.','Already lost his gloves.','Says his brother was a legend.','Grips too tight. White knuckles.','Sings under his breath.','Squints into the sun.','Hit the post hard, then shook his wrist.','Quick feet, poor aim.','Tells everyone he was born in a storm.','Has a scar he won’t talk about.','Picks the heaviest thing on the rack.'];
const FIRST='Bram Wick Joss Corin Hob Alder Tam Ned Rafe Col Wat Giles Perrin Jory Edric Ansel Dunstan Hale Osric Lud Cuth Merrick Toby Ewan Finn Garth Hugh Ivo Jem Kit Lorcan Miles Noll Orrin Piers Quill Rowan Simm Tolly Ulf Warin Yorick'.split(' '),LAST='Tolley Arden Farrow Pell Marsh Finch Orrick Garrow Denby Hathern Sorrel Brack Ould Vane Moss Crowe Rook Briar Penn Carrow Thorne Sallow Wren Holt Ashby Fenn Gale Harrow Kestrel Lowe Mallow Nash Pike Reeve Stroud Tarn Underhill Wolde Yarrow Cobb'.split(' ');
return{BUILDS,STYLES,TRAITS,GIFTS,SIGNS,FIRST,LAST}})();
