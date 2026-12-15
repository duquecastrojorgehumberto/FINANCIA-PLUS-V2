// Qué categorías ofrecer en un formulario.
import type { Bolsillo, NaturalezaGasto, RamaCategoria } from "../api/tipos";

/**
 * Solo las activas (RN-25: una desactivada no se usa en un movimiento nuevo).
 * Al corregir, también la que el movimiento ya tiene (idActual): la API la
 * conserva aunque se haya desactivado después, si no se cambia.
 */
export function ramasUtilizables(ramas: RamaCategoria[], idActual?: number | null): RamaCategoria[] {
  const sirve = (c: { id_categoria: number; activa: boolean }) => c.activa || c.id_categoria === idActual;
  return ramas
    .filter((r) => sirve(r) || r.subcategorias.some((s) => s.id_categoria === idActual))
    .map((r) => ({ ...r, subcategorias: r.subcategorias.filter(sirve) }));
}

/**
 * v2 (D-35): la marca de la categoría (la de su raíz, si es subcategoría): NECESIDAD, OCIO o NINGUNA.
 * null si no se encuentra o no es de egreso.
 */
export function naturalezaDeCategoria(ramas: RamaCategoria[], id: number): NaturalezaGasto | null {
  const rama = ramas.find((r) => r.id_categoria === id || r.subcategorias.some((s) => s.id_categoria === id));
  return rama?.naturaleza ?? null;
}

/** v2 (D-35): los bolsillos con los que se puede pagar un gasto: activos y con dinero propio. */
export function bolsillosParaPagar(bolsillos: Bolsillo[]): Bolsillo[] {
  return bolsillos
    .filter((b) => b.activo && Number(b.valor_actual) > 0)
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}
