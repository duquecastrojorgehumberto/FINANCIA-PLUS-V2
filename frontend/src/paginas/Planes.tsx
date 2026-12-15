// Pantalla de planes de distribución (v2, etapa 1: D-22 y D-23).
//
// Un plan dice cómo se reparte el ingreso: Necesidades 55 %, Educación 10 %...
// Se crea partiendo de una plantilla (6 jarras, 50/30/20...) y se pueden cambiar
// sus porcentajes, que deben sumar 100 %. Solo un plan está "en uso".
//
// Etapa 2 (D-25): cada porción de reserva guarda su parte en un bolsillo. Al usar el
// plan, la que no tiene se enlaza con el bolsillo de su mismo nombre (o se crea);
// en "Editar" se puede elegir otro.
//
// v2 (rediseño): bombillos 💡 que explican cada plantilla y cada porción
// (textos en util/explicaciones.ts). Al elegir una plantilla se ve su explicación.
//
// v2 (rediseño): «Usar este plan» es un botón grande arriba de cada plan sin usar, y
// pide confirmación antes de cambiar. El plan en uso se ve resaltado («✓ En uso»).
// «Editar» y «Archivar» quedan abajo como botones pequeños de borde: se ven como
// botones, pero el verde lleno queda solo para la acción principal.
import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router";

import { listarBolsillos } from "../api/bolsillos";
import { Ayuda } from "../componentes/Ayuda";
import { ErrorApi } from "../api/cliente";
import { accionPlan, crearPlan, editarPlan, listarPlanes, listarPlantillas } from "../api/planes";
import type { Bolsillo, Naturaleza, Plan, Plantilla } from "../api/tipos";
import { EXPLICACION_NATURALEZA, EXPLICACION_PLANTILLA, explicacionDePorcion } from "../util/explicaciones";
import { formatearPorcentaje } from "../util/formato";
import { esPorcentajeValido, NOMBRE_NATURALEZA, porcentajeParaEnviar, sumarPorcentajes } from "../util/planes";

function mensajeDe(e: unknown): string {
  return e instanceof ErrorApi ? e.message : "Ocurrió un error inesperado.";
}

type Formulario = { modo: "cerrado" } | { modo: "nuevo" } | { modo: "editar"; plan: Plan };

