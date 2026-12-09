// ─────────────────────────────────────────────────────────────────────────────
// datosDelDepto: LA ÚNICA PUERTA A LOS DATOS DE UN DEPTO EN LA CONVERSACIÓN (Franco dentro del depto, parte 1, 06-dic-2026; FASE 0).
// El navegador manda SOLO el id (un análisis o un depto de Mis deptos). Acá se verifica que el depto es de la persona —un análisis
// suyo (`analisis.user_id`), o un depto suyo de Mis deptos (`inv_deptos`, elegido)— y recién ahí se arma el `DeptoAbierto` con las
// cifras de su pantalla. Si no es suyo, sale SOLO la `TarjetaPublica` (lo del pin del mapa). La lista de deptos abiertos de la persona
// la arma este mismo servidor en cada turno (`deptosAbiertosDe`), nunca el navegador. Solo lee: ninguna escritura, ninguna ficha, cero
// llamadas al modelo. Lo fija el tier FRANCO-DEPTO (el centinela sale en rojo si esta verificación se salta).
// ─────────────────────────────────────────────────────────────────────────────
import { ofertaDelInforme, type OfertaDepto } from "./ofertar";
import { ultimaOferta } from "@/lib/invierte-v2/rango-servidor";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AnalisisInput, FullAnalysisResult, Veredicto } from "@/lib/types";
import { COLUMNAS_INFORME, resultadosDelInforme, type FilaInforme } from "@/lib/analysis/resultados-del-informe";
import { readVeredicto } from "@/lib/results-helpers";
import { recomputeResultsForLegacy } from "@/lib/analysis/recompute-results-for-legacy";
import { avisoDelInforme } from "@/lib/guia/publicacion-portada";
import { avisoDelAnalisis } from "./revision-compra-servidor";
import { cercaDeAviso } from "@/lib/explorar/lugar-servidor";
import { leerLecturas } from "@/lib/invierte-v2/lectura-franco-servidor";
import { leerUbicaciones, numerosDe } from "@/lib/invierte-v2/depto-servidor";
import { fichasDe } from "@/lib/invierte-v2/ficha-depto-servidor";
import { vigenteSobre, type DatosDepto } from "@/lib/invierte-v2/base-servidor";
import type { Vigente } from "@/lib/invierte-v2/cambios";
import { esMotorFijo } from "@/lib/invierte-v2/cifras-motor";
import { formatDireccionDisplay } from "@/lib/format-direccion";
import type { MotorSim } from "./simular";
import { motorDelInforme, motorDeMisDeptos } from "./motor-sim";
import { invierteDelInforme } from "@/lib/invierte/invierte-servidor";
import { conFlujoV2 } from "@/lib/invierte-v2/informe";
import { claveDeRef, deptoDeMisDeptos, deptoDeMisDeptosConInforme, deptoDelInforme, type RefDepto, type TarjetaPublica } from "./depto-abierto";
import { informeDelDepto, cifrasConInforme } from "@/lib/invierte-v2/informe-del-depto-servidor";
import { siguienteDelDepto } from "@/lib/invierte-v2/lo-que-sigue-servidor";
import type { SiguienteFranco } from "./siguiente";
import { sellarVerificado, type DeptoVerificado } from "./verificado";
import type { Candidato } from "@/lib/asesoria/aporte";
import { esEstudio } from "@/lib/avisos/estudio";

/** Quién pregunta (lo pone la ruta desde la sesión, nunca el navegador). */
export interface QuienPregunta { id: string; email?: string | null }

/** Los deptos que la persona tiene abiertos: sus análisis de renta larga que salieron de un aviso y sus deptos de Mis deptos. */
export interface DeptosAbiertos { analisis: Set<string>; avisos: Set<string> }

