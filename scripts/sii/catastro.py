"""Paso 1 — Mide el Detalle Catastral de la RM y deja una tabla por rol.

Uso (Python con pandas):
    python -I scripts/sii/catastro.py <carpeta-zips-catastro> <carpeta-salida>

<carpeta-zips-catastro> tiene BRTMPCATAS_2026_2_<cod>.zip y BRTMPROLSEM_2026_2_<cod>.TXT.
Se ignora la subcarpeta _duplicados. Los zips se descomprimen en <carpeta-salida>/cat.
Salida: <carpeta-salida>/roles.pkl (un registro por rol, con año y superficie derivados).
"""
import os, re, sys, zipfile, glob
import pandas as pd
sys.path.insert(0, os.path.dirname(__file__))
from comun import RM, COLS_N, COLS_NL, COLS_A, COLS_AL, leer_pipe, a_int, RUT

src, out = sys.argv[1], sys.argv[2]
cat = os.path.join(out, "cat")
os.makedirs(cat, exist_ok=True)

zips = sorted(glob.glob(os.path.join(src, "BRTMPCATAS_*.zip")))
print(f"zips de catastro: {len(zips)}  (MB comprimidos: {sum(os.path.getsize(z) for z in zips)/2**20:.0f})")
rolsem = sorted(glob.glob(os.path.join(src, "BRTMPROLSEM_*.TXT")))
print(f"archivos de rol de cobro: {len(rolsem)}  (MB: {sum(os.path.getsize(z) for z in rolsem)/2**20:.0f})")

N, NL, resumen = [], [], []
campos_raros = {}
for z in zips:
    cod = int(re.search(r"_(\d{5})\.zip$", z).group(1))
    d = os.path.join(cat, str(cod))
    if not os.path.isdir(d) or not os.listdir(d):
        zipfile.ZipFile(z).extractall(d)
    arch = {k: glob.glob(os.path.join(d, f"BRTMPCATAS{k}_*"))[0] for k in ("A", "AL", "N", "NL")}
    mb = sum(os.path.getsize(p) for p in arch.values()) / 2**20
    n, nfn = leer_pipe(arch["N"], COLS_N)
    nl, nfl = leer_pipe(arch["NL"], COLS_NL)
    a, _ = leer_pipe(arch["A"], COLS_A)
    al, _ = leer_pipe(arch["AL"], COLS_AL)
    for nombre, nf, esperado in (("N", nfn, len(COLS_N) + 1), ("NL", nfl, len(COLS_NL) + 1)):
        malos = (nf != esperado).sum()
        if malos:
            campos_raros[(cod, nombre)] = malos
    resumen.append(dict(cod=cod, comuna=RM.get(cod, "?"), roles_n=len(n), lineas_nl=len(nl),
                        roles_a=len(a), lineas_al=len(al), mb=round(mb, 1)))
    N.append(n); NL.append(nl)

res = pd.DataFrame(resumen)
print(res.to_string(index=False))
print("TOTAL roles no agrícolas", res.roles_n.sum(), "| líneas NL", res.lineas_nl.sum(),
      "| roles agrícolas", res.roles_a.sum(), "| líneas AL", res.lineas_al.sum(),
      f"| MB descomprimido {res.mb.sum():.0f}")
print("filas con número de campos distinto a la estructura:", campos_raros or "ninguna")
falt = sorted(set(RM) - set(res.cod))
print("códigos RM sin catastro propio:", falt)

n = pd.concat(N, ignore_index=True)
nl = pd.concat(NL, ignore_index=True)
print("código de comuna dentro de las filas de Santiago:",
      n[n.comuna.isin(["13101", "13134", "13135"])].comuna.value_counts().to_dict())

# --- Sin dueños ni RUT: el único texto libre es la dirección. Se revisa igual. ---
for nombre, df in (("N", n), ("NL", nl)):
    texto = df.select_dtypes(include=["object", "str"]).apply(lambda c: c.str.contains(RUT, na=False)).sum().sum()
    print(f"celdas con forma de RUT en {nombre}: {texto}")
# Rol de cobro: ancho fijo de 117; letras solo en la dirección (18-57) y en 116-117.
filas_rol, raros_rol, rut_rol = 0, 0, 0
for p in rolsem:
    with open(p, encoding="latin-1") as f:
        for linea in f:
            linea = linea.rstrip("\r\n")
            filas_rol += 1
            if len(linea) != 117 or not linea[57:115].replace(" ", "").isalnum():
                raros_rol += 1
            if RUT.search(linea):
                rut_rol += 1
