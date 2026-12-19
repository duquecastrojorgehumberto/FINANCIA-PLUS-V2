// Textos de ayuda de la interfaz (v2, rediseño): lo que muestra el bombillo 💡.
//
// Están todos aquí, en un solo archivo, para revisarlos y corregirlos fácil.
// Son solo textos: no cambian ningún cálculo.
import type { Naturaleza } from "../api/tipos";

export interface Explicacion {
  titulo: string;
  texto: string;
  ejemplos?: string[];
}

// ---------------------------------------------------------------------------
// Las plantillas de planes (el código es el de app/servicios/plantillas_plan.py)
// ---------------------------------------------------------------------------

export const EXPLICACION_PLANTILLA: Record<string, Explicacion> = {
  seis_jarras: {
    titulo: "6 jarras (Eker)",
    texto:
      "La propuso T. Harv Eker en su libro «Los secretos de la mente millonaria». Imagina su sueldo repartido en " +
      "6 jarras, cada una con un fin: 55 % para vivir (necesidades), 10 % para aprender (educación), 10 % para " +
      "compras grandes que se planean (gastos grandes), 10 % para inversiones que algún día le den ingresos " +
      "(libertad financiera), 10 % para disfrutar sin culpa (diversión) y 5 % para ayudar a otros (dar). " +
      "Sirve si quiere un plan completo que, además de ahorrar, le dé espacio para aprender y disfrutar.",
  },
  "50_30_20": {
    titulo: "50/30/20 (Warren)",
    texto:
      "La popularizaron Elizabeth Warren y su hija Amelia Warren Tyagi en el libro «All Your Worth». Es la más " +
      "sencilla: 50 % para lo necesario (arriendo, servicios, mercado), 30 % para los deseos (salidas, gustos) " +
      "y 20 % para ahorrar. Sirve para empezar, porque solo hay que pensar en tres partes.",
  },
  "70_20_10": {
    titulo: "70/20/10",
    texto:
      "Es una regla popular, sin un autor único. 70 % para todos los gastos del mes, 20 % para ahorrar y 10 % " +
      "para invertir. (En otras versiones ese 10 % va a pagar deudas; aquí va a inversión porque la aplicación " +
      "no maneja deudas). Sirve si sus gastos del mes son altos y quiere un plan fácil.",
  },
  gasto_consciente: {
    titulo: "Gasto consciente (Sethi)",
    texto:
      "La propone Ramit Sethi en su libro «I Will Teach You to Be Rich». Primero se cubren los gastos fijos " +
      "(55 %), se invierte (10 %) y se ahorra (10 %); lo que queda (25 %) se gasta sin culpa en lo que a usted " +
      "le guste. Sirve si quiere disfrutar su dinero sabiendo que lo importante ya está cubierto.",
  },
  pagate_primero: {
    titulo: "Págate a ti primero",
    texto:
      "Es la idea del libro «El hombre más rico de Babilonia», de George S. Clason: apenas recibe su sueldo, " +
      "lo primero es guardar una parte para usted (10 %), antes de pagar cualquier otra cosa; con el resto " +
      "(90 %) vive. Sirve para crear el hábito de ahorrar sin complicarse.",
  },
};

// ---------------------------------------------------------------------------
// Las porciones de las plantillas (por su nombre, sin distinguir mayúsculas)
// ---------------------------------------------------------------------------

