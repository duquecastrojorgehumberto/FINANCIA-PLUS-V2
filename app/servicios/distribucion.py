"""Necesidades y ocio del mes con el plan (v2, etapa 3: decisiones D-27 y D-28).

Cifras del mes
  * Para necesidades = lo que recibieron las porciones de NECESIDAD de los
    ingresos repartidos del mes, menos los egresos en categorías de necesidad.
  * Para ocio = lo que recibieron las porciones de OCIO, menos lo que se pasó el
    mes anterior y Gustos no cubrió, menos los egresos en categorías de ocio.
    Así el límite crece si se gana más (D-28).
  * Los egresos en categorías NINGUNA no cuentan en ningún límite (D-27).
  * Aviso al usar el 80 % del ocio, y otro si se pasa.

Cierre del mes (D-28)
  Cuando un mes termina, lo que sobró del ocio se suma al bolsillo «Gustos»
  (se crea si no existe). Si se pasó, el exceso se resta primero de Gustos y lo
  que falte se resta del ocio del mes siguiente. Queda anotado en cierre_ocio.

  No hay un proceso que corra a medianoche: los meses que ya terminaron se
  cierran, en orden, la primera vez que se consulta el resumen después. Se
  empieza en el mes del primer ingreso repartido (antes no había plan).
  Un mes cerrado no cambia: si después se corrige un movimiento de ese mes,
  el cierre queda como estaba.

Dinero que se pasa del presupuesto a un bolsillo (D-32)
  «Agregar dinero» a un bolsillo dice de dónde sale (método de sobres: cada
  peso tiene un trabajo):
    * SIN_ASIGNAR: lo libre que no es del presupuesto del mes (saldo inicial,
      ingresos sin plan, sobrantes). No se puede tomar más de lo que hay.
    * NECESIDAD u OCIO: baja «Para vivir» o «Para disfrutar» del mes en esa
      cantidad (tabla aporte_presupuesto). Tampoco más de lo que queda.
  Para sacarlo de otro bolsillo está «Pasar a otro bolsillo» (D-29).
  Datos de antes de D-32: si se agregó a un bolsillo más de lo que había sin
  asignar, «Sin asignar» queda en negativo. «Corregir» deja al usuario decir de
  dónde salió (para vivir o para disfrutar, anotado contra el bolsillo que lo
  recibió) o devolverlo desde un bolsillo. La aplicación no lo adivina.

«Me lo gané» (D-33)
  El bolsillo de lo que sobra del ocio se llamaba «Gustos»; ahora es «Me lo
  gané» (migración 0011): una recompensa por controlar el ocio, para un gusto
  grande. Inicio muestra lo que ganó el mes pasado (o lo que cubrió si se pasó),
  la racha de meses seguidos en que le sobró ocio y, si tiene, su meta.

Aporte mensual fijo (D-29)
  Un bolsillo puede tener un aporte mensual (Moto: 125.000). Sale de lo
  repartido a necesidades: durante el mes se descuenta de lo que queda para
  gastar, y al cerrar el mes pasa al bolsillo (cierre_aporte). Si lo repartido
  no alcanza, recibe lo que haya, en el orden en que se crearon los bolsillos.
"""

from dataclasses import dataclass
from datetime import date
from decimal import Decimal

import psycopg

from app.entidades.bolsillo import Bolsillo
from app.repositorios.bolsillos import BolsilloRepositorio
from app.repositorios.distribucion import DistribucionRepositorio
from app.repositorios.planes import PlanRepositorio
from app.errores import ErrorNegocio, NoEncontrado
from app.servicios.montos import texto_pesos
from app.servicios.plata_bolsillos import PlataBolsillos
from app.servicios.resumen import ResumenServicio, porcentaje
from app.servicios.validaciones import validar_dinero

CERO = Decimal("0")
AVISO_OCIO = Decimal("80")   # D-28: aviso al usar el 80 % del ocio
NOMBRE_GUSTOS = "Me lo gané"   # D-33 (antes «Gustos», D-28)
DESCRIPCION_GUSTOS = "Lo que no gastó en ocio: su recompensa para un gusto grande."
ORIGENES = ("SIN_ASIGNAR", "NECESIDAD", "OCIO")   # D-32: de dónde sale lo que se agrega a un bolsillo


def primer_dia(fecha: date) -> date:
    return fecha.replace(day=1)


def mes_siguiente(mes: date) -> date:
    return date(mes.year + 1, 1, 1) if mes.month == 12 else date(mes.year, mes.month + 1, 1)


