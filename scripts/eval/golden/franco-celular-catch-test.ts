// ─────────────────────────────────────────────────────────────────────────────
// TIER FRANCO-CELULAR (01-dic-2026, encargo «Franco en celular: hilo, bandeja del paso y preguntas de a una», con la Parte A del
// financiamiento sobre 80 %). Lámina: lamina-chat-celular-01dic. Cada sección se escribió EN ROJO antes de su código.
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import * as Estandar from "../../../src/lib/avisos/estandar-deptos";
import * as Regla from "../../../src/lib/tope/regla";
import * as Cap from "../../../src/lib/asesoria/capacidad";
import * as Fin from "../../../src/lib/asesoria/financiamiento";
import * as Cel from "../../../src/lib/asesoria/celular";
import * as Prompt from "../../../src/lib/franco-conversa/prompt";
import * as Turno from "../../../src/lib/franco-conversa/turno";
import * as Perfil from "../../../src/lib/asesoria/perfil";
import * as Precios from "../../../src/lib/franco-conversa/precios";

const RAIZ = join(__dirname, "../../..");
const leer = (p: string) => (existsSync(join(RAIZ, p)) ? readFileSync(join(RAIZ, p), "utf8") : "");

export async function runFrancoCelular(): Promise<{ hard: number }> {
  console.log("\n─── TIER FRANCO-CELULAR (la bandeja del paso, Tus números de a una, las dos rentas y el financiamiento por depto · 0 tokens) ───");
  const fallas: string[] = [];
  const F = (m: string) => fallas.push(m);
  try {
    // ── 1 · LA NOCHE CON PIE 15 % Y 10 % (Parte A) ──
    // Las columnas veredicto_15 / veredicto_10 (pie 15 % y 10 % a 30 años) — NO las _20_15 de los plazos cortos (pie 20 % a 15 años).
    const E = Estandar as unknown as Record<string, unknown>;
    const pies = E.PIES_MENORES as readonly number[] | undefined;
    if (!pies || pies.join(",") !== "15,10") F("1 · no están los pies menores 15 y 10");
    if (typeof E.evaluarPiesMenores !== "function") F("1 · no existe evaluarPiesMenores");
    const vacio = E.PIES_MENORES_VACIO as Record<string, unknown> | undefined;
    if (!vacio || Object.keys(vacio).sort().join(",") !== "flujo_10,flujo_15,score_10,score_15,veredicto_10,veredicto_15") F("1 · las columnas de los pies menores no son veredicto/score/flujo _15 y _10");
    const est = leer("src/lib/avisos/estandar-deptos.ts");
    if (!/sondaDeCandidato\(c, \{ piePct: pie, plazoAnios: PLAZO_POR_DEFECTO \}/.test(est)) F("1 · los pies menores no se evalúan a 30 años con la misma sonda");
    const fila = leer("src/lib/avisos/fila-evaluada.ts");
    if (!/evaluarPiesMenores\(candidato, cfg\)/.test(fila)) F("1 · el cron de la noche no escribe los pies menores");
    const relleno = leer("scripts/rellenar-pies-menores.ts");
    if (!relleno || !/--seco/.test(relleno) || !/\.eq\("evaluado_at", f\.evaluado_at\)/.test(relleno) || !/HORAS_DEL_CRON/.test(relleno)) F("1 · falta el relleno por tandas (seco, sin pisar lo que el cron reevaluó y fuera de la hora del cron)");
    if (/veredicto_20_15|score_20_15/.test(relleno)) F("1 · el relleno de los pies menores toca las columnas de los plazos cortos");

    // ── 2 · EL MOTOR DEL TOPE (Parte A y las dos rentas; decisiones de Fabrizio del 01-dic-2026) ──
    const R = Regla as unknown as Record<string, any>;
    const C = Cap as unknown as Record<string, any>;
    // 2.1 · El pie por tramo: con financiamiento 90 %, el tope por pie es pie ÷ (10 % + gastos).
    const t20 = R.topesDeCompra({ pieUF: 600, creditoUF: null });
    const t10 = R.topesDeCompra({ pieUF: 600, creditoUF: null, piePct: 10 });
    if (Math.round(t20.topePieUF) !== 2513 || Math.round(t10.topePieUF) !== Math.round(600 / (0.10 + 0.0388))) F("2.1 · el tope por pie no cambia con el tramo de pie");
    // 2.2 · El tramo de cada depto: el más alto que el pie cubre (20, si no 15 con 85 % o 90 %, si no 10 con 90 %), y el crédito alcanza.
    const tr = R.tramoDelDepto;
    if (typeof tr !== "function") F("2.2 · no existe tramoDelDepto");
    else {
      const c = { pieUF: 600, creditoUF: 5000 };
      if (tr({ precioUF: 2400, ...c, financiamiento: 80 }) !== 20) F("2.2 · un depto que alcanza al 20 % no queda en el 20");
      if (tr({ precioUF: 2400, ...c, financiamiento: 90 }) !== 20) F("2.2 · un depto que alcanza al 20 % cambia de tramo con más financiamiento (el conteo bajaría)");
      if (tr({ precioUF: 3100, ...c, financiamiento: 80 }) !== null) F("2.2 · con 80 % entra un depto que el pie no cubre");
      if (tr({ precioUF: 3100, ...c, financiamiento: 85 }) !== 15) F("2.2 · con 85 % no entra al 15 % un depto que el pie cubre al 15");
      if (tr({ precioUF: 4200, ...c, financiamiento: 85 }) !== null || tr({ precioUF: 4200, ...c, financiamiento: 90 }) !== 10) F("2.2 · el 10 % no es solo con 90 %");
      if (tr({ precioUF: 4200, pieUF: 600, creditoUF: 3000, financiamiento: 90 }) !== null) F("2.2 · entra un depto cuyo crédito no cabe en la renta");
      // El crédito que falta es precio + gastos menos TODO el pie que pone (como el tope por renta): con UF 820 de pie y UF 3.550 de crédito, UF 4.200 al 15 % entra.
      if (tr({ precioUF: 4200, pieUF: 820, creditoUF: 3550, financiamiento: 85 }) !== 15) F("2.2 · el crédito se mide con el pie mínimo del tramo y no con todo el pie que pone");
    }
    // 2.3 · Las dos rentas: cada una con su tipo (contrato 100 %, boletas 70 %), sumadas; carga 40 % si alguno tiene contrato, 35 % solo boletas.
    const dos = R.creditoPorRentaRegla({ rentas: [{ rentaCLP: 2_000_000, tipoRenta: "contrato" }, { rentaCLP: 1_000_000, tipoRenta: "boletas" }], plazoAnios: 30, tasaPct: 4.1, uf: 41_000 });
    if (Math.round(dos.rentaComputableCLP) !== 2_700_000 || dos.cargaMaxPct !== 40) F("2.3 · las dos rentas no se cuentan cada una con su tipo (o la carga no es 40 % con un contrato)");
    const soloBoletas = R.creditoPorRentaRegla({ rentas: [{ rentaCLP: 1_000_000, tipoRenta: "boletas" }, { rentaCLP: 1_000_000, tipoRenta: "boletas" }], plazoAnios: 30, tasaPct: 4.1, uf: 41_000 });
    if (soloBoletas.cargaMaxPct !== 35) F("2.3 · con solo boletas la carga no es 35 %");
    // 2.4 · La asesoría: el monto escrito manda en cualquier tramo; la edad exacta da el plazo; el financiamiento y la segunda renta entran.
    const base = { renta: "r2", tipoRenta: "contrato", edad: "e2", pie: "p3", deudas: "d0", preaprobado: "no" };
    const cfg = { tasaPct: 4.1, uf: 41_000 };
    const conMonto = C.capacidad({ ...base, montos: { renta: 2_000_000, pie: 750 } }, cfg);
    if (conMonto.rentaCLP !== 2_000_000 || conMonto.pieUF !== 750) F("2.4 · el monto escrito no manda en un tramo cerrado");
    const conEdad = C.capacidad({ ...base, edad: "e4", montos: { edad: 50 } }, cfg);
    if (conEdad.plazo !== 25) F("2.4 · la edad exacta no da el plazo (50 años → 25)");
    const fin90 = C.capacidad({ ...base, financiamiento: 90 }, cfg);
    const fin80 = C.capacidad(base, cfg);
    if (!(fin90.topePieUF > fin80.topePieUF) || fin90.financiamiento !== 90 || fin80.financiamiento !== 80) F("2.4 · el financiamiento no entra al tope (o no queda en 80 % por defecto)");
    const conDos = C.capacidad({ ...base, compra: "dos", tipoRenta2: "contrato", montos: { renta2: 1_500_000 } }, cfg);
    if (!(conDos.topeRentaUF > fin80.topeRentaUF) || conDos.rentaCLP !== 1_500_000 + 1_500_000) F("2.4 · la segunda renta no suma");
    if (C.numerosValidos({ ...base, compra: "dos" })) F("2.4 · «sumo la renta de alguien» pasa sin la renta del otro");
    // 2.5 · El servidor guarda lo escrito: el monto de un tramo cerrado si cae en él, la edad y la renta del otro (y nada fuera de rango).
    const ml = C.montosLimpios({ renta: 2_000_000, pie: 5_000, edad: 41, renta2: 900_000 }, { renta: "r2", pie: "p3" });
    if (ml?.renta !== 2_000_000 || ml?.pie !== undefined || ml?.edad !== 41 || ml?.renta2 !== 900_000) F("2.5 · montosLimpios no guarda lo escrito en un tramo cerrado, la edad o la renta del otro (o guarda un monto fuera de su tramo)");

    // ── 3 · EL CONTEO CON MÁS FINANCIAMIENTO (regla por depto) ──
    // Medido el 01-dic-2026 con 17.379 filas: ningún depto es Comprar al 15 % o al 10 % sin serlo al 20 %. Los candidatos son los Comprar de
    // hoy; cada uno lleva su marca (1 = Comprar al 15 %, 2 = al 10 %) y entra con el tramo que el pie cubre.
    const FN = Fin as unknown as Record<string, any>;
    if (typeof FN.alcanzaDepto !== "function") F("3 · no existe alcanzaDepto");
    else {
      const cap80 = { pieUF: 600, creditoUF: 5000, financiamiento: 80, topeUF: 2510 };
      const cap90 = { pieUF: 600, creditoUF: 5000, financiamiento: 90, topeUF: 4320 };
      if (!FN.alcanzaDepto(2400, cap80, undefined) || FN.alcanzaDepto(2512, cap80, 3)) F("3 · con 80 % no es la regla de siempre (precio bajo el tope)");
      if (!FN.alcanzaDepto(2400, cap90, undefined) || !FN.alcanzaDepto(2400, cap90, 1)) F("3 · un depto que alcanza al 20 % deja de contar con más financiamiento (el conteo bajaría)");
      if (FN.alcanzaDepto(3100, cap90, undefined) || FN.alcanzaDepto(3100, cap90, 2) || !FN.alcanzaDepto(3100, cap90, 1)) F("3 · al 15 % entra sin ser Comprar al 15 % (o no entra siéndolo)");
      if (FN.alcanzaDepto(4200, cap90, 1) || !FN.alcanzaDepto(4200, cap90, 2)) F("3 · al 10 % entra sin ser Comprar al 10 % (o no entra siéndolo)");
    }
    const ts = leer("src/lib/asesoria/tramos-servidor.ts");
    if (!/\.or\("veredicto_15\.eq\.COMPRAR,veredicto_10\.eq\.COMPRAR"\)/.test(ts) || !/\.order\("aviso_id"\)/.test(ts) || !/\.range\(/.test(ts)) F("3 · las marcas no se leen paginadas (PostgREST corta en 1.000) con veredicto_15 / veredicto_10");
    if (/_20_15/.test(ts)) F("3 · las marcas leen las columnas de los plazos cortos");
    const rt = leer("src/app/api/asesoria/tramos/route.ts");
    if (!/accesoAsesoriaDe/.test(rt) || !/status: 404/.test(rt) || !/universoAsesoria\(\)/.test(rt) || /precio/i.test(rt.replace(/\/\/[^\n]*/g, ""))) F("3 · la ruta de las marcas no se cierra sin acceso, no se limita a los Comprar de hoy o deja viajar precios");

    // ── 4 · LA LÓGICA DE LA PANTALLA (lámina 1–4; definiciones de Fabrizio del 01-dic-2026) ──
    const L = Cel as unknown as Record<string, any>;
    // 4.1 · Las etapas con nombre y el orden nuevo: Dónde antes que el aporte (que pasa a Tus deptos).
    if (JSON.stringify(L.ETAPAS) !== JSON.stringify(["Objetivo", "Tus números", "Dónde", "Tus deptos", "Cuenta"])) F("4.1 · las etapas no son Objetivo · Tus números · Dónde · Tus deptos · Cuenta");
    const et = (p: string) => L.etapaDe?.(p);
    if (et("gancho") !== 0 || et("objetivo") !== 0 || et("numeros") !== 1 || et("formula") !== 1 || et("donde") !== 2 || et("aporte") !== 3 || et("lupa") !== 3 || et("cierre") !== 4) F("4.1 · los pasos no caen en su etapa (el aporte y la lupa en Tus deptos)");
    if (!(L.ORDEN?.donde < L.ORDEN?.aporte) || !(L.ORDEN?.formula < L.ORDEN?.donde) || !(L.ORDEN?.aporte < L.ORDEN?.lupa)) F("4.1 · el orden no es Tus números → Dónde → Tus deptos (aporte, lupa)");
    // 4.2 · Las ocho preguntas de Tus números, de a una (la edad propia después de la 3; financiamiento y preaprobación se saltan).
    const P = L.PREGUNTAS_NUMEROS as Array<{ clave: string; titulo: string; paraQue: string; saltable: boolean }> | undefined;
    if (!P || P.map((x) => x.clave).join(",") !== "tipoRenta,renta,compra,edad,pie,financiamiento,deudas,preaprobado") F("4.2 · las preguntas no son las ocho, en el orden pedido");
    else {
      if (P.filter((x) => x.saltable).map((x) => x.clave).join(",") !== "financiamiento,preaprobado") F("4.2 · se pueden saltar otras que no son financiamiento y preaprobación");
      if (P.find((x) => x.clave === "edad")?.paraQue !== "Mientras más joven, a más años presta el banco.") F("4.2 · la edad no dice para qué sirve como pidió Fabrizio");
      if (P.some((x) => !x.titulo.startsWith("¿") || !x.paraQue)) F("4.2 · alguna pregunta sin título en pregunta o sin su línea de para qué sirve");
      if (L.tituloPregunta?.("edad", { compra: "dos" }) !== "¿Qué edad tiene el mayor de los dos?" || L.tituloPregunta?.("edad", {}) !== "¿Qué edad tienes?") F("4.2 · la edad no cambia de título cuando suman renta");
      if (!/lo habitual/i.test(P.find((x) => x.clave === "deudas")?.paraQue ?? "") || /el banco exige|como máximo/i.test(JSON.stringify(P))) F("4.2 · las cargas no se dicen como lo habitual");
    }
    // 4.3 · Lo que falta y la línea de puente (el código, no el modelo; no se repite si la respuesta ya termina en la pregunta de vuelta).
    if (L.faltaDe?.("numeros", { tipoRenta: "contrato", renta: "r2", compra: "solo", montos: { edad: 35 } }) !== "Pregunta 5 de 8: tu pie") F("4.3 · la bandeja encogida no dice qué pregunta falta");
    if (L.puente?.("numeros", { tipoRenta: "contrato", renta: "r2", compra: "solo", montos: { edad: 35 } }) !== "Sigamos con tus números: me falta saber cuánto tienes para el pie.") F("4.3 · el puente no dice el paso y lo que falta");
    if (L.puenteTrasRespuesta?.("Depende de tu pie. ¿Cuánto tienes hoy?", "¿Cuánto tienes hoy?", "numeros", {}) !== null) F("4.3 · el puente se repite cuando la respuesta ya termina en la pregunta de vuelta");
    if (typeof L.puenteTrasRespuesta?.("Lo habitual es 80 %.", null, "numeros", {}) !== "string") F("4.3 · después de una respuesta libre no se agrega el puente");
    // 4.4 · El premio en vivo: desde que hay renta o pie, sin llamadas al modelo.
    const cfg4 = { tasaPct: 4.1, uf: 41_000 };
    if (L.premioEnVivo?.({}, cfg4) !== null) F("4.4 · el premio aparece sin renta ni pie");
    const soloPie = L.premioEnVivo?.({ pie: "p3", montos: { pie: 600 } }, cfg4);
    if (soloPie !== 2510) F(`4.4 · con solo el pie el premio no es el tope por pie (UF 2.510; dio ${soloPie})`);
    if (!(L.premioEnVivo?.({ tipoRenta: "contrato", renta: "r2", montos: { renta: 2_000_000 } }, cfg4) > 0)) F("4.4 · con solo la renta no hay premio");
    // 4.5 · La línea del tope con el financiamiento, y la palanca solo cuando suma deptos.
    if (L.lineaTope?.({ pieUF: 850, financiamiento: 80, topeUF: 3550 }) !== "Con tu pie de UF 850 y 80 % de financiamiento, te alcanza para deptos de hasta UF 3.550.") F("4.5 · la línea del tope no es la de la lámina");
    if (L.palancaFinanciamiento?.({ actual: 80, conteos: { 80: 120, 85: 120, 90: 120 } }) !== null) F("4.5 · la palanca aparece sin sumar deptos");
    const pal = L.palancaFinanciamiento?.({ actual: 80, conteos: { 80: 120, 85: 150, 90: 190 } });
    if (!pal || !/90 %/.test(pal) || !/70 deptos más/.test(pal) || !/dividendo sube/.test(pal)) F("4.5 · la palanca no dice hasta dónde llega, cuántos suma y que el dividendo sube");
    // 4.6 · Una sola pregunta de plata al mes: la cuota del pie y el aporte son la misma.
    if (L.PREGUNTA_PLATA_MES !== "¿Cuánto puedes poner de tu bolsillo al mes?" || L.LINEA_YA_DICHA !== "Uso lo mismo que me dijiste para el pie: es tu tope si el arriendo no cubre todo.") F("4.6 · la pregunta de plata al mes no es una sola, con la línea de lo ya dicho");

    // ── 5 · LA PANTALLA (lámina 1–4). Escrita DESPUÉS del código: verificada por mutación ──
    const app = leer("src/app/explorar/asesoria/asesoria.tsx");
    const band = leer("src/app/explorar/asesoria/bandeja.tsx");
    const css = leer("src/app/explorar/asesoria/asesoria.css");
    // 5.1 · El hilo lleva solo mensajes: la charla va DENTRO del hilo (sin portal) y los chips y botones de los pasos van en la bandeja.
    if (!/<div className="as-conv as-hilo" data-asesoria="hilo">/.test(app) || !/\{charla\.length > 0 && <Charla items=\{charla\} alOpcion=\{\(q\) => void preguntar\(q\)\} \/>\}/.test(app) || /createPortal/.test(app)) F("5.1 · el hilo no es su propio contenedor con la charla adentro");
    const hiloBloque = (app.split('data-asesoria="hilo">')[1] ?? "").split("\n  );")[0];
    if (/parte="acciones"/.test(hiloBloque) || !/<Gancho parte="hilo"/.test(hiloBloque) || !/<Formula parte="hilo"/.test(hiloBloque)) F("5.1 · el hilo dibuja chips o botones de un paso");
    // 5.2 · El botón principal del paso va dentro de la bandeja, nunca flotando sobre el texto.
    if ((band.match(/className="as-principal as-bandeja-principal"/g) ?? []).length !== 2 || !/<Formula parte="acciones"/.test(app) || !/<LupaPaso parte="acciones"/.test(app)) F("5.2 · el botón principal no va dentro de la bandeja");
    // 5.3 · Encogida: el nombre del paso, lo que falta y «Continuar»; se encoge al enfocar el campo y se abre al tocarla.
    if (!/data-abierta="0"/.test(band) || !/>Continuar<\/button>/.test(band) || !/alEnfocar=\{\(\) => \{ preguntandoRef\.current = true; setBandejaAbierta\(false\); \}\}/.test(app) || !/onFocus=\{alEnfocar\}/.test(app)) F("5.3 · la bandeja no se encoge al escribir o no tiene «Continuar»");
    // ⚠ ACTA (01-dic-2026, cuarta vuelta): al llegar a un paso con un mensaje nuevo de Franco la bandeja espera encogida (§9.1); en los
    // demás se abre al llegar, como antes.
    if (!/alAbrir: \(\) => setBandejaAbierta\(true\)/.test(app) || !/if \(!paso \|\| reabre \|\| !PASOS_CON_MENSAJE\.includes\(paso\)\) \{ setBandejaAbierta\(true\); return; \}/.test(app)) F("5.3 · la bandeja no se abre al tocarla o al llegar a un paso");
    // 5.4 · Abierta: el hilo desenfocado detrás; en Dónde, en línea, a la mitad y sin desenfoque.
    if (!/\.as-bandeja-velo \{[^}]*backdrop-filter: blur\(5px\)/.test(css) || !/<Bandeja \{\.\.\.base\} abierta enLinea/.test(app) || !/\{!enLinea && <div className="as-bandeja-velo"/.test(band)) F("5.4 · la bandeja abierta no desenfoca el hilo, o Dónde no va en línea");
    // ⚠ ACTA (01-dic-2026, cierre de Franco en celular): RETIRADA — «5.4 · al conversar el chat sube a casi toda la pantalla con el mapa desenfocado». Fabrizio la reemplazó por el cuadro de alto fijo (62 % en el teléfono, sin desenfoque sobre el mapa): lo fija §10.
    // 5.5 · Las etapas con nombre en vez de «2 de 5».
    if (!/<Etapas paso=\{e\.paso\} \/>/.test(app) || /textoEtapa\(/.test(app)) F("5.5 · la hoja no muestra las cinco etapas con nombre");
    // 5.6 · Lo ya respondido como etiquetas que reabren su pregunta.
    if (!/<Etiquetas items=\{etiquetasDe\(n\)\} alTocar=\{reabrir\} \/>/.test(app) || !/reabrirRef\.current = k; setPreguntaK\(k\); setBandejaAbierta\(true\);/.test(app)) F("5.6 · las etiquetas no reabren su pregunta");
    // 5.7 · Tus números de a una, con «Pregunta N de 8», saltar en las saltables y el premio en vivo.
    if (!/meta=\{`Pregunta \$\{nPregunta \+ 1\} de \$\{PREGUNTAS_UNA\.length\}`\}/.test(app) || !/secundario=\{saltable \?/.test(app) || !/premio=\{cfgVivo \? premioEnVivo\(n, cfgVivo\) : null\}/.test(app)) F("5.7 · Tus números no va de a una con su contador, el saltar y el premio");
    // 5.8 · El campo del monto con teclado numérico y los chips en una fila deslizable de 44 px.
    if (!/inputMode="numeric"/.test(band) || !/\.as-chip-op \{[^}]*min-height: 44px/.test(css) || !/\.as-fila-chips \{[^}]*overflow-x: auto/.test(css)) F("5.8 · sin teclado numérico o los chips no son una fila deslizable de 44 px");
    // 5.9 · El puente lo agrega el código tras la respuesta.
    if (!/puente: m\.opciones\?\.length \? null : puenteTrasRespuesta\(m\.visible, m\.pregunta \?\? null, e\.paso, e\.numeros\)/.test(app) || !/\{x\.puente && <p className="as-puente" data-asesoria="charla-puente">/.test(app)) F("5.9 · el puente no lo agrega el código tras la respuesta");
    // 5.10 · Dónde: primero «Cerca del metro» y «Donde más rinde», después las comunas; el aporte, en Tus deptos y como filtro con conteo.
    if (!/ops=\{\[\{ id: "metro", texto: C\.donde\.metro \}, \{ id: "rinde", texto: C\.donde\.rinde \}, \.\.\.comunasDonde/.test(app)) F("5.10 · Dónde no ofrece primero los dos criterios y después las comunas");
    if (!/<PlataMes valor=/.test(app) || !/conteos=\{conteosMes\}/.test(app) || !/yaDicha=\{yaDichaPlata\}/.test(app)) F("5.10 · el aporte no es la pregunta de plata al mes con cuántos deptos quedan");
    // 5.12 · La pregunta queda fija hasta «Siguiente» (recorrido del 01-dic-2026: saltaba sola al completar la respuesta y se llevaba el campo).
    const sigBloque = (app.split("const siguientePregunta = () => {")[1] ?? "").split("\n  };")[0];
    if (!/const fijarPregunta = \(\) => \{ if \(e\.paso === "numeros" && preguntaK == null && kPregunta\) setPreguntaK\(kPregunta\); \};/.test(app) || (app.match(/=> \{ fijarPregunta\(\); cambiar\(/g) ?? []).length !== 2 || !/setPreguntaK\(PREGUNTAS_UNA\[i\]\.clave\);/.test(sigBloque)) F("5.12 · la pregunta de Tus números salta sola al completar la respuesta");
    // 5.11 · El conteo usa la regla por depto.
    if (!/alcanzaDepto\(x\.precioUF, cap, marcaDe\(x\.avisoId\)\)/.test(app) || !/fetch\("\/api\/asesoria\/tramos"/.test(app)) F("5.11 · el conteo del mapa no usa la regla por depto con las marcas");

    // ── 6 · LA PREGUNTA AMBIGUA (encargo, punto 9): «¿Qué quieres saber?» con chips; sin «no tengo respuesta firme» ni «dejé tu pregunta anotada» ──
    const PR = Prompt as unknown as Record<string, any>;
    const TU = Turno as unknown as Record<string, any>;
    if (!PR.ESQUEMA_RESPUESTA?.properties?.opciones || PR.ESQUEMA_RESPUESTA?.required?.includes("opciones")) F("6 · el esquema no tiene «opciones» (opcional)");
    if (!/«¿Cuánto cuesta\?»/.test(PR.REGLAS_FRANCO ?? "") || !/"ambigua"/.test(PR.REGLAS_FRANCO ?? "")) F("6 · el prompt no dice qué hacer con una pregunta que puede ser de varias cosas");
    if (PR.PREGUNTA_AMBIGUA !== "¿Qué quieres saber?") F("6 · la pregunta de vuelta de la ambigua no es «¿Qué quieres saber?»");
    if (typeof TU.ejecutarTurno === "function") {
      const falso6 = (json: unknown) => ({ messages: { stream: () => ({ on: () => undefined, finalMessage: () => Promise.resolve({ usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: "text", text: JSON.stringify(json) }] }) }) } });
      const md = leer("src/lib/franco-conversa/criterio-de-franco.md");
      const r6 = await TU.ejecutarTurno({ md, partes: { fija: "F", variable: "V" }, pregunta: "¿Cuánto cuesta?", perfil: {}, plazoMs: 5000,
        cliente: falso6({ fila: "ambigua", respuesta: "Para eso no tengo una respuesta firme. Dejé tu pregunta anotada para el equipo.", opciones: ["Cuánto cuesta un depto", "Cuánto cobra Franco", "Cuánto cuesta ver el detalle de un depto", "Otra cosa más"] }) }).catch((e: Error) => ({ error: e.message }));
      if (r6.error) F(`6 · el turno se cae con una ambigua (${r6.error})`);
      else {
        if (r6.visible !== "¿Qué quieres saber?" || r6.sinRespuesta || r6.contacto || r6.pregunta) F("6 · la ambigua no responde solo «¿Qué quieres saber?» (o lleva «no tengo respuesta firme», el botón o una pregunta de vuelta)");
        if (!Array.isArray(r6.opciones) || r6.opciones.length !== 3) F("6 · la ambigua no lleva dos o tres opciones");
      }
      const r6b = await TU.ejecutarTurno({ md, partes: { fija: "F", variable: "V" }, pregunta: "¿Cuánto cuesta?", perfil: {}, plazoMs: 5000,
        cliente: falso6({ fila: "ambigua", respuesta: "¿Qué quieres saber?", opciones: ["Una sola"] }) }).catch(() => null);
      if (!r6b || r6b.opciones?.length) F("6 · con menos de dos opciones igual salen chips de ambigua");
      // 6.b · Opciones mal decodificadas no llegan a la pantalla (paseo a 360, 01-dic-2026).
      const r6c = await TU.ejecutarTurno({ md, partes: { fija: "F", variable: "V" }, pregunta: "¿Cuánto cuesta?", perfil: {}, plazoMs: 5000,
        cliente: falso6({ fila: "ambigua", respuesta: "¿Qué quieres saber?", opciones: ["ÂżCuĂĄnto cuesta ver el detalle?", "ÂżCon cuĂĄnta plata se parte?", "¿Cuánto cobra Franco?"] }) }).catch(() => null);
      if (!r6c || r6c.opciones?.some((o: string) => /[ÂÃĂĹÄ]/.test(o))) F("6 · opciones mal decodificadas («ÂżCuĂĄnto») llegan a la pantalla");
    }
    const ruta6 = leer("src/app/api/asesoria/preguntar/route.ts");
    if (!/opciones: r\.opciones/.test(ruta6)) F("6 · la ruta no manda las opciones");
    if (!/x\.opciones\?\.map/.test(app) || !/data-asesoria="charla-opcion"/.test(app) || !/onClick=\{\(\) => alOpcion\(o\)\}/.test(app)) F("6 · la pantalla no muestra las opciones como chips que preguntan esa");
    if (!/opciones\?\.length \? null : puenteTrasRespuesta/.test(app)) F("6 · tras una ambigua se agrega el puente al paso");
    const set6 = leer("scripts/eval/franco-conversa/set.mjs");
    if (!/id: "A01"/.test(set6) || !/ambiguaOk: p\.ambigua \? r\.fila === "ambigua" && Array\.isArray\(r\.opciones\) && r\.opciones\.length >= 2/.test(leer("scripts/eval/franco-conversa/juzgar.mjs")) || !/ambiguaOk === false/.test(leer("scripts/eval/franco-conversa/gate.mjs"))) F("6 · el caso ambiguo no está en el set con su chequeo");

    // ── 7 · EL PERFIL GUARDA LO NUEVO (financiamiento, la segunda renta y su tipo, la edad escrita) y el pie del tramo ──
    const PF = Perfil as unknown as Record<string, any>;
    const pedido7 = { experiencia: "primera", objetivo: "ambas", aporte: 100_000, donde: { modo: "metro", comunas: [] }, lupa: "no",
      numeros: { renta: "r2", tipoRenta: "contrato", edad: "e2", pie: "p3", deudas: "d0", preaprobado: "no", financiamiento: 90, compra: "dos", tipoRenta2: "boletas", montos: { edad: 36, renta2: 900_000 } } };
    const v7 = PF.validarPedidoPerfil(pedido7);
    if (!v7.ok || v7.pedido.numeros.financiamiento !== 90 || v7.pedido.numeros.compra !== "dos" || v7.pedido.numeros.tipoRenta2 !== "boletas" || v7.pedido.numeros.montos?.edad !== 36 || v7.pedido.numeros.montos?.renta2 !== 900_000) F("7 · el perfil no guarda el financiamiento, la segunda renta o la edad escrita");
    else {
      const calc7 = PF.calcularPerfil(v7.pedido, { tasaPct: 4.1, uf: 41_000 });
      const fila7 = PF.filaPerfil("u", v7.pedido, calc7, { esPrueba: true, existe: false, elegidos: [] });
      if (fila7.tope_supuestos?.piePct !== 10 || fila7.tope_supuestos?.financiamiento !== 90) F("7 · los supuestos guardados dicen pie 20 % con financiamiento 90 %");
    }

    // ── 8 · LO QUE ENCONTRÓ EL PASEO A 390 (01-dic-2026) ──
    // 8.1 · El chat de verdad tiene los precios que la medición le da: la línea de producción es IGUAL a la del set del gate.
    const PV = Precios as unknown as Record<string, any>;
    const lineaSet = (leer("scripts/eval/franco-conversa/set.mjs").match(/^- precios_vigentes:.*$/m) ?? [""])[0].trim();
    if (!lineaSet || typeof PV.lineaPreciosVigentes !== "function" || PV.lineaPreciosVigentes() !== lineaSet) F("8.1 · los precios del chat de verdad no son los que mide el gate");
    if (!/h\.push\(lineaPreciosVigentes\(\)\);/.test(leer("src/lib/franco-conversa/datos-servidor.ts"))) F("8.1 · el chat de verdad no le pasa los precios vigentes a Franco");
    // 8.2 · El puente se lee como se habla: «Sigamos con tu objetivo», nunca «Sigamos con objetivo».
    if (L.puente?.("objetivo", {}) !== "Sigamos con tu objetivo: me falta saber qué buscas con tu inversión." || L.puente?.("donde", {}) !== "Sigamos con la zona: me falta saber dónde buscamos.") F("8.2 · el puente dice el nombre del paso sin artículo («Sigamos con objetivo»)");
    // 8.3 · Las respuestas de Objetivo y de la lupa también van en la fila de chips deslizable de 44 px (lámina 2), no en chips que saltan de línea.
    for (const d of ["exp", "obj", "lupa"]) if (!new RegExp(`<FilaChips dato="${d}" `).test(app)) F(`8.3 · los chips «${d}» no van en la fila deslizable`);
    if (/className="as-chip"/.test(app)) F("8.3 · quedan chips que saltan de línea en la conversación");
    // 8.4 · Los montos se dicen como se habla: «$1 millón», no «$1 millones»; la etiqueta y el equivalente del pie usan la misma función.
    if (L.montoEnMillones?.(1_000_000) !== "$1 millón" || L.montoEnMillones?.(2_500_000) !== "$2,5 millones" || L.montoEnMillones?.(800_000) !== "$800.000") F("8.4 · el monto en millones no se dice como se habla («$1 millones»)");
    if (!/texto: `\$\{montoEnMillones\(renta\)\} al mes`/.test(app) || !/const millones = montoEnMillones;/.test(band)) F("8.4 · la etiqueta de la renta o el equivalente del pie no usan montoEnMillones");
    // 8.5 · Sin los deptos del mapa todavía, lo que alcanza es «no sé», no «cero» (paseo a 360: cero mostraba «solo nuevos» y sin «Seguir»).
    if (!/if \(!cap \|\| pasoN < PASO_N\.formula \|\| p\.comprar\.length === 0\) return null;/.test(app)) F("8.5 · sin los deptos del mapa cargados, la fórmula cuenta cero y muestra «solo nuevos»");
    // 8.6 · Conversando en el teléfono la hoja no tapa el mapa (se encuadraba en la franja de 72 px y Dónde llegaba mostrando media
    //       Sudamérica); en el escritorio, al lado, tapa siempre. Y en Dónde el encuadre quieto se rehace al cambiar lo que tapa.
    // ⚠ ACTA (01-dic-2026, cierre): RETIRADA — «8.6 · la hoja alta de la conversación le dice al mapa que lo tapa»: ya no hay hoja alta; el cuadro tapa siempre lo mismo y el mapa encuadra en la franja de arriba (§10).
    if (!/filtroAsesoria\.quieto \? `\|as:quieto:\$\{aireAsesoria\?\.abajo \?\? 0\}/.test(leer("src/app/explorar/explorar-cliente.tsx"))) F("8.6 · en Dónde el mapa no se encuadra con la media altura al llegar");
    // ── 9 · LA CUARTA VUELTA (01-dic-2026, el recorrido de Fabrizio en el preview) ──
    const CR = await import("../../../src/lib/franco-conversa/criterio");
    const CRx = CR as unknown as Record<string, any>;
    const PRx = Prompt as unknown as Record<string, any>;
    const TUx = Turno as unknown as Record<string, any>;
    const datos9 = leer("src/lib/franco-conversa/datos-servidor.ts");
    // 9.1 · Plusvalía por comuna apagada: el interruptor, la línea que lo dice, sin las cifras en los datos, y el control duro del turno.
    if (PRx.INTERRUPTORES?.plusvaliaComuna !== false) F("9.1 · la plusvalía por comuna no está apagada");
    if (!/plusvalia_por_comuna: APAGADA/.test(PRx.lineasInterruptores?.() ?? "")) F("9.1 · el prompt no dice que la plusvalía por comuna está apagada");
    if (CRx.PLUSVALIA_COMUNA_APAGADA !== !PRx.INTERRUPTORES?.plusvaliaComuna) F("9.1 · el espejo del interruptor en criterio.ts no coincide con el del prompt");
    if (!/if \(subio && INTERRUPTORES\.plusvaliaComuna\) h\.push\(/.test(datos9) || !/!INTERRUPTORES\.plusvaliaComuna \? null : pl \?/.test(datos9)) F("9.1 · los datos del chat todavía llevan la plusvalía de las comunas");
    if (/plusval[ií]a_comuna:|Donde más ha subido/.test(leer("scripts/eval/franco-conversa/set.mjs"))) F("9.1 · los datos de la medición todavía llevan la plusvalía por comuna");
    const conchali = "No hay una comuna que gane en las dos cosas. Donde más ha subido el precio es Conchalí, 9,4 % al año sobre la UF. En todas hay deptos que convienen.";
    if (!TUx.PLUSVALIA_COMUNA?.test(conchali) || TUx.PLUSVALIA_COMUNA?.test("Si sube 3 % al año sobre la UF, conviene igual.")) F("9.1 · el detector de plusvalía por comuna no caza «Conchalí 9,4 %» o caza un escenario");
    const limpia = TUx.sinPlusvaliaComuna?.(conchali) ?? "";
    if (/Conchalí|9,4/.test(limpia) || !limpia.endsWith(PRx.PLUSVALIA_SIN_COMUNA)) F("9.1 · si el modelo insiste, la plusvalía de la comuna igual llega a la pantalla");
    if (typeof TU.ejecutarTurno === "function") {
      const falso9 = (json: unknown) => ({ messages: { stream: () => ({ on: () => undefined, finalMessage: () => Promise.resolve({ usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: "text", text: JSON.stringify(json) }] }) }) } });
      const r9 = await TU.ejecutarTurno({ md: leer("src/lib/franco-conversa/criterio-de-franco.md"), partes: { fija: "F", variable: "V" }, pregunta: "¿Qué comuna me recomiendas?", perfil: {}, plazoMs: 60000,
        cliente: falso9({ fila: "F11", respuesta: conchali }) }).catch((e: Error) => ({ error: e.message }));
      if (r9.error || /Conchalí|9,4/.test(r9.visible ?? "")) F(`9.1 · la plusvalía de una comuna llega a la pantalla aunque el modelo insista (${r9.error ?? r9.visible})`);
      // 9.2 · «créditos», nunca «análisis»; la ambigua de «¿Cuánto cuesta?» siempre con «¿Cuánto cobra Franco?» y opciones cortas.
      const r9b = await TU.ejecutarTurno({ md: leer("src/lib/franco-conversa/criterio-de-franco.md"), partes: { fija: "F", variable: "V" }, pregunta: "¿Cuánto cuesta?", perfil: {}, plazoMs: 5000,
        cliente: falso9({ fila: "ambigua", respuesta: "¿Qué quieres saber?", opciones: ["¿Cuánto cuesta un depto que conviene?", "¿Cuánto cuesta ver un depto?", "¿Con cuánta plata se parte para comprar un depto usado en Santiago?"] }) }).catch(() => null);
      if (!r9b || !r9b.opciones?.includes("¿Cuánto cobra Franco?") || r9b.opciones.some((o: string) => o.length > 40)) F("9.2 · la ambigua de «¿Cuánto cuesta?» no lleva «¿Cuánto cobra Franco?» o trae opciones largas");
    }
    if (/an[aá]lisis/i.test(leer("src/lib/franco-conversa/precios.ts").split("return `")[1] ?? "x análisis") || !TUx.ANALISIS?.test("usa 1 análisis")) F("9.2 · lo que el chat toma de los precios dice «análisis», o el turno no lo caza");
    // 9.3 · Lo que ya se sabe no se pregunta: lo que la persona escribió, el perfil y la pregunta que la bandeja del paso ya hace.
    const filas9 = CRx.filasDelCriterio?.(leer("src/lib/franco-conversa/criterio-de-franco.md")) ?? [];
    const filaDe9 = (d: RegExp) => filas9.find((x: { devuelve?: string }) => x.devuelve && d.test(x.devuelve));
    const boletas = filaDe9(/^¿Hace cuánto trabajas con boletas/), comparar = filaDe9(/^¿Quieres comparar con otra comuna/), conQuien = filaDe9(/^¿Comprarías con alguien/), plata = filaDe9(/^¿Hasta cuánto puedes poner/);
    if (!boletas || CRx.preguntaDeVuelta(boletas, {}, [], ["Trabajo con boletas hace un año, ¿me dan crédito?"]) !== null || CRx.preguntaDeVuelta(boletas, {}, [], ["Trabajo con boletas, ¿me dan crédito?"]) === null) F("9.3 · Franco pregunta hace cuánto trabaja con boletas a quien ya lo dijo (o ya no lo pregunta nunca)");
    if (!comparar || CRx.preguntaDeVuelta(comparar, {}, []) !== null) F("9.3 · con la plusvalía por comuna apagada, Franco invita a comparar comunas");
    if (!conQuien || CRx.preguntaDeVuelta(conQuien, { compra: "solo" }, []) !== null) F("9.3 · Franco pregunta si compraría con alguien a quien ya lo dijo en Tus números");
    if (!plata || CRx.preguntaDeVuelta(plata, {}, [], ["¿Está mal poner plata?"], "aporte") !== null) F("9.3 · en Tus deptos, Franco repite la pregunta de la plata al mes que hace la bandeja");
    if (!/dichoPorLaPersona: historialValido\(b\.historial\)\.map\(\(t\) => t\.q\), paso,/.test(leer("src/app/api/asesoria/preguntar/route.ts"))) F("9.3 · la ruta no le pasa al turno lo que la persona ya escribió ni el paso");
    // 9.4 · Un solo puente.
    if (L.puenteTrasRespuesta?.("Sí, se puede.", "¿Hace cuánto?", "objetivo", {}) !== null || L.puenteTrasRespuesta?.("Marca tus comunas en el mapa.", null, "donde", {}) !== null || L.puenteTrasRespuesta?.("Se mira depto por depto.", null, "objetivo", {}) == null) F("9.4 · el puente se suma a una respuesta que ya devuelve al paso (o ya no sale nunca)");
    // 9.5 · Sin la tarjeta del cap rate ni «Ahora tus números, con rangos».
    if (/data-asesoria="cap-rate"/.test(app) || /con rangos/.test(leer("src/lib/asesoria/copy.ts"))) F("9.5 · vuelve la tarjeta del cap rate por comuna o «Ahora tus números, con rangos»");
    // 9.6 · La bandeja no tapa un mensaje nuevo: espera encogida un momento de lectura, y no se abre sola si la persona está escribiendo.
    if (L.lecturaMs?.("") !== 1200 || L.lecturaMs?.(Array(40).fill("x").join(" ")) !== 4000) F("9.6 · el momento de lectura no va de 1,2 a 4 segundos");
    if (!/const PASOS_CON_MENSAJE: readonly Paso\[\] = \["objetivo", "numeros", "aporte", "lupa"\];/.test(app) || !/setBandejaAbierta\(false\);\s*const texto = hojaRef\.current/.test(app) || !/if \(!preguntandoRef\.current\) setBandejaAbierta\(true\); \}, lecturaMs\(texto\)\)/.test(app)) F("9.6 · la bandeja tapa el mensaje nuevo de Franco (no espera encogida)");
    // 9.7 · Con chips se avanza al tocar; «Siguiente», para los campos escritos y lo que espera algo más.
    const tus9 = (band.split("export function PreguntaUna(")[1] ?? "").split("\nexport function ")[0];
    for (const d of ["num-tipoRenta", "num-renta", "num-deudas", "num-preaprobado"]) if (!new RegExp(`alAvanzar\\(\\); \\}\\} dato="${d}"`).test(tus9)) F(`9.7 · el chip «${d}» no avanza al tocar`);
    if (!/const CON_CAMPO: readonly ClavePregunta\[\] = \["renta", "edad", "pie", "deudas"\];/.test(app) || !/principal=\{conSiguiente\(kPregunta\) \? \{ texto: "Siguiente"/.test(app)) F("9.7 · «Siguiente» sale también en las preguntas de solo chips");
    // 9.8 · Miles al escribir y el equivalente siempre a la vista.
    const fm = L.formatearMiles;
    if (fm?.("2500000", 7)?.valor !== "2.500.000" || fm?.("2.5000", 5)?.valor !== "25.000" || fm?.("2.5000", 5)?.caret !== 5) F("9.8 · el monto no lleva los miles mientras se escribe (o el cursor salta)");
    if (!/equivalente=\{enUF\} placeholder="Tu renta líquida al mes"/.test(tus9) || !/\.as-campo-monto-eq \{ flex-shrink: 0;/.test(css)) F("9.8 · el equivalente no se ve siempre o se puede cortar");
    // 9.9 · El tope una sola vez: la tarjeta sin las barras; el detalle, en «¿Cómo lo calculé?».
    const tarjeta9 = (app.split("function TarjetaTope(")[1] ?? "").split("\nfunction ")[0];
    if (/tope-\$\{f\.clave\}|fUF\(f\.valor\)/.test(tarjeta9) || !/\{!cero && <TopeDetalle cap=\{cap\} \/>\}/.test(app) || /data-asesoria="linea-tope">\{lineaFin\}/.test(app)) F("9.9 · el cierre de Tus números dice el tope más de una vez");
    // 9.10 · El aporte: «$300.000 o más» también con el plazo de la persona, y el plazo del mapa el mismo de la capacidad.
    if (!/out\[m\] = m >= ALTO_MAXIMO && plazo === 30 \? alcanzanBase\.length : r \? contarEn/.test(app) || !/const plazo = \(cap \? plazoDeMascara\(cap\.plazo\)/.test(app)) F("9.10 · «$300.000 o más» cuenta sin el plazo de la persona (el salto de 51 a 166)");
    // 9.11 · El financiamiento que no mueve el tope lo dice en una línea.
    if (L.FIN_SIN_EFECTO !== "Con tu renta el tope no cambia; con más renta o sumando la de alguien, sí." || typeof L.financiamientoSinEfecto !== "function" || !/data-asesoria="nota-fin-sin-efecto"/.test(band)) F("9.11 · el financiamiento que no cambia el tope no lo dice");
    else {
      const nR = { tipoRenta: "contrato", renta: "r1", montos: { renta: 1_000_000, edad: 35 }, compra: "solo", edad: "e2", pie: "p3", financiamiento: 80, deudas: "d0", preaprobado: "no" };
      if (!L.financiamientoSinEfecto(nR, 90, { tasaPct: 4.1, uf: 39_700 }) || L.financiamientoSinEfecto({ ...nR, montos: { renta: 6_000_000, edad: 35 }, renta: "r5" }, 90, { tasaPct: 4.1, uf: 39_700 })) F("9.11 · «sin efecto» no distingue cuando la renta limita");
    }
    // 9.12 · La plata al mes, una sola: el aporte manda en el chat y en Mi perfil; la cuota, para lo guardado antes.
    if (!/const plataMes = typeof p\.aporte === "number" && p\.aporteLibre !== true \? \(p\.aporte as number\) : cap\.cuotaPieCLP;/.test(datos9) || !/f\.aporte_mensual_clp != null \? Number\(f\.aporte_mensual_clp\) : chips/.test(leer("src/lib/asesoria/mi-perfil-servidor.ts"))) F("9.12 · la plata al mes no sale del aporte");
    // 9.13 · El desenfoque bien puesto: en la zona bajo la barra de pasos, solo con un mensaje completo a la vista, y sin desenfoque en el computador.
    if (!/<div ref=\{zonaRef\} className="as-zona"/.test(app) || app.indexOf('className="as-zona"') < app.indexOf("<Etapas paso={e.paso} />")) F("9.13 · la bandeja y su velo no viven bajo la barra de pasos (desenfocan el encabezado)");
    if (!/\.as-zona \{ position: relative;/.test(css) || !/\.as-zona\[data-llena="1"\] \.as-bandeja-velo \{ display: none; \}/.test(css) || !/@media \(min-width: 768px\) \{ \.as-bandeja-velo \{ backdrop-filter: none;/.test(css) || /max-height: calc\(100% - 24px\); margin: 0;/.test(css)) F("9.13 · el desenfoque deja una franja gris arriba o se aplica en el computador");
    if (!/const lleno = !ultimo \|\| zona\.clientHeight - natural < ultimo\.offsetHeight \+ MARGEN_MENSAJE;/.test(app)) F("9.13 · la bandeja no ocupa toda la zona cuando no cabe un mensaje entero");
    // 9.14 · En el computador la bandeja va en el flujo del panel (sin velo), el hilo cede primero y no se asoma cortado, y el campo de
    //        preguntar se esconde mientras la bandeja está abierta: a 1280 × 610 la pregunta quedaba en 62 px con el campo escondido.
    const escritorio = (css.split("/* En el computador la bandeja abierta va en el flujo del panel")[1] ?? "").split("\n}\n")[0];
    if (!/\.as-bandeja\[data-abierta="1"\]:not\(\[data-en-linea\]\) \{ position: relative;/.test(escritorio) || !/\.as-zona \.as-hilo \{ flex: 1 1000 auto; min-height: 0; \}/.test(escritorio)
      || !/\.as-zona\[data-llena="1"\] > \.as-hilo \{ display: none; \}/.test(escritorio) || !/> \.as-preguntar \{ display: none; \}/.test(escritorio)) F("9.14 · en el computador la bandeja abierta queda apretada o el hilo se asoma cortado");
    // ── 10 · EL CUADRO DE ALTO FIJO (cierre de Franco en celular, decisión de Fabrizio, 01-dic-2026) ──
    // Una sola altura por dispositivo: 62 % en el teléfono (una constante), un panel fijo en el computador; ningún paso ni la bandeja la
    // mueven; sin desenfoque sobre el mapa; pegado sobre el teclado; la caja del premio, entera. La medida viva está en la sonda
    // (franco-celular-alto-sonda.ts); acá, lo que la sostiene.
    const fijo = (css.split("/* ── EL CUADRO DE ALTO FIJO")[1] ?? "");
    if ((css.match(/--as-alto-celular:/g) ?? []).length !== 1 || !/\.as-raiz \{ --as-alto-celular: 62%;/.test(fijo)) F("10 · el alto del cuadro en el teléfono no es una sola constante de 62 %");
    if (!/\.as-hoja, \.as-hoja\[data-paso\], \.as-hoja\[data-modo\], \.as-hoja\[data-modo\]\[data-paso\] \{\s*top: auto; bottom: calc\(var\(--as-abajo, 0px\) \+ var\(--as-teclado, 0px\)\);\s*height: min\(calc\(var\(--as-alto-celular\) - var\(--as-abajo, 0px\)\)/.test(fijo)) F("10 · en el teléfono el alto del cuadro cambia según el paso o el modo, o no se pega sobre el teclado");
    if (!/@media \(min-width: 768px\) \{\s*\.as-hoja, \.as-hoja\[data-paso\], \.as-hoja\[data-modo\], \.as-hoja\[data-modo\]\[data-paso\] \{\s*top: 16px; bottom: auto; height: min\(var\(--as-alto-panel\)/.test(fijo)) F("10 · en el computador el panel no tiene alto fijo");
    if (!/\.as-mapa-velo \{ display: none; \}/.test(fijo) || /as-mapa-velo/.test(app)) F("10 · hay desenfoque sobre el mapa");
    if (!/\.as-bandeja-cuerpo \.as-premio \{ position: sticky; bottom: 0;/.test(fijo)) F("10 · la caja del premio puede quedar cortada");
    if (!/hoja\.style\.setProperty\("--as-teclado", `\$\{Math\.round\(tapa\)\}px`\)/.test(app) || !/vv\.addEventListener\("resize", ajustar\)/.test(app)) F("10 · con el teclado abierto, el cuadro no sube sobre él");
    // Lo que va después del bloque no puede volver a darle alto a la hoja.
    if (/\.as-hoja[^{]*\{[^}]*\b(height|max-height|min-height)\s*:/.test(fijo.split("@media (min-width: 768px)")[2] ?? fijo.split(".as-bandeja-cuerpo .as-premio")[1] ?? "")) F("10 · una regla posterior vuelve a cambiar el alto del cuadro");
    // 10.2 · Los dos textos del cierre: la plusvalía sin sonar a que Franco esconde algo, y la reacción al objetivo que pasa directo a Tus números.
    if (!/^Todavía no tengo un dato firme de cuánto ha subido cada comuna/.test(PRx.PLUSVALIA_SIN_COMUNA ?? "") || !PRx.ESCONDE?.test("Cuál ha subido más de valor no te lo digo por ahora.") || PRx.ESCONDE?.test("No te lo puedo asegurar.")) F("10.2 · la plusvalía suena a que Franco esconde algo («no te lo digo por ahora»)");
    if (!/!plusvalia && !analisis && !esconde\) \|\| intentos > REINTENTOS_LARGO\) break;/.test(leer("src/lib/franco-conversa/turno.ts"))) F("10.2 · el turno no pide otra versión cuando suena a que esconde algo");
    if (/Partimos por lo que se puede medir/.test(leer("src/lib/asesoria/copy.ts"))) F("10.2 · vuelve «Partimos por lo que se puede medir: cuánto rinde cada UF»");
    // 10.4 · La frase de la plusvalía va tal cual, aunque el modelo la diga al revés.
    if (TUx.sinPlusvaliaComuna?.("Rinde 5,8 %. Cuál ha subido más de precio todavía no tengo un dato firme: la miro depto por depto.") !== `Rinde 5,8 %. ${PRx.PLUSVALIA_SIN_COMUNA}`) F("10.4 · la frase de la plusvalía no queda tal cual cuando el modelo la invierte");
    // 10.3 · La frase fija de la plusvalía es una posición: no lleva el botón del equipo ni cuenta como pregunta sin respuesta.
    if (typeof TUx.sinRespuestaFirme !== "function" || TUx.sinRespuestaFirme(PRx.PLUSVALIA_SIN_COMUNA ?? "") || TUx.sinRespuestaFirme("Cuál ha subido más de precio todavía no tengo un dato firme: la miro depto por depto.") || !TUx.sinRespuestaFirme("Para eso no tengo una respuesta firme.") || !/const sinRespuesta = !ambigua && sinRespuestaFirme\(json\.respuesta\);/.test(leer("src/lib/franco-conversa/turno.ts"))) F("10.3 · la frase de la plusvalía saca el botón del equipo y se anota como pregunta sin respuesta");
    // 10.5 · Con el alto fijo, cada pregunta parte arriba: el cuerpo de la bandeja vuelve al principio al cambiar de pregunta o de paso.
    if (!/if \(c\) c\.scrollTop = 0;\s*\}, \[preguntaK, e\?\.paso\]\);/.test(app)) F("10.5 · la pregunta siguiente aparece desplazada, sin su título");
  } catch (e) {
    F(`excepción: ${(e as Error).message}`);
  }
  for (const f of fallas) console.log(`  ✗ ${f}`);
  if (!fallas.length) console.log("  ✓ FRANCO-CELULAR verde");
  return { hard: fallas.length };
}

if (require.main === module) void runFrancoCelular().then((r) => process.exit(r.hard ? 1 : 0));
