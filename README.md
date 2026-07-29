# Chiusure programmate A14

Un server MCP che risponde, da Claude sul telefono, a una domanda sola: **il mio viaggio in
autostrada è toccato da chiusure programmate per lavori?**

> «stasera vado a Cesena, problemi?»
>
> → *Sì, una, e riguarda proprio la fine del tuo viaggio: «Tratto Chiuso tra Forlì e Cesena Nord dalle
> ore 21:00 alle ore 05:00 dal giorno 28/07/2026 al giorno 30/07/2026 per lavori». Se parti entro le
> 20:30 passi; dopo, l'entrata consigliata verso Ancona è Cesena Nord.*

## Perché esiste

L'informazione è già pubblica sul sito di Autostrade per l'Italia. Il problema non è l'informazione:
è la **frizione**. Arrivarci costa ~60-90 secondi e 6-7 gesti attraverso una UI ostile, in un momento
— poco prima di partire — in cui nessuno ha voglia di spenderli. Il target è **~10 secondi in un'app
già aperta**, e ogni decisione del progetto è giudicata contro quel metro.

La conseguenza è l'idea portante: **non si costruisce un bot**. Il canale è un LLM che l'utente ha già
in tasca, e il progetto è solo l'adattatore ai dati. Niente API a pagamento, niente comprensione del
linguaggio da scrivere, niente frontend. **Costo di esercizio: zero** — sta nel free tier di
Cloudflare Workers, verificato con misure e non con la documentazione.

## Come funziona

```
Claude (iOS/Android)  ──MCP Streamable HTTP──▶  Worker  ──GET──▶  viabilita.autostrade.it
        │                                          │                  previsioni.json
        └── card interattiva (MCP-UI) ◀────────────┘
```

Un solo tool, tutti i parametri opzionali (omessi valgono la tratta abituale, Bologna → Cesena Nord).
A ogni domanda il Worker legge il feed ASPI, risolve la tratta in **segmenti** di autostrada, tiene le
chiusure che li toccano nel senso di marcia giusto, e restituisce dati strutturati più la card. La
prosa la scrive il modello, non il codice.

Quattro scelte che spiegano quasi tutto il resto:

- **`src/core/` è puro**: niente SDK MCP, niente API di piattaforma, un solo seam (il *lettore* del
  feed, passato come parametro). È il lint a impedirlo, non la buona volontà — così il codice che vale
  sopravvive a un cambio di canale.
- **Il feed si legge a ogni domanda**, senza snapshot e senza database: la fonte si rigenera ogni
  ~60 s, e uno snapshot sarebbe *più stantio*, non più fresco.
- **Sovra-riportare è accettabile, sotto-riportare no.** Nel dubbio il servizio segnala una chiusura
  in più, mai una in meno.
- **Se la lettura non è credibile, il tool fallisce e non restituisce nulla.** Tre sentinelle (età del
  `last-modified`, numero di eventi, ritardo di aggiornamento) decidono se la fonte è rotta; un
  errore MCP senza payload è l'unico modo per impedire al modello di rispondere a memoria.

L'endpoint è **authless**, di proposito: l'hostname è ad alta entropia, il dato è pubblico, e la
difesa è il piano di recupero (ruotare il nome) invece di un OAuth che romperebbe l'uso da mobile.

## Struttura

```
src/core/      la logica, pura e testabile: tratta, rilevanza, sentinelle, tempo
src/mcp/       schema, testi e prosa degli errori — la superficie verso il modello
src/guscio.ts  il guscio MCP: innesta core/ nel tool. Stateless
src/index.ts   il deployable: l'unico posto dove esiste `fetch`
src/ui/        la card MCP-UI (bundle generato da scripts/build-ui.mjs)
dati/          la pipeline che genera la tabella dei caselli + i campioni reali → dati/README.md
docs/adr/      le dieci decisioni architetturali, col loro perché
docs/ricerca/  le note di ricerca: misure osservate, non dedotte
CONTEXT.md     il vocabolario di dominio. Vale anche negli identificatori
```

Il **perché** di ogni scelta sta in `docs/adr/`, la **misura** che l'ha decisa nelle
[issue #1–#24](https://github.com/matteobadini/autostrade/issues?q=is%3Aissue+label%3Acharting): la
[mappa #24](https://github.com/matteobadini/autostrade/issues/24) è la issue padre del charting e la
[spec #23](https://github.com/matteobadini/autostrade/issues/23) il suo deliverable.

## Sviluppo

Servono Node, `pnpm` e un account Cloudflare. Python 3 solo per rigenerare la tabella dei caselli.

```sh
pnpm install
pnpm dev        # build della card + wrangler dev in locale
pnpm test       # unit + integrazione (Workers reali via workerd)
pnpm check      # build:ui + typecheck + lint + test — il cancello prima del deploy
pnpm deploy
```

Il nome del Worker e del sottodominio **non si rinominano**: sono inchiodati nel connettore già
registrato in Claude (ADR-0007).

## Dati e licenze

I dati sulle chiusure vengono da Autostrade per l'Italia (`viabilita.autostrade.it`, endpoint JSON
pubblici del sito) e non sono ridistribuiti da questo repo: gli snapshot in `dati/campioni/` sono
evidenza datata a supporto delle misure. Gli innesti in `dati/archi-osm.json` derivano da
OpenStreetMap (ODbL). Progetto personale, senza alcun rapporto con Autostrade per l'Italia.
