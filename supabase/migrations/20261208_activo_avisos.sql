-- ─────────────────────────────────────────────────────────────────────────────
-- LA REGLA DEL ACTIVO EN PARALELO (02-dic-2026; aprobada por Fabrizio). PARA QUE LO APLIQUE CLAUDE antes de que el cron escriba;
-- no lo aplica el agente. Cálculo sin mostrar: nada cambia en el mapa ni en el informe. No toca scraped_properties ni
-- scraped_properties_precios.
--
-- · Columnas propias en avisos_evaluados: las escribe SOLO el cron /api/cron/activo-avisos (src/lib/activo/regla-activo.ts ›
--   COLUMNAS_ACTIVO), por update; ningún otro proceso las lee todavía. avisos_evaluados ya tiene RLS sin políticas: las columnas
--   nuevas no quedan a la vista de los clientes.
-- · sii_freno_comuna: el freno gradual por comuna (mitad del diferencial negativo desde 2016 × pares / (pares + 300), tope 1 punto;
--   nunca un diferencial positivo), recalculado con cada corte del SII por scripts/sii/freno.py. Las filas de abajo son las del
--   corte del 30-10-2026. Sin filas, el freno es 0 (para apagar lo del SII: delete ... where origen = 'sii').
-- · activo_comparacion_diaria: una fila por día con cuántos avisos tienen un nivel distinto al veredicto del mapa (pie 20 %), para
--   ver si la regla es estable noche a noche.
-- Mientras esto no esté aplicado, el cron cierra sin trabajo y sin escribir.
-- ─────────────────────────────────────────────────────────────────────────────

alter table public.avisos_evaluados
  add column if not exists g_empate numeric(6,2),            -- % real anual que deja la TIR sin deuda a 10 años en tasa + 0,5
  add column if not exists tir_sin_deuda_g1 numeric(6,2),    -- la TIR sin deuda con g 1 % (control)
  add column if not exists valor_medio_uf numeric(12,0),     -- el valor del medio (precio, ingreso, radio)
  add column if not exists valor_medio_testigo text,         -- 'precio' | 'ingreso' | 'radio' | 'menor: …' | 'sin valor'
  add column if not exists g_pesimista numeric(5,2),         -- 1 % + freno de la comuna al calcular
  add column if not exists g_normal numeric(5,2),            -- 3 % + freno
  add column if not exists nivel_activo text check (nivel_activo in ('Comprar', 'Ajustar', 'No conviene')),
  add column if not exists rebaja_comprar_pct numeric(5,1),  -- solo Ajustar con rebaja ≤ 15 % (el precio objetivo); null si no
  add column if not exists rebaja_sobre_15 boolean,          -- Ajustar cuya rebaja pasa de 15 % (sin precio objetivo)
  add column if not exists activo_version text,              -- versión de la regla ('activo-2026-12-02')
  add column if not exists activo_at timestamptz;

create table if not exists public.sii_freno_comuna (
  comuna text primary key,                                   -- como la escriben los avisos; «Santiago» junta 13101, 13134 y 13135
  origen text not null default 'sii' check (origen in ('sii')),
  corte date not null,
  pares_desde_2016 int not null,
  diferencial_pct numeric(6,2) not null,                     -- mediana de la comuna − la de la RM, reventa a 5 años desde 2016
  freno_pct numeric(5,2) not null check (freno_pct <= 0 and freno_pct >= -1),
  calculado_at timestamptz not null default now()
);

create table if not exists public.activo_comparacion_diaria (
  fecha date primary key,
  version text not null,
  avisos int not null,                                       -- avisos de venta activos con nivel calculado
  cambian int not null,                                      -- con un nivel distinto al veredicto del mapa (pie 20 %)
  por_nivel jsonb not null,                                  -- {'usado|Comprar': n, …}
  transiciones jsonb not null,                               -- {'Comprar → Ajustar': n, …} (mapa → regla)
  calculado_at timestamptz not null default now()
);

alter table public.sii_freno_comuna enable row level security;
alter table public.activo_comparacion_diaria enable row level security;
revoke all on public.sii_freno_comuna, public.activo_comparacion_diaria from anon, authenticated;

