// v2 (D-41): política de privacidad. Es PÚBLICA (no pide sesión): Google Play
// pide una dirección web con ella, y la Ley 1581 de 2012 (Colombia) pide decir
// qué datos se guardan, para qué y cómo ejercer los derechos sobre ellos.
// Si algún día se agregan anuncios, hay que actualizar esta página.
import { Link } from "react-router";

import { useSesion } from "../sesion/ContextoSesion";

/** Fecha de la última actualización de este texto. */
const ACTUALIZADA = "18 de diciembre de 2026";

/** Correo para preguntas y para pedir el borrado sin poder entrar (lo pide Google Play). */
const CORREO_CONTACTO = "duquecastrojorgehumberto@gmail.com";

export function Privacidad() {
  const { usuario } = useSesion();
  return (
    <div className="pagina-texto">
      <article className="tarjeta">
        <p><Link to="/">← {usuario ? "Volver a FINANCIA+" : "Ir a FINANCIA+"}</Link></p>
        <h1>Política de privacidad de FINANCIA+</h1>
        <p className="ayuda">Última actualización: {ACTUALIZADA}.</p>

        <h2>Qué es FINANCIA+</h2>
        <p>
          Una aplicación gratuita para llevar sus finanzas personales: anotar ingresos y gastos, repartir su sueldo con
          un plan y apartar dinero en bolsillos. Es un proyecto académico. <strong>No se conecta a ningún banco</strong> y
          no mueve dinero real: solo guarda lo que usted escribe.
        </p>

        <h2>Qué datos guardamos</h2>
        <ul>
          <li><strong>Para su cuenta:</strong> su nombre, su correo y su contraseña. La contraseña se guarda cifrada (como
            un «hash»): nadie, ni quien administra la aplicación, puede leerla.</li>
          <li><strong>Lo que usted registra:</strong> sus cuentas y saldos, movimientos, transferencias, categorías,
            bolsillos y planes.</li>
        </ul>
        <p>No pedimos su cédula, su ubicación, sus contactos ni datos de tarjetas o bancos.</p>

        <h2>Para qué los usamos</h2>
        <p>
          Solo para mostrarle sus finanzas y hacer los cálculos de la aplicación. <strong>No vendemos ni compartimos sus
          datos</strong> con nadie, y no los usamos para publicidad.
        </p>

        <h2>Dónde se guardan y cómo se protegen</h2>
        <ul>
          <li>En servidores de Render (la aplicación) y Neon (la base de datos), en Estados Unidos.</li>
          <li>Todo viaja cifrado por HTTPS.</li>
          <li>Cada persona solo puede ver sus propios datos.</li>
          <li>Usamos una sola cookie, la de la sesión, para saber que usted ya entró. No usamos cookies de publicidad
            ni de seguimiento.</li>
        </ul>

        <h2>Sus derechos</h2>
        <p>
          Según la Ley 1581 de 2012 de Colombia, usted puede conocer, actualizar y corregir sus datos, y pedir que se
          borren. Casi todo lo puede hacer usted mismo dentro de la aplicación.
        </p>

        <h2>Cómo borrar su cuenta y sus datos</h2>
        <ol>
          <li>Inicie sesión en FINANCIA+.</li>
          <li>Abra <strong>Mi cuenta</strong>: en el computador, toque su nombre en el menú; en el celular, toque «Más».</li>
          <li>En «Borrar mi cuenta», escriba su contraseña y confirme.</li>
        </ol>
        <p>
          Se borran de inmediato su usuario y <strong>todos</strong> sus datos. No queda ninguna copia y no se puede
          deshacer.
        </p>
        <p>
          Si no puede entrar, escriba a <a href={`mailto:${CORREO_CONTACTO}`}>{CORREO_CONTACTO}</a> desde el correo
          con el que se registró, y pida que borremos su cuenta.
        </p>

        <h2>Contacto</h2>
        <p>
          Para preguntas sobre sus datos o esta política, escriba a{" "}
          <a href={`mailto:${CORREO_CONTACTO}`}>{CORREO_CONTACTO}</a>.
        </p>

        <h2>Cambios a esta política</h2>
        <p>Si esta política cambia, se actualizará la fecha de arriba.</p>
      </article>
    </div>
  );
}
