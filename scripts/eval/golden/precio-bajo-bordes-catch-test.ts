// ─────────────────────────────────────────────────────────────────────────────
// TIER PRECIO-BAJO-BORDES (11-dic-2026, decisiones de Fabrizio sobre docs/motor/avisos-mal-publicados-diseno.md; 0 tokens).
// El aviso con la marca de precio bajo el radio sale del mapa por SQL (el tier PRECIO-BAJO-RADIO vigila las funciones). Lo que queda
// fuera de esas funciones, y lo que fija este tier:
//   b · su código F se contesta «Ese depto ya no está en el mapa.», como un dado de baja (codigos-charla.ts › codigoConMarca, que
//       resolverCodigos aplica con las cifras de la noche);
//   c · «Analizar este» avisa antes de gastar el crédito (analizar-una-vez.ts › avisarPrecioBajo, ANTES de cobrar y DESPUÉS de abrir uno
//       ya creado), la ruta le pasa la marca al orquestador y responde `estado: "precio-bajo"`, y las cinco pantallas que analizan lo
//       muestran (informePrecioBajo) y piden «Analizarlo igual» con aceptosDelPedido (el del precio no acepta un cambio de veredicto);
//       En renta corta (12-dic-2026, pedido de Fabrizio): el mismo aviso ANTES de medir y de cobrar (semanal-str.ts ›
//       pasoAntesDeMedirStr), la ruta analizar-str le pasa la marca y responde lo mismo, y sus dos pantallas piden con lo aceptado;
//       «Analizar igual» del «no da» conserva el aviso del precio ya aceptado.
//   d · en los guardados, «Precio por revisar» en vez del veredicto: la lectura trae `venta` y la fila no ofrece «Ver en el mapa».
// Que digan lo correcto con datos lo prueba el banco (ID-23, ID-24, PB-01, PB-02 y PB-03); acá, que el código de la app use esas piezas.
// Verificado en rojo por mutación (11-dic-2026): cada chequeo de abajo cae al revertir la línea que vigila.
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { codigoConMarca, CODIGO_COPY } from "../../../src/lib/franco-conversa/base/codigos-charla";
import { textoBurbujaFranco } from "../../../src/lib/explorar/codigo";
import { PRECIO_BAJO_RADIO_COPY } from "../../../src/lib/avisos/precio-bajo-radio";

