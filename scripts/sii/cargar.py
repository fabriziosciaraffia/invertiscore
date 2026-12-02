"""Carga los datos del SII a la base (migración 20261207_sii_tablas.sql), desde los archivos locales.

Uso:
    python -I -X utf8 scripts/sii/cargar.py preparar <carpeta-salida>
        → arma las filas de las cuatro tablas en <salida>/carga/*.jsonl y cuenta (no toca la base).
    python -I -X utf8 scripts/sii/cargar.py cargar <carpeta-salida> <.env.local> --sql-aplicado [--tabla X] [--tanda 2000]
        → sube por tandas con upsert por la llave (se puede repetir sin duplicar; retoma donde quedó: <salida>/carga/avance.json).

Resguardos:
- Solo escribe en sii_edificios, sii_deptos, sii_ventas_deptos y aviso_edificio_sii. Nunca en scraped_properties ni en
  scraped_properties_precios.
- No corre si las tablas no existen (el SQL no está aplicado) ni sin --sql-aplicado.
- No corre en la franja de los crons pesados: 02:00 a 11:59 UTC todos los días, y los lunes hasta las 13:30 UTC (el semanal).
- Credenciales (NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY) leídas del .env.local al ejecutar; no se imprimen.
"""
import hashlib, http.client, json, math, os, sys, time, urllib.request, urllib.error
from datetime import datetime, timezone
import numpy as np
import pandas as pd
sys.path.insert(0, os.path.dirname(__file__))
from edificios_base import base as base_dir, clave_edificio
from limpieza import MOTIVOS, REGLAS_VERSION

SEMESTRE, CORTE = "2026-2", "2026-10-30"
ORDEN = ["sii_edificios", "sii_deptos", "sii_ventas_deptos", "aviso_edificio_sii"]
LLAVE = {"sii_edificios": "clave", "sii_deptos": "semestre,comuna_cod,manzana,predio", "sii_ventas_deptos": "clave", "aviso_edificio_sii": "aviso_id"}
GEO_REGLA = "puerta o cuadra, número y comuna correctos, sin punto compartido por más de 3 direcciones; parciales aceptadas (2026-12-02)"
UNION_REGLA = "cercano_35m_sin_ambiguedad_2anios"

def limpio(v):
    if v is None: return None
    if isinstance(v, (float, np.floating)):
        return None if math.isnan(v) or math.isinf(v) else float(v)
    if isinstance(v, (np.integer,)): return int(v)
    if isinstance(v, (np.bool_,)): return bool(v)
    if v is pd.NA or v is pd.NaT: return None
    return v

def entero(v):
    v = limpio(v)
    return None if v is None else int(v)

def redondo(v, d, maximo=None):
    v = limpio(v)
    if v is None: return None
    # Las columnas derivadas tienen un máximo (numeric(10,2) y (10,3)): un valor fuera de rango sale de un monto absurdo del archivo
    # (5 ventas, todas 'alto_absoluto', 02-dic-2026) y queda nulo; la venta, su monto y su motivo se cargan igual.
    if maximo is not None and abs(float(v)) >= maximo: return None
    return round(float(v), d)

def escribir(path, filas):
    with open(path, "w", encoding="utf-8") as f:
        for r in filas:
            f.write(json.dumps({k: limpio(v) for k, v in r.items()}, ensure_ascii=False) + "\n")

