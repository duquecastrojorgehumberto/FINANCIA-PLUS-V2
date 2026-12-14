// @vitest-environment jsdom
// Pruebas del bombillo de ayuda 💡: abre y cierra la explicación.
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Ayuda } from "./Ayuda";

const EXPLICACION = { titulo: "Necesidades", texto: "Los gastos básicos del mes.", ejemplos: ["arriendo", "mercado"] };

describe("Ayuda", () => {
  it("muestra la explicación al tocar el bombillo y la cierra con «Entendido»", () => {
    render(<Ayuda explicacion={EXPLICACION} />);
    expect(screen.queryByText("Los gastos básicos del mes.")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "¿Qué es «Necesidades»?" }));
    expect(screen.getByText("Los gastos básicos del mes.")).toBeTruthy();
    expect(screen.getByText("Por ejemplo: arriendo, mercado.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Entendido" }));
    expect(screen.queryByText("Los gastos básicos del mes.")).toBeNull();
  });
});
