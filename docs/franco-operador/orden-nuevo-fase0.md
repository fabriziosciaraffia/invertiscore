# El orden nuevo · FASE 0 (diagnóstico, 02-dic-2026)

Solo lectura. Worktree `franco-operador`, rama `claude/franco-operador-e1` en `c9c871d3` (igual a master). No se construyó nada, no se escribió en la base. Las cifras de la base salen de SELECT en el proyecto `mxcdyfslbgbipdistmhq` (las consultas van en cada punto).

La decisión: un solo camino con dos tramos. **Tramo 1** (hasta elegir): Franco sobre el mapa. **Tramo 2** (desde que elige): «Mis deptos». **El paso**: «Quiero avanzar con este» en el depto abierto. Láminas: `A-menu.html`, `B-puente-quiero-avanzar.html`, `C-mis-deptos.html` (Downloads/lamina-franco-operador-02dic).

---

## 0. Lo que hay que saber antes de todo (los cinco hallazgos que mandan)

1. **Hoy no hay ni una persona real en Invierte con Franco.** Todas las filas son de prueba: 4 órdenes (2 de cuentas de prueba y 2 con `user_id` nulo, todas `es_prueba = true`), 15 deptos, 3 perfiles, 2 contactos, 6 ofertas, 1 visita, 2 documentos, 12 inscripciones del Pronto; todas de cuentas en `test_accounts`. La lista de acceso (`invierte_v2_acceso`) tiene 3 correos y ninguno es de una cuenta real; `config.invierte_v2_modo = 'lista'` y `config.asesoria_modo = 'lista'`. Consultas al final (§SQL de lectura). **Consecuencia: no hay migración de datos de personas; lo que se rompe es código y pruebas, no deptos de nadie.**
2. **La firma hoy exige el contacto.** `firmar()` corta con `sin-contacto` si no hay fila en `inv_personas` (`src/lib/invierte-v2/servidor.ts:192-193`; la ruta lo devuelve como 409, `src/app/api/invierte-v2/firma/route.ts:32`). Y `inv_personas` tiene `whatsapp`, `permiso_whatsapp_at` y `pie` NOT NULL, con `whatsapp ~ '^\+569[0-9]{8}$'` (leído de `information_schema.columns` y `pg_constraint`). La lámina B pide solo nombres, apellidos y RUT: **retirar el contacto obliga a cambiar `firmar()` o el esquema** (SQL en §7, parte 3). Además los avisos de oferta arman el WhatsApp con ese número (`src/lib/invierte-v2/b4-servidor.ts:84-85`): sin contacto, la tarea del admin sale sin enlace (no se cae, pero se pierde el canal).
3. **Al adoptar el perfil del chat se suman SOLOS los 3 elegidos de la asesoría** (`src/lib/invierte-v2/asesoria-servidor.ts:35-38`, `perfil.elegidos`). Con «Quiero avanzar con este» eso contradice «Mis deptos = solo los que sigue»: la persona elige uno y le aparecen tres. Y al revés: si avanza con un depto que no estaba entre los 3, **la adopción no lo suma** (solo recorre `elegidos`); hoy lo suma la página de contacto → firma → sumar. Hay que cambiar la adopción para que sume solo el depto del botón.
4. **Dos interruptores en lista.** El tramo 1 depende de la asesoría (`accesoAsesoriaDe`, `src/lib/asesoria/acceso-servidor.ts:32-49`: con cuenta, solo cuentas de prueba o dispositivos en la lista) y el tramo 2 de `accesoInvierteV2`. «Quien llega a Invierte sin Franco se manda a Franco» no funciona para quien no tiene la asesoría habilitada: caería en el mapa sin chat. Decisión de Fabrizio: o los dos interruptores pasan a ser uno, o el orden nuevo vive solo dentro de la lista hasta abrirlo.
5. **`/dashboard` lo citan 54 archivos de `src/` y 48 tiers del golden** (`grep -rln "/dashboard" src | wc -l` → 54; `grep -rln "/dashboard" scripts/eval/golden/*.ts` → 48 archivos más runner). El correo semanal, el código de entrada (`DESTINO_POR_DEFECTO = "/dashboard"`, `src/lib/entrar/entrada.ts:22`), el middleware (`src/lib/supabase/middleware.ts:43,68`), el logo (`HeaderFranco.tsx:307`) y la compra (`src/lib/compra/compra.ts:161-162`) caen ahí. **Propuesta: Historial vive en la misma ruta `/dashboard`** (cambia el rótulo y el contenido, no la dirección); mover la URL es una parte aparte, al final y opcional.

---

## 1. Rutas y menú: a qué tramo va cada una

### 1a. Las entradas del menú de hoy

| Dónde | Entrada de hoy | Código | En el orden nuevo |
|---|---|---|---|
| PC, barra | «Seguir con Franco» / «Mi inversión» (si firmó) | `HeaderFranco.tsx:367`; texto y destino en `menu-cliente.ts:17-23` (`/invierte` o `/invierte/base`); estado en `menu-servidor.ts:22-26` | **«Mis deptos»** en la barra, siempre (no solo si firmó) |
| PC, barra | «Dashboard» | `HeaderFranco.tsx:368` | Sale de la barra; «Historial» va en la cuenta |
| PC, barra | «Planes» | `HeaderFranco.tsx:369` | Sale; «Créditos y planes» en la cuenta |
| PC, barra | «Nuevo análisis» | `HeaderFranco.tsx:370` (`CtaAnalizar`) | Sale; botón «Analizar un depto que encontré» en Mis deptos |
| PC, barra | «Mapa» (botón negro) | `HeaderFranco.tsx:372` | **«Mapa»** se queda (en la lámina, la píldora negra marca la pantalla activa) |
| Menú del avatar (PC y celular) | entrada de Invierte | `HeaderFranco.tsx:245` | Sale del menú: «Mis deptos» va en la barra también en celular |
| Menú del avatar | «Mi perfil de inversión» (solo con perfil del chat) | `HeaderFranco.tsx:246`, `URL_MI_PERFIL = "/explorar/perfil"` (`src/lib/asesoria/mi-perfil.ts:23`) | **«Mi perfil de inversión»**, primera, siempre (con perfil o sin él: sin perfil, lleva a Franco) |
| Menú del avatar | «Dashboard» | `HeaderFranco.tsx:247` | **«Historial»** (misma ruta) |
| Menú del avatar | «Nuevo análisis» (solo a 390) | `HeaderFranco.tsx:249` | Sale |
| Menú del avatar | «Planes» | `HeaderFranco.tsx:250` | **«Créditos y planes»** → `/cuenta` (ver 1c) |
| Menú del avatar | «Mi cuenta» | `HeaderFranco.tsx:251` | Se funde en «Créditos y planes» (misma página) |
| Menú del avatar | «Perfil» (`/perfil`) | `HeaderFranco.tsx:252` | Sale del menú (página vieja; ver 1c) |
| Menú del avatar | Tema | `HeaderFranco.tsx:253-259` | La lámina A no lo trae. **Decisión**: se va, o queda bajo «Salir» |
| Menú del avatar | «Cerrar sesión» | `HeaderFranco.tsx:260` | **«Salir»** |
| Menú del avatar | correo arriba | `HeaderFranco.tsx:243` | La lámina pone **nombre y «3 créditos»** (saldo: `leerSaldo`, ya lo usa el dashboard, `src/app/dashboard/page.tsx:125`) |
| Mapa en celular | barra propia del mapa: Filtros, «¿Cómo se calcula?», «Mi perfil de inversión» (solo PC), avatar | `explorar-cliente.tsx:1236-1266`; el header se esconde a <768 (`explorar.css:704`) | Ver §5: la barra del mapa tiene que llevar Mapa · Mis deptos · avatar como la lámina A |
| Páginas de Invierte en celular | cabecera con degradado «Invierte con Franco» + volver | `MarcoInvierte.tsx:45-56` | Se queda para la gestión de cada depto; «← Mi inversión» (`MarcoInvierte.tsx:64-67`, `DetallesInvierte.tsx:36`) pasa a «← Mis deptos» |
| Pie del sitio | «Planes» | `AppFooter.tsx:12` | Sin cambio (es el pie público) |

