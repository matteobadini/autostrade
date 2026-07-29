#!/usr/bin/env python3
"""Costruisce tabella-caselli.json dai campioni ASPI.

Risolve il ticket 13; rigenerato dal ticket 16 con l'adiacenza fra rami.
Riproducibile: rigenerare i campioni con

    curl -s https://viabilita.autostrade.it/json/caselli.json         > campioni/caselli-YYYY-MM-DD.json
    curl -s https://viabilita.autostrade.it/json/caselliStimaCode.json > campioni/caselliStimaCode-YYYY-MM-DD.json
    curl -s https://viabilita.autostrade.it/json/previsioni.json      > campioni/previsioni-YYYY-MM-DD.json
    curl -s https://viabilita.autostrade.it/json/kpi/tdp_2026_7.json  > campioni/topologia-tdp-2026_7-YYYY-MM-DD.json

L'adiacenza ha tre fonti, in ordine di autorita':

    kpi_tdp   gli archi elementari di ASPI, con la progressiva *ufficiale* di
              entrambi gli estremi. 71 allacciamenti su 472 nodi e 59 rami.
    osm       gli innesti che kpi_tdp non copre, chilometrati per ancoraggio ai
              caselli ASPI e filtrati dal cancello di validazione
              (chiudi-archi-osm.py; assente => si salta e l'adiacenza resta ignota).
    feed      residuo storico: nodi che nello snapshot delle chiusure compaiono
              su due rami. Tenuto perche' aggiunge archi che kpi_tdp non ha.

Uso:  python3 costruisci-tabella-caselli.py 2026-07-27 > ../src/core/dati/tabella-caselli.json
      (poi `pnpm lint --write` dalla radice: biome normalizza l'indentazione)
"""
import json, os, sys, collections, itertools, re, unicodedata

DATA = sys.argv[1] if len(sys.argv) > 1 else "2026-07-27"
BASE = f"campioni/{{}}-{DATA}.json"
TOPOLOGIA = "campioni/topologia-tdp-2026_7-2026-07-28.json"
ARCHI_OSM = "archi-osm.json"


def carica(nome, chiave="results"):
    d = json.load(open(BASE.format(nome)))
    return d[chiave] if isinstance(d, dict) and chiave in d else d


caselli_raw = carica("caselli")
stima_raw = carica("caselliStimaCode")
eventi = carica("previsioni", "events")

directory = {r["c_unv_pnt"]: r for r in stima_raw}          # nomi canonici + tipo di nodo


def norm(s):
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


# ---------------------------------------------------------------- 1. i caselli
# Un codice puo comparire piu volte nell'anagrafica quando il nodo sta su piu
# rami (2820 Rosignano: A12/R69 km 2.5 e SS1/SS1 km 287.1). Non e un duplicato
# da scartare: e un'adiacenza che l'anagrafica dichiara. Da qui "posizioni[]".
caselli = {}
for c in caselli_raw:
    cod = c["c_unv_pnt"]
    geo = c.get("entrata") or c.get("uscita") or {}
    pos = {"strada": c["c_str"], "ramo": c["c_ram"], "km": c["n_prg_km"], "da": "anagrafica"}
    if cod in caselli:
        caselli[cod]["posizioni"].append(pos)
        continue
    caselli[cod] = {
        "codice": cod,
        "nome": c["description"],
        "nome_norm": norm(c["description"]),
        "strada": c["c_str"],
        "ramo": c["c_ram"],
        "km": c["n_prg_km"],
        "posizioni": [pos],
        "tipo_nodo": directory.get(cod, {}).get("c_tip_pnt") or geo.get("type"),
        "aspi": c.get("aspi") == "S",
        "lat": geo.get("lat"),
        "lon": geo.get("lon"),
        "posizione_da": "anagrafica",      # caselli.json, campo n_prg_km
    }

