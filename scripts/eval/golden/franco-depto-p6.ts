// ─────────────────────────────────────────────────────────────────────────────
// TIER FRANCO-DEPTO · §19 LA PASADA DE CLAUDE, §20 FRANCO TE LLEVA Y TE TRAE, §21 LOS TEXTOS DEL ENLACE (08-dic-2026, dos mensajes de
// Fabrizio sobre 3c171a3e). Corre dentro de franco-depto-catch-test.ts (el QUICK). Puro y estático: no escribe en la base ni llama al
// modelo. Cada bloque se verificó en rojo mutando la línea que vigila (el reporte de la rama dice cuál).
//  §19 · A1 la foto del informe contenida · A2 la comparación con uno sin abrir suma lo que muestra su tarjeta (con cuenta las cifras, sin
//        cuenta solo el veredicto) y su columna se titula con el metro · A3 la foto del carrusel a todo el ancho, la etiqueta dentro · A4 el
//        hilo baja hasta todo bloque que no es texto · A5 un solo botón principal en la comparación.
//  §20 · B6 «Elegir otro en el mapa» lleva la conversación del depto, vence a las 6 horas y el servidor solo la usa si es de quien
//        pregunta · B7 un depto, una conversación (el informe y Mis deptos, por aviso) · C9 cada lugar carga su hilo del servidor.
//  §21 · D los textos aprobados, el interruptor prendido, renta corta con fotos y revisión, y los informes de antes con su enlace.
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { GOLDEN_SEEDS, GOLDEN_UF, GOLDEN_ASOF } from "./seeds";
import { recomputeResultsForLegacy } from "../../../src/lib/analysis/recompute-results-for-legacy";
import { deptoDelInforme } from "../../../src/lib/franco-conversa/depto/depto-abierto";
import { motorDelInforme } from "../../../src/lib/franco-conversa/depto/motor-sim";
import { estadoInicial, type EstadoConversacion } from "../../../src/lib/franco-conversa/base/estado";
import { guardarTurno, lugarDeClave } from "../../../src/lib/franco-conversa/memoria/memoria-servidor";
import { AVISO_ANALIZAR } from "../../../src/lib/guia/aviso-analizar";
import { REGISTRO_COPY } from "../../../src/lib/explorar/abierto";
import { LECTURA_COPY } from "../../../src/lib/invierte-v2/lectura-franco";
import { COMPRAS_SIN_ENLACE, sinEnlaceDelInforme } from "../../../src/lib/guia/publicacion-portada";
import type { AnalisisInput, FullAnalysisResult } from "../../../src/lib/types";

