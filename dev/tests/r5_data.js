// R5 · archivi INVENTATI per le misure di velocità: 1k, 11k (gen.js), 50k (gen.js ripetuto su 20 anni, 2006-2026)
const {gen}=require('./gen');
function data(size='11k'){
  const d=gen();
  if(size==='1k'){d.expenses=d.expenses.filter(e=>e.date>='2026-07-01').slice(-1000);d.incomes=d.incomes.filter(i=>i.date>='2026-07-01');return d}
  if(size==='11k')return d;
  // 50k: quattro archivi gen.js (semi diversi) spostati indietro di 4, 8, 12, 16 anni (multipli di 4: il 29 febbraio resta valido)
  const sh=(s,k)=>String(+s.slice(0,4)-k)+s.slice(4);
  for(const[k,sd]of[[4,7],[8,99],[12,123],[16,321]]){
    const x=gen(sd);
    for(const e of x.expenses)if(!e.rec)d.expenses.push({...e,id:'y'+k+'_'+e.id,date:sh(e.date,k)});
    for(const v of x.incomes)d.incomes.push({...v,id:'y'+k+'_'+v.id,date:sh(v.date,k)});
    for(const[m,v]of Object.entries(x.salary))d.salary[sh(m,k)]=v;
  }
  d.expenses.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0);
  return d;
}
// foto degli scontrini inventate: N spese con allegato (i dati veri vanno in IndexedDB, qui solo il riferimento)
function withPhotos(d,n=150,kb=180){
  const E=d.expenses,step=Math.max(1,Math.floor(E.length/n)),fids=[];
  for(let i=0;i<E.length&&fids.length<n;i+=step){const fid='img_r5f'+fids.length;E[i]={...E[i],receipt:{fid,size:kb*1024}};fids.push(fid)}
  return{d,fids,kb};
}
module.exports={data,withPhotos};
if(require.main===module)for(const s of['1k','11k','50k']){const d=data(s);console.log(s,d.expenses.length,'spese',JSON.stringify(d).length,'byte')}
