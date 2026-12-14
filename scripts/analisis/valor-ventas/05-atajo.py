# ─────────────────────────────────────────────────────────────────────────────
# VALOR CON VENTAS REALES · TERCERA VUELTA (14-dic-2026) · 05 · el atajo por comuna: corregir el radio de avisos por la brecha
# entre lo publicado y lo cerrado de su comuna y tipología, sin el puente aviso-edificio. SOLO LECTURA sobre el caché.
#   python scripts/analisis/valor-ventas/05-atajo.py <carpeta-cache>
# Requiere: inventario.pkl (01-bajar.py inventario), ventas.pkl, paquete.pkl (04), uf_diaria.pkl y D_hoy-paquete.pkl (02, modo paquete).
# Deja: atajo.json (las tablas) y factores-atajo.json (el factor por comuna y tipología para 06-efecto-atajo.ts).
#
# Definiciones:
#   · tipología = tramo de superficie (<40, 40-55, 55-75, 75-100, 100+), la misma banda del nivel N3 de la cascada;
#   · publicado = UF/m² del último precio de cada aviso usado en venta, vivo en algún momento de la ventana (creado antes de que
#     termine, visto por última vez después de que empieza); el precio en pesos se pasa a UF con la UF de su último día visto;
#   · cerrado = UF/m² del paquete (04-paquete.py) de las reventas escrituradas en la ventana e inscritas antes de `conoce`;
#   · brecha de la celda = mediana publicada / mediana cerrada; la de la comuna = promedio geométrico de sus celdas, pesado por los
#     avisos activos de cada celda. Celda válida con 15 avisos y 15 ventas o más.
# ─────────────────────────────────────────────────────────────────────────────
import sys, os, json
import numpy as np, pandas as pd

C = sys.argv[1]
rd = lambda n: pd.read_pickle(os.path.join(C, n + ".pkl"))
rng = np.random.default_rng(7)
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
BANDAS = ["<40", "40-55", "55-75", "75-100", "100+"]
def banda(s):
    s = np.asarray(s, dtype=float)
    return np.select([s < 40, s < 55, s < 75, s < 100], BANDAS[:4], "100+")
MIN_CELDA = 15

# ── los avisos usados en venta, todas las comunas ───────────────────────────
inv = rd("inventario")
inv = inv[(inv.type == "venta") & (inv.condicion == "usado")].copy()
for c in ("created_at", "scraped_at"): inv[c] = pd.to_datetime(inv[c], format="ISO8601", utc=True, errors="coerce").dt.tz_localize(None)
inv["m2"] = pd.to_numeric(inv.superficie_m2, errors="coerce"); inv["precio"] = pd.to_numeric(inv.precio, errors="coerce")
u = rd("uf_diaria"); u["fecha"] = pd.to_datetime(u.fecha); u = u.sort_values("fecha")
inv = inv.dropna(subset=["created_at", "scraped_at", "m2", "precio"])
inv["k"] = inv.scraped_at.dt.normalize()
inv = pd.merge_asof(inv.sort_values("k"), u.rename(columns={"fecha": "dia", "valor": "uf"}).assign(uf=lambda d: pd.to_numeric(d.uf)),
                    left_on="k", right_on="dia", direction="backward")
inv["precio_uf"] = np.where(inv.moneda == "UF", inv.precio, inv.precio / inv.uf)
inv = inv[(inv.m2 >= 15) & (inv.m2 <= 300) & inv.precio_uf.between(300, 100000)].copy()
inv["ppm"] = inv.precio_uf / inv.m2
inv["banda"] = banda(inv.m2)
lo, hi = inv.groupby("comuna").ppm.transform(lambda s: s.quantile(.01)), inv.groupby("comuna").ppm.transform(lambda s: s.quantile(.99))
inv = inv[(inv.ppm >= lo) & (inv.ppm <= hi)]
ACT = inv[inv.is_active.fillna(False).astype(bool)]
OUT["inventario"] = {"avisos_usados_venta": int(len(inv)), "activos": int(len(ACT)), "desde": str(inv.created_at.min().date())}

