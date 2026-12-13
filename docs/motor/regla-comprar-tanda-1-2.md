# Regla de Comprar · tareas 0, 1 y 2 (13-dic-2026)

Acta de lo construido sobre el diseño aprobado (`regla-comprar-diseno.md`), con el interruptor **apagado**. Rama `claude/regla-comprar-diseno`.
**Nada de esto está en master.** La tanda 1 cambia el cron `activo-avisos`, y para subirla a master hay que pedir autorización aparte.

## Tarea 0 · Las migraciones, iguales a la base

Lo aplicado el 13-dic-2026 (por Claude) queda en seis archivos de `supabase/migrations/20261216_regla_comprar_*`. Cada uno dice en su encabezado que **no se reaplica**. Para comparar, cada función se reconstruyó tal como la muestra `pg_get_functiondef` y se comparó con la base por md5 (la definición completa, terminada en `\n`): **las 13 coinciden.** Son `guardar_nivel_noche`, `explorar_mapa_todos`, `explorar_mapa`, `explorar_pines`, `explorar_negociar`, `explorar_universo_liviano`, `deptos_conteo`, `deptos_candidatos`, `asesoria_candidatos`, `invierte_alternativas`, `recontar_publicadores`, `relleno_publicadores_candidatos` y `cerrar_bajas`. Las columnas y las tablas de la parte 1 (`information_schema`) también coinciden. Los bloques 2.9 a 2.11 salen de la base y no de la propuesta del diseño, que estaba atrasada: `invierte_alternativas` ya tenía `ventana_avisos_desde`.

## Tanda 1 · El cron guarda lo que falta

- **Siete columnas más por aviso:**
  - `tir_sin_deuda_g3` y `tir_sin_deuda_g5`: TIR del depto, sin crédito;
  - `tir_pie20_g1`, `g3` y `g5`: TIR de la plata propia, con pie 20 % y 30 años (`PIE_PLATA`, `PLAZO_PLATA`);
  - `activo_tasa` y `activo_uf`: la tasa y la UF con que se hizo el cálculo, redondeadas a dos decimales.

  El aviso sin nivel también guarda la tasa, para no volver a la cola por la tasa.
- **`activo_caps_celda`**: un upsert de las celdas que la corrida usó (`capsMemo().celdas()`). Sin cap, la celda queda con nivel «sin».
- **`guardar_nivel_noche(fecha)`** se llama solo en la corrida que deja la cola en cero, y una sola vez al día (si ya hay filas del día y la corrida no calculó nada, no se repite).
- **La cola por tasa**: un aviso al día entra a la cola si su `activo_tasa` difiere en 0,005 o más de la tasa de hoy, o si no tiene tasa guardada.
- **Horario**: el cron corre después de update-market (10:00 UTC), **ocho veces**, cada 15 minutos entre las 10:10 y las 11:55 UTC. Antes eran cuatro veces, a las 05:10. Se subió a ocho por lo que mide la sección que sigue.

### Medición (dry run real de la ruta y tiempo por aviso)

- **Dry run** (`scripts/analisis/regla-comprar/07-cron-tanda1.ts`, que llama al GET de la ruta con `?dry=1`; **no escribe nada**):
  - 5 avisos, todos con las siete columnas llenas;
  - tasa 4,14 y UF 41.534;
  - las 4 celdas del cap que guardaría (Vitacura 3D 4,84; Las Condes 4D 4,81; Las Condes 3D 4,99; Ñuñoa 3D 4,35);
  - cola de 21.187 avisos: todos, porque ninguno tiene la tasa guardada.
- **Tiempo de cálculo por aviso** (240 avisos al azar de la cola, en esta máquina):

  | | Promedio | p50 | p90 |
  |---|---|---|---|
  | Hoy | 195 ms | 85 ms | 473 ms |
  | Con la tanda 1 | 238 ms | 141 ms | 551 ms |

  **El cálculo es un 21 % más largo.** Es trabajo de CPU sincrónico, así que la concurrencia de 12 reparte las lecturas pero no el cálculo. Con la cola completa son 69 → 84 minutos de CPU en esta máquina.
- **Lo que hace hoy Vercel:** cada corrida calcula unos 1.900 avisos en sus 10 minutos (lo leído en `activo_at` el 4, el 5 y el 6 de diciembre). Con cuatro corridas por día, una cola completa tomaba unos tres días; el 3-dic se completó a mano. Con la tanda 1 serían unos 1.550 avisos por corrida.
- **Qué se decidió:**
  - La **primera mañana**, y cada vez que el Banco Central publica otra tasa (la serie es mensual), entran los ~21.000. Con ocho corridas son unos **12.400 avisos al día**: la cola completa termina el segundo día.
  - Los **días sin cambio de tasa**, la cola son solo los avisos evaluados de nuevo esa noche (entre cientos y unos pocos miles), y la primera o la segunda corrida la deja en cero.
  - Mientras la cola no llega a cero, `guardar_nivel_noche` no corre ese día.
