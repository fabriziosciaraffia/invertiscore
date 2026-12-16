// ─────────────────────────────────────────────────────────────────────────────
// LO QUE FRANCO LE PIDE A LA PANTALLA (base de la conversación, parte 1, 03-dic-2026). Traído de la etapa 1 del operador
// (`operador-comandos.ts` de la rama claude/franco-operador-e1), sin el comando «anotar»: anotar ya no es algo que se le pide a la
// pantalla, lo hace el código dentro del estado. Mostrar es inmediato y no cambia el perfil; lo que compromete (ver un depto, crear la
// cuenta, firmar) es siempre una hoja o un botón que aprieta la persona. Puro. Lo fija el tier FRANCO-BASE.
// ─────────────────────────────────────────────────────────────────────────────

/** El lugar de una vista, para el círculo de la estación y el chip. Las coordenadas salen de la lista del repo, no del navegador. */
export interface LugarVista { tipo: "estacion" | "comuna"; nombre: string; lat: number; lng: number; radioM: number | null }
/** El filtro de la búsqueda: dormitorios (0 = estudio, 4 = 4 o más), que se paguen solos y un precio máximo. Estacionamiento no: no hay dato. */
/** `rindeMin`: que rindan más de ese % al año por arriendo, en bruto (el arriendo de un año sobre el precio publicado). */
export interface FiltroZona { dormitorios?: number[]; solos?: boolean; minUF?: number; maxUF?: number; rindeMin?: number; cercaMetro?: boolean }
/** El rango de precio dicho (06-dic-2026, pasada de Fabrizio): «bajo UF 2.000», «sobre UF 1.980» o «entre UF 1.980 y UF 2.000». */
export const precioTxt = (f: Pick<FiltroZona, "minUF" | "maxUF">): string => {
  const m = (n: number) => Math.round(n).toLocaleString("es-CL");
  return f.minUF != null && f.maxUF != null ? ` entre UF ${m(f.minUF)} y UF ${m(f.maxUF)}` : f.minUF != null ? ` sobre UF ${m(f.minUF)}` : f.maxUF != null ? ` bajo UF ${m(f.maxUF)}` : "";
};
/** Con un precio recién dicho que choca con el que ya estaba (mínimo sobre el máximo), manda el recién dicho. */
export function rangoCoherente(f: FiltroZona, dicho: FiltroZona): FiltroZona {
  if (f.minUF == null || f.maxUF == null || f.minUF < f.maxUF) return f;
  const out = { ...f };
  if (dicho.minUF != null && dicho.maxUF == null) delete out.maxUF; else delete out.minUF;
  return out;
}

export const MAX_IDS_COMANDO = 3000;

export type Comando =
  /** Mostrar en el mapa estos deptos (los que le alcanzan en la zona, o los que convienen si todavía no hay tope). */
  // Con tope (tanda 6, el perfil es un lente): `grises` = los que convienen y no le alcanzan (el mapa los pinta en gris, con su precio);
  // `convienen` y `topeUF`, para el cartel; `todos` = pidió verlos todos: todos en color, con «Solo los que me alcanzan» para volver.
  // `zonas` (tanda 8, lámina 18a): comparando dos comunas, el mapa encuadra las dos con su borde y su nombre; `conclusion`, para la burbuja.
  | { tipo: "mostrar"; ids: string[]; n: number; etiqueta: string; lugar: LugarVista | null; filtro?: FiltroZona; grises?: string[]; convienen?: number; topeUF?: number | null; todos?: boolean; zonas?: LugarVista[]; conclusion?: string }
  /** Los 3 que Franco miraría primero, numerados en el mapa. */
  | { tipo: "tres"; ids: string[] }
  /** La tarjeta destacada del tope. */
  | { tipo: "tarjeta_tope"; tope: "estimado" | "afinado"; uf: number; supuestos: string[] }
  /** Una hoja que abre la persona: crear la cuenta, firmar la orden de visita con su WhatsApp. */
  | { tipo: "hoja"; hoja: "cuenta" | "firma"; /** La firma: el depto de «Invertir con Franco». */ id?: string }
  /** Sin pie: los nuevos con pie en cuotas de un lugar (o de todo el mapa). */
  | { tipo: "mostrar_nuevos"; lugar: LugarVista | null; n: number }
  /** Salir de la vista de Franco: lo mismo que el botón «Volver al mapa» («muéstrame todo», «saca la zona»; 04-dic-2026). */
  | { tipo: "volver" }
  /** «Limpia los filtros» (tanda 6): sin lugar y sin los filtros del menú, todo Santiago. */
  | { tipo: "limpiar" }
  /** Dejar activa una de sus 3 tarjetas, con su «Ver este depto» a la vista (abrirla la toca la persona; 04-dic-2026). */
  | { tipo: "activo"; id: string }
  /** COMPARAR (tercera prueba, 09-dic-2026): sin ids, el mapa pasa al modo comparar y espera el primer depto; con dos o tres, abre la
   *  comparación de esos. Sin cuenta, la pantalla pide la cuenta. */
  // `agregar` (tanda 2 del banco, punto 5): con la comparación abierta, el mapa vuelve con esos marcados y espera otro depto.
  | { tipo: "comparar"; ids: string[]; agregar?: boolean };

