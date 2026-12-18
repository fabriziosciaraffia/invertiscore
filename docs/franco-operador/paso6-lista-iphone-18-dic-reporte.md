# Paso 6 · La lista del mapa, de la prueba en iPhone (18-dic-2026)

Rama `claude/recorrido-p1`. Nada en master. Mi perfil no se tocó.

## Fase 0

**Dónde vive.** La lista es un solo componente, `src/app/explorar/lista-portal.tsx` (`ListaPortal`), y se monta en `src/app/explorar/explorar-cliente.tsx`.
- **El encabezado** estaba en `.ex-lista-cab`, y lo dibujaba `LineasDesglose` (`src/app/explorar/desglose.tsx`).
- **La fila** es `li.ex-fila-l` dentro del mismo archivo.
- **El orden** sale de `ORDENES`, en `src/lib/explorar/portal.ts`.

**Computador.** Los cuatro cambios también llegan a la lista en computador, porque es el mismo componente. En el teléfono se ve como una hoja y en el computador como un panel de 480 px a la derecha.

El contador sobre el mapa es otro componente, y la barra de abajo (`BarraAbajo`, que también usa `LineasDesglose`) no se tocó.

**Lo que no calzaba.** Una sola cosa, el punto 4. CLAUDE.md dice «Te sobran al mes» / «Pones al mes» **en vez de «Flujo mensual»**, y el tier VOCABULARIO §2 prohíbe el literal «Flujo mensual» en los archivos que vigila, entre ellos `portal.ts`.

No me detuve, porque el pedido es explícito y viene de la prueba de Fabrizio. La excepción es acotada: vale solo para el literal exacto «Flujo mensual» en `portal.ts`, y §9c exige que esté **una sola vez**, en `ORDENES`. El monto de cada fila sigue con «Te sobran al mes» / «Pones al mes» (`flujoConRotulo`), y eso también lo vigila §9c.

**Texto propuesto para CLAUDE.md.** No lo edité. Va en la línea de vocabulario, después de «Te sobran al mes / Pones al mes»:

> Excepción (18-dic-2026, decisión de Fabrizio): la opción de Ordenar del mapa se llama «Flujo mensual»; las filas siguen diciendo «Te sobran al mes» / «Pones al mes». VOCABULARIO §2 y §9c.

## Lo que cambió

1. **El encabezado** queda en una sola línea, «7.223 deptos» (`desglose.titulo`). El desglose con los chips Comprar y Ajustar sale de la lista y el contador sobre el mapa sigue igual.
2. **«Avísame de nuevos»** sale de la lista: el enlace y la forma de abrir su ventana desde ahí. **La función no se borró.** Se quedan el diálogo (`avisame-dialogo.tsx`), su estado en `explorar-cliente.tsx`, la vuelta del registro con el motivo «avisame», la ruta `/api/explorar/avisame`, `PORTAL_COPY.avisame` y los datos.
3. **Compartir y el corazón** salen de cada fila. En la tarjeta del depto (`tarjeta-pin.tsx`, `.ex-iconos`) quedan como estaban.
4. **El orden** se llama ahora «Flujo mensual»: el mismo `id: "flujo"` y el mismo orden. Las filas siguen con «Te sobran al mes +$87.000».

Commit: `dbc2de37` feat(explorar): la lista del mapa más limpia, de la prueba en iPhone (acta 18-dic-2026).

### Dónde más aparece «Avísame»

- **En el mapa no queda ninguna entrada.** El diálogo se abre solo por la vuelta del registro (`motivo: "avisame"`), y ya nada inicia ese camino desde la lista.
- **Otros «Avísame», que son otra cosa:**
  - el «Sí, avísame» de la conversación de Franco (`franco-conversa/base/decidir.ts`, `asesoria/recorrido.ts`) y el de la asesoría (`asesoria/copy.ts`);
  - el «Avísame» de la lista de espera por zona del asistente (`formulario-v4/WaitlistZonaInline.tsx`, `waitlist_zonas`).
