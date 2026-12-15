// ─────────────────────────────────────────────────────────────────────────────
// Tier PRECIO-BAJO-RADIO (11-dic-2026, 0 tokens; decisión de Fabrizio; diseño en docs/motor/avisos-mal-publicados-diseno.md §6.1).
// El aviso cuyo precio/m² queda bajo 0,6× el de las ventas de su radio, con 10 o más comparables, sale del mapa igual que el arriendo
// sospechoso: el mismo predicado en cada función SQL que filtra `ae.arriendo_sospechoso is not true`, en la línea siguiente
// (migración 20261214_avisos_precio_bajo_radio, aplicada el 11-dic-2026).
//
// Lee la ÚLTIMA definición de cada función en supabase/migrations (no la primera: los catch-tests de antes leían migraciones viejas y
// borrar el filtro en una posterior no los ponía rojos). Una función se identifica por su nombre y su número de argumentos, porque
// conviven sobrecargas; un `drop function` la saca. Los comentarios `--` del cuerpo no cuentan.
//
//   1 · TODA FUNCIÓN QUE FILTRA EL ARRIENDO SOSPECHOSO FILTRA EL PRECIO BAJO EL RADIO: el predicado exacto, armado con las constantes del
//       espejo, una sola vez, en la línea que sigue a `ae.arriendo_sospechoso is not true`. Las dos sobrecargas viejas en `language sql`
//       (deptos_candidatos con 7 argumentos, deptos_conteo con 5) quedan fuera con su motivo, y a cambio se exige que ninguna llamada de
//       src las use (toda llamada a esas dos RPC pasa `plazo`).
//   2 · LAS TRECE ESTÁN: piso de cobertura. Si el extractor no encuentra una de las trece con el predicado, falla (un cero que no
//       distingue «no corrió» no es una medición).
//   3 · `is not true`, NO `not (...)`: un aviso sin radio (venta NULL) da NULL y tiene que quedarse.
//   4 · ESPEJO SQL ≡ TS: el predicado se arma con PRECIO_BAJO_RADIO_FACTOR y PRECIO_BAJO_RADIO_MIN_N; si una cambia sin la otra, ni las
//       funciones ni la vista lo traen.
//   5 · LA FUNCIÓN PURA: precioBajoRadio con n 9 → nada; n 10 y razón 0,59 → marca; razón 0,60 exacta → nada; sin venta, sin m² o sin
//       precio del radio → nada.
//   6 · EN LAS `_str` EL PREDICADO VA ANTES DEL CUPO: dentro de la subconsulta del row_number, para que el cupo de «los más baratos» pase
//       al siguiente y no lo ocupe un precio mal escrito.
//   7 · LA LISTA INTERNA NO SE ABRE: la vista avisos_precio_bajo_radio va con security_invoker, revoke a anon y authenticated, y el mismo
//       predicado.
//   8 · LAS ALTERNATIVAS DE INVIERTE CON FRANCO, CON LA MISMA REGLA (12-dic-2026; migración 20261215_alternativas_precio_bajo_radio,
//       aplicada por Claude el 12-dic-2026): `invierte_alternativas` no filtra el arriendo sospechoso, así que §1 no la ve. Su última
//       definición trae el predicado con SUS alias (ev, c_sp), armado con las mismas dos constantes del espejo, una sola vez, con
//       `is not true`, y ya no trae el corte viejo (0,65 del precio/m², sin mínimo de ventas).
//
// ACTA DE MUTACIONES (11-dic-2026): `node --import tsx scripts/eval/golden/precio-bajo-radio-mutaciones.ts` copia las migraciones y el
// espejo a una carpeta temporal, aplica cada mutación ahí y exige el rojo esperado. No edita el repo ni asigna exports (tsx los emite
// como getters sin setter y la asignación se ignora en silencio).
// Solo:  node --env-file=.env.local --import tsx scripts/eval/golden/precio-bajo-radio-catch-test.ts
// ─────────────────────────────────────────────────────────────────────────────
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const RAIZ = join(__dirname, "..", "..", "..");

/** Las trece funciones que esconden el arriendo sospechoso (catálogo del 11-dic-2026), con su número de argumentos. */
// ⚠ ACTA (15-dic-2026, merge de master en claude/recorrido-p1): la regla de Comprar (migraciones 20261216_regla_comprar_2_*, aplicadas
// en producción el 13-dic-2026) borró ocho de estas funciones y las volvió a crear con un argumento más, `regla boolean default false`.
// Cambia solo el número de argumentos con que se las busca; lo que se vigila (el predicado en cada una) sigue igual.
export const TRECE: ReadonlyArray<readonly [string, number]> = [
  ["asesoria_candidatos", 4], ["deptos_candidatos", 9], ["deptos_conteo", 7], ["explorar_mapa", 5], ["explorar_mapa_todos", 4],
  ["explorar_negociar", 4], ["explorar_pines", 8], ["explorar_universo_liviano", 7], ["guia_candidatos", 10], ["inmediato_candidatos", 6],
  ["inmediato_candidatos_str", 6], ["semanal_candidatos", 7], ["semanal_candidatos_str", 6],
];

