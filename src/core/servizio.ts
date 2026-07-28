// L'ingresso unico di core/: dal lettore e dai parametri all'involucro O3,
// oppure a un rifiuto strutturato. core/ calcola aritmetica e giudizio; la
// prosa — di risposta o d'errore — è del guscio e del modello (ADR-0004).

import type { Casello, Estremo, Tabella } from "./caselli.js";
import { chiaveRamo, ramoDi, risolviEstremo, stradaDi } from "./caselli.js";
import {
	analizzaCorpo,
	massimoDAgg,
	orizzonteMs,
	perimetroStrade,
} from "./feed.js";
import type { ContestoRilevanza } from "./rilevanza.js";
import { estensione, rilevanza, tipoDa } from "./rilevanza.js";
import type { VerdettoSentinella } from "./sentinelle.js";
import {
	conteggioEventiInRete,
	etaLastModified,
	etaMassimoDAgg,
	violate,
} from "./sentinelle.js";
import { isoRoma, notteDel } from "./tempo.js";
import type {
	EventoFeed,
	Involucro,
	Lettore,
	MembroTratta,
	Occorrenza,
	Segmento,
} from "./tipi.js";
import { SOGLIE } from "./tipi.js";
import type { CoppiaNonCollegabile } from "./tratta.js";
import { risolviTratta } from "./tratta.js";

export type Parametri = {
	da?: string;
	a?: string;
	da_quando?: string;
	a_quando?: string;
};

export type Rifiuto =
	| { codice: "fonte_non_leggibile"; status: number | null; dettaglio: string }
	| { codice: "lettura_non_credibile"; violate: VerdettoSentinella[] }
	| {
			codice: "adiacenza_ignota";
			da: CoppiaNonCollegabile;
			a: CoppiaNonCollegabile;
	  }
	| {
			codice: "casello_non_risolto";
			nome: string;
			motivo: "sconosciuto" | "ambiguo";
			candidati: { nome: string; strada: string }[];
	  }
	| {
			codice: "intervallo_non_valido";
			campo: "da_quando" | "a_quando";
			valore: string;
	  };

export type Esito =
	| { tipo: "risposta"; involucro: Involucro }
	| { tipo: "rifiuto"; rifiuto: Rifiuto };

export type Risposta = {
	esito: Esito;
	/** I tre valori osservati, da registrare a ogni invocazione: le soglie
	 *  sono congetture e si correggono con dati. Null se la lettura non è
	 *  arrivata alle sentinelle. */
	sentinelle: VerdettoSentinella[] | null;
};

export type Dipendenze = {
	lettore: Lettore;
	tabella: Tabella;
	adesso: Date;
};

const TRATTA_ABITUALE = { da: "Bologna", a: "Cesena Nord" };

const arrotonda = (km: number) => Math.round(km * 10) / 10;

function esplodi(
	evento: EventoFeed,
	blocca: boolean,
	daQuandoMs: number,
	aQuandoMs: number,
): Occorrenza[] {
	const [kmDa, kmA] = estensione(evento);
	return evento.indisponibilita
		.filter((i) => i.d_fin >= daQuandoMs && i.d_ini <= aQuandoMs)
		.map((i) => ({
			c_ele: evento.c_ele,
			tipo: tipoDa(evento.t_des_fra_it),
			ramo: evento.c_ram,
			km_da: arrotonda(kmDa),
			km_a: arrotonda(kmA),
			notte_del: notteDel(i.d_ini),
			inizio: isoRoma(i.d_ini),
			fine: isoRoma(i.d_fin),
			blocca_il_viaggio: blocca,
			causa: evento.t_des_fra_cau_it.toLowerCase(),
			// t_des_it VERBATIM: è il rilevatore di allucinazioni del progetto.
			fonte_testo: evento.t_des_it,
		}));
}

function occorrenzeRilevanti(
	eventi: EventoFeed[],
	contesto: ContestoRilevanza,
	daQuandoMs: number,
	aQuandoMs: number,
): Occorrenza[] {
	const raccolte: Occorrenza[] = [];
	for (const evento of eventi) {
		const verdetto = rilevanza(evento, contesto);
		if (!verdetto.rilevante) continue;
		raccolte.push(...esplodi(evento, verdetto.blocca, daQuandoMs, aQuandoMs));
	}
	raccolte.sort((x, y) => x.inizio.localeCompare(y.inizio));
	return raccolte;
}

function ramiDi(casello: Casello): string[] {
	return casello.posizioni.map(chiaveRamo);
}

/** «Viaggio possibile» a due predicati: quale membro è tagliato fuori e da
 *  quando — MAI da dove passare (il percorso alternativo è fuori scope). */
function arricchisciMembro(
	casello: Casello,
	segmentiDelMembro: Segmento[],
	lato: "da" | "a",
	eventi: EventoFeed[],
	daQuandoMs: number,
	aQuandoMs: number,
): MembroTratta {
	const membro = new Map([[casello.codice, ramiDi(casello)]]);
	const contesto: ContestoRilevanza = {
		segmenti: segmentiDelMembro,
		entrataA: lato === "da" ? membro : new Map(),
		uscitaA: lato === "a" ? membro : new Map(),
	};
	const bloccanti = occorrenzeRilevanti(
		eventi,
		contesto,
		daQuandoMs,
		aQuandoMs,
	).filter((o) => o.blocca_il_viaggio);
	return {
		nome: casello.nome,
		codice: casello.codice,
		ramo: casello.ramo,
		km: casello.km,
		raggiungibile: bloccanti.length === 0,
		prima_finestra_bloccante: bloccanti[0]?.inizio ?? null,
	};
}

