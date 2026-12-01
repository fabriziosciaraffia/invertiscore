"""Paso 2 — Cruza las ventas F2890 de la RM con el catastro, limpia y mide precios.

Uso:
    python -I scripts/sii/ventas.py <F2890 .txt o pickle RM> <carpeta-salida>

<carpeta-salida> debe tener roles.pkl (de catastro.py) y avisos/avisos_venta_activos.csv
(de exportar-avisos.mjs). Escribe ventas_deptos.pkl y CSV de resumen en la misma carpeta.
"""
import os, sys
import numpy as np
import pandas as pd
sys.path.insert(0, os.path.dirname(__file__))
from comun import RM, NOMBRE_A_COD, UF_ANUAL, cod_de_aviso

src, out = sys.argv[1], sys.argv[2]
CORTE = pd.Timestamp("2026-10-30")
pd.set_option("display.width", 200)

# ---------- Ventas RM ----------
if src.endswith(".pkl"):
    v = pd.read_pickle(src)
else:
    v = pd.read_csv(src, sep=";", dtype=str, keep_default_na=False)
    v = v[v.COMUNA.isin(NOMBRE_A_COD)].copy()
    v["fi"] = pd.to_datetime(v.FECHA_INSCRIPCION, format="%Y%m%d", errors="coerce")
    v["fe"] = pd.to_datetime(v.FECHA_ESCRITURA, format="%Y%m%d", errors="coerce")
    v["mp"] = pd.to_numeric(v.MONTO_PESOS.replace("", None), errors="coerce")
    v["mu"] = pd.to_numeric(v.MONTO_UF.replace("", None), errors="coerce")
    v["a"] = v.fi.dt.year
v = v.copy()
v["cod"] = v.COMUNA.map(NOMBRE_A_COD)
v["manzana_i"] = pd.to_numeric(v.MANZANA, errors="coerce").astype("Int64")
v["predio_i"] = pd.to_numeric(v.PREDIO, errors="coerce").astype("Int64")
print("ventas RM:", len(v))

roles = pd.read_pickle(os.path.join(out, "roles.pkl"))
cat = roles[["comuna", "manzana", "predio", "destino", "es_depto", "sup_h", "anio", "avaluo_total",
             "bc1_comuna", "bc1_manzana", "bc1_predio", "direccion"]].rename(
    columns={"comuna": "cod", "manzana": "manzana_i", "predio": "predio_i"})
cat["cod"] = cat.cod.astype("Int64")
v["cod"] = v.cod.astype("Int64")

# ---------- 2. Cruce por comuna + manzana + predio ----------
m = v.merge(cat, on=["cod", "manzana_i", "predio_i"], how="left", indicator=True)
m["cruza"] = m._merge == "both"
por_com = m.groupby("COMUNA").agg(ventas=("cruza", "size"), cruzan=("cruza", "sum"))
por_com["pct"] = (por_com.cruzan / por_com.ventas * 100).round(1)
print("\n2. cruce total:", int(m.cruza.sum()), f"de {len(m)} ({m.cruza.mean():.1%})")
print(por_com.sort_values("pct").to_string())
# ¿Cruzan mejor las de Santiago Oeste/Sur contra 13101?
for nom in ("SANTIAGO OESTE", "SANTIAGO SUR"):
    x = v[v.COMUNA == nom].assign(cod=pd.array([13101] * (v.COMUNA == nom).sum(), dtype="Int64"))
    alt = x.merge(cat, on=["cod", "manzana_i", "predio_i"], how="inner")
    print(f"{nom} contra 13101 en vez de su código: {len(alt)} de {len(x)} ({len(alt)/max(len(x),1):.1%})")
# Cruce por período (los roles cambian: fusiones, subdivisiones)
m["periodo"] = pd.cut(m.a, [1900, 2004, 2009, 2014, 2019, 2030], labels=["≤2004", "2005-09", "2010-14", "2015-19", "2020-26"])
print("cruce por período de inscripción:\n", m.groupby("periodo", observed=True).cruza.mean().round(3).to_string())
nc = m[~m.cruza]
print("ejemplos que no cruzan (comuna, manzana, predio, año):")
print(nc.sample(10, random_state=3)[["COMUNA", "MANZANA", "PREDIO", "a"]].to_string(index=False))

# ---------- 3. Destino ----------
mc = m[m.cruza].copy()
mc["tipo"] = np.select([mc.es_depto.fillna(False), mc.destino == "H", mc.destino == "Z", mc.destino == "L"],
                       ["depto", "casa/otro habitacional", "estacionamiento", "bodega"], "otro destino")
print("\n3. ventas que cruzan, por tipo:\n", mc.tipo.value_counts().to_string())

