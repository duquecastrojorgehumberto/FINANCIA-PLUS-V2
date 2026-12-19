// Asistente de bienvenida (v2, rediseño fase 2): guía a un usuario nuevo en 3 pasos.
//
//   1. Bienvenida: qué puede hacer en FINANCIA+.
//   2. Sus cuentas: qué es una cuenta y por qué se crea primero; crea una o varias.
//   3. ¡Listo!: lleva a registrar el primer ingreso, a elegir un plan o al inicio.
//
// Se abre solo después de registrarse (Registro.tsx) y también desde el menú
// («Guía de inicio»). No guarda nada propio: las cuentas se crean con la misma
// función que usa la pantalla Cuentas (crearCuenta).
import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router";

import { ErrorApi } from "../api/cliente";
import { crearCuenta, listarCuentas } from "../api/cuentas";
import type { Cuenta, TipoCuenta } from "../api/tipos";
import { CampoDinero } from "../componentes/CampoDinero";
import { useSesion } from "../sesion/ContextoSesion";
import { dineroParaEnviar, esDineroValido, formatearDinero } from "../util/formato";
import { NOMBRES_TIPO } from "../componentes/FormularioCuenta";

/** Cuentas que casi todos tienen. Al tocar una, se llena el formulario. */
export const SUGERENCIAS: { nombre: string; tipo: TipoCuenta; ayuda: string }[] = [
  { nombre: "Efectivo", tipo: "EFECTIVO", ayuda: "el dinero de su billetera" },
  { nombre: "Bancolombia", tipo: "AHORROS", ayuda: "por ejemplo, donde le llega la nómina" },
  { nombre: "Nequi", tipo: "BILLETERA_DIGITAL", ayuda: "billetera en el celular" },
  { nombre: "Nubank", tipo: "AHORROS", ayuda: "por ejemplo, donde ahorra" },
];

function mensajeDe(e: unknown): string {
  return e instanceof ErrorApi ? e.message : "Ocurrió un error inesperado.";
}

