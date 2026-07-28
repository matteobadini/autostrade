// Bundla le due varianti della card in un unico <script> inline ciascuna.
// Inline è obbligatorio: la CSP di default di Claude blocca ogni origin esterno,
// quindi l'SDK non si può caricare da CDN senza dichiarare csp.resourceDomains.
import { build } from "esbuild";
import { writeFileSync } from "node:fs";

const STILE = `
  :root { color-scheme: light dark }
  body { margin:0; padding:12px; font:14px/1.4 var(--font-sans, system-ui, sans-serif);
         color: var(--color-text-primary, #111) }
  h1 { font-size:15px; margin:0 0 8px }
  button { font:inherit; padding:12px 14px; border:0; border-radius:var(--border-radius-md, 8px);
           color:#fff; background:#3266AD; min-height:44px; width:100%; margin:4px 0 }
  button:disabled { opacity:.6 }
  #full { background:#555 }
  #conferma { background:#437426 }
  .r { display:flex; gap:8px; justify-content:space-between; padding:2px 0;
       border-bottom:1px solid var(--color-border-tertiary, #e5e5e5); font-size:12px }
  .k { color: var(--color-text-secondary, #666) }
  .v { font-family: var(--font-mono, ui-monospace, monospace); text-align:right;
       word-break:break-all; max-width:60% }
  .ok { color: var(--color-text-success, #2c6e2c); font-weight:600 }
  .ko { color: var(--color-text-danger, #a33); font-weight:600 }
  #auto, #errore { font-size:12px; color: var(--color-text-secondary, #666); margin-top:6px }
  #errore { color: var(--color-text-danger, #a33) }
`;

const corpo = (titolo, js) => `<!DOCTYPE html>
<html lang="it"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>${STILE}</style></head>
<body>
  <h1>${titolo}</h1>
  <div id="stato">Avvio…</div>
  <div id="fatti"></div>
  <button id="colore">Tocca per cambiare colore</button>
  <button id="conferma">Conferma: l'ho visto sul telefono</button>
  <button id="full">Prova fullscreen</button>
  <div id="auto"></div>
  <div id="errore"></div>
<script>${js}</script>
</body></html>`;

for (const [entry, uscita, titolo] of [
  ["card.js", "card.html", "Prova UI connettore custom — A14 (SDK)"],
  ["card-min.js", "card-min.html", "Prova UI connettore custom — A14 (min, senza SDK)"],
]) {
  const out = await build({
    entryPoints: [entry],
    bundle: true,
    format: "iife",
    target: "es2022",
    minify: true,
    write: false,
    define: { "process.env.NODE_ENV": '"production"' },
  });
  const js = out.outputFiles[0].text;
  const html = corpo(titolo, js);
  writeFileSync(uscita, html);
  console.log(`${uscita}: ${(html.length / 1024).toFixed(1)} KB (bundle ${(js.length / 1024).toFixed(1)} KB)`);
}