print(f"rol de cobro: {filas_rol} filas, {raros_rol} fuera del ancho fijo, {rut_rol} con forma de RUT")

# --- Tipos ---
for c in ("comuna", "manzana", "predio", "bc1_comuna", "bc1_manzana", "bc1_predio", "sup_terreno"):
    n[c] = a_int(n[c])
for c in ("avaluo_total", "contribucion_sem", "avaluo_exento"):
    n[c] = pd.to_numeric(n[c], errors="coerce")
for c in ("comuna", "manzana", "predio", "linea", "anio", "superficie", "pisos"):
    nl[c] = a_int(nl[c])

# --- Unidad según la dirección: «DP» depto, «BX» estacionamiento, «BD» bodega, etc. ---
suf = n.direccion.str.extract(r"\b(DP|DPTO|DEPTO|BX|BD|EST|LC|OF|CA|CS|SITIO|ST|LT|PB)\b", expand=False)
n["unidad"] = suf.fillna("")
print("\ndestino principal (roles):\n", n.destino.value_counts().head(15).to_string())
print("\nunidad por la dirección, destino H:\n", n[n.destino == "H"].unidad.value_counts().head(12).to_string())

# --- Año y superficie por rol desde las líneas de construcción ---
# Se toma la línea habitacional (destino H) de mayor superficie; si no hay, la mayor del rol.
nl["es_h"] = nl.destino == "H"
nl = nl.sort_values(["comuna", "manzana", "predio", "es_h", "superficie"], ascending=[True, True, True, False, False])
princ = nl.drop_duplicates(["comuna", "manzana", "predio"])[["comuna", "manzana", "predio", "anio", "material", "calidad", "pisos"]]
sup = nl[nl.es_h].groupby(["comuna", "manzana", "predio"]).superficie.sum().rename("sup_h")
n = n.merge(princ, on=["comuna", "manzana", "predio"], how="left").merge(sup, on=["comuna", "manzana", "predio"], how="left")

# Depto = habitacional, sin marca de casa, y con marca de depto en la dirección
# (DP, DPA, DPC, DPTO, DEP, «D 14»…) o dentro de un condominio (rol de bien común) de 3 pisos o más.
# Las casas en condominio (CASA, CS, 1-2 pisos) quedan fuera.
en_condominio = n.bc1_predio.fillna(0) > 0
marca_depto = n.direccion.str.contains(r"\b(?:DP[A-Z]?|DPTO|DEPTO|DEP|DTO)\b|\bD\s?\d", regex=True, na=False)
# Casas, y también box, bodega y estacionamiento que vienen con destino habitacional («DIEGO DE ALMAGRO 4610 BX 2»).
marca_casa = n.direccion.str.contains(r"\b(?:CASA|CS|CSA|CA|BX|BD|EST)\b", regex=True, na=False)
n["es_depto"] = (n.destino == "H") & ~marca_casa & (marca_depto | (en_condominio & (n.pisos.fillna(0) >= 3)))
print("\nroles habitacionales:", (n.destino == "H").sum(), "| deptos:", n.es_depto.sum(),
      "| con marca de depto:", (n.es_depto & marca_depto).sum(),
      "| solo por condominio de 3+ pisos:", (n.es_depto & ~marca_depto).sum(),
      "| habitacionales en condominio que quedan fuera:", ((n.destino == "H") & en_condominio & ~n.es_depto).sum())
dp = n[n.es_depto]
print("deptos con año (>0):", (dp.anio.fillna(0) > 0).sum(), f"({(dp.anio.fillna(0) > 0).mean():.1%})",
      "| con superficie H:", (dp.sup_h.fillna(0) > 0).sum(), "| superficie H mediana", dp.sup_h.median())
print("deptos por década del año:\n", (dp.anio // 10 * 10).value_counts().sort_index().to_string())

# Edificio = rol de bien común (comuna, manzana, predio 9xxxx) al que apunta cada depto.
dp_bc = dp[dp.bc1_predio.fillna(0) > 0]
edif = dp_bc.groupby(["bc1_comuna", "bc1_manzana", "bc1_predio"])
print("edificios (bien común con deptos):", edif.ngroups, "| deptos sin bien común:", len(dp) - len(dp_bc))
anios_por_edif = edif.anio.nunique()
print("edificios con un solo año entre sus deptos:", (anios_por_edif <= 1).sum(), "| con más de uno:", (anios_por_edif > 1).sum())

n.to_pickle(os.path.join(out, "roles.pkl"))
res.to_csv(os.path.join(out, "catastro_resumen.csv"), index=False)
print("\nlisto:", os.path.join(out, "roles.pkl"))
