"""Pruebas de subbolsillos, traslados y aporte mensual fijo (v2, etapa 4: migración 0007, D-29).

Qué verifican
    * Subbolsillos: dos niveles; el padre muestra su valor propio más el de sus hijos.
    * Porcentajes: suman 100; lo que llega al padre (aportar, reparto de un ingreso,
      traslado) se reparte entre los hijos en pesos enteros. Sin porcentajes, se
      queda en el padre.
    * Traslados entre bolsillos.
    * Aporte mensual fijo (Moto, 125.000): se descuenta de lo que queda para
      necesidades y pasa al bolsillo al cerrar el mes.

Usan con_tx, cliente_api y Mundo (conftest.py): no dejan datos en la base.
"""

import uuid
from datetime import date
from decimal import Decimal

import pytest
from psycopg import errors

from app.errores import ErrorNegocio
from app.servicios.bolsillos import BolsilloServicio, DatosBolsillo
from app.servicios.categorias import CategoriaServicio
from app.servicios.distribucion import DistribucionServicio
from app.servicios.movimientos import MovimientoServicio
from app.servicios.planes import DatosPlan, DatosPorcion, PlanServicio
from app.servicios.plantillas_plan import PLANTILLAS
from conftest import Mundo

ENCABEZADOS = {"X-Requested-With": "financia"}
D = Decimal


class Escenario(Mundo):
    """Un bolsillo «Inversión» con dos subbolsillos: CDT y Acciones."""

    def __init__(self, con):
        super().__init__(con)
        self.servicio = BolsilloServicio(con)
        self.inversion = self.crear("Inversión")
        self.cdt = self.crear("CDT", padre=self.inversion)
        self.acciones = self.crear("Acciones", padre=self.inversion)

    def crear(self, nombre, padre=None, valor="0", aporte=None) -> int:
        datos = DatosBolsillo(nombre, id_padre=padre, aporte_mensual=D(aporte) if aporte else None)
        return self.servicio.crear(self.u, datos, D(valor)).bolsillo.id_bolsillo

    def valor(self, id_bolsillo) -> Decimal:
        return self.servicio.obtener(self.u, id_bolsillo).valor_actual

    def total(self, id_bolsillo) -> Decimal:
        return self.servicio.obtener(self.u, id_bolsillo).valor_total()

    def repartir_60_40(self):
        self.servicio.definir_porcentajes(self.u, self.inversion, {self.cdt: D("60"), self.acciones: D("40")})


@pytest.fixture
def e(con_tx):
    return Escenario(con_tx)


# =====================================================================
# 1. Subbolsillos
# =====================================================================

def test_el_padre_suma_lo_de_sus_hijos(e):
    e.servicio.aportar(e.u, e.inversion, D("10000"))
    e.servicio.aportar(e.u, e.cdt, D("50000"))
    padre = e.servicio.obtener(e.u, e.inversion)
    assert (padre.valor_actual, padre.valor_total()) == (D("10000.00"), D("60000.00"))
    assert padre.datos_publicos()["valor_total"] == "60000.00"
    assert e.servicio.obtener(e.u, e.cdt).datos_publicos()["id_padre"] == e.inversion


def test_solo_dos_niveles(e):
    with pytest.raises(ErrorNegocio, match="Solo hay dos niveles"):
        e.crear("Nieto", padre=e.cdt)


def test_padre_archivado_no_recibe_subbolsillos(e):
    libre = e.crear("Libre")
    e.servicio.archivar(e.u, libre)
    with pytest.raises(ErrorNegocio, match="archivado"):
        e.crear("Hijo", padre=libre)


def test_no_se_archiva_un_padre_con_hijos_activos(e):
    with pytest.raises(ErrorNegocio, match="Primero archive sus subbolsillos"):
        e.servicio.archivar(e.u, e.inversion)
    e.servicio.archivar(e.u, e.cdt)
    e.servicio.archivar(e.u, e.acciones)
    assert e.servicio.archivar(e.u, e.inversion).bolsillo.activo is False


