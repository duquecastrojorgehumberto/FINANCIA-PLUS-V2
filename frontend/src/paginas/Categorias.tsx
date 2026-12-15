// Pantalla de categorías (RF-03): ver el árbol, crear, renombrar, desactivar y reactivar.
//
// Se muestra un tipo a la vez (egresos o ingresos). Cada categoría raíz va en una
// tarjeta con sus subcategorías debajo: solo hay dos niveles (RN-21).
// Lo que la API decide y esta pantalla solo muestra:
//   * Solo cambia el nombre; el tipo y el padre no (RN-22).
//   * La subcategoría toma el tipo de su padre (RN-23).
//   * Nombre único entre hermanas activas (RN-24).
//   * No se borra: se desactiva, y con la raíz se desactivan sus subcategorías (RN-25).
//   * v2 (D-24): una raíz de ingreso puede marcarse «Repartir»: lo que entra en ella
//     (y en sus subcategorías) se reparte con el plan en uso.
//   * v2 (D-27): cada raíz de egreso es necesidad, ocio o ninguna; sus subcategorías heredan.
//   * v2 (D-39): una de «Ahorro» (NINGUNA) dice con qué bolsillo se paga. Varias pueden ir
//     al mismo bolsillo: Matrícula y Libros se pagan con «Educación».
// Después de cada acción se vuelve a pedir el árbol a la API.
import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router";

import { listarBolsillos } from "../api/bolsillos";
import {
  cambiarBolsilloDeCategoria,
  cambiarNaturaleza,
  crearCategoria,
  crearSubcategoria,
  desactivarCategoria,
  listarCategorias,
  marcarReparto,
  reactivarCategoria,
  renombrarCategoria,
} from "../api/categorias";
import { ErrorApi } from "../api/cliente";
import { Ayuda } from "../componentes/Ayuda";
import { NOMBRE_NATURALEZA } from "../util/categorias";
import { EXPLICACION } from "../util/explicaciones";
import type { Bolsillo, Categoria, NaturalezaGasto, RamaCategoria, TipoCategoria } from "../api/tipos";

const NOMBRE_NATURALEZA_GASTO = NOMBRE_NATURALEZA;   // v2 (D-38, D-39): NINGUNA se llama «Ahorro»

/** v2 (D-37): cuándo usar cada marca, con ejemplos, para elegirla al crear la categoría. */
const GUIA_NATURALEZA: Record<NaturalezaGasto, { icono: string; sale: string; cuando: string; ejemplos: string }> = {
  NECESIDAD: {
    icono: "🏠",
    sale: "Sale de «Para vivir»",
    cuando: "Un gasto fijo de cada mes, sin el que no puede vivir.",
    ejemplos: "Mercado, arriendo, servicios, transporte, cuidado personal.",
  },
  OCIO: {
    icono: "🎉",
    sale: "Sale de «Para disfrutar»",
    cuando: "Un gusto: no lo necesita, pero lo disfruta.",
    ejemplos: "Salidas, suscripciones, caprichos.",
  },
  NINGUNA: {
    icono: "👛",
    sale: "Se paga con ahorro",
    cuando: "Un gasto de vez en cuando, que se paga con lo ahorrado en un bolsillo. No toca su presupuesto del mes.",
    ejemplos: "Matrícula, mantenimiento de la moto, ropa, una enfermedad.",
  },
};

function mensajeDe(e: unknown): string {
  return e instanceof ErrorApi ? e.message : "Ocurrió un error inesperado.";
}

