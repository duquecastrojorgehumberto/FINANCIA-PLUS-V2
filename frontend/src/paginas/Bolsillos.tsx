// Pantalla de bolsillos y metas (RF-08, RF-09, RF-10, RF-12).
//
// Un bolsillo es una reserva virtual: no está en ninguna cuenta (D-10). El usuario
// escribe directamente cuánto tiene apartado (RN-42); cada cambio queda en el
// historial (RN-44) y no es un ingreso ni un gasto (RN-47). Lo reservado se resta
// del "disponible" en el Resumen.
//
// v2 (D-26): "Agregar dinero" suma un monto al valor actual (por ejemplo, parte de un
// regalo); también queda en el historial. Los bolsillos del plan de distribución se
// llenan solos al registrar un ingreso que se reparte (D-25).
//
// v2 (D-32): "Agregar dinero" pregunta «¿De dónde sale?»: del dinero sin asignar, o de lo
// que queda para vivir o para disfrutar este mes (ese presupuesto baja). Nunca más de lo que hay.
//
// v2 (D-29): un bolsillo puede tener subbolsillos (se muestran debajo de él). Con
// porcentajes, lo que llega al principal se reparte entre ellos. "Pasar a otro bolsillo"
// traslada dinero. Un bolsillo con aporte mensual recibe ese monto al cerrar cada mes.
//
// Es una META si tiene monto objetivo (D-08). El progreso lo calcula la API (RN-48)
// y aquí solo se dibuja la barra.
import { useEffect, useState, type FormEvent } from "react";

import {
  aportarBolsillo,
  archivarBolsillo,
  cambiarValor,
  crearBolsillo,
  definirPorcentajes,
  editarBolsillo,
  historialBolsillo,
  listarBolsillos,
  reactivarBolsillo,
  trasladarBolsillo,
} from "../api/bolsillos";
import { ErrorApi } from "../api/cliente";
import { consultarMesConPlan } from "../api/distribucion";
import type { Bolsillo, MesConPlan, OrigenAporte, ValorBolsillo } from "../api/tipos";
import { Ayuda } from "../componentes/Ayuda";
import { CampoDinero } from "../componentes/CampoDinero";
import { coloresPorId } from "../graficos/colores";
import { prepararMetas } from "../graficos/datos";
import { ProgresoMetas } from "../graficos/ProgresoMetas";
import {
  dineroParaCampo,
  dineroParaEnviar,
  esDineroValido,
  formatearDinero,
  formatearFecha,
  formatearFechaHora,
  formatearPorcentaje,
} from "../util/formato";
import { EXPLICACION } from "../util/explicaciones";
import { opcionesDeOrigen } from "../util/origenes";
import { esPorcentajeValido, porcentajeParaEnviar, sumarPorcentajes } from "../util/planes";

function mensajeDe(e: unknown): string {
  return e instanceof ErrorApi ? e.message : "Ocurrió un error inesperado.";
}

const MENSAJE_MONTO = "Escriba los montos solo con números, sin puntos de miles. Por ejemplo: 150000,50";

type Formulario = { modo: "cerrado" } | { modo: "nuevo" } | { modo: "editar"; bolsillo: Bolsillo };

