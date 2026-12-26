// Foto di un elemento: node a1_el.js conf tab selector out.png [js prima]
const {chromium,open}=require('./a1_lib');
(async()=>{const [cf,tab,sel,out,pre]=process.argv.slice(2);const [dev,theme,scale,data]=cf.split('-');const b=await chromium.launch();
 const p=await open(b,{dev,theme,scale,data});await p.evaluate(t=>show(t),tab);await p.waitForTimeout(400);
 if(pre){await p.evaluate(pre);await p.waitForTimeout(700)}
 const el=p.locator(sel).first();await el.scrollIntoViewIfNeeded();await p.waitForTimeout(300);
 await el.screenshot({path:out});if(p.errs.length)console.log(p.errs);await b.close()})();