/** Las sobrecargas viejas en `language sql`: siguen en la base, filtran el arriendo sospechoso y no el precio. Ningún llamador de src. */
export const EXCEPCIONES: Record<string, string> = {
  "deptos_candidatos/7": "sobrecarga vieja en language sql (sin plazo); src siempre llama con plazo",
  "deptos_conteo/5": "sobrecarga vieja en language sql (sin plazo); src siempre llama con plazo",
};

/** El predicado exacto, armado con las constantes del espejo. */
export function predicado(factor: number, minN: number): string {
  return `and (coalesce((ae.venta->>'n')::numeric, 0) >= ${minN} and (ae.venta->>'precioM2UF')::numeric > 0 and sp.superficie_m2 > 0 and ae.precio_uf < ${factor} * (ae.venta->>'precioM2UF')::numeric * sp.superficie_m2) is not true`;
}

/** El mismo predicado con los alias de invierte_alternativas (ev = avisos_evaluados, c_sp = scraped_properties). */
export function predicadoAlternativas(factor: number, minN: number): string {
  return `and (coalesce((ev.venta->>'n')::numeric, 0) >= ${minN} and (ev.venta->>'precioM2UF')::numeric > 0 and c_sp.superficie_m2 > 0 and ev.precio_uf < ${factor} * (ev.venta->>'precioM2UF')::numeric * c_sp.superficie_m2) is not true`;
}

type Def = { nombre: string; nargs: number; archivo: string; cuerpo: string };

/** Separa una lista de argumentos por las comas de nivel cero. */
function contarArgs(lista: string): number {
  const t = lista.trim();
  if (!t) return 0;
  let prof = 0, n = 1;
  for (const ch of t) {
    if (ch === "(" || ch === "[") prof++;
    else if (ch === ")" || ch === "]") prof--;
    else if (ch === "," && prof === 0) n++;
  }
  return n;
}

/** El paréntesis que cierra el que abre en `desde` (que apunta a un "("). */
function cierre(s: string, desde: number): number {
  let prof = 0;
  for (let i = desde; i < s.length; i++) {
    if (s[i] === "(") prof++;
    else if (s[i] === ")") { prof--; if (prof === 0) return i; }
  }
  return -1;
}

/** El cuerpo sin comentarios de línea, para que la prosa no satisfaga al guard. */
export function sinComentarios(s: string): string {
  return s.split("\n").map((l) => l.replace(/--.*$/, "")).join("\n");
}

/** La última definición vigente de cada función (nombre/nargs), recorriendo las migraciones en orden. */
export function ultimasDefiniciones(raiz: string): Map<string, Def> {
  const dir = join(raiz, "supabase", "migrations");
  const archivos = readdirSync(dir).filter((f) => f.endsWith(".sql") && statSync(join(dir, f)).isFile()).sort();
  const vigentes = new Map<string, Def>();
  for (const archivo of archivos) {
    const s = readFileSync(join(dir, archivo), "utf8").replace(/\r\n/g, "\n");
    const eventos: Array<{ pos: number; hacer: () => void }> = [];
    for (const m of s.matchAll(/create\s+(?:or\s+replace\s+)?function\s+public\.(\w+)\s*\(/gi)) {
      const abre = (m.index ?? 0) + m[0].length - 1;
      const cierra = cierre(s, abre);
      if (cierra < 0) continue;
      const nargs = contarArgs(s.slice(abre + 1, cierra));
      const tagM = /\bas\s+(\$[A-Za-z_]*\$)/i.exec(s.slice(cierra));
      if (!tagM) continue;
      const iniCuerpo = cierra + (tagM.index ?? 0) + tagM[0].length;
      const fin = s.indexOf(tagM[1], iniCuerpo);
      if (fin < 0) continue;
      const def: Def = { nombre: m[1].toLowerCase(), nargs, archivo, cuerpo: s.slice(iniCuerpo, fin) };
      eventos.push({ pos: m.index ?? 0, hacer: () => vigentes.set(`${def.nombre}/${def.nargs}`, def) });
    }
    for (const m of s.matchAll(/drop\s+function\s+(?:if\s+exists\s+)?public\.(\w+)\s*\(/gi)) {
      const abre = (m.index ?? 0) + m[0].length - 1;
      const cierra = cierre(s, abre);
      if (cierra < 0) continue;
      const clave = `${m[1].toLowerCase()}/${contarArgs(s.slice(abre + 1, cierra))}`;
      eventos.push({ pos: m.index ?? 0, hacer: () => vigentes.delete(clave) });
    }
    eventos.sort((a, b) => a.pos - b.pos).forEach((e) => e.hacer());
  }
  return vigentes;
}

/** Las llamadas de src a una RPC sin el argumento `plazo` (para las sobrecargas viejas sin plazo). */
function llamadasSinPlazo(raiz: string, rpc: string): string[] {
  const fuera: string[] = [];
  const recorrer = (d: string) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) { recorrer(p); continue; }
      if (!/\.(ts|tsx)$/.test(f)) continue;
      const s = readFileSync(p, "utf8");
      for (const m of s.matchAll(new RegExp(`rpc\\(\\s*["']${rpc}["']\\s*,\\s*\\{`, "g"))) {
        const abre = (m.index ?? 0) + m[0].length - 1;
        let prof = 0, i = abre;
        for (; i < s.length; i++) { if (s[i] === "{") prof++; else if (s[i] === "}") { prof--; if (prof === 0) break; } }
        if (!/\bplazo\b/.test(s.slice(abre, i))) fuera.push(p.slice(raiz.length + 1).replace(/\\/g, "/"));
      }
      if (new RegExp(`rpc\\(\\s*["']${rpc}["']\\s*\\)`).test(s)) fuera.push(p.slice(raiz.length + 1).replace(/\\/g, "/"));
    }
  };
  recorrer(join(raiz, "src"));
  return fuera;
}