def test_no_se_reactiva_un_hijo_con_el_padre_archivado(e):
    for b in (e.cdt, e.acciones, e.inversion):
        e.servicio.archivar(e.u, b)
    with pytest.raises(ErrorNegocio, match="Primero reactive «Inversión»"):
        e.servicio.reactivar(e.u, e.cdt)


def test_el_hijo_archivado_no_suma_en_el_padre(e):
    e.servicio.aportar(e.u, e.cdt, D("50000"))
    e.servicio.archivar(e.u, e.cdt)
    assert e.total(e.inversion) == D("0.00")


def test_bd_rechaza_ser_su_propio_padre(e):
    with pytest.raises(errors.CheckViolation):
        with e.con.transaction():
            e.con.execute("UPDATE bolsillo SET id_padre = id_bolsillo WHERE id_bolsillo = %s", (e.cdt,))


def test_bd_rechaza_porcentaje_en_un_bolsillo_principal(e):
    with pytest.raises(errors.CheckViolation):
        with e.con.transaction():
            e.con.execute("UPDATE bolsillo SET porcentaje = 50 WHERE id_bolsillo = %s", (e.inversion,))


# =====================================================================
# 2. Porcentajes entre subbolsillos
# =====================================================================

def test_sin_porcentajes_lo_que_llega_se_queda_en_el_padre(e):
    e.servicio.aportar(e.u, e.inversion, D("100000"))
    assert (e.valor(e.inversion), e.valor(e.cdt)) == (D("100000.00"), D("0.00"))


def test_con_porcentajes_lo_que_llega_se_reparte(e):
    e.repartir_60_40()
    e.servicio.aportar(e.u, e.inversion, D("100001"))
    assert (e.valor(e.cdt), e.valor(e.acciones), e.valor(e.inversion)) == (D("60001.00"), D("40000.00"), D("0.00"))


@pytest.mark.parametrize("porcentajes, mensaje", [
    ({"cdt": "60", "acciones": "30"}, "suman 90.00 %"),
    ({"cdt": "100"}, "de cada subbolsillo activo"),
    ({"cdt": "0", "acciones": "100"}, "mayor que 0"),
    ({"cdt": "60.005", "acciones": "39.995"}, "2 decimales"),
])
def test_porcentajes_invalidos(e, porcentajes, mensaje):
    with pytest.raises(ErrorNegocio, match=mensaje):
        e.servicio.definir_porcentajes(e.u, e.inversion, {getattr(e, k): D(v) for k, v in porcentajes.items()})


def test_quitar_porcentajes(e):
    e.repartir_60_40()
    e.servicio.definir_porcentajes(e.u, e.inversion, {})
    assert e.servicio.obtener(e.u, e.cdt).bolsillo.porcentaje is None


def test_con_porcentajes_no_se_agrega_ni_se_archiva_un_hijo(e):
    e.repartir_60_40()
    with pytest.raises(ErrorNegocio, match="Quite los porcentajes"):
        e.crear("Fiducia", padre=e.inversion)
    with pytest.raises(ErrorNegocio, match="Quite los porcentajes"):
        e.servicio.archivar(e.u, e.cdt)


def test_el_reparto_de_un_ingreso_llega_a_los_subbolsillos(e):
    """La porción «Ahorro» del plan 50/30/20 guarda en «Inversión», que reparte 60/40."""
    planes = PlanServicio(e.con)
    porciones = [DatosPorcion(n, t, p, None, e.inversion if t == "RESERVA" else None)
                 for n, t, p in PLANTILLAS["50_30_20"][1]]
    planes.usar(e.u, planes.crear(e.u, DatosPlan("Plan", porciones)).plan.id_plan)
    CategoriaServicio(e.con).marcar_reparto(e.u, e.salario, True)
    e.repartir_60_40()
    movs = MovimientoServicio(e.con)
    id_mov = movs.registrar(e.u, "INGRESO", e.datos("1000000", categoria=e.salario)).movimiento.id_movimiento
    assert (e.valor(e.cdt), e.valor(e.acciones)) == (D("120000.00"), D("80000.00"))   # 20 % = 200.000
    movs.anular(e.u, id_mov)
    assert (e.valor(e.cdt), e.valor(e.acciones)) == (D("0.00"), D("0.00"))


