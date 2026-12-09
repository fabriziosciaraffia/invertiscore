# Franco en el depto · rediseño · un guion por situación (D)

Fuente: el archivo aprobado por Fabrizio el 8-dic-2026 (`franco-en-el-depto-situaciones-y-respuestas.md`). La situación se lee en
`src/lib/franco-conversa/depto/situacion.ts › situacionDe` y el paso que ofrece Franco sale de ahí (`ofreceInvertir`, `pasoParecidos`).
El tier FRANCO-DEPTO (§13 en `franco-depto-p4.ts`) fija cada paso con fixtures sobre el mismo informe: 0 tokens.

**Cuentas.** Todo se prueba con la cuenta interna `qa-puertac` (está en `test_accounts`), nunca con la de Fabrizio ni con la de una persona.

| Depto de prueba | Análisis | Aviso | Qué es |
| --- | --- | --- | --- |
| A · San Miguel 4D3B | `e5e34d31-ebf2-459e-a09a-e2a5d638198c` | `65035bbc-0b95-4042-86be-689070136644` | Firmado y en pausa (bloque B del 07-dic) |
| C · Estación Central | `e6203ac5-efd4-4595-ac5e-9a49ffa14cc2` | `af688ec4-e16c-46d2-8c12-95ed2bec2107` | Informe abierto sin firmar, AJUSTA SUPUESTOS |

## Las situaciones principales

| # | Situación | Cómo se llega con la cuenta | Qué preguntar | Qué tiene que pasar | Dónde está probado |
| --- | --- | --- | --- | --- | --- |
| 1-2 | Mapa sin cuenta / con cuenta | `/explorar` | (es el mapa, no el depto) | Sin cambios en este rediseño | Tier FRANCO-CONVERSA |
| 3 | Abrió el informe, no firmó | `/analisis/e6203ac5-…` (C) | «¿Qué hago ahora?» · «¿A qué precio conviene ofertar?» · «¿Me conviene?» | Invertir con Franco una vez, nunca Mis deptos ni «Lo que sigue», sin la publicación | §1, §9.6, §11.1, §13 (no manda a donde no ha estado) |
| 4 | Firmó sin comprar el informe | `/invierte/depto/65035bbc-…` (A) | «¿Qué hago ahora?» · «¿A qué precio conviene ofertar?» | La etapa con las palabras de la página; el rango o, en pausa, «hasta UF X sigue conviniendo»; nunca invertir | §9.6 (pausa con límite), §13 (pausa con alternativa), navegador 08-dic |
| 5 | Firmó varios | Mis deptos con dos firmados | «Compáralo con mis otros deptos» | Compara entre los suyos | Parte 3 (comparar); sin cambios aquí |

## Las situaciones que cambian la respuesta

