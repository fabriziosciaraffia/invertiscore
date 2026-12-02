"""El freno gradual por comuna, desde docs/sii/plusvalia-por-comuna.json, como SQL para sii_freno_comuna (se corre con cada corte).

Uso:
    python -I -X utf8 scripts/sii/freno.py [docs/sii/plusvalia-por-comuna.json] > freno.sql

Freno = mitad del diferencial negativo (reventa a reventa a 5 años, pares desde 2016, comuna − RM) × pares / (pares + 300),
con tope de 1 punto; nunca un diferencial positivo. La comuna va como la escriben los avisos (con tildes); «Santiago» es la fila
que junta 13101, 13134 y 13135. Lo mismo que src/lib/activo/regla-activo.ts › frenoGradual.
"""
import json, sys

NOMBRE_AVISO = {  # JSON (sin tildes) → avisos
    "Nunoa": "Ñuñoa", "Estacion Central": "Estación Central", "Maipu": "Maipú", "Penalolen": "Peñalolén", "San Joaquin": "San Joaquín",
    "Conchali": "Conchalí", "San Ramon": "San Ramón", "Curacavi": "Curacaví", "Alhue": "Alhué", "Penaflor": "Peñaflor",
    "Til-Til": "Tiltil", "San Jose Maipo": "San José de Maipo", "Santiago": "Santiago",
}
ruta = sys.argv[1] if len(sys.argv) > 1 else "docs/sii/plusvalia-por-comuna.json"
doc = json.load(open(ruta, encoding="utf-8"))
rm = next(c for c in doc["comunas"] if c["comuna"] == "RM")["reventa_a_reventa_5"]["desde_2016"]["mediana_pct"]
filas = []
for c in doc["comunas"]:
    if c["comuna"] in ("RM",) or c["comuna"] in ("Santiago Centro", "Santiago Oeste", "Santiago Sur"):
        continue
    s = c["reventa_a_reventa_5"]["desde_2016"]
    if s["mediana_pct"] is None or not s["pares"]:
        continue
    dif = s["mediana_pct"] - rm
    freno = max(-1.0, (dif / 2) * (s["pares"] / (s["pares"] + 300))) if dif < 0 else 0.0
    nombre = NOMBRE_AVISO.get(c["comuna"], c["comuna"])
    filas.append(f"  ('{nombre.replace(chr(39), chr(39)*2)}', 'sii', '{doc['corte_ventas']}', {s['pares']}, {dif:.2f}, {freno:.2f})")
print("insert into public.sii_freno_comuna (comuna, origen, corte, pares_desde_2016, diferencial_pct, freno_pct) values")
print(",\n".join(filas))
print("on conflict (comuna) do update set corte = excluded.corte, pares_desde_2016 = excluded.pares_desde_2016,\n"
      "  diferencial_pct = excluded.diferencial_pct, freno_pct = excluded.freno_pct, calculado_at = now();")