# ── las reventas con el paquete ──────────────────────────────────────────────
v = rd("ventas").merge(rd("paquete")[["clave", "g", "uf_paq"]], on="clave", how="inner")
v = v[v.clase == "reventa"].copy()
v["t"] = pd.to_datetime(v.fecha_escritura, errors="coerce"); v["fi"] = pd.to_datetime(v.fecha_inscripcion, errors="coerce")
v["sup"] = pd.to_numeric(v.sup_m2, errors="coerce")
v = v[(v.sup > 0) & v.uf_paq.notna() & v.t.notna()].copy()
v["ppm"] = v.uf_paq / v.sup
v["comuna"] = v.comuna_cod.map(lambda c: RM.get(int(c)))
v["banda"] = banda(v.sup)
v = v[v.comuna.notna()]

def celdas(desde, hasta, conoce, boot=0):
    a = inv[(inv.created_at <= hasta) & (inv.scraped_at >= desde)]
    s = v[(v.t >= desde) & (v.t <= hasta) & (v.fi <= conoce)]
    ga, gs = a.groupby(["comuna", "banda"]).ppm, s.groupby(["comuna", "banda"]).ppm
    t = pd.DataFrame({"n_av": ga.size(), "pub": ga.median(), "n_v": gs.size(), "cierre": gs.median()}).dropna()
    t = t[(t.n_av >= MIN_CELDA) & (t.n_v >= MIN_CELDA)].copy()
    t["f"] = t.pub / t.cierre
    if boot:
        A = {k: g.values for k, g in a.groupby(["comuna", "banda"]).ppm}; S = {k: g.values for k, g in s.groupby(["comuna", "banda"]).ppm}
        t["boot"] = [np.array([np.median(rng.choice(A[k], len(A[k]))) / np.median(rng.choice(S[k], len(S[k]))) for _ in range(boot)]) for k in t.index]
    return t

peso = ACT.groupby(["comuna", "banda"]).size()
def por_comuna(t, boot=False):
    out = {}
    for com, g in t.groupby(level=0):
        w = peso.reindex(g.index).fillna(1).values.astype(float)
        f = float(np.exp(np.average(np.log(g.f.values), weights=w)))
        x = {"brecha_pct": r1((f - 1) * 100), "f": round(f, 4), "celdas": int(len(g)), "ventas": int(g.n_v.sum()), "avisos": int(g.n_av.sum()),
             "bandas": {b: round(float(r.f), 4) for (_, b), r in g.iterrows()}}
        if boot:
            B = np.exp(np.average(np.log(np.vstack(g.boot.values)), axis=0, weights=w))
            x["ic90_pct"] = [r1((np.quantile(B, .05) - 1) * 100), r1((np.quantile(B, .95) - 1) * 100)]
        out[com] = x
    return out

# ── 1 · la brecha por comuna con el paquete (ventana abr–sep 2026) ──────────
T_ULT = (pd.Timestamp("2026-04-01"), pd.Timestamp("2026-09-30"), v.fi.max())
cel = celdas(*T_ULT, boot=300)
BR = por_comuna(cel, boot=True)
OUT["brecha_por_comuna"] = {"ventana_escritura": "01-abr a 30-sep 2026", "conoce_hasta": str(v.fi.max().date()), "por_comuna": BR,
                            "comunas": len(BR), "avisos_activos_cubiertos": int(ACT.comuna.isin(BR).sum()), "avisos_activos": int(len(ACT)),
                            "mediana_brecha_pct": r1(np.median([x["brecha_pct"] for x in BR.values()]))}
