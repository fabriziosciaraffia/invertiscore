"""Santiago: el año publicado contra el del catastro (punto 4 de la etapa de carga). Solo lectura; sin geocodificar.

Uso:
    python -I -X utf8 scripts/sii/santiago_anio.py clasificar <carpeta-salida> <.env.local> [n=200]
        → n avisos unidos cuyo año no calza, clasificados con los criterios de la revisión a mano de 30 (validados contra ella).
    python -I -X utf8 scripts/sii/santiago_anio.py lejanos <carpeta-salida> <.env.local>
        → qué son los pines de Santiago a más de 100 m de cualquier edificio de deptos.

Lee roles.pkl, geocode/edificios_geo_<cod>.csv, geocode/union_<cod>.csv y avisos/*.csv. Los títulos de los avisos se leen de la base
(GET, solo lectura; credenciales del .env.local al ejecutar, no se imprimen).
"""
import json, os, re, sys, urllib.parse, urllib.request
import numpy as np
import pandas as pd
sys.path.insert(0, os.path.dirname(__file__))
from edificios_base import base, clave_edificio
from comun import normalizar

modo, out, env_path = sys.argv[1], sys.argv[2], sys.argv[3]
pd.set_option("display.width", 250); pd.set_option("display.max_colwidth", 40)

def credenciales():
    v = {}
    for l in open(env_path, encoding="utf-8"):
        if "=" in l and not l.startswith("#"):
            k, x = l.split("=", 1); v[k.strip()] = x.strip().strip('"').strip("'")
    return v["NEXT_PUBLIC_SUPABASE_URL"], v["SUPABASE_SERVICE_ROLE_KEY"]

def titulos(ids):
    url, key = credenciales()
    out_ = {}
    for i in range(0, len(ids), 100):
        lote = ",".join(ids[i:i + 100])
        q = f"{url}/rest/v1/scraped_properties?select=id,titulo,direccion&id=in.({lote})&order=id.asc&limit=100"
        req = urllib.request.Request(q, headers={"apikey": key, "Authorization": f"Bearer {key}"})
        for r in json.loads(urllib.request.urlopen(req, timeout=60).read()):
            out_[r["id"]] = f"{r.get('titulo') or ''} {r.get('direccion') or ''}"
    return out_

def dist_m(la, ln, LA, LN):
    p1, p2 = np.radians(la), np.radians(LA)
    a = np.sin((p2 - p1) / 2) ** 2 + np.cos(p1) * np.cos(p2) * np.sin(np.radians(LN - ln) / 2) ** 2
    return 2 * 6371000 * np.arcsin(np.sqrt(a))

PALABRAS_VACIAS = {"AVENIDA", "PASAJE", "CALLE", "DEPARTAMENTO", "DEPTO", "SANTIAGO", "CENTRO", "VENTA", "METRO", "SANTA", "SANTO", "GENERAL", "DOCTOR"}
def calle(dir_):
    """Las palabras del nombre de la calle (sin el número), de 4 letras o más."""
    t = re.sub(r"\d.*$", "", normalizar(dir_ or ""))
    return {w for w in re.findall(r"[A-Z]{4,}", t) if w not in PALABRAS_VACIAS}

def nombra(texto, dir_):
    ws = calle(dir_)
    return bool(ws) and any(w in normalizar(texto) for w in ws)

def edificios(cods):
    r = pd.read_pickle(os.path.join(out, "roles.pkl"))
    dp = r[r.es_depto & r.comuna.isin(cods)].copy()
    dp["dir"] = dp.direccion.map(base)
    dp["clave"] = [clave_edificio(c, bc, bm, bp, m, d) for c, bc, bm, bp, m, d in zip(dp.comuna, dp.bc1_comuna, dp.bc1_manzana, dp.bc1_predio, dp.manzana, dp.dir)]
    e = dp.groupby("clave").agg(dir=("dir", lambda s: s.mode().iloc[0]), anio=("anio", lambda s: s.mode().iloc[0]), deptos=("predio", "size"),
                                sup_p10=("sup_h", lambda s: s.quantile(.1)), sup_p90=("sup_h", lambda s: s.quantile(.9)))
    sups = dp.groupby("clave").sup_h.apply(lambda s: np.sort(s.dropna().astype(float).values))
    return e, sups

