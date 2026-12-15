"use client";

// ─────────────────────────────────────────────────────────────────────────────
// Después de pagar el pack (renta larga), UNA idea (01-oct-2026, decisión de Fabrizio): «compraste 3
// análisis; empieza por estos». El título «Tienes 3 análisis. Empieza por estos.», la frase de la guía
// (la normal, la del pie y plazo ajustados o la de ninguno), los chips con qué se buscó, hasta tres
// deptos publicados que CONVIENEN con los números de la persona y, debajo, una línea para analizar otro
// depto con sus números ya cargados. Sin el bloque de color ni la frase por veredicto.
// Sin enlace al aviso, sin fotos, sin textos del aviso. Las tarjetas en Inter, sin mono ni mayúsculas.
// «Analizar este» genera el informe con un crédito del pack, sin wizard. Quien pagó SIN cuenta escribe
// el código en la misma tarjeta (RegistroEnTarjeta) y el informe sale al entrar, sin salir de acá.
// Copy fijado en lib/guia/copy.ts.
//
// 02-oct-2026: el título y «usa 1 de tus N» dicen el saldo real (`saldo`, de /api/payments/status; sin
// él, la frase no inventa un número). La guía ya no se lee sin más: el servidor pide la sesión del dueño
// del informe o la firma del pago (`pago`, la de la vuelta de Flow). Las dos props son opcionales: con
// sesión (p.ej. desde el dashboard) basta con `analysisId`.
// 13-oct-2026: «Analizar este» abre primero el aviso (AvisoAntesDeAnalizar: el depto y «Usa 1 de tus N
// análisis.»), y sin análisis el mismo aviso ofrece el pack de tres y vuelve acá después de pagar. Se acabó el
// callejón «Ya usaste tus análisis.»: si el servidor dice que no quedan, sale el aviso con el pack.
// 03-nov-2026, EL INFORME EN CAMINO (lib/guia/informe-en-camino.ts, como Explorar, la selección y el dashboard): al tocar
// «Analizar», el aviso no se cierra: pasa a «Generando el informe de [depto]…» con su barra y abre el informe solo; a los 10 s,
// «Abrir informe»; el veredicto distinto al de la tarjeta se dice antes de abrirlo; y si no salió (un error, el aviso que se dio
// de baja recién), lo dice con palabras. Cerrado con el informe listo sin abrir, la tarjeta dice «Ya lo analizaste · Ver
// informe» y arriba queda «Tu informe de [depto] está listo · Abrirlo».
// ─────────────────────────────────────────────────────────────────────────────
import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePostHog } from "@/lib/posthog-react";
import { capturarLqs, EVENTOS_LQS, type ContextoLqs } from "@/lib/lo-que-sigue/eventos";
import { etiquetaVeredicto } from "@/lib/veredicto-etiqueta";
import { rutaPrecarga } from "@/lib/lo-que-sigue/oferta-pack";
import { EnlaceCarga } from "@/components/chrome/EnlaceCarga";
import { botonOcupado, claveActual, iniciarCarga } from "@/lib/carga-global";
import { GUIA, GUIA_SALDO } from "@/lib/guia/copy";
import { urlGuia, type LlavePago } from "@/lib/lo-que-sigue/retorno-pago";
import { RegistroEnTarjeta } from "./RegistroEnTarjeta";
import { AvisoAntesDeAnalizar } from "./AvisoAntesDeAnalizar";
import { usoDesdeSaldo } from "@/lib/guia/aviso-analizar";
import { rutaTres } from "@/lib/tres-analisis";
import { YA_ANALIZADO } from "@/lib/guia/semanal-str";
import { nombreDelDepto } from "@/lib/guia/compra-desde-depto";
import { alCerrarQueda, aceptosDelPedido, informeCambio, informePrecioBajo, type AvisoPrevio, informeFallo, informeGenerando, informeListo, type MotivoFallo, type PasoInforme } from "@/lib/guia/informe-en-camino";
import { InformeListoAviso } from "./InformeEnCamino";
import type { EstadoSaldo } from "@/lib/casa-saldo";
import { ChipInformePropio } from "./ChipInformePropio";
import { ChipVeredictoTokens } from "@/components/analysis/shared/ChipVeredicto";
import type { ResumenInforme } from "@/lib/informe-propio";
import "./guia.css";
import { CeldasRegla } from "@/components/regla-comprar/CeldasRegla";
import { reglaDeLoGuardado } from "@/lib/regla-comprar/correos";
import { precioObjetivoUF } from "@/lib/regla-comprar/tarjeta";