# ------------------------------------- 2. i referenziati assenti dall'anagrafica
# posizione ricavata dagli eventi in cui il codice compare come PRI:
# (c_str, c_ram, n_km_ini) e' la posizione del casello primario (verificato:
# mediana della differenza contro n_prg_km = 0.0 su 232 confronti).
riferiti = collections.defaultdict(lambda: {"pos": collections.Counter(), "nomi": collections.Counter()})
for e in eventi:
    for kcod, knome in (("c_unv_pnt_pri", "locpri"), ("c_unv_pnt_sec", "locsec")):
        cod = e.get(kcod)
        if not cod:
            continue
        r = riferiti[cod]
        if e.get(knome):
            r["nomi"][e[knome]] += 1
        if kcod == "c_unv_pnt_pri":
            r["pos"][(e.get("c_str"), e.get("c_ram"), round(e.get("n_km_ini", 0.0), 2))] += 1

# Ripiego per i codici che compaiono solo come SEC: l'altro estremo del tratto
# chiuso, con il verso preso da c_dir secondo la regola verificata
# (c_dir=P => kmrel scende dal n_km_ini; c_dir=N => sale).
for e in eventi:
    cod = e.get("c_unv_pnt_sec")
    if not cod or cod in caselli or riferiti[cod]["pos"] or e["t_des_fra_it"] != "Tratto Chiuso":
        continue
    km = e["n_km_ini"] - e["kmrel"] if e["c_dir"] == "P" else e["n_km_ini"] + e["kmrel"]
    riferiti[cod]["pos_sec"] = (e.get("c_str"), e.get("c_ram"), round(km, 2))

for cod, r in riferiti.items():
    if cod in caselli:
        continue
    d = directory.get(cod, {})
    coords = d.get("coords") or []
    voce = {
        "codice": cod,
        "nome": d.get("t_des") or (r["nomi"].most_common(1)[0][0] if r["nomi"] else None),
        "strada": None, "ramo": None, "km": None,
        "tipo_nodo": d.get("c_tip_pnt"),
        "aspi": None,
        "lat": coords[0][0] if coords else None,
        "lon": coords[0][1] if coords else None,
        "posizione_da": "assente",
    }
    voce["nome_norm"] = norm(voce["nome"])
    if r["pos"]:
        (s, ra, km), _ = r["pos"].most_common(1)[0]
        voce.update(strada=s, ramo=ra, km=km, posizione_da="eventi_pri")
    elif r.get("pos_sec"):
        s, ra, km = r["pos_sec"]
        voce.update(strada=s, ramo=ra, km=km, posizione_da="eventi_sec")
    voce["posizioni"] = ([{"strada": voce["strada"], "ramo": voce["ramo"], "km": voce["km"],
                           "da": voce["posizione_da"]}] if voce["strada"] else [])
    voce["etichette_feed"] = sorted(r["nomi"])
    caselli[cod] = voce

# ------------------------------------------------------------------- 3. i rami
# Il km cresce dal primo al secondo toponimo di t_des_str (verificato sui 42
# rami con >=3 caselli: nessuna eccezione). c_dir P = km crescenti.
rami = {}
for c in caselli_raw:
    k = f"{c['c_str']}/{c['c_ram']}"
    r = rami.setdefault(k, {"strada": c["c_str"], "ramo": c["c_ram"],
                            "descrizione": c["t_des_ram"], "descrizione_strada": c["t_des_str"],
                            "km_min": None, "km_max": None, "n_caselli": 0})
    r["n_caselli"] += 1
    km = c["n_prg_km"]
    r["km_min"] = km if r["km_min"] is None else min(r["km_min"], km)
    r["km_max"] = km if r["km_max"] is None else max(r["km_max"], km)
for r in rami.values():
    capi = re.split(r"\s*-\s*", re.sub(r"^[AT]\d+[A-Z]*\s+", "", r["descrizione_strada"] or "").strip())
    r["verso_km_crescente"] = f"{capi[0].title()} -> {capi[-1].title()}" if len(capi) > 1 else None
    r["verso_verificato"] = r["n_caselli"] >= 3

