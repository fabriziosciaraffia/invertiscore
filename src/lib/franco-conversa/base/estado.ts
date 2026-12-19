// ─────────────────────────────────────────────────────────────────────────────
// EL ESTADO DE LA CONVERSACIÓN (base de la conversación, parte 1, 03-dic-2026; docs/franco-operador/base-conversacion-fase0.md §2).
// El código lo guarda y lo actualiza en cada evento; el paso siguiente sale de acá (decidir.ts), no del modelo. Puro y serializable:
// viaja entero entre la pantalla y el servidor. Lo fija el tier FRANCO-BASE.
// ─────────────────────────────────────────────────────────────────────────────
import type { FiltroZona } from "./comandos";
import type { Lugar } from "./zona";
import type { ZonaCmp as ZonaCmpEstado } from "./comparar-zonas";
import type { Tope } from "./tope";
import type { SimDeptoEstado } from "../depto/simular";

/** 1 saber cuánto le alcanza · 2 ver sus deptos · 3 quedarse con pocos · 4 abrir uno · 5 avanzar con uno. */
export type Peldano = 1 | 2 | 3 | 4 | 5;
export const PELDANOS: Record<Peldano, string> = { 1: "saber cuánto le alcanza", 2: "ver sus deptos", 3: "quedarse con pocos", 4: "abrir uno", 5: "avanzar con uno" };

export type ClaveDato = "experiencia" | "tipoRenta" | "renta" | "compra" | "renta2" | "tipoRenta2" | "edad" | "pie" | "aporte" | "financiamiento" | "deudas" | "preaprobado" | "donde"
  /** El monto que el banco le preaprobó, en UF (clientes simulados, ronda 4): con él no se pide la renta. */
  | "preaprobadoUF"
  /** Lo que deja en su perfil desde una simulación del depto (parte 2, 06-dic-2026): el plazo en años y la tasa preaprobada en %. */
  | "plazo" | "tasaPre";
/** De dónde salió: lo dijo, tocó una opción, lo hizo en la pantalla. (Lo supuesto no se guarda acá: está en el tope.) */
export type Fuente = "dicho" | "opcion" | "accion";
export interface Dato { valor: string | number; fuente: Fuente; turno: number }

/** Una opción en pantalla. `valor`: si es la respuesta afirmativa o negativa a lo que Franco propuso (para leer «ya» o «no» escritos). */
export interface Opcion { id: string; texto: string; valor?: "si" | "no"; /** La nota bajo el botón (las dos puertas, lámina 07c): lo que cuesta. */ nota?: string;
 }

export type PreguntaAbierta =
  | { tipo: "dato"; clave: ClaveDato }
  | { tipo: "aclarar"; clave: "pie" | "renta" }
  | { tipo: "propuesta"; peldano: Peldano; /** El depto propuesto (peldaño 4: el que ver; peldaño 5: el que gestionar). */ id?: string;
      /** La recomendación del punto muerto (segunda pasada, regla 2): el «sí» cuenta de ese depto; no abre sus puertas. */ recomienda?: true }
  | { tipo: "alternativa"; lugar: string }
  | { tipo: "afinar" }
  /** Al mostrar una zona sin tope (06-dic-2026, decisión de Fabrizio): «¿Te digo cuáles te alcanzan?» · Sí / Solo quiero mirar. */
  | { tipo: "alcance" }
  | { tipo: "aviso" }
  | { tipo: "consentimiento" }
  /** Un monto sin etiqueta que pisaría un dato ya dado (Familia 4, 04-dic-2026): «Entiendo UF 1.917 como tu pie, ¿es así?». */
  | { tipo: "confirmar"; clave: "pie" | "renta" | "edad" | "deudas"; valor: number; rango?: true };