type Item = { avisoId: string; comuna: string; tipologia: string | null; m2: number; precioUF: number; distancia: string; veredicto: string | null; score: number | null; flujo: number | null; arriendo?: number | null };
export type RespuestaGuia = Respuesta;
type Respuesta =
  | { disponible: false }
  | { disponible: true; estado: "normal" | "ajustada" | "ninguno"; origen: { tipologia: string | null; m2: number; precioUF: number }; combinacion: { piePct: number; plazoAnios: number } | null; radioM: number | null; items: Item[]; tasa?: number | null; uf?: number | null };

const miles = (n: number) => Math.round(n).toLocaleString("es-CL");
const pct = (n: number) => String(Math.round(n * 100) / 100).replace(".", ",");

/** `muestra`: la demo (/dev/lo-que-sigue) pasa la respuesta hecha; no pide nada y «Analizar este» no genera.
 *  `sinGuia`: lo que se muestra si el informe no tiene guía (sin coordenadas, o la guía falló).
 *  `saldo`: los análisis que le quedan a la cuenta (`null`/ausente = no se sabe; la frase no dice número).
 *  `pago`: la llave del pago (order + firma) para leer la guía sin sesión.
 *  `enCasa`: la guía dentro del dashboard (la casa, 02-oct-2026): otro título, un h2, y no cuenta como
 *  la pantalla de después de pagar.
 *  `estado`: el saldo de la casa entero (13-oct-2026), para que el aviso antes de analizar distinga el regalo, el
 *  plan y el cero; sin él, el aviso sale del número de `saldo`. */
