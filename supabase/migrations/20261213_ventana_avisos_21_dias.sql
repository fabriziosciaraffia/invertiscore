-- ─────────────────────────────────────────────────────────────────────────────
-- LA VENTANA DE LOS AVISOS ES DE 21 DÍAS POR AVISO (13-dic-2026, decisión de Fabrizio). APLICADA POR CLAUDE EL 13-DIC-2026
-- (migración ventana_avisos_21_dias): este archivo reproduce lo que quedó en la base, para que el repo diga lo mismo.
--
-- La regla (la misma que src/lib/avisos/ventana-lectura.ts, tier VENTANA-LECTURA): un aviso se muestra si su última lectura
-- tiene 21 días o menos. Sin ancla en la última lectura global ni umbral de 48 horas: lo que no se vuelve a ver sale solo a los
-- 21 días, aviso por aviso, y no se marca inactivo por eso. Ninguna línea de fecha a la vista del público; la fecha de la última
-- lectura se ve solo en /admin/operacion.
--
-- Qué cambia:
--   1 · `ventana_avisos_desde()`: devuelve now() − 21 días. Solo la ejecutan postgres y service_role.
--   2 · `invierte_alternativas`: la línea de la ventana pasa a `c_sp.scraped_at >= v_desde`, con `v_desde := ventana_avisos_desde()`
--       una vez al comenzar (y su declaración). Todo lo demás es la definición que había en la base, incluida la regla del
--       precio bajo el radio de 20261215_alternativas_precio_bajo_radio (no la del 0,65 sobre precioM2UF, ya reemplazada).
--
-- COMPROBADO al escribir este archivo (13-dic-2026): el md5 de cada CREATE de abajo, sin el «;» final, es igual al de
-- pg_get_functiondef en la base: ventana_avisos_desde 226780381bf55a66253912bb7e8c030e, invierte_alternativas
-- ef3e59b019b397283ad45b6574d37be7. Claude midió al aplicarla: con 40 avisos Comprar, 406 filas antes y 406 después, cero diferencias.
-- Ninguna otra función SQL de la base filtra avisos con 7 días fijos (revisado en pg_proc el 13-dic-2026).
-- ─────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.ventana_avisos_desde()
 RETURNS timestamp with time zone
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select now() - interval '21 days'
$function$
;

revoke execute on function public.ventana_avisos_desde() from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.invierte_alternativas(p_aviso uuid, p_modo text, p_tope numeric, p_comunas text[] DEFAULT NULL::text[], p_excluir uuid[] DEFAULT NULL::uuid[], p_max integer DEFAULT 12, p_min_comp integer DEFAULT 6)
 RETURNS TABLE(aviso_id uuid, comuna text, distancia_m integer, superficie_m2 numeric, dormitorios integer, precio_uf numeric, flujo integer, score integer, nivel text)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
 SET plan_cache_mode TO 'force_custom_plan'
AS $function$
#variable_conflict use_variable
declare
  e record;
  c record;
  v_niveles text[];
  v_nivel text;
  v_revisados integer;
  v_aceptados integer;
  a_loc geography[];
  a_d integer[];
  a_b integer[];
  a_m2 numeric[];
  a_p numeric[];
  a_pub bigint[];
  i integer;
  v_dup boolean;
  c_pub bigint;
  v_desde timestamptz;
