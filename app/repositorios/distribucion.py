"""SQL de las cifras del mes con el plan (v2, etapa 3: migración 0005, D-27 y D-28)."""

from datetime import date
from decimal import Decimal

import psycopg

CERO = Decimal("0")


class DistribucionRepositorio:
    def __init__(self, con: psycopg.Connection):
        self.con = con

    def repartido_por_naturaleza(self, id_usuario: int, desde: date, hasta: date) -> dict[str, Decimal]:
        """Lo que recibió cada naturaleza (NECESIDAD, OCIO, RESERVA) de los ingresos del periodo
        [desde, hasta). Solo repartos aplicados: un ingreso anulado ya no cuenta."""
        filas = self.con.execute(
            """
            SELECT p.naturaleza, sum(r.monto) AS total
              FROM reparto r
              JOIN plan_porcion p
                ON p.id_usuario = r.id_usuario
               AND p.id_porcion = r.id_porcion
              JOIN movimiento m
                ON m.id_usuario = r.id_usuario
               AND m.id_movimiento = r.id_movimiento
             WHERE r.id_usuario = %s
               AND r.aplicado
               AND m.fecha >= %s
               AND m.fecha < %s
             GROUP BY p.naturaleza
            """,
            (id_usuario, desde, hasta),
        ).fetchall()
        return {f["naturaleza"]: f["total"] for f in filas}

    def gastado_por_naturaleza(self, id_usuario: int, desde: date, hasta: date) -> dict[str, Decimal]:
        """Egresos VIGENTES del periodo [desde, hasta), por la naturaleza de su categoría.
        Una subcategoría no tiene naturaleza: usa la de su raíz (D-27).
        v2 (D-35): un egreso pagado con un bolsillo no cuenta aquí: ya salió del bolsillo."""
        filas = self.con.execute(
            """
            SELECT COALESCE(c.naturaleza, raiz.naturaleza) AS naturaleza, sum(m.monto) AS total
              FROM movimiento m
              JOIN categoria c
                ON c.id_usuario = m.id_usuario
               AND c.id_categoria = m.id_categoria
              LEFT JOIN categoria raiz
                ON raiz.id_usuario = c.id_usuario
               AND raiz.id_categoria = c.id_padre
             WHERE m.id_usuario = %s
               AND m.tipo = 'EGRESO'
               AND m.estado = 'VIGENTE'
               AND m.id_bolsillo IS NULL
               AND m.fecha >= %s
               AND m.fecha < %s
             GROUP BY 1
            """,
            (id_usuario, desde, hasta),
        ).fetchall()
        return {f["naturaleza"]: f["total"] for f in filas}

    def primera_fecha_repartida(self, id_usuario: int) -> date | None:
        """La fecha del ingreso repartido más antiguo: desde su mes se empiezan a cerrar meses."""
        fila = self.con.execute(
            """
            SELECT min(m.fecha) AS fecha
              FROM reparto r
              JOIN movimiento m
                ON m.id_usuario = r.id_usuario
               AND m.id_movimiento = r.id_movimiento
             WHERE r.id_usuario = %s
            """,
            (id_usuario,),
        ).fetchone()
        return fila["fecha"]

    def ultimo_cierre(self, id_usuario: int) -> dict | None:
        return self.con.execute(
            """
            SELECT mes, asignado, deuda_anterior, gastado, sobrante_a_gustos, cubierto_por_gustos, deuda_siguiente
              FROM cierre_ocio
             WHERE id_usuario = %s
             ORDER BY mes DESC
             LIMIT 1
            """,
            (id_usuario,),
        ).fetchone()

    def sobrantes_recientes(self, id_usuario: int, limite: int = 120) -> list[Decimal]:
        """v2 (D-33): lo que sobró del ocio en cada mes cerrado, del más reciente al más antiguo."""
        filas = self.con.execute(
            """
            SELECT sobrante_a_gustos
              FROM cierre_ocio
             WHERE id_usuario = %s
             ORDER BY mes DESC
             LIMIT %s
            """,
            (id_usuario, limite),
        ).fetchall()
        return [f["sobrante_a_gustos"] for f in filas]

    def cierre_de(self, id_usuario: int, mes: date) -> dict | None:
        return self.con.execute(
            """
            SELECT mes, asignado, deuda_anterior, gastado, sobrante_a_gustos, cubierto_por_gustos, deuda_siguiente
              FROM cierre_ocio
             WHERE id_usuario = %s
               AND mes = %s
            """,
            (id_usuario, mes),
        ).fetchone()

    def insertar_cierre(self, id_usuario: int, mes: date, asignado: Decimal, deuda_anterior: Decimal,
                        gastado: Decimal, sobrante_a_gustos: Decimal, cubierto_por_gustos: Decimal,
                        deuda_siguiente: Decimal, id_bolsillo_gustos: int | None) -> None:
        self.con.execute(
            """
            INSERT INTO cierre_ocio (id_usuario, mes, asignado, deuda_anterior, gastado, sobrante_a_gustos,
                                     cubierto_por_gustos, deuda_siguiente, id_bolsillo_gustos)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (id_usuario, mes, asignado, deuda_anterior, gastado, sobrante_a_gustos,
             cubierto_por_gustos, deuda_siguiente, id_bolsillo_gustos),
        )

    def insertar_aporte(self, id_usuario: int, mes: date, id_bolsillo: int, monto: Decimal) -> None:
        """v2 (D-29): lo que recibió un bolsillo de su aporte mensual al cerrar el mes."""
        self.con.execute(
            "INSERT INTO cierre_aporte (id_usuario, mes, id_bolsillo, monto) VALUES (%s, %s, %s, %s)",
            (id_usuario, mes, id_bolsillo, monto),
        )

    def tomado_por_naturaleza(self, id_usuario: int, mes: date) -> dict[str, Decimal]:
        """v2 (D-32): lo que el usuario pasó del presupuesto del mes a sus bolsillos, por naturaleza."""
        filas = self.con.execute(
            """
            SELECT naturaleza, sum(monto) AS total
              FROM aporte_presupuesto
             WHERE id_usuario = %s
               AND mes = %s
             GROUP BY naturaleza
            """,
            (id_usuario, mes),
        ).fetchall()
        return {f["naturaleza"]: f["total"] for f in filas}

    def insertar_aporte_presupuesto(self, id_usuario: int, mes: date, naturaleza: str,
                                    id_bolsillo: int, monto: Decimal) -> None:
        """v2 (D-32): anota que el presupuesto del mes bajó porque se pasó dinero a un bolsillo."""
        self.con.execute(
            """
            INSERT INTO aporte_presupuesto (id_usuario, mes, naturaleza, id_bolsillo, monto)
            VALUES (%s, %s, %s, %s, %s)
            """,
            (id_usuario, mes, naturaleza, id_bolsillo, monto),
        )

    def bloquear_cierres(self, id_usuario: int) -> None:
        """Si dos pestañas consultan a la vez, la segunda espera a que la primera cierre los meses.
        Es un candado de PostgreSQL que se suelta solo al terminar la transacción."""
        self.con.execute("SELECT pg_advisory_xact_lock(%s)", (id_usuario,))
