# La regla nueva de Comprar · medición (sin construir)

> Rama `claude/regla-comprar-medicion` (sale de `claude/recorrido-p1`). Medición pedida por Fabrizio el 12-dic-2026: la regla del
> activo (`nivel_activo`, `g_empate` en `avisos_evaluados`, cron `activo-avisos`) como veredicto del mapa, con lo que se pone al mes
> en el perfil (láminas 19, 19a y 19b). Nada de este documento cambia código, motor ni base.

## Resumen (5 líneas)

1. FASE 0 terminada: el veredicto o el puntaje se leen en 12 lugares de la lista y en **8 lugares más que la lista no nombra** (abajo).
2. Por la regla del pedido, la medición queda detenida hasta que Fabrizio vea la lista completa.
3. Casi todos los lectores de la lista leen la columna de la noche (`veredicto_20`/`score_20` y familia) por funciones SQL. El
   informe, el cobro, Franco en el depto y el «Cambiar» del pop-up calculan con el motor en vivo.
4. El cambio de regla toca, como mínimo, 13 funciones SQL que filtran por `veredicto_20 = 'COMPRAR'` y la evaluación en vivo del
   informe. *(Verificado leyendo las últimas definiciones de `supabase/migrations` y los llamadores de `src`.)*
5. Los puntos 1 a 8 todavía no se midieron.

## FASE 0 · Quién lee el veredicto o el puntaje

Fuente: «noche» = columna de `avisos_evaluados` escrita por el cron `evaluar-avisos` (`veredicto_20`, `score_20`, `veredicto_30`,
las `_25`, `_20_20`, `_20_15`), casi siempre a través de una función SQL. «En vivo» = el motor corre en la solicitud.
Todo lo de esta tabla está **verificado** leyendo el código de esta rama (14ea7075).

### Los de la enumeración

| Lugar | De dónde lo lee | Qué tendría que cambiar |
|---|---|---|
| Mapa (pines, capas, conteo «convienen») | Noche: `explorar_mapa_todos`, `explorar_mapa`, `explorar_pines`, `explorar_universo_liviano` (`portal-servidor.ts`, `servidor.ts`); el conteo de la noche lo guarda el cron `evaluar-avisos` (`convienen-guardado.ts`) | Las funciones pasan a filtrar y colorear por `nivel_activo`; el gris por aporte del perfil es nuevo (hoy no existe); quitar el puntaje del pin y de la leyenda |
| Tarjeta del pin | Noche (las mismas funciones) y **en vivo** cuando la persona cambia pie o plazo: `/api/explorar/recalcular` (sonda del motor) | La tarjeta muestra Comprar sin puntaje y el costo mensual siempre; la sonda en vivo tendría que devolver el nivel de la regla, no el veredicto del motor |
| Comparación del mapa | Noche o en vivo según la fuente (`franco-conversa/comparar-mapa-servidor.ts`: `veredicto_${suf}` / recálculo) | La fila «Veredicto» deja el «· 85»; la frase de quién gana (`quienGana`) ordena hoy por clase y por score |
| Franco en el mapa | Noche: `asesoria_candidatos` (`asesoria/servidor.ts`, `franco-conversa/datos-servidor.ts`) | La función filtra `veredicto_20 = 'COMPRAR'` (y `_25`, `_20_20`, `_20_15`): pasa a `nivel_activo`; la TIR aparece como «Ganancia al año (TIR)» donde Franco la explica |
| Franco en el depto | En vivo: lee los `results` del informe (`franco-conversa/depto/depto-abierto.ts`) | Sigue al informe (punto 4) |
| Sus 3 | Noche: `asesoria_candidatos` (`/api/asesoria/tres`) | Igual que Franco en el mapa; ordena por score: decidir el orden sin puntaje |
| Guardados | Noche: `veredicto_20`, `score_20`, `flujo_20` (`explorar/guardados-servidor.ts`) | La fila y la comparación dicen «Comprar · 84»: sin puntaje; el gris por aporte |
| Semanal | Noche: `semanal_candidatos`, `semanal_candidatos_str` (ordenan por `score_20`/`score_30`); los ítems guardan veredicto y score; correo `email/correo-semanal.ts` | Orden y filtro por la regla; el correo dice el veredicto y el flujo |
| Aviso inmediato | Noche: `inmediato_candidatos`, `inmediato_candidatos_str`; correo `email/correo-inmediato.ts` | Igual que el semanal |
| Guía | Noche: `guia_candidatos` (`guia/guia-servidor.ts`); «Analizar este» en vivo | Filtro por la regla; el cobro (abajo) |
| Invierte con Franco | Noche: `veredicto_20`/`score_20` en `invierte-v2/perfil-servidor.ts`, `depto-servidor.ts`, `vigilancia-servidor.ts`, `lectura-franco-servidor.ts`, `invierte/invierte-servidor.ts`; `invierte_alternativas` (`ev.veredicto_20 = 'COMPRAR'`) y `deptos_candidatos` | Las alternativas y la vigilancia pasan a la regla; decidir si la vigilancia avisa por cambio de nivel |
| Informe | En vivo: el motor con el financiamiento de la persona (`results.veredicto`, `francoScore`) | Punto 4: que no contradiga al mapa |
| Cobro | Mezcla: lo mostrado (noche o pantalla) contra el veredicto de hoy con el mismo cuerpo, en vivo (`guia/cobro-mostrado.ts`, `analizar-una-vez.ts`, `semanal-str.ts`) | Si el mapa pasa a la regla y el informe no, el aviso de cambio y la devolución saltarían en masa (punto 4) |

