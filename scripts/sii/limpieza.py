"""Limpieza de ventas de deptos: cada venta queda con su motivo de descarte (nada se borra en silencio).

Se usa desde ventas.py (`marcar`). Los umbrales viven aquí, juntos, para poder cambiarlos y
volver a correr.

Motivos, en orden de prioridad (una venta lleva el primero que le toca; `toca_<regla>` dice
además si cada regla, por sí sola, la descartaría):
  fecha            fecha de inscripción inválida o fuera de 1998-2026
  sin_monto        sin monto en pesos ni en UF
  cero             monto en cero
  duplicado        el mismo rol con varias filas el mismo día y el mismo monto: vale la primera
  cuota            el mismo rol con varias filas el mismo día y montos distintos (cuotas o derechos)
  simbolico        monto simbólico: bajo UF 150 o UF 4 por m², siempre; entre eso y UF 300 o UF 10
                   por m² (zona gris), solo si no hay pares con que compararla. Con pares, la
                   zona gris la deciden pares_bajo y pares_alto.
  superficie       sin superficie habitacional, o fuera de 15-400 m²
  alto_absoluto    sobre UF 60.000, o sobre UF 300 por m²
  pares_bajo       UF/m² bajo 0,65 × la mediana de su edificio (±6 meses, 5 pares o más), o bajo
                   0,5 × la de su manzana si el edificio no tiene pares suficientes
  pares_alto       UF/m² sobre 1,6 × la de su edificio, o sobre 2,0 × la de su manzana
                   (desde 2020, los dos solo si el avalúo lo confirma: bajo 1,2 o sobre 2,6 × el avalúo)
  bajo_avaluo      venta de 2024 en adelante bajo AVALUO_MIN × el avalúo fiscal vigente
  reventa_rapida   el mismo rol revendido en menos de un año con un salto fuera de [1/SALTO, SALTO]
"""
import numpy as np
import pandas as pd

REGLAS_VERSION = "2026-12-01"               # cambiar al tocar cualquier umbral o regla
SIMB_DURO_UF, SIMB_DURO_UF_M2 = 150, 4      # simbólico siempre
SIMB_GRIS_UF, SIMB_GRIS_UF_M2 = 300, 10     # zona gris: la deciden los pares
PARES_BAJO = 0.65        # contra su edificio
PARES_ALTO = 1.60
PARES_BAJO_MANZANA = 0.50   # contra la manzana (mezcla edificios de otra edad): umbral más ancho.
PARES_ALTO_MANZANA = 2.00   # En la revisión de Ñuñoa, 3 de 5 «altos» contra la manzana eran de mercado.
CONFIRMA_DESDE = 2020    # desde este año, un descarte por pares lo tiene que confirmar el avalúo:
CONFIRMA_BAJO = 1.2      #   «bajo» solo si la venta queda bajo 1,2 × el avalúo (la mediana es 1,9)
CONFIRMA_ALTO = 2.6      #   «alto» solo si queda sobre 2,6 × el avalúo (p90 ≈ 2,8)
MEDIANA_AVALUO = 1.9     # venta / avalúo vigente típica, deptos 2024+
PARES_MIN = 5            # pares mínimos para medir contra ellos
VENTANA_DIAS = 183       # ±6 meses = ventana de 12 meses
AVALUO_MIN = 0.70
AVALUO_DESDE = 2024      # el avalúo es el vigente (2026-2): solo se compara con ventas recientes
UF_HOY = 40000
SALTO = 1.5
MOTIVOS = ["fecha", "sin_monto", "cero", "duplicado", "cuota", "simbolico", "superficie", "alto_absoluto",
           "pares_bajo", "pares_alto", "bajo_avaluo", "reventa_rapida"]


def _mediana_pares(f_ref: np.ndarray, v_ref: np.ndarray, f_obj: np.ndarray, obj_en_ref: np.ndarray):
    """Para cada venta objetivo, la mediana de UF/m² de las ventas de REFERENCIA del grupo a
    ±VENTANA_DIAS y cuántas son. Si la venta objetivo es también de referencia, se excluye a sí misma
    (`obj_en_ref` = su posición en la referencia ordenada, o -1)."""
    lo = np.searchsorted(f_ref, f_obj - VENTANA_DIAS, side="left")
    hi = np.searchsorted(f_ref, f_obj + VENTANA_DIAS, side="right")
    n = hi - lo - (obj_en_ref >= 0)
    med = np.full(len(f_obj), np.nan)
    for i in range(len(f_obj)):
        if n[i] >= PARES_MIN:
            k = obj_en_ref[i]
            w = np.concatenate([v_ref[lo[i]:k], v_ref[k + 1:hi[i]]]) if k >= 0 else v_ref[lo[i]:hi[i]]
            med[i] = np.median(w)
    return med, n


