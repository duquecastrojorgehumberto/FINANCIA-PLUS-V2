-- =====================================================================
-- FINANCIA+ v2  ·  Migración 0017: iniciar sesión con token (app de Android)
--
-- Decisión D-43 (pedida por el estudiante, 18/12/2026).
-- La web usa la cookie de sesión. La app de Android (Capacitor) llama a la API
-- desde otro origen, y ahí las cookies no son confiables. Por eso la app recibe
-- un TOKEN al iniciar sesión y lo envía en cada petición:
--     Authorization: Bearer <token>
--
-- Qué se guarda y por qué
--   * token_hash: en la base solo está el hash SHA-256 del token, como con las
--     contraseñas (RN-02). Quien leyera la tabla no podría entrar.
--   * vence_en: el token sirve 90 días. Después hay que iniciar sesión otra vez.
--   * revocado_en: se llena al cerrar sesión, al cambiar la contraseña con el
--     enlace (D-42) o al desactivar al usuario. Un token revocado ya no sirve.
--
-- El rol de la aplicación recibe SELECT, INSERT y UPDATE, sin DELETE (D-15).
-- borrar_usuario (D-41) se actualiza para borrar también estas filas.
-- =====================================================================

BEGIN;

CREATE TABLE sesion_token (
  id_token     bigint       GENERATED ALWAYS AS IDENTITY,
  id_usuario   bigint       NOT NULL,
  token_hash   text         NOT NULL,
  creado_en    timestamptz  NOT NULL DEFAULT now(),
  vence_en     timestamptz  NOT NULL,
  revocado_en  timestamptz,

  CONSTRAINT pk_sesion_token PRIMARY KEY (id_token),
  CONSTRAINT fk_sesion_token_usuario FOREIGN KEY (id_usuario)
    REFERENCES usuario (id_usuario),
  -- Un hash SHA-256 en hexadecimal tiene 64 caracteres.
  CONSTRAINT ck_sesion_token_hash CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  CONSTRAINT uq_sesion_token_hash UNIQUE (token_hash),
  CONSTRAINT ck_sesion_token_vence CHECK (vence_en > creado_en)
);

CREATE INDEX ix_sesion_token_usuario ON sesion_token (id_usuario);

COMMENT ON TABLE sesion_token IS 'Sesiones de la app de Android (D-43): solo el hash del token; vencen a los 90 días o al revocarse.';
COMMENT ON COLUMN sesion_token.id_token IS 'Identificador de la sesión.';
COMMENT ON COLUMN sesion_token.id_usuario IS 'Usuario dueño de la sesión.';
COMMENT ON COLUMN sesion_token.token_hash IS 'Hash SHA-256 del token. El token mismo nunca se guarda.';
COMMENT ON COLUMN sesion_token.creado_en IS 'Cuándo inició sesión.';
COMMENT ON COLUMN sesion_token.vence_en IS 'Desde esta hora el token ya no sirve (90 días después de crearlo).';
COMMENT ON COLUMN sesion_token.revocado_en IS 'Cuándo se cerró la sesión o se anuló el token. NULL = sigue activa.';

GRANT SELECT, INSERT, UPDATE ON TABLE sesion_token TO financia_v2_app;

-- borrar_usuario (D-41): ahora borra también los tokens.
CREATE OR REPLACE FUNCTION borrar_usuario(p_id_usuario bigint) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM usuario WHERE id_usuario = p_id_usuario) THEN
    RAISE EXCEPTION 'El usuario % no existe.', p_id_usuario;
  END IF;

  DELETE FROM sesion_token       WHERE id_usuario = p_id_usuario;   -- v2 (D-43)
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
