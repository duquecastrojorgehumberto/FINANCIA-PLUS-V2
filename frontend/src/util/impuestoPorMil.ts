// v2 (D-34): el cargo «por mil» de una transferencia (en Colombia, el 4 × 1000).
//
// El usuario marca la casilla y elige cuánto por mil (4 por defecto); la aplicación
// calcula el cargo para que no tenga que sacar la calculadora. El cálculo se hace en
// centavos enteros (BigInt), nunca con float, y se redondea al peso más cercano.

const PATRON_TASA = /^\d{1,2}(\.\d{1,2})?$/;   // de 0,01 a 99,99 por mil

function limpiar(texto: string): string {
  return texto.trim().replace(",", ".");
}

/** true si la tasa está bien escrita y es mayor que 0 (por ejemplo "4" o "3,5"). */
export function esTasaPorMilValida(texto: string): boolean {
  const limpio = limpiar(texto);
  return PATRON_TASA.test(limpio) && Number(limpio) > 0;
}

/** "150000.50" → 15000050n (centavos). Supone un monto ya validado. */
function aCentavos(monto: string): bigint {
  const [entero, decimales = ""] = monto.split(".");
  return BigInt(entero) * 100n + BigInt(decimales.padEnd(2, "0"));
}

/** "4" → 400n (centésimas de «por mil»). Supone una tasa ya validada. */
function aCentesimas(tasa: string): bigint {
  const [entero, decimales = ""] = limpiar(tasa).split(".");
  return BigInt(entero) * 100n + BigInt(decimales.padEnd(2, "0"));
}

/**
 * Cuánto es el cargo: monto × tasa / 1000, redondeado al peso (la mitad sube).
 * calcularPorMil("1000000", "4") → "4000.00"    calcularPorMil("12345", "4") → "49.00"
 * El monto llega como lo envía la API ("150000.50").
 */
export function calcularPorMil(monto: string, tasa: string): string {
  // centavos × centésimas / (1000 × 100) = centavos del cargo; luego se redondea a pesos (100 centavos).
  const divisor = 1000n * 100n * 100n;
  const pesos = (aCentavos(monto) * aCentesimas(tasa) + divisor / 2n) / divisor;
  return `${pesos}.00`;
}
