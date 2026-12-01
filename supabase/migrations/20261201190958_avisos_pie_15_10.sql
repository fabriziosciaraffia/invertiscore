-- avisos_pie_15_10 — Parte A (financiamiento sobre 80 %): el mismo aviso evaluado con pie 15 % y 10 % a 30 años, junto a
-- veredicto_20 / veredicto_30. Aplicada por Claude el 01-dic-2026 (versión 20261201190958). Solo columnas nuevas, nulas.
-- OJO: veredicto_20_15 / score_20_15 / flujo_20_15 son OTRA COSA (pie 20 % a 15 años, plazos cortos de la asesoría, 27-nov-2026):
-- las de esta migración son veredicto_15 / veredicto_10 (pie 15 % y 10 %, a 30 años).
alter table public.avisos_evaluados
  add column if not exists veredicto_15 text,
  add column if not exists score_15 integer,
  add column if not exists flujo_15 integer,
  add column if not exists veredicto_10 text,
  add column if not exists score_10 integer,
  add column if not exists flujo_10 integer;

comment on column public.avisos_evaluados.veredicto_15 is 'Veredicto con pie 15 % y 30 años (Parte A: financiamiento 85 %).';
comment on column public.avisos_evaluados.veredicto_10 is 'Veredicto con pie 10 % y 30 años (Parte A: financiamiento 90 %).';