### 1b. Las rutas

| Ruta | Archivo | Tramo | Qué pasa | Quién apunta a ella hoy |
|---|---|---|---|---|
| `/explorar` | `src/app/explorar/page.tsx` | **1** | Se queda; es la casa del tramo 1 | header (`HeaderFranco.tsx:372`), `destinoInvierte` sin firma (`destino.ts:58`), correos semanales (`api/semanal/clic/route.ts:48`), landing |
| `/explorar/perfil` | `src/app/explorar/perfil/page.tsx` | 1 | **La única página de perfil** («Mi perfil de inversión») | menú (`HeaderFranco.tsx:246`), barra del mapa (`explorar-cliente.tsx:1263`). Hoy exige asesoría habilitada y `tipo_perfil` (`mi-perfil-servidor.ts:61-65`) |
| `/invierte` | `src/app/invierte/page.tsx` | puente | Sigue siendo la dirección única de los correos del flujo (CLAUDE.md). Decide: sin perfil del chat → Franco (`/explorar?asesoria=abrir`, `mi-perfil.ts:29`); con deptos → Mis deptos; sin deptos → el mapa | correos (`correos.ts:603,625,649`), `b4-correo.ts:23`, `explorar-cliente.tsx:1380`, `MarcoInvierte.tsx:66`, redirecciones de todas las páginas de Invierte |
| `/invierte/base` | `src/app/invierte/base/page.tsx` | **2** | **Pasa a ser «Mis deptos»** (lámina C). Ver §3b | `menu-cliente.ts:22`, `URL_BASE` en `destino.ts:46`, `SumarDepto.tsx:41`, `ResultadoOpciones.tsx:114`, `sumar/page.tsx:112`, `preaprobacion/page.tsx:89,92`, `documentos/page.tsx:52`, adopción (`invierte/page.tsx:32`) |
| `/invierte/[avisoId]` (contacto) | `src/app/invierte/[avisoId]/page.tsx` | — | **Se retira** (redirige a la firma o a Mis deptos) | `urlContacto` (`destino.ts:21`): informe (`invierte-v2/informe.ts:15`), asesoría «Seguir con estos deptos» (`asesoria.tsx:73`, `/explorar/perfil/vista.tsx:135`), `sumar/page.tsx:39,41`, `FirmaForm.tsx:60,63,67`. Además la HOJA de contacto (no la página) se abre desde el mapa (`explorar-cliente.tsx:1453`), el semanal (`semanal-lista.tsx:512`, que el dashboard monta en `seleccion-en-casa.tsx:9,40`) y el informe (`FranjaInvierte.tsx:84`) |
| `/invierte/[avisoId]/firma` | `.../firma/page.tsx` | puente | **Se queda, como lámina B** (hoja sobre el depto, sin preguntar lo ya respondido) | `urlFirma` (`destino.ts:27`), `ContactoForm.tsx:76,85`, `destinoInvierte` (`destino.ts:57`) |
| `/invierte/[avisoId]/sumar` | `.../sumar/page.tsx` | puente | **Se queda como el «Quiero avanzar» de quien ya firmó** (hoy «Súmalo a tus opciones»). Su «Revisar mi perfil» va a `/invierte/perfil` (`sumar/page.tsx:52`): cambia a `/explorar/perfil` | `explorar-cliente.tsx:1381` |
| `/invierte/partimos` | `.../partimos/page.tsx` | — | **Se retira** (su botón es «Hacer mi perfil de inversión» → `/invierte/perfil`, `partimos/page.tsx:37`). Ver la orden firmada ya está en Documentos | `destinoInvierte` (`destino.ts:56`), `sumar/page.tsx:42` |
| `/invierte/perfil` | `.../perfil/page.tsx` + `PerfilForm` | — | **Se retira**: redirige a `/explorar/perfil` | `URL_PERFIL` (`destino.ts:34`): `FirmaForm.tsx:100` (a donde cae la firma), `partimos/page.tsx:37`, `MenuBase.tsx:59,92`, `sumar/page.tsx:52` |
| `/invierte/perfil/actualizado` | `.../perfil/actualizado/page.tsx` | — | **Se retira** (dice qué opciones entran al cambiar el perfil; su botón va a las opciones, `VistaActualizado.tsx:44`) | `PerfilForm.tsx:114` |
| `/invierte/opciones` | `.../opciones/page.tsx` + layout | — | **Se retira** (las opciones recomendadas) | `destino.ts:56`, `PerfilForm.tsx:23,114`, `VistaBase.tsx:132` («Comparar todas»), `VistaDepto.tsx:253` («Ver mis opciones»), `VistaActualizado.tsx:44` |
| `/invierte/depto/[avisoId]` y `/oferta`, `/oferta/firmar`, `/contraoferta`, `/visita` | `src/app/invierte/depto/...` | **2** | **No se tocan** (la gestión) | tarjetas de la base (`urlDepto`, `depto-flujo.ts:21`), correos B4 vía `/invierte` |
| `/invierte/documentos`, `/invierte/preaprobacion` | | **2** | Se quedan; «volver» a Mis deptos | `MenuBase`, `VistaBase.tsx:67,78`, correo de preaprobación (`correos.ts:649`) |
| `/dashboard` | `src/app/dashboard/page.tsx` | **Historial** | Cambia el contenido (§3); la ruta se queda | ver hallazgo 5 |
| `/analisis/nuevo-v4` (y `/analisis/nuevo*` por redirect, `next.config.mjs:43-63`) | `src/app/analisis/nuevo-v4/page.tsx` | aparte | Se queda tal cual; entra por «Analizar un depto que encontré» (`CtaAnalizar`, `hrefAnalizar` en `src/lib/cta-analizar.ts:68-72`). **No hay ingreso por enlace hoy** (grep de «enlace/pega» en `formulario-v4` sin resultados): nada que retirar | 23 archivos con `/analisis/nuevo` |
| `/analisis/[id]`, `/analisis/renta-corta/[id]`, `/analisis/comparativa`, `/comparar` | | Historial | Se abren desde Historial; el informe lleva «Quiero avanzar con este» en vez de «Invierte con Franco» (`FranjaInvierte.tsx`) | |
| `/pricing`, `/checkout`, `/payments/return` | | cuenta | Se quedan; «Créditos y planes» llega a `/cuenta`, que enlaza a `/pricing` (`cuenta/page.tsx:116`) | 38 archivos con `/pricing` |
| `/cuenta` (+ `/cuenta/tarjeta`) | | cuenta | **«Créditos y planes»**: ya tiene saldo, compras, plan y baja (`cuenta/page.tsx:25-28`) | menú (`HeaderFranco.tsx:251`) |
| `/perfil` | `src/app/perfil/page.tsx` | — | Página vieja «Mi Perfil» (datos, créditos, pagos, contraseña). Sale del menú; **decisión**: redirigir a `/cuenta` | solo el menú (`HeaderFranco.tsx:252`) y `robots.ts:10` |
| `/deptos`, `/i/[codigo]`, `/semanal`, `/semanal/baja`, `/entrar`, `/registro`, públicas | | entradas | Sin cambio en esta tanda; `/semanal` monta la hoja de contacto (`semanal-lista.tsx:512`) y hay que cambiarle el botón como al mapa | |

