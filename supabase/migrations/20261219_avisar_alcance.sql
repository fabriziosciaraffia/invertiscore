-- «Avísame cuando me alcance» (Mi perfil, paso 6, parte E, 19-dic-2026; decisión 3 de Fabrizio): la marca propia de quien lo pidió.
-- No se escribe «Ya» por la persona: el cron del aviso inmediato lee esta marca junto al «Ya» (src/lib/guia/inmediato.ts › estadoYa),
-- corre desde la más reciente de las dos y vence igual, a los 60 días, con la misma pregunta de un clic. «Dejar de recibirlos» la borra;
-- «Quiero comprar ya» en la pregunta la renueva y las otras dos respuestas la borran.
-- Sin función nueva ni índice: el cron la lee con un `is not null` sobre perfil_busqueda (una fila por persona), y la
-- tabla queda con su RLS y su política de siempre (374 filas el 19-dic-2026; la columna nueva solo la escribe el servidor).
alter table public.perfil_busqueda add column if not exists avisar_alcance_at timestamptz null;

comment on column public.perfil_busqueda.avisar_alcance_at is
  'Avísame cuando me alcance (Mi perfil, 19-dic-2026): desde cuándo lo pidió. Vale como un «Ya» para el aviso inmediato, sin tocar horizonte_compra.';
