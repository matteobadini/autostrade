// Risoluzione della tratta in segmenti. La tratta è una coppia ORDINATA di
// caselli o gruppi; il senso non è mai un parametro, si deriva dall'ordine, e
// vive nell'ordine km_da/km_a dentro ogni segmento — per segmento, non per
// tratta (Arcoveggio→Cesena Nord è decrescente su A13 e crescente su A14).

import type { Casello, Estremo, Posizione, Tabella } from "./caselli.js";
import { chiaveRamo } from "./caselli.js";
import { sensoDi } from "./rilevanza.js";
import type { Segmento } from "./tipi.js";

export type CoppiaNonCollegabile = {
	nome: string;
	codice: number;
	ramo: string;
	km: number;
};

export type EsitoTratta =
	| {
			esito: "ok";
			segmenti: Segmento[];
			perMembroDa: Map<number, Segmento[]>;
			perMembroA: Map<number, Segmento[]>;
	  }
	| {
			esito: "adiacenza_ignota";
			da: CoppiaNonCollegabile;
			a: CoppiaNonCollegabile;
	  };

type Punto = { chiave: string; km: number };

const idPunto = (p: Punto) => `${p.chiave}@${p.km}`;

/** Cammino di km minimo fra due insiemi di posizioni, sul grafo fatto dai
 *  punti degli archi di adiacenza più gli estremi. Gli archi valgono 0 km;
 *  lungo un ramo due punti consecutivi valgono la loro distanza. */
function cammino(
	sorgenti: Posizione[],
	destinazioni: Posizione[],
	tabella: Tabella,
): Segmento[] | null {
	const punti = new Map<string, Punto>();
	const aggiungi = (p: Punto) => {
		punti.set(idPunto(p), p);
		return idPunto(p);
	};
	const saltiA0 = new Map<string, string[]>();
	for (const arco of tabella.adiacenza.archi) {
		const da = aggiungi({ chiave: arco.da.ramo, km: arco.da.km });
		const a = aggiungi({ chiave: arco.a.ramo, km: arco.a.km });
		saltiA0.set(da, [...(saltiA0.get(da) ?? []), a]);
		saltiA0.set(a, [...(saltiA0.get(a) ?? []), da]);
	}
	const idSorgenti = sorgenti.map((p) =>
		aggiungi({ chiave: chiaveRamo(p), km: p.km }),
	);
	const idDestinazioni = new Set(
		destinazioni.map((p) => aggiungi({ chiave: chiaveRamo(p), km: p.km })),
	);

	// Vicini lungo lo stesso ramo: i punti ordinati per km, collegati a coppie.
	const perRamo = new Map<string, Punto[]>();
	for (const p of punti.values())
		perRamo.set(p.chiave, [...(perRamo.get(p.chiave) ?? []), p]);
	const lungoIlRamo = new Map<string, { id: string; costo: number }[]>();
	for (const lista of perRamo.values()) {
		lista.sort((x, y) => x.km - y.km);
		for (let i = 0; i + 1 < lista.length; i++) {
			const [qua, la] = [lista[i], lista[i + 1]];
			const costo = la.km - qua.km;
			lungoIlRamo.set(idPunto(qua), [
				...(lungoIlRamo.get(idPunto(qua)) ?? []),
				{ id: idPunto(la), costo },
			]);
			lungoIlRamo.set(idPunto(la), [
				...(lungoIlRamo.get(idPunto(la)) ?? []),
				{ id: idPunto(qua), costo },
			]);
		}
	}

	// Dijkstra multi-sorgente (poche centinaia di punti: la coda è una lista).
	const dist = new Map<string, number>();
	const prima = new Map<string, string | null>();
	const daVisitare = new Set<string>();
	for (const id of idSorgenti) {
		dist.set(id, 0);
		prima.set(id, null);
		daVisitare.add(id);
	}
	while (daVisitare.size > 0) {
		let corrente: string | null = null;
		for (const id of daVisitare)
			if (
				corrente === null ||
				(dist.get(id) ?? Infinity) < (dist.get(corrente) ?? Infinity)
			)
				corrente = id;
		if (corrente === null) break;
		daVisitare.delete(corrente);
		const dCorrente = dist.get(corrente) ?? Infinity;
		const vicini = [
			...(lungoIlRamo.get(corrente) ?? []),
			...(saltiA0.get(corrente) ?? []).map((id) => ({ id, costo: 0 })),
		];
		for (const { id, costo } of vicini) {
			const nuova = dCorrente + costo;
			if (nuova < (dist.get(id) ?? Infinity)) {
				dist.set(id, nuova);
				prima.set(id, corrente);
				daVisitare.add(id);
			}
		}
	}

	let arrivo: string | null = null;
	for (const id of idDestinazioni)
		if (
			dist.has(id) &&
			(arrivo === null ||
				(dist.get(id) ?? Infinity) < (dist.get(arrivo) ?? Infinity))
		)
			arrivo = id;
	if (arrivo === null) return null;

	// Dalla catena di punti ai segmenti: i tratti consecutivi sullo stesso
	// ramo collassano in un segmento solo; i salti d'arco sono a km 0.
	const catena: Punto[] = [];
	for (let id: string | null = arrivo; id !== null; id = prima.get(id) ?? null)
		catena.push(punti.get(id) as Punto);
	catena.reverse();

	const segmenti: Segmento[] = [];
	for (const p of catena) {
		const ultimo = segmenti[segmenti.length - 1];
		if (ultimo && ultimo.chiave === p.chiave) ultimo.km_a = p.km;
		else segmenti.push({ chiave: p.chiave, km_da: p.km, km_a: p.km });
	}
	return segmenti.filter((s) => s.km_da !== s.km_a);
}

