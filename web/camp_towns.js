/* camp_towns.js: the whole interface of the campaign, drawn into #ui (in its own child, #bh-towns, so other files can use #ui too).
   Start screen, top bar, chronicle, roster, place screens (village, town, castle, bandit camp), game over.
   Every rule lives in camp_state.js; the few rules that were missing are marked "RULE (towns)" and live under Camp.Towns. */
(()=>{
const G=globalThis,C=G.Camp;if(!C)return;
/* the fight engine and its lore are plain `const`s in classic scripts: reach them without relying on globalThis */
try{if(!G.Fight&&typeof Fight!=='undefined')G.Fight=Fight}catch(e){}
try{if(!G.Lore&&typeof Lore!=='undefined')G.Lore=Lore}catch(e){}
const T=C.Towns={},doc=document,F=()=>G.Fight||{},LO=()=>G.Lore||{};
const clamp=(v,a,b)=>v<a?a:v>b?b:v,RANK=['Recruit','Veteran','Legend'];
const SHIELD={sh_plank:'plank shield',sh_round:'round shield',sh_kite:'kite shield',o_knife:'long knife in the off hand',o_falch:'second blade'};

/* ---------- tiny DOM helper ---------- */
function add(e,kids){for(const k of kids.flat(9)){if(k==null||k===false)continue;e.append(k.nodeType?k:doc.createTextNode(String(k)))}}
function h(tag,a,...kids){const e=doc.createElement(tag);if(a)for(const k in a){const v=a[k];if(v==null||v===false)continue;
  if(k==='class')e.className=v;else if(k==='on')for(const ev in v)e.addEventListener(ev,v[ev]);else if(k==='style')e.style.cssText=v;
  else if(k in e&&k!=='list'&&k!=='role')e[k]=v;else e.setAttribute(k,v===true?'':v)}add(e,kids);return e}
const plural=(n,a,b)=>n+' '+(n===1?a:b||a+'s');

/* ---------- stylesheet ---------- */
const CSS=`
#ui>#bh-towns{position:absolute;inset:0;pointer-events:none;font-family:"Alegreya Sans",Optima,Candara,sans-serif}
#bh-towns>*{pointer-events:auto}#bh-towns *{min-width:0}
#bh-towns h1,#bh-towns h2,#bh-towns h3{font-family:"Grenze Gotisch","Alegreya Sans",serif;font-weight:600}
/* top bar */
.bh-top{position:absolute;left:0;right:0;top:0;display:flex;align-items:stretch;padding:5px 8px;gap:0;background:linear-gradient(#143d4bf5,#143d4be0);border-bottom:2px solid #0a2029;box-shadow:0 3px 12px #0007;color:var(--stone)}
.bh-st{padding:1px 14px 1px 12px;border-right:1px solid #ffffff22;flex:0 1 auto;line-height:1.15}
.bh-st:last-of-type{border-right:0}
.bh-st small{display:block;font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:#c9dad6b0;white-space:nowrap}
.bh-st b{display:block;font:600 21px/1.1 "Grenze Gotisch",serif;white-space:nowrap}.bh-st i{display:block;font-style:normal;font-size:13px;color:#c9dad6cc;white-space:nowrap}
.bh-st.warn b,.bh-st.warn i{color:#ffb4a0}
.bh-bar{display:block;height:5px;margin-top:3px;border-radius:3px;background:#0a2029;overflow:hidden;min-width:70px}.bh-bar>span{display:block;height:100%;background:var(--saf);border-radius:3px}
.bh-bar.m>span{background:#8bc08a}.bh-bar.m.low>span{background:#d9674d}
.bh-dock{margin-left:auto;display:flex;gap:6px;align-items:center}
.bh-dock button{min-height:38px;padding:0 14px}
.bh-coin{display:inline-block;width:.8em;height:.8em;border-radius:50%;background:var(--saf);border:2px solid #b97e17;vertical-align:-.05em;margin-right:5px}
/* toasts */
.bh-toasts{position:absolute;left:50%;transform:translateX(-50%);top:70px;width:min(520px,calc(100% - 24px));display:flex;flex-direction:column;gap:6px;pointer-events:none!important}
.bh-toasts>*{pointer-events:none}
.bh-toast{background:#143d4bee;color:var(--stone);border-left:4px solid #c9dad6;padding:8px 12px;border-radius:3px;box-shadow:0 3px 10px #0006;font-size:16px;animation:bhin .25s ease-out}
.bh-toast.big{border-left-color:var(--saf);background:#1b1512ee;color:#fff3d6}
@keyframes bhin{from{opacity:0;transform:translateY(-8px)}}
/* hint */
.bh-hint{position:absolute;left:50%;transform:translateX(-50%);bottom:18px;width:min(560px,calc(100% - 24px));background:var(--paper);color:var(--ink);padding:12px 40px 12px 16px;border-radius:4px;box-shadow:0 6px 20px #0008;border:1px solid #1b151255;cursor:pointer}
.bh-hint b{font-family:"Grenze Gotisch",serif;font-size:20px;display:block}.bh-hint p{margin:2px 0 0}.bh-hint u{position:absolute;right:12px;top:8px;text-decoration:none;font-size:22px;opacity:.5}
/* modal */
.bh-veil{position:absolute;inset:0;background:#0b1e25a8;display:flex;align-items:center;justify-content:center;padding:14px}
.bh-sheet{width:min(940px,100%);max-height:100%;display:flex;flex-direction:column;color:var(--ink);border-radius:5px;overflow:hidden;
  background:radial-gradient(ellipse at 15% 0,#f7efd8 0,#ecdfbd 70%,#e3d3ab 100%);box-shadow:0 18px 60px #000b,inset 0 0 0 5px #efe4c8,inset 0 0 0 6px #1b151240;border:1px solid #1b1512}
.bh-hd{display:flex;align-items:flex-start;gap:10px;padding:16px 22px 8px}
.bh-hd h2{font-size:38px;flex:1}.bh-hd p{margin:2px 0 0;font-size:15px;color:#1b1512b0;font-style:italic}
.bh-x{min-height:40px;width:40px;padding:0;font-size:24px;line-height:1;background:transparent;color:var(--ink);border:1px solid #1b151255}.bh-x:hover{background:#1b151222}
.bh-tabs{display:flex;gap:6px;padding:2px 22px 10px;flex-wrap:wrap}
.bh-tabs button{background:#1b15121a;color:var(--ink);min-height:40px}.bh-tabs button:hover{background:#1b151230}.bh-tabs button[aria-pressed=true]{background:var(--deep);color:var(--stone)}
.bh-tabs .n{display:inline-block;margin-left:6px;padding:2px 7px;border-radius:9px;background:var(--saf);color:var(--ink);font-size:12px}
.bh-bd{padding:6px 22px 18px;overflow:auto;flex:1;min-height:120px}
.bh-ft{padding:10px 22px 16px;display:flex;gap:10px;justify-content:flex-end;align-items:center;border-top:1px solid #1b15122e;flex-wrap:wrap}
.bh-ft .sp{flex:1;font-size:15px;color:#1b1512b0}
.bh-bd p{margin:0 0 10px}.bh-lead{font-size:18px}.bh-note{font-size:15px;color:#1b1512b8}
.bh-bd h3{font-size:26px;margin:14px 0 6px}.bh-bd h3:first-child{margin-top:4px}
.bh-bd button:not(.go):not(.bh-x){background:var(--deep)}
.bh-red{color:var(--blood);font-weight:700}
.bh-empty{padding:26px 10px;text-align:center;color:#1b1512a0;font-style:italic;border:1px dashed #1b151240;border-radius:4px}
/* men */
.bh-men{display:grid;grid-template-columns:repeat(auto-fill,minmax(380px,1fr));gap:12px}
.bh-man{display:flex;gap:12px;padding:12px;background:#fbf5e3;border:1px solid #1b151238;border-radius:4px;box-shadow:0 2px 0 #1b151222}
.bh-man.me{border-color:var(--deep);box-shadow:0 0 0 2px var(--deep)}.bh-man.hurt{background:#f5e3d6}
.bh-rd{flex:0 0 52px;height:52px;border-radius:50%;display:flex;align-items:center;justify-content:center;font:600 28px "Grenze Gotisch",serif;color:#f7efd8;border:4px solid #8a6b3b;text-shadow:0 1px 0 #0006}
.bh-rd.r1{border-color:#aab6bb}.bh-rd.r2{border-color:var(--saf);box-shadow:0 0 0 2px #1b1512,0 0 10px #e9a93a99}
.bh-mb{flex:1;min-width:0}
.bh-mh{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}.bh-mh h3{font-size:26px;margin:0!important}
.bh-rank{font-size:12px;letter-spacing:.09em;text-transform:uppercase;font-weight:700;padding:1px 7px;border-radius:9px;background:#1b15121c}
.bh-rank.r2{background:var(--saf)}.bh-rank.me{background:var(--deep);color:var(--stone)}
.bh-why{margin:3px 0 6px!important;font-size:15.5px;line-height:1.35;color:#1b1512d0}
.bh-kv{display:flex;gap:6px 14px;flex-wrap:wrap;margin:4px 0 6px}.bh-kv span{font-size:15px}.bh-kv em{font-style:normal;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#1b151290;display:block;line-height:1}
.bh-kv b{font-size:17px}
.bh-tags{display:flex;gap:5px;flex-wrap:wrap;margin:2px 0 6px}.bh-tags span{font-size:13px;padding:1px 8px;border:1px solid #1b151244;border-radius:10px;background:#1b15120d}
.bh-gift{font-size:15px;margin:2px 0}.bh-gift.on{color:#7a4b00;font-weight:700}.bh-gift.off{color:#1b151290;font-style:italic}
.bh-act{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px}.bh-act button{min-height:40px}
.bh-act .price{font:600 24px "Grenze Gotisch",serif;margin-left:auto}.bh-act .why{font-size:14px;color:var(--blood);width:100%}
.bh-log{margin:4px 0 0;font-size:14.5px}.bh-log summary{cursor:pointer;color:#1b1512b8;min-height:28px}.bh-log ul{margin:4px 0 0;padding-left:18px}
.bh-succ{font-size:12px;letter-spacing:.08em;text-transform:uppercase;background:var(--blood);color:#fff;padding:1px 7px;border-radius:9px}
.bh-banner{background:#1b15120f;border-left:4px solid var(--saf);padding:8px 12px;margin:0 0 12px;border-radius:3px}.bh-banner.bad{border-left-color:var(--blood);background:#8c2a1c14}
/* places */
.bh-opts{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px;margin:8px 0}
.bh-opts button{min-height:54px;text-align:left;padding:8px 14px;line-height:1.2}.bh-opts button small{display:block;font-weight:400;font-size:13.5px;opacity:.85;margin-top:3px}
.bh-con{padding:12px 14px;background:#fbf5e3;border:1px solid #1b151238;border-radius:4px;margin-bottom:10px}.bh-con h3{font-size:24px;margin:0 0 2px!important}
.bh-sell{display:flex;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid #1b151222}.bh-sell span{flex:1}
/* journal */
.bh-chr{list-style:none;margin:0;padding:0}.bh-chr li{padding:5px 0 5px 64px;position:relative;border-bottom:1px dotted #1b151230}.bh-chr li b.d{position:absolute;left:0;top:5px;font:600 15px "Grenze Gotisch",serif;color:#1b151299;width:56px}
.bh-chr li.big{font-weight:700;background:linear-gradient(90deg,#e9a93a30,transparent)}
/* start screen */
.bh-start{position:absolute;inset:0;overflow:auto;color:var(--stone);display:flex;flex-direction:column;align-items:center;padding:28px 16px 40px;
  background:radial-gradient(ellipse at 50% 0,#27708a 0,#1d5263 40%,#0d2c37 100%)}
.bh-start:before{content:"";position:fixed;inset:0;pointer-events:none;background:repeating-linear-gradient(115deg,#ffffff06 0 2px,transparent 2px 9px),radial-gradient(ellipse at 50% 120%,#000a,transparent 60%)}
.bh-start>*{position:relative;max-width:1040px;width:100%}
.bh-ttl{text-align:center;margin:10px 0 18px}.bh-ttl h1{font-size:clamp(56px,11vw,112px);letter-spacing:.02em;text-shadow:0 3px 0 #0a2029,0 0 30px #e9a93a44;color:#f9efd2}
.bh-ttl p{margin:6px 0 0;font-size:clamp(17px,2.4vw,22px);color:#c9dad6;font-style:italic}.bh-ttl hr{border:0;height:3px;width:160px;margin:12px auto 0;background:linear-gradient(90deg,transparent,var(--saf),transparent)}
.bh-cont{display:flex;justify-content:center;margin:0 0 18px}.bh-cont button{min-height:60px;padding:0 28px;font-size:19px}
.bh-st-h{text-align:center;font-size:30px;margin:6px 0 12px;color:#f3ead2}
.bh-bgs{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}
.bh-bg{all:unset;box-sizing:border-box;cursor:pointer;display:flex;flex-direction:column;gap:6px;padding:14px 14px 12px;border-radius:4px;color:var(--ink);background:radial-gradient(ellipse at 20% 0,#f7efd8,#e6d8b4);border:1px solid #1b1512;box-shadow:0 5px 0 #0a2029,inset 0 0 0 4px #efe4c8,inset 0 0 0 5px #1b151240;transition:transform .12s}
.bh-bg:hover{transform:translateY(-3px)}.bh-bg:focus-visible{outline:3px solid var(--saf);outline-offset:3px}
.bh-bg[aria-pressed=true]{background:radial-gradient(ellipse at 20% 0,#fff1c4,#f1cf7c);box-shadow:0 5px 0 #0a2029,0 0 0 4px var(--saf),inset 0 0 0 4px #f6e4ac,inset 0 0 0 5px #1b151240;transform:translateY(-4px)}
.bh-bg h3{font-size:25px;line-height:1.02}.bh-bg svg{width:42px;height:42px;stroke:var(--ink);fill:none;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
.bh-bg p{margin:0;font-size:15px;line-height:1.35}.bh-bg .role{font-weight:700;font-size:14.5px;color:#5b3a00}
.bh-bg .st{display:flex;gap:12px;margin-top:auto;padding-top:6px;border-top:1px solid #1b151230;font-size:14.5px}.bh-bg .st b{font-size:18px}
.bh-name{display:flex;gap:10px;justify-content:center;align-items:center;flex-wrap:wrap;margin:20px 0 6px}
.bh-name label{font:600 24px "Grenze Gotisch",serif}.bh-name input{font:500 20px "Alegreya Sans",sans-serif;min-height:48px;padding:0 12px;border:2px solid #0a2029;border-radius:4px;background:var(--paper);color:var(--ink);width:min(300px,100%)}
.bh-name button{min-height:48px}
.bh-go{display:flex;flex-direction:column;align-items:center;gap:8px;margin-top:10px}.bh-go button{min-height:60px;padding:0 40px;font-size:21px}.bh-go p{margin:0;color:#c9dad6;font-size:15px}
/* game over */
.bh-over{position:absolute;inset:0;overflow:auto;background:radial-gradient(ellipse at 50% 20%,#3a1612,#120807 80%);display:flex;justify-content:center;padding:30px 14px;color:var(--stone)}
.bh-over>div{width:min(760px,100%)}.bh-over h1{font-size:clamp(46px,9vw,84px);text-align:center;color:#f3d9b5;text-shadow:0 3px 0 #000}
.bh-over .why{text-align:center;font-size:20px;font-style:italic;margin:8px 0 18px;color:#e9cfae}
.bh-over .tot{display:flex;justify-content:center;gap:10px 28px;flex-wrap:wrap;margin-bottom:18px}.bh-over .tot span{text-align:center}.bh-over .tot b{display:block;font:600 34px "Grenze Gotisch",serif;color:var(--saf)}.bh-over .tot em{font-style:normal;font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:#c9b69a}
.bh-over .card{margin-bottom:14px}.bh-over h3{font-size:26px;margin-bottom:6px}
.bh-over ul{margin:0;padding-left:20px}.bh-over li{margin:3px 0}.bh-over .go-row{display:flex;justify-content:center;gap:10px;margin:18px 0 30px;flex-wrap:wrap}
/* phone */
@media (max-width:700px){
 body{font-size:16px}
 .bh-top{display:grid;grid-template-columns:1.1fr 1.3fr 1fr;padding:4px 6px;gap:2px 0}
 .bh-st{padding:1px 8px}.bh-st b{font-size:18px}.bh-st small{font-size:10px}.bh-st:nth-child(3n){border-right:0}.bh-st i{font-size:12px;white-space:normal}
 .bh-bar{min-width:0}
 .bh-dock{position:fixed;left:0;right:0;bottom:0;margin:0;padding:6px 8px calc(6px + env(safe-area-inset-bottom));background:linear-gradient(#143d4bf5,#0f303bfa);border-top:2px solid #0a2029;gap:6px;z-index:2}
 .bh-dock button{flex:1;min-height:46px;padding:0 6px}
 #bh-towns.mo .bh-dock{display:none}
 .bh-toasts{top:104px}.bh-hint{bottom:70px}
 .bh-veil{padding:0;align-items:flex-end}.bh-sheet{width:100%;max-height:calc(100% - 6px);border-radius:10px 10px 0 0}
 .bh-hd{padding:12px 14px 6px}.bh-hd h2{font-size:32px}.bh-tabs{padding:2px 14px 8px}.bh-bd{padding:4px 14px 14px}.bh-ft{padding:8px 14px calc(12px + env(safe-area-inset-bottom))}
 .bh-men{grid-template-columns:1fr}.bh-man{padding:10px;gap:10px}.bh-rd{flex-basis:44px;height:44px;font-size:24px}
 .bh-bgs{grid-template-columns:1fr 1fr;gap:9px}.bh-bg{padding:11px 11px 9px}.bh-bg h3{font-size:21px}.bh-bg p{font-size:14px}.bh-bg svg{width:34px;height:34px}
 .bh-start{padding:16px 10px 0}.bh-ttl{margin:0 0 10px}
 .bh-foot{position:sticky;bottom:0;width:calc(100% + 20px);max-width:none;margin:10px -10px 0;padding:8px 10px calc(8px + env(safe-area-inset-bottom));background:#0d2c37;border-top:2px solid #0a2029}
 .bh-name{margin:0 0 8px}.bh-name label,.bh-go p{display:none}.bh-name input{min-height:44px;flex:1}.bh-name button{min-height:44px}.bh-go{margin:0}.bh-go button{min-height:52px;width:100%}
}
@media (max-width:420px){.bh-bgs{grid-template-columns:1fr}.bh-bg{flex-direction:row;flex-wrap:wrap;align-items:center}.bh-bg p,.bh-bg .st{flex:1 1 100%}}
@media (prefers-reduced-motion:reduce){.bh-toast,.bh-bg{animation:none;transition:none}}
`;

/* ---------- state of the interface ---------- */
let root,topEl,toastEl,dockEl,hintEl,modalEl,startEl,overEl,modal=null,R={},dirty=false,shownOver=false;
const wait=new Set();
const inGame=()=>!!(C.S&&!startEl&&!overEl);
function lore(){return LO()}
function traitName(t){const L=lore().TRAITS;return(L&&L[t]&&L[t].nm)||t}
function weaponName(r){const W=F().W;return(W&&W[r.w]&&W[r.w].nm)||'Weapon'}

/* ---------- hash-seeded luck for flavour text, so rumours do not change every time you look ---------- */
function hashRng(s){let x=2166136261;for(let i=0;i<s.length;i++){x^=s.charCodeAt(i);x=Math.imul(x,16777619)}return()=>{x^=x<<13;x>>>=0;x^=x>>>17;x^=x<<5;x>>>=0;return x/4294967296}}
const pickFrom=(L,r)=>L[Math.floor(r()*L.length)];

/* ---------- RULE (towns): pausing, so no clock runs behind an open screen ---------- */
if(!C.__townsTick){C.__townsTick=1;const t0=C.tick;C.tick=dt=>{if(C.paused&&!T._rest)return;return t0(dt)}}
function setPaused(){C.paused=!!(modal||startEl||overEl);if(root)root.classList.toggle('mo',!!modal)}

/* ---------- top bar ---------- */
function buildTop(){
  const mk=(label)=>{const v=h('b'),s=h('i'),el=h('div',{class:'bh-st'},h('small',{},label),v,s);return{el,v,s}};
  R.coin=mk('Coin');R.rn=mk('Renown');R.date=mk('Date');R.mor=mk('Morale');R.men=mk('Men');
  R.rnBar=h('span');R.rn.el.append(h('span',{class:'bh-bar'},R.rnBar));R.rn.s.hidden=false;
  R.morBar=h('span');R.mor.el.append(h('span',{class:'bh-bar m'},R.morBar));R.morBox=R.mor.el.lastChild;
  R.coin.v.innerHTML='<span class="bh-coin"></span><span></span>';R.coinNum=R.coin.v.lastChild;
  const dock=h('div',{class:'bh-dock'},
    h('button',{on:{click:()=>T.openRoster()},title:'Your men (R)'},'Men'),
    h('button',{on:{click:()=>T.openChronicle()},title:'Chronicle (C)'},'Chronicle'),
    h('button',{on:{click:()=>T.openMenu()},title:'Menu'},'Menu'));
  topEl=h('div',{class:'bh-top'},R.coin.el,R.rn.el,R.date.el,R.mor.el,R.men.el,dock);dockEl=dock;
}
function refreshTop(){
  if(!topEl||!C.S)return;const S=C.S,due=C.wagesDue()+(S.owed||0),dl=7-C.day()%7,me=C.me();
  R.coinNum.textContent=S.coin;
  R.coin.s.textContent=due?`Wages ${due} in ${dl}d`:'No wages due';
  R.coin.el.classList.toggle('warn',S.coin<due&&dl<=3);
  const nt=C.nextTitle(),t0=[...C.TITLES].reverse().find(([n,a])=>S.renown>=a),lo=t0?t0[1]:0;
  R.rn.v.textContent=C.title();R.rn.s.textContent=nt?`${Math.floor(S.renown)} of ${nt[1]} for ${nt[0]}`:`${Math.floor(S.renown)} renown`;
  R.rnBar.style.width=(nt?clamp((S.renown-lo)/(nt[1]-lo),0,1)*100:100)+'%';
  const dtxt=C.dateText().split(', ');R.date.v.textContent=dtxt[0];R.date.s.textContent=dtxt[1];
  const m=S.morale;R.mor.v.textContent=m<.25?'Mutinous':m<.45?'Sullen':m<.65?'Steady':m<.85?'Good':'Eager';R.morBar.style.width=Math.round(m*100)+'%';R.morBox.classList.toggle('low',m<.35);
  R.mor.el.classList.toggle('warn',m<.35);
  const al=C.alive(),hurt=al.filter(x=>x.woundUntil>S.t).length;
  R.men.v.textContent=`${al.length} / ${C.cap()}`;R.men.s.textContent=hurt?plural(hurt,'man','men')+' hurt':'All fit';
}
function later(){if(dirty)return;dirty=true;requestAnimationFrame(()=>{dirty=false;refreshTop();chromeVisibility()})}
function chromeVisibility(){const b=doc.getElementById('battle'),fighting=b&&!b.hidden,show=!!C.S&&!startEl&&!overEl&&!fighting;
  topEl.hidden=!show;toastEl.hidden=!show;if(hintEl)hintEl.hidden=!show;if(modalEl)modalEl.hidden=!!fighting}

/* ---------- toasts and the chronicle ---------- */
function toast(e){if(!toastEl||modal||startEl)return;const t=h('div',{class:'bh-toast'+(e.big?' big':'')},e.text);toastEl.append(t);
  while(toastEl.children.length>3)toastEl.firstChild.remove();setTimeout(()=>t.remove(),e.big?9000:5500)}

/* ---------- modal frame ---------- */
function closeModal(){if(!modal)return;const m=modal;modal=null;if(modalEl)modalEl.remove();modalEl=null;setPaused();if(m.onClose)m.onClose();C.save&&C.S&&!C.S.over&&C.save();later()}
function renderModal(){if(!modal)return;const m=modal,top=modalEl&&modalEl.querySelector('.bh-bd')?modalEl.querySelector('.bh-bd').scrollTop:0;
  const old=modalEl;
  const tabs=m.tabs?h('div',{class:'bh-tabs',role:'tablist'},m.tabs().map(t=>h('button',{role:'tab','aria-pressed':String(m.tab===t.id),on:{click:()=>{m.tab=t.id;renderModal();modalEl.querySelector('.bh-bd').scrollTop=0}}},t.label,t.n?h('span',{class:'n'},t.n):null))):null;
  const body=h('div',{class:'bh-bd'},m.body(m));const foot=m.foot?h('div',{class:'bh-ft'},m.foot(m)):null;
  const sheet=h('div',{class:'bh-sheet',role:'dialog','aria-label':m.title},
    h('div',{class:'bh-hd'},h('div',{style:'flex:1'},h('h2',{},m.title),m.sub?h('p',{},m.sub):null),m.noClose?null:h('button',{class:'bh-x','aria-label':'Close',on:{click:closeModal}},'×')),tabs,body,foot);
  const veil=h('div',{class:'bh-veil',on:{mousedown:e=>{if(e.target===veil&&!m.noClose)closeModal()}}},sheet);
  if(old)old.replaceWith(veil);else root.append(veil);modalEl=veil;body.scrollTop=top}
function openModal(spec){if(modal){const o=modal;modal=null;if(modalEl)modalEl.remove();modalEl=null;if(o.onClose)o.onClose()}modal=spec;hideHint();setPaused();toastEl.textContent='';renderModal();later();return spec}
T.close=closeModal;T.refresh=()=>{renderModal();refreshTop()};

/* ---------- man cards (roster, recruits) ---------- */
function roundel(m){const r=m.roll,hue=Math.round((r.hue||0)*360);return h('div',{class:'bh-rd r'+r.st,style:`background:hsl(${hue} 28% 32%)`},(r.name||'?')[0])}
function wagePart(m){const w=C.wageOf(m);return w?`${w} a week`:'no wage'}
function hurtDays(m){const d=(m.woundUntil-C.S.t)/24;return d>0?Math.max(1,Math.ceil(d)):0}
function lines(m){const r=m.roll;return h('p',{class:'bh-why'},r.from?`From ${r.from}. `:'',r.why||'')}
function gearTags(r){const out=[r.named||weaponName(r)];
  if(r.injury)out.push('Lingering injury');
  if(r.armorWear)out.push('Armor wear '+Math.round(r.armorWear)+'/9');
  if(r.sh?.startsWith('sh_'))out.push('Shield '+Math.round(100*(r.shieldHP??1))+'%');
  if(r.sh)out.push(SHIELD[r.sh]||'shield');if(r.b&&r.b.n)out.push(r.b.n);const sn=F().STYLES&&F().STYLES[r.style];if(sn&&sn.nm)out.push(sn.nm);for(const t of r.tr||[])out.push(traitName(t));return h('div',{class:'bh-tags'},out.map(x=>h('span',{},x)))}
function giftLine(m){const g=lore().GIFTS&&lore().GIFTS[m.roll.gift];
  if(m.roll.gift&&m.roll.awake&&g)return h('div',{class:'bh-gift on'},`Gift: ${g.nm} (${g.epi}). ${g.say}`);
  return h('div',{class:'bh-gift off'},'Gift: not known')}
function kv(pairs){return h('div',{class:'bh-kv'},pairs.map(([k,v])=>h('span',{},h('em',{},k),h('b',{},v))))}

function rosterCard(m,redraw){
  const S=C.S,r=m.roll,hd=hurtDays(m),isSucc=S.successor===m.id,dead=m.dead;
  const days=(dead?(m.died??m.left??C.day()):C.day())-m.joined;
  const acts=[];
  if(!dead&&!r.shoots&&(S.trophies||[]).length)acts.push(h('select',{'aria-label':'Trophy for '+r.name,on:{change:e=>{if(C.claimWeapon(m,+e.target.value))redraw()}}},
    h('option',{value:''},`Take a trophy (${S.trophies.length})`),S.trophies.map((x,i)=>h('option',{value:i},x.name))));
  if(!dead&&r.named)acts.push(h('button',{on:{click:()=>{C.ownArms(m);redraw()}}},'Own arms back'));
  if(!dead&&!m.me){acts.push(h('button',{'aria-pressed':String(isSucc),class:isSucc?'go':'',on:{click:()=>{if(isSucc){S.successor=null;C.note(`${r.name} is no longer named to lead.`)}else C.nameSuccessor(m.id);redraw()}}},isSucc?'Your successor':'Name successor'));
    if(R.confirm===m.id)acts.push(h('span',{},'Let him go?'),h('button',{class:'go',on:{click:()=>{R.confirm=null;C.dismiss(m.id);redraw()}}},'Yes, dismiss'),h('button',{on:{click:()=>{R.confirm=null;redraw()}}},'No'));
    else acts.push(h('button',{on:{click:()=>{R.confirm=m.id;redraw()}}},'Dismiss'))}
  const lg=(m.log||[]).slice(-8).reverse();
  return h('div',{class:'bh-man'+(m.me?' me':'')+(hd?' hurt':'')},roundel(m),h('div',{class:'bh-mb'},
    h('div',{class:'bh-mh'},h('h3',{},r.name),h('span',{class:'bh-rank r'+r.st+(m.me?' me':'')},m.me?`You, ${RANK[r.st].toLowerCase()}`:RANK[r.st]),isSucc?h('span',{class:'bh-succ'},'Successor'):null),
    lines(m),
    kv([['Days',Math.max(0,days)],['Fights',m.fights],['Kills',m.kills],['Scars',r.scars||0],['Wage',m.me?'none':wagePart(m).replace(' a week','/wk')]]),
    gearTags(r),
    hd&&!dead?h('div',{class:'bh-gift',style:'color:var(--blood);font-weight:700'},`Wounded: ${plural(hd,'day')} to mend`):null,
    dead?h('div',{class:'bh-gift',style:'color:var(--blood);font-weight:700'},m.gone?(m.gone==='dismissed'?'Let go on day ':m.gone==='maimed'?'Maimed, and left on day ':'Deserted on day ')+((m.left??0)+1):`Died on day ${(m.died??0)+1}: ${m.cause||'in battle'}`):null,
    giftLine(m),
    lg.length?h('details',{class:'bh-log'},h('summary',{},`His story (${lg.length})`),h('ul',{},lg.map(x=>h('li',{},x)))):null,
    acts.length?h('div',{class:'bh-act'},acts):null))}

/* ---------- roster ---------- */
T.openRoster=()=>{if(!C.S)return;R.confirm=null;
  openModal({title:'Your company',get sub(){const al=C.alive();return`${al.length} of ${C.cap()} men · wages ${C.wagesDue()} coins a week · ${C.S.coin} in the purse`},
    body(m){const S=C.S,al=C.alive().sort((a,b)=>(b.me?1:0)-(a.me?1:0)||b.roll.st-a.roll.st||a.joined-b.joined),gone=S.men.filter(x=>x.dead).sort((a,b)=>(b.died??b.left??0)-(a.died??a.left??0));
      const sc=S.successor&&C.find(S.successor),redraw=()=>{renderModal();refreshTop()};
      const nodes=[sc&&!sc.dead?h('div',{class:'bh-banner'},`If you fall, ${sc.roll.name} takes the company. He keeps most of your men but only part of your name.`):h('div',{class:'bh-banner bad'},'No one is named to follow you. If you fall, the company ends. Open a man\u2019s card and name him your successor.'),
        h('div',{class:'bh-men'},al.map(x=>rosterCard(x,redraw)))];
      if(gone.length){nodes.push(h('h3',{},'Fallen and gone'));nodes.push(h('div',{class:'bh-men'},gone.slice(0,12).map(x=>rosterCard(x,redraw))))}
      return nodes},
    foot:()=>[h('button',{class:'go',on:{click:closeModal}},'Back to the road')]})};

/* ---------- chronicle / journal ---------- */
function contractsList(st){return(C.S.contracts||[]).filter(c=>st.includes(c.status))}
function placeName(id){const p=C.S.world&&C.S.world.places.find(x=>x.id===id);return p?p.name:'somewhere'}
T.openChronicle=(tab)=>{if(!C.S)return;
  openModal({title:'The chronicle',sub:'What your company has done, in order.',tab:tab||'log',
    tabs:()=>{const k=contractsList(['taken']).length;return[{id:'log',label:'Chronicle'},{id:'con',label:'Contracts',n:k||null},{id:'lad',label:'Renown'}]},
    body(m){const S=C.S;
      if(m.tab==='con'){const L=contractsList(['taken','done','failed']).reverse();if(!L.length)return h('div',{class:'bh-empty'},'No contracts yet. Town boards post them each week.');
        return L.map(c=>h('div',{class:'bh-con'},h('h3',{},conTitle(c)),h('p',{class:'bh-note'},conInfo(c)),h('p',{},c.status==='taken'?`Take it before day ${Math.floor(c.due/24)+1}. ${plural(Math.max(0,Math.ceil((c.due-S.t)/24)),'day')} left.`:c.status==='done'?'Done.':'Failed.')))}
      if(m.tab==='lad'){const L=ladder();return[h('p',{class:'bh-note'},'Captains by renown. Rivals take the same contracts you do.'),h('ol',{style:'margin:0;padding-left:26px;font-size:19px'},L.map(x=>h('li',{style:x.me?'font-weight:700;color:var(--deep)':''},`${x.name}${x.title?', '+x.title:''}: ${Math.floor(x.renown)}`)))]}
      const log=S.log.slice().reverse();if(!log.length)return h('div',{class:'bh-empty'},'Nothing written yet.');
      let lastDay=-1;return h('ul',{class:'bh-chr'},log.map(e=>{const first=e.day!==lastDay;lastDay=e.day;return h('li',{class:e.big?'big':''},h('b',{class:'d'},first?'Day '+(e.day+1):''),e.text)}))},
    foot:()=>[h('button',{class:'go',on:{click:closeModal}},'Back to the road')]})};
function ladder(){const me={name:C.me()?C.me().roll.name:'You',renown:C.S.renown,title:C.title(),me:true};let L=[];
  try{if(C.AI&&C.AI.ladder)L=(C.AI.ladder()||[]).map(x=>({name:x.name||x.captain||'A captain',renown:x.renown||0,title:x.title,me:!!(x.me||x.you)}))}catch(e){}
  if(!L.some(x=>x.me))L.push(me);return L.sort((a,b)=>b.renown-a.renown)}

/* ---------- menu ---------- */
T.openMenu=()=>{if(!C.S)return;let msg='';
  openModal({title:'Menu',sub:'The game saves itself at every payday and when you leave a place.',
    body:m=>[h('div',{class:'bh-opts'},
      h('button',{on:{click:()=>{C.save();msg='Saved.';renderModal()}}},'Save now',h('small',{},'Writes to this browser.')),
      h('button',{on:{click:()=>{C.save();closeModal();T.showStart()}}},'Back to the title',h('small',{},'Saves first. Continue from there.'))),
      msg?h('p',{class:'bh-note'},msg):null,
      h('p',{class:'bh-note'},'Keys: R men, C chronicle, Esc close.')],
    foot:()=>[h('button',{class:'go',on:{click:closeModal}},'Back to the road')]})};

/* =====================================================================================
   PLACES
   ===================================================================================== */
function lordOf(p){const L=C.S.world.lords||[];return L.find(l=>l.id===p.lord)}
function dirWord(dx,dy){const a=(Math.atan2(dy,dx)*180/Math.PI+360)%360;return['east','south-east','south','south-west','west','north-west','north','north-east'][Math.round(a/45)%8]}
function where(p,x,y){const dx=x-p.x,dy=y-p.y,d=Math.hypot(dx,dy);return d<2?'right by':`about ${Math.round(d)} km ${dirWord(dx,dy)}`}
function strength(rolls){try{if(C.AI&&C.AI.strength){const v=C.AI.strength(rolls);if(isFinite(v))return v}}catch(e){}
  let s=0;for(const r of rolls){const x=r.roll||r;s+=[1,2.3,5][x.st||0]*(.7+(x.skill||.3))}return s}
function compare(mine,theirs){if(!theirs)return['They are gone.',0];if(!mine)return['You have no one fit to fight.',9];const q=mine/theirs;
  return q>1.8?['You have the clear edge.',0]:q>1.1?['Slightly in your favour.',0]:q>.8?['An even fight.',1]:q>.5?['They have the edge.',2]:['Bloody folly. They would crush you.',3]}

/* stock: recruits for hire, refreshed every week (the AI may thin it when bandits raid) */
function nextWeek(){return(Math.floor(C.day()/7)+1)*7*24}
function priceOf(r,lo,hi,base){const sk=(r.skill||base)-(r.gift?.04:0);return Math.round(lo+clamp((sk-base)/.2,0,1)*(hi-lo))}
function stockOf(p){const S=C.S;p.stock=p.stock||{recruits:[],until:-1};
  if(p.stock.until<0||S.t>=p.stock.until){const L=[];
    if(p.kind==='village'){const n=C.ri(2,5);for(let i=0;i<n;i++){const m=C.makeMan(0);m.price=priceOf(m.roll,10,20,.22);L.push(m)}}
    else if(p.kind==='town'){const n=C.ri(2,4);for(let i=0;i<n;i++){const m=C.makeMan(1);m.price=priceOf(m.roll,50,90,.46);L.push(m)}
      if(C.rr(0,1)<.2){const m=C.makeMan(2);m.price=priceOf(m.roll,220,380,.74);L.push(m)}}
    p.stock.recruits=L;p.stock.until=nextWeek()}
  return p.stock}
function hireButton(m,p){const cost=m.price,al=C.alive().length,cap=C.cap(),w=C.wageOf(m);
  let why='';if(al>=cap)why=`Your name only draws ${cap} men. More renown, more men.`;else if(C.S.coin<cost)why=`You are ${cost-C.S.coin} coins short.`;
  return[h('button',{class:'go',disabled:!!why,on:{click:()=>{if(C.hire(m,cost,p.name)){const L=p.stock.recruits,i=L.indexOf(m);if(i>=0)L.splice(i,1);delete m.price;renderModal();refreshTop()}}}},'Hire'),
    h('span',{class:'price'},h('span',{class:'bh-coin'}),cost),h('span',{class:'bh-note'},`then ${w} a week`),why?h('div',{class:'why'},why):null]}
function recruitCard(m,p){const r=m.roll;return h('div',{class:'bh-man'},roundel(m),h('div',{class:'bh-mb'},
  h('div',{class:'bh-mh'},h('h3',{},r.name),h('span',{class:'bh-rank r'+r.st},RANK[r.st])),lines(m),gearTags(r),
  r.scars?h('div',{class:'bh-gift off'},r.scars>1?'Carries old scars.':'Carries an old scar.'):null,h('div',{class:'bh-act'},hireButton(m,p))))}
function recruitList(p,empty){const L=stockOf(p).recruits,left=Math.max(0,Math.ceil((p.stock.until-C.S.t)/24));
  return[L.length?h('div',{class:'bh-men'},L.map(m=>recruitCard(m,p))):h('div',{class:'bh-empty'},empty),h('p',{class:'bh-note',style:'margin-top:10px'},`New faces in ${plural(left,'day')}.`)]}

/* resting. RULE (towns): rest passes time through Camp.tick, heals by the clock, costs the inn price in towns, and lifts morale a little */
T.rest=(hours,costPerNight)=>{const S=C.S;if(!S||S.over)return 0;const nights=Math.ceil(hours/24),cost=Math.round(costPerNight*C.alive().length*nights);if(S.coin<cost)return 0;
  if(cost)C.addCoin(-cost,'inn');let left=hours;T._rest=true;T._stop=false;
  try{while(left>0&&!T._stop&&!S.over){const dt=Math.min(left,6);C.tick(dt);left-=dt}}finally{T._rest=false}
  const done=hours-left;if(done>=24&&costPerNight&&!S.over)C.treat();if(!S.over){S.morale=clamp(S.morale+.012*done/24,0,1);C.note(`The company rests ${plural(Math.round(done/24*10)/10,'day')}${cost?', paying '+cost+' coins at the inn':''}.`)}
  return done};
function restPane(p,perMan,flavour){const S=C.S,al=C.alive(),hurt=al.filter(m=>m.woundUntil>S.t),hours=hurt.length?Math.max(...hurt.map(m=>m.woundUntil-S.t)):0,full=Math.ceil(hours/24);
  const opt=(days,label,sub)=>{const cost=Math.round(perMan*al.length*days);return h('button',{disabled:S.coin<cost,on:{click:()=>{T.rest(days*24,perMan);renderModal();refreshTop()}}},label,h('small',{},(cost?cost+' coins. ':'Free. ')+sub))};
  return[h('p',{class:'bh-lead'},flavour),
    hurt.length?h('div',{class:'bh-banner bad'},hurt.map(m=>`${m.roll.name}: ${plural(hurtDays(m),'day')}`).join(' · ')):h('div',{class:'bh-banner'},'Everyone is fit to fight.'),
    h('div',{class:'bh-opts'},opt(1,'One day','Hurt men mend a little.'),opt(3,'Three days','Wages still come due.'),opt(7,'A week','Payday will pass.'),
      hurt.length?opt(full,`Until all are healed`,`${plural(full,'day')}.`):null)]}

/* rumours */
function rumours(p){const S=C.S,W=S.world,wk=Math.floor(C.day()/7),r=hashRng(p.id+':'+wk+':'+S.seed),out=[];
  try{if(C.AI&&C.AI.rumours){const L=C.AI.rumours(p);if(Array.isArray(L))for(const x of L)out.push(typeof x==='string'?x:x.text)}}catch(e){}
  for(const q of[p.rumours,W.rumours])if(Array.isArray(q))for(const x of q.slice(-3))out.push(typeof x==='string'?x:x&&x.text);
  const bands=(W.parties||[]).filter(x=>x.kind==='bandits'),camps=W.places.filter(x=>x.kind==='camp');
  if(bands.length){const b=pickFrom(bands,r);out.push(`A farmer swears a band of ${(b.men||[]).length||'a dozen'} was seen ${where(p,b.x,b.y)} from here. They go by "${b.name||'the road wolves'}".`)}
  if(camps.length){const c=pickFrom(camps,r);out.push(`Smoke over the trees ${where(p,c.x,c.y)}. Folk say that is where the bandits sleep.`)}
  const lords=(W.lords||[]);if(lords.length){const l=pickFrom(lords,r);out.push(`${l.name}, ${l.title}, pays well for hard men. He does not pay a nobody.`)}
  try{const L=ladder().filter(x=>!x.me);if(L.length){const x=pickFrom(L,r);out.push(`They talk of a captain called ${x.name}. ${x.renown>S.renown?'Better known than you.':'Not yet as known as you.'}`)}}catch(e){}
  const flav=['The harvest is thin, and a thin harvest means more men on the road.','A wheelwright says the river ford is shallow this month.','A boy says the hill road is fastest, if you do not mind the climb.','An old soldier says wages first, then victories. Men leave when the purse is empty.','A woman warns you against hiring a man who sings before a fight.','The miller says some lads are born with something in them. You only find it when the blade comes down.','Somebody says the best captains keep a name ready in case they fall.'];
  while(out.length<4)out.push(pickFrom(flav,r));
  const seen=new Set();return out.filter(x=>x&&!seen.has(x)&&seen.add(x)).slice(0,5)}
function rumourPane(p){return[h('p',{class:'bh-lead'},'You buy a round and listen.'),h('ul',{style:'margin:0;padding-left:22px;font-size:18px'},rumours(p).map(x=>h('li',{style:'margin:6px 0'},x)))]}

/* contracts: Camp.AI fills Camp.S.contracts; with no AI, a plain fallback board keeps the screen testable */
function conTitle(c){const tp=partyOf(c.target);return`Bounty: ${tp?tp.name||'bandits':c.target&&placeName(c.target)||'bandits'}`}
function partyOf(id){const W=C.S.world;return(W.parties||[]).find(x=>x.id===id)||W.places.find(x=>x.id===id)}
function conInfo(c){const tp=partyOf(c.target),from=C.S.world.places.find(x=>x.id===c.from),lord=(C.S.world.lords||[]).find(l=>l.id===c.lord);
  return`Posted at ${from?from.name:'a town'}${lord?' for '+lord.name:''}.${tp&&from?' Last seen '+where(from,tp.x,tp.y)+' from there.':''}`}
function ensureBoard(p){const S=C.S;S.contracts=S.contracts||[];
  try{if(C.AI&&C.AI.board)C.AI.board(p)}catch(e){}
  if(C.AI)return;const wk=Math.floor(C.day()/7);if(p.boardWeek===wk)return;p.boardWeek=wk;
  const camps=S.world.places.filter(x=>x.kind==='camp');if(!camps.length)return;
  const c=camps.sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0];
  S.contracts.push({id:'ct'+p.id+wk,from:p.id,lord:p.lord,kind:'bounty',target:c.id,reward:C.ri(40,90),renown:3,due:S.t+24*12,status:'open',fallback:1})}
function boardPane(p,m){const S=C.S;ensureBoard(p);m.passed=m.passed||new Set();
  const open=contractsList(['open']).filter(c=>c.from===p.id&&c.due>S.t&&!m.passed.has(c.id)),taken=contractsList(['taken']),mine=C.alive().filter(x=>x.woundUntil<=S.t).map(x=>x.roll);
  return[h('p',{class:'bh-lead'},open.length?'Notices are nailed to the board outside the hall.':'The board is bare this week.'),
    open.length?open.map(c=>{const tp=partyOf(c.target),them=tp&&tp.men?strength(tp.men.map(x=>x.roll||x)):0,cmp=them?compare(strength(mine),them):null,lim=taken.length>=3;
      return h('div',{class:'bh-con'},h('h3',{},conTitle(c)),h('p',{class:'bh-note'},conInfo(c)),
        h('div',{class:'bh-kv'},h('span',{},h('em',{},'Reward'),h('b',{},c.reward+' coins')),h('span',{},h('em',{},'Renown'),h('b',{},'+'+(c.renown||0))),h('span',{},h('em',{},'Time'),h('b',{},plural(Math.max(1,Math.ceil((c.due-S.t)/24)),'day')))),
        cmp?h('p',{class:'bh-note'},'Rough odds: '+cmp[0]):null,
        h('div',{class:'bh-act'},h('button',{class:'go',disabled:lim,on:{click:()=>{c.status='taken';c.takenAt=S.t;try{C.AI&&C.AI.accept&&C.AI.accept(c)}catch(e){}C.note(`You take the ${conTitle(c).toLowerCase()} for ${c.reward} coins.`);C.emit('contract',{contract:c});renderModal()}}},'Accept'),
          h('button',{on:{click:()=>{m.passed.add(c.id);renderModal()}}},'Decline'),lim?h('span',{class:'bh-red'},'You carry three already.'):null))}):null,
    taken.length?[h('h3',{},'Your contracts'),taken.map(c=>h('div',{class:'bh-con'},h('b',{},conTitle(c)),h('span',{class:'bh-note'},` · ${c.reward} coins · ${plural(Math.max(0,Math.ceil((c.due-S.t)/24)),'day')} left`)))]:null]}

/* market */
const lootVal=x=>typeof x==='number'?x:Math.round((x.value??x.v??0)*(x.n||1));
const lootName=x=>typeof x==='number'?'Salvage':(x.name||x.nm||'Salvage')+(x.n>1?` x${x.n}`:'');
function marketPane(p){const S=C.S;S.loot=S.loot||[];const rate=S.role==='paymaster'?1:.85,L=S.loot,sum=Math.round(L.reduce((s,x)=>s+lootVal(x),0)*rate);
  const sell=(idx)=>{const items=idx==null?L.splice(0,L.length):L.splice(idx,1);const g=Math.round(items.reduce((s,x)=>s+lootVal(x),0)*rate);if(g>0){C.addCoin(g,'sold loot');C.note(`You sell ${plural(items.length,'lot')} at ${p.name} for ${g} coins.`)}renderModal();refreshTop()};
  return[h('p',{class:'bh-lead'},'A dealer in the market square buys anything taken from the dead, if it is clean.'),
    L.length?[L.map((x,i)=>h('div',{class:'bh-sell'},h('span',{},lootName(x)),h('b',{},Math.round(lootVal(x)*rate)+' coins'),h('button',{on:{click:()=>sell(i)}},'Sell'))),
      h('div',{class:'bh-act',style:'margin-top:12px'},h('button',{class:'go',on:{click:()=>sell(null)}},`Sell everything for ${sum}`),S.role==='paymaster'?h('span',{class:'bh-note'},'A merchant\u2019s heir gets full price.'):h('span',{class:'bh-note'},'The dealer keeps his cut.'))]
    :h('div',{class:'bh-empty'},'You have nothing to sell. Strip the dead after a fight and bring it here.')]}

/* castle: the lord will not see a nobody; from Sellsword up he offers paid service (placeholder for this slice) */
const RETAINER=[0,20,40,80,150,300];
function castlePane(p){const S=C.S,l=lordOf(p),ti=C.TITLES.findIndex(([n])=>n===C.title()),svc=S.flags.service;
  if(ti<1){const need=C.TITLES[1][1];return[h('p',{class:'bh-lead'},'The gate is shut. A steward looks you over from the wall.'),
    h('div',{class:'bh-banner bad'},`\u201CMy lord does not see nobodies. Come back when men call you something.\u201D`),
    h('p',{class:'bh-note'},`You are a ${C.title().toLowerCase()} with ${Math.floor(S.renown)} renown. At ${need} you would be a sellsword, and the gate opens.`)]}
  const pay=RETAINER[ti],mine=svc&&svc.lord===p.lord;
  return[h('p',{class:'bh-lead'},`${l?l.name:'The lord'} receives you in the hall. He knows your name.`),
    h('p',{},`\u201CA ${C.title().toLowerCase()}. I can use a man like that.\u201D`),
    mine?h('div',{class:'bh-con'},h('h3',{},'You serve this house'),h('p',{},`His steward pays ${svc.pay} coins every payday. He has no task for you yet.`),
      h('div',{class:'bh-act'},h('button',{on:{click:()=>{S.flags.service=null;C.addTrust(p.lord,-5,`You leave ${l?l.name:'the lord'}\u2019s service.`);renderModal()}}},'Leave his service')))
    :h('div',{class:'bh-con'},h('h3',{},'Paid service'),h('p',{},`${pay} coins every payday for the right to call on your sword. ${svc?'You would break your oath to another lord.':''}`),
      h('div',{class:'bh-act'},h('button',{class:'go',on:{click:()=>{if(svc&&svc.lord)C.addTrust(svc.lord,-10);S.flags.service={lord:p.lord,pay,since:C.day()};C.addTrust(p.lord,3);C.note(`You take ${l?l.name:'the lord'}\u2019s coin: ${pay} a week.`,1);renderModal();refreshTop()}}},'Take service'))),
    h('p',{class:'bh-note'},`Trust with him: ${(S.trust[p.lord]||0)}.`)]}
if(!T._svc){T._svc=1;C.on('week',()=>{const S=C.S,v=S&&S.flags&&S.flags.service;if(!v||S.over)return;C.addCoin(v.pay,'retainer');C.addTrust(v.lord,1);C.note(`The steward pays your retainer: ${v.pay} coins.`)})}

/* bandit camp */
function garrisonOf(p){const S=C.S;if(p.garrison&&p.garrison.length)return p.garrison;if(p.men&&p.men.length)return p.men;
  if(p.clearedDay!=null&&C.day()-p.clearedDay<14)return[];
  const n=C.ri(6,10),L=[];for(let i=0;i<n;i++)L.push(C.roll(i<2?1:(C.rr(0,1)<.2?1:0)));p.garrison=L;p.clearedDay=null;return L}
function campPane(p){const S=C.S,gar=garrisonOf(p),mine=strength(C.ready().map(m=>m.roll)),them=gar.length?strength(gar.map(x=>x.roll||x)):0,cmp=compare(mine,them);
  if(!gar.length)return[h('p',{class:'bh-lead'},'The huts are cold and the fire pit is wet. The bandits are gone or dead.'),h('p',{class:'bh-note'},'Others will come in a while.')];
  const n=gar.length,guess=n<5?'a handful':n<9?'around eight':n<13?'a dozen or so':'a score';
  return[h('p',{class:'bh-lead'},`A palisade of sharpened stakes, smoke, and ${guess} men watching the road. Dogs bark.`),
    h('div',{class:'bh-kv'},h('span',{},h('em',{},'Their strength'),h('b',{},'about '+guess)),h('span',{},h('em',{},'Your fit men'),h('b',{},C.ready().length)),h('span',{},h('em',{},'Rough odds'),h('b',{},cmp[0]))),
    cmp[1]>=3?h('div',{class:'bh-banner bad'},'Your men look at the stakes and then at you.'):null,
    h('div',{class:'bh-act'},h('button',{class:'go',disabled:!C.ready().length,on:{click:()=>attackCamp(p)}},'Attack the camp'),h('button',{on:{click:closeModal}},'Ride away'))]}
function attackCamp(p){const gar=garrisonOf(p);if(!gar.length)return;
  const party={id:'camp_'+p.id,kind:'bandits',name:p.name||'Bandit camp',x:p.x,y:p.y,men:gar,speed:0,goal:null,loot:C.ri(40,110),camp:p.id,attack:true,standing:1.3};
  closeModal();if(C.Battle&&C.Battle.attack)C.Battle.attack(p,party);else C.emit('encounter',{party})}
if(!T._be){T._be=1;C.on('battleEnd',e=>{const p=e&&e.party;if(p&&p.camp&&e.result&&e.result.won){const pl=C.place(p.camp);if(pl){pl.garrison=[];pl.men=pl.men?[]:pl.men;pl.clearedDay=C.day();C.note(`${pl.name} is burned out.`,1)}}later()})}

/* place frames */
const FLAVOUR={village:['Thatched roofs, a well, a church too small for the village.','Dogs, geese, and a lot of people pretending not to look at your sword.','Smoke from every chimney. Someone is baking.'],
  town:['Stone walls, a market square, and a tavern that never seems to close.','Cobbles, carts, and a hundred voices. Most of them selling.'],
  castle:['A grey keep on a hill. Banners hang still in the heat.'],camp:['Stakes, smoke, and a stink of unwashed men.']};
const KINDS={village:'Village',town:'Town',castle:'Castle',camp:'Bandit camp'};
T.openPlace=p=>{if(!C.S||!p||C.S.over)return;const k=p.kind,fl=pickFrom(FLAVOUR[k]||[''],hashRng(p.id));let tabs,first;
  if(k==='village'){tabs=[{id:'rec',label:'Recruits'},{id:'rest',label:'Rest'},{id:'rum',label:'Rumours'}];first='rec'}
  else if(k==='town'){tabs=[{id:'tav',label:'Tavern'},{id:'mkt',label:'Market'},{id:'brd',label:'Contract board'},{id:'rest',label:'Rest'}];first='tav'}
  else first=null;
  openModal({isPlace:true,title:p.name,sub:`${KINDS[k]||'Place'}. ${fl}`,tab:first,tabs:tabs?()=>tabs.map(t=>t.id==='brd'?{...t,n:(ensureBoard(p),contractsList(['open']).filter(c=>c.from===p.id&&c.due>C.S.t).length||null)}:t):null,
    body(m){
      if(k==='village'){if(m.tab==='rest')return restPane(p,0,'You sleep in a barn the headman lends you. Hay, a roof, and nobody asks for coin.');if(m.tab==='rum')return rumourPane(p);
        return[h('p',{class:'bh-lead'},'Farm lads and a few drifters stand in the square. They have heard you pay.'),recruitList(p,'Nobody here is willing to go. Try again next week.')]}
      if(k==='town'){if(m.tab==='mkt')return marketPane(p);if(m.tab==='brd')return boardPane(p,m);if(m.tab==='rest')return restPane(p,1,'One night includes treatment for lingering injuries and repairs to armor and shields. The inn has beds and a barn for the men. One coin a man, a night.');
        return[h('p',{class:'bh-lead'},'Hard men with good boots sit along the back wall. Sellswords cost more, and they know what they are worth.'),recruitList(p,'The tavern is quiet. Come back next week.')]}
      if(k==='castle')return castlePane(p);if(k==='camp')return campPane(p);return h('p',{},'Nothing to do here.')},
    foot:m=>[h('span',{class:'sp'},`${C.S.coin} coins · ${C.alive().length}/${C.cap()} men`),h('button',{class:'go',on:{click:closeModal}},'Ride on')]})};

/* =====================================================================================
   START, NEW GAME, GAME OVER
   ===================================================================================== */
const ICONS={
  knight:'<svg viewBox="0 0 48 48"><path d="M24 4v30M17 14h14M21 34h6v6h-6z"/><path d="M24 4l3 4-3 4-3-4z"/></svg>',
  sergeant:'<svg viewBox="0 0 48 48"><path d="M8 14l16 10 16-10M8 25l16 10 16-10M8 36l16 10 16-10" transform="translate(0,-8)"/></svg>',
  survivor:'<svg viewBox="0 0 48 48"><path d="M24 5c2 9 11 12 11 24a11 11 0 0 1-22 0c0-6 3-8 5-12 1 3 3 4 4 4-1-7 0-11 2-16z"/></svg>',
  merchant:'<svg viewBox="0 0 48 48"><circle cx="17" cy="30" r="9"/><circle cx="31" cy="22" r="9"/><path d="M27 22h8M31 18v8"/></svg>'};
function randomName(){const f=F().nameOf;try{if(f)return f()}catch(e){}return'Edric Vane'}
T.showStart=()=>{if(overEl){overEl.remove();overEl=null}if(modal)closeModal();if(startEl)startEl.remove();let pick=null,name=randomName();
  const save=C.hasSave&&C.hasSave();let info='';
  if(save){try{const s=JSON.parse(localStorage.getItem('battlehold.save.v1'));if(s&&!s.over){const t=[...C.TITLES].reverse().find(([n,a])=>s.renown>=a)[0];info=`${t}, day ${Math.floor(s.t/24)+1}, ${s.men.filter(m=>!m.dead).length} men, ${s.coin} coins`}}catch(e){}}
  const nameIn=h('input',{type:'text',maxLength:24,value:name,'aria-label':'Your name',on:{input:()=>{name=nameIn.value}}});
  const go=h('button',{class:'go',disabled:true,on:{click:()=>begin()}},'Ride out');const hint=h('p',{},'Choose who you were.');
  const cards=Object.entries(C.BG).map(([k,b])=>{const men=b.men.length;
    const el=h('button',{class:'bh-bg','aria-pressed':'false',on:{click:()=>{pick=k;for(const c of cards)c.el.setAttribute('aria-pressed',String(c.k===k));go.disabled=false;hint.textContent=C.BG[k].name+'. '+C.ROLE[C.BG[k].role]+'.'}}},
      h('div',{html:ICONS[k]||''}),h('h3',{},b.name),h('p',{},b.blurb),h('p',{class:'role'},C.ROLE[b.role]),
      h('div',{class:'st'},h('span',{},h('b',{},men),' '+(men===1?'man':'men')),h('span',{},h('b',{},b.coin),' coins'),b.renown?h('span',{},h('b',{},b.renown),' renown'):null));
    return{k,el}});
  for(const c of cards)c.el.firstChild.innerHTML=ICONS[c.k]||'';
  function begin(){if(!pick)return;const nm=(nameIn.value||'').trim()||randomName();startEl.remove();startEl=null;C.newGame(pick,nm);afterStart(true)}
  startEl=h('div',{class:'bh-start'},
    h('div',{class:'bh-ttl'},h('h1',{},'Battlehold'),h('p',{},'A company of your own, and a name to make.'),h('hr')),
    save&&info?h('div',{class:'bh-cont'},h('button',{class:'go',on:{click:()=>{if(C.load()){startEl.remove();startEl=null;afterStart(false)}}}},'Continue: '+info)):null,
    h('h2',{class:'bh-st-h'},save&&info?'Or begin a new tale':'Begin a new tale'),
    h('div',{class:'bh-bgs',role:'group','aria-label':'Who were you'},cards.map(c=>c.el)),
    h('div',{class:'bh-foot'},h('div',{class:'bh-name'},h('label',{for:'bh-nm'},'Your name'),nameIn,h('button',{title:'Another name',on:{click:()=>{name=randomName();nameIn.value=name}}},'Another')),
    h('div',{class:'bh-go'},go,hint,save&&info?h('p',{},'A new game replaces your saved one.'):null)));
  nameIn.id='bh-nm';root.append(startEl);setPaused();later()};
function afterStart(fresh){setPaused();hideHint();later();refreshTop();
  if(C.World&&C.World.show)try{C.World.show()}catch(e){}
  if(fresh)showHint()}
function showHint(){hideHint();hintEl=h('div',{class:'bh-hint',on:{click:hideHint}},h('b',{},'Ride out'),
  h('p',{},'Click the map to ride, or click a village to go there. Hire men, take a bounty, and keep coin in the purse: wages fall due every seventh day.'),h('u',{},'×'));root.append(hintEl);setTimeout(hideHint,30000)}
function hideHint(){if(hintEl){hintEl.remove();hintEl=null}}

function gameOver(o){if(overEl)return;if(modal)closeModal();hideHint();const S=C.S,why=(o&&o.why)||(S.over&&S.over.why)||'The company is finished.';
  const fallen=S.men.filter(m=>m.dead&&!m.gone),big=S.log.filter(e=>e.big).slice(-10).reverse();
  const first=S.log[0];try{C.wipe()}catch(e){}
  overEl=h('div',{class:'bh-over'},h('div',{},h('h1',{},'The company ends'),h('p',{class:'why'},why),
    h('div',{class:'tot'},h('span',{},h('b',{},C.day()+1),h('em',{},'days')),h('span',{},h('b',{},Math.floor(S.renown)),h('em',{},'renown')),h('span',{},h('b',{},C.title()),h('em',{},'title')),h('span',{},h('b',{},fallen.length),h('em',{},'men fallen')),h('span',{},h('b',{},S.men.reduce((s,m)=>s+(m.kills||0),0)),h('em',{},'kills'))),
    h('div',{class:'card'},h('h3',{},'What was written'),big.length?h('ul',{},big.map(e=>h('li',{},h('b',{},'Day '+(e.day+1)+': '),e.text))):h('p',{},first?first.text:'Very little.')),
    fallen.length?h('div',{class:'card'},h('h3',{},'The fallen'),h('ul',{},fallen.slice(-12).reverse().map(m=>h('li',{},h('b',{},m.roll.name),` (${RANK[m.roll.st].toLowerCase()}): ${plural(m.fights,'fight')}, ${m.kills} killed, ${plural(Math.max(0,(m.died??C.day())-m.joined),'day')} with you.${m.cause?' '+m.cause[0].toUpperCase()+m.cause.slice(1)+'.':''}`)))):null,
    h('div',{class:'go-row'},h('button',{class:'go',on:{click:()=>{overEl.remove();overEl=null;T.showStart()}}},'Begin again'))));
  root.append(overEl);setPaused();later()}

/* a death that is not the end: the successor takes over */
function onDeath(e){const m=e&&e.man;if(!m||!m.me)return;setTimeout(()=>{const S=C.S;if(!S||S.over)return;const n=C.me();if(!n||n===m)return;
  if(startEl)return;openModal({title:`${m.roll.name} has fallen`,sub:`${n.roll.name} takes the company.`,noClose:false,body:()=>[h('p',{class:'bh-lead'},`${m.roll.name} is dead. ${n.roll.name} lifts the banner. The men stay, and some of the name is gone: renown is down to ${Math.floor(S.renown)}.`),h('p',{class:'bh-note'},'Name a new successor soon. Open the Men screen.')],foot:()=>[h('button',{on:{click:T.openRoster}},'Open the Men screen'),h('button',{class:'go',on:{click:closeModal}},'Ride on')]})},0)}

/* =====================================================================================
   BOOT
   ===================================================================================== */
T.start=()=>{if(root)return;const ui=doc.getElementById('ui');if(!ui)return;
  const st=h('style',{},CSS);doc.head.append(st);root=h('div',{id:'bh-towns'});ui.append(root);
  buildTop();toastEl=h('div',{class:'bh-toasts','aria-live':'polite'});root.append(topEl,toastEl);topEl.hidden=true;
  C.on('log',e=>{if(e.entry)toast(e.entry);later()});for(const ev of['coin','renown','roster','day','hour','load','new','week','rank','contract'])C.on(ev,later);
  C.on('place',e=>{if(e&&e.place&&inGame()){T._stop=true;T.openPlace(e.place)}});
  C.on('leave',()=>{if(modal&&modal.isPlace)closeModal()});
  C.on('encounter',()=>{T._stop=true;if(modal)closeModal();later()});C.on('battleEnd',later);
  C.on('death',onDeath);C.on('gameover',gameOver);
  doc.addEventListener('keydown',e=>{if(e.target&&/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||C.Battle&&C.Battle.active)return;/* in a fight R and C must not open the roster unseen behind it */
    if(e.key==='Escape'){if(modal)closeModal()}
    else if(!startEl&&!overEl&&C.S&&!e.ctrlKey&&!e.metaKey&&!e.altKey){if(e.key==='r'||e.key==='R'){modal&&modal.title==='Your company'?closeModal():T.openRoster()}else if(e.key==='c'||e.key==='C'){modal&&modal.title==='The chronicle'?closeModal():T.openChronicle()}}});
  setInterval(()=>{if(C.S)chromeVisibility()},600);
  if(C.S&&C.S.over){gameOver(C.S.over)}else T.showStart()};
})();
