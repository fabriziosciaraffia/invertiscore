# Paso 6 — ajustes de la primera parte y segunda parte (16-dic-2026)

Rama `claude/recorrido-p1`. Commits nuevos, sobre `830c1cf5`:

| Commit | Qué |
|---|---|
| `3df9c213` feat(textos) | Puntos 1 a 4: «fotos» una vez, «Rinde al año (bruto)», «Menos pones al mes» y el monto de cada fila con su rótulo |
| `27047b66` test(paso6) | Las guardas de los ajustes, reescritas con su acta, y TC-01 en el banco |
| `6329569a` feat(diseño) | Segunda parte: el botón principal en negro y la letra en Inter |
| `fe84ebcf` test(vocabulario) | VOCABULARIO §9 a §11 y las ocho guardas de la segunda parte |
| `d2673e00` feat(diseño) | La guía de /aprende también deja la serifa (la encontró la revisión visual) |
| `ab868ea8` test(vocabulario) | §11 vigila también esa guía |
| docs | Este reporte, los dos documentos del paso 6 y las capturas |

## Primera parte — ajustes de texto

1. **«¿Ver este depto?»** dice: «Al abrirlo ves sus fotos, cuánto te queda al mes, cuánto rinde y **lo que revisamos en su publicación**.» La hoja de registro dice lo mismo (`aviso-analizar.ts`, `abierto.ts`).
2. **«Rinde al año (bruto)»** sale de la constante única `RINDE_BRUTO` en la barra, «¿Cómo se calcula?», la tarjeta del pin, la vista sin cuenta, Comparar, los guardados, la comparación del chat y la tabla de zonas. La cifra va sola: «5,8 %».
   - **La tarjeta a 360 no cabe del todo, y no achiqué la letra.** El rótulo se lee entero, pero pasa unos 4 px el margen interno de la celda y queda pegado al borde derecho (captura `tarjeta-pin-360x740.png`; a 390 cabe con aire). Propongo dejar que el rótulo baje a dos líneas, como su vecino «Te sobran al mes / a 20 años», sin tocar el tamaño de la letra. La otra salida es bajarla de 11 a 10,5 px. Lo decides tú.
   - **No cambiaron**: el «Rinde» de la tarjeta de simulación del chat (`simular.ts`) y el texto de los parecidos, «Rinde X al año». No estaban en tu lista; si quieres, los paso también.
3. **Ordenar**: «Mayor flujo» pasa a «Menos pones al mes».
4. **El monto del mes, con su rótulo**: «Te sobran al mes +$87.000» o «Pones al mes $45.000», en su propia línea y sin el «·» colgando. Cambian la lista del mapa, el enlace compartido (la hoja y el caído) y la línea de los guardados. Lo arma una función, `flujoConRotulo`. Busqué otras filas con el monto suelto y no encontré más.
5. **TC-01 en el banco.** Siembra una cuenta con el tope en cero y corre el turno de verdad. Resultado: «mi pie es UF 100» → la tarjeta dice «Con tu perfil de hoy no te alcanza para un crédito.» y no aparece «UF 0».
   - **Algo que no arreglé:** la segunda burbuja dice «Mueve el mapa a la zona que quieras y te digo cuántos te alcanzan ahí.». Con el tope en cero, eso promete algo que no va a pasar. Lo dejo anotado para que lo decidas.
6. Los dos documentos están en `docs/franco-operador/`: `paso6-parte1-reporte.md` y `paso6-parte2-lectura.md`.

## Segunda parte — el botón negro

**Pasan a negro** (fondo tinta, letra del color de la tarjeta):

- el asistente, `.wz-cta`, también en «Informe en camino»;
- la plausibilidad;
- Invierte con Franco: `.inv-principal` en sus pantallas y «Subir» de Tus documentos;
- la bienvenida del inicio y la selección semanal;
- /about y /aprende;
- el error global;
- el cierre del compartir (`SharedConversionCTA`: el campo rojo pasa a tinta);
- el llamado del enlace compartido del mapa (`.ex-cta-triada`, sin degradado);
- «Ver este depto».

