# ─────────────────────────────────────────────────────────────────────────────
# VALOR CON VENTAS REALES · TERCERA VUELTA (14-dic-2026) · 07 · ubicar edificios con fuentes que permitan guardar. SOLO LECTURA:
# no escribe en la base. Ninguna consulta a Google.
#   python scripts/analisis/valor-ventas/07-ubicar.py <carpeta-cache> [osm]
# Caminos:
#   · avisos: la calle y el número que traen la dirección o el título de cualquier aviso (venta o arriendo, usado o nuevo) contra la
#     dirección del edificio; el edificio queda en la mediana de los pines de esos avisos;
#   · osm (solo con el argumento): el geocodificador público de OpenStreetMap sobre una MUESTRA de 200 edificios (100 ya ubicados, para
#     medir la precisión, y 100 sin ubicar, para medir la cobertura), respetando su política: un solo hilo, una consulta cada 1,1 s,
#     identificación propia, respuestas guardadas en el caché (osm.jsonl) para no repetir consultas.
# Deja: ubicar.json.
# ─────────────────────────────────────────────────────────────────────────────
import sys, os, re, json, time, unicodedata, urllib.parse, urllib.request
import numpy as np, pandas as pd

C = sys.argv[1]
CON_OSM = len(sys.argv) > 2 and sys.argv[2] == "osm"
rd = lambda n: pd.read_pickle(os.path.join(C, n + ".pkl"))
OUT = {}
r1 = lambda x, d=1: None if x is None or not np.isfinite(x) else round(float(x), d)
RM = {13101: "Santiago", 13134: "Santiago", 13135: "Santiago", 13159: "Recoleta", 13167: "Independencia", 14107: "Quinta Normal",
      14109: "Maipú", 14111: "Pudahuel", 14113: "Renca", 14114: "Quilicura", 14127: "Conchalí", 14155: "Lo Prado", 14156: "Cerro Navia",
      14157: "Estación Central", 14158: "Huechuraba", 14166: "Cerrillos", 14201: "Colina", 14202: "Lampa", 14203: "Tiltil", 14501: "Talagante",
      14502: "Isla de Maipo", 14503: "El Monte", 14504: "Peñaflor", 14505: "Padre Hurtado", 14601: "Melipilla", 14602: "María Pinto",
      14603: "Curacaví", 14604: "San Pedro", 14605: "Alhué", 15103: "Providencia", 15105: "Ñuñoa", 15108: "Las Condes", 15128: "La Florida",
      15132: "La Reina", 15151: "Macul", 15152: "Peñalolén", 15160: "Vitacura", 15161: "Lo Barnechea", 16106: "San Miguel", 16110: "La Cisterna",
      16131: "La Granja", 16153: "San Ramón", 16154: "La Pintana", 16162: "Pedro Aguirre Cerda", 16163: "San Joaquín", 16164: "Lo Espejo",
      16165: "El Bosque", 16301: "Puente Alto", 16302: "Pirque", 16303: "San José de Maipo", 16401: "San Bernardo", 16402: "Calera de Tango",
      16403: "Buin", 16404: "Paine"}
def norm(s):
    s = unicodedata.normalize("NFKD", str(s or "")).encode("ascii", "ignore").decode().upper()
    return re.sub(r"\s+", " ", re.sub(r"[^A-Z0-9 ]", " ", s)).strip()
COD_DE = {}
for k, n in RM.items(): COD_DE.setdefault(norm(n), []).append(k)
def hav(lat1, lng1, lat2, lng2):
    p1, p2 = np.radians(lat1), np.radians(lat2)
    a = np.sin((p2 - p1) / 2) ** 2 + np.cos(p1) * np.cos(p2) * np.sin(np.radians(lng2 - lng1) / 2) ** 2
    return 2 * 6371000.0 * np.arcsin(np.sqrt(a))
