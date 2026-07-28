// Fixture condivise: gli snapshot reali di assets/campioni/, mai dati
// inventati a mano dove un campione esiste — `fonte_testo` deve restare
// verbatim dalla fonte.

import { readFileSync } from "node:fs";
import type { Lettore, Lettura } from "../src/core/tipi.js";

// Percorso relativo alla radice del repo: vitest gira da lì.
export const CORPO_PREVISIONI = readFileSync(
	".scratch/chiusure-a14/assets/campioni/previsioni-2026-07-28.json",
	"utf8",
);

type EventoGrezzo = Record<string, unknown> & {
	c_ele: string;
	indisponibilita: { d_ini: number; d_fin: number }[];
};

export const EVENTI_GREZZI = (
	JSON.parse(CORPO_PREVISIONI) as { events: EventoGrezzo[] }
).events;

export function eventoGrezzo(c_ele: string): EventoGrezzo {
	const trovato = EVENTI_GREZZI.find((e) => e.c_ele === c_ele);
	if (!trovato) throw new Error(`evento ${c_ele} assente dal campione`);
	return trovato;
}

/** Lo snapshot è stato letto il 2026-07-28 alle 14:23 Europe/Rome: un
 *  «adesso» poco dopo rende ogni sentinella sana e ogni finestra futura. */
export const ADESSO = new Date("2026-07-28T14:30:00+02:00");

export function lettoreDi(
	corpo: string,
	lastModified: string | null = ADESSO.toUTCString(),
	status = 200,
): Lettore {
	return async (): Promise<Lettura> => ({ status, lastModified, corpo });
}

export function lettoreDiEventi(eventi: unknown[]): Lettore {
	return lettoreDi(JSON.stringify({ events: eventi }));
}

/** Un lettore che non deve mai essere interpellato: i rifiuti che nascono
 *  all'ingresso della query non costano una lettura. */
export const LETTORE_VIETATO: Lettore = async () => {
	throw new Error("il lettore non doveva essere chiamato");
};
