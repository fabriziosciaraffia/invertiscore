# ─────────────────────────────────────────────────────────────────────────────
# VALOR CON VENTAS REALES · FASE 0 (14-dic-2026) · 02b · controles de 02-medir.py, SOLO LECTURA sobre el caché.
#   1. el radio de avisos con su sesgo corregido fuera de muestra (calibrado en abr-jun, probado en jul-oct);
#   2. el m² del aviso contra el m² del catastro en el mismo edificio (¿miden lo mismo?);
#   3. el error del nivel 1 según cuántas ventas lo respaldan (para el rango y la confianza, F);
#   4. con qué fecha calzan los conteos del encargo (15.818 y 36.648).
#   python scripts/analisis/valor-ventas/02b-controles.py <carpeta-cache>
# Requiere que 02-medir.py haya dejado D_ventas.pkl, valores-avisos.json y, para 1, D_hoy.pkl.
# ─────────────────────────────────────────────────────────────────────────────
import sys, os, json
import numpy as np, pandas as pd
C = sys.argv[1]
MODO = sys.argv[2] if len(sys.argv) > 2 else "depto"  # depto | paquete | limpia (ver 02-medir.py)
SUF = "" if MODO == "depto" else "-" + MODO
rd = lambda n: pd.read_pickle(os.path.join(C, n + ".pkl"))
OUT = {}
r1 = lambda x: None if x is None or not np.isfinite(x) else round(float(x), 1)
def lado(e):
    e = pd.Series(e).dropna(); a = e.abs() * 100
    return {"ventas": int(len(e)), "error_mediano_abs": r1(a.median()), "dentro_10": r1((a <= 10).mean() * 100), "dentro_20": r1((a <= 20).mean() * 100), "sesgo_mediano": r1(e.median() * 100)}

# 1 · el radio con su sesgo corregido fuera de muestra
v = rd("ventas"); v["t"] = pd.to_datetime(v.fecha_escritura, errors="coerce")
if os.path.exists(os.path.join(C, f"D_hoy{SUF}.pkl")):
    Dh = rd(f"D_hoy{SUF}").merge(v[["clave", "t"]], on="clave", how="left")
    Dh = Dh[Dh.e_radio.notna() & Dh.e.notna()]
    cal, pru = Dh[Dh.t < "2026-07-01"], Dh[Dh.t >= "2026-07-01"]
    k = {c: float(np.median(1 + g.e_radio)) for c, g in cal.groupby("cod")}
    pru = pru.assign(e_corr=[(1 + e) / k.get(c, np.median(1 + cal.e_radio)) - 1 for e, c in zip(pru.e_radio, pru.cod)])
    OUT["radio_corregido"] = {"calibracion": "abr-jun 2026 (escritura)", "prueba": "jul-oct 2026", "factor_por_comuna": {str(c): round(x, 3) for c, x in k.items()},
                              "radio_crudo": lado(pru.e_radio), "radio_corregido": lado(pru.e_corr), "ventas_reales": lado(pru.e)}

# 2 · el m² del aviso contra el del catastro, mismo edificio
B = pd.read_json(os.path.join(C, f"valores-avisos{SUF}.json"))
dep = rd("deptos"); dep["sup_m2"] = pd.to_numeric(dep.sup_m2, errors="coerce")
sup_ed = dep.groupby("edificio_clave").sup_m2.median()
g = B.groupby("ed").agg(m2_aviso=("m2", "median"), n=("m2", "size")).join(sup_ed.rename("m2_catastro"), how="inner")
g = g[g.n >= 2]
ratio = g.m2_aviso / g.m2_catastro
OUT["m2_aviso_vs_catastro"] = {"edificios_con_2_o_mas_avisos": int(len(g)), "razon_mediana": round(float(ratio.median()), 3),
                               "p25": round(float(ratio.quantile(.25)), 3), "p75": round(float(ratio.quantile(.75)), 3)}
