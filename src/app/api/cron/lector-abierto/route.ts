import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import { capturarFallaDeCron } from "@/lib/observabilidad";
import calendario from "@/lib/avisos/lector-abierto/calendario.json";
import { Control, leerPagina, leerRobots, permitida, TOPE_POR_PAGINA } from "@/lib/avisos/lector-abierto/pagina";

// ─────────────────────────────────────────────────────────────────────────────
// La PRUEBA DESDE VERCEL del lector por páginas abiertas (13-dic-2026, decisión de Fabrizio; diseño en
// docs/lectura/lector-paginas-abiertas-diseno.md). Antes de encender el lector hay que saber si la fuente le responde a la
// IP de Vercel igual que a una casa. Esta ruta, solo con `?seco=1`:
//   · lee el robots.txt y UNA ruta del calendario (`?ruta=` si es del calendario; si no, la de por defecto);
//   · NO escribe en scraped_properties ni en ninguna tabla de avisos: deja UNA fila en `lecturas_lector` (seco = true) con el
//     código, el total, los avisos, los megas y el tiempo;
//   · ante un 403, un 429 o un desafío se detiene ahí y lo anota: no cambia IP, proxy ni cabeceras.
// No está en vercel.json: se llama a mano, una vez. Sin `seco=1` responde 400 (el lector que escribe no existe todavía).
// Auth: `Authorization: Bearer ${CRON_SECRET}`.
// ─────────────────────────────────────────────────────────────────────────────

export const maxDuration = 60;
export const dynamic = "force-dynamic";
// Sin la caché de datos de Next (15-dic-2026; ver lector-noche).
export const fetchCache = "force-no-store";

const RUTA_POR_DEFECTO = "/venta/departamento/metropolitana/las-condes/1-dormitorio";
const RUTAS = new Map<string, number>((calendario as Array<{ noche: number; rutas: string[] }>).flatMap((n) => n.rutas.map((r) => [r, n.noche] as [string, number])));

export async function GET(request: Request) {
  const secreto = process.env.CRON_SECRET;
  if (!secreto) return NextResponse.json({ error: "Server misconfigured" }, { status: 500 });
  if (request.headers.get("authorization") !== `Bearer ${secreto}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(request.url);
  if (url.searchParams.get("seco") !== "1") return NextResponse.json({ error: "el lector todavía no escribe: solo ?seco=1" }, { status: 400 });
  const pedida = url.searchParams.get("ruta");
  if (pedida && !RUTAS.has(pedida)) return NextResponse.json({ error: "la ruta no es del calendario" }, { status: 400 });
  const ruta = pedida ?? RUTA_POR_DEFECTO;

  const sb = createServiceClient();
  const { data: fila, error: eIns } = await sb.from("lecturas_lector").insert({ seco: true, noche: RUTAS.get(ruta) ?? null }).select("id").single();
  if (eIns || !fila) return NextResponse.json({ error: `no se pudo abrir la corrida: ${eIns?.message ?? "sin fila"}` }, { status: 500 });

  const t0 = Date.now();
  const region = process.env.VERCEL_REGION ?? null;
  let estado: "ok" | "control" | "error" = "ok";
  let control: string | null = null;
  let resumen: Record<string, unknown> = { ruta, region };
  let paginas = 0;
  let bytesRed = 0;
  try {
    const prohibidas = await leerRobots();
    if (!permitida(ruta, prohibidas)) {
      estado = "control";
      control = `robots.txt prohíbe ${ruta}`;
    } else {
      const p = await leerPagina(ruta);
      paginas = 1;
      bytesRed = p.bytesRed;
      const conNumero = p.items.filter((i) => i.id > 0).length;
      resumen = {
        ...resumen,
        status: p.status,
        total: p.total,
        avisos: p.items.length,
        conNumero,
        entera: p.status === 200 && p.total !== null && p.total < TOPE_POR_PAGINA && p.items.length === p.total,
        mbRed: +(p.bytesRed / 1048576).toFixed(3),
        mb: +(p.bytes / 1048576).toFixed(3),
        msPagina: p.ms,
      };
      if (p.status !== 200) estado = "error";
    }
  } catch (e) {
    if (e instanceof Control) {
      estado = "control";
      control = e.message;
    } else {
      estado = "error";
      resumen = { ...resumen, error: e instanceof Error ? e.message : String(e) };
      capturarFallaDeCron(e, { ruta: "GET /api/cron/lector-abierto", operacion: "prueba en seco" });
    }
  }
  resumen = { ...resumen, msTotal: Date.now() - t0 };
  await sb.from("lecturas_lector").update({ fin: new Date().toISOString(), rutas: 1, paginas, bytes_red: bytesRed, control, estado, resumen }).eq("id", fila.id);
  return NextResponse.json({ id: fila.id, seco: true, estado, control, ...resumen }, { status: 200 });
}
