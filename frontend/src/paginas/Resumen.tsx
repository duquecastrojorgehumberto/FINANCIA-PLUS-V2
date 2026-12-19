// Pantalla de resumen financiero (RF-13, RF-15).
//
// Arriba, los indicadores del momento: saldo total, total reservado y disponible,
// con un aviso si el disponible es negativo (RN-63: se avisa, no se bloquea nada).
// Abajo, el periodo elegido: ingresos, egresos, balance, los ajustes aparte
// (RN-53) y los totales por categoría con sus subcategorías (RN-27).
//
// Gráficos: ingresos vs egresos de los últimos 6 meses; egresos por categoría en barras
// y en un anillo. Debajo quedan las tablas: muestran los mismos datos de forma accesible
// (se pueden leer con un lector de pantalla y copiar).
//
// v2 (D-28): debajo de los indicadores, "Este mes con su plan": lo que queda para
// necesidades y para ocio, con el aviso al 80 % y el bolsillo «Me lo gané» (antes Gustos, D-33).
//
// v2 (rediseño, fase 4): la pantalla se llama «Inicio» y va de lo más útil a lo más
// detallado: 1) saludo, 2) este mes con su plan (o una invitación a elegir un plan),
// 3) el dinero de hoy, 4) el análisis por periodo (gráficos), 5) las tablas, plegadas.
//
// v2 (diseño móvil, fase 1): en el celular empieza con un resumen corto (InicioCelular.tsx) y
// todo lo de esta pantalla queda debajo, al tocar «Ver todo el detalle».
//
// La pantalla no calcula nada: todos los números (también los porcentajes) vienen ya
// calculados de la API.
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router";

import { listarCategorias } from "../api/categorias";
import { ErrorApi } from "../api/cliente";
import { listarBolsillos } from "../api/bolsillos";
import { consultarMesConPlan, corregirSinAsignar } from "../api/distribucion";
import { consultarMensual, consultarResumen } from "../api/resumen";
import type { Bolsillo, MesConPlan, RespuestaResumen, TotalCategoria, TotalMes } from "../api/tipos";
import { CampoDinero } from "../componentes/CampoDinero";
import { hayPlan, InicioCelular, libreParaGastar } from "../componentes/InicioCelular";
import { coloresPorId } from "../graficos/colores";
import { prepararCategorias, prepararMeses } from "../graficos/datos";
import { GraficoCategorias } from "../graficos/GraficoCategorias";
import { GraficoDona } from "../graficos/GraficoDona";
import { GraficoMensual } from "../graficos/GraficoMensual";
import { useSesion } from "../sesion/ContextoSesion";
import { Ayuda } from "../componentes/Ayuda";
import { EXPLICACION, type Explicacion } from "../util/explicaciones";
import { atajosDePeriodo, guardarPreferencia, leerPreferencia } from "../util/periodos";
import {
  dineroParaCampo,
  dineroParaEnviar,
  esDineroValido,
  esNegativo,
  formatearDinero,
  formatearFecha,
  formatearMes,
  formatearPorcentaje,
  restarDinero,
} from "../util/formato";
import { useEsCelular } from "../util/pantalla";

