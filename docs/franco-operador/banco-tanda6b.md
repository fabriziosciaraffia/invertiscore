# Banco · tanda 6b (11-dic-2026)

Rama `claude/recorrido-p1`. Nada en master.

## 1 · B2, la causa con la lectura real

Antes de cada «Muestrame en metro moneda» de la prueba en Chrome, Franco había ofrecido Pedro de Valdivia y la oferta quedó pendiente.
El lector (Haiku) recibe en su contexto «Franco le ofreció buscar en …», y **copia ese lugar a la ficha**. La corrida pagada lo mostró
con el lector real, con la oferta de Inés de Suárez pendiente:

| Caso | Frase | Lectura real |
|---|---|---|
| LF-31 | «Muéstrame en metro moneda» | pide_ver · lugar «Metro Moneda» |
| LF-32 | «Muestrame en metro moneda» (sin tilde) | pide_ver · lugar **«Inés de Suárez»** (el de la oferta) |
| LF-33 | «muéstrame en metro moneda» | pide_ver · lugar «Metro Moneda» |

`clasificacionDeFicha` le creía al lugar de la ficha por sobre las reglas, así que Franco contestaba con el lugar ofrecido. No fue el
verbo ni «moneda» sin «La»: fue el lugar de la ficha, que no estaba en la frase.

**Arreglo** (`base/lectura.ts`): el lugar de la ficha manda solo si la frase lo nombra (`nombraLugar`, palabras de 3 letras o más del
nombre, sin «metro», «de», «la», «san»…). Si no lo nombra, mandan las reglas (aquí, «moneda» → La Moneda); y si es el de la oferta o
el que ya mira, se descarta. La regla de la tanda 6 no cambia: solo una afirmación corta acepta.

- Antes: «Cerca de Pedro de Valdivia convienen 38 y te alcanzan 2…»
- Después (servidor local, cuenta de prueba, oferta de Baquedano pendiente): «Cerca de La Moneda convienen 477 y te alcanzan 107. Los
  otros 370 se ven en gris.»

Con la lectura real guardada, revertir el arreglo deja LF-32 en rojo grave.

## 2 · La corrida pagada

Una sola corrida, «banco-tanda6b», hecha con el contador (tope de la corrida US$ 2, tope diario 6):
`con-gasto.ts --solo-lente`. Lee las situaciones «perfil que deja fuera deptos» y «oferta pendiente» completas, con todos los casos en
todos sus estados (70 lecturas) y con lo último que dijo Franco, como la ruta.

- **Gasto: US$ 0,008.**
- 68 lecturas buenas y 2 cortadas por tiempo (LF-07 y LF-36 en «leones»; la ruta sigue con las reglas).
- 70 de 70 casos pasan con la lectura real.
- Las lecturas quedan en `scripts/eval/banco/situaciones/perfil-lente-lecturas.ts` y cada caso corre con ellas (mandan sobre la lectura
  simulada, `lee`).

## 3 · «Todos en color» vale solo donde se pidió

Cambiar de lugar o limpiar los filtros vuelve al lente del perfil. «Sin mi perfil, en Ñuñoa» va a Ñuñoa sin el lente. Casos LF-37 a
LF-40.

## 4 · El típico es el de los que le alcanzan

Si la respuesta habla de los que le alcanzan, el típico es el de esos (con 3 o más); si no hay, no se dice. Ejemplo con tope UF 1.590:
«Cerca de La Moneda te alcanzan 107 de los que convienen. El depto típico cuesta UF 1.490» (antes salía el de los que convienen, UF
1.890). Casos LF-41 a LF-43; FRANCO-BASE §14 suma el chequeo «el típico nunca pasa del tope».

## 5 · Las sugerencias con el veredicto

`preguntaPorQue`: «¿Por qué dice comprar / ajustar / buscar otro?», como la etiqueta de la pantalla en minúsculas. Lo usan el saludo,
las sugerencias de las respuestas, la pregunta de la bienvenida y el recuerdo de la conversación. El banco marca como palabra interna
un veredicto en mayúsculas dentro de una sugerencia o un botón.

## Verificado

- Banco gratis: 91/91, 72/72, 46/46, 45/45, 66/66 y 55/55, cero graves. Tiers BANCO, FRANCO-BASE, FRANCO-DEPTO, FRANCO-CONVERSA y
  FRANCO-CELULAR en verde.
- Mutaciones, todas en rojo: el lugar de la ficha, cambiar de lugar sin quitar «todos», «sin mi perfil, en X», el típico, la línea
  repetida y la sugerencia con el valor guardado.
- Servidor local (llave del modelo vacía), con la cuenta de prueba, en 390×844, 360×740 y 1366×768: el recorrido completo, sin scroll
  horizontal y sin errores de consola salvo el de Google Maps en local.

## No verificado

- El teclado real del celular.
- La barra del depto en el navegador: la página de muestra no la dibuja (depende del interruptor por dispositivo) y la cuenta de prueba
  no tiene informes. El punto 5 se verificó con el código real y el banco.
- Lo que Franco **dice** en sus respuestas sigue con el veredicto guardado («Dice AJUSTA SUPUESTOS», `dudas-codigo.ts`). El punto 5
  pedía las sugerencias; ese texto queda para que lo decida Fabrizio.
- Interpreté «rótulo interno» como el valor guardado del veredicto, no como la etiquetita «EXPLICAR» del botón.
