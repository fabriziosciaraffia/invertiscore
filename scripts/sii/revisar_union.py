"""Revisión de la unión aviso ↔ edificio y una unión alternativa que no dependa solo del pin. Sin llamadas a servicios.

Uso:
    python -I -X utf8 scripts/sii/revisar_union.py fallas <carpeta-salida> [codigo=13101] [n=30]
        → n avisos unidos cuyo año no calza con el de la ficha, al lado de su edificio y del edificio más cercano que sí calza.
    python -I -X utf8 scripts/sii/revisar_union.py alternativa <carpeta-salida>
        → la unión por superficie y año dentro de 150 m (un único candidato), en Ñuñoa y Santiago, y los pines lejos de todo edificio.

Lee roles.pkl, geocode/edificios_geo_<cod>.csv y geocode/union_<cod>.csv (union_nunoa.py) y avisos/*.csv.
"""
import os, sys
import numpy as np
import pandas as pd
sys.path.insert(0, os.path.dirname(__file__))
from edificios_base import base, clave_edificio

modo, out = sys.argv[1], sys.argv[2]
pd.set_option("display.width", 250); pd.set_option("display.max_colwidth", 28)
CODS = {15105: [15105], 13101: [13101, 13134, 13135]}

def dist_m(la, ln, LA, LN):
    p1, p2 = np.radians(la), np.radians(LA)
    a = np.sin((p2 - p1) / 2) ** 2 + np.cos(p1) * np.cos(p2) * np.sin(np.radians(LN - ln) / 2) ** 2
    return 2 * 6371000 * np.arcsin(np.sqrt(a))

roles = pd.read_pickle(os.path.join(out, "roles.pkl"))

def edificios(cod):
    """Todos los edificios de deptos de la comuna con su año, tamaño y rango de superficie; el punto si se geocodificó."""
    dp = roles[roles.es_depto & roles.comuna.isin(CODS[cod])].copy()
    dp["dir"] = dp.direccion.map(base)
    dp["clave"] = [clave_edificio(c, bc, bm, bp, m, d) for c, bc, bm, bp, m, d in zip(dp.comuna, dp.bc1_comuna, dp.bc1_manzana, dp.bc1_predio, dp.manzana, dp.dir)]
    e = dp.groupby("clave").agg(dir=("dir", lambda s: s.mode().iloc[0]), anio=("anio", lambda s: s.mode().iloc[0]), anio_min=("anio", "min"),
                                anio_max=("anio", "max"), deptos=("predio", "size"), sup_min=("sup_h", "min"), sup_p10=("sup_h", lambda s: s.quantile(.1)),
                                sup_p90=("sup_h", lambda s: s.quantile(.9)), sup_max=("sup_h", "max"))
    g = pd.read_csv(os.path.join(out, "geocode", f"edificios_geo_{cod}.csv")).set_index("clave")
    return e.join(g[["lat", "lng"]]), dp

def avisos(cod):
    u = pd.read_csv(os.path.join(out, "geocode", f"union_{cod}.csv"))
    u["ref"] = u.anio_ficha.fillna(2026 - u.antiguedad_anios.where(u.antiguedad_origen == "ficha"))
    return u

if modo == "fallas":
    cod = int(sys.argv[3]) if len(sys.argv) > 3 else 13101
    n = int(sys.argv[4]) if len(sys.argv) > 4 else 30
    e, _ = edificios(cod); eg = e.dropna(subset=["lat"])
    u = avisos(cod)
    v = u[(u.union == "unido") & u.ref.notna()].copy()
    v = v[(v.anio - v.ref).abs() > 2]
    m = v.sample(min(n, len(v)), random_state=20261202)
    filas = []
    for _, a in m.iterrows():
        ed = e.loc[a.edif]
        d = dist_m(a.lat, a.lng, eg.lat.values, eg.lng.values)
        cal = eg.assign(d=d)[((eg.anio - a.ref).abs() <= 2)].sort_values("d")
        cal_sup = cal[(cal.sup_p10 * 0.85 <= a.superficie_m2) & (a.superficie_m2 <= cal.sup_p90 * 1.15)]
        c1 = cal_sup.iloc[0] if len(cal_sup) else (cal.iloc[0] if len(cal) else None)
        filas.append({
            "aviso": a.id[:8], "cond": a.condicion, "m2": a.superficie_m2, "dorm": a.dormitorios, "año ficha": int(a.ref),
            "pin→edif m": round(a.dist), "edif dir": ed.dir, "edif año": int(ed.anio), "deptos": int(ed.deptos),
            "edif m² p10-p90": f"{ed.sup_p10:.0f}-{ed.sup_p90:.0f}",
            "m² calza": bool(ed.sup_p10 * 0.85 <= a.superficie_m2 <= ed.sup_p90 * 1.15),
            "otro con el año: m": None if c1 is None else round(c1.d), "otro dir": None if c1 is None else c1.dir,
            "otro deptos": None if c1 is None else int(c1.deptos), "otro m² calza": None if c1 is None else bool(c1.sup_p10 * 0.85 <= a.superficie_m2 <= c1.sup_p90 * 1.15),
        })
    t = pd.DataFrame(filas)
    print(t.to_string(index=False))
    t.assign(id=m.id.values).to_csv(os.path.join(out, "geocode", f"fallas_{cod}.csv"), index=False)

