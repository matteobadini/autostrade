// Gli epoch ms del feed sono istanti assoluti; la conversione è SOLO
// formattazione su Europe/Rome col database dei fusi di ICU (Intl), mai un
// offset fisso: l'offset cambia fra estate e inverno.

const FUSO = "Europe/Rome";

const FORMATO = new Intl.DateTimeFormat("en-CA", {
	timeZone: FUSO,
	year: "numeric",
	month: "2-digit",
	day: "2-digit",
	hour: "2-digit",
	minute: "2-digit",
	second: "2-digit",
	hourCycle: "h23",
});

function parti(ms: number): Record<string, string> {
	const voci: Record<string, string> = {};
	for (const p of FORMATO.formatToParts(new Date(ms))) voci[p.type] = p.value;
	return voci;
}

/** ISO-8601 con offset esplicito (`2026-07-28T21:00:00+02:00`), mai epoch,
 *  mai `Z`. */
export function isoRoma(ms: number): string {
	const v = parti(ms);
	const localeComeUtc = Date.UTC(
		Number(v.year),
		Number(v.month) - 1,
		Number(v.day),
		Number(v.hour),
		Number(v.minute),
		Number(v.second),
	);
	const offsetMinuti = Math.round((localeComeUtc - ms) / 60_000);
	const segno = offsetMinuti < 0 ? "-" : "+";
	const assoluto = Math.abs(offsetMinuti);
	const ore = String(Math.floor(assoluto / 60)).padStart(2, "0");
	const minuti = String(assoluto % 60).padStart(2, "0");
	return `${v.year}-${v.month}-${v.day}T${v.hour}:${v.minute}:${v.second}${segno}${ore}:${minuti}`;
}

/** La notte è identificata dalla data in cui la finestra INIZIA: una finestra
 *  `mar 21:00 → mer 05:00` è `notte_del` del martedì. */
export function notteDel(inizioMs: number): string {
	const v = parti(inizioMs);
	return `${v.year}-${v.month}-${v.day}`;
}