# Marca por venta de depto: en la misma escritura hay estacionamiento o bodega y todos van en cero
# o sin monto, o sea que el monto del depto incluye esas unidades.
llave = ["cod", "manzana_i", "FECHA_ESCRITURA", "FECHA_INSCRIPCION"]
mc["m_tmp"] = np.where(mc.mu > 0, mc.mu, mc.mp)
zl_info = mc[mc.tipo.isin(["estacionamiento", "bodega"])].groupby(llave).m_tmp.agg(
    zl_n="size", zl_cero=lambda s: (s.fillna(0) <= 0).all())
mc = mc.merge(zl_info, left_on=llave, right_index=True, how="left")
mc["con_zl"] = mc.zl_n.fillna(0) > 0
mc["carga_zl"] = mc.con_zl & mc.zl_cero.fillna(False).astype(bool)

# ---------- 4. Limpieza (solo deptos) ----------
d = mc[mc.tipo == "depto"].copy()
d["uf"] = np.where(d.mu > 0, d.mu, d.mp / d.a.map(UF_ANUAL))
d["uf_m2"] = d.uf / d.sup_h.astype(float)
n0 = len(d)
pasos = []
def aplicar(nombre, mascara_descarte):
    global d
    k = int(mascara_descarte.sum())
    pasos.append((nombre, k))
    d = d[~mascara_descarte].copy()

aplicar("fecha de inscripción inválida o fuera de 1998-2026", d.fi.isna() | (d.a < 1998) | (d.a > 2026))
aplicar("sin monto", d.mp.isna() & d.mu.isna())
aplicar("monto en cero", ~(d.uf > 0))
dup = d.duplicated(["cod", "manzana_i", "predio_i", "FECHA_INSCRIPCION"], keep=False)
aplicar("mismo rol con varias filas el mismo día (cuotas o derechos)", dup)
aplicar("sin superficie habitacional en el catastro", ~(d.sup_h.fillna(0) > 0))
aplicar("superficie fuera de 15-400 m²", (d.sup_h < 15) | (d.sup_h > 400))
aplicar("monto fuera de rango (< UF 300 o > UF 60.000)", (d.uf < 300) | (d.uf > 60000))
aplicar("UF/m² fuera de 10-300", (d.uf_m2 < 10) | (d.uf_m2 > 300))
# Avalúo fiscal vigente (2026-2) en UF: solo se compara con ventas recientes (2024+), porque el
# avalúo es de hoy y una venta de 2012 no se puede medir contra él.
UF_HOY = 40000
d["av_uf"] = d.avaluo_total / UF_HOY
d["ratio_av"] = d.uf / d.av_uf
rec = d.a >= 2024
print("\nventa / avalúo vigente, deptos 2024+ (percentiles):\n",
      d[rec].ratio_av.describe(percentiles=[.01, .02, .05, .1, .25, .5, .75, .9]).round(2).to_string())
aplicar("venta 2024+ bajo 0,7 × el avalúo fiscal vigente", rec & (d.ratio_av < 0.7))
print(f"\n4. limpieza de ventas de deptos: {n0} al entrar")
for nombre, k in pasos:
    print(f"   - {nombre}: {k}")
print(f"   quedan {len(d)} ({len(d)/n0:.1%})")

# Escrituras agrupadas: depto + estacionamiento/bodega en la misma escritura con el estacionamiento
# o la bodega en cero (el monto entero cargado al depto).
g = mc[mc.a >= 2015].assign(m_uf=lambda x: np.where(x.mu > 0, x.mu, x.mp / x.a.map(UF_ANUAL)))
k = ["cod", "manzana_i", "FECHA_ESCRITURA", "FECHA_INSCRIPCION"]
grp = g.groupby(k).agg(n_dep=("tipo", lambda s: (s == "depto").sum()),
                        n_zl=("tipo", lambda s: s.isin(["estacionamiento", "bodega"]).sum()),
                        zl_cero=("m_uf", lambda s: 0))
zl = g[g.tipo.isin(["estacionamiento", "bodega"])].groupby(k).m_uf.apply(lambda s: (s.fillna(0) <= 0).all())
grp = grp.join(zl.rename("zl_todo_cero"))
con_zl = grp[(grp.n_dep == 1) & (grp.n_zl >= 1)]
print(f"\nescrituras 2015+ con 1 depto y su estacionamiento/bodega: {len(con_zl)}; "
      f"con el estacionamiento/bodega en cero (monto cargado al depto): {int(con_zl.zl_todo_cero.sum())}")

