"""Entidad Reparto: una fila de la tabla reparto (migración 0004, D-25).

Cuánto recibió una porción del plan de un ingreso. Trae los nombres de la
porción y del bolsillo para mostrarlos sin otra consulta.
"""

from dataclasses import dataclass
from decimal import Decimal

from app.entidades.plan import Naturaleza


@dataclass(frozen=True)
class Reparto:
    id_reparto: int
    id_movimiento: int
    id_porcion: int
    nombre_porcion: str
    naturaleza: Naturaleza
    id_bolsillo: int | None       # solo RESERVA
    nombre_bolsillo: str | None
    porcentaje: Decimal           # copiado de la porción al repartir
    monto: Decimal
    aplicado: bool                # True = cuenta ahora; False = se deshizo

    def datos_publicos(self) -> dict:
        return {
            "id_porcion": self.id_porcion,
            "nombre_porcion": self.nombre_porcion,
            "naturaleza": self.naturaleza,
            "id_bolsillo": self.id_bolsillo,
            "nombre_bolsillo": self.nombre_bolsillo,
            "porcentaje": f"{self.porcentaje:.2f}",
            "monto": f"{self.monto:.2f}",
            "aplicado": self.aplicado,
        }