const leer = (p: string) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");
const sinComentarios = (s: string) => s.replace(/\/\*[^]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
const regla = (css: string, sel: string) => css.match(new RegExp(`(^|\\n)${sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\{([^}]*)\\}`))?.[2] ?? null;

export async function runFrancoDeptoP6(F: (m: string) => void): Promise<void> {
  const AVISO = "11111111-2222-4333-8444-555555555555", ANALISIS = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee", OTRO = "99999999-8888-4777-8666-555555555555";
  const s0 = GOLDEN_SEEDS[0];
  const in0 = s0.input as AnalisisInput;
  const r0 = recomputeResultsForLegacy(in0, GOLDEN_UF, s0.mediana as never, GOLDEN_ASOF) as FullAnalysisResult;
  const args = { analisisId: ANALISIS, avisoId: AVISO, lugar: "Ñuñoa", conCalle: false, loQueVe: [], firmado: false, invertir: "/invierte/contacto" };
  const d0 = { ...deptoDelInforme({ ...args, results: r0, input: in0, veredicto: (r0.veredicto ?? "COMPRAR") as never }), comuna: "Ñuñoa" };
  const motor0 = motorDelInforme({ input: in0, results: r0, ufFrozen: GOLDEN_UF, medianaComuna: s0.mediana, asOf: GOLDEN_ASOF, args });
  const nuevo = (): EstadoConversacion => ({ ...estadoInicial({ cuenta: true }), deptosSaludados: [`aviso:${AVISO}`] });
  const barra = sinComentarios(leer("src/components/franco/BarraDepto.tsx"));
  const cssBarra = leer("src/components/franco/barra-depto.css");

  // ── §19 LA PASADA DE CLAUDE ──
  {
    // A1 · la foto del informe comprado: alto fijo y la imagen sin estirarse más allá de su tamaño (scale-down), en el informe de las dos rentas.
    //      En pantalla ancha la caja es de 3:2 (450 × 300), la proporción de las fotos de los avisos: con 640 px la foto de 3:2 quedaba al centro
    //      y las flechas y el contador, sobre el fondo, fuera de ella (revisión visual a 1366, 08-dic-2026).
    const css = leer("src/components/invierte-v2/invierte-v2.css");
    if (regla(css, ".fr-informe-fotos")?.trim() !== "height: 220px;" || !/\.fr-informe-fotos img \{ object-fit: scale-down; \}/.test(css) || !/@media \(min-width: 768px\) \{ \.fr-informe-fotos \{ height: 300px; max-width: 450px; \} \}/.test(css)) F("19 · A1 · la foto del informe no tiene alto máximo o se estira más allá de su tamaño");
    if (!/<FotosDepto avisoId=\{avisoId\} n=\{fotos\} clase="fr-informe-fotos" \/>/.test(sinComentarios(leer("src/components/franco/RevisionInforme.tsx")))) F("19 · A1 · el informe no usa la foto contenida");

    // ⚠ ACTA (tanda 0 del recorrido, 09-dic-2026): A2 (la tabla con un depto sin abrir, titulada con su metro y con las cifras del pin solo con
    // cuenta), la tarjeta de un Ajustar o un No conviene elegido en el mapa (`pinFueraDelUniverso`, que leía la evaluación de la noche) y A3
    // (la foto del carrusel) salen con la comparación contra un depto sin informe. La tabla queda solo entre dos informes (FRANCO-DEPTO §8.7)
    // y la foto de los parecidos la vigila §14.

    // A4 · al llegar un bloque que no es texto (carrusel, tabla, simulación, puertas), el hilo baja hasta dejarlo a la vista.
    const bnt = barra.match(/export const BLOQUES_NO_TEXTO = '([^']*)'/)?.[1] ?? "";
    for (const sel of ['[data-franco-sim="tarjeta"]', '[data-franco-cmp="tarjeta"]', '[data-franco-depto="parecidos"]']) if (!bnt.includes(sel)) F(`19 · A4 · el hilo no baja hasta ${sel}`);
    if (!/const t = Array\.from\(h\.querySelectorAll\(BLOQUES_NO_TEXTO\)\)\.pop\(\);/.test(barra) || !/mo\?\.observe\(h, \{ childList: true \}\);/.test(barra) || !/bajar\(\);\s*\}\);/.test(barra)) F("19 · A4 · un bloque que llega después del texto no hace bajar el hilo");

    // A5 · un solo botón principal entre los enlaces: el primero de invertir, en negro; los demás, de borde. (Tanda 0: sin «Ver ese depto».)
    if (!/className=\{i === 0 && e\.tipo === "invertir" \? "fd-enlace fd-enlace-principal" : "fd-enlace"\}/.test(barra) || /conVerEse/.test(barra)) F("19 · A5 · los enlaces de la barra tienen más de un botón principal");
  }

  // ── §20 UNA CONVERSACIÓN POR LUGAR ──
  // ⚠ ACTA (tanda 0 del recorrido, 09-dic-2026): «Franco te lleva y te trae» (B6: el enlace al mapa con la conversación y la hora, el mapa
  // que la abre seis horas, la frase «Elige uno…» y «Volver al de X») sale con el modo de elegir en el mapa. Queda lo que no dependía de él:
  // las conversaciones son de quien pregunta, un depto guarda en la suya, la barra se aparta de la tarjeta del pin y cada lugar carga su hilo.
  {
    // El servidor: la clave elige entre las conversaciones de quien pregunta (filtro por cuenta o dispositivo); si no es suya, el mapa.
    const ruta = sinComentarios(leer("src/app/api/asesoria/conversar/route.ts"));
    if (/lugarElegir|b\.conv\b/.test(ruta) || !/let lugar: Lugar = MAPA;/.test(ruta)) F("20 · el mapa todavía guarda en la conversación de un depto que mandó a elegir");
    const mem = sinComentarios(leer("src/lib/franco-conversa/memoria/memoria-servidor.ts"));
    const leerConv = mem.slice(mem.indexOf("export async function leerConversacion("), mem.indexOf("export async function leerUltimaDeQuien("));
    if (!/consulta = deQuien\(consulta, q\);/.test(leerConv) || !/c\.or\(`user_id\.eq\.\$\{q\.userId\},and\(user_id\.is\.null,dispositivo_hash\.eq\.\$\{q\.disp\}\)`\)/.test(mem) || !/c\.is\("user_id", null\)\.eq\("dispositivo_hash", q\.disp!\)/.test(mem)) F("20 · B6 · leer una conversación no filtra por la persona o el dispositivo (se podría abrir la de otro)");
    if (lugarDeClave(`aviso:${AVISO}`)?.origen !== "depto" || lugarDeClave("aviso:x") !== null || lugarDeClave(`otro:${AVISO}`) !== null) F("20 · B6 · lugarDeClave acepta una clave que no es de un depto");
    const conv = sinComentarios(leer("src/app/explorar/asesoria/conversacion.tsx"));
    const as = sinComentarios(leer("src/app/explorar/asesoria/asesoria.tsx"));

    // En el teléfono, con la tarjeta de un pin abierta la barra de Franco se aparta: tapaba su acción (revisión visual a 390).
    if (!/if \(!esPC && vista !== "chat"\) \{\s*if \(p\.tapado\) return <>\{pastillaFranco \|\| pastilla\}<\/>;/.test(as)) F("20 · en el teléfono la barra de Franco tapa la tarjeta del pin");
    if (!/tapado=\{!!tarjeta\}/.test(sinComentarios(leer("src/app/explorar/explorar-cliente.tsx")))) F("20 · el mapa no le avisa a Franco que hay una tarjeta abierta");

    // B7 · un depto, una conversación: el informe la abre por su aviso (como Mis deptos) y el servidor guarda en la clave del depto.
    const inf = sinComentarios(leer("src/app/analisis/[id]/informe-ltr.tsx"));
    if (!/lugar=\{avisoBarra \? `aviso:\$\{avisoBarra\}` : null\}/.test(inf)) F("20 · B7 · el informe no abre la conversación del aviso (la de Mis deptos)");
    if (!/if \(depto\.tipo === "abierto"\) lugar = lugarDeClave\(claveSaludo\(depto\)\) \?\? MAPA;/.test(ruta)) F("20 · B7 · el turno de un depto no se guarda en la conversación de ese depto");
    const rcs = sinComentarios(leer("src/lib/franco-conversa/depto/revision-compra-servidor.ts"));
    if (!/from\("guia_analisis"\)\.select\("aviso_id"\)\.eq\("user_id", x\.userId\)\.eq\("analysis_id", x\.analysisId\)/.test(rcs)) F("20 · B7 · el aviso de un informe no tiene el respaldo de guia_analisis");

    // C9 · cada lugar carga su hilo del servidor (el depto también, no solo la frase).
    if (!/fetch\(`\$\{RUTA_MEMORIA\}\?en=\$\{encodeURIComponent\(lugar \?\? "mapa"\)\}`/.test(conv)) F("20 · C9 · la pantalla no pide el hilo de su lugar al servidor");
    const get = sinComentarios(leer("src/app/api/asesoria/conversacion/route.ts"));
    if (!/leerConversacion\(admin, quien, lugar\)/.test(get) || !/const hilo = await leerHilo\(admin, conv\);/.test(get)) F("20 · C9 · el servidor no devuelve el hilo del lugar pedido");
  }

  // ── §20b DOS TURNOS SEGUIDOS NO SE PIERDEN (08-dic-2026, visto en la prueba de adoptar: el segundo turno leyó la conversación antes
  //    de que el primero terminara de guardarse, su n chocó y se perdió entero). Base falsa: el primer intento de escribir los turnos
  //    choca (23505) porque ya hay hasta el 2; el reintento tiene que escribir el 3 y el 4, y la cuenta de la conversación quedar en 4.
  {
    const escritos: number[][] = [];
    let intentos = 0, turnosFinal: number | null = null, pruebaFinal: unknown = null;
    const fila = { id: "c1", user_id: null, dispositivo_hash: "a".repeat(64), origen: "mapa", turnos: 2, turnos_modelo: 0, costo_usd: 0, estado: {}, actualizada_at: "2026-12-08T00:00:00Z" };
    const cadena = (tabla: string): Record<string, unknown> => {
      let filas: unknown[] = [];
      const q: Record<string, unknown> = {};
      for (const m of ["select", "eq", "is", "or", "in", "order", "limit"]) q[m] = () => q;
      q.insert = (x: { n: number }[]) => {
        if (tabla === "franco_turnos") { intentos++; if (intentos === 1) return Promise.resolve({ error: { code: "23505", message: "duplicada" } }); escritos.push(x.map((t) => t.n)); }
        return Promise.resolve({ error: null });
      };
      q.update = (x: { turnos?: number; es_prueba?: boolean }) => { if (tabla === "franco_conversaciones") { turnosFinal = x.turnos ?? null; pruebaFinal = x.es_prueba ?? null; } return q; };
      q.then = (ok: (v: unknown) => void) => {
        filas = tabla === "franco_turnos" ? [{ n: 2 }] : [fila];
        return Promise.resolve({ data: filas, error: null }).then(ok);
      };
      return q;
    };
    const admin = { from: (t: string) => cadena(t), rpc: () => Promise.resolve({ data: 0, error: null }) } as never;
    const conv = { id: "c1", turnos: 0, turnosModelo: 0, costoUSD: 0, estado: {}, at: "" } as never;
    await guardarTurno(admin, { conv, quien: { userId: null, disp: "a".repeat(64) }, sesion: null, esPrueba: true, datos: { ev: { tipo: "dice", texto: "hola" }, estado: estadoInicial(), salida: { mensajes: [{ tipo: "texto", texto: "Hola." }] }, costoUSD: 0 } as never });
    if (intentos !== 2 || escritos[0]?.[0] !== 3 || turnosFinal !== 2 + (escritos[0]?.length ?? 0)) F(`20b · dos turnos seguidos: el segundo se pierde o pisa al primero (intentos ${intentos}, escritos ${JSON.stringify(escritos)}, cuenta ${turnosFinal})`);
    if (pruebaFinal !== true) F("20b · la conversación que escribe una cuenta de prueba no queda marcada de prueba (la del dispositivo adoptada nace en false)");
  }

  // ── §21 LOS TEXTOS DEL ENLACE (aprobados por Fabrizio, 08-dic-2026, textuales) ──
  {
    const junto = (x: { antes: string; fuerte: string; despues: string }) => `${x.antes}${x.fuerte}${x.despues}`;
    // ⚠ ACTA 15-dic-2026 (paso 6 del recorrido, punto 5, decisión de Fabrizio): sin lenguaje interno. «lo que Franco notó en el depto»
    // pasa a «lo que revisamos en sus fotos y su publicación» (el pop-up) y «lo que se ve en sus fotos y su publicación» (la hoja de
    // registro); la sección, a «Lo que vimos en el depto». El resto de cada frase, tal como se aprobó el 08-dic-2026.
    // ⚠ ACTA 16-dic-2026 (ajustes de Fabrizio al paso 6, punto 1): el pop-up y la hoja de registro dicen «lo que revisamos en su publicación», sin repetir «fotos».
    if (junto(AVISO_ANALIZAR.incluye) !== "Al abrirlo ves sus fotos, cuánto te queda al mes, cuánto rinde y lo que revisamos en su publicación.") F("21 · el aviso antes de analizar (renta larga) no es el aprobado");
    if (junto(AVISO_ANALIZAR.incluyeCorta) !== "Si da, ves sus fotos, cuánto te queda al mes, cuánto rinde y lo que revisamos en su publicación; si no da, no gastas.") F("21 · el aviso de renta corta no es el aprobado");
    if (junto(AVISO_ANALIZAR.incluyeCortaComprando) !== "Si da, ves sus fotos, cuánto te queda al mes, cuánto rinde y lo que revisamos en su publicación; si no da, no usas un crédito.") F("21 · el aviso de renta corta comprando no es el aprobado");
    if (junto(REGISTRO_COPY.cuerpoDepto) !== "Crea tu cuenta y revisa por qué es una buena inversión: sus fotos, cuánto te queda al mes y lo que revisamos en su publicación.") F("21 · el mapa sin cuenta y la hoja de registro no dicen el texto aprobado");
    if (LECTURA_COPY.rotuloDepto !== "Lo que vimos en el depto" || (sinComentarios(leer("src/components/invierte-v2/LoQueVeFrancoDepto.tsx")).match(/L\.rotuloDepto/g) ?? []).length !== 2) F("21 · la sección no se titula «Lo que vimos en el depto» en el informe y en Mis deptos");
    const pl = sinComentarios(leer("src/lib/franco-conversa/base/plantillas.ts"));
    const ESTADO = "El estado lo veo cuando inviertes con Franco: reviso todas sus fotos y lo que dice quien lo vende, y te digo qué mirar en la visita.";
    if (pl.split(ESTADO).length !== 3 || /leo la publicación completa/.test(pl)) F("21 · las plantillas del estado no dicen el texto aprobado");
    // El interruptor, prendido; y lo de antes conserva su enlace (sin la marca, el informe lo trae).
    if (COMPRAS_SIN_ENLACE !== true) F("21 · las compras nuevas todavía salen con el enlace (COMPRAS_SIN_ENLACE apagado)");
    if (sinEnlaceDelInforme({ origenAviso: { avisoId: AVISO } }) || !sinEnlaceDelInforme({ origenAviso: { avisoId: AVISO, sinEnlace: true } })) F("21 · un informe comprado antes pierde su enlace (o uno nuevo lo conserva)");
    // Renta corta: la compra sale sin enlace y con la revisión del depto, y su informe muestra las fotos y la revisión a quien lo compró.
    const str = sinComentarios(leer("src/app/api/semanal/analizar-str/route.ts"));
    if (!/if \(COMPRAS_SIN_ENLACE\) \(body\.origenAviso as \{ sinEnlace\?: boolean \}\)\.sinEnlace = true;/.test(str)) F("21 · la compra de renta corta no lleva la marca sin enlace");
    if (!/waitUntil\(revisarAlComprar\(admin, \{ avisoId, userId: user\.id \}\)\.catch\(\(\) => "error"\)\);/.test(str)) F("21 · la compra de renta corta no pide la revisión del depto");
    const istr = sinComentarios(leer("src/app/analisis/renta-corta/[id]/informe-str.tsx"));
    if (!/await revisionDelInforme\(createServiceClient\(\), \{ avisoId: avisoStr, analysisId: data\.id, userId: user\.id, renta: "corta" \}\)/.test(istr) || !/const revision = isOwner && user && avisoStr/.test(istr)) F("21 · el informe de renta corta no muestra las fotos y la revisión a quien lo compró");
    if (!/\{revision && <RevisionInforme avisoId=\{revision\.avisoId\} fotos=\{revision\.fotos\} lectura=\{revision\.lectura\} \/>\}/.test(sinComentarios(leer("src/app/analisis/renta-corta/[id]/results-client.tsx")))) F("21 · el informe de renta corta no dibuja la revisión");
    const rcs = sinComentarios(leer("src/lib/franco-conversa/depto/revision-compra-servidor.ts"));
    if (!/const tabla = p\.renta === "corta" \? "semanal_str_analisis" : "guia_analisis";/.test(rcs)) F("21 · la revisión de un informe de renta corta no la busca en su compra");
    const compro = rcs.slice(rcs.indexOf("export async function comproElInforme("), rcs.indexOf("export interface RevisionInforme"));
    if (!/from\("semanal_str_analisis"\)/.test(compro) || !/return !!data\?\.length \|\| !!str\?\.length;/.test(compro)) F("21 · quien compró en renta corta no ve las fotos del depto");
    const pend = rcs.slice(rcs.indexOf("export async function completarPendientes("), rcs.indexOf("export async function comproElInforme("));
    if (!/from\("semanal_str_analisis"\)/.test(pend)) F("21 · la mañana no completa las revisiones pendientes de renta corta");
  }
}
