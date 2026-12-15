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
// necesidades y para ocio, con el aviso al 80 % y el bolsillo Gustos.
//
// v2 (rediseño, fase 4): la pantalla se llama «Inicio» y va de lo más útil a lo más
// detallado: 1) saludo, 2) este mes con su plan (o una invitación a elegir un plan),
// 3) el dinero de hoy, 4) el análisis por periodo (gráficos), 5) las tablas, plegadas.
//
// La pantalla no calcula nada: todos los números (también los porcentajes) vienen ya
// calculados de la API.
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router";

import { listarCategorias } from "../api/categorias";
import { ErrorApi } from "../api/cliente";
import { consultarMesConPlan } from "../api/distribucion";
import { consultarMensual, consultarResumen } from "../api/resumen";
import type { MesConPlan, RespuestaResumen, TotalCategoria, TotalMes } from "../api/tipos";
import { coloresPorId } from "../graficos/colores";
import { prepararCategorias, prepararMeses } from "../graficos/datos";
import { GraficoCategorias } from "../graficos/GraficoCategorias";
import { GraficoDona } from "../graficos/GraficoDona";
import { GraficoMensual } from "../graficos/GraficoMensual";
import { useSesion } from "../sesion/ContextoSesion";
import { Ayuda } from "../componentes/Ayuda";
import { EXPLICACION, type Explicacion } from "../util/explicaciones";
import { esNegativo, formatearDinero, formatearFecha, formatearMes, formatearPorcentaje, restarDinero } from "../util/formato";

export function Resumen() {
  const { usuario } = useSesion();
  const [resumen, setResumen] = useState<RespuestaResumen | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [meses, setMeses] = useState<TotalMes[]>([]);
  const [colores, setColores] = useState<Map<number, string>>(new Map());
  const [mesConPlan, setMesConPlan] = useState<MesConPlan | null>(null);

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
    Promise.all([consultarMensual(6), listarCategorias("EGRESO", true), consultarMesConPlan()])
      .then(([totales, ramas, mes]) => {
        setMeses(totales);
        setMesConPlan(mes);
        setColores(coloresPorId(ramas.map((r) => r.id_categoria)));
      })
      .catch((e: unknown) => setError(e instanceof ErrorApi ? e.message : "No se pudieron cargar los gráficos."));
  }, []);

  function cambiarPeriodo(evento: FormEvent) {
    evento.preventDefault();
    void cargar(desde, hasta);
  }

  return (
    <section>
      <h1>Hola, {usuario?.nombre}</h1>
      <p className="subtitulo">Así va su dinero.</p>

      {mesConPlan && <EsteMes datos={mesConPlan} />}

      <h2 className="titulo-seccion-inicio">Su dinero hoy</h2>
      {resumen && <Indicadores datos={resumen.indicadores} mesConPlan={mesConPlan} />}

      <h2 className="titulo-seccion-inicio">Análisis</h2>
      {meses.length > 0 && (
        <div className="tarjeta bloque-grafico">
          <h3>Ingresos y egresos de los últimos 6 meses</h3>
          <GraficoMensual filas={prepararMeses(meses)} />
        </div>
      )}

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
          {cargando ? "Cargando…" : "Ver periodo"}
        </button>
      </form>

      {error && <p className="mensaje-error" role="alert">{error}</p>}
      {resumen && <Periodo datos={resumen.periodo} colores={colores} />}
    </section>
  );
}

