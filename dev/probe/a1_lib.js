// Strumenti del designer A1 (telefono): apertura con archivio inventato, tema, testo grande; controlli automatici della pagina.
// Solo dati inventati (dev/guide/demo.js, dev/tests/gen.js).
const {chromium,devices}=require('playwright'),path=require('path');
const APP=process.env.APP||path.resolve(__dirname,'../../index.html');
const DEVS={
  pixel:{...devices['Pixel 7'],locale:'it-IT',timezoneId:'Europe/Rome'},
  se:{...devices['iPhone SE'],viewport:{width:375,height:667},screen:{width:375,height:667},deviceScaleFactor:2,locale:'it-IT',timezoneId:'Europe/Rome'},   // iPhone SE 2ª/3ª gen. 375×667
  se1:{...devices['iPhone SE'],locale:'it-IT',timezoneId:'Europe/Rome'},          // 320×568, il più stretto in assoluto
};
// data: 'demo' (dev/guide/demo.js), 'primo' (primo avvio con le 8 spese d'esempio), 'vuota' (nessun dato), 'gen' (dev/tests/gen.js)
async function open(b,{dev='pixel',theme='light',scale='1',data='demo',dsf}={}){
  const opt={...DEVS[dev]};if(dsf)opt.deviceScaleFactor=dsf;
  const c=await b.newContext(opt),p=await c.newPage();
  await p.clock.setFixedTime(new Date('2026-12-20T10:00:00'));
  p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('dialog',d=>d.accept());
  await p.addInitScript(([theme,scale])=>{try{const k='budget_flow_local_v1';const L=JSON.parse(localStorage.getItem(k)||'{}');L.theme=theme;L.scale=scale;L.tourDone=1;L.subLimSeen=1;L.orgAsked=1;L.migSalute=1;localStorage.setItem(k,JSON.stringify(L))}catch(e){}},[theme,scale]);
  await p.goto('file://'+APP);
  await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
  await p.waitForTimeout(900);
  const D=data==='demo'?require('../guide/demo').demo():data==='gen'?require('../tests/gen').gen():null;
  await p.evaluate(([d,theme,scale,data])=>{local.tourDone=1;local.theme=theme;local.scale=scale;writeJSON(LOCAL_KEY,local);
    if(d){state=normalize(d);state.meta.lastBackupAt=new Date().toISOString()}
    if(d===null&&data==='vuota'){state.expenses=[];state.recurring=[];state.incomes=[];state.loans=[];state.goals=[];state.goalMoves=[];state.accounts=[];state.debts=[];state.salary={};state.budgets={};(state.groups||[]).forEach(g=>delete g.budget)}
    applyTheme();idxValid=false;save();persist();document.querySelectorAll('dialog[open]').forEach(x=>x.close());show('dash');render();scrollTo(0,0)},[D,theme,scale,data]);
  await p.waitForTimeout(500);await p.evaluate(()=>document.querySelectorAll('.toast').forEach(t=>t.remove()));
  return p;
}
// controlli nella pagina: elementi fuori schermo, testi tagliati, contrasto, aree di tocco. root = selettore (default: tutto)
const AUDIT=(root)=>{
  const R=root?document.querySelector(root):document.body;if(!R)return{err:'root '+root};
  const vis=e=>{if(!e.getClientRects().length)return false;const s=getComputedStyle(e);if(s.visibility==='hidden'||+s.opacity===0)return false;
    for(let a=e;a;a=a.parentElement){if(a.hidden||a.closest('dialog:not([open])'))return false}return true};
  const parse=c=>{const v=(c.match(/[\d.]+/g)||[]).map(Number);if(c.startsWith('color(srgb')){return[v[0]*255,v[1]*255,v[2]*255,v[3]??1]}return[v[0],v[1],v[2],v[3]??1]};
  const toRGB=c=>{if(/^(rgb|color\(srgb)/.test(c))return parse(c);const x=document.createElement('canvas').getContext('2d');x.fillStyle=c;const f=x.fillStyle;
    if(f.startsWith('#')){const n=parseInt(f.slice(1),16);return[n>>16,(n>>8)&255,n&255,1]}return parse(f)};
  const lum=([r,g,b])=>{const t=x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4};return .2126*t(r)+.7152*t(g)+.0722*t(b)};
  const over=(a,b)=>[0,1,2].map(i=>a[i]*a[3]+b[i]*(1-a[3])).concat(1);
  const bgOf=e=>{const layers=[];for(let a=e;a;a=a.parentElement){const s=getComputedStyle(a);if(s.backgroundImage!=='none'&&!/url\(/.test(s.backgroundImage))return null;const c=toRGB(s.backgroundColor);if(c[3]>0){layers.push(c);if(c[3]>=1)break}
      if(a.tagName==='DIALOG'&&a.open)break}
    let base=toRGB(getComputedStyle(document.body).backgroundColor);if(base[3]<1)base=[255,255,255,1];for(const l of layers.reverse())base=over(l,base);return base};
  const W=innerWidth,out={off:[],cut:[],low:[],tap:[]};
  const name=e=>(e.id?'#'+e.id:e.tagName.toLowerCase()+(e.className&&typeof e.className==='string'?'.'+e.className.trim().split(/\s+/).slice(0,2).join('.'):''))+' «'+(e.textContent||e.value||e.getAttribute('aria-label')||'').replace(/\s+/g,' ').trim().slice(0,40)+'»';
  const scrollX=e=>{for(let a=e.parentElement;a&&a!==document.body;a=a.parentElement){const s=getComputedStyle(a);if(/auto|scroll/.test(s.overflowX)&&a.scrollWidth>a.clientWidth+1)return true;if(/hidden|clip/.test(s.overflowX)){const r=a.getBoundingClientRect();if(r.right<=W+1&&r.left>=-1)return true}}return false};
  const all=[...R.querySelectorAll('*')].filter(e=>!/^(SCRIPT|STYLE|svg|path|OPTION|BR|TEMPLATE|CANVAS)$/i.test(e.tagName)&&!e.closest('svg,.srOnly,.sr-only,.pageTitle,.vh,option')&&vis(e));
  for(const e of all){const r=e.getBoundingClientRect();if(r.width<1||r.height<1)continue;
    // fuori schermo di lato (non dentro una striscia che scorre)
    if((r.right>W+1.5||r.left<-1.5)&&!scrollX(e)&&getComputedStyle(e).position!=='fixed')out.off.push(name(e)+` [${Math.round(r.left)}…${Math.round(r.right)} / ${W}]`);
    const s=getComputedStyle(e);
    // testo tagliato: ellissi o overflow nascosto con contenuto più largo
    const own=[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());
    if(own&&(s.textOverflow==='ellipsis'||/hidden|clip/.test(s.overflowX))&&e.scrollWidth>e.clientWidth+1)out.cut.push(name(e)+` [${e.scrollWidth}>${e.clientWidth}]`);
    if(own&&/hidden|clip/.test(s.overflowY)&&e.scrollHeight>e.clientHeight+2&&s.webkitLineClamp==='none')out.cut.push(name(e)+` [altezza ${e.scrollHeight}>${e.clientHeight}]`);
    // contrasto del testo (solo testo proprio, non su immagini/gradienti)
    if(own&&!(e.closest('button:disabled,[aria-disabled="true"],input:disabled'))){const bg=bgOf(e);if(bg){let fg=toRGB(s.color);fg=over(fg,bg);
      const L1=lum(fg),L2=lum(bg),cr=(Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05),fs=parseFloat(s.fontSize),big=fs>=24||(fs>=18.66&&+s.fontWeight>=700);
      if(cr<(big?3:4.5)&&!/\p{Extended_Pictographic}/u.test(e.textContent.trim().slice(0,2)))out.low.push(name(e)+` ${cr.toFixed(2)}:1 (${s.color} su rgb(${bg.slice(0,3).map(Math.round)}), ${fs}px)`)}}
  }
  // aree di tocco
  for(const e of R.querySelectorAll('button,a[href],input:not([type=hidden]),select,summary,[role=button],[role=tab],label.chip')){if(!vis(e))continue;
    if(e.closest('.keypad')&&false)continue;const r=e.getBoundingClientRect();if(r.width<2)continue;
    const cx=r.left+r.width/2,cy=r.top+r.height/2;if(cy<0||cy>innerHeight)continue;
    const hit=(x,y)=>{const h=document.elementFromPoint(x,y);return h===e||e.contains(h)||(e.labels&&[...e.labels].some(l=>l.contains(h)))};
    const h=r.height>=43.5?r.height:(hit(cx,cy-21.5)&&hit(cx,cy+21.5)?44:r.height);
    const w=r.width>=43.5?r.width:(hit(cx-21.5,cy)&&hit(cx+21.5,cy)?44:r.width);
    if(e.type==='checkbox'||e.type==='radio'){const l=e.closest('label');if(l){const lr=l.getBoundingClientRect();if(lr.height>=40)continue}}
    if(h<40||w<40)out.tap.push(name(e)+` ${Math.round(w)}×${Math.round(h)}`)}
  if(document.documentElement.scrollWidth>W+1)out.off.unshift('PAGINA più larga dello schermo: '+document.documentElement.scrollWidth+' > '+W);
  return out};
module.exports={chromium,devices,DEVS,open,AUDIT,APP};