### 1c. Cuántas páginas de perfil hay (verificado)

Cuatro sitios distintos, sobre **tres tablas**:
1. `/explorar/perfil` · «Mi perfil de inversión» del chat → `inv_perfiles` (con `tipo_perfil`, solo lo escribe el chat).
2. `/invierte/perfil` · `PerfilForm` de dos pasos → la **misma** fila de `inv_perfiles` (`perfil-servidor.ts:125 › confirmarPerfil`).
3. «Tu perfil de búsqueda» plegado en `/dashboard#perfil` (`PerfilBusquedaCasa`, `dashboard/page.tsx:284`) y en `/cuenta` → `perfil_busqueda` (el del semanal; 169 filas reales: `select count(*) from perfil_busqueda where user_id not in (select user_id from test_accounts)`).
4. `/perfil` · datos de la cuenta (no es de inversión).

Además `perfiles_inversion` (el del wizard, «Franco busca para ti», `dashboard/page.tsx:134`). La decisión pide **una**: `/explorar/perfil`. La adopción y `confirmarPerfil` ya copian comunas y tope a `perfil_busqueda` (`asesoria-servidor.ts:24-28`), así que el semanal sigue leyendo lo suyo; el plegable del dashboard queda como edición del semanal (o se retira con el semanal como seguimiento, §1d).

### 1d. El semanal: de puerta a seguimiento

Hoy el semanal es una puerta: sus clics van a `/dashboard` (`api/semanal/clic/route.ts:48`), a `/dashboard#perfil` (`:96,101,110`), a la selección en casa (`seleccion-casa.ts:40`), a los tres (`:113`) y a comprar (`:115-116`); la selección vive en el dashboard (`SeleccionEnCasa`, `dashboard/page.tsx:277`), con su hoja de contacto de Invierte. Crons: `semanal-armar`, `semanal-enviar`, `semanal-reintento`, `semanal-prechequeo`, `semanal-renta-corta`, `correo-del-dia`, `aviso-inmediato` (`vercel.json:69-94`).
«Seguimiento» no está definido en código. Lo mínimo coherente: (1) sus enlaces a un depto abren el mapa con ese depto (`/explorar?a=…`, que ya existe: `urlVerEnMapa`, `mi-perfil.ts:56`) en vez de la selección del dashboard; (2) «Ajustar» va a `/explorar/perfil`; (3) a quien tiene deptos en Mis deptos, el resumen de sus deptos (eso es seguimiento de verdad, y es nuevo). **Es su propia parte (§7, parte 7) y necesita una decisión de Fabrizio sobre qué dice el correo**; tocarlo antes rompe una decena de tiers (SEMANAL, SEMANAL-SIN-SILENCIO, SEMANAL-STR, SEMANAL-AJUSTES, SEMANAL-SIN-MINIMO, PUERTA-B-*, PRIMERA-SELECCION, RESPALDO-MAPA, CORREOS-RECORRIDO).

---

## 2. Qué se rompe al retirar contacto, perfil de dos pasos y opciones

### 2a. En el código

| Se retira | Rompe | Dónde |
|---|---|---|
| Contacto (página + `ContactoForm` + `HojaContacto` + `POST /api/invierte-v2/contacto`) | La firma (409 `sin-contacto`) | `servidor.ts:192-193` |
| | El WhatsApp de los avisos B4 (sale la tarea sin enlace) | `b4-servidor.ts:84-85` |
| | `FirmaForm` manda de vuelta al contacto si no lo hay | `FirmaForm.tsx:51-68` (`sinContacto`), `:60,63,67` |
| | `/invierte` usa `inv_personas.origen/aviso_origen` para «el contacto a medias» | `invierte/page.tsx:36`, `destino.ts:57` |
| | Sumar sin orden manda al contacto | `sumar/page.tsx:39,41` |
| | El contacto desde la asesoría (deptos de `mas`, pie conocido) | `asesoria-servidor.ts:51-69`, `[avisoId]/page.tsx:32-38`, `asesoria.tsx:73` |
| | El panel `/admin/invierte` lista `inv_personas` | `servidor.ts:392` |
| Perfil de dos pasos (`PerfilForm`, `/invierte/perfil`, `/api/invierte-v2/perfil`, `/invierte/perfil/actualizado`) | La firma cae ahí | `FirmaForm.tsx:100` |
| | `vistaSumar` exige `inv_perfiles` (sin él → Partimos) | `base-servidor.ts:164`, `sumar/page.tsx:42` |
| | «Revisar mi perfil» de sumar y del menú de la base | `sumar/page.tsx:52`, `MenuBase.tsx:59,92` |
| | La adopción vive en la página del perfil y en `/invierte` | `perfil/page.tsx:34`, `invierte/page.tsx:32` |
| | `confirmarPerfil` es quien guarda `preocupaciones` y `monto_preaprobado_uf` (el chat no los pregunta: tabla del `fase0.md` §6) | `perfil-servidor.ts:125` |
| Opciones recomendadas (`/invierte/opciones`, `ResultadoOpciones`, `calcularOpciones`, `elegir`, `invierte_alternativas`) | «Comparar todas» de la base | `VistaBase.tsx:132` |
| | «Ver mis opciones» de la página del depto | `VistaDepto.tsx:253` |
| | «Otras opciones» de la base (`estado = 'opcion'`) | `VistaBase.tsx:117-130`, `leerBase` |
| | «Seguir con este» de un depto que no avanza (`alternativa_aviso_id`) | `depto-flujo.ts:80`, migración `20261128_invierte_etapa3.sql:33` |
| | Los parecidos de «fuera de rango» en sumar (`parecidosQueAlcanzan`) | `sumar/page.tsx:53` (no usa `invierte_alternativas`; usa `perfil-servidor.ts:261`) |
| | El carril lee la publicación «al mostrarse el resultado» (origen de lectura) | CLAUDE.md, tercera excepción; `carril-servidor.ts` |
| | `buscarAlternativas: true` que pone la adopción | `asesoria-servidor.ts:30` |

