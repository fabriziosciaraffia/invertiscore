-- ─────────────────────────────────────────────────────────────────────────────
-- EL PRECIO PUBLICADO CON QUE SE EVALUÓ CADA AVISO (02-dic-2026, decisión de Fabrizio; aplicada por Claude el 02-dic-2026).
-- La noche comparaba el precio en UF con 0,5 de tolerancia, y un aviso en pesos con el mismo precio volvía a la cola cada vez que se
-- movía la UF (~5.000 de las ~5.200 reevaluaciones del 02-dic-2026). Desde ahora compara en la moneda del aviso (pesos contra pesos,
-- UF contra UF; cambiar de moneda es cambiar), con estas dos columnas (src/lib/avisos/depurar.ts › precioCambiado). Una fila sin el
-- precio publicado cuenta como cambiada.
-- Relleno inicial con la publicación de hoy, salvo las filas que tuvieron un cambio real de precio después de su última evaluación
-- (precios_uf): esas quedan vacías y la noche las reevalúa. Estado verificado al aplicarla: 21.494 filas rellenas (19.957 CLP y
-- 1.537 UF), todas iguales a la publicación de hoy; 33 sin rellenar a propósito.
-- ─────────────────────────────────────────────────────────────────────────────
alter table public.avisos_evaluados
  add column if not exists precio_publicado numeric,
  add column if not exists moneda_publicada text;

update public.avisos_evaluados e
set precio_publicado = s.precio, moneda_publicada = s.moneda
from public.scraped_properties s
where s.id = e.aviso_id
  and e.precio_publicado is null
  and not exists (
    select 1 from public.precios_uf p
    where p.property_id = e.aviso_id and p.visto_en > e.evaluado_at
  );
