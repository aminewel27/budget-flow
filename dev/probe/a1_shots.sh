#!/bin/bash
# Foto prima/dopo del report A1: bash dev/probe/a1_shots.sh  (prima = panel70/old, dopo = questa copia)
D=$(cd "$(dirname "$0")/../.." && pwd); OLD=${OLD:-$D/../old/index.html}
for V in prima dopo; do
  if [ $V = prima ]; then export APP=$OLD; else export APP=$D/index.html; fi
  E="node $D/dev/probe/a1_el.js"; S=$D/shots
  $E se-light-1.22-demo budget '#recList' $S/A1-1_ricorrenti_$V.png
  $E se-dark-1-demo budget '#budgetList .grpBlock:nth-child(2)' $S/A1-2_gruppo_$V.png
  $E se-light-1-demo budget '#goalList .goal' $S/A1-3_obiettivo_$V.png
  $E pixel-dark-1-demo mov '#movPills' $S/A1-4_filtri_scuro_$V.png
  $E se-light-1-demo graf '#gPeriod' $S/A1-5_tocco_periodo_$V.png
  $E se-light-1.22-demo dash '#toast' $S/A1-6_toast_$V.png "toast('Spesa aggiunta: 12,50 € in Bar e caffè',{label:'Annulla',fn:()=>{}})"
  $E se-light-1.22-demo budget '#lnPlanDlg .cardHead' $S/A1-8_piano_rate_$V.png "openLoanPlan(state.loans[0].id)"
  $E se-light-1.22-demo dom '.e2YoyRows' $S/A1-11_anno_scorso_$V.png
  $E se-dark-1-vuota dash '#homeRecent' $S/A1-9_home_vuota_$V.png
  $E se-light-1.22-demo mov '#moves' $S/A1-10_movimenti_$V.png "document.querySelectorAll('#moves>*').forEach(e=>e.style.contentVisibility='visible')"
done
