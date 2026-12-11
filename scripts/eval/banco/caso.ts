// ─────────────────────────────────────────────────────────────────────────────
// EL FORMATO DE UN CASO Y EL JUEZ POR CÓDIGO (banco de preguntas, fase 0, 09-dic-2026).
// Un caso dice QUÉ tiene que pasar, no el texto exacto: la acción que toma Franco, las cifras que trae y de dónde, una sola respuesta,
// sin el guion intercalado, sin palabras internas y, si corresponde, el botón que ofrece. El juez es código: cero modelo.
// Las fallas graves (con una, no se entrega a Fabrizio): no entender un pedido claro, responder dos cosas a la vez, decir que no sabe
// cuando la respuesta está a la vista, responder otra pregunta, leer la pregunta al revés y mostrar una cifra que no coincide con la pantalla.
// ─────────────────────────────────────────────────────────────────────────────
import type { Ficha } from "../../../src/lib/franco-conversa/base/ficha";
import type { EstadoConversacion } from "../../../src/lib/franco-conversa/base/estado";
import type { PreguntaCmp } from "../../../src/lib/franco-conversa/base/comparar-mapa-charla";
import { arriendoDicho, quienGana, type DeptoCmpMapa } from "../../../src/lib/explorar/comparar-mapa";
import { AL_MODELO, type SalidaTurno } from "./turno";

export const GRAVES = ["no_entiende", "dos_cosas", "no_sabe_a_la_vista", "responde_otra", "al_reves", "cifra_distinta", "contradice", "mapa_vacio", "accion_incumplida", "sugerencia_incumplida"] as const;
export type Grave = (typeof GRAVES)[number];
export type Categoria = Grave | "guion_intercalado" | "botones_del_guion" | "boton_viejo" | "palabra_interna" | "falta_lo_esperado" | "sobra" | "boton";
export const NOMBRE_CATEGORIA: Record<Categoria, string> = {
  no_entiende: "No entiende un pedido claro",
  dos_cosas: "Responde dos cosas a la vez",
  no_sabe_a_la_vista: "No sabe, con la respuesta a la vista",
  responde_otra: "Responde otra pregunta",
  al_reves: "Lee la pregunta al revés",
  cifra_distinta: "Una cifra que no está en la pantalla",
  contradice: "Afirma algo que no calza con los datos o con otra respuesta",
  mapa_vacio: "El mapa queda en cero por el perfil sin decir el motivo",
  accion_incumplida: "Anuncia algo que la pantalla no puede hacer",
  sugerencia_incumplida: "Una sugerencia de Franco no hace lo que promete",
  guion_intercalado: "El guion se mete en la respuesta",
  botones_del_guion: "Quedan los botones del guion sin su pregunta",
  boton_viejo: "Quedan botones que no son de esta respuesta",
  palabra_interna: "Palabra interna",
  falta_lo_esperado: "Falta lo esperado",
  sobra: "Dice algo que no debe",
  boton: "Falta el botón",
};

/** Lo que tiene que hacer Franco con la frase. Una lista = cualquiera de esas vale. */
export type Accion =
  | "mapa"             // mueve o filtra el mapa (o dice que ahí no hay, con una alternativa)
  | "comparar_pedir"   // deja el mapa eligiendo deptos para comparar desde cero (o pide la cuenta)
  | "comparar_sumar"   // suma un depto a la comparación abierta: el mapa espera otro (tanda 2, punto 5)
  | "cmp"              // contesta sobre la comparación abierta, por código
  | "modelo"           // la pregunta va a la duda (el código no la sabe)
  | "dato"             // responde la pregunta del guion
  | "aclara"           // pregunta de cuál depto habla
  | `tema:${string}`   // la contesta el código con ese tema
  | "codigo"           // cualquier respuesta por código
  | "cualquiera";      // sin acción esperada: solo las reglas de siempre