# strade e rami che compaiono negli eventi: il perimetro si legge da qui, non dal flag aspi
nel_feed_strade = sorted({e.get("c_str") for e in eventi if e.get("c_str")})
nel_feed_rami = sorted({f"{e.get('c_str')}/{e.get('c_ram')}" for e in eventi if e.get("c_str")})
# rami su cui il feed pubblica chiusure ma di cui l'anagrafica non ha nessun
# casello: esistono (A01/F03, A01/R43, A04/R03, S16/S16, SS9/SS9) e vanno
# dichiarati, perche su di essi non si puo risolvere nessuna tratta.
for k in nel_feed_rami:
    if k not in rami:
        s, ra = k.split("/")
        des = next((e.get("t_des_str") for e in eventi if e.get("c_str") == s and e.get("c_ram") == ra), None)
        rami[k] = {"strada": s, "ramo": ra, "descrizione": None, "descrizione_strada": des,
                   "km_min": None, "km_max": None, "n_caselli": 0,
                   "verso_km_crescente": None, "verso_verificato": False}
for k, r in rami.items():
    r["nel_feed_snapshot"] = k in nel_feed_rami

# ------------------------------------------------- 4. adiacenza fra rami (nodi)
posizioni = collections.defaultdict(set)
for cod, v in caselli.items():
    for p in v.get("posizioni") or []:
        posizioni[cod].add((p["strada"], p["ramo"], p["km"]))
for e in eventi:
    cod = e.get("c_unv_pnt_pri")
    if cod:
        posizioni[cod].add((e.get("c_str"), e.get("c_ram"), round(e.get("n_km_ini", 0.0), 2)))

adiacenze, nodi_multi = [], []
for cod, pos in sorted(posizioni.items()):
    rami_del_nodo = sorted({(s, r) for s, r, _ in pos})
    if len(rami_del_nodo) < 2:
        continue
    innesti = [{"ramo": f"{s}/{r}", "km": min(k for ss, rr, k in pos if (ss, rr) == (s, r))}
               for s, r in rami_del_nodo]
    nodi_multi.append({"codice": cod, "nome": caselli.get(cod, {}).get("nome"),
                       "innesti": innesti, "da_fonte": "feed"})
    for i in range(len(innesti)):
        for j in range(i + 1, len(innesti)):
            adiacenze.append({"nodo": cod, "da": innesti[i], "a": innesti[j], "da_fonte": "feed"})

# --- 4a. l'adiacenza ufficiale: gli archi elementari di kpi/tdp
# Ogni record e un arco elementare con la progressiva di *entrambi* gli estremi,
# quindi un nodo che compare su due rami porta il km ufficiale su ciascuno: la
# chilometratura non va ne interpolata ne stimata. File statico, versionato nel
# repo e non letto a runtime (ticket 16).
topologia = json.load(open(TOPOLOGIA))
pos_tdp = collections.defaultdict(set)
for a in topologia:
    k = (a["c_str"], a["c_ram"])
    pos_tdp[a["c_unv_pnt_da"]].add((*k, round(a["n_prg_km_ini"], 2)))
    pos_tdp[a["c_unv_pnt_a"]].add((*k, round(a["n_prg_km_fin"], 2)))
for cod, pos in sorted(pos_tdp.items()):
    rami_del_nodo = sorted({(s, r) for s, r, _ in pos})
    if len(rami_del_nodo) < 2:
        continue
    innesti = [{"ramo": f"{s}/{r}", "km": min(k for ss, rr, k in pos if (ss, rr) == (s, r))}
               for s, r in rami_del_nodo]
    nodi_multi.append({"codice": cod, "nome": caselli.get(cod, {}).get("nome"),
                       "innesti": innesti, "da_fonte": "kpi_tdp"})
    for i, j in itertools.combinations(range(len(innesti)), 2):
        adiacenze.append({"nodo": cod, "da": innesti[i], "a": innesti[j], "da_fonte": "kpi_tdp"})

