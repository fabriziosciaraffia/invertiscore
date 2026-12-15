// ─────────────────────────────────────────────────────────────────────────────
// Lo que /deptos (y la página del invitado) muestra al entrar (17-oct-2026): el resumen de la noche para la frase de
// arriba y la respuesta de la búsqueda por defecto (Santiago, 2D, UF 3.000 a 4.000), las dos desde el servidor, así el
// número y el correo están desde el primer segundo. Cambian una vez por noche: diez minutos de caché, como la respuesta
// de /api/deptos/respuesta. Una falla no se guarda: la pantalla pide la respuesta al cargar y la frase sale sin cifra.
//
// CON UNA COMUNA ELEGIDA (20-oct-2026): «Ver los deptos de Ñuñoa» de las páginas de comuna llega con `?comuna=`. La
// búsqueda arranca con esa comuna (en vez de Santiago) y su número viene igual del servidor, cacheado por comuna. Y con
// el rango de esa comuna (decisión de Fabrizio): el de más 2D publicados, no el de Santiago (`rangoConMasPublicados`).
//
// SIN COMUNA, SIN NÚMERO (21-oct-2026, recorrido real de Fabrizio por la puerta B): sin `?comuna=` la búsqueda ya no
// arranca en Santiago. La comuna la elige la persona; recién ahí hay número y correo, y el perfil con que nace la cuenta
// es el suyo, no el del ejemplo. La frase de la noche sí viene del servidor.
//
// UN SOLO NÚMERO DE «CONVIENEN» (30-oct-2026): `noche.convienen` ya no es el del resumen de la noche (`deptos_conteo`, otro
// universo: 4.767 contra los 4.770 del mapa) sino el del universo que se ve en el mapa. Lo leen la prueba de /deptos, el
// botón «Explorar los N de Santiago» del dashboard y /api/deptos/primeros.
// `revisados` sigue del resumen.
//
// EL NÚMERO, GUARDADO (02-nov-2026, goal de los cortes por statement_timeout): el de «convienen» es el que el cron de la
// noche contó sobre ese mismo universo y guardó en `config` (`leerConvienenMapa`). Contarlo acá llamaba a explorar_mapa en
// vivo en cada regeneración de esta caché (un `unstable_cache` dentro de otro se salta su propia caché).
// ─────────────────────────────────────────────────────────────────────────────
import { unstable_cache } from "next/cache";
import { argRegla } from "@/lib/regla-comprar/interruptor";
import { createServiceClient } from "@/lib/supabase/service";
import { COMUNAS_DISPONIBLES } from "@/lib/comunas-disponibles";
import { leerConvienenMapa } from "@/lib/explorar/convienen-guardado";
import { ELECCIONES_POR_DEFECTO, TIPOLOGIAS_DEPTOS, validarElecciones, type RespuestaDeptos } from "./respuesta";
import { rangoConMasPublicados, responderDeptos, resumenDeLaNoche } from "./servidor";

/** Lo de la noche que muestra la portada: cuántos revisó (el resumen) y cuántos convienen (el mapa, guardado; null sin él). */
export interface NocheDeptos {
  revisados: number;
  convienen: number | null;
}

/** El resumen de la noche con el número de «convienen» del mapa. Null sin resumen. */
async function nocheDeptos(admin: ReturnType<typeof createServiceClient>, regla = false): Promise<NocheDeptos | null> {
  const [resumen, convienen] = await Promise.all([resumenDeLaNoche(admin), leerConvienenMapa(admin, regla)]);
  return resumen ? { revisados: resumen.revisados, convienen } : null;
}

export interface PortadaDeptos {
  noche: NocheDeptos | null;
  /** La respuesta de la búsqueda inicial; null si falló (la pantalla la pide al cargar). */
  inicial: RespuestaDeptos | null;
  /** Las comunas de la búsqueda inicial: ninguna (la elige la persona), o la de `?comuna=`. */
  comunas: string[];
  /** El rango de la búsqueda inicial: el por defecto, o el de más publicados en la comuna de `?comuna=`. */
  rango: string;
}

/** Sin tildes, sin mayúsculas y con guiones como espacios: «puente-alto», «Ñuñoa» y «nunoa» se reconocen. */
const plano = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/-/g, " ").trim();

/** La comuna de `?comuna=` (nombre o slug), si /deptos la ofrece; si no, null y la búsqueda arranca por defecto. */
export function comunaDeLaUrl(texto: string | string[] | null | undefined): string | null {
  if (typeof texto !== "string" || !texto.trim()) return null;
  const p = plano(texto);
  return (COMUNAS_DISPONIBLES as readonly string[]).find((c) => plano(c) === p) ?? null;
}

// LA REGLA DE COMPRAR (13-dic-2026, tanda 2): la clave suma `regla` solo si es true (regla-comprar/interruptor.ts › argRegla). Desde la
// tanda 5 (16-dic-2026) la regla cambia el número grande (su propia fila: convienen-guardado.ts › leerConvienenMapa) y el conteo de la
// búsqueda (servidor.ts › conteoDeptos con la regla).
const cacheada = unstable_cache(
  async (comuna: string, regla?: true): Promise<PortadaDeptos> => {
    const conRegla = regla === true;
    const admin = createServiceClient();
    // Sin comuna: la frase de la noche y nada más; el número llega cuando la persona elige.
    if (!comuna) {
      const noche = await nocheDeptos(admin, conRegla);
      if (!noche) throw new Error("sin resumen de la noche");
      return { noche, inicial: null, comunas: [], rango: ELECCIONES_POR_DEFECTO.rango };
    }
    const comunas = [comuna];
    const dorms = TIPOLOGIAS_DEPTOS.find((t) => t.id === ELECCIONES_POR_DEFECTO.tipologias[0])?.dorms ?? [2];
    const rango = await rangoConMasPublicados(admin, comuna, [...dorms]);
    const v = validarElecciones({ ...ELECCIONES_POR_DEFECTO, comunas, rango, tipologias: [...ELECCIONES_POR_DEFECTO.tipologias] });
    if (!v.ok) throw new Error("la búsqueda inicial no valida");
    const [noche, inicial] = await Promise.all([nocheDeptos(admin, conRegla), responderDeptos(admin, v, new Date(), conRegla)]);
    if (!noche) throw new Error("sin resumen de la noche");
    return { noche, inicial, comunas, rango };
  },
  ["deptos-portada-v5"],
  { revalidate: 600 },
);

export async function portadaDeptos(comuna: string | null = null, regla = false): Promise<PortadaDeptos> {
  try {
    return await cacheada(comuna ?? "", ...argRegla(regla));
  } catch {
    return { noche: null, inicial: null, comunas: comuna ? [comuna] : [], rango: ELECCIONES_POR_DEFECTO.rango };
  }
}
