// ─────────────────────────────────────────────────────────────────────────────
// «LO QUE SIGUE» DE UN DEPTO, SOLO LEYENDO (Franco dentro del depto, parte 3, 06-dic-2026; pasada de Claude en Chrome, falla 2). Franco
// contesta «¿qué hago ahora?» con la etapa real del depto y quién tiene el turno, con las mismas palabras que la página. Arma el mismo
// `loQueSigue` que VistaDepto con las mismas entradas que leerPaginaDepto, pero sin sus escrituras (ni asegurarRango ni las preguntas de
// la lectura): la oferta abierta tal como está guardada.
// ─────────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from "@supabase/supabase-js";
import { etapaDe, loQueSigue, urlOferta, type Etapa, type LoQueSigue } from "./depto-flujo";
import { leerPreaprobacion } from "./preaprobacion-servidor";
import { CERRADAS, ofertaAbierta, ultimaOferta } from "./rango-servidor";
import { OFERTAS_VIVAS, sePuedeRetirar } from "./b4";
import { deptoConAcuerdo } from "./acuerdo-servidor";
import { visitaParaRonda } from "./visita-lectura";
import { URL_PREAPROBACION } from "./preaprobacion";

export interface SiguienteDepto { etapa: Etapa; noAvanzaMotivo: string | null; s: LoQueSigue | null }

export async function siguienteDelDepto(admin: SupabaseClient, userId: string, avisoId: string): Promise<SiguienteDepto | null> {
  const { data: f } = await admin.from("inv_deptos").select("id, estado, etapa, no_avanza_motivo").eq("user_id", userId).eq("aviso_id", avisoId).maybeSingle();
  if (!f) return null;
  const etapa = etapaDe({ estado: f.estado as string, etapa: (f.etapa as string | null) ?? null });
  if (!etapa) return null;
  const deptoId = f.id as string;
  const [pre, oferta, conAcuerdo] = await Promise.all([
    leerPreaprobacion(admin, userId),
    ofertaAbierta(admin, deptoId),
    etapa === "listo" || etapa === "confirmando" ? deptoConAcuerdo(admin, userId, deptoId) : Promise.resolve(null),
  ]);
  const ultima = !oferta ? await ultimaOferta(admin, deptoId) : null;
  const cierre = ultima && (CERRADAS as readonly string[]).includes(ultima.estado) ? ultima : null;
  const { data: otras } = cierre ? await admin.from("inv_ofertas").select("aviso_id, estado, sujeta_a_visita, vigente_hasta").eq("user_id", userId).neq("depto_id", deptoId).in("estado", OFERTAS_VIVAS as unknown as string[]) : { data: null };
  const filas = (otras ?? []) as { aviso_id: string; estado: string; sujeta_a_visita: boolean | null; vigente_hasta: string | null }[];
  const firme = filas.find((o) => !sePuedeRetirar({ estado: o.estado, sujetaAVisita: o.sujeta_a_visita !== false })) ?? null;
  const otra = firme ?? filas[0] ?? null;
  if (oferta && (etapa === "listo" || etapa === "en_firme")) oferta.visita = await visitaParaRonda(admin, deptoId);
  const s = loQueSigue(etapa, pre.estado, URL_PREAPROBACION, oferta, urlOferta(avisoId), {
    avisoId, cierre, otraViva: otra ? { titulo: "otro depto", firme: firme ? { venceAt: firme.vigente_hasta } : null } : null, pausaAcuerdo: !!conAcuerdo,
  });
  return { etapa, noAvanzaMotivo: (f.no_avanza_motivo as string | null) ?? null, s };
}
