# Merge de `claude/franco-base-parte1` a master · preparación (06-dic-2026, revisado en la tarde y otra vez al cierre)

Nada de esto se mergea sin el OK de Fabrizio, dado después de su prueba en el teléfono. Este documento dice qué hace falta para que el merge salga en **modo lista**: producción sigue mostrando el chat solo a los dispositivos habilitados.

## 1. Rebase sobre master

- Master no se movió desde que nació la rama: `origin/master` = **6d42e2ba** (revisado otra vez el 06-dic en la tarde, con `git fetch`), que es también lo que sirve producción (`dpl_2M4YBnTLsrRFtLwyEijvyJktNDAB`, READY).
- La rama está **sobre master y 0 commits atrás**: el rebase es un avance rápido, sin conflictos. Se repite justo antes del push, por si master avanza entre medio.
- Toca 146 archivos (45 de `src/`); el resto son guiones, tiers, simulados y documentos.

## 2. Interruptores y config que tienen que existir en producción

Todo lo leí del catálogo y de la tabla `config` de producción, sin escribir nada.

| Clave | Hoy en producción | Qué hace | ¿Hay que tocarla? |
|---|---|---|---|
| `config.asesoria_modo` | `lista` | Solo los dispositivos de `asesoria_acceso` (12 hoy) y las cuentas de `test_accounts` ven la asesoría, y todos ellos quedan marcados como prueba | No. **Es el interruptor del modo lista** |
| `asesoria_acceso` | 12 dispositivos | La lista de /admin/asesoria | No |
| `config.asesoria_tres_rinde_max_pct` | `7` | El tope de rinde para elegir los 3 | No |
| `config.franco_punto_muerto_s` | no existe | Los segundos del punto muerto; sin la clave, 40 | No (40 es lo acordado) |
| `config.invierte_v2_modo` | `lista` | Quién ve el flujo nuevo de Invierte (ver la sección 4) | No |
| `franco_preguntas` | existe, con las 11 columnas que escribe la ruta | La anotación de cada turno y el tope de US$ 0,50 por dispositivo al día | No |
| RPC `asesoria_candidatos` | existe | El universo de la conversación | No |
| Variable `ANTHROPIC_API_KEY` | en Production | El lector (Haiku) y la duda (Sonnet) | No |
| `inv_perfiles` | existe; `objetivo` NOT NULL con check (arriendo, plusvalía, ambas), `aporte_mensual_clp` admite null | Donde la conversación guarda el perfil (sección 4, punto 5) | No: la fila nace con «ambas» y sin aporte, y los dos quedan pendientes en `tope_supuestos.pendientes`. Ningún check los exige |
| Variable `ASESORIA_PREVIEW` | solo en Preview | Abre el chat en cualquier dispositivo de los previews. Además, el código exige `VERCEL_ENV === "preview"` | **No cargarla en Production** |

**SQL pendiente: ninguno.** La rama no trae migraciones (`git diff origin/master...HEAD -- supabase/` vacío), y todas las tablas, columnas y funciones que usa ya existen en producción.

## 3. La conversación v2 de producción y la nueva

- Hoy, en master, los dispositivos habilitados ven el guion de la asesoría con «Pregúntale a Franco», que es la v2: `/api/asesoria/preguntar`, con el modelo contestando con herramientas (`turno.ts`).
- En la rama, **esos mismos dispositivos pasan a la conversación nueva**: el código decide y el modelo solo lee la frase y contesta las dudas (`/api/asesoria/conversar`). La condición es la misma (`conversa = conCharla = esPrueba`, `asesoria.tsx:236-242`).
- **No conviven en una misma pantalla: la nueva reemplaza a la v2.** El código de la v2 queda en el repo (la ruta `/preguntar` y `turno.ts`), pero ninguna pantalla la llama mientras `conversa` sea igual a `esPrueba`.
- Quien no está en la lista no ve ninguna de las dos. Con `asesoria_modo = lista` la asesoría está oculta para los demás, y eso no cambia.

## 4. Lo que cambia también fuera del chat

