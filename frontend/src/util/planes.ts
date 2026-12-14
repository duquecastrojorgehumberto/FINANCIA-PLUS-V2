// Cálculos de los porcentajes de un plan en el formulario (D-23).
//
// Se suman en CENTÉSIMAS enteras (55,5 % = 5550), no con números decimales de
// JavaScript: 33.33 + 33.33 + 33.34 da 99.99999999999999 con float. Es la misma
// precaución que con el dinero. La API vuelve a revisar que la suma sea 100.
import type { Naturaleza } from "../api/tipos";

const PATRON = /^\d{1,3}(\.\d{1,2})?$/;

/** "55,5" → "55.5"   " 10 " → "10"   (texto para enviar a la API) */
export function porcentajeParaEnviar(texto: string): string {
  return texto.trim().replace(",", ".");
}

/** true si es un porcentaje bien escrito: mayor que 0, máximo 100 y hasta 2 decimales. */
export function esPorcentajeValido(texto: string): boolean {
  const limpio = porcentajeParaEnviar(texto);
  if (!PATRON.test(limpio)) return false;
  const centesimas = aCentesimas(limpio);
  return centesimas > 0 && centesimas <= 10000;
}

/** "55.5" → 5550. Supone un texto ya validado. */
function aCentesimas(limpio: string): number {
  const [entero, decimales = ""] = limpio.split(".");
  return Number(entero) * 100 + Number(decimales.padEnd(2, "0"));
}

/** Suma de los porcentajes bien escritos, como texto "100.00". Los mal escritos no suman. */
export function sumarPorcentajes(textos: string[]): string {
  const total = textos.filter(esPorcentajeValido).reduce((suma, t) => suma + aCentesimas(porcentajeParaEnviar(t)), 0);
  return `${Math.floor(total / 100)}.${String(total % 100).padStart(2, "0")}`;
}

export const NOMBRE_NATURALEZA: Record<Naturaleza, string> = {
  NECESIDAD: "Necesidad (gastos básicos)",
  OCIO: "Ocio (para gastar, con límite)",
  RESERVA: "Reserva (se guarda en un bolsillo)",
};
