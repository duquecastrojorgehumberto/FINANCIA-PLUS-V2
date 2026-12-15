"""v2 (D-40): una cuenta nueva viene lista para usar.

Estas pruebas llevan la marca cuenta_lista: el registro hace todo lo que hace en la aplicación.
"""

import uuid
from decimal import Decimal

import pytest

from app.servicios.autenticacion import AutenticacionServicio
from app.servicios.bolsillos import BolsilloServicio
from app.servicios.categorias import CategoriaServicio
from app.servicios.cuentas import CuentaServicio
from app.servicios.planes import PlanServicio

pytestmark = pytest.mark.cuenta_lista


@pytest.fixture
def u(con_tx):
    correo = f"nueva-{uuid.uuid4().hex[:8]}@prueba.example"
    return AutenticacionServicio(con_tx).registrar("Ana", correo, "clave-segura-123").id_usuario


def test_trae_la_cuenta_efectivo_en_cero(con_tx, u):
    cuentas = CuentaServicio(con_tx).listar(u)
    assert [(c.cuenta.nombre, str(c.cuenta.tipo), c.saldo) for c in cuentas] == [("Efectivo", "EFECTIVO", Decimal("0"))]


def test_trae_el_plan_50_30_20_en_uso_con_su_bolsillo(con_tx, u):
    planes = PlanServicio(con_tx).listar(u)
    assert len(planes) == 1 and planes[0].plan.en_uso
    assert {(p.nombre, str(p.naturaleza), p.porcentaje) for p in planes[0].porciones} == {
        ("Necesidades", "NECESIDAD", Decimal("50")), ("Deseos", "OCIO", Decimal("30")),
        ("Ahorro", "RESERVA", Decimal("20"))}
    assert [b.bolsillo.nombre for b in BolsilloServicio(con_tx).listar(u)] == ["Ahorro"]


def test_salario_se_reparte_y_las_de_ahorro_usan_el_bolsillo(con_tx, u):
    raices = {r.raiz.nombre: r.raiz for r in CategoriaServicio(con_tx).listar_arbol(u)}
    id_ahorro = BolsilloServicio(con_tx).listar(u)[0].bolsillo.id_bolsillo
    assert raices["Salario"].se_reparte
    assert not raices["Otros ingresos"].se_reparte
    for nombre in ("Salud", "Educación", "Ropa"):
        assert raices[nombre].id_bolsillo == id_ahorro, nombre
    assert raices["Alimentación"].id_bolsillo is None


def test_categorias_nuevas_de_d40(con_tx, u):
    arbol = {r.raiz.nombre: r for r in CategoriaServicio(con_tx).listar_arbol(u, "EGRESO")}
    assert arbol["Comidas fuera"].raiz.naturaleza == "OCIO"
    assert {s.nombre for s in arbol["Comidas fuera"].subcategorias} == {"Restaurantes", "Domicilios"}
    assert {s.nombre for s in arbol["Alimentación"].subcategorias} == {"Mercado"}
    assert arbol["Deudas y créditos"].raiz.naturaleza == "NECESIDAD"
    assert {s.nombre for s in arbol["Deudas y créditos"].subcategorias} == {"Tarjeta de crédito", "Préstamos"}


def test_api_registro_deja_todo_listo(cliente_api):
    correo = f"api-{uuid.uuid4().hex[:8]}@prueba.example"
    r = cliente_api.post("/api/registro", json={"nombre": "Ana", "correo": correo, "clave": "clave-segura-123"},
                         headers={"X-Requested-With": "financia"})
    assert r.status_code in (200, 201), r.get_json()
    cuentas = cliente_api.get("/api/cuentas").get_json()
    assert [c["nombre"] for c in cuentas["cuentas"]] == ["Efectivo"]