def _pares(d: pd.DataFrame, ref: pd.Series, obj: pd.Series, llave_cols: list[str]):
    """Mediana de pares por grupo: la referencia son las ventas que pasan las reglas duras; se mide
    a las ventas `obj` (la referencia más las de la zona gris de monto bajo)."""
    x = d[obj].copy()
    x["dias"] = (x.fi - pd.Timestamp("1998-01-01")).dt.days.to_numpy()
    x["es_ref"] = ref[obj].to_numpy()
    med = pd.Series(np.nan, index=d.index)
    cnt = pd.Series(0, index=d.index)
    for _, g in x.groupby(llave_cols, sort=False):
        r = g[g.es_ref].sort_values("dias", kind="stable")
        if len(r) < PARES_MIN:
            continue
        f_ref = r.dias.to_numpy(); v_ref = r.uf_m2.to_numpy(dtype=float)
        pos = pd.Series(np.arange(len(r)), index=r.index)
        obj_en_ref = pos.reindex(g.index).fillna(-1).astype(int).to_numpy()
        m, n = _mediana_pares(f_ref, v_ref, g.dias.to_numpy(), obj_en_ref)
        med.loc[g.index] = m
        cnt.loc[g.index] = n
    return med, cnt


def marcar(d: pd.DataFrame) -> pd.DataFrame:
    """d: ventas de deptos que cruzan, con fi, a, mp, mu, uf, uf_m2, sup_h, avaluo_total, cod,
    manzana_i, predio_i, bc1_* y FECHA_INSCRIPCION. Devuelve d con `motivo` y las columnas de control."""
    d = d.copy()
    t = {}
    t["fecha"] = d.fi.isna() | (d.a < 1998) | (d.a > 2026)
    t["sin_monto"] = d.mp.isna() & d.mu.isna()
    t["cero"] = ~t["sin_monto"] & ~(d.uf > 0)
    # Varias filas del mismo rol el mismo día: si todas tienen el mismo monto es una fila repetida y
    # vale una (las demás quedan como «duplicado»); si los montos difieren son cuotas o derechos.
    mismo_dia = d.duplicated(["cod", "manzana_i", "predio_i", "FECHA_INSCRIPCION"], keep=False)
    montos = d[mismo_dia].groupby(["cod", "manzana_i", "predio_i", "FECHA_INSCRIPCION"]).uf.transform("nunique")
    repetida = pd.Series(False, index=d.index); repetida.loc[montos.index] = montos <= 1
    t["duplicado"] = repetida & d.duplicated(["cod", "manzana_i", "predio_i", "FECHA_INSCRIPCION"], keep="first")
    t["cuota"] = mismo_dia & ~repetida
    # Simbólico duro: se descarta siempre. Zona gris (bajo UF 300 o UF 10/m²): la deciden los pares;
    # sin pares, se descarta como simbólico.
    duro = (d.uf > 0) & ((d.uf < SIMB_DURO_UF) | (d.uf_m2 < SIMB_DURO_UF_M2))
    gris = (d.uf > 0) & ~duro & ((d.uf < SIMB_GRIS_UF) | (d.uf_m2 < SIMB_GRIS_UF_M2))
    t["superficie"] = ~(d.sup_h.fillna(0) > 0) | (d.sup_h < 15) | (d.sup_h > 400)
    t["alto_absoluto"] = (d.uf > 60000) | (d.uf_m2 > 300)

    # Pares: la referencia son las ventas que pasan las reglas duras y no están en la zona gris.
    duras = pd.concat([t["fecha"], t["sin_monto"], t["cero"], t["duplicado"], t["cuota"], duro, t["superficie"],
                       t["alto_absoluto"]], axis=1).any(axis=1)
    ref = ~duras & ~gris
    base = ~duras                     # lo que se mide contra los pares (incluye la zona gris)
    d["edif"] = np.where(d.bc1_predio.fillna(0) > 0,
                         d.bc1_comuna.astype(str) + "-" + d.bc1_manzana.astype(str) + "-" + d.bc1_predio.astype(str),
                         "M" + d.cod.astype(str) + "-" + d.manzana_i.astype(str))
    d["manz"] = d.cod.astype(str) + "-" + d.manzana_i.astype(str)
    me, ne = _pares(d, ref, base, ["edif"])
    mm, nm = _pares(d, ref, base, ["manz"])
    usa_edif = me.notna()
    d["pares_nivel"] = np.where(usa_edif, "edificio", np.where(mm.notna(), "manzana", "sin pares"))
    d["pares_mediana"] = np.where(usa_edif, me, mm)
    d["pares_n"] = np.where(usa_edif, ne, nm)
    d["ratio_pares"] = d.uf_m2 / d.pares_mediana
    t["simbolico"] = duro | (gris & d.ratio_pares.isna())
    d["zona_gris"] = gris
    de_edif = d.pares_nivel == "edificio"
    lim_bajo = np.where(de_edif, PARES_BAJO, PARES_BAJO_MANZANA)
    lim_alto = np.where(de_edif, PARES_ALTO, PARES_ALTO_MANZANA)
    d["ratio_avaluo"] = d.uf / (d.avaluo_total / UF_HOY)
    # Desde 2020 el avalúo vigente sirve de testigo: un precio fuera de sus pares se descarta solo si
    # el avalúo lo confirma (en Ñuñoa, los «altos» con venta/avalúo normal eran de mercado, y los
    # «bajos» con avalúo normal, deptos grandes de edificios de deptos chicos).
    reciente = d.a >= CONFIRMA_DESDE
    conf_bajo = ~reciente | (d.ratio_avaluo < CONFIRMA_BAJO)
    conf_alto = ~reciente | (d.ratio_avaluo > CONFIRMA_ALTO)
    t["pares_bajo"] = base & (d.ratio_pares < lim_bajo) & conf_bajo
    t["pares_alto"] = base & (d.ratio_pares > lim_alto) & conf_alto

    t["bajo_avaluo"] = (d.a >= AVALUO_DESDE) & (d.ratio_avaluo < AVALUO_MIN)

    # Reventa rápida con salto: ventas consecutivas del mismo rol a menos de 365 días, entre las
    # ventas que ninguna otra regla descarta.
    otras = pd.concat([t[k] for k in MOTIVOS if k != "reventa_rapida"], axis=1).fillna(False).any(axis=1)
    x = d[~otras].sort_values("fi")
    gk = ["cod", "manzana_i", "predio_i"]
    prev_uf = x.groupby(gk).uf.shift(1)
    prev_fi = x.groupby(gk).fi.shift(1)
    salto = x.uf / prev_uf
    rapida = ((x.fi - prev_fi).dt.days < 365) & ((salto > SALTO) | (salto < 1 / SALTO))
    # Se marca la venta del par que más se aleja: de sus pares si las dos los tienen; si no, de la
    # mediana de venta/avalúo (solo ventas desde 2020); si tampoco se puede, las dos.
    t["reventa_rapida"] = pd.Series(False, index=d.index)
    idx_prev = x.index.to_series().groupby([x[c] for c in gk]).shift(1)
    def lejania(k):
        rp = d.at[k, "ratio_pares"]
        if pd.notna(rp):
            return abs(np.log(rp))
        ra = d.at[k, "ratio_avaluo"]
        if d.at[k, "a"] >= CONFIRMA_DESDE and pd.notna(ra) and ra > 0:
            return abs(np.log(ra / MEDIANA_AVALUO))
        return np.nan
    for i in rapida[rapida].index:
        j = idx_prev.loc[i]
        li, lj = lejania(i), lejania(j)
        if pd.notna(li) and pd.notna(lj):
            t["reventa_rapida"].at[i if li >= lj else j] = True
        else:
            t["reventa_rapida"].at[i] = True
            t["reventa_rapida"].at[j] = True

    d["motivo"] = None
    for k in MOTIVOS:
        d[f"toca_{k}"] = t[k].fillna(False).astype(bool)
    for k in reversed(MOTIVOS):  # el de mayor prioridad queda último en escribirse
        d.loc[d[f"toca_{k}"], "motivo"] = k
    return d


