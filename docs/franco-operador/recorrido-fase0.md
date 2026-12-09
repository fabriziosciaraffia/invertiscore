# El recorrido de la página · FASE 0 (solo análisis, sin código)

09-dic-2026 · sobre la rama `claude/franco-en-el-depto-p1` en `459cc6c2`, contra las reglas de
[`recorrido-de-la-pagina-9dic.md`](recorrido-de-la-pagina-9dic.md) y las láminas 14 a 16b.
Nada de esto está construido ni commiteado: es el plan para que Fabrizio lo apruebe. Sin gasto de API, sin SQL aplicado.

Lo más importante antes de construir (detalle en J):
1. **La lámina 16 contradice la regla del pie.** Dice «el pie de un depto de UF 3.550 es UF 710» (20 %), pero la regla del repo
   cobra pie **más gastos de la compra** (23,88 %, `src/lib/tope/regla.ts`): para UF 3.550 hacen falta UF 848, y con UF 720 el
   tope por pie es ≈ UF 3.010, no UF 3.550. Hay que decidir qué cifra manda.
2. **«Lo que Franco notó» de la lámina 15a («Hay que adaptarlo» / «Listo para arrendar») existe como dato, pero Fabrizio decidió el
   20-nov-2026 que no se muestre** (`estadoArriendo`, `lectura-franco.ts:50`). Mostrarlo pide su OK.
3. **«Precio para ofertar» solo existe de verdad para un depto con orden y listo para ofertar** (`rango.recomendadoUF`). Para un
   depto con solo informe, lo que hay es un techo («hasta UF X sigue conviniendo») o un piso («conviene desde UF X»), que no es lo
   mismo.
4. **Sin cuenta, las cifras del nivel 1 no llegan al navegador** (arriendo, rinde y flujo se borran a propósito). Propongo que
   «+ Comparar» pida la cuenta.
5. **En renta corta no hay evaluación por depto**: dos deptos de la misma zona y dormitorios tienen el mismo ingreso. Propongo
   comparar solo en renta larga.

---

## A · Inventario de la rama frente a las reglas nuevas

La rama tiene **69 commits y 162 archivos** sobre `origin/master` (+10.703 / −287): 109 en `src/`, 42 en `scripts/`, el resto
docs, la migración `20261208_franco_conversaciones_y_turnos.sql` (ya aplicada) y `vercel.json` (cron `franco-vencer`). No se
borró nada.

### Franco dentro del depto (`src/lib/franco-conversa/depto/`)

| Archivo | Qué hacer | Detalle |
|---|---|---|
| `comparar.ts` | **Adapta, y saca mucho** | **Sale**: `hrefElegirEnMapa`, `leerComparar`, `CLAVE_DEPTO`, `TU_DEPTO`/`delDe`, `nombreFrenteA`, `TarjetaCarrusel`/`tarjetaCarrusel` (la tabla del carrusel), `pideMapa`, `pideVerParecidos`, y en `CMP_COPY`: `verEse`, `seguirConEste`, `seguimos`, `quieresVer`, `compararConEste`, `elegirMapa`, `compararConElDe`, `eligiendo`, `esTuDepto`, `pinPropio`, `volverAlDe`, `soloTarjeta`, `sinOtro`, `sinMasParecidos`, `alMapa`, `conElDelMapa`. **Se queda para el nivel 2**: `tarjetaComparacion` (hay que llevarla a 3 columnas y sumar filas), `nombreDe`, `elegirOtro`/`calzanCon`/`porReciente`, `refierePar`/`refiereAlPar`/`pideJuicio`/`nombraOtro`. **Se queda para la lámina 15b**: `PinParecido`, `pideParecidos` y `parecidosDelMapa` (los tres parecidos), sin tabla. `resolverOtro` ya es código muerto. |
| `responder.ts` | **Adapta** | **Sale**: `SOLO_TARJETA`, `SIN_DATOS_MAPA`, `respuestaTarjeta` y la rama `tipo === "publica"` de `decidirEnDepto` y `otroDepto` (comparar con uno del mapa), `hrefMapaDe`, `OPC_SEGUIR` («Seguir con este»), `puertasTarjeta`, `conBotonDelMapa` + `NIEGA_DEPTOS`, y el tema `"mapa"`. **Se queda**: explicar, simular, perfil, Deshacer, la duda, `dosTemas`, la visita, ofertar, y el par entre dos deptos con informe (pasa a Mis deptos). |
| `otro-servidor.ts` | Adapta | `candidatosOtro` deja de sumar los del mapa vistos: solo deptos con informe, también los pagados sin orden. |
| `datos-servidor.ts` | Adapta | `deptosAbiertosDe` suma los informes sin orden. `tarjetaPublicaDe` y `pinFueraDelUniverso` dejan de servir a la barra del informe. |
| `explicar.ts`, `situacion.ts`, `bienvenida.ts` | Adapta | Prometen el carrusel que se va: `parecidosSug` («Compáralo con parecidos»), `pasoParecidos`, `deAfueraAhora`, `BIENVENIDA_COPY.comparar` y la frase del círculo «¿Lo comparo con parecidos?». En el informe la sugerencia pasa a ser la de la lámina 15b («Compáralo con otro»). |
| `depto-abierto.ts` | Adapta | `TarjetaPublica` sale de la barra; se puede reusar para el nivel 1. El campo interno `abierto` se renombra. |
| `simular.ts`, `motor-sim.ts`, `lector-sim.ts`, `prompt-sim.ts`, `rango-arriendo.ts` | **Reutiliza tal cual** | Simular sigue solo en el chat. |
| `dudas-codigo.ts`, `prompt-duda-depto.ts` | Reutiliza | El par queda para Mis deptos. La regla sin «abierto»/«tarjeta» (§23) se queda. |
| `barra-servidor.ts`, `siguiente.ts`, `ofertar.ts`, `verificado.ts`, `nombre-veredicto.ts`, `revision-compra(-servidor).ts`, `vuelta.ts` | Reutiliza | `vuelta.ts` es «¿Seguimos con el de…?», no el modo eligiendo. |
| `memoria/*` | Reutiliza | Salvo `sinRetomar` (`pantalla.ts`), que solo existe para el modo eligiendo: sale. |

### Ruta, mapa y asesoría

