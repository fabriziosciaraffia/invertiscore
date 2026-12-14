# Regla de Comprar — tanda 4 (14-dic-2026): Franco en el mapa y «De tu plata» en vivo

Lugares 4, 6, 8, 9 y 10 de `regla-comprar-diseno.md` §D, con las decisiones de Fabrizio del 14-dic sobre la FASE 0. **Todo detrás del
interruptor**: sin la fila `config.regla_comprar`, como hoy, Franco dice lo mismo que dice hoy (lo prueban el tier y el banco). El lugar
5 (Franco dentro del depto) pasa a la tanda 7, por decisión de Fabrizio: la ruta dentro del depto sigue con `ctxConversacion(admin)`, sin
la regla.

## Qué dice Franco con la regla

- **«¿Por qué conviene / no conviene…?»** (`comparar-mapa-charla.ts › porQueRegla`):
  - Comprar: «conviene al precio publicado porque deja ganancia aunque el depto suba poco de valor: X % al año si sube solo 1 %».
  - Ajustar o No conviene: «para convenir, el depto tendría que subir G % al año, y en esta comuna lo esperable es Y %», más
    «Conviene desde UF X» si la rebaja es de 15 % o menos, o «Ni con 15 % menos llega.» si es mayor.
  - Si G e Y empatan a un decimal, se dicen con dos.
- **«¿Cuál me conviene?»**: gana el nivel y, entre dos del mismo nivel, «con el que pones menos al mes». Nunca la nota.
- **«Muéstrame las ganancias»**: la tabla «Si el depto sube de valor», con las filas sube 1 %, sube 3 % y sube 5 %, y las columnas Del
  depto y De tu plata. Debajo, una línea:
  - con perfil: «Con tu pie de P % a N años, pones $X al mes.»;
  - sin perfil: «Sin perfil, con pie 20 % a 30 años, pones $X al mes.».
- **Sus 3** (`decidir.ts`): «es con el que pones menos al mes de los 3», «es otro de los que convienen». No usa «te pide» ni el puntaje.
- **La tarjeta del hilo**: «Rinde al año (bruto)», «Pones al mes» o «Te sobran al mes», sin signo, y el veredicto sin puntaje.
- **Tema «¿cómo se calcula si un depto conviene?»**: un texto nuevo, `plantillas.ts › tema_conviene_regla`. **Falta el visto bueno de
  Fabrizio**:
  > «Que un depto convenga quiere decir que deja ganancia aunque suba poco de valor: si sube solo lo que se espera en su comuna, gana al
  > año más que la tasa del crédito y medio punto. No depende de tu pie ni de tu plazo.»

## De dónde sale el «esperable» de la comuna (el Y %)

- Es `avisos_evaluados.g_pesimista`, igual a 1 % + `freno_pct` de `sii_freno_comuna`.
- Esa tabla tiene **41 comunas**. Viene del SII, con ventas reales hasta el **30-oct-2026**, y se calculó el **02-dic-2026**.
- **Sin dato de la comuna** (hoy solo Padre Hurtado), Franco no dice «lo esperable», sino: «Franco supone 1 % al año, porque no tiene
  ventas reales de esta comuna».

## «De tu plata» en vivo (decisión 1)

- **Una sola función**: `regla-activo.ts › plataYFlujo` hace la corrida con pie y plazo y devuelve la TIR con g 1, 3 y 5 %, y lo que se
  pone al mes. La usan dos:
  - el cron, por `tirPlataPropia`, que la envuelve;
  - la tabla, por `vivo-servidor.ts › gananciasVivo`.
  
  El informe de la tanda 7 llama a `gananciasVivo`, así que la cifra no cambia después.
- **Pie y plazo**: el pie sale del financiamiento del perfil (80, 85 o 90 % → pie de 20, 15 o 10 %) y el plazo, de `plazo_anios`.
  - Solo cuenta un plazo que el mapa usa (30, 25, 20 o 15).
  - Sin perfil: pie 20 % a 30 años, y la tabla lo dice.
