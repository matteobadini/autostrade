import fs from 'fs';
const old = JSON.parse(fs.readFileSync('/Users/bad/Code/brainstorm/autostrade/.scratch/chiusure-a14/assets/campioni/previsioni-2026-07-27.json','utf8'));
const nw  = JSON.parse(fs.readFileSync('live.json','utf8'));
const evs = o => o.events ?? o;
const A = evs(old), B = evs(nw);
console.log('eventi: vecchio', A.length, ' nuovo', B.length);
const key = e => String(e.c_ele);
const ma = new Map(A.map(e=>[key(e),e])), mb = new Map(B.map(e=>[key(e),e]));
const added=[...mb.keys()].filter(k=>!ma.has(k)), removed=[...ma.keys()].filter(k=>!mb.has(k));
const common=[...mb.keys()].filter(k=>ma.has(k));
console.log('c_ele: aggiunti',added.length,' rimossi',removed.length,' comuni',common.length);
// modified among common: compare full JSON
let mod=0, modFields=new Map();
for(const k of common){
  const a=ma.get(k), b=mb.get(k);
  if(JSON.stringify(a)!==JSON.stringify(b)){ mod++;
    for(const f of new Set([...Object.keys(a),...Object.keys(b)])){
      if(JSON.stringify(a[f])!==JSON.stringify(b[f])) modFields.set(f,(modFields.get(f)||0)+1);
    }
  }
}
console.log('comuni modificati (byte-diff):',mod);
console.log('campi che cambiano:',[...modFields.entries()].sort((x,y)=>y[1]-x[1]));
// ignoring d_agg only
let modReal=0;
for(const k of common){ const a={...ma.get(k)},b={...mb.get(k)};
  for(const f of ['d_agg','n_ver']){delete a[f];delete b[f];}
  if(JSON.stringify(a)!==JSON.stringify(b)) modReal++; }
console.log('comuni modificati ignorando d_agg/n_ver:',modReal);
// d_agg distribution in new feed
const now = Date.parse('2026-07-28T12:20:00Z');
const ages = B.map(e=>e.d_agg).filter(Boolean).map(v=>(now-Number(v))/3600000).sort((a,b)=>a-b);
const q=p=>ages[Math.floor(p*(ages.length-1))].toFixed(1);
console.log('d_agg presenti',ages.length,'/',B.length,' eta ore: min',q(0),'p10',q(.1),'p25',q(.25),'p50',q(.5),'p75',q(.75),'p90',q(.9),'max',q(1));
console.log('d_agg piu recenti di 15h (=cambiati dal campione):', ages.filter(h=>h<15.0).length);
console.log('d_agg piu recenti di 24h:', ages.filter(h=>h<24).length, ' di 48h:', ages.filter(h=>h<48).length, ' di 7g:', ages.filter(h=>h<168).length);
// horizon
const ds = B.map(e=>e.d_sta).filter(Boolean).sort(); const de=B.map(e=>e.d_sto).filter(Boolean).sort();
console.log('orizzonte: primo d_sta', ds[0], ' ultimo d_sto', de[de.length-1]);
