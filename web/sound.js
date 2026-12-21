// One shared noise buffer, a bounded voice budget and a quiet master bus.
(()=>{
 if(typeof window==='undefined')return;
 const F=Fight, AC=window.AudioContext||window.webkitAudioContext;
 let ctx,bus,noise,on=true,next=0,air=0,breath=0;
 function unlock(){
   if(!AC||!on)return;
   if(!ctx){
     ctx=new AC();
     bus=ctx.createGain();bus.gain.value=.13;bus.connect(ctx.destination);
     noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
     const data=noise.getChannelData(0);
     for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
   }
   if(ctx.state==='suspended')ctx.resume().catch(()=>{});
 }
 for(const ev of ['pointerdown','keydown'])window.addEventListener(ev,unlock,{passive:true});
 F.soundButton=parent=>{
   const b=document.createElement('button');
   const label=()=>{b.textContent=AC?'Sound '+(on?'On':'Off'):'No audio';b.setAttribute('aria-pressed',String(on&&!!AC))};
   b.disabled=!AC;b.onclick=()=>{on=!on;unlock();if(bus)bus.gain.setTargetAtTime(on?.13:0,ctx.currentTime,.01);label()};
   label();parent.append(b);
 };
 const bar=document.querySelector('#bar');if(bar)F.soundButton(bar);
 function voice(hz,vol,dur,hiss=false,delay=0,end=hz){
   const t=ctx.currentTime+delay,g=ctx.createGain(),s=hiss?ctx.createBufferSource():ctx.createOscillator();
   if(hiss){
     const filter=ctx.createBiquadFilter();filter.type='bandpass';filter.frequency.value=hz;
     s.buffer=noise;s.connect(filter).connect(g);
   }else{
     s.frequency.setValueAtTime(hz,t);s.frequency.exponentialRampToValueAtTime(end,t+dur);s.connect(g);
   }
   g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol,t+Math.min(.04,dur*.08));
   g.gain.exponentialRampToValueAtTime(.0001,t+dur);g.connect(bus);s.start(t);s.stop(t+dur);
 }
 Arms.hear.push((name,{a,d,q,how,I})=>{
   if(!on||ctx?.state!=='running')return;
   const t=ctx.currentTime;
   if(name==='horn'){voice(163,.42,.6);voice(245,.38,.85,false,.3);return}
   if(name==='shatter'){
     for(let j=0;j<5;j++)voice(900+j*540,.48,.19,true,j*.027);
     voice(150,.55,.32,false,0,42);return;
   }
   if(name!=='contact'||t<next)return;
   next=t+.045;
   const power=F.clamp(I,.45,2.6),pitch=980/Math.sqrt(power);
   if(how==='shield'){
     voice(165,.52,.25,false,0,62);voice(670,.65,.17,true);
   }else if(how!=='hit'||(d.lb?.v==='bruise'&&Arms.blow(a,q)?.k!=='crush')){
     const ring=how==='hit'?.16:.23+.14*power;
     voice(4200,.32,.08,true);
     for(const ratio of [1,1.47,2.71])voice(pitch*ratio,.13,ring/ratio);
   }else{
     const blunt=Arms.blow(a,q)?.k==='crush';
     voice(blunt?125:210,.48,.21,false,0,49);voice(blunt?480:2600,.58,.22,true);
   }
   if(t>breath&&a.stam<.36){breath=t+1;voice(550,.56,.54,true,.12);voice(135,.16,.23,false,.1,75)}
   if(t>air){
     air=t+.52;
     const count=F.men.filter(m=>m.fight&&!m.dead).length;
     if(count>3)for(const f of [330,750])voice(f,Math.min(.44,.055*Math.sqrt(count)),.98,true,.04);
   }
 });
})();
