// La descrizione del tool è l'unica superficie che parla al modello prima
// della chiamata: se enumera i rifiuti, l'elenco deve essere quello vero. Qui
// si tiene il testo agganciato al tipo `Rifiuto` — aggiungere un rifiuto senza
// nominarlo nella descrizione diventa rosso — e le due superfici (descrizione
// e prosa del rifiuto) allineate sulla stessa famiglia.

import { describe, expect, it } from "vitest";
import type { Rifiuto } from "../src/core/servizio.js";
import {
	FAMIGLIA_RIFIUTO,
	NON_RIPROVARE,
	prosaRifiuto,
} from "../src/mcp/errori.js";
import {
	DESCRIZIONE_TOOL,
	INIZIO_PROSA,
	INIZIO_RIFIUTI,
	ISTRUZIONI_SERVER,
} from "../src/mcp/testo.js";

const BLOCCO_RIFIUTI = DESCRIZIONE_TOOL.slice(
	DESCRIZIONE_TOOL.indexOf(INIZIO_RIFIUTI),
	DESCRIZIONE_TOOL.indexOf(INIZIO_PROSA),
);

// Se i due marcatori invertissero l'ordine la fetta sarebbe vuota e ogni
// `toContain` qui sotto passerebbe per il motivo sbagliato.
const CODICI = Object.keys(FAMIGLIA_RIFIUTO) as Rifiuto["codice"][];

/** Un esemplare per variante: il `satisfies` rende rosso il giorno in cui il
 *  tipo `Rifiuto` cresce di un codice. */
const ESEMPLARI = {
	fonte_non_leggibile: {
		codice: "fonte_non_leggibile",
		status: 503,
		dettaglio: "gateway",
	},
	lettura_non_credibile: {
		codice: "lettura_non_credibile",
		violate: [
			{
				sentinella: "eta_last_modified",
				esito: "violata",
				osservato: 41,
				soglia: 15,
			},
		],
	},
	adiacenza_ignota: {
		codice: "adiacenza_ignota",
		da: { codice: 3402, nome: "Rosignano", ramo: "A12", km: 12 },
		a: { codice: 1912, nome: "Cesena Nord", ramo: "A14", km: 80 },
	},
	casello_non_risolto: {
		codice: "casello_non_risolto",
		nome: "Milano",
		motivo: "sconosciuto",
		candidati: [{ nome: "Milano Sud", strada: "A01" }],
	},
	intervallo_non_valido: {
		codice: "intervallo_non_valido",
		campo: "da_quando",
		valore: "domani",
	},
} satisfies Record<Rifiuto["codice"], Rifiuto>;

describe("il blocco dei rifiuti nomina i rifiuti che esistono", () => {
	it("il blocco esiste: i due marcatori tagliano nell'ordine giusto", () => {
		expect(BLOCCO_RIFIUTI.startsWith(INIZIO_RIFIUTI)).toBe(true);
		expect(BLOCCO_RIFIUTI.length).toBeGreaterThan(INIZIO_RIFIUTI.length);
	});

	it.each(CODICI)("«%s» è nominato nella descrizione", (codice) => {
		expect(BLOCCO_RIFIUTI).toContain(codice);
	});

	it("e nessun codice in più", () => {
		const nominati = [...BLOCCO_RIFIUTI.matchAll(/`([a-z_]+)`/g)].map(
			(m) => m[1],
		);
		expect(new Set(nominati)).toEqual(new Set(CODICI));
	});
});

describe("le due famiglie, e il divieto che non si annacqua", () => {
	it("il divieto di richiamo resta letterale, con la sua motivazione", () => {
		expect(BLOCCO_RIFIUTI).toContain(
			"Non richiamare il tool: con gli stessi parametri l'esito non cambia, con\nparametri diversi sarebbe un altro viaggio e non quello chiesto.",
		);
	});

	it("i tre rifiuti su cui ritentare non aiuta stanno sotto il divieto", () => {
		const definitivi = CODICI.filter(
			(c) => FAMIGLIA_RIFIUTO[c] === "ritentare_non_aiuta",
		);
		expect(definitivi).toHaveLength(3);
		const sotto = BLOCCO_RIFIUTI.slice(
			0,
			BLOCCO_RIFIUTI.indexOf("Non richiamare il tool"),
		);
		for (const c of definitivi) expect(sotto).toContain(c);
	});

	it("i due rifiuti da input autorizzano un richiamo circoscritto", () => {
		const daInput = CODICI.filter((c) => FAMIGLIA_RIFIUTO[c] === "da_input");
		expect(daInput).toHaveLength(2);
		const sotto = BLOCCO_RIFIUTI.slice(
			BLOCCO_RIFIUTI.indexOf("Non richiamare il tool"),
		);
		for (const c of daInput) expect(sotto).toContain(c);
		// Lecito, ma solo su un valore confermato o nominato — e mai a occhio.
		expect(sotto).toContain("confermato");
		expect(sotto).toContain("per somiglianza");
	});

	it("la famiglia dichiarata coincide con la prosa del rifiuto", () => {
		for (const codice of CODICI) {
			const prosa = prosaRifiuto(ESEMPLARI[codice]);
			expect(prosa.includes(NON_RIPROVARE)).toBe(
				FAMIGLIA_RIFIUTO[codice] === "ritentare_non_aiuta",
			);
		}
	});

	// La descrizione cita due cose del messaggio d'errore: la riga che segna la
	// prima famiglia e il codice fra parentesi quadre in testa. Sono citazioni,
	// quindi si verificano contro il messaggio vero, non contro sé stesse.
	it("la riga citata nella descrizione è quella che la prosa scrive", () => {
		expect(BLOCCO_RIFIUTI.replace(/\n/g, " ")).toContain(
			NON_RIPROVARE.replace(/\.$/, ""),
		);
	});

	it("il codice fra parentesi quadre apre davvero il messaggio", () => {
		for (const codice of CODICI)
			expect(prosaRifiuto(ESEMPLARI[codice]).startsWith(`[${codice}]`)).toBe(
				true,
			);
	});
});

describe("le istruzioni del server restano una fetta della prosa", () => {
	it("partono dal marcatore e non portano il blocco dei rifiuti", () => {
		expect(ISTRUZIONI_SERVER.startsWith(INIZIO_PROSA)).toBe(true);
		expect(ISTRUZIONI_SERVER).not.toContain(INIZIO_RIFIUTI);
		for (const codice of CODICI)
			expect(ISTRUZIONI_SERVER).not.toContain(codice);
		expect(DESCRIZIONE_TOOL).toContain(ISTRUZIONI_SERVER);
	});
});