| Archivo | Qué hacer | Detalle |
|---|---|---|
| `app/api/asesoria/conversar/route.ts` | Adapta | **Sale**: `b.comparar`/`refMapa`, la rama de parecidos con tabla, `conBotonDelMapa` y `puertasDe`. **Se queda**: `abrirOtro`, botones y par (solo Mis deptos), memoria por lugar, duda, lector de simulación. **Se suma**: el contexto de pantalla (F). |
| `app/api/asesoria/conversacion/route.ts` | Reutiliza | Memoria entre visitas. |
| `app/explorar/explorar-cliente.tsx` | Adapta | **Sale**: el estado `comparar` + `leerComparar`, `dormEleg` y su chip, `comparar?.aviso` en el foco, el pin propio y la prop `comparar` de la tarjeta. **Se queda**: `analizadosStr` (renta corta). **Se suma**: los marcados del nivel 1. |
| `app/explorar/mapa-explorar.tsx`, `explorar.css` | **Saca** | El pin «Tu depto» (`propio`, `data-propio`, `.ex-nota-propio`). |
| `app/explorar/tarjeta-pin.tsx` | Adapta | Sale la prop `comparar` y «Comparar con el de X». Entra «+ Comparar». «Rinde X % al año» se queda. |
| `app/explorar/asesoria/asesoria.tsx` | Adapta | **Sale**: el estado `elegir`, `volverDeElegir`, `OPC_VOLVER_ELEGIR`, el bloque «mientras elige», `VolverElegir` y el `volver` de `CabPlegada`. **Se queda**: `OPC_VOLVER_DEPTO`/`hrefVuelta`. |
| `app/explorar/asesoria/conversacion.tsx` | Adapta | **Sale**: `ELEGIR_COPY`, `ElegirEnMapa`, `conFraseElegir`, `eligiendo`/`deptoEleg`/`conv` en `useConversacion` y `enviar` (incluido el arreglo del toque de `459cc6c2`), y `extra.comparar`. **Se queda**: la memoria por lugar y las tarjetas de simulación y comparación en el hilo. |
| `asesoria.css` | Saca | `.as-volver-elegir`. |
| `tres.tsx`, `abrio.ts`, `hoja-firma.tsx`, `hoja-registro.tsx` | Reutiliza | — |

### La barra en el informe (`src/components/franco/`)

| Archivo | Qué hacer | Detalle |
|---|---|---|
| `BarraDepto.tsx` | Adapta | **Sale**: la lectura de `?comparar=`, el carrusel con tabla, las dos puertas (`fd-puertas`) y «Seguir con este». **Se queda**: el panel, simular y sus tarjetas. La tarjeta de comparación queda solo para Mis deptos. |
| `CarruselComparar.tsx` | **Saca entero** | La 15b es otra pieza: tres deptos con «Ver este depto», sin tabla. |
| `TarjetaComparacion.tsx`, `tarjeta-sim.css` | Adapta | Base de la tabla 15a (a N columnas). |
| `barra-depto.css` | Adapta | Salen `.fd-carrusel`, `.fd-tcar*` y `.fd-puertas`. |
| `BarraDeptoPerezosa.tsx`, `TarjetaSimulacion.tsx`, `RevisionInforme.tsx` | Reutiliza | — |

### Mis deptos y Mi perfil

| Archivo | Qué hacer | Detalle |
|---|---|---|
| `lib/invierte-v2/base-servidor.ts` | Adapta | `leerBase` exige orden y `estado = 'elegido'`. Se suman los informes sin orden (D). |
| `app/invierte/base/page.tsx`, `components/invierte-v2/VistaBase.tsx`, `lib/invierte-v2/base.ts` | Adapta | La página exige acceso y elegidos. Entran la fila «Solo informe», las casillas y «Comparar estos 2». |
| `app/invierte/depto/[avisoId]/page.tsx` | Reutiliza | La página de un depto con orden. La de uno sin orden es su informe. |
| `lib/asesoria/mi-perfil-servidor.ts`, `app/explorar/perfil/*`, `lib/asesoria/mi-perfil.ts` | **Se rehace** | Se conservan `topeConAprobada` y lo ya calculado (E). |
| `lib/invierte-v2/perfil.ts`, `puente-perfil.ts` | Adapta | Para «complementar renta» en Invierte (E3). |
| Los demás de `invierte-v2`, `informe-del-depto-servidor.ts`, `lectura-franco.ts`, `depto-flujo.ts`, `VisorFotos`, `LoQueVeFrancoDepto` | Reutiliza | — |

### Lo que no toca comparar ni el mapa: se reutiliza tal cual

- **G · fotos y revisión al comprar**: `invierte-vigilar`, `api/invierte-v2/foto`, `lo-que-sigue/*`.
- **F · memoria**: `franco-vencer`, `api/analisis/claim`, `auth/callback`, `deptos/alta-servidor`.
- **H · sin enlace a la publicación**: `semanal/*`, `PopupNoDa`, `guia/*`, `dashboard/seleccion-en-casa`, `analisis-pipeline`.
- **Textos de la pasada**: «Rinde X % al año» (`mapa-todos`, `abierto`, `guardados`, `asesoria/copy`).
- **Renta corta en el mapa**: `servidor.ts`, `portal-servidor.ts`.
- **El gasto**: `gasto.mjs`, el contador.

### Las guardas (scripts/eval/golden)

| Tier | Qué hacer |
|---|---|
| `franco-depto-p7.ts` (§22, §23) | §22 se reescribe casi entero (24 chequeos de mapa, eligiendo, parecidos, «Tu depto» y «Volver al de»). §23 se queda. |
| `franco-depto-p4b.ts` (§11), `p6.ts` (§19-§21), `p3.ts` (§8), `p5.ts` (§18) | Salen los chequeos de comparar con el mapa, eligiendo y las dos puertas. §17 (F) y §21 (H) se quedan. |
| `franco-depto-p4.ts` (§9) | El par pasa a Mis deptos, solo con informe. |
| `franco-depto-catch-test.ts`, `franco-depto-rediseno.ts` (§12) | Ajuste leve: guiones y círculo. |
| `franco-depto-sim.ts`, `simulados-depto.ts` (revisar sus 6 guiones de comparar), `franco-base-catch-test.ts` y los golden chicos | Reutiliza. |

Cada guarda que se saca va con su acta (qué regla la derogó), y cada una que se reescribe se verifica en rojo.

---

## B · Comparar nivel 1, en el mapa (láminas 14 y 14a)

**De dónde salen las cifras.** No hay un pedido por depto: al cargar el mapa llega el universo entero de pines
(`/api/explorar` con cuenta, `/api/explorar/abierto` sin cuenta, `portal.ts:228-254`), y la tarjeta del pin lee de ahí
(`tarjeta-pin.tsx`). Para dos o tres deptos basta buscarlos por id en lo que ya está cargado (`porId`).
- **Costo**: cero créditos y **cero lecturas de ficha**. El tope de 30 por hora (`guia/publicacion.ts`) no lo toca nada del
  mapa.
- **El flujo al plazo del perfil**: si el plazo de la persona no es 30, la tarjeta pide `/api/explorar/flujo-plazo` (lee
  `avisos_evaluados`, hasta 40 ids). Los marcados usan ese mismo pedido, así todos van al mismo plazo.
