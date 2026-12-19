// v2 (diseño móvil, fase 1): barra fija abajo, SOLO en el celular (estilos.css la
// oculta en el computador, donde sigue el menú lateral de Plantilla.tsx).
//
//   Inicio · Movimientos · (+) · Bolsillos · Más
//
// «+» y «Más» abren una hoja desde abajo. La hoja es un <dialog> del navegador: ya
// trae el fondo oscuro, se cierra con Escape y no deja tocar lo que está detrás.
import { useEffect, useRef, useState } from "react";
import { Link, NavLink } from "react-router";

import { Icono, type NombreIcono } from "./Icono";

export interface Enlace {
  a: string;
  texto: string;
}

interface Propiedades {
  registrar: Enlace[];
  mas: Enlace[];
  saliendo: boolean;
  alSalir: () => void;
}

export function BarraInferior({ registrar, mas, saliendo, alSalir }: Propiedades) {
  const [hoja, setHoja] = useState<"registrar" | "mas" | null>(null);
  const dialogo = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (hoja !== null) dialogo.current?.showModal();
    else dialogo.current?.close();
  }, [hoja]);

  const cerrar = () => setHoja(null);

  return (
    <>
      <nav className="barra-inferior" aria-label="Menú del celular">
        <Pestana a="/" icono="inicio" texto="Inicio" />
        <Pestana a="/movimientos" icono="lista" texto="Movimientos" />
        <button type="button" className="boton-mas" aria-label="Registrar" aria-haspopup="dialog"
                onClick={() => setHoja("registrar")}>
          <Icono nombre="mas" />
        </button>
        <Pestana a="/bolsillos" icono="bolsillo" texto="Bolsillos" />
        <button type="button" className="pestana" aria-haspopup="dialog" onClick={() => setHoja("mas")}>
          <Icono nombre="menu" />
          Más
        </button>
      </nav>

      {/* Tocar el fondo oscuro cuenta como tocar el <dialog> mismo, no su contenido.
          El navegador avisa el cierre un instante después: si ya se abrió la otra hoja, se ignora. */}
      <dialog ref={dialogo} className="hoja-inferior" aria-label={hoja === "mas" ? "Más opciones" : "Registrar"}
              onClose={() => { if (!dialogo.current?.open) cerrar(); }}
              onClick={(e) => { if (e.target === dialogo.current) cerrar(); }}>
        <div className="hoja-contenido">
          <div className="hoja-encabezado">
            <h2>{hoja === "mas" ? "Más opciones" : "¿Qué quiere registrar?"}</h2>
            <button type="button" className="boton-icono" aria-label="Cerrar" onClick={cerrar}>
              <Icono nombre="cerrar" />
            </button>
          </div>
          <ul>
            {(hoja === "mas" ? mas : registrar).map((e) => (
              <li key={e.a}><Link to={e.a} onClick={cerrar}>{e.texto}</Link></li>
            ))}
          </ul>
          {hoja === "mas" && (
            <button type="button" className="boton-secundario" onClick={alSalir} disabled={saliendo}>
              {saliendo ? "Saliendo…" : "Cerrar sesión"}
            </button>
          )}
        </div>
      </dialog>
    </>
  );
}

function Pestana({ a, icono, texto }: { a: string; icono: NombreIcono; texto: string }) {
  return (
    <NavLink to={a} end={a === "/"} className="pestana">
      <Icono nombre={icono} />
      {texto}
    </NavLink>
  );
}
