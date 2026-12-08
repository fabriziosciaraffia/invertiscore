# Franco en el depto · rediseño · FASE 0 de F, G y H

08-dic-2026 · rama `claude/franco-en-el-depto-p1`. Esta fase es solo análisis: no hay código ni llamadas al modelo, y no se aplicó nada en la base.
Las cifras salen de consultas de solo lectura a la base compartida, hechas el 08-dic-2026.

---

## F · Franco recuerda entre visitas

### Cómo está hoy
- La conversación del depto vive en `sessionStorage` (`useConversacion`, `src/app/explorar/asesoria/conversacion.tsx`): se pierde al cerrar la pestaña, y en otro dispositivo no existe.
- `franco_conversaciones` y `franco_turnos` **no existen**: el SQL de la FASE 0 de base-conversacion (2e32ca95) nunca se aplicó.
- La cookie de dispositivo ya existe: `franco_disp` (`src/lib/dispositivo.ts`). La pone el middleware y la usan los topes del regalo.

### Plan
1. **Una conversación por persona y depto.**
   - La clave es la cuenta y el depto, y sin cuenta, el dispositivo y el depto.
   - El depto se identifica por su análisis (informe) o por su aviso (Mis deptos).
   - Si la persona entra a su cuenta en el mismo dispositivo, la conversación del dispositivo pasa a su cuenta (se llena `user_id`), y desde ahí se recuerda por cuenta.
2. **Cada turno se guarda** en `franco_turnos` con el texto ya filtrado, en el mismo punto de la ruta `conversar` donde hoy se arma la respuesta.
   - El filtro es el de siempre (`sinDatos`: correos, RUT y teléfonos). Corre **antes** de escribir: el texto crudo no llega a la base.
3. **El recuerdo es un dato, no prosa.** El código anota en `franco_conversaciones.recuerdo`:
   - la última simulación (pie, plazo, precio o tasa, y el resultado);
   - el último depto comparado;
   - la última pregunta que respondió.
4. **Al volver otro día** (si pasaron más de 6 horas desde el último turno), la bienvenida suma una frase armada por el código desde `recuerdo`, sin el modelo:
   - «La última vez vimos este depto con UF 200 más de pie. ¿Seguimos desde ahí?»;
   - «La última vez lo comparamos con el de Manuel Montt. ¿Seguimos desde ahí?»;
   - «La última vez te expliqué por qué dice COMPRAR. ¿Seguimos desde ahí?».

   Debajo van dos sugerencias: «Sí, sigamos» (repite la simulación con los datos de hoy) y la bienvenida normal.
5. **El hilo se recarga desde el servidor**: los últimos 30 turnos, con scroll. `sessionStorage` queda solo como copia para recargar rápido.
6. **Se borra a los 90 días del último turno**, con un cron diario nuevo, `franco-vencer`. Se salvan las conversaciones que Fabrizio marcó y las que se convirtieron en prueba.
7. **Cuentas de prueba**: `es_prueba` se llena con `es_test_account`. El admin las separa, igual que en los otros paneles.

### SQL (para revisar y aplicar; derivado del de 2e32ca95)

