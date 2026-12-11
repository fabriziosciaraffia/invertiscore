// ─────────────────────────────────────────────────────────────────────────────
// DE LA FICHA A LA CLASIFICACIÓN (05-dic-2026, encargo de Fabrizio «el modelo lee cada frase escrita, el código decide»). El código valida
// la ficha del lector contra el estado y la vuelve la misma `Clasificacion` que `decidir` ya sabe usar:
// · lo que la persona DIJO (datos, corrección, eco, lugar, dormitorios, depto, si pregunta) lo dice la ficha;
// · lo que el código ya contesta solo (los temas, lo que se pregunta de un depto, la opción escrita tal cual) sigue saliendo de las reglas;
// · un dato que contradice uno ya dado sin que la persona diga que corrige se confirma antes de cambiarlo;
// · un lugar o unos dormitorios iguales a los que ya mira no se vuelven a aplicar (el modelo a veces copia lo que está en pantalla);
// · un valor fuera de rango no entra.
// Módulo PURO.
// ─────────────────────────────────────────────────────────────────────────────
import { SALUDO, SOLO_LUGAR, type Clasificacion } from "./clasificar";
import type { EstadoConversacion } from "./estado";
import type { Ficha } from "./ficha";
import { buscarBarrio, buscarLugar, normal, santiagoDe } from "./zona";

const RANGO = { renta: [100_000, 100_000_000], renta2: [100_000, 100_000_000], pieUF: [0, 60_000], edad: [18, 90], deudasCLP: [0, 30_000_000], preaprobadoUF: [100, 60_000], maxUF: [300, 60_000] } as const;
const enRango = (k: keyof typeof RANGO, v: number) => v >= RANGO[k][0] && v <= RANGO[k][1];
const mismos = (a?: number[], b?: number[] | null) => JSON.stringify([...(a ?? [])].sort()) === JSON.stringify([...(b ?? [])].sort());

/** Un porqué o un juicio sobre un depto que la frase nombra («¿por qué vale tanto?», «¿cuál es el truco?», «¿es caro?»). */
/** La frase PIDE un lugar o unos dormitorios (prioridad cero del recorrido, 09-dic-2026): solo entonces lo que leyeron las reglas suma
 *  aunque la ficha no lo traiga. «Trabajo en Providencia» no mueve el mapa; «muéstrame en metro Los Leones» sí. */
export const PIDE_EN_FRASE = /\b(muestra|muestrame|muestreme|mostrar|mostrame|ensena|ensename|busca|buscame|buscar|buscamos|ver|veo|verlos|quiero|dame|cerca|metro|estacion|hay)\b/;
/** La frase nombra el lugar (tanda 6b, B2 con el lector real): alguna palabra con peso del nombre está en la frase. «moneda» nombra La
 *  Moneda; «muéstrame en metro moneda» no nombra Pedro de Valdivia. */
