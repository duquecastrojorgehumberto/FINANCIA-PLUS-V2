// v2 (D-41): «Mi cuenta». Muestra los datos del usuario y deja borrar la cuenta.
//
// Borrar la cuenta borra TODO, para siempre: lo pide Google Play. Por eso:
//   1. Primero hay que abrir la zona de peligro con un botón.
//   2. Se explica qué se va a borrar.
//   3. Hay que escribir la contraseña otra vez (la revisa el servidor).
// Al terminar, la sesión se cierra y se vuelve a «Iniciar sesión».
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";

import { ErrorApi, MODO_APP } from "../api/cliente";
import { RecordatorioDiario } from "../componentes/RecordatorioDiario";
import { useSesion } from "../sesion/ContextoSesion";
import { apagarRecordatorio } from "../util/recordatorio";

export function MiCuenta() {
  const { usuario, borrarCuenta } = useSesion();
  const navegar = useNavigate();
  const [abierta, setAbierta] = useState(false);
  const [clave, setClave] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [borrando, setBorrando] = useState(false);

  async function borrar(evento: FormEvent) {
    evento.preventDefault();
    setError(null);
    setBorrando(true);
    try {
      await borrarCuenta(clave);
      if (MODO_APP) await apagarRecordatorio().catch(() => undefined);   // sin cuenta, no tiene sentido avisar
      navegar("/iniciar-sesion", { replace: true });
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : "Ocurrió un error inesperado.");
      setBorrando(false);
    }
  }

  return (
    <section>
      <h1>Mi cuenta</h1>

      <div className="tarjeta datos-cuenta">
        <p><span className="ayuda">Nombre</span><strong>{usuario?.nombre}</strong></p>
        <p><span className="ayuda">Correo</span><strong>{usuario?.correo}</strong></p>
        <p className="ayuda">
          Sus datos solo los ve usted. Lea la <Link to="/privacidad">política de privacidad</Link>.
        </p>
      </div>

      {MODO_APP && <RecordatorioDiario />}

      <div className="tarjeta zona-peligro">
        <h2>Borrar mi cuenta</h2>
        {!abierta ? (
          <>
            <p>Borra su cuenta y todos sus datos de FINANCIA+. No se puede deshacer.</p>
            <button type="button" className="boton-secundario boton-peligro-borde" onClick={() => setAbierta(true)}>
              Quiero borrar mi cuenta
            </button>
          </>
        ) : (
          <form onSubmit={borrar}>
            <p>Se borrará <strong>para siempre</strong>:</p>
            <ul>
              <li>Sus cuentas y todos sus movimientos, transferencias y ajustes.</li>
              <li>Sus categorías, bolsillos y planes.</li>
              <li>Su usuario: ya no podrá entrar con este correo.</li>
            </ul>
            <p>No queda ninguna copia. Si quiere volver, tendrá que crear una cuenta nueva desde cero.</p>
            <label>
              Escriba su contraseña para confirmar
              <input type="password" value={clave} onChange={(e) => setClave(e.target.value)}
                     autoComplete="current-password" required />
            </label>
            {error && <p className="mensaje-error" role="alert">{error}</p>}
            <div className="acciones">
              <button type="submit" className="boton-peligro" disabled={borrando || clave === ""}>
                {borrando ? "Borrando…" : "Borrar mi cuenta para siempre"}
              </button>
              <button type="button" className="boton-secundario" disabled={borrando}
                      onClick={() => { setAbierta(false); setClave(""); setError(null); }}>
                Cancelar
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
