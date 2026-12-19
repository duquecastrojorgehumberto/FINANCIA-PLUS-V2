// v2: sección «Recordatorio diario» de «Mi cuenta». Solo se muestra en la app de Android.
// Los cambios se aplican de una vez, sin botón «Guardar».
import { useEffect, useState } from "react";

import { activarRecordatorio, apagarRecordatorio, HORA_SUGERIDA, leerRecordatorio, tienePermiso } from "../util/recordatorio";

export function RecordatorioDiario() {
  const [activo, setActivo] = useState(false);
  const [hora, setHora] = useState(HORA_SUGERIDA);
  const [sinPermiso, setSinPermiso] = useState(false);
  const [error, setError] = useState(false);
  const [ocupado, setOcupado] = useState(true);   // hasta saber cómo está programado

  /** Hace algo con el recordatorio; si el celular falla, lo dice en vez de quedarse callado. */
  async function hacer(accion: () => Promise<void>) {
    setOcupado(true);
    setError(false);
    try {
      await accion();
    } catch {
      setError(true);
    } finally {
      setOcupado(false);
    }
  }

  useEffect(() => {
    void hacer(async () => {
      const programada = await leerRecordatorio();
      if (programada === null) return;
      setActivo(true);
      setHora(programada);
      setSinPermiso(!(await tienePermiso()));   // pudo quitarlo después en los ajustes del celular
    });
  }, []);

  const programar = (nueva: string) => hacer(async () => {
    const permitido = await activarRecordatorio(nueva);
    setSinPermiso(!permitido);
    setActivo(permitido);
  });

  const apagar = () => hacer(async () => {
    await apagarRecordatorio();
    setActivo(false);
    setSinPermiso(false);
  });

  function cambiarHora(nueva: string) {
    if (nueva === "") return;   // el reloj del celular tiene un botón «Borrar»
    setHora(nueva);
    if (activo) void programar(nueva);
  }

  return (
    <div className="tarjeta recordatorio">
      <h2>Recordatorio diario</h2>
      <p className="ayuda">Su celular le avisa cada día para que no olvide registrar sus gastos e ingresos.</p>
      <label className="casilla">
        <input type="checkbox" checked={activo} disabled={ocupado}
               onChange={(e) => void (e.target.checked ? programar(hora) : apagar())} />
        Recordarme cada día
      </label>
      <label>
        Hora
        <input type="time" value={hora} disabled={ocupado} onChange={(e) => cambiarHora(e.target.value)} />
        <span className="ayuda">Puede llegar unos minutos después, porque Android ahorra batería.</span>
      </label>
      {sinPermiso && (
        <p className="mensaje-error" role="alert">
          Su celular no permite las notificaciones de FINANCIA+. Para activarlas, entre a Ajustes del celular →
          Aplicaciones → FINANCIA+ → Notificaciones, y luego vuelva a marcar la casilla.
        </p>
      )}
      {error && <p className="mensaje-error" role="alert">No se pudo cambiar el recordatorio. Intente de nuevo.</p>}
    </div>
  );
}
