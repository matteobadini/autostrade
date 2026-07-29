#!/usr/bin/env python3
"""Chiude gli archi di adiacenza residui usando OpenStreetMap (ticket 16).

Metodo obbligato dal ticket, gia' validato risolvendo il 14 (misure in
adiacenza-fra-rami.md §4). Il punto che lo rende compatibile con "senza perdere
precisione": **a OSM non si chiede il chilometro**. Si chiede solo *dove*, lungo
il ramo, sta l'innesto; il km si ottiene ancorandolo ai caselli di cui si
conosce il `n_prg_km` ufficiale ASPI.

Tre passi:

1. **Rilevare gli innesti.** Grappoli di `motorway_link` connessi che toccano
   >=2 `ref` di tronco. Filtrare per `ref` perderebbe le rampe, che non portano
   il ref delle strade che collegano.
2. **Chilometrare per ancoraggio.** Grafo sui punti della geometria del *solo
   tronco* (rampe escluse: incluse, il cammino minimo taglia attraverso gli
   svincoli e l'errore triplica). Riferimento lineare u() da Dijkstra su una
   carreggiata; per ogni casello-ancora con km ufficiale noto,
   km_stimato = km_ancora + s*(u_innesto - u_ancora), con s il verso.
3. **Cancello di validazione.** Con >=3 ancore l'arco entra solo se la
   dispersione fra le stime sta sotto soglia. Misurato: 0,48 km su un arco buono,
   8,3 km dove OSM confonde due rami ASPI sotto lo stesso `ref` (A14 e R14).
   Un arco sbagliato produce segmenti sbagliati e quindi **sotto-riporto**, che
   il 04 vieta; il cancello lo converte in un'adiacenza dichiarata *ignota*.

Uso:  python3 chiudi-archi-osm.py > archi-osm.json
"""
import json, math, os, re, sys, time, collections, heapq, itertools, urllib.request

TABELLA = "../src/core/dati/tabella-caselli.json"   # la tabella canonica, versionata in src/

SOGLIA_DISPERSIONE = 2.0   # km; fra lo 0,48 misurato su un arco buono e l'8,3 di uno rotto
MIN_ANCORE = 3
MAX_DIST_INNESTO = 0.5     # km, innesto -> nodo di tronco piu' vicino
MAX_DIST_ANCORA = 2.0      # km, casello -> nodo di tronco piu' vicino (il casello sta di lato)
N_ANCORE_VICINE = 5        # quante ancore piu' vicine usare (l'ancoraggio resta locale)
OSM_DIR = "campioni/osm"
TRONCHI_DIR = "campioni/osm/tronchi"
MIRROR = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
]


def overpass(query, cache, tentativi=6):
    """Scarica con cache su disco: Overpass non deve essere una dipendenza di
    build, e le stesse bbox vengono richieste piu' volte."""
    if os.path.exists(cache):
        return json.load(open(cache))["elements"]
    for i in range(tentativi):
        url = MIRROR[i % len(MIRROR)]
        try:
            req = urllib.request.Request(
                url, data=query.encode(), method="POST",
                headers={"User-Agent": "chiusure-a14/1.0 (ticket 16, uso personale)",
                         "Content-Type": "application/x-www-form-urlencoded"})
            with urllib.request.urlopen(req, timeout=300) as r:
                d = json.loads(r.read().decode())
            if "elements" in d:
                os.makedirs(os.path.dirname(cache), exist_ok=True)
                json.dump(d, open(cache, "w"))
                return d["elements"]
        except Exception as ex:
            print(f"  tronco {os.path.basename(cache)}: tentativo {i+1} -> {ex}", file=sys.stderr)
        time.sleep(15 * (i + 1))
    return []


ITALIA = (35.4, 6.6, 47.2, 18.7)


def tronco_osm(strada):
    """Geometria del solo tronco di una strada, su tutta l'Italia.

    Qui filtrare per `ref` e' lecito e conveniente — sono i *link* che non portano
    il ref delle strade che collegano, non i tronchi. Una query nazionale filtrata
    per ref costa ~65 s e 2 000 way, contro i corridoi per-innesto che sotto carico
    andavano in 504 ripetuti: una query per strada, riusata da tutti i suoi innesti.
    """
    num = int(strada[1:])
    s, o, n, e = ITALIA
    q = ('[out:json][timeout:180];\n'
         f'way["highway"="motorway"]["ref"~"(^|[;, ])A{num}([;,. ]|$)"]({s},{o},{n},{e});\n'
         'out geom;\n')
    return overpass(q, f"{TRONCHI_DIR}/A{num}.json")


