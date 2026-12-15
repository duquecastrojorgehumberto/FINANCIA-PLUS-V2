// Elegir una categoría en dos pasos (v2, rediseño): primero la categoría principal
// («Salario») y, si tiene subcategorías, una segunda lista con las suyas («Sueldo mensual»,
// «Primas y bonificaciones»). Antes era una sola lista larga con todo mezclado.
//
// D-31: en los formularios, si la principal tiene subcategorías, hay que elegir una
// («Ninguna, solo «Salario»» confundía: no se distinguía de «Sueldo mensual»). La API
// sigue aceptando la principal sola (RN-27): un movimiento viejo guardado así conserva,
// al corregirlo, la opción «Solo «Salario» (como estaba)». En los filtros, la segunda
// lista empieza con «Todas las de «Salario»».
// El valor sigue siendo UN id (de la principal o de la subcategoría), así que las
// pantallas que lo usan (formulario, filtros, cargos) no cambian.
// Se ve como dos campos, uno al lado del otro, dentro del mismo grupo de campos.
import { useState } from "react";

import type { RamaCategoria } from "../api/tipos";
import { GRUPOS_NATURALEZA } from "../util/categorias";
import type { Explicacion } from "../util/explicaciones";
import { Ayuda } from "./Ayuda";

interface Propiedades {
  etiqueta: string;
  ramas: RamaCategoria[];
  valor: number | "";
  alCambiar: (idCategoria: number | "") => void;
  /** Texto de la opción vacía (por ejemplo "Todas"). Sin él, el campo es obligatorio. */
  opcionVacia?: string;
  deshabilitado?: boolean;
  /** Bombillo 💡 junto a la etiqueta, con la explicación del campo. */
  explicacion?: Explicacion;
  /** v2 (D-38): en egresos, la lista se divide en Necesidad, Ocio y Bolsillo. */
  agruparPorNaturaleza?: boolean;
}

/**
 * Orden de las listas: de la más común a la menos común, no alfabético. Las categorías
 * por defecto se crean en ese orden (Salario, Trabajo independiente, Rendimientos...),
 * así que basta ordenar por id (orden de creación). Las que empiezan por «Otros»
 * («Otros ingresos», «Otros gastos») van siempre al final, después de las que cree el usuario.
 */
function porUso<T extends { id_categoria: number; nombre: string }>(lista: T[]): T[] {
  const esOtros = (c: T) => (c.nombre.toLowerCase().startsWith("otros") ? 1 : 0);
  return [...lista].sort((a, b) => esOtros(a) - esOtros(b) || a.id_categoria - b.id_categoria);
}

/** La categoría principal que contiene el id: ella misma o la de una de sus subcategorías. */
function ramaDe(ramas: RamaCategoria[], id: number | ""): RamaCategoria | undefined {
  if (id === "") return undefined;
  return ramas.find((r) => r.id_categoria === id || r.subcategorias.some((s) => s.id_categoria === id));
}

export function SelectorCategoria({ etiqueta, ramas, valor, alCambiar, opcionVacia, deshabilitado, explicacion,
                                   agruparPorNaturaleza }: Propiedades) {
  const rama = ramaDe(ramas, valor);
  const esFiltro = opcionVacia !== undefined;
  // El valor con que se abrió el formulario: si era una principal, se puede conservar.
  const [valorInicial] = useState(valor);
  const conservaPrincipal = !esFiltro && rama !== undefined && valorInicial === rama.id_categoria;
  // En un formulario, la principal sola no es una respuesta: la lista queda en «Elija...».
  const valorSub = !esFiltro && !conservaPrincipal && rama && valor === rama.id_categoria ? "" : valor;
  const grupo = GRUPOS_NATURALEZA.find((g) => g.naturaleza === rama?.naturaleza);

  return (
    <>
      <label>
        <span>{etiqueta}{explicacion && <Ayuda explicacion={explicacion} />}</span>
        <select aria-label={etiqueta} value={rama?.id_categoria ?? ""} disabled={deshabilitado} required={!esFiltro}
                onChange={(e) => alCambiar(e.target.value === "" ? "" : Number(e.target.value))}>
          <option value="">{opcionVacia ?? "Elija una categoría"}</option>
          {agruparPorNaturaleza
            ? GRUPOS_NATURALEZA.map((g) => {
                const delGrupo = ramas.filter((r) => r.naturaleza === g.naturaleza);
                return delGrupo.length === 0 ? null : (
                  <optgroup key={g.naturaleza} label={g.titulo}>
                    {porUso(delGrupo).map((r) => (
                      <option key={r.id_categoria} value={r.id_categoria}>
                        {r.nombre}{r.activa ? "" : " (desactivada)"}
                      </option>
                    ))}
                  </optgroup>
                );
              })
            : porUso(ramas).map((r) => (
                <option key={r.id_categoria} value={r.id_categoria}>
                  {r.nombre}{r.activa ? "" : " (desactivada)"}
                </option>
              ))}
        </select>
        {/* v2 (D-38): debajo de la categoría elegida, una etiqueta de color con su grupo. */}
        {agruparPorNaturaleza && grupo && (
          <span className={`etiqueta-grupo tipo-${grupo.naturaleza.toLowerCase()}`}>{grupo.titulo}</span>
        )}
      </label>

      {rama && rama.subcategorias.length > 0 && (
        <label>
          Subcategoría
          <select value={valorSub} disabled={deshabilitado} required={!esFiltro}
                  onChange={(e) => alCambiar(e.target.value === "" ? rama.id_categoria : Number(e.target.value))}>
            {esFiltro
              ? <option value={rama.id_categoria}>Todas las de «{rama.nombre}»</option>
              : <option value="">Elija una subcategoría</option>}
            {conservaPrincipal && (
              <option value={rama.id_categoria}>Solo «{rama.nombre}» (como estaba)</option>
            )}
            {porUso(rama.subcategorias).map((s) => (
              <option key={s.id_categoria} value={s.id_categoria}>
                {s.nombre}{s.activa ? "" : " (desactivada)"}
              </option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}
