"""Prepara la base del servidor (Neon) y aplica las migraciones. Lo ejecuta Render al arrancar.

En su computador eso lo hacen preparar_bd.py (con el usuario postgres) y migrar.py.
En Neon no hay usuario postgres: el dueño de la base es el rol que da Neon
(por ejemplo neondb_owner), y su conexión va en DATABASE_URL_MIGRACIONES.

Qué hace
  1. Con DATABASE_URL_MIGRACIONES (el dueño) crea el rol financia_v2_app, o le
     actualiza la contraseña, tomando usuario y contraseña de DATABASE_URL (D-15:
     la aplicación se conecta con un rol sin permiso DELETE).
     El rol se crea con SQL y no desde la página de Neon a propósito: los roles
     creados en la página reciben permisos de escritura sobre todo, DELETE incluido.
  2. Aplica las migraciones pendientes (migrar.py), que dan los permisos a ese rol.

Es seguro ejecutarlo en cada arranque: nunca borra nada.
"""

import os
import sys
from urllib.parse import urlparse

import psycopg

import migrar
from preparar_bd import ROL_APP, crear_o_actualizar_rol


def main() -> int:
    url_dueno = os.environ.get("DATABASE_URL_MIGRACIONES")
    url_app = urlparse(os.environ.get("DATABASE_URL", ""))
    if not url_dueno:
        print("Falta DATABASE_URL_MIGRACIONES (la conexión del dueño de la base, la que da Neon).")
        return 1
    if url_app.username != ROL_APP or not url_app.password:
        print(f"DATABASE_URL debe usar el usuario {ROL_APP} y tener contraseña.")
        return 1

    with psycopg.connect(url_dueno, autocommit=True) as con:
        crear_o_actualizar_rol(con, ROL_APP, url_app.password)
    return migrar.main()


if __name__ == "__main__":
    sys.exit(main())
