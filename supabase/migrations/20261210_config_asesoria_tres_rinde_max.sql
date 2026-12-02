-- ─────────────────────────────────────────────────────────────────────────────
-- EL TOPE DE RENTABILIDAD DE LOS 3 MEJORES (02-dic-2026, decisión de Fabrizio; aplicada por Claude el 02-dic-2026).
-- Ninguno de los 3 mejores de la asesoría rinde más de este valor al año por arriendo (cap rate), en %. Lo leen la ruta de los
-- 3 mejores y el perfil guardado (src/lib/asesoria/servidor.ts › leerRindeMaxTres); si la fila falta o el valor es raro, el código
-- usa 7 % (tres.ts › RINDE_MAX_TRES_POR_DEFECTO). Solo la selección de los 3: el mapa, los conteos y las tarjetas no lo usan.
-- Estado verificado al agregarla al repo: config.asesoria_tres_rinde_max_pct = 7.
-- ─────────────────────────────────────────────────────────────────────────────
insert into public.config (key, value, updated_at)
values ('asesoria_tres_rinde_max_pct', '7', now())
on conflict (key) do update set value = excluded.value, updated_at = now();
