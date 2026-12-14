"use client";
// Los casos de Franco de /dev/regla-comprar (tanda 4, 14-dic-2026): la conversación del mapa con una comparación abierta y la regla de
// Comprar encendida, armada con las MISMAS funciones que usa la ruta (planComparar, respuestaComparar, tarjetaCmpMapa) sobre deptos de
// muestra. Sin base, sin modelo y sin sesión. `franco` (la tabla sin perfil), `franco-perfil` (con el pie y el plazo del perfil) y
// `franco-apagada` (las mismas preguntas como hoy, para comparar).
import { MensajeConversa } from "@/app/explorar/asesoria/conversacion";
import { planComparar, respuestaComparar, tarjetaCmpMapa } from "@/lib/franco-conversa/base/comparar-mapa-charla";
import { estadoInicial } from "@/lib/franco-conversa/base/estado";
import type { MensajeFranco } from "@/lib/franco-conversa/base/conversar";
import type { MensajeHilo } from "@/lib/franco-conversa/memoria/pantalla";
import type { DeptoCmpMapa, ReglaCmp } from "@/lib/explorar/comparar-mapa";

const r = (x: Partial<ReglaCmp>): ReglaCmp => ({ tirG1: null, gEmpate: null, gEsperable: 0.85, frenoConDato: true, sobre15: false, ...x });
const GAN = {
  sin: { depto: { g1: 5.79, g3: 7.79, g5: 9.78 }, plata: { g1: 9.29, g3: 14.35, g5: 18.55 }, flujo: -95_000, piePct: 20, plazo: 30, delPerfil: false },
  perfil: { depto: { g1: 5.79, g3: 7.79, g5: 9.78 }, plata: { g1: 11.02, g3: 18.4, g5: 24.9 }, flujo: -131_200, piePct: 10, plazo: 20, delPerfil: true },
};
const A: DeptoCmpMapa = { avisoId: "aaaaaaaa-1111-4111-8111-111111111111", nombre: "Metro Ñuble · F-48213", dormitorios: 2, m2: 58, banos: 1, precioUF: 3691, arriendo: 806_200, rindePct: 6.3, flujo: -95_000, clase: "comprar", score: 74 };
const B: DeptoCmpMapa = { avisoId: "bbbbbbbb-2222-4222-8222-222222222222", nombre: "Metro Irarrázaval · F-51907", dormitorios: 1, m2: 30, banos: 1, precioUF: 3201, arriendo: 603_000, rindePct: 5.4, flujo: -180_000, clase: "ajustar", score: 58, convieneDesdeUF: 2950 };
const conRegla = (perfil: boolean): DeptoCmpMapa[] => [
  { ...A, score: null, regla: r({ tirG1: 5.79, gEmpate: 0.2, ganancias: perfil ? GAN.perfil : GAN.sin }) },
  { ...B, score: null, regla: r({ tirG1: 4.1, gEmpate: 1.6 }) },
];
const PREGUNTAS = ["¿Cuál me conviene?", "¿Por qué no conviene el de Irarrázaval?", "Muéstrame las ganancias"];

function hiloDe(cols: DeptoCmpMapa[], regla: boolean): MensajeHilo[] {
  const e = estadoInicial({ cuenta: true });
  const ids = cols.map((d) => d.avisoId);
  e.cmpMapa = { ids, turno: e.turno, ultimo: null, nombres: cols.map((d) => d.nombre) };
  const out: MensajeHilo[] = [{ id: 0, quien: "franco", m: tarjetaCmpMapa(cols, { str: false, pie: 20, plazo: 30 }) }];
  for (const q of PREGUNTAS) {
    out.push({ id: out.length, quien: "yo", texto: q });
    const plan = planComparar({ tipo: "dice", texto: q }, e, ids, [], regla);
    const ms: MensajeFranco[] = plan ? respuestaComparar(plan, e, cols, { str: false, pie: 20, plazo: 30, puntoMuertoS: 0 }).mensajes : [{ tipo: "texto", texto: "(hoy esta pregunta no la contesta la comparación: va a la conversación general)" }];
    for (const m of ms) out.push({ id: out.length, quien: "franco", m });
  }
  return out;
}

export function DemoFranco({ caso }: { caso: string }) {
  const regla = caso !== "franco-apagada";
  const hilo = hiloDe(regla ? conRegla(caso === "franco-perfil") : [A, B], regla);
  return (
    <main className="as-raiz" data-demo-regla={caso} style={{ minHeight: "100dvh", maxWidth: 420, margin: "0 auto", background: "var(--franco-card, #fff)" }}>
      <div className="as-hilo" data-asesoria="hilo" style={{ overflow: "visible" }}>
        {hilo.map((x) => <MensajeConversa key={x.id} x={x} />)}
      </div>
    </main>
  );
}
