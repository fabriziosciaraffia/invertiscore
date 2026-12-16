# Regla de Comprar · tanda 9, FASE 0: lo que pones al mes con la tasa (16-dic-2026)

Solo lectura: no se construyó nada. Diseño: `regla-comprar-diseno.md`, tanda 9 (15-dic-2026, aprobada como tanda propia).

## Hoy: quién respeta la tasa elegida y quién no

La tasa elegida en Filtros viaja como `ta` (`tasaElegidaDe`, `src/lib/deptos/estandar.ts`; de 3,0 % a 6,0 %, de a 0,25). Sin `ta`, todo
sale de la noche (pie 20 % o 30 %, 30 años, la tasa del motor).

**Ya la respetan** (calculan con la tasa elegida, en la combinación `pie-plazo-tTasa` de `avisos_evaluados.combos`, guardada 24 horas):
- el mapa y la lista: `/api/explorar` → `universoYCapaCalculados` (`src/lib/explorar/portal-servidor.ts`). Con la regla, la clase sale de
  la noche con la regla (`clasesRegla`) y lo calculado aporta lo que se pone al mes;
- los filtros y los tramos (`tramosDe`, con el flujo de lo calculado);
- el gris por aporte SIN plazo del perfil (`grisPorAporte` sobre `p.flujo` del pin, `explorar-cliente.tsx`);
- la comparación de Franco (`fuenteCifras`, `src/lib/franco-conversa/comparar-mapa-servidor.ts`: con tasa, lee la combinación);
- el «Cambiar» del pop-up (`/api/explorar/recalcular`, sonda con la tasa);
- negociar (`/api/explorar/negociar`).

**La ignoran** (leen la columna de la noche, `COLUMNA_FLUJO_PLAZO` = `flujo_20`, `flujo_20_25`, `flujo_20_20`, `flujo_20_15`):
1. **La tarjeta con un plazo del perfil menor que 30**: `useFlujoPlazo` (`src/app/explorar/tarjeta-pin.tsx`) → `/api/explorar/flujo-plazo` →
   `flujosAPlazo` (`src/lib/explorar/flujo-plazo-servidor.ts`).
2. **Los grises al plazo del perfil**: `grisesAlPlazoDelPerfil` (`src/lib/regla-comprar/perfil-servidor.ts`), que arma `src/app/explorar/page.tsx`.
3. **Guardados**: `src/lib/explorar/guardados-servidor.ts` (por `COLUMNA_FLUJO_PLAZO`).
4. **La tabla de Franco y «sus 3»** (`asesoria-servidor.ts`, columnas de la noche).

Guardados y Franco no conocen la tasa del mapa: es un filtro de la pantalla, no se guarda en la cuenta. Que la tomen es una decisión
de producto (pregunta 1, abajo).

## Lo que tocaría

- Con `ta`, los lectores 1 y 2 piden la combinación del plazo del perfil con esa tasa (`claveComboPortal("ltr", 20, plazo, tasa)`),
  calculándola si no está, igual que el mapa. Sin `ta`, el camino de hoy, sin cambios.
- Con la regla encendida, lo calculado deja de buscar el precio de los Ajustar (`negociarLtr` en `universoYCapaCalculados`): la clase y
  el precio objetivo ya vienen de la regla y no dependen de la tasa. Es lo más caro del cálculo.
- Sin SQL: la clave con tasa ya existe en `combos`.

## Guardas que se reescriben

- REGLA-COMPRAR §12 y §13 (la ruta flujo-plazo y los grises al plazo del perfil).
- ASESORIA (`useFlujoPlazo`).
- EXPLORAR-PORTAL y EXPLORAR-TODOS (la ruta flujo-plazo).
- EXPLORAR, EXPLORAR-TURNOS y EXPLORAR-PASADA-0411, si cambia lo que se calcula con `clasesRegla`.

## Cómo se prueba que con la tasa por defecto todo queda idéntico a hoy

- Sin `ta`, cada lector toma el camino de hoy: una prueba por lector exige la llamada exacta de hoy (la columna de la noche, sin clave
  de combinación), como en la tanda 8.
- La foto de las rutas del mapa (`09-foto-rutas`) sale idéntica con la regla apagada y en prueba.
- Una mutación por lector, verificada en rojo.

## Cuánto pesa (medido el 16-dic-2026, local, solo lectura, sin guardar)

8.550 avisos de Ñuñoa, Santiago y La Florida, con la tasa a 4,5 % contra la del motor (4,14 %):

| | ms | En el parque (~21.000) |
|---|---:|---:|
| Lo que pones al mes (sonda del motor), por depto | **0,68** | ~14 s por combinación, repartidos por comuna (una comuna grande, 2 a 3 s) |
| El precio de un Ajustar (bisección), por Ajustar | **1,24** | 2.734 de los 8.550; ~8 s más en el parque. Con la regla no se calcula |

- La lectura de una comuna grande (1.084 avisos) tarda ~280 ms.
- Con la tasa elegida, la tarjeta y los grises al plazo del perfil necesitan **una combinación más** (la del plazo del perfil): el doble
  de cálculo para quien tiene ese plazo.
- Lo que más pesa son las escrituras en la base, no el cálculo (las tandas de 100 de `guardarCombos`, con el tope de turnos).
- **La diferencia es grande**: a 4,5 %, lo que se pone al mes sube una mediana de **$20.830**. El gris cambia de verdad.

## Preguntas para Fabrizio

1. ¿Guardados y Franco también toman la tasa elegida? Hoy no la conocen.
2. Con la tasa por defecto, la noche calcula con ~4,10 % y el activo con 4,14 % (una diferencia mediana de $4.062 en lo que se pone al
   mes). ¿Se deja así?
