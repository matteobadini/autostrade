// La card MCP Apps: un riassunto più un'affordance verso il fullscreen. La
// citazione verbatim NON sta nell'inline — è impossibile, non stretta: nei
// 343×100 px misurati stanno ~120 caratteri e `t_des_it` ha minimo 122. La
// tabella densa vive nel fullscreen, dove ci si va volendo. La lingua la
// decide il servizio (l'host dichiara `en-IT`): italiano.
// Bundlata inline dall'esbuild di scripts/build-ui.mjs: la CSP di Claude
// blocca ogni origin esterno.

import { App } from "@modelcontextprotocol/ext-apps";
import type { Involucro, MembroTratta, Occorrenza } from "../core/tipi.js";

const app = new App(
	{ name: "chiusure-a14", version: "1.0.0" },
	{ availableDisplayModes: ["inline", "fullscreen"] },
);

const el = (id: string): HTMLElement => {
	const nodo = document.getElementById(id);
	if (!nodo) throw new Error(`manca #${id}`);
	return nodo;
};

const oraDi = (iso: string) => iso.slice(11, 16);
const GIORNI = ["dom", "lun", "mar", "mer", "gio", "ven", "sab"];
const MESI = [
	"gennaio",
	"febbraio",
	"marzo",
	"aprile",
	"maggio",
	"giugno",
	"luglio",
	"agosto",
	"settembre",
	"ottobre",
	"novembre",
	"dicembre",
];

function descriviNotte(notteDel: string): string {
	const [anno, mese, giorno] = notteDel.split("-").map(Number);
	const data = new Date(Date.UTC(anno, mese - 1, giorno));
	return `Notte di ${GIORNI[data.getUTCDay()]} ${giorno} ${MESI[mese - 1]}`;
}

function testo(tag: string, classe: string, contenuto: string): HTMLElement {
	const nodo = document.createElement(tag);
	nodo.className = classe;
	nodo.textContent = contenuto;
	return nodo;
}

function dove(o: Occorrenza): string {
	const km = o.km_da === o.km_a ? `km ${o.km_da}` : `km ${o.km_da} → ${o.km_a}`;
	return `${o.ramo} ${km}`;
}

function etichettaTipo(o: Occorrenza): string {
	const t = o.tipo.charAt(0).toUpperCase() + o.tipo.slice(1);
	return o.tipo === "tratto"
		? "Tratto chiuso"
		: t === "Entrata" || t === "Uscita"
			? `${t} chiusa`
			: t;
}

function riassuntoMembri(membri: MembroTratta[]): string {
	if (membri.length < 2) return "";
	const chiusi = membri.filter((m) => !m.raggiungibile);
	const liberi = membri.filter((m) => m.raggiungibile);
	const pezzi: string[] = [];
	for (const m of chiusi)
		pezzi.push(
			`${m.nome} non raggiungibile${m.prima_finestra_bloccante ? ` dalle ${oraDi(m.prima_finestra_bloccante)}` : ""}`,
		);
	if (liberi.length > 0)
		pezzi.push(
			`${liberi.map((m) => m.nome).join(" e ")} liber${liberi.length > 1 ? "i" : "o"}`,
		);
	return pezzi.join(" · ");
}

function renderInline(involucro: Involucro): void {
	const verdetto = el("verdetto");
	const finestra = el("finestra");
	const conteggio = el("conteggio");
	const bloccanti = involucro.occorrenze.filter((o) => o.blocca_il_viaggio);
	const aree = involucro.occorrenze.filter((o) => !o.blocca_il_viaggio);

	if (bloccanti.length > 0) {
		const prima = bloccanti[0];
		verdetto.textContent = `Parti prima delle ${oraDi(prima.inizio)}`;
		verdetto.className = "verdetto blocca";
		finestra.textContent = `Chiuso ${oraDi(prima.inizio)}–${oraDi(prima.fine)} · ${dove(prima)}`;
		conteggio.textContent =
			`${bloccanti.length} chiusur${bloccanti.length === 1 ? "a" : "e"}` +
			(aree.length > 0 ? ` · +${aree.length} aree di servizio` : "");
	} else if (aree.length > 0) {
		verdetto.textContent = "Il viaggio si fa";
		verdetto.className = "verdetto libero";
		finestra.textContent = `${aree.length} area/e di servizio chiusa/e sul percorso`;
		conteggio.textContent = `previsioni fino al ${involucro.orizzonte_fino_a.slice(0, 10)}`;
	} else {
		verdetto.textContent = "Nessuna chiusura sulla tua tratta";
		verdetto.className = "verdetto libero";
		finestra.textContent = `Letto da ASPI alle ${oraDi(involucro.letto_alle)} · ${involucro.eventi_in_rete} eventi in rete`;
		conteggio.textContent = `previsioni fino al ${involucro.orizzonte_fino_a.slice(0, 10)}`;
	}
	if (involucro.tratta.copertura === "parziale")
		conteggio.textContent += " · copertura parziale";
	el("apri").hidden = false;
}

