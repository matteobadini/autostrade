// Vista MCP App: si registra, mostra i fatti sull'host, e li rimanda al server.
// Bundlata inline nell'HTML da build.mjs (la CSP di default blocca ogni origin esterno).
import { App } from "@modelcontextprotocol/ext-apps";

const COLORI = ["#3266AD", "#437426", "#A73D39", "#805C1F", "#5B3A8E"];

const app = new App(
  { name: "prova-ui-a14", version: "1.0.0" },
  { availableDisplayModes: ["inline", "fullscreen"] },
);

const el = (id) => document.getElementById(id);

function riga(k, v) {
  return `<div class="r"><span class="k">${k}</span><span class="v">${v}</span></div>`;
}

async function segnala(evento, extra = {}) {
  const ctx = app.getHostContext() ?? {};
  const payload = {
    evento,
    ts: new Date().toISOString(),
    hostInfo: app.getHostVersion() ?? null,
    hostCapabilities: app.getHostCapabilities() ?? null,
    platform: ctx.platform ?? null,
    userAgent: ctx.userAgent ?? null,
    displayMode: ctx.displayMode ?? null,
    theme: ctx.theme ?? null,
    locale: ctx.locale ?? null,
    timeZone: ctx.timeZone ?? null,
    deviceCapabilities: ctx.deviceCapabilities ?? null,
    safeAreaInsets: ctx.safeAreaInsets ?? null,
    maxHeight: ctx.maxHeight ?? null,
    maxWidth: ctx.maxWidth ?? null,
    viewport: { w: window.innerWidth, h: window.innerHeight },
    navigatorUA: navigator.userAgent,
    ...extra,
  };
  try {
    await app.callServerTool({ name: "registra_esito", arguments: { esito: payload } });
    return true;
  } catch (e) {
    el("errore").textContent = "callServerTool ha fallito: " + (e?.message ?? String(e));
    return false;
  }
}

async function main() {
  await app.connect();

  const ctx = app.getHostContext() ?? {};
  const host = app.getHostVersion() ?? {};

  el("stato").textContent = "Connessa: la card ha renderizzato.";
  el("stato").className = "ok";
  el("fatti").innerHTML = [
    riga("platform", ctx.platform ?? "(non dichiarata)"),
    riga("host", `${host.name ?? "?"} ${host.version ?? ""}`),
    riga("userAgent host", ctx.userAgent ?? "(assente)"),
    riga("touch", String(ctx.deviceCapabilities?.touch ?? "(assente)")),
    riga("safeAreaInsets", ctx.safeAreaInsets ? JSON.stringify(ctx.safeAreaInsets) : "(assenti)"),
    riga("viewport", `${window.innerWidth}×${window.innerHeight}`),
  ].join("");

  // Prova automatica: registra il rendering senza bisogno di un tocco.
  const inviato = await segnala("connesso");
  el("auto").textContent = inviato
    ? "Esito inviato al server automaticamente."
    : "Rendering ok, ma il canale verso il server non funziona (vedi errore).";

  // Prova 1: interattività locale (nessun round-trip).
  let i = 0;
  let tocchi = 0;
  el("colore").onclick = () => {
    i = (i + 1) % COLORI.length;
    el("colore").style.background = COLORI[i];
    el("colore").textContent = `Tocco ${++tocchi} — colore ${i + 1}/${COLORI.length}`;
  };

  // Prova 2: interattività con round-trip al server (il tocco arriva nel log).
  el("conferma").onclick = async () => {
    el("conferma").disabled = true;
    el("conferma").textContent = "Invio…";
    const ok = await segnala("tocco_confermato", { tocchiColore: tocchi });
    el("conferma").textContent = ok ? "Registrato ✓" : "Fallito ✗";
  };

  // Prova 3: passaggio a fullscreen su richiesta (punto 4 della checklist).
  el("full").onclick = async () => {
    try {
      const r = await app.requestDisplayMode({ mode: "fullscreen" });
      el("full").textContent = "fullscreen → " + JSON.stringify(r);
      await segnala("fullscreen_richiesto", { risultato: r });
    } catch (e) {
      el("full").textContent = "fullscreen negato: " + (e?.message ?? String(e));
      await segnala("fullscreen_negato", { errore: String(e?.message ?? e) });
    }
  };
}

main().catch((e) => {
  el("stato").textContent = "app.connect() ha fallito: " + (e?.message ?? String(e));
  el("stato").className = "ko";
});
