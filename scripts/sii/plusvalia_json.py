"""Exporta la plusvalía observada por comuna (agregados, sin ventas individuales) a un JSON del repo.

Uso:
    python -I -X utf8 scripts/sii/plusvalia_json.py <carpeta-salida> docs/sii/plusvalia-por-comuna.json

Lee <carpeta-salida>/ventas_deptos_con_motivo.pkl (de ventas.py). Pares = ventas limpias consecutivas
del mismo depto, separadas por 4-6 años («5») o 9-11 años («10»), en UF (real). Tipo del par según la
primera venta del par: «primera venta → reventa» o «reventa → reventa».
"""
import json, os, sys
from datetime import date
import numpy as np
import pandas as pd
sys.path.insert(0, os.path.dirname(__file__))
from comun import RM
import limpieza

src, destino = sys.argv[1], sys.argv[2]
d = pd.read_pickle(os.path.join(src, "ventas_deptos_con_motivo.pkl"))
d = d[d.motivo.isna()].sort_values("fi").copy()
gk = ["cod", "manzana_i", "predio_i"]
d["sig_uf"] = d.groupby(gk).uf.shift(-1)
d["sig_fi"] = d.groupby(gk).fi.shift(-1)
p = d[d.sig_uf.notna()].copy()
p["anios"] = (p.sig_fi - p.fi).dt.days / 365.25
p["anual"] = (p.sig_uf / p.uf) ** (1 / p.anios) - 1
p["tipo"] = np.where(p.clase == "primera venta", "primera_a_reventa", "reventa_a_reventa")
p["horizonte"] = np.select([p.anios.between(4, 6), p.anios.between(9, 11)], ["5", "10"], "")
p = p[p.horizonte != ""]
NOMBRE = {c: n.title() for c, n in RM.items()}
NOMBRE.update({13101: "Santiago Centro", 13134: "Santiago Oeste", 13135: "Santiago Sur"})

def resumen(x):
    out = {}
    for tipo in ("reventa_a_reventa", "primera_a_reventa"):
        for h in ("5", "10"):
            v = x[(x.tipo == tipo) & (x.horizonte == h)].anual
            k = f"{tipo}_{h}"
            if len(v) == 0:
                out[k] = {"pares": 0, "mediana_pct": None, "p25_pct": None, "p75_pct": None}
            else:
                out[k] = {"pares": int(len(v)),
                          "mediana_pct": round(float(v.median() * 100), 2),
                          "p25_pct": round(float(v.quantile(.25) * 100), 2),
                          "p75_pct": round(float(v.quantile(.75) * 100), 2)}
    return out

filas = []
for cod, g in p.groupby("cod"):
    filas.append({"comuna": NOMBRE[int(cod)], "codigo_sii": int(cod), **resumen(g)})
filas.sort(key=lambda f: -f["reventa_a_reventa_5"]["pares"])
filas.append({"comuna": "Santiago", "codigo_sii": [13101, 13134, 13135],
              **resumen(p[p.cod.isin([13101, 13134, 13135])])})
filas.append({"comuna": "RM", "codigo_sii": None, **resumen(p)})

doc = {
    "descripcion": "Plusvalía real observada de deptos (variación anual compuesta en UF) por comuna, con pares de "
                   "ventas del mismo depto. Agregados; sin ventas individuales.",
    "generado": date.today().isoformat(),
    "corte_ventas": "2026-10-30",
    "catastro": "2026-2",
    "reglas_limpieza": limpieza.REGLAS_VERSION,
    "definiciones": {
        "par": "dos ventas limpias consecutivas del mismo depto",
        "horizonte_5": "entre 4 y 6 años entre las dos ventas",
        "horizonte_10": "entre 9 y 11 años entre las dos ventas",
        "primera_a_reventa": "la primera venta del par es la primera venta del depto (hasta 3 años después de "
                             "construido, edificios de 2000 en adelante)",
        "reventa_a_reventa": "la primera venta del par ya es una reventa",
        "pct": "variación anual compuesta, en UF (real), en porcentaje",
        "muestra": "con menos de 30 pares la cifra no es confiable",
    },
    "comunas": filas,
}
with open(destino, "w", encoding="utf-8", newline="\n") as f:
    json.dump(doc, f, ensure_ascii=False, indent=2)
    f.write("\n")
print(f"{len(filas)} filas → {destino}")
for f_ in filas[-2:]:
    print(f_["comuna"], {k: v for k, v in f_.items() if k.endswith(("_5", "_10"))})
