# Tanda 6 · el perfil es un lente, no una jaula (10-dic-2026)

Prueba de Fabrizio en el iPhone, sobre e08c9970, con un perfil de tope cercano a UF 1.600. Rama `claude/recorrido-p1`; nada a master.
Sin gasto de API: el banco y los tiers corren sin modelo, y el servidor de la revisión visual se levantó con `ANTHROPIC_API_KEY` vacía
(las frases escritas las leyeron las reglas, no el lector).

## Las causas de B1 y B2

**B1 · «Limpia (todos) los filtros» recibía la respuesta de Los Leones, y distinta cada vez.**
1. Ninguna regla reconocía «limpia / quita (todos) los filtros». La frase iba al lector, que la leía como «ver el lugar de antes», y
   Franco repetía la oferta de Los Leones.
2. `alternativa()` se saltaba las estaciones ya ofrecidas (`e.alternativasPropuestas`). La segunda vez nombraba otra: Manuel Montt y
   después Salvador en la prueba; Inés de Suárez y después Baquedano en el banco.

Arreglo: regla `QUITAR_FILTROS`, que se revisa antes que el lugar, y comando `limpiar`: la pantalla quita el lugar y los filtros del menú
y vuelve a todo Santiago. Además, la alternativa es fija: la estación más cercana donde le alcanza al menos uno, sin mirar las ya
ofrecidas. Mutaciones en rojo: alternativa que salta las ofrecidas (49/51) y sin limpiar los filtros (47/51).

**B2 · «Muéstrame en metro Moneda» se tomó como el «sí» a «¿Te lo muestro?».**
`lectura.ts` convertía la ficha `acepta` en un `sí` mientras hubiera una pregunta abierta, aunque la frase trajera un lugar o un filtro, y
`siNo` tomaba la oferta. Pasaba con todas las ofertas de sí o no: alternativa, propuesta, alcance y aviso.

Arreglo: con una oferta pendiente, solo una afirmación corta acepta (`esAfirmacionCorta`: cinco palabras o menos, todas de afirmar,
como «sí», «dale», «muéstramelo», «ábrelo» o el botón). Una frase con contenido propio (lugar, filtro, barrio, duda, datos, temas,
«todos», el lente, una comparación) se lee completa y la oferta se descarta: sin botones viejos y sin una segunda respuesta. La
excepción es preguntar por el depto ofrecido («¿por qué ese?», «¿cuál?»), que mantiene la oferta. Mutaciones en rojo: sin descartar la
oferta (33/51) y cualquier sí acepta (51/52, con LF-29).

## Antes y después, por situación (banco)

| Situación | Antes (e08c9970) | Después |
|---|---|---|
| El mapa con un perfil que deja fuera deptos (nueva, 53 casos) | 0/52 en verde de entrada (todos en rojo); LF-30 en rojo | 53/53 |
| El mapa con el perfil completo (MG) | 16 en rojo por `mapa_vacio` (MG-01..15, MG-60) | 45/45 |
| Mapa, a mitad del guion (PC) | PC-01 en rojo por `mapa_vacio` | verde |
| Dentro del depto | 45/55 (los 10 casos nuevos de E2 en rojo) | 55/55 |
| Banco completo | 354 sin los casos nuevos | todo verde, 0 rojos conocidos |

Chequeos generales nuevos: `mapa_vacio` (falla grave si el mapa queda en cero por el perfil sin decir el motivo) y «misma pregunta,
mismo estado, misma respuesta» (los lugares nombrados se comparan entre dos corridas).

## Lo que dice Franco ahora (banco, perfil con tope UF 1.590)

- **Ninguno (Los Leones).** «Cerca de Los Leones convienen 10, pero con tu perfil llegas hasta UF 1.590 y ninguno te alcanza; cerca de
  Inés de Suárez, a unos 2 km, te alcanza 1. ¿Te lo muestro?». Botones «Cambiar mi perfil» y «Ver Inés de Suárez». El mapa: 0 en color
  y 10 en gris.
- **Algunos (La Moneda).** «Cerca de La Moneda convienen 6 y te alcanzan 3. Los otros 3 se ven en gris.».
- **Todos (Santa Lucía).** Los 8 en color, sin grises ni cartel.
- **Limpiar.** «Listo: quité el lugar y los filtros. En todo Santiago convienen 78 y te alcanzan 12.».
- **Ver todos.** Los 78 en color, con «Solo los que me alcanzan» para volver; el perfil sigue guardado.
- **Cambiar mi perfil.** «Hoy tengo: pie UF 380 y renta $1.500.000. ¿Qué cambio?» → «El pie» → el monto → tope nuevo y mapa
  actualizado. «Cambia mi pie a UF 600» → tope UF 2.450.
