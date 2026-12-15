-- =====================================================================
-- FINANCIA+ v2  ·  Migración 0011: el bolsillo «Gustos» pasa a llamarse «Me lo gané»
--
-- Decisión D-33 (pedida por el estudiante, 14/12/2026).
-- Lo que sobra del ocio de cada mes se guarda en un bolsillo (D-28). El nombre
-- «Gustos» no decía por qué existe. «Me lo gané» lo presenta como una
-- recompensa por controlar el ocio, para gastarla después en un gusto grande
-- (vacaciones, una bicicleta...). La aplicación encuentra ese bolsillo por su
-- nombre: aquí se renombran los que ya existían.
--
-- Solo cambia el nombre (y la descripción si era la que puso la aplicación).
-- No se toca si el usuario ya tiene un bolsillo activo llamado «Me lo gané».
-- =====================================================================

BEGIN;

UPDATE bolsillo AS b
   SET nombre = 'Me lo gané',
       descripcion = CASE
         WHEN b.descripcion = 'Lo que sobra del ocio de cada mes.'
           THEN 'Lo que no gastó en ocio: su recompensa para un gusto grande.'
         ELSE b.descripcion
       END
 WHERE lower(b.nombre) = 'gustos'
   AND b.activo
   AND NOT EXISTS (
         SELECT 1
           FROM bolsillo AS otro
          WHERE otro.id_usuario = b.id_usuario
            AND otro.activo
            AND lower(otro.nombre) = lower('Me lo gané')
       );

COMMIT;