**Siguen en rojo**, y son los únicos:

- «Aprovechar · 3 por $14.990»: la plausibilidad recibe `ctaOferta` y solo ese caso (sin saldo, con ticket) usa `.wz-cta-oferta`;
- el ticket del pack;
- el regalo de /deptos;
- la oferta de la casa.

**Las dos reglas escritas, reescritas con su acta**: la nota de la cuarta cifra en `invierte-v2/cifras.ts` y el bloque de `.wz-cta` en `wizard-v4.css`.

**No se tocaron**, por tu decisión: el informe y su portada (NextAnalysisCTA, ErrorInforme, `.doc-btn`, `.pjx-btn`), los correos (`botonRojo`) y la landing. Tampoco el **hover rojo de `hero-entrada.css`**: lo comparten la landing, el asistente y `/i/`, así que cambiarlo cambia la landing. Si quieres que el asistente quede sin ese hover, lo separo.

### ¿Quedan dos botones principales?

La medición contó, en cada pantalla, los botones con fondo negro.

- **El header con sesión** tiene «Mapa» en negro, y sin sesión «Analizar». Es el header global y no lo toqué. En las pantallas que también tienen un botón principal negro (el inicio, /perfil, /comparar, /about, /aprende, /comunas, /pricing) se ven dos negros: el del header y el de la página. Propongo dejar el header como está, porque es navegación y vive arriba, separado de la página. Si prefieres, «Mapa» puede pasar a borde.
- **El inicio y la selección semanal** muestran «Ver este depto · usa tu regalo» en cada tarjeta. Es la misma acción repetida por depto, como en una lista, y la dejé así.
- **El inicio todavía tiene un botón con degradado: «Ver los 4.224 de Santiago en el mapa»** (`.ca-boton-triada`, también en la selección y en la primera selección). No estaba en mi lista de 16 y no lo cambié. Si lo paso a negro, el inicio tendría ese botón y los «Ver este depto» compitiendo. Propongo dejarlo con degradado, porque es navegación de marca y no la acción principal, o pasarlo a borde. Lo decides tú.
- **Invierte**: en HojaInvierte, `inv-principal` e `inv-principal-tinta` nunca aparecen juntos, y en las 19 pantallas medidas hay un solo negro principal. En el perfil se cuentan cuatro, pero son chips elegidos y no botones.

## Segunda parte — la letra

- `--font-body` vale lo mismo que `--font-ui` (Inter), y el pie diferido usa la reserva ajustada de Inter. IBM Plex sigue declarada en `fuentes.css`, pero nadie la pide, así que ya no se baja.
- Dejan la serifa (Source Serif → Inter):
  - lo que pediste: /deptos (título, número grande y título de la banda), la bienvenida del inicio, /semanal y la guía (`.guia-titulo`), y la «i» de «¿Cómo se calcula?»;
  - para que «la única serifa sea la marca», también: /comunas y cada comuna, /metodologia, /pricing, /cuenta, /comparar, /faq, /about, /aprende (incluida su guía larga), /contact, /privacy, /terms, la 404, el error global, la tarjeta de la invitación, el cierre del compartir y la tarjeta del ticket.
- **El informe también cambia de letra.** El cuerpo de `/demo` y de los informes lee `--font-body`, así que pasó de IBM Plex a Inter. Esto ya lo decía la propuesta. Los títulos del informe y su portada siguen en serifa. Si prefieres que el cuerpo del informe se quede con Plex hasta su rediseño, se fija en una línea con su clase.
- **Sigue habiendo serifa en**: la marca; el informe y su portada (/demo); la comparativa compartida (`/share/comparativa/…`), que dibuja las piezas del informe AMBAS (HeroComparativa y su pirámide), que no toqué; y la página de prueba `/dev/lo-que-sigue`.
- **Sigue habiendo letra monoespaciada** en el tagline del pie («Real estate en su estado más franco»), los rótulos de /faq, /aprende y /terms, el contador de /perfil y la etiqueta de /comparar. La monoespaciada era el encargo aparte de CLAUDE.md y no la toqué.

