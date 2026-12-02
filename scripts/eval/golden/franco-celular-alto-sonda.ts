// ─────────────────────────────────────────────────────────────────────────────
// SONDA VIVA · EL CUADRO DE FRANCO TIENE UNA SOLA ALTURA (cierre de Franco en celular, decisión de Fabrizio, 01-dic-2026).
// Contra /explorar con la asesoría local (next dev con ASESORIA_LOCAL=todos, o un preview habilitado), pone el recorrido en cada paso
// (gancho, objetivo, Tus números, el tope, Dónde, Tus deptos y la lupa) y mide el alto del cuadro con la bandeja ABIERTA y ENCOGIDA, en las
// medidas de la regla de revisión visual: celular 390 × 844 y 360 × 740, notebook 1366 × 650 y 1280 × 610 útiles, la pantalla de Fabrizio
// 1.210 × 615 y escritorio 1920 × 960 útil.
//   ALTO · en cada medida, el mismo alto en todos los pasos y con la bandeja abierta o encogida (tolerancia 1 px). En el teléfono, además,
//          ~62 % del alto del mapa y la franja del mapa con el contador a la vista arriba.
//   MAPA · sin desenfoque sobre el mapa (ningún elemento con backdrop-filter fuera del cuadro).
// Nada escribe: lo que no es GET se corta. Sale con 1 si algo falla, con 2 si no pudo correr.
// Uso: PLAYWRIGHT_DIR=<carpeta con playwright y sus navegadores> node --import tsx scripts/eval/golden/franco-celular-alto-sonda.ts [--base http://localhost:3000]
// ─────────────────────────────────────────────────────────────────────────────
import { createRequire } from "node:module";
import { join } from "node:path";