if modo == "clasificar":
    n = int(sys.argv[4]) if len(sys.argv) > 4 else 200
    e, _ = edificios([13101, 13134, 13135])
    g = pd.read_csv(os.path.join(out, "geocode", "edificios_geo_13101.csv")).set_index("clave")
    eg = e.join(g[["lat", "lng"]], how="inner")
    u = pd.read_csv(os.path.join(out, "geocode", "union_13101.csv"))
    u["ref"] = u.anio_ficha.fillna(2026 - u.antiguedad_anios.where(u.antiguedad_origen == "ficha"))
    v = u[(u.union == "unido") & u.ref.notna()]
    fallas = v[(v.anio - v.ref).abs() > 2]
    # La muestra de 30 revisada a mano (02-dic-2026), con mi juicio.
    manual_pin = {"a581d340", "1099caff", "033c5df2", "2b02278c", "9f4d10f7", "91fcb669", "1cf62c2d"}
    manual_sd = {"24599ff8", "9143db52"}
    m30 = pd.read_csv(os.path.join(out, "geocode", "fallas_13101.csv"))
    resto = fallas[~fallas.id.isin(m30.id)].sample(min(n - 30, len(fallas) - 30), random_state=20261202)
    muestra = pd.concat([fallas[fallas.id.isin(m30.id)], resto])
    tit = titulos(muestra.id.tolist())
    filas = []
    for _, a in muestra.iterrows():
        ed = e.loc[a.edif]
        texto = tit.get(a.id, "")
        d = dist_m(a.lat, a.lng, eg.lat.values, eg.lng.values)
        x = eg.assign(d=d)
        cal = x[((x.anio - a.ref).abs() <= 2) & (x.d <= 120) & (x.index != a.edif)]
        m2_pin = bool(ed.sup_p10 * 0.85 <= a.superficie_m2 <= ed.sup_p90 * 1.15) if pd.notna(a.superficie_m2) else False
        cal_m2 = cal[(cal.sup_p10 * 0.85 <= a.superficie_m2) & (a.superficie_m2 <= cal.sup_p90 * 1.15)] if pd.notna(a.superficie_m2) else cal.iloc[0:0]
        nombra_pin = nombra(texto, ed.dir)
        nombra_otro = any(nombra(texto, dd) for dd in cal.dir) and not nombra_pin
        if nombra_otro:
            causa = "pin mal puesto"
        elif nombra_pin and m2_pin:
            causa = "año mal publicado"
        elif not m2_pin and len(cal_m2):
            causa = "pin mal puesto"
        elif m2_pin and not len(cal_m2):
            causa = "año mal publicado"
        else:
            causa = "sin determinar"
        filas.append({"id": a.id, "pref": a.id[:8], "causa": causa, "dist": a.dist, "año ficha": a.ref, "año catastro": ed.anio, "deptos": ed.deptos,
                      "m2 calza": m2_pin, "nombra pin": nombra_pin, "nombra otro": nombra_otro, "otro con año a 120 m": len(cal), "m30": a.id in set(m30.id)})
    t = pd.DataFrame(filas)
    t30 = t[t.m30].copy()
    t30["manual"] = np.where(t30.pref.isin(manual_pin), "pin mal puesto", np.where(t30.pref.isin(manual_sd), "sin determinar", "año mal publicado"))
    print(f"validación contra la revisión a mano (30): coinciden {int((t30.causa == t30.manual).sum())} de {len(t30)}")
    print(pd.crosstab(t30.manual, t30.causa).to_string())
    print(f"\nmuestra de {len(t)} fallas de Santiago (las 30 a mano + {len(t) - 30} al azar): {t.causa.value_counts().to_dict()}")
    pin = (t.causa == "pin mal puesto").mean(); anio = (t.causa == "año mal publicado").mean()
    print(f"proporción entre las fallas: año {anio:.1%} · pin {pin:.1%} · sin determinar {1 - pin - anio:.1%}")
    ok = (v.anio - v.ref).abs().le(2).mean()
    print(f"acierto real estimado de la unión por pin = {ok:.1%} + {1 - ok:.1%} × {anio:.1%} = {ok + (1 - ok) * anio:.1%} "
          f"(cota alta si los «sin determinar» fueran pin: {ok + (1 - ok) * anio:.1%}; si fueran año: {ok + (1 - ok) * (1 - pin):.1%})")
    t["tramo"] = pd.cut(t.dist, [-1, 5, 10, 15, 20, 35])
    print("\npin mal puesto por distancia del pin al edificio:\n", t.groupby("tramo", observed=True).causa.apply(lambda s: f"{(s == 'pin mal puesto').mean():.0%} de {len(s)}").to_string())
    t.to_csv(os.path.join(out, "geocode", "fallas200_13101.csv"), index=False)