`invierte_alternativas` (SQL, `20261119_invierte_v2_alternativas_cercanas.sql`) la llaman `alternativas.ts`, `perfil-servidor.ts`, `lectura-franco-servidor.ts` y `puente-perfil.ts` (`grep -rln invierte_alternativas src`). **No se borra la función en esta tanda**: queda sin llamador y se retira en una migración aparte, cuando el código ya no la nombre (regla «retiro: grep tabla+ruta+función»).

### 2b. En las pruebas (tier, archivo, sección, qué hacer)

Método: para cada tier, las secciones (`F("N · …")`) cuyo código lee los archivos que se retiran (grep del nombre del archivo o símbolo y la `F(` siguiente dentro de 40 líneas; awk en el scratchpad). Es una aproximación: **antes de reescribir, cada sección se lee entera**. Las secciones mixtas se reescriben con acta; las que solo fijan lo retirado, se retiran con acta.

**INVIERTE-V2** (`scripts/eval/golden/invierte-v2-catch-test.ts`, `runner.ts:844`)
| § | Qué fija | Qué hacer |
|---|---|---|
| 2 (21 chequeos) | el botón: sin acceso o nuevo → Pronto; con acceso y usado → `setContactoV2` + `HojaContacto` en mapa, semanal y franja del informe (`:190-218`) | Reescribir con acta: la regla de Pronto se queda; la hoja pasa a ser «Quiero avanzar» → firma o sumar |
| 4 | 404 sin acceso de `/invierte/perfil` y de las rutas (`:250-254`) | Reescribir: sacar `/invierte/perfil` y el contacto de la lista |
| 6 (17) | la firma (RUT, casilla, final del texto) y «la casilla de WhatsApp viene marcada» (`:294`) | Mantener lo de la firma; retirar lo de WhatsApp con acta |
| 12 (14) | PC de firma y Partimos con `HeaderFranco` (`:509`), la lista de páginas (`:546`) | Reescribir: Partimos sale, la firma pasa a hoja |
| 13 (18) | fuentes y piezas de Partimos | Retirar lo de Partimos con acta; la parte de fuentes se mantiene sobre las páginas que quedan |
| 14 (20) | indicador de pasos del contacto (`:608`) | Retirar con acta |
| 15 (11) | el contacto del PC como ventana de 480 px, la hoja sin barra (`:666-667`) | Retirar con acta (la regla de alto la hereda la hoja B) |
| 16 | `destinoInvierte` (`:683-699`) | Reescribir con acta: la tabla nueva de destinos |

**INVIERTE-V2-E2** (`invierte-v2-e2-catch-test.ts`, `runner.ts:845`)
| § | Qué fija | Qué hacer |
|---|---|---|
| 2 (15) | validación del perfil de dos pasos (`PerfilForm`, `:180`) | Retirar con acta |
| 3 (30), 4 (9) | las opciones (parten por la de entrada, alcanzan, máximo 6 en `ResultadoOpciones`, `:229-275`) | 3 retirar; 4 reescribir: el máximo de 6 activos sigue en `sumarDepto` (`base-servidor.ts:186`) |
| 5 (7) | `/invierte` firmó→Partimos, perfil→resultado, eligió→base (`:290-303`) | Reescribir con acta |
| 6 (12) | ver gratis: acceso, orden y usado | Mantener (revisar llamadores) |
| 8 (42) | el carril: lee al firmar y **al mostrarse el resultado** | Reescribir: se queda la lectura al firmar y al abrir; sale «resultado» |
| 9 (47), 10 (48) | textos de las láminas del perfil y del resultado | Retirar con acta los de perfil/resultado; mantener los de base/documentos si los hay |
| 11a, 11b | al firmar se cae en el perfil; la franja la primera vez (`:734-744`) | Reescribir: al firmar se cae en Mis deptos (con el depto ya sumado) |
| 11d (15) | el menú: «Seguir con Franco»/«Mi inversión», primera en el PC antes de `/dashboard` (`:757-801`) | **Reescribir con acta**: «Mis deptos» siempre en la barra; la caché del menú se simplifica |
| 12a, 12b, 13c, 14c, 14g, 15e, 16d, 21a | el resultado y sus alternativas («¿Dónde buscamos?», rótulos, «Lo que ve Franco» en el elegido, título calle·metro) | 12a/12b/14c retirar; 13c/15e/16d/21a reescribir donde la regla siga viva en los detalles o en la base (`LoQueVeFranco`, `CuatroCifras` también los usa la base) |
| 19b | la tolerancia de 15 % al sumar | **Mantener** (vive en `rangoSumar`) |
| 19d, 27b | «Lo que ve Franco» y las cuatro cifras | Mantener lo que es de detalles/base; quitar las ramas del resultado |
| 37 | el censo de textos visibles | Recontar después de retirar |

**ASESORIA** (`asesoria-catch-test.ts`, `runner.ts:849`)
| § | Qué fija | Qué hacer |
|---|---|---|
| 15 | el pie conocido en el contacto (`:632-635`) | Retirar la rama del contacto con acta (el cálculo de gastos se mantiene) |
| 19 (10) | «Seguir con estos deptos» lleva al primer depto con los otros en `mas` | Reescribir: el botón de la asesoría pasa a «Quiero avanzar con este» por depto, o se retira |
| 22 (13) | los 3 llegan al contacto en orden; solo de los elegidos (`:764-770`) | Retirar con acta |
| 25 (8) | urgencia vacía en el contacto | Retirar con acta |
| 28 | «Mi perfil de inversión» en el menú (`:993`) | Mantener (cambia la condición: siempre) — reescribir si el predicado exige la condición |

**PUENTE-PERFIL** (`puente-perfil-catch-test.ts`, `runner.ts:854`)
| § | Qué hacer |
|---|---|
| 4.3 (`modoAlternativas` traduce «metro») | Retirar con `invierte_alternativas` |
| 4.5 (el formulario de Invierte muestra «Cerca del metro», `:124`) | Retirar con `PerfilForm` |
| 5.1 (el router `/invierte` adopta el perfil, `:133`) | Reescribir: adopta y suma **solo** el depto del botón |

**HEADER-ÚNICO** (`header-unico-catch-test.ts:160-180`, §6.1): fija «Dashboard» y «Planes» en la barra desde 768, «Nuevo análisis» como enlace, «Nuevo análisis» a 390 en el menú. **Reescribir con acta**: Mapa · Mis deptos · avatar. §6.2 (un solo botón principal) se mantiene; §6.3 (tema en el menú) depende de la decisión del tema.

