// v2 (diseño móvil, fase 2): el valor escrito en grande, solo en el celular.
// Muestra los puntos de miles mientras se escribe ("$ 85.000"), pero guarda el texto sin
// puntos ("85000"), igual que CampoDinero: las pantallas lo envían de la misma forma.
import { conPuntosDeMiles, limpiarMonto } from "../util/formato";

interface Propiedades {
  pregunta: string;
  valor: string;
  alCambiar: (valor: string) => void;
}

export function MontoGrande({ pregunta, valor, alCambiar }: Propiedades) {
  return (
    <label className="monto-grande">
      {pregunta}
      <span className="monto-grande-fila">
        <span aria-hidden="true">$</span>
        <input type="text" aria-label="Monto" inputMode="decimal" autoComplete="off" placeholder="0" required
               value={conPuntosDeMiles(valor)} onChange={(e) => alCambiar(limpiarMonto(e.target.value))} />
      </span>
    </label>
  );
}
