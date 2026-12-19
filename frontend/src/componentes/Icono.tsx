// v2 (diseño móvil): íconos de línea sencillos, dibujados en SVG (sin librerías).
// Toman el color del texto que los rodea (currentColor). Son decorativos: el nombre
// de cada botón va siempre escrito al lado o en aria-label.
const TRAZOS = {
  inicio: "M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-6h4v6",
  lista: "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01",
  mas: "M12 5v14M5 12h14",
  bolsillo: "M4 7h14a2 2 0 012 2v9a2 2 0 01-2 2H6a2 2 0 01-2-2V7zm0 0a2 2 0 012-2h10v2M16 13.5h.01",
  menu: "M4 6h16M4 12h16M4 18h16",
  sale: "M12 19V5M6 11l6-6 6 6",
  entra: "M12 5v14M6 13l6 6 6-6",
  transferir: "M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4",
  persona: "M12 12a4 4 0 100-8 4 4 0 000 8zM5 20c.6-3.5 3.400-5 7-5s6.400 1.500 7 5",
  cerrar: "M6 6l12 12M18 6L6 18",
} as const;

export type NombreIcono = keyof typeof TRAZOS;

export function Icono({ nombre }: { nombre: NombreIcono }) {
  return (
    <svg className="icono" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor"
         strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={TRAZOS[nombre]} />
    </svg>
  );
}
