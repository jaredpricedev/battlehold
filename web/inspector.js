// Reads only snapshots from attack and the AI. Never sample a second roll for the HUD.
(()=>{
 if(typeof document==='undefined')return;
 const F=Fight,percent=x=>Math.round(100*F.clamp(x,0,1))+'%';
 const reads={read:'Read the tell',mis:'Misread',bite:'Bit on feint',recover:'Recovered from feint',
   guessok:'Guessed habit',guessbad:'Wrong habit',late:'Too late',void:'Stepped out'};
 let button,panel,pick,subject,stats,caption,detail,timer,roster=[];
 function toggle(){
   if(!button?.offsetWidth)return;
   F.inspecting=!F.inspecting;panel.hidden=!F.inspecting;
   button.setAttribute('aria-pressed',String(F.inspecting));clearInterval(timer);
   if(F.inspecting){update();timer=setInterval(update,120)}
 }
 function update(){
   if(!button.offsetWidth){F.inspecting=false;panel.hidden=true;button.setAttribute('aria-pressed','false');clearInterval(timer);return}
   const list=F.men.filter(m=>!m.see&&!m.dead);
   if(list.length!==roster.length||list.some((m,i)=>roster[i]!==m)){
     roster=list;
     pick.replaceChildren(...list.map((m,i)=>new Option((m.t?'Red · ':'Blue · ')+m.name,i)));
   }
   const selected=self.__t?.S?.sel;
   if(selected&&selected!==pick.last){subject=selected}
   pick.last=selected;
   if(!list.includes(subject))subject=list.find(m=>m.mine)||list.find(m=>m.duel)||list[0];
   pick.selectedIndex=list.indexOf(subject);
   const m=subject;
   if(!m){caption.textContent='No active fighters';stats.hidden=true;detail.textContent='';return}
   stats.hidden=false;
   const values=[m.hp/m.max,m.stam,Poise.of(m),m.morale,F.shieldy(m)?m.shieldHP:0];
   values.forEach((v,i)=>{
     const row=stats.children[i];
     row.children[1].value=v;
     row.lastChild.textContent=i===4&&!F.shieldy(m)?'—':percent(v);
   });
   const d=m.decision,r=m.reading;
   caption.textContent=m.routed?'Routing':m.lk?'Binding':m.morale<.28?'Wavering':m.clip?.name||'Ready';
   if(!d){detail.textContent='Waiting for an incoming attack';return}
   const read=r?.at===d.at?r:null;
   const lines=[d.n+' → '+d.how+' · '+(F.T-d.at).toFixed(1)+'s ago'];
   if(read)lines.push((reads[read.k]||read.k)+(read.chance==null?'':' · '+percent(read.chance)+' defense'));
   else if(d.forced)lines.push('Scripted response');
   lines.push((d.forced?'Overridden roll ':'Defense ')+percent(d.chance));
   lines.push(Object.entries(d.parts).filter(([,v])=>Math.abs(v)>.0005)
     .map(([k,v])=>k+' '+(v>0?'+':'')+(100*v).toFixed(1)).join('  '));
   detail.textContent=lines.join('\n');
 }
 F.mountInspector=parent=>{
   const make=(tag,host,text='')=>{const el=document.createElement(tag);el.textContent=text;host.append(el);return el};
   button=make('button',parent,'Inspect (I)');button.onclick=toggle;button.setAttribute('aria-pressed','false');
   panel=make('aside',parent.parentNode);panel.hidden=true;panel.id='inspector';
   panel.style.cssText='position:absolute;z-index:9;left:10px;top:12px;width:min(288px,87%);max-height:60%;overflow:auto;background:#102e35f5;color:#fff6de;border:1px solid #c69546;border-radius:7px;padding:10px;font:14px/1.45 system-ui;pointer-events:auto';
   pick=make('select',panel);pick.style.cssText='width:100%;min-height:34px';pick.setAttribute('aria-label','Inspected fighter');
   pick.onchange=()=>{subject=roster[pick.selectedIndex];update()};
   caption=make('strong',panel);caption.style.color='#ffca71';stats=make('div',panel);
   for(const name of ['Health','Stamina','Poise','Morale','Shield']){
     const row=make('label',stats);row.style.cssText='display:grid;grid-template-columns:60px 1fr 42px;gap:6px;align-items:center';
     make('span',row,name);const meter=make('progress',row);meter.style.cssText='accent-color:#e9ab4a;width:100%;height:10px';
     make('span',row);
   }
   detail=make('div',panel);detail.style.cssText='white-space:pre-line;margin-top:6px;border-top:1px solid #ffffff40;padding-top:6px;font:13px/1.5 monospace';
 };
 const bar=document.querySelector('#bar');if(bar)F.mountInspector(bar);
 window.addEventListener('keydown',e=>{
   if(!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&e.key.toLowerCase()==='i'&&!e.target.closest('input,textarea,[contenteditable]'))toggle();
 });
})();
