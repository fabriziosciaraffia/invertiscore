-- «Avísame» sin perfil de búsqueda: solo el aviso, no el semanal (19-dic-2026, segunda vuelta; decisión de Fabrizio).
-- Quien toca «Avísame cuando me alcance» en Mi perfil y no recibía el semanal por ninguna vía (sin perfil de búsqueda, sin informes, sin
-- «Lo que sigue») queda con esta marca: el semanal lo deja fuera (src/lib/guia/semanal-servidor.ts › personasSemanal), y los demás correos
-- (el del día, el carrito, el recordatorio del pack, el anuncio de Invierte) no la leen, así que los sigue recibiendo. NO es la baja
-- general (`semanal_baja_at`), que los corta todos. Prender el semanal en /cuenta la borra; «Dejar de recibirlos» no la toca.
-- Sin índice ni función nueva: se lee con un `is null` en la misma consulta de personasSemanal que ya filtra `semanal_baja_at`, y la tabla
-- queda con su RLS y su política de siempre (374 filas el 19-dic-2026; la columna nueva solo la escribe el servidor).
alter table public.perfil_busqueda add column if not exists semanal_solo_aviso_at timestamptz null;

comment on column public.perfil_busqueda.semanal_solo_aviso_at is
  'Entró solo por «Avísame cuando me alcance» sin perfil de búsqueda (19-dic-2026): sin el correo semanal, con los demás correos. La borra prender el semanal en /cuenta.';
