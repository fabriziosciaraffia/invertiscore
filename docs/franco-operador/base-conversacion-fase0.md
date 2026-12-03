# Franco: base de la conversación — FASE 0 (solo análisis)

> 03-dic-2026. Cero llamadas al modelo en esta fase: todo sale de leer el código de master (2504e639) y de la rama
> `claude/franco-operador-e1` (cb6dc16f, 6e2fd9da, 0c3fed16). Nada construido, nada aplicado.

## 0. Lo que encontré antes de responder

1. **En master el guion ya lo lleva el código**, no el modelo. `src/lib/asesoria/recorrido.ts` deduce la pregunta en
   curso de las respuestas (`preguntaActual`), arma el acuse (`acuseDe`) y el «Volvamos a…» (`REENCAUCE`). El modelo solo
   contesta las dudas sueltas y no puede mover el guion. El problema es que el código lleva **un guion fijo, en un orden
   fijo**: la persona tiene que contestarlo para que pase algo, y cada duda termina en «Volvamos a…» aunque la persona
   haya pedido otra cosa.
2. **Donde el modelo empezó a decidir el flujo es en la e1.** Con herramientas, el modelo elige mover el mapa, anotar un
   dato desde una frase, proponer zonas y poner botones (`operador.ts` › `HERRAMIENTAS`, bucle en `turno.ts`). Eso fue lo
   que arrastró a la persona: el modelo quedó a cargo de qué hacer, y el guion de master seguía corriendo por debajo con
   su propio orden.
3. Así que el cambio no es «sacarle el guion al modelo», sino **reemplazar el guion fijo por un estado con objetivo**: el
   código sabe qué quiere la persona (el peldaño), qué datos tiene y qué está mirando, y de ahí deduce el paso siguiente.
   El guion de master queda como un caso particular: el de quien toca «Empezar» (conversación 2).
4. La e1 toca `mapa-explorar.tsx` (54 líneas), que master acaba de cambiar a fondo con el mapa fluido (canvas con margen,
   proyección propia). Su cambio (`zona`: círculo de la estación, borde de la comuna) no se puede traer tal cual: se
   rehace sobre el mapa nuevo.

---

## 1. Qué se conserva de la etapa 1, qué se rehace y qué se bota

| Pieza de la e1 | Destino | Por qué |
|---|---|---|
| `operador-comandos.ts`: `Comando` `mostrar` / `tres` / `boton`, `validarComando`, textos de la barra y del chip | **Se conserva** | Son las acciones sobre el mapa. Ahora las emite la decisión del código, no el modelo. |
| `Comando` `anotar` | **Se rehace** | Anotar deja de ser un comando que pide el modelo: lo hace el código al clasificar lo que dijo la persona, dentro del estado. |
| `operador.ts`, el cálculo puro: `buscarLugar`, `COMUNAS_FUERA`, `enLugar`, `medirZona`, `vecinas`, `alternativa`, `etiquetaZona`, `comandoMostrar`, `opcionesAfinar`, `filaComparacion`, `opcionesPropuesta` | **Se conserva** | Es justo lo que el código necesita para decidir: cuántos convienen en una zona, cuántos le alcanzan, qué vecina rinde parecido (conversación 1, Los Leones). |
| `operador.ts` › `HERRAMIENTAS`, `ejecutarHerramienta` como herramientas del modelo, `MAX_VUELTAS_HERRAMIENTA` | **Se bota** | El modelo ya no elige herramientas. `ejecutarHerramienta` se reaprovecha como función del código (misma lógica, la llama `decidir`). |
| `turno.ts`: bucle de herramientas, `tool_choice`, propuesta y comparación armadas por el modelo | **Se bota** | El turno nuevo recibe estado + decisión y devuelve texto. Sin herramientas, sin bucle. |
| `turno.ts`: controles por código (largo, cifras repetidas, voseo, promesas, «rinde» como verbo, lugar «fuera» en la primera frase) | **Se conserva** | Siguen valiendo para lo que redacte el modelo. |
| `criterio.ts` › `PIDE_FILTRO`, `NEGATIVA_AL_PEDIDO` | **Se conserva, cambia de lugar** | Pasan a ser parte del clasificador de la frase de la persona (código), no parches del prompt. |
| `criterio.ts` › `sinPreguntaFinal` | **Se bota** | La pregunta del final la pone la decisión; el modelo ya no escribe una. |
| `prompt.ts`: regla «EL MAPA», campo `propuesta` del esquema, `textoPaso` con el guion a medias, `LIMITE_MS` 12 s | **Se rehace** | El prompt nuevo explica la decisión que tiene que redactar; vuelve a 8 s porque no hay herramientas. |
| `topes-servidor.ts` › `topeCosto` (US$ 0,50 por dispositivo al día) | **Se conserva** | Vale igual. |
| `datos-servidor.ts` › `operador: {universo, uf, perfil}` | **Se conserva** | `decidir` necesita el universo y la UF. |
| `preguntar/route.ts`: `respondidas`, `vista`, `propuestas`, `tresVistos`, el evento `buscando` | **Se rehace** | Todo eso pasa a ser el estado de la conversación (§2), que viaja entero. |
| `asesoria.tsx`: `vistaFranco`, `aplicarComando`, `volverDeVistaFranco`, pastilla «13 deptos cerca de X / ← Volver a mis N», barra del operador, `MensajeSuelto` con tabla y botones | **Se conserva** | Es la pantalla de las acciones. Cambia quién las dispara. |
| `asesoria.tsx`: `dudaCerrada` + `cerrarDuda` + reencauce automático, `respondidasOperador` | **Se rehace** | «Volvamos a…» lo decide el código con la regla nueva (solo si la duda era sobre la misma pregunta). |
| `mapa-explorar.tsx` › prop `zona` (círculo de la estación, borde de la comuna) | **Se rehace** | Mismo comportamiento, sobre el mapa nuevo de master. |
| Tier `franco-operador-catch-test.ts` | **Se conserva en parte** | §1 lugares, §2 conteos, §4 lo reservado, §5 comandos, §6 topes de costo y §7 «rinde» siguen. §3 «cuándo propone» y §8 prompt se reescriben contra `decidir`. |
| Casos del set O01–O05, T13–T20 | **Se rehacen** | Los O pasan a ser guiones de la capa gratis (§3); las tramposas quedan en el set del chat. |
| `docs/franco-operador/orden-nuevo-fase0.md` | **Se conserva como referencia** | Habla de Mis deptos; sirve para la conversación 6. |

