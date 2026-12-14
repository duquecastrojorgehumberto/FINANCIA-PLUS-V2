// Campo para escribir dinero. Se reutiliza en cuentas, movimientos, bolsillos...
//
// Es un campo de TEXTO (no type="number"): así el valor nunca pasa por un número
// de JavaScript y no se pierden centavos. Debajo muestra cómo quedó el monto
// ("$ 1.032.700,50") para que el usuario detecte un cero de más o de menos.
import type { Explicacion } from "../util/explicaciones";
import { dineroParaEnviar, esDineroValido, formatearDinero } from "../util/formato";
import { Ayuda } from "./Ayuda";

interface Propiedades {
  etiqueta: string;
  valor: string;
  alCambiar: (valor: string) => void;
  deshabilitado?: boolean;
  ayuda?: string;
  /** Acepta un "-" al inicio (por ejemplo, el saldo real de una cuenta en negativo). */
  permitirNegativo?: boolean;
  /** Bombillo 💡 junto a la etiqueta, con la explicación del campo. */
  explicacion?: Explicacion;
}

export function CampoDinero({ etiqueta, valor, alCambiar, deshabilitado = false, ayuda, permitirNegativo = false, explicacion }: Propiedades) {
  const vistaPrevia = esDineroValido(valor, permitirNegativo) ? formatearDinero(dineroParaEnviar(valor)) : null;
  return (
    <label>
      <span>{etiqueta}{explicacion && <Ayuda explicacion={explicacion} />}</span>
      <input type="text" aria-label={etiqueta} inputMode={permitirNegativo ? "text" : "decimal"} value={valor} onChange={(e) => alCambiar(e.target.value)}
             disabled={deshabilitado} placeholder="0" required />
      <span className="ayuda">
        {vistaPrevia ?? "Solo números, sin puntos de miles. Centavos con coma: 150000,50"}
        {ayuda && <> · {ayuda}</>}
      </span>
    </label>
  );
}