- **B2.** «Muéstrame en metro moneda» con la oferta pendiente va a La Moneda; «sí» muestra Inés de Suárez.

## La pantalla (láminas 17, 17a y 17b)

- Pines grises: blancos con borde y texto grises y su precio, debajo de los que le alcanzan. Elegido, el borde va en tinta.
- El cartel, con perfil y grises, reemplaza la pastilla:
  - ninguno: «Cerca de X convienen N» / «Con tu perfil llegas hasta UF T y ninguno te alcanza. Se ven en gris.»;
  - algunos: «Te alcanzan M. Los otros K se ven en gris.» y el botón «Solo los que me alcanzan», que esconde los grises y se vuelve
    «Ver también los que no me alcanzan».
- La tarjeta de un gris suma un bloque: «**Con tu perfil no te alcanza.** Pide UF X para partir y tú tienes UF Y.» Si lo que limita es
  la renta: «Cuesta UF X y con tu perfil llegas hasta UF T.». Se puede ver y comparar igual.
- Sin perfil, no hay grises: todo en color, como antes.
- B4: la burbuja ya no corta la frase. Dice la primera frase y, si es larga y trae «; », lo que sigue al punto y coma, más la pregunta
  si cabe: «Cerca de Inés de Suárez, a unos 2 km, te alcanza 1. ¿Te lo muestro?». El motivo lo dice el cartel.
- B3, el teclado del iPhone: con el teclado abierto, la hoja del chat (y la del depto, que comparte su geometría) se coloca en el
  rectángulo visible: arriba donde empieza lo que se ve (más 12 px) y con el alto de lo visible. Es el mismo mecanismo que la hoja de los
  hallazgos (vocabulario.tsx, QA del 28-sep-2026). Antes quedaba fija a 76 px del borde de la página con un relleno abajo; Safari
  desplaza la página al abrir el teclado y la conversación quedaba fuera de la pantalla, con solo el campo a la vista. El hilo sigue
  anclado abajo: lo último de Franco queda sobre el campo.

## D · El depto de Inés de Suárez que no cuadra (solo lectura)

- **El aviso:** `avisos_evaluados` / `scraped_properties` id `0cc10e31-c1ae-4b34-bd69-3fd284c5c216`, título «Departamento, Santiago
  Centro en calle Fray Camilo Henríquez». Lo publica un corredor (`compracorredorasr`) y el enlace lo clasifica en Providencia
  (`…/providencia/…/3498399`). Coordenadas −33,432226, −70,60951.
- **El precio:** 68.000.000 CLP = UF 1.640,65, 1D 1B y 50 m², es decir 32,8 UF/m². La referencia de Providencia es p25 84,4,
  mediana 96,2 y p75 110,7 UF/m² (n = 123), y los 1D de 40 a 60 m² rondan 107,5 UF/m². Este aviso cuesta un tercio de lo normal
  en la comuna.
- **El arriendo:** $738.000 sale de la mediana de 21 arriendos a menos de 1.000 m (15.450 $/m²), y `arriendo_sospechoso` es false. Con
  gastos comunes de $110.000, contribuciones 0 y 25 años supuestos, la evaluación del 02-dic-2026 dio COMPRAR 89, flujo a 20 años
  +$398.536 y a 30 años +$431.394. El arriendo de Providencia es real; el precio es el raro.
- **Lo más probable:** un aviso mal publicado. El título dice Santiago Centro y la calle Fray Camilo Henríquez está en Santiago
  Centro, pero el aviso se publicó como Providencia y con coordenadas de Providencia. O es un precio de otra cosa (un estacionamiento,
  un derecho de llave, una cifra con un error de tipeo). Sin la ficha no se puede saber, y leerla gastaría el cupo.
- **Las defensas que tiene la evaluación:** solo `arriendoSospechoso` (`evaluar-aviso.ts:67-81`), que mira el arriendo contra la zona.
  **No hay un chequeo del precio por m² contra la comuna**: un precio muy por debajo del p25 pasa sin aviso y, como sube el rendimiento,
  sale con el puntaje más alto. Hoy, 60 de los 4.536 COMPRAR tienen un rendimiento bruto sobre 11 %. Es la familia a revisar.
