# ─────────────────────────────────────────────────────────────────────────────
# VALOR CON VENTAS REALES · SEGUNDA VUELTA (14-dic-2026) · 04 · el precio del paquete (depto + estacionamientos + bodegas).
# SOLO LECTURA: no toca la base. Lee el archivo de origen de las ventas de la RM (todas las unidades, no solo los deptos) y el
# catastro de roles (el destino de cada rol: Z = estacionamiento, L = bodega), los dos locales.
#   python -I scripts/analisis/valor-ventas/04-paquete.py <carpeta-cache> <ventas-origen-rm.pkl> <roles.pkl> <carpeta-scripts-sii>
# Deja en la carpeta: paquete.pkl (por venta: grupo, monto del paquete y cómo se armó) y paquete.json (los conteos).
#
# Los tres grupos de reventas (como en sii_ventas_deptos):
#   1 · sin estacionamiento ni bodega en la escritura: el paquete es el depto;
#   2 · con estacionamiento o bodega con su propio monto: el paquete es el depto MÁS esos montos (reconstruido); si no se puede
#       atribuir (más de un depto en la escritura, montos en cero o repetidos), se estima con el precio suelto de la comuna;
#   3 · con estacionamiento o bodega y el monto del depto los incluye: el paquete es el monto del depto.
# La escritura es la llave del cargador: comuna + manzana + fecha de escritura + fecha de inscripción.
# ─────────────────────────────────────────────────────────────────────────────
import sys, os, json
import numpy as np, pandas as pd

C, ORIGEN, ROLES, SII = sys.argv[1:5]
sys.path.insert(0, SII)
from comun import NOMBRE_A_COD  # noqa: E402

K = ["cod", "man", "FECHA_ESCRITURA", "FECHA_INSCRIPCION"]
OUT = {}
r1 = lambda x: None if x is None or not np.isfinite(x) else round(float(x), 1)

# ── las unidades de cada escritura, con su destino ──────────────────────────
o = pd.read_pickle(ORIGEN)
o["cod"] = o.COMUNA.map(NOMBRE_A_COD).astype("Int64")
o["man"] = pd.to_numeric(o.MANZANA, errors="coerce").astype("Int64")
o["pre"] = pd.to_numeric(o.PREDIO, errors="coerce").astype("Int64")
r = pd.read_pickle(ROLES)[["comuna", "manzana", "predio", "destino", "es_depto"]].rename(columns={"comuna": "cod", "manzana": "man", "predio": "pre"})
for c in ("cod", "man", "pre"): r[c] = pd.to_numeric(r[c], errors="coerce").astype("Int64")
m = o.merge(r, on=["cod", "man", "pre"], how="left")
m["tipo"] = np.select([m.es_depto.fillna(False).astype(bool), m.destino == "Z", m.destino == "L"], ["D", "Z", "L"], "O")
m.loc[m.destino.isna(), "tipo"] = "?"
m["uf"] = np.where(m.mu > 0, m.mu, m.uf_aprox)  # el monto en UF, o los pesos a la UF del año (igual que el cargador)
OUT["origen"] = {"filas": int(len(m)), "por_tipo": {k: int(v) for k, v in m.tipo.value_counts().items()}}

# ── el precio suelto de un estacionamiento y de una bodega, por comuna (24 meses) ──
# Una venta suelta: la escritura trae una sola unidad, y es un estacionamiento o una bodega, con monto.
m["fe"] = pd.to_datetime(m.FECHA_ESCRITURA, format="%Y%m%d", errors="coerce")
tam = m.groupby(K).tipo.transform("size")
suelta = m[(tam == 1) & m.tipo.isin(["Z", "L"]) & (m.uf > 0) & (m.fe >= "2024-10-14") & (m.fe <= "2026-10-31")].copy()
suelta = suelta[((suelta.tipo == "Z") & suelta.uf.between(50, 3000)) | ((suelta.tipo == "L") & suelta.uf.between(10, 1500))]
precio_suelto = {t: suelta[suelta.tipo == t].groupby("cod").uf.agg(["median", "size"]) for t in ("Z", "L")}
rm_suelto = {t: float(suelta[suelta.tipo == t].uf.median()) for t in ("Z", "L")}
MIN_SUELTAS = 20
def suelto(t, cod):
    p = precio_suelto[t]
    return float(p.loc[cod, "median"]) if cod in p.index and p.loc[cod, "size"] >= MIN_SUELTAS else rm_suelto[t]

# ── por escritura: cuántos deptos, estacionamientos y bodegas, y sus montos ──
zl = m[m.tipo.isin(["Z", "L"])]
agg = zl.groupby(K).agg(nz=("tipo", lambda s: int((s == "Z").sum())), nl=("tipo", lambda s: int((s == "L").sum())),
                        uf_zl=("uf", lambda s: float(s.fillna(0).sum())), n_pos=("uf", lambda s: int((s.fillna(0) > 0).sum())),
                        uf_max=("uf", "max"))
nd = m[m.tipo == "D"].groupby(K).size().rename("nd")

# ── las reventas del caché ───────────────────────────────────────────────────
v = pd.read_pickle(os.path.join(C, "ventas.pkl"))
v = v[v.clase == "reventa"].copy()
v["uf_dep"] = pd.to_numeric(v.uf_equiv, errors="coerce")
v["g"] = np.where(~v.con_estac_bodega.fillna(False).astype(bool), 1, np.where(v.monto_incluye_estac_bodega.fillna(False).astype(bool), 3, 2))
x = v.assign(cod=v.comuna_cod.astype("Int64"), man=v.manzana.astype("Int64"),
             FECHA_ESCRITURA=v.fecha_escritura.astype(str).str.replace("-", ""), FECHA_INSCRIPCION=v.fecha_inscripcion.astype(str).str.replace("-", ""))
