// Texto en el que el nombre de una pantalla entre comillas («Planes», «Categorías»...)
// se vuelve un enlace a esa pantalla (v2, rediseño). Así un aviso como «Haga clic en
// «Planes» para elegir uno» lleva allá con un clic, sin buscar la pantalla en el menú.
// El enlace lleva una flecha (Planes →) para que se note que se puede tocar; por eso
// los textos dicen «Haga clic en «Planes»...»: quien no conoce los enlaces sabe qué hacer.
//
// Sirve también para los avisos que llegan de la API: el texto no cambia, solo se
// muestra con enlaces. Un nombre que no es una pantalla («Repartir», «Me lo gané») queda igual.
import { Link } from "react-router";

const PANTALLAS: Record<string, string> = {
  Inicio: "/",
  Movimientos: "/movimientos",
  Transferencias: "/transferencias",
  Bolsillos: "/bolsillos",
  Planes: "/planes",
  Cuentas: "/cuentas",
  Categorías: "/categorias",
  "Ajustes de saldo": "/ajustes",
};

// Parte el texto en los «...»: "Haga clic en «Planes»." -> ["Haga clic en ", "«Planes»", "."]
const ENTRE_COMILLAS = /(«[^»]+»)/;

export function TextoConEnlaces({ texto }: { texto: string }) {
  return (
    <>
      {texto.split(ENTRE_COMILLAS).map((parte, i) => {
        const ruta = PANTALLAS[parte.slice(1, -1)];
        return ruta && parte.startsWith("«")
          ? <Link key={i} to={ruta} className="enlace-pantalla">{parte.slice(1, -1)} →</Link>
          : parte;
      })}
    </>
  );
}
