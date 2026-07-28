// Genera src/ui/card.generated.ts: l'HTML della card come stringa esportata.
// Modulo TS normale, non un modulo Text di wrangler: nessuna `rules` da
// configurare, nessuna assunzione di piattaforma in più.
// Il bundle è inline nell'HTML perché la CSP di Claude blocca ogni origin
// esterno: l'SDK MCP Apps non si può caricare da CDN.

import { writeFileSync } from "node:fs";
import { build } from "esbuild";

const STILE = `
  :root {
    --testo: var(--color-text-primary, #1a1a1a);
    --tenue: var(--color-text-secondary, #6b6b6b);
    --sfondo: var(--color-bg-primary, transparent);
    --bordo: var(--color-border-tertiary, #e3e3e0);
    --allarme: #b8362a;
    --ok: #1f7a3f;
    color-scheme: light dark;
  }
  * { box-sizing: border-box; }
  /* safeAreaInsets è {0,0,0,0} su mobile: il padding lo mette la card. */
  body { margin: 0; padding: 10px 12px; background: var(--sfondo); color: var(--testo);
         font: 15px/1.35 var(--font-sans, -apple-system, system-ui, sans-serif); }
  #inline { display: flex; flex-direction: column; gap: 2px; min-height: 80px; }
  .verdetto { font-weight: 620; font-size: 15px; letter-spacing: -0.1px; }
  .verdetto.blocca { color: var(--allarme); }
  .verdetto.libero { color: var(--ok); }
  .finestra { font-size: 13px; color: var(--tenue); }
  .riga-basso { margin-top: auto; display: flex; align-items: baseline;
                justify-content: space-between; gap: 8px; padding-top: 4px; }
  .conteggio { font-size: 12px; color: var(--tenue); }
  button { font: inherit; font-size: 13px; padding: 3px 9px; border-radius: 7px;
           border: 1px solid var(--bordo); background: transparent; color: var(--testo);
           cursor: pointer; white-space: nowrap; }
  @media (pointer: coarse) { button { min-height: 34px; padding: 6px 12px; } }
  #full { display: none; }
  #full h1 { font-size: 16px; margin: 8px 0 2px; }
  #full .sotto { font-size: 12px; color: var(--tenue); margin: 0 0 12px; }
  .notte { font-size: 12px; font-weight: 650; text-transform: uppercase;
           letter-spacing: .4px; color: var(--tenue); margin: 14px 0 6px; }
  .occ { border-left: 3px solid var(--allarme); padding: 0 0 0 9px; margin-bottom: 11px; }
  .occ.non-blocca { border-left-color: var(--bordo); }
  .occ .cosa { font-size: 13px; font-weight: 600; }
  .occ .dove { font-size: 12px; color: var(--tenue); }
  .occ blockquote { margin: 5px 0 0; font-size: 11.5px; line-height: 1.4;
                    color: var(--tenue); border: 0; padding: 0; }
  .piede { margin-top: 16px; padding-top: 10px; border-top: 1px solid var(--bordo);
           font-size: 11.5px; color: var(--tenue); }
`;

const out = await build({
	entryPoints: ["src/ui/card.ts"],
	bundle: true,
	format: "iife",
	target: "es2022",
	minify: true,
	write: false,
	define: { "process.env.NODE_ENV": '"production"' },
});
const js = out.outputFiles[0].text;
const html = `<!DOCTYPE html>
<html lang="it"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>${STILE}</style></head>
<body>
<div id="inline">
  <div class="verdetto" id="verdetto">Sto leggendo la risposta…</div>
  <div class="finestra" id="finestra"></div>
  <div class="riga-basso">
    <span class="conteggio" id="conteggio"></span>
    <button id="apri" hidden>Dettagli</button>
  </div>
</div>
<div id="full"></div>
<script>${js}</script>
</body></html>`;
writeFileSync(
	"src/ui/card.generated.ts",
	`// GENERATO da scripts/build-ui.mjs — non modificare a mano.\nexport const CARD_HTML = ${JSON.stringify(html)};\n`,
);
console.log(`card.generated.ts: ${(html.length / 1024).toFixed(1)} KB di HTML`);