- **Lo que escribe el mismo perfil de búsqueda** (`PUT /api/perfil-busqueda`): el perfil del inicio (`dashboard/casa.tsx`), el aviso sin oferta (`dashboard/aviso-sin-oferta.tsx`), /deptos, el semanal, la primera selección y la casilla del pop-up de «Ver este depto» en el mapa.

## Conteos (solo lectura, sin datos de personas)

Las personas reales son las cuentas que no están en `test_accounts`.

| Qué | Cuántos |
|---|---|
| Perfiles de búsqueda de personas reales | 169 |
| · con el aviso inmediato activo (`inmediato_baja_at` vacío) | 169 |
| · con el semanal activo (`semanal_baja_at` vacío) | 157 |
| · con alguna alerta activa | 169 |
| Guardados (corazón) de personas reales, últimos 30 días | **0** |
| Guardados de personas reales, vigentes en total | 0 |
| Compartidos (firmas de enlace), últimos 30 días | **8**, los 8 con cuenta |

Dos límites:
- **Alertas.** Un perfil no nace solo de «Avísame de nuevos»: lo escriben también el inicio, /deptos, el semanal, la conversación y la asesoría. Los 169 son todas las alertas activas, no solo las que nacieron de la lista. La base no guarda cuál nació de «Avísame», y el evento `explorar_avisame` está en PostHog.
- **Compartidos.** `firmas_compartido` no guarda la persona ni si fue desde la tarjeta o desde la lista, así que los 8 pueden incluir cuentas de prueba.

```sql
with reales as (select u.id from auth.users u where not exists (select 1 from test_accounts t where t.user_id = u.id))
select
 (select count(*) from perfil_busqueda p join reales r on r.id=p.user_id) perfiles_reales,
 (select count(*) from perfil_busqueda p join reales r on r.id=p.user_id where p.semanal_baja_at is null) semanal_activo,
 (select count(*) from perfil_busqueda p join reales r on r.id=p.user_id where p.inmediato_baja_at is null) inmediato_activo,
 (select count(*) from perfil_busqueda p join reales r on r.id=p.user_id where p.semanal_baja_at is null or p.inmediato_baja_at is null) alguna_activa,
 (select count(*) from explorar_guardados g join reales r on r.id=g.user_id where g.creado_at > now() - interval '30 days') guardados_30d_reales,
 (select count(distinct g.user_id) from explorar_guardados g join reales r on r.id=g.user_id where g.creado_at > now() - interval '30 days') personas_guardan_30d,
 (select count(*) from explorar_guardados g join reales r on r.id=g.user_id) guardados_vigentes_reales,
 (select count(*) from firmas_compartido f where f.creada_at > now() - interval '30 days') compartidos_30d_todos,
 (select count(*) from firmas_compartido f where f.creada_at > now() - interval '30 days' and f.con_cuenta) compartidos_30d_con_cuenta;
```

No hay SQL que aplicar.

## Pruebas, en rojo primero

- **VOCABULARIO §15, nuevo.** Dibuja la lista con y sin cuenta y exige cuatro cosas: arriba solo «7.223 deptos», sin chips ni `linea-comprar`/`linea-ajustar`; sin «Avísame»; con «Ordenar»; y las dos filas sin Compartir ni el corazón. Además exige que la tarjeta conserve los dos íconos y que el diálogo de «Avísame» y su vuelta sigan montados.
  - Contra el código anterior salió con **7 fallas**. Otras dos vinieron del propio fixture de la guarda (`desgloseBarra` recibe Comprar y Ajustar, no el total) y de una regex de la tarjeta que cortaba en el `=>`, y se corrigieron en la guarda.
