// Variante di riserva: stessa prova, handshake JSON-RPC scritto a mano, zero SDK.
// Esiste perché il bundle con l'SDK reale pesa ~390 KB inline e non è documentato
// alcun tetto alla dimensione di una resource: se quella variante non rendesse,
// non sapremmo se il "no" riguarda i connettori custom o la dimensione.
// ~3 KB: se rende questa e non l'altra, la causa è la dimensione.

const COLORI = ["#3266AD", "#437426", "#A73D39", "#805C1F", "#5B3A8E"];
const el = (id) => document.getElementById(id);

let idSeq = 1;
const inSospeso = new Map();
let host = {};

function invia(msg) {
  window.parent.postMessage({ jsonrpc: "2.0", ...msg }, "*");
}

function richiesta(method, params) {
  const id = ++idSeq;
  return new Promise((res, rej) => {
    inSospeso.set(id, { res, rej });
    invia({ id, method, params });
    setTimeout(() => {
      if (inSospeso.delete(id)) rej(new Error(`timeout su ${method}`));
    }, 20000);
  });
}

window.addEventListener("message", (e) => {
  const m = e.data;
  if (!m || m.jsonrpc !== "2.0" || m.id === undefined) return;
  const p = inSospeso.get(m.id);
  if (!p) return;
  inSospeso.delete(m.id);
  m.error ? p.rej(new Error(m.error.message ?? "errore")) : p.res(m.result);
});

function altezza() {
  const d = document.documentElement;
  const prec = d.style.height;
  d.style.height = "max-content";
  const h = Math.ceil(d.getBoundingClientRect().height);
  d.style.height = prec;
  return h;
}

function ridimensiona() {
  invia({ method: "ui/notifications/size-changed", params: { width: Math.ceil(window.innerWidth), height: altezza() } });
}

function riga(k, v) {
  return `<div class="r"><span class="k">${k}</span><span class="v">${v}</span></div>`;
}

async function segnala(evento, extra = {}) {
  const ctx = host.hostContext ?? {};
  const esito = {
    evento,
    variante: "min-senza-sdk",
    ts: new Date().toISOString(),
    hostInfo: host.hostInfo ?? null,
    hostCapabilities: host.hostCapabilities ?? null,
    protocolVersion: host.protocolVersion ?? null,
    platform: ctx.platform ?? null,
    userAgent: ctx.userAgent ?? null,
    displayMode: ctx.displayMode ?? null,
    deviceCapabilities: ctx.deviceCapabilities ?? null,
    safeAreaInsets: ctx.safeAreaInsets ?? null,
    viewport: { w: window.innerWidth, h: window.innerHeight },
    navigatorUA: navigator.userAgent,
    ...extra,
  };
  try {
    await richiesta("tools/call", { name: "registra_esito", arguments: { esito } });
    return true;
  } catch (e) {
    el("errore").textContent = "tools/call ha fallito: " + (e?.message ?? String(e));
    return false;
  }
}

async function main() {
  host = await richiesta("ui/initialize", {
    protocolVersion: "2026-01-26",
    appInfo: { name: "prova-ui-a14-min", version: "1.0.0" },
    appCapabilities: { availableDisplayModes: ["inline", "fullscreen"] },
  });
  invia({ method: "ui/notifications/initialized", params: {} });
  ridimensiona();
  new ResizeObserver(ridimensiona).observe(document.body);

  const ctx = host.hostContext ?? {};
  el("stato").textContent = "Connessa (variante min): la card ha renderizzato.";
  el("stato").className = "ok";
  el("fatti").innerHTML = [
    riga("platform", ctx.platform ?? "(non dichiarata)"),
    riga("host", `${host.hostInfo?.name ?? "?"} ${host.hostInfo?.version ?? ""}`),
    riga("userAgent host", ctx.userAgent ?? "(assente)"),
    riga("touch", String(ctx.deviceCapabilities?.touch ?? "(assente)")),
    riga("safeAreaInsets", ctx.safeAreaInsets ? JSON.stringify(ctx.safeAreaInsets) : "(assenti)"),
    riga("viewport", `${window.innerWidth}×${window.innerHeight}`),
  ].join("");

  const inviato = await segnala("connesso");
  el("auto").textContent = inviato
    ? "Esito inviato al server automaticamente."
    : "Rendering ok, ma il canale verso il server non funziona (vedi errore).";

  let i = 0;
  let tocchi = 0;
  el("colore").onclick = () => {
    i = (i + 1) % COLORI.length;
    el("colore").style.background = COLORI[i];
    el("colore").textContent = `Tocco ${++tocchi} — colore ${i + 1}/${COLORI.length}`;
  };

  el("conferma").onclick = async () => {
    el("conferma").disabled = true;
    el("conferma").textContent = "Invio…";
    const ok = await segnala("tocco_confermato", { tocchiColore: tocchi });
    el("conferma").textContent = ok ? "Registrato ✓" : "Fallito ✗";
  };

  el("full").onclick = async () => {
    try {
      const r = await richiesta("ui/request-display-mode", { mode: "fullscreen" });
      el("full").textContent = "fullscreen → " + JSON.stringify(r);
      await segnala("fullscreen_richiesto", { risultato: r });
    } catch (e) {
      el("full").textContent = "fullscreen negato: " + (e?.message ?? String(e));
      await segnala("fullscreen_negato", { errore: String(e?.message ?? e) });
    }
  };
}

main().catch((e) => {
  el("stato").textContent = "handshake ui/initialize fallito: " + (e?.message ?? String(e));
  el("stato").className = "ko";
});
