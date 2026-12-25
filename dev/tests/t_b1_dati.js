// Esperto B1 (correttezza dei dati): ogni script in dev/probe riproduce un bug e esce con 1 se il bug c'è ancora.
// Solo dati inventati. Uso: node dev/tests/t_b1_dati.js   (APP=percorso/index.html per un'altra copia)
const {execFileSync}=require('child_process'),path=require('path');
const P=[['p1_rec_tomb.js','B1-1 mese saltato di una ricorrente resta eliminato dopo 400 giorni'],
 ['p2_csv_roundtrip.js','B1-2 CSV dell\'app reimportato: le note restano'],
 ['p3_rec_moved.js','B1-3 ricorrente pagata in anticipo: non è più «in arrivo»'],
 ['p4_restore_loans.js','B1-4 backup ripristinato e sincronizzato: i mutui seguono il backup'],
 ['p5_ieri_dst.js','B1-5 «ieri» giusto dopo il cambio d\'ora']];
let fail=0;
for(const[f,d]of P){let ok=true,out='';try{out=execFileSync('node',[path.join(__dirname,'../probe',f)],{encoding:'utf8',timeout:120000,env:process.env})}catch(e){ok=false;out=(e.stdout||'')+(e.stderr||'')}
  if(!ok)fail++;console.log(`${ok?'OK  ':'FAIL'} ${d}`);if(!ok)console.log(out.split('\n').slice(-6).join('\n'))}
console.log(fail?`FALLITI: ${fail}`:'TUTTO OK');process.exit(fail?1:0);