```sql
-- FRANCO RECUERDA ENTRE VISITAS (rediseño del depto, 08-dic-2026). Cada conversación con Franco —la del mapa y la de un depto—,
-- turno a turno. Con cuenta se recuerda por cuenta; sin cuenta, por dispositivo (cookie franco_disp, guardada en hash).
-- El texto se guarda ya filtrado (sin correos, RUT ni teléfonos: prompt.ts › sinDatos corre antes de escribir).
-- Se borra a los 90 días del último turno, salvo las revisadas o convertidas en prueba.
-- Solo el servidor la lee y escribe: RLS sin políticas y sin grants, como las demás tablas internas.

create table if not exists public.franco_conversaciones (
  id uuid primary key default gen_random_uuid(),
  creada_at timestamptz not null default now(),
  actualizada_at timestamptz not null default now(),
  -- Quién: la cuenta, o el dispositivo (sha256 de la cookie franco_disp) si no tiene cuenta. Al entrar, se llena user_id.
  user_id uuid references auth.users (id) on delete cascade,
  dispositivo_hash text,
  sesion_hash text,
  es_prueba boolean not null default false,
  origen text not null default 'mapa' check (origen in ('mapa', 'depto', 'prueba_gratis', 'prueba_pagada')),
  -- De qué depto se habla (origen = 'depto'): el informe (analisis.id) o el aviso (Mis deptos).
  depto_tipo text check (depto_tipo in ('analisis', 'aviso')),
  depto_id text,
  modo text not null default 'libre' check (modo in ('libre', 'guion')),
  peldano_max smallint not null default 1 check (peldano_max between 1 and 5),
  peldano_ultimo smallint not null default 1 check (peldano_ultimo between 1 and 5),
  corte text,
  creo_cuenta boolean not null default false,
  turnos integer not null default 0,
  turnos_modelo integer not null default 0,
  costo_usd numeric(10, 5) not null default 0,
  estado jsonb not null default '{}'::jsonb,
  -- Lo que Franco retoma al volver, anotado por el código, no por el modelo:
  -- {simulacion: {campo, valor, flujo}, comparado: {id, calle}, ultima: 'veredicto' | ..., at}.
  recuerdo jsonb not null default '{}'::jsonb,
  revision text check (revision in ('mala', 'buena')),
  revision_nota text,
  revisada_at timestamptz,
  prueba_id text,
  constraint franco_conversaciones_quien check (user_id is not null or dispositivo_hash is not null),
  constraint franco_conversaciones_depto check ((origen = 'depto') = (depto_tipo is not null and depto_id is not null))
);

create table if not exists public.franco_turnos (
  id bigint generated always as identity primary key,
  conversacion_id uuid not null references public.franco_conversaciones (id) on delete cascade,
  n integer not null,
  creado_at timestamptz not null default now(),
  quien text not null check (quien in ('persona', 'franco')),
  -- {tipo: 'dice' | 'toca' | 'mapa' | 'filtro' | 'abre' | 'quieto' | 'en_depto', ...}
  evento jsonb not null,
  -- Ya filtrado: sin correos, RUT ni teléfonos.
  texto text,
  clasificacion jsonb,
  decision jsonb,
  estado jsonb not null default '{}'::jsonb,
  acciones jsonb not null default '[]'::jsonb,
  modelo boolean not null default false,
  costo_usd numeric(10, 5),
  ms integer,
  unique (conversacion_id, n)
);

alter table public.franco_conversaciones enable row level security;
alter table public.franco_turnos enable row level security;
revoke all on public.franco_conversaciones from anon, authenticated;
revoke all on public.franco_turnos from anon, authenticated;

-- Una sola conversación viva por quien y depto (la que se retoma).
create unique index if not exists franco_conv_depto_cuenta on public.franco_conversaciones (user_id, depto_tipo, depto_id)
  where origen = 'depto' and user_id is not null;
create unique index if not exists franco_conv_depto_disp on public.franco_conversaciones (dispositivo_hash, depto_tipo, depto_id)
  where origen = 'depto' and user_id is null;
create index if not exists franco_conversaciones_fecha on public.franco_conversaciones (creada_at desc);
create index if not exists franco_conversaciones_vence on public.franco_conversaciones (actualizada_at);
create index if not exists franco_conversaciones_revision on public.franco_conversaciones (creada_at desc) where revision is not null;
create index if not exists franco_turnos_conversacion on public.franco_turnos (conversacion_id, n);

-- Plazo de guardado: 90 días desde el último turno, salvo las revisadas o convertidas en prueba. La llama el cron diario franco-vencer.
create or replace function public.franco_conversaciones_vencer()
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare borradas integer;
begin
  delete from public.franco_conversaciones
  where actualizada_at < now() - interval '90 days' and revision is null and prueba_id is null;
  get diagnostics borradas = row_count;
  return borradas;
end;
$$;
revoke all on function public.franco_conversaciones_vencer() from public, anon, authenticated;
grant execute on function public.franco_conversaciones_vencer() to service_role;

-- Al entrar a la cuenta: la conversación del dispositivo pasa a la cuenta. Si la cuenta ya tenía una del mismo depto,
-- gana la de la cuenta y la del dispositivo se borra (sus turnos, en cascada).
create or replace function public.franco_conversaciones_adoptar(p_user uuid, p_disp text)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare movidas integer;
begin
  delete from public.franco_conversaciones d
  where d.user_id is null and d.dispositivo_hash = p_disp and d.origen = 'depto'
    and exists (select 1 from public.franco_conversaciones c
                where c.user_id = p_user and c.origen = 'depto' and c.depto_tipo = d.depto_tipo and c.depto_id = d.depto_id);
  update public.franco_conversaciones set user_id = p_user, actualizada_at = now()
  where user_id is null and dispositivo_hash = p_disp;
  get diagnostics movidas = row_count;
  return movidas;
end;
$$;
revoke all on function public.franco_conversaciones_adoptar(uuid, text) from public, anon, authenticated;
grant execute on function public.franco_conversaciones_adoptar(uuid, text) to service_role;
```