/** Unione di liste di segmenti: gli intervalli sovrapposti sullo stesso ramo
 *  e nello stesso senso si fondono. È l'unione dei percorsi verso i membri di
 *  un gruppo — sovra-riportare è il costo accettato (ADR-0001). */
export function unisciSegmenti(liste: Segmento[][]): Segmento[] {
	const perDirezione = new Map<string, Segmento[]>();
	const ordine: string[] = [];
	for (const lista of liste)
		for (const s of lista) {
			const chiave = `${s.chiave}|${sensoDi(s)}`;
			if (!perDirezione.has(chiave)) {
				perDirezione.set(chiave, []);
				ordine.push(chiave);
			}
			perDirezione.get(chiave)?.push(s);
		}
	const uniti: Segmento[] = [];
	for (const chiave of ordine) {
		const gruppo = perDirezione.get(chiave) ?? [];
		const intervalli = gruppo
			.map((s) => [Math.min(s.km_da, s.km_a), Math.max(s.km_da, s.km_a)])
			.sort((x, y) => x[0] - y[0]);
		const fusi: number[][] = [];
		for (const [lo, hi] of intervalli) {
			const ultimo = fusi[fusi.length - 1];
			if (ultimo && lo <= ultimo[1]) ultimo[1] = Math.max(ultimo[1], hi);
			else fusi.push([lo, hi]);
		}
		const crescente = sensoDi(gruppo[0]) === "crescente";
		for (const [lo, hi] of fusi)
			uniti.push({
				chiave: gruppo[0].chiave,
				km_da: crescente ? lo : hi,
				km_a: crescente ? hi : lo,
			});
	}
	return uniti;
}

function descriviEstremo(c: Casello): CoppiaNonCollegabile {
	return { nome: c.nome, codice: c.codice, ramo: c.ramo, km: c.km };
}

/** Una tratta verso un gruppo è l'UNIONE dei percorsi verso i suoi membri.
 *  Se anche una sola coppia di membri non si collega, la tratta è adiacenza
 *  ignota: rispondere sui soli segmenti risolvibili sarebbe un sotto-riporto
 *  travestito da via di mezzo (ADR-0006). */
export function risolviTratta(
	da: Estremo,
	a: Estremo,
	tabella: Tabella,
): EsitoTratta {
	const perMembroDa = new Map<number, Segmento[][]>();
	const perMembroA = new Map<number, Segmento[][]>();
	const tutte: Segmento[][] = [];
	for (const membroDa of da.membri)
		for (const membroA of a.membri) {
			const percorso = cammino(membroDa.posizioni, membroA.posizioni, tabella);
			if (percorso === null)
				return {
					esito: "adiacenza_ignota",
					da: descriviEstremo(membroDa),
					a: descriviEstremo(membroA),
				};
			tutte.push(percorso);
			perMembroDa.set(membroDa.codice, [
				...(perMembroDa.get(membroDa.codice) ?? []),
				percorso,
			]);
			perMembroA.set(membroA.codice, [
				...(perMembroA.get(membroA.codice) ?? []),
				percorso,
			]);
		}
	const unisci = (m: Map<number, Segmento[][]>) =>
		new Map([...m].map(([codice, liste]) => [codice, unisciSegmenti(liste)]));
	return {
		esito: "ok",
		segmenti: unisciSegmenti(tutte),
		perMembroDa: unisci(perMembroDa),
		perMembroA: unisci(perMembroA),
	};
}
