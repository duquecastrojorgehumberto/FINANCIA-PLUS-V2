// @vitest-environment jsdom
// Pruebas de los atajos de periodo y las preferencias de vista: npm test
import { beforeEach, describe, expect, it } from "vitest";

import { atajosDePeriodo, guardarPreferencia, leerPreferencia } from "./periodos";

describe("atajosDePeriodo", () => {
  it("este mes, mes pasado y este año", () => {
    expect(atajosDePeriodo("2026-12-14")).toEqual([
      { nombre: "Este mes", periodo: { desde: "2026-12-01", hasta: "2026-12-14" } },
      { nombre: "Mes pasado", periodo: { desde: "2026-11-01", hasta: "2026-11-30" } },
      { nombre: "Este año", periodo: { desde: "2026-01-01", hasta: "2026-12-14" } },
    ]);
  });

  it("en enero, el mes pasado es diciembre del año anterior", () => {
    expect(atajosDePeriodo("2027-01-10")[1].periodo).toEqual({ desde: "2026-12-01", hasta: "2026-12-31" });
  });

  it("febrero bisiesto termina el 29", () => {
    expect(atajosDePeriodo("2028-03-05")[1].periodo.hasta).toBe("2028-02-29");
  });
});

describe("preferencias", () => {
  beforeEach(() => window.localStorage.clear());

  it("devuelve la guardada si está permitida; si no, la de por defecto", () => {
    expect(leerPreferencia("x", ["6", "12"], "6")).toBe("6");
    guardarPreferencia("x", "12");
    expect(leerPreferencia("x", ["6", "12"], "6")).toBe("12");
    guardarPreferencia("x", "99");
    expect(leerPreferencia("x", ["6", "12"], "6")).toBe("6");
  });
});