- **«Ver este depto» sí gasta un crédito.** El comparador lo muestra con su nota, como la tarjeta.

| Cifra de la lámina 14a | Campo | Con cuenta | Sin cuenta |
|---|---|---|---|
| Publicado | `precioUF` | sí | sí |
| Tipología · m² | `tipologia`, `m2` | sí | sí |
| Metro | `metroCercano` (local) | sí | sí |
| Arriendo estimado | `arriendo` | sí | **no viaja** (`abierto.ts:56`) |
| Rinde al año | `capRatePct(arriendo, precio)` | sí | no |
| Te sobran / pones al mes | `flujo` o flujo al plazo | sí | no |
| Veredicto · puntaje | `claseDePin` + `score` | sí | el puntaje viaja, pero la tarjeta no lo pinta |
| Foto | **es la vista de la calle** (Street View por coordenadas, `calle.ts`), no la foto del aviso | sí | sí |

Un depto No conviene no trae puntaje, flujo ni arriendo (solo tramos), y un Ajustar trae su «conviene desde UF X»
(`p.neg.p`). Un depto ya analizado mezcla en la tarjeta las cifras de su informe. **En el comparador van siempre las cifras de la
noche, para que las cifras de todos los deptos salgan del mismo cálculo.**

**Sin cuenta.** Sin arriendo, rinde ni flujo, la comparación se reduce a precio y veredicto. **Propuesta: «+ Comparar» pide la
cuenta** (un motivo nuevo `"comparar"` en `MotivoRegistro`, `abierto.ts:69`, con la hoja de registro de siempre). La otra
opción es mostrar las cifras borrosas y ninguna frase, como hoy la tarjeta.

**Dónde vive la selección.** Hoy no hay selección múltiple.
- **Dónde guardarla**: un estado `marcados` en `explorar-cliente.tsx` (máximo 3), copiado en sessionStorage para que sobreviva
  ir al informe y volver con «atrás», el mismo patrón que `volver-al-mapa.ts`.
- **Cómo se ve al marcar**: el pin queda marcado y la persona sigue mirando el mapa. Una franja chica abajo, «Comparar 2», abre
  la vista 14a. Esa franja es el botón principal mientras haya dos o más marcados.
- **Qué no va en la URL de filtros**, porque esa URL viaja al compartir. Si algún día se quiere un enlace de la comparación,
  va con un parámetro aparte (`cmp=`).
- **Qué cambia en la tarjeta**: «+ Comparar» entra en la zona de botones de `tarjeta-pin.tsx`, junto a «Ver este depto» y
  «Invertir con Franco» (lámina 14), y el modo eligiendo sale entero (A).

**La frase de cuál gana, por código** (función pura nueva, por ejemplo `src/lib/explorar/comparar-mapa.ts`):
1. **Por veredicto**: Comprar > Ajustar > No conviene. Si uno solo es Comprar: «Por los números, el de A: es el único que
   conviene al precio publicado.» No se comparan cifras, porque las del No conviene no viajan.
2. **Mismo veredicto**: mandan dos cifras, lo que sobra al mes y lo que rinde. Cuenta como ventaja más de $10.000 al mes o más
   de 0,2 puntos de rinde.
   - **Gana en las dos**: la frase de la lámina: «Por los números, el de Los Leones: te sobran $99.047 al mes contra $5.392, y
     rinde 6,3 % contra 5,4 %.»
   - **Gana cada uno en una**: sin ganador. «El de A deja más al mes ($X contra $Y); el de B rinde más (A % contra B %).»
   - **Ninguna diferencia alcanza**: «Por los números están parejos.» El puntaje desempata, y se dice.
3. **Con tres**: gana el que lidera las dos cifras. Si nadie las lidera, una frase por cifra.

Casos raros de la frase:
- **Flujo negativo**: «te sobran $X contra pones $Y», con las palabras de `TARJETA_COPY`.
- **Distinta tipología** (1D contra 3D): el flujo absoluto engaña. Manda el rinde, y se agrega «son de distinto tamaño».
- **Ajustar contra Comprar**: gana el Comprar, y del Ajustar se dice «conviene desde UF X».
- **Arriendo nulo**: «—» y ninguna frase de rinde.

Abajo, siempre: «Esto es lo que se ve en el mapa. El estado, los riesgos y a qué precio ofertar están en el informe de cada
depto.»

**Renta corta.** No hay evaluación nocturna de renta corta por depto: el ingreso se estima por comuna al pedirlo y se guarda
24 horas (`api/explorar/route.ts:17-21`). El sitio ya advierte que «se estima por zona, no por depto». Dos deptos de la misma
zona y los mismos dormitorios tienen el mismo ingreso, y la comparación se reduce al precio. **Propuesta: «+ Comparar» solo en
renta larga**, y en renta corta no se dibuja.

---

## C · Comparar nivel 2, en Mis deptos (láminas 15, 15a y 15b)

**Qué existe para cada fila de la 15a.** La mejor fuente es `leerBase` (`base-servidor.ts:83-155`): ya trae en lote, sin leer la
ficha ni generar nada, el veredicto, el puntaje, las cifras ajustadas al informe, la lectura de Franco y la oferta abierta.

| Fila | ¿Existe? | Dónde / qué falta |
|---|---|---|
| Precio | sí | El del informe (`input.precio`) o el publicado (`cifras.publicadoUF`). |
| Pie (20 %) | se calcula | Precio × 20 %. El informe trae el pie de la persona (`input.piePct`), que puede no ser 20 %. Propongo el 20 % para todos, que es lo que dice la columna. |
| Arriendo | sí | `metrics.ingresoMensual` o `cifras.arriendoCLP` |
| Rinde al año (cap rate) | sí | `metrics.rentabilidadBruta` o `cifras.capRatePct`, con su ⓘ (regla 3) |
| Te sobran al mes | sí | `metrics.flujoNetoMensual` o `cifras.flujoCLP` |
| Puntaje | sí | `results.score` |
| Lo que Franco notó | **dato sí, mostrarlo no está aprobado** | `estadoArriendo`: `listo` / `arreglos_menores` / `remodelacion` (`lectura-franco.ts:50-59`). Fabrizio decidió el 20-nov-2026 que no se muestra. Si lo aprueba: «Listo para arrendar», «Arreglos menores», «Hay que adaptarlo». Existe también `alerta.nivel` (`grave` / `revisar`). Sin lectura, la fila dice «—». |
| Precio para ofertar | **depende** | Con orden y listo para ofertar: `rango.recomendadoUF` (`rango.ts`, `inv_ofertas`). Sin eso, el informe tiene un techo (Comprar: «hasta UF X sigue conviniendo») o un piso (Ajustar: «conviene desde UF X»), que no son un precio para ofertar. Propongo mostrar el número solo cuando hay rango, y si no, «Al invertir con Franco». |

