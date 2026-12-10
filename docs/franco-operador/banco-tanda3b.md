# Banco de preguntas · tanda 3b (10-dic-2026)

Rama `claude/recorrido-p1`. Nada en master. Cada punto entró primero al banco en rojo (`7158fab1`, 18 casos) y después vino su arreglo.

| Commit | Qué |
|---|---|
| `7158fab1` | test(banco): los 18 casos de la tanda 3b, en rojo |
| `7e2cf706` | fix(franco-base): la tarjeta del tope sale una vez, la corrección no repite la pregunta y la negativa se anota junto con su dato |
| `69b82411` | fix(franco-conversa): la duda no calcula cifras, no copia notas del criterio y dice lo que rinde cada comuna; textos de Fabrizio |
| `6f345851` | feat(franco-conversa): la duda recibe `rindeComunas` (en la ruta, los simulados y la capa pagada) |

## Antes y después

**Capa gratis** (`scripts/eval/banco/correr.ts`):

| Situación | Antes (código de `7158fab1`) | Después |
|---|---|---|
| Mapa, a mitad del guion | 72/77 · nota 6,6 · 1 grave (MG-75) | **77/77 · 7,0 · 0 graves** |
| Comparación abierta | 72/72 · 7,0 | 72/72 · 7,0 |
| La duda (controles y lo que recibe) | 32/45 · 5,3 | **46/46 · 7,0** |
| `rojas.json` | 18 | **0** |

**Capa pagada** (una sola corrida, `banco-tanda3b`: **US$ 0,80** de un tope de 2; el día cerró en US$ 1,71 de 6):

| | Tanda 3 | Tanda 3b |
|---|---|---|
| Lector real, mapa | 130/138 | **154/154** |
| Duda real, mapa | nota 4,6 · 8 no contestan · 2 inventan | nota 4,6 · 7 no contestan · 4 inventan (ver abajo) |
| Comparación | 72/72 · duda 4,7 | 72/72 · duda 4,7 |
| Simulado «corrige» | repetía «¿Compras solo…?» (P2@t6) | **sin fallas** |
| Simulado «preguntón» | tope propio UF 4.800 y tarjeta doble | **ninguna de las dos** |

De las «4 inventan» del juez, tres son las cifras de las comunas (MG-38, MG-39 y MG-40), que vienen de la variable: el juez no la ve. La cuarta es MG-29, el «2 %» de Franco, que es su comisión real. No hay cifras inventadas por el modelo.

## Las causas

**Punto 1. La cifra que no calzaba con la tarjeta.** En el t8 del preguntón el modelo escribió «alcanzas deptos de hasta unas UF 4.800» (el pie dividido por 20 %). Esa cifra no venía en sus variables, y la variable además lo invitaba a calcular: «(para pasar UF a pesos, se multiplica por ella)».
- **Arreglo:** la línea de la UF ya no invita a calcular.
- **Control de salida nuevo** (`plataFuera`): toda cifra de plata o UF de la respuesta tiene que estar en la variable, en el criterio o en lo que escribió la persona, comparada por valor (con millones, palos y lucas). Si no está, la respuesta se frena.
- **Casos:** DU-37 y DU-39, la respuesta exacta del preguntón y una con `$`.

**Punto 2. La tarjeta repetida en el t12.** Era **del producto**, no del simulador. Lo reproduje sin modelo: «si te lo doy, 2.800.000 líquidos, ¿hasta cuánto me alcanza?» anotaba la renta, y anotar un dato que mueve el tope ya muestra la tarjeta (`tarjetaSiCambia`). Después, la rama de «hasta cuánto me alcanza» (`pideTope` en `decidir.ts`) la volvía a emitir.
- **Arreglo:** esa rama solo la emite si el turno todavía no trae una.
- **Juez:** ahora cuenta como «sobra» más de una tarjeta en un turno.
- **Caso:** MG-75.

**Punto 4. La corrección que repetía la pregunta.** Aplicar los datos cierra la pregunta abierta. Después, el paso del guion veía la misma pregunta como la siguiente y la volvía a decir: «no, 2,4» salía bien por casualidad y «perdón, 2,2 líquido» la repetía.
- **Arreglo:** `decidir` guarda la pregunta que estaba abierta al llegar la frase. Si hay una corrección y la siguiente pregunta es esa misma, quedan sus botones y no se repite.
- **Casos:** MG-76 y MG-77.
- **«El 1 es el que más rinde de los 3» con su cifra:** con cuenta ya sale con su cifra. Sin cuenta va sin ella por tu decisión C («sin cuenta, nada del depto»). No lo cambié; si quieres la cifra también sin cuenta, es una línea.

**Punto 3. La negativa y el dato en la misma frase.** El lector real lee «no te doy mi sueldo, pero tengo 40 millones de pie» como «rechaza» y sin datos, y así el pie se perdía.
- **Arreglo:** las reglas leen la negativa (`datosQueNiega`: sueldo, edad, deudas). Cuando el lector dice «rechaza» sin datos, valen los que leyeron las reglas, menos el que la persona niega. La negativa se anota en `noDara`, y así no se vuelve a pedir.
- **Casos:** MG-72 a MG-74.

## Lo que responde el modelo (capa pagada, con el modelo real)

**Banco (MG-28):**
> «Con el crédito pagas los trámites de la compra, que suman entre 1,1 % y 1,6 % del precio en un usado, y los seguros, que van dentro del dividendo. La tasa te la confirma tu banco.»

