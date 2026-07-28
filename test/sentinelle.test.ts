import { describe, expect, it } from "vitest";
import { TABELLA } from "../src/core/dati/tabella.js";
import {
	conteggioEventiInRete,
	etaLastModified,
	etaMassimoDAgg,
} from "../src/core/sentinelle.js";
import { rispondi } from "../src/core/servizio.js";
import { SOGLIE } from "../src/core/tipi.js";
import { ADESSO, CORPO_PREVISIONI, lettoreDi } from "./aiuti.js";

// I predicati ricevono la soglia come argomento: qui si prova il VERSO del
// confronto, non il valore delle congetture (che vive nell'ultimo test).

describe("età di last-modified contro l'orologio del Worker", () => {
	const adesso = new Date("2026-07-28T15:00:00+02:00");
	const vecchioDi = (minuti: number) =>
		new Date(adesso.getTime() - minuti * 60_000).toUTCString();

	it("oltre la soglia è violata", () => {
		expect(etaLastModified(vecchioDi(16), adesso, 15).esito).toBe("violata");
	});
	it("entro la soglia è rispettata", () => {
		expect(etaLastModified(vecchioDi(14), adesso, 15).esito).toBe("rispettata");
	});
	it("il verdetto porta valore osservato e soglia", () => {
		const v = etaLastModified(vecchioDi(30), adesso, 15);
		expect(v.osservato).toBe(30);
		expect(v.soglia).toBe(15);
	});
	it("header assente ⇒ non disponibile, non violata", () => {
		expect(etaLastModified(null, adesso, 15).esito).toBe("non_disponibile");
	});
});

describe("conteggio eventi di rete", () => {
	it("sotto il minimo è violata", () => {
		expect(conteggioEventiInRete(19, 20).esito).toBe("violata");
	});
	it("al minimo è rispettata", () => {
		expect(conteggioEventiInRete(20, 20).esito).toBe("rispettata");
	});
});

describe("massimo d_agg del feed", () => {
	const adesso = new Date("2026-07-28T15:00:00+02:00");
	const giorniFa = (g: number) => adesso.getTime() - g * 86_400_000;

	it("oltre la soglia è violata", () => {
		expect(etaMassimoDAgg(giorniFa(8), adesso, 7).esito).toBe("violata");
	});
	it("entro la soglia è rispettata", () => {
		expect(etaMassimoDAgg(giorniFa(2), adesso, 7).esito).toBe("rispettata");
	});
	it("d_agg assente ⇒ NON DISPONIBILE e non violata: degrada, non accusa", () => {
		expect(etaMassimoDAgg(null, adesso, 7).esito).toBe("non_disponibile");
	});
});

describe("le sentinelle sono in OR", () => {
	it("una sola violata su tre basta a rifiutare, senza dati nel rifiuto", async () => {
		// Corpo reale e sano (340 eventi, d_agg fresco): l'unica violazione è
		// il last-modified fermo da 20 minuti.
		const lastModified = new Date(ADESSO.getTime() - 20 * 60_000).toUTCString();
		const r = await rispondi(
			{
				lettore: lettoreDi(CORPO_PREVISIONI, lastModified),
				tabella: TABELLA,
				adesso: ADESSO,
			},
			{},
		);
		expect(r.esito.tipo).toBe("rifiuto");
		if (r.esito.tipo !== "rifiuto") return;
		expect(r.esito.rifiuto.codice).toBe("lettura_non_credibile");
		if (r.esito.rifiuto.codice !== "lettura_non_credibile") return;
		expect(r.esito.rifiuto.violate).toHaveLength(1);
		expect(r.esito.rifiuto.violate[0].sentinella).toBe("eta_last_modified");
		// I tre valori osservati escono comunque, per la registrazione.
		expect(r.sentinelle).toHaveLength(3);
	});
});

describe("CONGETTURA — le soglie, congelate in questo solo test", () => {
	it("15 minuti / 20 eventi / 7 giorni, dal campione previsioni-2026-07-27/28 (15 ore)", () => {
		// Non sono arrotondamenti: 15 min per la cache di Cloudflare davanti ai
		// 60 s della fonte; 20 e non «metà di 387» per non produrre muti
		// d'agosto; 7 giorni per sopravvivere a Ferragosto. Ritararle con i
		// valori osservati deve essere una riga in diff: solo qui.
		expect(SOGLIE).toEqual({
			etaLastModifiedMinuti: 15,
			minimoEventiInRete: 20,
			etaMassimoDAggGiorni: 7,
		});
	});
});
