/* scrape.js: sparks along the crossing point while one blade slides down another (Fight.contactSlide from impact.js),
   and a few grinding sparks while two men press a bind. Small and cheap: a handful of sparks per contact, none in the far battle. */
(()=>{
const F=Fight,PLUG=F.PLUG;let acc=0;
const o=PLUG.tick;PLUG.tick=(dt,men,T)=>{const r=o?o(dt,men,T):undefined;
  try{acc+=dt;if(acc<1/40)return r;const step=acc;acc=0;
    const L=F.contactSlide;if(!L||!L.length)return r;let n=0;
    for(const c of L){if(!c.on||n>6)continue;
      if(c.k==='bind'){if(Math.random()<step*6*c.s){F.sparks(c.p,Math.random()*6.28,1);n++}continue}
      if(c.t>.2)continue;const sp=Math.hypot(c.v[0],c.v[1],c.v[2]);if(sp<.4)continue;
      const k=Math.min(3,1+(sp*.5|0));F.sparks(c.p,Math.atan2(c.v[1],c.v[0]),k);n+=k}
  }catch(e){F.scrapeErr=e}
  return r}
})();