La función `adoptar` es corta y filtra por igualdad sobre una tabla chica. Igual se va a medir contra la consulta (`EXPLAIN ANALYZE`) antes del merge, como pide la regla de las funciones con parámetros.

### Lo decidido en F (Fabrizio, 08-dic-2026) y cómo quedó
1. **Los 90 días se cuentan desde el último turno** (`franco_conversaciones_vencer`, cron `/api/cron/franco-vencer`, `vercel.json` `15 9 * * *`, una vez al día).
2. **Se guarda también la conversación del mapa: es una sola conversación** (una fila por persona, `origen = 'mapa'`; el recuerdo guarda el mapa y cada depto).
3. **Al volver (más de 6 horas), Franco retoma con una frase armada por el código** con lo que guardó el recuerdo, nunca con texto del modelo (`memoria/recuerdo.ts` › `RETOMAR_COPY`).
4. **Nada escrito por la persona entra sin `sinDatos`**, tampoco dentro de los jsonb (`limpio`, recursivo, sobre la fila entera). Prueba en rojo con un correo, un RUT y un teléfono (FRANCO-DEPTO §17.1).
5. **`franco_conversaciones_adoptar` corre al crear cuenta o iniciar sesión** (`api/analisis/claim`, `auth/callback`, `deptos/alta-servidor.ts` y, de red, al leer).
6. Migración aplicada por Claude: `franco_conversaciones_y_turnos` (versión 20261208210545).

---

## G · El informe comprado muestra las fotos y «Lo que ve Franco»

### Cómo está hoy
- «Lo que ve Franco» (`lecturas_franco`) y las fotos (`publicacion_detalle`) **son por aviso** y las ven todos.
  - La revisión se genera con `lecturaDe` (`src/lib/invierte-v2/lectura-franco-servidor.ts`): tope de **60 por hora** entre todos, marca «generando» y reintentos con espera.
  - La publicación se lee por el carril de Invierte (60 pedidos por hora, su bitácora y su fusible). **No gasta el cupo de 30 del mapa.**
- El informe comprado desde el mapa queda unido a su aviso en `guia_analisis (user_id, aviso_id, analysis_id)` y en `input_data.origenAviso`.
  - Así, el informe sabe de qué aviso salió sin tocar `scraped_properties`.

### Costo medido (lecturas guardadas de la versión vigente, v15)

| | US$ por revisión |
|---|---|
| Promedio | **0,19** |
| p90 | **0,33** |

- Tiempo promedio: 36 s.
- La lectura de la publicación son 2 GETs por el proxy, unos 35 KB.
- Las compras de un depto del mapa en los últimos 30 días fueron **23 (máximo 4 en un día)**. De esos avisos, **19 ya tienen una revisión guardada**, porque la revisión es por aviso y se reutiliza.

### Plan
1. **La revisión al comprar.** Cuando `guia/analizar` crea el informe de un depto del mapa (con crédito, no solo al firmar), en segundo plano (`waitUntil`):
   - se lee la publicación por el carril de Invierte, si falta;
   - y se genera la lectura con `lecturaDe`.

   Si el aviso ya tiene una revisión vigente, no se gasta nada.
2. **Tope diario: 20 revisiones nuevas al día** generadas por compras (`config.franco_revisiones_compra_dia`).
   - Con el p90, son US$ 6,70 al día como máximo, cinco veces el máximo diario visto.
   - Cuenta solo las generadas por compras. Las de Invierte siguen con su tope por hora.
3. **Si se alcanza el tope**, la revisión queda pendiente (`lecturas_franco.estado = 'pendiente'` con su origen) y el informe dice: «Todavía no reviso este depto en detalle. Te aviso aquí cuando lo tenga.».
   - El cron de la mañana que ya relee Invierte (`invierte-vigilar`) completa las pendientes del día anterior, dentro del tope del día nuevo.
   - Cuando está lista, el informe la muestra en la siguiente visita. El «aviso aquí» es eso: no se manda un correo.