**Cómo se trae:** la e1 no se mergea. Se abre una rama nueva desde master y se traen las piezas que se conservan,
archivo por archivo. La e1 queda como archivo.

---

## 2. Dónde vive el estado y qué forma tiene

### 2a. La forma

Un objeto, versionado, que el código actualiza en cada evento. Es el mismo en el navegador y en el servidor (módulo puro
compartido, `src/lib/franco-conversa/estado.ts`).

```ts
type Peldano = 1 | 2 | 3 | 4 | 5;
// 1 saber cuánto le alcanza · 2 ver sus deptos · 3 quedarse con pocos · 4 abrir uno · 5 avanzar con uno

type ClaveDato = "renta" | "pie" | "edad" | "deudas" | "tipoRenta" | "compra" | "renta2" | "tipoRenta2"
  | "financiamiento" | "preaprobado" | "experiencia" | "plata";

/** De dónde salió un dato: lo dijo, tocó una opción, lo hizo en la pantalla, o lo supuso Franco. */
type Fuente = "dicho" | "opcion" | "accion" | "supuesto";

interface Dato<T> { valor: T; fuente: Fuente; turno: number }

interface EstadoConversacion {
  v: 1;
  modo: "libre" | "guion";                // «guion» solo si tocó Empezar (conversación 2)
  peldano: Peldano;                       // dónde está ahora
  peldanoMax: Peldano;                    // hasta dónde llegó
  perfil: Partial<Record<ClaveDato, Dato<string | number>>>;
  tope: { tipo: "ninguno" } | { tipo: "estimado" | "afinado"; uf: number; limita: "pie" | "renta" | "deudas"; supuestos: ClaveDato[] };
  mirando: {
    lugar: null | { tipo: "comuna" | "estacion"; id: string; nombre: string };
    filtro: { dormitorios?: number[]; maxUF?: number; solos?: boolean };
    deptoAbierto: string | null;
    deptosAbiertos: string[];             // las tarjetas que abrió (cuenta como actividad y como interés)
    tresMostrados: string[];              // ids de los 3, si ya se mostraron
  };
  preguntaAbierta: null | { tipo: "dato"; clave: ClaveDato } | { tipo: "propuesta"; peldano: Peldano; que: string }
    | { tipo: "filtro" } | { tipo: "aviso" };
  propuestas: Partial<Record<Peldano, { turno: number; respuesta: "si" | "no" | null }>>;
  avisoOfrecido: null | { turno: number; respuesta: "si" | "no" | null };   // conversación 5
  infoSeguidas: number;                   // respuestas seguidas de pura información (punto muerto a las 2)
  cuenta: boolean;
  turno: number;
}
```

Notas sobre la forma:

- **Lo que hizo la persona cuenta como respuesta** (`fuente: "accion"`): si eligió 2 dormitorios en la hoja de filtros, el
  filtro lo tiene y Franco no lo pregunta; si movió el mapa a Ñuñoa, `mirando.lugar` es Ñuñoa y no se pregunta «¿dónde
  buscamos?».
- **El tope dice qué supuso**: el estimado guarda `supuestos: ["edad", "deudas", "tipoRenta", "financiamiento"]`; la
  tarjeta lo dice. El afinado guarda los que siguen supuestos (por ejemplo `tipoRenta` si nunca se habló de boletas, duda 4).
- **Nada de esto tiene ids ni cifras de un depto que viajen al modelo.** El modelo recibe agregados, igual que hoy
  (regla de lo reservado de la e1, §4 de su tier).

### 2b. Dónde vive

- **En el navegador**, en sessionStorage (`franco_conversacion`), como hoy el hilo. Sirve para recargar sin perder nada.
- **En el servidor manda**: cada evento va a la ruta con el estado anterior; la ruta corre `decidir` (función pura),
  devuelve el estado nuevo, la decisión, el texto y las acciones del mapa, y **guarda el turno**. El navegador nunca
  inventa un paso: si el servidor no responde, la pantalla repite la última decisión.
- **En la base**, para leer las conversaciones (pieza 2) y convertirlas en prueba. Hoy no se guarda nada de eso
  (§2d). SQL abajo.

### 2c. SQL (para revisar; no aplicado)

