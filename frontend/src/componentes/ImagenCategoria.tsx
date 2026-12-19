// v2 (diseño móvil): los dibujos 2D de las categorías, hechos a mano en SVG para
// FINANCIA+ (sin librerías ni imágenes de otros). Todos siguen la misma receta:
// un círculo de color claro de fondo y, encima, el dibujo con un borde oscuro del
// mismo color. Para agregar uno: escribirlo aquí y sus palabras en util/imagenes.ts.
//
// Son decorativos (aria-hidden): el nombre de la categoría siempre está escrito al lado.
import type { ReactNode } from "react";

import type { NombreImagen } from "../util/imagenes";

/** Cada dibujo: color de fondo, color del borde y sus formas en un lienzo de 64 × 64. */
type Dibujo = [fondo: string, borde: string, formas: ReactNode];

const DIBUJOS: Record<NombreImagen, Dibujo> = {
  restaurante: ["#faece7", "#712b13", <>
    <circle cx="32" cy="33" r="14" fill="#fff" />
    <circle cx="32" cy="33" r="9" fill="#f5c4b3" stroke="none" />
    <path d="M26 34c2-6 10-6 12 0z" fill="#d85a30" stroke="none" />
    <circle cx="34" cy="37" r="2" fill="#639922" stroke="none" />
    <path d="M11 21v6q0 3 2.500 3t2.500-3v-6M13.500 21v25" />
    <path d="M50 46V21q4 3 4 12h-4" fill="#d1d1d1" />
  </>],
  domicilio: ["#faece7", "#712b13", <>
    <path d="M18 26h28l3 24H15z" fill="#f0997b" />
    <path d="M25 30v-6a7 7 0 0114 0v6" />
    <path d="M24 40h16" stroke="#fff" strokeWidth="3" />
  </>],
  cafe: ["#faeeda", "#633806", <>
    <ellipse cx="30" cy="48" rx="18" ry="3" fill="#ef9f27" stroke="none" />
    <path d="M43 30h4a5 5 0 010 11h-5" />
    <path d="M17 27h27v9q0 11-10 11h-7q-10 0-10-11z" fill="#fff" />
    <ellipse cx="30.500" cy="27" rx="13.500" ry="3" fill="#633806" />
    <path d="M25 21q-3-3 0-6t0-5M35 21q-3-3 0-6t0-5" />
  </>],
  mercado: ["#eaf3de", "#27500a", <>
    <path d="M22 28q-2-9 5-9 5 0 5 9z" fill="#e24b4a" />
    <path d="M32 28q0-12 8-12 6 0 5 12z" fill="#97c459" />
    <path d="M10 18h6l6 24h24l5-16H18" fill="none" />
    <path d="M18 27h33l-5 15H22z" fill="#fff" />
    <path d="M29 28l1 13M39 28l-1 13M20 34h28" />
    <circle cx="25" cy="48" r="3" fill="#639922" /><circle cx="43" cy="48" r="3" fill="#639922" />
  </>],
  hogar: ["#e1f5ee", "#085041", <>
    <path d="M14 28h24v20H14z" fill="#fff" />
    <path d="M10 29l16-14 16 14z" fill="#1d9e75" />
    <path d="M19 36h7v12h-7z" fill="#5dcaa5" />
    <path d="M36 39q0-9 7.500-9t7.500 9" />
    <path d="M32 39h23l-3 12H35z" fill="#ef9f27" />
    <path d="M39 43l1 4M43.500 43v4M48 43l-1 4" />
  </>],
  vivienda: ["#e1f5ee", "#085041", <>
    <path d="M17 29h30v21H17z" fill="#fff" />
    <path d="M12 30l20-17 20 17z" fill="#1d9e75" />
    <path d="M28 38h8v12h-8z" fill="#ef9f27" />
    <path d="M20.500 34h5v5h-5zM38.500 34h5v5h-5z" fill="#b5d4f4" />
  </>],
  servicios: ["#faeeda", "#633806", <>
    <path d="M32 12a14 14 0 00-8 25q2 2 2 5h12q0-3 2-5a14 14 0 00-8-25z" fill="#fac775" />
    <path d="M26 46h12M28 50h8" />
    <path d="M33 20l-5 8h7l-4 8" />
  </>],
  telefono: ["#e6f1fb", "#042c53", <>
    <rect x="21" y="12" width="22" height="40" rx="4" fill="#378add" />
    <rect x="24" y="17" width="16" height="27" rx="1" fill="#fff" stroke="none" />
    <path d="M30 48h4" stroke="#fff" />
    <path d="M27 30q5-5 10 0M29.500 33.500q2.500-2.500 5 0" />
  </>],
  bus: ["#e6f1fb", "#042c53", <>
    <rect x="14" y="17" width="36" height="28" rx="5" fill="#378add" />
    <path d="M18 22h28v11H18z" fill="#fff" />
    <path d="M32 22v11" />
    <circle cx="22" cy="46" r="4" fill="#fff" /><circle cx="42" cy="46" r="4" fill="#fff" />
    <path d="M18 38h4M42 38h4" stroke="#fac775" strokeWidth="3" />
  </>],
  combustible: ["#fcebeb", "#501313", <>
    <path d="M39 30h3q3 0 3 3v10q0 3 3 3t3-3V26l-6-6" />
    <rect x="18" y="14" width="21" height="35" rx="3" fill="#e24b4a" />
    <rect x="22" y="18" width="13" height="9" rx="1.500" fill="#fff" stroke="none" />
    <path d="M28.500 31q5 6 5 8.500a5 5 0 01-10 0q0-2.500 5-8.500z" fill="#fac775" stroke="none" />
    <path d="M14 50h29" />
  </>],
  taxi: ["#faeeda", "#412402", <>
    <path d="M28 17h9v5h-9z" fill="#fff" />
    <path d="M20 33l4-11h17l5 11" fill="#b5d4f4" />
    <path d="M12 33h40v12H12z" fill="#fac775" />
    <path d="M18 39h4M27 39h4M36 39h4" />
    <circle cx="21" cy="46" r="4" fill="#fff" /><circle cx="43" cy="46" r="4" fill="#fff" />
  </>],
  salud: ["#fcebeb", "#501313", <>
    <path d="M25 22v-4q0-3 3-3h8q3 0 3 3v4" />
    <rect x="13" y="22" width="38" height="27" rx="4" fill="#fff" />
    <path d="M29 27h6v6h6v6h-6v6h-6v-6h-6v-6h6z" fill="#e24b4a" />
  </>],
  medicamento: ["#fcebeb", "#501313", <>
    <path d="M15 30h18v20H15z" fill="#fff" />
    <path d="M13 23h22v7H13z" fill="#e24b4a" />
    <path d="M24 35v10M19 40h10" />
    <path d="M40 46l8-14a5 5 0 00-9-5l-7 13" fill="#fac775" />
    <path d="M36 34l8 5" />
  </>],
  educacion: ["#eeedfe", "#26215c", <>
    <path d="M20 31v11q12 8 24 0V31" fill="#afa9ec" />
    <path d="M32 17l23 11-23 11L9 28z" fill="#534ab7" />
    <path d="M51 30v12" />
    <circle cx="51" cy="44" r="2.500" fill="#fac775" />
  </>],
  libros: ["#eeedfe", "#26215c", <>
    <path d="M14 41h34v8H14z" fill="#ef9f27" />
    <path d="M18 32h32v9H18z" fill="#7f77dd" />
    <path d="M14 23h32v9H14z" fill="#5dcaa5" />
    <path d="M20 23v9M24 32v9M20 41v8" />
  </>],
  diversion: ["#fbeaf0", "#72243e", <>
    <path d="M15 31h34l-3 18H18z" fill="#fff" />
    <path d="M19 31h6l1 18h-5zM39 31h6l-2 18h-5z" fill="#d4537e" stroke="none" />
    <path d="M28 49q0-10 4-13 4 3 4 13z" fill="#72243e" />
    <path d="M32 15Q27 25 12 31h40Q37 25 32 15z" fill="#d4537e" />
    <path d="M32 15q-2 9-8 16h16q-6-7-8-16z" fill="#fff" stroke="none" />
    <path d="M32 16V8l8 3-8 3" fill="#ef9f27" />
  </>],
  suscripcion: ["#fbeaf0", "#72243e", <>
    <rect x="12" y="17" width="40" height="26" rx="4" fill="#d4537e" />
    <path d="M28 24v12l10-6z" fill="#fff" />
    <path d="M24 49h16M32 43v6" />
  </>],
  salida: ["#fbeaf0", "#72243e", <>
    <path d="M12 23h40v6a4 4 0 000 8v6H12v-6a4 4 0 000-8z" fill="#ed93b1" />
    <path d="M40 24v18" strokeDasharray="2 4" />
    <path d="M26 27l2 4 4 .6-3 3 .8 4.400-3.800-2-3.800 2 .8-4.400-3-3 4-.6z" fill="#fac775" />
  </>],
  cuidado: ["#eeedfe", "#26215c", <>
    <path d="M18 29h18v20H18z" fill="#afa9ec" />
    <path d="M23 29v-6h8v6M27 23v-6h9" />
    <path d="M18 36h18v7H18z" fill="#fff" />
    <circle cx="45" cy="27" r="4" fill="#fff" /><circle cx="43" cy="39" r="5.500" fill="#fff" />
  </>],
  ropa: ["#e6f1fb", "#042c53", <>
    <path d="M24 15l-12 7 4 10 6-2v19h20V30l6 2 4-10-12-7q-8 8-16 0z" fill="#85b7eb" />
    <path d="M27 36h10" stroke="#fff" strokeWidth="3" />
  </>],
  tarjeta: ["#e6f1fb", "#042c53", <>
    <rect x="11" y="18" width="42" height="28" rx="4" fill="#378add" />
    <path d="M11 24h42v6H11z" fill="#042c53" stroke="none" />
    <path d="M17 39h9" stroke="#fff" strokeWidth="3" />
    <circle cx="42" cy="38" r="4" fill="#f0997b" stroke="none" /><circle cx="46" cy="38" r="4" fill="#fac775" stroke="none" />
  </>],
  impuesto: ["#efefef", "#2c2c2c", <>
    <path d="M18 12h28v39l-5-4-4.500 4-4.500-4-4.500 4-4.500-4-5 4z" fill="#fff" />
    <path d="M26 35l12-13" />
    <circle cx="26.500" cy="23.500" r="2.500" fill="#ef9f27" /><circle cx="37.500" cy="33.500" r="2.500" fill="#ef9f27" />
    <path d="M24 41h16" />
  </>],
  mascota: ["#faece7", "#712b13", <>
    <ellipse cx="18" cy="30" rx="4" ry="5.500" fill="#f0997b" /><ellipse cx="27" cy="21" rx="4" ry="5.500" fill="#f0997b" />
    <ellipse cx="38" cy="21" rx="4" ry="5.500" fill="#f0997b" /><ellipse cx="47" cy="30" rx="4" ry="5.500" fill="#f0997b" />
    <path d="M32.500 30q6 0 10 9 3 8-4 9-3 0-6-1-3 1-6 1-7-1-4-9 4-9 10-9z" fill="#d85a30" />
  </>],
  viaje: ["#e6f1fb", "#042c53", <>
    <path d="M26 20v-5h12v5" />
    <rect x="17" y="20" width="30" height="28" rx="4" fill="#ef9f27" />
    <path d="M24 20v28M40 20v28" />
    <path d="M22 51v1M42 51v1" strokeWidth="4" />
  </>],
  deporte: ["#eaf3de", "#173404", <>
    <path d="M22 32h20" strokeWidth="4" />
    <rect x="17" y="20" width="7" height="24" rx="2" fill="#639922" /><rect x="40" y="20" width="7" height="24" rx="2" fill="#639922" />
    <rect x="11" y="25" width="6" height="14" rx="2" fill="#c0dd97" /><rect x="47" y="25" width="6" height="14" rx="2" fill="#c0dd97" />
  </>],
  ahorro: ["#fbeaf0", "#72243e", <>
    <path d="M22 43v7h5v-5h10v5h5v-7" fill="#ed93b1" />
    <ellipse cx="32" cy="34" rx="17" ry="13" fill="#ed93b1" />
    <path d="M40 23l7-5v9" fill="#ed93b1" />
    <path d="M48 31h5v7h-5" fill="#f4c0d1" />
    <circle cx="42" cy="31" r="1" fill="#72243e" />
    <path d="M25 26h9" strokeWidth="3" />
    <circle cx="29.500" cy="15" r="5" fill="#fac775" stroke="#633806" />
  </>],
  salario: ["#e6f1fb", "#042c53", <>
    <path d="M25 23v-4q0-3 3-3h8q3 0 3 3v4" />
    <rect x="13" y="23" width="38" height="25" rx="4" fill="#378add" />
    <path d="M13 33q19 8 38 0" />
    <rect x="29" y="33" width="6" height="6" rx="1.500" fill="#fac775" />
    <circle cx="48" cy="46" r="8" fill="#fac775" stroke="#633806" />
    <path d="M50.500 43.500q-4.500-1.500-4.500 1t4.500 1.500-4.500 2.500M48 41.500v9" stroke="#633806" strokeWidth="1.400" />
  </>],
  independiente: ["#e1f5ee", "#04342c", <>
    <rect x="17" y="18" width="30" height="22" rx="3" fill="#0f6e56" />
    <path d="M21 22h22v14H21z" fill="#fff" stroke="none" />
    <path d="M24 32l5-5 4 3 6-5" />
    <path d="M11 41h42l-3 6H14z" fill="#9fe1cb" />
  </>],
  rendimiento: ["#eaf3de", "#173404", <>
    <path d="M15 38h8v11h-8z" fill="#c0dd97" /><path d="M28 31h8v18h-8z" fill="#97c459" />
    <path d="M41 24h8v25h-8z" fill="#639922" />
    <path d="M14 28l12-9 7 4 13-10M39 12h8v8" />
  </>],
  regalo: ["#fcebeb", "#501313", <>
    <path d="M17 31h30v19H17z" fill="#e24b4a" />
    <path d="M14 23h36v8H14z" fill="#f09595" />
    <path d="M29 23h6v27h-6z" fill="#fac775" />
    <path d="M32 23q-12 0-10-7 3-5 10 7 7-12 10-7 2 7-10 7z" fill="#fac775" />
  </>],
  reembolso: ["#faeeda", "#633806", <>
    <circle cx="34" cy="34" r="13" fill="#fac775" />
    <path d="M38 30q-8-2.500-8 1.500t8 2.500-8 4.500M34 26v16" />
    <path d="M14 34a20 20 0 0128-18M14 34l-4-6M14 34l6-4" />
  </>],
  ingreso: ["#eaf3de", "#173404", <>
    <path d="M10 24h44v24H10z" fill="#97c459" />
    <circle cx="32" cy="36" r="7" fill="#fff" />
    <path d="M16 30v.1M48 42v.1" strokeWidth="3" />
    <path d="M32 8v11M27 15l5 5 5-5" />
  </>],
  gasto: ["#efefef", "#2c2c2c", <>
    <path d="M15 26h34l-2 24H17z" fill="#b3b3b3" />
    <path d="M24 31v-8a8 8 0 0116 0v8" />
    <path d="M25 40h14" stroke="#fff" strokeWidth="3" />
  </>],
  transferencia: ["#eeedfe", "#26215c", <>
    <circle cx="20" cy="41" r="9" fill="#fac775" /><circle cx="44" cy="23" r="9" fill="#afa9ec" />
    <path d="M14 26q3-11 15-11M25 11l4 4-4 4M50 38q-3 11-15 11M39 53l-4-4 4-4" />
  </>],
  ajuste: ["#efefef", "#2c2c2c", <>
    <path d="M32 16v32M22 49h20M14 22h36" />
    <path d="M14 22l-5 13h10zM50 22l-5 13h10z" fill="#ef9f27" />
    <circle cx="32" cy="17" r="3" fill="#fff" />
  </>],
};

export function ImagenCategoria({ nombre }: { nombre: NombreImagen }) {
  const [fondo, borde, formas] = DIBUJOS[nombre];
  return (
    <svg className="imagen-categoria" viewBox="0 0 64 64" width="44" height="44" aria-hidden="true">
      <circle cx="32" cy="32" r="32" fill={fondo} />
      <g fill="none" stroke={borde} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{formas}</g>
    </svg>
  );
}