# --- 4b. gli innesti chiusi via OSM, se lo script li ha prodotti
osm = json.load(open(ARCHI_OSM)) if os.path.exists(ARCHI_OSM) else {"archi": []}
for a in osm["archi"]:
    adiacenze.append({"nodo": None, "da": a["da"], "a": a["a"], "da_fonte": "osm",
                      "dispersione_km": a["dispersione"], "punto": a["punto"]})

# --- 4c. dedup: lo stesso paio di rami puo arrivare da piu fonti.
# Vince la fonte piu autorevole, perche kpi_tdp porta il km ufficiale mentre osm
# lo stima e il feed lo deduce.
RANGO = {"kpi_tdp": 0, "feed": 1, "osm": 2}
migliore = {}
for a in adiacenze:
    k = tuple(sorted((a["da"]["ramo"], a["a"]["ramo"])))
    if k not in migliore or RANGO[a["da_fonte"]] < RANGO[migliore[k]["da_fonte"]]:
        migliore[k] = a
adiacenze = sorted(migliore.values(), key=lambda a: (a["da"]["ramo"], a["a"]["ramo"]))

# candidati allacciamento non ancora risolti in un arco
risolti = {n["codice"] for n in nodi_multi}
candidati = [{"codice": r["c_unv_pnt"], "nome": r["t_des"], "tipo_nodo": r["c_tip_pnt"]}
             for r in stima_raw
             if r.get("c_tip_pnt") in ("NA", "NS", "NC")
             and r["c_unv_pnt"] not in risolti]

# --- 4d. copertura misurata: quante coppie ordinate di caselli sono risolvibili
# in segmenti. Registrata come numero perche il confine sia ispezionabile e non
# implicito (ticket 16); il perimetro e le strade presenti nel feed, non il flag aspi.
rami_perimetro = {k for k, r in rami.items() if r["strada"] in nel_feed_strade}
cas_perimetro = [c for c in caselli.values()
                 if c["strada"] and f'{c["strada"]}/{c["ramo"]}' in rami_perimetro]
padre = {k: k for k in rami_perimetro}


def radice(x):
    while padre[x] != x:
        padre[x] = padre[padre[x]]
        x = padre[x]
    return x


for a in adiacenze:
    u, v = a["da"]["ramo"], a["a"]["ramo"]
    if u in padre and v in padre:
        ru, rv = radice(u), radice(v)
        if ru != rv:
            padre[ru] = rv
per_componente = collections.defaultdict(list)
for k in rami_perimetro:
    per_componente[radice(k)].append(k)
n_caselli_di = collections.Counter(f'{c["strada"]}/{c["ramo"]}' for c in cas_perimetro)
componenti = sorted(
    ({"n_caselli": sum(n_caselli_di[r] for r in rr), "n_rami": len(rr), "rami": sorted(rr)}
     for rr in per_componente.values()),
    # il secondo criterio non e cosmetico: senza di esso l'ordine fra le
    # componenti da un solo casello dipende dall'iterazione di un set, e la
    # tabella non e byte-identica fra due rigenerazioni.
    key=lambda c: (-c["n_caselli"], c["rami"][0]))
n = len(cas_perimetro)
coppie = n * (n - 1)
risolvibili = sum(c["n_caselli"] * (c["n_caselli"] - 1) for c in componenti)
copertura = {
    "perimetro": "le strade presenti negli eventi dello snapshot",
    "rami_nel_perimetro": len(rami_perimetro),
    "caselli_nel_perimetro": n,
    "coppie_ordinate": coppie,
    "coppie_risolvibili_in_segmenti": risolvibili,
    "copertura": round(risolvibili / coppie, 4) if coppie else None,
    "componenti": componenti,
    "archi_per_fonte": dict(collections.Counter(a["da_fonte"] for a in adiacenze)),
}

# ----------------------------------------------------------------- 5. i gruppi
gruppi = {"Bologna": {"membri": [1021, 297, 345],
                      "nota": "uscite abituali dell'utente: Borgo Panigale (A14), San Lazzaro (A14), Arcoveggio (A13)"}}

