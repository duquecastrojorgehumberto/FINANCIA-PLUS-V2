// v2 (diseño móvil, fase 1): lo primero que se ve en Inicio, SOLO en el celular.
//
//   1. Cuánto hay libre para gastar, en grande.
//   2. Accesos rápidos: Gasto, Ingreso, Transferir, Bolsillos.
//   3. Lo que queda este mes para vivir y para disfrutar.
//   4. Los últimos movimientos.
//
// Es un resumen: todo lo demás (explicaciones, gráficos, periodos) sigue en
// Resumen.tsx, detrás de «Ver todo el detalle». Los números vienen de la API.
import { useEffect, useState } from "react";
import { Link } from "react-router";

import { ErrorApi } from "../api/cliente";
import { listarMovimientos } from "../api/movimientos";
import type { MesConPlan, Movimiento, RespuestaResumen } from "../api/tipos";
import { esNegativo, formatearDinero, formatearFecha, restarDinero } from "../util/formato";
import { imagenDeMovimiento } from "../util/imagenes";
import { montoConSigno, nombreTipo } from "../util/movimientos";
import { atajosDePeriodo } from "../util/periodos";
import { Icono, type NombreIcono } from "./Icono";
import { ImagenCategoria } from "./ImagenCategoria";

const ACCESOS: { a: string; icono: NombreIcono; texto: string }[] = [
  { a: "/movimientos?nuevo=EGRESO", icono: "sale", texto: "Gasto" },
  { a: "/movimientos?nuevo=INGRESO", icono: "entra", texto: "Ingreso" },
  { a: "/transferencias?nuevo=1", icono: "transferir", texto: "Transferir" },
  { a: "/bolsillos", icono: "bolsillo", texto: "Bolsillos" },
];

const CUANTOS_MOVIMIENTOS = 4;

/** true si hay plan en uso o algo repartido este mes. */
export function hayPlan(mes: MesConPlan | null): mes is MesConPlan {
  return mes !== null && (mes.tiene_plan || mes.repartido !== "0.00");
}

/** «Libre para gastar»: lo disponible menos lo que está sin asignar (D-32). */
export function libreParaGastar(indicadores: RespuestaResumen["indicadores"], mes: MesConPlan | null): string {
  return restarDinero(indicadores.disponible, hayPlan(mes) ? mes.sin_asignar : "0.00");
}

interface Propiedades {
  nombre: string;
  indicadores: RespuestaResumen["indicadores"];
  mes: MesConPlan;
}

export function InicioCelular({ nombre, indicadores, mes }: Propiedades) {
  const conPlan = hayPlan(mes);
  return (
    <div className="inicio-celular">
      <div className="saldo-principal">
        <div className="saldo-encabezado">
          <h1>Hola, {nombre}</h1>
          <Link to="/mi-cuenta" aria-label="Mi cuenta"><Icono nombre="persona" /></Link>
        </div>
        <span>Libre para gastar</span>
        <strong>{formatearDinero(libreParaGastar(indicadores, mes))}</strong>
        <Link to="/cuentas">Total en cuentas {formatearDinero(indicadores.saldo_total)}</Link>
      </div>

      {indicadores.disponible_negativo && (
        <p className="aviso" role="status">
          Tiene reservado más dinero del que hay en sus cuentas. Revise sus bolsillos.
        </p>
      )}

      <nav className="accesos-rapidos" aria-label="Accesos rápidos">
        {ACCESOS.map((x) => (
          <Link key={x.a} to={x.a}>
            <span className="circulo"><Icono nombre={x.icono} /></span>
            {x.texto}
          </Link>
        ))}
      </nav>

      <h2>Este mes</h2>
      {conPlan ? (
        <>
          <Queda nombre="Para vivir" queda={mes.necesidades.queda} gastado={mes.necesidades.gastado}
                 total={mes.necesidades.asignado} />
          <Queda nombre="Para disfrutar" queda={mes.ocio.queda} gastado={mes.ocio.gastado} total={mes.ocio.limite} />
          {mes.ocio.aviso && <p className="aviso" role="status">{mes.ocio.aviso}</p>}
          {mes.sin_asignar !== "0.00" && (
            <p className="sin-asignar-celular">
              Sin asignar: <strong>{formatearDinero(mes.sin_asignar)}</strong>
              {!esNegativo(mes.sin_asignar) && <>{" "}<Link to="/bolsillos">Darle un destino</Link></>}
            </p>
          )}
        </>
      ) : (
        <div className="tarjeta">
          <p>Elija un plan para saber cuánto le queda cada mes.</p>
          <Link to="/planes" className="boton enlace-boton">Elegir un plan</Link>
        </div>
      )}

      <UltimosMovimientos />
    </div>
  );
}

function Queda({ nombre, queda, gastado, total }: { nombre: string; queda: string; gastado: string; total: string }) {
  // Number() aquí solo decide el ANCHO de la barra (un dibujo), no un valor de dinero.
  const usado = Number(total) > 0 ? Math.min(100, (Number(gastado) / Number(total)) * 100) : 0;
  const pasado = esNegativo(queda);
  return (
    <div className="tarjeta queda-celular">
      <div className="fila-celular">
        <span>{nombre}</span>
        <strong className={pasado ? "negativo" : undefined}>{formatearDinero(queda)}</strong>
      </div>
      <div className="barra" role="progressbar" aria-label={`Gastado de «${nombre}»`} aria-valuemin={0}
           aria-valuemax={100} aria-valuenow={Math.round(usado)}>
        <div className={pasado ? "relleno pasado" : "relleno"} style={{ width: `${usado}%` }} />
      </div>
      <small>Gastó {formatearDinero(gastado)} de {formatearDinero(total)}</small>
    </div>
  );
}

function UltimosMovimientos() {
  const [movimientos, setMovimientos] = useState<Movimiento[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Desde el mes pasado: basta para los últimos y no trae todo el historial al teléfono.
    const desde = atajosDePeriodo()[1].periodo.desde;
    listarMovimientos({ desde, estado: "VIGENTE" })
      .then((lista) => setMovimientos(lista.slice(0, CUANTOS_MOVIMIENTOS)))
      .catch((e: unknown) => setError(e instanceof ErrorApi ? e.message : "No se pudieron cargar los movimientos."));
  }, []);

  return (
    <>
      <div className="fila-celular">
        <h2>Últimos movimientos</h2>
        <Link to="/movimientos">Ver todos</Link>
      </div>
      <div className="tarjeta">
        {error && <p className="mensaje-error" role="alert">{error}</p>}
        {movimientos === null && !error && <p className="ayuda">Cargando…</p>}
        {movimientos?.length === 0 && <p className="ayuda">Aún no hay movimientos. Toque «Gasto» o «Ingreso».</p>}
        {movimientos !== null && movimientos.length > 0 && (
          <ul className="ultimos-movimientos">
            {movimientos.map((m) => (
              <li key={m.id_movimiento} className="fila-celular">
                <ImagenCategoria nombre={imagenDeMovimiento(m)} />
                <span className="texto-fila">
                  {m.nombre_categoria ?? nombreTipo(m)}
                  <small>{formatearFecha(m.fecha)} · {m.nombre_cuenta}</small>
                </span>
                <span className="numero">{montoConSigno(m)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
