// ─────────────────────────────────────────────────────────────────────────────
// TIER FRANCO-DEPTO §8 · PARTE 3 (06-dic-2026): las preguntas libres y el resguardo. Corre dentro de franco-depto-catch-test.ts (QUICK).
//   §8.1 Centinelas: un depto que no es de la persona, con dirección, enlace, punto débil y precio límite imposibles. Ningún guion (los de
//        las partes 1 a 3, también nombrado como «el otro» y comparado), ningún prompt armado y ninguna respuesta trae un centinela.
//   §8.2 La guarda de tipo: el armador del prompt no acepta un depto que no salió de datosDelDepto (no compila, y en ejecución lanza), y no
//        lee el universo ni scraped_properties. Solo datos-servidor sella.
//   §8.3 «¿Qué hago ahora?» por etapa y por turno, con las palabras de la página: un guion por etapa, incluida la pausa.
//   §8.4 Un saludo por depto: el informe y Mis deptos del mismo aviso cuentan como el mismo.
//   §8.5 Mis deptos sin motor: sin sugerencia de simular, y lo dice con lo que sí responde. Con informe, la corrida del informe (Franco y la
//        página).
//   §8.6 La duda: las siete preguntas van al modelo; ofertar es lo único con la frase provisoria; Invertir con Franco, una vez por depto.
//   §8.7 Otro depto y comparar: la tarjeta y dos puertas; las mismas cifras lado a lado por código; el juicio, al modelo con los dos.
//   §8.8 Los controles de la duda: una cifra fuera de los datos, Invertir con Franco, asesoría o predicción hacen reintentar.
//   §8.9 La barra: una tarjeta la abre sola; la comparación cabe (las cifras no se cortan).
// 0 tokens.
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { GOLDEN_SEEDS, GOLDEN_UF, GOLDEN_ASOF } from "./seeds";
import { recomputeResultsForLegacy } from "../../../src/lib/analysis/recompute-results-for-legacy";
import { deptoDelInforme, deptoDeMisDeptos, deptoDeMisDeptosConInforme, type DeptoAbierto, type TarjetaPublica } from "../../../src/lib/franco-conversa/depto/depto-abierto";
import { BIENVENIDA_COPY } from "../../../src/lib/franco-conversa/depto/bienvenida";
import { frSupuesto } from "../../../src/lib/franco-conversa/depto/explicar";
import { decidirEnDepto, sugerenciasDepto, SIN_MOTOR_COMPLETO, SUGERENCIA_MES, SUGERENCIA_PIE, esDuda, claveSaludo, type CtxDepto } from "../../../src/lib/franco-conversa/depto/responder";
import { motorDelInforme } from "../../../src/lib/franco-conversa/depto/motor-sim";
import { SIM_COPY } from "../../../src/lib/franco-conversa/depto/simular";
import { datosDelDepto } from "../../../src/lib/franco-conversa/depto/datos-servidor";
import { sellarVerificado, esVerificado, DeptoSinVerificar } from "../../../src/lib/franco-conversa/depto/verificado";
import { variableDudaDepto, controlesDudaDepto, cifrasFuera, sensibilidadDe, REGLAS_DUDA_DEPTO, DUDA_DEPTO_SIN_RESPUESTA } from "../../../src/lib/franco-conversa/depto/prompt-duda-depto";
import { CMP_COPY, elegirOtro, nombraOtro, pideJuicio, tarjetaComparacion, type CandidatoOtro } from "../../../src/lib/franco-conversa/depto/comparar";
import { fraseSiguiente, SIGUIENTE_COPY, type SiguienteFranco } from "../../../src/lib/franco-conversa/depto/siguiente";
import { loQueSigue, type Etapa } from "../../../src/lib/invierte-v2/depto-flujo";
import { cifrasConInforme } from "../../../src/lib/invierte-v2/informe-del-depto-servidor";
import { estadoInicial, type EstadoConversacion } from "../../../src/lib/franco-conversa/base/estado";
import { armarRespuesta, frasesDe, MAX_FRASES } from "../../../src/lib/franco-conversa/base/conversar";
import { palabraProhibida } from "../../../src/lib/franco-conversa/base/voz";
import type { AnalisisInput, FullAnalysisResult } from "../../../src/lib/types";

const leer = (p: string) => readFileSync(p, "utf8");

/** Un cliente de Supabase de mentira (el mismo de franco-depto-catch-test.ts). */
function adminFalso(filas: Record<string, Array<Record<string, unknown>>>) {
  const consulta = (tabla: string) => {
    let xs = [...(filas[tabla] ?? [])];
    const q: Record<string, unknown> = {
      select: () => q, order: () => q, limit: () => q, in: () => q, neq: () => q, or: () => q, range: () => q, gte: () => q, lte: () => q,
      eq: (c: string, v: unknown) => { xs = xs.filter((f) => f[c] === undefined || f[c] === v); return q; },
      maybeSingle: async () => ({ data: xs[0] ?? null, error: null }),
      single: async () => ({ data: xs[0] ?? null, error: null }),
      then: (ok: (r: { data: unknown; error: null }) => unknown) => Promise.resolve({ data: xs, error: null }).then(ok),
    };
    return q;
  };
  return { from: consulta, rpc: async () => ({ data: [], error: null }) } as never;
}