- **§2 y §9c.** §9c exige «Flujo mensual» una sola vez y la fila con `flujoConRotulo`; §2 lleva la excepción acotada. Con la etiqueta vieja, VOCABULARIO y EXPLORAR-PORTAL salen en rojo.
- **Mutaciones, todas en rojo y restauradas byte a byte:** la tarjeta sin el corazón (§15), el diálogo de «Avísame» desmontado (§15) y la fila con «Flujo mensual» en vez de `flujoConRotulo` (§9c y §9d).
- **Tiers que fijaban lo de antes, reescritos con su acta del 18-dic:**
  - EXPLORAR-RECORRIDO §5 (cabecera y fila de acciones);
  - EXPLORAR-NEGOCIAR 1 y 3 (la cabecera es solo el total, y los negociados se separan por el título de su capa);
  - COMPARTIR-DEPTO 4 y 6 (Compartir en la tarjeta, no en las filas);
  - EXPLORAR-PASADA 4 (la cabecera dice el total del desglose);
  - EXPLORAR-PORTAL (las opciones de Ordenar);
  - el fixture de TARJETA-ANALIZADA (props que ya no existen).

## Revisión visual

Servidor de desarrollo local, `http://localhost:3011/explorar`, con «Ver lista». Probé sin cuenta y con qa-puertac en las seis medidas: 390×844, 360×740, 1366×650, 1280×610, 1210×615 y 1920×1080.

**Antes:** cabecera de 139 px en el teléfono y 124 px en computador, «Avísame de nuevos» visible, 60 íconos en 30 filas y filas de 130 a 149 px en el teléfono.

**Después**, en las doce combinaciones:
- título «7.223 deptos» en una sola línea y cabecera de 99 px en el teléfono y 89 px en computador;
- sin «Avísame» y con 0 íconos en las filas;
- filas de 110 px: «al precio publicado» vuelve a caber junto al chip;
- Ordenar con «Puntaje · Flujo mensual · Rinde al año (bruto) · Menor precio · Más recientes»;
- filas que siguen con «Te sobran al mes +$87.000»;
- sin scroll horizontal y con la consola sin errores.

Capturas en `docs/franco-operador/capturas-paso6/lista-18-dic/`:
- `antes-lista-{sin,sesion}-{390x844,1366x650,1920x1080}.png`
- `despues-lista-{sin,sesion}-{390x844,360x740,1366x650,1280x610,1210x615,1920x1080}.png`

Falta el iPhone real de Fabrizio.

## Gates

Árbol limpio sobre `dbc2de37`: tsc 0, typecheck de scripts 0, `next lint` entero sin advertencias ni errores, `npm run build` 0, `gate:invierte-b4` verde (limpieza incluida) y banco 57/57, «igual que rojas.json». **El QUICK corrió los 209 tiers; las únicas 2 fallas duras son las de ESTUDIOS**, y por eso no dejó marca.

**La rama no se subió**: el último commit en `origin/claude/recorrido-p1` sigue siendo `fded71c1`.

**⚠ El QUICK sale rojo por ESTUDIOS, que no depende de esta rama.** Lee la base en vivo: con un perfil de estudio en Santiago, `semanal_candidatos` trae 0. Santiago se leyó en bloque por última vez el **08-dic** (8.725 avisos; el 16-dic hubo uno solo) y la ventana del semanal es de 10 días (`VENTANA_CANDIDATOS_DIAS`), así que **hoy, 18-dic, Santiago queda fuera**.

Es el mismo caso que anticipaba el acta del 15-dic de ese tier. No toqué `scraped_properties`, la lectura semanal ni el gate. Sin QUICK verde no hay marca, y **el candado no deja subir la rama** hasta que Santiago se vuelva a leer o se decida qué hacer con ESTUDIOS.

---

# Segunda vuelta (18-dic-2026, tras la revisión)

Fabrizio aprobó los cuatro ajustes y la excepción de «Flujo mensual». El texto para CLAUDE.md queda en la lista del merge y no se editó.

## 1 · ESTUDIOS ya no depende de Santiago

`17d074bd` test(estudios). La consulta en vivo pregunta por las 25 comunas cubiertas (`COMUNAS_DISPONIBLES`) y elige la que más estudios trae dentro de la ventana del semanal. Con ella prueba el perfil de estudio y el de 1D, y **falla solo si ninguna comuna tiene estudios en la ventana**. No toqué la ventana de 10 días (`VENTANA_CANDIDATOS_DIAS`) ni los datos.

