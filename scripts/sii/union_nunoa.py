"""Prueba de unión edificios del catastro ↔ avisos en una comuna (parte 3, puntos 4 y 5). Sin llamadas a servicios.

Uso (cualquier comuna; el nombre es como lo escriben los avisos y Google, con tildes):
    python -I -X utf8 scripts/sii/union_nunoa.py preparar <carpeta-salida> [codigo=15105] [nombre=Ñuñoa]
        → <salida>/edificios_<cod>.csv: una fila por (edificio, dirección de edificio), para geocodificar.
    python -I -X utf8 scripts/sii/union_nunoa.py unir <carpeta-salida> [codigo=15105] [nombre=Ñuñoa]
        → lee geocode/cache.jsonl (geocodificar.py), aplica los resguardos, une los avisos y mide.

Resguardos contra centroides (parte 2, punto 8):
  1. solo resultados a la puerta (ROOFTOP) o interpolados en la cuadra (RANGE_INTERPOLATED). La coincidencia parcial se acepta
     si cumple lo demás (02-dic-2026: 28 de 30 revisadas a mano en Ñuñoa estaban bien; las 2 malas cambiaban el nombre de la calle);
  2. el número del resultado es el de la dirección, y la comuna del resultado es la pedida;
  3. si más de 3 direcciones distintas caen en el mismo punto (a 5 m), ninguna se acepta;
  4. la coordenada se guarda aparte (geocode/), nunca en scraped_properties.
Unión: el aviso va al edificio más cercano a 35 m o menos; si hay otro edificio a 35 m o menos con un año que difiere en más
de 2, no se une (ambiguo).
"""
import json, os, re, sys
import numpy as np
import pandas as pd
sys.path.insert(0, os.path.dirname(__file__))
from comun import cod_de_aviso, normalizar

modo, out = sys.argv[1], sys.argv[2]
COD = int(sys.argv[3]) if len(sys.argv) > 3 else 15105
NOMBRE = sys.argv[4] if len(sys.argv) > 4 else "Ñuñoa"
RADIO_M, AMBIG_ANIOS, MAX_MISMO_PUNTO = 35, 2, 3
pd.set_option("display.width", 220)

from edificios_base import base as base_dir, clave_edificio

def dist_m(lat1, lng1, lat2, lng2):
    r = 6371000.0
    p1, p2 = np.radians(lat1), np.radians(lat2)
    dp, dl = p2 - p1, np.radians(lng2 - lng1)
    a = np.sin(dp / 2) ** 2 + np.cos(p1) * np.cos(p2) * np.sin(dl / 2) ** 2
    return 2 * r * np.arcsin(np.sqrt(a))

roles = pd.read_pickle(os.path.join(out, "roles.pkl"))
# Santiago: los avisos no separan Centro, Oeste y Sur, y las tres son la comuna «Santiago» para Google.
CODS = [13101, 13134, 13135] if COD == 13101 else [COD]
dp = roles[roles.es_depto & roles.comuna.isin(CODS)].copy()
dp["dir_edificio"] = dp.direccion.map(base_dir)
dp["edif"] = [clave_edificio(c, bc, bm, bp, m, d) for c, bc, bm, bp, m, d in
              zip(dp.comuna, dp.bc1_comuna, dp.bc1_manzana, dp.bc1_predio, dp.manzana, dp.dir_edificio)]

if modo == "preparar":
    e = dp.groupby(["edif", "dir_edificio"]).size().rename("deptos").reset_index()
    e = e[e.dir_edificio.str.contains(r"\d")]
    e.to_csv(os.path.join(out, f"edificios_{COD}.csv"), index=False)
    print(f"edificios: {e.edif.nunique()} | direcciones a geocodificar: {e.dir_edificio.nunique()} | filas: {len(e)}")
    sys.exit(0)

# ───────────────────────── unir ─────────────────────────
ed = dp.groupby("edif").agg(anio=("anio", lambda s: s.mode().iloc[0] if len(s.mode()) else np.nan),
                             anio_min=("anio", "min"), anio_max=("anio", "max"), deptos=("predio", "size"),
                             sup_med=("sup_h", "median"), sup_p25=("sup_h", lambda s: s.quantile(.25)), sup_p75=("sup_h", lambda s: s.quantile(.75)))