def hav(a, b):
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    return 6371.0088 * 2 * math.asin(math.sqrt(
        math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2))


def strada_aspi(ref):
    """OSM ref -> codice strada ASPI, o None. I rami ASPI sono piu' fini dei ref
    OSM: qui si arriva solo alla strada, il ramo lo decide l'ancoraggio."""
    out = set()
    for r in re.split(r"[;,/]", ref or ""):
        r = r.strip().upper().replace(" ", "")
        m = re.fullmatch(r"A(\d{1,2})", r)
        if m:
            out.add(f"A{int(m.group(1)):02d}")
    return out


# --------------------------------------------------------------- la tabella ASPI
tab = json.load(open(TABELLA))
strade_perimetro = set(tab["perimetro_snapshot"]["strade"])
rami_perimetro = {k for k, r in tab["rami"].items() if r["strada"] in strade_perimetro}

# ancore: (strada, ramo) -> [(lat, lon, km, nome)]
ancore = collections.defaultdict(list)
for c in tab["caselli"]:
    if c["lat"] and c["km"] is not None and c["strada"]:
        k = f'{c["strada"]}/{c["ramo"]}'
        if k in rami_perimetro:
            ancore[k].append((c["lat"], c["lon"], c["km"], c["nome"]))


# ------------------------------------------------------- 1. grappoli di rampe
def innesti(elements):
    trunk = [w for w in elements if w.get("tags", {}).get("highway") == "motorway" and w.get("geometry")]
    link = [w for w in elements if w.get("tags", {}).get("highway") == "motorway_link" and w.get("geometry")]

    # union-find sui link che condividono un nodo
    padre = list(range(len(link)))

    def find(x):
        while padre[x] != x:
            padre[x] = padre[padre[x]]
            x = padre[x]
        return x

    per_nodo = collections.defaultdict(list)
    for i, w in enumerate(link):
        for n in w["nodes"]:
            per_nodo[n].append(i)
    for ws in per_nodo.values():
        for a, b in zip(ws, ws[1:]):
            ra, rb = find(a), find(b)
            if ra != rb:
                padre[ra] = rb

    grappoli = collections.defaultdict(list)
    for i in range(len(link)):
        grappoli[find(i)].append(i)

    # nodi di tronco -> ref, per capire quali tronchi il grappolo tocca
    nodo_trunk = collections.defaultdict(set)
    for w in trunk:
        for s in strada_aspi(w.get("tags", {}).get("ref", "")):
            for n in w["nodes"]:
                nodo_trunk[n].add(s)

    out = []
    for gid, idx in grappoli.items():
        nodi = {n for i in idx for n in link[i]["nodes"]}
        strade = set().union(*[nodo_trunk[n] for n in nodi]) if nodi else set()
        strade &= strade_perimetro
        if len(strade) < 2:
            continue
        pts = [(g["lat"], g["lon"]) for i in idx for g in link[i]["geometry"]]
        out.append({
            "strade": sorted(strade),
            "punto": (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)),
            "n_rampe": len(idx),
        })
    return trunk, out


# --------------------------------------- 2. riferimento lineare su una carreggiata
_grafi = {}


def grafo_tronco(trunk, strada):
    """Grafo sui punti della geometria del solo tronco della strada data.
    Nodi = id OSM; archi = segmenti consecutivi, peso haversine. Memoizzato:
    la stessa strada serve tutti i suoi innesti."""
    # La chiave include la dimensione del trunk passato: se la query nazionale
    # fallisce si ripiega sul tronco della regione, e i due non vanno confusi.
    chiave = (strada, len(trunk))
    if chiave in _grafi:
        return _grafi[chiave]
    coord, adj = {}, collections.defaultdict(list)
    for w in trunk:
        if strada not in strada_aspi(w.get("tags", {}).get("ref", "")):
            continue
        ns, gs = w["nodes"], w["geometry"]
        if len(ns) != len(gs):
            continue
        for n, g in zip(ns, gs):
            coord[n] = (g["lat"], g["lon"])
        for a, b in zip(ns, ns[1:]):
            d = hav(coord[a], coord[b])
            adj[a].append((b, d))
            adj[b].append((a, d))   # non orientato: serve la distanza, non il senso
    _grafi[chiave] = (coord, adj)
    return coord, adj


