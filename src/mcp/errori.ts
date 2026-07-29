// La traduzione dei rifiuti in prosa italiana è del guscio; core/ non produce
// frasi (ADR-0004). A questa scala l'utente in chat È il sistema di
// monitoraggio e il testo dell'errore È la riga di log: ogni rifiuto porta
// codice macchina, valore osservato e soglia, e — dove ritentare non può
// cambiare l'esito — la riga «Riprovare non aiuta» (ADR-0005).

import type { VerdettoSentinella } from "../core/sentinelle.js";
import type { Rifiuto } from "../core/servizio.js";

export const NON_RIPROVARE = "Riprovare non aiuta.";

export type Famiglia = "ritentare_non_aiuta" | "da_input";

/** Le due famiglie di rifiuto, dichiarate qui perché la descrizione del tool
 *  istruisca il modello per famiglia (issue 26): `ritentare_non_aiuta` sono i
 *  rifiuti la cui prosa porta la riga qui sopra, `da_input` quelli che nascono
 *  da un valore passato dal modello e su cui un secondo tentativo può cambiare
 *  l'esito.
 *
 *  È una trascrizione, non una derivazione: `prosaRifiuto` resta la fonte di
 *  verità e questa tabella la ricopia, perché servirla al modello richiede la
 *  famiglia *prima* che un rifiuto esista. Due presidi la tengono onesta — il
 *  `satisfies` fa fallire il typecheck se il tipo `Rifiuto` cresce senza che la
 *  famiglia venga scelta, e `test/descrizione.test.ts` confronta ogni voce con
 *  la prosa vera, quindi una voce sbagliata è rossa. */
export const FAMIGLIA_RIFIUTO = {
	fonte_non_leggibile: "ritentare_non_aiuta",
	lettura_non_credibile: "ritentare_non_aiuta",
	adiacenza_ignota: "ritentare_non_aiuta",
	casello_non_risolto: "da_input",
	intervallo_non_valido: "da_input",
} satisfies Record<Rifiuto["codice"], Famiglia>;

function descriviSentinella(v: VerdettoSentinella): string {
	switch (v.sentinella) {
		case "eta_last_modified":
			return `il feed di ASPI risulta fermo da ${v.osservato} minuti (soglia ${v.soglia} minuti)`;
		case "conteggio_eventi_in_rete":
			return `il feed contiene ${v.osservato} eventi di rete (minimo credibile ${v.soglia})`;
		case "eta_massimo_d_agg":
			return `l'aggiornamento più recente nel feed ha ${v.osservato} giorni (soglia ${v.soglia} giorni)`;
	}
}

export function prosaRifiuto(rifiuto: Rifiuto): string {
	switch (rifiuto.codice) {
		case "fonte_non_leggibile":
			return (
				`[${rifiuto.codice}] Non posso rispondere: non riesco a leggere il feed di ASPI` +
				(rifiuto.status === null
					? ` (${rifiuto.dettaglio}).`
					: rifiuto.status === 200
						? ` (risposta 200 ma corpo non interpretabile: ${rifiuto.dettaglio}).`
						: ` (la fonte ha risposto ${rifiuto.status}).`) +
				` Nessun dato disponibile. ${NON_RIPROVARE}`
			);
		case "lettura_non_credibile":
			return (
				`[${rifiuto.codice}] Non posso rispondere: la lettura del feed di ASPI non è credibile — ` +
				rifiuto.violate.map(descriviSentinella).join("; ") +
				`. Nessun dato disponibile. ${NON_RIPROVARE}`
			);
		case "adiacenza_ignota":
			return (
				`[${rifiuto.codice}] Non posso rispondere: conosco entrambi i caselli ma non so collegarli in un percorso — ` +
				`${rifiuto.da.nome} (ramo ${rifiuto.da.ramo}, km ${rifiuto.da.km}) e ` +
				`${rifiuto.a.nome} (ramo ${rifiuto.a.ramo}, km ${rifiuto.a.km}): ` +
				`fra i rami ${rifiuto.da.ramo} e ${rifiuto.a.ramo} la mia adiacenza non ha un cammino. ` +
				`È un limite della topologia del servizio, non un'assenza di chiusure. ${NON_RIPROVARE}`
			);
		case "casello_non_risolto": {
			const candidati =
				rifiuto.candidati.length > 0
					? ` Candidati vicini: ${rifiuto.candidati
							.map((c) => `${c.nome} (${c.strada})`)
							.join(", ")}.`
					: "";
			return rifiuto.motivo === "ambiguo"
				? `[${rifiuto.codice}] «${rifiuto.nome}» è ambiguo: più caselli portano questo nome.${candidati} Chiedi all'utente quale intende: non scegliere per somiglianza.`
				: `[${rifiuto.codice}] Nessun casello si chiama «${rifiuto.nome}».${candidati} Se uno di questi è quello inteso, richiama il tool col nome esatto; altrimenti chiedi all'utente.`;
		}
		case "intervallo_non_valido":
			return `[${rifiuto.codice}] Il parametro ${rifiuto.campo} non è un istante ISO-8601 valido: «${rifiuto.valore}».`;
	}
}
