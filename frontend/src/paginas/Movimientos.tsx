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
import { CategoriasConDibujos } from "../componentes/CategoriasConDibujos";
import { MontoGrande } from "../componentes/MontoGrande";
import { VentanaCuentaNueva } from "../componentes/VentanaCuentaNueva";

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
import { Icono } from "../componentes/Icono";
import { ImagenCategoria } from "../componentes/ImagenCategoria";
import { SelectorCategoria } from "../componentes/SelectorCategoria";
import { bolsilloDeCategoria, bolsillosParaPagar, naturalezaDeCategoria, ramasParaGasto, ramasUtilizables } from "../util/categorias";
import { CAMPOS_MOVIMIENTO, EXPLICACION, explicacionDePorcion } from "../util/explicaciones";
import { dineroParaCampo, dineroParaEnviar, esDineroValido, formatearDinero, formatearFecha, formatearPorcentaje, hoy } from "../util/formato";
import { imagenDeMovimiento } from "../util/imagenes";
import { useEsCelular } from "../util/pantalla";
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
  // v2 (diseño móvil, fase 2): en el celular, registrar es una pantalla aparte del historial. Por eso
  // allí el parámetro SÍ se queda en la dirección: el botón «Atrás» y la pestaña «Movimientos» la cierran.
  const esCelular = useEsCelular();
  const pantallaRegistrar = esCelular
    && (parametros.has("nuevo") || (parametros.has("corregir") && formulario.modo === "corregir"));
  useEffect(() => {
    if (nuevo === "INGRESO" || nuevo === "EGRESO") {
      abrirFormulario({ modo: "nuevo", tipo: nuevo, idCuenta: cuentaPedida });
      if (!esCelular) setParametros({}, { replace: true });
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
    if (esCelular) {   // vuelve al historial, desde arriba
      setParametros({}, { replace: true });
      window.scrollTo(0, 0);
    }
  }

  function corregir(m: Movimiento) {
    abrirFormulario({ modo: "corregir", movimiento: m });
    if (esCelular) setParametros({ corregir: "1" });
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

  const formularioMovimiento = (
    <FormularioMovimiento
      key={vuelta}
      movimiento={formulario.modo === "corregir" ? formulario.movimiento : null}
      tipoInicial={formulario.modo === "nuevo" ? formulario.tipo : undefined}
      cuentaInicial={formulario.modo === "nuevo" ? formulario.idCuenta : undefined}
      catalogos={catalogos}
      alCrearCuenta={(nueva) => setCatalogos({ ...catalogos, cuentas: [...catalogos.cuentas, nueva] })}
      alGuardar={alGuardar}
      alCancelar={() => formularioEnBlanco(formulario.modo === "nuevo" ? formulario.tipo : undefined)}
    />
  );
  if (pantallaRegistrar) return formularioMovimiento;

  return (
    <section>
      <h1>Movimientos</h1>

      {!esCelular && formularioMovimiento}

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
                alCorregir={() => corregir(m)}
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
      <ImagenCategoria nombre={imagenDeMovimiento(m)} />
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
// v2 (D-35, D-38): el bolsillo con el que se paga un gasto
// ---------------------------------------------------------------------------

interface PropiedadesOrigen {
  movimiento: Movimiento | null;
  bolsillos: Bolsillo[];
  conBolsillo: boolean;   // la categoría elegida es del grupo Bolsillo
  idBolsillo: number | "";
  alElegirBolsillo: (id: number | "") => void;
}

/**
 * Solo aparece cuando hace falta: en un gasto nuevo de una categoría del grupo Bolsillo, para
 * elegir cuál (el bolsillo baja y el gasto no toca el presupuesto del mes). Al corregir dice
 * de dónde salió; eso no se cambia.
 */
function OrigenDelGasto({ movimiento, bolsillos, conBolsillo, idBolsillo, alElegirBolsillo }: PropiedadesOrigen) {
  if (movimiento !== null) {
    return movimiento.id_bolsillo == null ? null : (
      <p className="ayuda">
        Este gasto salió del bolsillo <strong>«{movimiento.nombre_bolsillo}»</strong>. El bolsillo y el monto no se
        cambian: si se equivocó, anúlelo (el dinero vuelve al bolsillo) y regístrelo de nuevo.
      </p>
    );
  }
  if (!conBolsillo) return null;
  const disponibles = bolsillosParaPagar(bolsillos);
  if (disponibles.length === 0) {
    return (
      <p className="mensaje-error" role="alert">
        Esta categoría se paga con un bolsillo, y no tiene bolsillos con dinero. Agregue dinero a uno en
        «Bolsillos» o elija otra categoría.
      </p>
    );
  }
  return (
    <label className="campo-bolsillo">
      ¿De qué bolsillo sale?
      <select aria-label="Bolsillo" value={idBolsillo} required
              onChange={(e) => alElegirBolsillo(e.target.value === "" ? "" : Number(e.target.value))}>
        <option value="">Elija un bolsillo</option>
        {disponibles.map((b) => (
          <option key={b.id_bolsillo} value={b.id_bolsillo}>
            {b.nombre} — tiene {formatearDinero(b.valor_actual)}
          </option>
        ))}
      </select>
      <span className="ayuda">El bolsillo baja en este monto. No toca su presupuesto del mes.</span>
    </label>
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
  alCrearCuenta: (nueva: Cuenta) => void;   // v2: la agrega a la lista de cuentas
  alGuardar: (respuesta: RespuestaMovimiento) => Promise<void>;
  alCancelar: () => void;
}

// v2 (pedido del estudiante): qué es la cuenta, siempre a la vista debajo del campo.
const QUE_ES_LA_CUENTA = {
  INGRESO: "Es el lugar donde guarda su plata: el banco, Nequi, el efectivo. Elija a cuál le llegó este dinero, para sumarlo a su saldo.",
  EGRESO: "Es el lugar donde guarda su plata: el banco, Nequi, el efectivo. Elija de cuál salió este dinero, para restarlo de su saldo.",
};
// El saldo inicial no debe incluir lo que se está registrando: se contaría dos veces.
const AYUDA_SALDO_INICIAL = {
  INGRESO: "lo que tenía antes de este ingreso",
  EGRESO: "lo que tenía antes de este gasto",
};

function FormularioMovimiento({
  movimiento, tipoInicial, cuentaInicial, catalogos, alCrearCuenta, alGuardar, alCancelar,
}: PropiedadesFormulario) {
  const [tipo, setTipo] = useState<"INGRESO" | "EGRESO">(
    movimiento ? (movimiento.tipo === "INGRESO" ? "INGRESO" : "EGRESO") : (tipoInicial ?? "EGRESO"));
  const [idCuenta, setIdCuenta] = useState<number | "">(movimiento?.id_cuenta ?? cuentaInicial ?? "");
  const [idCategoria, setIdCategoria] = useState<number | "">(movimiento?.id_categoria ?? "");
  const [monto, setMonto] = useState(movimiento ? dineroParaCampo(movimiento.monto) : "");
  const [fecha, setFecha] = useState(movimiento?.fecha ?? hoy());
  const [descripcion, setDescripcion] = useState(movimiento?.descripcion ?? "");
  const [aplicarPlan, setAplicarPlan] = useState(movimiento?.aplicar_plan ?? false);   // v2 (D-30)
  // v2 (D-35, D-38): el bolsillo con el que se paga. Solo se pide si la categoría es del grupo Bolsillo.
  const [idBolsillo, setIdBolsillo] = useState<number | "">(movimiento?.id_bolsillo ?? "");
  const enCelular = useEsCelular() && movimiento === null;   // v2: corregir usa el formulario de siempre
  const [creandoCuenta, setCreandoCuenta] = useState(false);   // v2: la ventana «Nueva cuenta»
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const formularioRef = useRef<HTMLFormElement>(null);

  // El formulario está arriba; "Corregir" puede estar muy abajo en el historial.
  useEffect(() => {
    if (!enCelular) formularioRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  // Solo lo que se puede usar: cuentas activas y categorías activas del tipo elegido.
  // Al corregir, también la cuenta y la categoría que ya tiene: la API conserva una categoría
  // desactivada si no cambia, y dice si la cuenta archivada impide corregir.
  const cuentas = catalogos.cuentas.filter((c) => c.activa || c.id_cuenta === movimiento?.id_cuenta);
  const utilizables = ramasUtilizables(catalogos.categorias[tipo], movimiento?.id_categoria);
  // v2 (D-38): al corregir un gasto solo se ofrecen las categorías de su mismo grupo.
  const ramas = tipo === "EGRESO" && movimiento
    ? ramasParaGasto(utilizables, movimiento.id_bolsillo != null, movimiento.id_categoria)
    : utilizables;
  // Un gasto nuevo se paga con un bolsillo cuando su categoría es del grupo Bolsillo.
  const conBolsillo = tipo === "EGRESO" && movimiento === null && idCategoria !== ""
    && naturalezaDeCategoria(catalogos.categorias.EGRESO, idCategoria) === "NINGUNA";
  const avisoFecha = avisoDeFecha(tipo, fecha, hoy());   // v2: en qué presupuesto cuenta si la fecha es de otro mes

  /** La última opción de la lista no es una cuenta: abre la ventana para crearla. */
  function elegirCuenta(valor: string) {
    if (valor === "nueva") setCreandoCuenta(true);
    else setIdCuenta(valor === "" ? "" : Number(valor));
  }

  /** v2 (D-30): al elegir la categoría de un ingreso, la casilla toma la sugerencia de la categoría. */
  function elegirCategoria(id: number | "") {
    setError(null);
    setIdCategoria(id);
    if (tipo === "INGRESO" && id !== "") setAplicarPlan(categoriaSeReparte(catalogos.categorias.INGRESO, id));
    // v2 (D-39): en un gasto nuevo de «Ahorro», viene elegido el bolsillo de la categoría
    // (si tiene dinero). Se puede cambiar por otro.
    if (tipo === "EGRESO" && movimiento === null && id !== "") {
      const suyo = bolsilloDeCategoria(catalogos.categorias.EGRESO, id);
      const disponible = bolsillosParaPagar(catalogos.bolsillos).some((b) => b.id_bolsillo === suyo);
      setIdBolsillo(suyo !== null && disponible ? suyo : "");
    }
  }

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (!esDineroValido(monto)) {
      setError("Escriba el monto solo con números, sin puntos de miles. Por ejemplo: 150000,50");
      return;
    }
    if (idCategoria === "") {   // las listas ya lo exigen (required); los dibujos del celular, no
      setError("Elija la categoría.");
      return;
    }
    if (idCuenta === "") return;   // el navegador ya lo exige (required)
    if (conBolsillo && idBolsillo === "") {
      setError(bolsillosParaPagar(catalogos.bolsillos).length === 0
        ? "Esta categoría se paga con un bolsillo, y no tiene bolsillos con dinero. Agregue dinero a uno en «Bolsillos» o elija otra categoría."
        : "Elija el bolsillo del que sale el dinero.");
      return;
    }
    setError(null);
    setEnviando(true);   // evita el doble envío
    // Al corregir, el bolsillo se envía igual que estaba: la API no deja cambiarlo (D-35).
    const bolsillo = movimiento ? movimiento.id_bolsillo : conBolsillo && idBolsillo !== "" ? idBolsillo : null;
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

  // Partes que comparten el formulario del computador y la pantalla del celular.
  const pestanas = (
    <div className="pestanas" role="tablist">
      {(["EGRESO", "INGRESO"] as const).map((t) => (
        <button key={t} type="button" role="tab" aria-selected={tipo === t}
                className={tipo === t ? "pestana activa" : "pestana"}
                onClick={() => { setTipo(t); setIdCategoria(""); }}>
          {t === "INGRESO" ? "Ingreso" : enCelular ? "Gasto" : "Egreso"}
        </button>
      ))}
    </div>
  );
  const campoCuenta = (
    <label>
      <span>Cuenta<Ayuda explicacion={CAMPOS_MOVIMIENTO[tipo].cuenta} /></span>
      <select aria-label="Cuenta" value={idCuenta} required onChange={(e) => elegirCuenta(e.target.value)}>
        <option value="">Elija una cuenta</option>
        {cuentas.map((c) => (
          <option key={c.id_cuenta} value={c.id_cuenta}>
            {c.nombre}{c.activa ? "" : " (archivada)"}
          </option>
        ))}
        <option value="nueva">+ Crear nueva cuenta</option>
      </select>
      <span className="ayuda">{QUE_ES_LA_CUENTA[tipo]}</span>
    </label>
  );
  const campoFecha = (
    <label>
      Fecha
      <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} required />
      {avisoFecha && <span className="ayuda aviso-fecha">{avisoFecha}</span>}
    </label>
  );
  const campoDescripcion = (
    <label className="campo-ancho">
      <span>Descripción (opcional)<Ayuda explicacion={CAMPOS_MOVIMIENTO[tipo].descripcion} /></span>
      <input type="text" aria-label="Descripción (opcional)" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
    </label>
  );
  // Fuera del formulario: HTML no permite un formulario dentro de otro.
  const ventanaCuenta = creandoCuenta && (
    <VentanaCuentaNueva
      ayudaSaldo={AYUDA_SALDO_INICIAL[tipo]}
      alCrear={(nueva) => { alCrearCuenta(nueva); setIdCuenta(nueva.id_cuenta); setCreandoCuenta(false); }}
      alCerrar={() => setCreandoCuenta(false)}
    />
  );

  // v2 (diseño móvil, fase 2): primero el valor en grande, luego el dibujo de la categoría y la cuenta.
  if (enCelular) {
    return (
      <>
        <form ref={formularioRef} className="registrar-celular" onSubmit={enviar}>
          <div className="hoja-encabezado">
            <h1>{tipo === "INGRESO" ? "Registrar ingreso" : "Registrar gasto"}</h1>
            <button type="button" className="boton-icono" aria-label="Cerrar" onClick={alCancelar} disabled={enviando}>
              <Icono nombre="cerrar" />
            </button>
          </div>
          {pestanas}
          <MontoGrande pregunta={tipo === "INGRESO" ? "¿Cuánto le llegó?" : "¿Cuánto gastó?"} valor={monto} alCambiar={setMonto} />
          <div className="tarjeta">
            <CategoriasConDibujos key={tipo} tipo={tipo} ramas={ramas} valor={idCategoria} alCambiar={elegirCategoria} />
            {conBolsillo && (
              <OrigenDelGasto movimiento={null} bolsillos={catalogos.bolsillos} conBolsillo={conBolsillo}
                              idBolsillo={idBolsillo} alElegirBolsillo={setIdBolsillo} />
            )}
          </div>
          <div className="tarjeta">
            {campoCuenta}
            {campoFecha}
            {campoDescripcion}
          </div>
          {tipo === "INGRESO" && (
            <CasillaPlan plan={catalogos.plan} marcada={aplicarPlan} alCambiar={setAplicarPlan} />
          )}
          {error && <p className="mensaje-error" role="alert">{error}</p>}
          <button type="submit" className="boton-guardar" disabled={enviando}>{enviando ? "Guardando…" : "Guardar"}</button>
        </form>
        {ventanaCuenta}
      </>
    );
  }

  return (
    <>
      <form ref={formularioRef} className="tarjeta formulario-ancho" onSubmit={enviar}>
        <h2>{movimiento ? `Corregir ${tipo === "INGRESO" ? "ingreso" : "egreso"}` : "Registrar movimiento"}</h2>

        {movimiento === null && pestanas}

        <div className="campos">
          {campoCuenta}
          <SelectorCategoria etiqueta="Categoría" ramas={ramas} valor={idCategoria} alCambiar={elegirCategoria}
                             agruparPorNaturaleza={tipo === "EGRESO"}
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
          {campoFecha}
          {campoDescripcion}
        </div>
        {tipo === "INGRESO" && (
          <CasillaPlan plan={catalogos.plan} marcada={aplicarPlan} alCambiar={setAplicarPlan} />
        )}
        {tipo === "EGRESO" && (
          <OrigenDelGasto movimiento={movimiento} bolsillos={catalogos.bolsillos} conBolsillo={conBolsillo}
                          idBolsillo={idBolsillo} alElegirBolsillo={setIdBolsillo} />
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

      {ventanaCuenta}
    </>
  );
}