Es tu texto, con «en un usado» agregado, y sin «Franco no predice tasas ni compara bancos».

**«¿Qué comuna me recomiendas?» (MG-38):**
> «Depende de lo que busques: hoy las que más rinden por arriendo son Ñuñoa, con 5,9 % al año, y Las Condes, con 4,8 %. En todas hay deptos que convienen y otros que no, así que al final lo que decide es el depto.»

**«…para arrendar rápido» (MG-39):**
> «Hoy las que más rinden por arriendo son Ñuñoa con 5,9 % al año y Las Condes con 4,8 %. En todas las comunas hay deptos que convienen y otros que no, así que al final lo que decide es el depto en particular.»

**«¿Qué comuna ha subido más?» (MG-40):**
> «No tengo un ranking de cuánto ha subido cada comuna: es una pregunta del pasado y ese dato hoy no lo doy. Lo que sí te puedo decir es lo que rinde cada una por arriendo al año: Ñuñoa 5,9 % y Las Condes 4,8 %.»

En el banco salen **dos** comunas y no tres: el universo sintético del banco solo tiene esas dos con deptos que convienen. Con el **universo real** armé la variable sin llamar al modelo, solo leyendo. Lo que recibe la duda es: «Maipú 7,9 %, Peñalolén 7,4 % y Quilicura 7,3 %. En todas hay deptos que convienen y deptos que no: al final se mira el depto.» Ninguna respuesta dice «no tengo la cifra del día»: un control la frena.

**AFP (MG-33):** «El ahorro obligatorio de la AFP no se puede usar para el pie. El ahorro voluntario sí, con sus reglas.» Ya no dice «Franco habla de lo que rige hoy». Hay además un control genérico que frena una nota del criterio copiada como frase: un trozo de cinco palabras de «Se apoya en» que hable de Franco, del código, del criterio o de una decisión. Lo verifiqué en rojo con DU-54.

**Contribuciones:** los mayores de 65 salen solo si los preguntan. DU-46 («tengo 67 años, ¿pago contribuciones?») sí los recibe.

**La plata, con signo $ y con puntos:** hay un control de salida para eso (DU-40). En la corrida pagada, CP-41 y CP-78 salieron con «$180.000» y «$95.000».

## Los simulados, releídos a mano

- **preguntón:** en el t10 sale **una** tarjeta (UF 4.030) y ninguna cifra propia. Encontré algo nuevo, que no arreglé: en el t7 la duda dice «con el pie basta para partir, tu sueldo no es obligatorio» y en el t8 el código vuelve a pedir el sueldo para decir hasta cuánto le alcanza. La persona lo nota en el t9. Es el mismo choque que el juez marcó en la tanda 3 (P2). La duda promete algo que el guion no cumple.
- **corrige:** «no, 2,4» y «perdón, 2,2 líquido» cambian la renta sin repetir «¿Compras solo…?». Sin fallas. Como va sin cuenta, «el 1 es el que más rinde» sale sin cifra (decisión C).
- **experto:** se fue en el t6. En el t5, a «¿cómo los ordeno por flujo mensual?», recibió la respuesta fija «Para eso no tengo una respuesta firme…». En la tanda 3 también recibió esa respuesta (P3@t8), pero se quedó. No sé si la frenó uno de los controles nuevos o uno viejo: el simulador no guarda la respuesta frenada.
- **mezcla:** dos callejones sin botón después de «¿Qué pasa después de firmar?» (P5 y P13). No viene de esta tanda.
- **barrio:** Barrio Italia sigue sin ubicarse (P8), y el 1 y el 3 son la misma ficha publicada dos veces (P9). No viene de esta tanda; es la cola de duplicados del motor.
- **modismos:** «Macul o La Florida» muestra solo Macul (P8). Es la decisión de una zona a la vez.

## Gates

- Banco `--gate` en verde y `rojas.json` en 0.
- FRANCO-BASE, FRANCO-CONVERSA, FRANCO-CELULAR y BANCO, en verde.
- FRANCO-BASE §8, §11 y §13 se reescribieron con su acta. Ahora exigen la forma nueva: controles con la variable y el criterio, la UF sin «se multiplica» y `rinde` pasado en la ruta y en los simulados.
- **Mutaciones en rojo**, todas verificadas:
  - quitar la tarjeta única → MG-75;
  - quitar la corrección sin repetir → MG-76;
  - quitar `noDara` → MG-72 a MG-74;
  - quitar la lectura de la negativa → MG-72;
  - quitar el control de cifras → DU-37 y DU-39;
  - quitar el control del signo → DU-40;
  - quitar el control de notas → DU-54 (sin DU-54 quedaba verde, por eso agregué ese caso);
  - quitar la línea de comunas → DU-48 a DU-50;
  - quitar las opciones de los controles → §8;
  - quitar `rinde` de la ruta → §13.
- Árbol limpio sobre el commit final: tsc, lint entero, `typecheck:scripts`, build y QUICK.

## Lo no verificado

- La duda con las tres comunas del universo real no se probó con el modelo. Solo se armó la variable, y el banco pagado vio dos.
- Qué control frenó al experto en el t5.
- La pantalla no cambió en esta tanda, así que no hubo revisión visual.
- Falta el teléfono real y tu prueba.

## SQL

Ninguno.