const SIN_PESO = new Set(["de", "del", "la", "las", "los", "el", "metro", "estacion", "san", "santa", "santo", "parque", "plaza", "barrio"]);
export function nombraLugar(texto: string, nombre: string): boolean {
  const t = ` ${normal(texto).replace(/[^a-z0-9]+/g, " ")} `;
  const pal = normal(nombre).replace(/[^a-z0-9]+/g, " ").split(" ").filter((w) => w.length >= 3 && !SIN_PESO.has(w));
  return pal.length ? pal.some((w) => t.includes(` ${w} `)) : t.includes(` ${normal(nombre)} `);
}
const PREGUNTA_SOBRE_UNO = /\b(por ?q(ue)?|x ?q|como se|caro|barat[oa]|truco|vale (tanto|la pena)|malo|conviene|q(ue)? onda)\b/;
export function clasificacionDeFicha(f: Ficha, reglas: Clasificacion, e: EstadoConversacion, uf: number, texto: string): Clasificacion {
  // Escribió tal cual una de las opciones en pantalla: eso es un toque, y lo resuelven las reglas.
  if (reglas.opcion) return reglas;
  const c: Clasificacion = { ...reglas, datos: {} };
  // El filtro es una copia: borrarle el techo a la ficha no se lo borra a las reglas (el bloque del mínimo y el máximo las lee abajo).
  if (reglas.filtro) c.filtro = { ...reglas.filtro };
  delete c.confirmar; delete c.eco; delete c.corrige; delete c.ambiguo;

  // LOS DATOS: los que la ficha afirma, y nada más (la ficha manda sobre lo que las reglas creyeron ver).
  const pesos = (v: number, u: string) => (u === "uf" ? Math.round(v * uf) : Math.round(v));
  const enUF = (v: number, u: string) => (u === "uf" ? Math.round(v) : Math.round(v / uf));
  for (const d of f.datos) {
    if (d.clave === "renta" && enRango("renta", pesos(d.valor, d.unidad))) c.datos.renta = pesos(d.valor, d.unidad);
    if (d.clave === "renta2" && enRango("renta2", pesos(d.valor, d.unidad))) c.datos.renta2 = pesos(d.valor, d.unidad);
    if (d.clave === "pie" && enRango("pieUF", enUF(d.valor, d.unidad))) { c.datos.pieUF = enUF(d.valor, d.unidad); c.piePesos = d.unidad === "pesos" && d.valor > 0; if (c.piePesos) c.pieCLP = Math.round(d.valor); }
    if (d.clave === "deudas" && enRango("deudasCLP", pesos(d.valor, d.unidad))) c.datos.deudasCLP = pesos(d.valor, d.unidad);
    if (d.clave === "edad" && enRango("edad", Math.round(d.valor))) c.datos.edad = Math.round(d.valor);
    if (d.clave === "preaprobacion" && enRango("preaprobadoUF", enUF(d.valor, d.unidad))) c.datos.preaprobadoUF = enUF(d.valor, d.unidad);
    if (d.clave === "tope_precio" && enRango("maxUF", enUF(d.valor, d.unidad))) c.filtro = { ...(c.filtro ?? {}), maxUF: enUF(d.valor, d.unidad) };
  }
  // UNA NEGATIVA Y UN DATO EN LA MISMA FRASE (tanda 3b, punto 3): el lector real lee «no te doy mi sueldo, pero tengo 40 millones de pie»
  // como «rechaza», sin el pie. Si la frase niega y no trae datos en la ficha, los que leyeron las reglas valen (menos el que niega).
  const pa = e.preguntaAbierta?.tipo === "dato" ? e.preguntaAbierta.clave : null;
  if (f.intencion === "rechaza" && !f.datos.length && Object.keys(reglas.datos).length) {
    const fuera = new Set<string>([...(reglas.niega ?? []), ...(pa ? [pa] : [])]);
    const r = reglas.datos;
    if (r.pieUF != null && !fuera.has("pie")) { c.datos.pieUF = r.pieUF; if (reglas.piePesos) { c.piePesos = true; if (reglas.pieCLP) c.pieCLP = reglas.pieCLP; } }
    if (r.renta != null && !fuera.has("renta")) c.datos.renta = r.renta;
    if (r.edad != null && !fuera.has("edad")) c.datos.edad = r.edad;
    if (r.deudasCLP != null && !fuera.has("deudas")) c.datos.deudasCLP = r.deudasCLP;
  }
  // Y la negativa, aunque la frase traiga datos: la pregunta abierta es lo que no da (la ficha dice «rechaza» o las reglas lo leyeron).
  if (f.intencion === "rechaza" && pa && Object.keys(c.datos).length && !(pa in c.datos)) c.niega = Array.from(new Set([...(c.niega ?? []), pa as never]));
  // Lo que aparta al mes (ronda 10, sin-pie): si el lector lo anotó como renta o como pie, no lo es.
  if (reglas.ahorroMes != null) {
    const a = reglas.ahorroMes, cerca = (x: number) => Math.abs(x - a) <= Math.max(2, a * 0.05);
    if (c.datos.renta != null && cerca(c.datos.renta)) delete c.datos.renta;
    if (c.datos.pieUF != null && Math.abs(c.datos.pieUF - a / uf) <= Math.max(1, (a / uf) * 0.15)) { delete c.datos.pieUF; delete c.piePesos; delete c.pieCLP; }
  }
  // La preaprobación se anota solo si la persona la afirma (ronda 12, apurado): «¿el banco presta 79 millones entonces?» es una
  // pregunta, y «ya ok, 75 millones entonces» repite la cifra que Franco acaba de decir. Ninguna de las dos es una preaprobación.
  if (c.datos.preaprobadoUF != null) {
    const pre = c.datos.preaprobadoUF, cerca = (x?: number | null) => x != null && x > 0 && Math.abs(x - pre) <= Math.max(5, x * 0.03);
    const preguntadaPre = e.preguntaAbierta?.tipo === "dato" && e.preguntaAbierta.clave === "preaprobado";
    const dicha = cerca(e.tope?.creditoUF) || cerca(e.tope?.uf) || (e.ufDichas ?? []).some(cerca);
    if (!preguntadaPre && (dicha || (f.pregunta && !/aprob/i.test(texto)))) delete c.datos.preaprobadoUF;
  }
  if (f.tipo_renta) c.datos.tipoRenta = f.tipo_renta;
  if (f.compra) c.datos.compra = f.compra;
  else if (c.datos.renta2 != null) c.datos.compra = "dos";
  if (!f.datos.some((d) => d.clave === "tope_precio") && c.filtro) delete c.filtro.maxUF;
  // MÍNIMO Y MÁXIMO (06-dic-2026, pasada de Fabrizio): el lector solo conoce «tope_precio» y anotó «más de UF 1.980» como techo. El precio
  // lo decide el código: lo que leyeron las reglas manda sobre la ficha.
  if (reglas.filtro?.minUF != null || reglas.filtro?.maxUF != null) {
    c.filtro = { ...(c.filtro ?? {}) };
    delete c.filtro.minUF; delete c.filtro.maxUF;
    if (reglas.filtro.minUF != null) c.filtro.minUF = reglas.filtro.minUF;
    if (reglas.filtro.maxUF != null) c.filtro.maxUF = reglas.filtro.maxUF;
  }
  // Un monto que podía ser pesos o UF lo preguntan las reglas: se mantiene solo si la ficha también vio ese pie.
  if (reglas.ambiguo && c.datos.pieUF != null) { c.ambiguo = reglas.ambiguo; delete c.datos.pieUF; }

  // LA CORRECCIÓN y LA CONTRADICCIÓN: lo que dice que corrige se cambia; lo que cambia un dato sin decirlo, se confirma antes.
  const corr = new Set<string>(f.corrige.map((k) => (k === "deudas" ? "deudas" : k)));
  const corrige: Array<"renta" | "pie" | "edad" | "deudas"> = [];
  const ultimo = e.ultimoDato;
  const preguntada = e.preguntaAbierta?.tipo === "dato" || e.preguntaAbierta?.tipo === "aclarar" ? e.preguntaAbierta.clave : null;
  const pares: Array<["renta" | "pie" | "edad" | "deudas", number | undefined]> = [["renta", c.datos.renta], ["pie", c.datos.pieUF], ["edad", c.datos.edad], ["deudas", c.datos.deudasCLP]];
  for (const [k, v] of pares) {
    if (v == null) continue;
    const antes = e.perfil[k]?.valor as number | undefined;
    if (antes == null || Math.abs(antes - v) <= Math.max(1, Math.abs(antes) * 0.005)) continue;
    if (corr.has(k) || ultimo === k || preguntada === k) { corrige.push(k); continue; }
    if (!c.confirmar) c.confirmar = { clave: k, valor: v };
    if (k === "renta") delete c.datos.renta; else if (k === "pie") delete c.datos.pieUF; else if (k === "edad") delete c.datos.edad; else delete c.datos.deudasCLP;
  }
  if (corrige.length) c.corrige = corrige;
  // Repetir la cifra que Franco acaba de decir es un acuse, no un dato.
  if (f.eco && !Object.keys(c.datos).length) c.eco = reglas.eco ?? texto.match(/\d[\d.,]*/)?.[0] ?? "esa cifra";

  // EL LUGAR: el que la ficha nombra (el que ya mira no se vuelve a aplicar); sin lugar en la ficha, no se mueve el mapa.
  const actual = e.mirando.lugar?.nombre ?? null;
  delete c.lugar; delete c.lugarFuera; delete c.barrio; delete c.otroLugar;
  // EL LUGAR DE LA FICHA TIENE QUE ESTAR EN LA FRASE (tanda 6b, grave, dos veces en el preview con el lector real): con «Franco le ofreció
  // buscar en Pedro de Valdivia» en su contexto, el lector anotaba ese lugar para «Muéstrame en metro moneda», y el código lo tomaba como
  // un sí a la oferta. Si la frase no lo nombra, mandan las reglas cuando leyeron un lugar en ella; si es el ofrecido o el que ya mira, es
  // contexto copiado y no cuenta; si no, vale (el lector entiende «stgo» o un barrio mal escrito mejor que las reglas).
  const pendiente = e.preguntaAbierta && "lugar" in e.preguntaAbierta ? (e.preguntaAbierta as { lugar?: string }).lugar ?? null : null;
  let lugarFicha = f.lugar;
  if (lugarFicha && !nombraLugar(texto, lugarFicha)) {
    if (reglas.lugar) lugarFicha = reglas.lugar.nombre;
    else if (reglas.lugarFuera) lugarFicha = reglas.lugarFuera.nombre;
    else if ([pendiente, actual].some((x) => x && normal(x) === normal(lugarFicha!))) lugarFicha = null;
  }
  if (lugarFicha) {
    const nf = normal(lugarFicha);
    if (reglas.lugar && nf.includes(normal(reglas.lugar.nombre))) { c.lugar = reglas.lugar; if (reglas.otroLugar) c.otroLugar = reglas.otroLugar; }
    else {
      const bl = buscarLugar(lugarFicha);
      if (bl?.lugar) c.lugar = bl.lugar;
      else if (bl?.motivo === "fuera" || bl?.motivo === "otra_ciudad") c.lugarFuera = { nombre: bl.nombre!, motivo: bl.motivo };
      // «Moneda» en la ficha y La Moneda en las reglas (la frase dice «metro moneda»): es la estación, no un barrio que no ubica.
      else if (reglas.lugar) { c.lugar = reglas.lugar; if (reglas.otroLugar) c.otroLugar = reglas.otroLugar; }
      else { const b = buscarBarrio(lugarFicha) ?? buscarBarrio(`barrio ${lugarFicha}`); if (b) c.barrio = b; }
    }
    // «Santiago» en la ficha (punto 5): la comuna solo si la frase lo dice; toda la ciudad sale de la zona y lo suelto se pregunta.
    const stgo = c.lugar?.tipo === "comuna" && c.lugar.nombre === "Santiago" ? santiagoDe(texto) : null;
    if (stgo === "ciudad") { delete c.lugar; c.salirZona = true; }
    else if (stgo === "duda") { delete c.lugar; c.santiagoDuda = true; }
    if (c.lugar && actual && c.lugar.nombre === actual && !reglas.lugar) delete c.lugar;
  } else if (PIDE_EN_FRASE.test(normal(texto))) {
    // SIN LUGAR EN LA FICHA (prioridad cero, 09-dic-2026): con «¿Cómo recibes tus ingresos?» pendiente, el lector a veces no anota el lugar
    // de «muéstrame en metro Los Leones» y el código repetía la pregunta. Si la frase pide y las reglas leyeron el lugar en ella, vale.
    if (reglas.lugar && reglas.lugar.nombre !== actual) { c.lugar = reglas.lugar; if (reglas.otroLugar) c.otroLugar = reglas.otroLugar; }
    else if (reglas.lugarFuera) c.lugarFuera = reglas.lugarFuera;
  }
  // «¿Por qué me sale 0?» sobre el lugar que ya mira (clasificar › T_CERO): el código lo contesta con ese lugar, aunque la ficha no lo nombre.
  if (reglas.preguntaZona === "cuantos" && !c.lugar && reglas.lugar && actual === reglas.lugar.nombre) c.lugar = reglas.lugar;
  // LOS DORMITORIOS: los que pide; los que ya están filtrados no se vuelven a aplicar.
  // Sin dormitorios en la ficha, los que las reglas leyeron en una frase que pide (prioridad cero, igual que el lugar).
  const dorm = f.dormitorios ?? (PIDE_EN_FRASE.test(normal(texto)) ? reglas.filtro?.dormitorios ?? null : null);
  if (dorm && !mismos(dorm, e.mirando.filtro.dormitorios)) c.filtro = { ...(c.filtro ?? {}), dormitorios: dorm };
  else if (c.filtro) delete c.filtro.dormitorios;
  if (c.filtro && !Object.keys(c.filtro).filter((k) => (c.filtro as Record<string, unknown>)[k] != null).length) delete c.filtro;

  // EL DEPTO: el número de la ficha (la ficha vio la pantalla); sin depto en la ficha, las referencias de las reglas a uno se quitan.
  const n = f.depto;
  // «¿Cuál de los 3 es más barato?» no nombra uno: el criterio se queda.
  if (n == null) { if (c.sobreTres && "n" in c.sobreTres) delete c.sobreTres; delete c.porQueN; if (c.sobreDepto && c.sobreDepto.n != null && !c.sobreDepto.id) delete c.sobreDepto; if (c.invertir?.n != null) c.invertir = {}; }
  else {
    if (c.sobreDepto) c.sobreDepto = { ...c.sobreDepto, n, id: c.sobreDepto.n === n ? c.sobreDepto.id : undefined };
    if (c.invertir) c.invertir = { n };
    if (c.sobreTres && "n" in c.sobreTres) c.sobreTres = { n };
  }
  // «Quiero invertir en Ñuñoa» (capa con gasto del banco, tanda 2, MG-60): el lector real lo lee quiere_invertir, pero sin un depto y con un
  // lugar (sin depto abierto ni una propuesta pendiente) es invertir en una zona: ver el mapa ahí, no «¿de cuál depto?».
  const enZona = n == null && !!c.lugar && !e.mirando.deptoAbierto && e.preguntaAbierta?.tipo !== "propuesta";
  if (f.intencion === "quiere_invertir" && !c.invertir && !enZona) c.invertir = n != null ? { n } : {};
  if (n != null && !c.sobreDepto && !c.invertir && !c.porQue && !(c.sobreTres && "criterio" in c.sobreTres)) c.sobreTres = { n };

  // SÍ, NO, DESPEDIDA: lo que hace la frase, si no viene con una pregunta (la pregunta se contesta primero y la propuesta sigue abierta).
  const hayDatos = Object.keys(c.datos).length > 0;
  if (!f.pregunta && !hayDatos && e.preguntaAbierta) {
    if (f.intencion === "acepta") c.si = true;
    if (f.intencion === "rechaza") c.no = true;
  }
  if (f.pregunta || hayDatos) { if (!reglas.si) delete c.si; if (!reglas.no || hayDatos) delete c.no; }
  if (f.intencion === "se_despide" && !f.pregunta) c.cierre = true;
  else if (f.pregunta) delete c.cierre;
  if (f.al_contado && !(c.temas ?? []).includes("contado")) c.temas = [...(c.temas ?? []), "contado"];

  // LA PREGUNTA: si la ficha ve una y el código no la sabe contestar solo, va a la duda; si la ficha no ve ninguna, no hay duda.
  // «¿Y en Maipú?» (ronda 8, fuera): un lugar que las reglas leyeron sin duda lo contesta el código moviendo el mapa.
  // Solo si la frase no dice nada más que el lugar: una pregunta de verdad sobre el lugar («¿en Ñuñoa hay buenos colegios?») sigue a la duda.
  const nombreLugar = c.lugar?.nombre ?? c.lugarFuera?.nombre ?? null;
  const lugarSolo = !reglas.duda && !!nombreLugar && SOLO_LUGAR.test(normal(texto).replace(/[¿?¡!.,;:]/g, " ").replace(normal(nombreLugar), " "));
  const contestaElCodigo = !!(c.temas?.length || c.sobreDepto || c.porQue || c.preguntaZona || c.sobreTres || c.masBarato || c.comparaZonas || c.ahorroMes != null || c.pideTope || c.invertir || lugarSolo);
  // Ronda 9 (pregunton): «¿por qué el 2 vale casi 3.900 UF siendo de 1 dormitorio?» recibía la ficha del 2, tres turnos seguidos, sin
  // respuesta. Nombrar un depto de sus 3 no contesta un porqué sobre él: el código lo muestra y la duda contesta.
  const soloLoNombra = !!(c.sobreTres && "n" in c.sobreTres) && !c.temas?.length && !c.sobreDepto && !c.porQue && !c.invertir;
  const preguntaSobreUno = !!f.pregunta && soloLoNombra && PREGUNTA_SOBRE_UNO.test(normal(texto));
  // La duda sale solo si la ficha trae una pregunta: un saludo que el lector anotó como pregunta no lo es (punto 3, 05-dic-2026).
  if (!f.pregunta || SALUDO.test(normal(f.pregunta).replace(/[¿?¡!.,;:]/g, " ").replace(/\s+/g, " ").trim())) delete c.duda;
  else if (!c.duda && (!contestaElCodigo || preguntaSobreUno)) c.duda = { texto, sobre: null };
  return c;
}
