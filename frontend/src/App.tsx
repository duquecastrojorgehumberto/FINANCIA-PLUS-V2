// Las pantallas de la aplicación y qué dirección (URL) muestra cada una.
//
//   /iniciar-sesion   y   /registro       sin sesión
//   /                  Resumen             con sesión (RutaProtegida), dentro de la Plantilla
//   /cuentas           Cuentas             con sesión
//   /categorias        Categorias          con sesión
//   /movimientos       Movimientos         con sesión
//   /transferencias    Transferencias      con sesión
//   /ajustes           Ajustes             con sesión
//   /bolsillos         Bolsillos           con sesión
//   /planes            Planes              con sesión (v2: planes de distribución)
//   /bienvenida        Bienvenida          con sesión, sin menú (v2: guía de inicio en 3 pasos)
//   /mi-cuenta         MiCuenta            con sesión (v2, D-41: datos y borrar la cuenta)
//   /privacidad        Privacidad          SIN sesión: la piden Google Play y la Ley 1581 (v2, D-41)
//   /olvide-clave      OlvideClave         SIN sesión (v2, D-42: pedir el enlace)
//   /restablecer-clave RestablecerClave    SIN sesión (v2, D-42: se abre desde el correo)
//
// Cualquier otra dirección lleva al Resumen.
import { BrowserRouter, Navigate, Route, Routes } from "react-router";

import { Plantilla } from "./componentes/Plantilla";
import { RutaProtegida } from "./componentes/RutaProtegida";
import { Ajustes } from "./paginas/Ajustes";
import { Bienvenida } from "./paginas/Bienvenida";
import { Bolsillos } from "./paginas/Bolsillos";
import { Categorias } from "./paginas/Categorias";
import { Cuentas } from "./paginas/Cuentas";
import { IniciarSesion } from "./paginas/IniciarSesion";
import { MiCuenta } from "./paginas/MiCuenta";
import { Movimientos } from "./paginas/Movimientos";
import { OlvideClave } from "./paginas/OlvideClave";
import { Planes } from "./paginas/Planes";
import { Privacidad } from "./paginas/Privacidad";
import { Registro } from "./paginas/Registro";
import { RestablecerClave } from "./paginas/RestablecerClave";
import { Resumen } from "./paginas/Resumen";
import { Transferencias } from "./paginas/Transferencias";
import { ProveedorSesion } from "./sesion/ContextoSesion";

export function App() {
  return (
    <ProveedorSesion>
      <BrowserRouter>
        <Routes>
          <Route path="/iniciar-sesion" element={<IniciarSesion />} />
          <Route path="/registro" element={<Registro />} />
          <Route path="/privacidad" element={<Privacidad />} />
          <Route path="/olvide-clave" element={<OlvideClave />} />
          <Route path="/restablecer-clave" element={<RestablecerClave />} />
          <Route element={<RutaProtegida />}>
            <Route path="/bienvenida" element={<Bienvenida />} />
            <Route element={<Plantilla />}>
              <Route path="/" element={<Resumen />} />
              <Route path="/cuentas" element={<Cuentas />} />
              <Route path="/categorias" element={<Categorias />} />
              <Route path="/movimientos" element={<Movimientos />} />
              <Route path="/transferencias" element={<Transferencias />} />
              <Route path="/ajustes" element={<Ajustes />} />
              <Route path="/bolsillos" element={<Bolsillos />} />
              <Route path="/planes" element={<Planes />} />
              <Route path="/mi-cuenta" element={<MiCuenta />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </ProveedorSesion>
  );
}
