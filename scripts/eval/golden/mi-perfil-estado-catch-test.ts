// ─────────────────────────────────────────────────────────────────────────────
// MI-PERFIL §10 · EL ESTADO DE LA PÁGINA (paso 6 del recorrido, láminas 22 a 22e, parte A, 18-dic-2026). Corre dentro del tier MI-PERFIL
// (runMiPerfil lo llama). Puro: ni base, ni mapa, ni modelo. Lo que fija, con las decisiones de la FASE 0 aprobada:
//  a · «N de 6»: un dato con valor por defecto cuenta como «Falta» salvo que `tope_supuestos.dicho` lo marque; el aporte NULL es «Falta»
//      (también el de la asesoría vieja); $0 es un dato («Nada: que se pague solo»). Con una aprobada vigente, la preaprobación está dicha.
//  b · El camino al crédito: 1 con un tope, 2 afinado, 3 solo con una aprobada vigente, 4 nunca por ahora. «Estás aquí» en el primero
//      sin hacer; con un «Sí» dicho sin documento, en el 3, sin visto.
//  c · «Tu tope no cambia» siempre con su razón: el plazo más largo, el pie que limita o las cuotas que caben; sin razón, ninguna.
//  d · «Qué te falta»: solo los caminos que de verdad llevan al precio más bajo que conviene, verificados con la MISMA cuenta del tope;
//      el monto es el mínimo (redondeado a 10 UF o a $10.000) que llega.
//  e · El estado: a medias solo cuando falta un dato del tope (el pie, o lo que recibe sin aprobada); «Hoy todavía no te alcanza» con el tope en cero (sin «UF 0»), sin pie o sin deptos dentro;
//      «y estás cerca» bajo el 30 % del tope.
//  f · El precio más bajo que conviene: en sus comunas; si ahí no hay ninguno, en todo el mapa, diciéndolo.
// MI-PERFIL §11 · LO QUE SE GUARDA DESDE LAS HOJAS NUEVAS (parte B): experiencia, dónde, lo que recibe con su tipo de renta, el pie y la
//  preaprobación, una cosa a la vez y por el MISMO guardado de la conversación; los rangos del chat; el aporte sin máximo de producto, con
//  un tope técnico de $5.000.000 (decisión 2); cada guardado marca lo dicho (también el del chat), y «Donde convenga» borra las comunas.
// Verificado en rojo antes de existir el módulo y por mutación (el reporte de la parte A dice cuáles).
// ─────────────────────────────────────────────────────────────────────────────
import {
  CERCA_PCT, DATOS_PERFIL, caminosParaLlegar, conDicho, estadoDePagina, faltanDelPerfil, pasosDelCamino, razonNoCambia,
} from "../../../src/lib/asesoria/mi-perfil-estado";
import { APORTE_MAX_CLP, desdeQueConviene, pedidoMiPerfil } from "../../../src/lib/asesoria/mi-perfil-cuentas";
import { RANGOS_PERFIL } from "../../../src/lib/asesoria/mi-perfil-pagina";
import { RANGOS_MONTO } from "../../../src/lib/asesoria/recorrido";
import { filaDeConversacion } from "../../../src/lib/franco-conversa/base/perfil-guardado";
import { readFileSync } from "node:fs";
import { calcularTope, type PerfilTope } from "../../../src/lib/franco-conversa/base/tope";
import type { Candidato } from "../../../src/lib/asesoria/aporte";

const M = { tasaPct: 4.5, uf: 39_600 };
const topeDe = (p: PerfilTope) => calcularTope(p, M)?.uf ?? null;
const cand = (n: number, o: Partial<Candidato>): Candidato => ({
  id: `c${n}`, comuna: "Ñuñoa", lat: -33.45, lng: -70.6, dormitorios: 2, precioUF: 3000, m2: 50, n: 20, score: 70, arriendo: 520_000,
  flujo: { 30: -90_000, 25: -120_000, 20: -170_000, 15: -260_000 }, comprar: { 30: true, 25: true, 20: true, 15: false }, ...o,
});

