// Configuración de Capacitor: la app de Android de FINANCIA+ (v2, plan móvil).
//
// Capacitor «envuelve» la misma interfaz React en una app de Android. La app no
// trae servidor propio: llama a la API publicada en Render (ver .env.app), con
// el inicio de sesión con token (D-43).
//
//   appId:   identificador único en Play Store. NO se puede cambiar después de publicar.
//   appName: el nombre que se ve debajo del ícono.
//   webDir:  la carpeta que compila «npm run build:app» (modo app).
import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.jorgeduque.financiaplus",
  appName: "FINANCIA+",
  webDir: "dist-app",
  // Dentro del teléfono la interfaz vive en https://localhost: es el origen que
  // el servidor permite por CORS (app/cors.py).
  server: {
    androidScheme: "https",
  },
  plugins: {
    // La app es de fondo claro: la hora y la batería van en oscuro para que se lean.
    SystemBars: { style: "LIGHT" },
    // El ícono y el color del recordatorio diario (android/app/src/main/res/drawable).
    LocalNotifications: { smallIcon: "ic_recordatorio", iconColor: "#1F6F5C" },
  },
};

export default config;