const arg = (k: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
const BASE = (arg("--base") ?? "http://localhost:3000").replace(/\/$/, "");
const MEDIDAS = [
  { n: "390×844", w: 390, h: 844, movil: true },
  { n: "360×740", w: 360, h: 740, movil: true },
  { n: "1366×650", w: 1366, h: 650, movil: false },
  { n: "1280×610", w: 1280, h: 610, movil: false },
  { n: "1210×615", w: 1210, h: 615, movil: false },
  { n: "1920×960", w: 1920, h: 960, movil: false },
] as const;
const NUMEROS = { tipoRenta: "contrato", renta: "r2", compra: "solo", edad: "e2", montos: { edad: 35 }, pie: "p3", financiamiento: 80, deudas: "d0", preaprobado: "no" };
const PASOS: Array<{ paso: string; estado: Record<string, unknown> }> = [
  { paso: "gancho", estado: {} },
  { paso: "objetivo", estado: { experiencia: "primera" } },
  { paso: "numeros", estado: { experiencia: "primera", objetivo: "ambas", numeros: { tipoRenta: "contrato" } } },
  { paso: "formula", estado: { experiencia: "primera", objetivo: "ambas", numeros: NUMEROS } },
  { paso: "donde", estado: { experiencia: "primera", objetivo: "ambas", numeros: NUMEROS } },
  { paso: "aporte", estado: { experiencia: "primera", objetivo: "ambas", numeros: NUMEROS, donde: { modo: "metro", comunas: [] } } },
  { paso: "lupa", estado: { experiencia: "primera", objetivo: "ambas", numeros: NUMEROS, donde: { modo: "metro", comunas: [] }, aporte: 100000 } },
];

const fallas: string[] = [];
const F = (m: string) => fallas.push(m);
/* eslint-disable @typescript-eslint/no-explicit-any */
const MEDIR = `(() => {
  const h = document.querySelector('[data-asesoria="hoja"]');
  if (!h) return null;
  const r = h.getBoundingClientRect();
  const b = document.querySelector('[data-asesoria="bandeja"]');
  const fuera = Array.from(document.querySelectorAll('body *')).filter((el) => !h.contains(el) && el.offsetParent !== null && getComputedStyle(el).backdropFilter && getComputedStyle(el).backdropFilter !== 'none').length;
  const cuenta = document.querySelector('[data-asesoria="cuenta"]');
  const c = cuenta ? cuenta.getBoundingClientRect() : null;
  const p = h.offsetParent ? h.offsetParent.getBoundingClientRect() : { height: innerHeight };
  return { alto: Math.round(r.height), top: Math.round(r.top), vh: innerHeight, contenedor: Math.round(p.height), abierta: b ? b.getAttribute('data-abierta') : null, enLinea: b ? b.getAttribute('data-en-linea') : null, fuera, cuentaVisible: !!c && c.bottom <= r.top + 0.5 };
})()`;

async function main(): Promise<void> {
  let pw: any;
  try { pw = createRequire(join(process.env.PLAYWRIGHT_DIR ?? "", "package.json"))("playwright"); } catch { console.error("Sin playwright: PLAYWRIGHT_DIR=<carpeta con playwright>"); process.exit(2); }
  const nav = await pw.chromium.launch();
  try {
    for (const m of MEDIDAS) {
      const altos: string[] = [];
      for (const p of PASOS) {
        const ctx = await nav.newContext({ viewport: { width: m.w, height: m.h }, isMobile: m.movil, hasTouch: m.movil });
        const page = await ctx.newPage();
        await page.route("**/*", (r: any) => (r.request().method() === "GET" && !/facebook|fbcdn/.test(r.request().url()) ? r.continue() : r.abort()));
        const estado = { v: 1, paso: p.paso, cerrada: false, experiencia: null, objetivo: null, numeros: {}, aporte: null, donde: null, lupa: null, interesNuevos: null, cuenta: null, ...p.estado };
        await page.addInitScript((s: string) => { try { sessionStorage.setItem("franco_asesoria", s); } catch { /* */ } }, JSON.stringify(estado));
        await page.goto(`${BASE}/explorar`, { waitUntil: "domcontentloaded" });
        await page.waitForTimeout(7000);
        // El aviso de cookies sube el cuadro mientras se ve (--as-abajo): se mide como queda después de responderlo.
        const rech = page.getByRole("button", { name: "Rechazar" });
        if (await rech.count()) await rech.first().click().catch(() => {});
        await page.waitForTimeout(400);
        const fab = await page.$('[data-asesoria="fab"]');
        if (fab && await fab.isVisible()) { await fab.click(); await page.waitForTimeout(800); }
        await page.waitForTimeout(4600); // la espera de lectura de la bandeja (hasta 4 s)
        const a = await page.evaluate(MEDIR);
        if (!a) { F(`${m.n} · ${p.paso}: no hay cuadro`); await ctx.close(); continue; }
        // El otro estado de la bandeja: encogerla (asa o, en línea, enfocando el campo) o abrirla.
        if (a.abierta === "1") {
          const asa = await page.$('[data-asesoria="bandeja-encoger"]');
          if (asa && await asa.isVisible()) await asa.click(); else await page.click('[data-asesoria="preguntar"]').catch(() => {});
        } else await page.click('[data-asesoria="bandeja-continuar"]').catch(() => {});
        await page.waitForTimeout(700);
        const b = await page.evaluate(MEDIR);
        altos.push(`${p.paso} ${a.alto}/${b?.alto}`);
        for (const x of [a, b]) {
          if (!x) continue;
          if (x.fuera > 0) F(`${m.n} · ${p.paso}: desenfoque sobre el mapa (${x.fuera} elementos fuera del cuadro)`);
          if (m.movil && !x.cuentaVisible) F(`${m.n} · ${p.paso}: el contador del mapa no queda a la vista sobre el cuadro`);
        }
        if (b && Math.abs(a.alto - b.alto) > 1) F(`${m.n} · ${p.paso}: el alto cambia al abrir o encoger la bandeja (${a.alto} → ${b.alto})`);
        (globalThis as any).__altos = [...((globalThis as any).__altos ?? []), { m: m.n, alto: a.alto, vh: a.contenedor, top: a.top }];
        await ctx.close();
      }
      const vals = ((globalThis as any).__altos as Array<{ m: string; alto: number; vh: number; top: number }>).filter((x) => x.m === m.n);
      const min = Math.min(...vals.map((x) => x.alto)), max = Math.max(...vals.map((x) => x.alto));
      if (max - min > 1) F(`${m.n}: el alto del cuadro cambia entre pasos (${min} a ${max})`);
      if (m.movil) { const frac = vals[0].alto / vals[0].vh; if (Math.abs(frac - 0.62) > 0.02) F(`${m.n}: el cuadro ocupa ${Math.round(frac * 100)} % del alto (se espera 62 %)`); }
      console.log(`${m.n}: ${altos.join(" · ")}`);
    }
  } finally { await nav.close(); }
  if (fallas.length) { console.log(`\n✗ ${fallas.length} falla(s):\n  · ${fallas.join("\n  · ")}`); process.exit(1); }
  console.log("\n✓ el cuadro tiene una sola altura por medida, abierto o encogido, sin desenfoque sobre el mapa");
}
main().catch((e) => { console.error(e); process.exit(2); });