**Lo que ya existe en la rama.** `tarjetaComparacion(a, b)` (`comparar.ts:75`) trae Precio, Arriendo, Al mes, Rinde al año, Para
partir y Veredicto, en **dos columnas**, con la frase «Al mes, X deja $N más». Le faltan Pie, Puntaje, el estado y el precio
para ofertar, y una tercera columna. Los formatos (`pesosInforme`, `conSignoInforme`, `pctInforme`) se reutilizan.
`datosDelDepto` también sirve, pero es pesado por depto; `leerBase` resuelve todo en un solo pedido.

**Cuidado con la mezcla de fuentes.** Un depto con informe calcula con el pie y el plazo de la persona; uno de Mis deptos sin
informe, con 20 % y 30 años. Para que «te sobran al mes» se pueda comparar, todas las columnas tienen que salir del mismo
supuesto. Propongo el de la tabla: 20 % y el plazo del perfil, o 30 años sin perfil.

**La conclusión sin modelo** (función pura, por ejemplo `concluirNivel2`):
1. **Descartes**: un veredicto peor, o una alerta grave, pierde, y se dice por qué.
2. **Tres cifras en juego**: rinde (más de 0,2 puntos), te sobran al mes (más de $10.000) y pie (menor por más de UF 50).
3. **El estado**, si se aprueba mostrarlo: «listo» suma, «remodelación» resta y agrega «pero hay que adaptarlo antes de
   arrendar».
4. **Gana el de más ventajas.** Si empatan, el de mayor puntaje, y se dice.
5. **La plantilla**: «Conviene más el de A: {en qué gana}. El de B {en qué gana}, pero {su contra}.» Botón: «Seguir con el de
   A».

Dónde se rompe:
- **Lo normal es que nadie gane en todo.** La mayoría resuelve los 2 contra 1.
- **El puntaje puede contradecir las cifras**, porque pondera plusvalía y sobreprecio. Hay que declarar qué manda. Propongo:
  las cifras mandan y el puntaje solo desempata.
- **Todos Buscar otra**: no hay ganador. «Ninguno conviene al precio publicado.»
- **Con tres**: la frase nombra al primero y la contra del segundo.

Si eso no alcanza, antes que el modelo: «Si te importa lo que queda al mes, el de A; si quieres poner menos de entrada y que
rinda más, el de B.» El juicio con modelo que ya existe (`conOtro`) queda solo para «¿cuál me recomiendas?» en el chat.

**Lámina 15b (un solo informe).** «Compáralo con otro» en el chat del informe responde, por código, «Para comparar con detalle
necesitas el informe de otro depto. Estos tres se parecen al tuyo.», con tres parecidos del mapa (`parecidosDelMapa`, que se
queda) y «Ver este depto» en cada uno, con su nota de crédito. **Duda**: con dos o más informes, ¿«Compáralo con otro» lleva a la
comparación de Mis deptos? Lo propongo así.

---

## D · Mis deptos con los dos tipos de depto

**Hoy.** La lista es `/invierte/base` (`leerBase`): solo filas de `inv_deptos` con `estado in ('elegido','opcion')` de una orden
firmada. La página da 404 sin acceso a Invierte con Franco y redirige si no hay orden.

**Datos.**
- **De dónde salen los informes**: los de un aviso del usuario están en `analisis`, con `input_data.origenAviso.avisoId`. Ya hay
  lectores: `informesDeExplorar` (aviso → informe más reciente, `servidor.ts:260`) y `informeDelDepto`.
- **«Pagado» hoy no recorta nada**: todo informe de una cuenta registrada queda `is_premium`. En la práctica, «solo informe» es
  cualquier informe de un aviso de renta larga.
- **Cómo se deduplica**: por `aviso_id`. Si el aviso tiene fila `elegido`, gana la fila con orden, que ya usa las cifras de su
  informe. Una fila `opcion` (recomendada y no elegida) que tiene informe cuenta como «Solo informe».
- **Los informes del wizard sin aviso no entran**: no tienen ficha, fotos, vigilancia ni página de depto. **Duda para Fabrizio.**
- **No se crean filas en `inv_deptos` para los informes.** El trigger de transiciones, el cron `invierte-vigilar` (que manda
  correos a todo `elegido`) y B4 (ofertas) asumen una orden. Los informes se leen de `analisis` y se juntan en la pantalla.
- **Qué hay que relajar**: `leerBase` y la página exigen orden. Hace falta una función que lea sin orden, y abrir la página a
  quien tiene informes aunque no tenga orden.

**Pantalla (lámina 15).**
- **Título**: «Los que tienen informe: con la orden firmada o solo con el informe.»
- **Cada fila**: «Comuna · calle | tipología · UF · Orden firmada · en pausa | veredicto» o «… · Solo informe | Ajustar».
- **A dónde lleva cada fila**: la fila con orden, a su página (`/invierte/depto/[avisoId]`); la fila «Solo informe», a su
  informe (`/analisis/[id]`), porque la página del depto redirige sin `inv_deptos`.
- **Comparar**: casillas y «Comparar estos 2», que abre la 15a dentro de Mis deptos. El «Comparar todas» de hoy
  (`/invierte/opciones`) queda para las opciones de la orden.

**Etapas de un depto sin orden.** No entra en `ETAPAS` (`depto-flujo.ts:16`): es un estado aparte de la pantalla
(«Solo informe»). Su botón:
- **«Invertir con Franco»** (la firma) si `puedeInvertir` lo deja (Comprar, o Ajustar negociable);
- **si no, «Ver el informe»**.
Nunca enlaza a oferta, visita ni página del depto.

**Riesgo concreto: la bandera `enMisDeptos`.** Hoy significa «firmó y lo eligió», y con eso esconde «Invertir con Franco» y muestra
«Ya está en Mis deptos» (`firmar-depto`, `informe.ts:16`, `datos-servidor.ts`, `explorar/page.tsx:218`, `FranjaInvierte`). Si se
redefine como «aparece en Mis deptos», un depto con solo informe **pierde el botón de invertir**. Hay que separar `firmado`
de `enLista`.

---

## E · Mi perfil de inversión (láminas 16, 16a y 16b)

Hoy: `/explorar/perfil` (`page.tsx`, `vista.tsx`), los datos de `miPerfilDe` (`mi-perfil-servidor.ts:61-117`) y los textos de
`MI_PERFIL_COPY`. No tiene chat: «Abrir el chat» lleva a la conversación del mapa, que no lee el perfil (F).

