// Llamadas a los planes de distribución (app/rutas/planes.py). Una función por ruta de la API.
import { api } from "./cliente";
import type { DatosPorcion, Plan, Plantilla } from "./tipos";

export async function listarPlantillas(): Promise<Plantilla[]> {
  return (await api.get<{ plantillas: Plantilla[] }>("/planes/plantillas")).plantillas;
}

export async function listarPlanes(incluirArchivados = false): Promise<Plan[]> {
  const ruta = incluirArchivados ? "/planes?archivados=1" : "/planes";
  return (await api.get<{ planes: Plan[] }>(ruta)).planes;
}

/** El plan y sus porciones se guardan juntos. Los porcentajes deben sumar 100. */
export async function crearPlan(nombre: string, porciones: DatosPorcion[]): Promise<Plan> {
  return (await api.post<{ plan: Plan }>("/planes", { nombre, porciones })).plan;
}

/** La lista de porciones es COMPLETA: las que no se envían se quitan del plan. */
export async function editarPlan(id: number, nombre: string, porciones: DatosPorcion[]): Promise<Plan> {
  return (await api.put<{ plan: Plan }>(`/planes/${id}`, { nombre, porciones })).plan;
}

/** "usar", "dejar-de-usar", "archivar" o "reactivar". */
export async function accionPlan(id: number, accion: "usar" | "dejar-de-usar" | "archivar" | "reactivar"): Promise<Plan> {
  return (await api.post<{ plan: Plan }>(`/planes/${id}/${accion}`)).plan;
}
