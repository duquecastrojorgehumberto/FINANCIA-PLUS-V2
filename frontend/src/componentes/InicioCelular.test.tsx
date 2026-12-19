// @vitest-environment jsdom
// Pruebas del Inicio del celular (v2, diseño móvil): npm test
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import { listarMovimientos } from "../api/movimientos";
import type { MesConPlan, Movimiento } from "../api/tipos";
import { InicioCelular } from "./InicioCelular";

vi.mock("../api/movimientos", () => ({ listarMovimientos: vi.fn(async () => []) }));
afterEach(cleanup);

const INDICADORES = { saldo_total: "1950000.00", total_reservado: "1000000.00", disponible: "950000.00",
                      disponible_negativo: false };
const MES: MesConPlan = {
  mes: "2026-12", tiene_plan: true, repartido: "1000000.00",
  necesidades: { asignado: "800000.00", gastado: "200000.00", apartado: "0.00", tomado: "0.00", queda: "600000.00" },
  apartados: [],
  ocio: { asignado: "300000.00", deuda_anterior: "0.00", tomado: "0.00", limite: "300000.00", gastado: "350000.00",
          queda: "-50000.00", porcentaje_usado: "116.67", aviso: "Se pasó del ocio." },
  gustos: null, sin_asignar: "110000.00",
  me_lo_gane: { id_bolsillo: null, valor: null, objetivo: null, progreso_porcentaje: null,
                ganado_mes_anterior: "0.00", cubierto_mes_anterior: "0.00", racha: 0 },
};

function mostrar(mes: MesConPlan) {
  render(<MemoryRouter><InicioCelular nombre="Ana" indicadores={INDICADORES} mes={mes} /></MemoryRouter>);
}

describe("InicioCelular", () => {
  it("«Libre para gastar» descuenta lo que está sin asignar", () => {
    mostrar(MES);
    expect(screen.getByText("$ 840.000")).toBeTruthy();   // 950.000 − 110.000
    expect(screen.getByText("$ 600.000")).toBeTruthy();
    expect(screen.getByText("−$ 50.000").className).toBe("negativo");
    expect(screen.getByText("Se pasó del ocio.")).toBeTruthy();
  });

  it("sin plan invita a elegir uno y muestra todo lo disponible", () => {
    mostrar({ ...MES, tiene_plan: false, repartido: "0.00" });
    expect(screen.getByText("$ 950.000")).toBeTruthy();
    expect(screen.getByText("Elegir un plan").getAttribute("href")).toBe("/planes");
  });

  it("muestra solo los 4 últimos movimientos", async () => {
    const uno = { tipo: "EGRESO", estado: "VIGENTE", fecha: "2026-12-18", monto: "85000.00", nombre_cuenta: "Efectivo",
                  nombre_categoria: "Mercado", id_transferencia: null } as Movimiento;
    vi.mocked(listarMovimientos).mockResolvedValueOnce([1, 2, 3, 4, 5].map((id) => ({ ...uno, id_movimiento: id })));
    mostrar(MES);
    expect(await screen.findAllByText("−$ 85.000")).toHaveLength(4);
  });
});
