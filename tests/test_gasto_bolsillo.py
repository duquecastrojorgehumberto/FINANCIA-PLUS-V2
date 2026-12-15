"""Pruebas de pagar un gasto con un bolsillo (v2, D-35: migración 0012) y de las
categorías por defecto (D-36).

Qué verifican
    * Al registrar el gasto, el bolsillo baja en el monto, en la misma transacción.
    * No se saca más de lo que tiene el bolsillo; si no alcanza, no se guarda nada.
    * El gasto NO cuenta en «Para vivir» ni en «Para disfrutar».
    * Anular devuelve el dinero al bolsillo; reactivar lo vuelve a sacar.
    * Al corregir no se cambian ni el bolsillo ni el monto (sí la fecha o la descripción).
    * Solo un egreso se paga con un bolsillo (también lo exige la base).
    * El saldo de la cuenta baja igual que con cualquier gasto.

Escenario: el de test_distribucion (plan 50/30/20, nómina de 2.000.000 el 5 de
noviembre: Necesidades 1.000.000) más un bolsillo «Educación» con 600.000.
"""

import uuid
from dataclasses import replace
from datetime import date
from decimal import Decimal

import pytest
from psycopg import errors

from app.errores import ErrorNegocio
from app.servicios.bolsillos import BolsilloServicio, DatosBolsillo
from app.servicios.categorias import CategoriaServicio
from conftest import Mundo
from test_distribucion import ENCABEZADOS, NOVIEMBRE, Escenario

FECHA_GASTO = date(2026, 11, 10)


class ConBolsillo(Escenario):
    def __init__(self, con):
        super().__init__(con)
        self.ingreso()
        self.educacion = self.bolsillos.crear(self.u, DatosBolsillo("Educación de prueba"),
                                              Decimal("600000")).bolsillo.id_bolsillo

    def pagar(self, monto="500000", id_bolsillo=None, categoria=None):
        datos = replace(self.datos(monto, categoria=categoria, fecha=FECHA_GASTO),
                        id_bolsillo=id_bolsillo or self.educacion)
        return self.movs.registrar(self.u, "EGRESO", datos).movimiento

    def valor(self, id_bolsillo=None) -> Decimal:
        return self.bolsillos.obtener(self.u, id_bolsillo or self.educacion).valor_actual


@pytest.fixture
def b(con_tx):
    return ConBolsillo(con_tx)


def test_pagar_baja_el_bolsillo_y_no_toca_para_vivir(b):
    saldo_antes = b.saldo()
    gasto = b.pagar("500000")
    assert gasto.id_bolsillo == b.educacion
    assert b.valor() == Decimal("100000")
    assert b.mes().queda_necesidades() == Decimal("1000000")   # no cuenta en «Para vivir»
    assert b.saldo() == saldo_antes - Decimal("500000")         # la cuenta sí baja


def test_gasto_normal_sigue_contando(b):
    b.gasto("100000", b.alimentacion)
    assert b.mes().queda_necesidades() == Decimal("900000")
    assert b.valor() == Decimal("600000")


def test_no_alcanza(b):
    with pytest.raises(ErrorNegocio, match="no alcanza"):
        b.pagar("600001")
    assert b.valor() == Decimal("600000")


def test_no_alcanza_no_guarda_el_gasto(b):
    antes = b.con.execute("SELECT count(*) AS n FROM movimiento WHERE id_usuario = %s", (b.u,)).fetchone()["n"]
    with pytest.raises(ErrorNegocio):
        b.pagar("700000")
    despues = b.con.execute("SELECT count(*) AS n FROM movimiento WHERE id_usuario = %s", (b.u,)).fetchone()["n"]
    assert antes == despues


def test_puede_usar_todo_el_bolsillo(b):
    b.pagar("600000")
    assert b.valor() == Decimal("0")


def test_anular_devuelve_y_reactivar_vuelve_a_sacar(b):
    gasto = b.pagar("500000")
    b.movs.anular(b.u, gasto.id_movimiento)
    assert b.valor() == Decimal("600000")
    b.movs.reactivar(b.u, gasto.id_movimiento)
    assert b.valor() == Decimal("100000")
    assert b.mes().queda_necesidades() == Decimal("1000000")


