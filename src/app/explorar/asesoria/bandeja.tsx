"use client";
// ─────────────────────────────────────────────────────────────────────────────
// LA BANDEJA DEL PASO (01-dic-2026, lámina lamina-chat-celular-01dic; la lámina manda en jerarquía, chips, tarjetas, fondos y textos).
// El hilo lleva solo mensajes; el paso pendiente vive aquí, fija entre el hilo y el campo de preguntas. Encogida: el nombre del paso, lo
// que falta y «Continuar». Abierta: sube con la pregunta y el hilo queda desenfocado detrás. En Dónde va abierta y en línea, sin
// desenfoque. El botón principal del paso va SIEMPRE dentro de la bandeja. La lógica (etapas, preguntas, puente, premio) está en
// src/lib/asesoria/celular.ts.
// ─────────────────────────────────────────────────────────────────────────────
import { useRef, useState, type ReactNode } from "react";
import { ETAPAS, etapaDe, tituloPregunta, PREGUNTAS_NUMEROS, PREGUNTA_PLATA_MES, LINEA_YA_DICHA, FIN_SIN_EFECTO, formatearMiles, montoEnMillones, type ClavePregunta } from "@/lib/asesoria/celular";
import {
  CHIPS_DEUDAS, CHIPS_PIE, CHIPS_PREAPROBACION, CHIPS_RENTA, CHIPS_TIPO_RENTA, CHIP_PIE_CUOTAS, FINANCIAMIENTOS, chipDeEdad, chipDeMonto,
  type ClaveMonto, type Financiamiento, type Numeros,
} from "@/lib/asesoria/capacidad";
import type { Paso } from "@/lib/asesoria/estado";
import { ASESORIA_COPY as C, miles, pesos } from "@/lib/asesoria/copy";

// ── Las etapas con nombre (lámina 1) ──
export function Etapas({ paso }: { paso: Paso }) {
  const actual = etapaDe(paso);
  return (
    <ol className="as-etapas" data-asesoria="etapas" aria-label={`Paso ${actual + 1} de ${ETAPAS.length}: ${ETAPAS[actual]}`}>
      {ETAPAS.map((n, i) => (
        <li key={n} data-hecha={i <= actual ? "1" : undefined} data-actual={i === actual ? "1" : undefined}><i aria-hidden="true" /><span>{n}</span></li>
      ))}
    </ol>
  );
}

// ── Lo que ya me contaste (lámina 1): etiquetas chicas que reabren su pregunta ──
export interface Etiqueta { clave: ClavePregunta; texto: string }
export function Etiquetas({ items, alTocar }: { items: Etiqueta[]; alTocar: (k: ClavePregunta) => void }) {
  if (!items.length) return null;
  return (
    <div className="as-etiquetas" data-asesoria="etiquetas">
      <span className="as-k">Lo que ya me contaste</span>
      <div className="as-etiquetas-fila">
        {items.map((x) => <button key={x.clave} type="button" className="as-etiqueta" onClick={() => alTocar(x.clave)} data-asesoria={`etiqueta-${x.clave}`}><span>{x.texto}</span></button>)}
      </div>
    </div>
  );
}