export function Bienvenida() {
  const { usuario } = useSesion();
  const [paso, setPaso] = useState<1 | 2 | 3>(1);
  const [cuentas, setCuentas] = useState<Cuenta[]>([]);

  useEffect(() => {
    listarCuentas().then(setCuentas).catch(() => setCuentas([]));   // si ya tiene cuentas, se muestran en el paso 2
  }, []);

  return (
    <div className="pagina-bienvenida">
      <div className="tarjeta asistente">
        <p className="pasos" aria-label={`Paso ${paso} de 3`}>
          {[1, 2, 3].map((n) => (
            <span key={n} className={n <= paso ? "punto activo" : "punto"} />
          ))}
          <span className="ayuda">Paso {paso} de 3</span>
        </p>

        {paso === 1 && (
          <>
            <h1>¡Hola, {usuario?.nombre}! Bienvenido a FINANCIA+</h1>
            <p>Aquí va a llevar la cuenta de su dinero, sin conectarse a ningún banco. Con FINANCIA+ puede:</p>
            <ul className="lista-beneficios">
              <li><strong>Anotar</strong> lo que le entra (ingresos) y lo que gasta (egresos).</li>
              <li><strong>Repartir su sueldo</strong> con un plan: cuánto para necesidades, cuánto para gustos y cuánto para ahorrar.</li>
              <li><strong>Apartar dinero en bolsillos</strong> para sus metas, como una moto o un viaje.</li>
            </ul>
            <p>Le tomará un minuto dejarlo listo.</p>
            <div className="acciones">
              <button type="button" onClick={() => setPaso(2)}>Empezar</button>
              <Link to="/" className="boton-secundario enlace-boton">Saltar la guía</Link>
            </div>
          </>
        )}

        {paso === 2 && (
          <PasoCuentas cuentas={cuentas} alCrear={(c) => setCuentas([...cuentas, c])}
                       alSeguir={() => setPaso(3)} alVolver={() => setPaso(1)} />
        )}

        {paso === 3 && (
          <>
            <h1>¡Listo!</h1>
            <p>
              Ya tiene {cuentas.length === 1 ? "1 cuenta" : `${cuentas.length} cuentas`}. Ahora puede registrar lo que
              le entra y lo que gasta. Siempre tendrá a la mano el botón <strong>+</strong> para registrar.
            </p>
            <div className="opciones-finales">
              <Link to="/movimientos?nuevo=INGRESO" className="opcion-final">
                <strong>Registrar mi primer ingreso</strong>
                <span className="ayuda">Por ejemplo, su sueldo.</span>
              </Link>
              <Link to="/planes" className="opcion-final">
                {/* v2 (D-40): la cuenta nueva ya trae el plan 50/30/20 en uso. */}
                <strong>Ver mi plan para repartir el sueldo</strong>
                <span className="ayuda">Ya viene listo el 50/30/20: para vivir, para disfrutar y ahorro. Lo puede cambiar.</span>
              </Link>
              <Link to="/" className="opcion-final">
                <strong>Ir al inicio</strong>
                <span className="ayuda">Ver el resumen de su dinero.</span>
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Paso 2: crear las cuentas
// ---------------------------------------------------------------------------

interface PropiedadesPasoCuentas {
  cuentas: Cuenta[];
  alCrear: (cuenta: Cuenta) => void;
  alSeguir: () => void;
  alVolver: () => void;
}

function PasoCuentas({ cuentas, alCrear, alSeguir, alVolver }: PropiedadesPasoCuentas) {
  const [nombre, setNombre] = useState("");
  const [tipo, setTipo] = useState<TipoCuenta>("AHORROS");
  const [saldo, setSaldo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const nombresCreados = new Set(cuentas.map((c) => c.nombre.toLowerCase()));

  function elegir(sugerencia: (typeof SUGERENCIAS)[number]) {
    setNombre(sugerencia.nombre);
    setTipo(sugerencia.tipo);
    setError(null);
  }

  async function agregar(evento: FormEvent) {
    evento.preventDefault();
    if (!esDineroValido(saldo)) {
      setError("Escriba cuánto tiene hoy, solo con números, sin puntos de miles. Si no tiene nada, escriba 0.");
      return;
    }
    setError(null);
    setEnviando(true);
    try {
      alCrear(await crearCuenta({ nombre: nombre.trim(), tipo, saldo_inicial: dineroParaEnviar(saldo) }));
      setNombre("");
      setSaldo("");
    } catch (e) {
      setError(mensajeDe(e));   // por ejemplo: "Ya tiene una cuenta activa con ese nombre."
    } finally {
      setEnviando(false);
    }
  }

  function seguir() {
    if (cuentas.length === 0) {
      setError("Agregue al menos una cuenta para seguir: sin cuentas no se pueden registrar movimientos.");
      return;
    }
    alSeguir();
  }

  return (
    <>
      <h1>Primero, sus cuentas</h1>
      <p>
        Una <strong>cuenta</strong> es cada lugar donde tiene dinero: su billetera, la cuenta del banco donde le pagan,
        Nequi... Se crean primero porque cada ingreso o gasto sale de una cuenta o llega a una. Escriba cuánto tiene
        hoy en cada una; desde ahí FINANCIA+ calcula el saldo.
      </p>

      <p className="ayuda sin-margen">Toque una para llenar el formulario:</p>
      <div className="sugerencias">
        {SUGERENCIAS.filter((s) => !nombresCreados.has(s.nombre.toLowerCase())).map((s) => (
          <button key={s.nombre} type="button" className="sugerencia" onClick={() => elegir(s)}>
            <strong>{s.nombre}</strong>
            <span className="ayuda">{s.ayuda}</span>
          </button>
        ))}
      </div>

      <form className="formulario-cuenta-rapida" onSubmit={agregar}>
        <div className="campos">
          <label>
            Nombre de la cuenta
            <input type="text" value={nombre} onChange={(e) => setNombre(e.target.value)} required
                   placeholder="Bancolombia nómina" />
          </label>
          <label>
            Tipo
            <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoCuenta)}>
              {Object.entries(NOMBRES_TIPO).map(([valor, texto]) => (
                <option key={valor} value={valor}>{texto}</option>
              ))}
            </select>
          </label>
          <CampoDinero etiqueta="¿Cuánto tiene hoy?" valor={saldo} alCambiar={setSaldo} />
        </div>
        <button type="submit" className="boton-secundario" disabled={enviando}>
          {enviando ? "Agregando…" : "Agregar cuenta"}
        </button>
      </form>

      {cuentas.length > 0 && (
        <ul className="cuentas-creadas">
          {cuentas.map((c) => (
            <li key={c.id_cuenta}>
              <span>✓ {c.nombre} <span className="ayuda">· {NOMBRES_TIPO[c.tipo]}</span></span>
              <span>{formatearDinero(c.saldo)}</span>
            </li>
          ))}
        </ul>
      )}

      {error && <p className="mensaje-error" role="alert">{error}</p>}
      <div className="acciones">
        <button type="button" onClick={seguir}>Siguiente</button>
        <button type="button" className="boton-secundario" onClick={alVolver}>Atrás</button>
      </div>
    </>
  );
}
