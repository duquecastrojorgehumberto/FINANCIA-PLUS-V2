-- =====================================================================
-- FINANCIA+ v2  ·  Migración 0016: recuperar la contraseña olvidada
--
-- Decisión D-42 (pedida por el estudiante, 18/12/2026).
-- Quien olvida su contraseña pide un enlace. Le llega por correo, sirve UNA
-- sola vez y vence en 1 hora. Con él escribe una contraseña nueva.
--
-- Qué se guarda y por qué
--   * token_hash: el enlace lleva un código secreto al azar. En la base se
--     guarda solo su hash SHA-256, igual que las contraseñas (RN-02): si alguien
--     leyera la tabla, no podría usar los enlaces.
--   * vence_en: la hora en que deja de servir (1 hora después de pedirlo).
--   * usado_en: se llena al usarlo; un enlace usado ya no sirve.
--   * creado_en: también sirve para el límite de 3 enlaces por hora.
--
-- El rol de la aplicación recibe SELECT, INSERT y UPDATE, sin DELETE (D-15).
-- borrar_usuario (D-41) se actualiza para borrar también estas filas.
-- =====================================================================

BEGIN;

CREATE TABLE recuperacion_clave (
  id_recuperacion  bigint       GENERATED ALWAYS AS IDENTITY,
  id_usuario       bigint       NOT NULL,
  token_hash       text         NOT NULL,
  creado_en        timestamptz  NOT NULL DEFAULT now(),
  vence_en         timestamptz  NOT NULL,
  usado_en         timestamptz,

  CONSTRAINT pk_recuperacion_clave PRIMARY KEY (id_recuperacion),
  CONSTRAINT fk_recuperacion_clave_usuario FOREIGN KEY (id_usuario)
    REFERENCES usuario (id_usuario),
  -- Un hash SHA-256 en hexadecimal tiene 64 caracteres.
  CONSTRAINT ck_recuperacion_clave_hash CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  CONSTRAINT uq_recuperacion_clave_hash UNIQUE (token_hash),
  CONSTRAINT ck_recuperacion_clave_vence CHECK (vence_en > creado_en)
);

CREATE INDEX ix_recuperacion_clave_usuario ON recuperacion_clave (id_usuario, creado_en);

COMMENT ON TABLE recuperacion_clave IS 'Enlaces para recuperar la contraseña (D-42): solo el hash del código, de un solo uso, vencen en 1 hora.';
COMMENT ON COLUMN recuperacion_clave.id_recuperacion IS 'Identificador del enlace.';
COMMENT ON COLUMN recuperacion_clave.id_usuario IS 'Usuario que pidió cambiar la contraseña.';
COMMENT ON COLUMN recuperacion_clave.token_hash IS 'Hash SHA-256 del código del enlace. El código mismo nunca se guarda.';
COMMENT ON COLUMN recuperacion_clave.creado_en IS 'Cuándo se pidió (sirve también para el límite de 3 por hora).';
COMMENT ON COLUMN recuperacion_clave.vence_en IS 'Desde esta hora el enlace ya no sirve (1 hora después de pedirlo).';
COMMENT ON COLUMN recuperacion_clave.usado_en IS 'Cuándo se usó. NULL = todavía no. Un enlace usado ya no sirve.';

GRANT SELECT, INSERT, UPDATE ON TABLE recuperacion_clave TO financia_v2_app;

-- borrar_usuario (D-41): ahora borra también los enlaces de recuperación.
-- CREATE OR REPLACE conserva el dueño y los permisos de la función.
CREATE OR REPLACE FUNCTION borrar_usuario(p_id_usuario bigint) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM usuario WHERE id_usuario = p_id_usuario) THEN
    RAISE EXCEPTION 'El usuario % no existe.', p_id_usuario;
  END IF;

  DELETE FROM recuperacion_clave WHERE id_usuario = p_id_usuario;   -- v2 (D-42)
  DELETE FROM reparto            WHERE id_usuario = p_id_usuario;
  DELETE FROM bolsillo_valor     WHERE id_usuario = p_id_usuario;
  DELETE FROM cierre_ocio        WHERE id_usuario = p_id_usuario;
  DELETE FROM cierre_aporte      WHERE id_usuario = p_id_usuario;
  DELETE FROM aporte_presupuesto WHERE id_usuario = p_id_usuario;
  DELETE FROM movimiento         WHERE id_usuario = p_id_usuario;
  DELETE FROM plan_porcion       WHERE id_usuario = p_id_usuario;
  DELETE FROM plan_distribucion  WHERE id_usuario = p_id_usuario;
  DELETE FROM categoria          WHERE id_usuario = p_id_usuario;   -- apunta a bolsillo (D-39)
  DELETE FROM bolsillo           WHERE id_usuario = p_id_usuario;
  DELETE FROM cuenta             WHERE id_usuario = p_id_usuario;
  DELETE FROM usuario            WHERE id_usuario = p_id_usuario;
END;
$$;

COMMIT;