-- El freno del corte del 30-10-2026 (scripts/sii/freno.py).
insert into public.sii_freno_comuna (comuna, origen, corte, pares_desde_2016, diferencial_pct, freno_pct) values
  ('Las Condes', 'sii', '2026-10-30', 914, 0.02, 0.00),
  ('Providencia', 'sii', '2026-10-30', 521, 0.13, 0.00),
  ('Ñuñoa', 'sii', '2026-10-30', 476, 0.51, 0.00),
  ('Vitacura', 'sii', '2026-10-30', 296, 0.04, 0.00),
  ('La Florida', 'sii', '2026-10-30', 223, 0.56, 0.00),
  ('San Miguel', 'sii', '2026-10-30', 153, 0.17, 0.00),
  ('Lo Barnechea', 'sii', '2026-10-30', 152, -0.29, -0.05),
  ('Macul', 'sii', '2026-10-30', 111, -1.09, -0.15),
  ('Maipú', 'sii', '2026-10-30', 153, 0.96, 0.00),
  ('Recoleta', 'sii', '2026-10-30', 96, -1.35, -0.16),
  ('Puente Alto', 'sii', '2026-10-30', 137, 2.98, 0.00),
  ('Quilicura', 'sii', '2026-10-30', 128, 3.13, 0.00),
  ('Estación Central', 'sii', '2026-10-30', 115, -1.98, -0.27),
  ('San Bernardo', 'sii', '2026-10-30', 91, 4.80, 0.00),
  ('Independencia', 'sii', '2026-10-30', 99, -2.44, -0.30),
  ('Huechuraba', 'sii', '2026-10-30', 59, 0.27, 0.00),
  ('Quinta Normal', 'sii', '2026-10-30', 67, 0.94, 0.00),
  ('Peñalolén', 'sii', '2026-10-30', 41, 1.68, 0.00),
  ('La Reina', 'sii', '2026-10-30', 22, -0.01, -0.00),
  ('La Cisterna', 'sii', '2026-10-30', 47, -0.11, -0.01),
  ('Pudahuel', 'sii', '2026-10-30', 54, 1.25, 0.00),
  ('Conchalí', 'sii', '2026-10-30', 33, -1.20, -0.06),
  ('Lo Prado', 'sii', '2026-10-30', 44, 0.81, 0.00),
  ('Cerrillos', 'sii', '2026-10-30', 49, 0.70, 0.00),
  ('Renca', 'sii', '2026-10-30', 48, 0.82, 0.00),
  ('Colina', 'sii', '2026-10-30', 67, 5.87, 0.00),
  ('El Bosque', 'sii', '2026-10-30', 55, 4.82, 0.00),
  ('Lo Espejo', 'sii', '2026-10-30', 46, 2.26, 0.00),
  ('La Pintana', 'sii', '2026-10-30', 34, 3.52, 0.00),
  ('San Joaquín', 'sii', '2026-10-30', 23, -0.48, -0.02),
  ('Peñaflor', 'sii', '2026-10-30', 22, 1.41, 0.00),
  ('Pedro Aguirre Cerda', 'sii', '2026-10-30', 14, 4.92, 0.00),
  ('La Granja', 'sii', '2026-10-30', 12, -0.43, -0.01),
  ('Cerro Navia', 'sii', '2026-10-30', 12, 2.06, 0.00),
  ('Melipilla', 'sii', '2026-10-30', 14, 1.19, 0.00),
  ('San Ramón', 'sii', '2026-10-30', 9, 1.65, 0.00),
  ('Talagante', 'sii', '2026-10-30', 6, 4.99, 0.00),
  ('Paine', 'sii', '2026-10-30', 7, 5.81, 0.00),
  ('El Monte', 'sii', '2026-10-30', 6, 1.59, 0.00),
  ('Lampa', 'sii', '2026-10-30', 3, -2.88, -0.01),
  ('Santiago', 'sii', '2026-10-30', 1031, -1.57, -0.61)
on conflict (comuna) do update set corte = excluded.corte, pares_desde_2016 = excluded.pares_desde_2016,
  diferencial_pct = excluded.diferencial_pct, freno_pct = excluded.freno_pct, calculado_at = now();
