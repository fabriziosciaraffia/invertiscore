"use client";

// ─────────────────────────────────────────────────────────────────────────────
// LA PRIMERA SELECCIÓN (20-oct-2026, regla de producto de Fabrizio): quien se registra ve sus deptos ahí mismo y es
// llevado a analizar uno. No espera. Al terminar «Estás dentro», por cualquier puerta —/deptos, la página del invitado y
// sobre el informe (el banner)—, esta pantalla trae sus primeros deptos de la evaluación de anoche con el perfil que
// tenga (GET /api/deptos/primeros), cada uno con «Analizar este». Mientras el correo del día revisa las fichas, la
// pantalla vuelve a preguntar. Si el perfil no alcanza para armar una selección, pide los campos que falten (los mismos
// tres de /deptos, CamposBusqueda) y se arma (PUT /api/perfil-busqueda).
// SEGÚN EL MOCKUP `2-estas-dentro.html` (23-oct-2026, decisión de Fabrizio): «Tu selección», «Franco eligió estos 5 deptos
// para tu búsqueda.», «Publicaciones vigentes y analizadas con tu perfil de búsqueda. Usa tu regalo en el que más te
// interese.»; tarjetas numeradas con el pin rojo —el nombre, el precio, el veredicto con su color y el flujo— y «Analizar
// este · usa tu regalo» (el primero en tinta, los demás en contorno); tres a la vista y «Ver los 2 que faltan». El ORDEN es
// el de la selección (lib/guia/semanal.ts › ordenFijo): el mismo del dashboard y del correo. Sin la marca del chequeo por
// tarjeta ni lo del correo: lo dice la bajada.
// 21-oct-2026 (recorrido real de Fabrizio por la puerta B), igual que la selección del dashboard (semanal-lista.tsx): el
// aviso queda abierto con «Franco está analizando este depto…» hasta que abre el informe; sin saldo, el pack —al precio
// del ticket si la cuenta tiene menos de 24 horas— y «Comprar solo 1», de vuelta al dashboard con el depto; y el ya
// analizado dice «Ya lo analizaste · Ver informe», también al volver atrás desde el informe (la pantalla se relee).
// EL POP-UP RECALCULA (23-oct-2026, mockups D1 y D2): «Cambiar» abre el pie y el plazo, el veredicto se recalcula al tiro
// (POST /api/deptos/recalcular) y «Analizar» va con la combinación elegida; nunca se cobra sin mostrar el veredicto recalculado.
// EL MAPA DE LA SELECCIÓN (24-oct-2026, recorrido de Fabrizio): en «Estás dentro», debajo del título, el mapa quieto con los
// pines rojos numerados de la selección y nada más —sin grises, sin píldora, sin botón de Explorar—: un solo objetivo en
// esa pantalla, que use el regalo en uno de los suyos. En la casa no va (el dashboard tiene el suyo).
// ─────────────────────────────────────────────────────────────────────────────
import { useCallback, useEffect, useRef, useState } from "react";
import { etiquetaVeredicto } from "@/lib/veredicto-etiqueta";
import { comoAnalizarPrimero, hojaSinDeptos, PRIMERA_SELECCION, puedeAnalizarPrimero, TARJETAS_A_LA_VISTA, textoAnalizar, tituloSeleccion } from "@/lib/guia/del-dia";
import { GUIA } from "@/lib/guia/copy";
import { YA_ANALIZADO } from "@/lib/guia/semanal-str";
import { lineaDepto } from "@/lib/guia/linea-depto";
import { botonOcupado, claveActual, iniciarCarga } from "@/lib/carga-global";
import { EnlaceCarga } from "@/components/chrome/EnlaceCarga";
import { comprasDeExplorar, comprasDelDepto, lineaTicketConSaldo, nombreDelDepto, ticketConSaldoDelDepto } from "@/lib/guia/compra-desde-depto";
import { alCerrarQueda, aceptosDelPedido, informeCambio, informePrecioBajo, type AvisoPrevio, informeFallo, informeGenerando, informeListo, type MotivoFallo, type PasoInforme } from "@/lib/guia/informe-en-camino";
import { InformeListoAviso } from "@/components/guia/InformeEnCamino";
import { cuandoVenceCorto } from "@/lib/lo-que-sigue/oferta-pack";
import { recalcularAviso } from "@/lib/explorar/recalcular-cliente";
import { leerPuertaCandidata } from "@/lib/atribucion-puerta";
import { ELECCIONES_POR_DEFECTO, RANGOS_UF, TIPOLOGIA_POR_DEFECTO, TIPOLOGIAS_DEPTOS } from "@/lib/deptos/respuesta";
import { AvisoAntesDeAnalizar, type EleccionAnalizar } from "@/components/guia/AvisoAntesDeAnalizar";
import { CamposBusqueda, type ValorBusqueda } from "@/components/deptos/CamposBusqueda";
import { MapaCasa, PinTarjeta } from "@/app/dashboard/mapa-casa";
import { clasePinDeItem } from "@/lib/casa/mapa-casa";
import { LineaPuertaExplorar } from "@/components/explorar/LineaPuertaExplorar";
import { convienenEnSeleccion, lineaConvienen, traeAjustar } from "@/lib/explorar/puerta-correos";
import type { PrimerosDeLaCuenta } from "@/lib/deptos/primeros-servidor";
import { ChipInformePropio } from "@/components/guia/ChipInformePropio";
import { ChipVeredictoTokens } from "@/components/analysis/shared/ChipVeredicto";
import type { ResumenInforme } from "@/lib/informe-propio";
import type { PrimerDepto } from "@/lib/deptos/servidor";
import "@/app/deptos/deptos.css";
import { CeldasRegla } from "@/components/regla-comprar/CeldasRegla";
import { reglaDeLoGuardado } from "@/lib/regla-comprar/correos";
import { precioObjetivoUF } from "@/lib/regla-comprar/tarjeta";