**ENTRADA-CÓDIGO** (`entrada-codigo-catch-test.ts:194-197`, §3): exige en el menú del avatar «Dashboard», «Nuevo análisis (a 390)», «Planes», «Mi cuenta», «Perfil», el tema y «Cerrar sesión». **Reescribir con acta** al menú de la lámina A.

**PUERTA-B-DASHBOARD** (`puerta-b-dashboard-catch-test.ts:288`): exige el botón «Nuevo análisis» en el dashboard. Reescribir cuando Historial pierda el botón (pasa a Mis deptos).

**CASA, DASHBOARD-VACIO, PRIMERA-SELECCION, RESPALDO-MAPA, SEMANAL-*** : fijan el dashboard como casa (saldo, oferta, selección, informes). **Se mantienen mientras Historial sea `/dashboard` con sus mismas piezas**; cada pieza que salga de Historial se retira con acta en su parte.

**`invierte-v2-alto-sonda.ts`**: mide `/dev/invierte-v2/resultado` (y `?n=4`) y el contacto en `/dev/invierte-v2?estado=…`. Retirar esas medidas; sumar la hoja B y Mis deptos.

**`gate:invierte-b4`** (`scripts/eval/invierte-b4-recorrido.ts`): parte de un depto ya elegido de la cuenta de QA y recorre oferta → contraoferta → aceptar → vencer; no pasa por contacto, perfil ni opciones (lee `inv_ofertas`, `inv_visitas`, `inv_documentos`, `inv_tareas`, `inv_deptos`, `:76-182`). **Se mantiene igual.** Ojo: cuenta tareas `enviar_whatsapp` (`:146`); sin `inv_personas`, la tarea sigue saliendo (sin enlace), así que no debería cambiar, pero se corre en la parte 3 para verlo.

---

## 3. Historial y Mis deptos

### 3a. Historial (lo que hoy es `/dashboard`)

Lo que dibuja hoy, en orden (`src/app/dashboard/page.tsx:240-316`), y de dónde sale:
| Pieza | Datos | En Historial |
|---|---|---|
| Saludo y píldora del saldo | `leerSaldo` (`credit_grants`, `user_credits`), `:125` | Se queda (o pasa al menú: la lámina A ya lo pone) |
| «Nuevo análisis» | `CtaAnalizar`, `:256` | **Sale** (va a Mis deptos) |
| Oferta roja (ticket) | `ticketDeCuentaDisponible`, `:260` | Decisión (es venta) |
| «Invita a alguien» | `:264` | Decisión |
| La selección semanal (mapa + tarjetas) | `cargarSeleccionPagina` (selecciones del semanal), `datosMapaCasa`, `:136,276-277` | Decisión: con el semanal como seguimiento, sale de aquí (§1d) |
| Perfil de búsqueda (plegado) | `perfil_busqueda`, `:284` | Sale: el perfil es uno, `/explorar/perfil` |
| Guardados del mapa (corazón) | `explorar_guardados` (`guardados-servidor.ts:22`), `:289` | **Se queda** (son deptos abiertos/mirados, no seguidos). Hoy 0 personas reales con guardados (`select count(distinct user_id) from explorar_guardados where user_id not in (select user_id from test_accounts)` → 0) |
| Informes realizados | `analisis` (`dashboard-query.ts`; búsqueda y filtros en la URL), con origen Franco o wizard (`origenDeInformes`, `:67`) y AMBAS agrupados | **El corazón de Historial**. 318 análisis reales de 173 personas (`select count(*), count(distinct user_id) from analisis where user_id not in (select user_id from test_accounts)`) |

Los deptos «abiertos» en el mapa son análisis: «Analizar este» crea una fila de `analisis` (`/api/lo-que-sigue/guia/analizar`, `explorar-cliente.tsx:866`), así que ya caen en «Informes realizados». Historial = informes + guardados (+ lo que Fabrizio decida de la selección).

### 3b. Mis deptos (lo que hoy es `/invierte/base`)

- Datos: `inv_deptos` con `estado = 'elegido'` (`leerBase`, `base-servidor.ts:82`); etapa y «lo que sigue» de `depto-flujo.ts` (`etapaDe`, `loQueSigue`, `caminoDepto`). Los chips de la lámina C ya existen: «Te toca a ti» y «Franco está en eso» (`depto-flujo.ts:136`); «Paso N de M» (`depto-flujo.ts:67`).
- **Diferencias con la lámina C que hay que resolver:**
  - La lámina dice «Paso 3 de 5» con **5** barras; `caminoDepto` tiene **6** pasos (`PASOS_CAMINO`, `depto-flujo.ts:410`: confirmado, oferta, visita, acuerdo, promesa, escritura). Decisión de Fabrizio: 5 o 6.
  - La lámina pinta «Te toca a ti» en **rojo** (`#C8323C`); el repo lo pinta ciruela (`tono: "ciruela"`). CLAUDE.md: de la lámina se toman jerarquía y textos, del repo los colores, y el rojo está reservado a cuatro usos. Va en ciruela salvo que Fabrizio diga otra cosa.
  - La lámina no trae «Otras opciones», «Comparar todas», «Buscar en el mapa», la capacidad ni el bloque «Te toca hoy» de la preaprobación (`VistaBase.tsx:56-133`). Lo de la preaprobación tiene que seguir en algún lado (es la etapa `sin_preaprobacion`): en la tarjeta del depto como «Te toca a ti · sube tu preaprobación».
  - La lámina trae la barra de Franco abajo («Pregúntale a Franco por tus deptos»): **el chat no existe fuera del mapa** (`fase0.md` §5). Es la etapa 4 del operador; en esta tanda va sin la barra, o con la barra llevando al mapa con el chat abierto (decisión).
- **Vacío**: quien no tiene deptos ve el título, una línea y «Analizar un depto que encontré» (y un camino a Franco). Hoy la base redirige a `/invierte` sin elegidos (`base/page.tsx:21`): hay que dibujar el vacío.
- **Quién la ve**: hoy solo con acceso a Invierte (`accesoInvierteV2`). La lámina A pone «Mis deptos» para todos. Decisión: entrada para todos (con el vacío) o solo con acceso.

---

## 4. Quien ya tiene deptos en Mi inversión

Conteos (`es_prueba` y `test_accounts` excluidos; consultas en §SQL de lectura):
| Tabla | Reales | Total |
|---|---|---|
| `inv_ordenes` | 0 | 4 (2 de cuentas de prueba, 2 con `user_id` nulo; las 4 `es_prueba`) |
| `inv_deptos` | 0 | 15 |
| `inv_perfiles` | 0 | 3 (1 con `origen = 'asesoria'`) |
| `inv_personas` | 0 | 2 |
| `inv_documentos` | 0 | 2 |
| `inv_ofertas` | 0 | 6 |
| `inv_visitas` | 0 | 1 |
| `invierte_inscripciones` (Pronto) | 0 | 12 |