// ── La bandeja ──
export function Bandeja({ paso, titulo, falta, meta, abierta, enLinea = false, conChat, principal, secundario, alAbrir, alEncoger, children }: {
  paso: Paso; titulo: string; falta: string; meta?: string | null; abierta: boolean; enLinea?: boolean; conChat: boolean;
  principal?: { texto: string; alTocar: () => void; deshabilitado?: boolean; dato?: string } | null;
  secundario?: { texto: string; alTocar: () => void; dato?: string } | null;
  alAbrir: () => void; alEncoger: () => void; children?: ReactNode;
}) {
  const etapa = etapaDe(paso);
  if (!abierta && !enLinea) {
    return (
      <div className="as-bandeja" data-asesoria="bandeja" data-abierta="0">
        <button type="button" className="as-bandeja-t" onClick={alAbrir} data-asesoria="bandeja-abrir"><b>{titulo}</b><span>{falta}</span></button>
        <button type="button" className="as-principal as-bandeja-continuar" onClick={alAbrir} data-asesoria="bandeja-continuar">Continuar</button>
      </div>
    );
  }
  return (
    <>
      {!enLinea && <div className="as-bandeja-velo" aria-hidden="true" onClick={alEncoger} data-asesoria="bandeja-velo" />}
      <div className="as-bandeja" data-asesoria="bandeja" data-abierta="1" data-en-linea={enLinea ? "1" : undefined} role="group" aria-label={titulo}>
        {!enLinea && <button type="button" className="as-bandeja-asa" aria-label="Encoger" onClick={alEncoger} data-asesoria="bandeja-encoger" />}
        {!enLinea && (
          <div className="as-bandeja-cab">
            <span className="as-bandeja-paso">PASO {etapa + 1} DE {ETAPAS.length} · {ETAPAS[etapa].toUpperCase()}</span>
            {meta && <span className="as-k" data-asesoria="bandeja-meta">{meta}</span>}
          </div>
        )}
        <div className="as-bandeja-cuerpo">{children}</div>
        {enLinea && principal && secundario ? (
          // Dónde (lámina 3): «Saltar» y el principal en una fila, el principal al doble de ancho.
          <div className="as-bandeja-fila">
            <button type="button" className="as-bandeja-saltar" onClick={secundario.alTocar} data-asesoria={secundario.dato}>{secundario.texto}</button>
            <button type="button" className="as-principal as-bandeja-principal" disabled={principal.deshabilitado} onClick={principal.alTocar} data-asesoria={principal.dato ?? "bandeja-principal"}>{principal.texto}</button>
          </div>
        ) : (
          <>
            {principal && <button type="button" className="as-principal as-bandeja-principal" disabled={principal.deshabilitado} onClick={principal.alTocar} data-asesoria={principal.dato ?? "bandeja-principal"}>{principal.texto}</button>}
            {secundario && <button type="button" className="as-secundario" onClick={secundario.alTocar} data-asesoria={secundario.dato}>{secundario.texto}</button>}
          </>
        )}
        {conChat && !enLinea && <button type="button" className="as-bandeja-preguntar" onClick={alEncoger} data-asesoria="bandeja-preguntar">Antes quiero preguntarle algo a Franco</button>}
      </div>
    </>
  );
}

// ── Una fila de chips deslizable (lámina 2): atajos, 44 px de toque ──
export function FilaChips<T extends string | number>({ ops, elegido, alElegir, dato, presionado }: { ops: ReadonlyArray<{ id: T; texto: string }>; elegido: T | null | undefined; alElegir: (id: T) => void; dato: string; presionado?: (id: T) => boolean }) {
  return (
    <div className="as-fila-chips" data-asesoria={dato}>
      {ops.map((o) => <button key={String(o.id)} type="button" className="as-chip-op" aria-pressed={presionado ? presionado(o.id) : elegido === o.id} onClick={() => alElegir(o.id)} data-asesoria={`${dato}-${o.id}`}>{o.texto}</button>)}
    </div>
  );
}

