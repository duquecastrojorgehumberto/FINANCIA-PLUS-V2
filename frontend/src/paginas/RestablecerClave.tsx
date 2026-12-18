// v2 (D-42): se abre desde el enlace del correo: /restablecer-clave?token=...
// Pide la contraseña nueva dos veces. El servidor revisa que el enlace sirva
// (una sola vez, 1 hora). Después lleva a iniciar sesión.
import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";

import { ErrorApi } from "../api/cliente";
import { restablecerClave } from "../api/sesion";

export function RestablecerClave() {
  const [parametros] = useSearchParams();
  const token = parametros.get("token") ?? "";
  const navegar = useNavigate();
  const [clave, setClave] = useState("");
  const [repetida, setRepetida] = useState("");
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    setError(null);
    if (clave !== repetida) {
      setError("Las dos contraseñas no son iguales.");
      return;
    }
    setEnviando(true);
    try {
      setMensaje(await restablecerClave(token, clave));
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : "Ocurrió un error inesperado.");
    } finally {
      setEnviando(false);
    }
  }

  if (token === "") {
    return (
      <div className="pagina-acceso">
        <div className="tarjeta formulario">
          <h1>Enlace incompleto</h1>
          <p>Abra el enlace tal como llegó en el correo, o pida uno nuevo.</p>
          <p className="pie-formulario"><Link to="/olvide-clave">Pedir un enlace nuevo</Link></p>
        </div>
      </div>
    );
  }

  return (
    <div className="pagina-acceso">
      <form className="tarjeta formulario" onSubmit={enviar}>
        <h1>Contraseña nueva</h1>
        {mensaje === null ? (
          <>
            <p className="subtitulo">Escriba su contraseña nueva, de al menos 8 caracteres.</p>
            <label>
              Contraseña nueva
              <input type="password" value={clave} onChange={(e) => setClave(e.target.value)}
                     autoComplete="new-password" minLength={8} required />
            </label>
            <label>
              Repítala
              <input type="password" value={repetida} onChange={(e) => setRepetida(e.target.value)}
                     autoComplete="new-password" minLength={8} required />
            </label>
            {error && <p className="mensaje-error" role="alert">{error}</p>}
            <button type="submit" disabled={enviando}>{enviando ? "Guardando…" : "Guardar contraseña"}</button>
            <p className="pie-formulario"><Link to="/olvide-clave">Pedir un enlace nuevo</Link></p>
          </>
        ) : (
          <>
            <p className="mensaje-exito" role="status">{mensaje}</p>
            <button type="button" onClick={() => navegar("/iniciar-sesion", { replace: true })}>
              Iniciar sesión
            </button>
          </>
        )}
      </form>
    </div>
  );
}
