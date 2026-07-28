import { describe, expect, it } from "vitest";
import { risolviEstremo } from "../src/core/caselli.js";
import { TABELLA } from "../src/core/dati/tabella.js";
import { estensione, rilevanza } from "../src/core/rilevanza.js";
import { rispondi } from "../src/core/servizio.js";
import type { EventoFeed } from "../src/core/tipi.js";
import { risolviTratta } from "../src/core/tratta.js";
import { ADESSO, CORPO_PREVISIONI, eventoGrezzo, lettoreDi } from "./aiuti.js";

const DIP = {
	lettore: lettoreDi(CORPO_PREVISIONI),
	tabella: TABELLA,
	adesso: ADESSO,
};

async function involucro(parametri: Parameters<typeof rispondi>[1]) {
	const r = await rispondi(DIP, parametri);
	if (r.esito.tipo !== "risposta") throw new Error("attesa una risposta");
	return r.esito.involucro;
}

describe("il filtro su c_dir per entrata e uscita, sul caso reale", () => {
	it("andata (default): 7 occorrenze, non 9", async () => {
		const o = await involucro({});
		expect(o.occorrenze).toHaveLength(7);
		const celi = o.occorrenze.map((x) => x.c_ele);
		// L'entrata di San Lazzaro è c_dir N: verso opposto, scartata.
		expect(celi).not.toContain("20260723_T03_SIV_P_00556_00001");
		// L'uscita di Cesena Nord è c_dir N: casello giusto, senso opposto.
		expect(celi).not.toContain("20260724_T03_SIV_P_00499_00001");
		// L'entrata di Borgo Panigale è c_dir B: resta.
		expect(celi).toContain("20260728_T03_SIV_P_00433_00001");
	});

	it("ritorno a parametri invertiti: 2 occorrenze, non 4", async () => {
		const o = await involucro({ da: "Cesena Nord", a: "Bologna" });
		expect(o.occorrenze).toHaveLength(2);
		expect(o.occorrenze.map((x) => x.c_ele).sort()).toEqual([
			"20260723_T03_SIV_P_00532_00001",
			"20260724_T03_SIV_P_00500_00001",
		]);
	});

	it("un'area di servizio sul percorso resta, ma non blocca il viaggio", async () => {
		const o = await involucro({});
		const aree = o.occorrenze.filter((x) => x.tipo === "area di servizio");
		expect(aree.length).toBeGreaterThan(0);
		for (const area of aree) expect(area.blocca_il_viaggio).toBe(false);
	});
});

describe("il senso è per segmento, non per tratta", () => {
	// Arcoveggio → Cesena Nord: A13 0.6→0 (decrescente) più A14 14.4→93.6
	// (crescente). Un senso unico per tratta farebbe fallire uno dei due casi.
	const segmenti = (() => {
		const da = risolviEstremo("Bologna Arcoveggio", TABELLA);
		const a = risolviEstremo("Cesena Nord", TABELLA);
		if (da.esito !== "ok" || a.esito !== "ok") throw new Error("estremi");
		const r = risolviTratta(da.estremo, a.estremo, TABELLA);
		if (r.esito !== "ok") throw new Error("tratta");
		return r.segmenti;
	})();

	const tratto = (sovrascritture: Partial<EventoFeed>): EventoFeed => ({
		c_ele: "sintetico",
		c_str: "A14",
		c_ram: "A14",
		c_dir: "P",
		d_agg: null,
		n_km_ini: 50,
		kmrel: 3,
		c_unv_pnt_pri: 0,
		c_unv_pnt_sec: 0,
		t_des_fra_it: "Tratto Chiuso",
		t_des_fra_cau_it: "Lavori",
		t_des_it: "sintetico",
		indisponibilita: [],
		...sovrascritture,
	});
	const contesto = { segmenti, entrataA: new Map(), uscitaA: new Map() };

	it("sull'A13, percorsa a km decrescenti, conta c_dir = N", () => {
		const giusto = tratto({
			c_str: "A13",
			c_ram: "A13",
			c_dir: "N",
			n_km_ini: 0.2,
			kmrel: 0.3,
		});
		expect(rilevanza(giusto, contesto).rilevante).toBe(true);
		const opposto = tratto({
			c_str: "A13",
			c_ram: "A13",
			c_dir: "P",
			n_km_ini: 0.5,
			kmrel: 0.3,
		});
		expect(rilevanza(opposto, contesto).rilevante).toBe(false);
	});

	it("sull'A14, percorsa a km crescenti, conta c_dir = P", () => {
		expect(rilevanza(tratto({ c_dir: "P" }), contesto).rilevante).toBe(true);
		expect(rilevanza(tratto({ c_dir: "N" }), contesto).rilevante).toBe(false);
	});
});