const miles = (n: number) => Math.round(n).toLocaleString("es-CL");
const ESPERA_MS = 4000;
const PREGUNTAS_MAX = 25;
const ESPERA_EN_CURSO_MS = 4000;

export function PrimeraSeleccion({ encabezado = "dentro", inicial = null }: {
  /** Dónde se monta: en «Estás dentro» (el kicker y el título) o en la casa (el título de sección de la casa). */
  encabezado?: "dentro" | "casa";
  /** La respuesta de /api/deptos/primeros ya leída: solo el gate TARJETA-ANALIZADA, para dibujarla con datos. En la app no
   *  se pasa y la lista se lee al montar. */
  inicial?: PrimerosDeLaCuenta | null;
}) {
  const [datos, setDatos] = useState<PrimerosDeLaCuenta | null>(inicial);
  const [fallo, setFallo] = useState(false);
  const [generando, setGenerando] = useState<string | null>(null);
  const [error, setError] = useState<{ avisoId: string; texto: string } | null>(null);
  const [confirmar, setConfirmar] = useState<{ it: PrimerDepto; sin: boolean; analizando?: boolean } | null>(null);
  // DESPUÉS DE «ANALIZAR» (03-nov-2026, lib/guia/informe-en-camino.ts): lo que pasa con el informe, en el mismo pop-up; el aviso
  // de arriba si quedó listo sin abrirse; y los analizados de esta visita («Ya lo analizaste · Ver informe»).
  const [informe, setInforme] = useState<PasoInforme | null>(null);
  const [listoSinAbrir, setListoSinAbrir] = useState<{ id: string; ruta: string; depto: string; t0: number } | null>(null);
  const [informesAqui, setInformesAqui] = useState<Record<string, string>>({});
  // El resumen de los informes hechos en esta visita (05-nov-2026): lo que respondió la ruta al crearlo.
  const [resumenesAqui, setResumenesAqui] = useState<Record<string, ResumenInforme>>({});
  const ultimoAnalisis = useRef<{ it: PrimerDepto; eleccion?: EleccionAnalizar } | null>(null);
  const soltarCarga = useRef<(() => void) | null>(null);
  const [eleccion, setEleccion] = useState<ValorBusqueda>({ comunas: [], tipologia: TIPOLOGIA_POR_DEFECTO, rango: ELECCIONES_POR_DEFECTO.rango });
  const [armando, setArmando] = useState(false);
  const [verTodos, setVerTodos] = useState(false);
  const vueltas = useRef(0);
  const vivo = useRef(true);

  const leer = useCallback(async () => {
    try {
      const candidata = leerPuertaCandidata();
      const qs = new URLSearchParams();
      if (candidata) qs.set("puerta", candidata.puerta);
      // El mapa (24-oct-2026, «Estás dentro»: solo los rojos); en la casa (28-oct-2026), el del dashboard, con los grises,
      // para quien todavía no tiene selección de esta semana y ve el respaldo de la noche.
      qs.set("mapa", encabezado === "dentro" ? "1" : "casa");
      const res = await fetch(`/api/deptos/primeros${qs.size ? `?${qs.toString()}` : ""}`, { cache: "no-store" });
      if (!vivo.current) return;
      if (!res.ok) { setFallo(true); return; }
      const d = (await res.json()) as PrimerosDeLaCuenta;
      setFallo(false);
      setDatos(d);
      // Mientras el correo del día revisa fichas, se vuelve a preguntar (cambian las marcas y la lista).
      if (d.revisando && ++vueltas.current < PREGUNTAS_MAX) window.setTimeout(() => { if (vivo.current) void leer(); }, ESPERA_MS);
    } catch {
      if (vivo.current) setFallo(true);
    }
  }, [encabezado]);

  useEffect(() => {
    vivo.current = true;
    void leer();
    // De vuelta atrás desde el informe, restaurada del caché del navegador: se relee (el analizado, el saldo).
    const alVolver = (e: PageTransitionEvent) => { if (e.persisted) { vueltas.current = 0; void leer(); } };
    window.addEventListener("pageshow", alVolver);
    return () => { vivo.current = false; window.removeEventListener("pageshow", alVolver); };
  }, [leer]);

  // Los campos que faltan: solo esos se mandan (los demás ya están en el perfil).
  const listo = !!datos && datos.faltan.every((f) => (f === "comuna" ? eleccion.comunas.length > 0 : f === "tipologia" ? !!eleccion.tipologia : !!eleccion.rango));
  async function armar() {
    if (!datos || armando || !listo) return;
    const t = TIPOLOGIAS_DEPTOS.find((x) => x.id === eleccion.tipologia), r = RANGOS_UF.find((x) => x.id === eleccion.rango);
    const cambios: Record<string, unknown> = {};
    if (datos.faltan.includes("comuna")) cambios.comunas = eleccion.comunas;
    if (datos.faltan.includes("tipologia")) { if (!t) return; cambios.dormitorios = [...t.dorms]; }
    if (datos.faltan.includes("rango")) { if (!r) return; cambios.precioMaxUf = r.max; if (r.min) cambios.precioMinUf = r.min; }
    setArmando(true);
    setFallo(false);
    try {
      const res = await fetch("/api/perfil-busqueda", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cambios) });
      if (!res.ok) { setFallo(true); return; }
      setDatos(null);
      await leer();
    } finally {
      setArmando(false);
    }
  }

  // `eleccion` (23-oct-2026, mockup D2): el pie y el plazo que cambió en el pop-up, y si quedan como su perfil.
  // Los avisos antes de cobrar que ya aceptó (11-dic-2026): el del precio muy bajo para su zona y el del cambio se acumulan.
  const aceptados = useRef<Set<AvisoPrevio>>(new Set());
  const avisoVisto = useRef<AvisoPrevio | null>(null);
  async function analizar(it: PrimerDepto, eleccion?: EleccionAnalizar, aceptoCambio = false) {
    if (!aceptoCambio) aceptados.current = new Set(); else if (avisoVisto.current) aceptados.current.add(avisoVisto.current);
    // Con su fila del día, por el token; sin ella, como respaldo (28-oct-2026, comoAnalizarPrimero).
    const como = datos ? comoAnalizarPrimero(datos, it) : null;
    if (!datos?.combinacion || !como || generando) return;
    const combo = eleccion?.combinacion ?? datos.combinacion;
    setError(null);
    setGenerando(it.avisoId);
    // El aviso queda abierto, cargando, con la barra del header, hasta que abre el informe (21-oct-2026). Desde el 03-nov-2026,
    // «Generando el informe de [depto]…» con su barra (InformeEnCamino), con lo que vio para decir si salió otro veredicto.
    const soltar = iniciarCarga(claveActual());
    soltarCarga.current = soltar;
    ultimoAnalisis.current = { it, eleccion };
    const paso0 = informeGenerando(nombreDelDepto(it), eleccion?.vista ?? { veredicto: it.veredicto, score: it.score });
    setConfirmar({ it, sin: false, analizando: true });
    setInforme(paso0);
    // No salió (no se cobró): el pop-up lo dice con palabras; nunca se vuelve a la lista en silencio.
    const fallar = (motivo: MotivoFallo) => { setConfirmar({ it, sin: false }); setInforme(informeFallo(paso0, motivo)); };
    try {
      // La casilla: la combinación elegida queda como su perfil de búsqueda antes de analizar.
      if (eleccion?.guardarPerfil) {
        await fetch("/api/perfil-busqueda", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ piePct: combo.piePct, plazoAnios: combo.plazoAnios, tasaPct: combo.tasaPct ?? null }) }).catch(() => null);
      }
      for (let intento = 0; intento < 8; intento++) {
        const res = await fetch("/api/lo-que-sigue/guia/analizar", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(como === "seleccion"
            ? { origenId: datos.origenId, avisoId: it.avisoId, piePct: combo.piePct, plazoAnios: combo.plazoAnios, tasaPct: combo.tasaPct ?? null, semanal: datos.token, ...aceptosDelPedido(aceptados.current) }
            : { origenId: null, avisoId: it.avisoId, piePct: combo.piePct, plazoAnios: combo.plazoAnios, tasaPct: combo.tasaPct ?? null, respaldo: true, ...aceptosDelPedido(aceptados.current) }),
        });
        if (res.status === 409) {
          if (intento === 7) { fallar("error"); break; }
          await new Promise((ok) => setTimeout(ok, ESPERA_EN_CURSO_MS));
          continue;
        }
        const d = (await res.json().catch(() => ({}))) as { id?: string; error?: string; estado?: string; veredicto?: string | null; score?: number | null; devuelto?: boolean; ahora?: { veredicto: string | null; score: number | null; frase?: string } };
        if (res.ok && d.id) {
          const nuevo = d.id;
          setResumenesAqui((m) => ({ ...m, [nuevo]: { veredicto: d.veredicto ?? null, score: d.score ?? null, fecha: new Date().toISOString() } }));
          // Listo: el pop-up lo abre solo; si con los datos de hoy salió otro veredicto, lo dice primero.
          const listo = informeListo(paso0, { id: d.id, ruta: `/analisis/${d.id}`, veredicto: d.veredicto ?? null, score: d.score ?? null, devuelto: d.devuelto ?? null });
          setInforme(listo);
          if (listo.paso === "distinto") { soltar(); setGenerando(null); }
          return;
        }
        // CAMBIÓ DESDE QUE SE MOSTRÓ (23-nov-2026, guia/cobro-mostrado.ts): no se cobró; el pop-up pregunta si lo analiza igual.
        // EL PRECIO MUY BAJO PARA SU ZONA (11-dic-2026): no se cobró; el pop-up avisa y la persona decide.
        if (res.ok && d.estado === "precio-bajo") { avisoVisto.current = "precio-bajo"; setConfirmar({ it, sin: false }); setInforme(informePrecioBajo(paso0)); break; }
        if (res.ok && d.estado === "cambio" && d.ahora?.veredicto) { avisoVisto.current = "cambio"; setConfirmar({ it, sin: false }); setInforme(informeCambio(paso0, { veredicto: d.ahora.veredicto, score: d.ahora.score ?? null, frase: typeof d.ahora.frase === "string" ? d.ahora.frase : undefined })); break; }
        // Se dio de baja recién, o la cola ya rearmó la selección sin este: el pop-up lo dice y, al cerrarlo, se relee la lista.
        if (res.status === 410 && d.error === "despublicado") { fallar("despublicado"); break; }
        if (d.error === "combinacion") { fallar("fuera"); break; }
        if (d.error === "sin-creditos") { setInforme(null); setConfirmar({ it, sin: true }); break; }
        fallar("error");
        break;
      }
    } catch {
      fallar("error");
    }
    soltar();
    setGenerando(null);
  }

  // Cerrar el pop-up del informe (solo cuando se puede). Si el informe quedó listo sin abrirse, la tarjeta dice «Ya lo
  // analizaste · Ver informe» y arriba queda «Tu informe de [depto] está listo · Abrirlo»; si el depto salió, se relee la lista.
  function cerrarInforme() {
    const queda = informe ? alCerrarQueda(informe) : null;
    const it = confirmar?.it;
    if (queda && it && informe) {
      setInformesAqui((m) => ({ ...m, [it.avisoId]: queda.id }));
      setListoSinAbrir({ ...queda, t0: informe.t0 });
    }
    const relee = informe?.paso === "fallo" && informe.motivo !== "error";
    soltarCarga.current?.();
    setInforme(null);
    setConfirmar(null);
    setGenerando(null);
    if (relee) { setDatos(null); void leer(); }
  }
  // Tras un fallo, «Reintentar» analiza otra vez lo mismo.
  function reintentarInforme() {
    const u = ultimoAnalisis.current;
    setInforme(null);
    if (u) void analizar(u.it, u.eleccion);
  }
  // «Analizarlo igual» tras el aviso de cambio (23-nov-2026): lo mismo, con `aceptoCambio` (se cobra normal).
  function analizarIgualInforme() {
    const u = ultimoAnalisis.current;
    if (u) void analizar(u.it, u.eleccion, true);
  }

  // Sin saldo, la compra vuelve al depto y lo analiza: desde la selección, al dashboard con el token; desde el respaldo (sin
  // token), al mapa de Explorar con el depto (28-oct-2026), que lo abre y lo analiza solo.
  const comprasDeLaTarjeta = (it: PrimerDepto) => !datos ? null
    : datos.token && comoAnalizarPrimero(datos, it) === "seleccion" ? comprasDelDepto({ token: datos.token, avisoId: it.avisoId, origen: "semanal", ticket: !!datos.ticket })
    : comprasDeExplorar({ filtros: "", avisoId: it.avisoId, ticket: !!datos.ticket });
  const ticketConSaldoDeLaTarjeta = (it: PrimerDepto) => {
    if (!datos?.ticket) return null;
    if (datos.token && comoAnalizarPrimero(datos, it) === "seleccion") return ticketConSaldoDelDepto({ token: datos.token, avisoId: it.avisoId, origen: "semanal", cuentaCreadaAt: datos.cuentaCreadaAt });
    const c = comprasDeLaTarjeta(it);
    return c && datos.cuentaCreadaAt && datos.saldo.tipo !== "sin" ? lineaTicketConSaldo(datos.cuentaCreadaAt, c.pack.href) : null;
  };
  const saldo = datos?.saldo;
  const usaRegalo = saldo?.tipo === "regalo" || (saldo?.tipo === "con" && !!saldo.proximoRegalo);
  // Sin deptos, la bajada no va encima de «no hay uno»: queda solo «ninguno» (20-oct-2026).
  const sinDeptos = hojaSinDeptos(datos);
  const items = datos?.faltan.length === 0 ? datos.items : [];
  const visibles = verTodos ? items : items.slice(0, TARJETAS_A_LA_VISTA);
  const faltanPorVer = items.length - visibles.length;
  const titulo = tituloSeleccion(items.length);
  const bajada = usaRegalo ? PRIMERA_SELECCION.bajadaRegalo : PRIMERA_SELECCION.bajada;
  // EN EL PC, DOS COLUMNAS (03-nov-2026, como el dashboard): el mapa a la izquierda, fijo, y a la derecha la bajada y las
  // tarjetas (dashboard/casa.css › .ca-dos). En el teléfono, uno debajo del otro, en el mismo orden de siempre.
  const conMapa = !!datos?.mapa && items.length > 0;

  return (
    <section className="dp dp-seccion" data-primera="seleccion" data-fuente={datos?.fuente} data-estado={datos ? (datos.revisando ? "revisando" : "lista") : fallo ? "error" : "cargando"}>
      {encabezado === "dentro" && <p className="dp-kicker">{PRIMERA_SELECCION.kicker}</p>}
      <h2 className={encabezado === "casa" ? "ca-plano-t" : "dp-h2"} data-primera="titulo">{titulo}</h2>
      <div className="ca-dos" data-con-mapa={conMapa ? "1" : undefined}>
      {conMapa && datos?.mapa && <div className="ca-dos-mapa" data-primera="mapa"><MapaCasa datos={datos.mapa} variante={encabezado === "casa" ? "casa" : "seleccion"} totalNoche={datos.totalNoche ?? null} /></div>}
      <div className="ca-dos-tarjetas">
      {!sinDeptos && <p className="dp-txt" data-primera="bajada">{bajada}</p>}

      {!datos && !fallo && <p className="sel-estado" role="status" aria-live="polite" data-primera="cargando">{PRIMERA_SELECCION.cargando}</p>}
      {fallo && (
        <div data-primera="error">
          <p className="sel-error" role="alert">{PRIMERA_SELECCION.error}</p>
          <button type="button" className="sel-btn sel-btn-chico" onClick={() => { setFallo(false); void leer(); }}>{PRIMERA_SELECCION.reintentar}</button>
        </div>
      )}

      {datos && datos.faltan.length > 0 && (
        <div className="sel-faltan" data-primera="faltan">
          <p className="dp-txt">{PRIMERA_SELECCION.faltan}</p>
          <CamposBusqueda valor={eleccion} campos={datos.faltan} onChange={(_c, v) => setEleccion(v)} ids="primera" />
          <button type="button" className="sel-btn" data-primario="1" onClick={() => void armar()} disabled={!listo || armando} {...botonOcupado(armando)}>{PRIMERA_SELECCION.armar}</button>
        </div>
      )}

      {datos && datos.faltan.length === 0 && (
        <>
          {datos.revisando && <p className="sel-estado" role="status" aria-live="polite" data-primera="revisando">{PRIMERA_SELECCION.revisando}</p>}
          {sinDeptos && <p className="sel-estado" data-primera="ninguno">{PRIMERA_SELECCION.ninguno}</p>}
          {datos.vecinas && items.length > 0 && <p className="sel-estado" data-primera="vecinas">{PRIMERA_SELECCION.vecinas}</p>}
          {/* El informe quedó listo y no se abrió (03-nov-2026): el aviso queda arriba de la lista hasta que la persona lo quite. */}
          {listoSinAbrir && <InformeListoAviso depto={listoSinAbrir.depto} ruta={listoSinAbrir.ruta} id={listoSinAbrir.id} t0={listoSinAbrir.t0} alCerrar={() => setListoSinAbrir(null)} />}
          {items.length > 0 && (
            <div className="sel-lista" data-primera="lista">
              {/* El chip del informe propio (05-nov-2026): /deptos no monta el CSS del chip; en la casa se repite y no estorba. */}
              <ChipVeredictoTokens />
              {visibles.map((it, i) => {
                const neg = (it.flujo ?? 0) < 0;
                const puede = puedeAnalizarPrimero(datos, it);
                // YA LO ANALIZÓ (05-nov-2026, lib/informe-propio.ts): lo que dice SU informe, no la noche (ni su flujo).
                const informe = it.informeId ?? informesAqui[it.avisoId] ?? null;
                const resumen = informe ? datos.resumenes?.[informe] ?? resumenesAqui[informe] : undefined;
                return (
                  <article key={it.avisoId} className="sel-av" data-primera="depto" data-n={i + 1}>
                    <div className="sel-ojo"><PinTarjeta n={i + 1} clase={clasePinDeItem(it)} />{lineaDepto(it)}</div>
                    <div className="sel-precio">UF {miles(it.precioUF)}</div>
                    {informe ? (
                      resumen && <div className="sel-dos" data-primera="informe-propio"><ChipInformePropio resumen={resumen} noche={{ veredicto: it.veredicto, score: it.score }} /></div>
                    ) : (
                    reglaDeLoGuardado(it) === "activo" ? <CeldasRegla it={it as typeof it & { rebajaPct?: number | null; yaNoConviene?: boolean }} cls={{ dos: "sel-dos", k: "sel-k", v: "sel-v", mes: "sel-flujo" }} /> : (
                    <div className="sel-dos">
                      <div>
                        <span className="sel-k">{GUIA.veredicto}</span>
                        <span className="sel-v" data-veredicto={it.veredicto}>{etiquetaVeredicto(it.veredicto, "frase")}{it.score != null ? ` · ${it.score}` : ""}</span>
                      </div>
                      <div>
                        <span className="sel-k">{GUIA.flujo}</span>
                        {it.flujo != null && (
                          <span className={`sel-flujo${neg ? " sel-neg" : ""}`}>
                            {neg ? "−" : "+"}${miles(Math.abs(it.flujo))} <small>{neg ? GUIA.saleDeTuBolsillo : GUIA.teQueda}</small>
                          </span>
                        )}
                      </div>
                    </div>
                    ))}
                    {error?.avisoId === it.avisoId && <p className="sel-error" role="alert">{error.texto}</p>}
                    {informe ? (
                      <p className="sel-ya" data-primera="ya-analizado">
                        <span>{YA_ANALIZADO.texto} ·</span>
                        <EnlaceCarga href={`/analisis/${informe}`}>{YA_ANALIZADO.enlace}</EnlaceCarga>
                      </p>
                    ) : puede && (
                      <button type="button" className="sel-btn" data-primario={i === 0 ? "1" : undefined} onClick={() => { setError(null); setConfirmar({ it, sin: false }); }} disabled={!!generando} {...botonOcupado(generando === it.avisoId)} data-primera="analizar">
                        {generando === it.avisoId ? GUIA.analizando : textoAnalizar(usaRegalo)}
                      </button>
                    )}
                  </article>
                );
              })}
              {faltanPorVer > 0 && <button type="button" className="sel-mas" onClick={() => setVerTodos(true)} data-primera="ver-mas">{PRIMERA_SELECCION.verMas(faltanPorVer)}</button>}
            </div>
          )}
          {/* La puerta a Explorar (02-nov-2026, explorar/puerta-correos.ts): bajo la selección, la línea de los correos. */}
          {items.length > 0 && <LineaPuertaExplorar linea={lineaConvienen(convienenEnSeleccion(items), datos.totalNoche, traeAjustar(items))} consulta={datos.explorar ?? ""} donde={encabezado === "casa" ? "dashboard" : "estas_dentro"} />}
        </>
      )}
      </div>
      </div>

      {confirmar && datos?.combinacion && (
        <AvisoAntesDeAnalizar
          regla={reglaDeLoGuardado(confirmar.it) === "activo" ? { objetivoUF: precioObjetivoUF(confirmar.it.precioUF, (confirmar.it as { rebajaPct?: number | null }).rebajaPct) } : null}
          depto={{ comuna: confirmar.it.comuna, tipologia: confirmar.it.tipologia, m2: confirmar.it.m2, precioUF: confirmar.it.precioUF, condicion: confirmar.it.condicion }}
          combinacion={datos.combinacion}
          finanzas={{ tasa: datos.finanzas.tasa, uf: datos.finanzas.uf, arriendo: datos.finanzas.arriendos[confirmar.it.avisoId] ?? null }}
          uso={confirmar.sin ? { tipo: "sin" } : datos.saldo}
          compras={comprasDeLaTarjeta(confirmar.it)}
          ticketConSaldo={ticketConSaldoDeLaTarjeta(confirmar.it)}
          ticketVence={datos.ticket && datos.cuentaCreadaAt ? cuandoVenceCorto(datos.cuentaCreadaAt) : null}
          rutaCompra="/dashboard"
          analizando={!!confirmar.analizando}
          cambio={{ recalcular: (combo) => recalcularAviso(confirmar.it.avisoId, combo), base: { veredicto: confirmar.it.veredicto, score: confirmar.it.score, flujo: confirmar.it.flujo } }}
          alAnalizar={(eleccion) => void analizar(confirmar.it, eleccion)}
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