/** `por`: cómo se dice la falla; `pide`: cómo se dice lo esperado en el listado (si falta, se arma desde `por`). */
/** `cuenta`: el chequeo vale solo con cuenta (true) o solo sin cuenta (false); sin él, en todas las corridas. */
export interface Chequeo { re: RegExp; cat?: Categoria; por?: string; pide?: string; cuenta?: boolean }
export interface Espera {
  accion: Accion | Accion[];
  /** Que el turno ofrezca al menos una sugerencia (el barrido del punto 2: sin sugerencias, el chequeo de que funcionan no prueba nada). */
  sugiere?: boolean;
  /** El lugar al que va el mapa. */
  lugar?: string;
  /** La pregunta de la comparación que tiene que reconocer. */
  cmp?: PreguntaCmp | PreguntaCmp[];
  /** La respuesta empieza con la frase de quién gana (la de la vista). */
  quienGana?: boolean;
  /** Lo que la respuesta tiene que decir (con su categoría si falta; por omisión, «falta lo esperado»). */
  si?: Chequeo[];
  /** Lo que la respuesta NO debe decir (por omisión, «sobra»). */
  no?: Chequeo[];
  /** Temas que no pueden contestar esta frase (si salen, «responde otra pregunta»). */
  temaNo?: string[];
  /** Un botón o una sugerencia que tiene que ofrecer. */
  boton?: RegExp;
  /** Un botón que tiene que ofrecer solo sin cuenta (crear la cuenta: tanda 3, punto C). */
  botonSinCuenta?: RegExp;
  /** Botones que NO pueden quedar (los de un depto anterior bajo otra respuesta, o «Seguir con las preguntas» tras «no te lo doy todavía»:
   *  tanda 3, puntos A2 y D). */
  sinBoton?: RegExp;
  /** Lo que tiene que llevar el modelo con la comparación abierta (lineasComparacion; tanda 3, el mayor riesgo). */
  alModelo?: Chequeo[];
  /** Un bloque que tiene que salir (la tarjeta del tope dice hasta cuánto le alcanza: tanda 4). */
  bloque?: string;
  /** Acciones de pantalla que NO pueden salir (tanda 4, A1: una pregunta por una comuna no activa la tarjeta de un depto). */
  sinAccion?: string[];
  /** Cada cifra de la respuesta, igual que la mostraría la comparación de sus 3 (tanda 3, punto D: MG-52/53). */
  cifrasComoCmp?: boolean;
  /** El comando «mostrar» que sale (tanda 6, el perfil es un lente): con grises (los que convienen y no le alcanzan), con el lente
   *  apagado (todos en color) o sin lugar (todo Santiago). */
  mostrar?: { grises?: boolean; todos?: boolean; sinLugar?: boolean };
  /** Después de la frase no queda lugar ni filtro (tanda 6: «limpia los filtros»). */
  limpio?: boolean;
  /** El mapa NO puede ir a este lugar (tanda 6, B2: una frase con contenido propio no acepta la oferta pendiente). */
  noVa?: string;
  /** LA TABLA DE DOS COMUNAS (tanda 8, lámina 18): el bloque «comparacion_mapa» con estas columnas y filas, la nota al pie (null = sin
   *  pie) y, si se pide, la celda destacada de una fila (-1 = ninguna). */
  tablaZonas?: { columnas: string[]; filas: string[]; nota: RegExp | null; mejor?: Record<string, number> };
  /** El mapa encuadra estas dos zonas (el comando «mostrar» con `zonas`; lámina 18a). */
  mapaZonas?: string[];
  /** La respuesta sigue sobre la comparación de comunas (true) o la cierra (false): `cmpZonas.turno` es el de esta respuesta o no. */
  zonasAbierta?: boolean;
  /** EL IDENTIFICADOR DE DEPTOS (F-48213): las columnas de la tabla de la comparación, en orden, cada una contra su patrón, y los avisos
   *  que compara. */
  columnasCon?: RegExp[];
  idsTabla?: string[];
  /** La pantalla recibe la orden de comparar estos avisos (el comando «comparar»). */
  comparaIds?: string[];
}
/** Una frase de antes: el texto solo (las reglas) o con la ficha que escribiría el lector. */
export type Antes = string | { texto: string; lee?: Partial<Ficha> };
export const textoAntes = (a: Antes): string => (typeof a === "string" ? a : a.texto);
export interface Caso {
  id: string;
  texto: string;
  /** De dónde sale: la prueba de Fabrizio, la pasada de Claude, franco_preguntas, franco_turnos, una variante o un caso nuevo. */
  fuente: "fabrizio-08dic" | "fabrizio-09dic" | "claude-09dic" | "franco_preguntas" | "franco_turnos" | "variante" | "nuevo" | "pedido-fabrizio" | "capa-con-gasto-t2" | "capa-con-gasto-t3" | "simulados-t4" | "iphone-10dic" | "iphone-11dic" | "iphone-12dic" | "texto-fabrizio" | "preview-claude-t4" | "simulados-t3b";
  variante_de?: string;
  /** Lo que escribe el lector simulado (la ficha que el lector real debería devolver; la capa con gasto mide si lo hace). */
  lee?: Partial<Ficha>;
  /** Frases que van antes, sin juzgar (el contexto de «¿y ese?»). */
  antes?: Antes[];
  espera: Espera;
  nota?: string;
}

