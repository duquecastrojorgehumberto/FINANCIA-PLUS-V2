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
"""

from dataclasses import dataclass
from datetime import date
from decimal import Decimal

import psycopg

from app.repositorios.bolsillos import BolsilloRepositorio
from app.repositorios.distribucion import DistribucionRepositorio
from app.repositorios.planes import PlanRepositorio
from app.servicios.repartos import texto_pesos
from app.servicios.resumen import porcentaje

CERO = Decimal("0")
AVISO_OCIO = Decimal("80")   # D-28: aviso al usar el 80 % del ocio
NOMBRE_GUSTOS = "Gustos"


def primer_dia(fecha: date) -> date:
    return fecha.replace(day=1)


def mes_siguiente(mes: date) -> date:
    return date(mes.year + 1, 1, 1) if mes.month == 12 else date(mes.year, mes.month + 1, 1)


def mes_anterior(mes: date) -> date:
    return date(mes.year - 1, 12, 1) if mes.month == 1 else date(mes.year, mes.month - 1, 1)


def _texto(valor: Decimal) -> str:
    return f"{valor:.2f}"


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

    def queda_necesidades(self) -> Decimal:
        return self.necesidades_asignado - self.necesidades_gastado

    def limite_ocio(self) -> Decimal:
        return self.ocio_asignado - self.ocio_deuda_anterior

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
            return (f"Ya usó el {usado:.0f} % de su plata de ocio del mes: "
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
                "queda": _texto(self.queda_necesidades()),
            },
            "ocio": {
                "asignado": _texto(self.ocio_asignado),
                "deuda_anterior": _texto(self.ocio_deuda_anterior),
                "limite": _texto(self.limite_ocio()),
                "gastado": _texto(self.ocio_gastado),
                "queda": _texto(self.queda_ocio()),
                "porcentaje_usado": f"{usado:.1f}" if usado is not None else None,
                "aviso": self.aviso_ocio(),
            },
            "gustos": _texto(self.gustos) if self.gustos is not None else None,
        }


class DistribucionServicio:
    def __init__(self, con: psycopg.Connection):
        self.con = con
        self.distribucion = DistribucionRepositorio(con)
        self.bolsillos = BolsilloRepositorio(con)
        self.planes = PlanRepositorio(con)

    def mes_actual(self, id_usuario: int, hoy: date) -> EstadoMes:
        """Cierra los meses que ya terminaron y devuelve las cifras del mes de «hoy»."""
        mes = primer_dia(hoy)
        with self.con.transaction():
            self.cerrar_meses_pendientes(id_usuario, hoy)
            cierre_anterior = self.distribucion.cierre_de(id_usuario, mes_anterior(mes))
            repartido = self.distribucion.repartido_por_naturaleza(id_usuario, mes, mes_siguiente(mes))
            gastado = self.distribucion.gastado_por_naturaleza(id_usuario, mes, mes_siguiente(mes))
            id_gustos = self.bolsillos.buscar_activo_por_nombre(id_usuario, NOMBRE_GUSTOS)
        return EstadoMes(
            mes=mes,
            tiene_plan=self.planes.obtener_en_uso(id_usuario) is not None,
            repartido=sum(repartido.values(), CERO),
            necesidades_asignado=repartido.get("NECESIDAD", CERO),
            necesidades_gastado=gastado.get("NECESIDAD", CERO),
            ocio_asignado=repartido.get("OCIO", CERO),
            ocio_deuda_anterior=cierre_anterior["deuda_siguiente"] if cierre_anterior else CERO,
            ocio_gastado=gastado.get("OCIO", CERO),
            gustos=self._valor(id_usuario, id_gustos) if id_gustos else None,
        )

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
        """Anota el cierre del mes, mueve la plata de Gustos y devuelve la deuda para el mes siguiente."""
        asignado = self.distribucion.repartido_por_naturaleza(id_usuario, mes, mes_siguiente(mes)).get("OCIO", CERO)
        gastado = self.distribucion.gastado_por_naturaleza(id_usuario, mes, mes_siguiente(mes)).get("OCIO", CERO)
        disponible = asignado - deuda_anterior - gastado
        sobrante = cubierto = deuda_siguiente = CERO
        id_gustos = self.bolsillos.buscar_activo_por_nombre(id_usuario, NOMBRE_GUSTOS)

        if disponible > 0:
            # Sobró: se suma a Gustos (que se crea si no existe).
            sobrante = disponible
            if id_gustos is None:
                id_gustos = self.bolsillos.insertar(id_usuario, NOMBRE_GUSTOS,
                                                    "Lo que sobra del ocio de cada mes.", None, None).id_bolsillo
                self.bolsillos.insertar_valor(id_usuario, id_gustos, CERO)
            self._sumar(id_usuario, id_gustos, sobrante)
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
        return deuda_siguiente

    def _valor(self, id_usuario: int, id_bolsillo: int) -> Decimal:
        return self.bolsillos.obtener_con_valor(id_usuario, id_bolsillo).valor_actual

    def _sumar(self, id_usuario: int, id_bolsillo: int, diferencia: Decimal) -> None:
        """Un registro más en el historial del bolsillo (RN-44), con el valor actual + diferencia."""
        self.bolsillos.obtener_para_actualizar(id_usuario, id_bolsillo)   # FOR UPDATE
        self.bolsillos.insertar_valor(id_usuario, id_bolsillo, self._valor(id_usuario, id_bolsillo) + diferencia)