# =====================================================================
# 3. Traslados
# =====================================================================

def test_trasladar(e):
    viaje = e.crear("Viaje", valor="300000")
    origen, destino = e.servicio.trasladar(e.u, viaje, e.cdt, D("100000"))
    assert (origen.valor_actual, destino.valor_actual) == (D("200000.00"), D("100000.00"))


def test_trasladar_a_un_padre_con_porcentajes(e):
    viaje = e.crear("Viaje", valor="300000")
    e.repartir_60_40()
    e.servicio.trasladar(e.u, viaje, e.inversion, D("100000"))
    assert (e.valor(e.cdt), e.valor(e.acciones)) == (D("60000.00"), D("40000.00"))


@pytest.mark.parametrize("monto, mensaje", [("400000", "solo tiene \\$ 300.000"), ("0", "mayor que cero")])
def test_trasladar_validaciones(e, monto, mensaje):
    viaje = e.crear("Viaje", valor="300000")
    with pytest.raises(ErrorNegocio, match=mensaje):
        e.servicio.trasladar(e.u, viaje, e.cdt, D(monto))


def test_trasladar_al_mismo_bolsillo(e):
    with pytest.raises(ErrorNegocio, match="distinto"):
        e.servicio.trasladar(e.u, e.cdt, e.cdt, D("1"))


def test_trasladar_a_un_archivado(e):
    viaje = e.crear("Viaje", valor="300000")
    libre = e.crear("Libre")
    e.servicio.archivar(e.u, libre)
    with pytest.raises(ErrorNegocio, match="archivado"):
        e.servicio.trasladar(e.u, viaje, libre, D("1000"))


# =====================================================================
# 4. Aporte mensual fijo
# =====================================================================

@pytest.fixture
def con_plan(e):
    """Plan 50/30/20 en uso y Salario marcada."""
    planes = PlanServicio(e.con)
    porciones = [DatosPorcion(n, t, p) for n, t, p in PLANTILLAS["50_30_20"][1]]
    planes.usar(e.u, planes.crear(e.u, DatosPlan("Plan", porciones)).plan.id_plan)
    CategoriaServicio(e.con).marcar_reparto(e.u, e.salario, True)
    return e


def ingreso(e, monto, fecha=date(2026, 11, 5)):
    MovimientoServicio(e.con).registrar(e.u, "INGRESO", e.datos(monto, categoria=e.salario, fecha=fecha))


def test_el_aporte_se_descuenta_de_lo_que_queda_para_necesidades(con_plan):
    e = con_plan
    e.crear("Moto", aporte="125000")
    ingreso(e, "2000000")
    mes = DistribucionServicio(e.con).mes_actual(e.u, date(2026, 11, 20))
    datos = mes.datos_publicos()
    assert datos["necesidades"]["apartado"] == "125000.00"
    assert datos["necesidades"]["queda"] == "875000.00"     # 1.000.000 − 125.000
    assert datos["apartados"][0]["nombre"] == "Moto" and datos["apartados"][0]["monto"] == "125000.00"


def test_al_cerrar_el_mes_el_aporte_pasa_al_bolsillo(con_plan):
    e = con_plan
    moto = e.crear("Moto", aporte="125000")
    ingreso(e, "2000000")
    servicio = DistribucionServicio(e.con)
    servicio.mes_actual(e.u, date(2026, 12, 3))
    servicio.mes_actual(e.u, date(2026, 12, 3))   # una sola vez
    assert e.valor(moto) == D("125000.00")
    filas = e.con.execute("SELECT mes, monto FROM cierre_aporte WHERE id_bolsillo = %s", (moto,)).fetchall()
    assert filas == [{"mes": date(2026, 11, 1), "monto": D("125000.00")}]


