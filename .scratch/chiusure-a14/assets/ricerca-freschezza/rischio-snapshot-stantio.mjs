import fs from 'fs';
const B=(o=>o.events??o)(JSON.parse(fs.readFileSync('live.json','utf8')));
const now=Date.parse('2026-07-28T12:20:00Z'), H=3600000;
const age=e=>(now-Number(e.d_agg))/H;
const startsIn=e=>(Number(e.d_sta)-now)/H;
// per-event: eventi imminenti (iniziano entro 48h) e quanto sono "freschi" come pubblicazione
const soon=B.filter(e=>e.d_sta&&startsIn(e)>-24&&startsIn(e)<48);
console.log('eventi che iniziano entro 48h:',soon.length);
for(const T of [1,3,6,12,24,48,72]){
  const missed=soon.filter(e=>age(e)<T).length;
  console.log(`  snapshot vecchio di ${String(T).padStart(2)}h => ${String(missed).padStart(3)} eventi imminenti pubblicati/modificati DOPO lo snapshot (${(100*missed/soon.length).toFixed(0)}%)`);
}
// stesso su A14/A13
const soonR=soon.filter(e=>['A14','A13'].includes(e.c_str));
console.log('\ndi cui su A14/A13:',soonR.length);
for(const T of [6,12,24,48]){
  const m=soonR.filter(e=>age(e)<T).length;
  console.log(`  snapshot ${T}h => ${m} su A14/A13 mancanti/obsoleti`);
}
// distribuzione: lead time fra pubblicazione (d_agg) e inizio (d_sta)
const lead=B.filter(e=>e.d_sta&&e.d_agg).map(e=>(Number(e.d_sta)-Number(e.d_agg))/H).sort((a,b)=>a-b);
const q=p=>lead[Math.floor(p*(lead.length-1))].toFixed(1);
console.log('\nlead time pubblicazione->inizio (ore): min',q(0),'p10',q(.1),'p25',q(.25),'p50',q(.5),'p75',q(.75),'max',q(1));
console.log('pubblicati con meno di 24h di preavviso:',lead.filter(h=>h<24).length,'/',lead.length);
console.log('pubblicati con meno di 48h di preavviso:',lead.filter(h=>h<48).length,'/',lead.length);
console.log('lead time NEGATIVO (modificati dopo l\'inizio):',lead.filter(h=>h<0).length);
