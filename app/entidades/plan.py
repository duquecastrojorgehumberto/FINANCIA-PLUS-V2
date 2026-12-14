"""Entidades de los planes de distribución (migración 0003, decisiones D-22 y D-23).

  * Naturaleza        -> qué es cada porción: NECESIDAD, OCIO o RESERVA.
  * Porcion           -> una fila de plan_porcion.
  * Plan              -> una fila de plan_distribucion.
  * PlanConPorciones  -> un Plan MÁS sus porciones activas (composición, igual
                         que BolsilloConValor).
"""

from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from enum import StrEnum

# D-23: si las porciones de necesidad pasan de este porcentaje, se muestra un aviso.
NECESIDADES_RECOMENDADAS = Decimal("55")


def texto_porcentaje(valor: Decimal) -> str:
    """Decimal("70.00") -> "70 %"   Decimal("12.50") -> "12,5 %"   (igual que la interfaz)."""
    texto = f"{valor:.2f}".rstrip("0").rstrip(".")
    return f"{texto.replace('.', ',')} %"


class Naturaleza(StrEnum):
    """Valores permitidos por el CHECK ck_plan_porcion_naturaleza.

    NECESIDAD y OCIO son dinero para gastar en el mes; RESERVA es dinero que se
    guarda en un bolsillo (D-23).
    """

    NECESIDAD = "NECESIDAD"
    OCIO = "OCIO"
    RESERVA = "RESERVA"


@dataclass(frozen=True)
class Porcion:
    id_porcion: int
    id_plan: int
    nombre: str
    naturaleza: Naturaleza
    porcentaje: Decimal
    activa: bool
    id_bolsillo: int | None = None       # v2 (D-25): solo RESERVA; se enlaza al poner el plan en uso
    nombre_bolsillo: str | None = None   # para mostrarlo sin otra consulta

    def datos_publicos(self) -> dict:
        return {
            "id_porcion": self.id_porcion,
            "nombre": self.nombre,
            "naturaleza": self.naturaleza,
            "porcentaje": f"{self.porcentaje:.2f}",
            "id_bolsillo": self.id_bolsillo,
            "nombre_bolsillo": self.nombre_bolsillo,
        }


@dataclass(frozen=True)
class Plan:
    id_plan: int
    id_usuario: int
    nombre: str
    en_uso: bool      # True = es el plan con el que se reparte (máximo uno por usuario)
    activo: bool      # False = archivado
    creado_en: datetime


@dataclass(frozen=True)
class PlanConPorciones:
    plan: Plan
    porciones: list[Porcion]    # solo las activas

    def porcentaje_de(self, naturaleza: Naturaleza) -> Decimal:
        """Suma de los porcentajes de las porciones de esa naturaleza."""
        return sum((p.porcentaje for p in self.porciones if p.naturaleza == naturaleza), Decimal("0"))

    def aviso(self) -> str | None:
        """D-23: aviso (no bloquea) si las necesidades pasan del 55 % recomendado."""
        necesidades = self.porcentaje_de(Naturaleza.NECESIDAD)
        if necesidades > NECESIDADES_RECOMENDADAS:
            return (f"Las necesidades suman {texto_porcentaje(necesidades)}, más del {texto_porcentaje(NECESIDADES_RECOMENDADAS)} "
                    "recomendado. Si es temporal, busque bajar arriendo, servicios o transporte.")
        return None

    def datos_publicos(self) -> dict:
        p = self.plan
        return {
            "id_plan": p.id_plan,
            "nombre": p.nombre,
            "en_uso": p.en_uso,
            "activo": p.activo,
            "creado_en": p.creado_en.isoformat(),
            "porciones": [porcion.datos_publicos() for porcion in self.porciones],
            "aviso": self.aviso(),
        }
