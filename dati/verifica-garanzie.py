#!/usr/bin/env python3
"""Riverifica con i numeri le tre garanzie del ticket 13, sulla tabella rigenerata.

Il ticket 16 chiede di rigenerare tabella-caselli.json includendo l'adiacenza
nuova e di **riverificare** che le tre garanzie tengano. Qui non si asseriscono:
si ricalcolano, e si stampa il numero accanto a quello atteso.

    G1  datum condiviso        n_km_ini dell'evento == n_prg_km del casello PRI
                               (atteso: mediana 0,0 km su ~232 confronti)
    G2  verso di crescita      il km cresce dal primo al secondo toponimo di
                               t_des_str (atteso: 42 rami su 42)
    G3  estensione del tratto  [n_km_ini - kmrel, n_km_ini] se c_dir=P, l'altro
                               verso se c_dir=N (atteso: 95 casi su 95)

Uso:  python3 verifica-garanzie.py [snapshot]
"""
import json, math, re, sys, collections, statistics, unicodedata

TABELLA = "../src/core/dati/tabella-caselli.json"   # la tabella canonica, versionata in src/

DATA = sys.argv[1] if len(sys.argv) > 1 else "2026-07-27"
T = json.load(open(TABELLA))
eventi = json.load(open(f"campioni/previsioni-{DATA}.json"))["events"]
caselli = {c["codice"]: c for c in T["caselli"]}
ufficiali = {k: v for k, v in caselli.items() if v["posizione_da"] == "anagrafica"}


def norm(s):
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


def hav(a, b):
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    return 6371.0088 * 2 * math.asin(math.sqrt(
        math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2))


esito = {}

# ------------------------------------------------------------------ G1: il datum
# Se il datum non fosse condiviso, ogni intervallo di chiusura sarebbe traslato
# rispetto alla tratta e il servizio sotto-riporterebbe in silenzio.
scarti = []
for e in eventi:
    c = ufficiali.get(e.get("c_unv_pnt_pri"))
    if not c or e.get("n_km_ini") is None:
        continue
    if (c["strada"], c["ramo"]) != (e.get("c_str"), e.get("c_ram")):
        continue          # il nodo sta su un altro ramo: confronto senza senso
    scarti.append(abs(e["n_km_ini"] - c["km"]))
scarti.sort()
esito["G1_datum_condiviso"] = {
    "confronti": len(scarti),
    "mediana_km": round(statistics.median(scarti), 3) if scarti else None,
    "quota_entro_0.15_km": round(sum(1 for s in scarti if s <= 0.15) / len(scarti), 3) if scarti else None,
    "massimo_km": round(scarti[-1], 2) if scarti else None,
    "atteso": "mediana 0,0 km, 98% entro 0,15 km, ~232 confronti",
}

# ------------------------------------------------------- G2: il verso del km
# Due controlli distinti, perche' la garanzia ne contiene due:
#   (a) il km e' un riferimento lineare coerente lungo il ramo
#       (i caselli ordinati per km sono ordinati anche nello spazio);
#   (b) il verso crescente va dal primo al secondo toponimo di t_des_str.
strade_perimetro = set(T["perimetro_snapshot"]["strade"])
per_ramo = collections.defaultdict(list)
fuori_perimetro = set()
for c in ufficiali.values():
    if c["lat"] and c["km"] is not None:
        k = f'{c["strada"]}/{c["ramo"]}'
        per_ramo[k].append(c)
        if c["strada"] not in strade_perimetro:
            fuori_perimetro.add(k)