def mes_anterior(mes: date) -> date:
    return date(mes.year - 1, 12, 1) if mes.month == 1 else date(mes.year, mes.month - 1, 1)


def _texto(valor: Decimal) -> str:
    return f"{valor:.2f}"


@dataclass(frozen=True)
class Apartado:
    """D-29: lo que se aparta este mes para un bolsillo con aporte mensual."""

    bolsillo: Bolsillo
    monto: Decimal      # el aporte, o menos si lo repartido a necesidades no alcanza

    def datos_publicos(self) -> dict:
        return {
            "id_bolsillo": self.bolsillo.id_bolsillo,
            "nombre": self.bolsillo.nombre,
            "aporte_mensual": _texto(self.bolsillo.aporte_mensual),
            "monto": _texto(self.monto),
        }


@dataclass(frozen=True)
class EstadoMes:
    mes: date
    tiene_plan: bool
    repartido: Decimal                 # todo lo repartido de los ingresos del mes
    necesidades_asignado: Decimal
    necesidades_gastado: Decimal
    ocio_asignado: Decimal
    ocio_deuda_anterior: Decimal       # lo que se pasó el mes anterior y Gustos no cubrió
    ocio_gastado: Decimal
    gustos: Decimal | None             # valor actual del bolsillo Gustos (None si no existe)
    apartados: tuple[Apartado, ...] = ()   # D-29: aportes mensuales fijos
    necesidades_tomado: Decimal = CERO     # D-32: pasado a bolsillos desde «Para vivir»
    ocio_tomado: Decimal = CERO            # D-32: pasado a bolsillos desde «Para disfrutar»
    # D-33: «Me lo gané»
    gustos_id: int | None = None
    gustos_objetivo: Decimal | None = None         # su meta (vacaciones, bicicleta...), si tiene
    gustos_progreso: Decimal | None = None         # % de la meta (lo calcula el bolsillo, RN-48)
    ganado_mes_anterior: Decimal = CERO            # lo que sobró del ocio el mes pasado
    cubierto_mes_anterior: Decimal = CERO          # lo que cubrió porque el mes pasado se pasó
    racha: int = 0                                 # meses cerrados seguidos en que sobró ocio

    def total_apartado(self) -> Decimal:
        return sum((a.monto for a in self.apartados), CERO)

    def queda_necesidades(self) -> Decimal:
        return self.necesidades_asignado - self.total_apartado() - self.necesidades_tomado - self.necesidades_gastado

    def limite_ocio(self) -> Decimal:
        return self.ocio_asignado - self.ocio_deuda_anterior - self.ocio_tomado

    def queda_ocio(self) -> Decimal:
        return self.limite_ocio() - self.ocio_gastado

    def porcentaje_ocio_usado(self) -> Decimal | None:
        limite = self.limite_ocio()
        return porcentaje(self.ocio_gastado, limite) if limite > 0 else None

    def aviso_ocio(self) -> str | None:
        """D-28: al 80 % se avisa; si se pasa, se explica qué pasará al cerrar el mes."""
        if self.queda_ocio() < 0:
            return (f"Se pasó del ocio del mes por {texto_pesos(-self.queda_ocio())}. Al cerrar el mes se "
                    f"cubre con el bolsillo «{NOMBRE_GUSTOS}» y lo que falte se resta del ocio del mes siguiente.")
        usado = self.porcentaje_ocio_usado()
        if usado is not None and usado >= AVISO_OCIO:
            return (f"Ya usó el {usado:.0f} % de su dinero de ocio del mes: "
                    f"le quedan {texto_pesos(self.queda_ocio())}.")
        return None

    def datos_publicos(self) -> dict:
        usado = self.porcentaje_ocio_usado()
        return {
            "mes": self.mes.strftime("%Y-%m"),
            "tiene_plan": self.tiene_plan,
            "repartido": _texto(self.repartido),
            "necesidades": {
                "asignado": _texto(self.necesidades_asignado),
                "gastado": _texto(self.necesidades_gastado),
                "apartado": _texto(self.total_apartado()),
                "tomado": _texto(self.necesidades_tomado),
                "queda": _texto(self.queda_necesidades()),
            },
            "apartados": [a.datos_publicos() for a in self.apartados],
            "ocio": {
                "asignado": _texto(self.ocio_asignado),
                "deuda_anterior": _texto(self.ocio_deuda_anterior),
                "tomado": _texto(self.ocio_tomado),
                "limite": _texto(self.limite_ocio()),
                "gastado": _texto(self.ocio_gastado),
                "queda": _texto(self.queda_ocio()),
                "porcentaje_usado": f"{usado:.1f}" if usado is not None else None,
                "aviso": self.aviso_ocio(),
            },
            "gustos": _texto(self.gustos) if self.gustos is not None else None,
            "me_lo_gane": {
                "id_bolsillo": self.gustos_id,
                "valor": _texto(self.gustos) if self.gustos is not None else None,
                "objetivo": _texto(self.gustos_objetivo) if self.gustos_objetivo is not None else None,
                "progreso_porcentaje": _texto(self.gustos_progreso) if self.gustos_progreso is not None else None,
                "ganado_mes_anterior": _texto(self.ganado_mes_anterior),
                "cubierto_mes_anterior": _texto(self.cubierto_mes_anterior),
                "racha": self.racha,
            },
        }


