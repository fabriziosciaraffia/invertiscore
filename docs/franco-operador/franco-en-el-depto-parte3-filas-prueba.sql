-- FRANCO DENTRO DEL DEPTO · parte 3 · filas de prueba para la columna «Mis deptos» de la matriz.
-- Lo revisa y lo aplica Claude (no el agente). No toca scraped_properties ni la evaluación de la noche.
--
-- Cuenta: qa-puertac (296de972-60ef-43e0-901c-0f1b03a300a5), en test_accounts con recibe_correos = false.
-- No es la cuenta de Fabrizio ni qa-invierte (la del gate B4, que se niega si encuentra restos).
-- Hoy tiene 0 filas en inv_deptos y 5 informes de renta larga, cada uno salido de un aviso (origenAviso.avisoId).
--
-- Las cinco filas, todas es_prueba = true, origen 'mapa', estado 'elegido':
--   1. 65035bbc… San Miguel       · etapa 'listo'        · CONFIRMADO      · con informe e5e34d31 · sin datos fijos (las cifras salen del informe)
--   2. 074f3973… Estación Central · etapa 'confirmando'  · SIN CONFIRMAR   · con informe 7613cdc8 · sin datos fijos (el caso de 5e724615)
--   3. 00a46e5a… Estación Central · etapa 'confirmando'  · EN PAUSA        · con informe 91229ab8 (pausa por la fila 4)
--   4. 00488114… Estación Central · etapa 'en_firme'     · CON ACUERDO     · con informe 129c02b4 · acuerdo 'con_acuerdo'
--   5. 002be188… San Miguel       · etapa 'confirmando'  · SIN CONFIRMAR   · SIN informe y SIN datos fijos (Franco no simula y lo dice)
-- La pausa la decide deptoConAcuerdo: otro depto elegido del mismo usuario en en_firme/promesa/escritura/inscrito.
-- OJO: con la fila 4 en en_firme, las filas 1, 2 y 5 también leen «en pausa» (es el mismo usuario). Por eso la matriz
-- lee primero las filas 1, 2 y 5 SIN la fila 4 (bloque A) y después aplica el bloque B para la pausa.
-- Corrección del 07-dic-2026 (parte 4): af688ec4 ya no está en avisos_evaluados; la fila 2 pasa a 074f3973 (informe 7613cdc8 de la
-- misma cuenta, Estación Central). Revisado ese día: los cinco avisos están en avisos_evaluados y publicados según publicacion_avisos
-- (último chequeo entre el 02 y el 14-nov-2026); ninguno está hoy en inv_deptos de esta cuenta.
-- EL TRIGGER inv_deptos_transicion es BEFORE UPDATE OF etapa: no corre en un INSERT, así que el insert directo en 'listo' y en
-- 'en_firme' pasa. OJO: por lo mismo, la fila 1 entra en 'listo' SIN la regla que el trigger pide al pasar a 'listo' (inv_ubicaciones
-- confirmada y el análisis en Comprar): ninguno de los cinco avisos tiene fila en inv_ubicaciones. Es una fila de prueba; si la
-- página exigiera esa ubicación para dibujar 'listo', la matriz lo dirá.

-- ── BLOQUE A ────────────────────────────────────────────────────────────────────────────────────────────────
insert into inv_deptos (user_id, aviso_id, estado, origen, datos, elegido_at, es_prueba, etapa, etapa_at)
values
  ('296de972-60ef-43e0-901c-0f1b03a300a5', '65035bbc-0b95-4042-86be-689070136644', 'elegido', 'mapa', null, now(), true, 'listo',       now()),
  ('296de972-60ef-43e0-901c-0f1b03a300a5', '074f3973-ca68-49f5-9f7c-5aa8e05f6345', 'elegido', 'mapa', null, now(), true, 'confirmando', now()),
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
--    and aviso_id in ('65035bbc-0b95-4042-86be-689070136644','074f3973-ca68-49f5-9f7c-5aa8e05f6345',
--                     '00a46e5a-9e6c-4bed-9f04-fd12b9741e08','00488114-2648-448e-9d94-f7344a9bf3f5',
--                     '002be188-860c-4632-94ba-a44c127306ca');
