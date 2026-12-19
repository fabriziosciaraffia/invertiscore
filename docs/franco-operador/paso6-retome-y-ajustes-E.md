# Paso 6 · El guion que vuelve, «Avísame» fuera del semanal, los textos y los 3 del chat (19-dic-2026)

Rama `claude/recorrido-p1`. Cuatro commits sobre `c64082af`:

| Commit | Qué |
|---|---|
| `ad9a7370` | fix(mi-perfil): «Avísame» no mete al semanal a quien no tenía perfil de búsqueda |
| `00a178dd` | fix(franco): los textos del chat como los aprobó Fabrizio |
| `8f8ef9c1` | test(banco): MP-15, los 3 del chat se eligen sobre todo el universo, como en Mi perfil |
| `53126952` | feat(franco): el guion vuelve a lo pendiente, una vez por pregunta |

## 1 · «Avísame» sin perfil de búsqueda: solo el aviso (`ad9a7370`)

- **Regla.** Al tocar «Avísame», la fila de `perfil_busqueda` nace con `semanal_baja_at` (el mecanismo de baja que ya existe) si la persona **no recibía el semanal por ninguna vía**. Hay tres casos (`avisar-alcance.ts › fueraDelSemanal`):
  - Si tiene informes (renta larga o corta) o un «lo que sigue» (`perfiles_inversion`), **sigue en el semanal**. Esas son las otras dos puertas del semanal (`personasSemanal`), así que ya lo recibía igual.
  - Si ya tenía una fila completa (comunas, dormitorios y tope) sin baja, también **sigue en el semanal**.
  - Si ya estaba de baja, queda como estaba.
- **«Dejar de recibirlos»** solo borra `avisar_alcance_at`: nunca toca `semanal_baja_at`, así que no la mete al semanal.
- **Prueba en rojo primero.** El tier MI-PERFIL §17.7 salió rojo antes del cambio (`fueraDelSemanal is not a function`) y quedó verde. Las 8 mutaciones salieron en rojo: sin la baja, con `otraVia` siempre falso, con los conteos cambiados de orden, sin la fila previa, etc.
- **Dos cosas para que decidas:**
  1. `semanal_baja_at` es la **baja general** de los correos de Franco. Además del semanal, corta el correo del día, el del carrito abandonado, el recordatorio del pack y el anuncio de Invierte, y apaga el interruptor de /cuenta. Es el mecanismo que pediste, y para quien solo pidió el aviso me parece correcto. Si prefieres que esa persona siga recibiendo los demás correos, la alternativa es una marca propia (`semanal_solo_aviso`) que lea solo el semanal.
  2. Si quien ya tenía una fila completa toca «Avísame», el aviso reescribe sus comunas, su tope y sus dormitorios con los de Mi perfil (así estaba desde la parte E). Su semanal pasa a buscar con esos datos. Lo dejo así a la espera de tu confirmación.

### Prueba contra la base (migración `avisar_alcance` ya aplicada)

Se hizo con `qa-t3-sinperfil@refranco.ai`, que está en `test_accounts` con `recibe_correos = false`. Tiene perfil de inversión y no tiene perfil de búsqueda, informes ni «lo que sigue»: es justo el caso nuevo. La ruta real `POST /api/asesoria/mi-perfil` se llamó con su sesión en localhost. No se tocaron ni qa-invierte ni su `inv_perfiles`. **Todo verde:**

- **«Avísame»** respondió 200 y creó la fila con:
  - comunas `["Ñuñoa"]`, todos los dormitorios y tope UF 4.130;
  - `avisar_alcance_at` y `semanal_baja_at` con la misma hora;
  - sin horizonte;
  - `inv_perfiles.avisar_cuando_alcance = true`.
- **Quién la mira:** no está en las personas del semanal. Sí está en las del aviso, al final, como cuenta de prueba.
- **El correo con la marca**, armado y no enviado:
  - motivo «alcance», estado vigente;
  - asunto «Entró un depto que te alcanza»;
  - primera línea «Me pediste que te avisara cuando entrara un depto que convenga dentro de tu tope.»;
  - el único punto de envío lo frena (`destinoBloqueado` → `dominio-propio`).
  - No se corrió `avisarPersona` completo porque escribe en `avisos_inmediatos` y lee fichas.
- **«Dejar de recibirlos»** respondió 200: la marca se borra, `semanal_baja_at` sigue puesta, sigue fuera del semanal y sale del aviso.

La prueba dejó una fila de `perfil_busqueda` en `qa-t3-sinperfil`, con la baja puesta y sin aviso. Es inofensiva. Si quieres dejar la cuenta como estaba, esta es la SQL (no la apliqué):

```sql
delete from perfil_busqueda
where user_id = (select id from auth.users where email = 'qa-t3-sinperfil@refranco.ai')
  and avisar_alcance_at is null;
```

## 2 · Los textos (`00a178dd`)

1. **«Si me pides uno…»:** se queda. VOCABULARIO lo deja fuera de la regla de «pide».
2. **tema_cuenta** quedó así: «Para ver un depto creas tu cuenta: es gratis y el primero va de regalo. Para mirar el mapa y conversar conmigo no necesitas cuenta.» Tu texto traía «…para conversar conmigo no necesitas cuenta.», y el comienzo «Para mirar el mapa y» lo armé yo: **confírmalo**.
3. **consentimiento:** «…la inmobiliaria necesita registrarte con…».
4. **tres_sin_aporte con «Nada»:** quedó como estaba.
5. **tres_sin_aporte con monto:** «De los que te alcanzan, todos te exigen más de $100.000 al mes. Si pones algo más, o miramos otra zona, aparecen.»