x = x.merge(agg, left_on=K, right_index=True, how="left").merge(nd, left_on=K, right_index=True, how="left")
x["nd"] = x.nd.fillna(1)

def armar(s):
    if s.g == 1: return s.uf_dep, "depto solo", 0.0, 0.0
    if s.g == 3: return s.uf_dep, "monto ya incluido", 0.0, 0.0
    if pd.isna(s.nz): return s.uf_dep + suelto("Z", s.cod), "estimado: la escritura no aparece en el origen", 1.0, 0.0
    nz, nl = float(s.nz), float(s.nl)
    limpio = s.nd == 1 and s.n_pos == nz + nl and nz <= 3 and nl <= 3 and s.uf_max < 0.5 * s.uf_dep
    if limpio: return s.uf_dep + s.uf_zl, "reconstruido", nz, nl
    # No se puede atribuir el monto: se reparte el número de unidades entre los deptos de la escritura y se valora a precio suelto.
    z, l = nz / s.nd, nl / s.nd
    motivo = ("estimado: más de un depto en la escritura" if s.nd > 1 else "estimado: montos en cero o repetidos" if s.n_pos < nz + nl or s.uf_max >= 0.5 * s.uf_dep
              else "estimado: más de 3 unidades")
    return s.uf_dep + z * suelto("Z", s.cod) + l * suelto("L", s.cod), motivo, z, l
res = x.apply(armar, axis=1, result_type="expand")
x["uf_paq"], x["metodo"], x["z_asig"], x["l_asig"] = res[0], res[1], res[2], res[3]
x[["clave", "g", "uf_dep", "uf_paq", "metodo", "z_asig", "l_asig"]].to_pickle(os.path.join(C, "paquete.pkl"))

# ── los conteos ──────────────────────────────────────────────────────────────
x["t"] = pd.to_datetime(x.fecha_escritura, errors="coerce")
u24 = x[x.t >= "2024-10-14"]
def grupo(d):
    return {"ventas": int(len(d)), "monto_depto_mediana_uf": r1(d.uf_dep.median()), "paquete_mediana_uf": r1(d.uf_paq.median()),
            "uf_m2_depto_mediana": r1((d.uf_dep / d.sup_m2).median()), "uf_m2_paquete_mediana": r1((d.uf_paq / d.sup_m2).median()),
            "alza_mediana_pct": r1(((d.uf_paq / d.uf_dep) - 1).median() * 100)}
OUT["grupos_24m"] = {str(k): grupo(d) for k, d in u24.groupby("g")}
OUT["grupo2_24m_por_metodo"] = {k: {"ventas": int(len(d)), "alza_mediana_pct": r1(((d.uf_paq / d.uf_dep) - 1).median() * 100),
                                    "estac_mediana": r1(d.z_asig.median()), "bodegas_mediana": r1(d.l_asig.median())}
                                for k, d in u24[u24.g == 2].groupby("metodo")}
OUT["grupo2_todas_las_fechas_por_metodo"] = {k: int(len(d)) for k, d in x[x.g == 2].groupby("metodo")}
rec = u24[(u24.g == 2) & (u24.metodo == "reconstruido")]
OUT["reconstruidas_24m"] = {"estac_por_venta": {str(int(k)): int(n) for k, n in rec.z_asig.value_counts().sort_index().items()},
                            "bodegas_por_venta": {str(int(k)): int(n) for k, n in rec.l_asig.value_counts().sort_index().items()},
                            "monto_estac_y_bodegas_mediana_uf": r1((rec.uf_paq - rec.uf_dep).median())}
OUT["precio_suelto"] = {"regla": f"escrituras de una sola unidad (estacionamiento o bodega) con monto, escritura 14-oct-2024 a 31-oct-2026; comunas con menos de {MIN_SUELTAS} usan la RM",
                        "rm": {"estacionamiento_uf": r1(rm_suelto["Z"]), "bodega_uf": r1(rm_suelto["L"]),
                               "ventas_estacionamiento": int((suelta.tipo == "Z").sum()), "ventas_bodega": int((suelta.tipo == "L").sum())},
                        "por_comuna": {str(c): {"estacionamiento_uf": r1(precio_suelto["Z"].loc[c, "median"]) if c in precio_suelto["Z"].index else None,
                                                "ventas_estacionamiento": int(precio_suelto["Z"].loc[c, "size"]) if c in precio_suelto["Z"].index else 0,
                                                "bodega_uf": r1(precio_suelto["L"].loc[c, "median"]) if c in precio_suelto["L"].index else None,
                                                "ventas_bodega": int(precio_suelto["L"].loc[c, "size"]) if c in precio_suelto["L"].index else 0}
                                       for c in sorted(set(precio_suelto["Z"].index) | set(precio_suelto["L"].index))}}
# El monto de un estacionamiento dentro de la escritura del depto, contra el suelto (¿el reconstruido se parece al de mercado?).
una = rec[(rec.z_asig == 1) & (rec.l_asig == 0)]
OUT["estac_en_escritura_vs_suelto"] = {"ventas_con_1_estac": int(len(una)), "monto_en_escritura_mediana_uf": r1((una.uf_paq - una.uf_dep).median()),
                                       "suelto_de_su_comuna_mediana_uf": r1(np.median([suelto("Z", c) for c in una.comuna_cod])) if len(una) else None}
json.dump(OUT, open(os.path.join(C, "paquete.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(json.dumps(OUT, ensure_ascii=False, indent=1)[:5000])
