// v2 (D-42): «¿Olvidó su contraseña?». Pide el correo y envía un enlace.
// El mensaje es el mismo exista o no el correo: así nadie averigua quién usa la aplicación.
import { useState, type FormEvent } from "react";
import { Link } from "react-router";

import { ErrorApi } from "../api/cliente";
import { pedirEnlaceClave } from "../api/sesion";

export function OlvideClave() {
  const [correo, setCorreo] = useState("");
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    setError(null);
    setEnviando(true);
    try {
      setMensaje(await pedirEnlaceClave(correo));
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : "Ocurrió un error inesperado.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="pagina-acceso">
      <form className="tarjeta formulario" onSubmit={enviar}>
        <h1>¿Olvidó su contraseña?</h1>
        {mensaje === null ? (
          <>
            <p className="subtitulo">
              Escriba el correo con el que se registró. Le enviaremos un enlace para poner una contraseña nueva.
            </p>
            <label>
              Correo
              <input type="email" value={correo} onChange={(e) => setCorreo(e.target.value)}
                     autoComplete="email" required />
            </label>
            {error && <p className="mensaje-error" role="alert">{error}</p>}
            <button type="submit" disabled={enviando}>{enviando ? "Enviando…" : "Enviarme el enlace"}</button>
          </>
        ) : (
          <p className="mensaje-exito" role="status">{mensaje} El enlace vence en 1 hora.</p>
        )}
        <p className="pie-formulario"><Link to="/iniciar-sesion">Volver a iniciar sesión</Link></p>
      </form>
    </div>
  );
}
