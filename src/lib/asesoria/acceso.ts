// ─────────────────────────────────────────────────────────────────────────────
// EL INTERRUPTOR DE LA ASESORÍA (27-nov-2026). Vive en `config.asesoria_modo`: «apagada», «lista» o «todos»; ausente o raro,
// APAGADA. En «lista» la ven los dispositivos habilitados desde /admin/asesoria («Habilitar este dispositivo»: el hash de la
// cookie franco_disp, sin enlaces) y las cuentas de prueba (test_accounts). Quien la ve por la lista queda marcado como prueba en
// cada evento (`es_prueba`), también en «todos». Puro: lo lee el servidor (acceso-servidor.ts). Lo fija el tier ASESORIA.
// ─────────────────────────────────────────────────────────────────────────────
export const CLAVE_MODO_ASESORIA = "asesoria_modo";
export const TABLA_ACCESO_ASESORIA = "asesoria_acceso";
export type ModoAsesoria = "apagada" | "lista" | "todos";

export function leerModoAsesoria(v: unknown): ModoAsesoria {
  if (typeof v !== "string") return "apagada";
  const s = v.trim().replace(/^"(.*)"$/, "$1");
  return s === "lista" || s === "todos" || s === "apagada" ? s : "apagada";
}

export interface AccesoAsesoria { habilitada: boolean; prueba: boolean }

export function accesoAsesoria(p: { modo: ModoAsesoria; dispositivoEnLista: boolean; cuentaDePrueba: boolean }): AccesoAsesoria {
  const deLista = p.dispositivoEnLista || p.cuentaDePrueba;
  if (p.modo === "todos") return { habilitada: true, prueba: deLista };
  if (p.modo === "lista") return { habilitada: deLista, prueba: deLista };
  return { habilitada: false, prueba: false };
}

export const SIN_ASESORIA: AccesoAsesoria = { habilitada: false, prueba: false };

/** LO QUE DECIDE EL ENTORNO, ANTES DE LA BASE (null: decide la base).
 *  · `next dev` con ASESORIA_LOCAL=todos / nadie: para recorrerla en local.
 *  · LOS PREVIEWS DE VERCEL (prueba de Fabrizio, 04-dic-2026, punto 12): con ASESORIA_PREVIEW=todos, cargada SOLO en el entorno
 *    Preview, el chat se ve en cualquier dispositivo, como prueba. Pide VERCEL_ENV === "preview" además de la variable: aunque
 *    alguien la cargara también en Production, producción sigue por la lista. Lo fija el tier FRANCO-BASE §9. */
export function accesoDeEntorno(env: { NODE_ENV?: string; VERCEL_ENV?: string; ASESORIA_LOCAL?: string; ASESORIA_PREVIEW?: string }): AccesoAsesoria | null {
  if (env.NODE_ENV === "development" && env.ASESORIA_LOCAL === "todos") return { habilitada: true, prueba: true };
  if (env.NODE_ENV === "development" && env.ASESORIA_LOCAL === "nadie") return SIN_ASESORIA;
  if (env.VERCEL_ENV === "preview" && env.ASESORIA_PREVIEW === "todos") return { habilitada: true, prueba: true };
  return null;
}

/** /deptos con la asesoría habilitada (27-nov-2026): el mapa con la burbuja abierta de entrada. */
export const PARAM_ASESORIA = "asesoria";
export const DESTINO_DEPTOS_CON_ASESORIA = `/explorar?desde=deptos&${PARAM_ASESORIA}=1`;
