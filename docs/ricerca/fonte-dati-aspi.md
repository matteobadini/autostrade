# Cosa pubblica davvero Autostrade per l'Italia sui lavori programmati

Inventario delle fonti, verificato con richieste reali il **27/07/2026** (~21:00 CEST).
Risolve il ticket [02-cosa-pubblica-autostrade](https://github.com/matteobadini/autostrade/issues/2).

Campioni grezzi in [`campioni/`](../../dati/campioni/).

---

## Risposta in una riga

**Esiste un endpoint JSON pubblico, non autenticato, già strutturato, che copre tutta la rete ASPI e contiene le finestre orarie notturne esplose giorno per giorno.** Niente scraping, niente browser headless, niente API key.

```
GET https://viabilita.autostrade.it/json/previsioni.json
```

---

## 1. Dove vive l'informazione

Il percorso dalla pagina pubblica alla fonte macchina, per intero:

| Livello | Cosa è |
|---|---|
| `www.autostrade.it/it/previsioni` ("Chiusure previste") | Pagina Liferay, **zero dati server-side** |
| ↳ `<iframe src="https://viabilita.autostrade.it/it/viabilita/previsioni">` | SPA Angular servita da S3 |
| ↳ `https://viabilita.autostrade.it/json/previsioni.json` | **La fonte reale** |

La pagina `/it/infoviabilita/cantieri-previsti` ha la stessa struttura ma punta a `cantieri.json` (fonte diversa, vedi §5).

Le voci di menu utili nella navigazione ASPI: *Info Viabilità → Chiusure previste* (`/it/previsioni`) e *Info Viabilità → Cantieri previsti*.

### Come è stato trovato

La config dell'app è in chiaro in un chunk del bundle (`chunk-BZPLJKYX.js`), e il data layer costruisce l'URL come `` `${baseurl}${nome}.json` ``:

```js
var t={appUrl:"/", liferayURL:"https://www.autostrade.it/",
       baseurl:"https://viabilita.autostrade.it/json/",
       lambdaBaseUrl:"https://d27zlgkawwz6vy.cloudfront.net/sitoaspi-prod/",
       ordinanzeUrl:"https://api.autostrade.it/viabilita-prod/siv/BIV_prov/servlets/DBService",
       ...}
getJson(t,e,o){return this.getJsonUrl(a.baseurl+(o||""),t,e)}
getJsonUrl(t,e,o){return this.http.get(`${t}${e}.json`+(o?`?index=${Math.random()}`:""))}
```

Il componente delle chiusure chiama `super.getJson("previsioni",!0)` e legge `response.events`.

> **Nota di robustezza**: l'URL è stato ricavato dal bundle minificato, non da documentazione. Non è un contratto pubblico — vedi §7.

---

## 2. Come è servita

Verificato con richieste reali:

| Proprietà | Valore | Perché conta |
|---|---|---|
| Content-Type | `application/json` | Nessun parsing HTML |
| Dimensione | 1.06 MB, **80 KB gzipped** | Trascurabile |
| Autenticazione | **nessuna** | Niente segreti da gestire |
| User-Agent | non richiesto (200 anche senza) | Niente camuffamenti |
| `Access-Control-Allow-Origin` | `*` | Chiamabile anche da browser |
| HEAD | supportato, con `ETag` + `Last-Modified` | Check di freschezza a costo ~0 |
| Conditional GET | `If-None-Match` / `If-Modified-Since` → **304, 0 byte** | Snapshot aggiornabile gratis |
| Rate limiting | nessuno osservato (10 richieste consecutive, tutte 200, ~0.3 s) | Accesso a bassa frequenza tranquillo |
| Rigenerazione | **ogni 60 s esatti** | I dati sono di fatto live |

### Rigenerazione: `Last-Modified` e `ETag` dicono cose diverse

Campionato con `HEAD` ogni 30 s per 3 minuti:

```
last-modified: 19:17:36  etag: "c8e4121728..."  content-length: 1054379
last-modified: 19:17:36  etag: "c8e4121728..."  content-length: 1054379
last-modified: 19:18:36  etag: "b787bd1779..."  content-length: 1054322
last-modified: 19:18:36  etag: "b787bd1779..."  content-length: 1054322
last-modified: 19:19:36  etag: "b787bd1779..."  content-length: 1054322   <-- LM avanza, ETag no
last-modified: 19:19:36  etag: "b787bd1779..."  content-length: 1054322
```

`Last-Modified` avanza **ogni 60 secondi esatti anche quando il contenuto non cambia** (il file viene ricaricato comunque); l'`ETag` cambia solo quando i byte cambiano davvero. Quindi:

- **`Last-Modified` = segnale di *liveness*** — la pipeline ASPI sta girando. È la sentinella per il fallimento silenzioso.
- **`ETag` = segnale di *cambiamento*** — l'unico da usare per il conditional GET, altrimenti con `If-Modified-Since` si riscarica 1 MB ogni minuto senza motivo.

**Non serve un browser headless.** Questo elimina il vincolo più pesante sul ticket hosting: bastano decine di KB di runtime, non centinaia di MB di Chromium.

---

## 3. Finestra temporale e ricorrenze

Nello snapshot del 27/07/2026: **387 eventi**, orizzonte da *stasera* a **~12,4 giorni avanti** (ultimo `d_sto`: 09/08/2026 06:00). Il feed è forward-looking: il primo `d_sta` è oggi alle 20:00.

12 giorni bastano largamente per un utente che decide il giorno stesso.

### Il campo che conta: `indisponibilita[]`

**Questa è la trappola principale del modello dei dati.** `d_sta`/`d_sto` sono solo l'**inviluppo esterno**; le finestre reali stanno in `indisponibilita[]`, una per giorno:

```json
"d_sta": 1785175200000,          // lun 27/07 21:00
"d_sto": 1785294000000,          // mer 29/07 05:00
"indisponibilita": [
  {"giorno": 1, "d_ini": 1785175200000, "d_fin": 1785207600000},  // lun 21:00 -> mar 05:00
  {"giorno": 2, "d_ini": 1785261600000, "d_fin": 1785294000000}   // mar 21:00 -> mer 05:00
]
```

Leggere `d_sta`→`d_sto`come un intervallo continuo direbbe *"chiuso per 32 ore filate"* quando in realtà è **chiuso 21:00–05:00 per due notti**, e aperto tutto il giorno in mezzo. Un falso positivo che rende il servizio inutile.

Distribuzione delle finestre per evento: 1 finestra → 353 eventi, 2 → 18, 3 → 2, 4 → 14.
Tutte le date sono **epoch millisecondi, timezone locale italiana**.

Nota: la ricorrenza è espressa in due modi diversi a seconda dell'evento — a volte come più `indisponibilita` sullo stesso evento, a volte come **eventi separati** (Fano compare due volte, una per notte). Chi consuma il feed deve gestire entrambi.

---

## 4. Campi disponibili per ogni chiusura

Esempio reale (troncato) — evento A14:

```json
{
  "c_ele": "20260723_T03_SIV_P_00437_00001",
  "c_str": "A14", "c_ram": "A14", "t_des_str": "A14 BOLOGNA-TARANTO",
  "c_dir": "P", "t_des_dir_it": "Taranto",
  "n_km_ini": 93.6, "n_km_fin": 0.0, "kmrel": 12.0,
  "c_unv_pnt_pri": 59,  "locpri": "Cesena Nord",
  "c_unv_pnt_sec": 309, "locsec": "Forli`",
  "c_grp_tip": "C",
  "t_des_fra_it": "Tratto Chiuso",
  "t_des_fra_cau_it": "Lavori",
  "t_des_it": "Tratto Chiuso tra Forli' e Cesena Nord dalle ore 21:00 alle ore 05:00 dal giorno 28/07/2026 al giorno 30/07/2026 per lavori Entrata consigliata verso Ancona: Cesena...",
  "n_crd_lat": 44.19605, "n_crd_lon": 12.22323,
  "comunicato": {"tit": "...", "content": "...", "update": "2026-07-24 10:20:00"},
  "indisponibilita": [ ... ]
}
```

### Tassonomia della chiusura (`t_des_fra_it`)

Esattamente la distinzione che il ticket cercava, e viene gratis:

| Tipo | N. (rete) | `kmrel` |
|---|---|---|
| Tratto Chiuso | 131 | > 0 (lunghezza del tratto) |
| Entrata Chiusa | 87 | 0 |
| Area di Servizio Chiusa | 73 | 0 |
| Uscita Chiusa | 63 | 0 |
| Allacciamento Chiuso | 30 | 0 |
| Deviazione | 3 | 0 |

`kmrel` è popolato **se e solo se** il tipo è `Tratto Chiuso` (131/131). `c_grp_tip`: `C` = chiusura carreggiata/svincolo (314), `D` = area di servizio (73).

Causa (`t_des_fra_cau_it`): `Lavori` 362, `Tratto Chiuso` 23, `Ripristino incidente` 2. **Il feed è quasi interamente lavori programmati** — coerente con la premessa "solo lavori programmati" della mappa.

### Direzione

`c_dir` ∈ `P` (162) / `N` (171) / `B` (54). Sull'A14: **`P` = verso Taranto** (km crescenti), **`N` = verso Bologna**, `B` = entrambe.

**`c_dir` è l'unico campo affidabile per la direzione.** `t_des_dir_it` è testo libero e incoerente — sull'A14 assume 11 valori distinti per 3 direzioni: `Taranto`, `Ravenna`, `Ancona`, `Bologna`, `da Bari`, `da Ancona`, `da Ravenna`, `autostrada Milano-Napoli`, `autostrada Bologna-Taranto`, `Autostrada Bologna-Taranto`, `in entrambe le direzioni`. Inutilizzabile per filtrare.

⚠️ **Attenzione**: `cantieri.json` usa una codifica **diversa** (`c_dir` ∈ `D`/`S`, destra/sinistra, decodificata via una tabella `capotratte` embedded nel bundle). Le due codifiche non sono intercambiabili.

### Localizzazione

- `c_unv_pnt_pri` / `c_unv_pnt_sec` = codici casello (0 se assente); `locpri` / `locsec` = nomi.
- Per `Tratto Chiuso` l'estensione è `locpri` → `locsec`; per entrata/uscita solo `locpri`.
- `locsec` **manca del tutto in 13/387 eventi** — va trattato come opzionale.
- **`n_km_fin` è `0.0` in tutti i 387 eventi**: campo morto, non usarlo. L'estensione si ricava da `n_km_ini` + `kmrel`, o dalla coppia di caselli.
- `c_ram` distingue i rami: sull'A14 → `A14` (linea principale, 31 eventi), `D14` (diramazione per Ravenna, 6), `R14` (raccordo A1-A14 Casalecchio, 1). **Il km è progressivo sul ramo, non sulla strada**: confrontare km fra rami diversi è un errore (Bagnacavallo a "km 13.5" è su D14, non a 13 km da Bologna).

### Il testo è già pronto

`t_des_it` / `t_des_en` contengono **prosa in linguaggio naturale già formata**, e includono il consiglio di percorso alternativo ("*Entrata consigliata verso Ancona: Cesena...*"). `comunicato` porta il comunicato stampa integrale con titolo e data di aggiornamento.

Questo soddisfa già la premessa della mappa *"la risposta deve sempre citare il cantiere grezzo"*: `t_des_it` **è** la citazione grezza, verificabile a occhio, senza doverla comporre.

---

## 5. Copertura: la rete intera costa esattamente come una tratta

**Il file è unico e monolitico: non esiste un endpoint per tratta.** Filtrare l'A14 è un `filter()` lato client su un file già scaricato. Limitare il servizio a Bologna–Cesena non risparmierebbe nulla — la condizione "genericità solo se gratuita" del ticket 05 è **soddisfatta**.

Eventi per strada nello snapshot: A01 73, **A14 38**, A04 34, A26 31, A56 29, A07 26, A10 26, A13 24, A12 23, T06 20, A08 17, A09 14, A23 9, A16 7, A30 6, A11 5, altre 5.

`c_soc`: 6 = ASPI (357), 23 (29) e 29 (1) = concessionarie collegate. Tutti i 38 eventi A14 sono `c_soc: 6`.

### Altri dataset sullo stesso `baseurl`

Individuati dal bundle (tutti stessa forma, nessuna auth):

| File | Contenuto | Rilevanza |
|---|---|---|
| **`previsioni.json`** | **Chiusure programmate, 387 eventi, ~12 gg** | **LA fonte** |
| `cantieri.json` | 66 cantieri ad **alto impatto**: restringimenti di corsia di lunga durata ("Flesso a 2 Corsie", "Corsia Unica"), con `fasceOrarie` = code previste per giorno su ~90 gg | Non sono chiusure. Utile solo se si volesse dire "qui c'è un restringimento permanente" |
| `cantieri_imm.json` | 378 cantieri attivi/imminenti, stessa forma | Idem |
| `caselliStimaCode.json` | **1175 caselli**: `c_unv_pnt`, nome, tipo, coordinate | Directory per risolvere i codici |
| **`caselli.json`** ⚠️ | **641 stazioni con `c_str`, `c_ram` e `n_prg_km` popolati al 100%** — la posizione ufficiale di ogni casello | **Trovato dal ticket 05, non da questa ricerca.** Risolve «l'unico buco» qui sotto. Vedi l'errata |
| `sintesi.json`, `sintesi3.json`, `tendenza.json`, `meteo.json`, `altoImpatto.json`, `divieti.json`, `divietiSorpasso.json`, `autotrasporto.json`, `adps.json`, `tariffe.json`, `conforto.json`, `ultimiMonitoraggi.json` | traffico realtime, meteo, divieti, tariffe… | Fuori scope |

L'orizzonte di 90 giorni visibile nella UI *Cantieri previsti* riguarda le **fasce di coda previste sui cantieri ad alto impatto**, non le chiusure. Per le chiusure l'orizzonte resta ~12 giorni.

### Ordinamento dei caselli: l'unico buco

> **⚠️ ERRATA — 27/07/2026, dal ticket 05.** Questa sottosezione è **superata**: il buco non esiste. Esiste un sesto endpoint sullo stesso `baseurl` che questa ricerca non aveva enumerato — **`caselli.json`** (707 789 byte, HTTP 200, nessuna auth, verificato con `curl`). Contiene **641 stazioni, tutte con `c_str`, `c_ram`, `n_prg_km`, `n_prg_ram`** e un flag `aspi: S/N`. Campione: [`dati/campioni/caselli-2026-07-27.json`](../../dati/campioni/caselli-2026-07-27.json).
>
> Le tre vie elencate sotto — filtro per `n_km_ini`, derivazione dai feed cantieri, fissaggio a mano — **non servono più** per la posizione dei caselli: `1021` Borgo Panigale = A14 km 4.8, `297` San Lazzaro = A14 km 22.2, `59` Cesena Nord = A14 km 93.6, `345` Arcoveggio = **A13 km 0.6**. `a14-ordine-caselli-derivato.json` resta come reperto, non come sorgente.
>
> **Il buco che resta, più stretto:** `caselli.json` è un'anagrafica di *stazioni di esazione*, non di *nodi di rete*. Contiene solo 4 record con "Allacciamento" nel nome, e **43 dei 185 caselli referenziati da `previsioni.json` non vi compaiono** — fra cui `296` (Allacciamento A13/A14) e `605` (Allacciamento A16/A14). L'adiacenza fra rami va ancora ricavata dai `locpri`/`locsec` degli eventi.
>
> Il paragrafo **«Nomi ambigui, codici no»** in coda resta valido e importante.

`caselliStimaCode.json` dà nome + coordinate + tipo per ogni casello, ma **non la strada né il km**. Per rispondere a *"la chiusura cade tra Bologna e Cesena?"* serve un ordinamento dei caselli lungo l'A14, e non c'è un campo che lo dia.

Tre vie, in ordine di solidità:

1. **Filtrare per `n_km_ini` sugli eventi** (dentro `c_ram: "A14"`). Non serve nessun ordinamento di caselli: Bologna ≈ km 0, Cesena Nord ≈ km 94, quindi `0 ≤ n_km_ini ≤ 100`. **È la via più semplice e usa solo campi del feed stesso.**
2. **Derivare l'ordinamento** dalle coppie `(c_unv_pnt_ini, n_prg_km_ini)` presenti in `cantieri.json` / `cantieri_imm.json`: 57 caselli A14 con km approssimato → [`dati/campioni/a14-ordine-caselli-derivato.json`](../../dati/campioni/a14-ordine-caselli-derivato.json). L'**ordine** è affidabile, il **km** no (sono estremi di cantiere, non posizioni di casello: intervalli larghi e sovrapposti).
3. **Fissare a mano** i due caselli dell'utente. Costa 2 righe e non si rompe mai.

**Nomi ambigui, codici no.** Il codice `c_unv_pnt` è l'identità; i nomi vanno trattati come etichette:
- `367` è `"Ravenna"` in `previsioni.json` ma `"Fornace Zarattini"` nella directory caselli;
- `"Bologna Borgo Panigale"` esiste due volte (`1021` tipo `SC`, `37` tipo `SL`);
- `"Cesena Nord"` (`59`) e `"Cesena"` (`311`) sono **caselli distinti** — quello dell'utente va disambiguato esplicitamente.

---

## 6. Fonti alternative: nessuna è migliore

| Fonte | Verdetto |
|---|---|
| **CCISS** (Ministero) | ASPI alimenta CCISS via DATEX II, ma l'accesso ai dati passa da **SSO/registrazione** (`cciss.it/SSO/SSOLogin/...`). Canale B2B, non un feed aperto. Costo di attivazione ≠ zero. |
| **DATEX II** (profilo DATEX Italia, EN 16157, XML v2.3) | Standard reale, ASPI è un nodo censito. Ma è **scambio fra centri di controllo del traffico**, per accordo, non pubblicazione aperta. Se anche si ottenesse: XML pesante da parsare per zero informazione in più. |
| **MIT — OpenCantieri / opendata** | Riguarda l'**avanzamento delle opere pubbliche** (indicatori per settore, lotto, regione). Non chiusure notturne programmate. Granularità sbagliata. |
| **Ordinanze ASPI** (`api.autostrade.it/.../DBService`, tipi `CAN`/`CHI`) | Gli atti amministrativi ufficiali, con PDF scaricabili. Autorevoli e con orizzonte più lungo, ma sono **documenti**, non dati: servirebbe estrarre da PDF. Il contrario di quello che serve. |

`previsioni.json` è già la forma più strutturata in cui l'informazione esiste pubblicamente. **Una fonte ufficiale strutturata batterebbe qualunque scraping — e qui la fonte ufficiale strutturata *è* quella che l'app di ASPI stessa consuma.**

---

## 7. Vincoli d'uso e robustezza

### Legittimità

- `www.autostrade.it/robots.txt`: un solo `Disallow`, `/static/procurement/`. Nessuna restrizione sui percorsi di viabilità.
- `viabilita.autostrade.it`: **nessun `robots.txt`** (404 da S3) → nessuna direttiva da rispettare.
- Nessun rate limiting osservato; `Access-Control-Allow-Origin: *` indica una risorsa pensata per consumo pubblico da client arbitrari.
- L'informazione è **pubblica per obbligo di servizio**, e l'accesso previsto è ~1 richiesta al giorno o su domanda: due ordini di grandezza sotto il traffico della pagina web.

Non ho trovato pagina di note legali con divieto esplicito di riuso automatizzato. **Non è un via libera formale**: resta uso personale a bassissima frequenza, non ridistribuzione.

### Quanto è probabile che si rompa

| Rischio | Probabilità | Note |
|---|---|---|
| L'URL cambia | **media** | Non è API pubblica documentata: è un dettaglio implementativo del sito. Un redesign del frontend può spostarlo. Il pattern `baseurl + nome + .json` è però stabile e re-derivabile in ~10 minuti rifacendo §1 |
| I nomi dei campi cambiano | bassa | Nomenclatura legacy (`c_unv_pnt`, `t_des_fra_it`, `n_prg_km_ini`) chiaramente ereditata da un sistema mainframe interno. Roba che non si rinomina |
| La semantica cambia | bassa | Come sopra |
| Il feed si svuota / arriva troncato | **è il rischio vero** | Zero eventi è sintatticamente valido e produce un "nessuna chiusura prevista" **falso**. È esattamente il *Fallimento silenzioso* già in `## Not yet specified` sulla mappa |