- **Antes de encender, hay que medirlo en Vercel**: cuántos avisos calcula una corrida real con la plata incluida.

### Pruebas

Se amplió el tier ACTIVO-AVISOS (§7). Se verificó en rojo con 11 mutaciones, una por caso, y las 11 salieron en rojo:

1. `enCola` ignora la tasa.
2. El aviso sin nivel no guarda la tasa.
3. Falta `activo_uf`.
4. La plata calculada con pie 100.
5. El cron sin la plata.
6. Sin el upsert de las celdas.
7. El nivel de la noche guardado con cola.
8. El horario antes de update-market.
9. La cola sin la tasa.
10. La tasa sin redondear.
11. Volver a cuatro corridas.

## Tanda 2 · El interruptor y las cachés

- **`src/lib/regla-comprar/interruptor.ts`**:
  - Lee la fila `config.regla_comprar` con `{"estado": "apagada" | "prueba" | "encendida"}`.
  - Queda **apagada** si no hay fila, si el valor no es exactamente uno de esos (por ejemplo «Encendida»), si hay un error de lectura, si la caché falla o si falla `test_accounts`.
  - En `prueba`, la regla vale solo para cuentas de `test_accounts` con sesión. Sin persona (crons, la landing, los conteos, el enlace sin sesión) queda apagada.
  - La lectura se guarda en caché 60 s (`regla-comprar-v1`).
  - **No hay variable de entorno que fuerce la regla**: el tier exige que el lector no lea `process.env`.
  - **La fila no existe y no se creó.**
- **Las claves de las cachés:**
  - La regla entra como último argumento **solo si es true** (`argRegla`). Apagada, la llamada y la clave son las de antes, así que desplegar no invalida nada.
  - Cachés que la llevan: la noche de Explorar y sus No conviene (`explorar-noche-v4`, `explorar-noche-no-v1`), el universo de la asesoría (`asesoria-universo-v4`), el enlace compartido (`explorar-compartido-v2`), la portada de /deptos (`deptos-portada-v5`) y los conteos de Franco (`franco-conteos-v1`).
  - Las lecturas de la base del mapa (`explorar_mapa_todos`, `explorar_mapa`, `explorar_negociar`) y `asesoria_candidatos` mandan `regla` / `p_regla` **solo si es true** (`conRegla`).
  - Ninguna ruta enciende la regla todavía: conectar las rutas al lector es la tanda 3.
- **El segundo número de «convienen»** (`explorar_convienen_mapa_regla`):
  - Lo guarda **activo-avisos** cuando deja la cola en cero, con la regla y sobre el mismo universo del número de siempre, aunque el interruptor esté apagado.
  - **Cambio respecto del diseño**, que decía `evaluar-avisos`: el número depende del nivel que calcula activo-avisos (y la evaluación corre a las 05:00, antes que él), y además así no se toca la evaluación nocturna.
  - La landing lo lee solo con `reglaEncendida(sb, null)`, o sea, con el interruptor encendido para todos. En `prueba` lee el número de siempre.
- **Tier REGLA-COMPRAR** (`scripts/eval/golden/regla-comprar-catch-test.ts`, en el QUICK), con las propiedades 1, 10 y 11. Se verificó en rojo con 17 mutaciones, y las 17 salieron en rojo:
  - `prueba` sin persona;
  - un error que enciende;
  - «Encendida» con mayúscula;
  - un error del estado;
  - una variable que fuerza la regla;
  - una falla de `test_accounts`;
  - la landing que lee en `prueba`;
  - el número guardado en la fila de siempre;
  - el número guardado en dry;
  - el número contado sin la regla;
  - la noche sin la regla en la clave;
  - `argRegla` con `false`;
  - la noche que pasa `false`;
  - un pedido con `regla:false`;
  - la asesoría sin la regla en la clave;
  - la clave renombrada;
  - la capa Negociar sin la regla.
- **Seis tiers del mapa** fijaban el texto de las llamadas que cambiaron: CONVIENEN-UNO, EXPLORAR-PASADA, EXPLORAR-PORTAL, EXPLORAR-TODOS, LANDING-MAPA y PUERTA-E. Cada uno lleva su acta. La regla que vigilan no cambia; solo se agrega la regla a la llamada.
- **La foto del mapa sin la fila** (`scripts/analisis/regla-comprar/08-foto-mapa-apagado.ts`, solo lectura):
  - Confirma que la fila no existe, que el estado es `apagada` y que la regla da `false`.
  - Compara el código de la rama contra los argumentos exactos de master: `explorar_mapa_todos` (18.677 filas, md5 igual, con pie 20 y pie 30), `explorar_negociar` (2.836 y 3.465), `explorar_mapa` a 25 años (2.920 y 4.487) y `asesoria_candidatos` (4.213, md5 igual). Todo sale idéntico.
  - El tier, además, fija con un admin de mentira que el pedido apagado lleva exactamente las claves de siempre.