export function Categorias() {
  const [tipo, setTipo] = useState<TipoCategoria>("EGRESO");
  const [verInactivas, setVerInactivas] = useState(false);
  const [ramas, setRamas] = useState<RamaCategoria[]>([]);
  const [bolsillos, setBolsillos] = useState<Bolsillo[]>([]);   // v2 (D-39): los activos, para elegir
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [ocupada, setOcupada] = useState<number | null>(null);   // categoría con una acción en curso

  async function cargar() {
    try {
      const [arbol, todos] = await Promise.all([listarCategorias(tipo, verInactivas), listarBolsillos()]);
      setRamas(arbol);
      setBolsillos(todos.filter((b) => b.activo));
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    setCargando(true);
    void cargar();
  }, [tipo, verInactivas]);

  function limpiarMensajes() {
    setError(null);
    setAviso(null);
  }

  /** Para crear y renombrar: si la API responde un error, lo muestra el propio formulario. */
  async function guardarYRecargar(accion: () => Promise<unknown>) {
    limpiarMensajes();
    await accion();
    await cargar();
  }

  async function desactivar(categoria: Categoria, subcategoriasActivas: number) {
    if (subcategoriasActivas > 0) {
      const seguir = window.confirm(
        `También se desactivarán sus ${subcategoriasActivas} subcategorías. Si después reactiva ` +
          `"${categoria.nombre}", sus subcategorías no vuelven solas: se reactivan una por una. ¿Continuar?`,
      );
      if (!seguir) return;
    }
    limpiarMensajes();
    setOcupada(categoria.id_categoria);
    try {
      const desactivadas = await desactivarCategoria(categoria.id_categoria);
      setAviso(
        desactivadas > 0
          ? `Se desactivó "${categoria.nombre}" y ${desactivadas} subcategorías. Sus movimientos no cambian.`
          : `Se desactivó "${categoria.nombre}". Sus movimientos no cambian.`,
      );
      await cargar();
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setOcupada(null);
    }
  }

  async function reactivar(categoria: Categoria) {
    limpiarMensajes();
    setOcupada(categoria.id_categoria);
    try {
      await reactivarCategoria(categoria.id_categoria);
      await cargar();
    } catch (e) {
      setError(mensajeDe(e));   // por ejemplo: "Primero reactive la categoría padre."
    } finally {
      setOcupada(null);
    }
  }

  async function cambiarReparto(categoria: Categoria, seReparte: boolean) {
    limpiarMensajes();
    setOcupada(categoria.id_categoria);
    try {
      await marcarReparto(categoria.id_categoria, seReparte);
      setAviso(seReparte
        ? `Los ingresos nuevos de "${categoria.nombre}" se repartirán con el plan en uso.`
        : `Los ingresos nuevos de "${categoria.nombre}" ya no se repartirán. Los anteriores no cambian.`);
      await cargar();
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setOcupada(null);
    }
  }

  async function cambiarNaturalezaDe(categoria: Categoria, naturaleza: NaturalezaGasto) {
    limpiarMensajes();
    setOcupada(categoria.id_categoria);
    try {
      await cambiarNaturaleza(categoria.id_categoria, naturaleza);
      await cargar();
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setOcupada(null);
    }
  }

  async function cambiarBolsilloDe(categoria: Categoria, idBolsillo: number) {
    limpiarMensajes();
    setOcupada(categoria.id_categoria);
    try {
      await cambiarBolsilloDeCategoria(categoria.id_categoria, idBolsillo);
      await cargar();
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setOcupada(null);
    }
  }

  const acciones: Acciones = {
    ocupada,
    bolsillos,
    cambiarBolsillo: (c, idBolsillo) => void cambiarBolsilloDe(c, idBolsillo),
    cambiarNaturaleza: (c, naturaleza) => void cambiarNaturalezaDe(c, naturaleza),
    cambiarReparto: (c, seReparte) => void cambiarReparto(c, seReparte),
    renombrar: (c, nombre) => guardarYRecargar(() => renombrarCategoria(c.id_categoria, nombre)),
    agregarSubcategoria: (padre, nombre) => guardarYRecargar(() => crearSubcategoria(nombre, padre.id_categoria)),
    desactivar: (c, subActivas) => void desactivar(c, subActivas),
    reactivar: (c) => void reactivar(c),
  };

  return (
    <section>
      <h1>Categorías</h1>

      <div className="pestanas" role="tablist">
        {(["EGRESO", "INGRESO"] as const).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tipo === t}
                  className={tipo === t ? "pestana activa" : "pestana"}
                  onClick={() => { limpiarMensajes(); setTipo(t); }}>
            {t === "EGRESO" ? "Egresos" : "Ingresos"}
          </button>
        ))}
      </div>

      <div className="tarjeta formulario-ancho">
        {tipo === "EGRESO" ? (
          <FormularioEgreso bolsillos={bolsillos}
                            alEnviar={(nombre, naturaleza, idBolsillo) =>
                              guardarYRecargar(() => crearCategoria(nombre, tipo, naturaleza, idBolsillo))} />
        ) : (
          <FormularioNombre
            key={tipo}
            etiqueta="Nueva categoría de ingreso"
            textoBoton="Crear"
            alEnviar={(nombre) => guardarYRecargar(() => crearCategoria(nombre, tipo))}
          />
        )}
      </div>

      <label className="casilla">
        <input type="checkbox" checked={verInactivas} onChange={(e) => setVerInactivas(e.target.checked)} />
        Mostrar también las categorías desactivadas
      </label>

      {error && <p className="mensaje-error" role="alert">{error}</p>}
      {aviso && <p className="aviso" role="status">{aviso}</p>}

      {cargando ? (
        <p className="cargando">Cargando…</p>
      ) : ramas.length === 0 ? (
        <p className="vacio">No hay categorías de este tipo.</p>
      ) : (
        tipo === "EGRESO" ? (
          // v2 (D-38): tres columnas fijas, en este orden: Necesidad, Ocio y Ahorro.
          // Al cambiar la marca de una categoría, la pantalla se recarga y pasa sola a su columna.
          <div className="columnas-naturaleza">
            {(["NECESIDAD", "OCIO", "NINGUNA"] as const).map((n) => {
              const delGrupo = ramas.filter((r) => (r.naturaleza ?? "NECESIDAD") === n);
              return (
                <div key={n} className={`columna-naturaleza tipo-${n.toLowerCase()}`}>
                  <h2 className="titulo-columna">
                    <span className="tipo-icono" aria-hidden="true">{GUIA_NATURALEZA[n].icono}</span>
                    {NOMBRE_NATURALEZA_GASTO[n]}
                    <span className="cuantas">{delGrupo.length}</span>
                  </h2>
                  <p className="tipo-sale">{GUIA_NATURALEZA[n].sale}</p>
                  {delGrupo.length === 0
                    ? <p className="vacio">Ninguna todavía.</p>
                    : delGrupo.map((r) => <TarjetaRama key={r.id_categoria} rama={r} acciones={acciones} />)}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="lista-tarjetas anchas">
            {ramas.map((r) => (
              <TarjetaRama key={r.id_categoria} rama={r} acciones={acciones} />
            ))}
          </div>
        )
      )}
    </section>
  );
}

/** Lo que cada tarjeta puede pedirle a la pantalla. */
interface Acciones {
  ocupada: number | null;
  bolsillos: Bolsillo[];   // v2 (D-39): los activos
  cambiarBolsillo: (categoria: Categoria, idBolsillo: number) => void;
  cambiarReparto: (categoria: Categoria, seReparte: boolean) => void;
  cambiarNaturaleza: (categoria: Categoria, naturaleza: NaturalezaGasto) => void;
  renombrar: (categoria: Categoria, nombre: string) => Promise<void>;
  agregarSubcategoria: (padre: Categoria, nombre: string) => Promise<void>;
  desactivar: (categoria: Categoria, subcategoriasActivas: number) => void;
  reactivar: (categoria: Categoria) => void;
}

function TarjetaRama({ rama, acciones }: { rama: RamaCategoria; acciones: Acciones }) {
  const [agregando, setAgregando] = useState(false);
  const subActivas = rama.subcategorias.filter((s) => s.activa).length;
  return (
    <article className={rama.activa ? "tarjeta rama" : "tarjeta rama archivada"}>
      <FilaCategoria categoria={rama} esRaiz acciones={acciones} subcategoriasActivas={subActivas} />

      {rama.subcategorias.length > 0 && (
        <ul className="subcategorias">
          {rama.subcategorias.map((s) => (
            <li key={s.id_categoria}>
              <FilaCategoria categoria={s} esRaiz={false} acciones={acciones} subcategoriasActivas={0} />
            </li>
          ))}
        </ul>
      )}

      {rama.activa &&
        (agregando ? (
          <FormularioNombre
            etiqueta={`Subcategoría de "${rama.nombre}"`}
            textoBoton="Agregar"
            alEnviar={async (nombre) => {
              await acciones.agregarSubcategoria(rama, nombre);
              setAgregando(false);
            }}
            alCancelar={() => setAgregando(false)}
          />
        ) : (
          <button type="button" className="boton-enlace" onClick={() => setAgregando(true)}>
            + Agregar subcategoría
          </button>
        ))}
    </article>
  );
}

interface PropiedadesFila {
  categoria: Categoria;
  esRaiz: boolean;
  subcategoriasActivas: number;
  acciones: Acciones;
}

function FilaCategoria({ categoria, esRaiz, subcategoriasActivas, acciones }: PropiedadesFila) {
  const [renombrando, setRenombrando] = useState(false);
  const ocupada = acciones.ocupada === categoria.id_categoria;

  if (renombrando) {
    return (
      <FormularioNombre
        etiqueta="Nuevo nombre"
        valorInicial={categoria.nombre}
        textoBoton="Guardar"
        alEnviar={async (nombre) => {
          await acciones.renombrar(categoria, nombre);
          setRenombrando(false);
        }}
        alCancelar={() => setRenombrando(false)}
      />
    );
  }

  // Renombrar y Desactivar (o Reactivar). En una principal van debajo del nombre; en una subcategoría, a su lado.
  const botones = (
    <>
      {categoria.activa && (
        <button type="button" className="boton-enlace" onClick={() => setRenombrando(true)} disabled={ocupada}
                title={`Cambiar el nombre de «${categoria.nombre}»`}>
          {esRaiz ? "✏️ Renombrar" : "Renombrar"}
        </button>
      )}
      {categoria.activa ? (
        <button type="button" className="boton-enlace" disabled={ocupada}
                title={`Desactivar «${categoria.nombre}»: ya no se ofrece en gastos nuevos`}
                onClick={() => acciones.desactivar(categoria, subcategoriasActivas)}>
          {esRaiz ? "⏸ Desactivar" : "Desactivar"}
        </button>
      ) : (
        <button type="button" className="boton-enlace" disabled={ocupada}
                onClick={() => acciones.reactivar(categoria)}>
          Reactivar
        </button>
      )}
    </>
  );

  return (
    <div className={esRaiz ? "fila-categoria raiz" : "fila-categoria"}>
      {esRaiz ? (
        // v2: en una categoría principal, «Renombrar» y «Desactivar» van pegados a su nombre,
        // pequeños, para que se vea que son para ella (antes quedaban junto a la lista de tipo).
        <span className="nombre-raiz">
          <span className="nombre-categoria">
            <h3>{categoria.nombre}</h3>
            {!categoria.activa && <span className="etiqueta">Desactivada</span>}
          </span>
          <span className="acciones-nombre">{botones}</span>
        </span>
      ) : (
        <span className="nombre-categoria">
          {categoria.nombre}
          {!categoria.activa && <span className="etiqueta">Desactivada</span>}
        </span>
      )}
      <span className="acciones">
        {esRaiz && categoria.tipo === "INGRESO" && categoria.activa && (
          <label className="casilla" title="Lo que entra en esta categoría y en sus subcategorías se reparte con el plan en uso.">
            <input type="checkbox" checked={categoria.se_reparte} disabled={ocupada}
                   onChange={(e) => acciones.cambiarReparto(categoria, e.target.checked)} />
            Repartir
          </label>
        )}
        {esRaiz && categoria.tipo === "INGRESO" && categoria.activa && <Ayuda explicacion={EXPLICACION.repartir} />}
        {esRaiz && categoria.naturaleza !== null && categoria.activa && (
          <select aria-label="Naturaleza del gasto" value={categoria.naturaleza} disabled={ocupada}
                  title="Necesidad sale de «Para vivir»; Ocio, de «Para disfrutar»; Ahorro se paga con un bolsillo."
                  onChange={(e) => acciones.cambiarNaturaleza(categoria, e.target.value as NaturalezaGasto)}>
            {(Object.keys(NOMBRE_NATURALEZA_GASTO) as NaturalezaGasto[]).map((n) => (
              <option key={n} value={n}>{NOMBRE_NATURALEZA_GASTO[n]}</option>
            ))}
          </select>
        )}
        {esRaiz && categoria.naturaleza !== null && categoria.activa && <Ayuda explicacion={EXPLICACION.naturaleza_gasto} />}
        {!esRaiz && botones}
      </span>
      {esRaiz && categoria.naturaleza === "NINGUNA" && categoria.activa && (
        <BolsilloDeLaCategoria categoria={categoria} acciones={acciones} />
      )}
    </div>
  );
}

/**
 * v2 (D-39): «Se paga con «Educación»», con una lista para cambiarlo. Si todavía no tiene
 * bolsillo (las que trae una cuenta nueva) o el suyo está archivado, pide elegir uno.
 */
function BolsilloDeLaCategoria({ categoria, acciones }: { categoria: Categoria; acciones: Acciones }) {
  const actual = acciones.bolsillos.find((b) => b.id_bolsillo === categoria.id_bolsillo);
  if (acciones.bolsillos.length === 0) {
    return (
      <p className="bolsillo-categoria falta">
        ⚠ Todavía no tiene bolsillos. <Link to="/bolsillos">Cree uno</Link> para elegir con cuál se paga.
      </p>
    );
  }
  return (
    <label className={actual ? "bolsillo-categoria" : "bolsillo-categoria falta"}>
      {actual ? "Se paga con" : "⚠ Elija con qué bolsillo se paga"}
      <select aria-label={`Bolsillo con que se paga «${categoria.nombre}»`} value={actual?.id_bolsillo ?? ""}
              disabled={acciones.ocupada === categoria.id_categoria}
              onChange={(e) => e.target.value !== "" && acciones.cambiarBolsillo(categoria, Number(e.target.value))}>
        {!actual && <option value="">Elija un bolsillo</option>}
        {acciones.bolsillos.map((b) => (
          <option key={b.id_bolsillo} value={b.id_bolsillo}>{b.nombre}</option>
        ))}
      </select>
    </label>
  );
}

interface PropiedadesFormularioNombre {
  etiqueta: string;
  textoBoton: string;
  valorInicial?: string;
  alEnviar: (nombre: string) => Promise<void>;
  alCancelar?: () => void;
}

/**
 * v2 (D-37): nueva categoría de egreso. Además del nombre, pide elegir la marca (sin elegir
 * una por defecto, para que se piense) y explica cuándo usar cada una.
 */
interface PropiedadesFormularioEgreso {
  bolsillos: Bolsillo[];   // v2 (D-39): los activos
  alEnviar: (nombre: string, naturaleza: NaturalezaGasto, idBolsillo?: number) => Promise<void>;
}

function FormularioEgreso({ bolsillos, alEnviar }: PropiedadesFormularioEgreso) {
  const [nombre, setNombre] = useState("");
  const [naturaleza, setNaturaleza] = useState<NaturalezaGasto | "">("");
  const [idBolsillo, setIdBolsillo] = useState<number | "">("");   // v2 (D-39): solo con «Ahorro»
  const esAhorro = naturaleza === "NINGUNA";
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (naturaleza === "") {
      setError("Elija de dónde sale lo que gasta en esta categoría.");
      return;
    }
    if (esAhorro && idBolsillo === "") {
      setError("Elija con qué bolsillo se paga esta categoría.");
      return;
    }
    setError(null);
    setEnviando(true);   // evita el doble envío
    try {
      await alEnviar(nombre, naturaleza, esAhorro && idBolsillo !== "" ? idBolsillo : undefined);
      setNombre("");
      setNaturaleza("");
      setIdBolsillo("");
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setEnviando(false);
    }
  }

  // «Crear» se habilita (verde fuerte) solo cuando ya escribió el nombre y eligió el tipo.
  const falta = nombre.trim() === "" ? "Escriba el nombre."
    : naturaleza === "" ? "Elija una de las tres tarjetas."
    : esAhorro && idBolsillo === "" ? "Elija con qué bolsillo se paga."
    : null;

  return (
    <form className="formulario-nombre formulario-egreso" onSubmit={enviar}>
      {/* Se llena de arriba hacia abajo, en dos pasos; «Crear» va al final. */}
      <p className="titulo-formulario">Cree una nueva categoría de egreso</p>
      <label htmlFor="nombre-categoria-egreso" className="paso-formulario">
        <span className="numero-paso">1</span> Escriba el nombre
      </label>
      <input id="nombre-categoria-egreso" className="campo-nombre-categoria" type="text" value={nombre} required
             placeholder="Por ejemplo: Mantenimiento de la moto"
             onChange={(e) => { setNombre(e.target.value); setError(null); }} />
      {/* v2 (D-38): tres tarjetas para elegir; toda la tarjeta se puede presionar. */}
      <fieldset className="tipos-gasto">
        <legend className="paso-formulario">
          <span className="numero-paso">2</span> ¿De qué parte de su presupuesto sale este gasto?
        </legend>
        <p className="ayuda nota-paso">Así la aplicación sabe de dónde descontarlo cada vez que lo registre.</p>
        <div className="tarjetas-tipo">
          {(Object.keys(GUIA_NATURALEZA) as NaturalezaGasto[]).map((n) => (
            <label key={n} className={`tarjeta-tipo tipo-${n.toLowerCase()}${naturaleza === n ? " elegida" : ""}`}>
              <input type="radio" name="naturaleza-nueva" value={n} checked={naturaleza === n}
                     onChange={() => { setNaturaleza(n); setError(null); }} />
              <span className="tipo-encabezado">
                <span className="tipo-icono" aria-hidden="true">{GUIA_NATURALEZA[n].icono}</span>
                <strong>{NOMBRE_NATURALEZA_GASTO[n]}</strong>
                {/* Circulito: vacío muestra que se puede elegir; con ✓, que está elegida. */}
                <span className="tipo-circulo" aria-hidden="true">{naturaleza === n ? "✓" : ""}</span>
              </span>
              <span className="tipo-sale">{GUIA_NATURALEZA[n].sale}</span>
              <span className="tipo-cuando">{GUIA_NATURALEZA[n].cuando}</span>
              <span className="tipo-ejemplos">{GUIA_NATURALEZA[n].ejemplos}</span>
            </label>
          ))}
        </div>
        <p className="ayuda">Lo puede cambiar después en la tarjeta de la categoría.</p>
      </fieldset>
      {/* v2 (D-39): con «Ahorro», un tercer paso: con qué bolsillo se paga. */}
      {esAhorro && (
        <div className="paso-bolsillo">
          <label htmlFor="bolsillo-categoria-egreso" className="paso-formulario">
            <span className="numero-paso">3</span> ¿Con qué bolsillo se paga?
          </label>
          {bolsillos.length === 0 ? (
            <p className="mensaje-error" role="alert">
              Todavía no tiene bolsillos. <Link to="/bolsillos">Cree uno en «Bolsillos»</Link> y vuelva aquí.
            </p>
          ) : (
            <>
              <select id="bolsillo-categoria-egreso" value={idBolsillo} required
                      onChange={(e) => { setIdBolsillo(e.target.value === "" ? "" : Number(e.target.value)); setError(null); }}>
                <option value="">Elija un bolsillo</option>
                {bolsillos.map((b) => (
                  <option key={b.id_bolsillo} value={b.id_bolsillo}>{b.nombre}</option>
                ))}
              </select>
              <span className="ayuda">
                Elija el bolsillo que tenga que ver con este gasto: Matrícula y Libros con «Educación»; Vacaciones
                con «Gastos grandes». ¿No encaja en ninguno? <Link to="/bolsillos">Cree un bolsillo nuevo</Link>.
              </span>
            </>
          )}
        </div>
      )}
      {/* Resumen en palabras de lo que va a pasar, antes de crear la categoría. */}
      {falta === null && (
        <p className="resumen-categoria">
          Cada vez que registre un gasto de <strong>«{nombre.trim()}»</strong>, se descontará{" "}
          {naturaleza === "NECESIDAD" && <>de su dinero <strong>para vivir</strong>.</>}
          {naturaleza === "OCIO" && <>de su dinero <strong>para disfrutar</strong>.</>}
          {esAhorro && <>de lo que ahorró en su bolsillo{" "}
            <strong>«{bolsillos.find((b) => b.id_bolsillo === idBolsillo)?.nombre}»</strong>.</>}
        </p>
      )}
      <div className="fila-crear">
        <button type="submit" disabled={falta !== null || enviando}>{enviando ? "Guardando…" : "Crear categoría"}</button>
        {falta && <span className="ayuda">{falta}</span>}
      </div>
      {error && <p className="mensaje-error" role="alert">{error}</p>}
    </form>
  );
}

/** Formulario de un solo campo (crear, agregar subcategoría, renombrar). Muestra el error de la API. */
function FormularioNombre({ etiqueta, textoBoton, valorInicial = "", alEnviar, alCancelar }: PropiedadesFormularioNombre) {
  const [nombre, setNombre] = useState(valorInicial);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    setError(null);
    setEnviando(true);   // evita el doble envío
    try {
      await alEnviar(nombre);
      setNombre("");
    } catch (e) {
      setError(mensajeDe(e));   // por ejemplo: "Ya existe una categoría activa con ese nombre..."
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form className="formulario-nombre" onSubmit={enviar}>
      <label>
        {etiqueta}
        <input type="text" value={nombre} required autoFocus={!!alCancelar}
               onChange={(e) => { setNombre(e.target.value); setError(null); }} />
      </label>
      <div className="acciones">
        <button type="submit" disabled={enviando}>{enviando ? "Guardando…" : textoBoton}</button>
        {alCancelar && (
          <button type="button" className="boton-secundario" onClick={alCancelar} disabled={enviando}>
            Cancelar
          </button>
        )}
      </div>
      {error && <p className="mensaje-error" role="alert">{error}</p>}
    </form>
  );
}
