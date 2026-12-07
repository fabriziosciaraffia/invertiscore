-- FRANCO DENTRO DEL DEPTO · parte 3 · filas de prueba para la columna «Mis deptos» de la matriz.
-- Lo revisa y lo aplica Claude (no el agente). No toca scraped_properties ni la evaluación de la noche.
--
-- Cuenta: qa-puertac (296de972-60ef-43e0-901c-0f1b03a300a5), en test_accounts con recibe_correos = false.
-- No es la cuenta de Fabrizio ni qa-invierte (la del gate B4, que se niega si encuentra restos).
-- Hoy tiene 0 filas en inv_deptos y 5 informes de renta larga, cada uno salido de un aviso (origenAviso.avisoId).
--
-- Las cinco filas, todas es_prueba = true, origen 'mapa', estado 'elegido':
--   1. 65035bbc… San Miguel       · etapa 'listo'        · CONFIRMADO      · con informe e5e34d31 · sin datos fijos (las cifras salen del informe)
--   2. af688ec4… Estación Central · etapa 'confirmando'  · SIN CONFIRMAR   · con informe e6203ac5 · sin datos fijos (el caso de 5e724615)
--   3. 00a46e5a… Estación Central · etapa 'confirmando'  · EN PAUSA        · con informe 91229ab8 (pausa por la fila 4)
--   4. 00488114… Estación Central · etapa 'en_firme'     · CON ACUERDO     · con informe 129c02b4 · acuerdo 'con_acuerdo'
--   5. 002be188… San Miguel       · etapa 'confirmando'  · SIN CONFIRMAR   · SIN informe y SIN datos fijos (Franco no simula y lo dice)
-- La pausa la decide deptoConAcuerdo: otro depto elegido del mismo usuario en en_firme/promesa/escritura/inscrito.
-- OJO: con la fila 4 en en_firme, las filas 1, 2 y 5 también leen «en pausa» (es el mismo usuario). Por eso la matriz
-- lee primero las filas 1, 2 y 5 SIN la fila 4 (bloque A) y después aplica el bloque B para la pausa.
-- Los cinco avisos están publicados (publicacion_avisos) el 06-dic-2026.

-- ── BLOQUE A ────────────────────────────────────────────────────────────────────────────────────────────────
insert into inv_deptos (user_id, aviso_id, estado, origen, datos, elegido_at, es_prueba, etapa, etapa_at)
values
  ('296de972-60ef-43e0-901c-0f1b03a300a5', '65035bbc-0b95-4042-86be-689070136644', 'elegido', 'mapa', null, now(), true, 'listo',       now()),
  ('296de972-60ef-43e0-901c-0f1b03a300a5', 'af688ec4-e16c-46d2-8c12-95ed2bec2107', 'elegido', 'mapa', null, now(), true, 'confirmando', now()),
  ('296de972-60ef-43e0-901c-0f1b03a300a5', '00a46e5a-9e6c-4bed-9f04-fd12b9741e08', 'elegido', 'mapa', null, now(), true, 'confirmando', now()),
  ('296de972-60ef-43e0-901c-0f1b03a300a5', '002be188-860c-4632-94ba-a44c127306ca', 'elegido', 'mapa', null, now(), true, 'confirmando', now())
on conflict (user_id, aviso_id) do nothing;

-- ── BLOQUE B (la pausa: se aplica después de leer el bloque A) ─────────────────────────────────────────────
insert into inv_deptos (user_id, aviso_id, estado, origen, datos, elegido_at, es_prueba, etapa, etapa_at, acuerdo, acuerdo_at)
values
  ('296de972-60ef-43e0-901c-0f1b03a300a5', '00488114-2648-448e-9d94-f7344a9bf3f5', 'elegido', 'mapa', null, now(), true, 'en_firme', now(), 'con_acuerdo', now())
on conflict (user_id, aviso_id) do nothing;

-- ── LIMPIEZA (cuando la matriz ya no las necesite) ──────────────────────────────────────────────────────────
-- delete from inv_deptos
--  where user_id = '296de972-60ef-43e0-901c-0f1b03a300a5' and es_prueba = true
--    and aviso_id in ('65035bbc-0b95-4042-86be-689070136644','af688ec4-e16c-46d2-8c12-95ed2bec2107',
--                     '00a46e5a-9e6c-4bed-9f04-fd12b9741e08','00488114-2648-448e-9d94-f7344a9bf3f5',
--                     '002be188-860c-4632-94ba-a44c127306ca');