### Los que la enumeración no nombra (por esto se detiene la medición)

| Lugar | De dónde lo lee | Qué tendría que cambiar |
|---|---|---|
| **/deptos y la primera selección** (puerta B: `PrimeraSeleccion.tsx`, `/api/deptos/alta`, `/correo`, `/entrar`, `/google`, `/respuesta`, `auth/callback`) | Noche: `deptos_candidatos`, `deptos_conteo` (`deptos/servidor.ts`); `deptos/primeros-servidor.ts` ordena por score | Filtro, conteo y orden por la regla |
| **Landing** (el número del hero, «cuántos convienen») | Noche: el conteo que guarda el cron (`landing-vivo.ts` › `convienen-guardado.ts`) | El número cambia con la regla |
| **El inicio del dashboard** («sin oferta», mapa de la casa) | Noche: `deptos_conteo` (`casa/sin-oferta-servidor.ts`), `explorar/servidor.ts` (`casa/mapa-casa-servidor.ts`) | Conteo por la regla |
| **El enlace compartido de un depto** (`/explorar` con enlace, vista previa) | Noche, con caché de diez minutos (`explorar/compartir-servidor.ts`, `compartido-hoja.tsx`, `compartido-caido.tsx`) | La hoja dice el veredicto y el puntaje |
| **La capa Negociar** | Noche: `explorar_negociar` (`veredicto_20`/`_30`, `score`) | Punto 6: qué es Ajustar con precio objetivo |
| **Avísame / cuenta / abierto del mapa** (`/api/explorar/avisame`, `/cuenta`, `/abierto`) | Noche, por `portal-servidor.ts` | Siguen al mapa |
| **Publicadores** (`/admin/invierte`, cron `relleno-publicadores`) | Noche: `recontar_publicadores` y `relleno_publicadores_candidatos` cuentan y ordenan «los que convienen» por `veredicto_20`/`score_20` | Interno: el orden del relleno y la cifra del panel cambian |
| **El cierre de bajas** (cron `evaluar-avisos`, `backfill-toctoc`, `scrape-unidades-nuevas`) | Noche: `cerrar_bajas` lee `veredicto_20`/`_30`/`score_20` | Revisar qué guarda de la fila que se da de baja |

El informe de cada persona (dashboard, PDF, correo «tu análisis está listo») lee el veredicto del informe, no el del mapa: va con el
punto 4.

## Puntos 1 a 8

Pendientes: la medición sigue cuando Fabrizio confirme la lista de arriba.
