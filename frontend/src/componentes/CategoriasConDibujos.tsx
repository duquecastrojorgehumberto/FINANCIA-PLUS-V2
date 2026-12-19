// v2 (diseño móvil, fase 2): elegir la categoría tocando su dibujo, solo en el celular.
// En el computador se usa SelectorCategoria (listas); las reglas son las mismas:
//   1. Se toca la principal («Alimentación»). Si no tiene subcategorías, queda elegida.
//   2. Si tiene, aparecen las suyas («Mercado») y hay que tocar una (D-31).
// Al elegir, la cuadrícula se recoge y queda solo la elegida, con el botón «Cambiar».
import { useState } from "react";

import type { Categoria, RamaCategoria, TipoCategoria } from "../api/tipos";
import { GRUPOS_NATURALEZA, NOMBRE_NATURALEZA, porUso, ramaDe } from "../util/categorias";
import { imagenDeCategoria, type NombreImagen } from "../util/imagenes";
import { ImagenCategoria } from "./ImagenCategoria";

interface Propiedades {
  tipo: TipoCategoria;
  ramas: RamaCategoria[];
  valor: number | "";
  alCambiar: (idCategoria: number | "") => void;
}

export function CategoriasConDibujos({ tipo, ramas, valor, alCambiar }: Propiedades) {
  const [abierta, setAbierta] = useState<RamaCategoria | null>(null);   // la principal que ya se tocó
  const dibujo = (c: Categoria): NombreImagen =>
    imagenDeCategoria(c.nombre) ?? (tipo === "INGRESO" ? "ingreso" : "gasto");

  function tocarPrincipal(rama: RamaCategoria) {
    if (rama.subcategorias.length === 0) alCambiar(rama.id_categoria);
    else setAbierta(rama);
  }

  const cuadricula = (lista: Categoria[], alTocar: (id: number) => void) => (
    <div className="cuadricula-categorias">
      {lista.map((c) => (
        <button key={c.id_categoria} type="button" onClick={() => alTocar(c.id_categoria)}>
          <ImagenCategoria nombre={dibujo(c)} />
          {c.nombre}
        </button>
      ))}
    </div>
  );

  const ramaElegida = ramaDe(ramas, valor);
  if (ramaElegida) {
    const elegida = ramaElegida.subcategorias.find((s) => s.id_categoria === valor) ?? ramaElegida;
    return (
      <div className="categoria-elegida">
        <ImagenCategoria nombre={dibujo(elegida)} />
        <span>
          {elegida.nombre}
          <small>
            {elegida !== ramaElegida && ramaElegida.nombre}
            {elegida !== ramaElegida && ramaElegida.naturaleza && " · "}
            {ramaElegida.naturaleza && NOMBRE_NATURALEZA[ramaElegida.naturaleza]}
          </small>
        </span>
        <button type="button" className="boton-enlace" onClick={() => { setAbierta(null); alCambiar(""); }}>
          Cambiar
        </button>
      </div>
    );
  }

  if (abierta) {
    return (
      <div>
        <p className="titulo-categorias">
          {abierta.nombre}: ¿cuál?
          <button type="button" className="boton-enlace" onClick={() => setAbierta(null)}>Volver</button>
        </p>
        {cuadricula(porUso(abierta.subcategorias), alCambiar)}
      </div>
    );
  }

  const tocar = (id: number) => tocarPrincipal(ramas.find((r) => r.id_categoria === id)!);
  if (tipo === "INGRESO") {
    return (
      <div>
        <p className="titulo-categorias">¿De dónde vino?</p>
        {cuadricula(porUso(ramas), tocar)}
      </div>
    );
  }
  return (
    <div>
      <p className="titulo-categorias">¿En qué lo gastó?</p>
      {GRUPOS_NATURALEZA.map(({ naturaleza }) => {
        const delGrupo = ramas.filter((r) => r.naturaleza === naturaleza);
        return delGrupo.length === 0 ? null : (
          <section key={naturaleza} aria-label={NOMBRE_NATURALEZA[naturaleza]}>
            <h3 className="grupo-categorias">{NOMBRE_NATURALEZA[naturaleza]}</h3>
            {cuadricula(porUso(delGrupo), tocar)}
          </section>
        );
      })}
    </div>
  );
}
