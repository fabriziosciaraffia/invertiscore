-- ─────────────────────────────────────────────────────────────────────────────
-- «CERCA DEL METRO» Y «CERCA DE ESTE DEPTO» SON VALORES DISTINTOS (Franco operador, etapa 1 bis, 02-dic-2026).
-- El chat guardaba «Cerca del metro» como donde = 'cerca', que en Invierte con Franco significa «cerca del depto con que entró». Desde
-- esta migración el chat guarda 'metro' (src/lib/asesoria/perfil.ts › dondeDePerfil) e Invierte lo lee como tal.
--   1. El check de inv_perfiles.donde suma 'metro'.
--   2. Los 'cerca' que guardó el chat pasan a 'metro'. Se reconocen porque sus supuestos son los del chat (tope_supuestos->>'fuente' =
--      'asesoria'): confirmarPerfil de Invierte escribe los suyos, sin esa fuente. Medido el 02-dic-2026: 1 fila (de prueba).
-- Va ANTES del deploy del código: con el check viejo, el chat no podría guardar 'metro'.
-- ─────────────────────────────────────────────────────────────────────────────
alter table public.inv_perfiles drop constraint if exists inv_perfiles_donde_check;
alter table public.inv_perfiles add constraint inv_perfiles_donde_check check (donde = any (array['cerca', 'comuna', 'convenga', 'metro']));

update public.inv_perfiles set donde = 'metro'
where donde = 'cerca' and tope_supuestos->>'fuente' = 'asesoria';
