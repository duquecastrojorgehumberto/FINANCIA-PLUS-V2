// @vitest-environment jsdom
// v2 (D-43): el cliente en la web (sin VITE_API_URL) no cambia; en modo app envía el token.
import { afterEach, describe, expect, it, vi } from "vitest";

function respuesta(estado: number, datos: unknown) {
  return Promise.resolve(new Response(JSON.stringify(datos), { status: estado }));
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
  localStorage.clear();
});

describe("cliente de la API", () => {
  it("en la web usa /api, la cookie y no envía token", async () => {
    const fetchFalso = vi.fn(() => respuesta(200, { ok: true }));
    vi.stubGlobal("fetch", fetchFalso);
    const { api, MODO_APP } = await import("./cliente");
    await api.get("/cuentas");
    expect(MODO_APP).toBe(false);
    const [url, opciones] = fetchFalso.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/cuentas");
    expect(opciones.credentials).toBe("same-origin");
    expect(opciones.headers).not.toHaveProperty("Authorization");
  });

  it("en modo app guarda el token, lo envía y lo borra al recibir 401", async () => {
    vi.stubEnv("VITE_API_URL", "https://api.ejemplo/");
    const fetchFalso = vi.fn()
      .mockImplementationOnce(() => respuesta(200, { usuario: { id_usuario: 1, nombre: "Ana", correo: "a@b.co" }, token: "abc" }))
      .mockImplementationOnce(() => respuesta(200, []))
      .mockImplementationOnce(() => respuesta(401, { error: "Debe iniciar sesión." }));
    vi.stubGlobal("fetch", fetchFalso);
    const { iniciarSesion } = await import("./sesion");
    const { api } = await import("./cliente");

    await iniciarSesion("a@b.co", "clave-segura");
    await api.get("/cuentas");
    const [url, opciones] = fetchFalso.mock.calls[1] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.ejemplo/api/cuentas");
    expect(opciones.credentials).toBe("omit");
    expect(opciones.headers).toMatchObject({ Authorization: "Bearer abc", "X-Cliente": "app" });

    await expect(api.get("/cuentas")).rejects.toThrow("Debe iniciar sesión.");
    expect(localStorage.getItem("financia.token")).toBeNull();
  });
});