def componenti(coord, adj):
    visti, out = set(), []
    for n in coord:
        if n in visti:
            continue
        pila, comp = [n], []
        visti.add(n)
        while pila:
            x = pila.pop()
            comp.append(x)
            for y, _ in adj[x]:
                if y not in visti:
                    visti.add(y)
                    pila.append(y)
        out.append(comp)
    return out


def dijkstra(adj, src):
    d = {src: 0.0}
    pq = [(0.0, src)]
    while pq:
        du, u = heapq.heappop(pq)
        if du > d.get(u, math.inf):
            continue
        for v, w in adj[u]:
            nd = du + w
            if nd < d.get(v, math.inf):
                d[v] = nd
                heapq.heappush(pq, (nd, v))
    return d


def stima(punto, strada, ramo, trunk):
    """km dell'innesto sul ramo, per ancoraggio ai caselli. None se non si puo'
    stimare o se il cancello di validazione lo scarta."""
    chiave = f"{strada}/{ramo}"
    anc = ancore.get(chiave, [])
    if len(anc) < MIN_ANCORE:
        return {"esito": "poche_ancore_note", "n_ancore": len(anc)}
    coord, adj = grafo_tronco(trunk, strada)
    if not coord:
        return {"esito": "tronco_assente_in_osm"}

    vicino = lambda p: min(coord, key=lambda n: hav(coord[n], p))
    n_inn = vicino(punto)
    d_inn = hav(coord[n_inn], punto)
    if d_inn > MAX_DIST_INNESTO:
        return {"esito": "innesto_lontano_dal_tronco", "km_dal_tronco": round(d_inn, 2)}

    # riferimento lineare: Dijkstra dall'innesto sulla sua carreggiata
    u = dijkstra(adj, n_inn)
    usate = []
    for lat, lon, km, nome in anc:
        n = min((x for x in u), key=lambda x: hav(coord[x], (lat, lon)))
        d = hav(coord[n], (lat, lon))
        if d <= MAX_DIST_ANCORA:
            usate.append({"nome": nome, "km_ufficiale": km, "u": u[n], "scarto_geo": round(d, 2)})
    if len(usate) < MIN_ANCORE:
        return {"esito": "poche_ancore_sulla_carreggiata", "n_ancore": len(usate)}
    # L'ancoraggio resta **locale**, come nel metodo validato: si tengono le ancore
    # piu' vicine in rete. Su tutta la lunghezza di un'autostrada la polilinea OSM
    # accumula scarto rispetto alla progressiva ufficiale, e ancore a 400 km
    # gonfierebbero la dispersione facendo scartare archi buoni.
    usate.sort(key=lambda a: a["u"])
    usate = usate[:N_ANCORE_VICINE]

    # verso: il km cresce o decresce allontanandosi dall'innesto lungo u?
    # u e' distanza dall'innesto, quindi non e' monotona nel km su due lati.
    # Si separa per lato usando il segno di (km - km_mediano) ... no: si stima s
    # per ogni ancora dal fatto che u misura |km - km_innesto|, e si cerca il
    # km_innesto che minimizza la dispersione fra le due letture possibili.
    cand = []
    for a in usate:
        for s in (+1, -1):
            cand.append(a["km_ufficiale"] + s * a["u"])
    best = None
    for k0 in cand:
        stime = []
        for a in usate:
            # per ogni ancora la lettura coerente con k0 e' quella piu' vicina
            stime.append(min((a["km_ufficiale"] + s * a["u"] for s in (+1, -1)),
                             key=lambda v: abs(v - k0)))
        disp = max(stime) - min(stime)
        if best is None or disp < best[0]:
            best = (disp, sum(stime) / len(stime), stime)
    disp, media, stime = best
    esito = "accettato" if disp <= SOGLIA_DISPERSIONE else "scartato_dal_cancello"
    return {
        "esito": esito, "km": round(media, 2), "dispersione": round(disp, 2),
        "n_ancore": len(usate),
        "ancore": [{"nome": a["nome"], "km_ufficiale": a["km_ufficiale"],
                    "distanza_in_rete": round(a["u"], 2), "km_stimato": round(k, 2)}
                   for a, k in zip(usate, stime)],
    }