def test_reactivar_sin_saldo_en_el_bolsillo(b):
    gasto = b.pagar("500000")
    b.movs.anular(b.u, gasto.id_movimiento)
    b.bolsillos.cambiar_valor(b.u, b.educacion, Decimal("100"))
    with pytest.raises(ErrorNegocio, match="no alcanza"):
        b.movs.reactivar(b.u, gasto.id_movimiento)
    assert b.movs.obtener(b.u, gasto.id_movimiento).movimiento.estado == "ANULADO"


def test_bolsillo_archivado(b):
    b.bolsillos.archivar(b.u, b.educacion)
    with pytest.raises(ErrorNegocio, match="archivado"):
        b.pagar("1000")


def test_anular_con_bolsillo_archivado(b):
    gasto = b.pagar("500000")
    b.bolsillos.archivar(b.u, b.educacion)
    with pytest.raises(ErrorNegocio, match="archivado"):
        b.movs.anular(b.u, gasto.id_movimiento)


def test_corregir_fecha_y_descripcion_si(b):
    gasto = b.pagar("500000")
    datos = replace(b.datos("500000", fecha=date(2026, 11, 12), descripcion="Matrícula"), id_bolsillo=b.educacion)
    corregido = b.movs.corregir(b.u, gasto.id_movimiento, datos).movimiento
    assert (corregido.fecha, corregido.descripcion) == (date(2026, 11, 12), "Matrícula")
    assert b.valor() == Decimal("100000")


def test_corregir_monto_no(b):
    gasto = b.pagar("500000")
    datos = replace(b.datos("400000", fecha=FECHA_GASTO), id_bolsillo=b.educacion)
    with pytest.raises(ErrorNegocio, match="no se cambia"):
        b.movs.corregir(b.u, gasto.id_movimiento, datos)


@pytest.mark.parametrize("nuevo", ["ninguno", "otro"])
def test_corregir_bolsillo_no(b, nuevo):
    gasto = b.pagar("500000")
    otro = b.bolsillos.crear(b.u, DatosBolsillo("Otro de prueba"), Decimal("900000")).bolsillo.id_bolsillo
    datos = replace(b.datos("500000", fecha=FECHA_GASTO), id_bolsillo=None if nuevo == "ninguno" else otro)
    with pytest.raises(ErrorNegocio, match="No se cambia de dónde"):
        b.movs.corregir(b.u, gasto.id_movimiento, datos)


def test_a_un_gasto_normal_no_se_le_pone_bolsillo(b):
    gasto = b.gasto("1000", b.alimentacion)
    datos = replace(b.datos("1000", fecha=date(2026, 11, 10)), id_bolsillo=b.educacion)
    with pytest.raises(ErrorNegocio, match="No se cambia de dónde"):
        b.movs.corregir(b.u, gasto, datos)


def test_un_ingreso_no_se_paga_con_bolsillo(b):
    datos = replace(b.datos("1000", categoria=b.salario), id_bolsillo=b.educacion)
    with pytest.raises(ErrorNegocio, match="Solo un gasto"):
        b.movs.registrar(b.u, "INGRESO", datos)


def test_la_base_lo_exige(b):
    with pytest.raises(errors.CheckViolation):
        b.con.execute(
            "INSERT INTO movimiento (id_usuario, tipo, id_cuenta, id_categoria, monto, fecha, id_bolsillo) "
            "VALUES (%s, 'INGRESO', %s, %s, 1000, %s, %s)", (b.u, b.nequi, b.salario, FECHA_GASTO, b.educacion))


def test_bolsillo_de_otro_usuario(b, con_tx):
    otro = Mundo(con_tx)
    datos = replace(otro.datos("1000"), id_bolsillo=b.educacion)
    with pytest.raises(Exception):
        MovimientoServicioDe(con_tx).registrar(otro.u, "EGRESO", datos)


def MovimientoServicioDe(con):
    from app.servicios.movimientos import MovimientoServicio
    return MovimientoServicio(con)


# =====================================================================
# API
# =====================================================================

@pytest.fixture
def api(cliente_api):
    correo = f"api.{uuid.uuid4().hex[:10]}@prueba.example"
    cliente_api.post("/api/registro", headers=ENCABEZADOS,
                     json={"nombre": "Ana", "correo": correo, "clave": "clave-segura-123"})
    return cliente_api