elif modo == "lejanos":
    e, _ = edificios([13101, 13134, 13135])
    g = pd.read_csv(os.path.join(out, "geocode", "edificios_geo_13101.csv")).set_index("clave")
    eg = e.join(g[["lat", "lng"]], how="inner")
    ua = pd.read_csv(os.path.join(out, "geocode", "union_alt_13101.csv"))
    lej = ua[ua.d_min > 100].copy()
    print(f"pines de Santiago a más de 100 m de cualquier edificio de deptos geocodificado: {len(lej)} de {len(ua)}")
    print("condición:", lej.condicion.value_counts().to_dict(), "| distancia al más cercano p50/p90/máx:", lej.d_min.quantile([.5, .9]).round().tolist(), round(lej.d_min.max()))
    lej["pt"] = lej.lat.round(5).astype(str) + "," + lej.lng.round(5).astype(str)
    rep = lej.groupby("pt").size()
    print(f"puntos distintos: {len(rep)} · pines que comparten punto con 5 o más avisos: {int(rep[rep >= 5].sum())} (en {int((rep >= 5).sum())} puntos)")
    # ¿Caen dentro de Santiago? Caja de los edificios de deptos de la comuna (aproximación).
    dentro = lej.lat.between(eg.lat.min(), eg.lat.max()) & lej.lng.between(eg.lng.min(), eg.lng.max())
    print(f"dentro de la caja de los edificios de deptos de Santiago: {int(dentro.sum())} · fuera: {int((~dentro).sum())}")
    # El catastro entero (no solo deptos): ¿hay algún rol con dirección cerca? No hay coordenadas de roles no geocodificados; se mide
    # contra los edificios de deptos SIN punto (104): ¿alguno tiene la calle que nombra el título?
    tit = titulos(lej.id.tolist())
    lej["titulo"] = lej.id.map(tit).fillna("")
    sin_punto = e[~e.index.isin(eg.index)]
    lej["nombra_sin_punto"] = [any(nombra(tx, d) for d in sin_punto.dir) for tx in lej.titulo]
    print(f"títulos que nombran la calle de un edificio de deptos sin punto (el pin podría ser de ese edificio): {int(lej.nombra_sin_punto.sum())}")
    # Proyectos nuevos: nombre de proyecto en el título y edificio de 2023+ (todavía no en el catastro de 2026-2).
    print("ejemplos (condición, distancia, título):")
    for _, r in lej.sample(min(15, len(lej)), random_state=3).iterrows():
        print(f"  {r.condicion:6s} {r.d_min:5.0f} m · {r.titulo[:80]}")
    lej[["id", "condicion", "d_min", "pt", "titulo", "nombra_sin_punto"]].to_csv(os.path.join(out, "geocode", "lejanos_13101.csv"), index=False)

elif modo == "regla":
    # La regla candidata: si el pin cae a X m o menos de un edificio del catastro y algún depto de ese edificio tiene la superficie del
    # aviso (±5 % o ±2 m²), el año es el del catastro. Solo usados (un nuevo todavía no está en el catastro). Para Ñuñoa y Santiago,
    # las comunas con edificios geocodificados.
    filas = []
    for cod, cods in ((15105, [15105]), (13101, [13101, 13134, 13135])):
        e, sups = edificios(cods)
        g = pd.read_csv(os.path.join(out, "geocode", f"edificios_geo_{cod}.csv")).set_index("clave")
        eg = e.join(g[["lat", "lng"]], how="inner")
        u = pd.read_csv(os.path.join(out, "geocode", f"union_{cod}.csv"))
        u = u[(u.condicion == "usado") & u.lat.notna() & u.superficie_m2.notna()]
        for _, a in u.iterrows():
            d = dist_m(a.lat, a.lng, eg.lat.values, eg.lng.values)
            i = int(np.argmin(d))
            clave = eg.index[i]
            arr = sups.get(clave)
            tol = max(2.0, 0.05 * a.superficie_m2)
            calza = arr is not None and len(arr) and bool(np.any(np.abs(arr - a.superficie_m2) <= tol))
            anio_actual = (2026 - a.antiguedad_anios) if a.antiguedad_origen == "ficha" else None
            filas.append({"id": a.id, "comuna_cod": cod, "dist": float(d[i]), "edif": clave, "anio_cat": int(eg.anio.iloc[i]), "m2_calza": calza,
                          "origen": a.antiguedad_origen, "anio_actual": anio_actual})
    r = pd.DataFrame(filas)
    print("usados con pin:", r.groupby("comuna_cod").size().to_dict())
    for x in (5, 10, 15, 20, 35):
        ap = r[(r.dist <= x) & r.m2_calza]
        cambia = ap[(ap.origen != "ficha") | ((ap.anio_cat - ap.anio_actual).abs() > 2)]
        por = ap.groupby("comuna_cod").size().to_dict(); porc = cambia.groupby("comuna_cod").size().to_dict()
        print(f"  umbral {x:>2} m: aplica a {len(ap)} {por} · cambia el año en {len(cambia)} {porc} "
              f"(de ellos con 25 años supuestos: {int((cambia.origen == 'supuesta').sum())}, con año de ficha distinto en más de 2: {int((cambia.origen == 'ficha').sum())})")
    r.to_csv(os.path.join(out, "geocode", "regla_anio_catastro.csv"), index=False)
