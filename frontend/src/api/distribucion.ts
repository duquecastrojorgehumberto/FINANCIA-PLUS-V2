// Llamada a las cifras del mes con el plan (app/rutas/distribucion.py, v2 etapa 3).
import { api } from "./cliente";
import type { MesConPlan } from "./tipos";

/** El mes actual. Antes de responder, la API cierra los meses que ya terminaron (D-28). */
export async function consultarMesConPlan(): Promise<MesConPlan> {
  return (await api.get<{ mes: MesConPlan }>("/distribucion")).mes;
}
