"""SQL de la tabla categoria."""

import psycopg

from app.entidades.categoria import Categoria, NaturalezaGasto, TipoCategoria


class CategoriaRepositorio:
    def __init__(self, con: psycopg.Connection):
        self.con = con

    @staticmethod
    def _a_entidad(fila: dict) -> Categoria:
        """Convierte una fila en Categoria; el tipo (y la naturaleza) pasan de texto a su enum."""
        naturaleza = NaturalezaGasto(fila["naturaleza"]) if fila["naturaleza"] else None
        return Categoria(**{**fila, "tipo": TipoCategoria(fila["tipo"]), "naturaleza": naturaleza})

    # ------------------------------------------------------------------
    # Lectura
    # ------------------------------------------------------------------

    def listar(self, id_usuario: int) -> list[Categoria]:
        """Todas las categorías del usuario: primero las raíces, luego las subcategorías."""
        filas = self.con.execute(
            """
            SELECT id_categoria, id_usuario, id_padre, nombre, tipo, activa, creado_en, se_reparte, naturaleza, id_bolsillo
              FROM categoria
             WHERE id_usuario = %s
             ORDER BY tipo, id_padre NULLS FIRST, lower(nombre)
            """,
            (id_usuario,),
        ).fetchall()
        return [self._a_entidad(f) for f in filas]

    def obtener(self, id_usuario: int, id_categoria: int) -> Categoria | None:
        fila = self.con.execute(
            """
            SELECT id_categoria, id_usuario, id_padre, nombre, tipo, activa, creado_en, se_reparte, naturaleza, id_bolsillo
              FROM categoria
             WHERE id_usuario = %s
               AND id_categoria = %s
            """,
            (id_usuario, id_categoria),
        ).fetchone()
        return self._a_entidad(fila) if fila else None

    def obtener_para_actualizar(self, id_usuario: int, id_categoria: int) -> Categoria | None:
        """Lee la categoría y bloquea su fila hasta el final de la transacción (FOR UPDATE).

        Mientras esté bloqueada, no se puede insertar un movimiento que la use
        (la revisión de la FK tiene que esperar). Solo tiene sentido dentro de
        "with con.transaction():".
        """
        fila = self.con.execute(
            """
            SELECT id_categoria, id_usuario, id_padre, nombre, tipo, activa, creado_en, se_reparte, naturaleza, id_bolsillo
              FROM categoria
             WHERE id_usuario = %s
               AND id_categoria = %s
               FOR UPDATE
            """,
            (id_usuario, id_categoria),
        ).fetchone()
        return self._a_entidad(fila) if fila else None

    def obtener_para_usar(self, id_usuario: int, id_categoria: int) -> Categoria | None:
        """Lee la categoría con un bloqueo COMPARTIDO (FOR SHARE) hasta el final de la transacción.

        Mientras se registra un movimiento con ella, nadie puede desactivarla
        (desactivar usa FOR UPDATE y tiene que esperar). Ver CuentaRepositorio.obtener_para_usar.
        """
        fila = self.con.execute(
            """
            SELECT id_categoria, id_usuario, id_padre, nombre, tipo, activa, creado_en, se_reparte, naturaleza, id_bolsillo
              FROM categoria
             WHERE id_usuario = %s
               AND id_categoria = %s
               FOR SHARE
            """,
            (id_usuario, id_categoria),
        ).fetchone()
        return self._a_entidad(fila) if fila else None

    # ------------------------------------------------------------------
    # Escritura
    # ------------------------------------------------------------------

    def insertar(self, id_usuario: int, nombre: str, tipo: TipoCategoria,
                 id_padre: int | None = None, naturaleza: NaturalezaGasto | None = None,
                 id_bolsillo: int | None = None) -> Categoria:
        """naturaleza: solo para una raíz de EGRESO (D-27); si no se da, NECESIDAD.
        id_bolsillo: solo con NINGUNA (D-39)."""
        if tipo == TipoCategoria.EGRESO and id_padre is None:
            naturaleza = naturaleza or NaturalezaGasto.NECESIDAD
        else:
            naturaleza = None
        fila = self.con.execute(
            """
            INSERT INTO categoria (id_usuario, id_padre, nombre, tipo, naturaleza, id_bolsillo)
            VALUES (%s, %s, %s, %s, %s, %s)
            RETURNING id_categoria, id_usuario, id_padre, nombre, tipo, activa, creado_en, se_reparte, naturaleza, id_bolsillo
            """,
            (id_usuario, id_padre, nombre, str(tipo), naturaleza, id_bolsillo),
        ).fetchone()
        return self._a_entidad(fila)

    def renombrar(self, id_usuario: int, id_categoria: int, nombre: str) -> None:
        """Solo cambia el nombre: el padre y el tipo no cambian nunca (RN-22)."""
        self.con.execute(
            "UPDATE categoria SET nombre = %s WHERE id_usuario = %s AND id_categoria = %s",
            (nombre, id_usuario, id_categoria),
        )

    def cambiar_se_reparte(self, id_usuario: int, id_categoria: int, se_reparte: bool) -> None:
        """v2 (D-24): marca o desmarca la casilla «repartir»."""
        self.con.execute(
            "UPDATE categoria SET se_reparte = %s WHERE id_usuario = %s AND id_categoria = %s",
            (se_reparte, id_usuario, id_categoria),
        )

    def cambiar_naturaleza(self, id_usuario: int, id_categoria: int, naturaleza: NaturalezaGasto) -> None:
        """v2 (D-27): necesidad, ocio o ninguna (solo raíces de egreso).

        D-39: si deja de pagarse con ahorro (no es NINGUNA), pierde su bolsillo.
        """
        self.con.execute(
            """
            UPDATE categoria
               SET naturaleza = %s,
                   id_bolsillo = CASE WHEN %s = 'NINGUNA' THEN id_bolsillo END
             WHERE id_usuario = %s
               AND id_categoria = %s
            """,
            (naturaleza, naturaleza, id_usuario, id_categoria),
        )

    def cambiar_bolsillo(self, id_usuario: int, id_categoria: int, id_bolsillo: int) -> None:
        """v2 (D-39): con qué bolsillo se paga (solo NINGUNA; lo exige ck_categoria_bolsillo)."""
        self.con.execute(
            "UPDATE categoria SET id_bolsillo = %s WHERE id_usuario = %s AND id_categoria = %s",
            (id_bolsillo, id_usuario, id_categoria),
        )

    def se_reparte(self, id_usuario: int, id_categoria: int) -> bool:
        """v2 (D-24): True si la categoría está marcada, o si lo está su raíz (las subcategorías heredan)."""
        fila = self.con.execute(
            """
            SELECT c.se_reparte OR COALESCE(p.se_reparte, false) AS se_reparte
              FROM categoria c
              LEFT JOIN categoria p
                ON p.id_usuario = c.id_usuario
               AND p.id_categoria = c.id_padre
             WHERE c.id_usuario = %s
               AND c.id_categoria = %s
            """,
            (id_usuario, id_categoria),
        ).fetchone()
        return bool(fila and fila["se_reparte"])

    def cambiar_activa(self, id_usuario: int, id_categoria: int, activa: bool) -> None:
        """Desactivar (False) o reactivar (True). Nunca se borra la fila (RN-25)."""
        self.con.execute(
            "UPDATE categoria SET activa = %s WHERE id_usuario = %s AND id_categoria = %s",
            (activa, id_usuario, id_categoria),
        )

    def desactivar_subcategorias(self, id_usuario: int, id_padre: int) -> int:
        """Desactiva las subcategorías activas de un padre. Devuelve cuántas cambió."""
        cursor = self.con.execute(
            """
            UPDATE categoria
               SET activa = false
             WHERE id_usuario = %s
               AND id_padre = %s
               AND activa
            """,
            (id_usuario, id_padre),
        )
        return cursor.rowcount