# ---------- Primera venta y reventa ----------
d = d.sort_values("fi")
d["n_rol"] = d.groupby(["cod", "manzana_i", "predio_i"]).cumcount()
# Primera venta: la primera transferencia observada del rol, inscrita a más tardar 3 años después
# del año de construcción, en edificios construidos desde 2000 (el archivo parte en 1998).
d["primera"] = (d.n_rol == 0) & (d.anio >= 2000) & (d.a <= d.anio + 3)
d["clase"] = np.where(d.primera, "primera venta", np.where((d.n_rol > 0) | (d.anio < 1997) | (d.a > d.anio + 3), "reventa", "sin clasificar"))
print("\n6. ventas limpias de deptos por clase:\n", d.clase.value_counts().to_string())
roles_cnt = d.groupby(["cod", "manzana_i", "predio_i"]).agg(n=("uf", "size"), tiene_primera=("primera", "any"))
print("deptos (roles) con 1 venta:", (roles_cnt.n == 1).sum(), "| con 2+:", (roles_cnt.n >= 2).sum(),
      "| con primera venta observada:", int(roles_cnt.tiene_primera.sum()),
      "| con primera venta y al menos una reventa:", int((roles_cnt.tiene_primera & (roles_cnt.n >= 2)).sum()))

# ---------- Plusvalía observada ----------
d["sig_uf"] = d.groupby(["cod", "manzana_i", "predio_i"]).uf.shift(-1)
d["sig_fi"] = d.groupby(["cod", "manzana_i", "predio_i"]).fi.shift(-1)
pares = d[d.sig_uf.notna()].copy()
pares["anios"] = (pares.sig_fi - pares.fi).dt.days / 365.25
pares = pares[pares.anios >= 1]
pares["anual"] = (pares.sig_uf / pares.uf) ** (1 / pares.anios) - 1
pares["total"] = pares.sig_uf / pares.uf - 1
pares["tipo_par"] = np.where(pares.primera, "primera→reventa", "reventa→reventa")
pares["horizonte"] = np.select([pares.anios.between(4, 6), pares.anios.between(9, 11)], ["5 años", "10 años"], "otro")
h = pares[pares.horizonte != "otro"]
tab = h.groupby(["horizonte", "tipo_par"]).agg(pares=("anual", "size"), total_mediana=("total", "median"),
                                                anual_mediana=("anual", "median"))
print("\nplusvalía en UF (real), RM:\n", (tab.assign(total_mediana=lambda t: (t.total_mediana*100).round(1),
                                                       anual_mediana=lambda t: (t.anual_mediana*100).round(2))).to_string())
pc = h[h.tipo_par == "reventa→reventa"].groupby(["COMUNA", "horizonte"]).agg(
    pares=("anual", "size"), anual=("anual", "median")).unstack("horizonte")
pc.columns = [f"{a}_{b}" for a, b in pc.columns]
pc = pc.fillna(0)
for c in [c for c in pc.columns if c.startswith("anual")]:
    pc[c] = (pc[c] * 100).round(2)
pc.to_csv(os.path.join(out, "plusvalia_por_comuna.csv"))
print("\nplusvalía anual real por comuna (reventa→reventa; pares y mediana %):\n", pc.sort_values("pares_5 años", ascending=False).to_string())
pn = h[h.tipo_par == "primera→reventa"].groupby(["COMUNA", "horizonte"]).agg(pares=("anual", "size"), anual=("anual", "median")).unstack("horizonte").fillna(0)
pn.columns = [f"{a}_{b}" for a, b in pn.columns]
for c in [c for c in pn.columns if c.startswith("anual")]:
    pn[c] = (pn[c] * 100).round(2)
pn.to_csv(os.path.join(out, "primera_a_reventa_por_comuna.csv"))
print("\nprimera venta → reventa por comuna:\n", pn.sort_values("pares_5 años", ascending=False).head(25).to_string())

# ---------- 5. Precio de cierre vs avisos ----------
TRAMOS = [0, 40, 60, 80, 120, 1000]
ETQ = ["<40", "40-60", "60-80", "80-120", "120+"]
d["tramo"] = pd.cut(d.sup_h.astype(float), TRAMOS, labels=ETQ, right=False)
d["cod_cat"] = d.cod
av = pd.read_csv(os.path.join(out, "avisos", "avisos_venta_activos.csv"))
ev = pd.read_csv(os.path.join(out, "avisos", "avisos_evaluados.csv"))
av["cod"] = av.comuna.map(cod_de_aviso)
# Precio en UF: UF directo; CLP con la UF que usó la evaluación de la noche (mediana precio/precio_uf).
j = av.merge(ev[["aviso_id", "precio_uf"]], left_on="id", right_on="aviso_id", how="left")
uf_ref = (j[(j.moneda == "CLP") & (j.precio_uf > 0)].precio / j[(j.moneda == "CLP") & (j.precio_uf > 0)].precio_uf).median()
print(f"\nUF de referencia para avisos en pesos: {uf_ref:,.0f}")
av["uf"] = np.where(av.moneda == "UF", av.precio, av.precio / uf_ref)
av["uf_m2"] = av.uf / av.superficie_m2
av = av[av.cod.notna() & av.superficie_m2.between(15, 400) & av.uf_m2.between(10, 300)]
av["tramo"] = pd.cut(av.superficie_m2, TRAMOS, labels=ETQ, right=False)
av["cod_cat"] = av.cod.astype(int).replace({13134: 13101, 13135: 13101})
d["cod_cat"] = d.cod.astype(int).replace({13134: 13101, 13135: 13101})

