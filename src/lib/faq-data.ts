import { COMPARABLES_TEXTO, TIEMPO_ANALISIS } from "@/lib/stats";
import { COMPARAR_MAPA_MAX } from "@/lib/explorar/comparar-mapa";
import { MARCADOS_MAX, MARCADOS_MIN } from "@/lib/mis-deptos/mis-deptos";
import { etiquetaVeredicto } from "./veredicto-etiqueta";
import { COMUNAS_DISPONIBLES } from "@/lib/comunas-disponibles";

export interface FAQItem {
  id: string;
  q: string;
  a: string;
}

export interface FAQSection {
  title: string;
  items: FAQItem[];
}

/**
 * Fuente única de FAQ. Antes coexistían dos arrays: el completo en
 * `faq/page.tsx` y un teaser de 4 ítems en `pricing/page.tsx` (drift de copy
 * en "¿Necesitas factura?"). Ahora ambas páginas leen de acá.
 *
 * `pricing/page.tsx` arma su teaser con `getFAQItemsByIds()` y los ids
 * estables ("caducan", "cambiar-plan", "cancelar", "factura"). El resto de
 * los ids son slugs estables para futuras referencias cruzadas.
 */
/** `comparables` (05-nov-2026, comparables-vivos.ts): la cifra en vivo; la página del FAQ la pasa. */
export function faqSecciones(comparables: string = COMPARABLES_TEXTO): FAQSection[] {
  return [
  {
    title: "Sobre Franco",
    items: [
      {
        id: "que-es-franco",
        q: "¿Qué es Franco?",
        a: "Franco es una plataforma que analiza departamentos como inversión en Chile. Te dice si un depto es buen negocio, a qué precio conviene y qué retorno puedes esperar — con datos reales, no con la opinión de un corredor.",
      },
      {
        id: "que-es-franco-score",
        q: "¿Qué es el Franco Score?",
        a: "Es un puntaje de 1 a 100 que evalúa qué tan buena inversión es un departamento, considerando rentabilidad, flujo de caja, plusvalía esperada, riesgo y eficiencia del capital. A mayor score, mejor inversión.",
      },
      {
        id: "veredictos",
        q: "¿Qué significan los veredictos?",
        a: `${etiquetaVeredicto("COMPRAR", "banda")} significa que los números cierran bien. ${etiquetaVeredicto("AJUSTA SUPUESTOS", "banda")} significa que hay potencial pero algún supuesto (precio, ocupación, estructura) hace que la operación quede justa — revisa antes de avanzar. ${etiquetaVeredicto("BUSCAR OTRA", "banda")} significa que los números no cierran y probablemente hay mejores opciones.`,
      },
      {
        id: "datos",
        q: "¿De dónde salen los datos?",
        a: `Analizamos información de mercado de ${comparables} propiedades en ${COMUNAS_DISPONIBLES.length} comunas de Santiago. Los datos incluyen precios de venta, arriendos y condiciones actuales del mercado.`,
      },
      {
        id: "confiabilidad",
        q: "¿Qué tan confiable es el análisis?",
        a: "Franco usa los mismos modelos financieros que usan los inversionistas profesionales: TIR, lo que rinde la plata que pones, rentabilidad neta, proyecciones de flujo. La diferencia es que lo automatizamos y lo hacemos accesible. Dicho esto, ningún modelo predice el futuro con certeza — Franco te da la mejor foto posible con los datos disponibles.",
      },
      {
        id: "reemplaza-corredor",
        q: "¿Franco reemplaza a un corredor?",
        a: "No. Franco complementa tu proceso de decisión. Un corredor te muestra propiedades y gestiona la transacción; Franco te dice si esa propiedad es buen negocio como inversión, con datos.",
      },
      {
        id: "saber-finanzas",
        q: "¿Necesito saber de finanzas para entender el análisis?",
        a: `No. Franco traduce los números a un veredicto claro —${etiquetaVeredicto("COMPRAR", "banda")}, ${etiquetaVeredicto("AJUSTA SUPUESTOS", "banda")} o ${etiquetaVeredicto("BUSCAR OTRA", "banda")}— con recomendaciones concretas. Si quieres entrar al detalle de los cálculos, están todos disponibles; pero no necesitas hacerlo para decidir.`,
      },
      {
        id: "datos-previos",
        q: "¿Necesito juntar la tasa de mi crédito, los precios de arriendo, los gastos comunes y todo eso antes de analizar?",
        a: "No. Con la dirección de la propiedad basta para partir. El resto lo completamos con parámetros de mercado, y tú los ajustas si tienes datos más precisos.",
      },
    ],
  },
  {
    title: "Sobre el pago",
    items: [
      {
        id: "que-incluye",
        q: "¿Qué incluye el análisis?",
        // LO QUE EXISTE (05-nov-2026, auditoría de promesas parte 3): decía «análisis de sensibilidad con 3 escenarios» (lo que hay
        // es cuánto puede bajar el arriendo antes de que cambie el veredicto), «panel para ajustar variables» (es la grilla de pie y
        // plazo) y «ambas comparadas» (el comparativo no se crea: ambas-flag.ts).
        a: "Un análisis personalizado de tu depto, con los datos de su zona: el veredicto y el precio sugerido para negociar, el flujo de cada mes, el resultado a 10 años y cómo salir (vender o refinanciar), cuánto puede bajar el arriendo antes de que cambie el veredicto, y cómo cambia el resultado con otro pie y otro plazo. Es un solo análisis, en la modalidad que elijas: arriendo tradicional o renta corta (Airbnb).",
      },
      {
        id: "analizar-varios",
        q: "¿Puedo analizar varios departamentos?",
        a: "Sí. Puedes analizar cuantos quieras — cada departamento usa un crédito. Tu cuenta trae un crédito de regalo; para seguir, compras un pack de 3 créditos o te suscribes al Plan Franco, con 20 al mes.",
      },
      {
        id: "comparar-analisis",
        q: "¿Puedo comparar mis deptos?",
        // LO QUE EXISTE (⚠ ACTA 17-dic-2026, Fabrizio: nadie pierde el «Comparar» del inicio). Tres lugares, y cada uno dicho con su
        // condición, sin prometer lo que la persona no ve: el inicio con dos análisis o más (va a Mis deptos o a la comparación de todos,
        // según enlaceCompararInicio), el mapa (la tarjeta del pin, hasta COMPARAR_MAPA_MAX) y Mis deptos «si lo ves en el menú» (de
        // MARCADOS_MIN a MARCADOS_MAX, con el mismo supuesto). Ninguno elige un ganador.
        a: `Sí. Con dos análisis o más, en tu inicio, en «Deptos vistos», toca «Comparar» y los ves lado a lado. En el mapa también: abre un depto, toca «Comparar» y eliges hasta ${COMPARAR_MAPA_MAX}. Y si en el menú de tu cuenta ves Mis deptos, ahí marcas de ${MARCADOS_MIN} a ${MARCADOS_MAX} de los deptos que viste desde el mapa o tu selección y los comparas con el mismo pie y plazo.`,
      },
      {
        id: "caro-complejo",
        q: "Me parece caro y complejo.",
        a: `${TIEMPO_ANALISIS.charAt(0).toUpperCase()}${TIEMPO_ANALISIS.slice(1)} obtienes un análisis de inversión equivalente al de un equipo de finanzas corporativo, por el precio de dos cafés. Y el primero es gratis, te lo regalamos.`,
      },
      {
        id: "factura",
        q: "¿Necesitas factura?",
        a: "Cada compra genera una boleta, y junto a ella te llega un correo con los pasos para convertirla en factura. El trámite es simple y lo haces tú mismo.",
      },
    ],
  },
  {
    title: "Sobre planes y suscripción",
    items: [
      {
        id: "caducan",
        q: "¿Los créditos caducan?",
        a: "Los que compras sueltos o en pack no vencen. Los del Plan Franco se acumulan: los de cada mes vencen a los 12 meses. El crédito de regalo vence a los 30 días.",
      },
      {
        id: "cambiar-plan",
        q: "¿Qué planes hay?",
        a: "Uno: el Plan Franco, 20 créditos al mes por $39.990. Si ves pocos deptos, el pack de 3 por $19.990 no vence. Si ya tenías otro plan, lo sigues teniendo como lo contrataste.",
      },
      {
        id: "cancelar",
        q: "¿Qué pasa si cancelo?",
        a: "El plan no se renueva más. Mantienes acceso hasta el fin del mes pagado, y los créditos que ya tienes siguen vigentes hasta que vencen. Lo cancelas en tu cuenta.",
      },
    ],
  },
  {
    title: "Sobre inversión inmobiliaria",
    items: [
      {
        id: "flujo-negativo",
        q: "¿Por qué en el 95% de los deptos pones plata cada mes?",
        a: "Con las tasas hipotecarias actuales en Chile (~4-5%), es matemáticamente casi imposible que el arriendo cubra el dividendo más gastos. Eso no significa que sea mala inversión — significa que la rentabilidad viene de la plusvalía y la amortización del crédito, no de lo que te sobra cada mes.",
      },
      {
        id: "conviene-invertir",
        q: "¿Entonces conviene invertir o no?",
        a: "Depende de cada caso. Un depto con flujo negativo de $50.000/mes puede ser buena inversión si la plusvalía y la amortización hacen crecer lo que pusiste: en los análisis de Franco, lo habitual a 10 años es terminar con entre 1,2 y 2 veces lo puesto, en pesos de hoy. Franco te ayuda a ver ese panorama completo.",
      },
    ],
  },
  {
    title: "Legal",
    items: [
      {
        id: "asesor-financiero",
        q: "¿Franco es asesor financiero?",
        a: "No. Franco es una herramienta informativa que analiza datos de mercado. No constituye asesoría financiera, tributaria ni recomendación de inversión. Las decisiones de inversión son responsabilidad exclusiva del usuario.",
      },
      {
        id: "datos-seguros",
        q: "¿Mis datos están seguros?",
        // LO MISMO QUE /privacy (05-nov-2026, auditoría de promesas parte 3; al día el 12-nov-2026, campaña de noviembre fase 0):
        // el pixel de Meta carga siempre y el correo cifrado le llega al registrarse (lib/meta/servidor.ts); las cookies de
        // PostHog y la grabación, solo con el permiso.
        a: "Usamos encriptación SSL, autenticación segura con Supabase y los pagos se procesan a través de Flow.cl. Para medir qué funciona usamos Meta y PostHog. A Meta le mandamos tu correo cifrado cuando te registras, te inscribes o compras, para saber qué anuncio te trajo. Las cookies de PostHog y la grabación de sesiones corren solo si las aceptas. No vendemos tus datos. El detalle está en la política de privacidad.",
      },
    ],
  },
  ];
}

/** Con el respaldo de stats.ts: lo usa el teaser de /pricing, que no muestra la cifra. */
export const FAQ_SECTIONS: FAQSection[] = faqSecciones();

/**
 * Aplana todas las secciones y devuelve los items en el ORDEN de los ids
 * pasados. Ignora ids inexistentes.
 */
export function getFAQItemsByIds(ids: string[]): FAQItem[] {
  const byId = new Map(
    FAQ_SECTIONS.flatMap((section) => section.items).map((item) => [item.id, item]),
  );
  return ids
    .map((id) => byId.get(id))
    .filter((item): item is FAQItem => item !== undefined);
}
