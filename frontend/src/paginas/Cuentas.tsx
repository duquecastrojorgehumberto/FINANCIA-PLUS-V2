// Pantalla de cuentas (RF-02, RF-11): ver, crear, editar, archivar y reactivar.
//
// Las reglas las decide la API y esta pantalla muestra su mensaje. Por ejemplo:
//   * Solo se archiva una cuenta con saldo 0 (RN-12, CA-15).
//   * El saldo inicial no cambia si la cuenta ya tiene movimientos (RN-13).
//   * Un saldo negativo se avisa, pero no se bloquea (RN-14).
// Después de cada acción se vuelve a pedir la lista: el saldo siempre lo calcula la API.
import { useEffect, useState } from "react";
import { Link } from "react-router";

import { ErrorApi } from "../api/cliente";
import { archivarCuenta, listarCuentas, reactivarCuenta } from "../api/cuentas";
import type { Cuenta } from "../api/tipos";
import { FormularioCuenta, NOMBRES_TIPO } from "../componentes/FormularioCuenta";
import { formatearDinero } from "../util/formato";

function mensajeDe(e: unknown): string {
  return e instanceof ErrorApi ? e.message : "Ocurrió un error inesperado.";
}

/** Qué muestra el formulario: nada, una cuenta nueva o la edición de una cuenta. */
type Formulario = { modo: "cerrado" } | { modo: "nueva" } | { modo: "editar"; cuenta: Cuenta };

export function Cuentas() {
  const [cuentas, setCuentas] = useState<Cuenta[]>([]);
  const [verArchivadas, setVerArchivadas] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formulario, setFormulario] = useState<Formulario>({ modo: "cerrado" });
  const [ocupada, setOcupada] = useState<number | null>(null);   // cuenta con una acción en curso

  async function cargar() {
    try {
      setCuentas(await listarCuentas(verArchivadas));
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    void cargar();
  }, [verArchivadas]);

  function abrirFormulario(nuevo: Formulario) {
    setError(null);
    setFormulario(nuevo);
  }

  async function cambiarEstado(cuenta: Cuenta) {
    setError(null);
    setOcupada(cuenta.id_cuenta);
    try {
      if (cuenta.activa) await archivarCuenta(cuenta.id_cuenta);
      else await reactivarCuenta(cuenta.id_cuenta);
      await cargar();
    } catch (e) {
      setError(mensajeDe(e));   // por ejemplo: "La cuenta tiene un saldo de ... Para archivarla..."
    } finally {
      setOcupada(null);
    }
  }

  async function alGuardar() {
    setFormulario({ modo: "cerrado" });
    await cargar();
  }

  return (
    <section>
      <div className="titulo-con-acciones">
        <h1>Cuentas</h1>
        {formulario.modo === "cerrado" && (
          <button type="button" onClick={() => abrirFormulario({ modo: "nueva" })}>
            Nueva cuenta
          </button>
        )}
      </div>

      {formulario.modo !== "cerrado" && (
        <FormularioCuenta
          key={formulario.modo === "editar" ? formulario.cuenta.id_cuenta : "nueva"}
          cuenta={formulario.modo === "editar" ? formulario.cuenta : null}
          alGuardar={alGuardar}
          alCancelar={() => setFormulario({ modo: "cerrado" })}
        />
      )}

      <label className="casilla">
        <input type="checkbox" checked={verArchivadas} onChange={(e) => setVerArchivadas(e.target.checked)} />
        Mostrar también las cuentas archivadas
      </label>

      {error && <p className="mensaje-error" role="alert">{error}</p>}

      {cargando ? (
        <p className="cargando">Cargando…</p>
      ) : cuentas.length === 0 ? (
        <p className="vacio">Todavía no tiene cuentas. Cree la primera con "Nueva cuenta".</p>
      ) : (
        <div className="lista-tarjetas">
          {cuentas.map((c) => (
            <TarjetaCuenta
              key={c.id_cuenta}
              cuenta={c}
              ocupada={ocupada === c.id_cuenta}
              alEditar={() => abrirFormulario({ modo: "editar", cuenta: c })}
              alCambiarEstado={() => void cambiarEstado(c)}
            />
          ))}
        </div>
      )}
    </section>
  );
}

interface PropiedadesTarjeta {
  cuenta: Cuenta;
  ocupada: boolean;
  alEditar: () => void;
  alCambiarEstado: () => void;
}

function TarjetaCuenta({ cuenta, ocupada, alEditar, alCambiarEstado }: PropiedadesTarjeta) {
  const clases = ["tarjeta", "cuenta", cuenta.activa ? "" : "archivada"];
  return (
    <article className={clases.join(" ").trim()}>
      <div className="cuenta-cabecera">
        <h3>{cuenta.nombre}</h3>
        <span className="etiqueta">{cuenta.activa ? NOMBRES_TIPO[cuenta.tipo] : "Archivada"}</span>
      </div>
      <span className={cuenta.saldo_negativo ? "cifra-valor negativo" : "cifra-valor"}>
        {formatearDinero(cuenta.saldo)}
      </span>
      {cuenta.saldo_negativo && (
        <div className="aviso" role="status">
          <p>El saldo es negativo. Se permite, pero algo falta: ¿olvidó registrar un ingreso en esta cuenta?</p>
          <ul className="opciones-negativo">
            <li>
              <Link to={`/movimientos?nuevo=INGRESO&cuenta=${cuenta.id_cuenta}`} className="enlace-pantalla">
                Registrar el ingreso que falta →
              </Link>{" "}
              (lo mejor: queda en el historial y se reparte con su plan).
            </li>
            <li>
              <Link to={`/ajustes?cuenta=${cuenta.id_cuenta}`} className="enlace-pantalla">Ajustar al saldo real →</Link>{" "}
              (lo más rápido: escriba lo que ve en su banco y la diferencia queda como un ajuste).
            </li>
          </ul>
        </div>
      )}
      <span className="ayuda">Saldo inicial: {formatearDinero(cuenta.saldo_inicial)}</span>
      <div className="acciones">
        {cuenta.activa && (
          <button type="button" className="boton-secundario" onClick={alEditar} disabled={ocupada}>
            Editar
          </button>
        )}
        {cuenta.activa && (
          <Link to={`/ajustes?cuenta=${cuenta.id_cuenta}`} className="boton-secundario enlace-boton"
                title="Escriba el saldo que ve en su banco y la diferencia queda como un ajuste">
            Ajustar al saldo real
          </Link>
        )}
        <button type="button" className="boton-secundario" onClick={alCambiarEstado} disabled={ocupada}>
          {ocupada ? "Un momento…" : cuenta.activa ? "Archivar" : "Reactivar"}
        </button>
      </div>
    </article>
  );
}