export function Resumen() {
  const { usuario } = useSesion();
  const esCelular = useEsCelular();
  const [verTodo, setVerTodo] = useState(false);   // solo en el celular: «Ver todo el detalle»
  const [resumen, setResumen] = useState<RespuestaResumen | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [meses, setMeses] = useState<TotalMes[]>([]);
  const [colores, setColores] = useState<Map<number, string>>(new Map());
  const [mesConPlan, setMesConPlan] = useState<MesConPlan | null>(null);
  // v2 (rediseño de Análisis): 6 o 12 meses en el gráfico; se recuerda en este navegador.
  const [cuantosMeses, setCuantosMeses] = useState(() => leerPreferencia("financia.meses_grafico", ["6", "12"] as const, "6"));

  async function cargar(fechaDesde?: string, fechaHasta?: string) {
    setCargando(true);
    setError(null);
    try {
      const datos = await consultarResumen(fechaDesde, fechaHasta);
      setResumen(datos);
      setDesde(datos.periodo.desde);   // muestra en el formulario el periodo que usó la API
      setHasta(datos.periodo.hasta);
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : "No se pudo cargar el resumen.");
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    void cargar();   // al abrir: el mes actual
    // Lo que no depende del periodo: los últimos 6 meses y los colores de las categorías
    // (por orden de creación, con las desactivadas, para que cada una tenga siempre su color).
    Promise.all([listarCategorias("EGRESO", true), consultarMesConPlan()])
      .then(([ramas, mes]) => {
        setMesConPlan(mes);
        setColores(coloresPorId(ramas.map((r) => r.id_categoria)));
      })
      .catch((e: unknown) => setError(e instanceof ErrorApi ? e.message : "No se pudieron cargar los gráficos."));
  }, []);

  useEffect(() => {
    consultarMensual(Number(cuantosMeses))
      .then(setMeses)
      .catch((e: unknown) => setError(e instanceof ErrorApi ? e.message : "No se pudo cargar el gráfico."));
  }, [cuantosMeses]);

  function elegirMeses(valor: "6" | "12") {
    setCuantosMeses(valor);
    guardarPreferencia("financia.meses_grafico", valor);
  }

  function cambiarPeriodo(evento: FormEvent) {
    evento.preventDefault();
    void cargar(desde, hasta);
  }

  return (
    <section>
      {esCelular ? (
        <>
          {resumen && mesConPlan && (
            <InicioCelular nombre={usuario?.nombre ?? ""} indicadores={resumen.indicadores} mes={mesConPlan} />
          )}
          {!(resumen && mesConPlan) && !error && <p className="ayuda">Cargando…</p>}
          {error && !verTodo && <p className="mensaje-error" role="alert">{error}</p>}
          <button type="button" className="boton-secundario boton-ver-todo" aria-expanded={verTodo}
                  onClick={() => setVerTodo(!verTodo)}>
            {verTodo ? "Ocultar el detalle" : "Ver todo el detalle"}
          </button>
        </>
      ) : (
        <>
          <h1>Hola, {usuario?.nombre}</h1>
          <p className="subtitulo">Así va su dinero.</p>
        </>
      )}

      {(!esCelular || verTodo) && (
      <>
      {mesConPlan && <EsteMes datos={mesConPlan} />}

      <h2 className="titulo-seccion-inicio">Su dinero hoy</h2>
      {resumen && (
        <Indicadores datos={resumen.indicadores} mesConPlan={mesConPlan}
                     alCorregir={async (mes) => { setMesConPlan(mes); await cargar(desde, hasta); }} />
      )}

      <h2 className="titulo-seccion-inicio">Análisis</h2>
      {meses.length > 0 && (
        <div className="tarjeta bloque-grafico">
          <div className="encabezado-grafico">
            <h3>Ingresos y egresos de los últimos {cuantosMeses} meses</h3>
            <SelectorVista etiqueta="Meses del gráfico" valor={cuantosMeses} alCambiar={elegirMeses}
                           opciones={[{ valor: "6", texto: "6 meses" }, { valor: "12", texto: "12 meses" }]} />
          </div>
          <GraficoMensual filas={prepararMeses(meses)} />
        </div>
      )}

      {/* v2 (rediseño): el filtro de fechas va en su propio bloque, con un título que dice
          para qué es. Solo cambia lo de abajo (ingresos, egresos, balance y en qué gastó). */}
      <div className="tarjeta bloque-periodo">
        <h3>Sus números en un periodo</h3>
        <p className="ayuda">
          Elija las fechas para ver cuánto le entró, cuánto gastó y en qué. Cambia lo que está debajo de este
          recuadro; el gráfico de arriba no cambia.
        </p>
        <div className="atajos-periodo">
          {atajosDePeriodo().map((a) => (
            <button key={a.nombre} type="button" className="boton-secundario boton-pequeno" disabled={cargando}
                    onClick={() => void cargar(a.periodo.desde, a.periodo.hasta)}>
              {a.nombre}
            </button>
          ))}
        </div>
        <form className="filtro-periodo" onSubmit={cambiarPeriodo}>
          <label>
            Desde
            <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} required />
          </label>
          <label>
            Hasta
            <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} required />
          </label>
          <button type="submit" disabled={cargando}>
            {cargando ? "Cargando…" : "Ver estas fechas"}
          </button>
        </form>
      </div>

      {error && <p className="mensaje-error" role="alert">{error}</p>}
      {resumen && <Periodo datos={resumen.periodo} colores={colores} />}
      </>
      )}
    </section>
  );
}

// v2 (rediseño): cada cuadro lleva a donde está ese dinero (Cuentas, Bolsillos), y el de
// «Libre para gastar» muestra de dónde sale: lo que queda de Necesidades y Ocio de este
// mes y el resto del dinero libre. Así se puede comprobar el dato.
interface PropiedadesIndicadores {
  datos: RespuestaResumen["indicadores"];
  mesConPlan: MesConPlan | null;
  alCorregir: (mes: MesConPlan) => Promise<void>;   // D-32: después de corregir un «Sin asignar» negativo
}

