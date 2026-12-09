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
import { deptoDelInforme, type TarjetaPublica } from "../../../src/lib/franco-conversa/depto/depto-abierto";
import { motorDelInforme } from "../../../src/lib/franco-conversa/depto/motor-sim";
import { pinFueraDelUniverso } from "../../../src/lib/franco-conversa/depto/datos-servidor";
import { decidirEnDepto, type CtxDepto } from "../../../src/lib/franco-conversa/depto/responder";
import { estadoInicial, type EstadoConversacion } from "../../../src/lib/franco-conversa/base/estado";
import { armarRespuesta } from "../../../src/lib/franco-conversa/base/conversar";
import { CMP_COPY, hrefElegirEnMapa, leerComparar } from "../../../src/lib/franco-conversa/depto/comparar";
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

    // A2 · la comparación con uno sin abrir: la columna con su metro; con cuenta, arriendo, al mes, rinde y veredicto; sin cuenta, solo el veredicto.
    const t: TarjetaPublica = { tipo: "publica", clave: `aviso:${OTRO}`, comuna: "Providencia", dormitorios: 1, m2: 40, precioUF: 3001, metro: "Manuel Montt", veredicto: "COMPRAR" };
    const tabla = (x: TarjetaPublica) => {
      const ctx: CtxDepto = { depto: d0, motor: motor0, otro: { tipo: "uno", depto: { ...x, notaVer: "1 crédito", invertir: null } } };
      const r = decidirEnDepto(nuevo(), { tipo: "dice", texto: "compáralo con el de Providencia" }, ctx);
      const m = armarRespuesta({ estado: r.estado, decision: r.decision, duda: () => "", puntoMuertoS: 40 }).mensajes.find((y) => y.tipo === "comparacion") as { columnas?: string[]; filas?: { k: string; b: string }[] } | undefined;
      return { cols: m?.columnas ?? [], filas: m?.filas ?? [] };
    };
    const con = tabla({ ...t, cuenta: true, arriendo: 520_000, rindePct: 5.4, queda: 31_000 });
    const ks = con.filas.map((f) => f.k);
    if (con.cols[1] !== "Metro Manuel Montt" || con.cols.some((c) => /UF/.test(c))) F(`19 · A2 · la columna del otro no se titula con su metro (${con.cols.join(" | ")})`);
    for (const k of ["Arriendo", "Al mes", "Rinde al año", "Veredicto"]) if (!ks.includes(k)) F(`19 · A2 · con cuenta, la tabla no suma «${k}» de la tarjeta (${ks.join(", ")})`);
    // Aunque la tarjeta traiga las cifras, sin cuenta no salen (la tabla nunca muestra más que la tarjeta sin cuenta).
    const sin = tabla({ ...t, cuenta: false, arriendo: 520_000, rindePct: 5.4, queda: 31_000 });
    const ksSin = sin.filas.map((f) => f.k);
    if (ksSin.some((k) => ["Arriendo", "Al mes", "Rinde al año"].includes(k)) || !ksSin.includes("Veredicto")) F(`19 · A2 · sin cuenta, la tabla muestra más que la tarjeta (${ksSin.join(", ")})`);
    const ruta = sinComentarios(leer("src/app/api/asesoria/conversar/route.ts"));
    if (!/const tarjeta = pinT \? \{ veredicto: "COMPRAR", \.\.\.\(user \? \{ arriendo: pinT\.arriendo, rindePct: capRatePct\(pinT\.arriendo, pinT\.precioUF, base\.uf\), queda: pinT\.flujo\[30\] \} : \{\}\) \}/.test(ruta)
      || !/return \{ \.\.\.t, \.\.\.tarjeta, cuenta: !!user, metro,/.test(ruta)) F("19 · A2 · la ruta no arma lo de la tarjeta (cifras solo con cuenta, y el metro)");
    // Fuera de los Comprar (un Ajustar o un No conviene elegido en el mapa) la tarjeta sale de la evaluación de la noche, no vacía
    // (revisión de «Elegir otro en el mapa», 08-dic-2026: la tabla salía «El de ese» con «—»).
    if (!/const fuera = pinT \? null : await pinFueraDelUniverso\(admin, aviso\)/.test(ruta) || !/\.\.\.\(user \? \{ arriendo: fuera\.arriendo, rindePct: capRatePct\(fuera\.arriendo, fuera\.precioUF, base\.uf\), queda: fuera\.flujo30 \} : \{\}\)/.test(ruta)) F("19 · A2 · un depto que no es Comprar, elegido en el mapa, se compara con la tabla vacía");
    {
      const filas: Record<string, unknown> = {
        scraped_properties: { comuna: "Providencia", lat: -33.43, lng: -70.61, superficie_m2: 41.6, dormitorios: 1, titulo: "Depto" },
        avisos_evaluados: { precio_uf: "3850.61", comuna: "Providencia", arriendo: { n: 24, monto: 620000 }, veredicto_20: "AJUSTA SUPUESTOS", flujo_20: -98093, veredicto_30: "COMPRAR", flujo_30: 5000 },
      };
      const q = (t: string) => { const o: Record<string, unknown> = {}; for (const m of ["select", "eq", "order", "limit"]) o[m] = () => o; o.maybeSingle = () => Promise.resolve({ data: filas[t] ?? null, error: null }); return o; };
      const pf = await pinFueraDelUniverso({ from: q } as never, OTRO);
      if (!pf || pf.veredicto !== "AJUSTA SUPUESTOS" || pf.flujo30 !== -98093 || pf.arriendo !== 620000 || pf.precioUF !== 3851 || pf.m2 !== 42 || pf.dormitorios !== 1 || pf.comuna !== "Providencia") F(`19 · A2 · la tarjeta de un depto que no es Comprar no es la del mapa (pie 20 %, 30 años): ${JSON.stringify(pf)}`);
    }

    // A3 · la foto del carrusel a todo el ancho y la etiqueta DENTRO de la foto (antes se montaba sobre el veredicto).
    if (!/position: relative;/.test(regla(cssBarra, ".fd-tcar-img") ?? "") || !/\.fd-tcar-img img \{ display: block; width: 100%; height: 100%; object-fit: cover; \}/.test(cssBarra) || !/\.fd-tcar-img \.ex-img-etq \{ position: absolute;/.test(cssBarra)) F("19 · A3 · la foto del carrusel no va a todo el ancho o la etiqueta se monta afuera");

    // A4 · al llegar un bloque que no es texto (carrusel, tabla, simulación, puertas), el hilo baja hasta dejarlo a la vista.
    const bnt = barra.match(/export const BLOQUES_NO_TEXTO = '([^']*)'/)?.[1] ?? "";
    for (const sel of ['[data-franco-sim="tarjeta"]', '[data-franco-cmp="tarjeta"]', '[data-franco-depto="carrusel"]', '[data-franco-depto="puertas"]']) if (!bnt.includes(sel)) F(`19 · A4 · el hilo no baja hasta ${sel}`);
    if (!/const t = Array\.from\(h\.querySelectorAll\(BLOQUES_NO_TEXTO\)\)\.pop\(\);/.test(barra) || !/mo\?\.observe\(h, \{ childList: true \}\);/.test(barra) || !/bajar\(\);\s*\}\);/.test(barra)) F("19 · A4 · un bloque que llega después del texto no hace bajar el hilo");

    // A5 · un solo botón principal: con «Ver ese depto», ese en negro; «Invertir con Franco» y las opciones, de borde.
    if (!/const conVerEse = enlacesVisibles\.some\(\(x\) => x\.tipo === "otro"\);/.test(barra) || !/className=\{e\.tipo === "otro" \|\| \(i === 0 && e\.tipo === "invertir" && !conVerEse\) \? "fd-enlace fd-enlace-principal" : "fd-enlace"\}/.test(barra)
      || !/i === 0 && !conVerEse \? "fd-opcion fd-opcion-principal"/.test(barra)) F("19 · A5 · la comparación tiene más de un botón principal");
  }

  // ── §20 FRANCO TE LLEVA Y TE TRAE ──
  {
    // B6 · el enlace lleva la conversación del depto y la hora; el mapa la lee solo fresca (6 horas) y válida.
    const ahora = Date.UTC(2026, 11, 8, 15, 0);
    const h = hrefElegirEnMapa(`analisis:${ANALISIS}`, "Ñuñoa", `aviso:${AVISO}`, ahora);
    const q = new URL(`https://x${h}`).searchParams;
    if (q.get("comparar") !== `analisis:${ANALISIS}` || q.get("conv") !== `aviso:${AVISO}` || q.get("de") !== "Ñuñoa" || !q.get("t")) F(`20 · B6 · el enlace al mapa no lleva el depto, su conversación y la hora (${h})`);
    if (hrefElegirEnMapa(`analisis:${ANALISIS}`, null, "x' or 1=1", ahora).includes("1%3D1")) F("20 · B6 · el enlace acepta una conversación que no es la clave de un depto");
    const lee = (minutos: number, conv = `aviso:${AVISO}`) => leerComparar(q.get("comparar"), q.get("de"), conv, String(Math.floor(ahora / 60_000)), ahora + minutos * 60_000);
    if (lee(10)?.conv !== `aviso:${AVISO}` || lee(5 * 60)?.conv !== `aviso:${AVISO}`) F("20 · B6 · recién llegado, el mapa no abre la conversación del depto");
    if (lee(6 * 60 + 1)?.conv !== null || lee(6 * 60 + 1)?.clave !== `analisis:${ANALISIS}`) F("20 · B6 · pasadas 6 horas, el mapa sigue en la conversación del depto (debe abrir la suya y seguir comparando)");
    if (lee(10, "mapa")?.conv !== null) F("20 · B6 · el mapa acepta como conversación algo que no es un depto");
    // El servidor: la clave elige entre las conversaciones de quien pregunta (filtro por cuenta o dispositivo); si no es suya, el mapa.
    const ruta = sinComentarios(leer("src/app/api/asesoria/conversar/route.ts"));
    if (!/const lugarElegir = b\.depto === undefined && typeof b\.conv === "string" \? lugarDeClave\(b\.conv\) : null;/.test(ruta) || !/if \(lugarElegir && \(await convDe\(lugarElegir\)\)\) lugar = lugarElegir;/.test(ruta)) F("20 · B6 · lo que se pregunta en el mapa no se guarda en la conversación del depto (o se guarda sin verificar que sea suya)");
    const mem = sinComentarios(leer("src/lib/franco-conversa/memoria/memoria-servidor.ts"));
    const leerConv = mem.slice(mem.indexOf("export async function leerConversacion("), mem.indexOf("export async function leerUltimaDeQuien("));
    if (!/consulta = deQuien\(consulta, q\);/.test(leerConv) || !/c\.or\(`user_id\.eq\.\$\{q\.userId\},and\(user_id\.is\.null,dispositivo_hash\.eq\.\$\{q\.disp\}\)`\)/.test(mem) || !/c\.is\("user_id", null\)\.eq\("dispositivo_hash", q\.disp!\)/.test(mem)) F("20 · B6 · leer una conversación no filtra por la persona o el dispositivo (se podría abrir la de otro)");
    if (lugarDeClave(`aviso:${AVISO}`)?.origen !== "depto" || lugarDeClave("aviso:x") !== null || lugarDeClave(`otro:${AVISO}`) !== null) F("20 · B6 · lugarDeClave acepta una clave que no es de un depto");
    // La hoja en el mapa: la frase y «Volver al de X»; las dos vueltas al depto.
    const conv = sinComentarios(leer("src/app/explorar/asesoria/conversacion.tsx"));
    // ⚠ ACTA (09-dic-2026, pasada sobre a1815666, puntos 3 y 5): los dos textos salen de CMP_COPY («tu depto» si el nombre coincide) y «Volver
    // al de X» va fijo en la cabecera de la hoja (FRANCO-DEPTO §22 · 3), no como botón del hilo.
    if (!/frase: \(nombre: string\) => CMP_COPY\.eligiendo\(nombre\),/.test(conv) || !/volver: \(nombre: string\) => CMP_COPY\.volverAlDe\(nombre\),/.test(conv) || CMP_COPY.eligiendo("Av. Matta") !== "Elige uno para compararlo con el de Av. Matta." || CMP_COPY.volverAlDe("Av. Matta") !== "Volver al de Av. Matta") F("20 · B6 · la hoja en el mapa no dice «Elige uno para compararlo con el de X» y «Volver al de X»");
    const as = sinComentarios(leer("src/app/explorar/asesoria/asesoria.tsx"));
    if (!/const volverDeElegir = \(\) => \{ const h = elegir \? hrefVuelta\(elegir\.clave\) : null; if \(h\) router\.push\(h\); \};/.test(as) || !/onClick=\{\(ev\) => \{ ev\.stopPropagation\(\); alVolver\(\); \}\}/.test(as)) F("20 · B6 · «Volver al de X» no vuelve al depto");

    // En el teléfono, con la tarjeta de un pin abierta la barra de Franco se aparta: tapaba «Comparar con el de …» (revisión visual a 390).
    if (!/if \(!esPC && vista !== "chat"\) \{\s*if \(p\.tapado\) return <>\{pastillaFranco \|\| pastilla\}<\/>;/.test(as)) F("20 · B6 · en el teléfono la barra de Franco tapa la tarjeta del pin (y su «Comparar con el de …»)");
    if (!/tapado=\{!!tarjeta\}/.test(sinComentarios(leer("src/app/explorar/explorar-cliente.tsx")))) F("20 · B6 · el mapa no le avisa a Franco que hay una tarjeta abierta");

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
    if (junto(AVISO_ANALIZAR.incluye) !== "Al abrirlo ves sus fotos, cuánto te queda al mes, cuánto rinde y lo que Franco notó en el depto.") F("21 · el aviso antes de analizar (renta larga) no es el aprobado");
    if (junto(AVISO_ANALIZAR.incluyeCorta) !== "Si da, ves sus fotos, cuánto te queda al mes, cuánto rinde y lo que Franco notó en el depto; si no da, no gastas.") F("21 · el aviso de renta corta no es el aprobado");
    if (junto(AVISO_ANALIZAR.incluyeCortaComprando) !== "Si da, ves sus fotos, cuánto te queda al mes, cuánto rinde y lo que Franco notó en el depto; si no da, no usas un crédito.") F("21 · el aviso de renta corta comprando no es el aprobado");
    if (junto(REGISTRO_COPY.cuerpoDepto) !== "Crea tu cuenta y revisa por qué es una buena inversión: sus fotos, cuánto te queda al mes y lo que Franco notó en el depto.") F("21 · el mapa sin cuenta y la hoja de registro no dicen el texto aprobado");
    if (LECTURA_COPY.rotuloDepto !== "Lo que Franco notó en el depto" || (sinComentarios(leer("src/components/invierte-v2/LoQueVeFrancoDepto.tsx")).match(/L\.rotuloDepto/g) ?? []).length !== 2) F("21 · la sección no se titula «Lo que Franco notó en el depto» en el informe y en Mis deptos");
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
