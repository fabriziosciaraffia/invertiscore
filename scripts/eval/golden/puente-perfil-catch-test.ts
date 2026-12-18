// ─────────────────────────────────────────────────────────────────────────────
// TIER PUENTE-PERFIL (02-dic-2026, «Franco operador: etapa 1 bis, el puente del perfil»). El chat (asesoría) e Invierte con Franco
// escriben la MISMA fila de inv_perfiles: este tier fija que se suman en vez de pisarse, que la preaprobación aprobada (inv_documentos)
// manda, que «Cerca del metro» y «Cerca de este depto» son valores distintos y que /invierte adopta el perfil del chat.
// Cada sección se escribió EN ROJO antes de su código. 0 tokens, sin base.
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import * as PerfilChat from "../../../src/lib/asesoria/perfil";
import * as PerfilInv from "../../../src/lib/invierte-v2/perfil";
import * as Pre from "../../../src/lib/invierte-v2/preaprobacion";

const RAIZ = join(__dirname, "../../..");
const leer = (p: string) => (existsSync(join(RAIZ, p)) ? readFileSync(join(RAIZ, p), "utf8") : "");
const sinComentarios = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/[^\n]*/g, "$1").replace(/\{\/\*[\s\S]*?\*\/\}/g, "");

export async function runPuentePerfil(): Promise<{ hard: number }> {
  console.log("\n─── TIER PUENTE-PERFIL (el chat e Invierte escriben el mismo perfil sin pisarse · 0 tokens) ───");
  const fallas: string[] = [];
  const F = (m: string) => fallas.push(m);
  try {
    // El módulo puro del puente: si no existe, todo lo demás queda en rojo (no se salta en silencio).
    let P: Record<string, any> = {};
    try { P = await import("../../../src/lib/invierte-v2/puente-perfil"); } catch { F("0 · no existe src/lib/invierte-v2/puente-perfil.ts"); }
    const fn = (k: string) => { if (typeof P[k] !== "function") { F(`0 · puente-perfil no exporta ${k}`); return null; } return P[k]; };

    // ── 1 · LA LÍNEA DE CAPACIDAD DE INVIERTE ──
    // Con una preaprobación aprobada y vigente usa el monto del DOCUMENTO (por la misma cuenta que «aprobar»), no el tope del chat.
    // Sin una aprobada vigente no nombra ningún banco.
    const aprobadaVigente = fn("aprobadaVigente"), capacidadBase = fn("capacidadBase");
    const HOY = "2026-12-02";
    const docOk = { estado: "aprobada", montoAprobadoUF: 4000, banco: "Banco Estado", vigenteHasta: "2027-01-15" };
    if (aprobadaVigente) {
      const a = aprobadaVigente(docOk, HOY);
      if (!a || a.montoUF !== 4000 || a.banco !== "Banco Estado") F("1.1 · una aprobada vigente no se reconoce con su monto y su banco");
      if (aprobadaVigente({ ...docOk, vigenteHasta: "2026-11-30" }, HOY)) F("1.1 · una aprobada vencida cuenta como vigente");
      if (aprobadaVigente({ ...docOk, estado: "en_revision" }, HOY)) F("1.1 · una preaprobación en revisión cuenta como aprobada");
      if (aprobadaVigente({ ...docOk, montoAprobadoUF: null }, HOY)) F("1.1 · una aprobada sin monto cuenta como aprobada con monto");
      if (aprobadaVigente(null, HOY)) F("1.1 · sin documento hay aprobada");
    }
    const perfilChat = { topeUF: 5000, preaprobado: "no", montoPreaprobadoUF: null, pieTiene: null, pieUF: 1000, rentaCLP: 3_000_000, otrasCuotasCLP: 0, noDiceRenta: false, plazoAnios: 30, tipoRenta: "contrato" };
    const MERC = { tasaPct: 4.2, uf: 40_000 };
    if (capacidadBase && aprobadaVigente) {
      const conDoc = capacidadBase({ perfil: perfilChat, aprobada: aprobadaVigente(docOk, HOY), mercado: MERC });
      const esperado = PerfilInv.hastaCuanto({ ...perfilChat, preaprobado: "no", tasaPct: MERC.tasaPct, uf: MERC.uf, aprobadaUF: 4000 } as any).topeUF;
      // ⚠ ACTA (07-dic-2026, parte 4b de Franco en el depto): la base redondea hacia abajo a la decena, como el mapa y la conversación.
      const esperado10 = Math.floor(esperado / 10) * 10;
      if (!conDoc || conDoc.topeUF !== esperado10) F(`1.2 · con aprobada vigente el tope no sale del monto del documento (esperado UF ${esperado10}, da ${conDoc?.topeUF})`);
      if (conDoc?.topeUF === 5000) F("1.2 · con aprobada vigente la línea usa el tope del chat");
      if (!conDoc?.aprobada || conDoc.aprobada.banco !== "Banco Estado") F("1.2 · con aprobada vigente no pasa el banco a la línea");
      const sinDoc = capacidadBase({ perfil: perfilChat, aprobada: null, mercado: MERC });
      if (!sinDoc || sinDoc.topeUF !== 5000 || sinDoc.aprobada !== null) F("1.3 · sin aprobada no queda la estimación del perfil, sin banco");
      const vencida = capacidadBase({ perfil: perfilChat, aprobada: aprobadaVigente({ ...docOk, vigenteHasta: "2026-01-01" }, HOY), mercado: MERC });
      if (vencida?.aprobada) F("1.3 · una aprobada vencida pasa su banco a la línea");
      const linea = Pre.lineaCapacidad({ topeUF: sinDoc?.topeUF ?? 5000, aprobada: sinDoc?.aprobada ?? null });
      if (!linea || /banco\s+[A-ZÁÉÍÓÚ]/i.test(linea.replace("Sujeto a evaluación del banco", ""))) F("1.3 · sin aprobada la línea nombra un banco");
    }
    const vista = sinComentarios(leer("src/components/invierte-v2/VistaBase.tsx"));
    if (/aprobada:\s*aprobada\s*\?\s*\{\s*banco:\s*pd\.banco/.test(vista) || !/lineaCapacidad\(base\.capacidad\)/.test(vista)) F("1.4 · la base no arma la línea con la capacidad del servidor (aprobada vigente y su monto)");
    if (/const aprobada = base\.preaprobacion === "aprobada"/.test(vista)) F("1.4 · «Ver» la preaprobación sigue colgando del estado, no de la aprobada vigente");
    const baseSrv = sinComentarios(leer("src/lib/invierte-v2/base-servidor.ts"));
    if (!/const capacidad = capacidadBase\(\{ perfil, aprobada: aprobadaVigente\(pre\.doc, hoyChile\(\)\)/.test(baseSrv) || !/preaprobacion: pre\.estado, preDetalle, capacidad \}/.test(baseSrv)) F("1.4 · base-servidor no calcula la capacidad con la aprobada vigente de inv_documentos");

    // ── 2 · GUARDAR EL PERFIL SUMA, NO REEMPLAZA ──
    const previos = { aprobadaUF: 4000, adoptadoInvierte: "2026-11-30T10:00:00Z", precioMaxAnterior: { valor: 6000 }, comunasAnterior: { valor: ["Ñuñoa"] }, ultimoCambio: { at: "x" }, buscarAlternativas: false };
    const pedido = PerfilChat.validarPedidoPerfil({ experiencia: "primera", objetivo: "arriendo", numeros: { renta: "r4", tipoRenta: "contrato", edad: "e2", pie: "p3", deudas: "d0", preaprobado: "no" }, aporte: 100000, aporteLibre: false, donde: { modo: "metro", comunas: [] }, lupa: "si" } as any);
    if (!pedido.ok) F(`2.0 · el pedido de prueba no valida (${(pedido as any).error}): revisar los ids de chips del fixture`);
    else {
      const calc = PerfilChat.calcularPerfil(pedido.pedido, { tasaPct: 4.2, uf: 40_000 });
      const filaPerfil = PerfilChat.filaPerfil as unknown as (...a: any[]) => Record<string, any>;
      const conPrevio = filaPerfil("u1", pedido.pedido, calc, { esPrueba: true, existe: true, elegidos: [], previoSupuestos: previos, aprobada: null });
      const ts = conPrevio.tope_supuestos ?? {};
      for (const k of Object.keys(previos)) if (k !== "buscarAlternativas" && JSON.stringify(ts[k]) !== JSON.stringify((previos as any)[k])) F(`2.1 · el chat borra ${k} de lo que guardó Invierte`);
      if (!ts.chips || ts.fuente !== "asesoria") F("2.1 · el chat no deja sus propias respuestas al sumar");
      if (conPrevio.tope_fuente !== "renta" || conPrevio.tope_uf !== calc.cap.topeUF) F("2.2 · sin aprobada vigente el chat no guarda su tope por la renta");
      const conAprob = filaPerfil("u1", pedido.pedido, calc, { esPrueba: true, existe: true, elegidos: [], previoSupuestos: previos, aprobada: { topeUF: 3210 } });
      if (conAprob.tope_uf !== 3210 || conAprob.tope_fuente !== "aprobada") F("2.2 · con aprobada vigente el chat pisa tope_uf o tope_fuente (deben quedar los del documento)");
    }
    const supuestosDeInvierte = fn("supuestosDeInvierte");
    if (supuestosDeInvierte) {
      const delChat = { fuente: "asesoria", chips: { renta: "r4" }, cuotaPieCLP: 150000, adoptadoInvierte: "2026-11-30", financiamiento: 80 };
      const s = supuestosDeInvierte(delChat, { version: 2, limita: "pie", precioMaxAnterior: { valor: null }, buscarAlternativas: true });
      if (JSON.stringify(s.chips) !== JSON.stringify(delChat.chips) || s.cuotaPieCLP !== 150000) F("2.3 · Invierte borra las respuestas del chat (chips, cuota del pie)");
      if (s.adoptadoInvierte !== "2026-11-30") F("2.3 · Invierte borra la marca de adopción (el chat lo volvería a adoptar)");
      if (s.limita !== "pie" || s.buscarAlternativas !== true || s.fuente !== "invierte") F("2.3 · lo que calcula Invierte no manda sobre lo suyo, o queda rotulado como del chat");
      if (supuestosDeInvierte(null, { version: 2 }).version !== 2) F("2.3 · sin supuestos previos no guarda los de Invierte");
    }
    const perfSrv = sinComentarios(leer("src/lib/invierte-v2/perfil-servidor.ts"));
    if (!/tope_supuestos: supuestosDeInvierte\(previo\?\.topeSupuestos \?\? null, supuestos\)/.test(perfSrv)) F("2.4 · confirmarPerfil reemplaza tope_supuestos en vez de sumar");
    const guar = sinComentarios(leer("src/lib/asesoria/guardar-perfil-servidor.ts"));
    if (!/select\("user_id, elegidos, tope_supuestos"\)/.test(guar) || !/previoSupuestos: \(previo\?\.tope_supuestos/.test(guar)) F("2.4 · el guardado del chat no le pasa a filaPerfil lo que había");
    if (!/aprobada: aprob \? \{ topeUF: topeConAprobada\(/.test(guar)) F("2.4 · el guardado del chat no respeta la aprobada vigente");

    // ── 3 · LA PREAPROBACIÓN DEL CHAT SE CRUZA CON inv_documentos ──
    const segunDocs = fn("preaprobadoSegunDocumentos");
    if (segunDocs) {
      if (segunDocs({ aprobada: true, enRevision: false }, "no") !== "tengo") F("3.1 · con una aprobada vigente el chat guarda «no tengo»");
      if (segunDocs({ aprobada: true, enRevision: false }, "tramite") !== "tengo") F("3.1 · con una aprobada vigente el chat guarda «en trámite»");
      if (segunDocs({ aprobada: false, enRevision: true }, "no") !== "tramite") F("3.1 · con una en revisión el chat guarda «no tengo»");
      if (segunDocs({ aprobada: false, enRevision: false }, "tengo") !== "tengo" || segunDocs({ aprobada: false, enRevision: false }, "no") !== "no") F("3.1 · sin documentos no vale lo que dijo en el chat");
    }
    if (!/preaprobadoSegunDocumentos\(/.test(guar) || !/leerPreaprobacion\(admin, userId\)/.test(guar)) F("3.2 · el guardado del chat no cruza la preaprobación con inv_documentos");
    const datos = sinComentarios(leer("src/lib/franco-conversa/datos-servidor.ts"));
    if (!/preaprobadoSegunDocumentos\(/.test(datos)) F("3.3 · Franco conversa no cruza la preaprobación con inv_documentos (la volvería a preguntar)");
    const preg = sinComentarios(leer("src/app/api/asesoria/preguntar/route.ts"));
    if (!/userId: user\?\.id \?\? null/.test(preg)) F("3.3 · la ruta de preguntas no le pasa la cuenta a datosParaFranco");
    const rutaPerfil = sinComentarios(leer("src/app/api/asesoria/perfil/route.ts"));
    if (!/preaprobadoSegunDocumentos\(/.test(rutaPerfil)) F("3.4 · «Ajustar mis números» vuelve con la preaprobación del chat, no la de inv_documentos");
    // ⚠ ACTA 18-dic-2026 (paso 6): la página se arma en mi-perfil-armar.ts; ahí se leen la preaprobación y el lugar de los 3.
    const miPerfil = sinComentarios(leer("src/lib/asesoria/mi-perfil-armar.ts"));
    if (!/preaprobadoSegunDocumentos\(/.test(miPerfil)) F("3.4 · Mi perfil de inversión dice la preaprobación del chat, no la de inv_documentos");

    // ── 4 · «CERCA DEL METRO» Y «CERCA DE ESTE DEPTO» SON DISTINTOS ──
    if (PerfilChat.dondeDePerfil("metro") !== ("metro" as any)) F("4.1 · el chat guarda «Cerca del metro» como «cerca» (el «cerca de este depto» de Invierte)");
    if (PerfilChat.modoDePerfil("metro") !== "metro") F("4.1 · el «metro» guardado no vuelve al chat como «Cerca del metro»");
    if (PerfilChat.modoDePerfil("cerca", ["Ñuñoa"]) === "metro") F("4.1 · el «cerca de este depto» de Invierte vuelve al chat como «Cerca del metro»");
    if (PerfilChat.modoDePerfil("cerca", ["Ñuñoa"]) !== "comunas") F("4.1 · el «cerca de este depto» de Invierte no vuelve al chat como su comuna");
    if (!(PerfilInv.DONDES as readonly string[]).includes("metro")) F("4.2 · Invierte no conoce el valor «metro»");
    const dondes = PerfilInv.PERFIL_COPY.p1.dondes as Record<string, string>;
    if (dondes.metro !== "Cerca del metro" || dondes.cerca !== "Cerca de este") F("4.2 · en Invierte «Cerca del metro» y «Cerca de este» no se dicen distinto");
    if (!/metro/i.test(PerfilInv.PERFIL_COPY.p1.dondeLinea("metro" as any, "Ñuñoa"))) F("4.2 · la línea de «Cerca del metro» en Invierte no habla del metro");
    const modoAlt = fn("modoAlternativas");
    if (modoAlt && (modoAlt("metro") !== "cerca" || modoAlt("comuna") !== "comuna" || modoAlt("convenga") !== "convenga")) F("4.3 · el modo de las alternativas no traduce «metro» (la función SQL lo leería como «en todas partes»)");
    if (!/p_modo: modoAlternativas\(p\.modo\)/.test(perfSrv)) F("4.3 · pedirAlternativas manda «metro» crudo a invierte_alternativas");
    if (!/f\.donde === "comuna" \|\| f\.donde === "convenga" \|\| f\.donde === "metro" \? f\.donde : "cerca"/.test(perfSrv)) F("4.3 · Invierte lee «metro» como «cerca»");
    if (!/enLugar: fila\.donde === "metro" \? cercaDelMetro/.test(miPerfil)) F("4.4 · Mi perfil de inversión busca cerca del metro con el «cerca de este depto» de Invierte");
    const form = sinComentarios(leer("src/components/invierte-v2/PerfilForm.tsx"));
    if (!/inicial\.donde === "metro"/.test(form)) F("4.5 · el formulario de Invierte no muestra «Cerca del metro» a quien lo eligió en el chat");
    const migs = readdirSync(join(RAIZ, "supabase/migrations")).filter((m) => /donde_metro/.test(m));
    const mig = migs.length ? readFileSync(join(RAIZ, "supabase/migrations", migs[0]), "utf8") : "";
    if (!/check \(donde = any \(array\['cerca', 'comuna', 'convenga', 'metro'\]\)\)/i.test(mig)) F("4.6 · falta la migración que agrega «metro» al check de inv_perfiles.donde");
    if (!/update public\.inv_perfiles set donde = 'metro'/i.test(mig) || !/tope_supuestos->>'fuente' = 'asesoria'/.test(mig)) F("4.6 · la migración no corrige los «cerca» que guardó el chat");

    // ── 5 · /invierte ADOPTA EL PERFIL DEL CHAT ──
    const router = sinComentarios(leer("src/app/invierte/page.tsx"));
    if (!/adoptarPerfilAsesoria\(admin, \{ id: user\.id, email: user\.email \?\? null \}\)/.test(router)) F("5.1 · el router /invierte no adopta el perfil del chat (solo /invierte/perfil lo hacía)");
    if (!/\.adoptado\) redirect\(URL_BASE\)/.test(router)) F("5.1 · tras adoptar, /invierte no lleva a la base");
    if (!/if \((orden|firmo) && p && \(await adoptarPerfilAsesoria/.test(router)) F("5.1 · la adopción no se limita a quien firmó y tiene perfil");
  } catch (e) {
    F(`excepción: ${(e as Error).message}`);
  }
  for (const f of fallas) console.log(`  ✗ ${f}`);
  if (!fallas.length) console.log("  ✓ PUENTE-PERFIL verde");
  return { hard: fallas.length };
}

if (require.main === module) void runPuentePerfil().then((r) => process.exit(r.hard ? 1 : 0));
