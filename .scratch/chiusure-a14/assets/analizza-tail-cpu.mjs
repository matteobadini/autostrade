import fs from "node:fs";
const f=process.argv[2];
let s=fs.readFileSync(f,"utf8"); const i=s.indexOf("{\n"); s=s.slice(i);
const objs=[];let d=0,st=0,inS=false,esc=false;
for(let j=0;j<s.length;j++){const c=s[j];
 if(inS){if(esc)esc=false;else if(c==="\\")esc=true;else if(c==='"')inS=false;continue;}
 if(c==='"')inS=true;else if(c==="{"){if(d===0)st=j;d++;}else if(c==="}"){d--;if(d===0)objs.push(s.slice(st,j+1));}}
const rows=objs.map(o=>{try{return JSON.parse(o)}catch{return null}}).filter(Boolean).filter(r=>r.cpuTime!==undefined);
const cpus=rows.map(r=>r.cpuTime).sort((a,b)=>a-b);
const q=p=>cpus[Math.min(cpus.length-1,Math.floor(p*cpus.length))];
console.log("events:",rows.length,"| cpu ms  min",cpus[0],"p50",q(.5),"p90",q(.9),"p99",q(.99),"max",cpus[cpus.length-1]);
const hist={};for(const c of cpus)hist[c]=(hist[c]||0)+1;
console.log("histogram cpu_ms:count", JSON.stringify(hist));
console.log("outcomes:", JSON.stringify(rows.reduce((a,r)=>(a[r.outcome]=(a[r.outcome]||0)+1,a),{})));
console.log("over 5ms:", rows.filter(r=>r.cpuTime>5).map(r=>new Date(r.eventTimestamp).toISOString().slice(11,23)+" cpu="+r.cpuTime+" wall="+r.wallTime+" "+r.outcome).join(" | "));
