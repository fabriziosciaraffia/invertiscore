// ─────────────────────────────────────────────────────────────────────────────
// Tier LECTOR-PRUEBA (13-dic-2026, 0 tokens, sin red ni base) — la prueba desde Vercel del lector por páginas abiertas
// (src/app/api/cron/lector-abierto/route.ts). Lo que la hace segura de correr en producción:
//   §1 solo en seco: sin `?seco=1` responde 400; con una ruta que no es del calendario, 400; protegida con CRON_SECRET.
//   §2 no escribe avisos: la única tabla que toca es `lecturas_lector` (una fila al abrir, la misma al cerrar), sin rpc.
//   §3 lee UNA página: un solo `leerPagina`, después del robots.txt y solo si el robots la permite; un control la detiene y
//      queda anotado (estado «control»), sin reintentos.
//   §4 la página sin trucos: sin proxy, sin cookie ni authorization hacia la fuente, nunca gw-lista-seo; 403, 429 y un
//      desafío con 200 son control; un 200 sin los datos del listado también.
//   §5 no está programada: no figura en vercel.json.
// ACTA DE MUTACIONES (13-dic-2026, rama claude/lector-prueba), cada una dejó el tier en ROJO: (a) sin la guarda de seco;
// (b) un upsert a scraped_properties; (c) leer dos páginas; (d) seguir después de un control (sin `estado = "control"`);
// (e) un 429 que no es control; (f) un captcha con 200 que no es control; (g) la ruta en vercel.json; (h) cualquier ruta
// aceptada sin mirar el calendario; (i) la página sin mirar el robots.txt.
// Solo:  node --env-file=.env.local --import tsx scripts/eval/golden/lector-prueba-catch-test.ts
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { avisosDePagina, Control, esControl } from "../../../src/lib/avisos/lector-abierto/pagina";

const RAIZ = join(__dirname, "..", "..", "..");
const leer = (p: string) => readFileSync(join(RAIZ, p), "utf8").replace(/\r\n/g, "\n");
const sinComentarios = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

export async function runLectorPruebaTier(): Promise<{ hard: number }> {
  console.log("\n─── TIER LECTOR-PRUEBA (la prueba desde Vercel, sin escribir · 0 tokens) ───");
  const fallas: string[] = [];
  const F = (m: string) => fallas.push(m);
  const ruta = sinComentarios(leer("src/app/api/cron/lector-abierto/route.ts"));
  const pagina = sinComentarios(leer("src/lib/avisos/lector-abierto/pagina.ts"));

  // §1
  if (!/if \(url\.searchParams\.get\("seco"\) !== "1"\) return NextResponse\.json\([^;]*status: 400 \}\);/.test(ruta)) F("1 · sin ?seco=1 la ruta no responde 400");
  if (!/if \(pedida && !RUTAS\.has\(pedida\)\) return NextResponse\.json\([^;]*status: 400 \}\);/.test(ruta)) F("1 · acepta una ruta que no es del calendario");
  if (!/request\.headers\.get\("authorization"\) !== `Bearer \$\{secreto\}`\) return NextResponse\.json\(\{ error: "Unauthorized" \}, \{ status: 401 \}\)/.test(ruta)) F("1 · la ruta no está protegida con CRON_SECRET");
  if (ruta.indexOf('searchParams.get("seco")') > ruta.indexOf("createServiceClient()")) F("1 · abre la base antes de mirar si es en seco");

  // §2
  const tablas = Array.from(ruta.matchAll(/\.from\("([^"]+)"\)/g)).map((m) => m[1]);
  if (tablas.length !== 2 || tablas.some((t) => t !== "lecturas_lector")) F(`2 · la ruta toca otras tablas: ${tablas.join(", ")}`);
  if (/\.rpc\(|\.upsert\(|\.delete\(|scraped_properties|avisos_evaluados/.test(ruta)) F("2 · la ruta escribe o llama algo más que su fila de lecturas_lector");
  if (!/\.insert\(\{ seco: true,/.test(ruta)) F("2 · la fila no queda marcada como en seco");

  // §3
  if ((ruta.match(/leerPagina\(/g) ?? []).length !== 1 || /for \(|while \(|\.map\(\s*async/.test(ruta.slice(ruta.indexOf("export async function GET")))) F("3 · la ruta puede leer más de una página");
  const iRobots = ruta.indexOf("await leerRobots()"), iPermitida = ruta.indexOf("if (!permitida(ruta, prohibidas))"), iPagina = ruta.indexOf("await leerPagina(ruta)");
  if (!(iRobots > 0 && iRobots < iPermitida && iPermitida < iPagina)) F("3 · la página se lee sin mirar antes el robots.txt");
  if (!/if \(e instanceof Control\) \{\s*estado = "control";\s*control = e\.message;/.test(ruta)) F("3 · un control no queda anotado como control");

  // §4
  if (/PROXY_URL|DECODO|HttpsProxyAgent|proxy|agent:/i.test(pagina)) F("4 · la página sale por un proxy");
  if (/cookie|authorization/i.test(pagina) || /gw-lista-seo/i.test(pagina + ruta)) F("4 · la página manda cookie o authorization a la fuente, o pide gw-lista-seo");
  if (!esControl(403, "") || !esControl(429, "")) F("4 · un 403 o un 429 no es control");
  if (!esControl(200, "<html><div class='g-recaptcha'></div></html>") || !esControl(200, "<html>cf-chl challenge-platform</html>")) F("4 · un desafío con 200 no es control");
  if (esControl(200, '<script id="__NEXT_DATA__" type="application/json">{}</script>')) F("4 · una página con datos se toma por control");
  let lanzo = false;
  try { avisosDePagina("<html>hola</html>"); } catch (e) { lanzo = e instanceof Control; }
  if (!lanzo) F("4 · un 200 sin los datos del listado no detiene la lectura");
  const html = `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ props: { pageProps: { propiedades: { total: 2, results: [{ idProperty: 123, precios: "[]", superficie: '["50"]' }, { idProperty: 0 }] } } } })}</script>`;
  const r = avisosDePagina(html);
  if (r.total !== 2 || r.items.length !== 2 || r.items[0].id !== 123 || r.items[1].id !== 0 || r.items[0].sup[0] !== "50") F("4 · el listado no se lee (total, número, superficie)");

  // §5
  const vj = JSON.parse(leer("vercel.json")) as { crons: { path: string }[] };
  if (vj.crons.some((c) => c.path.startsWith("/api/cron/lector-abierto"))) F("5 · la prueba quedó programada en vercel.json");

  if (fallas.length) { console.log(`  ✗ ROJO — ${fallas.length} falla(s):`); fallas.forEach((f) => console.log(`    · ${f}`)); }
  else console.log("  ✓ VERDE — solo en seco y con CRON_SECRET; una sola fila en lecturas_lector; una página después del robots.txt; un control la detiene; sin proxy ni cookie; no programada");
  return { hard: fallas.length };
}

if (require.main === module) runLectorPruebaTier().then((r) => process.exit(r.hard ? 1 : 0));
