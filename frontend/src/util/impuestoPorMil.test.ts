// Pruebas del cargo «por mil» de una transferencia (D-34): npm test
import { describe, expect, it } from "vitest";

import { calcularPorMil, esTasaPorMilValida } from "./impuestoPorMil";

describe("calcularPorMil", () => {
  it("el 4 × 1000 de un millón son 4.000", () => {
    expect(calcularPorMil("1000000", "4")).toBe("4000.00");
  });

  it("redondea al peso: 12.345 × 4 / 1000 = 49,38 → 49", () => {
    expect(calcularPorMil("12345", "4")).toBe("49.00");
  });

  it("la mitad sube: 125 × 4 / 1000 = 0,5 → 1", () => {
    expect(calcularPorMil("125", "4")).toBe("1.00");
  });

  it("acepta otra tasa y centavos en el monto", () => {
    expect(calcularPorMil("200000.50", "3,5")).toBe("700.00");
  });
});

describe("esTasaPorMilValida", () => {
  it.each(["4", "3,5", "0.25", "10"])("acepta %s", (t) => expect(esTasaPorMilValida(t)).toBe(true));
  it.each(["", "0", "-4", "4,555", "abc", "100"])("rechaza %s", (t) => expect(esTasaPorMilValida(t)).toBe(false));
});
