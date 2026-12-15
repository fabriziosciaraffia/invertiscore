"use client";

// ─────────────────────────────────────────────────────────────────────────────
// EL POP-UP DESPUÉS DE «ANALIZAR» (03-nov-2026, regla y texto en lib/guia/informe-en-camino.ts). Reemplaza al cuerpo del aviso
// antes de analizar sin cerrarlo: «Generando el informe de [depto]…» con su barra; listo, abre el informe solo; a los 10 s,
// «Abrir informe» como un enlace de verdad (si la apertura del router se trabó, el enlace igual navega); si salió otro veredicto,
// lo dice antes de abrir; si falló, lo dice con palabras. Mientras genera no se cierra: ni la X ni Escape.
// Y EL AVISO DE ARRIBA (InformeListoAviso): si se cerró con el informe listo sin abrirlo, «Tu informe de [depto] está listo ·
// Abrirlo», que no se cierra solo.
// Y LA VUELTA DEL PAGO DESDE UN DEPTO (InformeEnLaVuelta, 03-nov-2026): la misma regla sin pop-up, debajo de «Pago confirmado.».
// Mide: `analisis_apertura_fallida` cuando el informe estaba listo y la página seguía acá 10 s después de pedir abrirlo; el
// tiempo hasta el informe lo cuenta el informe (lib/informe-visto.ts › registrarInformeVisto, con el viaje anotado acá).
// Abrirlo solo y medir viven en useInformeEnCamino, el mismo para el pop-up y para la vuelta.
// ─────────────────────────────────────────────────────────────────────────────
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { usePostHog } from "@/lib/posthog-react";
import {
  APERTURA_FALLIDA_TRAS_MS, EVENTO_APERTURA_FALLIDA, EVENTO_AVISO_CAMBIO_ELECCION, EVENTO_AVISO_CAMBIO_VISTO, INFORME_COPY, anotarViaje, avance, cerrable,
  desdeDeRuta, lugarDeDesde, muestraAbrir, origenAvisoCambio, propsAvisoCambio, textoFallo,
  type DesdeInforme, type EleccionAvisoCambio, type LugarInforme, type OrigenAvisoCambio, type PasoInforme, type ViaInforme,
} from "@/lib/guia/informe-en-camino";
import { RETORNO } from "@/lib/compra/compra";
import { PLANO } from "@/components/plano/plano";
import { EnlaceCarga } from "@/components/chrome/EnlaceCarga";
import { ChipVeredicto, ChipVeredictoTokens } from "@/components/analysis/shared/ChipVeredicto";
import { COBRO_MOSTRADO_COPY } from "@/lib/guia/cobro-mostrado";
import { esVeredicto } from "@/lib/veredicto-etiqueta";
import { botonOcupado } from "@/lib/carga-global";

/** «Este depto cambió desde que te lo mostramos: ahora sale [− Ajustar]. ¿Quieres analizarlo igual?» — el veredicto con el chip de
 *  la casa (el color de la tríada), 23-nov-2026. El texto entero queda en `aria-label`. */
function AvisoCambio({ v, frase }: { v: string; frase?: string }) {
  // Con la regla (tanda 7): «Cambió desde que lo viste: ahora conviene desde UF X. ¿Quieres analizarlo igual?», sin el nombre del nivel.
  if (frase) return <span data-informe="cambio-regla">{frase} {COBRO_MOSTRADO_COPY.cambioDespues}</span>;
  return (
    <span aria-label={COBRO_MOSTRADO_COPY.cambio(v)}>
      <ChipVeredictoTokens />
      <span aria-hidden="true">{COBRO_MOSTRADO_COPY.cambioAntes} {esVeredicto(v) ? <ChipVeredicto v={v} /> : v}. {COBRO_MOSTRADO_COPY.cambioDespues}</span>
    </span>
  );
}
import "@/components/formulario-v4/wizard-v4.css";
import "./informe-en-camino.css";

const almacen = (): Storage | null => { try { return window.sessionStorage; } catch { return null; } };

/** LO QUE CORRE MIENTRAS EL INFORME VIENE EN CAMINO, en el pop-up y en la vuelta del pago: el reloj de la barra y de «Abrir
 *  informe»; listo, lo abre solo, una vez por informe, con el viaje anotado para medir cuánto tardó en verse; y si la página
 *  sigue acá 10 s después de pedir abrirlo, la apertura fallida. `desde`: de dónde se analizó (sin él, de la página);
 *  `reemplazar`: la vuelta del pago abre el informe EN SU LUGAR (atrás no vuelve a la vuelta, que lo pediría otra vez). */
