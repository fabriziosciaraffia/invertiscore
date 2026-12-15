# Paso 5 · Afinar mi perfil y el mapa a 25 años · REPORTE (15-dic-2026)

Rama `claude/recorrido-p1`. El paso 6 no se empezó: espera la revisión de Claude.
Capturas en `docs/franco-operador/capturas-afinar/` (01 a 12). La fase 0 está en `paso5-afinar-fase0.md`.

## A · El recálculo con otro plazo: las opciones (a) y (c)

Commit `aafa255f`. La evaluación de la noche no se tocó.

- **(a) El mapa a 25 años sale de las columnas que la noche ya calcula.**
  - La RPC nueva `explorar_mapa_25` (el SQL va abajo, **sin aplicar**) lee `veredicto_{pie}_25`, el score y el flujo a 25 años.
  - Los Comprar y los No conviene salen tal cual.
  - Para los Ajustar, la app calcula solo el «Conviene desde UF X» a 25 años, una comuna a la vez.
    - Si hay un descuento vigente guardado, lo reusa.
    - El Ajustar que no llega a Comprar pasa a No conviene.
  - Mientras la función no exista (PGRST202), todo vuelve al camino de hoy, sin error.
  - Con 20 años o con una tasa elegida no cambia nada: la noche no guarda esas columnas.
- **(c) «Ver los deptos que me alcanzan» lleva las comunas del perfil** (`c=Ñuñoa,Santiago`).
  - Solo lleva las que están en el mapa, sin repetirlas.
  - Si el perfil no tiene comunas, el enlace no lleva el parámetro `c`.
- **Pruebas en rojo.**
  - Siete mutaciones (tier EXPLORAR-PORTAL §7b y tier MI-PERFIL), todas en rojo. Las cuento en el reporte anterior.
  - No se abrió el mapa con otro plazo contra la base real. Se probó con una base falsa en el tier y se midió solo con lectura.

- **El primer QUICK salió rojo, con 7 fallas.**
  - Cinco eran guardas que fijaban la forma del código de antes. Las reescribí con su acta del 15-dic-2026 y siguen midiendo lo mismo: EXPLORAR-PASADA §9, EXPLORAR-PASADA-0411 §1, EXPLORAR-TODOS §16 (2), FRANCO-BASE-COMPARAR §31 E y FRANCO-DEPTO-P4B 11.9.
  - Una era real: la lectura de los No conviene había quedado sin condición de plazo, y con 20 años habría leído los de 25. Ya está corregido (`30bfed86`).
  - En la segunda vuelta saltó EXPLORAR-RECORRIDO §4. El `plazo: 25` de `capaA25` es el plazo que la persona eligió, no un supuesto: lo agregué a las excepciones con su acta, y otra guarda vigila que esa línea siga dentro de `capaA25`. Las dos dieron rojo al mutar (`ec8cfd2a`).
  - La tercera vuelta salió verde.

### Cuánto tarda (Santiago con pie 20; el motor medido en local)

| | Antes (todo el motor) | Después (noche + solo los Ajustar) |
|---|---|---|
| Deptos que pasan por el motor | 4.956 (sonda + descuento, 1,29 ms c/u) | 1.307 Ajustar (solo descuento, 1,51 ms c/u) |
| Motor | ~6,4 s | ~2,0 s |
| Lectura | ~4,7 s | ~1,2 s + SQL de las 25 comunas ~1 s |
| Total | ≈ 11 s (en Vercel se midieron 11 a 14 s el 04-nov) | ≈ 3,5 s |
| Segunda visita (descuentos vigentes) | igual | solo el SQL, ~1 s |

- El SQL de las 25 comunas se midió con EXPLAIN (ANALYZE, BUFFERS) del cuerpo, en solo lectura: **1.016 ms**, 37.775 páginas en memoria, hash joins.
- Como comparación, `explorar_mapa_todos` con los mismos argumentos tarda 807 ms.
- **Al aplicar la función**, falta medirla como función contra el SELECT suelto, y comparar que la salida sea idéntica. CLAUDE.md lo pide antes del merge.

