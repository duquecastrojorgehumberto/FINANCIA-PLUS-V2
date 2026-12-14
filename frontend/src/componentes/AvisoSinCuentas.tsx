// Mensaje guía (v2, rediseño fase 2): aparece en lugar de un formulario que necesita
// cuentas cuando el usuario todavía no tiene las suficientes. Explica qué falta y
// lleva a crearlas, en vez de mostrar una lista de cuentas vacía.
import { Link } from "react-router";

interface Propiedades {
  minimo?: number;          // cuántas cuentas activas hacen falta (una transferencia necesita 2)
  alCancelar?: () => void;   // sin él no hay botón «Cerrar» (el formulario de Movimientos siempre está abierto)
}

export function AvisoSinCuentas({ minimo = 1, alCancelar }: Propiedades) {
  return (
    <div className="tarjeta aviso-guia" role="status">
      <h2>{minimo === 1 ? "Primero cree una cuenta" : "Necesita al menos dos cuentas"}</h2>
      <p>
        {minimo === 1
          ? "Cada ingreso o gasto sale de una cuenta o llega a una (su billetera, el banco, Nequi...). Cree la primera y vuelva aquí."
          : "Una transferencia pasa dinero de una de sus cuentas a otra. Cree la cuenta que le falta y vuelva aquí."}
      </p>
      <div className="acciones">
        <Link to="/bienvenida" className="boton enlace-boton">Crear mis cuentas</Link>
        {alCancelar && <button type="button" className="boton-secundario" onClick={alCancelar}>Cerrar</button>}
      </div>
    </div>
  );
}
