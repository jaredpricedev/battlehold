/* pace.js: keeps the frame rate by changing how many pixels are drawn (V.ss), for the fight page and the campaign battle.
   A short window of frames decides, so a slow machine is helped within half a second and a single hitch changes nothing.
   Three things it will not do: cut pixels when the script is the slow part (that only blurs the picture); go on cutting when cutting
   has not helped (a screen that refreshes 30 times a second); try a size again soon after it proved too much. */
const Pace=(()=>{
const N=12,SLOW=20,FULL=17.8;
function make(){
  const raws=[],js=[];let seen=0,clock=0,since=0,wait=5,trial=null,run=null,mute=0,thin=false,last=0,start=0,long=0;const tmp=[];
  let sum=0;const wipe=()=>{raws.length=js.length=0;sum=0};
  /* mean without the two worst: a garbage pause is not a slow machine */
  const mean=L=>{tmp.length=0;for(const v of L)tmp.push(v);tmp.sort((a,b)=>a-b);let s=0;const n=tmp.length-2;for(let i=0;i<n;i++)s+=tmp[i];return s/n};
  const set=(V,ss)=>{V.ss=Math.round(ss*20)/20;wipe();since=0};
  return{
    /* a new fight: what an earlier, heavier one taught no longer holds. Full light again, and a climb back soon if there is room */
    fresh(V){wait=2;mute=0;trial=run=null;wipe();since=0;if(V.thrifty){V.thrifty=0;Paint.quality=1}},
    /* screens faster than 60 a second: when the fight itself costs too much for that, draw every second refresh, evenly */
    skip(raw){const c=last;thin=thin?c>4:c>6;return thin&&raw<9.5},
    /* raw: ms since the last frame. cost: ms the script worked in it. gpu: ms the graphics card worked, 0 if it cannot be known */
    frame(V,raw,cost,gpu){
      last+=(Math.min(cost,60)-last)*.15;if(!(raw>0))return;
      /* one very long frame is a hitch (loading, another tab); three in a row are how slow this machine is */
      if(raw>250&&++long<3){wipe();return}if(raw<=250)long=0;
      if(!start)start=V.ss;clock+=raw/1000;since+=raw/1000;if(++seen<20&&clock<1)return;raws.push(raw);js.push(cost);sum+=raw;if(raws.length>N){sum-=raws.shift();js.shift()}if(raws.length<N&&(raws.length<5||sum<600))return;
      const m=mean(raws),c=mean(js),lo=V.min||.7,/* blind (no card clock) it only climbs back to where it began */top=gpu>0?V.max||1:Math.min(V.max||1,start),script=c>m*.7;
      /* the last step up was too much (or cost a fast screen its rate): back at once, and leave it much longer next time */
      if(trial&&(m>SLOW||m>trial.m*1.3)){const b=trial.from;trial=null;wait=Math.min(120,wait*4);set(V,b);return}
      if(m>SLOW){
        if(clock<mute||script||gpu>0&&gpu<9)return;
        if(!run)run={ss:V.ss,m,n:0};const dull=!gpu&&m>run.m*.88;if(dull&&run.n>=2){set(V,run.ss);run=null;mute=clock+60;return}
        if(V.ss<=lo+.01){if(!dull&&!V.thrifty&&Paint.quality){V.thrifty=1;Paint.quality=0;mute=clock+3}return}run.n++;wait=Math.max(wait,8);
        set(V,Math.max(lo,V.ss*(gpu>0?Math.max(.6,Math.min(.92,Math.sqrt(12.5/gpu))):m>45?.7:.84)));return}
      if(since>2)run=null;
      if(trial&&since>3)trial=null;
      if(m<FULL&&V.ss<top-.01&&since>wait&&!trial){const ss=Math.min(top,V.ss*1.13+.01);if(gpu>0&&gpu*(ss/V.ss)**2>12)return;trial={from:V.ss,m};set(V,ss)}
    }}}
return{make}})();
self.Pace=Pace;