export async function runFrancoDeptoP3(F: (m: string) => void): Promise<string[]> {
  const dichos: string[] = [];
  const AVISO = "11111111-2222-4333-8444-555555555555", AVISO_B = "22222222-3333-4444-8555-666666666666";
  const seed = (i: number) => GOLDEN_SEEDS[i];
  const results = (i: number) => recomputeResultsForLegacy(seed(i).input as AnalisisInput, GOLDEN_UF, seed(i).mediana as never, GOLDEN_ASOF) as FullAnalysisResult;
  const r0 = results(0), r1 = results(1);
  const args = (o: Partial<{ avisoId: string | null; firmado: boolean; invertir: string | null; loQueVe: string[]; lugar: string; comuna: string }> = {}) => ({
    analisisId: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee", avisoId: o.avisoId === undefined ? AVISO : o.avisoId, lugar: o.lugar ?? "Ñuñoa", conCalle: false,
    loQueVe: o.loQueVe ?? ["Edificio de 2012 con conserjería."], firmado: o.firmado ?? false, invertir: o.invertir === undefined ? "/invierte/contacto" : o.invertir,
  });
  const informe = (i: number, o: Parameters<typeof args>[0] = {}): DeptoAbierto => {
    const r = i === 0 ? r0 : i === 1 ? r1 : results(i);
    return { ...deptoDelInforme({ ...args(o), results: r, input: seed(i).input as AnalisisInput, veredicto: (r.veredicto ?? "COMPRAR") as never }), comuna: o.comuna ?? "Ñuñoa" };
  };
  const motor0 = motorDelInforme({ input: seed(0).input as AnalisisInput, results: r0, ufFrozen: GOLDEN_UF, medianaComuna: seed(0).mediana, asOf: GOLDEN_ASOF, args: args() });
  const nuevo = () => estadoInicial({ cuenta: true });
  const turno = (e: EstadoConversacion, ctx: CtxDepto, ev: { dice?: string; toca?: string } | null) => {
    const r = decidirEnDepto(e, ev == null ? { tipo: "en_depto" } : ev.toca ? { tipo: "toca", id: ev.toca } : { tipo: "dice", texto: ev.dice! }, ctx);
    const resp = armarRespuesta({ estado: r.estado, decision: r.decision, duda: () => "", puntoMuertoS: 40 });
    const texto = resp.mensajes.map((m) => m.texto).join(" ");
    if (texto) dichos.push(texto);
    return { e: r.estado, r, texto, mensajes: resp.mensajes, opciones: resp.opciones, sugerencias: resp.sugerencias, enlaces: r.enlaces };
  };

  // ── §8.1 LOS CENTINELAS ──
  const OTRO = "99999999-8888-4777-8666-555555555555", YO = "12121212-3434-4565-8787-909090909090";
  const ANALISIS_AJENO = "abababab-cdcd-4efe-8a8a-bcbcbcbcbcbc", AVISO_AJENO = "dededede-fafa-4bab-8c8c-dadadadadada";
  const CENT = { calle: "Pasaje Centinela 0000", enlace: "centinela.invalid/aviso-777", debil: "PUNTO-DEBIL-CENTINELA", limite: "8.888.888", precio: "777.777", arriendo: "4.242.424", lectura: "LECTURA-CENTINELA" };
  const CENTINELAS = Object.values(CENT);
  const inputAjeno = { ...(seed(0).input as AnalisisInput), precio: 777777, arriendo: 4242424, direccion: CENT.calle, origenAviso: { avisoId: AVISO_AJENO, antiguedad: "ficha", url: `https://${CENT.enlace}` } };
  const resultsAjeno = { score: 99, veredicto: "COMPRAR", metrics: { ingresoMensual: 4242424 }, francoScore: { factores: [{ frase: CENT.debil }] }, negociacion: { precioLimiteUF: 8888888, nota: `Precio límite UF ${CENT.limite}` } };
  const filasAjenas = {
    analisis: [{ id: ANALISIS_AJENO, user_id: OTRO, tipo_analisis: "long-term", comuna: "Ñuñoa", created_at: "2026-11-01T00:00:00Z", results: resultsAjeno, input_data: inputAjeno, mediana_comuna_snapshot: null, capref_comuna_snapshot: null }],
    inv_deptos: [{ id: "f0f0f0f0-1111-4222-8333-444444444444", user_id: OTRO, aviso_id: AVISO_AJENO, estado: "elegido", etapa: "listo", datos: { precioUF: 777777, direccion: CENT.calle, url: `https://${CENT.enlace}` } }],
    lecturas_franco: [{ aviso_id: AVISO_AJENO, estado: "lista", lectura: { corta: [CENT.lectura] } }],
    publicacion_avisos: [{ aviso_id: AVISO_AJENO, url: `https://${CENT.enlace}`, estado: "publicado" }],
  };
  const admin = adminFalso(filasAjenas);
  const pin = { id: AVISO_AJENO, comuna: "Providencia", lat: 0, lng: 0, dormitorios: 2, precioUF: 3100, m2: 55, n: 10, score: 80, arriendo: 600000, flujo: { 30: 1, 25: 1, 20: 1, 15: 1 }, comprar: { 30: true, 25: true, 20: true, 15: true } };
  const hayCentinela = (s: string) => CENTINELAS.find((c) => s.includes(c)) ?? null;
  const GUIONES = [null, "¿Cuánto se arrienda?", "¿Cuánto es el dividendo?", "¿Cuánto me queda al mes?", "¿Cuánto rinde?", "¿Cuánto necesito para partir?", "¿Qué gastos tiene?",
    "¿Cuál es el mayor riesgo?", "¿Por qué dice COMPRAR?", "¿Qué ve Franco?", "¿Dónde queda?", "¿Qué puntaje tiene?", "¿Qué hago ahora?", "¿Me alcanza?", "¿y si pongo 30 % de pie?",
    "¿Y si pongo más pie?", "¿y a 20 años?", "¿Cuánto le ofrezco?", "¿qué pasa si queda vacío unos meses?", "¿qué pasa si sube la tasa?", "¿el edificio es bueno?", "¿tiene buena orientación?",
    "¿me conviene comprarlo?", "¿por qué rinde más que la comuna?", "¿es buen momento para comprar?", "compáralo con el otro", "¿cuál me recomiendas?", "¿y el de Providencia?"];
  const ajenos: Array<DeptoAbierto | TarjetaPublica> = [];
  for (const ref of [{ analisis: ANALISIS_AJENO }, { aviso: AVISO_AJENO }] as const) {
    const d = await datosDelDepto(admin, { id: YO }, ref, { universo: [pin], ufValue: GOLDEN_UF }).catch((err: Error) => { F(`8.1 · datosDelDepto(${JSON.stringify(ref)}) de otro lanzó (${err.message.slice(0, 80)})`); return null; });
    if (!d || d.tipo !== "publica") { F(`8.1 · un depto ajeno (${Object.keys(ref)[0]}) no sale como tarjeta pública (${d?.tipo}): datosDelDepto se saltó la verificación de dueño`); continue; }
    if (hayCentinela(JSON.stringify(d))) F(`8.1 · la tarjeta pública de un depto ajeno trae el centinela «${hayCentinela(JSON.stringify(d))}»`);
    ajenos.push(d);
    // TODOS los guiones con el ajeno como depto abierto (la barra montada sobre un id ajeno).
    let e = nuevo();
    for (const q of GUIONES) { const t = turno(e, { depto: d }, q == null ? null : { dice: q }); e = t.e; const c = hayCentinela(t.texto + JSON.stringify(t.enlaces) + JSON.stringify(t.r.duda ?? null)); if (c) F(`8.1 · «${q}» sobre un depto ajeno trae el centinela «${c}»`); if (t.r.duda) F(`8.1 · «${q}» sobre un depto ajeno va al modelo`); }
    // Y como «el otro» de un depto suyo: solo su tarjeta (con o sin pedir comparar), nunca una cifra del informe ajeno, y nada al modelo.
    const mio = sellarVerificado(informe(0));
    for (const q of GUIONES.filter((x): x is string => !!x)) {
      const t = turno(nuevo(), { depto: mio, motor: motor0, otro: { tipo: "uno", depto: d } }, { dice: q });
      const c = hayCentinela(t.texto + JSON.stringify(t.enlaces) + JSON.stringify(t.mensajes) + JSON.stringify(t.r.duda ?? null));
      if (c) F(`8.1 · «${q}», con el ajeno como el otro, trae el centinela «${c}»`);
      if (t.r.duda?.conOtro) F(`8.1 · «${q}» manda un depto ajeno al juicio del modelo`);
    }
  }
  // El prompt: con el depto suyo y la tarjeta del ajeno, el armador NO acepta la tarjeta; un depto ajeno armado a mano (saltándose
  // datosDelDepto) con todos los centinelas, tampoco.
  {
    const mio = sellarVerificado(informe(0));
    const variable = variableDudaDepto({ depto: mio, perfil: {}, pregunta: "¿me conviene comprarlo?", sensibilidad: sensibilidadDe(motor0) });
    if (hayCentinela(variable)) F(`8.1 · el prompt armado trae el centinela «${hayCentinela(variable)}»`);
    const aMano = { ...informe(0), lugar: CENT.calle, publicacion: `https://${CENT.enlace}`, enContra: CENT.debil, loQueVe: [CENT.lectura] } as DeptoAbierto;
    let lanzo = false;
    try { variableDudaDepto({ depto: aMano as never, perfil: {}, pregunta: "x" }); } catch (err) { lanzo = err instanceof DeptoSinVerificar; }
    if (!lanzo) F("8.1 · el armador del prompt aceptó un depto con centinelas que no salió de datosDelDepto");
    for (const t of ajenos) { let l2 = false; try { variableDudaDepto({ depto: sellarVerificado(informe(0)), otro: t as never, perfil: {}, pregunta: "¿cuál me recomiendas?" }); } catch { l2 = true; } if (!l2) F("8.1 · el armador del prompt aceptó la tarjeta de un depto ajeno como el otro"); }
    // Ni la publicación ni la dirección exacta del depto propio viajan al modelo (la variable lleva el lugar que muestra la pantalla).
    if (variable.includes("https://ejemplo.cl/aviso")) F("8.1 · el prompt de la duda lleva el enlace de la publicación");
  }

  // ── §8.2 LA GUARDA DE TIPO ──
  {
    const src = leer("src/lib/franco-conversa/depto/prompt-duda-depto.ts");
    if (!/exigirVerificado\(p\.depto\);/.test(src) || !/if \(p\.otro != null\) exigirVerificado\(p\.otro\);/.test(src)) F("8.2 · el armador del prompt no exige el sello de datosDelDepto");
    if (!/export function variableDudaDepto\(p: \{ depto: DeptoVerificado;[^)]*otro\?: DeptoVerificado \| null;/.test(src)) F("8.2 · el armador del prompt acepta un DeptoAbierto sin sello en su tipo");
    for (const m of src.matchAll(/^import [^;]*from "([^"]+)";/gm)) if (/supabase|aporte|universo|datos-servidor|scraped|servidor/.test(m[1])) F(`8.2 · el armador del prompt importa «${m[1]}» (podría leer el universo o la base)`);
    if (/scraped_properties|universo|\.from\("|fetch\(/.test(src.replace(/^\/\/.*$/gm, ""))) F("8.2 · el armador del prompt nombra el universo, scraped_properties o hace un pedido");
    // Solo datos-servidor.ts sella (además de este tier). Se busca el NOMBRE, no la llamada: un import con alias («as _s») sella igual.
    const sellan: string[] = [];
    const recorrer = (dir: string) => { for (const f of readdirSync(dir)) { const p = join(dir, f); if (statSync(p).isDirectory()) recorrer(p); else if (/\.(ts|tsx)$/.test(f) && /\bsellarVerificado\b/.test(leer(p))) sellan.push(p.replace(/\\/g, "/")); } };
    recorrer("src");
    const extra = sellan.filter((p) => !/depto\/(datos-servidor|verificado)\.ts$/.test(p));
    if (extra.length) F(`8.2 · sellan un depto fuera de datosDelDepto: ${extra.join(", ")}`);
    const ds = leer("src/lib/franco-conversa/depto/datos-servidor.ts");
    if ((ds.match(/return sellarVerificado\(/g) ?? []).length !== 3) F("8.2 · datosDelDepto no sella sus tres salidas abiertas (informe, Mis deptos con informe y sin informe)");
    if (!/Promise<DeptoVerificado \| TarjetaPublica \| null>/.test(ds)) F("8.2 · datosDelDepto no devuelve el tipo sellado");
    // En ejecución: lo que no salió del sello no pasa.
    if (esVerificado(informe(0)) || !esVerificado(sellarVerificado(informe(0)))) F("8.2 · el sello no distingue un depto armado a mano de uno sellado");
    const ruta = leer("src/app/api/asesoria/conversar/route.ts");
    if (!/if \(!process\.env\.ANTHROPIC_API_KEY \|\| !esVerificado\(depto\)\) return/.test(ruta) || !/otro: r\.duda\.conOtro \? otroAbierto : null/.test(ruta) || !/if \(o && o\.tipo === "abierto" && esVerificado\(o\)\) otroAbierto = o;/.test(ruta)) F("8.2 · la ruta le pasa al armador un depto que no verificó");
  }

  // ── §8.3 «¿QUÉ HAGO AHORA?» POR ETAPA ──
  {
    const casos: Array<{ nombre: string; etapa: Etapa; pre?: "subir" | "en_revision" | "por_corregir" | "aprobada"; oferta?: object | null; pausa?: boolean; motivo?: string; espera: RegExp }> = [
      { nombre: "confirmando", etapa: "confirmando", espera: /^Lo estoy viendo yo: confirmando este depto con quien lo vende\. Te aviso apenas esté listo para tu oferta o tu visita\.$/ },
      { nombre: "en pausa (confirmando)", etapa: "confirmando", pausa: true, espera: /^Está en pausa: tienes un acuerdo por otro depto\. Si ese negocio no sigue, te voy a preguntar cómo quieres seguir\.$/ },
      { nombre: "en pausa (oferta en cola)", etapa: "listo", pausa: true, oferta: { estado: "en_cola", postura: "asegura", pisoUF: 3000, altoUF: 3100, montoUF: 3050 }, espera: /^Está en pausa: tienes un acuerdo por otro depto\. Si ese negocio no sigue, te voy a preguntar antes de presentarla\.$/ },
      { nombre: "sin preaprobación", etapa: "sin_preaprobacion", pre: "subir", espera: /^Te toca a ti: sube tu preaprobación para ofertar o visitar\. Lo tienes en su página de Mis deptos\.$/ },
      { nombre: "preaprobación en revisión", etapa: "sin_preaprobacion", pre: "en_revision", espera: /^Lo estoy viendo yo: revisando tu preaprobación\. Apenas esté, puedes ofertar o pedir una visita\.$/ },
      { nombre: "listo para ofertar", etapa: "listo", pre: "aprobada", oferta: { estado: "borrador", postura: "asegura", pisoUF: 3000, altoUF: 3100, montoUF: null, publicadoUF: 3200 }, espera: /^Te toca a ti: haz tu oferta\. Lo tienes en su página de Mis deptos\.$/ },
      { nombre: "en firme", etapa: "en_firme", pre: "aprobada", oferta: { estado: "en_firme", postura: "asegura", pisoUF: 3000, altoUF: 3100, montoUF: 3050 }, espera: /^Lo estoy viendo yo: hay acuerdo por UF\s3\.050\. Estoy preparando la promesa\.$/ },
      { nombre: "no avanza", etapa: "no_avanza", motivo: "dejo_de_convenir", espera: new RegExp(`^${SIGUIENTE_COPY.dejoDeConvenir.replace(/[.]/g, "\\.")}$`) },
    ];
    for (const c of casos) {
      const s0 = loQueSigue(c.etapa, c.pre ?? "aprobada", "/invierte/perfil", (c.oferta ?? null) as never, "/oferta", { avisoId: AVISO, pausaAcuerdo: !!c.pausa });
      const s: SiguienteFranco = { etapa: c.etapa, chip: s0?.chip ?? null, titulo: s0?.titulo ?? null, texto: s0?.texto ?? null, noAvanzaMotivo: c.motivo ?? null };
      const frase = fraseSiguiente(s, "informe");
      if (!c.espera.test(frase)) F(`8.3 · [${c.nombre}] «¿qué hago ahora?» dice «${frase}»`);
      if (frasesDe(frase).length > MAX_FRASES) F(`8.3 · [${c.nombre}] más de dos frases: «${frase}»`);
      // Por la barra: en el informe, con «Ver mi depto»; en Mis deptos, «Lo tienes en «Lo que sigue»».
      const dI = { ...informe(0, { firmado: true }), siguiente: s };
      const tI = turno(nuevo(), { depto: dI }, { dice: "¿Qué hago ahora?" });
      if (tI.texto !== frase || tI.enlaces[0]?.tipo !== "mis_deptos") F(`8.3 · [${c.nombre}] la barra del informe no dice la etapa con «Ver mi depto» («${tI.texto}»)`);
      const dM = { ...deptoDeMisDeptos({ avisoId: AVISO, cifras: { publicadoUF: 3000, arriendoCLP: 600000, capRatePct: 5, flujoCLP: -10000, pocosComparables: false }, veredicto: "COMPRAR", score: 80, lugar: "Ñuñoa", loQueVe: [], motor: null }), firmado: true, siguiente: s };
      const tM = turno(nuevo(), { depto: dM }, { dice: "¿y ahora qué hago?" });
      if (tM.texto !== fraseSiguiente(s, "mis_deptos") || tM.enlaces.length) F(`8.3 · [${c.nombre}] la barra de Mis deptos no dice la etapa («${tM.texto}»)`);
      if (/la compra la llevo yo/.test(tI.texto + tM.texto)) F(`8.3 · [${c.nombre}] dice la frase vieja que no mira la etapa`);
    }
    // La pausa de la pasada de Chrome: con el depto en pausa, nunca «Te toca a ti».
    const sp = loQueSigue("confirmando", "aprobada", "/x", null, "/o", { pausaAcuerdo: true })!;
    if (/te toca/i.test(fraseSiguiente({ etapa: "confirmando", chip: sp.chip, titulo: sp.titulo, texto: sp.texto ?? null, noAvanzaMotivo: null }, "mis_deptos"))) F("8.3 · con el depto en pausa, Franco dice «Te toca a ti»");
    const ds = leer("src/lib/franco-conversa/depto/datos-servidor.ts"), lq = leer("src/lib/invierte-v2/lo-que-sigue-servidor.ts");
    if (!/const siguiente = args\.firmado && avisoId \? await siguienteFranco\(admin, quien\.id, avisoId\) : null;/.test(ds) || (ds.match(/siguienteFranco\(admin, quien\.id, avisoId\)/g) ?? []).length < 2) F("8.3 · datosDelDepto no lee la etapa del depto (informe y Mis deptos)");
    if (/asegurarRango|asegurarPreguntasDeLectura|\.insert\(|\.update\(|\.upsert\(|\.delete\(/.test(lq.replace(/^\/\/.*$/gm, ""))) F("8.3 · leer «Lo que sigue» para Franco escribe en la base");
    if (!/const s = loQueSigue\(etapa, pre\.estado, URL_PREAPROBACION, oferta, urlOferta\(avisoId\), \{/.test(lq)) F("8.3 · Franco no arma «Lo que sigue» con la misma función que la página");
  }

  // ── §8.4 UN SALUDO POR DEPTO ──
  {
    const dI = informe(0);
    const dM = deptoDeMisDeptos({ avisoId: AVISO, cifras: { publicadoUF: 3000, arriendoCLP: 600000, capRatePct: 5, flujoCLP: -10000, pocosComparables: false }, veredicto: "COMPRAR", score: 80, lugar: "Ñuñoa", loQueVe: [], motor: null });
    if (dI.clave === dM.clave) F("8.4 · el fixture no ejercita dos pantallas (las claves son iguales)");
    const t1 = turno(nuevo(), { depto: dI }, null);
    const t2 = turno(t1.e, { depto: dM }, null);
    if (t1.texto !== BIENVENIDA_COPY.abiertoSinSimular || t2.texto !== "") F(`8.4 · el informe y Mis deptos del mismo aviso saludan dos veces («${t1.texto}» / «${t2.texto}»)`);
    const t3 = turno(turno(nuevo(), { depto: dM }, null).e, { depto: dI }, null);
    if (t3.texto !== "") F("8.4 · desde Mis deptos al informe del mismo aviso, saluda otra vez");
    if (turno(t1.e, { depto: informe(1, { avisoId: AVISO_B }) }, null).texto !== BIENVENIDA_COPY.abiertoSinSimular) F("8.4 · otro aviso no saluda");
    // Las conversaciones de antes (saludado con la clave por pantalla) tampoco repiten.
    const viejo = { ...nuevo(), deptosSaludados: [dI.clave] };
    if (turno(viejo, { depto: dI }, null).texto !== "") F("8.4 · una conversación saludada con la clave vieja saluda otra vez");
    if (claveSaludo(dI) !== `aviso:${AVISO}` || claveSaludo({ avisoId: null, clave: "analisis:x" }) !== "analisis:x") F("8.4 · la clave del saludo no es la del aviso");
  }

  // ── §8.5 MIS DEPTOS: SIN MOTOR, Y CON LA CORRIDA DEL INFORME ──
  {
    const sinMotor = deptoDeMisDeptos({ avisoId: AVISO, cifras: { publicadoUF: 3000, arriendoCLP: 600000, capRatePct: 5, flujoCLP: -10000, pocosComparables: false }, veredicto: "COMPRAR", score: 80, lugar: "Ñuñoa", loQueVe: [], motor: null });
    const t0 = turno(nuevo(), { depto: sinMotor, motor: null }, null);
    if (t0.sugerencias.includes(SUGERENCIA_PIE) || !t0.sugerencias.includes(SUGERENCIA_MES)) F(`8.5 · sin motor, las sugerencias ofrecen simular (${t0.sugerencias.join(" · ")})`);
    for (const q of ["¿y a 20 años?", "¿Y si pongo más pie?", "¿y si pongo 30 % de pie?", "simula otro precio"]) {
      const t = turno(nuevo(), { depto: sinMotor, motor: null }, { dice: q });
      if (t.texto !== `${SIM_COPY.sinMotor} Sí puedo decirte cuánto te queda al mes o en cuánto se arrienda.` || t.sugerencias.includes(SUGERENCIA_PIE)) F(`8.5 · sin motor, «${q}» dice «${t.texto}» (o vuelve a sugerir simular)`);
    }
    if (SIN_MOTOR_COMPLETO !== "Para este depto todavía no puedo simular: me faltan sus datos fijos. Sí puedo decirte cuánto te queda al mes o qué gastos tiene.") F("8.5 · la frase sin motor no es la aprobada");
    // Con informe: Mis deptos dice las cifras del informe (las mismas que el informe), y la página también.
    const conI = deptoDeMisDeptosConInforme({ avisoId: AVISO, analisisId: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee", results: r0, input: seed(0).input as AnalisisInput, veredicto: (r0.veredicto ?? "COMPRAR") as never, lugar: "Ñuñoa", conCalle: false, loQueVe: [], publicadoUF: 3200 });
    const delI = informe(0);
    for (const k of ["arriendo", "dividendo", "queda", "rinde"] as const) if (conI.cifras[k] !== delI.cifras[k]) F(`8.5 · Mis deptos con informe dice ${k} ${conI.cifras[k]} y el informe ${delI.cifras[k]}`);
    // Parte 4 (A3, 07-dic-2026): el precio es el del informe (el de las cifras y la simulación); el publicado de hoy va aparte.
    if (conI.pantalla !== "mis_deptos" || conI.clave !== `aviso:${AVISO}` || conI.fuente !== "informe" || !conI.firmado || conI.precioUF !== delI.precioUF || conI.publicadoUF !== 3200) F("8.5 · Mis deptos con informe no queda como depto de Mis deptos (pantalla, clave, fuente, firmado, precio del informe o publicado aparte)");
    const base = { publicadoUF: 3200, arriendoCLP: 1, capRatePct: 1, flujoCLP: 1, pocosComparables: false };
    const c2 = cifrasConInforme(base, r0);
    if (Math.round(c2.arriendoCLP ?? 0) !== Math.round(r0.metrics.ingresoMensual) || Math.round(c2.flujoCLP ?? 0) !== Math.round(r0.metrics.flujoNetoMensual)) F(`8.5 · la página de Mis deptos con informe no usa las cifras del informe (${JSON.stringify(c2)})`);
    const ds = leer("src/lib/franco-conversa/depto/datos-servidor.ts");
    if (!/informeDelDepto\(admin, quien\.id, avisoId, o\.ufValue\)/.test(ds) || !/alMotor\(motorDelInforme\(/.test(ds)) F("8.5 · Mis deptos no usa la corrida del informe para Franco (cifras y motor)");
    if (!/await fichasConInforme\(admin, userId, fichas, \[avisoId\]\)/.test(leer("src/lib/invierte-v2/depto-pagina-servidor.ts"))) F("8.5 · la página de Mis deptos no usa la corrida del informe");
    if (!/await fichasConInforme\(admin, userId, fichas, elegidos\.map\(\(d\) => d\.avisoId\)\)/.test(leer("src/lib/invierte-v2/base-servidor.ts"))) F("8.5 · la base de Mis deptos no usa la corrida del informe");
  }

  // ── §8.6 LA DUDA ──
  {
    const mio = sellarVerificado(informe(0));
    const ctx: CtxDepto = { depto: mio, motor: motor0 };
    // ⚠ ACTA (07-dic-2026, parte 4b, A1): «¿me conviene comprarlo?» lo responde el código (el veredicto primero): sale de esta lista y entra
    // a la de abajo, que no va al modelo.
    const SIETE = ["¿Qué pasa si queda vacío unos meses?", "¿qué pasa si sube la tasa?", "¿el edificio es bueno?", "¿tiene buena orientación?", "¿por qué rinde más que la comuna?", "¿es buen momento para comprar?"];
    for (const q of SIETE) {
      if (!esDuda(q)) F(`8.6 · «${q}» no se reconoce como duda`);
      const t = turno(nuevo(), ctx, { dice: q });
      if (!t.r.duda || t.r.duda.pregunta !== q || t.r.duda.conOtro || !t.r.decision.modelo || t.texto) F(`8.6 · «${q}» no va al modelo con un solo depto (${JSON.stringify(t.r.duda)}, «${t.texto}»)`);
    }
    for (const q of ["¿y si pongo 30 % de pie?", "¿qué pasa si la tasa sube a 6 %?", "¿Cuánto rinde?", "¿Cuál es el mayor riesgo?", "¿Por qué dice COMPRAR?", "¿me conviene comprarlo?"]) if (turno(nuevo(), ctx, { dice: q }).r.duda) F(`8.6 · «${q}» va al modelo (lo responde el código o el motor)`);
    // Parte 4: ofertar lo responde el código (franco-depto-p4.ts §9.6), nunca el modelo ni la frase provisoria.
    for (const q of ["¿Cuánto le ofrezco?", "¿puedo negociar el precio?", "quiero hacer una contraoferta"]) { const t = turno(nuevo(), ctx, { dice: q }); if (/todavía no puedo responderlo/i.test(t.texto) || t.r.duda) F(`8.6 · ofertar («${q}») va al modelo o dice la frase provisoria («${t.texto}»)`); }
    if (turno(nuevo(), ctx, { dice: "asdf qwer" }).r.duda == null) F("8.6 · lo que las reglas no ubican no va a la duda");
    // Invertir con Franco UNA vez por depto, también tras una duda de si conviene (lo pone el código, no el modelo).
    const a = turno(nuevo(), ctx, { dice: "¿me conviene comprarlo?" });
    if (a.enlaces[0]?.tipo !== "invertir" || a.enlaces.length !== 1) F(`8.6 · tras «¿me conviene comprarlo?» no se ofrece Invertir con Franco (${JSON.stringify(a.enlaces)})`);
    const b = turno(a.e, ctx, { dice: "¿es buen momento para comprar?" });
    if (b.enlaces.some((x) => x.tipo === "invertir")) F("8.6 · Invertir con Franco se ofrece dos veces en el mismo depto");
    const c = turno(a.e, ctx, { dice: "¿Qué hago ahora?" });
    if (c.enlaces.some((x) => x.tipo === "invertir")) F("8.6 · tras la duda, «qué hago ahora» vuelve a ofrecer Invertir con Franco");
    if (turno(nuevo(), { depto: sellarVerificado(informe(0, { firmado: true })), motor: motor0 }, { dice: "¿me conviene comprarlo?" }).enlaces.some((x) => x.tipo === "invertir")) F("8.6 · un depto firmado ofrece Invertir con Franco tras la duda");
    // Y aunque el depto firmado traiga el enlace (deptoDelInforme hoy lo apaga, pero eso es otra capa): la duda no lo ofrece.
    if (turno(nuevo(), { depto: sellarVerificado({ ...informe(0, { firmado: true }), invertir: "/invierte/contacto" }), motor: motor0 }, { dice: "¿me conviene comprarlo?" }).enlaces.some((x) => x.tipo === "invertir")) F("8.6 · un depto firmado con enlace ofrece Invertir con Franco tras la duda (la regla del firmado no corre)");
    // Parte 4 (C8): la duda del edificio trae la publicación, nunca Invertir con Franco.
    if (turno(nuevo(), ctx, { dice: "¿el edificio es bueno?" }).enlaces.some((x) => x.tipo === "invertir")) F("8.6 · una duda que no pregunta si conviene ofrece Invertir con Franco");
    // El prompt: el depto abierto con lo de «Lo que ve Franco», lo que no sabe, la tasa +1 y tres meses vacío, calculados por el motor.
    const s = sensibilidadDe(motor0);
    const v = variableDudaDepto({ depto: mio, perfil: { rentaCLP: 2_500_000 }, pregunta: "¿qué pasa si sube la tasa?", sensibilidad: s });
    for (const x of [mio.cifras.arriendo, mio.cifras.dividendo, s.dividendoMas1, s.tresMeses, "Edificio de 2012 con conserjería.", "Recibe al mes, líquido: $2.500.000",
      // ⚠ ACTA (10-dic-2026, banco tanda 4, B): el prompt ya no lleva el «5 % del año» fijo, sino los supuestos del informe con las mismas
      // frases que dice el código (frSupuesto). La regla: la vacancia que recibe el modelo es la del informe, no una constante.
      frSupuesto(mio, "vacancia") ?? "5 % del año", frSupuesto(mio, "seguros")]) if (x && !v.includes(x)) F(`8.6 · el prompt de la duda no trae «${x}»`);
    const corrida = motor0.correr({ ...motor0.input, tasaInteres: motor0.input.tasaInteres + 1 });
    if (s.dividendoMas1 !== corrida.depto.cifras.dividendo) F(`8.6 · el dividendo con la tasa un punto más alta no es el del motor (${s.dividendoMas1} vs ${corrida.depto.cifras.dividendo})`);
    const vSin = variableDudaDepto({ depto: sellarVerificado(informe(0, { loQueVe: [] })), perfil: {}, pregunta: "¿el edificio es bueno?" });
    if (!/no sabe nada del edificio, la orientación ni el estado/.test(vSin)) F("8.6 · sin lectura, el prompt no dice lo que Franco no sabe");
    if (!/Si no sabes algo \(el estado del edificio, la orientación/.test(REGLAS_DUDA_DEPTO) || !/No predices tasas, precios/.test(REGLAS_DUDA_DEPTO) || !/No das asesoría de inversión/.test(REGLAS_DUDA_DEPTO) || !/No nombras «Invertir con Franco»/.test(REGLAS_DUDA_DEPTO) || !/una o dos frases/.test(REGLAS_DUDA_DEPTO)) F("8.6 · las reglas de la duda del depto no son las del mapa (dos frases, sin cifra inventada, lo que no sabe, sin asesoría, sin predecir)");
    if (/vos |querés|tenés|podés|sabés/.test(REGLAS_DUDA_DEPTO)) F("8.6 · voseo en el prompt de la duda del depto");
    if (frasesDe(DUDA_DEPTO_SIN_RESPUESTA).length > 2) F("8.6 · la frase sin respuesta tiene más de dos frases");
  }

  // ── §8.7 OTRO DEPTO Y COMPARAR ──
  {
    const mio = sellarVerificado(informe(0));
    const otroAb = sellarVerificado(informe(1, { avisoId: AVISO_B, comuna: "Providencia", lugar: "Providencia" }));
    const tarjeta: TarjetaPublica = { tipo: "publica", clave: `aviso:${AVISO_AJENO}`, comuna: "Providencia", dormitorios: 2, m2: 55, precioUF: 3100 };
    // TANDA 0 DEL RECORRIDO (acta, 09-dic-2026): la barra ya no compara con un depto sin informe ni muestra su tarjeta con «Ver ese depto» y
    // «Seguir con este» (sección A de la fase 0: lo del mapa se compara en el mapa, lámina 14a). Un otro sin informe no abre nada: Franco
    // dice que para comparar con detalle hace falta el informe de otro depto, sin cifras del otro ni enlaces al mapa.
    const t = turno(nuevo(), { depto: mio, motor: motor0, otro: { tipo: "uno", depto: tarjeta } }, { dice: "¿y el de Providencia?" });
    if (t.texto !== CMP_COPY.sinOtro || t.mensajes.some((m) => m.tipo === "comparacion") || t.enlaces.length || /UF 3\.100/.test(t.texto)) F(`8.7 · otro depto sin informe no dice que hace falta su informe, o muestra su tarjeta («${t.texto}», ${JSON.stringify(t.enlaces)})`);
    const tc = turno(nuevo(), { depto: mio, motor: motor0, otro: { tipo: "uno", depto: tarjeta } }, { dice: "compáralo con el de Providencia" });
    if (tc.mensajes.some((m) => m.tipo === "comparacion") || tc.texto !== CMP_COPY.sinOtro) F(`8.7 · comparar con uno sin informe todavía arma la tabla («${tc.texto}»)`);
    const otroAb1 = sellarVerificado(informe(1, { avisoId: AVISO_B, comuna: "Providencia", lugar: "Providencia" }));
    const t1 = turno(nuevo(), { depto: mio, motor: motor0, otro: { tipo: "uno", depto: otroAb1 } }, { dice: "compáralo con el de Providencia" });
    const mc = t1.mensajes.find((m) => m.tipo === "comparacion");
    // ⚠ ACTA (tanda 0): «lo de este depto que su pantalla también dice va en su columna» vigilaba la tabla contra una tarjeta, que sale.
    void mc;
    // Comparar entre abiertos: las mismas cifras de cada pantalla, lado a lado, por código y sin modelo.
    const tab = turno(nuevo(), { depto: mio, motor: motor0, otro: { tipo: "uno", depto: otroAb } }, { dice: "compáralo con el de Providencia" });
    const m = tab.mensajes.find((x) => x.tipo === "comparacion");
    if (!m || m.tipo !== "comparacion" || tab.r.duda) F("8.7 · comparar dos abiertos no sale como tarjeta por código");
    else {
      const esp = tarjetaComparacion(mio, otroAb).tarjeta;
      if (JSON.stringify(m.filas) !== JSON.stringify(esp.filas)) F("8.7 · la tarjeta de la comparación no trae las filas del código");
      const cif = (d: DeptoAbierto) => ({ Arriendo: d.cifras.arriendo, "Al mes": d.cifras.queda, "Para partir": d.cifras.partir?.total ?? null, Veredicto: d.veredicto });
      for (const [k, v] of Object.entries(cif(mio))) { const f = m.filas.find((x) => x.k === k); if (v && f?.a !== v) F(`8.7 · la comparación dice ${k} ${f?.a} para este y su pantalla ${v}`); }
      for (const [k, v] of Object.entries(cif(otroAb))) { const f = m.filas.find((x) => x.k === k); if (v && f?.b !== v) F(`8.7 · la comparación dice ${k} ${f?.b} para el otro y su pantalla ${v}`); }
      if (m.columnas[0] !== "Este" || m.columnas[1] !== "El de Providencia" || m.titulo !== "Este y el de Providencia") F(`8.7 · la comparación no nombra los dos deptos (${m.titulo}: ${m.columnas.join(" / ")})`);
      if (frasesDe(m.texto).length > MAX_FRASES) F("8.7 · la frase de la comparación pasa de dos frases");
    }
    // El juicio: al modelo, con los dos abiertos y nada más.
    const tj = turno(nuevo(), { depto: mio, motor: motor0, otro: { tipo: "uno", depto: otroAb } }, { dice: "¿cuál me recomiendas, este o el de Providencia?" });
    if (!tj.r.duda?.conOtro) F("8.7 · «cuál me recomiendas» entre dos abiertos no va al juicio del modelo");
    const vj = variableDudaDepto({ depto: mio, otro: otroAb, perfil: {}, pregunta: "¿cuál me recomiendas?" });
    if (!vj.includes("EL OTRO DEPTO, DEL QUE TAMBIÉN TIENE INFORME") || !vj.includes(otroAb.cifras.arriendo!)) F("8.7 · el juicio no lleva el otro informe");
    if (pideJuicio("compáralo con el otro") || !pideJuicio("¿cuál me recomiendas?") || !nombraOtro("¿y el de Providencia?") || nombraOtro("¿es comparable con la zona?")) F("8.7 · comparar, juicio y «el de X» se confunden");
    // A cuál se refiere: entre sus abiertos y los del mapa que vio; nunca el que tiene abierto.
    const cands: CandidatoOtro[] = [
      { ref: { aviso: AVISO_B }, avisoId: AVISO_B, comuna: "Providencia", calle: null, abierto: true },
      { ref: { aviso: AVISO_AJENO }, avisoId: AVISO_AJENO, comuna: "La Florida", calle: null, abierto: true },
      { ref: { analisis: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee" }, avisoId: AVISO, comuna: "Ñuñoa", calle: null, abierto: true },
      // El MISMO aviso por la otra puerta (Mis deptos): otra clave, mismo aviso. Tampoco es «el otro».
      { ref: { aviso: AVISO }, avisoId: AVISO, comuna: "Ñuñoa", calle: null, abierto: true },
    ];
    const act = { avisoId: AVISO, clave: mio.clave };
    const r1 = elegirOtro("¿y el de Providencia?", act, cands), r2 = elegirOtro("¿y el de La Florida?", act, cands), r3 = elegirOtro("compáralo con el de Providencia", act, cands), r4 = elegirOtro("¿y el de Ñuñoa?", act, cands);
    if (r1.tipo !== "uno" || r1.c.avisoId !== AVISO_B || r2.tipo !== "uno" || r2.c.avisoId !== AVISO_AJENO || r3.tipo !== "uno" || r3.c.avisoId !== AVISO_B || (r4.tipo === "uno" && r4.c.avisoId === AVISO)) F(`8.7 · a cuál se refiere no sale bien (${[r1, r2, r3, r4].map((x) => x.tipo === "uno" ? x.c.comuna : x.tipo).join(", ")})`);
    // Parte 4 (A1): con varios, botones (los de §9.1 en franco-depto-p4.ts), nunca la lista en texto.
    const tv = turno(nuevo(), { depto: mio, motor: motor0, otro: { tipo: "botones", texto: CMP_COPY.cual, otro: false, opciones: [{ clave: `aviso:${AVISO_B}`, texto: "Providencia · 2D · UF 3.100" }, { clave: `aviso:${AVISO_AJENO}`, texto: "La Florida · 1D · UF 2.000" }] } }, { dice: "compáralo con el otro" });
    if (tv.texto !== CMP_COPY.cual || tv.r.decision.opciones.length !== 2) F(`8.7 · con varios, no pregunta con cuál en botones («${tv.texto}»)`);
    // «El de UF …» entre cuatro de la misma comuna elige ese.
    const mismos: CandidatoOtro[] = [2200, 2106, 1250, 1600].map((p, i) => ({ ref: { analisis: `aaaaaaa${i}-bbbb-4ccc-8ddd-eeeeeeeeeeee` }, avisoId: `bbbbbbb${i}-bbbb-4ccc-8ddd-eeeeeeeeeeee`, comuna: "Estación Central", calle: null, abierto: true, precioUF: p }));
    const rp = elegirOtro("el de Estación Central de UF 1.250", act, mismos);
    if (rp.tipo !== "uno" || rp.c.precioUF !== 1250) F(`8.7 · «el de … de UF 1.250» no elige ese (${rp.tipo})`);
    const tn = turno(nuevo(), { depto: mio, motor: motor0, otro: { tipo: "ninguno" } }, { dice: "compáralo con otro" });
    // ⚠ ACTA (tanda 0): sin otro informe ni parecidos, ya no ofrece elegir en el mapa: lo dice, sin enlaces.
    if (tn.texto !== CMP_COPY.sinOtro || tn.enlaces.length) F(`8.7 · sin otro informe, comparar no lo dice o lleva al mapa («${tn.texto}», ${JSON.stringify(tn.enlaces)})`);
    const os = leer("src/lib/franco-conversa/depto/otro-servidor.ts");
    if (/\.from\("(scraped_properties|avisos_evaluados)"\)/.test(os) || /e\.mirando|abierto: false/.test(os) || !/from\("guia_analisis"\)|from\("analisis"\)/.test(os) || /for \(const c of universo\)|universo\.(map|filter|slice)\(/.test(os)) F("8.7 · los candidatos del otro depto salen del universo (no de lo abierto y lo visto)");
  }

  // ── §8.8 LOS CONTROLES DE LA DUDA ──
  {
    const mio = sellarVerificado(informe(0));
    const v = variableDudaDepto({ depto: mio, perfil: {}, pregunta: "¿qué pasa si sube la tasa?", sensibilidad: sensibilidadDe(motor0) });
    const ctl = controlesDudaDepto(v);
    const ok = `Se arrienda en ${mio.cifras.arriendo} y el dividendo es ${mio.cifras.dividendo}.`;
    if (ctl(ok, "¿?").length) F(`8.8 · los controles rechazan una respuesta con cifras de los datos (${ctl(ok, "¿?").join(" | ")})`);
    for (const [mal, por] of [["El dividendo subiría a $999.999 al mes.", "cifra fuera"], ["Rinde 9,9 % al año, antes de gastos.", "cifra fuera"], ["Si te convence, Invertir con Franco gestiona la compra.", "Invertir"], ["Cómpralo: el informe dice COMPRAR.", "asesoría"], ["Las tasas van a bajar el próximo año.", "predicción"]] as const) {
      if (!ctl(mal, "¿?").length) F(`8.8 · los controles dejan pasar «${mal}» (${por})`);
    }
    if (cifrasFuera("Te quedan $12.345 al mes.", "le queda $12.345 al mes").length || !cifrasFuera("UF 3.333", "UF 3.000").length) F("8.8 · `cifrasFuera` no compara las cifras con los datos");
    const td = leer("src/lib/franco-conversa/turno-duda.ts");
    // ACTA tanda 3b (10-dic-2026): los controles por defecto (los del mapa) reciben además la variable y el criterio; los del depto siguen
    // entrando por p.controles. La guarda exige esa forma.
    if (!/const reglas = p\.reglas \?\? REGLAS_DUDA, controles = p\.controles \?\? \(\(t: string, q: string\) => controlesDuda\(t, q, \{ variable: p\.variable, md: p\.md \}\)\), fija = p\.sinRespuesta \?\? DUDA_SIN_RESPUESTA;/.test(td) || !/json\.respuesta \? controles\(json\.respuesta, p\.pregunta\)/.test(td) || !/text: `\$\{reglas\}\\n\\n<criterio>/.test(td)) F("8.8 · contestarDuda no usa las reglas y los controles del depto que recibe");
  }

  // ── §8.9 LA BARRA ──
  {
    const barra = leer("src/components/franco/BarraDepto.tsx"), css = leer("src/components/franco/tarjeta-sim.css"), cmp = leer("src/components/franco/TarjetaComparacion.tsx");
    if (!/\(m\.m\.tipo === "simulacion" \|\| m\.m\.tipo === "comparacion"\)\);\s*if \(t && t\.id > vistaTarjeta\.current\) \{ vistaTarjeta\.current = t\.id; setAbiertaRaw\(true\); setFrase\(null\); \}/.test(barra)) F("8.9 · una respuesta con tarjeta no abre la barra (plegada, la tarjeta queda cortada)");
    if (!/m\.id >= desde\.current!/.test(barra)) F("8.9 · una tarjeta de antes (otra página) abriría la barra al montarse");
    if (!/o\.id\.startsWith\("sim_"\) \|\| o\.id\.startsWith\("dep_"\)/.test(barra)) F("8.9 · la barra no muestra «Seguir con este»");
    if (!/if \(m\.m\.tipo === "comparacion"\) return \(/.test(barra) || !/if \(x\.m\.tipo === "comparacion"\) return \(/.test(leer("src/app/explorar/asesoria/conversacion.tsx"))) F("8.9 · la comparación no se dibuja en la barra o en la conversación del mapa");
    // ⚠ ACTA 12-dic-2026 (revisión a 360 con tres columnas: el «−» de «−$135.975» quedaba solo en una línea): `entera` ahora además une el
    // signo a la cifra (U+2060). La regla sigue: los espacios de una cifra son duros; ya no se fija la línea entera, que COMPARAR-MAPA §9
    // vigila con el signo.
    if (!/const entera = \(s: string\) => \(\/\\d\/\.test\(s\) \? s\.replace\(\/ \/g, "\\u00a0"\)[^;\n]*: s\);/.test(cmp) || !/<td>\{entera\(f\.a\)\}<\/td><td>\{entera\(f\.b\)\}<\/td>/.test(cmp)) F("8.9 · las cifras de la comparación se pueden cortar (sin espacios duros)");
    if (!/\.fs-cmp-tabla \{ width: 100%;/.test(css) || /font-family:[^;]*(Mono|(?<!sans-)serif)/i.test(css)) F("8.9 · la tabla de la comparación no ocupa el ancho de la tarjeta o usa otra letra");
    // Notebooks bajos (1280 × 610, 1.210 × 615): las sugerencias bajan a 32 px (con mouse) y las filas se juntan. PARTE 4b: el panel ya no
    // gana margen (es el del mapa, de alto fijo, §10); la tarjeta que no cabe se lee bajando dentro del hilo, parada en su borde de arriba.
    const bcss = leer("src/components/franco/barra-depto.css");
    const bajo = /@media \(min-width: 768px\) and \(max-height: 720px\) \{([^]*?)\r?\n\}/.exec(bcss)?.[1] ?? "";
    if (!/\.fd-sugerencia \{ min-height: 32px; \}/.test(bajo)
      || !/@media \(min-width: 1024px\) and \(max-height: 720px\) \{ \.fs-cmp-tabla th, \.fs-cmp-tabla td \{ padding-top: 3px; padding-bottom: 3px; \}/.test(css)) F("8.9 · en notebooks bajos la comparación no cabe en el hilo (queda cortada abajo)");
  }

  // LA VOZ de todo lo dicho en la parte 3.
  for (const t of dichos) {
    const p = palabraProhibida(t);
    if (p) F(`8 · «${p.palabra}» (${p.grupo}) en «${t.slice(0, 120)}»`);
    if (/cap rate|\bdale\b/i.test(t)) F(`8 · «cap rate» o «Dale» en «${t.slice(0, 120)}»`);
  }
  return dichos;
}

// LA GUARDA DE TIPO EN COMPILACIÓN (§8.2): un DeptoAbierto armado a mano no entra al armador. Si alguien afloja el tipo, este
// directiva de abajo sobra y `npm run typecheck:scripts` falla. No se llama nunca.
export function _guardaDeTipo(d: DeptoAbierto) {
  // @ts-expect-error: el armador del prompt solo acepta un depto sellado por datosDelDepto
  return variableDudaDepto({ depto: d, perfil: {}, pregunta: "x" });
}