# Lo mismo con el precio total, que no depende del m²: precio publicado contra la mediana del monto de reventa del edificio (24 meses).
v["fi"] = pd.to_datetime(v.fecha_inscripcion, errors="coerce"); v["monto_uf"] = pd.to_numeric(v.monto_uf, errors="coerce")
PQ = rd("paquete")[["clave", "g", "uf_paq"]]
v = v.merge(PQ, on="clave", how="left")
rv = v[(v.clase == "reventa") & (v.t >= "2024-10-21")].copy()
rv["monto"] = np.where(MODO == "paquete", rv.uf_paq, pd.to_numeric(rv.uf_equiv, errors="coerce"))
rv = rv[rv.g == 1] if MODO == "limpia" else rv if MODO == "paquete" else rv[~rv.monto_incluye_estac_bodega.fillna(False).astype(bool)]
def brecha(avisos, ventas):
    monto_ed = ventas.groupby("edificio_clave").monto.agg(["median", "size"])
    gb = avisos.groupby("ed").agg(precio=("precio_uf", "median"), m2=("m2", "median")).join(monto_ed, how="inner").join(sup_ed.rename("m2_cat"))
    gb = gb[gb["size"] >= 5]
    if not len(gb): return {"edificios": 0}
    return {"edificios": int(len(gb)), "avisos": int(avisos.ed.isin(gb.index).sum()), "ventas": int(gb["size"].sum()),
            "razon_mediana_bruta": round(float((gb.precio / gb["median"]).median()), 3),
            "razon_mediana_misma_superficie": round(float(((gb.precio / gb.m2) / (gb["median"] / gb.m2_cat)).median()), 3)}
OUT["precio_total_publicado_vs_cierre"] = brecha(B, rv)
if "estac" in B:
    OUT["precio_total_publicado_vs_cierre_por_titulo"] = {k: brecha(g, rv) for k, g in B.groupby("estac")}
    # Las tres comparaciones del encargo, con el monto total (no depende del m²):
    pq = v[(v.clase == "reventa") & (v.t >= "2024-10-21")].copy(); pq["monto"] = pq.uf_paq
    limpia = pq[pq.g == 1].assign(monto=pd.to_numeric(pq[pq.g == 1].uf_equiv, errors="coerce"))
    OUT["tres_comparaciones_precio_total"] = {
        "a_aviso_no_dice_vs_ventas_sin_estac": brecha(B[B.estac != "con"], limpia),
        "b_aviso_con_estac_vs_paquete_con_estac": brecha(B[B.estac == "con"], pq[pq.g != 1]),
        "c_todo_vs_paquete": brecha(B, pq)}

# 3 · el error del nivel 1 según cuántas ventas lo respaldan
D = rd(f"D_ventas{SUF}")
OUT["F_por_nivel"] = {k: lado(g.e) for k, g in D.groupby("nivel")}
D["tramo_n"] = np.where(D.nivel != "N1", D.nivel, np.where(D.n >= 10, "N1 · 10+ ventas", np.where(D.n >= 5, "N1 · 5-9 ventas", "N1 · 3-4 ventas")))
OUT["F_por_respaldo"] = {k: {**lado(g.e), "p80_abs": r1(g.e.abs().quantile(.8) * 100)} for k, g in D.groupby("tramo_n")}

# 4 · los conteos del encargo
r = v[(v.clase == "reventa")]
for nombre, col in (("escritura", "t"), ("inscripcion", "fi")):
    for ref in ("2026-12-13", "2026-10-14", "2026-10-21"):
        ref = pd.Timestamp(ref)
        OUT.setdefault("conteos", {})[f"{nombre} hasta {ref.date()}"] = {"12m": int(((r[col] > ref - pd.DateOffset(months=12)) & (r[col] <= ref)).sum()),
                                                                          "24m": int(((r[col] > ref - pd.DateOffset(months=24)) & (r[col] <= ref)).sum())}
OUT["ultima_escritura"] = str(v.t[v.t <= "2027-01-01"].max().date()); OUT["ultima_inscripcion"] = str(v.fi.max().date())
json.dump(OUT, open(os.path.join(C, f"controles{SUF}.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(json.dumps(OUT, ensure_ascii=False, indent=1))
