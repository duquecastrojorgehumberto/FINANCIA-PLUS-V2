// @vitest-environment jsdom
// Pruebas del bombillo de ayuda 💡: abre y cierra la explicación.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { Ayuda } from "./Ayuda";

const EXPLICACION = { titulo: "Necesidades", texto: "Los gastos básicos del mes.", ejemplos: ["arriendo", "mercado"] };
const TEXTO = "Los gastos básicos del mes.";

function abrir() {
  render(<><Ayuda explicacion={EXPLICACION} /><p>Otra parte de la página</p></>);
  fireEvent.click(screen.getByRole("button", { name: "¿Qué es «Necesidades»?" }));
}

afterEach(cleanup);

describe("Ayuda", () => {
  it("muestra la explicación al tocar el bombillo y la cierra con «Entendido»", () => {
    render(<Ayuda explicacion={EXPLICACION} />);
    expect(screen.queryByText(TEXTO)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "¿Qué es «Necesidades»?" }));
    expect(screen.getByText(TEXTO)).toBeTruthy();
    expect(screen.getByText("Por ejemplo: arriendo, mercado.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Entendido" }));
    expect(screen.queryByText(TEXTO)).toBeNull();
  });

  it("se cierra al tocar cualquier parte del letrero", () => {
    abrir();
    fireEvent.click(screen.getByText(TEXTO));
    expect(screen.queryByText(TEXTO)).toBeNull();
  });

  it("se cierra al tocar fuera del letrero", () => {
    abrir();
    fireEvent.pointerDown(screen.getByText("Otra parte de la página"));
    expect(screen.queryByText(TEXTO)).toBeNull();
  });

  it("se cierra con la tecla Escape", () => {
    abrir();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByText(TEXTO)).toBeNull();
  });
});