export async function deptosAbiertosDe(admin: SupabaseClient, userId: string | null): Promise<DeptosAbiertos> {
  const out: DeptosAbiertos = { analisis: new Set(), avisos: new Set() };
  if (!userId) return out;
  const [{ data: an }, { data: inv }] = await Promise.all([
    // Los últimos 200 bastan: es la lista de lo abierto para decidir de quién es un depto, no un conteo.
    admin.from("analisis").select("id, input_data").eq("user_id", userId).order("created_at", { ascending: false }).limit(200),
    admin.from("inv_deptos").select("aviso_id").eq("user_id", userId).eq("estado", "elegido"),
  ]);
  for (const f of (an ?? []) as Array<{ id: string; input_data: unknown }>) {
    out.analisis.add(f.id);
    const a = avisoDelInforme(f.input_data);
    if (a) out.avisos.add(a);
  }
  for (const f of (inv ?? []) as Array<{ aviso_id: string }>) out.avisos.add(f.aviso_id);
  return out;
}

/** Lo del pin del mapa: lo único que se dice de un depto que no es suyo. */
export function tarjetaPublicaDe(clave: string, pin: Pick<Candidato, "comuna" | "dormitorios" | "m2" | "precioUF"> | null | undefined): TarjetaPublica {
  return { tipo: "publica", clave, comuna: pin?.comuna ?? null, dormitorios: pin?.dormitorios ?? null, m2: pin?.m2 ?? null, precioUF: pin?.precioUF ?? null };
}

/** EL PIN DE UN DEPTO QUE NO ES «COMPRAR» (08-dic-2026, revisión de «Elegir otro en el mapa»): el universo de la conversación son los
 *  Comprar, pero en el mapa toda tarjeta (Ajustar, No conviene) ofrece «Comparar con el de …», y sin su pin la tabla salía vacía
 *  («El de ese», con «—»). Lo mismo que muestra su tarjeta del mapa: la evaluación de la noche a pie 20 % y 30 años (`veredicto_20`,
 *  `flujo_20`, el arriendo estimado) y, del aviso, la comuna, los dormitorios, los m² y el punto (solo lectura). null si no está. */
export interface PinFuera { comuna: string; dormitorios: number; m2: number | null; precioUF: number; lat: number | null; lng: number | null; arriendo: number | null; flujo30: number | null; veredicto: string | null }
export async function pinFueraDelUniverso(admin: SupabaseClient, avisoId: string): Promise<PinFuera | null> {
  if (!/^[0-9a-f-]{36}$/i.test(avisoId)) return null;
  const [{ data: sp }, { data: ae }] = await Promise.all([
    admin.from("scraped_properties").select("comuna, lat, lng, superficie_m2, dormitorios, titulo").eq("id", avisoId).order("id").limit(1).maybeSingle(),
    admin.from("avisos_evaluados").select("precio_uf, comuna, arriendo, veredicto_20, flujo_20").eq("aviso_id", avisoId).maybeSingle(),
  ]);
  const f = sp as { comuna: string | null; lat: number | null; lng: number | null; superficie_m2: number | null; dormitorios: number | null; titulo: string | null } | null;
  const e = ae as { precio_uf: unknown; comuna: string | null; arriendo: { monto?: unknown } | null; veredicto_20: string | null; flujo_20: unknown } | null;
  const precio = Number(e?.precio_uf);
  const comuna = e?.comuna ?? f?.comuna ?? null;
  if (!e || !comuna || !(precio > 0)) return null;
  const num = (v: unknown) => (v == null || !Number.isFinite(Number(v)) ? null : Number(v));
  const m2 = num(f?.superficie_m2);
  return {
    comuna, dormitorios: f && esEstudio(f.dormitorios, f.titulo) ? 0 : Number(f?.dormitorios) || 0, m2: m2 && m2 > 0 ? Math.round(m2) : null,
    precioUF: Math.round(precio), lat: num(f?.lat), lng: num(f?.lng), arriendo: num(e.arriendo?.monto), flujo30: num(e.flujo_20), veredicto: e.veredicto_20 ?? null,
  };
}

/** DÓNDE QUEDA (A2, 06-dic-2026): la dirección como la muestra el informe (calle y número, sin el código postal ni la región que trae
 *  Google; formatDireccionDisplay) más la comuna. Un título de aviso («Departamento en Buzo Sobenes») queda en la calle. Sin calle, la comuna. */
