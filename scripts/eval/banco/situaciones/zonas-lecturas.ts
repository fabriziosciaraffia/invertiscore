// LAS LECTURAS REALES DE LA SITUACIÓN «COMPARACIÓN DE DOS ZONAS ABIERTA» (tanda 8): lo que leyó el lector real en la corrida pagada, por
// caso y por estado. Las escribe la corrida con gasto (con-gasto.ts › lector.json); mandan sobre el lector simulado del caso.
import type { Ficha } from "../../../../src/lib/franco-conversa/base/ficha";
import type { EstadoZonas } from "./zonas";

export const LECTURAS_REALES_ZONAS: Record<string, Partial<Record<EstadoZonas, Partial<Ficha> | null>>> = {
  // Corrida con gasto «banco-tanda8» (11-dic-2026, US$ 0,10). Sin lectura (el lector cortó por tiempo y la ruta siguió por código): CZ2-01,
  // CZ2-02, CZ2-08 y CZ2-13 sin perfil; ahí manda el lector simulado del caso.
  "CZ2-03": { p0: { intencion: "pregunta", pregunta: "¿San Miguel o San Joaquín?" }, s0: { intencion: "pregunta", pregunta: "¿San Miguel o San Joaquín?" } },
  "CZ2-04": { s0: { intencion: "pregunta", pregunta: "compara Ñuñoa con La Florida" } },
  "CZ2-05": { p0: { intencion: "pregunta", pregunta: "compara Ñuñoa con La Florida" } },
  "CZ2-06": { s0: { intencion: "pregunta", pregunta: "compara Manquehue con Ñuñoa" } },
  "CZ2-07": { p0: { intencion: "pregunta", lugar: "La Florida, Macul y Ñuñoa", pregunta: "compara La Florida, Macul y Ñuñoa" } },
  "CZ2-10": { p: { intencion: "pregunta", pregunta: "¿cuál rinde más?" }, s: { intencion: "pregunta", pregunta: "cuál rinde más" } },
  "CZ2-11": { p: { intencion: "pregunta", pregunta: "¿en cuál me alcanzan más?" } },
  "CZ2-12": { s: { intencion: "pregunta", pregunta: "¿en cuál me alcanzan más?" } },
  "CZ2-13": { p: { intencion: "pregunta", pregunta: "el precio" } },
  "CZ2-14": { p: { intencion: "pregunta", pregunta: "cuántos convienen en cada una" } },
  "CZ2-15": { p: { intencion: "pregunta", pregunta: "¿cuál me recomiendas?" } },
  "CZ2-20": { p: { intencion: "pide_ver", lugar: "Ñuñoa" }, s: { intencion: "pide_ver", lugar: "Ñuñoa" } },
  "CZ2-21": { p: { intencion: "pregunta", pregunta: "¿cuánto cobra un notario?" }, s: { intencion: "pregunta", pregunta: "¿cuánto cobra un notario?" } },
  "CZ2-22": { p: { intencion: "pregunta", pregunta: "qué perfil tengo guardado" } },
  "CZ2-30": { pd: { intencion: "otra" } },
};
