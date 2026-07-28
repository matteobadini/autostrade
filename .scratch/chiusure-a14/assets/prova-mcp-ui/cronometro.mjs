// Cronometro per il ticket 15 (conteggio dei gesti): legge esito.jsonl e ne
// ricava la parte del tempo che il server PUÒ vedere, invece di affidarla al
// cronometro a mano.
//
//   node cronometro.mjs
//
// Raggruppa gli eventi in sessioni (stacco > 90 s = sessione nuova) e per
// ciascuna stampa la sequenza con i delta. Il ticket 10 ha misurato che un
// initialize per conversazione è falso — sono ~4-7 handshake da quattro
// identità — quindi il primo evento della sessione è l'istante in cui Claude
// ha cominciato a parlare col server, cioè subito dopo l'invio della domanda:
// NON l'apertura dell'app. Da qui:
//
//   t_invio→card  = primo evento della sessione -> esito_dalla_card
//                   misurato, è il pezzo "rete + modello + rendering"
//   t_apertura→invio = va cronometrato a mano, il server non lo vede
//
// Il totale del ticket è la somma dei due.
import { readFileSync } from "node:fs";

// Di default legge il log vivo; un argomento permette di rileggere un log
// archiviato (es. quello del ticket 10 in ../campioni/).
const PATH = process.argv[2] ?? new URL("./esito.jsonl", import.meta.url).pathname;
const STACCO_MS = 90_000;

const righe = readFileSync(PATH, "utf8")
  .split("\n")
  .filter(Boolean)
  .map((r) => JSON.parse(r))
  .map((e) => ({ ...e, t: new Date(e.ts).getTime() }))
  .sort((a, b) => a.t - b.t);

if (righe.length === 0) {
  console.log("esito.jsonl è vuoto: nessuna sessione da misurare.");
  process.exit(0);
}

const sessioni = [];
for (const e of righe) {
  const ultima = sessioni.at(-1);
  if (!ultima || e.t - ultima.at(-1).t > STACCO_MS) sessioni.push([e]);
  else ultima.push(e);
}

function etichetta(e) {
  if (e.tipo === "richiesta") {
    const p = e.percorso?.startsWith("/.well-known") ? e.percorso.replace("/.well-known/", "wk:") : e.percorso;
    return `${e.tipo} ${e.rpc ?? e.metodo} ${p}${e.clientInfo ? ` <${e.clientInfo.name}>` : ""}`;
  }
  if (e.tipo === "esito_dalla_card") {
    const x = e.esito ?? {};
    const vp = x.viewport ? `${x.viewport.w}x${x.viewport.h}` : "?";
    return `esito_dalla_card ${x.evento ?? "?"} platform=${x.platform ?? "?"} host=${x.hostInfo?.name ?? "?"}/${x.hostInfo?.version ?? "?"} vp=${vp} ${x.displayMode ?? ""}`;
  }
  if (e.tipo === "tool_chiamato") return `tool_chiamato ${e.tool}`;
  if (e.tipo === "resource_letta") return `resource_letta ${e.uri} (${(e.byte / 1024).toFixed(0)} KB)`;
  return e.tipo;
}

const s = (ms) => `${(ms / 1000).toFixed(2)}s`;

sessioni.forEach((ev, i) => {
  const t0 = ev[0].t;
  const card = ev.find((e) => e.tipo === "esito_dalla_card");
  const tool = ev.find((e) => e.tipo === "tool_chiamato");
  const piattaforma = card?.esito?.platform ?? "—";

  console.log(`\n=== sessione ${i + 1}  ${ev[0].ts}  (${ev.length} eventi, platform=${piattaforma})`);
  let prec = t0;
  for (const e of ev) {
    console.log(`  +${s(e.t - t0).padStart(7)}  (Δ${s(e.t - prec).padStart(7)})  ${etichetta(e)}`);
    prec = e.t;
  }

  console.log(`  ---- misurato lato server:`);
  if (tool) console.log(`  primo evento -> tool_chiamato   : ${s(tool.t - t0)}`);
  if (card) console.log(`  primo evento -> card connessa   : ${s(card.t - t0)}`);
  if (!card) console.log(`  nessun esito_dalla_card: la card non si è connessa in questa sessione.`);
  console.log(`  (manca il tratto apertura app -> invio della domanda: cronometralo a mano e somma)`);
});

console.log(`\n${sessioni.length} sessioni. Conteggio dei tocchi: scheda in ../conteggio-dei-gesti.md`);
