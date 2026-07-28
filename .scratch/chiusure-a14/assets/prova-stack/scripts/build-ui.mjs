// Genera src/ui/card.generated.ts: l'HTML come stringa esportata.
// Modulo TS normale, non un modulo Text di wrangler: nessuna `rules` da
// configurare, nessuna assunzione di piattaforma in più (ticket 12, opzione B).

import { writeFileSync } from "node:fs";
import { build } from "esbuild";

const out = await build({
	entryPoints: ["src/ui/card.ts"],
	bundle: true,
	format: "iife",
	target: "es2022",
	minify: true,
	write: false,
});
const js = out.outputFiles[0].text;
const html = `<!DOCTYPE html><html lang="it"><head><meta charset="utf-8"></head><body><script>${js}</script></body></html>`;
writeFileSync(
	"src/ui/card.generated.ts",
	`// GENERATO da scripts/build-ui.mjs — non modificare a mano.\nexport const CARD_HTML = ${JSON.stringify(html)};\n`,
);
console.log(`card.generated.ts: ${(html.length / 1024).toFixed(1)} KB di HTML`);