export function useInformeEnCamino(paso: PasoInforme, { desde, reemplazar = false }: { desde?: DesdeInforme; reemplazar?: boolean } = {}) {
  const router = useRouter();
  const posthog = usePostHog();
  const [ahora, setAhora] = useState(() => Date.now());
  const abierto = useRef<string | null>(null);

  // El reloj de la barra y de «Abrir informe».
  useEffect(() => {
    const t = window.setInterval(() => setAhora(Date.now()), 250);
    return () => window.clearInterval(t);
  }, []);

  // Listo: se abre solo, una vez por informe. El viaje queda anotado para medir cuánto tardó en verse.
  const id = paso.paso === "listo" || paso.paso === "distinto" ? paso.id : null;
  useEffect(() => {
    if (paso.paso !== "listo" || abierto.current === paso.id) return;
    abierto.current = paso.id;
    anotarViaje(almacen(), { id: paso.id, t0: paso.t0, desde: desde ?? desdeDeRuta(window.location.pathname), via: "auto" });
    try { if (reemplazar) router.replace(paso.ruta); else router.push(paso.ruta); } catch { /* «Abrir informe» lo cubre */ }
  }, [paso, router, desde, reemplazar]);

  // Listo y la página sigue acá 10 s después de pedir abrirlo: la apertura automática falló.
  useEffect(() => {
    if (paso.paso !== "listo") return;
    const falta = APERTURA_FALLIDA_TRAS_MS - (Date.now() - paso.listoEn);
    const t = window.setTimeout(() => {
      try {
        posthog?.capture(EVENTO_APERTURA_FALLIDA, { analysis_id: paso.id, desde: desde ?? desdeDeRuta(window.location.pathname), ms_desde_listo: Date.now() - paso.listoEn, ms_desde_analizar: Date.now() - paso.t0 });
      } catch { /* sin PostHog */ }
    }, Math.max(0, falta));
    return () => window.clearTimeout(t);
    // Una vez por informe listo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paso.paso, id]);

  // Abrir a mano (el enlace navega igual si el router se trabó): se anota cómo se abrió.
  const anotar = (via: ViaInforme) => { if (id) anotarViaje(almacen(), { id, t0: paso.t0, desde: desde ?? desdeDeRuta(window.location.pathname), via }); };
  return { ahora, anotar };
}

/** EL AVISO DE CAMBIO, CONTADO (24-nov-2026): `aviso_cambio_visto` una vez por aviso dibujado, y la elección con su origen. */
function useAvisoCambioMedido(paso: PasoInforme, origen: OrigenAvisoCambio) {
  const posthog = usePostHog();
  useEffect(() => {
    const props = propsAvisoCambio(paso, origen);
    if (props) { try { posthog?.capture(EVENTO_AVISO_CAMBIO_VISTO, props); } catch { /* sin PostHog */ } }
  }, [paso, origen, posthog]);
  return useCallback((eleccion: EleccionAvisoCambio) => {
    const props = propsAvisoCambio(paso, origen, eleccion);
    if (props) { try { posthog?.capture(EVENTO_AVISO_CAMBIO_ELECCION, props); } catch { /* sin PostHog */ } }
  }, [paso, origen, posthog]);
}

export function InformeEnCamino({ paso, alCerrar: alCerrarFuera, alReintentar = null, alAnalizarIgual: alAnalizarIgualFuera = null, saldo = null, inmediato = false }: {
  paso: PasoInforme;
  /** CAMBIÓ DESDE QUE SE MOSTRÓ (23-nov-2026): «Analizarlo igual» vuelve a pedirlo con `aceptoCambio` (se cobra normal). */
  alAnalizarIgual?: (() => void) | null;
  /** Los análisis de la cuenta (05-nov-2026): si el informe no sale, quedan a la vista. null = no se sabe. */
  saldo?: number | null;
  /** Cerrar: solo cuando se puede (cerrable); con el informe listo, quien lo monta deja el aviso de arriba. */
  alCerrar: () => void;
  /** Tras un fallo: volver a intentar con lo mismo. */
  alReintentar?: (() => void) | null;
  /** El /semanal venido del aviso inmediato: el aviso de cambio se cuenta como «inmediato». */
  inmediato?: boolean;
}) {
  const { ahora, anotar } = useInformeEnCamino(paso);
  const elegir = useAvisoCambioMedido(paso, origenAvisoCambio(desdeDeRuta(window.location.pathname), inmediato));
  // Volver (y la ✕, Escape o tocar afuera) y «Analizarlo igual», contados cuando el aviso de cambio está a la vista.
  const alCerrar = useCallback(() => { elegir("volver"); alCerrarFuera(); }, [elegir, alCerrarFuera]);
  const alAnalizarIgual = alAnalizarIgualFuera ? () => { elegir("analizar_igual"); alAnalizarIgualFuera(); } : null;
  const primario = useRef<HTMLElement | null>(null);
  const puedeCerrar = cerrable(paso, ahora);

  // Escape cierra solo cuando se puede, y no sigue de largo: la tarjeta de atrás (que escucha Escape en `window`) no se cierra
  // por debajo del pop-up (cazado en el QA del preview, 03-nov-2026). El foco va al botón que aparece.
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); if (puedeCerrar) alCerrar(); } };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, [puedeCerrar, alCerrar]);
  const conAbrir = muestraAbrir(paso, ahora);
  useEffect(() => { primario.current?.focus(); }, [conAbrir, paso.paso]);

  if (typeof document === "undefined") return null;
  return createPortal(
    <PopupInforme paso={paso} ahora={ahora} saldo={saldo} lugar={lugarDeDesde(desdeDeRuta(window.location.pathname))} alCerrar={alCerrar} alReintentar={alReintentar} alAnalizarIgual={alAnalizarIgual} alAbrir={() => anotar("boton")} refPrimario={(el) => { primario.current = el; }} />,
    document.body,
  );
}

