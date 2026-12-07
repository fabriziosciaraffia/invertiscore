// ─────────────────────────────────────────────────────────────────────────────
// EL SELLO DE DATOSDELDEPTO (Franco dentro del depto, parte 3, 06-dic-2026: «el armador del prompt no acepta un depto abierto que no
// venga de datosDelDepto»). Dos cerrojos:
//   · de tipo: `DeptoVerificado` es un `DeptoAbierto` con una marca que solo da `sellarVerificado`; el armador del prompt pide ese tipo,
//     así que un objeto armado a mano no compila;
//   · de ejecución: el sello anota el objeto en un WeakSet y el armador lo mira (`exigirVerificado`), así que un `as` tampoco pasa.
// `sellarVerificado` lo llama SOLO datos-servidor.ts, después de la verificación de dueño (lo vigila el tier FRANCO-DEPTO, con mutación).
// ─────────────────────────────────────────────────────────────────────────────
import type { DeptoAbierto } from "./depto-abierto";

declare const SELLO: unique symbol;
export type DeptoVerificado = DeptoAbierto & { readonly [SELLO]: true };

const SELLADOS = new WeakSet<object>();

/** Solo datos-servidor.ts › datosDelDepto, con el depto ya verificado como de la persona. */
export function sellarVerificado(d: DeptoAbierto): DeptoVerificado {
  SELLADOS.add(d);
  return d as DeptoVerificado;
}

export const esVerificado = (d: unknown): d is DeptoVerificado => !!d && typeof d === "object" && SELLADOS.has(d as object);

export class DeptoSinVerificar extends Error {
  constructor() { super("El armador del prompt solo acepta un depto que salió de datosDelDepto."); }
}

/** El cerrojo de ejecución del armador del prompt. */
export function exigirVerificado(d: unknown): asserts d is DeptoVerificado {
  if (!esVerificado(d)) throw new DeptoSinVerificar();
}