// v2 (rediseño): cada cuadro lleva a donde está ese dinero (Cuentas, Bolsillos), y el de
// «Libre para gastar» muestra de dónde sale: lo que queda de Necesidades y Ocio de este
// mes y el resto del dinero libre. Así se puede comprobar el dato.
function Indicadores({ datos, mesConPlan }: { datos: RespuestaResumen["indicadores"]; mesConPlan: MesConPlan | null }) {
  const [verDetalle, setVerDetalle] = useState(false);
  const conPlan = mesConPlan !== null && (mesConPlan.tiene_plan || mesConPlan.repartido !== "0.00");
  // Si una parte ya se pasó (negativo), aquí cuenta como 0: así las cifras suman «Libre para gastar».
  const sinNegativo = (valor: string) => (esNegativo(valor) ? "0.00" : valor);
  const necesidades = conPlan ? sinNegativo(mesConPlan.necesidades.queda) : "0.00";
  const ocio = conPlan ? sinNegativo(mesConPlan.ocio.queda) : "0.00";
  // D-32: lo que no es del presupuesto del mes ni de un bolsillo. Lo calcula la API.
  // Con plan, cada peso aparece en un solo cuadro:
  //   saldo total = reservado en bolsillos + libre para gastar (vivir + disfrutar) + sin asignar.
  const otra = conPlan ? mesConPlan.sin_asignar : "0.00";
  const libre = restarDinero(datos.disponible, otra);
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
          </Cifra>
        )}
      </div>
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
  // Number() aquí solo decide el ANCHO de la barra (un dibujo), no un valor de dinero.
  const usado = ocio.porcentaje_usado === null ? 0 : Math.min(100, Number(ocio.porcentaje_usado));
  return (
    <div className="tarjeta este-mes">
      <h2>Su presupuesto de {formatearMes(datos.mes, true)}</h2>
      <p className="subtitulo-este-mes">
        Lo que su plan repartió este mes: una parte para vivir, otra para disfrutar y otra que se guarda.
        Se renueva cada mes: lo que sobre para vivir queda libre en su cuenta y lo que sobre para disfrutar
        pasa al bolsillo Gustos.
      </p>
      <div className="indicadores">
        <CifraPlan nombre="Para vivir" etiquetaPlan="Necesidades" frase="Le queda este mes" valor={necesidades.queda}
                   ejemplos="Lo que sí o sí se gasta cada mes: arriendo, servicios, comida, transporte."
                   explicacion={EXPLICACION.queda_necesidades}>
          {necesidades.tomado !== "0.00" && (
            <span className="cifra-plan-extra">Ya pasó {formatearDinero(necesidades.tomado)} de aquí a sus bolsillos</span>
          )}
        </CifraPlan>
        <CifraPlan nombre="Para disfrutar" etiquetaPlan="Ocio" frase="Le queda este mes" valor={ocio.queda}
                   ejemplos="Lo que no necesita pero le da gusto: salidas, antojos, planes."
                   explicacion={EXPLICACION.queda_ocio}>
          {ocio.tomado !== "0.00" && (
            <span className="cifra-plan-extra">Ya pasó {formatearDinero(ocio.tomado)} de aquí a sus bolsillos</span>
          )}
          {datos.gustos !== null && (
            <span className="cifra-plan-extra">Y en su bolsillo Gustos: {formatearDinero(datos.gustos)}</span>
          )}
        </CifraPlan>
        <CifraPlan nombre="Guardado con propósito" etiquetaPlan="Reservas" frase="Apartado este mes" valor={reservas}
                   ejemplos="No es para gastar: ahorro y metas en sus bolsillos."
                   explicacion={EXPLICACION.reservas_mes} guardado>
          <Link to="/bolsillos" className="enlace-pantalla enlace-cifra">Ver mis bolsillos →</Link>
        </CifraPlan>
      </div>
      <p className="ayuda">
        Necesidades: gastó {formatearDinero(necesidades.gastado)} de {formatearDinero(necesidades.asignado)} repartidos.
        {datos.apartados.length > 0 && (
          <>
            {" "}Se apartan {formatearDinero(necesidades.apartado)} al cerrar el mes:{" "}
            {datos.apartados.map((a) => `${a.nombre} ${formatearDinero(a.monto)}`).join(", ")}.
          </>
        )}
      </p>
      <div className="progreso">
        <div className="barra" role="progressbar" aria-valuenow={usado} aria-valuemin={0} aria-valuemax={100}
             aria-label="Ocio usado">
          <div className={esNegativo(ocio.queda) ? "relleno pasado" : "relleno"} style={{ width: `${usado}%` }} />
        </div>
        <span className="ayuda">
          Ocio: gastó {formatearDinero(ocio.gastado)} de {formatearDinero(ocio.limite)}
          {ocio.porcentaje_usado !== null && ` (${formatearPorcentaje(ocio.porcentaje_usado)})`}
          {ocio.deuda_anterior !== "0.00" &&
            ` · ya descontados ${formatearDinero(ocio.deuda_anterior)} que se pasó el mes anterior`}
        </span>
      </div>
      {ocio.aviso && <p className="aviso" role="status">{ocio.aviso}</p>}
    </div>
  );
}

function Periodo({ datos, colores }: { datos: RespuestaResumen["periodo"]; colores: Map<number, string> }) {
  const egresos = prepararCategorias(datos.categorias.egresos, colores);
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
          <div className="tarjeta bloque-grafico">
            <h3>Egresos por categoría</h3>
            <GraficoCategorias filas={egresos} />
          </div>
          <div className="tarjeta bloque-grafico">
            <h3>Distribución de los egresos</h3>
            <GraficoDona filas={egresos} total={datos.egresos} />
          </div>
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
  etiquetaPlan: string;    // el nombre en el plan («Necesidades»), para que coincida con Planes
  frase: string;
  valor: string;
  ejemplos: string;
  destacar?: boolean;
  guardado?: boolean;      // el cuadro de lo apartado: otro color, porque no es para gastar
  explicacion?: Explicacion;
  children?: ReactNode;    // un enlace o una línea extra al final
}

function CifraPlan({ nombre, etiquetaPlan, frase, valor, ejemplos, destacar = false, guardado = false,
                     explicacion, children }: PropiedadesCifraPlan) {
  const clases = ["tarjeta", "cifra", "cifra-plan", destacar ? "destacada" : "", guardado ? "guardado" : "",
                  esNegativo(valor) ? "negativa" : ""];
  return (
    <div className={clases.join(" ").replace(/\s+/g, " ").trim()}>
      <span className="cifra-plan-nombre">{nombre}{explicacion && <Ayuda explicacion={explicacion} />}</span>
      <span className="etiqueta etiqueta-plan">{etiquetaPlan}</span>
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