def ventana(meses, clase=None):
    x = d[(d.fi > CORTE - pd.DateOffset(months=meses)) & (d.fi <= CORTE)]
    if clase:
        x = x[x.clase == clase]
    return x.groupby(["cod_cat", "tramo"], observed=True).uf_m2.agg(["size", "median"])

def avisos(cond=None):
    x = av if cond is None else av[av.condicion == cond]
    return x.groupby(["cod_cat", "tramo"], observed=True).uf_m2.agg(["size", "median"])

comp = pd.concat({"v12": ventana(12), "v24": ventana(24), "av": avisos(),
                  "v24_rev": ventana(24, "reventa"), "av_usado": avisos("usado"),
                  "v24_pri": ventana(24, "primera venta"), "av_nuevo": avisos("nuevo")}, axis=1)
comp.columns = [f"{a}_{b}" for a, b in comp.columns]
comp = comp.reset_index()
comp["comuna"] = comp.cod_cat.map(RM).replace({"SANTIAGO CENTRO": "SANTIAGO"})
comp["desc_24_rev_vs_usado_pct"] = ((comp.v24_rev_median / comp.av_usado_median - 1) * 100).round(1)
comp["desc_24_vs_avisos_pct"] = ((comp.v24_median / comp.av_median - 1) * 100).round(1)
comp["muestra_chica"] = (comp.v24_rev_size.fillna(0) < 30) | (comp.av_usado_size.fillna(0) < 20)
comp.to_csv(os.path.join(out, "cierre_vs_avisos.csv"), index=False)
cols = ["comuna", "tramo", "v12_size", "v12_median", "v24_size", "v24_median", "av_size", "av_median",
        "v24_rev_size", "v24_rev_median", "av_usado_size", "av_usado_median", "desc_24_rev_vs_usado_pct", "muestra_chica"]
print("\n5. UF/m² de cierre vs avisos (comunas con avisos):")
print(comp[comp.av_size.fillna(0) > 0][cols].round(1).to_string(index=False))
# Resumen ponderado: descuento mediano entre celdas con muestra suficiente
ok = comp[~comp.muestra_chica & comp.desc_24_rev_vs_usado_pct.notna()]
print(f"\nceldas con muestra suficiente: {len(ok)}; descuento mediano reventa 24m vs aviso usado: "
      f"{ok.desc_24_rev_vs_usado_pct.median():.1f} % (p25 {ok.desc_24_rev_vs_usado_pct.quantile(.25):.1f}, p75 {ok.desc_24_rev_vs_usado_pct.quantile(.75):.1f})")
okn = comp[(comp.v24_pri_size.fillna(0) >= 30) & (comp.av_nuevo_size.fillna(0) >= 20)]
okn = okn.assign(dn=(okn.v24_pri_median / okn.av_nuevo_median - 1) * 100)
print(f"primera venta 24m vs aviso nuevo: {len(okn)} celdas; mediana {okn.dn.median():.1f} %")

# Sensibilidad: sin las ventas cuyo monto incluye estacionamiento o bodega.
d24 = d[(d.fi > CORTE - pd.DateOffset(months=24)) & (d.fi <= CORTE)]
print(f"\nventas limpias de deptos (24 meses): {len(d24)}; con estacionamiento o bodega en la escritura: "
      f"{int(d24.con_zl.sum())}; con su monto cargado al depto: {int(d24.carga_zl.sum())}")
def desc(x, avg):
    g = x.groupby(["cod_cat", "tramo"], observed=True).uf_m2.agg(["size", "median"])
    j = g.join(avg, rsuffix="_av", how="inner")
    j = j[(j["size"] >= 30) & (j["size_av"] >= 20)]
    return len(j), ((j["median"] / j["median_av"] - 1) * 100).median()
for etiqueta, mask in (("todas", d24.uf > 0), ("sin monto cargado de estac./bodega", ~d24.carga_zl),
                       ("solo depto sin estac./bodega en la escritura", ~d24.con_zl)):
    x = d24[mask]
    nr, dr = desc(x[x.clase == "reventa"], avisos("usado"))
    nn, dn = desc(x[x.clase == "primera venta"], avisos("nuevo"))
    print(f"  {etiqueta}: reventa vs usado {dr:.1f} % ({nr} celdas) | primera venta vs nuevo {dn:.1f} % ({nn} celdas)")

d.to_pickle(os.path.join(out, "ventas_deptos.pkl"))
print("\nlisto")