begin
  -- La ventana vigente (13-dic-2026, ventana_avisos_desde): ultima lectura del aviso de 21 dias o menos.
  v_desde := public.ventana_avisos_desde();

  select sp.location, sp.superficie_m2 as m2, sp.dormitorios as d, sp.banos as b, sp.comuna, ae.precio_uf as p,
         (select ap.publicador_id from avisos_publicador ap where ap.aviso_id = sp.id limit 1) as pub
    into e
  from scraped_properties sp
  left join avisos_evaluados ae on ae.aviso_id = sp.id
  where sp.id = p_aviso;
  if e.location is null or e.m2 is null or e.m2 <= 0 or e.d is null then
    aviso_id := null; comuna := null; distancia_m := null; superficie_m2 := null; dormitorios := null; precio_uf := null;
    flujo := null; score := null; nivel := 'solo_elegido';
    return next;
    return;
  end if;

  v_niveles := case p_modo
                 when 'cerca' then array['cerca', 'tres_km', 'comuna']
                 when 'comuna' then array['comuna']
                 else array['perfil']
               end;

  foreach v_nivel in array v_niveles loop
    v_revisados := 0; v_aceptados := 0;
    a_loc := array[]::geography[]; a_d := array[]::integer[]; a_b := array[]::integer[];
    a_m2 := array[]::numeric[]; a_p := array[]::numeric[]; a_pub := array[]::bigint[];

    for c in
      select c_sp.id, c_sp.comuna as com, c_sp.location as loc, c_sp.superficie_m2 as m2, c_sp.dormitorios as d, c_sp.banos as b,
             ev.precio_uf as p, ev.flujo_20 as flujo, ev.score_20 as score, coalesce((ev.arriendo->>'radio')::int, 1000) as radio_arr,
             st_distance(c_sp.location, e.location)::int as dist
      from scraped_properties c_sp
      join avisos_evaluados ev on ev.aviso_id = c_sp.id
      where c_sp.is_active
        and coalesce(c_sp.condicion, 'usado') = 'usado'
        and c_sp.scraped_at >= v_desde
        and c_sp.id <> p_aviso
        and not (c_sp.id = any(coalesce(p_excluir, array[]::uuid[])))
        and ev.veredicto_20 = 'COMPRAR'
        and ev.precio_uf <= p_tope
        and c_sp.superficie_m2 between e.m2 * 0.8 and e.m2 * 1.2
        and c_sp.dormitorios between e.d - 1 and e.d + 1
        and case v_nivel
              when 'cerca' then st_dwithin(c_sp.location, e.location, 1500)
              when 'tres_km' then st_dwithin(c_sp.location, e.location, 3000)
              when 'comuna' then c_sp.comuna = e.comuna
              else (p_comunas is null or cardinality(p_comunas) = 0 or c_sp.comuna = any(p_comunas))
            end
        and (coalesce((ev.venta->>'n')::numeric, 0) >= 10 and (ev.venta->>'precioM2UF')::numeric > 0 and c_sp.superficie_m2 > 0 and ev.precio_uf < 0.6 * (ev.venta->>'precioM2UF')::numeric * c_sp.superficie_m2) is not true
        and not (
              coalesce(c_sp.titulo, '') ~* '(dptos?|deptos?|departamentos?)\s+unidos'
           or coalesce(c_sp.titulo, '') ~* '(edificio completo|venta,?\s+(de\s+)?edificio)'
           or (coalesce(c_sp.titulo, '') ~* '\moficina\M' and coalesce(c_sp.titulo, '') !~* '(depto|dpto|departamento)')
           or coalesce(c_sp.titulo, '') ~* 'local comercial'
           or coalesce(c_sp.titulo, '') ~* '(venta de terreno|^\W*terreno)'
           or (coalesce(c_sp.titulo, '') ~* '\mcasa\M' and coalesce(c_sp.titulo, '') !~* '(tipo casa|casa tipo)')
        )
      order by (c_sp.dormitorios = e.d) desc,
               case when v_nivel = 'perfil' then 0
                    when st_distance(c_sp.location, e.location) <= 800 then 0
                    when st_distance(c_sp.location, e.location) <= 1500 then 1
                    when st_distance(c_sp.location, e.location) <= 3000 then 2
                    else 3 end,
               floor(abs(c_sp.superficie_m2 - e.m2) / e.m2 / 0.05),
               ev.flujo_20 desc nulls last,
               ev.score_20 desc nulls last,
               c_sp.id
    loop
      v_revisados := v_revisados + 1;
      exit when v_revisados > 600;

      c_pub := null;
      select ap.publicador_id into c_pub from avisos_publicador ap where ap.aviso_id = c.id limit 1;
      v_dup := st_dwithin(c.loc, e.location, 30) and c.d = e.d and c.b is not distinct from e.b and abs(c.m2 - e.m2) <= 1
               and e.p is not null and abs(c.p / e.p - 1) <= 0.03 and (c_pub is null or e.pub is null or c_pub <> e.pub);
      if not v_dup then
        for i in 1..coalesce(array_length(a_loc, 1), 0) loop
          if st_dwithin(c.loc, a_loc[i], 30) and c.d = a_d[i] and c.b is not distinct from a_b[i] and abs(c.m2 - a_m2[i]) <= 1
             and abs(c.p / a_p[i] - 1) <= 0.03 and (c_pub is null or a_pub[i] is null or c_pub <> a_pub[i]) then
            v_dup := true;
            exit;
          end if;
        end loop;
      end if;
      continue when v_dup;

      -- PIN SOSPECHOSO (20-nov-2026): un punto genérico conocido, o un punto que comparten avisos de venta activos de comunas distintas.
      continue when exists (select 1 from pines_genericos g
                            where st_dwithin(st_setsrid(st_makepoint(g.lng::float8, g.lat::float8), 4326)::geography, c.loc, 5));
      continue when exists (select 1 from scraped_properties o
                            where o.type = 'venta' and o.is_active and o.id <> c.id
                              and st_dwithin(o.location, c.loc, 1)
                              and o.comuna is not null and c.com is not null and o.comuna <> c.com);

      continue when (select count(*) from scraped_properties a
                     where a.type = 'arriendo' and a.is_active
                       and st_dwithin(a.location, c.loc, c.radio_arr)
                       and a.superficie_m2 between c.m2 * 0.8 and c.m2 * 1.2) < p_min_comp;

      aviso_id := c.id; comuna := c.com; distancia_m := c.dist; superficie_m2 := c.m2; dormitorios := c.d; precio_uf := c.p;
      flujo := c.flujo; score := c.score; nivel := v_nivel;
      return next;
      v_aceptados := v_aceptados + 1;
      a_loc := a_loc || c.loc; a_d := a_d || c.d; a_b := a_b || c.b; a_m2 := a_m2 || c.m2; a_p := a_p || c.p; a_pub := a_pub || c_pub;
      exit when v_aceptados >= p_max;
    end loop;

    if v_aceptados > 0 then
      return;
    end if;
  end loop;

  aviso_id := null; comuna := null; distancia_m := null; superficie_m2 := null; dormitorios := null; precio_uf := null;
  flujo := null; score := null; nivel := 'solo_elegido';
  return next;
end;
$function$
;