4. **En el informe**: las fotos y «Lo que ve Franco» van en la portada, con los mismos componentes de la página del depto de Mis deptos.
   - Las ve quien compró el informe, con crédito o con la orden firmada.
   - No las ven el informe de ejemplo ni un informe hecho a mano (sin aviso).
5. **Franco nunca nombra la fuente.** Hay **68 frases con «según la publicación» en 27 de las 30 revisiones guardadas** (6 de las 7 de la v15). La instrucción del modelo lo pide (`lectura-franco.ts:150`).
   - Propuesta: decir **«según quien lo vende»**, que atribuye la afirmación sin nombrar dónde se publicó.
   - Las 68 se corrigen **sin volver a generarlas** (no hay gasto): el saneado de lectura reemplaza «según la publicación» por «según quien lo vende» al leer, y la instrucción cambia para las nuevas.
   - No subo la versión de la instrucción, porque eso regeneraría las 30 revisiones (unos US$ 6).
   - También dicen «según la publicación» dos textos de la página del depto (`depto-flujo.ts:54` y `:63`, «Ubicación aproximada, según la publicación»). Van al inventario de H, porque son textos públicos.

### Lo que falta decidir en G
1. **¿Te sirve «según quien lo vende»?** La otra opción es sacar la atribución y dejar solo lo que se afirma, pero eso presenta como hecho lo que dice quien vende.
2. **¿El tope de 20 al día te parece bien?** ¿Y el comportamiento al alcanzarlo (pendiente hasta la mañana siguiente)?
3. **Para el abogado**: mostrar fotos sin enlazar a la publicación a quien no firmó (ya anotado).

---

## H · Sin enlace a la publicación (va después de G)

### Plan
1. **Compras nuevas**: el informe se marca al crearse (`input_data.origenAviso.sinEnlace = true`, desde el día del cambio). La portada y la franja no dibujan «Ver la publicación».
   - Los informes ya comprados conservan el suyo: no traen la marca.
2. **La conversación**:
   - «¿Dónde queda?» responde con la calle o el sector (de la lectura: `calle`) y el metro más cercano (`findNearestStation`), sin enlace;
   - se retiran las tres salidas `tipo: "publicacion"` de `responder.ts` (líneas 233, 243 y 727) y la mención del botón en el prompt (`prompt-duda-depto.ts:71`).
3. **Los textos públicos no se cambian sin tu OK.** Este es el inventario, con la propuesta:

**Dirección decidida (08-dic-2026):** Franco no entrega el enlace de un depto del mapa a nadie, tampoco en el pop-up «no da» ni en el semanal. La renta corta conserva el suyo hasta tener fotos y revisión (pendiente). Franco no nombra la fuente en ningún texto. **Ningún texto público cambia hasta tu OK.**

