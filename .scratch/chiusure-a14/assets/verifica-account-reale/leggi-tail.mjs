// `wrangler tail --format json` emette oggetti JSON *indentati* e concatenati,
// non JSONL: si scandisce bilanciando le graffe a colonna 0.
import { readFileSync, readdirSync } from "node:fs";

const dir = process.argv[2];
const righe = [];

for (const f of readdirSync(dir).filter((x) => x.endsWith(".tail.jsonl")).sort()) {
	const testo = readFileSync(`${dir}/${f}`, "utf8");
	let buf = null;
	for (const l of testo.split("\n")) {
		if (l === "{") buf = [l];
		else if (buf) {
			buf.push(l);
			if (l === "}") {
				try {
					const e = JSON.parse(buf.join("\n"));
					if (e.outcome)
						righe.push({
							banco: f.replace(".tail.jsonl", ""),
							cpu: e.cpuTime,
							wall: e.wallTime,
							esito: e.outcome,
							stato: e.event?.response?.status,
							versione: e.scriptVersion?.id?.slice(0, 8),
						});
				} catch {}
				buf = null;
			}
		}
	}
}

for (const r of righe)
	console.log(
		`${r.banco.padEnd(8)} cpu=${String(r.cpu).padStart(3)} ms  wall=${String(r.wall).padStart(3)} ms  http=${r.stato}  ${r.esito}  ver=${r.versione}`,
	);

for (const v of ["base", "lazy"]) {
	const c = righe.filter((r) => r.banco.startsWith(v)).map((r) => r.cpu);
	if (c.length)
		console.log(
			`\n${v}: n=${c.length} cpu a freddo = [${c.join(", ")}] ms  min=${Math.min(...c)} max=${Math.max(...c)}`,
		);
}
