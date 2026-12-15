// ─────────────────────────────────────────────────────────────────────────────
// TIER BARRAS-COOKIES · NINGUNA BARRA FIJA DE ABAJO QUEDA BAJO EL AVISO DE COOKIES (15-dic-2026, decisión de Fabrizio tras la revisión
// de Mis deptos: el aviso tapaba el botón negro mientras no se respondía). Corre dentro del QUICK. Estático: lee el CSS y no corre nada.
// El aviso (AvisoCookies) es fijo abajo y deja su alto en `--alto-aviso-cookies`. La regla:
//  1 · Toda regla CSS de un selector fijo y anclado abajo (`position: fixed` con `bottom`, sin `top` ni `inset`: los velos y las hojas
//      que llenan la pantalla no cuentan) pone su `bottom` con `--alto-aviso-cookies`, o con una variable que el código arma sumando el
//      aviso (`--as-abajo` de la asesoría y `--fd-abajo` de Franco en el depto, verificadas en §2). Vale también para lo que el mismo
//      selector repite en un `@media`.
//  2 · Las variables derivadas suman el aviso de verdad: la asesoría lo mide (`[data-cookies="aviso"]`) y Franco en el depto también.
//  3 · Las páginas con barra fija suman ese alto a su relleno de abajo (Mis deptos, Mi perfil de inversión y el depto de Invierte).
//  4 · Fuera del propio aviso, ningún componente arma una barra fija abajo con clases sueltas (`fixed … bottom-0`), que el §1 no ve.
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const RAIZ = join(__dirname, "..", "..", "..");
const leer = (p: string) => readFileSync(join(RAIZ, p), "utf8").replace(/\r\n/g, "\n");
const sinComentariosCss = (s: string) => s.replace(/\/\*[^]*?\*\//g, "");
const sinComentarios = (s: string) => s.replace(/\/\*[^]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
function archivos(dir: string, ext: RegExp): string[] {
  const out: string[] = [];
  const rec = (d: string) => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) rec(p); else if (ext.test(n)) out.push(p); } };
  rec(join(RAIZ, dir));
  return out;
}
/** Las variables que suben lo que mide el aviso. */
const VARIABLES_AVISO = ["--alto-aviso-cookies", "--as-abajo", "--fd-abajo"] as const;
const subeConAviso = (valor: string) => VARIABLES_AVISO.some((v) => valor.includes(`var(${v}`));

interface Regla { archivo: string; selectores: string[]; cuerpo: string }
function reglas(): Regla[] {
  const out: Regla[] = [];
  for (const abs of archivos("src", /\.css$/)) {
    const archivo = relative(RAIZ, abs).replace(/\\/g, "/");
    const s = sinComentariosCss(readFileSync(abs, "utf8").replace(/\r\n/g, "\n"));
    for (const m of s.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const selectores = m[1].split(",").map((x) => x.trim()).filter(Boolean);
      if (selectores.some((x) => x.startsWith("@"))) continue;
      out.push({ archivo, selectores, cuerpo: m[2] });
    }
  }
  return out;
}
const prop = (cuerpo: string, nombre: string): string | null => cuerpo.match(new RegExp(`(?:^|[;{\\s])${nombre}\\s*:\\s*([^;]+)`))?.[1]?.trim() ?? null;