export interface Falla { cat: Categoria; detalle: string }

// ── Familias de partes: para contar respuestas ──────────────────────────────
const GUION = new Set(["guion", "guion_corto", "retoma_guion", "retomar_corto", "intro_dos_datos", "intro_afinar", "tarjeta_guion", "pedir_renta", "pedir_pie", "pedir_edad", "pedir_deudas", "pedir_pie_otro", "pedir_deudas_monto", "pedir_tipo_renta", "aclarar_monto", "reencauce"]);
const MAPA = /^(mostrar|zona_|no_alcanza|acotar|pocos|retomar_alternativa|una_zona|fuera_|no_conozco_lugar|barrio|santiago_cual|pedir_estacion|cual_zona|filtro_|mapa_libre|vuelve_tres|toca_punto|elige_tu|nuevos_mostrados|sin_pie_nuevos|ofrecer_filtros|volver_mapa|seguir_mirando)/;
const ACLARA = new Set(["tres_cual", "cual_depto"]);
const OFERTA = new Set(["dos_puertas", "toca_ver", "hoja_cuenta", "cuenta_lista", "ofrecer_aviso"]);
export function familia(p: string): string {
  if (GUION.has(p)) return "guion";
  if (p.startsWith("acuse_") || p.startsWith("confirmar_")) return "acuse";
  if (MAPA.test(p)) return "mapa";
  if (ACLARA.has(p)) return "aclara";
  // Lo que se ofrece después de contestar (ver el depto, invertir con Franco): es el cierre de la misma respuesta, no otra.
  // «¿Te los muestro?» después de la tarjeta del tope (proponer_2/3, tanda 3b, MG-75) es el cierre de esa respuesta, no otra.
  if (OFERTA.has(p) || p.startsWith("puerta_") || p.startsWith("ofrece") || /^proponer_\d$/.test(p)) return "oferta";
  if (p === "duda") return "duda";
  // La línea de lo que Franco puede hacer (la primera vez que muestra un resultado) cierra la respuesta; no es otra (tanda 4).
  if (p === "capacidades") return "oferta";
  // La tarjeta del tope: con ella, cuántos le alcanzan donde mira es la misma respuesta (tanda 4, «¿hasta cuánto me alcanza?»).
  if (p.startsWith("tarjeta_")) return "tope";
  if (p.startsWith("tema_")) return p;
  // Las tres piezas de comparar dos comunas (tanda 8: la frase, la tabla y la conclusión) son UNA respuesta.
  if (p.startsWith("zonas_")) return "zonas";
  if (p.startsWith("tres") || p.startsWith("explica_") || p === "dividendo_tres" || p === "compara_tres" || p === "el_mas_barato" || p === "recomienda" || p === "sin_recomendado" || p === "depto_datos") return "deptos";
  return p;
}

