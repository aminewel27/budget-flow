// R7 · esplorazione lunga (non fa parte di run_all): SEEDS=1-20 STEPS=1500 node dev/tests/fuzz_explore.js
const {chromium}=require('playwright');const {runFuzz}=require('./fuzz_lib');
const [a,bb]=(process.env.SEEDS||'1-4').split('-').map(Number),STEPS=+process.env.STEPS||400;
(async()=>{const b=await chromium.launch();const all=[];
for(let s=a;s<=(bb||a);s++){
  const o={seed:s,steps:STEPS,phone:s%2===1,data:s%3===0?"vuoto":"gen",pin:s%4===1,sync:s%5<2,net:s%5===1,twin:s%6===5};
  if(process.env.ONLY)Object.assign(o,JSON.parse(process.env.ONLY));
  const t=Date.now();const r=await runFuzz(b,{...o,log:!!process.env.LOG});
  console.log(`seme ${s} ${JSON.stringify(o)} ${((Date.now()-t)/1000).toFixed(0)} s → ${r.problems.length} problemi`);
  for(const x of r.problems){console.log(`   [${x.kind}] passo ${x.step}: ${x.msg}\n      ultimi: ${x.trail.slice(-6).join(' | ')}`)}
}
await b.close()})();
