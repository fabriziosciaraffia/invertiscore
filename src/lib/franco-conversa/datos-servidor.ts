// ─────────────────────────────────────────────────────────────────────────────
// LO QUE FRANCO SABE DE ESTA PERSONA Y DEL MERCADO, PARA UNA PREGUNTA (entrega 2, 01-dic-2026). Las cifras salen de las herramientas
// del motor (herramienta-comuna.ts) y de los números que la persona marcó en Tus números (la capacidad, en el servidor). Nada de su
// cuenta: ni nombre, ni correo, ni id. Lo pesado va en caché (conteos 1 h, brecha 24 h) y con un plazo corto: si no llega a tiempo, la
// línea dice NO DISPONIBLE y Franco no da esa cifra (la caché se llena para la próxima).
// Las cifras de UN depto (la corrida única) no entran todavía: tarda ~2 s y el chat no sabe qué depto mira la persona.
// ─────────────────────────────────────────────────────────────────────────────
import { unstable_cache } from "next/cache";
import { createServiceClient } from "@/lib/supabase/service";
import { leerConfigGuia } from "@/lib/guia/guia-servidor";
import { universoAsesoria } from "@/lib/asesoria/servidor";
import { capacidad, numerosValidos, topeConMasPie, type Numeros } from "@/lib/asesoria/capacidad";
import { alcanzanEnMapa, brechaPorComuna, conteosDelDia, dondeMasSubio, leerAvisosBrecha, plusvaliaComuna, plazoMascara, redondeoHaciaAbajo, rentaCortaComuna, rindeComunas, type BrechaComuna } from "./herramienta-comuna";
import type { PerfilConversa } from "./criterio";

const miles = (n: number) => Math.round(n).toLocaleString("es-CL");
const pct = (x: number) => `${String(Math.round(x * 10) / 10).replace(".", ",")} %`;
const PLAZO_LENTO_MS = 1500;

const conteosCache = unstable_cache(async () => conteosDelDia(createServiceClient()), ["franco-conteos-v1"], { revalidate: 3600 });
const brechaCache = unstable_cache(async (uf: number) => brechaPorComuna(await leerAvisosBrecha(createServiceClient(), uf)), ["franco-brecha-v1"], { revalidate: 86_400 });

/** Lo que llega antes del plazo, o null (y lo demás sigue llenando la caché). */
async function aTiempo<T>(p: Promise<T>, ms = PLAZO_LENTO_MS): Promise<T | null> {
  return Promise.race([p.catch(() => null), new Promise<null>((ok) => setTimeout(() => ok(null), ms))]);
}

export interface PedidoDatos { numeros?: unknown; aporte?: unknown; aporteLibre?: unknown; comunas?: unknown; modo?: unknown }