const PORCIONES: Record<string, Explicacion> = {
  necesidades: {
    titulo: "Necesidades (gastos básicos)",
    texto: "Los gastos básicos o fijos del mes: lo que tiene que pagar sí o sí para vivir.",
    ejemplos: ["arriendo", "servicios públicos", "mercado", "transporte o gasolina", "plan del celular"],
  },
  gastos: {
    titulo: "Gastos",
    texto: "Todos los gastos del mes, los básicos y los demás.",
    ejemplos: ["arriendo", "servicios", "mercado", "transporte", "salidas"],
  },
  "gastos fijos": {
    titulo: "Gastos fijos",
    texto: "Lo que paga todos los meses, más o menos por el mismo valor.",
    ejemplos: ["arriendo", "servicios públicos", "mercado", "transporte", "internet"],
  },
  educación: {
    titulo: "Educación",
    texto: "Dinero que se guarda para aprender cosas nuevas. Se aparta en un bolsillo.",
    ejemplos: ["cursos", "libros", "matrícula", "talleres"],
  },
  "gastos grandes": {
    titulo: "Gastos grandes",
    texto: "Dinero que se va juntando para compras grandes que se planean con tiempo. Se aparta en un bolsillo.",
    ejemplos: ["un computador", "un viaje", "arreglos de la moto", "electrodomésticos"],
  },
  "libertad financiera": {
    titulo: "Libertad financiera",
    texto:
      "Dinero que no se gasta nunca: se invierte para que algún día le dé ingresos sin trabajar. " +
      "Se aparta en un bolsillo.",
    ejemplos: ["CDT", "fondos de inversión", "acciones"],
  },
  diversión: {
    titulo: "Diversión",
    texto: "Dinero para disfrutar sin culpa en el mes. Tiene un límite: la aplicación le avisa cuando va por el 80 %.",
    ejemplos: ["salidas", "cine", "restaurantes", "hobbies"],
  },
  deseos: {
    titulo: "Deseos",
    texto: "Lo que le gusta pero no necesita para vivir. Tiene un límite en el mes y la aplicación le avisa al 80 %.",
    ejemplos: ["salidas", "ropa que no es necesaria", "suscripciones", "restaurantes"],
  },
  "gasto sin culpa": {
    titulo: "Gasto sin culpa",
    texto: "Lo que sobra después de lo importante: lo gasta en lo que quiera, sin sentirse mal. Tiene un límite en el mes.",
    ejemplos: ["salidas", "viajes cortos", "gustos", "hobbies"],
  },
  dar: {
    titulo: "Dar",
    texto: "Dinero para ayudar a otros. Se aparta en un bolsillo.",
    ejemplos: ["regalos", "donaciones", "ayudar a la familia"],
  },
  ahorro: {
    titulo: "Ahorro",
    texto: "Dinero que se guarda para emergencias o para metas. Se aparta en un bolsillo.",
    ejemplos: ["fondo de emergencias", "una meta como la moto o el viaje"],
  },
  inversión: {
    titulo: "Inversión",
    texto: "Dinero que se pone a crecer. Se aparta en un bolsillo hasta que lo invierta.",
    ejemplos: ["CDT", "fondos de inversión", "acciones"],
  },
};

// ---------------------------------------------------------------------------
// Las tres naturalezas de una porción
// ---------------------------------------------------------------------------

export const EXPLICACION_NATURALEZA: Record<Naturaleza, Explicacion> = {
  NECESIDAD: {
    titulo: "Necesidad",
    texto:
      "Dinero para los gastos básicos del mes. En el Inicio verá cuánto le queda. Si tiene bolsillos con un aporte " +
      "fijo al mes (por ejemplo, $ 125.000 para el seguro de la moto), ese valor sale de aquí.",
  },
  OCIO: {
    titulo: "Ocio",
    texto:
      "Dinero para gustos, con un límite en el mes. La aplicación le avisa cuando va por el 80 %. Lo que sobre " +
      "pasa al bolsillo «Me lo gané», su recompensa para un gusto grande.",
  },
  RESERVA: {
    titulo: "Reserva",
    texto: "No es para gastar en el mes: se guarda en un bolsillo apenas llega el ingreso.",
  },
};

/** La explicación de una porción: la de su nombre si se conoce; si no, la de su naturaleza. */
export function explicacionDePorcion(nombre: string, naturaleza: Naturaleza): Explicacion {
  return PORCIONES[nombre.trim().toLowerCase()] ?? { ...EXPLICACION_NATURALEZA[naturaleza], titulo: nombre };
}

// ---------------------------------------------------------------------------
// Otras pantallas
// ---------------------------------------------------------------------------

