-- =====================================================================
-- FINANCIA+ v2  ·  Migración 0013: «Gastos grandes» explica que es para imprevistos
--
-- Decisión D-36 (pedida por el estudiante, 15/12/2026).
-- El bolsillo «Gastos grandes» (6 jarras) es el de los imprevistos. Su descripción
-- ahora lo dice. Solo se cambia si todavía tiene la descripción que le puso el plan:
-- si el usuario escribió la suya, se respeta.
-- Las categorías por defecto (Salud, Educación y Ropa en «No cuenta») son solo para
-- los usuarios nuevos: a los que ya existen no se les cambia nada.
-- =====================================================================

BEGIN;

UPDATE bolsillo
   SET descripcion = 'Imprevistos y compras grandes: una enfermedad, un daño del celular, una reparación de la moto…'
 WHERE nombre = 'Gastos grandes'
   AND descripcion = 'Se llena con el plan de distribución.';

COMMIT;