export const lugarDe = (direccion: unknown, comuna: unknown): string => calleDe(direccion, comuna) || (typeof comuna === "string" ? comuna.trim() : "") || "este depto";
/** La calle como la muestra la pantalla, o "" si no hay (`conCalle`). */
export const calleDe = (direccion: unknown, comuna: unknown): string => {
  const c = typeof comuna === "string" ? comuna.trim() : "";
  const crudo = typeof direccion === "string" ? direccion.trim().replace(/^(departamento|depto\.?|dpto\.?)\s+(en|ubicado en)\s+/i, "") : "";
  return crudo ? formatDireccionDisplay(crudo, c || null) : "";
};

/**
 * EL DEPTO, SI ES SUYO. `universo`: los pines del mapa (para la tarjeta pública). `ufValue`: la UF viva, solo de respaldo para un
 * informe sin precio (resultados-del-informe.ts). null si el id no existe o es de renta corta.
 */
export async function datosDelDepto(admin: SupabaseClient, quien: QuienPregunta | null, ref: RefDepto, o: { universo: readonly Candidato[]; ufValue: number;
  /** Para simular (parte 2): recibe el motor del depto abierto, con la misma UF, mediana y fecha que su pantalla. Solo si el depto es suyo. */
  alMotor?: (m: MotorSim | null) => void }): Promise<DeptoVerificado | TarjetaPublica | null> {
  const clave = claveDeRef(ref);
  const abiertos = await deptosAbiertosDe(admin, quien?.id ?? null);
  const pin = (avisoId: string | null) => (avisoId ? o.universo.find((c) => c.id === avisoId) ?? null : null);

  if ("analisis" in ref) {
    const { data } = await admin.from("analisis").select(`${COLUMNAS_INFORME}, user_id, tipo_analisis, comuna`).eq("id", ref.analisis).maybeSingle();
    if (!data) return null;
    const fila = data as unknown as FilaInforme & { user_id: string | null; tipo_analisis: string | null; comuna: string | null };
    const avisoId = await avisoDelAnalisis(admin, { inputData: fila.input_data, analysisId: fila.id, userId: quien?.id ?? null });
    // LA VERIFICACIÓN DE DUEÑO: un análisis suyo. Si no, solo la tarjeta del pin (nada del informe, ni lo que trae su input).
    if (!quien || !fila.user_id || fila.user_id !== quien.id) return tarjetaPublicaDe(clave, pin(avisoId));
    if (fila.tipo_analisis === "short-term") return null;
    const { results, ufFrozen, medianaComuna, asOf } = await resultadosDelInforme(admin, fila, o.ufValue);
    if (!results?.metrics) return null;
    const input = fila.input_data as AnalisisInput;
    const veredicto = (readVeredicto(results) || null) as Veredicto | null;
    const [cerca, lecturas, invierte] = await Promise.all([
      cercaDe(admin, avisoId),
      avisoId ? leerLecturas(admin, [avisoId]) : Promise.resolve({} as Awaited<ReturnType<typeof leerLecturas>>),
      // La misma franja que el informe (informe-ltr.tsx): «Invertir con Franco» y si ya está en Mis deptos.
      invierteDelInforme(admin, { inputData: fila.input_data, analysisId: fila.id, veredicto: veredicto ?? "", score: results.score ?? null, userId: quien.id })
        .then((i) => conFlujoV2(i, quien)).catch(() => null),
    ]);
    const args = {
      analisisId: fila.id, avisoId, veredicto, lugar: lugarDe(input.direccion, fila.comuna ?? input.comuna), conCalle: !!calleDe(input.direccion, fila.comuna ?? input.comuna),
      loQueVe: avisoId ? lecturas[avisoId]?.corta ?? [] : [],
      firmado: !!invierte?.enMisDeptos || (!!avisoId && abiertos.avisos.has(avisoId) && (await enMisDeptos(admin, quien.id, avisoId))),
      invertir: invierte?.flujoV2 ?? null,
    };
    // EL MISMO MOTOR DEL INFORME (motor-sim.ts): la UF congelada, la mediana del snapshot y la fecha de creación.
    if (o.alMotor && asOf) o.alMotor(motorDelInforme({ input, results, ufFrozen, medianaComuna, asOf, args }));
    // Ya en Mis deptos: «¿qué hago ahora?» con la etapa real del depto (parte 3).
    const siguiente = args.firmado && avisoId ? await siguienteFranco(admin, quien.id, avisoId) : null;
    // Ofertar (parte 4): quien invierte con Franco, el rango de su oferta; si no, la frase del capítulo III de este informe.
    const delInforme = ofertaSegura(() => ofertaDelInforme(results, input, ufFrozen ?? o.ufValue));
    const oferta = args.firmado && avisoId ? await rangoDelDepto(admin, quien.id, avisoId) : delInforme;
    return sellarVerificado({ ...deptoDelInforme({ ...args, results, input }), cerca, comuna: fila.comuna ?? input.comuna ?? null, siguiente, oferta, limiteInforme: limiteDe(delInforme) });
  }

  // MIS DEPTOS: un depto suyo, elegido. Si no, solo la tarjeta del pin.
  const avisoId = ref.aviso;
  if (!quien || !abiertos.avisos.has(avisoId)) return tarjetaPublicaDe(clave, pin(avisoId));
  const { data: f } = await admin.from("inv_deptos").select("aviso_id, estado, datos, vigente").eq("user_id", quien.id).eq("aviso_id", avisoId).eq("estado", "elegido").maybeSingle();
  if (!f) return tarjetaPublicaDe(clave, pin(avisoId));
  // Las mismas cifras que la página (depto-pagina-servidor.ts › leerPaginaDepto), sin sus escrituras.
  const ubic = await leerUbicaciones(admin, [avisoId]);
  const u = ubic[avisoId] ?? null;
  const datos = numerosDe(vigenteSobre((f.datos ?? {}) as DatosDepto, f.vigente as Partial<Vigente> | null), u);
  const fichas = await fichasDe(admin, [avisoId], { [avisoId]: datos.precioUF ?? null }, { [avisoId]: datos.flujoCLP ?? null });
  const ficha = fichas[avisoId] ?? null;
  if (!ficha) return null;
  const dirMis0 = u?.direccion ? [u.direccion, u.numero].filter(Boolean).join(" ") : ficha.lectura?.calle ?? null;
  const comunaMis = ficha.comuna ?? datos.comuna ?? null;
  // CON SU INFORME (parte 3, decisión de Fabrizio, 06-dic-2026): Mis deptos usa la corrida del informe de la persona para ese aviso, para
  // Franco y para la página (depto-pagina-servidor.ts), y las dos pantallas dicen lo mismo. Antes, sin datos fijos, Mis deptos no simulaba.
  const [inf, siguiente, oferta, cerca] = await Promise.all([informeDelDepto(admin, quien.id, avisoId, o.ufValue).catch(() => null), siguienteFranco(admin, quien.id, avisoId), rangoDelDepto(admin, quien.id, avisoId), cercaDe(admin, avisoId)]);
  if (inf) {
    const lugarI = lugarDe(dirMis0, comunaMis);
    const conCalleI = !!calleDe(dirMis0, comunaMis);
    const cifrasPagina = cifrasConInforme(ficha.cifras, inf.results);
    const veredictoI = (readVeredicto(inf.results) || null) as Veredicto | null;
    const argsI = { analisisId: inf.analisisId, avisoId, veredicto: veredictoI, lugar: lugarI, conCalle: conCalleI, loQueVe: ficha.lectura?.corta ?? [], firmado: true, invertir: null };
    if (o.alMotor) o.alMotor(motorDelInforme({ input: inf.input, results: inf.results, ufFrozen: inf.ufFrozen, medianaComuna: inf.medianaComuna, asOf: inf.asOf, args: argsI }));
    return sellarVerificado({ ...deptoDeMisDeptosConInforme({ avisoId, analisisId: inf.analisisId, results: inf.results, input: inf.input, veredicto: veredictoI, lugar: lugarI, conCalle: conCalleI, loQueVe: ficha.lectura?.corta ?? [], publicadoUF: cifrasPagina.publicadoUF }), cerca, comuna: comunaMis, siguiente, oferta, limiteInforme: limiteDe(ofertaSegura(() => ofertaDelInforme(inf.results, inf.input, inf.ufFrozen ?? o.ufValue))) });
  }
  const motor = u?.analisis?.motor;
  let corrida: { results: FullAnalysisResult; input: AnalisisInput } | null = null;
  if (esMotorFijo(motor) && ficha.cifras.publicadoUF) {
    // El MISMO motor y los mismos datos fijos con que la ficha saca lo que queda al mes (cifras-motor.ts › cifrasAPrecio), al precio
    // publicado: así la cuota y los gastos cuadran con las cifras que la pantalla muestra.
    const input = { ...(motor.cuerpo as unknown as AnalisisInput), precio: ficha.cifras.publicadoUF };
    corrida = { results: recomputeResultsForLegacy(input, motor.uf, motor.mediana as never, new Date(motor.asOf)), input };
  }
  const dirMis = u?.direccion ? [u.direccion, u.numero].filter(Boolean).join(" ") : ficha.lectura?.calle ?? null;
  const lugar = lugarDe(dirMis, ficha.comuna ?? datos.comuna);
  const conCalle = !!calleDe(dirMis, ficha.comuna ?? datos.comuna);
  // EL MISMO MOTOR DE LA FICHA (motor-sim.ts): los datos fijos, al precio publicado.
  if (o.alMotor) o.alMotor(corrida && esMotorFijo(motor) ? motorDeMisDeptos({ input: corrida.input, results: corrida.results, motor, avisoId, lugar, pocosComparables: ficha.cifras.pocosComparables }) : null);
  return sellarVerificado({ ...deptoDeMisDeptos({
    avisoId, cifras: ficha.cifras, veredicto: (datos.veredicto ?? null) as Veredicto | null, score: datos.score ?? null,
    lugar, conCalle, loQueVe: ficha.lectura?.corta ?? [], motor: corrida, dormitorios: datos.dormitorios ?? null, m2: datos.m2 ?? null,
  }), cerca, comuna: comunaMis, siguiente, oferta });
}