export const EXPLICACION: Record<string, Explicacion> = {
  saldo_total: {
    titulo: "Saldo total de cuentas",
    texto: "La suma de lo que hay hoy en todas sus cuentas: efectivo, bancos, Nequi...",
  },
  reservado: {
    titulo: "Reservado en bolsillos",
    texto: "El dinero que ya tiene apartado para algo (ahorro, metas). Sigue en sus cuentas, pero no es para gastar.",
  },
  disponible: {
    titulo: "Libre para gastar",
    texto:
      "Lo que tiene en sus cuentas menos lo reservado en bolsillos: el dinero que de verdad puede usar. " +
      "Con su plan, es lo que le queda este mes para vivir (Necesidades) y para disfrutar (Ocio). " +
      "Toque «¿De dónde sale?» para ver el detalle.",
  },
  sin_asignar: {
    titulo: "Sin asignar",
    texto:
      "Dinero que está en sus cuentas y todavía no tiene un uso: no es del presupuesto del mes ni está en un bolsillo. " +
      "Sale del saldo inicial de sus cuentas, de ingresos sin plan o de lo que no gastó en meses anteriores. " +
      "Lo ideal es darle un destino: páselo a un bolsillo con «Agregar dinero».",
  },
  queda_necesidades: {
    titulo: "Para vivir (Necesidades)",
    texto:
      "El dinero para el sustento del día a día: los gastos fijos y básicos que sí o sí tiene cada mes. Es lo que " +
      "su plan repartió este mes para eso, menos lo que ya gastó. Ya tiene descontados los aportes fijos a sus " +
      "bolsillos (por ejemplo, el de la moto) y lo que pasó de aquí a un bolsillo. Lo que sobre al terminar el " +
      "mes pasa a «Sin asignar».",
    ejemplos: ["arriendo", "servicios", "comida", "transporte"],
  },
  queda_ocio: {
    titulo: "Para disfrutar (Ocio)",
    texto:
      "El dinero para lo que no necesita pero le da gusto y bienestar: también se trabaja para eso. Lo que sobre " +
      "al terminar el mes pasa al bolsillo «Me lo gané». Si se pasa, el exceso se cubre primero con «Me lo gané» y lo que " +
      "falte se descuenta del ocio del mes siguiente.",
    ejemplos: ["salidas", "antojos", "planes con amigos", "hobbies"],
  },
  me_lo_gane: {
    titulo: "Me lo gané",
    texto:
      "Su recompensa por controlar el ocio. Lo que no gasta en «Para disfrutar» no se pierde ni se gasta el mes " +
      "siguiente: se guarda aquí, mes a mes. Así, gastar menos en lo que no le hace bien se convierte en algo que " +
      "quiere de verdad. Póngale una meta y véala crecer. Si un mes se pasa del ocio, de aquí se cubre primero.",
    ejemplos: ["unas vacaciones", "una bicicleta", "una cena especial", "un concierto"],
  },
  reservas_mes: {
    titulo: "Guardado con propósito (Reservas)",
    texto:
      "La parte de sus ingresos de este mes que su plan apartó en bolsillos: ahorro y metas. No es para gastar " +
      "en el mes; sigue en sus cuentas, pero ya no cuenta como «Libre para gastar».",
    ejemplos: ["fondo de emergencias", "educación", "un viaje"],
  },
  va_a: {
    titulo: "Va a",
    texto:
      "Para qué queda cada parte del ingreso. «Para gastar»: es para los gastos del mes (para vivir o para " +
      "disfrutar). «Bolsillo»: se aparta para esa meta. En los dos casos el dinero sigue en la misma cuenta; " +
      "lo del bolsillo ya no cuenta como «Libre para gastar».",
  },
  bolsillo: {
    titulo: "Bolsillo",
    texto:
      "Dinero que aparta para algo, sin sacarlo de sus cuentas. Puede ser un ahorro libre o una meta con un " +
      "valor y una fecha.",
    ejemplos: ["fondo de emergencias", "la moto", "un viaje"],
  },
  transferencia: {
    titulo: "Transferencia",
    texto:
      "Pasar dinero de una de sus cuentas a otra. No es un ingreso ni un gasto: su dinero total sigue igual.",
    ejemplos: ["sacar del cajero (banco → efectivo)", "pasar de Bancolombia a Nequi"],
  },
  ajuste: {
    titulo: "Ajuste de saldo",
    texto:
      "Sirve para cuadrar una cuenta cuando el saldo de la aplicación no coincide con el real (por ejemplo, " +
      "olvidó anotar algo). No cuenta como ingreso ni como gasto.",
  },
  repartir: {
    titulo: "Repartir",
    texto:
      "Si la marca, cada ingreso de esta categoría (por ejemplo, su sueldo) se reparte solo con su plan en uso: " +
      "una parte para gastos básicos, otra para ocio y otra a sus bolsillos.",
  },
  naturaleza_gasto: {
    titulo: "Necesidad, Ocio o Ahorro",
    texto:
      "Dice de dónde sale lo que gasta en esta categoría. «Necesidad»: gastos fijos de cada mes, se descuentan " +
      "de «Para vivir». «Ocio»: gustos, se descuentan de «Para disfrutar». «Ahorro»: gastos de vez en cuando " +
      "que se pagan con un bolsillo (la categoría dice con cuál); no tocan su presupuesto del mes.",
  },
};

