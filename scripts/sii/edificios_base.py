"""La dirección del edificio a partir de la del depto (compartida por edificios.py y union_nunoa.py)."""
import re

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