const esNum = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const esTxt = (x: unknown, max = 120): x is string => typeof x === "string" && x.length > 0 && x.length <= max;
const esLugar = (x: unknown): boolean => { const l = x as Record<string, unknown> | null; return !!l && (l.tipo === "estacion" || l.tipo === "comuna") && esTxt(l.nombre, 60) && esNum(l.lat) && esNum(l.lng); };

/** ¿Es un comando que la pantalla puede aplicar? Todo lo que llega del servidor pasa por acá. */
export function validarComando(x: unknown): x is Comando {
  const c = x as Record<string, unknown> | null;
  if (!c || typeof c !== "object") return false;
  switch (c.tipo) {
    case "mostrar": {
      if (!Array.isArray(c.ids) || c.ids.length > MAX_IDS_COMANDO || !c.ids.every((i) => esTxt(i, 80))) return false;
      if (!esNum(c.n) || !esTxt(c.etiqueta)) return false;
      const l = c.lugar as Record<string, unknown> | null | undefined;
      if (l != null && (!(l.tipo === "estacion" || l.tipo === "comuna") || !esTxt(l.nombre, 60) || !esNum(l.lat) || !esNum(l.lng))) return false;
      if (c.grises != null && (!Array.isArray(c.grises) || c.grises.length > MAX_IDS_COMANDO || !c.grises.every((i) => esTxt(i, 80)))) return false;
      if (c.convienen != null && !esNum(c.convienen)) return false;
      if (c.topeUF != null && !esNum(c.topeUF)) return false;
      if (c.todos != null && typeof c.todos !== "boolean") return false;
      if (c.zonas != null && (!Array.isArray(c.zonas) || c.zonas.length !== 2 || !c.zonas.every((z) => esLugar(z)))) return false;
      if (c.conclusion != null && !esTxt(c.conclusion, 300)) return false;
      return true;
    }
    case "tres": return Array.isArray(c.ids) && c.ids.length <= 3 && c.ids.every((i) => esTxt(i, 80));
    case "tarjeta_tope": return (c.tope === "estimado" || c.tope === "afinado") && esNum(c.uf) && Array.isArray(c.supuestos);
    case "hoja": return c.hoja === "cuenta" || c.hoja === "firma";
    case "mostrar_nuevos": {
      const l = c.lugar as Record<string, unknown> | null | undefined;
      return esNum(c.n) && (l == null || ((l.tipo === "estacion" || l.tipo === "comuna") && esTxt(l.nombre, 60) && esNum(l.lat) && esNum(l.lng)));
    }
    case "volver": return true;
    case "limpiar": return true;
    case "activo": return esTxt(c.id, 80);
    case "comparar": return Array.isArray(c.ids) && c.ids.length <= 3 && c.ids.every((i) => esTxt(i, 80)) && (c.agregar == null || typeof c.agregar === "boolean");
    default: return false;
  }
}

/** Lo que hizo Franco, en la barra del teléfono: «Te muestro los 13 cerca de Manuel Montt.» */
export function lineaMostrar(n: number, etiqueta: string): string {
  if (n === 0) return `No hay deptos ${etiqueta} que mostrar.`;
  if (n === 1) return `Te muestro el único ${etiqueta}.`;
  return `Te muestro los ${n.toLocaleString("es-CL")} ${etiqueta}.`;
}