export function Planes() {
  const [planes, setPlanes] = useState<Plan[]>([]);
  const [plantillas, setPlantillas] = useState<Plantilla[]>([]);
  const [verArchivados, setVerArchivados] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formulario, setFormulario] = useState<Formulario>({ modo: "cerrado" });
  // «Editar mi plan →» (desde el reparto de un ingreso) llega con ?editar=en-uso.
  const [parametros, setParametros] = useSearchParams();

  async function cargar() {
    try {
      const [listaPlanes, listaPlantillas] = await Promise.all([listarPlanes(true), listarPlantillas()]);
      setPlanes(listaPlanes);
      setPlantillas(listaPlantillas);
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    void cargar();
  }, []);

  // Si llegó con ?editar=en-uso, abre de una vez el formulario del plan en uso.
  useEffect(() => {
    if (parametros.get("editar") !== "en-uso" || cargando) return;
    const enUso = planes.find((p) => p.en_uso);
    if (enUso) setFormulario({ modo: "editar", plan: enUso });
    setParametros({}, { replace: true });
  }, [parametros, cargando, planes, setParametros]);

  function abrirFormulario(nuevo: Formulario) {
    setError(null);
    setFormulario(nuevo);
  }

  async function alGuardar() {
    setFormulario({ modo: "cerrado" });
    await cargar();
  }

  const mostrados = verArchivados ? planes : planes.filter((p) => p.activo);
  const hayEnUso = planes.some((p) => p.en_uso);
  const nombreEnUso = planes.find((p) => p.en_uso)?.nombre ?? null;

  return (
    <section>
      <div className="titulo-con-acciones">
        <h1>Planes de distribución</h1>
        {formulario.modo === "cerrado" && (
          <button type="button" onClick={() => abrirFormulario({ modo: "nuevo" })}>Nuevo plan</button>
        )}
      </div>
      <p className="nota">
        Un plan dice cómo repartir su ingreso. Las porciones de <strong>necesidad</strong> y de <strong>ocio</strong>{" "}
        son dinero para gastar en el mes; las de <strong>reserva</strong> se guardan en un bolsillo. Elija el plan
        que quiere usar con «Usar este plan».
      </p>
      {!cargando && !hayEnUso && (
        <p className="aviso" role="status">Todavía no tiene un plan en uso.</p>
      )}

      {formulario.modo !== "cerrado" && plantillas.length > 0 && (
        <FormularioPlan
          key={formulario.modo === "editar" ? formulario.plan.id_plan : "nuevo"}
          plan={formulario.modo === "editar" ? formulario.plan : null}
          plantillas={plantillas}
          alGuardar={alGuardar}
          alCancelar={() => setFormulario({ modo: "cerrado" })}
        />
      )}

      <label className="casilla">
        <input type="checkbox" checked={verArchivados} onChange={(e) => setVerArchivados(e.target.checked)} />
        Mostrar también los planes archivados
      </label>

      {error && <p className="mensaje-error" role="alert">{error}</p>}

      {cargando ? (
        <p className="cargando">Cargando…</p>
      ) : mostrados.length === 0 ? (
        <p className="vacio">Todavía no tiene planes. Cree el primero con "Nuevo plan".</p>
      ) : (
        <div className="lista-tarjetas anchas">
          {mostrados.map((p) => (
            <TarjetaPlan key={p.id_plan} plan={p} plantillas={plantillas} nombreEnUso={nombreEnUso} alCambiar={cargar}
                         alEditar={() => abrirFormulario({ modo: "editar", plan: p })} />
          ))}
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Un plan
// ---------------------------------------------------------------------------

interface PropiedadesTarjeta {
  plan: Plan;
  plantillas: Plantilla[];   // para explicar el plan si conserva el nombre de su plantilla
  nombreEnUso: string | null;   // el plan que se deja de usar si se elige este (para la confirmación)
  alCambiar: () => Promise<void>;
  alEditar: () => void;
}

function TarjetaPlan({ plan: p, plantillas, nombreEnUso, alCambiar, alEditar }: PropiedadesTarjeta) {
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [confirmando, setConfirmando] = useState(false);   // pregunta antes de usar el plan

  async function ejecutar(accion: "usar" | "dejar-de-usar" | "archivar" | "reactivar") {
    setError(null);
    setOcupado(true);
    try {
      await accionPlan(p.id_plan, accion);
      setConfirmando(false);
      await alCambiar();
    } catch (e) {
      setError(mensajeDe(e));   // por ejemplo: "El plan está en uso. Ponga otro en uso..."
    } finally {
      setOcupado(false);
    }
  }

  const codigo = plantillas.find((pl) => pl.nombre === p.nombre)?.codigo;
  const explicacionPlan = codigo ? EXPLICACION_PLANTILLA[codigo] : undefined;
  const clases = ["tarjeta", "tarjeta-plan", p.activo ? "" : "archivada", p.en_uso ? "plan-en-uso" : ""];
  return (
    <article className={clases.join(" ").trim()}>
      <div className="cuenta-cabecera">
        <h3>{p.nombre}{explicacionPlan && <Ayuda explicacion={explicacionPlan} />}</h3>
        <span className={p.en_uso ? "etiqueta etiqueta-en-uso" : "etiqueta"}>
          {!p.activo ? "Archivado" : p.en_uso ? "✓ En uso" : "Sin usar"}
        </span>
      </div>

      {p.en_uso && <p className="plan-actual">Este es su plan actual: sus ingresos se reparten con él.</p>}

      {p.activo && !p.en_uso && !confirmando && (
        <button type="button" className="boton-usar-plan" disabled={ocupado}
                onClick={() => { setError(null); setConfirmando(true); }}>
          Usar este plan
        </button>
      )}

      {confirmando && (
        <div className="confirmar-plan" role="alertdialog" aria-label="Confirmar el cambio de plan">
          <p>
            <strong>¿Usar «{p.nombre}» desde ahora?</strong> Sus próximos ingresos se repartirán con este plan
            {nombreEnUso ? ` en lugar de «${nombreEnUso}»` : ""}. Los que ya se repartieron no cambian.
          </p>
          <div className="acciones">
            <button type="button" disabled={ocupado} onClick={() => void ejecutar("usar")}>
              {ocupado ? "Cambiando…" : "Sí, usar este plan"}
            </button>
            <button type="button" className="boton-secundario" disabled={ocupado} onClick={() => setConfirmando(false)}>
              Cancelar
            </button>
          </div>
        </div>
      )}

      <table className="tabla">
        <tbody>
          {p.porciones.map((porcion) => (
            <tr key={porcion.id_porcion}>
              <td>
                {porcion.nombre}
                <Ayuda explicacion={explicacionDePorcion(porcion.nombre, porcion.naturaleza)} />
              </td>
              <td className="ayuda">
                {porcion.nombre_bolsillo
                  ? `Reserva → bolsillo «${porcion.nombre_bolsillo}»`
                  : NOMBRE_NATURALEZA[porcion.naturaleza]}
              </td>
              <td className="numero">{formatearPorcentaje(porcion.porcentaje)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {p.aviso && <p className="aviso" role="status">{p.aviso}</p>}
      {error && <p className="mensaje-error" role="alert">{error}</p>}

      <div className="acciones acciones-secundarias">
        {p.en_uso && (
          <button type="button" className="boton-secundario boton-pequeno" disabled={ocupado}
                  onClick={() => void ejecutar("dejar-de-usar")}>
            Dejar de usar
          </button>
        )}
        {p.activo && (
          <button type="button" className="boton-secundario boton-pequeno" disabled={ocupado}
                  onClick={() => { setError(null); alEditar(); }}>
            Editar
          </button>
        )}
        <button type="button" className="boton-secundario boton-pequeno" disabled={ocupado}
                onClick={() => void ejecutar(p.activo ? "archivar" : "reactivar")}>
          {p.activo ? "Archivar" : "Reactivar"}
        </button>
      </div>
    </article>
  );
}

// ---------------------------------------------------------------------------
// Crear (desde una plantilla) o editar un plan
// ---------------------------------------------------------------------------

/** Una fila del formulario. "clave" solo sirve para que React distinga las filas. */
interface Fila {
  clave: number;
  id_porcion?: number;
  nombre: string;
  naturaleza: Naturaleza;
  porcentaje: string;   // lo que el usuario escribe: "55" o "12,5"
  id_bolsillo: number | null;   // solo RESERVA; null = se enlaza solo al usar el plan
}

let siguienteClave = 1;

function filasDePlantilla(plantilla: Plantilla): Fila[] {
  return plantilla.porciones.map((p) => ({
    clave: siguienteClave++, nombre: p.nombre, naturaleza: p.naturaleza, porcentaje: formatearCampo(p.porcentaje),
    id_bolsillo: null,
  }));
}

/** "55.00" → "55"   "12.50" → "12,5"   (valor de la API para un campo) */
function formatearCampo(porcentaje: string): string {
  return formatearPorcentaje(porcentaje).replace(" %", "");
}

interface PropiedadesFormulario {
  plan: Plan | null;   // null = nuevo
  plantillas: Plantilla[];
  alGuardar: () => Promise<void>;
  alCancelar: () => void;
}

function FormularioPlan({ plan, plantillas, alGuardar, alCancelar }: PropiedadesFormulario) {
  const [codigo, setCodigo] = useState(plantillas[0].codigo);
  const [nombre, setNombre] = useState(plan?.nombre ?? plantillas[0].nombre);
  const [filas, setFilas] = useState<Fila[]>(() =>
    plan
      ? plan.porciones.map((p) => ({
          clave: siguienteClave++, id_porcion: p.id_porcion, nombre: p.nombre, naturaleza: p.naturaleza,
          porcentaje: formatearCampo(p.porcentaje), id_bolsillo: p.id_bolsillo,
        }))
      : filasDePlantilla(plantillas[0]),
  );
  const [bolsillos, setBolsillos] = useState<Bolsillo[]>([]);   // los activos, para elegir dónde va cada reserva
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    listarBolsillos().then(setBolsillos).catch((e: unknown) => setError(mensajeDe(e)));
  }, []);

  function elegirPlantilla(nuevoCodigo: string) {
    const plantilla = plantillas.find((p) => p.codigo === nuevoCodigo);
    if (!plantilla) return;
    setCodigo(nuevoCodigo);
    setNombre(plantilla.nombre);
    setFilas(filasDePlantilla(plantilla));
  }

  function cambiarFila(clave: number, cambios: Partial<Fila>) {
    setFilas((actuales) => actuales.map((f) => (f.clave === clave ? { ...f, ...cambios } : f)));
  }

  function agregarFila() {
    setFilas((actuales) => [...actuales, { clave: siguienteClave++, nombre: "", naturaleza: "RESERVA", porcentaje: "", id_bolsillo: null }]);
  }

  function quitarFila(clave: number) {
    setFilas((actuales) => actuales.filter((f) => f.clave !== clave));
  }

  const suma = sumarPorcentajes(filas.map((f) => f.porcentaje));
  const sumaCorrecta = suma === "100.00";
  const explicacionPlantilla = plan === null ? EXPLICACION_PLANTILLA[codigo] : undefined;

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (filas.some((f) => !esPorcentajeValido(f.porcentaje))) {
      setError("Cada porcentaje debe ser un número mayor que 0 y máximo 100, con hasta 2 decimales. Por ejemplo: 12,5");
      return;
    }
    setError(null);
    setEnviando(true);
    const porciones = filas.map((f) => ({
      ...(f.id_porcion !== undefined ? { id_porcion: f.id_porcion } : {}),
      nombre: f.nombre,
      naturaleza: f.naturaleza,
      porcentaje: porcentajeParaEnviar(f.porcentaje),
      id_bolsillo: f.naturaleza === "RESERVA" ? f.id_bolsillo : null,
    }));
    try {
      if (plan) await editarPlan(plan.id_plan, nombre, porciones);
      else await crearPlan(nombre, porciones);
      await alGuardar();
    } catch (e) {
      setError(mensajeDe(e));   // por ejemplo: "Los porcentajes suman 90.00 %; deben sumar exactamente 100 %."
      setEnviando(false);
    }
  }

  return (
    <form className="tarjeta formulario-ancho" onSubmit={enviar}>
      <h2>{plan ? `Editar "${plan.nombre}"` : "Nuevo plan"}</h2>
      <div className="campos">
        {plan === null && (
          <label>
            Partir de la plantilla
            <select value={codigo} onChange={(e) => elegirPlantilla(e.target.value)}>
              {plantillas.map((p) => (
                <option key={p.codigo} value={p.codigo}>{p.nombre}</option>
              ))}
            </select>
          </label>
        )}
        <label>
          Nombre del plan
          <input type="text" value={nombre} onChange={(e) => setNombre(e.target.value)} required />
        </label>
      </div>
      {explicacionPlantilla && (
        <p className="explicacion-plantilla" role="status">
          <span aria-hidden="true">💡 </span>{explicacionPlantilla.texto}
        </p>
      )}

      {/* v2: en el celular cada fila se ve como una tarjeta; data-etiqueta pone el nombre de cada campo. */}
      <table className="tabla tabla-porciones">
        <thead>
          <tr>
            <th>Porción</th>
            <th>Naturaleza <Ayuda explicacion={{
              titulo: "Naturaleza",
              texto: `Dice qué se hace con el dinero de la porción. ${EXPLICACION_NATURALEZA.NECESIDAD.titulo}: ` +
                `${EXPLICACION_NATURALEZA.NECESIDAD.texto} ${EXPLICACION_NATURALEZA.OCIO.titulo}: ` +
                `${EXPLICACION_NATURALEZA.OCIO.texto} ${EXPLICACION_NATURALEZA.RESERVA.titulo}: ` +
                `${EXPLICACION_NATURALEZA.RESERVA.texto}`,
            }} /></th>
            <th>Porcentaje</th>
            <th>Se guarda en</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr key={f.clave}>
              <td data-etiqueta="Porción">
                <span className="campo-con-ayuda">
                  <input type="text" aria-label="Nombre de la porción" value={f.nombre} required
                         onChange={(e) => cambiarFila(f.clave, { nombre: e.target.value })} />
                  <Ayuda explicacion={explicacionDePorcion(f.nombre || "Porción nueva", f.naturaleza)} />
                </span>
              </td>
              <td data-etiqueta="Naturaleza">
                {/* La naturaleza de una porción guardada no cambia (D-23): se quita y se agrega otra. */}
                <select aria-label="Naturaleza" value={f.naturaleza} disabled={f.id_porcion !== undefined}
                        onChange={(e) => cambiarFila(f.clave, { naturaleza: e.target.value as Naturaleza })}>
                  {(Object.keys(NOMBRE_NATURALEZA) as Naturaleza[]).map((n) => (
                    <option key={n} value={n}>{NOMBRE_NATURALEZA[n]}</option>
                  ))}
                </select>
              </td>
              <td data-etiqueta="Porcentaje">
                <input type="text" inputMode="decimal" aria-label="Porcentaje" className="campo-porcentaje" value={f.porcentaje} required
                       onChange={(e) => cambiarFila(f.clave, { porcentaje: e.target.value })} />
              </td>
              <td data-etiqueta="Se guarda en">
                {f.naturaleza === "RESERVA" ? (
                  <select aria-label="Bolsillo" value={f.id_bolsillo ?? ""}
                          onChange={(e) => cambiarFila(f.clave, { id_bolsillo: e.target.value === "" ? null : Number(e.target.value) })}>
                    <option value="">Bolsillo con su mismo nombre</option>
                    {bolsillos.map((b) => (
                      <option key={b.id_bolsillo} value={b.id_bolsillo}>{b.nombre}</option>
                    ))}
                  </select>
                ) : (
                  <span className="ayuda">Para gastar</span>
                )}
              </td>
              <td className="celda-quitar">
                <button type="button" className="boton-enlace" onClick={() => quitarFila(f.clave)}
                        disabled={filas.length === 1}>
                  Quitar
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="acciones">
        <button type="button" className="boton-secundario" onClick={agregarFila}>Agregar porción</button>
        <span className={sumaCorrecta ? "ayuda" : "mensaje-error"} role="status">
          Suma: {formatearPorcentaje(suma)}{sumaCorrecta ? "" : " (debe ser 100 %)"}
        </span>
      </div>

      {error && <p className="mensaje-error" role="alert">{error}</p>}
      <div className="acciones">
        <button type="submit" disabled={enviando || !sumaCorrecta}>{enviando ? "Guardando…" : "Guardar"}</button>
        <button type="button" className="boton-secundario" onClick={alCancelar} disabled={enviando}>Cancelar</button>
      </div>
    </form>
  );
}
