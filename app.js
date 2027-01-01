'use strict';

// ---------- Costanti ----------
/* Spese di esempio per chi apre l'app la prima volta: inventate, sempre nel mese in corso (fino a oggi).
   Hanno id "e1", "e2"… così il banner "Benvenuto" le riconosce e le cancella con "Inizia da zero". */
function demoExpenses(){
  const t=new Date(),k=`${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}`,d=t.getDate();
  const L=[[1,42.3,'Cibo - Supermercato','Spesa settimanale'],[1,1.3,'Cibo - Caffè/Bar','Caffè'],[2,45,'Trasporti - Carburante','Benzina'],
    [3,58.4,'Bollette','Bolletta luce'],[4,3.5,'Cibo - Caffè/Bar','Colazione al bar'],[5,27.9,'Cibo - Supermercato','Frutta e verdura'],
    [6,24,'Extra','Pizza con amici'],[7,12.99,'Extra','Libro']];
  return L.map(([dd,amount,category,note],i)=>({id:'e'+(i+1),date:`${k}-${String(Math.max(1,Math.min(dd,d))).padStart(2,'0')}`,amount,category,note}));
}
/* Una spesa è «di esempio» solo se è proprio una delle 8 inventate: stesso codice (e1…e8), stessa nota e stesso importo.
   Così nessun dato vero (anche importato con codici simili) può essere scambiato per un esempio e cancellato. */
const DEMO_SIG=new Map([['Spesa settimanale',42.3],['Caffè',1.3],['Benzina',45],['Bolletta luce',58.4],['Colazione al bar',3.5],['Frutta e verdura',27.9],['Pizza con amici',24],['Libro',12.99]]);
const isDemo=e=>/^d?e[1-8]$/.test(e.id)&&DEMO_SIG.get(e.note)===e.amount;
/* Fino alla versione 2026.12.38 l'app partiva con 10 spese di esempio che erano spese vere.
   Qui ne resta solo un'impronta (non i dati): se un'installazione contiene soltanto quelle, mai modificate,
   vengono sostituite dalle spese di esempio inventate. */
const OLD_DEMO=new Set(["osfuvx","psra92","1d08xcb","4n8u60","1yt2iag","1ntk7ji","1v5q2i9","b5fa45","2vktq8","15qdw7"]);
const fp=t=>{let x=0x811c9dc5;for(const c of t){x^=c.charCodeAt(0);x=Math.imul(x,0x01000193)>>>0}return x.toString(36)};
const INIT_CATS=["Mutuo","Affitto","Bollette","Casa - Elettrodomestici","Alloggio - Hotel","Cibo - Supermercato","Cibo - Caffè/Bar","Trasporti - Carburante","Trasporti - Pedaggio","Trasporti - Trasporto/Consegna","Extra","Altro"];
/* ---------------------------------------------------------------
   VERSIONE DELL'APP — da aggiornare a ogni nuova versione pubblicata
   (deve coincidere con "version" nel file version.json). Aggiorna anche NEWS: le novità della Guida rapida.
   SCHEMA: aumentalo SOLO se cambi il significato di dati esistenti;
   le versioni più vecchie smetteranno di sincronizzare e chiederanno di aggiornarsi.
   Campi nuovi aggiunti ai dati NON richiedono di cambiare SCHEMA: le versioni
   precedenti li conservano senza toccarli.
   --------------------------------------------------------------- */
const APP_VERSION='2026.12.88';
/* giudice 74 · pagina e codice di versioni diverse (succede una volta, al passaggio da una versione precedente: il service worker
   VECCHIO cancella il codice vecchio mentre la pagina vecchia lo sta ancora chiedendo, e su GitHub Pages arriva il codice nuovo).
   Una sola ricarica (per versione, ricordata nella scheda) rimette insieme pagina e codice della stessa versione. */
try{const m=/[?&]v=([^&#]+)/.exec(document.currentScript?.src||''),K='bf_mixed_reload';
  if(m&&decodeURIComponent(m[1])!==APP_VERSION&&navigator.serviceWorker?.controller&&sessionStorage.getItem(K)!==APP_VERSION){sessionStorage.setItem(K,APP_VERSION);location.reload()}}catch{}
const SCHEMA=1;
// Profili: più persone sullo stesso dispositivo, ognuna con dati, sincronizzazione, aspetto e PIN separati.
// Il profilo "Principale" (p0) usa i nomi di sempre: chi ha già dei dati non deve fare nulla.
const PROF_KEY='budget_flow_profiles_v1';
const profiles=(()=>{let r=null;try{r=JSON.parse(localStorage.getItem(PROF_KEY))}catch{}
  if(!r||!Array.isArray(r.list)||!r.list.length)r={list:[{id:'p0',name:'Principale'}],cur:'p0'};
  if(!r.list.some(x=>x.id===r.cur))r.cur=r.list[0].id;return r})();
const PROFILE=profiles.list.find(x=>x.id===profiles.cur), PSUF=PROFILE.id==='p0'?'':'_'+PROFILE.id;
const KEY='budget_flow_download_ok_v1'+PSUF;      // dati (invariata: compatibile con le versioni precedenti)
const SYNC_KEY='budget_flow_sync_v1'+PSUF;         // impostazioni di sincronizzazione: restano solo su questo dispositivo
const LOCAL_KEY='budget_flow_local_v1'+PSUF;       // preferenze di questo dispositivo
const DB_NAME='budget_flow'+PSUF;
const MONTHS=['Gennaio','Febbraio','Marzo','Aprile','Maggio','Giugno','Luglio','Agosto','Settembre','Ottobre','Novembre','Dicembre'];
const NEW_CAT='__new__', ONLY_INC='__in__';
const TABS=['dash','cal','graf','budget','anno','mov','dati','dom'];
const DATE_RE=/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, YM_RE=/^\d{4}-(0[1-9]|1[0-2])$/;   // niente «2025-13-40»

// ---------- Helper ----------
const $=id=>document.getElementById(id);
// 85: cursore nel primo campo poco dopo l'apertura, ma solo se nel frattempo non ne hai già scelto un altro (prima quello che scrivevi finiva nel campo sbagliato)
function focusSoon(id,ms){let a0;queueMicrotask(()=>{a0=document.activeElement});
  setTimeout(()=>{const a=document.activeElement;if(a!==a0&&a!==$(id)&&a?.matches('input,select,textarea'))return;$(id).focus({preventScroll:id==='aAmount'})},ms)}
const fmt=new Intl.NumberFormat('it-IT',{style:'currency',currency:'EUR',useGrouping:'always'});   // 1.065,92 € come 21.200,00 € (di norma l'italiano non separa le 4 cifre)
// «a agosto» → «ad agosto»
const aMon=x=>(/^[aeiou]/i.test(x)?'ad ':'a ')+x;
const ilPct=p=>(/^(8|11)(?!\d)|^8\d(?!\d)|^8\d?,/.test(p)?"l'":/^0/.test(p)?'lo ':'il ')+p;
// importi brevi nelle caselle strette del calendario: 1.250 € → «1,3k»
const kEu=v=>Math.abs(v)>=1000?(v/1000).toFixed(1).replace('.',',').replace(/,0$/,'')+'k':Math.round(v)+'€';
const SMOOTH=()=>matchMedia('(prefers-reduced-motion:reduce)').matches||document.documentElement.dataset.motion==='off'?'auto':'smooth';   // anche con Animazioni «No» in Impostazioni › Aspetto
const euroRaw=n=>{const v=Number(n)||0;return fmt.format(Math.abs(v)<.005?0:v)};   // per esportazioni: sempre con l'importo vero (86: mai «-0,00 €», resti di virgola mobile)
let privOn=false;                                   // modalità privata: importi nascosti sullo schermo
var BF_LOCKED=false;                                // S1: app bloccata col PIN: niente disegni né finestre finché non si sblocca
const euro=n=>privOn?'••• €':euroRaw(n);
const FMT0=new Intl.NumberFormat('it-IT',{style:'currency',currency:'EUR',maximumFractionDigits:0,minimumFractionDigits:0,useGrouping:'always'});
const euroInt=n=>privOn?'••• €':FMT0.format(Math.round(Number(n)||0));   // cifre «circa» (frase della Home): senza centesimi
if(/[?&]view=oggi\b/.test(location.search))document.documentElement.classList.add('miniMode');
const pad=n=>String(n).padStart(2,'0');
const round2=n=>Math.round(n*100)/100;
const isoDate=dt=>`${dt.getFullYear()}-${pad(dt.getMonth()+1)}-${pad(dt.getDate())}`;
// data che esiste davvero («30 febbraio» no): la data ISO, oppure '' se non esiste
const realDate=(Y,M,D)=>{const dt=new Date(Y,M-1,D);return dt.getFullYear()===Y&&dt.getMonth()===M-1&&dt.getDate()===D?isoDate(dt):''};
// giorno che non esiste nel mese (2026-02-31, da backup o vecchie versioni): diventa l'ultimo giorno del mese, la riga non si perde
const fixDay=d=>{if(+d.slice(8)<=28)return d;const last=new Date(+d.slice(0,4),+d.slice(5,7),0).getDate();return +d.slice(8)>last?d.slice(0,8)+pad(last):d};
const todayStr=()=>isoDate(new Date());
const ym=(Y=y,M=m)=>`${Y}-${pad(M)}`;
const nextYm=k=>{const[Y,M]=k.split('-').map(Number);return M===12?`${Y+1}-01`:`${Y}-${pad(M+1)}`};
const itDate=d=>d.split('-').reverse().join('/');
const itYm=k=>k?k.split('-').reverse().join('/'):'';
const numIn=n=>n?String(n).replace('.',','):'';
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
// articolo davanti a un numero: «gli 8 budget», «gli 11 giorni», «gli 800 €», ma «i 5 budget» (G72)
const artI=n=>/^(8|11(?![\d.]))/.test(String(n).trim())?'gli':'i';
const pct1=p=>(Math.abs(p)<.05?0:p).toFixed(1).replace('.',',')+'%';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const newId=()=>crypto.randomUUID?crypto.randomUUID():'id'+Date.now()+Math.random().toString(36).slice(2);
const readJSON=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch{return null}};
let localSeq=0;   // cresce a ogni scrittura delle preferenze locali: le memorie che ne dipendono si rinnovano
const writeJSON=(k,v)=>{localSeq++;try{v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch{}};
// Orologio monotono: due modifiche nello stesso millisecondo hanno comunque marche diverse
let clock=0;const now=()=>clock=Math.max(Date.now(),clock+1);
/* R2-3: marca per la MODIFICA (o il ripristino con «Annulla») di una voce che esiste già: sempre dopo la sua marca e la sua lapide.
   Con l'orologio di un dispositivo indietro (o di un altro avanti) una modifica o un'eliminazione aveva una marca più vecchia
   della voce e, alla sincronizzazione, l'unione la annullava in silenzio. L'orologio dell'app non viene trascinato avanti. */
const nowFor=x=>{const t=now(),u=Math.max(+x?.u||0,x&&state?.tomb?+state.tomb[x.id]||0:0);return u>=t?u+1:t};

/* Importi all'italiana o all'inglese: "12,50" "12.50" "1.250" "1.250,30" "1,250.30" "€ 7" */
const MAX_AMT=1e6;   // oltre è quasi sempre un errore di battitura (e romperebbe i riquadri)
function parseNum(v){
  let s=String(v??'').replace(/[€\s ]/g,'').replace(/^(-?\d+)[.,]$/,'$1');   // «12,» vale 12
  if(!s)return NaN;
  const lc=s.lastIndexOf(','), ld=s.lastIndexOf('.');
  if(lc>-1&&ld>-1) s=lc>ld?s.replace(/\./g,'').replace(',','.'):s.replace(/,/g,'');
  else if(lc>-1) s=s.slice(0,lc).replace(/,/g,'')+'.'+s.slice(lc+1);
  else if(/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(s)) s=s.replace(/\./g,'');
  if(!/^-?\d*\.?\d+$/.test(s))return NaN;
  const n=round2(Number(s));return Number.isFinite(n)?n:NaN;   // R7: 400 cifre → Infinity: non è un importo
}

// Registro degli errori: se qualcosa va storto resta traccia (Impostazioni → Diagnostica) e l'utente viene avvisato
const ERR_KEY='budget_flow_errors_v1';
function logError(err,where){
  try{
    const list=JSON.parse(localStorage.getItem(ERR_KEY)||'[]');
    list.unshift({t:new Date().toISOString(),v:typeof APP_VERSION!=='undefined'?APP_VERSION:'',w:where||'',m:String(err?.message||err).slice(0,300),
      s:String(err?.stack||'').split('\n').slice(0,3).join(' | ').slice(0,400)});
    localStorage.setItem(ERR_KEY,JSON.stringify(list.slice(0,25)));
  }catch{}
}
let lastErrToast=0;
window.addEventListener('error',ev=>{
  if(!ev.error&&!ev.message)return;   // risorse esterne che non caricano: non sono errori dell'app
  logError(ev.error||ev.message,'errore');
  if(Date.now()-lastErrToast>8000){lastErrToast=Date.now();try{toast('Problema: '+String(ev.error?.message||ev.message).slice(0,90)+' (dettagli in Impostazioni → Diagnostica)')}catch{}}
});
window.addEventListener('unhandledrejection',ev=>{
  const m=String(ev.reason?.message||ev.reason||'');
  if(/Failed to fetch|NetworkError|Load failed|AbortError/i.test(m))return;   // rete assente: gestita altrove
  logError(ev.reason,'promessa');
  if(Date.now()-lastErrToast>8000){lastErrToast=Date.now();try{toast('Problema: '+m.slice(0,90)+' (dettagli in Impostazioni → Diagnostica)')}catch{}}
});
function toast(msg,action){
  const t=$('toast');
  t.replaceChildren(Object.assign(document.createElement('span'),{textContent:msg}));
  if(action){
    const b=document.createElement('button');b.textContent=action.label;
    b.addEventListener('click',()=>{if(b.disabled)return;b.disabled=true;t.classList.remove('on');action.fn()});   // un doppio tocco su «Annulla» non ripete l'azione
    t.append(b);
  }
  t.classList.toggle('act',!!action);
  t.classList.add('on');t.inert=false;toastTop();
  const hide=()=>{if(t.matches(':hover,:focus-within')){toast._t=setTimeout(hide,1500);return}t.classList.remove('on');t.inert=true};
  // i messaggi lunghi (errori, avvisi) restano di più: c'è il tempo di leggerli
  clearTimeout(toast._t);toast._t=setTimeout(hide,action?10000:Math.max(2800,Math.min(6000,String(msg).length*60)));
}
// 81: con una finestra aperta il messaggio restava DIETRO la finestra (es. «Inserisci un importo valido»: sembrava che Salva non facesse
// nulla). Ora sale nello stesso livello della finestra; quelli con un pulsante no (sopra una finestra il pulsante non si può toccare)
function toastTop(){
  const t=$('toast');if(!t||!t.showPopover)return;
  if(t.hasAttribute('popover')){try{t.hidePopover()}catch{}t.removeAttribute('popover')}
  if(!t.classList.contains('on')||t.classList.contains('act')||!document.querySelector('dialog:modal'))return;
  t.setAttribute('popover','manual');try{t.showPopover()}catch{t.removeAttribute('popover')}
}
document.addEventListener('close',()=>toastTop(),true);
function invalid(el,msg){for(let d=el.closest('details:not([open])');d;d=d.parentElement?.closest('details:not([open])'))d.open=true;el.setAttribute('aria-invalid','true');el.focus();toast(msg)}
document.addEventListener('input',ev=>ev.target.removeAttribute?.('aria-invalid'));

const HUES=[38,205,150,0,275,180,320,95,240,20,60,300];
// Avatar della categoria: emoji per le categorie note, altrimenti l'iniziale
const CAT_EMOJI=[[/elettrodom/i,'🔌'],[/mutuo|affitto|casa\b|condominio/i,'🏠'],[/bollett|luce|gas|acqua|internet|telefon/i,'💡'],
  [/hotel|alloggio|vacanz|viagg/i,'🧳'],[/supermerc|spesa/i,'🛒'],[/caff|bar\b|colazion/i,'☕'],[/ristor|pizz|cena|pranzo/i,'🍽️'],
  [/carburant|benzin|diesel/i,'⛽'],[/pedagg|autostrad/i,'🛣️'],[/trasport|consegn|spediz/i,'📦'],[/auto|moto|meccanic/i,'🚗'],
  [/salute|farmac|medic|dentist/i,'💊'],[/palestr|sport/i,'🏋️'],[/animal|veterin/i,'🐾'],[/abbigl|vestit|scarpe/i,'👕'],
  [/svago|cinema|divert|hobby/i,'🎬'],[/abbonam|streaming/i,'📺'],[/regal/i,'🎁'],[/scuol|libri|istruz/i,'📚'],
  [/assicur/i,'🛡️'],[/tass|impost/i,'🧾'],[/extra/i,'✨'],[/altro/i,'📌'],
  // 2026.12.66: più nomi riconosciuti (singolare e plurale). Stanno in fondo: le categorie già riconosciute prima tengono la loro emoji
  [/parchegg|\bsosta|strisce blu|garage/i,'🅿️'],[/\btaxi|\buber\b|\bncc\b/i,'🚕'],[/scooter|domicil|deliver|glovo|just ?eat/i,'🛵'],
  [/\btren[oi]\b|trenitalia|\bitalo\b/i,'🚆'],[/autobus|\bbus\b|\btram\b|\bmetro\b|metropolitan/i,'🚌'],[/aere[oi]\b|\bvol[oi]\b|aeroport/i,'✈️'],
  [/\bbici|monopattin/i,'🚲'],[/\bmult[ae]\b|contravvenz/i,'🚨'],[/condomin/i,'🏠'],
  [/ospedal|analisi|esami|visit[ae]|ticket/i,'🩺'],[/ottic|occhial|lent[ei] a contatto/i,'👓'],[/parrucch|barbier|estetist|bellezz|cosmet|profum/i,'💇'],
  [/asil[oi]\b|\bnid[oi]\b|baby ?sitter|bambin|pannolin|giocattol/i,'🧸'],[/universit|\bcors[oi]\b|lezion|\brett[ae]\b/i,'🎓'],[/cartoler|quadern/i,'✏️'],
  [/videogioc|playstation|xbox|nintendo/i,'🎮'],[/musica|spotify|concert/i,'🎵'],[/teatr|muse[oi]\b|\bmostr[ae]\b/i,'🎭'],
  [/aperitiv|\bbirr|\bvin[oi]\b|\bpub\b|cocktail|enotec/i,'🍹'],[/panett|panific|pasticc|gelat|\bdolc[ei]\b|forno/i,'🥐'],
  [/fast ?food|burger|kebab|sushi|panin/i,'🍔'],[/macell|carne|pescher|\bpesce/i,'🥩'],[/frutt|verdur|mercat|aliment|alimentar/i,'🥦'],
  [/tabacc|sigarett/i,'🚬'],[/lotteri|gratta|scommess|\blotto\b/i,'🎟️'],[/donazion|benefic/i,'🤝'],
  [/\bbanc[ah]e?\b|commission|bonific|conto corrente/i,'🏦'],[/prestit|finanziam|\brat[ae]\b/i,'💳'],[/risparm|investiment|salvadanai/i,'🐷'],
  [/lavanderi|tintori/i,'🧺'],[/pulizi|detersiv|igien|\bcolf\b|domestic/i,'🧹'],[/arred|mobili|\bikea\b/i,'🛋️'],
  [/ferrament|bricolag|fai da te|manutenz|riparaz/i,'🔧'],[/giardin|piant[ae]\b|\bfior[ei]\b|fiorai/i,'🌷'],
  [/elettronic|computer|\bpc\b|smartphone|tecnolog/i,'💻'],[/amazon|shopping|acquisti online/i,'🛍️'],[/\bcan[ei]\b|\bgatt[oi]\b/i,'🐾'],
  [/\bvari[e]?\b|generic/i,'📌'],[/lavoro|ufficio/i,'💼']];
const catInitial=name=>(String(name).split(' - ').pop().trim()[0]||'?').toUpperCase();
const catIcon=name=>{
  const st=state?.catStyle?.[name];if(st?.i)return st.i;
  if(pref('icons')==='initial')return catInitial(name);
  for(const[re,e]of CAT_EMOJI)if(re.test(name))return e;return catInitial(name);
};
const avatar=(name,color,cls='')=>`<span class="av ${cls}" style="--c:${color}" aria-hidden="true">${esc(catIcon(name))}</span>`;
function catColor(name,light){const st=state?.catStyle?.[name];if(st?.c)return st.c;const ci=state?.cats?state.cats.indexOf(name):-1;
  const lt=light??lightUi();   // tema chiaro: colori più scuri, ben visibili sul bianco (contrasto almeno 3:1)
  if(ci>=0){const L=HUES.length,k=ci%(L*3);return `hsl(${HUES[k%L]} ${k<L?62:k<2*L?55:70}% ${lt?(k<L?40:k<2*L?33:47):(k<L?62:k<2*L?48:74)}%)`}   // colori diversi per categorie diverse
  let h=0;for(const c of String(name))h=(h*31+c.charCodeAt(0))>>>0;return `hsl(${HUES[h%HUES.length]} 62% ${lt?40:62}%)`}
function lightUi(){const t=document.documentElement.dataset.theme;return t?t==='light':!matchMedia('(prefers-color-scheme:dark)').matches}

// ---------- Stato ----------
/* Forma dei dati:
   expenses  [{id,date,amount,category,note,u,rec?}]  u = ultima modifica (ms), rec = regola ricorrente di origine
   incomes   [{id,date,amount,note,u}]
   recurring [{id,day,amount,category,note,start,end,u}]
   salary {YYYY-MM:n} · budgets {categoria:n} · payslips {YYYY-MM:{name,size,addedAt,fid}}
   stamps {"mappa:chiave":ms}  quando è cambiata una voce delle mappe (serve a unire i dispositivi)
   tomb {id:ms}                 elementi eliminati (per propagare le eliminazioni)
   meta {lastBackupAt,lastChangeAt,okIds} */
const T0=new Date();
let state, y=T0.getFullYear(), m=T0.getMonth()+1, sel=todayStr(), lastDay=sel, year=y, pdfKey=null, addKind='exp', editingRec=null;
let byDate=new Map(), incByDate=new Map();
let local=readJSON(LOCAL_KEY)||{};
let sync=readJSON(SYNC_KEY);
/* R2-4: «Rinnova la cifratura» interrotto (app chiusa o ricaricata a metà): il collegamento salvato puntava già al cloud NUOVO
   mentre il vecchio esisteva ancora e gli altri dispositivi continuavano a usarlo, senza alcun errore (dati divisi in due cloud).
   Ora si torna al collegamento di prima (vecchio cloud intatto: «non è cambiato nulla») e il cloud nuovo a metà si elimina. */
let renewLeft=null;
if(sync&&sync.renewOld&&typeof sync.renewOld==='object'&&sync.renewOld.gistId){renewLeft={ids:[sync.gistId,sync.pdfGistId].filter(x=>x&&x!==sync.renewOld.gistId&&x!==sync.renewOld.pdfGistId),token:sync.token};sync=sync.renewOld;writeJSON(SYNC_KEY,sync)}

const LIST_KEYS=['loans','expenses','incomes','recurring','goals','goalMoves','groups','accounts','transfers','debts','docs'];   // elenchi con id: il ripristino di un backup li sostituisce anche sugli altri dispositivi (mutui compresi)
const KNOWN_KEYS=['loans','expenses','incomes','recurring','goals','goalMoves','groups','accounts','transfers','debts','docs','catGroup','cats','salary','budgets','payslips','prefs','catStyle','stamps','tomb','meta','schema','okIds'];
const HEX_RE=/^#[0-9a-f]{6}$/i;
const PREF_DEF={accent:'',hero:'glass',radius:'m',icons:'emoji',photo:'normal',accent2:'',bg:'scene',card:'glass',font:'inter',logo:'happy',logoImg:'',title:'',subtitle:''};
/* 84: predefiniti cambiati (immagine e vetro). PREF_OLD è il valore di prima, per chi l'aveva scelto quando era il predefinito: gli stili pronti e
   «Ripristina» toglievano la voce e lasciavano solo la marca «prefs:…». Da qui in poi queste voci si scrivono sempre per esteso.
   Un dispositivo fermo alla 83 ignora 'scene' e 'glass' del riquadro in alto: mostra i vecchi, tiene la marca, non riscrive il cloud */
const PREF_OLD={bg:'plain',card:'shadow',hero:'gradient'};
const ANN_MAX=60;
// 81: controllo di UNA spesa annuale: una voce non valida si scarta da sola (prima spariva tutto l'elenco)
const ANN_OK=x=>!!x&&typeof x==='object'&&typeof x.id==='string'&&x.id.length<=40&&typeof x.name==='string'&&x.name.length<=40&&Number.isFinite(x.amount)&&x.amount>0&&x.amount<1e9&&Number.isInteger(x.month)&&x.month>=1&&x.month<=12&&typeof x.cat==='string'&&x.cat.length<=80&&/^\d{4}-(0[1-9]|1[0-2])$/.test(x.from)&&(x.start===undefined||/^\d{4}-(0[1-9]|1[0-2])$/.test(x.start))&&(x.lastId===undefined||(typeof x.lastId==='string'&&x.lastId.length<=80))&&(x.saved===undefined||(Number.isFinite(x.saved)&&x.saved>=0&&x.saved<1e9))&&(x.savedFor===undefined||/^\d{4}-(0[1-9]|1[0-2])$/.test(x.savedFor))&&(x.savedAt===undefined||/^\d{4}-(0[1-9]|1[0-2])$/.test(x.savedAt))&&(x.rin===undefined||(Number.isInteger(x.rin)&&x.rin>=1&&x.rin<=120))&&(x.stop===undefined||/^\d{4}-(0[1-9]|1[0-2])$/.test(x.stop))&&(x.was===undefined||(!!x.was&&typeof x.was==='object'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(x.was.to)&&ANN_OK({id:'',name:'',amount:1,cat:'',...x.was,was:undefined})))&&(x.len===undefined||(Number.isInteger(x.len)&&x.len>=1&&x.len<=120))&&(x.paid===undefined||/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(x.paid));
const PREF_OK={accent2:v=>v===''||HEX_RE.test(v),bg:v=>['scene','plain','tint','dots','grid'].includes(v),card:v=>['shadow','border','flat','glass'].includes(v),
  font:v=>['inter','system','rounded','serif'].includes(v),logo:v=>['happy','piggy','coin','wallet','growth','sprout','euro','img'].includes(v),
  logoImg:v=>v===''||(typeof v==='string'&&v.length<200000&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v)),
  title:v=>typeof v==='string'&&v.length<=24,subtitle:v=>typeof v==='string'&&v.length<=40,
  accent:v=>v===''||HEX_RE.test(v),hero:v=>['glass','gradient','solid','soft'].includes(v),radius:v=>['s','m','l'].includes(v),
  icons:v=>['emoji','initial'].includes(v),photo:v=>['low','normal','high'].includes(v),
  needCats:v=>Array.isArray(v)&&v.length<=500&&v.every(x=>typeof x==='string'&&x.length<=80),nsGoal:v=>Number.isInteger(v)&&v>=1&&v<=7,
  budSince:v=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length<=2000&&Object.values(v).every(x=>Number.isFinite(x)),
  closed:v=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length<=40&&Object.entries(v).every(([k,x])=>/^\d{4}-\d{2}$/.test(k)&&!!x&&typeof x==='object'),
  // 75: riporto del budget («c:categoria» / «g:id» → modo, limite in mesi di budget, mese da cui vale) e spese annuali con accantonamento
  carry:v=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length<=500&&Object.entries(v).every(([k,x])=>/^[cg]:/.test(k)&&k.length<=90&&!!x&&typeof x==='object'&&['a','as'].includes(x.m)&&Number.isInteger(x.cap)&&x.cap>=1&&x.cap<=12&&/^\d{4}-\d{2}$/.test(x.from)),
  annual:v=>Array.isArray(v)&&v.length<=ANN_MAX&&v.every(ANN_OK)};
const LOCAL_DEF={theme:'auto',scale:'1',density:'comfort',motion:'on',nav:'labels',start:'dash',keys:'off'};
/* Valore effettivo di una voce di Aspetto: la scelta; altrimenti il predefinito. Per sfondo, riquadri e riquadro in alto:
   «mai scelto» = né voce né marca → aspetto nuovo; marca senza voce → PREF_OLD. I due vetri accompagnano l'immagine: con un altro sfondo scelto a mano restano i vecchi */
const pref=k=>state?.prefs?.[k]||(k in PREF_OLD&&(state?.stamps?.['prefs:'+k]||(k!=='bg'&&pref('bg')!=='scene'))?PREF_OLD[k]:PREF_DEF[k]);
const lpref=k=>local[k]||LOCAL_DEF[k];
/* Nome di categoria accettabile nei dati: al massimo 80 caratteri, non vuoto o fatto di soli spazi, non «__proto__»
   (si usa in normalize e in adoptCats, così una categoria riadottata ha sempre lo stesso nome che avrà dopo la ricarica) */
function cleanCat(c){const s=String(c??'').slice(0,80);return s.trim()&&s!=='__proto__'?s:'Altro'}
function normalize(src){
  const s=src&&typeof src==='object'?{...src}:{};
  const num=v=>Number.isFinite(+v)?+v:0;
  const fin=v=>{v=+v;return Number.isFinite(v)&&Math.abs(v)<1e13?v:NaN};   // R7: «1e309», 400 cifre, Infinity → scartati (prima passavano come ∞ e diventavano null in backup e sincronizzazione)
  const seen=new Set();
  /* R2-2: id mancante o ripetuto → id nuovo DETERMINISTICO (stesso risultato a ogni apertura e su ogni dispositivo):
     con un id a caso ogni caricamento creava un id diverso e, unendo due dispositivi, la stessa spesa compariva due o tre volte */
  const uid=(id,x)=>{id=String(id??'');if(!id){try{id='n'+fp(JSON.stringify(x))}catch{id='n0'}}
    if(seen.has(id)){let k=1;while(seen.has(id+'-d'+k))k++;id+='-d'+k}seen.add(id);return id};
  const list=(arr,fn)=>(Array.isArray(arr)?arr:[]).filter(x=>x&&typeof x==='object').map(fn).filter(Boolean);
  const receipt=r=>r&&typeof r==='object'&&/^img_[\w-]+$/.test(r.fid)
    ?{receipt:{fid:r.fid,size:num(r.size),...(r.pdf?{pdf:1}:{}),...(typeof r.data==='string'&&(r.data.startsWith('data:image/')||r.data.startsWith('data:application/pdf'))?{data:r.data}:{})}}:{};
  // "...rest" conserva i campi aggiunti da versioni future dell'app: una versione vecchia non li cancella
  // etichetta (evento), conto di pagamento e divisione con altri: facoltativi
  const extras=({tag,acc,split})=>({...(tag&&String(tag).trim()?{tag:String(tag).replace(/\s+/g,' ').trim().slice(0,30).trim()}:{}),
    ...(acc&&/^[\w-]{1,60}$/.test(acc)?{acc}:{}),
    ...(split&&typeof split==='object'&&String(split.person||'').trim()&&fin(split.total)>0?{split:{person:String(split.person).trim().slice(0,30).trim(),total:round2(+split.total),paid:split.paid==='them'?'them':'me'}}:{})});
  // backup vecchi o scritti a mano: «2019-3-5», «05/03/2019», «2019-03-05T10:00», «12,50»
  const fixD=d=>{d=String(d??'').trim();let m;if(DATE_RE.test(d))return d;
    if((m=d.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})(?:[T ].*)?$/)))return `${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`;
    if((m=d.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/)))return `${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;return d};
  const fixA=v=>typeof v==='string'?parseNum(v):v==null?NaN:v;   // importo mancante: la riga si scarta, non diventa una spesa da 0 €
  for(const k of['expenses','incomes'])if(Array.isArray(s[k])&&s[k].some(e=>e&&(typeof e.amount==='string'||e.amount==null||!DATE_RE.test(e.date))))s[k]=s[k].map(e=>e&&typeof e==='object'?{...e,date:fixD(e.date),amount:fixA(e.amount)}:e);
  if(s.salary&&typeof s.salary==='object'&&Object.keys(s.salary).some(k=>!YM_RE.test(k)||typeof s.salary[k]==='string'))s.salary=Object.fromEntries(Object.entries(s.salary).map(([k,v])=>[k.replace(/^(\d{4})-(\d)$/,'$1-0$2'),fixA(v)]));
  // C77: anche negli altri elenchi un importo scritto come testo all'italiana («12,50», «1.000,00») si legge, invece di far sparire la voce
  for(const[k,fs]of[['recurring',['amount']],['debts',['amount']],['transfers',['amount']],['goals',['target']],['goalMoves',['amount']],['loans',['P','fee','bank']],['accounts',['initial']],['groups',['budget']]])
    if(Array.isArray(s[k])&&s[k].some(x=>x&&fs.some(f=>typeof x[f]==='string'&&!Number.isFinite(+x[f]))))s[k]=s[k].map(x=>{if(!x||typeof x!=='object')return x;const y={...x};for(const f of fs)if(typeof y[f]==='string'&&!Number.isFinite(+y[f]))y[f]=parseNum(y[f]);return y});
  if(s.budgets&&typeof s.budgets==='object'&&Object.values(s.budgets).some(v=>typeof v==='string'&&!Number.isFinite(+v)))s.budgets=Object.fromEntries(Object.entries(s.budgets).map(([k,v])=>[k,typeof v==='string'&&!Number.isFinite(+v)?parseNum(v):v]));
  const expenses=list(s.expenses,({rec,receipt:rc,tag,acc,split,...e})=>DATE_RE.test(e.date)&&Number.isFinite(fin(e.amount))
    ?{...e,id:uid(e.id,e),date:fixDay(e.date),amount:round2(+e.amount),category:cleanCat(e.category),note:String(e.note||'').slice(0,2000),u:num(e.u),
      ...(rec?{rec:String(rec)}:{}),...receipt(rc),...extras({tag,acc,split})}:null);
  const incomes=list(s.incomes,({tag,acc,split,...e})=>DATE_RE.test(e.date)&&fin(e.amount)>0
    ?{...e,id:uid(e.id,e),date:fixDay(e.date),amount:round2(+e.amount),note:String(e.note||''),u:num(e.u),...extras({tag,acc})}:null);
  const accounts=list(s.accounts,a=>String(a.name||'').trim()
    ?{...a,id:uid(a.id,a),name:String(a.name).replace(/\s+/g,' ').trim().slice(0,30).trim(),icon:String(a.icon||'').slice(0,8),
      initial:Number.isFinite(fin(a.initial))?round2(+a.initial):0,since:DATE_RE.test(a.since)?a.since:'2000-01-01',order:Number.isFinite(+a.order)?+a.order:0,u:num(a.u)}:null);
  const transfers=list(s.transfers,t=>DATE_RE.test(t.date)&&fin(t.amount)>0&&t.from&&t.to&&t.from!==t.to
    ?{...t,id:uid(t.id,t),date:t.date,amount:round2(+t.amount),from:String(t.from),to:String(t.to),note:String(t.note||'').slice(0,80),u:num(t.u)}:null);
  const debts=list(s.debts,d=>DATE_RE.test(d.date)&&fin(d.amount)>0&&String(d.person||'').trim()
    ?{...d,id:uid(d.id,d),date:d.date,amount:round2(+d.amount),person:String(d.person).replace(/\s+/g,' ').trim().slice(0,30).trim(),dir:d.dir==='me'?'me':'they',
      note:String(d.note||'').slice(0,80),acc:d.acc?String(d.acc):'',exp:d.exp?String(d.exp):'',settled:DATE_RE.test(d.settled)?d.settled:'',settleAcc:d.settleAcc?String(d.settleAcc):'',u:num(d.u)}:null);
  const docFile=f=>f&&typeof f==='object'&&/^pdf_[\w-]+$/.test(f.fid)?{file:{fid:f.fid,size:num(f.size),name:String(f.name||'documento').slice(0,80),
    mime:/^(application\/pdf|image\/(jpeg|png|webp))$/.test(f.mime)?f.mime:'application/pdf',...(typeof f.data==='string'&&f.data.startsWith('data:')?{data:f.data}:{})}}:{};
  const docs=list(s.docs,({file,...d})=>String(d.title||'').trim()
    ?{...d,id:uid(d.id,d),title:String(d.title).replace(/\s+/g,' ').trim().slice(0,60).trim(),type:DOC_T[d.type]?d.type:'altro',date:DATE_RE.test(d.date)?d.date:'',
      expiry:DATE_RE.test(d.expiry)?d.expiry:'',exp:d.exp?String(d.exp):'',note:String(d.note||'').slice(0,200),u:num(d.u),...docFile(file)}:null);
  const recurring=list(s.recurring,r=>fin(r.amount)>0&&YM_RE.test(r.start)
    ?{...r,id:uid(r.id,r),day:Math.min(31,Math.max(1,parseInt(r.day)||1)),amount:round2(+r.amount),category:cleanCat(r.category),
      note:String(r.note||''),start:r.start,end:YM_RE.test(r.end)?r.end:'',u:num(r.u)}:null);
  // mutui e prestiti: dati del contratto + anticipi e cambi di tasso (k = numero della rata)
  const lTan=v=>Math.min(30,Math.max(0,Math.round((+v||0)*1000)/1000));
  const loans=list(s.loans,l=>fin(l.P)>0&&+l.n>=1&&DATE_RE.test(l.start)
    ?{...l,id:uid(l.id,l),name:String(l.name||'').replace(/\s+/g,' ').trim().slice(0,40).trim()||'Mutuo',icon:String(l.icon||'').slice(0,8),
      P:round2(+l.P),tan:lTan(l.tan),n:Math.min(600,Math.max(1,Math.round(+l.n))),start:l.start,fee:fin(l.fee)>0?Math.min(100,round2(+l.fee)):0,bank:fin(l.bank)>0?round2(+l.bank):0,
      ev:(Array.isArray(l.ev)?l.ev:[]).filter(e=>e&&+e.k>=1&&(e.t==='extra'?fin(e.amount)>0:e.t==='tasso'?Number.isFinite(+e.tan):e.t==='saldo'&&e.res!==''&&e.res!=null&&Number.isFinite(fin(e.res))&&+e.res>=0)).slice(0,80)
        .map(e=>e.t==='extra'?{t:'extra',k:Math.round(+e.k),amount:round2(+e.amount),mode:e.mode==='durata'?'durata':'rata'}
          :e.t==='tasso'?{t:'tasso',k:Math.round(+e.k),tan:lTan(e.tan)}:{t:'saldo',k:Math.round(+e.k),res:round2(+e.res)}),
      u:num(l.u)}:null);
  const goals=list(s.goals,g=>String(g.name||'').trim()&&fin(g.target)>0
    ?{...g,id:uid(g.id,g),name:String(g.name).trim().slice(0,40).trim(),target:round2(+g.target),deadline:YM_RE.test(g.deadline)?g.deadline:'',u:num(g.u)}:null);
  const goalMoves=list(s.goalMoves,mv=>DATE_RE.test(mv.date)&&Number.isFinite(fin(mv.amount))&&+mv.amount&&mv.goal
    ?{...mv,id:uid(mv.id,mv),goal:String(mv.goal),date:mv.date,amount:round2(+mv.amount),note:String(mv.note||''),u:num(mv.u)}:null);
  const groups=list(s.groups,g=>String(g.name||'').trim()
    ?{...g,id:uid(g.id,g),name:String(g.name).trim().slice(0,30).trim(),icon:String(g.icon||'').slice(0,8),color:HEX_RE.test(g.color)?g.color:'',
      budget:fin(g.budget)>0?round2(+g.budget):0,order:Number.isFinite(+g.order)?+g.order:0,u:num(g.u)}:null);
  const catGroup=Object.create(null);
  if(s.catGroup&&typeof s.catGroup==='object')for(const[k,v]of Object.entries(s.catGroup))if(k&&typeof v==='string'&&/^[\w-]{1,60}$/.test(v))catGroup[k]=v;
  const posMap=(o,keyOk)=>{const r=Object.create(null);if(o&&typeof o==='object')for(const[k,v]of Object.entries(o))if(keyOk(k)&&fin(v)>0)r[k]=round2(+v);return r};
  const numMap=o=>{const r={};if(o&&typeof o==='object')for(const[k,v]of Object.entries(o))if(Number.isFinite(+v))r[k]=+v;return r};
  const salary=posMap(s.salary,k=>YM_RE.test(k)), budgets=posMap(s.budgets,k=>!!k);
  const payslips={};
  if(s.payslips&&typeof s.payslips==='object')
    for(const[k,p]of Object.entries(s.payslips)){
      if(!YM_RE.test(k)||!p||typeof p!=='object')continue;
      const fid=/^pdf_[\w-]+$/.test(p.fid)?p.fid:`pdf_${k}_${Date.parse(p.addedAt)||0}`; // deterministico per i dati vecchi
      const{data,...rest}=p;
      payslips[k]={...rest,name:String(p.name||'cedolino.pdf'),size:num(p.size),addedAt:String(p.addedAt||''),fid,
        ...(typeof data==='string'&&data.startsWith('data:')?{data}:{})};
    }
  // Le categorie predefinite si aggiungono solo ai dati nuovi: così quelle eliminate non ricompaiono
  const cats=[...new Set([...(Array.isArray(s.cats)?s.cats.map(String):INIT_CATS),
    ...expenses.map(e=>e.category),...recurring.map(r=>r.category),...Object.keys(budgets)])].filter(c=>c&&cleanCat(c)===c);   // niente nomi vuoti, di soli spazi, oltre 80 caratteri o «__proto__»
  const meta=s.meta&&typeof s.meta==='object'?{...s.meta}:{};
  meta.okIds=Array.isArray(meta.okIds)?meta.okIds.map(String):[];
  const prefs={};
  if(s.prefs&&typeof s.prefs==='object')for(const[k,v]of Object.entries(s.prefs)){if(PREF_OK[k]?.(v))prefs[k]=v;else if(k==='annual'&&Array.isArray(v)){const L=v.filter(ANN_OK).slice(0,500);if(L.length)prefs.annual=L}}   // 81: vedi ANN_OK
  const catStyle=Object.create(null);
  if(s.catStyle&&typeof s.catStyle==='object')for(const[k,v]of Object.entries(s.catStyle))
    if(v&&typeof v==='object')catStyle[k]={c:HEX_RE.test(v.c)?v.c:'',i:String(v.i||'').slice(0,8)};
  const extra={};for(const[k,v]of Object.entries(s))if(!KNOWN_KEYS.includes(k))extra[k]=v;   // sezioni aggiunte da versioni future
  return dedupeGroups({...extra,loans,expenses,incomes,recurring,goals,goalMoves,groups,accounts,transfers,debts,docs,catGroup,cats,salary,budgets,payslips,prefs,catStyle,stamps:numMap(s.stamps),tomb:numMap(s.tomb),meta});
}

/* 81: un timbro per ogni spesa annuale («annual:<id>», anche per quelle eliminate), oltre a quello dell'elenco: vedi mergeParts.
   82: lo stesso per le altre preferenze fatte di più voci (riporto, spese necessarie, date dei budget, mesi chiusi) */
const PREF_PARTS=['annual','carry','needCats','budSince','closed'];
const prefEnts=(k,v)=>!v?[]:k==='annual'?v.map(a=>[a.id,a]):k==='needCats'?v.map(c=>[c,c]):Object.entries(v);
function prefSet(k,v,was=state.prefs[k]){   // was: le voci che valevano prima
  const old=new Map(prefEnts(k,was));
  for(const[id,x]of prefEnts(k,v)){const same=old.has(id)&&stable(old.get(id))===stable(x);old.delete(id);if(!same)stamp(k,id)}
  for(const id of old.keys())stamp(k,id);
  state.prefs[k]=v;stamp('prefs',k);
}
const annSet=L=>prefSet('annual',L);
const stamp=(map,k)=>{const K=map+':'+k;state.stamps[K]=Math.max(now(),(+state.stamps[K]||0)+1)};   // R2-3: sempre dopo la marca precedente
/* quando è cambiata la cifra di un budget (id «g:…» o «c:…»): serve ai consigli di fine mese per non giudicare
   un budget appena cambiato con i mesi in cui valeva un'altra cifra. Sta nelle preferenze, quindi passa con la sincronizzazione e il backup */
function markBud(id){const o={},lim=Date.now()-400*864e5;for(const[k,v]of Object.entries(state.prefs.budSince||{}))if(v>lim)o[k]=v;o[id]=now();prefSet('budSince',o)}
const budSince=id=>{const o=state.prefs&&state.prefs.budSince;return o&&Object.prototype.hasOwnProperty.call(o,id)?+o[id]||0:0};
const tombstone=(id,x)=>{state.tomb[id]=x?nowFor(x):now()};   // R2-3: con la voce eliminata, la lapide è sempre più recente della voce

/* 86: «Annulla» campo per campo: o = com'era prima dell'azione, p = com'era subito dopo. Torna indietro solo ciò che l'azione ha
   cambiato; quello che un altro dispositivo o un'altra scheda ha toccato nel frattempo resta (prima la voce intera tornava com'era) */
const undoRec=(e,o,p)=>{let ch=false;for(const k of new Set([...Object.keys(o),...Object.keys(p)]))if(k!=='u'&&k!=='id'&&stable(o[k])!==stable(p[k])&&stable(e[k])===stable(p[k])){ch=true;if(o[k]===undefined)delete e[k];else e[k]=structuredClone(o[k])}
  if(ch)e.u=nowFor(e);return ch};

// ---------- Persistenza locale ----------
/* I dati stanno in IndexedDB (molto più capiente e veloce di localStorage, che ha un limite di ~5 MB).
   Le modifiche ravvicinate vengono raggruppate in un solo salvataggio; alla chiusura si salva subito. */
let storageMode='idb', saveTimer=0, savePending=false;
const bc=typeof BroadcastChannel!=='undefined'?new BroadcastChannel(DB_NAME):null;
function persistLocal(){
  idxValid=false;savePending=true;
  clearTimeout(saveTimer);saveTimer=setTimeout(flushSave,150);
  return true;
}
/* Salvataggio. Più schede aperte: ognuna segna in REV_KEY quando ha salvato; prima di scrivere, se un'altra scheda
   ha salvato nel frattempo, si rilegge l'archivio e si UNISCE (mai sovrascrivere). Il lucchetto del browser
   (navigator.locks) fa scrivere una scheda alla volta. Se il salvataggio fallisce si riprova, senza perdere nulla. */
const REV_KEY=KEY+'_rev';let myRev=null,saving=false,saveFail=0;
const readRev=()=>{try{return localStorage.getItem(REV_KEY)}catch{return null}};
const withSaveLock=fn=>navigator.locks?.request?navigator.locks.request('bf-save-'+KEY,fn):fn();
async function flushSave(){
  clearTimeout(saveTimer);
  if(!savePending)return;
  if(saving){clearTimeout(flushSave.t);flushSave.t=setTimeout(flushSave,120);return}   // uno alla volta
  savePending=false;saving=true;
  try{await withSaveLock(async()=>{
    if(storageMode==='idb'){
      try{
        const rv=readRev();
        if(rv&&myRev&&rv!==myRev){const o=await idb.kv.get('state');if(o&&typeof o==='object'){state=normalize(mergeStates(state,normalize(o)));idxValid=false;setTimeout(()=>{try{render()}catch{}},0)}}
        // copia di riserva (anche di un'altra scheda): si UNISCE prima di cancellarla, mai buttata
        let lsRaw=null;try{lsRaw=localStorage.getItem(KEY)}catch{}
        {let lsc=null;try{lsc=lsRaw&&JSON.parse(lsRaw)}catch{}if(lsc&&typeof lsc==='object'){state=normalize(mergeStates(state,normalize(lsc)));idxValid=false}}
        await idb.kv.put('state',state);
        myRev=Date.now().toString(36)+Math.random().toString(36).slice(2,6);try{localStorage.setItem(REV_KEY,myRev)}catch{}
        // R2-1: la copia d'emergenza si toglie solo se nel frattempo non ci sono modifiche nuove (altrimenti è l'unica copia di quelle)
        if(!savePending)clearEmergency();
        // R2-6: si toglie la copia di riserva solo se è quella appena unita (un'altra scheda può averne scritta una nuova nel frattempo)
        try{const cur=localStorage.getItem(KEY);if(cur!==null&&cur===lsRaw)localStorage.removeItem(KEY)}catch{}
        saveFail=0;flushSave.lsWarned=0;setUnsaved(false);bc?.postMessage('saved');return;
      }catch(err){logError(err,'salvataggio archivio');if(!flushSave.warned){flushSave.warned=1;toast('L\u2019archivio del browser non ha salvato: uso una copia di riserva. Fai un backup appena puoi.')}}
      // l'archivio principale resta IndexedDB: al prossimo salvataggio si riprova; intanto c'è la copia di riserva
    }
    try{localStorage.setItem(KEY,JSON.stringify(state));setUnsaved(false);bc?.postMessage('saved');if(storageMode==='idb'){savePending=true;retrySave()}}   // riprova anche IndexedDB più tardi
    catch(err){savePending=true;retrySave();setUnsaved(true);   // niente è andato perso: resta da salvare e si riprova
      // avviso bloccante al primo errore anche della copia di riserva, qualunque sia il numero di tentativi
      if(!flushSave.lsWarned){flushSave.lsWarned=1;alert('Impossibile salvare: lo spazio del browser è esaurito. Libera spazio dalla scheda Impostazioni → Spazio e allegati, oppure esporta un backup.\n\nRiprovo da solo: non chiudere l\u2019app finché non sparisce l\u2019avviso.\n\nDettaglio: '+err.message)}}
  })}finally{saving=false}
}
function retrySave(){saveFail++;clearTimeout(retrySave.t);retrySave.t=setTimeout(flushSave,Math.min(60000,2000*2**Math.min(saveFail,5)))}
/* Salvataggio d'emergenza: se l'app viene chiusa, ricaricata o messa in background prima che il salvataggio
   (asincrono) sia finito, una copia viene scritta subito e in modo sincrono; alla riapertura si recupera. */
// una copia per scheda: il salvataggio di un'altra scheda non cancella quella di questa (vedi loadState: si uniscono tutte)
const EMERG_PFX=KEY+'_pending', EMERG_KEY=EMERG_PFX+'_'+Math.random().toString(36).slice(2,8);
const emergKeys=()=>{const r=[];try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&(k===EMERG_PFX||k.startsWith(EMERG_PFX+'_')))r.push(k)}}catch{}return r};
function emergencySave(){
  if(!(savePending||saving)||!state)return;   // R2-1: anche a salvataggio IN CORSO (la scrittura in IndexedDB può non finire se la scheda viene chiusa)
  try{localStorage.setItem(EMERG_KEY,JSON.stringify(state))}catch(err){setUnsaved(true);logError(err,'copia d\u2019emergenza')}
  flushSave();
}
// Banner rosso fisso finché un salvataggio non riesce (spazio esaurito): le modifiche non vanno perse in silenzio
function setUnsaved(on){
  const b=$('unsavedBar');if(!b||b.hidden===!on)return;
  b.hidden=!on;
}
// Copia dei dati prima di una sostituzione (importazione, azzeramento): ripristinabile per 7 giorni
async function keepPreReplace(){try{const snap={at:Date.now(),state:structuredClone(state)};if(storageMode==='idb')await idb.kv.put('preReplace',snap);else localStorage.setItem(KEY+'_pre',JSON.stringify(snap));return true}catch(err){logError(err,'copia prima di sostituire');return false}}
// Prima di sostituire i dati: se la copia di sicurezza non riesce si dice, e si propone un backup su file (oppure ci si ferma)
async function safePreReplace(){
  if(await keepPreReplace())return true;
  if(!confirm('Non riesco a salvare la copia di sicurezza dei dati attuali (spazio pieno?), quindi non potrai tornare indietro dall\u2019app.\n\nOK = scarico prima un backup su file e poi continuo\nAnnulla = mi fermo, non cambia nulla'))return false;
  await downloadJson();return true;
}
async function getPreReplace(){try{const s=storageMode==='idb'?await idb.kv.get('preReplace'):JSON.parse(localStorage.getItem(KEY+'_pre')||'null');return s&&s.state&&Date.now()-s.at<7*864e5?s:null}catch{return null}}
async function restorePreReplace(){const s=await getPreReplace();if(!s)return toast('Nessuna copia recente da ripristinare');
  if(!confirm('Ripristinare i dati com\u2019erano il '+new Date(s.at).toLocaleString('it-IT')+'? Le modifiche fatte dopo andranno perse.'))return;
  if(!await safePreReplace())return;replaceAll(s.state);persist();render();toast('Dati ripristinati')}
function clearEmergency(){try{localStorage.removeItem(EMERG_KEY)}catch{}}
function persist(){
  state.meta.lastChangeAt=new Date().toISOString();
  markDirty();
  const ok=persistLocal();scheduleSync();return ok;
}
function save(){persist();render();remSoon()}
// Le "lapidi" delle cose eliminate servono alla sincronizzazione: dopo 400 giorni non servono più
function pruneTombs(){
  const limit=Date.now()-400*864e5;
  // le lapidi dei mesi saltati di una ricorrente («r_<regola>_<mese>») restano finché la regola esiste:
  // senza, dopo 400 giorni applyRecurring ricreerebbe la spesa eliminata (e i totali di quel mese cambierebbero da soli)
  const rules=new Set(state.recurring.map(r=>r.id));
  for(const[k,v]of Object.entries(state.tomb))if(v<limit&&!(k.startsWith('r_')&&rules.has(k.slice(2,-8))))delete state.tomb[k];
}
async function loadState(){
  let saved=null;myRev=readRev();
  try{saved=await idb.kv.get('state')}
  catch(err){
    // archivio lento o bloccato: NON si ripiega sui dati di esempio (sembrerebbe che i tuoi dati siano spariti),
    // si mostra "Riprova". Si passa a localStorage solo se IndexedDB manca davvero o è vietato dal browser.
    if(typeof indexedDB!=='undefined'&&/non risponde/.test(err?.message||''))throw new Error('L\u2019archivio del browser non risponde. Chiudi le altre schede di Budget Flow e premi Riprova.');
    storageMode='ls';
  }
  {const ls=readJSON(KEY);   // copia di riserva (salvataggio non riuscito): si UNISCE all'archivio, non lo sostituisce
    if(ls&&saved&&typeof ls==='object'&&typeof saved==='object'){saved=mergeStates(normalize(saved),normalize(ls));if(storageMode==='idb'){try{await idb.kv.put('state',saved);localStorage.removeItem(KEY)}catch{}}}}
  if(!saved){
    const ls=readJSON(KEY);   // dati delle versioni precedenti: vengono spostati in IndexedDB
    if(ls){
      saved=ls;
      if(storageMode==='idb'){try{await idb.kv.put('state',ls);localStorage.removeItem(KEY)}catch{storageMode='ls'}}
    }
  }
  // copie d'emergenza (una per scheda, più quella delle versioni precedenti): si UNISCONO all'archivio, mai al suo posto
  const ems=emergKeys().map(k=>[k,readJSON(k)]).filter(([,v])=>v&&typeof v==='object');
  let recovered=false;
  state=normalize(saved&&typeof saved==='object'?saved:ems.length?{}:{expenses:PROFILE.id==='p0'?demoExpenses():[]});
  for(const[,em]of ems){state=mergeStates(state,normalize(em));recovered=true}
  pruneTombs();idxValid=false;
  // vecchie spese di esempio (vedi OLD_DEMO): se l'archivio contiene solo quelle, le sostituisce con quelle inventate
  const E=state.expenses;
  if(E.length&&!state.incomes.length&&!Object.keys(state.salary).length&&E.every(e=>/^e\d+$/.test(e.id)&&OLD_DEMO.has(fp(`${e.date}|${e.amount}|${e.note}`)))){
    for(const e of E)state.tomb[e.id]=now();
    state.expenses=demoExpenses().map(e=>({...e,id:'d'+e.id,u:now()}));
    state.meta.lastChangeAt=new Date().toISOString();savePending=true;await flushSave();
  }
  if(recovered){savePending=true;await flushSave();if(!savePending&&!saveFail)for(const[k]of ems)try{localStorage.removeItem(k)}catch{}}
}
// Sostituisce tutti i dati (import, reset) in modo che anche gli altri dispositivi recepiscano la sostituzione
function replaceAll(src){
  const imp=normalize(src), t=now(), up=(...v)=>Math.max(t,...v.map(x=>(+x||0)+1));   // 82: anche dopo un orario «nel futuro» (orologio sbagliato): prima gli altri dispositivi rimettevano i dati di prima
  for(const k of LIST_KEYS){
    const ids=new Set(imp[k].map(x=>x.id)),old=new Map(state[k].map(x=>[x.id,x.u]));
    for(const x of state[k])if(!ids.has(x.id))imp.tomb[x.id]=up(x.u);
    imp[k].forEach(x=>x.u=up(old.get(x.id),state.tomb[x.id],imp.tomb[x.id]));
  }
  for(const k of['salary','budgets','payslips','prefs','catStyle','catGroup'])
    for(const key of new Set([...Object.keys(state[k]),...Object.keys(imp[k])]))imp.stamps[k+':'+key]=up(state.stamps[k+':'+key]);
  // 81: spese annuali (82: e le altre preferenze a voci): quelle di prima, quelle del backup e quelle già eliminate
  for(const k of PREF_PARTS)for(const[id]of[...prefEnts(k,state.prefs[k]),...prefEnts(k,imp.prefs[k])])imp.stamps[k+':'+id]=up(state.stamps[k+':'+id]);
  for(const K of Object.keys(state.stamps))if(PREF_PARTS.includes(K.slice(0,K.indexOf(':'))))imp.stamps[K]=up(state.stamps[K]);
  // le categorie del backup ricevono il timbro: senza, una lapide più vecchia le farebbe sparire alla prima sincronizzazione
  for(const c of imp.cats)imp.stamps['cats:'+c]=up(state.stamps['cats:'+c],state.tomb['cat:'+c]);
  for(const[id,v]of Object.entries(state.tomb))if(!(id in imp.tomb))imp.tomb[id]=v;
  imp.meta={...state.meta,okIds:imp.meta.okIds};
  state=imp;idxValid=false;
  annMigrate();   // 81: anche le spese annuali di un backup vecchio (prima si convertivano solo riaprendo l'app)
  if(sync){sync.pdfDirty=true;writeJSON(SYNC_KEY,sync)}
}

// ---------- Archivio cedolini (IndexedDB: molto più capiente di localStorage) ----------
const idb=(()=>{
  let p;
  const open=()=>p??=new Promise((res,rej)=>{
    const r=indexedDB.open(DB_NAME,2);
    r.onupgradeneeded=()=>{const db=r.result;for(const n of['pdf','kv'])if(!db.objectStoreNames.contains(n))db.createObjectStore(n)};
    r.onsuccess=()=>{const db=r.result;db.onversionchange=()=>db.close();res(db)};
    r.onerror=()=>{p=null;rej(r.error)};
    r.onblocked=()=>toast('Chiudi le altre schede di Budget Flow per completare l\u2019aggiornamento');
  });
  // ogni operazione ha un tempo massimo: se l'archivio non risponde l'app non resta bloccata in attesa
  const within=(pr,ms,what)=>Promise.race([pr,new Promise((_,rej)=>setTimeout(()=>rej(new Error('L\u2019archivio del browser non risponde ('+what+')')),ms))]);
  const tx=async(store,mode,fn)=>{
    const db=await within(open(),10000,'apertura');
    return within(new Promise((res,rej)=>{const t=db.transaction(store,mode),req=fn(t.objectStore(store));
      t.oncomplete=()=>res(req.result);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)}),15000,mode==='readonly'?'lettura':'scrittura');
  };
  const api=store=>({get:k=>tx(store,'readonly',s=>s.get(k)),put:(k,v)=>tx(store,'readwrite',s=>s.put(v,k)),
    del:k=>tx(store,'readwrite',s=>s.delete(k)),keys:()=>tx(store,'readonly',s=>s.getAllKeys())});
  return{...api('pdf'),kv:api('kv')};
})();
async function pdfData(p){return p.data||await idb.get(p.fid).catch(()=>null)}
// Tutti gli allegati (cedolini e foto degli scontrini): {fid, data?}
const attachments=()=>[...Object.values(state.payslips),...state.expenses.filter(e=>e.receipt).map(e=>e.receipt),...state.docs.filter(d=>d.file).map(d=>d.file)];
// Allegati della copia «Ripristina i dati di prima» (7 giorni): non si cancellano finché la copia esiste
async function preReplaceFids(){
  const S=(await getPreReplace())?.state;if(!S||typeof S!=='object')return new Set();
  const f=x=>x&&typeof x==='object'&&x.fid?[x.fid]:[];
  return new Set([...Object.values(S.payslips||{}).flatMap(f),...(S.expenses||[]).flatMap(e=>f(e?.receipt)),...(S.docs||[]).flatMap(d=>f(d?.file))]);
}
// Sposta i PDF dai dati (localStorage) a IndexedDB e cancella quelli non più usati
async function migratePdfs(){
  let moved=false;
  for(const p of attachments()){
    if(!p.data)continue;
    try{await idb.put(p.fid,p.data);delete p.data;moved=true}catch{/* IndexedDB non disponibile: il PDF resta nei dati */}
  }
  if(moved)persistLocal();
  try{
    const used=new Set([...attachments().map(p=>p.fid),...await preReplaceFids()]);
    // 81: quelle dell'ultima ora restano: un'altra scheda può averla appena messa e non aver ancora salvato la spesa (il nome finisce con l'ora)
    for(const k of await idb.keys())if(!used.has(k)&&!(Math.abs(Date.now()-String(k).split('_').pop())<36e5))await idb.del(k);
  }catch{}
}

// ---------- Query ----------
let idxN='',idxValid=false, monthExp=new Map(), monthInc=new Map(), catCount=new Map();
// id delle spese nate da una ricorrente («r_<regola>_<mese>»), anche se poi spostate in un altro mese (es. affitto pagato in anticipo)
let recIds=new Set();
let healthMemo=null,nsMemo=null,stripTyp=null,suspMemo=null,recMemo=null;   // calcoli della Dashboard: si rifanno quando cambiano i dati
function buildIndex(){
  byDate=new Map();incByDate=new Map();monthExp=new Map();monthInc=new Map();catCount=new Map();recIds=new Set();
  const add=(map,e,i)=>{let d=map.get(e.date);if(!d){d={total:0,items:[],pos:[]};map.set(e.date,d)}d.total+=e.amount;d.items.push(e);d.pos.push(i)};   // pos: posto nell'elenco (R5)
  const push=(map,k,e)=>{let a=map.get(k);if(!a)map.set(k,a=[]);a.push(e)};
  {let i=0;for(const e of state.expenses){add(byDate,e,i++);push(monthExp,e.date.slice(0,7),e);catCount.set(e.category,(catCount.get(e.category)||0)+1);if(e.id.startsWith('r_'))recIds.add(e.id)}}
  {let i=0;for(const e of state.incomes){add(incByDate,e,i++);push(monthInc,e.date.slice(0,7),e)}}
  idxValid=true;idxN=state.expenses.length+'/'+state.incomes.length;healthMemo=null;nsMemo=null;stripTyp=null;suspMemo=null;recMemo=null;
  // solo spese aggiunte in coda (aggiunta rapida): le parole imparate e il testo per le domande si aggiornano, senza rifare tutto
  if(idxAppend&&state.expenses.length===idxAppend.n+1&&state.expenses[idxAppend.n]?.id===idxAppend.id&&learnArr===state.expenses&&state.expenses.length>=learnN){if(askNotes!=null)for(let i=idxAppend.n;i<state.expenses.length;i++)askNotes+=' | '+nrmNote(state.expenses[i])}
  else{learnStale=true;if(learnIdx)learnLater();askNotes=null}
  idxAppend=null;hrGen++;fixedMemo=null;
  adoptCats();
}
/* Categorie usate da spese o ricorrenti ma assenti dall'elenco (spese vecchie, importate, arrivate dalla sincronizzazione):
   prima contavano nel loro gruppo nei grafici ma non comparivano tra le sottocategorie, quindi non si potevano spostare.
   Tornano nell'elenco ANCHE se hanno la lapide «cat:nome»: eliminare una categoria obbliga a spostarne le spese,
   quindi se dopo l'eliminazione qualcosa la usa ancora è arrivato da un altro dispositivo o da un backup, e quei soldi
   contano già nei totali: devono potersi vedere e spostare. È la stessa regola di normalize (ricarica) e di mergeStates.
   Una categoria eliminata e non più usata resta eliminata. */
function adoptCats(){
  const have=new Set(state.cats),add=[];
  // nomi non validi rimasti nei dati della sessione: si sistemano come farebbe normalize alla prossima apertura
  const fix=x=>{const c=cleanCat(x.category);if(c!==x.category){catCount.set(x.category,(catCount.get(x.category)||1)-1);x.category=c;catCount.set(c,(catCount.get(c)||0)+1)}};
  for(const[c,n]of[...catCount])if(n>0&&cleanCat(c)!==c)for(const e of state.expenses)if(e.category===c)fix(e);
  for(const r of state.recurring)if(cleanCat(r.category)!==r.category)r.category=cleanCat(r.category);
  const chk=c=>{if(typeof c==='string'&&!have.has(c)){have.add(c);add.push(c)}};
  for(const[c,n]of catCount)if(n>0)chk(c);
  for(const r of state.recurring)chk(r.category);
  if(!add.length)return;
  for(const c of add)stamp('cats',c);
  state.cats=[...state.cats,...add].sort((a,b)=>a.localeCompare(b,'it'));   // array nuovo: un ciclo in corso su state.cats non salta elementi
  adoptCats.n=(adoptCats.n||0)+add.length;
  // avviso una volta sola per ogni categoria ripresa (dopo il disegno: buildIndex gira durante il render)
  const L=add.slice(0,3).map(c=>`«${c}»`).join(', ')+(add.length>3?` e altre ${add.length-3}`:'');
  setTimeout(()=>toast(`${add.length===1?'Categoria tornata':'Categorie tornate'} nell’elenco: ${L}. Hanno ancora spese: puoi spostarle in Piani`,{label:'Piani',fn:()=>show('budget')}),0);
}
/* Spese fisse anche se inserite a mano ogni mese (mutuo, affitto, palestra…): una categoria è "fissa" se negli
   ultimi 3 mesi completi è stata pagata al massimo una volta al mese, in almeno 2 mesi, sempre con lo stesso
   importo (±10%). Così non viene trattata come una spesa di tutti i giorni nelle medie e nelle previsioni. */
let idxAppend=null,tipsLater=false;
let fixedMemo=null;
const FIXED_RX=/mutu|affitt|\brata|finanziam|prestit|assicuraz|abbonam|condomin|palestra|canone|retta|leasing|telefon|internet|fibra|bollo|pigione|spese fisse/i;
function fixedCats(){
  // viene chiamata per ogni spesa (isFixedExp): il controllo veloce usa solo Date.now(), senza creare date
  if(fixedMemo&&idxValid&&Date.now()<fixedMemo.until)return fixedMemo.map;
  const today=todayStr();
  if(!idxValid)buildIndex();
  const t=new Date(),per=Object.create(null),map=new Map(),AI=annIds();   // 79: il pagamento di una spesa annuale non fa nascere una spesa fissa del mese
  for(let k=1;k<=3;k++){const d=new Date(t.getFullYear(),t.getMonth()-k,1),arr=expMonth(d.getFullYear(),d.getMonth()+1);
    const c=Object.create(null);for(const e of arr)if(!e.rec&&!AI.has(e.id))(c[e.category]=c[e.category]||[]).push(e);
    for(const[cat,l]of Object.entries(c))(per[cat]=per[cat]||[]).push(l)}
  for(const[cat,ms]of Object.entries(per)){
    if(ms.length<2||ms.some(l=>l.length>1))continue;
    const v=ms.map(l=>l[0].amount).sort((a,b)=>a-b),med=v[v.length>>1];
    // nome da spesa fissa (mutuo, affitto, assicurazione…) e importo quasi uguale, oppure 3 mesi con importo identico e almeno 100 €
    const nm=cat+' '+(grpOf(cat)?.name||''),same=t=>v.every(x=>Math.abs(x-med)<=med*t);
    if(med>0&&((FIXED_RX.test(nm)&&same(.1))||(ms.length>=3&&med>=100&&same(.02)))){const days=ms.map(l=>+l[0].date.slice(8)).sort((a,b)=>a-b);map.set(cat,{amount:round2(med),day:days[days.length>>1]})}
  }
  // primi mesi d'uso (meno di 2 mesi di storia): una categoria col nome da spesa fissa (mutuo, affitto…) pagata
  // una sola volta al mese conta già come fissa, con l'ultimo importo inserito
  const curC=Object.create(null);for(const e of expMonth(t.getFullYear(),t.getMonth()+1))if(!e.rec&&!AI.has(e.id))(curC[e.category]=curC[e.category]||[]).push(e);
  // solo se l'app si usa davvero da poco: con più storia, un pagamento isolato (bollo, assicurazione annuale) non è una spesa mensile
  let first='9999';for(const e of state.expenses)if(e.date<first)first=e.date;
  const young=first>=isoDate(new Date(t.getFullYear(),t.getMonth(),t.getDate()-60)),prevK=isoDate(new Date(t.getFullYear(),t.getMonth()-1,1));
  if(young)for(const cat of new Set([...Object.keys(per),...Object.keys(curC)])){
    const ms=per[cat]||[],cl=curC[cat]||[];
    if(map.has(cat)||ms.length>=2||ms.some(l=>l.length>1)||cl.length>1||!FIXED_RX.test(cat+' '+(grpOf(cat)?.name||'')))continue;
    const last=cl[0]||ms[0]?.[0];if(last&&last.amount>0&&last.date>=prevK)map.set(cat,{amount:round2(last.amount),day:+last.date.slice(8)});
  }
  const mid=new Date();mid.setHours(24,0,0,0);fixedMemo={day:today,until:+mid,map};return map;
}
const isFixedExp=e=>!!e.rec||fixedCats().has(e.category)||annIds().has(e.id);   // 79: il pagamento di una spesa annuale non è una spesa di tutti i giorni
const fixedPaid=(c,Y=y,M=m)=>expMonth(Y,M).some(e=>e.category===c&&!annIds().has(e.id));   // la spesa fissa di quel mese è già arrivata (un'annuale nella stessa categoria non conta)
const ensureIdx=()=>{if(!idxValid)buildIndex()};
const expMonth=(Y=y,M=m)=>{ensureIdx();return monthExp.get(ym(Y,M))||[]};
const incMonth=(Y=y,M=m)=>{ensureIdx();return monthInc.get(ym(Y,M))||[]};
const sum=arr=>round2(arr.reduce((s,e)=>s+e.amount,0));
const totalMonth=(Y=y,M=m)=>sum(expMonth(Y,M));
const catMonth=(c,Y=y,M=m)=>sum(expMonth(Y,M).filter(e=>e.category===c));
const dayTotal=d=>{ensureIdx();return round2(byDate.get(d)?.total||0)};
const byDateDesc=(a,b)=>b.date.localeCompare(a.date);
function findItem(id){
  for(const kind of['expenses','incomes']){const e=state[kind].find(x=>x.id===id);if(e)return{e,kind}}
  return{};
}

// ---------- Spese ricorrenti ----------
// Ogni spesa generata ha id "r_<regola>_<mese>": due dispositivi producono lo stesso id, quindi niente doppioni
function applyRecurring(){
  const today=todayStr(), cur=today.slice(0,7), have=new Set(state.expenses.map(e=>e.id));
  let n=0;
  for(const r of state.recurring){
    let[Y,M]=r.start.split('-').map(Number);
    for(let guard=0;guard<600;guard++){
      const key=ym(Y,M);
      if(key>cur||(r.end&&key>r.end))break;
      const date=`${key}-${pad(Math.min(r.day,new Date(Y,M,0).getDate()))}`, id=`r_${r.id}_${key}`;
      if(date<=today&&!have.has(id)&&!state.tomb[id]){
        state.expenses.push({id,date,amount:r.amount,category:r.category,note:r.note,u:now(),rec:r.id});
        have.add(id);n++;
      }
      if(++M>12){M=1;Y++}
    }
  }
  return n;
}
// Ricorrenti di questo mese che devono ancora arrivare (non già registrate, non saltate): stessa regola ovunque
const recLeft=ok=>round2(recLeftList(ok).reduce((a,r)=>a+r.amount,0));
function recLeftList(ok=()=>true){
  const today=todayStr(),cur=today.slice(0,7),[Y,M]=cur.split('-').map(Number),dim=new Date(Y,M,0).getDate();ensureIdx();const have=recIds;   // anche se spostata in un altro mese: è già pagata
  return state.recurring.filter(r=>{const id=`r_${r.id}_${cur}`;
    return r.start<=cur&&(!r.end||r.end>=cur)&&ok(r)&&`${cur}-${pad(Math.min(r.day,dim))}`>today&&!state.tomb[id]&&!have.has(id)});
}
function runRecurring(){
  const n=applyRecurring();
  if(n){persist();toast(n===1?'Registrata 1 spesa ricorrente':`Registrate ${n} spese ricorrenti`)}
  return n;
}

// ---------- Navigazione ----------
const TAB_NAMES={dash:'Home',cal:'Movimenti',graf:'Analisi',budget:'Piani',anno:'Analisi',mov:'Movimenti',dati:'Impostazioni',dom:'Analisi'};
const NAV_OF={cal:'mov',anno:'graf',dom:'graf'};
let curTab='dash';
function show(id){
  if(!state)return;            // durante l'avvio i tocchi non fanno nulla
  if(!TABS.includes(id))id='dash';
  if(arranging&&arranging!==id)stopArrange();
  if(selOn&&id!==curTab)stopSel();
  // pastiglie di Movimenti (Spese/Entrate/In programma): valgono finché resti lì; entrando da un'altra scheda si riparte da «tutto»
  if(id==='mov'&&curTab!=='mov'){if(!show.keepMt)movType='';show.keepMt=0}
  curTab=id;document.body.dataset.tab=id;if(ANA_SUBS.includes(id))anaSub=id;   // il menu «Analisi» riporta all'ultima vista (Domande, Grafici o Anno)
  $('arrangeBtn').hidden=!canArrange(id);
  $('pageTitle').textContent=TAB_NAMES[id];
  {const base=document.documentElement.dataset.appTitle||document.title;document.title=id==='dash'||!TAB_NAMES[id]?base:`${TAB_NAMES[id]} · ${base}`}   // il titolo dice in che scheda sei (lettori di schermo, cronologia)
  document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('active',t.id===id));
  const nid=NAV_OF[id]||id;
  document.querySelectorAll('.tabs button[data-tab]').forEach(b=>{b.classList.toggle('on',b.dataset.tab===nid);b.setAttribute('aria-current',b.dataset.tab===nid?'page':'false')});
  document.querySelectorAll('.subnav button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.sub===id));
  if(addIsOpen())closeAdd(true);
  // '#/' evita che il browser scorra fino alla sezione. Dalla Home a un'altra scheda si aggiunge un passo alla cronologia:
  // così il tasto Indietro del telefono riporta alla Home invece di chiudere l'app
  if(location.hash!=='#/'+id){const from=hashTab()||'dash';if(id!=='dash'&&from==='dash'&&!history.state?.sheet)history.pushState({t:1},'','#/'+id);else history.replaceState(null,'','#/'+id)}
  if(DLGH.skip)DLGH.tab='#/'+id;   // 84: il passo di una finestra appena chiusa si sta ancora togliendo (vedi popstate)
  render();
}
function setSel(date){
  sel=date;
  const[Y,M]=date.split('-').map(Number);y=Y;m=M;year=Y;
  $('aDate').value=date;
  render();
}
function goMonth(delta){
  movLimit=MOV_PAGE;
  const first=isoDate(new Date(y,m-1+delta,1)), t=todayStr();
  setSel(t.slice(0,7)===first.slice(0,7)?t:first);
}

// ---------- Render ----------
// Contenitori ricostruiti a ogni render in cui conservare focus e testo digitato
const KEEP_FOCUS=['annualTable','budgetList'];
/* R7: il campo si ritrova dai suoi data-* (es. data-g-budget="id del gruppo"), non dalla posizione: se mentre scrivi arriva
   dalla sincronizzazione un gruppo o una categoria nuova sopra, prima il testo digitato finiva nel campo di un ALTRO gruppo */
const focusKey=el=>{const d=Object.entries(el.dataset);return d.length?el.tagName+JSON.stringify(d.sort()):''};
let annIdsC=null;
function annIds(){   // 82: le spese da cui partono le spese annuali (📅, e fuori dal ritmo di tutti i giorni)
  ensureIdx();const L=state.prefs?.annual;if(annIdsC&&annIdsC.d===byDate&&annIdsC.l===L)return annIdsC.S;
  const S=new Set();
  try{for(const a of annList()){if(a.lastId)S.add(a.lastId);const b=a.paid&&annBase(a,byDate.get(a.paid)?.items||[]);if(b)S.add(b.id)}}catch(err){}
  annIdsC={d:byDate,l:L,S};return S;
}
function render(){
  if(!state)return;annIdsC=null;
  if(BF_LOCKED){LKS.later=true;return}   // S1: bloccata col PIN: si ridisegna allo sblocco (nessun importo nella pagina)
  const a=document.activeElement;let keep=null;
  for(const id of KEEP_FOCUS){
    const c=$(id);
    if(c.contains(a)){keep={id,k:focusKey(a),i:[...c.querySelectorAll('input,button,a')].indexOf(a),v:a.tagName==='INPUT'?a.value:null};break}
  }
  // l'indice si ricostruisce solo quando i dati cambiano (prima: a ogni cambio di scheda o di mese, con tutte le cache)
  if(!idxValid||idxN!==state.expenses.length+'/'+state.incomes.length)buildIndex();
  try{renderSelects()}catch(err){logError(err,'menu categorie')}
  try{renderCatPick();updAddBtn()}catch(err){logError(err,'scelta categoria')}
  // un riquadro che non si disegna non resta un errore silenzioso: avviso discreto (al massimo ogni 8 s)
  const safe=(fn,name)=>{try{fn()}catch(err){logError(err,'disegno '+name);if(Date.now()-lastErrToast>8000){lastErrToast=Date.now();try{toast('Un riquadro non si è aggiornato ('+name+'): dettagli in Impostazioni → Diagnostica')}catch{}}}};
  safe(({dash:renderDash,cal:renderCalTab,budget:renderBudget,anno:renderAnnual,mov:renderMoves,dati:renderDati,graf:renderGraphs,dom:renderDom})[curTab],curTab);
  if(arranging===curTab)safe(drawBars,'blocchi');
  if(selOn)safe(drawSel,'selezione');
  safe(renderBackupBadge,'backup');safe(renderBanner,'avviso');safe(renderDemo,'benvenuto');safe(renderSyncHint,'avviso sincronizzazione');safe(renderSync,'sincronizzazione');safe(renderInstall,'installazione');
  if(keep){
    const L=[...$(keep.id).querySelectorAll('input,button,a')],el=keep.k?L.find(x=>focusKey(x)===keep.k):L[keep.i];   // R7: stesso campo (stesso gruppo o categoria), non «il terzo campo»
    if(el){if(keep.v!=null&&el.tagName==='INPUT')el.value=keep.v;el.focus()}
  }
}

function catOptions(){
  return catOptionsHtml()+`<option value="${NEW_CAT}">➕ Nuova categoria…</option>`;
}
function renderSelects(){
  // le liste si ricostruiscono solo se sono cambiate (con molti dati ricrearle a ogni aggiornamento costa)
  const opts=catOptions();
  for(const id of['aCat','eCat','rCat']){
    const el=$(id), cur=el.value;
    if(el._h!==opts){el.innerHTML=(id==='rCat'?'<option value="">Scegli la categoria…</option>':'')+opts;el._h=opts}   // ricorrenti: nessuna categoria scelta a caso
    if(cur&&cur!==NEW_CAT&&state.cats.includes(cur))el.value=cur;else if(id==='rCat')el.value='';
    el.dataset.prev=el.value;
  }
  const f=$('fCat'),cur=f.value;
  const fh=`<option value="">Tutti i movimenti</option><option value="${ONLY_INC}">Solo entrate</option>`
    +(hasGroups()?`<optgroup label="Gruppi">${sortedGroups().map(g=>`<option value="g:${esc(g.id)}">${esc((g.icon||'')+' '+g.name)} (tutto)</option>`).join('')}</optgroup>`:'')
    +catOptionsHtml();
  if(f._h!==fh){f.innerHTML=fh;f._h=fh}
  if(cur===ONLY_INC||state.cats.includes(cur)||(cur.startsWith('g:')&&state.groups.some(g=>'g:'+g.id===cur)))f.value=cur;
  if(!$('aDate').value)$('aDate').value=sel;
}

let heroFc=null,heroA;
function renderDash(){
  setMonthTitle($('monthLabel'),cap(new Date(y,m-1,1).toLocaleDateString('it-IT',{month:'long',year:'numeric'})));
  const t=totalMonth(), sal=Number(state.salary[ym()]||0), extra=sum(incMonth()), inc=round2(sal+extra), saldo=inc-t;
  $('tot').textContent=euro(t);
  if(document.activeElement!==$('salary'))$('salary').value=numIn(sal);

  const big=$('saldoBig');
  const nowYM=ym(new Date().getFullYear(),new Date().getMonth()+1),cmpYM=ym(),whenTxt=cmpYM===nowYM?'questo mese':aMon(MONTHS[m-1].toLowerCase());
  $('heroLabel').textContent=inc?(saldo<0?`Sei in rosso ${whenTxt}`:cmpYM<nowYM?`Ti sono rimasti ${whenTxt}`:`Ti restano ${whenTxt}`):(cmpYM===nowYM?'Speso questo mese':`Speso ${whenTxt}`);
  if(inc){big.textContent=(saldo<0?'\u2212':'')+euro(Math.abs(saldo));big.className='big num '+(saldo<0?'neg':'pos')}   // stesso segno meno e colore rosso delle altre schede
  else{big.textContent=euro(t);big.className='big num money'}
  const pct=inc?t/inc*100:0;
  $('gauge').classList.toggle('over',inc>0&&t>inc);
  $('gauge').firstElementChild.style.width=Math.min(pct,100)+'%';
  $('gauge').setAttribute('aria-valuenow',Math.round(Math.min(pct,100)));
  $('gaugeCaption').title=inc&&extra&&sal?`Entrate: stipendio ${euro(sal)} + altre entrate ${euro(extra)}`:'';
  // spese con data futura (in programma): restano nel totale del mese, come in Movimenti, Analisi ed Excel, ma si dicono
  const tdS=todayStr(),plannedM=round2(expMonth().reduce((a,e)=>e.date>tdS?a+e.amount:a,0)),ofWhich=plannedM>0?` (di cui ${euro(plannedM)} in programma)`:'';
  $('tot').parentElement.title=plannedM>0?`Comprende ${euro(plannedM)} di spese in programma (con data futura)`:'';
  $('gaugeCaption').textContent=inc
    ?`Speso ${euro(t)}${ofWhich} di ${euro(inc)} di entrate (${pct.toFixed(0)}%)`+(t>inc?' · hai speso più delle entrate':'')
    :plannedM>0?`Speso ${euro(t)}${ofWhich}. Inserisci lo stipendio del mese (o aggiungi un’entrata) per vedere saldo e avanzamento.`:'Inserisci lo stipendio del mese (o aggiungi un’entrata) per vedere saldo e avanzamento.';

  const nowD=new Date(), dim=new Date(y,m,0).getDate();
  const isCurrent=y===nowD.getFullYear()&&m===nowD.getMonth()+1, isFuture=new Date(y,m-1,1)>nowD;
  const el=isCurrent?nowD.getDate():dim;                       // giorni trascorsi
  const td=todayStr(),varSpent=sum(expMonth().filter(e=>(!isCurrent||e.date<=td)&&!isFixedExp(e)));      // spese variabili fatte finora (senza mutuo, abbonamenti…)
  const avg=isFuture?0:varSpent/Math.max(el,1);                 // media delle sole variabili: serve alla proiezione
  // Media al giorno mostrata: tutto lo speso fino a oggi diviso i giorni trascorsi (es. 903,07 € il 7 → 129,01 €)
  const spentToDate=isCurrent?sum(expMonth().filter(e=>e.date<=td)):t;
  const avgAll=isFuture?0:spentToDate/Math.max(el,1);
  $('avgDay').textContent=isFuture?'—':euro(avgAll);
  const avgVar=$('avgDayVar');avgVar.hidden=isFuture||Math.abs(avgAll-avg)<.005;
  if(!avgVar.hidden)avgVar.textContent=`senza spese fisse ${euro(avg)}`;
  $('avgDay').parentElement.title=`Tutto lo speso fino a oggi diviso ${artI(el)} ${el} giorni trascorsi`+(avgVar.hidden?'':`; senza le spese fisse (mutuo, affitto, ricorrenti) la media è ${euro(avg)}`);
  // Proiezione: spese già fatte + andamento variabile (smussato con i 3 mesi precedenti, così un acquisto grosso
  // all'inizio del mese non falsa la stima) + ricorrenti ancora da registrare in questo mese
  if(isCurrent){
    let prevRate=null,nPrev=0,acc=0;
    for(let k=1;k<=3;k++){const d=new Date(y,m-1-k,1),Y=d.getFullYear(),M=d.getMonth()+1,arr=expMonth(Y,M);if(arr.length){acc+=sum(arr.filter(e=>!isFixedExp(e)))/new Date(Y,M,0).getDate();nPrev++}}
    if(nPrev)prevRate=acc/nPrev;
    // come nelle previsioni dei budget: a inizio mese (o con poche spese) conta l'abitudine dei mesi scorsi
    const nVarM=expMonth().filter(e=>e.date<=td&&!isFixedExp(e)).length;
    const W=Math.max(7,dim-el), rate=prevRate==null?avg:nVarM<4?prevRate:(varSpent+prevRate*W)/(el+W);
    const today=todayStr(), cur=today.slice(0,7);
    const upcoming=recLeft()
      // spese fisse inserite a mano (es. mutuo) non ancora arrivate questo mese e non coperte da una ricorrente
      +[...fixedCats()].reduce((s2,[c,f])=>fixedPaid(c)||state.recurring.some(r=>r.category===c&&r.start<=cur&&(!r.end||r.end>=cur))?s2:s2+f.amount,0);
    $('forecast').textContent=t||upcoming?euro(t+rate*(dim-el)+upcoming):'—';
    heroFc={total:t+rate*(dim-el)+upcoming,rate,has:!!(t||upcoming)};
    $('forecast').parentElement.title='Spese già fatte + stima delle spese variabili fino a fine mese + ricorrenti ancora da registrare';
  }else{$('forecast').textContent='—';heroFc=null}

  // Confronto con il mese prima sullo STESSO periodo (es. 1–10 dicembre contro 1–10 novembre)
  const pv=new Date(y,m-2,1), pY=pv.getFullYear(), pM=pv.getMonth()+1, vp=$('vsPrev');
  const lim=isCurrent?el:31, prev=sum(expMonth(pY,pM).filter(e=>+e.date.slice(8)<=lim));
  // mese futuro: solo spese in programma, il confronto non ha senso (come in Analisi)
  if(prev&&spentToDate&&!isFuture){const d=(spentToDate-prev)/prev*100;vp.textContent=(d>0?'+':'')+d.toFixed(0)+'%';vp.className='num '+(d>0?'neg':'pos')}
  else{vp.textContent='—';vp.className='num'}
  vp.parentElement.title=isCurrent?`Spese dal 1 al ${el} di questo mese contro lo stesso periodo del mese prima`:'Spese del mese contro il mese prima';

  renderStrip();
  try{renderHero({t,inc,sal,extra,saldo,isCurrent,isFuture,plannedM,avgAll})}catch(err){logError(err,'riquadro principale')}
  // i riquadri nascosti della Home non si calcolano (si ridisegnano appena li riattivi)
  if(!homeOff('chartCard'))renderChart(avgAll);if(!homeOff('calRow')){renderCalendar();renderDay()}if(!homeOff('catCard'))renderCats();renderDashGoals();renderAccCard();renderDebtCard();renderHealth();renderNoSpend();renderAddMore();renderToday(heroA);heroA=undefined;renderUpcoming();renderSumReady();if(tipsLater){tipsLater=false;clearTimeout(renderTips.t);renderTips.t=setTimeout(()=>{try{if(curTab==='dash')renderTips()}catch(err){logError(err,'consigli')}},60)}else renderTips();renderFreq();   // dopo un'aggiunta i consigli arrivano un attimo dopo: il pannello si chiude subito
  try{renderHomeExtras()}catch(err){logError(err,'riquadri home')}
}

function renderChart(avg){
  const dim=new Date(y,m,0).getDate();
  const totals=[];let max=0;
  for(let d=1;d<=dim;d++){const v=dayTotal(`${ym()}-${pad(d)}`);totals.push(v);if(v>max)max=v}
  if(!max){$('chart').innerHTML='<div class="empty">Nessuna spesa questo mese: il grafico apparirà qui.</div>';return}
  const W=720,H=130,axis=16,top=6,gap=3,bw=(W-gap*(dim-1))/dim,ph=H-axis-top;
  let svg='';
  for(let d=1;d<=dim;d++){
    const v=totals[d-1],h=v?Math.max(v/max*ph,3):0,x=(d-1)*(bw+gap),date=`${ym()}-${pad(d)}`;
    if(v)svg+=`<rect class="bar${date===sel?' sel':''}" data-date="${date}" x="${x.toFixed(1)}" y="${(H-axis-h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="2"><title>${d} ${MONTHS[m-1]} — ${euro(v)}</title></rect>`;
    if(d===1||d%5===0)svg+=`<text x="${(x+bw/2).toFixed(1)}" y="${H-3}" text-anchor="middle">${d}</text>`;
  }
  if(avg>0){const ay=(H-axis-avg/max*ph).toFixed(1);svg+=`<line class="avg" x1="0" x2="${W}" y1="${ay}" y2="${ay}"><title>Media: ${euro(avg)} al giorno</title></line>`}
  $('chart').innerHTML=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Spese giornaliere di ${MONTHS[m-1]} ${y}">${svg}</svg>`;
}

function renderCalendar(){
  const dim=new Date(y,m,0).getDate(), first=(new Date(y,m-1,1).getDay()+6)%7, today=todayStr();
  let max=0;for(let d=1;d<=dim;d++)max=Math.max(max,dayTotal(`${ym()}-${pad(d)}`));
  let html=['Lun','Mar','Mer','Gio','Ven','Sab','Dom'].map(d=>`<div class="h">${d}</div>`).join('');
  html+='<div class="d empty"></div>'.repeat(first);
  for(let d=1;d<=dim;d++){
    const date=`${ym()}-${pad(d)}`, tot=dayTotal(date), inc=incByDate.get(date)?.total||0;
    const cls=['d',tot?'spend':'',date===sel?'sel':'',date===today?'today':''].filter(Boolean).join(' ');
    const tint=tot?`style="background:color-mix(in srgb,var(--gold) ${(6+tot/max*22).toFixed(0)}%,var(--elev))"`:'';
    html+=`<div class="${cls}" ${tint} data-date="${date}" role="button" tabindex="0" aria-pressed="${date===sel}" aria-label="${d} ${MONTHS[m-1]}${tot?', spese '+euro(tot):''}${inc?', entrate '+euro(inc):''}"><b>${d}</b>${inc?'<i class="incDot"></i>':''}${tot?`<span class="amt num">${euro(tot)}</span>`:''}</div>`;
  }
  $('calendar').innerHTML=html;
}

function renderDay(){
  const exp=byDate.get(sel)?.items||[], inc=incByDate.get(sel)?.items||[];
  const d=new Date(sel+'T12:00:00');
  const nice=isNaN(d)?sel:d.toLocaleDateString('it-IT',{weekday:'long',day:'numeric',month:'long'});
  $('dayTitle').textContent=cap(nice)+(exp.length?` · ${euro(dayTotal(sel))}`:'');
  $('dayList').innerHTML=[...inc.map(e=>itemHtml(e,e.note||'Entrata','Entrata',true)),...exp.map(e=>itemHtml(e,e.category,e.note))].join('')
    ||'<div class="empty">Nessun movimento in questo giorno.<br><span class="muted">Usa "Aggiunta rapida" qui sopra.</span></div>';
  syncDayNav();
}

function itemHtml(e,title,sub,isInc){
  return `<button class="item" data-id="${esc(e.id)}">
    <span class="l">${isInc?'<span class="av" style="--c:var(--pos)" aria-hidden="true">💰</span>':avatar(e.category,catColor(e.category))}
    <span><span class="t">${e.rec?'↻ ':''}${!isInc&&annIds().has(e.id)?'<span title="Spesa annuale" aria-label="Spesa annuale">📅 </span>':''}${e.receipt?'📎 ':''}${e.split?'👥 ':''}${esc(title)}${e.tag?`<span class="tagPill">🏷 ${esc(e.tag)}</span>`:''}</span>${sub?`<span class="muted">${esc(sub)}</span>`:''}</span></span>
    <span class="amt num ${isInc?'pos':'money'}">${isInc?'+':''}${euro(e.amount)}</span></button>`;
}

function renderCats(){
  if(hasGroups())return renderGroupCats();
  const map=Object.create(null);
  expMonth().forEach(e=>map[e.category]=(map[e.category]||0)+e.amount);
  for(const c in map)map[c]=round2(map[c]);
  for(const c of Object.keys(state.budgets))map[c]??=0;
  const effOf=c=>effB('c:'+c,state.budgets[c]);   // 86: budget con il riporto, come in Piani e nei budget della Home
  const entries=Object.entries(map);
  if(!entries.length){$('catBreakdown').innerHTML='<div class="empty">Le categorie del mese appariranno qui.</div>';return}
  const tot=Object.values(map).reduce((a,b)=>a+b,0)||1;
  const budTot=Object.keys(state.budgets).reduce((a,c)=>a+effOf(c),0);
  const budSpent=Object.keys(state.budgets).reduce((s,c)=>s+(map[c]||0),0);
  let html=budTot?`<p class="muted num" style="margin:0 0 var(--sp-2)">Categorie con budget: ${euro(budSpent)} di ${euro(budTot)}</p>`:'';
  html+=entries.sort((a,b)=>b[1]-a[1]).map(([c,v])=>{
    const b=effOf(c), col=catColor(c);
    let right,bar,barCol=col;
    if(state.budgets[c]){
      const p=budPct({v,b});
      barCol=v>b?'var(--neg)':p>=80?'var(--warn)':col;
      right=`<span class="muted num ${v>b?'neg':''}">${pct1(p)} di ${euro(b)}</span>`;
      bar=Math.min(p,100);
    }else{const p=v/tot*100;right=`<span class="muted num">${pct1(p)}</span>`;bar=p}
    return `<div class="catRow">
      ${avatar(c,col,'sm')}
      <span class="name">${esc(c)}</span>
      ${right}
      <b class="num ${state.budgets[c]&&v>b?'neg':''}">${euro(v)}</b>
      <span class="catBarWrap"><i style="width:${bar.toFixed(1)}%;background:${barCol}"></i></span>
    </div>`;
  }).join('');
  $('catBreakdown').innerHTML=html;
}

function renderBudget(){
  try{renderGoals()}catch(err){logError(err,'obiettivi')}
  try{renderBudSum()}catch(err){logError(err,'riepilogo budget')}
  try{renderNext30()}catch(err){logError(err,'prossimi 30 giorni')}
  try{renderLoans()}catch(err){logError(err,'mutui')}
  try{renderYearly()}catch(err){logError(err,'spese annuali')}
  $('budMonth').textContent=MONTHS[m-1]+' '+y;
  const used=c=>catCount.get(c)||0;
  $('orgPromo').hidden=hasGroups();$('grpTools').hidden=false;$('btnExpandAll').hidden=!hasGroups();$('newCatGroup').hidden=!hasGroups();
  if(hasGroups()){const cur=$('newCatGroup').value;$('newCatGroup').innerHTML=sortedGroups().map(g=>`<option value="${esc(g.id)}">in ${esc(g.name)}</option>`).join('')+'<option value="">senza gruppo</option>';if(cur!=null&&[...$('newCatGroup').options].some(o=>o.value===cur))$('newCatGroup').value=cur}
  const catRow=c=>{
    const v=catMonth(c), b0=state.budgets[c], col=catColor(c), n=used(c),sub=isSubLimit(c);
    const b=b0&&!sub?effB('c:'+c,b0):b0, p=b?v/b*100:0, cr=b0&&!sub?carryRule('c:'+c):null, cv=cr?carryOf('c:'+c,b0):0;   // 75: con il riporto il budget del mese è base + riporto
    const hb=b0>0,cls=hb?(v>b?'neg':b&&v>=.8*b?'warnTxt':''):'';   // A76: budget azzerato dal riporto negativo: resta «di 0,00 €», non «questo mese»
    return `<div class="budRow">
      <button class="avBtn" data-cat-style="${esc(c)}" title="Cambia colore e simbolo" aria-label="Personalizza ${esc(c)}">${avatar(c,col)}</button>
      <span class="nm"><span class="name">${esc(c)}</span>
        <span class="spent num ${cls}">${hb?`${sub?'Sotto-limite: ':''}${euro(v)} di ${euro(b)}${b?` · ${Math.round(p)}%`:''}${Math.abs(cv)>=.005?` · ↻ ${cv>0?'+':'−'}${euro(Math.abs(cv))}`:''}`:v?`${euro(v)} questo mese`:n?`${n} ${n===1?'spesa':'spese'} in archivio`:'Nessuna spesa'}</span>${(()=>{const f=b?catForecast(c):null;if(!f||f.proj==null||f.over)return'';
          return f.overDay?`<span class="fc warnTxt num">📈 Previsione: ${euro(f.proj)} a fine mese · superi il ${sub?'sotto-limite':'budget'} verso il ${f.overDay}${seasonTxt(f)}</span>`:`<span class="fc muted num">Previsione: ${euro(f.proj)} a fine mese ✓${seasonTxt(f)}</span>`})()}</span>
      <input data-budget="${esc(c)}" value="${numIn(b0)}" inputmode="decimal" placeholder="${sub?'Sotto-limite €':'Budget €'}" class="num" aria-label="${sub?'Sotto-limite mensile':'Budget mensile'} ${esc(c)}"${sub?' title="Limite in più dentro il budget del gruppo: avvisa se questa sottocategoria lo supera, ma non si somma al budget del gruppo"':''}>
      <span class="acts">${b0&&!sub?`
        <button class="ghost carryBtn${cr?' on':''}" data-carry="${esc('c:'+c)}" title="Riporto al mese dopo: ${cr?(cr.m==='a'?'solo avanzo':'avanzo e sforamento'):'spento'}" aria-label="Riporto del budget ${esc(c)}: ${cr?'acceso':'spento'}">↻</button>`:''}
        <button class="ghost" data-cat-ren="${esc(c)}" title="Rinomina" aria-label="Rinomina ${esc(c)}"><svg class="i" viewBox="0 0 24 24"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg></button>
        <button class="ghost del" data-cat-del="${esc(c)}" title="Elimina" aria-label="Elimina ${esc(c)}"><svg class="i" viewBox="0 0 24 24"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></button>
      </span>
      ${b?`<span class="bar"><i style="width:${Math.min(p,100).toFixed(1)}%;background:${p>100?'var(--neg)':p>=80?'var(--warn)':col}"></i></span>`:''}
    </div>`;
  };
  if(!hasGroups()){$('budgetList').innerHTML=state.cats.map(catRow).join('')||'<div class="empty">Nessuna categoria: aggiungine una qui sopra.</div>';}
  else{
    const open=new Set(local.grpOpen||[]),GS=sortedGroups();
    $('budgetList').innerHTML=GS.map((g,i)=>{
      const cs=groupCats(g.id),v=groupSpent(g),b=effB('g:'+g.id,g.budget),p=b?v/b*100:0,col=groupColor(g),isOpen=open.has(g.id),gid='g:'+g.id,gcr=g.budget>0?carryRule(gid):null,gcv=gcr?carryOf(gid,g.budget):0;
      const f=b?groupForecast(g):null;
      const fc=f&&f.proj!=null&&!f.over?(f.overDay?`<span class="fc warnTxt num">📈 Previsione: ${euro(f.proj)} · superi il budget verso il ${f.overDay}${seasonTxt(f)}</span>`:`<span class="fc muted num">Previsione: ${euro(f.proj)} a fine mese ✓${seasonTxt(f)}</span>`):'';
      const top=cs.map(c=>[c,catMonth(c)]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,4);
      return`<div class="grpBlock" style="--gc:${col}">
        <div class="grpHead">
          <button class="avBtn" data-g-edit="${esc(g.id)}" title="Modifica nome, simbolo, colore e budget" aria-label="Modifica ${esc(g.name)}"><span class="av" style="--c:${col}" aria-hidden="true">${esc(groupIcon(g))}</span></button>
          <span class="nm"><b><span>${esc(g.name)}</span></b><span class="spent num ${g.budget>0?(v>b?'neg':b&&v>=.8*b?'warnTxt':''):''}">${g.budget>0?`${euro(v)} di ${euro(b)}${b?` · ${Math.round(p)}%`:''}${Math.abs(gcv)>=.005?` · ↻ ${gcv>0?'+':'−'}${euro(Math.abs(gcv))}`:''}`:v?`${euro(v)} questo mese`:'Nessuna spesa questo mese'} · ${cs.length} ${cs.length===1?'sottocategoria':'sottocategorie'}</span>${fc}</span>
          <input data-g-budget="${esc(g.id)}" value="${numIn(g.budget)}" inputmode="decimal" placeholder="Budget €" class="num" aria-label="Budget mensile ${esc(g.name)}">
          <span class="acts">${g.budget>0?`<button class="ghost carryBtn${gcr?' on':''}" data-carry="${esc(gid)}" title="Riporto al mese dopo: ${gcr?(gcr.m==='a'?'solo avanzo':'avanzo e sforamento'):'spento'}" aria-label="Riporto del budget ${esc(g.name)}: ${gcr?'acceso':'spento'}">↻</button>`:''}<button class="ghost" data-g-up="${esc(g.id)}"${i?'':' disabled'} aria-label="Sposta su ${esc(g.name)}">↑</button><button class="ghost" data-g-down="${esc(g.id)}"${i<GS.length-1?'':' disabled'} aria-label="Sposta giù ${esc(g.name)}">↓</button><button class="tog" data-g-toggle="${esc(g.id)}" aria-expanded="${isOpen}" aria-label="${isOpen?'Chiudi':'Apri'} ${esc(g.name)}">${isOpen?'▲':'▼'}</button></span>
          ${b?`<span class="bar"><i style="width:${Math.min(p,100).toFixed(1)}%;background:${p>100?'var(--neg)':p>=80?'var(--warn)':col}"></i></span>`:''}
        </div>
        ${!isOpen&&top.length&&!(cs.length===1&&sameCat(cs[0],g.name))?`<div class="catLine grpLine">${top.map(([c,a])=>`${esc(c)} ${euro(a)}`).join(' · ')}</div>`:''}
        <div class="grpBody"${isOpen?'':' hidden'}>${b&&cs.length>1?`<p class="muted small subNote">Il budget vale per tutto il gruppo. Puoi dare anche un <b>sotto-limite</b> a una sottocategoria: avvisa quando lo superi, ma non si somma.</p>`:''}${cs.map(catRow).join('')}<button class="small ghost addSub" data-g-add-sub="${esc(g.id)}">＋ Sottocategoria</button></div>
      </div>`;
    }).join('')+(ungrouped().length?`<div class="grpBlock"><div class="grpHead"><span class="av" aria-hidden="true">📂</span><span class="nm"><b><span>Altre categorie</span></b><span class="spent">Senza gruppo: tocca l'icona di una categoria per spostarla</span></span></div><div class="grpBody">${ungrouped().map(catRow).join('')}</div></div>`:'');
  }
  $('recList').innerHTML=state.recurring.length?state.recurring.slice().sort((a,b)=>a.day-b.day).map(r=>`
    <div class="item">
      <span class="l">${avatar(r.category,catColor(r.category))}
      <span><span class="t">${esc(r.note||r.category)} · <span class="money num">${euro(r.amount)}</span></span>
      <span class="muted">Ogni mese il giorno ${r.day} · ${esc(r.category)} · dal ${itYm(r.start)}${r.end?' al '+itYm(r.end):''}</span></span></span>
      <span class="acts"><button class="small" data-rec-edit="${esc(r.id)}">Modifica</button><button class="small danger" data-rec-del="${esc(r.id)}" aria-label="Elimina regola">✕</button></span>
    </div>`).join(''):'<div class="empty">Nessuna spesa ricorrente. Aggiungila qui sotto o dal pulsante "Rendi ricorrente" di una spesa.</div>';
}

function renderAnnual(){
  setMonthTitle($('yearLabel'),String(year),'y');   // G72: tocco sull'anno → elenco degli anni
  const curKey=todayStr().slice(0,7);
  // G79: quota messa da parte ogni mese per le spese annuali (soldi ancora sul conto: non è una spesa e «Rimasto» non cambia)
  const an=annList().length>0;let ta=0;
  let html=`<tr><th>Mese</th><th>Spese</th><th>Stipendio</th><th>Altre entrate</th><th>Rimasto</th>${an?'<th title="Quota del mese per le spese annuali: è ancora sul conto, dentro «Rimasto»">Accantonato</th>':''}<th>% risparmio</th><th>Cedolino PDF</th></tr>`;
  let ts=0,ti=0,tx=0;
  for(let M=1;M<=12;M++){
    const key=ym(year,M), sp=totalMonth(year,M), sal=Number(state.salary[key]||0), ex=sum(incMonth(year,M)), inc=round2(sal+ex);
    const rim=round2(inc-sp), pct=inc?rim/inc*100:null, pdf=state.payslips[key];
    ts+=sp;ti+=sal;tx+=ex;
    const q=an&&key<=curKey?annMonth(year,M).q:0;ta+=q;
    html+=`<tr${key===curKey?' class="cur"':''}><td><a href="#/dash" data-goto="${key}">${MONTHS[M-1]}</a></td>
      <td>${sp?euro(sp):'<span class="muted">—</span>'}</td>
      <td><input value="${numIn(sal)}" data-salary="${key}" inputmode="decimal" placeholder="—" aria-label="Stipendio ${MONTHS[M-1]} ${year}"></td>
      <td>${ex?`<span class="pos">${euro(ex)}</span>`:'<span class="muted">—</span>'}</td>
      <td class="${inc?(rim<0?'neg':'pos'):''}">${inc?euro(rim):'—'}</td>${an?`
      <td>${q?euro(q):'<span class="muted">—</span>'}</td>`:''}
      <td>${pct!=null?pct1(pct):'—'}</td>
      <td>${pdf
        ?`<span class="muted">${esc(pdf.name)}</span>${pdf.read?.net?` <small class="psNet">netto letto ${euro(pdf.read.net)}</small>`:''} <button class="small" data-pdf-open="${key}">Apri</button>${aiOn()&&!pdf.read?` <button class="small" data-pdf-read="${key}" title="Leggi netto e mese con l'AI">✨ Leggi</button>`:''} <button class="small danger" data-pdf-remove="${key}" aria-label="Rimuovi cedolino ${MONTHS[M-1]}">✕</button>`
        :`<button class="small" data-pdf-attach="${key}">Allega ${aiOn()?'PDF o foto':'PDF'}</button>`}</td></tr>`;
  }
  ts=round2(ts);ti=round2(ti);tx=round2(tx);   // 86: entrate uguali alle spese = 0, non «-0,00 €» in rosso
  const inc=round2(ti+tx), tr=round2(inc-ts), tp=inc?tr/inc*100:null;
  html+=`<tr class="total"><td>Totale ${year}</td><td>${euro(ts)}</td><td>${euro(ti)}</td><td>${euro(tx)}</td>
    <td class="${inc?(tr<0?'neg':'pos'):''}">${inc?euro(tr):'—'}</td>${an?`<td>${ta?euro(round2(ta)):'—'}</td>`:''}<td>${tp!=null?pct1(tp):'—'}</td><td></td></tr>`;
  $('annualTable').innerHTML=html;
  // sul telefono la colonna «Accantonato» si vede solo scorrendo: il totale dell'anno sta anche sopra la tabella
  $('yearAnn').hidden=!ta;$('yearAnn').textContent=ta?`📅 Accantonato per le spese annuali nel ${year}: ${euro(round2(ta))}. È ancora sul conto: «Rimasto» non lo toglie.`:'';
  renderYearCompare();renderYoY();renderTagCard();
}

// Confronto mese per mese con l'anno precedente
function renderYearCompare(){
  const py=year-1, cur=[],prev=[];
  for(let M=1;M<=12;M++){cur.push(totalMonth(year,M));prev.push(totalMonth(py,M))}
  $('cmpTitle').textContent=`Spese ${year} a confronto con il ${py}`;
  $('lgCur').textContent=year;$('lgPrev').textContent=py;
  const max=Math.max(...cur,...prev);
  if(!max){$('yearChart').innerHTML='<div class="empty">Nessuna spesa in questi due anni.</div>';$('cmpSummary').textContent='';return}
  const W=Math.max(280,Math.round($('yearChart').clientWidth||720)),H=170,axis=18,top=6,gw=W/12,bw=gw*.34,ph=H-axis-top,short=gw<34;   // disegnato alla larghezza vera: etichette leggibili anche sul telefono
  let svg='';
  for(let i=0;i<12;i++){
    const x0=i*gw+gw/2-bw-1;
    for(const[v,cls,dx,yy]of[[prev[i],'prev',0,py],[cur[i],'bar',bw+2,year]]){
      if(!v)continue;
      const h=Math.max(v/max*ph,2);
      svg+=`<rect class="${cls}" x="${(x0+dx).toFixed(1)}" y="${(H-axis-h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="2" style="cursor:default"><title>${MONTHS[i]} ${yy}: ${euro(v)}</title></rect>`;
    }
    svg+=`<text x="${(i*gw+gw/2).toFixed(1)}" y="${H-3}" text-anchor="middle">${short?MONTHS[i][0]:MONTHS[i].slice(0,3)}</text>`;
  }
  $('yearChart').innerHTML=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Spese mensili ${year} e ${py}">${svg}</svg>`;
  const delta=(a,b)=>b?` (${a>=b?'+':''}${((a-b)/b*100).toFixed(0)}%)`:'';
  const tc=cur.reduce((a,b)=>a+b,0), tp=prev.reduce((a,b)=>a+b,0);
  let txt=`Totale ${year}: ${euro(tc)} · ${py}: ${euro(tp)}${delta(tc,tp)}`;
  const nowD=new Date();
  if(year===nowD.getFullYear()){
    // stesso periodo dei due anni: dal 1° gennaio a oggi (come «dove spendi di più o di meno»)
    // un solo giro sull'archivio, limiti preparati una volta (prima: due giri con le date ricostruite per ogni spesa);
    // le somme si fanno nello stesso ordine di prima, quindi il risultato è identico
    const end=todayStr().slice(5),a0=`${year}-01-01`,a1=`${year}-${end}`,b0=`${py}-01-01`,b1=`${py}-${end}`;let sa=0,sb=0;
    for(const e of state.expenses){const d=e.date;if(d>=a0&&d<=a1)sa+=e.amount;if(d>=b0&&d<=b1)sb+=e.amount}
    const a=round2(sa), b=round2(sb);
    txt+=` — Dal 1° gennaio a oggi: ${euro(a)} contro ${euro(b)}${delta(a,b)}`;
  }
  $('cmpSummary').textContent=txt;
}

// formattatori di data creati una volta sola: crearli a ogni riga è lento
const DF_DAY=new Intl.DateTimeFormat('it-IT',{weekday:'short',day:'numeric',month:'short',year:'numeric'}),DF_MOVD=new Intl.DateTimeFormat('it-IT',{weekday:'long',day:'numeric',month:'long'}),DF_UP=new Intl.DateTimeFormat('it-IT',{weekday:'long',day:'numeric',month:'short'});
const MOV_PAGE=150;let movLimit=MOV_PAGE,movType='';   // movType: pastiglie di Movimenti ('' tutto, exp, inc, fut)
// periodo della barra toccata in Analisi: vale solo finché resta lo stesso filtro e non si cerca nulla
let movRange=null;
function renderMoves(){
  const q=$('search').value.toLowerCase().trim(), fc=$('fCat').value, global=q||fc;
  const rg=movRange&&!q&&movRange.fc===fc?movRange:null;if(!rg)movRange=null;
  $('movNav').hidden=!!global;setMonthTitle($('movMonth'),cap(new Date(y,m-1,1).toLocaleDateString('it-IT',{month:'long',year:'numeric'})));
  const ask=q&&!fc?parseAsk(q):null;
  if(!q)warmSearch();
  $('askBox').hidden=!ask;
  const qa=q.replace('.',',');
  // R3-7: un importo scritto come lo mostra l'app («12,50», «3,00», «1.250», «1.250,00») trova le spese di quell'importo
  // (prima nel testo di ricerca c'era solo «12,5»: «12,50» non trovava niente). Il resto della ricerca resta com'era.
  const qN=/^\d{1,3}(\.\d{3})+(,\d{1,2})?$|^\d+[.,]\d{1,2}$/.test(q)?parseNum(q):NaN,byAmt=e=>qN===qN&&Math.abs(Math.abs(e.amount)-qN)<.005;
  const match=qa===q?e=>{if(!q)return true;return searchText(e).includes(q)||byAmt(e)}:e=>{const t=searchText(e);return t.includes(q)||t.includes(qa)||byAmt(e)};
  let exp,inc;
  if(ask)({exp,inc}=renderAsk(ask));
  else{const inG=fc.startsWith('g:')?new Set(groupCats(fc.slice(2))):null;
    exp=fc===ONLY_INC?[]:(global?state.expenses:expMonth()).filter(e=>(!fc||(inG?inG.has(e.category):e.category===fc))&&match(e)&&(!rg||(e.date>=rg.from&&e.date<=rg.to)));
    inc=fc&&fc!==ONLY_INC?[]:(global?state.incomes:incMonth()).filter(match)}
  const tdM=todayStr();
  // design «E»: pastiglie Spese / Entrate / In programma = restringono quello che si sta guardando (mese, periodo o ricerca)
  const mt=movType;
  if(mt==='exp')inc=[];else if(mt==='inc')exp=[];else if(mt==='fut'){exp=exp.filter(e=>e.date>tdM);inc=inc.filter(e=>e.date>tdM)}
  const perLbl=ask?'Risultati':rg?rg.label:global?'Tutto l’archivio':cap(MONTHS[m-1]);
  $('mtAll').textContent=perLbl;$('fCat').classList.toggle('on',!!fc);
  for(const bt of $('movPills').querySelectorAll('[data-mt]'))bt.setAttribute('aria-pressed',bt.dataset.mt===mt);
  // prima quello che è «in programma» (date future, dalla più vicina), poi i movimenti già fatti (dal più recente)
  const arr=[...inc.map(e=>({e,inc:true})),...exp.map(e=>({e,inc:false}))].sort((a,b)=>{const fa=a.e.date>tdM,fb=b.e.date>tdM;return fa!==fb?(fa?-1:1):fa?byDateDesc(b.e,a.e):byDateDesc(a.e,b.e)||(b.e.u||0)-(a.e.u||0)});   // G72 (scelta dell'utente): nello stesso giorno l'ultima aggiunta o modificata in cima, come nella Home
  const futN=arr.findIndex(x=>x.e.date<=tdM),nFut=futN<0?arr.length:futN,futExp=round2(arr.slice(0,nFut).reduce((a,x)=>x.inc?a:a+x.e.amount,0));
  movIds=arr.map(x=>x.e.id);
  const sExp=sum(exp),sInc=sum(inc);
  $('movSummary').textContent=(ask?'Movimenti trovati: ':rg?rg.label+': ':global?'Ricerca in tutto l’archivio: ':MONTHS[m-1]+' '+y+': ')
    +arr.length+(arr.length===1?' movimento':' movimenti')+' · spese '+euro(sExp)+(futExp>0?` (di cui ${euro(futExp)} in programma)`:'')+(inc.length?' · entrate '+euro(sInc):'');
  // tre caselle: spese, entrate e media al giorno (giorni del periodo; mese in corso: fino a oggi). Ricerca in tutto l'archivio: numero di movimenti
  {const curM=ym()===tdM.slice(0,7),futM=ym()>tdM.slice(0,7);let days=0;
    if(rg)days=Math.round((Date.parse(rg.to+'T12:00:00')-Date.parse(rg.from+'T12:00:00'))/864e5)+1;
    else if(!global&&!ask&&!futM)days=curM?+tdM.slice(8):new Date(y,m,0).getDate();
    const pastExp=curM&&!global&&!rg?sum(exp.filter(e=>e.date<=tdM)):sExp;
    $('movStats').hidden=!arr.length&&!movType;
    const fit=v=>Math.abs(v)>=1000?euroInt(v):euro(v);   // caselle strette: oltre i mille senza centesimi (esatti nella riga sotto)
    $('msExp').textContent=fit(sExp);$('msInc').textContent=fit(sInc);$('msExp').title=euro(sExp);$('msInc').title=euro(sInc);
    $('msAvgL').textContent=days&&mt!=='inc'&&mt!=='fut'?'Media/giorno':'Movimenti';
    $('msAvg').textContent=days&&mt!=='inc'&&mt!=='fut'?euro(round2(pastExp/days)):String(arr.length);
    $('msAvg').parentElement.title=days&&mt!=='inc'&&mt!=='fut'?`Spese ${curM&&!rg?'fino a oggi':'del periodo'} diviso ${days} giorni`:''}
  const rgBtn=rg?`<button type="button" class="ghost small" data-mov-all style="margin:0 2px var(--sp-2)">Mostra tutto l’archivio</button>`:'';
  // ricorrenti del mese in corso non ancora registrate: si vedono in «In programma» (non sono movimenti: non contano nei totali)
  const recs=!global&&!rg&&!ask&&ym()===tdM.slice(0,7)&&mt!=='inc'?heroMarks().out.flatMap(x=>x.items.filter(i=>i.rec).map(i=>({...i,date:x.date}))):[];
  if(!arr.length&&!recs.length){   // D1-4: mese vuoto senza ricerca né filtro: si dice cosa fare e c'è il pulsante per aggiungere
    const bare=!q&&!fc&&!rg&&!global&&!mt;
    $('moves').innerHTML=rgBtn+(bare?`<div class="empty">Nessun movimento in ${esc(MONTHS[m-1].toLowerCase())}&nbsp;${y}.<br><button type="button" class="primary" data-mov-add style="margin-top:var(--sp-2h)">＋ Aggiungi una spesa</button></div>`
      :mt==='fut'&&!q&&!fc?`<div class="empty">Niente in programma ${rg?'nel periodo':global?'':'in '+esc(MONTHS[m-1].toLowerCase())+'&nbsp;'+y}.</div>`:`<div class="empty">Nessun movimento trovato${q?` per «${esc(q.slice(0,40))}»`:''}.${q||fc||mt?`<br><span class="muted">${q?'Prova una parola più corta, oppure un importo, es. 12,50.':'Qui vedi solo una parte dei movimenti.'}</span><br><button type="button" data-mov-clr>${q&&!fc&&!mt?'Cancella la ricerca':'Mostra tutti i movimenti'}</button>`:''}</div>`);return}   // 86: dice cosa fare e c'è il pulsante per uscirne
  const tagHead=q.startsWith('#')&&q.length>1?tagSummaryHtml(q,exp):'';
  const sub=new Map(),subI=new Map(),yNow=todayStr().slice(0,4);for(const{e,inc:i}of arr){const M=i?subI:sub;M.set(e.date,(M.get(e.date)||0)+e.amount)}
  let dMax=0;for(const v of sub.values())if(v>dMax)dMax=v;
  let html='',curDay='';
  // nella vista del mese «In programma» è chiuso (si apre con un tocco e l'app lo ricorda): in cima ci sono le spese già fatte
  const futFold=nFut+recs.length>0&&!global&&!local.futOpen&&mt!=='fut';
  const recTot=round2(recs.reduce((a,x)=>a+x.amount,0)),nF=nFut+recs.length;
  const recHtml=()=>recs.length?`<p class="recPrevH muted">Ricorrenti in arrivo, si registrano da sole il giorno giusto</p>`+recs.map(x=>{const d=new Date(x.date+'T12:00:00');
    return`<div class="recPrev"><span class="l">${avatar(x.category,catColor(x.category))}<span><span class="t">↻ ${esc(x.title)}</span><span class="muted">${esc(cap(DF_MOVD.format(d)))} · ricorrente</span></span></span><span class="amt num money">${euro(x.amount)}</span></div>`}).join(''):'';
  if(nF)html+=global?`<h3 class="movSec">📅 In programma <small class="muted">${nFut} ${nFut===1?'movimento':'movimenti'}</small></h3>`
    :`<h3 class="movSec"><button type="button" class="ghost small" data-fut-tog aria-expanded="${!futFold}">📅 In programma · ${nF} ${nF===1?'voce':'voci'}${futExp+recTot>0?' · '+euro(round2(futExp+recTot)):''} <span aria-hidden="true">${futFold?'▸':'▾'}</span></button></h3>`;
  if(nF&&!futFold)html+='<div class="futBox">';
  arr.slice(0,movLimit+(futFold?nFut:0)).forEach(({e,inc:i},ix)=>{
    if(futFold&&ix<nFut)return;
    if(nF&&ix===nFut){if(!futFold)html+=recHtml()+'</div>';if(ix<arr.length)html+='<h3 class="movSec">Già fatti</h3>'}
    if(e.date!==curDay){
      curDay=e.date;
      const dd=new Date(curDay+'T12:00:00'),nice=curDay===todayStr()?'Oggi':(curDay.slice(0,4)===yNow?DF_MOVD:DF_DAY).format(dd);
      const w=sub.has(curDay)&&dMax>0?Math.max(3,sub.get(curDay)/dMax*100):0;
      html+=`<div class="dayHead"><b>${esc(nice)}</b><i class="dBar" aria-hidden="true"><i style="width:${w.toFixed(0)}%"></i></i><span class="num">${subI.has(curDay)?`<span class="pos">+${euro(subI.get(curDay))}</span>`:''}${sub.has(curDay)?`<span class="muted">${euro(sub.get(curDay))}</span>`:''}</span></div>`;
    }
    html+=i?itemHtml(e,e.note||'Entrata','Entrata',true):itemHtml(e,e.note||e.category,e.note?e.category:'');
  });
  // solo cose in programma (o tutte già mostrate): la cornice si chiude qui
  if(nF&&!futFold&&(nFut>=Math.min(arr.length,movLimit)))html+=recHtml()+'</div>';
  // Si mostrano 150 voci alla volta: anche con anni di dati la pagina resta leggera
  {const lim=movLimit+(futFold?nFut:0);if(arr.length>lim)html+=`<button class="more" data-more="1">Mostra altri ${Math.min(MOV_PAGE,arr.length-lim)} · ne restano ${arr.length-lim}</button>`}
  $('moves').innerHTML=rgBtn+tagHead+html;
}
$('movPills').addEventListener('click',ev=>{const b=ev.target.closest('[data-mt]');if(!b)return;const v=b.dataset.mt;movType=movType===v?'':v;movLimit=MOV_PAGE;renderMoves()});

// B3-3: niente «1 KB» per zero file e niente «10240,3 MB»: oltre i 1024 MB si scrive in GB
const fmtMB=b=>!(b>0)?'0 KB':b>=1073741824?(b/1073741824).toFixed(1).replace('.',',')+' GB':b>=1048576?(b/1048576).toFixed(1).replace('.',',')+' MB':Math.max(1,Math.round(b/1024))+' KB';
let storageRun=0;
async function renderStorage(){
  const run=++storageRun;
  const photos=state.expenses.filter(e=>e.receipt), pdfs=Object.values(state.payslips);
  let localKeys=new Set();try{localKeys=new Set(await idb.keys())}catch{}
  if(run!==storageRun)return;
  const pSize=photos.reduce((s,e)=>s+(e.receipt.size||0),0), dSize=pdfs.reduce((s,p)=>s+(p.size||0),0);
  const pLocal=photos.filter(e=>localKeys.has(e.receipt.fid)||e.receipt.data);
  const pLocalSize=pLocal.reduce((s,e)=>s+(e.receipt.size||0),0);
  const dk=hrGen+'|'+idxN;if(renderStorage.k!==dk){if(window.requestIdleCallback){await new Promise(r=>requestIdleCallback(r,{timeout:600}));if(run!==storageRun)return}   // 88: dopo aver mostrato la pagina
    renderStorage.k=dk;renderStorage.sz=new Blob([JSON.stringify(state)]).size}const dataSize=renderStorage.sz;   // serializzare tutto costa: solo quando i dati cambiano
  $('stStats').innerHTML=[
    ['Dati (movimenti, budget…)',fmtMB(dataSize),`${state.expenses.length+state.incomes.length} movimenti`],
    ['Foto degli scontrini',fmtMB(pSize),`${photos.length} foto · ${pLocal.length} su questo dispositivo`],
    ['Cedolini PDF',fmtMB(dSize),`${pdfs.length} file`],
    ['Totale su questo dispositivo',fmtMB(dataSize+pLocalSize+dSize),'']
  ].map(([l,v,sub])=>`<div class="stat"><span class="muted">${l}</span><b class="num">${v}</b>${sub?`<span class="muted">${sub}</span>`:''}</div>`).join('');
  const est=await navigator.storage?.estimate?.().catch(()=>null), pers=await navigator.storage?.persisted?.().catch(()=>null);
  if(run!==storageRun)return;
  $('stMeter').innerHTML=est?.quota?`<div class="meter"><i style="width:${Math.max(1,Math.min(100,est.usage/est.quota*100)).toFixed(1)}%"></i></div>
    <p class="muted num" style="margin:0 0 var(--sp-1)">Il browser sta usando ${fmtMB(est.usage)} su ${fmtMB(est.quota)} disponibili${pers===true?' · archivio protetto dalla pulizia automatica ✓':pers===false?' · su iPhone conviene installare l\u2019app sulla schermata Home e attivare la sincronizzazione':''}.</p>`:'';
  const[mx]=PHOTO_Q[pref('photo')];
  $('photoHint').textContent=`Lato lungo fino a ${mx} px · circa ${pref('photo')==='low'?'80–150':pref('photo')==='high'?'250–450':'150–300'} KB a foto`;
  $('freeHint').textContent=sync
    ?'Le foto vecchie vengono tolte da questo dispositivo ma restano nel cloud: si riscaricano quando le apri.'
    :'Senza sincronizzazione le foto vecchie vengono eliminate definitivamente: scarica prima un backup completo.';
  $('btnFree').textContent=sync?'Libera spazio':'Elimina foto vecchie';
}
async function freeSpace(){
  const btn=$('btnFree');if(btn.disabled)return;
  btn.disabled=true;try{await freeSpace1()}finally{btn.disabled=false}
}
async function freeSpace1(){
  const months=+$('freeAge').value, cutoff=isoDate(new Date(new Date().getFullYear(),new Date().getMonth()-months,new Date().getDate()));
  const old=state.expenses.filter(e=>e.receipt&&e.date<cutoff);
  let keys=new Set();try{keys=new Set(await idb.keys())}catch{}
  if(sync){
    // prima ci si assicura che siano nel cloud. 81: si guarda l'elenco vero (pdfDirty), e senza risposta non si toglie niente
    toast('Controllo che le foto siano nel cloud…');
    while(syncSt.busy)await new Promise(r=>setTimeout(r,200));
    sync.pdfDirty=true;await syncNow();
    if(!sync||syncSt.error||sync.pdfDirty){toast('Non riesco a controllare che le foto siano nel cloud: non ho tolto niente. Riprova quando sei online');return}
    const up=new Set(sync.uploaded||[]);
    const can=old.filter(e=>keys.has(e.receipt.fid)&&up.has(e.receipt.fid));
    if(!can.length){toast('Nessuna foto da togliere: quelle vecchie non sono su questo dispositivo o non sono ancora nel cloud');return}
    const kb=can.reduce((s,e)=>s+(e.receipt.size||0),0);
    if(!confirm(`Togliere da questo dispositivo ${can.length} foto (${fmtMB(kb)})?\nRestano nel cloud e si riscaricano quando le apri.`))return;
    for(const e of can)await idb.del(e.receipt.fid).catch(()=>{});
    toast(`Liberati ${fmtMB(kb)} su questo dispositivo`);
  }else{
    if(!old.length){toast('Nessuna foto più vecchia del periodo scelto');return}
    const kb=old.reduce((s,e)=>s+(e.receipt.size||0),0);
    if(!confirm(`Eliminare DEFINITIVAMENTE ${old.length} foto di scontrini (${fmtMB(kb)})?\nLe spese restano, senza foto. Consiglio: scarica prima un backup completo.`))return;
    for(const e of old){await idb.del(e.receipt.fid).catch(()=>{});delete e.receipt;e.u=nowFor(e)}
    save();toast(`Eliminate ${old.length} foto`);
  }
  renderStorage();
}
async function recompressPhotos(){
  const[mx]=PHOTO_Q[pref('photo')];
  const list=state.expenses.filter(e=>e.receipt&&!e.receipt.pdf);
  if(!list.length){toast('Non ci sono foto da ottimizzare');return}
  if(!confirm(`Ricomprimere le foto salvate su questo dispositivo con la qualità "${({low:'Risparmio',normal:'Normale',high:'Alta'})[pref('photo')]}" (lato lungo ${mx} px)?\nLe foto più leggere vengono lasciate come sono.`))return;
  const btn=$('btnRecompress');btn.disabled=true;let saved=0,done=0,olds=[];
  // 81: la foto vecchia si toglie solo quando i dati salvati indicano già quella nuova (prima, chiudendo l'app a metà, si perdevano entrambe)
  const flushOld=async()=>{if(!olds.length)return;persist();await flushSave();if(savePending||saving||saveFail)return;
    const keep=await preReplaceFids();for(const f of olds)if(!keep.has(f))await idb.del(f).catch(()=>{});olds=[]};
  for(const e0 of list){
    btn.textContent=`Ottimizzazione… ${++done}/${list.length}`;
    const r=e0.receipt;if(!r)continue;const data=r.data||await idb.get(r.fid).catch(()=>null);if(!data||isPdfData(data))continue;
    try{
      const blob=dataURLtoBlob(data,imgMime(data,'image/jpeg'));
      const out=await compressImage(blob);
      if(out.size<(r.size||Infinity)*.85){
        const fid=`img_${e0.id}_${Date.now()}`;
        await idb.put(fid,out.data);
        const e=state.expenses.find(x=>x.id===e0.id);if(e?.receipt?.fid!==r.fid)continue;   // 81: spesa cambiata nel frattempo (sincronizzazione, altra scheda)
        saved+=(r.size||0)-out.size;e.receipt={fid,size:out.size};e.u=nowFor(e);
        if(sync)sync.pdfDirty=true;olds.push(r.fid);if(olds.length>=10)await flushOld();
      }
    }catch{}
    await new Promise(res=>setTimeout(res,0));   // lascia respirare l'interfaccia
  }
  await flushOld();btn.disabled=false;btn.textContent='Ottimizza';
  if(saved>0){if(sync){sync.pdfDirty=true;writeJSON(SYNC_KEY,sync)}save();toast(`Ottimizzazione completata: risparmiati ${fmtMB(saved)}`)}
  else toast('Le foto sono già ottimizzate');
  renderStorage();
}
function diagReport(){
  let errs=[];try{errs=JSON.parse(localStorage.getItem(ERR_KEY)||'[]')}catch{}
  const lines=[`Budget Flow ${APP_VERSION} · ${new Date().toLocaleString('it-IT')}`,
    `Dispositivo: ${navigator.userAgent}`,
    `App installata: ${isStandalone()?'sì':'no'} · indirizzo: ${location.protocol==='file:'?'file locale':location.host+location.pathname}`,
    `Archivio: ${storageMode} · ${state?`movimenti: ${state.expenses.length+state.incomes.length} · foto: ${state.expenses.filter(e=>e.receipt).length}`:'dati non caricati'}`,
    `Sincronizzazione: ${sync?(syncSt.error?'errore – '+syncSt.error:sync.dirty?'modifiche in attesa':'ok'):'non collegata'} · online: ${navigator.onLine}`,
    '',errs.length?`Ultimi errori (${errs.length}):`:'Nessun errore registrato.',
    ...errs.map(e=>`• ${new Date(e.t).toLocaleString('it-IT')} [${e.v}] ${e.w}: ${e.m}${e.s?'\n    '+e.s:''}`)];
  return{text:lines.join('\n'),count:errs.length};
}
function renderDiag(){const r=diagReport();$('diagLog').textContent=r.text;$('diagCount').textContent=r.count?`${r.count} ${r.count===1?'errore':'errori'}`:'nessun errore'}
function renderDati(){
  renderSecurity();renderAutoBackup();renderAccManage();
  renderDiag();
  if(suspMemo&&suspMemo.k===state.meta.okIds.length&&idxValid)renderSuspects();   // già calcolato: subito
  else{clearTimeout(renderDati._s);renderDati._s=setTimeout(()=>{if(curTab==='dati')try{renderSuspects()}catch(err){logError(err,'importi sospetti')}},120)}   // altrimenti dopo, senza rallentare l'apertura
  renderStorage();renderPreRestore();renderLook();renderDocs();renderAi();
  $('dataInfo').textContent=`Spese: ${state.expenses.length} · Entrate: ${state.incomes.length} · Ricorrenti: ${state.recurring.length} · Cedolini: ${Object.keys(state.payslips).length}`;
}
function findSuspects(){
  ensureIdx();const mk=state.meta.okIds.length;if(suspMemo&&suspMemo.k===mk)return suspMemo.v;   // ricalcolo solo se i dati cambiano
  const v=findSuspects0();suspMemo={k:mk,v};return v;
}
function findSuspects0(){
  // prima i candidati (importi ≥ 100 non confermati), poi la mediana solo delle loro categorie (ordinamento numerico veloce)
  const ok=new Set(state.meta.okIds),cand=state.expenses.filter(e=>e.amount>=100&&!ok.has(e.id));if(!cand.length)return[];
  const need=new Set(cand.map(e=>e.category)),byCat=new Map(),med=new Map();
  for(const e of state.expenses)if(need.has(e.category)){let a=byCat.get(e.category);if(!a)byCat.set(e.category,a=[]);a.push(e.amount)}
  for(const[c,a0]of byCat){const a=Float64Array.from(a0).sort(),h=a.length>>1;med.set(c,{n:a.length,m:a.length%2?a[h]:(a[h-1]+a[h])/2})}
  return cand.filter(e=>{const{n,m}=med.get(e.category);return n-1>=3?e.amount>=10*m:e.amount>=1000}).sort(byDateDesc);
}
function renderSuspects(){
  const arr=findSuspects();
  $('suspects').innerHTML=arr.length?arr.map(e=>`<div class="item">
      <span class="l">${avatar(e.category,catColor(e.category))}
      <span><span class="t">${esc(e.note||e.category)} · <span class="money num">${euro(e.amount)}</span></span>
      <span class="muted">${itDate(e.date)} · ${esc(e.category)} · forse ${euro(e.amount/100)}?</span></span></span>
      <span class="acts"><button class="primary small" data-fix="${esc(e.id)}">÷100</button><button class="small" data-ok="${esc(e.id)}">È corretto</button></span>
    </div>`).join('')
    :'<div class="empty">Nessun importo sospetto trovato. ✓</div>';
}

// Con la sincronizzazione attiva e funzionante i dati hanno già una copia cifrata nel cloud
const syncOk=()=>!!(sync&&sync.lastSyncAt&&Date.now()-sync.lastSyncAt<7*864e5&&!syncSt.outdated&&!syncSt.error);
// niente promemoria del backup finché ci sono solo dati di esempio o pochissimi movimenti tuoi
function fewOwn(){let n=state.incomes.length;if(n>=10)return false;for(const e of state.expenses)if(!isDemo(e)&&++n>=10)return false;return true}
function renderBackupBadge(){
  const b=$('backupBadge'), {lastBackupAt:last,lastChangeAt:changed}=state.meta;
  b.hidden=syncOk()||(!last&&fewOwn());if(b.hidden)return;
  if(!last){b.innerHTML='⚠ <span class="long">Nessun </span>backup';b.className='badge warn num';return}
  const days=Math.floor((Date.now()-new Date(last).getTime())/864e5), dirty=changed&&changed>last;
  b.innerHTML=(days===0?'Backup: oggi':`Backup: ${days} g fa`)+(dirty?'<span class="long"> · da aggiornare</span>':'');
  b.className='badge num'+(days>7||(dirty&&days>0)?' warn':'');
}
// Promemoria evidente: oltre 7 giorni senza backup (30 se la sincronizzazione è attiva)
function renderBanner(){
  const last=state.meta.lastBackupAt, changed=state.meta.lastChangeAt||'';
  const days=last?(Date.now()-Date.parse(last))/864e5:Infinity, ok=syncOk(), limit=ok?90:sync?30:7;
  // se è già aperto l'avviso del backup automatico (permesso da rinnovare) non se ne mostra un secondo sullo stesso tema
  const show=days>limit&&changed>(last||'')&&!(local.snoozeUntil>Date.now())&&!(ok&&!last)&&!(!last&&fewOwn())&&$('abBanner').hidden;
  $('backupBanner').hidden=!show;
  $('bannerAuto').hidden=!(show&&abSupported()&&!abDir);
  if(show)$('bannerText').textContent=last
    ?`Ultimo backup ${Math.floor(days)} giorni fa e da allora hai fatto modifiche. Scarica una copia di sicurezza.`
    :'Non hai ancora mai scaricato un backup dei tuoi dati. Ti basta un clic.';
}

// ---------- Azioni: categorie, stipendi, budget ----------
function handleCatSelect(el){
  if(el.value!==NEW_CAT){el.dataset.prev=el.value;return}
  const name=(prompt('Nome della nuova categoria:')||'').trim();
  if(!name){el.value=el.dataset.prev||state.cats[0];return}
  const c=addCategory(name,{reuse:true});
  el.value=c||el.dataset.prev||state.cats[0];el.dataset.prev=el.value;
}
// ---------- Gestione categorie ----------
/* Stesso confronto di localeCompare(b,'it',{sensitivity:'base'}), ma con le regole preparate una volta sola:
   localeCompare con opzioni le ricostruisce a ogni chiamata ed è ~50 volte più lento (bucketOf lo chiama per ogni spesa) */
const CAT_COLL=new Intl.Collator('it',{sensitivity:'base'});
const sameCat=(a,b)=>CAT_COLL.compare(a,b)===0;
function validCatName(name,except){
  name=String(name||'').replace(/\s+/g,' ').trim();
  if(!name)return[null,'Scrivi un nome per la categoria'];
  if(name.length>40)return[null,'Nome troppo lungo (massimo 40 caratteri)'];
  if(name===NEW_CAT||name===ONLY_INC)return[null,'Nome non valido'];
  // nomi riservati di JavaScript («constructor», «toString», «__proto__»…): rompono i conti interni
  if(name==='__proto__'||name in Object.prototype)return[null,'Questo nome è riservato: scegline un altro (es. «'+name+' 1»)'];
  const dup=state.cats.find(c=>sameCat(c,name)&&c!==except);
  if(dup)return[null,`Esiste già la categoria "${dup}"`];
  return[name,''];
}
function addCategory(raw,{reuse=false}={}){
  const[name,err]=validCatName(raw);
  if(!name){const dup=state.cats.find(c=>sameCat(c,String(raw).replace(/\s+/g,' ').trim()));if(dup&&reuse)return dup;toast(err);return null}
  state.cats.push(name);state.cats.sort((a,b)=>a.localeCompare(b,'it'));stamp('cats',name);
  save();toast(`Categoria "${name}" aggiunta`);
  return name;
}
/* R3-4: preferenze che ricordano una categoria per nome: «spese necessarie» della sfida senza spese (needCats), data del cambio
   di budget (budSince «c:nome») e budget fotografati alla chiusura del mese (closed[mese].b «c:nome»). Con la rinomina seguono
   il nome nuovo (prima la categoria rinominata tornava «extra» nella sfida e il mese chiuso perdeva il suo budget di allora);
   con l'unione o l'eliminazione il nome vecchio sparisce. */
function catPrefsMove(old,name,dest=name){
  const P=state.prefs;if(!P)return;
  // A76: le spese annuali seguono la categoria (rinomina, unione, eliminazione con spostamento): prima il pagamento non si trovava più
  if(dest&&Array.isArray(P.annual)&&P.annual.some(a=>a&&a.cat===old))annSet(P.annual.map(a=>a&&a.cat===old?{...a,cat:dest}:a))
  if(Array.isArray(P.needCats)&&P.needCats.includes(old))prefSet('needCats',[...new Set(P.needCats.map(c=>c===old?name:c).filter(Boolean))].sort())
  const ko='c:'+old,kn=name?'c:'+name:null;
  if(P.carry&&ownKey(P.carry,ko)){const o={...P.carry};if(kn&&!ownKey(o,kn))o[kn]=o[ko];delete o[ko];prefSet('carry',o)}   // 75: il riporto segue la categoria
  if(P.budSince&&ownKey(P.budSince,ko)){const o={...P.budSince};if(kn&&!ownKey(o,kn))o[kn]=o[ko];delete o[ko];prefSet('budSince',o)}
  if(P.closed&&typeof P.closed==='object'){let ch=false;const c2={};
    for(const[k,v]of Object.entries(P.closed)){if(v&&v.b&&ownKey(v.b,ko)){const b={...v.b};if(kn&&!ownKey(b,kn))b[kn]=b[ko];delete b[ko];c2[k]={...v,b};ch=true}else c2[k]=v}
    if(ch)prefSet('closed',c2)}
}
// 86: anche le scelte di questo dispositivo seguono la categoria: budget scelti nella Home, memoria delle importazioni, filtro aperto in Movimenti
function catLocalMove(old,dest){
  const ko='c:'+old,kn=dest?'c:'+dest:null;let ch=false;
  const pin=local.homeOpt?.bud;
  if(Array.isArray(pin)&&pin.includes(ko)){local.homeOpt={...local.homeOpt,bud:[...new Set(pin.map(k=>k===ko?kn:k).filter(Boolean))]};ch=true}
  for(const[k,v]of Object.entries(local.xlsMap||{}))if(v===ko){if(kn)local.xlsMap[k]=kn;else delete local.xlsMap[k];ch=true}
  if(ch)writeJSON(LOCAL_KEY,local);
  const f=$('fCat');if(f.value===old&&dest){if(movRange?.fc===old)movRange.fc=dest;if(![...f.options].some(o=>o.value===dest)){f.add(new Option(dest,dest));f._h=''}f.value=dest}
}
function renameCategory(old,raw){
  const[name,err]=validCatName(raw,old);
  if(!name)return err;
  if(name===old)return'';
  const t=now();
  state.cats=state.cats.map(c=>c===old?name:c).sort((a,b)=>a.localeCompare(b,'it'));
  for(const e of state.expenses)if(e.category===old){e.category=name;e.u=t}
  for(const r of state.recurring)if(r.category===old){r.category=name;r.u=t}
  if(state.budgets[old]!=null){state.budgets[name]=state.budgets[old];delete state.budgets[old];stamp('budgets',old);stamp('budgets',name)}
  if(state.catStyle[old]){state.catStyle[name]=state.catStyle[old];delete state.catStyle[old];stamp('catStyle',old);stamp('catStyle',name)}
  if(state.catGroup[old]){state.catGroup[name]=state.catGroup[old];delete state.catGroup[old];stamp('catGroup',old);stamp('catGroup',name)}
  catPrefsMove(old,name);catLocalMove(old,name);
  state.tomb['cat:'+old]=now();stamp('cats',name);
  save();toast(`"${old}" rinominata in "${name}"`);
  return'';
}
function deleteCategory(name,moveTo){
  const t=now();
  if(moveTo){
    for(const e of state.expenses)if(e.category===name){e.category=moveTo;e.u=t}
    for(const r of state.recurring)if(r.category===name){r.category=moveTo;r.u=t}
  }
  if(state.budgets[name]!=null){delete state.budgets[name];stamp('budgets',name)}
  if(state.catStyle[name]){delete state.catStyle[name];stamp('catStyle',name)}
  if(state.catGroup[name]){delete state.catGroup[name];stamp('catGroup',name)}
  catPrefsMove(name,null,moveTo||null);catLocalMove(name,moveTo||null);
  state.cats=state.cats.filter(c=>c!==name);state.tomb['cat:'+name]=now();
  save();toast(`Categoria "${name}" eliminata`+(moveTo?`: spese spostate in "${moveTo}"`:''));
}
// Finestra per aggiungere/rinominare/eliminare
let catAction=null;
function openCatDialog(mode,name){
  catAction={mode,name};
  const nExp=state.expenses.filter(e=>e.category===name).length, nRec=state.recurring.filter(r=>r.category===name).length;
  $('catName').hidden=mode==='del';$('catMoveWrap').hidden=true;$('catName').removeAttribute('aria-invalid');
  if(mode==='ren'){
    $('catTitle').textContent='Rinomina categoria';
    $('catMsg').textContent=nExp+nRec?`Il nuovo nome verrà applicato anche a ${nExp} ${nExp===1?'spesa':'spese'}${nRec?` e ${nRec} ${nRec===1?'ricorrente':'ricorrenti'}`:''}.`:'';
    $('catName').value=name;$('catOk').textContent='Rinomina';$('catOk').className='primary';
  }else{
    if(state.cats.length<=1){toast('Deve restare almeno una categoria');return}
    $('catTitle').textContent=`Eliminare "${name}"?`;
    $('catOk').textContent='Elimina';$('catOk').className='danger';
    if(nExp+nRec){
      $('catMsg').textContent=`È usata da ${nExp} ${nExp===1?'spesa':'spese'}${nRec?` e ${nRec} ${nRec===1?'spesa ricorrente':'spese ricorrenti'}`:''}: per non ${nExp+nRec===1?'perderla, scegli in quale categoria spostarla':'perderle, scegli in quale categoria spostarle'}.`;
      const others=state.cats.filter(c=>c!==name);
      $('catMove').innerHTML=catOptionsHtml(null,{only:others});
      $('catMove').value=others.find(c=>/^altro$/i.test(c))||others[0];
      $('catMoveWrap').hidden=false;
    }else $('catMsg').textContent='Non ci sono spese in questa categoria.'+(state.budgets[name]?' Verrà eliminato anche il suo budget.':'');
  }
  $('catDlg').showModal();
  if(mode==='ren'){$('catName').focus();$('catName').select()}
}
function confirmCatDialog(){
  if(!catAction)return;
  const{mode,name}=catAction;
  if(mode==='ren'){
    // nome già usato da un'altra categoria (es. «extra» → «Extra»): si propone di unirle invece di fermarsi
    const raw=$('catName').value.replace(/\s+/g,' ').trim(),dup=raw&&state.cats.find(c=>c!==name&&sameCat(c,raw));
    if(dup){
      const nE=state.expenses.filter(e=>e.category===name).length,nR=state.recurring.filter(r=>r.category===name).length;
      if(!confirm(`Esiste già la categoria "${dup}".\nUnire "${name}" a "${dup}"?`+(nE+nR?`\n${nE} ${nE===1?'spesa':'spese'}${nR?` e ${nR} ${nR===1?'ricorrente':'ricorrenti'}`:''} passeranno in "${dup}".`:'')))return invalid($('catName'),`Esiste già la categoria "${dup}"`);
      mergeCategory(name,dup);idxValid=false;save();toast(`"${name}" unita a "${dup}"`);
      catAction=null;$('catDlg').close();return;
    }
    const err=renameCategory(name,$('catName').value);if(err)return invalid($('catName'),err)}
  else deleteCategory(name,$('catMoveWrap').hidden?null:$('catMove').value);
  catAction=null;$('catDlg').close();
}
function setMapValue(map,key,raw,el,label){
  const v=String(raw).trim()?parseNum(raw):0;
  if(Number.isNaN(v)||v<0){invalid(el,label+' non valido');return false}
  if(v>0)state[map][key]=v;else delete state[map][key];
  stamp(map,key);persist();return true;
}
// Avviso quando una spesa porta la categoria all'80% o oltre il budget
function budgetWarning(cat,date,before){
  const b0=state.budgets[cat];if(!b0)return'';
  // dentro un gruppo con budget è un «sotto-limite»: avvisa, ma non si somma al budget del gruppo (vedi activeBudgets)
  const w=isSubLimit(cat)?'sotto-limite':'budget';
  const[Y,M]=date.split('-').map(Number), after=catMonth(cat,Y,M),b=isSubLimit(cat)?b0:effB('c:'+cat,b0,Y,M);   // 86: con il riporto, come in Piani (i sotto-limiti non ce l'hanno)
  if(after>b&&before<=b)return ` — ⚠ ${w} "${cat}" superato (${euro(after)} di ${euro(b)})`;
  if(b>0&&after>=.8*b&&before<.8*b)return ` — ${Math.round(after/b*100)}% del ${w} "${cat}"`;
  return'';
}

// ---------- Azioni: movimenti ----------
function setKind(k){
  addKind=k;
  $('kExp').classList.toggle('on',k==='exp');$('kInc').classList.toggle('on',k==='inc');
  $('kExp').setAttribute('aria-pressed',k==='exp');$('kInc').setAttribute('aria-pressed',k==='inc');
  $('aCat').hidden=k==='inc';
  $('aNote').placeholder=k==='inc'?'Descrizione (es. Rimborso, Tredicesima)':'Nota (facoltativa)';
  updAddBtn();try{renderCatPick()}catch{}
  if(k==='inc')clearPendingReceipt();
  $('quickAdd').classList.toggle('incMode',k==='inc');try{renderIncSug()}catch{}
  try{renderFreq()}catch{}
}
let adding=false;
async function addQuick(){
  if(adding)return;          // un secondo tocco mentre si salva non crea una spesa doppia
  adding=true;$('btnAdd').disabled=true;
  const n0=state.expenses.length+state.incomes.length;
  try{await addQuickInner();const added=state.expenses.length+state.incomes.length>n0;if(added&&addIsOpen())closeAdd();if(added)dropDemo()}
  catch(err){logError(err,'aggiunta spesa');
    // l'errore può arrivare DOPO l'inserimento (avvisi, previsioni): la spesa c'è, va salvata e non va reinserita
    if(state.expenses.length+state.incomes.length>n0){try{persist()}catch{}try{render()}catch{}if(addIsOpen())closeAdd();toast('Spesa salvata, ma un riquadro non si è aggiornato (dettagli in Impostazioni → Diagnostica)')}
    else toast('Non sono riuscito ad aggiungere la spesa: '+(err.message||err))}
  finally{adding=false;$('btnAdd').disabled=false}
}
async function addQuickInner(){
  if(!(parseNum($('aAmount').value)>0)&&$('aNote').value.trim())applyQuick($('aNote').value,true);
  // frase con due numeri possibili o data inesistente (capita anche quando la frase è stata letta uscendo dal campo Nota):
  // non si salva alla cieca, si fa controllare una volta (secondo tocco = conferma)
  {const q=applyQuick.doubt;applyQuick.doubt=null;
    if(q&&$('aAmount').value===numIn(q.amount)){$('aAmount').focus();toast(q.badDate?`La data «${q.badDate}» non esiste: correggila e premi di nuovo Aggiungi`:`Controlla l\u2019importo: ho capito ${euro(q.amount)} (non ${euro(q.alt)}). Se è giusto premi di nuovo Aggiungi`);return}}
  const amount=parseNum($('aAmount').value);
  if(!(amount>0)){invalid($('aAmount'),'Inserisci un importo valido');return}
  if(amount>MAX_AMT){invalid($('aAmount'),'Importo troppo alto: al massimo 1.000.000 €');return}
  const date=$('aDate').value||sel;
  if(!DATE_RE.test(date)){invalid($('aDate'),'Inserisci una data valida');return}
  const note=$('aNote').value.trim(), kind=addKind==='inc'?'incomes':'expenses';
  const e={id:newId(),date,amount,note,u:now()};
  let warn='';
  if(kind==='expenses')e.category=$('aCat').value;
  const ex=quickExtras(e,kind);if(ex.err){ex.err();return}
  if(kind==='expenses'){
    if(await checkExpense(e)==='edit'){$('aAmount').focus();return}
    if(pendingReceipt){
      const r={fid:`img_${e.id}_${Date.now()}`,size:pendingReceipt.size,...(pendingReceipt.pdf?{pdf:1}:{})};
      try{await idb.put(r.fid,pendingReceipt.data)}catch{r.data=pendingReceipt.data}   // se l'archivio non risponde, la foto resta nei dati
      e.receipt=r;clearPendingReceipt();
    }
    const[Y,M]=date.split('-').map(Number), before=catMonth(e.category,Y,M);
    idxAppend=idxValid?{n:state.expenses.length,id:e.id}:null;state.expenses.push(e);idxValid=false;tipsLater=true;warn=(groupWarning(e.category,date,before,e.amount)+budgetWarning(e.category,date,before)||forecastWarning(e.category));
    if(ex.debt){state.debts.push(ex.debt);warn=ex.msg+warn;resetSplit()}
  }else{state.incomes.push(e);idxValid=false;
    // stipendio scritto due volte: nel campo «Stipendio» del mese e anche come entrata
    const sk=date.slice(0,7);if(/stipend|salari|busta paga/i.test(e.note)&&Number(state.salary[sk])>0)warn=` · Attenzione: ${aMon(MONTHS[+sk.slice(5)-1].toLowerCase())} lo stipendio (${euro(state.salary[sk])}) è già nel campo Stipendio, così conta due volte`}
  writeJSON(LOCAL_KEY,local);
  $('aAmount').value='';$('aNote').value='';$('aQuickHint').hidden=true;
  persist();setSel(date);
  $('aAmount').placeholder='0';sizeAmt();
  toast((kind==='incomes'?'Entrata di '+euro(e.amount)+' aggiunta':'Spesa di '+euro(e.amount)+' aggiunta in '+e.category)+warn,
    {label:'Annulla',fn:()=>removeItem(e.id,true)});
  $('aAmount').focus();
}
function removeItem(id,silent){
  const{e,kind}=findItem(id);if(!e)return;
  const i=state[kind].indexOf(e);
  const linked=state.debts.filter(d=>d.exp===id&&!d.settled);
  state[kind].splice(i,1);tombstone(id,e);
  if(linked.length){state.debts=state.debts.filter(d=>!linked.includes(d));linked.forEach(d=>tombstone(d.id,d))}
  idxValid=false;if(curTab==='dash')tipsLater=true;   // come dopo un'aggiunta: i consigli si aggiornano 60 ms dopo (il gesto finisce prima); da altre schede si ricalcolano al ritorno
  save();
  if(!silent)toast(kind==='incomes'?'Entrata eliminata':'Spesa eliminata',{label:'Annulla',fn:()=>{if(state[kind].some(x=>x.id===e.id))return;e.u=nowFor(e);state[kind].splice(i,0,e);for(const d of linked){d.u=nowFor(d);state.debts.push(d)}idxValid=false;save()}});
}
function openEdit(id){
  const{e,kind}=findItem(id);if(!e)return;
  const inc=kind==='incomes';
  $('mTitle').textContent=inc?'Modifica entrata':e.rec?'Modifica spesa ricorrente (solo questo mese)':'Modifica spesa';
  $('eId').value=e.id;$('eDate').value=e.date;$('eAmount').value=e.amount.toFixed(2).replace('.',',');$('eNote').value=e.note;
  $('eCat').hidden=inc;$('btnRec').hidden=inc||!!e.rec;$('btnAnn').hidden=inc||!!e.rec;
  $('eReceipt').hidden=inc;if(!inc)renderEditReceipt(e);
  $('eDocs').hidden=inc;if(!inc)renderEditDocs(e.id);
  $('eTag').value=e.tag||'';$('eAcc').hidden=!state.accounts.length;if(state.accounts.length)$('eAcc').innerHTML=accOptions(e.acc&&accOf(e.acc)?e.acc:'',inc?'Nessun conto (entrata)':'Nessun conto');
  $('eSplitInfo').hidden=!e.split;if(e.split)$('eSplitInfo').textContent=`👥 Divisa con ${e.split.person}: totale ${euro(e.split.total)}, ${e.split.paid==='me'?'hai pagato tu':'ha pagato '+e.split.person}. Qui c'è solo la tua parte; il resto è in “Chi deve a chi”.`;
  if(!inc){
    if(!state.cats.includes(e.category)){state.cats.push(e.category);renderSelects()}
    renderSelects();$('eCat').querySelector('option[data-orphan]')?.remove();
    if(e.category&&![...$('eCat').options].some(o=>o.value===e.category)){const o=new Option(e.category,e.category);o.dataset.orphan=1;$('eCat').prepend(o)}   // categoria non (più) in elenco: resta visibile e non si perde salvando
    $('eCat').value=e.category;$('eCat').dataset.prev=e.category;
  }
  $('modal').showModal();
  // sul telefono la tastiera aperta subito copre «Salva»: si mette il fuoco sul titolo, l'importo si tocca solo se serve
  if(matchMedia('(pointer:fine)').matches){$('eAmount').focus();$('eAmount').select()}else{const t=$('mTitle');t.tabIndex=-1;t.focus({preventScroll:true})}
}
function closeModal(){if($('modal').open)$('modal').close()}
function saveExpense(){
  const{e,kind}=findItem($('eId').value);
  if(!e){closeModal();toast('Movimento non trovato');return}
  const amount=parseNum($('eAmount').value), date=$('eDate').value;
  // rimborso già registrato (importo negativo, da backup o importazione): resta modificabile e può restare negativo
  const refund=kind==='expenses'&&e.amount<0&&amount<0;
  if(!(amount>0)&&!refund){invalid($('eAmount'),'Inserisci un importo valido');return}
  if(Math.abs(amount)>MAX_AMT){invalid($('eAmount'),'Importo troppo alto: al massimo 1.000.000 €');return}
  if(!DATE_RE.test(date)){invalid($('eDate'),'Inserisci una data valida');return}
  const before=JSON.parse(JSON.stringify(e)),debts0=state.debts.filter(d=>d.exp===e.id&&!d.settled).map(d=>({...d}));
  // spesa divisa: se cambi la tua parte, cambia in proporzione anche quella dell'altra persona (e il totale)
  if(e.split&&e.amount>0&&Math.abs(amount-e.amount)>.004){const f=amount/e.amount;e.split.total=round2(e.split.total*f);for(const d of state.debts)if(d.exp===e.id&&!d.settled){d.amount=round2(d.amount*f);d.u=nowFor(d)}}
  Object.assign(e,{date,amount,note:$('eNote').value.trim(),u:nowFor(e)});
  const tg=$('eTag').value.replace(/\s+/g,' ').trim().slice(0,30);if(tg)e.tag=tg;else delete e.tag;
  if(!$('eAcc').hidden){if($('eAcc').value)e.acc=$('eAcc').value;else delete e.acc}
  // spesa divisa pagata da te: la parte dell'altra persona segue il conto e la data della spesa
  if(e.split?.paid==='me')for(const d of state.debts)if(d.exp===e.id&&!d.settled&&((d.acc||'')!==(e.acc||'')||d.date!==e.date)){d.acc=e.acc||'';d.date=e.date;d.u=nowFor(d)}   // C77: «nessun conto» è '' come in normalize (prima ogni salvataggio ritoccava il debito)
  idxValid=false;
  if(kind==='expenses'&&$('eCat').value&&$('eCat').value!==NEW_CAT)e.category=$('eCat').value;   // un campo vuoto non cancella mai la categoria
  const annCh=kind==='expenses'?annMoved(e,before.date,before.amount):[],after=structuredClone(e),debtsBefore=debts0.map(b=>[b,{...state.debts.find(d=>d.id===b.id)}]);
  closeModal();if(curTab==='dash')tipsLater=true;save();toast(kind==='incomes'?'Entrata aggiornata':'Spesa aggiornata'+(annCh.length?', anche in «Spese annuali»':''),{label:'Annulla',fn:()=>{const x=state[kind].find(v=>v.id===before.id);if(!x)return;undoRec(x,before,after);annBack(annCh);for(const[b,a]of debtsBefore){const d=state.debts.find(v=>v.id===b.id);if(d)undoRec(d,b,a)}idxValid=false;save();toast('Modifica annullata')}});
}
function duplicateExpense(){
  const{e,kind}=findItem($('eId').value);if(!e)return;
  const on=DATE_RE.test($('eDate').value)?$('eDate').value:e.date;
  const[Y,M,D]=on.split('-').map(Number), nk=nextYm(ym(Y,M)), [ny,nm]=nk.split('-').map(Number);
  const date=`${nk}-${pad(Math.min(D,new Date(ny,nm,0).getDate()))}`;
  // B76: copia vera, come «Duplica» della selezione: prima la copia condivideva con l'originale la divisione (cambiando l'importo
  // di una cambiava il totale dell'altra) e la foto (eliminando le foto vecchie, la copia restava con una foto che non c'è più)
  const copy={...JSON.parse(JSON.stringify(e)),id:newId(),date,u:now()};delete copy.rec;delete copy.receipt;delete copy.split;
  // 88: si copia quello che vedi nella finestra (prima le modifiche non ancora salvate si perdevano senza dirlo); l'originale non cambia
  const a=parseNum($('eAmount').value),tg=$('eTag').value.replace(/\s+/g,' ').trim().slice(0,30);
  if(a>0&&a<=MAX_AMT)copy.amount=a;copy.note=$('eNote').value.trim();if(tg)copy.tag=tg;else delete copy.tag;
  if(!$('eAcc').hidden){if($('eAcc').value)copy.acc=$('eAcc').value;else delete copy.acc}
  if(kind==='expenses'&&$('eCat').value&&$('eCat').value!==NEW_CAT)copy.category=$('eCat').value;
  state[kind].push(copy);
  closeModal();save();
  toast('Copiata al '+itDate(date),{label:'Vai',fn:()=>setSel(date)});
}
// Crea una regola ricorrente a partire dalla spesa aperta (dal mese successivo)
// 76: una spesa già fatta (o più, dalla selezione) diventa spesa annuale: si recupera a quote nei 12 mesi dopo
async function annFromExpenses(list){
  const ex=list.filter(e=>e&&!e.rec);if(!ex.length)return toast('Scegli una spesa (le entrate e le ricorrenti non vanno)');
  let made=0,full=0;
  for(const e of ex){
    const old=annList().find(a=>a.lastId===e.id);if(!old&&annList().length>=ANN_MAX){full++;continue}
    const due=idxYm(ymIdx(e.date.slice(0,7))+12);
    const draft=old?null:{name:(e.note||e.category).replace(/\s+/g,' ').trim().slice(0,40),amount:e.amount,day:e.date,due,cat:e.category,lastId:e.id,saved:''};
    if(await openAnnual(old?old.id:null,draft))made++;
  }
  if(full)toast(`${made?made+(made===1?' salvata':' salvate')+', ':''}${full} non ${full===1?'aggiunta':'aggiunte'}: puoi avere al massimo ${ANN_MAX} spese annuali. Eliminane qualcuna e riprova`);   // 81
  else if(made>1)toast(`${made} spese annuali salvate`);
}
// B76: «Rendi ricorrente» e «Spesa annuale» dalla finestra della spesa: se hai cambiato importo, data, nota, categoria o etichetta
// prima si salva la modifica (prima si perdeva e la regola nasceva con i valori vecchi). Campo non valido: si resta nella finestra
function saveIfEdited(){
  const{e,kind}=findItem($('eId').value);if(!e||kind!=='expenses')return null;
  const am=parseNum($('eAmount').value),c=$('eCat').value,tg=$('eTag').value.replace(/\s+/g,' ').trim().slice(0,30);
  const dirty=$('eDate').value!==e.date||!(Math.abs(am-e.amount)<.005)||$('eNote').value.trim()!==(e.note||'')||(c&&c!==NEW_CAT&&c!==e.category)||tg!==(e.tag||'')
    ||(!$('eAcc').hidden&&$('eAcc').value!==(e.acc&&accOf(e.acc)?e.acc:''));
  if(!dirty)return e;
  saveExpense();return $('modal').open?null:findItem(e.id).e||null;
}
function makeRecurring(){
  const e=saveIfEdited();if(!e)return;recFromExpense(e,true);
}
function recFromExpense(e,fromModal){
  if(state.recurring.some(r=>nrm(r.note||r.category)===nrm(e.note||e.category)&&r.amount===e.amount&&(r.end===''||r.end>=todayStr().slice(0,7))))return toast('C\'è già una ricorrente uguale');
  const day=+e.date.slice(8), start=nextYm(e.date.slice(0,7));
  state.recurring.push({id:newId(),day,amount:e.amount,category:e.category,note:e.note,start,end:'',u:now()});
  if(fromModal)closeModal();const n=runRecurring();save();
  toast(`Ricorrente creata: ogni mese il giorno ${day}, dal ${itYm(start)}`+(n?` · ${n===1?'registrata 1 spesa':`registrate ${n} spese`} dei mesi passati`:''),{label:'Vedi',fn:()=>show('budget')});
}

// ---------- Azioni: regole ricorrenti ----------
function resetRecForm(){
  editingRec=null;
  for(const id of['rAmount','rDay','rNote','rEnd'])$(id).value='';
  $('rStart').value=todayStr().slice(0,7);
  $('recFormTitle').textContent='Nuova spesa ricorrente';$('rSave').textContent='＋ Aggiungi ricorrente';$('rCancel').hidden=true;$('recSum').textContent='＋ Nuova spesa ricorrente';
}
function editRec(id){
  const r=state.recurring.find(x=>x.id===id);if(!r)return;
  editingRec=id;
  $('rAmount').value=numIn(r.amount);$('rDay').value=r.day;$('rCat').value=r.category;$('rNote').value=r.note;$('rStart').value=r.start;$('rEnd').value=r.end;
  $('recFormTitle').textContent='Modifica spesa ricorrente';$('rSave').textContent='Salva modifiche';$('rCancel').hidden=false;
  $('recSum').textContent='✎ Modifica: '+String(r.note||r.category).slice(0,40);
  $('recForm').open=true;$('rAmount').focus();
}
function saveRec(){
  const amount=parseNum($('rAmount').value), day=parseInt($('rDay').value), start=$('rStart').value, end=$('rEnd').value;
  if(!(amount>0))return invalid($('rAmount'),'Inserisci un importo valido');
  if(!(day>=1&&day<=31))return invalid($('rDay'),'Il giorno deve essere tra 1 e 31');
  if(!YM_RE.test(start))return invalid($('rStart'),'Indica il mese di partenza');
  if(end&&(!YM_RE.test(end)||end<start))return invalid($('rEnd'),'Il mese finale deve essere dopo quello iniziale');
  if(start<'2000-01')return invalid($('rStart'),'Mese di partenza non valido');
  if(!state.cats.includes($('rCat').value))return invalid($('rCat'),'Scegli la categoria');
  const data={day,amount,category:$('rCat').value,note:$('rNote').value.trim(),start,end,u:now()};
  const back=new Map();
  if(editingRec){const r=state.recurring.find(x=>x.id===editingRec);if(r){
    // 86: i mesi che prima erano fuori dal periodo e ora ci rientrano si registrano di nuovo (le spese tolte restringendo il periodo per sbaglio non tornavano più)
    // «per:<id>» = tolta restringendo il periodo: un mese eliminato a mano (lapide senza segno, o più recente del segno) non torna mai
    for(const id of Object.keys(state.tomb))if(id.startsWith(`r_${r.id}_`)&&state.tomb['per:'+id]>=state.tomb[id]){const k=id.slice(-7);if(k>=start&&(!end||k<=end)){back.set(id,state.tomb[id]);delete state.tomb[id]}}
    Object.assign(r,data,{u:nowFor(r)});
    const pre=`r_${r.id}_`,out=state.expenses.filter(e=>e.id.startsWith(pre)&&(e.id.slice(pre.length)<start||(end&&e.id.slice(pre.length)>end)));
    if(out.length&&confirm(`Ci sono ${out.length} ${out.length===1?'spesa già registrata':'spese già registrate'} da questa regola fuori dal nuovo periodo (${out.map(e=>itYm(e.date.slice(0,7))).join(', ')}).\nLe tolgo?`)){
      for(const e of out){tombstone(e.id,e);state.tomb['per:'+e.id]=state.tomb[e.id]}state.expenses=state.expenses.filter(e=>!out.includes(e));idxValid=false}}}
  else state.recurring.push({id:newId(),...data});
  const wasEdit=!!editingRec;
  resetRecForm();
  const n=applyRecurring();if(back.size)for(const e of state.expenses){const t=back.get(e.id);if(t>=e.u)e.u=t+1}   // più recente della lapide che torna dal cloud
  save();
  toast((wasEdit?'Regola aggiornata (vale per i prossimi mesi)':'Spesa ricorrente aggiunta')+(n?` · ${n===1?'registrata 1 spesa':`registrate ${n} spese`}`:''));
}
function deleteRec(id){
  const i=state.recurring.findIndex(x=>x.id===id);if(i<0)return;
  if(!confirm('Eliminare questa spesa ricorrente?\nLe spese già registrate restano; non ne verranno create di nuove.'))return;
  tombstone(id,state.recurring[i]);state.recurring.splice(i,1);
  if(editingRec===id)resetRecForm();
  save();toast('Spesa ricorrente eliminata');
}

// ---------- PDF cedolini ----------
function attachPdf(key){pdfKey=key;$('pdfPicker').click()}
$('pdfPicker').addEventListener('change',async()=>{
  const f=$('pdfPicker').files[0], key=pdfKey;
  $('pdfPicker').value='';pdfKey=null;$('pdfPicker').accept='application/pdf';
  if(!f||!key)return;
  const img=f.type.startsWith('image/');
  if(!img&&f.type&&f.type!=='application/pdf'||img&&!aiOn()){toast(aiOn()?'Seleziona un PDF o una foto del cedolino':'Seleziona un file PDF');return}
  if(!img&&f.size>8*1024*1024&&!confirm('Il PDF supera gli 8 MB: la sincronizzazione sarà lenta. Continuare?'))return;
  let st;try{st=await storePayslipFile(f)}catch{alert('Errore nella lettura del file.');return}
  const fid=`pdf_${key==='?'?'ced':key}_${Date.now()}`, p={name:f.name||'cedolino',size:st.size,addedAt:new Date().toISOString(),fid};
  if(key==='?'){readPayslip({key:'',p,data:st.data,stored:false});return}
  try{await idb.put(fid,st.data)}catch{p.data=st.data}  // senza IndexedDB resta nei dati locali
  state.payslips[key]=p;stamp('payslips',key);
  if(!persist()){delete state.payslips[key];return}
  render();toast('Cedolino allegato');
  if(aiOn())readPayslip({key,p,data:st.data,stored:true});
});
async function openAttachment(p,type,what){
  const w=window.open('','_blank'); // aperta subito: dopo un'attesa il browser la bloccherebbe come popup
  try{
    let data=await pdfData(p);
    if(!data&&sync){
      toast(`Scarico ${what} dal cloud…`);
      sync.pdfCheckedAt=0;await syncPdfs(true);writeJSON(SYNC_KEY,sync);
      data=await pdfData(p);
    }
    if(!data)throw new Error(sync?`Il file non è ancora stato caricato dal dispositivo su cui l\u2019hai aggiunto: aprilo lì e attendi la sincronizzazione.`:'Il file non è presente su questo dispositivo.');
    if(isPdfData(data))type='application/pdf';else if(/^data:image\//.test(data))type=imgMime(data,'image/jpeg');
    const url=URL.createObjectURL(dataURLtoBlob(data,type.startsWith('image/')?imgMime(data,type):type)); // solo tipi immagine/PDF: niente HTML/script
    if(w)w.location.href=url;else window.open(url,'_blank');
    setTimeout(()=>URL.revokeObjectURL(url),60000);
  }catch(err){w?.close();alert(err.message||'Il file allegato è danneggiato e non può essere aperto.')}
}
function openPdf(key){const p=state.payslips[key];if(p)openAttachment(p,'application/pdf','il cedolino')}
function removePdf(key){
  const p=state.payslips[key];if(!p)return;
  delete state.payslips[key];stamp('payslips',key);
  if(sync){sync.pdfDirty=true;writeJSON(SYNC_KEY,sync)}
  save();
  toast('Cedolino rimosso',{label:'Annulla',fn:()=>{state.payslips[key]=p;stamp('payslips',key);save()}});
}
function dataURLtoBlob(d,type){
  const bin=atob(d.slice(d.indexOf(',')+1)), u=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
  return new Blob([u],{type});
}

// ---------- Scontrini: foto, compressione e lettura ----------
// I motori si caricano solo al primo scontrino: l'app resta leggera per chi non li usa
const TESS_URL='https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.esm.min.js';
let pendingReceipt=null, scanToken=0;

function loadImage(file){
  return new Promise((res,rej)=>{
    const url=URL.createObjectURL(file), img=new Image();
    img.onload=()=>{URL.revokeObjectURL(url);res(img)};
    img.onerror=()=>{URL.revokeObjectURL(url);rej(new Error('Immagine non leggibile: usa una foto JPEG, PNG o HEIC dalla fotocamera'))};
    img.src=url;
  });
}
// Ridimensiona (lato lungo max 1800 px) e comprime in JPEG: ~150–300 KB invece di 3–5 MB
// Qualità delle foto: lato lungo massimo e compressione. WebP dove il browser lo sa creare (≈30% più leggero), altrimenti JPEG.
const PHOTO_Q={low:[1280,.6],normal:[1600,.7],high:[2048,.8]};
// La foto viene decodificata e ridotta dal browser in background (createImageBitmap) e codificata in modo asincrono
// (toBlob): l'interfaccia non si blocca e serve molta meno memoria. Se il browser non lo supporta, metodo classico.
const blobToDataURL=blob=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(r.error);r.readAsDataURL(blob)});
const canvasBlob=(c,type,q)=>new Promise(res=>{try{c.toBlob(b=>res(b),type,q)}catch{res(null)}});
async function decodeScaled(file,max){
  if(typeof createImageBitmap==='function'){
    try{
      const full=await createImageBitmap(file,{imageOrientation:'from-image'});
      const k=Math.min(1,max/Math.max(full.width,full.height)), w=Math.max(1,Math.round(full.width*k)), h=Math.max(1,Math.round(full.height*k));
      if(k===1)return{src:full,w,h,close:()=>full.close?.()};
      const small=await createImageBitmap(full,{resizeWidth:w,resizeHeight:h,resizeQuality:'high'});
      full.close?.();
      return{src:small,w,h,close:()=>small.close?.()};
    }catch{/* passa al metodo classico */}
  }
  const img=await loadImage(file);
  const k=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));
  return{src:img,w:Math.round(img.naturalWidth*k),h:Math.round(img.naturalHeight*k),close:()=>{}};
}
async function compressImage(file,max,q){
  const[dm,dq]=PHOTO_Q[pref('photo')]||PHOTO_Q.normal;max??=dm;q??=dq;
  const im=await decodeScaled(file,max);
  const c=document.createElement('canvas');c.width=im.w;c.height=im.h;
  const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(im.src,0,0,c.width,c.height);im.close();
  let blob=await canvasBlob(c,'image/webp',q);
  if(!blob||blob.type!=='image/webp')blob=await canvasBlob(c,'image/jpeg',q);
  let data;
  if(blob)data=await blobToDataURL(blob);
  else{data=c.toDataURL('image/webp',q);if(!data.startsWith('data:image/webp'))data=c.toDataURL('image/jpeg',q)}
  c.width=c.height=0; // libera subito la memoria (importante su telefono)
  return{data,size:Math.round((data.length-data.indexOf(',')-1)*3/4)};
}
const imgMime=(d,f)=>(/^data:(image\/(?:jpeg|png|webp));/.exec(d)||[])[1]||f;

const titleCase=t=>t.toLowerCase().replace(/(^|[\s'.\-])(\p{L})/gu,(m,a,b)=>a+b.toUpperCase());
// Estrae totale, data e negozio dal testo letto sul dispositivo
function parseReceiptText(text){
  const lines=text.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
  const AMT=/(?<![\d.,])(\d{1,3}(?:\.\d{3})+,\d{2}|\d+[.,]\d{2})(?![\d])/g;
  const amountsIn=l=>[...l.replace(/(\d)\s+([.,])\s*(\d{2})\b/g,'$1$2$3').matchAll(AMT)].map(m=>parseNum(m[1])).filter(n=>n>0&&n<100000);
  const KEY=/(TOTALE|IMPORTO\s+PAGATO|DA\s+PAGARE|TOT\.?\s*EUR|PAGAMENTO\s+(CONTANT|ELETTRONIC|CARTA|BANCOMAT))/i;
  const SKIP=/(IVA|PARZIALE|SUBTOT|SCONT|RISPARMI|PEZZI|ARTICOLI|RESTO|NON\s+RISCOSSO)/i;
  let total=null;
  for(let i=0;i<lines.length&&total==null;i++){
    if(!KEY.test(lines[i])||SKIP.test(lines[i]))continue;
    const a=amountsIn(lines[i]).length?amountsIn(lines[i]):amountsIn(lines[i+1]||'');
    if(a.length)total=a[a.length-1];
  }
  if(total==null){const all=lines.flatMap(amountsIn);if(all.length)total=Math.max(...all)}
  let date='';
  const tomorrow=isoDate((n0=>new Date(n0.getFullYear(),n0.getMonth(),n0.getDate()+1))(new Date()));
  for(const l of lines){
    let mt=l.match(/\b(\d{1,2})\s?[\/.\-]\s?(\d{1,2})\s?[\/.\-]\s?(\d{4}|\d{2})\b/);
    if(!mt){const q=l.match(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/);if(q)mt=[q[0],q[3],q[2],q[1]]}   // R4: anche 2026-11-12 (alcune casse e le ricevute online)
    if(!mt)continue;
    const Y=mt[3].length===2?2000+ +mt[3]:+mt[3], iso=`${Y}-${pad(+mt[2])}-${pad(+mt[1])}`, dt=new Date(iso+'T12:00:00');
    if(!isNaN(dt)&&dt.getDate()===+mt[1]&&Y>=2000&&iso<=tomorrow){date=iso;break}
  }
  const BAD=/(DOCUMENTO|COMMERCIALE|SCONTRINO|FISCALE|P\.?\s?IVA|PARTITA|C\.?\s?F\.|\bVIA\b|VIALE|PIAZZA|\bTEL|CORSO|\bCAP\b|WWW|HTTP|@|BENVENUT|GRAZIE)/i;
  const raw=lines.slice(0,6).find(l=>(l.match(/\p{L}/gu)||[]).length>=3&&!BAD.test(l))||'';
  const merchant=titleCase(raw.replace(/[^\p{L}\d&'.\- ]/gu,' ').replace(/\b(s\.?r\.?l\.?|s\.?p\.?a\.?|s\.?n\.?c\.?|s\.?a\.?s\.?)\b/gi,'').replace(/\s+/g,' ').replace(/^[\s.'&\-]+|[\s.'&\-]+$/g,'').trim()).slice(0,40);
  return{total,date,merchant,text};
}
const CAT_HINTS=[
  ['Cibo - Supermercato',/\b(lidl|coop|conad|esselunga|carrefour|eurospin|despar|aldi|penny|iper|tigre\b|famila|crai\b|sigma\b|bennet|pam\b|panorama|todis|supermercat|market)/i],
  ['Cibo - Caffè/Bar',/\b(bar\b|caff[eè]|pasticceria|autogrill|gelateria|cornetteria|panificio)/i],
  ['Trasporti - Carburante',/\b(eni\b|enilive|q8\b|tamoil|esso\b|shell\b|agip|benzina|gasolio|diesel|carburant)/i],
  ['Trasporti - Pedaggio',/\b(autostrade|pedaggio|telepass|casello)/i],
  ['Alloggio - Hotel',/\b(hotel|albergo|b&b|pernottament)/i],
  ['Casa - Elettrodomestici',/\b(mediaworld|unieuro|euronics|expert|trony|comet)/i],
  ['Bollette',/\b(enel|hera|a2a|iren|acea|bolletta)/i],
];
// Categoria: prima quella usata in passato per lo stesso negozio, poi parole chiave
function guessCategory(merchant,text=''){
  // il nome di una categoria scritto nella frase vince («bolletta gas» → Gas, non Luce)
  {const ws=new Set(nrm(merchant).split(' ').filter(x=>x.length>=3));
    if(ws.size){const hit=state.cats.filter(c=>nrm(subName(c)).split(' ').some(x=>x.length>=3&&ws.has(x)));if(hit.length===1)return hit[0]}}
  const w=merchant.toLowerCase().split(/\s+/)[0]||'';
  if(w.length>=3){
    const counts=Object.create(null);
    for(const e of state.expenses)if(e.note.toLowerCase().startsWith(w))counts[e.category]=(counts[e.category]||0)+1;
    const best=Object.entries(counts).sort((a,b)=>b[1]-a[1])[0];
    if(best)return best[0];
  }
  const head=merchant+' '+text.split('\n').slice(0,8).join(' ');
  for(const[c,re]of CAT_HINTS)if(state.cats.includes(c)&&re.test(head))return c;
  return suggestCat(merchant);
}

// Scala di grigi, contrasto allungato e ingrandimento delle foto piccole: migliora la lettura degli scontrini sbiaditi
async function prepareForOcr(dataUrl){
  const blob=dataURLtoBlob(dataUrl,imgMime(dataUrl,'image/jpeg'));
  const src=typeof createImageBitmap==='function'?await createImageBitmap(blob).catch(()=>null):null;
  const img=src||await loadImage(blob);
  const W=src?src.width:img.naturalWidth, H=src?src.height:img.naturalHeight;
  const k=Math.max(1,Math.min(2,1400/Math.min(W,H)));
  const c=document.createElement('canvas');c.width=Math.round(W*k);c.height=Math.round(H*k);
  const g=c.getContext('2d');
  g.filter='grayscale(1) contrast(1.45)';             // fatto dalla scheda grafica: istantaneo
  const gpu=g.filter&&g.filter!=='none';
  g.drawImage(img,0,0,c.width,c.height);src?.close?.();
  if(!gpu){
    // browser senza filtri: scala di grigi e contrasto a pezzi, lasciando respirare l'interfaccia
    const d=g.getImageData(0,0,c.width,c.height),px=d.data;
    for(let i=0;i<px.length;i+=4){const y=(px[i]*299+px[i+1]*587+px[i+2]*114)/1000|0,v=Math.max(0,Math.min(255,(y-128)*1.45+128));px[i]=px[i+1]=px[i+2]=v;
      if(i%800000===0)await new Promise(r=>setTimeout(r))}
    g.putImageData(d,0,0);
  }
  const out=await canvasBlob(c,'image/png');
  const res=out||c.toDataURL('image/png');
  c.width=c.height=0;
  return res;   // Tesseract accetta sia Blob sia dataURL
}

async function ocrLocal(dataUrl,onProgress){
  const mod=await import(TESS_URL);
  const T=mod.createWorker?mod:mod.default;
  const worker=await T.createWorker('ita',1,{logger:m=>{if(m.status==='recognizing text')onProgress?.(m.progress)}});
  try{const{data}=await worker.recognize(await prepareForOcr(dataUrl));return parseReceiptText(data.text||'')}
  finally{worker.terminate()}
}

function setReceiptBox(title,msg,prog){
  $('aReceipt').hidden=false;
  $('aRecTitle').textContent=title;$('aRecMsg').textContent=msg;
  $('aRecProg').hidden=prog==null;
  if(prog!=null)$('aRecProg').firstElementChild.style.width=Math.round(prog*100)+'%';
}
function clearPendingReceipt(){pendingReceipt=null;scanToken++;$('aReceipt').hidden=true;$('aRecImg').removeAttribute('src');$('aRecTitle').textContent=$('aRecMsg').textContent=''}

async function scanReceipt(file,forceAi){
  const my=++scanToken;
  let img;
  if(file){try{img=await compressImage(file)}catch(err){toast(err.message);return}}
  else{img=pendingReceipt;if(!img?.data)return}
  const adv=!!forceAi||aiOn();
  setKind('exp');if(!addInline()&&!addIsOpen())openAdd(null,true);
  pendingReceipt=img;$('aRecImg').src=img.data;$('aRecAi').hidden=true;$('aRecItems').hidden=true;
  setReceiptBox(adv?'✨ Lettura avanzata dello scontrino…':'Lettura dello scontrino…','Analisi sul dispositivo (al primo uso scarica il motore di lettura)',0);
  $('aReceipt').scrollIntoView({block:'nearest',behavior:SMOOTH()});
  const prog=p=>{if(my===scanToken)setReceiptBox(adv?'✨ Lettura avanzata dello scontrino…':'Lettura dello scontrino…','Analisi sul dispositivo'+(adv?' (fino a due passaggi)':''),p)};
  let r;
  try{r=adv?await aiReadReceipt(img.data,prog):await readReceiptBase(img.data,prog)}
  catch(err){
    if(my!==scanToken)return;logError(err,'lettura scontrino');
    setReceiptBox('📎 Foto allegata','Non sono riuscito a leggere lo scontrino'+(navigator.onLine?'':' (sei offline e il motore di lettura non è ancora stato scaricato)')+': inserisci i dati a mano.',null);
    return;
  }
  if(my!==scanToken||!pendingReceipt)return;
  if(r.total)$('aAmount').value=numIn(r.total);
  if(r.date)$('aDate').value=r.date;
  if(r.merchant&&(!$('aNote').value.trim()||!file))$('aNote').value=r.merchant;
  const cat=guessCategory(r.merchant||'',r.text||'')||(r.chain?catForKw(r.chain.kw):'');
  if(cat){$('aCat').value=cat;$('aCat').dataset.prev=cat}
  const found=[r.total?euro(r.total):'importo non trovato',r.date?itDate(r.date):'data non trovata',r.merchant].filter(Boolean).join(' · ');
  let msg='Controlla i campi qui sopra e premi "Aggiungi spesa".';
  // il totale è confermato da più fonti? altrimenti lo dico chiaramente e mostro le altre cifre lette
  const alt=r.total!=null?[...new Set((r.cands||[]).map(c=>c.v).filter(v=>Math.abs(v-r.total)>.004))].slice(0,2):[];
  const check=r.total==null?'':r.conf>=2?'✓ '+r.how:'⚠ Totale letto una sola volta: controllalo'+(alt.length?' (ho letto anche '+alt.map(euro).join(' e ')+')':'');
  if(adv){
    const extra=[check,r.pay?'pagato '+(r.pay==='carta'||r.pay==='bancomat'?'con '+r.pay:r.pay==='contanti'?'in contanti':'con '+r.pay):'',r.llm?'completato dal modello AI del browser':''].filter(Boolean).join(' · ');
    if(extra)msg=extra+'. '+msg;
    if(r.items?.length>1){const ok=r.total!=null&&Math.abs(r.itemsSum-r.total)<.015;
      $('aRecItems').hidden=false;
      $('aRecItems').querySelector('summary').textContent=`🧾 ${r.items.length} articoli letti · somma ${euro(r.itemsSum)}${ok?' ✓ uguale al totale':''}`;
      $('aRecItems').querySelector('div').innerHTML=r.items.slice(0,60).map(x=>`<div><span>${esc(x.name)}</span><b class="num${x.v<0?' pos':''}">${euro(x.v)}</b></div>`).join('')}
  }else{$('aRecAi').hidden=r.total!=null&&r.conf>=2&&!!r.date;if(check)msg=check+'. '+msg}
  if(r.total!=null&&r.conf<2)msg=msg.replace('Controlla i campi qui sopra e premi','Poi premi');
  setReceiptBox((adv?'✨ ':'📎 ')+'Scontrino letto: '+found,msg,null);
  (r.total&&r.conf>=2?$('btnAdd'):$('aAmount')).focus();
}

// Fotocamera: sul telefono quella di sistema, sul computer la webcam (se c'è), altrimenti scelta del file
const isTouch=()=>matchMedia('(pointer:coarse)').matches;
let camStream=null, camDone=null;
async function takePhoto(nativeInput,onFile){
  if(isTouch()||!navigator.mediaDevices?.getUserMedia){nativeInput.click();return}
  try{
    camStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment',width:{ideal:1920},height:{ideal:1080}},audio:false});
  }catch(err){
    toast(err?.name==='NotAllowedError'?'Accesso alla webcam negato: scegli un file':'Nessuna webcam disponibile: scegli un file');
    $('scanPicker').dataset.target=onFile===scanReceipt?'scan':'edit';$('scanPicker').click();return;
  }
  camDone=onFile;$('camVideo').srcObject=camStream;$('camDlg').showModal();
}
function closeCamera(){camStream?.getTracks().forEach(t=>t.stop());camStream=null;$('camVideo').srcObject=null;if($('camDlg').open)$('camDlg').close()}
function shootCamera(){
  const v=$('camVideo');if(!v.videoWidth){toast('La webcam non è ancora pronta');return}
  const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);
  const done=camDone;closeCamera();
  c.toBlob(b=>{if(b&&done)done(b)},'image/jpeg',.92);
}
const imageFrom=list=>[...(list||[])].find(f=>f.type?.startsWith('image/'));

// Foto nella finestra di modifica
async function renderEditReceipt(e){
  const r=e.receipt, img=$('eRecImg');
  $('eRecAdd').innerHTML='<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21"/></svg>'+(r?'Sostituisci':'Carica');$('eRecRemove').hidden=!r;
  img.hidden=!r;img.removeAttribute('src');
  if(!r){$('eRecTitle').textContent='Nessuna foto dello scontrino';$('eRecMsg').textContent='';return}
  $('eRecTitle').textContent=r.pdf?'📄 Bolletta / documento PDF':'📎 Foto dello scontrino';
  $('eRecMsg').textContent=`${Math.max(1,Math.round(r.size/1024))} KB · tocca la miniatura per ${r.pdf?'aprirlo':'vederla'}`;
  if(r.pdf){img.src=PDF_ICON;return}
  const data=await pdfData(r);
  if($('eId').value!==e.id)return;
  // finché la foto non è su questo dispositivo, al suo posto un'icona di download
  if(data)img.src=data;else img.src='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 52 68"><rect width="52" height="68" rx="10" fill="#8B7CFF" fill-opacity=".16"/><path d="M26 24v16m-7-7 7 7 7-7M18 46h16" stroke="#8B7CFF" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>');
  if(!data) $('eRecMsg').textContent='Non ancora su questo dispositivo: tocca la miniatura per scaricarla';
}
async function attachToExisting(file){
  const{e}=findItem($('eId').value);if(!e||!file)return;
  let img;try{img=await compressImage(file)}catch(err){toast(err.message);return}
  const r={fid:`img_${e.id}_${Date.now()}`,size:img.size};
  try{await idb.put(r.fid,img.data)}catch{r.data=img.data}
  e.receipt=r;e.u=nowFor(e);save();renderEditReceipt(e);toast('Foto allegata');
}
function removeReceipt(){
  const{e}=findItem($('eId').value);if(!e?.receipt)return;
  if(!confirm('Rimuovere la foto dello scontrino da questa spesa?'))return;
  delete e.receipt;e.u=nowFor(e);
  if(sync){sync.pdfDirty=true;writeJSON(SYNC_KEY,sync)}
  save();renderEditReceipt(e);toast('Foto rimossa');
}

// ---------- Import / Export ----------
const isIOS=()=>/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
async function download(name,content,type){
  const blob=content instanceof Blob?content:new Blob([content],{type});
  // App installata su iPhone: i download diretti non funzionano, si usa il pannello Condividi (Salva su File, Mail…)
  if(isIOS()&&navigator.standalone&&navigator.canShare){
    const f=new File([blob],name,{type:blob.type||type});
    if(navigator.canShare({files:[f]})){try{await navigator.share({files:[f],title:name});return}catch(e){if(e.name==='AbortError')return}}
  }
  const a=document.createElement('a'), url=URL.createObjectURL(blob);
  a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
/* R5: stesso testo di JSON.stringify(o) per un oggetto di dati semplice (come una copia dello stato); le liste lunghe si scrivono
   a pezzi con una pausa ogni ~25 ms. Va usata su una COPIA (structuredClone): durante le pause l'app può cambiare i dati */
async function jsonAsync(o){
  if(o===null||typeof o!=='object'||Array.isArray(o)||typeof o.toJSON==='function')return JSON.stringify(o);
  const out=[];let t=performance.now();
  for(const k of Object.keys(o)){const v=o[k];
    if(Array.isArray(v)&&v.length>1000&&typeof v.toJSON!=='function'){const parts=new Array(v.length);
      for(let i=0;i<v.length;i++){const z=JSON.stringify(v[i]);parts[i]=z===undefined?'null':z;if((i&255)===255&&performance.now()-t>25){await yieldNow();t=performance.now()}}
      out.push(JSON.stringify(k)+':['+parts.join(',')+']')}
    else{const z=JSON.stringify(v);if(z!==undefined)out.push(JSON.stringify(k)+':'+z)}}
  return '{'+out.join(',')+'}';
}
async function downloadJson(light,pass){
  if(!state)return;
  // R4: stessa funzione del backup automatico (prima qui mancavano i file dei Documenti: dopo il ripristino su un altro dispositivo erano spariti)
  const prevAt=state.meta.lastBackupAt;state.meta.lastBackupAt=new Date().toISOString();
  let text,missing;try{({text,missing}=await backupJsonText(light))}catch(err){state.meta.lastBackupAt=prevAt;throw err}
  persistLocal();
  const fname=`budget_data_${todayStr()}${light?'_leggero':''}${pass?'_protetto':''}.json`;
  download(fname,pass?await bkEncrypt(text,pass):text,'application/json');
  renderBackupBadge();renderBanner();
  // si dice dove cercare il file e a cosa serve (chi è poco pratico non lo sa)
  toast((light?'Backup leggero scaricato':'Backup scaricato')+(pass?' e protetto da password':'')+`: ${fname}, di solito nella cartella Download. Tienilo: serve a recuperare tutto`+(pass?' (senza la password non si apre)':'')+(missing?` (${missing} allegati non presenti su questo dispositivo)`:'')+'.');
}
/* S1 · Backup protetto da password (facoltativo, proposto di default): AES-GCM 256 con chiave PBKDF2-SHA256 (600.000 passaggi)
   dalla password. L'intestazione (formato, parametri) è legata al contenuto: se qualcuno la cambia il file non si apre.
   I backup in chiaro di prima si ripristinano come sempre. Excel e CSV restano in chiaro (lo dice l'interfaccia). */
const BK_FMT='budget-flow-backup-protetto',BK_ITER=600000,BK_MIN=8;   // scelta dell'utente: almeno 8 caratteri (si consigliano 3-4 parole a caso)
const b64eBig=u8=>{let s='';for(let i=0;i<u8.length;i+=0x8000)s+=String.fromCharCode.apply(null,u8.subarray(i,i+0x8000));return btoa(s)};
const b64dBig=t=>{const s=atob(String(t||'')),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u};
async function bkKey(pass,salt,iter){
  const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(String(pass).normalize('NFC')),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:iter},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
const BK_UNZIP_MAX=1.2e9;   // giudice 73: un file costruito apposta non può espandersi senza limite (un backup vero resta molto sotto)
async function bkGz(u8,zip){
  const rd=u8Stream(u8).pipeThrough(zip?new CompressionStream('gzip'):new DecompressionStream('gzip')).getReader(),parts=[];let n=0;   // R5: a pezzi, senza blocchi lunghi
  for(;;){const{done,value}=await rd.read();if(done)break;n+=value.length;if(n>BK_UNZIP_MAX){try{await rd.cancel()}catch{}throw Object.assign(new Error('backup protetto troppo grande da aprire'),{bk:'fmt'})}parts.push(value)}
  const out=new Uint8Array(n);let o=0;for(const v of parts){out.set(v,o);o+=v.length}return out;
}
const bkHead=o=>JSON.stringify({format:o.format,v:o.v,kdf:{name:o.kdf?.name,hash:o.kdf?.hash,iter:o.kdf?.iter,salt:o.kdf?.salt},enc:{name:o.enc?.name,iv:o.enc?.iv},zip:o.zip||''});
const isBkEnc=d=>!!d&&typeof d==='object'&&d.format===BK_FMT;
async function bkEncrypt(text,pass){
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  let data=new TextEncoder().encode(text),zip='';
  if(typeof CompressionStream==='function'){try{data=await bkGz(data,true);zip='gzip'}catch{}}   // più piccolo (le foto in base64 si comprimono poco, il testo molto)
  const o={format:BK_FMT,v:1,kdf:{name:'PBKDF2',hash:'SHA-256',iter:BK_ITER,salt:b64eBig(salt)},enc:{name:'AES-GCM',iv:b64eBig(iv)},zip};
  const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode(bkHead(o))},await bkKey(pass,salt,BK_ITER),data);
  return JSON.stringify({...o,info:'Backup di Budget Flow protetto da password: si apre solo dall\u2019app (Impostazioni \u203a Backup \u203a Importa backup) con la password scelta.',data:b64eBig(new Uint8Array(ct))});
}
function bkCheck(o){
  const fmt=m=>Object.assign(new Error(m),{bk:'fmt'});
  if(o.v!==1)throw fmt(o.v>1?'il backup protetto è stato creato da una versione più recente dell\u2019app: aggiorna prima l\u2019app':'formato del backup protetto non riconosciuto');
  if(o.kdf?.name!=='PBKDF2'||o.kdf.hash!=='SHA-256'||o.enc?.name!=='AES-GCM'||!(o.kdf.iter>=1e5&&o.kdf.iter<=5e6)||typeof o.data!=='string')throw fmt('formato del backup protetto non riconosciuto');
  if(o.zip&&o.zip!=='gzip')throw fmt('formato del backup protetto non riconosciuto');
  if(o.zip&&typeof DecompressionStream!=='function')throw fmt('questo browser è troppo vecchio per aprire il backup protetto: aggiornalo o usa Chrome, Edge, Firefox o Safari recenti');
}
async function bkDecrypt(o,pass){
  bkCheck(o);
  let pt;
  try{pt=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:b64dBig(o.enc.iv),additionalData:new TextEncoder().encode(bkHead(o))},await bkKey(pass,b64dBig(o.kdf.salt),o.kdf.iter),b64dBig(o.data)))}
  catch{throw Object.assign(new Error('password sbagliata (oppure il file è stato modificato o è rovinato)'),{bk:'pass'})}
  if(o.zip)pt=await bkGz(pt,false);
  return new TextDecoder().decode(pt);
}
// finestra «Proteggi il backup»: la scelta proposta è con la password; «senza password» resta a un tocco
function askBackup(light){
  if(!state)return;
  const d=$('bkDlg');d.dataset.light=light?'1':'';
  $('bkPass1').value=$('bkPass2').value='';$('bkShow').checked=false;bkShowPass(false);$('bkMsg').textContent='';$('bkGo').disabled=false;$('bkPlain').disabled=false;
  $('bkTitle').textContent=light?'Backup leggero (senza foto)':'Backup completo';
  d.showModal();focusSoon('bkPass1',50);
}
function bkShowPass(on){for(const id of['bkPass1','bkPass2'])$(id).type=on?'text':'password'}
function bkClear(){$('bkPass1').value=$('bkPass2').value=''}
let bkIn=null;   // ripristino in corso di un backup protetto: {o,res}
function askBackupPass(o){
  return new Promise(res=>{bkIn={o,res};$('bkInPass').value='';$('bkInMsg').textContent='';$('bkInGo').disabled=false;$('bkInDlg').showModal();focusSoon('bkInPass',50)});
}
(()=>{
  $('bkShow').addEventListener('change',ev=>bkShowPass(ev.target.checked));
  $('bkForm').addEventListener('submit',async ev=>{
    ev.preventDefault();
    const a=$('bkPass1').value,b=$('bkPass2').value;
    if(a.length<BK_MIN){$('bkMsg').textContent=`La password deve avere almeno ${BK_MIN} caratteri.`;$('bkPass1').focus();return}
    if(a!==b){$('bkMsg').textContent='Le due password non coincidono: riscrivila uguale nel secondo campo.';$('bkPass2').focus();return}
    $('bkGo').disabled=$('bkPlain').disabled=true;$('bkMsg').textContent='Protezione del file in corso…';
    try{await downloadJson(!!$('bkDlg').dataset.light,a);$('bkDlg').close()}
    catch(err){logError(err,'backup protetto');$('bkMsg').textContent='Non riuscito: '+(err?.message||err)+'. Puoi riprovare o scaricarlo senza password.'}
    finally{bkClear();$('bkGo').disabled=$('bkPlain').disabled=false}
  });
  $('bkPlain').addEventListener('click',async()=>{const light=!!$('bkDlg').dataset.light;bkClear();$('bkDlg').close();await downloadJson(light)});
  $('bkCancel').addEventListener('click',()=>{bkClear();$('bkDlg').close()});
  $('bkDlg').addEventListener('close',bkClear);
  $('bkInForm').addEventListener('submit',async ev=>{
    ev.preventDefault();if(!bkIn)return;
    const pass=$('bkInPass').value;if(!pass){$('bkInMsg').textContent='Scrivi la password del backup.';return}
    $('bkInGo').disabled=true;$('bkInMsg').textContent='Apertura in corso…';
    try{const t=await bkDecrypt(bkIn.o,pass);const r=bkIn.res;bkIn=null;$('bkInPass').value='';$('bkInDlg').close();r(t)}
    catch(err){if(err?.bk==='pass'){$('bkInMsg').textContent='Password sbagliata: riprova. (I dati attuali non sono cambiati.)';$('bkInPass').select()}
      else{const r=bkIn.res;bkIn=null;$('bkInDlg').close();r(Promise.reject(err))}}
    finally{$('bkInGo').disabled=false}
  });
  $('bkInCancel').addEventListener('click',()=>$('bkInDlg').close());
  $('bkInDlg').addEventListener('close',()=>{$('bkInPass').value='';if(bkIn){const r=bkIn.res;bkIn=null;r(null)}});
})();
$('importFile').addEventListener('change',async()=>{
  const f=$('importFile').files[0];
  $('importFile').value='';
  if(!f)return;
  let data;
  try{
    if(f.size>300*1048576)throw new Error('il file supera 300 MB: non è un backup di Budget Flow (o è troppo grande da leggere sul telefono)');   // S3: niente blocco dell'app con file enormi
    data=JSON.parse(await f.text());
    if(isBkEnc(data)){bkCheck(data);const t=await askBackupPass(data);if(t==null){toast('Importazione annullata: i dati non sono cambiati');return}data=JSON.parse(t)}
    if(!data||typeof data!=='object'||!Array.isArray(data.expenses))throw new Error('struttura non valida: manca "expenses"');
    if((data.schema||1)>SCHEMA)throw new Error('il backup è stato creato da una versione più recente dell\u2019app: aggiorna prima l\u2019app');
  }catch(err){alert('File non valido: '+err.message+'\nI dati esistenti non sono stati modificati.');return}
  // righe che non si possono leggere (data o importo non validi): si dice PRIMA di sostituire
  // righe importate ma da controllare: importi oltre il limite e giorni inesistenti (portati all'ultimo giorno del mese)
  let ok=0,bad=0,sample='',odd='';try{const n=normalize(structuredClone(data));ok=n.expenses.length+n.incomes.length;
    {const big=[...n.expenses,...n.incomes].filter(x=>Math.abs(x.amount)>MAX_AMT).length,fixed=[...data.expenses,...(Array.isArray(data.incomes)?data.incomes:[])].filter(x=>x&&DATE_RE.test(x.date)&&fixDay(x.date)!==x.date).length;
      if(big||fixed)odd=`\n\n⚠ Da controllare dopo l\u2019importazione:${big?`\n· ${big} righe con importi oltre 1.000.000 €`:''}${fixed?`\n· ${fixed} righe con un giorno che non esiste (es. 31 febbraio): spostate all\u2019ultimo giorno del mese`:''}`}bad=Math.max(0,data.expenses.length+(Array.isArray(data.incomes)?data.incomes.length:0)-ok);
    if(bad){const ids=new Set([...n.expenses,...n.incomes].map(x=>x.id)),b=[...data.expenses,...(data.incomes||[])].find(x=>!x||!ids.has(x.id));sample=b?JSON.stringify(b).slice(0,90):''}}catch{}
  if(!confirm(`Sostituire i dati attuali (${state.expenses.length} spese) con quelli del file (${data.expenses.length} spese)?`+(bad?`\n\n⚠ ${bad} righe del file non sono leggibili (data o importo non validi) e NON verranno importate.${sample?'\nEsempio: '+sample:''}`:'')+odd+(sync?'\nLa sostituzione verrà applicata anche agli altri dispositivi sincronizzati.':'')+'\n\nI dati attuali restano salvati per 7 giorni: puoi tornare indietro.'))return;
  if(!await safePreReplace())return;
  replaceAll(data);persist();
  await migratePdfs();runRecurring();render();
  toast('Importati '+state.expenses.length+' movimenti');
});
const safeCell=s=>/^[=+\-@\t\r]/.test(s)?"'"+s:s;
function allMoves(){
  return[...state.expenses.map(e=>({...e,t:'Spesa'})),...state.incomes.map(e=>({...e,category:'',t:'Entrata'}))].sort(byDateDesc);
}
function exportCsv(){
  const rows=[['Tipo','Data','Categoria','Nota','Importo','Etichetta','Conto']];
  // anche gli stipendi del mese (sono entrate: senza, il totale del CSV non torna con quello dell'app)
  const sal=Object.entries(state.salary).filter(([,v])=>v>0).map(([k,v])=>({t:'Stipendio',date:k+'-01',category:'',note:'Stipendio del mese',amount:v}));
  [...allMoves(),...sal].sort(byDateDesc).forEach(e=>rows.push([e.t,itDate(e.date),safeCell(e.category),safeCell(e.note),numIn(e.amount)||'0',safeCell(e.tag||''),safeCell(accOf(e.acc)?.name||'')]));
  const csv='﻿'+rows.map(r=>r.map(c=>'"'+String(c).replace(/"/g,'""')+'"').join(';')).join('\r\n');
  download('budget.csv',csv,'text/csv;charset=utf-8');toast('CSV esportato');
}
// ================================================================
// ESPORTAZIONE EXCEL (.xlsx vero: formule, menu anno, tabelle, grafici)
// Generato interamente nel browser, senza librerie né servizi esterni.
// ================================================================
const XL={
  // testo sicuro per l'XML: via i caratteri di controllo e U+FFFE/U+FFFF (vietati in XML), poi le entità
  esc:s=>(s=String(s??''),/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF&<>"]/.test(s))?s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g,'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])):s,
  // testo dentro un elemento (formule, valori, stringhe): le virgolette non vanno trasformate in &quot; (file più piccolo e più veloce)
  escT:s=>(s=String(s??''),/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF&<>]/.test(s))?s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g,'').replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c])):s,
  col(n){let s='';n++;while(n){const r=(n-1)%26;s=String.fromCharCode(65+r)+s;n=Math.floor((n-1)/26)}return s},
  ref:(c,r)=>XL.col(c)+(r+1),
  num:v=>Number.isInteger(v)?v:+v.toPrecision(12),   // valore salvato senza il rumore della virgola mobile
  abs:(c,r)=>'$'+XL.col(c)+'$'+(r+1),
  serial(iso){const[Y,M,D]=iso.split('-').map(Number);return(Date.UTC(Y,M-1,D)-Date.UTC(1899,11,30))/864e5},
  q:name=>/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)?name:`'${name.replace(/'/g,"''")}'`,
  hex(h,s,l){s/=100;l/=100;const k=n=>(n+h/30)%12,a=s*Math.min(l,1-l),f=n=>l-a*Math.max(-1,Math.min(k(n)-3,Math.min(9-k(n),1)));
    return[f(0),f(8),f(4)].map(x=>Math.round(x*255).toString(16).padStart(2,'0')).join('').toUpperCase()},
};
// colori della categoria come nel tema chiaro dell'app (il file si guarda su fondo bianco, anche se l'app è in tema scuro)
const xlCatColor=name=>{const c=catColor(name,true);if(c.startsWith('#'))return c.slice(1,7).toUpperCase();const m=c.match(/hsl\((\d+) (\d+)% (\d+)%\)/);return m?XL.hex(+m[1],+m[2],+m[3]):'6C63FF'};
// tavolozza del file, la stessa dell'app: blu notte, indaco, viola, verde acqua (entrate), corallo (spese)
const XP={ink:'0B1433',indigo:'3B4FD8',violet:'6C63FF',teal:'2BAAB0',coral:'FF7A62',amber:'F2B84B',muted:'566086',grid:'E1E6F3',soft:'C7CEEA'};
const XL_RANK=['3B4FD8','2BAAB0','FF7A62','F2B84B','6C63FF','2E9E6A','E0559B','8C6D46','A3ADD6'];   // ciambella: 8 categorie principali + «Altre» (grigio)

// Stili (indici in cellXfs). 0-18 come prima; 19-41 dashboard, indice, stampa; 42-52 celle da compilare (gialle), mesi, tassi, avvisi.
const WDAY=['dom','lun','mar','mer','gio','ven','sab'];
const XS={def:0,title:1,head:2,money:3,moneyT:4,date:5,pct:6,pctT:7,input:8,muted:9,labelT:10,int:11,moneyG:12,kpiL:13,kpiV:14,intT:15,sub:16,text:17,link:18,
  back:19,cardL:20,cardV:21,cardP:22,cardS:23,section:24,linkC:25,gridY:26,gridE:27,moneyZ:28,cardSm:29,cardSi:30,cardSp:31,cardSb:32,cardSn:33,headL:34,rank:35,dateK:36,intK:37,helper:38,yearF:39,cardSo:40,moneyK:41,
  ym:42,inMoney:43,inNum:44,inDate:45,tan:46,inTan:47,inMonth:48,warn:49,headYm:50,inYm:51,monthF:52};
const XL_STYLES=(()=>{
  const F=(o)=>`<font>${o.b?'<b/>':''}${o.i?'<i/>':''}${o.u?'<u/>':''}<sz val="${o.sz||11}"/><color rgb="FF${o.c||'1E2541'}"/><name val="Calibri"/><family val="2"/></font>`;
  const fonts=[F({}),F({b:1,sz:18,c:XP.ink}),F({b:1,c:'FFFFFF'}),F({b:1,c:XP.ink}),F({i:1,sz:10,c:XP.muted}),F({c:'0E7C7B'}),F({b:1,sz:13,c:XP.ink}),F({b:1,sz:12,c:XP.indigo}),
    F({u:1,c:XP.indigo}),F({b:1,sz:9,c:XP.muted}),F({b:1,sz:20,c:XP.ink}),F({i:1,sz:9,c:XP.muted}),F({u:1,sz:9,c:XP.indigo}),F({b:1,sz:14,c:XP.indigo}),F({b:1,c:XP.indigo}),F({b:1,c:'B42318'})];
  const solid=h=>`<fill><patternFill patternType="solid"><fgColor rgb="FF${h}"/><bgColor indexed="64"/></patternFill></fill>`;
  const fills=['<fill><patternFill patternType="none"/></fill>','<fill><patternFill patternType="gray125"/></fill>',solid(XP.indigo),solid('FFF8D6'),solid('E8ECF8'),solid('F4F6FC'),solid('EEF1F9')];
  const side=(n,st,h)=>st?`<${n} style="${st}"><color rgb="FF${h}"/></${n}>`:`<${n}/>`;
  const B=(l,r,t,b,st='thin',h='D5DBF0')=>`<border>${side('left',l&&st,h)}${side('right',r&&st,h)}${side('top',t&&st,h)}${side('bottom',b&&st,h)}<diagonal/></border>`;
  const borders=[B(0,0,0,0),B(1,1,1,1,'medium',XP.violet),B(0,0,1,0,'thin',XP.indigo),B(1,1,1,0),B(1,1,0,0),B(1,1,0,1),B(0,0,0,1,'medium',XP.indigo),B(1,1,1,1)];
  // numFmt: 164 euro, 165 data, 166 %, 167 euro interi, 168 euro con «–» per lo zero, 169-174 testi delle tessere (il testo sta nel formato: niente TEXT(), che cambia con la lingua)
  const nf=['#,##0.00\\ "€"','dd/mm/yyyy','0.0%','#,##0\\ "€"','#,##0.00\\ "€";\\-#,##0.00\\ "€";"–"','"media mensile "#,##0\\ "€"','"di cui stipendi "#,##0\\ "€"',
    '0%" delle entrate";\\-0%" delle entrate";"nessun risparmio"','"restano "#,##0\\ "€";"oltre il budget di "#,##0\\ "€";"budget esaurito"','#,##0" spese registrate"','"nel mese: "#,##0\\ "€"','mm/yyyy','0.0##','mmmm\\ yyyy'];   // 175 mese, 176 tasso, 177 mese per esteso
  const X=(o)=>{const a=o.al?`<alignment${o.al}/>`:'';return `<xf numFmtId="${o.n||0}" fontId="${o.f||0}" fillId="${o.fi||0}" borderId="${o.b||0}" xfId="0"${o.n?' applyNumberFormat="1"':''}${o.f?' applyFont="1"':''}${o.fi?' applyFill="1"':''}${o.b?' applyBorder="1"':''}${a?' applyAlignment="1"':''}>${a}</xf>`};
  const C=' horizontal="center" vertical="center"',L1=' horizontal="left" vertical="center" indent="1"';
  const xfs=[X({}),X({f:1,al:' vertical="center"'}),X({f:2,fi:2,al:C+' wrapText="1"'}),X({n:164}),X({n:164,f:3,fi:4,b:2}),X({n:165,al:' horizontal="center"'}),X({n:166}),X({n:166,f:3,fi:4,b:2}),
    X({f:6,fi:3,b:1,al:C}),X({f:4}),X({f:3,fi:4,b:2}),X({n:1,al:' horizontal="center"'}),X({n:164,f:5}),X({f:3}),X({n:164,f:6}),X({n:1,f:3,fi:4,b:2,al:' horizontal="center"'}),X({f:7}),X({}),X({f:8}),
    /*19 back*/X({f:12,al:' horizontal="right"'}),/*20 cardL*/X({f:9,fi:5,b:3,al:' horizontal="left" vertical="bottom" indent="1"'}),/*21 cardV*/X({n:167,f:10,fi:5,b:4,al:L1}),/*22 cardP*/X({n:166,f:10,fi:5,b:4,al:L1}),
    /*23 cardS*/X({f:11,fi:5,b:5,al:' horizontal="left" vertical="top" indent="1"'}),/*24 section*/X({f:13,b:6,al:' vertical="bottom"'}),/*25 linkC*/X({f:8,fi:6,b:7,al:C}),/*26 gridY*/X({f:3,fi:6,b:7,al:C}),/*27 gridE*/X({f:4,b:7,al:C}),
    /*28 moneyZ*/X({n:168}),/*29 cardSm*/X({n:169,f:11,fi:5,b:5,al:' horizontal="left" vertical="top" indent="1"'}),/*30 cardSi*/X({n:170,f:11,fi:5,b:5,al:' horizontal="left" vertical="top" indent="1"'}),
    /*31 cardSp*/X({n:171,f:11,fi:5,b:5,al:' horizontal="left" vertical="top" indent="1"'}),/*32 cardSb*/X({n:172,f:11,fi:5,b:5,al:' horizontal="left" vertical="top" indent="1"'}),/*33 cardSn*/X({n:173,f:11,fi:5,b:5,al:' horizontal="left" vertical="top" indent="1"'}),
    /*34 headL*/X({f:2,fi:2,al:' horizontal="left" vertical="center" indent="1"'}),/*35 rank*/X({f:4,al:' horizontal="center"'}),/*36 dateK*/X({n:165,f:6,al:' horizontal="left"'}),/*37 intK*/X({n:3,f:6,al:' horizontal="left"'}),
    /*38 helper*/X({f:4}),/*39 yearF*/X({f:6,fi:6,b:7,al:C}),/*40 cardSo*/X({n:174,f:11,fi:5,b:5,al:' horizontal="left" vertical="top" indent="1"'}),/*41 moneyK*/X({n:164,f:6,al:' horizontal="left"'}),
    /*42 ym*/X({n:175,al:' horizontal="left"'}),/*43 inMoney*/X({n:164,fi:3}),/*44 inNum*/X({fi:3,al:' horizontal="left"'}),/*45 inDate*/X({n:165,fi:3,al:' horizontal="left"'}),
    /*46 tan*/X({n:176}),/*47 inTan*/X({n:176,fi:3}),/*48 inMonth*/X({n:177,f:6,fi:3,b:1,al:C}),/*49 warn*/X({f:15}),/*50 headYm*/X({n:175,f:2,fi:2,al:C}),
    /*51 inYm*/X({n:175,fi:3,al:' horizontal="left"'}),/*52 monthF*/X({n:177,f:6,fi:6,b:7,al:C})];
  const dx=(font,fill)=>`<dxf>${font?`<font><b/><color rgb="FF${font}"/></font>`:''}${fill?`<fill><patternFill patternType="solid"><bgColor rgb="FF${fill}"/></patternFill></fill>`:''}</dxf>`;
  // dxf: 0 negativo (rosso), 1 oltre il budget (rosso su rosa), 2 righe alternate, 3 OK (verde), 4 attenzione (ambra), 5 riga a zero (testo grigio chiaro)
  const dxfs=[dx('C62828'),dx('B42318','FDE7E4'),'<dxf><fill><patternFill patternType="solid"><bgColor rgb="FFF6F8FD"/></patternFill></fill></dxf>',dx('0E7C66','E3F5EF'),dx('8A5A00','FFF2CC'),'<dxf><font><color rgb="FFA3ABC4"/></font></dxf>'];
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="${nf.length}">${nf.map((f,i)=>`<numFmt numFmtId="${164+i}" formatCode="${XL.esc(f)}"/>`).join('')}</numFmts>
<fonts count="${fonts.length}">${fonts.join('')}</fonts>
<fills count="${fills.length}">${fills.join('')}</fills>
<borders count="${borders.length}">${borders.join('')}</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
<dxfs count="${dxfs.length}">${dxfs.join('')}</dxfs>
<tableStyles count="0" defaultTableStyle="TableStyleMedium2" defaultPivotStyle="PivotStyleLight16"/>
</styleSheet>`})();
// regole di formattazione condizionale pronte (PRIO = priorità, assegnata dal foglio)
const XCF={
  neg:'<cfRule type="cellIs" dxfId="0" priority="PRIO" operator="lessThan"><formula>0</formula></cfRule>',
  over:'<cfRule type="cellIs" dxfId="1" priority="PRIO" operator="greaterThan"><formula>1</formula></cfRule>',
  zebra:'<cfRule type="expression" dxfId="2" priority="PRIO"><formula>MOD(ROW(),2)=0</formula></cfRule>',
  // righe alternate solo dove c'è qualcosa (per le tabelle che crescono: anche le righe aggiunte dopo si colorano)
  zebraIf:(c0)=>`<cfRule type="expression" dxfId="2" priority="PRIO"><formula>AND(MOD(ROW(),2)=0,${c0}&lt;&gt;"")</formula></cfRule>`,
  bar:(h=XP.violet,a='<cfvo type="min"/><cfvo type="max"/>')=>`<cfRule type="dataBar" priority="PRIO"><dataBar>${a}<color rgb="FF${h}"/></dataBar></cfRule>`,
  text:(t,dxf)=>`<cfRule type="cellIs" dxfId="${dxf}" priority="PRIO" operator="equal"><formula>"${t}"</formula></cfRule>`,
  // riga senza spese nel periodo scelto: testo grigio chiaro (come l'app, che in Analisi non mostra le voci a 0 €); segue i dati, non si nasconde nulla
  zero:f=>`<cfRule type="expression" dxfId="5" priority="PRIO"><formula>${XL.esc(f)}</formula></cfRule>`,
};

class XSheet{
  constructor(name,tab){this.name=name;this.tab=tab;this.links=[];this.rows=[];this.colW=[];this.merges=[];this.cf=[];this.dv=[];this.charts=[];this.tables=[];this.freeze=null;this.autoFilter=null;this.prio=1;
    this.rowH=[];this.hidden=new Set();this.group=null;this.zoom=100;this.print={orient:'landscape',titles:null};this.active=null}
  set(c,r,v,s=0,f){(this.rows[r]??=[])[c]={v,s,f};return this}
  width(c,w){this.colW[c]=w;return this}
  cfRule(sqref,rule){this.cf.push(`<conditionalFormatting sqref="${sqref}">${rule.replace('PRIO',this.prio++)}</conditionalFormatting>`)}
  link(c,r,text,loc,s=XS.link){this.set(c,r,text,s);this.links.push({ref:XL.ref(c,r),loc,text});return this}
  height(r,h){this.rowH[r]=h;return this}
}

// Grafici (DrawingML). series: [{name, ref, cache:[], color}], cat:{ref, cache:[]}
// Testi in Calibri grigio-blu, griglia leggera, niente bordi pesanti: si leggono bene anche stampati.
const XC={
  strRef:(ref,arr)=>`<c:strRef><c:f>${XL.esc(ref)}</c:f><c:strCache><c:ptCount val="${arr.length}"/>${arr.map((v,i)=>`<c:pt idx="${i}"><c:v>${XL.esc(v)}</c:v></c:pt>`).join('')}</c:strCache></c:strRef>`,
  numRef:(ref,arr)=>`<c:numRef><c:f>${XL.esc(ref)}</c:f><c:numCache><c:formatCode>General</c:formatCode><c:ptCount val="${arr.length}"/>${arr.map((v,i)=>Number.isFinite(v)?`<c:pt idx="${i}"><c:v>${XL.num(v)}</c:v></c:pt>`:'').join('')}</c:numCache></c:numRef>`,
  fill:hex=>`<c:spPr><a:solidFill><a:srgbClr val="${hex}"/></a:solidFill></c:spPr>`,
  noLine:'<c:spPr><a:ln><a:noFill/></a:ln></c:spPr>',
  txPr:(sz=900,c=XP.muted,b=0)=>`<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="${sz}" b="${b}"><a:solidFill><a:srgbClr val="${c}"/></a:solidFill><a:latin typeface="Calibri"/></a:defRPr></a:pPr><a:endParaRPr lang="it-IT"/></a:p></c:txPr>`,
  title:t=>`<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="1200" b="1"/></a:pPr><a:r><a:rPr lang="it-IT" sz="1200" b="1"><a:solidFill><a:srgbClr val="${XP.ink}"/></a:solidFill><a:latin typeface="Calibri"/></a:rPr><a:t>${XL.esc(t)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title><c:autoTitleDeleted val="0"/>`,
  // etichette dei dati (pos: outEnd per colonne/barre affiancate; vuoto per ciambella e serie impilate)
  lbls:({fmt='#,##0 "€";-#,##0 "€";',pos='',val=1,pct=0,sz=800,color=XP.ink}={})=>`<c:dLbls><c:numFmt formatCode="${XL.esc(fmt)}" sourceLinked="0"/><c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr>${XC.txPr(sz,color)}${pos?`<c:dLblPos val="${pos}"/>`:''}<c:showLegendKey val="0"/><c:showVal val="${val}"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="${pct}"/><c:showBubbleSize val="0"/></c:dLbls>`,
  catAx:({pos='b',reverse=false,rot=0,skip=0}={})=>`<c:catAx><c:axId val="500"/><c:scaling><c:orientation val="${reverse?'maxMin':'minMax'}"/></c:scaling><c:delete val="0"/><c:axPos val="${pos}"/><c:numFmt formatCode="General" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="low"/><c:spPr><a:ln w="9525"><a:solidFill><a:srgbClr val="${XP.soft}"/></a:solidFill></a:ln></c:spPr>${rot?`<c:txPr><a:bodyPr rot="${rot}" vert="horz"/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="900"><a:solidFill><a:srgbClr val="${XP.muted}"/></a:solidFill></a:defRPr></a:pPr><a:endParaRPr lang="it-IT"/></a:p></c:txPr>`:XC.txPr()}<c:crossAx val="600"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/>${skip>1?`<c:tickLblSkip val="${skip}"/><c:tickMarkSkip val="${skip}"/>`:''}<c:noMultiLvlLbl val="0"/></c:catAx>`,
  // etichette ruotate solo se non ci stanno (più di 6 voci lunghe): i mesi brevi «Gen…Dic» restano dritti
  rot:cat=>cat.cache.length>6&&cat.cache.some(v=>String(v).length>4)?-2700000:0,
  // luminosità di un colore: sulle fette chiare l'etichetta va scura (bianco su giallo/grigio non si legge)
  light:hex=>{const n=parseInt(hex,16),r=n>>16,g=n>>8&255,b=n&255;return(0.299*r+0.587*g+0.114*b)/255>0.62},
  valAx:({pos='l',fmt='#,##0 "€"',crossMax=false,del=false}={})=>`<c:valAx><c:axId val="600"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="${del?1:0}"/><c:axPos val="${pos}"/><c:majorGridlines><c:spPr><a:ln w="6350"><a:solidFill><a:srgbClr val="${XP.grid}"/></a:solidFill></a:ln></c:spPr></c:majorGridlines><c:numFmt formatCode="${XL.esc(fmt)}" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/>${XC.noLine}${XC.txPr()}<c:crossAx val="500"/><c:crosses val="${crossMax?'max':'autoZero'}"/><c:crossBetween val="between"/></c:valAx>`,
  axes:(o={})=>XC.catAx(o.cat)+XC.valAx(o.val),
  wrap:(title,plot,legend=true)=>`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><c:date1904 val="0"/><c:lang val="it-IT"/><c:roundedCorners val="0"/><c:chart>${XC.title(title)}<c:plotArea><c:layout/>${plot}<c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr></c:plotArea>${legend?`<c:legend><c:legendPos val="${legend===true?'b':legend}"/><c:overlay val="0"/>${XC.txPr(900)}</c:legend>`:''}<c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart><c:spPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:ln w="9525"><a:solidFill><a:srgbClr val="${XP.grid}"/></a:solidFill></a:ln></c:spPr>${XC.txPr()}</c:chartSpace>`,
  barSer:(series,cat,{labels,pts,lblPos}={})=>series.map((s,i)=>`<c:ser><c:idx val="${i}"/><c:order val="${i}"/><c:tx><c:v>${XL.esc(s.name)}</c:v></c:tx>${XC.fill(s.color)}<c:invertIfNegative val="0"/>${pts&&i===0?pts.map((c,k)=>`<c:dPt><c:idx val="${k}"/><c:invertIfNegative val="0"/><c:bubble3D val="0"/>${XC.fill(c)}</c:dPt>`).join(''):''}${labels?XC.lbls({pos:lblPos}):''}<c:cat>${XC.strRef(cat.ref,cat.cache)}</c:cat><c:val>${XC.numRef(s.ref,s.cache)}</c:val></c:ser>`).join(''),
  // con più di 24 punti (es. le rate di un mutuo) niente pallini: la linea si legge meglio
  lineSer:(series,cat,off=0)=>series.map((s,i)=>`<c:ser><c:idx val="${i+off}"/><c:order val="${i+off}"/><c:tx><c:v>${XL.esc(s.name)}</c:v></c:tx><c:spPr><a:ln w="${cat.cache.length>24?22225:28575}" cap="rnd"><a:solidFill><a:srgbClr val="${s.color}"/></a:solidFill><a:round/></a:ln></c:spPr>${cat.cache.length>24?'<c:marker><c:symbol val="none"/></c:marker>':`<c:marker><c:symbol val="circle"/><c:size val="5"/><c:spPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:ln w="15875"><a:solidFill><a:srgbClr val="${s.color}"/></a:solidFill></a:ln></c:spPr></c:marker>`}<c:cat>${XC.strRef(cat.ref,cat.cache)}</c:cat><c:val>${XC.numRef(s.ref,s.cache)}</c:val><c:smooth val="0"/></c:ser>`).join(''),
  // colonne (dir col) o barre orizzontali (dir bar, la prima voce in alto); pts = un colore per ogni voce (una sola serie)
  bar(title,cat,series,{stacked=false,dir='col',labels=false,pts=null,legend}={}){
    const hz=dir==='bar',lblPos=labels&&!stacked?'outEnd':'';
    return XC.wrap(title,`<c:barChart><c:barDir val="${dir}"/><c:grouping val="${stacked?'stacked':'clustered'}"/><c:varyColors val="0"/>${XC.barSer(series,cat,{labels,pts,lblPos})}<c:gapWidth val="${stacked?50:hz?40:70}"/>${stacked?'<c:overlap val="100"/>':series.length>1?'<c:overlap val="-10"/>':''}<c:axId val="500"/><c:axId val="600"/></c:barChart>${XC.axes(hz?{cat:{pos:'l',reverse:true},val:{pos:'b',crossMax:true,del:labels}}:{cat:{rot:XC.rot(cat)}})}`,legend??(series.length>1));
  },
  // skip: un'etichetta ogni N voci (es. 12 = una per anno di rate)
  line(title,cat,series,{skip=0}={}){
    return XC.wrap(title,`<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>${XC.lineSer(series,cat)}<c:marker val="1"/><c:axId val="500"/><c:axId val="600"/></c:lineChart>${XC.axes({cat:{rot:skip?0:XC.rot(cat),skip}})}`,series.length>1);
  },
  // colonne + linea sugli stessi assi (es. entrate e spese in colonna, saldo come linea)
  combo(title,cat,bars,lines){
    return XC.wrap(title,`<c:barChart><c:barDir val="col"/><c:grouping val="clustered"/><c:varyColors val="0"/>${XC.barSer(bars,cat)}<c:gapWidth val="60"/><c:overlap val="-10"/><c:axId val="500"/><c:axId val="600"/></c:barChart><c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>${XC.lineSer(lines,cat,bars.length)}<c:marker val="1"/><c:axId val="500"/><c:axId val="600"/></c:lineChart>${XC.axes({cat:{rot:XC.rot(cat)}})}`);
  },
  doughnut(title,cat,s,colors){
    const pts=colors.map((c,i)=>`<c:dPt><c:idx val="${i}"/><c:bubble3D val="0"/><c:spPr><a:solidFill><a:srgbClr val="${c}"/></a:solidFill><a:ln w="12700"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:ln></c:spPr></c:dPt>`).join('');
    return XC.wrap(title,`<c:doughnutChart><c:varyColors val="1"/><c:ser><c:idx val="0"/><c:order val="0"/><c:tx><c:v>${XL.esc(s.name)}</c:v></c:tx>${pts}${XC.lbls({fmt:'0%;;',val:0,pct:1,color:'FFFFFF',sz:800}).replace('<c:dLbls>','<c:dLbls>'+colors.map((c,i)=>XC.light(c)?`<c:dLbl><c:idx val="${i}"/><c:numFmt formatCode="0%;;" sourceLinked="0"/><c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr>${XC.txPr(800,XP.ink,1)}<c:showLegendKey val="0"/><c:showVal val="0"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="1"/><c:showBubbleSize val="0"/></c:dLbl>`:'').join(''))}<c:cat>${XC.strRef(cat.ref,cat.cache)}</c:cat><c:val>${XC.numRef(s.ref,s.cache)}</c:val></c:ser><c:firstSliceAng val="0"/><c:holeSize val="55"/></c:doughnutChart>`,'r');
  },
  pie(title,cat,s,colors){return XC.doughnut(title,cat,s,colors)},
};

// --- ZIP (con compressione nativa del browser se disponibile) ---
const CRC_T=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
/* B5-1: stesso CRC, 8 byte alla volta (tabelle «slicing-by-8»): molto più veloce sui fogli grandi */
const CRC_T8=(()=>{const T=new Uint32Array(2048);T.set(CRC_T);for(let n=0;n<256;n++){let c=CRC_T[n];for(let k=1;k<8;k++){c=CRC_T[c&255]^(c>>>8);T[k*256+n]=c}}return T})();
const crc32=u=>{const T=CRC_T8,n=u.length;let c=0xFFFFFFFF,i=0;
  for(const e=n-7;i<e;i+=8){const a=c^(u[i]|u[i+1]<<8|u[i+2]<<16|u[i+3]<<24),b=u[i+4]|u[i+5]<<8|u[i+6]<<16|u[i+7]<<24;
    c=T[1792+(a&255)]^T[1536+(a>>>8&255)]^T[1280+(a>>>16&255)]^T[1024+(a>>>24)]^T[768+(b&255)]^T[512+(b>>>8&255)]^T[256+(b>>>16&255)]^T[b>>>24]}
  for(;i<n;i++)c=CRC_T[(c^u[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0};
// R5: CRC a pezzi (stesso valore di crc32 sul tutto): ogni pezzo riparte dal valore del precedente
function crc32More(u,prev){const T=CRC_T8,n=u.length;let c=(prev^0xFFFFFFFF)>>>0,i=0;
  for(const e=n-7;i<e;i+=8){const a=c^(u[i]|u[i+1]<<8|u[i+2]<<16|u[i+3]<<24),b=u[i+4]|u[i+5]<<8|u[i+6]<<16|u[i+7]<<24;
    c=T[1792+(a&255)]^T[1536+(a>>>8&255)]^T[1280+(a>>>16&255)]^T[1024+(a>>>24)]^T[768+(b&255)]^T[512+(b>>>8&255)]^T[256+(b>>>16&255)]^T[b>>>24]}
  for(;i<n;i++)c=CRC_T[(c^u[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0}
/* R5: un foglio lungo (Movimenti con decine di migliaia di righe) diventa byte a pezzi di ~512 K caratteri, con le pause:
   prima testo→byte e CRC di tutto il foglio in un colpo (oltre 1 s di blocco sul telefono con 50.000 spese). Stessi byte:
   i tagli non cadono mai in mezzo a una coppia surrogata (emoji). */
async function encodeBig(text,enc,t){
  const CH=1<<19;if(text.length<=CH){const u=enc.encode(text);return[u,crc32(u)]}
  const L=[];let tot=0,c=0;
  for(let p=0;p<text.length;){let q=Math.min(text.length,p+CH);const h=text.charCodeAt(q-1);if(q<text.length&&h>=0xD800&&h<=0xDBFF)q--;
    const u=enc.encode(text.slice(p,q));L.push(u);tot+=u.length;c=crc32More(u,c);p=q;await xlBreath(t)}
  const out=new Uint8Array(tot);let o=0;for(const u of L){out.set(u,o);o+=u.length}
  return[out,c];
}
// B5-1: pausa di un attimo ogni ~40 ms di lavoro (esportazione Excel): il telefono resta reattivo e l'avviso «Preparo il file Excel…» si aggiorna
const xlBreath=async t=>{if(Date.now()-t.at>40){await new Promise(r=>setTimeout(r,0));t.at=Date.now()}};
/* R5: i byte da comprimere entrano a pezzi da 64 KB con una pausa ogni 4 pezzi. Prima: new Blob([u]).stream() copiava tutto
   in un colpo e la compressione (che gira nel thread della pagina) andava avanti senza pause: con 50.000 spese l'Excel
   bloccava il telefono più di 1 s di fila. Stessi byte compressi (lo stream di compressione non dipende da come arrivano i pezzi). */
const yieldNow=()=>new Promise(r=>{const ch=new MessageChannel();ch.port1.onmessage=()=>r();ch.port2.postMessage(0)});
function u8Stream(u){let o=0,k=0;return new ReadableStream({async pull(c){if(o>=u.length){c.close();return}if(++k%4===0)await yieldNow();c.enqueue(u.subarray(o,o+=65536))}},{highWaterMark:0})}
const packStream=async(u,ts)=>new Uint8Array(await new Response(u8Stream(u).pipeThrough(ts)).arrayBuffer());
async function deflate(u){
  if(typeof CompressionStream==='undefined')return null;
  try{return await packStream(u,new CompressionStream('deflate-raw'))}catch{return null}
}
async function zip(files){
  const enc=new TextEncoder(), parts=[], central=[];let off=0;
  // compressione di tutte le parti insieme (il browser lavora in parallelo): molto più veloce che una alla volta
  const raws=[],crcs=[],t={at:Date.now()};
  for(const[,text]of files){const[u,c]=await encodeBig(text,enc,t);raws.push(u);crcs.push(c);await xlBreath(t)}   // B5-1: a pezzi, non tutto in un colpo
  /* R5: parti piccole a gruppi di 32 (in parallelo), quelle grandi da sole e a pezzi, con le pause di xlBreath.
     Prima tutte insieme: oltre 2.600 compressioni nello stesso compito, fino a 2-4 s di blocco con 50.000 spese */
  const comps=new Array(raws.length);let batch=[];
  for(let i=0;i<raws.length;i++){
    if(raws[i].length>262144)comps[i]=await deflate(raws[i]);
    else{batch.push(deflate(raws[i]).then(z=>{comps[i]=z}));if(batch.length>=32){await Promise.all(batch);batch=[]}}
    await xlBreath(t)}
  await Promise.all(batch);
  for(let fi=0;fi<files.length;fi++){
    const name=files[fi][0], nm=enc.encode(name), raw=raws[fi], crc=crcs[fi], comp=comps[fi], data=comp||raw, method=comp?8:0;
    const h=new DataView(new ArrayBuffer(30));
    h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(8,method,true);h.setUint16(10,0,true);h.setUint16(12,0x21,true);
    h.setUint32(14,crc,true);h.setUint32(18,data.length,true);h.setUint32(22,raw.length,true);h.setUint16(26,nm.length,true);h.setUint16(28,0,true);
    parts.push(new Uint8Array(h.buffer),nm,data);
    const c=new DataView(new ArrayBuffer(46));
    c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint16(10,method,true);c.setUint16(12,0,true);c.setUint16(14,0x21,true);
    c.setUint32(16,crc,true);c.setUint32(20,data.length,true);c.setUint32(24,raw.length,true);c.setUint16(28,nm.length,true);c.setUint32(42,off,true);
    central.push(new Uint8Array(c.buffer),nm);
    off+=30+nm.length+data.length;
  }
  const size=central.reduce((s,p)=>s+p.length,0), e=new DataView(new ArrayBuffer(22));
  e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,size,true);e.setUint32(16,off,true);
  return new Blob([...parts,...central,new Uint8Array(e.buffer)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}

// --- Cartella di lavoro ---
// Ordine degli elementi come vuole lo schema OOXML (Excel apre in «riparazione» se l'ordine è sbagliato):
// worksheet: sheetPr, dimension, sheetViews, sheetFormatPr, cols, sheetData, autoFilter, mergeCells, conditionalFormatting,
// dataValidations, hyperlinks, printOptions, pageMargins, pageSetup, headerFooter, drawing, tableParts. Controllo: dev/tests/xlsx_check.js
// names: [{name, ref}] nomi definiti della cartella (elenchi dei menu a tendina); qui si aggiungono titoli di stampa e filtri.
async function buildXlsx(sheets,userNames=[]){
  const MAIN='http://schemas.openxmlformats.org/spreadsheetml/2006/main', R='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const files=[], ct=[], sst=[], sstIdx=new Map(), names=userNames.map(d=>`<definedName name="${d.name}">${XL.esc(d.ref)}</definedName>`);let sstRefs=0;
  const si=t=>{t=String(t);if(t.length>32767)t=t.slice(0,32767);sstRefs++;if(!sstIdx.has(t)){sstIdx.set(t,sst.length);sst.push(t)}return sstIdx.get(t)};   // Excel: massimo 32.767 caratteri per cella
  let chartN=0,drawN=0,tableN=0;
  const sheetXml=[], act=Math.max(0,sheets.findIndex(s=>s.first)), brk={at:Date.now()};
  for(let i=0;i<sheets.length;i++){const sh=sheets[i];   // B5-1: ciclo (non forEach) per poter fare una pausa tra un foglio e l'altro
    const rels=[], q=XL.q(sh.name);
    let rowsXml='',maxC=0,maxR=0;const rowsBuf=[];   // R5: pezzi da 512 righe uniti alla fine (un testo fatto di 50.000 «+=» costava un blocco lungo quando lo si leggeva)
    const nR=Math.max(sh.rows.length,sh.rowH.length);
    for(let r=0;r<nR;r++){
      const row=sh.rows[r]||[];
      let cells='';
      row.forEach((cell,c)=>{
        if(!cell)return;
        const{v,s,f}=cell, at=`r="${XL.ref(c,r)}"${s?` s="${s}"`:''}`, n=cells.length;
        if(f!=null){
          const fx=`<f>${XL.escT(f)}</f>`;
          if(typeof v==='number'&&Number.isFinite(v))cells+=`<c ${at}>${fx}<v>${XL.num(v)}</v></c>`;
          else if(typeof v==='string')cells+=`<c ${at} t="str">${fx}<v>${XL.escT(v)}</v></c>`;
          else cells+=`<c ${at}>${fx}</c>`;
        }else if(typeof v==='number'&&Number.isFinite(v))cells+=`<c ${at}><v>${XL.num(v)}</v></c>`;
        else if(v!=null&&v!=='')cells+=`<c ${at} t="s"><v>${si(v)}</v></c>`;
        else if(s)cells+=`<c ${at}/>`;
        if(cells.length>n){if(c>maxC)maxC=c;if(r>maxR)maxR=r}
      });
      const h=sh.rowH[r];
      if(cells||h)rowsXml+=`<row r="${r+1}"${h?` ht="${h}" customHeight="1"`:''}>${cells}</row>`;
      if((r&511)===511){rowsBuf.push(rowsXml);rowsXml='';await xlBreath(brk)}   // B5-1: anche dentro i fogli lunghi (Movimenti)
    }
    if(rowsBuf.length){rowsBuf.push(rowsXml);rowsXml=rowsBuf.join('')}
    // colonne raggruppate (struttura): pulsante «+/−» sopra le colonne; chiuse = nascoste finché non le apri
    const G=sh.group, inG=c=>G&&c>=G.from&&c<=G.to;
    if(G&&!sh.colW[G.to+1])sh.colW[G.to+1]=sh.colW[G.to]||9;
    const cols=sh.colW.map((w,c)=>w?`<col min="${c+1}" max="${c+1}" width="${w}" customWidth="1"${sh.hidden.has(c)||inG(c)&&G.closed?' hidden="1"':''}${inG(c)?' outlineLevel="1"':''}${G&&G.closed&&c===G.to+1?' collapsed="1"':''}/>`:'').join('');
    let pane='',sel=sh.active?`<selection activeCell="${sh.active}" sqref="${sh.active}"/>`:'';
    if(sh.freeze){const{c=0,r=0}=sh.freeze,ap=c&&r?'bottomRight':r?'bottomLeft':'topRight';
      pane=`<pane${c?` xSplit="${c}"`:''}${r?` ySplit="${r}"`:''} topLeftCell="${XL.ref(c,r)}" activePane="${ap}" state="frozen"/>`;
      sel=`<selection pane="${ap}"${sh.active?` activeCell="${sh.active}" sqref="${sh.active}"`:''}/>`}
    let drawing='',tableParts='';
    if(sh.charts.length){
      drawN++;const dRels=[];
      const anchors=sh.charts.map((ch,k)=>{
        chartN++;dRels.push(`<Relationship Id="rId${k+1}" Type="${R}/chart" Target="../charts/chart${chartN}.xml"/>`);
        files.push([`xl/charts/chart${chartN}.xml`,ch.xml]);ct.push([`/xl/charts/chart${chartN}.xml`,'application/vnd.openxmlformats-officedocument.drawingml.chart+xml']);
        return `<xdr:twoCellAnchor editAs="oneCell"><xdr:from><xdr:col>${ch.from[0]}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${ch.from[1]}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:to><xdr:col>${ch.to[0]}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${ch.to[1]}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to><xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${k+2}" name="Grafico ${k+1}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" r:id="rId${k+1}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>`;
      }).join('');
      files.push([`xl/drawings/drawing${drawN}.xml`,`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${R}">${anchors}</xdr:wsDr>`]);
      files.push([`xl/drawings/_rels/drawing${drawN}.xml.rels`,`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${dRels.join('')}</Relationships>`]);
      ct.push([`/xl/drawings/drawing${drawN}.xml`,'application/vnd.openxmlformats-officedocument.drawing+xml']);
      rels.push(`<Relationship Id="rId${rels.length+1}" Type="${R}/drawing" Target="../drawings/drawing${drawN}.xml"/>`);
      drawing=`<drawing r:id="rId${rels.length}"/>`;
    }
    if(sh.tables.length){
      const ids=sh.tables.map(t=>{
        tableN++;
        files.push([`xl/tables/table${tableN}.xml`,`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<table xmlns="${MAIN}" id="${tableN}" name="${t.name}" displayName="${t.name}" ref="${t.ref}" totalsRowShown="0"><autoFilter ref="${t.ref}"/><tableColumns count="${t.columns.length}">${t.columns.map((n,k)=>`<tableColumn id="${k+1}" name="${XL.esc(n)}"/>`).join('')}</tableColumns><tableStyleInfo name="${t.style||'TableStyleMedium2'}" showFirstColumn="0" showLastColumn="0" showRowStripes="1" showColumnStripes="0"/></table>`]);
        ct.push([`/xl/tables/table${tableN}.xml`,'application/vnd.openxmlformats-officedocument.spreadsheetml.table+xml']);
        rels.push(`<Relationship Id="rId${rels.length+1}" Type="${R}/table" Target="../tables/table${tableN}.xml"/>`);
        return rels.length;
      });
      tableParts=`<tableParts count="${ids.length}">${ids.map(id=>`<tablePart r:id="rId${id}"/>`).join('')}</tableParts>`;
    }
    // stampa: una pagina di larghezza, intestazioni ripetute in ogni pagina, piè di pagina con nome del foglio e numero di pagina
    const P=sh.print;
    if(P.area)names.push(`<definedName name="_xlnm.Print_Area" localSheetId="${i}">${XL.escT(q+'!'+P.area)}</definedName>`);   // stampa solo la parte principale
    if(P.titles)names.push(`<definedName name="_xlnm.Print_Titles" localSheetId="${i}">${XL.escT(P.titles.split(',').map(t=>q+'!'+t).join(','))}</definedName>`);
    if(sh.autoFilter){const[a,b]=sh.autoFilter.split(':');names.push(`<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">${XL.escT(q)}!$${a.match(/[A-Z]+/)[0]}$${a.match(/\d+/)[0]}:$${b.match(/[A-Z]+/)[0]}$${b.match(/\d+/)[0]}</definedName>`)}
    const sheetPr=`<sheetPr>${sh.tab?`<tabColor rgb="FF${sh.tab}"/>`:''}<pageSetUpPr fitToPage="1"/></sheetPr>`;
    const xml=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="${MAIN}" xmlns:r="${R}">${sheetPr}<dimension ref="A1:${XL.ref(maxC,maxR)}"/><sheetViews><sheetView${i===act?' tabSelected="1"':''} showGridLines="0"${sh.zoom!==100?` zoomScale="${sh.zoom}" zoomScaleNormal="${sh.zoom}"`:''} workbookViewId="0">${pane}${sel}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"${sh.group?' outlineLevelCol="1"':''}/>${cols?`<cols>${cols}</cols>`:''}<sheetData>${rowsXml}</sheetData>${sh.autoFilter?`<autoFilter ref="${sh.autoFilter}"/>`:''}${sh.merges.length?`<mergeCells count="${sh.merges.length}">${sh.merges.map(m=>`<mergeCell ref="${m}"/>`).join('')}</mergeCells>`:''}${sh.cf.join('')}${sh.dv.length?`<dataValidations count="${sh.dv.length}">${sh.dv.join('')}</dataValidations>`:''}${sh.links.length?`<hyperlinks>${sh.links.map(l=>`<hyperlink ref="${l.ref}" location="${XL.esc(l.loc)}" display="${XL.esc(l.text)}"/>`).join('')}</hyperlinks>`:''}<printOptions horizontalCentered="1"/><pageMargins left="0.4" right="0.4" top="0.5" bottom="0.6" header="0.25" footer="0.3"/><pageSetup paperSize="9" orientation="${P.orient}" fitToWidth="1" fitToHeight="${P.fitH||0}"/><headerFooter><oddFooter>${XL.esc(`&L&8Budget Flow · &A&R&8Pagina &P di &N`)}</oddFooter></headerFooter>${drawing}${tableParts}</worksheet>`;
    files.push([`xl/worksheets/sheet${i+1}.xml`,xml]);
    ct.push([`/xl/worksheets/sheet${i+1}.xml`,'application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml']);
    if(rels.length)files.push([`xl/worksheets/_rels/sheet${i+1}.xml.rels`,`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join('')}</Relationships>`]);
    sheetXml.push(`<sheet name="${XL.esc(sh.name)}" sheetId="${i+1}" r:id="rId${i+1}"/>`);
    await xlBreath(brk);
  }
  const n=sheets.length;
  const head=[
    ['[Content_Types].xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>${ct.map(([p,t])=>`<Override PartName="${p}" ContentType="${t}"/>`).join('')}</Types>`],
    ['_rels/.rels',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="${R}/extended-properties" Target="docProps/app.xml"/></Relationships>`],
    ['docProps/core.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${XL.esc(`Budget Flow — i tuoi dati al ${new Date().toLocaleDateString('it-IT')}`)}</dc:title><dc:subject>Spese, entrate, budget e riepiloghi</dc:subject><dc:creator>Budget Flow</dc:creator><cp:keywords>budget; spese; entrate; Budget Flow</cp:keywords><dc:description>Creato da Budget Flow ${XL.esc(APP_VERSION)}. Tutti i riepiloghi sono formule: se cambi i dati si aggiornano.</dc:description><cp:lastModifiedBy>Budget Flow</cp:lastModifiedBy><dc:language>it-IT</dc:language><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().slice(0,19)}Z</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${new Date().toISOString().slice(0,19)}Z</dcterms:modified></cp:coreProperties>`],
    ['docProps/app.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Budget Flow</Application><DocSecurity>0</DocSecurity><ScaleCrop>false</ScaleCrop><LinksUpToDate>false</LinksUpToDate><SharedDoc>false</SharedDoc></Properties>`],
    ['xl/workbook.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="${MAIN}" xmlns:r="${R}"><workbookPr date1904="0"/><bookViews><workbookView activeTab="${act}" firstSheet="0" tabRatio="780"/></bookViews><sheets>${sheetXml.join('')}</sheets>${names.length?`<definedNames>${names.join('')}</definedNames>`:''}<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`],
    ['xl/_rels/workbook.xml.rels',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_,i)=>`<Relationship Id="rId${i+1}" Type="${R}/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}<Relationship Id="rId${n+1}" Type="${R}/styles" Target="styles.xml"/><Relationship Id="rId${n+2}" Type="${R}/sharedStrings" Target="sharedStrings.xml"/></Relationships>`],
    ['xl/styles.xml',XL_STYLES],
  ];
  files.push(['xl/sharedStrings.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<sst xmlns="${MAIN}" count="${sstRefs}" uniqueCount="${sst.length}">${sst.map(t=>`<si><t xml:space="preserve">${XL.escT(t)}</t></si>`).join('')}</sst>`]);
  return zip([...head,...files]);
}

// --- Contenuto del file ---
// Un file «vivo»: i dati stanno in poche tabelle da compilare (Movimenti, Stipendi, Budget, Ricorrenti, Conti, Spostamenti,
// Debiti, Versamenti obiettivi, parametri dei mutui) e tutto il resto è calcolato con formule SUMIFS/COUNTIFS/INDEX,
// che funzionano uguali in Excel, LibreOffice e Google Fogli e coprono anche le righe aggiunte in fondo (colonne intere).
// Ogni formula porta anche il valore calcolato qui: le anteprime che non ricalcolano (iPhone, Mail, pandas) mostrano i numeri veri.
let xlsBusy=false;
function xlSheetName(base,taken){
  const n=String(base).replace(/[\[\]:*?\/\\'"]/g,' ').replace(/\s+/g,' ').trim().slice(0,31).trim()||'Foglio';
  let c=n,k=2;while(taken.has(c.toLowerCase())){const suf=' '+k++;c=n.slice(0,31-suf.length).trim()+suf}
  taken.add(c.toLowerCase());return c;
}
// Piano di un mutuo con le STESSE regole delle formule del foglio «Piano …» (valori salvati nel file).
// Colonne: C tasso, M rate totali, N rata di base, E interessi, F capitale, G versamento, H modo, I debito della banca, L residuo.
const xlPmt=(i,n,pv)=>i?pv*i/(1-Math.pow(1+i,-n)):pv/n;
const xlNper=(i,R,pv)=>i?-Math.log(1-pv*i/R)/Math.log(1+i):pv/R;
function xlLoanRows(L,N){
  const ev=L.ev||[],rows=[];
  let pL=+L.P,pC=null,pM=+L.n,pR=null,pG=0,pH='',pI='';
  for(let k=1;k<=N;k++){
    const tx=ev.filter(e=>e.t==='tasso'&&e.k===k).pop(),xs=ev.filter(e=>e.t==='extra'&&e.k===k),sd=ev.filter(e=>e.t==='saldo'&&e.k===k).pop();
    const C=tx?+tx.tan:k===1?+L.tan:pC;
    let M=pM;
    if(k>1&&pG>0&&pH==='durata'&&pL>0){const x=xlNper(pC/1200,pR,pL);if(Number.isFinite(x))M=k-1+Math.ceil(x-1e-9)}
    const G=xs.length?round2(xs.reduce((t,e)=>t+e.amount,0)):'',H=xs.length?(xs[xs.length-1].mode==='durata'?'durata':'rata'):'',I=sd?+sd.res:'';
    const row={k,C,M,G,H,I,act:pL>0.005};
    if(row.act){
      const R=(k===1||C!==pC||(pG>0&&pH!=='durata')||pI!=='')?round2(xlPmt(C/1200,Math.max(1,M-k+1),pL)):pR;
      const E=round2(pL*C/1200),F=(R-E>=pL||k>=M)?pL:R-E,ex=Math.min(+G||0,pL-F);
      Object.assign(row,{R,E,F,D:E+F,J:+L.fee||0,K:E+F+(+L.fee||0),L:I!==''?I:Math.max(0,round2(pL-F-ex)),date:isoDate(loanDate(L,k))});
      pR=R;pL=row.L;
    }else{pR='';pL=0}
    pC=C;pM=M;pG=+G||0;pH=H;pI=I;rows.push(row);
  }
  return rows;
}
async function xlBook(onProgress){
  const MS=MONTHS.map(n=>n.slice(0,3));
  const keyOf=d=>d.slice(0,7), today=todayStr(), tSer=XL.serial(today), cmK=today.slice(0,7);
  const yearsSet=new Set([...state.expenses,...state.incomes].map(e=>+e.date.slice(0,4)));
  Object.keys(state.salary).forEach(k=>yearsSet.add(+k.slice(0,4)));
  if(!yearsSet.size)yearsSet.add(new Date().getFullYear());
  const years=[...yearsSet].sort((a,b)=>a-b), Y=years.includes(year)?year:years[years.length-1];
  const accName=id=>accOf(id)?.name||'';
  const moves=[...state.expenses.map(e=>({...e,t:'Spesa'})),...state.incomes.map(e=>({...e,category:'Entrata',t:'Entrata'}))].sort((a,b)=>a.date.localeCompare(b.date)||a.t.localeCompare(b.t));
  const XB={at:Date.now()};   // R5: pause tra un foglio e l'altro (prima tutto fino ai fogli dei mesi in un solo blocco: >1 s sul telefono con 50.000 spese)
  const LV=moves.length+5001;                                   // righe coperte da controlli e menu a tendina di Movimenti
  // riferimenti a colonne intere: le formule vedono anche le righe che aggiungi in fondo, in qualsiasi programma
  const MVc=c=>`Movimenti!$${c}:$${c}`, STc=c=>`Stipendi!$${c}:$${c}`;
  const inMonth=(y2,m2)=>`${MVc('A')},">="&DATE(${y2},${m2},1),${MVc('A')},"<"&DATE(${y2},${m2}+1,1)`;
  const inYear=y2=>`${MVc('A')},">="&DATE(${y2},1,1),${MVc('A')},"<"&DATE(${y2}+1,1,1)`;
  const SP=`${MVc('D')},"Spesa"`, EN=`${MVc('D')},"Entrata"`, sumMv=(...c)=>`SUMIFS(${MVc('H')},${c.join(',')})`;
  // R4: un nome scritto da te usato come criterio (SUMIFS/COUNTIF/MATCH) con «=», «<», «>» all'inizio o «*», «?», «~» veniva letto come operatore
  // o carattere jolly («Casa*» sommava anche «Casa e bollette», «=Varie» non trovava niente). Solo se un nome così esiste le formule lo neutralizzano:
  // negli altri casi il file resta identico a prima.
  const nameRisk=[...state.cats,...state.groups.map(g=>g.name),...state.accounts.map(a=>a.name),...state.goals.map(g=>g.name),...state.debts.map(d=>d.person)].some(n=>/^[=<>]|[*?~]/.test(String(n||'')));
  const wEsc=r=>`SUBSTITUTE(SUBSTITUTE(SUBSTITUTE(${r},"~","~~"),"*","~*"),"?","~?")`;
  const cr=r=>nameRisk?`"="&${wEsc(r)}`:r, mr=r=>nameRisk?wEsc(r):r;   // cr: criterio di SUMIFS/COUNTIF · mr: valore cercato da MATCH(…;0)
  // somme dell'app (valori salvati) calcolate una volta sola
  const eM=new Map(),nM=new Map(),iM=new Map(),cM=new Map();
  for(const e of state.expenses){const k=keyOf(e.date);eM.set(k,(eM.get(k)||0)+e.amount);nM.set(k,(nM.get(k)||0)+1);
    let m=cM.get(e.category);if(!m)cM.set(e.category,m=new Map());m.set(k,(m.get(k)||0)+e.amount)}
  for(const e of state.incomes){const k=keyOf(e.date);iM.set(k,(iM.get(k)||0)+e.amount)}
  const g0=(m,k)=>m.get(k)||0, cv=(c,k)=>cM.get(c)?.get(k)||0;
  const sal=k=>+state.salary[k]||0;
  const sum=a=>a.reduce((s,v)=>s+(+v||0),0);
  const dvList=(sh,sqref,f,{warn=false,title='',msg=''}={})=>sh.dv.push(`<dataValidation type="list" allowBlank="1" showInputMessage="${msg?1:0}" showErrorMessage="1"${warn?' errorStyle="warning"':''} errorTitle="Valore non in elenco" error="${XL.esc(warn?'Questo valore non è nell’elenco. Vuoi tenerlo lo stesso?':'Scegli un valore dal menu a tendina.')}"${title?` promptTitle="${XL.esc(title)}" prompt="${XL.esc(msg)}"`:''} sqref="${sqref}"><formula1>${XL.esc(f)}</formula1></dataValidation>`);
  const dvNum=(sh,sqref,type,a,b,err)=>sh.dv.push(`<dataValidation type="${type}" operator="between" allowBlank="1" showErrorMessage="1" errorTitle="Valore non valido" error="${XL.esc(err)}" sqref="${sqref}"><formula1>${a}</formula1><formula2>${b}</formula2></dataValidation>`);
  const DMIN=XL.serial('1990-01-01'),DMAX=XL.serial('2100-12-31');
  const sheets=[],names=[],taken=new Set();
  const add=(name,tab,at)=>{const sh=new XSheet(xlSheetName(name,taken),tab);if(at==null)sheets.push(sh);else sheets.splice(at,0,sh);return sh};
  // Dashboard (primo foglio, quello che si apre) e Indice: compilati alla fine, quando tutti i fogli esistono.
  // Anno e mese si scelgono SOLO nella Dashboard (celle gialle C4 e G4): Riepilogo, Categorie, Gruppi e Budget la seguono.
  const DSH=add('Dashboard',XP.violet);DSH.first=true;
  const IX=add('Indice',XP.ink);
  const nowY=+today.slice(0,4), withData=[...new Set([...moves.map(e=>keyOf(e.date)),...Object.keys(state.salary)])].filter(k=>k.startsWith(Y+'-')).sort();
  const m0=Y===nowY?+today.slice(5,7):withData.length?+withData[withData.length-1].slice(5):12;   // mese proposto: quello in corso, o l'ultimo con dati
  const bK=`${Y}-${pad(m0)}`;                                     // mese mostrato da Budget e Dashboard
  const hasAcc=state.accounts.length>0, hasDebts=state.debts.length>0||hasAcc, grp=hasGroups();

  // ---------- 1. Riepilogo (interattivo: scegli l'anno) ----------
  const R=add('Riepilogo',XP.indigo);
  [6,13,13,14,14,13,13,12,16,10].forEach((w,c)=>R.width(c,w));
  R.set(0,0,'Budget Flow — Riepilogo annuale',XS.title);
  R.set(0,1,'Anno',XS.kpiL).set(1,1,Y,XS.yearF,'Dashboard!$C$4').link(2,1,'cambia l’anno nella Dashboard ›','Dashboard!C4');
  const yList=[...years];if(!yList.includes(+cmK.slice(0,4)+1))yList.push(+cmK.slice(0,4)+1);   // anche l'anno che sta per cominciare
  ['N.','Mese','Stipendio','Altre entrate','Entrate totali','Spese','Saldo','% risparmio','Risparmio cumulato','N. spese'].forEach((h,c)=>R.set(c,3,h,XS.head));
  const cache={E:[],F:[],G:[],I:[]};let cum=0;
  for(let M=1;M<=12;M++){
    const r=3+M, rr=r+1, k=`${Y}-${pad(M)}`;
    const s1=sal(k), inc=g0(iM,k), sp=g0(eM,k), tot=s1+inc, bal=tot-sp;cum+=bal;
    R.set(0,r,M,XS.int).set(1,r,MONTHS[M-1]);
    R.set(2,r,s1,XS.money,`SUMIFS(${STc('D')},${STc('A')},$B$2,${STc('B')},$A${rr})`);
    R.set(3,r,inc,XS.money,sumMv(EN,inMonth('$B$2',`$A${rr}`)));
    R.set(4,r,tot,XS.money,`C${rr}+D${rr}`);
    R.set(5,r,sp,XS.money,sumMv(SP,inMonth('$B$2',`$A${rr}`)));
    R.set(6,r,bal,XS.money,`E${rr}-F${rr}`);
    R.set(7,r,tot>0?bal/tot:'',XS.pct,`IF(E${rr}>0,G${rr}/E${rr},"")`);
    R.set(8,r,cum,XS.money,`SUM($G$5:G${rr})`);
    R.set(9,r,g0(nM,k),XS.int,`COUNTIFS(${SP},${inMonth('$B$2',`$A${rr}`)})`);
    cache.E.push(tot);cache.F.push(sp);cache.G.push(bal);cache.I.push(cum);
  }
  const tE=sum(cache.E),tG=sum(cache.G);
  R.set(0,16,'',XS.labelT).set(1,16,'Totale',XS.labelT);
  ['C','D','E','F','G'].forEach((L2,i)=>R.set(2+i,16,sum(R.rows.slice(4,16).map(r=>r[2+i].v)),XS.moneyT,`SUM(${L2}5:${L2}16)`));
  R.set(7,16,tE>0?tG/tE:'',XS.pctT,'IF(E17>0,G17/E17,"")').set(8,16,'',XS.labelT).set(9,16,sum(R.rows.slice(4,16).map(r=>r[9].v)),XS.intT,'SUM(J5:J16)');
  const spMonths=cache.F.filter(v=>v>0);
  R.set(1,18,'Media spese mensile',XS.kpiL).set(4,18,spMonths.length?sum(spMonths)/spMonths.length:0,XS.kpiV,'IFERROR(AVERAGEIF(F5:F16,">0"),0)');
  const maxF=Math.max(...cache.F);
  R.set(1,19,'Mese più costoso',XS.kpiL).set(4,19,maxF>0?MONTHS[cache.F.indexOf(maxF)]:'—',XS.sub,'IF(MAX(F5:F16)>0,INDEX(B5:B16,MATCH(MAX(F5:F16),F5:F16,0)),"—")');
  R.set(1,20,'Risparmio dell’anno',XS.kpiL).set(4,20,tG,XS.kpiV,'G17');
  R.set(1,22,`Creato con Budget Flow il ${new Date().toLocaleDateString('it-IT')}. Tutti gli importi sono formule: se cambi o aggiungi righe in "Movimenti" o "Stipendi" si ricalcolano.`,XS.muted);
  R.freeze={r:4};R.height(3,30);R.print.titles='$4:$4';
  R.cfRule('A5:J16',XCF.zebra);
  R.cfRule('G5:G17',XCF.neg);R.cfRule('H5:H17',XCF.neg);R.cfRule('I5:I16',XCF.neg);
  R.cfRule('F5:F16',XCF.bar(XP.coral));
  // etichette dei mesi brevi (Gen…Dic, intestazioni del foglio Categorie): stanno dritte sotto i grafici, senza ruotarle
  const mcat={ref:'Categorie!$B$4:$M$4',cache:MS};
  // entrate e spese in colonna con il saldo come linea; sotto il risparmio cumulato e il saldo di ogni mese
  R.charts.push({from:[11,3],to:[21,21],xml:XC.combo('Entrate, spese e saldo per mese',mcat,[
    {name:'Entrate totali',ref:'Riepilogo!$E$5:$E$16',cache:cache.E,color:XP.teal},
    {name:'Spese',ref:'Riepilogo!$F$5:$F$16',cache:cache.F,color:XP.coral}],[{name:'Saldo',ref:'Riepilogo!$G$5:$G$16',cache:cache.G,color:XP.indigo}])});
  R.charts.push({from:[11,22],to:[21,39],xml:XC.line('Risparmio cumulato nell’anno',mcat,[{name:'Risparmio cumulato',ref:'Riepilogo!$I$5:$I$16',cache:cache.I,color:XP.violet}])});
  R.charts.push({from:[0,24],to:[10,41],xml:XC.bar('Saldo di ogni mese',mcat,[{name:'Saldo',ref:'Riepilogo!$G$5:$G$16',cache:cache.G,color:XP.indigo}])});

  // ---------- Budget: elenco delle categorie (fonte dei menu a tendina), budget, gruppi ----------
  // (creato qui perché Categorie e Gruppi leggono da lui; nel file viene dopo Categorie)
  const bcats=[...state.cats].sort((a,b2)=>(state.budgets[a]?0:1)-(state.budgets[b2]?0:1)||a.localeCompare(b2,'it'));
  const BSP=15, bFirst=5, bLast=4+bcats.length+BSP;              // righe Excel delle categorie (con 15 righe libere per categorie nuove)
  const groupsAll=grp?sortedGroups():[], gHead=bLast+3, gFirst=gHead+1, gLast=gHead+groupsAll.length;
  const gRange=c=>`Budget!$${c}$${gFirst}:$${c}$${Math.max(gFirst,gLast)}`;
  const isSub=c=>grp&&state.budgets[c]>0&&isSubLimit(c);

  await xlBreath(XB);
  // ---------- 2. Categorie (interattivo, segue l'anno del Riepilogo) ----------
  const C=add('Categorie',XP.teal);
  const used=new Set([...state.expenses.map(e=>e.category),...Object.keys(state.budgets)]);
  const totY=c=>{let t=0;for(let M=1;M<=12;M++)t+=cv(c,`${Y}-${pad(M)}`);return t};
  const cats=state.cats.filter(c=>used.has(c)).sort((a,b)=>totY(b)-totY(a)||a.localeCompare(b,'it'));
  C.width(0,26);for(let c=1;c<=12;c++)C.width(c,10.5);C.width(13,13);C.width(14,13);C.width(15,13);C.width(16,12);C.width(17,13);C.width(18,18);
  C.set(0,0,'Spese per categoria e per mese',XS.title);
  C.set(0,1,'Anno',XS.kpiL).set(1,1,Y,XS.yearF,'Riepilogo!B2').link(2,1,'cambia l’anno nella Dashboard ›','Dashboard!C4');
  ['Categoria',...MS,'Totale anno','Media mensile','Budget mensile','% budget','Tipo',...(grp?['Gruppo']:[])].forEach((h,c)=>C.set(c,3,h,XS.head));
  const activeMonths=Math.max(1,spMonths.length);
  const catTotals=[],monthByCat=[];
  const budOf=c=>`IF(SUMIFS(Budget!$B$${bFirst}:$B$${bLast},Budget!$A$${bFirst}:$A$${bLast},${cr('$A$R')})>0,SUMIFS(Budget!$B$${bFirst}:$B$${bLast},Budget!$A$${bFirst}:$A$${bLast},${cr('$A$R')}),"")`;
  const lk=(col,rr)=>`INDEX(Budget!$${col}$${bFirst}:$${col}$${bLast},MATCH(${mr('$A'+rr)},Budget!$A$${bFirst}:$A$${bLast},0))`;
  const catRow=(name,r,vals,isOther)=>{
    const rr=r+1;C.set(0,r,name,isOther?XS.muted:XS.text);
    for(let M=1;M<=12;M++){const L2=XL.col(M);
      C.set(M,r,vals[M-1],XS.moneyZ,isOther?`ROUND(Riepilogo!$F$${M+4}${r>=5?`-SUM(${L2}5:${L2}${r})`:''},2)`:sumMv(SP,`${MVc('E')},${cr('$A'+rr)}`,inMonth('$B$2',M)))}
    const t=sum(vals);C.set(13,r,t,XS.moneyZ,`SUM(B${rr}:M${rr})`);
    C.set(14,r,t/activeMonths,XS.moneyZ,`IFERROR(N${rr}/COUNTIF(Riepilogo!$F$5:$F$16,">0"),0)`);
    if(isOther){C.set(15,r,'',0);C.set(16,r,'',XS.pct);if(grp)C.set(18,r,'Altre categorie',XS.muted);return t}
    const b=state.budgets[name]||0;
    C.set(15,r,b||'',XS.money,budOf().replace(/\$A\$R/g,'$A'+rr));
    C.set(16,r,b?t/activeMonths/b:'',XS.pct,`IF(N(P${rr})>0,O${rr}/P${rr},"")`);
    C.set(17,r,isSub(name)?'Sotto-limite':'',XS.muted,`IFERROR(IF(LEFT(${lk('G',rr)},5)="Sotto","Sotto-limite",""),"")`);
    if(grp){const gn=grpOf(name)?.name||'';C.set(18,r,gn||'Altre categorie',XS.muted,`IF(IFERROR(${lk('H',rr)}&"","")="","Altre categorie",${lk('H',rr)}&"")`)}
    return t;
  };
  cats.forEach((cat,i)=>{const vals=[];for(let M=1;M<=12;M++)vals.push(cv(cat,`${Y}-${pad(M)}`));catTotals.push(catRow(cat,4+i,vals));monthByCat.push(vals)});
  // «Altre categorie»: spese con una categoria scritta dopo (non in questo elenco). Così il totale è sempre quello del Riepilogo.
  const oR=4+cats.length, tr=oR+1;
  catRow('Altre categorie (non in elenco)',oR,cache.F.map((v,i)=>v-sum(monthByCat.map(m=>m[i]))),true);
  C.set(0,tr,'Totale',XS.labelT);
  for(let c=1;c<=14;c++){const L2=XL.col(c);C.set(c,tr,sum(C.rows.slice(4,tr).map(r=>r[c].v)),XS.moneyT,`SUM(${L2}5:${L2}${tr})`)}
  // i sotto-limiti (colonna Tipo) non entrano nel totale, come nel foglio Budget e nell'app
  C.set(15,tr,sum(cats.map(c=>state.budgets[c]&&!isSub(c)?state.budgets[c]:0)),XS.moneyT,`SUMIFS(P5:P${tr},R5:R${tr},"<>Sotto-limite")`).set(16,tr,'',XS.labelT).set(17,tr,'',XS.labelT);
  if(grp)C.set(18,tr,'',XS.labelT);
  C.cfRule(`A5:A${oR+1}`,XCF.zero('ROUND($N5,2)=0'));C.cfRule(`R5:S${oR+1}`,XCF.zero('ROUND($N5,2)=0'));   // categorie senza spese nell'anno scelto: in grigio
  if(cats.length){
    C.cfRule(`B5:M${oR}`,'<cfRule type="colorScale" priority="PRIO"><colorScale><cfvo type="min"/><cfvo type="max"/><color rgb="FFFFFFFF"/><color rgb="FFFFB3A3"/></colorScale></cfRule>');
    C.cfRule(`A5:A${oR+1}`,XCF.zebra);C.cfRule(`N5:S${oR+1}`,XCF.zebra);C.cfRule(`N5:N${oR}`,XCF.bar(XP.teal));
  }
  C.cfRule(`Q5:Q${tr}`,XCF.over);
  C.height(3,30);C.print.titles='$A:$A,$4:$4';
  C.set(0,tr+2,'Le celle più scure indicano i mesi in cui hai speso di più in quella categoria. "% budget" confronta la media mensile con il budget (dal foglio Budget): oltre 100% è evidenziato in rosso. I sotto-limiti non entrano nel totale dei budget. "Altre categorie" raccoglie le spese con una categoria che non è in questo elenco.',XS.muted);
  C.freeze={c:1,r:4};
  const colors=cats.map(xlCatColor), chartTop=tr+4;
  if(cats.length){
    const cRange=c=>`Categorie!$${c}$5:$${c}$${oR}`;
    // barre orizzontali, una per categoria col suo colore (con 30 categorie una torta non si legge); il grafico impilato solo con poche categorie
    const hBar=Math.max(16,Math.round(cats.length*1.3)+4);
    C.charts.push({from:[0,chartTop],to:[7,chartTop+hBar],xml:XC.bar('Totale dell’anno per categoria',{ref:cRange('A'),cache:cats},[{name:'Totale anno',ref:cRange('N'),cache:catTotals,color:XP.teal}],{dir:'bar',labels:true,pts:colors,legend:false})});
    if(cats.length<=10)C.charts.push({from:[8,chartTop],to:[17,chartTop+20],xml:XC.bar('Spese per mese e categoria',{ref:'Categorie!$B$4:$M$4',cache:MS},
      cats.map((cat,i)=>({name:cat,ref:`Categorie!$B$${5+i}:$M$${5+i}`,cache:monthByCat[i],color:colors[i]})),{stacked:true})});
  }

  await xlBreath(XB);
  // ---------- 2b. Anni ----------
  const AN=add('Anni',XP.indigo,sheets.indexOf(R)+1);
  [8,15,15,15,15,15,12,12,17].forEach((w,c)=>AN.width(c,w));
  AN.set(0,0,'Confronto anno per anno',XS.title);
  AN.set(0,1,'Tutti gli importi sono formule calcolate dai fogli Movimenti e Stipendi.',XS.muted);
  ['Anno','Stipendi','Altre entrate','Entrate totali','Spese','Risparmio','% risparmio','N. spese','Media spese mensile'].forEach((h,c)=>AN.set(c,3,h,XS.head));
  const ac={E:[],F:[],G:[]}, M12=[1,2,3,4,5,6,7,8,9,10,11,12];
  years.forEach((yy,i)=>{
    const r=4+i, rr=r+1, ks=M12.map(M=>`${yy}-${pad(M)}`);
    const s1=sum(ks.map(sal)), inc=sum(ks.map(k=>g0(iM,k))), sp=sum(ks.map(k=>g0(eM,k))), tot=s1+inc, bal=tot-sp, n=sum(ks.map(k=>g0(nM,k))), months=ks.filter(k=>g0(nM,k)>0).length;
    AN.set(0,r,yy,XS.int);
    AN.set(1,r,s1,XS.money,`SUMIFS(${STc('D')},${STc('A')},$A${rr})`);
    AN.set(2,r,inc,XS.money,sumMv(EN,inYear('$A'+rr)));
    AN.set(3,r,tot,XS.money,`B${rr}+C${rr}`);
    AN.set(4,r,sp,XS.money,sumMv(SP,inYear('$A'+rr)));
    AN.set(5,r,bal,XS.money,`D${rr}-E${rr}`);
    AN.set(6,r,tot>0?bal/tot:'',XS.pct,`IF(D${rr}>0,F${rr}/D${rr},"")`);
    AN.set(7,r,n,XS.int,`COUNTIFS(${SP},${inYear('$A'+rr)})`);
    // mesi con almeno una spesa (come l'app): COUNTIFS sui 12 mesi in una volta sola
    AN.set(8,r,months?sp/months:0,XS.money,`IFERROR(E${rr}/SUMPRODUCT(--(COUNTIFS(${SP},${MVc('A')},">="&DATE($A${rr},{${M12}},1),${MVc('A')},"<"&DATE($A${rr},{${M12.map(x=>x+1)}},1))>0)),0)`);
    ac.E.push(tot);ac.F.push(sp);ac.G.push(bal);
  });
  const at=4+years.length;
  AN.set(0,at,'Totale',XS.labelT);
  ['B','C','D','E','F'].forEach((L2,i)=>AN.set(1+i,at,sum(AN.rows.slice(4,at).map(r=>r[1+i].v)),XS.moneyT,`SUM(${L2}5:${L2}${at})`));
  {const tD=sum(ac.E),tF=sum(ac.G);AN.set(6,at,tD>0?tF/tD:'',XS.pctT,`IF(D${at+1}>0,F${at+1}/D${at+1},"")`)}
  AN.set(7,at,state.expenses.length,XS.intT,`SUM(H5:H${at})`).set(8,at,'',XS.labelT);
  AN.cfRule(`F5:F${at+1}`,XCF.neg);AN.cfRule(`G5:G${at+1}`,XCF.neg);AN.cfRule(`A5:I${at}`,XCF.zebra);
  AN.freeze={r:4};AN.height(3,30);AN.print.titles='$4:$4';
  if(years.length){
    const ycat={ref:`Anni!$A$5:$A$${4+years.length}`,cache:years.map(String)};
    AN.charts.push({from:[0,at+3],to:[9,at+22],xml:XC.bar('Entrate, spese e risparmio per anno',ycat,[
      {name:'Entrate totali',ref:`Anni!$D$5:$D$${4+years.length}`,cache:ac.E,color:XP.teal},
      {name:'Spese',ref:`Anni!$E$5:$E$${4+years.length}`,cache:ac.F,color:XP.coral},
      {name:'Risparmio',ref:`Anni!$F$5:$F$${4+years.length}`,cache:ac.G,color:XP.indigo}],{labels:years.length<=6})});
  }

  await xlBreath(XB);
  // ---------- 2c. Budget ----------
  const BU=add('Budget',XP.amber);
  const msD=new Date(+bK.slice(0,4),+bK.slice(5)-1,1), last12=[...Array(12)].map((_,i)=>isoDate(new Date(msD.getFullYear(),msD.getMonth()-12+i,1)).slice(0,7));  // 12 mesi completi prima del mese scelto
  [28,15,17,12,19,16,34,18,3].forEach((w,c)=>BU.width(c,w));for(let c=9;c<=20;c++)BU.width(c,10.5);
  BU.set(0,0,'Budget mensili per categoria',XS.title);
  BU.set(0,1,'Mese',XS.kpiL).set(1,1,XL.serial(bK+'-01'),XS.monthF,'DATE(Dashboard!$C$4,Dashboard!$R$4,1)').set(2,1,'',XS.monthF).link(3,1,'cambia il mese nella Dashboard ›','Dashboard!G4');
  BU.set(3,2,'Celle gialle = da compilare. Media e mesi oltre budget: i 12 mesi prima (dettaglio in J-U: premi «+» in alto).',XS.muted);
  BU.merges.push('B2:C2');
  const MS0='($B$2-DAY($B$2)+1)';
  ['Categoria','Budget mensile','Speso nel mese','% usato','Media ultimi 12 mesi','Mesi oltre budget','Tipo','Gruppo'].forEach((h,c)=>BU.set(c,3,h,XS.head));
  last12.forEach((k,j)=>BU.set(9+j,3,XL.serial(k+'-01'),XS.headYm,`EDATE(${MS0},${j-12})`));
  BU.set(9,2,'Speso negli ultimi 12 mesi (dettaglio usato per media e mesi oltre budget)',XS.muted);
  const spentBud=(L2,rr)=>`IF($A${rr}="","",SUMIFS(${MVc('H')},${MVc('E')},${cr('$A'+rr)},${SP},${MVc('A')},">="&${L2},${MVc('A')},"<"&EDATE(${L2},1)))`;
  let curT=0,avgT=0,curB=0;const curBy=new Map();
  for(let i=0;i<bcats.length+BSP;i++){
    const r=4+i, rr=r+1, c=bcats[i]||'', b=c?state.budgets[c]||0:0, sub=c&&isSub(c);
    const cur=c?cv(c,bK):'', per=last12.map(k=>c?cv(c,k):''), avg=c?sum(per)/12:'';
    if(c){curT+=cur;avgT+=avg;if(b&&!sub)curB+=cur;curBy.set(c,{cur,per,avg})}
    if(c)BU.set(0,r,c,XS.text);BU.set(1,r,b||'',XS.inMoney);   // giallo = da compilare
    BU.set(2,r,cur,XS.moneyZ,spentBud(MS0,rr));
    BU.set(3,r,b?cur/b:'',XS.pct,`IF(N($B${rr})>0,N($C${rr})/$B${rr},"")`);
    BU.set(4,r,avg,XS.moneyZ,`IF($A${rr}="","",SUM(J${rr}:U${rr})/12)`);
    BU.set(5,r,c&&b?per.filter(v=>v>b).length:'',XS.int,`IF(AND($A${rr}<>"",N($B${rr})>0),COUNTIF(J${rr}:U${rr},">"&$B${rr}),"")`);
    if(grp){BU.set(6,r,sub?`Sotto-limite dentro «${grpOf(c).name}» (non si somma)`:'',XS.muted,
      `IF(AND(N($B${rr})>0,$H${rr}<>""),IF(SUMIFS(${gRange('B')},${gRange('A')},${cr('$H'+rr)})>0,"Sotto-limite dentro «"&$H${rr}&"» (non si somma)",""),"")`);
      BU.set(7,r,c?grpOf(c)?.name||'':'',XS.inNum)}
    per.forEach((v,j)=>BU.set(9+j,r,v,XS.money,spentBud(`${XL.col(9+j)}$4`,rr)));
  }
  const bt=bLast, BR=c=>`${c}${bFirst}:${c}${bLast}`;
  const bTot=sum(bcats.map(c=>state.budgets[c]&&!isSub(c)?state.budgets[c]:0));
  BU.set(0,bt,'Totale',XS.labelT).set(1,bt,bTot,XS.moneyT,`SUMIFS(${BR('B')},${BR('G')},"<>Sotto*")`).set(2,bt,curT,XS.moneyT,`SUM(${BR('C')})`)
    .set(3,bt,bTot>0?curB/bTot:'',XS.pctT,`IF(B${bt+1}>0,SUMIFS(${BR('C')},${BR('B')},">0",${BR('G')},"<>Sotto*")/B${bt+1},"")`).set(4,bt,avgT,XS.moneyT,`SUM(${BR('E')})`)
    .set(5,bt,'',XS.labelT).set(6,bt,'',XS.labelT).set(7,bt,'',XS.labelT);
  BU.tables.push({name:'TabBudget',ref:`A4:H${bLast}`,columns:['Categoria','Budget mensile','Speso nel mese','% usato','Media ultimi 12 mesi','Mesi oltre budget','Tipo','Gruppo']});
  names.push({name:'ElencoCategorie',ref:`Budget!$A$${bFirst}:$A$${bLast}`});
  dvNum(BU,`B${bFirst}:B${bLast}`,'decimal',0,1e9,'Il budget è un importo maggiore o uguale a zero.');
  if(grp){
    // gruppi: budget del gruppo (colonna B) e speso = somma delle sue sottocategorie (colonna H del foglio)
    ['Gruppo','Budget mensile','Speso nel mese','% usato','Media ultimi 12 mesi','Mesi oltre budget','Sottocategorie (all’esportazione)'].forEach((h,c)=>BU.set(c,gHead-1,h,XS.head));
    last12.forEach((k,j)=>BU.set(9+j,gHead-1,XL.serial(k+'-01'),XS.headYm,`${XL.col(9+j)}4`));
    let gBt=0,gCt=0;
    groupsAll.forEach((g,i)=>{
      const r=gFirst-1+i,rr=r+1,cs=groupCats(g.id);
      const cur=sum(cs.map(c=>curBy.get(c)?.cur||0)),per=last12.map((_,j)=>sum(cs.map(c=>curBy.get(c)?.per[j]||0)));
      if(g.budget>0){gBt+=g.budget;gCt+=cur}
      BU.set(0,r,g.name,XS.text);BU.set(1,r,g.budget>0?g.budget:'',XS.inMoney);
      BU.set(2,r,cur,XS.moneyZ,`SUMIFS(${BR('C')},${BR('H')},${cr('$A'+rr)})`).set(3,r,g.budget>0?cur/g.budget:'',XS.pct,`IF(N($B${rr})>0,C${rr}/$B${rr},"")`)
        .set(4,r,sum(cs.map(c=>curBy.get(c)?.avg||0)),XS.moneyZ,`SUMIFS(${BR('E')},${BR('H')},${cr('$A'+rr)})`)
        .set(5,r,g.budget>0?per.filter(v=>v>g.budget+.005).length:'',XS.int,`IF(N($B${rr})>0,COUNTIF(J${rr}:U${rr},">"&($B${rr}+0.005)),"")`).set(6,r,cs.join(', '),XS.muted);
      per.forEach((v,j)=>{const L2=XL.col(9+j);BU.set(9+j,r,v,XS.money,`SUMIFS(${L2}$${bFirst}:${L2}$${bLast},$H$${bFirst}:$H$${bLast},${cr('$A'+rr)})`)});
    });
    const ft=gLast, tB=bTot+gBt, tC=curB+gCt, GR=c=>`${c}${gFirst}:${c}${gLast}`;
    BU.set(0,ft,'Totale complessivo dei budget',XS.labelT).set(1,ft,tB,XS.moneyT,`B${bt+1}+SUM(${GR('B')})`)
      .set(2,ft,tC,XS.moneyT,`SUMIFS(${BR('C')},${BR('B')},">0",${BR('G')},"<>Sotto*")+SUMIFS(${GR('C')},${GR('B')},">0")`).set(3,ft,tB>0?tC/tB:'',XS.pctT,`IF(B${ft+1}>0,C${ft+1}/B${ft+1},"")`)
      .set(4,ft,'',XS.labelT).set(5,ft,'',XS.labelT).set(6,ft,'',XS.labelT);
    BU.set(0,ft+1,'Il totale complessivo è quello che usa l’app (quota del giorno): budget dei gruppi più i budget delle categorie fuori dai gruppi con budget. Speso: solo le spese coperte da un budget. I sotto-limiti non si sommano. Per spostare una categoria in un altro gruppo cambia la colonna H.',XS.muted);
    BU.cfRule(`A${gFirst}:A${gLast}`,XCF.zero(`AND(N($B${gFirst})=0,ROUND(N($C${gFirst}),2)=0)`));   // gruppo senza budget e senza spese nel mese: in grigio
    BU.cfRule(`D${gFirst}:D${ft+1}`,XCF.over);BU.cfRule(`D${gFirst}:D${gLast}`,XCF.bar(XP.violet,'<cfvo type="num" val="0"/><cfvo type="num" val="1"/>'));BU.cfRule(`A${gFirst}:G${gLast}`,XCF.zebra);BU.height(gHead-1,30);
    names.push({name:'ElencoGruppi',ref:`Budget!$A$${gFirst}:$A$${gLast}`});
    dvList(BU,`H${bFirst}:H${bLast}`,'ElencoGruppi',{title:'Gruppo',msg:'Scegli il gruppo della categoria (vuoto = nessun gruppo)'});
  }
  BU.cfRule(`A5:A${bt}`,XCF.zero('AND(N($B5)=0,ROUND(N($C5),2)=0)'));   // categoria senza budget e senza spese nel mese scelto: in grigio (resta nell'elenco: è la fonte dei menu)
  BU.cfRule(`D5:D${bt+1}`,XCF.over);
  BU.cfRule(`D5:D${bt}`,XCF.bar(XP.violet,'<cfvo type="num" val="0"/><cfvo type="num" val="1"/>'));
  BU.group={from:9,to:20,closed:true};   // dettaglio dei 12 mesi raggruppato e chiuso: il foglio si apre pulito (A-H)
  BU.freeze={r:4};BU.height(3,30);BU.print.titles='$4:$4';BU.print.area=`$A$1:$H$${(grp?gLast+2:bLast+1)}`;   // il dettaglio dei 12 mesi (J:U) resta nel foglio ma non si stampa

  await xlBreath(XB);
  // ---------- 3. Movimenti (la fonte di quasi tutto: tabella filtrabile) ----------
  const MV=add('Movimenti','2E9E6A');
  const mh=['Data','Anno','Mese','Tipo','Categoria','Nota','Ricorrente','Importo','Foto scontrino','Etichetta','Conto','Diviso con'];
  [12,7,7,10,26,34,11,13,14,18,16,14,3,30,46].forEach((w,c)=>MV.width(c,w));
  mh.forEach((h,c)=>MV.set(c,0,h,XS.head));
  for(let i=0;i<moves.length;i++){const e=moves[i];
    if((i&1023)===1023)await xlBreath(XB);
    const r=i+1, rr=r+1, [yy,mm]=e.date.split('-').map(Number);
    MV.set(0,r,XL.serial(e.date),XS.date).set(1,r,yy,XS.int,`YEAR(A${rr})`).set(2,r,mm,XS.int,`MONTH(A${rr})`)
      .set(3,r,e.t).set(4,r,e.category).set(5,r,e.note).set(6,r,e.rec?'Sì':'').set(7,r,e.amount,e.t==='Entrata'?XS.moneyG:XS.money).set(8,r,e.receipt?'Sì':'')
      .set(9,r,e.tag||'').set(10,r,accName(e.acc)).set(11,r,e.split?.person||'');
  }
  MV.tables.push({name:'TabMovimenti',ref:`A1:L${Math.max(2,moves.length+1)}`,columns:mh});
  MV.freeze={r:1};MV.height(0,22);MV.print.titles='$1:$1';MV.active='A2';MV.print.area=`$A$1:$L$${Math.max(2,moves.length+1)}`;
  MV.cfRule(`A2:L${LV}`,XCF.zebraIf('$A2'));   // righe alternate, anche nelle righe aggiunte dopo
  // controllo dell'ordine per data: i fogli dei mesi leggono le righe di seguito (veloce anche con 11.000 movimenti)
  MV.set(13,0,'Controlli',XS.head).set(14,0,'',XS.head);
  MV.set(13,1,'Righe fuori ordine di data',XS.kpiL).set(14,1,0,XS.int,`SUMPRODUCT((A3:A${LV}<>"")*(A3:A${LV}<A2:A${LV-1}))`);
  MV.set(13,2,'Stato',XS.kpiL).set(14,2,'OK: in ordine di data',0,`IF(O2=0,"OK: in ordine di data","⚠ Ordina la tabella per Data (dal più vecchio): servono in ordine per gli elenchi dei fogli mensili")`);
  ['Come aggiungere un movimento: scrivi nella prima riga vuota sotto la tabella.','Data: giorno della spesa · Tipo: Spesa o Entrata (menu) · Categoria: dal menu (elenco nel foglio Budget).',
   'Importo sempre positivo; un rimborso è una Spesa con importo negativo.','Conto: nome del conto (foglio Conti) se vuoi il saldo del conto.',
   'Riepilogo, Anni, Categorie, Budget, Gruppi, Conti e fogli dei mesi si aggiornano da soli.'].forEach((t,i)=>MV.set(13,4+i,t,XS.muted));
  MV.cfRule('O2:O3','<cfRule type="expression" dxfId="1" priority="PRIO"><formula>$O$2&gt;0</formula></cfRule>');   // rosso solo se fuori ordine
  dvNum(MV,`A2:A${LV}`,'date',DMIN,DMAX,'Scrivi una data valida, per esempio 15/03/2026.');
  dvList(MV,`D2:D${LV}`,'"Spesa,Entrata"');
  dvList(MV,`E2:E${LV}`,'ElencoCategorie',{warn:true});
  dvNum(MV,`H2:H${LV}`,'decimal',-1e9,1e9,'L’importo deve essere un numero.');

  await xlBreath(XB);
  // ---------- 3b. Ricorrenti ----------
  const RC=add('Ricorrenti',XP.violet);
  const rh=['Descrizione','Categoria','Importo','Giorno','Dal mese','Fino al mese','Stato','Costo annuo'];
  [28,26,13,8,11,13,18,14,3,34,14].forEach((w,c)=>RC.width(c,w));
  rh.forEach((h,c)=>RC.set(c,0,h,XS.head));
  const recs=[...state.recurring].sort((a,b2)=>a.day-b2.day),act=r=>r.start<=cmK&&(!r.end||r.end>=cmK), RSP=5;
  const MST='(TODAY()-DAY(TODAY())+1)';
  for(let i=0;i<recs.length+RSP;i++){const r=recs[i],rr=i+2;
    if(r)RC.set(0,i+1,r.note||r.category).set(1,i+1,r.category).set(2,i+1,r.amount,XS.money).set(3,i+1,r.day,XS.int).set(4,i+1,XL.serial(r.start+'-01'),XS.ym);
    if(r&&r.end)RC.set(5,i+1,XL.serial(r.end+'-01'),XS.ym);
    RC.set(6,i+1,r?(act(r)?'Attiva':r.start>cmK?'Non ancora iniziata':'Terminata'):'',0,`IF(OR(A${rr}="",E${rr}=""),"",IF(E${rr}>${MST},"Non ancora iniziata",IF(AND(F${rr}<>"",N(F${rr})<${MST}),"Terminata","Attiva")))`);
    RC.set(7,i+1,r&&act(r)?r.amount*12:r?0:'',XS.money,`IF(G${rr}="Attiva",C${rr}*12,IF(A${rr}="","",0))`);
  }
  RC.tables.push({name:'TabRicorrenti',ref:`A1:H${recs.length+RSP+1}`,columns:rh});
  RC.freeze={r:1};RC.height(0,22);RC.print.titles='$1:$1';RC.cfRule(`A2:H${recs.length+RSP+200}`,XCF.zebraIf('$A2'));
  RC.set(9,0,'Totale al mese delle ricorrenti attive',XS.kpiL).set(10,0,sum(recs.filter(act).map(r=>r.amount)),XS.kpiV,`SUMIFS(C:C,G:G,"Attiva")`);
  RC.set(9,1,'Costo annuo',XS.kpiL).set(10,1,sum(recs.filter(act).map(r=>r.amount*12)),XS.kpiV,'SUM(H:H)');
  RC.set(9,3,'«Dal mese» e «Fino al mese»: scrivi il primo giorno del mese (es. 01/03/2026). Fino al mese vuoto = senza fine.',XS.muted);
  RC.set(9,4,'Lo stato si aggiorna da solo in base alla data di oggi.',XS.muted);
  dvList(RC,`B2:B${recs.length+RSP+200}`,'ElencoCategorie',{warn:true});
  dvNum(RC,`D2:D${recs.length+RSP+200}`,'whole',1,31,'Il giorno va da 1 a 31.');
  dvNum(RC,`E2:F${recs.length+RSP+200}`,'date',DMIN,DMAX,'Scrivi una data, per esempio 01/03/2026.');

  // ---------- 3b1. Spese annuali (solo se ce ne sono): accantonamento, stessi numeri di Piani e di annMonth ----------
  if(annList().length){
    const SA=add('Spese annuali',XP.amber),ci=ymIdx(cmK),AM=annMonth(+cmK.slice(0,4),+cmK.slice(5));SA.height(3,30);SA.print.titles='$4:$4';
    [30,26,14,14,13,15,16,14,15].forEach((w,c)=>SA.width(c,w));
    SA.set(0,0,'Spese annuali',XS.title);
    SA.set(0,1,`Situazione al ${itDate(today)}. La spesa è già uscita per intero nel suo mese; la quota è denaro da tenere sul conto: non è una spesa e non è nei totali degli altri fogli.`,XS.muted);
    ['Nome','Categoria','Importo','Scadenza','Quota al mese','Già recuperato all’inizio','Recuperato finora','Quanto manca','Data della spesa'].forEach((h,c)=>SA.set(c,3,h,XS.head));
    const L=annList().map(a=>({a,I:annualInfo(a,ci)})).sort((x,z)=>(ci>x.I.end)-(ci>z.I.end)||x.I.end-z.I.end||x.a.name.localeCompare(z.a.name,'it'));
    L.forEach(({a,I},i)=>{const r=4+i,rr=r+1,over=ci>I.end,d=over?I.k:Math.max(0,Math.min(I.k,ci-I.first+1));   // d = quote già passate, questo mese compreso
      SA.set(0,r,a.name+(over?' (recuperata)':'')).set(1,r,a.cat).set(2,r,a.amount,XS.money).set(3,r,XL.serial(I.due+'-01'),XS.ym).set(4,r,over?0:I.q,XS.moneyZ,over?undefined:`ROUND(MAX(0,C${rr}-F${rr})/${I.k},2)`).set(5,r,I.s0,XS.moneyZ)
        .set(6,r,I.acc,XS.moneyZ,ci<ymIdx(a.from)?undefined:`ROUND(MIN(C${rr},F${rr}+MAX(0,C${rr}-F${rr})/${I.k}*${d}),2)`).set(7,r,Math.max(0,round2(a.amount-I.acc)),XS.moneyZ,`MAX(0,C${rr}-G${rr})`)
        .set(8,r,a.paid?XL.serial(a.paid):'—',XS.date)});
    // 82: il totale è quello di Piani e della Home: solo le spese in corso, quelle già recuperate (in fondo) non contano più
    const at=4+L.length,nr=L.filter(({I})=>ci<=I.end).length;SA.set(0,at,nr<L.length?'Totale in corso':'Totale',XS.labelT);for(const c of[1,3,8])SA.set(c,at,'',XS.labelT);
    for(const c of[2,4,5,6,7])SA.set(c,at,sum(SA.rows.slice(4,4+nr).map(r=>r[c].v)),XS.moneyT,nr?`SUM(${XL.col(c)}5:${XL.col(c)}${4+nr})`:undefined);
    SA.set(0,at+2,`Quota di ${MONTHS[+cmK.slice(5)-1].toLowerCase()} ${cmK.slice(0,4)}`,XS.kpiL).set(2,at+2,AM.q,XS.money).set(3,at+2,'Può essere più bassa del totale delle quote: una spesa appena fatta comincia dal mese dopo.',XS.muted);
    SA.cfRule(`A5:I${at}`,XCF.zebra);SA.freeze={r:4,c:1};
  }

  await xlBreath(XB);
  // ---------- 3b2. Gruppi (segue l'anno del Riepilogo; legge da Categorie) ----------
  if(grp){
    const MC=add('Gruppi',XP.teal);
    MC.width(0,24);MC.width(1,30);for(let c=2;c<=13;c++)MC.width(c,10.5);MC.width(14,13);MC.width(15,14);
    MC.set(0,0,'Gruppi: spese mese per mese',XS.title);
    MC.set(0,1,'Anno',XS.kpiL).set(1,1,Y,XS.yearF,'Riepilogo!B2').link(2,1,'cambia l’anno nella Dashboard ›','Dashboard!C4').set(5,1,'Il gruppo di ogni categoria si cambia nel foglio Budget, colonna H.',XS.muted);
    ['Gruppo','Sottocategorie (all’esportazione)',...MS,'Totale anno','Budget mensile'].forEach((h,c)=>MC.set(c,3,h,XS.head));
    const ung=ungrouped();
    const rowsG=[...groupsAll.map(g=>({name:g.name,cs:groupCats(g.id),b:g.budget})),{name:'Altre categorie',cs:ung,b:0,other:true}];
    rowsG.forEach((g,i)=>{const r=4+i,rr=r+1,set=new Set(g.cs);MC.set(0,r,g.name).set(1,r,g.cs.join(', '),XS.muted);
      let t=0;for(let M=1;M<=12;M++){const L2=XL.col(M);
        // le spese in categorie fuori elenco finiscono in «Altre categorie», come in Categorie
        const v=sum(cats.filter(c=>set.has(c)).map(c=>cv(c,`${Y}-${pad(M)}`)))+(g.other?C.rows[oR][M].v:0);t+=v;
        MC.set(1+M,r,v,XS.moneyZ,`SUMIFS(Categorie!${L2}$5:${L2}$${oR+1},Categorie!$S$5:$S$${oR+1},${cr('$A'+rr)})`)}
      MC.set(14,r,t,XS.moneyT,`SUM(C${rr}:N${rr})`);
      if(!g.other)MC.set(15,r,g.b||'',XS.money,`IFERROR(IF(INDEX(${gRange('B')},MATCH(${mr('$A'+rr)},${gRange('A')},0))>0,INDEX(${gRange('B')},MATCH(${mr('$A'+rr)},${gRange('A')},0)),""),"")`)});
    const gt=4+rowsG.length;MC.set(0,gt,'Totale',XS.labelT).set(1,gt,'',XS.labelT);
    for(let c=2;c<=14;c++){const L2=XL.col(c);MC.set(c,gt,sum(MC.rows.slice(4,gt).map(r=>r[c].v)),XS.moneyT,`SUM(${L2}5:${L2}${gt})`)}
    MC.set(15,gt,'',XS.labelT);
    MC.freeze={r:4,c:1};MC.height(3,30);MC.print.titles='$4:$4';MC.cfRule(`A5:B${gt}`,XCF.zero('ROUND(N($O5),2)=0'));MC.cfRule(`A5:P${gt}`,XCF.zebra);   // gruppo senza spese nell'anno: in grigio
    // spese di ogni mese divise per gruppo (colonne impilate, colori dei gruppi dell'app)
    const gcol=rowsG.map((g,i)=>{const gg=state.groups.find(x=>x.name===g.name);return gg&&/^#[0-9a-f]{6}/i.test(gg.color||'')?gg.color.slice(1,7).toUpperCase():g.other?XL_RANK[8]:XL_RANK[i%8]});
    MC.charts.push({from:[0,gt+2],to:[14,gt+24],xml:XC.bar('Spese di ogni mese per gruppo (anno scelto)',{ref:'Gruppi!$C$4:$N$4',cache:MS},
      rowsG.map((g,i)=>({name:g.name,ref:`Gruppi!$C$${5+i}:$N$${5+i}`,cache:MC.rows[4+i].slice(2,14).map(x=>x.v),color:gcol[i]})),{stacked:true})});
  }

  await xlBreath(XB);
  // ---------- 3c. Obiettivi + versamenti ----------
  if(state.goals.length){
    const OB=add('Obiettivi','2E9E6A');
    const oh=['Obiettivo','Traguardo','Messo da parte','Mancano','Completato','Entro'];
    [28,13,15,13,12,14].forEach((w,c)=>OB.width(c,w));
    oh.forEach((h,c)=>OB.set(c,0,h,XS.head));
    const OSP=3;
    for(let i=0;i<state.goals.length+OSP;i++){const g=state.goals[i],r=i+2,sv=g?goalSaved(g.id):'';
      if(g)OB.set(0,i+1,g.name).set(1,i+1,g.target,XS.money).set(5,i+1,g.deadline?XL.serial(g.deadline+'-01'):'—',g.deadline?XS.ym:0);
      OB.set(2,i+1,sv,XS.money,`IF(A${r}="","",SUMIFS('Versamenti obiettivi'!$C:$C,'Versamenti obiettivi'!$B:$B,${cr('$A'+r)}))`)
        .set(3,i+1,g?Math.max(0,g.target-sv):'',XS.money,`IF(A${r}="","",MAX(0,B${r}-C${r}))`).set(4,i+1,g?(g.target?sv/g.target:0):'',XS.pct,`IF(A${r}="","",IF(N(B${r})=0,0,C${r}/B${r}))`)}
    OB.tables.push({name:'TabObiettivi',ref:`A1:F${state.goals.length+OSP+1}`,columns:oh});
    OB.freeze={r:1};OB.height(0,22);OB.print.titles='$1:$1';OB.cfRule(`E2:E${state.goals.length+OSP+1}`,XCF.bar(XP.teal,'<cfvo type="num" val="0"/><cfvo type="num" val="1"/>'));
    OB.set(7,0,'«Messo da parte» somma il foglio «Versamenti obiettivi»: aggiungi lì un versamento (o un prelievo con il meno).',XS.muted);
    names.push({name:'ElencoObiettivi',ref:`Obiettivi!$A$2:$A$${state.goals.length+OSP+1}`});
    const VO=add('Versamenti obiettivi','2E9E6A');VO.height(0,22);VO.print={orient:'portrait',titles:'$1:$1'};
    const vh=['Data','Obiettivo','Importo','Nota'];[12,28,13,34].forEach((w,c)=>VO.width(c,w));vh.forEach((h,c)=>VO.set(c,0,h,XS.head));
    const gm=[...state.goalMoves].sort((a,b2)=>a.date.localeCompare(b2.date));
    gm.forEach((mv,i)=>VO.set(0,i+1,XL.serial(mv.date),XS.date).set(1,i+1,state.goals.find(g=>g.id===mv.goal)?.name||'').set(2,i+1,mv.amount,XS.money).set(3,i+1,mv.note||''));
    VO.tables.push({name:'TabVersamenti',ref:`A1:D${Math.max(2,gm.length+1)}`,columns:vh});VO.freeze={r:1};
    dvNum(VO,`A2:A${gm.length+500}`,'date',DMIN,DMAX,'Scrivi una data valida.');dvList(VO,`B2:B${gm.length+500}`,'ElencoObiettivi');
  }

  await xlBreath(XB);
  // ---------- 4. Stipendi ----------
  const ST=add('Stipendi',XP.violet);
  const sh2=['Anno','Mese','Nome mese','Stipendio'];
  [8,7,14,14].forEach((w,c)=>ST.width(c,w));
  sh2.forEach((h,c)=>ST.set(c,0,h,XS.head));
  const salRows=Object.entries(state.salary).sort(([a],[b])=>a.localeCompare(b));
  const MCH=`CHOOSE(B$R,${MONTHS.map(m=>`"${m}"`).join(',')})`;
  salRows.forEach(([k,v],i)=>{const[yy,mm]=k.split('-').map(Number);ST.set(0,i+1,yy,XS.int).set(1,i+1,mm,XS.int).set(2,i+1,MONTHS[mm-1],0,`IFERROR(${MCH.replace('$R',i+2)},"")`).set(3,i+1,v,XS.money)});
  ST.tables.push({name:'TabStipendi',ref:`A1:D${Math.max(2,salRows.length+1)}`,columns:sh2});
  ST.freeze={r:1};ST.height(0,22);ST.print={orient:'portrait',titles:'$1:$1'};ST.cfRule(`A2:D${salRows.length+600}`,XCF.zebraIf('$A2'));
  ST.set(5,0,'Puoi aggiungere qui gli stipendi mancanti (Anno, Mese da 1 a 12, Stipendio): Riepilogo, Anni e fogli dei mesi li sommano da soli.',XS.muted);
  dvNum(ST,`A2:A${salRows.length+600}`,'whole',1990,2100,'Scrivi l’anno con 4 cifre.');dvNum(ST,`B2:B${salRows.length+600}`,'whole',1,12,'Il mese va da 1 a 12.');

  // ---------- 4b. Cedolini ----------
  const CE=add('Cedolini','94A3B8');CE.height(0,22);CE.print={orient:'portrait',titles:'$1:$1'};
  const ch=['Anno','Mese','File','Dimensione (KB)','Aggiunto il'];
  [8,12,36,15,14].forEach((w,c)=>CE.width(c,w));
  ch.forEach((h,c)=>CE.set(c,0,h,XS.head));
  const pays=Object.entries(state.payslips).sort(([a],[b2])=>a.localeCompare(b2));
  pays.forEach(([k,pp],i)=>{const[yy,mm]=k.split('-').map(Number);CE.set(0,i+1,yy,XS.int).set(1,i+1,MONTHS[mm-1]).set(2,i+1,pp.name)
    .set(3,i+1,Math.max(1,Math.round((pp.size||0)/1024)),XS.int).set(4,i+1,pp.addedAt?new Date(pp.addedAt).toLocaleDateString('it-IT'):'')});
  CE.tables.push({name:'TabCedolini',ref:`A1:E${Math.max(2,pays.length+1)}`,columns:ch});
  CE.set(6,0,'I PDF dei cedolini sono nell\u2019app (Analisi → Anno) e nel backup completo.',XS.muted);

  await xlBreath(XB);
  // ---------- 4c. Conti, spostamenti, chi deve a chi ----------
  const DIR={they:'Mi deve',me:'Devo'};
  let contiTot=null;   // cella con il totale sui conti (per Indice e Prossimi 30 giorni)
  if(hasAcc){
    const CO=add('Conti',XP.teal);CO.height(0,30);CO.print.titles='$1:$1';
    const coh=['Conto','Icona','Saldo iniziale','Aperto il','Entrate','Spese','Spostamenti ricevuti','Spostamenti inviati','Prestiti e rimborsi','Saldo oggi'];
    [22,7,14,12,14,14,15,15,15,15,3,30,16].forEach((w,c)=>CO.width(c,w));coh.forEach((h,c)=>CO.set(c,0,h,XS.head));
    const accs=sortedAccs(),CSP=3,okD=(a,d)=>d>=a.since&&d<=today;
    const DBc=c=>`Debiti!$${c}:$${c}`, SPc=c=>`Spostamenti!$${c}:$${c}`, upTo=(col,rr)=>`${col},">="&$D${rr},${col},"<="&TODAY()`;
    accs.concat(Array(CSP).fill(null)).forEach((a,i)=>{const r=i+1,rr=r+1;
      let inc='',exp='',tin='',tout='',dbt='',bal='';
      if(a){inc=sum(state.incomes.filter(e=>e.acc===a.id&&okD(a,e.date)).map(e=>e.amount));exp=sum(state.expenses.filter(e=>e.acc===a.id&&okD(a,e.date)).map(e=>e.amount));
        tin=sum(state.transfers.filter(t=>t.to===a.id&&okD(a,t.date)).map(t=>t.amount));tout=sum(state.transfers.filter(t=>t.from===a.id&&okD(a,t.date)).map(t=>t.amount));
        dbt=sum(state.debts.map(d=>(d.acc===a.id&&okD(a,d.date)?(d.dir==='me'?d.amount:-d.amount):0)+(d.settled&&d.settleAcc===a.id&&okD(a,d.settled)?(d.dir==='me'?-d.amount:d.amount):0)));
        bal=today<a.since?0:a.initial+inc-exp+tin-tout+dbt;
        CO.set(0,r,a.name).set(1,r,a.icon||'').set(2,r,a.initial,XS.money).set(3,r,XL.serial(a.since),XS.date)}
      const g=f=>`IF($A${rr}="","",${f})`;
      CO.set(4,r,inc,XS.money,g(`SUMIFS(${MVc('H')},${MVc('K')},${cr('$A'+rr)},${EN},${upTo(MVc('A'),rr)})`));
      CO.set(5,r,exp,XS.money,g(`SUMIFS(${MVc('H')},${MVc('K')},${cr('$A'+rr)},${SP},${upTo(MVc('A'),rr)})`));
      CO.set(6,r,tin,XS.money,g(`SUMIFS(${SPc('D')},${SPc('C')},${cr('$A'+rr)},${upTo(SPc('A'),rr)})`));
      CO.set(7,r,tout,XS.money,g(`SUMIFS(${SPc('D')},${SPc('B')},${cr('$A'+rr)},${upTo(SPc('A'),rr)})`));
      CO.set(8,r,dbt,XS.money,g(`SUMIFS(${DBc('D')},${DBc('F')},${cr('$A'+rr)},${DBc('C')},"Devo",${upTo(DBc('A'),rr)})-SUMIFS(${DBc('D')},${DBc('F')},${cr('$A'+rr)},${DBc('C')},"Mi deve",${upTo(DBc('A'),rr)})`
        +`-SUMIFS(${DBc('D')},${DBc('H')},${cr('$A'+rr)},${DBc('C')},"Devo",${upTo(DBc('G'),rr)})+SUMIFS(${DBc('D')},${DBc('H')},${cr('$A'+rr)},${DBc('C')},"Mi deve",${upTo(DBc('G'),rr)})`));
      CO.set(9,r,bal,a?XS.moneyT:XS.money,g(`IF(TODAY()<$D${rr},0,N(C${rr})+E${rr}-F${rr}+G${rr}-H${rr}+I${rr})`));   // righe libere senza bordo del totale: niente righe blu vuote
    });
    const cEnd=accs.length+CSP+1;
    CO.tables.push({name:'TabConti',ref:`A1:J${cEnd}`,columns:coh});CO.freeze={r:1};
    const tot=sum(accs.map(a=>today<a.since?0:accBalance(a)));
    CO.set(11,0,'Totale sui conti oggi',XS.kpiL).set(12,0,tot,XS.kpiV,`SUM(J2:J${cEnd})`);contiTot={ref:'Conti!$M$1',v:tot};
    ['Il saldo di ogni conto = saldo iniziale + entrate − spese (foglio Movimenti, colonna Conto)','+ spostamenti ricevuti − inviati (foglio Spostamenti) ± prestiti e rimborsi (foglio Debiti),',
     'contando solo i movimenti dalla data di apertura fino a oggi. Il nome del conto deve essere scritto uguale negli altri fogli.'].forEach((t,i)=>CO.set(11,2+i,t,XS.muted));
    names.push({name:'ElencoConti',ref:`Conti!$A$2:$A$${cEnd}`});
    dvList(MV,`K2:K${LV}`,'ElencoConti',{warn:true});
    dvNum(CO,`D2:D${cEnd+50}`,'date',DMIN,DMAX,'Scrivi una data valida.');
    if(accs.length>1)CO.charts.push({from:[11,7],to:[19,24],xml:XC.bar('Saldo di ogni conto oggi',{ref:`Conti!$A$2:$A$${accs.length+1}`,cache:accs.map(a=>a.name)},
      [{name:'Saldo oggi',ref:`Conti!$J$2:$J$${accs.length+1}`,cache:accs.map(a=>today<a.since?0:accBalance(a)),color:XP.teal}],{labels:true,legend:false})});
    const SPO=add('Spostamenti',XP.teal);SPO.height(0,22);SPO.print.titles='$1:$1';
    const sph=['Data','Da conto','A conto','Importo','Nota'];[12,22,22,13,34].forEach((w,c)=>SPO.width(c,w));sph.forEach((h,c)=>SPO.set(c,0,h,XS.head));
    const trs=[...state.transfers].sort((a,b2)=>a.date.localeCompare(b2.date));
    trs.forEach((t,i)=>SPO.set(0,i+1,XL.serial(t.date),XS.date).set(1,i+1,accName(t.from)).set(2,i+1,accName(t.to)).set(3,i+1,t.amount,XS.money).set(4,i+1,t.note||''));
    SPO.tables.push({name:'TabSpostamenti',ref:`A1:E${Math.max(2,trs.length+1)}`,columns:sph});SPO.freeze={r:1};
    SPO.set(6,0,'Soldi spostati da un tuo conto a un altro (es. prelievo dal conto ai contanti): non sono spese né entrate.',XS.muted);
    dvNum(SPO,`A2:A${trs.length+500}`,'date',DMIN,DMAX,'Scrivi una data valida.');dvList(SPO,`B2:C${trs.length+500}`,'ElencoConti');
    dvNum(SPO,`D2:D${trs.length+500}`,'decimal',0,1e9,'L’importo spostato è maggiore di zero.');
  }
  if(hasDebts){
    const DB=add('Debiti',XP.coral);DB.height(0,22);DB.print.titles='$1:$1';
    const dh=['Data','Persona','Chi deve','Importo','Nota','Conto','Saldato il','Conto del rimborso','Ancora aperto'];
    [12,18,10,13,30,18,12,18,13,3,18,13,13,15].forEach((w,c)=>DB.width(c,w));dh.forEach((h,c)=>DB.set(c,0,h,XS.head));
    const ds=[...state.debts].sort((a,b2)=>a.date.localeCompare(b2.date));
    ds.forEach((d,i)=>{const r=i+1,rr=r+1;DB.set(0,r,XL.serial(d.date),XS.date).set(1,r,d.person).set(2,r,DIR[d.dir]).set(3,r,d.amount,XS.money).set(4,r,d.note||'').set(5,r,accName(d.acc));
      if(d.settled)DB.set(6,r,XL.serial(d.settled),XS.date);DB.set(7,r,accName(d.settleAcc)).set(8,r,d.settled?'No':'Sì',0,`IF(B${rr}="","",IF(G${rr}="","Sì","No"))`)});
    DB.tables.push({name:'TabDebiti',ref:`A1:I${Math.max(2,ds.length+1)}`,columns:dh});DB.freeze={r:1};
    // riepilogo per persona (solo le voci ancora aperte), come «Chi deve a chi» nell'app
    ['Persona','Ti deve','Devi','Saldo (+ ti deve)'].forEach((h,c)=>DB.set(10+c,0,h,XS.head));
    const people=[...new Map(ds.map(d=>[d.person.toLowerCase(),d.person])).values()].sort((a,b2)=>a.localeCompare(b2,'it')),PSP=3;
    people.concat(Array(PSP).fill('')).forEach((p,i)=>{const r=i+1,rr=r+1,op=ds.filter(d=>!d.settled&&d.person.toLowerCase()===p.toLowerCase());
      const they=p?sum(op.filter(d=>d.dir==='they').map(d=>d.amount)):'',me=p?sum(op.filter(d=>d.dir==='me').map(d=>d.amount)):'';
      if(p)DB.set(10,r,p);
      DB.set(11,r,they,XS.money,`IF($K${rr}="","",SUMIFS($D:$D,$B:$B,${cr('$K'+rr)},$C:$C,"Mi deve",$G:$G,""))`).set(12,r,me,XS.money,`IF($K${rr}="","",SUMIFS($D:$D,$B:$B,${cr('$K'+rr)},$C:$C,"Devo",$G:$G,""))`)
        .set(13,r,p?they-me:'',p?XS.moneyT:XS.money,`IF($K${rr}="","",L${rr}-M${rr})`)});
    const pe=people.length+PSP+1;
    DB.set(10,pe,'Totale',XS.labelT);['L','M','N'].forEach((L2,i)=>DB.set(11+i,pe,sum(DB.rows.slice(1,pe).map(r=>r?.[11+i]?.v)),XS.moneyT,`SUM(${L2}2:${L2}${pe})`));
    DB.set(10,pe+2,'«Mi deve»: hai prestato tu (o hai pagato anche la sua parte). «Devo»: ti hanno prestato. Quando vi saldate scrivi la data in «Saldato il».',XS.muted);
    DB.set(10,pe+3,'Per una persona nuova scrivi il nome in una riga vuota di questo riepilogo.',XS.muted);
    dvNum(DB,`A2:A${ds.length+500}`,'date',DMIN,DMAX,'Scrivi una data valida.');dvNum(DB,`G2:G${ds.length+500}`,'date',DMIN,DMAX,'Scrivi una data valida.');
    dvList(DB,`C2:C${ds.length+500}`,'"Mi deve,Devo"');
    if(hasAcc)dvList(DB,`F2:F${ds.length+500} H2:H${ds.length+500}`,'ElencoConti',{warn:true});
  }

  await xlBreath(XB);
  // ---------- 4d. Mutui e prestiti: riepilogo + un piano rata per rata calcolato con formule dai parametri ----------
  const loanTot={res:0,cells:[]};
  if(state.loans.length){
    const LS=add('Mutui e prestiti',XP.violet);LS.height(3,30);LS.print.titles='$4:$4';
    const lh=['Nome','Capitale','TAN iniziale %','Rate','Prima rata','Rata attuale','Rate pagate','Debito residuo oggi','Interessi totali','Interessi pagati','Ultima rata','Piano'];
    [24,14,12,8,12,14,12,17,15,15,12,22].forEach((w,c)=>LS.width(c,w));
    LS.set(0,0,'Mutui e prestiti',XS.title);
    LS.set(0,1,'Ogni mutuo ha un foglio «Piano …» con i parametri (celle gialle) e il piano rata per rata calcolato con formule: cambia capitale, tasso, durata o un versamento e tutto si aggiorna.',XS.muted);
    lh.forEach((h,c)=>LS.set(c,3,h,XS.head));
    state.loans.forEach((L,li)=>{
      const I=loanInfo(L), N=Math.min(720,Math.max(L.n,I.rows.length)+120), rows=xlLoanRows(L,N);
      const PL=add('Piano '+L.name,XP.violet), q=XL.q(PL.name), F0=11, FL=10+N;   // righe Excel del piano
      [15,12,10,24,13,15,14,10,16,10,14,15,10,13].forEach((w,c)=>PL.width(c,w));
      PL.set(0,0,`Piano · ${L.name}`,XS.title);
      PL.set(0,1,'Celle gialle = dati del contratto: se le cambi, il piano si ricalcola.',XS.muted);
      PL.set(0,7,'Versamenti extra: colonne G-H',XS.muted).set(0,8,'Nuovo tasso: C · Debito banca: I',XS.muted);
      [['Capitale',+L.P,XS.inMoney],['TAN %',+L.tan,XS.inTan],['Numero di rate',+L.n,XS.inNum],['Prima rata',XL.serial(L.start),XS.inDate],['Spese per rata',+L.fee||0,XS.inMoney]]
        .forEach(([l,v,s],i)=>PL.set(0,2+i,l,XS.kpiL).set(1,2+i,v,s));
      dvNum(PL,'B3','decimal',0.01,1e9,'Il capitale è maggiore di zero.');dvNum(PL,'B4','decimal',0,30,'Il TAN va da 0 a 30 (per cento).');dvNum(PL,'B5','whole',1,600,'Da 1 a 600 rate.');
      dvNum(PL,'B6','date',DMIN,DMAX,'Scrivi la data della prima rata.');dvNum(PL,'B7','decimal',0,1000,'Spese tra 0 e 1000 €.');
      const act=rows.filter(r=>r.act), paid=act.filter(r=>r.date<=today).length, sumF=(arr,f)=>sum(arr.map(r=>r[f]));
      const kpi=[['Rata iniziale',act[0]?.D??0,XS.kpiV,`N(D${F0})`],['Rate pagate (fino a oggi)',paid,XS.intT,`COUNTIF(B${F0}:B${FL},"<="&TODAY())`],
        ['Debito residuo oggi',paid?act[paid-1].L:+L.P,XS.kpiV,`IF(E4=0,B3,INDEX(L${F0}:L${FL},E4))`],['Interessi totali',sumF(act,'E'),XS.kpiV,`SUM(E${F0}:E${FL})`],
        ['Interessi pagati',sumF(act.slice(0,paid),'E'),XS.kpiV,`SUMIFS(E${F0}:E${FL},B${F0}:B${FL},"<="&TODAY())`],['Ultima rata',act.length?XL.serial(act[act.length-1].date):'',XS.date,`MAX(B${F0}:B${FL})`],
        ['Totale da pagare',sumF(act,'K')+sum(rows.map(r=>+r.G||0)),XS.kpiV,`SUM(K${F0}:K${FL})+SUM(G${F0}:G${FL})`]];
      kpi.forEach(([l,v,s,f],i)=>PL.set(3,2+i,l,XS.kpiL).set(4,2+i,v,s,f));
      const hd=['N.','Data','TAN %','Rata','Interessi','Quota capitale','Versamento extra','Modo','Debito secondo la banca','Spese','Totale pagato','Debito residuo','Rate totali','Rata di base'];
      hd.forEach((h,c)=>PL.set(c,9,h,XS.head));
      rows.forEach((x,j)=>{const k=j+1,r=9+k,rr=r+1,p=rr-1,first=k===1;
        const Lp=first?'$B$3':`L${p}`, act=first?'$B$3>0.005':`N(L${p})>0.005`, g=f=>`IF(${act},${f},"")`;
        PL.set(0,r,x.act?k:'',XS.int,g(k));
        PL.set(1,r,x.act?XL.serial(x.date):'',XS.date,g(`EDATE($B$6,${k-1})`));
        const tasEv=(L.ev||[]).some(e=>e.t==='tasso'&&e.k===k);
        PL.set(2,r,x.C,tasEv?XS.inTan:XS.tan,tasEv?undefined:first?'$B$4':`C${p}`);
        PL.set(12,r,x.M,XS.int,first?'$B$5':`IF(AND(N(G${p})>0,H${p}="durata",N(L${p})>0),IFERROR(${k-1}+ROUNDUP(NPER(C${p}/1200,-N${p},L${p})-1E-9,0),M${p}),M${p})`);
        PL.set(13,r,x.act?x.R:'',XS.money,g(first?`ROUND(PMT(C${rr}/1200,MAX(1,M${rr}),-$B$3),2)`
          :`IF(OR(C${rr}<>C${p},AND(N(G${p})>0,H${p}<>"durata"),I${p}<>""),ROUND(PMT(C${rr}/1200,MAX(1,M${rr}-${k}+1),-L${p}),2),N${p})`));
        PL.set(4,r,x.act?x.E:'',XS.money,g(`ROUND(${Lp}*C${rr}/1200,2)`));
        PL.set(5,r,x.act?x.F:'',XS.money,g(`IF(OR(N${rr}-E${rr}>=${Lp},${k}>=M${rr}),${Lp},N${rr}-E${rr})`));
        PL.set(3,r,x.act?x.D:'',XS.money,g(`E${rr}+F${rr}`));
        if(x.G!=='')PL.set(6,r,x.G,XS.inMoney);if(x.H)PL.set(7,r,x.H,XS.inNum);if(x.I!=='')PL.set(8,r,x.I,XS.inMoney);
        PL.set(9,r,x.act?x.J:'',XS.money,g('$B$7'));
        PL.set(10,r,x.act?x.K:'',XS.money,g(`D${rr}+J${rr}`));
        PL.set(11,r,x.act?x.L:'',XS.moneyT,g(`IF(I${rr}<>"",I${rr},MAX(0,ROUND(${Lp}-F${rr}-MIN(N(G${rr}),${Lp}-F${rr}),2)))`));
      });
      PL.set(0,FL,!rows[N-1].act?'':'⚠ Il piano continua oltre le righe preparate: copia l’ultima riga più in basso.',XS.warn,`IF(N(L${FL})>0.005,"⚠ Il piano continua oltre le righe preparate: copia l’ultima riga più in basso.","")`);
      dvList(PL,`H${F0}:H${FL}`,'"rata,durata"',{title:'Dopo il versamento',msg:'rata = stessa fine, rata più bassa · durata = stessa rata, finisci prima'});
      dvNum(PL,`G${F0}:G${FL}`,'decimal',0,1e9,'Il versamento è un importo positivo.');
      PL.cfRule(`L${F0}:L${FL}`,XCF.bar('B8A9FF','<cfvo type="num" val="0"/><cfvo type="max"/>'));
      PL.cfRule(`A${F0}:N${FL}`,XCF.zebraIf('$A'+F0));
      PL.freeze={r:10};PL.height(9,30);PL.print.titles='$10:$10';
      // il grafico copre le rate del piano (se allunghi la durata, allarga l'intervallo del grafico)
      const CL=Math.min(FL,10+Math.max(+L.n,act.length)), cRows=rows.slice(0,CL-10);
      // stampa: solo le rate del piano (le 120 righe di riserva in fondo sono vuote); M-N (rate totali, rata di base) sono colonne di calcolo, raggruppate e chiuse
      PL.print.area=`$A$1:$N$${Math.min(FL+1,CL+1)}`;PL.group={from:12,to:13,closed:true};
      PL.charts.push({from:[6,1],to:[14,9],xml:XC.line('Debito residuo rata per rata',{ref:`${q}!$A$${F0}:$A$${CL}`,cache:cRows.map(x=>x.act?String(x.k):'')},[{name:'Debito residuo',ref:`${q}!$L$${F0}:$L$${CL}`,cache:cRows.map(x=>x.act?x.L:NaN),color:XP.violet}],{skip:cRows.length>36?12:cRows.length>18?6:0})});
      const r=4+li,rr=r+1;
      LS.set(0,r,L.name,XS.link).set(1,r,+L.P,XS.money,`${q}!B3`).set(2,r,+L.tan,XS.tan,`${q}!B4`).set(3,r,+L.n,XS.int,`${q}!B5`).set(4,r,XL.serial(L.start),XS.date,`${q}!B6`)
        .set(5,r,(act.find(x=>x.date>today)||act[act.length-1]||{D:0}).D,XS.money,`IFERROR(INDEX(${q}!D${F0}:D${FL},MIN(${q}!E4+1,COUNT(${q}!D${F0}:D${FL}))),0)`)
        .set(6,r,paid,XS.int,`${q}!E4`).set(7,r,PL.rows[4][4].v,XS.moneyT,`${q}!E5`).set(8,r,PL.rows[5][4].v,XS.money,`${q}!E6`).set(9,r,PL.rows[6][4].v,XS.money,`${q}!E7`)
        .set(10,r,PL.rows[7][4].v,XS.date,`${q}!E8`).set(11,r,PL.name,XS.link);
      LS.links.push({ref:XL.ref(0,r),loc:`${q}!A1`,text:L.name},{ref:XL.ref(11,r),loc:`${q}!A1`,text:PL.name});
      loanTot.res+=PL.rows[4][4].v;
    });
    const lt=4+state.loans.length;
    LS.set(0,lt,'Totale',XS.labelT).set(7,lt,loanTot.res,XS.moneyT,`SUM(H5:H${lt})`);
    for(const c of[1,2,3,4,5,6,8,9,10,11])LS.set(c,lt,'',XS.labelT);
    loanTot.ref=`'Mutui e prestiti'!$H$${lt+1}`;
    LS.freeze={r:4};
  }

  await xlBreath(XB);
  // ---------- 4e. Prossimi 30 giorni (fotografia del giorno dell'esportazione) ----------
  let N30=null;try{N30=next30(30)}catch(err){logError(err,'excel prossimi 30')}
  if(N30){
    const P3=add('Prossimi 30 giorni',XP.indigo);P3.height(3,22);P3.print.titles='$4:$4';
    [12,34,10,16,13,16,3,26,15].forEach((w,c)=>P3.width(c,w));
    P3.set(0,0,'Prossimi 30 giorni',XS.title);
    P3.set(0,1,`Previsione fatta dall’app il ${itDate(today)}: ricorrenti, spese e entrate in programma, spese fisse, rate e stipendi già inseriti. Puoi cambiare gli importi o aggiungere righe.${contiTot?' Il saldo parte dal totale di oggi nel foglio Conti.':''}`,XS.muted);
    const KIND={rec:'Ricorrente',planned:'In programma',inc:'Entrata in programma',fixed:'Spesa fissa',loan:'Rata',sal:'Stipendio'};
    const ph=['Data','Descrizione','Tipo','Voce','Importo',...(contiTot?['Saldo previsto']:[])];
    ph.forEach((h,c)=>P3.set(c,3,h,XS.head));
    let bal=contiTot?contiTot.v:0;
    N30.items.forEach((x,i)=>{const r=4+i,rr=r+1;bal+=x.out?-x.amount:x.amount;
      P3.set(0,r,XL.serial(x.date),XS.date).set(1,r,x.title).set(2,r,x.out?'Uscita':'Entrata').set(3,r,KIND[x.kind]||'').set(4,r,x.amount,x.out?XS.money:XS.moneyG);
      if(contiTot)P3.set(5,r,bal,XS.money,`${i?`F${rr-1}`:contiTot.ref}+IF(C${rr}="Entrata",E${rr},-E${rr})`)});
    const pEnd=Math.max(5,4+N30.items.length);
    P3.tables.push({name:'TabProssimi',ref:`A4:${contiTot?'F':'E'}${pEnd}`,columns:ph});
    P3.set(7,3,'Riepilogo',XS.head).set(8,3,'',XS.head);
    P3.set(7,4,'Uscite previste',XS.kpiL).set(8,4,N30.out,XS.kpiV,`SUMIFS(E5:E${pEnd+200},C5:C${pEnd+200},"Uscita")`);
    P3.set(7,5,'Entrate previste',XS.kpiL).set(8,5,N30.inc,XS.kpiV,`SUMIFS(E5:E${pEnd+200},C5:C${pEnd+200},"Entrata")`);
    if(contiTot){P3.set(7,6,'Saldo di partenza',XS.kpiL).set(8,6,contiTot.v,XS.kpiV,contiTot.ref);
      P3.set(7,7,'Punto più basso',XS.kpiL).set(8,7,N30.items.length?Math.min(contiTot.v,...P3.rows.slice(4,4+N30.items.length).map(r=>r[5].v)):contiTot.v,XS.kpiV,`MIN(I7,F5:F${pEnd})`)}
    if(!N30.items.length)P3.set(0,4,'Nessuna voce prevista nei prossimi 30 giorni.',XS.muted);
    dvList(P3,`C5:C${pEnd+200}`,'"Uscita,Entrata"');
    P3.freeze={r:4};
  }

  await xlBreath(XB);
  // ---------- 5. Un foglio per ogni mese: totali e categorie da Movimenti, elenco letto da Movimenti ----------
  const monthKeys=[...new Set([...moves.map(e=>keyOf(e.date)),...Object.keys(state.salary)])].sort().reverse();
  const firstRow=new Map();moves.forEach((e,i)=>{const k=keyOf(e.date);if(!firstRow.has(k))firstRow.set(k,i+2)});
  let mDone=0;const XSP=10;   // righe libere per i movimenti che aggiungerai in quel mese
  for(const k of monthKeys){
    if(++mDone%8===0){onProgress?.(mDone/monthKeys.length);await new Promise(r=>setTimeout(r,0))}
    const[yy,mm]=k.split('-').map(Number);
    const S=add(`${MS[mm-1]} ${yy}`,yy%2?'A3ADD6':'C7CEEA');   // schede dei mesi: un tono per anno, così gli anni si distinguono
    const mi=monthKeys.indexOf(k),prevK=monthKeys[mi+1],nextK=monthKeys[mi-1],mName=kk=>`${MS[+kk.slice(5)-1]} ${kk.slice(0,4)}`;
    if(prevK)S.link(0,1,'‹ '+mName(prevK),`${XL.q(mName(prevK))}!A1`);
    if(nextK)S.link(3,1,mName(nextK)+' ›',`${XL.q(mName(nextK))}!A1`);
    [12,8,10,26,34,13,3,26,13,11,13,12,13].forEach((w,c)=>S.width(c,w));
    const list=moves.filter(e=>keyOf(e.date)===k), n=list.length, first=11, rowsN=n+XSP, lastR=first+rowsN-1;
    const s1=sal(k), inc=sum(list.filter(e=>e.t==='Entrata').map(e=>e.amount)), sp=sum(list.filter(e=>e.t==='Spesa').map(e=>e.amount));
    S.set(0,0,`${MONTHS[mm-1]} ${yy}`,XS.title);
    const kp=[['Stipendio',s1,`SUMIFS(${STc('D')},${STc('A')},${yy},${STc('B')},${mm})`,XS.kpiV],['Altre entrate',inc,sumMv(EN,inMonth(yy,mm)),XS.kpiV],
      ['Spese',sp,sumMv(SP,inMonth(yy,mm)),XS.kpiV],['Saldo',s1+inc-sp,'B3+B4-B5',XS.kpiV],
      ['% risparmio',s1+inc>0?(s1+inc-sp)/(s1+inc):'','IF(B3+B4>0,B6/(B3+B4),"")',XS.pct]];
    kp.forEach(([l,v,f,s],i)=>S.set(0,2+i,l,XS.kpiL).set(1,2+i,v,s,f));
    S.merges.push('B3:C3','B4:C4','B5:C5','B6:C6','B7:C7');
    S.cfRule('B6',XCF.neg);
    // dove sono le righe del mese in Movimenti (che è in ordine di data): prima riga e quante sono
    S.set(4,2,'Movimenti del mese',XS.kpiL).set(5,2,n,XS.int,`COUNTIFS(${inMonth(yy,mm)})`);
    S.set(4,3,'Da riga di Movimenti',XS.muted).set(5,3,firstRow.get(k)||(moves.filter(e=>keyOf(e.date)<k).length+2),XS.helper,`COUNTIF(${MVc('A')},"<"&DATE(${yy},${mm},1))+2`);   // dato tecnico, in grigio
    S.set(4,4,'Elenco',XS.muted).set(5,4,'OK',XS.helper,`IF(Movimenti!$O$2=0,"OK","⚠ Ordina Movimenti per Data")`);
    S.cfRule('F5','<cfRule type="cellIs" dxfId="1" priority="PRIO" operator="notEqual"><formula>"OK"</formula></cfRule>');
    S.set(4,5,'L’elenco qui sotto è letto dal foglio Movimenti: cambia o aggiungi lì.',XS.muted);
    ['Data','Giorno','Tipo','Categoria','Nota','Importo'].forEach((h,c)=>S.set(c,9,h,XS.head));
    const ix=(col,i)=>`INDEX(${MVc(col)},$F$4+${i})`, gate=i=>`OR($F$5<>"OK",${i+1}>$F$3)`;
    const WD=`CHOOSE(WEEKDAY(A$R),${WDAY.map(w=>`"${w}"`).join(',')})`;
    for(let i=0;i<rowsN;i++){
      const r=first-1+i, rr=r+1, e=list[i];
      S.set(0,r,e?XL.serial(e.date):'',XS.date,`IF(${gate(i)},"",${ix('A',i)})`)
       .set(1,r,e?WDAY[new Date(e.date+'T12:00:00').getDay()]:'',0,`IF(A${rr}="","",${WD.replace('$R',rr)})`)
       .set(2,r,e?e.t:'',0,`IF(A${rr}="","",${ix('D',i)}&"")`).set(3,r,e?e.category:'',0,`IF(A${rr}="","",${ix('E',i)}&"")`)
       .set(4,r,e?(e.rec?'↻ ':'')+(e.receipt?'📎 ':'')+e.note:'',0,`IF(A${rr}="","",IF(${ix('G',i)}="Sì","↻ ","")&IF(${ix('I',i)}="Sì","📎 ","")&${ix('F',i)})`)
       .set(5,r,e?e.amount:'',e&&e.t==='Entrata'?XS.moneyG:XS.money,`IF(A${rr}="","",${ix('H',i)})`);
    }
    S.set(0,lastR,'',XS.muted,`IF(F3>${rowsN},"… altri "&(F3-${rowsN})&" movimenti: vedi il foglio Movimenti","")`);
    S.autoFilter=`A10:F${lastR}`;S.cfRule(`A11:F${lastR}`,XCF.zebraIf('$A11'));
    if(!n)S.set(4,6,'Nessun movimento registrato in questo mese.',XS.muted);
    // riepilogo per categoria (da Movimenti) + grafico
    const cm=Object.create(null);list.filter(e=>e.t==='Spesa').forEach(e=>cm[e.category]=(cm[e.category]||0)+e.amount);
    const ce=Object.entries(cm).sort((a,b)=>b[1]-a[1]);
    ['Categoria','Speso','% del mese','Budget','Stato','Tipo'].forEach((h,c)=>S.set(7+c,9,h,XS.head));
    const bS=`SUMIFS(Budget!$B$${bFirst}:$B$${bLast},Budget!$A$${bFirst}:$A$${bLast},${cr('H$R')})`;
    ce.forEach(([cat,v],i)=>{
      const r=10+i, rr=r+1, b=state.budgets[cat];
      S.set(7,r,cat).set(8,r,v,XS.money,sumMv(SP,`${MVc('E')},${cr('H'+rr)}`,inMonth(yy,mm)))
       .set(9,r,sp>0?v/sp:'',XS.pct,`IF($B$5>0,I${rr}/$B$5,"")`);
      S.set(10,r,b||'',XS.money,`IF(${bS.replace('$R',rr)}>0,${bS.replace('$R',rr)},"")`);
      S.set(11,r,b?(v>b?'Superato':v>=.8*b?'Attenzione':'OK'):'',0,`IF(N(K${rr})=0,"",IF(I${rr}>K${rr},"Superato",IF(I${rr}>=0.8*K${rr},"Attenzione","OK")))`);
      S.set(12,r,isSub(cat)?'sotto-limite':'',XS.muted,`IFERROR(IF(LEFT(INDEX(Budget!$G$${bFirst}:$G$${bLast},MATCH(${mr('H'+rr)},Budget!$A$${bFirst}:$A$${bLast},0)),5)="Sotto","sotto-limite",""),"")`);
    });
    const oc=10+ce.length;   // R4: mese senza spese (solo stipendio o entrate): niente SUM(I11:I10) dentro I11, era un riferimento circolare
    S.set(7,oc,'Altre categorie',XS.muted).set(8,oc,0,XS.moneyZ,ce.length?`ROUND($B$5-SUM(I11:I${oc}),2)`:'ROUND($B$5,2)').set(9,oc,undefined,XS.pct,`IF(I${oc+1}*$B$5,I${oc+1}/$B$5,"")`);   // a zero: niente «0,0%»
    if(ce.length){
      S.cfRule(`L11:L${oc}`,XCF.text('Superato',1));S.cfRule(`L11:L${oc}`,XCF.text('Attenzione',4));S.cfRule(`L11:L${oc}`,XCF.text('OK',3));
      S.cfRule(`J11:J${oc}`,XCF.bar(XP.coral));
      const q=XL.q(S.name);
      // barre orizzontali dalla categoria più cara, ognuna col colore della categoria nell'app
      S.charts.push({from:[7,13+ce.length],to:[13,17+ce.length+Math.max(12,Math.round(ce.length*1.25))],xml:XC.bar(`Spese di ${MONTHS[mm-1].toLowerCase()} per categoria`,
        {ref:`${q}!$H$11:$H$${10+ce.length}`,cache:ce.map(x=>x[0])},[{name:'Speso',ref:`${q}!$I$11:$I$${10+ce.length}`,cache:ce.map(x=>x[1]),color:XP.coral}],{dir:'bar',labels:true,pts:ce.map(x=>xlCatColor(x[0])),legend:false})});
    }
    S.freeze={r:10};S.height(9,22);S.print.titles='$10:$10';
  }

  // ---------- Indice: totali calcolati, come si usa, elenco dei fogli e griglia dei mesi ----------
  // celle unite con lo stesso stile su tutte le celle (così bordi e sfondo si vedono su tutta la larghezza)
  const box=(sh,c1,c2,r,v,s,f)=>{sh.set(c1,r,v,s,f);for(let c=c1+1;c<=c2;c++)sh.set(c,r,'',s);if(c2>c1)sh.merges.push(`${XL.ref(c1,r)}:${XL.ref(c2,r)}`);return sh};
  const band=(sh,c1,c2,r,text,f)=>{sh.set(c1,r,text,XS.section,f);for(let c=c1+1;c<=c2;c++)sh.set(c,r,'',XS.section);sh.height(r,24)};
  IX.width(0,34);for(let c=1;c<=12;c++)IX.width(c,8.5);
  IX.set(0,0,'Budget Flow — i tuoi dati',XS.title);IX.height(0,30);
  IX.set(0,1,`Creato il ${new Date().toLocaleDateString('it-IT')} con Budget Flow ${APP_VERSION}. Clicca il nome di un foglio per aprirlo; in ogni foglio «← Indice» riporta qui.`,XS.muted);
  band(IX,0,12,3,'In breve');
  const dates=moves.map(e=>e.date), allE=sum(state.expenses.map(e=>e.amount)), allI=sum(state.incomes.map(e=>e.amount))+sum(Object.values(state.salary));
  const kpis=[['Primo movimento',dates.length?XL.serial(dates[0]):'',XS.dateK,`IF(COUNT(${MVc('A')})=0,"",MIN(${MVc('A')}))`],
    ['Ultimo movimento',dates.length?XL.serial(dates[dates.length-1]):'',XS.dateK,`IF(COUNT(${MVc('A')})=0,"",MAX(${MVc('A')}))`],
    ['Spese registrate',state.expenses.length,XS.intK,`COUNTIF(${MVc('D')},"Spesa")`],['Entrate registrate',state.incomes.length,XS.intK,`COUNTIF(${MVc('D')},"Entrata")`],
    ['Totale spese',allE,XS.moneyK,`SUMIFS(${MVc('H')},${SP})`],['Totale entrate (stipendi compresi)',allI,XS.moneyK,`SUMIFS(${MVc('H')},${EN})+SUM(${STc('D')})`],
    ['Risparmio complessivo',allI-allE,XS.moneyK,'B10-B9']];
  if(contiTot)kpis.push(['Totale sui conti oggi',contiTot.v,XS.moneyK,contiTot.ref]);
  if(loanTot.ref)kpis.push(['Debito residuo di mutui e prestiti',loanTot.res,XS.moneyK,loanTot.ref]);
  kpis.forEach(([l,v,s,f],i)=>{IX.set(0,4+i,l,XS.kpiL);box(IX,1,3,4+i,v,s,f)});
  IX.cfRule('B11',XCF.neg);
  let ir=5+kpis.length;
  band(IX,0,12,ir,'Come si usa');ir++;
  [['Anno e mese','si scelgono nelle celle gialle della Dashboard (primo foglio): Riepilogo, Categorie, Gruppi e Budget seguono'],
   ['Dove scrivi','Movimenti, Stipendi, Budget (colonne B e H), Ricorrenti, Conti, Spostamenti, Debiti, Versamenti obiettivi, celle gialle dei Piani'],
   ['Tutto il resto','è calcolato con formule: se cambi o aggiungi un dato, totali, fogli dei mesi e grafici si aggiornano'],
   ['Menu a tendina','Tipo, Categoria, Conto, Gruppo: l’elenco delle categorie è nel foglio Budget']].forEach(([a,b2])=>{IX.set(0,ir,a,XS.kpiL);box(IX,1,12,ir,b2,XS.muted);ir++});
  ir++;band(IX,0,12,ir,'Fogli');ir++;
  IX.set(0,ir,'Foglio',XS.headL);box(IX,1,12,ir,'Cosa contiene',XS.headL);IX.height(ir,22);ir++;
  const DESC={Dashboard:'Il quadro a colpo d’occhio: scegli anno e mese; tessere del mese e dell’anno, categorie principali, budget del mese e 4 grafici',
    Riepilogo:'I 12 mesi dell\u2019anno scelto con entrate, spese, saldo e 3 grafici',
    Anni:'Confronto anno per anno con grafico',Categorie:'Spese di ogni categoria mese per mese, mappa di colore e grafico',
    Budget:'Elenco delle categorie, budget mensili, gruppi, speso nel mese scelto e negli ultimi 12 mesi',Movimenti:'Tutte le spese ed entrate (la fonte dei riepiloghi), con filtri e menu a tendina',
    Ricorrenti:'Mutuo, affitto, abbonamenti e altre spese automatiche, con stato e costo annuo','Spese annuali':'Quanto metti da parte ogni mese per recuperare le spese già pagate che durano mesi, quanto hai già recuperato e quanto manca',Gruppi:'Spese dei gruppi mese per mese, con grafico',Obiettivi:'Traguardi e quanto hai messo da parte',
    'Versamenti obiettivi':'Soldi messi da parte (o ripresi) per ogni obiettivo',Stipendi:'Lo stipendio di ogni mese',Cedolini:'Elenco dei cedolini PDF allegati',
    Conti:'Saldo di ogni conto calcolato da movimenti, spostamenti e prestiti',Spostamenti:'Soldi spostati tra i tuoi conti',Debiti:'Chi deve a chi: prestiti e spese divise',
    'Mutui e prestiti':'Riepilogo dei mutui: rata, debito residuo, interessi','Prossimi 30 giorni':'Uscite ed entrate previste e saldo giorno per giorno'};
  const monthSheets=new Set(monthKeys.map(k=>`${MS[+k.slice(5)-1]} ${k.slice(0,4)}`)), ix0=ir;
  sheets.filter(sh=>sh!==IX&&!monthSheets.has(sh.name)).forEach(sh=>{
    IX.link(0,ir,sh.name,`${XL.q(sh.name)}!A1`);box(IX,1,12,ir,DESC[sh.name]||(sh.name.startsWith('Piano ')?'Piano rata per rata calcolato dai parametri (celle gialle)':''),XS.text);ir++;
  });
  IX.cfRule(`A${ix0+1}:M${ir}`,XCF.zebra);
  // i fogli dei mesi: una griglia anno × mese, ogni casella porta al suo foglio
  if(monthKeys.length){
    ir++;band(IX,0,12,ir,'Fogli dei mesi (movimenti, totali, budget e grafico del mese)');ir++;
    IX.set(0,ir,'Anno',XS.head);MS.forEach((m,i)=>IX.set(1+i,ir,m,XS.head));IX.height(ir,22);ir++;
    [...new Set(monthKeys.map(k=>+k.slice(0,4)))].sort((a,b2)=>b2-a).forEach(yy=>{
      IX.set(0,ir,yy,XS.gridY);
      for(let M=1;M<=12;M++){const nm=`${MS[M-1]} ${yy}`;if(monthSheets.has(nm))IX.link(M,ir,MS[M-1],`${XL.q(nm)}!A1`,XS.linkC);else IX.set(M,ir,'',XS.gridE)}
      ir++;
    });
  }
  IX.print={orient:'portrait',titles:null};

  // ---------- Dashboard (primo foglio) ----------
  // Tutto è formula. Anno (C4) e mese (G4) si scelgono qui; legge Riepilogo, Categorie e Budget, che a loro volta leggono Movimenti.
  {
    const D=DSH, CC=[1,5,9,13];                       // colonne di partenza delle 4 tessere (B, F, J, N)
    [2,11,11,11,2.5,11,11,11,2.5,11,11,11,2.5,11,11,11,2,12,12].forEach((w,c)=>D.width(c,w));D.hidden.add(17);D.hidden.add(18);   // R, S: colonne di appoggio nascoste
    D.zoom=90;D.print={orient:'portrait',titles:null,fitH:1};   // stampata sta in una pagina
    D.set(1,0,'Budget Flow · Dashboard',XS.title);D.height(0,32);D.link(15,0,'← Indice','Indice!A1',XS.back);
    D.set(1,1,`Dati al ${new Date().toLocaleDateString('it-IT')}. Ogni numero è una formula: se cambi Movimenti, Stipendi o Budget, la dashboard si aggiorna.`,XS.muted);
    D.set(1,3,'Anno',XS.kpiL).set(2,3,Y,XS.input);
    D.dv.push(`<dataValidation type="list" allowBlank="0" showInputMessage="1" showErrorMessage="1" errorStyle="warning" promptTitle="Anno" prompt="Scegli l'anno: tutto il file si aggiorna" sqref="C4"><formula1>"${yList.join(',')}"</formula1></dataValidation>`);
    D.set(5,3,'Mese',XS.kpiL);box(D,6,7,3,MONTHS[m0-1],XS.input);D.height(3,24);
    D.set(9,3,'← celle gialle: scegli anno e mese dai menu. Tutto il file si aggiorna.',XS.muted);
    D.dv.push(`<dataValidation type="list" allowBlank="0" showInputMessage="1" showErrorMessage="1" promptTitle="Mese" prompt="Scegli il mese da guardare" sqref="G4:H4"><formula1>"${MONTHS.join(',')}"</formula1></dataValidation>`);
    D.set(17,3,m0,XS.helper,'IFERROR(MATCH(G4,Riepilogo!$B$5:$B$16,0),12)');   // R4 = numero del mese scelto (lo usa anche il foglio Budget)
    const card=(r,k,label,v,vs,f,sv,ss,sf)=>{const c=CC[k];box(D,c,c+2,r,label,XS.cardL);box(D,c,c+2,r+1,v,vs,f);box(D,c,c+2,r+2,sv,ss,sf)};
    const sizeCards=r=>D.height(r,20).height(r+1,36).height(r+2,20);
    const mI=m0-1, mSp=cache.F[mI], mIn=cache.E[mI], mBal=cache.G[mI], mSal=R.rows[4+mI][2].v, tF=sum(cache.F);
    band(D,1,15,5,`Il mese: ${MONTHS[mI]} ${Y}`,'"Il mese: "&G4&" "&C4');
    sizeCards(6);
    const avgM=spMonths.length?sum(spMonths)/spMonths.length:0;
    card(6,0,'SPESO NEL MESE',mSp,XS.cardV,'INDEX(Riepilogo!$F$5:$F$16,$R$4)',avgM,XS.cardSm,'Riepilogo!$E$19');
    card(6,1,'ENTRATE DEL MESE',mIn,XS.cardV,'INDEX(Riepilogo!$E$5:$E$16,$R$4)',mSal,XS.cardSi,'INDEX(Riepilogo!$C$5:$C$16,$R$4)');
    card(6,2,'RISPARMIO DEL MESE',mBal,XS.cardV,'INDEX(Riepilogo!$G$5:$G$16,$R$4)',mIn>0?mBal/mIn:'',XS.cardSp,'IF(F8>0,J8/F8,"")');
    // budget del mese: le voci con budget del foglio Budget (gruppi + categorie fuori dai gruppi con budget, come la quota del giorno dell'app).
    // Il foglio Budget mostra il mese scelto qui (Budget!B2), quindi budget e speso si leggono da lì: cambi un budget o il gruppo di una categoria e la dashboard segue.
    const bl=[];
    bcats.forEach((c,i)=>{if(state.budgets[c]>0&&!isSub(c))bl.push({row:bFirst+i})});
    groupsAll.forEach((g,i)=>{if(g.budget>0)bl.push({row:gFirst+i})});
    bl.forEach(x=>{const rw=BU.rows[x.row-1];x.name=rw[0].v;x.b=rw[1].v;x.sp=rw[2].v});
    const b0=37, bEnd=b0+Math.max(bl.length,1)-1, bTotR=bEnd+1;   // righe 0-based della tabella dei budget
    const BB=c=>`Budget!$${c}$${bFirst}:$${c}$${bLast}`;
    const bTotF=grp?[`Budget!$B$${gLast+1}`,`Budget!$C$${gLast+1}`]:[`Budget!$B$${bLast+1}`,`SUMIFS(${BB('C')},${BB('B')},">0",${BB('G')},"<>Sotto*")`];
    const bTotB=grp?BU.rows[gLast][1].v:BU.rows[bLast][1].v, bTotS=grp?BU.rows[gLast][2].v:curB;
    if(bl.length)card(6,3,'BUDGET USATO',bTotB>0?bTotS/bTotB:'',XS.cardP,`IF(M${bTotR+1}>0,O${bTotR+1}/M${bTotR+1},"")`,bTotB-bTotS,XS.cardSb,`M${bTotR+1}-O${bTotR+1}`);
    else card(6,3,'BUDGET USATO','—',XS.cardV,null,'nessun budget impostato',XS.cardS);
    D.cfRule('J8',XCF.neg);D.cfRule('N8',XCF.over);
    // tessere dell'anno
    band(D,1,15,10,`L’anno ${Y}`,'"L’anno "&C4');
    sizeCards(11);
    const maxF=Math.max(0,...cache.F),nY=R.rows[16][9].v;
    card(11,0,'SPESE DELL’ANNO',tF,XS.cardV,'Riepilogo!$F$17',nY,XS.cardSn,'Riepilogo!$J$17');
    card(11,1,'ENTRATE DELL’ANNO',tE,XS.cardV,'Riepilogo!$E$17',R.rows[16][2].v,XS.cardSi,'Riepilogo!$C$17');
    card(11,2,'RISPARMIO DELL’ANNO',tG,XS.cardV,'Riepilogo!$G$17',tE>0?tG/tE:'',XS.cardSp,'Riepilogo!$H$17');
    card(11,3,'MESE PIÙ CARO',maxF>0?MONTHS[cache.F.indexOf(maxF)]:'—',XS.cardV,'Riepilogo!$E$20',maxF,XS.cardSo,'MAX(Riepilogo!$F$5:$F$16)');
    D.cfRule('J13',XCF.neg);
    // grafici principali
    band(D,1,7,15,'Entrate e spese mese per mese');band(D,9,15,15,'Dove vanno i soldi nell’anno');
    D.charts.push({from:[1,16],to:[8,34],xml:XC.combo('Entrate, spese e saldo',mcat,[
      {name:'Entrate',ref:'Riepilogo!$E$5:$E$16',cache:cache.E,color:XP.teal},{name:'Spese',ref:'Riepilogo!$F$5:$F$16',cache:cache.F,color:XP.coral}],
      [{name:'Saldo',ref:'Riepilogo!$G$5:$G$16',cache:cache.G,color:XP.indigo}])});
    // categorie principali dell'anno: le 8 più care (formule LARGE/INDEX, pareggi risolti con il numero di riga) + «Altre categorie»
    const t0=37, top=8, cR=c=>`Categorie!$${c}$5:$${c}$${Math.max(5,oR)}`, CN=cR('N'), CA=cR('A'), cTot=`Categorie!$N$${tr+1}`, first='ROW(Categorie!$N$5)';
    band(D,1,7,35,'Categorie principali dell’anno');
    D.set(1,36,'#',XS.head);box(D,2,4,36,'Categoria',XS.headL);D.set(5,36,'Speso',XS.head).set(6,36,'% del totale',XS.head).set(7,36,'Media al mese',XS.head);D.height(36,30);
    const allOrd=cats.map((c,i)=>({c,i,v:catTotals[i],h:catTotals[i]+(5+i)/1e7})).sort((a,b2)=>b2.h-a.h), topC=allOrd.filter(x=>x.h>=0.005).slice(0,top);
    const yTot=C.rows[tr][13].v, nAct=Math.max(1,spMonths.length);
    for(let k=0;k<top;k++){
      const r=t0+k, rr=r+1, x=topC[k];
      D.set(17,r,allOrd[k]?allOrd[k].h:0,XS.helper,cats.length?`IFERROR(SUMPRODUCT(LARGE(${CN}+ROW(${CN})/1E7,${k+1})),0)`:'0');
      D.set(18,r,x?x.i+1:0,XS.helper,cats.length?`IF($R${rr}<0.005,0,SUMPRODUCT((${CN}+ROW(${CN})/1E7=$R${rr})*ROW(${CN}))-${first}+1)`:'0');
      D.set(1,r,x?k+1:'',XS.rank,`IF($S${rr}=0,"",${k+1})`);   // posto vuoto (meno di 8 categorie con spese): niente numero
      box(D,2,4,r,x?x.c:'',XS.text,`IF($S${rr}=0,"",INDEX(${CA},$S${rr}))`);
      D.set(5,r,x?x.v:'',XS.money,`IF($S${rr}=0,"",INDEX(${CN},$S${rr}))`);
      D.set(6,r,x&&yTot>0?x.v/yTot:'',XS.pct,`IF(OR(F${rr}="",${cTot}=0),"",F${rr}/${cTot})`);
      D.set(7,r,x?x.v/nAct:'',XS.money,`IF(F${rr}="","",F${rr}/MAX(1,COUNTIF(Riepilogo!$F$5:$F$16,">0")))`);
    }
    const oRd=t0+top, oRest=Math.max(0,yTot-sum(topC.map(x=>x.v)));
    D.set(1,oRd,'',XS.rank);box(D,2,4,oRd,'Altre categorie',XS.text);
    D.set(5,oRd,oRest,XS.moneyZ,`MAX(0,${cTot}-SUM(F${t0+1}:F${oRd}))`).set(6,oRd,yTot>0&&oRest>0.005?oRest/yTot:'',XS.pct,`IF(OR(${cTot}=0,F${oRd+1}<0.005),"",F${oRd+1}/${cTot})`).set(7,oRd,oRest/nAct,XS.moneyZ,`F${oRd+1}/MAX(1,COUNTIF(Riepilogo!$F$5:$F$16,">0"))`);
    D.set(1,oRd+1,'',XS.labelT);box(D,2,4,oRd+1,'Totale dell’anno',XS.labelT);D.set(5,oRd+1,yTot,XS.moneyT,cTot).set(6,oRd+1,yTot>0?1:'',XS.pctT,`IF(${cTot}=0,"",1)`).set(7,oRd+1,yTot/nAct,XS.moneyT,`F${oRd+2}/MAX(1,COUNTIF(Riepilogo!$F$5:$F$16,">0"))`);
    D.cfRule(`F${t0+1}:F${oRd}`,XCF.bar(XP.coral));D.cfRule(`B${t0+1}:H${oRd+1}`,XCF.zebra);
    const dCat=[...topC.map(x=>x.c),...Array(top-topC.length).fill(''),'Altre categorie'], dVal=[...topC.map(x=>x.v),...Array(top-topC.length).fill(NaN),oRest];
    D.charts.push({from:[9,16],to:[16,34],xml:XC.doughnut('Spese dell’anno per categoria',{ref:`Dashboard!$C$${t0+1}:$C$${oRd+1}`,cache:dCat},{name:'Speso',ref:`Dashboard!$F$${t0+1}:$F$${oRd+1}`,cache:dVal},XL_RANK)});
    // budget del mese scelto
    band(D,9,15,35,`Budget di ${MONTHS[mI].toLowerCase()}`,'"Budget di "&LOWER(G4)');
    box(D,9,11,36,'Voce',XS.headL);box(D,12,13,36,'Budget',XS.head);D.set(14,36,'Speso',XS.head).set(15,36,'% usato',XS.head);
    if(bl.length){
      bl.forEach((x,i)=>{
        const r=b0+i, rr=r+1;
        box(D,9,11,r,x.name,XS.text,`Budget!$A$${x.row}&""`);box(D,12,13,r,x.b,XS.money,`N(Budget!$B$${x.row})`);
        D.set(14,r,x.sp,XS.moneyZ,`N(Budget!$C$${x.row})`).set(15,r,x.b>0?x.sp/x.b:'',XS.pct,`IF(M${rr}>0,O${rr}/M${rr},"")`);
      });
      box(D,9,11,bTotR,'Totale',XS.labelT);box(D,12,13,bTotR,bTotB,XS.moneyT,bTotF[0]);
      D.set(14,bTotR,bTotS,XS.moneyT,bTotF[1]).set(15,bTotR,bTotB>0?bTotS/bTotB:'',XS.pctT,`IF(M${bTotR+1}>0,O${bTotR+1}/M${bTotR+1},"")`);
      D.cfRule(`P${b0+1}:P${bTotR+1}`,XCF.over);D.cfRule(`P${b0+1}:P${bEnd+1}`,XCF.bar(XP.violet,'<cfvo type="num" val="0"/><cfvo type="num" val="1"/>'));D.cfRule(`J${b0+1}:O${bEnd+1}`,XCF.zebra);
    }else box(D,9,15,b0,'Nessun budget impostato: scrivili nell’app (Piani) o nel foglio Budget.',XS.muted);
    // in fondo: confronto tra gli anni e budget contro speso
    const gR=Math.max(oRd+1,bTotR)+2;
    band(D,1,7,gR,'Confronto tra gli anni');
    if(years.length)D.charts.push({from:[1,gR+1],to:[8,gR+19],xml:XC.bar('Entrate, spese e risparmio per anno',{ref:`Anni!$A$5:$A$${4+years.length}`,cache:years.map(String)},[
      {name:'Entrate',ref:`Anni!$D$5:$D$${4+years.length}`,cache:ac.E,color:XP.teal},{name:'Spese',ref:`Anni!$E$5:$E$${4+years.length}`,cache:ac.F,color:XP.coral},
      {name:'Risparmio',ref:`Anni!$F$5:$F$${4+years.length}`,cache:ac.G,color:XP.indigo}])});
    if(bl.length){
      band(D,9,15,gR,'Budget e speso del mese');
      D.charts.push({from:[9,gR+1],to:[16,gR+Math.max(19,bl.length*2+6)],xml:XC.bar('Budget e speso nel mese scelto',{ref:`Dashboard!$J$${b0+1}:$J$${bEnd+1}`,cache:bl.map(x=>x.name)},[
        {name:'Budget',ref:`Dashboard!$M$${b0+1}:$M$${bEnd+1}`,cache:bl.map(x=>x.b),color:XP.soft},{name:'Speso',ref:`Dashboard!$O$${b0+1}:$O$${bEnd+1}`,cache:bl.map(x=>x.sp),color:XP.indigo}],{dir:'bar'})});
    }
    D.active='G4';
  }
  // «← Indice» in alto a destra in ogni foglio (prima cella libera della riga 1 dopo le colonne usate)
  sheets.forEach(sh=>{if(sh===IX||sh===DSH)return;let c=Math.max(sh.colW.length-1,1);while(sh.rows[0]?.[c]||sh.hidden.has(c)||sh.group&&c>=sh.group.from&&c<=sh.group.to)c++;sh.link(c,0,'← Indice','Indice!A1',XS.back)});
  return{sheets,names,monthKeys};
}
async function exportExcel(){
  if(xlsBusy||!state)return;xlsBusy=true;
  const btns=[...document.querySelectorAll('.xlsBtn')];btns.forEach(b=>b.disabled=true);
  toast('Preparo il file Excel…');
  try{
    const{sheets,names,monthKeys}=await xlBook(p=>toast(`Preparo il file Excel… ${Math.round(p*100)}%`));
    const blob=await buildXlsx(sheets,names);
    download(`Budget Flow ${todayStr()}.xlsx`,blob,blob.type);   // nome chiaro: programma e giorno dell'esportazione
    toast(`Excel scaricato: ${sheets.length} fogli (${monthKeys.length} mensili)`);
  }catch(err){console.error(err);alert('Esportazione non riuscita: '+err.message)}
  finally{xlsBusy=false;btns.forEach(b=>b.disabled=false)}
}

async function resetAll(){
  if(!confirm('Cancellare TUTTI i dati e ripartire dai dati di esempio?\nSe non hai un backup recente, scaricalo prima.'+(sync?'\nVerranno cancellati anche sugli altri dispositivi sincronizzati.':'')+'\n\nPer 7 giorni potrai annullare da «Ripristina i dati di prima».'))return;
  if(!await safePreReplace())return;replaceAll({expenses:demoExpenses()});save();toast('Dati di esempio ripristinati');
}
async function wipeAll(){
  if(!confirm('Cancellare TUTTI i dati e partire da zero?\nSe non hai un backup recente, scaricalo prima.'+(sync?'\nVerranno cancellati anche sugli altri dispositivi sincronizzati.':'')+'\n\nPer 7 giorni potrai annullare da «Ripristina i dati di prima».'))return;
  if(!await safePreReplace())return;replaceAll({});save();toast('Archivio svuotato');
}

/* ================================================================
   SINCRONIZZAZIONE (GitHub Gist segreto + cifratura AES-GCM)
   - Gist "dati":     salt.txt + budget.enc.N (stato cifrato, a blocchi < 1 MB)
   - Gist "cedolini": <fid>.N (PDF cifrati), scaricati solo quando servono
   - Unione per elemento: vince la modifica più recente, le eliminazioni si propagano
   ================================================================ */
const NEW_PASS_MIN=12;   // passphrase di un cloud nuovo o rinnovato (S2); per collegarsi a uno esistente bastano 8 caratteri come prima
const MAIN_DESC='Budget Flow · dati cifrati', PDF_DESC='Budget Flow · cedolini cifrati', CHUNK=900000;
const README='Dati cifrati di Budget Flow. Non modificare né eliminare questi file: servono alla sincronizzazione.';
const syncSt={busy:false,again:false,error:'',timer:0,lastAuto:0};

// --- Cifratura ---
const b64=buf=>{const u=buf instanceof Uint8Array?buf:new Uint8Array(buf);let s='';for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode(...u.subarray(i,i+0x8000));return btoa(s)};
const unb64=s=>{const t=atob(s),n=t.length,u=new Uint8Array(n);for(let i=0;i<n;i++)u[i]=t.charCodeAt(i);return u};   // R5: stessi byte, ~4 volte più veloce di Uint8Array.from (6 MB di dati cifrati a ogni sincronizzazione)
const keyCache=new Map();
async function deriveKey(pass,salt){
  const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass),'PBKDF2',false,['deriveBits']);
  return b64(await crypto.subtle.deriveBits({name:'PBKDF2',salt:unb64(salt),iterations:310000,hash:'SHA-256'},base,256));
}
async function aesKey(k){
  if(!keyCache.has(k))keyCache.set(k,await crypto.subtle.importKey('raw',unb64(k),'AES-GCM',false,['encrypt','decrypt']));
  return keyCache.get(k);
}
const canGzip=typeof CompressionStream!=='undefined'&&typeof DecompressionStream!=='undefined';
const gzip=(u,mode)=>packStream(u,mode==='c'?new CompressionStream('gzip'):new DecompressionStream('gzip'));   // R5: a pezzi, senza blocchi lunghi
// BF2 = compresso con gzip e poi cifrato (circa 9 volte più leggero); BF1 = solo cifrato (versioni precedenti)
/* R1 · BF3 = come BF2, ma il nome del file nel Gist (budget.enc, token.enc, img_…, pdf_…) è legato al contenuto (dati aggiuntivi
   autenticati di AES-GCM): chi ha il token non può scambiare tra loro due allegati cifrati. Per ora BF3 si LEGGE soltanto
   (fase 1): le versioni precedenti non lo capirebbero, quindi si continua a scrivere BF2. Una versione futura potrà scrivere
   BF3 quando tutti i dispositivi avranno questa versione (opts.v3 serve solo alle prove). */
const bf3Aad=name=>new TextEncoder().encode('BudgetFlow-v3|'+String(name||''));
/* R5: testo lungo → byte compressi a pezzi (TextEncoderStream + gzip), senza il passaggio in un colpo di tutto il testo
   (6 MB con 50.000 spese: ~0,2 s di blocco sul telefono). Stessi byte: lo stream gestisce le emoji tagliate tra due pezzi */
const gzipText=async t=>{let o=0,k=0;const CH=1<<18;
  const rs=new ReadableStream({async pull(c){if(o>=t.length){c.close();return}if(++k%2===0)await yieldNow();c.enqueue(t.slice(o,o+=CH))}},{highWaterMark:0});
  return new Uint8Array(await new Response(rs.pipeThrough(new TextEncoderStream()).pipeThrough(new CompressionStream('gzip'))).arrayBuffer())};
async function encrypt(text,k=sync.key,opts){
  let data=null, tag='BF1:';
  if(canGzip&&typeof TextEncoderStream!=='undefined'&&text.length>1<<19){try{data=await gzipText(text);tag='BF2:'}catch{data=null}}
  if(!data){data=new TextEncoder().encode(text);tag='BF1:';if(canGzip){try{data=await gzip(data,'c');tag='BF2:'}catch{}}}
  const v3=!!opts?.v3&&tag==='BF2:';if(v3)tag='BF3:';
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,...(v3?{additionalData:bf3Aad(opts.name)}:{})},await aesKey(k),data));
  const out=new Uint8Array(12+ct.length);out.set(iv);out.set(ct,12);
  return tag+b64(out);
}
async function decrypt(s,k=sync.key,name){
  const tag=String(s||'').slice(0,4);
  if(tag!=='BF1:'&&tag!=='BF2:'&&tag!=='BF3:')throw new Error('Formato non riconosciuto');
  const u=unb64(s.slice(4));
  let pt=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:u.subarray(0,12),...(tag==='BF3:'?{additionalData:bf3Aad(name)}:{})},await aesKey(k),u.subarray(12)));
  if(tag!=='BF1:'){
    if(!canGzip)throw new Error('Questo browser è troppo vecchio per leggere i dati sincronizzati: aggiornalo');
    pt=await gzip(pt,'d');
  }
  return new TextDecoder().decode(pt);
}

// --- API GitHub ---
async function gh(path,{method='GET',body,token=sync?.token,etag}={}){
  let r;
  const doFetch=tag=>fetch('https://api.github.com'+path,{method,cache:'no-store',
    headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json',...(body?{'Content-Type':'application/json'}:{}),...(tag?{'If-None-Match':tag}:{})},
    body:body&&JSON.stringify(body)});
  try{r=await doFetch(etag)}
  catch{
    // con la rete presente, un errore sulla richiesta "condizionale" fa ripiegare su quella normale
    if(etag&&navigator.onLine!==false){try{r=await doFetch();if(sync){sync.noEtag=true;writeJSON(SYNC_KEY,sync)}}catch{}}
    if(!r)throw Object.assign(new Error('Sei offline: le modifiche restano su questo dispositivo e partono da sole appena torna la connessione'),{offline:true});
  }
  if(r.status===304)return{notModified:true};
  if(r.status===401)throw Object.assign(new Error('Token GitHub non valido, revocato o scaduto: sul dispositivo dove l\u2019hai cambiato premi «Sincronizza ora», oppure qui «Cambia token»'),{code:401});
  if(r.status===403||r.status===429)throw new Error('GitHub ha rifiutato la richiesta: il token deve avere il permesso "gist" (o è stato superato il limite di richieste)');
  if(r.status===404)throw Object.assign(new Error('Dati di sincronizzazione non trovati su GitHub (Gist eliminato, o cifratura rinnovata da un altro dispositivo): scollega e ricollega questo dispositivo'),{code:404});
  if(!r.ok)throw new Error('Errore GitHub '+r.status);
  const j=r.status===204?null:await r.json();
  if(j&&method==='GET')j._etag=r.headers.get('ETag');
  return j;
}
const chunkIdx=(f,name)=>f.startsWith(name+'.')&&/^\d+$/.test(f.slice(name.length+1))?+f.slice(name.length+1):-1;
function readChunks(files,name){
  const parts=Object.keys(files).filter(f=>chunkIdx(f,name)>=0).sort((a,b)=>chunkIdx(a,name)-chunkIdx(b,name));
  if(!parts.length)return null;
  return parts.map(f=>{if(files[f].truncated)throw new Error('File di sincronizzazione troppo grande');return files[f].content}).join('');
}
function writeChunks(out,files,name,text){
  let i=0;for(let p=0;p<text.length;p+=CHUNK)out[`${name}.${i++}`]={content:text.slice(p,p+CHUNK)};
  for(const f of Object.keys(files||{}))if(chunkIdx(f,name)>=i)out[f]=null;
}
const pdfNames=files=>new Set(Object.keys(files).map(f=>f.replace(/\.\d+$/,'')).filter(f=>f.startsWith('pdf_')||f.startsWith('img_')));

// --- Unione di due stati ---
function mergeStates(a,b){
  // solo chiavi proprie (una categoria chiamata «constructor» o «valueOf» non deve pescare dal prototipo)
  const own=(o,k)=>o!=null&&Object.prototype.hasOwnProperty.call(o,k),get=(o,k)=>own(o,k)?o[k]:undefined;
  const maxMap=(x,z)=>{const r=Object.create(null);for(const[k,v]of Object.entries(x))r[k]=v;for(const[k,v]of Object.entries(z))r[k]=Math.max(r[k]||0,v);return r};
  const tomb=maxMap(a.tomb,b.tomb), stamps=maxMap(a.stamps,b.stamps);
  // a parità di orario vince sempre la stessa versione, su ogni dispositivo: così i dispositivi convergono
  // il contenuto di ricevute e documenti (data) non conta: nel cloud viaggia a parte, e la scelta non deve dipendere da se è già caricato
  const key=v=>JSON.stringify(v,(k,w)=>k==='receipt'?undefined:w&&typeof w==='object'&&!Array.isArray(w)?Object.fromEntries(Object.entries(w.fid!==undefined?{...w,data:0}:w).sort(([p],[q])=>p<q?-1:p>q?1:0)):w);   // anche l'ordine dei campi non conta
  const tie=(x,y)=>{const sx=key(x),sy=key(y);return sx>sy?x:y};
  /* C77: stesso orario = stessa versione solo se TUTTI i campi coincidono (prima si guardavano solo importo, data, nota,
     categoria e nome: per mutui, conti, obiettivi, debiti… o per etichetta e conto delle spese ogni dispositivo teneva la sua copia
     e non si allineavano mai). Il contenuto di ricevute e documenti (data) non conta: nel cloud viaggia a parte. */
  const same=(x,c)=>key(x)===key(c);   // chiavi undefined ignorate come nel cloud
  const list=(la,lb)=>{
    const mp=new Map(la.map(x=>[x.id,x]));
    for(const x of lb){const c=mp.get(x.id);if(!c||x.u>c.u)mp.set(x.id,x);else if(x.u===c.u&&x!==c&&!(x.amount===c.amount&&x.date===c.date&&x.note===c.note&&x.category===c.category&&x.name===c.name&&same(x,c)))mp.set(x.id,tie(x,c))}
    return[...mp.values()].filter(x=>!(tomb[x.id]>=x.u));
  };
  const map=name=>{
    const r=Object.create(null);
    for(const k of new Set([...Object.keys(a[name]),...Object.keys(b[name])])){
      if(k==='__proto__')continue;
      const sa=get(a.stamps,name+':'+k)||0, sb=get(b.stamps,name+':'+k)||0,va=get(a[name],k),vb=get(b[name],k);
      const v=sb>sa?vb:sa>sb?va:va===undefined?vb:vb===undefined?va:tie(va,vb);
      if(v!==undefined)r[k]=v;
    }
    return r;
  };
  const extra={};for(const k of new Set([...Object.keys(a),...Object.keys(b)]))if(!KNOWN_KEYS.includes(k)&&k!=='__proto__')extra[k]=own(a,k)?a[k]:b[k];
  {let mx=0;for(const o of[a,b])for(const l of[o.expenses,o.incomes])for(const x of l||[])if(x.u>mx)mx=x.u;for(const v of Object.values(stamps))if(v>mx)mx=v;if(mx>clock&&mx<Date.now()+864e5)clock=mx}   // orologio logico: le prossime modifiche sono sempre «dopo» quelle già viste, anche se l'ora di questo dispositivo è indietro
  /* categorie: vince la più recente tra lapide e timbro, MA una categoria ancora usata da spese, ricorrenti o budget
     uniti resta sempre (come in normalize): altrimenti quei soldi contano nei grafici senza poter essere visti né spostati,
     e il cloud (che passa da normalize) resta sempre diverso da qui, con una riscrittura del gist a ogni sincronizzazione */
  const expenses=list(a.expenses,b.expenses),recurring=list(a.recurring,b.recurring),budgets=map('budgets');
  const used=new Set([...expenses.map(e=>e.category),...recurring.map(r=>r.category),...Object.keys(budgets)]);
  const both=new Set([...a.cats,...b.cats]),cats=[...new Set([...both,...used])].filter(c=>used.has(c)||!(tomb['cat:'+c]>(stamps['cats:'+c]||0)));
  if(cats.some(c=>!both.has(c)))cats.sort((x,z)=>x.localeCompare(z,'it'));
  return relinkGroups(dedupeGroups({...extra,loans:list(a.loans,b.loans),expenses,incomes:list(a.incomes,b.incomes),recurring,goals:list(a.goals,b.goals),goalMoves:list(a.goalMoves,b.goalMoves),groups:list(a.groups,b.groups),accounts:list(a.accounts,b.accounts),transfers:list(a.transfers,b.transfers),debts:list(a.debts,b.debts),docs:list(a.docs,b.docs),catGroup:map('catGroup'),
    cats,salary:map('salary'),budgets,payslips:map('payslips'),
    prefs:mergeParts(a,b,map('prefs'),stamps,key,tie),catStyle:map('catStyle'),
    stamps,tomb,meta:{...a.meta,okIds:[...new Set([...a.meta.okIds,...b.meta.okIds])]}}),a,b);
}
/* 81: spese annuali: l'elenco ha un timbro solo, quindi con due dispositivi offline restava l'elenco di uno e le spese aggiunte
   sull'altro sparivano (82: e così riporto, spese necessarie, date dei budget e mesi chiusi). Ora ogni voce ha il suo timbro («annual:<id>», messo da annSet anche quando si elimina) e vince la più recente,
   presente o eliminata che sia. A parità, o senza timbri (dati fino alla 80), decide il timbro dell'elenco, come prima. Le versioni vecchie
   conservano i timbri che non conoscono e continuano a prendere l'elenco più recente: se l'unione è diversa da quell'elenco, il
   timbro avanza di 1 (uguale su ogni dispositivo), così lo prendono anche loro e non ci si rimanda i dati all'infinito. */
function mergeParts(a,b,prefs,stamps,key,tie){
  const cap={needCats:500,carry:500,budSince:2000,closed:24};   // i limiti di PREF_OK: oltre, la preferenza intera si scarterebbe
  const mk=(k,E)=>{if(k==='annual')return E.map(e=>e[1]);const S=E.slice().sort(([p],[q])=>p<q?-1:p>q?1:0).slice(k==='closed'?-cap[k]:0).slice(0,cap[k]);return k==='needCats'?S.map(e=>e[0]):Object.fromEntries(S)};
  for(const k of PREF_PARTS){
    const K='prefs:'+k,va=a.prefs[k],vb=b.prefs[k],sa=+a.stamps[K]||0,sb=+b.stamps[K]||0;
    if(!va&&!vb)continue;
    const w=sb>sa||(sb===sa&&(!va||(vb&&va!==vb&&tie(va,vb)===vb)))?b:a,o=w===a?b:a,W=prefEnts(k,w.prefs[k]);
    const st=(s,id)=>+s.stamps[k+':'+id]||0,rest=new Map(prefEnts(k,o.prefs[k])),L=[];
    for(const x of W){const id=x[0],y=rest.get(id);rest.delete(id);if(st(o,id)>st(w,id)){if(y)L.push([id,y])}else L.push(x)}
    for(const x of[...rest].sort((p,q)=>p[0]<q[0]?-1:1))if(st(o,x[0])>st(w,x[0]))L.push(x);
    const v=mk(k,L);if(key(v)!==key(mk(k,W)))stamps[K]=(stamps[K]||0)+1;
    if(L.length||w.prefs[k])prefs[k]=v;else delete prefs[k];
  }
  return prefs;
}
/* Dopo un'unione una categoria può puntare a un gruppo che non c'è più (doppione eliminato
   su un altro dispositivo): la si ricollega a quella rimasta con lo stesso nome. */
function relinkGroups(o,a,b){
  if(!o.groups?.length)return o;
  const ids=new Set(o.groups.map(g=>g.id));
  const oldName=id=>(a.groups.find(g=>g.id===id)||b.groups.find(g=>g.id===id))?.name;
  for(const[c,v]of Object.entries(o.catGroup)){
    if(ids.has(v))continue;
    let to=[a.catGroup[c],b.catGroup[c]].find(x=>x&&ids.has(x));
    if(!to){const n=oldName(v);to=n&&o.groups.find(g=>sameCat(g.name,n))?.id}
    if(to){o.catGroup[c]=to;o.stamps['catGroup:'+c]=Math.max(a.stamps['catGroup:'+c]||0,b.stamps['catGroup:'+c]||0,o.stamps['catGroup:'+c]||0)+1}
  }
  return o;
}
/* Due dispositivi possono creare lo stesso gruppo ognuno per conto suo (es. "Spesa"):
   dopo l'unione ne resta una sola, sempre la stessa su tutti i dispositivi (id più piccolo),
   con i dati della modifica più recente; le sottocategorie vengono spostate lì. */
function dedupeGroups(o){
  if(!o.groups||o.groups.length<2)return o;
  const by=new Map();
  for(const g of o.groups){const k=String(g.name).toLowerCase().replace(/\s+/g,' ').trim();by.has(k)?by.get(k).push(g):by.set(k,[g])}
  if(by.size===o.groups.length)return o;
  const keep=[],remap={};
  for(const L of by.values()){
    if(L.length===1){keep.push(L[0]);continue}
    const id=L.map(g=>g.id).sort()[0],last=L.reduce((p,q)=>q.u>p.u||(q.u===p.u&&q.id<p.id)?q:p);
    const budget=last.budget||Math.max(...L.map(g=>g.budget||0));
    keep.push({...last,id,budget});
    for(const g of L)if(g.id!==id){remap[g.id]=id;o.tomb[g.id]=Math.max(o.tomb[g.id]||0,g.u)}
  }
  o.groups=keep;
  o.stamps=o.stamps||{};   // timbro deterministico (+1): l'unione dà lo stesso risultato in qualunque ordine
  for(const[c,v]of Object.entries(o.catGroup))if(remap[v]){o.catGroup[c]=remap[v];o.stamps['catGroup:'+c]=(o.stamps['catGroup:'+c]||0)+1}
  return o;
}
// Parte condivisa dello stato, in forma canonica (ordinata) per confrontare locale e cloud
function shared(s){
  const byId=arr=>arr.slice().sort((p,q)=>p.id<q.id?-1:1);
  const payslips={};for(const[k,p]of Object.entries(s.payslips)){const{data,...rest}=p;payslips[k]=rest}
  const expenses=s.expenses.map(e=>e.receipt?.data?{...e,receipt:{fid:e.receipt.fid,size:e.receipt.size}}:e);
  const{meta,...rest}=s;
  return{...rest,loans:byId(s.loans||[]),expenses:byId(expenses),incomes:byId(s.incomes),recurring:byId(s.recurring),goals:byId(s.goals),goalMoves:byId(s.goalMoves),groups:byId(s.groups),accounts:byId(s.accounts),transfers:byId(s.transfers),debts:byId(s.debts),docs:byId(s.docs.map(d=>d.file?.data?{...d,file:{fid:d.file.fid,size:d.file.size,name:d.file.name,mime:d.file.mime}}:d)),cats:[...s.cats].sort(),
    payslips,okIds:[...s.meta.okIds].sort(),schema:SCHEMA};
}
const stableRef=v=>JSON.stringify(v,(k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.entries(x).sort(([p],[q])=>p<q?-1:p>q?1:0)):x);
/* Stesso testo di stableRef, circa il doppio più veloce (a ogni sincronizzazione si serializza tutto l'archivio 3 volte:
   ~190 ms su un telefono lento con 11.000 spese): prima una copia con le chiavi in ordine, poi JSON.stringify senza
   funzione di sostituzione. Casi insoliti (toJSON, BigInt, chiave «__proto__», riferimenti circolari): si usa stableRef. */
const STABLE_BAIL={};
const stableCopy=x=>{
  if(x===null||typeof x!=='object'){if(typeof x==='bigint')throw STABLE_BAIL;return x}
  if(typeof x.toJSON==='function')throw STABLE_BAIL;
  if(Array.isArray(x)){const n=x.length,a=new Array(n);for(let i=0;i<n;i++)a[i]=stableCopy(x[i]);return a}
  const ks=sortedKeys(x),r={};
  for(let i=0;i<ks.length;i++){const k=ks[i];if(k==='__proto__')throw STABLE_BAIL;r[k]=stableCopy(x[k])}
  return r};
/* R5: le spese hanno quasi tutte le stesse chiavi nello stesso ordine: l'ordine alfabetico si calcola una volta e si
   riusa per gli oggetti con la stessa sequenza di chiavi (controllata chiave per chiave: risultato identico a .sort()) */
const SK_CACHE=[];
function sortedKeys(x){
  const ks=Object.keys(x),n=ks.length;
  for(let j=0;j<SK_CACHE.length;j++){const c=SK_CACHE[j],u=c[0];if(u.length!==n)continue;let i=0;while(i<n&&u[i]===ks[i])i++;if(i===n)return c[1]}
  const srt=ks.slice().sort();if(n>1){if(SK_CACHE.length>=12)SK_CACHE.pop();SK_CACHE.unshift([ks,srt])}return srt;
}
const stable=v=>{let c;try{c=stableCopy(v)}catch{return stableRef(v)}return JSON.stringify(c)};
/* R5: stesso testo di stable(v) per l'oggetto condiviso, ma le liste lunghe (spese, entrate) si scrivono a pezzi con una pausa
   ogni ~25 ms: con molti anni di spese la sincronizzazione bloccava il telefono più di 1 s a ogni modifica.
   same() dice se i dati sono ancora quelli di partenza: se cambiano durante una pausa il risultato è null (si rifà). */
async function stableAsync(v,same=()=>true){
  if(v===null||typeof v!=='object'||Array.isArray(v)||typeof v.toJSON==='function')return stable(v);
  const ks=Object.keys(v).sort();if(ks.some(k=>k==='__proto__'||/^\d+$/.test(k)))return stable(v);   // chiavi numeriche: JSON le mette prima, come stable
  const out=[];let t=performance.now();
  try{
    for(const k of ks){const x=v[k];
      if(Array.isArray(x)&&x.length>1000){const parts=new Array(x.length);
        for(let i=0;i<x.length;i++){const z=JSON.stringify(stableCopy(x[i]));parts[i]=z===undefined?'null':z;
          if((i&255)===255&&performance.now()-t>25){await yieldNow();if(!same())return null;t=performance.now()}}
        out.push(JSON.stringify(k)+':['+parts.join(',')+']');
      }else{const z=JSON.stringify(stableCopy(x));if(z!==undefined)out.push(JSON.stringify(k)+':'+z)}
    }
  }catch(err){if(err!==STABLE_BAIL)throw err;return same()?stable(v):null}
  return same()?'{'+out.join(',')+'}':null;
}
const fromShared=r=>normalize({...r,meta:{okIds:r.okIds}});

// --- Collegamento ---
/* opts (da un codice QR di collegamento, S2): {token, pass, gistId, pdfGistId}. Il token arrivato dal QR resta solo in memoria
   (mai nel campo, mai nell'indirizzo) e si usa il Gist indicato dal QR, non uno trovato per nome. Restituisce true se collegato. */
async function connectSync(opts){
  const fromLink=!!opts?.token;
  const token=fromLink?opts.token:$('syncToken').value.trim(), pass=fromLink?opts.pass:$('syncPass').value;
  if(!token)return invalid($('syncToken'),'Incolla il token GitHub');
  if(pass.length<8){if(fromLink)throw new Error('La passphrase deve avere almeno 8 caratteri');return invalid($('syncPass'),'La passphrase deve avere almeno 8 caratteri')}
  if(!crypto.subtle)return alert('La cifratura richiede che la pagina sia aperta da https:// (o come file locale su PC).');
  const btn=$('btnConnect');btn.disabled=true;btn.textContent='Collegamento…';
  try{
    const user=await gh('/user',{token});
    let main,pdf,key,remote=null;
    if(fromLink){
      main=await gh('/gists/'+opts.gistId,{token}).catch(err=>{throw err.code===404?new Error('Il cloud indicato dal codice non esiste più (la cifratura è stata rinnovata?): genera un nuovo codice sull\u2019altro dispositivo'):err});
      if(main.description!==MAIN_DESC)throw new Error('Il codice non indica i dati di Budget Flow');
      /* R1: un codice vero viene da un dispositivo già sincronizzato, quindi il suo cloud contiene sempre i dati cifrati.
         Un cloud vuoto è il segno di un codice preparato da qualcun altro (link + codice mandati per farti collegare al SUO
         Gist): le tue spese verrebbero caricate lì, cifrate con la tua passphrase, che potrebbe provare a indovinare con calma. */
      if(!readChunks(main.files||{},'budget.enc'))throw new Error('Il cloud indicato dal codice è vuoto: per sicurezza non mi collego. Usa solo codici QR mostrati dal TUO dispositivo già collegato (lì premi «Sincronizza ora» e poi genera un nuovo codice)');
      pdf=opts.pdfGistId?{id:opts.pdfGistId}:null;
    }else{
      const gists=await gh('/gists?per_page=100',{token});
      main=gists.find(g=>g.description===MAIN_DESC);pdf=gists.find(g=>g.description===PDF_DESC);
    }
    if(main){
      main=await gh('/gists/'+main.id,{token});
      const salt=main.files['salt.txt']?.content;
      if(!salt)throw new Error('Il Gist di sincronizzazione è danneggiato (manca salt.txt)');
      key=await deriveKey(pass,salt);
      const text=readChunks(main.files,'budget.enc');
      if(text){
        try{remote=JSON.parse(await decrypt(text,key,'budget.enc'))}
        catch{throw new Error('Passphrase errata: deve essere identica a quella usata sull’altro dispositivo')}
      }
    }else{
      if(pass.length<NEW_PASS_MIN)return invalid($('syncPass'),`Per un nuovo cloud scegli una passphrase di almeno ${NEW_PASS_MIN} caratteri (meglio 4 parole a caso): protegge i dati anche se qualcuno ottiene il token`);
      const salt=b64(crypto.getRandomValues(new Uint8Array(16)));
      key=await deriveKey(pass,salt);
      main=await gh('/gists',{method:'POST',token,body:{description:MAIN_DESC,public:false,files:{'README.md':{content:README},'salt.txt':{content:salt}}}});
    }
    if(remote){
      const n=state.expenses.length+state.incomes.length;
      // tre scelte esplicite: chiudere la finestra (Esc, Indietro) non sostituisce MAI i dati di questo dispositivo
      if(n){
        const v=await choose('Nel cloud ci sono già dei dati',`<p>Nel cloud ci sono <b>${remote.expenses?.length||0} spese</b>; su questo dispositivo ci sono <b>${n} movimenti</b>.</p><p class="muted">«Unisci» tiene tutto: i movimenti di questo dispositivo e quelli del cloud.</p>`,
          [{v:'merge',label:'Unisci (consigliato)',primary:true},{v:'replace',label:'Sostituisci con il cloud…'},{v:'no',label:'Non collegare'}]);
        if(v!=='merge'&&v!=='replace'){toast('Collegamento annullato: non è cambiato nulla');return false}
        if(v==='replace'){
          if(!confirm(`I ${n} movimenti di questo dispositivo verranno sostituiti da quelli del cloud.\nPer 7 giorni potrai tornare indietro da «Ripristina i dati di prima».\n\nContinuare?`)){toast('Collegamento annullato: non è cambiato nulla');return false}
          if(!await safePreReplace())return false;
          replaceAll(fromShared(remote));persistLocal();
        }
      }
    }
    if(!pdf)pdf=await gh('/gists',{method:'POST',token,body:{description:PDF_DESC,public:false,files:{'README.md':{content:README}}}});
    sync={token,login:user.login,gistId:main.id,pdfGistId:pdf.id,key,uploaded:[],pdfCheckedAt:0,pdfDirty:true,lastSyncAt:0,tokAt:Date.now()};   // tokAt: un token.enc più vecchio non sostituisce quello appena inserito
    writeJSON(SYNC_KEY,sync);
    $('syncToken').value='';$('syncPass').value='';
    await syncNow();
    if(syncSt.error)alert('Collegato, ma la prima sincronizzazione non è riuscita: '+syncSt.error);
    else toast(remote?'Collegato: dati uniti a quelli del cloud':'Collegato: i dati sono ora nel cloud, cifrati');
    return true;
  }catch(err){if(fromLink)throw err;alert('Collegamento non riuscito: '+err.message)}
  finally{btn.disabled=false;btn.textContent='Collega';applyTheme();render()}
}
function disconnectSync(){
  if(!confirm('Scollegare questo dispositivo dalla sincronizzazione?\nI dati restano qui e nel cloud. Per cancellarli anche dal cloud elimina i due Gist "Budget Flow" da gist.github.com.'))return;
  sync=null;writeJSON(SYNC_KEY,null);clearTimeout(syncSt.timer);syncSt.error='';
  render();toast('Dispositivo scollegato');
}

// --- Ciclo di sincronizzazione ---
/* Sincronizzazione continua:
   - dopo ogni modifica (1,5 s), all'apertura, quando torni sull'app, ogni 20 s mentre è aperta;
   - controllo "condizionale": se nel cloud non è cambiato nulla GitHub risponde 304, senza ritrasmettere i dati;
   - offline: le modifiche restano segnate come "in attesa" (anche chiudendo l'app) e si riprova da soli, sempre più di rado,
     e subito appena il dispositivo torna online. */
let changeSeq=0;
function scheduleSync(delay=1500){if(!sync)return;clearTimeout(syncSt.timer);syncSt.timer=setTimeout(syncNow,delay)}
function markDirty(){changeSeq++;if(sync&&!sync.dirty){sync.dirty=true;writeJSON(SYNC_KEY,sync)}}
async function syncNow(manual){
  if(!sync)return;
  if(syncSt.busy){syncSt.again=true;return}
  syncSt.busy=true;syncSt.error='';syncSt.offline=false;renderSync();
  clearTimeout(syncSt.retry);
  const seq=changeSeq;
  try{
    const g=await gh('/gists/'+sync.gistId,{etag:!sync.dirty&&!sync.noEtag&&sync.etag?sync.etag:undefined});
    let changed=false,generated=0;
    if(!g.notModified){
      const text=readChunks(g.files,'budget.enc');
      // 88: è il testo che ha appena inviato questo dispositivo e qui non è cambiato niente: inutile decifrarlo, unirlo e confrontarlo (succedeva dopo ogni spesa)
      const mySent=syncSt.sent&&!sync.dirty&&text===syncSt.sent.t&&changeSeq===syncSt.sent.seq&&sync.key===syncSt.sent.k&&sync.gistId===syncSt.sent.g;   // stessa chiave e stesso cloud, altrimenti si controlla tutto
      if(mySent){await adoptSharedToken(g.files['token.enc']?.content);sync.etag=g._etag||null}else{
      let remote=null,raw=null,plain=null;
      if(text){
        try{plain=await decrypt(text,undefined,'budget.enc');await yieldNow();raw=JSON.parse(plain)}
        catch(err){throw new Error(/troppo vecchio/.test(err.message)?err.message:'Impossibile decifrare i dati del cloud: la passphrase è stata cambiata? Scollega e ricollega questo dispositivo.')}
        if((raw.schema||1)>SCHEMA){syncSt.outdated=true;renderUpdate();throw new Error('I dati nel cloud sono stati salvati da una versione più recente dell\u2019app: aggiorna l\u2019app su questo dispositivo per continuare a sincronizzare.')}
        await yieldNow();remote=fromShared(raw);   // R5: pause tra lettura, controllo e unione (ognuno costa centinaia di ms sul telefono con anni di spese)
      }
      await adoptSharedToken(g.files['token.enc']?.content);   // token cambiato su un altro dispositivo (S2): lo prende da solo
      // R5: i testi di confronto si scrivono a pezzi (vedi stableAsync); se i dati cambiano nel frattempo si rifà il conto
      const S0=state,q0=changeSeq;let before=await stableAsync(shared(state),()=>state===S0&&changeSeq===q0);
      if(state!==S0||changeSeq!==q0)before=null;   // modificati durante il conto: si ridisegna comunque
      if(remote){state=mergeStates(state,remote);await yieldNow()}
      annMigrate();   // 81: spese annuali arrivate da un dispositivo non aggiornato
      generated=applyRecurring();
      persistLocal();
      let mine=null;await yieldNow();
      for(let k=0;k<3&&mine==null;k++){const S1=state,q1=changeSeq;mine=await stableAsync(shared(state),()=>state===S1&&changeSeq===q1);if(state!==S1||changeSeq!==q1)mine=null}
      if(mine==null)mine=stable(shared(state));
      const sentSeq=changeSeq;
      changed=before==null||mine!==before||generated>0;
      // il cloud contiene già esattamente questo testo: niente da inviare (prima si ricalcolava anche il testo del cloud)
      let upload=!remote;
      if(!upload&&plain!==mine){const q2=changeSeq,rs=await stableAsync(shared(remote),()=>changeSeq===q2);upload=rs==null||changeSeq!==q2||mine!==rs}
      if(upload){
        const files={},sendK=sync.key,enc=await encrypt(mine);writeChunks(files,g.files,'budget.enc',enc);syncSt.sent=null;
        await gh('/gists/'+sync.gistId,{method:'PATCH',body:{files}});
        syncSt.sent={t:enc,seq:sentSeq,k:sendK,g:sync.gistId};
        sync.etag=null;                 // il cloud è cambiato: il prossimo controllo scarica la nuova versione
      }else sync.etag=g._etag||null;
      }
    }
    await syncPdfs();
    if(changeSeq===seq)sync.dirty=false; // modifiche fatte durante la sincronizzazione: restano "in attesa"
    sync.lastSyncAt=Date.now();writeJSON(SYNC_KEY,sync);try{renderBackupBadge();renderBanner()}catch{}
    syncSt.fails=0;syncSt.anonAt=0;syncSt.nextAt=0;
    if(changed){applyTheme();render()}   // dati o aspetto arrivati da un altro dispositivo
    if(manual)toast('Sincronizzazione completata');
  }catch(err){
    // token revocato dopo un «Cambia token» fatto altrove: il nuovo token (cifrato) è nel Gist, leggibile senza token da chi ne conosce l'indirizzo
    // R1: si riprova anche più avanti (al massimo una volta al minuto), non solo al primo errore: se il token è stato revocato
    // PRIMA del «Cambia token» sull'altro dispositivo, il token nuovo arriva dopo e va preso senza dover ricaricare l'app
    // 85: con «Sincronizza ora» subito (il messaggio d'errore dice proprio di premerlo: prima entro il minuto non faceva nulla)
    if(err.code===401&&Date.now()-(syncSt.anonAt||0)>=(manual?3e3:60e3)){syncSt.anonAt=Date.now();if(await adoptTokenAnon()){syncSt.again=true;return}}   // finally: nuovo giro fra 300 ms col token nuovo
    syncSt.error=err.message;syncSt.offline=!!err.offline;
    if(manual)toast(err.offline?'Sei offline: le modifiche partiranno appena torna la connessione':'Sincronizzazione non riuscita: '+err.message);
    // nuovo tentativo automatico: 10 s, 20 s, 40 s… fino a 5 minuti
    syncSt.fails=(syncSt.fails||0)+1;
    const wait=Math.min(300e3,10e3*2**(syncSt.fails-1));syncSt.nextAt=Date.now()+wait;
    if(!syncSt.outdated)syncSt.retry=setTimeout(syncNow,wait);
  }finally{
    syncSt.busy=false;renderSync();
    if(syncSt.again){syncSt.again=false;scheduleSync(300)}
  }
}
// Allegati (cedolini e foto degli scontrini): carica quelli nuovi, scarica quelli mancanti, elimina dal cloud quelli rimossi
async function syncPdfs(force){
  const refs=new Map(attachments().map(p=>[p.fid,p]));
  const uploaded=new Set(sync.uploaded);
  let localKeys=[];try{localKeys=await idb.keys()}catch{}
  const have=new Set([...localKeys,...attachments().filter(p=>p.data).map(p=>p.fid)]);
  const missing=[...refs.keys()].filter(f=>!have.has(f));
  /* allegati della copia di 7 giorni: restano anche nel cloud. R5: la copia (tutto l'archivio) si legge solo se serve: prima si
     rileggeva a ogni sincronizzazione (ogni 20 s), un blocco di centinaia di ms sul telefono con molti dati */
  const orphan=[...uploaded].some(f=>!refs.has(f)),getAnyway=force||sync.pdfDirty||(missing.some(f=>f.startsWith('pdf_'))&&Date.now()-(sync.pdfCheckedAt||0)>10*60e3);
  const keep=orphan||getAnyway?await preReplaceFids():new Set();
  const stale=[...uploaded].some(f=>!refs.has(f)&&!keep.has(f));
  const needGet=getAnyway||stale;
  const files={};let remoteNames=null;
  if(needGet){
    const g=await gh('/gists/'+sync.pdfGistId);
    sync.pdfCheckedAt=Date.now();
    remoteNames=pdfNames(g.files);
    // 81: un allegato segnato come inviato ma non più nel cloud (tolto da un altro dispositivo che non lo conosceva ancora) si rimanda
    if(!g.truncated&&Object.keys(g.files).length<300)for(const f of[...uploaded])if(!remoteNames.has(f))uploaded.delete(f);
    for(const fid of missing)if(remoteNames.has(fid)&&(force||fid.startsWith('pdf_'))){
      try{await idb.put(fid,await decrypt(readChunks(g.files,fid),undefined,fid))}catch{}
    }
    for(const fid of remoteNames){
      if(refs.has(fid))uploaded.add(fid);
      else if(!keep.has(fid)){writeChunks(files,g.files,fid,'');uploaded.delete(fid)}
    }
  }
  for(const[fid,p]of refs){
    if(uploaded.has(fid)||(remoteNames&&remoteNames.has(fid)))continue;
    const data=await pdfData(p);
    if(data){writeChunks(files,null,fid,await encrypt(data));uploaded.add(fid)}
  }
  if(Object.keys(files).length)await gh('/gists/'+sync.pdfGistId,{method:'PATCH',body:{files}});
  sync.uploaded=[...uploaded];sync.pdfDirty=false;
}
function renderSync(){
  const on=!!sync, b=$('syncBadge');
  $('syncOff').hidden=on;$('syncOn').hidden=!on;b.hidden=!on&&!isOnline;
  if(!on){b.innerHTML='☁ ✗<span class="long"> non sincronizzato</span>';b.className='badge num warn';b.title='Questo dispositivo non è sincronizzato: tocca per collegarlo';return}
  const t=sync.lastSyncAt?new Date(sync.lastSyncAt).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'}):'';
  const offline=syncSt.offline||navigator.onLine===false;
  let status;
  if(syncSt.busy){b.innerHTML='☁ ⟳';b.className='badge num';status='⟳ Sincronizzazione in corso…'}
  else if(offline){b.innerHTML='☁ ⏳<span class="long"> offline</span>';b.className='badge num warn';
    status=sync.dirty?'⏳ Sei offline: le ultime modifiche sono salvate su questo dispositivo e verranno inviate da sole appena torna la connessione.':'⏳ Sei offline: appena torna la connessione l\u2019app si aggiorna da sola.'}
  else if(syncSt.error){b.innerHTML='☁ ⚠';b.className='badge num err';status=`<span class="neg">⚠ ${esc(syncSt.error)}</span>`}
  else if(sync.dirty){b.innerHTML='☁ ↑';b.className='badge num';status='↑ Invio delle ultime modifiche…'}
  else{b.innerHTML='☁ ✓'+(t?`<span class="long"> ${t}</span>`:'');b.className='badge num ok';status='✓ Tutto sincronizzato'}
  b.title=(syncSt.error||'Sincronizzato')+' — tocca per sincronizzare ora';
  const when=sync.lastSyncAt?new Date(sync.lastSyncAt).toLocaleString('it-IT',{dateStyle:'short',timeStyle:'short'}):'mai';
  $('syncInfo').innerHTML=`${status}<br><span class="muted">Account GitHub <b>${esc(sync.login)}</b> · ultimo controllo: ${esc(when)}</span>`;
}

// ---------- Event listener ----------
const on=(id,ev,fn)=>$(id).addEventListener(ev,fn);
document.querySelector('.tabs').addEventListener('click',ev=>{const b=ev.target.closest('button');if(b?.dataset.tab)show(b.dataset.tab==='graf'?anaTab():b.dataset.tab)});   // Analisi: l'ultima vista usata (all'inizio Domande)
// finché i dati non sono caricati, i pulsanti in alto e in basso non fanno nulla
document.addEventListener('click',ev=>{if(!state&&ev.target.closest?.('.top,.tabs,.fab')){ev.stopImmediatePropagation();ev.preventDefault()}},true);
on('backupBadge','click',()=>askBackup(false));
on('syncBadge','click',()=>{if(sync)syncNow(true);else{show('dati');$('syncCard').scrollIntoView({block:'start'});focusSoon('syncToken',300)}});
on('bannerDl','click',()=>askBackup(false));
on('unsavedDl','click',()=>askBackup(false));
on('bannerAuto','click',()=>{show('dati');$('abPick').click()});
on('bannerLater','click',()=>{local.snoozeUntil=Date.now()+3*864e5;writeJSON(LOCAL_KEY,local);renderBanner()});
on('btnCsv','click',exportCsv);
document.addEventListener('click',ev=>{if(ev.target.closest('.xlsBtn'))exportExcel()});
on('btnJson2','click',()=>askBackup(false));
on('btnJsonLight','click',()=>askBackup(true));
on('btnFree','click',freeSpace);
on('btnDiagCopy','click',async()=>{const t=diagReport().text;try{await navigator.clipboard.writeText(t);toast('Rapporto copiato: incollalo nel messaggio')}catch{const r=document.createRange();r.selectNodeContents($('diagLog'));getSelection().removeAllRanges();getSelection().addRange(r);toast('Tieni premuto sul testo selezionato e scegli Copia')}});
on('btnDiagClear','click',()=>{try{localStorage.removeItem(ERR_KEY)}catch{}renderDiag();toast('Registro svuotato')});
on('btnRecompress','click',recompressPhotos);
on('btnImport2','click',()=>$('importFile').click());
on('btnReset','click',resetAll);
on('btnWipe','click',wipeAll);
on('btnConnect','click',connectSync);
on('syncPass','keydown',ev=>{if(ev.key==='Enter')connectSync()});
on('btnSyncNow','click',()=>syncNow(true));
on('btnDisconnect','click',disconnectSync);
on('kExp','click',()=>setKind('exp'));
on('btnCam','click',()=>takePhoto($('camPicker'),scanReceipt));
on('btnUpload','click',()=>{$('scanPicker').dataset.target='scan';$('scanPicker').click()});
on('camPicker','change',()=>{const f=$('camPicker').files[0];$('camPicker').value='';if(f)scanReceipt(f)});
on('scanPicker','change',()=>{
  const f=$('scanPicker').files[0];$('scanPicker').value='';if(!f)return;
  $('scanPicker').dataset.target==='edit'?attachToExisting(f):scanReceipt(f);
});
on('eCamPicker','change',()=>{const f=$('eCamPicker').files[0];$('eCamPicker').value='';attachToExisting(f)});
on('eRecCam','click',()=>takePhoto($('eCamPicker'),attachToExisting));
on('camShot','click',shootCamera);
on('camCancel','click',closeCamera);
on('camDlg','close',closeCamera);
// Trascina una foto sull'aggiunta rapida, o incollala (Ctrl+V)
{
  const card=$('btnAdd').closest('.card');
  card.addEventListener('dragover',ev=>{if([...ev.dataTransfer.items].some(i=>i.type.startsWith('image/'))){ev.preventDefault();card.classList.add('dropping')}});
  card.addEventListener('dragleave',()=>card.classList.remove('dropping'));
  card.addEventListener('drop',ev=>{card.classList.remove('dropping');const f=imageFrom(ev.dataTransfer.files);if(f){ev.preventDefault();scanReceipt(f)}});
  document.addEventListener('paste',ev=>{
    const f=imageFrom(ev.clipboardData?.files);if(!f)return;
    ev.preventDefault();
    if($('modal').open)attachToExisting(f);else{show('dash');scanReceipt(f)}
  });
}
on('aRecRemove','click',clearPendingReceipt);
on('aRecImg','click',()=>{if(pendingReceipt)openAttachment(pendingReceipt,'image/jpeg','la foto')});
on('eRecAdd','click',()=>{$('scanPicker').dataset.target='edit';$('scanPicker').click()});
on('eRecRemove','click',removeReceipt);
on('eRecImg','click',()=>{const{e}=findItem($('eId').value);if(e?.receipt)openAttachment(e.receipt,'image/jpeg','la foto')});
on('kInc','click',()=>setKind('inc'));
on('btnAdd','click',addQuick);
on('prevM','click',()=>goMonth(-1));on('movPrev','click',()=>goMonth(-1));on('movNext','click',()=>goMonth(1));
on('nextM','click',()=>goMonth(1));
on('btnToday','click',()=>setSel(todayStr()));
// ---------- Selettore rapido di mese e giorno (B1, 2026.12.72) ----------
// Un tocco sul nome del mese (Home, Movimenti › Lista e Calendario, Analisi › Domande) apre una finestra con i 12 mesi
// dell'anno e la spesa di ciascuno, l'elenco degli anni e i giorni del mese. Le freccette ‹ › restano come prima.
// Velocità: usa solo gli indici già pronti (monthExp per mese, byDate per giorno) e ricorda i totali dei mesi finché
// i dati non cambiano (buildIndex crea un indice nuovo): aprirla non scorre tutte le spese.
const MP={y:0,m:0,mode:'m',back:'m',opener:null,focus:null,kind:''};
const mpTot=new Map();let mpIdx=null;
function mpMonthTot(Y,M){ensureIdx();if(mpIdx!==monthExp){mpIdx=monthExp;mpTot.clear()}const k=ym(Y,M);let v=mpTot.get(k);if(v==null){v=totalMonth(Y,M);mpTot.set(k,v)}return v}
function mpYears(){
  ensureIdx();const T=new Date().getFullYear();let lo=T-2,hi=T+1;
  for(const mp of[monthExp,monthInc])for(const k of mp.keys()){const Y=+k.slice(0,4);if(Y>=1970&&Y<=2100){if(Y<lo)lo=Y;if(Y>hi)hi=Y}}
  lo=Math.min(lo,MP.y);hi=Math.max(hi,MP.y);
  lo-=((hi-lo+1)%4?4-(hi-lo+1)%4:0);   // righe di 4 piene: gli anni in più vanno prima (i più vecchi)
  return[lo,hi];
}
// titolo del mese nelle schede: il testo nel pulsante, il nome per i lettori di schermo dice cosa fa
// kind: '' = mesi, anni e giorni; 'mnd' = mesi e anni (Analisi › Grafici, periodo Mese); 'y' = solo l'elenco degli anni (Grafici › Anno, scheda Anno)
function setMonthTitle(h,txt,kind=''){const t=h.querySelector('.mpTxt'),b=h.querySelector('.mpBtn');if(!t){h.textContent=txt;return}
  if(t.textContent!==txt){const cr=b.querySelector('.mpCaret'),i=txt.lastIndexOf(' ');   // G72: ultima parola e freccina insieme: la freccina non va mai a capo da sola
    t.innerHTML=(i>0?esc(txt.slice(0,i+1)):'')+`<span class="mpEnd">${esc(txt.slice(i+1))}</span>`;if(cr)t.lastChild.appendChild(cr)}
  b.dataset.mp=kind;
  b.setAttribute('aria-label',txt+(kind==='y'?': scegli un altro anno':kind==='mnd'?': scegli un altro mese':': scegli un altro mese o un giorno'));b.title=kind==='y'?'Scegli un anno':kind==='mnd'?'Scegli un mese':'Scegli un mese o un giorno'}
const MP_BTN='<button type="button" class="mpBtn" aria-haspopup="dialog" aria-controls="mpDlg"><span class="mpTxt"></span><svg class="i mpCaret" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>';
function mpRender(){
  const g=$('mpGrid'),T=new Date(),tY=T.getFullYear(),tM=T.getMonth()+1,today=todayStr(),md=MP.mode;
  for(const[id,v]of[['mpModeM',md!=='d'],['mpModeD',md==='d']]){$(id).classList.toggle('on',v);$(id).setAttribute('aria-pressed',v)}
  $('mpModeM').parentElement.hidden=!!MP.kind;$('mpDlg').dataset.kind=MP.kind;$('mpYearBtn').tabIndex=MP.kind==='y'?-1:0;   // G72: in Grafici e Anno niente «Giorno»
  $('mpTitle').textContent=MP.kind==='y'?'Scegli l\u2019anno':'Vai a…';$('mpToday').textContent=MP.kind==='y'?'Anno in corso':'Oggi';
  $('mpWd').hidden=md!=='d';g.className='mpGrid'+(md==='d'?' days':md==='y'?' years':'');
  const yb=$('mpYearBtn');$('mpPrev').style.visibility=$('mpNext').style.visibility=md==='y'?'hidden':'';
  let html='',hint;
  if(md==='m'){
    $('mpYearTxt').textContent=MP.y;yb.setAttribute('aria-expanded','false');yb.setAttribute('aria-label',`Anno ${MP.y}: scegli un altro anno`);
    $('mpPrev').setAttribute('aria-label','Anno precedente');$('mpNext').setAttribute('aria-label','Anno successivo');
    for(let k=1;k<=12;k++){const v=mpMonthTot(MP.y,k),on=MP.y===y&&k===m,now=MP.y===tY&&k===tM,fut=MP.y>tY||(MP.y===tY&&k>tM);
      html+=`<button type="button" data-k="${k}" class="${on?'on ':''}${now?'now ':''}${fut?'fut':''}" aria-label="${MONTHS[k-1]} ${MP.y}, ${v?'spesi '+euroInt(v):'nessuna spesa'}${now?', mese in corso':''}${on?', mostrato ora':''}"${now?' aria-current="date"':''}>${MONTHS[k-1].slice(0,3)}<small${v?'':' class="none"'}>${v?euroInt(v):'—'}</small></button>`}
    hint=MP.kind?'Tocca un mese per aprirlo. Tocca l\u2019anno per cambiarlo.':'Tocca un mese per aprirlo. «Giorno» per scegliere una data precisa.';
  }else if(md==='y'){
    const[lo,hi]=mpYears();$('mpYearTxt').textContent=`${lo} – ${hi}`;yb.setAttribute('aria-expanded','true');yb.setAttribute('aria-label','Chiudi l\u2019elenco degli anni');
    for(let Y=lo;Y<=hi;Y++){let v=0;for(let k=1;k<=12;k++)v+=mpMonthTot(Y,k);
      html+=`<button type="button" data-k="${Y}" class="${Y===MP.y?'on ':''}${Y===tY?'now ':''}${Y>tY?'fut':''}" aria-label="${Y}, ${v?'spesi '+euroInt(v):'nessuna spesa'}${Y===tY?', anno in corso':''}"${Y===tY?' aria-current="date"':''}>${Y}<small${v?'':' class="none"'}>${v?euroInt(v):'—'}</small></button>`}
    hint=MP.kind==='y'?'Tocca un anno per aprirlo.':'Scegli l\u2019anno, poi il mese.';
    if(MP.kind==='y'){yb.removeAttribute('aria-expanded');yb.setAttribute('aria-label',`Anni ${lo} – ${hi}`)}
  }else{
    const ML=MONTHS[MP.m-1],dim=new Date(MP.y,MP.m,0).getDate(),off=(new Date(MP.y,MP.m-1,1).getDay()+6)%7,K=ym(MP.y,MP.m);
    $('mpYearTxt').textContent=ML+' '+MP.y;yb.removeAttribute('aria-expanded');yb.setAttribute('aria-label',`${ML} ${MP.y}: scegli un altro mese`);
    $('mpPrev').setAttribute('aria-label','Mese precedente');$('mpNext').setAttribute('aria-label','Mese successivo');
    for(let d=1;d<=dim;d++){const ds=`${K}-${pad(d)}`,v=dayTotal(ds),on=ds===sel,now=ds===today,wd=WDAY[(off+d)%7];
      html+=`<button type="button" data-k="${d}" class="${on?'on ':''}${now?'now ':''}${ds>today?'fut':''}" aria-label="${wd} ${d} ${ML.toLowerCase()} ${MP.y}${v?', spesi '+euroInt(v):''}${now?', oggi':''}${on?', giorno scelto':''}"${now?' aria-current="date"':''}${d===1&&off?` style="grid-column-start:${off+1}"`:''}>${d}<i${v?'':' class="no"'}></i></button>`}
    hint='Il puntino indica i giorni con spese.';
  }
  g.innerHTML=html;$('mpHint').textContent=hint;
  const bs=[...g.querySelectorAll('button[data-k]')];
  const f=(MP.focus!=null&&bs.find(b=>b.dataset.k===String(MP.focus)))||bs.find(b=>b.classList.contains('on'))||bs.find(b=>b.classList.contains('now'))||bs[0];
  bs.forEach(b=>b.tabIndex=b===f?0:-1);MP.focus=null;
  if(md==='y'&&f)requestAnimationFrame(()=>f.scrollIntoView({block:'nearest'}));
  return f;
}
function openMP(btn){
  const d=$('mpDlg');if(!state||d.open)return;
  MP.opener=btn||null;MP.kind=btn?.dataset.mp||'';MP.y=MP.kind==='y'?year:y;MP.m=m;MP.mode=MP.kind==='y'?'y':'m';MP.back='m';MP.focus=null;
  const f=mpRender();d.showModal();if(f)f.focus();
}
// G72: scelto un anno (Grafici › Anno, scheda Anno): si apre quell'anno, come con le frecce
function mpYearDone(Y){$('mpDlg').close();year=Y;if(curTab==='anno')renderAnnual();else renderGraphs()}
function mpDone(date){$('mpDlg').close();movLimit=MOV_PAGE;setSel(date)}
function mpPick(k){
  k=+k;
  if(MP.mode==='m'){const t=todayStr(),K=ym(MP.y,k);mpDone(t.slice(0,7)===K?t:K+'-01')}
  else if(MP.mode==='y'&&MP.kind==='y')mpYearDone(k);
  else if(MP.mode==='y'){MP.y=k;MP.mode=MP.back;MP.focus=MP.mode==='m'?(MP.y===y?m:null):null;mpRender()?.focus()}
  else mpDone(`${ym(MP.y,MP.m)}-${pad(k)}`);
}
// spostamento con le frecce: oltre il bordo passa all'anno (mesi) o al mese (giorni) accanto
function mpMove(delta){
  const g=$('mpGrid'),a=document.activeElement,k=+a.dataset.k;
  if(MP.mode==='m'){const t=MP.y*12+k-1+delta;if(t<1970*12||t>2100*12+11)return;MP.y=Math.floor(t/12);MP.focus=t%12+1}
  else if(MP.mode==='d'){const dt=new Date(MP.y,MP.m-1,k+delta);if(dt.getFullYear()<1970||dt.getFullYear()>2100)return;MP.y=dt.getFullYear();MP.m=dt.getMonth()+1;MP.focus=dt.getDate()}
  else{const bs=[...g.querySelectorAll('button[data-k]')],i=Math.max(0,Math.min(bs.length-1,bs.indexOf(a)+delta));MP.focus=bs[i].dataset.k}
  mpRender()?.focus();
}
function mpShift(dl){
  if(MP.mode==='m')MP.y=Math.max(1970,Math.min(2100,MP.y+dl));
  else if(MP.mode==='d'){const dt=new Date(MP.y,MP.m-1+dl,1);if(dt.getFullYear()<1970||dt.getFullYear()>2100)return;MP.y=dt.getFullYear();MP.m=dt.getMonth()+1}
  return mpRender();
}
{
  const d=$('mpDlg'),g=$('mpGrid');
  document.addEventListener('click',ev=>{const b=ev.target.closest?.('h2 .mpBtn');if(b)openMP(b)});
  g.addEventListener('click',ev=>{const b=ev.target.closest('button[data-k]');if(b)mpPick(b.dataset.k)});
  g.addEventListener('keydown',ev=>{
    if(!ev.target.matches('button[data-k]')||ev.altKey||ev.ctrlKey||ev.metaKey)return;
    const cols=MP.mode==='d'?7:4,bs=[...g.querySelectorAll('button[data-k]')],i=bs.indexOf(ev.target),K=ev.key;
    const mv={ArrowLeft:-1,ArrowRight:1,ArrowUp:-cols,ArrowDown:cols}[K];
    if(mv){ev.preventDefault();mpMove(mv)}
    else if(K==='Home'||K==='End'){ev.preventDefault();const b=bs[K==='Home'?0:bs.length-1];bs[i].tabIndex=-1;b.tabIndex=0;b.focus()}
    else if((K==='PageUp'||K==='PageDown')&&MP.mode!=='y'){ev.preventDefault();MP.focus=ev.target.dataset.k;const f=mpShift(K==='PageDown'?1:-1);(g.querySelector(`button[data-k="${MP.mode==='d'?Math.min(+ev.target.dataset.k,new Date(MP.y,MP.m,0).getDate()):ev.target.dataset.k}"]`)||f)?.focus()}
  });
  $('mpPrev').addEventListener('click',()=>mpShift(-1));$('mpNext').addEventListener('click',()=>mpShift(1));
  $('mpYearBtn').addEventListener('click',()=>{if(MP.kind==='y')return;if(MP.mode==='y')MP.mode=MP.back;else if(MP.mode==='d'){MP.mode='m';MP.focus=MP.m}else{MP.back='m';MP.mode='y'}mpRender();});
  $('mpModeM').addEventListener('click',()=>{if(MP.mode!=='m'){MP.focus=MP.mode==='d'?MP.m:null;MP.mode='m';mpRender()}});
  $('mpModeD').addEventListener('click',()=>{if(MP.mode!=='d'){MP.mode='d';mpRender()}});
  $('mpToday').addEventListener('click',()=>MP.kind==='y'?mpYearDone(new Date().getFullYear()):mpDone(todayStr()));
  $('mpClose').addEventListener('click',()=>d.close());
  d.addEventListener('click',ev=>{if(ev.target===d)d.close()});   // tocco fuori dalla finestra
  // Tab resta nella finestra (il browser altrimenti esce verso la barra degli indirizzi)
  d.addEventListener('keydown',ev=>{if(ev.key!=='Tab')return;const f=[...d.querySelectorAll('button:not([disabled])')].filter(b=>b.tabIndex>=0&&b.getClientRects().length&&getComputedStyle(b).visibility!=='hidden');
    if(!f.length)return;const i=f.indexOf(document.activeElement);if(ev.shiftKey&&i<=0){ev.preventDefault();f[f.length-1].focus()}else if(!ev.shiftKey&&i===f.length-1){ev.preventDefault();f[0].focus()}});
  d.addEventListener('close',()=>{const o=MP.opener;MP.opener=null;if(o&&o.isConnected&&o.offsetParent)o.focus();});
}
on('prevY','click',()=>{year--;renderAnnual()});
on('nextY','click',()=>{year++;renderAnnual()});
on('salary','change',ev=>{if(setMapValue('salary',ym(),ev.target.value,ev.target,'Stipendio'))render()});
let searchT=0;
on('search','input',()=>{clearTimeout(searchT);searchT=setTimeout(()=>{movLimit=MOV_PAGE;renderMoves()},160)});
on('fCat','change',()=>{movLimit=MOV_PAGE;renderMoves()});
// 86: la lista si ridisegna e il fuoco finiva in cima alla pagina: torna sulla spesa modificata, o su quella che prende il posto di quella eliminata
const itemBox=()=>curTab==='mov'?'#moves':curTab==='cal'?'#calDayList':'#dash';
function focusItem(id,i=0){setTimeout(()=>{if(document.querySelector('dialog[open]'))return;const a=document.activeElement;if(a&&a!==document.body&&a.isConnected)return;
  const L=[...document.querySelectorAll(itemBox()+' button.item')].filter(x=>x.offsetParent);((id&&L.find(x=>x.dataset.id===id))||L[Math.min(i,L.length-1)]||$('navAdd'))?.focus({preventScroll:true})},50)}
const saveEdit=()=>{const id=$('eId').value;saveExpense();if(!$('modal').open)focusItem(id)};
on('btnSave','click',saveEdit);
on('btnDelete','click',()=>{const id=$('eId').value,i=[...document.querySelectorAll(itemBox()+' button.item')].filter(x=>x.offsetParent).findIndex(x=>x.dataset.id===id);closeModal();removeItem(id);focusItem('',Math.max(0,i))});
// 86: sul telefono «Elimina» sta nella riga fissa in basso, sul computer resta il primo a sinistra: si sposta davvero, così il tasto Tab segue l'ordine che si vede
{const q=matchMedia('(max-width:640px)'),put=()=>($('modal').querySelector(q.matches?'.eMain':'.sheetBtns')||$('btnCancel').parentElement).prepend($('btnDelete'));q.addEventListener('change',put);put()}
on('btnDup','click',duplicateExpense);
on('btnRec','click',makeRecurring);
on('btnAnn','click',()=>{const e=saveIfEdited();if(!e)return;closeModal();annFromExpenses([e])});
on('btnCancel','click',closeModal);
for(const id of['aCat','eCat','rCat'])on(id,'change',()=>handleCatSelect($(id)));
on('btnPreRestore','click',restorePreReplace);
async function renderPreRestore(){const b=$('btnPreRestore');if(!b)return;const p=await getPreReplace();b.hidden=!p;if(p)b.textContent='↩ Ripristina i dati del '+new Date(p.at).toLocaleDateString('it-IT')}
['aAmount','aNote'].forEach(id=>on(id,'keydown',ev=>{if(ev.key==='Enter')addQuick()}));
['eAmount','eNote','eDate'].forEach(id=>on(id,'keydown',ev=>{if(ev.key==='Enter'){ev.preventDefault();saveEdit()}}));

on('chart','click',ev=>{const r=ev.target.closest('.bar');if(r)setSel(r.dataset.date)});
on('calendar','click',ev=>{const d=ev.target.closest('.d[data-date]');if(d)setSel(d.dataset.date)});
on('calendar','keydown',ev=>{
  const d=ev.target.closest('.d[data-date]');if(!d)return;
  if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();setSel(d.dataset.date);$('calendar').querySelector('.sel')?.focus();return}
  const step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[ev.key];
  if(!step)return;
  ev.preventDefault();
  const dt=new Date(d.dataset.date+'T12:00:00');dt.setDate(dt.getDate()+step);
  setSel(isoDate(dt));$('calendar').querySelector('.sel')?.focus();
});
on('moves','click',ev=>{if(ev.target.closest('[data-more]')){movLimit+=MOV_PAGE;renderMoves()}if(ev.target.closest('[data-mov-all]')){movRange=null;movLimit=MOV_PAGE;renderMoves()}if(ev.target.closest('[data-mov-clr]')){$('search').value='';$('fCat').value='';movType='';movRange=null;movLimit=MOV_PAGE;renderMoves();focusItem()}if(ev.target.closest('[data-mov-add]')){const t=todayStr(),d=`${y}-${String(m).padStart(2,'0')}`;openAdd(t.startsWith(d)?t:d+'-01')}});
for(const id of['dayList','moves','hrList'])on(id,'click',ev=>{const it=ev.target.closest('button.item');if(it)openEdit(it.dataset.id)});
on('hrList','click',ev=>{if(ev.target.closest('[data-hr-add]'))openAdd(todayStr())});   // A1-9: «Ultimi movimenti» vuoto → pannello + su oggi
on('moves','click',ev=>{if(!ev.target.closest('[data-fut-tog]'))return;local.futOpen=local.futOpen?0:1;writeJSON(LOCAL_KEY,local);renderMoves();$('moves').querySelector('[data-fut-tog]')?.focus()});

// Budget per categoria e regole ricorrenti
on('budgetList','change',ev=>{
  const c=ev.target.dataset.budget,old=c!=null?state.budgets[c]:0;
  // conferma visibile: prima il budget si salvava senza nessun messaggio
  if(c!=null&&setMapValue('budgets',c,ev.target.value,ev.target,isSubLimit(c)?'Sotto-limite':'Budget')){markBud('c:'+c);setTimeout(render);const v=state.budgets[c],g=isSubLimit(c)?grpOf(c):null,w=g?'Sotto-limite':'Budget';
    toast(v?`${w} di ${c}: ${euro(v)} al mese – salvato`+(g&&v>=g.budget?` · è più alto del budget del gruppo «${g.name}» (${euro(g.budget)}): non avviserà prima del gruppo`:''):`${w} di ${c} tolto`,old===v?null:{label:'Annulla',fn:()=>{if(state.budgets[c]!==v)return;if(old)state.budgets[c]=old;else delete state.budgets[c];stamp('budgets',c);markBud('c:'+c);save();toast('Budget di prima rimesso')}})}
});
on('budgetList','keydown',ev=>{if(ev.key==='Enter'&&ev.target.dataset.budget!=null)ev.target.blur()});
on('recList','click',ev=>{
  const b=ev.target.closest('button');if(!b)return;
  if(b.dataset.recEdit)editRec(b.dataset.recEdit);else if(b.dataset.recDel)deleteRec(b.dataset.recDel);
});
on('rSave','click',saveRec);
on('rCancel','click',resetRecForm);
// modulo richiuso durante una modifica: la modifica si annulla, così «＋ Nuova» non sovrascrive la regola di prima
on('recForm','toggle',()=>{if(!$('recForm').open&&editingRec)resetRecForm()});

// Tabella annuale
on('annualTable','change',ev=>{
  const k=ev.target.dataset.salary;
  if(k&&setMapValue('salary',k,ev.target.value,ev.target,'Stipendio'))setTimeout(render);
});
on('annualTable','keydown',ev=>{if(ev.key==='Enter'&&ev.target.dataset.salary)ev.target.blur()});
on('annualTable','click',ev=>{
  const g=ev.target.closest('[data-goto]');
  if(g){ev.preventDefault();setSel(`${g.dataset.goto}-01`);show('dash');return}
  const b=ev.target.closest('button');if(!b)return;
  if(b.dataset.pdfOpen)openPdf(b.dataset.pdfOpen);
  else if(b.dataset.pdfRemove)removePdf(b.dataset.pdfRemove);
  else if(b.dataset.pdfAttach)attachPdf(b.dataset.pdfAttach);
});
on('suspects','click',ev=>{
  const b=ev.target.closest('button');if(!b)return;
  const e=state.expenses.find(x=>x.id===(b.dataset.fix||b.dataset.ok));if(!e)return;
  if(b.dataset.fix){
    const old=e.amount,o=structuredClone(e),debts=[];e.amount=round2(old/100);
    // 88: spesa divisa: anche il totale e la parte dell'altra persona (prima restava un debito 100 volte più grande)
    if(e.split){e.split.total=round2(e.split.total/100);for(const d of state.debts)if(d.exp===e.id&&!d.settled){const b={...d};d.amount=round2(d.amount/100);d.u=nowFor(d);debts.push([b,{...d}])}}
    e.u=nowFor(e);const p=structuredClone(e),annCh=annMoved(e,e.date,old);idxValid=false;save();
    toast(`${euro(old)} → ${euro(e.amount)}`,{label:'Annulla',fn:()=>{const x=findItem(e.id).e;if(!x)return;undoRec(x,o,p);for(const[b,a]of debts){const d=state.debts.find(v=>v.id===b.id);if(d)undoRec(d,b,a)}annBack(annCh);idxValid=false;save()}});
  }else{state.meta.okIds.push(e.id);save();toast('Segnato come corretto')}
});
on('modal','click',ev=>{if(ev.target===$('modal'))closeModal()});

// Altre schede, ritorno sull'app, connessione
// Un'altra scheda ha salvato: ricarica i dati (se qui non ci sono modifiche in attesa)
if(bc)bc.onmessage=async()=>{
  // un'altra scheda ha salvato: si uniscono le due versioni (vince la modifica più recente di ogni voce), mai sostituire
  try{const rv=readRev(),o=await idb.kv.get('state');if(!o||typeof o!=='object')return;
    const had=savePending||saving;state=normalize(mergeStates(state,normalize(o)));idxValid=false;
    if(had){savePending=true;persistLocal()}else myRev=rv;   // modifiche nostre ancora da scrivere: il prossimo salvataggio le include
    applyTheme();render()}catch(err){logError(err,'unione schede')}
};
document.addEventListener('visibilitychange',()=>{document.body.classList.toggle('bgHide',privOn&&document.visibilityState==='hidden');if(document.visibilityState==='hidden')emergencySave()});
window.addEventListener('pagehide',emergencySave);
window.addEventListener('beforeunload',emergencySave);
window.addEventListener('storage',ev=>{
  if(ev.key===SYNC_KEY){sync=readJSON(SYNC_KEY);renderSync()}
  if(ev.key===LOCAL_KEY){local=readJSON(LOCAL_KEY)||{};if((LK.locked||LK.mode==='verify')&&!local.lock?.hash)lockGone()}   // R7: PIN tolto in un'altra scheda
});
const hashTab=()=>location.hash.replace(/^#\/?/,'');
window.addEventListener('hashchange',()=>{if(BF_LOCKED){   // S1: con l'app bloccata un indirizzo (anche il link di collegamento #/c/) aspetta lo sblocco
    if(/^#\/(collega|c)\//.test(location.hash)){LKS.link=location.hash;history.replaceState(null,'','#/dati')}else LKS.hash=true;return}   // giudice 73: il pacchetto del QR esce subito dall'indirizzo e aspetta in memoria
  if(/^#\/(collega|c)\//.test(location.hash)){if(state)takeLinkFromUrl();return}show(hashTab())});
function autoSync(force){
  if(document.visibilityState!=='visible'||!state)return;
  // app rimasta aperta in memoria: se nel frattempo è cambiato il giorno, ricalcola media, quota di oggi e previsioni
  // (e se è cambiato il mese mentre guardavi il mese in corso, passa al nuovo mese)
  const td=todayStr(),dayChanged=td!==lastDay;
  // R3-5: anche la data del pannello «aggiungi», se era quella di ieri non scelta da te (= il giorno di prima): dopo mezzanotte
  // la spesa non finisce più su ieri (prima, riaprendo il pannello entro 10 minuti, il caffè delle 00:03 andava al 31 dicembre)
  if(dayChanged){const was=lastDay.slice(0,7);if(was!==td.slice(0,7)&&ym()===was){y=+td.slice(0,4);m=+td.slice(5,7);year=y}if(sel===lastDay)sel=td;if($('aDate').value===lastDay){$('aDate').value=td;renderFreq.dirty=true}lastDay=td}
  if(runRecurring()||dayChanged)render();
  /* R1: dopo un errore che non dipende dalla rete (token revocato, Gist eliminato, passphrase cambiata, versione più recente)
     il controllo ogni 20 s rispetta l'attesa crescente (10 s … 5 min): prima l'app riscaricava tutto il Gist (o ripeteva una
     richiesta con un token rifiutato) ogni 20 s per ore. Tornando sull'app si riprova comunque, al massimo ogni 30 s.
     Offline, «Sincronizza ora», una modifica e il ritorno della rete riprovano subito come prima. */
  const wait=syncSt.error&&!syncSt.offline&&(syncSt.outdated||Date.now()<(syncSt.nextAt||0))&&!(force==='vis'&&Date.now()-syncSt.lastAuto>30e3);
  if(sync&&!syncSt.busy&&!wait&&(force||Date.now()-syncSt.lastAuto>15e3)){syncSt.lastAuto=Date.now();syncNow()}
}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')autoSync('vis')});
window.addEventListener('focus',()=>autoSync());
window.addEventListener('online',()=>{syncSt.fails=0;syncNow()});
window.addEventListener('offline',()=>{syncSt.offline=true;renderSync()});
setInterval(()=>autoSync(true),20e3);
setInterval(()=>{if(document.visibilityState==='visible')checkUpdate()},6*3600e3);

// ---------- App installabile (quando è pubblicata su https) ----------
let installEvt=null;
const isOnline=/^https?:$/.test(location.protocol);
const isStandalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
if(isOnline){
  for(const[rel,href]of[['manifest','manifest.webmanifest'],['apple-touch-icon','apple-touch-icon.png'],['icon','icon-192.png']]){
    const l=document.createElement('link');l.rel=rel;l.href=href;document.head.append(l);
  }
  navigator.serviceWorker?.register('sw.js').catch(()=>{});
  window.addEventListener('beforeinstallprompt',ev=>{ev.preventDefault();installEvt=ev;renderInstall()});
  window.addEventListener('appinstalled',()=>{installEvt=null;renderInstall();toast('App installata')});
}
function renderInstall(){
  const ios=/iphone|ipad|ipod/i.test(navigator.userAgent);
  $('btnInstall').hidden=!installEvt;
  $('installInfo').innerHTML=isStandalone()
    ?'✓ Stai usando Budget Flow come app installata. Funziona anche senza connessione.'
    :!isOnline
    ?'Stai aprendo il file dal computer: funziona tutto, ma per usarla anche sul telefono pubblicala gratis online (vedi la guida, capitolo "Primi passi") e poi collega la sincronizzazione.'
    :installEvt?'Installa Budget Flow come un’app: icona sulla schermata Home o sul desktop, apertura a schermo intero e funzionamento anche offline.'
    :ios?'Su iPhone/iPad: tocca il pulsante Condividi di Safari e scegli <b>"Aggiungi alla schermata Home"</b>.'
    :'Per installarla usa il menu del browser (⋮): <b>"Installa app"</b> oppure <b>"Aggiungi a schermata Home"</b> → <b>Installa</b>.';
  // Avviso ben visibile in cima: un tocco per installare (Android, PC) o istruzioni (iPhone)
  const snoozed=local.instSnooze>Date.now(), b=$('instBanner');
  const show=isOnline&&!isStandalone()&&!snoozed&&(installEvt||ios);
  b.hidden=!show;
  if(show){
    $('instNow').hidden=!installEvt;
    $('instText').innerHTML=installEvt
      ?'<b>Installa Budget Flow</b> su questo dispositivo: icona tra le app, schermo intero e funziona anche offline.'
      :'<b>Installa su iPhone:</b> in Safari tocca <b>Condividi</b> (il quadrato con la freccia) → <b>Aggiungi alla schermata Home</b> → <b>Aggiungi</b>.';
  }
}
async function doInstall(){
  if(!installEvt)return;
  installEvt.prompt();
  const r=await installEvt.userChoice.catch(()=>null);
  installEvt=null;renderInstall();
  if(r?.outcome==='accepted')toast('Installazione in corso: troverai Budget Flow tra le tue app');
}
on('btnInstall','click',doInstall);
on('instNow','click',doInstall);
on('instLater','click',()=>{local.instSnooze=Date.now()+7*864e5;writeJSON(LOCAL_KEY,local);renderInstall()});

// ---------- Aggiornamenti dell'app ----------
/* Quando pubblichi una nuova versione (index.html + version.json), ogni dispositivo la vede da solo:
   all'apertura, ogni 6 ore e con "Controlla aggiornamenti". */
let newVersion=null, lastUpdCheck=0;
const cmpVer=(a,b)=>{const x=String(a).split('.').map(Number),z=String(b).split('.').map(Number);for(let i=0;i<Math.max(x.length,z.length);i++){const d=(x[i]||0)-(z[i]||0);if(d)return d}return 0};
async function checkUpdate(manual){
  if(!isOnline){if(manual)toast('Stai usando la copia locale: per gli aggiornamenti automatici usa l\u2019indirizzo web dell\u2019app');return}
  try{
    const r=await fetch('version.json?t='+Date.now(),{cache:'no-store'});
    if(!r.ok)throw new Error();
    const v=await r.json();lastUpdCheck=Date.now();
    if(v?.version&&cmpVer(v.version,APP_VERSION)>0){newVersion=v;if(manual)toast('È disponibile la versione '+v.version)}
    else{newVersion=null;if(manual)toast('Hai già l\u2019ultima versione ('+APP_VERSION+')')}
  }catch{if(manual)toast('Non riesco a controllare gli aggiornamenti: sei online?')}
  renderUpdate();
}
function renderUpdate(){
  const show=!!newVersion||!!syncSt.outdated;
  $('updBanner').hidden=!show||local.updSnooze===(newVersion?.version||'outdated');
  if(show){
    const notes=Array.isArray(newVersion?.notes)?newVersion.notes.slice(0,3).join(' · '):'';
    $('updText').innerHTML=newVersion?`<b>Nuova versione ${esc(newVersion.version)} disponibile.</b> ${esc(notes)}`
      :'<b>Aggiorna l\u2019app:</b> un altro tuo dispositivo usa una versione più recente e la sincronizzazione è in pausa.';
  }
  $('verLabel').textContent='Versione '+APP_VERSION;
  $('btnApplyUpd').hidden=!show;
  $('verInfo').innerHTML=!isOnline
    ?'Stai usando la <b>copia locale</b> (file sul computer): non si aggiorna da sola. Per avere gli aggiornamenti automatici apri l\u2019app dal suo indirizzo web (quello di GitHub Pages) anche sul PC; i dati arrivano con la sincronizzazione.'
    :newVersion?`È disponibile la versione <b>${esc(newVersion.version)}</b>${newVersion.date?` del ${esc(newVersion.date)}`:''}. ${esc((newVersion.notes||[]).join(' · '))}`
    :`Hai l\u2019ultima versione. Il controllo avviene da solo all\u2019apertura e ogni 6 ore${lastUpdCheck?` (ultimo: ${new Date(lastUpdCheck).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'})})`:''}.`;
}
async function applyUpdate(){
  await flushSave();
  let reg=null;try{reg=await navigator.serviceWorker?.getRegistration();await reg?.update()}catch{}
  // l'app si apre dalla copia salvata: prima di ricaricare il service worker scarica la pagina nuova (al massimo 8 secondi)
  try{const sw=reg?.active||navigator.serviceWorker?.controller;
    if(sw){toast('Scarico la nuova versione…');const r=await new Promise(res=>{const ch=new MessageChannel();ch.port1.onmessage=ev=>res(ev.data);sw.postMessage('refresh-app',[ch.port2]);setTimeout(res,8000)});
      // R6: scaricamento interrotto (rete caduta a metà, Wi-Fi con pagina di accesso): si resta sulla versione di prima, intera, e si dice
      if(r==='err'&&newVersion){toast('Aggiornamento non completato (connessione debole?): continui con la versione '+APP_VERSION+'. Riprova più tardi');return}}}catch{}
  location.reload();
}
on('btnCheckUpd','click',()=>checkUpdate(true));
on('btnApplyUpd','click',applyUpdate);
on('updNow','click',applyUpdate);
on('updLater','click',()=>{local.updSnooze=newVersion?.version||'outdated';writeJSON(LOCAL_KEY,local);renderUpdate()});

// ---------- Calendario (scheda) ----------
const DOW=['Lun','Mar','Mer','Gio','Ven','Sab','Dom'];
// spese ricorrenti non ancora registrate che cadranno in una certa data
function upcomingOn(date){
  if(date<=todayStr())return[];
  const k=date.slice(0,7),[Y,M]=k.split('-').map(Number),dim=new Date(Y,M,0).getDate();
  return state.recurring.filter(r=>r.start<=k&&(!r.end||r.end>=k)&&`${k}-${pad(Math.min(r.day,dim))}`===date&&!state.tomb[`r_${r.id}_${k}`]&&(ensureIdx(),!recIds.has(`r_${r.id}_${k}`)));
}
function renderCalTab(){
  const dim=new Date(y,m,0).getDate(), first=(new Date(y,m-1,1).getDay()+6)%7, today=todayStr();
  setMonthTitle($('calMonth'),cap(new Date(y,m-1,1).toLocaleDateString('it-IT',{month:'long',year:'numeric'})));
  const me=expMonth(), mi=incMonth(), days=new Set(me.map(e=>e.date)).size;
  $('calSum').textContent=`Spese ${euro(sum(me))} · entrate ${euro(sum(mi)+(+state.salary[ym()]||0))} · ${days} ${days===1?'giorno':'giorni'} con spese`;
  let max=0;for(let d=1;d<=dim;d++)max=Math.max(max,dayTotal(`${ym()}-${pad(d)}`));
  let html=DOW.map(d=>`<div class="h">${d}</div>`).join('')+'<div class="d out"></div>'.repeat(first);
  for(let d=1;d<=dim;d++){
    const date=`${ym()}-${pad(d)}`, tot=dayTotal(date), inc=incByDate.get(date)?.total||0, items=byDate.get(date)?.items||[];
    const ems=[...new Set(items.map(e=>catIcon(e.category)))].slice(0,4).join('');
    const up=upcomingOn(date), wd=(first+d-1)%7;
    const cls=['d',date===sel?'sel':'',date===today?'today':'',wd>=5?'we':''].filter(Boolean).join(' ');
    const tint=tot?`style="background:color-mix(in srgb,var(--accent) ${(5+tot/max*20).toFixed(0)}%,var(--surface-2))"`:'';
    html+=`<div class="${cls}" ${tint} data-date="${date}" role="button" tabindex="0" aria-pressed="${date===sel}" aria-label="${d} ${MONTHS[m-1]}${tot?', spese '+euro(tot):''}${inc?', entrate '+euro(inc):''}">
      <span class="n">${d}</span>${tot?`<span class="sp num"><span class="full">${euro(tot)}</span><span class="short">${privOn?'•••':kEu(tot)}</span></span>`:''}${inc?`<span class="in num"><span class="full">+${euro(inc)}</span><span class="short">+${privOn?'•••':kEu(inc)}</span></span>`:''}
      ${up.map(r=>`<span class="up" title="Ricorrente in arrivo">↻ ${esc(r.note||r.category)} ${euro(r.amount)}</span>`).join('')}
      ${ems?`<span class="ems" aria-hidden="true">${esc(ems)}</span>`:''}</div>`;
  }
  $('bigCal').innerHTML=html;
  // dettaglio del giorno selezionato
  const exp=byDate.get(sel)?.items||[], inc=incByDate.get(sel)?.items||[], up=upcomingOn(sel);
  const dt=new Date(sel+'T12:00:00');
  $('calDayTitle').textContent=cap(dt.toLocaleDateString('it-IT',{weekday:'long',day:'numeric',month:'long',year:'numeric'}));
  $('calDayStats').innerHTML=`<div><b class="num">${euro(dayTotal(sel))}</b><span>Spese</span></div><div><b class="num pos">${euro(sum(inc))}</b><span>Entrate</span></div><div><b class="num">${exp.length+inc.length}</b><span>Movimenti</span></div>`;
  $('calDayList').innerHTML=[...inc.map(e=>itemHtml(e,e.note||'Entrata','Entrata',true)),...exp.map(e=>itemHtml(e,e.category,e.note)),
    ...up.map(r=>`<div class="item" style="opacity:.75"><span class="l">${avatar(r.category,catColor(r.category))}<span><span class="t">↻ ${esc(r.note||r.category)}</span><span class="muted">Ricorrente in arrivo · ${esc(r.category)}</span></span></span><span class="amt num">${euro(r.amount)}</span></div>`)].join('')
    ||'<div class="empty">Nessun movimento in questo giorno.</div>';
  syncDayNav();
}
// Cursore e frecce dei giorni (Dashboard e Calendario)
function syncDayNav(){
  const dim=new Date(y,m,0).getDate(), d=+sel.slice(8);
  for(const s of document.querySelectorAll('.dnSlider')){
    s.max=dim;s.value=d;
    s.setAttribute('aria-valuetext',`${d} ${MONTHS[m-1]}`);
    s.style.setProperty('--p',((d-1)/Math.max(1,dim-1)*100).toFixed(1)+'%');
  }
}
let slideDir='';
function shiftDay(n){
  const dt=new Date(sel+'T12:00:00');dt.setDate(dt.getDate()+n);
  slideDir=n>0?'slideL':'slideR';setSel(isoDate(dt));animateDay();
}
function animateDay(){
  if(!slideDir)return;
  for(const id of['calDayList','dayList']){const el=$(id);el.classList.remove('slideL','slideR');void el.offsetWidth;el.classList.add(slideDir)}
  slideDir='';
}
document.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-dn],[data-mn]');if(!b)return;
  if(b.dataset.dn)shiftDay(+b.dataset.dn);else goMonth(+b.dataset.mn);
});
document.addEventListener('input',ev=>{
  if(!ev.target.classList?.contains('dnSlider'))return;
  const d=+ev.target.value, cur=+sel.slice(8);
  if(d!==cur){slideDir=d>cur?'slideL':'slideR';setSel(`${ym()}-${pad(d)}`);animateDay()}
});
// rotellina del mouse sul cursore: un giorno per scatto
document.addEventListener('wheel',ev=>{
  if(!ev.target.classList?.contains('dnSlider'))return;
  ev.preventDefault();shiftDay(ev.deltaY>0||ev.deltaX>0?1:-1);
},{passive:false});
// scorrimento col dito: sul dettaglio cambia giorno, sul calendario cambia mese
{
  let sx=0,sy=0,zone=null;
  document.addEventListener('touchstart',ev=>{zone=ev.target.closest('[data-swipe]');if(zone&&!ev.target.closest('input')){sx=ev.touches[0].clientX;sy=ev.touches[0].clientY}else zone=null},{passive:true});
  document.addEventListener('touchend',ev=>{
    if(!zone)return;const t=ev.changedTouches[0],dx=t.clientX-sx,dy=t.clientY-sy;
    if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.5){
      if(zone.dataset.swipe==='month')goMonth(dx<0?1:-1);else shiftDay(dx<0?1:-1);
    }
    zone=null;
  },{passive:true});
}
// tastiera nella scheda Calendario: ← → giorni, ↑ ↓ settimane, PagSu/PagGiù mesi
document.addEventListener('keydown',ev=>{
  if(curTab!=='cal'||ev.altKey||ev.ctrlKey||ev.metaKey||document.querySelector('dialog[open]'))return;
  if(ev.target.closest('input:not(.dnSlider),select,textarea'))return;
  if(!(ev.target===document.body||ev.target.closest('#bigCal')))return;   // le frecce non rubano la pagina se il fuoco è altrove
  const step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[ev.key];
  if(step&&!ev.target.classList.contains('dnSlider')){ev.preventDefault();shiftDay(step);$('bigCal').querySelector('.sel')?.focus({preventScroll:true})}
  else if(ev.key==='PageUp'||ev.key==='PageDown'){ev.preventDefault();goMonth(ev.key==='PageDown'?1:-1)}
});
// Una volta sola (2026.12.62): i budget di sottocategoria dentro un gruppo con budget prima non contavano, ora sono sotto-limiti e avvisano
function subLimNotice(){
  if(local.subLimSeen)return;
  const list=Object.entries(state.budgets).filter(([c,b])=>b>0&&isSubLimit(c));
  // niente da dire: si segna subito come visto, anche se in quel momento è aperta un'altra finestra (per esempio la guida rapida)
  if(!list.length){local.subLimSeen=1;writeJSON(LOCAL_KEY,local);return}
  if(document.querySelector('dialog[open]')||addIsOpen()||LK.locked||!$('lockScr').hidden){setTimeout(()=>{try{subLimNotice()}catch{}},5000);return}
  local.subLimSeen=1;writeJSON(LOCAL_KEY,local);
  const rows=list.map(([c,b])=>`<li><b>${esc(c)}</b> ${euro(b)} — dentro «${esc(grpOf(c).name)}» (${euro(grpOf(c).budget)})</li>`).join('');
  choose('Novità: i sotto-limiti',`<p>Questi budget sono di sottocategorie che stanno in un gruppo con il suo budget. Prima non contavano; da ora sono <b>sotto-limiti</b>: ti avvisano quando li superi, ma non si sommano al budget del gruppo.</p><ul>${rows}</ul><p class="muted">Se non ti servono, cancellali in Piani (lascia vuoto il campo «Sotto-limite €»).</p>`,
    [{v:'ok',label:'Ho capito',primary:true},{v:'go',label:'Apri Piani'}]).then(v=>{if(v==='go')show('budget')});
}
/* 87: novità mostrate da «Guida rapida», scritte nell'app così si leggono anche senza rete. A OGNI versione aggiungi in cima la voce nuova
   (t_n87_novita.js controlla che ci sia) e togli la più vecchia oltre le cinque. Ogni voce: [titolo, spiegazione, pulsante, dove porta] */
const newsGo=(tab,id)=>()=>{show(tab);let n=0;const go=()=>{$(id).scrollIntoView({block:'start'});if(++n<5)setTimeout(go,50)};setTimeout(go,30)};   // più volte: i riquadri lontani prendono l'altezza vera solo quando si avvicinano
const NEWS=[
  {v:'2026.12.88',d:'1 gennaio 2027',i:[
    ['«Annulla» sui budget','Se cambi o togli un budget per sbaglio, nel messaggio in basso c\'è <b>Annulla</b>.','Apri Piani',()=>{show('budget');scrollTo(0,0)}],
    ['«Duplica» copia quello che vedi','Se hai cambiato importo o nota senza salvare, la copia li tiene. La spesa di partenza resta com\'era.'],
    ['Spese divise e «÷100»','Correggendo un importo sospetto si corregge anche la parte dell\'altra persona.','Apri Impostazioni',newsGo('dati','suspects')],
    ['Sincronizzazione più leggera','Dopo ogni spesa il telefono lavora molto meno, soprattutto con anni di movimenti.']]},
  {v:'2026.12.87',d:'1 gennaio 2027',i:[
    ['Novità nella Guida rapida','Da <b>Impostazioni → Versione e aggiornamenti → Guida rapida</b> vedi prima le ultime novità, poi la guida di sempre.']]},
  {v:'2026.12.86',d:'1 gennaio 2027',i:[
    ['«Salva» sempre visibile','Sul telefono, quando modifichi una spesa, <b>Elimina</b>, <b>Annulla</b> e <b>Salva</b> restano in basso.'],
    ['«Annulla» più sicuro','Toglie solo la tua ultima azione: le spese arrivate da un altro dispositivo restano.'],
    ['Riporto uguale dappertutto','I budget con il riporto (↻ in Piani) mostrano la stessa cifra nella Home, negli avvisi e nella chiusura del mese.','Apri Piani',()=>{show('budget');scrollTo(0,0)}],
    ['Ricerca senza risultati','In <b>Movimenti</b> l\'app ti dice cosa provare e con un tocco togli la ricerca.','Apri Movimenti',()=>{show('mov');scrollTo(0,0)}]]},
  {v:'2026.12.85',d:'1 gennaio 2027',i:[
    ['Riquadro «Pieno» leggibile','Il riquadro del saldo si legge bene con ogni colore: <b>Aspetto → Riquadro del saldo</b>.','Apri Aspetto',newsGo('dati','lookCard')],
    ['Cambio del token','Se lo cambi su un dispositivo, sull\'altro <b>Sincronizza ora</b> prende subito quello nuovo.','Apri Sincronizzazione',newsGo('dati','syncCard')]]},
  {v:'2026.12.84',d:'1 gennaio 2027',i:[
    ['Immagine a tutto schermo e vetro','Montagne di giorno o di notte dietro ai riquadri. Si mettono e si tolgono in <b>Aspetto → Sfondo</b>; per avere tutto il nuovo aspetto premi <b>Predefinito</b>.','Apri Aspetto',newsGo('dati','lookCard')],
    ['PIN più riservato','Con il PIN a tempo anche le finestre aperte si nascondono quando lasci l\'app.','Apri Sicurezza',newsGo('dati','secCard')]]}
];
function newsHtml(){
  let n=0;return NEWS.map((x,k)=>{const open=n<3;n+=x.i.length;
    return `<details class="news"${open?' open':''}><summary><b>Versione ${esc(x.v)}</b> <span class="muted small">${k?esc(x.d):'ultimo aggiornamento'}</span></summary>${x.i.map(([t,h,b],j)=>`<div class="newsIt"><b>${t}</b><p>${h}</p>${b?`<button type="button" class="small" data-news="${k}.${j}">${b}</button>`:''}</div>`).join('')}</details>`}).join('');
}
// ---------- Guida rapida alla prima apertura (2026.12.63): 4 schermate, si rivede da Impostazioni → Versione ----------
const isPCui=()=>!matchMedia('(pointer:coarse)').matches;
function tourSteps(){
  const pc=isPCui(),ab=abSupported(),demo=state.expenses.some(isDemo);
  return[
    ...(tourNews?[{ico:'✨',t:'Novità',h:newsHtml()}]:[]),   // solo dal pulsante: a chi apre l'app per la prima volta non servono
    {ico:'👋',t:'Benvenuto in Budget Flow',h:`<p>Ti mostro in quattro passi le cose principali. ${demo?'Le spese che vedi ora sono <b>solo un esempio</b>: spariscono da sole quando aggiungi la prima spesa vera (o con <b>Inizia da zero</b>).':'Per iniziare basta aggiungere la prima spesa: ti mostro come.'}</p><p class="muted small">I tuoi dati restano su questo dispositivo: nessuno li vede, nemmeno chi ha fatto l'app.</p>`},
    {ico:'＋',t:'Aggiungi una spesa',h:`<ul><li>${pc?'Clicca <b>＋ Aggiungi</b> nel menu':'Tocca <b>＋ Aggiungi</b> al centro del menu in basso'}.</li><li>Scrivi l'importo e scegli la categoria. Puoi anche scrivere una frase, per esempio <b>«pizza 25»</b>.</li><li>Lo <b>stipendio</b> va nel campo in alto della Home.</li></ul>`},
    {ico:'📅',t:'Quanto puoi spendere',h:`<ul><li>La <b>Home</b> ti dice quanto ti resta nel mese e quanto puoi spendere <b>oggi</b>.</li><li>In <b>Piani</b> metti un budget ai gruppi (Spesa, Casa, Svago…), gli obiettivi di risparmio e le spese che si ripetono.</li><li>A inizio mese l'app ti fa vedere <b>com'è andato il mese</b> e ti aiuta a sistemare i budget del mese nuovo.</li></ul>`},
    {ico:'🛟',t:'Non perdere i dati',h:`<ul><li>Fai ogni tanto un <b>backup</b>: Impostazioni → Backup (primo riquadro).</li>${ab?'<li>Sul computer può farlo <b>da solo</b>: scegli una cartella (anche di OneDrive o Google Drive) e l\'app ci salva una copia ogni settimana.</li>':''}<li>Per avere le stesse spese su telefono e PC: Impostazioni → <b>Usa su più dispositivi</b>.</li></ul>`,act:ab&&!abDir?{label:'Scegli la cartella del backup',fn:()=>{tourDone();$('tourDlg').close();show('dati');$('abPick').click()}}:null}
  ];
}
let tourI=0,tourNews=false;
function tourRender(){
  const st=tourSteps(),x=st[tourI];
  $('tourIco').textContent=x.ico;$('tourTitle').textContent=x.t;$('tourBody').innerHTML=x.h;
  if(x.act){const b=document.createElement('button');b.type='button';b.textContent=x.act.label;b.style.marginTop='8px';b.addEventListener('click',x.act.fn);$('tourBody').append(b)}
  $('tourDots').innerHTML=st.map((_,i)=>`<i class="${i===tourI?'on':''}"></i>`).join('');
  $('tourStep').textContent=`Passo ${tourI+1} di ${st.length}`;
  $('tourBack').hidden=tourI===0;$('tourSkip').hidden=tourI===st.length-1;
  $('tourNext').textContent=tourI===st.length-1?(tourNews?'Fine':'Inizia'):tourNews&&!tourI?'Vai alla guida':'Avanti';
  $('tourSkip').textContent=tourNews?'Chiudi':'Salta';$('tourDlg').querySelector('.sheet').scrollTop=0;
  $('tourNext').classList.add('primary');
  $('tourLive').textContent=tourRender.quiet?'':`Passo ${tourI+1} di ${st.length}: ${x.t}. ${$('tourBody').textContent}`;
}
let tourOpener=null;
function openTour(news){tourNews=news===true;tourOpener=document.activeElement;tourI=0;tourRender.quiet=true;tourRender();tourRender.quiet=false;if(!$('tourDlg').open)$('tourDlg').showModal();$('tourNext').focus({preventScroll:true});$('tourDlg').querySelector('.sheet').scrollTop=0}
function tourDone(){local.tourDone=1;writeJSON(LOCAL_KEY,local)}
// solo a chi apre l'app per la prima volta (nessun dato suo): chi la usa già non la vede
function tourAuto(){
  if(local.tourDone)return;
  const fresh=!state.incomes.length&&state.expenses.every(isDemo)&&!state.groups.some(g=>g.budget>0)&&!Object.values(state.budgets).some(b=>b>0)&&!sync;
  if(!fresh){tourDone();return}
  if(document.querySelector('dialog[open]')||addIsOpen()||LK.locked||!$('lockScr').hidden){setTimeout(()=>{try{tourAuto()}catch{}},4000);return}
  openTour();
}
(()=>{
  $('tourNext').addEventListener('click',()=>{if(tourI>=tourSteps().length-1){tourDone();$('tourDlg').close();return}tourI++;tourRender();$('tourNext').focus({preventScroll:true})});
  $('tourBack').addEventListener('click',()=>{if(tourI>0){tourI--;tourRender();$($('tourBack').hidden?'tourNext':'tourBack').focus({preventScroll:true})}});
  $('tourSkip').addEventListener('click',()=>{tourDone();$('tourDlg').close()});
  $('tourDlg').addEventListener('cancel',()=>tourDone());
  // «vista» solo quando la persona la chiude (Salta, Inizia, Esc, pulsante della cartella), non se la chiude il blocco con PIN; poi il fuoco torna dove serve
  $('tourDlg').addEventListener('close',()=>{
    const o=tourOpener;tourOpener=null;$('tourLive').textContent='';
    setTimeout(()=>{if(document.querySelector('dialog[open]')||(document.activeElement&&document.activeElement!==document.body))return;
      const t=o&&o!==document.body&&o.isConnected&&o.getClientRects().length?o:$('navAdd');t?.focus?.()},0)});
  $('btnTour').addEventListener('click',()=>openTour(true));
  $('tourBody').addEventListener('click',ev=>{const b=ev.target.closest('[data-news]');if(!b)return;const[k,j]=b.dataset.news.split('.');tourOpener=null;$('tourDlg').close();NEWS[k].i[j][3]()});
})();
// Scorciatoie da tastiera sul computer: spente all'inizio (chi detta a voce o usa un lettore di schermo non le fa scattare per sbaglio)
const KEY_TABS=['dash','mov','graf','budget','dati'];
function keyHints(){
  const on=lpref('keys')==='on',set=(el,v)=>{if(el){if(on)el.setAttribute('aria-keyshortcuts',v);else el.removeAttribute('aria-keyshortcuts')}};
  set($('navAdd'),'N');set($('search'),'/');KEY_TABS.forEach((t,i)=>set(document.querySelector(`nav.tabs [data-tab="${t}"]`),String(i+1)));
}
function keysHelp(){alert('Scorciatoie da tastiera\n\nN  nuova spesa\n/  cerca nei movimenti\n← →  mese prima / dopo\n1  Home · 2  Movimenti · 3  Analisi · 4  Piani · 5  Impostazioni\n?  questo elenco\n\nNon funzionano mentre scrivi in un campo. Si spengono in Impostazioni → Aspetto.')}
document.addEventListener('keydown',ev=>{
  if(lpref('keys')!=='on'||ev.defaultPrevented||ev.altKey||ev.ctrlKey||ev.metaKey||ev.isComposing||ev.repeat||arranging)return;
  if(document.querySelector('dialog[open]')||addIsOpen()||LK.locked||!$('lockScr').hidden)return;
  const t=ev.target;
  if(t.isContentEditable||t.closest('input,select,textarea'))return;
  const k=ev.key;
  if(k==='n'||k==='N'){ev.preventDefault();openAdd()}
  else if(k==='/'){ev.preventDefault();show('mov');$('search').focus()}
  else if(k==='ArrowLeft'||k==='ArrowRight'){
    // le frecce restano a chi le usa già (calendario, striscia dei giorni, schede, scelte); dove il mese non si vede non lo cambiano di nascosto
    if(curTab==='cal'||curTab==='dati'||(curTab==='graf'&&gPer==='12'))return;
    if(t.closest('summary,[role="tablist"],nav.tabs,.mStrip,#calendar,#bigCal,.seg,.jump'))return;
    ev.preventDefault();
    if(curTab==='graf'&&gPer==='y')$(k==='ArrowRight'?'gNext':'gPrev').click();else goMonth(k==='ArrowRight'?1:-1);
  }
  else if(/^[1-5]$/.test(k)){ev.preventDefault();const tb=KEY_TABS[+k-1];show(tb==='graf'?anaTab():tb)}
  else if(k==='?'){ev.preventDefault();keysHelp()}
});
on('bigCal','click',ev=>{const d=ev.target.closest('.d[data-date]');if(d)setSel(d.dataset.date)});
on('bigCal','keydown',ev=>{if(ev.key==='Enter'||ev.key===' '){const d=ev.target.closest('.d[data-date]');if(d){ev.preventDefault();setSel(d.dataset.date)}}});
on('calDayList','click',ev=>{const it=ev.target.closest('button.item');if(it)openEdit(it.dataset.id)});
on('calToday','click',()=>setSel(todayStr()));
on('calAdd','click',()=>openAdd(sel));

// ---------- Collegamento facile degli altri dispositivi (S2: QR cifrato + codice di collegamento a parte) ----------
/* Il codice QR (e il link di «Copia il link») contiene SOLO un pacchetto cifrato: token GitHub e indirizzo del Gist,
   cifrati con AES-GCM e una chiave PBKDF2-SHA256 (600.000 giri) ricavata da un CODICE DI COLLEGAMENTO casuale di
   12 caratteri (32 simboli senza 0/O/1/I: 60 bit). Il codice compare a parte, solo dopo che il QR è sparito dallo
   schermo, e va scritto a mano sull'altro dispositivo: una foto del QR (o la cronologia del lettore QR) da sola non serve.
   La passphrase non è MAI nel QR né nel codice: sull'altro dispositivo va scritta comunque, quindi anche QR + codice
   senza passphrase non mostrano nessuna spesa. Ogni apertura crea un codice nuovo, valido 10 minuti.
   I link delle versioni precedenti (#/collega/<token in chiaro>) sono rifiutati con un messaggio. */
const QR_URL='https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js',QR_SRI='sha384-8FWZA6BGMXhsfO+BLtrJK0We6gg5o1JyO8xQm6peWDEUs17ACA5ziE/NIAkl9z2k';   // il browser rifiuta il file se è stato alterato
const PAIR_ITER=600000,PAIR_TTL=10*60e3,PAIR_ABC='23456789ABCDEFGHJKLMNPQRSTUVWXYZ',PAIR_LEN=12,PAIR_KEY='budget_flow_pair_v1'+PSUF;
const PAIR_AAD=new TextEncoder().encode('BudgetFlow-collega-v2'),TOKEN_RE=/^(ghp_|github_pat_)\w+$/;
const bytesUrl=u=>b64(u).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const urlBytes=t=>unb64(t.replace(/-/g,'+').replace(/_/g,'/'));
const pairCode=()=>[...crypto.getRandomValues(new Uint8Array(PAIR_LEN))].map(x=>PAIR_ABC[x&31]).join('');   // 256 = 8×32: nessuna lettera più probabile delle altre
const fmtCode=c=>c.replace(/(.{4})(?=.)/g,'$1-');
const normCode=c=>String(c||'').toUpperCase().replace(/[^0-9A-Z]/g,'');
async function pairKey(code,salt,use){
  const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(code),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:PAIR_ITER,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,[use]);
}
// formato: 1 byte versione (2) · 16 sale · 12 iv · testo cifrato AES-GCM (con etichetta di autenticità)
async function sealPair(obj,code){
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:PAIR_AAD},await pairKey(code,salt,'encrypt'),new TextEncoder().encode(JSON.stringify(obj))));
  const out=new Uint8Array(29+ct.length);out[0]=2;out.set(salt,1);out.set(iv,17);out.set(ct,29);
  return bytesUrl(out);
}
async function openPair(blob,code){
  const u=urlBytes(blob);if(u[0]!==2||u.length<29+16)throw new Error('formato');
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:u.subarray(17,29),additionalData:PAIR_AAD},await pairKey(code,u.subarray(1,17),'decrypt'),u.subarray(29))));
}
let pairCur=null;   // dispositivo già collegato: {code, exp, link} solo in memoria, cancellato alla chiusura
function linkUrl(){return pairCur?.link||''}
function loadScript(src){return new Promise((res,rej)=>{const s=document.createElement('script');if(src===QR_URL){s.integrity=QR_SRI;s.crossOrigin='anonymous'}s.src=src;s.onload=res;s.onerror=()=>rej(new Error('Impossibile scaricare il generatore del codice QR: sei online?'));document.head.append(s)})}
function linkStep(n){$('linkStep1').hidden=n!==1;$('linkStep2').hidden=n!==2;$('linkStep3').hidden=n!==3;$('linkNext').hidden=n!==1;$('linkNew').hidden=n!==3;$('linkCopy').hidden=n===3}
async function openLinkDialog(){
  if(!sync)return;
  if(!isOnline){alert('Per collegare il telefono apri Budget Flow dal suo indirizzo web (non dal file sul computer).');return}
  const code=pairCode(),exp=Date.now()+PAIR_TTL;pairCur={code,exp,link:''};
  linkStep(1);$('linkCode').textContent='';$('linkQrBox').classList.add('veiled');
  $('linkQr').innerHTML='<span class="muted">Preparo il codice…</span>';if(!$('linkDlg').open)$('linkDlg').showModal();
  clearInterval(openLinkDialog.t);openLinkDialog.t=setInterval(linkTick,1000);linkTick();
  try{
    const blob=await sealPair({t:sync.token,g:sync.gistId,p:sync.pdfGistId,x:exp},code);
    if(pairCur?.code!==code)return;
    pairCur.link=location.origin+location.pathname+'#/c/'+blob;
    if(typeof qrcode!=='function')await loadScript(QR_URL);
    if(pairCur?.code!==code)return;
    const q=qrcode(0,'M');q.addData(pairCur.link);q.make();
    $('linkQr').innerHTML=q.createSvgTag({cellSize:4,margin:2,scalable:true});
  }catch(err){$('linkQr').innerHTML=`<span class="muted">${esc(err.message)} Usa "Copia il link" e mandalo al telefono.</span>`}
}
function linkTick(){
  if(!pairCur||!$('linkDlg').open){clearInterval(openLinkDialog.t);return}
  const s=Math.max(0,Math.ceil((pairCur.exp-Date.now())/1000));
  $('linkExp').textContent=`Valido ancora ${Math.floor(s/60)}:${String(s%60).padStart(2,'0')} · poi ne serve uno nuovo`;
  if(!s){pairCur=null;$('linkQr').innerHTML='';$('linkCode').textContent='';linkStep(3);clearInterval(openLinkDialog.t)}
}
function linkForget(){pairCur=null;clearInterval(openLinkDialog.t);$('linkQr').innerHTML='';$('linkCode').textContent='';$('linkQrBox').classList.add('veiled')}
on('btnLinkDev','click',openLinkDialog);
on('linkNext','click',()=>{if(!pairCur)return;$('linkQr').innerHTML='';$('linkCode').textContent=fmtCode(pairCur.code);linkStep(2)});   // mai QR e codice insieme sullo schermo
on('linkNew','click',openLinkDialog);
on('linkDlg','close',linkForget);
// QR sfocato: si vede solo tenendo premuto (dito, mouse o barra spaziatrice)
{const box=$('linkQrBox'),show=()=>box.classList.remove('veiled'),hide=()=>box.classList.add('veiled');
  box.addEventListener('pointerdown',ev=>{ev.preventDefault();show()});for(const e of['pointerup','pointerleave','pointercancel','blur'])box.addEventListener(e,hide);
  box.addEventListener('contextmenu',ev=>ev.preventDefault());   // tenendo premuto il telefono non apre il menu «salva immagine»
  box.addEventListener('keydown',ev=>{if(ev.key===' '||ev.key==='Enter'){ev.preventDefault();show()}});box.addEventListener('keyup',hide)}
// Condividi l'app: codice QR e link dell'indirizzo pubblico (senza token né dati)
const appUrl=()=>location.origin+location.pathname.replace(/index\.html$/,'');
async function openShareApp(){
  if(!isOnline){alert('Per condividere l’app aprila dal suo indirizzo web (non dal file sul computer).');return}
  $('shareUrl').textContent=appUrl();$('shareSend').hidden=!navigator.share;
  $('shareQr').innerHTML='<span class="muted">Preparo il codice…</span>';$('shareDlg').showModal();
  try{
    if(typeof qrcode!=='function')await loadScript(QR_URL);
    const q=qrcode(0,'M');q.addData(appUrl());q.make();
    $('shareQr').innerHTML=q.createSvgTag({cellSize:4,margin:2,scalable:true});
  }catch(err){$('shareQr').innerHTML=`<span class="muted">${esc(err.message)} Usa "Copia il link".</span>`}
}
on('btnShareApp','click',openShareApp);
on('shareClose','click',()=>$('shareDlg').close());
on('shareDlg','click',ev=>{if(ev.target===$('shareDlg'))$('shareDlg').close()});
on('shareCopy','click',async()=>{try{await navigator.clipboard.writeText(appUrl());toast('Link copiato')}catch{prompt('Copia questo link:',appUrl())}});
on('shareSend','click',async()=>{try{await navigator.share({title:'Budget Flow',text:'Budget Flow: app gratuita per le spese di casa, i dati restano sul tuo telefono.',url:appUrl()})}catch{}});
on('linkClose','click',()=>$('linkDlg').close());
on('linkDlg','click',ev=>{if(ev.target===$('linkDlg'))$('linkDlg').close()});
on('linkCopy','click',async()=>{const u=linkUrl();if(!u)return;const msg='Link copiato: mandalo a te stesso e aprilo sul telefono. Il codice di collegamento NON è nel link: lo scrivi a mano.';try{await navigator.clipboard.writeText(u);toast(msg)}catch{prompt('Copia questo link (il codice di collegamento non è incluso):',u)}});
// Arrivo da un link di collegamento: chiede il codice (scritto a mano) e la passphrase
let pairIn=null;   // pacchetto cifrato del QR, solo in memoria
function takeLinkFromUrl(hash=location.hash){
  const m=hash.match(/^#\/(collega|c)\/([\w-]+)/);if(!m)return false;
  history.replaceState(null,'','#/dati');   // il pacchetto non resta nell'indirizzo né nella cronologia di questa scheda
  if(m[1]==='collega'){
    alert('Questo codice QR (o link) è di una versione precedente di Budget Flow e per sicurezza non è più accettato: conteneva il token in chiaro.\n\nSul dispositivo già collegato apri Dati › «Collega un altro dispositivo» e inquadra il nuovo codice.\nSe quel vecchio codice l\u2019hai mostrato o mandato a qualcuno, cambia il token (Dati › «Cambia token»).');
    return false;
  }
  if(sync){toast('Questo dispositivo è già collegato alla sincronizzazione');return false}
  pairIn=m[2];show('dati');
  $('pairCode').value='';$('pairPass').value='';$('pairMsg').textContent='';$('pairGo').disabled=false;
  $('pairDlg').showModal();focusSoon('pairCode',60);
  return true;
}
const fmtWait=s=>s<90?`${s} secondi`:`${Math.ceil(s/60)} minuti`;
// tentativi sbagliati: dal 3° si aspetta 30 s, poi 1, 2, 4… fino a 15 minuti (la vera protezione è la lunghezza del codice)
const pairWait=()=>{const o=readJSON(PAIR_KEY)||{};return Math.max(0,Math.ceil(((o.until||0)-Date.now())/1000))};
async function pairSubmit(){
  const msg=$('pairMsg'),btn=$('pairGo');
  if(!pairIn){$('pairDlg').close();return}
  let w=pairWait();if(w){msg.textContent=`Troppi codici sbagliati: riprova tra ${fmtWait(w)}.`;return}
  const code=normCode($('pairCode').value),pass=$('pairPass').value;
  if(code.length!==PAIR_LEN)return invalid($('pairCode'),`Il codice di collegamento ha ${PAIR_LEN} caratteri (lettere e numeri): lo vedi sull\u2019altro dispositivo dopo «Avanti»`);
  if(!pass)return invalid($('pairPass'),'Scrivi la passphrase della sincronizzazione (la stessa dell\u2019altro dispositivo)');
  btn.disabled=true;msg.textContent='Controllo il codice…';
  let p=null;
  try{
    try{p=await openPair(pairIn,code)}
    catch{
      const o=readJSON(PAIR_KEY)||{n:0};o.n=(o.n||0)+1;if(o.n>=3)o.until=Date.now()+Math.min(15*60e3,30e3*2**(o.n-3));writeJSON(PAIR_KEY,o);
      w=pairWait();msg.textContent='Codice sbagliato: scrivilo uguale a quello che vedi sull\u2019altro dispositivo.'+(w?` Riprova tra ${fmtWait(w)}.`:'');return;
    }
    writeJSON(PAIR_KEY,{n:0});
    if(!p||typeof p.t!=='string'||!TOKEN_RE.test(p.t)||!/^[\w]+$/.test(p.g||'')||(p.p!=null&&!/^\w+$/.test(String(p.p)))){msg.textContent='Codice di collegamento non valido.';return}
    if(!(p.x>Date.now())){msg.textContent='Questo codice è scaduto (vale 10 minuti): sull\u2019altro dispositivo premi di nuovo «Collega un altro dispositivo» e inquadra il nuovo QR.';pairIn=null;return}
    msg.textContent='Codice giusto: collego e controllo la passphrase…';
    const ok=await connectSync({token:p.t,pass,gistId:p.g,pdfGistId:p.p});
    if(ok){pairIn=null;$('pairPass').value='';$('pairDlg').close()}else msg.textContent='Collegamento annullato: non è cambiato nulla.';
  }catch(err){msg.textContent='Collegamento non riuscito: '+err.message}
  finally{p=null;btn.disabled=false}
}
on('pairGo','click',pairSubmit);
on('pairCode','keydown',ev=>{if(ev.key==='Enter'){ev.preventDefault();$('pairPass').focus()}});
on('pairPass','keydown',ev=>{if(ev.key==='Enter'){ev.preventDefault();pairSubmit()}});
on('pairCancel','click',()=>$('pairDlg').close());
on('pairDlg','close',()=>{pairIn=null;$('pairCode').value='';$('pairPass').value=''});

// ---------- Cambio del token e rinnovo della cifratura (S2) ----------
/* «Cambia token»: il nuovo token viene provato (lettura e scrittura del Gist) e messo nel Gist CIFRATO con la chiave dei dati
   (file token.enc): gli altri dispositivi lo prendono da soli alla prossima sincronizzazione, anche dopo che il vecchio è stato
   revocato (un Gist segreto si legge senza token da chi ne conosce l'indirizzo, e solo chi ha la passphrase lo decifra).
   Dopo la revoca del vecchio token i vecchi codici QR non servono più a nulla. */
/* R1 · Due dispositivi che cambiano token quasi insieme: nel Gist resta quello scritto per ULTIMO, che può avere l'orario più
   vecchio (o l'orologio di un dispositivo può essere avanti). Prima ognuno restava col suo token, e se l'utente revocava quello
   «sbagliato» un dispositivo si bloccava. Ora chi ha fatto un cambio (sync.tokMine) e trova nel Gist un token.enc diverso dal suo
   lo prende comunque: vince sempre l'ultimo scritto nel Gist, uguale per tutti; gli altri dispositivi seguono l'orario come prima. */
async function adoptSharedToken(enc){
  if(!sync||!enc||enc===sync.tokEnc)return;
  try{const o=JSON.parse(await decrypt(enc,undefined,'token.enc'));
    if(typeof o.t==='string'&&TOKEN_RE.test(o.t)&&o.t!==sync.token&&((o.at||0)>(sync.tokAt||0)||(sync.tokMine&&sync.tokMine!==enc))){sync.token=o.t;sync.tokAt=Math.max(o.at||0,sync.tokAt||0);sync.tokMine=null}}catch{}
  sync.tokEnc=enc;writeJSON(SYNC_KEY,sync);
}
async function adoptTokenAnon(){
  try{
    const r=await fetch('https://api.github.com/gists/'+sync.gistId,{cache:'no-store',headers:{Accept:'application/vnd.github+json'}});
    if(!r.ok)return false;
    const enc=(await r.json()).files?.['token.enc']?.content;if(!enc)return false;
    const o=JSON.parse(await decrypt(enc,undefined,'token.enc'));
    if(typeof o.t!=='string'||!TOKEN_RE.test(o.t)||o.t===sync.token)return false;
    sync.token=o.t;sync.tokAt=o.at||Date.now();sync.tokEnc=enc;sync.tokMine=null;writeJSON(SYNC_KEY,sync);return true;
  }catch{return false}
}
const syncIdle=async()=>{for(let i=0;syncSt.busy&&i<600;i++)await new Promise(r=>setTimeout(r,100))};
function openTokDlg(){$('tokNew').value='';$('tokMsg').textContent='';$('tokForm').hidden=false;$('tokDone').hidden=true;$('tokSave').hidden=false;$('tokDlg').showModal();focusSoon('tokNew',60)}
async function changeToken(){
  if(!sync)return;
  const t=$('tokNew').value.trim(),msg=$('tokMsg'),btn=$('tokSave');
  if(!TOKEN_RE.test(t))return invalid($('tokNew'),'Incolla il nuovo token GitHub (inizia con ghp_ o github_pat_)');
  if(t===sync.token)return invalid($('tokNew'),'È lo stesso token di adesso: creane uno nuovo su GitHub');
  btn.disabled=true;msg.textContent='Provo il nuovo token…';
  try{
    await syncIdle();
    const user=await gh('/user',{token:t});
    await gh('/gists/'+sync.pdfGistId,{token:t});
    const at=Date.now(),enc=await encrypt(JSON.stringify({t,at}));
    await gh('/gists/'+sync.gistId,{method:'PATCH',token:t,body:{files:{'token.enc':{content:enc}}}});   // prova anche il permesso di scrittura
    Object.assign(sync,{token:t,login:user.login,tokAt:at,tokEnc:enc,tokMine:enc,etag:null});writeJSON(SYNC_KEY,sync);
    $('tokNew').value='';$('tokForm').hidden=true;$('tokDone').hidden=false;$('tokSave').hidden=true;msg.textContent='';
    syncSt.error='';syncSt.anonAt=0;syncSt.fails=0;syncSt.nextAt=0;scheduleSync(300);renderSync();
  }catch(err){msg.textContent='Token non cambiato: '+err.message.replace(/: sul dispositivo.*$/,'')+'. La sincronizzazione continua col token di prima.'}
  finally{btn.disabled=false}
}
on('btnTokChange','click',openTokDlg);
on('tokSave','click',changeToken);
on('tokNew','keydown',ev=>{if(ev.key==='Enter'){ev.preventDefault();changeToken()}});
on('tokClose','click',()=>$('tokDlg').close());
on('tokDlg','close',()=>{$('tokNew').value=''});
/* «Rinnova la cifratura»: nuova passphrase (ed eventualmente nuovo token) → nuovo Gist con nuovo sale e nuova chiave, dati e
   allegati ricaricati, controllo che si rileggano, e SOLO alla fine eliminazione dei vecchi Gist (con la loro cronologia).
   Se qualcosa va storto prima della fine, si torna come prima: vecchio cloud intatto, dati del dispositivo mai toccati.
   Gli altri dispositivi vanno ricollegati con il nuovo codice QR e la nuova passphrase. */
function openRenewDlg(){for(const id of['renewPass','renewPass2','renewTok'])$(id).value='';$('renewMsg').textContent='';$('renewGo').disabled=false;$('renewDlg').showModal()}
async function renewSync(){
  if(!sync)return;
  const pass=$('renewPass').value,pass2=$('renewPass2').value,tok=$('renewTok').value.trim()||sync.token,msg=$('renewMsg'),btn=$('renewGo');
  if(pass.length<NEW_PASS_MIN)return invalid($('renewPass'),`La nuova passphrase deve avere almeno ${NEW_PASS_MIN} caratteri (meglio 4 parole a caso)`);
  if(pass!==pass2)return invalid($('renewPass2'),'Le due passphrase non sono uguali');
  if(!TOKEN_RE.test(tok))return invalid($('renewTok'),'Il token deve iniziare con ghp_ o github_pat_');
  if(!confirm('Rinnovare la cifratura?\n\nI dati verranno ricaricati nel cloud con la nuova passphrase e il vecchio cloud verrà eliminato.\nGli altri dispositivi dovranno essere ricollegati (nuovo codice QR e nuova passphrase): le loro modifiche non ancora inviate non si perdono, si uniscono al ricollegamento.'))return;
  btn.disabled=true;const old={...sync},created=[];
  const step=(n,t)=>{msg.textContent=`Passo ${n} di 4: ${t}`};
  try{
    step(1,'sincronizzo e scarico tutti gli allegati…');
    await syncIdle();await syncNow();if(syncSt.error)throw new Error(syncSt.error);
    await syncIdle();syncSt.busy=true;
    try{await syncPdfs(true)}finally{syncSt.busy=false}
    let have=new Set();try{have=new Set(await idb.keys())}catch{}
    const miss=attachments().filter(p=>!p.data&&!have.has(p.fid));
    if(miss.length)throw new Error(`${miss.length} allegati non si riescono a scaricare dal cloud: riprova più tardi`);
    step(2,'creo il nuovo cloud cifrato…');
    const user=await gh('/user',{token:tok});
    const salt=b64(crypto.getRandomValues(new Uint8Array(16))),key=await deriveKey(pass,salt);
    const main=await gh('/gists',{method:'POST',token:tok,body:{description:MAIN_DESC,public:false,files:{'README.md':{content:README},'salt.txt':{content:salt}}}});created.push(main.id);
    const pdf=await gh('/gists',{method:'POST',token:tok,body:{description:PDF_DESC,public:false,files:{'README.md':{content:README}}}});created.push(pdf.id);
    step(3,'carico dati e allegati e controllo che si rileggano…');
    await syncIdle();
    sync={...old,token:tok,login:user.login,gistId:main.id,pdfGistId:pdf.id,key,uploaded:[],pdfCheckedAt:0,pdfDirty:true,etag:null,noEtag:false,dirty:true,tokAt:Date.now(),tokEnc:null,tokMine:null,renewOld:old};   // R2-4: se l'app si chiude prima della fine, alla riapertura si torna a «old»
    await syncNow();if(syncSt.error)throw new Error(syncSt.error);
    const chk=await gh('/gists/'+main.id,{token:tok});JSON.parse(await decrypt(readChunks(chk.files,'budget.enc')||'',key,'budget.enc'));
    if(attachments().some(p=>!sync.uploaded.includes(p.fid)))throw new Error('non tutti gli allegati sono stati caricati');
    delete sync.renewOld;writeJSON(SYNC_KEY,sync);
    step(4,'elimino il vecchio cloud…');
    const left=[];for(const id of[old.gistId,old.pdfGistId])try{await gh('/gists/'+id,{method:'DELETE',token:tok})}catch(err){if(err.code!==404)left.push(id)}
    $('renewDlg').close();
    alert('Cifratura rinnovata ✓\n\nI dati sono nel nuovo cloud, cifrati con la nuova passphrase.'+(left.length?'\n⚠ Il vecchio cloud non si è potuto eliminare: eliminalo a mano da gist.github.com (i due Gist «Budget Flow» più vecchi).':' Il vecchio cloud è stato eliminato.')+'\n\nSugli altri dispositivi: Scollega e poi ricollega con il nuovo codice QR e la nuova passphrase.'+(tok!==old.token?'\nUltimo passo: revoca il vecchio token su GitHub (Settings › Developer settings › Tokens).':''));
  }catch(err){
    sync=old;writeJSON(SYNC_KEY,sync);clearTimeout(syncSt.retry);syncSt.error='';syncSt.fails=0;
    for(const id of created)try{await gh('/gists/'+id,{method:'DELETE',token:tok})}catch{}
    msg.textContent=`Rinnovo non riuscito: ${err.message}. Non è cambiato nulla: la sincronizzazione continua come prima.`;scheduleSync(500);
  }finally{btn.disabled=false;renderSync()}
}
on('btnRenew','click',openRenewDlg);
on('renewGo','click',renewSync);
on('renewCancel','click',()=>$('renewDlg').close());
on('renewDlg','close',()=>{for(const id of['renewPass','renewPass2','renewTok'])$(id).value=''});
// Avviso sulla Dashboard e indicatore in alto quando il dispositivo non è collegato
function renderDemo(){
  const E=state.expenses;   // every() si ferma al primo movimento vero: niente scansione di tutto l'archivio
  const only=E.length&&!state.incomes.length&&!local.demoKeep&&E.every(isDemo);
  // «Tienile per ora» e poi spese vere: le spese inventate resterebbero per sempre nei totali. Avviso fisso finché non si tolgono
  let n=0;if(!only&&local.demoKeep&&E.length){ensureIdx();if(renderDemo.k!==hrGen){renderDemo.k=hrGen;renderDemo.n=E.filter(isDemo).length}n=renderDemo.n;if(n===E.length&&!state.incomes.length)n=0}
  $('demoBanner').hidden=!(only||n);$('demoKeep').hidden=!!n;
  $('demoText').innerHTML=n?`Nei totali ci sono ancora <b>${n} spese di esempio</b> (inventate).`:'<b>Benvenuto!</b> Le spese che vedi sono solo un esempio per mostrarti l\'app.';
  $('demoClear').textContent=n?'Toglile':'Inizia da zero';
}
// alla prima spesa vera le spese di esempio spariscono da sole (non si mescolano ai tuoi dati)
function dropDemo(){
  if(local.demoKeep)return;const demo=state.expenses.filter(isDemo);if(!demo.length||(demo.length===state.expenses.length&&!state.incomes.length))return;
  for(const e of demo)tombstone(e.id,e);state.expenses=state.expenses.filter(e=>!isDemo(e));idxValid=false;save();
  toast(`Aggiunta. Ho tolto le ${demo.length} spese di esempio: ora ci sono solo le tue`,{label:'Annulla',fn:()=>{state.expenses.push(...demo.map(e=>({...e,u:nowFor(e)})));local.demoKeep=1;writeJSON(LOCAL_KEY,local);idxValid=false;save()}});
}
on('demoClear','click',()=>{
  for(const e of state.expenses)if(isDemo(e))tombstone(e.id,e);
  const mixed=state.expenses.some(e=>!isDemo(e))||state.incomes.length>0;
  state.expenses=state.expenses.filter(e=>!isDemo(e));idxValid=false;delete local.orgAsked;autoOrgIfNew();save();toast(mixed?'Fatto: ho tolto le spese di esempio, restano solo le tue':'Fatto: ora l\u2019app è vuota e pronta per le tue spese');
});
on('demoKeep','click',()=>{local.demoKeep=1;writeJSON(LOCAL_KEY,local);$('demoBanner').hidden=true});
function renderSyncHint(){
  const hasOwn=state.expenses.some(e=>!isDemo(e))||state.incomes.length>0;   // non solo i dati di esempio
  const show=!sync&&isOnline&&hasOwn&&!(local.syncSnooze>Date.now());
  $('syncBanner').hidden=!show;
  if(show)$('backupBanner').hidden=true;   // un avviso alla volta: prima la sincronizzazione
}
on('syncBannerGo','click',()=>{show('dati');$('syncCard').scrollIntoView({block:'start'});focusSoon('syncToken',300)});
on('syncBannerLater','click',()=>{local.syncSnooze=Date.now()+3*864e5;writeJSON(LOCAL_KEY,local);renderSyncHint()});


// ---------- Logo dell'app ----------
// Disegni dei loghi (viewBox 0 0 48 48), bianco + oro su sfondo sfumato fornito dal contenitore
const INK='rgba(32,22,96,.78)', GOLD='#FFD34E', GOLD2='#E9A000';
const EURO=(cx,cy,s,col)=>`<path d="M${cx+2.6*s} ${cy-2.3*s}a${3.4*s} ${3.4*s} 0 1 0 0 ${4.6*s}M${cx-3.6*s} ${cy-.75*s}h${4*s}M${cx-3.6*s} ${cy+.85*s}h${4*s}" fill="none" stroke="${col}" stroke-width="${1.15*s}" stroke-linecap="round"/>`;
const LOGOS={
  piggy:{name:'Salvadanaio',svg:
    `<circle cx="25" cy="8.6" r="5.4" fill="${GOLD}" stroke="${GOLD2}" stroke-width="1.2"/>${EURO(25,8.6,.82,GOLD2)}`+
    `<path d="M16.4 16.2 14.6 10.4c-.25-.85.72-1.5 1.42-.95l5.3 4.2z" fill="#fff"/>`+
    `<path d="M8.6 27.4c0-7.8 6.8-13.2 15.4-13.2h3c6.3 0 10.8 3 12.6 7.5h1.9a2 2 0 0 1 2 2v5.4a2 2 0 0 1-2 2h-2.4a12.4 12.4 0 0 1-4.8 5.4v4.2a1.7 1.7 0 0 1-1.7 1.7h-3.1a1.7 1.7 0 0 1-1.7-1.7v-1.7a19 19 0 0 1-2.1.1h-4.4a18 18 0 0 1-2-.1v1.7a1.7 1.7 0 0 1-1.7 1.7h-3.1a1.7 1.7 0 0 1-1.7-1.7v-4.6A12.5 12.5 0 0 1 8.6 27.4z" fill="#fff"/>`+
    `<rect x="19.4" y="17.6" width="8.6" height="2.3" rx="1.15" fill="${INK}"/><circle cx="33.6" cy="24" r="1.7" fill="${INK}"/>`+
    `<ellipse cx="41.6" cy="26.6" rx=".75" ry="1.2" fill="${INK}"/><circle cx="30.4" cy="29.4" r="2.1" fill="#FF9FB6" opacity=".75"/>`+
    `<path d="M9.4 25.2c-2.9.3-4.4-2.3-2.6-3.9" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`},
  happy:{name:'Moneta felice',svg:
    `<circle cx="24" cy="25" r="16.5" fill="${GOLD}" stroke="${GOLD2}" stroke-width="2.4"/><circle cx="24" cy="25" r="12.4" fill="none" stroke="${GOLD2}" stroke-width="1.2" opacity=".55"/>`+
    `<circle cx="18.6" cy="23.2" r="2" fill="${INK}"/><circle cx="29.4" cy="23.2" r="2" fill="${INK}"/><circle cx="19.2" cy="22.5" r=".6" fill="#fff"/><circle cx="30" cy="22.5" r=".6" fill="#fff"/>`+
    `<path d="M20.2 28.4c2.1 2.3 5.5 2.3 7.6 0" fill="none" stroke="${INK}" stroke-width="1.9" stroke-linecap="round"/>`+
    `<circle cx="15.4" cy="28" r="2.1" fill="#FF8FA8" opacity=".7"/><circle cx="32.6" cy="28" r="2.1" fill="#FF8FA8" opacity=".7"/>`+
    `<path d="M38.5 6.5l.9 2.4 2.4.9-2.4.9-.9 2.4-.9-2.4-2.4-.9 2.4-.9z" fill="#fff"/>`},
  coin:{name:'Moneta',svg:
    `<circle cx="24" cy="24" r="15.5" fill="rgba(255,255,255,.18)" stroke="#fff" stroke-width="2.8"/>${EURO(24.6,24,2.05,'#fff')}`+
    `<path d="M38.6 7.4l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1z" fill="${GOLD}"/>`},
  wallet:{name:'Portafoglio',svg:
    `<rect x="12" y="8.5" width="21" height="12" rx="2.6" fill="${GOLD}" stroke="${GOLD2}" stroke-width="1.1" transform="rotate(-9 22.5 14.5)"/>`+
    `<rect x="7" y="15" width="34" height="25" rx="5.5" fill="#fff"/><path d="M7 21h34" stroke="${INK}" stroke-opacity=".18" stroke-width="1.4"/>`+
    `<rect x="28.5" y="24.5" width="14.5" height="9" rx="4.5" fill="${INK}" fill-opacity=".14"/><circle cx="34" cy="29" r="2" fill="${INK}"/>`},
  growth:{name:'Crescita',svg:
    `<rect x="9" y="27" width="7.4" height="13" rx="2.2" fill="#fff" opacity=".75"/><rect x="20.3" y="21" width="7.4" height="19" rx="2.2" fill="#fff" opacity=".88"/><rect x="31.6" y="14" width="7.4" height="26" rx="2.2" fill="#fff"/>`+
    `<path d="M8.5 21.5 18 13.6l5 3.6 13.4-10.4" fill="none" stroke="${GOLD}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M30.6 6.2h6.6v6.6" fill="none" stroke="${GOLD}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`},
  sprout:{name:'Germoglio',svg:
    `<ellipse cx="24" cy="38.6" rx="12.5" ry="3.6" fill="${GOLD2}"/><rect x="11.5" y="33.4" width="25" height="5.2" fill="${GOLD2}"/><ellipse cx="24" cy="33.4" rx="12.5" ry="3.6" fill="${GOLD}"/>`+
    `<path d="M24 32V19" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>`+
    `<path d="M24 21.5C24 14.6 18.6 10.4 11.6 10.8c-.2 7 4.7 11.6 12.4 10.7z" fill="#fff"/><path d="M24.2 18.6c.6-6 5.6-9.6 12.2-8.9-.3 6.3-5.4 9.8-12.2 8.9z" fill="#fff" opacity=".85"/>`},
  euro:{name:'Classico',svg:`<text x="24" y="33" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-weight="800" font-size="27" fill="#fff">€</text>`},
};
let logoN=0;
const logoSvg=k=>`<svg viewBox="0 0 48 48" aria-hidden="true">${(LOGOS[k]||LOGOS.happy).svg}</svg>`;
// colori reali della sfumatura (per l'icona della scheda del browser, che non legge le variabili CSS)
function gradColors(){
  const a=pref('accent'),a2=pref('accent2');
  if(!a&&!a2)return['#7B61FF','#4C8DFF'];
  const[h,s0]=hexToHsl(HEX_RE.test(a)?a:'#7B61FF'),s=Math.min(s0,90),h2=HEX_RE.test(a2)?hexToHsl(a2)[0]:(h+24)%360;
  return[`hsl(${h} ${s}% 54%)`,`hsl(${h2} ${s}% 50%)`];
}
function renderLogo(){
  const k=pref('logo'),img=k==='img'&&pref('logoImg');
  for(const el of document.querySelectorAll('.logo:not(.logoGrid .logo)')){
    if(img){el.classList.add('img');el.innerHTML=`<img src="${pref('logoImg')}" alt="">`}
    else{el.classList.remove('img');el.innerHTML=logoSvg(k)}
  }
  const title=pref('title')||'Budget Flow',sub=pref('subtitle')||'Le tue finanze, semplici';
  for(const el of document.querySelectorAll('.appTitle'))el.textContent=title;
  for(const el of document.querySelectorAll('.appSub'))el.textContent=sub;
  document.title=title+(profiles.list.length>1?' · '+PROFILE.name:'');document.documentElement.dataset.appTitle=document.title;
  // icona nella scheda del browser
  const[c1,c2]=gradColors(),id='lg'+(++logoN);
  const fav=img?pref('logoImg'):'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect width="48" height="48" rx="12" fill="url(#${id})"/>${(LOGOS[k]||LOGOS.happy).svg}</svg>`);
  let l=document.getElementById('favIcon');if(!l){l=document.createElement('link');l.id='favIcon';l.rel='icon';document.head.append(l)}
  l.type=img?'':'image/svg+xml';l.href=fav;
}

// ---------- Stili pronti ----------
const PRESETS=[
  {name:'Predefinito',v:{accent:'',accent2:'',hero:'glass',radius:'m',font:'inter',bg:'scene',card:'glass'}},
  {name:'Oceano',v:{accent:'#0EA5E9',accent2:'#14B8A6',hero:'gradient',radius:'l',font:'inter',bg:'tint',card:'glass'}},
  {name:'Foresta',v:{accent:'#16A34A',accent2:'#84CC16',hero:'solid',radius:'l',font:'rounded',bg:'dots',card:'border'}},
  {name:'Tramonto',v:{accent:'#F97316',accent2:'#EC4899',hero:'gradient',radius:'l',font:'rounded',bg:'tint',card:'shadow'}},
  {name:'Lavanda',v:{accent:'#A855F7',accent2:'#EC4899',hero:'gradient',radius:'l',font:'serif',bg:'tint',card:'glass'}},
  {name:'Minimal',v:{accent:'#475569',accent2:'#64748B',hero:'soft',radius:'s',font:'system',bg:'plain',card:'border'}},
  {name:'Notte',v:{accent:'#6366F1',accent2:'#06B6D4',hero:'gradient',radius:'m',font:'inter',bg:'grid',card:'flat'}},
];
function applyPreset(x){
  for(const[k,v]of Object.entries(x.v)){if(v===PREF_DEF[k]&&!(k in PREF_OLD))delete state.prefs[k];else state.prefs[k]=v;stamp('prefs',k)}
  persist();applyTheme();renderLook();render();toast('Stile “'+x.name+'” applicato');
}

// ---------- Dashboard: parti visibili e ordine ----------
const DASH_PARTS=[['monthCard','Il mese giorno per giorno (e stipendio)'],['todayCard','Oggi puoi spendere'],['quickAdd','Aggiunta rapida'],['sumReady','Riepilogo del mese appena finito'],['tipsCard','Da guardare (avvisi e consigli)'],['upCard','In arrivo nei prossimi 7 giorni'],
  ['kpiRow','I quattro numeri del mese'],['askCard','Chiedi'],['chartCard','Andamento giornaliero'],['calRow','Calendario e dettaglio del giorno'],
  ['catCard','Ripartizione per categoria'],['dashGoals','Obiettivi di risparmio'],['accCard','I tuoi conti'],['debtCard','Chi deve a chi'],
  ['healthCard','Salute delle tue finanze'],['nsCard','Sfida: giorni senza spese extra'],['homeRecent','Ultimi movimenti'],['homeBud','Budget in evidenza'],['homePie','Torta delle spese']];
// riquadri nuovi della Home (partono nascosti) e stato della selezione multipla
const HOME_NEW_OFF=['homeRecent','homeBud','homePie'];
// sempre visibili (si possono spostare, non nascondere): l'aggiunta rapida e il riquadro con lo stipendio del mese (giudice 67)
const HOME_FIXED=['quickAdd','monthCard'];
const SEL_LISTS=['moves','dayList','calDayList','hrList'];
let selOn=false,selIds=new Set(),selSrc='',selLast='',movIds=[],selAct='';
// ---------- Blocchi spostabili in ogni scheda ----------
// ogni scheda: i riquadri si possono riordinare (trascinando o con le frecce) e nascondere; vale solo su questo dispositivo
const ARR_TABS=['dash','graf','budget','anno','dati'];
function blocksOf(tab){
  const sec=$(tab);if(!sec)return[];
  const list=[...sec.children].filter(el=>el.matches('.card,.grid2,.kpis')&&!el.matches('.hero')&&!el.querySelector('#gPeriod'));
  let n=0;for(const el of list)if(!el.id&&!el.dataset.blk)el.dataset.blk=tab+':'+(++n);
  return list;
}
const blkKey=el=>el.id||el.dataset.blk;
const blkName=el=>(el.id&&(DASH_PARTS.find(x=>x[0]===el.id)||[])[1])||(el.querySelector('h3,h2')?.textContent||'').trim().replace(/\s+/g,' ').slice(0,40)||'Riquadro';
function layoutOf(tab){
  const keys=blocksOf(tab).map(blkKey),d=(tab==='dash'?local.dash:(local.layout||{})[tab])||{};
  // una volta sola (2026.12.62): chi aveva già spostato i riquadri delle Impostazioni ritrova Backup in cima e AI in fondo; il resto del suo ordine resta
  if(tab==='dati'&&Array.isArray(d.order)&&!d.v62){d.order=['backupCard',...d.order.filter(k=>k!=='backupCard'&&k!=='aiCard'),'aiCard'];d.v62=1;writeJSON(LOCAL_KEY,local)}
  const order=(Array.isArray(d.order)?d.order:[]).filter((k,i,a)=>keys.includes(k)&&a.indexOf(k)===i);
  keys.forEach((k,i)=>{if(!order.includes(k)){const prev=keys.slice(0,i).reverse().find(x=>order.includes(x));order.splice(prev?order.indexOf(prev)+1:0,0,k)}});
  const off=(Array.isArray(d.off)?d.off:[]).filter(k=>keys.includes(k)&&!(tab==='dash'&&HOME_FIXED.includes(k)));
  if(tab==='dash'){const on2=Array.isArray(d.on)?d.on:[];for(const k of HOME_NEW_OFF)if(keys.includes(k)&&!on2.includes(k)&&!off.includes(k))off.push(k)}
  return{order,off};
}
function saveLayout(tab,L){
  if(tab==='dash')local.dash={order:L.order,off:L.off,on:HOME_NEW_OFF.filter(k=>!L.off.includes(k))};else{local.layout=local.layout||{};if(tab==='dati')L.v62=1;local.layout[tab]=L}
  writeJSON(LOCAL_KEY,local);applyLayout(tab);
  if(tab==='dash'&&curTab==='dati')renderLook();
  if(tab==='dash'&&!layoutRq){layoutRq=1;requestAnimationFrame(()=>{layoutRq=0;if(curTab==='dash'&&state)render()})}
}
function applyLayout(tab){
  const L=layoutOf(tab),by=new Map(blocksOf(tab).map(el=>[blkKey(el),el]));
  L.order.forEach((k,i)=>{const el=by.get(k);if(el){el.style.order=i+1;el.classList.toggle('blkOff',L.off.includes(k))}});
  if(tab==='budget')budCols(L,by);
}
/* Piani su PC (da 900 px): budget a sinistra, «Prossimi 30 giorni» e Obiettivi a destra SOLO se nell'ordine scelto vengono subito
   dopo i budget. Giudice 68: prima la colonna destra era fissa e «Sposta i riquadri» non li spostava più sul PC (portati in fondo,
   restavano in alto a destra). Con un ordine diverso i riquadri tornano a tutta larghezza, nell'ordine scelto, come prima. */
function budCols(L,by){
  const vis=L.order.filter(k=>!L.off.includes(k)&&by.has(k)),R=[],custom=Array.isArray(local.layout?.budget?.order);
  // ordine iniziale: a destra Prossimi 30 giorni e Obiettivi (impaginazione del design); ordine scelto: solo quelli subito dopo i budget
  if(vis[0]==='budSum'){if(!custom)R.push(...['n30Card','goalsCard'].filter(k=>vis.includes(k)));
    else for(const k of vis.slice(1,3)){if(k==='n30Card'||k==='goalsCard')R.push(k);else break}}
  for(const[k,el]of by){el.classList.toggle('pcR',R.includes(k));el.classList.toggle('pcL',k==='budSum'&&R.length>0)}
  by.get('budSum')?.style.setProperty('--pcRows',String(Math.max(1,R.length)));
}
const dashLayout=()=>layoutOf('dash');
const saveDash=L2=>saveLayout('dash',L2);
function applyDashLayout(){for(const t of ARR_TABS)applyLayout(t)}
let arranging='',layoutRq=0;
function canArrange(tab){return ARR_TABS.includes(tab)&&blocksOf(tab).length>1}
function startArrange(){
  if(!canArrange(curTab))return;
  arranging=curTab;document.body.classList.add('arrange');applyLayout(arranging);drawBars();
  $('arrBar').hidden=false;$('arrangeBtn').setAttribute('aria-pressed','true');
}
function stopArrange(){
  if(!arranging)return;arranging='';document.body.classList.remove('arrange');
  document.querySelectorAll('.blkBar').forEach(x=>x.remove());$('arrBar').hidden=true;$('arrangeBtn').setAttribute('aria-pressed','false');
}
function drawBars(){
  if(!arranging)return;
  const L=layoutOf(arranging),vis=L.order.filter(k=>{const el=blocksOf(arranging).find(e=>blkKey(e)===k);return el&&!el.hidden});
  for(const el of blocksOf(arranging)){
    const k=blkKey(el),i=vis.indexOf(k),off=L.off.includes(k),nm=esc(blkName(el));
    let bar=el.querySelector(':scope>.blkBar');if(!bar){bar=document.createElement('div');bar.className='blkBar';el.prepend(bar)}
    bar.innerHTML=`<button type="button" class="blkGrip" data-arr-drag="${esc(k)}" aria-label="Trascina ${nm}" title="Tieni premuto e trascina"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="6" r="1.4"/><circle cx="15" cy="6" r="1.4"/><circle cx="9" cy="12" r="1.4"/><circle cx="15" cy="12" r="1.4"/><circle cx="9" cy="18" r="1.4"/><circle cx="15" cy="18" r="1.4"/></svg></button>`
      +`<span class="blkName">${nm}</span>`
      +`<button type="button" data-arr-up="${esc(k)}"${i>0?'':' disabled'} aria-label="Sposta su ${nm}">↑</button><button type="button" data-arr-down="${esc(k)}"${i>=0&&i<vis.length-1?'':' disabled'} aria-label="Sposta giù ${nm}">↓</button>`
      +`<button type="button" class="blkEye" data-arr-hide="${esc(k)}" aria-pressed="${off}"${HOME_FIXED.includes(k)?` disabled title="${k==='quickAdd'?'L’aggiunta rapida':'Il riquadro con lo stipendio'} resta sempre visibile"`:''}>${off?'Mostra':'Nascondi'}</button>`;
  }
}
function moveBlock(k,dir){
  const tab=arranging,L=layoutOf(tab),els=new Map(blocksOf(tab).map(e=>[blkKey(e),e]));
  const vis=L.order.filter(x=>els.get(x)&&!els.get(x).hidden),vi=vis.indexOf(k),other=vis[vi+dir];if(!other)return;
  const a=L.order.indexOf(k),b=L.order.indexOf(other);L.order.splice(a,1);L.order.splice(b,0,k);
  saveLayout(tab,L);drawBars();
  const el=els.get(k);el.scrollIntoView({block:'nearest',behavior:SMOOTH()});
  requestAnimationFrame(()=>el.querySelector(`[data-arr-${dir<0?'up':'down'}]:not([disabled])`)?.focus()||el.querySelector('[data-arr-drag]')?.focus());
}
on('arrangeBtn','click',()=>arranging?stopArrange():startArrange());
// dalle Impostazioni (sul telefono il pulsante in alto non c'è, per lasciare spazio)
$('arrPick').addEventListener('click',ev=>{const b=ev.target.closest('[data-arr-tab]');if(!b)return;stopArrange();show(b.dataset.arrTab);scrollTo(0,0);requestAnimationFrame(()=>{startArrange();toast('Trascina le maniglie o usa le frecce, poi tocca «Fine»')})});
on('arrDone','click',stopArrange);
on('arrReset','click',()=>{const tab=arranging;if(!tab)return;if(tab==='dash')delete local.dash;else if(local.layout)delete local.layout[tab];writeJSON(LOCAL_KEY,local);applyLayout(tab);drawBars();toast('Ordine iniziale ripristinato')});
document.addEventListener('click',ev=>{
  const b=ev.target.closest('.blkBar button');if(!b||!arranging)return;
  if(b.dataset.arrUp)moveBlock(b.dataset.arrUp,-1);
  else if(b.dataset.arrDown)moveBlock(b.dataset.arrDown,1);
  else if(b.dataset.arrHide){const L=layoutOf(arranging),k=b.dataset.arrHide;L.off=L.off.includes(k)?L.off.filter(x=>x!==k):[...L.off,k];saveLayout(arranging,L);drawBars()}
});
// trascinamento: col dito o col mouse, tenendo premuta la maniglia
document.addEventListener('pointerdown',ev=>{
  const g=ev.target.closest('[data-arr-drag]');if(!g||!arranging||ev.button>0)return;
  ev.preventDefault();
  const tab=arranging,el=g.closest('.tab>*'),k=g.dataset.arrDrag,L=layoutOf(tab),by=new Map(blocksOf(tab).map(e=>[blkKey(e),e]));
  try{g.setPointerCapture(ev.pointerId)}catch{}
  el.classList.add('dragging');let y=ev.clientY,timer=0,moved=false;
  const place=()=>{
    const cur=L.order.indexOf(k),vis=L.order.filter(x=>x!==k&&by.get(x)&&!by.get(x).hidden&&by.get(x).getClientRects().length);
    let t=null;
    for(const x of vis){const ci=L.order.indexOf(x);if(ci>cur)break;const r=by.get(x).getBoundingClientRect();if(y<r.top+r.height/2){t=ci;break}}
    if(t==null)for(const x of[...vis].reverse()){const ci=L.order.indexOf(x);if(ci<cur)break;const r=by.get(x).getBoundingClientRect();if(y>r.top+r.height/2){t=ci;break}}
    if(t!=null&&t!==cur){L.order.splice(cur,1);L.order.splice(t,0,k);L.order.forEach((x,i)=>{const e2=by.get(x);if(e2)e2.style.order=i+1});moved=true}
  };
  const scroll=()=>{const h=innerHeight,v=y<90?-(90-y)/4:y>h-150?(y-(h-150))/4:0;if(v){scrollBy(0,v);place()}timer=requestAnimationFrame(scroll)};
  timer=requestAnimationFrame(scroll);
  const move=e=>{y=e.clientY;place()};
  const end=()=>{cancelAnimationFrame(timer);g.removeEventListener('pointermove',move);g.removeEventListener('pointerup',end);g.removeEventListener('pointercancel',end);
    el.classList.remove('dragging');if(moved){saveLayout(tab,L);drawBars()}};
  g.addEventListener('pointermove',move);g.addEventListener('pointerup',end);g.addEventListener('pointercancel',end);
});

// ---------- Tema chiaro / scuro ----------
const THEME_IC={auto:'<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
  light:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  dark:'<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',black:'<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" fill="currentColor"/>'};
const THEME_NAME={auto:'automatico (come il sistema)',light:'chiaro',dark:'scuro',black:'nero'};
const ACCENTS=[['','Viola (predefinito)','#7B61FF'],['#2F6BFF','Blu'],['#0EA5A4','Turchese'],['#16A34A','Verde'],['#CA8A04','Oro'],
  ['#F97316','Arancio'],['#E11D48','Rosso'],['#DB2777','Rosa'],['#475569','Grafite']];
function hexToHsl(hex){
  const r=parseInt(hex.slice(1,3),16)/255,g=parseInt(hex.slice(3,5),16)/255,b=parseInt(hex.slice(5,7),16)/255;
  const mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2;let h=0,s=0;
  if(mx!==mn){const d=mx-mn;s=l>.5?d/(2-mx-mn):d/(mx+mn);h=(mx===r?(g-b)/d+(g<b?6:0):mx===g?(b-r)/d+2:(r-g)/d+4)*60}
  return[Math.round(h),Math.round(s*100)];
}
const hslLum=(h,s,l)=>{s/=100;l/=100;const f=n=>{const k=(n+h/30)%12,v=l-s*Math.min(l,1-l)*Math.max(-1,Math.min(k-3,9-k,1));return v<=.04045?v/12.92:((v+.055)/1.055)**2.4};return .2126*f(0)+.7152*f(8)+.0722*f(4)};   // luminanza
// Dal colore scelto si ricavano le varianti per il tema scuro e per quello chiaro
function accentCss(hex,hex2){
  if(!HEX_RE.test(hex)&&!HEX_RE.test(hex2))return'';
  if(!HEX_RE.test(hex))hex='#7B61FF';
  const[h,s0]=hexToHsl(hex), s=Math.min(s0,90), h2=HEX_RE.test(hex2)?hexToHsl(hex2)[0]:(h+24)%360;
  const dark=`--accent:hsl(${h} ${s}% 70%);--accent-2:hsl(${h2} ${s}% 64%);--accent-soft:hsl(${h} ${s}% 70% / .16);`;
  // 84: colori scelti chiari (oro, verde, turchese, arancio): il colore resta quello, cambia solo il testo. Tema chiaro: scritte nel colore più scure fino al contrasto AA; sui pulsanti inchiostro scuro dove il bianco non si leggerebbe
  let fg=46;while(fg>16&&1.05/(hslLum(h,s,fg)+.05)<5.9)fg--;
  const lum=()=>Math.max(hslLum(h,s,54-dn),hslLum(h2,s,50-dn));let dn=0;const ink=lum()>.3?'#0B1433':'#fff';
  if(ink==='#fff')while(dn<8&&1.05/(lum()+.05)<4.55)dn++;   // rosso, rosa, grafite: fondo dei pulsanti più scuro di pochi punti, così il bianco arriva ad AA
  const light=`--accent:hsl(${h} ${s}% 46%);--accent-2:hsl(${h2} ${s}% 46%);--accent-soft:hsl(${h} ${s}% 46% / .11);--accent-fg:hsl(${h} ${s}% ${fg}%);--accent-text:var(--accent-fg);`;
  let sol=42;while(sol>14&&1.05/(hslLum(h,s,sol)+.05)<6.5)sol--;   // 85: riquadro del saldo «Pieno»: con oro, verde, turchese e arancio il bianco si leggeva poco, ora il fondo scende quanto serve
  const both=`--grad:linear-gradient(135deg,hsl(${h} ${s}% ${54-dn}%) 0%,hsl(${h2} ${s}% ${50-dn}%) 100%);--solid:hsl(${h} ${s}% ${sol}%);--accent-ink:${ink};`;
  return `:root{${dark}${both}}:root[data-theme="light"]{${light}}@media (prefers-color-scheme:light){:root:not([data-theme="dark"]){${light}}}`;
}
function applyTheme(){
  const H=document.documentElement, t=lpref('theme');
  if(t==='auto')delete H.dataset.theme;else H.dataset.theme=t==='black'?'dark':t;
  if(t==='black')H.dataset.black='1';else delete H.dataset.black;
  {const lt=lightUi();if(applyTheme.lt!==undefined&&applyTheme.lt!==lt)idxValid=false;applyTheme.lt=lt}   // tema cambiato: i grafici si ridisegnano coi colori giusti
  H.dataset.hero=pref('hero');H.dataset.radius=pref('radius');H.dataset.density=lpref('density');H.dataset.motion=lpref('motion');
  H.dataset.font=pref('font');H.dataset.bg=pref('bg');H.dataset.card=pref('card');H.dataset.nav=lpref('nav');
  if(pref('font')==='rounded'&&!document.getElementById('fontRounded')){const l=document.createElement('link');l.id='fontRounded';l.rel='stylesheet';l.href='https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800&display=swap';document.head.append(l)}
  try{
    // una sola volta: la Home riparte con l'ordine della nuova struttura (i riquadri nascosti si riattivano in "Personalizza la Home")
    if(!local.home2){const off=['kpiRow','chartCard','calRow','catCard','askCard','homeBud','homePie'];
      local.dash={order:['todayCard','quickAdd','sumReady','tipsCard','upCard','homeRecent','healthCard','nsCard','debtCard','accCard','dashGoals','homeBud','kpiRow','chartCard','calRow','catCard','askCard','homePie'],off,on:HOME_NEW_OFF.filter(k=>!off.includes(k))};
      local.home2=1;writeJSON(LOCAL_KEY,local)}
    // una sola volta (design «E»): «In arrivo» sale sopra «Da guardare», solo se erano ancora nell'ordine di partenza (un ordine scelto da te resta)
    if(!local.home3){const o=local.dash?.order;if(Array.isArray(o)){const i=o.indexOf('tipsCard');if(i>=0&&o[i+1]==='upCard'){o[i]='upCard';o[i+1]='tipsCard'}}
      local.home3=1;writeJSON(LOCAL_KEY,local)}
    renderLogo();placeAdd();applyDashLayout();setupFolds()}catch(err){logError(err,'logo / dashboard')}
  H.style.setProperty('--zoom',lpref('scale'));
  H.classList.toggle('zoomBig',+lpref('scale')>1.05);   // testo «Grande»/«Molto grande»: pannello + più compatto sul telefono (index.html)
  $('userStyle').textContent=accentCss(pref('accent'),pref('accent2'));
  // copia locale dell'aspetto condiviso: all'apertura si applica subito, senza lampi
  local.look={hero:pref('hero'),radius:pref('radius'),font:pref('font'),bg:pref('bg'),card:pref('card')};writeJSON(LOCAL_KEY,local);
  $('themeBtn').innerHTML=`<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${THEME_IC[t]}</svg>`;
  $('themeBtn').title='Tema: '+THEME_NAME[t]+' — clicca per cambiare';
  requestAnimationFrame(()=>{   // barra di stato: lo sfondo, o il cielo della scena (color(srgb …) in cifre 0-255)
    const sc=H.dataset.bg==='scene'&&document.querySelector('.scene .sSa'),c=sc&&getComputedStyle(sc.closest('.scene')).display!=='none'?getComputedStyle(sc).stopColor:getComputedStyle(document.body).backgroundColor,m=/^color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)/.exec(c);
    document.querySelector('meta[name=theme-color]').content=m?`rgb(${m.slice(1).map(v=>Math.round(v*255)).join(', ')})`:c});
}
// 84: html.atTop = pagina in cima: con lo sfondo «Immagine» la barra in alto è trasparente (sotto non scorre nulla)
if('IntersectionObserver'in window)new IntersectionObserver(e=>document.documentElement.classList.toggle('atTop',e.at(-1).isIntersecting)).observe($('topMark'));
function setOpt(opt,scope,v){
  if(scope==='local'){if(v===LOCAL_DEF[opt])delete local[opt];else local[opt]=v;writeJSON(LOCAL_KEY,local)}
  else{state.prefs[opt]=v;stamp('prefs',opt);persist()}
  applyTheme();renderLook();
}
function renderLook(){
  for(const g of document.querySelectorAll('[data-opt]')){
    const v=g.dataset.scope==='local'?lpref(g.dataset.opt):pref(g.dataset.opt);
    if(!g.hasAttribute('role')){g.setAttribute('role','group');const lb=g.closest('.setRow')?.querySelector('.setLbl>b')?.textContent;if(lb)g.setAttribute('aria-label',lb)}
    for(const b of g.querySelectorAll('button')){const on=b.dataset.v===v;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on))}
  }
  try{keyHints()}catch(err){logError(err,'scorciatoie')}
  const cur=pref('accent');
  $('accentSw').innerHTML=ACCENTS.map(([v,n,show])=>`<button class="sw${v===cur?' on':''}" style="--c:${show||v}" data-accent="${v}" title="${n}" aria-label="${n}"></button>`).join('')
    +`<label class="sw custom${cur&&!ACCENTS.some(a=>a[0]===cur)?' on':''}" title="Scegli un colore qualsiasi"><input type="color" id="accentPick" value="${cur||'#7b61ff'}" aria-label="Colore personalizzato"></label>`;
  const c2=pref('accent2');
  $('accent2Sw').innerHTML=`<button class="sw auto${c2?'':' on'}" data-accent2="" title="Automatico (vicino al colore principale)" aria-label="Automatico">A</button>`
    +ACCENTS.slice(1).map(([v,n])=>`<button class="sw${v===c2?' on':''}" style="--c:${v}" data-accent2="${v}" title="${n}" aria-label="${n}"></button>`).join('')
    +`<label class="sw custom${c2&&!ACCENTS.some(a=>a[0]===c2)?' on':''}" title="Scegli un colore qualsiasi"><input type="color" id="accent2Pick" value="${c2||'#4c8dff'}" aria-label="Secondo colore personalizzato"></label>`;
  const curP=PRESETS.find(x=>Object.entries(x.v).every(([k,v])=>pref(k)===v));
  $('presetList').innerHTML=PRESETS.map((x,i)=>`<button data-preset="${i}" class="${x===curP?'on':''}"><span class="pv" style="background:linear-gradient(135deg,${x.v.accent||'#7B61FF'},${x.v.accent2||'#4C8DFF'})"><i style="border-radius:${x.v.radius==='s'?2:x.v.radius==='l'?7:4}px"></i></span>${esc(x.name)}</button>`).join('');
  const lg=pref('logo');
  $('logoGrid').innerHTML=Object.entries(LOGOS).map(([k,x])=>`<button data-logo="${k}" class="${lg===k?'on':''}" aria-label="Logo ${esc(x.name)}"><span class="logo">${logoSvg(k)}</span>${esc(x.name)}</button>`).join('')
    +(pref('logoImg')?`<button data-logo="img" class="${lg==='img'?'on':''}"><span class="logo img"><img src="${pref('logoImg')}" alt=""></span>La tua immagine</button>`:'')
    +`<button data-logo="upload" class="up"><span class="logo">＋</span>${pref('logoImg')?'Cambia immagine':'Carica immagine'}</button>`;
  if(document.activeElement!==$('titleIn'))$('titleIn').value=pref('title');
  if(document.activeElement!==$('subIn'))$('subIn').value=pref('subtitle');
  $('startTab').innerHTML=TABS.filter(t=>t!=='dom').map(t=>`<option value="${t}"${lpref('start')===t?' selected':''}>${TAB_NAMES[t]}</option>`).join('');
  const L2=dashLayout();
  $('dashParts').innerHTML=L2.order.map((id,i)=>{const nm=(DASH_PARTS.find(x=>x[0]===id)||[])[1];const off=L2.off.includes(id),fixed=HOME_FIXED.includes(id);
    return`<div class="dp${off?' off':''}"><input type="checkbox" data-dp-show="${id}"${off?'':' checked'}${fixed?` disabled title="${id==='quickAdd'?'L\u2019aggiunta rapida':'Il riquadro con lo stipendio'} resta sempre visibile"`:''} aria-label="Mostra ${esc(nm)}"><span>${esc(nm)}</span><button class="small" data-dp-up="${id}"${i?'':' disabled'} aria-label="Sposta su ${esc(nm)}">↑</button><button class="small" data-dp-down="${id}"${i<L2.order.length-1?'':' disabled'} aria-label="Sposta giù ${esc(nm)}">↓</button></div>`}).join('');
}
on('themeBtn','click',()=>{
  const order=['auto','light','dark','black'];setOpt('theme','local',order[(order.indexOf(lpref('theme'))+1)%4]);
  toast('Tema '+THEME_NAME[lpref('theme')]);
});
// Scheda Aspetto
on('lookCard','click',ev=>{
  const b=ev.target.closest('button');if(!b)return;
  if(b.dataset.accent!=null){setOpt('accent','sync',b.dataset.accent);return}
  if(b.dataset.accent2!=null){setOpt('accent2','sync',b.dataset.accent2);return}
  if(b.dataset.preset!=null){applyPreset(PRESETS[+b.dataset.preset]);return}
  if(b.dataset.logo){if(b.dataset.logo==='upload')$('logoFile').click();else setOpt('logo','sync',b.dataset.logo);return}
  const dp=b.dataset.dpUp||b.dataset.dpDown;
  if(dp){const L2=dashLayout(),i=L2.order.indexOf(dp),j=b.dataset.dpUp?i-1:i+1;if(j<0||j>=L2.order.length)return;[L2.order[i],L2.order[j]]=[L2.order[j],L2.order[i]];saveDash(L2);
    requestAnimationFrame(()=>$('dashParts').querySelector(`[data-dp-${b.dataset.dpUp?'up':'down'}="${dp}"]`)?.focus());return}
  const g=b.closest('[data-opt]');if(g&&b.dataset.v){setOpt(g.dataset.opt,g.dataset.scope,b.dataset.v);if(g.dataset.opt==='keys'&&b.dataset.v==='on')toast('Scorciatoie attive: premi ? per l’elenco')}
});
on('storageCard','click',ev=>{
  const b=ev.target.closest('button');const g=b?.closest('[data-opt]');
  if(g&&b.dataset.v){setOpt(g.dataset.opt,g.dataset.scope,b.dataset.v);renderStorage()}
});
on('lookCard','change',ev=>{
  const t=ev.target;
  if(t.id==='accentPick')setOpt('accent','sync',t.value.toUpperCase());
  else if(t.id==='accent2Pick')setOpt('accent2','sync',t.value.toUpperCase());
  else if(t.id==='startTab')setOpt('start','local',t.value);
  else if(t.dataset.dpShow){const L2=dashLayout();L2.off=t.checked?L2.off.filter(x=>x!==t.dataset.dpShow):[...L2.off,t.dataset.dpShow];saveDash(L2)}
  else if(t.id==='titleIn'||t.id==='subIn'){const k=t.id==='titleIn'?'title':'subtitle',v=t.value.replace(/\s+/g,' ').trim().slice(0,k==='title'?24:40);if(v!==pref(k)){if(v)state.prefs[k]=v;else delete state.prefs[k];stamp('prefs',k);persist();applyTheme()}}
});
$('nsCard').querySelector('details').addEventListener('toggle',()=>renderNsCats());
on('nsCard','change',ev=>{const t=ev.target;
  if(t.id==='nsGoal'){state.prefs.nsGoal=+t.value;stamp('prefs','nsGoal');save();return}
  if(t.dataset.need!=null){const n=needSet(),was=[...n];t.checked?n.add(t.dataset.need):n.delete(t.dataset.need);prefSet('needCats',[...n].filter(c=>state.cats.includes(c)).sort(),was);save()}
});
on('lookCard','input',ev=>{if(ev.target.id==='titleIn'||ev.target.id==='subIn'){const k=ev.target.id==='titleIn'?'title':'subtitle';state.prefs[k]=ev.target.value.slice(0,k==='title'?24:40);renderLogo()}});
on('logoFile','change',async()=>{
  const f=$('logoFile').files[0];$('logoFile').value='';if(!f)return;
  try{
    const src=typeof createImageBitmap==='function'?await createImageBitmap(f):await loadImage(f);
    const W=src.width||src.naturalWidth,Hh=src.height||src.naturalHeight,side=Math.min(W,Hh),c=document.createElement('canvas');c.width=c.height=192;
    c.getContext('2d').drawImage(src,(W-side)/2,(Hh-side)/2,side,side,0,0,192,192);
    let data=c.toDataURL('image/webp',.9);if(!data.startsWith('data:image/webp'))data=c.toDataURL('image/jpeg',.9);
    if(!PREF_OK.logoImg(data))throw new Error('immagine troppo grande');
    state.prefs.logoImg=data;stamp('prefs','logoImg');state.prefs.logo='img';stamp('prefs','logo');persist();applyTheme();renderLook();toast('Logo aggiornato');
  }catch(err){toast('Non riesco a usare questa immagine: '+(err.message||err))}
});
on('lookReset','click',()=>{
  if(!confirm('Ripristinare l\u2019aspetto predefinito? (colori, logo, nome, caratteri, tema e Home; l\u2019immagine caricata come logo resta disponibile)'))return;
  for(const k of Object.keys(LOCAL_DEF))delete local[k];writeJSON(LOCAL_KEY,local);
  for(const k of['accent','hero','radius','icons','accent2','bg','card','font','logo','title','subtitle']){if(k in PREF_OLD)state.prefs[k]=PREF_DEF[k];else delete state.prefs[k];stamp('prefs',k)}
  delete local.dash;writeJSON(LOCAL_KEY,local);
  persist();applyTheme();renderLook();render();toast('Aspetto predefinito ripristinato');
});
// Stile di una categoria
const STYLE_EMOJI=['🏠','💡','🛒','☕','🍽️','⛽','🚗','🛣️','🧳','💊','🏋️','🐾','👕','🎬','📺','🎁','📚','🛡️','🧾','✨','📌','💼','👶','🎮','✈️','🍷','💇','🔧','📱','🌱'];
const STYLE_COLORS=['#7B61FF','#4C8DFF','#06B6D4','#10B981','#84CC16','#EAB308','#F97316','#EF4444','#EC4899','#A855F7','#64748B','#A16207'];
let styleCat=null, styleDraft=null;
function openStyleDialog(name){
  styleCat=name;const st=state.catStyle[name]||{};styleDraft={c:st.c||'',i:st.i||''};
  $('styleName').textContent=name;$('styleIcon').value=styleDraft.i;
  $('emojiGrid').innerHTML=STYLE_EMOJI.map(e=>`<button data-emo="${e}" aria-label="Simbolo ${e}">${e}</button>`).join('');
  $('styleGroupWrap').hidden=!hasGroups();
  $('styleGroup').innerHTML=sortedGroups().map(g=>`<option value="${esc(g.id)}"${state.catGroup[name]===g.id?' selected':''}>${esc((g.icon?g.icon+' ':'')+g.name)}</option>`).join('')+`<option value=""${grpOf(name)?'':' selected'}">Nessuno (Altre categorie)</option>`;
  drawStyle();$('styleDlg').showModal();
}
function drawStyle(){
  const auto={...state.catStyle};delete auto[styleCat];
  const saved=state.catStyle;state.catStyle={...auto,[styleCat]:styleDraft};
  $('stylePrev').style.setProperty('--c',catColor(styleCat));$('stylePrev').textContent=catIcon(styleCat);
  $('styleColors').innerHTML=STYLE_COLORS.map(c=>`<button class="sw${styleDraft.c===c?' on':''}" style="--c:${c}" data-col="${c}" aria-label="Colore ${c}"></button>`).join('')
    +`<label class="sw custom${styleDraft.c&&!STYLE_COLORS.includes(styleDraft.c)?' on':''}" title="Colore personalizzato"><input type="color" id="styleColorPick" value="${styleDraft.c||'#7b61ff'}" aria-label="Colore personalizzato"></label>`;
  state.catStyle=saved;
}
on('styleDlg','click',ev=>{
  if(ev.target===$('styleDlg')){$('styleDlg').close();return}
  const b=ev.target.closest('button');if(!b)return;
  if(b.dataset.emo){styleDraft.i=b.dataset.emo;$('styleIcon').value=b.dataset.emo;drawStyle()}
  else if(b.dataset.col){styleDraft.c=b.dataset.col;drawStyle()}
});
on('styleDlg','change',ev=>{if(ev.target.id==='styleColorPick'){styleDraft.c=ev.target.value.toUpperCase();drawStyle()}});
on('styleIcon','input',()=>{styleDraft.i=$('styleIcon').value.trim();drawStyle()});
on('styleReset','click',()=>{styleDraft={c:'',i:''};$('styleIcon').value='';drawStyle()});
on('styleCancel','click',()=>$('styleDlg').close());
on('styleOk','click',()=>{
  if(styleDraft.c||styleDraft.i)state.catStyle[styleCat]={...styleDraft};else delete state.catStyle[styleCat];
  stamp('catStyle',styleCat);$('styleDlg').close();save();toast('Categoria aggiornata');
});
matchMedia('(prefers-color-scheme: light)').addEventListener?.('change',()=>{if(state)applyTheme()});

// ---------- Categorie: eventi ----------
on('btnNewCat','click',()=>{const c=addCategory($('newCat').value);if(c){$('newCat').value='';if(hasGroups()&&$('newCatGroup').value){setCatGroup(c,$('newCatGroup').value);save()}}});
on('newCat','keydown',ev=>{if(ev.key==='Enter'){ev.preventDefault();$('btnNewCat').click()}});
on('budgetList','click',ev=>{
  const b=ev.target.closest('button');if(!b)return;
  if(b.dataset.catStyle!=null)openStyleDialog(b.dataset.catStyle);
  else if(b.dataset.catRen!=null)openCatDialog('ren',b.dataset.catRen);
  else if(b.dataset.catDel!=null)openCatDialog('del',b.dataset.catDel);
  else if(b.dataset.carry!=null)openCarry(b.dataset.carry);
});
// 75 · finestra del riporto: spento / solo avanzo / avanzo e sforamento, con il limite in mesi di budget (azzeramento a gennaio)
async function openCarry(id){
  const g=id.startsWith('g:')?state.groups.find(x=>String(x.id)===id.slice(2)):null,name=g?g.name:id.slice(2),base=g?g.budget:state.budgets[id.slice(2)];
  if(!(base>0))return toast('Prima scrivi il budget mensile');
  const r=carryRule(id),cap=r?r.cap:3,cv=r?carryOf(id,base):0;
  const v=await choose('Riporto del budget · '+name,`<p>Quello che non usi in un mese passa al mese dopo: utile per bollette, spese che arrivano ogni due mesi o mesi che variano.</p>
    <p><b>Solo avanzo</b>: l'avanzo si aggiunge al budget del mese dopo; se superi, il mese dopo riparte dal budget pieno.<br><b>Avanzo e sforamento</b>: anche quello che superi passa al mese dopo, che avrà meno.</p>
    <label class="f">Al massimo<select id="carryCap">${[1,2,3,4,6,12].map(n=>`<option value="${n}"${n===cap?' selected':''}>${n} ${n===1?'mese':'mesi'} di budget (${euro(n*base)})</option>`).join('')}</select></label>
    <p class="muted small">Si riparte da zero ogni gennaio e dal mese in cui lo attivi.${r?` Ora: ${cv>0?'+':cv<0?'−':''}${euro(Math.abs(cv))} di riporto.`:''}</p>`,
    [{label:'Solo avanzo',v:'a',primary:!r||r.m==='a'},{label:'Avanzo e sforamento',v:'as',primary:r?.m==='as'},...(r?[{label:'Spegni il riporto',v:'off'}]:[]),{label:'Annulla',v:''}]);
  if(!v)return;
  const o={...(state.prefs.carry||{})};
  if(v==='off'){delete o[id];toast('Riporto spento per '+name)}
  else{const n=Math.max(1,Math.min(12,parseInt($('carryCap')?.value,10)||3));// dal mese in corso se lo attivi ora (niente riporto «inventato» dai mesi prima); cambiando modo o limite resta il mese di prima
    o[id]={m:v,cap:n,from:r?r.from:todayStr().slice(0,7)};
    toast(`Riporto acceso per ${name}: ${v==='a'?'solo avanzo':'avanzo e sforamento'}, al massimo ${n} ${n===1?'mese':'mesi'} di budget`)}
  prefSet('carry',o);save();render();
}
on('catOk','click',confirmCatDialog);
on('catCancel','click',()=>$('catDlg').close());
on('catName','keydown',ev=>{if(ev.key==='Enter'){ev.preventDefault();confirmCatDialog()}});
on('catDlg','click',ev=>{if(ev.target===$('catDlg'))$('catDlg').close()});
// Pulsante "+" (telefono): porta all'aggiunta rapida
on('fab','click',()=>openAdd());




// ---------- Blocco dell'app (PIN e impronta / Face ID) ----------
/* Il PIN non viene salvato: si conserva solo una sua impronta (PBKDF2 con sale). L'impronta digitale / Face ID usa
   l'autenticazione del dispositivo (WebAuthn): l'app non vede né conserva dati biometrici. */
const LK={mode:'',pin:'',first:'',locked:false,hiddenAt:0,onDone:null,lastAct:Date.now()};
const lockBc=typeof BroadcastChannel!=='undefined'?new BroadcastChannel('bf-lock'+PSUF):null;
const lockOn=()=>!!local.lock?.hash;
const b64e=buf=>btoa(String.fromCharCode(...new Uint8Array(buf)));
const b64d=t=>Uint8Array.from(atob(t),c=>c.charCodeAt(0));
async function pinHash(pin,salt){
  const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(pin),'PBKDF2',false,['deriveBits']);
  return b64e(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:b64d(salt),iterations:150000},k,256));
}
async function bioAvailable(){
  try{return!!(window.PublicKeyCredential&&isSecureContext&&/^https?:$/.test(location.protocol)&&await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())}catch{return false}
}
async function bioEnroll(){
  const cred=await navigator.credentials.create({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),rp:{name:'Budget Flow'},
    user:{id:crypto.getRandomValues(new Uint8Array(16)),name:'budget-flow-'+PROFILE.id,displayName:'Budget Flow · '+PROFILE.name},
    pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],
    authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required',residentKey:'discouraged'},timeout:60000,attestation:'none'}});
  return b64e(cred.rawId);
}
async function bioCheck(){
  const a=await navigator.credentials.get({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),
    allowCredentials:[{type:'public-key',id:b64d(local.lock.bio),transports:['internal','hybrid']}],userVerification:'required',timeout:60000}});
  const flags=new Uint8Array(a.response.authenticatorData)[32];
  if(!(flags&4))throw new Error('verifica non riuscita');   // il dispositivo deve aver verificato la persona
  return true;
}
const saveLocal=()=>writeJSON(LOCAL_KEY,local);
function setInert(on){
  for(const el of document.body.children)if(el.id!=='lockScr'&&el.id!=='toast'&&el.tagName!=='SCRIPT')el.inert=on;
  document.documentElement.classList.toggle('lockedApp',on);
}
function lockUI(){
  const L=LK,set=L.mode==='set1'||L.mode==='set2',len=set?6:(local.lock?.len||4);
  $('lockProf').textContent=profiles.list.length>1?'Profilo: '+PROFILE.name:'';
  $('lockTitle').textContent={unlock:'Inserisci il PIN',verify:'Inserisci il PIN attuale',set1:'Scegli un PIN (da 4 a 6 cifre)',set2:'Ripeti il PIN'}[L.mode];
  $('lockDots').innerHTML=Array.from({length:set?Math.max(4,L.pin.length):len},(_,i)=>`<i class="${i<L.pin.length?'on':''}"></i>`).join('');
  {const n=L.pin.length,sr=$('lockSr');if(sr)sr.textContent=n?`${n} ${n===1?'cifra inserita':'cifre inserite'}`:'';}   // R6: i pallini sono solo grafici, il lettore di schermo sente quante cifre hai scritto
  const left=$('lockLeft');
  if(set){left.textContent='OK';left.className='fn ok';left.disabled=L.pin.length<4;left.setAttribute('aria-label','Conferma')}
  else{left.innerHTML=local.lock?.bio&&L.mode==='unlock'?'<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4"/><path d="M14 13.12c0 2.38 0 6.38-1 8.88"/><path d="M17.29 21.02c.12-.6.43-2.3.5-3.02"/><path d="M2 12a10 10 0 0 1 18-6"/><path d="M2 16h.01"/><path d="M21.8 16c.2-2 .131-5.354 0-6"/><path d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2"/><path d="M8.65 22c.21-.66.45-1.32.57-2"/><path d="M9 6.8a6 6 0 0 1 9 5.2v2"/></svg>':'';
    left.className='fn';left.disabled=!(local.lock?.bio&&L.mode==='unlock');left.setAttribute('aria-label','Impronta o Face ID')}
  $('lockSwitch').hidden=!(L.mode==='unlock'&&profiles.list.length>1);
  $('lockForgot').hidden=L.mode!=='unlock';
  $('lockCancel').hidden=L.mode==='unlock';
  $('lockProfiles').hidden=true;
}
function lockMsg(t,info){$('lockMsg').textContent=t||'';$('lockMsg').classList.toggle('info',!!info)}
function openLock(mode,onDone){
  Object.assign(LK,{mode,pin:'',first:'',onDone:onDone||null});
  if(mode==='unlock'){LK.locked=true;BF_LOCKED=true;document.querySelectorAll('dialog[open]').forEach(d=>d.close());try{document.activeElement?.blur()}catch{}lksOn()}
  setInert(true);$('lockScr').hidden=false;document.documentElement.classList.remove('lockPending');
  lockUI();lockMsg(mode==='unlock'?waitMsg():'',true);
  {const ls=$('lockScr');ls.tabIndex=-1;try{ls.focus({preventScroll:true})}catch{}}   // R6: il fuoco entra nella schermata del PIN (prima restava su un pulsante dietro, irraggiungibile): il lettore di schermo legge «Inserisci il PIN»
  if(mode==='unlock'&&local.lock?.bio&&!(local.lock.until>Date.now()))setTimeout(tryBio,250);
}
function closeLock(){
  const was=LK.locked;
  $('lockScr').hidden=true;LK.locked=false;LK.mode='';LK.pin='';setInert(false);lockMsg('');
  if(was||LKS.on)lksOff();
}
/* S1 · Con l'app bloccata nella pagina non resta nessun importo, nota o nome dei tuoi dati: prima il contenuto era solo
   nascosto dietro la schermata del PIN (si poteva leggere con la modalità lettura, la traduzione, gli strumenti del browser).
   Bloccando si svuotano testi, etichette, campi e foto (e si ricordano); allo sblocco si rimettono e si ridisegna.
   Mentre è bloccata: niente disegni (render), niente finestre (si aprono allo sblocco), gli indirizzi aspettano. */
const LKS={on:false,txt:new Map(),att:new Map(),val:new Map(),mo:null,queue:[],wait:[],later:false,hash:false,link:''};
const LKS_ATT=['aria-label','title','alt','aria-valuetext','aria-valuenow','aria-description','value','src','href','data-tip','data-tot','data-v','data-q','data-tag','data-sugg'];   // attributi che possono contenere importi, note o etichette
const lksSkip=el=>el.id==='lockScr'||el.id==='boot'||el.tagName==='SCRIPT'||el.tagName==='STYLE';
function lksEl(el){
  if(el.tagName==='INPUT'||el.tagName==='TEXTAREA'){
    if(!/^(checkbox|radio|hidden|button|submit|reset|file|color|range)$/.test(el.type)&&el.value!==''){if(!LKS.val.has(el))LKS.val.set(el,el.value);try{el.value=''}catch{}}}
  for(const a of LKS_ATT){const v=el.getAttribute(a);if(v==null||v==='')continue;
    if((a==='src'||a==='href')&&!/^(data|blob):/i.test(v))continue;   // solo foto e file dei dati, non le icone dell'app
    let m=LKS.att.get(el);if(!m)LKS.att.set(el,m={});if(!(a in m))m[a]=v;
    if(a==='src'||a==='href')el.removeAttribute(a);else el.setAttribute(a,'')}
}
function lksScrub(root){
  if(root.nodeType===3){if(root.data.trim()){LKS.txt.set(root,root.data);root.data=''}return}
  if(root.nodeType!==1||lksSkip(root))return;
  const w=document.createTreeWalker(root,5);let n=root;
  while(n){if(n.nodeType===3){if(n.data.trim()){LKS.txt.set(n,n.data);n.data=''}}else lksEl(n);n=w.nextNode()}
}
function lksOn(){
  if(LKS.on)return;LKS.on=true;
  const roots=[...document.body.children].filter(el=>!lksSkip(el));
  for(const r of roots)lksScrub(r);
  LKS.mo=new MutationObserver(recs=>{
    for(const r of recs){
      if(r.type==='childList'){for(const n of r.addedNodes)if(r.target!==document.body||n.nodeType!==1||!lksSkip(n))lksScrub(n)}
      else if(r.type==='characterData'){if(r.target.data.trim()){LKS.txt.set(r.target,r.target.data);r.target.data=''}}
      else if(r.type==='attributes'&&r.target.nodeType===1&&!lksSkip(r.target)){const m=LKS.att.get(r.target);if(m)delete m[r.attributeName];lksEl(r.target)}
    }
    LKS.mo.takeRecords();   // i cambi fatti qui sopra non vanno riletti
  });
  LKS.mo.observe(document.body,{childList:true});
  for(const r of roots)LKS.mo.observe(r,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:LKS_ATT});
}
function lksOff(){
  if(!LKS.on)return;
  for(const r of LKS.mo.takeRecords())if(r.type==='characterData')LKS.txt.delete(r.target);   // cambiati dopo l'ultimo controllo: il testo nuovo vince
  LKS.mo.disconnect();LKS.mo=null;LKS.on=false;BF_LOCKED=false;
  for(const[n,v]of LKS.txt)if(n.data==='')n.data=v;
  for(const[el,m]of LKS.att)for(const a in m)if(!el.getAttribute(a))el.setAttribute(a,m[a]);
  for(const[el,v]of LKS.val)if(el.value==='')try{el.value=v}catch{}
  LKS.txt.clear();LKS.att.clear();LKS.val.clear();
  const q=LKS.queue.splice(0),w=LKS.wait.splice(0);
  for(const r of w)r();   // avvio rimandato allo sblocco
  if(state&&(LKS.later||!w.length)){LKS.later=false;try{render()}catch(err){logError(err,'sblocco')}}
  if(LKS.hash){LKS.hash=false;setTimeout(()=>window.dispatchEvent(new HashChangeEvent('hashchange')),0)}
  if(LKS.link){const h=LKS.link;LKS.link='';setTimeout(()=>{if(state&&!BF_LOCKED)takeLinkFromUrl(h)},0)}   // giudice 73: link di collegamento arrivato con l'app bloccata
  for(const[d,k]of q)if(d.isConnected&&!d.open)try{HTMLDialogElement.prototype[k].call(d)}catch{}
}
// finestre aperte dal codice mentre l'app è bloccata (guida, avvisi, importazioni): aspettano lo sblocco invece di comparire sopra il PIN
if(typeof HTMLDialogElement!=='undefined'){const P=HTMLDialogElement.prototype;for(const k of['showModal','show']){const f=P[k];
  P[k]=function(){if(BF_LOCKED&&!this.closest('#lockScr')){if(!LKS.queue.some(([d])=>d===this))LKS.queue.push([this,k]);return}return f.apply(this,arguments)}}}
/* R6 · Tasto Indietro del telefono (o del browser) con una finestra aperta: chiude la finestra, come Esc.
   Prima dalla Home si usciva dall'app (perdendo quello che stavi scrivendo nella finestra) e dalle altre schede si cambiava
   scheda lasciando la finestra aperta sopra. Ogni finestra aperta aggiunge un passo alla cronologia (stesso indirizzo);
   chiusa in altro modo (✕, Salva, Esc) il passo si toglie da solo. Una finestra che rifiuta Esc (evento «cancel») resta aperta. */
const DLGH={skip:0};
const dlgLive=except=>Math.max(0,...[...document.querySelectorAll('dialog[open]')].filter(d=>d!==except).map(d=>d._dlgLv||0));
function dlgSync(){clearTimeout(dlgSync.t);dlgSync.t=setTimeout(()=>{if(DLGH.leaving)return;const top=history.state?.dlg||0,live=dlgLive();
  if(top>live){DLGH.skip++;try{history.go(live-top)}catch{DLGH.skip--}}},0)}
if(typeof HTMLDialogElement!=='undefined'){const P=HTMLDialogElement.prototype,f=P.showModal;
  P.showModal=function(){const was=this.open,r=f.apply(this,arguments);
    if(!was&&this.open&&!this._dlgLv){const top=history.state?.dlg||0,live=dlgLive(this),lv=live+1;this._dlgLv=lv;
      if(top<lv)try{history.pushState({...(history.state||{}),dlg:lv},'',location.href)}catch{}   // passo nuovo; se c'è già (finestra appena chiusa e sostituita da questa) si riusa
      else dlgSync();
      // 81: in fase di cattura, prima di chi riapre subito la stessa finestra alla chiusura (spesa annuale con un errore o più spese in fila):
      // prima la finestra riaperta restava senza passo e Indietro cambiava scheda (o usciva dall'app) lasciandola aperta
      this.addEventListener('close',()=>{this._dlgLv=0;dlgSync()},{once:true,capture:true})}
    if(this.open)toastTop();
    return r}}
// giudice 74: se la pagina si sta ricaricando (cambio profilo, aggiornamento, ricarica) il passo non si toglie: un «history.go»
// partito in quel momento può annullare la ricarica
window.addEventListener('beforeunload',()=>{DLGH.leaving=1});window.addEventListener('pageshow',()=>{DLGH.leaving=0});
window.addEventListener('popstate',()=>{if(DLGH.skip){DLGH.skip--;
    // 84: scheda cambiata mentre si toglieva il passo della finestra appena chiusa: resta quella scelta (prima si tornava alla scheda di prima)
    if(state&&!BF_LOCKED&&DLGH.tab&&DLGH.tab!==location.hash&&!/^#\/(collega|c)\//.test(location.hash)){if((hashTab()||'dash')==='dash')history.pushState({t:1},'',DLGH.tab);else history.replaceState(null,'',DLGH.tab)}DLGH.tab='';return}
  const lv=history.state?.dlg||0;
  for(const d of [...document.querySelectorAll('dialog[open]')].filter(d=>d._dlgLv>lv).sort((a,b)=>b._dlgLv-a._dlgLv)){
    const ev=new Event('cancel',{cancelable:true});d.dispatchEvent(ev);
    if(ev.defaultPrevented&&d.open){try{history.pushState({...(history.state||{}),dlg:d._dlgLv},'',location.href)}catch{}break}
    d.close()}});
const whenUnlocked=()=>BF_LOCKED?new Promise(r=>LKS.wait.push(r)):Promise.resolve();
const waitMsg=()=>local.lock?.until>Date.now()?`Troppi tentativi: riprova tra ${Math.ceil((local.lock.until-Date.now())/1000)} secondi`:'';
async function tryBio(){
  if(LK.mode!=='unlock'||!local.lock?.bio)return;
  try{await bioCheck();local.lock.fails=0;saveLocal();closeLock();toast('Sbloccato')}
  catch(err){if(err?.name!=='NotAllowedError'&&err?.name!=='AbortError')lockMsg('Impronta / Face ID non disponibile: usa il PIN');else lockMsg('Tocca il simbolo dell’impronta per riprovare, oppure usa il PIN',true)}
}
async function lockKey(k){
  const L=LK,set=L.mode==='set1'||L.mode==='set2';
  if(!set&&lockGone())return;
  if(k==='B'){L.pin=L.pin.slice(0,-1);lockUI();return}
  if(k==='L'){if(set){if(L.pin.length>=4)await lockSubmit()}else tryBio();return}
  if(!/^\d$/.test(k))return;
  if(L.mode==='unlock'){lockSyncFails();if(local.lock.until>Date.now()){lockMsg(waitMsg());return}}
  if(L.pin.length>=(set?6:local.lock.len||8))return;
  L.pin+=k;lockUI();lockMsg('');
  if(!set&&L.pin.length===(local.lock.len||4))await lockSubmit();
}
async function lockSubmit(){
  const L=LK,pin=L.pin;
  if(L.mode==='set1'){L.first=pin;L.pin='';L.mode='set2';lockUI();lockMsg('');return}
  if(L.mode==='set2'){
    if(pin!==L.first){L.mode='set1';L.pin='';L.first='';lockUI();shake();lockMsg('I due PIN non coincidono: riprova');return}
    const salt=b64e(crypto.getRandomValues(new Uint8Array(16)));
    local.lock={...(local.lock||{}),hash:await pinHash(pin,salt),salt,len:pin.length,fails:0,until:0,timeout:local.lock?.timeout??1};
    saveLocal();const done=L.onDone;closeLock();renderSecurity();toast('PIN impostato');done?.();return;
  }
  // unlock / verify
  if(lockGone())return;
  lockSyncFails();
  if(local.lock.until>Date.now()){L.pin='';lockUI();lockMsg(waitMsg());return}
  const ok=await pinHash(pin,local.lock.salt)===local.lock.hash;
  lockSyncFails();
  if(ok){local.lock.fails=0;local.lock.until=0;saveLocal();const done=L.onDone;closeLock();done?.();return}
  local.lock.fails=(local.lock.fails||0)+1;
  if(local.lock.fails>=5)local.lock.until=Date.now()+Math.min(15*60e3,30e3*2**(local.lock.fails-5));
  saveLocal();L.pin='';lockUI();shake();
  lockMsg(local.lock.until>Date.now()?waitMsg():`PIN sbagliato${local.lock.fails>=3?` (tentativo ${local.lock.fails})`:''}`);
}
/* R7: PIN disattivato da un'altra scheda mentre questa era bloccata (o in «verifica»): prima ogni cifra dava
   «Cannot read properties of undefined (reading 'until')» e la schermata restava ferma. Senza PIN non c'è nulla da
   verificare: si chiude il blocco (chi l'ha disattivato conosceva il PIN) e non si esegue l'azione in attesa. */
function lockGone(){if(local.lock?.hash)return false;closeLock();try{renderSecurity()}catch{}return true}
// S1: i tentativi sbagliati valgono per tutte le schede aperte (si rilegge il conteggio salvato prima di decidere)
function lockSyncFails(){
  const st=readJSON(LOCAL_KEY)?.lock;
  if(st&&local.lock&&st.hash===local.lock.hash){local.lock.fails=Math.max(local.lock.fails||0,st.fails||0);local.lock.until=Math.max(local.lock.until||0,st.until||0)}
}
function shake(){const d=$('lockDots');d.classList.remove('shake');void d.offsetWidth;d.classList.add('shake');navigator.vibrate?.(120)}
// Cancella i dati di un profilo su questo dispositivo (PIN dimenticato o profilo eliminato)
async function wipeProfile(id){
  const suf=id==='p0'?'':'_'+id;
  for(const k of['budget_flow_download_ok_v1','budget_flow_sync_v1','budget_flow_local_v1'])
    for(const kk of[k+suf,k+suf+'_pending'])try{localStorage.removeItem(kk)}catch{}
  {const pf='budget_flow_download_ok_v1'+suf+'_pending_',ks=[];try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k?.startsWith(pf))ks.push(k)}}catch{}for(const k of ks)try{localStorage.removeItem(k)}catch{}}
  await new Promise(res=>{try{const r=indexedDB.deleteDatabase('budget_flow'+suf);r.onsuccess=r.onerror=r.onblocked=()=>res()}catch{res()}});
}
const reloadTo=tab=>{history.replaceState(null,'','#/'+tab);location.reload()};
function switchProfile(id){
  try{emergencySave()}catch{}
  profiles.cur=id;writeJSON(PROF_KEY,profiles);
  setTimeout(()=>reloadTo('dash'),60);
}
(()=>{
  $('lockPad').addEventListener('click',ev=>{const b=ev.target.closest('button');if(b&&!b.disabled)lockKey(b.dataset.k)});
  document.addEventListener('keydown',ev=>{
    if($('lockScr').hidden)return;
    if(/^\d$/.test(ev.key))lockKey(ev.key);else if(ev.key==='Backspace')lockKey('B');else if(ev.key==='Enter')lockKey('L');else return;
    ev.preventDefault();ev.stopImmediatePropagation();
  },true);
  $('lockCancel').addEventListener('click',()=>{closeLock();renderSecurity()});
  $('lockSwitch').addEventListener('click',()=>{
    const box=$('lockProfiles');box.hidden=!box.hidden;
    box.innerHTML=profiles.list.filter(x=>x.id!==PROFILE.id).map(x=>`<button data-prof="${x.id}">${avatar(x.name,catColor(x.name),'sm')}${esc(x.name)}</button>`).join('');
  });
  $('lockProfiles').addEventListener('click',ev=>{const b=ev.target.closest('[data-prof]');if(b)switchProfile(b.dataset.prof)});
  $('lockForgot').addEventListener('click',async()=>{
    const synced=!!sync;
    if(!confirm('Per sicurezza il PIN non si può recuperare.\n\nL’unico modo per rientrare è CANCELLARE i dati di '+(profiles.list.length>1?'questo profilo':'Budget Flow')+' su questo dispositivo.\n\n'
      +(synced?'La sincronizzazione è attiva: dopo potrai recuperare tutto ricollegandoti con il token GitHub e la passphrase.':'⚠ La sincronizzazione NON è attiva: le spese salvate solo qui andranno perse (a meno che tu non abbia un file di backup).')+'\n\nVuoi cancellare e ricominciare?'))return;
    if(!synced&&!confirm('Ultima conferma: cancellare definitivamente i dati di questo dispositivo?'))return;
    await wipeProfile(PROFILE.id);reloadTo('dati');
  });
  // Uscendo dall'app il contenuto viene coperto subito (così non compare nell'elenco delle app recenti);
  // al ritorno chiede il PIN se è passato il tempo scelto
  document.addEventListener('visibilitychange',()=>{
    if(!lockOn())return;
    if(document.visibilityState==='hidden'){
      if(LK.locked)return;LK.hiddenAt=Date.now();
      if(LK.mode)closeLock();
      if(+local.lock.timeout===0)openLock('unlock');else document.documentElement.classList.add('lockPending');
    }else if(!LK.locked){
      document.documentElement.classList.remove('lockPending');
      if(LK.hiddenAt&&Date.now()-LK.hiddenAt>=(+local.lock.timeout||0)*60e3)openLock('unlock');
    }
  });
  $('lockTop').addEventListener('click',()=>{openLock('unlock');try{lockBc?.postMessage('lock')}catch{}});
  $('lockNow').addEventListener('click',()=>{openLock('unlock');try{lockBc?.postMessage('lock')}catch{}});   // S1: si bloccano anche le altre schede aperte
  lockBc?.addEventListener('message',ev=>{if(ev.data==='lock'&&lockOn()&&!LK.locked)openLock('unlock')});
  // S1: blocco anche se l'app resta aperta e nessuno la tocca (PC lasciato acceso): dopo il tempo scelto, almeno 5 minuti
  for(const t of['pointerdown','keydown','wheel','touchstart'])addEventListener(t,()=>{LK.lastAct=Date.now()},{capture:true,passive:true});
  setInterval(()=>{if(!lockOn()||LK.locked||LK.mode||document.visibilityState!=='visible'||!LK.lastAct)return;
    if(Date.now()-LK.lastAct>=Math.max(5,+local.lock.timeout||0)*60e3)openLock('unlock')},15e3);
  $('lockSet').addEventListener('click',()=>openLock('set1'));
  $('lockChange').addEventListener('click',()=>openLock('verify',()=>openLock('set1')));
  $('lockOffBtn').addEventListener('click',()=>openLock('verify',()=>{local.lock=null;saveLocal();renderSecurity();toast('Blocco disattivato')}));
  $('lockTimeout').addEventListener('change',ev=>{local.lock.timeout=+ev.target.value;saveLocal();toast('Impostazione salvata')});
  $('lockBio').addEventListener('change',async ev=>{
    if(ev.target.checked){
      try{local.lock.bio=await bioEnroll();saveLocal();toast('Impronta / Face ID attivati')}
      catch(err){ev.target.checked=false;toast(err?.name==='NotAllowedError'?'Operazione annullata':'Impronta / Face ID non disponibili su questo dispositivo')}
    }else{delete local.lock.bio;saveLocal();toast('Sblocco con impronta disattivato')}
  });
  // Profili
  $('profBadge').addEventListener('click',()=>{show('dati');setTimeout(()=>$('secCard').scrollIntoView({block:'start',behavior:SMOOTH()}),50)});
  $('profNew').addEventListener('click',()=>{
    const name=(prompt('Nome del nuovo profilo (es. Sara):')||'').replace(/\s+/g,' ').trim().slice(0,30);if(!name)return;
    if(profiles.list.some(x=>x.name.toLowerCase()===name.toLowerCase()))return toast('Esiste già un profilo con questo nome');
    const id='p'+Date.now().toString(36);profiles.list.push({id,name});writeJSON(PROF_KEY,profiles);
    if(confirm(`Profilo “${name}” creato. Aprirlo adesso?\n\nAl primo accesso l'app è vuota: ${name} potrà impostare il suo PIN in Impostazioni → Sicurezza.`))switchProfile(id);else renderSecurity();
  });
  $('profRen').addEventListener('click',()=>{
    const name=(prompt('Nuovo nome del profilo:',PROFILE.name)||'').replace(/\s+/g,' ').trim().slice(0,30);if(!name||name===PROFILE.name)return;
    PROFILE.name=name;writeJSON(PROF_KEY,profiles);renderSecurity();toast('Profilo rinominato');
  });
  $('profDel').addEventListener('click',()=>{
    if(PROFILE.id==='p0')return;
    const go=async()=>{
      if(!confirm(`Eliminare il profilo “${PROFILE.name}” e TUTTI i suoi dati da questo dispositivo?\n\n${sync?'I dati sincronizzati restano nel suo account GitHub.':'⚠ Non è sincronizzato: le sue spese andranno perse.'}`))return;
      profiles.list=profiles.list.filter(x=>x.id!==PROFILE.id);profiles.cur='p0';writeJSON(PROF_KEY,profiles);
      await wipeProfile(PROFILE.id);reloadTo('dati');
    };
    lockOn()?openLock('verify',go):go();
  });
  $('profList').addEventListener('click',ev=>{const b=ev.target.closest('[data-prof]');if(b)switchProfile(b.dataset.prof)});
})();
async function renderSecurity(){
  const on=lockOn();
  $('lockOffBox').hidden=on;$('lockOnBox').hidden=!on;$('lockTop').hidden=!on;
  if(on){
    $('lockTimeout').value=String(local.lock.timeout??1);
    const av=await bioAvailable();
    $('lockBio').checked=!!local.lock.bio;$('lockBio').disabled=!av&&!local.lock.bio;
    $('lockBioNote').textContent=av?'Usa il sensore del dispositivo: Budget Flow non vede e non salva la tua impronta o il tuo volto.'
      :location.protocol==='file:'?'L’impronta funziona quando l’app è aperta dal suo indirizzo web (o installata).':'Questo dispositivo o browser non offre l’impronta / Face ID per le app web: puoi usare il PIN.';
  }
  const multi=profiles.list.length>1;
  $('profList').innerHTML=profiles.list.map(x=>`<div class="profRow">${avatar(x.name,catColor(x.name))}<div class="nm"><b>${esc(x.name)}</b><span class="muted" style="font-size:var(--fs-2)">${x.id===PROFILE.id?'In uso adesso':x.id==='p0'?'Profilo principale':''}</span></div>${x.id===PROFILE.id?'':`<button class="small" data-prof="${x.id}">Apri</button>`}</div>`).join('');
  $('profDel').hidden=PROFILE.id==='p0';
  $('profBadge').hidden=!multi;
  if(multi){$('profBadge').innerHTML=`<span class="av sm" style="--c:${catColor(PROFILE.name)}" aria-hidden="true">${esc(PROFILE.name[0].toUpperCase())}</span><span class="long"> ${esc(PROFILE.name)}</span>`;document.title='Budget Flow · '+PROFILE.name}
}





function renderGroupCats(){
  const by=Object.create(null);for(const e of expMonth())by[e.category]=(by[e.category]||0)+e.amount;
  const rows=sortedGroups().map(g=>{const cs=groupCats(g.id),v=round2(cs.reduce((a,c)=>a+(by[c]||0),0));return{g,v,subs:cs.map(c=>[c,by[c]||0]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1])}});
  const other=ungrouped().map(c=>[c,by[c]||0]).filter(x=>x[1]>0);
  if(other.length)rows.push({g:{id:'',name:'Altre categorie',icon:'📂',budget:0},v:round2(other.reduce((a,x)=>a+x[1],0)),subs:other.sort((a,b)=>b[1]-a[1])});
  const tot=rows.reduce((a,r)=>a+r.v,0)||1,show=rows.filter(r=>r.v>0||r.g.budget);
  if(!show.length){$('catBreakdown').innerHTML='<div class="empty">Le spese del mese appariranno qui, divise per gruppo.</div>';return}
  const fix=other.length?grpFixPlan():[];
  const fixHtml=fix.length?`<div class="grpFix" role="note"><span>⚠️ <b>${esc(fix.slice(0,3).map(x=>x.c).join(', '))}${fix.length===4?' e un’altra':fix.length>4?` e altre ${fix.length-3}`:''}</b> ${fix.length===1?'non è collegata':'non sono collegate'} a nessun gruppo, per questo ${fix.length===1?'finisce':'finiscono'} in «Altre categorie» e il budget del gruppo resta a zero.</span><span class="row"><button class="small primary" data-grp-fix>Collega</button><button class="small ghost" data-goto-tab="budget">Scegli io</button></span></div>`:'';
  $('catBreakdown').innerHTML=fixHtml+show.sort((a,b)=>b.v-a.v).map(({g,v,subs})=>{
    const hb=g.budget>0,b=hb?effB('g:'+g.id,g.budget):0,col=g.id?groupColor(g):'var(--faint)',p=hb?budPct({v,b}):v/tot*100,barCol=hb?(v>b?'var(--neg)':p>=80?'var(--warn)':col):col;
    return`<div class="catRow">
      <span class="av sm" style="--c:${col}" aria-hidden="true">${esc(g.id?groupIcon(g):g.icon)}</span>
      <span class="name">${esc(g.name)}</span>
      <span class="muted num ${hb&&v>b?'neg':''}">${hb?`${pct1(p)} di ${euro(b)}`:pct1(p)}</span>
      <b class="num ${hb&&v>b?'neg':''}">${euro(v)}</b>
      <span class="catBarWrap"><i style="width:${Math.min(p,100).toFixed(1)}%;background:${barCol}"></i></span>
    </div>${subs.length&&!(subs.length===1&&sameCat(subs[0][0],g.name))?`<div class="catLine" style="margin:-4px 0 6px 40px">${subs.slice(0,5).map(([c,a])=>`${esc(c)} ${euro(a)}${hb&&state.budgets[c]>0&&round2(a)>state.budgets[c]?' <b class="neg">⚠ oltre il sotto-limite</b>':''}`).join(' · ')}</div>`:''}`;
  }).join('');
}
// ---------- Gruppi e sottocategorie ----------
/* Le spese restano legate alla loro categoria (sottocategoria); ogni categoria può appartenere a una
   gruppo (state.catGroup: nome categoria → id). I gruppi hanno simbolo, colore e budget. */
const hasGroups=()=>state.groups.length>0;
const sortedGroups=()=>[...state.groups].sort((a,b)=>a.order-b.order||a.name.localeCompare(b.name,'it'));
const grpOf=c=>{const id=state.catGroup[c];return id?state.groups.find(g=>g.id===id)||null:null};
/* Budget di categoria ATTIVI: una regola sola per Piani, quota del giorno, avvisi, riepilogo e consigli.
   Il budget di una categoria dentro un gruppo che ha già un budget è un «sotto-limite»: avvisa, ma non si somma
   (vale quello del gruppo); torna attivo se si toglie il budget del gruppo. */
const activeBudgets=()=>Object.entries(state.budgets).filter(([c,b])=>b>0&&!(grpOf(c)?.budget>0));
// budget di una sottocategoria dentro un gruppo che ha già il suo budget: un limite in più, non si somma
const isSubLimit=c=>!!(hasGroups()&&grpOf(c)?.budget>0);
/* 75 · RIPORTO DEL BUDGET (scelta dell'utente: per ogni categoria o gruppo con budget, solo l'avanzo oppure avanzo e sforamento;
   al massimo «cap» mesi di budget accumulati; si riparte da zero a gennaio e dal mese in cui l'hai attivato).
   Mese per mese: disponibile = budget di quel mese (quello fotografato alla chiusura, se c'è) + riporto; avanzo = disponibile − speso;
   riporto del mese dopo = avanzo (solo se positivo nel modo «solo avanzo»), tenuto tra −cap e +cap mesi di budget.
   I sotto-limiti dentro un gruppo con budget non hanno riporto. */
/* 82: spese annuali = RECUPERO di una spesa già pagata (scelta dell'utente). La spesa esce per intero nel suo mese; poi, dal mese dopo e
   fino alla scadenza, ogni mese si tiene da parte importo ÷ mesi (scadenza meno data della spesa). Alla scadenza è recuperata e finisce lì:
   nessun «da pagare», nessun rinnovo da solo. Il rinnovo c'è solo se scelto a mano (rin = ogni quanti mesi): allora la quota ricomincia
   uguale dal mese dopo. La spesa nuova dell'anno dopo esce per intero come la prima.
   Campi: paid data della spesa · start mese della scadenza · len mesi (per i dispositivi non aggiornati) · from primo mese che conta ·
   saved/savedFor/savedAt «già recuperato» scritto da te · stop ultimo mese di una voce che si rinnovava, spenta da te o dalla spesa nuova. Campi delle versioni 79–81 ignorati: per, was. */
const annList=()=>Array.isArray(state.prefs?.annual)?state.prefs.annual:[];
const ymIdx=k=>{const[a,b]=k.split('-').map(Number);return a*12+b-1};
const idxYm=i=>`${Math.floor(i/12)}-${pad(i%12+1)}`;
const annWords=t=>[...new Set(nrm(t).split(' ').filter(w=>w.length>2&&!/^\d+$/.test(w)))];
const annHit=(A,B)=>A.some(w=>B.some(v=>v===w||(Math.min(v.length,w.length)>3&&(v.startsWith(w)||w.startsWith(v)))));
const annEnd=a=>{if(a.start)return ymIdx(a.start);const f=ymIdx(a.from);return f+((a.month-1-f)%12+12)%12};   // voci della 75: solo il mese
/* situazione di una spesa annuale nel mese ci: base = mese della spesa · end = mese della scadenza · n = mesi · q = quota ·
   quota = quota di questo mese (0 fuori dal periodo) · acc = recuperato a fine mese · k = mesi su cui si divide · first = da che mese */
function annualInfo(a,ci=ymIdx(todayStr().slice(0,7))){
  if(typeof ci==='string')ci=ymIdx(ci.slice(0,7));
  let end=annEnd(a),base=a.paid?ymIdx(a.paid.slice(0,7)):Math.max(ymIdx(a.from)-1,end-12);const from=ymIdx(a.from),lim=a.stop?Math.min(ci,ymIdx(a.stop)):ci,cyc=a.rin&&lim>end?Math.floor((lim-end-1)/a.rin):-1;
  if(cyc>=0){base=end+cyc*a.rin;end=base+a.rin}
  const sa=a.savedAt?ymIdx(a.savedAt):from,on=cyc<0&&a.saved!=null&&(a.savedAt||a.saved>0)&&a.savedFor===idxYm(end)&&ci>=sa;
  const n=Math.max(1,end-base),first=on?Math.max(base+1,sa):base+1,k=Math.max(1,end-first+1),s0=on?Math.min(a.saved,a.amount):0,q=(a.amount-s0)/k,late=ci<from;
  const acc=late?0:ci>end?a.amount:Math.min(a.amount,s0+q*Math.max(0,ci-first+1));
  return{a,base,end,n,first,k,s0,on,q:round2(q),quota:late||ci<first||ci>end?0:round2(q),acc:round2(acc),left:Math.max(0,end-ci),due:idxYm(end),done:ci>end||(!late&&s0>=a.amount-.005)};
}
/* unico conto di un mese per Home, riepilogo, Anno ed Excel: q = quota · acc = recuperato finora per le spese ancora in corso ·
   amount = il loro importo · n = quante sono. Una spesa finita (recuperata nei mesi prima) non conta più. */
function annMonth(Y,M){
  const k=ym(Y,M),ci=ymIdx(k),o={q:0,acc:0,amount:0,n:0};
  for(const a of annList()){if(k<a.from)continue;const I=annualInfo(a,ci);if(ci>I.end)continue;o.n++;o.amount+=a.amount;o.q+=I.quota;o.acc+=I.acc}
  for(const f of['q','acc','amount'])o[f]=round2(o[f]);return o;
}
const annMonthTxt=k=>{const[Y,M]=k.split('-').map(Number);return MONl(M-1)+' '+Y};
const carryRule=id=>{const c=state.prefs&&state.prefs.carry;return ownKey(c,id)?c[id]:null};
function carrySpent(id,Y,M){
  if(id.startsWith('g:')){const g=state.groups.find(x=>String(x.id)===id.slice(2));return g?groupSpent(g,Y,M):0}
  return catMonth(id.slice(2),Y,M);
}
function carryOf(id,base,Y=y,M=m){
  const r=carryRule(id);if(!r||!(base>0))return 0;
  const key=ym(Y,M);let k=r.from>`${Y}-01`?r.from:`${Y}-01`;if(k>=key)return 0;
  let c=0;
  for(;k<key;k=nextYm(k)){const[ky,km]=k.split('-').map(Number),b=budAt(id,k,base),left=b+c-carrySpent(id,ky,km);
    c=r.m==='a'?Math.max(0,left):left;c=Math.max(-r.cap*b,Math.min(r.cap*b,c))}
  return round2(c);
}
// budget del mese con il riporto (mai sotto zero); base = budget impostato oggi
const effB=(id,base,Y=y,M=m)=>{if(!(base>0))return base;const b=budAt(id,ym(Y,M),base);return round2(Math.max(0,b+carryOf(id,base,Y,M)))};
const groupCats=id=>state.cats.filter(c=>state.catGroup[c]===id);
const ungrouped=()=>state.cats.filter(c=>!grpOf(c));
// Categoria senza gruppo: in quale andrebbe? (stesso nome, poi le regole dell'organizzazione proposta, poi "Altre spese")
function groupGuess(c){
  const byName=n=>state.groups.find(g=>sameCat(g.name,n))||null;
  const same=byName(c);if(same)return same;
  const r=ORG_RULES.find(([re])=>re.test(nrm(c)));
  const d=r?ORG_DEFAULT.find(x=>x.k===r[1]):ORG_DEFAULT.find(x=>x.subs.some(z=>sameCat(z,c)));
  return(d&&byName(d.name))||byName('Altre spese');
}
// categorie usate (spese o ricorrenti) che non sono in nessun gruppo, con la proposta
function grpFixPlan(){
  if(!hasGroups())return[];
  const used=new Set([...state.expenses.map(e=>e.category),...state.recurring.map(r=>r.category)]);
  return ungrouped().filter(c=>used.has(c)).map(c=>({c,g:groupGuess(c)})).filter(x=>x.g);
}
function grpFix(){
  const plan=grpFixPlan();if(!plan.length)return;
  const txt=plan.map(x=>`• ${x.c} → ${x.g.name}`).join('\n');
  if(!confirm(`Collego queste categorie al loro gruppo?\n\n${txt}\n\nSpese e budget restano come sono: cambia solo dove vengono conteggiate.`))return;
  const prev=plan.map(x=>[x.c,state.catGroup[x.c]||'']);
  for(const x of plan)setCatGroup(x.c,x.g.id);
  save();
  toast(plan.length===1?'Categoria collegata':`${plan.length} categorie collegate`,{label:'Annulla',fn:()=>{for(const[c,v]of prev)if(state.catGroup[c]===plan.find(x=>x.c===c).g.id)setCatGroup(c,v);save()}});
}
const groupColor=g=>g.color||catColor(g.name);
const groupIcon=g=>g.icon||catIcon(g.name);
const bucketOf=c=>{const g=grpOf(c);return g?g.name:state.groups.some(x=>sameCat(x.name,c))?c+' (senza gruppo)':c};   // per riepiloghi e grafici: il gruppo (o la categoria se non ne ha)
// nome di una categoria accanto ai budget: come nelle barre, «X (senza gruppo)» se c'è un gruppo con lo stesso nome
const catBudLabel=c=>grpOf(c)?c:bucketOf(c);
const bucketColor=k=>{const g=state.groups.find(x=>x.name===k);return g?groupColor(g):catColor(k)};
function catOptionsHtml(selected,{only}={}){
  const list=only||state.cats,opt=c=>`<option${c===selected?' selected':''}>${esc(c)}</option>`;
  if(!hasGroups())return list.map(opt).join('');
  let h='';
  for(const g of sortedGroups()){const cs=list.filter(c=>state.catGroup[c]===g.id);if(cs.length)h+=`<optgroup label="${esc((g.icon?g.icon+' ':'')+g.name)}">${cs.map(opt).join('')}</optgroup>`}
  const rest=list.filter(c=>!grpOf(c));if(rest.length)h+=`<optgroup label="Altre categorie">${rest.map(opt).join('')}</optgroup>`;
  return h;
}
const groupSpent=(g,Y=y,M=m)=>{const cs=new Set(groupCats(g.id));return round2(expMonth(Y,M).reduce((a,e)=>cs.has(e.category)?a+e.amount:a,0))};
function groupWarning(c,date,beforeCat,amount){
  const g=grpOf(c);if(!g||!g.budget)return'';
  const[Y,M]=date.split('-').map(Number),after=groupSpent(g,Y,M),before=round2(after-amount),b=effB('g:'+g.id,g.budget,Y,M);   // 86: con il riporto, come in Piani
  if(after>b&&before<=b)return ` — ⚠ budget "${g.name}" superato (${euro(after)} di ${euro(b)})`;
  if(b>0&&after>=.8*b&&before<.8*b)return ` — ${Math.round(after/b*100)}% del budget "${g.name}"`;
  return'';
}
function addGroup(name,{icon='',color='',budget=0,order,id,u}={}){
  name=String(name||'').replace(/\s+/g,' ').trim().slice(0,30);if(!name)return null;
  const ex=state.groups.find(g=>sameCat(g.name,name));if(ex)return ex;
  const g={id:id&&!state.groups.some(x=>x.id===id)?id:'g_'+newId().replace(/[^\w]/g,'').slice(0,12),name,icon,color,budget:round2(+budget||0),order:order??state.groups.reduce((a,x)=>Math.max(a,x.order),0)+1,u:u||now()};
  state.groups.push(g);return g;
}
function setCatGroup(c,gid){if(gid)state.catGroup[c]=gid;else delete state.catGroup[c];stamp('catGroup',c)}
// sposta tutte le spese (e il resto) da una categoria a un'altra, unendole se la seconda esiste già
function mergeCategory(old,name){
  if(old===name)return;
  const t=now();
  for(const e of state.expenses)if(e.category===old){e.category=name;e.u=t}
  for(const r of state.recurring)if(r.category===old){r.category=name;r.u=t}
  if(state.budgets[old]!=null){state.budgets[name]=round2((state.budgets[name]||0)+state.budgets[old]);delete state.budgets[old];stamp('budgets',old);stamp('budgets',name)}
  if(state.catStyle[old]&&!state.catStyle[name]){state.catStyle[name]=state.catStyle[old];stamp('catStyle',name)}
  if(state.catStyle[old]){delete state.catStyle[old];stamp('catStyle',old)}
  if(state.catGroup[old]){delete state.catGroup[old];stamp('catGroup',old)}
  if(!state.cats.includes(name)){state.cats.push(name);stamp('cats',name)}
  catPrefsMove(old,null,name);catLocalMove(old,name);
  state.cats=state.cats.filter(c=>c!==old);state.tomb['cat:'+old]=t;
}

// --- Organizzazione proposta ---
const ORG_DEFAULT=[
  {k:'mutuo',name:'Mutuo',icon:'🏠',color:'#7B61FF',subs:['Mutuo']},
  {k:'spesa',name:'Spesa',icon:'🛒',color:'#10B981',subs:['Supermercato','Macellaio','Panetteria','Frutta e verdura']},
  {k:'trasp',name:'Trasporto',icon:'🚗',color:'#4C8DFF',subs:['Carburante','Biglietti treno e bus','Pedaggi','Parcheggio','Manutenzione auto']},
  {k:'boll',name:'Bollette',icon:'💡',color:'#EAB308',subs:['Luce','Gas','Acqua','Internet e telefono','Spese condominiali']},
  {k:'cena',name:'Cena fuori',icon:'🍽️',color:'#F97316',subs:['Ristorante','Pizzeria','Aperitivi','Bar e caffè','Cibo a domicilio']},
  {k:'salute',name:'Salute',icon:'💊',color:'#EF4444',subs:['Visite mediche','Medicinali','Analisi ed esami','Dentista']},
  {k:'altro',name:'Altre spese',icon:'✨',color:'#64748B',subs:[]},
];
const ORG_RULES=[
  [/mutuo/,'mutuo','Mutuo'],
  [/supermerc|alimentar|^spesa$|spesa alim|discount/,'spesa','Supermercato'],[/macell/,'spesa','Macellaio'],[/panett|panific|forno/,'spesa','Panetteria'],[/frutta|verdur|ortofr/,'spesa','Frutta e verdura'],
  [/carbur|benzin|gasolio|diesel/,'trasp','Carburante'],[/pedagg|autostrad|telepass/,'trasp','Pedaggi'],[/parchegg/,'trasp','Parcheggio'],
  [/treno|\bbus\b|bigliett|metro|consegna|taxi|uber|mezzi/,'trasp','Biglietti treno e bus'],[/manutenz|meccanic|gomm|officin|tagliando/,'trasp','Manutenzione auto'],
  [/farmac|medicin/,'salute','Medicinali'],[/dentist|odontoiatr/,'salute','Dentista'],[/analisi|esami|laborator/,'salute','Analisi ed esami'],
  [/visit|medic|specialist|ospedal|ottic|fisioter/,'salute','Visite mediche'],[/salute|sanit/,'salute',null],
  [/condomin/,'boll','Spese condominiali'],[/^luce$|energia elettr/,'boll','Luce'],[/^gas$/,'boll','Gas'],[/^acqua$/,'boll','Acqua'],[/internet|telefon|cellular/,'boll','Internet e telefono'],[/bollett|utenz/,'boll',null],
  [/caff|\bbar\b/,'cena','Bar e caffè'],[/pizz/,'cena','Pizzeria'],[/aperit/,'cena','Aperitivi'],[/asporto|domicilio|deliver/,'cena','Cibo a domicilio'],[/ristor|\bcena\b|pranz|mangiar fuori|trattor|sushi/,'cena','Ristorante'],
];
// bollette: la nota dice di che tipo è
const BILL_SUB=[[/condomin|amministrat/i,'Spese condominiali'],[/\bgas\b|italgas|metano|\bsmc\b/i,'Gas'],[/acqua|idric|acquedott|gruppo cap|\bsmat\b|abbanoa|publiacqua/i,'Acqua'],
  [/\btim\b|telecom|vodafone|wind|iliad|fastweb|internet|fibra|telefon|ho\.? mobile|kena|very mobile|tiscali|eolo|sky wifi/i,'Internet e telefono'],
  [/luce|enel|energia|kwh|servizio elettrico|edison|a2a|hera|iren|acea|sorgenia|plenitude|engie|illumia|iberdrola|octopus/i,'Luce']];
const billSub=note=>(BILL_SUB.find(([re])=>re.test(note||''))||[])[1]||'Altre bollette';
const HEALTH_SUB=[[/farmac|medicin|aspirin|antibiot|tachipirin|ricetta/i,'Medicinali'],[/dentist|odontoiatr|igiene dentale|apparecchio/i,'Dentista'],
  [/analisi|esam|laborator|prelievo|ecograf|radiograf|risonanz|\btac\b/i,'Analisi ed esami']];
const healthSub=note=>(HEALTH_SUB.find(([re])=>re.test(note||''))||[])[1]||'Visite mediche';
const SPLIT_SUB={boll:billSub,salute:healthSub};
function stripPrefix(c){const i=c.indexOf(' - ');return i>0?c.slice(i+3).trim():c}
function orgProposal(){
  const used=c=>state.expenses.filter(e=>e.category===c).length+state.recurring.filter(r=>r.category===c).length;
  const plan=ORG_DEFAULT.map(d=>({...d,subs:new Map(d.subs.map(x=>[x,{from:[],n:0}]))}));
  const P=k=>plan.find(x=>x.k===k);
  const moves=[];
  for(const c of state.cats){
    const n=nrm(c),rule=ORG_RULES.find(([re])=>re.test(n));
    if(rule&&rule[2]===null){ // bollette o salute generiche: si dividono per tipo leggendo la nota
      const gk=rule[1],fn=SPLIT_SUB[gk],split={};
      for(const e of state.expenses)if(e.category===c){const t=fn(e.note);split[t]=(split[t]||0)+1}
      for(const r of state.recurring)if(r.category===c){const t=fn(r.note);split[t]=(split[t]||0)+1}
      for(const[t,k]of Object.entries(split)){const s=P(gk).subs.get(t)||{from:[],n:0};s.from.push(c);s.n+=k;P(gk).subs.set(t,s)}
      moves.push({c,split:true,group:gk});continue;
    }
    const gk=rule?rule[1]:'altro',target=rule?rule[2]:(stripPrefix(c)||c);
    const s=P(gk).subs.get(target)||{from:[],n:0};if(target!==c)s.from.push(c);s.n+=used(c);P(gk).subs.set(target,s);
    moves.push({c,target,group:gk});
  }
  return{plan,moves};
}
function applyOrg(){
  const loc=structuredClone({h:local.homeOpt,x:local.xlsMap}),snap=structuredClone(state),{plan,moves}=orgProposal(),gid={};
  sortedGroups();let order=1;
  for(const d of plan){const g=addGroup(d.name,{icon:d.icon,color:d.color,order:order++,id:'g_'+d.k,u:state.tomb['g_'+d.k]?0:1});gid[d.k]=g.id}
  const t=now();
  for(const mv of moves){
    if(mv.split){
      const fn=SPLIT_SUB[mv.group];
      for(const e of state.expenses)if(e.category===mv.c){e.category=fn(e.note);e.u=t}
      for(const r of state.recurring)if(r.category===mv.c){r.category=fn(r.note);r.u=t}
      const g=state.groups.find(x=>x.id===gid[mv.group]);
      if(state.budgets[mv.c]){g.budget=round2((g.budget||0)+state.budgets[mv.c]);delete state.budgets[mv.c];stamp('budgets',mv.c)}
      if(state.catStyle[mv.c]){delete state.catStyle[mv.c];stamp('catStyle',mv.c)}
      state.cats=state.cats.filter(c=>c!==mv.c);state.tomb['cat:'+mv.c]=t;
    }else if(mv.target!==mv.c)mergeCategory(mv.c,mv.target);
  }
  for(const d of plan)for(const[name]of d.subs){
    if(!state.cats.includes(name)){state.cats.push(name);stamp('cats',name)}
    setCatGroup(name,gid[d.k]);
  }
  state.cats.sort((a,b)=>a.localeCompare(b,'it'));
  idxValid=false;learnIdx=null;save();
  orgPost.set(snap,structuredClone({cats:state.cats,tomb:state.tomb,stamps:state.stamps,groups:state.groups,prefs:state.prefs,...Object.fromEntries(ORG_MAPS.map(k=>[k,state[k]])),
    cat:['expenses','recurring'].map(k=>{const was=new Map(snap[k].map(x=>[x.id,x.category]));return state[k].filter(x=>was.get(x.id)!==x.category).map(x=>[x.id,was.get(x.id),x.category])}),loc,locP:{h:local.homeOpt,x:local.xlsMap}}));
  return snap;
}
/* 86: «Annulla» disfa solo ciò che l'organizzazione ha cambiato e che nessuno ha toccato dopo (prima rimetteva TUTTO l'archivio di
   prima: le spese arrivate nel frattempo da un altro dispositivo venivano eliminate ovunque e quelle eliminate tornavano). */
const ORG_MAPS=['budgets','catStyle','catGroup'],orgPost=new WeakMap();   // copia di prima → com'era subito dopo
function undoOrg(snap){
  const P=orgPost.get(snap);if(!P)return;orgPost.delete(snap);
  const eq=(a,b)=>stable(a)===stable(b),
    back=(o,p,c,m)=>{const r={};for(const k of new Set([...Object.keys(c),...Object.keys(o)])){const v=eq(c[k],p[k])&&(c[k]!==undefined||state.stamps[m+':'+k]===P.stamps[m+':'+k])?o[k]:c[k];if(v!==undefined)r[k]=structuredClone(v)}return r};   // o prima, p subito dopo, c adesso (assente ma col timbro nuovo = eliminata altrove: resta via)
  for(const[i,k]of[[0,'expenses'],[1,'recurring']]){const ch=new Map(P.cat[i].map(x=>[x[0],x]));
    for(const e of state[k]){const x=ch.get(e.id);if(x&&e.category===x[2]){e.category=x[1];e.u=nowFor(e)}}}
  for(const k of ORG_MAPS){const v=back(snap[k],P[k],state[k],k);for(const key of new Set([...Object.keys(state[k]),...Object.keys(v)]))if(!eq(v[key],state[k][key])){if(v[key]===undefined)delete state[k][key];else state[k][key]=v[key];stamp(k,key)}}
  for(const k of PREF_PARTS)if(!eq(snap.prefs[k],P.prefs[k])){
    if(eq(state.prefs[k],P.prefs[k])){prefSet(k,structuredClone(snap.prefs[k]));if(!snap.prefs[k])delete state.prefs[k];continue}
    const m=x=>Object.fromEntries(prefEnts(k,x.prefs[k])),v=back(m(snap),m(P),m(state),k);
    prefSet(k,k==='annual'?Object.values(v):k==='needCats'?Object.keys(v).sort():v)}
  const was=new Map(snap.groups.map(g=>[g.id,g])),post=new Map(P.groups.map(g=>[g.id,g])),used=new Set(Object.values(state.catGroup));
  for(const g of state.groups.slice()){const o=was.get(g.id),p=post.get(g.id);if(!p)continue;
    if(o)undoRec(g,o,p);else if(g.u===p.u&&!used.has(g.id)){state.groups=state.groups.filter(x=>x!==g);tombstone(g.id,g)}}
  // categorie: via quelle create dall'organizzazione e rimaste vuote, di nuovo quelle che aveva tolto (se intanto non le ha eliminate qualcun altro)
  const inUse=new Set([...state.expenses,...state.recurring].map(e=>e.category).concat(Object.keys(state.budgets))),old=new Set(snap.cats),now1=new Set(P.cats);
  for(const c of state.cats.slice())if(now1.has(c)&&!old.has(c)&&!inUse.has(c)&&!state.catGroup[c]){state.cats=state.cats.filter(x=>x!==c);state.tomb['cat:'+c]=Math.max(now(),(+state.stamps['cats:'+c]||0)+1)}
  for(const c of old)if(!state.cats.includes(c)&&(inUse.has(c)||(!now1.has(c)&&state.tomb['cat:'+c]===P.tomb['cat:'+c]))){state.cats.push(c);delete state.tomb['cat:'+c];stamp('cats',c)}
  state.cats=[...snap.cats.filter(c=>state.cats.includes(c)),...state.cats.filter(c=>!old.has(c)).sort((a,b)=>a.localeCompare(b,'it'))];
  for(const[k,v,p]of[['homeOpt',P.loc.h,P.locP.h],['xlsMap',P.loc.x,P.locP.x]])if(eq(local[k],p)){if(v)local[k]=v;else delete local[k]}writeJSON(LOCAL_KEY,local);
  idxValid=false;learnIdx=null;save();toast('Organizzazione annullata');
}
function openOrg(){
  const{plan}=orgProposal();
  $('orgList').innerHTML=plan.map(d=>`<div class="og"><h4>${d.icon} ${esc(d.name)}</h4><ul>${[...d.subs].map(([name,x])=>`<li>${esc(name)}${x.n?` <small>· ${x.n} ${x.n===1?'spesa':'spese'}</small>`:''}${x.from.length?`<br><small>da ${x.from.map(f=>'«'+esc(f)+'»').join(', ')}</small>`:''}</li>`).join('')||'<li><small>Le categorie che non rientrano nelle altre</small></li>'}</ul></div>`).join('');
  $('orgDlg').showModal();
}
// Organizzazione automatica per chi parte da zero (nessuna spesa vera)
function autoOrgIfNew(){
  if(hasGroups()||local.orgAsked)return;
  const real=state.expenses.some(e=>!isDemo(e))||state.recurring.length;
  if(!real){applyOrg();local.orgAsked=1;writeJSON(LOCAL_KEY,local)}
}

// Novità 2026.12.22: "Salute" per chi aveva già organizzato le categorie (una volta; se la elimini non torna)
const HEALTH_RE=/farmac|medic|salute|sanit|dentist|odontoiatr|visit|analisi|esami|ospedal|ottic|fisioter|laborator/i;
function addHealthGroup(){
  if(!hasGroups()||local.migSalute)return;
  local.migSalute=1;writeJSON(LOCAL_KEY,local);
  if(state.tomb.g_salute||state.groups.some(g=>sameCat(g.name,'Salute')))return;
  const d=ORG_DEFAULT.find(x=>x.k==='salute'),altro=state.groups.find(g=>g.id==='g_altro'||sameCat(g.name,'Altre spese'));
  const g=addGroup(d.name,{icon:d.icon,color:d.color,id:'g_salute',u:1,order:altro?altro.order-.5:undefined});
  let moved=0;
  for(const c of state.cats){const cur=grpOf(c);if((!cur||cur===altro)&&HEALTH_RE.test(nrm(c))){setCatGroup(c,g.id);moved++}}
  if(!moved)for(const name of['Visite mediche','Medicinali']){const c=state.cats.find(x=>sameCat(x,name))||name;
    if(!state.cats.includes(c)){state.cats.push(c);stamp('cats',c)}if(!grpOf(c)||grpOf(c)===altro)setCatGroup(c,g.id)}
  state.cats.sort((a,b)=>a.localeCompare(b,'it'));save();
}

// --- Finestra del gruppo ---
let grpEdit=null,grpDraft=null;
function openGroupDialog(g){
  grpEdit=g?g.id:null;grpDraft={icon:g?.icon||'',color:g?.color||''};
  $('grpTitle').textContent=g?'Modifica gruppo':'Nuovo gruppo';
  $('grpName').value=g?.name||'';$('grpBudget').value=g?.budget?numIn(g.budget):'';$('grpIcon').value=grpDraft.icon;$('grpDel').hidden=!g;
  $('grpEmoji').innerHTML=STYLE_EMOJI.map(e=>`<button type="button" data-gemo="${e}" aria-label="Simbolo ${e}">${e}</button>`).join('');
  grpDraft.subs=new Set(g?groupCats(g.id):[]);$('grpNewSubs').value='';drawGroupSubs();
  drawGroupColors();$('grpDlg').showModal();focusSoon('grpName',50);
}
function drawGroupSubs(){
  const cats=[...state.cats].sort((a,b)=>(grpDraft.subs.has(b)-grpDraft.subs.has(a))||a.localeCompare(b,'it'));
  $('grpSubs').innerHTML=cats.map(c=>{const o=grpOf(c),other=o&&o.id!==grpEdit&&!grpDraft.subs.has(c);
    return`<button type="button" data-gsub="${esc(c)}" aria-pressed="${grpDraft.subs.has(c)}">${esc(c)}${other?` <small>· ${esc(o.name)}</small>`:''}</button>`}).join('')||'<small class="muted">Nessuna categoria: aggiungine qui sotto</small>';
  drawGrpSubNote();
}
// nella finestra del gruppo: quali budget di sottocategoria diventano sotto-limiti con il budget del gruppo
function drawGrpSubNote(){
  const el=$('grpSubNote');if(!el||!grpDraft)return;const raw=$('grpBudget').value.trim(),b=raw?parseNum(raw):0;
  const cs=b>0?[...grpDraft.subs].filter(c=>state.budgets[c]>0):[];
  el.hidden=!cs.length;
  el.textContent=cs.length?`${cs.slice(0,3).map(c=>`${c} (${euro(state.budgets[c])})`).join(', ')}${cs.length>3?` e altre ${cs.length-3}`:''} ${cs.length===1?'ha già un budget: diventerà un sotto-limite':'hanno già un budget: diventeranno sotto-limiti'}. Avvisa quando lo superi, ma non si somma al budget del gruppo.`:'';
}
const subSet=()=>new Set(state.cats.filter(c=>state.budgets[c]>0&&isSubLimit(c)));
// messaggio di salvataggio: budget diventati sotto-limiti (o tornati budget normali)
function subChangeTxt(before){
  const now=subSet(),add=[...now].filter(c=>!before.has(c)),gone=[...before].filter(c=>state.budgets[c]>0&&!now.has(c));
  return(add.length?` · ${add.length===1?`«${add[0]}» ora è un sotto-limite`:`${add.length} budget ora sono sotto-limiti`} (avvisa, ma non si somma)`:'')
    +(gone.length?` · ${gone.length===1?`«${gone[0]}» torna un budget normale`:`${gone.length} sotto-limiti tornano budget normali`}`:'');
}
function drawGroupColors(){
  $('grpColors').innerHTML=STYLE_COLORS.map(c=>`<button type="button" class="sw${grpDraft.color===c?' on':''}" style="--c:${c}" data-gcol="${c}" aria-label="Colore ${c}"></button>`).join('')
    +`<label class="sw custom${grpDraft.color&&!STYLE_COLORS.includes(grpDraft.color)?' on':''}" title="Colore personalizzato"><input type="color" id="grpColorPick" value="${grpDraft.color||'#7b61ff'}" aria-label="Colore personalizzato"></label>`;
}
(()=>{
  $('orgOpen').addEventListener('click',openOrg);
  $('orgCancel').addEventListener('click',()=>{$('orgDlg').close();local.orgAsked=1;writeJSON(LOCAL_KEY,local);render()});
  $('orgApply').addEventListener('click',()=>{$('orgDlg').close();local.orgAsked=1;writeJSON(LOCAL_KEY,local);const snap=applyOrg();show('budget');
    toast('Categorie organizzate in gruppi',{label:'Annulla',fn:()=>undoOrg(snap)})});
  $('btnNewGroup').addEventListener('click',()=>openGroupDialog(null));
  $('btnExpandAll').addEventListener('click',()=>{const all=sortedGroups().map(g=>g.id),open=local.grpOpen||[];local.grpOpen=open.length<all.length?all:[];writeJSON(LOCAL_KEY,local);renderBudget()});
  $('grpCancel').addEventListener('click',()=>$('grpDlg').close());
  $('grpDlg').addEventListener('click',ev=>{
    const e=ev.target.closest('[data-gemo]'),c=ev.target.closest('[data-gcol]');
    if(e){grpDraft.icon=e.dataset.gemo;$('grpIcon').value=grpDraft.icon}
    if(c){grpDraft.color=c.dataset.gcol;drawGroupColors()}
    const sb=ev.target.closest('[data-gsub]');
    if(sb){const n=sb.dataset.gsub;if(n===grpDraft.auto){grpDraft.auto=null;grpDraft.noAuto=n}grpDraft.subs.has(n)?grpDraft.subs.delete(n):grpDraft.subs.add(n);drawGroupSubs()}
  });
  $('grpDlg').addEventListener('change',ev=>{if(ev.target.id==='grpColorPick'){grpDraft.color=ev.target.value.toUpperCase();drawGroupColors()}});
  $('grpIcon').addEventListener('input',ev=>{grpDraft.icon=ev.target.value.trim()});
  /* gruppo NUOVO con il nome di una categoria senza gruppo («Viaggi»): la categoria si accende da sola tra le sottocategorie,
     altrimenti il gruppo nasce vuoto e la categoria diventa «Viaggi (senza gruppo)». Si può spegnere con un tocco. */
  $('grpName').addEventListener('input',()=>{
    if(!grpDraft||grpEdit)return;
    const n=$('grpName').value.replace(/\s+/g,' ').trim(),c=n?state.cats.find(x=>!grpOf(x)&&sameCat(x,n)):null;
    let ch=false;
    if(grpDraft.auto&&grpDraft.auto!==c){grpDraft.subs.delete(grpDraft.auto);grpDraft.auto=null;ch=true}
    if(c&&c!==grpDraft.noAuto&&!grpDraft.subs.has(c)){grpDraft.subs.add(c);grpDraft.auto=c;ch=true}
    if(ch)drawGroupSubs();
  });
  $('grpBudget').addEventListener('input',drawGrpSubNote);
  $('grpForm').addEventListener('submit',ev=>{
    const name=$('grpName').value.replace(/\s+/g,' ').trim(),b=$('grpBudget').value.trim()?parseNum($('grpBudget').value):0;
    if(!name){ev.preventDefault();return invalid($('grpName'),'Scrivi un nome')}
    if(Number.isNaN(b)||b<0){ev.preventDefault();return invalid($('grpBudget'),'Budget non valido: scrivi solo la cifra, es. 300 (vuoto = nessun budget)')}
    const dup=state.groups.find(g=>sameCat(g.name,name)&&g.id!==grpEdit);if(dup){ev.preventDefault();return invalid($('grpName'),`Esiste già "${dup.name}"`)}
    const fresh=$('grpNewSubs').value.split(/[,;\n]/).map(x=>x.replace(/\s+/g,' ').trim()).filter(Boolean);
    for(const n of fresh){const bad=validCatName(n)[1];if(validCatName(n)[0]==null&&!state.cats.some(c=>sameCat(c,n))){ev.preventDefault();return invalid($('grpNewSubs'),`"${n}": ${bad}`)}}
    let g;const subB=subSet();
    if(grpEdit){g=state.groups.find(x=>x.id===grpEdit);Object.assign(g,{name,icon:grpDraft.icon,color:grpDraft.color,budget:round2(b),u:nowFor(g)})}
    else{g=addGroup(name,{icon:grpDraft.icon,color:grpDraft.color,budget:b});local.grpOpen=[...new Set([...(local.grpOpen||[]),g.id])];writeJSON(LOCAL_KEY,local)}
    for(const c of groupCats(g.id))if(!grpDraft.subs.has(c))setCatGroup(c,null);
    for(const c of grpDraft.subs)if(state.cats.includes(c)&&state.catGroup[c]!==g.id)setCatGroup(c,g.id);
    let added=0;
    for(const n of fresh){let c=state.cats.find(x=>sameCat(x,n));if(!c){const[v]=validCatName(n);if(!v)continue;c=v;state.cats.push(c);stamp('cats',c);added++}setCatGroup(c,g.id)}
    state.cats.sort((a,b)=>a.localeCompare(b,'it'));
    const k=groupCats(g.id).length;
    const subTxt=subChangeTxt(subB);
    save();toast((grpEdit?'Gruppo aggiornato':`Gruppo "${g.name}" creato`+(k?` con ${k} ${k===1?'sottocategoria':'sottocategorie'}`:': aggiungi le sue sottocategorie'))+subTxt);
  });
  $('grpDel').addEventListener('click',()=>{
    const g=state.groups.find(x=>x.id===grpEdit);if(!g)return;const n=groupCats(g.id).length;
    if(!confirm(`Eliminare il gruppo "${g.name}"?\n\n${n?`Le sue ${n} sottocategorie e le loro spese NON vengono cancellate: passano in "Altre categorie".`:'Non contiene sottocategorie.'}`))return;
    for(const c of groupCats(g.id))setCatGroup(c,null);
    state.groups=state.groups.filter(x=>x!==g);tombstone(g.id,g);$('grpDlg').close();save();toast('Gruppo eliminato');
  });
  $('budgetList').addEventListener('click',ev=>{
    const b=ev.target.closest('button');if(!b)return;
    if(b.dataset.gEdit){openGroupDialog(state.groups.find(g=>g.id===b.dataset.gEdit));return}
    if(b.dataset.gToggle){const id=b.dataset.gToggle,o=new Set(local.grpOpen||[]);o.has(id)?o.delete(id):o.add(id);local.grpOpen=[...o];writeJSON(LOCAL_KEY,local);renderBudget();return}
    if(b.dataset.gUp||b.dataset.gDown){const L2=sortedGroups(),i=L2.findIndex(g=>g.id===(b.dataset.gUp||b.dataset.gDown)),j=b.dataset.gUp?i-1:i+1;if(j<0||j>=L2.length)return;
      L2.forEach((g,k)=>{g.order=k;g.u=nowFor(g)});[L2[i].order,L2[j].order]=[L2[j].order,L2[i].order];save();return}
    if(b.dataset.gAddSub){const g=state.groups.find(x=>x.id===b.dataset.gAddSub);const name=(prompt(`Nuova sottocategoria di "${g.name}":`)||'').trim();if(!name)return;
      const c=addCategory(name,{reuse:true});if(c){setCatGroup(c,g.id);save()}}
  });
  $('budgetList').addEventListener('change',ev=>{
    const id=ev.target.dataset.gBudget;if(id==null)return;const g=state.groups.find(x=>x.id===id);
    const v=ev.target.value.trim()?parseNum(ev.target.value):0;if(Number.isNaN(v)||v<0)return invalid(ev.target,'Budget non valido: scrivi solo la cifra, es. 300 (vuoto = nessun budget)');
    const subB=subSet(),old=g.budget||0;g.budget=round2(v);const nv=g.budget;g.u=nowFor(g);markBud('g:'+g.id);const subTxt=subChangeTxt(subB);save();toast((g.budget?`Budget di ${g.name}: ${euro(g.budget)} al mese – salvato`:`Budget di ${g.name} tolto`)+subTxt,old===nv?null:{label:'Annulla',fn:()=>{const x=state.groups.find(y=>y.id===id);if(!x||x.budget!==nv)return;x.budget=old;x.u=nowFor(x);markBud('g:'+id);save();toast('Budget di prima rimesso')}});
  });
  $('styleGroup').addEventListener('change',ev=>{if(styleCat){setCatGroup(styleCat,ev.target.value);save();toast('Spostata in '+(grpOf(styleCat)?.name||'"Altre categorie"'))}});
})();

// ---------- Statistiche di base ----------
const median=a=>{const v=[...a].sort((x,y)=>x-y),n=v.length;return n?(n%2?v[(n-1)/2]:(v[n/2-1]+v[n/2])/2):0};
const quant=(a,q)=>{const v=[...a].sort((x,y)=>x-y);return v.length?v[Math.min(v.length-1,Math.floor(q*(v.length-1)))]:0};

// ---------- 1. Spese frequenti a un tocco ----------
/* Impara dalle spese degli ultimi 6 mesi: stesso negozio e categoria almeno 3 volte. Conta di più quello che fai
   spesso di recente, a quest'ora (l'ora in cui le avevi inserite) e in questo giorno della settimana. */
function frequentExpenses(dateStr){
  const today=todayStr(),cut=isoDate(new Date(Date.now()-180*864e5)),H=new Date().getHours();
  const wd=new Date((dateStr||today)+'T12:00:00').getDay(),hide=new Set(local.freqHide||[]),g=new Map();
  for(const e of state.expenses){
    if(e.rec||e.date<cut||e.date>today||!e.note?.trim())continue;
    const k=nrm(e.note)+'|'+e.category;if(hide.has(k))continue;
    let x=g.get(k);if(!x)g.set(k,x={k,note:e.note.trim(),category:e.category,list:[]});x.list.push(e);
  }
  const out=[];
  for(const x of g.values()){
    if(x.list.length<3)continue;
    x.list.sort((a,b)=>b.date.localeCompare(a.date)||b.u-a.u);
    const last=x.list.slice(0,5).map(e=>e.amount),med=median(last);
    const fixed=last.every(a=>Math.abs(a-med)<=Math.max(.05,med*.05));
    let score=0,hourHits=0,hourN=0,wdHits=0;
    for(const e of x.list){
      score+=Math.pow(.5,(Date.parse(today)-Date.parse(e.date))/864e5/45);
      if(new Date(e.date+'T12:00:00').getDay()===wd)wdHits++;
      if(e.u>1e12){const t=new Date(e.u);if(isoDate(t)===e.date){hourN++;if(Math.abs(t.getHours()-H)<=2)hourHits++}}
    }
    if(hourN>=3)score*=.6+hourHits/hourN*1.4;
    score*=.8+wdHits/x.list.length*1.4;
    out.push({k:x.k,note:x.list[0].note.trim(),category:x.category,amount:fixed?round2(med):0,typical:round2(med),score});
  }
  return out.sort((a,b)=>b.score-a.score).slice(0,6);
}
let freqItems=[];
function renderFreq(){
  const row=$('freqRow');if(!addInline()&&$('addSheet').hidden){renderFreq.dirty=true;return}   // pannello chiuso: si calcola all'apertura
  renderFreq.dirty=false;
  freqItems=addKind==='exp'?frequentExpenses($('aDate').value):[];
  row.hidden=!freqItems.length;if(!freqItems.length){row.innerHTML='';return}
  // design «E»: tessere grandi «Ripeti con un tocco» (sotto il tastierino nel pannello +); importo fisso = aggiunta subito, con «Annulla» nel messaggio
  row.innerHTML='<p class="frLbl">Ripeti con un tocco</p>'+freqItems.map((f,i)=>`<button type="button" class="freq${f.amount?'':' var'}" data-fi="${i}" title="${f.amount?'Un tocco per aggiungerla':'Riempie nota e categoria: tu scrivi solo l’importo'} · tieni premuto per non suggerirla più">${avatar(f.category,catColor(f.category))}<span>${esc(f.note)}</span><b class="num">${f.amount?euro(f.amount):'≈ '+euro(f.typical)}</b></button>`).join('');
}
// ---- Aiuti del pannello + (design «E»): categorie tipiche di questo giorno (e fascia oraria) e importo abituale della categoria
const SLOTS=[[5,11,'mattina'],[11,15,'a pranzo'],[15,19,'pomeriggio'],[19,24,'sera']];
const slotOf=h=>SLOTS.find(([a,b])=>h>=a&&h<b)||null;
/* Solo con abbastanza storico: le spese degli ultimi 6 mesi nello stesso giorno della settimana (almeno 4 giorni con spese).
   Una categoria si propone se compare in almeno il 35% di quei giorni (e almeno 3 volte). Se la data è oggi e ci sono abbastanza spese
   inserite il giorno stesso (l'ora in cui le avevi aggiunte), pesa di più la stessa fascia oraria. Niente IA: solo conteggi. */
function timeCats(dateStr){
  const today=todayStr(),date=dateStr||today,H=date===today?new Date().getHours():null,sl=H==null?null:slotOf(H);
  const k=[date,sl?.[2]||'',state.expenses.length,hrGen,changeSeq].join('|');if(timeCats.k===k)return timeCats.v;
  // le date dello stesso giorno della settimana negli ultimi 6 mesi (fino a oggi): un confronto di testo per spesa, niente Date
  const wdDates=new Set(),base=new Date(date+'T12:00:00');
  for(let k=0;k<=27;k++){const ds=isoDate(new Date(base.getFullYear(),base.getMonth(),base.getDate()-7*k));if(ds<=today)wdDates.add(ds)}
  const days=new Set(),per=new Map(),inSlot=new Map();let timed=0;
  // R5: solo le spese di quei 28 giorni (indice per giorno), nello stesso ordine dell'elenco: prima si leggevano tutte le spese
  if(!idxValid||idxN!==state.expenses.length+'/'+state.incomes.length)buildIndex();
  const pick=[];for(const ds of wdDates){const x=byDate.get(ds);if(x)for(let j=0;j<x.items.length;j++)pick.push([x.pos[j],x.items[j]])}
  pick.sort((p,q)=>p[0]-q[0]);
  for(const[,e]of pick){
    if(!wdDates.has(e.date)||e.rec||!e.category||isFixedExp(e))continue;
    days.add(e.date);let x=per.get(e.category);if(!x)per.set(e.category,x=new Set());x.add(e.date);
    if(sl&&e.u>1e12){const t=new Date(e.u);if(isoDate(t)===e.date){timed++;const s2=slotOf(t.getHours());if(s2===sl)inSlot.set(e.category,(inSlot.get(e.category)||0)+1)}}
  }
  let v=null;
  if(days.size>=4){
    const useSlot=sl&&timed>=6,nd=days.size;
    const list=[...per].map(([c,ds])=>({c,n:ds.size,s:ds.size/nd+(useSlot?(inSlot.get(c)||0)/timed*2:0)}))
      .filter(x=>x.n>=3&&x.n/nd>=.35&&state.cats.includes(x.c)&&(!useSlot||inSlot.get(x.c))).sort((a,b)=>b.s-a.s).slice(0,2).map(x=>x.c);
    const wdN=new Date(date+'T12:00:00').toLocaleDateString('it-IT',{weekday:'long'});
    if(list.length)v={cats:list,label:useSlot?`${cap(wdN)} ${sl[2]} di solito`:`Di ${wdN} di solito`};
  }
  timeCats.k=k;timeCats.v=v;return v;
}
// «di solito qui spendi X–Y €»: metà centrale degli importi della categoria nell'ultimo anno (almeno 8 spese)
function typRange(cat){
  if(!cat||cat===NEW_CAT)return null;
  const k0=[state.expenses.length,hrGen,changeSeq].join('|');if(typRange.k0!==k0){typRange.k0=k0;typRange.m=new Map()}
  if(typRange.m.has(cat))return typRange.m.get(cat);
  const cut=isoDate(new Date(Date.now()-365*864e5)),a=[];
  // R5: solo i mesi dell'ultimo anno (e quelli dopo) dall'indice per mese; quant ordina gli importi, quindi l'ordine non conta
  if(!idxValid||idxN!==state.expenses.length+'/'+state.incomes.length)buildIndex();
  const cm=cut.slice(0,7);for(const[k,L]of monthExp)if(k>=cm)for(const e of L)if(e.category===cat&&!e.rec&&e.date>=cut&&e.amount>0)a.push(e.amount);
  let r=null;if(a.length>=8){const lo=quant(a,.25),hi=quant(a,.75);r={lo,hi,n:a.length}}
  typRange.m.set(cat,r);return r;
}
function renderAddHints(){
  const isInc=addKind==='inc',cur=$('aCat').value;
  const ts=$('timeSug'),tc=isInc?null:timeCats($('aDate').value);
  ts.hidden=!tc;
  if(tc){const h=`<span class="rpLbl">🕘 ${esc(tc.label)}</span>`+tc.cats.map(c=>{const ic=catIcon(c);return`<button type="button" data-tc="${esc(c)}" aria-pressed="${c===cur}">${/^\p{L}$/u.test(ic)?'':`<span aria-hidden="true">${esc(ic)}</span> `}${esc(hasGroups()?subName(c):c)}</button>`}).join('');
    if(ts._h!==h){ts._h=h;ts.innerHTML=h}}
  const ty=$('aTyp'),r=isInc||privOn?null:typRange(cur);ty.hidden=!r;
  if(r){const f=v=>v<10?numIn(round2(v)):String(Math.round(v)),lo=f(r.lo),hi=f(r.hi);
    ty.textContent=lo===hi?`di solito per ${hasGroups()?subName(cur):cur} spendi circa ${lo} €`:`di solito per ${hasGroups()?subName(cur):cur} spendi ${lo}–${hi} €`;
    ty.title=`Metà centrale delle ${r.n} spese di quest'ultimo anno in questa categoria`}
}
on('timeSug','click',ev=>{const b=ev.target.closest('[data-tc]');if(!b)return;pickMacro=null;pickAll=false;pickCat(b.dataset.tc);renderCatPick();setTimeout(updAddBtn,0)});
(()=>{
  const row=$('freqRow');
  row.addEventListener('click',async ev=>{
    const b=ev.target.closest('[data-fi]');if(!b)return;const f=freqItems[+b.dataset.fi];if(!f)return;
    if(!f.amount){$('aNote').value=f.note;$('aCat').value=f.category;$('aCat').dataset.prev=f.category;catTouched=true;$('aAmount').placeholder=numIn(f.typical);sizeAmt();toast(`${f.note||f.category}: di solito ${euro(f.typical)}, scrivi l’importo`);$('aAmount').focus();return}
    const date=$('aDate').value||todayStr();
    const e={id:newId(),date,amount:f.amount,category:f.category,note:f.note,u:now()};
    if(await checkExpense(e)==='edit'){$('aNote').value=f.note;$('aCat').value=f.category;$('aAmount').value=numIn(e.amount);$('aAmount').focus();return}
    const[Y,M]=date.split('-').map(Number),before=catMonth(e.category,Y,M);
    state.expenses.push(e);idxValid=false;
    const warn=(groupWarning(e.category,date,before,e.amount)+budgetWarning(e.category,date,before)||forecastWarning(e.category));
    persist();setSel(date);
    toast(`${f.note} · ${euro(e.amount)} aggiunta${warn}`,{label:'Annulla',fn:()=>removeItem(e.id,true)});
  });
  row.addEventListener('contextmenu',ev=>{
    const b=ev.target.closest('[data-fi]');if(!b)return;ev.preventDefault();const f=freqItems[+b.dataset.fi];if(!f)return;
    if(!confirm(`Non suggerire più “${f.note}”?`))return;
    local.freqHide=[...new Set([...(local.freqHide||[]),f.k])];writeJSON(LOCAL_KEY,local);renderFreq();toast('Non verrà più suggerita');
  });
  $('aDate').addEventListener('change',()=>{renderFreq();try{renderAddHints()}catch{}});
})();

// ---------- 4. Spese strane: doppioni e importi insoliti ----------
function typicalAmount(e){
  const cut=isoDate(new Date(Date.now()-365*864e5));
  const pool=state.expenses.filter(x=>x.id!==e.id&&!x.rec&&x.date>=cut&&x.category===e.category);
  const w=words(e.note||'')[0];
  if(w){const own=pool.filter(x=>nrm(x.note).split(' ').includes(w)).map(x=>x.amount);
    if(own.length>=4)return{label:'“'+cap(w)+'”',med:round2(median(own)),p90:quant(own,.9),max:Math.max(...own)}}
  if(pool.length>=8){const a=pool.map(x=>x.amount);return{label:e.category,med:round2(median(a)),p90:quant(a,.9),max:Math.max(...a)}}
  return null;
}
// Domanda con pulsanti espliciti (al posto di confirm, dove «Annulla» sarebbe ambiguo). Esc o chiusura = '' (nessuna scelta)
function choose(title,html,btns){
  return new Promise(res=>{
    const d=$('pickDlg');$('pickTitle').textContent=title;$('pickMsg').innerHTML=html;d.returnValue='';
    $('pickBtns').replaceChildren(...btns.map(b=>{const el=document.createElement('button');el.type='button';el.textContent=b.label;if(b.primary)el.className='primary';
      // 81: un doppio tocco non risponde anche alla domanda che si apre subito dopo (più spese annuali in fila: la seconda si salvava senza vederla)
      el.addEventListener('click',ev=>{if(b.primary&&(ev.detail>1||ev.timeStamp-choose.t<250))return;choose.t=ev.timeStamp;d.close(b.v)});return el}));
    d.addEventListener('close',()=>res(d.returnValue||''),{once:true});
    d.showModal();
  });
}
let chkResolve=null;
function checkExpense(e){
  const parts=[];let fix=0;
  const dup=state.expenses.find(x=>x.date===e.date&&Math.abs(x.amount-e.amount)<.005&&(x.category===e.category||(e.note&&nrm(x.note)===nrm(e.note))));
  if(dup)parts.push(`<p>📋 Hai già una spesa uguale in questa data: <b>${esc(dup.note||dup.category)} · ${euro(dup.amount)}</b>. È un doppione?</p>`);
  const st=typicalAmount(e);
  if(st&&e.amount>=Math.max(st.med*3,st.p90*1.5)&&e.amount-st.med>=15){
    parts.push(`<p>🔎 <b>${euro(e.amount)}</b> è molto più del solito per ${esc(st.label)}: di solito circa <b>${euro(st.med)}</b>, al massimo ${euro(st.max)}.</p>`);
    const d=round2(e.amount/100);if(d>=st.med*.3&&d<=st.max*1.5)fix=d;
  }
  if(!parts.length)return Promise.resolve('ok');
  if(fix)parts.push(`<p class="muted">Forse hai dimenticato la virgola e volevi scrivere <b>${euro(fix)}</b>?</p>`);
  $('chkMsg').innerHTML=parts.join('');
  $('chkFix').hidden=!fix;$('chkFix').textContent=fix?`Correggi in ${euro(fix)}`:'';
  $('chkOk').textContent=dup?'Sì, aggiungila lo stesso':'Sì, è giusta';
  return new Promise(res=>{chkResolve=v=>{chkResolve=null;if(v==='fix')e.amount=fix;res(v==='edit'?'edit':'ok')};$('chkDlg').showModal()});
}
(()=>{
  const done=v=>{const r=chkResolve;$('chkDlg').close();r?.(v)};
  $('chkOk').addEventListener('click',()=>done('ok'));
  $('chkFix').addEventListener('click',()=>done('fix'));
  $('chkEdit').addEventListener('click',()=>done('edit'));
  $('chkDlg').addEventListener('close',()=>{if(chkResolve)chkResolve('edit')});
})();

// ---------- 3. Previsione per categoria ----------
/* Ritmo di spesa variabile del mese, smussato con la media dei 3 mesi precedenti, più le spese già previste
   e le ricorrenti in arrivo: si simula giorno per giorno quando si supera il budget.
   A inizio mese pesa soprattutto l'abitudine dei mesi scorsi (una sola cena da 30 € nei primi giorni non vuol dire
   30 € ogni 5 giorni); man mano che il mese va avanti conta sempre di più il ritmo del mese in corso. */
// «planned»: spese con data futura già inserite nel mese (le pagine Budget le contano, gli avvisi le citano a parte)
function withPlanned(r,cs){if(r&&r.planned==null){const t=new Date(),td=todayStr();r.planned=round2(expMonth(t.getFullYear(),t.getMonth()+1).reduce((a,e)=>e.date>td&&cs.has(e.category)?a+e.amount:a,0))}return r}
function catForecast(c){const cs=new Set([c]),b=state.budgets[c];return withPlanned(forecastFor(cs,isSubLimit(c)?b:effB('c:'+c,b)),cs)}
function groupForecast(g){const cs=new Set(groupCats(g.id));return withPlanned(forecastFor(cs,effB('g:'+g.id,g.budget)),cs)}
/* Stagionalità: confronta lo stesso mese degli anni scorsi (fino a 2) con i 3 mesi che lo precedevano.
   Es. se a dicembre di solito si spende il 40% in più che in settembre–novembre, il fattore è 1,4.
   Serve almeno un anno di storia per quelle categorie; altrimenti 1 (nessun effetto). */
function seasonFactor(cs,Y,M){
  const has=x=>cs.has(x),varSum=(py,pm)=>{const a=expMonth(py,pm).filter(e=>has(e.category)&&!isFixedExp(e));return a.length?sum(a):null};
  let r=0,n=0;
  for(let k=1;k<=2;k++){
    const ly=varSum(Y-k,M);if(ly==null)continue;
    let base=0,bn=0;
    for(let j=1;j<=3;j++){const dd=new Date(Y-k,M-1-j,1),py=dd.getFullYear(),pm=dd.getMonth()+1,v=varSum(py,pm);if(v!=null){base+=v/new Date(py,pm,0).getDate();bn++}}
    if(bn<2||base<=0)continue;
    r+=(ly/new Date(Y-k,M,0).getDate())/(base/bn);n++;
  }
  if(!n)return 1;
  const f=Math.min(2.5,Math.max(.5,r/n));
  return Math.abs(f-1)<.1?1:Math.round(f*100)/100;
}
const seasonTxt=f=>f&&f.season&&Math.abs(f.season-1)>=.15?` · ${aMon(MONTHS[m-1].toLowerCase())} di solito ${f.season>1?'+':'−'}${Math.round(Math.abs(f.season-1)*100)}%`:'';
function forecastFor(cs,b){
  const t=new Date(),Y=t.getFullYear(),M=t.getMonth()+1,has=x=>cs.has(x);
  if(!b||y!==Y||m!==M)return null;
  const today=todayStr(),cur=today.slice(0,7),dim=new Date(Y,M,0).getDate(),d=t.getDate();
  const exps=expMonth(Y,M).filter(e=>has(e.category));
  const spent=round2(exps.reduce((a,e)=>e.date<=today?a+e.amount:a,0));
  const fx=fixedCats(),fixedIn=[...cs].filter(c=>fx.has(c));
  const variable=exps.reduce((a,e)=>!isFixedExp(e)&&e.date<=today?a+e.amount:a,0);
  let hist=0,hn=0,once=true,monthly=0;const days=[];
  for(let k=1;k<=3;k++){const dd=new Date(Y,M-1-k,1),py=dd.getFullYear(),pm=dd.getMonth()+1,arr=expMonth(py,pm).filter(e=>has(e.category)&&!isFixedExp(e));
    if(arr.length){hist+=sum(arr)/new Date(py,pm,0).getDate();hn++;monthly+=sum(arr);if(arr.length>1)once=false;days.push(+arr[0].date.slice(8))}}
  once=once&&hn>0;monthly=hn?monthly/hn:0;
  if(d<4&&!hn&&!fixedIn.length)return{b,spent,proj:null,overDay:null,over:spent>b};
  const nVar=exps.filter(e=>!isFixedExp(e)&&e.date<=today).length;
  // con meno di 4 spese nel mese il ritmo attuale è poco indicativo: per i giorni che restano vale l'abitudine dei mesi scorsi
  // l'abitudine dei mesi scorsi corretta per la stagione (es. dicembre con i regali, agosto con le vacanze)
  const season=hn?seasonFactor(cs,Y,M):1,usual=hn?hist/hn*season:0;
  const W=Math.max(7,dim-d),rate=hn?(nVar<4?usual:(variable+usual*W)/(d+W)):variable/Math.max(d,1);
  const extra={};
  for(const e of exps)if(e.date>today){const dd=+e.date.slice(8);extra[dd]=(extra[dd]||0)+e.amount}
  ensureIdx();for(const r of state.recurring)if(has(r.category)&&r.start<=cur&&(!r.end||r.end>=cur)){const dd=Math.min(r.day,dim);if(dd>d&&!state.tomb[`r_${r.id}_${cur}`]&&!recIds.has(`r_${r.id}_${cur}`))extra[dd]=(extra[dd]||0)+r.amount}
  // spese fisse inserite a mano (es. mutuo): se questo mese non c'è ancora e nessuna ricorrente la copre, arriva come al solito
  for(const c of fixedIn){if(fixedPaid(c,Y,M)||state.recurring.some(r=>r.category===c&&r.start<=cur&&(!r.end||r.end>=cur)))continue;
    const f=fx.get(c),dd=Math.min(dim,Math.max(d+1,f.day));if(dd>d)extra[dd]=(extra[dd]||0)+f.amount}
  const fixedLeft=Object.values(extra).reduce((a,v)=>a+v,0);
  /* Spesa "una volta al mese" (mutuo, affitto, assicurazione…): nei mesi scorsi c'era al massimo un pagamento.
     Niente ritmo giornaliero: se questo mese è già stato pagato o è già previsto non si aggiunge altro,
     altrimenti si conta un pagamento come al solito, nel giorno in cui di solito arriva. */
  let dayRate=rate;
  if(once||(!hn&&fixedIn.length)){dayRate=0;if(once)
    if(!nVar&&!fixedLeft){days.sort((a,b)=>a-b);const dd=Math.min(dim,Math.max(d+1,days[days.length>>1]||d+1));if(dd>d)extra[dd]=(extra[dd]||0)+monthly}}
  let cum=spent,overDay=null;
  for(let dd=d+1;dd<=dim;dd++){cum+=dayRate+(extra[dd]||0);if(overDay==null&&spent<=b&&cum>b+.005)overDay=dd}
  const allFixed=fixedIn.length===cs.size;
  if(allFixed&&!monthly)monthly=fixedIn.reduce((a,c)=>a+fx.get(c).amount,0);
  return{b,spent,proj:round2(cum),overDay,over:spent>b,rate:dayRate,fixedLeft,daysLeft:dim-d,hist:hn>0||allFixed,once:once||allFixed,monthly:round2(monthly),season:dayRate?season:1};
}
function forecastWarning(c){
  // prima il budget vero (il gruppo), poi il sotto-limite: come budgetWarning/groupWarning
  const g=grpOf(c),fg=g&&g.budget?groupForecast(g):null;
  if(fg&&fg.overDay&&!fg.over)return` — a questo ritmo superi il budget "${g.name}" verso il ${fg.overDay} ${MONTHS[m-1].toLowerCase()}`;
  const f=catForecast(c);
  return f&&f.overDay&&!f.over?` — a questo ritmo superi il ${isSubLimit(c)?'sotto-limite':'budget'} "${c}" verso il ${f.overDay} ${MONTHS[m-1].toLowerCase()}`:'';
}

// Avviso stagionale: confronta il mese (dell'anno scorso e di 2 anni fa) con i 3 mesi prima, categoria per categoria
function seasonTip(add,Y,M,d,dim){
  let TY=Y,TM=M,when='questo mese';
  if(d>=dim-9){TM=M%12+1;TY=M===12?Y+1:Y;when='il prossimo mese'}else if(d>7)return;
  const per=Object.create(null);let yrs=0,lyT=0,baseT=0;
  for(let k=1;k<=2;k++){
    const ly=expMonth(TY-k,TM).filter(e=>!isFixedExp(e));if(!ly.length)continue;
    const bm=[];for(let j=1;j<=3;j++){const dd=new Date(TY-k,TM-1-j,1),a=expMonth(dd.getFullYear(),dd.getMonth()+1).filter(e=>!isFixedExp(e));if(a.length)bm.push(a)}
    if(bm.length<2)continue;yrs++;
    const c1=Object.create(null),c0=Object.create(null);for(const e of ly)c1[e.category]=(c1[e.category]||0)+e.amount;
    for(const a of bm)for(const e of a)c0[e.category]=(c0[e.category]||0)+e.amount/bm.length;
    for(const c of new Set([...Object.keys(c1),...Object.keys(c0)]))per[c]=(per[c]||0)+(c1[c]||0)-(c0[c]||0);
    lyT+=sum(ly);baseT+=bm.reduce((a,x)=>a+sum(x),0)/bm.length;
  }
  if(!yrs||baseT<=0)return;
  const extra=(lyT-baseT)/yrs,ratio=lyT/baseT,mon=MONTHS[TM-1].toLowerCase();
  if(ratio<1.2||extra<50)return;
  const top=Object.entries(per).map(([c,v])=>[c,v/yrs]).filter(x=>x[1]>=20).sort((a,b)=>b[1]-a[1]).slice(0,3);
  add({id:`season:${ym(TY,TM)}`,kind:'tip',icon:'🗓️',score:400+extra,text:`${cap(when)} è <b>${mon}</b>: di solito spendi circa il <b>${Math.round((ratio-1)*100)}% in più</b> degli altri mesi (circa <b>${euro(Math.round(extra))}</b> in più)${top.length?`, soprattutto per ${top.map(([c,v])=>`${esc(c)} (+${euro(Math.round(v))})`).join(', ')}`:''}. Conviene tenerli da parte: le previsioni dei budget ne tengono già conto.`});
}
// Rincari: una spesa che torna ogni mese con lo stesso importo (abbonamento, telefono, assicurazione…) e che nelle ultime settimane costa di più.
// Le spese create dalle ricorrenti sono escluse: il loro importo lo cambi tu.
function priceUps(Y,M){
  const td=todayStr(),recent=isoDate(new Date(Date.now()-45*864e5)),by=new Map();
  for(let k=13;k>=0;k--){const dd=new Date(Y,M-1-k,1);for(const e of expMonth(dd.getFullYear(),dd.getMonth()+1)){
    if(e.rec||e.date>td||!(e.amount>0))continue;const n=e.note?oddNrm(e):nrm(e.note);if(n.length<3)continue;   // nome normalizzato in memoria (stesso risultato di nrm)
    const key=n+'|'+e.category;let a=by.get(key);if(!a)by.set(key,a=[]);a.push(e)}}
  const mi=d=>+d.slice(0,4)*12+ +d.slice(5,7),out=[];
  for(const arr of by.values()){
    if(arr.length<4)continue;arr.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0);
    const last=arr[arr.length-1];if(last.date<recent)continue;
    // circa una volta al mese negli ultimi addebiti: si tollera un mese saltato o un addebito che scivola al 30 del mese prima
    const tl=arr.slice(-8),dd=(a,b)=>(new Date(b.date)-new Date(a.date))/864e5;let monthly=true;
    for(let i=1;i<tl.length;i++){const g=dd(tl[i-1],tl[i]);if(g<18||g>66){monthly=false;break}}
    if(!monthly)continue;arr.splice(0,arr.length-tl.length);
    let j=arr.length-1;while(j>0&&Math.abs(arr[j-1].amount-last.amount)<.005)j--;     // da quando costa così
    if(j===0||arr.length-j>3)continue;                                                  // mai cambiato, o rincaro già vecchio
    const before=arr.slice(Math.max(0,j-6),j),old=before[before.length-1].amount;
    if(before.length<3||!before.every(e=>Math.abs(e.amount-old)<.005))continue;        // prima: sempre lo stesso importo
    const diff=round2(last.amount-old);if(diff<.5||diff<old*.03)continue;
    out.push({name:last.note,old,now:last.amount,since:arr[j].date,year:round2(diff*12)});
  }
  return out.sort((a,b)=>b.year-a.year);
}
// ---------- 7. Avvisi e consigli ----------
const STREAMING=/netflix|spotify|disney|prime video|amazon prime|dazn|now tv|\bsky\b|apple\.com|apple (?:tv|music|one|arcade)|icloud|youtube|audible|infinity|paramount|tim vision|timvision|crunchyroll/i;
let tipActs=new Map(),tipsAll=false;
// ---- 3. Spese fuori dal solito: una singola spesa molto più alta di quelle con lo stesso nome (bollette, negozi)
//      o la più grande di sempre in una categoria. Solo spese degli ultimi 10 giorni, già avvenute.
const oddNrmC=new Map(),oddNrm=e=>{const k=e.note||'';let v=oddNrmC.get(k);if(v===undefined){if(oddNrmC.size>5000)oddNrmC.clear();v=nrm(k);oddNrmC.set(k,v)}return v};   // nome normalizzato: i nomi si ripetono, ognuno si calcola una volta sola
function oddSpends(Y,M){
  const today=todayStr(),from=isoDate(new Date(Y,M-1,new Date().getDate()-10)),key=`${hrGen}|${today}`;
  if(oddSpends.memo?.key===key)return oddSpends.memo.v;
  // prima le spese recenti, poi lo storico solo per i loro nomi e categorie (niente giro completo su tutto)
  const recent=[];for(let k=0;k<=1;k++){const dd=new Date(Y,M-1-k,1);for(const e of expMonth(dd.getFullYear(),dd.getMonth()+1))if(e.date>=from&&e.date<=today&&e.amount>0)recent.push(e)}
  const out=[];if(!recent.length){oddSpends.memo={key,v:out};return out}
  const notes=new Set(recent.map(oddNrm).filter(n=>n.length>=3)),cats=new Set(recent.filter(e=>!e.rec&&!isFixedExp(e)).map(e=>e.category));
  const byNote=new Map(),byCat=new Map();
  for(let k=0;k<=12;k++){const dd=new Date(Y,M-1-k,1);for(const e of expMonth(dd.getFullYear(),dd.getMonth()+1)){
    if(e.date>today||e.amount<=0)continue;
    if(e.note){const n=oddNrm(e);if(notes.has(n))(byNote.get(n)||byNote.set(n,[]).get(n)).push(e)}
    if(cats.has(e.category)&&!e.rec)(byCat.get(e.category)||byCat.set(e.category,[]).get(e.category)).push(e)}}
  const seen=new Set();
  for(const e of recent.sort((a,b)=>b.amount-a.amount)){
    // B5-2: prima i controlli che non costano nulla (servono tutti per l'avviso: +25 € sul solito, almeno 100 € per la categoria,
    // nome o categoria non già segnalati), poi gli storici. Stesso risultato, senza rifiltrare un anno di spese per ogni caffè
    const n=oddNrm(e),prevN=n.length>=3&&e.amount>=25&&!seen.has(n)?(byNote.get(n)||[]).filter(x=>x!==e&&x.date<e.date).sort((a,b)=>a.date<b.date?-1:1).slice(-6):[];
    if(prevN.length>=3){const v=prevN.map(x=>x.amount),md=median(v),spread=median(v.map(x=>Math.abs(x-md)))/md;
      // solo importi di solito stabili (bollette, abbonamenti, rate): per negozi come Amazon le cifre variano sempre
      // stagionale: un anno fa, nello stesso periodo, era già così alta (riscaldamento, condizionatore) → niente avviso
      const ly=(byNote.get(n)||[]).some(x=>x!==e&&x.amount>=e.amount*.75&&Math.abs(+e.date.slice(0,4)*12+ +e.date.slice(5,7)-(+x.date.slice(0,4)*12+ +x.date.slice(5,7))-12)<=1);
      if(spread<=.15&&e.amount>=md*1.5&&e.amount-md>=25&&!ly&&!seen.has(n)){seen.add(n);out.push({e,kind:'note',usual:round2(md),n:prevN.length});continue}}
    if(e.rec||e.amount<100||seen.has('c:'+e.category)||isFixedExp(e))continue;
    const prevC=(byCat.get(e.category)||[]).filter(x=>x!==e&&x.date<e.date);
    if(prevC.length>=8){const md=median(prevC.map(x=>x.amount)),mx=Math.max(...prevC.map(x=>x.amount));
      if(e.amount>mx&&e.amount>=md*3&&e.amount>=100&&!seen.has('c:'+e.category)){seen.add('c:'+e.category);out.push({e,kind:'cat',usual:round2(md),max:round2(mx)})}}
  }
  oddSpends.memo={key,v:out};return out;
}
// ---- 5. Budget che si adattano: se da 3 mesi un budget è sempre superato (o usato poco), propone una cifra realistica
function budgetFixes(Y,M){
  const months=[];for(let k=1;k<=3;k++){const dd=new Date(Y,M-1-k,1),py=dd.getFullYear(),pm=dd.getMonth()+1;if(expMonth(py,pm).length)months.push([py,pm])}
  if(months.length<3)return[];
  // un budget cambiato (o creato) dopo l'inizio dei 3 mesi non si giudica ancora: i mesi prima avevano un'altra cifra
  const from=new Date(months[2][0],months[2][1]-1,1).getTime()+7*864e5;
  const spentIn=cs=>months.map(([py,pm])=>round2(expMonth(py,pm).reduce((a,e)=>cs.has(e.category)?a+e.amount:a,0)));
  const out=[],check=(name,b,cs,apply,id,since)=>{
    if(since>from)return;
    const v=spentIn(cs),md=median(v),mx=Math.max(...v);
    if(v.every(x=>x>b)&&md>=b*1.1&&md-b>=15){const sugg=Math.ceil(md/10)*10;out.push({id,name,b,v,sugg,up:true,apply})}
    else if(v.every(x=>x<b*.6)&&b-mx>=20){
      // le bollette cambiano con la stagione: non si consiglia di abbassare se nell'ultimo anno un mese è arrivato vicino al budget
      let yMx=0,older=0;for(let k=1;k<=12;k++){const dd=new Date(Y,M-1-k,1),py=dd.getFullYear(),pm=dd.getMonth()+1,s=expMonth(py,pm).reduce((a,e)=>cs.has(e.category)?a+e.amount:a,0);yMx=Math.max(yMx,s);if(k>3)older+=s}
      if(yMx>=b*.9)return;
      // categoria nuova (nessuna spesa prima dei 3 mesi): troppo presto per dire che il budget è troppo alto
      if(!(older>0)&&v[v.length-1]<=0)return;
      // margine del 10% anche sul mese più caro dell'ultimo anno (bollette d'inverno)
      const sugg=Math.max(10,Math.ceil(Math.max(mx,yMx)*1.1/10)*10);if(sugg<b)out.push({id,name,b,v,sugg,up:false,apply})}
  };
  for(const g of state.groups)if(g.budget)check(g.name,g.budget,new Set(groupCats(g.id)),x=>{g.budget=x;g.u=nowFor(g);markBud('g:'+g.id)},'g:'+g.id,budSince('g:'+g.id));
  for(const[c,b]of activeBudgets())check(c,b,new Set([c]),x=>{state.budgets[c]=x;stamp('budgets',c);markBud('c:'+c)},'c:'+c,budSince('c:'+c));
  return out.sort((a,b)=>Math.abs(b.sugg-b.b)-Math.abs(a.sugg-a.b));
}
// Abbonamenti: ricorrenti di abbonamento o streaming, più i pagamenti di streaming dei mesi scorsi (pExp) presenti in quasi tutti i mesi.
// Usata dagli «Avvisi e consigli» e da Analisi › Domande (stesso elenco).
function subsFound(pExp,cur,N){
  const subs=new Map();
  for(const r of state.recurring)if((r.end===''||r.end>=cur)&&(/abbonam|stream/i.test(r.category)||STREAMING.test(r.note)))subs.set(nrm(r.note||r.category),{name:r.note||r.category,amount:r.amount});
  const g=new Map();for(const e of pExp){if(e.rec||!STREAMING.test(e.note))continue;const k=nrm(e.note);(g.get(k)||g.set(k,[]).get(k)).push(e)}
  // importo dell'ULTIMO pagamento (non la mediana): dopo un rincaro il totale al mese deve essere quello di oggi
  for(const[k,arr]of g)if(!subs.has(k)&&new Set(arr.map(e=>e.date.slice(0,7))).size>=Math.min(3,N)){const lt=arr.reduce((p,q)=>q.date>p.date?q:p);subs.set(k,{name:lt.note,amount:round2(lt.amount)})}
  return subs;
}
function buildTips(){
  const tips=[],t=new Date(),Y=t.getFullYear(),M=t.getMonth()+1,d=t.getDate(),dim=new Date(Y,M,0).getDate(),mon=MONTHS[M-1].toLowerCase(),cur=ym(Y,M);
  const add=x=>tips.push(x);
  // 0) proposta di organizzare le categorie
  if(!hasGroups()&&!local.orgAsked){tipActs.set('org',openOrg);add({id:'org',kind:'tip',icon:'🗂️',score:2000,act:'Vedi la proposta',text:`<b>Novità: gruppi.</b> Organizza le spese in Mutuo, Spesa, Trasporto, Bollette, Cena fuori, Salute… con sottocategorie e un budget per ognuno.`})}
  // a) budget già superati o che verranno superati (gruppi e categorie)
  for(const g of state.groups){
    if(!g.budget)continue;const f=groupForecast(g);if(!f)continue;if(!f.over&&f.overDay&&(/bollett|utenz|mutuo|affitt|assicur/i.test(g.name)||(f.spent<=0&&d<=5)))continue;
    if(f.over)add({id:`over:g:${g.id}:${cur}`,kind:'alert',icon:'⚠️',score:1100,text:`Hai già superato il budget <b>${esc(g.name)}</b>: finora ${euro(f.spent)} su ${euro(f.b)}${f.planned>0?` (più ${euro(f.planned)} già programmati)`:''}.`});
    else if(f.overDay){const perDay=Math.max(0,(f.b-f.spent-f.fixedLeft)/Math.max(1,f.daysLeft));
      add({id:`fc:g:${g.id}:${cur}`,kind:'alert',icon:'📈',score:950,text:`Rischi di superare il budget <b>${esc(g.name)}</b> verso il <b>${f.overDay} ${mon}</b>: finora hai speso ${euro(f.spent)} su ${euro(f.b)} e, ${f.hist?(f.season>1.05?`con quanto spendi di solito ${aMon(mon)}`:'con quanto spendi di solito'):'a questo ritmo'}, a fine mese arriveresti a circa <b>${euroInt(f.proj)}</b>. `+(f.once?`Di solito è un solo pagamento da circa <b>${euro(f.monthly)}</b> al mese: se l’importo è cambiato, aggiorna il budget.`:perDay>=1?`Per restarci dentro: circa <b>${euro(perDay)} al giorno</b> fino a fine mese.`:(f.b-f.spent-f.fixedLeft>.005?`Ti restano solo <b>${euro(f.b-f.spent-f.fixedLeft)}</b> fino a fine mese.`:`Le spese già in programma (${euro(f.fixedLeft)}) occupano già tutto il budget.`))})}
  }
  // categorie «a bolletta» (al massimo un pagamento al mese): la previsione giorno per giorno non ha senso
  const BILL_RX=/bollett|luce|gas\b|acqua|utenz|energia|telefon|internet|condomin|assicur|mutuo|affitt|rata/i;
  const fewPay=c=>{if(BILL_RX.test(c+' '+(grpOf(c)?.name||'')))return true;let n=0;for(let k=1;k<=3;k++){const dd=new Date(Y,M-1-k,1);for(const e of expMonth(dd.getFullYear(),dd.getMonth()+1))if(e.category===c)n++}return n>0&&n<=3};
  for(const[c]of activeBudgets()){
    const f=catForecast(c);if(!f)continue;if(!f.over&&f.overDay&&(fewPay(c)||(f.spent<=0&&d<=5)))continue;   // nei primi giorni, senza ancora spese, nessuna previsione
    if(f.over)add({id:`over:${c}:${cur}`,kind:'alert',icon:'⚠️',score:1000,text:`Hai già superato il budget <b>${esc(catBudLabel(c))}</b>: finora ${euro(f.spent)} su ${euro(f.b)}${f.planned>0?` (più ${euro(f.planned)} già programmati)`:''}.`});
    else if(f.overDay){const perDay=Math.max(0,(f.b-f.spent-f.fixedLeft)/Math.max(1,f.daysLeft));
      add({id:`fc:${c}:${cur}`,kind:'alert',icon:'📈',score:900,text:`Rischi di superare il budget <b>${esc(catBudLabel(c))}</b> verso il <b>${f.overDay} ${mon}</b>: finora hai speso ${euro(f.spent)} su ${euro(f.b)} e, ${f.hist?(f.season>1.05?`con quanto spendi di solito ${aMon(mon)}`:'con quanto spendi di solito'):'a questo ritmo'}, a fine mese arriveresti a circa <b>${euroInt(f.proj)}</b>. `+(f.once?`Di solito è un solo pagamento da circa <b>${euro(f.monthly)}</b> al mese: se l’importo è cambiato, aggiorna il budget.`:perDay>=1?`Per restarci dentro: circa <b>${euro(perDay)} al giorno</b> fino a fine mese.`:(f.b-f.spent-f.fixedLeft>.005?`Ti restano solo <b>${euro(f.b-f.spent-f.fixedLeft)}</b> fino a fine mese.`:`Le spese già in programma (${euro(f.fixedLeft)}) occupano già tutto il budget.`))})}
  }
  // a1b) sotto-limiti superati: avviso più debole di quelli dei budget veri (il gruppo può essere ancora a posto)
  if(hasGroups())for(const[c,b]of Object.entries(state.budgets)){
    if(!(b>0)||!isSubLimit(c))continue;const v=catMonth(c,Y,M);if(v<=b)continue;const g=grpOf(c),gv=groupSpent(g,Y,M),gb=effB('g:'+g.id,g.budget,Y,M);   // 86: gruppo con il riporto
    add({id:`sub:${c}:${cur}`,kind:'alert',icon:'⚠️',score:400,text:`<b>${esc(c)}</b> ha superato il sotto-limite: ${euro(v)} su ${euro(b)}. `+(gv>gb?`Anche il gruppo <b>${esc(g.name)}</b> è oltre il budget (${euro(gv)} su ${euro(gb)}).`:`Il gruppo <b>${esc(g.name)}</b> è ancora a posto (${euro(gv)} su ${euro(gb)}).`)});
  }
  // a2) mese "caro" in arrivo secondo la stagione (regali a dicembre, vacanze ad agosto…): nei primi giorni del mese per questo mese, negli ultimi 10 per il prossimo
  try{seasonTip(add,Y,M,d,dim)}catch(err){logError(err,'avviso stagione')}
  // a3) abbonamenti e spese fisse che costano di più (stesso importo per mesi, poi un rincaro)
  let pups=[];try{pups=priceUps(Y,M)}catch(err){logError(err,'rincari')}
  try{for(const x of pups.slice(0,2))add({id:`pu:${nrm(x.name)}:${x.now}`,kind:'alert',icon:'🔺',score:600+x.year,text:`<b>${esc(x.name)}</b> costa di più: da ${euro(x.old)} a <b>${euro(x.now)}</b> al mese, dal ${itDate(x.since)}. Sono <b>${euro(x.year)} in più l'anno</b>: se non te l'aspettavi, controlla l'offerta o cerca un'alternativa.`})}catch(err){logError(err,'avviso rincari')}
  // a4) spese fuori dal solito (la categoria non riceve anche l'avviso generico «più del solito»)
  const oddCats=new Set();
  try{const pu=new Set(pups.map(x=>nrm(x.name)));
    for(const x of oddSpends(Y,M).filter(x=>!pu.has(nrm(x.e.note))).slice(0,2)){const e=x.e,nm=esc(e.note||e.category);oddCats.add(e.category);
      add({id:`odd:${e.id}:${e.amount}`,kind:'alert',icon:'🧐',score:650,text:x.kind==='note'
        ?`<b>${nm}</b> del ${itDate(e.date)}: <b>${euro(e.amount)}</b>, di solito ${euro(x.usual)} (${pct1((e.amount/x.usual-1)*100)} in più). Se non te lo aspettavi, controlla che sia giusto.`
        :`Spesa insolita in <b>${esc(e.category)}</b>: ${nm} del ${itDate(e.date)}, <b>${euro(e.amount)}</b>. È la più alta dell'ultimo anno in questa categoria (di solito ${euro(x.usual)}, finora al massimo ${euro(x.max)}).`})}}catch(err){logError(err,'spese insolite')}
  // a5) budget da aggiustare
  try{for(const x of budgetFixes(Y,M).slice(0,2)){
    // un solo avviso per budget: «superato anche questo mese» entra nel consiglio
    const oid=`over:${x.id.startsWith('c:')?x.id.slice(2):x.id}:${cur}`,oi=x.up?tips.findIndex(t=>t.id===oid):-1,nowOver=oi>=0;if(nowOver)tips.splice(oi,1);
    const tid=`bfix:${x.id}:${x.b}`;tipActs.set(tid,()=>{x.apply(x.sugg);save();toast(`Budget ${x.name}: ${euro(x.sugg)} al mese`)});
    const v=x.v.slice().reverse().map(euro).join(', ');   // dal mese più vecchio al più recente
    add({id:tid,kind:'tip',icon:x.up?'📏':'✂️',score:x.up?450:120,act:`Porta a ${euro(x.sugg)}`,text:x.up
      ?`Il budget <b>${esc(x.name)}</b> (${euro(x.b)}) è superato da 3 mesi (${v})${nowOver?' e anche questo mese':''}. Un budget realistico è <b>${euro(x.sugg)}</b>: così l'avviso torna utile, e puoi provare ad abbassarlo piano piano.`
      :`Il budget <b>${esc(x.name)}</b> (${euro(x.b)}) negli ultimi 3 mesi l'hai usato poco (${v}). Portalo a <b>${euro(x.sugg)}</b>: ${artI(euro(x.b-x.sugg))} ${euro(x.b-x.sugg)} in più al mese puoi metterli da parte.`})}}catch(err){logError(err,'budget da aggiustare')}
  // a6) spese che arrivano una volta l'anno
  // D77: una spesa che hai già messo tra le spese annuali (stessa categoria e stesso mese, o pagamento già collegato) ha già il suo
  // accantonamento: niente secondo consiglio «metti da parte» per la stessa spesa
  try{const AL=annList(),AI=annIds();for(const x of yearlySpends().filter(x=>!AI.has(x.lastId)&&!AL.some(a=>annSame(a,x))).slice(0,2))add({id:`yr:${nrm(x.name)}:${x.when}`,kind:'tip',icon:'🗓️',score:x.inM<=2?800:300+x.amt/10,
    text:`<b>${esc(x.name)}</b> arriva una volta l'anno: circa <b>${euro(x.amt)}</b> ${aMon(x.when)}${x.inM===1?' (il mese prossimo)':` (tra ${x.inM} mesi)`}. ${x.inM===1?`Tieni da parte <b>${euro(x.amt)}</b> per il mese prossimo.`:`Metti da parte <b>${euro(x.per)} al mese</b> e non ti coglie di sorpresa.`}`})}catch(err){logError(err,'spese annuali')}
  // a7) abbonamenti nuovi
  try{for(const e of newSubs().slice(0,2)){const tid=`nsub:${e.id}`;tipActs.set(tid,()=>recFromExpense(e));
    add({id:tid,kind:'tip',icon:'🆕',score:600,act:'Rendila ricorrente',
      text:`Nuovo abbonamento: <b>${esc(e.note||e.category)}</b>, ${euro(e.amount)} il ${itDate(e.date)} (${euro(e.amount*12)} l'anno). Se era una prova gratuita che non ti serve, ricordati di disdirlo.`})}}catch(err){logError(err,'abbonamenti nuovi')}
  // mesi completi precedenti con dati
  const prev=[];for(let k=1;k<=3;k++){const dd=new Date(Y,M-1-k,1),py=dd.getFullYear(),pm=dd.getMonth()+1;if(expMonth(py,pm).length)prev.push([py,pm])}
  if(prev.length>=2){
    const N=prev.length,pExp=prev.flatMap(([py,pm])=>expMonth(py,pm)),varExp=pExp.filter(e=>!isFixedExp(e));
    const byCat=Object.create(null);for(const e of varExp)(byCat[e.category]??=[]).push(e);
    const avgCat=c=>(byCat[c]||[]).reduce((a,e)=>a+e.amount,0)/N;
    // b) categorie in forte aumento questo mese
    if(d>=10){
      const td=todayStr(),curBy=Object.create(null),curN=Object.create(null),curMx=Object.create(null);for(const e of expMonth(Y,M))if(e.date<=td&&!isFixedExp(e)){const c=e.category;curBy[c]=(curBy[c]||0)+e.amount;curN[c]=(curN[c]||0)+1;curMx[c]=Math.max(curMx[c]||0,e.amount)}
      // il "solito" tiene conto della stagione: a dicembre spendere di più al ristorante è normale
      Object.entries(curBy).map(([c,v])=>({c,proj:v/d*dim,avg:avgCat(c)*seasonFactor(new Set([c]),Y,M)})).filter(x=>curN[x.c]>=3&&curMx[x.c]<=curBy[x.c]*.6&&x.avg>=30&&x.proj>=x.avg*1.4&&x.proj-x.avg>=30&&!state.budgets[x.c]&&!oddCats.has(x.c)&&!/mutuo|affitt|\brata|finanziam|prestit/i.test(x.c))
        .sort((a,b)=>(b.proj-b.avg)-(a.proj-a.avg)).slice(0,2)
        .forEach(x=>add({id:`up:${x.c}:${cur}`,kind:'alert',icon:'📊',score:700,text:`<b>${esc(x.c)}</b>: questo mese stai spendendo più del solito, a fine mese circa ${euro(x.proj)} contro ${euro(x.avg)} di solito${x.avg!==avgCat(x.c)?` ${aMon(mon)}`:''}.`}));
    }
    // c) tante piccole spese (non quelle necessarie: la spesa al supermercato non si «dimezza»)
    const needs=needSet();
    for(const[c,arr]of Object.entries(byCat)){if(needs.has(c))continue;
      const per=arr.length/N,monthly=arr.reduce((a,e)=>a+e.amount,0)/N;
      if(median(arr.map(e=>e.amount))<=10&&per>=8&&monthly>=20)
        add({id:`small:${c}`,kind:'tip',icon:'☕',score:monthly*6,text:`<b>${esc(c)}</b>: circa ${Math.round(per)} piccole spese al mese, in media <b>${euro(monthly)} al mese</b> (${euro(monthly*12)} l'anno). Dimezzandole risparmieresti circa <b>${euro(monthly*6)} l'anno</b>.`});
    }
    // d) abbonamenti
    const subs=subsFound(pExp,cur,N);
    if(subs.size>=2){const list=[...subs.values()],tot=round2(list.reduce((a,x)=>a+x.amount,0));
      add({id:`subs:${list.map(x=>nrm(x.name)).sort().join(',')}`,kind:'tip',icon:'📺',score:tot*12*.3,text:`Hai <b>${list.length} abbonamenti</b> per <b>${euro(tot)} al mese</b> (${euro(tot*12)} l'anno): ${list.map(x=>esc(x.name)).join(', ')}. Li usi davvero tutti?`})}
    // e) giorno della settimana in cui si spende di più
    // per ogni giorno della settimana si toglie il giorno più caro: un acquisto una tantum (un divano di sabato) non fa una abitudine
    const since=isoDate(new Date(Y,M-1,d-90)),dayT=new Map(),per=[[],[],[],[],[],[],[]],wdNeed=needSet();   // la spesa al supermercato si fa per forza un giorno: non è un'abitudine da correggere
    const td=todayStr();for(let k=0;k<=4;k++){const dd=new Date(Y,M-1-k,1);for(const e of expMonth(dd.getFullYear(),dd.getMonth()+1))if(e.date>=since&&e.date<td&&!isFixedExp(e)&&!e.rec&&!wdNeed.has(e.category))dayT.set(e.date,(dayT.get(e.date)||0)+e.amount)}
    for(let i=1;i<=90;i++){const dt=new Date(Y,M-1,d-i);per[dt.getDay()].push(dayT.get(isoDate(dt))||0)}
    const avgW=per.map(a=>{if(a.length<3)return 0;const t=a.slice().sort((x,y)=>x-y).slice(0,-1);return t.reduce((x,y)=>x+y,0)/t.length}),mx=avgW.indexOf(Math.max(...avgW)),others=avgW.filter((_,i)=>i!==mx),oAvg=others.reduce((a,b)=>a+b,0)/6;
    // lo stesso giorno deve essere il più caro in almeno 2 dei 3 mesi: altrimenti è solo rumore
    const wins=[0,30,60].filter(o=>{const w=[0,0,0,0,0,0,0];for(let i=1+o;i<=30+o;i++){const dt=new Date(Y,M-1,d-i);w[dt.getDay()]+=dayT.get(isoDate(dt))||0}return w.indexOf(Math.max(...w))===mx}).length;
    if(wins>=2&&oAvg>0&&avgW[mx]>=oAvg*1.8&&avgW[mx]-oAvg>=10){const dn=['la domenica','il lunedì','il martedì','il mercoledì','il giovedì','il venerdì','il sabato'][mx];
      add({id:`wd:${mx}`,kind:'tip',icon:'📅',score:(avgW[mx]-oAvg)*52*.2,text:`${cap(dn)} spendi in media <b>${euro(avgW[mx])}</b>, ${(avgW[mx]/oAvg).toFixed(1).replace('.',',')} volte gli altri giorni. Vale la pena programmare prima cosa ti serve.`})}
    // f) quanto si risparmia
    const inc=prev.reduce((a,[py,pm])=>a+gInc(py,pm),0),sp=prev.reduce((a,[py,pm])=>a+totalMonth(py,pm),0);
    if(inc>0){const rate=(inc-sp)/inc;
      if(rate<.1)add({id:`save:${cur}`,kind:'alert',icon:'💡',score:500,text:`Negli ultimi ${N} mesi hai ${rate<0?'speso più delle entrate':'risparmiato solo '+ilPct(pct1(rate*100))+' delle entrate'} (${rate<0?euro((sp-inc)/N)+' al mese in più':euro((inc-sp)/N)+' al mese'}). Un traguardo comune è mettere da parte almeno il 10–20%: i consigli qui sotto possono aiutarti.`});
      else if(rate>=.2)add({id:`good:${cur}`,kind:'good',icon:'🎉',score:20,text:`Ottimo: negli ultimi ${N} mesi hai risparmiato il <b>${pct1(rate*100)}</b> delle entrate, circa ${euro((inc-sp)/N)} al mese.`})}
    // g) fondo emergenze
    if(!state.goals.some(x=>/emergenz|imprevist|riserva|scorta/i.test(x.name))){
      const target=Math.max(500,Math.round(sp/N*3/100)*100);
      tipActs.set('goal:emerg',()=>{$('btnNewGoal').click();$('gName').value='Fondo emergenze';$('gTarget').value=numIn(target)});
      add({id:'goal:emerg',kind:'tip',icon:'🛟',score:60,act:'Crea l’obiettivo',text:`Non hai ancora un <b>fondo emergenze</b>. Di solito si consiglia di tenere da parte circa 3 mesi di spese: per te circa <b>${euro(target)}</b>.`});
    }
    // h) budget mancanti: gruppi (se ci sono) o categorie che pesano di più.
    //    Solo spese di tutti i mesi (presenti negli ultimi 3 mesi completi): niente budget per tasse, visite, scuola o spese una tantum
    // bollette e utenze cambiano con la stagione (gas d'inverno): un budget calcolato su pochi mesi scatterebbe ogni inverno
    const NOBUD=/tass|impost|bollo|salute|medic|farmac|dentist|scuol|universit|mutuo|affitt|rata|finanz|assicur|regal|viagg|vacanz|bollett|utenz|luce|\bgas\b|energia/i;
    const last3=[1,2,3].map(k=>{const dd=new Date(y,m-1-k,1);return[dd.getFullYear(),dd.getMonth()+1]});
    const steady=c=>!NOBUD.test(c+' '+(grpOf(c)?.name||''))&&last3.every(([py,pm])=>expMonth(py,pm).some(e=>e.category===c&&!e.rec));
    if(hasGroups())state.groups.filter(g=>!g.budget&&!NOBUD.test(g.name)&&groupCats(g.id).some(steady)).map(g=>({g,avg:groupCats(g.id).filter(steady).reduce((a,c)=>a+avgCat(c),0)})).filter(x=>x.avg>=50).sort((a,b)=>b.avg-a.avg).slice(0,2).forEach(({g,avg})=>{
      const sugg=Math.max(10,Math.floor(avg*.9/10)*10);
      tipActs.set('gbud:'+g.id,()=>{g.budget=sugg;g.u=nowFor(g);markBud('g:'+g.id);save();toast(`Budget ${g.name}: ${euro(sugg)} al mese`)});
      add({id:'gbud:'+g.id,kind:'tip',icon:'🎯',score:35,act:`Imposta ${euro(sugg)}`,text:`<b>${esc(g.name)}</b> non ha un budget: in media spendi ${euro(avg)} al mese (spese variabili). Un limite un po' più basso ti aiuta a risparmiare circa ${euro((avg-sugg)*12)} l'anno.`});
    });
    else Object.keys(byCat).filter(c=>!state.budgets[c]&&avgCat(c)>=50&&steady(c)).sort((a,b)=>avgCat(b)-avgCat(a)).slice(0,2).forEach(c=>{
      const sugg=Math.max(10,Math.floor(avgCat(c)*.9/10)*10);
      tipActs.set('bud:'+c,()=>{state.budgets[c]=sugg;stamp('budgets',c);markBud('c:'+c);save();toast(`Budget ${c}: ${euro(sugg)} al mese`)});
      add({id:'bud:'+c,kind:'tip',icon:'🎯',score:30,act:`Imposta ${euro(sugg)}`,text:`<b>${esc(c)}</b> non ha un budget: in media spendi ${euro(avgCat(c))} al mese. Un limite un po' più basso ti aiuta a risparmiare circa ${euro((avgCat(c)-sugg)*12)} l'anno.`});
    });
  }
  try{docTips(add)}catch(err){logError(err,'avvisi documenti')}
  const hidden=local.tipHide||{},nowT=Date.now();
  return tips.filter(x=>!(hidden[x.id]>nowT)).sort((a,b)=>(b.kind==='alert')-(a.kind==='alert')||b.score-a.score);
}
function renderTips(){
  const TIPS_SHOWN=2;
  const card=$('tipsCard'),t=new Date(),isCur=y===t.getFullYear()&&m===t.getMonth()+1;
  /* I consigli si ricalcolano solo se è cambiato qualcosa: dati (changeSeq, hrGen, stato sostituito dalla sincronizzazione),
     preferenze locali (consigli nascosti…), giorno o mese guardato. Tornare alla Home non li rifà ogni volta. */
  const mk=isCur?[changeSeq,hrGen,localSeq,todayStr(),y,m,state.expenses.length].join('|'):'';let tips;
  if(isCur&&renderTips.k===mk&&renderTips.st===state){tips=renderTips.tips;tipActs=renderTips.acts}
  else{tipActs=new Map();tips=isCur?buildTips():[];renderTips.k=isCur?mk:'';renderTips.st=state;renderTips.tips=tips;renderTips.acts=tipActs}
  card.hidden=!tips.length;if(!tips.length)return;
  const shown=tipsAll?tips:tips.slice(0,TIPS_SHOWN);   // «Da guardare»: i 2 più importanti, gli altri con «Vedi tutti»
  $('tipsCount').textContent=tips.length>shown.length?`${shown.length} di ${tips.length}`:tips.length>1?`${tips.length}`:'';
  $('tipsList').innerHTML=shown.map(x=>`<div class="tipItem ${x.kind}"><span class="ti" aria-hidden="true">${x.icon}</span><p>${x.text}</p><div class="ta">${x.act?`<button class="small primary" data-tip-act="${esc(x.id)}">${esc(x.act)}</button>`:''}<button class="ghost small" data-tip-hide="${esc(x.id)}" aria-label="${x.kind==='good'?'Ok':'Non mi interessa'}: ${esc(x.text.replace(/<[^>]+>/g,'').slice(0,60))}">${x.kind==='good'?'Ok':'Non mi interessa'}</button></div></div>`).join('');
  $('tipsMore').hidden=tips.length<=TIPS_SHOWN;$('tipsMore').textContent=tipsAll?'Mostra meno':`Vedi tutti (${tips.length})`;
}
(()=>{
  $('tipsList').addEventListener('click',ev=>{
    const a=ev.target.closest('[data-tip-act]'),h=ev.target.closest('[data-tip-hide]');
    if(a){tipActs.get(a.dataset.tipAct)?.();return}
    if(h){local.tipHide={...(local.tipHide||{}),[h.dataset.tipHide]:Date.now()+90*864e5};
      for(const[k,v]of Object.entries(local.tipHide))if(v<Date.now())delete local.tipHide[k];
      const idx=[...$('tipsList').querySelectorAll('[data-tip-hide]')].indexOf(h);
      writeJSON(LOCAL_KEY,local);renderTips();toast('Non lo vedrai più per 3 mesi');
      const bs=$('tipsList').querySelectorAll('[data-tip-hide]');(bs[Math.min(idx,bs.length-1)]||$('tipsCard').querySelector('h2,h3'))?.focus?.()}
  });
  $('tipsMore').addEventListener('click',()=>{tipsAll=!tipsAll;renderTips()});
})();

// ---------- In arrivo nei prossimi giorni ----------
function upcomingItems(days=7){
  const out=[],t=new Date();
  for(let i=0;i<=days;i++){
    const dt=new Date(t.getFullYear(),t.getMonth(),t.getDate()+i),date=isoDate(dt);
    if(i>0)for(const r of upcomingOn(date))out.push({date,amount:r.amount,title:r.note||r.category,category:r.category,kind:'rec'});
    if(i>0)for(const e of(byDate.get(date)?.items||[]))out.push({date,amount:e.amount,title:e.note||e.category,category:e.category,kind:'planned',id:e.id});
  }
  return out;
}
let upAll=false;const DF_UPS=new Intl.DateTimeFormat('it-IT',{weekday:'short',day:'numeric',month:'short'});
on('upMore','click',()=>{upAll=!upAll;renderUpcoming()});
function renderUpcoming(){
  const card=$('upCard'),t=new Date(),isCur=y===t.getFullYear()&&m===t.getMonth()+1;
  ensureIdx();const items=isCur?upcomingItems(7):[];
  card.hidden=!items.length;if(!items.length)return;
  $('upTotal').textContent='Totale '+euro(items.reduce((a,x)=>a+x.amount,0));
  const tomorrow=isoDate(new Date(t.getFullYear(),t.getMonth(),t.getDate()+1));
  const full=items.length;if(!upAll&&full>6)items.length=5;
  $('upMore').hidden=full<=6;$('upMore').textContent=upAll?'Mostra meno':`Mostra tutte (${full})`;
  $('upList').innerHTML=items.map(x=>{
    const d=new Date(x.date+'T12:00:00'),when=x.date===tomorrow?'Domani':cap(DF_UPS.format(d)).replace('.',''),dd=Math.round((d-new Date(t.getFullYear(),t.getMonth(),t.getDate(),12))/864e5),soon=dd<=3;
    // schede in fila (design «E»): giorno in alto (in rosso se entro 3 giorni), nome con l'icona, importo
    return`<div class="item upT${soon?' soonT':''}"${x.id?` data-id="${esc(x.id)}"`:''}><span class="when${soon?' soon':''}">${esc(when)}${x.date!==tomorrow&&soon?` · tra ${dd} gg`:''}</span><span class="l">${avatar(x.category,catColor(x.category))}<span class="t">${x.kind==='rec'?'↻ ':''}${esc(x.title)}</span></span><span class="upK muted">${x.kind==='rec'?'ricorrente':'già inserita'}</span><b class="num">${euro(x.amount)}</b></div>`}).join('');
}
// File calendario (.ics) con le scadenze dei prossimi mesi
function buildIcs(months,alarm){
  ensureIdx();const t=new Date(),end=isoDate(new Date(t.getFullYear(),t.getMonth()+months,t.getDate())),today=todayStr(),ev=[];
  const esc2=v=>String(v).replace(/\\/g,'\\\\').replace(/[,;]/g,c=>'\\'+c).replace(/\r\n?|\n/g,'\\n');
  for(let i=0;i<=months;i++){
    const Y=t.getFullYear(),M=t.getMonth()+1+i,dt=new Date(Y,M-1,1),k=ym(dt.getFullYear(),dt.getMonth()+1),dim=new Date(dt.getFullYear(),dt.getMonth()+1,0).getDate();
    for(const r of state.recurring){
      if(r.start>k||(r.end&&r.end<k))continue;
      const date=`${k}-${pad(Math.min(r.day,dim))}`;
      if(date<=today||date>end||state.tomb[`r_${r.id}_${k}`]||recIds.has(`r_${r.id}_${k}`))continue;   // D77: indice delle ricorrenti già registrate (prima un giro su tutte le spese per ogni mese: ~9 ms → <1 ms con 11.000 spese)
      ev.push({uid:`r_${r.id}_${k}`,date,title:`${r.note||r.category} · ${euroRaw(r.amount)}`,desc:`Spesa ricorrente (${r.category}) registrata da Budget Flow`});
    }
  }
  for(const e of state.expenses)if(e.date>today&&e.date<=end)ev.push({uid:e.id,date:e.date,title:`${e.note||e.category} · ${euroRaw(e.amount)}`,desc:`Spesa programmata (${e.category}) in Budget Flow`});
  ev.sort((a,b)=>a.date.localeCompare(b.date));
  const stamp=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d+/,'');
  const L=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Budget Flow//IT','CALSCALE:GREGORIAN','METHOD:PUBLISH','X-WR-CALNAME:Budget Flow · scadenze'];
  for(const x of ev){
    const d=x.date.replace(/-/g,''),n=new Date(x.date+'T12:00:00');n.setDate(n.getDate()+1);
    L.push('BEGIN:VEVENT',`UID:${x.uid}@budget-flow`,`DTSTAMP:${stamp}`,`DTSTART;VALUE=DATE:${d}`,`DTEND;VALUE=DATE:${isoDate(n).replace(/-/g,'')}`,
      `SUMMARY:${esc2(x.title)}`,`DESCRIPTION:${esc2(x.desc)}`,'TRANSP:TRANSPARENT');
    if(alarm!=='none')L.push('BEGIN:VALARM','ACTION:DISPLAY',`DESCRIPTION:${esc2(x.title)}`,`TRIGGER:${alarm==='day'?'-PT6H':'PT9H'}`,'END:VALARM');
    L.push('END:VEVENT');
  }
  L.push('END:VCALENDAR');
  // righe al massimo di 75 byte, come richiede il formato (RFC 5545). R4: prima si contavano i caratteri e il taglio poteva cadere
  // a metà di un'emoji (🍕 diventava «��» nel calendario) o superare 75 byte con le lettere accentate
  const fold=l=>{let o='',n=0;for(const ch of l){const cp=ch.codePointAt(0),w=cp<0x80?1:cp<0x800?2:cp<0x10000?3:4;if(n+w>75){o+='\r\n ';n=1}o+=ch;n+=w}return o};
  return{text:L.map(fold).join('\r\n')+'\r\n',n:ev.length};
}
(()=>{
  $('upIcs').addEventListener('click',()=>$('icsDlg').showModal());
  $('icsCancel').addEventListener('click',()=>$('icsDlg').close());
  $('icsForm').addEventListener('submit',()=>{
    const{text,n}=buildIcs(+$('icsMonths').value,$('icsAlarm').value);
    if(!n){toast('Non ci sono scadenze nel periodo scelto: aggiungi spese ricorrenti in Piani');return}
    download('budget-flow-scadenze.ics',text,'text/calendar');
    toast(`Creato il file con ${n} ${n===1?'scadenza':'scadenze'}: aprilo per aggiungerle al calendario`);
  });
})();

// ---------- Riepilogo del mese ----------
function monthSummary(Y,M){
  const dim=new Date(Y,M,0).getDate(),today=todayStr(),key=ym(Y,M),inc=gInc(Y,M);
  const isCur=key===today.slice(0,7),days=isCur?+today.slice(8):dim;
  // mese in corso: si conta quello che è successo finora e il mese prima si confronta sullo stesso periodo (1–oggi)
  const exps=isCur?expMonth(Y,M).filter(e=>e.date<=today):expMonth(Y,M),spent=sum(exps);
  const prev=new Date(Y,M-2,1),pY=prev.getFullYear(),pM=prev.getMonth()+1,pExps=isCur?expMonth(pY,pM).filter(e=>+e.date.slice(8)<=days):expMonth(pY,pM),prevSpent=sum(pExps);
  const last6=[];for(let k=1;k<=6;k++){const d=new Date(Y,M-1-k,1),v=totalMonth(d.getFullYear(),d.getMonth()+1);if(v)last6.push(v)}
  const avg6=last6.length?round2(last6.reduce((a,b)=>a+b,0)/last6.length):0;
  const K=e=>bucketOf(e.category);
  const by=Object.create(null),pby=Object.create(null);for(const e of exps)by[K(e)]=(by[K(e)]||0)+e.amount;for(const e of pExps)pby[K(e)]=(pby[K(e)]||0)+e.amount;
  const byCat=Object.create(null);for(const e of exps)byCat[e.category]=(byCat[e.category]||0)+e.amount;
  const cats=Object.entries(by).sort((a,b)=>b[1]-a[1]).map(([c,v])=>({c,v:round2(v),p:round2(pby[c]||0)}));
  // mese già chiuso: si usano i budget in vigore allora (fotografia della chiusura), non quelli di oggi
  const over=[...state.groups.filter(g=>g.budget).map(g=>({c:g.name,b:effB('g:'+g.id,g.budget,Y,M),v:round2(groupCats(g.id).reduce((a,c)=>a+(byCat[c]||0),0))})),
    ...activeBudgets().map(([c,b])=>({c:catBudLabel(c),b:effB('c:'+c,b,Y,M),v:round2(byCat[c]||0)}))].filter(x=>x.v>x.b).sort((a,b)=>b.v/b.b-a.v/a.b);
  const budN=state.groups.filter(g=>g.budget).length+activeBudgets().length;
  const varExps=exps.filter(e=>!isFixedExp(e)),biggest=varExps.length?varExps.reduce((a,e)=>e.amount>a.amount?e:a):null;
  const spendDays=new Set(varExps.map(e=>e.date));
  const noSpend=Math.max(0,days-spendDays.size);
  const variable=sum(varExps),fixed=round2(spent-variable);
  // media al giorno: speso fino a oggi (le spese con data futura non contano) diviso i giorni trascorsi
  const avgDay=round2(spent/Math.max(1,days)),avgDayVar=round2(variable/Math.max(1,days));
  const goalIn=round2(state.goalMoves.filter(mv=>mv.date.startsWith(key)&&mv.amount>0).reduce((a,mv)=>a+mv.amount,0));
  const ups=cats.filter(x=>x.p>0&&x.v-x.p>=10).sort((a,b)=>(b.v-b.p)-(a.v-a.p)).slice(0,2);
  const downs=cats.concat(Object.keys(pby).filter(c=>!(c in by)).map(c=>({c,v:0,p:round2(pby[c])}))).filter(x=>x.p-x.v>=10).sort((a,b)=>(b.p-b.v)-(a.p-a.v)).slice(0,2);
  // sotto-limiti superati: a parte, fuori da «over» e da «budN» (non sono budget che si sommano)
  const subOver=hasGroups()?Object.entries(state.budgets).filter(([c,b])=>b>0&&isSubLimit(c)).map(([c,b])=>({c,b,g:grpOf(c).name,v:round2(byCat[c]||0)})).filter(x=>x.v>x.b):[];
  // 79: spese annuali: quota del mese e quanto resta tolto l'accantonamento (le altre voci non cambiano)
  const saved=inc?round2(inc-spent):null,A=annList().length&&key<=today.slice(0,7)?annMonth(Y,M):null;
  const ann=A&&A.q>0?{...A,after:saved==null?null:round2(saved-A.q)}:null;
  return{Y,M,key,isCur,spent,inc,saved,ann,prevSpent,avg6,cats,over,biggest,noSpend,days,variable,fixed,avgDay,avgDayVar,goalIn,ups,downs,n:exps.length,pM,pY,budN,subOver};
}
// ---- 2. Spese che tornano una volta l'anno (bollo, assicurazione, TARI…): quanto mettere da parte prima che arrivino
// nome senza l'anno («RC auto 2025» = «RC auto 2026»): dipende solo dalla nota, si calcola una volta per nome (prima: due
// espressioni regolari per ognuna delle ~7.000 spese di 3 anni a ogni modifica)
const yrNrmC=new Map(),yrNrm=e=>{const k=e.note||'';let v=yrNrmC.get(k);if(v===undefined){if(yrNrmC.size>5000)yrNrmC.clear();v=oddNrm(e).replace(/\b(19|20)\d{2}\b/g,'').replace(/\s+/g,' ').trim();yrNrmC.set(k,v)}return v};
// 82: la spesa x che torna ogni anno è già tra le annuali? Stessa categoria e stesso mese della scadenza (come prima), oppure lo stesso nome
// e mese vicino alla scadenza o alla spesa: pagata a febbraio con scadenza a gennaio, il consiglio «metti da parte» tornava per la stessa spesa
function annSame(a,x){
  if(a.cat===x.cat&&+a.month===x.mon)return true;
  const near=k=>[0,1,11].includes(Math.abs(k-x.mon)),A=annWords(a.name),B=annWords(x.name),in_=(P,Q)=>P.length>0&&P.every(w=>Q.includes(w));
  return(near(+a.month)||!!a.paid&&near(+a.paid.slice(5,7)))&&(in_(A,B)&&in_(B,A)||a.cat===x.cat&&(in_(A,B)||in_(B,A)));
}
function yearlySpends(){
  const key=`${hrGen}|${todayStr()}`;if(yearlySpends.memo?.key===key)return yearlySpends.memo.v;
  const t=new Date(),Y=t.getFullYear(),M=t.getMonth()+1,td=todayStr(),by=new Map();
  for(let k=0;k<=36;k++){const dd=new Date(Y,M-1-k,1);for(const e of expMonth(dd.getFullYear(),dd.getMonth()+1)){
    if(!e.note)continue;const n=yrNrm(e);if(n.length<3)continue;(by.get(n)||by.set(n,[]).get(n)).push(e)}}   // «RC auto 2025» e «RC auto 2026» sono la stessa spesa
  const out=[];
  for(const[n,arr]of by){
    // tutte le volte che compare quel nome devono essere grosse, non ricorrenti e con importi simili (±35%)
    if(arr.some(e=>e.rec||e.amount<80))continue;
    const past=arr.filter(e=>e.date<=td).sort((a,b)=>a.date<b.date?-1:1);if(past.length<2)continue;
    if(past.some(e=>e.category!==past[0].category))continue;
    const lo=Math.min(...past.map(e=>e.amount)),hi=Math.max(...past.map(e=>e.amount));if(hi>lo*1.35)continue;   // importi simili (le assicurazioni rincarano anche del 15-20% l'anno)
    const months=past.map(e=>{const[y,m]=e.date.split('-').map(Number);return y*12+m-1});
    // una sola volta per anno solare e a circa 12 mesi di distanza (±1)
    let ok=true;for(let i=1;i<months.length;i++){const g=months[i]-months[i-1];if(g<11||g>13){ok=false;break}}if(!ok)continue;
    const last=past[past.length-1],[ly,lm]=last.date.split('-').map(Number),nextM=ly*12+lm-1+12,curM=Y*12+M-1,inM=nextM-curM;
    if(inM<1||inM>8)continue;
    if(arr.some(e=>e.date>td))continue;   // già programmata
    let planned=false;for(let k=1;k<=inM+1&&!planned;k++){const dd=new Date(Y,M-1+k,1);planned=expMonth(dd.getFullYear(),dd.getMonth()+1).some(e=>e.note&&yrNrm(e)===n)}if(planned)continue;
    // importo atteso: l'ultimo, più il rincaro medio se gli importi salgono di anno in anno
    const amts=past.slice(-3).map(e=>e.amount);let gr=amts.length>=2&&amts[amts.length-1]>amts[0]?Math.min(1.25,(amts[amts.length-1]/amts[0])**(1/(amts.length-1))):1;if(gr<1.05)gr=1;   // piccoli ritocchi non sono una tendenza
    const amt=round2(Math.max(...amts,amts[amts.length-1]*gr)),per=Math.ceil(amt/inM);
    out.push({name:last.note,cat:last.category,lastId:last.id,mon:nextM%12+1,amt,inM,per,when:MONTHS[(nextM%12)].toLowerCase()+' '+Math.floor(nextM/12),n:past.length});
  }
  out.sort((a,b)=>a.inM-b.inM||b.amt-a.amt);
  yearlySpends.memo={key,v:out};return out;
}
// ---- 4. Abbonamenti nuovi: un servizio pagato per la prima volta da poco (spesso dopo una prova gratuita)
function newSubs(){
  const key=`${hrGen}|${todayStr()}`;if(newSubs.memo?.key===key)return newSubs.memo.v;
  const t=new Date(),Y=t.getFullYear(),M=t.getMonth()+1,td=todayStr(),from=isoDate(new Date(Y,M-1,t.getDate()-35)),first=new Map();
  const isSub=e=>(STREAMING.test(e.note||'')&&e.amount<=40||/abbonam|stream/i.test(e.category))&&!/annual|annuo|\banno\b|year/i.test(e.note||'');   // un iPhone non è un abbonamento; un piano annuale non si moltiplica per 12
  for(let k=0;k<=13;k++){const dd=new Date(Y,M-1-k,1);for(const e of expMonth(dd.getFullYear(),dd.getMonth()+1)){
    if(e.date>td||!isSub(e))continue;const n=oddNrm(e)||nrm(e.category),f=first.get(n);if(!f||e.date<f.date)first.set(n,e)}}
  const out=[];for(const[n,e]of first)if(e.date>=from&&!state.recurring.some(r=>nrm(r.note||r.category)===n))out.push(e);
  newSubs.memo={key,v:out};return out;
}
// ---- 7. Obiettivi: confronta quanto serve al mese con quanto risparmi davvero
function goalAdvice(g,info){
  if(info.done)return'';
  const t=new Date(),key=`${hrGen}|${todayStr()}`,tm=t.getFullYear()*12+t.getMonth();
  const nOf=x=>{const[dy,dm]=x.deadline.split('-').map(Number);return dy*12+dm-1-tm+1};
  if(goalAdvice.memo?.key!==key){
    // risparmio medio sugli ultimi 12 mesi con spese: dentro ci sono tredicesima, vacanze e assicurazioni (3 mesi oscillavano troppo)
    const prev=[];for(let k=1;k<=12;k++){const dd=new Date(t.getFullYear(),t.getMonth()-k,1),py=dd.getFullYear(),pm=dd.getMonth()+1;if(expMonth(py,pm).length)prev.push(gInc(py,pm)-totalMonth(py,pm))}
    const open=state.goals.filter(x=>goalSaved(x.id)<x.target);
    const need=new Map(open.filter(x=>x.deadline&&nOf(x)>0).map(x=>[x.id,goalPerMonth(x,round2(x.target-goalSaved(x.id)),nOf(x))]));
    goalAdvice.memo={key,sav:prev.length<2?null:round2(prev.reduce((a,b)=>a+b,0)/prev.length),need,first:open[0]?.id}}
  const{sav,need:needs,first}=goalAdvice.memo;if(sav==null)return'';
  if(sav<=0)return g.id===first?`Negli ultimi mesi hai speso più di quanto è entrato (${euro(-sav)} al mese): per gli obiettivi serve prima tornare a risparmiare.`:'';
  // priorità alla scadenza: un obiettivo conta solo quanto serve a quelli che scadono prima (quelli senza scadenza vengono dopo tutti)
  const ord=x=>x.deadline||'9999',gi=state.goals.indexOf(g);
  let othersNeed=0;for(const[id,v]of needs){if(id===g.id)continue;const o=state.goals.find(x=>x.id===id);if(o&&(ord(o)<ord(g)||(ord(o)===ord(g)&&state.goals.indexOf(o)<gi)))othersNeed+=v}
  const avail=round2(sav-othersNeed);
  if(g.deadline){
    const n=nOf(g);if(n<=0)return'';
    const nd=needs.get(g.id)||goalPerMonth(g,info.rest,n);
    if(nd>avail){const per=Math.max(avail,0),m=per>0?Math.ceil(info.rest/per):0,d=new Date(t.getFullYear(),t.getMonth()+m-1,1);
      return`⚠️ Ti servono ${euro(nd)} al mese, ma di solito risparmi ${euro(sav)}${othersNeed>0?` e ${euro(othersNeed)} vanno già agli obiettivi che scadono prima`:''}. `+(per>0?`Con quello che resta (${euro(per)} al mese) ci arrivi ${aMon(MONTHS[d.getMonth()].toLowerCase())} ${d.getFullYear()}: valuta di spostare la scadenza.`:'Valuta di spostare la scadenza o di ridurre l\'importo.')}
    const pct=pct1(nd/sav*100).replace(/,0%$/,'%');
    return`✅ Ce la fai: serve ${ilPct(pct)} di quanto risparmi di solito (${euro(sav)} al mese)${othersNeed>0?', anche contando gli obiettivi che scadono prima':''}.`;
  }
  if(avail<=0)return`Per ora quello che risparmi va agli obiettivi con una scadenza: riprendi questo quando ne hai raggiunto uno.`;
  const part=Math.max(10,Math.round(avail*.3/5)*5),m=Math.ceil(info.rest/part),d=new Date(t.getFullYear(),t.getMonth()+m,1);
  return`💡 Mettendo da parte ${euro(part)} al mese (circa il 30% di quanto ti resta${othersNeed>0?' dopo gli altri obiettivi':''}) ci arrivi ${aMon(MONTHS[d.getMonth()].toLowerCase())} ${d.getFullYear()}.`;
}
// ---- 6. Il mese in parole: com'è andato rispetto alla tua media (risparmio, spese, categorie)
function monthStory(S){
  if(!S.n)return null;
  const Y=S.Y,M=S.M,mon=MONTHS[M-1],past=[];
  for(let k=1;k<=6;k++){const d=new Date(Y,M-1-k,1),py=d.getFullYear(),pm=d.getMonth()+1,sp=totalMonth(py,pm),inc=gInc(py,pm);if(sp||inc)past.push({py,pm,sp,inc})}
  const withInc=past.filter(x=>x.inc>0),avgSave=withInc.length>=2?round2(withInc.reduce((a,x)=>a+x.inc-x.sp,0)/withInc.length):null;
  const parts=[];let mood='';
  if(S.saved!=null&&!S.isCur){
    if(avgSave!=null){const d=round2(S.saved-avgSave);
      mood=S.saved<0?'è stato un mese pesante':d>=Math.max(20,Math.abs(avgSave)*.1)?'è andato bene':d<=-Math.max(20,Math.abs(avgSave)*.1)?'è andato meno bene del solito':'è andato nella media';
      parts.push(`${S.saved>=0?`hai risparmiato <b>${euro(S.saved)}</b>`:`hai speso <b>${euro(-S.saved)}</b> più delle entrate`}, ${Math.abs(d)<5?'come la tua media':avgSave<0   // B3-6: media negativa: «sopra la tua media di −3.451 €» non si capiva
        ?`<b class="${d>0?'pos':'neg'}">${euro(Math.abs(d))} ${d>0?'meglio':'peggio'}</b> del solito (nei mesi prima andavi sotto di ${euro(-avgSave)} al mese in media)`
        :`<b class="${d>0?'pos':'neg'}">${euro(Math.abs(d))} ${d>0?'sopra':'sotto'}</b> la tua media di ${euro(avgSave)} al mese`}`)}
    else{mood=S.saved>=0?'è andato bene':'è stato un mese pesante';parts.push(S.saved>=0?`hai risparmiato <b>${euro(S.saved)}</b>`:`hai speso <b>${euro(-S.saved)}</b> più delle entrate`)}
  }else if(S.avg6){
    // mese in corso: le spese fisse (affitto, rate, bollette) arrivano in un giorno preciso; si confrontano solo le variabili, in proporzione ai giorni passati
    // «il solito» tiene conto della stagione (dicembre con i regali): stesso fattore degli avvisi stagionali, così non si contraddicono
    const sf=seasonFactor(new Set(state.cats),Y,M);let ref=S.avg6*sf;
    if(S.isCur&&past.length){const td=todayStr(),fx=e=>isFixedExp(e)||e.rec;let varNow=0;for(const e of expMonth(Y,M))if(e.date<=td&&!fx(e))varNow+=e.amount;
      let varAvg=0;for(const x of past)for(const e of expMonth(x.py,x.pm))if(!fx(e))varAvg+=e.amount/past.length;
      ref=(S.spent-varNow)+varAvg*sf*S.days/new Date(Y,M,0).getDate()}
    else if(S.isCur)ref=S.avg6*sf*S.days/new Date(Y,M,0).getDate();
    const d=S.spent-ref;
    mood=S.isCur?(d<=-ref*.05?'sta andando bene':d>=ref*.1?'sta costando più del solito':'è nella media'):(d<=-ref*.05?'è andato bene':d>=ref*.1?'è costato più del solito':'è andato nella media');
    parts.push(`${S.isCur?'finora hai speso':'hai speso'} <b>${euro(S.spent)}</b>, ${Math.abs(d)<ref*.03?'in linea con':`<b class="${d<0?'pos':'neg'}">${euro(Math.abs(d))} ${d<0?'meno':'più'}</b> del`} solito${S.isCur?' a questo punto del mese':''}`);
  }else return null;
  // categorie: rispetto alla media dei mesi prima (non solo al mese prima)
  const N=past.length;
  if(N>=2){const K=e=>bucketOf(e.category),avg=Object.create(null);
    // solo spese variabili: rate, affitto e bollette arrivano in un giorno preciso e falserebbero il confronto a metà mese
    const td=todayStr(),cur=Object.create(null);for(const e of expMonth(Y,M))if(!isFixedExp(e)&&!e.rec&&(!S.isCur||e.date<=td))cur[K(e)]=(cur[K(e)]||0)+e.amount;
    // mediana dei mesi (non la media): una spesa una tantum (la vacanza di agosto) non fa sembrare «risparmio» tutti i mesi dopo
    const perM=Object.create(null);past.forEach((x,i)=>{for(const e of expMonth(x.py,x.pm))if(!isFixedExp(e)&&!e.rec){const k=K(e);(perM[k]??=Array(N).fill(0))[i]+=e.amount}});
    for(const[k,a]of Object.entries(perM))avg[k]=median(a);
    const f=S.isCur?S.days/new Date(Y,M,0).getDate():1;
    // stagione: solo per le voci che sembrano fuori dal solito si ricalcola con il fattore stagionale (regali a dicembre, bollo a gennaio)
    // una spesa in più che c'era anche lo stesso mese dell'anno scorso (il bollo di gennaio) è «come lo scorso anno», non «più del solito»
    const sfK=k=>seasonFactor(new Set(state.cats.filter(c=>K({category:c})===k)),Y,M);
    let lyM=null;const lyK=k=>{if(!lyM){lyM=Object.create(null);for(const e of expMonth(Y-1,M))if(!isFixedExp(e)&&!e.rec)lyM[K(e)]=(lyM[K(e)]||0)+e.amount}return lyM[k]||0};
    const diffs=[...new Set([...Object.keys(cur),...Object.keys(avg)])].map(c=>{let d=round2((cur[c]||0)-(avg[c]||0)*f);
      if(Math.abs(d)>=15){const seas=avg[c]?avg[c]*sfK(c):0;d=round2((cur[c]||0)-(d>0?Math.max(seas,lyK(c)):seas)*f)}
      return{c,d}});
    const lessA=diffs.filter(x=>x.d<=-15).sort((a,b)=>a.d-b.d),moreA=diffs.filter(x=>x.d>=15).sort((a,b)=>b.d-a.d);
    const L=a=>a.slice(0,2).map(x=>`${esc(x.c)} (${x.d>0?'+':'−'}${euro(Math.abs(x.d))})`).join(a.length>2?', ':' e ')+(a.length>2?` e altre ${a.length-2}`:'');
    if(lessA.length)parts.push(`hai speso meno del solito in <span class="pos">${L(lessA)}</span>`);
    if(moreA.length)parts.push(`${lessA.length?'di più':'hai speso più del solito'} in <span class="neg">${L(moreA)}</span>`);
  }
  if(S.over.length)parts.push(`${S.over.length===1?'un budget superato':S.over.length+' budget superati'} (${S.over.slice(0,2).map(x=>esc(x.c)).join(', ')}${S.over.length>2?' e altri':''})`);
  else if(S.budN&&!S.isCur)parts.push('tutti i budget rispettati'+(S.subOver?.length?` (ma ${S.subOver.length===1?'un sotto-limite superato':S.subOver.length+' sotto-limiti superati'})`:''));
  const txt=`<b>${mon}${S.isCur?' finora':''} ${mood}:</b> ${parts.join('; ')}.`;
  return{html:txt,plain:txt.replace(/<[^>]+>/g,'')};
}
function summaryHtml(S){
  const dPct=(a,b)=>b?`${a>=b?'+':''}${((a-b)/b*100).toFixed(0)}%`:'';
  const cmp=(a,b,label)=>b?`<small class="${a>b?'neg':'pos'}">${dPct(a,b)} ${label}</small>`:'';
  const notes=[];
  if(S.saved!=null)notes.push(S.saved>=0?`${S.isCur?'Finora ti restano':'Hai messo da parte'} <b class="pos">${euro(S.saved)}</b>, ${ilPct(pct1(S.saved/S.inc*100))} delle entrate.`:`Hai speso <b class="neg">${euro(-S.saved)}</b> più delle entrate.`);
  if(S.prevSpent)notes.push(`Rispetto ${aMon(MONTHS[S.pM-1].toLowerCase())}${S.isCur?` (dal 1 al ${S.days})`:''} hai speso ${S.spent<=S.prevSpent?`<b class="pos">${euro(S.prevSpent-S.spent)} in meno</b>`:`<b class="neg">${euro(S.spent-S.prevSpent)} in più</b>`}.`);
  for(const u of S.ups)notes.push(`${esc(u.c)}: <b class="neg">+${euro(u.v-u.p)}</b> rispetto al mese prima.`);
  for(const d of S.downs)notes.push(`${esc(d.c)}: <b class="pos">−${euro(d.p-d.v)}</b> rispetto al mese prima.`);
  if(S.noSpend)notes.push(`${S.noSpend} ${S.noSpend===1?'giorno':'giorni'} senza spese variabili${S.isCur?' finora':''}.`);
  if(S.budN&&S.n)notes.push(`Budget rispettati${S.isCur?' finora':''}: <b class="${S.over.length?'neg':'pos'}">${S.budN-S.over.length} su ${S.budN}</b>.`);
  if(S.goalIn)notes.push(`Versati negli obiettivi di risparmio: <b class="pos">${euro(S.goalIn)}</b>.`);
  const maxC=S.cats[0]?.v||1,story=monthStory(S);
  return`${story?`<p class="sumStory">${story.html}</p>`:''}<div class="sumGrid">
    <div><span>${S.isCur?'Speso finora':'Speso'}</span><b class="num">${euro(S.spent)}</b>${cmp(S.spent,S.prevSpent,S.isCur?'sullo stesso periodo del mese prima':'sul mese prima')}</div>
    <div><span>Entrate</span><b class="num ${S.inc?'pos':''}">${S.inc?euro(S.inc):'—'}</b></div>
    <div><span>${S.isCur?'Rimasto finora':'Risparmiato'}</span><b class="num ${S.saved==null?'':S.saved<0?'neg':'pos'}">${S.saved==null?'—':euro(S.saved)}</b>${S.saved!=null&&S.inc?`<small class="muted">${pct1(S.saved/S.inc*100)} delle entrate</small>`:''}</div>
    <div><span>Media dei 6 mesi prima</span><b class="num">${S.avg6?euro(S.avg6):'—'}</b>${S.isCur?'':cmp(S.spent,S.avg6,'questo mese')}</div>
    <div><span>Spese fisse / variabili</span><b class="num">${euro(S.fixed)} / ${euro(S.variable)}</b></div>
    <div><span>Media al giorno</span><b class="num">${euro(S.avgDay)}</b><small class="muted">${Math.abs(S.avgDay-S.avgDayVar)>=.005?`senza spese fisse ${euro(S.avgDayVar)} · `:''}${S.n} movimenti</small></div>
  </div>
  ${S.ann?`<h4 class="sumSec">Spese annuali</h4>
    <div class="sumRow sumAnn"><span>Quota da tenere da parte</span><b class="num">${euro(S.ann.q)}</b></div>
    ${S.ann.after!=null?`<div class="sumRow sumAnn"><span>Rimasto dopo l’accantonamento</span><b class="num ${S.ann.after<0?'neg':'pos'}">${S.ann.after<0?'\u2212':''}${euro(Math.abs(S.ann.after))}</b></div>`:''}
    <p class="sumNote muted">La quota è ancora sul conto: non è tra le spese.</p>`:''}
  ${notes.length?`<h4 class="sumSec">In breve</h4>${notes.map(n=>`<p class="sumNote">• ${n}</p>`).join('')}`:''}
  ${S.cats.length?`<h4 class="sumSec">Dove sono andati i soldi</h4>${S.cats.slice(0,8).map(x=>`<div class="sumRow"><span>${esc(x.c)}</span><span class="muted num">${x.p?dPct(x.v,x.p):'nuova'}</span><b class="num">${euro(x.v)}</b><span class="bar"><i style="width:${(x.v/maxC*100).toFixed(1)}%;background:${bucketColor(x.c)}"></i></span></div>`).join('')}`:''}
  ${S.over.length?`<h4 class="sumSec">Budget superati</h4>${S.over.map(x=>`<div class="sumRow"><span>${esc(x.c)}</span><span class="muted num">budget ${euro(x.b)}</span><b class="num neg">+${euro(x.v-x.b)}</b></div>`).join('')}`:Object.keys(state.budgets).length&&S.n?(S.subOver?.length?`<p class="sumNote">Budget rispettati, ma ${S.subOver.length===1?'un sotto-limite superato':S.subOver.length+' sotto-limiti superati'}.</p>`:`<p class="sumNote pos">✓ Tutti i budget rispettati.</p>`):''}
  ${S.subOver?.length?`<h4 class="sumSec">Sotto-limiti superati</h4>${S.subOver.map(x=>`<div class="sumRow"><span>${esc(x.c)}</span><span class="muted num">sotto-limite ${euro(x.b)} in ${esc(x.g)}</span><b class="num neg">+${euro(x.v-x.b)}</b></div>`).join('')}`:''}
  ${S.biggest?`<h4 class="sumSec">Spesa più grande (escluse quelle fisse)</h4><p class="sumNote">${itDate(S.biggest.date)} · ${esc(S.biggest.note||S.biggest.category)} · <b>${euro(S.biggest.amount)}</b> (${esc(S.biggest.category)})</p>`:''}
  ${!S.n?'<div class="empty">Nessuna spesa registrata in questo mese.</div>':''}`;
}
/* Immagine del riepilogo (1080×1350, adatta a WhatsApp e alle storie): disegnata su canvas, sempre in tema chiaro */
function summaryImage(S){
  // 79: l'altezza cresce se le righe in fondo non ci stanno (prima «Budget rispettati» finiva sopra «Creato con Budget Flow»)
  const nTop=Math.min(5,S.cats.length),tail=(S.budN&&S.n?1:0)+(S.noSpend?1:0)+(S.ann?S.ann.after!=null?2:1:0);
  const W=1080,H=Math.max(1350,530+(S.prevSpent?70:0)+40+(nTop?nTop*120:90)+40+tail*60+70),c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
  const F=getComputedStyle(document.body).fontFamily||'system-ui,sans-serif',font=(w,px)=>g.font=`${w} ${px}px ${F}`;
  const INK='#1d1b2e',MUT='#6b6880',POS='#12805c',NEG='#c2410c',BG='#f6f5fb';
  const grd=g.createLinearGradient(0,0,W,0);grd.addColorStop(0,'#7c5cff');grd.addColorStop(1,'#4f8cff');
  g.fillStyle=BG;g.fillRect(0,0,W,H);g.fillStyle=grd;g.fillRect(0,0,W,250);
  const rr=(x,y,w,h,r,fill)=>{g.beginPath();if(g.roundRect)g.roundRect(x,y,w,h,r);else g.rect(x,y,w,h);g.fillStyle=fill;g.fill()};
  const fit=(t,max)=>{t=String(t);while(t.length>1&&g.measureText(t).width>max)t=t.slice(0,-2)+'…';return t};
  g.fillStyle='rgba(255,255,255,.85)';font(600,34);g.fillText('Budget Flow · riepilogo del mese',70,95);
  g.fillStyle='#fff';font(800,76);g.fillText(`${MONTHS[S.M-1]} ${S.Y}${S.isCur?' (finora)':''}`,70,190);
  const tiles=[[S.isCur?'Speso finora':'Speso',euro(S.spent),INK],['Entrate',S.inc?euro(S.inc):'—',S.inc?POS:INK],[S.isCur?'Rimasto':'Risparmiato',S.saved==null?'—':euro(S.saved),S.saved==null?INK:S.saved<0?NEG:POS]];
  tiles.forEach(([l,v,col],i)=>{const x=70+i*320;rr(x,290,300,170,28,'#fff');g.fillStyle=MUT;font(600,30);g.fillText(l,x+28,345);g.fillStyle=col;let px=46;font(800,px);while(px>30&&g.measureText(v).width>250)font(800,--px);g.fillText(fit(v,250),x+28,420)});
  let yy=530;g.font='';
  if(S.prevSpent){const d=S.spent-S.prevSpent;font(600,34);g.fillStyle=d<=0?POS:NEG;g.fillText(`${d<=0?'▼':'▲'} ${euro(Math.abs(d))} ${d<=0?'in meno':'in più'} rispetto ${aMon(MONTHS[S.pM-1].toLowerCase())}${S.isCur?` (1–${S.days})`:''}`,70,yy);yy+=70}
  g.fillStyle=INK;font(800,40);g.fillText('Dove sono andati i soldi',70,yy);yy+=40;
  const top=S.cats.slice(0,5),max=top[0]?.v||1;
  for(const x of top){yy+=30;font(600,32);g.fillStyle=INK;g.fillText(fit(x.c,560),70,yy+30);g.textAlign='right';g.fillText(euro(x.v),W-70,yy+30);g.textAlign='left';
    rr(70,yy+50,W-140,22,11,'#e6e3f3');rr(70,yy+50,Math.max(22,(W-140)*x.v/max),22,11,bucketColor(x.c));yy+=90}
  if(!top.length){font(500,32);g.fillStyle=MUT;g.fillText('Nessuna spesa registrata in questo mese.',70,yy+60);yy+=90}
  yy+=40;font(600,34);
  if(S.budN&&S.n){g.fillStyle=S.over.length?NEG:POS;g.fillText(S.over.length?`Budget rispettati: ${S.budN-S.over.length} su ${S.budN}`:`✓ Tutti ${artI(S.budN)} ${S.budN} budget rispettati`,70,yy);yy+=60}
  if(S.ann){g.fillStyle=INK;g.fillText(fit(`Spese annuali: ${euro(S.ann.q)} da tenere da parte`,W-140),70,yy);yy+=60;
    if(S.ann.after!=null){g.fillStyle=S.ann.after<0?NEG:POS;g.fillText(fit(`Rimasto dopo l’accantonamento: ${euro(S.ann.after)}`,W-140),70,yy);yy+=60}}
  if(S.noSpend){g.fillStyle=MUT;g.fillText(`${S.noSpend} ${S.noSpend===1?'giorno':'giorni'} senza spese variabili`,70,yy)}
  g.fillStyle=MUT;font(500,26);g.fillText('Creato con Budget Flow',70,H-60);
  return c;
}
let sumYM=null;
// ---------- Chiusura del mese (2026.12.63): riepilogo del mese finito + budget del mese nuovo da confermare ----------
let sumClosing=false,closeArmed=false;
const closeDraft=new Map();
// mesi chiusi e budget in vigore in quei mesi: stanno in state.prefs.closed, quindi passano con la sincronizzazione
const ownKey=(o,k)=>!!o&&typeof o==='object'&&Object.prototype.hasOwnProperty.call(o,k);
const closedInfo=key=>{const c=state.prefs&&state.prefs.closed;return ownKey(c,key)?c[key]:null};
function budAt(id,key,cur){const b=closedInfo(key)?.b;const v=ownKey(b,id)?+b[id]:NaN;return v>0?v:cur}
function getBudById(id){
  if(id.startsWith('g:')){const g=state.groups.find(g=>String(g.id)===id.slice(2));return g?(g.budget||0):undefined}
  const c=id.slice(2);return ownKey(state.budgets,c)?state.budgets[c]:undefined;
}
function closeRows(){
  const t=new Date(),Y=t.getFullYear(),M=t.getMonth()+1,[pY,pM]=prevMonthKey();
  const byIn=(yy,mm)=>{const o=Object.create(null);for(const e of expMonth(yy,mm))o[e.category]=(o[e.category]||0)+e.amount;return o};
  const by=byIn(pY,pM),d1=new Date(pY,pM-2,1),d2=new Date(pY,pM-3,1),b1=byIn(d1.getFullYear(),d1.getMonth()+1),b2=byIn(d2.getFullYear(),d2.getMonth()+1);
  const fx=new Map();try{for(const x of budgetFixes(Y,M))fx.set(x.id,x)}catch(err){logError(err,'chiusura del mese')}
  const rows=[],sumOf=(o,cs)=>round2(cs.reduce((a,c)=>a+(o[c]||0),0));
  for(const g of state.groups)if(g.budget>0){const cs=groupCats(g.id);rows.push({id:'g:'+g.id,name:g.name,grp:true,b:g.budget,v:sumOf(by,cs),p2:sumOf(b1,cs)+sumOf(b2,cs)})}
  for(const[c,b]of activeBudgets())rows.push({id:'c:'+c,name:c,b,v:round2(by[c]||0),p2:round2((b1[c]||0)+(b2[c]||0))});
  for(const r of rows){const x=fx.get(r.id);r.fix=x||null;r.sugg=x?x.sugg:r.b;r.e=effB(r.id,r.b,pY,pM)}   // 86: e = budget del mese finito con il riporto, come nel riepilogo sopra (prima lo stesso mese era «superato» qui e rispettato lì)
  return rows;
}
function setBudById(id,x){
  if(id.startsWith('g:')){const g=state.groups.find(g=>String(g.id)===id.slice(2));if(g){g.budget=x;g.u=nowFor(g);markBud(id)}}
  else{const c=id.slice(2);state.budgets[c]=x;stamp('budgets',c);markBud(id)}
}
function closeHtml(){
  const t=new Date(),mon=MONTHS[t.getMonth()].toLowerCase(),[,pM]=prevMonthKey(),pmon=MONTHS[pM-1].toLowerCase(),rows=closeRows();
  if(!rows.length)return `<section class="closeBud" id="closeBud"><h4>Budget di ${mon}</h4><p class="muted">Non hai ancora budget. Con un budget per gruppo l'app ti avvisa prima di sforare e ti dice quanto puoi spendere ogni giorno.</p><button type="button" id="closeSetBud">Imposta i budget in Piani</button></section>`;
  const nFix=rows.filter(r=>r.fix).length;
  const why=r=>{const v=r.fix.v.slice().reverse().map(euro).join(', ');return r.fix.up?`Hai speso più del previsto per 3 mesi di fila (${v}).`:`Negli ultimi 3 mesi ne hai usato poco (${v}).`};
  return `<section class="closeBud" id="closeBud"><h4>Budget di ${mon}</h4><p class="muted small">Nei campi ci sono i budget di adesso: se non li tocchi restano uguali.${nFix?` Per ${nFix===1?'una voce':nFix+' voci'} ti propongo una cifra diversa (✎): premi «Usa» se ti va bene.`:''} Poi premi <b>Conferma</b>.</p>`
    +(nFix>1?`<p><button type="button" class="small" id="closeUseAll">✎ Usa tutte le proposte (${nFix})</button></p>`:'')
    +rows.map(r=>{const once=!r.fix&&r.v>3*r.b&&r.p2<r.b;
      return `<div class="cbRow" data-row="${esc(r.id)}"><div class="cbName"><b>${esc(r.name)}</b>${r.grp?'<span class="muted small cbKind">gruppo</span>':''}<span class="muted small">A ${pmon}: ${euro(r.v)} di ${euro(r.e)}${r.v>r.e?' · <span class="neg">superato</span>':''}</span>`
      +(once?`<span class="small muted">Sembra una spesa che capita di rado (nei 2 mesi prima: ${euro(r.p2)}): se è annuale non serve alzare il budget del mese.</span>`:'')
      +(r.fix?`<span class="small cbWhy">✎ Proposta: ${euro(r.sugg)} invece di ${euro(r.b)}. ${why(r)}</span><button type="button" class="small cbUse" data-close-use="${esc(r.id)}" data-sugg="${numIn(r.sugg)}" data-b="${numIn(r.b)}">Usa ${euro(r.sugg)}</button>`:'')
      +`</div><span class="cbIn"><input class="num" data-close="${esc(r.id)}" data-b0="${r.b}" value="${numIn(r.b)}" inputmode="decimal" enterkeyhint="next" placeholder="${numIn(r.b)}" aria-label="Budget di ${mon} per ${esc(r.name)}${r.grp?' (gruppo)':''}, in euro"><span aria-hidden="true">€</span></span></div>`}).join('')
    +`<p class="small cbTot" id="closeTot"></p></section>`;
}
// conta i budget che cambiano, aggiorna i pulsanti «Usa» e il totale (mentre scrivi)
function closeRefresh(){
  const box=$('closeBud');if(!box)return;
  const [pY,pM]=prevMonthKey(),inc=gInc(pY,pM),mon=MONTHS[new Date().getMonth()].toLowerCase();
  let n=0,tot=0;const inps=[...box.querySelectorAll('input[data-close]')];if(!inps.length)return;
  for(const inp of inps){
    const b0=+inp.dataset.b0,raw=inp.value.trim(),v=raw?parseNum(raw):b0,val=v>0&&v<=1e7?round2(v):b0,ch=Math.abs(val-b0)>=0.005;
    if(ch)n++;tot+=val;inp.closest('.cbRow')?.classList.toggle('cbChanged',ch);
    const u=box.querySelector(`[data-close-use="${CSS.escape(inp.dataset.close)}"]`);
    if(u){const used=raw&&Math.abs(val-parseNum(u.dataset.sugg))<0.005;u.textContent=used?`Rimetti ${euro(parseNum(u.dataset.b))}`:`Usa ${euro(parseNum(u.dataset.sugg))}`;u.dataset.used=used?'1':''}
  }
  if(inps.length)inps[inps.length-1].setAttribute('enterkeyhint','done');
  tot=round2(tot);
  $('closeTot').innerHTML=`Totale budget di ${mon}: <b class="num">${euro(tot)}</b>`+(inc?` · entrate di ${MONTHS[pM-1].toLowerCase()} ${euro(inc)} · ${tot>inc+.005?`<span class="neg">i budget superano le entrate di ${euro(tot-inc)}</span>`:`restano <b class="num">${euro(inc-tot)}</b>`}`:'');
  $('sumDoClose').textContent=n?`✓ Conferma e chiudi il mese (${n===1?'1 budget cambia':n+' budget cambiano'})`:'✓ Conferma e chiudi il mese';
}
function applyClose(){
  const rows=new Map(closeRows().map(r=>[r.id,r])),old=[],fixKept=[];let bad=0,skipped=0,lost=0;
  for(const inp of $('sumBody').querySelectorAll('input[data-close]')){
    const r=rows.get(inp.dataset.close),touched=inp.value!==inp.defaultValue;
    if(!r){if(touched&&inp.value.trim())lost++;continue}
    if(!inp.value.trim())continue;
    const v=parseNum(inp.value);if(!(v>0)||v>1e7){bad++;inp.setAttribute('aria-invalid','true');continue}
    inp.removeAttribute('aria-invalid');
    // campo non toccato ma budget cambiato nel frattempo (sincronizzazione, altra scheda): resta quello nuovo
    if(!touched&&Math.abs(r.b-(+inp.dataset.b0))>=0.005){skipped++;continue}
    if(Math.abs(round2(v)-r.b)>=0.005)old.push([r.id,r.b,round2(v)]);
    else if(r.fix)fixKept.push(r);
  }
  if(bad){toast(bad===1?'Una cifra non è valida: correggila o lascia il campo vuoto':`${bad} cifre non valide: correggile o lascia i campi vuoti`);$('sumBody').querySelector('[aria-invalid="true"]')?.focus();return}
  const key=ym(...prevMonthKey());
  // fotografia dei budget del mese chiuso (prima delle modifiche): il riepilogo di quel mese non cambia più
  const snap={};for(const r of rows.values())snap[r.id]=r.b;
  const closed={};for(const[k,x]of Object.entries(state.prefs.closed||{}).sort().slice(-23))closed[k]=x;
  closed[key]={t:Date.now(),b:snap};prefSet('closed',closed);
  const bs0={...(state.prefs.budSince||{})};
  for(const[id,,v]of old)setBudById(id,v);
  // proposta vista e non accettata: l'avviso «Porta a …» non la ripete fino alla prossima chiusura
  if(fixKept.length){local.tipHide={...(local.tipHide||{})};for(const r of fixKept)local.tipHide[`bfix:${r.id}:${r.b}`]=Date.now()+35*864e5}
  local.sumSeen=key;local.monthClosed=key;writeJSON(LOCAL_KEY,local);
  save();closeDraft.clear();closeArmed=false;
  $('sumDlg').close();renderSumReady();
  const [,pM]=prevMonthKey(),extra=(skipped?` · ${skipped===1?'un budget era già stato cambiato altrove: lasciato com\'è':skipped+' budget già cambiati altrove: lasciati come sono'}`:'')+(lost?` · ${lost===1?'un budget non esiste più: cifra non applicata':lost+' budget non esistono più: cifre non applicate'}`:'');
  toast((old.length?`${MONTHS[pM-1]} chiuso: ${old.length===1?'un budget aggiornato':old.length+' budget aggiornati'}`:extra?`${MONTHS[pM-1]} chiuso`:`${MONTHS[pM-1]} chiuso: budget confermati`)+extra,
    old.length?{label:'Annulla',fn:()=>{
      // si rimette la cifra di prima solo dove c'è ancora quella messa dalla chiusura: le modifiche fatte dopo restano
      let kept=0;const back=[];for(const[id,b,v]of old){const cur=getBudById(id);if(cur!==undefined&&Math.abs(cur-v)<0.005){setBudById(id,b);back.push(id)}else kept++}
      const bs={...state.prefs.budSince};for(const id of back)if(bs0[id])bs[id]=bs0[id];else delete bs[id];prefSet('budSince',bs);
      save();toast(kept?`Budget di prima ripristinati, tranne ${kept===1?'uno cambiato':kept+' cambiati'} nel frattempo`:'Budget di prima ripristinati')}}:undefined);
}
function openSummary(Y,M,closing){
  sumYM=[Y,M];const S=monthSummary(Y,M);
  $('sumTitle').textContent=`Riepilogo di ${MONTHS[M-1].toLowerCase()} ${Y}${S.isCur?' (finora)':''}`;
  $('sumBody').innerHTML=summaryHtml(S);
  const[pY,pM]=prevMonthKey(),isPrev=Y===pY&&M===pM;sumClosing=!!closing&&isPrev;
  if(sumClosing){
    $('sumBody').insertAdjacentHTML('beforeend',closeHtml());
    for(const inp of $('sumBody').querySelectorAll('input[data-close]'))if(closeDraft.has(inp.dataset.close))inp.value=closeDraft.get(inp.dataset.close);
    closeRefresh();
  }else{
    $('sumDoClose').textContent='✓ Conferma e chiudi il mese';
    // il mese appena finito si può chiudere anche da qui (dopo il 10, o dopo aver nascosto la card)
    if(isPrev&&!closedInfo(ym(pY,pM))&&local.monthClosed!==ym(pY,pM)&&S.n)$('sumBody').insertAdjacentHTML('beforeend',`<p class="closeStart"><button type="button" id="closeStart">Chiudi ${MONTHS[pM-1].toLowerCase()} e prepara i budget di ${MONTHS[new Date().getMonth()].toLowerCase()}</button></p>`);
  }
  $('sumDoClose').hidden=!sumClosing||!$('closeBud')?.querySelector('input');$('sumClose').textContent=sumClosing?'Più tardi':'Chiudi';
  $('sumClose').classList.toggle('primary',!sumClosing||$('sumDoClose').hidden);
  $('sumDlg').classList.toggle('closing',sumClosing&&!$('sumDoClose').hidden);
  const t=new Date();$('sumNext').disabled=Y>t.getFullYear()||(Y===t.getFullYear()&&M>=t.getMonth()+1);
  if(!$('sumDlg').open)$('sumDlg').showModal();
}
function prevMonthKey(){const t=new Date(),d=new Date(t.getFullYear(),t.getMonth()-1,1);return[d.getFullYear(),d.getMonth()+1]}
function renderSumReady(){
  const t=new Date(),[pY,pM]=prevMonthKey(),key=ym(pY,pM),isCur=y===t.getFullYear()&&m===t.getMonth()+1;
  const show=isCur&&t.getDate()<=10&&local.sumSeen!==key&&!closedInfo(key)&&expMonth(pY,pM).length>0;
  $('sumReady').hidden=!show;if(!show)return;
  const S=monthSummary(pY,pM);
  $('sumReadyTitle').textContent=`Com'è andato ${MONTHS[pM-1].toLowerCase()}?`;
  const st=monthStory(S);
  $('sumReadyInfo').innerHTML=st?st.html:esc(`Speso ${euro(S.spent)}${S.saved!=null?` · ${S.saved>=0?'risparmiato':'oltre le entrate'} ${euro(Math.abs(S.saved))}`:''}. Guarda il riepilogo completo.`);
}
(()=>{
  const seen=()=>{const prev=local.sumSeen;local.sumSeen=ym(...prevMonthKey());writeJSON(LOCAL_KEY,local);$('sumReady').hidden=true;
    toast('Nascosto fino al mese prossimo. Puoi chiudere il mese anche da «Riepilogo del mese»',{label:'Annulla',fn:()=>{local.sumSeen=prev??null;writeJSON(LOCAL_KEY,local);renderSumReady();$('sumReadyOpen').focus()}})};
  const startClose=()=>{closeDraft.clear();closeArmed=true;openSummary(...prevMonthKey(),true);$('closeBud')?.querySelector('input,button')?.focus()};
  $('sumReadyOpen').addEventListener('click',()=>{closeDraft.clear();closeArmed=true;openSummary(...prevMonthKey(),true)});
  $('sumDoClose').addEventListener('click',applyClose);
  $('sumBody').addEventListener('click',ev=>{
    if(ev.target.closest('#closeSetBud')){local.sumSeen=ym(...prevMonthKey());writeJSON(LOCAL_KEY,local);$('sumDlg').close();renderSumReady();show('budget');return}
    if(ev.target.closest('#closeStart')){startClose();return}
    const u=ev.target.closest('[data-close-use]');
    if(u){const inp=$('sumBody').querySelector(`input[data-close="${CSS.escape(u.dataset.closeUse)}"]`);if(!inp)return;
      inp.value=u.dataset.used?u.dataset.b:u.dataset.sugg;closeDraft.set(inp.dataset.close,inp.value);closeRefresh();return}
    if(ev.target.closest('#closeUseAll')){for(const b of $('sumBody').querySelectorAll('[data-close-use]')){const inp=$('sumBody').querySelector(`input[data-close="${CSS.escape(b.dataset.closeUse)}"]`);if(inp){inp.value=b.dataset.sugg;closeDraft.set(inp.dataset.close,inp.value)}}closeRefresh()}
  });
  $('sumBody').addEventListener('input',ev=>{if(ev.target.matches('input[data-close]')){closeDraft.set(ev.target.dataset.close,ev.target.value);closeRefresh()}});
  // Invio passa al campo dopo (come in un modulo); sull'ultimo porta su «Conferma», che si preme apposta
  $('sumBody').addEventListener('keydown',ev=>{
    if(ev.key!=='Enter'||!ev.target.matches('input[data-close]'))return;ev.preventDefault();
    const L=[...$('sumBody').querySelectorAll('input[data-close]')],i=L.indexOf(ev.target);
    if(i>=0&&i<L.length-1){L[i+1].focus();L[i+1].select?.()}else if(!$('sumDoClose').hidden)$('sumDoClose').focus();
  });
  $('sumReadyClose').addEventListener('click',seen);
  $('btnSummary').addEventListener('click',()=>{closeArmed=false;openSummary(y,m)});
  $('sumClose').addEventListener('click',()=>$('sumDlg').close());
  $('sumPrev').addEventListener('click',()=>{const d=new Date(sumYM[0],sumYM[1]-2,1);openSummary(d.getFullYear(),d.getMonth()+1,closeArmed)});
  $('sumNext').addEventListener('click',()=>{const d=new Date(sumYM[0],sumYM[1],1);openSummary(d.getFullYear(),d.getMonth()+1,closeArmed)});
  $('sumImg').addEventListener('click',async()=>{
    const S=monthSummary(...sumYM),c=summaryImage(S),name=`budget-flow-${S.key}.png`;
    const blob=await new Promise(r=>c.toBlob(r,'image/png'));c.width=c.height=0;if(!blob){toast('Non riesco a creare l’immagine');return}
    const f=new File([blob],name,{type:'image/png'});
    if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f],title:`Riepilogo ${MONTHS[S.M-1].toLowerCase()} ${S.Y}`});return}catch(e){if(e.name==='AbortError')return}}
    await download(name,blob,'image/png');toast('Immagine salvata');
  });
  // PDF: si stampa solo il riepilogo ("Salva come PDF" nella finestra di stampa)
  $('sumPdf').addEventListener('click',()=>{
    const S=monthSummary(...sumYM),pa=$('printArea');
    pa.innerHTML=`<h1>Budget Flow · ${MONTHS[S.M-1]} ${S.Y}</h1><p class="sub">Riepilogo del mese${profiles.list.length>1?' · '+esc(PROFILE.name):''} · creato il ${itDate(todayStr())}</p>${summaryHtml(S)}`;
    const t0=document.title;document.title=`Budget Flow - riepilogo ${MONTHS[S.M-1].toLowerCase()} ${S.Y}`;
    const done=()=>{removeEventListener('afterprint',done);pa.innerHTML='';document.title=t0;if(!$('sumDlg').open)$('sumDlg').showModal()};addEventListener('afterprint',done);
    $('sumDlg').close();setTimeout(()=>window.print(),50);
  });
})();

// ---------- Oggi puoi spendere ----------
/* 83 · regola del proprietario: la cifra parte dal TOTALE DEI BUDGET e non dipende dallo stipendio.
   (budget − spese già fatte − previste − fisse in arrivo − quota delle spese annuali) ÷ giorni che restano, oggi compreso.
   Contano le categorie con un budget; il pagamento di una spesa annuale conta sempre, per intero, nel suo mese.
   Senza nessun budget si parte dalle entrate, e si toglie anche il risparmio per gli obiettivi. */
function dailyAllowance(){
  const t=new Date(),Y=t.getFullYear(),M=t.getMonth()+1,dim=new Date(Y,M,0).getDate(),d=t.getDate(),today=todayStr(),cur=today.slice(0,7);
  const all=expMonth(Y,M),inc=gInc(Y,M);
  // categorie coperte da un budget: quelle dei gruppi con budget, più quelle con un budget proprio fuori da esse
  const gB=state.groups.filter(g=>g.budget>0),inG=new Set(gB.flatMap(g=>groupCats(g.id)));
  const budCats=new Set([...inG,...Object.keys(state.budgets).filter(c=>!inG.has(c))]);
  const budTot=round2(gB.reduce((a,g)=>a+effB('g:'+g.id,g.budget,Y,M),0)+Object.entries(state.budgets).reduce((a,[c,v])=>inG.has(c)?a:a+effB('c:'+c,v,Y,M),0));
  const src=budTot>0?'budget':'entrate',base=budTot>0?budTot:inc,AI=annIds();
  const exps=src==='budget'?all.filter(e=>budCats.has(e.category)||AI.has(e.id)):all,out=round2(sum(all)-sum(exps));   // out: spese in categorie senza budget
  if(!base)return null;
  // rate, affitto e ricorrenti che scadono oggi non sono «spese di oggi»: si tolgono dal mese, non dalla cifra del giorno
  const fixToday=e=>e.date===today&&(e.rec||isFixedExp(e));
  const spentBefore=round2(exps.reduce((a,e)=>e.date<today||fixToday(e)?a+e.amount:a,0));
  const spentToday=round2(exps.reduce((a,e)=>e.date===today&&!fixToday(e)?a+e.amount:a,0));
  const planned=round2(exps.reduce((a,e)=>e.date>today?a+e.amount:a,0));
  // 83: l'elenco serve anche alla spiegazione («i»): quali spese fisse, quando, e da dove le conosce l'app
  const okCat=c=>src==='entrate'||budCats.has(c),upList=[
    ...recLeftList(r=>okCat(r.category)).map(r=>({t:r.note||r.category,day:Math.min(r.day,dim),amount:r.amount,rec:1})),
    // spese fisse inserite a mano (es. mutuo) che questo mese non sono ancora arrivate
    ...[...fixedCats()].filter(([c])=>okCat(c)&&!fixedPaid(c,Y,M)&&!state.recurring.some(r=>r.category===c&&r.start<=cur&&(!r.end||r.end>=cur))).map(([c,f])=>({t:c,day:Math.min(f.day,dim),amount:f.amount}))];
  const upcoming=round2(upList.reduce((a,x)=>a+x.amount,0));
  let goals=0;
  // obiettivi: la quota del mese (o quanto ci hai già versato, se di più); i versamenti negli obiettivi senza scadenza
  // sono soldi già messi da parte. Versare in un obiettivo non fa mai salire la cifra «puoi spendere».
  if(src==='entrate')for(const g of state.goals){
    const thisMonth=state.goalMoves.reduce((a,mv)=>mv.goal===g.id&&mv.date.startsWith(cur)?a+mv.amount:a,0);
    const{rest}=goalInfo(g);
    if(!g.deadline||rest<=0){goals+=Math.max(0,thisMonth);continue}
    const[dy,dm]=g.deadline.split('-').map(Number),n=(dy-Y)*12+(dm-M)+1;if(n<1){goals+=Math.max(0,thisMonth);continue}
    goals+=Math.max(Math.ceil((rest+thisMonth)/n),thisMonth);
  }
  goals=round2(goals);
  const annual=annMonth(Y,M).q;   // 83: la quota del mese si toglie sempre
  const avail=round2(base-spentBefore-planned-upcoming-goals-annual),daysLeft=dim-d+1;
  const perDay=round2(avail/daysLeft),left=round2(perDay-spentToday);
  const tomorrow=daysLeft>1?round2((avail-spentToday)/(daysLeft-1)):null;
  return{src,base,inc,out,perDay,left,spentBefore,spentToday,planned,upcoming,upList,goals,annual,avail,daysLeft,tomorrow};
}
// ---------- Riquadro principale della Home (design «E», tappa 1) ----------
/* Mese in corso con «Oggi puoi spendere» acceso in «Personalizza la Home» e i dati per calcolarlo (stipendio/entrate o budget):
   la cifra grande è quanto puoi spendere oggi (stesso calcolo di dailyAllowance), con una frase, la barra del mese
   (segno di oggi e ricorrenti in arrivo) e tre caselle. Negli altri casi il riquadro resta il riepilogo del mese di prima. */
function heroMarks(){
  const t=new Date(),dim=new Date(t.getFullYear(),t.getMonth()+1,0).getDate(),out=[];
  for(let d=t.getDate()+1;d<=dim;d++){const date=isoDate(new Date(t.getFullYear(),t.getMonth(),d));
    const rs=upcomingOn(date),pl=(byDate.get(date)?.items||[]);
    if(rs.length||pl.length)out.push({d,date,items:[...rs.map(r=>({title:r.note||r.category,category:r.category,amount:r.amount,rec:1})),...pl.map(e=>({title:e.note||e.category,category:e.category,amount:e.amount}))]})}
  return{dim,out};
}
/* 79: riga «Spese annuali» del riquadro principale: sempre visibile se ce ne sono. Dice se la quota è già tolta dalla cifra grande
   («Oggi puoi spendere» acceso) oppure no. Mesi passati: la quota di quel mese; mesi futuri: niente. */
// 80: spesa appena segnata: la quota comincia dal mese dopo, si dice da quando
function annNextTxt(c){
  if(!c.isCurrent)return'';const ci=y*12+m-1;let k=Infinity,q=0;
  for(const a of annList()){const I=annualInfo(a,ci);if(I.first<=ci||I.done)continue;if(I.first<k){k=I.first;q=I.q}else if(I.first===k)q+=I.q}
  return k<Infinity?`Da ${annMonthTxt(idxYm(k))}: ${euro(round2(q))} al mese.`:'';
}
function renderHeroAnn(c,taken){
  const b=$('heroAnn'),A=c.isFuture||!annList().length?null:annMonth(y,m),show=!!A&&(A.q>0||c.isCurrent&&annList().some(a=>!annualInfo(a).done));   // tutte recuperate: niente riga
  b.hidden=!show;if(!show){$('heroAnnT').textContent=$('heroAnnS').textContent='';return}
  $('heroAnnT').innerHTML=`<span>Spese annuali: ${euro(A.q)} ${c.isCurrent?'questo mese':aMon(MONTHS[m-1].toLowerCase())}</span><i> · </i><span>${euro(A.acc)} recuperati</span>`;
  $('heroAnnS').textContent=(!(A.q>0)?(annNextTxt(c)||'Per ora non serve mettere da parte altro.'):taken?'Quota già tolta dalla cifra qui sopra.':c.isCurrent?'Quota da mettere da parte: non è tolta dalla cifra qui sopra.':'La quota non è tolta dalla cifra qui sopra.');
}
function renderHero(c){
  const a=c.isCurrent?dailyAllowance():null;heroA=a;   // renderToday riusa lo stesso calcolo
  const on=!!a&&!homeOff('todayCard'),hero=$('saldoBig').closest('.hero');
  try{renderHeroAnn(c,on)}catch(err){$('heroAnn').hidden=true;logError(err,'riga spese annuali')}
  hero.classList.toggle('heroToday',on);
  $('heroInfo').hidden=$('heroSub').hidden=$('hBar').hidden=!on;$('gaugeCaption').hidden=on;
  // tre caselle: entrate, spese, e (mese in corso) quello che deve ancora arrivare, altrimenti la media al giorno
  // nelle caselle strette gli importi sono arrotondati all'euro; la cifra esatta è nel suggerimento (title) e nel resto della Home
  const tile=(id,v,txt)=>{const b=$(id);b.textContent=v==null?'—':Math.abs(v)>=1000?euroInt(v):euro(v);b.title=v==null?'':txt+': '+euro(v)};
  tile('htInc',c.inc||null,'Entrate');tile('htExp',c.t,'Spese');
  const up=c.isCurrent?round2(recLeft()+c.plannedM):0;
  $('htUpL').textContent=c.isCurrent?'Nel mese':'Media al giorno';
  tile('htUp',c.isCurrent?up:c.isFuture?null:c.avgAll,c.isCurrent?'Ancora da pagare nel mese':'Media al giorno');
  $('htUpB').title=c.isCurrent?'Ricorrenti ancora da registrare e spese in programma di questo mese':'Tutto lo speso del mese diviso i giorni';
  $('htIncB').title=c.inc&&c.extra&&c.sal?`Entrate: stipendio ${euro(c.sal)} + altre entrate ${euro(c.extra)} · tocca per cambiare lo stipendio`:'Stipendio e altre entrate del mese: tocca per cambiare lo stipendio';
  if(!on)return;
  const lbl=$('heroLabel'),big=$('saldoBig'),sub=$('heroSub');
  const days=`${a.daysLeft} ${a.daysLeft===1?'giorno':'giorni'}`;
  // giudice 67: l'ultimo giorno del mese, o senza un ritmo di spesa (meno di 1 € al giorno: solo spese fisse, nessuno storico),
  // la frase «se resti sotto i 0 € al giorno» non ha senso: si usa la frase sulla quota del giorno
  // 83: partendo dai budget la frase parla dei budget; quanto avanza delle entrate si legge nella spiegazione («i»)
  const fc=a.src==='entrate'&&heroFc&&heroFc.has&&heroFc.rate>=1&&a.daysLeft>1?heroFc:null,leftover=fc?Math.round(c.inc-fc.total-a.goals-a.annual):null;
  const proj=fc?(leftover>=0?` Se resti sotto i <b>${euroInt(Math.max(fc.rate,0))}</b> al giorno, a fine mese ti avanzano circa <b>${euroInt(leftover)}</b>.`
    :` Al ritmo di adesso (circa ${euroInt(fc.rate)} al giorno) a fine mese andresti sotto di circa <b>${euroInt(-leftover)}</b>`):'';
  const spent=a.spentToday?`Già spesi oggi <b>${euro(a.spentToday)}</b>.`:'Oggi non hai ancora speso nulla.';
  if(a.avail<=0){
    lbl.textContent='Questo mese hai già usato tutto il disponibile';{const v=round2(a.avail-a.spentToday);big.textContent=(v<0?'\u2212':'')+euro(Math.abs(v))}big.className='big num neg';
    sub.innerHTML=`Mancano ${days} alla fine del mese.${a.spentToday?` Comprende le spese di oggi (${euro(a.spentToday)}).`:''}${proj}${proj&&leftover<0?'.':''}`;
  }else if(a.left>=0){
    lbl.textContent=a.spentToday?'Oggi puoi spendere ancora':'Oggi puoi spendere';big.textContent=euro(a.left);big.className='big num';
    sub.innerHTML=spent+(fc?(leftover>=0?proj:proj+`: per arrivare in pari resta sotto i <b>${euroInt(Math.floor(a.perDay))}</b> al giorno.`)
      :a.daysLeft<=1?` Oggi è l’ultimo giorno del mese${a.src==='budget'?'':': quello che non spendi resta da parte'}.`
      :` Resta sotto i <b>${euroInt(Math.floor(a.perDay))}</b> al giorno per ${a.src==='budget'?'rispettare i budget':'arrivare in pari'} fino a fine mese (${days}).`);
  }else{
    lbl.textContent='Oggi hai superato la quota di';big.textContent=euro(-a.left);big.className='big num neg';
    sub.innerHTML=`Quota di oggi ${euro(a.perDay)}, spesi <b>${euro(a.spentToday)}</b>.${a.tomorrow!=null?` Da domani la quota scende a <b>${euro(Math.max(0,a.tomorrow))}</b> al giorno.`:''}`;
  }
  // barra del mese: quanto del disponibile è già usato, il segno di oggi e le ricorrenti/spese in programma in arrivo
  const used=round2(a.base-a.avail-a.planned-a.upcoming-a.goals-a.annual+a.spentToday)||0,pct=a.base>0?used/a.base*100:0;
  const{dim,out}=heroMarks(),td=new Date().getDate();
  $('hFill').style.width=Math.max(0,Math.min(pct,100)).toFixed(1)+'%';$('hTrack').classList.toggle('over',pct>100);
  $('hTrack').setAttribute('aria-valuenow',Math.round(Math.max(0,Math.min(pct,100))));
  $('hTrack').setAttribute('aria-valuetext',`Usati ${euro(used)} di ${euro(a.base)}; oggi è il giorno ${td} di ${dim}`);
  $('hToday').style.left=(td/dim*100).toFixed(2)+'%';
  const mk=out.map(x=>{const tot=round2(x.items.reduce((s2,i)=>s2+i.amount,0)),tt=`${x.d} ${MONTHS[new Date().getMonth()].toLowerCase()}: `+x.items.map(i=>`${i.title} ${euro(i.amount)}${i.rec?' (ricorrente)':''}`).join(', ');
    return`<i class="hMark" style="left:${((x.d-.5)/dim*100).toFixed(2)}%" title="${esc(tt)}" data-tot="${tot}">${esc(catIcon(x.items[0].category))}</i>`}).join('');
  const mb=$('hMarks');if(mb._h!==mk){mb._h=mk;mb.innerHTML=mk}
  // la barra è un «progressbar» (i lettori di schermo non leggono quello che contiene): le scadenze vanno nel suo testo
  if(out.length)$('hTrack').setAttribute('aria-valuetext',$('hTrack').getAttribute('aria-valuetext')+'. In arrivo: '+out.map(x=>`il ${x.d} `+x.items.map(i=>`${i.title} ${euro(i.amount)}`).join(', ')).join('; '));
  $('hBarCap').textContent=`Usati ${euro(used)} di ${euro(a.base)}${a.src==='budget'?' di budget':''} (${Math.round(pct)}%)`;
}
// 83 · il conto passo per passo, dietro il pulsante «i»
function allowHtml(a){
  const bud=a.src==='budget',row=(l,v,cls='')=>`<div class="alRow ${cls}"><span>${l}</span><b class="num">${v}</b></div>`,less=(l,v)=>v?row('− '+l,euro(v)):'';
  const fc=bud&&a.inc&&heroFc&&heroFc.has&&heroFc.rate>=1&&a.daysLeft>1?Math.round(a.inc-heroFc.total-a.annual):null,over=bud&&a.inc?round2(a.base+a.annual-a.inc):0;
  const ups=a.upList.sort((p,q)=>p.day-q.day).map(x=>`<div class="alSub muted"><span>${esc(x.t)} · ${x.rec?'ricorrente, il':'di solito il'} ${x.day}</span><span class="num">${euro(x.amount)}</span></div>`).join(''),hab=a.upList.some(x=>!x.rec);
  const notes=[
    hab?'«Di solito»: nei mesi scorsi l’hai pagata una volta al mese a cifra quasi uguale, quindi l’app la aspetta anche questo mese. Quando la segni non viene tolta due volte; se non la paghi più, dopo qualche mese sparisce da sola.':'',
    a.out?`Hai anche ${euro(a.out)} di spese in categorie senza budget: qui non contano.`:'',
    over>0?`<b>Attenzione:</b> budget e quota annuale superano le entrate del mese di ${euro(over)}.`:'',
    fc==null?'':fc>=0?`Delle entrate del mese, al ritmo di adesso, avanzano circa ${euroInt(fc)}.`:`Al ritmo di adesso le spese del mese superano le entrate di circa ${euroInt(-fc)}.`,
    bud?'Lo stipendio non cambia questa cifra. Le spese fisse contano solo se la loro categoria ha un budget.':'Non hai ancora budget: il conto parte dalle entrate. Con i budget partirà da quelli.'].filter(Boolean);
  return`<div class="alBox">${row(bud?'Budget totale del mese':'Entrate del mese',euro(a.base))}${less('Spese già fatte',a.spentBefore)}${less('Spese fisse in arrivo',a.upcoming)}${ups}${less('Spese in programma',a.planned)}${less('Quota spese annuali',a.annual)}${less('Obiettivi di risparmio',a.goals)}
    ${row('Restano',euro(a.avail),'alTot')}${a.avail>0?row(a.daysLeft===1?'÷ 1 giorno (oggi)':`÷ ${a.daysLeft} giorni, oggi compreso`,euro(a.perDay)):''}${less('Spesi oggi',a.spentToday)}${row(a.avail>0?(a.left<0?'Oggi sei oltre di':'Oggi puoi spendere'):'Sei oltre di',euro(a.avail>0?Math.abs(a.left):Math.abs(round2(a.avail-a.spentToday))),'alTot')}</div>${notes.map(n=>`<p class="muted">${n}</p>`).join('')}`;
}
on('heroInfo','click',()=>{const a=dailyAllowance();if(!a)return;
  choose('Come calcolo «Oggi puoi spendere»',allowHtml(a),[{v:'ok',label:'Ho capito',primary:true},{v:'set',label:'Cambia la Home'}]).then(v=>{if(v==='set')$('homeEditBtn').click()})});
on('heroAnn','click',()=>{show('budget');
  if($('annCard').classList.contains('blkOff')){const L=layoutOf('budget');
    toast('Il riquadro «Spese annuali» è nascosto in Piani',{label:'Mostra',fn:()=>{saveLayout('budget',{order:L.order,off:L.off.filter(k=>k!=='annCard')});goAnn()}});return}
  goAnn()});
function goAnn(){goPlan('#annCard');$('annNew').focus({preventScroll:true})}
on('htIncB','click',()=>{const s=$('salary');s.scrollIntoView({block:'center',behavior:SMOOTH()});s.focus({preventScroll:true});s.select?.()});
on('htExpB','click',()=>{$('search').value='';$('fCat').value='';movType='';movLimit=MOV_PAGE;show('mov');scrollTo(0,0)});
on('htUpB','click',()=>{const c=$('upCard');if(c&&!c.hidden&&!c.classList.contains('blkOff'))c.scrollIntoView({block:'start',behavior:SMOOTH()});else{movType='fut';show.keepMt=1;show('mov');scrollTo(0,0)}});
function renderToday(pre,force){
  const card=$('todayCard'),t=new Date(),isCur=y===t.getFullYear()&&m===t.getMonth()+1;
  card.hidden=!isCur;if(!isCur&&!force)return;
  const a=pre!==undefined?pre:dailyAllowance(),lbl=$('tcLabel'),val=$('tcVal'),info=$('tcInfo'),bar=$('tcBarWrap');
  // il riquadro in alto mostra già la cifra di oggi: questo resta per le spiegazioni (pulsante «i») e quando mancano i dati
  if(a&&$('saldoBig').closest('.hero').classList.contains('heroToday'))card.hidden=true;
  if(!a){lbl.textContent='Quanto puoi spendere oggi?';val.textContent='—';val.className='num';bar.hidden=true;
    info.textContent='Metti un budget alle categorie (in Piani) o inserisci lo stipendio del mese: ti dirò ogni giorno quanto puoi spendere.';return}
  bar.hidden=a.avail<=0;
  const used=a.perDay>0?Math.min(100,a.spentToday/a.perDay*100):100;
  $('tcBar').style.width=used.toFixed(1)+'%';bar.classList.toggle('over',a.left<0);bar.setAttribute('aria-valuenow',Math.round(used));
  $('tcChip').style.setProperty('--c',a.left<0||a.avail<=0?'var(--neg)':'var(--pos)');
  const parts=[];
  if(a.planned)parts.push(`spese già previste ${euro(a.planned)}`);
  if(a.upcoming)parts.push(`spese fisse in arrivo ${euro(a.upcoming)}`);
  if(a.goals)parts.push(`risparmio per gli obiettivi ${euro(a.goals)}`);
  if(a.annual)parts.push(`quota per le spese annuali ${euro(a.annual)}`);
  const kept=parts.length?` Ho già tenuto da parte: ${parts.join(', ')}.`:'';
  const base=a.src==='budget'?' Calcolato sui budget delle categorie.':'';
  if(a.avail<=0){
    // la cifra comprende anche le spese di oggi (prima erano escluse: il rosso sembrava più piccolo del vero)
    lbl.textContent='Questo mese hai già usato tutto il disponibile';val.textContent=euro(round2(a.avail-a.spentToday));val.className='num neg';
    info.textContent=`Mancano ${a.daysLeft} ${a.daysLeft===1?'giorno':'giorni'} alla fine del mese.${a.spentToday?` Comprende le spese di oggi (${euro(a.spentToday)}).`:''}${kept}${base}`;
  }else if(a.left>=0){
    lbl.textContent=a.spentToday?'Oggi puoi spendere ancora':'Oggi puoi spendere';val.textContent=euro(a.left);val.className='num pos';
    info.textContent=`Quota di oggi ${euro(a.perDay)}${a.spentToday?`, già spesi ${euro(a.spentToday)}`:''} · ${a.daysLeft} ${a.daysLeft===1?'giorno':'giorni'} alla fine del mese.${kept}${base}`;
  }else{
    lbl.textContent='Oggi hai superato la quota di';val.textContent=euro(-a.left);val.className='num neg';
    info.textContent=`Quota di oggi ${euro(a.perDay)}, spesi ${euro(a.spentToday)}.${a.tomorrow!=null?` Da domani la quota scende a ${euro(Math.max(0,a.tomorrow))} al giorno.`:''}${kept}${base}`;
  }
}

// ---------- Domande in italiano ----------
const MESI_IT=['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'];
const NUM_IT={un:1,uno:1,una:1,due:2,tre:3,quattro:4,cinque:5,sei:6,sette:7,otto:8,nove:9,dieci:10,undici:11,dodici:12};
const ASK_STOP=new Set(('costa costano costato costati costata mi ci quanto quanti quante ho hai abbiamo ha speso spesa spese spendo spendere spend in al alla allo ai agli alle nel nella nei negli nelle per di del della dei degli delle da dal dalla dai dall nell dell all sull coll quell il lo la i gli le un una uno e ed o a ad tra fra con su sul sulla mio mia miei mie cosa dove quale quali qual che chi volte volta totale media mediamente piu meno quest questo questa questi anno anni mese mesi settimana settimane giorno giorni oggi ieri ultimo ultimi ultima ultime scorso scorsa sempre fino come mi ci ne c tutto tutti tutte soldi euro mostra mostrami elenca elenco dimmi vorrei sapere categoria categorie entrate entrata guadagnato guadagni incassato incassi ricevuto risparmiato risparmio risparmi cara caro care cari alta alto alte massima massimo grande grandi maggiore numero fatto fatte avuto sono stato stata movimenti movimento pagato pagati pagate corrente andato andata andati andate stato stati comprato comprata comprati acquistato acquistati preso presi uscito usciti mangiato bevuto fare fatti giornaliera giornaliero giornaliere giornalieri '+MESI_IT.join(' ')+' '+Object.keys(NUM_IT).join(' ')).split(' '));
function parseAsk(raw){
  const q=nrm(raw).replace(/\bnatale\b/g,'dicembre');if(!q)return null;   // «regali a natale» = dicembre
  const W=q.split(' '),T=new Date(),today=todayStr(),Y0=T.getFullYear(),M0=T.getMonth()+1;
  const has=re=>re.test(q);
  let perMonth=false,from='',to=today,plabel='',structured=has(/\b(quanto|quanti|quante|quale|qual|dove|media|mediamente|totale|risparmiat|guadagnat|incassat|piu car|piu alt|massim)/);
  const dISO=dt=>isoDate(dt);
  const monthRange=(Y,M)=>[`${Y}-${pad(M)}-01`,dISO(new Date(Y,M,0))];
  const per=(f,t,l)=>{from=f;to=t;plabel=l;structured=true};
  let mt;
  if(mt=q.match(/\bdal? (\d{1,2}[\/.\-]\d{1,2}(?:[\/.\-]\d{2,4})?) al? (\d{1,2}[\/.\-]\d{1,2}(?:[\/.\-]\d{2,4})?)/)||raw.match(/\bdal? (\d{1,2}[\/.\-]\d{1,2}(?:[\/.\-]\d{2,4})?) al? (\d{1,2}[\/.\-]\d{1,2}(?:[\/.\-]\d{2,4})?)/i)){
    // D77: date senza anno: l'anno in corso, ma se così il periodo sarebbe tutto nel futuro (es. «dal 1/12 al 31/12» il 3 gennaio) è quello dell'anno scorso
    const noY=t=>!/\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}/.test(t),fx=(t,Y)=>parseBankDate(noY(t)?t+'/'+Y:t);let a=fx(mt[1],Y0),b=fx(mt[2],Y0);
    if(a&&b&&noY(mt[1])&&a>today){const a1=fx(mt[1],Y0-1),b1=noY(mt[2])?fx(mt[2],a1&&b<a?Y0:Y0-1):b;if(a1&&b1){a=a1;b=b1}}
    if(a&&b)per(a,b,`dal ${itDate(a)} al ${itDate(b)}`);
  }
  if(!plabel){
    const yr=(q.match(/\b(19|20)\d{2}\b/)||[])[0];
    const ms=[];W.forEach(w=>{const i=MESI_IT.indexOf(w);if(i>=0)ms.push(i+1)});
    // «dicembre scorso», «lo scorso natale», «dicembre dell'anno scorso»: l'ultimo già concluso (a dicembre = quello dell'anno prima)
    const prevY=has(/\b(anno scorso|scorso anno)\b/),prevOcc=has(/\bscors[oa]\b/);
    const lastOcc=M=>prevY?Y0-1:prevOcc?(M>=M0?Y0-1:Y0):M>M0?Y0-1:Y0;
    if(ms.length>=2){const Ya=yr?+yr:lastOcc(ms[0]),Yb=yr?+yr:(ms[1]>=ms[0]?Ya:Ya+1);per(monthRange(Ya,ms[0])[0],monthRange(Yb,ms[1])[1],`da ${MESI_IT[ms[0]-1]} a ${MESI_IT[ms[1]-1]} ${Yb}`)}
    else if(ms.length===1&&has(/\b(da|dal|dall) /)&&has(new RegExp('\\bda[l]? '+MESI_IT[ms[0]-1]))){const Ya=yr?+yr:lastOcc(ms[0]);per(monthRange(Ya,ms[0])[0],today,`da ${MESI_IT[ms[0]-1]} ${Ya} a oggi`)}
    else if(ms.length===1){const Ya=yr?+yr:lastOcc(ms[0]);const[a,b]=monthRange(Ya,ms[0]);per(a,b,`${aMon(MESI_IT[ms[0]-1])} ${Ya}`)}
    else if(yr)per(`${yr}-01-01`,`${yr}-12-31`,+yr===Y0?'quest\u2019anno':'nel '+yr);
    else if(mt=q.match(/\bultim[ioae] ?(\d+|un|uno|una|due|tre|quattro|cinque|sei|sette|otto|nove|dieci|undici|dodici)? ?(giorni|giorno|settimane|settimana|mesi|mese|anni|anno)\b/)){
      const n=mt[1]?(+mt[1]||NUM_IT[mt[1]]||1):1,u=mt[2],dt=new Date(T);
      // R3-2: mesi e anni come giorni e settimane: oggi compreso, il giorno di n mesi fa escluso («ultimo mese» il 20 dicembre = 21 novembre–20 dicembre).
      // Prima partiva dal 20 novembre: 31 giorni, e una spesa del 20 di ogni mese (rata, affitto) si contava due volte
      if(u.startsWith('giorn'))dt.setDate(dt.getDate()-n+1);else if(u.startsWith('settiman'))dt.setDate(dt.getDate()-7*n+1);else{const k=u.startsWith('mes')?n:12*n,dd=dt.getDate();dt.setDate(1);dt.setMonth(dt.getMonth()-k);dt.setDate(Math.min(dd,new Date(dt.getFullYear(),dt.getMonth()+1,0).getDate())+1)}
      const un={giorn:['giorno','giorni'],settiman:['settimana','settimane'],mes:['mese','mesi'],ann:['anno','anni']}[u.replace(/^(giorn|settiman|mes|ann).*/,'$1')];
      per(dISO(dt),today,n===1?`nell\u2019ultim${un[0]==='settimana'?'a':'o'} ${un[0]}`:`negli ultimi ${n} ${un[1]}`.replace('ultimi '+n+' settimane','ultime '+n+' settimane'));
    }
    else if(has(/\boggi\b/))per(today,today,'oggi');
    else if(has(/\bieri\b/)){const dt=new Date(T);dt.setDate(dt.getDate()-1);per(dISO(dt),dISO(dt),'ieri')}
    else if(has(/\b(settimana scorsa|scorsa settimana)\b/)){const dt=new Date(T);dt.setDate(dt.getDate()-((dt.getDay()+6)%7)-7);const e=new Date(dt);e.setDate(e.getDate()+6);per(dISO(dt),dISO(e),'la settimana scorsa')}
    else if(has(/\b(questa settimana|settimana)\b/)){const dt=new Date(T);dt.setDate(dt.getDate()-((dt.getDay()+6)%7));per(dISO(dt),today,'questa settimana')}
    else if(has(/\b(mese scorso|scorso mese)\b/)){const d=new Date(Y0,M0-2,1);const[a,b]=monthRange(d.getFullYear(),d.getMonth()+1);per(a,b,`${aMon(MESI_IT[d.getMonth()])} ${d.getFullYear()}`)}
    else if(has(/\b(al|ogni|a) mese\b/)){const dt=new Date(Y0,M0-13,1),e=new Date(Y0,M0-1,0);per(dISO(dt),dISO(e),'negli ultimi 12 mesi');perMonth=true}   // «quanto mi costa al mese»: media dei 12 mesi completi
    else if(has(/\b(questo mese|mese corrente|mese)\b/))per(`${Y0}-${pad(M0)}-01`,today,'questo mese');
    else if(has(/\b(anno scorso|scorso anno)\b/))per(`${Y0-1}-01-01`,`${Y0-1}-12-31`,'l\u2019anno scorso');
    else if(has(/\b(quest anno|questo anno|anno)\b/))per(`${Y0}-01-01`,today,'quest\u2019anno');
    else if(has(/\b(sempre|da sempre|in tutto)\b/))structured=true;
  }
  const kind=has(/\brisparmi/)?'save':has(/\b(entrat|guadagn|incass|ricevut|stipend)/)?'inc':'exp';
  const op=perMonth?'avg':has(/\bquante volte|\bquanti |\bquante (spese|volte)|\bnumero\b/)?'count':has(/\b(media|mediamente|in media)\b/)?'avg':has(/\b(piu car|piu alt|massim|piu grand|spesa maggiore|piu costos)/)?'max':has(/\b(dove|in cosa|per cosa|categori|di piu)\b/)?'top':'sum';
  // Categorie: per nome (anche al singolare/plurale) o per parole chiave note (benzina → Carburante)
  const content=W.filter(w=>w.length>=3&&!ASK_STOP.has(w)&&!/^\d+$/.test(w));
  const cats=new Set(),used=new Set();
  const stem=w=>w.slice(0,Math.max(5,w.length-2));   // «bollette» non deve prendere anche «Bollo»
  for(const c of state.cats){const toks=nrm(c).split(' ').filter(t=>t.length>=3);
    for(const w of content)if(toks.some(t=>t===w||(w.length>=4&&t.length>=4&&(t.startsWith(stem(w))||w.startsWith(stem(t))))))if(cats.add(c))used.add(w)}
  // parole chiave (benzina → Carburante), ma solo se non sono nomi presenti nelle note (es. "Amazon" resta testo da cercare)
  ensureIdx();const inNotes=w=>(askNotes??=state.expenses.map(e=>nrmNote(e)).join(' | ')).includes(w);
  for(const g of state.groups){const toks=nrm(g.name).split(' ').filter(t=>t.length>=3);
    for(const w of content)if(!used.has(w)&&toks.some(t=>t===w||(w.length>=4&&t.length>=4&&(t.startsWith(stem(w))||w.startsWith(stem(t)))))){groupCats(g.id).forEach(c=>cats.add(c));used.add(w)}}
  for(const w of content){if(used.has(w)||inNotes(w))continue;
    for(const[re,cn]of SMART_HINTS)if(re.test(w)){
      for(const alt of cn.source.split('|')){const hit=state.cats.filter(x=>new RegExp(alt,'i').test(x));if(hit.length){hit.forEach(c=>cats.add(c));used.add(w);break}}
      break}}
  const words=content.filter(w=>!used.has(w));
  if(cats.size||op!=='sum'||kind!=='exp')structured=true;
  if(!structured)return null;
  // R3-6: periodi a mesi interi che arrivano a oggi («questo mese», «quest'anno», «da marzo a oggi»): lo stipendio del mese in corso conta intero
  const wholeM=/^(questo mese|quest\u2019anno)$| a oggi$/.test(plabel);
  // D77: «media al giorno» (o «giornaliera»): la media si fa sui giorni del periodo, non sui mesi
  const perDay=op==='avg'&&!perMonth&&has(/\b(al|per|ogni|a) giorno\b|\bgiornalier/);
  return{from,to,plabel:plabel||'in tutto',kind,op,cats:[...cats],words,perMonth,perDay,wholeM};
}
function askMatch(a){
  const inP=e=>(!a.from||e.date>=a.from)&&e.date<=a.to;
  const txt=e=>!a.words.length||a.words.every(w=>{const n=nrmNote(e);return n.includes(w)||(w.length>=5&&n.includes(w.slice(0,w.length-1)))});
  const exp=a.kind==='inc'?[]:state.expenses.filter(e=>inP(e)&&(!a.cats.length||a.cats.includes(e.category))&&txt(e));
  const inc=a.kind==='exp'&&(a.cats.length||a.words.length)?[]:a.kind==='exp'?[]:state.incomes.filter(e=>inP(e)&&txt(e));
  return{exp,inc};
}
function askSalary(a){let t=0;   // per periodi brevi (oggi, questa settimana) solo la parte dello stipendio dei giorni chiesti
  for(const[k,v]of Object.entries(state.salary)){if(!((!a.from||k>=a.from.slice(0,7))&&k<=a.to.slice(0,7)))continue;
    // R3-6: mese preso dal 1° fino a oggi («questo mese», «quest'anno»): lo stipendio del mese conta intero, come in Home, Analisi e Anno
    // (prima i 20/31 dello stipendio: «hai speso più delle entrate di 2.207 €» con la Home a −1.440 €). Periodi brevi: la parte dei giorni chiesti
    const[y,m]=k.split('-').map(Number),dim=new Date(y,m,0).getDate(),f0=a.from&&a.from.slice(0,7)===k?+a.from.slice(8):1,t0=a.to.slice(0,7)===k&&!(a.wholeM&&f0===1)?+a.to.slice(8):dim;
    t+=v*Math.max(0,t0-f0+1)/dim}
  return round2(t)}
function renderAsk(a){
  const{exp,inc}=askMatch(a),box=$('askBox');
  const wholeG=state.groups.find(g=>{const cs=groupCats(g.id);return cs.length&&cs.length===a.cats.length&&cs.every(c=>a.cats.includes(c))});
  const what=[a.cats.length?(wholeG?wholeG.name:a.cats.length>2?`${a.cats.length} categorie`:a.cats.join(' e ')):'',a.words.length?'“'+a.words.join(' ')+'”':''].filter(Boolean).join(' · ');
  const per=a.plabel;
  const tot=sum(exp),n=exp.length;let ans='',cmp='',extra='';
  const months=new Set(exp.map(e=>e.date.slice(0,7)));
  if(a.kind==='save'){
    const incT=round2(sum(state.incomes.filter(e=>(!a.from||e.date>=a.from)&&e.date<=a.to))+askSalary(a)),sp=sum(state.expenses.filter(e=>(!a.from||e.date>=a.from)&&e.date<=a.to)),sv=round2(incT-sp);
    ans=incT?`${cap(per)} hai ${sv>=0?'risparmiato':'speso più delle entrate di'} <b>${euro(Math.abs(sv))}</b>${sv>=0?` (${pct1(sv/incT*100)} delle entrate)`:''}.`:`Non trovo entrate ${per}: inserisci lo stipendio per calcolare il risparmio.`;
    if(incT)cmp=`Entrate ${euro(incT)} · spese ${euro(sp)}`;
  }else if(a.kind==='inc'){
    const t2=round2(sum(inc)+(a.words.length?0:askSalary(a)));
    ans=`${cap(per)} hai incassato <b>${euro(t2)}</b>${a.words.length?'':' tra stipendi e altre entrate'}.`;
  }else if(!n){ans=`Non trovo spese ${what?'per '+what+' ':''}${per}.`}
  else if(a.op==='count')ans=`${cap(per)} ${what?'per '+what+' ':''}hai fatto <b>${n}</b> ${n===1?'spesa':'spese'}, per un totale di ${euro(tot)}.`;
  // R3-3: «quanto mi costa al mese» = media sui 12 mesi chiesti, anche quelli senza spese (prima: solo sui mesi con spese, cifra gonfiata);
  // se usi l'app da meno di un anno, sui mesi da quando ci sono spese
  else if(a.op==='avg'){let mm=Math.max(1,months.size);
    if(a.perMonth){ensureIdx();let f=a.from.slice(0,7);const first=[...monthExp.keys()].reduce((x,k)=>k<x?k:x,'9999');if(first>f)f=first;
      const[fy,fm]=f.split('-').map(Number),[ty,tm]=a.to.slice(0,7).split('-').map(Number);mm=Math.max(mm,(ty-fy)*12+tm-fm+1)}
    if(a.perDay){const td=todayStr(),f=a.from||exp.reduce((x,e)=>e.date<x?e.date:x,td),t=a.to<td?a.to:td,dd=Math.max(1,Math.round((Date.parse(t+'T12:00:00')-Date.parse(f+'T12:00:00'))/864e5)+1);
      ans=`${cap(per)} ${what?'per '+what+' ':''}spendi in media <b>${euro(tot/dd)}</b> al giorno (${dd} ${dd===1?'giorno':'giorni'}, ${euro(tot/n)} a spesa).`}
    else ans=`${cap(per)} ${what?'per '+what+' ':''}spendi in media <b>${euro(tot/mm)}</b> al mese (${euro(tot/n)} a spesa).`}
  else if(a.op==='max'){const mx=exp.reduce((b,e)=>e.amount>b.amount?e:b);ans=`La spesa più cara ${what?'per '+what+' ':''}${per}: <b>${euro(mx.amount)}</b> il ${itDate(mx.date)} · ${esc(mx.note||mx.category)}.`}
  else if(a.op==='top'){
    const by=Object.create(null);for(const e of exp)by[e.category]=(by[e.category]||0)+e.amount;const top=Object.entries(by).sort((x,y2)=>y2[1]-x[1]);
    ans=`${cap(per)} hai speso di più in <b>${esc(top[0][0])}</b>: ${euro(top[0][1])} (${pct1(top[0][1]/tot*100)} del totale).`;
    extra=`<div class="askBars">${top.slice(0,5).map(([c,v])=>`<div><span>${esc(c)}</span><i style="width:${(v/top[0][1]*100).toFixed(1)}%;background:${catColor(c)}"></i><span class="num">${euro(v)}</span></div>`).join('')}</div>`;
  }else{
    // periodo che comprende oggi: «speso finora» e «in programma» separati, come in Home e Movimenti
    const td=todayStr(),futT=a.to>td?sum(exp.filter(e=>e.date>td)):0;
    ans=futT>0&&futT<tot?`${cap(per)} ${what?'per '+what+' ':''}hai speso <b>${euro(round2(tot-futT))}</b> finora, più <b>${euro(futT)}</b> in programma (totale ${euro(tot)} in ${n} ${n===1?'spesa':'spese'}).`
      :futT>0?`${cap(per)} ${what?'per '+what+' ':''}hai <b>${euro(tot)}</b> di spese in programma (${n} ${n===1?'spesa':'spese'}).`
      :`${cap(per)} ${what?'per '+what+' ':''}hai speso <b>${euro(tot)}</b> in ${n} ${n===1?'spesa':'spese'}.`;
  }
  // confronto con il periodo precedente (un mese intero: il mese prima). Se il periodo comprende oggi si confronta lo STESSO tratto
  // (es. 1–20 dicembre contro 1–20 novembre), con la stessa regola di Home e Analisi
  if(a.kind==='exp'&&n&&a.from&&a.op!=='max'&&a.from<=todayStr()){
    const td=todayStr(),d1=new Date(a.from+'T12:00:00'),d2=new Date(a.to+'T12:00:00'),days=Math.round((d2-d1)/864e5)+1;
    // mese (anche solo «questo mese», fino a oggi) o anno solare: si confronta con il mese / l'anno prima
    const isMonth=a.from.slice(8)==='01'&&a.from.slice(0,7)===a.to.slice(0,7);
    const isYear=!isMonth&&a.from.slice(5)==='01-01'&&a.from.slice(0,4)===a.to.slice(0,4);
    const cut=a.to>td?td:a.to;   // le spese in programma non entrano nel confronto
    let p1,p2,pe;
    if(isMonth){p1=new Date(d1.getFullYear(),d1.getMonth()-1,1);p2=new Date(d1.getFullYear(),d1.getMonth(),0);pe=new Date(p1.getFullYear(),p1.getMonth(),Math.min(+cut.slice(8),p2.getDate()))}
    else if(isYear){p1=new Date(d1.getFullYear()-1,0,1);p2=new Date(d1.getFullYear()-1,11,31);pe=new Date(p1.getFullYear(),+cut.slice(5,7)-1,+cut.slice(8))}
    else{p1=new Date(d1);p1.setDate(p1.getDate()-days);p2=new Date(d1);p2.setDate(p2.getDate()-1);pe=new Date(p1);pe.setDate(pe.getDate()+Math.round((new Date(cut+'T12:00:00')-d1)/864e5))}
    // mese o anno già finito: si confrontano interi (novembre intero contro ottobre intero)
    if(a.to<=td&&((isMonth&&+a.to.slice(8)===new Date(d2.getFullYear(),d2.getMonth()+1,0).getDate())||(isYear&&a.to.slice(5)==='12-31')))pe=p2;
    const pTo=isoDate(pe<p2?pe:p2),part=isoDate(pe)<isoDate(p2);
    const curT=a.to>td?sum(exp.filter(e=>e.date<=td)):tot;
    const pt=sum(askMatch({...a,from:isoDate(p1),to:pTo}).exp);
    if(pt&&curT){const dd=(curT-pt)/pt*100;const ref=part?'allo stesso periodo '+(isMonth?'del mese prima':isYear?'dell\u2019anno prima':'del periodo precedente'):isMonth?'al mese prima':isYear?'all\u2019anno prima':'al periodo precedente';
      cmp=`${Math.abs(dd)<.5?'Più o meno uguale':(dd>=0?'+':'')+dd.toFixed(0)+'% rispetto'} ${ref} (${euro(pt)}${part?` contro ${euro(curT)} finora`:''})`}
  }
  if(a.kind==='exp'&&a.op!=='top'&&months.size>=2&&months.size<=24){
    const by={};for(const e of exp){const k=e.date.slice(0,7);by[k]=(by[k]||0)+e.amount}
    const ks=Object.keys(by).sort(),mx=Math.max(...Object.values(by));
    extra=`<div class="askBars">${ks.map(k=>`<div><span>${MESI_IT[+k.slice(5)-1].slice(0,3)} ${k.slice(2,4)}</span><i style="width:${(by[k]/mx*100).toFixed(1)}%"></i><span class="num">${euro(by[k])}</span></div>`).join('')}</div>`;
  }
  box.hidden=false;
  box.innerHTML=`<p class="ans">${ans}</p>${cmp?`<p class="muted cmp">${esc(cmp)}</p>`:''}${extra}
    <div class="chips"><span>Periodo: ${esc(!a.from?'tutto l’archivio':a.from===a.to?itDate(a.from):`${itDate(a.from||'2000-01-01')} – ${itDate(a.to)}`)}</span>${wholeG?`<span>${esc(wholeG.name)} (tutte le sottocategorie)</span>`:a.cats.map(c=>`<span>${esc(c)}</span>`).join('')}${a.words.length?`<span>testo: ${esc(a.words.join(' '))}</span>`:''}<button class="ghost" id="askClear">✕ Nuova ricerca</button></div>`;
  return a.kind==='save'?{exp:state.expenses.filter(e=>(!a.from||e.date>=a.from)&&e.date<=a.to),inc:state.incomes.filter(e=>(!a.from||e.date>=a.from)&&e.date<=a.to)}:{exp,inc};
}
(()=>{
  const go=q=>{q=String(q||'').trim();if(!q)return;$('search').value=q;$('fCat').value='';movLimit=MOV_PAGE;show('mov');window.scrollTo({top:0,behavior:SMOOTH()})};
  $('askForm').addEventListener('submit',ev=>{ev.preventDefault();go($('askQ').value);$('askQ').value=''});
  $('askEx').addEventListener('click',ev=>{const b=ev.target.closest('[data-ask]');if(b)go(b.dataset.ask)});
  $('askBox').addEventListener('click',ev=>{if(ev.target.id==='askClear'){$('search').value='';renderMoves();$('search').focus()}});
})();

// ---------- Bollette in PDF ----------
const PDFJS_URL='https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs';
let pdfjsP=null;
const loadPdfJs=()=>pdfjsP??=import(PDFJS_URL).then(mod=>{mod.GlobalWorkerOptions.workerSrc=PDFJS_URL.replace('pdf.min.mjs','pdf.worker.min.mjs');return mod}).catch(err=>{pdfjsP=null;throw err});
const PDF_ICON='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 52 68"><rect width="52" height="68" rx="8" fill="#E11D48" fill-opacity=".12"/><path d="M14 10h17l9 9v37a3 3 0 0 1-3 3H14a3 3 0 0 1-3-3V13a3 3 0 0 1 3-3z" fill="#fff" stroke="#E11D48" stroke-width="2"/><text x="26" y="46" font-family="Arial" font-weight="700" font-size="12" text-anchor="middle" fill="#E11D48">PDF</text></svg>');
const isPdfData=d=>typeof d==='string'&&d.startsWith('data:application/pdf');
async function pdfText(bytes,onProgress){
  const pdfjs=await loadPdfJs(),doc=await pdfjs.getDocument({data:bytes,isEvalSupported:false}).promise;
  let text='';
  for(let i=1;i<=Math.min(3,doc.numPages);i++){const tc=await(await doc.getPage(i)).getTextContent();for(const it of tc.items)text+=(it.str||'')+(it.hasEOL?'\n':' ');text+='\n'}
  if(text.replace(/\s/g,'').length>=40)return text;
  // PDF scansionato (solo immagine): si legge la prima pagina come uno scontrino
  const page=await doc.getPage(1),vp=page.getViewport({scale:2}),c=document.createElement('canvas');c.width=vp.width;c.height=vp.height;
  await page.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;
  const r=await ocrLocal(c.toDataURL('image/jpeg',.9),onProgress);return r.text||'';
}
const BILL_SUPPLIERS=[[/servizio elettrico nazionale/i,'Servizio Elettrico Nazionale'],[/enel energia|\benel\b/i,'Enel Energia'],[/hera ?comm|\bhera\b/i,'Hera'],[/\ba2a\b/i,'A2A'],[/\biren\b/i,'Iren'],[/\bacea\b/i,'Acea'],[/edison/i,'Edison'],[/plenitude|eni gas e luce/i,'Eni Plenitude'],[/sorgenia/i,'Sorgenia'],[/engie/i,'Engie'],[/illumia/i,'Illumia'],[/iberdrola/i,'Iberdrola'],[/octopus/i,'Octopus Energy'],[/e\.on|\beon energia/i,'E.ON'],
  [/\btim\b|telecom italia/i,'TIM'],[/vodafone/i,'Vodafone'],[/wind ?tre/i,'WindTre'],[/fastweb/i,'Fastweb'],[/\biliad\b/i,'Iliad'],[/sky italia/i,'Sky'],[/tiscali/i,'Tiscali'],[/italgas/i,'Italgas'],
  [/gruppo cap|acquedotto|\bsmat\b|abbanoa|publiacqua|acque veronesi|metropolitana milanese|acqualatina/i,'Acqua'],[/\btari\b|tassa (sui )?rifiuti/i,'TARI']];
function parseBill(text){
  const T=text.replace(/ /g,' ').replace(/[ \t]+/g,' ');
  const NUM='(\\d{1,3}(?:[.\\s]\\d{3})*,\\d{2}|\\d+[.,]\\d{2})';
  let amount=0;
  for(const lab of['totale da pagare','importo da pagare','totale bolletta','totale fattura','totale documento','totale dovuto','importo totale','da pagare','totale'])
    {const re=new RegExp(lab.replace(/ /g,'\\s+')+'[^\\d\\n]{0,40}(?:\\n[^\\d\\n]{0,25})?(?:€|eur(?:o)?)?\\s*'+NUM,'i');const mt=T.match(re);if(mt){const v=parseNum(mt[1].replace(/\s/g,''));if(v>0&&v<100000){amount=v;break}}}
  if(!amount){const all=[...T.matchAll(new RegExp('€\\s*'+NUM+'|'+NUM+'\\s*€','g'))].map(x=>parseNum((x[1]||x[2]).replace(/\s/g,''))).filter(v=>v>0&&v<100000);if(all.length)amount=Math.max(...all)}
  const DATE='(\\d{1,2}[\\/.\\-]\\d{1,2}[\\/.\\-]\\d{2,4}|\\d{1,2}\\s+[a-zà-ú]{3,9}\\s+\\d{4})';
  let due='',issued='';
  {const mt=T.match(new RegExp('(?:scadenza|da\\s+pagare\\s+entro|pagare\\s+entro|entro\\s+il|scade\\s+il)[^\\d\\n]{0,30}'+DATE,'i'));if(mt)due=parseBankDate(mt[1])}
  {const mt=T.match(new RegExp('(?:data\\s+(?:di\\s+)?emissione|emessa\\s+il|data\\s+fattura|del)[^\\d\\n]{0,15}'+DATE,'i'));if(mt)issued=parseBankDate(mt[1])}
  const supplier=(BILL_SUPPLIERS.find(([re])=>re.test(T))||[])[1]||'';
  const kind=/energia elettrica|\bkwh\b|fornitura (di )?luce|\bluce\b/i.test(T)&&!/\bsmc\b/i.test(T)?'luce':/\bsmc\b|gas naturale|fornitura (di )?gas/i.test(T)?'gas':/servizio idrico|\bacqua\b/i.test(T)?'acqua':/\btari\b|rifiuti/i.test(T)?'rifiuti':/fibra|adsl|internet|telefon|linea fissa|\bmobile\b/i.test(T)?'telefono e internet':'';
  return{amount,due,issued,supplier,kind};
}
async function scanBill(file){
  if(!file)return;
  if(file.size>8*1048576){toast('PDF troppo grande (massimo 8 MB)');return}
  // R4: un file vuoto o che non è un PDF non va allegato alla spesa (prima restava come «Bolletta allegata» illeggibile)
  {let h='';try{h=new TextDecoder().decode(new Uint8Array(await file.slice(0,1024).arrayBuffer()))}catch{}
    if(!h.includes('%PDF-')){toast('Questo file non è un PDF leggibile: scegli il PDF della bolletta');return}}
  const my=++scanToken;
  show('dash');setKind('exp');openAdd(null,true);
  let data;try{data=await blobToDataURL(new Blob([await file.arrayBuffer()],{type:'application/pdf'}))}catch{toast('Non riesco a leggere il file');return}
  pendingReceipt={data,size:file.size,pdf:1};$('aRecImg').src=PDF_ICON;
  setReceiptBox('Lettura della bolletta…','Analisi sul dispositivo (al primo uso scarica il lettore PDF)',0);
  $('aReceipt').scrollIntoView({block:'nearest',behavior:SMOOTH()});
  let b;
  try{b=parseBill(await pdfText(new Uint8Array(await file.arrayBuffer()),p=>{if(my===scanToken)setReceiptBox('Lettura della bolletta…','Bolletta scansionata: la leggo come una foto',p)}))}
  catch(err){if(my!==scanToken)return;logError(err,'bolletta PDF');
    if(/Invalid ?PDF/i.test(String(err?.name)+' '+String(err?.message))){clearPendingReceipt();toast('Il PDF è rovinato e non si apre: non l’ho allegato. Inserisci importo e data a mano.');return}
    setReceiptBox('📄 Bolletta allegata','Non sono riuscito a leggerla'+(navigator.onLine?'':' (sei offline e il lettore PDF non è ancora stato scaricato)')+': inserisci importo e data a mano.',null);return}
  if(my!==scanToken||!pendingReceipt)return;
  if(b.amount)$('aAmount').value=numIn(b.amount);
  const date=b.due||b.issued;if(date)$('aDate').value=date;
  const note=[b.supplier||'Bolletta',b.kind].filter(Boolean).join(' · ')+(b.due?` (scad. ${itDate(b.due)})`:'');
  if(!$('aNote').value.trim())$('aNote').value=note;
  const kc={luce:'Luce',gas:'Gas',acqua:'Acqua','telefono e internet':'Internet e telefono'}[b.kind];
  const cat=(kc&&state.cats.includes(kc)?kc:'')||suggestCat((b.supplier||'')+' bolletta '+(b.kind||''))||state.cats.find(c=>/bollett|utenz/i.test(c));
  if(cat){$('aCat').value=cat;$('aCat').dataset.prev=cat;catTouched=true}
  const found=[b.amount?euro(b.amount):'importo non trovato',b.due?'scadenza '+itDate(b.due):b.issued?'emessa il '+itDate(b.issued):'data non trovata',b.supplier].filter(Boolean).join(' · ');
  setReceiptBox('📄 Bolletta letta: '+found,b.due?'La data è quella di scadenza: cambiala se l’hai pagata in un altro giorno. Poi premi "Aggiungi spesa".':'Controlla i campi qui sopra e premi "Aggiungi spesa".',null);
  (b.amount?$('btnAdd'):$('aAmount')).focus();
}
(()=>{
  $('btnBill').addEventListener('click',()=>$('billPicker').click());
  $('billPicker').addEventListener('change',()=>{const f=$('billPicker').files[0];$('billPicker').value='';scanBill(f)});
  const card=$('btnAdd').closest('.card');
  card.addEventListener('dragover',ev=>{if([...ev.dataTransfer.items].some(i=>i.type==='application/pdf')){ev.preventDefault();card.classList.add('dropping')}});
  card.addEventListener('drop',ev=>{const f=[...ev.dataTransfer.files].find(x=>x.type==='application/pdf'||/\.pdf$/i.test(x.name));if(f){ev.preventDefault();card.classList.remove('dropping');scanBill(f)}});
  document.addEventListener('paste',ev=>{const f=[...(ev.clipboardData?.files||[])].find(x=>x.type==='application/pdf');if(f&&!$('modal').open){ev.preventDefault();scanBill(f)}});
})();

// ---------- Backup automatico in una cartella (Chrome / Edge su computer) ----------
const abSupported=()=>'showDirectoryPicker' in window&&isSecureContext;
let abDir=null,abBusy=false;
async function abLoad(){if(!abSupported())return null;try{abDir=await idb.kv.get('autoBackupDir')||null}catch{abDir=null}return abDir}
// Testo del backup con gli allegati (cedolini, foto degli scontrini, file dei Documenti). light: senza le foto degli scontrini
async function backupJsonText(light){
  const out={...structuredClone(state),schema:SCHEMA,appVersion:APP_VERSION};let missing=0;
  if(light)for(const e of out.expenses)if(e.receipt)delete e.receipt.data;   // leggero: le foto restano solo come riferimento
  for(const p of[...Object.values(out.payslips),...(light?[]:out.expenses.filter(e=>e.receipt).map(e=>e.receipt)),...out.docs.filter(d=>d.file).map(d=>d.file)])
    if(!p.data){const d=await idb.get(p.fid).catch(()=>null);if(d)p.data=d;else missing++}
  return{text:await jsonAsync(out),missing};   // R5: stesso testo di JSON.stringify, le spese a pezzi (con 50.000 spese era un blocco di ~0,5 s)
}
async function abWrite(interactive){
  if(!abDir||abBusy)return false;abBusy=true;
  try{
    let perm=await abDir.queryPermission({mode:'readwrite'});
    if(perm!=='granted'){if(!interactive){$('abBanner').hidden=false;renderBanner();return false}perm=await abDir.requestPermission({mode:'readwrite'})}
    if(perm!=='granted'){toast('Permesso non concesso: il backup automatico riproverà più tardi');return false}
    const{text}=await backupJsonText();
    const pre='budget_flow_backup_'+(PSUF?nrm(PROFILE.name).replace(/ /g,'-')+'_':'');
    const fh=await abDir.getFileHandle(`${pre}${todayStr()}.json`,{create:true}),w=await fh.createWritable();await w.write(text);await w.close();
    // si tengono gli ultimi 12 file: la cartella non si riempie
    const files=[];for await(const[name,h]of abDir.entries())if(h.kind==='file'&&name.startsWith(pre)&&/^\d{4}-\d{2}-\d{2}\.json$/.test(name.slice(pre.length)))files.push(name);
    for(const name of files.sort().reverse().slice(12))await abDir.removeEntry(name).catch(()=>{});
    local.ab={...(local.ab||{}),last:Date.now()};writeJSON(LOCAL_KEY,local);
    state.meta.lastBackupAt=new Date().toISOString();persistLocal();
    $('abBanner').hidden=true;renderBackupBadge();renderBanner();if(curTab==='dati')renderAutoBackup();
    if(interactive)toast('Backup salvato nella cartella «'+abDir.name+'»');
    return true;
  }catch(err){logError(err,'backup automatico');if(interactive)toast('Backup automatico non riuscito: '+(err.message||err));return false}
  finally{abBusy=false}
}
async function abTick(){
  if(!abDir||!local.ab)return;
  const every=(local.ab.freq==='d'?1:7)*864e5;
  if(Date.now()-(local.ab.last||0)>=every&&!(local.ab.snooze>Date.now()))await abWrite(false);
}
async function renderAutoBackup(){
  const info=$('abInfo');
  if(!abSupported()){$('abBtns').hidden=true;info.innerHTML='Disponibile su <b>Chrome</b> o <b>Edge</b> per computer: l’app salva da sola una copia completa in una cartella che scegli tu (anche una di Google Drive o OneDrive). Sul telefono la sincronizzazione tiene già una copia cifrata nel cloud.';return}
  $('abBtns').hidden=false;const on=!!abDir;
  $('abPick').textContent=on?'Cambia cartella':'Scegli la cartella';
  $('abNow').hidden=$('abOff').hidden=!on;$('abFreq').value=local.ab?.freq||'w';
  info.innerHTML=on?`✓ Attivo nella cartella <b>«${esc(abDir.name)}»</b>, ${local.ab?.freq==='d'?'ogni giorno':'ogni settimana'}. Ultimo backup: ${local.ab?.last?new Date(local.ab.last).toLocaleString('it-IT',{dateStyle:'short',timeStyle:'short'}):'mai'}. Vengono tenuti gli ultimi 12 file.`
    :'Scegli una cartella (anche una sincronizzata con Google Drive o OneDrive): Budget Flow ci salverà da solo una copia completa, con foto e cedolini. Se il browser chiede il permesso, scegli <b>Consenti sempre</b>.';
}
(()=>{
  $('abPick').addEventListener('click',async()=>{
    try{const dir=await window.showDirectoryPicker({id:'budget-flow-backup',mode:'readwrite',startIn:'documents'});
      abDir=dir;await idb.kv.put('autoBackupDir',dir);local.ab={...(local.ab||{}),freq:$('abFreq').value};writeJSON(LOCAL_KEY,local);
      await abWrite(true);renderAutoBackup();
    }catch(err){if(err?.name!=='AbortError'){logError(err,'cartella backup');toast('Non riesco a usare questa cartella: '+(err.message||err))}
      else if(!abDir)toast('Nessuna cartella scelta. Puoi farlo quando vuoi da qui, «Backup automatico»')}
  });
  $('abNow').addEventListener('click',()=>abWrite(true));
  $('abFreq').addEventListener('change',ev=>{local.ab={...(local.ab||{}),freq:ev.target.value};writeJSON(LOCAL_KEY,local);renderAutoBackup()});
  $('abOff').addEventListener('click',async()=>{if(!confirm('Disattivare il backup automatico? I file già salvati restano nella cartella.'))return;
    abDir=null;await idb.kv.del('autoBackupDir').catch(()=>{});delete local.ab;writeJSON(LOCAL_KEY,local);renderAutoBackup();toast('Backup automatico disattivato')});
  $('abBannerGo').addEventListener('click',()=>abWrite(true));
  $('abBannerLater').addEventListener('click',()=>{$('abBanner').hidden=true;local.ab={...(local.ab||{}),snooze:Date.now()+6*3600e3};writeJSON(LOCAL_KEY,local);renderBanner()});
  setInterval(()=>{abTick().catch(()=>{})},30*60e3);
})();

// ---------- Categoria suggerita ----------
const nrm=t=>String(t??'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9&]+/g,' ').trim();
const STOPW=new Set('pagamento pagam pag pos carta card del della delle dei ore presso the fattura bonifico sepa addebito accredito diretto sdd mastercard visa maestro debit credito operazione eur euro rif spa srl snc sas italia www com via data valuta disposizione favore ordinante beneficiario transazione acquisto contactless apple google pay con per nel tramite effettuato internet online mobile cod codice num numero'.split(' '));
const words=t=>nrm(t).split(' ').filter(w=>w.length>=3&&!STOPW.has(w)&&!/^\d+$/.test(w));
const SMART_HINTS=[
  [/\b(lidl|coop|conad|esselunga|carrefour|eurospin|despar|aldi|penny|iper|tigre|famila|crai|sigma|bennet|pam|panorama|todis|supermercat|market|tuodi|unes|basko|naturasi|md discount)/i,/supermerc|spesa|aliment|cibo/i],
  [/\b(bar|caff[eè]|pasticceria|autogrill|gelateria|cornetteria|panificio|starbucks)\b/i,/caff|bar\b|colazion/i],
  [/\b(ristorante|pizzeria|trattoria|osteria|sushi|mcdonald|burger|kfc|roadhouse|just ?eat|deliveroo|glovo|uber ?eats|kebab|braceria|poke)/i,/ristor|pizz|cena|pranz|mangiar|fuori/i],
  [/\b(eni|enilive|q8|tamoil|esso|shell|agip|benzina|gasolio|diesel|carburant|distributore)\b/i,/carbur|benzin|auto|trasport/i],
  [/\b(autostrade|pedaggio|telepass|casello|unipolmove)/i,/pedagg|autostrad|trasport/i],
  [/\b(trenitalia|italo|atm|atac|gtt|trenord|flixbus|uber|taxi|itabus|ryanair|easyjet|ita airways|parcheggi|easypark|mycicero)\b/i,/trasport|viagg|treno|mezzi/i],
  [/\b(hotel|albergo|b&b|booking|airbnb|pernottament)/i,/hotel|allogg|viagg|vacanz/i],
  [/\b(farmacia|parafarmacia)/i,/medicinal|farmac|salut|medic|sanit/i],
  [/\b(dentist|odontoiatr)/i,/dentist|visit|salut|medic|sanit/i],
  [/\b(analisi|laboratorio|radiolog|ecografi)/i,/analisi|esami|visit|salut|medic|sanit/i],
  [/\b(medic|ospedal|sanitari|ottica|clinica|asl|poliambulat|specialist|fisioterap)/i,/visit|salut|medic|sanit/i],
  [/\b(netflix|spotify|disney|prime video|amazon prime|dazn|now tv|sky|apple com|icloud|youtube|audible|playstation|xbox|nintendo)/i,/abbonam|stream|svago|intratten|digital/i],
  [/\b(tim|telecom|vodafone|windtre|wind|iliad|fastweb|ho mobile|kena|very mobile|postemobile|tiscali|eolo)\b/i,/telefon|internet|cellular|bollett/i],
  [/\b(italgas|metano)\b/i,/^gas$|bollett|utenz/i],[/\b(acquedotto|gruppo cap|smat|abbanoa|publiacqua)\b/i,/^acqua$|bollett|utenz/i],[/\b(condominio|amministratore)\b/i,/condomin|bollett/i],
  [/\b(enel|hera|a2a|iren|acea|edison|plenitude|sorgenia|engie|illumia|bolletta|tari)\b/i,/^luce$|bollett|utenz|gas/i],
  [/\b(ikea|leroy merlin|brico|maisons du monde|jysk|mondo convenienza|divano|mobili)/i,/casa|arred|mobil/i],
  [/\bdecathlon/i,/sport|palestr|abbigl/i],
  [/\bspesa\b/i,/supermerc|aliment|spesa/i],
  [/\b(cena|pranzo|pizza|aperitivo|apericena)\b/i,/ristor|pizz|cena|pranz|fuori/i],
  [/\bluce\b/i,/^luce$|elettric|bollett|utenz/i],
  [/\b(amazon|zalando|shein|h&m|zara|primark|ovs|ebay|aliexpress|temu)/i,/shopping|acquist|abbigl|vestit|extra|casa/i],
  [/\b(mediaworld|unieuro|euronics|expert|trony|comet)\b/i,/elettr|tecnolog|casa/i],
  [/\b(affitto|canone locazione|locazione)/i,/affitt/i],
  [/\bmutuo/i,/mutuo/i],
  [/\b(palestra|piscina|mcfit|virgin active|fitness)/i,/sport|palestr|benessere/i],
  [/\b(veterinar|zooplus|arcaplanet|maxi zoo)/i,/animal|cane|gatto/i],
  [/\b(assicuraz|unipol|generali|allianz|axa|zurich|linear|genialloyd)/i,/assicur/i],
  [/\b(prelievo|prelevamento|bancomat)/i,/contant|prelie/i],
  [/\b(commission|canone conto|imposta di bollo|spese tenuta)/i,/banca|commission|bancar/i],
];
let learnIdx=null,learnArr=null,learnN=0,learnStale=false,learnT=0,nrmCache=new WeakMap(),askNotes=null,hrGen=0;
// testo normalizzato di nota + categoria, calcolato una volta sola finché i dati non cambiano
// testo di ricerca di ogni movimento (nota, categoria, data in due formati, importo), preparato una volta sola
let srchCache=new WeakMap();
// cache per movimento, valida finché il movimento non cambia (ogni modifica aggiorna e.u): dopo un'aggiunta non si ricalcolano gli altri 10.000
const searchText=e=>{const c=srchCache.get(e);if(c&&c.u===e.u)return c.v;let v;{v=`${e.date} ${itDate(e.date)} ${(e.category||'').toLowerCase()} ${e.note.toLowerCase()} ${numIn(e.amount)}${e.tag?' #'+e.tag.toLowerCase():''}${e.split?' '+e.split.person.toLowerCase():''}`;srchCache.set(e,{u:e.u,v})}return v};
/* Preparazione della ricerca a pezzetti, solo quando il telefono è libero: con archivi grandi non blocca più i tocchi
   (prima: tutto in un colpo, oltre mezzo secondo con 30 anni di dati su un telefono lento) */
// numero che identifica un elenco senza tenerlo in memoria (dopo una sincronizzazione il vecchio elenco si può liberare)
const arrIds=new WeakMap();let arrSeq=0;const arrId=a=>{let v=arrIds.get(a);if(!v)arrIds.set(a,v=++arrSeq);return v};
let warmT=0;function warmSearch(){if(warmT)return;
  // già fatto con questi stessi dati (nessuna modifica da allora): non si ripassano le 11.000 spese a ogni apertura di
  // Movimenti o cambio di mese. È solo un riscaldamento delle memorie: i risultati delle ricerche non cambiano.
  const wk=warmSearch.done;if(askNotes!=null&&wk&&wk.g===hrGen&&wk.E===arrId(state.expenses)&&wk.I===arrId(state.incomes)&&wk.n===state.expenses.length)return;
  warmT=1;
  const idle=window.requestIdleCallback||(f=>setTimeout(()=>f({timeRemaining:()=>8,didTimeout:false}),30));
  const E=state.expenses,I=state.incomes,g0=hrGen,n0=E.length;let i=0,phase=0;
  const step=dl=>{
    if(state.expenses!==E){warmT=0;return}   // dati sostituiti nel frattempo: si ricomincia alla prossima apertura
    while(dl.timeRemaining()>2||dl.didTimeout){
      if(phase===0){const end=Math.min(E.length,i+400);for(;i<end;i++){searchText(E[i]);nrmNote(E[i])}if(i>=E.length){phase=1;i=0}}
      else if(phase===1){for(const e of I)searchText(e);phase=2}
      else if(phase===2){ensureIdx();phase=3}
      else{askNotes??=E.map(e=>nrmNote(e)).join(' | ');warmT=0;warmSearch.done={g:g0,E:arrId(E),I:arrId(I),n:n0};return}
      if(dl.didTimeout)break;
    }
    idle(step,{timeout:2000});
  };
  idle(step,{timeout:2000})}
const nrmNote=e=>{const c=nrmCache.get(e);if(c&&c.u===e.u)return c.v;const v=nrm(e.note+' '+(e.category||''));nrmCache.set(e,{u:e.u,v});return v};
function learnLater(){if(learnT)return;learnT=1;(window.requestIdleCallback||setTimeout)(()=>{learnT=0;if(learnStale&&learnIdx){learnIdx=null;learnCats()}},{timeout:1500})}
const learnAdd=(idx,e)=>{if(!e.note)return;for(const w of new Set(words(e.note))){let mp=idx.get(w);if(!mp)idx.set(w,mp=Object.create(null));mp[e.category]=(mp[e.category]||0)+1}};
function learnCats(){
  const E=state.expenses;
  if(learnIdx&&learnArr===E&&E.length>=learnN){
    // spese solo aggiunte in coda: si imparano subito le nuove; il ricalcolo completo (modifiche, eliminazioni) si fa quando il telefono è libero
    for(let i=learnN;i<E.length;i++)learnAdd(learnIdx,E[i]);learnN=E.length;
    if(learnStale)learnLater();
    return learnIdx;
  }
  const idx=new Map();for(const e of E)learnAdd(idx,e);
  learnArr=E;learnN=E.length;learnStale=false;return learnIdx=idx;
}
// Prima impara dalle spese già inserite (stesso negozio = stessa categoria), poi usa le parole chiave
function suggestCat(text){
  text=String(text||'');if(!text.trim())return'';
  const idx=learnCats(),sc=Object.create(null);
  for(const w of words(text)){const mp=idx.get(w);if(!mp)continue;const tot=Object.values(mp).reduce((a,b)=>a+b,0);
    for(const[c,n]of Object.entries(mp))sc[c]=(sc[c]||0)+n/tot*(tot>=2?1:.7)}
  const best=Object.entries(sc).filter(([c])=>state.cats.includes(c)).sort((a,b)=>b[1]-a[1])[0];
  if(best&&best[1]>=.7)return best[0];
  for(const[c,re]of CAT_HINTS)if(state.cats.includes(c)&&re.test(text))return c;
  // le parole chiave si provano in ordine: prima la più precisa ("supermercato" prima di "cibo")
  for(const[re,cn]of SMART_HINTS)if(re.test(text)){for(const alt of cn.source.split('|')){const r2=new RegExp(alt,'i'),c=state.cats.find(x=>r2.test(x));if(c)return c}}
  return'';
}
let catTouched=false,suggT=0;const suggMem={};
$('aCat').addEventListener('change',()=>{catTouched=true});
$('aNote').addEventListener('input',()=>{clearTimeout(suggT);suggT=setTimeout(()=>{
  if(catTouched||addKind!=='exp')return;
  const c=suggestCat($('aNote').value);
  if(!c&&suggMem.from&&$('aCat').value===suggMem.to&&state.cats.includes(suggMem.from)){$('aCat').value=suggMem.from;$('aCat').dataset.prev=suggMem.from;suggMem.from=suggMem.to=null;try{renderCatPick();updAddBtn()}catch{}return}   // «Bar…biere»: il suggerimento sbagliato non resta
  if(c&&c!==$('aCat').value){if(!suggMem.from)suggMem.from=$('aCat').value;suggMem.to=c;$('aCat').value=c;$('aCat').dataset.prev=c;$('aCat').classList.add('sugg');setTimeout(()=>$('aCat').classList.remove('sugg'),1200)}
},250)});
$('btnAdd').addEventListener('click',()=>setTimeout(()=>{if(!$('aNote').value){catTouched=false;suggMem.from=suggMem.to=null}},0));
$('rNote').addEventListener('input',()=>{if($('rCat').value&&$('rCat').dataset.touched)return;const c=guessCategory($('rNote').value)||suggestCat($('rNote').value);if(c)$('rCat').value=c});
$('rCat').addEventListener('change',()=>{$('rCat').dataset.touched=1});

// ---------- Importazione dalla banca ----------
// S3 · limiti delle importazioni: un file enorme o costruito apposta (es. «zip bomb»: pochi KB che diventano GB) non deve bloccare l'app
const IMP_MAX=20*1048576, IMP_PART_MAX=60*1048576, IMP_ALL_MAX=150*1048576, IMP_ROWS=200000, IMP_MAXCOL=16384;
const impTooBig=()=>new Error('File troppo grande da leggere: il limite è 20 MB (circa 200.000 righe). Esporta dalla banca un periodo più corto.');
async function inflateCapped(data,cap){
  const rd=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(),parts=[];let n=0;
  for(;;){const{done,value}=await rd.read();if(done)break;n+=value.length;if(n>cap){try{await rd.cancel()}catch{}throw impTooBig()}parts.push(value)}
  const out=new Uint8Array(n);let o=0;for(const p of parts){out.set(p,o);o+=p.length}return out;
}
async function unzipText(buf,want){
  const dv=new DataView(buf),td=new TextDecoder();let eo=-1,all=0;
  for(let i=buf.byteLength-22;i>=Math.max(0,buf.byteLength-65557);i--)if(dv.getUint32(i,true)===0x06054b50){eo=i;break}
  if(eo<0)throw new Error('File Excel danneggiato');
  const n=dv.getUint16(eo+10,true),out=new Map();let q=dv.getUint32(eo+16,true);
  for(let k=0;k<n&&dv.getUint32(q,true)===0x02014b50;k++){
    const method=dv.getUint16(q+10,true),csize=dv.getUint32(q+20,true),usize=dv.getUint32(q+24,true),nl=dv.getUint16(q+28,true),xl=dv.getUint16(q+30,true),cl=dv.getUint16(q+32,true),lho=dv.getUint32(q+42,true);
    const name=td.decode(new Uint8Array(buf,q+46,nl));q+=46+nl+xl+cl;
    if(!want(name))continue;
    if(usize>IMP_PART_MAX||lho+30>buf.byteLength)throw usize>IMP_PART_MAX?impTooBig():new Error('File Excel danneggiato');
    const start=lho+30+dv.getUint16(lho+26,true)+dv.getUint16(lho+28,true);
    if(start+csize>buf.byteLength)throw new Error('File Excel danneggiato');
    const data=new Uint8Array(buf,start,csize);
    let bytes=data;
    if(method===8)bytes=await inflateCapped(data,Math.min(IMP_PART_MAX,IMP_ALL_MAX-all));   // la dimensione dichiarata può mentire: si conta mentre si legge
    else if(method!==0)throw new Error('Compressione del file Excel non supportata');
    if((all+=bytes.length)>IMP_ALL_MAX)throw impTooBig();
    out.set(name,td.decode(bytes));
  }
  return out;
}
// Legge tutti i fogli di un file Excel, con le formule e i commenti delle celle
async function xlsxBook(buf){
  const f=await unzipText(buf,n=>/^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml|worksheets\/_rels\/[^/]+\.rels|comments[^/]*\.xml)$/.test(n));
  const X=t=>new DOMParser().parseFromString(t||'<x/>','application/xml');
  const rels=p=>{const m={};for(const r of X(f.get(p)).getElementsByTagName('Relationship'))m[r.getAttribute('Id')]={t:r.getAttribute('Target')||'',type:r.getAttribute('Type')||''};return m};
  const join=(base,t)=>{if(t.startsWith('/'))return t.slice(1);const out=[];for(const p of(base+t).split('/')){if(p==='..')out.pop();else if(p&&p!=='.')out.push(p)}return out.join('/')};
  const colIdx=L=>{let c=0;for(const ch of L)c=c*26+ch.charCodeAt(0)-64;return c-1};
  const sst=[...X(f.get('xl/sharedStrings.xml')).getElementsByTagName('si')].map(si=>[...si.getElementsByTagName('t')].map(t=>t.textContent).join(''));
  let list=[];
  try{
    const wr=rels('xl/_rels/workbook.xml.rels');
    for(const s of X(f.get('xl/workbook.xml')).getElementsByTagName('sheet')){
      const r=wr[s.getAttribute('r:id')||s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id')];
      if(r)list.push({name:s.getAttribute('name')||'',path:join('xl/',r.t)});
    }
  }catch{}
  if(!list.some(s=>f.has(s.path)))list=[...f.keys()].filter(k=>/^xl\/worksheets\/[^/]+\.xml$/.test(k)).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).map((p,i)=>({name:'Foglio '+(i+1),path:p}));
  const book=[];
  for(const{name,path}of list){
    if(!f.has(path))continue;
    const rows=[],fx=new Map(),notes=new Map(),shared={};
    for(const r of X(f.get(path)).getElementsByTagName('row')){
      const ri=(+r.getAttribute('r')||rows.length+1)-1,row=[];
      if(!(ri>=0&&ri<IMP_ROWS))throw ri>=IMP_ROWS?impTooBig():new Error('File Excel danneggiato');   // S3: una riga n. 1.000.000.000 creava un elenco enorme
      for(const c of r.getElementsByTagName('c')){
        const L=((c.getAttribute('r')||'').match(/^[A-Z]{1,3}/)||[''])[0],ci=L?colIdx(L):row.length;
        if(ci>=IMP_MAXCOL)continue;
        const t=c.getAttribute('t'),v=c.getElementsByTagName('v')[0]?.textContent,fe=c.getElementsByTagName('f')[0];
        row[ci]=t==='s'?sst[+v]??'':t==='inlineStr'?[...c.getElementsByTagName('t')].map(x=>x.textContent).join(''):t==='str'||t==='e'||t==='b'||t==='d'?v??'':v==null?'':Number(v);   // R4: t="d" = data scritta come testo ISO (es. 2026-11-05T00:00:00): prima diventava NaN
        if(fe){const si=fe.getAttribute('si'),ft=fe.textContent;if(ft&&si!=null)shared[si]=ft;fx.set(ri+','+ci,ft||(si!=null&&shared[si])||'#')}
      }
      rows[ri]=[...row].map(x=>x??'');
    }
    // le note scritte sulle celle (commenti): spesso dicono cos'è la spesa
    const rp=path.replace(/([^/]+)$/,'_rels/$1.rels');
    if(f.has(rp))for(const r of Object.values(rels(rp))){
      if(!/\/comments$/.test(r.type))continue;
      const cx=X(f.get(join(path.replace(/[^/]+$/,''),r.t)));
      const authors=[...cx.getElementsByTagName('author')].map(a=>a.textContent.trim()).filter(Boolean);
      for(const cm of cx.getElementsByTagName('comment')){
        const ref=cm.getAttribute('ref')||'',L=(ref.match(/^[A-Z]+/)||[''])[0],rn=+(ref.match(/\d+$/)||[0])[0];
        let txt=[...cm.getElementsByTagName('t')].map(t=>t.textContent).join('').trim();
        for(const a of authors)if(txt.startsWith(a+':')){txt=txt.slice(a.length+1).trim();break}
        if(L&&rn&&txt)notes.set((rn-1)+','+colIdx(L),txt);
      }
    }
    book.push({name,rows:[...rows].map(r=>r||[]),fx,notes});
  }
  if(!book.length)throw new Error('Nel file Excel non c’è nessun foglio');
  return book;
}
function parseCsv(text,d){
  // S3: «t» = il campo ha già un carattere non vuoto (prima si rifaceva f.trim() a ogni virgoletta: un file con milioni di " bloccava l'app)
  const rows=[];let row=[],f='',q=false,t=false;const WS=/\s/;
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(q){if(c==='"'){if(text[i+1]==='"'){f+='"';t=true;i++}else q=false}else{f+=c;if(!t&&!WS.test(c))t=true}}
    else if(c==='"'&&!t)q=true;
    else if(c===d){row.push(f.trim());f='';t=false}
    else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(f.trim());rows.push(row);row=[];f='';t=false}
    else{f+=c;if(!t&&!WS.test(c))t=true}
  }
  if(f||row.length){row.push(f.trim());rows.push(row)}
  return rows.filter(r=>r.some(x=>x!==''));
}
function csvRows(text){
  const sample=text.slice(0,6000);let best=',',bs=-1;
  for(const d of[';',',','\t','|']){
    const cnt={};for(const r of parseCsv(sample,d).slice(0,40))cnt[r.length]=(cnt[r.length]||0)+1;
    const[len,freq]=Object.entries(cnt).map(([a,b])=>[+a,b]).filter(([a])=>a>1).sort((a,b)=>b[1]-a[1]||b[0]-a[0])[0]||[0,0];
    const sc=freq*100+len;if(len>1&&sc>bs){bs=sc;best=d}
  }
  const rows=parseCsv(text,best);rows.delim=best;return rows;
}
// R4: CSV con la virgola come separatore e importi all'italiana SENZA virgolette («05/11/2026,Bar,-2,50»): l'importo si spezzava in «-2» e «50»
// e l'app importava 2 € invece di 2,50 €, senza dirlo. Se una riga ha più campi dell'intestazione, si riuniscono «numero» + «2 cifre».
function commaAmounts(rows){
  const hi=rows.slice(0,40).findIndex(r=>{const m=mapHeader(r);return m.date>=0&&(m.amount>=0||m.debit>=0||m.credit>=0)});
  if(hi<0)return rows;
  const H=rows[hi].length,INT=/^[-+(\u2212\u2010-\u2014\uFE63\uFF0D]?(\d{1,3}(\.\d{3})*|\d+)$/,DEC=/^\d{2}\)?$/;   // giudice 74: anche col meno tipografico («−1.234,56», R4-5)
  return rows.map((r,i)=>{
    if(i<=hi||r.length<=H)return r;
    const o=[...r];
    for(let k=0;k<o.length-1&&o.length>H;k++)if(INT.test(o[k])&&DEC.test(o[k+1]))o.splice(k,2,o[k]+','+o[k+1]);
    return o;
  });
}
function htmlRows(text){
  const doc=new DOMParser().parseFromString(text,'text/html');
  const t=[...doc.querySelectorAll('table')].sort((a,b)=>b.rows.length-a.rows.length)[0];
  if(!t)throw new Error('Nel file non ho trovato nessuna tabella di movimenti');
  return[...t.rows].map(r=>[...r.cells].map(c=>c.textContent.replace(/\s+/g,' ').trim()));
}
async function readBook(file){
  if(file.size>IMP_MAX)throw impTooBig();   // S3: prima si leggeva tutto, anche 1 GB
  const buf=await file.arrayBuffer(),u=new Uint8Array(buf);
  if(u[0]===0x50&&u[1]===0x4B)return xlsxBook(buf);
  if(u[0]===0xD0&&u[1]===0xCF&&u[2]===0x11&&u[3]===0xE0)throw new Error('È un file Excel del vecchio formato (.xls): aprilo con Excel o Google Fogli, salvalo come .xlsx o .csv e caricalo di nuovo.');
  if(u[0]===0x25&&u[1]===0x50&&u[2]===0x44&&u[3]===0x46)throw new Error('Il PDF dell’estratto conto non si può importare: scarica dall’home banking la lista movimenti in Excel o CSV.');
  let text;
  if(u[0]===0xFF&&u[1]===0xFE)text=new TextDecoder('utf-16le').decode(u);
  else if(u[0]===0xFE&&u[1]===0xFF)text=new TextDecoder('utf-16be').decode(u);
  else try{text=new TextDecoder('utf-8',{fatal:true}).decode(u)}catch{text=new TextDecoder('windows-1252').decode(u)}
  text=text.replace(/^﻿/,'');
  const rows=/^\s*</.test(text)?htmlRows(text):csvRows(text);
  return[{name:file.name,rows,delim:rows.delim||'',fx:new Map(),notes:new Map()}];
}
const MESI={gen:1,feb:2,mar:3,apr:4,mag:5,giu:6,lug:7,ago:8,set:9,ott:10,nov:11,dic:12,jan:1,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,dec:12};
const okDate=(Y,M,D)=>M<1||M>12||D<1||Y<1990||Y>2100||D>new Date(Y,M,0).getDate()?'':`${Y}-${pad(M)}-${pad(D)}`;
// R4: anno a due cifre: «31/12/99» è il 1999, non il 2099 (oltre l'anno prossimo si torna al secolo scorso)
const yy2=n=>2000+n>new Date().getFullYear()+1?1900+n:2000+n;
function parseBankDate(v){
  if(typeof v==='number')return v>20000&&v<80000?new Date(Math.round((v-25569)*864e5)).toISOString().slice(0,10):'';
  const t=String(v||'').trim();let mt;
  if(mt=t.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/))return okDate(+mt[1],+mt[2],+mt[3]);
  if(mt=t.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})(?!\d)/))return okDate(mt[3].length===2?yy2(+mt[3]):+mt[3],+mt[2],+mt[1]);
  if(mt=t.match(/^(\d{1,2})[\s\-\/]+([a-zA-Zà-ú]{3})[a-zà-ú]*\.?[\s\-\/]+(\d{2,4})/i)){const M=MESI[mt[2].toLowerCase()];if(M)return okDate(mt[3].length===2?yy2(+mt[3]):+mt[3],M,+mt[1])}
  if(/^\d{5}(\.\d+)?$/.test(t))return parseBankDate(+t);
  return'';
}
// R4: anche il segno meno tipografico («−2,50», «–2,50»: pagine HTML, file .xls): prima la riga veniva saltata senza dirlo
function parseBankNum(v){
  if(typeof v==='number')return round2(v);
  let t=String(v||'').replace(/[\u2212\u2010\u2011\u2012\u2013\u2014\uFE63\uFF0D]/g,'-').replace(/[\s  ']/g,'').replace(/€|eur(o)?/gi,'');
  if(!t)return NaN;
  let neg=false;
  if(/^\(.*\)$/.test(t)){neg=true;t=t.slice(1,-1)}
  if(/-$/.test(t)){neg=true;t=t.slice(0,-1)}
  if(/^[+-]/.test(t)){neg=t[0]==='-'||neg;t=t.slice(1)}
  const n=parseNum(t);
  return Number.isFinite(n)?(neg?-n:n):NaN;
}
const IMP_COLS={
  date:[[/^data (operazione|contabile|contabilizzazione|movimento|registrazione|transazione|op)$/,6],[/^(data|date|data op|data mov|completed date|booking date|transaction date|data e ora|fecha)$/,5],[/^(started date|data acquisto)$/,3],[/^(data valuta|valuta|value date)$/,1]],
  desc:[[/^(descrizione completa|descrizione estesa|dettaglio operazione|descrizione dettagliata)$/,7],[/^(descrizione|descrizione operazione|descrizione operazioni|description|descrizione movimento|causale descrizione)$/,6],[/^(dettagli|dettaglio|payee|beneficiario|esercente|merchant|controparte|counterparty|nome)$/,5],[/^(causale|concetto|operazione|tipo operazione|transaction type)$/,3],[/^(payment reference|riferimento|note|nota|memo|informazioni aggiuntive)$/,2]],
  amount:[[/^(importo|importo eur|importo euro|importo in euro|amount|amount eur|importo operazione|movimento|valore|ammontare|cifra)$/,5]],
  debit:[[/^(uscite|addebiti|addebito|dare|debit|debito|importo dare|uscita|pagamenti)$/,5]],
  credit:[[/^(entrate|accrediti|accredito|avere|credit|credito|importo avere|entrata|incassi)$/,5]],
  sign:[[/^(segno|d a|dare avere|cr db|debit credit|segno movimento)$/,5]],
  state:[[/^(state|stato|status)$/,5]],
  cat:[[/^(categoria|category|categorie|tipo spesa|voce|cat)$/,5]],
  kind:[[/^tipo$/,5]],
};
// CSV esportato da Budget Flow (exportCsv): si riconosce SOLO dall'intestazione esatta, nello stesso ordine.
// Solo per questi file: rimborsi (spese negative) restano rimborsi, nota com'è, etichetta e conto (se esiste già) tornano.
// I file delle banche non hanno mai queste 7 colonne esatte, quindi per loro non cambia niente.
const BF_CSV_HEAD=['tipo','data','categoria','nota','importo','etichetta','conto'];
const isBfCsv=row=>Array.isArray(row)&&row.length===BF_CSV_HEAD.length&&row.every((x,i)=>nrm(x)===BF_CSV_HEAD[i]);
const bfCell=x=>{const t=String(x??'').trim();return/^'[=+\-@\t\r]/.test(t)?t.slice(1):t};   // toglie l'apostrofo messo da safeCell
function mapHeader(row){
  const h=row.map(nrm),m={desc2:-1};
  for(const[k,rules]of Object.entries(IMP_COLS)){
    let bi=-1,bp=0;const all=[];
    h.forEach((x,i)=>{for(const[re,pr]of rules)if(re.test(x)){all.push([i,pr]);if(pr>bp){bp=pr;bi=i}break}});
    m[k]=bi;
    if(k==='desc'){const o=all.filter(([i])=>i!==bi).sort((a,b)=>b[1]-a[1])[0];m.desc2=o?o[0]:-1}
  }
  return m;
}
// Riconosce la riga di intestazione; se manca, deduce le colonne dal contenuto
function detectColumns(rows){
  for(let i=0;i<Math.min(rows.length,40);i++){
    const m=mapHeader(rows[i]);
    if(m.date>=0&&(m.amount>=0||m.debit>=0||m.credit>=0))return{...m,head:i};
  }
  const body=rows.slice(0,60),nc=Math.max(0,...body.map(r=>r.length)),st=[];
  for(let c=0;c<nc;c++){
    const vals=body.map(r=>r[c]).filter(v=>v!==''&&v!=null);
    st.push({c,n:vals.length||1,dates:vals.filter(v=>parseBankDate(v)).length,nums:vals.filter(v=>Number.isFinite(parseBankNum(v))&&!parseBankDate(v)).length,
      neg:vals.filter(v=>parseBankNum(v)<0).length,len:vals.reduce((a,v)=>a+(typeof v==='string'&&!/^[\d\s.,+\-()€\/]+$/.test(v)?v.length:0),0)/(vals.length||1)});
  }
  const dc=st.filter(x=>x.dates/x.n>.6).sort((a,b)=>b.dates-a.dates)[0];
  const ac=st.filter(x=>x!==dc&&x.nums/x.n>.6).sort((a,b)=>(b.neg>0)-(a.neg>0)||a.c-b.c)[0];
  const tc=st.filter(x=>x!==dc&&x!==ac).sort((a,b)=>b.len-a.len)[0];
  return{date:dc?dc.c:-1,amount:ac?ac.c:-1,debit:-1,credit:-1,desc:tc&&tc.len>2?tc.c:-1,desc2:-1,sign:-1,state:-1,head:-1};
}
function cleanDesc(t){
  let s=String(t||'').replace(/\s+/g,' ');
  s=s.replace(/\b(pagamento|pagam\.?|pag\.?|acquisto|operazione|transazione|addebito)\s+(effettuato\s+)?(su\s+|tramite\s+|con\s+)?(pos|carta|contactless|internet|online|mastercard|visa|maestro|bancomat)(\s+(debit|credit|debito))?\b/gi,' ')
    .replace(/\b(carta|card)\s*(n\.?|nr\.?|num\.?)?\s*[\dx*]{4,}[\dx* ]*/gi,' ')
    .replace(/\b(del|il|data|in data)?\s*\d{1,2}[\/.\-]\d{1,2}([\/.\-]\d{2,4})?\b/gi,' ')
    .replace(/\b(ore|alle)\s*\d{1,2}[:.]\d{2}\b/gi,' ').replace(/\b\d{1,2}:\d{2}(:\d{2})?\b/g,' ')
    .replace(/\b(eur|euro)\s*-?\d+([.,]\d+)?\b|-?\d+[.,]\d{2}\s*(eur|euro)\b/gi,' ')
    .replace(/\b(rif|cro|trn|id|ns rif|codice)\.?:?\s*[\w\-\/]{6,}/gi,' ')
    .replace(/\b(apple pay|google pay|samsung pay|contactless|presso)\b/gi,' ')
    .replace(/\b(addebito|accredito)\s+(sdd|diretto|sepa|rid|sepa dd)\b/gi,' ').replace(/\b(fattura|ft|fatt)\.?\s*(n\.?|nr\.?)?\s*\w*\d{5,}\w*/gi,' ').replace(/\b\w*\d{6,}\w*\b/g,' ')
    .replace(/\s+/g,' ').replace(/^[\s\-.,:;*·|]+|[\s\-.,:;*·|]+$/g,'').trim();
  if(s&&s===s.toUpperCase())s=titleCase(s);
  return(s||String(t||'').trim()).slice(0,70);
}
const hashStr=t=>{let h=5381;for(let i=0;i<t.length;i++)h=(h*33^t.charCodeAt(i))>>>0;return h.toString(36)};
const GENERIC_RE=/^(bonifico|pagamento|pagamenti|addebito|accredito|prelievo|operazione|debit|credit|giroconto|commissioni|disposizione|sdd|pos|carta|acquisto)( \w+)?$/i;
const SAL_RE=/stipend|emolument|retribuz|salary|payroll|cedolino|competenze mese|accredito competenze/i;
const SKIP_RE=/^(saldo|totale|saldo iniziale|saldo finale|saldo contabile|saldo disponibile)\b/i;
// R4: movimenti tolti con «Annulla» subito dopo un'importazione: se ricarichi lo stesso file tornano proposti (prima risultavano «importati e poi eliminati», tutti spenti)
const IMP_UNDO_MAX=20000,impUndone=new Set(Array.isArray(local.impUndo)?local.impUndo:[]);
const imp={rows:[],map:null,txs:[],flip:false,filter:'all',name:'',limit:200,mode:'list',book:[],qs:[],ans:{},over:{},qstat:{},lab:{},newCats:{}};
function buildTxs(){
  Object.assign(imp,{qs:[],qstat:{},lab:{},newCats:{},budPlan:null,kindN:0,badD:[]});
  const{rows,map}=imp,txs=[],occ={},today=todayStr();
  const bf=map.head>=0&&isBfCsv(rows[map.head]);imp.bf=bf;   // esportazione di Budget Flow (colonne fisse: 0 Tipo … 5 Etichetta, 6 Conto)
  const fallback=state.cats.includes('Altro')?'Altro':state.cats[state.cats.length-1];
  for(let i=map.head+1;i<rows.length;i++){
    const r=rows[i];if(!r||!r.length)continue;
    const date=parseBankDate(r[map.date]);if(!date){if(/^\d{1,2}([\/.\-]\d{1,2}){2}/.test(r[map.date]||''))imp.badD.push(String(r[map.date]).slice(0,10));continue}   // 82: date impossibili (12/28/2026): si dice quante
    if(map.state>=0&&r[map.state]&&!/^(completed|completato|completata|eseguito|eseguita|contabilizzato|contabilizzata|booked|ok)$/i.test(String(r[map.state]).trim()))continue;
    let v=NaN;
    if(map.amount>=0)v=parseBankNum(r[map.amount]);
    if(!Number.isFinite(v)||(map.amount<0)){
      const d=map.debit>=0?parseBankNum(r[map.debit]):NaN,c=map.credit>=0?parseBankNum(r[map.credit]):NaN;
      if(Number.isFinite(d)&&d)v=-Math.abs(d);else if(Number.isFinite(c)&&c)v=Math.abs(c);
    }
    if(!Number.isFinite(v)||!v)continue;
    if(map.sign>=0){const sg=nrm(r[map.sign]);if(/^(d|dare|debit|db|addebito|uscita|-)$/.test(sg)||sg==='')v=-Math.abs(v);else if(/^(a|avere|credit|cr|accredito|entrata|\+)$/.test(sg))v=Math.abs(v)}
    // colonna «Tipo» con Spesa / Entrata (l'Excel di Budget Flow): importi tutti positivi, il segno lo dà il tipo
    let refund=false;
    if(map.kind>=0){const kd=nrm(r[map.kind]);if(kd==='spesa'||kd==='uscita'){if(bf&&v<0)refund=true;v=-Math.abs(v);imp.kindN++}else if(kd==='entrata'){v=Math.abs(v);imp.kindN++}}
    if(imp.flip)v=-v;
    const dA=String(map.desc>=0?r[map.desc]??'':'').trim(),dB=String(map.desc2>=0?r[map.desc2]??'':'').trim();
    const desc=[dA,dB].filter(Boolean).join(' · ');
    let note=cleanDesc(dA);
    // R4: un nome corto ma vero («Bar», «Eni», «Q8») resta: prima veniva sostituito dalla causale generica («Pagamento POS»)
    if(dB&&(note.length<4||GENERIC_RE.test(note)||!dA)){const nb=cleanDesc(dB);if(!(dA&&note.length<4&&!GENERIC_RE.test(note)&&(GENERIC_RE.test(nb)||GENERIC_RE.test(dB.trim()))))note=nb+(dA&&note.length>=4?' · '+note:'')}
    if(bf)note=bfCell(dA);   // file di Budget Flow: la nota è già quella scritta da te, non va «ripulita» come una causale della banca
    if(SKIP_RE.test(desc))continue;
    const kind=v<0?'exp':'inc',amount=round2(Math.abs(v)),key=`${date}|${v}|${nrm(desc)}`;
    occ[key]=(occ[key]||0)+1;
    let cat='',doubt='',lt=null;
    const lab=map.cat>=0?String(r[map.cat]??'').trim():'';
    if(kind==='exp'){
      if(lab){lt=labelTarget(lab);if(lt.skip)continue;({cat,doubt}=catFor(lt,note))}
      else{cat=suggestCat(desc);if(!cat){cat=fallback;doubt='Categoria da controllare'}}
    }
    const tx={date,amount:refund?-amount:amount,kind,desc,note:bf?note:note.slice(0,70),id:'bk_'+hashStr(key+'|'+occ[key]),future:date>today,
      sal:kind==='inc'&&SAL_RE.test(desc),cat,doubt,manual:false};
    if(bf){const tg=bfCell(r[5]).replace(/\s+/g,' ').slice(0,30),an=bfCell(r[6]).replace(/\s+/g,' ').toLowerCase();if(tg)tx.tag=tg;
      // conto: solo se ne esiste già uno con lo stesso nome (non se ne creano di nuovi)
      if(an){const a=state.accounts.find(x=>String(x.name).replace(/\s+/g,' ').trim().toLowerCase()===an);if(a)tx.acc=a.id}}
    txs.push(tx);
    if(lt)qStat(lt.q,amount,note);
  }
  for(const x of imp.salRows||[]){const date=`${x.Y}-${pad(x.M)}-01`;
    txs.push({date,amount:x.v,kind:'inc',desc:'Stipendio del mese',note:'Stipendio del mese',id:'bk_'+hashStr('stipendio|'+date+'|'+x.v),future:date>today,sal:true,cat:'',doubt:'',manual:false})}
  // Doppioni: già importati (stesso id) o inseriti a mano (stesso importo, data entro 3 giorni)
  const ids=new Set([...state.expenses,...state.incomes].map(e=>e.id)),used=new Set();
  const dd=(a,b)=>Math.abs(Date.parse(a)-Date.parse(b))/864e5;
  for(const t of txs){
    t.dup='';
    if(ids.has(t.id)||(state.tomb[t.id]&&!impUndone.has(t.id)))t.dup=ids.has(t.id)?'Già importato':'Importato in passato e poi eliminato';
    else if(t.sal&&state.salary[t.date.slice(0,7)])t.dup='Stipendio del mese già inserito';
    else{
      const pool=t.kind==='exp'?expMonth(...t.date.split('-').map(Number)).concat(expMonth(...shiftYm(t.date,-1)),expMonth(...shiftYm(t.date,1))):state.incomes;
      const mt=pool.find(e=>!used.has(e.id)&&!String(e.id).startsWith('bk_')&&Math.abs(e.amount-t.amount)<.005&&dd(e.date,t.date)<=3);
      if(mt){used.add(mt.id);t.dup=`Forse già inserita: ${itDate(mt.date)}${mt.note?' · '+mt.note:''}`}
    }
    if(t.future&&!t.dup)t.dup='Data futura';
    t.sel=!t.dup;
  }
  // stesso negozio, categoria sconosciuta: lo chiedo una volta sola
  const grp=Object.create(null);
  for(const t of txs)if(t.doubt==='Categoria da controllare'&&!t.dup){const k=words(t.note).slice(0,2).join(' ');if(k)(grp[k]||(grp[k]=[])).push(t)}
  Object.entries(grp).filter(([,l])=>l.length>=2).sort((a,b)=>b[1].length-a[1].length).slice(0,6).forEach(([k,l])=>{
    const id='mer:'+k,a=impAsk({id,kind:'cat',title:`Non so dove mettere «${l[0].note}»: dove lo metto?`,def:'c:'+fallback});
    for(const t of l)qStat(id,t.amount,'');
    if(imp.ans[id]==null)return;
    for(const t of l){if(a==='skip')t.sel=false;else{t.cat=a.startsWith('new:')?pendingCat(a.slice(4),''):a.slice(2);t.doubt=''}}
  });
  for(const t of txs){const o=imp.over[t.id];if(o){if(o.cat&&t.kind==='exp')t.cat=o.cat,t.doubt='';if('sel'in o)t.sel=o.sel}}
  imp.txs=txs.sort((a,b)=>b.date.localeCompare(a.date));
}
const shiftYm=(date,k)=>{const d=new Date(+date.slice(0,4),+date.slice(5,7)-1+k,1);return[d.getFullYear(),d.getMonth()+1]};
// ---------- Domande: quando l'app non è sicura, chiede ----------
function impAsk(q){if(!imp.qs.some(x=>x.id===q.id))imp.qs.push(q);return ansOf(q.id)}
function ansOf(id){const q=imp.qs.find(x=>x.id===id);return imp.ans[id]??(q?q.def:'')}
const ymLabel=k=>MONTHS[+k.slice(5,7)-1]+' '+k.slice(0,4);
function qStat(id,amount,note){if(!id)return;const s=imp.qstat[id]||(imp.qstat[id]={n:0,tot:0,ex:[]});s.n++;s.tot=round2(s.tot+amount);if(note&&s.ex.length<3&&!s.ex.includes(note))s.ex.push(note)}
const grpByKey=k=>state.groups.find(g=>g.id==='g_'+k)||state.groups.find(g=>{const d=ORG_DEFAULT.find(x=>x.k===k);return d&&sameCat(g.name,d.name)})||null;
const isGenericGroup=g=>!!g&&(g.id==='g_altro'||/^altr/.test(nrm(g.name)));
function pendingCat(name,gid){name=String(name).replace(/\s+/g,' ').trim().slice(0,30);const ex=state.cats.find(c=>sameCat(c,name));if(ex)return ex;if(!(name in imp.newCats))imp.newCats[name]=gid||'';return name}
// voci tipiche dei fogli fatti a mano → gruppo e sottocategoria più probabile
const LABEL_SYN=[
  [/^(affitt|pigion|canone)/,'affitto'],
  [/^mutu/,'mutuo','Mutuo'],
  [/^(bollet|utenz|luce|gas|acqua|internet|telefon)/,'boll',''],
  [/^(trasport|treno|treni|bus|mezzi|metro|viagg|biglie)/,'trasp','Biglietti treno e bus'],
  [/^(auto|macchin|carbur|benzin|diesel|gasolio|moto)/,'trasp','Carburante'],
  [/^(cib|alimentar|spesa|supermerc|grocer|casa e cibo)/,'spesa','Supermercato'],
  [/^(aper|cena|cene|ristor|uscit|bar|pizz|pranz|mangiar|svago)/,'cena','Ristorante'],
  [/^(salut|medic|farmac|sanit)/,'salute',''],
  [/^(extra|altro|altre|varie|vari|divers|imprevist|misc)/,'altro','',1],
];
const XL_RULES=[[/gelat|colazion|caff[eè]|cappucc|cornett|brioche/i,'cena','Bar e caffè'],[/autostrad|pedagg|casello|telepass/i,'trasp','Pedaggi'],[/ruot|gomm|batteri|avviator|meccanic|officin|tagliand|revision|autolavagg|lavaggio auto/i,'trasp','Manutenzione auto'],[/\bbus\b|autobus|tram|metro|flixbus|marinobus|italo|trenitalia|treno/i,'trasp','Biglietti treno e bus']];
function catInGroup(name,g){return state.cats.find(c=>sameCat(c,name)&&(!g||state.catGroup[c]===g.id))||''}
// categoria dalla nota (es. "Spesa Lidl" → Supermercato), dentro il gruppo se indicata
function noteCat(note,g){
  if(!note)return'';
  if(g){const fn=SPLIT_SUB[String(g.id).replace(/^g_/,'')];if(fn){const c=catInGroup(fn(note),g);if(c&&!(fn===billSub&&fn('')===fn(note))&&!(fn===healthSub&&fn('')===fn(note)))return c}}
  const s=suggestCat(note);if(s&&(!g||state.catGroup[s]===g.id))return s;
  const n=nrm(note);
  for(const[re,k,sub]of[...XL_RULES,...ORG_RULES]){
    if(!sub||!re.test(re.source.startsWith('^')?'':n))continue;
    const gg=grpByKey(k);if(g&&gg!==g)continue;
    const c=catInGroup(sub,gg);if(c)return c;
  }
  if(g){const k=String(g.id).replace(/^g_/,''),fn=SPLIT_SUB[k];if(fn){const c=catInGroup(fn(note),g);if(c)return c}}
  return'';
}
function defCatOf(g,sub){
  const fn=SPLIT_SUB[String(g.id).replace(/^g_/,'')];
  if(fn&&!sub)return catInGroup(fn(''),g)||pendingCat(fn(''),g.id);
  return(sub&&catInGroup(sub,g))||groupCats(g.id).find(c=>sameCat(c,g.name))||groupCats(g.id)[0]
    ||(isGenericGroup(g)&&state.cats.find(c=>/^altr/.test(nrm(c))))||pendingCat(g.name,g.id);
}
function autoTarget(label){
  const L=nrm(label),mem=(local.xlsMap||{})[L];
  if(mem&&(mem.startsWith('c:')?state.cats.includes(mem.slice(2)):mem.startsWith('g:')?state.groups.some(g=>g.id===mem.slice(2)):mem==='skip'))return{enc:mem,sure:true};
  const syn=LABEL_SYN.find(([re])=>re.test(L));
  const c=state.cats.find(x=>sameCat(x,label));
  if(c&&syn&&syn[3]&&grpByKey(syn[1]))return{enc:'g:'+grpByKey(syn[1]).id,sure:true,sub:c,gen:1};
  if(c)return{enc:'c:'+c,sure:true};
  const g=state.groups.find(x=>sameCat(x.name,label));if(g)return{enc:'g:'+g.id,sure:true};
  if(syn){
    const[,k,sub,gen]=syn;
    if(k==='affitto'){const a=state.cats.find(x=>/affitt|pigion/.test(nrm(x)));return a?{enc:'c:'+a,sure:true}:{enc:'new:Affitto',sure:false,gk:'mutuo'}}
    const gg=grpByKey(k);
    if(gg)return{enc:'g:'+gg.id,sure:true,sub,gen};
    const cc=(sub&&state.cats.find(x=>sameCat(x,sub)))||state.cats.find(x=>syn[0].test(nrm(x)));
    if(cc)return{enc:'c:'+cc,sure:true};
  }
  const s=suggestCat(label);
  return{enc:s?'c:'+s:'',sure:false,gk:syn?syn[1]:''};
}
// a quale categoria vanno le spese di una voce del foglio: se non è sicura, lo chiede
function labelTarget(label){
  const L=nrm(label)||'senza nome';
  if(imp.lab[L])return imp.lab[L];
  const auto=autoTarget(label),id='lab:'+L,nm=titleCase(label).slice(0,30);
  let enc=auto.enc,q='';
  if(!auto.sure){enc=impAsk({id,kind:'cat',label,title:`Dove metto le spese della voce «${label}»?`,def:auto.enc||'new:'+nm});q=id}
  let t;
  if(enc==='skip')t={skip:true};
  else if(enc.startsWith('g:')){const g=state.groups.find(x=>x.id===enc.slice(2));t=g?{g,generic:!!auto.gen||isGenericGroup(g),def:defCatOf(g,auto.sub)}:{cat:pendingCat(nm,'')}}
  else if(enc.startsWith('new:')){const gg=grpByKey(auto.gk||'altro');t={cat:pendingCat(enc.slice(4),gg?gg.id:'')}}
  else{const c=enc.slice(2);t={cat:state.cats.includes(c)?c:pendingCat(c,''),labelNote:!auto.sure&&!sameCat(c,label)}}
  t.q=q;
  return imp.lab[L]=t;
}
function catFor(t,note){
  if(t.cat)return{cat:t.cat,doubt:''};
  const k=noteCat(note,t.generic?null:t.g);
  if(k)return{cat:k,doubt:''};
  const s=!t.generic&&note?suggestCat(note):'';
  return{cat:t.def,doubt:s&&s!==t.def&&state.catGroup[s]!==t.g.id?`Forse è «${s}»?`:''};
}
// ---------- Excel fatto a mano: un foglio per mese, i giorni in colonna ----------
const MESE_RE=/\b(gen(?:naio)?|feb(?:braio)?|mar(?:zo)?|apr(?:ile)?|mag(?:gio)?|giu(?:gno)?|lug(?:lio)?|ago(?:sto)?|set(?:tembre)?|ott(?:obre)?|nov(?:embre)?|dic(?:embre)?|january|february|march|april|may|june|july|august|september|october|november|december|jan|jun|jul|aug|sep|oct|dec)\b/;
function sheetMonth(sh,h){
  const tr=t=>{const s=nrm(t),m=s.match(MESE_RE),y=s.match(/\b(19[89]\d|20\d\d)\b/);return m&&y&&MESI[m[1].slice(0,3)]?`${y[1]}-${pad(MESI[m[1].slice(0,3)])}`:''};
  let k=tr(sh.name);if(k)return k;
  for(let r=0;r<=Math.min(h,8);r++)for(const v of sh.rows[r]||[])if(typeof v==='string'&&(k=tr(v)))return k;
  return'';
}
function gridHead(rows){
  for(let r=0;r<Math.min(rows.length,40);r++){
    const row=rows[r]||[];
    for(let c=0;c<row.length;c++){
      if(row[c]===''||+row[c]!==1)continue;
      let k=1;while(k<31&&row[c+k]!==''&&+row[c+k]===k+1)k++;
      if(k>=28)return{h:r,c0:c,n:k};
    }
  }
  return null;
}
const LIT_RE=/^[\d\s.,+\-*/()]+$/;
const SKIPLAB_RE=/^(tot|totale|totali|somma|subtotale|spese giorni|saldo|rimanente|rimasto|media|differenza|percentuale|giorno|giorni|data|tetto)\b/;
const PART_RE=/(\d{1,5}(?:[.,]\d{1,2})?)\s*(?:€\s*[x×*]\s*(\d{1,2})(?!\d)|[x×*]\s*(\d{1,2})\s*€|€)/i;
const flatNote=t=>String(t||'').split(/\n+/).map(s=>s.replace(/^[\s\-–•*·=]+/,'').trim()).filter(Boolean).join(' · ').replace(/\s+/g,' ').slice(0,140);
// "3,8 x 2 € cioccolata\n6 € pizza" → due spese con la loro nota
function noteParts(text){
  const parts=[];let ctx='';
  for(const ln of String(text||'').split(/\n+/).map(s=>s.replace(/^[\s\-–•*·=]+/,'').trim()).filter(Boolean)){
    const m=ln.match(PART_RE);
    if(!m){ctx=ln.replace(/[:\s]+$/,'').slice(0,40);continue}
    const a=round2(parseNum(m[1])*(+(m[2]||m[3])||1));
    const d=(ln.slice(0,m.index)+' '+ln.slice(m.index+m[0].length)).replace(/\s+/g,' ').replace(/^[\s\-–:·,]+|[\s\-–:·,]+$/g,'').trim();
    parts.push({amount:a,note:((ctx&&d?ctx+': ':ctx)+d).slice(0,90)});
  }
  return parts;
}
function buildGrid(){
  Object.assign(imp,{qs:[],qstat:{},lab:{},newCats:{},budPlan:null,skipped:[],sheets:0});
  const today=todayStr(),txs=[],sal={},bud={},ann=[];let neg=0;
  // 1) quali fogli sono mesi
  const found=[];
  for(const sh of imp.book){
    const g=gridHead(sh.rows);
    if(!g){if(sh.rows.some(r=>r&&r.some(x=>x!=='')))imp.skipped.push(sh.name);continue}
    let ym=sheetMonth(sh,g.h);
    if(!ym){const id='mon:'+sh.name;ym=impAsk({id,kind:'month',title:`Di che mese è il foglio «${sh.name}»?`,detail:'Non trovo il mese nel nome del foglio. Lascia vuoto per saltarlo.',def:''});if(!/^\d{4}-\d{2}$/.test(ym))continue}
    found.push({sh,g,ym});
  }
  const byM={};for(const x of found)(byM[x.ym]||(byM[x.ym]=[])).push(x);
  const use=[];
  for(const[ym,l]of Object.entries(byM)){
    if(l.length===1){use.push(l[0]);continue}
    const a=impAsk({id:'dupm:'+ym,kind:'chips',title:`Ci sono ${l.length} fogli per ${ymLabel(ym)}. Quale importo?`,opts:[...l.map(x=>[x.sh.name,'«'+x.sh.name+'»']),['all','Tutti']],def:l[l.length-1].sh.name});
    use.push(...l.filter(x=>a==='all'||x.sh.name===a));
  }
  imp.sheets=use.length;imp.months=use.map(x=>x.ym).sort();
  // 2) le righe di ogni foglio
  for(const{sh,g,ym}of use){
    const[Y,M]=ym.split('-').map(Number),dim=new Date(Y,M,0).getDate(),hdr=sh.rows[g.h]||[];
    const budCol=hdr.findIndex((v,i)=>i<g.c0&&/budget|previst|limite/.test(nrm(v)));
    sh.rows.forEach((row,r)=>(row||[]).forEach((v,c)=>{
      if(c>=g.c0||typeof v!=='string')return;const n=nrm(v);
      if(!/^stip/.test(n)||/stima|previst|annu|medi|mens$/.test(n))return;
      for(let k=c+1;k<=c+3&&k<g.c0+1;k++){const x=row[k];if(typeof x==='number'&&x>0){(sal[ym]||(sal[ym]=[])).push({label:v,amount:round2(x),month:n.includes(MESI_IT[M-1])});break}}
    }));
    for(let r=g.h+1;r<sh.rows.length;r++){
      const row=sh.rows[r]||[];
      let label='';for(let c=g.c0-1;c>=0;c--){const v=row[c];if(typeof v==='string'&&v&&!/^[\d\s.,%€+\-=]+$/.test(v)){label=v;break}}
      const ln=nrm(label);
      if(SKIPLAB_RE.test(ln)||/^stip/.test(ln))continue;
      const vals=[];let comp=0;
      for(let d=1;d<=g.n;d++){
        const c=g.c0+d-1,v=row[c],fx=sh.fx.get(r+','+c),note=sh.notes.get(r+','+c)||'';
        if(v===''||v==null)continue;
        if(typeof v==='string'){
          if(fx)continue;
          const n=parseBankNum(v);
          if(Number.isFinite(n)&&/^[\d\s.,€+\-]+$/.test(v)){if(n)vals.push({d,c,v:round2(n),note})}
          else if(d<=dim)ann.push({date:`${ym}-${pad(d)}`,text:v});
          continue;
        }
        if(fx&&!LIT_RE.test(fx)){comp++;continue}
        if(v<0){neg++;continue}
        if(v)vals.push({d,c,v,note});
      }
      if(label&&budCol>=0&&typeof row[budCol]==='number'&&row[budCol]>0)(bud[ym]||(bud[ym]=[])).push({label,amount:round2(row[budCol])});
      if(!vals.length||comp>vals.length)continue;
      if(!label)label='Senza nome';
      const t=labelTarget(label);if(t.skip)continue;
      const lim=Math.min(dim,g.n),spread=vals.length>=lim-3&&vals.length>=20&&vals.every(x=>Math.abs(x.v-vals[0].v)<.01);
      const cells=spread?[{d:1,c:vals[0].c,v:round2(vals.reduce((a,x)=>a+x.v,0)),note:vals.find(x=>x.note)?.note||''}]:vals;
      for(const x of cells){
        const date=`${ym}-${pad(Math.min(x.d,dim))}`,ref=sh.name+'|'+r+','+x.c;
        let parts=x.note?noteParts(x.note):[];
        const one=parts.length===1&&Math.abs(parts[0].amount-x.v)<=.02;
        if(!(parts.length>=2&&Math.abs(round2(parts.reduce((a,p)=>a+p.amount,0))-x.v)<=.02))
          parts=[{amount:round2(x.v),note:x.note?(one&&parts[0].note?parts[0].note:flatNote(x.note)):(t.labelNote||spread?titleCase(label):'')}];
        parts.forEach((p,i)=>{
          if(!(p.amount>0))return;
          const{cat,doubt}=catFor(t,p.note);
          txs.push({date,amount:p.amount,kind:'exp',desc:[label,parts.length>1?flatNote(x.note):''].filter(Boolean).join(' · '),note:p.note,label,cat,doubt,
            id:'xl_'+hashStr(ref+'|'+i+'/'+parts.length),future:date>today,manual:false});
          qStat(t.q,p.amount,p.note);
        });
      }
    }
  }
  imp.neg=neg;
  // 3) stipendi
  for(const[k,l]of Object.entries(sal)){
    const uniq=[...new Map(l.map(s=>[s.amount,s])).values()];
    let pick=uniq.find(s=>s.month)||uniq[uniq.length-1];
    const have0=+state.salary[k]||0,tot=round2(uniq.reduce((t,s)=>t+s.amount,0));
    if(uniq.length>1&&have0&&(Math.abs(have0-tot)<.005||uniq.some(s=>Math.abs(s.amount-have0)<.005)))pick={amount:have0};
    else if(uniq.length>1){
      const a=impAsk({id:'sal:'+k,kind:'chips',title:`Stipendio di ${ymLabel(k)}: nel foglio ci sono ${uniq.length} valori. Quale uso?`,
        opts:[...uniq.map(s=>[String(s.amount),`${euro(s.amount)} («${s.label}»)`]),['sum','La somma'],['none','Nessuno']],def:String(pick.amount)});
      if(a==='none')continue;
      pick=a==='sum'?{amount:round2(uniq.reduce((t,s)=>t+s.amount,0))}:uniq.find(s=>String(s.amount)===a)||pick;
    }
    const have=+state.salary[k]||0,tx={date:k+'-01',amount:pick.amount,kind:'inc',sal:true,note:'Stipendio',desc:'Stipendio di '+ymLabel(k),id:'xls_'+k,future:k>today.slice(0,7)};
    if(have&&Math.abs(have-pick.amount)<.005)tx.dup='Stipendio del mese già inserito';
    else if(have){
      const a=impAsk({id:'salx:'+k,kind:'chips',title:`Stipendio di ${ymLabel(k)}: nell'app c'è ${euro(have)}, nel file ${euro(pick.amount)}. Quale tengo?`,opts:[['file','Quello del file'],['app',"Quello dell'app"]],def:'file'});
      if(a==='file')tx.replace=true;else tx.dup="Tieni quello dell'app";
    }
    txs.push(tx);
  }
  // 4) scritte nei giorni (es. "Trasferta Tunisia")
  if(ann.length){
    const ex=[...new Set(ann.map(a=>a.text))].slice(0,3);
    if(imp.ans.ann==null&&local.xlsAnn)imp.ans.ann=local.xlsAnn;
    const a=impAsk({id:'ann',kind:'chips',title:`Nel file ci sono ${ann.length} scritte nei giorni che non sono importi (es. «${ex.join('», «')}»). Cosa ne faccio?`,
      opts:[['skip','Le ignoro'],['tag',"Etichetta sulle spese di quel giorno"]],def:'skip'});
    if(a==='tag'){const by={};for(const x of ann)by[x.date]=titleCase(x.text).slice(0,30);for(const t of txs)if(t.kind==='exp'&&by[t.date])t.tag=by[t.date]}
  }
  // 5) già presenti?
  const byId=new Map(state.expenses.map(e=>[e.id,e])),used=new Set(),changed=[];
  const dd=(a,b)=>Math.abs(Date.parse(a)-Date.parse(b))/864e5;
  for(const t of txs){
    if(t.kind!=='exp'){t.dup=t.dup||(t.future?'Mese futuro':'');continue}
    const ex=byId.get(t.id);t.dup='';
    if(state.tomb[t.id]&&!impUndone.has(t.id))t.dup='Importato in passato e poi eliminato';
    else if(ex){if(Math.abs(ex.amount-t.amount)<.005)t.dup='Già importato';else changed.push([t,ex])}
    else{
      const[Y,M]=t.date.split('-').map(Number);
      const mt=expMonth(Y,M).find(e=>!used.has(e.id)&&!String(e.id).startsWith('xl_')&&Math.abs(e.amount-t.amount)<.005&&dd(e.date,t.date)<=1);
      if(mt){used.add(mt.id);t.dup=`Forse già inserita: ${itDate(mt.date)}${mt.note?' · '+mt.note:''}`}
    }
    if(t.future&&!t.dup)t.dup='Data futura';
  }
  if(changed.length){
    const[t0,e0]=changed[0];
    const a=impAsk({id:'upd',kind:'chips',title:`${changed.length} ${changed.length===1?'spesa già importata è cambiata':'spese già importate sono cambiate'} nel file (es. ${itDate(t0.date)}: ${euro(e0.amount)} → ${euro(t0.amount)}). Le aggiorno?`,opts:[['yes','Sì, aggiornale'],['no','No, lasciale']],def:'yes'});
    for(const[t,ex]of changed){if(a==='yes')t.upd=ex.id;else t.dup='Già importata (importo diverso)'}
  }
  // 6) budget del file
  const bm=Object.keys(bud).sort().pop();
  if(bm){
    const rows=bud[bm].map(b=>({...b,t:imp.lab[nrm(b.label)]})).filter(b=>b.t&&!b.t.skip);
    const plan={};for(const b of rows){const k=b.t.g?'g:'+b.t.g.id:'c:'+b.t.cat;plan[k]=round2((plan[k]||0)+b.amount)}
    const same=Object.entries(plan).every(([k,v])=>k.startsWith('g:')?(state.groups.find(g=>g.id===k.slice(2))?.budget||0)===v:(state.budgets[k.slice(2)]||0)===v);
    if(rows.length&&!same){
      const hasB=Object.values(state.budgets).some(v=>v>0)||state.groups.some(g=>g.budget>0);
      const a=impAsk({id:'bud',kind:'chips',title:`Nel file ci sono i budget mensili (l'ultimo foglio è ${ymLabel(bm)}). Li uso anche nell'app?`,
        detail:rows.map(b=>`${b.label} ${euro(b.amount)}`).join(' · '),opts:[['yes','Sì, usa questi budget'],['no',hasB?'No, tengo i miei':'No']],def:hasB?'no':'yes'});
      if(a==='yes')imp.budPlan=rows;
    }
  }
  for(const t of txs){t.sel=!t.dup;const o=imp.over[t.id];if(o){if(o.cat&&t.kind==='exp')t.cat=o.cat,t.doubt='';if('sel'in o)t.sel=o.sel}}
  imp.txs=txs.sort((a,b)=>b.date.localeCompare(a.date)||(a.kind==='inc')-(b.kind==='inc'));
}
function targetOptions(q,a){
  const o=(v,l)=>`<option value="${esc(v)}"${v===a?' selected':''}>${esc(l)}</option>`;let h='';
  if(q.label){const nm=titleCase(q.label).slice(0,30);h+=o('new:'+nm,`＋ Nuova categoria «${nm}»`)}
  if(a.startsWith('new:')&&!(q.label&&a==='new:'+titleCase(q.label).slice(0,30)))h+=o(a,`＋ Nuova categoria «${a.slice(4)}»`);
  if(q.label&&hasGroups())h+=`<optgroup label="Tutto un gruppo (la sottocategoria la scelgo dalla nota)">${sortedGroups().map(g=>o('g:'+g.id,(g.icon?g.icon+' ':'')+g.name+' (tutto)')).join('')}</optgroup>`;
  if(hasGroups()){
    for(const g of sortedGroups()){const cs=groupCats(g.id);if(cs.length)h+=`<optgroup label="${esc((g.icon?g.icon+' ':'')+g.name)}">${cs.map(c=>o('c:'+c,c)).join('')}</optgroup>`}
    const rest=ungrouped();if(rest.length)h+=`<optgroup label="Altre categorie">${rest.map(c=>o('c:'+c,c)).join('')}</optgroup>`;
  }else h+=state.cats.map(c=>o('c:'+c,c)).join('');
  return h+o('skip','Non importarle');
}
function renderImpAsk(){
  const box=$('impAsk'),qs=imp.qs||[];
  if(!qs.length){box.hidden=true;box.innerHTML='';return}
  const open=box.querySelector('details')?box.querySelector('details').open:true;
  box.hidden=false;
  box.innerHTML=`<details${open?' open':''}><summary>${qs.length===1?'Ho un dubbio':`Ho ${qs.length} dubbi`} <span class="muted">· ho già scelto la risposta più probabile: controlla e cambia se serve</span></summary>`+qs.map(q=>{
    const a=ansOf(q.id),st=imp.qstat[q.id];
    const det=q.detail?esc(q.detail):st?`${st.n} ${st.n===1?'spesa':'spese'} per ${euro(st.tot)}${st.ex.length?' · es. '+st.ex.map(x=>'«'+esc(x)+'»').join(', '):''}`:'';
    const ctl=q.kind==='cat'?`<select data-q="${esc(q.id)}" aria-label="${esc(q.title)}">${targetOptions(q,a)}</select>`
      :q.kind==='month'?`<input type="month" data-q="${esc(q.id)}" value="${esc(a)}" aria-label="${esc(q.title)}">`
      :`<div class="subPick" role="group" aria-label="${esc(q.title)}">${q.opts.map(([v,l])=>`<button type="button" data-q="${esc(q.id)}" data-v="${esc(v)}" aria-pressed="${v===a}">${esc(l)}</button>`).join('')}</div>`;
    return`<div class="askQ${imp.ans[q.id]!=null?' done':''}"><p><b>${esc(q.title)}</b>${det?`<br><span class="muted">${det}</span>`:''}</p>${ctl}</div>`;
  }).join('')+'</details>';
}
function listRows(book){
  const withH=book.map(sh=>({sh,m:detectColumns(sh.rows)})).filter(x=>x.m.head>=0);
  if(!withH.length)return(book.find(sh=>sh.rows.some(r=>r&&r.length))||book[0]).rows;
  const key=x=>(x.sh.rows[x.m.head]||[]).map(nrm).join('|'),k0=key(withH[0]),same=withH.filter(x=>key(x)===k0);
  return[...same[0].sh.rows,...same.slice(1).flatMap(x=>x.sh.rows.slice(x.m.head+1))];
}
const impPass=t=>imp.filter==='all'||(imp.filter==='new'?!t.dup:imp.filter==='doubt'?!!t.doubt&&!t.dup:!!t.dup);
function impGoLabel(){
  const s2=imp.txs.filter(t=>t.sel),ne=s2.filter(t=>t.kind==='exp'&&!t.upd).length,nu=s2.filter(t=>t.upd).length,ns=s2.filter(t=>t.sal).length,ni=s2.length-ne-nu-ns;
  const parts=[ne&&`${ne} ${ne===1?'spesa':'spese'}`,nu&&`${nu} ${nu===1?'modifica':'modifiche'}`,ns&&`${ns} ${ns===1?'stipendio':'stipendi'}`,ni&&`${ni} ${ni===1?'entrata':'entrate'}`].filter(Boolean);
  $('impGo').textContent=parts.length?'Importa '+parts.join(', ').replace(/, ([^,]*)$/,' e $1'):'Importa';
  $('impGo').disabled=!s2.length;
}
function renderImp(){
  const tx=imp.txs,nDup=tx.filter(t=>t.dup).length,nDoubt=tx.filter(t=>t.doubt&&!t.dup).length,grid=imp.mode==='grid';
  $('impTitle').textContent='Importa: '+imp.name;
  if(grid){
    const ex=tx.filter(t=>t.kind==='exp'),m=imp.months||[];
    $('impSummary').textContent=`Ho letto ${imp.sheets} ${imp.sheets===1?'foglio mensile':'fogli mensili'}${m.length?` (${ymLabel(m[0])}${m.length>1?' – '+ymLabel(m[m.length-1]):''})`:''}: ${ex.length} spese per ${euro(round2(ex.reduce((a,t)=>a+t.amount,0)))}${tx.some(t=>t.sal)?` e ${tx.filter(t=>t.sal).length} stipendi`:''}. Le note delle celle diventano la nota della spesa${nDup?` · ${nDup} già presenti o da controllare (non selezionate)`:''}.`
      +(imp.skipped.length?` Salto i fogli «${imp.skipped.join('», «')}»: non hanno i giorni in colonna (sono riepiloghi).`:'')+(imp.neg?` Salto ${imp.neg} importi negativi.`:'');
  }else $('impSummary').textContent=(tx.length
    ?`Trovati ${tx.length} movimenti${tx.length?` dal ${itDate(tx[tx.length-1].date)} al ${itDate(tx[0].date)}`:''}${nDup?` · ${nDup} già presenti o da controllare (non selezionati)`:''}. Controlla le categorie, poi premi Importa.`
    :'Non ho trovato movimenti: apri "Colonne del file" e indica quali colonne contengono data e importo.')
    +(imp.badD.length?` ⚠ ${imp.badD.length===1?'1 riga saltata':imp.badD.length+' righe saltate'}: la data non esiste (es. ${imp.badD[0]}). Se nel file c'è prima il mese e poi il giorno, anche le altre date sono sbagliate: scaricalo dalla banca con le date giorno/mese/anno.`:'');
  renderImpAsk();
  $('impMapBox').hidden=grid;
  if(!grid){
    const cols=(imp.rows[imp.map.head]||imp.rows[0]||[]).map((h,i)=>imp.map.head>=0?String(h||'Colonna '+(i+1)):'Colonna '+(i+1)+(h!==''?` (es. ${String(h).slice(0,18)})`:''));
    const opts=(k)=>`<option value="-1">—</option>`+cols.map((c,i)=>`<option value="${i}"${imp.map[k]===i?' selected':''}>${esc(c)}</option>`).join('');
    $('impCDate').innerHTML=opts('date');$('impCDesc').innerHTML=opts('desc');$('impCAmt').innerHTML=opts('amount');$('impCDeb').innerHTML=opts('debit');$('impCCred').innerHTML=opts('credit');
    $('impFlip').checked=imp.flip;
    const nm=i=>i>=0?cols[i]:'';
    $('impMapInfo').textContent='· '+[nm(imp.map.date),nm(imp.map.desc),nm(imp.map.amount)||[nm(imp.map.debit),nm(imp.map.credit)].filter(Boolean).join(' / ')].filter(Boolean).join(' · ');
  }
  const extra=Object.keys(imp.newCats).filter(n=>!state.cats.includes(n));
  const catOpts=(extra.length?`<optgroup label="Nuove categorie">${extra.map(n=>`<option>${esc(n)}</option>`).join('')}</optgroup>`:'')+catOptionsHtml();
  const show=tx.map((t,i)=>[t,i]).filter(([t])=>impPass(t));
  $('impList').innerHTML=show.length?show.slice(0,imp.limit).map(([t,i])=>{
    const sub=t.dup||t.doubt||(t.upd?'Aggiorna la spesa già importata':'')||(t.note&&t.desc!==t.note?t.desc:'');
    return`<div class="impRow${t.sel?'':' off'}" data-i="${i}">
    <input type="checkbox" data-sel${t.sel?' checked':''} aria-label="Importa ${esc(t.note||t.desc)}">
    <span class="d num">${itDate(t.date).slice(0,5)}<small class="muted" style="display:block;font-size:var(--fs-2)">${t.date.slice(0,4)}</small></span>
    <span class="ds"><b title="${esc(t.desc)}">${esc(t.note||t.desc)}</b>${t.tag?` <span class="tagPill">🏷 ${esc(t.tag)}</span>`:''}<small class="${t.dup?'dup':t.doubt?'doubt':''}" title="${esc(sub)}">${t.doubt&&!t.dup?'❓ ':''}${esc(sub)}</small></span>
    <b class="num ${t.kind==='inc'||t.amount<0?'pos':''}">${t.kind==='inc'||t.amount<0?'+':'−'}${euro(Math.abs(t.amount))}</b>
    ${t.kind==='exp'?`<select data-cat aria-label="Categoria">${catOpts.replace(`<option>${esc(t.cat)}</option>`,`<option selected>${esc(t.cat)}</option>`)}</select>`
      :`<span class="tag">${t.sal?'→ Stipendio del mese':'Entrata'}</span>`}
  </div>`}).join('')+(show.length>imp.limit?`<button class="ghost" id="impMore" style="width:100%;margin:var(--sp-2) 0">Mostra altri ${Math.min(300,show.length-imp.limit)} (ne restano ${show.length-imp.limit})</button>`:''):'<div class="empty">Nessun movimento da mostrare.</div>';
  impGoLabel();
  const db=document.querySelector('#impFilter [data-f="doubt"]');db.hidden=!nDoubt;db.textContent=`Da controllare (${nDoubt})`;
  if(imp.filter==='doubt'&&!nDoubt)imp.filter='all';
  document.querySelectorAll('#impFilter button').forEach(b=>b.classList.toggle('on',b.dataset.f===imp.filter));
}
// R4: file Excel creato da Budget Flow: anche il foglio «Stipendi» (Anno, Mese, Nome mese, Stipendio) torna nell'app. Prima si perdevano.
function bfSalaries(book){
  const sh=book.find(x=>x.name==='Stipendi'),h=sh?.rows[0]?.slice(0,4).map(nrm).join('|');
  if(h!=='anno|mese|nome mese|stipendio')return[];
  return sh.rows.slice(1).map(r=>({Y:+r[0],M:+r[1],v:typeof r[3]==='number'?round2(r[3]):parseBankNum(r[3])}))
    .filter(x=>Number.isInteger(x.Y)&&x.Y>=1990&&x.Y<=2100&&Number.isInteger(x.M)&&x.M>=1&&x.M<=12&&x.v>0&&x.v<=MAX_AMT);
}
const rebuildImp=()=>{if(imp.mode==='grid')buildGrid();else buildTxs();renderImp()};
async function startImport(file){
  if(!file)return;
  try{
    const book=(await readBook(file)).map(sh=>({...sh,rows:sh.rows.map(r=>(r||[]).map(x=>typeof x==='string'?x.trim():x))}));
    if(book.length===1&&book[0].delim===',')book[0].rows=commaAmounts(book[0].rows);
    Object.assign(imp,{book,ans:{},over:{},flip:false,filter:'all',name:file.name,limit:200,mode:'list',skipped:[],neg:0});
    if(book.some(sh=>gridHead(sh.rows))){imp.mode='grid';buildGrid();if(!imp.txs.length&&!imp.qs.length)imp.mode='list'}
    if(imp.mode==='list'){
      const rows=listRows(book);
      if(!rows.length||!rows.some(r=>r&&r.length))throw new Error('Il file è vuoto');
      Object.assign(imp,{rows,map:detectColumns(rows),salRows:bfSalaries(book)});
      if(imp.map.date<0)imp.map.head=-1;
      buildTxs();
      // Se quasi tutto risulta "entrata" la banca scrive le spese in positivo: inverto il segno
      if(imp.map.amount>=0&&imp.map.sign<0&&!imp.kindN&&imp.txs.length>=5&&imp.txs.filter(t=>t.kind==='inc').length/imp.txs.length>.85){imp.flip=true;buildTxs()}
      $('impMapBox').open=!imp.txs.length;
    }
    renderImp();$('impDlg').showModal();
  }catch(err){logError(err,'importazione');alert('Non sono riuscito a leggere il file.\n\n'+(err.message||err))}
}
function doImport(){
  const chosen=imp.txs.filter(t=>t.sel);if(!chosen.length)return;
  const added=[],salPrev={},updPrev=[],budPrev={b:{},g:{}},created=[],src=imp.mode==='grid'?'excel':'banca';let ne=0,ni=0,ns=0,nu=0;
  for(const[n,gid]of Object.entries(imp.newCats))if(!state.cats.includes(n)&&chosen.some(t=>t.kind==='exp'&&t.cat===n)){
    state.cats.push(n);stamp('cats',n);if(gid&&state.groups.some(g=>g.id===gid))setCatGroup(n,gid);created.push(n)}
  if(created.length)state.cats.sort((a,b)=>a.localeCompare(b,'it'));
  const have=new Set([...state.expenses,...state.incomes].map(e=>e.id));
  for(const t of chosen){
    if(t.upd){const e=state.expenses.find(x=>x.id===t.upd);if(e){const o={...e};e.amount=t.amount;if(t.note)e.note=t.note;e.u=nowFor(e);updPrev.push([o,{...e}]);nu++;continue}}
    let id=t.id;while(have.has(id))id=t.id+'_'+Math.random().toString(36).slice(2,6);have.add(id);
    if(t.kind==='exp'){const o={id,date:t.date,amount:t.amount,category:state.cats.includes(t.cat)?t.cat:(state.cats.includes('Altro')?'Altro':state.cats[0]),note:t.note,u:now(),src};if(t.tag)o.tag=t.tag;if(t.acc)o.acc=t.acc;state.expenses.push(o);added.push(id);ne++}
    // due stipendi nello stesso mese (es. tredicesima): il secondo si somma, non cancella il primo
    else if(t.sal&&(t.date.slice(0,7) in salPrev)){const k=t.date.slice(0,7);state.salary[k]=round2((state.salary[k]||0)+t.amount);stamp('salary',k);ns++}
    else if(t.sal&&(t.replace||!state.salary[t.date.slice(0,7)])){const k=t.date.slice(0,7);salPrev[k]=state.salary[k]||0;state.salary[k]=t.amount;stamp('salary',k);ns++}
    else if(!t.sal){const o={id,date:t.date,amount:t.amount,note:t.note,u:now(),src};if(t.tag)o.tag=t.tag;if(t.acc)o.acc=t.acc;state.incomes.push(o);added.push(id);ni++}
  }
  // budget del file
  if(imp.budPlan){
    const bc=Object.create(null),bg=Object.create(null);
    for(const b of imp.budPlan){const t=b.t;if(t.g)bg[t.g.id]=round2((bg[t.g.id]||0)+b.amount);else if(t.cat&&state.cats.includes(t.cat))bc[t.cat]=round2((bc[t.cat]||0)+b.amount)}
    for(const[c,v]of Object.entries(bc)){budPrev.b[c]=state.budgets[c];state.budgets[c]=v;stamp('budgets',c);markBud('c:'+c)}
    for(const[id,v]of Object.entries(bg)){const g=state.groups.find(x=>x.id===id);if(g){budPrev.g[id]=g.budget;g.budget=v;g.u=nowFor(g);markBud('g:'+id)}}
  }
  // ricordo le risposte: la prossima volta non chiedo di nuovo
  local.xlsMap=local.xlsMap||{};
  for(const q of imp.qs)if(q.kind==='cat'&&q.label){const a=ansOf(q.id);local.xlsMap[nrm(q.label)]=a.startsWith('new:')?'c:'+(state.cats.find(c=>sameCat(c,a.slice(4)))||a.slice(4)):a}
  if(imp.qs.some(q=>q.id==='ann'))local.xlsAnn=ansOf('ann');
  writeJSON(LOCAL_KEY,local);
  idxValid=false;learnIdx=null;save();$('impDlg').close();
  const post={s:{...state.salary},b:{...state.budgets},g:Object.fromEntries(state.groups.map(g=>[g.id,g.budget]))};
  const nb=Object.keys(budPrev.b).length+Object.keys(budPrev.g).length;
  const parts=[ne&&`${ne} ${ne===1?'spesa':'spese'}`,nu&&`${nu} ${nu===1?'spesa aggiornata':'spese aggiornate'}`,ni&&`${ni} ${ni===1?'entrata':'entrate'}`,ns&&`${ns} ${ns===1?'stipendio':'stipendi'}`,nb&&`${nb} budget`].filter(Boolean);
  toast('Importati: '+parts.join(', '),{label:'Annulla',fn:()=>{
    const del=new Set(added);for(const id of added){tombstone(id);impUndone.add(id)}
    local.impUndo=[...impUndone].slice(-IMP_UNDO_MAX);writeJSON(LOCAL_KEY,local);
    state.expenses=state.expenses.filter(e=>!del.has(e.id));state.incomes=state.incomes.filter(e=>!del.has(e.id));
    for(const[o,p]of updPrev){const e=state.expenses.find(x=>x.id===o.id);if(e)undoRec(e,o,p)}
    // 86: stipendi e budget tornano solo se hanno ancora la cifra del file: un valore cambiato altrove nel frattempo resta
    for(const[k,v]of Object.entries(salPrev)){if(state.salary[k]!==post.s[k])continue;if(v)state.salary[k]=v;else delete state.salary[k];stamp('salary',k)}
    for(const[c,v]of Object.entries(budPrev.b)){if(state.budgets[c]!==post.b[c])continue;if(v==null)delete state.budgets[c];else state.budgets[c]=v;stamp('budgets',c)}
    for(const[id,v]of Object.entries(budPrev.g)){const g=state.groups.find(x=>x.id===id);if(g&&g.budget===post.g[id]){g.budget=v||0;g.u=nowFor(g)}}
    const t=now();
    for(const n of created)if(!state.expenses.some(e=>e.category===n)&&!state.recurring.some(r=>r.category===n)){state.cats=state.cats.filter(c=>c!==n);state.tomb['cat:'+n]=t;if(state.catGroup[n]){delete state.catGroup[n];stamp('catGroup',n)}}
    idxValid=false;learnIdx=null;save();toast('Importazione annullata');
  }});
}
(()=>{
  const pick=()=>$('impFile').click();
  $('btnBank').addEventListener('click',pick);$('btnBank2').addEventListener('click',pick);
  $('impFile').addEventListener('change',ev=>{const f=ev.target.files[0];ev.target.value='';startImport(f)});
  const card=$('impCard');
  card.addEventListener('dragover',ev=>{ev.preventDefault();card.classList.add('drag')});
  card.addEventListener('dragleave',()=>card.classList.remove('drag'));
  card.addEventListener('drop',ev=>{ev.preventDefault();ev.stopPropagation();card.classList.remove('drag');startImport(ev.dataTransfer.files[0])});
  $('impList').addEventListener('change',ev=>{
    const row=ev.target.closest('.impRow');if(!row)return;const t=imp.txs[+row.dataset.i];
    if(ev.target.matches('[data-sel]')){t.sel=ev.target.checked;(imp.over[t.id]||(imp.over[t.id]={})).sel=t.sel;row.classList.toggle('off',!t.sel);impGoLabel();return}
    if(ev.target.matches('[data-cat]')){
      t.cat=ev.target.value;t.manual=true;(imp.over[t.id]||(imp.over[t.id]={})).cat=t.cat;
      if(t.doubt){t.doubt='';row.querySelector('small.doubt')?.remove()}
      // stessa categoria anche per gli altri movimenti dello stesso negozio non ancora toccati
      const k=words(t.note).slice(0,2).join(' ');let n=0;
      if(k)for(const o of imp.txs)if(o!==t&&o.kind==='exp'&&!o.manual&&words(o.note).slice(0,2).join(' ')===k){o.cat=t.cat;o.doubt='';(imp.over[o.id]||(imp.over[o.id]={})).cat=t.cat;n++}
      if(n){renderImp();toast(`Categoria applicata anche ad altri ${n} movimenti simili`)}
    }
  });
  $('impFilter').addEventListener('click',ev=>{const b=ev.target.closest('button');if(b){imp.filter=b.dataset.f;imp.limit=200;renderImp()}});
  $('impList').addEventListener('click',ev=>{if(ev.target.id==='impMore'){const top=$('impList').scrollTop;imp.limit+=300;renderImp();$('impList').scrollTop=top}});
  $('impAll').addEventListener('click',()=>{for(const t of imp.txs)if(impPass(t)){t.sel=true;(imp.over[t.id]||(imp.over[t.id]={})).sel=true}renderImp()});
  $('impNone').addEventListener('click',()=>{for(const t of imp.txs){t.sel=false;(imp.over[t.id]||(imp.over[t.id]={})).sel=false}renderImp()});
  // risposte alle domande
  const answer=(id,v)=>{imp.ans[id]=v;const top=$('impList').scrollTop;rebuildImp();$('impList').scrollTop=top};
  $('impAsk').addEventListener('change',ev=>{const el=ev.target.closest('[data-q]');if(el&&el.tagName!=='BUTTON')answer(el.dataset.q,el.value)});
  $('impAsk').addEventListener('click',ev=>{const b=ev.target.closest('button[data-q]');if(b)answer(b.dataset.q,b.dataset.v)});
  for(const[id,k]of[['impCDate','date'],['impCDesc','desc'],['impCAmt','amount'],['impCDeb','debit'],['impCCred','credit']])
    $(id).addEventListener('change',ev=>{imp.map[k]=+ev.target.value;if(k==='desc')imp.map.desc2=-1;if(imp.map.head<0&&k==='date')imp.map.head=-1;imp.over={};buildTxs();renderImp()});
  $('impFlip').addEventListener('change',ev=>{imp.flip=ev.target.checked;buildTxs();renderImp()});
  $('impCancel').addEventListener('click',()=>$('impDlg').close());
  $('impGo').addEventListener('click',doImport);
})();

// ---------- Obiettivi di risparmio ----------
const goalSaved=id=>round2(state.goalMoves.reduce((a,mv)=>mv.goal===id?a+mv.amount:a,0));
// quota al mese con la stessa regola del «quanto puoi spendere oggi»: i versamenti di questo mese contano per questo mese
function goalThisMonth(g){const k=todayStr().slice(0,7);return round2(state.goalMoves.reduce((a,mv)=>mv.goal===g.id&&mv.date.slice(0,7)===k?a+mv.amount:a,0))}
// quota mensile: se questo mese hai già versato la tua parte, il resto si divide sui mesi che restano
function goalPerMonth(g,rest,n){const tm=Math.max(0,goalThisMonth(g)),N=Math.max(1,n),per=Math.ceil((rest+tm)/N);return tm>=per&&N>1?Math.ceil(rest/(N-1)):per}
function goalInfo(g){
  const saved=goalSaved(g.id),rest=round2(g.target-saved),pct=Math.max(0,Math.min(100,saved/g.target*100));
  let plan='',done=rest<=0;
  if(done)plan='🎉 Obiettivo raggiunto!';
  else if(g.deadline){
    const[dy,dm]=g.deadline.split('-').map(Number),n=(dy-new Date().getFullYear())*12+(dm-(new Date().getMonth()+1))+1,per=goalPerMonth(g,rest,n),thisM=goalThisMonth(g);
    plan=n>0?`Mancano ${euro(rest)}: metti da parte circa ${euro(per)} al mese fino ${aMon(MONTHS[dm-1].toLowerCase()+' '+dy)}`+(thisM>0?` (questo mese hai già messo ${euro(thisM)})`:''):`La scadenza è passata: mancano ${euro(rest)}`;
  }else{
    const since=isoDate((n0=>new Date(n0.getFullYear(),n0.getMonth()-2,1))(new Date())),rate=state.goalMoves.filter(mv=>mv.goal===g.id&&mv.date>=since).reduce((a,mv)=>a+mv.amount,0)/3;
    plan=`Mancano ${euro(rest)}`+(rate>0?` · al ritmo degli ultimi mesi (${euro(rate)} al mese) ci arrivi in circa ${Math.ceil(rest/rate)} ${Math.ceil(rest/rate)===1?'mese':'mesi'}`:'');
  }
  return{saved,rest,pct,plan,done};
}
function renderGoals(){
  const gs=state.goals;
  $('goalList').innerHTML=gs.length?gs.map(g=>{
    const{saved,pct,plan:plan0,done,rest}=goalInfo(g),col=catColor(g.name),mv=state.goalMoves.filter(x=>x.goal===g.id).sort(byDateDesc),eta=done?null:goalEta(g);
    // B3-5: senza scadenza la riga 🗓️ dice già ritmo e mese d'arrivo: la frase sopra resta «Mancano X» (prima ripeteva lo stesso ritmo in mesi)
    const plan=!done&&!g.deadline&&eta&&eta.rate>0?`Mancano ${euro(rest)}`:plan0;
    return`<div class="goal">
      <div class="gTop">${avatar(g.name,col)}<div class="gName"><b>${esc(g.name)}</b><span class="muted num">${euro(saved)} di ${euro(g.target)}${g.deadline?' · entro '+MONTHS[+g.deadline.slice(5)-1].toLowerCase()+' '+g.deadline.slice(0,4):''}</span></div><b class="num gPct ${done?'pos':''}">${Math.floor(pct)}%</b></div>
      <div class="gBar" role="progressbar" aria-valuenow="${Math.round(pct)}" aria-valuemin="0" aria-valuemax="100" aria-label="${esc(g.name)}"><i style="width:${pct.toFixed(1)}%;background:${done?'var(--pos)':col}"></i></div>
      <p class="muted gPlan${done?' done':''}">${esc(plan)}</p>${(et=>et&&et.txt?`<p class="gEta${et.late?' late':''}">🗓️ ${esc(et.txt)}</p>`:'')(eta)}${(adv=>adv?`<p class="gAdv">${esc(adv)}</p>`:'')(goalAdvice(g,{rest:g.target-saved,done}))}
      <div class="row"><button class="small primary" data-gadd="${g.id}" aria-label="Versa in ${esc(g.name)}">＋ Versa</button><button class="small" data-gsub="${g.id}"${saved>0?'':' disabled'} aria-label="Preleva da ${esc(g.name)}">− Preleva</button><span class="spacer"></span><button class="small ghost" data-gedit="${g.id}" aria-label="Modifica ${esc(g.name)}">Modifica</button><button class="small ghost del" data-gdel="${g.id}" aria-label="Elimina ${esc(g.name)}">Elimina</button></div>
      ${mv.length?`<details><summary>Movimenti (${mv.length})</summary>${mv.map(x=>`<div class="gm"><span class="muted num">${itDate(x.date)}</span><span>${esc(x.note||(x.amount>0?'Versamento':'Prelievo'))}</span><b class="num ${x.amount<0?'neg':'pos'}">${x.amount>0?'+':'−'}${euro(Math.abs(x.amount))}</b><button class="ghost small" data-gmdel="${x.id}" aria-label="Elimina movimento">✕</button></div>`).join('')}</details>`:''}
    </div>`}).join('')
    :'<div class="empty">Nessun obiettivo per ora. Premi <b>Nuovo obiettivo</b>: ad esempio “Vacanza”, “Auto nuova” o “Fondo emergenze”.</div>';
}
function renderDashGoals(){
  const gs=state.goals;$('dashGoals').hidden=!gs.length;if(!gs.length)return;
  $('dashGoalList').innerHTML=gs.map(g=>{const{saved,pct,done}=goalInfo(g);return`<div class="dashGoal"><span>${esc(g.name)}</span><span class="muted num">${euro(saved)} / ${euro(g.target)} · <b class="${done?'pos':''}">${Math.floor(pct)}%</b></span>
    <div class="gBar"><i style="width:${pct.toFixed(1)}%;background:${done?'var(--pos)':catColor(g.name)}"></i></div></div>`}).join('');
}
(()=>{
  let editing=null,moveGoal=null,moveSign=1;
  const openGoal=g=>{
    editing=g?g.id:null;$('goalTitle').textContent=g?'Modifica obiettivo':'Nuovo obiettivo';
    $('gName').value=g?.name||'';$('gTarget').value=g?numIn(g.target):'';$('gDeadline').value=g?.deadline||'';$('gInit').value='';$('gInitWrap').hidden=!!g;
    $('goalDlg').showModal();focusSoon('gName',50);
  };
  $('btnNewGoal').addEventListener('click',()=>openGoal(null));
  $('gCancel').addEventListener('click',()=>$('goalDlg').close());
  $('goalForm').addEventListener('submit',ev=>{
    const name=$('gName').value.replace(/\s+/g,' ').trim(),target=parseNum($('gTarget').value),dl=$('gDeadline').value,init=parseNum($('gInit').value);
    if(!name){ev.preventDefault();return invalid($('gName'),'Scrivi un nome per l’obiettivo')}
    if(!(target>0)){ev.preventDefault();return invalid($('gTarget'),'Inserisci quanto ti serve')}
    if($('gInit').value.trim()&&!(init>=0)){ev.preventDefault();return invalid($('gInit'),'Importo non valido')}
    if(editing){const g=state.goals.find(x=>x.id===editing);if(g)Object.assign(g,{name,target,deadline:YM_RE.test(dl)?dl:'',u:nowFor(g)})}
    else{const id=newId();state.goals.push({id,name,target,deadline:YM_RE.test(dl)?dl:'',u:now()});
      if(init>0)state.goalMoves.push({id:newId(),goal:id,date:todayStr(),amount:init,note:'Già messo da parte',u:now()})}
    save();toast(editing?'Obiettivo aggiornato':'Obiettivo creato');
  });
  const openMove=(id,sign)=>{
    const g=state.goals.find(x=>x.id===id);if(!g)return;moveGoal=id;moveSign=sign;
    $('gMoveTitle').textContent=(sign>0?'Versa in “':'Preleva da “')+g.name+'”';
    const{saved,rest}=goalInfo(g);
    $('gMoveInfo').textContent=sign>0?`Messo da parte: ${euro(saved)}${rest>0?` · mancano ${euro(rest)}`:''}`:`Disponibile: ${euro(saved)}`;
    $('gmAmount').value='';$('gmDate').value=todayStr();$('gmNote').value='';$('gMoveDlg').showModal();focusSoon('gmAmount',50);
  };
  $('gmCancel').addEventListener('click',()=>$('gMoveDlg').close());
  $('gMoveForm').addEventListener('submit',ev=>{
    const a=parseNum($('gmAmount').value),date=$('gmDate').value;
    if(!(a>0)){ev.preventDefault();return invalid($('gmAmount'),'Inserisci un importo valido')}
    if(!DATE_RE.test(date)){ev.preventDefault();return invalid($('gmDate'),'Data non valida')}
    if(moveSign<0&&a>goalSaved(moveGoal)+.004){ev.preventDefault();return invalid($('gmAmount'),'Non puoi prelevare più di quanto hai messo da parte')}
    const g=state.goals.find(x=>x.id===moveGoal),was=g?goalInfo(g).done:false;
    state.goalMoves.push({id:newId(),goal:moveGoal,date,amount:round2(a*moveSign),note:$('gmNote').value.trim(),u:now()});
    save();
    toast(moveSign>0?(g&&!was&&goalInfo(g).done?`🎉 Complimenti! Hai raggiunto “${g.name}”`:`Versati ${euro(a)}`):`Prelevati ${euro(a)}`);
  });
  document.addEventListener('click',ev=>{
    const b=ev.target.closest('[data-gadd],[data-gsub],[data-gedit],[data-gdel],[data-gmdel]');if(!b)return;
    if(b.dataset.gadd)openMove(b.dataset.gadd,1);
    else if(b.dataset.gsub)openMove(b.dataset.gsub,-1);
    else if(b.dataset.gedit)openGoal(state.goals.find(x=>x.id===b.dataset.gedit));
    else if(b.dataset.gdel){
      const g=state.goals.find(x=>x.id===b.dataset.gdel);if(!g)return;
      if(!confirm(`Eliminare l'obiettivo “${g.name}” e il suo storico?`))return;
      for(const mv of state.goalMoves)if(mv.goal===g.id)tombstone(mv.id,mv);
      state.goalMoves=state.goalMoves.filter(mv=>mv.goal!==g.id);state.goals=state.goals.filter(x=>x!==g);tombstone(g.id,g);save();toast('Obiettivo eliminato');
    }else if(b.dataset.gmdel){
      const i=state.goalMoves.findIndex(x=>x.id===b.dataset.gmdel);if(i<0||!confirm('Eliminare questo movimento?'))return;
      tombstone(state.goalMoves[i].id,state.goalMoves[i]);state.goalMoves.splice(i,1);save();
    }
  });
  $('dashGoalsGo').addEventListener('click',()=>{show('budget');setTimeout(()=>$('goalsCard').scrollIntoView({block:'start',behavior:SMOOTH()}),50)});
})();

// ---------- Grafici ----------
let gPer='m';
const gF=n=>+n.toFixed(1);
const gK=v=>{const a=Math.abs(v);return (v<0?'−':'')+(a>=1000?(a/1000).toFixed(a>=10000?0:1).replace('.',',')+'k':a>=10?Math.round(a):String(+a.toFixed(2)).replace('.',','))};
// massimo dell'asse = 4 tacche «tonde» (prima 50 → 12,5 / 37,5 scritte «13» e «38»; 5.000 → «1,3k» e «3,8k»)
function gNice(v){if(v<=0)return 1;const s=v/4,p=10**Math.floor(Math.log10(s)),n=s/p;return[1,1.5,2,2.5,3,4,5,6,8,10].find(k=>n<=k+1e-9)*p*4}
function gBar(x,base,w,h,r=4){ // h>0 verso l'alto, h<0 verso il basso; angoli arrotondati solo all'estremità
  const s=h<0?-1:1,a=Math.abs(h);if(a<.5)return'';r=Math.min(r,a,w/2);const t=base-s*a;
  return`M${gF(x)},${gF(base)}V${gF(t+s*r)}Q${gF(x)},${gF(t)} ${gF(x+r)},${gF(t)}H${gF(x+w-r)}Q${gF(x+w)},${gF(t)} ${gF(x+w)},${gF(t+s*r)}V${gF(base)}Z`}
const gTipAttr=(title,rows)=>` data-tip="${esc(JSON.stringify([title,rows]))}"`;
function gPeriod(){
  const t=new Date(),list=(Y,M,n)=>{const out=[];for(let k=n-1;k>=0;k--){const d=new Date(Y,M-1-k,1);out.push([d.getFullYear(),d.getMonth()+1])}return out};
  if(gPer==='y')return{label:String(year),months:list(year,12,12),trend:list(year,12,12),prevMonths:list(year-1,12,12),unit:'anno'};
  if(gPer==='12'){const Y=t.getFullYear(),M=t.getMonth()+1;return{label:'Ultimi 12 mesi',months:list(Y,M,12),trend:list(Y,M,12),prevMonths:list(Y-1,M,12),unit:'12 mesi'}}
  const pv=new Date(y,m-2,1);
  return{label:cap(new Date(y,m-1,1).toLocaleDateString('it-IT',{month:'long',year:'numeric'})),months:[[y,m]],trend:list(y,m,12),prevMonths:[[pv.getFullYear(),pv.getMonth()+1]],unit:'mese'};
}
const gInc=(Y,M)=>round2(Number(state.salary[ym(Y,M)]||0)+sum(incMonth(Y,M)));
const gStep=gw=>Math.max(1,Math.ceil((gPer==='y'?30:50)/gw));
const gMon=(Y,M)=>MONTHS[M-1].slice(0,3)+(gPer!=='y'?" '"+String(Y).slice(2):'');
const gKey=()=>hasGroups()&&!local.gDetail?bucketOf:(c=>c);
function renderGraphs(){
  gMeasure();
  const P=gPeriod();
  // G72 (scelta dell'utente): anche qui il titolo apre il selettore: «Mese» → mesi e anni (senza giorno), «Anno» → elenco degli anni.
  // «Ultimi 12 mesi» finisce sempre oggi (niente frecce): resta testo semplice
  {const gl=$('gLabel');if(gPer==='12'){if(gl.querySelector('.mpBtn')||gl.textContent!==P.label)gl.textContent=P.label}
    else{if(!gl.querySelector('.mpBtn'))gl.innerHTML=MP_BTN;const b=gl.querySelector('.mpBtn');b.id='mpGraf';setMonthTitle(gl,P.label,gPer==='y'?'y':'mnd')}}
  document.querySelectorAll('#gPeriod button').forEach(b=>{const on=b.dataset.p===gPer;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
  $('gPrev').hidden=$('gNext').hidden=gPer==='12';
  const{exps,cats,spent}=gCtx(P),inc=round2(P.months.reduce((s2,[Y,M])=>s2+gInc(Y,M),0)), saved=round2(inc-spent);
  $('gMode').hidden=!hasGroups();document.querySelectorAll('#gMode button').forEach(b=>b.classList.toggle('on',b.dataset.gm===(local.gDetail?'detail':'macro')));
  const top=Object.entries(cats).sort((a,b)=>b[1]-a[1])[0];
  const today=todayStr();
  const days=P.months.reduce((n,[Y,M])=>{const k=ym(Y,M),dim=new Date(Y,M,0).getDate();return n+(k<today.slice(0,7)?dim:k===today.slice(0,7)?+today.slice(8):0)},0);
  // fino a oggi: le spese con data futura non entrano né nella media né nel confronto
  const curK=today.slice(0,7),dToday=+today.slice(8),spentToDate=sum(exps.filter(e=>e.date<=today));
  // confronto sullo stesso periodo: se il periodo arriva a oggi, il mese corrispondente prima si ferma allo stesso giorno
  let prevSpent=0;P.months.forEach(([Y,M],i)=>{const k=ym(Y,M),pm=P.prevMonths[i];if(!pm||k>curK)return;
    const arr=expMonth(pm[0],pm[1]);prevSpent+=k===curK?sum(arr.filter(e=>+e.date.slice(8)<=dToday)):sum(arr)});
  prevSpent=round2(prevSpent);
  const d=prevSpent&&spentToDate?(spentToDate-prevSpent)/prevSpent*100:null;
  $('gKpis').innerHTML=[
    ['Speso',euro(spent),''],
    ['Entrate',inc?euro(inc):'—',inc?'pos':''],
    [inc?`Risparmiato (${pct1(saved/inc*100)})`:'Risparmiato',inc?euro(saved):'—',inc?(saved<0?'neg':'pos'):''],
    ['Media al giorno',days?euro(spentToDate/days):'—',''],
    [gPer==='m'?'Rispetto al mese prima':'Rispetto all’anno prima',d==null?'—':(d>0?'+':'')+d.toFixed(0)+'%',d==null?'':d>0?'neg':'pos'],
    ['Categoria principale',top&&anaShow(top[1])?esc(top[0]):'—','']
  ].map(([a,b,c])=>`<div><span>${a}</span><b class="num ${c}" title="${b}">${b}</b></div>`).join('');
  const safe=(fn,n)=>{try{fn(P,cats,spent)}catch(err){logError(err,'grafico '+n)}};
  // i grafici chiusi non si disegnano: si disegnano quando li apri (toggleFold)
  const F=gFolded(),sk=(fn,n,k)=>{if(!F.has(k))safe(fn,n)};
  safe(gStory,'riassunto');sk(gDonut,'categorie','donut');sk(gCum,'accumulata','cum');sk(gIO,'entrate e spese','io');sk(gSave,'risparmio','save');sk(gWeek,'settimana','week');sk(gStack,'categorie per mese','stack');sk(renderStores,'negozi','shops');
  gWc=null;
}
// spese del periodo raggruppate come nei grafici: serve anche per disegnare un solo grafico quando lo apri
function gCtx(P=gPeriod()){
  const exps=P.months.flatMap(([Y,M])=>expMonth(Y,M)),bk=gKey(),cats=Object.create(null);
  for(const e of exps){const k=bk(e.category);cats[k]=(cats[k]||0)+e.amount}
  return{P,exps,cats,spent:sum(exps)};
}
const G_DRAW={donut:gDonut,cum:gCum,io:gIO,save:gSave,week:gWeek,stack:gStack,shops:renderStores};
// Grafici di Analisi che si possono chiudere: all'inizio restano aperti i principali, gli altri si aprono con un tocco (scelta ricordata)
const G_FOLD_DEF=['save','week','stack'];
const gFolded=()=>new Set(Array.isArray(local.gFold)?local.gFold:G_FOLD_DEF);
function setupFolds(){
  for(const c of document.querySelectorAll('[data-fold]')){
    c.classList.add('foldCard');
    if(!c.querySelector(':scope>.foldBtn')){const b=document.createElement('button');b.type='button';b.className='foldBtn ghost';c.prepend(b)}
  }
  applyFolds();
}
function applyFolds(){
  const F=gFolded();
  for(const c of document.querySelectorAll('[data-fold]')){
    const f=F.has(c.dataset.fold),b=c.querySelector(':scope>.foldBtn'),t=(c.querySelector('h3')?.textContent||'grafico').trim();
    c.classList.toggle('folded',f);
    if(b){b.setAttribute('aria-expanded',String(!f));b.setAttribute('aria-label',(f?'Apri ':'Chiudi ')+(c.dataset.fold==='shops'?'l’elenco «':'il grafico «')+t+'»');b.title=f?'Apri':'Chiudi';b.textContent=f?'▾':'▴'}
  }
}
function toggleFold(c){
  const F=gFolded(),k=c.dataset.fold,opening=F.has(k);
  if(opening)F.delete(k);else F.add(k);
  local.gFold=[...F];writeJSON(LOCAL_KEY,local);applyFolds();
  if(opening&&curTab==='graf'){
    const fn=G_DRAW[k];if(!fn){renderGraphs();return}
    gMeasure();try{const{P,cats,spent}=gCtx();fn(P,cats,spent)}catch(err){logError(err,'grafico '+k)}
    gWc=null;
  }
}
document.addEventListener('click',ev=>{
  if(document.body.classList.contains('arrange'))return;
  const b=ev.target.closest('.foldBtn'),h=!b&&ev.target.closest('.foldCard>h3,.foldCard>.cardHead>h3'),c=(b||h)?.closest('.foldCard');
  if(c)toggleFold(c);
});
// larghezze dei grafici lette tutte insieme prima di disegnare: una sola misura invece di una per grafico
let gWc=null;
const gW=id=>{const v=gWc?.get(id);if(v)return v;const w=Math.max(260,Math.round($(id).clientWidth||640));gWc?.set(id,w);return w};
let gWk=null;   // ultima misura valida: evita di forzare l'impaginazione a ogni apertura di Analisi
/* La chiave non legge misure della pagina (leggerle costringe il browser a impaginare tutto, ~20 ms su un telefono lento):
   larghezza finestra, zoom, modalità «sistema» e riquadri chiusi bastano a dire se le misure sono ancora quelle.
   I riquadri chiusi non bloccano più la memoria (prima con un grafico chiuso si rimisurava sempre). */
function gMeasure(){const fo=[...gFolded()].sort().join(','),k=innerWidth+'|'+innerHeight+'|'+lpref('scale')+'|'+document.body.classList.contains('arrange')+'|'+fo;if(gWk&&gWk.k===k){gWc=new Map(gWk.m);return}
  gWc=new Map();let real=true;for(const id of ['gStoryFig','gCum','gIO','gSave','gStack','gWeek']){const el=$(id);if(!el)continue;const cw=el.clientWidth;if(!cw&&!el.closest('.folded'))real=false;gWc.set(id,Math.max(260,Math.round(cw||(el.parentNode&&el.parentNode.clientWidth-40)||640)))}
  if(real)gWk={k,m:new Map(gWc)}}
const gEmpty=(id,t)=>{$(id).innerHTML=`<div class="empty">${t}</div>`;gTable(id,null)};
/* I numeri di ogni grafico anche in tabella, sotto il grafico: si leggono da tastiera e con il lettore di schermo.
   rows: [[etichetta, mese YYYY-MM o null, ...valori]] — un mese diventa un pulsante che apre quel mese nella Home */
function gTable(id,head,rows){
  const ch=$(id);if(!ch)return;let d=ch.nextElementSibling?.classList.contains('gData')?ch.nextElementSibling:null;
  if(!head){if(d)d.hidden=true;return}
  if(!d){d=document.createElement('details');d.className='gData';d.innerHTML='<summary>Vedi i numeri in tabella</summary><div class="tableWrap"></div>';ch.after(d)}
  d.hidden=false;const tid=id+'Tbl';ch.querySelector('svg')?.setAttribute('aria-describedby',tid);
  const cell=v=>typeof v==='number'?`<td class="num">${euro(v)}</td>`:`<td>${esc(String(v??''))}</td>`;
  const html=`<table id="${tid}" class="num"><thead><tr>${head.map(h=>`<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(([lb,k,...v])=>`<tr><th scope="row">${k?`<button type="button" class="linkBtn" data-gmonth="${k}">${esc(lb)}</button>`:esc(lb)}</th>${v.map(cell).join('')}</tr>`).join('')}</tbody></table>`;
  if(d.open)d.lastElementChild.innerHTML=html;else{d.dataset.pending=1;d._html=html}
}
document.addEventListener('toggle',ev=>{const d=ev.target;if(d.classList?.contains('gData')&&d.open&&d._html){d.lastElementChild.innerHTML=d._html;d._html=null}},true);
document.addEventListener('click',ev=>{const b=ev.target.closest('[data-gmonth]');if(b){setSel(b.dataset.gmonth+'-01');show('dash')}});
function gDonut(P,cats,spent){
  const ent=Object.entries(cats).filter(e=>e[1]>0).sort((a,b)=>b[1]-a[1]);
  if(!ent.length){gEmpty('gDonut','Nessuna spesa in questo periodo.');$('gDonutLeg').innerHTML='';return}
  // con 8 voci si mostrano tutte (prima l'ottava finiva in «Altre (1)»); «Altre» a righe oblique: non si confonde con un gruppo grigio
  const lim=ent.length>8?7:8,rows=ent.slice(0,lim).map(([c,v])=>({c,v,col:bucketColor(c)}));
  if(ent.length>lim)rows.push({c:`Altre (${ent.length-lim})`,v:ent.slice(lim).reduce((s2,e)=>s2+e[1],0),col:'var(--faint)',fill:'url(#pOther)',other:1});
  const R=100,r=64,cx=110,cy=110,tot=rows.reduce((s2,x)=>s2+x.v,0);let a0=-Math.PI/2,svg='';
  const pt=(a,rad)=>`${gF(cx+rad*Math.cos(a))},${gF(cy+rad*Math.sin(a))}`;
  rows.forEach((x,i)=>{
    const frac=x.v/tot,a1=a0+frac*2*Math.PI,big=frac>.5?1:0,tip=gTipAttr(x.c,[[x.col,euro(x.v)+' · '+pct1(frac*100)]]);
    svg+=frac>=.9999?`<circle class="dseg" data-i="${i}" cx="${cx}" cy="${cy}" r="${(R+r)/2}" fill="none" stroke="${x.fill||x.col}" stroke-width="${R-r}"${tip}/>`
      :`<path class="dseg" data-i="${i}" fill="${x.fill||x.col}" d="M${pt(a0,R)}A${R},${R} 0 ${big} 1 ${pt(a1,R)}L${pt(a1,r)}A${r},${r} 0 ${big} 0 ${pt(a0,r)}Z"${tip}/>`;
    a0=a1;
  });
  svg+=`<text class="ctr1" x="${cx}" y="${cy-6}" text-anchor="middle">Totale</text><text class="ctr2" x="${cx}" y="${cy+16}" text-anchor="middle">${esc(euro(spent))}</text>`;
  $('gDonut').innerHTML=`<svg viewBox="0 0 220 220" role="img" aria-label="Spese per categoria">${svg}</svg>`;
  $('gDonutLeg').innerHTML=rows.map((x,i)=>`<div class="r" data-i="${i}"><i${x.other?' class="swOther"':` style="background:${x.col}"`}></i><span>${esc(x.c)}</span><b class="num">${euro(x.v)}</b><em class="num">${pct1(x.v/tot*100)}</em></div>`).join('');
}
function gLine(id,W,H,L,series,n,xl,tipFor,ref){
  const top=10,bottom=22,max=gNice(Math.max(1,ref?.v||0,...series.flatMap(s2=>s2.v.filter(v=>v!=null)))),ph=H-top-bottom,sx=(W-L-8)/Math.max(n-1,1);
  const X=i=>L+i*sx,Yv=v=>top+ph*(1-v/max);let svg='';
  for(let i=0;i<=4;i++){const v=max*i/4,yy=gF(Yv(v));svg+=`<line class="grid${i?'':' zero'}" x1="${L}" x2="${W}" y1="${yy}" y2="${yy}"/><text x="${L-6}" y="${yy+4}" text-anchor="end">${gK(v)}</text>`}
  if(ref){const yy=gF(Yv(ref.v));svg+=`<line class="ref" x1="${L}" x2="${W}" y1="${yy}" y2="${yy}"/><text x="${W-2}" y="${yy-5}" text-anchor="end" style="fill:var(--pos)">${esc(ref.label)}</text>`}
  for(let i=0;i<n;i++)if(xl(i))svg+=`<text x="${gF(X(i))}" y="${H-5}" text-anchor="middle">${xl(i)}</text>`;
  for(const s2 of series){
    const pts=s2.v.map((v,i)=>v==null?null:`${gF(X(i))},${gF(Yv(v))}`).filter(Boolean);
    if(pts.length)svg+=`<polyline class="ln ${s2.cls||''}" style="stroke:${s2.col}" points="${pts.join(' ')}"/>`;
    if(!s2.cls){const li=s2.v.map(v=>v!=null).lastIndexOf(true);if(li>=0)svg+=`<circle class="dot" cx="${gF(X(li))}" cy="${gF(Yv(s2.v[li]))}" r="4.5" fill="${s2.col}"/>`}
  }
  for(let i=0;i<n;i++)svg+=`<rect class="hit" x="${gF(X(i)-sx/2)}" y="${top}" width="${gF(Math.max(sx,6))}" height="${ph}"${tipFor(i)}/>`;
  $(id).innerHTML=`<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc($(id).closest('.card')?.querySelector('h3,h4')?.textContent?.trim()||'Grafico')}">${svg}</svg>`;
}
function gCum(P){
  const W=gW('gCum'),H=220,today=todayStr();
  if(gPer==='m'){
    const dim=new Date(y,m,0).getDate(),[pY,pM]=P.prevMonths[0],pdim=new Date(pY,pM,0).getDate(),k=ym();
    let a=0,b=0;const cur=[],prev=[];
    for(let d=1;d<=dim;d++){const date=`${k}-${pad(d)}`;a+=dayTotal(date);cur.push(date<=today?round2(a):null);b+=d<=pdim?dayTotal(`${ym(pY,pM)}-${pad(d)}`):0;prev.push(round2(b))}
    $('gCumTitle').textContent='Spesa accumulata giorno per giorno';
    if(!a&&!b){gEmpty('gCum','Nessuna spesa in questo mese e nel precedente.');$('gCumLeg').innerHTML='';return}
    const inc=gInc(y,m);
    gLine('gCum',W,H,40,[{v:prev,col:'var(--muted)',cls:'prev'},{v:cur,col:'var(--accent)'}],dim,i=>(i===0||(i+1)%5===0)?i+1:'',
      i=>gTipAttr(`${i+1} ${MONTHS[m-1]}`,[...(cur[i]!=null?[['var(--accent)','Questo mese: '+euro(cur[i])]]:[]),['var(--muted)',MONTHS[pM-1]+': '+euro(prev[i])]]),inc?{v:inc,label:'Entrate '+euro(inc)}:null);
    $('gCumLeg').innerHTML=`<span><i style="background:var(--accent)"></i>${MONTHS[m-1]}</span><span><i style="background:var(--muted)"></i>${MONTHS[pM-1]} (mese prima)</span>`+(inc?'<span><i style="background:var(--pos)"></i>Entrate del mese</span>':'');
  }else{
    let a=0,b=0;const cur=[],prev=[];
    P.months.forEach(([Y,M],i)=>{a+=totalMonth(Y,M);cur.push(ym(Y,M)<=today.slice(0,7)?round2(a):null);const[pY,pM]=P.prevMonths[i];b+=totalMonth(pY,pM);prev.push(round2(b))});
    $('gCumTitle').textContent='Spesa accumulata mese per mese';
    if(!a&&!b){gEmpty('gCum','Nessuna spesa in questo periodo.');$('gCumLeg').innerHTML='';return}
    gLine('gCum',W,H,44,[{v:prev,col:'var(--muted)',cls:'prev'},{v:cur,col:'var(--accent)'}],12,i=>(11-i)%gStep((W-44)/12)?'':MONTHS[P.months[i][1]-1].slice(0,3),
      i=>gTipAttr(`Fino a ${MONTHS[P.months[i][1]-1].toLowerCase()} ${P.months[i][0]}`,[...(cur[i]!=null?[['var(--accent)','Speso: '+euro(cur[i])]]:[]),['var(--muted)','Anno prima: '+euro(prev[i])]]));
    $('gCumLeg').innerHTML=`<span><i style="background:var(--accent)"></i>${esc(P.label)}</span><span><i style="background:var(--muted)"></i>Stesso periodo dell'anno prima</span>`;
  }
}
// Barre mensili: un solo asse in euro
// ---- medie al mese nei grafici: solo i mesi già finiti (il mese in corso e quelli futuri falserebbero il conto)
function gAvgOf(P,fn,okFn){
  const T0=new Date(),curK=ym(T0.getFullYear(),T0.getMonth()+1);   // il mese di oggi, non quello sullo schermo
  let t=0,n=0;
  for(const[Y,M]of P.trend){if(ym(Y,M)>=curK)continue;const v=fn(Y,M);if(okFn?okFn(Y,M):v>0){t+=v;n++}}
  return n?{v:round2(t/n),n,skip:P.trend.some(([Y,M])=>ym(Y,M)===curK)}:null;
}
function gAvgSvg(avs,Yv,L,W){   // linea tratteggiata con un bordo del colore del fondo, così si vede anche sopra le barre
  return avs.map(a=>{const yy=gF(Yv(a.v));return`<line class="avgHalo" x1="${L}" x2="${W}" y1="${yy}" y2="${yy}"/><line class="avgLine ${a.cls||''}" x1="${L}" x2="${W}" y1="${yy}" y2="${yy}"/>`}).join('');
}
function gAvgLeg(id,items){
  const box=$(id);if(!box)return;const it=items.filter(Boolean);box.hidden=!it.length;if(!it.length){box.innerHTML='';return}
  const n=it[0].n,skip=it[0].skip;
  box.innerHTML=it.map(a=>`<span><i class="lgAvg ${a.cls}"></i>${a.label} <b class="num${a.v<0?' neg':''}">${euro(a.v)}</b> al mese</span>`).join('')
    +`<span class="gAvgN">${it.every(a=>a.n===n)?`media di ${n} ${n===1?'mese':'mesi'}`:it.map(a=>`${a.label.replace(/^Media /,'')} su ${a.n} ${a.n===1?'mese':'mesi'}`).join(', ')}${skip?', mese in corso escluso':''}</span>`;
}
function gBars(id,P,H,valsFn,cols,tipFn,opts={}){
  try{if(opts.names)gTable(id,['Mese',...opts.names],P.trend.map(([Y,M])=>[`${MONTHS[M-1]} ${Y}`,ym(Y,M),...valsFn(Y,M)]))}catch(err){logError(err,'tabella grafico')}
  const W=gW(id),L=44,top=10,bottom=22,n=P.trend.length,vals=P.trend.map(([Y,M])=>valsFn(Y,M));
  const avs=(opts.avg||[]).filter(a=>a&&a.v!=null),all=[...vals.flat(),...avs.map(a=>a.v)],hi=gNice(Math.max(0,...all)),lo=Math.min(0,...all)<0?-gNice(-Math.min(...all)):0;
  if(!all.some(v=>v)){gEmpty(id,opts.empty||'Nessun dato in questo periodo.');return}
  const ph=H-top-bottom,Yv=v=>top+ph*(hi-v)/(hi-lo),gw=(W-L)/n,k=vals[0].length,bw=Math.max(3,Math.min(26,(gw*.72-(k-1)*2)/k));
  let svg='';const ticks=[];for(const v of(lo<0?[0,lo,hi,lo/2,hi/2]:[0,hi,hi/2,hi/4,hi*3/4]))if(!ticks.some(t=>Math.abs(Yv(t)-Yv(v))<13))ticks.push(v);   // niente etichette sovrapposte
  for(const v of ticks){const yy=gF(Yv(v));svg+=`<line class="grid${v===0?' zero':''}" x1="${L}" x2="${W}" y1="${yy}" y2="${yy}"/><text x="${L-6}" y="${yy+4}" text-anchor="end">${gK(v)}</text>`}
  const curK=gPer==='m'?ym():'';
  P.trend.forEach(([Y,M],i)=>{
    const x0=L+i*gw+(gw-(bw*k+(k-1)*2))/2;
    vals[i].forEach((v,j)=>{const c=typeof cols==='function'?cols(v,j):cols[j];svg+=`<path fill="${c}" d="${gBar(x0+j*(bw+2),Yv(0),bw,Yv(0)-Yv(v))}"/>`});
    if((n-1-i)%gStep(gw)===0)svg+=`<text x="${gF(L+i*gw+gw/2)}" y="${H-5}" text-anchor="middle"${ym(Y,M)===curK?' class="lbl"':''}>${gMon(Y,M)}</text>`;
    svg+=`<rect class="hit" data-goto="${ym(Y,M)}" x="${gF(L+i*gw)}" y="${top}" width="${gF(gw)}" height="${ph}"${tipFn(Y,M,vals[i])}/>`;
  });
  svg+=gAvgSvg(avs,Yv,L,W);
  $(id).innerHTML=`<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc($(id).closest('.card')?.querySelector('h3,h4')?.textContent?.trim()||'Grafico')}">${svg}</svg>`;
}
function gIO(P){
  $('gIOTitle').textContent=gPer==='m'?'Entrate e spese negli ultimi 12 mesi':'Entrate e spese per mese';
  const ai=gAvgOf(P,gInc),ae=gAvgOf(P,(Y,M)=>totalMonth(Y,M));
  gAvgLeg('gIOAvg',[ai&&{...ai,label:'Media entrate',cls:'inc'},ae&&{...ae,label:'Media spese',cls:'exp'}]);
  gBars('gIO',P,220,(Y,M)=>[gInc(Y,M),totalMonth(Y,M)],['var(--pos)','var(--accent)'],
    (Y,M,v)=>gTipAttr(`${MONTHS[M-1]} ${Y}`,[['var(--pos)','Entrate: '+euro(v[0])],['var(--accent)','Spese: '+euro(v[1])],...(v[0]?[['transparent','Rimasto: '+euro(v[0]-v[1])]]:[])]),{avg:[ai&&{...ai,cls:'inc'},ae&&{...ae,cls:'exp'}],names:['Entrate','Spese']});
}
function gSave(P){
  const sa=gAvgOf(P,(Y,M)=>gInc(Y,M)-totalMonth(Y,M),(Y,M)=>gInc(Y,M)>0);   // solo i mesi con entrate
  gAvgLeg('gSaveAvg',[sa&&{...sa,label:'Media',cls:''}]);
  gBars('gSave',P,190,(Y,M)=>{const i=gInc(Y,M);return[i?round2(i-totalMonth(Y,M)):0]},v=>v[0]<0||v<0?'var(--neg)':'var(--pos)',
    (Y,M,v)=>gTipAttr(`${MONTHS[M-1]} ${Y}`,[[v[0]<0?'var(--neg)':'var(--pos)',gInc(Y,M)?(v[0]<0?'Speso oltre le entrate: ':'Risparmiato: ')+euro(Math.abs(v[0])):'Nessuna entrata inserita']]),{empty:'Inserisci lo stipendio o le entrate per vedere il risparmio.',avg:[sa],names:['Risparmio']});
}
function gStack(P){
  const id='gStack',W=gW(id),H=240,L=44,top=10,bottom=22,n=P.trend.length;
  const bk=gKey(),tot=Object.create(null);for(const[Y,M]of P.trend)for(const e of expMonth(Y,M)){const k=bk(e.category);tot[k]=(tot[k]||0)+e.amount}
  // B2: in legenda e in tabella solo le voci con spese nel periodo (totale > 0); una voce a 0 € o in negativo per un rimborso non compare
  const pos=Object.entries(tot).filter(e=>anaShow(e[1])),nT=pos.length,topC=pos.sort((a,b)=>b[1]-a[1]).slice(0,nT===6?6:5).map(e=>e[0]);   // 6 voci: tutte, niente «Altre» con una sola
  if(!topC.length){gEmpty(id,'Nessuna spesa in questo periodo.');$('gStackLeg').innerHTML='';gAvgLeg('gStackAvg',[]);return}
  const data=P.trend.map(([Y,M])=>{const o=Object.create(null);for(const e of expMonth(Y,M)){const k=bk(e.category),c=topC.includes(k)?k:'__altre';o[c]=(o[c]||0)+e.amount}return o});
  const keys=[...topC,...(data.some(o=>anaShow(o.__altre||0))?['__altre']:[])],col=c=>c==='__altre'?'var(--faint)':bucketColor(c),fil=c=>c==='__altre'?'url(#pOther)':col(c),nm=c=>c==='__altre'?'Altre':c;
  const sa=gAvgOf(P,(Y,M)=>totalMonth(Y,M));gAvgLeg('gStackAvg',[sa&&{...sa,label:'Media spese',cls:''}]);
  gTable(id,['Mese',...keys.map(nm)],P.trend.map(([Y,M],i)=>[`${MONTHS[M-1]} ${Y}`,ym(Y,M),...keys.map(k=>round2(data[i][k]||0))]));
  const hi=gNice(Math.max(sa?sa.v:0,...data.map(o=>Object.values(o).reduce((a,b)=>a+b,0)))),ph=H-top-bottom,Yv=v=>top+ph*(1-v/hi),gw=(W-L)/n,bw=Math.max(6,Math.min(34,gw*.6));
  let svg='';for(let i=0;i<=4;i++){const v=hi*i/4,yy=gF(Yv(v));svg+=`<line class="grid${i?'':' zero'}" x1="${L}" x2="${W}" y1="${yy}" y2="${yy}"/><text x="${L-6}" y="${yy+4}" text-anchor="end">${gK(v)}</text>`}
  const curK=gPer==='m'?ym():'';
  P.trend.forEach(([Y,M],i)=>{
    const x=L+i*gw+(gw-bw)/2;let acc=0;const present=keys.filter(c=>data[i][c]>0);
    present.forEach((c,j)=>{const v=data[i][c],y1=Yv(acc),y2=Yv(acc+v),last=j===present.length-1,h=Math.max(y1-y2-(last?0:2),1);
      svg+=last?`<path fill="${fil(c)}" d="${gBar(x,y1,bw,h)}"/>`:`<rect fill="${fil(c)}" x="${gF(x)}" y="${gF(y1-h)}" width="${gF(bw)}" height="${gF(h)}"/>`;acc+=v});
    if((n-1-i)%gStep(gw)===0)svg+=`<text x="${gF(L+i*gw+gw/2)}" y="${H-5}" text-anchor="middle"${ym(Y,M)===curK?' class="lbl"':''}>${gMon(Y,M)}</text>`;
    svg+=`<rect class="hit" data-goto="${ym(Y,M)}" x="${gF(L+i*gw)}" y="${top}" width="${gF(gw)}" height="${ph}"${gTipAttr(`${MONTHS[M-1]} ${Y} · ${euro(acc)}`,[...present].reverse().map(c=>[col(c),nm(c)+': '+euro(data[i][c])]))}/>`;
  });
  if(sa)svg+=gAvgSvg([sa],Yv,L,W);
  $(id).innerHTML=`<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Spese per categoria mese per mese">${svg}</svg>`;
  $('gStackLeg').innerHTML=keys.map(c=>`<span><i${c==='__altre'?' class="swOther"':` style="background:${col(c)}"`}></i>${esc(nm(c))}</span>`).join('');
}
// giorno della prima spesa registrata: i giorni prima non contano nella media (l'app non c'era ancora)
function gWeekFirst(){const k=hrGen;if(gWeekFirst.k!==k){gWeekFirst.k=k;let f='9999';for(const e of state.expenses)if(e.date<f)f=e.date;gWeekFirst.v=f}return gWeekFirst.v}
function gWeek(P){
  const id='gWeek',W=gW(id),H=190,L=44,top=10,bottom=22,today=todayStr(),tot=[0,0,0,0,0,0,0],cnt=[0,0,0,0,0,0,0];
  for(const[Y,M]of P.months){const dim=new Date(Y,M,0).getDate();for(let d=1;d<=dim;d++){const date=`${ym(Y,M)}-${pad(d)}`;if(date>today)break;if(date<gWeekFirst())continue;const w=(new Date(Y,M-1,d).getDay()+6)%7;cnt[w]++;tot[w]+=byDate.get(date)?.items.filter(e=>!isFixedExp(e)).reduce((s2,e)=>s2+e.amount,0)||0}}
  const avg=tot.map((t,i)=>cnt[i]?round2(t/cnt[i]):0);
  if(!avg.some(v=>v)){gEmpty(id,'Nessuna spesa variabile in questo periodo.');return}
  const hi=gNice(Math.max(...avg)),ph=H-top-bottom,Yv=v=>top+ph*(1-v/hi),gw=(W-L)/7,bw=Math.min(40,gw*.6),mx=avg.indexOf(Math.max(...avg));
  const DN=['Lun','Mar','Mer','Gio','Ven','Sab','Dom'],DL=['lunedì','martedì','mercoledì','giovedì','venerdì','sabato','domenica'];
  gTable(id,['Giorno','Spesa media'],avg.map((v,i)=>[cap(DL[i]),null,v]));
  let svg='';for(let i=0;i<=4;i++){const v=hi*i/4,yy=gF(Yv(v));svg+=`<line class="grid${i?'':' zero'}" x1="${L}" x2="${W}" y1="${yy}" y2="${yy}"/><text x="${L-6}" y="${yy+4}" text-anchor="end">${gK(v)}</text>`}
  avg.forEach((v,i)=>{const x=L+i*gw+(gw-bw)/2;
    svg+=`<path fill="var(--accent)" opacity="${i===mx?1:.55}" d="${gBar(x,Yv(0),bw,Yv(0)-Yv(v))}"/><text x="${gF(L+i*gw+gw/2)}" y="${H-5}" text-anchor="middle"${i===mx?' class="lbl"':''}>${DN[i]}</text>`;
    svg+=`<rect class="hit" x="${gF(L+i*gw)}" y="${top}" width="${gF(gw)}" height="${ph}"${gTipAttr(cap(DL[i]),[['var(--accent)','Media: '+euro(v)],['transparent',`su ${cnt[i]} ${cnt[i]===1?'giorno':'giorni'} (escluse le spese fisse)`]])}/>`});
  $(id).innerHTML=`<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Spesa media per giorno della settimana">${svg}</svg>`;
}
// Tooltip comune: passaggio del mouse sul PC, tocco sul telefono
(()=>{
  const tip=$('gTip'),sec=$('graf');let pinned=null;
  const showTip=(el,ev)=>{
    let d;try{d=JSON.parse(el.dataset.tip)}catch{return}
    tip.innerHTML=`<b>${esc(d[0])}</b>`+d[1].map(([c,t])=>`<div><i style="background:${c}"></i>${esc(t)}</div>`).join('');
    tip.hidden=false;const w=tip.offsetWidth,h=tip.offsetHeight;
    let x=ev.clientX+14,yy=ev.clientY-h-12;if(x+w>innerWidth-8)x=ev.clientX-w-14;if(x<8)x=8;if(yy<8)yy=ev.clientY+18;
    tip.style.left=x+'px';tip.style.top=yy+'px';
    sec.querySelectorAll('.hit.on').forEach(h2=>h2.classList.remove('on'));if(el.classList.contains('hit'))el.classList.add('on');
    const i=el.dataset.i;sec.querySelectorAll('.gLeg .r').forEach(r=>r.classList.toggle('on',r.dataset.i===i));
  };
  const hide=()=>{tip.hidden=true;pinned=null;sec.querySelectorAll('.hit.on,.gLeg .r.on').forEach(h2=>h2.classList.remove('on'))};
  sec.addEventListener('pointermove',ev=>{if(ev.pointerType!=='mouse')return;const el=ev.target.closest('[data-tip]');if(el)showTip(el,ev);else hide()});
  sec.addEventListener('pointerleave',()=>{if(!pinned)hide()});
  sec.addEventListener('click',ev=>{
    const el=ev.target.closest('[data-tip]');
    if(el&&el.dataset.goto&&(pinned===el||(ev.pointerType||'mouse')==='mouse')){hide();setSel(el.dataset.goto+'-01');show('dash');return}
    if(el){pinned=el;showTip(el,ev)}else hide();
  });
  document.addEventListener('pointerdown',ev=>{if(!sec.contains(ev.target))hide()});
  addEventListener('scroll',()=>{if(!tip.hidden)hide()},{passive:true});
  $('gMode').addEventListener('click',ev=>{const b=ev.target.closest('[data-gm]');if(!b)return;if(b.dataset.gm==='detail')local.gDetail=1;else delete local.gDetail;writeJSON(LOCAL_KEY,local);hide();renderGraphs()});
  $('gPeriod').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;gPer=b.dataset.p;local.gPer=gPer;writeJSON(LOCAL_KEY,local);hide();renderGraphs()});
  const nav=dl=>{hide();if(gPer==='y'){year+=dl;renderGraphs()}else goMonth(dl)};
  $('gPrev').addEventListener('click',()=>nav(-1));$('gNext').addEventListener('click',()=>nav(1));
  // solo se cambia la LARGHEZZA: la barra degli indirizzi o la tastiera che compaiono cambiano solo l'altezza
  let rt,rw=innerWidth;addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(()=>{if(innerWidth===rw)return;rw=innerWidth;if(curTab==='graf'&&state)try{renderGraphs()}catch(err){logError(err,'grafici')}},150)});
  document.addEventListener('click',ev=>{const b=ev.target.closest('[data-goto-tab]');if(b)show(b.dataset.gotoTab)});
})();

// ================================================================
// CONTI E CONTANTI · CHI DEVE A CHI · ETICHETTE (EVENTI) · CONFRONTO ANNUALE · SCORCIATOIE E CONDIVISIONE
// ================================================================
const ACC_EMOJI=['🏦','💳','💶','🐷','📱','💼','🏠','✈️','🪙','💰'];
const sortedAccs=()=>[...state.accounts].sort((a,b)=>a.order-b.order||a.name.localeCompare(b.name,'it'));
const accOf=id=>id?state.accounts.find(a=>a.id===id)||null:null;
const accLabel=a=>(a.icon?a.icon+' ':'')+a.name;
// Saldo: saldo iniziale + tutto quello che è passato dal conto dalla data di partenza fino a oggi
function accBalance(a,upto=todayStr()){
  if(upto<a.since)return 0;   // prima di aprirlo il conto non esisteva
  const ok=d=>d>=a.since&&d<=upto;let b=a.initial;
  for(const e of state.incomes)if(e.acc===a.id&&ok(e.date))b+=e.amount;
  for(const e of state.expenses)if(e.acc===a.id&&ok(e.date))b-=e.amount;
  for(const t of state.transfers){if(!ok(t.date))continue;if(t.to===a.id)b+=t.amount;if(t.from===a.id)b-=t.amount}
  for(const d of state.debts){
    if(d.acc===a.id&&ok(d.date))b+=d.dir==='me'?d.amount:-d.amount;            // prestato (−) o ricevuto in prestito (+)
    if(d.settled&&d.settleAcc===a.id&&ok(d.settled))b+=d.dir==='me'?-d.amount:d.amount; // restituito
  }
  return round2(b);
}
const accOptions=(sel,none)=>(none?`<option value="">${esc(none)}</option>`:'')+sortedAccs().map(a=>`<option value="${esc(a.id)}"${a.id===sel?' selected':''}>${esc(accLabel(a))}</option>`).join('');
function defaultAcc(){const a=accOf(local.lastAcc);return a?a.id:sortedAccs()[0]?.id||''}

// --- Aggiunta rapida: conto, etichetta, divisione ---
let splitPaid='me';
function renderAddMore(){
  const has=state.accounts.length>0,inc=addKind==='inc';
  $('aAccWrap').hidden=!has;
  if(has){const cur=$('aAcc').value||defaultAcc();$('aAcc').innerHTML=accOptions(accOf(cur)?cur:defaultAcc(),'Nessun conto');$('aAccLbl').textContent=inc?'Ricevuto su':'Pagato con'}
  $('aSplitBtn').hidden=inc;if(inc){$('aSplitRow').hidden=true;$('aSplitBtn').setAttribute('aria-expanded','false')}
  const tag=local.curTag||'';if(tag&&document.activeElement!==$('aTag')){$('aTag').value=tag;$('aTagRow').hidden=false;$('aTagBtn').setAttribute('aria-expanded','true')}
  $('aTagBtn').textContent=tag?'🏷 '+tag:'🏷 Etichetta';
  // suggerimenti: etichette e persone usate di recente
  const tags=new Map();for(const e of state.expenses)if(e.tag){const k=e.tag.toLowerCase();if(!tags.has(k)||tags.get(k).d<e.date)tags.set(k,{t:e.tag,d:e.date})}
  $('tagsDl').innerHTML=[...tags.values()].sort((a,b)=>b.d.localeCompare(a.d)).slice(0,30).map(x=>`<option value="${esc(x.t)}">`).join('');
  $('peopleDl').innerHTML=[...new Set(state.debts.map(d=>d.person))].slice(0,40).map(p=>`<option value="${esc(p)}">`).join('');
}
function setSplitPaid(v){splitPaid=v;$('aPaidMe').classList.toggle('on',v==='me');$('aPaidThem').classList.toggle('on',v==='them');
  $('aPaidMe').setAttribute('aria-pressed',v==='me');$('aPaidThem').setAttribute('aria-pressed',v==='them');
  $('aSplitHint').textContent=v==='me'?'Scrivi l’importo totale che hai pagato: come spesa tua conto solo la tua parte, il resto te lo deve l’altra persona.'
    :'Scrivi l’importo totale pagato dall’altra persona: come spesa tua conto la tua parte, che devi restituire. Se ha pagato tutto per te (es. ti ha comprato il biglietto), scrivi 0 come sua parte.'}
// Applicata da addQuickInner prima di salvare: restituisce il debito da creare (o un errore)
function quickExtras(e,kind){
  const acc=$('aAccWrap').hidden?'':$('aAcc').value;
  if(acc){e.acc=acc;local.lastAcc=acc}
  const tag=$('aTag').value.replace(/\s+/g,' ').trim().slice(0,30);if(tag)e.tag=tag;
  if(kind!=='expenses'||$('aSplitRow').hidden)return{};
  const person=$('aPerson').value.replace(/\s+/g,' ').trim().slice(0,30);if(!person)return{};
  const total=e.amount,their=$('aTheir').value.trim()?parseNum($('aTheir').value):round2(total/2);
  // «Ha pagato l'altro» con sua parte 0: ha pagato tutto per te (es. ti ha comprato il biglietto) e glielo devi restituire tutto
  if(!(their>=0)||their>total)return{err:()=>invalid($('aTheir'),'La sua parte deve essere tra 0 e il totale')};
  if(splitPaid==='them'&&their>=total)return{err:()=>invalid($('aTheir'),'Se la sua parte è tutto il totale non c’è niente da dividere: la spesa non è tua')};
  if(splitPaid==='me'&&!(their>0))return{err:()=>invalid($('aTheir'),'Con «Ho pagato io» la sua parte deve essere più di 0. Se ha pagato l’altra persona per te, scegli «Ha pagato l’altro» e lascia 0')};
  if(splitPaid==='me'&&their>=total)return{err:()=>invalid($('aTheir'),'Se hai pagato tutto per l’altra persona non è una spesa tua: registralo come prestito in «Chi deve a chi»')};
  const mine=round2(total-their);
  e.amount=mine;e.split={person,total,paid:splitPaid};
  if(splitPaid==='them')delete e.acc;
  const debt={id:newId(),date:e.date,person,amount:splitPaid==='me'?their:mine,dir:splitPaid==='me'?'they':'me',note:e.note||e.category,acc:splitPaid==='me'?(e.acc||''):'',exp:e.id,settled:'',settleAcc:'',u:now()};
  return{debt,msg:splitPaid==='me'?` · ${person} ti deve ${euro(their)}`:` · devi ${euro(mine)} a ${person}`};
}
function resetSplit(){$('aPerson').value='';$('aTheir').value='';$('aSplitRow').hidden=true;$('aSplitBtn').setAttribute('aria-expanded','false');setSplitPaid('me')}

// --- Dashboard ---
function renderAccCard(){
  const L2=sortedAccs();$('accCard').hidden=!L2.length;if(!L2.length)return;
  const bals=L2.map(a=>[a,accBalance(a)]),tot=round2(bals.reduce((s,[,b])=>s+b,0));
  $('accGrid').innerHTML=bals.map(([a,b])=>`<div class="accTile"><span class="nm">${esc(accLabel(a))}</span><b class="num ${b<0?'neg':''}">${euro(b)}</b></div>`).join('')
    +(L2.length>1?`<div class="accTile total"><span class="nm">Totale</span><b class="num ${tot<0?'neg':''}">${euro(tot)}</b></div>`:'');
  let nw=null;try{nw=netWorthSeries()}catch(err){logError(err,'andamento conti')}
  $('accTrend').hidden=!nw;if(nw)$('accTrend').innerHTML=netWorthHtml(nw);
}
// Andamento del totale sui conti: saldo a fine di ogni mese degli ultimi 12 mesi (oggi per il mese in corso), in un solo passaggio sui dati
let nwMemo=null;
function netWorthSeries(){
  const td=todayStr(),key=hrGen+'|'+td+'|'+idxN;if(nwMemo&&nwMemo.k===key)return nwMemo.v;
  const A=new Map(state.accounts.map(a=>[a.id,a])),t=new Date(),Y=t.getFullYear(),M=t.getMonth()+1,ends=[];
  for(let k=11;k>=1;k--)ends.push(isoDate(new Date(Y,M-k,0)));ends.push(td);
  const P=ends.length,dl=new Float64Array(P);
  const put=(id,date,v)=>{const a=A.get(id);if(!a||date<a.since||date>td)return;let i=0;while(ends[i]<date)i++;dl[i]+=v};
  for(const e of state.incomes)if(e.acc)put(e.acc,e.date,e.amount);
  for(const e of state.expenses)if(e.acc)put(e.acc,e.date,-e.amount);
  for(const x of state.transfers){put(x.to,x.date,x.amount);put(x.from,x.date,-x.amount)}
  for(const d of state.debts){if(d.acc)put(d.acc,d.date,d.dir==='me'?d.amount:-d.amount);if(d.settled&&d.settleAcc)put(d.settleAcc,d.settled,d.dir==='me'?-d.amount:d.amount)}
  const first=[...A.values()].reduce((m,a)=>a.since<m?a.since:m,'9999');
  // il saldo iniziale di un conto conta dal giorno in cui l'hai aperto, non prima
  for(const a of A.values())if(a.initial)put(a.id,a.since,a.initial);
  let run=0;const pts=[];
  for(let i=0;i<P;i++){run+=dl[i];if(ends[i]>=first)pts.push({d:ends[i],v:round2(run)})}
  const v=pts.length>=3?pts:null;nwMemo={k:key,v};return v;
}
function netWorthHtml(pts){
  const W=300,H=56,vs=pts.map(p=>p.v),lo=Math.min(...vs),hi=Math.max(...vs),r=hi-lo||1;
  const xy=pts.map((p,i)=>[(i/(pts.length-1)*W).toFixed(1),(H-4-(p.v-lo)/r*(H-8)).toFixed(1)]);
  const line=xy.map((q,i)=>(i?'L':'M')+q.join(' ')).join(''),diff=round2(vs[vs.length-1]-vs[0]),up=diff>=0;
  const ml=d=>MONTHS[+d.slice(5,7)-1].slice(0,3).toLowerCase()+' '+d.slice(2,4);
  return`<div class="nwHead"><span class="muted">Totale sui conti negli ultimi ${pts.length} mesi</span><b class="num ${up?'pos':'neg'}">${up?'+':'−'}${euro(Math.abs(diff))}</b></div>
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Totale sui conti: ${euro(vs[0])} a fine ${ml(pts[0].d)}, ${euro(vs[vs.length-1])} oggi"><path d="${line}L${W} ${H}L0 ${H}Z" class="nwArea ${up?'':'down'}"/><path d="${line}" class="nwLine ${up?'':'down'}" vector-effect="non-scaling-stroke"/></svg>
    <div class="nwFoot muted"><span>fine ${ml(pts[0].d)} · ${euro(vs[0])}</span><span>oggi · ${euro(vs[vs.length-1])}</span></div>`;
}
function debtSummary(){
  const by=new Map();
  for(const d of state.debts){if(d.settled)continue;const k=d.person.toLowerCase();const x=by.get(k)||{person:d.person,net:0,items:[]};x.net=round2(x.net+(d.dir==='they'?d.amount:-d.amount));x.items.push(d);by.set(k,x)}
  return[...by.values()].sort((a,b)=>Math.abs(b.net)-Math.abs(a.net));
}
const debtText=x=>x.net>0?`· ti deve <b class="num pos">${euro(x.net)}</b>`:x.net<0?`· devi <b class="num neg">${euro(-x.net)}</b>`:'· siete pari';
function renderDebtCard(){
  const L2=debtSummary();$('debtCard').hidden=!L2.length;if(!L2.length)return;
  $('debtList').innerHTML=L2.map(x=>`<details class="debtPerson"><summary>${avatar(x.person,catColor(x.person))}<span class="grow"><b>${esc(x.person)}</b> ${debtText(x)}<span class="muted">${x.items.length} ${x.items.length===1?'voce':'voci'} · tocca per i dettagli</span></span><button class="small" data-settle="${x.items.map(d=>d.id).join(',')}">Saldato</button></summary>
    ${x.items.sort(byDateDesc).map(d=>`<div class="debtRow"><span class="grow">${esc(d.note||(d.dir==='they'?'Prestito':'Debito'))}<span class="muted">${itDate(d.date)} · ${d.dir==='they'?'ti deve':'devi'}</span></span><b class="num">${euro(d.amount)}</b><button class="small ghost" data-settle="${d.id}">Saldato</button><button class="small ghost" data-debt-del="${d.id}" aria-label="Elimina">✕</button></div>`).join('')}</details>`).join('');
}
// ---------- Salute delle finanze (punteggio da 0 a 100) ----------
const clamp01=x=>Math.max(0,Math.min(1,x));
const mesiTxt=n=>{const r=Math.round(n*10)/10;return`${String(r).replace('.',',')} ${r===1?'mese':'mesi'}`};
function healthScore(){
  // i testi contengono importi: la memoria vale per il giorno e per la modalità «importi nascosti»
  ensureIdx();const td=todayStr()+(privOn?'|p':'');
  if(healthMemo&&healthMemo.day===td)return healthMemo.v;
  const t=new Date(),Y=t.getFullYear(),M=t.getMonth()+1,prev=[];
  for(let k=1;k<=3;k++){const dd=new Date(Y,M-1-k,1),py=dd.getFullYear(),pm=dd.getMonth()+1;if(expMonth(py,pm).length)prev.push([py,pm])}
  let v;
  if(!prev.length)v={wait:true};
  else{
    const N=prev.length,inc=prev.reduce((a,[py,pm])=>a+gInc(py,pm),0)/N,sp=prev.reduce((a,[py,pm])=>a+totalMonth(py,pm),0)/N;
    if(inc<=0)v={noInc:true};
    else{
      const parts=[];
      // 1) quanto si risparmia (ideale: almeno il 20% delle entrate)
      const rate=(inc-sp)/inc;
      parts.push({k:'save',name:'Quanto risparmi',max:30,pts:30*clamp01(rate/.2),
        txt:rate<0?`Spendi più di quanto entra: ${euro(sp-inc)} al mese in media`:`Metti da parte ${ilPct(pct1(rate*100))} delle entrate (${euro(inc-sp)} al mese) · ideale almeno il 20%`,
        good:'risparmi bene',bad:rate<0?'spendi più di quanto entra':'risparmi poco',
        tip:`Per arrivare al 20% servirebbero circa <b>${euro(Math.max(0,inc*.2-(inc-sp)))} di spese in meno al mese</b>. In «Da guardare», nella Home, trovi dove tagliare.`});
      // 2) peso delle spese fisse (ideale: meno del 50% delle entrate)
      const fixed=prev.reduce((a,[py,pm])=>a+sum(expMonth(py,pm).filter(isFixedExp)),0)/N,share=fixed/inc;
      parts.push({k:'fixed',name:'Spese fisse',max:15,pts:15*clamp01((.8-share)/.3),
        txt:`${pct1(share*100)} delle entrate (${euro(fixed)} al mese) · ideale meno del 50%`,
        good:'le spese fisse sono sotto controllo',bad:'le spese fisse pesano molto',
        tip:'Le spese fisse pesano molto: rivedi abbonamenti e tariffe di luce, gas, telefono e assicurazione. Ogni euro risparmiato lì vale per tutti i mesi.'});
      // 3) riserva per gli imprevisti: saldo dei conti + quanto messo negli obiettivi (ideale: 3 mesi di spese)
      const known=state.accounts.length>0||state.goals.length>0;
      const reserve=state.accounts.reduce((a,x)=>a+Math.max(0,accBalance(x)),0)+state.goals.reduce((a,g)=>a+Math.max(0,goalSaved(g.id)),0),months=sp>0?reserve/sp:3;
      parts.push({k:'res',name:'Riserva per gli imprevisti',max:20,pts:known?20*clamp01(months/3):null,
        txt:known?`I tuoi soldi da parte (${euro(reserve)}) coprono ${mesiTxt(months)} di spese · ideale almeno 3 mesi`:'Non calcolata: aggiungi i tuoi conti (Dati) o un obiettivo «Fondo emergenze»',
        good:'hai una buona riserva',bad:`la riserva copre solo ${mesiTxt(months)}`,
        tip:`Per avere 3 mesi di riserva ti mancano circa <b>${euro(Math.max(0,3*sp-reserve))}</b>: crea un obiettivo «Fondo emergenze» e versa un po' ogni mese.`});
      // 4) budget rispettati nei mesi scorsi
      const bl=[...activeBudgets().map(([c,b])=>({id:'c:'+c,cs:new Set([c]),b})),...state.groups.filter(g=>g.budget>0).map(g=>({id:'g:'+g.id,cs:new Set(groupCats(g.id)),b:g.budget}))];   // 86: budget di quel mese, con il riporto, come nel riepilogo
      let ok=0,tot=0;for(const[py,pm]of prev){const a=expMonth(py,pm);for(const x of bl){tot++;if(a.reduce((s,e)=>x.cs.has(e.category)?s+e.amount:s,0)<=effB(x.id,x.b,py,pm)+.005)ok++}}
      parts.push({k:'bud',name:'Budget rispettati',max:20,pts:tot?20*ok/tot:null,
        txt:tot?`${ok} su ${tot} negli ultimi ${N===1?'mese':N+' mesi'}`:'Non calcolato: imposta un budget per le categorie principali (scheda Piani)',
        good:'rispetti i budget',bad:'superi spesso i budget',
        tip:'Alcuni budget vengono superati spesso: nella scheda Piani controlla quali, poi rendili più realistici o riduci quelle spese.'});
      // 5) debiti da restituire
      const owe=debtSummary().reduce((a,x)=>x.net<0?a-x.net:a,0);
      parts.push({k:'debt',name:'Debiti',max:15,pts:15*(1-clamp01(owe/(inc*.5))),
        txt:owe>0?`Devi ${euro(owe)} ad altre persone`:'Nessun debito da restituire',
        good:'non hai debiti',bad:`hai ${euro(owe)} di debiti`,tip:'Restituire i debiti aperti («Chi deve a chi») fa salire il punteggio.'});
      const kn=parts.filter(p=>p.pts!=null),score=Math.round(kn.reduce((a,p)=>a+p.pts,0)/kn.reduce((a,p)=>a+p.max,0)*100);
      const byR=[...kn].sort((a,b)=>a.pts/a.max-b.pts/b.max),weak=byR[0],best=kn.reduce((x,p)=>p.pts/p.max>x.pts/x.max+1e-9?p:x);
      v={score,N,parts,weak:weak.max-weak.pts>=3?weak:null,best:best.pts/best.max>=.8?best:null};
    }
  }
  healthMemo={day:td,v};return v;
}
function renderHealth(){
  const card=$('healthCard');card.hidden=!state.expenses.length;if(card.hidden)return;
  const h=healthScore();
  if(h.wait||h.noInc){$('hsWhen').textContent='';
    $('hsBody').innerHTML=`<p class="muted">${h.wait?'Il punteggio appare dopo il primo mese completo con spese ed entrate.':'Per calcolare il punteggio servono le entrate dei mesi scorsi: inserisci lo stipendio o le altre entrate.'}</p>`;return}
  const{score}=h,col=score>=80?'var(--pos)':score>=60?'var(--accent)':score>=40?'var(--warn)':'var(--neg)';
  const lbl=score>=80?'Ottima':score>=60?'Buona':score>=40?'Discreta':'Da migliorare';
  const sent=`${score}/100: ${h.best?h.best.good:''}${h.best&&h.weak&&h.weak.pts/h.weak.max<.6?', ma ':''}${h.weak&&h.weak.pts/h.weak.max<.6?h.weak.bad:''}${!h.best&&!(h.weak&&h.weak.pts/h.weak.max<.6)?'va abbastanza bene, ma si può migliorare':''}.`;
  $('hsWhen').textContent=`ultimi ${h.N===1?'mese':h.N+' mesi'}`;
  $('hsBody').innerHTML=`<div class="hsTop"><div class="hsRing" style="--p:${score};--c:${col}" role="img" aria-label="Punteggio ${score} su 100"><b class="num">${score}<small>su 100</small></b></div>
    <div class="hsTxt"><b style="color:${col}">${lbl}</b><span>${esc(cap(sent))}</span></div></div>
    <div class="hsRows">${h.parts.map(p=>{const r=p.pts==null?null:p.pts/p.max;return`<div class="hsRow"><span>${p.name}</span><b class="num">${r==null?'—':`${Math.round(p.pts)}/${p.max}`}</b>
      ${r==null?'':`<span class="bar"><i style="width:${(r*100).toFixed(0)}%;background:${r>=.8?'var(--pos)':r>=.5?'var(--warn)':'var(--neg)'}"></i></span>`}<span class="muted">${p.txt}</span></div>`}).join('')}</div>
    ${h.weak?`<p class="hsTip">💡 ${h.weak.tip}</p>`:''}`;
}
// ---------- Sfida: giorni senza spese extra ----------
const NEED_RX=/\bspesa\b|supermerc|aliment|farmac|salute|medic|dottor|visit[ae]|ospedal|dentist|bollett|\bluce\b|\bgas\b|\bacqua\b|carburant|benzin|diesel|gasolio|trasport|treno|\bbus\b|autobus|metro|mutu|affitt|condomin|assicur|tass[ae]|impost|scuol|asilo|\brata|prestit|finanziam|telefon|internet|veterinar/i;
function needSet(){
  const p=state.prefs.needCats;
  return new Set(Array.isArray(p)?p:state.cats.filter(c=>NEED_RX.test(c+' '+(grpOf(c)?.name||''))));
}
function noSpendStats(){
  ensureIdx();const td=todayStr(),goal=state.prefs.nsGoal||3,key=td+'|'+goal+'|'+JSON.stringify(state.prefs.needCats||null);
  if(nsMemo&&nsMemo.key===key)return nsMemo.v;
  const need=needSet(),t=new Date();
  let fm=td.slice(0,7);for(const k of monthExp.keys())if(k<fm)fm=k;
  let first=td;for(const e of monthExp.get(fm)||[])if(e.date<first)first=e.date;
  const days=[],dates=[];   // days[0]=oggi, days[1]=ieri…: quanto speso in spese extra quel giorno
  for(let i=0;i<366;i++){const ds=isoDate(new Date(t.getFullYear(),t.getMonth(),t.getDate()-i));if(ds<first)break;dates.push(ds);
    const x=byDate.get(ds);let v=0;if(x)for(const e of x.items)if(e.amount>0&&!need.has(e.category)&&!isFixedExp(e))v+=e.amount;days.push(round2(v))}
  let streak=0;while(streak<days.length&&!days[streak])streak++;
  let best=0,run=0;for(const v of days){run=v?0:run+1;if(run>best)best=run}
  const dow=(t.getDay()+6)%7,week=[];for(let j=0;j<7;j++){const i=dow-j;week.push(i<0?{fut:true}:i<days.length?{v:days[i],today:i===0}:{none:true})}
  const wk=week.filter(x=>x.v===0).length;
  let wStreak=0;for(let w=1;w<=52;w++){const a=dow+1+7*(w-1),b=dow+7*w;if(b>=days.length)break;let z=0;for(let i=a;i<=b;i++)if(!days[i])z++;if(z>=goal)wStreak++;else break}
  const mon=td.slice(0,7);let monClean=0;for(let i=0;i<days.length&&dates[i].startsWith(mon);i++)if(!days[i])monClean++;
  const ex=days.slice(0,84).filter(v=>v>0),avgX=ex.length?round2(ex.reduce((a,v)=>a+v,0)/ex.length):0;
  const v={streak,best,week,wk,goal,dow,wStreak,monClean,avgX,today:days[0]||0,need};
  nsMemo={key,v};return v;
}
function renderNoSpend(){
  const card=$('nsCard');card.hidden=!state.expenses.length||state.expenses.every(isDemo);if(card.hidden)return;   // con le sole spese di esempio la sfida non ha senso
  const s=noSpendStats(),t=new Date();
  $('nsMonth').textContent=`${s.monClean} ${s.monClean===1?'giorno':'giorni'} ${aMon(MONTHS[t.getMonth()].toLowerCase())}`;
  const left=6-s.dow,need=s.goal-s.wk;
  const goalTxt=need<=0?`🏆 <b>Obiettivo della settimana raggiunto!</b> (${s.wk} ${s.wk===1?'giorno':'giorni'}, obiettivo ${s.goal})`
    :need<=left?`Questa settimana ${s.wk} su ${s.goal}: ancora <b>${need} ${need===1?'giorno':'giorni'}</b> senza spese extra per l'obiettivo.`
    :`Questa settimana l'obiettivo di ${s.goal} giorni non è più raggiungibile: riprova da lunedì.`;
  $('nsBody').innerHTML=`<div class="nsStreak"><b class="num">🔥 ${s.streak}</b><span>${s.streak===1?'giorno':'giorni'} di fila senza spese extra${s.streak&&!s.today?' <span class="muted">(oggi compreso, per ora)</span>':''}${s.best>s.streak?` <span class="muted">· record ${s.best}</span>`:s.streak>1?' <span class="muted">· è il tuo record!</span>':''}</span></div>
    ${s.today?`<p class="muted">Oggi hai fatto spese extra per ${euro(s.today)}: la serie riparte domani.</p>`:''}
    <div class="nsWeek">${s.week.map((x,j)=>`<span><i class="${x.v===0?'ok':x.v>0?'no':''}${x.today?' today':''}" title="${x.v===0?'Nessuna spesa extra':x.v>0?'Spese extra '+euro(x.v):''}">${x.v===0?'✓':x.v>0?'•':''}</i>${'LMMGVSD'[j]}</span>`).join('')}</div>
    <p>${goalTxt}</p>
    ${s.wStreak?`<p>🏅 Obiettivo raggiunto <b>${s.wStreak} ${s.wStreak===1?'settimana':'settimane di fila'}</b>${s.wStreak===1?' (la scorsa)':''}.</p>`:''}
    ${s.avgX?`<p class="muted">Nei giorni con spese extra spendi in media ${euro(s.avgX)}: è più o meno quanto risparmi in ogni giorno senza.</p>`:''}`;
  $('nsGoal').innerHTML=[1,2,3,4,5,6,7].map(n=>`<option value="${n}"${n===s.goal?' selected':''}>${n}</option>`).join('');
  renderNsCats(s);
}
function renderNsCats(s=noSpendStats()){
  const box=$('nsCats');if(!box.closest('details').open){box._h=null;return}
  const fx=fixedCats();
  const h=[...state.cats].sort((a,b)=>a.localeCompare(b,'it')).map(c=>`<label><input type="checkbox" data-need="${esc(c)}"${s.need.has(c)?' checked':''}>${esc(c)}${fx.has(c)?' <span class="muted">(fissa)</span>':''}</label>`).join('');
  if(box._h!==h){box.innerHTML=h;box._h=h}
}
// --- Dati: gestione ---
function renderAccManage(){
  const L2=sortedAccs();
  $('accManageList').innerHTML=L2.length?L2.map(a=>{const b=accBalance(a);return`<div class="accRow"><span class="av" style="--c:${catColor(a.name)}" aria-hidden="true">${esc(a.icon||'🏦')}</span><span class="grow"><b>${esc(a.name)}</b><span class="muted">dal ${itDate(a.since)}</span></span><b class="num ${b<0?'neg':''}">${euro(b)}</b><button class="small ghost" data-acc-edit="${a.id}" aria-label="Modifica ${esc(a.name)}">✎</button></div>`}).join('')
    :'<div class="empty">Nessun conto per ora. Esempi: “Conto corrente” 🏦, “Carta” 💳, “Contanti” 💶.</div>';
  $('accMoveBtn2').hidden=L2.length<2;
  const tr=[...state.transfers].sort(byDateDesc).slice(0,8);
  $('trfList').innerHTML=tr.length?`<h4 style="margin:var(--sp-2h) 0 var(--sp-1)">Ultimi spostamenti</h4>`+tr.map(t=>{const f=accOf(t.from),to=accOf(t.to);return`<div class="trfRow"><span class="grow">${esc(f?.name||'?')} → ${esc(to?.name||'?')}<span class="muted">${itDate(t.date)}${t.note?' · '+esc(t.note):''}</span></span><b class="num">${euro(t.amount)}</b><button class="small ghost" data-trf-del="${t.id}" aria-label="Elimina spostamento">✕</button></div>`}).join(''):'';
}
(()=>{
  // aggiunta rapida
  $('aTagBtn').addEventListener('click',()=>{const r=$('aTagRow'),open=r.hidden;r.hidden=!open;$('aTagBtn').setAttribute('aria-expanded',open);if(open)$('aTag').focus()});
  $('aTag').addEventListener('change',()=>{local.curTag=$('aTag').value.replace(/\s+/g,' ').trim().slice(0,30);writeJSON(LOCAL_KEY,local);renderAddMore()});
  $('aTagClear').addEventListener('click',()=>{$('aTag').value='';delete local.curTag;writeJSON(LOCAL_KEY,local);$('aTagRow').hidden=true;$('aTagBtn').setAttribute('aria-expanded','false');renderAddMore()});
  $('aSplitBtn').addEventListener('click',()=>{const r=$('aSplitRow'),open=r.hidden;r.hidden=!open;$('aSplitBtn').setAttribute('aria-expanded',open);if(open){setSplitPaid(splitPaid);$('aPerson').focus()}});
  $('aPaidMe').addEventListener('click',()=>setSplitPaid('me'));$('aPaidThem').addEventListener('click',()=>setSplitPaid('them'));
  $('aAcc').addEventListener('change',()=>{local.lastAcc=$('aAcc').value;writeJSON(LOCAL_KEY,local)});
  for(const id of['kExp','kInc'])$(id).addEventListener('click',()=>renderAddMore());
  // conti
  let accEdit=null,accIcon='🏦';
  const drawAccEmoji=()=>{$('accEmoji').innerHTML=ACC_EMOJI.map(e=>`<button type="button" data-aemo="${e}" aria-label="Simbolo ${e}" class="${e===accIcon?'on':''}" aria-pressed="${e===accIcon}">${e}</button>`).join('')};
  const openAcc=a=>{accEdit=a?a.id:null;accIcon=a?.icon||'🏦';$('accTitle').textContent=a?'Modifica conto':'Nuovo conto';$('accName').value=a?.name||'';
    $('accInit').value=a?numIn(accBalance(a)):'';$('accDel').hidden=!a;
    $('accHint').textContent=a?'Se il saldo non torna con quello della banca, scrivi qui il saldo vero di oggi: lo correggo da adesso in poi.':'Da oggi in poi il saldo si aggiorna con le spese e le entrate registrate su questo conto.';
    drawAccEmoji();$('accDlg').showModal();focusSoon('accName',50)};
  $('accNewBtn').addEventListener('click',()=>openAcc(null));
  $('accCancel').addEventListener('click',()=>$('accDlg').close());
  $('accEmoji').addEventListener('click',ev=>{const b=ev.target.closest('[data-aemo]');if(b){accIcon=b.dataset.aemo;drawAccEmoji()}});
  $('accForm').addEventListener('submit',ev=>{
    const name=$('accName').value.replace(/\s+/g,' ').trim(),v=$('accInit').value.trim()?parseNum($('accInit').value):0;
    if(!name){ev.preventDefault();return invalid($('accName'),'Scrivi un nome')}
    if(Number.isNaN(v)){ev.preventDefault();return invalid($('accInit'),'Importo non valido')}
    if(state.accounts.some(a=>sameCat(a.name,name)&&a.id!==accEdit)){ev.preventDefault();return invalid($('accName'),'Esiste già un conto con questo nome')}
    if(accEdit){const a=accOf(accEdit);a.initial=round2(a.initial+(v-accBalance(a)));Object.assign(a,{name,icon:accIcon,u:nowFor(a)})}
    else{state.accounts.push({id:newId(),name,icon:accIcon,initial:round2(v),since:todayStr(),order:state.accounts.reduce((m,a)=>Math.max(m,a.order),0)+1,u:now()});
      if(!accOf(local.lastAcc)){local.lastAcc=state.accounts.at(-1).id;writeJSON(LOCAL_KEY,local)}}
    save();toast(accEdit?'Conto aggiornato':`Conto "${name}" creato: scegli con cosa paghi quando aggiungi una spesa`);
  });
  $('accDel').addEventListener('click',()=>{const a=accOf(accEdit);if(!a)return;
    if(!confirm(`Eliminare il conto "${a.name}"?\nLe spese e le entrate restano: semplicemente non saranno più legate a un conto.`))return;
    state.accounts=state.accounts.filter(x=>x!==a);tombstone(a.id,a);$('accDlg').close();save();toast('Conto eliminato')});
  // sposta soldi
  const openTrf=()=>{if(state.accounts.length<2){toast('Servono almeno due conti: creali in Impostazioni → Conti, contanti e debiti',{label:'Vai',fn:goAcc});return}
    const L2=sortedAccs();$('trfFrom').innerHTML=accOptions(L2[0].id);$('trfTo').innerHTML=accOptions((L2.find(a=>/contant|cash/i.test(a.name))||L2[1]).id);
    $('trfAmount').value='';$('trfNote').value='';$('trfDate').value=todayStr();$('trfDlg').showModal();focusSoon('trfAmount',50)};
  for(const id of['accMoveBtn','accMoveBtn2'])$(id).addEventListener('click',openTrf);
  $('trfCancel').addEventListener('click',()=>$('trfDlg').close());
  $('trfForm').addEventListener('submit',ev=>{
    const a=parseNum($('trfAmount').value),f=$('trfFrom').value,t=$('trfTo').value,d=$('trfDate').value;
    if(f===t){ev.preventDefault();return invalid($('trfTo'),'Scegli due conti diversi')}
    if(!(a>0)){ev.preventDefault();return invalid($('trfAmount'),'Inserisci un importo valido')}
    if(!DATE_RE.test(d)){ev.preventDefault();return invalid($('trfDate'),'Data non valida')}
    state.transfers.push({id:newId(),date:d,from:f,to:t,amount:round2(a),note:$('trfNote').value.trim().slice(0,80),u:now()});
    save();toast(`Spostati ${euro(a)}: ${accOf(f).name} → ${accOf(t).name}`);
  });
  // debiti
  let dDir='they';
  const setDir=v=>{dDir=v;$('dDirThey').classList.toggle('on',v==='they');$('dDirMe').classList.toggle('on',v==='me');$('dDirThey').setAttribute('aria-pressed',v==='they');$('dDirMe').setAttribute('aria-pressed',v==='me');
    $('dAccWrap').firstChild.textContent=v==='they'?'Usciti dal conto':'Entrati sul conto'};
  const openDebt=()=>{setDir('they');$('dPerson').value='';$('dAmount').value='';$('dNote').value='';$('dDate').value=todayStr();
    const has=state.accounts.length>0;$('dAccWrap').hidden=!has;if(has)$('dAcc').innerHTML=accOptions(defaultAcc(),'Nessun conto');renderAddMore();$('debtDlg').showModal();focusSoon('dPerson',50)};
  for(const id of['debtAddBtn','debtAddBtn2'])$(id).addEventListener('click',openDebt);
  $('dDirThey').addEventListener('click',()=>setDir('they'));$('dDirMe').addEventListener('click',()=>setDir('me'));
  $('debtCancel').addEventListener('click',()=>$('debtDlg').close());
  $('debtForm').addEventListener('submit',ev=>{
    const person=$('dPerson').value.replace(/\s+/g,' ').trim().slice(0,30),a=parseNum($('dAmount').value),d=$('dDate').value;
    if(!person){ev.preventDefault();return invalid($('dPerson'),'Scrivi il nome della persona')}
    if(!(a>0)){ev.preventDefault();return invalid($('dAmount'),'Inserisci un importo valido')}
    if(!DATE_RE.test(d)){ev.preventDefault();return invalid($('dDate'),'Data non valida')}
    state.debts.push({id:newId(),date:d,person,amount:round2(a),dir:dDir,note:$('dNote').value.trim().slice(0,80),acc:$('dAccWrap').hidden?'':$('dAcc').value,exp:'',settled:'',settleAcc:'',u:now()});
    save();toast(dDir==='they'?`${person} ti deve ${euro(a)}`:`Devi ${euro(a)} a ${person}`,{label:'Vedi',fn:()=>{show('dash');$('debtCard').scrollIntoView({block:'center'})}});
  });
  // saldato
  let settleIds=[];
  document.addEventListener('click',ev=>{
    const s=ev.target.closest('[data-settle]');
    if(s){ev.preventDefault();settleIds=s.dataset.settle.split(',');const ds=state.debts.filter(d=>settleIds.includes(d.id));if(!ds.length)return;
      const net=round2(ds.reduce((t,d)=>t+(d.dir==='they'?d.amount:-d.amount),0)),p=ds[0].person;
      $('settleMsg').innerHTML=net>0?`${esc(p)} ti ha restituito <b class="num">${euro(net)}</b>?`:net<0?`Hai restituito <b class="num">${euro(-net)}</b> a ${esc(p)}?`:`Segnare come chiuse le voci con ${esc(p)}?`;
      $('settleDate').value=todayStr();const has=state.accounts.length>0&&net!==0;$('settleAccWrap').hidden=!has;
      if(has){$('settleAcc').innerHTML=accOptions(ds[0].acc&&accOf(ds[0].acc)?ds[0].acc:defaultAcc(),'Nessun conto');$('settleAccWrap').firstChild.textContent=net>0?'Su quale conto li hai ricevuti':'Da quale conto li hai dati'}
      $('settleDlg').showModal();return}
    const dd=ev.target.closest('[data-debt-del]');
    if(dd){const d=state.debts.find(x=>x.id===dd.dataset.debtDel);if(!d||!confirm(`Eliminare questa voce con ${d.person} (${euro(d.amount)})?`))return;
      state.debts=state.debts.filter(x=>x!==d);tombstone(d.id,d);save();toast('Voce eliminata')}
    const td=ev.target.closest('[data-trf-del]');
    if(td){const t=state.transfers.find(x=>x.id===td.dataset.trfDel);if(!t||!confirm('Eliminare questo spostamento?'))return;state.transfers=state.transfers.filter(x=>x!==t);tombstone(t.id,t);save()}
    const ae=ev.target.closest('[data-acc-edit]');if(ae)openAcc(accOf(ae.dataset.accEdit));
    if(ev.target.closest('[data-goto-acc]'))goAcc();
    const tg=ev.target.closest('[data-tag]');if(tg)openTag(tg.dataset.tag);
  });
  $('settleCancel').addEventListener('click',()=>$('settleDlg').close());
  $('settleForm').addEventListener('submit',ev=>{
    const d=$('settleDate').value;if(!DATE_RE.test(d)){ev.preventDefault();return invalid($('settleDate'),'Data non valida')}
    const acc=$('settleAccWrap').hidden?'':$('settleAcc').value;
    for(const x of state.debts)if(settleIds.includes(x.id)){x.settled=d;x.settleAcc=acc;x.u=nowFor(x)}
    save();toast('Segnato come saldato ✓');
  });
})();
document.addEventListener('click',ev=>{const j=ev.target.closest('[data-jump]');if(j){const el=$(j.dataset.jump);if(el)el.scrollIntoView({block:'start',behavior:SMOOTH()})}});
function goAcc(){show('dati');setTimeout(()=>$('accManage').scrollIntoView({block:'start',behavior:SMOOTH()}),50)}
function openTag(t){show('mov');$('fCat').value='';$('search').value='#'+t.toLowerCase();movLimit=MOV_PAGE;renderMoves();scrollTo(0,0)}

// --- Etichette: riepilogo di un evento ---
function tagStats(){
  const by=new Map();
  for(const e of state.expenses){if(!e.tag)continue;const k=e.tag.toLowerCase(),x=by.get(k)||{tag:e.tag,tot:0,n:0,from:e.date,to:e.date};
    x.tot=round2(x.tot+e.amount);x.n++;if(e.date<x.from)x.from=e.date;if(e.date>x.to)x.to=e.date;by.set(k,x)}
  return[...by.values()].sort((a,b)=>b.to.localeCompare(a.to));
}
const dateRange=(a,b)=>a===b?itDate(a):`${itDate(a)} – ${itDate(b)}`;
function renderTagCard(){
  const L2=tagStats();
  $('tagCardList').innerHTML=L2.length?L2.map(x=>`<button class="tagRow" data-tag="${esc(x.tag)}"><span class="av" style="--c:${catColor(x.tag)}" aria-hidden="true">🏷</span><span class="grow"><b>${esc(x.tag)}</b><span class="muted">${dateRange(x.from,x.to)} · ${x.n} ${x.n===1?'spesa':'spese'}</span></span><b class="num money">${euro(x.tot)}</b></button>`).join('')
    :'<div class="empty">Nessun evento per ora.</div>';
}
function tagSummaryHtml(q,exp){
  if(!exp.length)return'';
  const by=Object.create(null);for(const e of exp){const k=bucketOf(e.category);by[k]=round2((by[k]||0)+e.amount)}
  const tot=sum(exp),dates=exp.map(e=>e.date).sort(),days=Math.round((new Date(dates.at(-1))-new Date(dates[0]))/864e5)+1;
  const top=Object.entries(by).sort((a,b)=>b[1]-a[1]);
  const nm=exp.find(e=>e.tag&&e.tag.toLowerCase()===q.slice(1))?.tag||q.slice(1);
  return`<div class="tagSum"><b>🏷 ${esc(nm)}</b>: <b class="num">${euro(tot)}</b> in ${exp.length} ${exp.length===1?'spesa':'spese'} · ${dateRange(dates[0],dates.at(-1))}${days>1?` · ${euro(tot/days)} al giorno`:''}
    <div class="chips">${top.map(([k,v])=>`<span class="tagPill" style="margin:0">${esc(k)} ${euro(v)} · ${Math.round(v/tot*100)}%</span>`).join('')}</div></div>`;
}

// --- Confronto con l'anno precedente, per gruppo ---
// Anno contro anno (stesso periodo: dal 1° gennaio a oggi, o l'anno intero), per gruppo o categoria: usato in Anno e in Analisi › Domande
function yoyRows(Y){
  const py=Y-1,nowD=new Date(),cur=Y===nowD.getFullYear(),end=cur?todayStr().slice(5):'12-31';
  const inP=(e,yy)=>e.date>=`${yy}-01-01`&&e.date<=`${yy}-${end}`;
  const A=Object.create(null),B=Object.create(null),subA=Object.create(null),subB=Object.create(null);
  for(const e of state.expenses){
    const yy=+e.date.slice(0,4);if(yy!==Y&&yy!==py)continue;if(!inP(e,yy))continue;
    const k=bucketOf(e.category),T=yy===Y?A:B,S=yy===Y?subA:subB;T[k]=(T[k]||0)+e.amount;(S[k]??=Object.create(null))[e.category]=(S[k][e.category]||0)+e.amount;
  }
  const keys=[...new Set([...Object.keys(A),...Object.keys(B)])];
  if(!Object.keys(B).length||!Object.keys(A).length)return null;
  return keys.map(k=>{const a=round2(A[k]||0),b=round2(B[k]||0);
    let drv='';const sa=subA[k]||{},sb=subB[k]||{},subs=[...new Set([...Object.keys(sa),...Object.keys(sb)])];
    if(subs.length>1||(subs.length===1&&subs[0]!==k)){const best=subs.map(c=>[c,round2((sa[c]||0)-(sb[c]||0))]).sort((p,q)=>Math.abs(q[1])-Math.abs(p[1]))[0];
      if(best&&Math.abs(best[1])>=5&&Math.sign(best[1])===Math.sign(a-b))drv=`soprattutto ${best[0]} ${best[1]>0?'+':'−'}${euro(Math.abs(best[1]))}`}
    return{k,a,b,d:round2(a-b),drv}}).sort((p,q)=>Math.abs(q.d)-Math.abs(p.d));
}
function renderYoY(){
  const Y=year,py=Y-1,nowD=new Date(),cur=Y===nowD.getFullYear();
  $('yoyTitle').textContent=`${Y} contro ${py}: dove spendi di più o di meno`;
  $('yoyHint').textContent=cur?`Dal 1° gennaio al ${itDate(todayStr()).replace(/\/\d+$/,'')}, a confronto con lo stesso periodo del ${py}.`:`Anno intero ${Y} a confronto con il ${py}.`;
  const all=yoyRows(Y);
  if(!all){$('yoyList').innerHTML=`<div class="empty">Servono spese in entrambi gli anni (${py} e ${Y}) per il confronto.</div>`;return}
  // B2: solo le voci con spese nel periodo di quest'anno; quelle a 0 € (spese solo l'anno prima) sono contate in una riga sotto
  const rows=all.filter(r=>anaShow(r.a)),gone=all.filter(r=>!anaShow(r.a)&&anaShow(r.b)),goneB=round2(gone.reduce((s2,r)=>s2+r.b,0));
  const goneTxt=gone.length?`<p class="muted yoyGone">${gone.length===1?'Una voce':gone.length+' voci'} senza spese nel ${Y}${cur?' finora':''} non ${gone.length===1?'compare':'compaiono'} qui (nel ${py}: ${euro(goneB)}).</p>`:'';
  if(!rows.length){$('yoyList').innerHTML=`<div class="empty">Nessuna spesa nel ${Y}${cur?' finora':''} da confrontare con il ${py}.</div>`+goneTxt;return}
  const mx=Math.max(...rows.map(r=>Math.max(r.a,r.b)),1);
  const g=k=>state.groups.find(x=>x.name===k);
  $('yoyList').innerHTML=rows.map(r=>{const gg=g(r.k),icon=gg?groupIcon(gg):catIcon(r.k),col=bucketColor(r.k),pc=r.b?Math.round(r.d/r.b*100):null;
    return`<div class="yoyRow"><span class="av" style="--c:${col}" aria-hidden="true">${esc(icon)}</span><span class="grow"><b>${esc(r.k)}</b>
      <span class="muted num">${Y}: ${euro(r.a)} · ${py}: ${euro(r.b)}${r.drv?' · '+esc(r.drv):''}</span>
      <div class="yoyBar" aria-hidden="true"><i style="width:${(r.b/mx*100).toFixed(1)}%;background:var(--line2)"></i></div><div class="yoyBar" aria-hidden="true"><i style="width:${(r.a/mx*100).toFixed(1)}%;background:${col}"></i></div></span>
      <span class="delta num ${r.d>0?'neg':r.d<0?'pos':''}">${r.d>0?'+':r.d<0?'−':''}${euro(Math.abs(r.d))}${pc!=null&&r.d?`<br><small>${r.d>0?'+':''}${pc}%</small>`:r.b?'':'<br><small>nuova</small>'}</span></div>`}).join('')+goneTxt;
}

// =====================================================================
// ---------- Intelligenza artificiale facoltativa (gratuita, tutta sul dispositivo) ----------
/* Spenta di base: si accende da Dati › Intelligenza artificiale, o per un solo scontrino con "Leggi meglio con l'AI".
   Accesa:
   - scontrini: lettura in due passaggi (foto ripulita e raddrizzata), negozi e catene riconosciuti, articoli
     con controllo della somma, metodo di pagamento, pagamento in contanti meno il resto;
   - cedolini: netto, lordo, trattenute e mese, da PDF (anche scansionati) o da foto;
   - se il browser ha un modello linguistico integrato (Chrome recente su computer) lo usa solo per completare
     un dato mancante, e solo se quel dato compare davvero nel testo letto.
   Nessun dato esce dal dispositivo: si scaricano soltanto i file del motore di lettura, una volta. */
const aiOn=()=>!!local.ai?.on;
function setAi(on){
  local.ai={...(local.ai||{}),on:!!on};writeJSON(LOCAL_KEY,local);renderAi();
  if(curTab==='anno')renderAnnual();
  toast(on?'✨ AI attiva su questo dispositivo':'AI spenta: resta la lettura di base');
  if(on&&!local.ai.ready&&navigator.onLine!==false)aiPrefetch(false);
}
function renderAi(){
  const on=aiOn(),r=local.ai?.ready;
  $('aiToggle').checked=on;$('aiCard').classList.toggle('aiActive',on);
  $('aiState').innerHTML=on?'<b class="pos">Accesa</b> su questo dispositivo':'<b>Spenta</b> · la lettura di base degli scontrini resta disponibile';
  $('aiEngine').textContent=r?'✓ Motore di lettura scaricato: funziona anche senza internet.':'Il motore di lettura (circa 10 MB) si scarica una sola volta, al primo uso.';
  $('aiPrefetch').hidden=!!r;
  if(llmMaybe()&&renderAi.llm==null){renderAi.llm=false;LanguageModel.availability().then(v=>{renderAi.llm=v==='available';$('aiLlm').hidden=!renderAi.llm}).catch(()=>{})}
  $('aiLlm').hidden=!renderAi.llm;
  const ch=$('aiChip');ch.classList.toggle('on',on);ch.setAttribute('aria-pressed',on);ch.title=on?'AI accesa: lettura avanzata di scontrini e cedolini. Tocca per spegnerla':'AI spenta: tocca per accenderla (gratuita, sul dispositivo)';
  document.querySelectorAll('[data-ai-only]').forEach(el=>el.hidden=!on);
}
async function aiPrefetch(loud=true){
  const b=$('aiPrefetch');b.disabled=true;const t=b.textContent;b.textContent='Scarico…';
  try{await ocrWorker();ocrRelease();local.ai={...(local.ai||{}),ready:1};writeJSON(LOCAL_KEY,local);if(loud)toast('Motore di lettura pronto')}
  catch(err){if(loud)toast('Download non riuscito: '+(navigator.onLine===false?'sei offline':'riprova più tardi'))}
  finally{b.disabled=false;b.textContent=t;renderAi()}
}

// Un solo motore, riusato per letture vicine e chiuso dopo un minuto di inattività (libera memoria sul telefono)
let ocrW=null,ocrWT=0,ocrProg=null;
async function ocrWorker(){
  clearTimeout(ocrWT);
  if(!ocrW)ocrW=(async()=>{const mod=await import(TESS_URL);const T=mod.createWorker?mod:mod.default;
    return T.createWorker('ita',1,{logger:m=>{if(m.status==='recognizing text')ocrProg?.(m.progress)}})})();
  try{const w=await ocrW;if(!local.ai?.ready){local.ai={...(local.ai||{}),ready:1};writeJSON(LOCAL_KEY,local)}return w}
  catch(err){ocrW=null;throw err}
}
function ocrRelease(){clearTimeout(ocrWT);ocrWT=setTimeout(async()=>{const w=ocrW;ocrW=null;try{(await w)?.terminate()}catch{}},60000)}
async function ocrRun(img,psm,onProg,blocks){
  const w=await ocrWorker();ocrProg=onProg;
  try{const{data}=await w.recognize(img,{tessedit_pageseg_mode:String(psm),preserve_interword_spaces:'1',rotateAuto:true},{text:true,blocks:!!blocks});return data}
  finally{ocrProg=null;ocrRelease()}
}

// Foto → tela in scala di grigi, ingrandita se piccola e ridotta se enorme
async function ocrCanvas(src,long=2400,short=1100){
  const blob=typeof src==='string'?dataURLtoBlob(src,imgMime(src,'image/jpeg')):src;
  const bmp=typeof createImageBitmap==='function'?await createImageBitmap(blob).catch(()=>null):null;
  const img=bmp||await loadImage(blob);
  const W=bmp?bmp.width:img.naturalWidth,H=bmp?bmp.height:img.naturalHeight;
  const k=Math.min(long/Math.max(W,H),Math.max(1,short/Math.min(W,H)));
  const c=document.createElement('canvas');c.width=Math.max(1,Math.round(W*k));c.height=Math.max(1,Math.round(H*k));
  const g=c.getContext('2d',{willReadFrequently:true});g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);
  g.filter='grayscale(1) contrast(1.35)';g.drawImage(img,0,0,c.width,c.height);g.filter='none';bmp?.close?.();
  return c;
}
/* Soglia adattiva (Bradley): ogni punto si confronta con la media della sua zona, così ombre e carta
   ingiallita non cancellano le scritte. Usa un'immagine integrale: veloce anche sul telefono. */
async function binarize(c){
  const W=c.width,H=c.height,g=c.getContext('2d',{willReadFrequently:true}),d=g.getImageData(0,0,W,H),px=d.data;
  const I=new Uint32Array((W+1)*(H+1)),r=Math.max(8,Math.round(Math.max(W,H)/60)),T=.85;
  for(let y=0;y<H;y++){let row=0;for(let x=0;x<W;x++){const i=(y*W+x)*4;row+=px[i];I[(y+1)*(W+1)+x+1]=I[y*(W+1)+x+1]+row}
    if(y%400===399)await new Promise(res=>setTimeout(res))}
  const out=g.createImageData(W,H),o=out.data;
  for(let y=0;y<H;y++){const y0=Math.max(0,y-r),y1=Math.min(H,y+r+1);
    for(let x=0;x<W;x++){const x0=Math.max(0,x-r),x1=Math.min(W,x+r+1),n=(y1-y0)*(x1-x0);
      const s=I[y1*(W+1)+x1]-I[y0*(W+1)+x1]-I[y1*(W+1)+x0]+I[y0*(W+1)+x0],i=(y*W+x)*4;
      const v=px[i]*n<s*T?0:255;o[i]=o[i+1]=o[i+2]=v;o[i+3]=255}
    if(y%400===399)await new Promise(res=>setTimeout(res))}
  const b=document.createElement('canvas');b.width=W;b.height=H;b.getContext('2d').putImageData(out,0,0);
  return b;
}
const canvasPng=async c=>{const b=await canvasBlob(c,'image/png');return b||c.toDataURL('image/png')};

// ---------- Negozi e catene (anche con le lettere sbagliate tipiche della lettura: 0/O, 1/I/L, 5/S) ----------
const CHAINS=[
  ['Lidl','supermercato','l[i1l]d[l1i]'],['Aldi','supermercato','a[l1i]d[i1l]'],['Esselunga','supermercato','esse\\s?lunga'],['Coop','supermercato','c[o0][o0]p'],
  ['Conad','supermercato','c[o0]nad'],['Carrefour','supermercato','carref[o0]ur'],['Eurospin','supermercato','eur[o0]\\s?spin'],['Penny','supermercato','penny'],
  ['MD','supermercato','\\bmd\\s?(?:spa|s\\.p\\.a|discount)'],['Pam','supermercato','\\bpam\\b|panorama'],['Despar','supermercato','(?:de|euro|inter)spar'],['Bennet','supermercato','bennet'],
  ['Tigros','supermercato','tigros'],['Famila','supermercato','famila'],['Crai','supermercato','\\bcrai\\b'],['Sigma','supermercato','\\bsigma\\b'],['In’s Mercato','supermercato','\\bin.?s\\s?mercato'],
  ['Todis','supermercato','todis'],['Iper','supermercato','\\biper\\b|iperal|ipercoop'],['Il Gigante','supermercato','il\\s?gigante'],['Unes','supermercato','\\bunes\\b'],['Basko','supermercato','basko'],
  ['Simply','supermercato','\\bsimply\\b'],['Prix','supermercato','\\bprix\\b'],['Dpiù','supermercato','\\bd\\s?pi[uù]\\b'],['Acqua & Sapone','casa','acqua\\s?&?\\s?sapone'],['Tigotà','casa','tigot'],
  ['Ikea','casa','\\bikea\\b'],['Leroy Merlin','casa','leroy\\s?merlin'],['Brico','casa','bric[o0]\\s?(?:center|io|man|ok)|bricocenter'],['OBI','casa','\\bobi\\b'],['Maisons du Monde','casa','maisons\\s?du'],
  ['Decathlon','sport','decathl[o0]n'],['Zara','abbigliamento','\\bzara\\b'],['H&M','abbigliamento','\\bh\\s?&\\s?m\\b|hennes'],['OVS','abbigliamento','\\bovs\\b'],['Primark','abbigliamento','primark'],
  ['Coin','abbigliamento','\\bcoin\\b'],['Calzedonia','abbigliamento','calzedonia|intimissimi|tezenis'],['Kiko','cosmetici','\\bkiko\\b'],['Sephora','cosmetici','sephora'],['Douglas','cosmetici','douglas'],
  ['MediaWorld','elettronica','media\\s?w[o0]rld'],['Unieuro','elettronica','unieur[o0]'],['Euronics','elettronica','euronics'],['Expert','elettronica','\\bexpert\\b'],['Trony','elettronica','\\btrony\\b'],['Comet','elettronica','\\bcomet\\b'],
  ['Amazon','acquisti','amaz[o0]n'],['Feltrinelli','libri','feltrinelli'],['Mondadori','libri','mondadori'],
  ['McDonald’s','ristorante','mc\\s?d[o0]nald'],['Burger King','ristorante','burger\\s?king'],['Old Wild West','ristorante','old\\s?wild'],['Roadhouse','ristorante','roadhouse'],['KFC','ristorante','\\bkfc\\b'],
  ['Starbucks','bar','starbucks'],['Autogrill','bar','aut[o0]grill'],['Chef Express','bar','chef\\s?express'],
  ['Eni','benzina','\\beni\\b|enilive|agip'],['Q8','benzina','\\bq\\s?8\\b|kuwait'],['IP','benzina','\\bip\\s?(?:stazione|plus|matic)|italiana\\s?petroli'],['Tamoil','benzina','tamoil'],['Esso','benzina','\\besso\\b'],['Shell','benzina','\\bshell\\b'],
  ['Autostrade','pedaggio','autostrade|telepass'],['Trenitalia','treno','trenitalia'],['Italo','treno','\\bitalo\\b|italotreno'],
  ['Farmacia','farmacia','farmacia|parafarmacia'],
].map(([name,kw,re])=>({name,kw,re:new RegExp(re,'i')}));
const chainOf=text=>{const t=String(text||'');for(const c of CHAINS)if(c.re.test(t))return c;return null};
// Categoria dell'utente adatta al tipo di negozio (le parole passano per i suggerimenti già esistenti)
const KW_CAT={supermercato:'supermercato spesa',casa:'casa',sport:'sport',abbigliamento:'abbigliamento vestiti',cosmetici:'cosmetici cura persona',
  elettronica:'elettronica',acquisti:'acquisti online',libri:'libri',ristorante:'ristorante cena',bar:'bar caffe',benzina:'benzina carburante',
  pedaggio:'pedaggio autostrada',treno:'treno biglietti',farmacia:'farmacia medicine'};
const catForKw=kw=>{for(const w of String(KW_CAT[kw]||kw).split(' ')){const c=suggestCat(w);if(c)return c}return''};

// ---------- Scontrini: lettura avanzata ----------
const MONTH3={gen:1,feb:2,mar:3,apr:4,mag:5,giu:6,lug:7,ago:8,set:9,ott:10,nov:11,dic:12};
function parseReceiptAI(text){
  const base=parseReceiptText(text);
  // correzioni tipiche: "T O T A L E" (stampa larga) → "TOTALE"; dentro i numeri "1O,5O" → "10,50", "12 ,50" → "12,50"
  const fixed=text.replace(/\b(?:[A-Z] ){3,}[A-Z]\b/g,m=>m.replace(/ /g,''))
    .replace(/(\d)[oO](?=[\d,.])/g,'$10').replace(/([\d,.])[oO]\b/g,'$10').replace(/(\d)\s*([.,])\s+(\d{2})\b/g,'$1$2$3');
  const lines=fixed.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
  const AMT=/(-?)\s?(\d{1,3}(?:\.\d{3})+,\d{2}|\d+[.,]\d{2})(-?)(?![\d])/g;
  const amts=l=>[...l.matchAll(AMT)].map(m=>({v:parseNum(m[2])*((m[1]||m[3])?-1:1),i:m.index})).filter(a=>Math.abs(a.v)<100000);
  const TOT=/\b(?:T[O0Q]T[A4]L[EF3I1]?(?:\s*(?:COMPLESSIVO|EURO|EUR|DA\s*PAGARE|DOCUMENTO))?|IMP[O0]RT[O0]\s*PAGAT[O0]|DA\s*PAGARE|TOT\.?\s*EUR[O0]?)\b/i;
  // righe "TOTALE ..." che non sono il totale da pagare
  const NOTTOT=/(SUB\s*-?\s*T[O0]T|PARZIAL|IVA(?!\s*(?:INCLUS|COMPRES))|IMPONIBIL|SC[O0]NT|RISPARMI|PUNTI|PEZZI|ARTICOL|NON\s*RISC|RESO|N\.?\s*PZ|SANITAR|DETRA|FISCAL|RIMBORS|BUON[IO]|COUPON|CASHBACK|ACCONT|CAPARR)/i;
  const letters=l=>(l.replace(/\bEUR[O0]?\b|€/gi,'').match(/\p{L}/gu)||[]).length;
  // ogni fonte propone un totale con un peso: vince il valore con più conferme
  const cands=[];const add=(v,w,src)=>{v=round2(v);if(v>0&&v<100000)cands.push({v,w,src})};
  let totLine=-1;
  for(let i=0;i<lines.length;i++){
    if(!TOT.test(lines[i])||NOTTOT.test(lines[i]))continue;
    let a=amts(lines[i]).filter(x=>x.v>0);
    if(!a.length&&lines[i+1]&&letters(lines[i+1])<3)a=amts(lines[i+1]).filter(x=>x.v>0);   // importo a capo, da solo sulla riga
    if(!a.length){const m=lines[i].match(/(\d+),(\d)\s*€?$/);if(m)a=[{v:+(m[1]+'.'+m[2]+'0')}]}   // "41,7": l'ultimo zero non si è stampato
    if(!a.length)continue;
    add(a[a.length-1].v,/COMPLESSIV|PAGAT|DA\s*PAGARE/i.test(lines[i])?3.5:3,'tot');
    if(totLine<0)totLine=i;
  }
  // pagamento: contanti meno resto, oppure carta/bancomat (di solito uguale al totale)
  let pay='',cash=null,change=null,card=null;
  for(let i=0;i<lines.length;i++){const l=lines[i],a=amts(l).filter(x=>x.v>0),v=a.length?a[a.length-1].v:null;
    if(TOT.test(l)&&!/CONTANT|CASH|CARTA|BANCOMAT|ELETTRONIC/i.test(l))continue;
    if(/CONTANT|CASH/i.test(l)){pay='contanti';if(v!=null)cash=v}
    else if(/RESTO/i.test(l)&&v!=null)change=v;
    else if(/BANCOMAT|PAGOBANCOMAT/i.test(l)){pay='bancomat';if(v!=null)card=v}
    else if(/CARTA|CREDIT|VISA|MASTERCARD|MAESTRO|AMEX|ELETTRONIC|POS\b|CONTACTLESS/i.test(l)){pay=pay||'carta';if(v!=null&&card==null)card=v}
    else if(/SATISPAY/i.test(l)){pay='Satispay';if(v!=null)card=v}
    else if(/BUONI?\s*PASTO|TICKET/i.test(l)){pay='buoni pasto'}}
  if(card!=null)add(card,2,'pay');
  if(cash!=null){if(change!=null&&change<cash)add(cash-change,2,'pay');else add(cash,1,'pay')}
  const paid=cash!=null?round2(cash-(change||0)):card;
  // articoli: righe "descrizione  prezzo" prima del totale
  const items=[];const SKIPI=/(TOTALE|SUBTOT|IVA|IMPONIBIL|CONTANT|RESTO|PAGAMENT|BANCOMAT|CARTA|DOCUMENTO|SCONTRINO|P\.?\s?IVA|CASSA|OPERATORE|\bRT\b|EURO\s*$|LITRI|PREZZO\s*€?\s*\/?\s*L)/i;
  const end=totLine>=0?totLine:lines.length;
  for(let i=0;i<end;i++){const l=lines[i];if(SKIPI.test(l))continue;
    const m=l.match(/^(.*?[\p{L}].*?)\s+€?\s?(-?\d{1,3}(?:\.\d{3})*,\d{2}|-?\d+[.,]\d{2})\s*(-)?\s*€?\s*(?:[A-Z]{1,2}|\d{1,2}\s?%|\*)?$/u);
    if(!m)continue;
    const name=m[1].replace(/\s{2,}/g,' ').replace(/\s*€$/,'').trim();if(name.length<2||/^\d+\s*[xX*](\s*[\d.,]+)?$/.test(name))continue;
    let v=parseNum(m[2].replace('-',''));if(m[2].startsWith('-')||m[3]||/SCONT|RISPARM|BUONO|COUPON/i.test(name))v=-Math.abs(v);
    if(Math.abs(v)<5000)items.push({name:name.slice(0,40),v:round2(v)});
  }
  const itemsSum=round2(items.reduce((a,x)=>a+x.v,0));
  if(items.length>=3)add(itemsSum,2,'items');else if(items.length===2)add(itemsSum,1.2,'items');
  const pick=receiptVote(cands);
  let total=pick?pick.v:null,how=pick?pick.how:'';
  if(total==null&&base.total!=null){total=base.total;how=''}
  // data: anche con il mese scritto ("12 GEN 2026")
  let date=base.date;
  if(!date){const tomorrow=isoDate((n0=>new Date(n0.getFullYear(),n0.getMonth(),n0.getDate()+1))(new Date()));
    for(const l of lines){const m=l.toLowerCase().match(/\b(\d{1,2})\s?[-\s.\/]?\s?(gen|feb|mar|apr|mag|giu|lug|ago|set|ott|nov|dic)[a-z]*\.?\s?[-\s.\/]?\s?(\d{4}|\d{2})\b/);
      if(!m)continue;const Y=m[3].length===2?2000+ +m[3]:+m[3],iso=`${Y}-${pad(MONTH3[m[2]])}-${pad(+m[1])}`,dt=new Date(iso+'T12:00:00');
      if(!isNaN(dt)&&dt.getDate()===+m[1]&&iso<=tomorrow){date=iso;break}}}
  const chain=chainOf(lines.slice(0,14).join('\n'))||chainOf(fixed);
  const merchant=chain?chain.name:base.merchant;
  const conf=pick?pick.src.size:0;
  const score=(total!=null?2:0)+(conf>=2?3:conf?1:0)+(date?1:0)+(chain?1:merchant?.5:0);
  return{total,date,merchant,chain,items,itemsSum,pay,paid,how,conf,cands,score,text};
}
/* Voto tra le fonti del totale: righe "TOTALE"/"IMPORTO PAGATO", pagamento (carta, contanti − resto),
   somma degli articoli. Una cifra letta male in una sola riga viene corretta dalle altre fonti. */
function receiptVote(cands){
  const by=new Map();
  for(const c of cands){const k=c.v.toFixed(2),g=by.get(k)||{v:c.v,w:0,src:new Set()};g.w+=c.w;g.src.add(c.src);by.set(k,g)}
  let best=null;
  for(const g of by.values())if(!best||g.w>best.w+1e-9||(Math.abs(g.w-best.w)<1e-9&&g.src.has('tot')&&!best.src.has('tot')))best=g;
  if(!best)return null;
  const s=best.src,hadTot=cands.some(c=>c.src==='tot');
  best.how=s.has('tot')?(s.has('pay')&&s.has('items')?'totale, pagamento e articoli coincidono':s.has('pay')?'totale e pagamento coincidono':s.has('items')?'la somma degli articoli coincide':'totale')
    :s.size>=2?(hadTot?'corretto con pagamento e articoli':'pagamento e articoli coincidono')
    :s.has('pay')?'dal pagamento':'somma degli articoli';
  return best;
}
// Unisce due letture: il totale si vota su tutte e due, il resto viene dalla più affidabile
function bestOf(a,b){
  if(!b)return a;if(!a)return b;
  const w=a.score>=b.score?a:b,o=w===a?b:a;
  const r={...w};
  const pick=receiptVote([...(a.cands||[]),...(b.cands||[])]);
  if(pick){r.total=pick.v;r.conf=pick.src.size;r.how=pick.how;
    const ta=a.cands?.filter(c=>c.src==='tot').map(c=>c.v),tb=b.cands?.filter(c=>c.src==='tot').map(c=>c.v);
    if(r.how==='totale'&&ta?.includes(pick.v)&&tb?.includes(pick.v))r.how='letto uguale due volte'}
  else if(r.total==null&&o.total!=null)r.total=o.total;
  if(!r.date&&o.date)r.date=o.date;
  if(!r.chain&&o.chain){r.chain=o.chain;r.merchant=o.chain.name}
  if(!r.merchant&&o.merchant)r.merchant=o.merchant;
  if(!r.pay&&o.pay)r.pay=o.pay;
  if(r.total!=null&&o.items.length>1&&Math.abs(o.itemsSum-r.total)<.015&&!(r.items.length>1&&Math.abs(r.itemsSum-r.total)<.015))({items:r.items,itemsSum:r.itemsSum}=o);
  return r;
}
// lettura affidabile: totale confermato da almeno due fonti, con data e negozio
const goodRead=r=>r.total!=null&&r.conf>=2&&r.date&&r.merchant;
/* Lettura dello scontrino sul dispositivo. Primo passaggio su foto a contrasto (righe intere: etichetta e importo
   restano insieme); se il totale non è confermato, secondo passaggio su foto in bianco e nero. Con l'AI accesa
   si aggiunge, se serve, il modello linguistico del browser. */
async function aiReadReceipt(dataUrl,onProg,opt={}){
  const c=await ocrCanvas(dataUrl);
  const A=await ocrRun(await canvasPng(c),4,p=>onProg?.(p*.5));
  let r=parseReceiptAI(A.text||'');
  if(!goodRead(r)){
    const bw=await binarize(c);
    const B=await ocrRun(await canvasPng(bw),6,p=>onProg?.(.5+p*.5));bw.width=bw.height=0;
    r=bestOf(r,parseReceiptAI(B.text||''));
  }
  c.width=c.height=0;onProg?.(1);
  if(!opt.basic&&(r.total==null||!r.date||!r.merchant)){
    const x=await llmFill(r.text,{totale:'numero: il totale pagato in euro',data:'stringa AAAA-MM-GG: la data dello scontrino',negozio:'stringa: il nome del negozio'});
    if(x){if(r.total==null&&x.totale>0)r.total=round2(x.totale);if(!r.date&&x.data)r.date=x.data;if(!r.merchant&&x.negozio)r.merchant=titleCase(x.negozio).slice(0,40);if(x.used)r.llm=1}
  }
  return r;
}
const readReceiptBase=(dataUrl,onProg)=>aiReadReceipt(dataUrl,onProg,{basic:true});

/* Modello linguistico integrato nel browser (Chrome recente su computer): gratuito e locale.
   Si usa solo se è già pronto; ogni dato proposto si accetta solo se compare davvero nel testo letto. */
const llmMaybe=()=>typeof globalThis.LanguageModel?.availability==='function';
async function llmFill(text,fields){
  if(!aiOn()||!llmMaybe()||!text)return null;
  try{
    if(await LanguageModel.availability()!=='available')return null;
    const s=await LanguageModel.create();
    const props={};for(const k of Object.keys(fields))props[k]={type:['string','number','null']};
    const ask=`Testo letto da un documento italiano (può contenere errori di lettura). Rispondi solo con un JSON con questi campi, null se non li trovi:\n${Object.entries(fields).map(([k,v])=>`- ${k}: ${v}`).join('\n')}\n\nTesto:\n${text.slice(0,3500)}`;
    let out;
    try{out=await Promise.race([s.prompt(ask,{responseConstraint:{type:'object',properties:props,required:Object.keys(fields)}}),new Promise((_,rj)=>setTimeout(()=>rj(new Error('tempo scaduto')),25000))])}
    finally{s.destroy?.()}
    const j=JSON.parse(String(out).replace(/^[^{]*/,'').replace(/[^}]*$/,'')),res={},flat=nrm(text).replace(/ /g,'');
    for(const k of Object.keys(fields)){const v=j[k];if(v==null||v==='')continue;
      if(typeof v==='number'||/^[\d.,\s€]+$/.test(String(v))){const n=typeof v==='number'?v:parseNum(v);
        if(n>0&&n<1e6&&(text.includes(numIn(n))||text.includes(n.toFixed(2))))res[k]=n}
      else if(DATE_RE.test(v)){const[Y,M,D]=v.split('-');if(new RegExp(`\\b0?${+D}\\s?[\\/.\\-]\\s?0?${+M}\\s?[\\/.\\-]\\s?(${Y}|${Y.slice(2)})\\b`).test(text)&&v<=isoDate((n0=>new Date(n0.getFullYear(),n0.getMonth(),n0.getDate()+1))(new Date())))res[k]=v}
      else{const t=String(v).trim();if(t.length>=2&&flat.includes(nrm(t).replace(/ /g,'')))res[k]=t}}
    if(Object.keys(res).length)res.used=1;
    return res;
  }catch{return null}
}

// ---------- Cedolini / buste paga ----------
const PS_MONTHS=['GENNAIO','FEBBRAIO','MARZO','APRILE','MAGGIO','GIUGNO','LUGLIO','AGOSTO','SETTEMBRE','OTTOBRE','NOVEMBRE','DICEMBRE'];
const PS_NUM=/^-?(?:\d{1,3}(?:[.,\s']\d{3})+|\d+)[,.]\d{2}-?$/;
// "2.522,50" "2,522.50" "2,522,50" (lettura imprecisa): l'ultimo separatore è quello dei decimali
const psNum=s=>{const m=String(s).replace(/-$/,'').match(/^(-?[\d.,\s']*?)[.,](\d{2})$/);return m?+(m[1].replace(/[.,\s']/g,'')+'.'+m[2]):NaN};
// Parole con la posizione → righe (da PDF o da foto)
function psLines(tokens){
  const T=tokens.map(t=>({...t,s:String(t.s||'').trim().replace(/^[|\[\]{}()"'’:;!]+|[|\[\]{}()"'’:;!]+$/g,'')})).filter(t=>t.s).map(t=>({...t,yc:(t.y0+t.y1)/2,h:Math.max(1,t.y1-t.y0)})).sort((a,b)=>a.yc-b.yc||a.x0-b.x0);
  const lines=[];
  for(const t of T){const L=lines[lines.length-1];
    if(L&&Math.abs(t.yc-L.yc)<=Math.max(2,Math.min(L.h,t.h)*.55)){L.items.push(t);L.yc=(L.yc*(L.items.length-1)+t.yc)/L.items.length}
    else lines.push({yc:t.yc,h:t.h,items:[t]})}
  for(const L of lines){L.items.sort((a,b)=>a.x0-b.x0);
    // "1.850" "," "00" spezzati: si riuniscono i pezzi vicini di un numero
    const m=[];for(const t of L.items){const p=m[m.length-1];
      if(p&&t.x0-p.x1<p.h*.6&&/^[\d.,']+$/.test(p.s)&&/^[\d.,'-]+$/.test(t.s)&&!PS_NUM.test(p.s)){p.s+=t.s;p.x1=t.x1}else m.push({...t})}
    L.items=m;L.text=m.map(t=>t.s).join(' ')}
  return lines;
}
// Dal testo di un elemento PDF (più parole insieme) alle singole parole, con una posizione stimata
function splitItem(s,x0,x1,y0,y1){
  const out=[],len=s.length||1,re=/\S+/g;let m;
  while((m=re.exec(s)))out.push({s:m[0],x0:x0+(x1-x0)*m.index/len,x1:x0+(x1-x0)*(m.index+m[0].length)/len,y0,y1});
  return out;
}
// Celle: parole vicine sulla stessa riga (lo spazio tra le colonne è più largo)
function psCells(items,h){const out=[];for(const t of items){const c=out[out.length-1];if(c&&t.x0-c.x1<h*.8){c.s+=' '+t.s;c.x1=Math.max(c.x1,t.x1)}else out.push({s:t.s,x0:t.x0,x1:t.x1})}return out}
/* Etichette su più righe nella stessa cella ("TOTALE" / "COMPETENZE"): le righe senza importi subito sotto
   si uniscono colonna per colonna alla riga dell'etichetta */
function psViews(lines){
  const V=[];
  for(let i=0;i<lines.length;i++){
    const L=lines[i];V.push({L,i,next:i+1});
    let k=i+1;const cont=[];
    while(k<lines.length&&lines[k].yc-L.yc<L.h*2.6&&!lines[k].items.some(t=>PS_NUM.test(t.s))){cont.push(lines[k]);k++}
    if(!cont.length||L.items.some(t=>PS_NUM.test(t.s)))continue;
    const cells=psCells(L.items,L.h);
    for(const C of cont)for(const c of psCells(C.items,C.h)){const hit=cells.find(x=>c.x0<x.x1+2&&c.x1>x.x0-2);if(hit){hit.s+=' '+c.s;hit.x0=Math.min(hit.x0,c.x0);hit.x1=Math.max(hit.x1,c.x1)}else cells.push({...c})}
    cells.sort((a,b)=>a.x0-b.x0);
    V.push({L:{yc:cont[cont.length-1].yc,h:L.h,items:cells,text:cells.map(c=>c.s).join(' ')},i,next:k});
  }
  return V;
}
function psFind(lines,res,skip=/IMPONIBIL|PROGRESSIV|ARROTONDAM|ANNU[OA]|ANNO\s*PREC|CONGUAGLI|PRECEDENT/i){
  const out=[],views=psViews(lines);
  for(const re of res)for(const{L,next}of views){
    const m=L.text.match(re);if(!m)continue;
    // parole dell'etichetta, più quelle subito prima nella stessa cella ("Imponibile netto")
    let pos=0,x0=Infinity,x1=-Infinity,first=-1;
    L.items.forEach((t,k)=>{const a=pos,b=pos+t.s.length;if(b>m.index&&a<m.index+m[0].length){if(first<0)first=k;x0=Math.min(x0,t.x0);x1=Math.max(x1,t.x1)}pos=b+1});
    let ctx=m[0];for(let k=first-1;k>=0&&k>=first-2;k--){if(x0-L.items[k].x1>L.h*.8)break;ctx=L.items[k].s+' '+ctx;x0=Math.min(x0,L.items[k].x0)}
    if(skip.test(ctx))continue;
    const val=t=>psNum(t.s);
    // 1) a destra, sulla stessa riga (si ferma alla prossima etichetta)
    let v=null;
    for(const t of L.items){if(t.x0<x1-2)continue;if(PS_NUM.test(t.s)){v=val(t);break}if(/^\p{L}{4,}/u.test(t.s)&&!/^EUR/i.test(t.s))break}
    // 2) sotto, nella stessa colonna
    if(v==null)for(let j=next;j<Math.min(lines.length,next+3)&&v==null;j++){
      if(lines[j].yc-L.yc>L.h*6)break;
      const c=lines[j].items.filter(t=>PS_NUM.test(t.s)&&t.x1>=x0-L.h*2&&t.x0<=x1+L.h*2);
      if(c.length){const mid=(x0+x1)/2;c.sort((a,b)=>Math.abs((a.x0+a.x1)/2-mid)-Math.abs((b.x0+b.x1)/2-mid));v=val(c[0])}}
    if(v!=null&&v>0&&v<1e6)out.push({v,re});
  }
  return out;
}
function parsePayslip(lines){
  const N='N[E3]TT[O0]';
  const net=psFind(lines,[new RegExp(`${N}\\s*(?:DEL\\s*MESE|IN\\s*BUSTA|A\\s*PAGARE|DA\\s*PAGARE|BUSTA|PAGATO|MESE|CEDOLINO|EURO)`,'i'),
    new RegExp(`TOTALE\\s*${N}|${N}\\s*RETRIBU|IMP[O0]RT[O0]\\s*${N}|${N}\\s*A\\s*CREDITO`,'i'),new RegExp(`\\b${N}\\b`,'i')]);
  const gross=psFind(lines,[/TOT(?:ALE|\.)?\s*COMPETENZE|COMPETENZE\s*LORDE|TOTALE\s*LORDO|RETRIBUZIONE\s*LORDA|LORDO\s*(?:DEL\s*MESE|MENSILE)|TOTALE\s*RETRIBUZIONE|\bLORDO\b/i]);
  const ded=psFind(lines,[/TOT(?:ALE|\.)?\s*TRATTENUTE|TRATTENUTE\s*TOTALI|TOTALE\s*RITENUTE/i]);
  const text=lines.map(l=>l.text).join('\n');
  // netto coerente con lordo − trattenute (arrotondamenti compresi), altrimenti il primo per importanza
  let n=null,ok=false;
  const g=gross[0]?.v??null,d=ded[0]?.v??null;
  if(g!=null&&d!=null){const hit=net.find(x=>Math.abs(g-d-x.v)<=2.5);if(hit){n=hit.v;ok=true}}
  if(n==null&&net.length)n=net[0].v;
  if(n==null&&g!=null&&d!=null&&g>d){n=round2(g-d);ok='calc'}
  // mese di competenza
  const U=text.toUpperCase(),found=[];
  const MRE=new RegExp(`\\b(${PS_MONTHS.join('|')}|GEN|FEB|MAR|APR|MAG|GIU|LUG|AGO|SET|OTT|NOV|DIC)[A-Z]*\\.?\\s*[\\/\\-'’]?\\s*(20\\d{2})\\b`,'g');
  lines.forEach((L,i)=>{for(const m of L.text.toUpperCase().matchAll(MRE)){
    const M=PS_MONTHS.findIndex(x=>x.startsWith(m[1].slice(0,3)))+1;if(M<1)continue;
    const near=lines.slice(Math.max(0,i-1),i+1).map(x=>x.text).join(' ');
    found.push({ym:`${m[2]}-${pad(M)}`,w:(/PERIODO|MESE|RETRIBU|COMPETENZA|CEDOLINO|PAGA|CORRISPOSTA/i.test(near)?3:1)+(m[1].length>3?1:0)-(/ASSUN|NASCITA|SCADENZA|DAL\b|AL\b/i.test(near)?3:0)})}});
  if(!found.length)lines.forEach((L,i)=>{const near=lines.slice(Math.max(0,i-1),i+1).map(x=>x.text).join(' ');if(!/PERIODO|MESE|COMPETENZA/i.test(near))return;
    for(const m of L.text.matchAll(/\b(0?[1-9]|1[0-2])\s*[\/\-]\s*(20\d{2})\b/g))found.push({ym:`${m[2]}-${pad(+m[1])}`,w:2})});
  const sc={};for(const f of found)sc[f.ym]=(sc[f.ym]||0)+f.w;
  const best=Object.entries(sc).sort((a,b)=>b[1]-a[1])[0];
  const extra=/TREDICESIMA|13\s*[\^°ªA]?\s*MA?\s*MENS|GRATIFICA\s*NATALIZIA/i.test(U)?'tredicesima':/QUATTORDICESIMA|14\s*[\^°ªA]?\s*MA?\s*MENS/i.test(U)?'quattordicesima':'';
  return{net:n,gross:g,ded:d,ok,ym:best&&best[1]>0?best[0]:'',extra,text};
}
async function payslipFromPdf(data,onProg){
  const pdfjs=await loadPdfJs();
  const doc=await pdfjs.getDocument({data:dataURLtoBytes(data),isEvalSupported:false}).promise;
  try{
    let tokens=[],off=0;
    for(let p=1;p<=Math.min(2,doc.numPages);p++){
      const page=await doc.getPage(p),vp=page.getViewport({scale:1}),tc=await page.getTextContent();
      for(const it of tc.items){if(!it.str)continue;const x=it.transform[4],h=Math.abs(it.transform[3])||it.height||8,y=vp.height-it.transform[5]+off;
        tokens.push(...splitItem(it.str,x,x+(it.width||it.str.length*h*.5),y-h,y))}
      off+=vp.height+50;
    }
    if(tokens.filter(t=>/\d/.test(t.s)).length>=8){onProg?.(1);return{...parsePayslip(psLines(tokens)),how:'pdf'}}
    // PDF scansionato: si legge la prima pagina come una foto
    const page=await doc.getPage(1),vp1=page.getViewport({scale:1}),k=Math.min(3,2200/Math.max(vp1.width,vp1.height)),vp=page.getViewport({scale:k});
    const c=document.createElement('canvas');c.width=Math.round(vp.width);c.height=Math.round(vp.height);
    const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);
    await page.render({canvasContext:g,viewport:vp}).promise;
    const r=await payslipFromCanvas(c,onProg);c.width=c.height=0;return r;
  }finally{doc.destroy?.()}
}
async function payslipFromCanvas(c,onProg){
  const data=await ocrRun(await canvasPng(c),6,onProg,true);
  const tokens=(data.blocks||[]).flatMap(b=>(b.paragraphs||[]).flatMap(p=>(p.lines||[]).flatMap(l=>(l.words||[]).map(w=>({s:w.text,x0:w.bbox.x0,x1:w.bbox.x1,y0:w.bbox.y0,y1:w.bbox.y1})))));
  const r={...parsePayslip(psLines(tokens)),how:'foto'};
  if(r.net==null||!r.ym){
    const x=await llmFill(data.text||'',{netto:'numero: il netto in busta / netto a pagare in euro',mese:'stringa AAAA-MM: il mese di retribuzione'});
    if(x){if(r.net==null&&x.netto>0)r.net=x.netto;if(!r.ym&&YM_RE.test(x.mese||''))r.ym=x.mese}
  }
  return r;
}
const dataURLtoBytes=d=>{const b=atob(d.slice(d.indexOf(',')+1)),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u};
async function readPayslipData(data,onProg){
  if(isPdfData(data))return payslipFromPdf(data,onProg);
  const c=await ocrCanvas(data,2600,1400);try{return await payslipFromCanvas(c,onProg)}finally{c.width=c.height=0}
}

// Finestra di conferma dopo la lettura
let psCtx=null;
function openPsDlg(r,ctx){
  psCtx={...ctx,r};
  const m=r.ym||ctx.key||todayStr().slice(0,7);
  $('psMonth').value=m;$('psNet').value=r.net!=null?numIn(r.net):'';
  const parts=[];
  if(r.net!=null)parts.push(`<b>Netto ${euro(r.net)}</b>${r.ok==='calc'?' (calcolato: lordo − trattenute)':''}`);
  if(r.gross!=null)parts.push(`lordo ${euro(r.gross)}`);
  if(r.ded!=null)parts.push(`trattenute ${euro(r.ded)}`);
  const chk=r.ok===true?'<span class="pos">✓ lordo − trattenute = netto: i conti tornano</span>':r.net!=null&&r.gross!=null&&r.ded!=null?'<span class="warnTxt">⚠ lordo − trattenute non dà il netto: controlla</span>':'';
  $('psInfo').innerHTML=(parts.length?parts.join(' · '):'<span class="warnTxt">Non ho trovato il netto: scrivilo tu.</span>')+(chk?'<br>'+chk:'')+
    (r.extra?`<br>Contiene la <b>${r.extra}</b>.`:'')+(r.ym?'':'<br><span class="warnTxt">Mese non trovato: sceglilo tu.</span>')+
    `<br><span class="muted">Letto ${r.how==='pdf'?'dal testo del PDF':'dall’immagine'}, sul dispositivo.</span>`;
  $('psSkip').textContent=ctx.stored?'Solo allegato':'Annulla';
  psSalLabel();$('psDlg').showModal();
}
function psSalLabel(){
  const m=$('psMonth').value,cur=state.salary[m],v=parseNum($('psNet').value);
  $('psSalLbl').textContent=cur&&Math.abs(cur-v)>.005?`Usa il netto come stipendio del mese (ora è ${euro(cur)}${psCtx?.r?.extra?'; con la '+psCtx.r.extra+' potresti volerlo sommare':''})`:'Usa il netto come stipendio del mese';
  $('psAdd').hidden=!(cur&&Math.abs(cur-v)>.005);
}
async function savePs(ev){
  ev.preventDefault();
  const m=$('psMonth').value,v=parseNum($('psNet').value),c=psCtx;if(!c)return;
  if(!YM_RE.test(m)){invalid($('psMonth'),'Scegli il mese');return}
  const useSal=$('psSalary').checked;
  if(useSal&&!(v>0)){invalid($('psNet'),'Scrivi il netto');return}
  // l'allegato va nel mese giusto
  if(!c.stored||c.key!==m){
    if(state.payslips[m]&&state.payslips[m].fid!==c.p?.fid&&!confirm(`${itYm(m)} ha già un cedolino (${state.payslips[m].name}): sostituirlo?`))return;
    if(c.stored&&c.key&&state.payslips[c.key]?.fid===c.p.fid){delete state.payslips[c.key];stamp('payslips',c.key)}
    if(!c.stored)try{await idb.put(c.p.fid,c.data)}catch{c.p.data=c.data}
    state.payslips[m]=c.p;stamp('payslips',m);
  }
  const p=state.payslips[m];
  if(p&&c.r.net!=null)p.read={net:c.r.net,...(c.r.gross!=null?{gross:c.r.gross}:{}),...(c.r.ded!=null?{ded:c.r.ded}:{}),...(c.r.extra?{extra:c.r.extra}:{})};
  const prev=state.salary[m];
  if(useSal){state.salary[m]=$('psAdd').hidden||!$('psAddChk').checked?round2(v):round2((prev||0)+v);stamp('salary',m)}
  if(sync){sync.pdfDirty=true;writeJSON(SYNC_KEY,sync)}
  psCtx=null;$('psDlg').close();save();
  toast(useSal?`Stipendio di ${itYm(m)}: ${euro(state.salary[m])}`:`Cedolino salvato in ${itYm(m)}`,prev!==state.salary[m]?{label:'Annulla',fn:()=>{if(prev)state.salary[m]=prev;else delete state.salary[m];stamp('salary',m);save()}}:undefined);
}
async function readPayslip(ctx){
  const b=$('psBusy');b.hidden=false;$('psBusyMsg').textContent='Leggo il cedolino sul dispositivo…';$('psBusyBar').style.width='0%';
  try{
    const r=await readPayslipData(ctx.data,p=>{$('psBusyBar').style.width=Math.round(p*100)+'%'});
    b.hidden=true;openPsDlg(r,ctx);
  }catch(err){
    b.hidden=true;logError(err,'lettura cedolino');
    toast('Non sono riuscito a leggere il cedolino'+(navigator.onLine===false&&!local.ai?.ready?' (sei offline e il motore non è ancora scaricato)':'')+(ctx.stored?': resta allegato, scrivi lo stipendio a mano':''));
    if(!ctx.stored)openPsDlg({net:null,gross:null,ded:null,ym:'',how:'foto'},ctx);
  }
}
// "Leggi un cedolino": scegli il file, il mese lo trovo io
function pickPayslipAi(){
  if(!aiOn()&&!confirm('La lettura dei cedolini usa l’AI gratuita sul dispositivo (nessun dato viene inviato).\nAttivarla su questo dispositivo?'))return;
  if(!aiOn())setAi(true);
  pdfKey='?';$('pdfPicker').accept='application/pdf,image/*';$('pdfPicker').click();
}
async function storePayslipFile(f){
  if(f.type.startsWith('image/')){const img=await compressImage(f,2600,.86);return{data:img.data,size:img.size}}
  return await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res({data:r.result,size:f.size});r.onerror=()=>rej(r.error);r.readAsDataURL(f)});
}

// ---------- Note vocali e frasi veloci: "12 euro bar", "ieri 20 euro benzina" (regole semplici, senza AI) ----------
const NUMW={zero:0,un:1,uno:1,una:1,due:2,tre:3,quattro:4,cinque:5,sei:6,sette:7,otto:8,nove:9,dieci:10,undici:11,dodici:12,tredici:13,
  quattordici:14,quindici:15,sedici:16,diciassette:17,diciotto:18,diciannove:19,venti:20,trenta:30,quaranta:40,cinquanta:50,sessanta:60,
  settanta:70,ottanta:80,novanta:90,vent:20,trent:30,quarant:40,cinquant:50,sessant:60,settant:70,ottant:80,novant:90};
const NUMW_K=Object.keys(NUMW).sort((a,b)=>b.length-a.length);
function wordNum(w){
  let s=String(w).toLowerCase().replace(/[èé]/g,'e');if(!/^[a-z]{2,}$/.test(s))return null;
  let tot=0,cur=0,any=false;
  while(s){
    if(s.startsWith('mila')){tot+=(cur||1)*1000;cur=0;s=s.slice(4);any=true;continue}
    if(s.startsWith('mille')){tot+=1000;s=s.slice(5);any=true;continue}
    if(s.startsWith('cento')){cur=(cur||1)*100;s=s.slice(5);any=true;continue}
    const k=NUMW_K.find(x=>s.startsWith(x)&&(NUMW[x]%10!==0||x.endsWith('i')||x.endsWith('a')||/^(uno|otto)/.test(s.slice(x.length))));
    if(!k)return null;cur+=NUMW[k];s=s.slice(k.length);any=true;
  }
  return any?tot+cur:null;
}
const WEEK_IT=['domenica','lunedi','martedi','mercoledi','giovedi','venerdi','sabato'];
const QUICK_FILL=new Set('ho abbiamo speso spesi spesa pagato pagati pagata comprato comprata preso presa ricevuto incassato euro eur euri centesimi cent per al allo alla ai agli alle da dal dalla dai di del della dei in nel nella a e il lo la i gli le un una uno oggi ieri'.split(' '));
function parseQuick(raw){
  const src=String(raw||'').replace(/€/g,' euro ').replace(/(\d)\s*(euro|eur)\b/gi,'$1 euro').replace(/\s+/g,' ').trim();
  if(!src)return null;
  const tk=src.split(' '),low=tk.map(t=>t.toLowerCase().replace(/[.,;:!?]+$/,'').replace(/[àá]/g,'a').replace(/[èé]/g,'e').replace(/[ìí]/g,'i').replace(/[òó]/g,'o').replace(/[ùú]/g,'u'));
  const used=new Set(),T=new Date();let date='',badDate='';
  const numAt=i=>{const w=low[i];if(w==null)return null;if(/^\d+(?:[.,]\d{1,2})?$/.test(w)||/^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(w))return{v:parseNum(w),d:true,dec:/[.,]\d{1,2}$/.test(w)};const n=wordNum(w);return n!=null?{v:n,d:false}:null};
  // data
  for(let i=0;i<low.length;i++){const w=low[i];
    if(w==='oggi'){date=todayStr();used.add(i)}
    // «il 15»: giorno del mese in corso (o del mese scorso, se il 15 deve ancora venire)
    else if(w==='il'&&/^\d{1,2}$/.test(low[i+1]||'')&&+low[i+1]>=1&&+low[i+1]<=31&&!/^(euro|eur|euri)$/.test(low[i+2]||'')&&!MESI_IT.includes(low[i+2]||'')){
      let dd=new Date(T.getFullYear(),T.getMonth(),+low[i+1]);if(dd>T)dd=new Date(T.getFullYear(),T.getMonth()-1,+low[i+1]);
      if(dd.getDate()===+low[i+1]){date=isoDate(dd);used.add(i);used.add(i+1)}
      else if(!badDate){badDate='il '+low[i+1];used.add(i);used.add(i+1)}}
    else if(w==='ieri'){date=isoDate(new Date(T.getFullYear(),T.getMonth(),T.getDate()-1));used.add(i);if(low[i-1]==="l'altro"||low[i-1]==='altro'){date=isoDate(new Date(T.getFullYear(),T.getMonth(),T.getDate()-2));used.add(i-1);if(low[i-2]==='l')used.add(i-2)}}
    else if(w==='altroieri'||w==="l'altroieri"||w==='avantieri'){date=isoDate(new Date(T.getFullYear(),T.getMonth(),T.getDate()-2));used.add(i)}
    else if(WEEK_IT.includes(w)){const back=(T.getDay()-WEEK_IT.indexOf(w)+7)%7;date=isoDate(new Date(T.getFullYear(),T.getMonth(),T.getDate()-back));used.add(i);if(['lunedi','martedi','mercoledi','giovedi','venerdi','sabato','domenica'].includes(w)&&['scorso','scorsa'].includes(low[i+1]))used.add(i+1)}
    else{const mi=MESI_IT.indexOf(w);
      if(mi>=0&&i>0&&/^\d{1,2}$/.test(low[i-1])&&+low[i-1]>=1&&+low[i-1]<=31){let Y=T.getFullYear();const dd=new Date(Y,mi,+low[i-1]);if(dd>T)Y--;
        const rd=realDate(Y,mi+1,+low[i-1]);if(rd)date=rd;else if(!badDate)badDate=low[i-1]+' '+w;used.add(i);used.add(i-1);if(low[i-2]==='il')used.add(i-2)}
      else{const m=w.match(/^(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?$/);
        if(m&&+m[2]>=1&&+m[2]<=12&&+m[1]>=1&&+m[1]<=31){let Y=m[3]?(m[3].length===2?2000+ +m[3]:+m[3]):T.getFullYear();if(!m[3]&&new Date(Y,+m[2]-1,+m[1])>T)Y--;
          const rd=realDate(Y,+m[2],+m[1]);if(rd)date=rd;else if(!badDate)badDate=w;used.add(i)}}}}
  // importo: prima quello vicino a "euro", poi un numero scritto in cifre, poi in lettere
  const cands=[];
  for(let i=0;i<low.length;i++){
    if(used.has(i))continue;const n=numAt(i);if(!n)continue;
    let v=n.v,j=i+1,euroMk=false;const take=[i];
    if(low[j]==='euro'||low[j]==='eur'||low[j]==='euri'){euroMk=true;take.push(j);j++}
    if(low[i-1]==='euro'&&!euroMk){euroMk=true;take.push(i-1)}
    if(low[j]==='e'&&low[j+1]==='mezzo'){v+=.5;take.push(j,j+1)}
    else if(low[j]==='e'&&Number.isInteger(v)){const c=numAt(j+1);if(c&&c.v<100&&Number.isInteger(c.v)&&(euroMk||!c.d||/^\d{2}$/.test(low[j+1]))){v+=c.v/100;take.push(j,j+1);if(/^cent/.test(low[j+2]||''))take.push(j+2)}}
    else if(/^cent/.test(low[j]||'')&&!euroMk){v=v/100;take.push(j)}
    if(!euroMk&&!n.d&&/^(un|una|uno)$/.test(low[i]))continue;  // "una pizza": non è un importo
    if(n.d&&/^\d{1,2}$/.test(low[i])&&low[i-1]==='il'&&!euroMk)continue;
    // un intero seguito da «persone», «biglietti», «pizze»… è una quantità, non l'importo («pizza 4 persone 60» = 60 €)
    const qty=!euroMk&&!n.dec&&QTY_RX.test(low[Math.max(...take)+1]||'');
    cands.push({v:round2(v),take,score:(euroMk?2:0)+(n.d?1:0)+(n.dec?.5:0)-(qty?.6:0)});   // «2 caffè 2,40»: vince l'importo con i decimali
  }
  // a parità vince il numero più grande (le quantità sono piccole: «spesa 45 corso 2»); il dubbio resta segnalato in «alt»
  cands.sort((a,b)=>b.score-a.score||b.v-a.v);
  const best=cands[0];if(best)best.take.forEach(k=>used.add(k));
  const alt=best&&!(best.score>=2)&&cands.find(c=>c!==best&&c.score===best.score&&c.v!==best.v);
  // entrata o spesa
  const kind=low.some(w=>/^(ricevut[oia]|incassat[oia]|entrata|stipendio|rimborso|accredito|bonifico)$/.test(w))&&!low.some(w=>/^(speso|pagat[oia]|spesa)$/.test(w))?'inc':'exp';
  // conto: "con la carta", "in contanti", "col bancomat"
  let acc='';
  if(state.accounts.length)for(let i=0;i<low.length&&!acc;i++){
    if(used.has(i))continue;const a=state.accounts.find(x=>nrm(x.name).split(' ').some(p=>p.length>=4&&p===nrm(low[i])));
    if(a){acc=a.id;used.add(i);for(const k of[i-1,i-2])if(['con','col','in','la','il','tramite','coi'].includes(low[k]))used.add(k)}}
  // nota: quello che resta, senza parole di riempimento all'inizio e alla fine
  let rest=tk.map((t,i)=>used.has(i)?null:t).filter(Boolean),rl=rest.map(t=>t.toLowerCase().replace(/[.,;:!?]+$/,''));
  rest=rest.filter((t,i)=>!/^(ho|abbiamo|speso|spesi|pagato|pagati|pagata|ricevuto|incassato|euro|eur)$/.test(rl[i]));
  while(rest.length&&QUICK_FILL.has(rest[0].toLowerCase().replace(/[.,;:!?]+$/,'')))rest.shift();
  while(rest.length&&QUICK_FILL.has(rest[rest.length-1].toLowerCase().replace(/[.,;:!?]+$/,'')))rest.pop();
  let note=rest.join(' ').replace(/[,;:]+$/,'').trim();
  if(note)note=note[0].toUpperCase()+note.slice(1);
  const ch=chainOf(note),cat=kind==='exp'&&note?(guessCategory(note)||(ch?catForKw(ch.kw):'')):'';
  return{amount:best?best.v:null,date,note:note.slice(0,80),cat,acc,kind,...(alt?{alt:alt.v}:{}),...(badDate&&!date?{badDate}:{})};
}
const QTY_RX=/^(persone|persona|pers|biglietti|biglietto|pizze|birre|birra|caffe|cappuccini|cornetti|brioche|panini|bambini|adulti|amici|ospiti|coperti|ingressi|posti|pezzi|pezzo|pz|porzioni|bottiglie|confezioni|pacchi|scatole|ore|giorni|notti|mesi|settimane|volte|kg|chili|grammi|gr|litri|lt)$/;
// Applica la frase al modulo di aggiunta
function applyQuick(text,force){
  const q=parseQuick(text);if(!q||!(q.amount>0))return false;
  if(!force&&parseNum($('aAmount').value)>0)return false;
  if(q.kind!==addKind)setKind(q.kind);
  $('aAmount').value=numIn(q.amount);$('aNote').value=q.note;
  if(q.date)$('aDate').value=q.date;
  if(q.cat&&q.kind==='exp'&&!catTouched){$('aCat').value=q.cat;$('aCat').dataset.prev=q.cat;$('aCat').classList.add('sugg');setTimeout(()=>$('aCat').classList.remove('sugg'),1200)}
  if(q.acc&&!$('aAccWrap').hidden&&[...$('aAcc').options].some(o=>o.value===q.acc))$('aAcc').value=q.acc;
  const parts=[euro(q.amount),q.kind==='inc'?'entrata':q.cat||'',q.note,q.date&&q.date!==todayStr()?itDate(q.date):''].filter(Boolean);
  $('aQuickHint').textContent='✓ Ho capito: '+parts.join(' · ')+(q.alt!=null?` (${numIn(q.alt)} non è l\u2019importo? se sbaglio, correggi)`:'')+(q.badDate?` · ⚠ la data «${q.badDate}» non esiste: correggila`:'')+' — controlla e premi Aggiungi';$('aQuickHint').hidden=false;
  clearTimeout(applyQuick.t);applyQuick.t=setTimeout(()=>{$('aQuickHint').hidden=true},6000);
  try{sizeAmt();renderCatPick();updAddBtn();renderFreq?.()}catch{}   // riquadri, pulsante e importo mostrano subito quello che ho capito
  applyQuick.doubt=q.alt!=null||q.badDate?q:null;
  return q;
}
// Dettatura con il microfono (dove il browser la offre: Chrome su Android e computer, Safari)
const SpeechRec=window.SpeechRecognition||window.webkitSpeechRecognition;
let micRec=null;
function listen(btn,onText){
  if(!SpeechRec)return;
  if(micRec){micRec.abort();return}
  const r=new SpeechRec();micRec=r;r.lang='it-IT';r.interimResults=false;r.maxAlternatives=1;
  btn.classList.add('listening');btn.setAttribute('aria-pressed','true');
  r.onresult=ev=>{const t=ev.results?.[0]?.[0]?.transcript||'';if(t)onText(t)};
  r.onerror=ev=>{toast(ev.error==='not-allowed'||ev.error==='service-not-allowed'?'Permesso del microfono negato: attivalo nelle impostazioni del browser':ev.error==='network'?'La dettatura del browser ha bisogno di internet: usa il microfono della tastiera':ev.error==='no-speech'?'Non ho sentito nulla: riprova':'Dettatura non disponibile: usa il microfono della tastiera')};
  r.onend=()=>{micRec=null;btn.classList.remove('listening');btn.setAttribute('aria-pressed','false')};
  try{r.start()}catch{micRec=null;btn.classList.remove('listening')}
}

// ---------- Modalità privata: importi nascosti con un tocco ----------
function setPriv(on,quiet){
  privOn=!!on;document.body.classList.toggle('priv',privOn);
  for(const b of document.querySelectorAll('.privBtn')){b.setAttribute('aria-pressed',privOn);b.title=privOn?'Mostra gli importi':'Nascondi gli importi (quando mostri l’app a qualcuno)';b.innerHTML=privOn?EYE_OFF:EYE_ON}
  if(state&&!quiet){render();if(miniOn)renderMini()}
}
const EYE_ON='<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const EYE_OFF='<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M9.9 4.24A9 9 0 0 1 12 4c6.5 0 10 8 10 8a17 17 0 0 1-2.16 3.19M6.6 6.6A17 17 0 0 0 2 12s3.5 8 10 8a9.7 9.7 0 0 0 5.4-1.6M14.1 14.1a3 3 0 1 1-4.2-4.2M2 2l20 20"/></svg>';

// ---------- Widget "Oggi" (pagina piccola da mettere nella schermata Home: ?view=oggi) ----------
let miniOn=false,miniLast=null;
function startMini(){
  miniOn=true;document.documentElement.classList.add('miniMode');$('miniView').hidden=false;
  document.title='Oggi · Budget Flow';$('mvMic').hidden=!SpeechRec;renderMini();
}
function exitMini(){
  miniOn=false;document.documentElement.classList.remove('miniMode');$('miniView').hidden=true;
  document.title='Budget Flow';history.replaceState(null,'',location.pathname+location.hash);render();
}
function renderMini(){
  const a=dailyAllowance(),today=todayStr(),ex=state.expenses.filter(e=>e.date===today).sort((p,q)=>q.u-p.u);
  // D77: con la quota del giorno, «spesi» è lo stesso numero della Home (rate e ricorrenti di oggi non sono «spese di oggi»):
  // prima qui c'era tutto il giorno, es. «Quota 1.100 € · spesi 805 €» accanto a «puoi spendere ancora 1.095 €»
  const spent=a?a.spentToday:round2(ex.reduce((s,e)=>s+e.amount,0));
  $('mvDate').textContent=new Date().toLocaleDateString('it-IT',{weekday:'long',day:'numeric',month:'long'});
  if(!a){$('mvLabel').textContent='Spesi oggi';$('mvVal').textContent=euro(spent);$('mvVal').className='num';
    $('mvInfo').textContent='Inserisci i budget o lo stipendio per sapere quanto puoi spendere ogni giorno.'}
  else if(a.avail<=0){$('mvLabel').textContent='Disponibile del mese finito';$('mvVal').textContent=euro(round2(a.avail-a.spentToday));$('mvVal').className='num neg';$('mvInfo').textContent=`Spesi oggi ${euro(spent)}`}
  else if(a.left>=0){$('mvLabel').textContent=a.spentToday?'Oggi puoi spendere ancora':'Oggi puoi spendere';$('mvVal').textContent=euro(a.left);$('mvVal').className='num pos';
    $('mvInfo').textContent=`Quota di oggi ${euro(a.perDay)} · spesi ${euro(spent)}`}
  else{$('mvLabel').textContent='Oggi hai superato la quota di';$('mvVal').textContent=euro(-a.left);$('mvVal').className='num neg';
    $('mvInfo').textContent=`Quota ${euro(a.perDay)} · spesi ${euro(spent)}${a.tomorrow!=null?` · da domani ${euro(Math.max(0,a.tomorrow))} al giorno`:''}`}
  $('mvList').innerHTML=ex.length?ex.slice(0,4).map(e=>`<div class="mvRow"><span>${esc(e.note||e.category)}</span><b class="num">${euro(e.amount)}</b></div>`).join('')+(ex.length>4?`<div class="muted mvMore">e altre ${ex.length-4}</div>`:''):'<div class="muted mvMore">Nessuna spesa oggi.</div>';
}
async function miniAdd(ev){
  ev.preventDefault();
  const q=parseQuick($('mvText').value);
  if(!q||!(q.amount>0)){$('mvHint').textContent='Scrivi anche l’importo, es. "12 euro bar" o "ieri 20 benzina".';$('mvText').focus();return}
  // stessi controlli del pannello Aggiungi: importo massimo e data che esiste
  if(q.amount>MAX_AMT){$('mvHint').textContent='Importo troppo alto: al massimo 1.000.000 €.';$('mvText').focus();return}
  if(q.badDate){$('mvHint').textContent=`La data «${q.badDate}» non esiste: correggila.`;$('mvText').focus();return}
  const e={id:newId(),date:q.date||todayStr(),amount:q.amount,note:q.note,u:now()};
  let kind='expenses';
  if(q.kind==='inc')kind='incomes';
  else e.category=q.cat||suggestCat(q.note)||(state.cats.includes('Altro')?'Altro':state.cats[0]);
  if(q.acc)e.acc=q.acc;
  state[kind].push(e);idxValid=false;persist();miniLast=e.id;
  $('mvText').value='';
  $('mvHint').innerHTML=`✓ Aggiunta: <b>${euro(e.amount)}</b> · ${esc(kind==='incomes'?'entrata':e.category)}${e.note?' · '+esc(e.note):''}${e.date!==todayStr()?' · '+itDate(e.date):''} <button class="small ghost" id="mvUndo">Annulla</button> <button class="small ghost" id="mvEdit">Modifica</button>`;
  renderMini();
}

// ---------- Archivio documenti: garanzie, contratti, cedolini, polizze ----------
const DOC_T={garanzia:['🛡','Garanzia'],contratto:['📝','Contratto'],polizza:['☂️','Polizza'],ricevuta:['🧾','Ricevuta / fattura'],cedolino:['💶','Cedolino'],altro:['📄','Altro']};
let docFilter='',docEditing=null,docFileNew=null;
function docItems(){
  const L=state.docs.map(d=>({...d,src:'doc'}));
  for(const[k,p]of Object.entries(state.payslips))L.push({id:'ps:'+k,title:'Cedolino '+itYm(k),type:'cedolino',date:k+'-01',expiry:'',exp:'',note:p.read?.net?`Netto ${euro(p.read.net)}`:'',file:p,src:'ps',key:k});
  return L;
}
const docDays=d=>d.expiry?Math.round((new Date(d.expiry+'T12:00:00')-new Date(todayStr()+'T12:00:00'))/864e5):null;
function renderDocs(){
  if(!$('docList'))return;
  const q=nrm($('docQ').value),all=docItems();
  const L=all.filter(d=>(!docFilter||d.type===docFilter)&&(!q||nrm(`${d.title} ${DOC_T[d.type][1]} ${d.note} ${d.exp?expLabel(d.exp):''}`).includes(q)))
    .sort((a,b)=>(b.date||'').localeCompare(a.date||'')||a.title.localeCompare(b.title));
  document.querySelectorAll('#docTypes button').forEach(b=>{const on=b.dataset.dt===docFilter;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
  const soon=all.filter(d=>{const n=docDays(d);return n!=null&&n<=30});
  $('docAlert').hidden=!soon.length;
  $('docAlert').innerHTML=soon.map(d=>{const n=docDays(d);return`<div>${n<0?'⛔':'⏰'} <b>${esc(d.title)}</b> ${n<0?`è scaduto il ${itDate(d.expiry)}`:n===0?'scade oggi':`scade tra ${n} ${n===1?'giorno':'giorni'} (${itDate(d.expiry)})`}</div>`}).join('');
  $('docCount').textContent=all.length?`${all.length} ${all.length===1?'documento':'documenti'}`:'';
  $('docList').innerHTML=L.length?L.slice(0,200).map(d=>{const[ic,tn]=DOC_T[d.type],n=docDays(d);
    const sub=[tn,d.date&&d.src==='doc'?itDate(d.date):'',d.expiry?(n<0?`<span class="neg">scaduto il ${itDate(d.expiry)}</span>`:`<span class="${n<=30?'warnTxt':''}">scade il ${itDate(d.expiry)}</span>`):'',
      d.exp?`<a href="#" data-doc-exp="${esc(d.exp)}">🔗 ${esc(expLabel(d.exp))}</a>`:'',esc(d.note)].filter(Boolean).join(' · ');
    return`<div class="item docItem"><span class="l"><span class="av" aria-hidden="true">${ic}</span><span><span class="t">${esc(d.title)}</span><span class="muted">${sub}</span></span></span>
      <span class="acts">${d.file?`<button class="small" data-doc-open="${esc(d.id)}">Apri</button>`:''}${d.src==='doc'?`<button class="small" data-doc-edit="${esc(d.id)}">Modifica</button><button class="small danger" data-doc-del="${esc(d.id)}" aria-label="Elimina ${esc(d.title)}">✕</button>`:`<button class="small" data-doc-anno="${esc(d.key)}">Anno</button>`}</span></div>`}).join('')
    :`<div class="empty">${all.length?'Nessun documento trovato.':'Nessun documento. Aggiungi garanzie, contratti e polizze: li ritrovi qui con la ricerca e ti avviso prima che scadano.'}</div>`;
}
function expLabel(id){const{e}=findItem(id);return e?`${e.note||e.category} ${euro(e.amount)} del ${itDate(e.date)}`:'spesa eliminata'}
function openDoc(id,expId){
  const d=id?state.docs.find(x=>x.id===id):null;docEditing=d?d.id:null;docFileNew=null;
  $('docTitle2').textContent=d?'Modifica documento':'Nuovo documento';
  $('doTitle').value=d?.title||'';$('doType').value=d?.type||'garanzia';$('doDate').value=d?.date||todayStr();$('doExp').value=d?.expiry||'';$('doNote').value=d?.note||'';
  const ex=expId||d?.exp||'';
  const recent=state.expenses.slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,250);
  if(ex&&!recent.some(e=>e.id===ex)){const{e}=findItem(ex);if(e)recent.unshift(e)}
  $('doLink').innerHTML='<option value="">Nessuna</option>'+recent.map(e=>`<option value="${esc(e.id)}">${itDate(e.date)} · ${esc((e.note||e.category).slice(0,40))} · ${euro(e.amount)}</option>`).join('');
  $('doLink').value=ex;
  if(expId&&!d){const{e}=findItem(expId);if(e){$('doTitle').value=e.note||e.category;$('doDate').value=e.date}}
  $('doFileInfo').textContent=d?.file?`📎 ${d.file.name} (${Math.max(1,Math.round(d.file.size/1024))} KB)`:'Nessun file';
  $('doFileDel').hidden=!d?.file;
  $('docDlg').showModal();
}
async function docPickFile(f){
  if(!f)return;
  try{
    if(f.type==='application/pdf'||/\.pdf$/i.test(f.name)){
      if(f.size>8*1024*1024&&!confirm('Il PDF supera gli 8 MB: la sincronizzazione sarà lenta. Continuare?'))return;
      const data=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(r.error);r.readAsDataURL(f)});
      docFileNew={data:'data:application/pdf;base64,'+data.slice(data.indexOf(',')+1),size:f.size,name:f.name.slice(0,80),mime:'application/pdf'};
    }else if(f.type.startsWith('image/')){const img=await compressImage(f,2400,.85);docFileNew={data:img.data,size:img.size,name:(f.name||'foto').slice(0,80),mime:imgMime(img.data,'image/jpeg')}}
    else{toast('Scegli un PDF o una foto');return}
    $('doFileInfo').textContent=`📎 ${docFileNew.name} (${Math.max(1,Math.round(docFileNew.size/1024))} KB) — nuovo`;$('doFileDel').hidden=false;
    if(!$('doTitle').value.trim())$('doTitle').value=f.name.replace(/\.[a-z0-9]+$/i,'').replace(/[_-]+/g,' ').slice(0,60);
  }catch(err){toast('File non leggibile: '+(err.message||err))}
}
async function saveDoc(ev){
  ev.preventDefault();
  const title=$('doTitle').value.replace(/\s+/g,' ').trim();if(!title){invalid($('doTitle'),'Scrivi un titolo');return}
  const old=docEditing?state.docs.find(x=>x.id===docEditing):null;
  const d={...(old||{id:newId()}),title:title.slice(0,60),type:$('doType').value,date:$('doDate').value,expiry:$('doExp').value,exp:$('doLink').value,note:$('doNote').value.trim().slice(0,200),u:old?nowFor(old):now()};
  if(d.expiry&&d.date&&d.expiry<d.date){invalid($('doExp'),'La scadenza è prima della data');return}
  if(docFileNew===false){delete d.file}
  else if(docFileNew){const fid=`pdf_doc_${d.id.replace(/[^\w-]/g,'')}_${Date.now()}`,file={fid,size:docFileNew.size,name:docFileNew.name,mime:docFileNew.mime};
    try{await idb.put(fid,docFileNew.data)}catch{file.data=docFileNew.data}d.file=file}
  if(old)state.docs[state.docs.indexOf(old)]=d;else state.docs.push(d);
  if(sync&&docFileNew!==null){sync.pdfDirty=true;writeJSON(SYNC_KEY,sync)}
  $('docDlg').close();save();if($('modal').open)renderEditDocs($('eId').value);toast(old?'Documento aggiornato':'Documento salvato');
}
function delDoc(id){
  const i=state.docs.findIndex(x=>x.id===id);if(i<0)return;const d=state.docs[i];
  if(!confirm(`Eliminare «${d.title}»${d.file?' e il file allegato':''}?`))return;
  state.docs.splice(i,1);tombstone(d.id,d);if(sync){sync.pdfDirty=true;writeJSON(SYNC_KEY,sync)}
  save();toast('Documento eliminato',{label:'Annulla',fn:()=>{d.u=nowFor(d);state.docs.push(d);save()}});
}
// Avvisi di scadenza (Dashboard › Avvisi e consigli)
function docTips(add){
  for(const d of state.docs){const n=docDays(d);if(n==null||n>30||n<-7)continue;
    tipActs.set(`doc:${d.id}:${d.expiry}`,()=>{show('dati');setTimeout(()=>$('docCard').scrollIntoView({block:'start',behavior:SMOOTH()}),60)});
    add({id:`doc:${d.id}:${d.expiry}`,kind:n<0?'alert':'tip',icon:DOC_T[d.type][0],score:n<0?880:700-n,
      act:'Apri',text:`${DOC_T[d.type][1]} <b>${esc(d.title)}</b> ${n<0?`scaduta il ${itDate(d.expiry)}`:n===0?'scade oggi':`scade tra ${n} ${n===1?'giorno':'giorni'}`} (${itDate(d.expiry)}).`})}
}

// ---------- Statistiche per negozio ----------
const STORE_GENERIC=/^(spesa|spese|benzina|carburante|affitto|mutuo|bolletta|bollette|luce|gas|acqua|internet|telefono|stipendio|regalo|regali|varie|altro|extra|cena|pranzo|colazione|caffe|bar|pizza|parcheggio|pedaggio|treno|bus|taxi|medicine|farmaco|visita|parrucchiere)$/;
const storeMemo=new WeakMap();
function storeOf(e){
  const m=storeMemo.get(e);if(m&&m.n===e.note&&m.c===e.category)return m.v;
  const v=storeOf0(e);storeMemo.set(e,{n:e.note,c:e.category,v});return v;
}
function storeOf0(e){
  if(!e.note||e.rec)return null;
  const ch=chainOf(e.note);if(ch)return ch.name;
  const head=e.note.split(/\s[-–·|:(]\s?|[,;(]|\s\d/)[0].trim();
  const w=head.split(/\s+/).slice(0,3).join(' ');const k=nrm(w);
  if(k.length<3||STORE_GENERIC.test(k)||sameCat(w,e.category)||nrm(e.category).split(' ').includes(k))return null;
  return titleCase(w);
}
let storeAll=false;
function renderStores(){
  if(!$('storeList'))return;
  // solo le visite già fatte: le spese in programma (data futura) non sono visite al negozio
  const td=todayStr(),P=gPeriod(),exps=P.months.flatMap(([Y,M])=>expMonth(Y,M)).filter(e=>e.date<=td);
  const by=new Map();
  for(const e of exps){const s=storeOf(e);if(!s)continue;const k=nrm(s);let x=by.get(k);if(!x){x={name:s,tot:0,n:0,last:'',days:new Set()};by.set(k,x)}
    x.tot+=e.amount;x.n++;x.days.add(e.date);if(e.date>x.last)x.last=e.date}
  const L=[...by.values()].sort((a,b)=>b.tot-a.tot),nm=Math.max(1,P.months.length);
  if(!L.length){$('storeList').innerHTML='<div class="empty">Scrivi il negozio nella nota delle spese (es. “Lidl”, “Esselunga”): qui vedrai dove spendi di più, quanto a ogni spesa e quante volte ci vai.</div>';$('storeMore').hidden=true;return}
  const max=L[0].tot,show=storeAll?L.slice(0,40):L.slice(0,8);
  $('storeList').innerHTML=show.map(x=>{const v=x.days.size;
    return`<button class="storeRow" data-store="${esc(x.name)}" title="Vedi le spese da ${esc(x.name)}"><span class="snm"><b>${esc(x.name)}</b><span class="muted">${v} ${v===1?'visita':'visite'}${nm>1?` · ${(v/nm).toLocaleString('it-IT',{maximumFractionDigits:1})} al mese`:''} · in media ${euro(x.tot/v)} · ultima ${itDate(x.last)}</span></span>
      <b class="num">${euro(x.tot)}</b><span class="bar"><i style="width:${(x.tot/max*100).toFixed(1)}%"></i></span></button>`}).join('');
  $('storeMore').hidden=L.length<=8;$('storeMore').textContent=storeAll?'Mostra meno':`Mostra tutti (${L.length})`;
}

function renderEditDocs(id){
  const L=state.docs.filter(d=>d.exp===id);
  $('eDocs').innerHTML=`<span class="muted">📁 ${L.length?L.map(d=>`<a href="#" data-edoc="${esc(d.id)}">${esc(DOC_T[d.type][0]+' '+d.title)}</a>`).join(', '):'Nessun documento collegato'}</span><button type="button" class="small ghost" data-edoc-new>＋ Garanzia / documento</button>`;
}
// ---------- Collegamenti: AI, cedolini, voce, widget, documenti, privacy, negozi ----------
// «Salta al contenuto» (S3: prima era un onclick="…" nell'HTML, che la CSP vieta)
document.querySelector('.skipLink')?.addEventListener('click',ev=>{ev.preventDefault();const m=document.querySelector('main section.tab.active h2,main section.tab.active');if(m){m.tabIndex=-1;m.focus()}});
(()=>{
  on('aiToggle','change',()=>setAi($('aiToggle').checked));
  on('aiChip','click',()=>setAi(!aiOn()));
  on('aiPrefetch','click',()=>aiPrefetch(true));
  on('aiPs','click',pickPayslipAi);on('psRead','click',pickPayslipAi);
  on('psForm','submit',savePs);
  on('psSkip','click',()=>{psCtx=null;$('psDlg').close()});
  on('psMonth','input',psSalLabel);on('psNet','input',psSalLabel);
  $('annualTable').addEventListener('click',async ev=>{
    const b=ev.target.closest('[data-pdf-read]');if(!b)return;
    const key=b.dataset.pdfRead,p=state.payslips[key];if(!p)return;
    const data=await pdfData(p);if(!data){toast('Il file non è ancora su questo dispositivo');return}
    readPayslip({key,p,data,stored:true});
  });
  on('aRecAi','click',()=>{if(pendingReceipt?.data&&!pendingReceipt.pdf)scanReceipt(null,true)});
  // frasi veloci e dettatura
  if(SpeechRec){$('aMic').hidden=false;$('aNote').closest('.noteWrap').classList.add('hasMic')}
  on('aMic','click',()=>listen($('aMic'),t=>{$('aNote').value=t;if(!applyQuick(t,true))$('aNote').dispatchEvent(new Event('input',{bubbles:true}))}));
  on('aNote','change',()=>{if(!(parseNum($('aAmount').value)>0))applyQuick($('aNote').value,false)});
  on('aAmount','change',()=>{const v=$('aAmount').value;if(/\p{L}{2,}/u.test(v))applyQuick(v,true)});
  // widget "Oggi"
  on('mvForm','submit',miniAdd);
  on('mvMic','click',()=>listen($('mvMic'),t=>{$('mvText').value=t;$('mvForm').requestSubmit()}));
  on('mvOpen','click',exitMini);
  on('mvPhoto','click',()=>{exitMini();show('dash');$('btnCam').click()});
  $('miniView').addEventListener('click',ev=>{
    if(ev.target.id==='mvUndo'&&miniLast){removeItem(miniLast,true);miniLast=null;$('mvHint').textContent='Annullata.';renderMini()}
    else if(ev.target.id==='mvEdit'&&miniLast){const id=miniLast;exitMini();show('mov');openEdit(id)}
  });
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&miniOn&&state)renderMini()});
  // importi nascosti
  document.querySelectorAll('.privBtn').forEach(b=>b.addEventListener('click',()=>{setPriv(!privOn);toast(privOn?'Importi nascosti':'Importi visibili')}));
  on('privStart','change',()=>{local.privStart=$('privStart').checked;writeJSON(LOCAL_KEY,local)});
  // documenti
  on('docNew','click',()=>openDoc(null));
  on('docQ','input',renderDocs);
  $('docTypes').addEventListener('click',ev=>{const b=ev.target.closest('[data-dt]');if(!b)return;docFilter=b.dataset.dt;renderDocs()});
  $('docList').addEventListener('click',ev=>{
    const o=ev.target.closest('[data-doc-open]'),e=ev.target.closest('[data-doc-edit]'),d=ev.target.closest('[data-doc-del]'),x=ev.target.closest('[data-doc-exp]'),a=ev.target.closest('[data-doc-anno]');
    if(o){const it=docItems().find(z=>z.id===o.dataset.docOpen);if(it?.file)openAttachment(it.file,it.file.mime||'application/pdf',it.src==='ps'?'il cedolino':'il documento')}
    else if(e)openDoc(e.dataset.docEdit);
    else if(d)delDoc(d.dataset.docDel);
    else if(x){ev.preventDefault();const{e:ex}=findItem(x.dataset.docExp);if(ex)openEdit(ex.id);else toast('La spesa collegata è stata eliminata')}
    else if(a){year=+a.dataset.docAnno.slice(0,4);show('anno')}
  });
  on('docForm','submit',saveDoc);
  on('docCancel','click',()=>$('docDlg').close());
  on('doFileBtn','click',()=>$('doFile').click());
  on('doFile','change',()=>{const f=$('doFile').files[0];$('doFile').value='';docPickFile(f)});
  on('doCam','click',()=>$('doCamIn').click());
  on('doCamIn','change',()=>{const f=$('doCamIn').files[0];$('doCamIn').value='';docPickFile(f)});
  on('doFileDel','click',()=>{docFileNew=false;$('doFileInfo').textContent='Nessun file (verrà tolto quando salvi)';$('doFileDel').hidden=true});
  document.querySelectorAll('[data-do-y]').forEach(b=>b.addEventListener('click',()=>{
    const[Y,M,D]=($('doDate').value||todayStr()).split('-').map(Number);$('doExp').value=isoDate(new Date(Y+ +b.dataset.doY,M-1,D))}));
  $('doCam').hidden=!isTouch();
  $('eDocs').addEventListener('click',ev=>{const a=ev.target.closest('[data-edoc]');if(a){ev.preventDefault();openDoc(a.dataset.edoc);return}
    if(ev.target.closest('[data-edoc-new]'))openDoc(null,$('eId').value)});
  // negozi
  $('storeList').addEventListener('click',ev=>{const b=ev.target.closest('[data-store]');if(!b)return;
    show('mov');$('fCat').value='';$('search').value=b.dataset.store;movLimit=MOV_PAGE;renderMoves();scrollTo(0,0)});
  on('storeMore','click',()=>{storeAll=!storeAll;renderStores()});
})();

// ---------- Selezione multipla (tieni premuto un movimento) ----------
// B76: una sola passata sull'elenco (prima findItem per ogni selezionato: con 10.000 spese «Tutti» impiegava ~0,3 s a ogni tocco)
const selItems=()=>{if(!selIds.size)return[];const M=new Map();
  for(const kind of['expenses','incomes'])for(const e of state[kind])if(selIds.has(e.id)&&!M.has(e.id))M.set(e.id,{e,kind});
  const r=[];for(const id of selIds){const x=M.get(id);if(x)r.push(x)}return r};
function startSel(src,id){
  if(arranging)stopArrange();
  selOn=true;selSrc=src||'moves';selIds=new Set(id?[id]:[]);selLast=id||'';
  document.body.classList.add('selMode');drawSel();
  try{navigator.vibrate?.(12)}catch{}
}
function stopSel(){if(!selOn)return;selOn=false;selIds.clear();document.body.classList.remove('selMode');drawSel()}
function selListIds(src){return src==='moves'?movIds:[...($(src)?.querySelectorAll('button.item[data-id]')||[])].map(b=>b.dataset.id)}
function drawSel(){
  if(selOn&&selIds.size){const all=new Set();for(const e of state.expenses)all.add(e.id);for(const e of state.incomes)all.add(e.id);for(const id of selIds)if(!all.has(id))selIds.delete(id)}
  for(const L of SEL_LISTS){const c=$(L);if(!c)continue;
    for(const b of c.querySelectorAll('button.item[data-id]')){const s=selOn&&selIds.has(b.dataset.id);b.classList.toggle('selected',s);if(selOn)b.setAttribute('aria-pressed',String(s));else b.removeAttribute('aria-pressed')}}
  const bar=$('selBar');bar.hidden=!selOn;if(!selOn)return;
  const it=selItems(),ex=it.filter(x=>x.kind==='expenses'),inc=it.filter(x=>x.kind==='incomes'),n=it.length;
  $('selCount').textContent=n?(n===1?'1 selezionato':n+' selezionati'):'Tocca i movimenti da selezionare';
  $('selSum').textContent=n?[ex.length?'spese '+euro(sum(ex.map(x=>x.e))):'',inc.length?'entrate '+euro(sum(inc.map(x=>x.e))):''].filter(Boolean).join(' · '):'';
  const ids=selListIds(selSrc),allOn=ids.length&&ids.every(id=>selIds.has(id));
  $('selAll').textContent=allOn?'Nessuno':'Tutti'+(ids.length?` (${ids.length})`:'');$('selAll').hidden=!ids.length;
  for(const b of bar.querySelectorAll('[data-sa]'))b.disabled=!n||((b.dataset.sa==='cat'||b.dataset.sa==='ann')&&!ex.length);
  bar.querySelector('[data-sa="acc"]').hidden=!state.accounts.length;
}
function selToggle(id,range){
  if(range&&selLast){const ids=selListIds(selSrc),a=ids.indexOf(selLast),b=ids.indexOf(id);
    if(a>=0&&b>=0){for(const x of ids.slice(Math.min(a,b),Math.max(a,b)+1))selIds.add(x);selLast=id;drawSel();return}}
  if(selIds.has(id))selIds.delete(id);else selIds.add(id);selLast=id;drawSel();
}
function openSelDlg(act){
  const it=selItems();if(!it.length)return;
  const ex=it.filter(x=>x.kind==='expenses'),n=it.length,inc=n-ex.length;selAct=act;
  const what=n===1?'1 movimento':n+' movimenti';
  const T={cat:'Cambia categoria',acc:'Cambia conto',tag:'Etichetta',date:'Cambia data',dup:'Duplica',del:'Elimina'};
  $('sdTitle').textContent=T[act]+' · '+what;
  let body='',info='';
  if(act==='cat'){body=`<label class="f">Nuova categoria<select id="sdCat">${catOptionsHtml(ex[0].e.category)}</select></label>`;
    info=inc?`Vale per ${ex.length===1?'la spesa':'le '+ex.length+' spese'}: ${inc===1?'l’entrata selezionata non ha':'le '+inc+' entrate selezionate non hanno'} categoria.`:''}
  else if(act==='acc'){body=`<label class="f">Conto<select id="sdAcc">${accOptions('', 'Nessun conto')}</select></label>`}
  else if(act==='tag'){const cur=[...new Set(it.map(x=>x.e.tag||''))];
    body=`<label class="f">Etichetta<input id="sdTag" list="tagsDl" maxlength="30" autocomplete="off" placeholder="es. Vacanza Puglia" value="${esc(cur.length===1?cur[0]:'')}"></label>`;
    info='Lascia vuoto per togliere l’etichetta da tutti.'}
  else if(act==='date'){body=`<label class="f">Nuova data<input id="sdDate" type="date" value="${esc(it[0].e.date)}"></label>`;
    info='Tutti i movimenti selezionati andranno in questo giorno.'}
  else if(act==='dup'){body=`<label class="f">Data delle copie<select id="sdDup"><option value="today">Oggi</option><option value="same">Stessa data degli originali</option><option value="next">Stesso giorno del mese dopo</option></select></label>`;
    info='Le foto degli scontrini e le divisioni con altre persone non vengono copiate.'}
  else if(act==='del'){const lk=state.debts.filter(d=>selIds.has(d.exp)&&!d.settled).length;
    info=`Elimini ${what} per ${euro(sum(it.map(x=>x.e)))}.`+(lk?` Spariscono anche ${lk===1?'1 voce':lk+' voci'} in “Chi deve a chi”.`:'')+' Puoi annullare subito dopo.'}
  $('sdBody').innerHTML=body;$('sdInfo').textContent=info;$('sdInfo').hidden=!info;
  $('sdOk').textContent=act==='del'?'Elimina':act==='dup'?'Duplica':'Applica';$('sdOk').classList.toggle('danger',act==='del');
  $('selDlg').showModal();
  requestAnimationFrame(()=>$('sdBody').querySelector('select,input')?.focus());
}
function selApply(ev){
  ev?.preventDefault();
  const act=selAct,it=selItems();
  if(act==='date'&&!DATE_RE.test($('sdDate').value)){invalid($('sdDate'),'Inserisci una data valida');return}
  if(act==='cat'&&!state.cats.includes($('sdCat').value))return;
  $('selDlg').close();if(!it.length)return;
  const snap=it.map(({e,kind})=>({kind,e,o:JSON.parse(JSON.stringify(e))})),annCh=[],debtsBefore=[];
  // 82: si cerca per id: se intanto un'altra scheda ha salvato, le voci in memoria sono nuove e «Annulla» non faceva niente
  const restore=()=>{const by={};for(const k of['expenses','incomes'])by[k]=new Map(state[k].map(x=>[x.id,x]));
    for(const s of snap){const e=by[s.kind].get(s.o.id);if(e)undoRec(e,s.o,s.p)}for(const[b,a]of debtsBefore){const d=state.debts.find(v=>v.id===b.id);if(d)undoRec(d,b,a)}annBack(annCh);idxValid=false;save()};
  let msg='',undo=restore,n=it.length;
  if(act==='cat'){const c=$('sdCat').value;if(!c||!state.cats.includes(c))return;let k=0;for(const{e,kind}of it)if(kind==='expenses'&&e.category!==c){e.category=c;e.u=nowFor(e);k++}
    msg=k?`Categoria “${c}” per ${k===1?'1 spesa':k+' spese'}`:'Erano già tutte in “'+c+'”'}
  else if(act==='acc'){const a=$('sdAcc').value;for(const{e}of it){if(a)e.acc=a;else delete e.acc;e.u=nowFor(e)}msg=a?`Conto “${accOf(a)?.name||''}” per ${n===1?'1 movimento':n+' movimenti'}`:'Conto tolto'}
  else if(act==='tag'){const t=$('sdTag').value.replace(/\s+/g,' ').trim().slice(0,30);for(const{e}of it){if(t)e.tag=t;else delete e.tag;e.u=nowFor(e)}msg=t?`Etichetta “${t}” su ${n===1?'1 movimento':n+' movimenti'}`:'Etichetta tolta'}
  else if(act==='date'){const d=$('sdDate').value;if(!DATE_RE.test(d)){invalid($('sdDate'),'Inserisci una data valida');$('selDlg').showModal();return}
    for(const{e,kind}of it){const dt=e.date;e.date=d;e.u=nowFor(e);if(kind==='expenses')annCh.push(...annMoved(e,dt))}msg=`Spostati al ${itDate(d)}`}
  else if(act==='dup'){const how=$('sdDup').value,today=todayStr(),made=[];
    for(const{e,kind}of it){let date=e.date;
      if(how==='today')date=today;else if(how==='next'){const[Y,M,D]=e.date.split('-').map(Number),nk=nextYm(ym(Y,M)),[ny,nm]=nk.split('-').map(Number);date=`${nk}-${pad(Math.min(D,new Date(ny,nm,0).getDate()))}`}
      const c={...JSON.parse(JSON.stringify(e)),id:newId(),date,u:now()};delete c.rec;delete c.receipt;delete c.split;state[kind].push(c);made.push([c,kind])}
    msg=n===1?'Movimento duplicato':n+' movimenti duplicati';
    undo=()=>{for(const[c,kind]of made){const i=state[kind].findIndex(x=>x.id===c.id);if(i>=0)tombstone(c.id,state[kind].splice(i,1)[0])}idxValid=false;save()}}
  else if(act==='del'){const gone=[];
    // B76: si tolgono tutti in una passata (prima indexOf+splice per ognuno: con migliaia di movimenti quasi mezzo secondo)
    for(const kind of['expenses','incomes']){const del=new Set(it.filter(x=>x.kind===kind).map(x=>x.e));if(!del.size)continue;
      const L=state[kind];let w=0;for(const x of L){if(del.has(x)){tombstone(x.id,x);gone.push([x,kind])}else L[w++]=x}L.length=w}
    const linked=state.debts.filter(d=>selIds.has(d.exp)&&!d.settled);
    if(linked.length){state.debts=state.debts.filter(d=>!linked.includes(d));linked.forEach(d=>tombstone(d.id,d))}
    msg=n===1?'Movimento eliminato':n+' movimenti eliminati';
    undo=()=>{const has={};for(const k of['expenses','incomes','debts'])has[k]=new Set(state[k].map(x=>x.id));   // 86: se intanto è già tornata da un altro dispositivo non si raddoppia
      for(const[e,kind]of gone)if(!has[kind].has(e.id)){e.u=nowFor(e);state[kind].push(e)}for(const d of linked)if(!has.debts.has(d.id)){d.u=nowFor(d);state.debts.push(d)}idxValid=false;save()}}
  // 86: spesa divisa pagata da te: la parte dell'altra persona segue conto e data, come in Modifica (prima i saldi dei conti restavano sbagliati)
  if(act==='acc'||act==='date'){const by=new Map();for(const{e}of it)if(e.split?.paid==='me')by.set(e.id,e);
    if(by.size)for(const d of state.debts){const e=by.get(d.exp);if(!e||d.settled||((d.acc||'')===(e.acc||'')&&d.date===e.date))continue;const b={...d};d.acc=e.acc||'';d.date=e.date;d.u=nowFor(d);debtsBefore.push([b,{...d}])}}
  if(undo===restore)for(const s of snap)s.p=JSON.parse(JSON.stringify(s.e));   // com'è subito dopo: serve a undoRec
  idxValid=false;stopSel();save();
  toast(msg,{label:'Annulla',fn:undo});
}
(()=>{
  // tocco lungo (telefono) o clic destro / Ctrl+clic (computer) per iniziare
  let lpT=0,lpX=0,lpY=0,lpFired=false;
  const inList=t=>{const b=t.closest?.('button.item[data-id]');if(!b)return null;const L=SEL_LISTS.find(id=>$(id)?.contains(b));return L?{b,L}:null};
  document.addEventListener('pointerdown',ev=>{
    lpFired=false;if(ev.pointerType==='mouse')return;const h=inList(ev.target);if(!h)return;
    lpX=ev.clientX;lpY=ev.clientY;clearTimeout(lpT);
    lpT=setTimeout(()=>{lpFired=true;if(selOn)selToggle(h.b.dataset.id);else startSel(h.L,h.b.dataset.id)},480);
  },{passive:true});
  const cancel=()=>clearTimeout(lpT);
  document.addEventListener('pointermove',ev=>{if(Math.abs(ev.clientX-lpX)>10||Math.abs(ev.clientY-lpY)>10)cancel()},{passive:true});
  document.addEventListener('pointerup',cancel,{passive:true});document.addEventListener('pointercancel',cancel,{passive:true});
  document.addEventListener('contextmenu',ev=>{const h=inList(ev.target);if(!h)return;ev.preventDefault();
    cancel();if(lpFired)return;lpFired=true;if(selOn)selToggle(h.b.dataset.id);else startSel(h.L,h.b.dataset.id)});
  document.addEventListener('click',ev=>{
    const h=inList(ev.target);if(!h)return;
    if(lpFired){lpFired=false;ev.preventDefault();ev.stopPropagation();return}
    if(!selOn&&(ev.ctrlKey||ev.metaKey||ev.shiftKey)){ev.preventDefault();ev.stopPropagation();startSel(h.L,h.b.dataset.id);return}
    if(!selOn)return;
    ev.preventDefault();ev.stopPropagation();
    if(selSrc!==h.L&&!selIds.size)selSrc=h.L;
    selToggle(h.b.dataset.id,ev.shiftKey&&h.L===selSrc);
  },true);
  document.addEventListener('keydown',ev=>{
    if(!selOn||document.querySelector('dialog[open]'))return;
    if(ev.key==='Escape'){ev.preventDefault();stopSel()}
    else if((ev.ctrlKey||ev.metaKey)&&ev.key.toLowerCase()==='a'&&!ev.target.closest('input,textarea,select')){ev.preventDefault();for(const id of selListIds(selSrc))selIds.add(id);drawSel()}
    else if(ev.key==='Delete'&&selIds.size&&!ev.target.closest('input,textarea,select'))openSelDlg('del');
  });
  on('btnSel','click',()=>selOn?stopSel():startSel('moves'));
  on('selClose','click',stopSel);
  on('selAll','click',()=>{const ids=selListIds(selSrc);if(ids.length&&ids.every(id=>selIds.has(id)))selIds.clear();else ids.forEach(id=>selIds.add(id));drawSel()});
  $('selBar').addEventListener('click',ev=>{const b=ev.target.closest('[data-sa]');if(!b||b.disabled)return;
    if(b.dataset.sa==='ann'){const ex=selItems().filter(x=>x.kind==='expenses').map(x=>x.e);stopSel();annFromExpenses(ex);return}
    openSelDlg(b.dataset.sa)});
  on('selForm','submit',selApply);
  on('sdCancel','click',()=>$('selDlg').close());
})();

// prima di saltare a un riquadro delle schede lunghe li si disegna tutti una volta, così il salto arriva nel punto giusto
(()=>{const CV=['dati','budget','graf','anno','dash','dom'],siv=Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView=function(o){
    const t=this.closest?.('.tab');
    if(t&&CV.includes(t.id)){if(!t.classList.contains('cvAll')){t.classList.add('cvAll');void t.offsetHeight}clearTimeout(t._cv);t._cv=setTimeout(()=>t.classList.remove('cvAll'),1500)}
    return siv.call(this,o);
  };})();
// ---------- Liste dei movimenti: col dito scorri a sinistra per eliminare, a destra per modificare ----------
(()=>{
  let st=null,eat=false;
  const inList=b=>SEL_LISTS.some(id=>$(id)?.contains(b));
  const clean=()=>{if(!st)return;const{b,bg}=st;b.classList.add('swBack');b.style.transform='';setTimeout(()=>{b.classList.remove('swBack','swiping');bg?.remove()},220);st=null};
  document.addEventListener('pointerdown',ev=>{
    if(ev.pointerType==='mouse'||selOn||st)return;const b=ev.target.closest?.('button.item[data-id]');if(!b||!inList(b))return;
    st={b,x:ev.clientX,y:ev.clientY,dx:0,on:false,pid:ev.pointerId,go:false};
  },{passive:true});
  document.addEventListener('pointermove',ev=>{
    if(!st||ev.pointerId!==st.pid)return;const dx=ev.clientX-st.x,dy=ev.clientY-st.y;
    if(!st.on){
      if(Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)){st=null;return}
      if(Math.abs(dx)<16)return;
      st.on=true;const b=st.b,par=b.parentNode;
      if(getComputedStyle(par).position==='static')par.style.position='relative';
      const bg=document.createElement('div');bg.className='swBg';bg.setAttribute('aria-hidden','true');
      bg.innerHTML='<span class="swE">✎ Modifica</span><span class="swD">Elimina 🗑</span>';
      bg.style.cssText=`top:${b.offsetTop}px;left:${b.offsetLeft}px;width:${b.offsetWidth}px;height:${b.offsetHeight}px`;
      par.insertBefore(bg,b);b.classList.add('swiping');st.bg=bg;
    }
    const w=st.b.offsetWidth,lim=Math.max(-w*.7,Math.min(w*.7,dx)),go=Math.abs(dx)>w*.32;
    st.dx=dx;st.b.style.transform=`translateX(${lim}px)`;
    if(go!==st.go&&go&&navigator.vibrate)try{navigator.vibrate(10)}catch{}
    st.go=go;st.bg.className='swBg '+(dx<0?'del':'edit')+(go?' go':'');
  },{passive:true});
  const up=ev=>{
    if(!st||ev.pointerId!==st.pid)return;
    if(!st.on){st=null;return}
    eat=true;setTimeout(()=>eat=false,400);
    const{b,dx,go}=st,id=b.dataset.id;
    if(!go||ev.type==='pointercancel'){clean();return}
    if(dx<0){b.classList.add('swBack');b.style.transform=`translateX(${-b.offsetWidth}px)`;st=null;setTimeout(()=>removeItem(id),180)}
    else{clean();openEdit(id)}
  };
  document.addEventListener('pointerup',up,{passive:true});document.addEventListener('pointercancel',up,{passive:true});
  // il tocco che chiude uno scorrimento non deve anche aprire la spesa
  document.addEventListener('click',ev=>{if(eat&&ev.target.closest?.('button.item')){eat=false;ev.preventDefault();ev.stopPropagation()}},true);
})();

// ---------- Promemoria serale: «Hai speso qualcosa oggi?» ----------
// La notifica non contiene importi. Ad app chiusa arriva solo dove il browser lo permette (Android, app installata):
// il service worker legge un piccolo file con orario e «oggi c'è già qualcosa?»; altrimenti l'avviso compare all'apertura.
const REM_C='bf-rem',REM_K='./__rem';
const remCfg=()=>({on:!!local.rem?.on,h:+(local.rem?.h||21)});
const remHasToday=()=>{const t=todayStr();return !!(byDate.get(t)?.items.some(e=>!e.rec)||incByDate.get(t)?.items.some(e=>!e.rec))};   // le ricorrenti create da sole non contano
let remT=0,remW=0;
async function remWrite(){
  try{if(!('caches' in window))return;const c=await caches.open(REM_C),old=await c.match(REM_K).then(r=>r?r.json():{}).catch(()=>({}));
    const{on,h}=remCfg();await c.put(REM_K,new Response(JSON.stringify({on,h,last:remHasToday()?todayStr():'',shown:old.shown||''})))}catch{}
}
const remSoon=()=>{clearTimeout(remW);remW=setTimeout(remWrite,1500)};
async function remNotify(){
  try{const reg=await navigator.serviceWorker?.getRegistration();
    if(reg&&Notification.permission==='granted'){await reg.showNotification('Hai speso qualcosa oggi?',{body:'Tocca per segnarlo in Budget Flow',tag:'bf-rem',icon:'icon-192.png',data:{url:'./?do=add'}});return true}}catch{}
  return false;
}
async function remCheck(){
  const{on,h}=remCfg(),t=todayStr();
  if(!on||!state||new Date().getHours()<h||remHasToday()||local.remShown===t||!$('demoBanner').hidden)return;
  local.remShown=t;writeJSON(LOCAL_KEY,local);
  try{const c=await caches.open(REM_C),r=await c.match(REM_K),o=r?await r.json():{};if(o.shown===t)return;o.shown=t;await c.put(REM_K,new Response(JSON.stringify(o)))}catch{}
  if(document.hidden){await remNotify();return}
  toast('Non hai ancora segnato niente oggi',{label:'Aggiungi',fn:()=>{setKind('exp');openAdd()}});
}
function remSchedule(){
  clearTimeout(remT);const{on,h}=remCfg();if(!on)return;
  const n=new Date(),at=new Date(n.getFullYear(),n.getMonth(),n.getDate(),h,0,5);if(at<=n)at.setDate(at.getDate()+1);
  remT=setTimeout(()=>{remCheck();remSchedule()},Math.min(at-n,2**31-1));
}
async function remPeriodic(on){
  try{const reg=await navigator.serviceWorker?.ready;if(!reg||!('periodicSync' in reg))return false;
    if(!on){await reg.periodicSync.unregister('bf-rem');return false}
    const st=await navigator.permissions.query({name:'periodic-background-sync'}).catch(()=>null);
    if(st?.state!=='granted')return false;await reg.periodicSync.register('bf-rem',{minInterval:3600e3});return true}catch{return false}
}
async function renderRem(){
  const{on,h}=remCfg();$('remOn').checked=on;$('remHour').value=String(h);$('remHour').disabled=!on;
  const N=window.Notification?.permission,bg=on?await remPeriodic(true):false;
  $('remHint').textContent=!on?'Quando lo attivi, il telefono può chiederti il permesso per le notifiche.'
    :N==='denied'?'Le notifiche sono bloccate nelle impostazioni del browser: te lo ricordo quando apri l’app.'
    :bg?'Arriva una notifica anche ad app chiusa; l’orario può variare di qualche minuto.'
    :N==='granted'?'La notifica arriva se l’app è aperta o in sottofondo; altrimenti te lo ricordo quando la apri. Ad app chiusa funziona su Android con l’app installata sulla schermata Home.'
    :'Te lo ricordo quando apri l’app dopo quell’ora.';
}
async function remToggle(){
  local.rem={on:$('remOn').checked,h:+$('remHour').value||21};writeJSON(LOCAL_KEY,local);
  if(local.rem.on&&window.Notification?.permission==='default')try{await Notification.requestPermission()}catch{}
  if(!local.rem.on)remPeriodic(false);
  remWrite();remSchedule();renderRem();
}
on('remOn','change',remToggle);on('remHour','change',remToggle);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')setTimeout(()=>{remSchedule();remCheck()},1200)});
// clic sulla notifica con l'app già aperta: il service worker chiede di aprire il pannello Aggiungi
navigator.serviceWorker?.addEventListener('message',ev=>{if(ev.data?.type==='bf-add'&&state){show('dash');setKind('exp');openAdd()}});

// ---------- Home personalizzabile: riquadri in più e pannello "Personalizza la Home" ----------
// I riquadri nuovi partono nascosti: la Home resta com'era finché non li accendi
const HOME_DESC={monthCard:'Le spese di ogni giorno (tocca un giorno per il calendario) e lo stipendio del mese: sempre visibile',todayCard:'Quanto puoi spendere oggi, in grande nel riquadro in alto (spento: in alto torna il saldo del mese)',quickAdd:'Aggiungi spese ed entrate, anche da foto o a voce',
  sumReady:'Appare a inizio mese con il riepilogo del mese finito',tipsCard:'Budget quasi finiti, spese strane, scadenze',upCard:'Bollette, rate e abbonamenti dei prossimi giorni',
  kpiRow:'Spese, media al giorno, proiezione, confronto',askCard:'Fai domande sulle tue spese',chartCard:'Barre delle spese di ogni giorno',
  calRow:'Calendario del mese e movimenti del giorno scelto',catCard:'Quanto hai speso per categoria, con i budget',dashGoals:'Avanzamento dei risparmi',
  accCard:'Saldo di ogni conto',debtCard:'Soldi prestati e da restituire',
  homeRecent:'Gli ultimi movimenti inseriti, da qualsiasi mese',homeBud:'Le categorie con budget che vuoi tenere d’occhio: quanto resta e quanto puoi spendere al giorno',
  homePie:'Grafico a torta delle spese del mese per categoria'};
const homeOpt=()=>local.homeOpt||{};
function setHomeOpt(k,v){local.homeOpt={...homeOpt(),[k]:v};writeJSON(LOCAL_KEY,local);render();if($('homeDlg').open)renderHomeEd()}
const homeOff=id=>!arranging&&dashLayout().off.includes(id);
function renderHomeExtras(){
  if(!homeOff('homeRecent'))renderHomeRecent();
  if(!homeOff('homeBud'))renderHomeBud();
  if(!homeOff('homePie'))renderHomePie();
}
let hrMemo=null;const DF_HR=new Intl.DateTimeFormat('it-IT',{day:'numeric',month:'short'});
function renderHomeRecent(){
  const N=homeOpt().recent||5,today=todayStr(),mk=idxN+'|'+N+'|'+today+'|'+hrGen;
  if(hrMemo&&hrMemo.k===mk&&$('hrList').innerHTML){return}
  const top=[];
  const add=(e,inc)=>{if(top.length<N||(e.date>top[top.length-1].e.date)||(e.date===top[top.length-1].e.date&&(e.u||0)>(top[top.length-1].e.u||0))){
    top.push({e,inc});top.sort((a,b)=>b.e.date.localeCompare(a.e.date)||(b.e.u||0)-(a.e.u||0));if(top.length>N)top.pop()}};
  /* Prima un giro leggero per trovare la soglia: la N-esima data più recente (doppioni compresi) fino a oggi.
     Una spesa più vecchia della soglia non può entrare tra le ultime N (ce ne sono già N con data più recente),
     quindi il confronto completo si fa solo sulle poche rimaste, nello stesso ordine di prima: stesso risultato.
     Prima, con l'archivio in ordine di data, quasi ogni spesa entrava nella lista e la faceva riordinare (11.000 volte). */
  const ds=[];let okD=true;
  const feed=d=>{if(d>today)return;if(okD&&!DATE_RE.test(d))okD=false;
    if(ds.length<N){let i=ds.length;ds.push(d);while(i>0&&ds[i-1]>d){ds[i]=ds[i-1];i--}ds[i]=d}
    else if(d>ds[0]){let i=0;while(i+1<N&&ds[i+1]<d){ds[i]=ds[i+1];i++}ds[i]=d}};
  for(const e of state.expenses)feed(e.date);
  for(const e of state.incomes)feed(e.date);
  const lo=okD&&ds.length>=N?ds[0]:'';   // date fuori formato (mai viste): si fa il giro completo come prima
  for(const e of state.expenses)if(e.date<=today&&e.date>=lo)add(e,false);
  for(const e of state.incomes)if(e.date<=today&&e.date>=lo)add(e,true);
  const DF=DF_HR;hrMemo={k:mk};
  $('hrList').innerHTML=top.length?top.map(({e,inc})=>{const d=DF.format(new Date(e.date+'T12:00:00'));
    return inc?itemHtml(e,e.note||'Entrata','Entrata · '+d,true):itemHtml(e,e.note||e.category,(e.note?e.category+' · ':'')+d)}).join('')
    :'<div class="empty">I movimenti che aggiungi appariranno qui.<br><button type="button" class="primary" data-hr-add style="margin-top:var(--sp-2h)">＋ Aggiungi una spesa</button></div>';   // A1-9: stato vuoto con il pulsante, come in Movimenti
}
function budPins(){
  const all=[...activeBudgets().map(([c,b])=>({k:'c:'+c,name:c,b:effB('c:'+c,b),col:catColor(c),v:catMonth(c)})),
    ...(hasGroups()?sortedGroups().filter(g=>g.budget>0).map(g=>({k:'g:'+g.id,name:(g.icon?g.icon+' ':'')+g.name,b:effB('g:'+g.id,g.budget),col:groupColor(g),v:groupSpent(g)})):[])];
  const pin=homeOpt().bud;
  if(Array.isArray(pin)&&pin.length){const L=pin.map(k=>all.find(x=>x.k===k)).filter(Boolean);if(L.length)return{all,list:L}}
  return{all,list:[...all].sort((a,b)=>budPct(b)-budPct(a)).slice(0,3)};
}
// A76: % del budget anche quando il riporto negativo lo porta a 0 (prima «NaN%» o «Infinity%» nel cerchio della Home)
function budPct(x){return x.b>0?x.v/x.b*100:x.v>0?100:0}
function renderHomeBud(){
  const{all,list}=budPins();
  if(!all.length){$('hbList').innerHTML=`<div class="empty">Non hai ancora budget. <button class="small" data-goto-tab="budget">Imposta un budget</button></div>`;return}
  const nowD=new Date(),cur=y===nowD.getFullYear()&&m===nowD.getMonth()+1,dim=new Date(y,m,0).getDate(),left=cur?dim-nowD.getDate()+1:0;
  $('hbList').innerHTML=list.map(x=>{
    const p=budPct(x),rest=x.b-x.v,over=rest<0,col=over?'var(--neg)':p>=80?'var(--warn)':x.col,R=22,C=2*Math.PI*R;
    const sub=over?`<span class="neg num">Superato di ${euro(-rest)}</span>`:cur&&left?`<span class="muted num">${euro(rest/left)} al giorno per ${left===1?'oggi':left+' giorni'}</span>`:`<span class="muted num">${cur?'':'Mese '+(new Date(y,m-1,1)>nowD?'futuro':'concluso')}</span>`;
    return`<div class="hbRow"><svg class="hbRing" viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="${R}" class="trk"/><circle cx="28" cy="28" r="${R}" stroke="${col}" stroke-dasharray="${(Math.min(p,100)/100*C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 28 28)"/><text x="28" y="32" text-anchor="middle">${Math.round(p)}%</text></svg>
      <span class="hbTxt"><b>${esc(x.name)}</b><span class="num">${over?'':'Restano '}<b class="${over?'neg':''}">${over?euro(x.v)+' spesi':euro(rest)}</b> di ${euro(x.b)}</span>${sub}</span></div>`}).join('');
}
function renderHomePie(){
  const map=new Map();for(const e of expMonth())map.set(e.category,(map.get(e.category)||0)+e.amount);
  const tot=sum([...map.values()].map(amount=>({amount})));
  if(!tot){$('hpBox').innerHTML='<div class="empty">Le spese del mese appariranno qui.</div>';return}
  let arr=[...map].sort((a,b)=>b[1]-a[1]);
  if(arr.length>6){const rest=arr.slice(5).reduce((s,x)=>s+x[1],0);arr=[...arr.slice(0,5),['',rest]]}
  const R=42,C=2*Math.PI*R;let off=0,segs='';
  for(const[c,v]of arr){const len=v/tot*C;segs+=`<circle cx="60" cy="60" r="${R}" stroke="${c?catColor(c):'var(--faint)'}" stroke-dasharray="${Math.max(len-1.2,.5).toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 60 60)"><title>${esc(c||'Altre')}: ${euro(v)}</title></circle>`;off+=len}
  $('hpBox').innerHTML=`<svg class="hpDonut" viewBox="0 0 120 120" role="img" aria-label="Spese di ${MONTHS[m-1]} per categoria">${segs}<text x="60" y="57" text-anchor="middle" class="l">${MONTHS[m-1]}</text><text x="60" y="73" text-anchor="middle" class="v">${euro(tot)}</text></svg>
    <div class="hpLeg">${arr.map(([c,v])=>`<button type="button" class="hpRow"${c?` data-hp-cat="${esc(c)}"`:' disabled'}><i style="background:${c?catColor(c):'var(--faint)'}"></i><span>${esc(c||'Altre categorie')}</span><span class="muted num">${pct1(v/tot*100)}</span><b class="num">${euro(v)}</b></button>`).join('')}</div>`;
}
// pannello "Personalizza la Home"
function renderHomeEd(){
  const L=dashLayout();$('heInline').checked=addInline();
  $('heList').innerHTML=L.order.map((id,i)=>{const nm=(DASH_PARTS.find(x=>x[0]===id)||[])[1]||id,off=L.off.includes(id),fixed=HOME_FIXED.includes(id),isNew=HOME_NEW_OFF.includes(id);
    let opt='';
    if(!off&&id==='homeRecent')opt=`<label class="heOpt">Quanti<select data-he-recent>${[3,5,8,10].map(n=>`<option${(homeOpt().recent||5)===n?' selected':''}>${n}</option>`).join('')}</select></label>`;
    if(!off&&id==='homeBud'){const{all}=budPins(),pin=homeOpt().bud||[];
      opt=all.length?`<div class="heOpt heBud"><span>Quali budget? ${pin.length?'':'<i>(automatico: i 3 più usati)</i>'}</span>${all.map(x=>`<label class="heChip"><input type="checkbox" data-he-bud="${esc(x.k)}"${pin.includes(x.k)?' checked':''}>${esc(x.name)}</label>`).join('')}</div>`:'<div class="heOpt muted">Imposta prima un budget nella scheda Piani.</div>'}
    return`<div class="heRow${off?' off':''}"><label class="heSw"><input type="checkbox" role="switch" data-he-show="${id}"${off?'':' checked'}${fixed?' disabled':''} aria-label="Mostra ${esc(nm)}"><span class="heTxt"><b>${esc(nm)}${isNew?' <span class="heNew">Nuovo</span>':''}</b><span class="muted">${esc(fixed?'Resta sempre visibile':HOME_DESC[id]||'')}</span></span></label>
      <span class="heArr"><button type="button" class="small" data-he-up="${id}"${i?'':' disabled'} aria-label="Sposta su ${esc(nm)}">↑</button><button type="button" class="small" data-he-down="${id}"${i<L.order.length-1?'':' disabled'} aria-label="Sposta giù ${esc(nm)}">↓</button></span>${opt}</div>`}).join('');
}
function homePreset(p){
  const L=dashLayout();
  if(p==='reset'){delete local.dash;writeJSON(LOCAL_KEY,local);applyLayout('dash');render();renderHomeEd();toast('Home come all’inizio');return}
  const keep={essential:['monthCard','todayCard','quickAdd','upCard','tipsCard','homeBud','homeRecent'],full:L.order}[p];
  L.off=L.order.filter(k=>!keep.includes(k));saveDash(L);render();renderHomeEd();
  toast(p==='full'?'Tutti i riquadri visibili':'Home essenziale');
}
function openHomeEd(){renderHomeEd();$('homeDlg').showModal()}
(()=>{
  document.addEventListener('click',ev=>{if(ev.target.closest('[data-grp-fix]'))grpFix()});
  on('homeEditBtn','click',openHomeEd);on('homeEdit2','click',openHomeEd);
  on('heDone','click',()=>$('homeDlg').close());
  on('heDrag','click',()=>{$('homeDlg').close();show('dash');scrollTo(0,0);startArrange()});
  $('homeDlg').addEventListener('click',ev=>{
    const b=ev.target.closest('button');if(!b)return;
    if(b.dataset.hePreset){homePreset(b.dataset.hePreset);return}
    const id=b.dataset.heUp||b.dataset.heDown;if(!id)return;
    const L=dashLayout(),i=L.order.indexOf(id),j=b.dataset.heUp?i-1:i+1;if(j<0||j>=L.order.length)return;
    [L.order[i],L.order[j]]=[L.order[j],L.order[i]];saveDash(L);renderHomeEd();
    requestAnimationFrame(()=>$('heList').querySelector(`[data-he-${b.dataset.heUp?'up':'down'}="${id}"]:not([disabled])`)?.focus());
  });
  $('homeDlg').addEventListener('change',ev=>{
    const t=ev.target;
    if(t.dataset.heShow){const L=dashLayout(),k=t.dataset.heShow;L.off=t.checked?L.off.filter(x=>x!==k):[...L.off,k];saveDash(L);render();renderHomeEd();
      requestAnimationFrame(()=>$('heList').querySelector(`[data-he-show="${k}"]`)?.focus())}
    else if(t.dataset.heRecent!=null)setHomeOpt('recent',+t.value);
    else if(t.dataset.heBud){const cur=new Set(homeOpt().bud||[]);if(t.checked)cur.add(t.dataset.heBud);else cur.delete(t.dataset.heBud);setHomeOpt('bud',[...cur])}
  });
  $('hpBox').addEventListener('click',ev=>{const b=ev.target.closest('[data-hp-cat]');if(!b)return;
    show('mov');$('search').value='';$('fCat').value=b.dataset.hpCat;movLimit=MOV_PAGE;renderMoves();scrollTo(0,0)});
})();

// --- Scorciatoie dell'icona e "Condividi" verso l'app ---
async function receiveShare(){
  let files=[],text='';
  try{const c=await caches.open('bf-share');for(const req of await c.keys()){const res=await c.match(req);if(!res)continue;
      if(req.url.endsWith('/__share/text'))text=await res.text();
      else{const b=await res.blob();files.push(new File([b],decodeURIComponent(res.headers.get('x-name')||'file'),{type:b.type||res.headers.get('content-type')||''}))}}
    await caches.delete('bf-share')}catch(err){logError(err,'condivisione')}
  const f=files[0];
  if(f){
    if(f.type==='application/pdf'||/\.pdf$/i.test(f.name)){show('dash');openAdd(null,true);return scanBill(f)}
    if(f.type.startsWith('image/')){show('dash');openAdd(null,true);return scanReceipt(f)}
    if(/\.(csv|xlsx|xls|txt)$/i.test(f.name)){show('dati');return startImport(f)}
    toast('Questo tipo di file non si può leggere: condividi una bolletta PDF, la foto di uno scontrino o l’estratto conto');return;
  }
  if(text.trim()){show('dash');openAdd(null,true);setKind('exp');const m=text.match(/(\d{1,3}(?:\.\d{3})*,\d{2}|\d+[.,]\d{2})\s*(?:€|eur)|(?:€|eur)\s*(\d{1,3}(?:\.\d{3})*,\d{2}|\d+[.,]\d{2})/i);
    if(m){const v=parseNum(m[1]||m[2]);if(v>0)$('aAmount').value=numIn(v)}
    $('aNote').value=text.replace(/\s+/g,' ').trim().slice(0,60);$('aNote').dispatchEvent(new Event('input',{bubbles:true}));
    if(addInline())$('quickAdd').scrollIntoView({block:'center'});toast('Controlla importo e categoria, poi premi Aggiungi')}
}
function handleLaunch(){
  const qs=new URLSearchParams(location.search),d=qs.get('do');
  if(qs.get('view')==='oggi'){startMini();return}
  if(!d)return;
  history.replaceState(null,'',location.pathname+location.hash);
  if(d==='share'){receiveShare();return}
  show('dash');setKind('exp');
  openAdd(null,d!=='add');
  if(d==='photo'||d==='bill'){const b=$(d==='photo'?'btnCam':'btnBill');b.classList.add('shortcutGlow');setTimeout(()=>b.classList.remove('shortcutGlow'),4000);
    toast(d==='photo'?'Pronto: tocca “Scatta foto” per fotografare lo scontrino':'Pronto: scegli la bolletta in PDF',{label:d==='photo'?'Scatta':'Scegli',fn:()=>b.click()})}
}


// ---------- Striscia del mese nella fascia in alto: un colore per ogni giorno, dal più tranquillo al più caro ----------
function stripTypical(){
  if(stripTyp&&stripTyp.k===y+'-'+m)return stripTyp.v;
  const vals=[];
  for(let k=1;k<=3;k++){const d=new Date(y,m-1-k,1),Y=d.getFullYear(),M=d.getMonth()+1,dim=new Date(Y,M,0).getDate(),per=new Map();
    for(const e of expMonth(Y,M))if(!isFixedExp(e))per.set(e.date,(per.get(e.date)||0)+e.amount);
    for(let dd=1;dd<=dim;dd++){const v=per.get(`${Y}-${pad(M)}-${pad(dd)}`);if(v>0)vals.push(v)}}
  vals.sort((a,b)=>a-b);
  const v=vals.length>=5?vals[Math.floor(vals.length/2)]:20;
  stripTyp={k:y+'-'+m,v};return v;
}
function renderStrip(){
  const box=$('mStrip');if(!box)return;
  const dim=new Date(y,m,0).getDate(),td=todayStr(),typ=stripTypical(),per=new Map();
  for(const e of expMonth())if(!isFixedExp(e))per.set(e.date,(per.get(e.date)||0)+e.amount);
  const mx=Math.max(typ*2.2,...per.values(),1),DF=new Intl.DateTimeFormat('it-IT',{weekday:'short',day:'numeric',month:'long'});
  let h='',quiet=0,heavy=0;
  for(let d=1;d<=dim;d++){
    const ds=`${y}-${pad(m)}-${pad(d)}`,v=per.get(ds)||0,fut=ds>td,r=v/typ;
    const lv=fut?'':v<=0?'':r<.5?'h1':r<1.1?'h2':r<2?'h3':'h4';
    if(!fut){if(r<1.1)quiet++;else heavy++}
    const hh=fut?12:Math.max(5,Math.round(Math.min(v/mx,1)*46));
    const lbl=DF.format(new Date(ds+'T12:00:00'))+(fut?': giorno futuro':v?`: spese extra ${euro(v)}`:': nessuna spesa extra');
    const stop=ds===(td.slice(0,7)===`${y}-${pad(m)}`?td:`${y}-${pad(m)}-01`);
    h+=`<button type="button" tabindex="${stop?0:-1}" class="${lv}${fut?' fut':''}${ds===td?' t':''}" data-strip="${ds}" title="${esc(lbl)}" aria-label="${esc(lbl)}"><i style="height:${hh}px"></i></button>`;
  }
  if(box._h!==h){box._h=h;box.innerHTML=h}
  box.setAttribute('aria-label',`Spese extra giorno per giorno: ${quiet} giorni tranquilli, ${heavy} giorni sopra il solito. Tocca un giorno per aprirlo nel calendario.`);
  const tday=+td.slice(8),cur=td.slice(0,7)===`${y}-${pad(m)}`;
  $('mAxT').textContent=cur?'oggi '+tday:'';$('mAxE').textContent=dim;
}
document.addEventListener('click',ev=>{let b=ev.target.closest('[data-strip]');
  // scelta dell'utente (2026.12.71): un tocco tra le barrette strette apre il giorno più vicino al dito
  if(!b&&ev.target.closest('#mStrip,#monthCard .mAxis')){let best=1e9;for(const x of $('mStrip').querySelectorAll('[data-strip]')){const r=x.getBoundingClientRect(),dd=Math.abs(ev.clientX-(r.left+r.width/2));if(dd<best){best=dd;b=x}}}
  if(!b)return;setSel(b.dataset.strip);show('cal')});
// striscia dei giorni: una sola fermata col tasto Tab, poi frecce (Inizio/Fine per il primo e l'ultimo giorno)
on('mStrip','keydown',ev=>{const bs=[...$('mStrip').querySelectorAll('button')],i=bs.indexOf(document.activeElement);if(i<0)return;
  const j={ArrowRight:i+1,ArrowLeft:i-1,Home:0,End:bs.length-1}[ev.key];if(j==null)return;ev.preventDefault();const t=bs[Math.max(0,Math.min(bs.length-1,j))];
  bs.forEach(b=>b.tabIndex=b===t?0:-1);t.focus()});

// ---------- Pannello "Aggiungi" (si apre con il + al centro del menu) ----------
// L'aggiunta rapida è la stessa di prima (scontrino, bolletta, voce, ricorrenze…): cambia solo dove compare.
// Chi la preferisce fissa nella Home può riattivarla in "Personalizza la Home".
const addInline=()=>!!local.addInline;
let qaSlot=null,addRet=null;
function placeAdd(){
  const qa=$('quickAdd');if(!qa)return;
  if(!qaSlot){qaSlot=document.createComment('quickAdd');qa.before(qaSlot)}
  if(addInline()){if(qa.parentNode!==qaSlot.parentNode)qaSlot.after(qa);if(addIsOpen())closeAdd(true)}
  else if(qa.parentNode!==$('addPanel'))$('addPanel').append(qa);
  applyLayout('dash');
}
const addIsOpen=()=>!$('addSheet').hidden;
function openAdd(date,noFocus){
  if(date&&DATE_RE.test(date))$('aDate').value=date;
  else if(!addIsOpen()&&Date.now()-(openAdd.closedAt||0)>10*60e3&&$('aDate').value!==(sel||todayStr())){$('aDate').value=sel||todayStr();renderFreq.dirty=true}   // dopo un po' si riparte dal giorno scelto, non da una data vecchia
  if(addInline()){if(curTab!=='dash')show('dash');$('quickAdd').scrollIntoView({behavior:SMOOTH(),block:'center'});if(!noFocus)focusSoon('aAmount',350);return}
  {const sh=$('addSheet');   // pannello che si sta ancora chiudendo (animazione o Indietro in corso): il tocco su «+» lo riapre, non va perso
    if(!sh.hidden&&!sh.classList.contains('open')){
      clearTimeout(closeAdd.t);
      if(sh.dataset.closing&&Date.now()-sh.dataset.closing<1500){openAdd.reopen=[date,noFocus];clearTimeout(openAdd.rt);openAdd.rt=setTimeout(reopenAdd,600);return}
      delete sh.dataset.closing;sh.hidden=true}}
  if(addIsOpen()){if(!noFocus)$('aAmount').focus({preventScroll:true});return}
  addRet=document.activeElement;
  if(!catTouched&&!$('aNote').value.trim()&&addKind!=='inc'){const fx=/mutuo|affitt|rata|finanz|prestit|bollett|abbonam|assicur|acqua|luce|gas\b/i,full=c=>c+' '+(grpOf(c)?.name||''),c=recentCats()[0]||state.cats.find(c=>/supermerc|aliment|spesa/i.test(full(c))&&!fx.test(full(c)))||state.cats.find(c=>!fx.test(full(c)))||state.cats[0];
    if(c&&$('aCat').value!==c){$('aCat').value=c;$('aCat').dataset.prev=c;try{renderCatPick()}catch{}}}
  updAddBtn();
  const sh=$('addSheet');sh.hidden=false;document.body.classList.add('addOpen');sheetInert(true);
  if(!history.state?.sheet)try{history.pushState({sheet:1},'',location.hash)}catch{}   // Indietro chiude il pannello
  if(renderFreq.dirty)try{renderFreq()}catch{}
  try{renderAddHints()}catch(err){logError(err,'aiuti del pannello +')}
  requestAnimationFrame(()=>requestAnimationFrame(()=>sh.classList.add('open')));
  $('addPanel').scrollTop=0;showPick();
  if(!noFocus)focusSoon('aAmount',60);
}
// 86: il gruppo e la sottocategoria già scelti si vedono subito (prima restavano fuori a destra). Si muovono solo le due file, mai la pagina
function showPick(){requestAnimationFrame(()=>{for(const id of['catPick','subPick']){const c=$(id),b=c.hidden?null:c.querySelector('[aria-pressed="true"]');if(!b||c.scrollWidth<=c.clientWidth)continue;
  const r=b.getBoundingClientRect(),q=c.getBoundingClientRect();if(r.left<q.left||r.right>q.right)c.scrollLeft+=(r.left+r.right-q.left-q.right)/2/(+lpref('scale')||1)}})}
// riapertura chiesta mentre «Indietro» (della chiusura) era ancora in corso: si riapre quando è arrivato
function reopenAdd(){clearTimeout(openAdd.rt);const r=openAdd.reopen;openAdd.reopen=null;const sh=$('addSheet');delete sh.dataset.closing;
  if(r&&!sh.classList.contains('open')){sh.hidden=true;openAdd(...r)}}
window.addEventListener('popstate',()=>{if($('addSheet').dataset.closing){delete $('addSheet').dataset.closing;if(openAdd.reopen)reopenAdd();return}
  if(addIsOpen()&&!history.state?.sheet)closeAdd()});
// tabelle che scorrono di lato: raggiungibili da tastiera e con un nome per i lettori di schermo
function a11yTables(root=document){for(const w of root.querySelectorAll('.tableWrap:not([role])')){const t=w.querySelector('table');
  const nm=w.closest('details')?.previousElementSibling?.closest('.card,section')?.querySelector('h2,h3')?.textContent||w.closest('.card,section')?.querySelector('h2,h3')?.textContent||'Tabella';
  w.setAttribute('role','region');w.tabIndex=0;w.setAttribute('aria-label',nm.trim()+' (tabella: scorri di lato)')}}
new MutationObserver(()=>{clearTimeout(a11yTables.t);a11yTables.t=setTimeout(()=>a11yTables(),200)}).observe(document.body,{childList:true,subtree:true});
// pannello aperto: quello che c'è dietro non si raggiunge (né col tasto Tab né coi lettori di schermo); restano attivi avvisi e finestre
function sheetInert(on){for(const el of document.body.children){if(el.id==='addSheet'||el.tagName==='DIALOG'||el.tagName==='SCRIPT'||el.id==='toast'||el.hasAttribute('aria-live')||el.querySelector?.('dialog[open]'))continue;
  if(on){if(!el.inert){el.inert=true;el.dataset.sheetInert=1}}else if(el.dataset.sheetInert){el.inert=false;delete el.dataset.sheetInert}}}
function closeAdd(quiet){
  const sh=$('addSheet');if(sh.hidden)return;openAdd.closedAt=Date.now();
  if(history.state?.sheet){if(quiet)history.replaceState(null,'',location.hash);else{sh.dataset.closing=Date.now();history.back()}}
  sh.classList.remove('open');document.body.classList.remove('addOpen');sheetInert(false);
  const done=()=>{if(!sh.classList.contains('open'))sh.hidden=true};
  clearTimeout(closeAdd.t);
  if(quiet||SMOOTH()==='auto')done();else closeAdd.t=setTimeout(done,230);
  // il fuoco torna dove era (o sul «+»), non sulla pagina intera
  const ret=addRet?.isConnected&&addRet!==document.body&&addRet.focus?addRet:$('navAdd');
  if(!quiet&&ret&&ret.offsetParent!==null)try{ret.focus({preventScroll:true})}catch{}
  addRet=null;
}
on('navAdd','click',()=>openAdd());
on('addClose','click',()=>closeAdd());
on('addBack','click',()=>closeAdd());
on('setBtn','click',()=>show('dati'));
document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&addIsOpen()&&!document.querySelector('dialog[open]')){ev.preventDefault();closeAdd()}});
// trappola del fuoco dentro il pannello (Tab non esce dietro)
$('addSheet').addEventListener('keydown',ev=>{
  if(ev.key!=='Tab')return;
  const f=[...$('addPanel').querySelectorAll('button,input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter(x=>!x.disabled&&x.offsetParent);
  if(!f.length)return;const a=f[0],z=f[f.length-1];
  if(ev.shiftKey&&document.activeElement===a){ev.preventDefault();z.focus()}else if(!ev.shiftKey&&document.activeElement===z){ev.preventDefault();a.focus()}
});
document.addEventListener('click',ev=>{const b=ev.target.closest('.subnav button[data-sub]');if(b)show(b.dataset.sub)});
on('heInline','change',ev=>{local.addInline=ev.target.checked;writeJSON(LOCAL_KEY,local);placeAdd();renderHomeEd();toast(ev.target.checked?'Aggiunta rapida fissa nella Home':'Aggiunta rapida nel pannello del +')});

// ---------- Aggiunta: importo grande, gruppi a griglia, sottocategorie, tastierino ----------
// La tendina delle categorie resta (nascosta) come fonte del valore: la griglia la legge e la scrive,
// così tutto il resto (suggerimenti dalla nota, scontrini, bollette, spese frequenti) continua a funzionare.
let pickMacro=null,pickAll=false;
const OTHER_M='__altre__';
const subName=c=>{const i=c.lastIndexOf(' - ');return i>0?c.slice(i+3):c};
function macroOf(c){if(!hasGroups())return c;const g=grpOf(c);return g?g.id:OTHER_M}
function sizeAmt(){const a=$('aAmount');if(!a)return;const n=Math.max((a.value||a.placeholder||'0').length,1);a.style.width=`calc(${n}ch + 6px)`}
// le ultime categorie scelte da te (non quelle create da sole dalle spese ricorrenti): 2 tocchi per le spese abituali
function recentCats(){
  if(recMemo)return recMemo;
  const last=new Map();
  for(const e of state.expenses){if(e.rec||!e.category)continue;const u=e.u||0;if(u>(last.get(e.category)||-1))last.set(e.category,u)}
  return recMemo=[...last].filter(([c])=>state.cats.includes(c)).sort((a,b)=>b[1]-a[1]).slice(0,4).map(x=>x[0]);
}

// ---- Entrata: suggerimenti dalle entrate passate (descrizione + ultimo importo)
const INC_ICONS=[[/stipend|busta|salar|paga/i,'💼'],[/tredic|quattord|premio|bonus/i,'🎁'],[/rimbors|730|resa/i,'↩️'],[/vend|vinted|ebay|subito/i,'🏷️'],[/affitt|pigion/i,'🏠'],[/interess|cedol|dividend/i,'📈'],[/regal/i,'🎀']];
const incIcon=n=>(INC_ICONS.find(([r])=>r.test(n))||[,'💶'])[1];
function incSuggest(){
  const m=new Map();
  for(const e of state.incomes){const n=(e.note||'').replace(/\s+/g,' ').trim();if(!n)continue;const k=n.toLowerCase(),x=m.get(k);
    if(!x)m.set(k,{n,c:1,d:e.date,a:e.amount});else{x.c++;if(e.date>=x.d){x.d=e.date;x.a=e.amount;x.n=n}}}
  const out=[...m.values()].sort((a,b)=>b.c-a.c||(b.d>a.d?1:-1)).slice(0,5).map(x=>({n:x.n,a:x.a}));
  for(const n of['Stipendio','Tredicesima','Rimborso','Vendita'])if(out.length<4&&!out.some(x=>x.n.toLowerCase().startsWith(n.toLowerCase())))out.push({n,a:0});
  return out;
}
function renderIncSug(){
  const box=$('incSug');if(!box)return;const on=addKind==='inc';box.hidden=!on;if(!on)return;
  const cur=$('aNote').value.trim().toLowerCase();
  const h='<span class="rpLbl">Frequenti</span>'+incSuggest().map((x,i)=>`<button type="button" data-is="${i}" aria-pressed="${x.n.toLowerCase()===cur}"><span aria-hidden="true">${incIcon(x.n)}</span> ${esc(x.n)}${x.a?` <span class="muted num">${euro(x.a)}</span>`:''}</button>`).join('');
  if(box._h!==h){box._h=h;box.innerHTML=h}
}
on('incSug','click',ev=>{const b=ev.target.closest('[data-is]');if(!b)return;const x=incSuggest()[+b.dataset.is];if(!x)return;
  $('aNote').value=x.n;if(x.a)$('aAmount').value=numIn(x.a);$('aAmount').dispatchEvent(new Event('input',{bubbles:true}));renderIncSug();
  if(!x.a)$('aAmount').focus()});
function renderRecPick(isInc,cur){
  const rp=$('recPick');if(!rp)return;const rc=isInc?[]:recentCats();rp.hidden=rc.length<2;if(rp.hidden)return;
  const h='<span class="rpLbl">Recenti</span>'+rc.map(c=>{const ic=catIcon(c);return`<button type="button" data-rc="${esc(c)}" aria-pressed="${c===cur}">${/^\p{L}$/u.test(ic)?'':`<span aria-hidden="true">${esc(ic)}</span> `}${esc(hasGroups()?subName(c):c)}</button>`}).join('');
  if(rp._h!==h){rp._h=h;rp.innerHTML=h}
}
function renderCatPick(){
  const box=$('catPick');if(!box||!state)return;
  const isInc=addKind==='inc';box.hidden=isInc;$('subPick').hidden=true;renderRecPick(isInc,$('aCat').value);
  // aiuti (importo abituale, categorie del giorno): subito dopo il gesto, e solo se il pannello è ancora aperto (dopo «Aggiungi» si chiude)
  if(addIsOpen()||addInline()){clearTimeout(renderAddHints.t);renderAddHints.t=setTimeout(()=>{if(addIsOpen()||addInline())try{renderAddHints()}catch(err){logError(err,'aiuti del pannello +')}},0)}
  $('quickAdd').classList.toggle('picking',!isInc);
  if(isInc)return;
  const cur=$('aCat').value,used=c=>catCount.get(c)||0;let tiles=[];
  if(hasGroups()){
    for(const g of sortedGroups()){const cs=groupCats(g.id);if(cs.length)tiles.push({k:g.id,nm:g.name,ic:groupIcon(g),col:groupColor(g),cs})}
    const rest=state.cats.filter(c=>!grpOf(c));if(rest.length)tiles.push({k:OTHER_M,nm:'Altre',ic:'📂',col:'var(--muted)',cs:rest});
  }else{
    const all=[...state.cats].sort((a,b)=>used(b)-used(a)||a.localeCompare(b,'it'));
    const top=all.slice(0,7);if(cur&&!top.includes(cur)&&all.includes(cur))top[6]=cur;
    tiles=top.map(c=>({k:c,nm:c,ic:catIcon(c),col:catColor(c),cs:[c]}));
    if(all.length>7)tiles.push({k:OTHER_M,nm:'Tutte',ic:'⋯',col:'var(--muted)',cs:all});
  }
  const curM=cur&&cur!==NEW_CAT?macroOf(cur):null;
  if(pickMacro==null||!tiles.some(t=>t.k===pickMacro))pickMacro=hasGroups()?curM:(pickAll?OTHER_M:curM);
  const html=tiles.map(t=>{const on=hasGroups()?t.k===curM:(t.k===OTHER_M?pickAll:t.k===cur&&!pickAll);
    return`<button type="button" data-pm="${esc(t.k)}" aria-pressed="${on}" title="${esc(t.nm)}"><span class="av" style="--c:${t.col}" aria-hidden="true">${esc(t.ic)}</span><span class="pmN">${esc(hasGroups()?t.nm:subName(t.nm))}</span></button>`}).join('');
  if(box._h!==html){box._h=html;box.innerHTML=html}
  // sottocategorie del gruppo scelto (senza gruppi: tutte le categorie, se hai toccato «Tutte»)
  const t=tiles.find(x=>x.k===(hasGroups()?pickMacro:OTHER_M));
  const showSub=hasGroups()?!!t&&!(t.cs.length===1&&sameCat(t.cs[0],t.nm)):pickAll;
  const sp=$('subPick');sp.hidden=!showSub;
  if(showSub){const cs=[...t.cs].sort((a,b)=>used(b)-used(a)||a.localeCompare(b,'it'));
    const sh=cs.map(c=>{const ic=catIcon(c);return`<button type="button" data-pc="${esc(c)}" aria-pressed="${c===cur}">${/^\p{L}$/u.test(ic)?'':`<span aria-hidden="true">${esc(ic)}</span> `}${esc(hasGroups()?subName(c):c)}</button>`}).join('')
      +`<button type="button" data-pc="${NEW_CAT}" class="pcNew">＋ Nuova</button>`;
    if(sp._h!==sh){sp._h=sh;sp.innerHTML=sh}
    sp.setAttribute('aria-label',hasGroups()?'Sottocategorie di '+t.nm:'Tutte le categorie')}
}
function pickCat(c){
  const el=$('aCat');if(!c||!state.cats.includes(c))return;
  el.value=c;el.dataset.prev=c;el.dispatchEvent(new Event('change',{bubbles:true}));
}
function newCatFromPick(){
  const name=(prompt(hasGroups()&&pickMacro&&pickMacro!==OTHER_M?'Nome della nuova sottocategoria:':'Nome della nuova categoria:')||'').trim();if(!name)return;
  const c=addCategory(name,{reuse:true});if(!c)return;
  if(hasGroups()&&pickMacro&&pickMacro!==OTHER_M&&!state.catGroup[c]){state.catGroup[c]=pickMacro;stamp('catGroup',c);save()}
  pickCat(c);renderCatPick();
}
(()=>{
  // ogni volta che qualcuno scrive la categoria (suggerimento dalla nota, scontrino, spesa frequente…) la griglia si aggiorna
  const sel=$('aCat'),d=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value');let q=0;
  Object.defineProperty(sel,'value',{configurable:true,get(){return d.get.call(this)},set(v){d.set.call(this,v);if(!q){q=1;queueMicrotask(()=>{q=0;if(sel.value!==NEW_CAT)pickMacro=null;try{renderCatPick()}catch{}})}}});
  sel.addEventListener('change',()=>{if(sel.value!==NEW_CAT){pickMacro=null;renderCatPick()}});
  $('catPick').addEventListener('click',ev=>{const b=ev.target.closest('[data-pm]');if(!b)return;const k=b.dataset.pm;
    if(!hasGroups()){if(k===OTHER_M){pickAll=!pickAll;renderCatPick();return}pickAll=false;pickCat(k);return}
    pickMacro=k;const cur=$('aCat').value;
    if(macroOf(cur)!==k){const cs=k===OTHER_M?state.cats.filter(c=>!grpOf(c)):groupCats(k);const gen=c=>/altr|vari|generic|supermerc/i.test(subName(c))?1:0,best=[...cs].sort((a,b)=>(catCount.get(b)||0)-(catCount.get(a)||0)||gen(b)-gen(a))[0];if(best){pickCat(best);pickMacro=k}}
    renderCatPick();
    if(!$('subPick').hidden)requestAnimationFrame(()=>$('subPick').querySelector('[aria-pressed="true"]')?.scrollIntoView({block:'nearest',inline:'nearest'}));
  });
  $('recPick').addEventListener('click',ev=>{const b=ev.target.closest('[data-rc]');if(!b)return;pickMacro=null;pickAll=false;pickCat(b.dataset.rc);renderCatPick()});
  $('subPick').addEventListener('click',ev=>{const b=ev.target.closest('[data-pc]');if(!b)return;
    if(b.dataset.pc===NEW_CAT){newCatFromPick();return}
    const keep=pickMacro;pickCat(b.dataset.pc);pickMacro=keep;if(!hasGroups()){pickAll=false}renderCatPick()});
  // tastierino: scrive nello stesso campo dell'importo
  $('keypad').addEventListener('click',ev=>{const b=ev.target.closest('[data-k]');if(!b)return;const a=$('aAmount'),k=b.dataset.k;let v=a.value;
    if(k==='⌫')v=v.slice(0,-1);
    else if(k===','){if(!v.includes(','))v=(v||'0')+','}
    else{const dec=v.split(',')[1];if(dec!=null&&dec.length>=2)return;if(v==='0')v='';if(v.replace(/\D/g,'').length>=9)return;v+=k}
    a.value=v;a.dispatchEvent(new Event('input',{bubbles:true}));if(navigator.vibrate)try{navigator.vibrate(8)}catch{}});
  $('aAmount').addEventListener('input',sizeAmt);
  $('qaBig').addEventListener('click',ev=>{if(ev.target.id!=='aAmount')$('aAmount').focus()});
  // sul telefono il tastierino sostituisce quello del sistema (che coprirebbe metà schermo)
  const coarse=matchMedia('(pointer:coarse)');const kp=()=>{$('aAmount').inputMode=coarse.matches?'none':'decimal';$('quickAdd').classList.toggle('kpOn',coarse.matches)};kp();coarse.addEventListener?.('change',kp);
  ['aDate','kExp','kInc'].forEach(id=>$(id).addEventListener(id==='aDate'?'change':'click',()=>setTimeout(updAddBtn,0)));
  $('aCat').addEventListener('change',()=>setTimeout(updAddBtn,0));$('catPick').addEventListener('click',()=>setTimeout(updAddBtn,0));$('subPick')?.addEventListener('click',()=>setTimeout(updAddBtn,0));
  // un errore vecchio non deve restare sopra il tastierino mentre scrivi
  $('aAmount').addEventListener('input',()=>{const t=$('toast');if(t.classList.contains('on')&&!t.querySelector('button'))t.classList.remove('on')});
  sizeAmt();
})();
function updAddBtn(){
  const d=$('aDate').value,t=todayStr(),yd=isoDate((n0=>new Date(n0.getFullYear(),n0.getMonth(),n0.getDate()-1))(new Date()));   // giorno di calendario: col cambio d'ora un giorno non dura 24 ore
  const when=!d||d===t?'oggi':d===yd?'ieri':new Date(d+'T12:00:00').toLocaleDateString('it-IT',d.slice(0,4)===t.slice(0,4)?{day:'numeric',month:'short'}:{day:'numeric',month:'short',year:'numeric'});
  const c=addKind==='inc'?'':$('aCat').value;
  $('btnAdd').textContent=(addKind==='inc'?'Aggiungi entrata':'Aggiungi spesa')+' · '+when+(c&&c!==NEW_CAT?' · '+subName(c):'');
}

// ---------- Analisi: il mese in una frase, spesa accumulata e «dove vanno i soldi» ----------
function gStory(P,cats,spent){
  const today=todayStr(),cur=today.slice(0,7),D=+today.slice(8),MON=MONTHS.map(x=>x.toLowerCase());
  const pct=(a,b)=>Math.round(Math.abs(a-b)/b*100);
  const cmp=(a,b,who,tail)=>{if(!b||!a)return'';const d=pct(a,b);if(d<2)return` <em>come ${who}</em>${tail}`;
    return` <em class="${a<b?'pos':'neg'}">il ${d}% in ${a<b?'meno':'più'}</em> di ${who}${tail}`};
  let head='',fig='';
  if(gPer==='m'){
    const k=ym(y,m),[pY,pM]=P.prevMonths[0],pk=ym(pY,pM),dim=new Date(y,m,0).getDate(),pdim=new Date(pY,pM,0).getDate();
    const isCur=k===cur,fut=k>cur,upto=isCur?D:dim;
    const c1=[],c0=[];let a=0,b=0;
    for(let d=1;d<=dim;d++){a+=dayTotal(`${k}-${pad(d)}`);c1.push(round2(a))}
    for(let d=1;d<=pdim;d++){b+=dayTotal(`${pk}-${pad(d)}`);c0.push(round2(b))}
    const now=c1[upto-1]||0,prevSame=c0[Math.min(upto,pdim)-1]||0;
    if(fut)head=`${cap(MON[m-1])} non è ancora iniziato: le spese previste compaiono qui quando arrivano.`;
    else if(isCur)head=now?(prevSame?`Finora${cmp(now,prevSame,MON[pM-1],' allo stesso giorno')}`:`Finora hai speso <em>${euro(now)}</em>`):`Nessuna spesa finora a ${MON[m-1]}`;
    else head=now?(b?`A ${MON[m-1]} hai speso${cmp(now,b,MON[pM-1],'')}`:`A ${MON[m-1]} hai speso <em>${euro(now)}</em>`):`Nessuna spesa a ${MON[m-1]}`;
    if(!fut&&(now||b)){
      const W=gW('gStoryFig'),H=200,l=8,r=W-(W<420?64:80),t=18,bt=H-26,dm=Math.max(dim,pdim);
      const ymax=Math.max(b,c1[upto-1]||0,1)*1.08,X=d=>l+(d-1)/(dm-1)*(r-l),Yv=v=>bt-v/ymax*(bt-t);
      const pts=arr=>arr.map((v,i)=>`${gF(X(i+1))},${gF(Yv(v))}`).join(' ');
      const pc=pts(c1.slice(0,upto)),area=`${gF(X(1))},${bt} ${pc} ${gF(X(upto))},${bt}`;
      const lx=X(upto),ly=Yv(now),lab=euro(now).replace(/,\d\d(?=\s*€)/,''),rightSide=lx<r-90;
      fig=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Spesa accumulata di ${MON[m-1]}: ${esc(euro(now))}${b?`; ${MON[pM-1]} in tutto ${esc(euro(b))}`:''}">
        <line x1="${l}" x2="${r}" y1="${bt}" y2="${bt}" class="gsAx"/>
        ${b?`<polyline points="${pts(c0)}" class="gsPrev"/><text x="${gF(X(pdim)+6)}" y="${gF(Yv(b)+4)}" class="gsLab">${MON[pM-1]}</text>`:''}
        <polygon points="${area}" class="gsArea"/><polyline points="${pc}" class="gsCur"/>
        <circle cx="${gF(lx)}" cy="${gF(ly)}" r="5" class="gsDot"/>
        <text x="${gF(rightSide?lx+9:lx-9)}" y="${gF(Math.max(ly-9,14))}" class="gsVal" text-anchor="${rightSide?'start':'end'}">${esc(lab)}</text>
        <text x="${l}" y="${H-6}" class="gsLab">1 ${MON[m-1].slice(0,3)}</text><text x="${r}" y="${H-6}" class="gsLab" text-anchor="end">${dim} ${MON[m-1].slice(0,3)}</text></svg>`;
    }
  }else{
    const inc=round2(P.months.reduce((s2,[Y,M])=>s2+gInc(Y,M),0)),saved=round2(inc-spent),lbl=gPer==='y'?`Nel ${year}`:'Negli ultimi 12 mesi';
    head=inc?(saved>=0?`${lbl} <em class="pos">hai risparmiato ${euro(saved)}</em>, ${ilPct(Math.round(saved/inc*100)+'%')} delle entrate`:`${lbl} <em class="neg">hai speso ${euro(-saved)} più delle entrate</em>`)
      :spent?`${lbl} hai speso <em>${euro(spent)}</em>`:`${lbl} non ci sono spese`;
  }
  $('gStoryHead').innerHTML=head;
  const f=$('gStoryFig');f.hidden=!fig;if(fig)f.innerHTML=fig;
  // dove vanno i soldi: gruppi (o categorie) del periodo, dalla più cara
  const rows=Object.entries(cats).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]),mx=rows[0]?.[1]||1;
  $('gStoryTot').textContent=spent?euro(spent):'';
  $('gStoryBars').innerHTML=rows.length?rows.map(([k,v])=>{
    const g=hasGroups()&&!local.gDetail?state.groups.find(x=>x.name===k):null;
    const fc=g?'g:'+g.id:state.cats.includes(k)?k:(state.cats.find(c=>!grpOf(c)&&bucketOf(c)===k)||'');
    // riga «… (senza gruppo)»: icona e colore della categoria vera, non del nome della riga
    const col=g?groupColor(g):catColor(fc||k),ic=g?groupIcon(g):catIcon(fc||k);
    return`<button type="button" class="gsRow"${fc?` data-gs-cat="${esc(fc)}"`:' disabled'} title="Vedi i movimenti di ${esc(k)}"><span class="av" style="--c:${col}" aria-hidden="true">${esc(ic)}</span><span class="gsN">${esc(k)}</span><b class="num">${euro(v)}</b><span class="gsTr" aria-hidden="true"><i style="width:${(v/mx*100).toFixed(1)}%;background:${col}"></i></span></button>`}).join('')
    :'<div class="empty">Nessuna spesa in questo periodo.</div>';
}
$('gStoryBars').addEventListener('click',ev=>{const b=ev.target.closest('[data-gs-cat]');if(!b)return;
  const P=gPeriod(),[fy,fm]=P.months[0],[ty,tm]=P.months.at(-1);
  movRange={fc:b.dataset.gsCat,from:`${fy}-${pad(fm)}-01`,to:`${ty}-${pad(tm)}-${pad(new Date(ty,tm,0).getDate())}`,label:P.label};
  $('search').value='';$('fCat').value=b.dataset.gsCat;movLimit=MOV_PAGE;show('mov');scrollTo(0,0)});

// ---------- Piani: riepilogo dei budget del mese (barra, segno della previsione, frase) ----------
// ---------- Mutui e prestiti: piano di ammortamento "alla francese" (rata costante) ----------
// Ogni mese:  interessi = debito residuo × TAN / 12      (arrotondati al centesimo, metà per eccesso)
//             quota capitale = rata − interessi
//             debito residuo = debito residuo − quota capitale
// Rata:       R = C·i / (1 − (1+i)^−n)   con i = TAN/12 e n = mesi rimanenti (se il tasso è 0: R = C/n)
// Tutti i conti sono in CENTESIMI INTERI: niente errori di arrotondamento dei numeri con la virgola.
// L'ultima rata chiude il debito al centesimo. Eventi facoltativi:
//   {t:'tasso', k, tan}            dalla rata k il tasso cambia: la rata si ricalcola, la durata resta
//   {t:'extra', k, amount, mode}   insieme alla rata k versi una somma in più, che va tutta a capitale:
//                                  mode 'durata' = stessa rata, finisci prima · 'rata' = stessa fine, rata più bassa
//   {t:'saldo', k, res}            dopo la rata k il debito residuo è quello indicato dalla banca: si riparte da lì,
//                                  con la rata ricalcolata allo stesso tasso e la stessa fine (corregge versamenti o dati non esatti)
// ==== MOTORE MUTUO (ammortamento alla francese, tutto in centesimi interi) ====
// rata = quota capitale + interessi (+ spese di incasso fisse, che NON abbassano il debito)
// interessi del mese = debito residuo × TAN ÷ 12 · solo la quota capitale (e i versamenti) abbassano il debito
const toC=x=>Math.round((+x||0)*100), tanM=t=>Math.round((+t||0)*1000);   // euro → centesimi · tasso in millesimi di punto
const divR=(a,b)=>Math.floor((2*a+b)/(2*b));                              // a/b arrotondato (metà per eccesso), interi ≥ 0
function loanPmtC(C,tm,n){                                                // rata (capitale + interessi) in centesimi
  if(n<=0)return C;if(!tm)return divR(C,n);
  if(n===1)return C+divR(C*tm,1200000);
  const i=tm/1200000;return Math.round(C*i/(1-Math.pow(1+i,-n))*(1+1e-12));
}
function loanNper(C,tm,R){                                                // mesi necessari per chiudere C con rata R
  if(C<=0)return 0;if(!tm)return Math.ceil(C/R);const i=tm/1200000,x=1-C*i/R;
  if(x<=0)return Infinity;return Math.max(1,Math.ceil(-Math.log(x)/Math.log(1+i)-1e-9));
}
function loanPlan(L){
  const P=toC(L.P),n0=Math.round(+L.n),fee=Math.max(0,toC(L.fee)),ev=[...(L.ev||[])].sort((a,b)=>a.k-b.k||(a.t==='tasso'?-1:1));
  if(!(P>0)||!(n0>0))return{rows:[],R:0,fee:fee/100,err:'Importo e durata devono essere maggiori di zero'};
  let res=P,tm=tanM(L.tan),nTot=n0,R=loanPmtC(res,tm,nTot);
  const R0=R,rows=[];
  for(let k=1;res>0&&k<=1200;k++){
    for(const e of ev)if(e.t==='tasso'&&e.k===k){tm=tanM(e.tan);R=loanPmtC(res,tm,nTot-k+1)}
    const int=divR(res*tm,1200000);let cap=R-int,rata=R;
    if(cap<=0&&k<nTot)return{rows,R:R0/100,fee:fee/100,err:'La rata non copre gli interessi'};
    if(cap>=res||k>=nTot){cap=res;rata=cap+int}
    res-=cap;let extra=0;
    for(const e of ev)if(e.t==='extra'&&e.k===k&&res>0){
      const a=Math.min(toC(e.amount),res);if(a<=0)continue;extra+=a;res-=a;
      if(res>0){if(e.mode==='durata')nTot=k+loanNper(res,tm,R);else R=loanPmtC(res,tm,nTot-k)}   // di base: stessa fine, rata ricalcolata
    }
    let adj=0;
    for(const e of ev)if(e.t==='saldo'&&e.k===k){                       // debito residuo secondo la banca: si riparte da lì
      const v=Math.max(0,toC(e.res));adj+=res-v;res=v;
      if(res>0)R=loanPmtC(res,tm,Math.max(1,nTot-k));
    }
    rows.push({k,rata:rata/100,int:int/100,cap:cap/100,fee:fee/100,tot:(rata+fee)/100,extra:extra/100,res:res/100,tan:tm/1000,adj:adj/100});
  }
  return{rows,R:R0/100,fee:fee/100};
}
// ==== FINE MOTORE MUTUO ====

// date delle rate: la rata k cade nel mese (prima rata + k−1), nello stesso giorno (o l'ultimo del mese, se più corto)
function loanDate(L,k){const[Y,M,D]=L.start.split('-').map(Number),d=new Date(Y,M-1+k-1,1),dim=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();d.setDate(Math.min(D,dim));return d}
const loanKOf=(L,ym)=>{const[Y,M]=L.start.split('-').map(Number),[y2,m2]=ym.split('-').map(Number);return(y2-Y)*12+(m2-M)+1};
const loanYM=(L,k)=>{const d=loanDate(L,k);return d.getFullYear()+'-'+pad(d.getMonth()+1)};
const DF_LM=new Intl.DateTimeFormat('it-IT',{month:'short',year:'numeric'}),DF_LD=new Intl.DateTimeFormat('it-IT',{day:'numeric',month:'short',year:'numeric'});
const DF_LL=new Intl.DateTimeFormat('it-IT',{day:'numeric',month:'long',year:'numeric'});
const lnMonth=d=>DF_LM.format(d),lnDay=d=>DF_LD.format(d),lnNum=d=>pad(d.getDate())+'/'+pad(d.getMonth()+1)+'/'+d.getFullYear();   // formati creati una volta sola (toLocaleDateString è lento)
const yrsMonths=m=>{const y=Math.floor(m/12),r=m%12;return[y?y+(y===1?' anno':' anni'):'',r?r+(r===1?' mese':' mesi'):''].filter(Boolean).join(' e ')||'0 mesi'};
const lnPct=t=>String(+(+t).toFixed(3)).replace('.',',')+'%';
const sumC=(rows,f,to=rows.length)=>{let c=0;for(let i=0;i<to;i++)c+=Math.round(rows[i][f]*100);return c/100};   // somme al centesimo, senza errori di virgola
const loanMemo=new WeakMap();
function loanInfo(L){
  const t=todayStr(),key=JSON.stringify([L.P,L.tan,L.n,L.start,L.fee,L.ev]),m=loanMemo.get(L);
  if(m&&m.key===key&&m.t===t)return m.v;
  const plan=loanPlan(L),rows=plan.rows;
  let paid=loanKOf(L,t.slice(0,7));if(paid>=1&&isoDate(loanDate(L,paid))>t)paid--;   // rate con data già passata (senza scorrere tutto il piano)
  paid=Math.max(0,Math.min(rows.length,paid));
  const v={plan,rows,paid,res:paid?rows[paid-1].res:+L.P,intPaid:sumC(rows,'int',paid),intTot:sumC(rows,'int'),feePaid:sumC(rows,'fee',paid),feeTot:sumC(rows,'fee'),
    next:rows[paid]||null,last:rows[paid-1]||null,end:rows.length?loanDate(L,rows.length):null,left:rows.length-paid};
  loanMemo.set(L,{key,t,v});return v;
}
// ---- riquadro in Piani
const lnSim=new Map();   // versamento in preparazione per ogni mutuo: {amt, ym, mode}
function loanChart(L,I){
  const N=I.rows.length;if(N<2)return'';
  const W=600,H=120,x=k=>k/N*W,y=v=>4+(1-v/L.P)*(H-8),st=Math.max(1,Math.round(N/120));
  const pts=[[0,L.P]];for(let k=st;k<=N;k+=st)pts.push([k,I.rows[k-1].res]);if(pts[pts.length-1][0]!==N)pts.push([N,0]);
  const P1=pts.filter(([k])=>k<=I.paid),P2=pts.filter(([k])=>k>=I.paid);
  if(I.paid&&(!P1.length||P1[P1.length-1][0]!==I.paid)){P1.push([I.paid,I.res]);P2.unshift([I.paid,I.res])}
  const ln=a=>a.map(([k,v])=>x(k).toFixed(1)+','+y(v).toFixed(1)).join(' ');
  return`<div class="lnFig"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
    ${P1.length>1?`<polygon points="0,${H} ${ln(P1)} ${x(I.paid).toFixed(1)},${H}" class="lnArea"/><polyline points="${ln(P1)}" class="lnDone"/>`:''}
    <polyline points="${ln(P2)}" class="lnTodo"/>${I.paid&&I.left?`<line x1="${x(I.paid)}" x2="${x(I.paid)}" y1="0" y2="${H}" class="lnNow"/>`:''}</svg>
    <div class="lnAx"><span>${esc(lnMonth(loanDate(L,1)))}</span>${I.paid&&I.left?`<span>oggi</span>`:''}<span>${esc(lnMonth(I.end))}</span></div>
    <p class="lnLeg"><i class="d"></i> debito già restituito <i class="t"></i> debito che resta</p></div>`;
}
const lnSplitTxt=(r,cls=true)=>`<b>${euro(r.tot)}</b> = <span class="${cls?'lnC':''}">${euro(r.cap)} capitale</span> + <span class="${cls?'lnI':''}">${euro(r.int)} interessi</span>${r.fee?` + <span class="${cls?'lnF':''}">${euro(r.fee)} spese</span>`:''}`;
function loanSimHtml(L,I){
  const sm=lnSim.get(L.id);if(!sm)return'';
  const amt=parseNum(sm.amt);let out='';
  const k=loanKOf(L,sm.ym);
  if(!(amt>0))out='<p class="muted">Scrivi quanto capitale vuoi versare: la rata viene ricalcolata con lo stesso tasso.</p>';
  else if(!(k>I.paid&&k<=I.rows.length))out=`<p class="muted">Scegli un mese tra ${esc(lnMonth(loanDate(L,I.paid+1)))} e ${esc(lnMonth(I.end))}.</p>`;
  else{
    const r2=loanPlan({...L,ev:[...L.ev,{t:'extra',k,amount:amt,mode:sm.mode}]}).rows;
    const save=round2(I.intTot-sumC(r2,'int')),feeSave=round2(I.feeTot-sumC(r2,'fee')),endD=loanDate(L,r2.length),less=I.rows.length-r2.length;
    const resAt=r2[k-1]?.res??0,nx=r2[k],old=I.rows[k];
    if(!resAt)out=`<p>Con ${euro(Math.min(amt,I.rows[k-1]?.res+I.rows[k-1]?.cap||amt))} <b>chiudi il debito</b> insieme alla rata di ${esc(lnMonth(loanDate(L,k)))}: risparmi <em class="pos">${euro(round2(save+feeSave))}</em> tra interessi e spese.</p>`;
    else if(sm.mode==='durata')out=`<p>La rata resta ${euro(nx.tot)} e finisci a <b>${esc(lnMonth(endD))}</b>: <em class="pos">${yrsMonths(less)} prima</em>.</p><p>Risparmi <em class="pos">${euro(save)}</em> di interessi${feeSave?` e ${euro(feeSave)} di spese`:''}.</p>`;
    else out=`<p>Da ${esc(lnMonth(loanDate(L,k+1)))} la rata scende da ${euro(old.tot)} a <b>${euro(nx.tot)}</b>:</p><p class="lnEq num">${lnSplitTxt(nx)}</p><p>Il debito scende a ${euro(resAt)}, la fine resta ${esc(lnMonth(endD))}. Risparmi <em class="pos">${euro(save)}</em> di interessi.</p>`;
    if(resAt){   // 8. confronto tra le due scelte, con quanto rende ogni 1.000 € versati
      const other=sm.mode==='durata'?'rata':'durata',r3=loanPlan({...L,ev:[...L.ev,{t:'extra',k,amount:amt,mode:other}]}).rows;
      const A=sm.mode==='durata'?{r:r3}:{r:r2},B=sm.mode==='durata'?{r:r2}:{r:r3};   // A = ricalcola la rata, B = accorcia la durata
      for(const x of[A,B]){x.save=round2(I.intTot-sumC(x.r,'int')+I.feeTot-sumC(x.r,'fee'));x.rata=x.r[k]?.tot??0;x.end=loanDate(L,x.r.length);x.less=I.rows.length-x.r.length}
      const used=Math.min(amt,I.rows[k-1]?.res+I.rows[k-1]?.cap||amt),dSave=round2(B.save-A.save),dRata=round2(old.tot-A.rata);
      out+=`<div class="tableWrap lnCmpW"><table class="lnCmp"><thead><tr><th></th><th${sm.mode!=='durata'?' class="on"':''}>Ricalcola la rata</th><th${sm.mode==='durata'?' class="on"':''}>Accorcia la durata</th></tr></thead><tbody>
        <tr><th>Rata</th><td class="num">${euro(A.rata)}</td><td class="num">${euro(B.rata)}</td></tr>
        <tr><th>Fine</th><td>${esc(lnMonth(A.end))}</td><td>${esc(lnMonth(B.end))}${B.less?`<small>${yrsMonths(B.less)} prima</small>`:''}</td></tr>
        <tr><th>Risparmi</th><td class="num pos">${euro(A.save)}</td><td class="num pos">${euro(B.save)}</td></tr></tbody></table></div>
        <p class="lnTip2">${dSave>0?`Accorciando la durata risparmi <b>${euro(dSave)}</b> in più tra interessi e spese; ricalcolando la rata hai <b>${euro(dRata)} al mese</b> in più da spendere o mettere da parte.`:`Le due scelte fanno risparmiare quasi lo stesso.`} Ogni 1.000 € versati ti fanno risparmiare circa <b>${euro(round2(B.save/used*1000))}</b> accorciando la durata o <b>${euro(round2(A.save/used*1000))}</b> ricalcolando la rata.</p>`;
    }
    if(amt>I.res)out+=`<p class="muted">Il versamento è più del debito: conta solo quanto serve a chiuderlo.</p>`;
    out+=`<button type="button" class="small primary" data-ln-simsave="${esc(L.id)}">Registra il versamento</button>`;
  }
  return`<div class="lnSimBody"><div class="row lnSimIn"><label class="f">Capitale versato €<input data-ln-sim="amt" data-id="${esc(L.id)}" inputmode="decimal" class="num" value="${esc(sm.amt)}" placeholder="es. 10000"></label>
    <label class="f">Insieme alla rata di<input data-ln-sim="ym" data-id="${esc(L.id)}" type="month" value="${esc(sm.ym)}"></label></div>
    <div class="seg" role="group" aria-label="Dopo il versamento"><button type="button" data-ln-mode="rata" data-id="${esc(L.id)}" class="${sm.mode!=='durata'?'on':''}" aria-pressed="${sm.mode!=='durata'}">Ricalcola la rata</button><button type="button" data-ln-mode="durata" data-id="${esc(L.id)}" class="${sm.mode==='durata'?'on':''}" aria-pressed="${sm.mode==='durata'}">Accorcia la durata</button></div>
    <div class="lnRes" aria-live="polite">${out}</div></div>`;
}
function loanHtml(L){
  const I=loanInfo(L),done=!I.left,pc=Math.min(100,Math.max(0,(1-I.res/L.P)*100)),cur=I.next||I.last;
  const nx=L.ev.filter(e=>e.t==='extra').length,nt=L.ev.filter(e=>e.t==='tasso').length,ns=L.ev.some(e=>e.t==='saldo');
  const evN=[nx?nx+(nx===1?' versamento':' versamenti'):'',nt?nt+(nt===1?' cambio di tasso':' cambi di tasso'):'',ns?'allineato alla banca':''].filter(Boolean).join(', ');
  const curTan=cur?cur.tan:L.tan;
  const chg=I.next&&I.rows.find(r=>r.k>I.next.k&&r.k<I.rows.length&&Math.abs(r.tot-I.next.tot)>0.005);   // prossimo cambio di rata (versamento o tasso)
  return`<div class="lnItem" data-ln="${esc(L.id)}">
    <div class="lnTop"><div><b class="lnName">${esc(L.icon||'🏠')} ${esc(L.name)}</b><span class="muted">TAN ${lnPct(curTan)} · ${I.rows.length} rate${L.fee?` · spese ${euro(L.fee)} a rata`:''}${evN?' · '+esc(evN):''}</span>
      <span class="muted lnDates">Dal ${esc(lnDay(loanDate(L,1)))} al ${esc(lnDay(I.end))}</span></div>
      <button type="button" class="ghost small" data-ln-edit="${esc(L.id)}">Modifica</button></div>
    ${I.plan.err?`<p class="err">${esc(I.plan.err)}: controlla tasso e versamenti.</p>`:''}
    ${done?`<p class="lnDoneMsg">🎉 Finito! Hai restituito tutto il ${esc(lnDay(I.end))}.</p>`:`
    <div class="lnBig num">${euro(I.res)}</div><span class="muted">debito che resta su ${euro(L.P)}</span>
    <div class="bsTr lnBar"><i style="width:${pc.toFixed(1)}%;background:var(--accent)"></i></div>
    <p class="muted lnPaid">Già restituito: ${Math.floor(pc)}% · ${I.paid?`pagate ${I.paid} rate su ${I.rows.length}`:`la prima rata è il ${esc(lnDay(loanDate(L,1)))}`}</p>`}
    ${cur?`<div class="lnSplit"><span class="muted">${I.next?'Prossima rata':'Ultima rata'} · ${esc(DF_LL.format(loanDate(L,cur.k)))}</span>
      <div class="lnEq num">${lnSplitTxt(cur)}</div>
      <div class="lnMix" aria-hidden="true"><i class="c" style="flex:${cur.cap}"></i><i class="i" style="flex:${cur.int}"></i>${cur.fee?`<i class="f" style="flex:${Math.max(cur.fee,cur.tot/120)}"></i>`:''}</div>
      ${chg?`<span class="lnChg">Da ${esc(lnMonth(loanDate(L,chg.k)))} la rata diventa <b class="num">${euro(chg.tot)}</b>${L.ev.some(e=>e.k===chg.k-1&&e.t==='saldo')?' (con il debito indicato dalla banca)':L.ev.some(e=>e.k===chg.k-1&&e.t==='extra')?' (dopo il versamento di capitale)':L.ev.some(e=>e.k===chg.k&&e.t==='tasso')?' (cambio di tasso)':''}.</span>`:''}
      <span class="muted lnHow">Interessi = ${euro(I.next?I.res:(I.rows[cur.k-2]?.res??L.P))} × ${lnPct(cur.tan)} ÷ 12. Solo la quota capitale abbassa il debito${cur.fee?'; le spese vanno alla banca':''}.</span></div>`:''}
    ${done?'':`<div class="mtGrid lnGrid">
      <div><span>Rata al mese</span><b class="num">${euro(cur?cur.tot:I.plan.R+I.plan.fee)}</b>${cur?.fee?`<small class="muted">di cui ${euro(cur.fee)} spese</small>`:''}</div>
      <div><span>Fine</span><b>${esc(lnMonth(I.end))}</b><small class="muted">inizio ${esc(lnMonth(loanDate(L,1)))}</small></div>
      <div><span>Mancano ${I.left} rate</span><b>${yrsMonths(I.left)}</b></div>
      <div><span>Interessi pagati finora</span><b class="num">${euro(I.intPaid)}</b><small class="muted">su ${euro(I.intTot)} in tutto${I.feeTot?` · spese ${euro(I.feePaid)} su ${euro(I.feeTot)}`:''}</small></div></div>`}
    ${loanChart(L,I)}
    <div class="row lnBtns"><button type="button" class="small" data-ln-plan="${esc(L.id)}">📋 Piano rata per rata</button>${done?'':`<button type="button" class="small" data-ln-simopen="${esc(L.id)}" aria-expanded="${lnSim.has(L.id)}">💶 Versamento di capitale</button><button type="button" class="small" data-ln-bank="${esc(L.id)}">🏦 Debito diverso dalla banca?</button>`}</div>
    ${done?'':loanSimHtml(L,I)}
  </div>`;
}
function renderLoans(){
  const box=$('loanList');if(!box)return;
  if(!state.loans.length){if(box._h!=='0'){box._h='0';box.innerHTML=`<div class="empty">Segna mutui e prestiti: vedi quanto devi ancora, quanta parte di ogni rata è capitale, interessi e spese, e come cambia la rata se versi del capitale. <button type="button" class="small" id="lnFirst">＋ Aggiungi mutuo o prestito</button></div>`}return}
  const h=state.loans.map(L=>{try{return loanHtml(L)}catch(err){logError(err,'mutuo');return`<p class="err">Non riesco a calcolare «${esc(L.name)}»: apri Modifica e controlla i dati.</p>`}}).join('');
  if(box._h!==h){box._h=h;box.innerHTML=h}   // niente ridisegno se non è cambiato nulla (mantiene il punto in cui stai scrivendo)
}
// ---- 75 · riquadro «Spese annuali» in Piani
function renderYearly(){
  const box=$('annList');if(!box)return;const L=annList();
  if(!L.length){$('annTot').textContent='';const h=`<div class="empty">Hai pagato bollo, assicurazione o un abbonamento che dura mesi? Scrivilo qui: ogni mese, fino alla scadenza, l'app ti dice quanto tenere da parte per recuperare quello che hai speso. <button type="button" class="small" id="annFirst">＋ Aggiungi spesa annuale</button></div>`;if(box._h!==h){box._h=h;box.innerHTML=h}return}
  const td=todayStr(),A=annMonth(+td.slice(0,4),+td.slice(5,7));
  const rows=L.map(a=>({a,I:annualInfo(a)})).sort((x,z)=>x.I.done-z.I.done||x.I.end-z.I.end||x.a.name.localeCompare(z.a.name,'it')),run=rows.filter(r=>!r.I.done);
  // la quota di questo mese è quella della Home; se dal mese prossimo cambia (una spesa appena fatta comincia allora) si dice anche quella
  // 82: «poi» = tutte le quote del primo mese in cui ne comincia una nuova: chi finisce prima non c'è più (prima si sommava anche la vecchia all'ultima quota)
  const c0=ymIdx(td.slice(0,7)),k1=Math.min(...run.map(r=>r.I.first).filter(f=>f>c0)),all=k1<Infinity?annMonth(Math.floor(k1/12),k1%12+1).q:A.q;
  $('annTot').textContent=A.n?(Math.abs(all-A.q)<.005?euro(A.q)+' al mese':euro(A.q)+' questo mese, '+(k1>c0+1?'da '+annMonthTxt(idxYm(k1)):'poi')+' '+euro(all)+' al mese')+' · '+euro(A.acc)+' recuperati':'';
  const h=rows.map(({a,I})=>{
    const pct=Math.min(100,I.acc/a.amount*100),ren=a.rin&&!a.stop?` · si rinnova ogni ${annMesi(a.rin)}`:'',da=a.paid?`${a.paid>td?'spesa del':'pagata il'} ${esc(itDate(a.paid))}`:`conto da ${esc(annMonthTxt(idxYm(I.base+1)))}`;
    const txt=I.done?`✓ Recuperata: ${euro(a.amount)} · ${da}${ren}`
      :`Recuperati ${euro(I.acc)} di ${euro(a.amount)}${I.s0?` (${euro(I.s0)} già recuperati da te)`:''} · ${euro(I.q)} al mese${I.quota?'':' da '+esc(annMonthTxt(idxYm(I.first)))} · ${I.left===0?'finisce questo mese':'ancora '+annMesi(I.quota?I.left:Math.min(I.left,I.k))} · ${da}${ren}`;
    return`<div class="annRow${I.done?' annDone':''}"><div class="annHd"><span><b>📅 ${esc(a.name)}</b> <span class="muted num">${euro(a.amount)} · fino ${esc(aMon(annMonthTxt(I.due)))} · in «${esc(a.cat)}»</span></span>
      <span class="acts"><button class="ghost" data-ann-edit="${esc(a.id)}" aria-label="Modifica ${esc(a.name)}" title="Modifica">✎</button><button class="ghost del" data-ann-del="${esc(a.id)}" aria-label="Elimina ${esc(a.name)}" title="Elimina">🗑</button></span></div>
      <div class="annTr" role="progressbar" aria-label="${esc(a.name)}: recuperato ${Math.round(pct)}%" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pct)}"><i style="width:${pct.toFixed(1)}%"></i></div>
      <small class="num ${I.done?'pos':'muted'}">${txt}</small></div>`}).join('');
  if(box._h!==h){box._h=h;box.innerHTML=h}
}
const annMesi=n=>n===1?'1 mese':n+' mesi',isYm=k=>/^\d{4}-(0[1-9]|1[0-2])$/.test(k);
const isDay=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&d>='1990-01-01'&&d<'2101-01-01'&&!isNaN(Date.parse(d));
// 82: rinnovo solo se lo scegli: la prima voce, quella già pronta, è «No»
const annRinOpts=r=>`<option value="">No, finisce alla scadenza</option>`+[...new Set([3,6,12,24,36,r].filter(x=>x>0&&x<=120))].sort((a,b)=>a-b).map(x=>`<option value="${x}"${x===r?' selected':''}>Sì, ogni ${x===12?'12 mesi (ogni anno)':annMesi(x)}</option>`).join('');
// il conto scritto nella finestra mentre compili: stesso calcolo di annualInfo, così è uguale a quello di Piani e della Home
function annCalc(){
  const box=$('annCalc');if(!box)return;const day=$('annDate').value,due=$('annDue').value,amt=round2(parseNum($('annAmt').value)),sv=$('annSaved').value.trim(),ci=ymIdx(todayStr().slice(0,7));
  if(!isDay(day)||!isYm(due)){box.textContent='Scrivi la data della spesa e la scadenza: ti dico su quanti mesi divido.';return}
  const di=ymIdx(day.slice(0,7)),t=ymIdx(due),n=t-di;
  if(n<1){box.textContent='La scadenza deve essere in un mese dopo la data della spesa.';return}
  if(n>120){box.textContent='Tra la data della spesa e la scadenza ci sono più di 10 anni: controlla l’anno.';return}
  const mesi=`${annMesi(n)}, da ${annMonthTxt(idxYm(di+1))} ${aMon(annMonthTxt(due))}`;
  if(!(amt>0)){box.textContent=mesi+'.';return}
  const s0=sv?round2(parseNum(sv)):null,own=s0!=null&&s0>=0&&s0<=amt,rin=+$('annRin').value||0;
  const R=annRec({name:'',amount:amt,day,due,rin,cat:'',lastId:'',sv:own?s0:null}),I=annualInfo(R,Math.min(ci,t)),us=own&&I.on,base=us?amt-s0:amt,old=us&&R.savedAt<idxYm(ci);   // old: scritto in un mese passato, la quota conta da allora
  // 82: già ripartita con il rinnovo: si dice anche il conto del periodo di adesso, come in Piani (prima «Il periodo è già finito»)
  const N=R.rin&&ci>t?annualInfo(R,ci):null,fin=ci>t&&(!N||N.done),rec=x=>` Con questo mese ne hai recuperati <b>${euro(x.acc)}</b>.`;
  box.innerHTML=`<b>${esc(mesi)}</b><br>${us&&(s0>0||I.k!==n)?`${old?`${aMon(annMonthTxt(R.savedAt)).replace('a','A')} avevi già recuperato`:'Hai già recuperato'} ${euro(s0)}: ne ${old?'mancavano':'mancano'} ${euro(round2(base))}, `:''}${euro(round2(base))} ÷ ${I.k} = <b>${euro(I.q)} al mese</b>${I.k!==n?` (${I.k===1?'il mese che '+(old?'restava':'resta'):'i '+I.k+' mesi che '+(old?'restavano':'restano')})`:''}.${fin?' Il periodo è già finito.'
    :N?` Ora è nel rinnovo, da ${annMonthTxt(idxYm(N.base+1))} ${aMon(annMonthTxt(N.due))}: <b>${euro(N.q)} al mese</b>.${rec(N)}${own?' «Già recuperato» vale solo per il primo periodo.':''}`:(old||!own)&&ci>di?rec(I):''}${fin?'':rin?` Poi ricomincia uguale ogni ${annMesi(rin)}.`:' Poi finisce.'}`;
}
/* 81: la voce com'è con i valori scritti nella finestra: la usano sia il conto mostrato sia «Salva», così sono sempre uguali */
let annEd={};
function annRec(v){
  const{a,due0,sv0}=annEd,cm=todayStr().slice(0,7),{day,due,rin,sv}=v,R=a?{...a}:{id:newId()},f=idxYm(ymIdx(day.slice(0,7))+1);
  for(const k of['per','was','rin','stop'])delete R[k];
  Object.assign(R,{name:v.name,amount:v.amount,cat:v.cat,paid:day,start:due,month:+due.slice(5,7),len:ymIdx(due)-ymIdx(day.slice(0,7))});if(v.lastId)R.lastId=v.lastId;
  // 82: rinnovo spento dopo che è già ripartito: finisce alla fine del periodo in corso (prima sparivano anche le quote dei mesi passati)
  if(rin)R.rin=rin;else if(a?.rin&&due===due0&&(a.stop||cm>due)){R.rin=a.rin;R.stop=a.stop||annualInfo(a).due}
  // «già recuperato»: vale dal mese in cui lo scrivi (i mesi prima restano com'erano; in una voce nuova non contano). Vuoto = una quota per ogni mese passato
  // 82: non toccato = resta dal suo mese anche se cambi la scadenza (prima ripartiva da oggi e le quote già recuperate si perdevano)
  if(sv==null){delete R.saved;delete R.savedFor;delete R.savedAt;R.from=f}
  else{R.savedAt=sv===sv0?a.savedAt||a.from:cm;R.saved=sv;R.savedFor=due;R.from=!a?cm:sv0==null&&f<cm?f:a.from<R.savedAt?a.from:R.savedAt}
  return R;
}
/* 81: la spesa da cui parte il conto della voce a, cercata tra quelle di quel giorno: se c'è una spesa collegata vale solo quella;
   altrimenti solo se è l'unica possibile (categoria, importo) e la nota non parla d'altro. Nel dubbio nessuna */
function annBase(a,day){
  if(a.lastId){const e=day.find(e=>e.id===a.lastId);if(e||state.expenses.some(e=>e.id===a.lastId))return e||null}
  const c=day.filter(e=>e.category===a.cat&&e.amount>=a.amount*.5);if(c.length!==1||annList().some(b=>b.id!==a.id&&b.paid===a.paid&&b.cat===a.cat))return null;
  // 82: stesso importo = è lei anche se la nota è «Allianz»; ma non se quel giorno un'altra spesa, di qualunque categoria, va bene quanto o più di lei
  const x=c[0],w=annWords(x.note),nm=annWords(a.name),eq=e=>Math.abs(e.amount-a.amount)<.005,hit=e=>{const W=annWords(e.note);return nm.filter(v=>annHit([v],W)).length};
  if(w.length&&!eq(x)&&!annHit(w,annWords(a.name+' '+a.cat)))return null;
  const h=hit(x);return day.some(e=>e!==x&&e.amount>=a.amount*.5&&(hit(e)>h||eq(e)&&hit(e)>=h))?null:x;
}
/* 81: corretta nei movimenti la data della spesa da cui parte il conto: la spesa annuale la segue. 82: anche l'importo, se la spesa è
   collegata e i due importi erano uguali. old, was: data e importo di prima. Restituisce [prima, dopo] per «Annulla» */
function annMoved(e,old,was=e.amount){
  if(old===e.date&&was===e.amount)return[];const k=e.date.slice(0,7),ch=[],L=annList().map(a=>{
    let b=a;const n=a.start?ymIdx(a.start)-ymIdx(k):0;
    if(old!==e.date&&a.paid===old&&n>=1&&n<=120&&annBase(a,[...state.expenses.filter(x=>x.date===old&&x!==e),e])===e)b={...a,paid:e.date,len:n,from:a.saved!=null?a.from:idxYm(ymIdx(k)+1)};
    if(was!==e.amount&&e.amount>0&&a.lastId===e.id&&a.amount===was){b={...b,amount:e.amount};if(b.saved>e.amount)b.saved=e.amount}
    if(b!==a)ch.push([a,b]);return b});
  if(ch.length)annSet(L);return ch;
}
function annBack(ch){for(const[a,b]of ch.slice().reverse()){const t=stable(b);if(annList().some(x=>stable(x)===t))annSet(annList().map(x=>stable(x)===t?a:x))}}
async function openAnnual(id,draft){
  if(!id&&annList().length>=ANN_MAX){toast(`Puoi avere al massimo ${ANN_MAX} spese annuali: eliminane una`);return}   // 81: con 61 il controllo dei dati le scartava tutte alla riapertura
  const a=id?annList().find(x=>x.id===id):null,td=todayStr(),cm=td.slice(0,7);
  // voce delle versioni prima, senza data: si propone il mese prima della prima quota, così le cifre restano uguali
  const due0=a?idxYm(annEnd(a)):'',day0=a?a.paid||idxYm(annualInfo(a,annEnd(a)).base)+'-01':'',sv0=a&&a.savedFor===due0&&(a.savedAt||a.saved>0)?a.saved||0:null;
  let d=draft;if(!d&&a)d={...a,rin:a.stop?0:a.rin,due:due0,day:day0,saved:sv0==null?'':sv0};
  if(!d)d={name:'',amount:'',day:td,due:idxYm(ymIdx(cm)+12),cat:'',saved:''};
  const pv=choose(a?'Modifica spesa annuale':'Nuova spesa annuale',`<div class="annForm">
    <label class="f">Nome<input id="annName" maxlength="40" value="${esc(d.name)}" placeholder="es. Assicurazione auto" autocomplete="off"></label>
    <label class="f">Importo €<input id="annAmt" inputmode="decimal" class="num" value="${esc(typeof d.amount==='number'?numIn(d.amount):d.amount)}" placeholder="es. 600" autocomplete="off"></label>
    <div class="annTwo"><label class="f">Data della spesa<input id="annDate" type="date" value="${esc(d.day||'')}"></label>
    <label class="f">Scadenza (mese e anno)<input id="annDue" type="month" value="${esc(d.due||'')}"${d.dueT?' data-touch="1"':''}></label></div>
    <p class="small annCalc" id="annCalc" role="status"></p>
    <label class="f">Rinnovo<select id="annRin">${annRinOpts(+d.rin||0)}</select></label>
    <label class="f">Già recuperato € (facoltativo)<input id="annSaved" inputmode="decimal" class="num" value="${esc(typeof d.saved==='number'?(d.saved?numIn(d.saved):'0'):d.saved||'')}" placeholder="vuoto = lo calcola l’app" autocomplete="off"></label>
    <label class="f">Categoria<input id="annCat" list="annCatDl" maxlength="80" value="${esc(d.cat)}" placeholder="vuoto = come il nome" autocomplete="off"></label>
    <datalist id="annCatDl">${state.cats.map(c=>`<option value="${esc(c)}">`).join('')}</datalist>
    <p class="muted small">La spesa esce per intero nel suo mese (segnala nei Movimenti, se non c'è già). Dal mese dopo e fino alla scadenza ti dico quanto tenere da parte ogni mese per recuperarla. Se finora non hai tenuto da parte niente, scrivi 0 in «Già recuperato». L'anno dopo aggiungi la spesa nuova col suo importo.</p></div>`,
    [{label:'Salva',v:'ok',primary:true},{label:'Annulla',v:''}]);
  annEd={a,due0,sv0};annCalc();
  if(await pv!=='ok')return;
  const name=$('annName').value.replace(/\s+/g,' ').trim().slice(0,40),amount=round2(parseNum($('annAmt').value)),day=$('annDate').value,due=$('annDue').value,rin=+$('annRin').value||0;
  let cat=$('annCat').value.replace(/\s+/g,' ').trim()||name;
  const nd={name,amount:$('annAmt').value,day,due,rin,cat:$('annCat').value,lastId:d.lastId,saved:$('annSaved').value,dueT:$('annDue').dataset.touch};   // 81: la scadenza scelta a mano resta anche dopo un errore
  const bad=(k,msg)=>{const p=openAnnual(id,nd);invalid($(k),msg);return p};   // 81: si torna sul campo da correggere
  if(!name)return bad('annName','Scrivi il nome della spesa');
  if(!isDay(day))return bad('annDate','Scegli la data della spesa');
  if(!isYm(due))return bad('annDue','Scegli il mese e l’anno della scadenza');
  const n=ymIdx(due)-ymIdx(day.slice(0,7));
  if(n<1)return bad('annDue','La scadenza deve essere in un mese dopo la data della spesa');
  if(n>120)return bad('annDue','Tra la data della spesa e la scadenza ci sono più di 10 anni: controlla l’anno');
  if(!a&&due<cm&&!rin)return bad('annDue',`Scaduta ${aMon(annMonthTxt(due))}: non c’è più niente da recuperare`);
  if(!(amount>0&&amount<1e9))return bad('annAmt','Scrivi l’importo (es. 600)');
  const svT=$('annSaved').value.trim(),sv=svT?round2(parseNum(svT)):null;
  if(sv!=null&&!(sv>=0&&sv<=amount))return bad('annSaved','«Già recuperato» deve essere tra 0 e l’importo');
  const ex=state.cats.find(c=>sameCat(c,cat));cat=ex||addCategory(cat,{reuse:true});if(!cat)return openAnnual(id,nd);
  const L=[...annList()],R=annRec({name,amount,day,due,rin,cat,lastId:d.lastId,sv});
  const at=a?L.findIndex(x=>x.id===a.id):-1;if(at<0)L.push(R);else L[at]=R;   // 81: eliminata altrove mentre la modificavi: salvi, quindi resta (prima la modifica si perdeva in silenzio)
  // la spesa nuova prende il posto di una uguale che si rinnovava da sola: senza questo la quota si conterebbe due volte
  let off='';if(!a)for(const[i,x]of L.entries())if(x!==R&&x.rin&&!x.stop&&x.cat===R.cat&&nrm(x.name)===nrm(R.name)){
    // si ferma alla scadenza più vicina alla spesa nuova: i mesi già passati (e la quota di questo) restano com'erano
    const E0=annEnd(x),j=Math.floor((ymIdx(day.slice(0,7))+x.rin/2-E0)/x.rin);L[i]={...x};if(j>0)L[i].stop=idxYm(E0+j*x.rin);else delete L[i].rin;off=' · ho spento il rinnovo di quella di prima'}
  annSet(L);save();render();
  const I=annualInfo(R);
  toast(`${a?'Aggiornata':'Aggiunta'}: ${name}, ${euro(amount)} · ${I.done?'già recuperata':`${euro(I.q)} al mese ${I.quota?'':`da ${annMonthTxt(idxYm(I.first))} `}fino ${aMon(annMonthTxt(I.due))}`}${off}`);
  return true;
}
$('pickDlg').addEventListener('input',ev=>{const k=ev.target.id;if(!['annAmt','annDate','annDue','annSaved','annRin'].includes(k))return;
  // nuova spesa: la scadenza segue la data (un anno dopo) finché non la tocchi
  if(k==='annDue')ev.target.dataset.touch='1';
  if(k==='annDate'&&!$('annDue').dataset.touch&&isDay(ev.target.value)&&$('pickTitle').textContent.startsWith('Nuova'))$('annDue').value=idxYm(ymIdx(ev.target.value.slice(0,7))+12);
  annCalc()});
/* 80: spese annuali create dalla 76 alla 79 partendo da una spesa già fatta: la quota si divideva dal mese in cui le avevi aggiunte.
   Ora si conta dalla data della spesa collegata. Chi ha scritto «già messo da parte» resta com'è. */
function annMigrate(){
  let ch=false;const cm=todayStr().slice(0,7),L=annList().map(a=>{
    // 81: scadenza cambiata da un dispositivo con la 79, che non conosce data e mesi (paid, len): i mesi si rifanno dalla stessa data
    if(a.paid&&a.len&&a.start){const n=ymIdx(a.start)-ymIdx(a.paid.slice(0,7));if(n!==a.len){a={...a};if(n>=1&&n<=120)a.len=n;else{delete a.paid;delete a.len}ch=true}}
    if(a.paid||!a.lastId||!a.start||a.saved>0||a.savedAt||a.start<cm)return a;
    const e=state.expenses.find(x=>x.id===a.lastId),n=e?ymIdx(a.start)-ymIdx(e.date.slice(0,7)):0;if(n<1||n>120)return a;
    ch=true;const f=idxYm(ymIdx(e.date.slice(0,7))+1);return{...a,paid:e.date,len:n,from:a.from<f?a.from:f}});
  // 81: timbro «appena dopo» quello che c'era, non l'ora di adesso: una modifica vera fatta su un altro dispositivo vince sempre
  if(ch){state.prefs.annual=L;state.stamps['prefs:annual']=(+state.stamps['prefs:annual']||0)+1}return ch;
}
async function delAnnual(id){
  const a=annList().find(x=>x.id===id);if(!a)return;
  const v=await choose('Eliminare la spesa annuale?',`<p><b>${esc(a.name)}</b> (${euro(a.amount)}, fino ${esc(aMon(annMonthTxt(annualInfo(a).due)))}): non ti dirò più quanto tenere da parte. La spesa nei movimenti resta.</p>`,[{label:'Elimina',v:'ok',primary:true},{label:'Annulla',v:''}]);
  if(v!=='ok')return;
  annSet(annList().filter(x=>x.id!==id));save();render();toast('Spesa annuale eliminata');
}
on('annNew','click',()=>openAnnual(null));
on('annCard','click',ev=>{const b=ev.target.closest('button');if(!b)return;
  if(b.id==='annFirst')openAnnual(null);else if(b.dataset.annEdit)openAnnual(b.dataset.annEdit);else if(b.dataset.annDel)delAnnual(b.dataset.annDel)});
// ---- finestra Nuovo / Modifica
let lnEditing=null,lnEvs=[];
const lnTanParse=v=>{const x=Number(String(v||'').replace(/\s|%/g,'').replace(',','.'));return Number.isFinite(x)?x:NaN};
function lnForm(){
  const q=Math.round(Number(String($('lnN').value).replace(/\D/g,''))),yrs=$('lnNu').value==='y';
  return{P:parseNum($('lnP').value),tan:lnTanParse($('lnTan').value),n:yrs?q*12:q,start:$('lnStart').value,fee:parseNum($('lnFee').value)||0,bank:parseNum($('lnBank').value)};
}
function lnEvHtml(){
  $('lnEv').innerHTML=lnEvs.length?lnEvs.map((e,i)=>`<div class="lnEvRow">
    <label class="f">${e.t==='extra'?'Versato con la rata di':e.t==='saldo'?'Dopo la rata di':'Dalla rata di'}<input type="month" data-lev="ym" data-i="${i}" value="${esc(e.ym||'')}"></label>
    ${e.t==='saldo'?`<label class="f">Debito residuo secondo la banca €<input data-lev="res" data-i="${i}" inputmode="decimal" class="num" placeholder="es. 85000,00" value="${esc(e.res===0?'0':e.res!=null&&e.res!==''?numIn(e.res):'')}"></label>`
    :e.t==='extra'?`<label class="f">Capitale versato €<input data-lev="amount" data-i="${i}" inputmode="decimal" class="num" value="${esc(e.amount?numIn(e.amount):'')}"></label>
      <label class="f">Dopo<select data-lev="mode" data-i="${i}"><option value="rata"${e.mode!=='durata'?' selected':''}>Ricalcola la rata</option><option value="durata"${e.mode==='durata'?' selected':''}>Accorcia la durata</option></select></label>`
    :`<label class="f">Nuovo TAN %<input data-lev="tan" data-i="${i}" inputmode="decimal" class="num" value="${esc(e.tan!=null&&e.tan!==''?String(e.tan).replace('.',','):'')}"></label>`}
    <button type="button" class="iconBtn" data-lev-del="${i}" aria-label="Togli">✕</button></div>`).join(''):'<p class="muted lnTip">Nessuno. Se hai versato del capitale in più o se il tasso è cambiato (mutuo variabile), aggiungilo qui. Se il debito che resta non coincide con quello della banca, aggiungi «Debito residuo della banca».</p>';
}
function lnEvToPlan(f){   // dalla finestra agli eventi del piano (mese → numero della rata)
  const L={start:f.start},out=[];
  for(const e of lnEvs){if(!/^\d{4}-\d{2}$/.test(e.ym||''))continue;const k=loanKOf(L,e.ym);if(!(k>=1&&k<=f.n))continue;
    if(e.t==='extra'){const a=parseNum(e.amount);if(a>0)out.push({t:'extra',k,amount:a,mode:e.mode==='durata'?'durata':'rata'})}
    else if(e.t==='saldo'){const v=parseNum(e.res);if(String(e.res??'').trim()!==''&&v>=0)out.push({t:'saldo',k,res:round2(v)})}
    else{const t=lnTanParse(e.tan);if(t>=0&&t<=30)out.push({t:'tasso',k,tan:t})}}
  return out;
}
const lnValid=f=>f.P>0&&f.tan>=0&&f.tan<=30&&f.n>=1&&f.n<=600&&DATE_RE.test(f.start)&&f.fee>=0&&f.fee<=100;
function lnPreview(){
  const f=lnForm(),pv=$('lnPrev');
  $('lnNy').textContent=f.n>0?($('lnNu').value==='y'?'= '+f.n+' rate mensili':'= '+yrsMonths(f.n)):'';
  if(!lnValid(f)){pv.innerHTML='<span class="muted">Scrivi importo, tasso, durata e data di inizio: qui vedi subito la rata, l’inizio e la fine.</span>';return}
  const pl=loanPlan({...f,ev:lnEvToPlan(f)}),r=pl.rows,r1=r[0];if(!r1){pv.textContent=pl.err||'';return}
  const it=sumC(r,'int'),ft=sumC(r,'fee'),ex=sumC(r,'extra');
  let h=`<div class="lnEq num"><span class="muted">Rata</span> ${lnSplitTxt(r1,false)}</div>
    <p class="muted">Interessi della 1ª rata: ${euro(f.P)} × ${lnPct(f.tan)} ÷ 12 = ${euro(r1.int)}. Solo ${artI(euro(r1.cap))} ${euro(r1.cap)} di capitale abbassano il debito.</p>
    <p class="lnSpan"><b>Inizio</b> ${esc(lnDay(loanDate(f,1)))} · <b>Fine</b> ${esc(lnDay(loanDate(f,r.length)))} · ${r.length} rate</p>
    <p class="muted">In tutto: capitale ${euro(f.P)} + interessi ${euro(it)}${ft?` + spese ${euro(ft)}`:''} = ${euro(round2(f.P+it+ft))}${ex?` (di cui ${euro(ex)} versati a parte)`:''}.</p>`;
  for(const x of r.filter(x=>x.adj)){const nx=r[x.k];
    h+=`<p class="lnAdj">🏦 Dopo la rata di ${esc(lnMonth(loanDate(f,x.k)))} il calcolo dava ${euro(round2(x.res+x.adj))}, la banca indica <b>${euro(x.res)}</b> (${x.adj>0?euro(x.adj)+' in meno':euro(-x.adj)+' in più'}). Da lì la rata è ${nx?`<b>${euro(nx.rata)}</b>${nx.fee?` + ${euro(nx.fee)} di spese = <b>${euro(nx.tot)}</b>`:''}`:'finita'}.</p>`}
  if(f.bank>0){
    // la rata di adesso (dopo versamenti e cambi di tasso), con o senza le spese di incasso
    const td=todayStr();let pk=loanKOf(f,td.slice(0,7));if(pk>=1&&isoDate(loanDate(f,pk))>td)pk--;
    const cur=r[Math.max(0,Math.min(r.length-1,pk))],same=(a,b)=>Math.abs(a-b)<=0.05;
    const ord=[...r.slice(Math.max(0,Math.min(r.length-1,pk))),...r.slice(0,Math.max(0,Math.min(r.length-1,pk))).reverse()];   // prima la rata di adesso, poi le seguenti, poi le passate
    const hit=ord.find(x=>same(x.tot,f.bank)),hitNoFee=f.fee>0&&!hit&&ord.find(x=>same(x.rata,f.bank));
    h+=hit?`<p class="pos">✓ Coincide con la rata della banca${hit===cur?(cur.k>1?' (rata attuale)':''):hit.k>1?` (rata di ${esc(lnMonth(loanDate(f,hit.k)))})`:''}.</p>`
      :hitNoFee?`<p class="pos">✓ Coincide con la rata della banca${hitNoFee===cur?(cur.k>1?' (rata attuale)':''):hitNoFee.k>1?` (rata di ${esc(lnMonth(loanDate(f,hitNoFee.k)))})`:''}: la banca la indica senza ${artI(euro(f.fee))} ${euro(f.fee)} di spese di incasso, che si aggiungono (in tutto ${euro(hitNoFee.tot)}).</p>`
      :`<p class="warnTxt">La banca chiede ${euro(f.bank)}, il calcolo dà ${euro(cur.tot)}${cur.fee?` (${euro(cur.rata)} + ${euro(cur.fee)} di spese)`:''}: ${f.bank>cur.tot?euro(round2(f.bank-cur.tot))+' in più':euro(round2(cur.tot-f.bank))+' in meno'}. Controlla tasso, durata, spese di incasso e versamenti (se la banca ha abbassato la rata, il versamento va su «Ricalcola la rata», non su «Accorcia la durata»), oppure aggiungi «Debito residuo della banca».</p>`}
  if(pl.err)h+=`<p class="err">${esc(pl.err)}</p>`;
  pv.innerHTML=h;
}
function openLoan(L){
  lnEditing=L?L.id:null;$('loanTitle').textContent=L?'Modifica: '+L.name:'Nuovo mutuo o prestito';
  const yrs=!L||L.n%12===0;
  $('lnName').value=L?.name||'';$('lnP').value=L?numIn(L.P):'';$('lnTan').value=L?String(L.tan).replace('.',','):'';
  $('lnNu').value=yrs?'y':'m';$('lnN').value=L?String(yrs?L.n/12:L.n):'';
  $('lnStart').value=L?.start||isoDate(new Date(new Date().getFullYear(),new Date().getMonth()+1,1));
  $('lnFee').value=L?.fee?numIn(L.fee):'';$('lnBank').value=L?.bank?numIn(L.bank):'';
  lnEvs=L?L.ev.map(e=>({...e,ym:loanYM(L,e.k)})):[];
  $('lnDel').hidden=!L;$('lnErr').hidden=true;lnEvHtml();lnPreview();$('loanDlg').showModal();
  if(!L)focusSoon('lnName',50);
}
// «Debito residuo della banca»: di base dopo l'ultima rata già pagata
function lnAddSaldo(){
  const f=lnForm(),td=todayStr();let ym=td.slice(0,7);
  if(DATE_RE.test(f.start)){let k=loanKOf(f,ym);if(k>=1&&isoDate(loanDate(f,k))>td)k--;ym=loanYM(f,Math.max(1,k))}
  lnEvs.push({t:'saldo',ym,res:''});lnEvHtml();lnPreview();
  const ins=$('lnEv').querySelectorAll('[data-lev="res"]');const el=ins[ins.length-1];if(el){el.scrollIntoView({block:'center'});el.focus()}
}
function saveLoan(ev){
  ev.preventDefault();const f=lnForm(),er=$('lnErr');
  const bad=!(f.P>0)?'Scrivi l’importo del mutuo (o il debito che resta oggi).':!(f.tan>=0&&f.tan<=30)?'Il tasso deve essere tra 0 e 30 (es. 2,85).'
    :!(f.n>=1&&f.n<=600)?'La durata va da 1 a 600 mesi (50 anni).':!DATE_RE.test(f.start)?'Scegli la data di inizio (la prima rata).':!(f.fee>=0&&f.fee<=100)?'Le spese di incasso vanno da 0 a 100 €.':'';
  if(bad){er.textContent=bad;er.hidden=false;return}
  const evs=lnEvToPlan(f),pl=loanPlan({...f,ev:evs});
  if(pl.err){er.textContent=pl.err+': controlla i cambi di tasso.';er.hidden=false;return}
  const data={name:$('lnName').value.replace(/\s+/g,' ').trim().slice(0,40)||'Mutuo',P:round2(f.P),tan:Math.round(f.tan*1000)/1000,n:f.n,start:f.start,fee:round2(f.fee),bank:f.bank>0?round2(f.bank):0,ev:evs,u:now()};
  const L=lnEditing&&state.loans.find(x=>x.id===lnEditing);
  if(L)Object.assign(L,data,{u:nowFor(L)});else state.loans.push({id:newId(),icon:/prestit|auto|finanz/i.test(data.name)?'🚗':'🏠',...data});
  $('loanDlg').close();save();
  const LL=L||state.loans[state.loans.length-1],off=loanRecOffer(LL),msg=L?'Mutuo aggiornato':'Mutuo aggiunto';
  if(off)toast(`${msg}. Vuoi la spesa ricorrente della rata (${euro(off.amount)} il giorno ${off.day})? Così l’app la conta tra le spese in arrivo.`,{label:'Crea ricorrente',fn:()=>loanRecCreate(LL.id)});
  else toast(msg);
}
/* Scelta dell'utente (74): un prestito segnato solo in Piani non toglie la rata da «Oggi puoi spendere». Quando lo salvi, se non c'è
   già una ricorrente attiva che sembra la sua rata (stessa regola dei Prossimi 30 giorni: importo ±1% e nome/categoria da rata),
   l'app propone di crearla: un tocco, nessun numero cambia senza che tu lo chieda. */
function loanRecOffer(L){
  if(!L)return null;let I;try{I=loanInfo(L)}catch{return null}
  if(!I.next)return null;
  const k=I.paid+1,date=isoDate(loanDate(L,k)),mk=date.slice(0,7),tot=I.next.tot,same=a=>Math.abs(a-tot)<=Math.max(1,tot*.01);
  const lnN=nrm(L.name),like=(c,n)=>{const t=nrm(`${c||''} ${n||''} ${grpOf(c)?.name||''}`);return LOAN_LIKE.test(t)||(lnN.length>=3&&t.includes(lnN))};
  if(state.recurring.some(r=>(!r.end||r.end>=mk)&&same(r.amount)&&like(r.category,r.note)))return null;
  return{amount:round2(tot),day:+L.start.slice(8,10),start:mk,end:I.end?isoDate(I.end).slice(0,7):''};
}
function loanRecCreate(id){
  const L=state.loans.find(x=>x.id===id),o=loanRecOffer(L);if(!o)return toast('C\'è già una ricorrente per questa rata');
  const car=/prestit|auto|finanz|leasing/.test(nrm(L.name)),pick=state.cats.filter(c=>LOAN_LIKE.test(nrm(c)));
  const cat=pick.find(c=>car?/prestit|finanz|leasing/.test(nrm(c)):/mutu/.test(nrm(c)))||pick[0]||addCategory(car?'Prestiti':'Mutuo',{reuse:true});
  if(!cat)return;
  state.recurring.push({id:newId(),day:o.day,amount:o.amount,category:cat,note:L.name,start:o.start,end:o.end,u:now()});
  runRecurring();save();
  toast(`Ricorrente creata: ${euro(o.amount)} ogni mese il giorno ${o.day}, in «${cat}»`,{label:'Vedi',fn:()=>show('budget')});
}
// ---- piano completo
let lnPlanId=null;
function openLoanPlan(id){
  const L=state.loans.find(x=>x.id===id);if(!L)return;lnPlanId=id;const I=loanInfo(L),cy=new Date().getFullYear(),F=!!L.fee;
  $('lnPlanTitle').textContent='Piano rata per rata · '+L.name;
  $('lnPlanSub').textContent=`${euro(L.P)} al ${lnPct(L.tan)}, dal ${lnDay(loanDate(L,1))} al ${lnDay(I.end)}. Rata = capitale + interessi${F?' + '+euro(L.fee)+' di spese di incasso':''}; gli interessi sono il debito residuo × TAN ÷ 12 e solo il capitale abbassa il debito. Le rate già pagate sono segnate con ✓.`;
  const by=new Map();for(const r of I.rows){const yy=loanDate(L,r.k).getFullYear();if(!by.has(yy))by.set(yy,[]);by.get(yy).push(r)}
  let h='';
  for(const[yy,rs]of by){
    h+=`<details class="lnYear"${yy===cy?' open':''}><summary><b>${yy}</b><span class="num">${rs.length} rate · interessi ${euro(sumC(rs,'int'))} · capitale ${euro(round2(sumC(rs,'cap')+sumC(rs,'extra')))}${F?' · spese '+euro(sumC(rs,'fee')):''} · resta ${euro(rs[rs.length-1].res)}</span></summary>
      <div class="tableWrap"><table class="lnTab"><thead><tr><th>N.</th><th>Data</th><th>Capitale</th><th>Interessi</th>${F?'<th>Spese</th>':''}<th>Rata</th><th>Debito residuo</th></tr></thead><tbody>${
      rs.map(r=>{const d=loanDate(L,r.k),ev=L.ev.filter(e=>e.k===r.k);
        return`<tr class="${r.k<=I.paid?'paid':''}"><td>${r.k<=I.paid?'✓ ':''}${r.k}</td><td>${lnNum(d)}${ev.some(e=>e.t==='tasso')?`<small>TAN ${lnPct(r.tan)}</small>`:''}</td>
          <td class="num">${euro(r.cap)}${r.extra?`<small>+ versati ${euro(r.extra)}</small>`:''}${r.adj?`<small>🏦 debito allineato alla banca (${r.adj>0?'−':'+'}${euro(Math.abs(r.adj))})</small>`:''}</td><td class="num">${euro(r.int)}</td>${F?`<td class="num">${euro(r.fee)}</td>`:''}<td class="num"><b>${euro(r.tot)}</b></td><td class="num">${euro(r.res)}</td></tr>`}).join('')}</tbody></table></div></details>`}
  const ex=sumC(I.rows,'extra'),paidTot=round2(sumC(I.rows,'tot')+ex);
  h+=`<p class="lnTot num">In tutto paghi ${euro(paidTot)} = capitale ${euro(L.P)} + interessi ${euro(I.intTot)}${F?` + spese ${euro(I.feeTot)}`:''}${ex?` (di cui ${euro(ex)} di versamenti)`:''}</p>`;
  $('lnPlanBody').innerHTML=h;$('lnPlanDlg').showModal();
}
function loanCsv(){
  const L=state.loans.find(x=>x.id===lnPlanId);if(!L)return;const I=loanInfo(L),n2=v=>String(v.toFixed(2)).replace('.',',');
  const A=I.rows.some(r=>r.adj);   // colonna «Correzione banca» solo se serve
  const lines=['N.;Data;Quota capitale;Interessi;Spese;Rata totale;Capitale versato;Debito residuo;TAN %'+(A?';Correzione banca':'')];
  for(const r of I.rows)lines.push([r.k,lnNum(loanDate(L,r.k)),n2(r.cap),n2(r.int),n2(r.fee),n2(r.tot),n2(r.extra),n2(r.res),String(r.tan).replace('.',','),...(A?[r.adj?n2(-r.adj):'']:[])].join(';'));
  download(`Piano ${L.name.replace(/[\\/:*?"<>|]/g,'')}.csv`,'\ufeff'+lines.join('\r\n'),'text/csv');
}
(()=>{
  on('lnNew','click',()=>openLoan(null));on('lnCancel','click',()=>$('loanDlg').close());on('loanForm','submit',saveLoan);
  on('lnPlanX','click',()=>$('lnPlanDlg').close());on('lnPlanOk','click',()=>$('lnPlanDlg').close());on('lnCsv','click',loanCsv);
  on('lnDel','click',()=>{const L=state.loans.find(x=>x.id===lnEditing);if(!L||!confirm(`Eliminare «${L.name}»?`))return;
    const i=state.loans.indexOf(L);state.loans.splice(i,1);tombstone(L.id,L);$('loanDlg').close();save();
    toast('Mutuo eliminato',{label:'Annulla',fn:()=>{if(state.loans.includes(L))return;L.u=nowFor(L);state.loans.splice(i,0,L);save()}})});
  for(const id of['lnP','lnTan','lnN','lnStart','lnFee','lnBank'])$(id).addEventListener('input',lnPreview);
  $('lnNu').addEventListener('change',()=>{const v=Math.round(Number(String($('lnN').value).replace(/\D/g,'')));   // cambia unità senza cambiare la durata
    if(v>0)$('lnN').value=String($('lnNu').value==='y'?Math.max(1,Math.round(v/12)):v*12);lnPreview()});
  const ymNow=()=>{const n=new Date();return n.getFullYear()+'-'+pad(n.getMonth()+1)};
  on('lnAddX','click',()=>{lnEvs.push({t:'extra',ym:ymNow(),amount:'',mode:'rata'});lnEvHtml();lnPreview()});
  on('lnAddT','click',()=>{lnEvs.push({t:'tasso',ym:ymNow(),tan:''});lnEvHtml();lnPreview()});
  on('lnAddS','click',()=>lnAddSaldo());
  const evSet=ev=>{const x=ev.target.closest('[data-lev]'),e=x&&lnEvs[+x.dataset.i];if(!e)return;e[x.dataset.lev]=x.value;lnPreview()};   // la riga può essere appena stata tolta
  $('lnEv').addEventListener('input',evSet);$('lnEv').addEventListener('change',evSet);
  $('lnEv').addEventListener('click',ev=>{const b=ev.target.closest('[data-lev-del]');if(!b)return;lnEvs.splice(+b.dataset.levDel,1);lnEvHtml();lnPreview()});
  const box=$('loanList');
  box.addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;
    if(b.id==='lnFirst')return openLoan(null);
    if(b.dataset.lnEdit)return openLoan(state.loans.find(x=>x.id===b.dataset.lnEdit));
    if(b.dataset.lnPlan)return openLoanPlan(b.dataset.lnPlan);
    if(b.dataset.lnBank){openLoan(state.loans.find(x=>x.id===b.dataset.lnBank));return lnAddSaldo()}
    if(b.dataset.lnSimopen){const id=b.dataset.lnSimopen;if(lnSim.has(id))lnSim.delete(id);else{const L=state.loans.find(x=>x.id===id),I=loanInfo(L);lnSim.set(id,{amt:'',ym:loanYM(L,Math.min(I.rows.length,I.paid+1)),mode:'rata'})}
      renderLoans();if(lnSim.has(id))box.querySelector(`[data-ln-sim="amt"][data-id="${CSS.escape(id)}"]`)?.focus();return}
    if(b.dataset.lnMode){const sm=lnSim.get(b.dataset.id);if(sm){sm.mode=b.dataset.lnMode;renderLoans()}return}
    if(b.dataset.lnSimsave){const L=state.loans.find(x=>x.id===b.dataset.lnSimsave),sm=lnSim.get(L?.id);if(!L||!sm)return;const a=parseNum(sm.amt),k=loanKOf(L,sm.ym);
      if(!(a>0&&k>=1&&k<=L.n))return;if(!confirm(`Registrare un versamento di capitale di ${euro(a)} insieme alla rata di ${lnMonth(loanDate(L,k))}? ${sm.mode==='durata'?'La durata':'La rata'} verrà ricalcolata.`))return;
      L.ev.push({t:'extra',k,amount:a,mode:sm.mode==='durata'?'durata':'rata'});L.u=nowFor(L);lnSim.delete(L.id);save();toast(sm.mode==='durata'?'Versamento registrato: durata ricalcolata':'Versamento registrato: rata ricalcolata')}
  });
  // il risultato si aggiorna mentre scrivi, senza perdere il punto in cui stai scrivendo
  box.addEventListener('input',ev=>{const x=ev.target.closest('[data-ln-sim]');if(!x)return;const sm=lnSim.get(x.dataset.id);if(!sm)return;sm[x.dataset.lnSim]=x.value;
    const L=state.loans.find(y=>y.id===x.dataset.id);if(!L)return;const tmp=document.createElement('div');tmp.innerHTML=loanSimHtml(L,loanInfo(L));
    const res=x.closest('.lnSimBody')?.querySelector('.lnRes'),nr=tmp.querySelector('.lnRes');if(res&&nr)res.innerHTML=nr.innerHTML});
})();

// =====================================================================
// ---------- Design «E» tappa 2: Analisi › Domande e Piani (budget col segno di oggi, Prossimi 30 giorni) ----------
/* Tutti i numeri vengono dalle funzioni che l'app usa già: previsione dei budget (forecastFor), quota del giorno
   (dailyAllowance), rincari (priceUps), spese insolite (oddSpends), abbonamenti (subsFound), confronto annuale (yoyRows),
   ricorrenti in arrivo (upcomingOn), mutui e prestiti (loanInfo), saldo dei conti (accBalance). Niente cifre inventate. */
const ANA_SUBS=['dom','graf','anno'];
let anaSub='dom';                                  // ultima vista di Analisi (Domande, Grafici, Anno) in questa sessione: il menu riporta lì
const anaTab=()=>ANA_SUBS.includes(anaSub)?anaSub:'dom';
const isCurYM=(Y=y,M=m)=>{const t=new Date();return Y===t.getFullYear()&&M===t.getMonth()+1};
const MONl=i=>MONTHS[i].toLowerCase();
// Movimenti filtrati su una categoria (o un gruppo «g:id») e un periodo di mesi: come il tocco sulle barre di Analisi
function goMovCat(fc,Y,M,Y2=Y,M2=M,label){
  movRange={fc,from:`${Y}-${pad(M)}-01`,to:`${Y2}-${pad(M2)}-${pad(new Date(Y2,M2,0).getDate())}`,label:label||cap(MONl(M-1))+' '+Y};
  $('search').value='';$('fCat').value=fc;movType='';movLimit=MOV_PAGE;show('mov');scrollTo(0,0);
}
function goMovSearch(q){$('search').value=q;$('fCat').value='';movType='';movLimit=MOV_PAGE;show('mov');scrollTo(0,0)}
function goPlan(sel){show('budget');setTimeout(()=>{const el=document.querySelector(sel);(el?.closest('.card')||el)?.scrollIntoView({block:'start',behavior:SMOOTH()})},60)}

// ---- budget del mese guardato: gruppi con budget, più i budget di categoria fuori da essi (stessa regola di prima in Piani)
function budItems(){
  const gB=hasGroups()?sortedGroups().filter(g=>g.budget>0):[],inG=new Set(gB.flatMap(g=>groupCats(g.id)));
  return[...gB.map(g=>({fc:'g:'+g.id,nm:g.name,ic:groupIcon(g),col:groupColor(g),b:effB('g:'+g.id,g.budget),carry:carryOf('g:'+g.id,g.budget),v:groupSpent(g),f:groupForecast(g),
      sub:groupCats(g.id).filter(c=>state.budgets[c]>0).map(c=>({c,b:state.budgets[c],v:catMonth(c)})).filter(s=>s.v>s.b)})),
    ...Object.entries(state.budgets).filter(([c,b])=>b>0&&state.cats.includes(c)&&!inG.has(c)).map(([c,b])=>({fc:c,nm:c,ic:catIcon(c),col:catColor(c),b:effB('c:'+c,b),carry:carryOf('c:'+c,b),v:catMonth(c),f:catForecast(c)}))];
}
/* Stato di un budget: superato, a rischio (la previsione lo supera: «rallenta, al massimo X € al giorno», stessa cifra degli
   avvisi della Home), in linea (quanto resta e quanto al giorno) o, nei mesi passati, rispettato. */
function budState(x,isCur){
  const f=isCur?x.f:null,proj=f?.proj??null;
  // superato solo per le spese con data futura: «a rischio», non «superato» (stessa regola della Home: conta lo speso fino a oggi)
  if(x.v>x.b+.005&&f&&f.spent!=null&&f.spent<=x.b+.005)return{k:'risk',proj,perDay:0,txt:`A rischio: le spese in programma lo superano di ${euro(x.v-x.b)}`};
  if(x.v>x.b+.005)return{k:'over',proj,txt:`Superato di ${euro(x.v-x.b)}`+(proj!=null&&proj>x.v+1?` · a fine mese circa ${euroInt(proj)} se continui così`:'')};
  if(f&&f.overDay&&!f.over){
    const rest=round2(x.b-f.spent-f.fixedLeft),perDay=Math.max(0,rest/Math.max(1,f.daysLeft));
    return{k:'risk',proj,perDay,txt:f.once?`Previsione ${euro(proj)}: superi il budget verso il ${f.overDay}`
      :perDay>=1?`Rallenta: al massimo ${euro(perDay)} al giorno per restare in ${euro(x.b)}`
      :rest>.005?`Rallenta: restano solo ${euro(rest)} fino a fine mese`:`Le spese già in programma (${euro(f.fixedLeft)}) occupano tutto il budget`};
  }
  if(f&&proj!=null){
    const avail=Math.max(0,round2(x.b-f.spent-f.fixedLeft)),perDay=avail/Math.max(1,f.daysLeft);
    return{k:'ok',proj,avail,perDay,txt:f.once?`In linea · previsione ${euro(proj)} a fine mese`:`In linea · ${euro(avail)} disponibili, ${euro(perDay)} al giorno`};
  }
  if(isCur)return{k:'ok',proj:null,txt:`In linea · restano ${euro(x.b-x.v)}`};
  const t=new Date(),fut=y>t.getFullYear()||(y===t.getFullYear()&&m>t.getMonth()+1);
  return{k:fut?'ok':'done',proj:null,txt:fut?`Restano ${euro(x.b-x.v)}`:`Rispettato · avanzati ${euro(x.b-x.v)}`};
}
// righe dei budget (Piani e Domande): barra dello speso, tratteggio fino alla previsione, segno «dove dovresti essere oggi»
function budRowsHtml(items,isCur,act){
  const t=new Date(),dim=new Date(y,m,0).getDate(),nowP=isCur?Math.min(100,(t.getDate()/dim)*100):null;
  return items.map(x=>{
    const s=budState(x,isCur),p=x.b>0?x.v/x.b:x.v>0?1:0,proj=s.proj,col=s.k==='over'?'var(--neg)':x.col;
    const fc=proj!=null&&proj>x.v?`<u class="e2Fc" style="left:${Math.min(p,1)*100}%;width:${Math.max(0,Math.min(proj/x.b,1)-Math.min(p,1))*100}%;--c:${col}" title="Previsione a fine mese: ${esc(euro(proj))}"></u>`:'';
    const cls=s.k==='over'?'neg':s.k==='risk'?'warnTxt':s.k==='done'?'pos':'e2Ok';
    return`<div class="bsRow e2Row${act?' e2Tap':''}" data-bud="${esc(x.fc)}"${proj!=null?` data-proj="${proj}"`:''}${act?` data-e2-mov="${esc(x.fc)}" role="button" tabindex="0" title="Vedi le spese di ${esc(x.nm)}"`:''}><div class="bsHd"><span class="bsNm"><span class="av" style="--c:${x.col}" aria-hidden="true">${esc(x.ic)}</span>${esc(x.nm)}</span><span class="num"><b>${euro(x.v)}</b> <span class="muted">di ${euro(x.b)}</span></span></div>${Math.abs(x.carry||0)>=.005?`<small class="muted num e2Carry">↻ ${x.carry>0?'+':'−'}${euro(Math.abs(x.carry))} di riporto dai mesi prima</small>`:''}
      <div class="bsTr e2Tr" role="progressbar" aria-label="${esc(x.nm)}: speso ${Math.round(p*100)}% del budget${proj!=null?', previsione '+esc(euro(proj)):''}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.min(100,Math.round(p*100))}"><i style="width:${Math.min(p,1)*100}%;background:${col}"></i>${fc}${nowP!=null?`<s class="e2Now" style="left:${nowP.toFixed(1)}%" title="Dove dovresti essere oggi: ${esc(euro(x.b*t.getDate()/dim))}"></s>`:''}</div>
      <small class="num e2St ${cls}">${s.txt}</small>${(x.sub||[]).map(sb=>`<small class="w num">⚠ di cui ${esc(sb.c)}: ${euro(sb.v)} di ${euro(sb.b)} (sotto-limite)</small>`).join('')}</div>`}).join('');
}
const budLegend=isCur=>isCur?`<p class="e2Leg muted"><span><i class="lS"></i>speso</span><span><i class="lF"></i>previsto a fine mese</span><span><i class="lN"></i>dove dovresti essere oggi</span></p>`:'';

// ---- Piani: «al giorno puoi ancora spendere» restando nei budget (stesso conto della Home)
function planAllowance(){
  if(!isCurYM())return null;
  const a=dailyAllowance();if(a?.src!=='budget')return null;
  // giudice 68: tolto quanto speso oggi, il resto si divide per i giorni da domani a fine mese (l'ultimo giorno: per oggi).
  // È la cifra «da domani» della Home (a.tomorrow) e la stessa regola delle righe dei budget e degli avvisi (forecastFor.daysLeft):
  // con un solo budget la cifra in cima e quella della riga coincidono (prima: 20 € in cima e 21,50 € nella riga).
  const rem=round2(a.avail-a.spentToday),nd=Math.max(1,a.daysLeft-1),per=round2(rem/nd);
  return{...a,rem,per,nd};
}
function renderBudSum(){
  const box=$('bsList');if(!box)return;
  const nowD=new Date(),isCur=isCurYM();
  $('bsTitle').textContent='Budget di '+MONl(m-1)+(y!==nowD.getFullYear()?' '+y:'');
  const items=budItems();
  if(!items.length){$('bsDay').hidden=true;box.innerHTML=`<div class="empty">Non hai ancora budget mensili. <button class="small" id="bsFirst">Imposta un budget</button></div>`;return}
  const a=planAllowance(),dim=new Date(y,m,0).getDate();
  const overs=items.filter(x=>x.v>x.b+.005),overTot=round2(overs.reduce((s,x)=>s+x.v-x.b,0));
  const day=$('bsDay');day.hidden=!a;
  if(a){
    const extra=[a.planned+a.upcoming>0?`già tolti ${euro(a.planned+a.upcoming)} di spese in programma`:'',a.annual?`tolta la quota annuale ${euro(a.annual)}`:'',overs.length?`compresi ${artI(euro(overTot))} ${euro(overTot)} oltre su ${overs.map(x=>esc(x.nm)).join(', ')}`:''].filter(Boolean).join(' · ');
    day.innerHTML=a.rem>0
      ?`<b class="num">${euroInt(a.per)}</b><span>al giorno puoi ancora spendere fino al ${dim}, restando nei budget<small class="num">${euro(a.rem)} rimasti ${a.daysLeft>1?`per ${a.nd} ${a.nd===1?'giorno':'giorni'}, da domani`:'per oggi, ultimo giorno del mese'}${extra?' · '+extra:''}</small></span>`
      :`<b class="num neg">0 €</b><span>al giorno: i budget del mese sono già tutti usati<small class="num">sei oltre di ${euro(-a.rem)}${extra?' · '+extra:''}</small></span>`;
    day.classList.toggle('over',a.rem<=0);
  }
  box.innerHTML=budRowsHtml(items,isCur,false)+budLegend(isCur);
}
document.addEventListener('click',ev=>{if(ev.target.closest('#bsEdit,#bsFirst,[data-e2-plan="bud"]')){if(curTab!=='budget')show('budget');const c=document.querySelector('#budget>.budEdit');c.scrollIntoView({block:'start',behavior:SMOOTH()});setTimeout(()=>{   // il cursore va sul primo gruppo/categoria di spese variabili, non su «Mutuo» o «Affitto»
    const fx=/mutuo|affitt|\brata|finanz|prestit|condomin|bollett|assicur|tass|impost/i,ins=[...c.querySelectorAll('input[data-g-budget],input[data-budget]')];
    const nm=el=>el.dataset.budget!=null?el.dataset.budget+' '+(grpOf(el.dataset.budget)?.name||''):(state.groups.find(g=>g.id===el.dataset.gBudget)?.name||'');
    (ins.find(el=>!fx.test(nm(el))&&!(el.dataset.budget!=null&&fixedCats().has(el.dataset.budget)))||ins[0]||c.querySelector('#newCat'))?.focus({preventScroll:true})},400)}});

// ---- Obiettivi: data d'arrivo stimata dal ritmo dei versamenti (stesso ritmo di goalInfo: media degli ultimi 3 mesi)
function goalEta(g){
  const saved=goalSaved(g.id),rest=round2(g.target-saved);if(rest<=0)return null;
  const n0=new Date(),since=isoDate(new Date(n0.getFullYear(),n0.getMonth()-2,1));
  const rate=state.goalMoves.filter(mv=>mv.goal===g.id&&mv.date>=since).reduce((a,mv)=>a+mv.amount,0)/3;
  if(!(rate>0))return{rate:0,txt:g.deadline?'':'Nessun versamento negli ultimi 3 mesi: la data d’arrivo comparirà con i prossimi versamenti.'};
  const n=Math.ceil(rest/rate),d=new Date(n0.getFullYear(),n0.getMonth()+n,1),k=ym(d.getFullYear(),d.getMonth()+1);
  const when=MONl(d.getMonth())+' '+d.getFullYear(),late=g.deadline&&k>g.deadline;
  return{rate:round2(rate),n,ym:k,late,txt:`A questo ritmo (${euro(rate)} al mese) arrivi ${aMon(when)}`+(g.deadline?(late?`: dopo la scadenza (${MONl(+g.deadline.slice(5)-1)} ${g.deadline.slice(0,4)})`:': in tempo per la scadenza'):'')};
}

// ---- Prossimi 30 giorni (da «Regia»): entrate e uscite previste, saldo dei conti giorno per giorno e punto più basso
const LOAN_LIKE=/mutu|\brat[ae]\b|prestit|finanz|leasing|\bcessione\b/;   // testo normalizzato (nrm): voci che sembrano la rata di un prestito
function next30(days=30){
  ensureIdx();
  const t=new Date(),Y=t.getFullYear(),M=t.getMonth()+1,d=t.getDate(),today=todayStr(),cur=today.slice(0,7);
  const end=isoDate(new Date(Y,M-1,d+days)),items=[];
  const dayOf=i=>isoDate(new Date(Y,M-1,d+i));
  for(let i=1;i<=days;i++){const date=dayOf(i);
    for(const r of upcomingOn(date))items.push({date,amount:r.amount,title:r.note||r.category,category:r.category,kind:'rec',out:1});
    for(const e of(byDate.get(date)?.items||[]))items.push({date,amount:e.amount,title:e.note||e.category,category:e.category,kind:'planned',out:1,id:e.id});
    for(const e of(incByDate.get(date)?.items||[]))items.push({date,amount:e.amount,title:e.note||e.category||'Entrata',category:e.category||'',kind:'inc',out:0,id:e.id});
  }
  // spese fisse inserite a mano (es. affitto): se nel mese non ci sono ancora e nessuna ricorrente le copre, arrivano come al solito (stessa regola di dailyAllowance)
  const months=[];for(let k=0;k<=2;k++){const dd=new Date(Y,M-1+k,1);months.push([dd.getFullYear(),dd.getMonth()+1])}
  for(const[c,f]of fixedCats())for(const[py,pm]of months){
    const k=ym(py,pm),dim=new Date(py,pm,0).getDate();
    if(fixedPaid(c,py,pm)||state.recurring.some(r=>r.category===c&&r.start<=k&&(!r.end||r.end>=k)))continue;
    let dd=Math.min(f.day,dim);if(k===cur)dd=Math.min(dim,Math.max(d+1,dd));
    const date=`${k}-${pad(dd)}`;if(date>today&&date<=end)items.push({date,amount:f.amount,title:c,category:c,kind:'fixed',out:1});
  }
  // rate di mutui e prestiti (se non c'è già una spesa o ricorrente dello stesso importo in quel mese).
  // Giudice 68: si guardano anche le spese del mese con data già passata e le ricorrenti attive in quel mese: una rata
  // pagata a mano il 2 (o una ricorrente al giorno 1) quando il piano della banca dice il 5 non va contata di nuovo.
  for(const L of state.loans){let I;try{I=loanInfo(L)}catch{continue}
    for(let k=I.paid+1;k<=I.rows.length;k++){const date=isoDate(loanDate(L,k));if(date>end)break;if(date<=today)continue;
      const tot=I.rows[k-1].tot,mk=date.slice(0,7),same=a=>Math.abs(a-tot)<=Math.max(1,tot*.01),[ly,lm]=mk.split('-').map(Number);
      // R3-1: conta come «rata già pagata» solo una voce che sembra la rata (categoria, nota o gruppo con mutuo/rata/prestito…
      // o il nome del prestito): prima bastava una spesa qualsiasi con lo stesso importo (±1%), es. una spesa al supermercato da 45 €
      // faceva sparire la rata da 45 € del finanziamento del telefono dai Prossimi 30 giorni
      const lnN=nrm(L.name),like=(c,n)=>{const t=nrm(`${c||''} ${n||''} ${grpOf(c)?.name||''}`);return LOAN_LIKE.test(t)||(lnN.length>=3&&t.includes(lnN))};
      if(items.some(x=>x.out&&x.date.slice(0,7)===mk&&same(x.amount)&&like(x.category,x.title))||expMonth(ly,lm).some(e=>same(e.amount)&&like(e.category,e.note))
        ||state.recurring.some(r=>r.start<=mk&&(!r.end||r.end>=mk)&&!state.tomb[`r_${r.id}_${mk}`]&&same(r.amount)&&like(r.category,r.note)))continue;
      items.push({date,amount:tot,title:'Rata '+L.name,category:'',icon:L.icon||'🏠',kind:'loan',out:1})}}
  // stipendio dei mesi che iniziano nella finestra: solo quello già inserito (campo «Stipendio» di quel mese), segnato al 1° del mese
  // come fa l'app. Scelta dell'utente (giudice 68): nessuna stima «come l'ultimo stipendio»; le entrate future registrate contano già sopra.
  for(const[py,pm]of months.slice(1)){const k=ym(py,pm),date=k+'-01';if(date>end)continue;
    const v=+state.salary[k]||0;if(v>0)items.push({date,amount:v,title:'Stipendio di '+MONl(pm-1),category:'',icon:'💼',kind:'sal',out:0})}
  items.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:b.out-a.out||b.amount-a.amount);
  const out=round2(items.reduce((s,x)=>x.out?s+x.amount:s,0)),inc=round2(items.reduce((s,x)=>x.out?s:s+x.amount,0));
  let start=null,min=null;const series=[];
  if(state.accounts.length){
    start=round2(state.accounts.reduce((s,a)=>s+accBalance(a),0));let bal=start;min={v:start,date:today};series.push([today,start]);
    for(let i=1;i<=days;i++){const date=dayOf(i);for(const x of items)if(x.date===date)bal+=x.out?-x.amount:x.amount;bal=round2(bal);series.push([date,bal]);if(bal<min.v-.004)min={v:bal,date}}
  }
  return{items,out,inc,start,min,series,end,days};
}
// larghezza dei due grafici nuovi: misurata una volta e poi riusata finché finestra, testo e densità non cambiano
// (leggere clientWidth a ogni apertura costringe il browser a impaginare tutta la pagina a metà disegno: stesso criterio di gMeasure)
const e2Wc=new Map();
// Prima apertura: niente lettura sincrona (costringerebbe il browser a impaginare due volte). Si disegna con la stima
// (ultima larghezza nota o quella del contenitore principale), si misura al fotogramma successivo, quando l'impaginazione
// serve comunque, e si ridisegna solo quel grafico se la larghezza vera è diversa e nessun disegno più recente l'ha già sostituito.
const e2Wtok=new Map();let e2Wseq=0;
function e2W(id,def,redo){
  const k=innerWidth+'|'+innerHeight+'|'+lpref('scale')+'|'+document.body.classList.contains('arrange')+'|'+(document.documentElement.dataset.density||''),c=e2Wc.get(id);
  if(c&&c.k===k)return c.w;
  const tok=++e2Wseq;e2Wtok.set(id,tok);
  const est=Math.max(280,c?.w||Math.min(def,innerWidth-64));
  if(!redo){const cw=Math.round($(id)?.clientWidth||0);if(cw)e2Wc.set(id,{k,w:Math.max(280,cw)});return Math.max(280,cw||def)}
  requestAnimationFrame(()=>{const cw=Math.round($(id)?.clientWidth||0);if(!cw)return;const w=Math.max(280,cw);e2Wc.set(id,{k,w});
    if(Math.abs(w-est)>2&&e2Wtok.get(id)===tok)try{redo()}catch(err){logError(err,'grafico '+id)}});
  return est;
}
const DF_N30=new Intl.DateTimeFormat('it-IT',{day:'numeric',month:'short'});
const n30Day=date=>DF_N30.format(new Date(date+'T12:00:00')).replace('.','');
function n30Chart(N){
  if(!N.series.length)return'';
  const W=e2W('n30Fig',560,()=>{const f=$('n30Fig');if(f)f.innerHTML=n30Chart(N)}),H=170,l=46,r=W-12,tp=22,bt=H-24,n=N.series.length;
  const vals=N.series.map(s=>s[1]),lo=Math.min(0,...vals),hi=Math.max(...vals,1),step=gNice(hi-lo),y0=Math.floor(lo/step)*step,y1=Math.ceil(hi/step)*step||step;
  const X=i=>l+i/(n-1)*(r-l),Yv=v=>bt-(v-y0)/(y1-y0||1)*(bt-tp);
  let path=`M${X(0).toFixed(1)},${Yv(vals[0]).toFixed(1)}`;for(let i=1;i<n;i++)path+=`H${X(i).toFixed(1)}V${Yv(vals[i]).toFixed(1)}`;
  let ax='';for(let v=y0;v<=y1+.001;v+=step)ax+=`<line x1="${l}" x2="${r}" y1="${Yv(v).toFixed(1)}" y2="${Yv(v).toFixed(1)}" class="n30G${Math.abs(v)<.001?' z':''}"/><text x="${l-6}" y="${(Yv(v)+4).toFixed(1)}" text-anchor="end">${esc(gK(v))}</text>`;
  const mi=N.series.findIndex(s=>s[0]===N.min.date),mx=X(mi),my=Yv(N.min.v),right=mx<r-120;
  const lab=[0,10,20,30].filter(i=>i<n).map(i=>`<text x="${X(i).toFixed(1)}" y="${H-6}" text-anchor="${i===0?'start':i>=n-1?'end':'middle'}">${i===0?'oggi':esc(n30Day(N.series[i][0]))}</text>`).join('');
  const dots=N.items.filter(x=>x.amount>=Math.max(50,(y1-y0)*.04)).map(x=>{const i=N.series.findIndex(s=>s[0]===x.date);return i<0?'':`<circle cx="${X(i).toFixed(1)}" cy="${Yv(N.series[i][1]).toFixed(1)}" r="3.5" class="${x.out?'n30O':'n30I'}"><title>${esc(n30Day(x.date)+': '+x.title+' '+(x.out?'−':'+')+euro(x.amount))}</title></circle>`}).join('');
  return`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Saldo previsto dei prossimi ${N.days} giorni: oggi ${esc(euro(N.start))}, punto più basso ${esc(euro(N.min.v))} il ${esc(n30Day(N.min.date))}">${ax}
    <path d="${path}V${bt}H${X(0).toFixed(1)}Z" class="n30A"/><path d="${path}" class="n30L"/>${dots}
    <circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="5.5" class="n30M"/><text x="${(right?mx+9:mx-9).toFixed(1)}" y="${Math.max(14,my-9).toFixed(1)}" text-anchor="${right?'start':'end'}" class="n30T">${esc(euroInt(N.min.v))}</text>${lab}</svg>`;
}
let n30All=false;
function renderNext30(){
  const box=$('n30Body');if(!box)return;
  const N=next30();
  $('n30Out').textContent=N.items.length?euro(N.out)+' in uscita':'';
  const kind={rec:'ricorrente',planned:'già inserita',inc:'entrata già inserita',fixed:'stima: spesa fissa del mese',loan:'rata del prestito',sal:'stipendio inserito'};
  const tiles=`<div class="n30Tiles"><div><span>Entrate previste</span><b class="num pos">${N.inc?'+'+euroInt(N.inc):'—'}</b></div><div><span>Uscite previste</span><b class="num">${N.out?'−'+euroInt(N.out):'—'}</b></div>`
    +(N.start!=null?`<div class="${N.min.v<0?'low':''}"><span>Punto più basso</span><b class="num${N.min.v<0?' neg':''}">${euroInt(N.min.v)}</b><small class="muted">${N.min.date===todayStr()?'oggi':'il '+esc(n30Day(N.min.date))}</small></div>`
      :`<div><span>Differenza</span><b class="num ${N.inc-N.out<0?'neg':'pos'}">${N.inc-N.out<0?'−':'+'}${euroInt(Math.abs(N.inc-N.out))}</b></div>`)+'</div>';
  const fig=N.start!=null?`<p class="muted n30Cap">Saldo dei conti oggi <b class="num">${euro(N.start)}</b>, poi entrate e uscite previste giorno per giorno.</p><div id="n30Fig" class="gch n30Fig"></div>`
    :`<p class="muted n30Cap">Per vedere il saldo previsto e il punto più basso del mese, aggiungi i tuoi conti con il saldo di oggi. <button type="button" class="small ghost" id="n30Acc">Aggiungi un conto</button></p>`;
  if(!N.items.length){box.innerHTML=`<div class="empty">Nei prossimi 30 giorni non c’è niente in programma: niente ricorrenti, rate, spese o entrate future, né lo stipendio di un mese che inizia nel periodo. Aggiungi le spese ricorrenti qui sotto o una spesa con una data futura.</div>`;return}
  const L=N.items,full=L.length,shown=n30All||full<=8?L:L.slice(0,7);
  box.innerHTML=tiles+fig+`<div class="n30List">${shown.map(x=>{const dd=new Date(x.date+'T12:00:00');
    return`<div class="n30Row${x.out?'':' inc'}"${x.id?` data-id="${esc(x.id)}"`:''}><span class="n30D"><b>${dd.getDate()}</b>${esc(MONl(dd.getMonth()).slice(0,3))}</span>${x.icon?`<span class="av" style="--c:var(--accent)" aria-hidden="true">${esc(x.icon)}</span>`:avatar(x.category,catColor(x.category))}<span class="n30N"><span>${esc(x.title)}</span><small class="muted">${esc(kind[x.kind])}${x.category&&x.kind!=='fixed'?' · '+esc(x.category):''}${x.acc!=null?` · già da parte ${euro(Math.min(x.acc,x.amount))}${x.acc<x.amount-.005?`, mancano ${euro(x.amount-x.acc)}`:''}`:''}</small></span><b class="num ${x.out?'':'pos'}">${x.out?'':'+'}${euro(x.amount)}</b></div>`}).join('')}</div>`
    +(full>8?`<button type="button" class="small ghost" id="n30More">${n30All?'Mostra meno':`Mostra tutte (${full})`}</button>`:'');
  if(N.start!=null){const f=$('n30Fig');if(f)f.innerHTML=n30Chart(N)}
}
document.addEventListener('click',ev=>{
  if(ev.target.closest('#n30More')){n30All=!n30All;renderNext30();return}
  if(ev.target.closest('#n30Acc')){goAcc();return}
  const r=ev.target.closest('.n30Row[data-id]');if(r){const{e}=findItem(r.dataset.id);if(e)openEdit(e.id)}
});

// ---- Analisi › Domande
// 2) categorie sopra il solito: stessa media dei 3 mesi prima (con la stagione) degli avvisi «più del solito», soglie un po' più basse
function aboveUsual(Y,M){
  const t=new Date(),isCur=isCurYM(Y,M),td=todayStr();
  const prev=[];for(let k=1;k<=3;k++){const dd=new Date(Y,M-1-k,1),py=dd.getFullYear(),pm=dd.getMonth()+1;if(expMonth(py,pm).length)prev.push([py,pm])}
  if(prev.length<2)return{few:true,list:[]};
  const N=prev.length,dim=new Date(Y,M,0).getDate(),d=isCur?t.getDate():dim;
  if(isCur&&d<7)return{early:true,list:[]};
  const sumC=Object.create(null),cntC=Object.create(null);
  for(const[py,pm]of prev)for(const e of expMonth(py,pm))if(!isFixedExp(e)){sumC[e.category]=(sumC[e.category]||0)+e.amount;cntC[e.category]=(cntC[e.category]||0)+1}
  const curBy=Object.create(null),curN=Object.create(null);
  for(const e of expMonth(Y,M))if((!isCur||e.date<=td)&&!isFixedExp(e)){curBy[e.category]=(curBy[e.category]||0)+e.amount;curN[e.category]=(curN[e.category]||0)+1}
  const list=Object.entries(curBy).map(([c,v])=>{const avg=(sumC[c]||0)/N*seasonFactor(new Set([c]),Y,M),proj=isCur?v/d*dim:v;
      return{c,v:round2(v),proj:round2(proj),avg:round2(avg),n:curN[c],nU:(cntC[c]||0)/N,save:Math.round(proj-avg)}})
    .filter(x=>x.n>=2&&x.avg>=20&&x.proj>=x.avg*1.15&&x.proj-x.avg>=15&&!/mutuo|affitt|\brata|finanziam|prestit/i.test(x.c))
    .sort((a,b)=>b.save-a.save).slice(0,4);
  for(const x of list){x.spark=[];for(let k=6;k>=1;k--){const dd=new Date(Y,M-1-k,1);x.spark.push(catMonth(x.c,dd.getFullYear(),dd.getMonth()+1))}x.spark.push(x.proj)}
  return{list,isCur};
}
function sparkSvg(v,col){
  const W=80,H=26,mx=Math.max(...v,1),pts=v.map((a,i)=>[(i/(v.length-1))*(W-6)+3,H-3-(a/mx)*(H-6)]);
  return`<svg class="e2Sp" viewBox="0 0 ${W} ${H}" aria-hidden="true"><polyline points="${pts.map(p=>p.map(n=>n.toFixed(1)).join(',')).join(' ')}"/><circle cx="${pts.at(-1)[0].toFixed(1)}" cy="${pts.at(-1)[1].toFixed(1)}" r="3" style="fill:${col}"/></svg>`;
}
function saveIdeas(Y,M){
  const isCur=isCurYM(Y,M),A=aboveUsual(Y,M),other=[];
  if(isCur){
    const t=new Date(),cur=todayStr().slice(0,7);
    let pups=[];try{pups=priceUps(t.getFullYear(),t.getMonth()+1)}catch(err){logError(err,'rincari (domande)')}
    for(const x of pups.slice(0,2))other.push({t:'pu',name:x.name,html:`da ${euro(x.old)} a <b>${euro(x.now)}</b> al mese dal ${itDate(x.since)}`,big:'+'+euroInt(x.year),bigL:'l’anno',act:`data-e2-q="${esc(x.name)}" title="Vedi le spese di ${esc(x.name)}"`});
    try{const pu=new Set(pups.map(x=>nrm(x.name)));for(const x of oddSpends(t.getFullYear(),t.getMonth()+1).filter(x=>!pu.has(nrm(x.e.note))).slice(0,2)){const e=x.e;
      other.push({t:'odd',name:e.note||e.category,html:`${euro(e.amount)} il ${itDate(e.date)}, di solito ${euro(x.usual)}: se non te l’aspettavi, controlla`,big:euroInt(e.amount),bigL:'insolita',act:`data-e2-edit="${esc(e.id)}" title="Apri la spesa"`})}}catch(err){logError(err,'spese insolite (domande)')}
    const prev=[];for(let k=1;k<=3;k++){const dd=new Date(t.getFullYear(),t.getMonth()-k,1),py=dd.getFullYear(),pm=dd.getMonth()+1;if(expMonth(py,pm).length)prev.push([py,pm])}
    if(prev.length>=2){const subs=[...subsFound(prev.flatMap(([py,pm])=>expMonth(py,pm)),cur,prev.length).values()];
      if(subs.length>=2){const tot=round2(subs.reduce((a,x)=>a+x.amount,0));
        other.push({t:'subs',name:`${subs.length} abbonamenti`,html:`${subs.map(x=>esc(x.name)).join(', ')}: ${euro(tot)} al mese. Li usi davvero tutti?`,big:euroInt(tot*12),bigL:'l’anno',act:`data-e2-plan="rec" title="Vedi le spese ricorrenti in Piani"`})}}
  }
  return{...A,other,tot:A.list.reduce((s,x)=>s+x.save,0)};
}
function yoySummary(Y){
  const t=new Date(),cur=Y===t.getFullYear(),py=Y-1,lastM=cur?t.getMonth()+1:12,d=t.getDate(),end=cur?todayStr().slice(5):'12-31';
  let a=0,b=0;const months=[];
  for(let M=1;M<=lastM;M++){
    const upto=cur&&M===lastM?d:31,fa=e=>+e.date.slice(8)<=upto;
    const ca=round2(expMonth(Y,M).filter(fa).reduce((s,e)=>s+e.amount,0)),cb=round2(expMonth(py,M).filter(fa).reduce((s,e)=>s+e.amount,0));
    months.push({M,a:ca,b:cb,d:round2(ca-cb)});
  }
  // totale dello stesso periodo: stesso conto di «Dal 1° gennaio a oggi» del confronto annuale
  const a0=`${Y}-01-01`,a1=`${Y}-${end}`,b0=`${py}-01-01`,b1=`${py}-${end}`;
  for(const e of state.expenses){const dd=e.date;if(dd>=a0&&dd<=a1)a+=e.amount;if(dd>=b0&&dd<=b1)b+=e.amount}
  a=round2(a);b=round2(b);
  return{Y,py,cur,a,b,d:round2(a-b),pct:b?Math.round((a-b)/b*100):null,months,rows:yoyRows(Y)};
}
function yoyFig(S){
  const ms=S.months.filter(x=>x.a||x.b);if(ms.length<1)return'';
  const W=e2W('dqYoyFig',560,()=>{const f=$('dqYoyFig');if(f&&!f.hidden)f.innerHTML=yoyFig(S)}),H=150,l=40,r=W-6,tp=8,bt=H-20,mx=Math.max(...S.months.map(x=>Math.abs(x.d)),1),st=gNice(mx),top=Math.ceil(mx/st)*st,mid=(tp+bt)/2;
  const gw=(r-l)/12,bw=Math.min(26,gw*.62),Yv=v=>mid-v/top*(bt-tp)/2;
  let g=`<line x1="${l}" x2="${r}" y1="${mid}" y2="${mid}" class="n30G z"/>`;
  for(const v of[top,-top])g+=`<line x1="${l}" x2="${r}" y1="${Yv(v).toFixed(1)}" y2="${Yv(v).toFixed(1)}" class="n30G"/><text x="${l-6}" y="${(Yv(v)+4).toFixed(1)}" text-anchor="end">${v>0?'+':'−'}${esc(gK(Math.abs(v)))}</text>`;
  for(let i=0;i<12;i++){const x=S.months[i],cx=l+gw*i+gw/2;
    g+=`<text x="${cx.toFixed(1)}" y="${H-5}" text-anchor="middle">${MONTHS[i][0]}</text>`;
    if(!x||(!x.a&&!x.b))continue;const h=Math.max(1.5,Math.abs(x.d)/top*(bt-tp)/2);
    g+=`<rect x="${(cx-bw/2).toFixed(1)}" y="${(x.d>=0?mid-h:mid).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="3" class="${x.d>0?'up':'dn'}"><title>${MONTHS[i]}: ${S.Y} ${euro(x.a)} · ${S.py} ${euro(x.b)} (${x.d>0?'+':x.d<0?'−':''}${euro(Math.abs(x.d))})</title></rect>`}
  return`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Differenza mese per mese tra ${S.Y} e ${S.py}">${g}</svg>`;
}
// B2 · scheda Analisi: una voce (gruppo o categoria) si mostra solo se nel periodo c'è una spesa: totale netto dei rimborsi > 0.
// A 0 € (o in negativo per un rimborso) non compare nelle righe, barre e legende; i totali restano gli stessi di prima.
function anaShow(v){return v>.005}
function renderDom(){
  const t=new Date(),isCur=isCurYM(),dim=new Date(y,m,0).getDate(),Ml=MONl(m-1);
  setMonthTitle($('dqLabel').closest('h2'),cap(Ml)+' '+y);
  $('dqDay').textContent=isCur?`giorno ${t.getDate()} di ${dim}`:(y<t.getFullYear()||(y===t.getFullYear()&&m<t.getMonth()+1))?'mese concluso':'mese futuro';
  // 1) budget
  const items=budItems(),st=items.map(x=>({x,s:budState(x,isCur)}));
  const over=st.filter(z=>z.s.k==='over'),risk=st.filter(z=>z.s.k==='risk'),okN=st.length-over.length-risk.length;
  const nm=a=>a.map(z=>`<b>${esc(z.x.nm)}</b>`).join(', ');
  let k1,k1s,k1c='';
  if(!items.length){k1='—';k1s='nessun budget';$('dqBudHead').innerHTML='Non hai ancora budget mensili: impostane uno per gruppo o categoria e qui vedrai ogni giorno se sei in linea, con la previsione a fine mese.';
    $('dqBudList').innerHTML=`<span class="e2Acts"><button type="button" class="small primary" data-e2-plan="bud">Imposta un budget</button></span>`}
  else{
    // giudice 68: in un mese futuro i budget non sono «rispettati» (il mese non è iniziato)
    const fut=!isCur&&(y>t.getFullYear()||(y===t.getFullYear()&&m>t.getMonth()+1));
    k1=`${okN} su ${items.length}`;k1s=over.length||risk.length?`${over.length+risk.length} da tenere d’occhio`:isCur?'tutti in linea':fut?'mese non ancora iniziato':'tutti rispettati';k1c=over.length?'neg':risk.length?'warnTxt':'pos';
    const parts=[];
    if(okN)parts.push(fut?`Il mese non è ancora iniziato: ${okN===1?'il budget è ancora tutto da usare':`${artI(okN)} ${okN} budget sono ancora tutti da usare`}.`:`${isCur?'Sei in linea':'Hai rispettato'} su ${okN} ${okN===1?'budget':'budget'}.`);
    if(over.length)parts.push(`${nm(over)} ${over.length===1?(isCur?'è già oltre':'è andato oltre'):(isCur?'sono già oltre':'sono andati oltre')}.`);
    if(risk.length)parts.push(risk.length>2?`${risk.map(z=>`<b>${esc(z.x.nm)}</b>`).join(', ').replace(/, ([^,]*)$/,' e $1')} li supererai prima di fine mese se continui così.`
      :`${risk.map(z=>`<b>${esc(z.x.nm)}</b> lo supererà verso il ${z.x.f.overDay}`).join(', ')} se continui così.`);
    $('dqBudHead').innerHTML=parts.join(' ');
    // B2: si vedono solo i budget con una spesa nel mese (netto dei rimborsi > 0), più quelli a rischio per le spese già in programma;
    // i budget a 0 € restano nel conto «x su y» (un budget non toccato è rispettato) e in Piani, dove servono per pianificare
    const shown=st.filter(z=>anaShow(z.x.v)||z.s.k==='over'||z.s.k==='risk'),hid=st.length-shown.length;
    const hidTxt=hid?`<p class="e2Hint muted dqHid">${hid===1?'Un budget':hid+' budget'} senza spese a ${Ml} non ${hid===1?'compare':'compaiono'} qui: ${hid===1?'resta':'restano'} nel conto «${okN} su ${items.length}» e in Piani.</p>`:'';
    $('dqBudList').innerHTML=(shown.length?budRowsHtml(shown.map(z=>z.x),isCur,true)+budLegend(isCur)+`<p class="e2Hint muted">Tocca un budget per vederne le spese.</p>`+hidTxt
      :`<div class="empty">Nessuna spesa nei budget a ${Ml} ${y}: ${items.length===1?'il budget è ancora a 0 €':`${artI(items.length)} ${items.length} budget sono ancora a 0 €`}.</div>`)
      +`<span class="e2Acts"><button type="button" class="small" data-e2-plan="bud">Cambia i budget in Piani</button></span>`;
  }
  // 2) risparmio
  // risparmio e anno scorso si ricalcolano solo se cambiano i dati, il giorno o il mese guardato (tornare su Domande non li rifà)
  const mk=[hrGen,changeSeq,todayStr(),y,m,state.expenses.length].join('|');if(renderDom.k!==mk||renderDom.st!==state){renderDom.k=mk;renderDom.st=state;renderDom.S2=saveIdeas(y,m);renderDom.S3=yoySummary(y)}
  const S2=renderDom.S2;let k2,k2s,k2c='pos';
  const rows2=S2.list.map(x=>`<div class="e2Idea e2Tap" data-e2-mov="${esc(x.c)}" role="button" tabindex="0" title="Vedi le spese di ${esc(x.c)}"><div class="e2IdT"><b>${esc(x.c)}</b><span class="muted num">${S2.isCur?'previsto':'speso'} ${euroInt(x.proj)} · di solito ${euroInt(x.avg)}</span><span class="muted">${x.n} ${x.n===1?'spesa':'spese'}${S2.isCur?' finora':''} contro ${Math.round(x.nU)} di solito in un mese</span></div>${sparkSvg(x.spark,catColor(x.c))}<div class="e2IdV"><b class="num pos">${euroInt(x.save)}</b><small class="muted">da risparmiare</small></div></div>`).join('')
    +S2.other.map(o=>`<div class="e2Idea e2Tap" ${o.act} role="button" tabindex="0"><div class="e2IdT"><b>${esc(o.name)}</b><span class="muted num">${o.html}</span></div><span></span><div class="e2IdV"><b class="num">${o.big}</b><small class="muted">${o.bigL}</small></div></div>`).join('');
  const nIdeas=S2.list.length+S2.other.length;
  // D77: mese futuro: niente «0 € · nessuna voce oltre il solito… bene così» (il mese non è ancora iniziato)
  const futM=!isCur&&(y>t.getFullYear()||(y===t.getFullYear()&&m>t.getMonth()+1));
  if(futM){k2='—';k2s='mese non ancora iniziato';k2c=''}
  else if(S2.list.length){k2='~\u00a0'+euroInt(S2.tot);k2s=`${S2.isCur?'questo mese':'a '+Ml}, su ${S2.list.length} ${S2.list.length===1?'voce':'voci'}`}
  else if(S2.other.length){k2=String(S2.other.length);k2s=S2.other.length===1?'spunto: rincari, abbonamenti…':'spunti: rincari, abbonamenti…';k2c=''}
  else if(S2.few){k2='—';k2s='servono 2 mesi di spese';k2c=''}
  else{k2='0 €';k2s='nessuna voce oltre il solito'}
  $('dqSaveHead').textContent=futM?`${cap(Ml)} non è ancora iniziato: il confronto con il tuo solito compare quando ci sono le spese del mese.`:S2.few?'Per capire qual è il tuo solito servono le spese di almeno 2 mesi prima di questo: per ora non posso confrontare.'
    :S2.early?'Siamo ai primi giorni del mese: il confronto con il tuo solito compare dal giorno 7.'+(S2.other.length?' Intanto, qualche spunto:':'')
    :S2.list.length?`Voci che ${S2.isCur?'questo mese vanno':'a '+Ml+' sono andate'} oltre il tuo solito (media dei 3 mesi prima, tenendo conto della stagione).`
    :S2.other.length?`Nessuna categoria ${S2.isCur?'va':'è andata'} oltre il solito. Qualche spunto:`:`Nessuna categoria ${S2.isCur?'va':'è andata'} oltre il tuo solito${S2.isCur?' questo mese':' a '+Ml}: bene così.`;
  $('dqSaveList').innerHTML=rows2+(S2.list.length?`<div class="e2Tot"><span>Tornando al tuo solito</span><b class="num">${euroInt(S2.tot)} in meno ${S2.isCur?'questo mese':'a '+Ml}</b></div>`:'');
  // 3) anno scorso
  const S3=renderDom.S3;let k3,k3s,k3c='';
  if(!S3.b||!S3.a){const miss=!S3.b?S3.py:S3.Y;k3='—';k3s=`nessun dato del ${miss}`;   // giudice 68: nomina l'anno che manca davvero (prima, in un anno futuro: «nessun dato del 2026» con il 2026 pieno di spese)
    $('dqYoyHead').innerHTML=!S3.b?`Non ci sono spese ${S3.cur?'dello stesso periodo ':''}del ${S3.py}: il confronto comparirà quando avrai un anno di spese.`:`Non ci sono ancora spese del ${S3.Y} da confrontare con il ${S3.py}.`;$('dqYoyFig').innerHTML='';$('dqYoyFig').hidden=true;$('dqYoyRows').innerHTML='';$('dqYoyBig').textContent=''}
  else{
    k3=S3.pct==null?'—':(S3.pct>0?'+':S3.pct<0?'−':'')+Math.abs(S3.pct)+'%';k3s=`${S3.d>0?'+':S3.d<0?'−':''}${euroInt(Math.abs(S3.d))} ${S3.cur?'da gennaio':'nell’anno'}`;k3c=S3.d>0?'neg':'pos';
    $('dqYoyBig').innerHTML=`<b class="num ${k3c}">${S3.d>0?'+':S3.d<0?'−':''}${euroInt(Math.abs(S3.d))}</b>`;
    $('dqYoyHead').innerHTML=`${S3.cur?`spesi dal 1° gennaio a oggi rispetto allo stesso giorno del ${S3.py}`:`spesi nel ${S3.Y} rispetto al ${S3.py}`} (${euro(S3.a)} contro ${euro(S3.b)}${S3.pct!=null?`, ${S3.pct>0?'+':S3.pct<0?'−':''}${Math.abs(S3.pct)}%`:''}).`;
    $('dqYoyFig').hidden=false;$('dqYoyFig').innerHTML=yoyFig(S3);
    const top=(S3.rows||[]).filter(r=>anaShow(r.a)&&Math.abs(r.d)>=1).slice(0,6);   // B2: solo le voci con spese quest'anno
    $('dqYoyRows').innerHTML=`<p class="e2Leg muted"><span><i class="lDn"></i>speso meno del ${S3.py}</span><span><i class="lUp"></i>speso di più</span>${S3.cur?`<span>${Ml}: fino a oggi</span>`:''}</p>`
      +(top.length?`<div class="e2YoyRows">${top.map(r=>`<div><span>${esc(r.k)}</span><b class="num ${r.d>0?'neg':'pos'}">${r.d>0?'+':'−'}${euroInt(Math.abs(r.d))}</b></div>`).join('')}</div>`:'');
  }
  // dove vanno i soldi (mese guardato): gruppi o categorie, tocca per i movimenti
  const tot=Object.create(null);for(const e of expMonth())tot[bucketOf(e.category)]=(tot[bucketOf(e.category)]||0)+e.amount;
  const rows=Object.entries(tot).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]),mx=rows[0]?.[1]||1,sumAll=round2(rows.reduce((s,x)=>s+x[1],0));
  $('dqWhereTot').textContent=sumAll?euro(sumAll):'';
  $('dqWhere').innerHTML=rows.length?rows.slice(0,8).map(([k,v])=>{const g=hasGroups()?state.groups.find(x=>x.name===k):null;
    const fc=g?'g:'+g.id:state.cats.includes(k)?k:(state.cats.find(c=>!grpOf(c)&&bucketOf(c)===k)||'');const col=g?groupColor(g):catColor(fc||k),ic=g?groupIcon(g):catIcon(fc||k);
    return`<button type="button" class="gsRow"${fc?` data-e2-mov="${esc(fc)}"`:' disabled'} title="Vedi i movimenti di ${esc(k)}"><span class="av" style="--c:${col}" aria-hidden="true">${esc(ic)}</span><span class="gsN">${esc(k)}</span><b class="num">${euro(round2(v))}</b><span class="gsTr" aria-hidden="true"><i style="width:${(v/mx*100).toFixed(1)}%;background:${col}"></i></span></button>`}).join('')
    +(rows.length>8?`<button type="button" class="small ghost" data-sub="graf">Tutte nei Grafici (${rows.length})</button>`:'')
    :`<div class="empty">Nessuna spesa a ${Ml} ${y}. <button type="button" class="small" data-e2-add>＋ Aggiungi una spesa</button></div>`;
  // tre caselle riassunto
  const box=(id,lbl,v,s,c)=>`<button type="button" class="dqKpi" data-e2-go="${id}"><span>${lbl}</span><b class="num ${c}">${v}</b><small>${s}</small></button>`;
  $('dqKpis').innerHTML=box('dqBud','Budget rispettati?',k1,k1s,k1c)+box('dqSave',S2.isCur||!S2.list.length?'Puoi risparmiare':'Potevi risparmiare',k2,k2s,k2c)+box('dqYoy','Rispetto al '+S3.py,k3,k3s,k3c);
}
(()=>{
  const sec=$('dom');
  sec.addEventListener('click',ev=>{
    const b=ev.target.closest('button,.e2Tap');if(!b)return;
    if(b.dataset.e2Go){$(b.dataset.e2Go).scrollIntoView({block:'start',behavior:SMOOTH()});return}
    if(b.dataset.e2Mov!=null){goMovCat(b.dataset.e2Mov,y,m);return}
    if(b.dataset.e2Q!=null){goMovSearch(b.dataset.e2Q);return}
    if(b.dataset.e2Edit){openEdit(b.dataset.e2Edit);return}
    if(b.dataset.e2Plan==='rec'){goPlan('#recList');return}
    if(b.dataset.e2Plan==='bud')return;   // gestito dal clic comune di «Modifica» (va al budget da cambiare)
    if(b.hasAttribute('data-e2-add')){openAdd();return}
    if(b.dataset.sub&&!b.closest('.subnav')){show(b.dataset.sub);return}
  });
  sec.addEventListener('keydown',ev=>{if((ev.key==='Enter'||ev.key===' ')&&ev.target.matches('.e2Tap')){ev.preventDefault();ev.target.click()}});
  on('dqPrev','click',()=>goMonth(-1));on('dqNext','click',()=>goMonth(1));
  let rw=innerWidth,rt;addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(()=>{if(innerWidth===rw)return;rw=innerWidth;if(state&&(curTab==='dom'||curTab==='budget'))try{curTab==='dom'?renderDom():renderNext30()}catch(err){logError(err,'domande')}},150)});
})();

// ---------- Avvio ----------
/* Avvio protetto: ogni passaggio è separato, così un errore non lascia l'app a metà.
   Se i dati non si possono caricare compare una schermata con il motivo e i pulsanti Riprova / Copia rapporto. */
function bootFail(err){
  document.documentElement.classList.remove('booting');
  logError(err,'avvio');
  const b=$('boot');b.hidden=false;b.classList.add('err');
  $('bootTitle').textContent='L\u2019app non è riuscita ad aprirsi';
  $('bootMsg').textContent='I tuoi dati non vengono cancellati. Premi Riprova; se il problema resta, copia il rapporto e mandalo a chi ti aiuta.';
  $('bootErr').hidden=false;$('bootErr').textContent=String(err?.message||err)+(err?.stack?'\n'+String(err.stack).split('\n').slice(0,3).join('\n'):'');
  $('bootBtns').hidden=false;
}
$('bootRetry').addEventListener('click',()=>location.reload());
$('bootCopy').addEventListener('click',async()=>{const t=diagReport().text+'\n\n'+$('bootErr').textContent;try{await navigator.clipboard.writeText(t);$('bootMsg').textContent='Rapporto copiato: incollalo nel messaggio.'}catch{$('bootErr').textContent=t}});
(async()=>{
  try{if(lockOn())openLock('unlock');else document.documentElement.classList.remove('lockPending');renderSecurity()}catch(err){logError(err,'blocco')}
  const slow=setTimeout(()=>{$('bootMsg').textContent='L\u2019archivio del browser risponde lentamente, attendi qualche secondo…'},3500);
  try{await loadState()}
  catch(err){clearTimeout(slow);bootFail(err);return}
  clearTimeout(slow);
  // giudice 73: il link di collegamento si legge subito e si toglie dall'indirizzo (anche mentre si aspetta il PIN)
  const linkHash=/^#\/(collega|c)\//.test(location.hash)?location.hash:'';
  if(linkHash)try{history.replaceState(null,'','#/dati')}catch{}
  await whenUnlocked();   // S1: con il PIN attivo i dati si disegnano solo dopo lo sblocco (prima erano già nella pagina, dietro la schermata)
  const step=(name,fn)=>{try{fn()}catch(err){logError(err,'avvio: '+name)}};
  // Le versioni precedenti potevano salvare una chiave API: la rimuoviamo (l'app ora è solo gratuita)
  step('pulizia',()=>{if(local.claudeKey||local.ocr){delete local.claudeKey;delete local.ocr;writeJSON(LOCAL_KEY,local)}});
  step('aspetto',applyTheme);
  step('grafici',()=>{if(['m','y','12'].includes(local.gPer))gPer=local.gPer});
  step('gruppi',()=>{autoOrgIfNew();addHealthGroup()});
  step('annuali',()=>{if(annMigrate())save()});
  step('archivio persistente',()=>navigator.storage?.persist?.()?.catch?.(()=>{}));
  step('ricorrenti',()=>{resetRecForm();runRecurring()});
  step('importi nascosti',()=>{$('privStart').checked=!!local.privStart;setPriv(!!local.privStart,true)});
  step('ai',renderAi);
  tipsLater=true;   // i consigli si calcolano subito dopo il primo disegno: l'app compare prima
  try{show(linkHash?'dati':(hashTab()||lpref('start')))}catch(err){bootFail(err);return}
  $('boot').hidden=true;document.documentElement.classList.remove('booting');
  if(linkHash)step('link di collegamento',()=>takeLinkFromUrl(linkHash));
  step('scorciatoie',handleLaunch);
  step('aggiornamenti',renderUpdate);
  step('promemoria',()=>{renderRem();remWrite();remSchedule();setTimeout(remCheck,2500)});
  migratePdfs().catch(err=>logError(err,'allegati')).then(()=>{syncSt.lastAuto=Date.now();syncNow()});
  if(renewLeft)step('rinnovo interrotto',()=>{const L=renewLeft;renewLeft=null;
    toast('«Rinnova la cifratura» non era finito: tutto è come prima (stesso cloud e stessa passphrase). Puoi riprovare da Impostazioni.');
    for(const id of L.ids)gh('/gists/'+id,{method:'DELETE',token:L.token}).catch(err=>logError(err,'rinnovo interrotto'))});
  setTimeout(()=>checkUpdate(),3000);
  setTimeout(()=>{try{warmSearch()}catch{}},2000);   // le domande dalla Home trovano il testo già pronto (lavoro a pezzi nei momenti liberi)
  setTimeout(()=>{try{subLimNotice()}catch(err){logError(err,'avviso sotto-limiti')}},1500);
  setTimeout(()=>{try{tourAuto()}catch(err){logError(err,'guida rapida')}},900);
  abLoad().then(()=>{try{renderBanner()}catch{}setTimeout(()=>abTick().catch(()=>{}),8000)}).catch(()=>{});
})();
