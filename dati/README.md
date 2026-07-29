# `dati/` — la pipeline che produce la tabella dei caselli

Qui sta tutto ciò che **genera un dato versionato**, e nulla che gira in produzione. Il servizio
legge una sola cosa a runtime — il feed delle chiusure — e una sola cosa dal repo:
`src/core/dati/tabella-caselli.json`. Quel file nasce da questi script.

Le misure e il ragionamento dietro ogni scelta stanno nelle note in `docs/ricerca/`; le decisioni
stanno in `docs/adr/` e nelle issue #13, #14, #16.

## Cosa c'è

| File                          | Cosa fa                                                                             |
| ----------------------------- | ----------------------------------------------------------------------------------- |
| `costruisci-tabella-caselli.py` | Costruisce la tabella (caselli, rami, gruppi, adiacenza) dai campioni ASPI.        |
| `scarica-osm.py`              | Scarica da Overpass le bbox in cui cercare gli innesti che ASPI non pubblica.        |
| `chiudi-archi-osm.py`         | Ricava da OSM gli archi di adiacenza residui, col cancello di validazione (ADR-0006).|
| `verifica-garanzie.py`        | Ricalcola le tre garanzie della tabella e stampa i numeri accanto a quelli attesi.   |
| `verifica-tratta.py`          | Prova end-to-end: risolve una tratta in segmenti e la incrocia con uno snapshot.     |
| `archi-osm.json`              | Output di `chiudi-archi-osm.py`, versionato: Overpass non è una dipendenza di build. |
| `campioni/`                   | Snapshot reali della fonte, datati. Sono l'**evidenza**, non dati inventati.         |

`campioni/previsioni-2026-07-28.json` non è solo un campione: è la **fixture dei test**
(`test/aiuti.ts`). Non rimuoverlo.

## Rigenerare la tabella

La chilometratura di `kpi/tdp` **non è statica**: generatore e tabella si rieseguono insieme, mai uno
solo. Tutti i comandi girano da `dati/`.

```sh
# 1. campioni freschi (la data va nel nome del file, sempre)
D=$(date +%F)
curl -s https://viabilita.autostrade.it/json/caselli.json          > campioni/caselli-$D.json
curl -s https://viabilita.autostrade.it/json/caselliStimaCode.json > campioni/caselliStimaCode-$D.json
curl -s https://viabilita.autostrade.it/json/previsioni.json       > campioni/previsioni-$D.json
curl -s https://viabilita.autostrade.it/json/kpi/tdp_2026_7.json   > campioni/topologia-tdp-2026_7-$D.json  # YYYY_M, senza zero

# 2. (solo se serve richiudere il grafo) innesti da OSM
python3 scarica-osm.py && python3 chiudi-archi-osm.py > archi-osm.json

# 3. la tabella, dentro src/
python3 costruisci-tabella-caselli.py $D > ../src/core/dati/tabella-caselli.json
(cd .. && pnpm lint --write)   # biome normalizza l'indentazione del JSON

# 4. riverificare, sempre: la tabella non si committa senza questi due output
python3 verifica-garanzie.py $D
python3 verifica-tratta.py
(cd .. && pnpm test)
```
