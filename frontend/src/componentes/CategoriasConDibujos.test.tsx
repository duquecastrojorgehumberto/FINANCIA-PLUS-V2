// @vitest-environment jsdom
// Pruebas de la pantalla de registrar del celular (v2, diseño móvil, fase 2): npm test
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { RamaCategoria } from "../api/tipos";
import { CategoriasConDibujos } from "./CategoriasConDibujos";
import { MontoGrande } from "./MontoGrande";

afterEach(cleanup);

const base = { id_padre: null, tipo: "EGRESO", activa: true, se_reparte: false, id_bolsillo: null } as const;
const RAMAS: RamaCategoria[] = [
  { ...base, id_categoria: 1, nombre: "Alimentación", naturaleza: "NECESIDAD",
    subcategorias: [{ ...base, id_categoria: 2, id_padre: 1, nombre: "Mercado", naturaleza: null }] },
  { ...base, id_categoria: 3, nombre: "Ropa", naturaleza: "NINGUNA", subcategorias: [] },
];

function mostrar() {
  const alCambiar = vi.fn();
  function Prueba() {
    const [valor, setValor] = useState<number | "">("");
    return <CategoriasConDibujos tipo="EGRESO" ramas={RAMAS} valor={valor}
                                 alCambiar={(id) => { alCambiar(id); setValor(id); }} />;
  }
  render(<Prueba />);
  return alCambiar;
}

describe("CategoriasConDibujos", () => {
  it("una principal con subcategorías pide elegir una de ellas", () => {
    const alCambiar = mostrar();
    fireEvent.click(screen.getByText("Alimentación"));
    expect(alCambiar).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Mercado"));
    expect(alCambiar).toHaveBeenLastCalledWith(2);
    expect(screen.getByText("Alimentación · Necesidad")).toBeTruthy();
  });

  it("una sin subcategorías queda elegida, y «Cambiar» vuelve a mostrar todas", () => {
    const alCambiar = mostrar();
    fireEvent.click(screen.getByText("Ropa"));
    expect(alCambiar).toHaveBeenLastCalledWith(3);
    expect(screen.queryByText("Alimentación")).toBeNull();
    fireEvent.click(screen.getByText("Cambiar"));
    expect(alCambiar).toHaveBeenLastCalledWith("");
    expect(screen.getByText("Alimentación")).toBeTruthy();
  });
});

describe("MontoGrande", () => {
  it("muestra los puntos de miles y entrega el texto sin ellos", () => {
    const alCambiar = vi.fn();
    render(<MontoGrande pregunta="¿Cuánto gastó?" valor="8500" alCambiar={alCambiar} />);
    const campo = screen.getByLabelText<HTMLInputElement>("Monto");
    expect(campo.value).toBe("8.500");
    fireEvent.change(campo, { target: { value: "8.5000" } });
    expect(alCambiar).toHaveBeenCalledWith("85000");
  });
});
