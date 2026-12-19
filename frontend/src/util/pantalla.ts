// v2 (diseño móvil): ¿la pantalla es angosta, como la de un celular?
// El mismo límite (800 px) que usan los estilos de estilos.css.
import { useEffect, useState } from "react";

const CONSULTA = "(max-width: 800px)";

export function useEsCelular(): boolean {
  const [esCelular, setEsCelular] = useState(() => window.matchMedia(CONSULTA).matches);
  useEffect(() => {
    const consulta = window.matchMedia(CONSULTA);
    const alCambiar = () => setEsCelular(consulta.matches);
    consulta.addEventListener("change", alCambiar);   // por ejemplo, al girar el celular
    return () => consulta.removeEventListener("change", alCambiar);
  }, []);
  return esCelular;
}