export function runBarrasCookies(F: (m: string) => void): void {
  const rs = reglas();
  // ── 1 · LAS BARRAS FIJAS DE ABAJO ──
  const fijasAbajo = new Set<string>();
  for (const r of rs) {
    if (!/position\s*:\s*fixed/.test(r.cuerpo)) continue;
    if (prop(r.cuerpo, "top") != null || prop(r.cuerpo, "inset") != null) continue;
    if (prop(r.cuerpo, "bottom") == null) continue;
    for (const s of r.selectores) fijasAbajo.add(s);
  }
  if (fijasAbajo.size < 6) F(`1 · el barrido ve solo ${fijasAbajo.size} barras fijas de abajo (¿cambió el formato del CSS?)`);
  // ⚠ ACTA 15-dic-2026 (paso 4 del recorrido, láminas 16-16b): Mi perfil ya no tiene barra abajo; lo fijo es solo el círculo de Franco
  // (.mp-franco), y es el que tiene que subir con el aviso.
  for (const imprescindible of [".md-pie", ".mp-franco", ".iv2-det-accion", ".ex-boton-mapa", ".as-barra"]) if (!fijasAbajo.has(imprescindible)) F(`1 · ${imprescindible} ya no se ve como barra fija de abajo (el barrido no la cubre)`);
  for (const r of rs) {
    const b = prop(r.cuerpo, "bottom");
    if (b == null) continue;
    const sel = r.selectores.find((s) => fijasAbajo.has(s));
    if (!sel) continue;
    if (!subeConAviso(b)) F(`1 · ${r.archivo} · ${sel} queda fija abajo con bottom: ${b} (sin --alto-aviso-cookies): el aviso de cookies la tapa`);
  }
  // ── 2 · LAS VARIABLES DERIVADAS SUMAN EL AVISO ──
  const ases = sinComentarios(leer("src/app/explorar/asesoria/asesoria.tsx"));
  if (!/document\.querySelector<HTMLElement>\('\[data-cookies="aviso"\]'\);\s*setAbajo\(el \? Math\.round\(el\.getBoundingClientRect\(\)\.height\) : 0\);/.test(ases)) F("2 · --as-abajo ya no mide el aviso de cookies");
  const fd = sinComentarios(leer("src/components/franco/BarraDepto.tsx"));
  if (!/setAbajo\(a \+ \(cookies\?\.offsetHeight \?\? 0\)\);/.test(fd)) F("2 · --fd-abajo ya no suma el aviso de cookies");
  if (!/data-cookies="aviso"/.test(leer("src/components/consentimiento/AvisoCookies.tsx")) || !/raiz\.style\.setProperty\("--alto-aviso-cookies", `\$\{h\}px`\)/.test(leer("src/components/consentimiento/AvisoCookies.tsx"))) F("2 · el aviso ya no deja su alto en --alto-aviso-cookies (o perdió su marca)");
  // ── 3 · EL RELLENO DE LAS PÁGINAS ──
  const relleno: Array<[string, RegExp]> = [
    ["src/app/mis-deptos/mis-deptos.css", /\.md-cuerpo \{[^}]*padding:[^;]*var\(--alto-aviso-cookies, 0px\)/],
    ["src/app/explorar/perfil/perfil.css", /\.mp-cuerpo \{[^}]*padding:[^;]*var\(--alto-aviso-cookies, 0px\)/],
    ["src/components/franco/barra-depto.css", /body\.fd-con-barra \{ padding-bottom: calc\(var\(--fd-reserva, 0px\) \+ var\(--alto-aviso-cookies, 0px\)\); \}/],
  ];
  for (const [p, re] of relleno) if (!re.test(sinComentariosCss(leer(p)))) F(`3 · ${p}: la página no suma el alto del aviso a su relleno de abajo`);
  // ── 4 · SIN BARRAS FIJAS CON CLASES SUELTAS ──
  for (const abs of archivos("src", /\.tsx$/)) {
    const rel = relative(RAIZ, abs).replace(/\\/g, "/");
    if (rel === "src/components/consentimiento/AvisoCookies.tsx") continue;
    const s = readFileSync(abs, "utf8");
    for (const m of s.matchAll(/className=(?:"|\{`)([^"`]*)/g)) if (/(^|\s)fixed(\s|$)/.test(m[1]) && /(^|\s)(bottom-|inset-x-0 bottom)/.test(m[1]) && !/(^|\s)top-/.test(m[1]) && !/(^|\s)inset-0(\s|$)/.test(m[1])) F(`4 · ${rel}: una barra fija abajo con clases sueltas (${m[1].slice(0, 60)}…): ponla en CSS con --alto-aviso-cookies`);
  }
}

export async function runBarrasCookiesTier(): Promise<{ hard: number }> {
  console.log("\n─── TIER BARRAS-COOKIES (ninguna barra fija de abajo queda bajo el aviso de cookies · 0 tokens) ───");
  const fallas: string[] = [];
  runBarrasCookies((m) => fallas.push(m));
  for (const f of fallas) console.log(`  ✗ ${f}`);
  console.log(fallas.length ? `  ${fallas.length} falla(s) dura(s)` : "  ✓ BARRAS-COOKIES en orden");
  return { hard: fallas.length };
}

if (process.argv[1]?.endsWith("barras-cookies-catch-test.ts")) {
  void runBarrasCookiesTier().then((r) => process.exit(r.hard ? 1 : 0));
}
