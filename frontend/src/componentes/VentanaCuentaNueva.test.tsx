// @vitest-environment jsdom
// Pruebas de crear una cuenta desde «Registrar movimiento»: npm test
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { crearCuenta } from "../api/cuentas";
import type { Cuenta } from "../api/tipos";
import { VentanaCuentaNueva } from "./VentanaCuentaNueva";

vi.mock("../api/cuentas", () => ({ crearCuenta: vi.fn(), editarCuenta: vi.fn() }));
afterEach(cleanup);
// jsdom no sabe abrir ventanas <dialog>: aquí basta con marcarla abierta.
beforeEach(() => { HTMLDialogElement.prototype.showModal = function () { this.open = true; }; });

describe("VentanaCuentaNueva", () => {
  it("crea la cuenta y la entrega para dejarla elegida", async () => {
    const nueva = { id_cuenta: 9, nombre: "Nequi" } as Cuenta;
    vi.mocked(crearCuenta).mockResolvedValue(nueva);
    const alCrear = vi.fn();
    render(<VentanaCuentaNueva ayudaSaldo="lo que tenía antes de este ingreso" alCrear={alCrear} alCerrar={vi.fn()} />);

    expect(screen.getByText(/lo que tenía antes de este ingreso/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: "Nequi" } });
    fireEvent.click(screen.getByText("Guardar"));

    await waitFor(() => expect(alCrear).toHaveBeenCalledWith(nueva));
    expect(crearCuenta).toHaveBeenCalledWith({ nombre: "Nequi", tipo: "AHORROS", saldo_inicial: "0" });
  });
});