class DistribucionServicio:
    def __init__(self, con: psycopg.Connection):
        self.con = con
        self.distribucion = DistribucionRepositorio(con)
        self.bolsillos = BolsilloRepositorio(con)
        self.planes = PlanRepositorio(con)
        self.plata = PlataBolsillos(con)

    def mes_actual(self, id_usuario: int, hoy: date) -> EstadoMes:
        """Cierra los meses que ya terminaron y devuelve las cifras del mes de «hoy»."""
        mes = primer_dia(hoy)
        with self.con.transaction():
            self.cerrar_meses_pendientes(id_usuario, hoy)
            cierre_anterior = self.distribucion.cierre_de(id_usuario, mes_anterior(mes))
            repartido = self.distribucion.repartido_por_naturaleza(id_usuario, mes, mes_siguiente(mes))
            gastado = self.distribucion.gastado_por_naturaleza(id_usuario, mes, mes_siguiente(mes))
            tomado = self.distribucion.tomado_por_naturaleza(id_usuario, mes)
            id_gustos = self.bolsillos.buscar_activo_por_nombre(id_usuario, NOMBRE_GUSTOS)
            gustos = self.bolsillos.obtener_con_valor(id_usuario, id_gustos) if id_gustos else None
            racha = 0
            for sobrante in self.distribucion.sobrantes_recientes(id_usuario):
                if sobrante <= 0:
                    break
                racha += 1
        return EstadoMes(
            mes=mes,
            tiene_plan=self.planes.obtener_en_uso(id_usuario) is not None,
            repartido=sum(repartido.values(), CERO),
            necesidades_asignado=repartido.get("NECESIDAD", CERO),
            necesidades_gastado=gastado.get("NECESIDAD", CERO),
            ocio_asignado=repartido.get("OCIO", CERO),
            ocio_deuda_anterior=cierre_anterior["deuda_siguiente"] if cierre_anterior else CERO,
            ocio_gastado=gastado.get("OCIO", CERO),
            gustos=gustos.valor_total() if gustos else None,
            apartados=tuple(self._planear_apartados(id_usuario, repartido.get("NECESIDAD", CERO))),
            necesidades_tomado=tomado.get("NECESIDAD", CERO),
            ocio_tomado=tomado.get("OCIO", CERO),
            gustos_id=id_gustos,
            gustos_objetivo=gustos.bolsillo.monto_objetivo if gustos else None,
            gustos_progreso=gustos.progreso_porcentaje() if gustos else None,
            ganado_mes_anterior=cierre_anterior["sobrante_a_gustos"] if cierre_anterior else CERO,
            cubierto_mes_anterior=cierre_anterior["cubierto_por_gustos"] if cierre_anterior else CERO,
            racha=racha,
        )

    def sin_asignar(self, id_usuario: int, hoy: date) -> Decimal:
        """D-32: lo libre que no es del presupuesto del mes: libre − lo que queda para vivir y disfrutar.
        Si uno de los dos ya se pasó (queda en negativo), no aparta nada."""
        estado = self.mes_actual(id_usuario, hoy)
        libre = ResumenServicio(self.con).indicadores(id_usuario).disponible()
        return libre - max(estado.queda_necesidades(), CERO) - max(estado.queda_ocio(), CERO)

    def agregar_a_bolsillo(self, id_usuario: int, id_bolsillo: int, monto: Decimal, origen: str,
                           hoy: date) -> None:
        """D-32: «Agregar dinero» con su origen. No deja tomar más de lo que hay en ese origen."""
        validar_dinero(monto, "El monto", permitir_cero=False)
        if origen not in ORIGENES:
            raise ErrorNegocio("El origen debe ser SIN_ASIGNAR, NECESIDAD u OCIO.")
        with self.con.transaction():
            estado = self.mes_actual(id_usuario, hoy)   # también cierra los meses pendientes
            if origen == "SIN_ASIGNAR":
                hay = self.sin_asignar(id_usuario, hoy)
                if monto > hay:
                    raise ErrorNegocio(
                        f"No tiene tanto dinero sin asignar: tiene {texto_pesos(max(hay, CERO))}. "
                        "Tómelo de «Para vivir» o «Para disfrutar», o páselo desde otro bolsillo.")
            else:
                hay = estado.queda_necesidades() if origen == "NECESIDAD" else estado.queda_ocio()
                parte = "Para vivir" if origen == "NECESIDAD" else "Para disfrutar"
                if monto > hay:
                    raise ErrorNegocio(f"En «{parte}» de este mes solo le queda {texto_pesos(max(hay, CERO))}.")
                self.distribucion.insertar_aporte_presupuesto(id_usuario, estado.mes, origen, id_bolsillo, monto)
            self._bloquear_bolsillo_activo(id_usuario, id_bolsillo)
            self.plata.mover(id_usuario, id_bolsillo, monto)

    def corregir_sin_asignar(self, id_usuario: int, origen: str, id_bolsillo: int, monto: Decimal,
                             hoy: date) -> None:
        """D-32: arregla un «Sin asignar» negativo (de antes de esta regla). No pasa de lo que falta.

        NECESIDAD u OCIO: se anota que ese dinero salió de ese presupuesto del mes, contra el
        bolsillo que lo recibió; el bolsillo no cambia. BOLSILLO: se devuelve desde el bolsillo.
        """
        validar_dinero(monto, "El monto", permitir_cero=False)
        if origen not in ("NECESIDAD", "OCIO", "BOLSILLO"):
            raise ErrorNegocio("El origen debe ser NECESIDAD, OCIO o BOLSILLO.")
        with self.con.transaction():
            estado = self.mes_actual(id_usuario, hoy)
            falta = -self.sin_asignar(id_usuario, hoy)
            if falta <= 0:
                raise ErrorNegocio("No hay nada que corregir: «Sin asignar» no está en negativo.")
            if monto > falta:
                raise ErrorNegocio(f"Solo faltan {texto_pesos(falta)}: no corrija más que eso.")
            bolsillo = self.bolsillos.obtener_para_actualizar(id_usuario, id_bolsillo)
            if bolsillo is None:
                raise NoEncontrado("Bolsillo no encontrado.")
            if origen == "BOLSILLO":
                hijos = self.plata.subbolsillos_con_porcentaje(id_usuario, id_bolsillo)
                tiene = sum((self._valor(id_usuario, h.id_bolsillo) for h in hijos), CERO) if hijos \
                    else self._valor(id_usuario, id_bolsillo)
                if monto > tiene:
                    raise ErrorNegocio(f"«{bolsillo.nombre}» solo tiene {texto_pesos(tiene)}.")
                self.plata.mover(id_usuario, id_bolsillo, -monto)
            else:
                hay = estado.queda_necesidades() if origen == "NECESIDAD" else estado.queda_ocio()
                parte = "Para vivir" if origen == "NECESIDAD" else "Para disfrutar"
                if monto > hay:
                    raise ErrorNegocio(f"En «{parte}» de este mes solo le queda {texto_pesos(max(hay, CERO))}.")
                self.distribucion.insertar_aporte_presupuesto(id_usuario, estado.mes, origen, id_bolsillo, monto)

    def _bloquear_bolsillo_activo(self, id_usuario: int, id_bolsillo: int) -> None:
        bolsillo = self.bolsillos.obtener_para_actualizar(id_usuario, id_bolsillo)
        if bolsillo is None:
            raise NoEncontrado("Bolsillo no encontrado.")   # RN-06: también si es de otro usuario
        if not bolsillo.activo:
            raise ErrorNegocio(f"El bolsillo «{bolsillo.nombre}» está archivado: no puede recibir dinero. "
                               "Reactívelo o elija otro.")

    def cerrar_meses_pendientes(self, id_usuario: int, hoy: date) -> None:
        """Cierra, en orden, cada mes anterior al de «hoy» que aún no esté cerrado."""
        self.distribucion.bloquear_cierres(id_usuario)
        ultimo = self.distribucion.ultimo_cierre(id_usuario)
        if ultimo:
            mes, deuda = mes_siguiente(ultimo["mes"]), ultimo["deuda_siguiente"]
        else:
            primera = self.distribucion.primera_fecha_repartida(id_usuario)
            if primera is None:
                return   # nunca ha repartido un ingreso: no hay nada que cerrar
            mes, deuda = primer_dia(primera), CERO
        while mes < primer_dia(hoy):
            deuda = self._cerrar_mes(id_usuario, mes, deuda)
            mes = mes_siguiente(mes)

    # ------------------------------------------------------------------
    # Métodos internos
    # ------------------------------------------------------------------

    def _cerrar_mes(self, id_usuario: int, mes: date, deuda_anterior: Decimal) -> Decimal:
        """Anota el cierre del mes, mueve el dinero de Gustos y devuelve la deuda para el mes siguiente."""
        asignado = self.distribucion.repartido_por_naturaleza(id_usuario, mes, mes_siguiente(mes)).get("OCIO", CERO)
        gastado = self.distribucion.gastado_por_naturaleza(id_usuario, mes, mes_siguiente(mes)).get("OCIO", CERO)
        tomado = self.distribucion.tomado_por_naturaleza(id_usuario, mes).get("OCIO", CERO)   # D-32
        disponible = asignado - deuda_anterior - tomado - gastado
        sobrante = cubierto = deuda_siguiente = CERO
        id_gustos = self.bolsillos.buscar_activo_por_nombre(id_usuario, NOMBRE_GUSTOS)

        if disponible > 0:
            # Sobró: se suma a Gustos (que se crea si no existe).
            sobrante = disponible
            if id_gustos is None:
                id_gustos = self.bolsillos.insertar(id_usuario, NOMBRE_GUSTOS,
                                                    DESCRIPCION_GUSTOS, None, None).id_bolsillo
                self.bolsillos.insertar_valor(id_usuario, id_gustos, CERO)
            self.plata.mover(id_usuario, id_gustos, sobrante)
        elif disponible < 0:
            # Se pasó: primero se cubre con Gustos; lo que falte pasa al mes siguiente.
            exceso = -disponible
            if id_gustos is not None:
                cubierto = min(exceso, self._valor(id_usuario, id_gustos))
                if cubierto > 0:
                    self._sumar(id_usuario, id_gustos, -cubierto)
            deuda_siguiente = exceso - cubierto

        movio_gustos = sobrante > 0 or cubierto > 0
        self.distribucion.insertar_cierre(id_usuario, mes, asignado, deuda_anterior, gastado, sobrante, cubierto,
                                          deuda_siguiente, id_gustos if movio_gustos else None)

        # D-29: los aportes mensuales fijos, de lo repartido a necesidades.
        necesidades = self.distribucion.repartido_por_naturaleza(id_usuario, mes, mes_siguiente(mes)).get(
            "NECESIDAD", CERO)
        for apartado in self._planear_apartados(id_usuario, necesidades):
            if apartado.monto > 0:
                self.plata.mover(id_usuario, apartado.bolsillo.id_bolsillo, apartado.monto)
                self.distribucion.insertar_aporte(id_usuario, mes, apartado.bolsillo.id_bolsillo, apartado.monto)
        return deuda_siguiente

    def _planear_apartados(self, id_usuario: int, necesidades: Decimal) -> list[Apartado]:
        """D-29: cuánto recibe cada bolsillo con aporte mensual, sin pasar de lo repartido a necesidades."""
        con_aporte = sorted((b.bolsillo for b in self.bolsillos.listar_con_valor(id_usuario, incluir_archivados=False)
                             if b.bolsillo.aporte_mensual is not None),
                            key=lambda b: (b.creado_en, b.id_bolsillo))
        apartados, restante = [], necesidades
        for bolsillo in con_aporte:
            monto = min(bolsillo.aporte_mensual, restante)
            apartados.append(Apartado(bolsillo, monto))
            restante -= monto
        return apartados

    def _valor(self, id_usuario: int, id_bolsillo: int) -> Decimal:
        return self.bolsillos.obtener_con_valor(id_usuario, id_bolsillo).valor_actual

    def _sumar(self, id_usuario: int, id_bolsillo: int, diferencia: Decimal) -> None:
        """Un registro más en el historial del bolsillo (RN-44), con el valor actual + diferencia."""
        self.bolsillos.obtener_para_actualizar(id_usuario, id_bolsillo)   # FOR UPDATE
        self.bolsillos.insertar_valor(id_usuario, id_bolsillo, self._valor(id_usuario, id_bolsillo) + diferencia)