export interface EstadoConversacion {
  v: 1;
  /** «guion» solo si tocó Empezar (conversación 2); al pedir ver algo pasa a «libre» con lo ya respondido. */
  modo: "libre" | "guion";
  peldano: Peldano;
  peldanoMax: Peldano;
  perfil: Partial<Record<ClaveDato, Dato>>;
  tope: Tope | null;
  mirando: {
    lugar: Lugar | null;
    lugarFuente: Fuente | null;
    filtro: FiltroZona;
    filtroFuente: Fuente | null;
    deptoAbierto: string | null;
    tarjetasAbiertas: string[];
    /** Los 3 que Franco mostró (ids), si ya los mostró. */
    tres: string[];
    /** Por qué eligió cada uno de los 3 (id → razón de `elegirTres`): lo dice cuando le preguntan por uno (pasada del 04-dic-2026). */
    porQue?: Record<string, "rinde" | "pide_menos" | "distinto" | "otro" | "previo">;
    /** Los 3 que se cerraron al cambiar de zona (ronda 12, 06-dic-2026: «¿y por qué el 2?» tras mirar otra zona decía «no sé cuál es el
     *  undefined»): con ellos, Franco vuelve a esos 3 y contesta. */
    tresAntes?: { lugar: Lugar; filtro: FiltroZona; ids: string[]; porQue: Record<string, "rinde" | "pide_menos" | "distinto" | "otro" | "previo"> } | null;
    /** Los que firmó desde «Invertir con Franco» (las dos puertas): Franco no los vuelve a proponer. */
    firmados?: string[];
    /** Tocó «Invertir con Franco» sin el perfil (las dos puertas): Franco pidió los datos y, con el tope, sigue con ESE depto. */
    invertirPendiente?: { id: string; nuevo: boolean } | null;
    /** Pidió ver todos, le alcancen o no (tanda 6: «muéstrame todos», «sin mi perfil»): el perfil sigue guardado, el mapa sin el lente. */
    sinLente?: true;
  };
  preguntaAbierta: PreguntaAbierta | null;
  /** Las opciones que están en pantalla (para leer lo que la persona escribe como si las tocara). */
  opciones: Opcion[];
  /** Lo que Franco propuso, por peldaño propuesto: una sola vez por peldaño. */
  propuestas: Partial<Record<Peldano, "abierta" | "si" | "no">>;
  /** Dijo que no a dar sus datos («Prefiero mirar primero»): no se le vuelven a pedir hasta que los pida. */
  noAlDato: boolean;
  /** Los datos que dijo que no dará todavía (tanda 3, punto D de Fabrizio): aunque después dé otro, ese no se vuelve a pedir hasta que lo dé. */
  noDara?: ClaveDato[];
  afinarOfrecido: boolean;
  avisoOfrecido: null | "abierta" | "si" | "no";
  alternativasPropuestas: string[];
  /** Respuestas seguidas de pura información (dudas sin avanzar). */
  infoSeguidas: number;
  /** El último dato que dio (para leer «no, son 2,5 millones» como corrección). */
  ultimoDato: ClaveDato | null;
  cuenta: boolean;
  turno: number;
  /** LO QUE FRANCO YA PROPUSO, POR PROPUESTA Y POR DEPTO (Familia 1, 04-dic-2026, decisión de Fabrizio): «puertas:<id>» (verlo o
   *  invertir), «invertir:<id>», «tres:<vista>», «mapa:<vista>». Cada una se dice UNA vez; si la persona dijo que no, no vuelve a salir
   *  en la conversación salvo que la pida. Lo fija el tier FRANCO-BASE (el invariante «la misma propuesta no sale dos veces»). */
  ofrecido?: Record<string, "abierta" | "si" | "no">;
  /** El turno en que preguntó «¿Te digo cuáles te alcanzan?» (06-dic-2026): el turno siguiente quedan los botones, sin repetirla. */
  alcanceEn?: number;
  /** Ya dijo la explicación larga de las dos puertas («Yo gestiono la compra…»): después basta la pregunta corta. */
  largaDicha?: boolean;
  /** Las cifras que Franco dijo en sus dos últimos turnos (UF y pesos): repetirlas es un acuse, no un dato nuevo (Familia 4). */
  cifras?: number[];
  /** Las UF que Franco dijo en su último turno con cifras en UF: «¿y eso en pesos?» las pasa a pesos con la UF del día (05-dic-2026). */
  ufDichas?: number[];
  /** Lo que Franco dijo en su último turno con texto (sin la duda): no lo repite tal cual en el siguiente (05-dic-2026). */
  dichos?: string[];
  /** El dato que Franco preguntó con palabras y en qué turno (05-dic-2026, ronda 10): la misma pregunta se calla solo en el turno siguiente. */
  preguntoEn?: { clave: string; turno: number };
  /** La vista (lugar, filtro y tope) donde ya ofreció el respaldo (R8): el reloj no lo repite en la misma vista. */
  respaldo?: string | null;
  /** Ya recomendó un depto por su cuenta en un punto muerto (05-dic-2026, segunda pasada de Fabrizio, regla 2): una vez en la conversación. */
  recomendo?: boolean;
  /** Dijo que no, «Seguir mirando» o «Verlos todos en el mapa» (segunda pasada, ajuste 12): el reloj quieto no vuelve a ofrecer un depto ni
   *  sus puertas hasta que la persona escriba o toque algo. */
  calla?: boolean;
  /** Las sugerencias que la persona ya tocó o escribió igual (06-dic-2026; `claveDePregunta`): no vuelven a salir. */
  preguntadas?: string[];
  /** Ya dijo una vez lo que puede hacer («Puedo mostrarte otra zona…», sugerencias.ts › CAPACIDADES). */
  capacidades?: boolean;
  /** FRANCO DENTRO DEL DEPTO (parte 1, 06-dic-2026): los deptos (su clave, «analisis:<id>» o «aviso:<id>») donde ya saludó con «Ya tienes
   *  este depto abierto…». La segunda vez que se abre, la barra sigue la conversación sin repetirlo. */
  deptosSaludados?: string[];
  /** REDISEÑO (08-dic-2026): la clave del depto cuya bienvenida sigue siendo la última respuesta. Al recargar la página, la barra vuelve
   *  con las tres sugerencias de la bienvenida (con su etiqueta), no con otras bajo ella. Cualquier turno dentro del depto lo borra. */
  bienvenidaVigente?: string | null;
  /** FRANCO DENTRO DEL DEPTO, PARTE 2 (06-dic-2026): lo que la persona simuló en el depto abierto (uno a la vez). No cambia el perfil, el
   *  informe ni el mapa: solo «Sí, cámbialo» escribe en el perfil (depto/simular.ts › GUARDABLES). */
  simDepto?: SimDeptoEstado | null;
  /** El monto que Franco pidió en el depto con el campo guiado: la renta o el pie para «¿Me alcanza?», o el pie para simular. */
  deptoPide?: { clave: string; dato: "renta" | "pie" | "sim_pie" } | null;
  /** Tanda 5: el turno en que Franco preguntó «Te mostré tres. ¿De cuál te cuento?». A la segunda no se repite. */
  cualEn?: number;
  /** PARTE 4 (07-dic-2026, A1): los botones de «¿Con cuál?» que mostró en el depto `clave` (las claves de los otros, en orden: el botón
   *  `dep_cmp_<i>` es `otros[i]`), y si la persona tocó «Otro» (lo siguiente que escriba es la comuna o el precio). */
  deptoCmp?: { clave: string; otros: string[]; pideOtro?: boolean } | null;
  /** PASADA DE CLAUDE (09-dic-2026, punto 1): los parecidos del mapa que ya mostró en este depto (claves `aviso:<id>`, los últimos 24):
   *  «muéstrame otros parecidos» trae los que no mostró y, sin más, «Elegir otro en el mapa». */
  parecidosVistos?: { clave: string; ids: string[] } | null;
  /** A2: el par que acaba de comparar en el depto `clave`: «¿cuál me recomiendas de los dos?» se refiere a `otro`. */
  deptoPar?: { clave: string; otro: string; /** Parte 4b (A4): ya mostró la tarjeta del par; si la persona aclara, no la repite. */ tarjeta?: boolean } | null;
  /** PARTE 4b (07-dic-2026, A6): los temas del depto que ya respondió por código (mes, gastos, riesgo, arriendo, rinde…), con la clave del
   *  depto: «Sí puedo decirte…» no vuelve a ofrecer lo que ya dijo. */
  temasDichos?: { clave: string; temas: string[] } | null;
  /** B4: el perfil antes del último cambio guardado desde el depto, para «Deshacer» (los datos de antes; null = no lo tenía). */
  deshacer?: { clave: string; antes: Partial<Record<"pie" | "plazo" | "tasaPre", number | null>> } | null;
  /** B4: el cambio de perfil que pidió con palabras («vuelve a dejar mi plazo en 30 años») y espera su «Sí». */
  perfilPend?: { clave: string; valores: Partial<Record<"pie" | "plazo" | "tasaPre", number>> } | null;
  /** C7 (parte 4): ya dijo una vez que la decisión es de la persona (solo cabe si ella le pidió decidir). No lo vuelve a decir. */
  decisionDicha?: boolean;
  /** A5 (parte 4b): ya pidió una vez que Franco decida; la segunda, el código lo explica en simple (sin repetir las cifras). */
  decidirPedido?: boolean;
  /** G2 (parte 4): el último depto donde conversó (su clave, su nombre y si dejó algo simulado sin guardar). Al volver al mapa, Franco
   *  pregunta UNA vez «¿Seguimos con el de …?» (`dicha`). Lo simulado no cambia el mapa: vive en `simDepto`, no en el perfil ni el tope. */
  vueltaDepto?: { clave: string; nombre: string; simulado: boolean; dicha?: boolean } | null;
  /** COMPARAR EN LA CONVERSACIÓN DEL MAPA (el recorrido de la página, tercera prueba, 09-dic-2026): la última comparación que quedó en el
   *  hilo (sus ids, en el turno en que se dijo) y el depto que Franco nombró último («ese», «el otro»). La misma comparación seguida no se
   *  repite (comparar-mapa-charla.ts). */
  cmpMapa?: { ids: string[]; turno: number; ultimo: string | null; nombres?: string[] } | null;
  /** COMPARAR DOS COMUNAS (tanda 8, láminas 18 y 18a): las dos zonas con sus cifras, en el turno en que se dijo. Franco contesta sobre ella
   *  mientras sea lo último (`turno` el de la respuesta); cualquier otro pedido la cierra (la pantalla deja el encuadre de las dos). */
  cmpZonas?: { zonas: [ZonaCmpEstado, ZonaCmpEstado]; turno: number; comunas: boolean } | null;
  /** D (tercera prueba): la pregunta del guion que Franco ya retomó UNA vez después de atender otro pedido. Si la persona pide otra cosa
   *  en vez de contestarla, no la vuelve a retomar (queda en el modo libre). */
  guionRetomado?: string | null;
  /** EL GUION QUE VUELVE (paso 6, 19-dic-2026, decisión de Fabrizio): la conversación dejó el guion con preguntas por hacer (un pedido
   *  del mapa, el tope, un botón de la respuesta) sin que la persona dijera que no. Mientras quede alguna, Franco la retoma después de
   *  responder (decidir.ts › retomarPendiente). Se borra al volver al guion o cuando ya no falta ninguna. */
  guionPendiente?: string | null;
  /** Las preguntas del guion que Franco ya retomó así: una sola vez cada una. */
  retomados?: string[];
  /** E (tercera prueba): ya leyó el perfil guardado de la cuenta (inv_perfiles) y completó lo que la conversación no sabía. */
  perfilLeido?: boolean;
  /** Paso 5 (Afinar, 15-dic-2026): la hora del último dato afinado en Mi perfil que esta conversación ya sembró (perfil-guardado.ts ›
   *  resembrarAfinado). Vacío = ninguno. */
  perfilSello?: string;
}

