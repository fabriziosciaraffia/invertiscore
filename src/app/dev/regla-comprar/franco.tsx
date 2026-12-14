"use client";
// Los casos de Franco de /dev/regla-comprar (tanda 4, 14-dic-2026): la conversación del mapa con una comparación abierta y la regla de
// Comprar encendida, armada con las MISMAS funciones que usa la ruta (planComparar, respuestaComparar, tarjetaCmpMapa) sobre deptos de
// muestra. Sin base, sin modelo y sin sesión. Casos: `franco` (niveles distintos, vista a 30 años), `franco-20` (la vista a 20 años: la
// tabla dice la misma condición que la tarjeta), `franco-mismo` (dos que convienen: elige por lo que se pone al mes), `franco-ninguno`
// (ninguno conviene: no elige a la fuerza) y `franco-apagada` (las mismas preguntas como hoy, para comparar).
import { MensajeConversa } from "@/app/explorar/asesoria/conversacion";
import { planComparar, respuestaComparar, tarjetaCmpMapa } from "@/lib/franco-conversa/base/comparar-mapa-charla";
import { estadoInicial } from "@/lib/franco-conversa/base/estado";
import type { MensajeFranco } from "@/lib/franco-conversa/base/conversar";
import type { MensajeHilo } from "@/lib/franco-conversa/memoria/pantalla";
import type { DeptoCmpMapa, ReglaCmp } from "@/lib/explorar/comparar-mapa";

const r = (x: Partial<ReglaCmp>): ReglaCmp => ({ tirG1: null, gEmpate: null, gEsperable: 0.85, frenoConDato: true, sobre15: false, ...x });
const GAN = {
  a30: { depto: { g1: 5.79, g3: 7.79, g5: 9.78 }, plata: { g1: 9.29, g3: 14.35, g5: 18.55 } },
  a20: { depto: { g1: 5.79, g3: 7.79, g5: 9.78 }, plata: { g1: 8.61, g3: 13.2, g5: 17.1 } },
};
const A: DeptoCmpMapa = { avisoId: "aaaaaaaa-1111-4111-8111-111111111111", nombre: "Metro Ñuble · F-48213", dormitorios: 2, m2: 58, banos: 1, precioUF: 3691, arriendo: 806_200, rindePct: 6.3, flujo: -95_000, clase: "comprar", score: 74 };
const B: DeptoCmpMapa = { avisoId: "bbbbbbbb-2222-4222-8222-222222222222", nombre: "Metro Irarrázaval · F-51907", dormitorios: 1, m2: 30, banos: 1, precioUF: 3201, arriendo: 603_000, rindePct: 5.4, flujo: -180_000, clase: "ajustar", score: 58, convieneDesdeUF: 2950 };
const C: DeptoCmpMapa = { avisoId: "cccccccc-3333-4333-8333-333333333333", nombre: "Metro Los Leones · F-50211", dormitorios: 2, m2: 61, banos: 2, precioUF: 4120, arriendo: 880_000, rindePct: 6.1, flujo: -140_000, clase: "comprar", score: 86 };
const D: DeptoCmpMapa = { avisoId: "dddddddd-4444-4444-8444-444444444444", nombre: "Padre Hurtado · F-47730", dormitorios: 2, m2: 52, banos: 1, precioUF: 2300, arriendo: 430_000, rindePct: 6.0, flujo: -70_000, clase: "ajustar", score: 61, convieneDesdeUF: 2210 };

const CASOS: Record<string, { cols: DeptoCmpMapa[]; plazo: number; preguntas: string[] }> = {
  franco: { cols: [{ ...A, score: null, regla: r({ tirG1: 5.79, gEmpate: 0.2, ganancias: GAN.a30 }) }, { ...B, score: null, regla: r({ tirG1: 4.1, gEmpate: 1.6 }) }], plazo: 30, preguntas: ["¿Cuál me conviene?", "¿Por qué no conviene el de Irarrázaval?", "Muéstrame las ganancias"] },
  "franco-20": { cols: [{ ...A, flujo: -131_000, score: null, regla: r({ tirG1: 5.79, gEmpate: 0.2, ganancias: GAN.a20 }) }, { ...B, flujo: -228_000, score: null, regla: r({ tirG1: 4.1, gEmpate: 1.6 }) }], plazo: 20, preguntas: ["Muéstrame las ganancias"] },
  "franco-mismo": { cols: [{ ...A, flujo: -60_000, score: null, regla: r({ tirG1: 5.79, gEmpate: 0.2 }) }, { ...C, score: null, regla: r({ tirG1: 5.2, gEmpate: 0.5 }) }], plazo: 30, preguntas: ["¿Cuál me conviene?"] },
  "franco-ninguno": { cols: [{ ...B, score: null, regla: r({ tirG1: 4.1, gEmpate: 1.6 }) }, { ...D, score: null, regla: r({ tirG1: 4.4, gEmpate: 1.4, gEsperable: 1, frenoConDato: false }) }], plazo: 30, preguntas: ["¿Cuál me conviene?", "¿Por qué no conviene el de Padre Hurtado?"] },
  "franco-apagada": { cols: [A, B], plazo: 30, preguntas: ["¿Cuál me conviene?", "¿Por qué no conviene el de Irarrázaval?", "Muéstrame las ganancias"] },
};

function hiloDe(caso: string): MensajeHilo[] {
  const { cols, plazo, preguntas } = CASOS[caso] ?? CASOS.franco;
  const regla = caso !== "franco-apagada";
  const opc = { str: false, pie: 20, plazo };
  const e = estadoInicial({ cuenta: true });
  const ids = cols.map((d) => d.avisoId);
  e.cmpMapa = { ids, turno: e.turno, ultimo: null, nombres: cols.map((d) => d.nombre) };
  const out: MensajeHilo[] = [{ id: 0, quien: "franco", m: tarjetaCmpMapa(cols, opc) }];
  for (const q of preguntas) {
    out.push({ id: out.length, quien: "yo", texto: q });
    const plan = planComparar({ tipo: "dice", texto: q }, e, ids, [], regla);
    const ms: MensajeFranco[] = plan ? respuestaComparar(plan, e, cols, { ...opc, puntoMuertoS: 0 }).mensajes : [{ tipo: "texto", texto: "(hoy esta pregunta no la contesta la comparación: va a la conversación general)" }];
    for (const m of ms) out.push({ id: out.length, quien: "franco", m });
  }
  return out;
}

export function DemoFranco({ caso }: { caso: string }) {
  return (
    <main className="as-raiz" data-demo-regla={caso} style={{ minHeight: "100dvh", maxWidth: 420, margin: "0 auto", background: "var(--franco-card, #fff)" }}>
      <div className="as-hilo" data-asesoria="hilo" style={{ overflow: "visible" }}>
        {hiloDe(caso).map((x) => <MensajeConversa key={x.id} x={x} />)}
      </div>
    </main>
  );
}
