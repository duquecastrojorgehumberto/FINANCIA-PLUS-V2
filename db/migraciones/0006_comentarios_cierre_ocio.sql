-- =====================================================================
-- FINANCIA+ v2  ·  Migración 0006: comentarios que faltaron en cierre_ocio
--
-- La migración 0005 dejó tres columnas de cierre_ocio sin comentario. La
-- regla del proyecto es que toda tabla y columna lo tenga (la revisa
-- tests/test_restricciones_bd.py). No cambia datos ni restricciones.
-- =====================================================================

BEGIN;

COMMENT ON COLUMN cierre_ocio.id_cierre  IS 'Identificador interno del cierre.';
COMMENT ON COLUMN cierre_ocio.id_usuario IS 'Dueño del cierre.';
COMMENT ON COLUMN cierre_ocio.creado_en  IS 'Fecha y hora en que se cerró el mes.';

COMMIT;
