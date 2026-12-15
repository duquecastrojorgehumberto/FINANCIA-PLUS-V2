-- =====================================================================
-- FINANCIA+ v2  ·  Migración 0010: «Agregar dinero» dice de dónde sale
--
-- Decisión D-32 (pedida por el estudiante, 14/12/2026).
-- Antes, «Agregar dinero» a un bolsillo solo subía su valor: el dinero salía
-- de «lo libre» sin decir de dónde, y si no alcanzaba, lo libre quedaba en
-- negativo. Ahora se elige el origen (como en el método de sobres: cada peso
-- tiene un trabajo; si un sobre recibe más, otro recibe menos):
--   * dinero sin asignar (lo libre que no es del presupuesto del mes): no se
--     puede tomar más de lo que hay. Eso lo controla la API.
--   * «Para vivir» o «Para disfrutar» del mes: el presupuesto de ese mes baja
--     en esa cantidad. Esta tabla guarda esos traslados.
-- Pasar dinero de otro bolsillo ya existía («Pasar a otro bolsillo», D-29).
-- =====================================================================

BEGIN;

CREATE TABLE aporte_presupuesto (
  id_aporte_presupuesto  bigint         GENERATED ALWAYS AS IDENTITY,
  id_usuario             bigint         NOT NULL,
  mes                    date           NOT NULL,
  naturaleza             text           NOT NULL,
  id_bolsillo            bigint         NOT NULL,
  monto                  numeric(14,2)  NOT NULL,
  creado_en              timestamptz    NOT NULL DEFAULT now(),

  CONSTRAINT pk_aporte_presupuesto PRIMARY KEY (id_aporte_presupuesto),
  CONSTRAINT fk_aporte_presupuesto_bolsillo FOREIGN KEY (id_usuario, id_bolsillo)
    REFERENCES bolsillo (id_usuario, id_bolsillo),

  CONSTRAINT ck_aporte_presupuesto_primer_dia CHECK (extract(day FROM mes) = 1),
  CONSTRAINT ck_aporte_presupuesto_naturaleza CHECK (naturaleza IN ('NECESIDAD', 'OCIO')),
  CONSTRAINT ck_aporte_presupuesto_monto CHECK (monto > 0)
);

CREATE INDEX ix_aporte_presupuesto_mes ON aporte_presupuesto (id_usuario, mes);

COMMENT ON TABLE  aporte_presupuesto                       IS 'Dinero que el usuario pasó del presupuesto del mes (para vivir o para disfrutar) a un bolsillo (D-32).';
COMMENT ON COLUMN aporte_presupuesto.id_aporte_presupuesto IS 'Identificador interno.';
COMMENT ON COLUMN aporte_presupuesto.id_usuario            IS 'Dueño.';
COMMENT ON COLUMN aporte_presupuesto.mes                   IS 'Primer día del mes cuyo presupuesto bajó.';
COMMENT ON COLUMN aporte_presupuesto.naturaleza            IS 'De qué parte salió: NECESIDAD (para vivir) u OCIO (para disfrutar).';
COMMENT ON COLUMN aporte_presupuesto.id_bolsillo           IS 'Bolsillo que recibió el dinero.';
COMMENT ON COLUMN aporte_presupuesto.monto                 IS 'Cuánto se pasó.';
COMMENT ON COLUMN aporte_presupuesto.creado_en             IS 'Fecha y hora del traslado.';

-- Permisos del rol de la aplicación (D-15): un traslado no se cambia ni se borra.
GRANT SELECT, INSERT ON TABLE aporte_presupuesto TO financia_v2_app;

COMMIT;
