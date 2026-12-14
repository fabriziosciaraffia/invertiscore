// ─────────────────────────────────────────────────────────────────────────────
// LO QUE FRANCO SABE DE ESTA PERSONA Y DEL MERCADO, PARA UNA PREGUNTA (entrega 2, 01-dic-2026). Las cifras salen de las herramientas
// del motor (herramienta-comuna.ts) y de los números que la persona contestó en las preguntas del chat (la capacidad, en el servidor). Nada de su
// cuenta: ni nombre, ni correo, ni id. Lo pesado va en caché (conteos 1 h, brecha 24 h) y con un plazo corto: si no llega a tiempo, la
// línea dice NO DISPONIBLE y Franco no da esa cifra (la caché se llena para la próxima).
// Las cifras de UN depto (la corrida única) no entran todavía: tarda ~2 s y el chat no sabe qué depto mira la persona.
// ─────────────────────────────────────────────────────────────────────────────
import { unstable_cache } from "next/cache";
import { argRegla } from "@/lib/regla-comprar/interruptor";
import { createServiceClient } from "@/lib/supabase/service";
import { leerConfigGuia } from "@/lib/guia/guia-servidor";
import { universoAsesoria } from "@/lib/asesoria/servidor";
import type { Candidato } from "@/lib/asesoria/aporte";
import { capacidad, numerosValidos, topeConMasPie, type Numeros } from "@/lib/asesoria/capacidad";
import { alcanzanEnMapa, brechaPorComuna, conteosDelDia, dondeMasSubio, leerAvisosBrecha, plusvaliaComuna, plazoMascara, redondeoHaciaAbajo, rentaCortaComuna, rindeComunas, type BrechaComuna } from "./herramienta-comuna";
import type { PerfilConversa } from "./criterio";
import { lineaPreciosVigentes } from "./precios";
import { INTERRUPTORES } from "./prompt";
import { documentoParaElPerfil } from "@/lib/invierte-v2/preaprobacion-servidor";
import { preaprobadoSegunDocumentos } from "@/lib/invierte-v2/puente-perfil";

const miles = (n: number) => Math.round(n).toLocaleString("es-CL");
import { estacionesNombradas, lineaEstacion } from "./estaciones";

/** La tarjeta que manda la pantalla: solo un número y el lugar en palabras («en Ñuñoa»). */
function tarjetaValida(t: unknown): { n: number; lugar: string | null } | null {
  const x = t as { n?: unknown; lugar?: unknown } | null;
  if (!x || typeof x.n !== "number" || !Number.isFinite(x.n) || x.n < 0) return null;
  return { n: Math.round(x.n), lugar: typeof x.lugar === "string" && x.lugar.length <= 60 ? x.lugar : null };
}
const pct = (x: number) => `${String(Math.round(x * 10) / 10).replace(".", ",")} %`;
const PLAZO_LENTO_MS = 1500;

// LA REGLA DE COMPRAR (13-dic-2026, tanda 2): la clave suma `regla` solo si es true (regla-comprar/interruptor.ts › argRegla). Los conteos con la
// regla llegan con Franco (tanda 4): hasta entonces el argumento solo separa la entrada.
const conteosCache = unstable_cache(async (regla?: true) => { void regla; return conteosDelDia(createServiceClient()); }, ["franco-conteos-v1"], { revalidate: 3600 });
const conteosDe = (regla = false) => conteosCache(...argRegla(regla));
const brechaCache = unstable_cache(async (uf: number) => brechaPorComuna(await leerAvisosBrecha(createServiceClient(), uf)), ["franco-brecha-v1"], { revalidate: 86_400 });

/** Lo que llega antes del plazo, o null (y lo demás sigue llenando la caché). */
async function aTiempo<T>(p: Promise<T>, ms = PLAZO_LENTO_MS): Promise<T | null> {
  return Promise.race([p.catch(() => null), new Promise<null>((ok) => setTimeout(() => ok(null), ms))]);
}

/** EL UNIVERSO EN MEMORIA (01-dic-2026): leerlo tardaba ~5 s en cada pregunta (su caché de datos no siempre lo guarda), y con el
 *  corte de 8 s el chat quedaba sin respuesta. Se guarda 10 minutos en la instancia y se refresca en segundo plano; si todavía no
 *  llegó, el chat espera a lo más PLAZO_UNIVERSO_MS y responde sin esas cifras (dicen NO DISPONIBLE, no un cero). */
