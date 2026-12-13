// Llamadas a los movimientos (app/rutas/movimientos.py). Una función por ruta de la API.
import { api } from "./cliente";
import type { DatosMovimiento, FiltroHistorial, Movimiento, RespuestaMovimiento } from "./tipos";

/** El historial, del más reciente al más antiguo. Solo se envían los filtros que tienen valor. */
export async function listarMovimientos(filtro: FiltroHistorial = {}): Promise<Movimiento[]> {
  const parametros = new URLSearchParams();
  for (const [campo, valor] of Object.entries(filtro)) {
    if (valor !== undefined && valor !== "") parametros.set(campo, String(valor));
  }
  const consulta = parametros.toString();
  return (await api.get<{ movimientos: Movimiento[] }>(consulta ? `/movimientos?${consulta}` : "/movimientos"))
    .movimientos;
}

/** v2: la respuesta trae también el reparto del ingreso y sus avisos (D-25). */
export function registrarMovimiento(tipo: "INGRESO" | "EGRESO", datos: DatosMovimiento): Promise<RespuestaMovimiento> {
  return api.post<RespuestaMovimiento>("/movimientos", { tipo, ...datos });
}

/** El tipo no se envía: no se puede cambiar (RN-72). */
export function corregirMovimiento(idMovimiento: number, datos: DatosMovimiento): Promise<RespuestaMovimiento> {
  return api.put<RespuestaMovimiento>(`/movimientos/${idMovimiento}`, datos);
}

/** No se borra: cambia a ANULADO y sigue en el historial (RN-70, CA-13). */
export function anularMovimiento(idMovimiento: number): Promise<RespuestaMovimiento> {
  return api.post<RespuestaMovimiento>(`/movimientos/${idMovimiento}/anular`);
}

export function reactivarMovimiento(idMovimiento: number): Promise<RespuestaMovimiento> {
  return api.post<RespuestaMovimiento>(`/movimientos/${idMovimiento}/reactivar`);
}