export async function datosParaFranco(p: PedidoDatos): Promise<{ herramientas: string; perfil: string; perfilDatos: PerfilConversa }> {
  const admin = createServiceClient();
  const [cfg, universo, conteos] = await Promise.all([leerConfigGuia(admin), universoAsesoria(), aTiempo(conteosCache())]);
  const brecha = await aTiempo(brechaCache(cfg.uf));
  const rinde = rindeComunas(universo, cfg.uf);
  const subio = dondeMasSubio();
  const comunasPerfil = Array.isArray(p.comunas) ? (p.comunas as unknown[]).filter((c): c is string => typeof c === "string").slice(0, 6) : [];
  const foco = comunasPerfil.length ? comunasPerfil : Object.entries(rinde.porComuna).filter(([, v]) => v.capRatePct != null).sort((a, b) => b[1].capRatePct! - a[1].capRatePct!).slice(0, 3).map(([c]) => c);
  const masBarato = universo.length ? Math.min(...universo.map((c) => c.precioUF)) : null;

  const h: string[] = ["RESULTADOS DE LAS HERRAMIENTAS DEL MOTOR (lo único de donde salen las cifras del mercado):"];
  h.push(`- tasa_hoy: ${String(cfg.tasa).replace(".", ",")} % anual. uf_hoy: $${miles(cfg.uf)}.`);
  h.push(conteos ? `- conteos_del_dia: más de ${miles(redondeoHaciaAbajo(conteos.ventas))} ventas activas y más de ${miles(redondeoHaciaAbajo(conteos.arriendos))} arriendos activos; ${miles(rinde.total)} usados que convienen (Comprar con pie 20 % y 30 años).` : `- conteos_del_dia: NO DISPONIBLE. Usados que convienen: ${miles(rinde.total)}.`);
  if (masBarato != null) h.push(`- usado_que_conviene_mas_barato: UF ${miles(masBarato)}.`);
  if (rinde.medianaPct != null) h.push(`- cap_rate_mediano_de_los_que_convienen: ${pct(rinde.medianaPct)}.${Object.keys(rinde.porDormitorios).length ? " Por dormitorios: " + Object.entries(rinde.porDormitorios).map(([d, v]) => `${d === "0" ? "estudio" : `${d}${d === "4" ? " o más" : ""} dormitorio${d === "1" ? "" : "s"}`} ${pct(v.capRatePct)}`).join(", ") + "." : ""}`);
  if (rinde.dondeMasRinde) h.push(`- donde_mas_rinde (mediana de los que convienen): ${rinde.dondeMasRinde.comuna} ${pct(rinde.dondeMasRinde.capRatePct)}.`);
  if (subio) h.push(`- donde_mas_ha_subido_el_precio (10 años, sobre la UF): ${subio.comuna} ${pct(subio.diezAniosPct)} al año.`);
  for (const c of foco) {
    const r = rinde.porComuna[c], pl = plusvaliaComuna(c), b: BrechaComuna | undefined = brecha?.[c], rc = rentaCortaComuna(c);
    const partes = [
      r ? `${miles(r.convienen)} convienen${r.capRatePct != null ? `, cap rate mediano ${pct(r.capRatePct)}` : ""}` : "sin usados que convengan hoy",
      pl ? `plusvalía ${pct(pl.diezAniosPct)} al año sobre la UF en 10 años${pl.cincoAniosPct != null ? ` y ${pct(pl.cincoAniosPct)} en 5` : ""}` : "plusvalía NO DISPONIBLE",
      brecha == null ? "brecha nuevo/usado NO DISPONIBLE" : b ? `el usado se publica ${b.brechaPct} % más barato por m² que el nuevo` : "brecha nuevo/usado: sin avisos suficientes (no la digas)",
      rc ? `renta corta: ocupación ${rc.ocupacionPct} % y tarifa $${miles(rc.tarifaNocheCLP)} la noche` : "renta corta NO DISPONIBLE",
    ];
    h.push(`- comuna ${c}: ${partes.join("; ")}.`);
  }
  h.push("- depto_en_pantalla: ninguno (si pregunta por un depto en particular, dile que lo abra en el mapa para ver sus números).");

  const perfil: string[] = ["PERFIL DE LA PERSONA (lo marcó en Tus números):"];
  const perfilDatos: PerfilConversa = {};
  if (numerosValidos(p.numeros as Partial<Numeros>)) {
    const n = p.numeros as Numeros;
    const cfgM = { tasaPct: cfg.tasa, uf: cfg.uf };
    const cap = capacidad(n, cfgM);
    perfilDatos.pieUF = cap.pieUF; perfilDatos.deudasCLP = cap.deudasCLP; perfilDatos.preaprobado = n.preaprobado; perfilDatos.cuotaCLP = cap.cuotaPieCLP;
    perfil.push(`- Pie: ${cap.pieUF > 0 ? `UF ${miles(cap.pieUF)}` : "sin pie ahorrado"}${cap.cuotaPieCLP != null ? `; podría poner $${miles(cap.cuotaPieCLP)} al mes para el pie` : ""}. Renta líquida: $${miles(cap.rentaCLP)} al mes (${n.tipoRenta === "contrato" ? "con contrato" : n.tipoRenta === "boletas" ? "con boletas" : "con contrato y boletas"}; se cuenta el ${cap.rentaComputablePct} %). Plazo: ${cap.plazo} años. Otras deudas: ${cap.deudasCLP > 0 ? `$${miles(cap.deudasCLP)} al mes` : "ninguna"}. Preaprobación: ${n.preaprobado === "tengo" ? "sí" : n.preaprobado === "tramite" ? "en trámite" : "no"}.`);
    perfil.push(cap.topeUF > 0 ? `- Hasta cuánto puede comprar (regla del tope): UF ${miles(cap.topeUF)}. Lo limita ${cap.limita === "pie" ? "el pie" : cap.limita === "deudas" ? "la renta con sus deudas" : "la renta"}.${cap.topeSinDeudasUF != null ? ` Sin sus deudas: UF ${miles(cap.topeSinDeudasUF)}.` : ""}` : "- Hasta cuánto puede comprar: sin tope para usados con su pie de hoy (Franco no calcula topes de nuevos).");
    const aporte = p.aporteLibre === true || typeof p.aporte !== "number" ? Number.MAX_SAFE_INTEGER : (p.aporte as number);
    if (aporte !== Number.MAX_SAFE_INTEGER) { perfilDatos.aporteCLP = aporte; perfil.push(`- Puede poner al mes: hasta $${miles(aporte)}.`); }
    else if (p.aporteLibre === true) { perfilDatos.aporteCLP = Number.MAX_SAFE_INTEGER; perfil.push("- Puede poner al mes: no puso tope."); }
    const mas = topeConMasPie(cap);
    if (cap.topeUF > 0) {
      // La MISMA cuenta que el contador del mapa («X de los Y te calzan»): los Comprar a su plazo con precio bajo el tope (el paseo del
      // 01-dic-2026 vio a Franco decir 2.793 con el mapa en 3.235, porque usaba el universo del perfil, con sus reglas de confianza).
      const t = alcanzanEnMapa(universo, plazoMascara(cap.plazo), cap.topeUF, mas);
      h.push(`- siguiente_tramo_de_pie: ${mas != null && t.conMas != null ? `con UF 100 más de pie, los usados que convienen y le alcanzan pasan de ${miles(t.hoy)} a ${miles(t.conMas)}` : `hoy le alcanzan ${miles(t.hoy)} usados que convienen; el pie no es lo que lo limita`}.`);
    }
    const dos = capacidad(n, cfgM, undefined, 2);
    h.push(`- tope_con_dos_rentas (una segunda renta igual a la suya): UF ${miles(dos.topeUF)}${dos.limita === "pie" ? " (lo sigue limitando el pie)" : ""}.`);
    if (comunasPerfil.length) perfil.push(`- Comunas que eligió: ${comunasPerfil.join(", ")}.`);
  } else {
    perfil.push("- Todavía no llenó Tus números: no sabes su pie ni su renta. Si la respuesta depende de eso, dilo y sigue.");
  }
  return { herramientas: h.join("\n"), perfil: perfil.join("\n"), perfilDatos };
}

/** Cómo se lee el paso del recorrido en el prompt. */
export function textoPaso(paso: string): string {
  const nombres: Record<string, string> = {
    gancho: "el comienzo", objetivo: "qué busca con su inversión", numeros: "Tus números", formula: "la tarjeta de hasta cuánto puede comprar",
    proyecto: "deptos nuevos", aporte: "cuánto puede poner al mes", donde: "dónde busca", lupa: "las deudas antes del crédito", cierre: "su perfil", perfil: "su perfil",
  };
  return `PASO DEL RECORRIDO: está en «${nombres[paso] ?? "la asesoría"}». La vuelta a ese paso la hace la pantalla, no la respuesta.`;
}
