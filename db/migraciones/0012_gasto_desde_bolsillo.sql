-- =====================================================================
-- FINANCIA+ v2  ·  Migración 0012: pagar un gasto con un bolsillo
--
-- Decisión D-35 (pedida por el estudiante, 15/12/2026).
-- Al registrar un egreso se elige «¿De dónde sale este dinero?»:
--   * de su presupuesto del mes (id_bolsillo NULL): cuenta en «Para vivir» o
--     «Para disfrutar» según la categoría, como siempre.
--   * de un bolsillo (id_bolsillo con valor): el bolsillo baja en el monto y el
--     gasto NO cuenta en «Para vivir» ni en «Para disfrutar». Si el gasto se
--     anula, el dinero vuelve al bolsillo; si se reactiva, se vuelve a sacar.
--
-- Solo AGREGA una columna opcional: los movimientos que ya existen quedan con
-- NULL, es decir, siguen contando exactamente igual que antes.
-- El rol de la aplicación ya tiene SELECT, INSERT y UPDATE sobre movimiento (0002).
-- =====================================================================

BEGIN;

ALTER TABLE movimiento
  ADD COLUMN id_bolsillo bigint;

-- El bolsillo es del mismo usuario que el gasto.
--     mov.id_usuario  -> bolsillo.id_usuario
--     mov.id_bolsillo -> bolsillo.id_bolsillo
-- Solo se evalúa cuando hay bolsillo.
ALTER TABLE movimiento
  ADD CONSTRAINT fk_movimiento_bolsillo FOREIGN KEY (id_usuario, id_bolsillo)
    REFERENCES bolsillo (id_usuario, id_bolsillo);

-- Solo un EGRESO que no es cargo de una transferencia se paga con un bolsillo.
-- Con id_bolsillo NULL la condición es verdadera: los demás movimientos no cambian.
ALTER TABLE movimiento
  ADD CONSTRAINT ck_movimiento_bolsillo CHECK (
    id_bolsillo IS NULL OR (tipo = 'EGRESO' AND id_transferencia IS NULL));

COMMENT ON COLUMN movimiento.id_bolsillo IS 'Bolsillo con el que se pagó este egreso (D-35). NULL = salió del presupuesto del mes.';

COMMIT;
