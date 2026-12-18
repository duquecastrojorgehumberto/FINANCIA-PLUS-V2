"""D-41: borrar la cuenta borra TODO lo del usuario y nada de los demás (migración 0015)."""

import uuid
from datetime import date
from decimal import Decimal

import pytest
from psycopg import errors

from app.errores import ErrorNegocio
from app.servicios.autenticacion import AutenticacionServicio
from app.servicios.categorias import CategoriaServicio
from app.servicios.cuentas import CuentaServicio
from app.servicios.movimientos import DatosMovimiento, MovimientoServicio
from scripts.cargar_datos_prueba import sql_sin_transaccion

CLAVE = "clave-segura-123"
TABLAS = ("sesion_token", "recuperacion_clave", "reparto", "bolsillo_valor", "cierre_ocio", "cierre_aporte", "aporte_presupuesto", "movimiento",
          "plan_porcion", "plan_distribucion", "categoria", "bolsillo", "cuenta", "usuario")


def filas_de(con, id_usuario) -> dict[str, int]:
    return {t: con.execute(f"SELECT count(*) AS n FROM {t} WHERE id_usuario = %s", (id_usuario,)).fetchone()["n"]
            for t in TABLAS}


@pytest.fixture
def ana(con_tx):
    """Una usuaria con todo: cuenta, plan en uso, bolsillo y un sueldo repartido (D-40)."""
    servicio = AutenticacionServicio(con_tx)
    u = servicio.registrar("Ana", f"borrar-{uuid.uuid4().hex[:8]}@prueba.example", CLAVE).id_usuario
    efectivo = CuentaServicio(con_tx).listar(u)[0].cuenta.id_cuenta
    salario = next(r.raiz.id_categoria for r in CategoriaServicio(con_tx).listar_arbol(u, "INGRESO")
                   if r.raiz.nombre == "Salario")
    MovimientoServicio(con_tx).registrar(u, "INGRESO", DatosMovimiento(efectivo, salario, Decimal("1000000"),
                                                                       date(2026, 12, 1)))
    return u


@pytest.mark.cuenta_lista
def test_borra_todo_lo_de_la_usuaria(con_tx, ana):
    antes = filas_de(con_tx, ana)
    assert antes["movimiento"] == 1 and antes["reparto"] > 0 and antes["bolsillo"] == 1
    AutenticacionServicio(con_tx).borrar_cuenta(ana, CLAVE)
    assert set(filas_de(con_tx, ana).values()) == {0}


def test_no_toca_a_los_demas(con_tx):
    """Con los datos de prueba completos (Ana, Beto, Carla): se borra Ana y los otros quedan igual."""
    con_tx.execute(sql_sin_transaccion())
    ids = {f["correo"].split("@")[0]: f["id_usuario"] for f in con_tx.execute(
        "SELECT id_usuario, correo FROM usuario WHERE correo LIKE '%%@demo.example'").fetchall()}
    beto_antes, carla_antes = filas_de(con_tx, ids["beto"]), filas_de(con_tx, ids["carla"])
    assert filas_de(con_tx, ids["ana"])["movimiento"] > 0

    con_tx.execute("SELECT borrar_usuario(%s)", (ids["ana"],))

    assert set(filas_de(con_tx, ids["ana"]).values()) == {0}
    assert filas_de(con_tx, ids["beto"]) == beto_antes
    assert filas_de(con_tx, ids["carla"]) == carla_antes


@pytest.mark.cuenta_lista
def test_con_otra_contrasena_no_borra_nada(con_tx, ana):
    antes = filas_de(con_tx, ana)
    with pytest.raises(ErrorNegocio, match="no es correcta"):
        AutenticacionServicio(con_tx).borrar_cuenta(ana, "otra-clave-123")
    assert filas_de(con_tx, ana) == antes


@pytest.mark.cuenta_lista
def test_d15_sigue_el_rol_de_la_app_no_puede_borrar_directo(con_tx, ana):
    """La función es la única puerta: un DELETE directo sigue prohibido."""
    with pytest.raises(errors.InsufficientPrivilege):
        with con_tx.transaction():
            con_tx.execute("DELETE FROM movimiento WHERE id_usuario = %s", (ana,))


@pytest.mark.cuenta_lista
def test_api_borra_y_cierra_la_sesion(cliente_api):
    h = {"X-Requested-With": "financia"}
    correo = f"api-borrar-{uuid.uuid4().hex[:8]}@prueba.example"
    assert cliente_api.post("/api/registro", json={"nombre": "Ana", "correo": correo, "clave": CLAVE},
                            headers=h).status_code == 201
    mal = cliente_api.post("/api/cuenta/borrar", json={"clave": "otra-clave-123"}, headers=h)
    assert mal.status_code == 400
    assert cliente_api.get("/api/sesion").status_code == 200   # sigue con su sesión

    r = cliente_api.post("/api/cuenta/borrar", json={"clave": CLAVE}, headers=h)
    assert r.status_code == 200, r.get_json()
    assert cliente_api.get("/api/sesion").status_code == 401   # sin sesión
    entrar = cliente_api.post("/api/sesion", json={"correo": correo, "clave": CLAVE}, headers=h)
    assert entrar.status_code == 401                            # el usuario ya no existe


def test_api_sin_sesion_no_borra(cliente_api):
    r = cliente_api.post("/api/cuenta/borrar", json={"clave": CLAVE}, headers={"X-Requested-With": "financia"})
    assert r.status_code == 401
