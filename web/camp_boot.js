/* camp_boot.js: starts the campaign once every file has loaded. The interface file shows the start screen;
   without it, a plain fallback starts a game so the other parts can still be tested. */
(()=>{
const C=Camp;
function start(){
  if(C.Towns&&C.Towns.start){C.Towns.start();return}
  if(!C.load())C.newGame('sergeant','You');
  const ui=document.getElementById('ui');ui.innerHTML='<div class="card" style="position:absolute;left:12px;top:12px">Campaign core loaded. Day '+(C.day()+1)+', '+C.S.coin+' coins, '+C.alive().length+' men.</div>';
}
if(document.readyState==='loading')addEventListener('DOMContentLoaded',start);else start();
/* the clock only runs while the party moves or waits (the map drives Camp.tick); nothing here ticks on its own */
})();