json.dump({c: {"f": x["f"], "bandas": x["bandas"]} for c, x in BR.items()}, open(os.path.join(C, "factores-atajo.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)

# ── 1b · comuna y tipología contra edificio, donde hay puente (Santiago y Ñuñoa) ──
# Mismas ventas de prueba (jul–oct), mismo radio reconstruido de 2 km: se corrige con el factor por edificio (calibrado en abr–jun con
# las ventas de cada edificio) o con el factor de comuna y tipología (abr–jun, sin puente).
Dh = rd("D_hoy-paquete").drop(columns=["comuna"], errors="ignore").merge(v[["clave", "t", "banda", "comuna"]], on="clave", how="inner")
Dh = Dh[Dh.radio.notna() & Dh.e.notna()]
cal, pru = Dh[Dh.t < "2026-07-01"], Dh[Dh.t >= "2026-07-01"].copy()
k_ed = {c: float(np.median(cal[cal.cod == c].radio / cal[cal.cod == c].real)) for c in cal.cod.unique()}
cel_cal = celdas(pd.Timestamp("2026-04-01"), pd.Timestamp("2026-06-30"), pd.Timestamp("2026-07-01"))
BRc = por_comuna(cel_cal)
def f_ct(com, b, br, celd):
    if (com, b) in celd.index: return float(celd.loc[(com, b), "f"])
    return br[com]["f"] if com in br else np.nan
pru["e_ed"] = pru.radio / pru.cod.map(k_ed) / pru.real - 1
pru["e_ct"] = pru.radio / np.array([f_ct(c, b, BRc, cel_cal) for c, b in zip(pru.comuna, pru.banda)]) / pru.real - 1
pru["e_crudo"] = pru.radio / pru.real - 1
def lado(e):
    e = pd.Series(e).dropna(); a = e.abs() * 100
    return {"ventas": int(len(e)), "error_mediano_abs": r1(a.median()), "dentro_10": r1((a <= 10).mean() * 100), "dentro_20": r1((a <= 20).mean() * 100), "sesgo": r1(e.median() * 100)}
OUT["metodo_comuna_vs_edificio"] = {"prueba": "ventas escrituradas jul-oct 2026 en edificios con punto; radio de 2 km reconstruido; calibración abr-jun",
    "radio_crudo": lado(pru.e_crudo), "corregido_por_edificio": lado(pru.e_ed), "corregido_por_comuna_y_tipologia": lado(pru.e_ct), "ventas_reales": lado(pru.e),
    "por_comuna": {c: {"edificio": lado(g.e_ed), "comuna_tipologia": lado(g.e_ct), "ventas": lado(g.e)} for c, g in pru.groupby("comuna")}}

# ── 2 · el error del radio corregido por comuna, todas las comunas ──────────
# Sin la ubicación de la venta no hay radio de 2 km: se usa el «radio comunal», la mediana publicada de su comuna y tipología con
# los avisos vivos el día de la escritura. Calibración abr-jun (lo que se sabía el 01-jul), prueba jul-oct.
A = {k: (g.created_at.values, g.scraped_at.values, g.ppm.values) for k, g in inv.groupby(["comuna", "banda"])}
test = v[(v.t >= "2026-07-01") & (v.t <= "2026-10-31")].copy()
def radio_comunal(r):
    x = A.get((r.comuna, r.banda))
    if x is None: return np.nan
    m = (x[0] <= np.datetime64(r.t)) & (x[1] >= np.datetime64(r.t))
    return float(np.median(x[2][m])) if m.sum() >= 5 else np.nan
test["radio_c"] = [radio_comunal(r) for r in test.itertuples()]
test["f"] = [f_ct(c, b, BRc, cel_cal) for c, b in zip(test.comuna, test.banda)]
test["e_crudo"] = test.radio_c / test.ppm - 1
test["e_corr"] = test.radio_c / test.f / test.ppm - 1
Dv = rd("D_ventas-paquete")[["clave", "e"]]
test = test.merge(Dv, on="clave", how="left")
ok = test[test.e_corr.notna() & test.e.notna()]
porc = {}
for c, g in ok.groupby("comuna"):
    if len(g) < 30: continue
    x = {"crudo": lado(g.e_crudo), "corregido": lado(g.e_corr), "ventas": lado(g.e)}
    x["mejora_la_correccion"] = x["corregido"]["error_mediano_abs"] < x["crudo"]["error_mediano_abs"]
    x["corregido_vs_ventas_puntos"] = r1(x["corregido"]["error_mediano_abs"] - x["ventas"]["error_mediano_abs"])
    porc[c] = x
OUT["error_radio_comunal_corregido"] = {"prueba": "reventas escrituradas jul-oct 2026, todas las comunas; calibración abr-jun",
    "nota": "el inventario empieza a mediados de marzo de 2026: no hay radio para ventas anteriores, así que la prueba no puede ser de 12 meses",
    "ventas_prueba": int(len(test)), "con_radio_y_ventas": int(len(ok)),
    "total": {"crudo": lado(ok.e_crudo), "corregido": lado(ok.e_corr), "ventas": lado(ok.e)}, "por_comuna": porc,
    "comunas_que_mejoran": sorted([c for c, x in porc.items() if x["mejora_la_correccion"]]),
    "comunas_que_no": sorted([c for c, x in porc.items() if not x["mejora_la_correccion"]])}
# En Santiago y Ñuñoa, radio comunal contra radio de 2 km, sobre las mismas ventas
both = pru.merge(test[["clave", "e_corr"]].rename(columns={"e_corr": "e_com"}), on="clave", how="inner")
OUT["radio_comunal_vs_2km"] = {"ventas": int(len(both)), "radio_2km_corregido_ct": lado(both.e_ct), "radio_comunal_corregido_ct": lado(both.e_com)}

# ── 4 · cómo se movería la brecha en el tiempo, y el rezago ──────────────────
c2 = por_comuna(celdas(pd.Timestamp("2026-04-01"), pd.Timestamp("2026-06-30"), v.fi.max()))
c3 = por_comuna(celdas(pd.Timestamp("2026-07-01"), pd.Timestamp("2026-09-30"), v.fi.max()))
mov = {c: r1(c3[c]["brecha_pct"] - c2[c]["brecha_pct"]) for c in c2 if c in c3}
OUT["estabilidad_trimestral"] = {"q2_vs_q3_puntos": mov, "mediana_abs_puntos": r1(np.median(np.abs(list(mov.values())))) if mov else None}
# El rezago: con las ventas de 2025, ¿cuánto se mueve la mediana cerrada de un trimestre según cuántos meses después se mire?
rez = {}
for q0 in pd.date_range("2025-01-01", "2025-10-01", freq="QS"):
    q1 = q0 + pd.offsets.QuarterEnd(0)
    s = v[(v.t >= q0) & (v.t <= q1)]
    fin = s.groupby("comuna").ppm.median()
    n_fin = s.groupby("comuna").size()
    for k in (1, 2, 3, 6):
        sk = s[s.fi <= q1 + pd.DateOffset(months=k)]
        mk = sk.groupby("comuna").ppm.median(); nk = sk.groupby("comuna").size()
        com = [c for c in mk.index if n_fin.get(c, 0) >= 100]
        d = [(mk[c] / fin[c] - 1) * 100 for c in com]
        rez.setdefault(f"+{k} meses", []).append({"trimestre": f"{q0.year}T{q0.quarter}", "ventas_conocidas_pct": r1(nk.sum() / n_fin.sum() * 100),
                                                   "desvio_mediano_abs_pct": r1(np.median(np.abs(d))) if d else None,
                                                   "sesgo_mediano_pct": r1(np.median(d)) if d else None})
OUT["rezago_2025"] = rez
json.dump(OUT, open(os.path.join(C, "atajo.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1, default=str)
print(json.dumps({k: OUT[k] for k in OUT if k not in ("brecha_por_comuna",)}, ensure_ascii=False, indent=1, default=str)[:7000])
