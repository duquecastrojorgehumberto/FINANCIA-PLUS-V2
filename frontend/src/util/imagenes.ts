// v2 (diseño móvil): qué dibujo le toca a cada movimiento, según el NOMBRE de su
// categoría. Así también funciona con las categorías que crea el usuario («Bares»,
// «Gasolina»), sin guardar nada en la base. Los dibujos están en ImagenCategoria.tsx.
import type { Movimiento } from "../api/tipos";
import { esCargo } from "./movimientos";

export type NombreImagen =
  | "restaurante" | "domicilio" | "cafe" | "mercado" | "hogar" | "vivienda" | "servicios" | "telefono"
  | "bus" | "combustible" | "taxi" | "salud" | "medicamento" | "educacion" | "libros" | "diversion"
  | "suscripcion" | "salida" | "cuidado" | "ropa" | "tarjeta" | "impuesto" | "mascota" | "viaje" | "deporte"
  | "ahorro" | "salario" | "independiente" | "rendimiento" | "regalo" | "reembolso" | "ingreso" | "gasto"
  | "transferencia" | "ajuste";

// Se usa la PRIMERA regla que coincide: por eso lo específico va antes que lo general
// («transporte público» antes que «servicios públicos», «tarjeta de crédito» antes que «ahorro»).
// Cada palabra se busca al INICIO de una palabra del nombre: «medic» encuentra «Medicamentos»,
// y «bares» no se confunde con «barbería».
const REGLAS: [NombreImagen, string[]][] = [
  ["domicilio", ["domicilio", "rappi"]],
  ["restaurante", ["restaurante", "comida", "almuerzo", "cena", "desayuno"]],
  ["cafe", ["cafe", "cafeteria", "bar", "bares", "licor", "cerveza"]],
  ["mercado", ["mercado", "supermercado", "alimentacion"]],
  ["combustible", ["combustible", "gasolina", "acpm"]],
  ["taxi", ["taxi", "uber", "didi", "carro", "parqueadero"]],
  ["bus", ["transporte", "bus", "metro", "pasaje"]],
  ["telefono", ["telefono", "celular", "internet", "plan de datos"]],
  ["vivienda", ["arriendo", "vivienda", "alquiler", "hipoteca"]],
  ["hogar", ["hogar", "aseo", "casa", "mueble"]],
  ["servicios", ["servicio", "agua", "luz", "energia"]],
  ["medicamento", ["medicamento", "droguer", "farmacia"]],
  ["salud", ["salud", "consulta", "medic", "odontolog", "eps"]],
  ["libros", ["libro", "curso"]],
  ["educacion", ["educacion", "matricula", "universidad", "colegio"]],
  ["suscripcion", ["suscripcion", "netflix", "spotify", "streaming"]],
  ["salida", ["salida", "cine", "concierto", "fiesta"]],
  ["diversion", ["entretenimiento", "diversion", "juego", "ocio"]],
  ["deporte", ["gimnasio", "deporte"]],
  ["viaje", ["viaje", "vacacion", "hotel", "vuelo"]],
  ["mascota", ["mascota", "perro", "gato", "veterinari"]],
  ["cuidado", ["cuidado", "belleza", "peluquer", "barber"]],
  ["ropa", ["ropa", "zapato", "calzado"]],
  ["tarjeta", ["tarjeta", "deuda", "prestamo", "credito", "cuota"]],
  ["impuesto", ["impuesto", "comision", "4×1", "4x1"]],
  ["independiente", ["independiente", "freelance", "negocio", "venta"]],
  ["salario", ["salario", "sueldo", "prima", "nomina", "bonificacion"]],
  ["rendimiento", ["rendimiento", "interes", "inversion", "dividendo"]],
  ["regalo", ["regalo", "detalle", "donacion"]],
  ["reembolso", ["reembolso", "devolucion"]],
  ["ahorro", ["ahorro", "meta"]],
];

/** "Educación" → "educacion": sin mayúsculas ni tildes. */
function simplificar(texto: string): string {
  return texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

// Palabras muy cortas: deben ser la palabra completa («bar» no es «barrio», «luz» no es «Luzma»).
const COMPLETAS = new Set(["bar", "bus", "luz", "eps", "cena", "casa", "gato", "meta", "cine", "agua", "cafe", "cuota"]);

function contiene(nombre: string, palabra: string): boolean {
  return ` ${nombre} `.includes(COMPLETAS.has(palabra) ? ` ${palabra} ` : ` ${palabra}`);
}

/** El dibujo de una categoría por su nombre, o null si ninguno le corresponde. */
export function imagenDeCategoria(nombre: string): NombreImagen | null {
  const simple = simplificar(nombre);
  return REGLAS.find(([, palabras]) => palabras.some((p) => contiene(simple, p)))?.[0] ?? null;
}

/** El dibujo de un movimiento: si no reconoce la categoría, uno general según el tipo. */
export function imagenDeMovimiento(m: Pick<Movimiento, "tipo" | "nombre_categoria" | "id_transferencia">): NombreImagen {
  if (m.tipo === "TRANSFERENCIA") return "transferencia";
  if (m.tipo === "AJUSTE_AUMENTO" || m.tipo === "AJUSTE_DISMINUCION") return "ajuste";
  const propia = m.nombre_categoria === null ? null : imagenDeCategoria(m.nombre_categoria);
  return propia ?? (esCargo(m as Movimiento) ? "impuesto" : m.tipo === "INGRESO" ? "ingreso" : "gasto");
}
