// ─────────────────────────────────────────────────────────────────────────────
// GUARDAR EL PERFIL DE LA ASESORÍA (v2, 02-dic-2026): una sola función para el cierre con cuenta (POST /api/asesoria/perfil) y para el
// alta desde «Ver este depto» (alta-orden.ts › guardarAsesoria): el perfil del chat se guarda EN el alta, no al final del recorrido.
// Recalcula la capacidad con la misma función del navegador, elige los 3 con las mismas reglas y hace upsert en inv_perfiles.
// ─────────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from "@supabase/supabase-js";
import { calcularPerfil, filaPerfil, perfilTresDe, type PedidoPerfilAsesoria, type PerfilCalculado } from "./perfil";
import { elegirTres, universoDe, type Elegido, type PerfilTres } from "./tres";
import { leerRindeMaxTres, universoAsesoria } from "./servidor";
import { reglaEncendida } from "@/lib/regla-comprar/interruptor";
import { conveniencia, palanca } from "./palanca";
import { elegidosAjustados } from "./mi-perfil";
import { leerConfigGuia } from "@/lib/guia/guia-servidor";
import { leerPreaprobacion } from "@/lib/invierte-v2/preaprobacion-servidor";
import { hoyChile } from "@/lib/invierte-v2/preaprobacion";
import { aprobadaVigente, preaprobadoSegunDocumentos, topeConAprobada } from "@/lib/invierte-v2/puente-perfil";

export interface PerfilGuardado {
  calc: PerfilCalculado;
  tres: Elegido[];
  perfilTres: PerfilTres;
  cfg: { tasa: number; uf: number };
  conveniencia: ReturnType<typeof conveniencia> | null;
  palanca: ReturnType<typeof palanca> | null;
}

export async function guardarPerfilAsesoria(admin: SupabaseClient, userId: string, pedido: PedidoPerfilAsesoria, o: { esPrueba: boolean }): Promise<PerfilGuardado> {
  const [cfg, pre] = await Promise.all([leerConfigGuia(admin), leerPreaprobacion(admin, userId)]);
  // EL PUENTE (02-dic-2026, etapa 1 bis): inv_documentos es la fuente de verdad de la preaprobación. Con una aprobada vigente la respuesta
  // del chat queda en «tengo» (en revisión, al menos «en trámite») y el tope es el de su monto: el chat no lo pisa.
  const aprob = aprobadaVigente(pre.doc, hoyChile());
  const enRevision = pre.estado === "en_revision" || pre.otra?.estado === "en_revision";
  const p: PedidoPerfilAsesoria = { ...pedido, numeros: { ...pedido.numeros, preaprobado: preaprobadoSegunDocumentos({ aprobada: !!aprob, enRevision }, pedido.numeros.preaprobado) } };
  const calc = calcularPerfil(p, { tasaPct: cfg.tasa, uf: cfg.uf });
  const perfilTres: PerfilTres = { ...perfilTresDe(p, calc.cap, cfg.uf), rindeMaxTres: await leerRindeMaxTres(admin) };
  // Con la regla de Comprar (tanda 4), sus 3 salen de los que convienen con la regla; sin ella, los de hoy.
  const universo = await universoAsesoria(await reglaEncendida(admin, userId).catch(() => false));
  let tres = calc.cap.topeUF > 0 ? elegirTres(universo, perfilTres) : [];
  // Menos de 3: no se rellena; la palanca que más mueve (palanca.ts). Plazo corto: cuántos convienen con su plazo.
  const laPalanca = tres.length < 3 && calc.cap.topeUF > 0 ? palanca(universo, perfilTres, p.numeros, { tasaPct: cfg.tasa, uf: cfg.uf }) : null;
  const conv = perfilTres.plazo < 30 ? conveniencia(universo, perfilTres.plazo) : null;
  const { data: previo } = await admin.from("inv_perfiles").select("user_id, elegidos, tope_supuestos").eq("user_id", userId).maybeSingle();
  // AJUSTAR MIS NÚMEROS (asesoría e2): se quedan los elegidos de antes que siguen calzando, y el resto se completa con las mismas reglas.
  if (p.ajuste && Array.isArray(previo?.elegidos) && previo.elegidos.length && calc.cap.topeUF > 0) {
    const calzanAhora = universoDe(universo, perfilTres);
    const porId = new Map(calzanAhora.map((c) => [c.id, c]));
    const fijos = elegidosAjustados(previo.elegidos as string[], new Set(porId.keys()), []).map((id) => porId.get(id)!);
    tres = elegirTres(universo, perfilTres, fijos);
  }
  const fila = filaPerfil(userId, p, calc, {
    esPrueba: o.esPrueba, existe: !!previo, elegidos: tres.map((e) => e.c.id),
    previoSupuestos: (previo?.tope_supuestos as Record<string, unknown> | null | undefined) ?? null,
    // La misma cuenta que «aprobar» (preaprobacion-servidor.ts) con lo que el chat guarda en la fila.
    aprobada: aprob ? { topeUF: topeConAprobada({ preaprobado: p.numeros.preaprobado, pieTiene: calc.cap.pieUF > 0 ? "si" : "no", pieUF: calc.cap.pieUF, rentaCLP: calc.cap.rentaCLP, otrasCuotasCLP: calc.cap.deudasCLP, noDiceRenta: false, plazoAnios: calc.cap.plazo, tipoRenta: p.numeros.tipoRenta }, aprob, { tasaPct: cfg.tasa, uf: cfg.uf }) } : null,
  });
  const { error } = await admin.from("inv_perfiles").upsert(fila, { onConflict: "user_id" });
  if (error) throw new Error(`inv_perfiles: ${error.message}`);
  return { calc, tres, perfilTres, cfg: { tasa: cfg.tasa, uf: cfg.uf }, conveniencia: conv, palanca: laPalanca };
}
