-- =====================================================================
-- FINANCIA+ v2  ·  Migración 0003: planes de distribución del ingreso
--
-- Etapa 1 de la distribución automática (decisiones D-22 y D-23).
--   * plan_distribucion  -> los planes de cada usuario (6 jarras, 50/30/20...).
--   * plan_porcion       -> las partes de cada plan, con su porcentaje y su
--                           naturaleza: NECESIDAD, OCIO o RESERVA.
--
-- Sigue las convenciones de 0001: clave compuesta con id_usuario (D-02),
-- nada se borra (activo/activa = false), sin triggers (D-14).
--
-- Lo que la base NO puede revisar y hace el servicio (app/servicios/planes.py):
--   * Que los porcentajes de las porciones activas de un plan sumen 100 %.
--     Es una regla sobre VARIAS filas: no cabe en un CHECK.
--   * Que la naturaleza de una porción no cambie después de creada.
-- =====================================================================

BEGIN;

-- =====================================================================
-- 1. plan_distribucion
-- =====================================================================
CREATE TABLE plan_distribucion (
  id_plan     bigint       GENERATED ALWAYS AS IDENTITY,
  id_usuario  bigint       NOT NULL,
  nombre      text         NOT NULL,
  en_uso      boolean      NOT NULL DEFAULT false,
  activo      boolean      NOT NULL DEFAULT true,
  creado_en   timestamptz  NOT NULL DEFAULT now(),

  CONSTRAINT pk_plan_distribucion PRIMARY KEY (id_plan),

  CONSTRAINT fk_plan_distribucion_usuario FOREIGN KEY (id_usuario)
    REFERENCES usuario (id_usuario),

  -- Superclave para la FK de propiedad de plan_porcion.
  CONSTRAINT uq_plan_distribucion_propiedad UNIQUE (id_usuario, id_plan),

  CONSTRAINT ck_plan_distribucion_nombre CHECK (nombre = btrim(nombre) AND nombre <> ''),

  -- Un plan archivado no puede estar en uso.
  CONSTRAINT ck_plan_distribucion_en_uso CHECK (activo OR NOT en_uso)
);

-- D-23: como máximo UN plan en uso por usuario.
CREATE UNIQUE INDEX uq_plan_distribucion_en_uso
  ON plan_distribucion (id_usuario)
  WHERE en_uso;

-- No se repite el nombre entre los planes ACTIVOS del mismo usuario.
CREATE UNIQUE INDEX uq_plan_distribucion_nombre_activo
  ON plan_distribucion (id_usuario, lower(nombre))
  WHERE activo;

COMMENT ON TABLE  plan_distribucion            IS 'Plan para repartir el ingreso en porciones (D-22).';
COMMENT ON COLUMN plan_distribucion.id_plan    IS 'Identificador interno del plan.';
COMMENT ON COLUMN plan_distribucion.id_usuario IS 'Dueño del plan.';
COMMENT ON COLUMN plan_distribucion.nombre     IS 'Nombre del plan. Único entre los planes activos del usuario, sin distinguir mayúsculas.';
COMMENT ON COLUMN plan_distribucion.en_uso     IS 'true = es el plan con el que se reparten los ingresos. Máximo uno por usuario.';
COMMENT ON COLUMN plan_distribucion.activo     IS 'false = archivado. Un plan archivado no puede estar en uso.';
COMMENT ON COLUMN plan_distribucion.creado_en  IS 'Fecha y hora de creación.';


-- =====================================================================
-- 2. plan_porcion
-- =====================================================================
CREATE TABLE plan_porcion (
  id_porcion  bigint        GENERATED ALWAYS AS IDENTITY,
  id_usuario  bigint        NOT NULL,
  id_plan     bigint        NOT NULL,
  nombre      text          NOT NULL,
  naturaleza  text          NOT NULL,
  porcentaje  numeric(5,2)  NOT NULL,
  activa      boolean       NOT NULL DEFAULT true,
  creado_en   timestamptz   NOT NULL DEFAULT now(),

  CONSTRAINT pk_plan_porcion PRIMARY KEY (id_porcion),

  -- El plan es del mismo usuario (D-02).
  CONSTRAINT fk_plan_porcion_plan FOREIGN KEY (id_usuario, id_plan)
    REFERENCES plan_distribucion (id_usuario, id_plan),

  -- Superclave para las FK de propiedad de etapas futuras (reparto).
  CONSTRAINT uq_plan_porcion_propiedad UNIQUE (id_usuario, id_porcion),

  CONSTRAINT ck_plan_porcion_nombre CHECK (nombre = btrim(nombre) AND nombre <> ''),

  -- D-23: necesidad y ocio son plata para gastar; reserva es plata guardada.
  CONSTRAINT ck_plan_porcion_naturaleza CHECK (naturaleza IN ('NECESIDAD', 'OCIO', 'RESERVA')),

  CONSTRAINT ck_plan_porcion_porcentaje CHECK (porcentaje > 0 AND porcentaje <= 100)
);

-- No se repite el nombre entre las porciones ACTIVAS del mismo plan.
CREATE UNIQUE INDEX uq_plan_porcion_nombre_activa
  ON plan_porcion (id_plan, lower(nombre))
  WHERE activa;

COMMENT ON TABLE  plan_porcion            IS 'Parte de un plan de distribución, con su porcentaje y su naturaleza (D-23).';
COMMENT ON COLUMN plan_porcion.id_porcion IS 'Identificador interno de la porción.';
COMMENT ON COLUMN plan_porcion.id_usuario IS 'Dueño de la porción (el mismo del plan).';
COMMENT ON COLUMN plan_porcion.id_plan    IS 'Plan al que pertenece.';
COMMENT ON COLUMN plan_porcion.nombre     IS 'Nombre de la porción, por ejemplo Necesidades o Libertad financiera.';
COMMENT ON COLUMN plan_porcion.naturaleza IS 'NECESIDAD y OCIO: plata para gastar en el mes. RESERVA: plata guardada en un bolsillo. No cambia.';
COMMENT ON COLUMN plan_porcion.porcentaje IS 'Porcentaje del ingreso. Las porciones activas de un plan suman 100 (lo valida el servicio).';
COMMENT ON COLUMN plan_porcion.activa     IS 'false = quitada del plan. Se conserva para la historia.';
COMMENT ON COLUMN plan_porcion.creado_en  IS 'Fecha y hora de creación.';


-- =====================================================================
-- 3. Permisos del rol de la aplicación (igual que 0002, D-15):
--    leer, insertar y modificar. Sin DELETE.
-- =====================================================================
GRANT SELECT, INSERT, UPDATE ON TABLE
  plan_distribucion,
  plan_porcion
TO financia_v2_app;

COMMIT;
