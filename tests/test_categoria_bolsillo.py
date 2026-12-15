"""Pruebas de «con qué bolsillo se paga» una categoría (v2, D-39: migración 0014).

Qué verifican
    * Una categoría del grupo Ahorro (NINGUNA) se crea con su bolsillo; sin él, no.
    * Solo NINGUNA tiene bolsillo (también lo exige la base: ck_categoria_bolsillo).
    * El bolsillo debe existir, ser del usuario y no estar archivado.
    * Se puede cambiar el bolsillo; al dejar de ser NINGUNA, lo pierde.
    * Varias categorías pueden ir al mismo bolsillo.
    * Las categorías por defecto quedan sin bolsillo (todavía no hay bolsillos).

Escenario: el de test_gasto_bolsillo (bolsillo «Educación de prueba» con 600.000).
"""

import uuid
from decimal import Decimal

import pytest
from psycopg import errors

from app.errores import ErrorNegocio, NoEncontrado
from app.servicios.autenticacion import AutenticacionServicio
from app.servicios.bolsillos import DatosBolsillo
from test_distribucion import ENCABEZADOS
from test_gasto_bolsillo import ConBolsillo


@pytest.fixture
def b(con_tx):
    return ConBolsillo(con_tx)


def otro_usuario(b) -> int:
    correo = f"otro.{uuid.uuid4().hex[:10]}@prueba.example"
    return AutenticacionServicio(b.con).registrar("Beto", correo, "clave-segura-123").id_usuario


def crear(b, nombre="Matrícula de prueba", naturaleza="NINGUNA", id_bolsillo=None):
    return b.categorias.crear(b.u, nombre, "EGRESO", None, naturaleza, id_bolsillo)


def test_crear_con_bolsillo_lo_guarda(b):
    categoria = crear(b, id_bolsillo=b.educacion)
    assert (categoria.naturaleza, categoria.id_bolsillo) == ("NINGUNA", b.educacion)
    assert b.categorias.obtener(b.u, categoria.id_categoria).datos_publicos()["id_bolsillo"] == b.educacion


def test_ahorro_sin_bolsillo_no_se_crea(b):
    with pytest.raises(ErrorNegocio, match="con qué bolsillo"):
        crear(b)


def test_solo_ahorro_tiene_bolsillo(b):
    with pytest.raises(ErrorNegocio, match="Solo una categoría que se paga con ahorro"):
        crear(b, naturaleza="NECESIDAD", id_bolsillo=b.educacion)


def test_bolsillo_inexistente_o_de_otro_usuario(b):
    with pytest.raises(NoEncontrado):
        crear(b, id_bolsillo=10**12)
    with pytest.raises(NoEncontrado):
        b.categorias.crear(otro_usuario(b), "De otro", "EGRESO", None, "NINGUNA", b.educacion)


def test_bolsillo_archivado_no_sirve(b):
    b.bolsillos.archivar(b.u, b.educacion)
    with pytest.raises(ErrorNegocio, match="archivado"):
        crear(b, id_bolsillo=b.educacion)


def test_varias_categorias_al_mismo_bolsillo(b):
    uno = crear(b, "Matrícula de prueba", id_bolsillo=b.educacion)
    dos = crear(b, "Fotocopias de prueba", id_bolsillo=b.educacion)
    assert uno.id_bolsillo == dos.id_bolsillo == b.educacion


def test_cambiar_bolsillo(b):
    otro = b.bolsillos.crear(b.u, DatosBolsillo("Gastos grandes de prueba"), Decimal("0")).bolsillo.id_bolsillo
    categoria = crear(b, id_bolsillo=b.educacion)
    assert b.categorias.cambiar_bolsillo(b.u, categoria.id_categoria, otro).id_bolsillo == otro


def test_cambiar_bolsillo_solo_en_ahorro(b):
    with pytest.raises(ErrorNegocio, match="Solo una categoría que se paga con ahorro"):
        b.categorias.cambiar_bolsillo(b.u, b.entretenimiento, b.educacion)


