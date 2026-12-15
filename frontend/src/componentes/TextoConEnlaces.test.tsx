// @vitest-environment jsdom
// Pruebas del texto con enlaces a las pantallas (v2, rediseño): npm test
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";

import { TextoConEnlaces } from "./TextoConEnlaces";

afterEach(cleanup);

function mostrar(texto: string) {
  return render(<MemoryRouter><p><TextoConEnlaces texto={texto} /></p></MemoryRouter>);
}

describe("TextoConEnlaces", () => {
  it("el nombre de una pantalla se vuelve un enlace a ella", () => {
    mostrar("No tiene un plan en uso. Haga clic en «Planes» para elegir uno.");
    expect(screen.getByRole("link", { name: "Planes →" }).getAttribute("href")).toBe("/planes");
    expect(screen.getByText(/Haga clic en/).textContent).toBe("No tiene un plan en uso. Haga clic en Planes → para elegir uno.");
  });

  it("lo que no es una pantalla queda como texto", () => {
    mostrar("Marque «Repartir» y lo que sobre pasa al bolsillo «Me lo gané».");
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByText(/Marque/).textContent).toBe("Marque «Repartir» y lo que sobre pasa al bolsillo «Me lo gané».");
  });
});