function istante(
	valore: string | undefined,
	campo: "da_quando" | "a_quando",
): number | null | Rifiuto {
	if (valore === undefined || valore.trim() === "") return null;
	const ms = Date.parse(valore);
	if (Number.isNaN(ms))
		return { codice: "intervallo_non_valido", campo, valore };
	return ms;
}

function esponi(s: Segmento): { ramo: string; km_da: number; km_a: number } {
	return {
		ramo: ramoDi(s.chiave),
		km_da: arrotonda(s.km_da),
		km_a: arrotonda(s.km_a),
	};
}

export async function rispondi(
	dipendenze: Dipendenze,
	parametri: Parametri,
): Promise<Risposta> {
	const { lettore, tabella, adesso } = dipendenze;
	const rifiuto = (r: Rifiuto, sentinelle: VerdettoSentinella[] | null) => ({
		esito: { tipo: "rifiuto" as const, rifiuto: r },
		sentinelle,
	});

	// 1. Risoluzione dei nomi e della tratta, all'ingresso della query e prima
	//    di toccare la fonte: un nome sbagliato non costa una lettura.
	const estremi: Estremo[] = [];
	for (const testo of [
		parametri.da ?? TRATTA_ABITUALE.da,
		parametri.a ?? TRATTA_ABITUALE.a,
	]) {
		const risolto = risolviEstremo(testo, tabella);
		if (risolto.esito === "non_risolto")
			return rifiuto({ codice: "casello_non_risolto", ...risolto }, null);
		estremi.push(risolto.estremo);
	}
	const [da, a] = estremi;

	const daQuando = istante(parametri.da_quando, "da_quando");
	if (typeof daQuando === "object" && daQuando !== null)
		return rifiuto(daQuando, null);
	const aQuando = istante(parametri.a_quando, "a_quando");
	if (typeof aQuando === "object" && aQuando !== null)
		return rifiuto(aQuando, null);
	// Omessi valgono «da adesso a fine orizzonte»: nessuna aritmetica sulle
	// date nel caso comune.
	const daQuandoMs = daQuando ?? adesso.getTime();
	const aQuandoMs = aQuando ?? Number.POSITIVE_INFINITY;

	const tratta = risolviTratta(da, a, tabella);
	if (tratta.esito === "adiacenza_ignota")
		return rifiuto(
			{ codice: "adiacenza_ignota", da: tratta.da, a: tratta.a },
			null,
		);

	// 2. La lettura: a ogni invocazione, una sola GET, mai un dato di riserva
	//    (ADR-0003).
	let lettura: Awaited<ReturnType<Lettore>>;
	try {
		lettura = await lettore();
	} catch (errore) {
		return rifiuto(
			{
				codice: "fonte_non_leggibile",
				status: null,
				dettaglio: String(errore),
			},
			null,
		);
	}
	if (lettura.status !== 200)
		return rifiuto(
			{
				codice: "fonte_non_leggibile",
				status: lettura.status,
				dettaglio: `HTTP ${lettura.status}`,
			},
			null,
		);
	const corpo = analizzaCorpo(lettura.corpo);
	if (corpo.esito === "corpo_non_json")
		return rifiuto(
			{
				codice: "fonte_non_leggibile",
				status: 200,
				dettaglio: corpo.dettaglio,
			},
			null,
		);
	const eventi = corpo.eventi;

	// 3. Le sentinelle, in OR, sulla risposta che si sta già scaricando.
	const verdetti = [
		etaLastModified(lettura.lastModified, adesso, SOGLIE.etaLastModifiedMinuti),
		conteggioEventiInRete(eventi.length, SOGLIE.minimoEventiInRete),
		etaMassimoDAgg(massimoDAgg(eventi), adesso, SOGLIE.etaMassimoDAggGiorni),
	];
	const sentinelleViolate = violate(verdetti);
	if (sentinelleViolate.length > 0)
		return rifiuto(
			{ codice: "lettura_non_credibile", violate: sentinelleViolate },
			verdetti,
		);

	// 4. Rilevanza e involucro.
	const membriDa = new Map(da.membri.map((c) => [c.codice, ramiDi(c)]));
	const membriA = new Map(a.membri.map((c) => [c.codice, ramiDi(c)]));
	const occorrenze = occorrenzeRilevanti(
		eventi,
		{ segmenti: tratta.segmenti, entrataA: membriDa, uscitaA: membriA },
		daQuandoMs,
		aQuandoMs,
	);

	const perimetro = perimetroStrade(eventi);
	const senzaVisibilita = tratta.segmenti
		.filter((s) => !perimetro.has(stradaDi(s.chiave)))
		.map((s) => ({ strada: stradaDi(s.chiave), ...esponi(s) }));

	const orizzonte = orizzonteMs(eventi);
	const involucro: Involucro = {
		tratta: {
			da: da.membri.map((c) =>
				arricchisciMembro(
					c,
					tratta.perMembroDa.get(c.codice) ?? [],
					"da",
					eventi,
					daQuandoMs,
					aQuandoMs,
				),
			),
			a: a.membri.map((c) =>
				arricchisciMembro(
					c,
					tratta.perMembroA.get(c.codice) ?? [],
					"a",
					eventi,
					daQuandoMs,
					aQuandoMs,
				),
			),
			segmenti: tratta.segmenti.map(esponi),
			copertura: senzaVisibilita.length > 0 ? "parziale" : "completa",
			...(senzaVisibilita.length > 0
				? { senza_visibilita: senzaVisibilita }
				: {}),
		},
		letto_alle: isoRoma(adesso.getTime()),
		eventi_in_rete: eventi.length,
		orizzonte_fino_a: isoRoma(orizzonte ?? adesso.getTime()),
		occorrenze,
	};
	return { esito: { tipo: "risposta", involucro }, sentinelle: verdetti };
}
