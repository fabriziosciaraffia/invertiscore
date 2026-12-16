"use client";

// ─────────────────────────────────────────────────────────────────────────────
// Modal de confirmación y alerta de plausibilidad — PIEZA B1
//
// UN componente, DOS estados (contrato · mockup-modal-plausibilidad.html):
//
//   LIMPIO (02b)   — lo que ve el 99%. Dirección + modalidad, mini resumen de 4
//                    DERIVADOS (nunca los valores tipeados) y el bloque de
//                    consumo según tier. Primario + "Revisar".
//   ANOMALÍA (02)  — el DERIVADO grande como protagonista, el mensaje de
//                    anomalias[0], las otras en lista breve, y los datos de
//                    origen como BOTONES que llevan a su campo.
//
// Props-driven a propósito: no sabe que está en el resumen. B2 (alerta en cada
// transición del wizard) lo monta igual, pasando otras `origenes` y sin
// `resumen`/`consumo`.
//
// FORMATO DEL INFORME (27-sep-2026, entrega 2 del wizard): radio 16, Inter, el
// rótulo sin rojo. EL ROJO QUEDA SOLO EN EL VALOR SOSPECHOSO, que es atención
// real (se retiraron la barra y el rótulo rojos). «Corregir» va en tinta y no en
// rojo: no es avanzar, y «Seguir igual» no se empuja. El único botón rojo es el
// de generar, en el estado limpio: ése sí es avanzar. Clases en wizard-v4.css;
// el panel lleva `.wz4` porque se monta en el body, fuera del interior.
// ─────────────────────────────────────────────────────────────────────────────

import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { botonOcupado } from "@/lib/carga-global";
import { valorParaMostrar, type Anomalia } from "@/lib/plausibilidad";

/** Dato de origen: a qué campo puede volver el usuario desde el modal. */
export interface OrigenCampo {
  /** Id del campo. El caller decide qué hacer (abrir card, navegar, iluminar). */
  key: string;
  /** Rótulo corto: "Precio", "Superficie". */
  label: string;
  /** Valor tal como lo tipeó el usuario: "UF 4.800.000". */
  valor: string;
  /** Sospecha más probable → se marca en Signal Red. No es una sentencia. */
  sospechoso?: boolean;
}

export interface ResumenConfirmacion {
  direccion: string;
  modalidad: string;
  /** Los 4 derivados: UF/m², dividendo, pie en pesos, retorno bruto. */
  derivados: Array<{ label: string; valor: string }>;
}