### SQL para aplicar (lo revisa y lo aplica Claude)

```sql
-- explorar_mapa_25 · PROPUESTA (15-dic-2026), SIN APLICAR: la aplica Claude, no el agente.
-- El mapa con los tres colores a 25 AÑOS desde las columnas que la noche YA calcula (veredicto_20_25 / veredicto_30_25, score y flujo).
-- Decisión de Fabrizio del 15-dic-2026 (opción «a» del recálculo): «el mapa usa las columnas de 25 años que la noche ya calcula». No toca
-- la evaluación nocturna ni escribe nada: solo lee.
--   · clase 0 = Comprar a 25 años; 1 = Ajustar a 25 años (TODOS: el «Conviene desde UF X» a 25 años la noche no lo guarda, se calcula por
--     comuna solo para estos, y el que no llega a Comprar dentro del tope pasa a No conviene); 2 = el resto (No conviene).
--   · Para los Ajustar devuelve lo guardado para la combinación (`combos -> clave`, «20-25» o «30-25») y `evaluado_at`, para que la app use
--     el descuento ya calculado si vale (24 horas y posterior a la evaluación de la fila: explorar.ts › comboVigente).
--   · El mismo universo que explorar_mapa_todos (solo usados, con coordenadas, en la ventana, sin arriendo sospechoso ni precio
--     imposible, sin despublicados) y la misma «alta» (el primer eslabón de avisos_gemelos), con los tramos del flujo a 25 años.
--   · Sin la regla de Comprar (`nivel_activo`): esa regla existe solo a 30 años.
-- Llamadores: explorar/portal-servidor.ts › nocheA25 (el universo de Gran Santiago y la capa de una comuna).
-- Medición (CLAUDE.md, antes de mergear; solo lectura, 15-dic-2026): el cuerpo como SELECT suelto con los argumentos reales (las 25
-- comunas, desde = desdeVigente, pie 20, clave «20-25») con EXPLAIN (ANALYZE, BUFFERS): 1.016 ms, 37.775 páginas en memoria, 18.674 filas,
-- plan con hash joins (sin nested loops). Como referencia, explorar_mapa_todos con las mismas 25 comunas y pie 20: 807 ms. La función
-- misma no se pudo medir porque no existe todavía: al aplicarla, comparar `select explorar_mapa_25(...)` contra el SELECT suelto (con
-- force_custom_plan deberían dar lo mismo) y la salida contra el SELECT (misma cantidad de filas por clase).
begin;
CREATE OR REPLACE FUNCTION public.explorar_mapa_25(comunas text[], desde timestamp without time zone, pie integer, clave text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
 SET plan_cache_mode TO 'force_custom_plan'
AS $function$
#variable_conflict use_variable
declare
  v_uf numeric;
  cortes_arriendo constant numeric[] := array[250000,300000,350000,400000,450000,500000,550000,600000,700000,800000,900000,1000000,1200000,1400000,1600000,1800000,2000000,2500000,3000000,3500000,4000000,5000000,6000000];
  cortes_cap constant numeric[] := array[2.5,2.75,3,3.25,3.5,3.75,4,4.25,4.5,4.75,5,5.25,5.5,5.75,6,6.25,6.5,6.75,7,7.25,7.5,7.75,8];
  cortes_flujo constant numeric[] := array[-1500000,-1000000,-750000,-500000,-400000,-300000,-250000,-200000,-150000,-100000,-75000,-50000,-25000,0,25000,50000,75000,100000,150000,200000,300000,500000,1000000];
begin
  select value::text::numeric into v_uf from config where key = 'uf_value';
  return (
    with recursive cadena as (
      select g.nuevo_id as id, g.viejo_id as ancestro, array[g.nuevo_id, g.viejo_id] as visto
      from avisos_gemelos g
      union all
      select c.id, g.viejo_id, c.visto || g.viejo_id
      from cadena c join avisos_gemelos g on g.nuevo_id = c.ancestro
      where not (g.viejo_id = any(c.visto)) and cardinality(c.visto) < 30
    ),
    alta_cadena as (
      select c.id, min(v.created_at) as alta
      from cadena c join scraped_properties v on v.id = c.ancestro
      group by c.id
    )
    select coalesce(jsonb_agg(jsonb_build_array(
        u.id, u.comuna, u.lat, u.lng, u.m2, u.dormitorios, u.banos, u.precio, u.v,
        case when u.v = 2 then null else u.score end,
        case when u.v = 2 then null else u.flujo end,
        case when u.v = 2 then null else u.arriendo end,
        u.alta,
        width_bucket(u.arriendo, cortes_arriendo),
        case when v_uf > 0 and u.precio > 0 then width_bucket(round(u.arriendo * 12 / (u.precio * v_uf) * 100, 2), cortes_cap) end,
        width_bucket(u.flujo, cortes_flujo),
        case when u.v = 1 then u.combo end,
        case when u.v = 1 then u.evaluado_at end)
      order by u.v, u.score desc nulls last, u.id), '[]'::jsonb)
    from (
      select sp.id, sp.comuna,
        round(sp.lat::numeric, 6) as lat, round(sp.lng::numeric, 6) as lng, round(sp.superficie_m2)::int as m2,
        case when public.es_estudio(sp.dormitorios, sp.titulo) then 0 else sp.dormitorios end as dormitorios,
        sp.banos, round(ae.precio_uf)::int as precio,
        case (case when pie = 30 then ae.veredicto_30_25 else ae.veredicto_20_25 end)
          when 'COMPRAR' then 0
          when 'AJUSTA SUPUESTOS' then 1
          else 2 end as v,
        case when pie = 30 then ae.score_30_25 else ae.score_20_25 end as score,
        case when pie = 30 then ae.flujo_30_25 else ae.flujo_20_25 end as flujo,
        nullif(ae.arriendo->>'monto', '')::numeric::integer as arriendo,
        floor(extract(epoch from least(sp.created_at, coalesce(ac.alta, sp.created_at))))::bigint as alta,
        ae.combos -> clave as combo,
        ae.evaluado_at
      from scraped_properties sp
      join avisos_evaluados ae on ae.aviso_id = sp.id
      left join publicacion_avisos pa on pa.aviso_id = sp.id
      left join alta_cadena ac on ac.id = sp.id
      where sp.is_active = true
        and sp.type = 'venta'
        and sp.condicion is distinct from 'nuevo'
        and sp.lat is not null and sp.lng is not null
        and sp.scraped_at >= desde
        and sp.comuna = any(comunas)
        and ae.arriendo is not null
        and ae.arriendo_sospechoso is not true
        and (coalesce((ae.venta->>'n')::numeric, 0) >= 10 and (ae.venta->>'precioM2UF')::numeric > 0 and sp.superficie_m2 > 0 and ae.precio_uf < 0.6 * (ae.venta->>'precioM2UF')::numeric * sp.superficie_m2) is not true
        and pa.estado is distinct from 'despublicado'
        and (case when pie = 30 then ae.veredicto_30_25 else ae.veredicto_20_25 end) is not null
    ) u
  );
end;
$function$;
revoke all on function public.explorar_mapa_25(text[], timestamp without time zone, integer, text) from public, anon, authenticated;
grant execute on function public.explorar_mapa_25(text[], timestamp without time zone, integer, text) to service_role;
commit;
notify pgrst, 'reload schema';
```