function Indicadores({ datos, mesConPlan, alCorregir }: PropiedadesIndicadores) {
  const [verDetalle, setVerDetalle] = useState(false);
  const [corrigiendo, setCorrigiendo] = useState(false);
  const conPlan = hayPlan(mesConPlan);
  // Si una parte ya se pasó (negativo), aquí cuenta como 0: así las cifras suman «Libre para gastar».
  const sinNegativo = (valor: string) => (esNegativo(valor) ? "0.00" : valor);
  const necesidades = conPlan ? sinNegativo(mesConPlan.necesidades.queda) : "0.00";
  const ocio = conPlan ? sinNegativo(mesConPlan.ocio.queda) : "0.00";
  // D-32: lo que no es del presupuesto del mes ni de un bolsillo. Lo calcula la API.
  // Con plan, cada peso aparece en un solo cuadro:
  //   saldo total = reservado en bolsillos + libre para gastar (vivir + disfrutar) + sin asignar.
  const otra = conPlan ? mesConPlan.sin_asignar : "0.00";
  const libre = libreParaGastar(datos, mesConPlan);
  return (
    <>
      <div className="indicadores">
        <Cifra titulo="Saldo total de cuentas" valor={datos.saldo_total} explicacion={EXPLICACION.saldo_total}>
          <Link to="/cuentas" className="enlace-pantalla enlace-cifra">Ver mis cuentas →</Link>
        </Cifra>
        <Cifra titulo="Reservado en bolsillos" valor={datos.total_reservado} explicacion={EXPLICACION.reservado}>
          <Link to="/bolsillos" className="enlace-pantalla enlace-cifra">Ver mis bolsillos →</Link>
        </Cifra>
        <Cifra titulo="Libre para gastar" valor={libre} destacar explicacion={EXPLICACION.disponible}>
          {conPlan && <span className="cifra-plan-ejemplos">Lo que le queda este mes para vivir y para disfrutar.</span>}
          <button type="button" className="boton-enlace enlace-cifra" aria-expanded={verDetalle}
                  onClick={() => setVerDetalle(!verDetalle)}>
            {verDetalle ? "Ocultar el detalle ▴" : "¿De dónde sale? ▾"}
          </button>
        </Cifra>
        {conPlan && (
          <Cifra titulo="Sin asignar" valor={otra} explicacion={EXPLICACION.sin_asignar}>
            <span className="cifra-plan-ejemplos">
              {esNegativo(otra)
                ? "A sus bolsillos pasó más de lo que había sin asignar: esa diferencia sale de lo de vivir y disfrutar."
                : otra === "0.00"
                  ? "Todo su dinero tiene un destino."
                  : "Dinero que todavía no tiene un uso. Dele un destino."}
            </span>
            {!esNegativo(otra) && otra !== "0.00" && (
              <Link to="/bolsillos" className="enlace-pantalla enlace-cifra">Pasarlo a un bolsillo →</Link>
            )}
            {esNegativo(otra) && !corrigiendo && (
              <button type="button" className="boton-secundario boton-pequeno" onClick={() => setCorrigiendo(true)}>
                Corregir
              </button>
            )}
          </Cifra>
        )}
      </div>
      {corrigiendo && conPlan && (
        <FormularioCorregir falta={restarDinero("0.00", otra)} mes={mesConPlan} alCancelar={() => setCorrigiendo(false)}
                            alGuardar={async (mes) => { setCorrigiendo(false); await alCorregir(mes); }} />
      )}
      {verDetalle && (
        <div className="tarjeta detalle-disponible">
          <p className="ayuda">
            {formatearDinero(datos.saldo_total)} en sus cuentas − {formatearDinero(datos.total_reservado)} reservados
            en bolsillos
            {conPlan && <> − {formatearDinero(otra)} sin asignar</>} = <strong>{formatearDinero(libre)}</strong> libres
            para gastar.{conPlan && " Se reparten así:"}
          </p>
          {conPlan && (
            <table className="tabla">
              <tbody>
                <tr><td>Para vivir (Necesidades): le queda este mes</td><td className="numero">{formatearDinero(necesidades)}</td></tr>
                <tr><td>Para disfrutar (Ocio): le queda este mes</td><td className="numero">{formatearDinero(ocio)}</td></tr>
              </tbody>
            </table>
          )}
          {conPlan && (
            <p className="ayuda">
              Lo que su plan aparta para metas (educación, ahorro...) no está aquí: ya está en «Reservado en bolsillos».
            </p>
          )}
        </div>
      )}
      {datos.disponible_negativo && (
        <p className="aviso" role="status">
          Tiene reservado más dinero del que hay en sus cuentas. No se bloquea nada, pero revise sus bolsillos.
        </p>
      )}
    </>
  );
}

