-- =====================================================================
-- FINANCIA+ v2  ·  Migración 0008: «Aplicar mi plan» en cada ingreso
--
-- Decisión D-30 (reabre D-24, con permiso del estudiante, 14/12/2026).
--   * movimiento.aplicar_plan -> true = este ingreso se reparte con el plan en
--                                uso. Se elige al registrar o corregir el ingreso.
--
-- La marca «Repartir» de las categorías se conserva, pero ahora es solo la
-- sugerencia: decide cómo viene marcada la casilla en el formulario.
--
-- Para no cambiar nada de lo que ya existe, cada ingreso guardado recibe la
-- marca que hoy tiene su categoría (o la de su raíz, si es subcategoría): es
-- justo la regla con la que se volvería a repartir al corregirlo, anularlo o
-- reactivarlo. Los repartos ya hechos (tabla reparto) no se tocan.
-- =====================================================================

BEGIN;

-- =====================================================================
-- 1. Columna nueva. false para egresos, transferencias y ajustes.
-- =====================================================================
ALTER TABLE movimiento
  ADD COLUMN aplicar_plan boolean NOT NULL DEFAULT false;

-- Solo un INGRESO se reparte.
ALTER TABLE movimiento
  ADD CONSTRAINT ck_movimiento_aplicar_plan CHECK (NOT aplicar_plan OR tipo = 'INGRESO');

COMMENT ON COLUMN movimiento.aplicar_plan IS 'true = este ingreso se reparte con el plan en uso (D-30). Solo INGRESO; se elige en cada ingreso.';


-- =====================================================================
-- 2. Ingresos que ya existen: la marca de su categoría (o de su raíz).
-- =====================================================================
UPDATE movimiento m
   SET aplicar_plan = true
  FROM categoria cat
  LEFT JOIN categoria raiz
    ON raiz.id_usuario = cat.id_usuario AND raiz.id_categoria = cat.id_padre
 WHERE m.tipo = 'INGRESO'
   AND cat.id_usuario = m.id_usuario
   AND cat.id_categoria = m.id_categoria
   AND COALESCE(raiz.se_reparte, cat.se_reparte);

COMMIT;
