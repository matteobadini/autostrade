import { describe, expect, it } from "vitest";
import { risolviEstremo } from "../src/core/caselli.js";
import { TABELLA } from "../src/core/dati/tabella.js";
import { rispondi } from "../src/core/servizio.js";
import { risolviTratta } from "../src/core/tratta.js";
import { LETTORE_VIETATO } from "./aiuti.js";

function estremo(nome: string) {
	const r = risolviEstremo(nome, TABELLA);
	if (r.esito !== "ok") throw new Error(`${nome} non risolto`);
	return r.estremo;
}

describe("risoluzione nome→codice: esatta, mai per prefisso o fuzzy", () => {
	it("«Cesena» è il casello 311, non Cesena Nord", () => {
		const r = risolviEstremo("Cesena", TABELLA);
		expect(r.esito).toBe("ok");
		if (r.esito !== "ok") return;
		expect(r.estremo.membri.map((c) => c.codice)).toEqual([311]);
	});

	it("«cesena nord», normalizzato, è il casello 59", () => {
		const r = risolviEstremo("cesena nord", TABELLA);
		if (r.esito !== "ok") throw new Error("non risolto");
		expect(r.estremo.membri.map((c) => c.codice)).toEqual([59]);
	});

	it("«Bologna» è il gruppo delle uscite abituali, non un casello", () => {
		const r = risolviEstremo("Bologna", TABELLA);
		if (r.esito !== "ok") throw new Error("non risolto");
		expect(r.estremo.gruppo).toBe(true);
		expect(r.estremo.membri.map((c) => c.codice).sort()).toEqual(
			[1021, 297, 345].sort(),
		);
	});

	it("un nome sconosciuto fallisce rumorosamente coi candidati vicini", () => {
		const r = risolviEstremo("Cesena Nrod", TABELLA);
		expect(r.esito).toBe("non_risolto");
		if (r.esito !== "non_risolto") return;
		expect(r.motivo).toBe("sconosciuto");
		expect(r.candidati.map((c) => c.nome)).toContain("Cesena Nord");
	});

	it("un omonimo esatto fallisce come ambiguo, con entrambi i candidati", () => {
		const r = risolviEstremo("Binasco", TABELLA);
		expect(r.esito).toBe("non_risolto");
		if (r.esito !== "non_risolto") return;
		expect(r.motivo).toBe("ambiguo");
		expect(r.candidati.length).toBeGreaterThan(1);
	});
});

describe("la tratta si risolve in segmenti, col senso dentro l'ordine dei km", () => {
	it("Bologna → Cesena Nord: A14 crescente più A13 decrescente", () => {
		const r = risolviTratta(
			estremo("Bologna"),
			estremo("Cesena Nord"),
			TABELLA,
		);
		if (r.esito !== "ok") throw new Error("tratta non risolta");
		expect(r.segmenti).toEqual([
			{ chiave: "A14/A14", km_da: 4.8, km_a: 93.6 },
			{ chiave: "A13/A13", km_da: 0.6, km_a: 0 },
		]);
	});

	it("il ritorno è la stessa tratta a parametri invertiti, segmenti ribaltati", () => {
		const r = risolviTratta(
			estremo("Cesena Nord"),
			estremo("Bologna"),
			TABELLA,
		);
		if (r.esito !== "ok") throw new Error("tratta non risolta");
		expect(r.segmenti).toEqual([
			{ chiave: "A14/A14", km_da: 93.6, km_a: 4.8 },
			{ chiave: "A13/A13", km_da: 0, km_a: 0.6 },
		]);
	});

	it("il percorso del solo Arcoveggio ha sensi opposti sui due segmenti", () => {
		const r = risolviTratta(
			estremo("Bologna Arcoveggio"),
			estremo("Cesena Nord"),
			TABELLA,
		);
		if (r.esito !== "ok") throw new Error("tratta non risolta");
		expect(r.segmenti).toEqual([
			{ chiave: "A13/A13", km_da: 0.6, km_a: 0 },
			{ chiave: "A14/A14", km_da: 14.4, km_a: 93.6 },
		]);
	});
});

describe("adiacenza ignota: rifiuto, non risposta parziale", () => {
	it("due caselli noti su rami non collegabili rifiutano senza leggere la fonte", async () => {
		const r = await rispondi(
			{ lettore: LETTORE_VIETATO, tabella: TABELLA, adesso: new Date() },
			{ da: "Rosignano", a: "Cesena Nord" },
		);
		expect(r.esito.tipo).toBe("rifiuto");
		if (r.esito.tipo !== "rifiuto") return;
		expect(r.esito.rifiuto.codice).toBe("adiacenza_ignota");
		if (r.esito.rifiuto.codice !== "adiacenza_ignota") return;
		// Il rifiuto porta i due caselli e i loro (ramo, km).
		expect(r.esito.rifiuto.da.nome).toBe("Rosignano");
		expect(r.esito.rifiuto.a.nome).toBe("Cesena Nord");
		expect(r.esito.rifiuto.da.ramo).toBeTruthy();
		expect(r.esito.rifiuto.da.km).toBeGreaterThanOrEqual(0);
	});
});