- **Rojo** con el código anterior: Santiago, 0 candidatos, 2 fallas.
- **Verde** con el nuevo: Ñuñoa, 16 candidatos, 5 comunas con estudios en la ventana.
- **Mutaciones, las tres rojas y restauradas:** H1, ventana vacía («ninguna de las 25 comunas tiene estudios…»); H2, el estudio pedido como 1D; H3, Santiago fija.

## 2 · El lector abierto y el semanal (solo lectura)

Según el calendario (`src/lib/avisos/lector-abierto/calendario.json` y `noche.ts`), la noche 1 es el día UTC del 15-dic y se repite cada 7. El lector corre de 01:00 a 02:50 UTC, o sea de 22:00 a 23:50 en Chile (horario de verano, UTC−3), la noche anterior al día UTC. `lectura_rutas` muestra leídas las noches 1 (solo 6 rutas), 2, 3 y 4. La última fue el 18-dic a las 02:20 UTC.

| Comuna | Noche | Próxima lectura (hora de Chile) | Hoy en la ventana de 10 días | Última lectura |
|---|---|---|---|---|
| Vitacura | 5 | **hoy viernes 18-dic, 22:00 a 23:50** | 0 | 08-dic |
| La Cisterna | 5 | **hoy viernes 18-dic, 22:00 a 23:50** | 0 | 08-dic |
| Santiago | 6 | sábado 19-dic, 22:00 a 23:50 | 1 | 08-dic en bloque (un aviso el 16-dic) |
| Independencia | 6 | sábado 19-dic, 22:00 a 23:50 | 0 | 08-dic |
| Estación Central | 7 | domingo 20-dic, 22:00 a 23:50 | 0 | 08-dic |
| San Miguel | 7 | domingo 20-dic, 22:00 a 23:50 | 0 | 08-dic |

**Candidatos del correo semanal.** Es `semanal_candidatos` con todas las comunas, todos los dormitorios y sin tope de precio:
- **hoy, con la ventana de 10 días: 4.096**;
- **al 08-dic, con la misma ventana: unos 19.210.**

El 19.210 es una aproximación, porque `scraped_at` se pisa en cada lectura y el estado del 08-dic no se puede reconstruir exacto. Lo calculé con la misma función sobre la base de hoy y la ventana que valía el 08-dic (desde el 28-nov). Lo que se leyó después del 08-dic ya se había leído ese día, así que entra igual.

**El próximo semanal:**
- se **arma el domingo 20-dic** (`semanal-armar`, cada hora de 08:25 a 20:25 en Chile);
- se **envía el lunes 21-dic a las 09:00** de Chile (`semanal-enviar`, 12:00 y 12:30 UTC).

Al armarlo entran las noches 2 a 6, así que Santiago e Independencia llegan, pero **Estación Central y San Miguel no**: su noche 7 empieza el domingo a las 22:00, después del último armado. Tampoco entran las comunas de la noche 1, que la primera vez leyó solo 6 de sus 55 rutas y vuelve el lunes 21 a las 22:00.

```sql
select noche, count(*) rutas, max(ultima_lectura) ultima from lectura_rutas group by noche order by noche;

select comuna, count(*) filter (where scraped_at >= now() - interval '10 days') en_ventana, max(scraped_at)::date ultimo
from scraped_properties where is_active and comuna in ('Santiago','Estación Central','San Miguel','Vitacura','Independencia','La Cisterna')
group by 1 order by 1;

with c as (select array['Santiago','Providencia','Las Condes','Vitacura','Lo Barnechea','Ñuñoa','La Reina','Macul','Peñalolén','La Florida','San Joaquín','Maipú','Pudahuel','Cerrillos','Estación Central','Quinta Normal','Independencia','Recoleta','Huechuraba','Conchalí','Quilicura','Renca','San Miguel','La Cisterna','San Ramón','La Granja','El Bosque','Puente Alto','San Bernardo','Lo Espejo','Pedro Aguirre Cerda','Lo Prado','Cerro Navia','La Pintana']::text[] a)
select 'hoy, ventana 10 dias' cual, count(*) from c, semanal_candidatos(c.a, array[0,1,2,3,4,5], 0, 100000, (now() at time zone 'utc' - interval '10 days')::timestamp, 200000) x
union all
select 'al 08-dic, ventana 10 dias (aprox)', count(*) from c, semanal_candidatos(c.a, array[0,1,2,3,4,5], 0, 100000, timestamp '2026-11-28 12:00', 200000) x;
```

