# ─────────────────────────────────────────────────────────────────────────────
# VALOR CON VENTAS REALES · FASE 0 (14-dic-2026) · 02 · medir A, B, C, D y F sobre el caché de 01-bajar.py. SOLO LECTURA: no toca
# la base, lee el caché local.
#   python scripts/analisis/valor-ventas/02-medir.py <carpeta-cache>
# Deja en la carpeta: resultados.json (las tablas del documento) y valores-avisos.json (el valor por aviso unido, para 03-efecto.ts).
# ─────────────────────────────────────────────────────────────────────────────
import sys, os, re, json, math, unicodedata
import numpy as np
import pandas as pd

C = sys.argv[1]
# MODO (segunda vuelta, 14-dic-2026): «depto» = la primera vuelta (el monto del depto, sin las ventas cuyo monto incluye estacionamiento);
# «paquete» = todas las reventas con el precio del paquete (04-paquete.py); «limpia» = solo las reventas sin estacionamiento ni bodega.
MODO = sys.argv[2] if len(sys.argv) > 2 else "depto"
SUF = "" if MODO == "depto" else "-" + MODO
rd = lambda n: pd.read_pickle(os.path.join(C, n + ".pkl"))
HOY = pd.Timestamp("2026-12-14")
OUT = {}

RM = {13101: "Santiago Centro", 13134: "Santiago Oeste", 13135: "Santiago Sur", 13159: "Recoleta", 13167: "Independencia", 14107: "Quinta Normal",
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
NOMBRE_COD = {norm(v): k for k, v in RM.items()}
def cods_de_comuna(nombre):
    n = norm(nombre)
    if n == "SANTIAGO": return [13101, 13134, 13135]
    return [NOMBRE_COD[n]] if n in NOMBRE_COD else []
def nombre_aviso(cod):  # la comuna como la dice el aviso
    return "Santiago" if cod in (13101, 13134, 13135) else RM.get(cod, str(cod))

def hav(lat1, lng1, lat2, lng2):
    R = 6371000.0
    p1, p2 = np.radians(lat1), np.radians(lat2)
    dp, dl = p2 - p1, np.radians(lng2 - lng1)
    a = np.sin(dp / 2) ** 2 + np.cos(p1) * np.cos(p2) * np.sin(dl / 2) ** 2
    return 2 * R * np.arcsin(np.sqrt(a))

def q(x, p):
    x = np.asarray([v for v in x if v is not None and np.isfinite(v)])
    return float(np.quantile(x, p)) if len(x) else None
def r1(x, d=1): return None if x is None else round(float(x), d)

# ── los insumos ─────────────────────────────────────────────────────────────
eds = rd("edificios")
eds["lat"] = pd.to_numeric(eds.lat, errors="coerce"); eds["lng"] = pd.to_numeric(eds.lng, errors="coerce")
dep = rd("deptos")
dep["calidad"] = pd.to_numeric(dep.calidad, errors="coerce")
cal_mode = dep.dropna(subset=["calidad"]).groupby("edificio_clave").calidad.agg(lambda s: int(s.mode().iloc[0]))
eds["calidad"] = eds.clave.map(cal_mode)
def tramo_anio(a):
    if a is None or not np.isfinite(a): return "s/a"
    a = int(a)
    return "<1980" if a < 1980 else "1980-94" if a < 1995 else "1995-04" if a < 2005 else "2005-14" if a < 2015 else "2015+"
eds["tramo"] = pd.to_numeric(eds.anio_construccion, errors="coerce").map(tramo_anio)
E = eds.set_index("clave")

v = rd("ventas")
for c in ("fecha_inscripcion", "fecha_escritura"): v[c] = pd.to_datetime(v[c], errors="coerce")
v["t"] = v.fecha_escritura.where((v.fecha_escritura >= "1990-01-01") & (v.fecha_escritura <= v.fecha_inscripcion), v.fecha_inscripcion)
for c in ("uf_m2", "sup_m2", "monto_uf", "uf_equiv"): v[c] = pd.to_numeric(v[c], errors="coerce")
v = v[(v.uf_m2 > 0) & v.t.notna() & v.fecha_inscripcion.notna()].copy()
CORTE = v.fecha_inscripcion.max()
OUT["corte"] = {"ultima_inscripcion": str(CORTE.date()), "ventas_limpias_con_uf_m2": int(len(v)),
                "reventas": int((v.clase == "reventa").sum())}
rev = v[v.clase == "reventa"].copy()

# ── B.1 estacionamiento y bodega dentro del monto ───────────────────────────
inc = rev.monto_incluye_estac_bodega.fillna(False).astype(bool)
con = rev.con_estac_bodega.fillna(False).astype(bool)
ult24 = rev.t >= CORTE - pd.DateOffset(months=24)
# Cuánto inflan: dentro del mismo edificio y año, la mediana con el monto que los incluye contra la que no.
g = rev[ult24 | True].assign(inc=inc, anio=rev.t.dt.year).groupby(["edificio_clave", "anio", "inc"]).uf_m2.median().unstack("inc").dropna()
ratio = (g[True] / g[False]) if len(g) and True in g and False in g else pd.Series(dtype=float)
OUT["estac_bodega"] = {
    "reventas": int(len(rev)), "con_estac_bodega": int(con.sum()), "monto_los_incluye": int(inc.sum()),
    "ultimos_24m": {"reventas": int(ult24.sum()), "monto_los_incluye": int((inc & ult24).sum())},
    "celdas_edificio_anio_comparables": int(len(ratio)),
    "inflacion_uf_m2_mediana_pct": r1((ratio.median() - 1) * 100), "p25_pct": r1((ratio.quantile(.25) - 1) * 100), "p75_pct": r1((ratio.quantile(.75) - 1) * 100),
}
FACTOR_INC = float(ratio.median()) if len(ratio) >= 200 else 1.0

# ── B.2 el índice de ventas repetidas por comuna ────────────────────────────
v["trim"] = v.t.dt.year * 4 + (v.t.dt.month - 1) // 3
T0 = 2008 * 4
def pares_de(df):
    df = df.sort_values(["comuna_cod", "manzana", "predio", "t"])
    key = df.comuna_cod.astype(str) + "|" + df.manzana.astype(str) + "|" + df.predio.astype(str)
    same = key.values[1:] == key.values[:-1]
    a, b = df.iloc[:-1][same], df.iloc[1:][same]
    gap = (b.t.values - a.t.values).astype("timedelta64[D]").astype(int)
    supok = np.abs(b.sup_m2.values / a.sup_m2.values - 1) <= 0.05
    lr = np.log(b.uf_m2.values / a.uf_m2.values)
    m = (gap >= 180) & (gap <= 15 * 365) & supok & (np.abs(lr) <= 1.0) & (a.trim.values >= T0)
    return pd.DataFrame({"comuna_cod": b.comuna_cod.values[m], "q1": a.trim.values[m], "q2": b.trim.values[m], "lr": lr[m], "t2": b.t.values[m],
                         "ins2": b.fecha_inscripcion.values[m]})
vv = v[~v.monto_incluye_estac_bodega.fillna(False).astype(bool)]
PARES = pares_de(vv)  # el índice es el mismo en los tres modos: mide cuánto cambia el precio, no qué incluye
# El grupo de cada reventa y el precio del paquete (04-paquete.py).
PQ = rd("paquete")[["clave", "g", "uf_paq"]]
v = v.merge(PQ, on="clave", how="left")
if MODO == "paquete":
    base = v[(v.clase == "reventa") & v.uf_paq.notna()].copy()
    base["uf_m2"] = base.uf_paq / base.sup_m2
elif MODO == "limpia":
    base = v[(v.clase == "reventa") & (v.g == 1)].copy()
else:
    base = v[(v.clase == "reventa") & ~v.monto_incluye_estac_bodega.fillna(False).astype(bool)].copy()
def bmn(p, qmax):
    p = p[(p.q2 <= qmax)]
    if len(p) < 30: return None
    n = qmax - T0 + 1
    X = np.zeros((len(p), n)); X[np.arange(len(p)), p.q2.values - T0] = 1; X[np.arange(len(p)), p.q1.values - T0] -= 1
    X = X[:, 1:]  # el primer trimestre es la base
    beta, *_ = np.linalg.lstsq(X, p.lr.values, rcond=None)
    idx = np.concatenate([[0.0], beta])
    return idx  # log-índice por trimestre desde T0
def indices(corte_ins):
    """Índices por comuna con los pares cuya segunda venta se inscribió antes de corte_ins − 6 meses (el rezago); planos después."""
    lim = corte_ins - pd.DateOffset(months=6)
    qmax = lim.year * 4 + (lim.month - 1) // 3 - 1  # el último trimestre COMPLETO antes del límite
    p = PARES[pd.to_datetime(PARES.ins2) < lim]
    rm = bmn(p, qmax)
    out = {}
    for c, pc in p.groupby("comuna_cod"):
        out[c] = (bmn(pc, qmax) if len(pc) >= 300 else None, len(pc))
    return rm, out, qmax
def factor(idxs, cod, q_desde, q_hasta):
    rm, por, qmax = idxs
    ix = por.get(cod, (None, 0))[0]
    ix = rm if ix is None else ix
    a, b = min(max(q_desde, T0), qmax) - T0, min(max(q_hasta, T0), qmax) - T0
    return math.exp(ix[b] - ix[a])

IDX_HOY = indices(CORTE)
pares_por_comuna = PARES.groupby("comuna_cod").size()
rm_ix = IDX_HOY[0]; qmax = IDX_HOY[2]
def anual(ix, q_hasta, años=1): return (math.exp(ix[q_hasta - T0] - ix[q_hasta - T0 - 4 * años]) ** (1 / años) - 1) * 100
OUT["indice"] = {
    "trimestre_ultimo_estimado": f"{qmax // 4}T{qmax % 4 + 1}", "pares_total": int(len(PARES)),
    "rm_var_12m_pct": r1(anual(rm_ix, qmax)), "rm_var_anual_5a_pct": r1(anual(rm_ix, qmax, 5)),
    "por_comuna": {nombre_aviso(c) if c not in (13101, 13134, 13135) else RM[c]: {"pares": int(pares_por_comuna.get(c, 0)),
                    "indice_propio": IDX_HOY[1].get(c, (None, 0))[0] is not None,
                    "var_12m_pct": r1(anual(IDX_HOY[1][c][0], qmax)) if IDX_HOY[1].get(c, (None, 0))[0] is not None else None}
                   for c in sorted(pares_por_comuna.index)},
}

# ── la cascada ──────────────────────────────────────────────────────────────
def banda_sup(s):
    return "<40" if s < 40 else "40-55" if s < 55 else "55-75" if s < 75 else "75-100" if s < 100 else "100+"
R = base
R["tramo"] = R.edificio_clave.map(E.tramo).fillna("s/a")
R["calidad"] = R.edificio_clave.map(E.calidad)
R["banda"] = R.sup_m2.map(banda_sup)
R = R.sort_values("fecha_inscripcion")
por_ed = {k: g for k, g in R.groupby("edificio_clave")}
por_cb = {k: g for k, g in R.groupby(["comuna_cod", "banda"])}
por_c = {k: g for k, g in R.groupby("comuna_cod")}
# Vecinos parecidos (solo edificios con punto): ≤ 1.000 m, mismo tramo de año y misma calidad.
pin = eds.dropna(subset=["lat", "lng"]).reset_index(drop=True)
VECINOS = {}
for (tr, ca), gq in pin.groupby(["tramo", "calidad"]):
    la, ln, cl = gq.lat.values, gq.lng.values, gq.clave.values
    for i in range(len(gq)):
        d = hav(la[i], ln[i], la, ln)
        VECINOS[cl[i]] = cl[(d <= 1000) & (cl != cl[i])].tolist()
MIN = {"N1": 3, "N2": 5, "N3": 10, "N4": 10}

def valor(ed_clave, cod, sup, T, conoce_hasta, idxs, excluir=None):
    """El UF/m² de reventas llevado a la fecha T. Usa solo ventas inscritas antes de `conoce_hasta` y escrituradas en los 24 meses
    anteriores a T. Devuelve (nivel, n, valor)."""
    desde = T - pd.DateOffset(months=24)
    qT = T.year * 4 + (T.month - 1) // 3
    def med(g):
        if g is None or not len(g): return 0, None
        g = g[(g.fecha_inscripcion < conoce_hasta) & (g.t >= desde) & (g.t <= T)]
        if excluir is not None: g = g[g.clave != excluir]
        if not len(g): return 0, None
        adj = g.uf_m2.values * np.array([factor(idxs, cod, qq, qT) for qq in g.trim.values])
        return len(adj), float(np.median(adj))
    n, x = med(por_ed.get(ed_clave)) if ed_clave else (0, None)
    if n >= MIN["N1"]: return "N1", n, x
    if ed_clave and ed_clave in VECINOS:
        vec = VECINOS[ed_clave]
        if vec:
            g = pd.concat([por_ed[k] for k in vec if k in por_ed]) if any(k in por_ed for k in vec) else None
            n, x = med(g)
            if n >= MIN["N2"]: return "N2", n, x
    n, x = med(por_cb.get((cod, banda_sup(sup))))
    if n >= MIN["N3"]: return "N3", n, x
    n, x = med(por_c.get(cod))
    if n >= MIN["N4"]: return "N4", n, x
    return "sin", 0, None

# ── A · el puente aviso-edificio ────────────────────────────────────────────
av = rd("avisos")
sp = pd.json_normalize(av.scraped_properties)
av = pd.concat([av.drop(columns=["scraped_properties"]).reset_index(drop=True), sp.add_prefix("sp_")], axis=1)
av["lat"] = pd.to_numeric(av.sp_lat, errors="coerce"); av["lng"] = pd.to_numeric(av.sp_lng, errors="coerce")
av["m2"] = pd.to_numeric(av.sp_superficie_m2, errors="coerce")
av["cods"] = av.sp_comuna.map(cods_de_comuna)
# Lo que dice el aviso del estacionamiento: los campos estacionamientos/bodegas vienen vacíos; solo el título lo dice, a veces.
def sin_tildes(t):
    return unicodedata.normalize("NFKD", str(t or "")).encode("ascii", "ignore").decode().upper()
def estac_titulo(t):
    t = re.sub(r"\bESTAC(ION)?\.? ?CENTRAL", "", sin_tildes(t))  # «Estac. Central» es la comuna
    if re.search(r"\bSIN ESTAC", t): return "sin"
    if re.search(r"ESTACIONAMI|\bESTAC\b|\bESTACS\b|\b\d+ ?EST\b|\+ ?E\b|\bE ?\+|\bC/E\b|\bESTC\b|\d ?D\W+\d ?B\W+\d ?E\b", t): return "con"
    return "no dice"
av["estac"] = av.sp_titulo.map(estac_titulo) if "sp_titulo" in av else "no dice"
av["bodega_tit"] = av.sp_titulo.map(lambda t: bool(re.search(r"\bBODEGA|\bBOD\b", sin_tildes(t)))) if "sp_titulo" in av else False
OUT["aviso_estac"] = {"avisos": int(len(av)), "campo_estacionamientos_con_dato": int(pd.to_numeric(av.get("sp_estacionamientos"), errors="coerce").notna().sum()) if "sp_estacionamientos" in av else 0,
                      "campo_bodegas_con_dato": int(pd.to_numeric(av.get("sp_bodegas"), errors="coerce").notna().sum()) if "sp_bodegas" in av else 0,
                      "titulo": {k: int(n) for k, n in av.estac.value_counts().items()}, "titulo_bodega": int(av.bodega_tit.sum())}
av["radio_m2"] = av.venta.map(lambda x: (x or {}).get("precioM2UF") if (x or {}).get("fuente") == "radio" else None)
av["radio_n"] = av.venta.map(lambda x: (x or {}).get("n") or 0)
av["precio_uf"] = pd.to_numeric(av.precio_uf, errors="coerce")
best_d, best_k, second_d = [], [], []
for i, r in av.iterrows():
    cand = pin[pin.comuna_cod.isin(r.cods)] if r.cods else pin.iloc[0:0]
    if not len(cand) or not np.isfinite(r.lat):
        best_d.append(np.inf); best_k.append(None); second_d.append(np.inf); continue
    d = hav(r.lat, r.lng, cand.lat.values, cand.lng.values)
    o = np.argsort(d)
    best_d.append(d[o[0]]); best_k.append(cand.clave.values[o[0]]); second_d.append(d[o[1]] if len(o) > 1 else np.inf)
av["d1"], av["ed"], av["d2"] = best_d, best_k, second_d
# Por dirección: solo los avisos que traen calle y número.
STOP = {"AV", "AVENIDA", "CALLE", "PASAJE", "PJE", "DEPARTAMENTO", "DEPTO", "DPTO", "EN", "DE", "DEL", "LA", "LAS", "LOS", "EL", "EST", "BOD", "DP"}
def calle_num(s):
    m = re.search(r"([A-Z][A-Z ]{2,}?)\s+(\d{1,5})\b", norm(s))
    if not m: return None
    toks = {t for t in m.group(1).split() if t not in STOP and len(t) >= 4}
    return (int(m.group(2)), frozenset(toks)) if toks else None
dirs = {}
for k, d in pd.concat([eds[["clave", "comuna_cod", "dir_edificio"]].rename(columns={"dir_edificio": "dir"}),
                       dep[["edificio_clave", "comuna_cod", "direccion"]].rename(columns={"edificio_clave": "clave", "direccion": "dir"})]).drop_duplicates(["clave", "dir"]).groupby("clave"):
    cn = {calle_num(x) for x in d.dir if calle_num(x)}
    for num, toks in cn:
        dirs.setdefault((int(d.comuna_cod.iloc[0]), num), []).append((toks, k))
def por_direccion(r):
    cn = calle_num(r.sp_direccion) if isinstance(r.sp_direccion, str) else None
    if not cn: return None
    hits = {k for c in r.cods for toks, k in dirs.get((c, cn[0]), []) if toks & cn[1]}
    return next(iter(hits)) if len(hits) == 1 else None
av["ed_dir"] = av.apply(por_direccion, axis=1)
av["con_numero"] = av.sp_direccion.map(lambda s: bool(calle_num(s)) if isinstance(s, str) else False)
A = []
for com, g in av.groupby("sp_comuna"):
    cods = cods_de_comuna(com)
    A.append({"comuna": com, "avisos": int(len(g)), "edificios": int(eds.comuna_cod.isin(cods).sum()), "edificios_con_punto": int(pin.comuna_cod.isin(cods).sum()),
              "pin_10m": int((g.d1 <= 10).sum()), "pin_30m": int((g.d1 <= 30).sum()), "pin_50m": int((g.d1 <= 50).sum()),
              "pin_30m_sin_ambiguedad": int(((g.d1 <= 30) & (g.d2 > 30)).sum()),
              "con_numero": int(g.con_numero.sum()), "por_direccion": int(g.ed_dir.notna().sum()),
              "por_direccion_y_no_por_pin": int((g.ed_dir.notna() & ~(g.d1 <= 30)).sum())})
A.sort(key=lambda x: -x["avisos"])
OUT["A"] = {"por_comuna": A, "total": {k: int(sum(x[k] for x in A)) for k in A[0] if k != "comuna"},
            "edificios_total": int(len(eds)), "edificios_con_punto": int(len(pin)), "edificios_sin_punto": int(len(eds) - len(pin))}
# El pin y la dirección coinciden? (validación del pin donde hay las dos)
ambos = av[av.ed_dir.notna() & (av.d1 <= 30)]
OUT["A"]["pin_vs_direccion"] = {"con_los_dos": int(len(ambos)), "mismo_edificio": int((ambos.ed == ambos.ed_dir).sum())}
# Unido = pin a ≤ 30 m sin otro edificio a ≤ 30 m; si no, la dirección.
av["unido"] = np.where((av.d1 <= 30) & (av.d2 > 30), av.ed, av.ed_dir)
U = av[av.unido.notna()].copy()

# ── B · el valor de cada aviso unido, hoy ───────────────────────────────────
filas = []
for _, r in U.iterrows():
    cod = int(E.comuna_cod.get(r.unido))
    if not (r.m2 > 0): continue
    niv, n, x = valor(r.unido, cod, r.m2, HOY, HOY, IDX_HOY)
    filas.append({"aviso_id": r.aviso_id, "comuna": r.sp_comuna, "cod": cod, "ed": r.unido, "m2": float(r.m2), "precio_uf": float(r.precio_uf),
                  "nivel": niv, "n": int(n), "ventas_m2": x, "radio_m2": r.radio_m2, "radio_n": int(r.radio_n),
                  "nivel_activo": r.nivel_activo, "testigo": r.valor_medio_testigo, "valor_medio_uf": r.valor_medio_uf, "estac": r.estac})
B = pd.DataFrame(filas)
OUT["B"] = {"avisos_unidos": int(len(B)),
            "por_nivel": {k: {"avisos": int((B.nivel == k).sum()), "ventas_mediana": r1(B[B.nivel == k].n.median(), 0), "ventas_p10": r1(B[B.nivel == k].n.quantile(.1), 0)} for k in ["N1", "N2", "N3", "N4", "sin"]},
            "por_comuna_nivel": B.groupby(["comuna", "nivel"]).size().unstack(fill_value=0).to_dict(orient="index")}

# ── C · contra el radio de avisos ───────────────────────────────────────────
Bc = B[B.ventas_m2.notna() & B.radio_m2.notna()].copy()
Bc["dif"] = Bc.ventas_m2 / Bc.radio_m2 - 1
Bc["dif_publicado"] = (Bc.precio_uf / Bc.m2) / Bc.ventas_m2 - 1
def resumen(d, col="dif"):
    x = d[col].values * 100
    return {"avisos": int(len(d)), "mediana": r1(np.median(x)), "p10": r1(np.quantile(x, .1)), "p90": r1(np.quantile(x, .9)),
            "mas_10": int((np.abs(x) > 10).sum()), "mas_20": int((np.abs(x) > 20).sum())}
OUT["C"] = {"ventas_vs_radio": {**{c: resumen(g) for c, g in Bc.groupby("comuna")}, "total": resumen(Bc)},
            "ventas_vs_radio_N1": resumen(Bc[Bc.nivel == "N1"]) if (Bc.nivel == "N1").any() else None,
            "ventas_vs_radio_por_titulo": {k: resumen(g) for k, g in Bc.groupby("estac") if len(g) >= 5},
            "publicado_vs_ventas_por_titulo": {k: resumen(g, "dif_publicado") for k, g in Bc.groupby("estac") if len(g) >= 5},
            "publicado_vs_ventas": {**{c: resumen(g, "dif_publicado") for c, g in Bc.groupby("comuna")}, "total": resumen(Bc, "dif_publicado")}}

# ── D · la prueba: error contra ventas reales (últimos 12 meses) ────────────
TEST_DESDE = CORTE - pd.DateOffset(months=12)
test = R[(R.fecha_inscripcion > TEST_DESDE)].copy()
IDX_D = indices(TEST_DESDE)  # el índice que se conocía al empezar la prueba (pares inscritos 6 meses antes), plano después
err = []
for _, s in test.iterrows():
    niv, n, x = valor(s.edificio_clave, int(s.comuna_cod), float(s.sup_m2), s.t, s.t, IDX_D, excluir=s.clave)
    if x is None: err.append((s.clave, int(s.comuna_cod), niv, 0, None)); continue
    err.append((s.clave, int(s.comuna_cod), niv, n, x / s.uf_m2 - 1))
D = pd.DataFrame(err, columns=["clave", "cod", "nivel", "n", "e"]).merge(PQ[["clave", "g"]], on="clave", how="left")
D["comuna"] = D.cod.map(lambda c: RM.get(c, str(c)))
def err_res(d):
    e = d.e.dropna().abs() * 100
    return {"ventas": int(len(d)), "con_valor": int(len(e)), "error_mediano_abs": r1(e.median()), "dentro_10": r1((e <= 10).mean() * 100), "dentro_20": r1((e <= 20).mean() * 100),
            "sesgo_mediano": r1(d.e.dropna().median() * 100)}
OUT["D"] = {"prueba": {"desde_inscripcion": str(TEST_DESDE.date()), "hasta": str(CORTE.date()), "reventas_limpias": int(len(test)),
                       "sin_monto_que_incluye_estac": "excluidas de la prueba y de la base"},
            "total": err_res(D), "por_nivel": {k: err_res(g) for k, g in D.groupby("nivel")},
            "por_comuna": {c: err_res(g) for c, g in D.groupby("comuna") if len(g) >= 30},
            "por_comuna_nivel": {f"{c} · {k}": err_res(g) for (c, k), g in D.groupby(["comuna", "nivel"]) if len(g) >= 30},
            "por_grupo": {str(int(k)): err_res(g) for k, g in D.groupby("g")},
            "por_grupo_nivel": {f"{int(a)} · {k}": err_res(g) for (a, k), g in D.groupby(["g", "nivel"]) if len(g) >= 30}}
OUT["D"]["prueba"]["modo"] = MODO
D.to_pickle(os.path.join(C, f"D_ventas{SUF}.pkl"))

# ── D bis · el método de hoy (radio de avisos) contra las mismas ventas ─────
try:
    L = rd("listados"); LP = rd("listados_precios"); UFd = rd("uf_diaria")
    ufm = dict(zip(pd.to_datetime(UFd.fecha).dt.date, pd.to_numeric(UFd.valor)))
    L["created_at"] = pd.to_datetime(L.created_at, utc=True, errors="coerce").dt.tz_localize(None)
    L["scraped_at"] = pd.to_datetime(L.scraped_at, utc=True, errors="coerce").dt.tz_localize(None)
    L["lat"] = pd.to_numeric(L.lat, errors="coerce"); L["lng"] = pd.to_numeric(L.lng, errors="coerce"); L["sup"] = pd.to_numeric(L.superficie_m2, errors="coerce")
    L = L.dropna(subset=["lat", "lng", "sup", "created_at", "scraped_at"])
    L = L[(L.sup >= 15) & (L.sup <= 300)]
    LP["visto_en"] = pd.to_datetime(LP.visto_en, utc=True, errors="coerce").dt.tz_localize(None)
    LP = LP.sort_values(["property_id", "visto_en"])
    hist = {k: g for k, g in LP.groupby("property_id")}
    def en_uf(precio, moneda, dia):
        p = float(precio)
        if moneda == "UF": return p
        u = ufm.get(dia) or ufm.get(max([d for d in ufm if d <= dia], default=None))
        return p / u if u else None
    def precio_en(row, t):
        h = hist.get(row.id)
        if h is not None:
            h = h[h.visto_en <= t]
            if len(h): x = h.iloc[-1]; return en_uf(x.precio, x.moneda, x.visto_en.date())
        return en_uf(row.precio, row.moneda, row.scraped_at.date())
    sub = test[(test.t >= pd.Timestamp("2026-04-15")) & test.edificio_clave.isin(pin.clave)].copy()
    filas = []
    for _, s in sub.iterrows():
        e = E.loc[s.edificio_clave]
        act = L[(L.created_at <= s.t) & (L.scraped_at >= s.t)]
        d = hav(e.lat, e.lng, act.lat.values, act.lng.values)
        best = None
        for rad in (500, 750, 1000, 1500, 2000):
            c = act[d <= rad]
            f = c[(c.sup >= s.sup_m2 * .7) & (c.sup <= s.sup_m2 * 1.3)]
            if len(f) < 4: f = c
            if not len(f): continue
            ppm = np.array([precio_en(x, s.t) for x in f.itertuples()], dtype=float) / f.sup.values
            ppm = ppm[np.isfinite(ppm)]
            if len(ppm) >= 4:
                q1, q3 = np.quantile(ppm, [.25, .75]); ppm = ppm[(ppm >= q1 - 1.5 * (q3 - q1)) & (ppm <= q3 + 1.5 * (q3 - q1))]
            if len(ppm) >= 5 and (best is None or len(ppm) > best[0]): best = (len(ppm), float(np.median(ppm)), rad)
            if best and best[0] >= 20: break
        filas.append({"clave": s.clave, "cod": int(s.comuna_cod), "radio": best[1] if best else None, "n": best[0] if best else 0, "real": float(s.uf_m2)})
    Dh = pd.DataFrame(filas).merge(D[["clave", "e", "nivel", "g"]], on="clave", how="left")
    Dh["e_radio"] = Dh.radio / Dh.real - 1
    Dh["comuna"] = Dh.cod.map(lambda c: RM.get(c, str(c)))
    Dh.to_pickle(os.path.join(C, f"D_hoy{SUF}.pkl"))
    both = Dh[Dh.e_radio.notna() & Dh.e.notna()]
    def lado(d, col):
        e = d[col].abs() * 100
        return {"ventas": int(len(d)), "error_mediano_abs": r1(e.median()), "dentro_10": r1((e <= 10).mean() * 100), "dentro_20": r1((e <= 20).mean() * 100), "sesgo_mediano": r1(d[col].median() * 100)}
    OUT["D_hoy"] = {"subconjunto": "reventas limpias con escritura desde el 15-abr-2026 en edificios con punto (Santiago y Ñuñoa)",
                    "ventas": int(len(sub)), "con_los_dos_valores": int(len(both)),
                    "radio_de_avisos": lado(both, "e_radio"), "ventas_reales": lado(both, "e"),
                    "por_comuna": {c: {"radio": lado(g, "e_radio"), "ventas": lado(g, "e")} for c, g in both.groupby("comuna") if len(g) >= 20},
                    "por_nivel_ventas": {k: {"radio": lado(g, "e_radio"), "ventas": lado(g, "e")} for k, g in both.groupby("nivel") if len(g) >= 20},
                    "por_grupo": {str(int(k)): {"radio": lado(g, "e_radio"), "ventas": lado(g, "e")} for k, g in both.groupby("g") if len(g) >= 20}}
except FileNotFoundError as ex:
    OUT["D_hoy"] = {"error": f"sin caché de listados: {ex}"}

# ── F · el error por comuna y nivel para el rango ───────────────────────────
OUT["F"] = {f"{k}": {"p50_abs": r1(g.e.dropna().abs().quantile(.5) * 100), "p80_abs": r1(g.e.dropna().abs().quantile(.8) * 100), "ventas": int(g.e.notna().sum())}
            for k, g in D.groupby("nivel")}
json.dump(OUT, open(os.path.join(C, f"resultados{SUF}.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1, default=str)
B.to_json(os.path.join(C, f"valores-avisos{SUF}.json"), orient="records", force_ascii=False)
print(json.dumps(OUT, ensure_ascii=False, indent=1, default=str)[:6000])
