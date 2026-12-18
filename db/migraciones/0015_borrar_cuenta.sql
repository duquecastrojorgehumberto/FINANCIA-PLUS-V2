-- =====================================================================
-- FINANCIA+ v2  ·  Migración 0015: borrar la cuenta de un usuario
--
-- Decisión D-41 (pedida por el estudiante, 18/12/2026). Excepción controlada a D-15.
-- Google Play exige que quien crea una cuenta la pueda borrar, y que sus datos
-- se borren de verdad: desactivarla no cuenta.
--
-- D-15 se mantiene: el rol de la aplicación (financia_v2_app) sigue SIN permiso
-- DELETE sobre las tablas. Lo único que puede hacer es llamar a esta función,
-- que borra TODO lo de UN usuario y nada más.
--
-- Cómo lo logra
--   * SECURITY DEFINER: la función se ejecuta con los permisos de su dueño (el
--     rol que aplica las migraciones), no con los de quien la llama.
--   * SET search_path: fija dónde busca las tablas, para que nadie la engañe
--     con una tabla de otro esquema que tenga el mismo nombre.
--   * Solo financia_v2_app puede llamarla (REVOKE ... FROM PUBLIC).
--   * Quién se borra lo decide la API: el id sale de la sesión, después de
--     pedir la contraseña.
--
-- Orden: primero lo que apunta a otras tablas, al final el usuario. Las
-- referencias dentro de una misma tabla (categoría padre, bolsillo padre,
-- transferencia y sus cargos) no estorban: un DELETE borra todas las filas del
-- usuario de una vez y las claves foráneas se revisan al final de la sentencia.
-- =====================================================================

BEGIN;

CREATE FUNCTION borrar_usuario(p_id_usuario bigint) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM usuario WHERE id_usuario = p_id_usuario) THEN
    RAISE EXCEPTION 'El usuario % no existe.', p_id_usuario;
  END IF;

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

COMMENT ON FUNCTION borrar_usuario(bigint) IS
  'Borra todos los datos de un usuario y el usuario (D-41). Única forma en que la aplicación borra.';

-- Por defecto cualquiera puede ejecutar una función: se quita ese permiso y se
-- le da solo al rol de la aplicación.
REVOKE EXECUTE ON FUNCTION borrar_usuario(bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION borrar_usuario(bigint) TO financia_v2_app;

COMMIT;
