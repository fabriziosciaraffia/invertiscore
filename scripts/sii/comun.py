"""Piezas comunes de la medición SII FASE 0 parte 2.

Nada de esto lee ni escribe en Supabase. Los archivos del SII se quedan en el
computador: las rutas entran por argumento y las salidas van a una carpeta
fuera del repo.
"""
import os
import re
import pandas as pd

# Código SII -> nombre como viene en el F2890 (sin tildes). Santiago aparece en el
# F2890 partido en Centro/Oeste/Sur, pero el catastro solo existe como 13101.
RM = {
    13101: "SANTIAGO CENTRO", 13134: "SANTIAGO OESTE", 13135: "SANTIAGO SUR", 13159: "RECOLETA",
    13167: "INDEPENDENCIA", 14107: "QUINTA NORMAL", 14109: "MAIPU", 14111: "PUDAHUEL", 14113: "RENCA",
    14114: "QUILICURA", 14127: "CONCHALI", 14155: "LO PRADO", 14156: "CERRO NAVIA", 14157: "ESTACION CENTRAL",
    14158: "HUECHURABA", 14166: "CERRILLOS", 14201: "COLINA", 14202: "LAMPA", 14203: "TIL-TIL",
    14501: "TALAGANTE", 14502: "ISLA DE MAIPO", 14503: "EL MONTE", 14504: "PENAFLOR", 14505: "PADRE HURTADO",
    14601: "MELIPILLA", 14602: "MARIA PINTO", 14603: "CURACAVI", 14604: "SAN PEDRO", 14605: "ALHUE",
    15103: "PROVIDENCIA", 15105: "NUNOA", 15108: "LAS CONDES", 15128: "LA FLORIDA", 15132: "LA REINA",
    15151: "MACUL", 15152: "PENALOLEN", 15160: "VITACURA", 15161: "LO BARNECHEA", 16106: "SAN MIGUEL",
    16110: "LA CISTERNA", 16131: "LA GRANJA", 16153: "SAN RAMON", 16154: "LA PINTANA",
    16162: "PEDRO AGUIRRE CERDA", 16163: "SAN JOAQUIN", 16164: "LO ESPEJO", 16165: "EL BOSQUE",
    16301: "PUENTE ALTO", 16302: "PIRQUE", 16303: "SAN JOSE MAIPO", 16401: "SAN BERNARDO",
    16402: "CALERA DE TANGO", 16403: "BUIN", 16404: "PAINE",
}
NOMBRE_A_COD = {v: k for k, v in RM.items()}

# Nombre de comuna como lo guarda scraped_properties -> código SII.
def normalizar(s: str) -> str:
    s = s.upper()
    for a, b in (("Á", "A"), ("É", "E"), ("Í", "I"), ("Ó", "O"), ("Ú", "U"), ("Ñ", "N"), ("Ü", "U")):
        s = s.replace(a, b)
    return re.sub(r"\s+", " ", s).strip()

ALIAS_AVISOS = {"SANTIAGO": 13101, "SAN JOSE DE MAIPO": 16303, "TILTIL": 14203}

def cod_de_aviso(comuna: str):
    n = normalizar(comuna or "")
    if n in ALIAS_AVISOS:
        return ALIAS_AVISOS[n]
    return NOMBRE_A_COD.get(n)

# Columnas de la estructura pública del Detalle Catastral (serie no agrícola).
COLS_N = ["comuna", "manzana", "predio", "direccion", "avaluo_total", "contribucion_sem", "destino",
          "avaluo_exento", "bc1_comuna", "bc1_manzana", "bc1_predio", "bc2_comuna", "bc2_manzana",
          "bc2_predio", "sup_terreno", "ubicacion", "padre_comuna", "padre_manzana", "padre_predio"]
COLS_NL = ["comuna", "manzana", "predio", "linea", "material", "calidad", "anio", "superficie",
           "destino", "condicion", "pisos"]
COLS_A = ["comuna", "manzana", "predio", "direccion", "avaluo_total", "contribucion_sem", "destino",
          "avaluo_exento", "ubicacion"]
COLS_AL = ["comuna", "manzana", "predio", "suelo", "sup_suelo", "linea", "material", "calidad",
           "superficie", "destino", "condicion", "pisos"]

def leer_pipe(path: str, cols: list[str]) -> tuple[pd.DataFrame, pd.Series]:
    """Lee un archivo del catastro (sin encabezado, '|' con un separador final).
    Devuelve el DataFrame y el conteo de campos por fila, para comparar con la estructura."""
    if os.path.getsize(path) == 0:
        return pd.DataFrame(columns=cols), pd.Series(dtype=int)
    df = pd.read_csv(path, sep="|", header=None, dtype=str, keep_default_na=False,
                     encoding="latin-1", quoting=3)
    nf = pd.Series([df.shape[1]] * len(df))
    # El separador final deja una columna vacía.
    if df.shape[1] == len(cols) + 1 and (df.iloc[:, -1] == "").all():
        df = df.iloc[:, :-1]
    df.columns = cols[: df.shape[1]]
    for c in df.columns:
        df[c] = df[c].str.strip()
    return df, nf

def a_int(s: pd.Series) -> pd.Series:
    return pd.to_numeric(s, errors="coerce").astype("Int64")

# Valor de la UF al 1 de julio de cada año (aprox., CLP). Solo para pasar a UF las
# ventas que el F2890 trae en pesos; el error es de ±3 % dentro del año.
UF_ANUAL = {1998: 14600, 1999: 14900, 2000: 15500, 2001: 16000, 2002: 16300, 2003: 16900, 2004: 17000,
            2005: 17500, 2006: 18000, 2007: 18700, 2008: 20200, 2009: 20900, 2010: 21000, 2011: 21800,
            2012: 22500, 2013: 22900, 2014: 23900, 2015: 24900, 2016: 26000, 2017: 26600, 2018: 27200,
            2019: 27900, 2020: 28700, 2021: 29800, 2022: 32700, 2023: 35600, 2024: 37300, 2025: 39100,
            2026: 40000}

# Patrón de RUT chileno (con o sin puntos) para revisar que no venga ninguno.
RUT = re.compile(r"\b\d{1,2}\.?\d{3}\.?\d{3}-[\dkK]\b")