| Bloque | ¿Existe? | Dónde / qué falta |
|---|---|---|
| Tipo de perfil | sí | `tipoPerfil` (`capacidad.ts:318`), columna `tipo_perfil`. **La frase por tipo** («quieres que se pague sola y no quedar apretado») **es texto nuevo**: una por tipo, para aprobar. |
| Te alcanza hasta UF X | sí | `MiPerfil.topeUF` (con preaprobación, `topeConAprobada`). |
| Con tu pie de UF X | dato sí, no expuesto | `pie_uf` / `cap.pieUF`. |
| Dividendo | cálculo sí, no expuesto | `cap.dividendoCLP` al tope. |
| Pondrías al mes | dato sí, no expuesto | `aporte_mensual_clp`. Si es «libre», no hay cifra: la línea no se dibuja. |
| «N deptos que convienen dentro de ese monto» | **hay dos conteos** | La asesoría (`universoDe`, que además filtra por aporte, zonas y arriendo confiable) y el mapa (`nPerfil`). **Tiene que ser el del mapa con `ufMax` = tope**, para que el botón lleve a exactamente esos N. |
| «Ver los deptos que me alcanzan» | parcial | `filtrosPerfilDelChat` / `urlVerEnMapa` (`mi-perfil.ts:56`). El enlace con el tope como filtro es una línea. |
| ✓ Tu ahorro cubre el pie | **se calcula, y choca con la regla** | Ver J1: la regla cobra pie más gastos (23,88 %). |
| ✓ El dividendo cabe | se calcula | `cap.dividendoCLP` / renta. Ojo: `cargaPct` incluye deudas y se mide sobre la renta computable (70 % con boletas), no sobre «lo que recibes». Propongo decir el % sobre lo que recibe y el tope del 25 % sobre la computable, sin mezclarlos. |
| ! Sin preaprobación no puedes ofertar hoy | sí | `MiPerfil.preaprobado`, `puedeOfertar`. |
| Los 3 que mejor calzan | casi | `MiPerfil.deptos` (`tarjetasDelPerfil`) con «Pones $X al mes». Falta la **calle o metro** (hoy comuna · tipología · m²): sale de `nombreDelDepto` o del metro cercano, como en el mapa. «Toca uno para verlo en el mapa» abre su pin (sin gastar crédito). |
| Lo que hoy no te conviene | **no existe** | El universo de la asesoría trae solo los Comprar. Hay que sacarlo de la noche del mapa (`nocheExplorar`), con dos razones por código: «Un depto de UF X: pondrías $Y al mes, más del doble de lo que quieres poner» (cuota contra aporte) y «Un 1D1B en Las Condes: rinde X % al año, menos que tu crédito» (cap rate contra la tasa). |
| Lo que te va a pedir el banco | sí | `documentosBanco`. Falta la frase «No los necesitas todavía: te aviso cuando toque» y la CMF (hoy en afinar). |
| Cómo se calculó | datos sí | Renta, pie, plazo, tasa y dividendo máximo están en `Capacidad`. **«Si la tasa sube un punto, $X más al mes» es un cálculo nuevo**: `cuota(crédito, tasa + 1, plazo) − dividendo` (`regla.ts:56`). «Cambiar mis datos» = `URL_AJUSTAR`. |
| Lo que mejora tu resultado | parcial | «UF 100 más de pie → N deptos más» hay que recontarlo con el tope de `topeConMasPie` (hoy `palanca` usa el siguiente chip de pie, no UF 100). La preaprobación ya está. |
| Afinar | ver abajo | — |

**Afinar: qué falta guardar.**
- **Deudas y cuotas**: ya tienen columna (`otras_cuotas_clp`) y la regla ya las usa (dividendo más cuotas ≤ 40 %, 35 % con
  boletas).
- **Complementar renta**: hoy vive solo dentro de `tope_supuestos.chips` (`renta2` / `tipoRenta2`), y `renta_liquida_clp` guarda
  la suma.
- **Antigüedad laboral**: no existe en ningún lado, y **no cambia el tope** en ninguna regla: solo informa. La lámina lo dice
  así («el banco lo mira con lupa»).

Además, el motor de Invierte (`invierte-v2/perfil.ts` › `creditoPorRenta`, `hastaCuanto`, y `topeConAprobada`) usa una sola renta
con un solo tipo. Si se afina con complemento, Invierte y la asesoría dan topes distintos para la misma persona hasta que
Invierte acepte las dos rentas. Esto va en la tanda de afinar.

**SQL propuesto (no aplicado; lo revisa y lo aplica Claude):** `supabase/migrations/20261213_inv_perfiles_afinar.sql`

```sql
-- ─────────────────────────────────────────────────────────────────────────────
-- MI PERFIL DE INVERSIÓN · «AFINAR MI PERFIL (OPCIONAL)». Lo aplica Claude a pedido de Fabrizio; no lo aplica el agente.
--   · Deudas y cuotas: NO hay columna nueva; sigue siendo otras_cuotas_clp (la usa la regla: carga 40 % / 35 %).
--   · Complementar renta: el monto de quien complementa, su tipo de renta y la relación. renta_liquida_clp SIGUE siendo la renta
--     TOTAL con que se calcula el tope (lo que ya escribe filaPerfil y lee Invierte): renta_complemento_clp es la parte que aporta otro.
--   · Antigüedad laboral: un tramo. No cambia el tope; se guarda para lo que pide el banco y los avisos.
--   · afinado_at: cuándo afinó (distingue un perfil afinado de uno con los valores de los chips).
-- Columnas nuevas, todas nulas: ninguna fila existente cambia. Sin funciones (no hay search_path que fijar). La tabla ya tiene RLS
-- y revoke a anon/authenticated (20261119_invierte_v2_etapa2.sql): las columnas nuevas lo heredan.
-- ─────────────────────────────────────────────────────────────────────────────
alter table public.inv_perfiles
  add column if not exists renta_complemento_clp integer
    constraint inv_perfiles_renta_complemento_check check (renta_complemento_clp is null or (renta_complemento_clp > 0 and renta_complemento_clp <= 100000000)),
  add column if not exists complemento_tipo_renta text
    constraint inv_perfiles_complemento_tipo_check check (complemento_tipo_renta is null or complemento_tipo_renta in ('contrato', 'boletas', 'ambas')),
  add column if not exists complemento_relacion text
    constraint inv_perfiles_complemento_relacion_check check (complemento_relacion is null or complemento_relacion in ('pareja', 'familiar', 'socio', 'otro')),
  add column if not exists antiguedad_laboral text
    constraint inv_perfiles_antiguedad_check check (antiguedad_laboral is null or antiguedad_laboral in ('menos_1', '1_a_2', '2_a_5', 'mas_5')),
  add column if not exists afinado_at timestamptz;

-- Coherencia: sin monto de complemento no hay relación ni tipo.
alter table public.inv_perfiles add constraint inv_perfiles_complemento_coherente
  check (renta_complemento_clp is not null or (complemento_relacion is null and complemento_tipo_renta is null));
```

