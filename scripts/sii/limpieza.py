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
  monto_de_escritura  dos o más deptos distintos de la misma escritura con el mismo monto que, leído por
                   depto, queda sobre 1,4 × sus pares y, leído como total, calza con ellos: es el total
                   repetido en cada rol y el precio de cada uno no se puede saber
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
  subsidiada       primera venta con precio fijado por el subsidio: el grupo bajo de un edificio mixto
                   (edificios_mixtos), o el monto común de un edificio de precio plano
                   (edificios_precio_plano)
  reventa_rapida   el mismo rol revendido en menos de un año con un salto fuera de [1/SALTO, SALTO]
"""
import numpy as np
import pandas as pd

REGLAS_VERSION = "2026-12-01e"              # cambiar al tocar cualquier umbral o regla
MIXTO_MIN_N = 20         # edificio mixto (vivienda subsidiada mezclada): primeras ventas mínimas,
MIXTO_MIN_SHARE = 0.15   #   parte mínima de cada grupo de precio
MIXTO_RATIO = 1.6        #   y distancia mínima entre los centros de los dos grupos
PLANO_MIN_SHARE = 0.40   # edificio de precio plano (100 % subsidiado): parte de primeras ventas al mismo monto
PLANO_MAX_UF = 2600      #   y ese monto, como máximo
ESCRITURA_ALTO = 1.4     # monto de escritura: leído por depto, sobre 1,4 × sus pares
PARES_ALTO_SIN_TESTIGO = 2.5  # antes de 2020 (sin avalúo que confirme), el «alto» exige 2,5 × sus pares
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
MOTIVOS = ["fecha", "sin_monto", "cero", "duplicado", "cuota", "monto_de_escritura", "simbolico", "superficie", "alto_absoluto",
           "pares_bajo", "pares_alto", "bajo_avaluo", "subsidiada", "reventa_rapida"]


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


def edificios_mixtos(ref: pd.DataFrame) -> pd.DataFrame:
    """Edificios cuyas primeras ventas se parten en dos grupos de precio (vivienda subsidiada mezclada
    con unidades de mercado). Corte de Otsu sobre el log del UF/m² de las primeras ventas del edificio:
    es mixto si hay MIXTO_MIN_N primeras ventas o más, cada grupo tiene al menos MIXTO_MIN_SHARE de ellas
    (y 5 o más), y el centro del grupo alto es al menos MIXTO_RATIO veces el del bajo.
    Devuelve, por edificio mixto, el umbral de UF/m² y los centros de cada grupo."""
    pv = ref[ref.clase == "primera venta"]
    filas = {}
    for edif, g in pv.groupby("edif", sort=False):
        # Solo la venta en verde del edificio: ±12 meses alrededor de su primera venta típica. Sin esto,
        # dos etapas vendidas con años de diferencia se leen como dos grupos de precio.
        centro = g.fi.median()
        g = g[(g.fi - centro).abs().dt.days <= 365]
        if len(g) < MIXTO_MIN_N:
            continue
        orden = np.argsort(np.log(g.uf_m2.to_numpy(dtype=float)))
        x = np.log(g.uf_m2.to_numpy(dtype=float))[orden]
        dias = (g.fi - pd.Timestamp("1998-01-01")).dt.days.to_numpy()[orden]
        n = len(x)
        c = np.cumsum(x)
        k = np.arange(1, n)                       # el grupo bajo son los k primeros
        m1 = c[:-1] / k
        m2 = (c[-1] - c[:-1]) / (n - k)
        var_entre = k * (n - k) * (m2 - m1) ** 2
        i = int(np.argmax(var_entre))
        kk = i + 1
        share = min(kk, n - kk) / n
        misma_epoca = abs(np.median(dias[:kk]) - np.median(dias[kk:])) <= 365
        if (share >= MIXTO_MIN_SHARE and min(kk, n - kk) >= 5 and np.exp(m2[i] - m1[i]) >= MIXTO_RATIO
                and misma_epoca):
            filas[edif] = {"umbral_uf_m2": float(np.exp((x[i] + x[i + 1]) / 2)),
                           "centro_bajo": float(np.exp(m1[i])), "centro_alto": float(np.exp(m2[i])),
                           "n_primeras": n, "share_bajo": kk / n}
    return pd.DataFrame.from_dict(filas, orient="index")


def edificios_precio_plano(ref: pd.DataFrame) -> pd.DataFrame:
    """Edificios de vivienda subsidiada: en su venta en verde (±12 meses de la primera venta típica) al
    menos PLANO_MIN_SHARE de las primeras ventas tienen el MISMO monto en UF, y ese monto es de
    PLANO_MAX_UF o menos (una lista de precios de mercado varía por piso y orientación; la del subsidio
    no). Av. Juanita 1688: 73 % a UF 921; La Novela 2383: 85 % a UF 1.125."""
    pv = ref[ref.clase == "primera venta"]
    filas = {}
    for edif, g in pv.groupby("edif", sort=False):
        c = g.fi.median()
        g = g[(g.fi - c).abs().dt.days <= 365]
        if len(g) < MIXTO_MIN_N:
            continue
        vc = g.uf.round(0).value_counts()
        share = vc.iloc[0] / len(g)
        if share >= PLANO_MIN_SHARE and vc.index[0] <= PLANO_MAX_UF:
            filas[edif] = {"moda_uf": float(vc.index[0]), "share": share, "n_primeras": len(g)}
    return pd.DataFrame.from_dict(filas, orient="index")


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
    # Dos o más deptos DISTINTOS de la misma escritura con el mismo monto: es el total de la escritura
    # repetido en cada rol (Nicasio Retamales 115: DP 1408 y DP 1409, UF 2.974 cada uno). El precio de
    # cada depto no se puede saber.
    # Se decide después de los pares: una inmobiliaria escritura el mismo día muchas ventas separadas
    # de la misma tipología al mismo precio, y eso es legítimo. Aquí solo se arma el grupo.
    llave_esc = ["cod", "manzana_i", "FECHA_ESCRITURA", "FECHA_INSCRIPCION"]
    con_monto = d.uf > 0
    gm = d[con_monto].groupby(llave_esc + [d[con_monto].uf.round(2)])
    d["esc_roles_mismo_monto"] = 0
    d.loc[con_monto, "esc_roles_mismo_monto"] = gm.predio_i.transform("nunique")
    d["esc_sup_total"] = np.nan
    d.loc[con_monto, "esc_sup_total"] = gm.sup_h.transform(lambda x: x.astype(float).sum())
    t["monto_de_escritura"] = pd.Series(False, index=d.index)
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

    # Edificios con vivienda subsidiada mezclada: sus primeras ventas se parten en dos grupos de precio
    # (en San Eugenio 1551, ~38 UF/m² las subsidiadas y ~90 las de mercado), y la mediana del edificio
    # no representa a ninguno. Ahí cada primera venta se compara con su grupo, y las reventas con las
    # reventas. Ver `edificios_mixtos`.
    d["edif_sub"] = d["edif"]
    mixtos = edificios_mixtos(d[ref & d.edif.str.len().gt(0)])
    if len(mixtos):
        en_mixto = d.edif.isin(mixtos.index)
        umbral = d.edif.map(mixtos.umbral_uf_m2)
        es_pv = d.clase == "primera venta"
        d.loc[en_mixto & es_pv & (d.uf_m2 < umbral), "edif_sub"] = d.edif + "|primera-baja"
        d.loc[en_mixto & es_pv & (d.uf_m2 >= umbral), "edif_sub"] = d.edif + "|primera-alta"
        d.loc[en_mixto & ~es_pv, "edif_sub"] = d.edif + "|reventa"
    d["edif_mixto"] = d.edif.isin(mixtos.index)
    ms, ns = _pares(d, ref, base, ["edif_sub"])
    me, ne = _pares(d, ref, base, ["edif"])
    mm, nm = _pares(d, ref, base, ["manz"])
    # En un edificio mixto, si el grupo no tiene pares suficientes no se cae a la mediana del edificio
    # entero (es justo la que no sirve): se pasa a la manzana.
    usa_sub = ms.notna() & d.edif_mixto
    usa_edif = ~d.edif_mixto & me.notna()
    d["pares_nivel"] = np.where(usa_sub, "grupo del edificio",
                                np.where(usa_edif, "edificio", np.where(mm.notna(), "manzana", "sin pares")))
    d["pares_mediana"] = np.where(usa_sub, ms, np.where(usa_edif, me, mm))
    d["pares_n"] = np.where(usa_sub, ns, np.where(usa_edif, ne, nm))
    d["ratio_pares"] = d.uf_m2 / d.pares_mediana
    # Zona gris sin pares: simbólica, salvo que desde 2020 la venta quede igual o sobre su avalúo
    # (bloques enteros se venden de verdad a 8-10 UF/m² en Puente Alto o Estación Central).
    testigo_ok = (d.a >= CONFIRMA_DESDE) & (d.uf / (d.avaluo_total / UF_HOY) >= 1.0)
    t["simbolico"] = duro | (gris & d.ratio_pares.isna() & ~testigo_ok)
    d["zona_gris"] = gris
    de_edif = d.pares_nivel.isin(["edificio", "grupo del edificio"])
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
    # Antes de 2020 no hay testigo: el «alto» exige 2,5 veces sus pares. En Puente Alto, 3 de 4 «altos»
    # de 2018-2019 a 1,7-2,4 veces eran de mercado frente a pares sucios; en Estación Central los
    # verdaderos estaban todos sobre 2,7.
    lim_alto = np.where(reciente, lim_alto, np.maximum(lim_alto, PARES_ALTO_SIN_TESTIGO))
    t["pares_alto"] = base & (d.ratio_pares > lim_alto) & conf_alto

    t["bajo_avaluo"] = (d.a >= AVALUO_DESDE) & (d.ratio_avaluo < AVALUO_MIN)
    # Monto de la escritura: varios deptos con el mismo monto, que leído por depto queda alto frente a
    # sus pares y leído como total (dividido por la suma de las superficies) calza con ellos.
    ratio_total = (d.uf / d.esc_sup_total) / d.pares_mediana
    t["monto_de_escritura"] = (base & (d.esc_roles_mismo_monto >= 2) & (d.ratio_pares > ESCRITURA_ALTO)
                               & ratio_total.between(PARES_BAJO, PARES_ALTO))
    # En los edificios mixtos, el grupo bajo de las primeras ventas vende a montos de tope de subsidio
    # (UF 900, 1.100, 1.400…): son ventas reales, pero su precio no es de mercado.
    planos = edificios_precio_plano(d[ref])
    d["edif_plano"] = d.edif.isin(planos.index)
    moda = d.edif.map(planos.moda_uf)
    en_plano = d.edif_plano & (d.clase == "primera venta") & ((d.uf / moda - 1).abs() <= 0.05)
    t["subsidiada"] = d.edif_sub.str.endswith("|primera-baja") | en_plano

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
    em = d[d.edif_mixto]
    print(f"   edificios con vivienda subsidiada mezclada (primeras ventas en dos grupos de precio): "
          f"{em.edif.nunique()} | ventas en ellos: {len(em)} | limpias: {int(em.motivo.isna().sum())}")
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