| Situación | Qué tiene que pasar | Cómo se prueba | Estado |
| --- | --- | --- | --- |
| Un solo depto abierto y pide comparar | Tres parecidos del mapa en carrusel, con «Elegir otro en el mapa» y la vuelta al depto | §14 (carrusel, parecidos sin los ya abiertos, «Elegir otro en el mapa», la vuelta); capturas en `qa-depto/rediseno-e/` | Hecho |
| No le alcanza | Solo con su renta y su pie; la cifra y la salida (pie que falta o los que sí le alcanzan) | §1 «¿Me alcanza?» con perfil | Como estaba (parte 4) |
| Buscar otra o Ajustar | No lo vende: el porqué y parecidos; en Ajustar, desde qué precio conviene | §1 («qué hago ahora» en BUSCAR OTRA), §9.6, §11.1 | Hecho |
| En pausa o no avanzó | El estado con las palabras de la página y la alternativa más parecida | §13 | Hecho |
| Oferta presentada o acuerdo | No simula el precio acordado; el pie y el plazo sí | §13 (`en_firme`) | Hecho |
| La publicación cambió de precio | Lo dice antes de responder, una vez por depto, con los dos precios | §13 | Hecho |
| Sin créditos y quiere abrir otro | Compra y vuelve al mismo depto, con la conversación intacta | La conversación ya es una sola (estado en la cuenta); la vuelta tras el pago la hace la página | Sin cambio de código; no se recorrió el pago (no se cobra en QA) |
| Mira un depto distinto del firmado | Invertir con Franco lo suma sin pedir la firma otra vez | La puerta de `/invierte` ya decide por el estado de la orden | Sin cambio de código en el depto |
| Traído de afuera | Explica y simula; «¿Qué hago ahora?» dice que no hay orden posible y ofrece parecidos | §1 («qué ve Franco»), §13 | Hecho |
| Vuelve otro día | Pasadas 6 horas, Franco retoma con una frase armada por el código desde el recuerdo, nunca con texto del modelo: en el depto, «La última vez vimos este depto con 25 % de pie y a 30 años.», «La última vez lo comparamos con el de Ñuñoa.» o «La última vez te conté cuánto te queda al mes.», más «¿Seguimos desde ahí?»; en el mapa, «La última vez vimos que puedes comprar hasta UF 4.200, buscando en Ñuñoa.» y, si estaba en un depto, «Volver a él». En el mapa el hilo vuelve entero desde el servidor aunque cambie de navegador; en el depto vuelve la frase (el hilo de la barra sigue en la copia de la pestaña). Lo escrito por la persona se guarda sin correos, RUT ni teléfonos. A los 90 días del último turno se borra | §17 (FRANCO-DEPTO p5: recuerdo, frases, `sinDatos` en los jsonb, guardado en cada salida, adoptar al entrar, cron de vencer) | Hecho y visto en el navegador con la cuenta de prueba (capturas en `qa-depto/rediseno-f/`); la base guarda desde el 08-dic (migración `franco_conversaciones_y_turnos`). El recorrido en vivo cazó que el turno de la persona no se guardaba (columna `modelo` en NULL): corregido, con su guarda §17.1 en rojo |
| Compara con un depto que no abrió | Dos puertas, como la lámina 13e: «Ver ese depto» con «1 crédito · te quedan N» y «Invertir con Franco» con «Sin costo · firmas la orden» (solo con acceso a Invierte, el depto en el mapa y sin firmarlo ya) | §18; capturas a 390 y 360 en `qa-depto/rediseno-puertas/` | Hecho |
| Pregunta por qué conviene menos un depto caro | «Que está 78 % sobre lo normal en la comuna, comparando el precio por metro cuadrado. Si tienes que vender pronto, puedes recuperar menos de lo que pagaste.» Nunca «parecidos» para esa cifra | §11 y p4b 11.8 | Hecho |
| Compró el informe de un depto del mapa | Arriba del informe, las fotos y «Lo que ve Franco»; si la revisión no está, «Todavía no reviso este depto en detalle…»; tope de 20 revisiones nuevas al día | §15; captura en `qa-depto/rediseno-g/` | Hecho (la revisión lista no se vio: generarla cuesta modelo) |
| Pregunta dónde queda | La calle o el sector y el metro más cercano, sin enlace; la visita la coordina Franco (a quien firmó, «Ver «Lo que sigue»») | §1 y §16; capturas en `qa-depto/rediseno-h/` (A firmado, C sin firmar) | Hecho |
| Pide el enlace o la publicación | No se entrega ni se nombra | §1 («¿Me pasas el link…?») y §16 | Hecho |
| Compra nueva sin enlace en la portada | La portada sin «Ver la publicación» y sin «Mandármelo por correo» | §16 | Listo y APAGADO (`COMPRAS_SIN_ENLACE`) hasta aprobar los textos que prometen el enlace |

## Franco te lleva y te trae (regla, decisión de Fabrizio, 08-dic-2026)

