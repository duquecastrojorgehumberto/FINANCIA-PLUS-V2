-- =====================================================================
-- FINANCIA+ v2  ·  Migración 0009: «Sueldo» pasa a llamarse «Sueldo mensual»
--
-- Decisión D-31 (pedida por el estudiante, 14/12/2026).
-- En el formulario, «Salario › Sueldo» confundía: salario y sueldo parecen
-- sinónimos. «Sueldo mensual» deja claro que es el pago fijo de cada mes,
-- distinto de «Primas y bonificaciones».
--
-- Solo cambia el NOMBRE de la subcategoría por defecto, en los usuarios que
-- todavía la tienen así: bajo la raíz de ingreso «Salario» y sin una hermana
-- que ya se llame «Sueldo mensual» (el nombre es único entre hermanas activas).
-- Los movimientos no cambian: apuntan al id de la categoría, no al nombre.
-- Si un usuario la renombró, no se toca.
-- =====================================================================

BEGIN;

UPDATE categoria sub
   SET nombre = 'Sueldo mensual'
  FROM categoria raiz
 WHERE raiz.id_usuario = sub.id_usuario
   AND raiz.id_categoria = sub.id_padre
   AND raiz.id_padre IS NULL
   AND raiz.tipo = 'INGRESO'
   AND raiz.nombre = 'Salario'
   AND sub.nombre = 'Sueldo'
   AND NOT EXISTS (
         SELECT 1
           FROM categoria hermana
          WHERE hermana.id_usuario = sub.id_usuario
            AND hermana.id_padre = sub.id_padre
            AND lower(hermana.nombre) = 'sueldo mensual');

COMMIT;