# --------------------------------------------------------------------- 3. il giro
if __name__ == "__main__":
    rami_per_strada = collections.defaultdict(list)
    for k in rami_perimetro:
        s, r = k.split("/")
        rami_per_strada[s].append(r)

    archi, diagnostica = [], []
    for f in sorted(os.listdir(OSM_DIR)):
        if not f.endswith(".json"):
            continue
        regione = f[:-5]
        els = json.load(open(f"{OSM_DIR}/{f}"))["elements"]
        trunk, cand = innesti(els)
        print(f"{regione}: {len(els)} way, {len(cand)} grappoli con >=2 strade del perimetro",
              file=sys.stderr)
        for c in cand:
            # per ogni strada del grappolo, quale ramo? lo decide l'ancoraggio.
            lati = {}
            for s in c["strade"]:
                # La bbox della regione contiene l'innesto ma raramente 3 caselli
                # per lato, e senza 3 ancore il cancello non si puo' nemmeno
                # applicare: il tronco si prende dalla query nazionale per ref.
                trunk_s = tronco_osm(s) or trunk
                prove = {r: stima(c["punto"], s, r, trunk_s) for r in rami_per_strada[s]}
                ok = {r: v for r, v in prove.items() if v["esito"] == "accettato"}
                if len(ok) == 1:
                    lati[s] = (next(iter(ok)), ok[next(iter(ok))])
                elif len(ok) > 1:
                    # ambiguo: due rami della stessa strada passano il cancello.
                    # accettare il migliore solo se e' netto (fattore 2).
                    ord_ = sorted(ok.items(), key=lambda t: t[1]["dispersione"])
                    if ord_[1][1]["dispersione"] > 2 * max(ord_[0][1]["dispersione"], 0.1):
                        lati[s] = ord_[0]
                    else:
                        diagnostica.append({"regione": regione, "strada": s, "punto": c["punto"],
                                            "esito": "rami_ambigui",
                                            "rami": {r: v["dispersione"] for r, v in ord_}})
                else:
                    diagnostica.append({"regione": regione, "strada": s, "punto": c["punto"],
                                        "esito": "nessun_ramo_passa",
                                        "prove": {r: v for r, v in prove.items()}})
            for (s1, (r1, v1)), (s2, (r2, v2)) in itertools.combinations(sorted(lati.items()), 2):
                archi.append({
                    "da": {"ramo": f"{s1}/{r1}", "km": v1["km"]},
                    "a": {"ramo": f"{s2}/{r2}", "km": v2["km"]},
                    "regione": regione, "punto": [round(x, 5) for x in c["punto"]],
                    "n_rampe": c["n_rampe"],
                    "dispersione": {f"{s1}/{r1}": v1["dispersione"], f"{s2}/{r2}": v2["dispersione"]},
                    "ancore": {f"{s1}/{r1}": v1["ancore"], f"{s2}/{r2}": v2["ancore"]},
                    "da_fonte": "osm",
                })

    # dedup: stesso paio di rami, tieni la dispersione minore
    migliori = {}
    for a in archi:
        k = tuple(sorted((a["da"]["ramo"], a["a"]["ramo"])))
        peggio = max(a["dispersione"].values())
        if k not in migliori or peggio < max(migliori[k]["dispersione"].values()):
            migliori[k] = a

    print(json.dumps({
        "generato_da": "chiudi-archi-osm.py",
        "fonte": "OpenStreetMap via Overpass (ODbL)",
        "parametri": {
            "soglia_dispersione_km": SOGLIA_DISPERSIONE,
            "min_ancore": MIN_ANCORE,
            "max_dist_innesto_km": MAX_DIST_INNESTO,
            "max_dist_ancora_km": MAX_DIST_ANCORA,
        },
        "conteggi": {"archi_accettati": len(migliori), "diagnostica": len(diagnostica)},
        "archi": sorted(migliori.values(), key=lambda a: a["da"]["ramo"]),
        "diagnostica": diagnostica,
    }, ensure_ascii=False, indent=1))