elif modo == "alternativa":
    RADIO_ALT = 150
    for cod, nombre in ((15105, "Ñuñoa"), (13101, "Santiago")):
        e, _ = edificios(cod); eg = e.dropna(subset=["lat"])
        u = avisos(cod)
        uc = u[u.lat.notna()].copy()
        res, cand_n, d_min = [], [], []
        for _, a in uc.iterrows():
            d = dist_m(a.lat, a.lng, eg.lat.values, eg.lng.values)
            d_min.append(d.min())
            x = eg.assign(d=d)
            x = x[x.d <= RADIO_ALT]
            ok_sup = (x.sup_p10 * 0.85 <= a.superficie_m2) & (a.superficie_m2 <= x.sup_p90 * 1.15) if pd.notna(a.superficie_m2) else pd.Series(False, index=x.index)
            # Año: el del aviso si se conoce (ficha); si no, nuevo → edificio de 2022 en adelante; usado sin año → no filtra por año.
            if pd.notna(a.ref):
                ok_anio = (x.anio - a.ref).abs() <= 2
            elif a.condicion == "nuevo":
                ok_anio = x.anio_max >= 2022
            else:
                ok_anio = pd.Series(True, index=x.index)
            c = x[ok_sup & ok_anio]
            cand_n.append(len(c))
            res.append(c.index[0] if len(c) == 1 else None)
        uc["edif_alt"] = res; uc["cand_alt"] = cand_n; uc["d_min"] = d_min
        uc["anio_alt"] = uc.edif_alt.map(e.anio)
        print(f"\n== {nombre}: avisos con pin {len(uc)}")
        for etiqueta, sel in (("todos", uc), ("con año de ficha", uc[uc.ref.notna()]), ("con 25 años supuestos", uc[uc.antiguedad_origen == "supuesta"])):
            un = sel[sel.edif_alt.notna()]
            print(f"  {etiqueta}: {len(sel)} · unidos por la alternativa {len(un)} ({len(un)/max(len(sel),1):.1%}) · sin candidato {int((sel.cand_alt == 0).sum())} · varios {int((sel.cand_alt > 1).sum())}")
        # Acierto: solo se puede medir donde el año NO se usó para elegir. Se mide con los avisos con año de ficha, eligiendo SIN el año
        # (solo superficie) y comparando el año del elegido con el de la ficha.
        acierto = []
        for _, a in uc[uc.ref.notna()].iterrows():
            d = dist_m(a.lat, a.lng, eg.lat.values, eg.lng.values)
            x = eg.assign(d=d); x = x[x.d <= RADIO_ALT]
            c = x[(x.sup_p10 * 0.85 <= a.superficie_m2) & (a.superficie_m2 <= x.sup_p90 * 1.15)] if pd.notna(a.superficie_m2) else x.iloc[0:0]
            if len(c) == 1:
                acierto.append(abs(c.anio.iloc[0] - a.ref) <= 2)
        acierto = pd.Series(acierto, dtype=bool)
        print(f"  acierto de la alternativa SOLO con superficie (único candidato a {RADIO_ALT} m), contra el año de la ficha: "
              f"{int(acierto.sum())} de {len(acierto)} ({acierto.mean() if len(acierto) else float('nan'):.1%})")
        pin = uc[(uc.union == "unido") & uc.ref.notna()]
        print(f"  la unión por pin (35 m), mismo control: {int(((pin.anio - pin.ref).abs() <= 2).sum())} de {len(pin)}")
        # Pines lejos de todo edificio de deptos con punto (y la cota: edificios sin punto en la comuna).
        print(f"  pines a más de 50 m de cualquier edificio de deptos geocodificado: {int((uc.d_min > 50).sum())} ({(uc.d_min > 50).mean():.1%}); "
              f"usados {int(((uc.d_min > 50) & (uc.condicion == 'usado')).sum())}, nuevos {int(((uc.d_min > 50) & (uc.condicion == 'nuevo')).sum())} · "
              f"a más de 100 m: {int((uc.d_min > 100).sum())} · edificios de la comuna sin punto: {int(e.lat.isna().sum())} de {len(e)}")
        uc.to_csv(os.path.join(out, "geocode", f"union_alt_{cod}.csv"), index=False)
