// Sorgente della card: prosa da schermo, mai importata da core/.
// Bundlata inline da scripts/build-ui.mjs perché la CSP di Claude blocca ogni
// origin esterno (ticket 10).
const app = (globalThis as unknown as { mcpApp?: unknown }).mcpApp;
document.body.textContent = `card di prova, host ${app ? "presente" : "assente"}`;
