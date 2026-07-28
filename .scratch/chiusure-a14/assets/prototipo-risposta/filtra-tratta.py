#!/usr/bin/env python3
"""Filtro-giocattolo che riproduce a mano la logica di `core/` fissata dal
ticket 04, al solo scopo di produrre occorrenze REALI su cui scrivere le bozze
di risposta del ticket 08. Non e' un prototipo dell'implementazione: e' lo
strumento che estrae il caso vero dal campione.

Uso: python3 filtra-tratta.py [../campioni/previsioni-2026-07-28.json]
"""
import json
import sys
from datetime import datetime, timezone, timedelta
from zoneinfo import ZoneInfo

ROMA = ZoneInfo("Europe/Rome")

# Tratta abituale, andata: gruppo "Bologna" -> "Cesena Nord".
# Km ufficiali da caselli.json (correzione del 05 al 04 §3).
DA_MEMBRI = {1021: ("A14", 4.8), 297: ("A14", 22.2), 345: ("A13", 0.6)}
A_MEMBRI = {59: ("A14", 93.6)}

# Unione dei percorsi verso i membri del gruppo. L'ordine dentro il segmento
# porta il senso (CONTEXT.md / Segmento).
SEGMENTI = [
    ("A14", 4.8, 93.6),    # crescente
    ("A13", 0.6, 0.0),     # decrescente  (Arcoveggio -> allacciamento A13/A14)
]

if "--ritorno" in sys.argv:
    # Il ritorno e' la stessa chiamata coi parametri invertiti (04 §6): il senso
    # si deriva dall'ordine, quindi qui basta invertire ogni segmento.
    DA_MEMBRI, A_MEMBRI = A_MEMBRI, DA_MEMBRI
    SEGMENTI = [(r, b, a) for (r, a, b) in SEGMENTI]

BLOCCANTI = {"Tratto Chiuso", "Allacciamento Chiuso", "Deviazione"}

# Regola corretta durante il ticket 08: il 04 §4 fa match di entrata/uscita
# sulla sola identita' del casello, senza filtrare su c_dir. Con `False` si
# riproduce quel comportamento, per confronto.
SENSO_SU_ENTRATA_USCITA = "--senza-senso" not in sys.argv
RITORNO = "--ritorno" in sys.argv


def senso(seg):
    return "crescente" if seg[1] < seg[2] else "decrescente"


def dir_ammesse(seg):
    return {"P", "B"} if senso(seg) == "crescente" else {"N", "B"}


def estensione(ev):
    """CONTEXT.md / Estensione: orientata da c_dir."""
    km = ev["n_km_ini"]
    rel = ev.get("kmrel") or 0.0
    if ev["c_dir"] == "P":
        return (km - rel, km)
    if ev["c_dir"] == "N":
        return (km, km + rel)
    return (km - rel, km + rel)  # B: caso da gestire, non presente nello snapshot


def sovrappone(ext, seg):
    lo, hi = sorted((seg[1], seg[2]))
    return ext[0] <= hi and ext[1] >= lo


def iso(ms):
    return datetime.fromtimestamp(ms / 1000, tz=timezone.utc).astimezone(ROMA).isoformat()


def notte_del(ms):
    return datetime.fromtimestamp(ms / 1000, tz=timezone.utc).astimezone(ROMA).date().isoformat()


def rilevanza(ev):
    """Ritorna (rilevante, blocca_il_viaggio, motivo) secondo il 04 §4."""
    tipo = ev["t_des_fra_it"]
    ram = ev["c_ram"]
    pri = ev.get("c_unv_pnt_pri") or 0
    sec = ev.get("c_unv_pnt_sec") or 0

    if tipo in ("Entrata Chiusa", "Uscita Chiusa"):
        membri = DA_MEMBRI if tipo == "Entrata Chiusa" else A_MEMBRI
        colpito = next((c for c in (pri, sec) if c in membri), None)
        if colpito is None:
            return False, None, f"{tipo.split()[0].lower()} ad altro casello"
        if SENSO_SU_ENTRATA_USCITA:
            # Il casello sta su un ramo: si prende il senso del segmento di quel
            # ramo. 58% delle entrate e 74% delle uscite sono direzionali.
            ram_c = membri[colpito][0]
            segs = [s for s in SEGMENTI if s[0] == ram_c]
            if segs and ev["c_dir"] not in dir_ammesse(segs[0]):
                return False, None, (
                    f"{tipo.split()[0].lower()} al casello giusto ma senso opposto "
                    f"({ev['c_dir']} su segmento {senso(segs[0])})"
                )
        return True, True, f"{tipo.split()[0].lower()} a un casello della tratta"

    segs = [s for s in SEGMENTI if s[0] == ram]
    if not segs:
        return False, None, "ramo fuori tratta"
    ext = estensione(ev)
    for s in segs:
        if not sovrappone(ext, s):
            continue
        if ev["c_dir"] not in dir_ammesse(s):
            return False, None, f"senso opposto ({ev['c_dir']} su segmento {senso(s)})"
        if tipo == "Area di Servizio Chiusa":
            return True, False, "area di servizio sul percorso"
        if tipo in BLOCCANTI:
            return True, True, f"{tipo.lower()} sul percorso"
        return True, True, f"{tipo} sul percorso"
    return False, None, "km fuori dai segmenti"


def main():
    liberi = [a for a in sys.argv[1:] if not a.startswith("--")]
    path = liberi[0] if liberi else "../campioni/previsioni-2026-07-28.json"
    eventi = json.load(open(path))["events"]

    occorrenze = []
    scartati = {}
    for ev in eventi:
        if ev["c_ram"] not in {s[0] for s in SEGMENTI} and ev["t_des_fra_it"] not in (
            "Entrata Chiusa",
            "Uscita Chiusa",
        ):
            continue
        ril, blocca, motivo = rilevanza(ev)
        if not ril:
            scartati[motivo] = scartati.get(motivo, 0) + 1
            continue
        for ind in ev.get("indisponibilita") or []:
            occorrenze.append(
                {
                    "c_ele": ev["c_ele"],
                    "tipo": ev["t_des_fra_it"],
                    "strada": ev["t_des_str"],
                    "ramo": ev["c_ram"],
                    "estensione_km": [round(x, 1) for x in estensione(ev)],
                    "locpri": ev["locpri"],
                    "locsec": ev["locsec"],
                    "notte_del": notte_del(ind["d_ini"]),
                    "inizio": iso(ind["d_ini"]),
                    "fine": iso(ind["d_fin"]),
                    "blocca_il_viaggio": blocca,
                    "causa": ev["t_des_fra_cau_it"],
                    "t_des_it": ev["t_des_it"],
                    "_motivo": motivo,
                }
            )

    occorrenze.sort(key=lambda o: o["inizio"])
    print(json.dumps({"occorrenze": occorrenze, "scartati_per_motivo": scartati},
                     ensure_ascii=False, indent=2))
    print(f"\n# {len(occorrenze)} occorrenze rilevanti", file=sys.stderr)
    for m, n in sorted(scartati.items(), key=lambda kv: -kv[1]):
        print(f"#   scartate {n}: {m}", file=sys.stderr)


if __name__ == "__main__":
    main()
