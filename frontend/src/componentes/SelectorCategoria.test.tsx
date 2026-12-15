// @vitest-environment jsdom
// Pruebas del selector de categoría en dos pasos (v2, rediseño): npm test
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";

import type { RamaCategoria } from "../api/tipos";
import { SelectorCategoria } from "./SelectorCategoria";

function categoria(id: number, nombre: string, id_padre: number | null = null) {
  return { id_categoria: id, id_padre, nombre, tipo: "INGRESO" as const, activa: true, se_reparte: false, naturaleza: null, id_bolsillo: null };
}

// Como llegan de la API: en orden alfabético.
const RAMAS: RamaCategoria[] = [
  { ...categoria(4, "Otros ingresos"), subcategorias: [] },
  { ...categoria(3, "Rendimientos"), subcategorias: [] },
  { ...categoria(1, "Salario"), subcategorias: [categoria(41, "Primas y bonificaciones", 1), categoria(40, "Sueldo mensual", 1)] },
  { ...categoria(2, "Trabajo independiente"), subcategorias: [] },
  { ...categoria(9, "Clases particulares"), subcategorias: [] },   // creada por el usuario
];

/** El selector con su propio estado, como lo usa un formulario. Muestra el valor elegido. */
function Prueba({ opcionVacia, inicial = "" }: { opcionVacia?: string; inicial?: number | "" }) {
  const [valor, setValor] = useState<number | "">(inicial);
  return (
    <>
      <SelectorCategoria etiqueta="Categoría" ramas={RAMAS} valor={valor} alCambiar={setValor} opcionVacia={opcionVacia} />
      <output>{String(valor)}</output>
    </>
  );
}

afterEach(cleanup);

describe("SelectorCategoria", () => {
  it("la primera lista solo tiene las principales, de la más común a la menos común", () => {
    render(<Prueba />);
    const opciones = Array.from(screen.getByLabelText("Categoría").querySelectorAll("option")).map((o) => o.textContent);
    expect(opciones).toEqual(["Elija una categoría", "Salario", "Trabajo independiente", "Rendimientos",
                              "Clases particulares", "Otros ingresos"]);
    expect(screen.queryByLabelText("Subcategoría")).toBeNull();
  });

  it("al elegir una principal con subcategorías aparece la segunda lista", () => {
    render(<Prueba />);
    fireEvent.change(screen.getByLabelText("Categoría"), { target: { value: "1" } });
    const sub = screen.getByLabelText("Subcategoría") as HTMLSelectElement;
    const opciones = Array.from(sub.querySelectorAll("option")).map((o) => o.textContent);
    expect(opciones).toEqual(["Elija una subcategoría", "Sueldo mensual", "Primas y bonificaciones"]);
    expect(sub.value).toBe("");          // D-31: la subcategoría es obligatoria
    expect(sub.required).toBe(true);

    fireEvent.change(sub, { target: { value: "40" } });
    expect(screen.getByRole("status").textContent).toBe("40");
    expect((screen.getByLabelText("Categoría") as HTMLSelectElement).value).toBe("1");
  });

  it("un movimiento viejo guardado en la principal puede quedarse así", () => {
    render(<Prueba inicial={1} />);
    const sub = screen.getByLabelText("Subcategoría") as HTMLSelectElement;
    expect(sub.value).toBe("1");
    expect(sub.options[sub.selectedIndex].textContent).toBe("Solo «Salario» (como estaba)");
  });

  it("una principal sin subcategorías no muestra la segunda lista", () => {
    render(<Prueba />);
    fireEvent.change(screen.getByLabelText("Categoría"), { target: { value: "2" } });
    expect(screen.queryByLabelText("Subcategoría")).toBeNull();
  });

  it("en los filtros la segunda lista ofrece «Todas las de...»", () => {
    render(<Prueba opcionVacia="Todas" />);
    fireEvent.change(screen.getByLabelText("Categoría"), { target: { value: "1" } });
    expect(screen.getByLabelText("Subcategoría").querySelector("option")?.textContent).toBe("Todas las de «Salario»");
  });
});
