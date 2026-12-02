// ─────────────────────────────────────────────────────────────────────────────
// SONDA VIVA · LA HOJA DEL CHAT TIENE UN SOLO ALTO Y EL CAMPO SE VE CON EL TECLADO (v2, «Franco en celular v2», 02-dic-2026; reescrita
// sobre la de 01-dic). Contra /explorar con la asesoría local (next dev con ASESORIA_LOCAL=todos, o un preview habilitado), pone el chat
// en preguntas de cada forma (opciones, el monto, el resultado con «¿Dónde buscamos?» y el cierre) y mide la hoja en las medidas de la
// regla de revisión visual, más 390 × 470: el teléfono con el teclado abierto (≈ la mitad de la pantalla).
//   ALTO   · en cada medida, el mismo alto en todas las preguntas (tolerancia 1 px). En el teléfono el borde de arriba a 76 px y pegada
//            abajo; en el computador, 400 px de ancho.
//   CAMPO  · en la pregunta del monto, el campo, «Enviar» y la pregunta quedan dentro de la pantalla (390 × 470 incluido).
//   ANCHO  · la página sin scroll horizontal.
// Nada escribe: lo que no es GET se corta. Sale con 1 si algo falla, con 2 si no pudo correr.
// Uso: PLAYWRIGHT_DIR=<carpeta con playwright y sus navegadores> node --import tsx scripts/eval/golden/franco-celular-alto-sonda.ts [--base http://localhost:3000]
// ─────────────────────────────────────────────────────────────────────────────
import { createRequire } from "node:module";
import { join } from "node:path";

