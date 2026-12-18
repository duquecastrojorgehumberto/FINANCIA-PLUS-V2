"""SQL de la tabla recuperacion_clave (D-42, migración 0016).

Las horas las pone la base con now(), así no dependen del reloj del servidor.
"""

import psycopg


class RecuperacionRepositorio:
    def __init__(self, con: psycopg.Connection):
        self.con = con

    def insertar(self, id_usuario: int, token_hash: str) -> None:
        """Un enlace nuevo que vence en 1 hora."""
        self.con.execute(
            """
            INSERT INTO recuperacion_clave (id_usuario, token_hash, vence_en)
            VALUES (%s, %s, now() + interval '1 hour')
            """,
            (id_usuario, token_hash),
        )

    def contar_ultima_hora(self, id_usuario: int) -> int:
        """Cuántos enlaces pidió en la última hora (para el límite)."""
        fila = self.con.execute(
            """
            SELECT count(*) AS n FROM recuperacion_clave
             WHERE id_usuario = %s AND creado_en > now() - interval '1 hour'
            """,
            (id_usuario,),
        ).fetchone()
        return fila["n"]

    def obtener_vigente(self, token_hash: str) -> int | None:
        """El id_usuario del enlace si sirve todavía (sin usar y sin vencer); si no, None.

        FOR UPDATE: bloquea la fila hasta terminar, así el mismo enlace no se usa dos
        veces aunque lleguen dos peticiones al mismo tiempo.
        """
        fila = self.con.execute(
            """
            SELECT id_usuario FROM recuperacion_clave
             WHERE token_hash = %s AND usado_en IS NULL AND vence_en > now()
               FOR UPDATE
            """,
            (token_hash,),
        ).fetchone()
        return fila["id_usuario"] if fila else None

    def usar_todos(self, id_usuario: int) -> None:
        """Marca como usados TODOS los enlaces pendientes del usuario: al cambiar la clave, ninguno sirve."""
        self.con.execute(
            "UPDATE recuperacion_clave SET usado_en = now() WHERE id_usuario = %s AND usado_en IS NULL",
            (id_usuario,),
        )
