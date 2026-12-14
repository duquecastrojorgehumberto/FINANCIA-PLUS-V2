// Botón de ayuda 💡 (v2, rediseño): al tocarlo muestra una explicación corta de algo
// (una porción del plan, un plan, una cifra del Inicio...). Los textos están en
// util/explicaciones.ts.
//
// El letrero se cierra de varias formas, para que sea fácil quitarlo:
//   * tocando el mismo letrero (en cualquier parte, también en «Entendido»);
//   * tocando en cualquier otro lugar de la página (fuera del letrero);
//   * tocando otra vez el bombillo, o con la tecla Escape.
// Un enlace dentro del letrero («Cuentas →») sí funciona: lleva a la pantalla.
import { useEffect, useRef, useState, type MouseEvent } from "react";

import type { Explicacion } from "../util/explicaciones";
import { TextoConEnlaces } from "./TextoConEnlaces";

export function Ayuda({ explicacion }: { explicacion: Explicacion }) {
  const [abierta, setAbierta] = useState(false);
  const contenedor = useRef<HTMLSpanElement>(null);
  const { titulo, texto, ejemplos } = explicacion;

  // Mientras está abierta, escucha los toques en el resto de la página y la tecla Escape.
  useEffect(() => {
    if (!abierta) return;
    function alTocarFuera(e: PointerEvent) {
      if (!contenedor.current?.contains(e.target as Node)) setAbierta(false);
    }
    function alPresionarTecla(e: KeyboardEvent) {
      if (e.key === "Escape") setAbierta(false);
    }
    document.addEventListener("pointerdown", alTocarFuera);
    document.addEventListener("keydown", alPresionarTecla);
    return () => {
      document.removeEventListener("pointerdown", alTocarFuera);
      document.removeEventListener("keydown", alPresionarTecla);
    };
  }, [abierta]);

  function alTocarLetrero(e: MouseEvent) {
    // Si el bombillo está dentro de una etiqueta de un campo, el toque no debe abrir ese campo.
    // Pero un enlace dentro del letrero sí debe llevar a su pantalla.
    if (!(e.target as HTMLElement).closest("a")) e.preventDefault();
    setAbierta(false);
  }

  return (
    <span className="ayuda-contenedor" ref={contenedor}>
      <button type="button" className="boton-ayuda" aria-expanded={abierta}
              aria-label={`¿Qué es «${titulo}»?`} title={`¿Qué es «${titulo}»?`}
              onClick={() => setAbierta(!abierta)}>
        💡
      </button>
      {abierta && (
        <span className="globo-ayuda" role="note" onClick={alTocarLetrero}>
          <strong>{titulo}</strong>
          <span><TextoConEnlaces texto={texto} /></span>
          {ejemplos && ejemplos.length > 0 && <span className="ejemplos">Por ejemplo: {ejemplos.join(", ")}.</span>}
          <button type="button" className="boton-enlace">Entendido</button>
        </span>
      )}
    </span>
  );
}