def reporte(d: pd.DataFrame, corte: pd.Timestamp, nombre_comuna) -> dict:
    """Imprime las tablas del punto 4 y devuelve DataFrames para el documento."""
    print(f"\n4. limpieza: {len(d)} ventas de deptos que cruzan")
    print("   motivo asignado (prioridad) y cuántas tocaría cada regla por sí sola:")
    for k in MOTIVOS:
        print(f"   - {k:15s} {int((d.motivo == k).sum()):>9} | por sí sola {int(d[f'toca_{k}'].sum()):>9}")
    print(f"   limpias: {int(d.motivo.isna().sum())} ({d.motivo.isna().mean():.1%})")
    g = d[d.zona_gris]
    print(f"   zona gris de monto bajo: {len(g)} | sin pares (→ simbólico): {int((g.motivo == 'simbolico').sum())} | "
          f"bajo sus pares: {int((g.motivo == 'pares_bajo').sum())} | aceptadas (calzan con sus pares): {int(g.motivo.isna().sum())}")

    v = d[(d.pares_nivel != "sin pares") & d.ratio_pares.notna() & ~d.motivo.isin(MOTIVOS[:MOTIVOS.index("pares_bajo")])]
    print(f"\n   distribución de UF/m² contra pares ({len(v)} ventas con pares; edificio "
          f"{(v.pares_nivel == 'edificio').mean():.0%}, manzana {(v.pares_nivel == 'manzana').mean():.0%}):")
    qs = [.005, .01, .02, .03, .05, .10, .25, .5, .75, .9, .95, .97, .98, .99, .995]
    print("   " + " · ".join(f"p{q*100:g} {v.ratio_pares.quantile(q):.2f}" for q in qs))
    cortes = [0.4, 0.5, 0.6, 0.65, 0.7, 0.8, 1.25, 1.4, 1.5, 1.6, 1.8, 2.0]
    print("   bajo / sobre cada corte: " + " · ".join(
        (f"<{c}: {(v.ratio_pares < c).mean():.2%}" if c < 1 else f">{c}: {(v.ratio_pares > c).mean():.2%}") for c in cortes))
    hist = np.histogram(np.log2(v.ratio_pares.clip(1/8, 8)), bins=np.arange(-3, 3.01, 0.25))
    print("   histograma de log2(ratio) (ancho 0,25):")
    for a, n in zip(hist[1][:-1], hist[0]):
        print(f"     {2**a:5.2f}–{2**(a+0.25):5.2f} {n:>8} {'█' * int(60 * n / hist[0].max())}")

    r = d[d.a >= 2024]
    r = r[r.ratio_avaluo.notna() & ~r.motivo.isin(["fecha", "sin_monto", "cero", "cuota", "superficie"])]
    print(f"\n   contra el avalúo fiscal vigente (ventas 2024+, {len(r)}):")
    for c in (1.0, 0.9, 0.8, 0.7, 0.6, 0.5):
        print(f"     bajo {c:.0%} del avalúo: {int((r.ratio_avaluo < c).sum()):>6} ({(r.ratio_avaluo < c).mean():.2%})")
    both = r[r.ratio_pares.notna()]
    print(f"     de las que quedan bajo 70 % del avalúo y tienen pares, cuántas también caen bajo "
          f"{PARES_BAJO} × sus pares: {int(((both.ratio_avaluo < .7) & (both.ratio_pares < PARES_BAJO)).sum())} "
          f"de {int((both.ratio_avaluo < .7).sum())}")

    por_com = d.assign(comuna=d.cod.map(nombre_comuna)).pivot_table(
        index="comuna", columns="motivo", values="uf", aggfunc="size", fill_value=0)
    por_com = por_com.reindex(columns=[m for m in MOTIVOS if m in por_com.columns])
    tot = d.assign(comuna=d.cod.map(nombre_comuna)).groupby("comuna").agg(
        ventas=("uf", "size"), limpias=("motivo", lambda s: s.isna().sum()))
    por_com = tot.join(por_com).fillna(0).astype(int)
    por_com["pct_limpias"] = (por_com.limpias / por_com.ventas * 100).round(1)
    print("\n   por comuna:\n", por_com.sort_values("ventas", ascending=False).to_string())

    lim = d[d.motivo.isna()]
    TR = [0, 40, 60, 80, 120, 1000]; ET = ["<40", "40-60", "60-80", "80-120", "120+"]
    lim = lim.assign(comuna=lim.cod.map(nombre_comuna),
                     tramo=pd.cut(lim.sup_h.astype(float), TR, labels=ET, right=False),
                     u24=(lim.fi > corte - pd.DateOffset(months=24)) & (lim.fi <= corte))
    ct = lim.pivot_table(index="comuna", columns="tramo", values="u24", aggfunc="sum", fill_value=0, observed=False)
    ct_all = lim.pivot_table(index="comuna", columns="tramo", values="uf", aggfunc="size", fill_value=0, observed=False)
    print("\n   ventas limpias de los últimos 24 meses por comuna y tramo (* = menos de 30, muestra chica):")
    print(ct.map(lambda n: f"{int(n)}{'*' if n < 30 else ''}").to_string())
    return {"por_comuna": por_com, "tramo_24m": ct, "tramo_total": ct_all}