const arg = (k: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
const BASE = (arg("--base") ?? "http://localhost:3000").replace(/\/$/, "");
const MEDIDAS = [
  { n: "390×844", w: 390, h: 844, movil: true },
  { n: "390×470 (teclado)", w: 390, h: 470, movil: true },
  { n: "360×740", w: 360, h: 740, movil: true },
  { n: "1366×650", w: 1366, h: 650, movil: false },
  { n: "1280×610", w: 1280, h: 610, movil: false },
  { n: "1210×615", w: 1210, h: 615, movil: false },
  { n: "1920×960", w: 1920, h: 960, movil: false },
] as const;
const NUMEROS = { tipoRenta: "contrato", renta: 2500000, compra: "solo", edad: "e2", montos: { edad: 35 }, pie: 30000000, financiamiento: 80, deudas: "d0", preaprobado: "no" };
const PASOS: Array<{ paso: string; monto?: boolean; estado: Record<string, unknown> }> = [
  { paso: "experiencia", estado: {} },
  { paso: "renta", monto: true, estado: { experiencia: "primera", numeros: { tipoRenta: "contrato" } } },
  { paso: "donde", estado: { experiencia: "primera", numeros: NUMEROS } },
  { paso: "cierre", estado: { experiencia: "primera", numeros: NUMEROS, donde: { modo: "todas", comunas: [] }, aporte: 0 } },
];

const fallas: string[] = [];
const F = (m: string) => fallas.push(m);
/* eslint-disable @typescript-eslint/no-explicit-any */
const MEDIR = `(() => {
  const h = document.querySelector('[data-asesoria="hoja"]');
  if (!h) return null;
  const r = h.getBoundingClientRect();
  const caja = (s) => { const el = document.querySelector(s); if (!el) return null; const b = el.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom) }; };
  const preguntas = Array.from(h.querySelectorAll('[data-asesoria^="q-"]'));
  const ultima = preguntas.length ? preguntas[preguntas.length - 1].getBoundingClientRect() : null;
  const hilo = h.querySelector('[data-asesoria="hilo"]');
  const rh = hilo ? hilo.getBoundingClientRect() : null;
  return {
    alto: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), ancho: Math.round(r.width), vh: innerHeight,
    horizontal: document.documentElement.scrollWidth > innerWidth + 1,
    campo: caja('[data-asesoria="campo-monto"]'), enviar: caja('[data-asesoria="enviar"]'),
    ultimaVisible: !!ultima && !!rh && ultima.bottom <= rh.bottom + 1 && ultima.top >= rh.top - 1,
  };
})()`;

async function main(): Promise<void> {
  let pw: any;
  try { pw = createRequire(join(process.env.PLAYWRIGHT_DIR ?? "", "package.json"))("playwright"); } catch { console.error("Sin playwright: PLAYWRIGHT_DIR=<carpeta con playwright>"); process.exit(2); }
  const nav = await pw.chromium.launch();
  try {
    for (const m of MEDIDAS) {
      const altos: number[] = [];
      const linea: string[] = [];
      for (const p of PASOS) {
        const ctx = await nav.newContext({ viewport: { width: m.w, height: m.h }, isMobile: m.movil, hasTouch: m.movil });
        const page = await ctx.newPage();
        await page.route("**/*", (r: any) => (r.request().method() === "GET" && !/facebook|fbcdn/.test(r.request().url()) ? r.continue() : r.abort()));
        const estado = { v: 1, paso: "gancho", cerrada: false, experiencia: null, objetivo: null, numeros: {}, aporte: null, donde: null, lupa: null, interesNuevos: null, cuenta: null, vista: "chat", eligiendo: null, ...p.estado };
        await page.addInitScript((s: string) => { try { sessionStorage.setItem("franco_asesoria", s); } catch { /* */ } }, JSON.stringify(estado));
        await page.goto(`${BASE}/explorar`, { waitUntil: "domcontentloaded" });
        await page.waitForTimeout(7000);
        // El aviso de cookies: se mide como queda después de responderlo.
        const rech = page.getByRole("button", { name: "Rechazar" });
        if (await rech.count()) await rech.first().click().catch(() => {});
        await page.waitForTimeout(400);
        const fab = await page.$('[data-asesoria="fab"]');
        if (fab && await fab.isVisible()) { await fab.click(); await page.waitForTimeout(800); }
        if (p.monto) { await page.click('[data-asesoria="campo-monto"]').catch(() => {}); await page.waitForTimeout(300); }
        const a = await page.evaluate(MEDIR);
        if (!a) { F(`${m.n} · ${p.paso}: no hay hoja`); await ctx.close(); continue; }
        altos.push(a.alto);
        linea.push(`${p.paso} ${a.alto}`);
        if (a.horizontal) F(`${m.n} · ${p.paso}: la página tiene scroll horizontal`);
        if (m.movil && (a.top !== 76 || Math.abs(a.bottom - a.vh) > 1)) F(`${m.n} · ${p.paso}: la hoja no va de 76 px al borde de abajo (top ${a.top}, abajo ${a.bottom} de ${a.vh})`);
        if (!m.movil && a.ancho !== 400) F(`${m.n} · ${p.paso}: el panel no mide 400 px de ancho (${a.ancho})`);
        if (a.bottom > a.vh + 1) F(`${m.n} · ${p.paso}: la hoja se sale por abajo`);
        if (p.monto) {
          if (!a.campo || !a.enviar) F(`${m.n} · renta: no hay campo del monto o «Enviar»`);
          else if (a.campo.bottom > a.vh || a.enviar.bottom > a.vh || a.campo.top < a.top || a.enviar.top < a.top) F(`${m.n} · renta: el campo o «Enviar» quedan fuera de la pantalla (campo ${a.campo.top}-${a.campo.bottom}, enviar ${a.enviar.top}-${a.enviar.bottom}, alto ${a.vh})`);
          if (!a.ultimaVisible) F(`${m.n} · renta: la pregunta no queda a la vista sobre el campo`);
        }
        await ctx.close();
      }
      if (altos.length) { const min = Math.min(...altos), max = Math.max(...altos); if (max - min > 1) F(`${m.n}: el alto de la hoja cambia entre preguntas (${min} a ${max})`); }
      console.log(`${m.n}: ${linea.join(" · ")}`);
    }
  } finally { await nav.close(); }
  if (fallas.length) { console.log(`\n✗ ${fallas.length} falla(s):\n  · ${fallas.join("\n  · ")}`); process.exit(1); }
  console.log("\n✓ la hoja tiene un solo alto por medida y el campo del monto queda a la vista (también con el teclado)");
}
main().catch((e) => { console.error(e); process.exit(2); });