def preparar(out):
    cdir = os.path.join(out, "carga"); os.makedirs(cdir, exist_ok=True)
    roles = pd.read_pickle(os.path.join(out, "roles.pkl"))
    dp = roles[roles.es_depto].copy()
    dp["dir_edificio"] = dp.direccion.map(base_dir)
    dp["clave"] = [clave_edificio(c, bc, bm, bp, m, d) for c, bc, bm, bp, m, d in
                   zip(dp.comuna, dp.bc1_comuna, dp.bc1_manzana, dp.bc1_predio, dp.manzana, dp.dir_edificio)]
    rol_a_clave = dict(zip(zip(dp.comuna.astype(int), dp.manzana.astype(int), dp.predio.astype(int)), dp.clave))

    # Ventas
    v = pd.read_pickle(os.path.join(out, "ventas_deptos_con_motivo.pkl"))
    v["edificio_clave"] = [rol_a_clave.get((int(c), int(m), int(p))) for c, m, p in zip(v.cod, v.manzana_i, v.predio_i)]
    v["n"] = v.groupby(["cod", "manzana_i", "predio_i", "FECHA_INSCRIPCION", "FECHA_ESCRITURA", "mp", "mu"], dropna=False).cumcount()
    toca = [c for c in v.columns if c.startswith("toca_")]
    subs = set(v[v.motivo == "subsidiada"].edificio_clave.dropna())
    filas_v = []
    for r in v.itertuples(index=False):
        base_clave = f"{CORTE}|{int(r.cod)}|{int(r.manzana_i)}|{int(r.predio_i)}|{r.FECHA_INSCRIPCION}|{r.FECHA_ESCRITURA}|{limpio(r.mp)}|{limpio(r.mu)}|{r.n}"
        fe = pd.to_datetime(r.FECHA_ESCRITURA, format="%Y%m%d", errors="coerce")
        filas_v.append({
            "clave": hashlib.sha1(base_clave.encode()).hexdigest(), "corte": CORTE, "comuna_cod": int(r.cod), "manzana": int(r.manzana_i),
            "predio": int(r.predio_i), "edificio_clave": r.edificio_clave,
            "fecha_inscripcion": None if pd.isna(r.fi) else r.fi.date().isoformat(),
            "fecha_escritura": None if pd.isna(fe) else fe.date().isoformat(),
            "monto_pesos": entero(r.mp), "monto_uf": redondo(r.mu, 2), "uf_equiv": redondo(r.uf, 2), "sup_m2": redondo(r.sup_h, 1),
            "uf_m2": redondo(r.uf_m2, 2, 1e8), "clase": {"primera venta": "primera_venta", "reventa": "reventa"}.get(r.clase, "sin_clasificar"),
            "con_estac_bodega": bool(limpio(r.con_zl) or False), "monto_incluye_estac_bodega": bool(limpio(r.carga_zl) or False),
            "pares_nivel": r.pares_nivel, "pares_n": entero(r.pares_n), "pares_mediana_uf_m2": redondo(r.pares_mediana, 2, 1e8),
            "ratio_pares": redondo(r.ratio_pares, 3, 1e7), "ratio_avaluo": redondo(r.ratio_avaluo, 3, 1e7), "edificio_mixto": bool(limpio(r.edif_mixto) or False),
            "motivo": r.motivo if isinstance(r.motivo, str) else None,
            "motivos_todos": [m for m in MOTIVOS if bool(getattr(r, f"toca_{m}", False))], "reglas_version": REGLAS_VERSION,
        })
    assert len({f["clave"] for f in filas_v}) == len(filas_v), "claves de venta repetidas"

    # Edificios
    geo = {}
    for cod in (15105, 13101):
        p = os.path.join(out, "geocode", f"edificios_geo_{cod}.csv")
        if os.path.exists(p):
            for r in pd.read_csv(p).itertuples(index=False):
                geo[r.clave] = r
    ed = dp.groupby("clave").agg(comuna=("comuna", "first"), bc_manzana=("bc1_manzana", "first"), bc_predio=("bc1_predio", "first"),
                                  manzana=("manzana", "first"), dir_edificio=("dir_edificio", lambda s: s.mode().iloc[0]),
                                  anio=("anio", lambda s: s.mode().iloc[0] if len(s.dropna()) else np.nan), anio_min=("anio", "min"),
                                  anio_max=("anio", "max"), n=("predio", "size"), sup=("sup_h", "median"))
    ahora = datetime.now(timezone.utc).isoformat()
    filas_e = []
    for clave, r in ed.iterrows():
        g = geo.get(clave)
        con_bc = "|BC" in clave
        filas_e.append({"clave": clave, "semestre": SEMESTRE, "comuna_cod": int(r.comuna), "bc_manzana": entero(r.bc_manzana) if con_bc else None,
                        "bc_predio": entero(r.bc_predio) if con_bc else None, "manzana": int(r.manzana), "dir_edificio": r.dir_edificio,
                        "anio_construccion": entero(r.anio), "anio_min": entero(r.anio_min), "anio_max": entero(r.anio_max), "n_deptos": int(r.n),
                        "sup_mediana_m2": redondo(r.sup, 1), "vivienda_subsidiada": clave in subs,
                        "lat": redondo(g.lat, 6) if g is not None else None, "lng": redondo(g.lng, 6) if g is not None else None,
                        "geo_origen": "geocoder" if g is not None else None,
                        "geo_precision": ("puerta" if bool(g.roof) else "interpolado") if g is not None else None,
                        "geo_regla": GEO_REGLA if g is not None else None, "geo_at": ahora if g is not None else None})

    # Deptos
    filas_d = [{"semestre": SEMESTRE, "comuna_cod": int(r.comuna), "manzana": int(r.manzana), "predio": int(r.predio), "edificio_clave": r.clave,
                "direccion": r.direccion, "sup_m2": redondo(r.sup_h, 1), "anio": entero(r.anio), "material": r.material if isinstance(r.material, str) else None,
                "calidad": entero(r.calidad), "pisos": entero(r.pisos), "avaluo_total_clp": entero(r.avaluo_total),
                "avaluo_exento_clp": entero(r.avaluo_exento), "contribucion_semestral_clp": entero(r.contribucion_sem)}
               for r in dp.itertuples(index=False)]

    # Unión aviso ↔ edificio
    # Solo Ñuñoa: la unión de Santiago no pasa la validación del año (64,7 % a ±2, 02-dic-2026) y no se carga.
    filas_u = []
    for cod in (15105,):
        p = os.path.join(out, "geocode", f"union_{cod}.csv")
        if os.path.exists(p):
            u = pd.read_csv(p)
            for r in u[u.union == "unido"].itertuples(index=False):
                filas_u.append({"aviso_id": r.id, "edificio_clave": r.edif, "distancia_m": round(float(r.dist), 1), "regla": UNION_REGLA})
    claves_ed = set(ed.index)
    assert all(f["edificio_clave"] in claves_ed for f in filas_u), "unión con un edificio que no está"
    assert all(f["edificio_clave"] in claves_ed for f in filas_d)

    for nombre, filas in (("sii_edificios", filas_e), ("sii_deptos", filas_d), ("sii_ventas_deptos", filas_v), ("aviso_edificio_sii", filas_u)):
        path = os.path.join(cdir, f"{nombre}.jsonl"); escribir(path, filas)
        print(f"{nombre}: {len(filas):>9} filas · {os.path.getsize(path)/2**20:7.1f} MB en JSON")
    vv = pd.Series([f["motivo"] or "limpia" for f in filas_v]).value_counts()
    print("ventas por motivo:", vv.to_dict())
    print(f"edificios con punto: {sum(1 for f in filas_e if f['lat'] is not None)} | con vivienda subsidiada: {sum(f['vivienda_subsidiada'] for f in filas_e)}")