/** LO QUE SE VE (sin portal ni reloj propio: el tier INFORME-EN-CAMINO lo dibuja con la hora que quiere). */
export function PopupInforme({ paso, ahora, saldo = null, lugar = "mapa", alCerrar, alReintentar = null, alAnalizarIgual = null, alAbrir, refPrimario }: {
  paso: PasoInforme;
  ahora: number;
  alAnalizarIgual?: (() => void) | null;
  /** Los análisis de la cuenta: si no salió, quedan a la vista (05-nov-2026). */
  saldo?: number | null;
  /** Dónde se analizó: el que se dio de baja dice de dónde se saca (el mapa, la selección o la lista de la guía). */
  lugar?: LugarInforme;
  alCerrar: () => void;
  alReintentar?: (() => void) | null;
  alAbrir?: () => void;
  refPrimario?: (el: HTMLElement | null) => void;
}) {
  const puedeCerrar = cerrable(paso, ahora);
  const conAbrir = muestraAbrir(paso, ahora);
  // «Analizarlo igual» queda presionado y ocupado desde el toque: no se puede tocar dos veces (23-nov-2026).
  const [enviando, setEnviando] = useState(false);
  // Un aviso tras otro (el del precio y después el del cambio): el botón del nuevo aviso vuelve a estar libre.
  useEffect(() => { setEnviando(false); }, [paso.paso]);
  const igual = () => { if (enviando || !alAnalizarIgual) return; setEnviando(true); alAnalizarIgual(); };
  const enCurso = paso.paso === "generando" || paso.paso === "listo";
  const fallo = paso.paso === "fallo";
  const reintenta = fallo && (paso.motivo === "error" || paso.motivo === "medicion") && !!alReintentar;
  return (
    <div className="wz4 wz-modal-velo wz-modal-velo-compacto" style={{ height: "100dvh" }} role="dialog" aria-modal="true" aria-labelledby="informe-en-camino-titulo" data-informe={paso.paso} data-motivo={fallo ? paso.motivo : undefined}>
      <div className="wz-modal wz-modal-compacto ie">
        <div className="wz-modal-mc">
          <div className="wz-modal-mt">
            <span className="ie-cab">{INFORME_COPY.cabecera}</span>
            {/* Mientras genera, sin X: nunca se vuelve a la lista o al mapa en silencio. */}
            {puedeCerrar && (
              <button type="button" onClick={alCerrar} aria-label={INFORME_COPY.cerrar} className="wz-disco" data-informe="cerrar">×</button>
            )}
          </div>
          {enCurso && (
            <>
              <h2 id="informe-en-camino-titulo" className="ie-titulo" data-informe="titulo">{paso.paso === "listo" ? INFORME_COPY.abriendo(paso.depto) : INFORME_COPY.generando(paso.depto)}</h2>
              {/* La barra del wizard (wz-barra): la misma tinta que el resto del pop-up. */}
              <div className="wz-barra ie-barra" role="progressbar" aria-label={INFORME_COPY.generando(paso.depto)} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(avance(paso, ahora) * 100)} data-informe="barra">
                <i style={{ width: `${Math.round(avance(paso, ahora) * 100)}%` }} />
              </div>
            </>
          )}
          {paso.paso === "distinto" && (
            <>
              <h2 id="informe-en-camino-titulo" className="ie-titulo">{INFORME_COPY.listo(paso.depto)}</h2>
              <p className="ie-texto" role="status" data-informe="distinto">{INFORME_COPY.distinto}</p>
            </>
          )}
          {/* CAMBIÓ DESDE QUE SE MOSTRÓ (23-nov-2026): no se cobró nada; la persona decide. */}
          {paso.paso === "cambio" && (
            <>
              <h2 id="informe-en-camino-titulo" className="ie-titulo" role="alert" data-informe="cambio"><AvisoCambio v={paso.ahora.veredicto} frase={paso.paso === "cambio" ? paso.ahora.frase : undefined} /></h2>
              {/* Recién pagado (punto 7): el crédito comprado no se gastó, queda en la cuenta. */}
              {paso.pagado && <p className="ie-texto" data-informe="cambio-queda">{INFORME_COPY.cambioPagado}</p>}
            </>
          )}
          {/* EL PRECIO MUY BAJO PARA SU ZONA (11-dic-2026): no se cobró nada; la persona decide. */}
          {paso.paso === "precio-bajo" && (
            <h2 id="informe-en-camino-titulo" className="ie-titulo" role="alert" data-informe="precio-bajo">{INFORME_COPY.precioBajo}</h2>
          )}
          {fallo && (
            <>
              <h2 id="informe-en-camino-titulo" className="ie-titulo" role="alert" data-informe="fallo-titulo">{textoFallo(paso.motivo, lugar).titulo}</h2>
              <p className="ie-texto" data-informe="fallo-que">{textoFallo(paso.motivo, lugar).que}</p>
              {/* Los análisis que quedan, a la vista (05-nov-2026): este no se usó. */}
              {saldo != null && <p className="ie-texto" data-informe="quedan-sin-usar">{RETORNO.quedanSinUsar(saldo)}</p>}
            </>
          )}
        </div>
        {(paso.paso === "cambio" || paso.paso === "precio-bajo") && (
          <div className="wz-modal-mb">
            {/* La acción que cobra es la principal; «Volver» no gasta nada. En el aviso del precio va en tinta (12-dic-2026, regla de
                Fabrizio: principal negro, rojo reservado); el aviso de cambio, que ya está en producción, sigue con el estilo de siempre. */}
            {alAnalizarIgual && <button ref={refPrimario} type="button" className={paso.paso === "precio-bajo" ? "wz-cta wz-cta-modal wz-cta-tinta" : "wz-cta wz-cta-modal"} onClick={igual} disabled={enviando} {...botonOcupado(enviando)} data-informe="analizar-igual">{INFORME_COPY.analizarIgual}</button>}
            <button ref={alAnalizarIgual ? undefined : refPrimario} type="button" className="wz-modal-cancelar" style={{ minHeight: 44 }} onClick={alCerrar} data-informe="cambio-volver">{INFORME_COPY.volver}</button>
          </div>
        )}
        {(conAbrir || fallo) && (
          <div className="wz-modal-mb">
            {/* En tinta, no en rojo: abrir el informe no compra nada (el rojo es para comprar, la oferta y el regalo). */}
            {conAbrir && (paso.paso === "listo" || paso.paso === "distinto") && (
              <a ref={refPrimario} href={paso.ruta} className="wz-btn2 tinta ie-abrir" onClick={alAbrir} data-informe="abrir">
                {paso.paso === "distinto" ? INFORME_COPY.verCompleto : INFORME_COPY.abrir}
              </a>
            )}
            {reintenta && (
              <button ref={refPrimario} type="button" className="wz-btn2 tinta" onClick={alReintentar ?? undefined} data-informe="reintentar">{INFORME_COPY.reintentar}</button>
            )}
            {fallo && (
              <button ref={reintenta ? undefined : refPrimario} type="button" className={reintenta ? "wz-modal-cancelar" : "wz-btn2 tinta"} onClick={alCerrar} data-informe="fallo-cerrar">{INFORME_COPY.cerrar}</button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** EL AVISO DE ARRIBA: el informe quedó listo y no se abrió. No se cierra solo; la X lo quita. */
export function InformeListoAviso({ depto, ruta, id, t0, alCerrar }: { depto: string; ruta: string; id: string; t0: number; alCerrar: () => void }) {
  return (
    <p className="ie-aviso" role="status" data-informe="aviso-listo">
      <span>{INFORME_COPY.listo(depto)} · </span>
      <a href={ruta} onClick={() => anotarViaje(almacen(), { id, t0, desde: desdeDeRuta(window.location.pathname), via: "aviso" })} data-informe="aviso-abrir">{INFORME_COPY.abrirlo}</a>
      <button type="button" className="ie-aviso-x" aria-label={INFORME_COPY.cerrar} onClick={alCerrar} data-informe="aviso-cerrar">×</button>
    </p>
  );
}

/** LA VUELTA DEL PAGO DESDE UN DEPTO (03-nov-2026): la misma regla sin pop-up, debajo de «Pago confirmado.» (el estado C del mockup
 *  4-ticket-y-popups.html): «Franco está analizando [depto]. En unos segundos se abre el informe.» con la barra de avance y
 *  cuántos le quedan; listo, lo abre en su lugar; a los 10 s, «Abrir informe»; si salió otro veredicto, lo dice antes; si no
 *  salió, lo dice con palabras y qué hacer, ahí mismo: ya no manda al dashboard a intentarlo de nuevo. */
export function InformeEnLaVuelta({ paso, saldo, alReintentar, alAnalizarIgual = null }: { paso: PasoInforme; saldo: number | null; alReintentar: () => void; alAnalizarIgual?: (() => void) | null }) {
  const { ahora, anotar } = useInformeEnCamino(paso, { desde: "pago", reemplazar: true });
  const elegir = useAvisoCambioMedido(paso, origenAvisoCambio("pago"));
  return <VueltaInforme paso={paso} ahora={ahora} saldo={saldo} alReintentar={alReintentar} alAnalizarIgual={alAnalizarIgual ? () => { elegir("analizar_igual"); alAnalizarIgual(); } : null} alElegirOtro={() => elegir("volver")} alAbrir={() => anotar("boton")} />;
}

/** LO QUE SE VE EN LA VUELTA (sin reloj propio: el tier INFORME-EN-CAMINO lo dibuja con la hora que quiere). */
export function VueltaInforme({ paso, ahora, saldo = null, alReintentar = null, alAnalizarIgual = null, alElegirOtro, alAbrir }: {
  paso: PasoInforme;
  ahora: number;
  /** «Usarlo en este depto» tras el aviso de cambio (23-nov-2026): lo pide de nuevo con `aceptoCambio`. */
  alAnalizarIgual?: (() => void) | null;
  /** Los análisis de la cuenta contando este (`null` = no se sabe): «Te quedan N para cualquier otro depto». */
  saldo?: number | null;
  alReintentar?: (() => void) | null;
  /** «Elegir otro depto» tras el aviso de cambio: se cuenta como «volver» (24-nov-2026). */
  alElegirOtro?: () => void;
  alAbrir?: () => void;
}) {
  const conAbrir = muestraAbrir(paso, ahora);
  const [enviando, setEnviando] = useState(false);
  useEffect(() => { setEnviando(false); }, [paso.paso]);
  const igual = () => { if (enviando || !alAnalizarIgual) return; setEnviando(true); alAnalizarIgual(); };
  // La vuelta del pago es de un depto de la selección.
  const fallo = paso.paso === "fallo" ? textoFallo(paso.motivo, "seleccion") : null;
  const reintenta = paso.paso === "fallo" && (paso.motivo === "error" || paso.motivo === "medicion") && !!alReintentar;
  const pct = Math.round(avance(paso, ahora) * 100);
  return (
    <div data-informe={paso.paso} data-motivo={paso.paso === "fallo" ? paso.motivo : undefined}>
      {(paso.paso === "generando" || paso.paso === "listo") && (
        <>
          <p className={PLANO.bajada} data-retorno="al-depto">{RETORNO.desdeDepto.antes}<b className="text-[var(--franco-text)]">{paso.depto}</b>{RETORNO.desdeDepto.despues}</p>
          {/* La barra del pop-up: avanza de verdad y va en tinta (el rojo es para comprar, la oferta y el regalo). */}
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--franco-border)]" role="progressbar" aria-label={INFORME_COPY.generando(paso.depto)} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} data-retorno-barra data-informe="barra">
            <div className="h-1.5 rounded-full bg-[var(--franco-text)] transition-[width] duration-300" style={{ width: `${pct}%` }} />
          </div>
          {saldo != null && saldo > 0 && <p className="mt-2 text-[12px] text-[var(--franco-text-secondary)]" data-retorno="quedan">{RETORNO.quedanOtros(saldo - 1)}</p>}
        </>
      )}
      {paso.paso === "distinto" && (
        <>
          <p className={PLANO.bajada}>{INFORME_COPY.listo(paso.depto)}.</p>
          <p className="mt-2 text-[15px] leading-[1.5] text-[var(--franco-text)]" role="status" data-informe="distinto">{INFORME_COPY.distinto}</p>
        </>
      )}
      {/* VEREDICTO CAMBIADO CON EL PAGO HECHO (23-nov-2026, punto 7): el crédito comprado queda en la cuenta y la persona decide. */}
      {/* EL PRECIO MUY BAJO PARA SU ZONA (11-dic-2026): lo mismo, con su aviso. */}
      {paso.paso === "precio-bajo" && (
        <>
          <p className="mt-2 text-[15px] font-semibold leading-[1.45] text-[var(--franco-text)]" role="alert" data-informe="precio-bajo">{INFORME_COPY.precioBajo}</p>
          <div className={`${PLANO.seccion} flex flex-col gap-3`}>
            {alAnalizarIgual && <button type="button" className={PLANO.principal} onClick={igual} disabled={enviando} {...botonOcupado(enviando)} data-informe="analizar-igual">{INFORME_COPY.analizarIgual}</button>}
            <EnlaceCarga href="/dashboard" className={alAnalizarIgual ? PLANO.secundario : PLANO.principal} onClick={alElegirOtro} data-informe="cambio-otro">{INFORME_COPY.elegirOtro}</EnlaceCarga>
          </div>
        </>
      )}
      {paso.paso === "cambio" && (
        <>
          <p className="mt-2 text-[15px] font-semibold leading-[1.45] text-[var(--franco-text)]" role="alert" data-informe="cambio"><AvisoCambio v={paso.ahora.veredicto} frase={paso.paso === "cambio" ? paso.ahora.frase : undefined} /></p>
          <p className={PLANO.bajada} data-informe="cambio-queda">{INFORME_COPY.cambioPagado}</p>
          <div className={`${PLANO.seccion} flex flex-col gap-3`}>
            {alAnalizarIgual && <button type="button" className={PLANO.principal} onClick={igual} disabled={enviando} {...botonOcupado(enviando)} data-informe="analizar-igual">{INFORME_COPY.usarAca}</button>}
            <EnlaceCarga href="/dashboard" className={alAnalizarIgual ? PLANO.secundario : PLANO.principal} onClick={alElegirOtro} data-informe="cambio-otro">{INFORME_COPY.elegirOtro}</EnlaceCarga>
          </div>
        </>
      )}
      {fallo && (
        <>
          <p className="mt-2 text-[15px] font-semibold leading-[1.45] text-[var(--franco-text)]" role="alert" data-informe="fallo-titulo">{fallo.titulo}</p>
          <p className={PLANO.bajada} data-informe="fallo-que">{fallo.que}</p>
          {/* Los análisis que quedan, a la vista (05-nov-2026): este no se usó. */}
          {saldo != null && <p className="mt-2 text-[13px] text-[var(--franco-text-secondary)]" data-retorno="quedan-sin-usar">{RETORNO.quedanSinUsar(saldo)}</p>}
        </>
      )}
      {conAbrir && (paso.paso === "listo" || paso.paso === "distinto") && (
        <div className={PLANO.seccion}>
          <a href={paso.ruta} className={PLANO.principal} onClick={alAbrir} data-informe="abrir">{paso.paso === "distinto" ? INFORME_COPY.verCompleto : INFORME_COPY.abrir}</a>
        </div>
      )}
      {fallo && (
        <div className={`${PLANO.seccion} flex flex-col gap-3`}>
          {reintenta && <button type="button" className={PLANO.principal} onClick={alReintentar ?? undefined} data-informe="reintentar">{INFORME_COPY.reintentar}</button>}
          <EnlaceCarga href="/dashboard" className={reintenta ? PLANO.secundario : PLANO.principal} data-informe="fallo-volver">{RETORNO.volverDeptos}</EnlaceCarga>
        </div>
      )}
    </div>
  );
}