| Dónde | Texto hoy | Propuesta |
|---|---|---|
| Aviso antes de analizar (`guia/aviso-analizar.ts:50`) | «Los detalles incluyen **el enlace a la publicación**.» | «Los detalles incluyen **las fotos y lo que ve Franco**.» |
| Ídem, renta corta (`:53`) | «Si da, los detalles incluyen el enlace a la publicación; si no da, no gastas y te mostramos la publicación igual.» | **Pendiente (renta corta)**: se queda hasta tener fotos y revisión. Después: «Si da, los detalles incluyen las fotos y lo que ve Franco; si no da, no gastas.» |
| Ídem, renta corta comprando (`:55`) | «…; si no da, no usas un crédito y te mostramos la publicación igual.» | **Pendiente (renta corta)**, igual que la anterior: «…; si no da, no usas un crédito.» |
| Mapa sin cuenta (`explorar/abierto.ts:88`) | «Crea tu cuenta y revisa por qué es una buena inversión, con **el enlace a la publicación**.» | «Crea tu cuenta y revisa por qué es una buena inversión, con **las fotos y lo que ve Franco**.» |
| Hoja de registro (`explorar/hoja-registro.tsx`, toma el texto de `abierto.ts`) | «…recibe el informe completo, con el enlace a la publicación.» | Sale de la fila anterior; el comentario del archivo se corrige junto. |
| Portada del informe (`PortadaInforme.tsx`) y franja (`FranjaInvierte.tsx`) | «Ver la publicación ↗» | Sin enlace en compras nuevas de renta larga; en su lugar, nada (las fotos y «Lo que ve Franco» ya están en la portada). Los informes ya comprados conservan el suyo. Renta corta: pendiente. |
| Pop-up «no da» (`PopupNoDa.tsx`, desde el mapa y el semanal) | «Ver la publicación ↗» junto a «Analizar igual» | Sin enlace. En su lugar, **la calle o el sector y el metro más cercano** («Queda en Av. Grecia, a 6 minutos del metro Ñuble.»), y «Analizar igual» como única acción. ⚠️ **Este pop-up solo existe en renta corta** (`api/semanal/analizar-str`, `estado: "no-da"`): tu indicación de quitarlo choca con «la renta corta conserva su enlace». Propongo que mande la tuya más específica (el pop-up pierde el enlace) y que el informe de renta corta lo conserve; confírmalo. |
| Semanal, tarjeta de los que no dieron (`semanal-lista.tsx:346`) | «Ver la publicación ↗» | Igual que el pop-up: la calle o el sector y el metro, sin enlace. |
| Informe, nota de la antigüedad (`guia/copy.ts:72`) | «La publicación no dice la antigüedad; Franco supuso 25 años.» | «No sabemos la antigüedad; Franco supuso 25 años.» (la otra, «No pudimos leer la antigüedad…», ya no nombra la fuente). |
| Página del depto (`invierte-v2/depto-flujo.ts:54`) | «Ubicación aproximada, según la publicación. Franco la va a confirmar con quien lo vende.» | «Ubicación aproximada. Franco la va a confirmar con quien lo vende.» |
| Ídem, corto (`depto-flujo.ts:63`) | «Ubicación aproximada, según la publicación» | «Ubicación aproximada» |
| Ídem, rótulo (`depto-flujo.ts:72`) | «Cambios en la publicación» | «Cambios del depto» |
| Ídem, fuente de una respuesta (`depto-flujo.ts:369`) | «Según la publicación» | «Según quien lo vende» |
| Revisión «Lo que ve Franco» (68 frases guardadas, `lectura-franco.ts`) | «…según la publicación…» | «…según quien lo vende…» (saneado al leer, sin regenerar; la instrucción cambia para las nuevas). |
| Conversación, plantillas (`franco-conversa/base/plantillas.ts:320` y `:341`) | «El estado lo reviso cuando inviertes con Franco: ahí leo la publicación completa.» | «El estado lo reviso cuando inviertes con Franco: ahí veo todas las fotos y lo que dice quien lo vende.» |
| Conversación (`responder.ts`, `prompt-duda-depto.ts`) | «Ver la publicación» y «te dejo el botón…» | Calle o sector y metro, sin enlace. |
| Correo de cambios, preencabezado (`email/correos.ts:622`) | «Cambió la publicación de un depto que elegiste.» | El mismo asunto, que ya dice qué cambió (fila siguiente). Con varios deptos: «Cambiaron N deptos que elegiste.» |
| Correo de cambios, asunto genérico (`invierte-v2/cambios.ts:199`) | «Cambió el depto de Ñuñoa que elegiste» | Que diga qué cambió: veredicto → «El depto de Ñuñoa ahora es AJUSTA SUPUESTOS»; al mes → «Cambió lo que pones al mes en el depto de Ñuñoa»; ubicación → «Cambió la ubicación del depto de Ñuñoa». Precio ya lo dice («El depto de Ñuñoa bajó UF 150»). |
| Correo de cambios, sin publicar (`cambios.ts:197-198`) | «…dejó de estar publicado» / «…volvió a publicarse» | «El depto de Ñuñoa ya no está a la venta» / «El depto de Ñuñoa volvió a estar a la venta». |
| Panel de admin (`admin/invierte-v2/[userId]/page.tsx:39`) | «Cambió la publicación» | Sin cambio: es interno. |
| Términos, landing y FAQ | Sin menciones del enlace. | — |

### Lo que falta decidir en H
1. Tu OK, texto por texto, antes de cambiar cualquiera.
2. El choque del pop-up «no da» (solo renta corta) con «la renta corta conserva su enlace».
3. **Pendiente anotado**: el enlace de renta corta sale cuando la renta corta tenga fotos y revisión.

---

## Para el abogado (no frena nada)
- Guardar conversaciones (F).
- Que Franco dé una posición sobre un depto.
- Mostrar fotos sin enlazar a la publicación a quien no firmó (G).