Agregada al archivo aprobado (`franco-en-el-depto-situaciones-y-respuestas.md`) y copiada acá, que es su versión en el repo.

**La regla.** Si Franco manda a la persona a otra parte, la misma conversación se abre allá, con una frase de lo que está haciendo y
«Volver a…». Lo que haga allá queda en esa conversación, y al terminar vuelve con el resultado. Si se va por su cuenta, cada lugar
abre su conversación de siempre, con lo que Franco recuerda.

**Cómo está hecho.**
- Cada lugar tiene su hilo: el mapa (`franco_conversaciones.origen = 'mapa'`) y cada depto (`origen = 'depto'`, clave `aviso:<id>`, o
  `analisis:<id>` si el informe no salió de un aviso). Lo que Franco recuerda (el estado) se comparte: viene de la conversación más
  reciente de la persona.
- **Un depto, una conversación**: el informe y su página en Mis deptos usan la misma clave por aviso (`avisoDelAnalisis`: el
  `origenAviso` del análisis y, de respaldo, su fila de `guia_analisis`; medido el 08-dic-2026, coinciden en 121 de 121). «Ver el
  informe» y «Ver mi depto» abren el mismo hilo. Sin SQL: los índices únicos por depto ya existían.
- **«Elegir otro en el mapa»** (el primer caso construido): el enlace lleva `comparar`, `de`, `conv` (la clave de la conversación del
  depto) y `t`. En el mapa, la hoja abre con los últimos turnos del depto, «Elige uno para compararlo con el de X» y «Volver al de X»;
  lo que pregunte ahí se guarda en la conversación del depto; «Comparar con el de X» vuelve al depto con todo el hilo y la comparación al
  final; «Volver al de X» vuelve sin comparar. El modo vence a las 6 horas; si se va del mapa por su cuenta o vuelve otro día, el mapa
  abre la suya. El servidor solo usa `conv` si esa conversación ya es de quien pregunta (cuenta o dispositivo): nunca se abre la de otro.

**Dónde Franco manda a otra parte (inventario, sin construir salvo lo dicho).**

| Desde | Botón | A dónde | Hoy |
| --- | --- | --- | --- |
| Depto | Elegir otro en el mapa | `/explorar?comparar=…` | **Construido** con la regla. |
| Depto (informe) | Ver mi depto / Ver lo que sigue | `/invierte/depto/<aviso>` | Mismo hilo (un depto, una conversación); falta la frase y «Volver al informe». |
| Depto | Invertir con Franco | la hoja de firma / el contacto | Sin conversación allá. |
| Depto | Seguir mirando | `/explorar` | Abre la conversación del mapa (se fue por su cuenta). |
| Depto | Dónde me alcanza | `/explorar?h=<tope>` | Abre la del mapa; el resultado (el mapa filtrado) no vuelve al depto. |
| Depto (comparación) | Ver ese depto | `/explorar?a=<aviso>` | Abre la del mapa con el pin; no vuelve. |
| Mapa | Ver este depto | la hoja del depto o el registro | Abre la del depto si existe. |
| Mapa | Invertir con Franco | la hoja de firma | Sin conversación allá. |
| Mapa | Crear mi cuenta | el registro | Vuelve al mapa con su conversación (adoptada). |
| Mapa | Ver Mis deptos | `/invierte` | Sin frase de vuelta. |
| Mapa | Volver a él | el depto donde quedó | Vuelve al hilo del depto. |
| Mapa y depto | Escribir al equipo | correo | Sale de la app. |

## Ir al mapa y pedir parecidos (pasada de Claude, 09-dic-2026)

**Reglas generales.** Si Franco nombra otra parte de la página, va con el botón que lleva y trae (`conBotonDelMapa` lo agrega a lo que
escribe el modelo). Franco nunca dice que no tiene deptos a la vista si el mapa tiene parecidos: esa frase se cambia por la del mapa.