export function Bolsillos() {
  const [bolsillos, setBolsillos] = useState<Bolsillo[]>([]);
  const [verArchivados, setVerArchivados] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formulario, setFormulario] = useState<Formulario>({ modo: "cerrado" });

  async function cargar() {
    try {
      // Siempre todos (también los archivados): el color de cada meta sigue al bolsillo por
      // orden de creación, y ese orden no debe cambiar al mostrar u ocultar los archivados.
      setBolsillos(await listarBolsillos(true));
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    void cargar();   // la casilla de archivados solo filtra lo que ya llegó: no vuelve a pedir nada
  }, []);

  function abrirFormulario(nuevo: Formulario) {
    setError(null);
    setFormulario(nuevo);
  }

  async function alGuardar() {
    setFormulario({ modo: "cerrado" });
    await cargar();
  }

  const colores = coloresPorId(bolsillos.map((b) => b.id_bolsillo));   // el mismo color en el resumen y en la tarjeta
  const metas = prepararMetas(bolsillos, colores);
  const visibles = verArchivados ? bolsillos : bolsillos.filter((b) => b.activo);
  // D-29: cada subbolsillo va justo después de su bolsillo principal.
  const mostrados = visibles
    .filter((b) => b.id_padre === null)
    .flatMap((raiz) => [raiz, ...visibles.filter((h) => h.id_padre === raiz.id_bolsillo)]);

  return (
    <section>
      <div className="titulo-con-acciones">
        <h1>Bolsillos <Ayuda explicacion={EXPLICACION.bolsillo} /></h1>
        {formulario.modo === "cerrado" && (
          <button type="button" onClick={() => abrirFormulario({ modo: "nuevo" })}>Nuevo bolsillo</button>
        )}
      </div>
      <p className="nota">
        Un bolsillo es dinero que aparta mentalmente para algo, sin moverlo de sus cuentas. Lo que reserve
        aquí se resta del <strong>disponible</strong> en el Resumen.
      </p>

      {metas.length > 0 && (
        <div className="tarjeta bloque-grafico">
          <h3>Progreso de las metas</h3>
          <ProgresoMetas filas={metas} />
        </div>
      )}

      {formulario.modo !== "cerrado" && (
        <FormularioBolsillo
          key={formulario.modo === "editar" ? formulario.bolsillo.id_bolsillo : "nuevo"}
          bolsillo={formulario.modo === "editar" ? formulario.bolsillo : null}
          principales={bolsillos.filter((b) => b.activo && b.id_padre === null)}
          alGuardar={alGuardar}
          alCancelar={() => setFormulario({ modo: "cerrado" })}
        />
      )}

      <label className="casilla">
        <input type="checkbox" checked={verArchivados} onChange={(e) => setVerArchivados(e.target.checked)} />
        Mostrar también los bolsillos archivados
      </label>

      {error && <p className="mensaje-error" role="alert">{error}</p>}

      {cargando ? (
        <p className="cargando">Cargando…</p>
      ) : mostrados.length === 0 ? (
        <p className="vacio">Todavía no tiene bolsillos. Cree el primero con "Nuevo bolsillo".</p>
      ) : (
        <div className="lista-tarjetas anchas">
          {mostrados.map((b) => (
            <TarjetaBolsillo key={b.id_bolsillo} bolsillo={b} todos={bolsillos} color={colores.get(b.id_bolsillo)}
                             alCambiar={cargar}
                             alEditar={() => abrirFormulario({ modo: "editar", bolsillo: b })} />
          ))}
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Un bolsillo
// ---------------------------------------------------------------------------

interface PropiedadesTarjeta {
  bolsillo: Bolsillo;
  todos: Bolsillo[];   // para sus subbolsillos, su principal y los destinos de un traslado
  color?: string;   // el color del bolsillo (orden de creación), igual que en "Progreso de las metas"
  alCambiar: () => Promise<void>;
  alEditar: () => void;
}

function TarjetaBolsillo({ bolsillo: b, todos, color, alCambiar, alEditar }: PropiedadesTarjeta) {
  const [cambiando, setCambiando] = useState<"valor" | "aportar" | "trasladar" | "porcentajes" | null>(null);   // formulario abierto
  const [historial, setHistorial] = useState<ValorBolsillo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function verHistorial() {
    if (historial !== null) {
      setHistorial(null);   // segundo clic: se oculta
      return;
    }
    setError(null);
    try {
      setHistorial(await historialBolsillo(b.id_bolsillo));
    } catch (e) {
      setError(mensajeDe(e));
    }
  }

  async function cambiarEstado() {
    setError(null);
    setAviso(null);
    setOcupado(true);
    try {
      if (b.activo) await archivarBolsillo(b.id_bolsillo);
      else await reactivarBolsillo(b.id_bolsillo);
      await alCambiar();
    } catch (e) {
      setError(mensajeDe(e));   // por ejemplo: "Ya tiene otro bolsillo activo con ese nombre..."
      setOcupado(false);
    }
  }

  async function alGuardarValor(registrado: boolean) {
    setCambiando(null);
    setAviso(registrado ? null : "El valor era el mismo: no se agregó nada al historial.");
    if (historial !== null) setHistorial(await historialBolsillo(b.id_bolsillo));
    await alCambiar();
  }

  async function alTerminar() {
    setCambiando(null);
    setAviso(null);
    await alCambiar();
  }

  const hijos = todos.filter((h) => h.activo && h.id_padre === b.id_bolsillo);
  const padre = todos.find((p) => p.id_bolsillo === b.id_padre);
  const clases = ["tarjeta", "bolsillo", b.activo ? "" : "archivada", padre ? "subbolsillo" : ""];
  return (
    <article className={clases.join(" ").trim()}>
      <div className="cuenta-cabecera">
        <h3>{b.nombre}</h3>
        <span className="etiqueta">{!b.activo ? "Archivado" : b.es_meta ? "Meta" : padre ? "Subbolsillo" : "Bolsillo"}</span>
      </div>
      {padre && (
        <p className="ayuda sin-margen">
          Dentro de «{padre.nombre}»{b.porcentaje && `, que le pasa el ${formatearPorcentaje(b.porcentaje)} de lo que recibe`}
        </p>
      )}
      {b.descripcion && <p className="ayuda sin-margen">{b.descripcion}</p>}
      <span className="cifra-valor">{formatearDinero(hijos.length > 0 ? b.valor_total : b.valor_actual)}</span>
      {hijos.length > 0 && (
        <p className="ayuda sin-margen">
          Propio: {formatearDinero(b.valor_actual)} · en {hijos.length === 1 ? "su subbolsillo" : `sus ${hijos.length} subbolsillos`}:{" "}
          {formatearDinero(sumarDinero(hijos.map((h) => h.valor_actual)))}
        </p>
      )}
      {b.aporte_mensual && (
        <p className="ayuda sin-margen">Recibe {formatearDinero(b.aporte_mensual)} cada mes, de las necesidades.</p>
      )}

      {b.es_meta && b.monto_objetivo !== null && b.progreso_porcentaje !== null && (
        <Progreso porcentaje={b.progreso_porcentaje} objetivo={b.monto_objetivo} fecha={b.fecha_objetivo} color={color} />
      )}

      {cambiando === "valor" && (
        <FormularioValor bolsillo={b} alGuardar={alGuardarValor} alCancelar={() => setCambiando(null)} />
      )}
      {cambiando === "aportar" && (
        <FormularioAgregar bolsillo={b} alGuardar={() => alGuardarValor(true)} alCancelar={() => setCambiando(null)} />
      )}
      {cambiando === "trasladar" && (
        <FormularioTraslado bolsillo={b} destinos={todos.filter((d) => d.activo && d.id_bolsillo !== b.id_bolsillo)}
                            alGuardar={alTerminar} alCancelar={() => setCambiando(null)} />
      )}
      {cambiando === "porcentajes" && (
        <FormularioPorcentajes padre={b} hijos={hijos} alGuardar={alTerminar} alCancelar={() => setCambiando(null)} />
      )}
      {error && <p className="mensaje-error" role="alert">{error}</p>}
      {aviso && <p className="aviso" role="status">{aviso}</p>}

      {historial !== null && (
        <ul className="historial-valores">
          {historial.map((v, i) => (
            <li key={v.registrado_en + i}>
              <span className="ayuda">{formatearFechaHora(v.registrado_en)}</span>
              <span className="numero">{formatearDinero(v.valor)}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="acciones">
        {b.activo && !cambiando && (
          <button type="button" className="boton-enlace" disabled={ocupado}
                  onClick={() => { setAviso(null); setCambiando("aportar"); }}>
            Agregar dinero
          </button>
        )}
        {b.activo && !cambiando && (
          <button type="button" className="boton-enlace" disabled={ocupado}
                  onClick={() => { setAviso(null); setCambiando("valor"); }}>
            Cambiar valor
          </button>
        )}
        {b.activo && !cambiando && (
          <button type="button" className="boton-enlace" disabled={ocupado}
                  onClick={() => { setAviso(null); setCambiando("trasladar"); }}>
            Pasar a otro bolsillo
          </button>
        )}
        {b.activo && hijos.length > 0 && !cambiando && (
          <button type="button" className="boton-enlace" disabled={ocupado}
                  onClick={() => { setAviso(null); setCambiando("porcentajes"); }}>
            Porcentajes
          </button>
        )}
        {b.activo && (
          <button type="button" className="boton-enlace" disabled={ocupado} onClick={alEditar}>Editar</button>
        )}
        <button type="button" className="boton-enlace" disabled={ocupado} onClick={() => void verHistorial()}>
          {historial === null ? "Historial" : "Ocultar historial"}
        </button>
        <button type="button" className="boton-enlace" disabled={ocupado} onClick={() => void cambiarEstado()}>
          {b.activo ? "Archivar" : "Reactivar"}
        </button>
      </div>
    </article>
  );
}

/** Barra de progreso de una meta. El porcentaje viene de la API; puede pasar de 100 (RN-48). */
interface PropiedadesProgreso {
  porcentaje: string;
  objetivo: string;
  fecha: string | null;
  color?: string;
}

function Progreso({ porcentaje, objetivo, fecha, color }: PropiedadesProgreso) {
  // Number() aquí solo decide el ANCHO de la barra (un dibujo), no un valor de dinero.
  const ancho = Math.min(100, Number(porcentaje));
  const cumplida = Number(porcentaje) >= 100;
  return (
    <div className="progreso">
      <div className="barra" role="progressbar" aria-valuenow={ancho} aria-valuemin={0} aria-valuemax={100}
           aria-label={`Progreso: ${formatearPorcentaje(porcentaje)}`}>
        <div className="relleno" style={{ width: `${ancho}%`, background: color }} />
      </div>
      <span className="ayuda">
        {cumplida ? "¡Meta cumplida! " : ""}
        {formatearPorcentaje(porcentaje)} de {formatearDinero(objetivo)}
        {fecha && ` · para el ${formatearFecha(fecha)}`}
      </span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Cambiar el valor (RN-42: se escribe el valor nuevo)
// ---------------------------------------------------------------------------

interface PropiedadesValor {
  bolsillo: Bolsillo;
  alGuardar: (registrado: boolean) => Promise<void>;
  alCancelar: () => void;
}

function FormularioValor({ bolsillo, alGuardar, alCancelar }: PropiedadesValor) {
  const [valor, setValor] = useState(dineroParaCampo(bolsillo.valor_actual));
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (!esDineroValido(valor)) {
      setError(MENSAJE_MONTO);
      return;
    }
    setError(null);
    setEnviando(true);
    try {
      const { registrado } = await cambiarValor(bolsillo.id_bolsillo, dineroParaEnviar(valor));
      await alGuardar(registrado);
    } catch (e) {
      setError(mensajeDe(e));
      setEnviando(false);
    }
  }

  return (
    <form className="formulario-cargo" onSubmit={enviar}>
      <CampoDinero etiqueta="¿Cuánto tiene ahora en este bolsillo?" valor={valor} alCambiar={setValor}
                   ayuda="el total, no lo que agrega" />
      {error && <p className="mensaje-error" role="alert">{error}</p>}
      <div className="acciones">
        <button type="submit" disabled={enviando}>{enviando ? "Guardando…" : "Guardar valor"}</button>
        <button type="button" className="boton-secundario" onClick={alCancelar} disabled={enviando}>Cancelar</button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------
// v2 (D-26 y D-32): agregar dinero, diciendo de dónde sale
// ---------------------------------------------------------------------------

interface PropiedadesAgregar {
  bolsillo: Bolsillo;
  alGuardar: () => Promise<void>;
  alCancelar: () => void;
}

function FormularioAgregar({ bolsillo, alGuardar, alCancelar }: PropiedadesAgregar) {
  const [monto, setMonto] = useState("");
  const [mes, setMes] = useState<MesConPlan | null>(null);
  const [origen, setOrigen] = useState<OrigenAporte | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    consultarMesConPlan().then(setMes).catch((e) => setError(mensajeDe(e)));
  }, []);

  const opciones = mes ? opcionesDeOrigen(mes) : [];

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (!esDineroValido(monto)) {
      setError(MENSAJE_MONTO);
      return;
    }
    if (origen === null) {
      setError("Elija de dónde sale el dinero.");
      return;
    }
    setError(null);
    setEnviando(true);
    try {
      await aportarBolsillo(bolsillo.id_bolsillo, dineroParaEnviar(monto), origen);
      await alGuardar();
    } catch (e) {
      setError(mensajeDe(e));   // por ejemplo: "No tiene tanto dinero sin asignar: tiene $ 50.000..."
      setEnviando(false);
    }
  }

  return (
    <form className="formulario-cargo" onSubmit={enviar}>
      <CampoDinero etiqueta="¿Cuánto quiere agregar?" valor={monto} alCambiar={setMonto}
                   ayuda="se suma a lo que ya tiene" />
      <fieldset className="origenes">
        <legend>¿De dónde sale este dinero?</legend>
        {mes === null && !error && <p className="ayuda">Cargando…</p>}
        {opciones.map((o) => {
          const vacio = o.hay === "0.00";
          return (
            <label key={o.origen} className={`opcion-origen${vacio ? " sin-dinero" : ""}`}>
              <input type="radio" name="origen" value={o.origen} checked={origen === o.origen} disabled={vacio}
                     onChange={() => setOrigen(o.origen)} />
              <span className="texto-origen">
                <span className="nombre-origen">
                  <strong>{o.nombre}</strong> ·{" "}
                  {vacio ? "no tiene dinero aquí" : <>tiene <span className="sin-cortar">{formatearDinero(o.hay)}</span></>}
                </span>
                <span className="ayuda">{o.explicacion}</span>
              </span>
            </label>
          );
        })}
        <p className="ayuda">Para sacarlo de otro bolsillo, use «Pasar a otro bolsillo» en ese bolsillo.</p>
      </fieldset>
      {error && <p className="mensaje-error" role="alert">{error}</p>}
      <div className="acciones">
        <button type="submit" disabled={enviando}>{enviando ? "Guardando…" : "Agregar"}</button>
        <button type="button" className="boton-secundario" onClick={alCancelar} disabled={enviando}>Cancelar</button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------
// v2 (D-29): pasar dinero a otro bolsillo
// ---------------------------------------------------------------------------

/** Suma montos de texto ("1000.50") en centavos enteros, sin float. Solo para mostrar. */
function sumarDinero(valores: string[]): string {
  const centavos = valores.reduce((total, v) => total + BigInt(v.replace(".", "")), 0n);
  const texto = centavos.toString().padStart(3, "0");
  return `${texto.slice(0, -2)}.${texto.slice(-2)}`;
}

interface PropiedadesTraslado {
  bolsillo: Bolsillo;
  destinos: Bolsillo[];
  alGuardar: () => Promise<void>;
  alCancelar: () => void;
}

function FormularioTraslado({ bolsillo, destinos, alGuardar, alCancelar }: PropiedadesTraslado) {
  const [idDestino, setIdDestino] = useState<number | "">("");
  const [monto, setMonto] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (!esDineroValido(monto)) {
      setError(MENSAJE_MONTO);
      return;
    }
    if (idDestino === "") return;   // el navegador ya lo exige (required)
    setError(null);
    setEnviando(true);
    try {
      await trasladarBolsillo(bolsillo.id_bolsillo, idDestino, dineroParaEnviar(monto));
      await alGuardar();
    } catch (e) {
      setError(mensajeDe(e));   // por ejemplo: "«Viaje» solo tiene $ 300.000 propios para pasar."
      setEnviando(false);
    }
  }

  return (
    <form className="formulario-cargo" onSubmit={enviar}>
      <label>
        Pasar a
        <select value={idDestino} required
                onChange={(e) => setIdDestino(e.target.value === "" ? "" : Number(e.target.value))}>
          <option value="">Elija un bolsillo</option>
          {destinos.map((d) => (
            <option key={d.id_bolsillo} value={d.id_bolsillo}>{d.nombre}</option>
          ))}
        </select>
      </label>
      <CampoDinero etiqueta="¿Cuánto?" valor={monto} alCambiar={setMonto}
                   ayuda={`tiene ${formatearDinero(bolsillo.valor_actual)} propios`} />
      {error && <p className="mensaje-error" role="alert">{error}</p>}
      <div className="acciones">
        <button type="submit" disabled={enviando}>{enviando ? "Guardando…" : "Pasar"}</button>
        <button type="button" className="boton-secundario" onClick={alCancelar} disabled={enviando}>Cancelar</button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------
// v2 (D-29): porcentajes entre los subbolsillos
// ---------------------------------------------------------------------------

interface PropiedadesPorcentajes {
  padre: Bolsillo;
  hijos: Bolsillo[];
  alGuardar: () => Promise<void>;
  alCancelar: () => void;
}

function FormularioPorcentajes({ padre, hijos, alGuardar, alCancelar }: PropiedadesPorcentajes) {
  const [valores, setValores] = useState<Record<number, string>>(() =>
    Object.fromEntries(hijos.map((h) => [h.id_bolsillo, h.porcentaje ? formatearPorcentaje(h.porcentaje).replace(" %", "") : ""])),
  );
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const suma = sumarPorcentajes(Object.values(valores));

  async function guardar(porcentajes: { id_bolsillo: number; porcentaje: string }[]) {
    setError(null);
    setEnviando(true);
    try {
      await definirPorcentajes(padre.id_bolsillo, porcentajes);
      await alGuardar();
    } catch (e) {
      setError(mensajeDe(e));
      setEnviando(false);
    }
  }

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (Object.values(valores).some((v) => !esPorcentajeValido(v))) {
      setError("Cada porcentaje debe ser un número mayor que 0 y máximo 100, con hasta 2 decimales.");
      return;
    }
    await guardar(hijos.map((h) => ({ id_bolsillo: h.id_bolsillo, porcentaje: porcentajeParaEnviar(valores[h.id_bolsillo]) })));
  }

  return (
    <form className="formulario-cargo" onSubmit={enviar}>
      <p className="ayuda sin-margen">Lo que llegue a «{padre.nombre}» se reparte así entre sus subbolsillos:</p>
      {hijos.map((h) => (
        <label key={h.id_bolsillo}>
          {h.nombre} (%)
          <input type="text" inputMode="decimal" className="campo-porcentaje" value={valores[h.id_bolsillo]} required
                 onChange={(e) => setValores({ ...valores, [h.id_bolsillo]: e.target.value })} />
        </label>
      ))}
      <span className={suma === "100.00" ? "ayuda" : "mensaje-error"} role="status">
        Suma: {formatearPorcentaje(suma)}{suma === "100.00" ? "" : " (debe ser 100 %)"}
      </span>
      {error && <p className="mensaje-error" role="alert">{error}</p>}
      <div className="acciones">
        <button type="submit" disabled={enviando || suma !== "100.00"}>Guardar</button>
        <button type="button" className="boton-secundario" disabled={enviando} onClick={() => void guardar([])}>
          Quitar porcentajes
        </button>
        <button type="button" className="boton-secundario" onClick={alCancelar} disabled={enviando}>Cancelar</button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Crear o editar un bolsillo
// ---------------------------------------------------------------------------

interface PropiedadesFormulario {
  bolsillo: Bolsillo | null;   // null = nuevo
  principales: Bolsillo[];     // v2 (D-29): los que pueden tener subbolsillos
  alGuardar: () => Promise<void>;
  alCancelar: () => void;
}

function FormularioBolsillo({ bolsillo: b, principales, alGuardar, alCancelar }: PropiedadesFormulario) {
  const [nombre, setNombre] = useState(b?.nombre ?? "");
  const [descripcion, setDescripcion] = useState(b?.descripcion ?? "");
  const [esMeta, setEsMeta] = useState(b?.es_meta ?? false);
  const [montoObjetivo, setMontoObjetivo] = useState(b?.monto_objetivo ? dineroParaCampo(b.monto_objetivo) : "");
  const [fechaObjetivo, setFechaObjetivo] = useState(b?.fecha_objetivo ?? "");
  const [valor, setValor] = useState("0");
  const [idPadre, setIdPadre] = useState<number | "">("");
  const [conAporte, setConAporte] = useState(b?.aporte_mensual != null);
  const [aporte, setAporte] = useState(b?.aporte_mensual ? dineroParaCampo(b.aporte_mensual) : "");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    if ((esMeta && !esDineroValido(montoObjetivo)) || (b === null && !esDineroValido(valor))
        || (conAporte && !esDineroValido(aporte))) {
      setError(MENSAJE_MONTO);
      return;
    }
    setError(null);
    setEnviando(true);
    // Sin meta: monto y fecha van en null (bolsillo genérico, D-08). La fecha solo con monto (RN-41).
    const datos = {
      nombre,
      descripcion,
      monto_objetivo: esMeta ? dineroParaEnviar(montoObjetivo) : null,
      fecha_objetivo: esMeta && fechaObjetivo ? fechaObjetivo : null,
      aporte_mensual: conAporte ? dineroParaEnviar(aporte) : null,
    };
    try {
      if (b) await editarBolsillo(b.id_bolsillo, datos);
      else await crearBolsillo({ ...datos, id_padre: idPadre === "" ? null : idPadre }, dineroParaEnviar(valor));
      await alGuardar();
    } catch (e) {
      setError(mensajeDe(e));   // por ejemplo: "Ya tiene un bolsillo activo con ese nombre."
      setEnviando(false);
    }
  }

  return (
    <form className="tarjeta formulario-ancho" onSubmit={enviar}>
      <h2>{b ? `Editar "${b.nombre}"` : "Nuevo bolsillo"}</h2>
      <div className="campos">
        <label>
          Nombre
          <input type="text" value={nombre} onChange={(e) => setNombre(e.target.value)} required />
        </label>
        <label>
          Descripción (opcional)
          <input type="text" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
        </label>
        {b === null && (
          <CampoDinero etiqueta="Valor inicial" valor={valor} alCambiar={setValor} ayuda="lo que ya tiene apartado" />
        )}
        {b === null && principales.length > 0 && (
          <label>
            Dentro de (opcional)
            <select value={idPadre} onChange={(e) => setIdPadre(e.target.value === "" ? "" : Number(e.target.value))}>
              <option value="">Ninguno: es un bolsillo principal</option>
              {principales.map((p) => (
                <option key={p.id_bolsillo} value={p.id_bolsillo}>{p.nombre}</option>
              ))}
            </select>
          </label>
        )}
      </div>

      <label className="casilla">
        <input type="checkbox" checked={conAporte} onChange={(e) => setConAporte(e.target.checked)} />
        Apartar un monto fijo cada mes (sale de las necesidades)
      </label>
      {conAporte && (
        <div className="campos">
          <CampoDinero etiqueta="Monto cada mes" valor={aporte} alCambiar={setAporte}
                       ayuda="por ejemplo, 1.500.000 al año ÷ 12 = 125000" />
        </div>
      )}

      <label className="casilla">
        <input type="checkbox" checked={esMeta} onChange={(e) => setEsMeta(e.target.checked)} />
        Es una meta (quiero llegar a un monto)
      </label>
      {esMeta && (
        <div className="campos">
          <CampoDinero etiqueta="Monto objetivo" valor={montoObjetivo} alCambiar={setMontoObjetivo} />
          <label>
            Fecha objetivo (opcional)
            <input type="date" value={fechaObjetivo} onChange={(e) => setFechaObjetivo(e.target.value)} />
          </label>
        </div>
      )}
      {b && <p className="ayuda">El valor se cambia con "Cambiar valor", para que quede en el historial.</p>}

      {error && <p className="mensaje-error" role="alert">{error}</p>}
      <div className="acciones">
        <button type="submit" disabled={enviando}>{enviando ? "Guardando…" : "Guardar"}</button>
        <button type="button" className="boton-secundario" onClick={alCancelar} disabled={enviando}>Cancelar</button>
      </div>
    </form>
  );
}
