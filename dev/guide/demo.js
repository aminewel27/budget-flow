// Dati INVENTATI per le schermate della guida: archivio di dev/tests/gen.js con affitto, un prestito auto d'esempio,
// un conto e due obiettivi. Nessun dato reale.
const {gen}=require('../tests/gen');
function demo(){
  const d=gen();
  for(const e of d.expenses)if(e.category==='Mutuo'){e.category='Affitto';e.amount=650;e.note='affitto'}
  d.cats=d.cats.map(c=>c==='Mutuo'?'Affitto':c);d.catGroup.Affitto=d.catGroup.Mutuo;delete d.catGroup.Mutuo;
  const g=d.groups.find(x=>x.id==='g_mutuo');g.name='Casa';
  const r=d.recurring.find(x=>x.id==='rmut');if(r){r.category='Affitto';r.amount=650;r.note='affitto'}
  d.recurring.push({id:'rins',day:12,amount:380,category:'Manutenzione auto',note:'assicurazione auto',start:'2027-01',end:'2027-01',u:1});
  d.recurring.push({id:'rluce',day:23,amount:58,category:'Luce',note:'bolletta luce',start:'2026-12',u:1},{id:'rnet',day:27,amount:29.9,category:'Internet e telefono',note:'fibra',start:'2026-12',u:1});
  d.loans=[{id:'ln1',name:'Prestito auto',icon:'🚗',P:9000,tan:6.5,n:48,start:'2024-09-05',fee:0,bank:0,ev:[],u:1}];
  d.accounts=[{id:'acc1',name:'Conto corrente',icon:'🏦',initial:1450,since:'2026-12-15',order:1,u:1}];
  d.goals=[{id:'go1',name:'Vacanza estate',target:2000,deadline:'',u:1},{id:'go2',name:'Fondo emergenze',target:5000,deadline:'2028-06',u:1}];
  d.goalMoves=[];let i=0;
  for(const k of['2026-07','2026-08','2026-09','2026-10','2026-11','2026-12']){
    d.goalMoves.push({id:'gm'+(i++),goal:'go1',date:k+'-02',amount:150,note:'',u:1});d.goalMoves.push({id:'gm'+(i++),goal:'go2',date:k+'-03',amount:200,note:'',u:1})}
  const B={g_spesa:1200,g_cena:700,g_perme:250,g_boll:260,g_trasp:900,g_altro:600};for(const x of d.groups)if(B[x.id])x.budget=B[x.id];
  d.salary['2026-12']=5200;
  return d;
}
module.exports={demo};
