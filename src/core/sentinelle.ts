// Tre predicati puri che decidono se una lettura è credibile,
// indipendentemente da cosa contenga sulla tratta chiesta. Sono in OR: una
// qualsiasi violata basta (ADR-0005). Le soglie arrivano come argomenti così
// i test provano il verso del confronto senza congelare i valori qui.

export type VerdettoSentinella = {
	sentinella:
		| "eta_last_modified"
		| "conteggio_eventi_in_rete"
		| "eta_massimo_d_agg";
	esito: "rispettata" | "violata" | "non_disponibile";
	/** minuti, conteggio o giorni a seconda della sentinella */
	osservato: number | null;
	soglia: number;
};

/** CDN o pipeline ASPI ferma. La soglia non è a filo dei 60 s di rigenerazione
 *  perché la fetch() di un Worker passa per la cache di Cloudflare e
 *  scatterebbe su una copia legittima. */
export function etaLastModified(
	lastModified: string | null,
	adesso: Date,
	sogliaMinuti: number,
): VerdettoSentinella {
	const base = {
		sentinella: "eta_last_modified" as const,
		soglia: sogliaMinuti,
	};
	if (lastModified === null)
		return { ...base, esito: "non_disponibile", osservato: null };
	const istante = Date.parse(lastModified);
	if (Number.isNaN(istante))
		return { ...base, esito: "non_disponibile", osservato: null };
	const minuti = Math.round(((adesso.getTime() - istante) / 60_000) * 10) / 10;
	return {
		...base,
		esito: minuti > sogliaMinuti ? "violata" : "rispettata",
		osservato: minuti,
	};
}

/** Pipeline viva che pubblica il vuoto — e deriva dello schema: campi
 *  rinominati producono zero eventi e cadono qui. */
export function conteggioEventiInRete(
	conteggio: number,
	sogliaMinimo: number,
): VerdettoSentinella {
	return {
		sentinella: "conteggio_eventi_in_rete",
		esito: conteggio < sogliaMinimo ? "violata" : "rispettata",
		osservato: conteggio,
		soglia: sogliaMinimo,
	};
}

/** Feed fossile riservito. `d_agg` è dedotto e non documentato: assente ⇒
 *  sentinella NON DISPONIBILE, non violata — in OR ucciderebbe il servizio
 *  per sempre il giorno in cui ASPI lo togliesse. */
export function etaMassimoDAgg(
	massimoDAggMs: number | null,
	adesso: Date,
	sogliaGiorni: number,
): VerdettoSentinella {
	const base = {
		sentinella: "eta_massimo_d_agg" as const,
		soglia: sogliaGiorni,
	};
	if (massimoDAggMs === null)
		return { ...base, esito: "non_disponibile", osservato: null };
	const giorni =
		Math.round(((adesso.getTime() - massimoDAggMs) / 86_400_000) * 10) / 10;
	return {
		...base,
		esito: giorni > sogliaGiorni ? "violata" : "rispettata",
		osservato: giorni,
	};
}

export function violate(verdetti: VerdettoSentinella[]): VerdettoSentinella[] {
	return verdetti.filter((v) => v.esito === "violata");
}