type Espejo = {
  PRECIO_BAJO_RADIO_FACTOR: number;
  PRECIO_BAJO_RADIO_MIN_N: number;
  precioBajoRadio: (p: number, m2: number, v: { precioM2UF?: number | null; n?: number | null } | null) => unknown;
};

export async function runPrecioBajoRadioTier(raiz: string = RAIZ, silencioso = false): Promise<{ hard: number; fallas: string[] }> {
  const log = (m: string) => { if (!silencioso) console.log(m); };
  log("\n─── TIER PRECIO-BAJO-RADIO (el precio bajo el radio se esconde donde el arriendo sospechoso · 0 tokens) ───");
  const fallas: string[] = [];
  const F = (m: string) => fallas.push(m);
  try {
    const esp = (await import(pathToFileURL(join(raiz, "src", "lib", "avisos", "precio-bajo-radio.ts")).href)) as Espejo;
    const factor = esp.PRECIO_BAJO_RADIO_FACTOR, minN = esp.PRECIO_BAJO_RADIO_MIN_N;
    if (typeof factor !== "number" || typeof minN !== "number") F("4 · el espejo no exporta PRECIO_BAJO_RADIO_FACTOR y PRECIO_BAJO_RADIO_MIN_N como números");
    const P = predicado(factor, minN);
    const defs = ultimasDefiniciones(raiz);

    // 1 y 3 · toda función que filtra el arriendo sospechoso trae el predicado, una vez, en la línea siguiente.
    let conSospechoso = 0;
    defs.forEach((d, clave) => {
      const c = sinComentarios(d.cuerpo);
      if (!c.includes("ae.arriendo_sospechoso is not true")) return;
      if (EXCEPCIONES[clave]) return;
      conSospechoso++;
      const veces = c.split(P).length - 1;
      if (veces !== 1) {
        F(`1 · ${clave} (${d.archivo}) filtra el arriendo sospechoso y trae el predicado del precio bajo el radio ${veces} veces (tiene que ser 1, con ${factor} y ${minN})`);
        if (/\bnot\s*\(\s*coalesce\(\(ae\.venta->>'n'\)/.test(c)) F(`3 · ${clave} escribe la marca como not (...): un aviso sin radio quedaría fuera`);
        return;
      }
      const lineas = c.split("\n").map((l) => l.trim());
      const i = lineas.findIndex((l) => l.endsWith("ae.arriendo_sospechoso is not true"));
      if (i < 0 || lineas[i + 1] !== P) F(`1 · ${clave} (${d.archivo}): el predicado no va en la línea que sigue al arriendo sospechoso`);
    });
    for (const [clave, motivo] of Object.entries(EXCEPCIONES)) {
      const rpc = clave.split("/")[0];
      const sin = llamadasSinPlazo(raiz, rpc);
      if (sin.length) F(`1 · ${clave} queda fuera por ser ${motivo}, pero estas llamadas no pasan plazo: ${sin.join(", ")}`);
    }

    // 2 · piso de cobertura: las trece, con el predicado.
    for (const [nombre, nargs] of TRECE) {
      const d = defs.get(`${nombre}/${nargs}`);
      if (!d) { F(`2 · no encontré la definición vigente de ${nombre} con ${nargs} argumentos`); continue; }
      if (!sinComentarios(d.cuerpo).includes(P)) F(`2 · ${nombre}/${nargs} (${d.archivo}) no trae el predicado del precio bajo el radio`);
    }
    if (conSospechoso < TRECE.length) F(`2 · solo ${conSospechoso} funciones filtran el arriendo sospechoso (se esperaban al menos ${TRECE.length}): el extractor no corrió entero`);

    // 5 · la función pura.
    const f = esp.precioBajoRadio;
    const casos: Array<[string, unknown, boolean]> = [
      ["n 9, razón 0,5", f(1500, 50, { precioM2UF: 60, n: 9 }), false],
      ["n 10, razón 0,59", f(0.59 * 60 * 50, 50, { precioM2UF: 60, n: 10 }), true],
      ["n 10, razón 0,60 exacta", f(1800, 50, { precioM2UF: 60, n: 10 }), false],
      ["sin venta", f(1000, 50, null), false],
      ["m² 0", f(1000, 0, { precioM2UF: 60, n: 12 }), false],
      ["radio 0", f(1000, 50, { precioM2UF: 0, n: 12 }), false],
    ];
    for (const [nombre, r, marca] of casos) if ((r != null) !== marca) F(`5 · precioBajoRadio(${nombre}) ${marca ? "no marca" : "marca"}`);

    // 6 · en las _str, el predicado va dentro de la subconsulta del cupo.
    for (const nombre of ["semanal_candidatos_str", "inmediato_candidatos_str"]) {
      const d = defs.get(`${nombre}/6`);
      if (!d) continue;
      const c = sinComentarios(d.cuerpo);
      const iP = c.indexOf(P), iX = c.indexOf(") x");
      if (iP < 0 || iX < 0 || iP > iX) F(`6 · ${nombre}: el predicado no va dentro de la subconsulta del row_number (antes de «) x»)`);
    }

    // 7 · la vista: cerrada y con el mismo predicado.
    const dir = join(raiz, "supabase", "migrations");
    const conVista = readdirSync(dir).filter((a) => a.endsWith(".sql")).sort()
      .map((a) => ({ a, s: readFileSync(join(dir, a), "utf8").replace(/\r\n/g, "\n") }))
      .filter(({ s }) => /create\s+(?:or\s+replace\s+)?view\s+public\.avisos_precio_bajo_radio\b/i.test(s));
    const ult = conVista[conVista.length - 1];
    if (!ult) F("7 · ninguna migración crea la vista avisos_precio_bajo_radio");
    else {
      const v = sinComentarios(ult.s);
      if (!/with\s*\(\s*security_invoker\s*=\s*true\s*\)/i.test(v)) F(`7 · la vista (${ult.a}) no va con security_invoker = true`);
      if (!/revoke\s+all\s+on\s+public\.avisos_precio_bajo_radio\s+from\s+anon\s*,\s*authenticated\s*;/i.test(v)) F(`7 · la vista (${ult.a}) no revoca a anon y authenticated`);
      if (!v.includes(`coalesce((ae.venta->>'n')::numeric, 0) >= ${minN}`) || !v.includes(`ae.precio_uf < ${factor} * (ae.venta->>'precioM2UF')::numeric * sp.superficie_m2`)) F(`4 · la vista (${ult.a}) no usa el corte del espejo (${factor} con ${minN})`);
    }

    // 8 · las alternativas de Invierte con Franco: el mismo corte con sus alias.
    const alt = defs.get("invierte_alternativas/8");
    if (!alt) F("8 · no encontré la definición vigente de invierte_alternativas con 8 argumentos");
    else {
      const c = sinComentarios(alt.cuerpo);
      const PA = predicadoAlternativas(factor, minN);
      const veces = c.split(PA).length - 1;
      if (veces !== 1) F(`8 · invierte_alternativas/8 (${alt.archivo}) trae el predicado del precio bajo el radio ${veces} veces (tiene que ser 1, con ${factor} y ${minN} y los alias ev, c_sp)`);
      if (/ev\.precio_uf\s*\/\s*c_sp\.superficie_m2\s*</.test(c)) F(`8 · invierte_alternativas/8 (${alt.archivo}) sigue con el corte viejo del precio/m² (0,65 sin mínimo de ventas)`);
    }
  } catch (e) {
    F(`no corrió: ${(e as Error).message}`);
  }
  if (fallas.length) {
    log(`  ✗ PRECIO-BAJO-RADIO · ${fallas.length} falla(s):`);
    for (const x of fallas) log(`     · ${x}`);
  } else {
    log("  ✓ VERDE — las trece funciones que esconden el arriendo sospechoso esconden también el precio bajo el radio (0,6 con 10 ventas), las alternativas de Invierte con Franco usan el mismo corte, la vista interna está cerrada y el espejo coincide");
  }
  return { hard: fallas.length, fallas };
}

if (require.main === module) {
  runPrecioBajoRadioTier().then((r) => process.exit(r.hard ? 1 : 0));
}
