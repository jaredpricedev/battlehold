/* hud.js: the controls at the foot of the fight, shared by the fight page and the campaign battle.
   One row: company orders, the scene's own buttons, and More (look, gore, sound, inspector). The camera sits in a rail at the right edge.
   Where the row cannot hold the orders (phones, narrow windows) they fold into an Orders button that opens a panel above it.
   Possessing the captain on a touch screen brings up a pad, which sends the same keys a keyboard would. */
(()=>{
if(typeof document==='undefined'||!document.head)return;
const F=Fight,WIDE=1140;/* px the whole row needs */
const make=(tag,cls,text,at)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;for(const k in at)e.setAttribute(k,at[k]);return e};
const CSS=`
.hudbar{z-index:2;flex-wrap:nowrap!important;gap:6px!important;justify-content:center;align-items:flex-end}.hudbar>button,.hudbar>details{flex:none}
.hudbar button,.hudbar select,.hudbar summary,.hudrail button{min-height:44px;font-size:15px;padding:0 11px;white-space:nowrap}
.hudbar .orders{margin-right:10px;flex:0 1 auto!important;order:0!important;gap:3px!important;padding:0!important;background:none!important;overflow:visible!important}
.hudbar .orders button{min-height:44px!important;font-size:15px!important;padding:0 9px!important}
.hudbar .orders[style*="display: none"]{display:none!important}
.hudbar .orders button:disabled{opacity:.5}
.hudbar .ordT{display:none}
.hudbar small{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(100% + 6px);width:max-content;max-width:100%;font-size:15px;line-height:1.3;border-radius:4px;padding:6px 11px!important;background:color-mix(in srgb,var(--deep) 90%,transparent)!important}
.hudmore{position:relative}.hudmore summary{list-style:none;display:flex;align-items:center;background:var(--deep);border-radius:4px;color:var(--stone);font-weight:700;cursor:pointer}.hudmore summary::-webkit-details-marker{display:none}
.hudmore[open] summary{background:var(--saf);color:var(--ink)}
.hudpop{position:absolute;right:0;bottom:calc(100% + 6px);display:grid;gap:4px;width:176px;padding:6px;border-radius:6px;background:var(--teal);box-shadow:0 3px 14px #0006}.hudpop>*{width:100%;text-align:left}
.hudrail{position:absolute;right:12px;bottom:calc(var(--bar,60px) + 22px);display:grid!important;gap:3px}.hudrail button{width:44px;padding:0;font-size:20px;opacity:.92}
.hudtight .ordT{display:block}.hudtight .ordT:after{content:" \\25B4"}.hudopen .ordT:after{content:" \\25BE"}.hudbar:has(.orders[style*="display: none"]) .ordT{display:none}
.hudtight .orders{position:absolute;left:0;right:0;bottom:calc(100% + 6px);display:grid!important;grid-template-columns:repeat(4,1fr);padding:4px!important;border-radius:6px!important;background:var(--teal)!important;box-shadow:0 3px 14px #0006;max-width:640px!important;margin:0 auto}
.hudtight .orders button{white-space:normal;line-height:1.05!important;padding:0 4px!important}
.hudtight:not(.hudopen) .orders{visibility:hidden}/* not display:none: orders.js reads its size to know the page is up */
.hudtight.hudopen small{bottom:calc(100% + 108px)}
.hudpad{position:absolute;left:0;right:0;bottom:calc(var(--bar,60px) + 20px);display:flex;justify-content:space-between;align-items:flex-end;padding:0 8px;pointer-events:none;touch-action:none;user-select:none;-webkit-user-select:none}
.hudpad>div{display:grid;grid-template-columns:repeat(3,50px);grid-auto-rows:50px;gap:4px;pointer-events:none}.hudpad button{pointer-events:auto;padding:0;min-height:0;font-size:14px;opacity:.9;touch-action:none}
.hudpadon .hudrail{display:none!important}.hudpadon #say,.hudpadon #bsay{bottom:calc(var(--bar,60px) + 186px)}
#inspector{position:absolute;z-index:3;left:12px;top:66px;width:min(280px,calc(100% - 84px));max-height:min(62%,400px);overflow:auto;background:color-mix(in srgb,var(--deep) 95%,transparent);color:var(--stone);border-radius:4px;padding:10px 12px;font-size:15px;line-height:1.4}
#battle #inspector{top:122px}#inspector strong{color:var(--saf);display:block;margin:6px 0 2px}#inspector label{display:grid;grid-template-columns:62px 1fr 42px;gap:6px;align-items:center}
#inspector progress{width:100%;height:8px;accent-color:var(--saf)}#inspector .why{white-space:pre-line;margin-top:6px;border-top:1px solid #ffffff40;padding-top:6px;font-size:14px}#inspector select{width:100%;min-height:40px;background:var(--teal)}
@media(max-width:760px){.hudbar{gap:4px!important}.hudbar button,.hudbar select,.hudbar summary{font-size:14px;padding:0 9px}.hudbar .w{display:none}.hudrail{right:8px}
#inspector{left:8px;top:58px;max-height:44%;font-size:14px;padding:8px 10px}#battle #inspector{top:112px}#inspector .why{font-size:13px}}`;
document.head.append(make('style','',CSS));

/* root: the field. bar: the row. rail: the camera buttons. extra: what the page itself wants inside More. */
F.hud=(root,bar,rail,extra=[])=>{
  bar.classList.add('hudbar');rail.classList.add('hudrail');
  const toggle=make('button','ordT','Orders',{'aria-expanded':'false'});
  const open=v=>{bar.classList.toggle('hudopen',v);toggle.setAttribute('aria-expanded',String(v))};
  toggle.onclick=()=>{open(!bar.classList.contains('hudopen'));more.open=false};
  if(!bar.querySelector('.orders'))F.orders.mount(bar);
  const orders=bar.querySelector('.orders'),help=bar.querySelector('small');
  const more=make('details','hudmore'),pop=make('div','hudpop');
  more.append(make('summary','','More'),pop);pop.append(...extra);
  more.addEventListener('toggle',()=>{if(more.open)open(false)});
  document.addEventListener('pointerdown',e=>{if(more.open&&!more.contains(e.target))more.open=false});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')more.open=false});
  bar.prepend(toggle,orders);bar.append(more);
  F.soundButton?.(pop);F.mountInspector?.(pop,root);
  /* the lists of what just happened stand above the row, whatever its height */
  const fit=()=>{if(!root.offsetWidth)return;bar.classList.toggle('hudtight',root.offsetWidth<WIDE);root.style.setProperty('--bar',bar.offsetHeight+'px')};
  new ResizeObserver(fit).observe(root);fit();
  let pad=null;
  new MutationObserver(()=>{const on=!help.hidden&&matchMedia('(pointer:coarse)').matches;
    if(on&&!pad){pad=touchPad();root.append(pad);open(false)}else if(!on&&pad){pad.remove();pad=null}
    root.classList.toggle('hudpadon',!!pad);if(pad)help.style.display='none';else help.style.display=''}).observe(help,{attributes:true,attributeFilter:['hidden']});
};
const send=(type,key,shiftKey=false)=>document.body.dispatchEvent(new KeyboardEvent(type,{key,shiftKey,bubbles:true,cancelable:true}));
function touchPad(){
  let guard=false,feint=false;const pad=make('div','hudpad'),left=make('div'),right=make('div');pad.append(left,right);
  const at=(b,c,r)=>{b.style.gridArea=`${r}/${c}`;return b};
  for(const [t,k,c,r,name] of [['▲','w',2,1,'Up'],['◀','a',1,2,'Left'],['▶','d',3,2,'Right'],['▼','s',2,3,'Down']]){
    const b=at(make('button','',t,{'aria-label':'Move '+name}),c,r);
    b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);send('keydown',k)};b.onpointerup=b.onpointercancel=()=>send('keyup',k);left.append(b);
  }
  const g=at(make('button','','Guard',{'aria-pressed':'false'}),1,3),f=at(make('button','','Feint',{'aria-pressed':'false'}),3,3);
  g.onclick=()=>{guard=!guard;g.setAttribute('aria-pressed',String(guard));if(!guard)send('keyup','Shift')};
  f.onclick=()=>{feint=!feint;f.setAttribute('aria-pressed',String(feint))};
  for(const [t,k,c,r] of [['High','ArrowUp',2,1],['Left','ArrowLeft',1,2],['Kick','k',2,2],['Right','ArrowRight',3,2],['Low','ArrowDown',2,3]]){
    const b=at(make('button','',t),c,r);
    b.onpointerdown=()=>{const kick=k==='k';if(feint&&!guard&&!kick)send('keydown','f');send('keydown',k,guard&&!kick);
      if(!guard||kick)send('keyup',k);send('keyup','f')};
    right.append(b);
  }
  right.append(g,f);return pad;
}
/* the first frame's timestamp can be older than the page's own clock (main.js), and one step backwards in time throws every man hundreds of metres */
const step=F.step;F.step=dt=>{if(dt>=0)step(dt)};
const bar=document.querySelector('#bar');
if(bar)F.hud(document.querySelector('#st'),bar,document.querySelector('#rail'),[...document.querySelectorAll('#look,#gore')]);
})();