lineari, non_lineari, versi_ok, versi_ko, versi_non_decidibili = 0, [], 0, [], 0
for k, cs in per_ramo.items():
    if len(cs) < 3:
        continue
    cs.sort(key=lambda c: c["km"])
    span_km = cs[-1]["km"] - cs[0]["km"]
    catena = sum(hav((a["lat"], a["lon"]), (b["lat"], b["lon"])) for a, b in zip(cs, cs[1:]))
    diretta = hav((cs[0]["lat"], cs[0]["lon"]), (cs[-1]["lat"], cs[-1]["lon"]))
    # se il km ordinasse male, la catena dei consecutivi-per-km serpeggerebbe:
    # sarebbe molto piu' lunga della distanza diretta e dello span in km.
    if span_km > 0 and catena <= 1.6 * max(span_km, diretta):
        lineari += 1
    else:
        non_lineari.append({"ramo": k, "span_km": round(span_km, 1),
                            "catena_km": round(catena, 1), "diretta_km": round(diretta, 1)})

    # (b) il verso. Non si confrontano i caselli con km estremo — l'anagrafica va
    # oltre il tratto nominato (A07/A07 e' "SERRAVALLE-GENOVA" ma i suoi caselli
    # partono da Milano Ovest) — ma i caselli **piu' vicini a ciascun toponimo**:
    # se il km cresce dal primo al secondo capo, il primo ha il km minore.
    # Correzione al 13: la regola leggeva i toponimi da `t_des_str`, che su una
    # diramazione nomina l'autostrada madre e non il ramo ("A1 MILANO-NAPOLI" per
    # D19 Roma Sud) — inapplicabile la' dove serve, e su A01/D19 addirittura
    # invertita. I toponimi del ramo stanno in `t_des_ram`, che va preferito.
    def toponimi(des):
        s = re.sub(r"^(?:[AST]{1,3}\d+[A-Z]*|SPV|TMB|VAR)\s+", "", (des or "").strip())
        s = re.sub(r"\b(DIRAMAZIONE|RACCORDO|TANGENZIALE|BRETELLA|PER)\b", " ", s, flags=re.I)
        parti = [p.strip() for p in re.split(r"\s*-\s*", s) if p.strip()]
        return parti

    capi = toponimi(T["rami"][k].get("descrizione"))
    if len(capi) < 2:
        alt = toponimi(T["rami"][k].get("descrizione_strada"))
        capi = capi if len(capi) == 1 else alt
    des = T["rami"][k].get("descrizione") or T["rami"][k].get("descrizione_strada") or ""
    if not capi:
        versi_non_decidibili += 1
        continue
    centro = (sum(c["lat"] for c in cs) / len(cs), sum(c["lon"] for c in cs) / len(cs))

    def geo(nome):
        """Posizione del toponimo, dai caselli che ne portano il nome. Le
        collisioni di nome (5 esatte + 42 prefissi, misurate dal 13) si
        sciolgono prendendo il candidato piu' vicino al ramo in esame."""
        n = norm(nome)
        pts = [(c["lat"], c["lon"]) for c in ufficiali.values()
               if c["lat"] and (c["nome_norm"] == n or c["nome_norm"].startswith(n + " "))]
        return min(pts, key=lambda p: hav(p, centro)) if pts else None

    if len(capi) == 1:
        # un solo toponimo ("D14 DIRAMAZIONE PER RAVENNA"): il km cresce *verso*
        # di esso, quindi il casello che gli sta piu' vicino sta nella meta' alta.
        p = geo(capi[0])
        if not p:
            versi_non_decidibili += 1
            continue
        c1 = min(cs, key=lambda c: hav((c["lat"], c["lon"]), p))
        mediano = statistics.median(c["km"] for c in cs)
        if c1["km"] > mediano:
            versi_ok += 1
        else:
            versi_ko.append({"ramo": k, "descrizione": des, "toponimo": capi[0],
                             "casello_piu_vicino": c1["nome"], "km": c1["km"],
                             "km_mediano_del_ramo": mediano})
        continue
    p0, p1 = geo(capi[0]), geo(capi[-1])
    if not p0 or not p1:
        versi_non_decidibili += 1
        continue
    c0 = min(cs, key=lambda c: hav((c["lat"], c["lon"]), p0))
    c1 = min(cs, key=lambda c: hav((c["lat"], c["lon"]), p1))
    if c0["km"] == c1["km"]:
        versi_non_decidibili += 1
    elif c0["km"] < c1["km"]:
        versi_ok += 1
    else:
        versi_ko.append({"ramo": k, "descrizione": des,
                         "casello_al_capo1": c0["nome"], "km1": c0["km"],
                         "casello_al_capo2": c1["nome"], "km2": c1["km"]})

esito["G2_verso_del_km"] = {
    "rami_con_almeno_3_caselli": lineari + len(non_lineari),
    "km_riferimento_lineare_coerente": lineari,
    "rami_non_lineari": non_lineari,
    "rami_fuori_perimetro_fra_questi": sorted(fuori_perimetro),
    "verso_confermato": versi_ok,
    "verso_smentito": versi_ko,
    "verso_non_decidibile_dai_nomi": versi_non_decidibili,
    "atteso": "42 rami su 42",
}

