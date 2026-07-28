# Prova: un connettore custom renderizza MCP Apps UI su telefono?

Banco di prova usa-e-getta per il punto 1 della checklist di
[Verifica sul telefono della UI interattiva](../../issues/10-verifica-ui-su-telefono.md).
Non è il servizio vero: nessun dato ASPI, nessuna `core/`.

> **Esito: sì, verificato il 2026-07-28 su iPhone (`claude-ios/1.260716.0`) e su web.**
> Ha reso la variante grossa (390 KB, SDK reale) su entrambe. Rendering, round-trip
> al server e fullscreen funzionano tutti da mobile. Log in
> [`../campioni/esito-ui-mobile-2026-07-28.jsonl`](../campioni/esito-ui-mobile-2026-07-28.jsonl),
> lettura dei fatti nell'`## Answer` del [ticket 10](../../issues/10-verifica-ui-su-telefono.md).
> Il banco resta in piedi perché serve ancora a
> [Quanti gesti servono davvero](../../issues/15-conteggio-dei-gesti.md).

La domanda è **una sola**: un connettore custom, non presente nella Connectors
Directory, renderizza una MCP App nell'app Claude su telefono? I docs lo implicano
(«Directory connectors and custom connectors run on the **same MCP infrastructure**»,
[directory-vs-custom](https://claude.com/docs/connectors/building/directory-vs-custom))
ma nessuna fonte primaria lo afferma, e le Notes della mappa vietano di dare per
verificato ciò che è solo implicato.

## Cosa è già verificato (senza telefono)

Girato in locale con `curl`, quindi il protocollo non è in dubbio:

- `initialize` risponde e dichiara `tools` + `resources`;
- `tools/list` espone i tre tool con `_meta.ui.resourceUri` — sia nella forma
  annidata sia nella forma piatta deprecata, come emette `registerAppTool`;
- `resources/read` restituisce il mime type esatto **`text/html;profile=mcp-app`**
  (non `text/html+skybridge`, che è la stringa OpenAI);
- `registra_esito` accetta una chiamata e la scrive su `esito.jsonl`.

Resta da verificare **solo** ciò che richiede l'app mobile.

## Se sei qui per il conteggio dei gesti (ticket 15)

Non seguire la checklist qui sotto, che è quella del ticket 10: usa
[`../conteggio-dei-gesti.md`](../conteggio-dei-gesti.md), che ha il protocollo delle
quattro corse, la definizione di «gesto» e le celle da riempire. I comandi per
alzare il banco sono gli stessi (verificati il 2026-07-28: `build.mjs` rigenera le
due card, `initialize` risponde in locale, `esito.jsonl` azzerato per una corsa
pulita). A fine prove, `node cronometro.mjs` stampa la timeline con i delta.

## Cosa resta da fare (serve il telefono)

```sh
cd .scratch/chiusure-a14/assets/prova-mcp-ui
npm install          # solo la prima volta
node build.mjs       # genera card.html e card-min.html
node server.mjs      # in ascolto su http://localhost:3001/mcp
```

In un secondo terminale, esponi la porta — è il passaggio raccomandato dai docs
stessi per iterare sulle MCP Apps ([testing](https://claude.com/docs/connectors/building/testing)):

```sh
ngrok http 3001      # oppure: cloudflared tunnel --url http://localhost:3001
```

Poi:

1. Copia la URL pubblica e **aggiungi `/mcp`**: `https://<qualcosa>.ngrok-free.app/mcp`.
   Registra la URL su cui il server ascolta davvero, non una che redirige: un 3xx
   cross-host rompe la connessione.
2. Da **Claude web o desktop** (non da mobile: «connectors must be added via web
   or desktop before they appear on mobile»): `Settings > Connectors > Add custom
   connector`, auth **none**. Nel dialog, **guarda se esiste la sezione "Request
   headers"** — è il punto 5 della checklist.
3. **Disattiva le preview URL** se il dialog le offre: il [ticket 09](../../issues/09-superficie-pubblica-e-auth.md)
   lo ha reso un vincolo scritto.
4. Sul **telefono**, apri Claude, **conversazione nuova**, e da qui **conta i
   tocchi** fino alla risposta — è il numero del punto 6, da confrontare con i 6-7
   gesti di oggi. Annota in particolare se il connettore va **riacceso** dal `+`.
5. Chiedi: *«mostra la card di prova»*. Al prompt di permesso rispondi
   **"Always allow"**.
6. Se appare la card: tocca il bottone colorato (interattività locale), poi
   **"Conferma: l'ho visto sul telefono"** (round-trip al server), poi
   **"Prova fullscreen"**.
7. Se **non** appare e vedi solo il testo di fallback, chiedi:
   *«mostra la card di prova leggera»* — vedi sotto perché.

## Perché due varianti

| Tool | File | Peso | Handshake |
|---|---|---|---|
| `mostra_card_di_prova` | `card.html` | ~390 KB | `App` reale da `@modelcontextprotocol/ext-apps` |
| `mostra_card_di_prova_leggera` | `card-min.html` | ~5 KB | JSON-RPC scritto a mano, zero SDK |

Il bundle con l'SDK pesa ~390 KB inline (lo tira dentro `zod`), e l'inline è
obbligatorio perché la CSP di default blocca ogni origin esterno. Nessun documento
dichiara un tetto alla dimensione di una resource `ui://` — quindi se la variante
grossa non rendesse, non sapremmo distinguere «i connettori custom non renderizzano»
da «quella resource era troppo grossa». La variante leggera scioglie l'ambiguità:

- **rende la grossa** → risposta pulita, sì;
- **rende solo la leggera** → sì ai connettori custom, e c'è un limite di dimensione
  da scoprire (fatto che entra nella spec);
- **nessuna delle due** → no, e il log dice quanto lontano si è arrivati.

## Cosa produce la prova

`esito.jsonl`, una riga per evento. Le righe che contano:

- `richiesta` con `rpc: "initialize"` — registra `clientInfo` e le `capabilities`
  dichiarate da Claude, incluso se annuncia l'estensione
  `io.modelcontextprotocol/ui`. È una prova **lato server**, indipendente da cosa
  si vede sullo schermo. Registra anche `percorso` e `ua`, così si vede se Claude
  sonda `/.well-known` su un server authless (i docs dicono che la discovery OAuth
  parte da un 401, che qui non arriva mai).
- `resource_letta` — Claude ha davvero chiesto la resource `ui://`: se questa c'è
  ma la card non si vede, il problema è il rendering, non il protocollo.
- `esito_dalla_card` — **la prova decisiva**. La card, appena connessa, rimanda al
  server il proprio contesto host: `platform` (`web` / `desktop` / **`mobile`**),
  `deviceCapabilities.touch`, `safeAreaInsets`, `hostInfo`, viewport, e lo
  `userAgent` del navigatore. Un record con `platform: "mobile"` è la risposta al
  ticket, in forma leggibile e non aneddotica. Arriva **da solo**, senza bisogno di
  toccare nulla; i bottoni servono a provare l'interattività e il fullscreen.

Quando hai finito, incolla `esito.jsonl` (o dimmi cosa hai visto) e il ticket si
chiude sui fatti raccolti.

## Igiene

Il server è authless e la URL del tunnel è pubblica finché il tunnel è su: chiudilo
quando hai finito. Non serve a nulla oltre questa verifica — `card.html`,
`card-min.html`, `esito.jsonl` e `node_modules/` sono ignorati da git.
