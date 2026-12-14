// @vitest-environment jsdom
// Pruebas de la guía de inicio (v2, rediseño fase 2): npm test
//
// La API y la sesión se reemplazan por funciones falsas (vi.mock): aquí se prueba
// solo lo que el usuario ve y hace en los 3 pasos, no la base de datos.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Cuenta } from "../api/tipos";
import { Bienvenida } from "./Bienvenida";

const crearCuenta = vi.fn();

vi.mock("../api/cuentas", () => ({
  listarCuentas: () => Promise.resolve([]),
  crearCuenta: (datos: unknown) => crearCuenta(datos),
}));

vi.mock("../sesion/ContextoSesion", () => ({
  useSesion: () => ({ usuario: { nombre: "Ana" } }),
}));

function cuentaCreada(nombre: string, saldo: string): Cuenta {
  return {
    id_cuenta: 1, nombre, tipo: "BILLETERA_DIGITAL", saldo_inicial: saldo, saldo,
    saldo_negativo: false, activa: true, creado_en: "",
  };
}

afterEach(() => {
  cleanup();
  crearCuenta.mockReset();
});

function mostrar() {
  render(<MemoryRouter><Bienvenida /></MemoryRouter>);
}

describe("Bienvenida", () => {
  it("saluda por el nombre y explica qué se puede hacer", () => {
    mostrar();
    expect(screen.getByRole("heading", { name: /Hola, Ana/ })).toBeTruthy();
    expect(screen.getByText("Paso 1 de 3")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Saltar la guía" }).getAttribute("href")).toBe("/");
  });

  it("no deja seguir sin al menos una cuenta", () => {
    mostrar();
    fireEvent.click(screen.getByRole("button", { name: "Empezar" }));
    fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));
    expect(screen.getByRole("alert").textContent).toContain("al menos una cuenta");
    expect(screen.getByText("Paso 2 de 3")).toBeTruthy();
  });

  it("una sugerencia llena el formulario y la cuenta creada permite terminar", async () => {
    crearCuenta.mockResolvedValue(cuentaCreada("Nequi", "59200.00"));
    mostrar();
    fireEvent.click(screen.getByRole("button", { name: "Empezar" }));
    fireEvent.click(screen.getByRole("button", { name: /^Nequi/ }));
    expect((screen.getByLabelText("Nombre de la cuenta") as HTMLInputElement).value).toBe("Nequi");

    fireEvent.change(screen.getByLabelText(/¿Cuánto tiene hoy\?/), { target: { value: "59200" } });
    fireEvent.click(screen.getByRole("button", { name: "Agregar cuenta" }));

    expect(await screen.findByText("$ 59.200")).toBeTruthy();
    expect(crearCuenta).toHaveBeenCalledWith({ nombre: "Nequi", tipo: "BILLETERA_DIGITAL", saldo_inicial: "59200" });
    expect(screen.queryByRole("button", { name: /^Nequi/ })).toBeNull();   // la sugerencia ya usada se oculta

    fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));
    expect(screen.getByRole("heading", { name: "¡Listo!" })).toBeTruthy();
    expect(screen.getByText(/Ya tiene 1 cuenta\./)).toBeTruthy();
    expect(screen.getByRole("link", { name: /Registrar mi primer ingreso/ }).getAttribute("href"))
      .toBe("/movimientos?nuevo=INGRESO");
  });
});