## 3 · Mi perfil

No construí nada. La FASE 0 del encargo aparte está en `docs/franco-operador/paso6-mi-perfil-fase0.md`.

## 4 · El corazón en la tarjeta: inventario y propuesta (todavía no se saca)

El encargo dice «antes de sacarlo, dime», así que la tarjeta **sigue igual**. Solo saqué la captura «antes»: `capturas-paso6/tarjeta-18-dic/antes-tarjeta-{sin,sesion}-{390x844,1366x650}.png`, con 8 corazones y 8 Compartir (uno por tarjeta del carrusel) y Compartir de 32 × 32 con su área de toque.

**Los datos:** `explorar_guardados` tiene **4 filas en total, las 4 de cuentas de prueba** (3 cuentas, entre el 29-oct y el 04-nov). Ninguna persona real guardó nunca nada.

| Dónde se ve o se usa lo guardado | Qué hace hoy | Propuesta |
|---|---|---|
| **El corazón de la tarjeta** (`tarjeta-pin.tsx`, `.ex-iconos`) | Guarda o quita (`POST /api/explorar/guardados`, evento `explorar_guardar`) | **Sale.** Compartir se queda solo en `.ex-iconos`, con su área de toque de 44 px; hay que revisar §14, que hoy mide Compartir y Guardar pegados. |
| **«Guardados» en el inicio** (`dashboard/guardados-casa.tsx`, montado en `dashboard/page.tsx` con `guardadosParaCasa`) | Fila plegada con los guardados, «Ver en el mapa», «Quitar» y «Comparar» de 2 a 4. Solo se dibuja con al menos 1 guardado: hoy no la ve ninguna persona real. | **Sacar la montura del inicio** (y la consulta `guardadosParaCasa` del `Promise.all`). El componente y `lib/explorar/guardados.ts` quedan sin lector: se retiran en un cambio aparte o se conservan, según decidas. Comparar ya tiene sus tres lugares (Mis deptos, /comparar y el mapa). |
| **La vuelta del registro con el motivo «guardar»** (`explorar-cliente.tsx`, `abierto.ts`): sin cuenta, el corazón pide registrarse y al volver guarda | Sin corazón, nada inicia ese camino | **Se queda** el motivo en `MOTIVOS_REGISTRO`, como «avisame», para que un enlace de vuelta viejo no se rompa; solo deja de haber entrada. |
| **El estado del mapa** (`cuenta.guardados` en `portal-servidor.ts` y `alternarGuardado` en el cliente) | Lee los guardados al entrar para pintar el corazón lleno | **Sacar la lectura** junto con el corazón; `alternarGuardado` queda sin llamador y sale. |
| **La ruta `/api/explorar/guardados`** y la tabla | Escritura y lectura | **No se borran** (lo pediste): la ruta queda sin llamador y la tabla con sus 4 filas. |
| **`/dev/guardados`** | Página de desarrollo con datos de muestra | Se queda o se retira con el componente del inicio. |
| **El Historial** | No hay un historial de guardados: el único «Historial» de la app es el de pagos y créditos en /perfil | Nada que cambiar. |
| **Franco (la conversación)** | No lee `explorar_guardados`: todo «guardado» en `franco-conversa` es el perfil guardado (`inv_perfiles`) | Nada que cambiar. |
| **Los correos** | Ningún correo (semanal, aviso inmediato, Invierte) lee los guardados | Nada que cambiar. |

**Pruebas que vienen, en rojo primero:**
- VOCABULARIO §15 pasa a exigir que la tarjeta **no** tenga el corazón y **sí** Compartir;
- §14 vuelve a medir Compartir solo;
- EXPLORAR-PORTAL deja de pedir «el corazón» en la tarjeta;
- el tier del inicio exige que no se monte «Guardados»;
- y una mutación que vuelva a poner el corazón.

Después, la captura «después» en 390 y en computador.
