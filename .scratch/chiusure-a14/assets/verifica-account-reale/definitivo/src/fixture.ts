// FIXTURE del ticket 19 punto 3: involucro nella forma O3 del ticket 08, con
// i `fonte_testo` copiati VERBATIM da campioni/previsioni-2026-07-27.json.
// Non e' core/: serve solo a mettere la descrizione del 17 davanti al modello.
export const INVOLUCRO = {
	tratta: {
		da: "Bologna",
		a: "Cesena Nord",
		membri: [
			{
				nome: "Bologna Borgo Panigale",
				ramo: "A14",
				km: 4.8,
				raggiungibile: true,
				prima_finestra_bloccante: "2026-07-29T19:00:00.000Z",
			},
			{
				nome: "Bologna Casalecchio",
				ramo: "R14",
				km: 0,
				raggiungibile: true,
				prima_finestra_bloccante: null,
			},
			{
				nome: "Bologna Arcoveggio",
				ramo: "A13",
				km: 0.6,
				raggiungibile: true,
				prima_finestra_bloccante: null,
			},
		],
		segmenti: [
			{
				ramo: "A14",
				km_da: 4.8,
				km_a: 63.2,
			},
		],
	},
	copertura: "completa",
	letto_alle: "2026-07-28T17:34:03.177Z",
	eventi_in_rete: 387,
	orizzonte_fino_a: "2026-08-08T03:00:00.000Z",
	occorrenze: [
		{
			c_ele: "20260723_T03_SIV_P_00623_00001",
			notte_del: "2026-07-29",
			inizio: "2026-07-29T19:00:00.000Z",
			fine: "2026-07-30T03:00:00.000Z",
			ramo: "D14",
			km_da: 13.5,
			km_a: 17,
			tipo: "tratto",
			blocca_il_viaggio: true,
			fonte_testo:
				"Tratto Chiuso tra Lugo e Bagnacavallo dalle ore 21:00 alle ore 05:00 dal giorno 29/07/2026 al giorno 30/07/2026 per lavori Entrata consigliata verso Ravenna: Bagnacavallo.",
		},
		{
			c_ele: "20260723_T03_SIV_P_00590_00001",
			notte_del: "2026-07-29",
			inizio: "2026-07-29T19:00:00.000Z",
			fine: "2026-07-30T03:00:00.000Z",
			ramo: "A14",
			km_da: 14.4,
			km_a: 24,
			tipo: "allacciamento",
			blocca_il_viaggio: true,
			fonte_testo:
				"Tratto Chiuso tra Bologna Borgo Panigale e Bivio A14/A13 Bologna-Padova dalle ore 21:00 alle ore 05:00 dal giorno 29/07/2026 al giorno 30/07/2026 per lavori Entrata consigliata verso Ancona: Bologna Arcoveggio su A13 Bologna-Padova.",
		},
		{
			c_ele: "20260723_T03_SIV_P_00543_00001",
			notte_del: "2026-07-28",
			inizio: "2026-07-28T19:00:00.000Z",
			fine: "2026-07-29T03:00:00.000Z",
			ramo: "A14",
			km_da: 37.4,
			km_a: 37.4,
			tipo: "area_di_servizio",
			blocca_il_viaggio: false,
			fonte_testo:
				"L'area di servizio Sillaro ovest e' chiusa dalle ore 21:00 alle ore 05:00 dal giorno 28/07/2026 al giorno 29/07/2026 per lavori",
		},
	],
};
