import fs from 'fs';
const old=JSON.parse(fs.readFileSync('/Users/bad/Code/brainstorm/autostrade/.scratch/chiusure-a14/assets/campioni/previsioni-2026-07-27.json','utf8'));
const nw=JSON.parse(fs.readFileSync('live.json','utf8'));
const A=old.events??old,B=nw.events??nw;
const now=Date.parse('2026-07-28T12:20:00Z');
const k=e=>String(e.c_ele);
const ma=new Map(A.map(e=>[k(e),e])),mb=new Map(B.map(e=>[k(e),e]));
const removed=[...ma.keys()].filter(x=>!mb.has(x));
let expired=0,vanished=[];
for(const x of removed){const e=ma.get(x);const end=Number(e.d_sto);
  if(end&&end<=now)expired++;else vanished.push(e);}
console.log('rimossi',removed.length,'| scaduti (d_sto passato)',expired,'| SPARITI senza scadere',vanished.length);
for(const e of vanished.slice(0,6))console.log('   spariti:',e.c_str,e.c_ele,new Date(Number(e.d_sta)).toISOString(),'->',new Date(Number(e.d_sto)).toISOString());
const added=[...mb.keys()].filter(x=>!ma.has(x));
let addSoon=0;
for(const x of added){const e=mb.get(x);const s=Number(e.d_sta); if(s&&s-now<48*3600000)addSoon++;}
console.log('aggiunti',added.length,'| di cui iniziano entro 48h',addSoon);
for(const x of added.slice(0,6)){const e=mb.get(x);console.log('   nuovo:',e.c_str,e.c_ele,new Date(Number(e.d_sta)).toISOString());}
// imm noise?
const common=[...mb.keys()].filter(x=>ma.has(x));
let immEx=0;
for(const x of common){const a=ma.get(x),b=mb.get(x);
 if(JSON.stringify(a.imm)!==JSON.stringify(b.imm)&&immEx<3){immEx++;
  console.log('  imm OLD:',JSON.stringify(a.imm).slice(0,220));
  console.log('  imm NEW:',JSON.stringify(b.imm).slice(0,220));}}
// substantive churn
const SUB=['d_sta','d_sto','indisponibilita','t_des_it','c_dir','c_str','c_ram','n_km_ini','n_km_fin','locpri','locsec','c_tip'];
let sub=0,subList=[];
for(const x of common){const a=ma.get(x),b=mb.get(x);
 const ch=SUB.filter(f=>JSON.stringify(a[f])!==JSON.stringify(b[f]));
 if(ch.length){sub++;subList.push([b.c_str,x,ch.join(',')]);}}
console.log('\nCOMUNI con cambio SOSTANZIALE:',sub,'/',common.length);
for(const r of subList.slice(0,12))console.log('   ',r[0],r[1],'->',r[2]);
// how many touch A14 or A13 at all
const onRoute=e=>['A14','A13'].includes(e.c_str);
console.log('\ndi cui su A14/A13:',subList.filter(r=>['A14','A13'].includes(r[0])).length);
console.log('tot eventi A14/A13 nuovo feed:',B.filter(onRoute).length,' vecchio:',A.filter(onRoute).length);
console.log('aggiunti su A14/A13:',added.map(x=>mb.get(x)).filter(onRoute).length,'| rimossi su A14/A13:',removed.map(x=>ma.get(x)).filter(onRoute).length);