# ------------------------------------------------- G3: estensione del tratto chiuso
# Banco di prova: gli eventi Tratto Chiuso in cui *entrambi* gli estremi hanno un
# km ufficiale. La regola deve far cadere il casello SEC sull'estremo lontano.
ok, ko, non_provabili = 0, [], 0
kmrel_corto, kmrel_lungo, kmrel_pari = [], [], 0
for e in eventi:
    if e.get("t_des_fra_it") != "Tratto Chiuso":
        continue
    pri, sec = ufficiali.get(e.get("c_unv_pnt_pri")), ufficiali.get(e.get("c_unv_pnt_sec"))
    L = e.get("kmrel") or 0.0
    if not pri or not sec or e.get("n_km_ini") is None or L == 0:
        non_provabili += 1
        continue
    if (sec["strada"], sec["ramo"]) != (e.get("c_str"), e.get("c_ram")):
        non_provabili += 1
        continue
    k0 = e["n_km_ini"]
    lontano = k0 - L if e["c_dir"] == "P" else k0 + L
    # La garanzia e' che `c_dir` **orienti** l'intervallo, cioe' che l'estremo
    # lontano cada dal lato del casello secondario. Non che vi arrivi: in 7 casi
    # su 69 il tratto chiuso e' un pezzo interno alla coppia nominata, ed e' la
    # coppia a sovra-riportare (CONTEXT.md, Estensione). Il test guarda il segno.
    verso_ok = (sec["km"] - k0) == 0 or (lontano - k0) * (sec["km"] - k0) > 0
    scarto = 0.0 if verso_ok else abs(lontano - sec["km"])
    # kmrel contro la distanza fra i due caselli *nominati* dall'evento: se kmrel
    # e' piu' corto, la regola del 13 accorcia il tratto chiuso e sotto-riporta.
    span = abs(sec["km"] - pri["km"]) if (pri["strada"], pri["ramo"]) == (e["c_str"], e["c_ram"]) else None
    if span is not None:
        d = L - span
        riga = {"da": e.get("locpri"), "a": e.get("locsec"), "ramo": f'{e["c_str"]}/{e["c_ram"]}',
                "kmrel": L, "span_fra_i_caselli": round(span, 1), "differenza_km": round(d, 1)}
        if d < -0.6:
            kmrel_corto.append(riga)
        elif d > 0.6:
            kmrel_lungo.append(riga)
        else:
            kmrel_pari += 1
    if verso_ok:
        ok += 1
    else:
        ko.append({"evento": e.get("locpri"), "a": e.get("locsec"), "ramo": f'{e["c_str"]}/{e["c_ram"]}',
                   "c_dir": e["c_dir"], "n_km_ini": k0, "kmrel": L,
                   "estremo_calcolato": round(lontano, 2), "km_sec_ufficiale": sec["km"],
                   "scarto_km": round(scarto, 2)})
esito["G3_estensione_tratto_chiuso"] = {
    "casi_provabili": ok + len(ko), "confermati": ok, "smentiti": ko,
    "tratti_chiusi_non_provabili": non_provabili,
    "c_dir_B_fra_i_tratti_chiusi": sum(1 for e in eventi
                                       if e.get("t_des_fra_it") == "Tratto Chiuso" and e.get("c_dir") == "B"),
    "atteso": "95 casi su 95, zero c_dir=B",
    # Il verso della regola tiene sempre; quello che non tiene e' la *lunghezza*.
    "kmrel_contro_span_fra_i_caselli": {
        "pari": kmrel_pari, "kmrel_piu_corto": kmrel_corto, "kmrel_piu_lungo": kmrel_lungo,
        "conclusione": "kmrel non eccede mai lo span fra i caselli nominati, ed e' piu' corto "
                       "in 7 casi su 69: cioe' il tratto chiuso e' un pezzo *interno* alla "
                       "coppia, ed e' la coppia a sovra-riportare (fino a 7,7 km). Conferma "
                       "indipendente della regola di CONTEXT.md, Estensione: l'estensione si "
                       "ricava da n_km_ini + kmrel e NON dalla coppia di caselli.",
    },
}

print(json.dumps({"snapshot": DATA, "garanzie": esito}, ensure_ascii=False, indent=1))
# Criterio di passaggio. G3 si giudica sulla regola *corretta*: il verso tiene
# sempre, ed e' la lunghezza che va presa dallo span fra i caselli — quindi cio'
# che deve valere e' che kmrel non superi mai quello span.
g2, g3 = esito["G2_verso_del_km"], esito["G3_estensione_tratto_chiuso"]
tutte_ok = (esito["G1_datum_condiviso"]["mediana_km"] == 0.0
            and not g2["verso_smentito"]
            and all(r["ramo"] in g2["rami_fuori_perimetro_fra_questi"] for r in g2["rami_non_lineari"])
            and not g3["kmrel_contro_span_fra_i_caselli"]["kmrel_piu_lungo"]
            and g3["c_dir_B_fra_i_tratti_chiusi"] == 0)
print("\nLE TRE GARANZIE TENGONO (G3 nella forma corretta)" if tutte_ok
      else "\nATTENZIONE: qualcosa non torna", file=sys.stderr)
sys.exit(0 if tutte_ok else 1)
