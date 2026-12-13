"""SQL de las tablas plan_distribucion y plan_porcion (migración 0003).

Como todos los repositorios: recibe la conexión, cada método hace una
consulta parametrizada, recibe siempre id_usuario y no hace COMMIT.
"""

from decimal import Decimal

import psycopg

from app.entidades.plan import Naturaleza, Plan, PlanConPorciones, Porcion

class PlanRepositorio:
    def __init__(self, con: psycopg.Connection):
        self.con = con

    @staticmethod
    def _a_plan(fila: dict) -> Plan:
        return Plan(**fila)

    @staticmethod
    def _a_porcion(fila: dict) -> Porcion:
        return Porcion(
            id_porcion=fila["id_porcion"],
            id_plan=fila["id_plan"],
            nombre=fila["nombre"],
            naturaleza=Naturaleza(fila["naturaleza"]),
            porcentaje=fila["porcentaje"],
            activa=fila["activa"],
            id_bolsillo=fila["id_bolsillo"],
            nombre_bolsillo=fila["nombre_bolsillo"],
        )

    # ------------------------------------------------------------------
    # Lectura
    # ------------------------------------------------------------------

    def listar_con_porciones(self, id_usuario: int, *, incluir_archivados: bool,
                             id_plan: int | None = None) -> list[PlanConPorciones]:
        """Planes con sus porciones activas. Con id_plan, solo ese.

        Dos consultas: primero los planes y luego todas sus porciones de una
        vez (no una consulta por plan).
        """
        planes = [self._a_plan(f) for f in self.con.execute(
            """
            SELECT id_plan, id_usuario, nombre, en_uso, activo, creado_en
              FROM plan_distribucion
             WHERE id_usuario = %(id_usuario)s
               AND (%(id_plan)s::bigint IS NULL OR id_plan = %(id_plan)s)
               AND (activo OR %(archivados)s)
             ORDER BY en_uso DESC, activo DESC, lower(nombre)
            """,
            {"id_usuario": id_usuario, "id_plan": id_plan, "archivados": incluir_archivados},
        ).fetchall()]
        if not planes:
            return []

        porciones = [self._a_porcion(f) for f in self.con.execute(
            """
            SELECT p.id_porcion, p.id_plan, p.nombre, p.naturaleza, p.porcentaje, p.activa,
                   p.id_bolsillo, b.nombre AS nombre_bolsillo
              FROM plan_porcion p
              LEFT JOIN bolsillo b
                ON b.id_usuario = p.id_usuario
               AND b.id_bolsillo = p.id_bolsillo
             WHERE p.id_usuario = %s
               AND p.id_plan = ANY(%s)
               AND p.activa
             ORDER BY p.porcentaje DESC, p.id_porcion
            """,
            (id_usuario, [p.id_plan for p in planes]),
        ).fetchall()]
        return [PlanConPorciones(p, [x for x in porciones if x.id_plan == p.id_plan]) for p in planes]

    def obtener_con_porciones(self, id_usuario: int, id_plan: int) -> PlanConPorciones | None:
        planes = self.listar_con_porciones(id_usuario, incluir_archivados=True, id_plan=id_plan)
        return planes[0] if planes else None

    def obtener_en_uso(self, id_usuario: int) -> PlanConPorciones | None:
        """v2 (D-25): el plan con el que se reparten los ingresos, o None."""
        fila = self.con.execute(
            "SELECT id_plan FROM plan_distribucion WHERE id_usuario = %s AND en_uso",
            (id_usuario,),
        ).fetchone()
        return self.obtener_con_porciones(id_usuario, fila["id_plan"]) if fila else None

    def obtener_para_actualizar(self, id_usuario: int, id_plan: int) -> Plan | None:
        """Lee el plan y bloquea su fila hasta el final de la transacción (FOR UPDATE)."""
        fila = self.con.execute(
            """
            SELECT id_plan, id_usuario, nombre, en_uso, activo, creado_en
              FROM plan_distribucion
             WHERE id_usuario = %s
               AND id_plan = %s
               FOR UPDATE
            """,
            (id_usuario, id_plan),
        ).fetchone()
        return self._a_plan(fila) if fila else None

    # ------------------------------------------------------------------
    # Escritura
    # ------------------------------------------------------------------

    def insertar(self, id_usuario: int, nombre: str) -> int:
        """Crea el plan (sin usar). Devuelve su id."""
        return self.con.execute(
            "INSERT INTO plan_distribucion (id_usuario, nombre) VALUES (%s, %s) RETURNING id_plan",
            (id_usuario, nombre),
        ).fetchone()["id_plan"]

    def insertar_porcion(self, id_usuario: int, id_plan: int, nombre: str,
                         naturaleza: Naturaleza, porcentaje: Decimal, id_bolsillo: int | None = None) -> None:
        self.con.execute(
            """
            INSERT INTO plan_porcion (id_usuario, id_plan, nombre, naturaleza, porcentaje, id_bolsillo)
            VALUES (%s, %s, %s, %s, %s, %s)
            """,
            (id_usuario, id_plan, nombre, naturaleza, porcentaje, id_bolsillo),
        )

    def renombrar(self, id_usuario: int, id_plan: int, nombre: str) -> None:
        self.con.execute(
            "UPDATE plan_distribucion SET nombre = %s WHERE id_usuario = %s AND id_plan = %s",
            (nombre, id_usuario, id_plan),
        )

    def actualizar_porcion(self, id_usuario: int, id_porcion: int, nombre: str, porcentaje: Decimal,
                           id_bolsillo: int | None) -> None:
        """Nombre, porcentaje y bolsillo. La naturaleza no cambia (D-23)."""
        self.con.execute(
            """
            UPDATE plan_porcion
               SET nombre = %s, porcentaje = %s, id_bolsillo = %s
             WHERE id_usuario = %s
               AND id_porcion = %s
            """,
            (nombre, porcentaje, id_bolsillo, id_usuario, id_porcion),
        )

    def enlazar_bolsillo(self, id_usuario: int, id_porcion: int, id_bolsillo: int) -> None:
        """v2 (D-25): la porción de RESERVA guarda su parte en este bolsillo."""
        self.con.execute(
            "UPDATE plan_porcion SET id_bolsillo = %s WHERE id_usuario = %s AND id_porcion = %s",
            (id_bolsillo, id_usuario, id_porcion),
        )

    def quitar_porcion(self, id_usuario: int, id_porcion: int) -> None:
        """Nunca se borra: queda inactiva (D-15)."""
        self.con.execute(
            "UPDATE plan_porcion SET activa = false WHERE id_usuario = %s AND id_porcion = %s",
            (id_usuario, id_porcion),
        )

    def dejar_todos_sin_uso(self, id_usuario: int) -> None:
        self.con.execute(
            "UPDATE plan_distribucion SET en_uso = false WHERE id_usuario = %s AND en_uso",
            (id_usuario,),
        )

    def cambiar_en_uso(self, id_usuario: int, id_plan: int, en_uso: bool) -> None:
        self.con.execute(
            "UPDATE plan_distribucion SET en_uso = %s WHERE id_usuario = %s AND id_plan = %s",
            (en_uso, id_usuario, id_plan),
        )

    def cambiar_activo(self, id_usuario: int, id_plan: int, activo: bool) -> None:
        """Archivar (False) o reactivar (True). Nunca se borra."""
        self.con.execute(
            "UPDATE plan_distribucion SET activo = %s WHERE id_usuario = %s AND id_plan = %s",
            (activo, id_usuario, id_plan),
        )
