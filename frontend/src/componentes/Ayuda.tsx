// Botón de ayuda 💡 (v2, rediseño): al tocarlo muestra una explicación corta de algo
// (una porción del plan, un plan, una cifra del Inicio...). Se cierra con «Entendido»
// o tocando otra vez el bombillo. Los textos están en util/explicaciones.ts.
import { useState } from "react";

import type { Explicacion } from "../util/explicaciones";
import { TextoConEnlaces } from "./TextoConEnlaces";

export function Ayuda({ explicacion }: { explicacion: Explicacion }) {
  const [abierta, setAbierta] = useState(false);
  const { titulo, texto, ejemplos } = explicacion;

  return (
    <span className="ayuda-contenedor">
      <button type="button" className="boton-ayuda" aria-expanded={abierta}
              aria-label={`¿Qué es «${titulo}»?`} title={`¿Qué es «${titulo}»?`}
              onClick={() => setAbierta(!abierta)}>
        💡
      </button>
      {abierta && (
        <span className="globo-ayuda" role="note">
          <strong>{titulo}</strong>
          <span><TextoConEnlaces texto={texto} /></span>
          {ejemplos && ejemplos.length > 0 && <span className="ejemplos">Por ejemplo: {ejemplos.join(", ")}.</span>}
          <button type="button" className="boton-enlace" onClick={() => setAbierta(false)}>Entendido</button>
        </span>
      )}
    </span>
  );
}