- No se tocó la evaluación nocturna ni `scraped_properties`. Una defensa (marcar `precio_sospechoso` cuando las UF/m² quedan bajo,
  digamos, la mitad del p25 de la comuna, y sacarlo de «convienen» hasta que alguien lo mire) es del motor y queda para que la
  decidas.

## E · Dentro del depto (informe de San Miguel)

**E1 · Diagnóstico de «el cambio de arrendatario» contra «la comisión por arrendarlo» (sin tocar el motor).**
Las dos filas salen de `calcFlujoDesglose` (`src/lib/analysis.ts`):
- `corretajeProrrata = round(arriendo × 0,5 ÷ 24)`: la comisión del corredor por conseguir arrendatario, medio mes de arriendo cada
  2 años.
- `recambio = round(arriendo × 0,5 ÷ 24)`: el comentario del motor dice «Turnover costs (painting, deep clean, minor repairs) ≈ half
  month's rent every 2 years», o sea pintura, limpieza a fondo y arreglos menores cuando cambia el arrendatario.

Son dos gastos distintos por concepto (lo que se le paga al corredor y lo que cuesta dejar el depto listo), no el mismo contado dos
veces. Valen siempre lo mismo porque el motor les pone el mismo supuesto, medio mes cada 2 años a cada uno. Por eso Franco los
explicaba con la misma frase y parecían uno repetido. **Hay un posible solapamiento que te toca decidir:** «arreglos menores» del
recambio y la fila «Mantención» (`provisionMantencionAnio`, la provisión de mantención y reparaciones por la edad) pueden cubrir lo
mismo en parte. No lo cambié: es del motor.

**E2 · La respuesta de los gastos, agrupada.**
«¿Qué gastos tiene al mes?» ahora contesta (ejemplo de una fila del tier):

> Aparte del dividendo, son $T al mes:
> · Contribuciones: $C, las de $X al trimestre.
> · Tiempo vacío: $V. Supongo 18 días al año sin arrendatario: el arriendo que no entra ($a) y los gastos comunes que pagas esos días ($b).
> · Cambiar de arrendatario: $18.750. La comisión del corredor ($9.375) y la pintura y limpieza para el que llega ($9.375); medio mes de arriendo cada 2 años, cada una.
> · Mantención: $3.233, para reparaciones.

El total sigue siendo la suma de las filas de «Tu flujo mensual», y cada grupo dice de qué se compone. Uno solo, en una respuesta:
- «¿Qué es la comisión por arrendarlo?»: qué es (lo que le pagas al corredor), cuánto y de dónde sale (medio mes cada 2 años).
- «¿Qué es el cambio de arrendatario?»: pintura, limpieza y arreglos menores, cuánto, de dónde sale, y que es aparte de la comisión.
- «¿Por qué cuenta días vacío?»: por qué (entre un arrendatario y otro), cuántos días, el arriendo que no entra y los gastos comunes.

Sin los supuestos del motor (Mis deptos sin motor) queda la lista de antes. Casos nuevos DD-07e, DD-08a..c y DD-10d..e, que entraron en
rojo (45/55) y quedaron en verde (55/55). Mutación (volver a la lista plana): FRANCO-DEPTO rojo y banco 50/55.

**E3 · Las sugerencias pegadas al campo.** En la hoja del mapa y en la del depto, 16 px más bajo la última sugerencia y una línea fina
sobre el campo, con 12 px de aire: entre la última sugerencia y el campo quedan unos 40 px; antes, unos 25.

## Revisión visual (local, cuenta de prueba, sin modelo)

Servidor de la rama en local con la llave del modelo vacía, cuenta `qa-t3-sinperfil@refranco.ai` (en `test_accounts`, sin correos),
Playwright a 390 × 844, 360 × 740, 1366 × 768 y 1210 × 615. Capturas en `qa-operador/tanda6/` (sin commitear).

