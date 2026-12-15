// v2 (D-32): las opciones de «¿De dónde sale?» al agregar dinero a un bolsillo.
//
// Como en el método de sobres, cada peso tiene un trabajo: si un bolsillo recibe
// más, hay que decir de dónde se quita. No se puede tomar más de lo que hay.
import type { Dinero, MesConPlan, OrigenAporte } from "../api/tipos";

export interface OpcionOrigen {
  origen: OrigenAporte;
  nombre: string;
  explicacion: string;
  hay: Dinero;          // cuánto se puede tomar (0 si no hay o si quedó en negativo)
}

/** "-50000.00" → "0.00": lo que se pasó no se puede tomar. */
function noNegativo(valor: Dinero): Dinero {
  return valor.startsWith("-") ? "0.00" : valor;
}

/** Sin plan (ni nada repartido este mes) solo existe el dinero sin asignar. */
export function opcionesDeOrigen(mes: MesConPlan): OpcionOrigen[] {
  const opciones: OpcionOrigen[] = [{
    origen: "SIN_ASIGNAR",
    nombre: "Dinero sin asignar",
    explicacion: "Dinero que está en sus cuentas y todavía no tiene un uso: no es del presupuesto del mes ni está en un bolsillo.",
    hay: noNegativo(mes.sin_asignar),
  }];
  if (mes.tiene_plan || mes.repartido !== "0.00") {
    opciones.push(
      { origen: "NECESIDAD", nombre: "Para vivir de este mes",
        explicacion: "Le quedará menos para sus necesidades de este mes (arriendo, comida, transporte...).", hay: noNegativo(mes.necesidades.queda) },
      { origen: "OCIO", nombre: "Para disfrutar de este mes",
        explicacion: "Le quedará menos para salidas y gustos este mes.", hay: noNegativo(mes.ocio.queda) },
    );
  }
  return opciones;
}