def test_si_no_alcanza_recibe_lo_que_haya_en_orden(con_plan):
    e = con_plan
    moto = e.crear("Moto", aporte="125000")
    soat = e.crear("SOAT", aporte="80000")
    ingreso(e, "300000")                           # necesidades: 150.000
    DistribucionServicio(e.con).mes_actual(e.u, date(2026, 12, 3))
    assert (e.valor(moto), e.valor(soat)) == (D("125000.00"), D("25000.00"))


def test_bd_rechaza_aporte_mensual_en_cero(e):
    with pytest.raises(errors.CheckViolation):
        with e.con.transaction():
            e.con.execute("UPDATE bolsillo SET aporte_mensual = 0 WHERE id_bolsillo = %s", (e.cdt,))


def test_aporte_mensual_invalido(e):
    with pytest.raises(ErrorNegocio, match="mayor que cero"):
        e.crear("Moto", aporte="-5")


def test_editar_conserva_y_cambia_el_aporte(e):
    moto = e.crear("Moto", aporte="125000")
    b = e.servicio.editar(e.u, moto, DatosBolsillo("Moto", aporte_mensual=D("130000")))
    assert b.bolsillo.aporte_mensual == D("130000.00")


# =====================================================================
# 5. API
# =====================================================================

@pytest.fixture
def api(cliente_api):
    correo = f"api.{uuid.uuid4().hex[:10]}@prueba.example"
    cliente_api.post("/api/registro", headers=ENCABEZADOS,
                     json={"nombre": "Ana", "correo": correo, "clave": "clave-segura-123"})
    return cliente_api


def crear_api(api, **cuerpo) -> dict:
    r = api.post("/api/bolsillos", headers=ENCABEZADOS, json=cuerpo)
    assert r.status_code == 201, r.get_json()
    return r.get_json()["bolsillo"]


def test_api_flujo(api):
    padre = crear_api(api, nombre="Inversión")
    cdt = crear_api(api, nombre="CDT", id_padre=padre["id_bolsillo"])
    acciones = crear_api(api, nombre="Acciones", id_padre=padre["id_bolsillo"])
    moto = crear_api(api, nombre="Moto", aporte_mensual="125000", valor="300000")
    assert moto["aporte_mensual"] == "125000.00"

    r = api.put(f"/api/bolsillos/{padre['id_bolsillo']}/porcentajes", headers=ENCABEZADOS,
                json={"porcentajes": [{"id_bolsillo": cdt["id_bolsillo"], "porcentaje": "70"},
                                      {"id_bolsillo": acciones["id_bolsillo"], "porcentaje": "30"}]})
    assert r.status_code == 200

    r = api.post(f"/api/bolsillos/{moto['id_bolsillo']}/trasladar", headers=ENCABEZADOS,
                 json={"id_destino": padre["id_bolsillo"], "monto": "100000"})
    assert r.status_code == 201
    assert (r.get_json()["origen"]["valor_actual"], r.get_json()["destino"]["valor_total"]) == ("200000.00", "100000.00")

    bolsillos = {b["nombre"]: b for b in api.get("/api/bolsillos").get_json()["bolsillos"]}
    assert (bolsillos["CDT"]["valor_actual"], bolsillos["CDT"]["porcentaje"]) == ("70000.00", "70.00")

    r = api.put(f"/api/bolsillos/{moto['id_bolsillo']}", headers=ENCABEZADOS, json={"nombre": "Moto"})
    assert r.get_json()["bolsillo"]["aporte_mensual"] is None   # el PUT es completo: sin el campo, se quita


def test_api_trasladar_sin_destino(api):
    moto = crear_api(api, nombre="Moto")
    r = api.post(f"/api/bolsillos/{moto['id_bolsillo']}/trasladar", headers=ENCABEZADOS, json={"monto": "1"})
    assert r.status_code == 400 and "destino" in r.get_json()["error"]