VOCABULARIO ahora exige los textos exactos y ya no tiene las dos excepciones de «pide». Las 4 mutaciones salieron en rojo.

## 3 · Los 3 del chat: ¿sobre qué se eligen? (`8f8ef9c1`)

**La forma correcta es la de hoy: se eligen sobre todo el universo** (`ctx.universo`), y el lugar se limita a lo que muestra el mapa (`enLugar`). Así lo hace Mi perfil: el arriendo «de fiar» se mide con el p90 del arriendo por m² **del universo**, no del pedazo que se ve. Si el chat eligiera sobre lo que muestra el mapa, el p90 cambiaría con la vista y un mismo depto podría ser de fiar en una pantalla y no en otra. Con esa forma, los 3 del chat y los de Mi perfil podrían salir distintos para la misma persona.

**MP-15** arma un universo donde las dos formas dan distinto:

- un depto D con mucho arriendo por m²;
- entre muchos deptos caros, fuera de su alcance, que suben el p90;
- y pocos baratos.

Sobre el universo, D es de fiar y queda entre los 3. Sobre la vista, no. El caso exige tres cosas: que D sea de fiar sobre el universo, que esté en los 3 de Mi perfil y que los del chat sean idénticos. Mi perfil queda 15/15. La mutación que elige sobre la vista (`verZona(...).mostrados`) **sale en rojo**.

## 4 · El guion que vuelve (`53126952`)

**La marca y el retome:**

- **Marca:** `guionPendiente`. Se pone cuando la conversación pasa del guion al modo libre con preguntas por hacer. No se pone si la persona dijo que no a un dato, si no tiene pie o si ya tiene una preaprobación con monto.
- **Punto de retome:** uno solo, al final del turno (`retomarPendiente` en `decidir.ts`).

**Las reglas, como las pediste:**

- Franco responde primero lo que le preguntaron, completo. Después, en el mismo turno, aparece solo el botón **«Seguir con las preguntas»**, que pregunta lo pendiente.
- **Una sola vez por pregunta** (`retomados`). Si la persona vuelve a cambiar de tema, no insiste, ni en ese turno ni después.
- **Nunca** en medio de una comparación, ni en un turno que ya trae su propia pregunta, sus botones o su campo: espera al turno siguiente.
- Solo en un turno de la persona, nunca por el reloj.
- Cuando el turno no trae otra respuesta (un «ok», un acuse), en vez de «Cuando quieras, aquí estoy» dice **«Me quedan 3 preguntas para afinar lo que te alcanza.»**, o «Me queda 1 pregunta…».
- Si contesta escribiendo el dato («$100.000»), Franco lo anota y sigue con la pregunta que viene en el mismo turno.

**Banco, situación «El guion que vuelve»: 11/11.** Hay un caso por cada uno de los cinco caminos de la fase 0:

| Caso | Camino | Qué pasa |
|---|---|---|
| RG-01 | A | Pide un lugar que no le alcanza → escribe el dato → «ok» → «Me quedan 3 preguntas…» + Seguir |
| RG-01b | A' | Lo mismo, pero toca «No tengo» |
| RG-02 | B | Pide un lugar que le alcanza → «muéstrame los 3» → sus 3 + Seguir |
| RG-03 | C | «¿hasta cuánto me alcanza?» → «sí» → los 3 → Seguir. El «sí» deja su propia pregunta, así que espera |
| RG-04 | D | Pide un tema → pide un lugar → los 3 → Seguir |
| RG-05 | E | Toca un botón de la respuesta → Seguir |

Y los casos que no deben retomar:

- **RG-06:** dijo que no al dato.
- **RG-07:** no insiste después de cambiar de tema.
- **RG-08:** hay una comparación en medio.
- **RG-10:** no tiene pie.
- **RG-09:** escribe el dato y el guion sigue.

En todos los positivos, tocar «Seguir» pregunta la clave pendiente.

**Verificado en rojo.** Sin el retome, el banco da 2/10. Las 11 mutaciones salieron en rojo:

- **El banco cazó 10:** sin retome, sin marca, sin «una vez», retomar tras el no, retomar con botones propios, sin la frase, sin la rama de «contestó escribiendo», con la pregunta del guion en el mismo turno, sin la respuesta y sin el corte por pie cero.
- **FRANCO-BASE §32 cazó la comparación.** Ningún camino real la ejercita, porque toda comparación termina hoy con sus propios botones. Por eso ese resguardo se lee del código, igual que el orden respuesta → retome y la frase aprobada.

**Limitación.** Sin el lector (que es pagado), «prefiero no decirte eso» y «no te voy a decir mis deudas» van al modelo y no cuentan como un no. Con el lector encendido, como en producción, se leen. Para el aporte, «no» cuenta como «Nada».

## 5 · Lo que no se revisó en el navegador

- **El retome en el chat:** no lo revisé en el navegador, porque para llegar hay que escribirle a Franco en el chat vivo, y eso no está permitido (además, la frase escrita pasa por el lector, que es pagado). El botón «Seguir con las preguntas» y la burbuja son componentes que ya existían. Lo que cambió es cuándo aparecen y una frase nueva, y eso lo fija el banco turno a turno.
- **Mi perfil** no tiene cambios visibles en esta tanda: lo de «Avísame» es solo del servidor.

## 6 · Gates

Ver el cierre del reporte final: tsc, scripts, lint entero, build, QUICK, b4 y banco sobre `53126952`, en un árbol limpio.