export interface ModalPlausibilidadProps {
  open: boolean;
  /** Vacío ⇒ estado LIMPIO. Con elementos ⇒ estado ANOMALÍA (ya priorizadas). */
  anomalias: Anomalia[];
  /** Campos a los que el usuario puede volver. Solo se usa en estado anomalía. */
  origenes?: OrigenCampo[];
  /** Datos del estado limpio. */
  resumen?: ResumenConfirmacion;
  /** Línea de consumo según tier. `null` ⇒ no se renderiza (ilimitado/admin). */
  consumo?: string | null;
  /** Una nota bajo el consumo (22-oct-2026): la línea del ticket con saldo, como enlace, sin frenar. */
  nota?: ReactNode;
  /** Copy del primario en estado limpio (cambia en el camino de compra). */
  labelConfirmar?: string;
  /** El primario es una oferta de compra (16-dic-2026): va en rojo; todo otro primario, en tinta. */
  ctaOferta?: boolean;
  /**
   * El aviso antes de gastar un análisis (13-oct-2026, components/guia/AvisoAntesDeAnalizar.tsx) monta este mismo
   * modal fuera del wizard: el rótulo de arriba, una línea destacada bajo la modalidad (el pie y el plazo con que se
   * analiza), el copy del secundario y una marca para encontrarlo. Sin ellas, el wizard se ve como siempre.
   */
  titulo?: string;
  destacado?: ReactNode;
  labelRevisar?: string;
  /** LOS POP-UPS QUE CABEN EN EL TELÉFONO (24-oct-2026): márgenes y botones más bajos, el secundario con borde y más bajo
   *  que el principal, y el de cerrar como texto. Lo usan el aviso antes de analizar (AvisoAntesDeAnalizar); el wizard no. */
  compacto?: boolean;
  marca?: string;
  /**
   * EL POP-UP DE LA SELECCIÓN (23-oct-2026, mockups D1 y D2): el aviso antes de gastar dibuja su propio cuerpo —la tarjeta
   * gris del depto, el pie y el plazo con «Cambiar», los selectores, la tarjeta del cambio, los dos derivados, la casilla—
   * en lugar de la dirección, la modalidad, el destacado y los derivados del wizard. El consumo y la nota siguen debajo.
   * Quien lo pasa pone el `id="modal-plausibilidad-titulo"` en la línea que nombra al depto (aria-labelledby).
   */
  cuerpo?: ReactNode;
  /** El principal no se puede tocar (recalculando): deshabilitado sin el aro. */
  bloqueado?: boolean;
  /**
   * El aviso de la selección (21-oct-2026, recorrido real de Fabrizio por la puerta B): mientras se genera, el texto del
   * primario («Franco está analizando este depto…»), y sin saldo, una segunda compra bajo el primario («Comprar solo 1 ·
   * $9.990»). Sin ellas, el wizard se ve como siempre.
   */
  labelGenerando?: string;
  secundario?: { label: string; onClick: () => void; /** Como botón con borde (24-oct-2026, mockup A: «Comprar solo 1 · $9.990»), no como enlace. */ boton?: boolean };
  /** Un bloque entre los derivados y el consumo (23-oct-2026, el «Cambiar» de pie y plazo del pop-up de Explorar). */
  extra?: ReactNode;
  /**
   * Qué hace el modal cuando hay anomalías.
   *
   *  · "bloqueo" (default) — el del RESUMEN. Un solo botón, sin salida: el
   *    siguiente paso es cobrar y el server rechaza igual, así que frenar es
   *    honesto.
   *  · "aviso" — el de la ALERTA TEMPRANA (B2). Avisa y deja seguir: acá el
   *    siguiente paso es otra pregunta, y si el dato malo está cinco pantallas
   *    atrás, bloquear deja al usuario atascado. El resumen y el server siguen
   *    siendo las redes duras.
   */
  modo?: "bloqueo" | "aviso";
  /** Solo en modo "aviso": avanzar igual a la pantalla siguiente. */
  onSeguir?: () => void;
  submitting?: boolean;
  onOrigen?: (key: string) => void;
  onConfirmar?: () => void;
  onCerrar: () => void;
}