Casi todo está detrás de `esPrueba`. Esto es lo que cambia también fuera de él (algunos puntos dependen solo del acceso a Invierte v2):
1. **«Invertir con Franco» en la tarjeta del mapa** (`explorar-cliente.tsx`, `invertirCon`), para quien tiene acceso a Invierte v2, que hoy también está en lista (`invierte_v2_modo = lista`):
   - Sin orden firmada: abre la hoja de la firma del chat. **Desde el 06-dic en la tarde la firma acepta cualquier perfil guardado**, también uno del flujo de Invierte (antes pedía el de la asesoría y devolvía 409 `sin-perfil`). Sin perfil guardado, guarda el que trae la conversación de la pestaña y firma. Solo si no hay ni perfil ni conversación vuelve al flujo de dos pasos.
   - Con la orden firmada y el depto en Mis deptos: la tarjeta ya no ofrece «Invertir con Franco»; dice **«Ya está en Mis deptos»** y enlaza a `/invierte/depto/<id>` (punto 7).
   - Con la orden firmada y el depto fuera de Mis deptos: lo suma sin hoja.
   - La etiqueta pasa a ser siempre «Invertir con Franco» (antes «Mi inversión» o «Súmalo…»).
2. **El nombre del botón** `INVIERTE_COPY.boton` pasa de «Invierte con Franco» a «Invertir con Franco» en todas partes donde se usa (`BotonInvierte`, `FranjaInvierte`).
3. **La vuelta tras crear la cuenta con motivo «ver»**: si la persona tiene créditos, el informe se abre directo, sin el pop-up de cobro. Si no tiene, sigue el pop-up. El cobro es el mismo, con sus tres resguardos contra el doble cobro.
4. **La ruta nueva `/api/invierte-v2/firmar-depto`**: pide sesión y acceso a Invierte (404 si no), y firma con la misma `firmar` de siempre.
5. **El perfil de la conversación se guarda en `inv_perfiles`** (06-dic en la tarde): al crear la cuenta desde la conversación, mientras conversa con sesión (solo cuando cambia un dato) y en la firma si no había perfil. Se junta con lo que ya existía: lo dicho manda, lo que no se dijo queda, y el origen, el objetivo y el aporte de un perfil anterior no se tocan. Detrás de `esPrueba` en la práctica, porque solo los habilitados conversan.
6. **El universo de la asesoría se lee de a seis tandas a la vez** (antes, de a una): baja la carga en frío de ~5 s a ~1,5 s, con el mismo resultado. Lo usan la asesoría y Mi perfil, ambos detrás del modo.
7. **«Ya está en Mis deptos»** (06-dic, al cierre): un depto con la orden firmada no vuelve a ofrecer «Invertir con Franco». En su lugar va el enlace «Ya está en Mis deptos» a `/invierte/depto/<id>`, en la tarjeta del mapa, en las dos tarjetas de los 3 (teléfono y computador) y en la franja del informe (título «Ya está en Mis deptos», botón «Ver mi depto»). El informe lo sabe con una lectura de `inv_deptos` (estado `elegido`) del dueño; si esa lectura falla, la franja queda como antes. El mapa suma a la lista los que se firman en la misma visita. La tarjeta del mapa y la franja dependen del acceso a Invierte v2 (en lista), no del interruptor de la asesoría.

El mapa (la zona en azul y el encuadre de una zona vacía) solo se dibuja cuando la conversación manda una zona, o sea, detrás de `esPrueba`.

### Los dos arreglos de la tarde (06-dic)
- **La firma desde la conversación** (`85161d18`): la ruta `/api/invierte-v2/firmar-depto` ya no importa nada de `lib/meta` para saber si la cuenta es de prueba (lo exige el tier INVIERTE-V2 §9: el flujo de Invierte no toca Meta).
- **Guardar la conversación sobre un perfil que ya existe** (`86575a33`): el `upsert` de `inv_perfiles` es un `INSERT … ON CONFLICT`, y Postgres revisa el NOT NULL de `objetivo` sobre la fila propuesta antes del conflicto. Sin objetivo, cada guardado que fundía fallaba en silencio (la prueba con sesión no guardaba el pie). Ahora manda el objetivo de antes. El tier §27 lo exige en la fila nueva y en la fundida, verificado en rojo.

