// La rilevanza la calcola core/, e SCARTA: 87 entrate e 63 uscite chiuse in
// rete sono quasi tutte a caselli dove l'utente non si ferma, e «7 righe con
// la nota "queste due ignorale"» finisce con un modello che non le ignora
// (ADR-0004). Il principio che decide ogni caso limite: sovra-riportare è
// accettabile, sotto-riportare no (ADR-0001).

import type { EventoFeed, Segmento } from "./tipi.js";

export function tipoDa(t_des_fra_it: string): string {
	switch (t_des_fra_it) {
		case "Tratto Chiuso":
			return "tratto";
		case "Entrata Chiusa":
			return "entrata";
		case "Uscita Chiusa":
			return "uscita";
		case "Allacciamento Chiuso":
			return "allacciamento";
		case "Area di Servizio Chiusa":
			return "area di servizio";
		case "Deviazione":
			return "deviazione";
		default:
			// Un tipo mai visto non si scarta: sovra-riportare è l'errore
			// accettabile.
			return t_des_fra_it.toLowerCase();
	}
}

/** L'estensione è orientata da c_dir (95/95 verificati). `c_dir = B` su un
 *  tratto non compare nello snapshot ma va gestito: si allarga da entrambe le
 *  parti. MAI ricavarla dalla coppia di caselli: in 7 casi su 69 il tratto
 *  chiuso è interno alla coppia. */
export function estensione(evento: EventoFeed): [number, number] {
	const km = evento.n_km_ini;
	const rel = evento.kmrel;
	if (evento.c_dir === "P") return [km - rel, km];
	if (evento.c_dir === "N") return [km, km + rel];
	return [km - rel, km + rel];
}

export function sensoDi(segmento: Segmento): "crescente" | "decrescente" {
	return segmento.km_da < segmento.km_a ? "crescente" : "decrescente";
}

/** `c_dir = P` significa km crescenti sul ramo (42 rami su 42). */
function dirAmmesse(segmento: Segmento): ReadonlySet<string> {
	return sensoDi(segmento) === "crescente"
		? new Set(["P", "B"])
		: new Set(["N", "B"]);
}

function sovrappone(ext: [number, number], segmento: Segmento): boolean {
	const basso = Math.min(segmento.km_da, segmento.km_a);
	const alto = Math.max(segmento.km_da, segmento.km_a);
	return ext[0] <= alto && ext[1] >= basso;
}

export type ContestoRilevanza = {
	segmenti: Segmento[];
	/** codice casello → chiavi dei rami su cui sta; un'entrata conta solo se è
	 *  a uno di questi caselli (il proprio `da`). */
	entrataA: Map<number, string[]>;
	/** come sopra, per le uscite al proprio `a`. */
	uscitaA: Map<number, string[]>;
};

export type Verdetto = { rilevante: boolean; blocca: boolean };

const SCARTATO: Verdetto = { rilevante: false, blocca: false };

/** Il filtro su c_dir per entrata e uscita è obbligatorio: il 58 % delle
 *  entrate e il 74 % delle uscite sono direzionali, e ignorarlo produce «la
 *  tua uscita è chiusa» su una notte in cui la tratta è libera — un falso
 *  allarme che rimpiazza la buona notizia (ADR-0004, 0 incoerenze su 279). */
function verdettoCasello(
	evento: EventoFeed,
	membri: Map<number, string[]>,
	segmenti: Segmento[],
): Verdetto {
	const colpito =
		[evento.c_unv_pnt_pri, evento.c_unv_pnt_sec].find((codice) =>
			membri.has(codice),
		) ?? null;
	if (colpito === null) return SCARTATO;
	const ramiDelMembro = membri.get(colpito) ?? [];
	const segmentiDelMembro = segmenti.filter((s) =>
		ramiDelMembro.includes(s.chiave),
	);
	if (
		segmentiDelMembro.length > 0 &&
		!segmentiDelMembro.some((s) => dirAmmesse(s).has(evento.c_dir))
	)
		return SCARTATO;
	return { rilevante: true, blocca: true };
}

export function rilevanza(
	evento: EventoFeed,
	contesto: ContestoRilevanza,
): Verdetto {
	const tipo = tipoDa(evento.t_des_fra_it);
	if (tipo === "entrata")
		return verdettoCasello(evento, contesto.entrataA, contesto.segmenti);
	if (tipo === "uscita")
		return verdettoCasello(evento, contesto.uscitaA, contesto.segmenti);

	const chiave = `${evento.c_str}/${evento.c_ram}`;
	const ext = estensione(evento);
	for (const segmento of contesto.segmenti) {
		if (segmento.chiave !== chiave) continue;
		if (!sovrappone(ext, segmento)) continue;
		if (!dirAmmesse(segmento).has(evento.c_dir)) continue;
		return { rilevante: true, blocca: tipo !== "area di servizio" };
	}
	return SCARTATO;
}
