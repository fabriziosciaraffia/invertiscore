// ─────────────────────────────────────────────────────────────────────────────
// TANDA 9 DE LA REGLA DE COMPRAR (16-dic-2026): la «foto» de las RUTAS del mapa con la tasa por defecto, con la regla apagada (`r=0`) y en
// prueba (`r=1`). SOLO LECTURA. Pide lo mismo a dos servidores de desarrollo —esta rama y la rama antes de la tanda 9, cada uno en su
// árbol, los dos contra la misma base— y compara las respuestas byte a byte (md5): los pedidos de la foto 09 (la noche abierta en sus tres
// partes, «Si negocias», los pines de una comparación sin sesión, /api/explorar, /api/explorar/negociar, /api/explorar/recalcular y el
// dashboard), cada uno con r=0 y con r=1, y la tarjeta al plazo del perfil (/api/explorar/flujo-plazo) sin tasa. Sin sesión, como la 09:
// no lee fichas, no escribe, no usa cuentas y no dispara ningún recálculo (pie 20 y 30 a 30 años son columnas de la noche).
// Uso: node --import tsx scripts/analisis/regla-comprar/11-foto-rutas-tasa.ts http://localhost:3007 http://localhost:3111
// ─────────────────────────────────────────────────────────────────────────────
import { createHash } from "node:crypto";

const [rama, antes] = process.argv.slice(2);
const md5 = (s: string) => createHash("md5").update(s).digest("hex");

async function pedir(base: string, ruta: string, init?: RequestInit): Promise<{ status: number; cuerpo: string }> {
  const r = await fetch(base + ruta, { redirect: "manual", ...init });
  return { status: r.status, cuerpo: await r.text() };
}
const conR = (ruta: string, r: 0 | 1) => `${ruta}${ruta.includes("?") ? "&" : "?"}r=${r}`;

async function main() {
  const noche = JSON.parse((await pedir(rama, "/api/explorar/abierto?parte=base")).cuerpo) as { universo?: { filas?: Array<[string]> } };
  const ids = (noche.universo?.filas ?? []).slice(0, 3).map((f) => f[0]);
  const post = (cuerpo: unknown): RequestInit => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
  const base: Array<[string, string, RequestInit?]> = [
    ["noche abierta (todo)", "/api/explorar/abierto"],
    ["noche abierta (base)", "/api/explorar/abierto?parte=base"],
    ["noche abierta (no conviene)", "/api/explorar/abierto?parte=no"],
    ["Si negocias, abierto", "/api/explorar/abierto/negociar"],
    ["pines sin sesión", "/api/explorar/pines", post({ comparando: { ids, pie: 20, plazo: 30, negociar: 10, str: false } })],
    ["pines sin sesión, pie 30", "/api/explorar/pines", post({ comparando: { ids, pie: 30, plazo: 30, negociar: 10, str: false } })],
    ["/api/explorar sin sesión", "/api/explorar?pie=20&plazo=30"],
    ["/api/explorar/negociar sin sesión", "/api/explorar/negociar?pie=20"],
    ["recalcular sin sesión", "/api/explorar/recalcular", post({ avisoId: ids[0], piePct: 30, plazoAnios: 25 })],
    ["dashboard sin sesión", "/dashboard"],
  ];
  const pedidos: Array<[string, string, RequestInit?]> = [];
  for (const r of [0, 1] as const) for (const [n, ruta, init] of base) pedidos.push([`${n} · r=${r}`, conR(ruta, r), init]);
  pedidos.push(["tarjeta al plazo del perfil, sin tasa", "/api/explorar/flujo-plazo", post({ ids })]);
  let distintas = 0;
  for (const [nombre, ruta, init] of pedidos) {
    const [a, b] = await Promise.all([pedir(rama, ruta, init), pedir(antes, ruta, init)]);
    const igual = a.status === b.status && a.cuerpo === b.cuerpo;
    if (!igual) distintas++;
    console.log(`${igual ? "igual   " : "DISTINTA"} · ${nombre} · ${a.status}/${b.status} · ${a.cuerpo.length} bytes · ${md5(a.cuerpo).slice(0, 8)}${igual ? "" : ` vs ${md5(b.cuerpo).slice(0, 8)}`}`);
  }
  console.log(distintas ? `\n${distintas} de ${pedidos.length} distintas` : `\n${pedidos.length} de ${pedidos.length} idénticas`);
}
main().catch((e) => { console.error(e); process.exit(1); });
