// ─────────────────────────────────────────────────────────────────────────────
// EL LECTOR POR PÁGINAS ABIERTAS · LA NOCHE (encendido el 14-dic-2026, decisión de Fabrizio). Puro: qué noche del calendario
// toca, qué rutas faltan esta noche, el interruptor y el fusible. La corrida (escribir.ts) y el cron (/api/cron/lector-noche)
// los usan; lo prueba el tier LECTOR-NOCHE.
//
//   · El cron corre cada 10 minutos de 01:00 a 02:50 UTC (12 corridas) y lee hasta RUTAS_POR_CORRIDA rutas en cada una, con
//     PAUSA_ENTRE_PAGINAS_MS entre página y página: 72 rutas por noche, y la noche más larga del calendario tiene 55.
//   · La noche 1 es la del lunes 14-dic-2026 (en UTC, el martes 15 entre 01:00 y 02:50). Antes de INICIO_LECTOR no lee nada.
//   · El interruptor: la fila `lector_abierto_encendido` de `config`. Si existe y dice apagado («apagado», «false», «off», «no»
//     o «0»), el cron no lee nada. Sin la fila, encendido. Se apaga sin deploy:
//       insert into config (key, value) values ('lector_abierto_encendido', 'apagado')
//       on conflict (key) do update set value = excluded.value, updated_at = now();
//     Y se prende con un UPDATE, no con un borrado (15-dic-2026, decisión de Fabrizio: el borrado pide una confirmación que
//     vence, y el 15-dic dejó el lector apagado de 11:09 a 12:52 UTC):
//       update config set value = 'encendido', updated_at = now()
//       where key = 'lector_abierto_encendido';
//   · El fusible: ante el primer 403, 429, captcha o desafío la corrida se detiene SIN escribir nada, avisa y deja la fila
//     `lector_abierto_fusible` en `config` ({ hasta, motivo }): no se vuelve a pedir nada hasta PAUSA_FUSIBLE_HORAS después
//     (la noche siguiente lo intenta una vez). No se cambia IP, proxy ni cabeceras. Se suelta antes de tiempo con un UPDATE a
//     «suelto» (15-dic-2026: un borrado pide una confirmación que vence, y cualquier otro valor no JSON lo deja puesto):
//       update config set value = 'suelto', updated_at = now()
//       where key = 'lector_abierto_fusible';
//     El próximo control lo vuelve a poner con su upsert.
//   · Las bajas: el primer encendido solo anota faltas (BAJAS_ENCENDIDAS = false); darlas es una decisión aparte, después de
//     la primera pasada completa de 7 noches.
// ─────────────────────────────────────────────────────────────────────────────

/** La primera noche (la noche 1 del calendario): el lunes 14-dic-2026 en Chile, el martes 15 desde las 01:00 UTC. */
export const INICIO_LECTOR = "2026-12-15T00:00:00Z";
export const RUTAS_POR_CORRIDA = 6;
export const PAUSA_ENTRE_PAGINAS_MS = 8_000;
export const PAUSA_FUSIBLE_HORAS = 24;
export const CLAVE_INTERRUPTOR = "lector_abierto_encendido";
export const CLAVE_FUSIBLE = "lector_abierto_fusible";
/** Las bajas del lector (is_active = false): APAGADAS en el primer encendido. Solo se anotan las faltas. */
export const BAJAS_ENCENDIDAS = false;

const DIA_MS = 864e5;

/** ¿Ya empezó el lector? */
export const yaEmpezo = (ahora: Date) => ahora.getTime() >= new Date(INICIO_LECTOR).getTime();

/** La noche del calendario (1 a 7) que corresponde a este instante: la noche 1 es el día UTC del 15-dic-2026. */
export function nocheDe(ahora: Date): number {
  const dias = Math.floor((ahora.getTime() - new Date(INICIO_LECTOR).getTime()) / DIA_MS);
  return (((dias % 7) + 7) % 7) + 1;
}

/** El comienzo de la noche en curso (00:00 UTC del día): lo leído desde acá ya está leído esta noche. */
export function inicioDeLaNoche(ahora: Date): Date {
  return new Date(Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth(), ahora.getUTCDate()));
}

/** Las rutas que faltan esta noche, en el orden del calendario, hasta el tope de la corrida. */
export function rutasPorLeer(rutasDeLaNoche: string[], leidasEstaNoche: Set<string>, tope = RUTAS_POR_CORRIDA): string[] {
  return rutasDeLaNoche.filter((r) => !leidasEstaNoche.has(r)).slice(0, tope);
}

/**
 * LA GUARDA DEL ESTADO (15-dic-2026, tras la noche 1: doce corridas leyeron las mismas 6 rutas porque cada una veía una lectura
 * vieja y vacía de `lectura_rutas`). Las corridas de esta noche dicen en su bitácora (`lecturas_lector`, una fila por
 * corrida, nunca de la caché) cuántas rutas leyeron; si eso pasa de las que `lectura_rutas` muestra leídas esta noche, lo
 * que la corrida ve está viejo y leería de nuevo lo ya leído. Entonces no pide nada al portal y avisa. Normalmente las dos
 * cifras coinciden (cada ruta leída queda en las dos), y la bitácora nunca cuenta de más salvo que se relea.
 */
export function estadoIncoherente(leidasEstaNoche: number, rutasEnBitacora: number): string | null {
  if (rutasEnBitacora <= leidasEstaNoche) return null;
  return `la bitácora de esta noche dice ${rutasEnBitacora} rutas leídas y la base muestra ${leidasEstaNoche}: lo que ve la corrida está viejo y volvería a leer lo ya leído`;
}

/** ¿El interruptor dice apagado? Sin fila (null), encendido. */
export function apagado(valor: string | null | undefined): boolean {
  if (valor == null) return false;
  return ["apagado", "false", "off", "no", "0"].includes(String(valor).trim().toLowerCase());
}

/** El valor que suelta el fusible a mano, con un UPDATE (15-dic-2026, decisión de Fabrizio). */
export const VALOR_FUSIBLE_SUELTO = "suelto";

/** El fusible vigente, si lo hay (la fila guarda { hasta, motivo }). «suelto» lo suelta. Cualquier otro valor que no se entiende
 *  cuenta como vigente: ante la duda, no se lee. */
export function fusibleVigente(valor: string | null | undefined, ahora: Date): { hasta: Date; motivo: string } | null {
  if (valor == null || valor === "") return null;
  if (valor.trim().toLowerCase() === VALOR_FUSIBLE_SUELTO) return null;
  try {
    const o = JSON.parse(valor) as { hasta?: string; motivo?: string };
    const hasta = new Date(String(o.hasta));
    if (!Number.isFinite(hasta.getTime())) return { hasta: new Date(ahora.getTime() + PAUSA_FUSIBLE_HORAS * 3600e3), motivo: "fusible ilegible" };
    return hasta.getTime() > ahora.getTime() ? { hasta, motivo: String(o.motivo ?? "") } : null;
  } catch {
    return { hasta: new Date(ahora.getTime() + PAUSA_FUSIBLE_HORAS * 3600e3), motivo: "fusible ilegible" };
  }
}

/** El valor que deja el fusible. */
export const valorFusible = (motivo: string, ahora: Date) => JSON.stringify({ hasta: new Date(ahora.getTime() + PAUSA_FUSIBLE_HORAS * 3600e3).toISOString(), motivo });