Decisiones que toma y que hay que confirmar:
- las listas de relación y de tramos de antigüedad;
- que la antigüedad solo informa;
- que `renta_liquida_clp` sigue siendo el total.

Esta migración va en la tanda de afinar, no antes.

---

## F · Qué sabe Franco de lo que la persona mira

**Hoy no le llega nada de la página.** El cuerpo del pedido es `{estado, evento, creditos, franco, depto, comparar, conv}`
(`route.ts:84`). No hay comparaciones, perfil ni pines tocados. El lector solo ve «los 3 numerados» y el depto del informe
(`lector.ts:21`). La ruta del mapa no lee `inv_perfiles`: sin tope en el estado local, cae en «Para decirte cuáles te alcanzan me
faltan tu renta y tu pie» (`decidir.ts:559`), aunque el perfil esté guardado. De ahí sale el error de Mi perfil.

**Por qué «cuál», «ese» y «el otro» caen mal.**

| Frase | Después de una comparación de Franco en el chat | Después de una comparación hecha en la página |
|---|---|---|
| «¿cuál?» | Va al par, pero responde «Ya te los puse lado a lado…» o repite la tabla: **nunca concluye** (`responder.ts:905`). | No lo toma nadie: va al modelo con un solo depto. |
| «¿ese?» | Ninguna regla lo toma: modelo con un depto. | Igual. |
| «el otro» | Par, y «Ya te los puse…». | `elegirOtro`: con dos o más informes, botones «¿Con cuál? Estos son los más recientes.» (lo que viste en el preview). |
| «¿y el más barato?» | Modelo con un depto. | Modelo con un depto. En el mapa, `masBarato` exige «cuál» y no corre con 3 a la vista. |
| «¿cuál rinde más?» | Las dos cifras, **sin decir cuál gana** (`respuestaPar`). | El rinde del depto del informe. |
| «¿cuál me conviene?» | Modelo con los dos. | Botones «¿Con cuál?». |

Efecto lateral: con un par vigente, cualquier «cuál» («¿cuál es el gasto común?») se desvía al par.

**Propuesta: un contexto de pantalla en cada turno.** El cliente manda solo ids y dónde está; las cifras las recalcula el servidor
(el navegador no pone cifras, como ya rige en `responder.ts`):

```ts
type PantallaCliente =
  | { donde: "mapa_cmp"; ids: string[] /* 2-3 avisos, en el orden en que se ven */; foco?: string }
  | { donde: "misdeptos_cmp"; claves: string[] /* "aviso:" | "analisis:" */; foco?: string }
  | { donde: "perfil" };
```

- **Mapa (nivel 1)**: el servidor busca cada id en el universo, con la misma regla de cuenta de la tarjeta.
- **Mis deptos (nivel 2)**: `datosDelDepto` por clave, que verifica que el depto es de quien pregunta.
- **Perfil**: `miPerfilDe` o `inv_perfiles`.

Un módulo puro nuevo resuelve la referencia sin modelo:
- **«ese»** → el foco; **«el otro»** → el que no es el foco;
- **«el 2», «el de Ñuñoa», «el de metro X»** → con `calzanCon`;
- **«el más barato»** → precio; **«rinde más»** → rinde; **«deja más» / «pones menos»** → al mes; **«más grande»** → m²;
- **«cuál conviene», «cuál me recomiendas»** o un «¿cuál?» solo → el criterio de B o C. Un «¿cuál?» solo hereda el último
  criterio dicho.

La respuesta es una plantilla que nombra al ganador con su cifra y la del otro: «De los dos, el más barato es el de Ñuñoa: UF 2.150
contra UF 2.400.». Sin cuenta, en el mapa, solo los criterios visibles. Nunca «no puedo decir nada».

Dónde se engancha:
- **Leer y validar**: `pantallaValida` junto a `eventoValido`.
- **En el mapa**: antes de `clasificar` en `decidir.ts` › `dicho`, más la lectura de `inv_perfiles` para sembrar el tope (así
  Mi perfil deja de pedir renta y pie).
- **En el depto**: un `refPantalla` antes de `refPar` en la ruta, y `ganadorPar` junto a `respuestaPar`.
- **El lector**: «Comparando: 1) … 2) …» y «Perfil: tope UF X».

**Dónde conversa cada pantalla:**
- **Mapa y Mi perfil**: la conversación del mapa, con `pantalla`.
- **Informe y página de un depto**: la conversación del depto (`aviso:<id>`), como hoy.
- **La lista de Mis deptos**: una clave nueva, `misdeptos` (hoy `lugarDeClave` no la acepta), o la del mapa con `pantalla`.
  Propongo la del mapa, porque es la misma persona con su perfil.

---

## G · Vocabulario: lo dicho a la persona con «abierto», «ábrelo», «tarjeta» o «publicación»

Ya hecho en la rama (`1d67709c`): Franco dentro del depto, las plantillas «Tócalo para verlo» y «Toca Ver este depto para verlo», la
nota «1 crédito · lo compras al verlo» y la instrucción del modelo del depto. Lo que queda está todo **en master**, salvo la
primera fila.

**«abierto», «abrir», «ábrelo» referido a un depto**

| Dónde | Hoy | Reemplazo propuesto |
|---|---|---|
| `guia/aviso-analizar.ts:52` (rama) | «Al abrirlo ves sus fotos, cuánto te queda al mes…» | «Con su informe ves sus fotos, cuánto te queda al mes…» |
| `base/plantillas.ts:263` (`proponer_5`) | «Abriste ${ref}: ¿quieres invertir…?» / «Ya abriste ${ref}…» | «Ya tienes el informe de ${ref}: ¿quieres invertir en este con Franco?» |
| `franco-conversa/datos-servidor.ts:110` (instrucción del modelo) | «…dile que lo abra en el mapa para ver sus números» | «…dile que lo toque en el mapa y vea su informe» |
| `franco-conversa/lector.ts:25` (contexto del lector) | «Depto abierto: X.» | «Depto que está mirando: X.» |
| `invierte-v2/base.ts:51, 55, 57` (Mis deptos) | «Abrir este depto» / «Abrir» / «Abrir ${depto}» | «Ver este depto» / «Ver» / «Ver ${depto}» |
| `guia/informe-en-camino.ts:92` | «Abrirlo» (el informe) | «Ver el informe» |
| `explorar/portal.ts:591` | «…se mide al abrir sus detalles.» | «…se mide en su informe.» |
| `email/correo-semanal.ts:58` | «…sin abrir su ficha» (lo hace Franco) | «…sin entrar a su ficha» (duda: no lo hace la persona) |

**«tarjeta» referida a un depto** (la del tope de la persona se queda, como decidiste)

