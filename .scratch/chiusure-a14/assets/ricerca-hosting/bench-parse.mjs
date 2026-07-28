import { readFileSync } from 'node:fs';
const buf = readFileSync('assets/campioni/previsioni-2026-07-27.json');
const txt = buf.toString('utf8');
console.log('bytes', buf.length, 'chars', txt.length);

function once() {
  const t0 = process.hrtime.bigint();
  const o = JSON.parse(txt);
  const t1 = process.hrtime.bigint();
  const ev = o.events ?? o;
  const arr = Array.isArray(ev) ? ev : Object.values(ev).find(Array.isArray) ?? [];
  const out = arr.filter(e => JSON.stringify(e).includes('A14')).map(e => ({...e}));
  const t2 = process.hrtime.bigint();
  return [Number(t1-t0)/1e6, Number(t2-t1)/1e6, arr.length, out.length];
}
// cold-ish first run
console.log('run1 parse/filter ms', once());
const runs = [];
for (let i=0;i<20;i++) runs.push(once());
const p = runs.map(r=>r[0]).sort((a,b)=>a-b), f = runs.map(r=>r[1]).sort((a,b)=>a-b);
console.log('parse ms  min/med/max', p[0].toFixed(2), p[10].toFixed(2), p[19].toFixed(2));
console.log('filter ms min/med/max', f[0].toFixed(2), f[10].toFixed(2), f[19].toFixed(2));
console.log('events', runs[0][2], 'matched', runs[0][3]);

// realistic filter: no JSON.stringify, just field access
const o = JSON.parse(txt);
const arr = o.events;
const t0=process.hrtime.bigint();
const r = arr.filter(e => e.c_str === 'A14' || (e.t_str||'').includes('A14'));
const t1=process.hrtime.bigint();
console.log('cheap field filter ms', (Number(t1-t0)/1e6).toFixed(3), 'matched', r.length);
// gunzip cost
import { gzipSync, gunzipSync } from 'node:zlib';
const gz = gzipSync(buf); console.log('gzipped bytes', gz.length);
const t2=process.hrtime.bigint(); gunzipSync(gz); const t3=process.hrtime.bigint();
console.log('gunzip ms', (Number(t3-t2)/1e6).toFixed(2));