## Las guardas reescritas, una por una

Todas llevan «⚠ ACTA 16-dic-2026 (…)».

**Primera parte**

| Guarda | Qué fijaba | Qué fija ahora |
|---|---|---|
| FRANCO-DEPTO p6 | el texto del pop-up con «fotos» dos veces | el de Fabrizio |
| NO-DA-PUBLICACIÓN | ídem | ídem |
| PUERTA-B-DASHBOARD | ídem | ídem |
| PUERTA-B-MOCKUPS | ídem | ídem |
| PUERTA-E | la hoja de registro | ídem |
| EXPLORAR-PORTAL | «Rinde», «Mayor flujo», la tabla | «Rinde al año (bruto) 5,8 %», «Menos pones al mes», la tabla |
| EXPLORAR-TODOS | la explicación, la franja, la tarjeta, la leyenda | con `RINDE_BRUTO` y la cifra sola |
| EXPLORAR-PASADA | la explicación | ídem |
| COMPARAR-MAPA | las filas de zonas | con `RINDE_BRUTO` |
| FRANCO-DEPTO p7 | `TARJETA_COPY` | ídem |
| FRANCO-BASE §31 | la tabla de zonas | ídem |
| banco (correr, zonas, perfil-lente) | `f.dato === "Rinde"` y las filas | «Rinde al año (bruto)» |

**Segunda parte**

| Guarda | Qué fijaba | Qué fija ahora |
|---|---|---|
| WIZARD-INTERIOR §11 | `.wz-cta` rojo; `.wz-cta` en la lista de reglas rojas | `.wz-cta` en tinta; la única regla roja de botón es `.wz-cta-oferta` |
| CARGA | el principal de la plausibilidad con `className="wz-cta wz-cta-modal"` | la clase elegida con `ctaOferta` |
| DASHBOARD-VACÍO §3 | un solo rojo, en el botón de la bienvenida | cero rojos; el botón en tinta |
| COLAS-CHICAS §1 | `--font-body` = IBM Plex | `--font-body` = Inter |
| LANDING-RENDIMIENTO §8 | el pie diferido con la reserva de Plex | con la reserva de Inter |
| COMUNAS-DISEÑO §1 | títulos en serifa | títulos en Inter, sin `--font-heading` |
| PLANES §4 | serifa solo en el título | ninguna serifa; el título en Inter |
| PUERTA-B §8 | serifa en el título, el número y la banda de /deptos | ninguna serifa; el número de 44 px en Inter |
| VOCABULARIO §9 | (nueva) | los cuatro ajustes de texto |
| VOCABULARIO §10 | (nueva) | los botones en negro, el rojo atado a «Aprovechar» y las cuatro ofertas en rojo, sin la frase «el rojo es el botón principal» en `cifras.ts` ni «el único rojo» en `wizard-v4.css` |
| VOCABULARIO §11 | (nueva) | `--font-body` = `--font-ui`, el pie con la reserva de Inter, sin serifa en 20 archivos de la app y la «i» en Inter |

## Pruebas en rojo

Hay 65 mutaciones y todas dan rojo. Cada una se corre y el archivo se restaura byte a byte.

- **De esta ronda:**
  - A1 a A7: textos;
  - A5: el tope en cero en el banco;
  - B: 12, una por botón, más «el regalo pierde el rojo»;
  - C: 10, para la letra base, el pie, /deptos, /comunas, /pricing, la guía, la bienvenida, la «i», /terms y la guía de /aprende.
- **Las 25 de la primera parte del paso 6**, que siguen en rojo.

Un hallazgo al hacerlo: la primera versión de la guarda de la «i» quedaba verde al mutarla, porque leía la regla oculta y no la que se dibuja. La reescribí para que revise las dos.

