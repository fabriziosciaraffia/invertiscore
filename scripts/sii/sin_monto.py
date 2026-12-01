"""Ventas sin monto: dónde faltan y si pueden sesgar el precio o la plusvalía.

Uso:
    python -I -X utf8 scripts/sii/sin_monto.py <carpeta-salida>

Lee ventas_deptos_con_motivo.pkl (ventas.py) y roles.pkl (catastro.py). Como proxy del precio de una
venta sin monto se usa el avalúo fiscal por m² de su depto (el avalúo sí está para todas).
"""
import os, sys
import numpy as np
import pandas as pd
sys.path.insert(0, os.path.dirname(__file__))
from limpieza import MOTIVOS

out = sys.argv[1]
pd.set_option("display.width", 220)
d = pd.read_pickle(os.path.join(out, "ventas_deptos_con_motivo.pkl"))
r = pd.read_pickle(os.path.join(out, "roles.pkl"))[["comuna", "manzana", "predio", "avaluo_total"]]
r = r.rename(columns={"comuna": "cod", "manzana": "manzana_i", "predio": "predio_i"})
r["cod"] = r.cod.astype("Int64")
d = d.merge(r, on=["cod", "manzana_i", "predio_i"], how="left")
d = d[d.motivo != "fecha"].copy()
d["sin"] = d.motivo == "sin_monto"
d["av_m2"] = d.avaluo_total / 40000 / d.sup_h.astype(float)
d["periodo"] = pd.cut(d.a, [1997, 2004, 2009, 2014, 2019, 2026], labels=["1998-04", "2005-09", "2010-14", "2015-19", "2020-26"])
d["tramo"] = pd.cut(d.sup_h.astype(float), [0, 40, 60, 80, 120, 1000], labels=["<40", "40-60", "60-80", "80-120", "120+"], right=False)
d["edad"] = pd.cut(d.a - d.anio.astype(float), [-5, 3, 10, 20, 40, 200], labels=["0-3", "4-10", "11-20", "21-40", "40+"])
print(f"ventas de deptos con fecha válida: {len(d)} | sin monto: {int(d.sin.sum())} ({d.sin.mean():.1%})")

def tabla(col, filtro=None, titulo=""):
    x = d if filtro is None else d[filtro]
    t = x.groupby(col, observed=True).sin.agg(["size", "mean"])
    t["mean"] = (t["mean"] * 100).round(1)
    print(f"\n{titulo or col}:\n" + t.rename(columns={"size": "ventas", "mean": "% sin monto"}).T.to_string())

tabla("periodo", titulo="RM por período de inscripción")
for com in ("LAS CONDES", "PROVIDENCIA", "NUNOA", "SANTIAGO CENTRO", "VITACURA"):
    f = d.COMUNA == com
    print(f"\n===== {com}: {int(d[f].sin.sum())} de {int(f.sum())} ({d[f].sin.mean():.1%})")
    tabla("periodo", f, "por período")
    tabla("clase", f, "por clase")
    tabla("edad", f, "por edad del edificio al vender")
    tabla("tramo", f, "por tamaño")
    # Proxy de precio: quintil del avalúo por m² dentro de la comuna y del período.
    x = d[f & d.av_m2.notna()].copy()
    x["q_av"] = x.groupby("periodo", observed=True).av_m2.transform(lambda s: pd.qcut(s, 5, labels=False, duplicates="drop"))
    t = x.groupby("q_av").sin.mean().mul(100).round(1)
    print("por quintil de avalúo/m² (0 = el más barato):", t.to_dict())
    # Concentración en edificios: ¿unos pocos edificios explican la falta?
    e = d[f].groupby("edif").sin.agg(["size", "sum"])
    e = e[e["size"] >= 10].sort_values("sum", ascending=False)
    top = e["sum"].head(20).sum() / max(d[f].sin.sum(), 1)
    todo_sin = (e["sum"] == e["size"]).sum()
    print(f"los 20 edificios con más ventas sin monto explican el {top:.0%} | edificios (10+ ventas) sin ningún monto: {todo_sin}")

# ---- ¿Sesga el precio? Reponderar las ventas limpias por quintil de avalúo/m² ----
print("\n===== Sesgo posible en el precio de cierre (24 meses) y en la plusvalía")
corte = pd.Timestamp("2026-10-30")
for com in ("LAS CONDES", "PROVIDENCIA", "NUNOA", "SANTIAGO CENTRO", "VITACURA", "SAN MIGUEL", "LA FLORIDA"):
    x = d[(d.COMUNA == com) & d.av_m2.notna()].copy()
    x["q_av"] = pd.qcut(x.av_m2, 5, labels=False, duplicates="drop")
    v = x[(x.fi > corte - pd.DateOffset(months=24)) & (x.fi <= corte)]
    lim = v[v.motivo.isna()]
    if len(lim) < 50:
        continue
    peso_pobl = v[v.motivo.isna() | v.sin].q_av.value_counts(normalize=True)   # con y sin monto
    peso_lim = lim.q_av.value_counts(normalize=True)
    w = lim.q_av.map(peso_pobl / peso_lim)
    orden = np.argsort(lim.uf_m2.to_numpy())
    vals = lim.uf_m2.to_numpy()[orden]; ww = w.to_numpy()[orden]
    med_rep = vals[np.searchsorted(np.cumsum(ww) / ww.sum(), 0.5)]
    print(f"{com:16s} 24 m: {int(v.sin.sum()):>5} sin monto de {len(v):>6} ({v.sin.mean():.1%}) | UF/m² mediana limpia "
          f"{lim.uf_m2.median():.1f} → repondera {med_rep:.1f} ({(med_rep / lim.uf_m2.median() - 1) * 100:+.1f} %)")

# ---- Plusvalía: los pares que empiezan antes de 2010 casi no existen (sin monto); ¿cambia la cifra
#      según la época de inicio? Si cambia, la plusvalía mide sobre todo el período 2010-2026. ----
lim = d[d.motivo.isna()].sort_values("fi").copy()
gk = ["cod", "manzana_i", "predio_i"]
lim["sig_uf"] = lim.groupby(gk).uf.shift(-1)
lim["sig_fi"] = lim.groupby(gk).fi.shift(-1)
p = lim[lim.sig_uf.notna()].copy()
p["anios"] = (p.sig_fi - p.fi).dt.days / 365.25
p["anual"] = (p.sig_uf / p.uf) ** (1 / p.anios) - 1
p["h"] = np.select([p.anios.between(4, 6), p.anios.between(9, 11)], ["5 años", "10 años"], "")
p = p[p.h != ""]
p["inicio"] = pd.cut(p.a, [1997, 2004, 2009, 2012, 2015, 2018, 2026],
                     labels=["1998-04", "2005-09", "2010-12", "2013-15", "2016-18", "2019+"])
for nombre, f in (("RM", p.a > 0), ("LAS CONDES", p.COMUNA == "LAS CONDES"), ("PROVIDENCIA", p.COMUNA == "PROVIDENCIA")):
    t = p[f].groupby(["h", "inicio"], observed=True).anual.agg(["size", "median"])
    t["median"] = (t["median"] * 100).round(2)
    print(f"\nplusvalía anual por época de la primera venta del par — {nombre}:\n" + t.unstack("inicio").to_string())
