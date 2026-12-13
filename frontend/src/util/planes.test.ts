// Pruebas de los porcentajes de un plan: npm test
import { describe, expect, it } from "vitest";

import { esPorcentajeValido, porcentajeParaEnviar, sumarPorcentajes } from "./planes";

describe("esPorcentajeValido", () => {
  it.each(["55", "10,5", "33.33", "100", "0.01"])("acepta %s", (texto) => {
    expect(esPorcentajeValido(texto)).toBe(true);
  });

  it.each(["0", "100.01", "101", "-5", "10,555", "abc", "", "1e2"])("rechaza %s", (texto) => {
    expect(esPorcentajeValido(texto)).toBe(false);
  });
});

describe("sumarPorcentajes", () => {
  it("las 6 jarras suman 100", () => {
    expect(sumarPorcentajes(["55", "10", "10", "10", "10", "5"])).toBe("100.00");
  });

  it("suma decimales sin errores de float", () => {
    expect(sumarPorcentajes(["33.33", "33,33", "33.34"])).toBe("100.00");
  });

  it("ignora los mal escritos", () => {
    expect(sumarPorcentajes(["50", "abc", "20,5"])).toBe("70.50");
  });
});

it("porcentajeParaEnviar cambia la coma por punto", () => {
  expect(porcentajeParaEnviar(" 12,5 ")).toBe("12.5");
});
