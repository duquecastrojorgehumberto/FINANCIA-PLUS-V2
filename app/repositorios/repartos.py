"""SQL de la tabla reparto (migración 0004, D-25)."""

from decimal import Decimal

import psycopg

from app.entidades.plan import Naturaleza
from app.entidades.reparto import Reparto


class RepartoRepositorio:
    def __init__(self, con: psycopg.Connection):
        self.con = con

    def listar(self, id_usuario: int, id_movimiento: int) -> list[Reparto]:
        """Las porciones de un ingreso, de mayor a menor porcentaje (como el plan)."""
        filas = self.con.execute(
            """
            SELECT r.id_reparto, r.id_movimiento, r.id_porcion, p.nombre AS nombre_porcion, p.naturaleza,
                   r.id_bolsillo, b.nombre AS nombre_bolsillo, r.porcentaje, r.monto, r.aplicado
              FROM reparto r
              JOIN plan_porcion p
                ON p.id_usuario = r.id_usuario
               AND p.id_porcion = r.id_porcion
              LEFT JOIN bolsillo b
                ON b.id_usuario = r.id_usuario
               AND b.id_bolsillo = r.id_bolsillo
             WHERE r.id_usuario = %s
               AND r.id_movimiento = %s
             ORDER BY r.porcentaje DESC, r.id_reparto
            """,
            (id_usuario, id_movimiento),
        ).fetchall()
        return [Reparto(**{**f, "naturaleza": Naturaleza(f["naturaleza"])}) for f in filas]

    def insertar(self, id_usuario: int, id_movimiento: int, id_porcion: int,
                 id_bolsillo: int | None, porcentaje: Decimal) -> None:
        """Se crea en 0 y sin aplicar; el servicio le pone el monto y lo aplica."""
        self.con.execute(
            """
            INSERT INTO reparto (id_usuario, id_movimiento, id_porcion, id_bolsillo, porcentaje, monto)
            VALUES (%s, %s, %s, %s, %s, 0)
            """,
            (id_usuario, id_movimiento, id_porcion, id_bolsillo, porcentaje),
        )

    def actualizar(self, id_usuario: int, id_reparto: int, monto: Decimal, aplicado: bool) -> None:
        self.con.execute(
            "UPDATE reparto SET monto = %s, aplicado = %s WHERE id_usuario = %s AND id_reparto = %s",
            (monto, aplicado, id_usuario, id_reparto),
        )
