// Foto e controlli di tutte le schede su telefono. Uso: node dev/probe/a1_tabs.js OUTDIR [tag]
const {chromium,open,AUDIT}=require('./a1_lib'),fs=require('fs'),path=require('path');
const OUT=process.argv[2]||'/tmp/a1shots',TAG=process.argv[3]||'';fs.mkdirSync(OUT,{recursive:true});
const TABS=['dash','mov','cal','dom','graf','anno','budget','dati'];
const CONF=(process.env.CONF||'pixel-light-1-demo,pixel-dark-1-demo,se-light-1.22-demo,se-dark-1-demo,pixel-dark-1.22-demo,se-light-1-vuota,pixel-dark-1-vuota').split(',');
(async()=>{const b=await chromium.launch();const rep={};
  for(const cf of CONF){const [dev,theme,scale,data]=cf.split('-');const p=await open(b,{dev,theme,scale,data,dsf:1.5});
    for(const t of (process.env.TABS||TABS.join(',')).split(',')){await p.evaluate(t=>{show(t);scrollTo(0,0);document.activeElement?.blur?.()},t);await p.waitForTimeout(500);
      await p.evaluate(()=>document.querySelectorAll('.toast').forEach(t=>t.remove()));
      // scorre a pezzi per far comparire i riquadri «content-visibility»
      const H=await p.evaluate(()=>document.documentElement.scrollHeight);const res={off:[],cut:[],low:[],tap:[]};
      for(let y=0;y<H;y+=500){await p.evaluate(y=>scrollTo(0,y),y);await p.waitForTimeout(60);const a=await p.evaluate(AUDIT);for(const k in res)for(const x of a[k])if(!res[k].includes(x))res[k].push(x)}
      await p.evaluate(()=>{scrollTo(0,0);if(!document.getElementById('a1cv')){const st=document.createElement('style');st.id='a1cv';st.textContent='*{content-visibility:visible!important}';document.head.append(st)}});await p.waitForTimeout(250);
      rep[cf+' '+t]=res;
      if(!process.env.NOSHOT)await p.screenshot({path:path.join(OUT,`${TAG}${cf}_${t}.png`),fullPage:true});
    }
    if(p.errs.length)rep[cf+' ERRORI']=p.errs;await p.context().close()}
  fs.writeFileSync(path.join(OUT,TAG+'audit.json'),JSON.stringify(rep,null,1));
  for(const[k,v]of Object.entries(rep)){if(Array.isArray(v)){console.log(k,v);continue}const n=Object.entries(v).filter(([,a])=>a.length);if(!n.length)continue;
    console.log('## '+k);for(const[t,a]of n)console.log('  '+t+': '+a.slice(0,12).join(' | ')+(a.length>12?` (+${a.length-12})`:''))}
  await b.close()})();