def dist(d):
    d = np.asarray([x for x in d if np.isfinite(x)])
    return {"n": int(len(d)), "mediana_m": r1(np.median(d), 0) if len(d) else None, "p90_m": r1(np.quantile(d, .9), 0) if len(d) else None,
            "a_30m_o_menos_pct": r1((d <= 30).mean() * 100) if len(d) else None, "a_100m_o_menos_pct": r1((d <= 100).mean() * 100) if len(d) else None}

eds = rd("edificios")
eds["lat"] = pd.to_numeric(eds.lat, errors="coerce"); eds["lng"] = pd.to_numeric(eds.lng, errors="coerce")
dep = rd("deptos")
PIN = eds[eds.lat.notna()].set_index("clave")
SIN = eds[eds.lat.isna()]
OUT["edificios"] = {"total": int(len(eds)), "con_punto": int(len(PIN)), "sin_punto": int(len(SIN))}

# ── camino 3 · los propios avisos ────────────────────────────────────────────
STOP = {"AV", "AVENIDA", "CALLE", "PASAJE", "PJE", "DEPARTAMENTO", "DEPTO", "DPTO", "EN", "DE", "DEL", "LA", "LAS", "LOS", "EL", "EST", "BOD", "DP",
        "VENTA", "VENDE", "VENDO", "ARRIENDO", "ARRIENDA", "DORMITORIO", "DORMITORIOS", "DORM", "BANO", "BANOS", "METRO", "PISO", "OPORTUNIDAD",
        "EXCELENTE", "HERMOSO", "AMPLIO", "LINDO", "NUEVO", "MTS", "METROS", "CERCA", "PASOS", "CON", "SIN", "ESTACIONAMIENTO", "BODEGA", "TORRE"}
def calle_num(s):
    m = re.search(r"([A-Z][A-Z ]{2,}?)\s+(\d{2,5})\b", norm(s))
    if not m: return None
    toks = {t for t in m.group(1).split() if t not in STOP and len(t) >= 4}
    return (int(m.group(2)), frozenset(toks)) if toks else None
dirs = {}
todas = pd.concat([eds[["clave", "comuna_cod", "dir_edificio"]].rename(columns={"dir_edificio": "dir"}),
                   dep[["edificio_clave", "comuna_cod", "direccion"]].rename(columns={"edificio_clave": "clave", "direccion": "dir"})]).drop_duplicates(["clave", "dir"])
for k, d in todas.groupby("clave"):
    cod = int(d.comuna_cod.iloc[0])
    for x in d.dir:
        cn = calle_num(x)
        if cn: dirs.setdefault((cod, cn[0]), set()).add((cn[1], k))
inv = rd("inventario")
inv["lat"] = pd.to_numeric(inv.lat, errors="coerce"); inv["lng"] = pd.to_numeric(inv.lng, errors="coerce")
inv = inv[inv.lat.notna() & inv.lng.notna()].copy()
hits = []
for r in inv.itertuples():
    cods = COD_DE.get(norm(r.comuna), [])
    if not cods: continue
    for campo in (r.direccion, r.titulo):
        cn = calle_num(campo) if isinstance(campo, str) else None
        if not cn: continue
        cand = {k for c in cods for toks, k in dirs.get((c, cn[0]), set()) if toks & cn[1]}
        if len(cand) == 1:
            hits.append((next(iter(cand)), r.lat, r.lng, r.type, "direccion" if campo is r.direccion else "titulo")); break
H = pd.DataFrame(hits, columns=["clave", "lat", "lng", "type", "campo"])
ub = H.groupby("clave").agg(lat=("lat", "median"), lng=("lng", "median"), n=("lat", "size"))
en_pin = ub[ub.index.isin(PIN.index)]
d_pin = hav(en_pin.lat.values, en_pin.lng.values, PIN.loc[en_pin.index, "lat"].values, PIN.loc[en_pin.index, "lng"].values)
nuevos = ub[ub.index.isin(SIN.clave)]
OUT["camino_avisos"] = {"avisos_con_pin": int(len(inv)), "avisos_que_calzan_con_un_edificio": int(len(H)),
                        "por_campo": {k: int(n) for k, n in H.campo.value_counts().items()}, "por_tipo": {k: int(n) for k, n in H.type.value_counts().items()},
                        "edificios_ubicados": int(len(ub)), "ya_tenian_punto": int(len(en_pin)), "sin_punto_que_ubicaria": int(len(nuevos)),
                        "precision_contra_los_ubicados": dist(d_pin),
                        "sin_punto_por_comuna": {RM.get(int(c), str(c)): int(n) for c, n in SIN[SIN.clave.isin(nuevos.index)].groupby("comuna_cod").size().sort_values(ascending=False).items()}}

