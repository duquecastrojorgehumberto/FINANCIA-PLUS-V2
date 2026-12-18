// Llamadas a la API de sesión (app/rutas/autenticacion.py).
import { api, guardarToken } from "./cliente";
import type { RespuestaUsuario, Usuario } from "./tipos";

export async function consultarSesion(): Promise<Usuario> {
  return (await api.get<RespuestaUsuario>("/sesion")).usuario;
}

export async function iniciarSesion(correo: string, clave: string): Promise<Usuario> {
  const respuesta = await api.post<RespuestaUsuario>("/sesion", { correo, clave });
  guardarToken(respuesta.token);   // solo en la app (D-43)
  return respuesta.usuario;
}

/** El registro deja la sesión iniciada (P-9). */
export async function registrar(nombre: string, correo: string, clave: string): Promise<Usuario> {
  const respuesta = await api.post<RespuestaUsuario>("/registro", { nombre, correo, clave });
  guardarToken(respuesta.token);   // solo en la app (D-43)
  return respuesta.usuario;
}

export async function cerrarSesion(): Promise<void> {
  try {
    await api.delete("/sesion");   // en la app, el servidor revoca el token
  } finally {
    guardarToken(null);
  }
}

/** v2 (D-41): borra la cuenta y todos sus datos. Pide la contraseña otra vez. */
export async function borrarCuenta(clave: string): Promise<void> {
  await api.post("/cuenta/borrar", { clave });
  guardarToken(null);
}

/** v2 (D-42): pide el enlace para cambiar la contraseña. Responde lo mismo exista o no el correo. */
export async function pedirEnlaceClave(correo: string): Promise<string> {
  return (await api.post<{ mensaje: string }>("/clave/olvido", { correo })).mensaje;
}

/** v2 (D-42): cambia la contraseña con el código del enlace. */
export async function restablecerClave(token: string, clave: string): Promise<string> {
  return (await api.post<{ mensaje: string }>("/clave/restablecer", { token, clave })).mensaje;
}
