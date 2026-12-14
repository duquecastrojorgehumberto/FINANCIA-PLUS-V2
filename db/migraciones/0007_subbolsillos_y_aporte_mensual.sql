-- =====================================================================
-- FINANCIA+ v2  ·  Migración 0007: subbolsillos y aporte mensual fijo
--
-- Etapa 4 de la distribución automática (decisión D-29).
--   * bolsillo.id_padre       -> subbolsillos (dos niveles, como las categorías).
--   * bolsillo.porcentaje     -> parte de lo que llega al padre que recibe este
--                                subbolsillo (todos los hijos con porcentaje, o ninguno).
--   * bolsillo.aporte_mensual -> monto fijo que se aparta cada mes de las
--                                necesidades (ejemplo: Moto, 125.000).
--   * cierre_aporte           -> cuánto recibió cada bolsillo de su aporte mensual
--                                al cerrar cada mes.
--
-- Lo que la base NO puede revisar y hace el servicio (app/servicios/bolsillos.py):
--   * Que haya solo dos niveles y que los porcentajes de los hijos sumen 100.
--   * Repartir entre los hijos la plata que llega al padre.
--   * Los traslados entre bolsillos (son dos registros en bolsillo_valor).
-- =====================================================================

BEGIN;

-- =====================================================================
-- 1. Columnas nuevas de bolsillo
-- =====================================================================
ALTER TABLE bolsillo
  ADD COLUMN id_padre       bigint,
  ADD COLUMN porcentaje     numeric(5,2),
  ADD COLUMN aporte_mensual numeric(14,2);

-- El padre es del mismo usuario (D-02). Con id_padre en NULL la FK no se evalúa.
ALTER TABLE bolsillo
  ADD CONSTRAINT fk_bolsillo_padre FOREIGN KEY (id_usuario, id_padre)
    REFERENCES bolsillo (id_usuario, id_bolsillo);

ALTER TABLE bolsillo
  ADD CONSTRAINT ck_bolsillo_padre_distinto CHECK (id_padre IS NULL OR id_padre <> id_bolsillo);

-- Solo un subbolsillo tiene porcentaje.
ALTER TABLE bolsillo
  ADD CONSTRAINT ck_bolsillo_porcentaje
  CHECK (porcentaje IS NULL OR (id_padre IS NOT NULL AND porcentaje > 0 AND porcentaje <= 100));

ALTER TABLE bolsillo
  ADD CONSTRAINT ck_bolsillo_aporte_mensual CHECK (aporte_mensual > 0);

COMMENT ON COLUMN bolsillo.id_padre       IS 'Bolsillo padre (D-29). NULL = bolsillo principal. Solo hay dos niveles.';
COMMENT ON COLUMN bolsillo.porcentaje     IS 'Parte de lo que llega al padre que recibe este subbolsillo. Todos los hermanos activos lo tienen (suman 100) o ninguno.';
COMMENT ON COLUMN bolsillo.aporte_mensual IS 'Monto fijo que se aparta cada mes de las necesidades, al cerrar el mes (D-29). NULL = sin aporte fijo.';


-- =====================================================================
-- 2. cierre_aporte (D-29)
--    Una fila por bolsillo y mes cerrado. No se cambia después.
-- =====================================================================
CREATE TABLE cierre_aporte (
  id_cierre_aporte  bigint         GENERATED ALWAYS AS IDENTITY,
  id_usuario        bigint         NOT NULL,
  mes               date           NOT NULL,
  id_bolsillo       bigint         NOT NULL,
  monto             numeric(14,2)  NOT NULL,
  creado_en         timestamptz    NOT NULL DEFAULT now(),

  CONSTRAINT pk_cierre_aporte PRIMARY KEY (id_cierre_aporte),
  CONSTRAINT fk_cierre_aporte_bolsillo FOREIGN KEY (id_usuario, id_bolsillo)
    REFERENCES bolsillo (id_usuario, id_bolsillo),

  -- Cada bolsillo recibe su aporte una sola vez por mes.
  CONSTRAINT uq_cierre_aporte_mes UNIQUE (id_usuario, mes, id_bolsillo),

  CONSTRAINT ck_cierre_aporte_primer_dia CHECK (extract(day FROM mes) = 1),
  CONSTRAINT ck_cierre_aporte_monto CHECK (monto > 0)
);

COMMENT ON TABLE  cierre_aporte                  IS 'Lo que recibió cada bolsillo de su aporte mensual fijo al cerrar cada mes (D-29).';
COMMENT ON COLUMN cierre_aporte.id_cierre_aporte IS 'Identificador interno.';
COMMENT ON COLUMN cierre_aporte.id_usuario       IS 'Dueño.';
COMMENT ON COLUMN cierre_aporte.mes              IS 'Primer día del mes cerrado.';
COMMENT ON COLUMN cierre_aporte.id_bolsillo      IS 'Bolsillo que recibió el aporte.';
COMMENT ON COLUMN cierre_aporte.monto            IS 'Lo que recibió: el aporte mensual, o menos si las necesidades repartidas del mes no alcanzaron.';
COMMENT ON COLUMN cierre_aporte.creado_en        IS 'Fecha y hora del cierre.';


-- =====================================================================
-- 3. Permisos del rol de la aplicación (D-15): un cierre no se cambia ni se borra.
-- =====================================================================
GRANT SELECT, INSERT ON TABLE cierre_aporte TO financia_v2_app;

COMMIT;
