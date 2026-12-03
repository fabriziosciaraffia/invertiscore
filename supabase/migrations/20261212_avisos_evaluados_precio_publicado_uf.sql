-- ─────────────────────────────────────────────────────────────────────────────
-- EL PRECIO PUBLICADO EN UF, CON LA UF DEL DÍA DEL LISTADO (03-dic-2026, decisión de Fabrizio; la aplica Claude).
-- La medición de la noche del 03-dic-2026 mostró que el 87 % de los avisos (21.452 de 24.735 candidatos) está publicado en UF y el
-- listado lo guarda en pesos convertidos con la UF del día: su «precio en pesos» cambia cada noche y comparar pesos contra pesos los
-- volvía pendientes (~11.800). Regla nueva (src/lib/avisos/depurar.ts › precioCambiado): hay cambio de precio solo si cambian los pesos
-- Y TAMBIÉN el precio en UF con la UF del día del listado (a 2 decimales), o cambia la moneda, o la fila está vacía.
-- Demostrada antes de construir con el listado del 02-dic contra el del 03-dic: 25 marcados (los 25 cambios reales, revisados a
-- mano), contra 21.503 con pesos contra pesos; con la UF del día anterior serían 431, así que el portal convierte con la del mismo día.
-- Relleno: el día del listado de cada precio guardado sale del historial (la fila de scraped_properties_precios con ese mismo precio,
-- la más reciente) y su UF de uf_diaria. Si no se encuentra, queda vacío y la noche lo cuenta como cambiado (se reevalúa una vez).
-- No escribe en scraped_properties ni en scraped_properties_precios: solo los lee.
-- ─────────────────────────────────────────────────────────────────────────────
alter table public.avisos_evaluados
  add column if not exists precio_publicado_uf numeric;

update public.avisos_evaluados e
set precio_publicado_uf = case
  when e.moneda_publicada = 'UF' then e.precio_publicado
  else (
    select round(e.precio_publicado / u.valor, 2)
    from public.scraped_properties_precios h
    join public.uf_diaria u on u.fecha = (h.visto_en at time zone 'America/Santiago')::date
    where h.property_id = e.aviso_id and h.precio = e.precio_publicado and h.moneda = e.moneda_publicada
    order by h.visto_en desc, h.id desc
    limit 1
  )
end
where e.precio_publicado is not null and e.precio_publicado_uf is null;
