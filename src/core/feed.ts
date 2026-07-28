import type { EventoFeed } from "./tipi.js";

export type CorpoAnalizzato =
	| { esito: "ok"; eventi: EventoFeed[] }
	| { esito: "corpo_non_json"; dettaglio: string };

function numero(x: unknown): number {
	return typeof x === "number" && Number.isFinite(x) ? x : 0;
}

function testo(x: unknown): string {
	return typeof x === "string" ? x : "";
}

function comeEvento(grezzo: unknown): EventoFeed {
	const e = (grezzo ?? {}) as Record<string, unknown>;
	const indisponibilita = Array.isArray(e.indisponibilita)
		? e.indisponibilita
				.map((i) => {
					const v = (i ?? {}) as Record<string, unknown>;
					return { d_ini: numero(v.d_ini), d_fin: numero(v.d_fin) };
				})
				.filter((i) => i.d_ini > 0 && i.d_fin > 0)
		: [];
	return {
		c_ele: testo(e.c_ele),
		c_str: testo(e.c_str),
		c_ram: testo(e.c_ram),
		c_dir: testo(e.c_dir),
		// `d_agg` è dedotto e non documentato: assente o non numerico resta
		// null, e la sentinella che lo legge degrada invece di accusare.
		d_agg:
			typeof e.d_agg === "number" && Number.isFinite(e.d_agg) ? e.d_agg : null,
		n_km_ini: numero(e.n_km_ini),
		kmrel: numero(e.kmrel),
		c_unv_pnt_pri: numero(e.c_unv_pnt_pri),
		c_unv_pnt_sec: numero(e.c_unv_pnt_sec),
		t_des_fra_it: testo(e.t_des_fra_it),
		t_des_fra_cau_it: testo(e.t_des_fra_cau_it),
		t_des_it: testo(e.t_des_it),
		indisponibilita,
	};
}

/** Corpo non JSON (o non oggetto) ⇒ «non riesco a leggere la fonte».
 *  Un JSON valido con `events` assente o rinominato produce invece zero
 *  eventi: è la sentinella del conteggio a coglierlo, che è quindi anche il
 *  rilevatore di deriva dello schema. */
export function analizzaCorpo(corpo: string): CorpoAnalizzato {
	let radice: unknown;
	try {
		radice = JSON.parse(corpo);
	} catch (errore) {
		return { esito: "corpo_non_json", dettaglio: String(errore) };
	}
	if (radice === null || typeof radice !== "object")
		return { esito: "corpo_non_json", dettaglio: "radice_non_oggetto" };
	const events = (radice as Record<string, unknown>).events;
	const eventi = Array.isArray(events) ? events.map(comeEvento) : [];
	return { esito: "ok", eventi };
}

/** Massimo `d_agg` della lettura; null se il campo è sparito dal feed. */
export function massimoDAgg(eventi: EventoFeed[]): number | null {
	let massimo: number | null = null;
	for (const e of eventi)
		if (e.d_agg !== null && (massimo === null || e.d_agg > massimo))
			massimo = e.d_agg;
	return massimo;
}

/** Fino a quando il servizio vede: il massimo `d_fin` della lettura. */
export function orizzonteMs(eventi: EventoFeed[]): number | null {
	let massimo: number | null = null;
	for (const e of eventi)
		for (const i of e.indisponibilita)
			if (massimo === null || i.d_fin > massimo) massimo = i.d_fin;
	return massimo;
}

/** Il perimetro si determina dalle strade presenti negli eventi, non dal flag
 *  `aspi` di caselli.json (4 discrepanze misurate). */
export function perimetroStrade(eventi: EventoFeed[]): Set<string> {
	return new Set(eventi.map((e) => e.c_str).filter((s) => s !== ""));
}
