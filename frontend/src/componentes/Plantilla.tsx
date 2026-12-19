// Marco común de las pantallas con sesión: menú lateral, botón «Registrar» y botón de salir.
//
// v2 (rediseño, fase 1): el menú va a la izquierda, agrupado en tres secciones
// (Día a día, Mi plan, Configuración), para que se distinga lo que se usa a
// diario de lo que se configura una vez. El botón «Registrar» está siempre
// visible: abre una lista corta (Ingreso, Egreso, Transferencia) que lleva a la
// pantalla correspondiente con el formulario ya abierto (?nuevo=...).
// v2 (diseño móvil, fase 1): en una pantalla angosta (celular) el menú lateral se oculta
// y en su lugar hay una barra fija abajo (BarraInferior.tsx). Los enlaces son los mismos.
import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router";

import { MODO_APP } from "../api/cliente";
import { useSesion } from "../sesion/ContextoSesion";
import { alTocarRecordatorio, RUTA_AL_TOCAR } from "../util/recordatorio";
import { BarraInferior, type Enlace } from "./BarraInferior";

const SECCIONES: { titulo: string; enlaces: Enlace[] }[] = [
  {
    titulo: "Día a día",
    enlaces: [
      { a: "/movimientos", texto: "Movimientos" },
      { a: "/transferencias", texto: "Transferencias" },
    ],
  },
  {
    titulo: "Mi plan",
    enlaces: [
      { a: "/bolsillos", texto: "Bolsillos" },
      { a: "/planes", texto: "Planes" },
    ],
  },
  {
    titulo: "Configuración",
    enlaces: [
      { a: "/cuentas", texto: "Cuentas" },
      { a: "/categorias", texto: "Categorías" },
      { a: "/ajustes", texto: "Ajustes de saldo" },
    ],
  },
];

const OPCIONES_REGISTRAR: Enlace[] = [
  { a: "/movimientos?nuevo=INGRESO", texto: "Ingreso (dinero que entra)" },
  { a: "/movimientos?nuevo=EGRESO", texto: "Egreso (dinero que sale)" },
  { a: "/transferencias?nuevo=1", texto: "Transferencia entre mis cuentas" },
];

// Lo que abre «Más» en el celular: lo que no está en la barra de abajo.
const EN_LA_BARRA = ["/movimientos", "/bolsillos"];
const OPCIONES_MAS: Enlace[] = [
  ...SECCIONES.flatMap((s) => s.enlaces).filter((e) => !EN_LA_BARRA.includes(e.a)),
  { a: "/mi-cuenta", texto: "Mi cuenta" },
  { a: "/bienvenida", texto: "Guía de inicio" },
];

export function Plantilla() {
  const { usuario, cerrarSesion } = useSesion();
  const navegar = useNavigate();
  const [saliendo, setSaliendo] = useState(false);
  const [registrarAbierto, setRegistrarAbierto] = useState(false);
  const { pathname } = useLocation();

  // Al cambiar de pantalla, la lista de «Registrar» se pliega y la página
  // vuelve arriba (si no, en el celular la pantalla nueva se abre a mitad de camino).
  useEffect(() => {
    setRegistrarAbierto(false);
    window.scrollTo(0, 0);
  }, [pathname]);

  // En la app de Android: tocar el recordatorio diario abre la pantalla de registrar.
  useEffect(() => (MODO_APP ? alTocarRecordatorio(() => navegar(RUTA_AL_TOCAR)) : undefined), []);

  async function salir() {
    setSaliendo(true);
    try {
      await cerrarSesion();
      navegar("/iniciar-sesion", { replace: true });
    } finally {
      setSaliendo(false);
    }
  }

  return (
    <div className="plantilla">
      <aside className="menu-lateral">
        <Link to="/" className="marca">FINANCIA+</Link>

        <div className="registrar">
          <button type="button" className="boton-registrar" aria-expanded={registrarAbierto}
                  onClick={() => setRegistrarAbierto(!registrarAbierto)}>
            + Registrar
          </button>
          {registrarAbierto && (
            <ul className="opciones-registrar">
              {OPCIONES_REGISTRAR.map((o) => (
                <li key={o.a}>
                  <Link to={o.a} onClick={() => setRegistrarAbierto(false)}>
                    {o.texto}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <nav className="menu" aria-label="Menú principal">
          <NavLink to="/" end className="enlace-inicio">Inicio</NavLink>
          {SECCIONES.map((s) => (
            <div key={s.titulo} className="seccion-menu">
              <span className="titulo-seccion">{s.titulo}</span>
              {s.enlaces.map((e) => (
                <NavLink key={e.a} to={e.a}>{e.texto}</NavLink>
              ))}
            </div>
          ))}
        </nav>

        <NavLink to="/bienvenida" className="enlace-guia">¿Cómo empiezo? Guía de inicio</NavLink>

        <div className="usuario">
          <NavLink to="/mi-cuenta" className="enlace-mi-cuenta">{usuario?.nombre}</NavLink>
          <button type="button" className="boton-secundario" onClick={salir} disabled={saliendo}>
            {saliendo ? "Saliendo…" : "Cerrar sesión"}
          </button>
        </div>
      </aside>
      <main className="contenido">
        <Outlet />
      </main>
      <BarraInferior registrar={OPCIONES_REGISTRAR} mas={OPCIONES_MAS} saliendo={saliendo} alSalir={salir} />
    </div>
  );
}