def test_api_pagar_con_bolsillo(api):
    cuenta = api.post("/api/cuentas", headers=ENCABEZADOS,
                      json={"nombre": "Nequi", "tipo": "BILLETERA_DIGITAL", "saldo_inicial": "800000"}
                      ).get_json()["cuenta"]["id_cuenta"]
    bolsillo = api.post("/api/bolsillos", headers=ENCABEZADOS,
                        json={"nombre": "Estudio", "valor": "600000"}).get_json()["bolsillo"]["id_bolsillo"]
    educacion = next(c["id_categoria"] for c in api.get("/api/categorias?tipo=EGRESO").get_json()["categorias"]
                     if c["nombre"] == "Educación")
    r = api.post("/api/movimientos", headers=ENCABEZADOS,
                 json={"tipo": "EGRESO", "id_cuenta": cuenta, "id_categoria": educacion, "monto": "500000",
                       "fecha": "2026-11-10", "id_bolsillo": bolsillo})
    assert r.status_code == 201, r.get_json()
    mov = r.get_json()["movimiento"]
    assert (mov["id_bolsillo"], mov["nombre_bolsillo"]) == (bolsillo, "Estudio")
    valor = api.get(f"/api/bolsillos/{bolsillo}").get_json()["bolsillo"]["valor_actual"]
    assert valor == "100000.00"


# =====================================================================
# D-36: categorías por defecto
# =====================================================================

def test_categorias_por_defecto_d36(con_tx):
    m = Mundo(con_tx)
    arbol = {r.raiz.nombre: r.raiz for r in CategoriaServicio(con_tx).listar_arbol(m.u)}
    assert "Ropa y cuidado personal" not in arbol
    assert arbol["Cuidado personal"].naturaleza == "NECESIDAD"
    assert {n: arbol[n].naturaleza for n in ("Salud", "Educación", "Ropa")} == {
        "Salud": "NINGUNA", "Educación": "NINGUNA", "Ropa": "NINGUNA"}
    assert arbol["Impuestos y comisiones"].naturaleza == "NECESIDAD"


# =====================================================================
# D-37: al crear una categoría de egreso se elige su marca
# =====================================================================

@pytest.mark.parametrize("naturaleza", ["NECESIDAD", "OCIO", "NINGUNA"])
def test_crear_categoria_con_naturaleza(con_tx, naturaleza):
    m = Mundo(con_tx)
    # D-39: una categoría de Ahorro (NINGUNA) se crea con su bolsillo.
    id_bolsillo = None
    if naturaleza == "NINGUNA":
        id_bolsillo = BolsilloServicio(con_tx).crear(m.u, DatosBolsillo("Gastos grandes"),
                                                     Decimal("0")).bolsillo.id_bolsillo
    c = CategoriaServicio(con_tx).crear(m.u, "Mantenimiento moto", "EGRESO", naturaleza=naturaleza,
                                        id_bolsillo=id_bolsillo)
    assert (c.naturaleza, c.id_bolsillo) == (naturaleza, id_bolsillo)


def test_crear_categoria_sin_naturaleza_sigue_siendo_necesidad(con_tx):
    m = Mundo(con_tx)
    assert CategoriaServicio(con_tx).crear(m.u, "Mascotas", "EGRESO").naturaleza == "NECESIDAD"


@pytest.mark.parametrize("tipo, padre, mensaje", [
    ("INGRESO", False, "Solo una categoría principal"),
    (None, True, "Solo una categoría principal"),
])
def test_naturaleza_solo_en_raiz_de_egreso(con_tx, tipo, padre, mensaje):
    m = Mundo(con_tx)
    with pytest.raises(ErrorNegocio, match=mensaje):
        CategoriaServicio(con_tx).crear(m.u, "X de prueba", tipo, m.alimentacion if padre else None, naturaleza="OCIO")


def test_naturaleza_invalida(con_tx):
    m = Mundo(con_tx)
    with pytest.raises(ErrorNegocio, match="NECESIDAD, OCIO o NINGUNA"):
        CategoriaServicio(con_tx).crear(m.u, "X de prueba", "EGRESO", naturaleza="otra")


def test_api_crear_categoria_con_naturaleza(api):
    # D-39: con NINGUNA hay que decir con qué bolsillo se paga.
    bolsillo = api.post("/api/bolsillos", headers=ENCABEZADOS,
                        json={"nombre": "Gastos grandes", "valor": "0"}).get_json()["bolsillo"]["id_bolsillo"]
    r = api.post("/api/categorias", headers=ENCABEZADOS,
                 json={"nombre": "Mantenimiento moto", "tipo": "EGRESO", "naturaleza": "NINGUNA",
                       "id_bolsillo": bolsillo})
    assert (r.status_code, r.get_json()["categoria"]["naturaleza"]) == (201, "NINGUNA")
