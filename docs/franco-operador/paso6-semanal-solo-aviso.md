# Paso 6 · «Avísame» apaga solo el semanal, y avisa a quien ya lo recibía (19-dic-2026, segunda vuelta)

Rama `claude/recorrido-p1`. Commits sobre `d05e0386`:

| Commit | Qué |
|---|---|
| `196b7585` | fix(mi-perfil): «Avísame» apaga solo el semanal, con su marca propia, y avisa a quien ya lo recibía |
| `9fa4a753` | chore(dev): `/dev/mi-perfil?aviso=semanal` dibuja la línea |
| este | docs: este reporte, la FASE 0 de las láminas 23 y las tres láminas |

## 1 · La marca propia

- **Columna nueva:** `perfil_busqueda.semanal_solo_aviso_at` (migración `20261219_semanal_solo_aviso`, ya aplicada por Claude). Al tocar «Avísame», la fila nace con esta marca, ya no con `semanal_baja_at`. Los demás casos quedan igual: quien ya tenía perfil de búsqueda, quien recibía el semanal por un informe o por «Lo que sigue», y quien ya tenía la baja o la marca.
- **Quién la lee:** solo la entrada al semanal por el perfil de búsqueda (`personasSemanal`, `.is("semanal_solo_aviso_at", null)`).
- **Quién no la lee:** el carrito, el recordatorio del pack, el anuncio de Invierte, el único punto de envío y el aviso inmediato.
- **/cuenta:** el interruptor del semanal sale apagado con la marca, y prenderlo la borra. «Dejar de recibirlos» no la toca.
- **El correo del día:** es la versión diaria de la selección, y sus filas nacen del mismo armado que el semanal. Como la persona no entra al semanal, tampoco le llega. El correo del día no lee la marca: su baja sigue siendo la general.

## 2 · La línea para quien ya recibía el semanal

Bajo «Te aviso cuando entre uno» va: **«Tu correo semanal usa desde ahora este perfil.»**

- Solo aparece con el aviso activo y el semanal vivo: sin la baja general y sin la marca (`semanalConEstePerfil`).
- La calcula el servidor desde la fila, así que sigue ahí si la persona recarga la página.
- Revisión visual en las seis medidas (390 × 844, 360 × 740, 1366 × 650, 1280 × 610, 1210 × 615 y 1920 × 1080): una línea, Inter de 13 px, entre «Te aviso cuando entre uno» y «Dejar de recibirlos», sin scroll horizontal y sin errores de consola.

## 3 · Pruebas

- **En rojo primero:** MI-PERFIL §17.7 y §17.8 salieron rojos antes del cambio (9 fallas y el tier caído) y quedaron verdes. **Las 10 mutaciones salieron en rojo**: la baja general, sin el filtro del semanal, /cuenta prendido, /cuenta que no borra, reescribir la marca, la línea con baja, la línea siempre, la línea a quien entró solo por el aviso, el servidor sin la línea y la ruta sin leer la marca.
- **Contra la base, con `qa-t3-sinperfil`** (cuenta de prueba, `recibe_correos = false`, sin perfil de búsqueda, informes ni «Lo que sigue»). Usé la ruta real de Mi perfil y la de /cuenta en localhost, con su sesión, y las audiencias con las mismas funciones o consultas de los crons. **Todo verde:**
  - «Avísame» respondió 200. Quedó la marca y no la baja general.
  - **No está en el semanal.** Sí está en el aviso, en el carrito, en el pack, en el punto de envío y en el anuncio de Invierte. El correo del día tampoco la da de baja.
  - /cuenta muestra el semanal apagado, y Mi perfil no le dice lo del semanal.
  - «Dejar» borra el aviso, deja la marca y la persona sigue fuera del semanal.
  - Prender el semanal en /cuenta borra la marca y la persona entra al semanal. Al final lo apagué otra vez.
  - Nada se envió.
- **Lo que no se probó contra la base:** la línea para quien ya recibía el semanal con una cuenta real. Las cuentas de QA que lo reciben no tienen comunas en Mi perfil, así que «Avísame» responde 409. La cubren el tier (que dibuja la página) y `/dev/mi-perfil?aviso=semanal`.
- `qa-t3-sinperfil` está en el estado «con tope» (le alcanza), así que su página no dibuja el botón. La ruta se probó directo.

## 4 · La fila de prueba

La prueba dejó una fila en `perfil_busqueda` de `qa-t3-sinperfil`: comunas, tope y dormitorios, con `semanal_baja_at` puesta (el último paso apagó el semanal) y sin marca ni aviso. `inv_perfiles.avisar_cuando_alcance` volvió a `false`. Para borrarla:

```sql
delete from perfil_busqueda
where user_id = (select id from auth.users where email = 'qa-t3-sinperfil@refranco.ai');
```

## 5 · Gates

tsc, scripts, lint entero, build, QUICK, b4 y banco sobre `9fa4a753`, en un árbol limpio. El QUICK de la punta y el deploy van en el cierre.