// ── El campo del monto (lámina 2): teclado numérico, la unidad a la izquierda y el equivalente al lado ──
// Sin estado por tecla (la regla del campo del chat): el texto vive en el input y se informa al soltarlo o a los 250 ms sin escribir.
// MILES MIENTRAS SE ESCRIBE Y EL EQUIVALENTE SIEMPRE A LA VISTA (cuarta vuelta, decisión de Fabrizio, 01-dic-2026): «2.500.000» a medida que
// se teclea (el cursor queda donde estaba, contando dígitos) y «≈ UF 64» al lado, al momento, escrito directo en el DOM: sigue sin haber
// estado de React por tecla. El equivalente no se corta: no se encoge y el campo cede el ancho.
function CampoMonto({ unidad, valor, equivalente, placeholder, dato, alCambiar }: { unidad: string; valor: number | undefined; equivalente?: ((v: number | undefined) => string) | null; placeholder: string; dato: string; alCambiar: (v: number | undefined) => void }) {
  const t = useRef<number>(0);
  const eq = useRef<HTMLSpanElement>(null);
  const numero = (s: string) => { const d = s.replace(/\D/g, ""); return d ? Number(d) : undefined; };
  return (
    <div className="as-campo-monto">
      <label className="as-campo-monto-c">
        <span className="as-campo-monto-u">{unidad}</span>
        <input type="text" inputMode="numeric" autoComplete="off" defaultValue={valor == null ? "" : miles(valor)} placeholder={placeholder} aria-label={placeholder} data-asesoria={dato}
          onInput={(ev) => {
            const el = ev.currentTarget;
            const f = formatearMiles(el.value, el.selectionStart ?? el.value.length);
            if (f.valor !== el.value) { el.value = f.valor; el.setSelectionRange(f.caret, f.caret); }
            if (eq.current && equivalente) eq.current.textContent = equivalente(numero(f.valor));
            window.clearTimeout(t.current);
            t.current = window.setTimeout(() => alCambiar(numero(el.value)), 250);
          }}
          onBlur={(ev) => { window.clearTimeout(t.current); alCambiar(numero(ev.currentTarget.value)); }} />
      </label>
      {equivalente && <span ref={eq} className="as-k as-campo-monto-eq" data-asesoria={`${dato}-eq`}>{equivalente(valor)}</span>}
    </div>
  );
}

const chipsMillones = (xs: ReadonlyArray<{ id: string; texto: string }>) => xs.map((x) => ({ id: x.id, texto: `$${x.texto} M`.replace("$< ", "Menos de $").replace("$+", "Más de $") }));
const millones = montoEnMillones;