consultas_comuna = set(pd.read_csv(os.path.join(out, f"edificios_{COD}.csv")).dir_edificio)
cache = [json.loads(l) for l in open(os.path.join(out, "geocode", "cache.jsonl"), encoding="utf-8")]
cache = [c for c in cache if c["dir_edificio"] in consultas_comuna and c["consulta"].endswith(f", {NOMBRE}, Región Metropolitana, Chile")]
llamadas = int(open(os.path.join(out, "geocode", "llamadas.txt")).read())
print(f"\n5. llamadas a Google: {llamadas} | direcciones con respuesta: {len(cache)} | status: {pd.Series([c['status'] for c in cache]).value_counts().to_dict()}")
comuna_ok = normalizar(NOMBRE)
filas, motivos = [], {}
for c in cache:
    m = None
    if c["status"] != "OK" or not c["resultados"]:
        m = f"sin resultado ({c['status']})"
    else:
        r = c["resultados"][0]
        comp = r["componentes"]
        num = next((v for k, v in comp.items() if "street_number" in k), None)
        # Google pone a veces «Santiago» como localidad y la comuna en otro nivel: vale si CUALQUIERA de los niveles es la comuna.
        locs = [v for k, v in comp.items() if "locality" in k or "administrative_area_level_3" in k or "administrative_area_level_2" in k]
        loc = next((v for v in locs if normalizar(v) == comuna_ok), locs[0] if locs else "")
        if r["precision"] not in ("ROOFTOP", "RANGE_INTERPOLATED"):
            m = f"no es a la puerta ({r['precision']})"
        elif num is None or re.sub(r"\D", "", str(num)).lstrip("0") != str(c["numero"]).lstrip("0"):
            m = "el número no calza"
        elif normalizar(loc) != comuna_ok:
            m = f"otra comuna ({loc})"
    motivos[m or "aceptada"] = motivos.get(m or "aceptada", 0) + 1
    if m is None:
        filas.append({"dir_edificio": c["dir_edificio"], "lat": r["lat"], "lng": r["lng"], "precision": r["precision"], "parcial": r["parcial"]})
g = pd.DataFrame(filas)
# Resguardo 3: puntos compartidos por más de 3 direcciones distintas (a 5 m) → fuera.
g["celda"] = (g.lat * 20000).round().astype(int).astype(str) + "|" + (g.lng * 20000).round().astype(int).astype(str)
porc = g.groupby("celda").dir_edificio.nunique()
malas = set(porc[porc > MAX_MISMO_PUNTO].index)
motivos["punto compartido por más de 3 direcciones"] = int(g.celda.isin(malas).sum())
motivos["aceptada"] -= motivos["punto compartido por más de 3 direcciones"]
g = g[~g.celda.isin(malas)]
print("resultado por dirección:", motivos, "| de las aceptadas, con coincidencia parcial:", int(g.parcial.sum()))
e = pd.read_csv(os.path.join(out, f"edificios_{COD}.csv")).merge(g, on="dir_edificio", how="left")
pto = e.dropna(subset=["lat"]).groupby("edif").agg(lat=("lat", "mean"), lng=("lng", "mean"), n_dir=("dir_edificio", "nunique"),
                                                     roof=("precision", lambda s: (s == "ROOFTOP").any()))
ed = ed.join(pto)
n_ed = len(ed); n_geo = int(ed.lat.notna().sum())
print(f"edificios: {n_ed} | con punto: {n_geo} ({n_geo/n_ed:.1%}) | con al menos una dirección a la puerta (ROOFTOP): {int(ed.roof.fillna(False).sum())} "
      f"({ed.roof.fillna(False).mean():.1%}) | deptos en edificios con punto: {int(ed[ed.lat.notna()].deptos.sum())} de {int(ed.deptos.sum())}")

# ── Avisos de la comuna ──
av = pd.read_csv(os.path.join(out, "avisos", "avisos_venta_activos.csv"))
ev = pd.read_csv(os.path.join(out, "avisos", "avisos_evaluados.csv"))
an = pd.read_csv(os.path.join(out, "avisos", "anios_edificio.csv"))
av = av[av.comuna.map(cod_de_aviso).isin([COD] if COD != 13101 else [13101, 13134, 13135])].copy()
av = av.merge(ev[["aviso_id", "antiguedad_origen", "antiguedad_anios", "precio_uf"]], left_on="id", right_on="aviso_id", how="left")
av = av.merge(an.rename(columns={"aviso_id": "id", "anio": "anio_ficha"}), on="id", how="left")
print(f"\navisos de venta activos de la comuna: {len(av)} | con coordenada: {int(av.lat.notna().sum())} | con año de la ficha: {int(av.anio_ficha.notna().sum())}")

