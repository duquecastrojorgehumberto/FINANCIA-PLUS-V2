"""SQL de la tabla sesion_token (D-43, migración 0017).

Las horas las pone la base con now(), así no dependen del reloj del servidor.
"""

import psycopg


class SesionTokenRepositorio:
    def __init__(self, con: psycopg.Connection):
        self.con = con

    def insertar(self, id_usuario: int, token_hash: str) -> None:
        """Una sesión nueva que vence en 90 días."""
        self.con.execute(
            """
            INSERT INTO sesion_token (id_usuario, token_hash, vence_en)
            VALUES (%s, %s, now() + interval '90 days')
            """,
            (id_usuario, token_hash),
        )

    def obtener_usuario(self, token_hash: str) -> int | None:
        """El id_usuario si el token sirve: sin revocar, sin vencer y con el usuario activo."""
        fila = self.con.execute(
            """
            SELECT t.id_usuario
              FROM sesion_token t
              JOIN usuario u ON u.id_usuario = t.id_usuario
             WHERE t.token_hash = %s AND t.revocado_en IS NULL AND t.vence_en > now() AND u.activo
            """,
            (token_hash,),
        ).fetchone()
        return fila["id_usuario"] if fila else None

    def revocar(self, token_hash: str) -> None:
        """Cerrar sesión en este teléfono."""
        self.con.execute(
            "UPDATE sesion_token SET revocado_en = now() WHERE token_hash = %s AND revocado_en IS NULL",
            (token_hash,),
        )

    def revocar_todos(self, id_usuario: int) -> None:
        """Cerrar sesión en todos los teléfonos (por ejemplo, al cambiar la contraseña)."""
        self.con.execute(
            "UPDATE sesion_token SET revocado_en = now() WHERE id_usuario = %s AND revocado_en IS NULL",
            (id_usuario,),
        )
