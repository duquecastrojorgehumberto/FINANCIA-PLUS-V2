// Formulario para crear o editar una cuenta (RF-02). Lo usan dos pantallas: «Cuentas» y,
// en una ventana, «Movimientos» con la opción «Crear nueva cuenta». Las reglas las decide la API.
import { useState, type FormEvent } from "react";

import { ErrorApi } from "../api/cliente";
import { crearCuenta, editarCuenta } from "../api/cuentas";
import type { Cuenta, TipoCuenta } from "../api/tipos";
import { dineroParaCampo, dineroParaEnviar, esDineroValido } from "../util/formato";
import { CampoDinero } from "./CampoDinero";

/** Cómo se muestra cada tipo de cuenta. */
export const NOMBRES_TIPO: Record<TipoCuenta, string> = {
  EFECTIVO: "Efectivo",
  AHORROS: "Ahorros",
  CORRIENTE: "Corriente",
  BILLETERA_DIGITAL: "Billetera digital",
  OTRA: "Otra",
};

function mensajeDe(e: unknown): string {
  return e instanceof ErrorApi ? e.message : "Ocurrió un error inesperado.";
}

interface PropiedadesFormulario {
  cuenta: Cuenta | null;   // null = cuenta nueva
  alGuardar: (guardada: Cuenta) => Promise<void> | void;
  alCancelar: () => void;
  /** Qué decir debajo de «Saldo inicial» en una cuenta nueva. */
  ayudaSaldo?: string;
}

export function FormularioCuenta({ cuenta, alGuardar, alCancelar, ayudaSaldo }: PropiedadesFormulario) {
  const [nombre, setNombre] = useState(cuenta?.nombre ?? "");
  const [tipo, setTipo] = useState<TipoCuenta>(cuenta?.tipo ?? "AHORROS");
  const [saldoInicial, setSaldoInicial] = useState(cuenta ? dineroParaCampo(cuenta.saldo_inicial) : "0");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (!esDineroValido(saldoInicial)) {
      // Ayuda con lo evidente; las demás reglas del saldo (máximo, RN-13) las revisa la API.
      setError("Escriba el saldo inicial solo con números, sin puntos de miles. Por ejemplo: 150000,50");
      return;
    }
    setError(null);
    setEnviando(true);   // evita el doble envío
    const datos = { nombre, tipo, saldo_inicial: dineroParaEnviar(saldoInicial) };
    try {
      await alGuardar(cuenta ? await editarCuenta(cuenta.id_cuenta, datos) : await crearCuenta(datos));
    } catch (e) {
      setError(mensajeDe(e));
      setEnviando(false);
    }
  }

  return (
    <form className="tarjeta formulario-ancho" onSubmit={enviar}>
      <h2>{cuenta ? `Editar "${cuenta.nombre}"` : "Nueva cuenta"}</h2>
      <div className="campos">
        <label>
          Nombre
          <input type="text" value={nombre} onChange={(e) => setNombre(e.target.value)} required />
        </label>
        <label>
          Tipo
          <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoCuenta)}>
            {Object.entries(NOMBRES_TIPO).map(([valor, texto]) => (
              <option key={valor} value={valor}>{texto}</option>
            ))}
          </select>
        </label>
        <CampoDinero etiqueta="Saldo inicial" valor={saldoInicial} alCambiar={setSaldoInicial}
                     ayuda={cuenta ? "solo cambia si la cuenta no tiene movimientos" : ayudaSaldo} />
      </div>
      {error && <p className="mensaje-error" role="alert">{error}</p>}
      <div className="acciones">
        <button type="submit" disabled={enviando}>{enviando ? "Guardando…" : "Guardar"}</button>
        <button type="button" className="boton-secundario" onClick={alCancelar} disabled={enviando}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
