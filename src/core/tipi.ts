// core/ puro: nessun import di SDK MCP, nessun guscio, nessuna API di
// piattaforma, nessuna prosa da chat. La regola è imposta da Biome
// (noRestrictedImports su src/core/**, ADR-0002).

/** Il solo seam iniettato del progetto (ADR-0010): in produzione è il `fetch`
 *  vero scelto dal guscio, nei test una fixture da `assets/campioni/`. */
export type Lettura = {
	status: number;
	lastModified: string | null;
	corpo: string;
};
export type Lettore = () => Promise<Lettura>;

export type Soglie = {
	etaLastModifiedMinuti: number;
	minimoEventiInRete: number;
	etaMassimoDAggGiorni: number;
};

/** Congetture su 15 ore di campione (previsioni-2026-07-27/28), da correggere
 *  con i valori osservati che ogni invocazione registra. I valori sono
 *  asseriti in un solo test (test/sentinelle.test.ts) perché ritararli sia
 *  una riga in diff. */
export const SOGLIE: Soglie = {
	etaLastModifiedMinuti: 15,
	minimoEventiInRete: 20,
	etaMassimoDAggGiorni: 7,
};

/** Campi di `previsioni.json` che il servizio usa. Il resto del feed non
 *  attraversa mai il confine di core/. */
export type EventoFeed = {
	c_ele: string;
	c_str: string;
	c_ram: string;
	c_dir: string;
	d_agg: number | null;
	n_km_ini: number;
	kmrel: number;
	c_unv_pnt_pri: number;
	c_unv_pnt_sec: number;
	t_des_fra_it: string;
	t_des_fra_cau_it: string;
	t_des_it: string;
	indisponibilita: { d_ini: number; d_fin: number }[];
};

/** Un pezzo di tratta su un solo ramo. `chiave` è l'identità del ramo
 *  (`"A14/A14"`, `"A13/A13"`); l'ordine `km_da`/`km_a` porta il senso. */
export type Segmento = { chiave: string; km_da: number; km_a: number };

export type Occorrenza = {
	c_ele: string;
	tipo: string;
	ramo: string;
	km_da: number;
	km_a: number;
	notte_del: string;
	inizio: string;
	fine: string;
	blocca_il_viaggio: boolean;
	causa: string;
	fonte_testo: string;
};

export type MembroTratta = {
	nome: string;
	codice: number;
	ramo: string;
	km: number;
	raggiungibile: boolean;
	prima_finestra_bloccante: string | null;
};

export type SegmentoEsposto = { ramo: string; km_da: number; km_a: number };

export type Involucro = {
	tratta: {
		da: MembroTratta[];
		a: MembroTratta[];
		segmenti: SegmentoEsposto[];
		copertura: "completa" | "parziale";
		senza_visibilita?: {
			strada: string;
			ramo: string;
			km_da: number;
			km_a: number;
		}[];
	};
	letto_alle: string;
	eventi_in_rete: number;
	orizzonte_fino_a: string;
	occorrenze: Occorrenza[];
};