**No hay nadie que migrar.** Lo que sí hay que decidir para las cuentas de prueba (y para cuando haya personas):
- `inv_deptos.estado = 'opcion'` (las recomendadas) quedan sin pantalla: no se muestran en Mis deptos (solo `elegido`). No hace falta borrarlas; `leerBase` deja de leer `otras`.
- Un depto `elegido` sin etapa sigue en «confirmando» (`depto-flujo.ts:25-28`): sin cambio.
- `no_avanza` con `alternativa_aviso_id`: el botón «Seguir con este» de la alternativa se puede conservar (no depende de `invierte_alternativas` en la lectura; la alternativa ya está guardada) o retirar con las opciones. Decisión.
- Las órdenes firmadas siguen valiendo (una por cuenta y versión): quien ya firmó usa sumar, sin volver a firmar.
- El panel `/admin/invierte` sigue leyendo `inv_personas` (`servidor.ts:392`) y `perfil_busqueda`/`publicadores`: sin cambio, salvo mostrar «sin WhatsApp».

---

## 5. El menú con tres entradas (propuesta sin código)

**Componentes que cambian:**
- `src/components/chrome/HeaderFranco.tsx`: rama con sesión (`:363-375`) y `MenuCuenta` (`:211-265`); `useEntradaInvierte` (`:140-158`) y `usePerfilInversion` (`:163-181`) se simplifican (Mis deptos ya no depende de la firma; Mi perfil de inversión siempre va).
- `src/components/chrome/header-franco.css`: las clases `hf-solo-ancho`/`hf-solo-angosto` (`:143-148`).
- `src/lib/invierte-v2/menu-cliente.ts` y `menu-servidor.ts` y `GET /api/invierte-v2/menu`: dejan de decidir el texto; si Mis deptos es para todos, la consulta solo sirve para el contador o el punto de «Te toca a ti» (opcional).
- `src/app/explorar/explorar-cliente.tsx:1236-1266` (barra del mapa) y `src/app/explorar/explorar.css:700-720`: en celular el header se esconde (`:704`) y la barra lleva Filtros + «¿Cómo se calcula?» + avatar (`MenuCuentaFranco`, `HeaderFranco.tsx:268-272`).
- `src/components/invierte-v2/MarcoInvierte.tsx`: en celular su cabecera con degradado sustituye al header; para la lámina C (Mis deptos con el header de tres entradas) la base deja de usar la cabecera propia.

**Propuesta, fiel a la lámina A:**
- **Una sola banda** (la del header, degradado de la tríada) con: el logo a la izquierda (lleva al Mapa, no al dashboard), y a la derecha **«Mapa» · «Mis deptos» · avatar** con las iniciales. La entrada de la pantalla en que se está va como píldora negra (Ink); la otra, texto blanco sin fondo. Las dos de 44 px de alto (lámina A: `height: 44px`). Igual en celular y en PC (en PC caben con aire; nada de enlaces extra).
- **Avatar → hoja de cuenta** (270 px en celular, anclada arriba a la derecha): arriba el nombre y «N créditos»; filas de 52 px: «Mi perfil de inversión», «Historial», «Créditos y planes», «Salir» (gris). Se cierra con Escape, tocando afuera y al elegir (ya lo hace `MenuCuenta`, `:216-223`).
- **En el mapa, en celular**: la banda de tres entradas **es** la barra de arriba; Filtros y «¿Cómo se calcula?» bajan a una segunda fila o a la hoja de filtros. La lámina A no los muestra: **hay que pedir lámina** o decidir que la segunda fila se queda como está bajo la banda (el riesgo es el alto: el mapa pierde ~52 px en 360 × 740).
- Sin sesión: sin cambio (wordmark, Entrar, «Analizar departamento»).
- El botón principal de cada pantalla sigue siendo uno (HEADER-ÚNICO §6.2): «Mapa» deja de ser el botón principal del header en las demás páginas (hoy es `hf-btn`, `:372`); pasa a ser navegación. Hay que reescribir §6.2 para que cuente el principal de la página y no el del header.

---

## 6. Deptos nuevos (obra nueva): dónde iría el permiso

Hoy un nuevo nunca entra a Invierte v2: `destinoBoton` manda todo lo que no es `usado` a Pronto (`src/lib/invierte-v2/destino.ts:13-15`); las páginas dan 404 (`deptoParaPagina` + `deptoDeEntrada`, `src/lib/invierte-v2/paginas.ts:24-29`); `vistaSumar` lo rechaza (`base-servidor.ts:169`). El botón lo decide `puedeInvertir` (`src/lib/invierte/invierte.ts:92-96`, que ya acepta `nuevo`). El Pronto es `HojaInvierte` (`explorar-cliente.tsx:126,1384`) sobre `invierte_inscripciones`. El chat ya guarda `inv_perfiles.interes_nuevos` (`src/lib/asesoria/perfil.ts:125`).

Dónde iría el paso «permiso para registrarte como cliente en la plataforma del stock» (solo marcado, no diseñado):
- **Decisión de rama**: `destinoBoton` (`destino.ts:13`) devolvería un tercer destino («nuevo») en vez de «pronto».
- **Pantalla**: la misma hoja del puente (lámina B) con otro bloque «Qué firmas» (permiso de registro en vez de orden de visita), montada desde `alInvertir` (`explorar-cliente.tsx:1375-1386`) y desde el informe (`FranjaInvierte.tsx`).
- **Servidor**: junto a `firmar()` (`src/lib/invierte-v2/servidor.ts:190`), una función hermana con su propio documento versionado (como `ordenVigente`/`VERSION_ORDEN`, `src/lib/invierte-v2/orden.ts`) y su tabla o un `tipo` en `inv_ordenes`.
- **Etapas**: `depto-flujo.ts` (`ETAPAS`, `:15`) no sirve para nuevos (no hay visita ni contraoferta con corredor); haría falta otro camino. Fuera de esta tanda.

---

## 7. El orden propuesto, por partes

Cada parte se prueba sola, con su QUICK completo y `next build` en árbol limpio (CLAUDE.md, cierre). Las que tocan Invierte corren además `gate:invierte-b4`.

### Parte 1 · El menú nuevo (sin mover rutas)
- **Entra**: `HeaderFranco` (barra Mapa · Mis deptos · avatar; menú de la lámina A con nombre y créditos), la barra del mapa en celular, «Mis deptos» → `/invierte` (que ya decide), «Historial» → `/dashboard`, «Créditos y planes» → `/cuenta`, «Mi perfil de inversión» → `/explorar/perfil` (o al chat si no hay perfil). Rótulo del header en `/dashboard` «Historial».
- **Tier**: HEADER-ÚNICO §6.1–6.3 y ENTRADA-CÓDIGO §3 reescritos con acta; INVIERTE-V2-E2 §11d reescrito; un tier nuevo **ORDEN-MENU** (las tres entradas, el menú de cuatro filas, sin «Dashboard», «Planes» ni «Nuevo análisis» en el header; verificado en rojo mutando cada una).
- **Riesgo**: bajo en datos; medio en layout del mapa en celular (alto útil a 360 × 740). Revisión visual en las seis medidas (CLAUDE.md). Necesita la decisión del tema y de quién ve Mis deptos. Sin SQL.