/** LA RESPUESTA VA SOLA (vara estricta, decisión de Fabrizio del 09-dic-2026; reemplaza la regla D, que retomaba la pregunta del guion en
 *  el mismo turno): a mitad del guion, lo que se contesta va solo y la pregunta pendiente vuelve con este botón o en el turno siguiente. */
export const OPC_SEGUIR_GUION: Opcion = { id: "seguir_guion", texto: "Seguir con las preguntas" };

export function estadoInicial(o: { cuenta?: boolean } = {}): EstadoConversacion {
  return {
    v: 1, modo: "libre", peldano: 1, peldanoMax: 1, perfil: {}, tope: null,
    mirando: { lugar: null, lugarFuente: null, filtro: {}, filtroFuente: null, deptoAbierto: null, tarjetasAbiertas: [], tres: [] },
    preguntaAbierta: null, opciones: [], propuestas: {}, noAlDato: false, afinarOfrecido: false, avisoOfrecido: null,
    alternativasPropuestas: [], infoSeguidas: 0, ultimoDato: null, cuenta: !!o.cuenta, turno: 0, respaldo: null,
  };
}

/** Lo que la persona hace o dice. `quieto`: la pantalla lo manda cuando pasan los segundos del punto muerto sin tocar ni escribir;
 *  `escribiendo`/`moviendo` = true si en ese momento escribe o arrastra el mapa (entonces Franco no propone). */