# Puntos con 20 o más avisos (revisión previa).
av["pt"] = av.lat.round(6).astype(str) + "," + av.lng.round(6).astype(str)
grandes = av.groupby("pt").agg(n=("id", "size"), condicion=("condicion", lambda s: s.value_counts().to_dict()), m2=("superficie_m2", "median"))
grandes = grandes[grandes.n >= 20].sort_values("n", ascending=False)
print(f"puntos con 20 o más avisos en la comuna: {len(grandes)}")
EDG = ed.dropna(subset=["lat"])
for pt, row in grandes.iterrows():
    la, ln = map(float, pt.split(","))
    d = dist_m(la, ln, EDG.lat.values, EDG.lng.values)
    i = int(np.argmin(d))
    print(f"  {pt}: {row.n} avisos {row.condicion}, m² mediana {row.m2:.0f} · edificio más cercano a {d[i]:.0f} m (año {EDG.anio.iloc[i]:.0f}, {EDG.deptos.iloc[i]:.0f} deptos)")

# Unión
uni = []
for _, a in av[av.lat.notna()].iterrows():
    d = dist_m(a.lat, a.lng, EDG.lat.values, EDG.lng.values)
    cerca = np.where(d <= RADIO_M)[0]
    if len(cerca) == 0:
        uni.append(("sin edificio a 35 m", None, None)); continue
    i = int(cerca[np.argmin(d[cerca])])
    anios = EDG.anio.values[cerca]
    if np.nanmax(anios) - np.nanmin(anios) > AMBIG_ANIOS:
        uni.append(("ambiguo (edificios de años distintos a 35 m)", None, None)); continue
    uni.append(("unido", EDG.index[i], d[i]))
av_c = av[av.lat.notna()].copy()
av_c["union"] = [u[0] for u in uni]; av_c["edif"] = [u[1] for u in uni]; av_c["dist"] = [u[2] for u in uni]
av_c = av_c.merge(ed[["anio", "anio_min", "anio_max", "deptos", "sup_med", "sup_p25", "sup_p75"]], left_on="edif", right_index=True, how="left")
print("\nunión de avisos:", av_c.union.value_counts().to_dict())
un = av_c[av_c.union == "unido"]
print(f"unidos: {len(un)} de {len(av_c)} ({len(un)/len(av_c):.1%}) | usados {int((un.condicion=='usado').sum())} de {int((av_c.condicion=='usado').sum())} "
      f"| nuevos {int((un.condicion=='nuevo').sum())} de {int((av_c.condicion=='nuevo').sum())} | distancia mediana {un.dist.median():.0f} m")

# Validación contra el año de la ficha
val = un[un.anio_ficha.notna()]
dif = (val.anio - val.anio_ficha)
print(f"\nvalidación: avisos unidos con año de la ficha: {len(val)} (de {int(av_c.anio_ficha.notna().sum())} con año de ficha y coordenada)")
if len(val):
    print(f"  año del catastro = año de la ficha ±2: {int((dif.abs() <= 2).sum())} ({(dif.abs() <= 2).mean():.1%}) | exacto: {int((dif == 0).sum())} "
          f"| diferencia mediana {dif.median():+.0f} · p10 {dif.quantile(.1):+.0f} · p90 {dif.quantile(.9):+.0f}")
    malos = val[dif.abs() > 2].assign(dif=dif[dif.abs() > 2])
    print("  ejemplos con más de 2 años de diferencia:")
    print(malos[["id", "anio_ficha", "anio", "anio_min", "anio_max", "dist", "deptos"]].head(10).to_string(index=False))
# Segunda validación: la antigüedad leída de la ficha en la evaluación (año ≈ 2026 − antigüedad).
fe = av_c[(av_c.antiguedad_origen == "ficha") & av_c.antiguedad_anios.notna()].copy()
fe["anio_ev"] = 2026 - fe.antiguedad_anios
ve = fe[fe.union == "unido"]
de = ve.anio - ve.anio_ev
print(f"validación 2 (antigüedad de la ficha en la evaluación): {len(fe)} avisos, unidos {len(ve)}; ±2: {int((de.abs() <= 2).sum())} "
      f"({(de.abs() <= 2).mean() if len(ve) else float('nan'):.1%})")
ambas = pd.concat([val.assign(fuente="anios_edificio", d=(val.anio - val.anio_ficha)), ve.assign(fuente="evaluacion", d=de)])
ambas = ambas.drop_duplicates("id")
print(f"validación conjunta (sin repetir avisos): {len(ambas)} unidos con año de ficha; ±2: {int((ambas.d.abs() <= 2).sum())} "
      f"({(ambas.d.abs() <= 2).mean() if len(ambas) else float('nan'):.1%})")
sup_ = av_c[(av_c.antiguedad_origen == "supuesta")]
print(f"\n7. avisos de la comuna con 25 años supuestos: {len(sup_)} | quedan unidos (tendrían año real): {int((sup_.union == 'unido').sum())} ({(sup_.union == 'unido').mean():.1%})")