## B · Afinar mi perfil (lámina 16b)

### Lo que quedó
- **Tres tarjetas al final de Mi perfil**: «Tus deudas y cuotas», «Complementar renta» y «Tu edad».
  - El encargo dice «Cuatro tarjetas», pero nombra tres: deudas, complementar renta y edad. La antigüedad laboral queda fuera.
  - Construí tres. **Si la cuarta era otra cosa, dímelo.**
- **La línea chica no promete.**
  - Antes de responder dice qué dato es y para qué sirve:
    - «Lo que pagas al mes en créditos y cuotas. Sirve para calcular tu tope.»
    - «La renta de quien compra contigo, si compras con alguien. Sirve para calcular tu tope.»
    - «Tu edad exacta. Sirve para calcular a cuántos años te prestan.»
  - Después de responder, el título lleva el dato («Tus deudas y cuotas · $500.000 al mes») y la línea dice el efecto real. El efecto compara el tope con el dato contra el tope sin él, con la misma cuenta de la página: «Tu tope baja a UF X», «Tu tope sube a UF X» o «Tu tope no cambia».
  - **Caso nuevo, encontrado en la revisión con sesión**: si las deudas dejan el tope en cero, la tarjeta dice «Con esto, hoy el banco no te presta». La tarjeta del tope cambia a «Con tus deudas de hoy, el banco no te presta» y explica por qué. Antes decía «Todavía no sé hasta cuánto te alcanza», como si faltaran datos.