// ---------------------------------------------------------------------------
// Campos del formulario «Registrar movimiento» (v2, rediseño). Cambian según sea
// ingreso o egreso. La fecha no lleva bombillo: se entiende sola.
// ---------------------------------------------------------------------------

export interface ExplicacionesFormulario {
  cuenta: Explicacion;
  categoria: Explicacion;
  monto: Explicacion;
  descripcion: Explicacion;
}

export const CAMPOS_MOVIMIENTO: Record<"INGRESO" | "EGRESO", ExplicacionesFormulario> = {
  INGRESO: {
    cuenta: {
      titulo: "Cuenta",
      texto:
        "La cuenta a la que le llegó el dinero: donde le consignaron, le transfirieron o guardó el efectivo. " +
        "El saldo de esa cuenta sube con este ingreso. Si no aparece en la lista, elija «+ Crear nueva cuenta».",
      ejemplos: ["su cuenta de nómina en el banco", "Nequi", "Daviplata", "efectivo"],
    },
    categoria: {
      titulo: "Categoría",
      texto:
        "De dónde vino el dinero. Primero elija el grupo y luego el detalle (la subcategoría). " +
        "Así, en Inicio, puede ver de dónde vienen sus ingresos.",
      ejemplos: ["Salario › Sueldo mensual, para el pago de cada mes", "Otros ingresos › Regalos, para el dinero que le regalaron"],
    },
    monto: {
      titulo: "Monto",
      texto: "La cantidad de dinero que le llegó: lo que le depositaron o le pagaron. Escríbala sin puntos de miles.",
      ejemplos: ["2400000 para un sueldo de $ 2.400.000"],
    },
    descripcion: {
      titulo: "Descripción",
      texto: "Una nota corta para reconocer este ingreso después en el historial. No es obligatoria.",
      ejemplos: ["Sueldo de diciembre", "Prima de mitad de año"],
    },
  },
  EGRESO: {
    cuenta: {
      titulo: "Cuenta",
      texto:
        "La cuenta de donde salió el dinero: con la que pagó. El saldo de esa cuenta baja con este gasto. " +
        "Si no aparece en la lista, elija «+ Crear nueva cuenta».",
      ejemplos: ["la tarjeta débito de su banco", "Nequi", "efectivo"],
    },
    categoria: {
      titulo: "Categoría",
      texto:
        "En qué gastó el dinero. Primero elija el grupo y luego el detalle (la subcategoría). " +
        "Así, en Inicio, puede ver en qué se le va el dinero.",
      ejemplos: ["Alimentación › Mercado", "Vivienda › Arriendo", "Transporte › Combustible"],
    },
    monto: {
      titulo: "Monto",
      texto: "Cuánto pagó. Escríbalo sin puntos de miles.",
      ejemplos: ["85000 para un mercado de $ 85.000"],
    },
    descripcion: {
      titulo: "Descripción",
      texto: "Una nota corta para reconocer este gasto después en el historial. No es obligatoria.",
      ejemplos: ["Mercado de la semana", "Arriendo de diciembre"],
    },
  },
};