/**
 * v2 (D-32): arreglar un «Sin asignar» negativo. Pasa con datos de antes de la regla «¿De dónde
 * sale este dinero?»: se agregó a un bolsillo más de lo que había sin asignar. La aplicación no
 * adivina de dónde salió: el usuario lo dice, o lo devuelve desde un bolsillo.
 */
type OrigenCorreccion = "NECESIDAD" | "OCIO" | "BOLSILLO";

interface PropiedadesCorregir {
  falta: string;
  mes: MesConPlan;
  alGuardar: (mes: MesConPlan) => Promise<void>;
  alCancelar: () => void;
}

function FormularioCorregir({ falta, mes, alGuardar, alCancelar }: PropiedadesCorregir) {
  const [origen, setOrigen] = useState<OrigenCorreccion | null>(null);
  const [bolsillos, setBolsillos] = useState<Bolsillo[]>([]);
  const [idBolsillo, setIdBolsillo] = useState<number | "">("");
  const [monto, setMonto] = useState(dineroParaCampo(falta));
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    listarBolsillos().then(setBolsillos).catch((e) => setError(e instanceof ErrorApi ? e.message : "Error inesperado."));
  }, []);

  const opciones: { origen: OrigenCorreccion; texto: string; detalle: string }[] = [
    { origen: "NECESIDAD", texto: "Salió de «Para vivir» de este mes",
      detalle: `Le queda ${formatearDinero(mes.necesidades.queda)}; bajará en lo que corrija.` },
    { origen: "OCIO", texto: "Salió de «Para disfrutar» de este mes",
      detalle: `Le queda ${formatearDinero(mes.ocio.queda)}; bajará en lo que corrija.` },
    { origen: "BOLSILLO", texto: "Devolverlo desde un bolsillo",
      detalle: "El bolsillo baja y ese dinero vuelve a quedar sin asignar." },
  ];

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (!esDineroValido(monto)) {
      setError("Escriba el monto solo con números, sin puntos de miles. Por ejemplo: 50000");
      return;
    }
    if (origen === null || idBolsillo === "") {
      setError("Elija de dónde salió el dinero y el bolsillo.");
      return;
    }
    setError(null);
    setEnviando(true);
    try {
      await alGuardar(await corregirSinAsignar(origen, idBolsillo, dineroParaEnviar(monto)));
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : "Ocurrió un error inesperado.");
      setEnviando(false);
    }
  }

  return (
    <form className="tarjeta formulario-corregir" onSubmit={enviar}>
      <h3>Corregir «Sin asignar»</h3>
      <p className="ayuda">
        A sus bolsillos pasó {formatearDinero(falta)} más de lo que tenía sin asignar. Diga de dónde salió ese
        dinero para que las cuentas cuadren.
      </p>
      <fieldset className="origenes">
        <legend>¿De dónde salió?</legend>
        {opciones.map((o) => (
          <label key={o.origen} className="opcion-origen">
            <input type="radio" name="origen-correccion" value={o.origen} checked={origen === o.origen}
                   onChange={() => setOrigen(o.origen)} />
            <span className="texto-origen">
              <span className="nombre-origen"><strong>{o.texto}</strong></span>
              <span className="ayuda">{o.detalle}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <label>
        {origen === "BOLSILLO" ? "¿Desde qué bolsillo lo devuelve?" : "¿A qué bolsillo pasó ese dinero?"}
        <select value={idBolsillo} required onChange={(e) => setIdBolsillo(e.target.value === "" ? "" : Number(e.target.value))}>
          <option value="">Elija un bolsillo</option>
          {bolsillos.map((b) => (
            <option key={b.id_bolsillo} value={b.id_bolsillo}>
              {b.nombre} ({formatearDinero(b.valor_actual)})
            </option>
          ))}
        </select>
      </label>
      <CampoDinero etiqueta="¿Cuánto?" valor={monto} alCambiar={setMonto}
                   ayuda={`como máximo ${formatearDinero(falta)}`} />
      {error && <p className="mensaje-error" role="alert">{error}</p>}
      <div className="acciones">
        <button type="submit" disabled={enviando}>{enviando ? "Guardando…" : "Corregir"}</button>
        <button type="button" className="boton-secundario" onClick={alCancelar} disabled={enviando}>Cancelar</button>
      </div>
    </form>
  );
}

/** v2 (D-28): lo que queda del mes para necesidades y ocio, según lo repartido. */
function EsteMes({ datos }: { datos: MesConPlan }) {
  const { necesidades, ocio } = datos;
  if (!datos.tiene_plan && datos.repartido === "0.00") {
    // v2 (rediseño): una invitación visible, en vez de una nota pequeña.
    return (
      <div className="tarjeta este-mes invitacion-plan">
        <h2>Sepa cuánto le queda para gastar este mes</h2>
        <p>
          Elija un plan para repartir su sueldo (por ejemplo, 50 % necesidades, 30 % gustos y 20 % ahorro) y
          marque «Repartir» en su categoría de sueldo. Desde ahí, aquí verá cuánto le queda cada mes.
        </p>
        <div className="acciones">
          <Link to="/planes" className="boton enlace-boton">Elegir un plan</Link>
        </div>
      </div>
    );
  }
  // Lo que el plan mandó a bolsillos este mes: lo repartido menos lo de necesidades y lo de ocio.
  const reservas = restarDinero(datos.repartido, necesidades.asignado, ocio.asignado);
  // Number() aquí solo decide el ANCHO de las barras (un dibujo), no un valor de dinero.
  const usado = ocio.porcentaje_usado === null ? 0 : Math.min(100, Number(ocio.porcentaje_usado));
  const usadoVivir = Number(necesidades.asignado) > 0
    ? Math.min(100, (Number(necesidades.gastado) / Number(necesidades.asignado)) * 100) : 0;
  return (
    <div className="tarjeta este-mes">
      <GuiaPresupuesto mes={formatearMes(datos.mes, true)} />
      <div className="indicadores">
        <CifraPlan nombre="Para vivir" frase="Le queda este mes" valor={necesidades.queda}
                   ejemplos="Lo que sí o sí se gasta cada mes: arriendo, servicios, comida, transporte."
                   explicacion={EXPLICACION.queda_necesidades}>
          {/* v2 (rediseño): cada tarjeta lleva su propia barra de lo gastado. */}
          <BarraGasto porcentaje={usadoVivir} pasado={esNegativo(necesidades.queda)} etiqueta="Necesidades usadas"
                      texto={`Gastó ${formatearDinero(necesidades.gastado)} de ${formatearDinero(necesidades.asignado)}`} />
          {datos.apartados.length > 0 && (
            <span className="cifra-plan-nota">
              Al cerrar el mes se apartan {formatearDinero(necesidades.apartado)}:{" "}
              {datos.apartados.map((a) => `${a.nombre} ${formatearDinero(a.monto)}`).join(", ")}.
            </span>
          )}
          {necesidades.tomado !== "0.00" && (
            <details className="cifra-plan-detalle">
              <summary>Ver detalle</summary>
              Ya pasó {formatearDinero(necesidades.tomado)} de aquí a sus bolsillos.
            </details>
          )}
        </CifraPlan>
        <CifraPlan nombre="Para disfrutar" frase="Le queda este mes" valor={ocio.queda}
                   ejemplos="Lo que no necesita pero calma sus antojos: salidas, planes, caprichos."
                   explicacion={EXPLICACION.queda_ocio}>
          <BarraGasto porcentaje={usado} pasado={esNegativo(ocio.queda)} etiqueta="Ocio usado"
                      texto={`Gastó ${formatearDinero(ocio.gastado)} de ${formatearDinero(ocio.limite)}`
                        + (ocio.porcentaje_usado !== null ? ` (${formatearPorcentaje(ocio.porcentaje_usado)})` : "")} />
          {ocio.deuda_anterior !== "0.00" && (
            <span className="cifra-plan-nota">
              Ya descontados {formatearDinero(ocio.deuda_anterior)} que se pasó el mes anterior.
            </span>
          )}
          {ocio.tomado !== "0.00" && (
            <details className="cifra-plan-detalle">
              <summary>Ver detalle</summary>
              Ya pasó {formatearDinero(ocio.tomado)} de aquí a sus bolsillos.
            </details>
          )}
          <span className="cifra-plan-nota">Lo que no gaste irá a «Me lo gané».</span>
        </CifraPlan>
        <CifraPlan nombre="Guardado con propósito" frase="Apartado este mes" valor={reservas}
                   ejemplos="No es para gastar: ahorro y metas en sus bolsillos."
                   explicacion={EXPLICACION.reservas_mes} guardado>
          <Link to="/bolsillos" className="enlace-pantalla enlace-cifra">Ver mis bolsillos →</Link>
        </CifraPlan>
      </div>
      {ocio.aviso && <p className="aviso" role="status">{ocio.aviso}</p>}
      <MeLoGane datos={datos} />
    </div>
  );
}

/** Clave del navegador que recuerda que ya leyó cómo se lee el presupuesto. */
const CLAVE_GUIA_PRESUPUESTO = "financia.guia_presupuesto";

/**
 * v2 (rediseño): título del presupuesto y la explicación de cómo leerlo.
 * La primera vez se ve abierta, con «Entendido». Después queda cerrada y el enlace
 * «¿Cómo leer este presupuesto?», junto al título, la vuelve a abrir.
 * No se cierra sola: así nadie la pierde a mitad de la lectura.
 */
function GuiaPresupuesto({ mes }: { mes: string }) {
  const [abierta, setAbierta] = useState(() => leerPreferencia(CLAVE_GUIA_PRESUPUESTO, ["vista"], "nueva") === "nueva");

  function entendido() {
    guardarPreferencia(CLAVE_GUIA_PRESUPUESTO, "vista");
    setAbierta(false);
  }

  return (
    <>
      <div className="encabezado-presupuesto">
        <h2>Su presupuesto de {mes}</h2>
        {!abierta && (
          <button type="button" className="boton-enlace enlace-guia" onClick={() => setAbierta(true)}>
            ¿Cómo leer este presupuesto?
          </button>
        )}
      </div>
      {abierta && (
        <div className="guia-presupuesto" role="note">
          <p>
            Lo que su plan repartió este mes: una parte <strong>para vivir</strong>, otra <strong>para
            disfrutar</strong> y otra que se <strong>guarda</strong> en sus bolsillos.
          </p>
          <p>
            Se renueva cada mes: lo que sobre para vivir pasa a «Sin asignar» y lo que sobre para disfrutar se suma
            a «Me lo gané», su recompensa. El dinero no se mueve de sus cuentas; solo cambia para qué es.
          </p>
          <button type="button" className="boton-secundario boton-pequeno" onClick={entendido}>Entendido</button>
        </div>
      )}
    </>
  );
}

/** v2 (rediseño): barra fina dentro de una tarjeta, con lo gastado debajo. */
function BarraGasto({ porcentaje, pasado, etiqueta, texto }:
                    { porcentaje: number; pasado: boolean; etiqueta: string; texto: string }) {
  return (
    <div className="barra-gasto">
      <div className="barra" role="progressbar" aria-valuenow={Math.round(porcentaje)} aria-valuemin={0}
           aria-valuemax={100} aria-label={etiqueta}>
        <div className={pasado ? "relleno pasado" : "relleno"} style={{ width: `${porcentaje}%` }} />
      </div>
      <span>{texto}</span>
    </div>
  );
}

/** "2026-12" → "2026-11" */
function mesAnterior(mes: string): string {
  const [anio, numero] = mes.split("-").map(Number);
  return numero === 1 ? `${anio - 1}-12` : `${anio}-${String(numero - 1).padStart(2, "0")}`;
}

/**
 * v2 (D-33): «Me lo gané», la recompensa por controlar el ocio. Celebra lo que ganó el mes
 * pasado, muestra la racha de meses y la meta (un gusto grande) para motivar a seguir.
 * El bolsillo se crea al cerrar el primer mes en que sobró ocio.
 */
export function MeLoGane({ datos }: { datos: MesConPlan }) {
  const m = datos.me_lo_gane;
  const anterior = formatearMes(mesAnterior(datos.mes), true);
  // Sin bolsillo todavía basta la línea de «Para disfrutar» («Lo que no gaste irá a «Me lo gané»»).
  if (m.id_bolsillo === null || m.valor === null) return null;
  return (
    <div className="me-lo-gane">
      <div className="me-lo-gane-encabezado">
        <span className="cifra-titulo">🏆 Me lo gané<Ayuda explicacion={EXPLICACION.me_lo_gane} /></span>
        <span className="cifra-valor">{formatearDinero(m.valor)}</span>
      </div>
      {m.ganado_mes_anterior !== "0.00" && (
        <p className="celebracion">
          ¡En {anterior} se ganó {formatearDinero(m.ganado_mes_anterior)} por controlar su ocio!
        </p>
      )}
      {m.cubierto_mes_anterior !== "0.00" && (
        <p className="ayuda">
          En {anterior} se pasó del ocio: de aquí se cubrieron {formatearDinero(m.cubierto_mes_anterior)}.
        </p>
      )}
      {m.racha >= 2 && <p className="ayuda">🔥 {m.racha} meses seguidos controlando su ocio. ¡Siga así!</p>}
      {m.objetivo !== null && m.progreso_porcentaje !== null ? (
        <div className="progreso">
          <div className="barra" role="progressbar" aria-label="Meta de «Me lo gané»"
               aria-valuenow={Math.min(100, Number(m.progreso_porcentaje))} aria-valuemin={0} aria-valuemax={100}>
            <div className="relleno" style={{ width: `${Math.min(100, Number(m.progreso_porcentaje))}%` }} />
          </div>
          <span className="ayuda">
            {formatearPorcentaje(m.progreso_porcentaje)} de su meta de {formatearDinero(m.objetivo)}
            {esNegativo(restarDinero(m.valor, m.objetivo)) &&
              ` · le faltan ${formatearDinero(restarDinero(m.objetivo, m.valor))}`}
          </span>
        </div>
      ) : (
        <p className="ayuda">
          ¿Para qué lo guarda? Póngale una meta (unas vacaciones, una bicicleta…) con «Editar» en{" "}
          <Link to="/bolsillos" className="enlace-pantalla">Bolsillos →</Link>
        </p>
      )}
    </div>
  );
}

/**
 * v2 (rediseño de Análisis): botones para elegir una vista («6 meses | 12 meses»,
 * «Barras | Torta | Ambos»). El elegido queda marcado (aria-pressed).
 */
function SelectorVista<T extends string>({ etiqueta, valor, opciones, alCambiar }: {
  etiqueta: string;
  valor: T;
  opciones: { valor: T; texto: string }[];
  alCambiar: (valor: T) => void;
}) {
  return (
    <div className="selector-vista" role="group" aria-label={etiqueta}>
      {opciones.map((o) => (
        <button key={o.valor} type="button" aria-pressed={valor === o.valor}
                className={valor === o.valor ? "elegido" : ""} onClick={() => alCambiar(o.valor)}>
          {o.texto}
        </button>
      ))}
    </div>
  );
}

type VistaEgresos = "barras" | "torta" | "ambos";

function Periodo({ datos, colores }: { datos: RespuestaResumen["periodo"]; colores: Map<number, string> }) {
  const egresos = prepararCategorias(datos.categorias.egresos, colores);
  // v2: barras y torta muestran lo mismo; el usuario elige cuál ver (se recuerda en este navegador).
  const [vista, setVista] = useState<VistaEgresos>(
    () => leerPreferencia("financia.vista_egresos", ["barras", "torta", "ambos"] as const, "ambos"));
  function elegirVista(valor: VistaEgresos) {
    setVista(valor);
    guardarPreferencia("financia.vista_egresos", valor);
  }
  const hayAjustes = !(datos.ajustes.aumentos === "0.00" && datos.ajustes.disminuciones === "0.00");
  return (
    <>
      <h3 className="titulo-periodo">
        Del {formatearFecha(datos.desde)} al {formatearFecha(datos.hasta)}
      </h3>
      <div className="indicadores">
        <Cifra titulo="Ingresos" valor={datos.ingresos} />
        <Cifra titulo="Egresos" valor={datos.egresos} />
        <Cifra titulo="Balance" valor={datos.balance} destacar />
      </div>
      {hayAjustes && (
        <p className="nota">
          Ajustes de saldo en el periodo (no cuentan como ingresos ni egresos):
          aumentos {formatearDinero(datos.ajustes.aumentos)}, disminuciones{" "}
          {formatearDinero(datos.ajustes.disminuciones)}.
        </p>
      )}
      {egresos.length > 0 && (
        <>
          <div className="encabezado-grafico">
            <h3>¿En qué gastó?</h3>
            <SelectorVista etiqueta="Cómo ver los egresos" valor={vista} alCambiar={elegirVista}
                           opciones={[{ valor: "barras", texto: "Barras" }, { valor: "torta", texto: "Torta" },
                                      { valor: "ambos", texto: "Ambos" }]} />
          </div>
          {vista !== "torta" && (
            <div className="tarjeta bloque-grafico">
              <h3>Egresos por categoría</h3>
              <GraficoCategorias filas={egresos} />
            </div>
          )}
          {vista !== "barras" && (
            <div className="tarjeta bloque-grafico">
              <h3>Distribución de los egresos</h3>
              <GraficoDona filas={egresos} total={datos.egresos} />
            </div>
          )}
        </>
      )}
      {/* Las mismas cifras en tablas: se leen con un lector de pantalla y se pueden copiar.
          v2 (rediseño): plegadas, para no alargar el inicio. */}
      <details className="detalle-tablas">
        <summary>Ver el detalle en tablas</summary>
        <div className="columnas">
          <TablaCategorias titulo="Egresos por categoría" categorias={datos.categorias.egresos} />
          <TablaCategorias titulo="Ingresos por categoría" categorias={datos.categorias.ingresos} />
        </div>
      </details>
    </>
  );
}

interface PropiedadesCifra {
  titulo: string;
  valor: string;
  destacar?: boolean;
  explicacion?: Explicacion;   // v2 (rediseño): bombillo 💡 junto al título
  children?: ReactNode;        // v2 (rediseño): un enlace o botón debajo del valor
}

function Cifra({ titulo, valor, destacar = false, explicacion, children }: PropiedadesCifra) {
  const clases = ["tarjeta", "cifra", destacar ? "destacada" : "", esNegativo(valor) ? "negativa" : ""];
  return (
    <div className={clases.join(" ").trim()}>
      <span className="cifra-titulo">{titulo}{explicacion && <Ayuda explicacion={explicacion} />}</span>
      <span className="cifra-valor">{formatearDinero(valor)}</span>
      {children}
    </div>
  );
}

/**
 * Un cuadro de «Este mes con su plan» (v2, rediseño). Se lee de arriba abajo:
 * para qué es el dinero (título grande), cuánto queda y ejemplos de en qué se usa.
 * Antes decía «Queda para gastar (necesidades)» y se confundía con un total aparte.
 */
interface PropiedadesCifraPlan {
  nombre: string;          // para qué es el dinero, en palabras de todos los días («Para vivir»)
  frase: string;
  valor: string;
  ejemplos: string;
  destacar?: boolean;
  guardado?: boolean;      // el cuadro de lo apartado: otro color, porque no es para gastar
  explicacion?: Explicacion;
  children?: ReactNode;    // un enlace o una línea extra al final
}

function CifraPlan({ nombre, frase, valor, ejemplos, destacar = false, guardado = false,
                     explicacion, children }: PropiedadesCifraPlan) {
  const clases = ["tarjeta", "cifra", "cifra-plan", destacar ? "destacada" : "", guardado ? "guardado" : "",
                  esNegativo(valor) ? "negativa" : ""];
  return (
    <div className={clases.join(" ").replace(/\s+/g, " ").trim()}>
      <span className="cifra-plan-nombre">{nombre}{explicacion && <Ayuda explicacion={explicacion} />}</span>
      <span className="cifra-titulo">{frase}</span>
      <span className="cifra-valor">{formatearDinero(valor)}</span>
      <span className="cifra-plan-ejemplos">{ejemplos}</span>
      {children}
    </div>
  );
}

function TablaCategorias({ titulo, categorias }: { titulo: string; categorias: TotalCategoria[] }) {
  return (
    <div className="tarjeta">
      <h3>{titulo}</h3>
      {categorias.length === 0 ? (
        <p className="vacio">No hay movimientos en este periodo.</p>
      ) : (
        <table className="tabla">
          <tbody>
            {categorias.map((c) => (
              <FilasCategoria key={c.id_categoria} categoria={c} />
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

/** Una raíz y, debajo, sus subcategorías. Si también tiene movimientos propios, se muestran como "(directo)". */
function FilasCategoria({ categoria }: { categoria: TotalCategoria }) {
  const tieneDirecto = categoria.directo !== "0.00" && categoria.subcategorias.length > 0;
  return (
    <>
      <tr className="fila-raiz">
        <td>{categoria.nombre}</td>
        <td className="numero">{formatearDinero(categoria.total)}</td>
      </tr>
      {tieneDirecto && (
        <tr className="fila-sub">
          <td>{categoria.nombre} (directo)</td>
          <td className="numero">{formatearDinero(categoria.directo)}</td>
        </tr>
      )}
      {categoria.subcategorias.map((s) => (
        <tr key={s.id_categoria} className="fila-sub">
          <td>{s.nombre}</td>
          <td className="numero">{formatearDinero(s.total)}</td>
        </tr>
      ))}
    </>
  );
}
