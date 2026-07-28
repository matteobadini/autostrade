import { describe, expect, it } from "vitest";
import { TABELLA } from "../src/core/dati/tabella.js";
import { rispondi } from "../src/core/servizio.js";
import type { MembroTratta } from "../src/core/tipi.js";
import {
	ADESSO,
	CORPO_PREVISIONI,
	EVENTI_GREZZI,
	eventoGrezzo,
	lettoreDi,
	lettoreDiEventi,
} from "./aiuti.js";

// Corpi mirati con pochi eventi in tratta, gonfiati con eventi reali dell'A1
// (fuori tratta e innocui) perché la sentinella del conteggio resti sana:
// il lettore è l'unico seam, le soglie non si toccano.
const RIEMPITIVO_A1 = EVENTI_GREZZI.filter((e) => e.c_str === "A01").slice(
	0,
	24,
);

async function ritornoCon(eventi: unknown[]) {
	const r = await rispondi(
		{
			lettore: lettoreDiEventi([...eventi, ...RIEMPITIVO_A1]),
			tabella: TABELLA,
			adesso: ADESSO,
		},
		{ da: "Cesena Nord", a: "Bologna" },
	);
	if (r.esito.tipo !== "risposta") throw new Error("attesa una risposta");
	return r.esito.involucro;
}

const perNome = (membri: MembroTratta[]) =>
	new Map(membri.map((m) => [m.nome, m]));

describe("raggiungibile e prima_finestra_bloccante li calcola core/, non il modello", () => {
	// Il caso dimostrativo di ADR-0004: il tratto reale A14 4.8→9.0 (c_dir N,
	// verso Bologna) taglia fuori Borgo Panigale e SOLO lui.
	it("A14 4.8→9.0 taglia fuori solo Borgo Panigale", async () => {
		const o = await ritornoCon([
			eventoGrezzo("20260723_T03_SIV_P_00532_00001"),
		]);
		const membri = perNome(o.tratta.a);
		expect(membri.get("Bologna Borgo Panigale")?.raggiungibile).toBe(false);
		expect(membri.get("Bologna Borgo Panigale")?.prima_finestra_bloccante).toBe(
			"2026-07-28T21:00:00+02:00",
		);
		expect(membri.get("Bologna San Lazzaro")?.raggiungibile).toBe(true);
		expect(membri.get("Bologna San Lazzaro")?.prima_finestra_bloccante).toBe(
			null,
		);
		expect(membri.get("Bologna Arcoveggio")?.raggiungibile).toBe(true);
	});

	// IL TEST PIÙ IMPORTANTE DELLA SUITE: sorveglia il motivo per cui questa
	// aritmetica sta in core/ e non nel modello. Con 4.8→25.0 la stessa prosa
	// del caso sopra porterebbe a «esci a San Lazzaro» (km 22.2), sbagliando:
	// per raggiungerlo da Cesena si attraversa il tratto chiuso.
	it("la variante 4.8→25.0 taglia fuori anche San Lazzaro", async () => {
		const variante = {
			...eventoGrezzo("20260723_T03_SIV_P_00532_00001"),
			kmrel: 20.2,
		};
		const o = await ritornoCon([variante]);
		const membri = perNome(o.tratta.a);
		expect(membri.get("Bologna Borgo Panigale")?.raggiungibile).toBe(false);
		expect(membri.get("Bologna San Lazzaro")?.raggiungibile).toBe(false);
		// E pure Arcoveggio: l'innesto A14/A13 è al km 14.4, dentro il tratto.
		expect(membri.get("Bologna Arcoveggio")?.raggiungibile).toBe(false);
	});

	it("un'uscita chiusa al casello d'arrivo conta solo nel verso da cui si arriva", async () => {
		// L'uscita di Borgo Panigale è c_dir P (verso Ancona): chi rientra
		// verso Bologna viaggia a km decrescenti, e non la incontra.
		const o = await ritornoCon([
			eventoGrezzo("20260723_T03_SIV_P_00531_00001"),
		]);
		expect(o.occorrenze).toHaveLength(0);
		expect(
			perNome(o.tratta.a).get("Bologna Borgo Panigale")?.raggiungibile,
		).toBe(true);
	});
});

describe("la buona notizia porta le prove della lettura", () => {
	it("occorrenze vuota, ma letto_alle, eventi_in_rete e orizzonte presenti", async () => {
		// In rete ci sono solo eventi dell'A1: sulla tratta non c'è nulla.
		const o = await ritornoCon([]);
		expect(o.occorrenze).toEqual([]);
		expect(o.eventi_in_rete).toBe(RIEMPITIVO_A1.length);
		expect(o.letto_alle).toBe("2026-07-28T14:30:00+02:00");
		expect(o.orizzonte_fino_a > o.letto_alle).toBe(true);
	});
});

describe("copertura parziale: un fatto strutturato, non una frase", () => {
	it("un segmento su una strada assente dagli eventi esce come senza_visibilita", async () => {
		// In rete solo eventi A14 e A1: il perimetro non contiene l'A13, che è
		// parte della tratta abituale.
		const o = await ritornoCon([
			eventoGrezzo("20260723_T03_SIV_P_00532_00001"),
		]);
		expect(o.tratta.copertura).toBe("parziale");
		expect(o.tratta.senza_visibilita).toEqual([
			{ strada: "A13", ramo: "A13", km_da: 0, km_a: 0.6 },
		]);
	});

	it("col feed pieno la tratta abituale è coperta per intero", async () => {
		const r = await rispondi(
			{
				lettore: lettoreDi(CORPO_PREVISIONI),
				tabella: TABELLA,
				adesso: ADESSO,
			},
			{ da: "Cesena Nord", a: "Bologna" },
		);
		if (r.esito.tipo !== "risposta") throw new Error("attesa una risposta");
		expect(r.esito.involucro.tratta.copertura).toBe("completa");
		expect(r.esito.involucro.tratta.senza_visibilita).toBeUndefined();
	});
});

describe("il contratto della risposta", () => {
	it("i segmenti espongono il ramo e l'ordine dei km porta il senso", async () => {
		const o = await ritornoCon([
			eventoGrezzo("20260723_T03_SIV_P_00532_00001"),
		]);
		expect(o.tratta.segmenti).toEqual([
			{ ramo: "A14", km_da: 93.6, km_a: 4.8 },
			{ ramo: "A13", km_da: 0, km_a: 0.6 },
		]);
	});

	it("gli istanti dell'involucro portano l'offset, mai Z", async () => {
		const o = await ritornoCon([
			eventoGrezzo("20260723_T03_SIV_P_00532_00001"),
		]);
		const istanti = [
			o.letto_alle,
			o.orizzonte_fino_a,
			...o.occorrenze.flatMap((x) => [x.inizio, x.fine]),
		];
		for (const i of istanti) expect(i).toMatch(/[+-]\d{2}:\d{2}$/);
	});
});