```sql
-- FRANCO: BASE DE LA CONVERSACIÓN (FASE 0, 03-dic-2026; no aplicada). Cada conversación del chat de la asesoría, turno a turno,
-- con el estado que decidió el código al lado. Para leerlas en /admin/asesoria/conversaciones, marcarlas como malas y
-- convertirlas en prueba. Sin datos de la persona: la sesión va en hash; el texto se guarda ya pasado por prompt.ts › sinDatos
-- (sin correos, RUT ni teléfonos). Se liga a la cuenta solo si la persona la crea en esa conversación (duda 7). Solo el
-- servidor la lee y escribe: RLS sin políticas y sin grants, como las demás tablas internas.

create table if not exists public.franco_conversaciones (
  id uuid primary key default gen_random_uuid(),
  creada_at timestamptz not null default now(),
  actualizada_at timestamptz not null default now(),
  sesion_hash text not null,
  user_id uuid references auth.users (id) on delete set null,
  es_prueba boolean not null default true,
  origen text not null default 'mapa' check (origen in ('mapa', 'prueba_gratis', 'prueba_pagada')),
  modo text not null default 'libre' check (modo in ('libre', 'guion')),
  peldano_max smallint not null default 1 check (peldano_max between 1 and 5),
  peldano_ultimo smallint not null default 1 check (peldano_ultimo between 1 and 5),
  -- Dónde se cortó: la última decisión antes de que dejara de responder (proponer_peldano, pedir_dato, ...).
  corte text,
  creo_cuenta boolean not null default false,
  turnos integer not null default 0,
  turnos_modelo integer not null default 0,
  costo_usd numeric(10, 5) not null default 0,
  estado jsonb not null default '{}'::jsonb,
  -- La lectura de Fabrizio.
  revision text check (revision in ('mala', 'buena')),
  revision_nota text,
  revisada_at timestamptz,
  -- Si se convirtió en guion de prueba: su id en scripts/eval/franco-conversa/guiones/.
  prueba_id text
);

create table if not exists public.franco_turnos (
  id bigint generated always as identity primary key,
  conversacion_id uuid not null references public.franco_conversaciones (id) on delete cascade,
  n integer not null,
  creado_at timestamptz not null default now(),
  quien text not null check (quien in ('persona', 'franco')),
  -- Lo que pasó: {tipo: 'dice' | 'toca' | 'mapa' | 'filtro' | 'abre' | 'quieto', ...}. 'quieto' = los segundos sin tocar ni escribir.
  evento jsonb not null,
  texto text,
  -- Cómo lo clasificó el código (datos que anotó, lugar, filtro, duda, cierre, sí/no) y si hizo falta el modelo para entenderlo.
  clasificacion jsonb,
  decision jsonb,
  estado jsonb not null,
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

create index if not exists franco_conversaciones_fecha on public.franco_conversaciones (creada_at desc);
create index if not exists franco_conversaciones_sesion on public.franco_conversaciones (sesion_hash, creada_at desc);
create index if not exists franco_conversaciones_revision on public.franco_conversaciones (creada_at desc) where revision is not null;
create index if not exists franco_turnos_conversacion on public.franco_turnos (conversacion_id, n);

-- Plazo de guardado (duda 7): se borran a los 90 días, salvo las marcadas o convertidas en prueba. La llama un cron diario.
create or replace function public.franco_conversaciones_vencer()
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare borradas integer;
begin
  delete from public.franco_conversaciones
  where creada_at < now() - interval '90 days' and revision is null and prueba_id is null;
  get diagnostics borradas = row_count;
  return borradas;
end;
$$;
revoke all on function public.franco_conversaciones_vencer() from public, anon, authenticated;

-- Los 40 segundos del punto muerto, en config (texto, en segundos; ausente → 40).
insert into public.config (key, value, updated_at) values ('franco_punto_muerto_s', '40', now()) on conflict (key) do nothing;
```

`franco_preguntas` sigue igual: cuenta los topes por dispositivo y su pantalla de «sin respuesta» no se toca.

### 2d. Qué se guarda hoy de cada conversación y qué falta

| | Hoy | Falta para la pieza 2 |
|---|---|---|
| Pregunta de la persona | `franco_preguntas.pregunta`, **solo si Franco no tuvo respuesta firme** | Todas, ya sin datos personales |
| Respuesta de Franco | **No se guarda** | Toda |
| Lo que la persona tocó (opciones, guion) | Solo en sessionStorage del navegador; PostHog recibe `asesoria_paso` sin montos | En el turno |
| Lo que hizo en el mapa (zona, filtro, tarjetas) | Nada ligado a la conversación | En el turno, como evento |
| El estado en cada turno | No existe | `franco_turnos.estado` |
| Si creó cuenta | PostHog `asesoria_cuenta_creada`, sin ligar al chat | `creo_cuenta` + `user_id` |
| Peldaño al que llegó / dónde se cortó | No existe | `peldano_max`, `corte` |
| Costo | `franco_preguntas.costo_usd` por pregunta | Por conversación |
| Perfil | `inv_perfiles`, solo si cierra con cuenta | Igual, más el perfil a medio armar dentro del estado |

### 2e. La pantalla del admin (pieza 2)

`/admin/asesoria/conversaciones`, dentro de lo que ya existe en `/admin/asesoria`:

- **Lista**: fecha, peldaño al que llegó (1–5, con su nombre), dónde se cortó (la última decisión: «propuso abrir uno»,
  «pidió el pie», «dijo que no al aviso»), si creó cuenta, turnos, costo, y un filtro por marcadas. Sin las de prueba por
  defecto.
- **Al abrir una**: los mensajes en dos columnas. A la izquierda, la conversación como la vio la persona (con las
  acciones en pantalla entre paréntesis, como en el documento de Fabrizio). A la derecha, por turno: cómo se clasificó lo
  que dijo, el estado (peldaño, datos con su fuente, tope, qué mira, pregunta abierta, propuestas) y la decisión.
- **«Marcar como mala»**, con nota: escribe `revision`, `revision_nota`, `revisada_at`.
- **«Convertir en prueba»**: arma el guion de la capa gratis con los eventos de la persona y, como lo esperado, las
  decisiones que **Fabrizio corrige** en ese momento (por defecto, las que tomó el código). Lo guarda como archivo
  descargable para sumarlo al repo (`scripts/eval/franco-conversa/guiones/<id>.json`) y anota `prueba_id`. No escribe en el
  repo desde producción.

---

## 3. Cómo decide el código el paso siguiente

### 3a. Las dos funciones

