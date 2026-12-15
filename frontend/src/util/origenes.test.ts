// Pruebas de las opciones de «¿De dónde sale?» (D-32): npm test
import { describe, expect, it } from "vitest";

import type { MesConPlan } from "../api/tipos";
import { opcionesDeOrigen } from "./origenes";

function mes(cambios: Partial<MesConPlan>): MesConPlan {
  return {
    mes: "2026-12", tiene_plan: true, repartido: "2000000.00",
    necesidades: { asignado: "1000000.00", gastado: "0.00", apartado: "0.00", tomado: "0.00", queda: "1000000.00" },
    apartados: [],
    ocio: { asignado: "600000.00", deuda_anterior: "0.00", tomado: "0.00", limite: "600000.00", gastado: "0.00",
            queda: "600000.00", porcentaje_usado: "0.0", aviso: null },
    gustos: null, sin_asignar: "100000.00",
    me_lo_gane: { id_bolsillo: null, valor: null, objetivo: null, progreso_porcentaje: null,
                  ganado_mes_anterior: "0.00", cubierto_mes_anterior: "0.00", racha: 0 },
    ...cambios,
  };
}

describe("opcionesDeOrigen", () => {
  it("con plan ofrece sin asignar, para vivir y para disfrutar, con lo que hay en cada uno", () => {
    expect(opcionesDeOrigen(mes({})).map((o) => [o.origen, o.hay])).toEqual([
      ["SIN_ASIGNAR", "100000.00"], ["NECESIDAD", "1000000.00"], ["OCIO", "600000.00"]]);
  });

  it("lo negativo se muestra como 0: no se puede tomar", () => {
    expect(opcionesDeOrigen(mes({ sin_asignar: "-50000.00" }))[0].hay).toBe("0.00");
  });

  it("sin plan ni nada repartido solo queda el dinero sin asignar", () => {
    expect(opcionesDeOrigen(mes({ tiene_plan: false, repartido: "0.00" })).map((o) => o.origen)).toEqual(["SIN_ASIGNAR"]);
  });
});
