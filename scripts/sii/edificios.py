"""Paso 3 — Edificios del catastro y lo que hace falta para unirlos con los avisos.

Uso:
    python -I -X utf8 scripts/sii/edificios.py <carpeta-salida>

Lee roles.pkl (catastro.py) y avisos/*.csv (exportar-avisos.mjs). No geocodifica nada
ni llama a ningún servicio: solo cuenta direcciones y avisos.
"""
import os, re, sys
import numpy as np
import pandas as pd
sys.path.insert(0, os.path.dirname(__file__))
from comun import RM, cod_de_aviso

out = sys.argv[1]
roles = pd.read_pickle(os.path.join(out, "roles.pkl"))
dp = roles[roles.es_depto].copy()

# Dirección del edificio = calle + número de calle; se corta todo lo que sigue (la unidad:
# «DP 5 A», «ADP 301», «B 11», «BLCDP 304»…). El número de calle es el primer número que no
# sigue con una palabra del nombre de la calle («LOS 3 ANTONIOS 868» → «LOS 3 ANTONIOS 868»).
NO_CALLE = re.compile(r"DP|^(?:DPTO|DEPTO|DEP|DTO|TORRE|PISO|EDIF\w*|BLOCK|BLOQUE|CASA|LOCAL|OF\w*)$")
def base(dir_):
    t = re.sub(r"\s+", " ", (dir_ or "").upper()).strip().split(" ")
    for i, tok in enumerate(t):
        if i > 0 and re.fullmatch(r"0*\d{1,5}", tok):
            sig = t[i + 1] if i + 1 < len(t) else ""
            if re.fullmatch(r"[A-Z]{4,}", sig) and not NO_CALLE.search(sig):
                continue  # el número es parte del nombre de la calle
            return " ".join(t[: i + 1])
    return " ".join(t)
dp["dir_edificio"] = dp.direccion.map(base)
dp["tiene_numero"] = dp.dir_edificio.str.contains(r"\d")
dp["edif_bc"] = np.where(dp.bc1_predio.fillna(0) > 0,
                         dp.bc1_comuna.astype(str) + "-" + dp.bc1_manzana.astype(str) + "-" + dp.bc1_predio.astype(str), None)

def resumen(x, nombre):
    con_bc = x[x.edif_bc.notna()]
    sin_bc = x[x.edif_bc.isna()]
    # Direcciones a geocodificar: una por (edificio, dirección base); los sin bien común, por (comuna, manzana, dirección base).
    dirs_bc = con_bc.drop_duplicates(["edif_bc", "dir_edificio"])
    dirs_sin = sin_bc.drop_duplicates(["comuna", "manzana", "dir_edificio"])
    edif_sin = sin_bc.drop_duplicates(["comuna", "manzana", "dir_edificio"])
    print(f"\n== {nombre} ==")
    print(f"deptos: {len(x)} | edificios por bien común: {con_bc.edif_bc.nunique()} | deptos sin bien común: {len(sin_bc)} "
          f"(agrupados por manzana y dirección: {len(edif_sin)} edificios)")
    print(f"edificios en total: {con_bc.edif_bc.nunique() + len(edif_sin)}")
    print(f"direcciones distintas a geocodificar (una por edificio y número de calle): {len(dirs_bc) + len(dirs_sin)}")
    print(f"  edificios por bien común con más de una dirección (torres con otro número): "
          f"{(con_bc.groupby('edif_bc').dir_edificio.nunique() > 1).sum()}")
    sin_num = (pd.concat([dirs_bc, dirs_sin]).tiene_numero == False).sum()
    print(f"  direcciones sin número de calle (no geocodificables a la puerta): {sin_num}")
    anios = con_bc.groupby("edif_bc").anio.agg(["nunique", "min", "max"])
    print(f"  edificios con un solo año: {(anios['nunique'] == 1).sum()} | con años que difieren más de 2: "
          f"{((anios['max'] - anios['min']) > 2).sum()}")
    return len(dirs_bc) + len(dirs_sin)

nunoa = resumen(dp[dp.comuna == 15105], "Ñuñoa (15105)")
rm = resumen(dp, "RM")
print("\nejemplos de dirección de edificio en Ñuñoa:")
print(dp[dp.comuna == 15105].drop_duplicates("dir_edificio").sample(12, random_state=5)[["direccion", "dir_edificio"]].to_string(index=False))

# ---- Avisos: cuántos usan los 25 años supuestos y qué tan agrupables son por coordenada ----
av = pd.read_csv(os.path.join(out, "avisos", "avisos_venta_activos.csv"))
ev = pd.read_csv(os.path.join(out, "avisos", "avisos_evaluados.csv"))
av["cod"] = av.comuna.map(cod_de_aviso)
j = ev.merge(av[["id", "lat", "lng", "cod"]], left_on="aviso_id", right_on="id", how="left")
sup = j[j.antiguedad_origen == "supuesta"]
print(f"\n7. avisos evaluados con 25 años supuestos: {len(sup)}; con coordenada: {sup.lat.notna().sum()}; "
      f"en una comuna con catastro: {sup.cod.notna().sum()}; activos hoy: {sup.id.notna().sum()}")
print("por comuna (top 15):\n", sup.comuna.value_counts().head(15).to_string())
fic = j[j.antiguedad_origen == "ficha"]
print(f"avisos con año leído de la ficha (sirven para validar la unión): {len(fic)}, con coordenada: {fic.lat.notna().sum()}")

# Coordenadas repetidas: varios avisos en el mismo punto suelen ser el mismo edificio; un punto con
# muchísimos avisos de calles distintas es la firma de un centroide (el incidente de 2026-09).
av_rm = av[av.cod.notna() & av.lat.notna()].copy()
av_rm["pt"] = av_rm.lat.round(6).astype(str) + "," + av_rm.lng.round(6).astype(str)
c = av_rm.groupby("pt").size()
print(f"\navisos de venta activos en la RM con coordenada: {len(av_rm)} | puntos distintos: {len(c)} | "
      f"puntos con 2+ avisos: {(c >= 2).sum()} | puntos con 20+ avisos: {(c >= 20).sum()}")
print("los 5 puntos con más avisos:", c.sort_values(ascending=False).head(5).to_dict())
