-- =====================================================================
-- FINANCIA+ v2  ·  Migración 0014: con qué bolsillo se paga una categoría
--
-- Decisión D-39 (pedida por el estudiante, 15/12/2026).
-- Una categoría de egreso del grupo «Se paga con ahorro» (naturaleza NINGUNA)
-- dice con qué bolsillo se paga. Varias categorías pueden ir al mismo bolsillo:
-- Matrícula, Libros y Fotocopias se pagan con «Educación»; Vacaciones y
-- Mantenimiento de la moto, con «Gastos grandes».
-- Al registrar un gasto de esa categoría, ese bolsillo ya viene elegido; se
-- puede cambiar por otro (el gasto guarda el que se usó, D-35).
--
-- Solo AGREGA una columna opcional. Queda NULL en las categorías que ya existen
-- y en las que trae una cuenta nueva: todavía no tienen bolsillos (se crean al
-- usar un plan). La pantalla pide elegirlo.
-- El rol de la aplicación ya tiene SELECT, INSERT y UPDATE sobre categoria (0002).
-- =====================================================================

BEGIN;

ALTER TABLE categoria
  ADD COLUMN id_bolsillo bigint;

-- El bolsillo es del mismo usuario que la categoría.
--     categoria.id_usuario  -> bolsillo.id_usuario
--     categoria.id_bolsillo -> bolsillo.id_bolsillo
-- Solo se evalúa cuando hay bolsillo.
ALTER TABLE categoria
  ADD CONSTRAINT fk_categoria_bolsillo FOREIGN KEY (id_usuario, id_bolsillo)
    REFERENCES bolsillo (id_usuario, id_bolsillo);

-- Solo una categoría que se paga con ahorro (NINGUNA) tiene bolsillo. Las
-- subcategorías no tienen naturaleza, así que tampoco bolsillo: heredan el de su categoría.
ALTER TABLE categoria
  ADD CONSTRAINT ck_categoria_bolsillo CHECK (id_bolsillo IS NULL OR naturaleza = 'NINGUNA');

COMMENT ON COLUMN categoria.id_bolsillo IS 'Bolsillo con el que se paga esta categoría (D-39). Solo NINGUNA. NULL = todavía no se eligió.';

COMMIT;
