// Formato para mostrar dinero y fechas en pesos colombianos.
//
// formatearDinero trabaja con el TEXTO que envía la API ("1032700.50") y nunca
// lo convierte a número: Number("0.1") + Number("0.2") da 0.30000000000000004.
// Solo agrega los separadores de miles: así un valor nunca cambia al mostrarlo.

/** "1032700.50" → "$ 1.032.700,50"   "-50000.00" → "−$ 50.000"   (sin ",00") */
export function formatearDinero(valor: string): string {
  const negativo = valor.startsWith("-");
  const [entero, decimales = ""] = valor.replace("-", "").split(".");
  const conMiles = entero.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const centavos = decimales.padEnd(2, "0").slice(0, 2);
  const texto = centavos === "00" ? conMiles : `${conMiles},${centavos}`;
  return `${negativo ? "−" : ""}$ ${texto}`;
}

/** true si el texto de dinero es menor que cero, sin convertirlo a número. */
export function esNegativo(valor: string): boolean {
  return valor.startsWith("-") && /[1-9]/.test(valor);
}

/**
 * Resta dineros en TEXTO sin perder centavos: "2925000.00" − "55000.00" → "2870000.00".
 * Pasa cada valor a centavos enteros (BigInt), resta y lo vuelve a texto. Solo para
 * mostrar un desglose en pantalla: los cálculos de verdad los hace la API con Decimal.
 */
export function restarDinero(valor: string, ...restas: string[]): string {
  const aCentavos = (texto: string) => {
    const negativo = texto.startsWith("-");
    const [entero, decimales = ""] = texto.replace("-", "").split(".");
    const centavos = BigInt(entero || "0") * 100n + BigInt(decimales.padEnd(2, "0").slice(0, 2));
    return negativo ? -centavos : centavos;
  };
  const total = restas.reduce((acumulado, r) => acumulado - aCentavos(r), aCentavos(valor));
  const absoluto = total < 0n ? -total : total;
  const texto = `${absoluto / 100n}.${(absoluto % 100n).toString().padStart(2, "0")}`;
  return total < 0n ? `-${texto}` : texto;
}

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** "2026-11-05" → "5 nov 2026". Se lee del texto, sin Date, para no correr el día por la zona horaria. */
export function formatearFecha(fecha: string): string {
  const [anio, mes, dia] = fecha.split("-");
  return `${Number(dia)} ${MESES[Number(mes) - 1]} ${anio}`;
}

// ---------------------------------------------------------------------------
// Dinero que escribe el usuario en un campo
// ---------------------------------------------------------------------------
// En Colombia se escribe "150000,50"; la API espera "150000.50". Estas funciones
// solo cambian la coma por punto (y al revés), sin convertir a número. Los puntos
// de miles NO se aceptan: "1.000" sería ambiguo (¿mil o uno?). Si el texto no es
// válido se envía igual y la API responde el mensaje de error.

/** "150000,50" → "150000.50"   " 2000 " → "2000"   (texto para enviar a la API) */
export function dineroParaEnviar(texto: string): string {
  return texto.trim().replace(",", ".");
}

/** "130000.00" → "130000"   "130000.50" → "130000,50"   (valor de la API para un campo) */
export function dineroParaCampo(valor: string): string {
  const [entero, decimales = ""] = valor.split(".");
  return /^0*$/.test(decimales) ? entero : `${entero},${decimales}`;
}

/**
 * true si el texto del campo es un monto bien escrito: dígitos y hasta 2 decimales.
 * Con permitirNegativo acepta un "-" al inicio (por ejemplo, el saldo real de una cuenta, RN-14).
 */
export function esDineroValido(texto: string, permitirNegativo = false): boolean {
  const patron = permitirNegativo ? /^-?\d+(\.\d{1,2})?$/ : /^\d+(\.\d{1,2})?$/;
  return patron.test(dineroParaEnviar(texto));
}

/** v2 (diseño móvil): "85000" → "85.000"   "1500,5" → "1.500,5"   (para mostrar mientras se escribe) */
export function conPuntosDeMiles(texto: string): string {
  const [entero, ...decimales] = texto.split(",");
  return [entero.replace(/\B(?=(\d{3})+(?!\d))/g, "."), ...decimales].join(",");
}

/**
 * v2 (diseño móvil): lo contrario, "85.000" → "85000". Quita los puntos de miles y todo lo que no
 * sea número, y deja una sola coma con máximo 2 decimales. Un punto al FINAL es la tecla decimal de
 * algunos teclados ("1500." → "1500,"), porque un punto de miles nunca queda de último.
 */
export function limpiarMonto(texto: string): string {
  const [entero, ...decimales] = texto.replace(/\.$/, ",").replace(/[^\d,]/g, "").split(",");
  return decimales.length === 0 ? entero : `${entero || "0"},${decimales.join("").slice(0, 2)}`;
}

/** La fecha de hoy en el computador del usuario, como "AAAA-MM-DD" (no en UTC). */
export function hoy(ahora: Date = new Date()): string {
  const mes = String(ahora.getMonth() + 1).padStart(2, "0");
  const dia = String(ahora.getDate()).padStart(2, "0");
  return `${ahora.getFullYear()}-${mes}-${dia}`;
}

/** "35.00" → "35 %"   "33.33" → "33,33 %"   "120.50" → "120,5 %"   (el porcentaje lo calcula la API) */
export function formatearPorcentaje(valor: string): string {
  const [entero, decimales = ""] = valor.split(".");
  const sinCeros = decimales.replace(/0+$/, "");
  return `${sinCeros ? `${entero},${sinCeros}` : entero} %`;
}

/** Fecha y hora de un registro ("2026-11-05T14:30:00-05:00") en la hora del computador: "5 nov 2026, 14:30". */
export function formatearFechaHora(iso: string): string {
  const d = new Date(iso);
  const hora = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  return `${d.getDate()} ${MESES[d.getMonth()]} ${d.getFullYear()}, ${hora}`;
}

const MESES_LARGOS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto",
  "septiembre", "octubre", "noviembre", "diciembre"];

/** "2026-06" → "jun"; con largo: "junio 2026". */
export function formatearMes(mes: string, largo = false): string {
  const [anio, numero] = mes.split("-");
  return largo ? `${MESES_LARGOS[Number(numero) - 1]} ${anio}` : MESES[Number(numero) - 1];
}

/**
 * Para las marcas del eje de un gráfico: 2500000 → "$ 2,5 M"; 800000 → "$ 800 mil".
 * Recibe un NÚMERO porque las marcas del eje las elige la librería de gráficos; es solo
 * para leer la escala. Las cifras exactas se muestran siempre con formatearDinero.
 */
export function formatearEjeDinero(valor: number): string {
  const signo = valor < 0 ? "−" : "";
  const absoluto = Math.abs(valor);
  if (absoluto >= 1_000_000) {
    return `${signo}$ ${String(Math.round(absoluto / 100_000) / 10).replace(".", ",")} M`;
  }
  if (absoluto >= 1_000) return `${signo}$ ${Math.round(absoluto / 1_000)} mil`;
  return `${signo}$ ${absoluto}`;
}

/** "2.0" → "2,0 %"   "54.1" → "54,1 %". Tal como lo envía la API (un decimal), para que una columna de porcentajes quede pareja. */
export function formatearPorcentajeExacto(valor: string): string {
  return `${valor.replace(".", ",")} %`;
}