// ── Una pregunta de Tus números (lámina 2): título, para qué sirve con lo habitual, el campo o los chips, el premio y «Siguiente» ──
export function PreguntaUna({ k, valores, uf, premio, alCambiar, alMonto, alCuota, cuota, alAvanzar, finSinEfecto }: {
  k: ClavePregunta; valores: Partial<Numeros>; uf: number | null; premio: number | null;
  /** CON CHIPS SE AVANZA AL TOCAR (cuarta vuelta, decisión de Fabrizio): «Siguiente» queda para los campos escritos y «Saltar». */
  alAvanzar: () => void;
  /** Con este financiamiento el tope no cambia (lo limita la renta): se dice en una línea y no se avanza solo. */
  finSinEfecto: (f: Financiamiento) => boolean;
  alCambiar: <K extends keyof Numeros>(k: K, v: Numeros[K] | undefined) => void;
  alMonto: (k: ClaveMonto | "edad" | "renta2", v: number | undefined) => void;
  /** La plata al mes (la misma del aporte): con «En cuotas», la pregunta aparece aquí. */
  alCuota: (v: number) => void; cuota: number | null;
}) {
  const p = PREGUNTAS_NUMEROS.find((x) => x.clave === k)!;
  // El equivalente siempre se ve: sin monto todavía, la unidad a la que se pasa («≈ UF —»).
  const enUF = (pesosCLP: number | undefined) => (pesosCLP && uf ? `≈ UF ${miles(pesosCLP / uf)}` : "≈ UF —");
  const enPesos = (ufs: number | undefined) => (ufs && uf ? `≈ ${millones(ufs * uf)}` : "≈ $ —");
  const monto = (clave: ClaveMonto, v: number | undefined) => {
    alMonto(clave, v);
    if (v != null) { const c = chipDeMonto(clave, v); if (c) alCambiar(clave as keyof Numeros, c as never); }
  };
  return (
    <div className="as-pregunta" data-asesoria={`pregunta-${k}`}>
      <label className="as-pregunta-t" htmlFor={`as-q-${k}`}>{tituloPregunta(k, valores)}</label>
      <p className="as-pregunta-c">{p.paraQue}</p>
      {k === "tipoRenta" && (
        <>
          <FilaChips ops={CHIPS_TIPO_RENTA.map((x) => ({ id: x.id, texto: x.id === "ambas" ? "Contrato y boletas" : x.texto === "Contrato" ? "Con contrato" : "Con boletas" }))} elegido={valores.tipoRenta} alElegir={(id) => { alCambiar("tipoRenta", id as Numeros["tipoRenta"]); alAvanzar(); }} dato="num-tipoRenta" />
          {valores.tipoRenta === "boletas" && <p className="as-nota" data-asesoria="nota-boletas">{C.boletas}</p>}
          {valores.tipoRenta === "ambas" && <p className="as-nota" data-asesoria="nota-ambas">{C.ambas}</p>}
        </>
      )}
      {k === "renta" && (
        <>
          <CampoMonto unidad="$" valor={valores.montos?.renta} equivalente={enUF} placeholder="Tu renta líquida al mes" dato="num-monto-renta" alCambiar={(v) => monto("renta", v)} />
          <FilaChips ops={chipsMillones(CHIPS_RENTA)} elegido={valores.renta} alElegir={(id) => { alCambiar("renta", id as Numeros["renta"]); alMonto("renta", undefined); alAvanzar(); }} dato="num-renta" />
        </>
      )}
      {k === "compra" && (
        <>
          <FilaChips ops={[{ id: "solo", texto: "Compro solo" }, { id: "dos", texto: "Sumo la renta de alguien" }]} elegido={valores.compra} alElegir={(id) => { alCambiar("compra", id as Numeros["compra"]); if (id === "solo") alAvanzar(); }} dato="num-compra" />
          {valores.compra === "dos" && (
            <>
              <CampoMonto unidad="$" valor={valores.montos?.renta2} equivalente={enUF} placeholder="Lo que recibe al mes, líquido" dato="num-monto-renta2" alCambiar={(v) => alMonto("renta2", v)} />
              <FilaChips ops={CHIPS_TIPO_RENTA.map((x) => ({ id: x.id, texto: x.id === "ambas" ? "Contrato y boletas" : x.texto === "Contrato" ? "Con contrato" : "Con boletas" }))} elegido={valores.tipoRenta2} alElegir={(id) => { alCambiar("tipoRenta2", id as Numeros["tipoRenta2"]); if (valores.montos?.renta2) alAvanzar(); }} dato="num-tipoRenta2" />
              <p className="as-nota" data-asesoria="nota-suma">Suman renta el cónyuge o conviviente civil, padres o hijos, o una pareja con hijos en común. Algunas entidades aceptan a una pareja sin hijos en común.</p>
            </>
          )}
        </>
      )}
      {k === "edad" && (
        <CampoMonto unidad="Años" valor={valores.montos?.edad} equivalente={null} placeholder={valores.compra === "dos" ? "La edad del mayor" : "Tu edad"} dato="num-edad"
          alCambiar={(v) => { alMonto("edad", v); if (v != null && v >= 18) alCambiar("edad", chipDeEdad(v)); }} />
      )}
      {k === "pie" && (
        <>
          {/* «< UF 300» pide el monto (01-dic-2026): de 1 a 299; sin pie, «En cuotas». */}
          <CampoMonto unidad="UF" valor={valores.montos?.pie} equivalente={enPesos} placeholder={valores.pie === "p1" ? C.numeros.monto.pieObligatorio : "Tu pie en UF"} dato="num-monto-pie" alCambiar={(v) => monto("pie", v)} />
          {valores.pie === "p1" && !valores.montos?.pie && <span className="as-k" data-asesoria="num-sin-pie">{C.numeros.sinPie}</span>}
          <FilaChips ops={[...CHIPS_PIE.map((x) => ({ id: x.id as string, texto: x.texto.replace("< 300", "Menos de 300").replace("–", " a ").replace("+2.000", "Más de 2.000") })), { id: CHIP_PIE_CUOTAS.id, texto: "En cuotas" }]}
            elegido={valores.pie} alElegir={(id) => {
              alCambiar("pie", id as Numeros["pie"]); if (id !== "p1") alMonto("pie", undefined);
              // «Menos de 300» pide el monto y «En cuotas», la plata al mes: esos esperan; los demás avanzan.
              if (id !== "p1" && id !== CHIP_PIE_CUOTAS.id) alAvanzar();
              // «En cuotas»: la pregunta de la plata al mes aparece debajo y se trae a la vista.
              if (id === CHIP_PIE_CUOTAS.id) window.setTimeout(() => { document.querySelector('[data-asesoria="plata-mes"]')?.scrollIntoView({ block: "center", behavior: "smooth" }); }, 60);
            }} dato="num-pie" />
          {valores.pie === CHIP_PIE_CUOTAS.id && <PlataMes valor={cuota} alElegir={(v) => { alCuota(v); alAvanzar(); }} yaDicha={false} conteos={null} />}
        </>
      )}
      {k === "financiamiento" && (
        <>
          <FilaChips ops={FINANCIAMIENTOS.map((f) => ({ id: f, texto: `${f} %` }))} elegido={valores.financiamiento ?? 80} alElegir={(f) => { alCambiar("financiamiento", f as Financiamiento); if (!finSinEfecto(f as Financiamiento)) alAvanzar(); }} dato="num-financiamiento" />
          {valores.financiamiento != null && finSinEfecto(valores.financiamiento) && <p className="as-nota" data-asesoria="nota-fin-sin-efecto">{FIN_SIN_EFECTO}</p>}
        </>
      )}
      {k === "deudas" && (
        <>
          <CampoMonto unidad="$" valor={valores.montos?.deudas} equivalente={null} placeholder="Lo que pagas al mes en deudas" dato="num-monto-deudas" alCambiar={(v) => monto("deudas", v)} />
          <FilaChips ops={CHIPS_DEUDAS.map((x) => ({ id: x.id, texto: x.texto }))} elegido={valores.deudas} alElegir={(id) => { alCambiar("deudas", id as Numeros["deudas"]); alMonto("deudas", undefined); alAvanzar(); }} dato="num-deudas" />
        </>
      )}
      {k === "preaprobado" && (
        <FilaChips ops={CHIPS_PREAPROBACION.map((x) => ({ id: x.id, texto: x.texto }))} elegido={valores.preaprobado} alElegir={(id) => { alCambiar("preaprobado", id as Numeros["preaprobado"]); alAvanzar(); }} dato="num-preaprobado" />
      )}
      {premio != null && premio > 0 && (
        <div className="as-premio" data-asesoria="premio"><span>Con lo que llevas, te alcanza para deptos de hasta</span><b>UF {miles(premio)}</b></div>
      )}
    </div>
  );
}