function renderFull(involucro: Involucro): void {
	const full = el("full");
	full.replaceChildren();
	const da = involucro.tratta.da.map((m) => m.nome).join("/");
	const a = involucro.tratta.a.map((m) => m.nome).join("/");
	full.append(testo("h1", "", `${da} → ${a}`));
	full.append(
		testo(
			"p",
			"sotto",
			`Letto da ASPI alle ${oraDi(involucro.letto_alle)} · ${involucro.eventi_in_rete} eventi in rete · previsioni fino al ${involucro.orizzonte_fino_a.slice(0, 10)}`,
		),
	);

	const perNotte = new Map<string, Occorrenza[]>();
	for (const o of involucro.occorrenze)
		perNotte.set(o.notte_del, [...(perNotte.get(o.notte_del) ?? []), o]);
	for (const [notte, occorrenze] of [...perNotte].sort()) {
		full.append(testo("div", "notte", descriviNotte(notte)));
		for (const o of occorrenze) {
			const scheda = document.createElement("div");
			scheda.className = o.blocca_il_viaggio ? "occ" : "occ non-blocca";
			scheda.append(
				testo(
					"div",
					"cosa",
					`${etichettaTipo(o)} · ${oraDi(o.inizio)}–${oraDi(o.fine)}` +
						(o.blocca_il_viaggio ? "" : " · non blocca il viaggio"),
				),
			);
			scheda.append(testo("div", "dove", dove(o)));
			// Nel fullscreen la citazione è legittima, e resta verbatim.
			scheda.append(testo("blockquote", "", `«${o.fonte_testo}»`));
			full.append(scheda);
		}
	}
	if (involucro.occorrenze.length === 0)
		full.append(testo("p", "sotto", "Nessuna chiusura sulla tratta."));

	const piede: string[] = [];
	const daMembri = riassuntoMembri(involucro.tratta.da);
	const aMembri = riassuntoMembri(involucro.tratta.a);
	if (daMembri) piede.push(`In partenza: ${daMembri}.`);
	if (aMembri) piede.push(`In arrivo: ${aMembri}.`);
	piede.push(
		"Testo fra virgolette pubblicato da Autostrade per l'Italia, citato senza modifiche.",
	);
	full.append(testo("p", "piede", piede.join(" ")));
}

function renderErrore(messaggio: string): void {
	el("verdetto").textContent = "Il servizio ha rifiutato di rispondere";
	el("verdetto").className = "verdetto blocca";
	el("finestra").textContent = messaggio;
	el("conteggio").textContent = "";
}

// Registrato PRIMA di connect, per non perdere la notifica.
app.ontoolresult = (params) => {
	try {
		if (params.isError) {
			const contenuto = Array.isArray(params.content)
				? params.content[0]
				: null;
			renderErrore(
				contenuto && contenuto.type === "text"
					? contenuto.text
					: "Errore senza dettaglio.",
			);
			return;
		}
		const contenuto = Array.isArray(params.content) ? params.content[0] : null;
		if (contenuto?.type !== "text") throw new Error("risultato senza testo");
		const involucro = JSON.parse(contenuto.text) as Involucro;
		renderInline(involucro);
		renderFull(involucro);
	} catch (errore) {
		renderErrore(String(errore));
	}
};

el("apri").addEventListener("click", async () => {
	// Feature-detect, mai assumere (downloadFile e sandbox mancano su iOS,
	// il canale primario): il fullscreen si chiede e si accetta un rifiuto.
	try {
		await app.requestDisplayMode({ mode: "fullscreen" });
	} catch {
		// L'host non concede il fullscreen: la tabella si apre comunque sotto.
	}
	el("full").style.display = "block";
	el("apri").hidden = true;
});

app.connect().catch((errore: unknown) => {
	renderErrore(`app.connect() ha fallito: ${String(errore)}`);
});
