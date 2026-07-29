# Deploy di prova su Cloudflare Workers: misure

Asset del ticket [18](https://github.com/matteobadini/autostrade/issues/18). Tutto ciò che segue è **osservato**, non dedotto,
sul banco [`prova-stack/`](https://github.com/matteobadini/autostrade/blob/7fff830c63d1ea63a975d609627bddd891a77668/.scratch/chiusure-a14/assets/prova-stack/) senza modificarne una riga.

## 0. Come è stato deployato senza account

`wrangler deploy --temporary` crea un **account temporaneo** senza carta, senza login e senza browser
(risolve un proof-of-work e stampa una claim URL valida 60 minuti). Account usato: `Sly Cow`,
sottodominio `sly-cow-53d.workers.dev`. **Non è stato reclamato** — nessuno stato permanente,
nessun nome bruciato in Claude — e i due Worker sono stati **cancellati** a fine misura
(`wrangler delete --temporary`, endpoint verificato 404 dopo).

Conseguenza da tenere a mente leggendo il resto: il **piano** di quell'account non è ispezionabile,
quindi ogni misura che dipende dal piano (§3) resta non conclusiva.

Contesto: wrangler **4.114.0**, `compatibility_date` **2026-07-01**, colo **MXP**, client in Italia,
bundle **1263,43 KiB / 209,26 KiB gzipped** (identico al dry-run del [12](https://github.com/matteobadini/autostrade/issues/12)).

## 1. Startup: il cancello passa

`wrangler deploy` misura e **applica** lato server il limite di startup (1 s per la valutazione del
global scope; a sforare, rifiuta il deploy con `Script startup exceeded CPU time limit`, errore 10021).

| deploy | Worker Startup Time |
| --- | --- |
| 1 (`prova-stack-a14`) | **57 ms** |
| 2 (`prova-stack-a14-ctrl`, gemello di controllo) | **61 ms** |
| 3 (ridiploy per isolate freddo) | **48 ms** |

Tre deploy su tre accettati, ~50-60 ms contro 1 s: **SDK MCP ufficiale + `ext-apps` + `zod` non
sfiorano il limite di startup.** È il modo di fallimento che avrebbe reso inutilizzabile la
decisione 1 del [12](https://github.com/matteobadini/autostrade/issues/12), e non si verifica.

## 2. Il guscio funziona sull'edge vero, non solo su Miniflare

| richiesta | esito |
| --- | --- |
| `GET /` | **404** (il nostro, non Cloudflare) |
| `GET /.well-known/oauth-authorization-server` | **404 pulito** |
| `GET /.well-known/oauth-protected-resource` | **404 pulito** |
| `POST /mcp` `initialize` | **200**, `content-type: text/event-stream` |
| `POST /mcp` `tools/list` | tool `chiusure_sul_percorso`, `_meta.ui.resourceUri` **in entrambe le forme**, `execution.taskSupport: "forbidden"` |
| `POST /mcp` `tools/call` | payload da `core/`, `occorrenze[]` con `t_des_it` |

Il 404 su `/.well-known` è il requisito che il [10](https://github.com/matteobadini/autostrade/issues/10) ha imposto
osservando le tre GET incondizionate di Claude: qui è confermato **in produzione**, dove finora era
solo su `wrangler dev`. Nessun flag, nessun binding, `nodejs_compat` assente.

Latenza Italia→MXP, misurata con `curl` (rete inclusa, non CPU): **0,078-0,090 s** a caldo,
**0,17-0,24 s** sulla prima richiesta. Sta dentro il budget dei ~4 s del
[15](https://github.com/matteobadini/autostrade/issues/15) con tre ordini di grandezza di margine: la risposta è
dominata dal modello, non da noi.

## 3. CPU per invocazione: il numero che smentisce il 12

Letta con `wrangler tail --temporary --format json`, 33 invocazioni,
grezzo in [`dati/campioni/deploy-cpu-tail-2026-07-28.jsonl`](../../dati/campioni/deploy-cpu-tail-2026-07-28.jsonl),
rianalizzabile con [`analizza-tail-cpu.mjs`](https://github.com/matteobadini/autostrade/blob/7fff830c63d1ea63a975d609627bddd891a77668/.scratch/chiusure-a14/assets/analizza-tail-cpu.mjs).

```
cpu ms: min 1  p50 3  p90 4-5  max 18
istogramma {1:1, 2:11, 3:15, 4:2, 5:1, 10:1, 15:1, 18:1}
outcome: ok × 33   executionModel: stateless
```

A regime **2-3 ms**, cioè meglio dell'≤ 1 ms + 5 ms locale del 12 nel caso caldo. Ma tre invocazioni
su 33 escono a **10, 15 e 18 ms**, e quella da 18 ms **non è un caso fortunato**: è la **prima
richiesta dopo un deploy di versione nuova**, cioè un isolate garantito freddo, cercato di proposito.

Quindi, contro il **tetto Free di 10 ms di CPU per richiesta**:

- il caso caldo ha ~3× di margine;
- il **caso freddo sta 1,5-1,8× sopra il tetto**, con il solo guscio, prima di aggiungere gli ~1,2 ms
  di parse + filtro misurati dal [06](https://github.com/matteobadini/autostrade/issues/6) sul campione reale.

I 33 eventi sono **tutti `ok`**: nessun Error 1102 (`Worker exceeded resource limits`), nemmeno a
18 ms. Due spiegazioni possibili e **non distinguibili da qui**: (a) i docs dichiarano che «each
isolate has some built-in flexibility to allow for cases where your Worker **infrequently** runs over
the configured limit»; (b) l'account temporaneo potrebbe non essere su piano Free.

La trappola che questo apre è specifica del nostro profilo d'uso e va scritta perché è
controintuitiva: **a 1-2 invocazioni a settimana ogni invocazione è fredda.** L'eccezione
«infrequently over the limit» descrive un Worker che sfora di rado; il nostro sforerebbe *sempre*,
perché non ha mai un isolate caldo da riusare. Il margine del 12 («~1,5× a freddo») era ottimista
perché misurato in locale, dove lo startup costa 5 ms invece di ~15.

**Non è una smentita del [06](https://github.com/matteobadini/autostrade/issues/6), è un rischio non chiuso**: serve
una prova sull'account reale che osservi se 1102 scatta. Ticket [19](https://github.com/matteobadini/autostrade/issues/19).

## 4. `preview_urls: false`: test costruito, e inconcludente per costruzione

Il [09](https://github.com/matteobadini/autostrade/issues/9) ha reso portante la disattivazione delle preview
URL (entropia quasi nulla per alias), e il ticket 18 chiedeva di verificare **l'effetto**, non la
sintassi. Il test è stato costruito come coppia trattamento/controllo — un secondo Worker gemello con
`preview_urls: true` — perché un solo 404 non distingue «disattivate» da «non esistono qui».

Formato sondato, confermato dai docs: `<VERSION_PREFIX>-<WORKER_NAME>.<SUBDOMAIN>.workers.dev`.

| Worker | `preview_urls` | URL versionata | esito |
| --- | --- | --- | --- |
| `prova-stack-a14` | `false` | `ca69ba18-…` | **1042** (nessun Worker per l'hostname) |
| `prova-stack-a14-ctrl` | `true` | `cfcced8e-…` | **1042** — identico |

Il controllo **non rende**: sull'account temporaneo le preview URL non sono provviste in nessuno dei
due casi, quindi il test ha **zero potere discriminante** e la verifica va rifatta sull'account reale.
Utile comunque il dato di scarto: la URL principale del gemello risponde (404 *nostro*), quindi il
1042 riguarda l'hostname di preview e non il Worker. Dai docs: «Disabling Preview URLs will disable
routing to both versioned and aliased preview URLs», e `preview_urls = workers_dev` è il **default**
se omesso — cioè il `false` esplicito del banco è necessario, non decorativo.

## 5. Cosa non è stato osservato

- **URL definitiva** del Worker sull'account monouso, e `preview_urls` verificato lì (§4).
- **Prima invocazione a freddo dal telefono**, dentro Claude: qui il cold path è stato misurato con
  `curl` e `tail`, non attraverso il canale reale.
- **Se 1102 scatta sul piano Free** a isolate freddo (§3) — la sola misura che può riaprire il 06.

Tutte e tre richiedono un login Cloudflare e l'iPhone: sono il ticket
[19](https://github.com/matteobadini/autostrade/issues/19).