export const PLAZO_UNIVERSO_MS = 2500;
const VIDA_UNIVERSO_MS = 600_000;
// Con la regla de Comprar (tanda 4), otra memoria: la de la regla nunca la ve quien no la tiene, ni al revés (la caché de datos, igual:
// servidor.ts › universoAsesoria con argRegla).
const universoMemo: Record<"hoy" | "regla", { t: number; u: Candidato[] } | null> = { hoy: null, regla: null };
const universoEnCurso: Record<"hoy" | "regla", Promise<Candidato[]> | null> = { hoy: null, regla: null };
export function universoRapido(regla = false): Promise<Candidato[]> {
  const k = regla ? "regla" : "hoy";
  const memo = universoMemo[k];
  const fresco = memo && Date.now() - memo.t < VIDA_UNIVERSO_MS;
  if (!fresco && !universoEnCurso[k]) {
    const p = universoAsesoria(regla)
      .then((u) => { universoMemo[k] = { t: Date.now(), u }; return u; })
      .finally(() => { universoEnCurso[k] = null; });
    universoEnCurso[k] = p;
    p.catch(() => undefined);
  }
  return memo ? Promise.resolve(memo.u) : universoEnCurso[k]!;
}

/** La brecha nuevo/usado, igual que el universo: en memoria (una hora), porque su caché de datos tampoco siempre la guarda. */
let brechaMemo: { t: number; uf: number; b: Awaited<ReturnType<typeof brechaPorComuna>> } | null = null;
let brechaEnCurso: Promise<Awaited<ReturnType<typeof brechaPorComuna>>> | null = null;
function brechaRapida(uf: number): Promise<Awaited<ReturnType<typeof brechaPorComuna>>> {
  const fresca = brechaMemo && brechaMemo.uf === uf && Date.now() - brechaMemo.t < 3_600_000;
  if (!fresca && !brechaEnCurso) {
    brechaEnCurso = brechaCache(uf).then((b) => { brechaMemo = { t: Date.now(), uf, b }; return b; }).finally(() => { brechaEnCurso = null; });
    brechaEnCurso.catch(() => undefined);
  }
  return brechaMemo && brechaMemo.uf === uf ? Promise.resolve(brechaMemo.b) : brechaEnCurso!;
}

export interface PedidoDatos { numeros?: unknown; aporte?: unknown; aporteLibre?: unknown; comunas?: unknown; modo?: unknown; experiencia?: unknown; objetivo?: unknown;
  /** La pregunta (sin datos): si nombra una estación, su estado y su comuna (estaciones.ts). */
  pregunta?: string;
  /** Lo que dice la tarjeta del cierre (v2.1, punto 12): cuántos convienen y le alcanzan en su lugar. Las cifras del chat son esas. */
  tarjeta?: unknown;
  /** La cuenta, si hay sesión (etapa 1 bis, 02-dic-2026): solo para cruzar la preaprobación con inv_documentos. Al modelo no viaja. */
  userId?: string | null }