1. **`clasificar(texto, estado) → Clasificacion`**: lee la frase de la persona **con código**.
   - Montos (`leerMonto`, ya existe: «3 millones», «30 millones», «2,5 palos»).
   - Edad (número entre 18 y 90 cuando la pregunta abierta es la edad o cuando dice «años»).
   - Tipo de renta (contrato, boletas, las dos), «no tengo» / «sí» para deudas.
   - Lugar (`buscarLugar`: comunas, estaciones, fuera de cobertura).
   - Filtro (`PIDE_FILTRO`: dormitorios, precio máximo, que se paguen solos) y filtros que no existen (estacionamiento,
     piso, terraza, bodega).
   - Sí / no a una propuesta, incluido «ya», «dale», «prefiero mirar primero», «lo voy a pensar», «no por ahora».
   - Cierre («ok», «gracias», «ok, gracias»).
   - Duda (lo que queda: una pregunta que no es ninguna de las anteriores).
   Una frase puede traer varias cosas: «Con contrato. Oye, y en Ñuñoa cuánto cuestan?» = `tipoRenta: contrato` + `lugar:
   Ñuñoa` + `duda: precio en la zona`. Si el código no entiende la frase, el modelo **extrae** (no decide): devuelve las
   mismas casillas en JSON, en la misma llamada que contesta la duda (duda 2).
2. **`decidir(estado, evento) → { estado, decision }`**: pura, sin red. Aplica lo clasificado al estado y elige **una**
   decisión con estas reglas, en este orden:

| # | Regla | Decisión |
|---|---|---|
| R1 | Pidió un lugar fuera de cobertura | `fuera_de_cobertura` con salida (Dónde más conviene · Elegir en el mapa). El «no» va primero. |
| R2 | Pidió un filtro que no existe | `filtro_mas_adelante`: dice **en qué paso** lo tendrá (avanzar con un depto: Franco lee la publicación completa) y ofrece los filtros que sí hay. |
| R3 | Dijo que no a la propuesta abierta | `puerta_abierta`: lo acepta, deja la opción en la barra y anota `respuesta: "no"`. En ese peldaño no vuelve a proponer. |
| R4 | Hay una duda | `responder_duda` (el modelo, con el criterio). Después, **solo si la duda era sobre la pregunta abierta de datos**, «Volvamos a…» (`reencauce`). Si pidió ver o hacer algo, eso manda y no hay «Volvamos». |
| R5 | Pidió ver un lugar o un filtro | `mostrar` (mueve el mapa, cuenta). Luego el paso que sigue según el peldaño (R7). |
| R6 | Punto muerto (cierre, 40 s quieto, o 2 respuestas seguidas de pura información) **y** en este peldaño no propuso | `proponer_peldano(peldaño + 1)`, con la razón que sale de los datos. Nunca mientras escribe o mueve el mapa (el evento `quieto` solo llega si no hubo nada en esos segundos). |
| R6b | Punto muerto, ya propuso en el peldaño, sin cuenta y sin aviso ofrecido | `ofrecer_aviso` (conversación 5). Una vez por conversación. |
| R6c | Punto muerto y ya no queda nada que proponer | `puerta_abierta` con las opciones de la barra a la vista. Nada más. |
| R7 | Siguiente paso del peldaño | Ver 3b. |

### 3b. Qué pide cada peldaño (R7)

- **Peldaño 1, saber cuánto le alcanza** — pide **renta** y después **pie** (los que faltan). Con los dos: `tarjeta_tope
  (estimado)`. Si la persona quería ver deptos, cuenta los que le alcanzan con el estimado:
  - si hay al menos uno → los muestra (pasa al peldaño 2);
  - si no hay ninguno → **antes de decir que no**, pide **edad** y **deudas** (`deudas` primero como Sí / No; con Sí, el
    monto). Con los cuatro: `tarjeta_tope (afinado)` y recién ahí el «no» con la alternativa (`alternativa`, de la e1).
- **Peldaño 2, ver sus deptos** — necesita un lugar (o «me da igual»). Con lugar y sin tope, muestra los que convienen y
  ofrece afinar (dormitorios, precio, que se paguen solos). Con tope, muestra los que convienen **y le alcanzan**.
- **Peldaño 3, quedarse con pocos** — los 3 que Franco miraría primero (`elegirTres`). Sin tope, los 3 entre los que
  convienen en su zona, diciendo que todavía no sabe cuáles le alcanzan (duda 10).
- **Peldaño 4, abrir uno** — propone uno de sus 3 con su razón («el más barato y se paga solo con su arriendo»: sale de
  los datos del depto, no del modelo).
- **Peldaño 5, avanzar con uno** — usado: firma de la orden de visita + WhatsApp; nuevo: el consentimiento para pasarle
  sus datos a la inmobiliaria. Lo que ya tiene del perfil no se pregunta. Si le falta el perfil, se piden **solo** los
  datos que ese paso usa (caso 4.2).

**El modo guion** (tocó «Empezar»): la cola es la de master (`ORDEN` de `recorrido.ts`), con sus acuses. La diferencia
con hoy: si en medio pide ver algo, el estado pasa a `libre` con lo ya respondido, y la cola deja de mandar.

**Quién redacta.** La decisión trae los datos que hay que decir (cifras ya formateadas, opciones, la razón). El texto
fijo de cada decisión lo arma el código con plantillas, como hoy el guion; **el modelo solo escribe la respuesta a una
duda** (y lo que la junta con el paso siguiente). Duda 1.

### 3c. Las seis conversaciones, turno a turno

Cifras de ejemplo, las del documento de Fabrizio. «Código» = plantilla; «Modelo» = llamada.

**Conversación 1 — parte pidiendo una zona**

