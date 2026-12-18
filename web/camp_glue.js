/* camp_glue.js: small adapters so the four campaign files, written in parallel, speak the same language. Loaded after them. */
(()=>{
const C=Camp,A=C.AI;
if(A){
  /* the interface asks for a town's board and rumours by place object; the AI answers by place id */
  if(!A.board&&A.contractsAt)A.board=p=>A.contractsAt(p&&p.id!==undefined?p.id:p);
  if(!A.rumours&&A.rumoursAt)A.rumours=p=>A.rumoursAt(p&&p.id!==undefined?p.id:p,4);
  /* the interface marks a contract taken and then hands the object over; the AI wants the id of an open contract */
  if(A.accept){const acc=A.accept;A.accept=x=>{if(x&&typeof x==='object'){const was=x.status;if(was==='taken')x.status='open';const ok=acc(x.id);if(!ok){x.status='open';if(A.err)C.note(A.err,1)}return ok}return acc(x)}}
}
/* a camp attack: use the AI's own party for that camp, so the contract and the burned camp are recognised */
const em=C.emit;C.emit=(e,d)=>{
  /* a party that was just fled from, paid off, greeted or that beat you is left alone until its hold runs out */
  if(e==='encounter'&&d&&d.party&&!d.party.attack&&d.party.hold&&C.S&&C.S.t<d.party.hold)return;
  if(e==='encounter'&&d&&d.party&&d.party.camp&&A&&A.campParty){const p=A.campParty(d.party.camp);if(p&&p.men&&p.men.length){p.attack=true;p.camp=d.party.camp;p.campId=p.campId||d.party.camp;d={...d,party:p}}}
  if(e==='battleEnd'&&d&&d.party&&d.party.camp&&!d.party.campId)d.party.campId=d.party.camp;
  return em(e,d)};
})();
