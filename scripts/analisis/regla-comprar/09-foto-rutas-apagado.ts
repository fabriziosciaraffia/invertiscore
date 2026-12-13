// ─────────────────────────────────────────────────────────────────────────────
// TANDA 3 DE LA REGLA DE COMPRAR (13-dic-2026): la «foto» de las RUTAS del mapa con la fila del interruptor AUSENTE. SOLO LECTURA.
// Pide lo mismo a dos servidores de desarrollo —esta rama y master, cada uno en su árbol, los dos contra la misma base y sin la fila
// config.regla_comprar— y compara las respuestas byte a byte (md5): la noche abierta (las tres partes), su capa «Si negocias», los pines
// de una comparación sin sesión, y lo que responden sin sesión /api/explorar, /api/explorar/negociar, /api/explorar/recalcular y el
// dashboard. No lee fichas, no escribe, no usa cuentas.
// Uso: node --import tsx scripts/analisis/regla-comprar/09-foto-rutas-apagado.ts http://localhost:3110 http://localhost:3111
// ─────────────────────────────────────────────────────────────────────────────
import { createHash } from "node:crypto";

const [rama, master] = process.argv.slice(2);
const md5 = (s: string) => createHash("md5").update(s).digest("hex");

async function pedir(base: string, ruta: string, init?: RequestInit): Promise<{ status: number; cuerpo: string }> {
  const r = await fetch(base + ruta, { redirect: "manual", ...init });
  return { status: r.status, cuerpo: await r.text() };
}

async function main() {
  // Tres ids reales de la noche abierta (de la rama; la comparación de abajo exige que master los tenga iguales).
  const noche = JSON.parse((await pedir(rama, "/api/explorar/abierto?parte=base")).cuerpo) as { universo?: { filas?: Array<[string]> } };
  const ids = (noche.universo?.filas ?? []).slice(0, 3).map((f) => f[0]);
  const post = (cuerpo: unknown): RequestInit => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
  const pedidos: Array<[string, string, RequestInit?]> = [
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
  let distintas = 0;
  for (const [nombre, ruta, init] of pedidos) {
    const [a, b] = await Promise.all([pedir(rama, ruta, init), pedir(master, ruta, init)]);
    const igual = a.status === b.status && a.cuerpo === b.cuerpo;
    if (!igual) distintas++;
    console.log(`${igual ? "igual  " : "DISTINTA"}  ${nombre.padEnd(34)} ${a.status}/${b.status}  ${a.cuerpo.length} B  ${md5(a.cuerpo).slice(0, 10)} ${md5(b.cuerpo).slice(0, 10)}`);
  }
  console.log(JSON.stringify({ ids: ids.length, distintas }));
  process.exitCode = distintas ? 1 : 0;
}
void main();