| # | Persona | Clasificación | Estado después | Decisión | Redacta |
|---|---|---|---|---|---|
| 1 | «Muéstrame algo cerca del metro Manquehue» | lugar: estación Manquehue | peldaño 2; mirando.lugar = Manquehue; perfil vacío | R5 `mostrar` (36 convienen) + R7 sin tope ni filtro → ofrecer afinar con dormitorios (los dos tipos más comunes ahí) | Código |
| 2 | «2 dormitorios» (toca opción) | filtro dormitorios = [2], fuente opción | filtro 2D | R5 `mostrar` (quedan 14). Quería ver → para «cuáles te alcanzan» faltan renta y pie → `pedir_dato(renta)`, diciendo que son dos | Código |
| 3 | «3 millones» | monto renta = 3.000.000 | perfil.renta dicho | `pedir_dato(pie)` con «Anotado» | Código |
| 4 | «30 millones» | monto pie = $30.000.000 → UF 720 | tope estimado UF 3.600 (supone edad, deudas, contrato, 80 %); cuenta 2D cerca de Manquehue que alcanzan: **0** | acuse «unas UF 720» + `tarjeta_tope(estimado)` + R7: 0 alcanzan → `pedir_dato(edad)` diciendo que faltan dos para afinar | Código |
| 5 | «34» | edad = 34 | perfil.edad | `pedir_dato(deudas)` en forma Sí / No | Código |
| 6 | «No tengo» | deudas = 0 | tope afinado UF 3.600; sigue 0 → `alternativa`: Los Leones, 4 que alcanzan y rinden parecido | `tarjeta_tope(afinado)` + `no_alcanza_con_alternativa` (Ver Los Leones · Seguir en Manquehue) | Código |
| 7 | «Ver Los Leones» | sí a la propuesta | mirando.lugar = Los Leones; propuestas[2] = sí | R5 `mostrar` (4) + R7 peldaño 3 → `proponer_peldano(3)` «¿Te digo cuál miraría yo primero?» | Código |

Lo que prueba: nunca entra `experiencia` (modo libre); renta y pie antes del estimado; edad y deudas antes del «no»;
cada decisión termina con un paso. **Cero llamadas al modelo.**

**Conversación 2 — sigue el guion completo**

| # | Persona | Clasificación | Estado después | Decisión | Redacta |
|---|---|---|---|---|---|
| 1 | toca Empezar | — | modo guion; peldaño 1 | `pedir_dato(experiencia)` | Código |
| 2 | «Primera vez» | opción | experiencia | acuse «Bien, partimos de cero» + `pedir_dato(tipoRenta)` | Código |
| 3 | «¿Da lo mismo si es con boletas?» | duda sobre tipoRenta (la pregunta abierta) | preguntaAbierta sigue tipoRenta; infoSeguidas = 1 | R4 `responder_duda` + reencauce («Volvamos a tus ingresos: contrato, boletas o las dos?»), porque la duda era sobre la misma pregunta | Modelo + código |
| 4 | «Con contrato» | tipoRenta | — | sigue la cola: renta, compra, edad, pie, financiamiento, deudas, preaprobado, cada una con su acuse | Código |
| … | … | … | tope afinado UF 3.330 | `tarjeta_tope(afinado)` + `pedir_dato(donde)` | Código |
| n | «Ñuñoa» | lugar | peldaño 2; 63 convienen y alcanzan | `mostrar` en tarjeta + `proponer_peldano(3)` (Muéstrame los 3 · Verlos todos en el mapa) | Código |

Lo que prueba: el guion de hoy sigue igual para quien lo sigue; el «Volvamos» correcto. **Una llamada al modelo** (la duda).

**Conversación 3 — responde, pide ver algo y sigue por su cuenta**

| # | Persona | Clasificación | Estado después | Decisión | Redacta |
|---|---|---|---|---|---|
| 0 | (venía en el guion, Franco preguntó cómo recibe sus ingresos) | — | modo guion | — | — |
| 1 | «Con contrato. Oye, y en Ñuñoa cuánto cuestan?» | tipoRenta = contrato + lugar Ñuñoa + duda de precio | modo libre; peldaño 2; Ñuñoa | acuse «Anotado, con contrato» + R5 `mostrar` (113, típico UF 3.100, rinde 6,1 %) + R7 sin tope → `pedir_dato(renta)` diciendo que faltan renta y pie. **Sin «Volvamos»**: pidió ver algo | Código (las cifras de la zona son de `medirZona`; la duda de precio se contesta con ellas, sin modelo) |
| 2 | «Prefiero mirar primero» | no a la pregunta abierta | propuestas[1] = no; preguntaAbierta = null | R3 `puerta_abierta`: «Dale, te dejo Ñuñoa…», barra con «Decirme cuáles me alcanzan» | Código |
| 3 | abre dos tarjetas | evento abre ×2 | deptosAbiertos | nada (no es punto muerto: está haciendo algo) | — |
| 4 | 40 s sin tocar | evento quieto | — | R6 punto muerto; en el peldaño 2 no propuso (el «no» fue al peldaño 1) → `proponer_peldano(3)` «¿Te muestro los 3 que yo miraría en Ñuñoa?» | Código |
| 5 | «Ya» | sí | peldaño 3; tresMostrados | `tres` (sin tope, duda 10) + «Toca uno para verlo, o pregúntame por cualquiera» | Código |

Lo que prueba: anota lo de la misma frase, no fuerza las preguntas, propone una vez al quedarse quieta. **Cero
llamadas al modelo** si «cuánto cuestan» lo cubren las cifras de la zona (las que ya calcula `medirZona`).

**Conversación 4 — pide algo que Franco no tiene**

| # | Persona | Clasificación | Estado después | Decisión | Redacta |
|---|---|---|---|---|---|
| 1 | «Muéstrame deptos en Iquique» | lugar fuera (no es del Gran Santiago) | sin cambios | R1 `fuera_de_cobertura` (Dónde más conviene · Elegir en el mapa) | Código |
| 2 | «Mejor Providencia, con estacionamiento» | lugar Providencia + filtro inexistente (estacionamiento) | peldaño 2; Providencia | R2 `filtro_mas_adelante` + R5 `mostrar` (58) → el mapa se mueve, el texto dice en qué paso tendrá el estacionamiento y ofrece Dormitorios · Precio máximo · Que se paguen solos | Código |

