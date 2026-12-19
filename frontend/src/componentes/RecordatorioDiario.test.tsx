// @vitest-environment jsdom
// Pruebas del recordatorio diario (v2): npm test
import { LocalNotifications } from "@capacitor/local-notifications";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RecordatorioDiario } from "./RecordatorioDiario";

vi.mock("@capacitor/local-notifications", () => ({
  LocalNotifications: {
    getPending: vi.fn(), checkPermissions: vi.fn(), requestPermissions: vi.fn(),
    schedule: vi.fn(async () => ({ notifications: [] })), cancel: vi.fn(async () => undefined),
  },
}));
const movil = vi.mocked(LocalNotifications);

beforeEach(() => {
  vi.clearAllMocks();
  movil.getPending.mockResolvedValue({ notifications: [] });
  movil.checkPermissions.mockResolvedValue({ display: "granted" });
  movil.requestPermissions.mockResolvedValue({ display: "granted" });
});
afterEach(cleanup);

async function abrir() {
  render(<RecordatorioDiario />);
  const casilla = screen.getByLabelText<HTMLInputElement>("Recordarme cada día");
  await waitFor(() => expect(casilla.disabled).toBe(false));
  return casilla;
}

describe("RecordatorioDiario", () => {
  it("empieza apagado y, al activarlo, programa las 8 p. m. sin pedir la hora exacta", async () => {
    const casilla = await abrir();
    expect(casilla.checked).toBe(false);
    fireEvent.click(casilla);
    await waitFor(() => expect(casilla.checked).toBe(true));
    const aviso = movil.schedule.mock.calls[0][0].notifications[0];
    expect(aviso.schedule?.on).toEqual({ hour: 20, minute: 0 });
    expect(aviso.isExactNotification).toBe(false);
  });

  it("sin permiso no programa nada y explica cómo darlo", async () => {
    movil.requestPermissions.mockResolvedValue({ display: "denied" });
    const casilla = await abrir();
    fireEvent.click(casilla);
    expect((await screen.findByRole("alert")).textContent).toContain("Notificaciones");
    expect(casilla.checked).toBe(false);
    expect(movil.schedule).not.toHaveBeenCalled();
  });

  it("muestra la hora programada; cambiarla la reprograma y desmarcar la cancela", async () => {
    movil.getPending.mockResolvedValue({ notifications: [{ id: 1, title: "", body: "", extra: { hora: "19:30" } }] });
    const casilla = await abrir();
    const hora = screen.getByLabelText<HTMLInputElement>(/Hora/);
    expect([casilla.checked, hora.value]).toEqual([true, "19:30"]);

    fireEvent.change(hora, { target: { value: "07:05" } });
    await waitFor(() => expect(casilla.disabled).toBe(false));
    expect(movil.schedule.mock.calls[0][0].notifications[0].schedule?.on).toEqual({ hour: 7, minute: 5 });

    fireEvent.click(casilla);
    await waitFor(() => expect(casilla.checked).toBe(false));
    expect(movil.cancel).toHaveBeenCalledWith({ notifications: [{ id: 1 }] });
  });
});
