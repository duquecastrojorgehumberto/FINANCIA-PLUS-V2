-- =====================================================================
-- FINANCIA+ v2  ·  Migración 0004: reparto automático del ingreso
--
-- Etapa 2 de la distribución automática (decisiones D-24 y D-25).
--   * categoria.se_reparte  -> la casilla «repartir» de las categorías de
--                              ingreso. Las subcategorías heredan la de su raíz.
--   * plan_porcion.id_bolsillo -> a qué bolsillo va cada porción de RESERVA.
--   * reparto               -> cuánto recibió cada porción de cada ingreso.
--
-- Lo que la base NO puede revisar y hace el servicio (app/servicios/repartos.py):
--   * Que el movimiento de un reparto sea un INGRESO.
--   * Sumar y restar en los bolsillos (bolsillo_valor) lo que dice cada reparto.
-- =====================================================================

BEGIN;

-- =====================================================================
-- 1. categoria.se_reparte (D-24)
--    Solo una categoría RAÍZ de INGRESO se marca; sus subcategorías heredan.
-- =====================================================================
ALTER TABLE categoria
  ADD COLUMN se_reparte boolean NOT NULL DEFAULT false;

ALTER TABLE categoria
  ADD CONSTRAINT ck_categoria_se_reparte
  CHECK (NOT se_reparte OR (tipo = 'INGRESO' AND id_padre IS NULL));

COMMENT ON COLUMN categoria.se_reparte IS 'true = lo que entra en esta categoría (y en sus subcategorías) se reparte con el plan en uso (D-24). Solo raíces de INGRESO.';


-- =====================================================================
-- 2. plan_porcion.id_bolsillo (D-25)
--    El bolsillo donde se guarda una porción de RESERVA.
-- =====================================================================
ALTER TABLE plan_porcion
  ADD COLUMN id_bolsillo bigint;

-- El bolsillo es del mismo usuario (D-02). Con id_bolsillo en NULL la FK no se evalúa.
ALTER TABLE plan_porcion
  ADD CONSTRAINT fk_plan_porcion_bolsillo FOREIGN KEY (id_usuario, id_bolsillo)
    REFERENCES bolsillo (id_usuario, id_bolsillo);

-- Solo las porciones de RESERVA tienen bolsillo.
ALTER TABLE plan_porcion
  ADD CONSTRAINT ck_plan_porcion_bolsillo
  CHECK (id_bolsillo IS NULL OR naturaleza = 'RESERVA');

COMMENT ON COLUMN plan_porcion.id_bolsillo IS 'Bolsillo donde se guarda esta porción. Solo RESERVA; se enlaza al poner el plan en uso.';


-- =====================================================================
-- 3. reparto (D-25)
--    Una fila por cada porción de cada ingreso repartido. Copia el
--    porcentaje y el bolsillo: si el plan cambia después, el reparto de un
--    ingreso viejo no cambia.
-- =====================================================================
CREATE TABLE reparto (
  id_reparto     bigint         GENERATED ALWAYS AS IDENTITY,
  id_usuario     bigint         NOT NULL,
  id_movimiento  bigint         NOT NULL,
  id_porcion     bigint         NOT NULL,
  id_bolsillo    bigint,
  porcentaje     numeric(5,2)   NOT NULL,
  monto          numeric(14,2)  NOT NULL,
  aplicado       boolean        NOT NULL DEFAULT false,
  creado_en      timestamptz    NOT NULL DEFAULT now(),

  CONSTRAINT pk_reparto PRIMARY KEY (id_reparto),

  -- Todo es del mismo usuario (D-02).
  CONSTRAINT fk_reparto_movimiento FOREIGN KEY (id_usuario, id_movimiento)
    REFERENCES movimiento (id_usuario, id_movimiento),
  CONSTRAINT fk_reparto_porcion FOREIGN KEY (id_usuario, id_porcion)
    REFERENCES plan_porcion (id_usuario, id_porcion),
  CONSTRAINT fk_reparto_bolsillo FOREIGN KEY (id_usuario, id_bolsillo)
    REFERENCES bolsillo (id_usuario, id_bolsillo),

  -- Un ingreso recibe una sola vez cada porción.
  CONSTRAINT uq_reparto_movimiento_porcion UNIQUE (id_movimiento, id_porcion),

  CONSTRAINT ck_reparto_porcentaje CHECK (porcentaje > 0 AND porcentaje <= 100),
  CONSTRAINT ck_reparto_monto CHECK (monto >= 0)
);

COMMENT ON TABLE  reparto               IS 'Cuánto recibió cada porción del plan de un ingreso repartido (D-25).';
COMMENT ON COLUMN reparto.id_reparto    IS 'Identificador interno del reparto.';
COMMENT ON COLUMN reparto.id_usuario    IS 'Dueño del reparto.';
COMMENT ON COLUMN reparto.id_movimiento IS 'El ingreso repartido.';
COMMENT ON COLUMN reparto.id_porcion    IS 'La porción del plan que recibió esta parte.';
COMMENT ON COLUMN reparto.id_bolsillo   IS 'Bolsillo al que se sumó (solo porciones de RESERVA). Copiado de la porción.';
COMMENT ON COLUMN reparto.porcentaje    IS 'Porcentaje de la porción cuando se repartió (copiado).';
COMMENT ON COLUMN reparto.monto         IS 'Pesos que le tocaron a la porción.';
COMMENT ON COLUMN reparto.aplicado      IS 'true = cuenta ahora (está sumado en su bolsillo). false = se deshizo (ingreso anulado o pasado a una categoría que no se reparte).';
COMMENT ON COLUMN reparto.creado_en     IS 'Fecha y hora del primer reparto.';


-- =====================================================================
-- 4. Permisos del rol de la aplicación (D-15): sin DELETE.
-- =====================================================================
GRANT SELECT, INSERT, UPDATE ON TABLE reparto TO financia_v2_app;

COMMIT;