export function runMiPerfilEstado(F: (m: string) => void): void {
  // ── a · N DE 6 ──
  if (DATOS_PERFIL.join() !== "experiencia,donde,renta,pie,aporte,preaprobado") F("10a · los seis datos no son los de la lámina, en su orden");
  const delChat = { renta_liquida_clp: 3_000_000, pie_uf: 720, donde: "cerca", comunas: [], preaprobado: "no", aporte_mensual_clp: null, tope_supuestos: { pendientes: ["objetivo", "aporte"] } };
  if (faltanDelPerfil(delChat, { aprobada: false }).join() !== "experiencia,donde,aporte,preaprobado") F("10a · la fila del chat sin marca no dice que faltan la experiencia, dónde, el aporte y la preaprobación (los valores por defecto cuentan como dichos)");
  const dicha = { ...delChat, experiencia: "primera", aporte_mensual_clp: 0, tope_supuestos: conDicho(delChat.tope_supuestos, ["donde", "preaprobado"]) };
  if (faltanDelPerfil(dicha, { aprobada: false }).length !== 0) F("10a · con la marca y el aporte en $0, el perfil no está completo");
  const ts = conDicho({ pendientes: ["objetivo"], dicho: { experiencia: true } }, ["aporte"]) as { pendientes?: unknown; dicho?: Record<string, unknown> };
  if (JSON.stringify(ts.pendientes) !== '["objetivo"]' || ts.dicho?.experiencia !== true || ts.dicho?.aporte !== true) F("10a · la marca pisa lo que ya había en tope_supuestos");
  if (!faltanDelPerfil({ ...dicha, aporte_mensual_clp: null, origen: "asesoria" }, { aprobada: false }).includes("aporte")) F("10a · el aporte NULL de la asesoría vieja no cuenta como «Falta»");
  if (faltanDelPerfil({ ...delChat, comunas: ["Ñuñoa"], donde: "comuna" }, { aprobada: false }).includes("donde")) F("10a · con comunas guardadas, «Dónde buscas» dice «Falta»");
  if (faltanDelPerfil(delChat, { aprobada: true }).includes("preaprobado")) F("10a · con una aprobada vigente, la preaprobación dice «Falta»");
  if (faltanDelPerfil({ ...delChat, preaprobado: "tengo" }, { aprobada: false }).includes("preaprobado")) F("10a · un «Sí» guardado cuenta como «Falta»");
  if (!faltanDelPerfil({ ...delChat, renta_liquida_clp: null, pie_uf: null }, { aprobada: false }).includes("renta") || !faltanDelPerfil({ ...delChat, pie_uf: null }, { aprobada: false }).includes("pie")) F("10a · sin renta o sin pie, no dice «Falta»");

  // ── b · EL CAMINO AL CRÉDITO ──
  const pc = (o: Parameters<typeof pasosDelCamino>[0]) => { const r = pasosDelCamino(o); return `${r.hechos.map((h) => (h ? 1 : 0)).join("")}·${r.actual}`; };
  if (pc({ topeUF: null, afinado: false, aprobada: false, dijoQueTiene: false }) !== "0000·1") F("10b · sin tope, «Estás aquí» no está en el paso 1");
  if (pc({ topeUF: 3010, afinado: false, aprobada: false, dijoQueTiene: false }) !== "1000·2") F("10b · con un tope estimado, el paso 1 no lleva visto o «Estás aquí» no va en el 2");
  if (pc({ topeUF: 3010, afinado: true, aprobada: false, dijoQueTiene: false }) !== "1100·3") F("10b · con el tope afinado, «Estás aquí» no va en el 3");
  if (pc({ topeUF: 3010, afinado: false, aprobada: false, dijoQueTiene: true }) !== "1000·3") F("10b · con un «Sí» dicho sin documento, el paso 3 no queda «Estás aquí» sin visto");
  // ⚠ ACTA 18-dic-2026 (revisión visual de la parte C): afinado sin tope estimado (las deudas lo dejan en cero) no salta el paso 1.
  if (pc({ topeUF: null, afinado: true, aprobada: false, dijoQueTiene: false }) !== "0000·1" || pc({ topeUF: 0, afinado: true, aprobada: false, dijoQueTiene: false }) !== "0000·1") F("10b · sin tope estimado, afinar marca el paso 2 con visto y el 1 queda «Estás aquí»");
  if (pc({ topeUF: 4200, afinado: false, aprobada: true, dijoQueTiene: true }) !== "1110·4") F("10b · con una aprobada vigente, los pasos 1 a 3 no llevan visto o el 4 aparece hecho");

  // ── c · LA RAZÓN DE «NO CAMBIA» ──
  const conEdad: PerfilTope = { rentaCLP: 3_000_000, tipoRenta: "contrato", pieUF: 2000, edad: 37, deudasCLP: 0 };
  const tEdad = calcularTope(conEdad, M)!;
  if (topeDe(conEdad) !== topeDe({ ...conEdad, edad: undefined })) F("10c · la muestra de edad no es la de «no cambia» (revisar la regla)");
  if (razonNoCambia("edad", { limita: tEdad.limita, edad: 37 }) !== "plazo") F("10c · con 37 años, la razón no es el plazo más largo");
  if (razonNoCambia("deudas", { limita: tEdad.limita, edad: 37 }) !== "margen") F("10c · sin deudas que limiten, la razón no es el margen del banco");
  const conPocoPie: PerfilTope = { rentaCLP: 6_000_000, tipoRenta: "contrato", pieUF: 300, deudasCLP: 100_000 };
  const tPie = calcularTope(conPocoPie, M)!;
  if (tPie.limita !== "pie" || topeDe(conPocoPie) !== topeDe({ ...conPocoPie, deudasCLP: undefined })) F("10c · la muestra del pie no es la de «no cambia» (revisar la regla)");
  if (razonNoCambia("deudas", { limita: "pie", edad: null }) !== "pie" || razonNoCambia("renta2", { limita: "pie", edad: null }) !== "pie") F("10c · con el pie como límite, la razón no es el pie");
  if (razonNoCambia("renta2", { limita: "renta", edad: null }) !== null || razonNoCambia("deudas", { limita: "deudas", edad: null }) !== null || razonNoCambia("edad", { limita: "renta", edad: 60 }) !== null) F("10c · se inventa una razón donde no la hay");

  // ── d · QUÉ TE FALTA ──
  const renta: PerfilTope = { rentaCLP: 1_400_000, tipoRenta: "contrato", pieUF: 900, deudasCLP: 400_000 };
  const t0 = topeDe(renta)!;
  const Y = t0 + 400;
  const cs = caminosParaLlegar({ pt: renta, desdeUF: Y, topeDe, aprobada: false, compraSolo: false });
  const pie = cs.find((c) => c.k === "pie"), deu = cs.find((c) => c.k === "deudas"), ren = cs.find((c) => c.k === "renta");
  if (cs.length > 3 || cs.map((c) => c.k).join() !== ["pie", deu ? "deudas" : "", "renta"].filter(Boolean).join()) F(`10d · los caminos no van en el orden de la lámina, o falta uno que sirve: ${cs.map((c) => c.k).join()}`);
  if (!pie || pie.k !== "pie" || pie.masUF % 10 !== 0 || topeDe({ ...renta, pieUF: 900 + pie.masUF })! < Y || topeDe({ ...renta, pieUF: 900 + pie.masUF - 10 })! >= Y) F("10d · el pie de más no es el mínimo (a 10 UF) que llega al precio");
  if (!ren || ren.k !== "renta" || ren.masCLP % 10_000 !== 0 || topeDe({ ...renta, renta2CLP: ren.masCLP, tipoRenta2: "contrato" })! < Y || topeDe({ ...renta, renta2CLP: ren.masCLP - 10_000, tipoRenta2: "contrato" })! >= Y) F("10d · la renta de más no es la mínima (a $10.000) que llega al precio");
  if (deu && topeDe({ ...renta, deudasCLP: 0 })! < Y) F("10d · «terminar de pagar tus deudas» aparece sin llegar al precio");
  const cerca = caminosParaLlegar({ pt: renta, desdeUF: t0 + 60, topeDe, aprobada: false, compraSolo: false });
  if (!cerca.some((c) => c.k === "deudas")) F("10d · con deudas que bastan para llegar, no aparece «terminar de pagar tus deudas»");
  const sinRenta = caminosParaLlegar({ pt: conPocoPie, desdeUF: topeDe(conPocoPie)! + 200, topeDe, aprobada: false, compraSolo: false });
  if (sinRenta.some((c) => c.k === "renta" || c.k === "deudas") || !sinRenta.some((c) => c.k === "pie")) F("10d · con el pie como límite, se ofrece más renta o pagar deudas (no sirven)");
  if (caminosParaLlegar({ pt: renta, desdeUF: Y, topeDe, aprobada: true, compraSolo: false }).some((c) => c.k !== "pie")) F("10d · con una aprobada se ofrecen deudas o renta (el banco ya las miró)");
  if (caminosParaLlegar({ pt: renta, desdeUF: Y, topeDe, aprobada: false, compraSolo: true }).some((c) => c.k === "renta")) F("10d · a quien compra solo se le ofrece complementar renta");
  if (caminosParaLlegar({ pt: { pieUF: 700 }, desdeUF: 3000, topeDe, aprobada: false, compraSolo: false }).length) F("10d · sin renta se ofrecen caminos que la cuenta no puede verificar");

  // ── e · EL ESTADO ──
  const desde = { precioUF: 2000, alcance: "comunas" as const, sinEnComunas: false };
  const ep = (o: Partial<Parameters<typeof estadoDePagina>[0]>) => estadoDePagina({ faltan: [], faltaParaTope: false, topeUF: 3010, dentro: 12, desde, caminos: [], ...o });
  if (ep({ faltan: ["renta"], faltaParaTope: true, topeUF: null }).k !== "medias") F("10e · sin un dato del tope, no está a medias");
  if (ep({ faltan: ["experiencia"], topeUF: null, dentro: null }).k !== "no_alcanza") F("10e · con el pie en cero dicho y otro dato pendiente, sale «a medias» (el tope no falta: no alcanza)");
  if (ep({ faltan: ["aporte"] }).k !== "con_tope") F("10e · con tope y un dato que falta, se esconde el tope (a medias es solo sin tope)");
  if (ep({}).k !== "con_tope") F("10e · con tope y deptos dentro, no es el estado con tope");
  const lejos = ep({ topeUF: 1500, dentro: 0 }), juntos = ep({ topeUF: 1700, dentro: 0 }), cero = ep({ topeUF: 0, dentro: 0 }), sinPie = ep({ topeUF: null, dentro: null });
  if (lejos.k !== "no_alcanza" || lejos.cerca || lejos.topeUF !== 1500) F("10e · un tope 33 % bajo el precio no es «Hoy todavía no te alcanza», lejos");
  if (juntos.k !== "no_alcanza" || !juntos.cerca) F(`10e · un tope a menos del ${CERCA_PCT * 100} % del precio no dice «y estás cerca»`);
  if (cero.k !== "no_alcanza" || cero.topeUF !== null || cero.cerca) F("10e · con el tope en cero no es «no te alcanza» sin cifra (diría «UF 0»)");
  if (sinPie.k !== "no_alcanza") F("10e · sin pie (y sin nada que falte) no es «Hoy todavía no te alcanza»");
  if (CERCA_PCT !== 0.3) F("10e · «cerca» no es el 30 % del tope");

  // ── f · DESDE DÓNDE CONVIENE ──
  const u = [cand(1, { comuna: "Ñuñoa", precioUF: 3200 }), cand(2, { comuna: "Ñuñoa", precioUF: 2900 }), cand(3, { comuna: "Santiago", precioUF: 1800 }), cand(4, { comuna: "Ñuñoa", precioUF: 1500, comprar: { 30: true, 25: false, 20: false, 15: false } })];
  const d1 = desdeQueConviene(u, 25, ["Ñuñoa"]), d2 = desdeQueConviene(u, 25, ["Maipú"]), d3 = desdeQueConviene(u, 25, []);
  if (d1?.precioUF !== 2900 || d1.alcance !== "comunas" || d1.sinEnComunas) F("10f · en sus comunas no es el más barato que conviene a su plazo");
  if (d2?.precioUF !== 1800 || d2.alcance !== "mapa" || !d2.sinEnComunas) F("10f · sin ninguno en sus comunas, no va a todo el mapa diciéndolo");
  if (d3?.precioUF !== 1800 || d3.alcance !== "mapa" || d3.sinEnComunas) F("10f · sin comunas, no es todo el mapa (o dice que en sus comunas no hay)");
  if (desdeQueConviene([], 30, []) !== null) F("10f · sin deptos inventa un precio");

  // ── 11 · LO QUE SE GUARDA (parte B) ──
  const ok = (x: unknown) => pedidoMiPerfil(x) != null;
  if (APORTE_MAX_CLP !== 5_000_000 || !ok({ aporte: 5_000_000 }) || ok({ aporte: 5_000_001 }) || !ok({ aporte: 450_000 })) F("11 · el aporte no tiene el tope técnico de $5.000.000 (o sigue el de $300.000)");
  if (!ok({ experiencia: "primera" }) || !ok({ experiencia: "varios" }) || ok({ experiencia: "nunca" })) F("11 · la experiencia no se valida");
  if (!ok({ donde: "convenga" }) || !ok({ donde: "comuna", comunas: ["Ñuñoa", "Santiago"] }) || ok({ donde: "comuna", comunas: [] }) || ok({ donde: "comuna", comunas: ["Narnia"] }) || ok({ donde: "convenga", comunas: ["Ñuñoa"] }) || ok({ donde: "metro" })) F("11 · dónde buscas no se valida contra las comunas del mapa");
  const dup = pedidoMiPerfil({ donde: "comuna", comunas: ["Ñuñoa", "Ñuñoa"] }) as { comunas?: string[] } | null;
  if (dup?.comunas?.length !== 1) F("11 · una comuna repetida se guarda dos veces");
  if (!ok({ renta: 2_500_000, tipoRenta: "boletas" }) || ok({ renta: 2_500_000 }) || ok({ renta: 150_000, tipoRenta: "contrato" }) || ok({ renta: 2_500_000.5, tipoRenta: "contrato" })) F("11 · lo que recibes no va con su tipo de renta, o el rango no es el del chat");
  if (!ok({ pie: 0 }) || !ok({ pie: 850 }) || ok({ pie: -1 }) || ok({ pie: 100_001 }) || ok({ pie: 1.5 })) F("11 · el pie no se valida en UF enteras, de 0 a 100.000");
  if (!ok({ preaprobado: "tengo" }) || !ok({ preaprobado: "no" }) || ok({ preaprobado: "si" })) F("11 · la preaprobación no se valida");
  if (ok({ pie: 850, experiencia: "primera" }) || ok({ renta: 2_500_000, tipoRenta: "contrato", pie: 850 })) F("11 · pasan dos cosas en un pedido");
  if (RANGOS_PERFIL.renta.min !== RANGOS_MONTO.renta.min || RANGOS_PERFIL.renta.max !== RANGOS_MONTO.renta.max || RANGOS_PERFIL.pie.max !== RANGOS_MONTO.pieUF.max || RANGOS_PERFIL.aporte.max !== APORTE_MAX_CLP) F("11 · los rangos de la página no son los del chat");
  const previo = { user_id: "u", objetivo: "ambas", comunas: ["Ñuñoa"], donde: "comuna", pie_uf: 700, renta_liquida_clp: 2_000_000, tope_supuestos: { dicho: { aporte: true }, pendientes: ["objetivo"] } };
  const fila = (p: Parameters<typeof filaDeConversacion>[1]) => filaDeConversacion("u", p, previo, M, { esPrueba: true }).fila;
  const marca = (f: Record<string, unknown>) => Object.keys(((f.tope_supuestos as { dicho?: object }).dicho ?? {})).sort().join();
  if (marca(fila({ comunas: [], donde: null, experiencia: "primera" })) !== "aporte,experiencia") F("11 · guardar la experiencia no la marca como dicha (o borra lo marcado)");
  if (marca(fila({ comunas: [], donde: null, preaprobado: "no" })) !== "aporte,preaprobado") F("11 · un «Todavía no» guardado no queda marcado (seguiría diciendo «Falta»)");
  if (marca(fila({ comunas: [], donde: null, rentaCLP: 2_200_000, tipoRenta: "contrato" })) !== "aporte,renta" || marca(fila({ comunas: [], donde: null, pieUF: 0 })) !== "aporte,pie") F("11 · lo que recibes o el pie no quedan marcados");
  const convenga = fila({ comunas: [], donde: "convenga" });
  if (marca(convenga) !== "aporte,donde" || (convenga.comunas as string[]).length !== 0 || convenga.donde !== "convenga") F("11 · «Donde convenga» no queda marcado o deja las comunas de antes");
  if (JSON.stringify(fila({ comunas: [], donde: null, edad: 40 }).comunas) !== '["Ñuñoa"]') F("11 · un guardado que no habla de dónde borra las comunas");
  const ruta = readFileSync("src/app/api/asesoria/mi-perfil/route.ts", "utf8").replace(/\r\n/g, "\n");
  for (const [k, re] of [
    ["experiencia", /"experiencia" in pedido\)[^}]*guardarPerfilConversacion\(admin, user\.id, \{ comunas: \[\], donde: null, experiencia: pedido\.experiencia \}/],
    ["donde", /"donde" in pedido\)[^}]*guardarPerfilConversacion\(admin, user\.id, \{ comunas: pedido\.donde === "comuna" \? pedido\.comunas : \[\], donde: pedido\.donde \}/],
    ["renta", /"renta" in pedido\)[^}]*guardarPerfilConversacion\(admin, user\.id, \{ comunas: \[\], donde: null, rentaCLP: pedido\.renta, tipoRenta: pedido\.tipoRenta \}/],
    ["pie", /"pie" in pedido\)[^}]*guardarPerfilConversacion\(admin, user\.id, \{ comunas: \[\], donde: null, pieUF: pedido\.pie \}/],
    ["preaprobado", /"preaprobado" in pedido\)[^}]*guardarPerfilConversacion\(admin, user\.id, \{ comunas: \[\], donde: null, preaprobado: pedido\.preaprobado \}/],
  ] as const) if (!re.test(ruta)) F(`11 · la ruta no guarda «${k}» por el guardado de la conversación`);
}