- **Las opciones y los montos son los de la conversación.**
  - Las preguntas son las del guion (`GUION_TEXTO`).
  - Las opciones también: «Compro solo», «Complemento renta», y «Con contrato», «Con boletas», «Las dos» (`OPC_GUION`).
  - El campo de monto es el del chat: teclado numérico, miles con punto, «$» y los mismos ejemplos (`MONTO_GUIADO`).
  - Los rangos y los avisos de rango vienen de `RANGOS_MONTO` y `ERRORES_MONTO`.
  - El tier compara texto por texto contra esas fuentes.
- **Un solo botón negro por pantalla.**
  - En la página, «Ver los deptos que me alcanzan»; las tarjetas tienen solo borde.
  - En la hoja de un monto, el «↑» del chat.
  - En la hoja de complementar renta, «Guardar».
    - Ese botón va en un pie fijo, fuera de lo que hace scroll.
    - Lo cambié en la revisión visual: a 1280 × 610 quedaba bajo el borde.
- Todo va en Inter (medido en el navegador) y los montos van en miles.
- **CMF**: el enlace «Revisa tus deudas en la CMF» va en la hoja de deudas, como ayuda para revisarlas, y se abre en otra pestaña.
- **«Complementar renta», nunca «codeudor»; sin «pide».**
  - La nota de la lámina decía «se piden»; la reescribí: «Los documentos solo hacen falta cuando inviertes con Franco y toca ir al banco.» **Revísala.**
  - Ojo: el rótulo «Lo que te va a pedir el banco», del paso 4 ya aprobado, sigue diciendo «pedir». No lo toqué.

### Los dos sentidos
- **Página → Franco.**
  - Cada guardado de la página pasa por el mismo guardado de la conversación (`guardarPerfilConversacion`) y marca la hora en `tope_supuestos.afinado`.
  - En cada turno con sesión, la ruta de la conversación lee la fila. Si hay algo afinado después de su sello, lo vuelve a sembrar (`resembrarAfinado`) y recalcula el tope.
  - El guardado siguiente de Franco no pisa lo afinado.
  - Lo mismo no se resiembra dos veces.
- **Franco → página**: lo que se le dice a Franco va a la fila, y la página la lee en vivo.
- **«Compro solo»** borra la segunda renta, en la fila y en Franco.

### La edad exacta y los perfiles que solo tienen el rango
- El plazo sale de la edad exacta: 54 años dan 20 años de crédito, y la página lleva `z=20` al mapa.
- La edad exacta ya se guarda en `tope_supuestos.chips.montos.edad`. **No hace falta SQL.**
- Hoy `inv_perfiles` tiene 5 filas (consulta de solo lectura):
  - 4 tienen la edad exacta;
  - 1 no tiene edad;
  - **ninguna tiene solo el rango**.
- Si apareciera una fila con solo el rango, la cuenta supone el mayor del rango: 39, 49, 54 o 59. La tarjeta lo dice: «Supuse 49 años por tu rango. Sirve para calcular a cuántos años te prestan.»

### Pruebas
- **Tier MI-PERFIL, bloque 8 nuevo.** Cubre:
  - el pedido (una cosa a la vez, en rango);
  - la igualdad con la conversación (preguntas, opciones, ejemplos y rangos);
  - el efecto, y la línea de antes que no promete;
  - los casos de la página de prueba y lo que se dibuja;
  - las hojas: un botón negro, la CMF, el candado contra el doble envío y «Guardar» fuera del scroll;
  - el cableado de las dos rutas y los dos sentidos con las funciones reales;
  - «Compro solo» y las palabras prohibidas.
