-- =====================================================================
-- FINANCIA+ v2  ·  Migración 0005: necesidades y ocio del mes
--
-- Etapa 3 de la distribución automática (decisiones D-27 y D-28).
--   * categoria.naturaleza -> cada categoría RAÍZ de egreso es NECESIDAD, OCIO
--                             o NINGUNA. Las subcategorías heredan la de su raíz.
--   * cierre_ocio          -> cómo terminó el ocio de cada mes: lo que sobró y
--                             pasó al bolsillo Gustos, o lo que se pasó y cómo se cubrió.
--
-- Lo que la base NO puede revisar y hace el servicio (app/servicios/distribucion.py):
--   * Calcular el límite y lo gastado de cada mes.
--   * Cerrar los meses en orden y mover la plata del bolsillo Gustos.
-- =====================================================================

BEGIN;

-- =====================================================================
-- 1. categoria.naturaleza (D-27)
-- =====================================================================
ALTER TABLE categoria
  ADD COLUMN naturaleza text;

-- Las categorías raíz de egreso que ya existen: Entretenimiento es ocio; las demás, necesidad.
UPDATE categoria
   SET naturaleza = CASE WHEN lower(nombre) = 'entretenimiento' THEN 'OCIO' ELSE 'NECESIDAD' END
 WHERE tipo = 'EGRESO'
   AND id_padre IS NULL;

ALTER TABLE categoria
  ADD CONSTRAINT ck_categoria_naturaleza_valor
  CHECK (naturaleza IN ('NECESIDAD', 'OCIO', 'NINGUNA'));

-- Toda raíz de egreso la tiene; las subcategorías y los ingresos no (heredan / no aplica).
ALTER TABLE categoria
  ADD CONSTRAINT ck_categoria_naturaleza_solo_raiz_egreso
  CHECK ((tipo = 'EGRESO' AND id_padre IS NULL) = (naturaleza IS NOT NULL));

COMMENT ON COLUMN categoria.naturaleza IS 'Solo raíces de EGRESO (D-27): NECESIDAD, OCIO o NINGUNA (no cuenta en ningún límite). Las subcategorías heredan.';


-- =====================================================================
-- 2. cierre_ocio (D-28)
--    Una fila por mes cerrado. No se cambia después: si un movimiento de un
--    mes cerrado se corrige, el cierre queda como estaba.
--
--    disponible = asignado − deuda_anterior − gastado
--      > 0  -> sobrante_a_gustos = disponible
--      < 0  -> el exceso se cubre con Gustos (cubierto_por_gustos) y lo que
--              falte queda en deuda_siguiente (se resta del mes siguiente).
-- =====================================================================
CREATE TABLE cierre_ocio (
  id_cierre            bigint         GENERATED ALWAYS AS IDENTITY,
  id_usuario           bigint         NOT NULL,
  mes                  date           NOT NULL,
  asignado             numeric(14,2)  NOT NULL,
  deuda_anterior       numeric(14,2)  NOT NULL,
  gastado              numeric(14,2)  NOT NULL,
  sobrante_a_gustos    numeric(14,2)  NOT NULL,
  cubierto_por_gustos  numeric(14,2)  NOT NULL,
  deuda_siguiente      numeric(14,2)  NOT NULL,
  id_bolsillo_gustos   bigint,
  creado_en            timestamptz    NOT NULL DEFAULT now(),

  CONSTRAINT pk_cierre_ocio PRIMARY KEY (id_cierre),
  CONSTRAINT fk_cierre_ocio_usuario FOREIGN KEY (id_usuario)
    REFERENCES usuario (id_usuario),
  CONSTRAINT fk_cierre_ocio_bolsillo FOREIGN KEY (id_usuario, id_bolsillo_gustos)
    REFERENCES bolsillo (id_usuario, id_bolsillo),

  -- Cada mes se cierra una sola vez.
  CONSTRAINT uq_cierre_ocio_mes UNIQUE (id_usuario, mes),

  CONSTRAINT ck_cierre_ocio_primer_dia CHECK (extract(day FROM mes) = 1),
  CONSTRAINT ck_cierre_ocio_no_negativos CHECK (
    asignado >= 0 AND deuda_anterior >= 0 AND gastado >= 0
    AND sobrante_a_gustos >= 0 AND cubierto_por_gustos >= 0 AND deuda_siguiente >= 0),
  -- Sobra o falta, nunca las dos cosas.
  CONSTRAINT ck_cierre_ocio_sobra_o_falta CHECK (
    sobrante_a_gustos = 0 OR (cubierto_por_gustos = 0 AND deuda_siguiente = 0))
);

COMMENT ON TABLE  cierre_ocio                     IS 'Cómo terminó el ocio de cada mes (D-28). Se crea al consultar el resumen después de que el mes termina.';
COMMENT ON COLUMN cierre_ocio.mes                 IS 'Primer día del mes cerrado.';
COMMENT ON COLUMN cierre_ocio.asignado            IS 'Lo que recibieron las porciones de OCIO de los ingresos repartidos del mes.';
COMMENT ON COLUMN cierre_ocio.deuda_anterior      IS 'Lo que se pasó el mes anterior y no cubrió Gustos.';
COMMENT ON COLUMN cierre_ocio.gastado             IS 'Egresos vigentes del mes en categorías de OCIO.';
COMMENT ON COLUMN cierre_ocio.sobrante_a_gustos   IS 'Lo que sobró y se sumó al bolsillo Gustos.';
COMMENT ON COLUMN cierre_ocio.cubierto_por_gustos IS 'Parte del exceso que se restó del bolsillo Gustos.';
COMMENT ON COLUMN cierre_ocio.deuda_siguiente     IS 'Parte del exceso que se resta del límite del mes siguiente.';
COMMENT ON COLUMN cierre_ocio.id_bolsillo_gustos  IS 'El bolsillo Gustos que se usó (NULL si no se movió plata).';


-- =====================================================================
-- 3. Permisos del rol de la aplicación (D-15): un cierre no se cambia ni se borra.
-- =====================================================================
GRANT SELECT, INSERT ON TABLE cierre_ocio TO financia_v2_app;

COMMIT;
