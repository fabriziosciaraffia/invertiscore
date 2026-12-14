# ─────────────────────────────────────────────────────────────────────────────
# VALOR CON VENTAS REALES · TERCERA VUELTA · 08 · junta las partes de 06-efecto-atajo.ts y cuenta:
#   · cuántos usados cambian de nivel (Comprar / Ajustar / No conviene), en total y por comuna;
#   · los Comprar de hoy contra los que quedarían con el radio dividido por la brecha;
#   · lo mismo para la regla de precio bajo del radio.
#   python 08-agregar-efecto.py <carpeta-cache> [partes=8]
# ─────────────────────────────────────────────────────────────────────────────
import json, sys, os
sys.stdout.reconfigure(encoding="utf-8")
from collections import Counter, defaultdict

C = sys.argv[1]
DE = int(sys.argv[2]) if len(sys.argv) > 2 else 8
filas = []
for k in range(DE):
    p = os.path.join(C, f"efecto-atajo-{k}de{DE}.json")
    filas += json.load(open(p, encoding="utf-8"))
ids = [f["id"] for f in filas]
assert len(ids) == len(set(ids)), "ids repetidos entre partes"

calc = [f for f in filas if not f.get("sinCalculo")]
con_nivel = [f for f in calc if f.get("nivelHoy")]
con_factor = [f for f in con_nivel if f.get("factor")]
cambia = [f for f in con_nivel if f["nivelHoy"] != f["nivelCor"]]
trans = Counter(f"{f['nivelHoy']} → {f['nivelCor']}" for f in cambia)
hoy = Counter(f["nivelHoy"] for f in con_nivel)
cor = Counter(f["nivelCor"] for f in con_nivel)

por = defaultdict(lambda: Counter())
for f in con_nivel:
    c = por[f["comuna"]]
    c["n"] += 1
    c["cambia"] += f["nivelHoy"] != f["nivelCor"]
    c["comprarHoy"] += f["nivelHoy"] == "Comprar"
    c["comprarCor"] += f["nivelCor"] == "Comprar"
    c["bajoHoy"] += bool(f.get("bajoHoy"))
    c["bajoCor"] += bool(f.get("bajoCor"))
    c["conFactor"] += bool(f.get("factor"))

out = {
    "filas": len(filas),
    "sin_calculo": len(filas) - len(calc),
    "con_nivel": len(con_nivel),
    "con_radio": sum(bool(f.get("conRadio")) for f in con_nivel),
    "con_factor": len(con_factor),
    "niveles_hoy": dict(hoy),
    "niveles_corregido": dict(cor),
    "cambian_de_nivel": len(cambia),
    "cambian_pct": round(100 * len(cambia) / max(1, len(con_nivel)), 1),
    "transiciones": dict(trans.most_common()),
    "comprar": {"hoy": hoy["Comprar"], "corregido": cor["Comprar"],
                "se_mantienen": sum(f["nivelHoy"] == "Comprar" and f["nivelCor"] == "Comprar" for f in con_nivel),
                "nuevos": sum(f["nivelHoy"] != "Comprar" and f["nivelCor"] == "Comprar" for f in con_nivel)},
    "precio_bajo": {"hoy": sum(bool(f.get("bajoHoy")) for f in con_nivel),
                    "corregido": sum(bool(f.get("bajoCor")) for f in con_nivel),
                    "se_mantienen": sum(bool(f.get("bajoHoy")) and bool(f.get("bajoCor")) for f in con_nivel),
                    "nuevos": sum(not f.get("bajoHoy") and bool(f.get("bajoCor")) for f in con_nivel)},
    "por_comuna": {k: dict(v) for k, v in sorted(por.items(), key=lambda kv: -kv[1]["n"])},
}
json.dump(out, open(os.path.join(C, "efecto-atajo.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(json.dumps({k: v for k, v in out.items() if k != "por_comuna"}, ensure_ascii=False, indent=1))
print("comuna | n | cambian | Comprar hoy → corr | bajo hoy → corr | con factor")
for k, v in out["por_comuna"].items():
    print(f"{k} | {v['n']} | {v['cambia']} | {v['comprarHoy']} → {v['comprarCor']} | {v['bajoHoy']} → {v['bajoCor']} | {v['conFactor']}")