export function ModalPlausibilidad({
  open,
  anomalias,
  origenes = [],
  resumen,
  consumo,
  nota,
  labelConfirmar = "Generar el análisis",
  ctaOferta = false,
  titulo = "Confirma antes de generar",
  destacado,
  labelRevisar = "Revisar",
  compacto = false,
  marca,
  cuerpo,
  bloqueado = false,
  labelGenerando = "Generando…",
  secundario,
  extra,
  modo = "bloqueo",
  onSeguir,
  submitting = false,
  onOrigen,
  onConfirmar,
  onCerrar,
}: ModalPlausibilidadProps) {
  const esAnomalia = anomalias.length > 0;
  const panelRef = useRef<HTMLDivElement>(null);
  const primarioRef = useRef<HTMLButtonElement>(null);
  // Control que abrió el modal: el foco vuelve ahí al cerrar.
  const disparadorRef = useRef<Element | null>(null);

  const cerrar = useCallback(() => onCerrar(), [onCerrar]);

  // Foco al primario al abrir · devolución al disparador al cerrar · lock del
  // scroll del body. El backdrop NO cierra (toque accidental, sobre todo mobile).
  useEffect(() => {
    if (!open) return;
    disparadorRef.current = document.activeElement;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const t = window.setTimeout(() => primarioRef.current?.focus(), 0);
    return () => {
      window.clearTimeout(t);
      document.body.style.overflow = prev;
      const d = disparadorRef.current;
      if (d instanceof HTMLElement) d.focus();
    };
  }, [open]);

  // Escape cierra + trap de tab dentro del panel.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        cerrar();
        return;
      }
      if (e.key !== "Tab") return;
      const foco = panelRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      if (!foco || foco.length === 0) return;
      const primero = foco[0];
      const ultimo = foco[foco.length - 1];
      if (e.shiftKey && document.activeElement === primero) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault();
        primero.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, cerrar]);

  if (!open) return null;
  if (typeof document === "undefined") return null;

  const principal = anomalias[0];
  const resto = anomalias.slice(1);
  const grande = principal ? valorParaMostrar(principal) : null;

  return createPortal(
    <div
      // 100dvh y no 100vh: en Safari la barra de URL hace que vh mienta y el
      // modal queda cortado abajo. Anclado ARRIBA con margen (no centrado
      // vertical): con el teclado abierto o varias anomalías, centrar deja la
      // mitad del contenido fuera de pantalla. Sobre la barra fija del wizard.
      className={`wz4 wz-modal-velo${compacto ? " wz-modal-velo-compacto" : ""}`}
      style={{ height: "100dvh" }}
      // Sin onClick: el backdrop NO cierra (dismissOnBackdropClick=false).
      role={esAnomalia ? "alertdialog" : "dialog"}
      aria-modal="true"
      aria-labelledby="modal-plausibilidad-titulo"
      data-modal={marca}
    >
      <div ref={panelRef} className={`wz-modal modal-plausibilidad-panel${compacto ? " wz-modal-compacto" : ""}`}>
        {/* Cuerpo scrolleable: los botones quedan fijos abajo. Nunca un modal
            donde haya que scrollear para encontrar cómo salir. */}
        <div className="wz-modal-mc">
          <div className="wz-modal-mt">
            <span>
              {esAnomalia
                ? anomalias.length > 1
                  ? "Revisa estos datos"
                  : "Revisa este dato"
                : titulo}
            </span>
            <button type="button" onClick={cerrar} aria-label="Cerrar" className="wz-disco">
              <X className="w-4 h-4" aria-hidden />
            </button>
          </div>

          {esAnomalia && grande && principal ? (
            <>
              {/* El derivado es la firma, grande y en tinta: el rojo pierde fuerza si lo pinta todo. */}
              <div className="wz-modal-grandote">
                {grande.numero}
                <small>{grande.unidad}</small>
              </div>
              {/* Rótulo adaptativo: la revelación solo se nombra cuando existe. */}
              <div className="wz-modal-gl">
                {grande.deriva ? "lo que implica el precio que pusiste" : `${etiquetaTipeada(principal)} que ingresaste`}
              </div>

              <p id="modal-plausibilidad-titulo" className="wz-modal-msg">
                {principal.mensaje}
              </p>

              {resto.length > 0 && (
                <div className="wz-modal-resto">
                  <div className="wz-modal-gl">
                    {resto.length === 1 ? "Y arrastra una cosa más" : `Y arrastra ${numeroEnPalabras(resto.length)} cosas más`}
                  </div>
                  <ul>
                    {resto.map((a) => (
                      <li key={a.regla}>{a.mensaje}</li>
                    ))}
                  </ul>
                </div>
              )}

              {origenes.length > 0 && (
                <>
                  <div className="wz-modal-orig">
                    {origenes.map((o) => (
                      <button key={o.key} type="button" onClick={() => onOrigen?.(o.key)} className="wz-modal-o">
                        <span className="ol">{o.label}</span>
                        {/* El rojo, en el único lugar donde es atención: la sospecha más probable. */}
                        <span className={`ov${o.sospechoso ? " sosp" : ""}`}>{o.valor}</span>
                        <span className="wz-disco wz-disco-chico" aria-hidden>›</span>
                      </button>
                    ))}
                  </div>
                  <div className="wz-modal-gl">
                    {origenes.length === 1 ? "Toca para corregir" : "Toca el que quieras corregir"}
                  </div>
                </>
              )}
            </>
          ) : (
            <>
              {cuerpo ?? (
                <>
                  <h2 id="modal-plausibilidad-titulo" className="wz-modal-dir">
                    {resumen?.direccion ?? "Tu análisis"}
                  </h2>
                  {resumen?.modalidad && <div className="wz-modal-gl">{resumen.modalidad}</div>}
                  {destacado && <p className="wz-modal-msg wz-modal-destacado" data-modal-destacado>{destacado}</p>}

                  {resumen && resumen.derivados.length > 0 && (
                    <div className="wz-modal-der">
                      {resumen.derivados.map((d) => (
                        <div key={d.label}>
                          <div className="ol">{d.label}</div>
                          <div className="ov">{d.valor}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}

              {extra && <div className="wz-modal-extra" data-modal-extra>{extra}</div>}
              {consumo && <p className="wz-modal-consumo">{consumo}</p>}
              {nota && <p className="wz-modal-nota" data-modal-nota>{nota}</p>}
            </>
          )}
        </div>

        {/* Acciones fijas, apiladas y a todo el ancho, el primario arriba. */}
        <div className="wz-modal-mb">
          {esAnomalia ? (
            modo === "aviso" ? (
              <>
                <button ref={primarioRef} type="button" onClick={cerrar} className="wz-btn2 tinta">
                  Corregir
                </button>
                <button type="button" onClick={onSeguir} className="wz-btn2">
                  Seguir igual
                </button>
              </>
            ) : (
              // Sin "continuar igual": el server lo rechaza de todos modos.
              <button ref={primarioRef} type="button" onClick={cerrar} className="wz-btn2 tinta">
                Volver y corregir
              </button>
            )
          ) : (
            <>
              <button ref={primarioRef} type="button" onClick={onConfirmar} disabled={submitting || bloqueado} {...botonOcupado(submitting)} className={ctaOferta ? "wz-cta wz-cta-modal wz-cta-oferta" : "wz-cta wz-cta-modal"}>
                {submitting ? labelGenerando : labelConfirmar}
              </button>
              {secundario && (secundario.boton ? (
                <button type="button" onClick={secundario.onClick} disabled={submitting} className={compacto ? "wz-btn2 wz-btn2-bajo" : "wz-btn2"} data-modal-secundario>
                  {secundario.label}
                </button>
              ) : (
                <div className="wz-lnk-fila" style={{ marginTop: 0 }}>
                  <button type="button" onClick={secundario.onClick} disabled={submitting} className="wz-lnk" data-modal-secundario>
                    {secundario.label}
                  </button>
                </div>
              ))}
              <button type="button" onClick={cerrar} disabled={submitting} className={compacto ? "wz-modal-cancelar" : "wz-btn2"} data-modal-cancelar>
                {labelRevisar}
              </button>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Rótulo del campo tipeado, para el label "la tasa que ingresaste". */
function etiquetaTipeada(a: Anomalia): string {
  switch (a.campo) {
    case "precio": return "el precio";
    case "superficie": return "la superficie";
    case "arriendo": return "el arriendo";
    case "tasa": return "la tasa";
    case "pie": return "el pie";
    case "ocupacion": return "la ocupación";
    case "tarifaNoche": return "la tarifa";
    case "vacancia": return "la vacancia";
    case "comisionAdmin": return "la comisión de administración";
  }
}

function numeroEnPalabras(n: number): string {
  return n === 2 ? "dos" : n === 3 ? "tres" : String(n);
}