export function GuiaBusqueda({ analysisId, veredicto, conSesion: conSesionInicial, muestra, sinGuia = null, saldo = null, pago = null, enCasa, estado }: { analysisId: string; veredicto: string; conSesion: boolean; muestra?: RespuestaGuia; sinGuia?: ReactNode; saldo?: number | null; pago?: LlavePago | null; enCasa?: { titulo: string }; estado?: EstadoSaldo }) {
  const posthog = usePostHog();
  const ctx: ContextoLqs = { analysisId, veredicto, modalidad: "ltr" };
  const [conSesion, setConSesion] = useState(conSesionInicial);
  const [r, setR] = useState<Respuesta | null>(muestra ?? null);
  const [fallo, setFallo] = useState(false);
  const [generando, setGenerando] = useState<string | null>(null);
  const [registrando, setRegistrando] = useState<string | null>(null);
  const [error, setError] = useState<{ avisoId: string; texto: string } | null>(null);
  // El aviso antes de gastar (13-oct-2026). `sin`: el servidor dijo que no quedan; `analizando`: ya se tocó «Analizar».
  const [confirmar, setConfirmar] = useState<{ it: Item; sin: boolean; analizando?: boolean } | null>(null);
  // DESPUÉS DE «ANALIZAR» (03-nov-2026, lib/guia/informe-en-camino.ts): lo que pasa con el informe, en el mismo pop-up; el aviso
  // de arriba si quedó listo sin abrirse; y los analizados de esta visita («Ya lo analizaste · Ver informe»).
  const [informe, setInforme] = useState<PasoInforme | null>(null);
  const [listoSinAbrir, setListoSinAbrir] = useState<{ id: string; ruta: string; depto: string; t0: number } | null>(null);
  const [informesAqui, setInformesAqui] = useState<Record<string, string>>({});
  // El resumen de los informes hechos en esta visita (05-nov-2026): lo que respondió la ruta al crearlo.
  const [resumenesAqui, setResumenesAqui] = useState<Record<string, ResumenInforme>>({});
  const ultimoAnalisis = useRef<Item | null>(null);
  const soltarCarga = useRef<(() => void) | null>(null);
  // Los avisos antes de cobrar que ya aceptó (11-dic-2026): el del precio muy bajo para su zona y el del cambio se acumulan.
  const aceptados = useRef<Set<AvisoPrevio>>(new Set());
  const avisoVisto = useRef<AvisoPrevio | null>(null);
  const precarga = rutaPrecarga(analysisId);

  useEffect(() => {
    if (muestra) return;
    // La pantalla de después de pagar es esta: el evento de siempre, con la modalidad del informe.
    if (!enCasa) capturarLqs(posthog, EVENTOS_LQS.postPagoVisto, { analysisId, veredicto, modalidad: "ltr" }, { con_sesion: conSesionInicial });
    let vivo = true;
    fetch(urlGuia(analysisId, pago))
      .then((x) => (x.ok ? x.json() : Promise.reject(new Error(String(x.status)))))
      .then((d: Respuesta) => {
        if (!vivo) return;
        setR(d);
        if (d.disponible) capturarLqs(posthog, EVENTOS_LQS.guiaVista, ctx, { estado: d.estado, n: d.items.length, radio_m: d.radioM, pie_pct: d.combinacion?.piePct ?? null, plazo: d.combinacion?.plazoAnios ?? null, en_casa: !!enCasa });
      })
      .catch(() => vivo && setFallo(true));
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [analysisId]);

  if (fallo || (r && !r.disponible)) return <>{sinGuia}</>;

  // Un aviso que se despublicó entre la guía y el clic: la tarjeta lo dice un momento y la guía se arma de
  // nuevo sin él (el servidor ya borró la guardada). El crédito no se tocó.
  async function reemplazar() {
    try {
      const [nueva] = await Promise.all([
        fetch(urlGuia(analysisId, pago)).then((x) => (x.ok ? (x.json() as Promise<Respuesta>) : null)),
        new Promise((ok) => setTimeout(ok, 2500)),
      ]);
      if (nueva) { setR(nueva); setError(null); }
    } catch {
      /* queda la tarjeta con su aviso; el resto de la guía sigue */
    }
  }

  async function analizar(it: Item, sesion = conSesion, aceptoCambio = false) {
    if (!aceptoCambio) aceptados.current = new Set(); else if (avisoVisto.current) aceptados.current.add(avisoVisto.current);
    if (generando || !r || !r.disponible || !r.combinacion) return;
    if (!muestra) capturarLqs(posthog, EVENTOS_LQS.guiaAnalizarClick, ctx, { aviso_id: it.avisoId, score: it.score, estado: r.estado, con_sesion: sesion });
    // Sin cuenta: el código se pide en la misma tarjeta; al entrar, sale el aviso antes de analizar.
    if (!sesion) { setError(null); setRegistrando(it.avisoId); return; }
    // La demo muestra el registro de la tarjeta, pero no genera informes.
    if (muestra) return;
    setError(null);
    setRegistrando(null);
    setGenerando(it.avisoId);
    // La barra del header acompaña al pop-up hasta que abre el informe (22-oct-2026). Desde el 03-nov-2026, el pop-up queda
    // abierto con «Generando el informe de [depto]…» (InformeEnCamino), con lo que mostró la tarjeta para decir si salió otro.
    const soltar = iniciarCarga(claveActual());
    soltarCarga.current = soltar;
    ultimoAnalisis.current = it;
    const paso0 = informeGenerando(nombreDelDepto(it), it.veredicto ? { veredicto: it.veredicto, score: it.score } : null);
    setConfirmar({ it, sin: false, analizando: true });
    setInforme(paso0);
    // No salió (no se cobró): el pop-up lo dice con palabras; nunca se vuelve a la guía en silencio.
    const fallar = (motivo: MotivoFallo) => { setConfirmar({ it, sin: false }); setInforme(informeFallo(paso0, motivo)); };
    try {
      for (let intento = 0; intento < 8; intento++) {
        const res = await fetch("/api/lo-que-sigue/guia/analizar", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ origenId: analysisId, avisoId: it.avisoId, piePct: r.combinacion.piePct, plazoAnios: r.combinacion.plazoAnios, ...aceptosDelPedido(aceptados.current) }),
        });
        if (res.status === 409) {
          // Ocho vueltas «en curso» sin informe: se dice que falló, sin volver a cobrar (el candado lo impide).
          if (intento === 7) { fallar("error"); break; }
          await new Promise((ok) => setTimeout(ok, 4000));
          continue;
        }
        const d = (await res.json().catch(() => ({}))) as { id?: string; estado?: string; error?: string; veredicto?: string | null; score?: number | null; devuelto?: boolean; ahora?: { veredicto: string | null; score: number | null; frase?: string } };
        if (res.ok && d.id) {
          const nuevo = d.id;
          setResumenesAqui((m) => ({ ...m, [nuevo]: { veredicto: d.veredicto ?? null, score: d.score ?? null, fecha: new Date().toISOString() } }));
          capturarLqs(posthog, EVENTOS_LQS.guiaInformeCreado, ctx, { aviso_id: it.avisoId, nuevo_id: d.id, ya: d.estado === "ya-creado" });
          // Listo: el pop-up lo abre solo; si con los datos de hoy salió otro veredicto, lo dice primero.
          const listo = informeListo(paso0, { id: d.id, ruta: `/analisis/${d.id}`, veredicto: d.veredicto ?? null, score: d.score ?? null, devuelto: d.devuelto ?? null });
          setInforme(listo);
          if (listo.paso === "distinto") { soltar(); setGenerando(null); }
          return;
        }
        // La sesión se fue: el código en la tarjeta, y al entrar vuelve el aviso.
        if (res.status === 401) { setInforme(null); setConfirmar(null); setConSesion(false); setGenerando(null); setRegistrando(it.avisoId); break; }
        // CAMBIÓ DESDE QUE SE MOSTRÓ (23-nov-2026, guia/cobro-mostrado.ts): no se cobró; el pop-up pregunta si lo analiza igual.
        // EL PRECIO MUY BAJO PARA SU ZONA (11-dic-2026): no se cobró; el pop-up avisa y la persona decide.
        if (res.ok && d.estado === "precio-bajo") { avisoVisto.current = "precio-bajo"; setConfirmar({ it, sin: false }); setInforme(informePrecioBajo(paso0)); break; }
        if (res.ok && d.estado === "cambio" && d.ahora?.veredicto) { avisoVisto.current = "cambio"; setConfirmar({ it, sin: false }); setInforme(informeCambio(paso0, { veredicto: d.ahora.veredicto, score: d.ahora.score ?? null, frase: typeof d.ahora.frase === "string" ? d.ahora.frase : undefined })); break; }
        // Se dio de baja recién: el pop-up lo dice y, al cerrarlo, la guía se arma de nuevo sin él.
        if (res.status === 410 && d.error === "despublicado") { fallar("despublicado"); break; }
        // Sin análisis: el aviso con el pack, no el callejón (13-oct-2026).
        if (d.error === "sin-creditos") { setInforme(null); setConfirmar({ it, sin: true }); break; }
        fallar(d.error === "origen" ? "otra-cuenta" : "error");
        break;
      }
    } catch {
      fallar("error");
    }
    soltar();
    setGenerando(null);
  }

  // Cerrar el pop-up del informe (solo cuando se puede). Si el informe quedó listo sin abrirse, la tarjeta dice «Ya lo
  // analizaste · Ver informe» y arriba queda «Tu informe de [depto] está listo · Abrirlo». Si el aviso se dio de baja, la tarjeta
  // lo dice un momento y la guía se arma de nuevo sin él (el servidor ya borró la guardada; el crédito no se tocó).
  function cerrarInforme() {
    const queda = informe ? alCerrarQueda(informe) : null;
    const it = confirmar?.it;
    if (queda && it && informe) {
      setInformesAqui((m) => ({ ...m, [it.avisoId]: queda.id }));
      setListoSinAbrir({ ...queda, t0: informe.t0 });
    }
    const despublicado = informe?.paso === "fallo" && informe.motivo === "despublicado";
    soltarCarga.current?.();
    setInforme(null);
    setConfirmar(null);
    setGenerando(null);
    if (despublicado && it) { setError({ avisoId: it.avisoId, texto: GUIA.despublicado }); void reemplazar(); }
  }
  // Tras un fallo, «Reintentar» analiza otra vez lo mismo.
  function reintentarInforme() {
    const it = ultimoAnalisis.current;
    setInforme(null);
    if (it) void analizar(it, true);
  }
  // «Analizarlo igual» tras el aviso de cambio (23-nov-2026): lo mismo, con `aceptoCambio` (se cobra normal).
  function analizarIgualInforme() {
    const it = ultimoAnalisis.current;
    if (it) void analizar(it, true, true);
  }

  // El regalo se dice (16-oct-2026): si el que se gasta es un regalo, «usa tu análisis de regalo».
  const usaUno = estado ? (estado.tipo === "con" ? (estado.proximoRegalo ? "usa tu crédito de regalo" : GUIA_SALDO.usaUno(estado.n)) : estado.tipo === "regalo" ? "usa tu crédito de regalo" : null) : GUIA_SALDO.usaUno(saldo);
  const uso = estado ?? usoDesdeSaldo(saldo);
  // Con sesión, «Analizar este» abre el aviso; sin sesión, primero el código en la tarjeta.
  const abrir = (it: Item) => {
    if (!conSesion) { void analizar(it); return; }
    setError(null);
    setConfirmar({ it, sin: false });
  };
  // El pack de tres desde la guía, con la vuelta a esta misma pantalla.
  const rutaCompra = () => rutaTres(enCasa ? "dashboard" : "guia", { volver: typeof window === "undefined" ? null : window.location.pathname + window.location.search });
  const frase = !r ? null : !r.disponible ? null : r.estado === "ninguno" ? GUIA.ninguno : r.estado === "ajustada" ? GUIA.ajustada : GUIA.cuerpo;

  return (
    <section className="guia" data-guia={r ? (r.disponible ? r.estado : "no") : "cargando"} aria-busy={!r}>
      {enCasa ? <h2 className="guia-titulo">{enCasa.titulo}</h2> : <h1 className="guia-titulo">{GUIA_SALDO.titulo(saldo)}</h1>}
      {frase && <p className={r && r.disponible && r.estado !== "normal" ? "guia-ajustada" : "guia-txt"}>{frase}</p>}
      {!r && (
        <div className="guia-lista" aria-hidden="true">
          {[0, 1, 2].map((k) => <div key={k} className="guia-av guia-fantasma" />)}
        </div>
      )}
      {r && r.disponible && r.estado !== "ninguno" && r.combinacion && (
        <>
          <div className="guia-chips">
            <span>{GUIA.chipComo}<b>{[r.origen.tipologia, `${miles(r.origen.m2)} m²`, `UF ${miles(r.origen.precioUF)}`].filter(Boolean).join(" · ")}</b></span>
            {r.radioM && <span>{GUIA.chipRadio}<b>{r.radioM / 1000} km</b></span>}
            <span data-guia-combinacion>{GUIA.chipCombinacion}<b>{pct(r.combinacion.piePct)}% · {r.combinacion.plazoAnios} años</b></span>
          </div>
          {/* El informe quedó listo y no se abrió (03-nov-2026): el aviso queda arriba de la lista hasta que la persona lo quite. */}
          {listoSinAbrir && <InformeListoAviso depto={listoSinAbrir.depto} ruta={listoSinAbrir.ruta} id={listoSinAbrir.id} t0={listoSinAbrir.t0} alCerrar={() => setListoSinAbrir(null)} />}
          <div className="guia-lista">
            {/* El chip del informe propio (05-nov-2026): esta página no monta el CSS del chip. */}
            <ChipVeredictoTokens />
            {r.items.map((it) => {
              const neg = (it.flujo ?? 0) < 0;
              // YA LO ANALIZÓ (05-nov-2026, lib/informe-propio.ts): lo que dice SU informe, no la noche (ni su flujo).
              const informePropio = informesAqui[it.avisoId] ?? null;
              const resumen = informePropio ? resumenesAqui[informePropio] : undefined;
              return (
                <article key={it.avisoId} className="guia-av">
                  <div className="guia-top">
                    <span className="guia-ojo">{[it.comuna, it.tipologia, `${miles(it.m2)} m²`].filter(Boolean).join(" · ")}</span>
                    <span className="guia-dist">a {it.distancia}</span>
                  </div>
                  <div className="guia-precio">UF {miles(it.precioUF)}</div>
                  {informePropio ? (
                    resumen && <div className="guia-dos" data-guia="informe-propio"><ChipInformePropio resumen={resumen} noche={{ veredicto: it.veredicto, score: it.score }} /></div>
                  ) : reglaDeLoGuardado(it) === "activo" ? (
                    <CeldasRegla it={it as typeof it & { rebajaPct?: number | null }} cls={{ dos: "guia-dos", k: "guia-k", v: "guia-ver", mes: "guia-flujo" }} />
                  ) : (
                  <div className="guia-dos">
                    <div>
                      <div className="guia-k">{GUIA.veredicto}</div>
                      <span className="guia-ver">{it.veredicto ? etiquetaVeredicto(it.veredicto, "frase") : "—"} <span className="guia-pt">{it.score ?? ""}</span></span>
                    </div>
                    <div>
                      <div className="guia-k">{GUIA.flujo}</div>
                      {it.flujo != null && (
                        <div className={`guia-flujo${neg ? " guia-neg" : ""}`}>
                          {neg ? "−" : "+"}${miles(Math.abs(it.flujo))}
                          <small>{neg ? GUIA.saleDeTuBolsillo : GUIA.teQueda}</small>
                        </div>
                      )}
                    </div>
                  </div>
                  )}
                  {registrando === it.avisoId ? (
                    <RegistroEnTarjeta ctx={ctx} next={typeof window === "undefined" ? "/" : window.location.pathname + window.location.search} alEntrar={() => { setConSesion(true); setRegistrando(null); setConfirmar({ it, sin: false }); }} />
                  ) : informesAqui[it.avisoId] ? (
                    <p className="guia-acc guia-ya" data-guia="ya-analizado">
                      <span>{YA_ANALIZADO.texto} ·</span>
                      <EnlaceCarga href={`/analisis/${informesAqui[it.avisoId]}`}>{YA_ANALIZADO.enlace}</EnlaceCarga>
                    </p>
                  ) : (
                    <div className="guia-acc">
                      <button type="button" className="guia-an" onClick={() => abrir(it)} disabled={!!generando} {...botonOcupado(generando === it.avisoId)}>
                        {generando === it.avisoId ? GUIA.analizando : GUIA.analizar}
                      </button>
                      {usaUno && <span className="guia-cr">· {usaUno}</span>}
                    </div>
                  )}
                  {error?.avisoId === it.avisoId && <p className="guia-error" role="alert">{error.texto}</p>}
                </article>
              );
            })}
          </div>
        </>
      )}
      {r && r.disponible && (
        <p className="guia-otro" data-guia="otro-depto">
          {GUIA.otroDepto}{" "}
          <EnlaceCarga href={conSesion ? precarga : `/registro?next=${encodeURIComponent(precarga)}`} className="guia-otro-enlace">
            {GUIA.otroDeptoEnlace}<span aria-hidden="true"> →</span>
          </EnlaceCarga>
        </p>
      )}
      {r && r.disponible && r.estado !== "ninguno" && (
        <p className="guia-pie">{GUIA.antiguedad} {GUIA.pie}</p>
      )}
      {confirmar && r && r.disponible && r.combinacion && (
        <AvisoAntesDeAnalizar
          regla={reglaDeLoGuardado(confirmar.it) === "activo" ? { objetivoUF: precioObjetivoUF(confirmar.it.precioUF, (confirmar.it as { rebajaPct?: number | null }).rebajaPct) } : null}
          depto={confirmar.it}
          combinacion={r.combinacion}
          finanzas={{ tasa: r.tasa ?? null, uf: r.uf ?? null, arriendo: confirmar.it.arriendo ?? null }}
          uso={confirmar.sin ? { tipo: "sin" } : uso}
          rutaCompra={rutaCompra()}
          analizando={!!confirmar.analizando}
          // La guía (30-sep-2026) analiza con la combinación que mostró: sin «Cambiar» (no hay `recalcular`). El pop-up no se cierra
          // al tocar «Analizar» (03-nov-2026): pasa al informe en camino.
          alAnalizar={() => void analizar(confirmar.it, true)}
          alCancelar={() => { if (!confirmar.analizando) setConfirmar(null); }}
          informe={informe}
          alCerrarInforme={cerrarInforme}
          alReintentarInforme={reintentarInforme}
          alAnalizarIgualInforme={analizarIgualInforme}
          avisoId={confirmar.it.avisoId}
        />
      )}
    </section>
  );
}
