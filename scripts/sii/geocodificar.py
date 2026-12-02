"""Geocodifica una vez las direcciones de edificio de UNA comuna (prueba de Ñuñoa, parte 3 punto 5).

Uso:
    python -I -X utf8 scripts/sii/geocodificar.py <carpeta-salida> <.env.local> [codigo_comuna=15105] [tope=4000] [nombre=Ñuñoa]

- A Google va SOLO la dirección del edificio (calle + número + comuna), nunca la del depto.
- La llave se lee de GOOGLE_GEOCODING_KEY_SII en el .env.local al ejecutar; no se imprime ni se guarda.
- TOPE DURO de llamadas, TOTAL de todas las corridas y comunas (no por corrida), contado en <carpeta-salida>/geocode/llamadas.txt (sobrevive a una segunda corrida):
  si el registro llega al tope, no sale ninguna llamada más.
- Cada respuesta se guarda en <carpeta-salida>/geocode/cache.jsonl: una dirección no se pide dos veces.
- Nada de esto toca Supabase ni scraped_properties. Las respuestas quedan fuera del repo.
"""
import json, os, re, sys, time, urllib.parse, urllib.request
import pandas as pd

out, env_path = sys.argv[1], sys.argv[2]
COD = int(sys.argv[3]) if len(sys.argv) > 3 else 15105
TOPE = int(sys.argv[4]) if len(sys.argv) > 4 else 4000
NOMBRE_COMUNA = {COD: sys.argv[5] if len(sys.argv) > 5 else "Ñuñoa"}
gdir = os.path.join(out, "geocode"); os.makedirs(gdir, exist_ok=True)
REG, CACHE = os.path.join(gdir, "llamadas.txt"), os.path.join(gdir, "cache.jsonl")

def leer_llave(path):
    with open(path, encoding="utf-8") as f:
        for linea in f:
            if linea.startswith("GOOGLE_GEOCODING_KEY_SII="):
                v = linea.split("=", 1)[1].strip().strip('"').strip("'")
                if v:
                    return v
    raise SystemExit("falta GOOGLE_GEOCODING_KEY_SII en el .env.local")

# Abreviaturas del catastro → como las entiende un geocodificador.
ABREV = [(r"\bAVDA\.?\b|\bAV\.?\b", "AVENIDA"), (r"\bPJE\.?\b|\bPJ\.?\b", "PASAJE"), (r"\bDR\.?\b", "DOCTOR"),
         (r"\bGRAL\.?\b|\bGRL\.?\b", "GENERAL"), (r"\bPDTE\.?\b", "PRESIDENTE"), (r"\bSTA\.?\b", "SANTA"), (r"\bSTO\.?\b", "SANTO"),
         (r"\bCAP\.?\b", "CAPITAN"), (r"\bCMTE\.?\b", "COMANDANTE"), (r"\bPROF\.?\b", "PROFESOR"), (r"\bMONS\.?\b", "MONSEÑOR")]
def limpiar(d):
    s = d.upper()
    for a, b in ABREV:
        s = re.sub(a, b, s)
    return re.sub(r"\s+", " ", s).strip()

def numero_de(d):
    m = re.findall(r"\b0*(\d{1,5})\b", d)
    return m[-1] if m else None

if __name__ == "__main__":
    dirs = pd.read_csv(os.path.join(out, f"edificios_{COD}.csv"))  # de union_nunoa.py preparar
    pedidas = {}
    if os.path.exists(CACHE):
        with open(CACHE, encoding="utf-8") as f:
            for linea in f:
                r = json.loads(linea); pedidas[r["consulta"]] = r
    llamadas = int(open(REG).read().strip()) if os.path.exists(REG) else 0
    llave = leer_llave(env_path)
    print(f"direcciones: {len(dirs)} | ya en caché: {len(pedidas)} | llamadas hechas antes: {llamadas} | tope: {TOPE}")
    nuevas = 0
    for d in dirs.dir_edificio.unique():
        consulta = f"{limpiar(d)}, {NOMBRE_COMUNA[COD]}, Región Metropolitana, Chile"
        if consulta in pedidas:
            continue
        if llamadas >= TOPE:
            print(f"TOPE alcanzado ({TOPE}): no sale ninguna llamada más"); break
        q = urllib.parse.urlencode({"address": consulta, "region": "cl", "components": "country:CL", "language": "es", "key": llave})
        try:
            with urllib.request.urlopen(f"https://maps.googleapis.com/maps/api/geocode/json?{q}", timeout=15) as resp:
                cuerpo = json.loads(resp.read().decode("utf-8"))
        except Exception as e:  # sin la URL en el mensaje: lleva la llave
            cuerpo = {"status": "ERROR_RED", "error": type(e).__name__}
        llamadas += 1; nuevas += 1
        with open(REG, "w") as f:
            f.write(str(llamadas))
        if cuerpo.get("status") in ("REQUEST_DENIED", "OVER_QUERY_LIMIT", "OVER_DAILY_LIMIT"):
            print(f"Google respondió {cuerpo.get('status')}: me detengo ({cuerpo.get('error_message', '')[:120]})"); break
        r = {"dir_edificio": d, "consulta": consulta, "numero": numero_de(d), "status": cuerpo.get("status"),
             "resultados": [{"tipos": x.get("types"), "precision": x.get("geometry", {}).get("location_type"),
                             "parcial": bool(x.get("partial_match")), "lat": x["geometry"]["location"]["lat"],
                             "lng": x["geometry"]["location"]["lng"], "formatted": x.get("formatted_address"),
                             "componentes": {",".join(c["types"]): c["long_name"] for c in x.get("address_components", [])}}
                            for x in cuerpo.get("results", [])[:3]]}
        with open(CACHE, "a", encoding="utf-8") as f:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
        pedidas[consulta] = r
        time.sleep(0.03)
    print(f"llamadas nuevas: {nuevas} | total registrado: {llamadas}")
