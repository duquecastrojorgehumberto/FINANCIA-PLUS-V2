// Ventana para crear una cuenta sin salir de «Registrar movimiento»: lo que ya se escribió
// en ese formulario no se pierde, y la cuenta nueva queda elegida.
import { useEffect, useRef } from "react";

import type { Cuenta } from "../api/tipos";
import { FormularioCuenta } from "./FormularioCuenta";

interface Propiedades {
  ayudaSaldo: string;
  alCrear: (cuenta: Cuenta) => void;
  alCerrar: () => void;
}

export function VentanaCuentaNueva({ ayudaSaldo, alCrear, alCerrar }: Propiedades) {
  const dialogo = useRef<HTMLDialogElement>(null);

  useEffect(() => dialogo.current?.showModal(), []);

  return (
    <dialog ref={dialogo} className="ventana" aria-label="Nueva cuenta" onClose={alCerrar}>
      <FormularioCuenta cuenta={null} ayudaSaldo={ayudaSaldo} alGuardar={alCrear} alCancelar={alCerrar} />
    </dialog>
  );
}
