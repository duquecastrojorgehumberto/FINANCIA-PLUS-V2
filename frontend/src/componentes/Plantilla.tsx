// Marco común de las pantallas con sesión: menú lateral, botón «Registrar» y botón de salir.
//
// v2 (rediseño, fase 1): el menú va a la izquierda, agrupado en tres secciones
// (Día a día, Mi plan, Configuración), para que se distinga lo que se usa a
// diario de lo que se configura una vez. El botón «Registrar» está siempre
// visible: abre una lista corta (Ingreso, Egreso, Transferencia) que lleva a la
// pantalla correspondiente con el formulario ya abierto (?nuevo=...).
// En una pantalla angosta (celular) el menú pasa arriba (ver estilos.css).
// v2 (rediseño, fase 5): en el celular se ve solo una barra con la marca, «+ Registrar»
// y el botón «Menú»; las secciones se despliegan al tocarlo y se pliegan al elegir una.
import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router";

import { useSesion } from "../sesion/ContextoSesion";

interface Enlace {
  a: string;
  texto: string;
}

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

export function Plantilla() {
  const { usuario, cerrarSesion } = useSesion();
  const navegar = useNavigate();
  const [saliendo, setSaliendo] = useState(false);
  const [registrarAbierto, setRegistrarAbierto] = useState(false);
  const [menuAbierto, setMenuAbierto] = useState(false);   // solo importa en el celular
  const { pathname } = useLocation();

  // Al cambiar de pantalla, el menú y la lista de «Registrar» se pliegan y la página
  // vuelve arriba (si no, en el celular la pantalla nueva se abre a mitad de camino).
  useEffect(() => {
    setMenuAbierto(false);
    setRegistrarAbierto(false);
    window.scrollTo(0, 0);
  }, [pathname]);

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
        <div className="barra-superior">
          <Link to="/" className="marca">FINANCIA+</Link>
          <button type="button" className="boton-menu boton-secundario" aria-expanded={menuAbierto}
                  aria-controls="menu-plegable" onClick={() => setMenuAbierto(!menuAbierto)}>
            {menuAbierto ? "Cerrar" : "Menú"}
          </button>
        </div>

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

        <div id="menu-plegable" className={menuAbierto ? "menu-plegable abierto" : "menu-plegable"}>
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
        </div>
      </aside>
      <main className="contenido">
        <Outlet />
      </main>
    </div>
  );
}