describe("l'esplosione di indisponibilita[] in occorrenze piatte", () => {
	it("una chiusura su due notti arriva come due righe con una finestra ciascuna", async () => {
		const o = await involucro({});
		const notti = o.occorrenze.filter(
			(x) => x.c_ele === "20260723_T03_SIV_P_00568_00001",
		);
		expect(notti).toHaveLength(2);
		expect(new Set(notti.map((x) => x.notte_del)).size).toBe(2);
		// c_ele identico: il modello può ricucire le notti senza esserne
		// obbligato.
		for (const n of notti) {
			expect(n.inizio < n.fine).toBe(true);
			expect(n.fonte_testo).toBe(String(eventoGrezzo(n.c_ele).t_des_it));
		}
	});

	it("la ricorrenza espressa come eventi separati collassa nella stessa forma piatta", async () => {
		const o = await involucro({});
		// Ogni occorrenza, da qualunque dei due modi provenga, ha una sola
		// finestra e la sua notte.
		for (const x of o.occorrenze) {
			expect(typeof x.inizio).toBe("string");
			expect(typeof x.fine).toBe("string");
			expect(x.notte_del).toBe(x.inizio.slice(0, 10));
		}
	});

	it("la ricorrenza come eventi separati: tre notti, tre righe, stessa forma", async () => {
		// Il tratto di Pescara è pubblicato come TRE eventi con una
		// indisponibilita ciascuno — il secondo dei due modi della fonte.
		const fratelli = [
			"20260723_T07_SIV_P_00529_00001",
			"20260723_T07_SIV_P_00531_00001",
			"20260723_T07_SIV_P_00532_00001",
		];
		const o = await involucro({
			da: "Pescara Ovest-Chieti",
			a: "Roseto Degli Abruzzi",
		});
		const trovate = o.occorrenze.filter((x) => fratelli.includes(x.c_ele));
		expect(trovate).toHaveLength(3);
		expect(new Set(trovate.map((x) => x.notte_del)).size).toBe(3);
		// Appiattendo, i due modi collassano nella stessa forma: stessa
		// estensione, una finestra per riga.
		expect(new Set(trovate.map((x) => `${x.km_da}-${x.km_a}`)).size).toBe(1);
	});

	it("la finestra 21:00 → 05:00 è etichettata con la notte in cui comincia", async () => {
		const o = await involucro({ da: "Cesena Nord", a: "Bologna" });
		const notturna = o.occorrenze.find(
			(x) => x.c_ele === "20260723_T03_SIV_P_00532_00001",
		);
		expect(notturna?.inizio).toBe("2026-07-28T21:00:00+02:00");
		expect(notturna?.fine).toBe("2026-07-29T05:00:00+02:00");
		expect(notturna?.notte_del).toBe("2026-07-28");
	});
});

describe("l'estensione di un tratto è orientata da c_dir, mai dai caselli", () => {
	it("c_dir = P: [n_km_ini − kmrel, n_km_ini]", () => {
		const e = eventoGrezzo("20260723_T03_SIV_P_00590_00001");
		expect(estensione(e as unknown as EventoFeed)).toEqual([
			Number(e.n_km_ini) - Number(e.kmrel),
			Number(e.n_km_ini),
		]);
	});

	it("c_dir = N: [n_km_ini, n_km_ini + kmrel]", () => {
		const e = eventoGrezzo("20260723_T03_SIV_P_00532_00001");
		expect(e.c_dir).toBe("N");
		expect(estensione(e as unknown as EventoFeed)).toEqual([4.8, 9]);
	});

	it("il tratto chiuso può essere interno alla coppia di caselli nominata", () => {
		// Il caso di CONTEXT.md: Parma km 110.4 → Campegine km 124.4, chiusi
		// solo 110.4–119.5. Ricavare l'estensione dalla coppia sovra-riporterebbe
		// di ~5 km.
		const e = eventoGrezzo("20260723_T02_SIV_P_00471_00001");
		const ext = estensione(e as unknown as EventoFeed);
		expect(ext).toEqual([110.4, 119.5]);
		const kmCoppia = [e.c_unv_pnt_pri, e.c_unv_pnt_sec]
			.map((codice) => TABELLA.caselli.find((c) => c.codice === codice)?.km)
			.sort();
		expect(kmCoppia).toEqual([110.4, 124.4]);
		expect(ext[1]).toBeLessThan(124.4);
	});

	it("c_dir = B non compare nello snapshot ma va gestito: si allarga da entrambe le parti", () => {
		const evento = {
			c_dir: "B",
			n_km_ini: 10,
			kmrel: 2,
		} as unknown as EventoFeed;
		expect(estensione(evento)).toEqual([8, 12]);
	});
});