def en_franja_prohibida(t):
    h = t.hour + t.minute / 60
    if 2 <= h < 12: return True
    if t.weekday() == 0 and h < 13.5: return True
    return False

def credenciales(env_path):
    vals = {}
    with open(env_path, encoding="utf-8") as f:
        for linea in f:
            if "=" in linea and not linea.startswith("#"):
                k, v = linea.split("=", 1); vals[k.strip()] = v.strip().strip('"').strip("'")
    return vals["NEXT_PUBLIC_SUPABASE_URL"], vals["SUPABASE_SERVICE_ROLE_KEY"]

def pedir(url, key, metodo, ruta, cuerpo=None, extra=None):
    h = {"apikey": key, "Authorization": f"Bearer {key}", "Content-Type": "application/json"}
    h.update(extra or {})
    req = urllib.request.Request(f"{url}/rest/v1/{ruta}", data=None if cuerpo is None else cuerpo.encode("utf-8"), headers=h, method=metodo)
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.status, r.read().decode("utf-8")

def cargar(out, env_path, solo=None, tanda=2000):
    ahora = datetime.now(timezone.utc)
    if en_franja_prohibida(ahora):
        raise SystemExit(f"franja de los crons pesados ({ahora:%H:%M} UTC): no se carga. Permitido de 12:00 a 01:59 UTC (lunes desde las 13:30).")
    url, key = credenciales(env_path)
    for t in ORDEN:
        try:
            pedir(url, key, "GET", f"{t}?select=*&limit=1")
        except urllib.error.HTTPError as e:
            raise SystemExit(f"la tabla {t} no responde ({e.code}): ¿está aplicado el SQL?")
    cdir = os.path.join(out, "carga"); avance_p = os.path.join(cdir, "avance.json")
    avance = json.load(open(avance_p)) if os.path.exists(avance_p) else {}
    for t in ORDEN:
        if solo and t != solo: continue
        filas = [json.loads(l) for l in open(os.path.join(cdir, f"{t}.jsonl"), encoding="utf-8")]
        desde = avance.get(t, 0)
        t0 = time.time()
        print(f"{t}: {len(filas)} filas, desde la {desde}")
        for i in range(desde, len(filas), tanda):
            lote = filas[i:i + tanda]
            for intento in range(5):
                try:
                    pedir(url, key, "POST", f"{t}?on_conflict={LLAVE[t]}", json.dumps(lote, ensure_ascii=False),
                          {"Prefer": "resolution=merge-duplicates,return=minimal"})
                    break
                except urllib.error.HTTPError as e:
                    cuerpo = e.read().decode("utf-8")[:300]
                    if e.code < 500 or intento == 4:
                        raise SystemExit(f"{t}, tanda desde {i}: HTTP {e.code} {cuerpo}")
                    time.sleep(5 * (intento + 1))
                except (urllib.error.URLError, ConnectionError, TimeoutError, http.client.HTTPException) as e:
                    # Un corte de conexión (02-dic-2026: ConnectionResetError a los 366.000 deptos). El upsert es idempotente:
                    # repetir la tanda no duplica.
                    if intento == 4:
                        raise SystemExit(f"{t}, tanda desde {i}: {type(e).__name__} tras 5 intentos; retoma con el mismo comando")
                    time.sleep(5 * (intento + 1))
            avance[t] = i + len(lote)
            json.dump(avance, open(avance_p, "w"))
            if (i // tanda) % 25 == 0:
                print(f"  {avance[t]} / {len(filas)} · {time.time() - t0:.0f} s")
            if en_franja_prohibida(datetime.now(timezone.utc)):
                raise SystemExit(f"entró la franja de los crons: se detiene en {avance[t]}; retoma con el mismo comando")
        print(f"  listo {t}: {len(filas)} en {time.time() - t0:.0f} s")

if __name__ == "__main__":
    modo, out = sys.argv[1], sys.argv[2]
    if modo == "preparar":
        preparar(out)
    elif modo == "cargar":
        if "--sql-aplicado" not in sys.argv:
            raise SystemExit("falta --sql-aplicado: no se carga hasta que el SQL esté aplicado")
        solo = sys.argv[sys.argv.index("--tabla") + 1] if "--tabla" in sys.argv else None
        tanda = int(sys.argv[sys.argv.index("--tanda") + 1]) if "--tanda" in sys.argv else 2000
        cargar(out, sys.argv[3], solo, tanda)