### Tres detalles de la pasada (06-dic, al cierre)
- **Más de / menos de**: el lector distingue el mínimo («más de», «sobre», «desde», «mínimo»), el máximo («menos de», «hasta», «bajo», «máximo») y «entre X y Y». El mínimo filtra la zona y se dice («sobre UF 3.000»); un mínimo dicho manda sobre el tope de la ficha. Guion P41.
- **Ninguna cifra cortada en la tarjeta de los 3 con sesión** (390 y 360): la línea «Arriendo … · Flujo …» envuelve y el flujo baja entero a una segunda línea, sin puntos suspensivos. Sumado a la revisión visual fija de CLAUDE.md (commit aparte, avisado).
- **«Ya está en Mis deptos»**: el punto 7 de arriba.

### Las cinco fallas de lectura (06-dic, pasada de Fabrizio)
Cada una con su guion y su prueba en rojo, y las cinco frases tal cual en el usuario simulado `pasada-chrome`:
1. **Número fuera de turno** (P42): un número que no responde lo que se preguntó se confirma en voz alta («Anoto … como …») o se pregunta; nunca se guarda callado.
2. **Deuda imposible** (P43): si la deuda mensual dicha supera la renta, Franco pregunta una vez si es lo que paga al mes o lo que debe en total; si es el total, pide la cuota.
3. **Comuna o estación** (P44): «en Ñuñoa» y «en Ñuñoa cerca del metro» son la comuna (lo segundo filtra los cercanos al metro); la estación solo con «metro Ñuñoa» o «estación Ñuñoa». Vale para los 11 nombres que son comuna y estación.
4. **Todo Santiago** (P45): «todo Santiago», «Santiago entero» y «Santiago completo» son toda la ciudad para «los 3 que más rinden», también desde una comuna.
5. **«No me interesa ninguno, gracias»** tras los 3 (P46): «Anotado, ninguno de estos. Cuando quieras, buscamos otros.» Esos 3 no se vuelven a proponer y Franco no insiste.

Pedir el objetivo y el aporte en Mis deptos **no va en este merge**: va con el encargo del orden nuevo (decisión de Fabrizio).

## 5. Cómo se vuelve atrás si algo falla

De lo más rápido a lo más lento:
1. **Apagar la asesoría**: `config.asesoria_modo = 'apagada'`. Lo que ya se guardó en `inv_perfiles` queda: son filas válidas para el flujo de Invierte, con el objetivo y el aporte pendientes. Se hace desde /admin/asesoria y tarda como mucho 60 s (el recuerdo por proceso). La asesoría desaparece para los 12 dispositivos, la nueva y todo lo demás. No toca Invierte.
2. **Volver al deployment anterior en Vercel** (promover `dpl_2M4YBnTLsrRFtLwyEijvyJktNDAB`, 6d42e2ba): es instantáneo y no toca git. Deshace también los cambios de la sección 4.
3. **Revertir en git**: un `git revert` del rango en una rama, con su push a master avisado antes. Sirve si hay que sacar el código, no solo apagarlo.

**No hay un interruptor para volver a la v2 sin un deploy.** Si quieres esa opción (la v2 para los habilitados mientras se arregla la nueva), es una línea, `conversa = esPrueba && modo !== "v2"`, con una clave de `config`. *Recomiendo* no agregarla: la v2 no se ha mantenido desde el 03-dic, y apagar (1) o volver atrás (2) cubren el caso.

## 6. Orden del merge (con el OK)

1. `git fetch && git rebase origin/master` en la rama.
2. Gates en un árbol limpio: tsc, lint entero, typecheck de scripts, build y QUICK; y `gate:invierte-b4`, porque la rama toca `src/lib/invierte-v2` y su ruta.
3. Lista exacta de commits a Fabrizio, y esperar su OK para ESOS commits.
4. `git push origin claude/franco-base-parte1:master`, con el candado del QUICK.
5. Seguir el deployment de producción hasta READY y correr el QUICK sobre master.
6. Revisión en producción con un dispositivo habilitado de prueba (nunca la cuenta de Fabrizio ni la de una persona real): chat, zona, los 3 y las dos puertas, sin gastar el cupo de lecturas del mapa.