| Estado | Lo que se ve (390 × 844) |
|---|---|
| Ninguno (Tobalaba, tope UF 1.590) | Cartel «Cerca de Tobalaba convienen 30 / Con tu perfil llegas hasta UF 1.590 y ninguno te alcanza. Se ven en gris.» y burbuja entera «Cerca de Baquedano, a 5 estaciones, te alcanzan 4 y rinden parecido. ¿Te los muestro?». En el chat, «Cambiar mi perfil» y «Ver Baquedano». |
| Algunos (Lo Ovalle) | «Cerca de Lo Ovalle convienen 64 / Te alcanzan 13. Los otros 51 se ven en gris.» con «Solo los que me alcanzan»; al tocarlo, «Escondí los otros 51.» y «Ver también los que no me alcanzan». |
| Todos en color («muéstrame todos») | «Todos en color, te alcancen o no. Tu perfil sigue guardado.» con «Solo los que me alcanzan», que vuelve («Listo, vuelvo a tu perfil: …»). |
| Limpiar | «Listo: quité el lugar y los filtros. En todo Santiago convienen 4.290 y te alcanzan 1.133.» |
| Cambiar mi perfil | «Hoy tengo: pie UF 2.500 y renta $1.500.000. ¿Qué cambio?» con «El pie» y «La renta»; «cambia mi pie a UF 380» → «Listo, cambio tu pie a UF 380.» y el tope nuevo. |
| Hoja con el teclado (simulado) | Con lo visible reducido a 470 px, la hoja queda a 12 px del borde y mide 458 px: se ven el último mensaje, las opciones y el campo. |
| Sugerencias (E3) | 39 px entre la última sugerencia y el campo (390 × 844); 30 px en escritorio (1210 × 615). Botón de enviar de 44 px. |
| Escritorio 1210 × 615 y 1366 × 768 | Cartel arriba a la izquierda y hoja de Franco a la derecha, entera, sin barra propia. Sin scroll horizontal en ninguna medida. |

**Tres fallas que encontró la revisión visual, arregladas con su prueba en rojo primero:**
1. La burbuja cortaba «UF 1.590» como si fuera el fin de una frase («590 y ninguno te alcanza…»). Ahora corta solo en un signo seguido de
   espacio (FRANCO-CELULAR §10).
2. Tras «cambia mi pie a…» en un lugar donde hoy no conviene ninguno (San Pablo), decía «convienen 0, pero con tu perfil… ninguno te
   alcanza». Ahora es la zona vacía con su estación cercana: el motivo no es el perfil (caso LF-30; mutación 52/53).
3. Con «todos en color» el cartel no tenía cómo volver; solo el chat. Ahora lleva «Solo los que me alcanzan», que manda la misma opción
   del chat (FRANCO-CELULAR §10, en rojo sin el botón).

**Lo que no quedó verificado:**
- **Los pines sobre el mapa.** En local, Google Maps rechaza el origen (RefererNotAllowedMapError) y se ven las teselas de respaldo sin
  pines. Por eso no vi en pantalla los grises ni la tarjeta de un gris («Con tu perfil no te alcanza…»): están fijados por código y
  pruebas, no por captura. Se ven en el preview.
- **El teclado real del iPhone y Safari de iOS.** El teclado se simuló reduciendo lo visible a 470 px; falta el teléfono real.
- **La hoja del depto (E3) en pantalla.** La página de muestra no tiene un aviso con dueño y responde «No pude responder recién», así que
  no hubo sugerencias que medir. La regla de CSS es la misma que la del mapa y la fija FRANCO-DEPTO.
- Un aviso de React en desarrollo, «two children with the same key», salió 4 veces en una pasada larga y no volvió en dos repeticiones
  de la misma secuencia. No encontré la clave; queda anotado.
- La cuenta de prueba quedó con pie UF 380.

## Gates

- Banco: todo verde, 0 rojos conocidos. Tiers BANCO, FRANCO-BASE (86 guiones), FRANCO-DEPTO, FRANCO-CONVERSA y FRANCO-CELULAR en verde.
- Mutaciones en rojo y restauradas: M1 a M5 (B1, B2, grises, lente), M6 (gastos planos), M7 (la hoja sin el alto de lo visible con el
  teclado), la burbuja con el corte viejo, LF-30 sin la zona vacía y el cartel de «todos» sin botón.
- tsc, lint entero y `typecheck:scripts` limpios.
- El primer QUICK en el árbol limpio salió con 9 fallas duras en siete tiers del mapa (EXPLORAR-PASADA, -TODOS, -NEGOCIAR, -PORTAL,
  -RECORRIDO, PUERTA-E y COMPARAR-MAPA): el cambio de los grises reescribía líneas que esas guardas fijan. Se rehízo sin tocarlas (los
  grises van en los `ids` de la vista de Franco y la capa los marca después; los colores del gris viven en colores-pin). La única regla
  que cambió es la de la burbuja a tres líneas (COMPARAR-MAPA §6), reescrita con acta por B4. QUICK después: 0 fallas duras.