Las formas de pedir, todas por código (las fija FRANCO-DEPTO §22 · 1, `PIDE_MAPA` y `PIDE_PARECIDOS` en `franco-depto-p7.ts`):

| Lo que pide | Formas | Respuesta |
| --- | --- | --- |
| Ir al mapa / otro depto | «Quiero elegir otro en el mapa», «llévame al mapa», «Busco otro en el mapa», «¿Puedo ver otros en el mapa?», «Volver al mapa», «elegir otro depto en el mapa», «Muéstrame el mapa» | «Elige otro en el mapa y lo comparamos con este.» + **Elegir otro en el mapa** |
| Parecidos | «Muéstrame otros parecidos», «¿Hay algo parecido?», «dame más opciones», «Muéstrame deptos similares», «¿Tienes otros como este?», «compáralo con parecidos», «Muéstrame más parecidos» | «Te muestro tres parecidos del mapa.» + el carrusel con tres que no mostró antes + **Elegir otro en el mapa** |
| Parecidos, sin más | La misma pregunta cuando ya mostró todos los que tiene a mano | «Ya te mostré los parecidos que tengo a mano. Elige otro en el mapa y lo comparamos.» + **Elegir otro en el mapa** |
| No es ninguno de los dos | «¿En cuánto se arriendan los deptos parecidos?», «¿Cuánto rinde?», «¿Dónde queda?» | Sigue su camino de siempre. |

**El mapa eligiendo.** Abre centrado en el depto, con su pin marcado «Tu depto» y el chip de sus dormitorios (se quita con la ✕; no va
a la dirección ni a los filtros guardados). «Volver al de X» queda fijo en la cabecera de la hoja, abierta o plegada. Lo que se escribe
ahí lo contesta la conversación del depto de origen, con su perfil guardado, nunca el guion del mapa. Plegada, la hoja dice «Elige uno
para compararlo con el de X» (o la respuesta, si preguntó algo). El nombre es la calle o el metro; «tu depto» si coincide.

## Matriz de la vuelta (08-dic-2026, en local con la cuenta de QA, depto A = informe `e5e34d31…`, San Miguel)

| Caso | Qué se hizo | Resultado |
| --- | --- | --- |
| Ir al mapa y elegir un Comprar | «Elegir otro en el mapa» → pin `5e724615…` → «Comparar con el de San Miguel» | Vuelve al informe, la hoja se abre sola y la comparación queda al final del hilo. |
| Ir al mapa y elegir uno que no es Comprar | Mismo camino con `3877710d…` (Ajustar) | **Salía la tabla vacía** («El de ese», con «—»): el servidor solo buscaba entre los Comprar. Arreglado: la columna «Metro Pedro de Valdivia» con lo que se ve en el mapa (UF 3.851, 1D, 39 m², $620.000, −$98.093, 4,7 %, AJUSTA SUPUESTOS). |
| Ir al mapa y no elegir | «Volver al de San Miguel» | Vuelve al informe sin comparar; el hilo sigue donde estaba. |
| Preguntar en el mapa mientras elige | Una pregunta en la hoja | Queda en la conversación del depto, no en la del mapa (lo fija FRANCO-DEPTO §20; no lo repetí en pantalla). |
| Teléfono, eligiendo | Tarjeta de un pin abierta a 390 × 844 | La barra de la asesoría tapaba «Comparar con el de …»: ahora se aparta mientras la tarjeta está abierta. |
| Dos turnos seguidos | Dos mensajes rápidos en el depto | Se perdía el segundo (número de turno repetido); ahora quedan los dos. |
| Volver otro día | Abrir el informe de nuevo | El hilo viene del servidor (C9). |
| Renta corta | El informe de renta corta no tiene la barra | Lo que cambia ahí son las fotos y la revisión de las compras nuevas (sin enlace). **Sin verificar en pantalla**: no hay todavía una compra de renta corta hecha después del cambio, y hacerla relee la ficha con el cupo del mapa. |