## Revisión visual fija

Medidas: 360 × 740, 390 × 844, 1366 × 650, 1280 × 610, 1210 × 615 y 1920 × 1080, con `next dev` del worktree.

- **Pantallas:**
  - el inicio, /cuenta, /perfil, /comparar, el compartir de la comparativa y el enlace compartido del mapa;
  - /faq, /about, /aprende, /contact, /privacy, /terms, /metodologia, /demo y /semanal (redirige al inicio, donde vive la selección);
  - /comunas y /comunas/nunoa, /deptos con y sin sesión, /pricing, el asistente y la 404;
  - el pop-up «¿Ver este depto?» con y sin saldo y el inicio vacío;
  - las 19 de Invierte (las de muestra en `/dev/invierte-v2`) y tres reales con qa-invierte: /invierte, /invierte/partimos y /invierte/documentos;
  - el pie, en todas.
- **Cuentas:** qa-puertac y qa-invierte, con las cookies rechazadas y Meta, PostHog y Sentry bloqueados.
- **Capturas a 360:** `docs/franco-operador/capturas-paso6/parte2/`.

Resultados:

- **Sin scroll horizontal** en ninguna pantalla ni medida.
- **Ningún rojo fuera de las ofertas** en ninguna pantalla ni medida. El único rojo medido es «Aprovechar · 3 por $14.990».
- **El pie** sale en Inter en todas.
- **El botón principal se ve sin bajar** en todas menos una: Invierte, «Tu depto» en etapa listo, a 360. Ahí «Ver la oferta que recomienda Franco» queda bajo el pliegue, pero se ve la tarjeta «Haz tu oferta» y queda claro que hay que bajar. Ya era así antes: solo cambió el color.
- **Consola:** los errores son de los datos de muestra y no de estos cambios. Las fotos y las lecturas de `/dev/invierte-v2` dan 404 porque los avisos no existen, `/api/explorar/calle` y `/codigo` dan 400 en `/dev/popups`, y Google Maps se niega con la llave local (`RefererNotAllowedMapError`). A 390, el asistente avisó una vez del MIME de una hoja de estilos del servidor de desarrollo mientras compilaba.

**Lo que no pude ver:**

- **La medida 1280 sufrió un corte de red del equipo** a mitad de la corrida (DNS caído, «network IO suspended»). Repetí /demo, /aprende y las tres pantallas reales de Invierte en esa medida. Lo demás de 1280 quedó medido antes del corte.
- **El teclado real del celular** no se emula; falta tu teléfono.
- **Las pantallas reales de Invierte que leen la publicación** (/invierte/opciones, el depto y la oferta reales) no las abrí con la cuenta de QA, porque gastan lecturas del carril. Las cubren las 19 de muestra.
- **El chat de Franco** no lo abrí, porque llama al modelo. La tarjeta del tope en cero la cubre TC-01.
- **El enlace de la comparativa compartida**: lo armé con las dos filas del ejemplo (`/demo`).

## Gates

Corren en un árbol limpio sobre el commit que se sube (el de este reporte): tsc, typecheck:scripts, `next lint` entero, `npm run build`, el QUICK con su marca, `gate:invierte-b4` y el banco `--gate`. Los resultados van en el mensaje de cierre, porque escribirlos acá cambiaría el commit que midieron. Sobre `fe84ebcf` (la rama sin la guía de /aprende ni este reporte) salieron todos en 0.

## SQL

No hizo falta ninguna consulta que escriba. Solo leí la base con el cliente de servicio: un aviso que conviene, para el enlace compartido de prueba, y las cuentas de QA.

## Para CLAUDE.md (no lo toqué)

La «Regla del rojo» de CLAUDE.md y la skill `franco-design-system` todavía dicen «el rojo es la acción principal». Propongo reescribir esa línea así: «el botón principal es negro; el rojo queda para las ofertas de compra, BUSCAR OTRA, los montos negativos y los errores de formulario». Va a master, así que espera tu OK.