# ------------------------------------------------- 6. collisioni di nome misurate
per_nome = collections.defaultdict(list)
for v in caselli.values():
    if v.get("posizione_da") == "anagrafica":
        per_nome[v["nome_norm"]].append(v["codice"])
omonimi = {n: sorted(cs) for n, cs in per_nome.items() if len(cs) > 1}
nomi = sorted(per_nome)
prefissi = [{"nome": a, "codici": per_nome[a], "esteso_da": b, "codici_estesi": per_nome[b]}
            for a in nomi for b in nomi if a != b and b.startswith(a + " ")]

etichette_ambigue = {}
for cod, r in riferiti.items():
    for nm in r["nomi"]:
        etichette_ambigue.setdefault(norm(nm), set()).add(cod)
etichette_ambigue = {n: sorted(cs) for n, cs in etichette_ambigue.items() if len(cs) > 1}

print(json.dumps({
    "generato_da": "costruisci-tabella-caselli.py",
    "snapshot": DATA,
    "fonti": {
        "posizione": "viabilita.autostrade.it/json/caselli.json",
        "nomi_e_tipi": "viabilita.autostrade.it/json/caselliStimaCode.json",
        "chiusure": "viabilita.autostrade.it/json/previsioni.json",
        "adiacenza": "viabilita.autostrade.it/json/kpi/tdp_2026_7.json (statico, versionato)",
        "adiacenza_residua": "OpenStreetMap via Overpass (ODbL), col cancello di validazione",
    },
    "conteggi": {
        "caselli_totali": len(caselli),
        "con_posizione_ufficiale": sum(1 for v in caselli.values() if v["posizione_da"] == "anagrafica"),
        "con_posizione_dagli_eventi_pri": sum(1 for v in caselli.values() if v["posizione_da"] == "eventi_pri"),
        "con_posizione_dagli_eventi_sec": sum(1 for v in caselli.values() if v["posizione_da"] == "eventi_sec"),
        "senza_posizione": sum(1 for v in caselli.values() if v["posizione_da"] == "assente"),
        "rami": len(rami),
        "rami_nel_feed_snapshot": sum(1 for r in rami.values() if r["nel_feed_snapshot"]),
        "rami_nel_feed_senza_caselli": sum(1 for r in rami.values() if r["nel_feed_snapshot"] and r["n_caselli"] == 0),
        "nodi_multi_ramo": len(nodi_multi),
        "archi_adiacenza": len(adiacenze),
        "candidati_allacciamento_non_risolti": len(candidati),
        "copertura_coppie": copertura["copertura"],
    },
    "regole_verificate": {
        "km_progressivo_sul_ramo": "confrontare km fra rami diversi e un errore",
        "datum_condiviso": "n_km_ini dell'evento == n_prg_km del casello PRI (mediana 0.0 km, 98% entro 0.15 km su 232 confronti)",
        "estensione_tratto_chiuso": "[n_km_ini - kmrel, n_km_ini] se c_dir=P; [n_km_ini, n_km_ini + kmrel] se c_dir=N (95/95 verificati, zero c_dir=B fra i Tratto Chiuso)",
        "verso_km": "il km cresce dal primo al secondo toponimo di t_des_str; c_dir=P = km crescenti",
        "perimetro": "si legge dalle strade presenti negli eventi, non dal flag aspi",
    },
    "perimetro_snapshot": {"strade": nel_feed_strade, "rami": nel_feed_rami},
    "rami": rami,
    "adiacenza": {"nodi": nodi_multi, "archi": adiacenze, "candidati_non_risolti": candidati},
    "copertura": copertura,
    "gruppi": gruppi,
    "ambiguita": {"omonimi_esatti": omonimi, "prefissi": prefissi, "etichette_feed_ambigue": etichette_ambigue},
    "caselli": [caselli[k] for k in sorted(caselli)],
}, ensure_ascii=False, indent=1))