export async function datosParaFranco(p: PedidoDatos): Promise<{ herramientas: string; perfil: string; perfilDatos: PerfilConversa }> {
  const admin = createServiceClient();
  const [cfg, univ, conteos] = await Promise.all([leerConfigGuia(admin), aTiempo(universoRapido(), PLAZO_UNIVERSO_MS), aTiempo(conteosDe())]);
  const universo = univ ?? [];
  const brecha = await aTiempo(brechaRapida(cfg.uf));
  const rinde = rindeComunas(universo, cfg.uf);
  const subio = dondeMasSubio();
  const comunasPerfil = Array.isArray(p.comunas) ? (p.comunas as unknown[]).filter((c): c is string => typeof c === "string").slice(0, 6) : [];
  const foco = comunasPerfil.length ? comunasPerfil : Object.entries(rinde.porComuna).filter(([, v]) => v.capRatePct != null).sort((a, b) => b[1].capRatePct! - a[1].capRatePct!).slice(0, 3).map(([c]) => c);
  const masBarato = universo.length ? Math.min(...universo.map((c) => c.precioUF)) : null;

  const h: string[] = ["RESULTADOS DE LAS HERRAMIENTAS DEL MOTOR (lo único de donde salen las cifras del mercado):"];
  h.push(`- tasa_hoy: ${String(cfg.tasa).replace(".", ",")} % anual. uf_hoy: $${miles(cfg.uf)}.`);
  h.push(lineaPreciosVigentes());
  const convienen = univ ? `${miles(rinde.total)} usados que convienen (Comprar con pie 20 % y 30 años)` : "usados que convienen: NO DISPONIBLE";
  h.push(conteos ? `- conteos_del_dia: más de ${miles(redondeoHaciaAbajo(conteos.ventas))} ventas activas y más de ${miles(redondeoHaciaAbajo(conteos.arriendos))} arriendos activos; ${convienen}.` : `- conteos_del_dia: NO DISPONIBLE. ${univ ? `Usados que convienen: ${miles(rinde.total)}.` : "Usados que convienen: NO DISPONIBLE."}`);
  if (masBarato != null) h.push(`- usado_que_conviene_mas_barato: UF ${miles(masBarato)}.`);
  if (rinde.medianaPct != null) h.push(`- cap_rate_mediano_de_los_que_convienen: ${pct(rinde.medianaPct)}.${Object.keys(rinde.porDormitorios).length ? " Por dormitorios: " + Object.entries(rinde.porDormitorios).map(([d, v]) => `${d === "0" ? "estudio" : `${d}${d === "4" ? " o más" : ""} dormitorio${d === "1" ? "" : "s"}`} ${pct(v.capRatePct)}`).join(", ") + "." : ""}`);
  if (rinde.dondeMasRinde) h.push(`- donde_mas_rinde (mediana de los que convienen): ${rinde.dondeMasRinde.comuna} ${pct(rinde.dondeMasRinde.capRatePct)}.`);
  // La plusvalía por comuna, apagada hasta nuevo aviso (prompt.ts › INTERRUPTORES.plusvaliaComuna): ni la que más subió ni la de cada comuna.
  if (subio && INTERRUPTORES.plusvaliaComuna) h.push(`- donde_mas_ha_subido_el_precio (10 años, sobre la UF): ${subio.comuna} ${pct(subio.diezAniosPct)} al año.`);
  for (const c of foco) {
    const r = rinde.porComuna[c], pl = plusvaliaComuna(c), b: BrechaComuna | undefined = brecha?.[c], rc = rentaCortaComuna(c);
    const partes = [
      !univ ? "cuántos convienen y lo que rinden: NO DISPONIBLE" : r ? `${miles(r.convienen)} convienen en total, sin mirar su tope${r.capRatePct != null ? `; el depto típico rinde ${pct(r.capRatePct)} al año por arriendo` : ""}` : "sin usados que convengan hoy",
      !INTERRUPTORES.plusvaliaComuna ? null : pl ? `plusvalía ${pct(pl.diezAniosPct)} al año sobre la UF en 10 años${pl.cincoAniosPct != null ? ` y ${pct(pl.cincoAniosPct)} en 5` : ""}` : "plusvalía NO DISPONIBLE",
      brecha == null ? "brecha nuevo/usado NO DISPONIBLE" : b ? `el usado se publica ${b.brechaPct} % más barato por m² que el nuevo` : "brecha nuevo/usado: sin avisos suficientes (no la digas)",
      rc ? `renta corta: ocupación ${rc.ocupacionPct} % y tarifa $${miles(rc.tarifaNocheCLP)} la noche` : "renta corta NO DISPONIBLE",
    ];
    h.push(`- comuna ${c}: ${partes.filter(Boolean).join("; ")}.`);
  }
  h.push("- depto_en_pantalla: ninguno (si pregunta por un depto en particular, dile que lo abra en el mapa para ver sus números).");
  // LA CIFRA DE LA TARJETA (v2.1, punto 12): la que ve la persona en el cierre. Cuando Franco dice cuántos deptos tiene, es esta.
  const tarjeta = tarjetaValida(p.tarjeta);
  if (tarjeta) h.push(`- deptos_de_su_tarjeta: ${miles(tarjeta.n)} usados que convienen y le alcanzan${tarjeta.lugar ? ` ${tarjeta.lugar}` : ""} (la cifra que ve en su tarjeta).`);
  for (const e of estacionesNombradas(p.pregunta ?? "")) h.push(lineaEstacion(e, comunasPerfil));

  const perfil: string[] = ["PERFIL DE LA PERSONA (lo que contestó en las preguntas del chat):"];
  const perfilDatos: PerfilConversa = {};
  if (typeof p.experiencia === "string") perfilDatos.experiencia = p.experiencia;
  if (typeof p.objetivo === "string") perfilDatos.objetivo = p.objetivo;
  if (numerosValidos(p.numeros as Partial<Numeros>)) {
    // LA PREAPROBACIÓN SE CRUZA CON inv_documentos (etapa 1 bis, 02-dic-2026): con una aprobada vigente Franco la da por hecha y no la
    // vuelve a preguntar, diga lo que diga el chip.
    const n0 = p.numeros as Numeros;
    const docs = p.userId ? await documentoParaElPerfil(admin, p.userId).catch(() => null) : null;
    const n: Numeros = docs ? { ...n0, preaprobado: preaprobadoSegunDocumentos(docs, n0.preaprobado) } : n0;
    const cfgM = { tasaPct: cfg.tasa, uf: cfg.uf };
    const cap = capacidad(n, cfgM);
    // LA PLATA AL MES, UNA SOLA (decisión de Fabrizio, 01-dic-2026): el aporte es la fuente; la cuota del pie es el mismo dato y queda
    // solo para los perfiles guardados antes, que no tenían aporte.
    const plataMes = typeof p.aporte === "number" && p.aporteLibre !== true ? (p.aporte as number) : cap.cuotaPieCLP;
    perfilDatos.pieUF = cap.pieUF; perfilDatos.deudasCLP = cap.deudasCLP; perfilDatos.preaprobado = n.preaprobado; perfilDatos.cuotaCLP = plataMes;
    perfilDatos.tipoRenta = n.tipoRenta; perfilDatos.compra = n.compra ?? null; perfilDatos.renta2CLP = n.montos?.renta2 ?? null;
    perfil.push(`- Pie: ${cap.pieUF > 0 ? `UF ${miles(cap.pieUF)}` : "sin pie ahorrado"}${cap.pieUF === 0 && plataMes != null ? `; podría poner $${miles(plataMes)} al mes para el pie` : ""}. Renta líquida: $${miles(cap.rentaCLP)} al mes (${n.tipoRenta === "contrato" ? "con contrato" : n.tipoRenta === "boletas" ? "con boletas" : "con contrato y boletas"}; se cuenta el ${cap.rentaComputablePct} %). Plazo: ${cap.plazo} años. Otras deudas: ${cap.deudasCLP > 0 ? `$${miles(cap.deudasCLP)} al mes` : "ninguna"}. Preaprobación: ${n.preaprobado === "tengo" ? "sí" : n.preaprobado === "tramite" ? "en trámite" : "no"}.`);
    perfil.push(cap.topeUF > 0 ? `- Hasta cuánto puede comprar (regla del tope): UF ${miles(cap.topeUF)}. Lo limita ${cap.limita === "pie" ? "el pie" : cap.limita === "deudas" ? "la renta con sus deudas" : "la renta"}.${cap.topeSinDeudasUF != null ? ` Sin sus deudas: UF ${miles(cap.topeSinDeudasUF)}.` : ""}` : "- Hasta cuánto puede comprar: sin tope para usados con su pie de hoy (Franco no calcula topes de nuevos).");
    const aporte = p.aporteLibre === true || typeof p.aporte !== "number" ? Number.MAX_SAFE_INTEGER : (p.aporte as number);
    if (aporte !== Number.MAX_SAFE_INTEGER) { perfilDatos.aporteCLP = aporte; perfil.push(`- Puede poner al mes: hasta $${miles(aporte)}.`); }
    else if (p.aporteLibre === true) { perfilDatos.aporteCLP = Number.MAX_SAFE_INTEGER; perfil.push("- Puede poner al mes: no puso tope."); }
    const mas = topeConMasPie(cap);
    if (cap.topeUF > 0 && univ) {
      // La MISMA cuenta que el contador del mapa («X de los Y te calzan»): los Comprar a su plazo con precio bajo el tope (el paseo del
      // 01-dic-2026 vio a Franco decir 2.793 con el mapa en 3.235, porque usaba el universo del perfil, con sus reglas de confianza).
      const t = alcanzanEnMapa(universo, plazoMascara(cap.plazo), cap.topeUF, mas);
      for (const c of comunasPerfil) h.push(`- comuna ${c} para esta persona: le alcanzan ${miles(alcanzanEnMapa(universo.filter((x) => x.comuna === c), plazoMascara(cap.plazo), cap.topeUF, null).hoy)} de los que convienen.`);
      h.push(`- siguiente_tramo_de_pie: ${mas != null && t.conMas != null ? `con UF 100 más de pie, los usados que convienen y le alcanzan pasan de ${miles(t.hoy)} a ${miles(t.conMas)}` : `hoy le alcanzan ${miles(t.hoy)} usados que convienen; el pie no es lo que lo limita`}.`);
    }
    const dos = capacidad(n, cfgM, undefined, 2);
    h.push(`- tope_con_dos_rentas (una segunda renta igual a la suya): UF ${miles(dos.topeUF)}${dos.limita === "pie" ? " (lo sigue limitando el pie)" : ""}.`);
    if (comunasPerfil.length) perfil.push(`- Comunas que eligió: ${comunasPerfil.join(", ")}.`);
  } else {
    perfil.push("- Todavía no termina las preguntas: no sabes su pie ni su renta. Hasta cuánto puede comprar lo calculas al terminar las preguntas. Si la respuesta depende de eso, dilo y sigue.");
  }
  return { herramientas: h.join("\n"), perfil: perfil.join("\n"), perfilDatos };
}

/** Cómo se lee el paso del recorrido en el prompt: vive en prompt.ts (puro), para que la medición use el mismo. */
export { textoPaso } from "./prompt";