/** El valor guardado del veredicto escrito en una respuesta (tanda 7, punto 7). */
export const VEREDICTO_GUARDADO = /\b(AJUSTA SUPUESTOS|BUSCAR OTRA|COMPRAR)\b/;
const INTERNAS = /\b(abiert[oa]s?|tarjetas?|publicaci[oó]n(es)?|ficha|plantilla|lector|universo)\b/i;
const miles = (n: number) => Math.round(Math.abs(n)).toLocaleString("es-CL");
const pct1 = (n: number) => (Math.round(n * 10) / 10).toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Las cifras que muestra la pantalla de la comparación (y las que se derivan de ella: el valor por metro). */
export function cifrasDePantalla(cols: readonly DeptoCmpMapa[], o: { pie: number; plazo: number }): Set<string> {
  const s = new Set<string>([`${o.pie} %`, `${o.plazo}`]);
  for (const c of cols) {
    s.add(`UF ${miles(c.precioUF)}`);
    if (c.convieneDesdeUF != null) s.add(`UF ${miles(c.convieneDesdeUF)}`);
    if (c.arriendo != null) s.add(`$${miles(arriendoDicho(c.arriendo))}`); // a miles, como lo dice la comparación (tanda 3)
    if (c.flujo != null) s.add(`$${miles(c.flujo)}`);
    if (c.rindePct != null) s.add(`${pct1(c.rindePct)} %`);
    if (c.m2 != null) {
      s.add(`${miles(c.m2)} m²`);
      s.add(`UF ${miles(c.precioUF / c.m2)}`);
      if (c.arriendo != null) s.add(`$${miles(Math.round(c.arriendo / c.m2 / 100) * 100)}`);
    }
    if (c.score != null) s.add(`${c.score}`);
  }
  return s;
}
/** Las cifras con unidad que dice un texto: «UF 3.201», «$603.000», «5,4 %», «30 m²». */
export function cifrasDe(t: string): string[] {
  const out: string[] = [];
  for (const m of Array.from(t.matchAll(/UF\s?(\d[\d.]*)/g))) out.push(`UF ${m[1].replace(/\.$/, "")}`);
  for (const m of Array.from(t.matchAll(/\$(\d[\d.]*)/g))) out.push(`$${m[1].replace(/\.$/, "")}`);
  for (const m of Array.from(t.matchAll(/(\d+(?:,\d+)?)\s?%/g))) out.push(`${m[1]} %`);
  for (const m of Array.from(t.matchAll(/(\d[\d.]*)\s?m²/g))) out.push(`${m[1]} m²`);
  return out;
}

/** Una frase que pregunta (con signo o con palabra de pregunta al comienzo). */
const ES_PREGUNTA_CASO = /\?|^\s*(?:y |pero |oye |ya )?(?:qu[eé]|cu[aá]l|cu[aá]les|c[oó]mo|cu[aá]nto|cu[aá]nta|d[oó]nde|por ?qu[eé]|se puede|puedo)\b/i;
const lista = <T>(x: T | T[]): T[] => (Array.isArray(x) ? x : [x]);

/** Juzga una salida contra lo esperado. `enGuion`: la situación tiene una pregunta del guion pendiente (puede volver al final, una vez).
 *  `cols`: con la comparación a la vista, las cifras contra las que se verifica. */
