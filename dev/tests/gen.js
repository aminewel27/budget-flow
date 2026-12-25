// Dati INVENTATI: ~11.000 spese su 5 anni (2022-01 → 2026-12-20), gruppi, sottocategorie, ricorrenti, entrate.
function gen(seed=42){
  let s=seed;const rnd=()=>{s=(s*1103515245+12345)&0x7fffffff;return s/0x7fffffff};
  const pick=a=>a[Math.floor(rnd()*a.length)];
  const G=[
    {id:'g_mutuo',name:'Mutuo',icon:'🏠',color:'#7B61FF',budget:0,order:1,subs:['Mutuo']},
    {id:'g_spesa',name:'Spesa',icon:'🛒',color:'#10B981',budget:600,order:2,subs:['Supermercato','Macellaio','Panetteria','Frutta e verdura']},
    {id:'g_trasp',name:'Trasporto',icon:'🚗',color:'#4C8DFF',budget:0,order:3,subs:['Carburante','Biglietti treno e bus','Pedaggi','Parcheggio','Manutenzione auto']},
    {id:'g_boll',name:'Bollette',icon:'💡',color:'#EAB308',budget:0,order:4,subs:['Luce','Gas','Acqua','Internet e telefono','Spese condominiali']},
    {id:'g_cena',name:'Cena fuori',icon:'🍽️',color:'#F97316',budget:200,order:5,subs:['Ristorante','Pizzeria','Aperitivi','Bar e caffè','Cibo a domicilio']},
    {id:'g_salute',name:'Salute',icon:'💊',color:'#EF4444',budget:0,order:6,subs:['Visite mediche','Medicinali','Analisi ed esami','Dentista']},
    {id:'g_perme',name:'Per me',icon:'🎁',color:'#EC4899',budget:150,order:7,subs:['Libri','Vestiti','Hobby','Palestra']},
    {id:'g_altro',name:'Altre spese',icon:'✨',color:'#64748B',budget:0,order:8,subs:['Regali','Varie','Extra','Casa']},
  ];
  const loose=['Animali','Viaggi'];
  const catGroup={},cats=[];
  for(const g of G)for(const c of g.subs){catGroup[c]=g.id;cats.push(c)}
  cats.push(...loose);
  const weights=[['Supermercato',14,15,70],['Bar e caffè',12,1.2,4],['Panetteria',6,2,8],['Carburante',4,40,70],['Pizzeria',3,15,40],['Ristorante',2,30,90],
    ['Frutta e verdura',4,5,20],['Macellaio',2,10,40],['Biglietti treno e bus',3,2,15],['Parcheggio',2,1,6],['Pedaggi',1,3,20],['Aperitivi',2,8,25],
    ['Cibo a domicilio',2,15,35],['Medicinali',1.5,5,30],['Visite mediche',.3,50,150],['Libri',1,8,30],['Vestiti',1,20,90],['Hobby',1,10,60],
    ['Regali',.8,15,80],['Varie',2,3,40],['Extra',1,5,50],['Casa',1,10,120],['Animali',1,10,50],['Viaggi',.2,100,600],['Luce',.25,50,120],['Gas',.25,30,150],
    ['Acqua',.1,20,60],['Manutenzione auto',.1,80,400],['Dentista',.08,60,200],['Analisi ed esami',.1,30,90],['Spese condominiali',.1,80,200]];
  const W=weights.reduce((a,w)=>a+w[1],0);
  const notes={Supermercato:['Esselunga','Coop','Lidl','Conad','spesa settimana'],'Bar e caffè':['caffè','colazione','cappuccino'],Carburante:['benzina','pieno'],Pizzeria:['pizza amici','pizza'],Varie:['ferramenta','cartoleria','posta']};
  const exp=[],pad=n=>String(n).padStart(2,'0');let id=0;
  const start=new Date(2022,0,1),end=new Date(2026,11,20);
  for(let d=new Date(start);d<=end;d.setDate(d.getDate()+1)){
    const date=`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
    const n=Math.floor(rnd()*7)+3; // 3..9, media 6
    for(let i=0;i<n;i++){
      let r=rnd()*W,w=weights[0];for(const x of weights){r-=x[1];if(r<=0){w=x;break}}
      const amount=Math.round((w[2]+rnd()*(w[3]-w[2]))*100)/100;
      const e={id:'s'+(id++).toString(36),date,amount,category:w[0],note:notes[w[0]]?pick(notes[w[0]]):(rnd()<.5?'':w[0].toLowerCase()+' '+Math.floor(rnd()*100)),u:1700000000000+id};
      if(rnd()<.02)e.tag='vacanza '+d.getFullYear();
      exp.push(e);
    }
  }
  const recurring=[
    {id:'rmut',day:5,amount:850,category:'Mutuo',note:'rata mutuo',start:'2022-01',end:'',u:1},
    {id:'rnet',day:10,amount:29.9,category:'Internet e telefono',note:'fibra',start:'2022-01',end:'',u:1},
    {id:'rgym',day:1,amount:45,category:'Palestra',note:'abbonamento palestra',start:'2023-03',end:'',u:1},
    {id:'rstr',day:15,amount:12.99,category:'Hobby',note:'streaming',start:'2022-06',end:'2025-06',u:1},
  ];
  for(const r of recurring){let[Y,M]=r.start.split('-').map(Number);
    for(;;){const k=`${Y}-${pad(M)}`;if(k>'2026-12'||(r.end&&k>r.end))break;const dd=`${k}-${pad(r.day)}`;if(dd<='2026-12-20')exp.push({id:`r_${r.id}_${k}`,date:dd,amount:r.amount,category:r.category,note:r.note,u:1,rec:r.id});if(++M>12){M=1;Y++}}}
  const incomes=[],salary={};
  for(let Y=2022;Y<=2026;Y++)for(let M=1;M<=12;M++){const k=`${Y}-${pad(M)}`;if(k>'2026-12')break;salary[k]=2100+Math.round(rnd()*200);
    if(rnd()<.6)incomes.push({id:'i'+k,date:`${k}-${pad(1+Math.floor(rnd()*27))}`,amount:Math.round(50+rnd()*400),note:pick(['rimborso','vendita usato','regalo']),u:1})}
  const budgets={'Libri':40,'Animali':50,'Supermercato':450};
  return{expenses:exp,incomes,recurring,goals:[],goalMoves:[],groups:G.map(({subs,...g})=>({...g,u:1})),accounts:[],transfers:[],debts:[],docs:[],loans:[],
    catGroup,cats,salary,budgets,payslips:{},prefs:{},catStyle:{},stamps:{},tomb:{},meta:{okIds:[]}};
}
module.exports={gen};
if(require.main===module){const g=gen();console.log(g.expenses.length,'spese',g.incomes.length,'entrate',JSON.stringify(g).length,'byte')}
