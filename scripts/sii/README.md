# scripts/sii — medición del catastro y las ventas (FASE 0)

Solo lectura. Ningún script escribe en Supabase ni llama a un servicio de mapas o de geocodificación.
Los archivos del SII **no entran al repo**: las rutas van por argumento y las salidas a una carpeta
fuera del repo (por ejemplo, el scratchpad). Resultados en `docs/sii/fase0-parte2.md`.

Requisitos: Python 3 con pandas; Node 18 o más.

```powershell
# 1. Catastro RM: mide y deja roles.pkl en la carpeta de salida
python -I -X utf8 scripts/sii/catastro.py C:\Users\fabri\Downloads\sii-catastro <salida>

# 2. Avisos de venta activos y evaluaciones (GET paginado al API; credenciales del entorno)
node --env-file=.env.local scripts/sii/exportar-avisos.mjs <salida>/avisos

# 3. Ventas F2890 contra el catastro: cruce, limpieza, cierre contra aviso, reventa y plusvalía
#    (acepta el .txt del F2890 o un pickle de la RM ya filtrado). La limpieza vive en limpieza.py:
#    cada venta queda con su motivo en <salida>/ventas_deptos_con_motivo.pkl, y los umbrales están
#    juntos al inicio de ese archivo para cambiarlos y volver a correr.
python -I -X utf8 scripts/sii/ventas.py C:\ruta\F2890_30-10-2026.txt <salida>

# 4. Edificios y avisos para la unión (solo cuenta; no geocodifica)
python -I -X utf8 scripts/sii/edificios.py <salida>
```

`-X utf8` hace falta porque `-I` ignora `PYTHONIOENCODING` y la consola de Windows no imprime «≤» ni tildes.
