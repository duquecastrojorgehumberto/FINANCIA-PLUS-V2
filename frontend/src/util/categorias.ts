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

/**
 * v2 (D-38): cómo se llama cada marca en pantalla. En la base sigue siendo NINGUNA: el usuario
 * ve «Bolsillo», porque esas categorías se pagan con lo ahorrado en un bolsillo (D-35).
 */
export const NOMBRE_NATURALEZA: Record<NaturalezaGasto, string> = {
  NECESIDAD: "Necesidad",
  OCIO: "Ocio",
  NINGUNA: "Bolsillo",
};

/** v2 (D-38): los grupos de la lista de categorías de egreso, en este orden. */
export const GRUPOS_NATURALEZA: { naturaleza: NaturalezaGasto; titulo: string }[] = [
  { naturaleza: "NECESIDAD", titulo: "🏠 Necesidad — sale de «Para vivir»" },
  { naturaleza: "OCIO", titulo: "🎉 Ocio — sale de «Para disfrutar»" },
  { naturaleza: "NINGUNA", titulo: "👛 Bolsillo — sale de lo que ahorró" },
];

/**
 * v2 (D-38): las categorías que se ofrecen al registrar o corregir un gasto.
 * * Nuevo: todas.
 * * Corregir un gasto pagado con un bolsillo: solo las del grupo Bolsillo (el bolsillo no cambia).
 * * Corregir un gasto del presupuesto: solo Necesidad y Ocio.
 * Siempre se conserva la categoría que ya tiene, aunque sea de otro grupo.
 */
export function ramasParaGasto(ramas: RamaCategoria[], pagadoConBolsillo: boolean | null,
                               idActual?: number | null): RamaCategoria[] {
  if (pagadoConBolsillo === null) return ramas;
  const tieneActual = (r: RamaCategoria) =>
    r.id_categoria === idActual || r.subcategorias.some((s) => s.id_categoria === idActual);
  return ramas.filter((r) => tieneActual(r) || (r.naturaleza === "NINGUNA") === pagadoConBolsillo);
}
