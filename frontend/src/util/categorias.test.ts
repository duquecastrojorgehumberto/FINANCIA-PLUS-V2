// Pruebas de qué categorías se ofrecen en un formulario: npm test
import { describe, expect, it } from "vitest";

import type { Bolsillo, Categoria, RamaCategoria } from "../api/tipos";
import { bolsilloDeCategoria, bolsillosParaPagar, naturalezaDeCategoria, ramasParaGasto, ramasUtilizables } from "./categorias";

const sub = (id: number, activa: boolean): Categoria =>
  ({ id_categoria: id, id_padre: 1, nombre: `S${id}`, tipo: "EGRESO", activa, se_reparte: false, naturaleza: null, id_bolsillo: null });
const rama = (id: number, activa: boolean, subcategorias: Categoria[]): RamaCategoria =>
  ({ id_categoria: id, id_padre: null, nombre: `R${id}`, tipo: "EGRESO", activa, se_reparte: false, naturaleza: "NECESIDAD", id_bolsillo: null, subcategorias });

const arbol = [rama(1, true, [sub(11, true), sub(12, false)]), rama(2, false, [sub(21, false)])];
const ids = (rs: RamaCategoria[]) => rs.flatMap((r) => [r.id_categoria, ...r.subcategorias.map((s) => s.id_categoria)]);

describe("ramasUtilizables", () => {
  it("para algo nuevo: solo las activas", () => {
    expect(ids(ramasUtilizables(arbol))).toEqual([1, 11]);
  });

  it("al corregir: también la subcategoría desactivada que ya tiene", () => {
    expect(ids(ramasUtilizables(arbol, 12))).toEqual([1, 11, 12]);
  });

  it("al corregir: la raíz desactivada se muestra si ya era su categoría", () => {
    expect(ids(ramasUtilizables(arbol, 2))).toEqual([1, 11, 2]);
  });

  it("al corregir: una subcategoría desactivada de una raíz desactivada también", () => {
    expect(ids(ramasUtilizables(arbol, 21))).toEqual([1, 11, 2, 21]);
  });
});

describe("naturalezaDeCategoria (D-35)", () => {
  it("una subcategoría usa la marca de su raíz", () => {
    expect(naturalezaDeCategoria(arbol, 11)).toBe("NECESIDAD");
    expect(naturalezaDeCategoria(arbol, 1)).toBe("NECESIDAD");
  });

  it("null si no la encuentra", () => {
    expect(naturalezaDeCategoria(arbol, 99)).toBeNull();
  });
});

describe("bolsillosParaPagar (D-35)", () => {
  const bolsillo = (nombre: string, valor: string, activo = true) =>
    ({ nombre, valor_actual: valor, activo }) as Bolsillo;

  it("solo los activos con dinero, por nombre", () => {
    const lista = [bolsillo("Viaje", "100.00"), bolsillo("Educación", "600000.00"),
                   bolsillo("Vacío", "0.00"), bolsillo("Archivado", "5000.00", false)];
    expect(bolsillosParaPagar(lista).map((b) => b.nombre)).toEqual(["Educación", "Viaje"]);
  });
});

describe("ramasParaGasto (D-38)", () => {
  const con = (id: number, naturaleza: "NECESIDAD" | "OCIO" | "NINGUNA"): RamaCategoria =>
    ({ ...rama(id, true, []), naturaleza });
  const ramas = [con(1, "NECESIDAD"), con(2, "OCIO"), con(3, "NINGUNA")];

  it("un gasto nuevo ve todas", () => {
    expect(ramasParaGasto(ramas, null).map((r) => r.id_categoria)).toEqual([1, 2, 3]);
  });

  it("al corregir un gasto pagado con bolsillo, solo el grupo Bolsillo", () => {
    expect(ramasParaGasto(ramas, true).map((r) => r.id_categoria)).toEqual([3]);
  });

  it("al corregir un gasto del presupuesto, Necesidad y Ocio (y la que ya tiene)", () => {
    expect(ramasParaGasto(ramas, false).map((r) => r.id_categoria)).toEqual([1, 2]);
    expect(ramasParaGasto(ramas, false, 3).map((r) => r.id_categoria)).toEqual([1, 2, 3]);
  });
});

describe("bolsilloDeCategoria (D-39)", () => {
  const ahorro: RamaCategoria = { ...rama(5, true, [sub(51, true)]), naturaleza: "NINGUNA", id_bolsillo: 7 };

  it("una categoría de ahorro dice su bolsillo, y su subcategoría lo hereda", () => {
    expect(bolsilloDeCategoria([ahorro], 5)).toBe(7);
    expect(bolsilloDeCategoria([ahorro], 51)).toBe(7);
  });

  it("sin bolsillo, o si no existe, null", () => {
    expect(bolsilloDeCategoria(arbol, 1)).toBeNull();
    expect(bolsilloDeCategoria(arbol, 999)).toBeNull();
  });
});