# ── camino 2 · OpenStreetMap, muestra ────────────────────────────────────────
if CON_OSM:
    cache_path = os.path.join(C, "osm.jsonl")
    cache = {}
    if os.path.exists(cache_path):
        for l in open(cache_path, encoding="utf-8"): x = json.loads(l); cache[x["q"]] = x["r"]
    rng = np.random.default_rng(11)
    con = eds[eds.lat.notna() & eds.dir_edificio.notna()].sample(100, random_state=11)
    sin = eds[eds.lat.isna() & eds.dir_edificio.notna()]
    sin = sin.sample(100, random_state=11, weights=sin.comuna_cod.map(sin.comuna_cod.value_counts()).astype(float))
    UA = "franco-medicion-ubicacion/1.0 (uso interno, muestra de 200)"
    filas = []
    for grupo, df in (("con_punto", con), ("sin_punto", sin)):
        for e in df.itertuples():
            m = re.search(r"^(.*?)\s+(\d{1,5})\b", norm(e.dir_edificio))
            calle, num = (m.group(1), m.group(2)) if m else (norm(e.dir_edificio), None)
            q = urllib.parse.urlencode({"street": f"{num} {calle}" if num else calle, "city": RM.get(int(e.comuna_cod), ""), "country": "Chile",
                                        "format": "jsonv2", "addressdetails": 1, "limit": 1})
            if q not in cache:
                time.sleep(1.1)
                try:
                    req = urllib.request.Request(f"https://nominatim.openstreetmap.org/search?{q}", headers={"User-Agent": UA})
                    with urllib.request.urlopen(req, timeout=20) as resp: cache[q] = json.loads(resp.read().decode("utf-8"))
                except Exception as ex:
                    cache[q] = {"error": str(ex)[:120]}
                with open(cache_path, "a", encoding="utf-8") as fh: fh.write(json.dumps({"q": q, "r": cache[q]}, ensure_ascii=False) + "\n")
            r = cache[q]
            hit = r[0] if isinstance(r, list) and r else None
            hn = (hit or {}).get("address", {}).get("house_number")
            filas.append({"grupo": grupo, "clave": e.clave, "comuna": RM.get(int(e.comuna_cod)), "num": num, "hay": hit is not None,
                          "con_numero": bool(hit and hn and num and re.sub(r"\D", "", str(hn).split(";")[0]) == num),
                          "tipo": (hit or {}).get("addresstype"), "lat": float(hit["lat"]) if hit else np.nan, "lng": float(hit["lon"]) if hit else np.nan,
                          "lat_g": e.lat, "lng_g": e.lng})
    O = pd.DataFrame(filas)
    O["d"] = hav(O.lat, O.lng, O.lat_g, O.lng_g)
    res = {}
    for g, d in O.groupby("grupo"):
        res[g] = {"consultas": int(len(d)), "con_resultado": int(d.hay.sum()), "con_el_numero_exacto": int(d.con_numero.sum()),
                  "tipos": {str(k): int(n) for k, n in d.tipo.value_counts().items()}}
        if g == "con_punto":
            res[g]["precision_todos"] = dist(d[d.hay].d.values)
            res[g]["precision_con_numero_exacto"] = dist(d[d.con_numero].d.values)
    OUT["camino_osm_muestra"] = res
    O.to_pickle(os.path.join(C, "osm_muestra.pkl"))
json.dump(OUT, open(os.path.join(C, "ubicar.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(json.dumps(OUT, ensure_ascii=False, indent=1))