const leer = (p: string) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");
const sinComentarios = (s: string) => s.replace(/\/\*[^]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
const fuente = (p: string) => sinComentarios(leer(p));

/** Las pantallas que llaman a la ruta de «Analizar este» y ya manejan el aviso de cambio. */
export const PANTALLAS_ANALIZAR = [
  "src/app/explorar/explorar-cliente.tsx",
  "src/components/guia/GuiaBusqueda.tsx",
  "src/components/deptos/PrimeraSeleccion.tsx",
  "src/app/semanal/semanal-lista.tsx",
  "src/app/payments/return/page.tsx",
] as const;
/** Las dos que además analizan renta corta (/api/semanal/analizar-str), con su «no da» y su «Analizar igual». */
export const PANTALLAS_STR: readonly string[] = ["src/app/explorar/explorar-cliente.tsx", "src/app/semanal/semanal-lista.tsx"];

export function runPrecioBajoBordes(F: (m: string) => void): void {
  // b · el código F.
  const existe = { pedido: 70707, tipo: "existe" as const, codigo: 70707, avisoId: "mk-1", lugar: "La Moneda", precioUF: 900, fusionadoDe: null };
  const venta = { precioM2UF: 70, n: 24 };
  const r1 = codigoConMarca(existe, { precioUF: 900, m2: 45, venta });
  if (r1.tipo !== "no_publicado" || !r1.fueraDelMapa) F("b · un código con la marca de precio bajo el radio sigue como publicado");
  if (codigoConMarca(existe, { precioUF: 1950, m2: 45, venta }).tipo !== "existe") F("b · un código sobre el corte deja de estar publicado");
  if (codigoConMarca(existe, { precioUF: 900, m2: 45, venta: { precioM2UF: 70, n: 9 } }).tipo !== "existe") F("b · la marca se aplica con menos de 10 ventas en el radio");
  if (CODIGO_COPY.fueraDelMapa(70707, true) !== PRECIO_BAJO_RADIO_COPY.fueraDelMapa || PRECIO_BAJO_RADIO_COPY.fueraDelMapa !== "Ese depto ya no está en el mapa.") F("b · la frase no es «Ese depto ya no está en el mapa.»");
  const cod = fuente("src/lib/explorar/codigo-servidor.ts");
  if (!cod.includes("return codigoConMarca({ pedido, tipo: \"existe\"")) F("b · resolverCodigos no aplica la marca al código publicado");
  if (!cod.includes(".select(\"lat, lng, comuna, superficie_m2\")") || !cod.includes(".select(\"precio_uf, venta\")")) F("b · resolverCodigos no lee los m² ni las ventas del radio");

  // b · y el código de esas frases (y de cualquier respuesta de Franco) no se parte en su guion (12-dic-2026): las burbujas de las tres
  // conversaciones lo dibujan con el guion que no se corta. El barrido sobre todas las respuestas del banco lo hace el banco.
  if (/\bF-\d{5}/.test(textoBurbujaFranco("El F-10711 ya no está en el mapa. El F-11123 ya no está en el mapa.")) || textoBurbujaFranco("rinde 5 %") !== "rinde 5\u00a0%") F("b · textoBurbujaFranco deja el código con un guion que se corta (o suelta el %)");
  const conv = fuente("src/app/explorar/asesoria/conversacion.tsx");
  if (!conv.includes("const texto = textoBurbujaFranco(x.m.texto);")) F("b · el chat del mapa dibuja lo que dice Franco sin textoBurbujaFranco");
  const ase = fuente("src/app/explorar/asesoria/asesoria.tsx");
  if (!ase.includes('<span className="as-burbuja-t">{textoBurbujaFranco(burbuja)}</span>')) F("b · la frase junto al círculo de Franco se dibuja sin textoBurbujaFranco");
  if (!ase.includes("const sinCortePct = (t: string) => sinCortarCodigo(t)")) F("b · lo que Franco escribe en la asesoría no pasa por sinCortarCodigo");
  if ((fuente("src/components/franco/BarraDepto.tsx").match(/textoHasta\(sinCortarCodigo\(m\.m\.texto\)/g) ?? []).length < 3) F("b · la barra del depto dibuja alguna respuesta de Franco sin sinCortarCodigo");

  // c · «Analizar este».
  const auv = fuente("src/lib/guia/analizar-una-vez.ts");
  const iYa = auv.indexOf("return { estado: \"ya-creado\", id: r.analysisId };"), iAv = auv.indexOf("if (avisarPrecioBajo({ cobrado, precioBajo: p.precioBajo })) {"), iCob = auv.indexOf("const c = await p.cobrar();");
  if (iAv < 0 || iCob < 0 || iAv > iCob) F("c · el orquestador cobra sin mirar antes la marca de precio bajo");
  if (iYa < 0 || iAv < iYa) F("c · el aviso del precio frena abrir un informe ya creado");
  if (!/return !p\.cobrado && !!p\.precioBajo && !p\.precioBajo\.acepto;/.test(auv)) F("c · avisarPrecioBajo no exige marca, no aceptado y sin cobro hecho");
  const ruta = fuente("src/app/api/lo-que-sigue/guia/analizar/route.ts");
  if (!ruta.includes("precioBajo: precioBajoRadio(aviso.precioUF, aviso.m2, aviso.venta) ? { acepto: b.aceptoPrecioBajo === true || modoInvierte } : null,")) F("c · la ruta no le pasa la marca al orquestador");
  if (!ruta.includes("if (r.estado === \"precio-bajo\") return salir(NextResponse.json({ estado: \"precio-bajo\" }));")) F("c · la ruta no responde el aviso del precio");
  for (const p of PANTALLAS_ANALIZAR) {
    const s = fuente(p);
    if (!/d\.estado === "precio-bajo"\) \{ avisoVisto\.current = "precio-bajo";[^\n]*setInforme\(informePrecioBajo\(paso0\)\)/.test(s)) F(`c · ${p} no muestra el aviso del precio`);
    if (!s.includes("...aceptosDelPedido(aceptados.current)") || s.includes("aceptoCambio ? { aceptoCambio: true }")) F(`c · ${p} no pide «Analizarlo igual» con los avisos aceptados`);
    const conStr = PANTALLAS_STR.includes(p);
    const acumula = conStr
      ? "if (!aceptoCambio && !igual) aceptados.current = new Set(); else if (aceptoCambio && avisoVisto.current) aceptados.current.add(avisoVisto.current);"
      : "if (!aceptoCambio) aceptados.current = new Set(); else if (avisoVisto.current) aceptados.current.add(avisoVisto.current);";
    if (!s.includes(acumula)) F(`c · ${p} no acumula lo que aceptó${conStr ? " (o «Analizar igual» de renta corta olvida el aviso del precio ya aceptado)" : ""}`);
  }
  // c · en renta corta (12-dic-2026): antes de medir y de cobrar, con el mismo aviso; las dos pantallas que analizan renta corta lo piden.
  const sstr = fuente("src/lib/guia/semanal-str.ts");
  if (!/return avisarPrecioBajo\(\{ cobrado: false, precioBajo: p\.precioBajo \}\) \? "precio-bajo" : "medir";/.test(sstr)) F("c · pasoAntesDeMedirStr no decide con avisarPrecioBajo");
  const iPaso = sstr.indexOf("if (pasoAntesDeMedirStr({ precioBajo: p.precioBajo ? await p.precioBajo() : null }) === \"precio-bajo\") return { estado: \"precio-bajo\" };");
  const iPrep = sstr.indexOf("const prep = await p.preparar();"), iYaStr = sstr.indexOf("if (ya) return { estado: \"ya-creado\", id: ya };");
  if (iPaso < 0 || iPrep < 0 || iPaso > iPrep) F("c · en renta corta se mide (y se cobra) sin mirar antes la marca de precio bajo");
  if (iYaStr < 0 || iPaso < iYaStr) F("c · en renta corta el aviso del precio frena abrir un informe ya creado");
  const rstr = fuente("src/app/api/semanal/analizar-str/route.ts");
  if (!rstr.includes("return precioBajoRadio(precio, m2, (ev?.venta ?? null) as { precioM2UF?: number | null; n?: number | null } | null) ? { acepto: b.aceptoPrecioBajo === true } : null;")) F("c · la ruta de renta corta no le pasa la marca al orquestador");
  if (!rstr.includes("if (r.estado === \"precio-bajo\") return salir(NextResponse.json({ estado: \"precio-bajo\" }));")) F("c · la ruta de renta corta no responde el aviso del precio");
  for (const p of PANTALLAS_STR) {
    const s = fuente(p);
    const iF = s.indexOf("\"/api/semanal/analizar-str\"");
    // ⚠ ACTA (15-dic-2026, regla de Comprar t4): el cuerpo del pedido creció (topeDelInforme) y pasó los 600 caracteres de la ventana;
    // se mira la línea del cuerpo del MISMO fetch, no una vecindad.
    const cuerpo = iF < 0 ? "" : (s.slice(iF).split("\n").find((l) => l.includes("body: JSON.stringify(")) ?? "");
    if (iF < 0 || !cuerpo.includes("...aceptosDelPedido(aceptados.current)")) F(`c · ${p} no le pide a renta corta con los avisos aceptados`);
  }
  const iec = fuente("src/components/guia/InformeEnCamino.tsx");
  if ((iec.match(/\{INFORME_COPY\.precioBajo\}/g) ?? []).length < 2) F("c · el pop-up o la vuelta del pago no dicen el aviso del precio");
  if (!iec.includes("{(paso.paso === \"cambio\" || paso.paso === \"precio-bajo\") && (")) F("c · el aviso del precio no trae «Analizarlo igual»");
  // El principal del aviso del precio, en tinta (12-dic-2026): en el pop-up, la variante .wz-cta-tinta; en la vuelta del pago, PLANO.principal.
  if (!iec.includes("className={paso.paso === \"precio-bajo\" ? \"wz-cta wz-cta-modal wz-cta-tinta\" : \"wz-cta wz-cta-modal\"} onClick={igual}")) F("c · «Analizarlo igual» del aviso del precio no va en tinta en el pop-up");
  if (!/\.wz-cta\.wz-cta-tinta:not\(:disabled\) \{ background: var\(--tx\); color: var\(--page\); \}/.test(leer("src/components/formulario-v4/wizard-v4.css"))) F("c · falta la regla que pone en tinta el principal del aviso del precio");
  const vuelta = iec.slice(iec.indexOf("{paso.paso === \"precio-bajo\" && (\n        <>"));
  if (!/^[^]*?<button type="button" className=\{PLANO\.principal\} onClick=\{igual\}/.test(vuelta.slice(0, 900)) || !/principal: "[^"]*bg-\[var\(--franco-text\)\]/.test(leer("src/components/plano/plano.ts"))) F("c · «Analizarlo igual» de la vuelta del pago no va en tinta");

  // d · los guardados.
  const gs = fuente("src/lib/explorar/guardados-servidor.ts");
  // ⚠ ACTA 13-dic-2026 (regla de Comprar, tanda 3): con la regla, la lectura suma el nivel y la rebaja; apagada, la de siempre.
  // ⚠ ACTA 16-dic-2026 (regla de Comprar, ajuste de la t4): con la regla, el flujo sale de la columna del plazo del perfil (`colFlujo`); apagada, `COLS.f`.
  if (!gs.includes("${colFlujo === COLS.f ? COLS.f : `${COLS.f}, ${colFlujo}`}, arriendo, venta${regla ? \", nivel_activo, rebaja_comprar_pct\" : \"\"}`") || !gs.includes("venta: (e.venta ?? null) as VentaRadio | null")) F("d · la lectura de los guardados no trae las ventas del radio");
  const gc = fuente("src/app/dashboard/guardados-casa.tsx");
  if (!gc.includes("d.activo && !d.porRevisar ? <EnlaceCarga href={hrefEnMapa(d.avisoId)}")) F("d · un guardado con el precio por revisar ofrece «Ver en el mapa», donde ya no está");
}

/** Para el runner del QUICK: imprime su encabezado y sus fallas, y devuelve cuántas. */
export async function runPrecioBajoBordesTier(): Promise<{ hard: number }> {
  console.log("\n─── TIER PRECIO-BAJO-BORDES (el aviso mal publicado fuera del mapa: su código, «Analizar este» y los guardados) ───");
  const fallas: string[] = [];
  runPrecioBajoBordes((m) => fallas.push(m));
  for (const f of fallas) console.log(`  ✗ ${f}`);
  console.log(fallas.length ? `  ${fallas.length} falla(s) dura(s)` : "  ✓ PRECIO-BAJO-BORDES en orden");
  return { hard: fallas.length };
}

if (process.argv[1]?.endsWith("precio-bajo-bordes-catch-test.ts")) {
  void runPrecioBajoBordesTier().then((r) => process.exit(r.hard ? 1 : 0));
}
