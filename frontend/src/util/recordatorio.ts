// v2 (recordatorio diario): solo en la app de Android (MODO_APP). El aviso lo programa el
// propio celular: llega sin internet y no pasa por el servidor ni por la base de datos.
//
// No se guarda nada aparte: se le pregunta a Android qué avisos hay programados. Así la
// pantalla nunca dice «activado» si el aviso no existe.
import { LocalNotifications } from "@capacitor/local-notifications";

const ID_RECORDATORIO = 1;   // siempre el mismo: programarlo otra vez reemplaza al anterior
export const HORA_SUGERIDA = "20:00";
/** A dónde lleva tocar el aviso: la pantalla de registrar un gasto. */
export const RUTA_AL_TOCAR = "/movimientos?nuevo=EGRESO";

/** La hora del recordatorio ("20:00"), o null si está apagado. */
export async function leerRecordatorio(): Promise<string | null> {
  const { notifications } = await LocalNotifications.getPending();
  return notifications.find((n) => n.id === ID_RECORDATORIO)?.extra?.hora ?? null;
}

/** ¿Android deja mostrar notificaciones de FINANCIA+? */
export async function tienePermiso(): Promise<boolean> {
  return (await LocalNotifications.checkPermissions()).display === "granted";
}

/** Pide el permiso (si hace falta) y programa el aviso todos los días a esa hora. false = no dio permiso. */
export async function activarRecordatorio(hora: string): Promise<boolean> {
  if ((await LocalNotifications.requestPermissions()).display !== "granted") return false;
  const [horas, minutos] = hora.split(":").map(Number);
  await LocalNotifications.schedule({
    notifications: [{
      id: ID_RECORDATORIO,
      title: "¿Qué gastó hoy?",
      body: "Registre sus movimientos, le toma un minuto.",
      schedule: { on: { hour: horas, minute: minutos }, allowWhileIdle: true },
      // Puede llegar unos minutos tarde; la hora exacta exigiría un permiso especial de Android.
      isExactNotification: false,
      extra: { hora },
    }],
  });
  return true;
}

export async function apagarRecordatorio(): Promise<void> {
  await LocalNotifications.cancel({ notifications: [{ id: ID_RECORDATORIO }] });
}

/** Avisa cuando el usuario toca la notificación, también si la app estaba cerrada. Devuelve cómo dejar de escuchar. */
export function alTocarRecordatorio(accion: () => void): () => void {
  const escucha = LocalNotifications.addListener("localNotificationActionPerformed", accion);
  return () => void escucha.then((e) => e.remove());
}
