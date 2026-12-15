// v2 (rediseño de Análisis): atajos para el filtro de periodo y preferencias de vista.
//
// Las fechas son texto "AAAA-MM-DD", como las usa la API.
import { hoy } from "./formato";

export interface Periodo {
  desde: string;
  hasta: string;
}

function dosDigitos(n: number): string {
  return String(n).padStart(2, "0");
}

/** Los atajos que se ofrecen bajo «Elija el periodo». */
export function atajosDePeriodo(fechaDeHoy: string = hoy()): { nombre: string; periodo: Periodo }[] {
  const [anio, mes] = fechaDeHoy.split("-").map(Number);
  const anioAnterior = mes === 1 ? anio - 1 : anio;
  const mesAnterior = mes === 1 ? 12 : mes - 1;
  // new Date(año, mes, 0) es el último día del mes «mes» (los meses de Date empiezan en 0).
  const ultimoDiaAnterior = new Date(anioAnterior, mesAnterior, 0).getDate();
  return [
    { nombre: "Este mes", periodo: { desde: `${anio}-${dosDigitos(mes)}-01`, hasta: fechaDeHoy } },
    { nombre: "Mes pasado", periodo: {
      desde: `${anioAnterior}-${dosDigitos(mesAnterior)}-01`,
      hasta: `${anioAnterior}-${dosDigitos(mesAnterior)}-${dosDigitos(ultimoDiaAnterior)}` } },
    { nombre: "Este año", periodo: { desde: `${anio}-01-01`, hasta: fechaDeHoy } },
  ];
}

/**
 * Preferencias de cómo ver los gráficos (6 o 12 meses; barras, torta o ambos).
 * Se guardan en este navegador: no son datos del usuario, solo cómo prefiere verlos.
 */
export function leerPreferencia<T extends string>(clave: string, permitidos: readonly T[], porDefecto: T): T {
  try {
    const valor = window.localStorage.getItem(clave);
    return permitidos.includes(valor as T) ? (valor as T) : porDefecto;
  } catch {
    return porDefecto;   // por ejemplo, si el navegador no deja usar el almacenamiento
  }
}

export function guardarPreferencia(clave: string, valor: string): void {
  try {
    window.localStorage.setItem(clave, valor);
  } catch {
    // Sin almacenamiento la preferencia dura solo mientras la página esté abierta.
  }
}
