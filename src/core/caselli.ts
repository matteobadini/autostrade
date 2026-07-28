// Caselli, gruppi e risoluzione nome→codice. L'identità è il codice numerico
// `c_unv_pnt`; i nomi sono etichette ambigue e ogni confronto avviene su
// codice. La risoluzione avviene una volta sola all'ingresso della query, per
// uguaglianza esatta sul nome normalizzato, e fallisce rumorosamente coi
// candidati vicini: 42 coppie di nomi sono in relazione di prefisso
// ("Cesena" ⊂ "Cesena Nord") e un match fuzzy sbaglierebbe proprio sul caso
// dell'utente.

export type Posizione = { strada: string; ramo: string; km: number };

export type Casello = {
	codice: number;
	nome: string;
	nome_norm: string;
	strada: string;
	ramo: string;
	km: number;
	posizioni: Posizione[];
};

export type Arco = {
	nodo: number;
	da: { ramo: string; km: number };
	a: { ramo: string; km: number };
};

export type Tabella = {
	gruppi: Record<string, { membri: number[] }>;
	adiacenza: { archi: Arco[] };
	caselli: Casello[];
};

/** Un estremo della tratta già risolto: un casello (1 membro) o un gruppo. */
export type Estremo = {
	etichetta: string;
	gruppo: boolean;
	membri: Casello[];
};

export type EsitoRisoluzione =
	| { esito: "ok"; estremo: Estremo }
	| {
			esito: "non_risolto";
			nome: string;
			motivo: "sconosciuto" | "ambiguo";
			candidati: { nome: string; strada: string }[];
	  };

export function chiaveRamo(p: { strada: string; ramo: string }): string {
	return `${p.strada}/${p.ramo}`;
}

export function stradaDi(chiave: string): string {
	return chiave.split("/")[0];
}

export function ramoDi(chiave: string): string {
	return chiave.split("/")[1] ?? chiave;
}

/** La stessa normalizzazione di costruisci-tabella-caselli.py: NFKD senza
 *  diacritici, minuscole, tutto ciò che non è alfanumerico diventa spazio. */
export function normalizzaNome(s: string): string {
	return s
		.normalize("NFKD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, " ")
		.trim();
}

function distanza(a: string, b: string): number {
	// Levenshtein pieno: serve solo per i candidati del messaggio d'errore,
	// mai per risolvere.
	const righe = a.length + 1;
	const colonne = b.length + 1;
	const d = new Array<number>(righe * colonne);
	for (let i = 0; i < righe; i++) d[i * colonne] = i;
	for (let j = 0; j < colonne; j++) d[j] = j;
	for (let i = 1; i < righe; i++)
		for (let j = 1; j < colonne; j++) {
			const costo = a[i - 1] === b[j - 1] ? 0 : 1;
			d[i * colonne + j] = Math.min(
				d[(i - 1) * colonne + j] + 1,
				d[i * colonne + j - 1] + 1,
				d[(i - 1) * colonne + j - 1] + costo,
			);
		}
	return d[righe * colonne - 1];
}

function candidatiVicini(
	norm: string,
	tabella: Tabella,
): { nome: string; strada: string }[] {
	const punteggi: { casello: Casello; punteggio: number }[] = [];
	for (const c of tabella.caselli) {
		let punteggio: number;
		if (c.nome_norm.includes(norm) || norm.includes(c.nome_norm))
			punteggio = Math.abs(c.nome_norm.length - norm.length);
		else {
			const lev = distanza(norm, c.nome_norm);
			if (lev > 3) continue;
			punteggio = 10 + lev;
		}
		punteggi.push({ casello: c, punteggio });
	}
	punteggi.sort((x, y) => x.punteggio - y.punteggio);
	return punteggi
		.slice(0, 5)
		.map(({ casello }) => ({ nome: casello.nome, strada: casello.strada }));
}

export function risolviEstremo(
	testo: string,
	tabella: Tabella,
): EsitoRisoluzione {
	const norm = normalizzaNome(testo);
	const perCodice = new Map(tabella.caselli.map((c) => [c.codice, c]));

	// I gruppi sono alias nostri e hanno la precedenza: "Bologna" denota le
	// uscite abituali, non uno dei quattro nodi che il feed etichetta così.
	for (const [nome, gruppo] of Object.entries(tabella.gruppi)) {
		if (normalizzaNome(nome) !== norm) continue;
		const membri = gruppo.membri.map((codice) => {
			const casello = perCodice.get(codice);
			if (!casello)
				throw new Error(`gruppo ${nome}: membro ${codice} assente in tabella`);
			return casello;
		});
		return { esito: "ok", estremo: { etichetta: nome, gruppo: true, membri } };
	}

	const esatti = tabella.caselli.filter((c) => c.nome_norm === norm);
	if (esatti.length === 1)
		return {
			esito: "ok",
			estremo: { etichetta: esatti[0].nome, gruppo: false, membri: esatti },
		};
	if (esatti.length > 1)
		return {
			esito: "non_risolto",
			nome: testo,
			motivo: "ambiguo",
			candidati: esatti.map((c) => ({ nome: c.nome, strada: c.strada })),
		};
	return {
		esito: "non_risolto",
		nome: testo,
		motivo: "sconosciuto",
		candidati: candidatiVicini(norm, tabella),
	};
}