| Dónde | Hoy | Reemplazo propuesto |
|---|---|---|
| `explorar/mapa-todos.ts:156` | «La tarjeta dice desde qué precio.» | «En el mapa ves desde qué precio.» |
| `explorar/portal.ts:426, 433` | «…y su tarjeta te dice a qué precio.» | «…y en el mapa ves a qué precio.» |
| `invierte/invierte.ts:67` | «En la tarjeta del depto queda…» | «En el depto, en el mapa, queda…» (hay que ver dónde se usa) |
| `franco-conversa/datos-servidor.ts:113`, `prompt.ts:119` | «deptos_de_su_tarjeta», «la tarjeta de hasta cuánto puede comprar» | **Se quedan**: es la tarjeta del tope. |
| `invierte-v2/lectura-franco.ts:128` (instrucción) | «tres líneas para la tarjeta del resultado» | Se puede dejar: el modelo no la nombra en lo que escribe. |

**«publicación» / «publicada»** (el reemplazo «el aviso» es propuesta mía: **para decidir**)

| Dónde | Hoy | Reemplazo propuesto |
|---|---|---|
| `base/plantillas.ts:209` | «Ahí leo su publicación completa y te lo confirmo.» | «Ahí leo el aviso completo y te lo confirmo.» |
| `base/prompt-duda.ts:39` (instrucción) | «…al leer la publicación completa.» | «…al leer el aviso completo y ver todas sus fotos.» |
| `guia/copy.ts:98` | «Ver la publicación» | «Ver el aviso» (solo informes antiguos: las compras nuevas no muestran el enlace) |
| `invierte-v2/lectura-franco-ia.ts:92-95`, `lectura-franco.ts:108-167` (instrucción de «Lo que ve Franco») | «fotos de la publicación», «según la publicación» | «del aviso». `sinFuente` ya limpia lo que escribe el modelo. |
| `guia/del-dia.ts:132` | «Publicaciones vigentes y analizadas con tu perfil…» | «Deptos publicados hoy, analizados con tu perfil…» |
| `deptos/respuesta.ts:144, 198` | «…todas las publicaciones…» | «…todos los avisos…» |
| El informe: `ZonaLtr.tsx:639/641`, `cierres-capitulos.ts:81/87/93`, `sensibilidad-hallazgo.ts:200/204/211`, `distancia-veredicto-hallazgo.ts:877`, `como-lo-pagas.ts:284`, `procedencia-extendida.ts:61`, `sobreprecio-hallazgo.ts:69`, `GenericFindingCard.tsx:96` | «N publicaciones de venta…», «…contra publicaciones reales de la zona» | «avisos». **Duda**: es el informe, no Franco. ¿La regla llega hasta ahí? |

«Publicado» (el participio: «el precio publicado», «hoy está publicado en UF…») no lo nombra la regla. Lo dejo igual salvo que
digas otra cosa.

---

## H · Plan en tandas chicas

Cada tanda se prueba de punta a punta en el teléfono antes de la siguiente, con sus guardas en rojo y la revisión visual fija.

| # | Tanda | Por qué en este orden | Se prueba con |
|---|---|---|---|
| 0 | **Sacar** lo que las reglas retiran del informe: el carrusel con tabla, «Elegir otro en el mapa», el modo eligiendo, «Seguir con este», las dos puertas y «Tu depto». La 15b toma su lugar. Más el vocabulario de la rama. | Despeja el informe antes de construir encima, y deja la barra con explicar y simular, que ya funcionan. Las guardas que vigilan lo que sale se retiran con su acta. | R3 (hasta el segundo informe) |
| 1 | **Comparar nivel 1 en el mapa**: «+ Comparar», marcados, la franja «Comparar 2», la vista 14a y la frase por código. Solo renta larga y con cuenta. | No toca Mis deptos ni el motor: lee lo que el mapa ya tiene. Es lo que más se nota en el teléfono. | R1, R6 |
| 2 | **Mis deptos con los dos tipos**: la fila «Solo informe», abrir la página sin orden, y separar `firmado` de `enLista`. | La 15a necesita esta lista. Esta tanda toca Invierte con Franco: va con `gate:invierte-b4`. | R4 (sin comparar) |
| 3 | **Comparar nivel 2**: casillas, «Comparar estos 2», la tabla 15a y la conclusión por código. La 15b, con dos informes, lleva aquí. | Necesita la 2. | R3, R4 |
| 4 | **Franco con el contexto de pantalla**: «cuál», «ese», «el otro», «el más barato» en el nivel 1 y el 2, y la conversación del mapa leyendo el perfil guardado. | Necesita la 1 y la 3 para tener qué mirar. | R2, R3 |
| 5 | **Mi perfil, capas 1 y 3**: láminas 16, 16a y 16b sin afinar, con Franco en la página. | Independiente de comparar. Va después porque depende de las decisiones J1 y J6. | R2, R5 (sin afinar) |
| 6 | **Afinar**: la migración, la página y la conversación («¿actualizo tu perfil?» solo si la persona confirma), y el motor de Invierte con dos rentas. | El único cambio de base de datos: va al final y aparte. | R5 |
| 7 | **El vocabulario de master** (G) que se apruebe. | Toca el informe y los correos, que ya están en producción: tanda propia. | barrido de textos más R1 |

**Seis recorridos completos** (cada tanda corre los que le tocan, a 390 y 360 en el teléfono y a 1366 en el notebook, con la
cuenta de QA):
- **R1 · Nuevo sin cuenta**: entra al mapa → toca un depto → «+ Comparar» → le pide la cuenta → se registra → marca otro → «Comparar
  2» → lee la frase → «Ver este depto» (gasta el regalo) → informe → «Invertir con Franco» → firma.
- **R2 · Con perfil, del perfil a la comparación**: Mi perfil → «Ver los deptos que me alcanzan» → el mapa con su tope → marca tres →
  «Comparar 3» → a Franco: «¿cuál me conviene?», «¿y el otro?», «¿el más barato?» → responde con las cifras a la vista → «Ver este
  depto».
- **R3 · De un informe a dos y a la conclusión**: su único informe → chat «Compáralo con otro» → tres parecidos (15b) → «Ver este
  depto» → segundo informe → Mis deptos con dos «Solo informe» → marca los dos → «Comparar estos 2» → conclusión → «Seguir con el de
  X» → «Invertir con Franco».
- **R4 · Mezcla de orden y solo informe**: Mis deptos con uno firmado y uno solo informe → comparar → «precio para ofertar» → en el
  chat, simula otro pie para uno → **la tabla no cambia** → vuelve a su etapa con el botón de la fila.
- **R5 · Afinar el perfil**: Mi perfil → afinar deudas en la página → el tope baja y dice qué cambió → a Franco: «¿y si complemento
  con mi pareja?» → lo prueba → «¿actualizo tu perfil?» → sí → el perfil, el conteo y «Ver los deptos que me alcanzan» cambian.