/** H (rediseño 08-dic-2026): el metro y el sector del aviso, para «¿Dónde queda?» sin enlace. Un informe sin aviso (traído de afuera) no
 *  tiene punto: queda con la calle o la comuna. */
async function cercaDe(admin: SupabaseClient, avisoId: string | null) {
  return avisoId ? cercaDeAviso(admin, avisoId).catch(() => null) : null;
}

/** OFERTAR (parte 4): el rango de su oferta, la última ronda, tal como su página (solo leyendo; no lo calcula si no existe). */
async function rangoDelDepto(admin: SupabaseClient, userId: string, avisoId: string): Promise<OfertaDepto | null> {
  try {
    const { data } = await admin.from("inv_deptos").select("id").eq("user_id", userId).eq("aviso_id", avisoId).eq("estado", "elegido").maybeSingle();
    if (!data) return null;
    const of = await ultimaOferta(admin, (data as { id: string }).id);
    if (!of || !(of.recomendadoUF > 0)) return { tipo: "sin_rango" };
    return { tipo: "rango", recomendadoUF: Math.round(of.recomendadoUF), pisoUF: Math.round(of.pisoUF), altoUF: Math.round(of.altoUF), postura: of.postura, razones: of.razones, firmadaUF: of.firmadaAt && of.montoUF != null ? Math.round(of.montoUF) : null };
  } catch { return null; }
}
const ofertaSegura = (f: () => OfertaDepto): OfertaDepto | null => { try { return f(); } catch { return null; } };
/** «Hasta UF X sigue conviniendo», si el capítulo III lo dice. */
const limiteDe = (o: OfertaDepto | null): number | null => (o?.tipo === "informe" && o.caso === "comprar" ? o.uf : null);

/** «Lo que sigue» de su página, solo leyendo, en lo que Franco dice (sin botones ni cifras). */
async function siguienteFranco(admin: SupabaseClient, userId: string, avisoId: string): Promise<SiguienteFranco | null> {
  const r = await siguienteDelDepto(admin, userId, avisoId).catch(() => null);
  if (!r) return null;
  return { etapa: r.etapa, chip: r.s?.chip ?? null, titulo: r.s?.titulo ?? null, texto: r.s?.texto ?? null, noAvanzaMotivo: r.noAvanzaMotivo };
}

async function enMisDeptos(admin: SupabaseClient, userId: string, avisoId: string): Promise<boolean> {
  const { data } = await admin.from("inv_deptos").select("aviso_id").eq("user_id", userId).eq("aviso_id", avisoId).eq("estado", "elegido").limit(1);
  return (data ?? []).length > 0;
}
