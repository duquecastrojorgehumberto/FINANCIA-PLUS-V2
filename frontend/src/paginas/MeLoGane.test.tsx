// @vitest-environment jsdom
// Pruebas del recuadro «Me lo gané» de Inicio (D-33): npm test
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";

import type { MesConPlan } from "../api/tipos";
import { MeLoGane } from "./Resumen";

afterEach(cleanup);

function mes(me_lo_gane: Partial<MesConPlan["me_lo_gane"]>): MesConPlan {
  return {
    mes: "2026-12", tiene_plan: true, repartido: "0.00",
    necesidades: { asignado: "0.00", gastado: "0.00", apartado: "0.00", tomado: "0.00", queda: "0.00" },
    apartados: [],
    ocio: { asignado: "0.00", deuda_anterior: "0.00", tomado: "0.00", limite: "0.00", gastado: "0.00",
            queda: "0.00", porcentaje_usado: null, aviso: null },
    gustos: null, sin_asignar: "0.00",
    me_lo_gane: { id_bolsillo: 9, valor: "450000.00", objetivo: null, progreso_porcentaje: null,
                  ganado_mes_anterior: "0.00", cubierto_mes_anterior: "0.00", racha: 0, ...me_lo_gane },
  };
}

function mostrar(datos: MesConPlan) {
  return render(<MemoryRouter><MeLoGane datos={datos} /></MemoryRouter>);
}

describe("MeLoGane", () => {
  it("sin bolsillo no muestra nada", () => {
    const { container } = mostrar(mes({ id_bolsillo: null, valor: null }));
    expect(container.textContent).toBe("");
  });

  it("celebra lo ganado el mes pasado y la racha", () => {
    mostrar(mes({ ganado_mes_anterior: "150000.00", racha: 3 }));
    expect(screen.getByText(/se ganó/).textContent).toBe("¡En noviembre 2026 se ganó $ 150.000 por controlar su ocio!");
    expect(screen.getByText(/meses seguidos/).textContent).toContain("3 meses seguidos");
  });

  it("con meta muestra el progreso y lo que falta", () => {
    mostrar(mes({ objetivo: "2000000.00", progreso_porcentaje: "22.50" }));
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("22.5");
    expect(screen.getByText(/de su meta/).textContent).toContain("le faltan $ 1.550.000");
  });

  it("sin meta invita a ponerle una", () => {
    mostrar(mes({}));
    expect(screen.getByText(/Póngale una meta/)).toBeTruthy();
  });
});