def test_cambiar_a_un_bolsillo_archivado_no_se_puede(b):
    otro = b.bolsillos.crear(b.u, DatosBolsillo("Viejo de prueba"), Decimal("0")).bolsillo.id_bolsillo
    b.bolsillos.archivar(b.u, otro)
    categoria = crear(b, id_bolsillo=b.educacion)
    with pytest.raises(ErrorNegocio, match="archivado"):
        b.categorias.cambiar_bolsillo(b.u, categoria.id_categoria, otro)
    assert b.categorias.obtener(b.u, categoria.id_categoria).id_bolsillo == b.educacion


def test_al_dejar_de_ser_ahorro_pierde_el_bolsillo(b):
    categoria = crear(b, id_bolsillo=b.educacion)
    assert b.categorias.cambiar_naturaleza(b.u, categoria.id_categoria, "NECESIDAD").id_bolsillo is None
    # Al volver a Ahorro queda sin bolsillo hasta que se elija uno.
    assert b.categorias.cambiar_naturaleza(b.u, categoria.id_categoria, "NINGUNA").id_bolsillo is None


def test_categorias_por_defecto_quedan_sin_bolsillo(b):
    raices = {r.raiz.nombre: r.raiz for r in b.categorias.listar_arbol(b.u, "EGRESO")}
    assert raices["Educación"].naturaleza == "NINGUNA"
    assert raices["Educación"].id_bolsillo is None


def test_la_base_exige_ninguna_para_tener_bolsillo(b):
    with pytest.raises(errors.CheckViolation):
        with b.con.transaction():
            b.con.execute("UPDATE categoria SET id_bolsillo = %s WHERE id_usuario = %s AND id_categoria = %s",
                          (b.educacion, b.u, b.entretenimiento))


def test_la_base_exige_bolsillo_del_mismo_usuario(b):
    categoria = crear(b, id_bolsillo=b.educacion)
    ajeno = b.bolsillos.crear(otro_usuario(b), DatosBolsillo("Ajeno"), Decimal("0")).bolsillo.id_bolsillo
    with pytest.raises(errors.ForeignKeyViolation):
        with b.con.transaction():
            b.con.execute("UPDATE categoria SET id_bolsillo = %s WHERE id_usuario = %s AND id_categoria = %s",
                          (ajeno, b.u, categoria.id_categoria))


# =====================================================================
# API
# =====================================================================

@pytest.fixture
def api(cliente_api):
    correo = f"api.{uuid.uuid4().hex[:10]}@prueba.example"
    cliente_api.post("/api/registro", headers=ENCABEZADOS,
                     json={"nombre": "Ana", "correo": correo, "clave": "clave-segura-123"})
    return cliente_api


def test_api_crear_y_cambiar_bolsillo(api):
    def nuevo_bolsillo(nombre):
        return api.post("/api/bolsillos", headers=ENCABEZADOS,
                        json={"nombre": nombre, "valor": "0"}).get_json()["bolsillo"]["id_bolsillo"]

    educacion, grandes = nuevo_bolsillo("Educación"), nuevo_bolsillo("Gastos grandes")
    r = api.post("/api/categorias", headers=ENCABEZADOS,
                 json={"nombre": "Libros", "tipo": "EGRESO", "naturaleza": "NINGUNA", "id_bolsillo": educacion})
    assert r.status_code == 201, r.get_json()
    categoria = r.get_json()["categoria"]
    assert categoria["id_bolsillo"] == educacion

    r = api.post(f"/api/categorias/{categoria['id_categoria']}/bolsillo", headers=ENCABEZADOS,
                 json={"id_bolsillo": grandes})
    assert (r.status_code, r.get_json()["categoria"]["id_bolsillo"]) == (200, grandes)

    r = api.post(f"/api/categorias/{categoria['id_categoria']}/bolsillo", headers=ENCABEZADOS, json={})
    assert r.status_code == 400


def test_api_ahorro_sin_bolsillo_responde_400(api):
    r = api.post("/api/categorias", headers=ENCABEZADOS,
                 json={"nombre": "Vacaciones", "tipo": "EGRESO", "naturaleza": "NINGUNA"})
    assert r.status_code == 400
    assert "bolsillo" in r.get_json()["error"]