- **18 mutaciones, las 18 en rojo.** Cada una revierte la línea que vigila:
  - resembrar no pisa las deudas;
  - el sello no avanza;
  - «Compro solo» no borra la renta;
  - el efecto queda al revés;
  - la ruta va sin la marca de afinado;
  - la conversación no resiembra;
  - la CMF queda fuera de su hoja;
  - la línea promete;
  - la pregunta es otra;
  - hay dos botones negros;
  - falta el candado;
  - falta la tarjeta de edad;
  - aparece «codeudor»;
  - en el banco, «Compro solo» no llega a Franco;
  - en el banco, el plazo sale del rango;
  - falta el «cero»;
  - falta el estado sin crédito;
  - «Guardar» queda dentro del scroll.
- **Banco**: los casos MP-07 a MP-11 recorren la conversación de verdad (el guion respondido como en la pantalla) y las cuentas de la página. Mi perfil pasa 11/11; el banco entero es igual a `rojas.json`.
- **Página de prueba `/dev/mi-perfil`** con estos `?caso=`:
  - `medias` (sin afinar);
  - `deudas-igual` (deudas que no cambian el tope);
  - `deudas-baja` (deudas que lo bajan);
  - `renta2` (segunda renta);
  - `edad` (54 años, crédito a 20);
  - `rango` (solo el rango);
  - `deudas-cero` (el banco no presta).

### Revisión visual (`/dev/mi-perfil`, dev local)
- **360 × 740**:
  - tarjetas de 70 px de alto;
  - sin scroll horizontal;
  - la hoja de deudas cabe (245 px) con la CMF a la vista;
  - la de complementar renta abierta entera cabe (607 px) sin scroll propio.
- **Las otras medidas, con la hoja de complementar renta abierta**:
  - **390 × 844**: cabe entera.
  - **1366 × 650**: cabe entera.
  - **1280 × 610 y 1.210 × 615**: el cuerpo hace scroll adentro y «Guardar» queda fijo a la vista.
  - **1920 × 1080**: cabe entera.
- Estados revisados:
  - fuera de rango (aviso de la conversación, «↑» deshabilitado);
  - error al guardar sin sesión («No se pudo guardar. Prueba de nuevo.»);
  - Escape, ✕ y tocar afuera cierran la hoja.
- La consola solo muestra los 401 esperados del guardado sin sesión.
- No se probó con el teclado real del celular.

### Revisión con sesión (qa-puertac-…-c, dev local, mercado de hoy)
1. Abrí la conversación para que sembrara la fila. Después, en la página, guardé las deudas en $300.000: el tope no cambia (UF 3.750, lo limita el pie).
2. Guardé las deudas en $1.200.000. La página dice «Con tus deudas de hoy, el banco no te presta» y la tarjeta «Con esto, hoy el banco no te presta» (captura 07).
3. **Página → Franco**: toqué un chip en la conversación, sin escribir. En ese turno Franco ya tenía las deudas de $1.200.000 y su tope era UF 0 (captura 08).
4. **Franco → página**: le escribí a Franco «ya no tengo deudas, pago 0 al mes». Franco dice UF 3.750, y la página dice «Tus deudas y cuotas · No tienes» y UF 3.750 (capturas 09 y 10).
   - Fue un solo mensaje escrito, con el lector.
   - La cuenta quedó sin deudas, como estaba, pero ahora tiene `afinado.deudas` y «Compras solo» guardados.

### Lo que vi y no es de este paso
- Con el tope en cero, el cartel del mapa dice «Con tu perfil llegas hasta UF 0 y ninguno te alcanza». Funciona, pero el «UF 0» se lee raro.
- Al abrir la conversación, el mensaje «La última vez vimos que puedes comprar hasta UF 3.760» usa el tope guardado con el mercado de otro día. La página, con el de hoy, dice UF 3.750.
