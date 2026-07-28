// core/ puro: nessun import di SDK MCP, nessuna prosa da chat, nessuna API di
// piattaforma. La regola è verificata da Biome (biome.json, override su src/core/**).

export type Evento = {
	c_ele: string;
	c_str: string;
	c_dir: string;
	n_km_ini: number;
	n_km_fin: number;
	t_des_it: string;
};

export type Segmento = { ramo: string; km_da: number; km_a: number };

/** Sovra-riportare è l'errore accettabile, sotto-riportare no (ticket 04). */
export function tocca(evento: Evento, segmento: Segmento): boolean {
	if (evento.c_str !== segmento.ramo) return false;
	const basso = Math.min(segmento.km_da, segmento.km_a);
	const alto = Math.max(segmento.km_da, segmento.km_a);
	return evento.n_km_fin >= basso && evento.n_km_ini <= alto;
}

export function filtra(eventi: Evento[], segmenti: Segmento[]): Evento[] {
	return eventi.filter((e) => segmenti.some((s) => tocca(e, s)));
}