/** Si el depto quedó en Mis deptos al firmar: sí, ya estaba, fuera de su alcance, el máximo de deptos u otra cosa. */
export const SUMADOS = ["si", "ya", "fuera", "maximo", "otro"] as const;
export type SumadoFirma = (typeof SUMADOS)[number];

export type Evento =
  | { tipo: "empezar" }
  /** `guiado`: lo escribió en el campo del monto en modo numérico (no pasa por el lector: el código lo lee tal cual). */
  | { tipo: "dice"; texto: string; guiado?: boolean }
  | { tipo: "toca"; id: string }
  | { tipo: "mapa"; lugar?: string; filtro?: FiltroZona }
  | { tipo: "abre"; id: string }
  /** Abrió el depto de verdad (tocó «Ver este depto» y gastó el análisis): lo manda la pantalla, nunca un «sí» escrito. */
  | { tipo: "abrio"; id: string }
  | { tipo: "quieto"; s: number; escribiendo?: boolean; moviendo?: boolean }
  | { tipo: "avanzar"; depto: { id: string; nuevo: boolean } }
  /** Firmó la orden desde la hoja de «Invertir con Franco» (lámina B): el depto y si quedó en Mis deptos. */
  | { tipo: "firma"; id?: string; sumado?: SumadoFirma }
  /** Cerró la hoja de la cuenta sin crearla (✕, Escape, «Ahora no» o tocando afuera): el depto que la abrió y por qué se abrió. */
  | { tipo: "cerro"; hoja: "cuenta"; id?: string; motivo?: MotivoHojaCuenta }
  | { tipo: "cuenta" }
  /** La barra de Franco se montó dentro de un depto abierto (el informe o Mis deptos). El depto NO viaja en el evento: va aparte, como
   *  id, y el servidor verifica que es de la persona (depto/datos-servidor.ts › datosDelDepto). */
  | { tipo: "en_depto" }
  /** La comparación del mapa se abrió (o cambió): los ids van aparte, en el contexto de la pantalla, y las cifras las recalcula el
   *  servidor (comparar-mapa-servidor.ts). Franco deja la tabla y la frase en la conversación. */
  | { tipo: "comparo" };
export const MOTIVOS_HOJA_CUENTA = ["ver", "aviso", "invertir"] as const;
export type MotivoHojaCuenta = (typeof MOTIVOS_HOJA_CUENTA)[number];

export const valorDe = <T extends string | number>(e: EstadoConversacion, k: ClaveDato): T | undefined => e.perfil[k]?.valor as T | undefined;
export const tiene = (e: EstadoConversacion, k: ClaveDato) => e.perfil[k] != null;