# ── 4. Superficie: útil del aviso contra la del catastro, en edificios de una sola tipología ──
u = un[un.condicion == "usado"].copy()
u["disp"] = (u.sup_p75 - u.sup_p25) / u.sup_med
homog = u[(u.disp <= 0.10) & u.superficie_m2.notna()]
homog = homog.assign(ratio=homog.superficie_m2 / homog.sup_med)
print(f"\n4. superficie: usados unidos {len(u)} · en edificios de una sola tipología (rango intercuartil ≤ 10 % de la mediana): {len(homog)}")
if len(homog):
    print(f"  m² del aviso / m² del catastro: p10 {homog.ratio.quantile(.1):.3f} · p25 {homog.ratio.quantile(.25):.3f} · mediana {homog.ratio.median():.3f} "
          f"· p75 {homog.ratio.quantile(.75):.3f} · p90 {homog.ratio.quantile(.9):.3f}")
    print(f"  dentro de ±5 %: {(homog.ratio.between(.95, 1.05)).mean():.1%} | el aviso dice menos (< 0,95): {(homog.ratio < .95).mean():.1%} | más (> 1,05): {(homog.ratio > 1.05).mean():.1%}")
cerca_sup = u[u.superficie_m2.notna()].copy()
if len(cerca_sup):
    # Todos los usados unidos: contra el depto del catastro de su edificio con la superficie más parecida (cota inferior de la brecha).
    dps = dp.groupby("edif").sup_h.apply(lambda s: np.sort(s.dropna().astype(float).values))
    def mas_cercana(r):
        arr = dps.get(r.edif)
        if arr is None or len(arr) == 0: return np.nan
        j = np.searchsorted(arr, r.superficie_m2); cand = arr[max(0, j - 1):j + 1]
        return cand[np.argmin(np.abs(cand - r.superficie_m2))]
    cerca_sup["sup_cat"] = cerca_sup.apply(mas_cercana, axis=1)
    print(f"  todos los usados unidos ({len(cerca_sup)}): mediana m² aviso / m² catastro del edificio {np.nanmedian(cerca_sup.superficie_m2 / cerca_sup.sup_med):.3f}")

# ── Descuento real: aviso contra ventas limpias del mismo edificio en 24 meses ──
vd = pd.read_pickle(os.path.join(out, "ventas_deptos_con_motivo.pkl"))
vd = vd[vd.cod.isin(CODS) & vd.motivo.isna() & (vd.fi > pd.Timestamp("2024-10-30"))].copy()
vd["dir_edificio"] = vd.direccion.map(base_dir)
mapa = dp.drop_duplicates(["comuna", "manzana", "predio"]).set_index(["comuna", "manzana", "predio"]).edif
vd["edif"] = [mapa.get((int(c), m, p_)) for c, m, p_ in zip(vd.cod, vd.manzana_i, vd.predio_i)]
porv = vd.groupby("edif").agg(n_ventas=("uf_m2", "size"), uf_m2_cierre=("uf_m2", "median"), sup_venta=("sup_h", "median"))
uf_ref = 41435
un = un.assign(uf=np.where(un.moneda == "UF", un.precio, un.precio / uf_ref))
un = un.assign(uf_m2_aviso=un.uf / un.superficie_m2)
d24 = un.merge(porv, left_on="edif", right_index=True, how="inner")
d24 = d24[(d24.n_ventas >= 3) & d24.uf_m2_aviso.between(10, 300)]
for etiqueta, x in (("todos", d24), ("usados", d24[d24.condicion == "usado"]), ("nuevos", d24[d24.condicion == "nuevo"])):
    if len(x) == 0: continue
    r = x.uf_m2_cierre / x.uf_m2_aviso - 1
    print(f"\ndescuento cierre (24 m, mismo edificio, 3+ ventas) contra aviso — {etiqueta}: {len(x)} avisos en {x.edif.nunique()} edificios | "
          f"mediana {r.median()*100:+.1f} % · p25 {r.quantile(.25)*100:+.1f} · p75 {r.quantile(.75)*100:+.1f}")
if len(homog):
    k = homog.ratio.median()
    r = (d24.uf_m2_cierre * k) / d24.uf_m2_aviso - 1
    print(f"con el cierre pasado a m² útiles del aviso (× {k:.3f}): mediana {r.median()*100:+.1f} %")
av_c.drop(columns=["pt"]).to_csv(os.path.join(out, "geocode", f"union_{COD}.csv"), index=False)
# Los puntos de los edificios, para la carga (sii_edificios.lat/lng).
ed[ed.lat.notna()][["lat", "lng", "roof", "n_dir"]].rename_axis("clave").reset_index().to_csv(
    os.path.join(out, "geocode", f"edificios_geo_{COD}.csv"), index=False)
print(f"puntos de edificio guardados: {int(ed.lat.notna().sum())}")
