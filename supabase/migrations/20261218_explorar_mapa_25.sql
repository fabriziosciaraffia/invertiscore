-- explorar_mapa_25 · PROPUESTA (18-dic-2026), SIN APLICAR: la aplica Claude, no el agente.
-- El mapa con los tres colores a 25 AÑOS desde las columnas que la noche YA calcula (veredicto_20_25 / veredicto_30_25, score y flujo).
-- Decisión de Fabrizio del 18-dic-2026 (opción «a» del recálculo): «el mapa usa las columnas de 25 años que la noche ya calcula». No toca
-- la evaluación nocturna ni escribe nada: solo lee.
--   · clase 0 = Comprar a 25 años; 1 = Ajustar a 25 años (TODOS: el «Conviene desde UF X» a 25 años la noche no lo guarda, se calcula por
--     comuna solo para estos, y el que no llega a Comprar dentro del tope pasa a No conviene); 2 = el resto (No conviene).
--   · Para los Ajustar devuelve lo guardado para la combinación (`combos -> clave`, «20-25» o «30-25») y `evaluado_at`, para que la app use
--     el descuento ya calculado si vale (24 horas y posterior a la evaluación de la fila: explorar.ts › comboVigente).
--   · El mismo universo que explorar_mapa_todos (solo usados, con coordenadas, en la ventana, sin arriendo sospechoso ni precio
--     imposible, sin despublicados) y la misma «alta» (el primer eslabón de avisos_gemelos), con los tramos del flujo a 25 años.
--   · Sin la regla de Comprar (`nivel_activo`): esa regla existe solo a 30 años.
-- Llamadores: explorar/portal-servidor.ts › nocheA25 (el universo de Gran Santiago y la capa de una comuna).
-- Medición (CLAUDE.md, antes de mergear; solo lectura, 18-dic-2026): el cuerpo como SELECT suelto con los argumentos reales (las 25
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
