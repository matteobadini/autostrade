#!/usr/bin/env python3
"""Prova end-to-end della tabella: risolve una tratta in segmenti e la incrocia
con lo snapshot delle chiusure. Serve da criterio di accettazione del ticket 13.

Uso:  python3 verifica-tratta.py            # tratta di default: Bologna (gruppo) -> Cesena Nord
"""
import json, collections, sys

TABELLA = "../src/core/dati/tabella-caselli.json"   # la tabella canonica, versionata in src/

T = json.load(open(TABELLA))
eventi = json.load(open("campioni/previsioni-2026-07-27.json"))["events"]
caselli = {c["codice"]: c for c in T["caselli"]}

# grafo: ramo -> [(ramo_adiacente, km_del_nodo_su_questo_ramo, km_sul_ramo_adiacente)]
grafo = collections.defaultdict(list)
for a in T["adiacenza"]["archi"]:
    grafo[a["da"]["ramo"]].append((a["a"]["ramo"], a["da"]["km"], a["a"]["km"]))
    grafo[a["a"]["ramo"]].append((a["da"]["ramo"], a["a"]["km"], a["da"]["km"]))


def ramo_di(c):
    return f"{c['strada']}/{c['ramo']}"


def segmenti(da, a):
    """Lista di segmenti (ramo, km_da, km_a). L'ordine dentro il segmento porta
    il senso: km_da > km_a => decrescente. Su tratta multi-ramo il senso e per
    segmento, non per tratta."""
    cda, ca = caselli[da], caselli[a]
    # BFS sul grafo dei rami
    inizio, fine = ramo_di(cda), ramo_di(ca)
    coda, visti = [(inizio, [])], {inizio}
    while coda:
        ramo, percorso = coda.pop(0)
        if ramo == fine:
            segs, km_corrente, r_corrente = [], cda["km"], inizio
            for r_prossimo, km_nodo_qui, km_nodo_la in percorso:
                segs.append({"ramo": r_corrente, "km_da": km_corrente, "km_a": km_nodo_qui})
                r_corrente, km_corrente = r_prossimo, km_nodo_la
            segs.append({"ramo": r_corrente, "km_da": km_corrente, "km_a": ca["km"]})
            return segs
        for r_prossimo, km_qui, km_la in grafo[ramo]:
            if r_prossimo not in visti:
                visti.add(r_prossimo)
                coda.append((r_prossimo, percorso + [(r_prossimo, km_qui, km_la)]))
    return None


def senso_ok(seg, c_dir):
    if c_dir == "B":
        return True
    cresce = seg["km_a"] >= seg["km_da"]
    return c_dir == ("P" if cresce else "N")


def estensione(e):
    """Intervallo km occupato dall'evento sul suo ramo, con la regola verificata.

    Da `n_km_ini` e `kmrel`, orientati da `c_dir`, e **non** dalla coppia di
    caselli nominata: in 7 casi su 69 il tratto chiuso e' un pezzo *interno* alla
    coppia e prendere la coppia sovra-riporta fino a ~5 km (CONTEXT.md, Estensione).
    Riverificato dal ticket 16: kmrel non eccede mai lo span fra i due caselli.
    """
    k0, L = e.get("n_km_ini") or 0.0, e.get("kmrel") or 0.0
    if e["t_des_fra_it"] != "Tratto Chiuso" or L == 0:
        return (k0, k0)
    return (k0 - L, k0) if e["c_dir"] == "P" else (k0, k0 + L)


def chiusure_su(segs):
    fuori = []
    trovate = []
    for e in eventi:
        ramo = f"{e.get('c_str')}/{e.get('c_ram')}"
        lo, hi = estensione(e)
        for s in segs:
            if s["ramo"] != ramo:
                continue
            a, b = sorted((s["km_da"], s["km_a"]))
            if hi >= a and lo <= b and senso_ok(s, e["c_dir"]):
                trovate.append(e)
                break
    return trovate


GRUPPI = T["gruppi"]


def risolvi(nome):
    if nome in GRUPPI:
        return GRUPPI[nome]["membri"]
    cs = [c["codice"] for c in T["caselli"] if c["nome_norm"] == nome.lower()]
    return cs


da_arg, a_arg = (sys.argv[1], sys.argv[2]) if len(sys.argv) > 2 else ("Bologna", "Cesena Nord")
for d in risolvi(da_arg):
    for a in risolvi(a_arg):
        segs = segmenti(d, a)
        print(f"\n=== {caselli[d]['nome']} ({d}) -> {caselli[a]['nome']} ({a})")
        if not segs:
            print("   NON COLLEGABILE con l'adiacenza nota")
            continue
        for s in segs:
            print(f"   segmento {s['ramo']} km {s['km_da']} -> {s['km_a']}"
                  f"  ({'crescente' if s['km_a'] >= s['km_da'] else 'decrescente'})")
        for e in chiusure_su(segs):
            lo, hi = estensione(e)
            notti = sorted({i["d_ini"] for i in e.get("indisponibilita") or []})
            print(f"   * {e['t_des_fra_it']:24s} {e['c_str']}/{e['c_ram']} km {round(lo,1)}-{round(hi,1)}"
                  f" dir {e['c_dir']}  {e.get('locpri')} / {e.get('locsec')}  ({len(notti)} notti)")
