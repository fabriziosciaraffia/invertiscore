# ─────────────────────────────────────────────────────────────────────────────
# VALOR CON VENTAS REALES · FASE 0 (14-dic-2026) · 01 · bajar los insumos, SOLO LECTURA.
# Lee por PostgREST, en lotes de 1.000 con paginación por llave (nunca por offset largo), y guarda un caché local (pickle) en la
# carpeta que se le pase. El caché NO entra al repo: las ventas son de uso interno.
#   python scripts/analisis/valor-ventas/01-bajar.py <carpeta-cache> [.env.local]
# Las credenciales se leen del .env.local al ejecutar y no se imprimen.
# ─────────────────────────────────────────────────────────────────────────────
import os, sys, time, pickle, requests
import pandas as pd

CACHE = sys.argv[1]
ENV = sys.argv[2] if len(sys.argv) > 2 else ".env.local"
os.makedirs(CACHE, exist_ok=True)
env = {}
for l in open(ENV, encoding="utf-8"):
    if "=" in l and not l.lstrip().startswith("#"):
        k, v = l.split("=", 1); env[k.strip()] = v.strip().strip('"').strip("'")
URL = env["NEXT_PUBLIC_SUPABASE_URL"].rstrip("/") + "/rest/v1/"
H = {"apikey": env["SUPABASE_SERVICE_ROLE_KEY"], "Authorization": "Bearer " + env["SUPABASE_SERVICE_ROLE_KEY"]}
S = requests.Session()

def get(tabla, params):
    for i in range(4):
        r = S.get(URL + tabla, headers=H, params=params, timeout=120)
        if r.status_code == 200: return r.json()
        time.sleep(3 * (i + 1))
    raise RuntimeError(f"{tabla}: http {r.status_code} {r.text[:200]}")

def keyset(tabla, select, llave, filtros=None, pagina=1000):
    filas, ultimo = [], None
    while True:
        p = {"select": select, "order": f"{llave}.asc", "limit": str(pagina), **(filtros or {})}
        if ultimo is not None: p[llave] = f"gt.{ultimo}"
        lote = get(tabla, p)
        filas += lote
        if len(lote) < pagina: return filas
        ultimo = lote[-1][llave]

def guardar(nombre, filas):
    df = pd.DataFrame(filas)
    df.to_pickle(os.path.join(CACHE, nombre + ".pkl"))
    print(f"{nombre}: {len(df)} filas", flush=True)
    return df

que = set(sys.argv[3].split(",")) if len(sys.argv) > 3 else {"edificios", "ventas", "deptos", "avisos", "listados"}

if "edificios" in que:
    guardar("edificios", keyset("sii_edificios", "clave,comuna_cod,manzana,dir_edificio,anio_construccion,anio_min,anio_max,n_deptos,sup_mediana_m2,vivienda_subsidiada,lat,lng,geo_precision", "clave"))

if "ventas" in que:
    guardar("ventas", keyset("sii_ventas_deptos", "clave,comuna_cod,manzana,predio,edificio_clave,fecha_inscripcion,fecha_escritura,monto_uf,uf_equiv,sup_m2,uf_m2,clase,con_estac_bodega,monto_incluye_estac_bodega,edificio_mixto", "clave", {"motivo": "is.null"}))

if "deptos" in que:
    eds = pd.read_pickle(os.path.join(CACHE, "edificios.pkl"))
    filas = []
    for c in sorted(eds.comuna_cod.unique()):
        ultimo = None
        while True:
            p = {"select": "comuna_cod,manzana,predio,edificio_clave,direccion,sup_m2,anio,calidad,material", "comuna_cod": f"eq.{c}",
                 "order": "manzana.asc,predio.asc", "limit": "1000"}
            if ultimo: p["or"] = f"(manzana.gt.{ultimo[0]},and(manzana.eq.{ultimo[0]},predio.gt.{ultimo[1]}))"
            lote = get("sii_deptos", p)
            filas += lote
            if len(lote) < 1000: break
            ultimo = (lote[-1]["manzana"], lote[-1]["predio"])
        print(f"  deptos {c}: {len(filas)}", flush=True)
    guardar("deptos", filas)

if "avisos" in que:
    sel = ("aviso_id,precio_uf,comuna,condicion,antiguedad_anios,antiguedad_origen,venta,evaluado_at,veredicto_20,veredicto_30,"
           "valor_medio_uf,valor_medio_testigo,g_empate,g_pesimista,g_normal,nivel_activo,"
           "scraped_properties!inner(lat,lng,direccion,comuna,superficie_m2,dormitorios,is_active,titulo,estacionamientos,bodegas)")
    guardar("avisos", keyset("avisos_evaluados", sel, "aviso_id", {"condicion": "eq.usado"}))

if "inventario" in que:
    # Tercera vuelta: todo el inventario (venta y arriendo, usados y nuevos), para el atajo por comuna y para ubicar edificios con
    # las direcciones de los propios avisos. Solo lectura.
    guardar("inventario", keyset("scraped_properties", "id,type,condicion,comuna,lat,lng,superficie_m2,dormitorios,precio,moneda,created_at,"
                                 "scraped_at,is_active,direccion,titulo", "id"))

if "listados" in que:
    # Los avisos usados en venta de las comunas con edificios ubicados (vivos y dados de baja), con su ventana de vida: para
    # reconstruir el «radio de avisos» de la fecha de cada venta (D, método de hoy).
    filas = []
    for com in ["Ñuñoa", "Santiago"]:
        filas += keyset("scraped_properties", "id,comuna,lat,lng,superficie_m2,dormitorios,precio,moneda,created_at,scraped_at,is_active", "id",
                        {"type": "eq.venta", "condicion": "eq.usado", "comuna": f"eq.{com}"})
    df = guardar("listados", filas)
    ids = df.id.tolist(); precios = []
    for i in range(0, len(ids), 100):
        off = 0
        while True:  # PostgREST corta en 1.000: se pagina dentro de cada lote
            lote = get("scraped_properties_precios", {"select": "id,property_id,precio,moneda,visto_en", "property_id": f"in.({','.join(map(str, ids[i:i+100]))})",
                                                      "order": "id.asc", "limit": "1000", "offset": str(off)})
            precios += lote; off += 1000
            if len(lote) < 1000: break
        if i % 3000 == 0: print(f"  precios {i}/{len(ids)}: {len(precios)}", flush=True)
    guardar("listados_precios", precios)
    guardar("uf_diaria", get("uf_diaria", {"select": "fecha,valor", "order": "fecha.asc", "limit": "1000"}))