// ── La plata al mes (la cuota del pie y el aporte, una sola pregunta): cada monto con cuántos deptos quedan, como un filtro ──
export const MONTOS_MES = [0, 50_000, 100_000, 200_000, 300_000] as const;
export function PlataMes({ valor, alElegir, yaDicha, conteos }: { valor: number | null; alElegir: (v: number) => void; yaDicha: boolean; conteos: Partial<Record<number, number | null>> | null }) {
  const [, setX] = useState(0);
  return (
    <div className="as-plata" data-asesoria="plata-mes">
      <p className="as-pregunta-t">{PREGUNTA_PLATA_MES}</p>
      {yaDicha && <p className="as-pregunta-c" data-asesoria="plata-ya-dicha">{LINEA_YA_DICHA}</p>}
      <div className="as-plata-ops">
        {MONTOS_MES.map((m) => {
          const n = conteos?.[m];
          return (
            <button key={m} type="button" className="as-plata-op" aria-pressed={valor === m} onClick={() => { alElegir(m); setX((x) => x + 1); }} data-asesoria={`plata-${m}`}>
              <b>{m === 0 ? "Nada" : m === 300_000 ? "$300.000 o más" : pesos(m)}</b>
              {conteos && <span>{n == null ? "…" : n === 1 ? "1 depto" : `${miles(n)} deptos`}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
