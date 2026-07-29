#!/usr/bin/env python3
"""Scarica da Overpass le bbox in cui cercare gli innesti mancanti (ticket 16).

Una bbox per ogni punto in cui due componenti del grafo dei rami si avvicinano
(lista calcolata in chiudi-archi-osm.py, qui fissata perche' i download vanno
messi in cache: Overpass non e' una dipendenza di build).

Prende `motorway` e `motorway_link` insieme: i link non portano il `ref` delle
strade che collegano, quindi filtrare per `ref` perderebbe proprio le rampe che
identificano l'innesto.

Uso:  python3 scarica-osm.py [nome-regione ...]
Output: campioni/osm/<regione>.json
"""
import json, os, sys, time, urllib.request, urllib.error

MIRROR = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
]

# nome -> (sud, ovest, nord, est)
REGIONI = {
    "padova":     (45.34, 11.84, 45.48, 12.04),   # A13 <-> A04: unisce le due componenti grandi
    "milano":     (45.38, 8.93, 45.60, 9.32),     # A01/T06 <-> A04/A08/SC1/R10
    "napoli":     (40.82, 14.22, 40.94, 14.36),   # A56 <-> A01/D02
    "mestre":     (45.52, 12.19, 45.66, 12.37),   # A27 <-> A04
    "lucca":      (43.77, 10.39, 43.91, 10.56),   # A11/D11 <-> A11
    "aosta":      (45.68, 7.31, 45.80, 7.47),     # A05/R29 <-> A05
    "rosignano":  (43.31, 10.42, 43.43, 10.57),   # A12/R69 <-> A12
    "bari":       (41.04, 16.71, 41.15, 16.86),   # A14/R88 <-> A14/D94
    "viareggio":  (43.83, 10.19, 43.97, 10.35),   # A12/R59 <-> A12, A11/D11
    "livorno":    (43.54, 10.31, 43.69, 10.49),   # A12/D12 <-> A12
    "santhia":    (45.14, 7.74, 45.48, 8.16),     # A05 <-> A04, A05/R04
    "palmanova":  (45.84, 13.13, 46.03, 13.37),   # A23 <-> A04
    "roma-nord":  (41.85, 12.23, 42.03, 12.47),   # A12/A92 <-> A01/D18 (GRA)
}

OUT = "campioni/osm"


def scarica(nome, bbox, tentativi=6):
    s, o, n, e = bbox
    q = ('[out:json][timeout:180];\n'
         f'way["highway"~"^(motorway|motorway_link)$"]({s},{o},{n},{e});\n'
         'out geom;\n')
    for i in range(tentativi):
        url = MIRROR[i % len(MIRROR)]
        try:
            req = urllib.request.Request(
                url, data=q.encode(), method="POST",
                headers={"User-Agent": "chiusure-a14/1.0 (ticket 16, uso personale)",
                         "Content-Type": "application/x-www-form-urlencoded"})
            with urllib.request.urlopen(req, timeout=300) as r:
                d = json.loads(r.read().decode())
            if "elements" in d:
                return d
        except Exception as ex:
            print(f"  {nome}: tentativo {i+1} su {url.split('/')[2]} -> {ex}", file=sys.stderr)
        time.sleep(20 * (i + 1))
    return None


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    voluti = sys.argv[1:] or list(REGIONI)
    for nome in voluti:
        dest = f"{OUT}/{nome}.json"
        if os.path.exists(dest):
            print(f"{nome}: in cache", file=sys.stderr)
            continue
        d = scarica(nome, REGIONI[nome])
        if d is None:
            print(f"{nome}: FALLITO", file=sys.stderr)
            continue
        json.dump(d, open(dest, "w"))
        print(f"{nome}: {len(d['elements'])} way", file=sys.stderr)
