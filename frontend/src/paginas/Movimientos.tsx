// Pantalla de movimientos (RF-04, RF-05, RF-14, RF-16): registrar ingresos y egresos,
// ver el historial con filtros, corregir, anular y reactivar.
//
// El historial muestra TODO (también transferencias, cargos y ajustes, y los anulados:
// CA-13), pero aquí solo se registran y corrigen ingresos y egresos. Las transferencias
// se anulan junto con sus cargos desde su propia pantalla (RN-38).
// Las reglas (cuenta archivada, categoría desactivada o de otro tipo, monto > 0...)
// las decide la API y esta pantalla muestra su mensaje.
//
// v2 (D-30): un ingreso tiene la casilla «Aplicar mi plan de distribución». Viene
// marcada según la categoría (la casilla «Repartir» de Categorías) y se puede
// cambiar antes de guardar. El bombillo 💡 explica cómo se va a repartir.
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router";
import { AvisoSinCuentas } from "../componentes/AvisoSinCuentas";

import { listarCategorias } from "../api/categorias";
import { ErrorApi } from "../api/cliente";
import { listarCuentas } from "../api/cuentas";
import {
  anularMovimiento,
  corregirMovimiento,
  listarMovimientos,
  reactivarMovimiento,
  registrarMovimiento,
} from "../api/movimientos";
import { listarBolsillos } from "../api/bolsillos";
import { listarPlanes } from "../api/planes";
import type {
  Bolsillo,
  Cuenta,
  EstadoMovimiento,
  FiltroHistorial,
  Movimiento,
  Plan,
  RamaCategoria,
  RespuestaMovimiento,
  TipoMovimiento,
} from "../api/tipos";
import { Ayuda } from "../componentes/Ayuda";
import { CampoDinero } from "../componentes/CampoDinero";
import { TextoConEnlaces } from "../componentes/TextoConEnlaces";
import { SelectorCategoria } from "../componentes/SelectorCategoria";
import { bolsillosParaPagar, naturalezaDeCategoria, ramasUtilizables } from "../util/categorias";
import { CAMPOS_MOVIMIENTO, EXPLICACION, explicacionDePorcion } from "../util/explicaciones";
import { dineroParaCampo, dineroParaEnviar, esDineroValido, formatearDinero, formatearFecha, formatearPorcentaje, hoy } from "../util/formato";
import { accionesPermitidas, avisoDeFecha, montoConSigno, NOMBRES_TIPO_MOVIMIENTO, nombreTipo } from "../util/movimientos";

function mensajeDe(e: unknown): string {
  return e instanceof ErrorApi ? e.message : "Ocurrió un error inesperado.";
}

/** Cuentas y categorías: para los formularios y los filtros. Se piden una vez al abrir. */
interface Catalogos {
  cuentas: Cuenta[];   // también las archivadas (para filtrar el historial)
  categorias: { INGRESO: RamaCategoria[]; EGRESO: RamaCategoria[] };   // también las desactivadas
  plan: Plan | null;   // v2 (D-30): el plan en uso, para explicar cómo se reparte un ingreso
  bolsillos: Bolsillo[];   // v2 (D-35): los activos, para pagar un gasto con uno de ellos
}

// v2 (rediseño, fase 3): el formulario de registrar está siempre abierto arriba; ya no hay modo "cerrado".
type Formulario =
  | { modo: "nuevo"; tipo?: "INGRESO" | "EGRESO"; idCuenta?: number }
  | { modo: "corregir"; movimiento: Movimiento };