- **R6 · Renta corta y bordes** (reescrito tras la decisión 5): el mapa en renta corta → marca dos → «Comparar 2» → la vista lleva la
  línea «El ingreso se estima por zona; la medición fina está en el informe de cada depto.» → vuelve al mapa y cambia a renta larga →
  **la selección se vacía** → marca un Comprar y un Ajustar → la frase dice «conviene desde UF X» → marca uno 1D y uno 3D → la frase
  manda el rinde y dice «son de distinto tamaño».

---

## I · Qué hacemos con la rama

**Recomiendo seguir desde la punta de esta rama, pero en una rama nueva** (`claude/recorrido-p1`, creada desde `459cc6c2`), con la
tanda 0 como primer commit. No recomiendo partir desde master.

| Opción | Costo | Riesgo |
|---|---|---|
| **A · Rama nueva desde la punta de p1** (recomendada) | Bajo. Lo que sirve (simular, memoria F, fotos y revisión G, sin enlace H, «Rinde», renta corta en el mapa, los arreglos de Invierte y los textos) ya está probado con sus guardas en verde. La tanda 0 saca lo que sobra en un par de commits con acta. p1 queda tal cual, como referencia. | El merge a master sale más grande, pero el documento de merge ya lista cada commit y lo que cambia fuera del modo lista, y se le suma la tanda 0. |
| B · Rama nueva desde master, trayendo lo que sirve | Alto. Hay que elegir commit por commit entre 69, y varios mezclan lo que se queda con lo que se va (`fa0fbfb9`, `69c9dc69`, `aaf77c19`). Es reconstruir más que copiar. | Perder arreglos chicos que vinieron de revisiones visuales y de los gates (una docena de `fix(...)`), y volver a pasar todas las revisiones. |
| C · Mergear p1 a master primero y construir encima | Medio. | Sube a producción, aunque sea detrás del modo lista, lo que la regla ya retiró, y lo que cambia fuera del modo lista (H, «Rinde», el visor, renta corta). Pide tu OK por esos commits igual. |

Con la A, lo que no se mueve:
- **Nada a master** hasta que apruebes el merge.
- **La migración `20261208`**: ya aplicada, sirve igual.
- **El documento de merge** se actualiza en cada tanda.

---

## J · Dudas y riesgos antes de construir

> **Decisiones de Fabrizio (09-dic-2026, fase 0 aprobada).** Plan de ocho tandas, seis recorridos y la opción A (rama nueva
> `claude/recorrido-p1` desde `459cc6c2`). Sobre cada punto:
> 1. **Manda la regla** (pie más gastos de la compra). La lámina 16 ya dice «Tu ahorro cubre el pie y los gastos de la compra».
> 2. **«Lo que Franco notó» no va como fila** en la 15a: el estado para arrendar sigue interno. La conclusión no lo usa; una alerta
>    grave sí descarta.
> 3. **Precio para ofertar**: el número solo con orden y rango; si no, «Al invertir con Franco».
> 4. **Sin cuenta**, «+ Comparar» pide la cuenta.
> 5. **Renta corta SÍ se compara en el mapa** (no la propuesta): el precio cambia, y con él lo que rinde y el veredicto. Debajo va
>    «El ingreso se estima por zona; la medición fina está en el informe de cada depto.» Nunca renta corta contra renta larga: al
>    cambiar de modalidad la selección se vacía, y en Mis deptos se compara solo entre informes de la misma modalidad. R6 reescrito.
> 6. El número de Mi perfil es **el del mapa**.
> 7. Los informes hechos a mano sin aviso **no entran** a Mis deptos por ahora.
> 8. Con dos o más informes, «Compáralo con otro» lleva a **la comparación de Mis deptos con ese depto marcado**.
> 9. La foto de la 14a es la vista de la calle, con su rótulo. De acuerdo.
> 10-12. De acuerdo: separar `firmado` de `enLista`; mismas condiciones en todas las columnas (20 % y el plazo del perfil, o 30
>    años); mandan las cifras y el puntaje desempata.
> 13. Complementar renta en Invierte se resuelve **dentro de la tanda 6**.
> 14. **«Publicación» dentro del informe se queda**: va con el rediseño del informe. La tanda 7 se limita a Franco, el mapa y los
>    correos.
> Las frases por tipo de perfil y las listas de la migración de Afinar se proponen en sus tandas (5 y 6); las aprueba Fabrizio.


1. **La regla del pie (lámina 16).** «El pie de un depto de UF 3.550 es UF 710» usa el 20 %. La regla del repo, decidida el 30-nov,
   suma los gastos de la compra (23,88 %): UF 848, y con UF 720 de ahorro el tope por pie es ≈ UF 3.010. O la lámina dice «el pie y
   los gastos son UF 848», o la regla cambia. Afecta también el tope que muestra la página.
2. **«Lo que Franco notó» (15a)** muestra `estadoArriendo`, que el 20-nov se decidió no mostrar. Pide tu OK, y las tres
   etiquetas.
3. **«Precio para ofertar» (15a)** solo existe con orden y rango. Propuesta: el número solo cuando hay rango; si no, «Al invertir
   con Franco». No usar el techo del informe, que significa otra cosa.
4. **Sin cuenta en el nivel 1** las cifras no viajan. Propuesta: «+ Comparar» pide la cuenta.
5. **Renta corta**: sin evaluación por depto. Propuesta: comparar solo en renta larga.
6. **El número de Mi perfil** («312 deptos») tiene que ser el mismo que muestra el mapa al tocar «Ver los deptos que me alcanzan».
   Hoy hay dos conteos distintos. Propuesta: el del mapa.
7. **Informes del wizard sin aviso**: no entran a Mis deptos (no tienen ficha ni página). ¿De acuerdo?
8. **Con dos o más informes, «Compáralo con otro» en el informe**: propuesta, llevar a la comparación de Mis deptos con ese depto
   marcado.
9. **La foto de la lámina 14a** es la vista de la calle, no la foto del aviso. Su rótulo dice «Vista de la calle».
10. **`enMisDeptos`** hay que partirla en `firmado` y `enLista`, o un depto con solo informe pierde «Invertir con Franco».
11. **Mezcla de supuestos en el nivel 2**: todas las columnas con el mismo pie y plazo, o la tabla compara peras con manzanas.
12. **Qué manda en la conclusión**: propuesta, las cifras mandan y el puntaje desempata. Si el puntaje mandara, la frase y la columna
    Puntaje pueden contradecirse.
13. **Complementar renta en Invierte**: hasta la tanda 6, Invierte calcula con una sola renta. Si alguien afina con complemento,
    la asesoría y la firma darían topes distintos.
14. **«Publicación» en el informe** (zona y hallazgos): ¿la regla llega hasta ahí, o solo a Franco y al mapa?
15. **Abogado** (no frena): Franco concluye cuál de dos conviene, y pide deudas. Lo anota la regla.