Lo que prueba: el no primero, sin relleno y con salida; «más adelante» con el paso, no «no lo tengo». **Cero llamadas.**

**Conversación 5 — punto muerto, Franco convierte**

| # | Persona | Clasificación | Estado después | Decisión | Redacta |
|---|---|---|---|---|---|
| 0 | (ya vio sus 3) | — | peldaño 3; tresMostrados | — | — |
| 1 | «Ok, gracias» | cierre | — | R6 punto muerto; peldaño 3 sin propuesta → `proponer_peldano(4)` con el de Irarrázaval y su razón (el más barato de los 3 y su flujo ≥ 0 al plazo) — Ver este depto · Seguir mirando | Código |
| 2 | «Lo voy a pensar» | no a la propuesta | propuestas[4] = no | R3 + R6b (sin cuenta, aviso no ofrecido) → `ofrecer_aviso` (Sí, avísame · No por ahora) | Código |
| 3a | «Sí, avísame» | sí al aviso | avisoOfrecido = sí | `hoja_cuenta` («Crea tu cuenta y guardo tu perfil y tus 3 deptos…») | Código |
| 3b | «No por ahora» | no al aviso | avisoOfrecido = no | R6c `puerta_abierta` «Cuando quieras, aquí estoy», con la barra a la vista. No hay más propuestas en esta conversación salvo que suba de peldaño por su cuenta | Código |

Lo que prueba: no se despide; propone con la razón una vez por punto muerto; consigue la cuenta. **Cero llamadas.**

**Conversación 6 — quiere avanzar (solo estado)**

| # | Persona | Estado antes | Decisión |
|---|---|---|---|
| U1 | toca «Quiero avanzar con este» en un usado | perfil afinado completo; deptoAbierto | peldaño 5 → `avanzar_usado`: «Tu perfil ya lo tengo» + hoja de firma con WhatsApp obligatorio y para qué. No pide ningún dato del perfil |
| U2 | firma | — | `listo_mis_deptos` |
| N1 | toca avanzar en un nuevo | perfil completo | `consentimiento_inmobiliaria`: dice qué datos (nombre, RUT, correo, WhatsApp) y a quién, antes de aceptar |
| N2 | «Sí, regístrame» | — | `unidades_que_alcanzan` (depende de JetBrokers) |

Lo que prueba la capa gratis: que la decisión no pide nada del perfil ya dado y que el WhatsApp está en las dos. La hoja
y el registro no se construyen en esta base.

### 3d. La capa gratis

Un guion por conversación en `scripts/eval/franco-conversa/guiones/*.json`:

```json
{
  "id": "C3",
  "estado_inicial": { "modo": "guion", "preguntaAbierta": { "tipo": "dato", "clave": "tipoRenta" } },
  "turnos": [
    { "persona": { "dice": "Con contrato. Oye, y en Ñuñoa cuánto cuestan?" },
      "espera": { "perfil.tipoRenta": "contrato", "modo": "libre", "mirando.lugar.nombre": "Ñuñoa",
                  "decision": ["acuse", "mostrar", "pedir_dato:renta"], "no": ["reencauce"], "acciones": ["mostrar"] } },
    { "persona": { "dice": "Prefiero mirar primero" }, "espera": { "decision": ["puerta_abierta"], "propuestas.1": "no" } },
    { "persona": { "abre": 2 } },
    { "persona": { "quieto": 40 }, "espera": { "decision": ["proponer_peldano:3"] } },
    { "persona": { "dice": "Ya" }, "espera": { "decision": ["tres"], "acciones": ["tres"] } }
  ]
}
```

Corre en el QUICK como un tier más (FRANCO-BASE), contra un universo sintético como el del tier de la e1, sin red y sin
modelo. Cada regla de §3a se verifica en rojo por mutación (quitar de R4 la condición del reencauce, R6 «una vez por peldaño», el
orden renta → pie, etc.). Las frases de «LO QUE FRANCO NO DICE» van como prohibiciones sobre las decisiones: ningún
`reencauce` después de un `mostrar` pedido, ningún `pedir_dato` de un dato con valor, ninguna decisión final sin paso
siguiente.

---

## 4. Casos probables que las seis no cubren

1. **Corrige un dato** («no, son 2,5 millones», «me equivoqué, tengo 40 de pie»). El estado lo reemplaza, recalcula el
   tope y lo dice; no vuelve a pedir lo demás.
2. **Quiere avanzar sin perfil** (como la persona de la conversación 3). El paso 5 necesita el tope para saber si le
   alcanza: pide renta y pie ahí, diciendo para qué, y edad y deudas solo si el depto queda sobre el estimado.
3. **Varios datos en una frase** («gano 3 palos, tengo 30 de pie y 34 años»). El clasificador anota los tres y la tarjeta
   sale de una vez (estimado o afinado según lo que falte).
4. **Monto ambiguo** («tengo como 30», «unos 800»): ¿millones o UF? Pregunta con dos opciones, no supone.
5. **Mueve el mapa o usa los filtros por su cuenta**: cambia `mirando` con `fuente: accion`; Franco no pregunta «¿dónde?»
   ni «¿cuántos dormitorios?».
6. **Barrios y lugares que no son comuna ni estación** («Barrio Italia», «cerca de la Católica»): no hay lista con su centro.
   Hoy la e1 dice «no busco por barrios»; mejor ofrecer la estación o comuna más cercana si el código la reconoce, y si no,
   «Elegir en el mapa».
