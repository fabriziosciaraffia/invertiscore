-- ═════════════════════════════════════════════════════════════════════════════
-- EL PANEL CUENTA Y FILTRA CON EL NIVEL DE LA REGLA (tanda 7 de la regla de Comprar, segunda parte, 15-dic-2026)
-- APLICADA por Claude el 16-dic-2026 (schema_migrations 20261216102108, «panel_nivel_regla»): antes y después, 1.689 filas y la misma
-- huella; security_invoker intacto. El archivo se llamó 20261218_…: la fecha iba adelantada y se corrigió a la real.
--
-- Con la regla, nada dentro del informe ni alrededor puede contradecir a la portada. El panel (/dashboard) ya dibuja, en cada fila de un
-- informe con la regla, el chip del nivel («Comprar», «Ajustar», «No conviene») y no el puntaje (regla-comprar/panel-servidor.ts). Pero
-- el filtro por veredicto y sus conteos los hace Postgres con `veredicto_norm` de esta vista, que sale del veredicto del MOTOR
-- (`results.veredicto`): un informe que la portada dice «No conviene» y el motor «Ajusta supuestos» quedaba contado y filtrado como
-- Ajusta. Esta migración cambia UNA expresión: `veredicto_norm` usa el nivel que muestra la regla cuando el informe la trae.
--
-- El nivel que se muestra es el de `nivelVisible` (src/lib/regla-comprar/informe.ts): Comprar → COMPRAR; Ajustar con precio objetivo y
-- rebaja de hasta 15 % → AJUSTA SUPUESTOS; Ajustar sin precio objetivo o con rebaja sobre 15 %, y No conviene → BUSCAR OTRA.
-- `results.regla` solo se escribe si la regla estaba encendida para la persona al crear el informe (reglaParaInforme), así que los
-- informes de antes, los de renta corta y los del asistente no cambian.
--
-- El resto es la definición del catálogo al 15-dic-2026 (pg_get_viewdef), sin otro cambio: mismas columnas, mismo orden,
-- `security_invoker = true`, grants intactos (el objeto es el mismo). `veredicto` (el texto del motor) queda igual.
-- Verificado antes de aplicar: la vista nueva como vista temporal da las mismas filas que la de hoy (hoy no hay informes con la regla).
-- ═════════════════════════════════════════════════════════════════════════════
create or replace view public.analisis_dashboard
with (security_invoker = true)
as
SELECT id,
    user_id,
    nombre,
    direccion,
    comuna,
    tipo_analisis,
    ambas_group_id,
    ambas_role,
    dormitorios,
    banos,
    superficie,
    precio,
    score,
    created_at,
    is_premium,
    pending_payment,
    score_efectivo,
    flujo,
    cap_rate,
    multiplicador,
    veredicto,
    veredicto_norm,
    es_unidad,
    bool_or(veredicto_norm = 'COMPRAR'::text) OVER w AS u_comprar,
    bool_or(veredicto_norm = 'AJUSTA SUPUESTOS'::text) OVER w AS u_ajusta,
    bool_or(veredicto_norm = 'BUSCAR OTRA'::text) OVER w AS u_buscar,
    de_franco
   FROM ( SELECT a.id,
            a.user_id,
            a.nombre,
            a.direccion,
            a.comuna,
            a.tipo_analisis,
            a.ambas_group_id,
            a.ambas_role,
            a.dormitorios,
            a.banos,
            a.superficie,
            a.precio,
            a.score,
            a.created_at,
            a.is_premium,
            a.pending_payment,
                CASE
                    WHEN a.tipo_analisis = 'short-term'::text THEN COALESCE(franco_jsonb_num((a.results -> 'francoScore'::text) -> 'score'::text)::integer, a.score)
                    ELSE a.score
                END AS score_efectivo,
                CASE
                    WHEN a.tipo_analisis = 'short-term'::text THEN COALESCE(franco_jsonb_num(((a.results -> 'escenarios'::text) -> 'base'::text) -> 'flujoCajaMensual'::text), 0::numeric)
                    WHEN jsonb_typeof(a.results -> 'metrics'::text) = 'object'::text THEN COALESCE(franco_jsonb_num((a.results -> 'metrics'::text) -> 'flujoNetoMensual'::text), 0::numeric)
                    ELSE a.arriendo - a.gastos - a.contribuciones
                END AS flujo,
                CASE
                    WHEN a.tipo_analisis = 'short-term'::text THEN franco_jsonb_num(((a.results -> 'escenarios'::text) -> 'base'::text) -> 'capRate'::text) * 100::numeric
                    ELSE franco_jsonb_num((a.results -> 'metrics'::text) -> 'capRate'::text)
                END AS cap_rate,
            franco_jsonb_num((a.results -> 'exitScenario'::text) -> 'multiplicadorCapital'::text) AS multiplicador,
                CASE
                    WHEN a.tipo_analisis = 'short-term'::text THEN COALESCE((a.results -> 'francoScore'::text) ->> 'veredicto'::text, a.results ->> 'veredicto'::text)
                    ELSE COALESCE(a.results ->> 'veredicto'::text, a.results ->> 'francoVerdict'::text, a.results ->> 'engineSignal'::text)
                END AS veredicto,
                CASE
                    -- LA REGLA DE COMPRAR (tanda 7, segunda parte): el nivel que muestra la portada.
                    WHEN a.tipo_analisis IS DISTINCT FROM 'short-term'::text AND jsonb_typeof(a.results -> 'regla'::text) = 'object'::text THEN
                        CASE (a.results -> 'regla'::text) ->> 'nivel'::text
                            WHEN 'Comprar'::text THEN 'COMPRAR'::text
                            WHEN 'Ajustar'::text THEN
                                CASE
                                    WHEN COALESCE(jsonb_typeof((a.results -> 'regla'::text) -> 'objetivoUF'::text), 'null'::text) = 'null'::text
                                      OR ((a.results -> 'regla'::text) ->> 'rebajaSobre15'::text) = 'true'::text THEN 'BUSCAR OTRA'::text
                                    ELSE 'AJUSTA SUPUESTOS'::text
                                END
                            ELSE 'BUSCAR OTRA'::text
                        END
                    WHEN a.tipo_analisis = 'short-term'::text THEN COALESCE(franco_normalize_verdict(COALESCE((a.results -> 'francoScore'::text) ->> 'veredicto'::text, a.results ->> 'veredicto'::text)), 'BUSCAR OTRA'::text)
                    ELSE COALESCE(franco_normalize_verdict(COALESCE(a.results ->> 'veredicto'::text, a.results ->> 'francoVerdict'::text, a.results ->> 'engineSignal'::text)),
                    CASE
                        WHEN a.score >= 70 THEN 'COMPRAR'::text
                        WHEN a.score >= 45 THEN 'AJUSTA SUPUESTOS'::text
                        ELSE 'BUSCAR OTRA'::text
                    END)
                END AS veredicto_norm,
            a.ambas_group_id IS NULL OR a.ambas_role = 'ltr'::text AS es_unidad,
            COALESCE(jsonb_typeof((a.input_data -> 'origenAviso'::text) -> 'avisoId'::text) = 'string'::text, false) AS de_franco
           FROM analisis a) f
  WINDOW w AS (PARTITION BY user_id, (COALESCE(ambas_group_id, id)));