/** La pastilla de arriba del mapa (lámina 10 de la e1): «13 deptos» en negrita y la etiqueta de la vista. */
export function chipVista(n: number, etiqueta: string): { fuerte: string; resto: string } {
  return { fuerte: `${n.toLocaleString("es-CL")} ${n === 1 ? "depto" : "deptos"}`, resto: etiqueta };
}

/** EL CARTEL DE LA VISTA CON EL PERFIL (tanda 6, láminas 17 y 17b): cuántos convienen, cuántos le alcanzan y por qué hay grises.
 *  null = la pastilla de siempre (sin tope o sin ninguno fuera). */
export function cartelVista(c: { n: number; etiqueta: string; grises?: string[]; convienen?: number; topeUF?: number | null; todos?: boolean }, sinGrises = false):
  { titulo: string; texto: string; boton: string | null; lente?: true } | null {
  if (c.topeUF == null) return null;
  const g = c.grises?.length ?? 0;
  const conv = c.convienen ?? c.n + g;
  const titulo = `${c.etiqueta.charAt(0).toUpperCase()}${c.etiqueta.slice(1)} ${conv === 1 ? "conviene 1" : `convienen ${conv.toLocaleString("es-CL")}`}`;
  const uf = `UF ${Math.round(c.topeUF).toLocaleString("es-CL")}`;
  // «Muéstrame todos» (A6): la forma de volver va también en el cartel, no solo en el chat (revisión visual del 10-dic-2026).
  if (c.todos) return { titulo, texto: "Todos en color, te alcancen o no. Tu perfil sigue guardado.", boton: CARTEL_COPY.soloAlcanzan, lente: true };
  if (!g) return null;
  // Con el tope en cero (las deudas no dejan espacio para un dividendo) no se dice «llegas hasta UF 0» (decisión de Fabrizio al aprobar
  // el paso 5, 15-dic-2026): se dice como Mi perfil, sin cifra.
  if (!c.n) return { titulo, texto: c.topeUF <= 0 ? CARTEL_COPY.sinCredito : `Con tu perfil llegas hasta ${uf} y ninguno te alcanza. Se ven en gris.`, boton: null };
  const alc = c.n === 1 ? "Te alcanza 1." : `Te alcanzan ${c.n.toLocaleString("es-CL")}.`;
  if (sinGrises) return { titulo, texto: `${alc} Escondí los otros ${g === 1 ? "1" : g.toLocaleString("es-CL")}.`, boton: CARTEL_COPY.verGrises };
  return { titulo, texto: `${alc} ${g === 1 ? "El otro se ve en gris." : `Los otros ${g.toLocaleString("es-CL")} se ven en gris.`}`, boton: CARTEL_COPY.soloAlcanzan };
}
export const CARTEL_COPY = { soloAlcanzan: "Solo los que me alcanzan", verGrises: "Ver también los que no me alcanzan", sinCredito: "Con tu perfil de hoy no te alcanza para un crédito. Se ven en gris.", sinCreditoUno: "Hoy no te alcanza para un crédito.", sinCreditoChat: "Con tu perfil de hoy no te alcanza para un crédito." } as const;
/** LA LÍNEA DE LA TARJETA DE UN GRIS (tanda 6, lámina 17a): por qué no le alcanza, con lo que pide y lo que tiene. */
export function lineaNoAlcanza(o: { precioUF: number; pideUF: number; pieUF: number | null; topeUF: number }): string {
  const m = (x: number) => Math.round(x).toLocaleString("es-CL");
  if (o.pieUF != null && o.pideUF > o.pieUF) return `Necesitas UF ${m(o.pideUF)} para partir y tú tienes UF ${m(o.pieUF)}.`;
  if (!(o.topeUF > 0)) return `Cuesta UF ${m(o.precioUF)}. ${CARTEL_COPY.sinCreditoUno}`;
  return `Cuesta UF ${m(o.precioUF)} y con tu perfil llegas hasta UF ${m(o.topeUF)}.`;
}
export const NO_ALCANZA_COPY = { fuerte: "Con tu perfil no te alcanza." } as const;

export const VISTA_FRANCO_COPY = {
  /** Sale de la vista que armó Franco: el mapa vuelve a todo. */
  volver: "← Volver al mapa",
  pregunta: "¿Qué buscas?",
} as const;