### Parte 2 · Mis deptos (la base con la lámina C) y el botón «Analizar un depto que encontré»
- **Entra**: `/invierte/base` con el encabezado y las tarjetas de la lámina C (foto, chip, título, línea, barra de pasos, una frase, un botón negro solo si le toca), el vacío, el botón de contorno a `CtaAnalizar` (origen nuevo `mis_deptos` en `OrigenCTA`), la preaprobación dentro de la tarjeta; sin «Otras opciones» ni «Comparar todas». `MarcoInvierte` sin cabecera propia en la base. El «Nuevo análisis» sale de `/dashboard` (PUERTA-B-DASHBOARD:288 con acta).
- **Tier**: INVIERTE-V2-E2 §14f/§20/§27 donde fijan la base (reescribir con acta); un tier nuevo **MIS-DEPTOS** (chip por etapa desde `loQueSigue`, el paso desde `caminoDepto`, a lo más un botón, el vacío, el botón de análisis); sonda de alto en `/dev/invierte-v2/base`.
- **Riesgo**: medio (cambia la pantalla a la que vuelven todos los correos vía `/invierte`). Necesita la decisión de 5 o 6 pasos. Sin SQL.

### Parte 3 · El puente «Quiero avanzar con este» (firma sin contacto)
- **Entra**: el botón en la tarjeta del mapa (`tarjeta-pin.tsx:414-415`, `BotonInvierte`) y en el informe (`FranjaInvierte.tsx`) con la etiqueta «Quiero avanzar con este»; si no firmó, la hoja B (`/invierte/[id]/firma` como hoja: nombres, apellidos, RUT, «Leer la orden completa», «Firmar y seguir», «Ahora no»); si ya firmó, `sumarDepto` directo (con su rango y su máximo de 6). `firmar()` deja de exigir `inv_personas`, o la crea sin WhatsApp; al firmar **se suma el depto del botón** y se va a Mis deptos. La adopción (`adoptarPerfilAsesoria`) ya no suma los 3 `elegidos`: solo marca la adopción. Sin perfil del chat: el botón lleva a Franco.
- **SQL** (solo si se elige crear la persona sin WhatsApp; la otra opción es que `firmar()` no lea `inv_personas` y no hace falta SQL). Se escribe aquí completo; **no se aplica** (lo aplica Fabrizio):

```sql
-- 2026xxxx_inv_personas_sin_contacto.sql · El orden nuevo, parte 3: la firma ya no pasa por el contacto (lámina B).
-- inv_personas guarda el WhatsApp solo si la persona lo da; la urgencia ya era opcional (20261127_inv_personas_urgencia_vacia).
-- Los CHECK de formato quedan: con NULL no fallan.
alter table public.inv_personas
  alter column whatsapp drop not null,
  alter column permiso_whatsapp_at drop not null,
  alter column pie drop not null;
-- El permiso va con el número: un permiso sin número, o un número sin permiso, no se acepta.
alter table public.inv_personas
  add constraint inv_personas_whatsapp_con_permiso
  check ((whatsapp is null) = (permiso_whatsapp_at is null));
```
  Antes de aplicar: `select count(*) from inv_personas where (whatsapp is null) <> (permiso_whatsapp_at is null);` tiene que dar 0 (hoy las dos columnas son NOT NULL, así que da 0 por construcción).
- **Tier**: INVIERTE-V2 §2, §6 (WhatsApp), §16 reescritos; INVIERTE-V2-E2 §5, §8, §11a; PUENTE-PERFIL §5.1; ASESORIA §19; un tier nuevo **PUENTE-AVANZAR** (sin firma → hoja B sin preguntar lo respondido; con firma → sumar; al firmar queda sumado solo ese depto; sin perfil del chat → Franco; un nuevo sigue en Pronto). `gate:invierte-b4` corre igual.
- **Riesgo**: **alto** — toca la firma (documento legal: versión, huella, PDF y copia no cambian; solo deja de leer el contacto) y el canal de WhatsApp de los avisos. Requiere revisar la orden: hoy su texto no menciona el WhatsApp (verificar en `orden.ts` antes de mergear).

### Parte 4 · Retirar el contacto
- **Entra**: `/invierte/[avisoId]` redirige (a la firma o a Mis deptos); se borran `ContactoForm`, `HojaContacto`, `POST /api/invierte-v2/contacto`, `contactoDesdeAsesoria`, `urlContacto` y sus llamadores (`informe.ts:15`, `asesoria.tsx:73`, `vista.tsx:135`, `sumar/page.tsx:39,41`, `FirmaForm.tsx:51-68`, `semanal-lista.tsx:512`); `destinoInvierte` sin «contacto a medias».
- **Tier**: INVIERTE-V2 §14, §15 y la parte de contacto de §2/§4/§12 retiradas con acta; ASESORIA §15 (rama), §22, §25 retiradas; INVIERTE-V2-E2 §9/§11a donde nombran el contacto. Sonda de alto sin el contacto.
- **Riesgo**: bajo (sin personas reales en esa tabla). Sin SQL (la tabla queda).

### Parte 5 · Retirar el perfil de dos pasos y las opciones; un solo perfil
- **Entra**: `/invierte/perfil`, `/invierte/perfil/actualizado`, `/invierte/opciones` y `/invierte/partimos` redirigen (perfil → `/explorar/perfil`; las otras → `/invierte`); se borran `PerfilForm`, `ResultadoOpciones`, `VistaActualizado`, `calcularOpciones`, `elegir`, `perfilActualizado`, la ruta `/api/invierte-v2/perfil` y `/api/invierte-v2/eleccion`; «Ver mis opciones» (`VistaDepto.tsx:253`) y «Comparar todas» (`VistaBase.tsx:132`) salen; `URL_PERFIL` apunta a `/explorar/perfil` (`MenuBase.tsx:59,92`, `sumar/page.tsx:52`). `/explorar/perfil` deja de exigir `tipo_perfil` para quien tenga perfil de Invierte (o se le pide pasar por Franco). Las preguntas que solo hacía `PerfilForm` (preocupaciones, monto preaprobado) se dejan: el monto sale del documento de la preaprobación (ya es así en la línea de capacidad, `puente-perfil.ts:17-38`).
- **Tier**: INVIERTE-V2-E2 §2, §3, §9, §10, §11b, §12a, §12b, §14c retirados con acta; §4, §13c, §15e, §16d, §21a, §27b, §37 reescritos; PUENTE-PERFIL §4.3 y §4.5 retirados; INVIERTE-V2 §4/§13 (Partimos). Sonda de alto sin el resultado.
- **Riesgo**: medio (es la parte más grande en pruebas: ~150 chequeos de E2 tocan esto). Sin SQL en esta parte. **La función `invierte_alternativas` se retira después**, en su propia migración, cuando `grep -rn invierte_alternativas src scripts` dé solo el catch-test que la vigila:

```sql
-- 2026xxxx_retirar_invierte_alternativas.sql · El orden nuevo: las opciones recomendadas se retiraron en la parte 5.
-- Verificado antes: ningún llamador en src/ (grep) y ninguna llamada en pg_stat_user_functions desde el deploy de la parte 5.
drop function if exists public.invierte_alternativas(uuid, text, numeric, text[], uuid[], integer, integer);
```
  (La firma exacta se lee de `pg_proc` antes de escribirla; la de arriba es la del archivo `20261119_invierte_v2_alternativas_cercanas.sql:9-17`, y la migración `20261127_alternativas_pin_sospechoso.sql` pudo cambiarla: verificar.)

### Parte 6 · Historial
- **Entra**: `/dashboard` con «Historial» como título: informes y guardados; saldo y oferta según decisión; sin perfil de búsqueda (vive en `/explorar/perfil` o en `/cuenta`); la selección semanal según §1d. `/perfil` redirige a `/cuenta`.
- **Tier**: CASA, DASHBOARD-VACIO, PUERTA-B-DASHBOARD, PRIMERA-SELECCION, RESPALDO-MAPA reescritos solo en lo que sale; un tier **HISTORIAL** (qué piezas van y de qué tablas).
- **Riesgo**: medio-alto en pruebas (muchos tiers fijan piezas del dashboard), bajo en datos. Sin SQL.

### Parte 7 · El semanal como seguimiento
- **Entra**: lo que Fabrizio defina (§1d). Como mínimo: enlaces de depto al mapa, «Ajustar» al perfil único, y para quien tiene deptos en Mis deptos el resumen de sus etapas.
- **Tier**: SEMANAL-* y CORREOS-RECORRIDO, con acta.
- **Riesgo**: alto (es el correo con más envíos reales; 169 perfiles de búsqueda reales). Sin SQL previsto.

### (Opcional) Parte 8 · Mover `/dashboard` a `/historial`
Solo si Fabrizio quiere la dirección nueva: redirect 308 en `next.config.mjs` conservando query y hash, y los 54 archivos de `src/` en un barrido. No cambia nada para la persona.

**Por qué este orden**: el menú y Mis deptos (1-2) son visibles y reversibles, y no tocan la firma; el puente (3) es el único riesgo legal y va solo; los retiros (4-5) se hacen cuando ya nada los llama; Historial y el semanal (6-7) tocan los tiers más antiguos y los correos con personas reales, al final.

---

## 8. Decisiones que necesita Fabrizio (antes de la parte 1)

1. ¿Un solo interruptor para el orden nuevo (asesoría + Invierte), o vive dentro de la lista hasta abrirlo? (hallazgo 4)
2. ¿«Mis deptos» para todos con sesión (con el vacío), o solo con acceso a Invierte? (§3b)
3. ¿El tema (claro/oscuro) se va del menú? (§1a)
4. En el mapa en celular, ¿dónde van Filtros y «¿Cómo se calcula?» con la banda de tres entradas? (lámina pendiente, §5)
5. Mis deptos: ¿5 pasos (lámina) o 6 (`caminoDepto`)? El chip «Te toca a ti», ¿ciruela (regla del rojo) o rojo (lámina)? (§3b)
6. La barra de Franco en Mis deptos: ¿fuera hasta la etapa 4 del operador, o lleva al mapa con el chat abierto? (§3b)
7. La firma sin contacto: ¿se pide el WhatsApp en algún momento (para los avisos de oferta), o el canal queda solo en correo? (hallazgo 2, parte 3)
8. Historial: ¿qué pasa con la selección semanal, el saldo, la oferta y «Invita a alguien»? (§3a)
9. El semanal como seguimiento: ¿qué dice y adónde lleva? (§1d)

---

## SQL de lectura usado (solo SELECT)

```sql
-- Totales y cuánto es de prueba
select 'ordenes' k, count(*) total, count(*) filter (where user_id in (select user_id from test_accounts)) en_test, count(*) filter (where es_prueba) es_prueba from inv_ordenes
union all select 'deptos', count(*), count(*) filter (where user_id in (select user_id from test_accounts)), count(*) filter (where es_prueba) from inv_deptos
union all select 'perfiles', count(*), count(*) filter (where user_id in (select user_id from test_accounts)), count(*) filter (where es_prueba) from inv_perfiles
union all select 'personas', count(*), count(*) filter (where user_id in (select user_id from test_accounts)), null from inv_personas
union all select 'documentos', count(*), count(*) filter (where user_id in (select user_id from test_accounts)), count(*) filter (where es_prueba) from inv_documentos
union all select 'ofertas', count(*), count(*) filter (where user_id in (select user_id from test_accounts)), count(*) filter (where es_prueba) from inv_ofertas
union all select 'visitas', count(*), count(*) filter (where user_id in (select user_id from test_accounts)), count(*) filter (where es_prueba) from inv_visitas
union all select 'inscripciones_v1', count(*), count(*) filter (where user_id in (select user_id from test_accounts)), null from invierte_inscripciones
union all select 'acceso_lista', count(*), null, null from invierte_v2_acceso;
-- ordenes 4/2/4 · deptos 15/15/15 · perfiles 3/3/3 · personas 2/2 · documentos 2/2/2 · ofertas 6/6/6 · visitas 1/1/1 · inscripciones 12/12 · acceso 3

select (user_id is null) sin_usuario, es_prueba, count(*) from inv_ordenes group by 1,2;
-- (false, true, 2) · (true, true, 2): las dos que no están en test_accounts tienen user_id nulo (cuenta borrada) y son de prueba

select count(*) from invierte_v2_acceso a join auth.users u on lower(u.email)=lower(a.email)
 where u.id not in (select user_id from test_accounts);                         -- 0
select count(*) from inv_perfiles where origen='asesoria';                      -- 1
select key, value from config where key in ('invierte_v2_modo','asesoria_modo'); -- lista · lista

-- Historial
select count(distinct user_id), count(*) from analisis
 where user_id is not null and user_id not in (select user_id from test_accounts);   -- 173 personas, 318 análisis
select count(distinct user_id) from explorar_guardados where user_id not in (select user_id from test_accounts); -- 0
select count(*) from perfil_busqueda where user_id not in (select user_id from test_accounts);                  -- 169

-- Esquema de inv_personas (para la parte 3)
select column_name, is_nullable from information_schema.columns where table_schema='public' and table_name='inv_personas';
select conname, pg_get_constraintdef(oid) from pg_constraint where conrelid='public.inv_personas'::regclass and contype='c';
```

## Lo que no se pudo verificar

- El texto de la orden de visita (`orden.ts › ordenVigente`) no se leyó entero: falta confirmar que no nombra el WhatsApp ni el contacto antes de la parte 3.
- El mapa de secciones de los tiers (§2b) es por proximidad en el archivo (nombre del archivo leído y la `F(` siguiente); cada sección se tiene que leer entera antes de reescribirla.
- La firma exacta actual de `invierte_alternativas` (pudo cambiar en `20261127_alternativas_pin_sospechoso.sql`); se lee de `pg_proc` antes de escribir el `drop`.
- No se abrió el navegador: nada de este documento es revisión visual.