Due sentinelle facili, che il feed regala:
- **`Last-Modified`**: avanza ogni 60 s esatti a prescindere dal contenuto (§2). Un `Last-Modified` vecchio di ore ⇒ pipeline ASPI ferma ⇒ non rispondere "nessuna chiusura". È una sentinella particolarmente pulita proprio perché è indipendente dai dati.
- **Conteggio totale**: 387 eventi di rete è il regime normale. Un totale a 0, o un crollo di ordine di grandezza, è un allarme — indipendente dal filtro A14.

Entrambe si leggono con una `HEAD` da ~0 byte.

---

## 8. Verifica end-to-end sul caso reale

Filtro applicato allo snapshot: `c_ram == "A14"` ∧ `0 ≤ n_km_ini ≤ 100` ∧ `c_dir ∈ {P, B}` — cioè linea principale, Bologna→Cesena, direzione Taranto.

**7 chiusure**, riprodotte dal campione salvato:

| Quando (finestre reali) | Cosa | Dove |
|---|---|---|
| lun 27/07 21:00–05:00, mar 28/07 21:00–05:00 | Uscita Chiusa | Bologna Borgo Panigale (km 4.8) |
| mar 28/07 20:30–05:30 | Area di Servizio Chiusa | Bevano Ovest (km 89.5) |
| mar 28/07 21:00–05:00 | Area di Servizio Chiusa | Sillaro Ovest (km 37.4) |
| mar 28/07 21:00–05:00, mer 29/07 21:00–05:00 | **Tratto Chiuso** (12 km) | Cesena Nord ↔ Forlì (km 93.6) |
| mer 29/07 21:00–05:00 | **Tratto Chiuso** (9.6 km) | Allacciamento A14/A13 ↔ Bologna Borgo Panigale (km 14.4) |
| mer 29/07 21:00–05:00 | Uscita Chiusa | Bologna San Lazzaro (km 22.2) |
| gio 30/07 20:00–05:00 | Area di Servizio Chiusa | La Pioppa Ovest (km 2.3) |