export function Movimientos() {
  const [catalogos, setCatalogos] = useState<Catalogos | null>(null);
  const [filtro, setFiltro] = useState<FiltroHistorial>({});
  const [movimientos, setMovimientos] = useState<Movimiento[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formulario, setFormulario] = useState<Formulario>({ modo: "nuevo" });
  const [vuelta, setVuelta] = useState(0);   // cambia para dejar el formulario nuevo en blanco otra vez
  const [ocupado, setOcupado] = useState<number | null>(null);   // movimiento con una acción en curso
  const [resultado, setResultado] = useState<RespuestaMovimiento | null>(null);   // v2: reparto de la última acción

  useEffect(() => {
    Promise.all([listarCuentas(true), listarCategorias("INGRESO", true), listarCategorias("EGRESO", true), listarPlanes(),
                 listarBolsillos()])
      .then(([cuentas, ingreso, egreso, planes, bolsillos]) => setCatalogos({
        cuentas, categorias: { INGRESO: ingreso, EGRESO: egreso }, plan: planes.find((p) => p.en_uso) ?? null, bolsillos,
      }))
      .catch((e: unknown) => setError(mensajeDe(e)));
  }, []);

  async function cargar() {
    setCargando(true);
    try {
      setMovimientos(await listarMovimientos(filtro));
    } catch (e) {
      setError(mensajeDe(e));   // por ejemplo: "La fecha inicial no puede ser posterior a la fecha final."
      setMovimientos([]);
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    void cargar();
  }, [filtro]);

  // v2 (rediseño): el botón «Registrar» del menú llega con ?nuevo=INGRESO o ?nuevo=EGRESO.
  // Se abre el formulario con ese tipo y se quita el parámetro, para que un segundo clic lo vuelva a abrir.
  // Desde Cuentas también llega &cuenta=ID («Registrar un ingreso» en una cuenta en negativo).
  const [parametros, setParametros] = useSearchParams();
  const nuevo = parametros.get("nuevo");
  const cuentaPedida = Number(parametros.get("cuenta")) || undefined;
  useEffect(() => {
    if (nuevo === "INGRESO" || nuevo === "EGRESO") {
      abrirFormulario({ modo: "nuevo", tipo: nuevo, idCuenta: cuentaPedida });
      setParametros({}, { replace: true });
    }
  }, [nuevo]);

  function abrirFormulario(nuevo: Formulario) {
    setError(null);
    setResultado(null);
    setFormulario(nuevo);
    setVuelta((v) => v + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });   // el formulario está arriba (por ejemplo, al corregir)
  }

  /** Después de guardar o cancelar: el formulario queda en blanco para registrar otro. */
  function formularioEnBlanco(tipo?: "INGRESO" | "EGRESO") {
    setFormulario({ modo: "nuevo", tipo });
    setVuelta((v) => v + 1);
  }

  async function cambiarEstado(m: Movimiento) {
    setError(null);
    setResultado(null);
    setOcupado(m.id_movimiento);
    try {
      setResultado(m.estado === "VIGENTE"
        ? await anularMovimiento(m.id_movimiento)
        : await reactivarMovimiento(m.id_movimiento));
      await cargar();
    } catch (e) {
      setError(mensajeDe(e));   // por ejemplo: "La cuenta está archivada: no admite movimientos."
    } finally {
      setOcupado(null);
    }
  }

  async function alGuardar(respuesta: RespuestaMovimiento) {
    // Se conserva el tipo: quien registra varios gastos seguidos no tiene que volver a elegir «Egreso».
    formularioEnBlanco(respuesta.movimiento.tipo === "INGRESO" ? "INGRESO" : "EGRESO");
    setResultado(respuesta);
    await cargar();
  }

  if (catalogos === null) {
    return error ? <p className="mensaje-error" role="alert">{error}</p> : <p className="cargando">Cargando…</p>;
  }

  return (
    <section>
      <h1>Movimientos</h1>

      <FormularioMovimiento
        key={vuelta}
        movimiento={formulario.modo === "corregir" ? formulario.movimiento : null}
        tipoInicial={formulario.modo === "nuevo" ? formulario.tipo : undefined}
        cuentaInicial={formulario.modo === "nuevo" ? formulario.idCuenta : undefined}
        catalogos={catalogos}
        alGuardar={alGuardar}
        alCancelar={() => formularioEnBlanco(formulario.modo === "nuevo" ? formulario.tipo : undefined)}
      />

      {resultado && <ResultadoReparto respuesta={resultado} alCerrar={() => setResultado(null)} />}

      <h2 className="titulo-historial">Historial</h2>
      <Filtros catalogos={catalogos} activos={contarFiltros(filtro)}
               alAplicar={(f) => { setError(null); setFiltro(f); }} />

      {error && <p className="mensaje-error" role="alert">{error}</p>}

      {cargando ? (
        <p className="cargando">Cargando…</p>
      ) : movimientos.length === 0 ? (
        <p className="vacio">No hay movimientos con estos filtros.</p>
      ) : (
        <>
          <p className="ayuda">{movimientos.length === 1 ? "1 movimiento" : `${movimientos.length} movimientos`}</p>
          <ul className="tarjeta lista-movimientos">
            {movimientos.map((m) => (
              <FilaMovimiento
                key={m.id_movimiento}
                movimiento={m}
                ocupado={ocupado === m.id_movimiento}
                alCorregir={() => abrirFormulario({ modo: "corregir", movimiento: m })}
                alCambiarEstado={() => void cambiarEstado(m)}
              />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Una fila del historial
// ---------------------------------------------------------------------------

interface PropiedadesFila {
  movimiento: Movimiento;
  ocupado: boolean;
  alCorregir: () => void;
  alCambiarEstado: () => void;
}

function FilaMovimiento({ movimiento: m, ocupado, alCorregir, alCambiarEstado }: PropiedadesFila) {
  const acciones = accionesPermitidas(m);
  const anulado = m.estado === "ANULADO";
  const signo = montoConSigno(m);
  const claseMonto = signo.startsWith("+") ? "positivo" : signo.startsWith("−") ? "negativo" : "";
  const cuentas = m.tipo === "TRANSFERENCIA" ? `${m.nombre_cuenta} → ${m.nombre_cuenta_destino}` : m.nombre_cuenta;

  return (
    <li className={anulado ? "movimiento anulado" : "movimiento"}>
      <div className="movimiento-datos">
        <span className="movimiento-titulo">
          {m.descripcion || m.nombre_categoria || nombreTipo(m)}
          {anulado && <span className="etiqueta">Anulado</span>}
        </span>
        <span className="ayuda">
          {formatearFecha(m.fecha)} · {nombreTipo(m)}
          {m.nombre_categoria && m.descripcion ? ` · ${m.nombre_categoria}` : ""} · {cuentas}
          {m.nombre_bolsillo ? ` · del bolsillo «${m.nombre_bolsillo}»` : ""}
        </span>
      </div>
      <span className={`movimiento-monto ${claseMonto}`}>{signo}</span>
      <span className="acciones">
        {acciones.corregir && (
          <button type="button" className="boton-enlace" onClick={alCorregir} disabled={ocupado}>
            Corregir
          </button>
        )}
        {acciones.anularOReactivar && (
          <button type="button" className="boton-enlace" onClick={alCambiarEstado} disabled={ocupado}>
            {anulado ? "Reactivar" : "Anular"}
          </button>
        )}
      </span>
    </li>
  );
}

// ---------------------------------------------------------------------------
// Filtros del historial
// v2 (rediseño, fase 3): van plegados en una sola línea («Filtrar el historial»),
// para que no se confundan con el formulario de registrar. Se despliegan al tocarla.
// ---------------------------------------------------------------------------

/** Cuántos filtros están en uso (los que tienen valor). */
function contarFiltros(filtro: FiltroHistorial): number {
  return Object.values(filtro).filter((v) => v !== undefined && v !== "").length;
}

interface PropiedadesFiltros {
  catalogos: Catalogos;
  activos: number;
  alAplicar: (f: FiltroHistorial) => void;
}

function Filtros({ catalogos, activos, alAplicar }: PropiedadesFiltros) {
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [idCuenta, setIdCuenta] = useState<number | "">("");
  const [tipo, setTipo] = useState<TipoMovimiento | "">("");
  const [idCategoria, setIdCategoria] = useState<number | "">("");
  const [estado, setEstado] = useState<EstadoMovimiento | "">("");

  // Con un tipo elegido, solo sus categorías; sin tipo, todas (egresos primero).
  const ramas =
    tipo === "INGRESO" ? catalogos.categorias.INGRESO
    : tipo === "EGRESO" ? catalogos.categorias.EGRESO
    : [...catalogos.categorias.EGRESO, ...catalogos.categorias.INGRESO];

  function aplicar(evento: FormEvent) {
    evento.preventDefault();
    alAplicar({
      desde: desde || undefined,
      hasta: hasta || undefined,
      id_cuenta: idCuenta === "" ? undefined : idCuenta,
      tipo: tipo || undefined,
      id_categoria: idCategoria === "" ? undefined : idCategoria,
      estado: estado || undefined,
    });
  }

  function limpiar() {
    setDesde("");
    setHasta("");
    setIdCuenta("");
    setTipo("");
    setIdCategoria("");
    setEstado("");
    alAplicar({});
  }

  return (
    <details className="tarjeta filtros">
      <summary>
        Filtrar el historial
        <span className="ayuda">{activos === 0 ? " · mostrando todo" : ` · ${activos} ${activos === 1 ? "filtro" : "filtros"} en uso`}</span>
      </summary>
    <form onSubmit={aplicar}>
      <div className="campos">
        <label>
          Desde
          <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} />
        </label>
        <label>
          Hasta
          <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} />
        </label>
        <label>
          Cuenta
          <select value={idCuenta} onChange={(e) => setIdCuenta(e.target.value === "" ? "" : Number(e.target.value))}>
            <option value="">Todas</option>
            {catalogos.cuentas.map((c) => (
              <option key={c.id_cuenta} value={c.id_cuenta}>
                {c.nombre}{c.activa ? "" : " (archivada)"}
              </option>
            ))}
          </select>
        </label>
        <label>
          Tipo
          <select value={tipo} onChange={(e) => { setTipo(e.target.value as TipoMovimiento | ""); setIdCategoria(""); }}>
            <option value="">Todos</option>
            {Object.entries(NOMBRES_TIPO_MOVIMIENTO).map(([valor, texto]) => (
              <option key={valor} value={valor}>{texto}</option>
            ))}
          </select>
        </label>
        <SelectorCategoria etiqueta="Categoría" ramas={ramas} valor={idCategoria}
                           alCambiar={setIdCategoria} opcionVacia="Todas" />
        <label>
          Estado
          <select value={estado} onChange={(e) => setEstado(e.target.value as EstadoMovimiento | "")}>
            <option value="">Vigentes y anulados</option>
            <option value="VIGENTE">Solo vigentes</option>
            <option value="ANULADO">Solo anulados</option>
          </select>
        </label>
      </div>
      <div className="acciones">
        <button type="submit">Filtrar</button>
        <button type="button" className="boton-secundario" onClick={limpiar}>Quitar filtros</button>
      </div>
    </form>
    </details>
  );
}

// ---------------------------------------------------------------------------
// v2 (D-25): cómo quedó repartido el ingreso después de la última acción
// ---------------------------------------------------------------------------

function ResultadoReparto({ respuesta, alCerrar }: { respuesta: RespuestaMovimiento; alCerrar: () => void }) {
  const { reparto, avisos } = respuesta;
  if (reparto.length === 0 && avisos.length === 0) return null;
  const aplicado = reparto.some((r) => r.aplicado);
  return (
    <div className="tarjeta resultado-reparto" role="status">
      {reparto.length > 0 && (
        <>
          <h2>{aplicado ? "Así se repartió el ingreso" : "Se deshizo el reparto del ingreso"}</h2>
          <table className="tabla">
            <thead>
              <tr><th>Porción</th><th>Va a <Ayuda explicacion={EXPLICACION.va_a} /></th><th className="numero">Monto</th></tr>
            </thead>
            <tbody>
              {reparto.map((r) => (
                <tr key={r.id_porcion}>
                  <td>
                    {r.nombre_porcion} ({formatearPorcentaje(r.porcentaje)})
                    <Ayuda explicacion={explicacionDePorcion(r.nombre_porcion, r.naturaleza)} />
                  </td>
                  <td>{r.nombre_bolsillo ? `Bolsillo «${r.nombre_bolsillo}»` : "Para gastar"}</td>
                  <td className="numero">{formatearDinero(r.monto)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!aplicado && <p className="ayuda">Lo que se había sumado a los bolsillos se restó.</p>}
          {aplicado && (
            <p className="ayuda">
              ¿Los porcentajes no le sirven? Haga clic en{" "}
              <Link to="/planes?editar=en-uso" className="enlace-pantalla">Editar mi plan →</Link>{" "}
              para cambiarlos. Cuentan desde el próximo ingreso: este reparto se queda como está.
            </p>
          )}
        </>
      )}
      {avisos.map((a) => <p key={a} className="aviso"><TextoConEnlaces texto={a} /></p>)}
      <button type="button" className="boton-enlace" onClick={alCerrar}>Cerrar</button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// v2 (D-35): «¿De dónde sale este dinero?» en un gasto
// ---------------------------------------------------------------------------

interface PropiedadesOrigen {
  movimiento: Movimiento | null;
  bolsillos: Bolsillo[];
  conBolsillo: boolean;
  idBolsillo: number | "";
  alElegirOrigen: (conBolsillo: boolean) => void;
  alElegirBolsillo: (id: number | "") => void;
}

/**
 * De su presupuesto del mes (cuenta en «Para vivir» o «Para disfrutar», según la categoría)
 * o de un bolsillo (el bolsillo baja y no cuenta en el presupuesto). Al corregir no se cambia:
 * se muestra de dónde salió.
 */
function OrigenDelGasto({ movimiento, bolsillos, conBolsillo, idBolsillo, alElegirOrigen, alElegirBolsillo }: PropiedadesOrigen) {
  if (movimiento !== null) {
    return (
      <p className="ayuda">
        {movimiento.id_bolsillo != null
          ? <>Este gasto salió del bolsillo <strong>«{movimiento.nombre_bolsillo}»</strong>.</>
          : <>Este gasto salió de su presupuesto del mes.</>}
        {" "}Eso no se cambia al corregir: si se equivocó, anúlelo y regístrelo de nuevo.
      </p>
    );
  }
  const disponibles = bolsillosParaPagar(bolsillos);
  return (
    <fieldset className="origenes">
      <legend>¿De dónde sale este dinero?</legend>
      <label className="opcion-origen">
        <input type="radio" name="origen-gasto" checked={!conBolsillo} onChange={() => alElegirOrigen(false)} />
        <span className="texto-origen">
          <strong>De mi presupuesto del mes</strong>
          <span className="ayuda">
            Los gastos de cada mes. Se descuenta de «Para vivir» o de «Para disfrutar», según la categoría.
          </span>
        </span>
      </label>
      <label className={`opcion-origen${disponibles.length === 0 ? " sin-dinero" : ""}`}>
        <input type="radio" name="origen-gasto" checked={conBolsillo} disabled={disponibles.length === 0}
               onChange={() => alElegirOrigen(true)} />
        <span className="texto-origen">
          <strong>De un bolsillo</strong>
          <span className="ayuda">
            {disponibles.length === 0
              ? "No tiene bolsillos con dinero."
              : "Lo que venía ahorrando: una matrícula, una reparación, una enfermedad. El bolsillo baja y no toca su presupuesto del mes."}
          </span>
        </span>
      </label>
      {conBolsillo && disponibles.length > 0 && (
        <label className="campo-bolsillo">
          Bolsillo
          <select aria-label="Bolsillo" value={idBolsillo} required
                  onChange={(e) => alElegirBolsillo(e.target.value === "" ? "" : Number(e.target.value))}>
            <option value="">Elija un bolsillo</option>
            {disponibles.map((b) => (
              <option key={b.id_bolsillo} value={b.id_bolsillo}>
                {b.nombre} — tiene {formatearDinero(b.valor_actual)}
              </option>
            ))}
          </select>
        </label>
      )}
    </fieldset>
  );
}

// ---------------------------------------------------------------------------
// v2 (D-30): «Aplicar mi plan de distribución» en un ingreso
// ---------------------------------------------------------------------------

/** true si la categoría (o su raíz) está marcada «Repartir» en Categorías: es la sugerencia. */
function categoriaSeReparte(ramas: RamaCategoria[], id: number): boolean {
  const rama = ramas.find((r) => r.id_categoria === id || r.subcategorias.some((s) => s.id_categoria === id));
  return rama?.se_reparte ?? false;
}

/** "55 % Necesidades, 10 % Educación, ..." */
function resumenPlan(plan: Plan): string {
  return plan.porciones.map((p) => `${formatearPorcentaje(p.porcentaje)} ${p.nombre}`).join(", ");
}

interface PropiedadesCasilla {
  plan: Plan | null;
  marcada: boolean;
  alCambiar: (marcada: boolean) => void;
}

function CasillaPlan({ plan, marcada, alCambiar }: PropiedadesCasilla) {
  const explicacion = {
    titulo: "Aplicar mi plan de distribución",
    texto: plan
      ? `Si la marca, este ingreso se reparte con su plan «${plan.nombre}»: ${resumenPlan(plan)}. ` +
        "Las porciones de reserva se guardan solas en sus bolsillos; las de necesidades y ocio quedan para " +
        "gastar en el mes. Si no la marca, el ingreso entra completo a «Sin asignar». Viene marcada según " +
        "la categoría (casilla «Repartir» en «Categorías»), pero puede cambiarla en cada ingreso."
      : "Reparte el ingreso con su plan de distribución. Todavía no tiene un plan en uso: haga clic en «Planes» para elegir uno.",
  };
  return (
    <div className="casilla-plan">
      <label className="casilla">
        <input type="checkbox" checked={marcada} onChange={(e) => alCambiar(e.target.checked)} />
        Aplicar mi plan de distribución
      </label>
      <Ayuda explicacion={explicacion} />
      <p className="ayuda">
        {!plan
          ? <TextoConEnlaces texto="No tiene un plan en uso: aunque la marque, el ingreso no se repartirá. Haga clic en «Planes» para elegir uno." />
          : marcada
            ? `Se repartirá con «${plan.nombre}»: ${resumenPlan(plan)}.`
            : "No se reparte: el ingreso entra completo a «Sin asignar»."}
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Registrar o corregir un ingreso o egreso
// ---------------------------------------------------------------------------

interface PropiedadesFormulario {
  movimiento: Movimiento | null;   // null = movimiento nuevo
  tipoInicial?: "INGRESO" | "EGRESO";   // v2: el tipo elegido en «Registrar» del menú
  cuentaInicial?: number;               // v2: la cuenta, si se llegó desde Cuentas
  catalogos: Catalogos;
  alGuardar: (respuesta: RespuestaMovimiento) => Promise<void>;
  alCancelar: () => void;
}

function FormularioMovimiento({ movimiento, tipoInicial, cuentaInicial, catalogos, alGuardar, alCancelar }: PropiedadesFormulario) {
  const [tipo, setTipo] = useState<"INGRESO" | "EGRESO">(
    movimiento ? (movimiento.tipo === "INGRESO" ? "INGRESO" : "EGRESO") : (tipoInicial ?? "EGRESO"));
  const [idCuenta, setIdCuenta] = useState<number | "">(movimiento?.id_cuenta ?? cuentaInicial ?? "");
  const [idCategoria, setIdCategoria] = useState<number | "">(movimiento?.id_categoria ?? "");
  const [monto, setMonto] = useState(movimiento ? dineroParaCampo(movimiento.monto) : "");
  const [fecha, setFecha] = useState(movimiento?.fecha ?? hoy());
  const [descripcion, setDescripcion] = useState(movimiento?.descripcion ?? "");
  const [aplicarPlan, setAplicarPlan] = useState(movimiento?.aplicar_plan ?? false);   // v2 (D-30)
  // v2 (D-35): de dónde sale el dinero de un gasto. "" = de su presupuesto del mes.
  const [idBolsillo, setIdBolsillo] = useState<number | "">(movimiento?.id_bolsillo ?? "");
  const [conBolsillo, setConBolsillo] = useState(movimiento?.id_bolsillo != null);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const formularioRef = useRef<HTMLFormElement>(null);

  // El formulario está arriba; "Corregir" puede estar muy abajo en el historial.
  useEffect(() => {
    formularioRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  // Solo lo que se puede usar: cuentas activas y categorías activas del tipo elegido.
  // Al corregir, también la cuenta y la categoría que ya tiene: la API conserva una categoría
  // desactivada si no cambia, y dice si la cuenta archivada impide corregir.
  const cuentas = catalogos.cuentas.filter((c) => c.activa || c.id_cuenta === movimiento?.id_cuenta);
  const ramas = ramasUtilizables(catalogos.categorias[tipo], movimiento?.id_categoria);
  const avisoFecha = avisoDeFecha(tipo, fecha, hoy());   // v2: en qué presupuesto cuenta si la fecha es de otro mes

  /** v2 (D-30): al elegir la categoría de un ingreso, la casilla toma la sugerencia de la categoría. */
  function elegirCategoria(id: number | "") {
    setIdCategoria(id);
    if (tipo === "INGRESO" && id !== "") setAplicarPlan(categoriaSeReparte(catalogos.categorias.INGRESO, id));
    // v2 (D-35): una categoría «No cuenta» suele pagarse con un bolsillo; se sugiere (se puede cambiar).
    if (tipo === "EGRESO" && id !== "" && movimiento === null) {
      setConBolsillo(naturalezaDeCategoria(catalogos.categorias.EGRESO, id) === "NINGUNA");
    }
  }

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (!esDineroValido(monto)) {
      setError("Escriba el monto solo con números, sin puntos de miles. Por ejemplo: 150000,50");
      return;
    }
    if (idCuenta === "" || idCategoria === "") return;   // el navegador ya lo exige (required)
    if (tipo === "EGRESO" && conBolsillo && idBolsillo === "") {
      setError("Elija el bolsillo del que sale el dinero.");
      return;
    }
    setError(null);
    setEnviando(true);   // evita el doble envío
    const bolsillo = tipo === "EGRESO" && conBolsillo && idBolsillo !== "" ? idBolsillo : null;
    const datos = { id_cuenta: idCuenta, id_categoria: idCategoria, monto: dineroParaEnviar(monto), fecha, descripcion,
                    ...(tipo === "INGRESO" ? { aplicar_plan: aplicarPlan } : { id_bolsillo: bolsillo }) };
    try {
      await alGuardar(movimiento
        ? await corregirMovimiento(movimiento.id_movimiento, datos)
        : await registrarMovimiento(tipo, datos));
    } catch (e) {
      setError(mensajeDe(e));
      setEnviando(false);
    }
  }

  // v2 (rediseño): sin cuentas activas no hay de dónde elegir; se explica qué falta.
  if (movimiento === null && cuentas.length === 0) {
    return <AvisoSinCuentas />;
  }

  return (
    <form ref={formularioRef} className="tarjeta formulario-ancho" onSubmit={enviar}>
      <h2>{movimiento ? `Corregir ${tipo === "INGRESO" ? "ingreso" : "egreso"}` : "Registrar movimiento"}</h2>

      {movimiento === null && (
        <div className="pestanas" role="tablist">
          {(["EGRESO", "INGRESO"] as const).map((t) => (
            <button key={t} type="button" role="tab" aria-selected={tipo === t}
                    className={tipo === t ? "pestana activa" : "pestana"}
                    onClick={() => { setTipo(t); setIdCategoria(""); }}>
              {t === "EGRESO" ? "Egreso" : "Ingreso"}
            </button>
          ))}
        </div>
      )}

      <div className="campos">
        <label>
          <span>Cuenta<Ayuda explicacion={CAMPOS_MOVIMIENTO[tipo].cuenta} /></span>
          <select aria-label="Cuenta" value={idCuenta} required onChange={(e) => setIdCuenta(e.target.value === "" ? "" : Number(e.target.value))}>
            <option value="">Elija una cuenta</option>
            {cuentas.map((c) => (
              <option key={c.id_cuenta} value={c.id_cuenta}>
                {c.nombre}{c.activa ? "" : " (archivada)"}
              </option>
            ))}
          </select>
        </label>
        <SelectorCategoria etiqueta="Categoría" ramas={ramas} valor={idCategoria} alCambiar={elegirCategoria}
                           explicacion={CAMPOS_MOVIMIENTO[tipo].categoria} />
        {movimiento?.id_bolsillo != null ? (
          <p className="campo-fijo">
            <span>Monto</span>
            <strong>{formatearDinero(movimiento.monto)}</strong>
            <span className="ayuda">No se cambia: salió de un bolsillo. Si se equivocó, anule este gasto (el dinero vuelve al bolsillo) y regístrelo de nuevo.</span>
          </p>
        ) : (
          <CampoDinero etiqueta="Monto" valor={monto} alCambiar={setMonto} explicacion={CAMPOS_MOVIMIENTO[tipo].monto} />
        )}
        <label>
          Fecha
          <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} required />
          {avisoFecha && <span className="ayuda aviso-fecha">{avisoFecha}</span>}
        </label>
        <label className="campo-ancho">
          <span>Descripción (opcional)<Ayuda explicacion={CAMPOS_MOVIMIENTO[tipo].descripcion} /></span>
          <input type="text" aria-label="Descripción (opcional)" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
        </label>
      </div>
      {tipo === "INGRESO" && (
        <CasillaPlan plan={catalogos.plan} marcada={aplicarPlan} alCambiar={setAplicarPlan} />
      )}
      {tipo === "EGRESO" && (
        <OrigenDelGasto movimiento={movimiento} bolsillos={catalogos.bolsillos} conBolsillo={conBolsillo}
                        idBolsillo={idBolsillo} alElegirOrigen={setConBolsillo} alElegirBolsillo={setIdBolsillo} />
      )}
      {movimiento && <p className="ayuda">El tipo no se puede cambiar. Si se equivocó de tipo, anule este y registre otro.</p>}
      {error && <p className="mensaje-error" role="alert">{error}</p>}
      <div className="acciones">
        <button type="submit" disabled={enviando}>{enviando ? "Guardando…" : "Guardar"}</button>
        <button type="button" className="boton-secundario" onClick={alCancelar} disabled={enviando}>
          {movimiento ? "Cancelar" : "Limpiar"}
        </button>
      </div>
    </form>
  );
}