- **Coherencia con «Pones al mes»**: si la noche tiene la columna de ese pie y ese plazo, la tabla muestra esa cifra, la misma del mapa
  (con pie 20 %, la columna de `COLUMNA_FLUJO_PLAZO`). Si no la tiene (por ejemplo, pie 10 % a 25 años), muestra la de la corrida en vivo.
- **Medición** sobre 60 avisos reales, `range(500,559)`, con pie 20 % a 30 años:
  - El cálculo en vivo reproduce las seis TIR guardadas en **60 de 60**.
  - «Del depto» se toma de la noche: recalcularla desde el valor del medio, que está redondeado, la corría 0,01 en 13 de 60.
  - Tiempo por aviso: p50 **238 ms**, p90 **299 ms**.
- **Por qué la noche manda en «Pones al mes»**: el flujo de la corrida en vivo difiere de `flujo_20` en una mediana de $4.062 (máximo
  $32.723). La causa es la tasa: la evaluación nocturna se hizo con ~4,10 % y la del activo con 4,14 %. Con la tasa del activo coincide
  exacto con `sondaDeCandidato`.
- **Diferencia que queda**: con un perfil de pie 10 % la tabla dice el mes con ese pie, mientras que la tarjeta de comparación del mapa
  usa el pie de la pantalla (20 % por defecto). Cada una dice sus condiciones.

## Sus 3 y la caché (decisión 4)

- **Regla apagada**: `universoAsesoria(false)` llama a `universoCacheado()` sin argumentos (`argRegla(false)` = `[]`). La clave es la
  misma, `["asesoria-universo-v4"]`, y la RPC va sin `p_regla`, igual que en master. Lo fija el tier REGLA-COMPRAR (las claves de las cachés).
- **Regla encendida**: `universoCacheado(true)`, otra entrada de la caché.
- **Quiénes la piden**: `/api/asesoria/tres` (solo con sesión), guardar el perfil y Mi perfil.
- **Quedan sin la regla**: el aporte y los tramos de la bienvenida, que son conteos anónimos.

## Lo que no se hizo

- La fila «Ganancia al año (TIR)» en la tarjeta de comparación: la tabla aparte la reemplaza.
- La revisión con sesión: espera el aviso de Claude (decisión 5).
- La fila `config.regla_comprar` («prueba»): no está escrita y espera el visto bueno de Fabrizio.

## Pruebas

- **Tier REGLA-COMPRAR §11** (`scripts/eval/golden/regla-comprar-catch-test.ts`):
  - los 9 casos del banco sin modelo (`scripts/eval/banco/situaciones/regla-comprar.ts`, RC-01 a RC-09);
  - la tabla y las condiciones del mes;
  - sus 3 y el tema, con y sin la regla;
  - cero «pide» al mes (`voz.ts › pideAlMes`);
  - con la regla apagada, el clasificador, la tarjeta y los textos de hoy;
  - el pie y el plazo del perfil, la columna del mapa y que la noche manda;
  - que el cron y la tabla usan la misma función.
- **Rojo**: verificado con **18 mutaciones**, todas en rojo.
- **Dos guardas reescritas** porque fijaban la forma exacta del código cambiado, cada una con su acta en el archivo y verificada en rojo:
  - ACTIVO-AVISOS §7 lee el cuerpo de `plataYFlujo` (3 mutaciones en rojo);
  - FRANCO-BASE §31 punto 8 lee `planComparar(…, aLaVista, reglaCmp)` (mutada a `true`: rojo).
- **Banco sin modelo**: igual que `rojas.json`, con 0 casos rojos conocidos. **QUICK completo**: 0 fallas duras.

## Página de prueba

`/dev/regla-comprar?caso=franco` (sin perfil), `?caso=franco-perfil` (pie 10 % a 20 años) y `?caso=franco-apagada` (las mismas preguntas,
como hoy). Usa las funciones reales con deptos de muestra, sin base, sin modelo y sin sesión. Capturas en `capturas-tanda-4/`.