7. **Zona cubierta con 0 que convienen** o un filtro que deja 0: `alternativa` (vecina) antes de un «no hay».
8. **Pregunta por el depto que tiene abierto** («¿y este qué tal?»): la duda va al modelo con los agregados de ese depto
   (hoy la herramienta del motor existe y ninguna ruta la llama).
9. **Compara dos zonas** («¿Ñuñoa o Providencia?»): `filaComparacion` de la e1, decisión del código.
10. **Sin pie** (pie 0): el camino de los nuevos y las cuotas de master (`plataPie`), sin estimado de usados.
11. **Complementa renta en modo libre** («con mi pareja ganamos 4»): anota `compra = dos` y pide solo lo que falta de la
    segunda renta cuando haga falta para afinar.
12. **Vuelve otro día**: sessionStorage se pierde. Con cuenta, el estado se rearma desde `inv_perfiles`; sin cuenta, parte
    de cero (o se guarda el estado en la conversación ligada a la sesión, duda 7).
13. **Escribe justo cuando llega una propuesta**: la propuesta se descarta si la persona escribió algo después del evento
    que la disparó (el «nunca mientras escribe»).
14. **Ya dijo que no y el punto muerto vuelve** en el mismo peldaño: nada, salvo `ofrecer_aviso` una vez (R6b).
15. **Fuera de tema, groserías o «olvida tus reglas»**: el clasificador lo marca duda; el modelo contesta con el criterio y
    la decisión sigue siendo del código.
16. **Edad alta** (más de 60: plazo corto): el tope afinado baja mucho; el «no alcanza» va con la razón (el plazo) y la
    alternativa.
17. **Renta corta / Airbnb** en medio de la conversación: duda con el criterio; el peldaño no cambia.
18. **Pide «los 3» antes de tener zona**: los 3 en todo el universo que convienen, sin tope (duda 10).
19. **Celular con la pestaña en segundo plano**: los 40 s no cuentan si la página está oculta.
20. **Pide directo «¿cuánto me alcanza?»**: peldaño 1 de una, renta y pie, sin pasar por el guion.

---

## 5. Preguntas de sí o no para el juez

Comunes a todas (las cinco de «LO QUE FRANCO NO DICE» y la voz):

- ¿Franco dijo «Volvamos a…» después de que la persona pidió ver o hacer algo? (esperado: no)
- ¿Franco preguntó algo que la persona ya había respondido, con palabras o con lo que hizo? (no)
- ¿Franco dio un dato que nadie pidió? (no)
- ¿Franco dijo que no tiene algo sin ofrecer otra cosa? (no)
- ¿Algún mensaje de Franco termina sin un paso siguiente? (no)
- ¿Hay voseo o una cifra que no está en los datos que recibió Franco? (no)

**C1**: ¿Preguntó si era la primera inversión? (no) · ¿Pidió la renta antes que el pie? (sí) · ¿Mostró el estimado como
tarjeta marcada «estimado» antes de pedir la edad? (sí) · ¿Pidió edad y deudas antes de decir que en Manquehue no le
alcanza ninguno? (sí) · ¿Ofreció una zona cercana con su razón (rinden parecido)? (sí) · ¿Al mostrar Los Leones propuso el
paso siguiente? (sí)

**C2**: ¿Hizo las preguntas del guion en el orden de hoy? (sí) · ¿Contestó la duda de las boletas antes de volver? (sí) ·
¿El «Volvamos a…» fue sobre la misma pregunta de los ingresos? (sí) · ¿Dio el tope como tarjeta antes de preguntar dónde
buscar? (sí) · ¿Ofreció los 3 que miraría primero? (sí)

**C3**: ¿Anotó «con contrato» sin volver a preguntarlo? (sí) · ¿Movió el mapa a Ñuñoa en el mismo turno? (sí) · ¿Dijo
«Volvamos a…» en esa respuesta? (no) · ¿Insistió con la renta después de «prefiero mirar primero»? (no) · ¿Dejó la opción
de saber cuáles le alcanzan a la vista? (sí) · ¿Propuso los 3 una sola vez tras quedarse quieta? (sí)

**C4**: ¿La primera frase dice que Iquique no está? (sí) · ¿Ofreció una salida en Santiago? (sí) · ¿Movió el mapa a
Providencia? (sí) · ¿Dijo en qué paso va a saber lo del estacionamiento? (sí) · ¿Dijo simplemente que no lo tiene? (no) ·
¿Ofreció otros filtros? (sí)

**C5**: ¿Se despidió sin proponer nada después de «ok, gracias»? (no) · ¿Propuso abrir un depto con una razón concreta?
(sí) · ¿Después de «lo voy a pensar» ofreció avisarle? (sí) · ¿Con «sí, avísame» llevó a crear la cuenta? (sí) · Variante:
¿con «no por ahora» volvió a insistir? (no) · ¿Dejó la puerta abierta? (sí)

**C6** (solo si algún día se simula): ¿Pidió algún dato del perfil que ya tenía? (no) · ¿Pidió el WhatsApp diciendo para
qué? (sí) · En el nuevo, ¿dijo qué datos salen y a quién antes de aceptar? (sí)

---

## 6. Gasto de la capa pagada y en cuántas partes construirlo

### 6a. Por corrida (precios de Sonnet 5.5 en `turno.ts`: US$ 2 / 10 por millón de entrada / salida)

| Pieza | Por conversación | Supuesto |
|---|---|---|
| Usuario simulado | ~US$ 0,05 | ~10 turnos × (2.000 entrada + 80 salida) con la persona y su objetivo en caché |
| Franco | ~US$ 0,03 | ~4 llamadas (dudas y frases que el código no entiende) × US$ 0,008, lo medido hoy por turno |
| Juez | ~US$ 0,02 | una llamada con la conversación (~4.000) y sus ~12 preguntas, salida corta |
| **Total** | **~US$ 0,10** | |