export function juzgar(c: Caso, s: SalidaTurno, o: { enGuion: boolean; opcionesGuion: string[]; antes: EstadoConversacion; cols?: readonly DeptoCmpMapa[]; pie?: number; plazo?: number; cuenta?: boolean; colsTres?: readonly DeptoCmpMapa[] }): Falla[] {
  const F: Falla[] = [];
  const texto = s.burbujas.join(" ");
  const sinModelo = texto.replace(AL_MODELO, "");
  const fams = s.partes.map(familia);
  const conTope = fams.includes("tope");
  // Tras un tema que contesta el código, «Toca uno para verlo…» o la pregunta corta que retoma son el paso (FRANCO-BASE §25 y P32: un
  // mensaje termina con un paso), no otra respuesta. Tras una duda, en cambio, la respuesta va sola (tanda 3).
  const conTema = s.partes.some((p) => p.startsWith("tema_"));
  if (conTema) fams.forEach((f, i) => { if (/^(elige_tu|retomar_corto|toca_punto)$/.test(s.partes[i])) fams[i] = "acuse"; });
  // ACTA (tanda 6b, 11-dic-2026): tras comparar dos zonas, «¿Cuál de las dos te muestro?» es el paso de la comparación (compararZonas lo
  // dice siempre, con un botón por zona), no otra respuesta. El banco no tenía un caso de comparar zonas con perfil hasta LF-43.
  if (s.partes.includes("compara_zonas")) fams.forEach((f, i) => { if (s.partes[i] === "cual_zona") fams[i] = "acuse"; });
  // ACTA (tanda 6, 10-dic-2026): tras la tarjeta del tope, la línea del mapa puede ser la de la zona vacía (en un lugar donde hoy no conviene
  // ninguno, el motivo no es el perfil: LF-30); es la misma actualización del mapa que «te alcanzan N», no otra respuesta.
  const respuestas = Array.from(new Set(fams.filter((f, i) => f !== "guion" && f !== "acuse" && f !== "oferta" && !(conTope && /^(mostrar_alcanzan|no_alcanza|zona_vacia|elige_tu|toca_punto)/.test(s.partes[i])))));
  // ¿Tomó la respuesta del guion? La pregunta pendiente cambió o el perfil sumó un dato.
  const clave = (pa: EstadoConversacion["preguntaAbierta"]) => (pa && "clave" in pa ? `${pa.tipo}:${String(pa.clave)}` : pa?.tipo ?? "");
  const avanzo = clave(o.antes.preguntaAbierta) !== clave(s.estado.preguntaAbierta) || Object.keys(s.estado.perfil).length > Object.keys(o.antes.perfil).length;
  const e = c.espera;

  // ── Universales ──
  if (!s.burbujas.length && !s.bloques.length) F.push({ cat: "no_entiende", detalle: "no responde nada" });
  // TODA PREGUNTA TERMINA CON UNA RESPUESTA ESCRITA EN EL CHAT (tanda 4, chequeo general): una tarjeta o una acción de pantalla no la contesta.
  else if (ES_PREGUNTA_CASO.test(c.texto) && !s.burbujas.length) F.push({ cat: "no_entiende", detalle: `una pregunta sin respuesta escrita (solo ${[...s.bloques, ...s.acciones].join(", ") || "nada"})` });
  // EL VEREDICTO CON EL NOMBRE DE LA PANTALLA (tanda 7, punto 7): comprar, ajustar o buscar otro, nunca el valor guardado.
  if (VEREDICTO_GUARDADO.test(s.burbujas.join(" "))) F.push({ cat: "palabra_interna", detalle: "dice el veredicto con el nombre guardado, no con el de la pantalla" });
  // La tarjeta del tope, una vez por turno (tanda 3b, punto 2: el simulado «preguntón» la vio dos veces seguidas en t12).
  if (s.bloques.filter((b) => b === "tarjeta").length > 1) F.push({ cat: "sobra", detalle: `la tarjeta del tope sale ${s.bloques.filter((b) => b === "tarjeta").length} veces en el mismo turno` });
  else if (s.via !== "comparar" && fams.length && fams.every((f) => f === "guion") && !avanzo) F.push({ cat: "no_entiende", detalle: "responde solo con la misma pregunta del guion" });
  if (respuestas.length > 1) F.push({ cat: "dos_cosas", detalle: `${respuestas.length} respuestas en un turno: ${s.partes.join(" + ")}` });
  // El guion: con la comparación, nunca; a mitad del guion, la respuesta va sola y la pregunta vuelve en el turno siguiente o con un solo
  // botón «Seguir con las preguntas» (vara estricta, decisión de Fabrizio del 09-dic-2026; reemplaza la regla D, que la retomaba al final).
  const iGuion = fams.map((f, i) => (f === "guion" ? i : -1)).filter((i) => i >= 0);
  if (!o.enGuion && iGuion.length) F.push({ cat: "guion_intercalado", detalle: `trae ${iGuion.map((i) => s.partes[i]).join(", ")}` });
  if (o.enGuion && iGuion.length && respuestas.length) F.push({ cat: "guion_intercalado", detalle: `la pregunta del guion vuelve en el mismo turno: ${s.partes.join(" + ")}` });
  if (o.opcionesGuion.length && !iGuion.length && s.opciones.length && s.opciones.join("|") === o.opcionesGuion.join("|") && respuestas.length) F.push({ cat: "botones_del_guion", detalle: `quedan «${s.opciones.join(" · ")}» sin la pregunta` });
  const interna = INTERNAS.exec(sinModelo);
  if (interna) F.push({ cat: "palabra_interna", detalle: `dice «${interna[0]}»` });
  // Las cifras de una respuesta sobre la comparación: las de la pantalla, las que se derivan de ella y las que dijo la persona.
  if (o.cols && s.via === "comparar") {
    const ok = cifrasDePantalla(o.cols, { pie: o.pie ?? 20, plazo: o.plazo ?? 30 });
    const dichas = new Set(Array.from(c.texto.matchAll(/\d[\d.,]*/g)).map((m) => m[0].replace(/[.,]/g, "")));
    const malas = cifrasDe(sinModelo).filter((x) => !ok.has(x) && !dichas.has(x.replace(/\D/g, "")));
    if (malas.length) F.push({ cat: "cifra_distinta", detalle: `${malas.join(", ")} no está en la pantalla` });
  }

  // Con la comparación a la vista, lo que va al modelo lleva sus cifras (decisión 4 de Fabrizio, 09-dic-2026).
  if (o.cols && s.via === "modelo" && !s.comparacionAlModelo) F.push({ cat: "no_sabe_a_la_vista", detalle: "va al modelo sin las cifras de la comparación" });

  // ── La acción ──
  const acc = lista(e.accion);
  const suma = s.r.acciones.some((a) => a.tipo === "comparar" && (a as { agregar?: boolean }).agregar === true);
  const hace: Record<string, boolean> = {
    mapa: s.via === "codigo" && fams.includes("mapa"),
    comparar_pedir: s.plan?.tipo === "pedir" && !suma,
    comparar_sumar: suma,
    cmp: s.via === "comparar" && s.plan?.tipo === "pregunta" && (!e.cmp || lista(e.cmp).includes(s.plan.q)),
    modelo: s.via === "modelo",
    dato: s.via === "codigo" && avanzo,
    aclara: fams.includes("aclara"),
    codigo: s.via === "codigo" || s.via === "comparar",
    cualquiera: true,
  };
  const cumple = acc.some((a) => (a.startsWith("tema:") ? s.partes.includes(a.slice(5)) : hace[a]));
  if (!cumple) {
    const temas = s.partes.filter((p) => p.startsWith("tema_"));
    const queHizo = s.via === "comparar" ? `contesta por la comparación (${s.partes.join("")})` : s.via === "modelo" ? "la manda al modelo" : s.partes.join(" + ") || "nada";
    let cat: Categoria = "no_entiende";
    if (acc.includes("cmp") && s.via === "modelo") cat = "no_sabe_a_la_vista";
    else if (temas.length || (acc.includes("cmp") && s.via === "comparar") || (acc.includes("modelo") && s.via !== "modelo" && respuestas.length)) cat = "responde_otra";
    F.push({ cat, detalle: `esperaba ${acc.join(" o ")}; ${queHizo}` });
  }
  if (e.lugar && hace.mapa && s.estado.mirando.lugar?.nombre !== e.lugar) F.push({ cat: "no_entiende", detalle: `el mapa va a ${s.estado.mirando.lugar?.nombre ?? "ningún lugar"}, no a ${e.lugar}` });
  for (const t of e.temaNo ?? []) if (s.partes.includes(t)) F.push({ cat: "responde_otra", detalle: `contesta con ${t}: «${sinModelo.slice(0, 90)}»` });
  if (e.quienGana && o.cols && !sinModelo.startsWith(quienGana(o.cols))) F.push({ cat: "falta_lo_esperado", detalle: "no empieza con la frase de quién gana" });
  const vale = (x: Chequeo) => x.cuenta == null || x.cuenta === !!o.cuenta;
  for (const x of e.si ?? []) if (vale(x) && !x.re.test(sinModelo)) F.push({ cat: x.cat ?? "falta_lo_esperado", detalle: x.por ?? `no dice ${x.re}` });
  for (const x of e.no ?? []) if (vale(x) && x.re.test(sinModelo)) F.push({ cat: x.cat ?? "sobra", detalle: x.por ?? `dice ${x.re}` });
  if (e.boton && ![...s.opciones, ...s.sugerencias].some((b) => e.boton!.test(b))) F.push({ cat: "boton", detalle: `no ofrece ${e.boton}` });
  if (e.botonSinCuenta && !o.cuenta && !s.opciones.some((b) => e.botonSinCuenta!.test(b))) F.push({ cat: "boton", detalle: `sin cuenta, no ofrece ${e.botonSinCuenta}` });
  if (e.bloque && !s.bloques.includes(e.bloque)) F.push({ cat: "falta_lo_esperado", detalle: `no muestra ${e.bloque}` });
  const prohibidas = (e.sinAccion ?? []).filter((a) => s.acciones.includes(a));
  if (prohibidas.length) F.push({ cat: "responde_otra", detalle: `hace ${prohibidas.join(", ")} (abre un depto) ante «${c.texto}»` });
  const viejos = e.sinBoton ? s.opciones.filter((b) => e.sinBoton!.test(b)) : [];
  if (viejos.length) F.push({ cat: "boton_viejo", detalle: `quedan «${viejos.join(" · ")}» bajo «${sinModelo.slice(0, 70) || "la respuesta del modelo"}»` });
  for (const x of e.alModelo ?? []) if (!x.re.test(s.comparacionAlModelo ?? "")) F.push({ cat: x.cat ?? "falta_lo_esperado", detalle: x.por ?? `el modelo no recibe ${x.re}` });
  // UNA RESPUESTA SIN BOTONES PROPIOS NO ARRASTRA LOS DEL TURNO ANTERIOR (tanda 8, punto B2, chequeo general): tras «¿qué perfil tengo
  // guardado?» seguían «Ver Macul» y «Ver Ñuñoa», y tras «Comparar», «Ver Santiago» y «Ver Providencia». Arrastrar es dejar los mismos
  // botones de antes bajo una respuesta que no los ofrece: la del modelo, la de pedir comparar o la que solo retoma lo de antes.
  const antesTxt = (o.antes.opciones ?? []).map((x) => x.texto);
  const mismos = s.opciones.length > 0 && s.opciones.length === antesTxt.length && s.opciones.every((b) => antesTxt.includes(b)) && !(s.opciones.length === 1 && /Seguir con las preguntas/.test(s.opciones[0]));
  if (mismos && (s.via === "modelo" || s.partes.includes("retomar_corto") || s.plan?.tipo === "pedir")) F.push({ cat: "boton_viejo", detalle: `arrastra los botones del turno anterior: «${s.opciones.join(" · ")}»` });
  // LA COMPARACIÓN DE DOS COMUNAS (tanda 8).
  if (e.tablaZonas) {
    const t = s.r.mensajes.find((m) => m.tipo === "comparacion_mapa") as Extract<SalidaTurno["r"]["mensajes"][number], { tipo: "comparacion_mapa" }> | undefined;
    if (!t) F.push({ cat: "falta_lo_esperado", detalle: "no muestra la tabla de las dos comunas" });
    else {
      if (t.columnas.join("|") !== e.tablaZonas.columnas.join("|")) F.push({ cat: "falta_lo_esperado", detalle: `la tabla tiene las columnas «${t.columnas.join(" · ")}», no «${e.tablaZonas.columnas.join(" · ")}»` });
      if (t.filas.map((f) => f.k).join("|") !== e.tablaZonas.filas.join("|")) F.push({ cat: "falta_lo_esperado", detalle: `la tabla tiene las filas «${t.filas.map((f) => f.k).join(" · ")}»` });
      if (e.tablaZonas.nota === null ? t.nota !== "" : !e.tablaZonas.nota.test(t.nota)) F.push({ cat: "falta_lo_esperado", detalle: `el pie dice «${t.nota}»` });
      for (const [k, m] of Object.entries(e.tablaZonas.mejor ?? {})) { const f = t.filas.find((x) => x.k === k); if (!f || f.mejor !== m) F.push({ cat: "falta_lo_esperado", detalle: `en «${k}» destaca la columna ${f?.mejor ?? "(sin fila)"}, no ${m}` }); }
    }
  }
  // EL IDENTIFICADOR DE DEPTOS: la tabla de la comparación lleva el lugar y el código de cada depto.
  if (e.columnasCon || e.idsTabla) {
    const t = s.r.mensajes.find((m) => m.tipo === "comparacion_mapa") as Extract<SalidaTurno["r"]["mensajes"][number], { tipo: "comparacion_mapa" }> | undefined;
    if (!t) F.push({ cat: "falta_lo_esperado", detalle: "no muestra la tabla de la comparación" });
    else {
      if (e.columnasCon && (t.columnas.length !== e.columnasCon.length || t.columnas.some((x, i) => !e.columnasCon![i].test(x)))) F.push({ cat: "falta_lo_esperado", detalle: `las columnas dicen «${t.columnas.join(" · ")}», no ${e.columnasCon.map(String).join(" · ")}` });
      if (e.idsTabla && t.ids.join("|") !== e.idsTabla.join("|")) F.push({ cat: "responde_otra", detalle: `compara ${t.ids.join(", ")}, no ${e.idsTabla.join(", ")}` });
    }
  }
  if (e.comparaIds) {
    const a = s.r.acciones.find((x) => x.tipo === "comparar") as { ids: string[] } | undefined;
    if (!a || a.ids.join("|") !== e.comparaIds.join("|")) F.push({ cat: "responde_otra", detalle: `no abre la comparación de ${e.comparaIds.join(" y ")} (${a ? a.ids.join(", ") || "elegir" : "sin orden de comparar"})` });
  }
  if (e.sugiere && !s.sugerencias.length) F.push({ cat: "falta_lo_esperado", detalle: "no ofrece ninguna sugerencia" });
  if (e.mapaZonas) {
    const m = s.r.acciones.find((a) => a.tipo === "mostrar") as (Extract<SalidaTurno["r"]["acciones"][number], { tipo: "mostrar" }> & { zonas?: Array<{ nombre: string }> }) | undefined;
    const z = (m?.zonas ?? []).map((x) => x.nombre).join("|");
    if (z !== e.mapaZonas.join("|")) F.push({ cat: "falta_lo_esperado", detalle: `el mapa no encuadra ${e.mapaZonas.join(" y ")} (${z || "sin zonas"})` });
  }
  if (e.zonasAbierta != null) {
    const abierta = (s.estado as { cmpZonas?: { turno: number } | null }).cmpZonas?.turno === s.estado.turno;
    if (abierta !== e.zonasAbierta) F.push({ cat: e.zonasAbierta ? "responde_otra" : "sobra", detalle: e.zonasAbierta ? "la respuesta no queda sobre la comparación de comunas" : "la comparación de comunas sigue abierta tras otro pedido" });
  }
  // EL MAPA NUNCA QUEDA EN CERO POR EL PERFIL SIN DECIR EL MOTIVO (tanda 6, chequeo general): un «mostrar» sin ninguno que le alcance y
  // sin los grises, con tope, deja el círculo vacío.
  type Mostrar = { tipo: "mostrar"; ids: string[]; grises?: string[]; todos?: boolean; convienen?: number; lugar: unknown };
  const mostrares = s.r.acciones.filter((a) => a.tipo === "mostrar") as unknown as Mostrar[];
  if (s.estado.tope && mostrares.some((m) => !m.ids.length && !(m.grises?.length) && !m.todos && (m.convienen == null || m.convienen > 0)) && !/llegas hasta UF/.test(sinModelo)) F.push({ cat: "mapa_vacio", detalle: "el mapa queda sin deptos y sin los que no le alcanzan, sin el motivo" });
  if (e.mostrar) {
    const m = mostrares[mostrares.length - 1];
    if (!m) F.push({ cat: "falta_lo_esperado", detalle: "no mueve el mapa" });
    else {
      if (e.mostrar.grises === true && !(m.grises?.length)) F.push({ cat: "falta_lo_esperado", detalle: "el mapa no muestra en gris los que convienen y no le alcanzan" });
      if (e.mostrar.grises === false && m.grises?.length) F.push({ cat: "sobra", detalle: `el mapa trae ${m.grises.length} en gris` });
      if (e.mostrar.todos === true && !m.todos) F.push({ cat: "no_entiende", detalle: "no apaga el lente del perfil (todos en color)" });
      if (e.mostrar.sinLugar === true && m.lugar) F.push({ cat: "no_entiende", detalle: "el mapa sigue en un lugar" });
    }
  }
  if (e.limpio && !s.r.acciones.some((x) => x.tipo === "limpiar")) F.push({ cat: "no_entiende", detalle: "no limpia los filtros del menú (falta el comando limpiar)" });
  if (e.limpio && (s.estado.mirando.lugar || Object.values(s.estado.mirando.filtro ?? {}).some((v) => v != null && !(Array.isArray(v) && !v.length)))) F.push({ cat: "no_entiende", detalle: `quedan ${s.estado.mirando.lugar ? `el lugar ${s.estado.mirando.lugar.nombre}` : ""} ${JSON.stringify(s.estado.mirando.filtro)}` });
  if (e.noVa && s.estado.mirando.lugar?.nombre === e.noVa) F.push({ cat: "al_reves", detalle: `toma la frase como un sí a la oferta y va a ${e.noVa}` });
  if (e.cifrasComoCmp && o.colsTres?.length) {
    const ok = cifrasDePantalla(o.colsTres, { pie: o.pie ?? 20, plazo: o.plazo ?? 30 });
    const malas = cifrasDe(sinModelo).filter((x) => !ok.has(x));
    if (malas.length) F.push({ cat: "cifra_distinta", detalle: `${malas.join(", ")} no es como lo muestra la comparación de esos 3` });
  }
  return F;
}