Una `GET`, un `filter`, un'espansione di `indisponibilita[]`. **Nessuna assunzione non verificata rimasta sul lato fonte dati.**

---

## 9. Cosa questo fissa per i ticket a valle

- **04 — modello della chiusura** — la tassonomia (tratto/entrata/uscita/allacciamento/area di servizio) e i campi arrivano gratis dalla fonte, non vanno inventati. Da normalizzare: `c_dir` → direzione, `indisponibilita[]` → finestre concrete, `c_unv_pnt` → identità del casello. Da ignorare: `n_km_fin`, `t_des_dir_it`.
- **05 — copertura geografica** — un solo file per tutta la rete: coprire tutta l'A14 (o tutta la rete) è **letteralmente gratis**. La condizione della premessa è soddisfatta.
- **06 — hosting** — **nessun browser headless**: una `GET` + `filter` su 80 KB gzipped. Praticamente ogni free tier basta. Il vincolo residuo viene dal canale (ticket 01/03), non dalla fonte.
- **07 — freschezza** — la fonte si rigenera ~ogni minuto, risponde in ~0.3 s, e supporta conditional GET (304, 0 byte). Sia il fetch-on-demand sia lo snapshot periodico sono praticabili; lo snapshot costa quasi nulla grazie all'`ETag`.
- **08 — forma della risposta** — `t_des_it` è già prosa italiana con consiglio di casello alternativo, e `comunicato` è il comunicato stampa integrale. La citazione grezza richiesta dalle premesse esiste già come campo: non va composta.
- **Fallimento silenzioso** (fog) — ora ha due sentinelle concrete: `Last-Modified` stantio e conteggio eventi anomalo.
- **Autenticazione** (fog) — la fonte non ne richiede: il tema resta solo sulla superficie pubblica del *nostro* servizio.

## 10. Riproducibilità

```bash
# la fonte
curl -s https://viabilita.autostrade.it/json/previsioni.json | jq '.events | length'

# check di freschezza a costo zero
curl -sI https://viabilita.autostrade.it/json/previsioni.json | grep -i last-modified

# le chiusure A14 Bologna->Cesena, direzione Taranto
curl -s https://viabilita.autostrade.it/json/previsioni.json \
  | jq '.events[] | select(.c_ram=="A14" and .n_km_ini<=100 and (.c_dir=="P" or .c_dir=="B"))
        | {tipo:.t_des_fra_it, km:.n_km_ini, da:.locpri, a:.locsec, testo:.t_des_it}'
```

Se l'URL sparisce, si ri-deriva: `GET www.autostrade.it/it/previsioni` → leggi `src` dell'`<iframe>` → scarica la SPA → cerca `baseurl` nei chunk → `${baseurl}previsioni.json`.
