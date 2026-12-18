// Cliente de la API de FINANCIA+: TODAS las peticiones de la interfaz pasan por aquí.
//
// Qué resuelve en un solo lugar:
//   * La ruta: "/cuentas" se convierte en "/api/cuentas" (Vite la reenvía a Flask).
//   * La cookie de sesión: credentials "same-origin" la envía en cada petición.
//   * La protección CSRF (ARQUITECTURA.md, sección 6): toda petición que modifica
//     datos va en JSON y con el encabezado X-Requested-With: financia. Sin eso,
//     Flask la rechaza con 403 o 415.
//   * Los errores: si la API responde un error, se lanza un ErrorApi con el
//     mensaje en español que envió el servidor ({"error": "..."}), listo para
//     mostrarlo al usuario.
//
// v2 (D-43) «modo app»: al compilar la app de Android se define VITE_API_URL
// (por ejemplo https://financia-plus-v2.onrender.com). Entonces:
//   * las rutas van a esa dirección, no a /api del mismo sitio;
//   * no se usan cookies: el token que dio el servidor al iniciar sesión se guarda
//     en el teléfono y se envía en «Authorization: Bearer <token>».
// En la web VITE_API_URL no existe y todo funciona como antes, con la cookie.

/** Dirección de la API en la app de Android; vacía en la web. */
const URL_API = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");
export const MODO_APP = URL_API !== "";

const CLAVE_TOKEN = "financia.token";

/** Guarda (o borra, con null) el token de la app. En la web no hace nada. */
export function guardarToken(token: string | null | undefined): void {
  if (!MODO_APP) return;
  if (token) localStorage.setItem(CLAVE_TOKEN, token);
  else localStorage.removeItem(CLAVE_TOKEN);
}

/** Un error que respondió la API. "estado" es el código HTTP (400, 401, 404...). */
export class ErrorApi extends Error {
  readonly estado: number;

  constructor(estado: number, mensaje: string) {
    super(mensaje);
    this.name = "ErrorApi";
    this.estado = estado;
  }
}

type Metodo = "GET" | "POST" | "PUT" | "DELETE";

async function pedir<T>(metodo: Metodo, ruta: string, cuerpo?: unknown): Promise<T> {
  const encabezados: Record<string, string> = {};
  const opciones: RequestInit = { method: metodo, credentials: MODO_APP ? "omit" : "same-origin" };
  if (metodo !== "GET") {
    encabezados["Content-Type"] = "application/json";
    encabezados["X-Requested-With"] = "financia";
    opciones.body = JSON.stringify(cuerpo ?? {});
  }
  if (MODO_APP) {
    encabezados["X-Cliente"] = "app";   // el servidor responde con token en vez de cookie
    const token = localStorage.getItem(CLAVE_TOKEN);
    if (token) encabezados["Authorization"] = `Bearer ${token}`;
  }
  opciones.headers = encabezados;

  let respuesta: Response;
  try {
    respuesta = await fetch(`${URL_API}/api${ruta}`, opciones);
  } catch {
    throw new ErrorApi(0, "No hay conexión con el servidor. ¿Está encendida la API?");
  }

  const datos: unknown = await respuesta.json().catch(() => null);
  if (!respuesta.ok) {
    const mensaje =
      typeof datos === "object" && datos !== null && "error" in datos && typeof datos.error === "string"
        ? datos.error
        : "Ocurrió un error inesperado. Intente de nuevo.";
    if (respuesta.status === 401) guardarToken(null);   // el token venció o se revocó
    throw new ErrorApi(respuesta.status, mensaje);
  }
  return datos as T;
}

export const api = {
  get: <T>(ruta: string) => pedir<T>("GET", ruta),
  post: <T>(ruta: string, cuerpo?: unknown) => pedir<T>("POST", ruta, cuerpo),
  put: <T>(ruta: string, cuerpo?: unknown) => pedir<T>("PUT", ruta, cuerpo),
  delete: <T>(ruta: string) => pedir<T>("DELETE", ruta),
};