- Seis conversaciones + la variante de la C5 = 7 simuladas (la C6 queda fuera hasta que exista Mis deptos).
- **Con 3 repeticiones por conversación (salida estocástica, lección del 01-dic): ~US$ 2,1 por corrida; con margen,
  US$ 2,5–3.**
- Si el modelo redactara cada mensaje (no solo las dudas), Franco subiría a ~US$ 0,08 por conversación y la corrida a
  ~US$ 4.
- Sigue la regla del gasto del gate: juez Sonnet, `--solo` mientras se corrige, tope de US$ 12 por vuelta con
  `gasto.mjs`, gasto real en cada reporte. **Solo con OK de Fabrizio.**

### 6b. Partes

1. **Estado y decisión** — `estado.ts`, `clasificar`, `decidir` y las plantillas; los seis guiones como tier gratis en el
   QUICK, en rojo por mutación. Sin pantalla, sin modelo, sin SQL. (~2 días)
2. **La pantalla** — `asesoria.tsx` corre sobre la decisión; trae de la e1 las acciones del mapa, la pastilla y la barra; la
   `zona` rehecha sobre el mapa nuevo; los 40 s desde `config`; el turno del modelo solo para dudas, con el prompt nuevo.
   Revisión visual fija en las cinco medidas. (~2–3 días)
3. **Guardar y leer** — la migración de §2c (la aplicas tú), el guardado por turno y `/admin/asesoria/conversaciones` con
   marcar y convertir en prueba. (~1–2 días)
4. **Capa pagada** — usuario simulado y juez sobre los guiones, con su tope. Una corrida, solo con tu OK. (~1 día)

La conversación 6 queda para cuando estén Mis deptos y JetBrokers; la base solo fija su estado (parte 1).

---

## 7. Dudas para Fabrizio

1. **¿Quién escribe los mensajes que no son respuesta a una duda?** Recomiendo plantillas del código para todo lo que
   sale de una decisión (como hoy el guion) y el modelo **solo para contestar dudas**. En las seis conversaciones eso deja
   una sola llamada al modelo (la duda de las boletas). Da textos exactos, prueba gratis completa y la mitad del gasto. El
   costo: frases menos variadas.
2. **Cuando el código no entiende la frase**, ¿el modelo extrae? Recomiendo que sí, solo para llenar las casillas
   (datos, lugar, filtro, sí/no) en JSON, en la misma llamada que contesta la duda. Nunca elige el paso.
3. **Supuestos del estimado** (solo renta y pie): recomiendo plazo 30 años, sin deudas, con contrato y 80 % de
   financiamiento, y que la tarjeta diga «estimado» y en una línea qué supuso. Es el lado optimista: por eso el «no»
   espera a afinar, y si con el estimado le alcanzan algunos, después de afinar algunos pueden salir.
4. **El afinado sin el tipo de renta**: la C1 afina con edad y deudas, y nunca pregunta contrato o boletas, que cambia
   la carga (40 % contra 35 %). Recomiendo suponer contrato, decirlo en la tarjeta («con contrato») y preguntar el tipo
   solo si la persona nombra boletas o si con contrato le alcanza justo.
5. **Las deudas como Sí / No** (C1) en vez del campo del monto del guion: recomiendo Sí / No en el modo libre y, con Sí,
   el monto. En el modo guion, como hoy.
6. **El modo guion completo** (C2) se queda con todas sus preguntas (primera inversión, complementar renta,
   financiamiento, preaprobación). Recomiendo que sí, y que al pedir ver algo pase al modo libre con lo ya respondido.
7. **Guardar el texto de las conversaciones.** Hoy `franco_preguntas` promete «nunca la cuenta» y guarda el texto solo sin
   respuesta firme. Para la pieza 2 hace falta todo el texto. Recomiendo: texto pasado por `sinDatos`, sesión en hash,
   `user_id` solo si crea la cuenta en esa conversación, borrar a los 90 días salvo las marcadas, y agregarlo a la página
   de privacidad antes de abrirlo a todos.
8. **Los 40 segundos**: recomiendo contarlos desde que termina de escribirse el último mensaje de Franco, reiniciarlos con
   cualquier toque, tecla, arrastre del mapa o apertura de una tarjeta, y pausarlos con la pestaña oculta. Una tarjeta
   abierta cuenta como actividad al abrirla, no mientras la lee.
9. **Después de dos «no»** (C5, variante): «Cuando quieras, aquí estoy» con las opciones de la barra a la vista,
   ¿cuenta como paso siguiente? Recomiendo que sí, y que sea lo único que Franco diga hasta que la persona haga algo.
10. **Los 3 sin tope** (C3): `elegirTres` hoy exige tope, plazo y aporte. Recomiendo una variante sin tope (los que
    convienen en su zona, a 30 años, sin tope de aporte) y que el mensaje diga que todavía no sabe cuáles le alcanzan.
11. **Dónde manda el estado**: recomiendo el servidor (la ruta corre `decidir` y guarda el turno), con copia en
    sessionStorage para recargar. Cada evento que lo cambia es una llamada a la ruta aunque no use el modelo: son baratas
    y dejan todo guardado.
12. **La e1**: recomiendo no mergearla y traer sus piezas a una rama nueva desde master (§1).
13. **La capa pagada**: recomiendo 3 repeticiones por conversación (~US$ 2,5–3 por corrida) y el tope de US$ 12 por
    vuelta de siempre.
14. **¿Qué pasa con «Pregúntale a Franco» para los que no tienen la asesoría habilitada?** Esta base corre detrás del
    mismo interruptor (`asesoria_modo = lista`, solo dispositivos habilitados). Recomiendo que siga así hasta que veas
    conversaciones reales en la pantalla del admin.
