"""Pruebas del reparto automático del ingreso (v2, etapa 2: migración 0004, D-24 a D-26).

Qué verifican
    * La casilla «repartir» de las categorías (D-24): solo raíces de ingreso;
      las subcategorías heredan.
    * Al usar un plan, cada porción de reserva queda con un bolsillo: el activo
      de su mismo nombre, o uno nuevo (D-25).
    * Registrar un ingreso en una categoría marcada lo reparte con el plan en uso:
      las reservas suman en su bolsillo (D-25).
    * Pesos enteros; lo que sobra va a la porción más grande.
    * Anular, reactivar, corregir el monto y cambiar la categoría ajustan los
      bolsillos solo por la diferencia; si falta, el bolsillo queda en 0 con aviso.
    * Aportar dinero libre a un bolsillo (D-26) y la API.
    * «Aplicar mi plan» en cada ingreso (D-30, migración 0008): elegirlo al registrar
      y al corregir; sin enviarlo, decide la categoría (como antes).

Usan con_tx, cliente_api y Mundo (conftest.py): no dejan datos en la base.
"""

import dataclasses
import uuid
from decimal import Decimal

import pytest
from psycopg import errors

from app.errores import ErrorNegocio
from app.servicios.bolsillos import BolsilloServicio, DatosBolsillo
from app.servicios.categorias import CategoriaServicio
from app.servicios.movimientos import MovimientoServicio
from app.servicios.planes import DatosPlan, DatosPorcion, PlanServicio
from app.servicios.plantillas_plan import PLANTILLAS
from app.servicios.repartos import calcular_montos
from conftest import Mundo

ENCABEZADOS = {"X-Requested-With": "financia"}


def porciones_de(codigo: str) -> list[DatosPorcion]:
    return [DatosPorcion(nombre, naturaleza, porcentaje) for nombre, naturaleza, porcentaje in PLANTILLAS[codigo][1]]


class Escenario(Mundo):
    """Un Mundo con el plan 6 jarras en uso y «Salario» marcada para repartir."""

    def __init__(self, con, codigo="seis_jarras"):
        super().__init__(con)
        self.planes = PlanServicio(con)
        self.movs = MovimientoServicio(con)
        self.bolsillos = BolsilloServicio(con)
        self.plan = self.planes.crear(self.u, DatosPlan("Plan", porciones_de(codigo))).plan.id_plan
        self.planes.usar(self.u, self.plan)
        CategoriaServicio(con).marcar_reparto(self.u, self.salario, True)

    def ingreso(self, monto="2000000", categoria=None) -> int:
        return self.movs.registrar(self.u, "INGRESO", self.datos(monto, categoria=categoria or self.salario)
                                   ).movimiento.id_movimiento

    def valores(self) -> dict[str, Decimal]:
        """Valor actual de cada bolsillo activo, por nombre."""
        return {b.bolsillo.nombre: b.valor_actual for b in self.bolsillos.listar(self.u)}

    def id_bolsillo(self, nombre: str) -> int:
        return next(b.bolsillo.id_bolsillo for b in self.bolsillos.listar(self.u) if b.bolsillo.nombre == nombre)


@pytest.fixture
def e(con_tx):
    return Escenario(con_tx)


SEIS_JARRAS_2M = {"Educación": Decimal("200000.00"), "Gastos grandes": Decimal("200000.00"),
                  "Libertad financiera": Decimal("200000.00"), "Dar": Decimal("100000.00")}
EN_CERO = {nombre: Decimal("0.00") for nombre in SEIS_JARRAS_2M}


# =====================================================================
# 1. Casilla «repartir» (D-24)
# =====================================================================

def test_marcar_y_desmarcar_reparto(con_tx):
    m = Mundo(con_tx)
    servicio = CategoriaServicio(con_tx)
    assert servicio.marcar_reparto(m.u, m.salario, True).se_reparte is True
    assert servicio.marcar_reparto(m.u, m.salario, False).se_reparte is False


def test_solo_raices_de_ingreso_se_marcan(con_tx):
    m = Mundo(con_tx)
    servicio = CategoriaServicio(con_tx)
    with pytest.raises(ErrorNegocio, match="Solo las categorías de ingreso"):
        servicio.marcar_reparto(m.u, m.alimentacion, True)
    sueldo = next(s.id_categoria for r in servicio.listar_arbol(m.u) if r.raiz.nombre == "Salario"
                  for s in r.subcategorias if s.nombre == "Sueldo mensual")
    with pytest.raises(ErrorNegocio, match="heredan"):
        servicio.marcar_reparto(m.u, sueldo, True)


def test_bd_rechaza_marcar_un_egreso(con_tx):
    m = Mundo(con_tx)
    with pytest.raises(errors.CheckViolation):
        with con_tx.transaction():
            con_tx.execute("UPDATE categoria SET se_reparte = true WHERE id_categoria = %s", (m.alimentacion,))


# =====================================================================
# 2. Bolsillos de las porciones de reserva (D-25)
# =====================================================================

def test_usar_el_plan_crea_los_bolsillos_de_reserva(e):
    assert e.valores() == EN_CERO
    reservas = [p for p in e.planes.obtener(e.u, e.plan).porciones if p.naturaleza == "RESERVA"]
    assert {p.nombre_bolsillo for p in reservas} == set(SEIS_JARRAS_2M)


def test_usar_el_plan_reutiliza_el_bolsillo_del_mismo_nombre(con_tx):
    m = Mundo(con_tx)
    BolsilloServicio(con_tx).crear(m.u, DatosBolsillo("dar"), Decimal("50000"))
    planes = PlanServicio(con_tx)
    id_plan = planes.crear(m.u, DatosPlan("Plan", porciones_de("seis_jarras"))).plan.id_plan
    planes.usar(m.u, id_plan)
    nombres = [b.bolsillo.nombre for b in BolsilloServicio(con_tx).listar(m.u)]
    assert nombres.count("dar") == 1 and "Dar" not in nombres


def test_editar_plan_en_uso_enlaza_la_reserva_nueva(e):
    porciones = [DatosPorcion(p.nombre, p.naturaleza, p.porcentaje, p.id_porcion, p.id_bolsillo)
                 for p in e.planes.obtener(e.u, e.plan).porciones if p.nombre != "Dar"]
    porciones.append(DatosPorcion("Moto", "RESERVA", Decimal("5")))
    plan = e.planes.editar(e.u, e.plan, DatosPlan("Plan", porciones))
    assert next(p for p in plan.porciones if p.nombre == "Moto").nombre_bolsillo == "Moto"


def test_elegir_el_bolsillo_de_una_porcion(e):
    viaje = e.bolsillos.crear(e.u, DatosBolsillo("Viaje")).bolsillo.id_bolsillo
    porciones = [DatosPorcion(p.nombre, p.naturaleza, p.porcentaje, p.id_porcion,
                              viaje if p.nombre == "Dar" else p.id_bolsillo)
                 for p in e.planes.obtener(e.u, e.plan).porciones]
    plan = e.planes.editar(e.u, e.plan, DatosPlan("Plan", porciones))
    assert next(p for p in plan.porciones if p.nombre == "Dar").nombre_bolsillo == "Viaje"
    e.ingreso()
    assert e.valores()["Viaje"] == Decimal("100000.00")


def test_solo_la_reserva_tiene_bolsillo(e):
    viaje = e.bolsillos.crear(e.u, DatosBolsillo("Viaje")).bolsillo.id_bolsillo
    with pytest.raises(ErrorNegocio, match="Solo las porciones de reserva"):
        e.planes.crear(e.u, DatosPlan("Otro", [DatosPorcion("Gastos", "NECESIDAD", Decimal("100"), None, viaje)]))


def test_bd_rechaza_bolsillo_en_porcion_que_no_es_reserva(e):
    viaje = e.bolsillos.crear(e.u, DatosBolsillo("Viaje")).bolsillo.id_bolsillo
    necesidades = next(p.id_porcion for p in e.planes.obtener(e.u, e.plan).porciones if p.naturaleza == "NECESIDAD")
    with pytest.raises(errors.CheckViolation):
        with e.con.transaction():
            e.con.execute("UPDATE plan_porcion SET id_bolsillo = %s WHERE id_porcion = %s", (viaje, necesidades))


# =====================================================================
# 3. Repartir al registrar (D-25)
# =====================================================================

def test_registrar_reparte_con_el_plan_en_uso(e):
    """Nómina de 2.000.000 con las 6 jarras."""
    id_mov = e.ingreso()
    assert e.valores() == SEIS_JARRAS_2M
    reparto = {r.nombre_porcion: (r.monto, r.aplicado) for r in e.movs.repartos.listar(e.u, id_mov)}
    assert reparto["Necesidades"] == (Decimal("1100000.00"), True)
    assert reparto["Diversión"] == (Decimal("200000.00"), True)
    assert sum(monto for monto, _ in reparto.values()) == Decimal("2000000")
    assert e.movs.avisos == []


def test_subcategoria_hereda_el_reparto(e):
    sueldo = next(s.id_categoria for r in CategoriaServicio(e.con).listar_arbol(e.u) if r.raiz.nombre == "Salario"
                  for s in r.subcategorias if s.nombre == "Sueldo mensual")
    e.ingreso(categoria=sueldo)
    assert e.valores() == SEIS_JARRAS_2M


def test_categoria_sin_marcar_no_se_reparte(e):
    """D-26: un regalo entra completo como dinero libre."""
    otros = next(r.raiz.id_categoria for r in CategoriaServicio(e.con).listar_arbol(e.u)
                 if r.raiz.nombre == "Otros ingresos")
    id_mov = e.ingreso("500000", categoria=otros)
    assert e.valores() == EN_CERO
    assert e.movs.repartos.listar(e.u, id_mov) == []


def test_egreso_no_se_reparte(e):
    id_mov = e.movs.registrar(e.u, "EGRESO", e.datos("50000")).movimiento.id_movimiento
    assert e.movs.repartos.listar(e.u, id_mov) == []


def test_sin_plan_en_uso_avisa_y_no_reparte(e):
    e.planes.dejar_de_usar(e.u, e.plan)
    id_mov = e.ingreso()
    assert "No tiene un plan en uso" in e.movs.avisos[0]
    assert e.movs.repartos.listar(e.u, id_mov) == []


def test_redondeo_a_pesos_enteros():
    """D-25: lo que sobra (pesos y centavos) va a la porción más grande, que es la primera."""
    porcentajes = [Decimal("50"), Decimal("30"), Decimal("20")]
    assert calcular_montos(Decimal("1000001"), porcentajes) == [Decimal("500001"), Decimal("300000"), Decimal("200000")]
    assert calcular_montos(Decimal("1000.50"), porcentajes) == [Decimal("500.50"), Decimal("300"), Decimal("200")]
    tercios = [Decimal("33.34"), Decimal("33.33"), Decimal("33.33")]
    assert sum(calcular_montos(Decimal("100"), tercios)) == Decimal("100")


def test_bolsillo_archivado_bloquea_reactivar(e):
    """Todo o nada: si el reparto no se puede sumar a su bolsillo, el ingreso no se reactiva."""
    id_mov = e.ingreso()
    e.movs.anular(e.u, id_mov)
    e.bolsillos.archivar(e.u, e.id_bolsillo("Dar"))
    with pytest.raises(ErrorNegocio, match="«Dar» está archivado"):
        e.movs.reactivar(e.u, id_mov)
    assert e.movs.obtener(e.u, id_mov).movimiento.estado == "ANULADO"
    assert e.valores()["Educación"] == Decimal("0.00")   # tampoco se sumó a los demás


def test_al_usar_otra_vez_el_bolsillo_archivado_se_reemplaza(e):
    e.bolsillos.archivar(e.u, e.id_bolsillo("Dar"))
    e.ingreso()   # sincronizar() vuelve a enlazar: crea un «Dar» nuevo y activo
    assert e.valores()["Dar"] == Decimal("100000.00")


# =====================================================================
# 4. Anular, reactivar y corregir (D-25)
# =====================================================================

def test_anular_devuelve_y_reactivar_vuelve_a_repartir(e):
    id_mov = e.ingreso()
    e.movs.anular(e.u, id_mov)
    assert e.valores() == EN_CERO
    filas = e.movs.repartos.listar(e.u, id_mov)
    assert all(not f.aplicado for f in filas)
    assert next(f for f in filas if f.nombre_porcion == "Dar").monto == Decimal("100000.00")   # se conserva

    e.movs.reactivar(e.u, id_mov)
    assert e.valores() == SEIS_JARRAS_2M


def test_anular_con_bolsillo_ya_bajado_queda_en_cero_con_aviso(e):
    """El caso de la llamada: al ahorro le llegaron 200.000, se bajó a mano a 50.000 y se anula."""
    id_mov = e.ingreso()
    e.bolsillos.cambiar_valor(e.u, e.id_bolsillo("Educación"), Decimal("50000"))
    e.movs.anular(e.u, id_mov)
    assert e.valores()["Educación"] == Decimal("0.00")
    assert e.movs.avisos == ["El bolsillo «Educación» no tenía suficiente para devolver lo repartido: "
                             "quedó en $ 0 (faltaron $ 150.000)."]


def test_lo_puesto_a_mano_no_se_toca(e):
    id_mov = e.ingreso()
    e.bolsillos.cambiar_valor(e.u, e.id_bolsillo("Dar"), Decimal("130000"))   # 100.000 del reparto + 30.000 a mano
    e.movs.anular(e.u, id_mov)
    assert e.valores()["Dar"] == Decimal("30000.00")


@pytest.mark.parametrize("monto, educacion, dar", [
    ("2500000", "250000.00", "125000.00"),   # sube: solo se suma la diferencia
    ("1800000", "180000.00", "90000.00"),    # baja: solo se resta la diferencia
])
def test_corregir_el_monto_ajusta_por_la_diferencia(e, monto, educacion, dar):
    id_mov = e.ingreso()
    e.movs.corregir(e.u, id_mov, e.datos(monto, categoria=e.salario))
    valores = e.valores()
    assert (valores["Educación"], valores["Dar"]) == (Decimal(educacion), Decimal(dar))


def test_corregir_sin_cambiar_monto_ni_categoria_no_toca_el_reparto(e):
    id_mov = e.ingreso()
    CategoriaServicio(e.con).marcar_reparto(e.u, e.salario, False)   # desmarcada después
    e.movs.corregir(e.u, id_mov, e.datos("2000000", categoria=e.salario, descripcion="Nómina de noviembre"))
    assert e.valores() == SEIS_JARRAS_2M


def test_cambiar_a_categoria_que_no_se_reparte_y_volver(e):
    otros = next(r.raiz.id_categoria for r in CategoriaServicio(e.con).listar_arbol(e.u)
                 if r.raiz.nombre == "Otros ingresos")
    id_mov = e.ingreso()
    e.movs.corregir(e.u, id_mov, e.datos("2000000", categoria=otros))
    assert e.valores() == EN_CERO
    e.movs.corregir(e.u, id_mov, e.datos("2000000", categoria=e.salario))
    assert e.valores() == SEIS_JARRAS_2M


def test_un_ingreso_conserva_los_porcentajes_con_que_se_repartio(e):
    id_mov = e.ingreso()
    # El plan cambia: Dar pasa de 5 % a 15 % (Necesidades baja de 55 % a 45 %).
    porciones = [DatosPorcion(p.nombre, p.naturaleza,
                              {"Dar": Decimal("15"), "Necesidades": Decimal("45")}.get(p.nombre, p.porcentaje),
                              p.id_porcion, p.id_bolsillo)
                 for p in e.planes.obtener(e.u, e.plan).porciones]
    e.planes.editar(e.u, e.plan, DatosPlan("Plan", porciones))
    e.movs.corregir(e.u, id_mov, e.datos("4000000", categoria=e.salario))
    assert e.valores()["Dar"] == Decimal("200000.00")   # sigue siendo el 5 %
    e.ingreso("1000000")                                 # un ingreso nuevo sí usa el 15 %
    assert e.valores()["Dar"] == Decimal("350000.00")


def test_bd_rechaza_reparto_negativo(e):
    id_mov = e.ingreso()
    with pytest.raises(errors.CheckViolation):
        with e.con.transaction():
            e.con.execute("UPDATE reparto SET monto = -1 WHERE id_movimiento = %s", (id_mov,))


# =====================================================================
# 5. Aportar dinero libre a un bolsillo (D-26)
# =====================================================================

def test_aportar_suma_al_valor_actual(e):
    b = e.bolsillos.aportar(e.u, e.id_bolsillo("Gastos grandes"), Decimal("200000"))
    assert b.valor_actual == Decimal("200000.00")
    b = e.bolsillos.aportar(e.u, e.id_bolsillo("Gastos grandes"), Decimal("50000"))
    assert b.valor_actual == Decimal("250000.00")
    assert len(e.bolsillos.historial(e.u, e.id_bolsillo("Gastos grandes"))) == 3


@pytest.mark.parametrize("monto, mensaje", [("0", "mayor que cero"), ("-5", "mayor que cero")])
def test_aportar_valida_el_monto(e, monto, mensaje):
    with pytest.raises(ErrorNegocio, match=mensaje):
        e.bolsillos.aportar(e.u, e.id_bolsillo("Dar"), Decimal(monto))


def test_aportar_a_bolsillo_archivado(e):
    id_dar = e.id_bolsillo("Dar")
    e.bolsillos.archivar(e.u, id_dar)
    with pytest.raises(ErrorNegocio, match="archivado"):
        e.bolsillos.aportar(e.u, id_dar, Decimal("1000"))


# =====================================================================
# 6. API
# =====================================================================

@pytest.fixture
def api(cliente_api):
    correo = f"api.{uuid.uuid4().hex[:10]}@prueba.example"
    cliente_api.post("/api/registro", headers=ENCABEZADOS,
                     json={"nombre": "Ana", "correo": correo, "clave": "clave-segura-123"})
    return cliente_api


def test_api_flujo_completo(api):
    categorias = api.get("/api/categorias?tipo=INGRESO").get_json()["categorias"]
    salario = next(c["id_categoria"] for c in categorias if c["nombre"] == "Salario")
    r = api.post(f"/api/categorias/{salario}/reparto", headers=ENCABEZADOS, json={"se_reparte": True})
    assert (r.status_code, r.get_json()["categoria"]["se_reparte"]) == (200, True)

    jarras = api.get("/api/planes/plantillas").get_json()["plantillas"][0]
    plan = api.post("/api/planes", headers=ENCABEZADOS, json={"nombre": "Jarras", "porciones": jarras["porciones"]})
    api.post(f"/api/planes/{plan.get_json()['plan']['id_plan']}/usar", headers=ENCABEZADOS, json={})

    cuenta = api.post("/api/cuentas", headers=ENCABEZADOS,
                      json={"nombre": "Nequi", "tipo": "BILLETERA_DIGITAL", "saldo_inicial": "0"}).get_json()
    id_cuenta = cuenta["cuenta"]["id_cuenta"]
    r = api.post("/api/movimientos", headers=ENCABEZADOS,
                 json={"tipo": "INGRESO", "id_cuenta": id_cuenta, "id_categoria": salario,
                       "monto": "2000000", "fecha": "2026-12-01"})
    assert r.status_code == 201
    cuerpo = r.get_json()
    assert cuerpo["avisos"] == []
    dar = next(x for x in cuerpo["reparto"] if x["nombre_porcion"] == "Dar")
    assert (dar["monto"], dar["nombre_bolsillo"], dar["aplicado"]) == ("100000.00", "Dar", True)

    id_mov = cuerpo["movimiento"]["id_movimiento"]
    assert len(api.get(f"/api/movimientos/{id_mov}").get_json()["reparto"]) == 6
    r = api.post(f"/api/movimientos/{id_mov}/anular", headers=ENCABEZADOS, json={})
    assert all(not x["aplicado"] for x in r.get_json()["reparto"])

    id_dar = dar["id_bolsillo"]
    # D-32: tras anular el ingreso no queda dinero sin asignar (la cuenta empezó en 0).
    r = api.post(f"/api/bolsillos/{id_dar}/aportar", headers=ENCABEZADOS,
                 json={"monto": "50000", "origen": "SIN_ASIGNAR"})
    assert r.status_code == 400 and "No tiene tanto dinero sin asignar" in r.get_json()["error"]
    r = api.post(f"/api/bolsillos/{id_dar}/aportar", headers=ENCABEZADOS, json={"monto": "50000"})
    assert r.status_code == 400 and "origen" in r.get_json()["error"]
    assert "sin_asignar" in api.get("/api/distribucion").get_json()["mes"]


@pytest.mark.parametrize("cuerpo, mensaje", [({"se_reparte": "si"}, "true o false"), ({}, "true o false"),
                                              ({"se_reparte": True, "x": 1}, "Campos no permitidos")])
def test_api_reparto_valida_el_cuerpo(api, cuerpo, mensaje):
    salario = next(c["id_categoria"] for c in api.get("/api/categorias?tipo=INGRESO").get_json()["categorias"]
                   if c["nombre"] == "Salario")
    r = api.post(f"/api/categorias/{salario}/reparto", headers=ENCABEZADOS, json=cuerpo)
    assert r.status_code == 400 and mensaje in r.get_json()["error"]


# =====================================================================
# 7. «Aplicar mi plan» en cada ingreso (D-30)
# =====================================================================

def _otros_ingresos(e) -> int:
    return next(r.raiz.id_categoria for r in CategoriaServicio(e.con).listar_arbol(e.u)
                if r.raiz.nombre == "Otros ingresos")


def _registrar(e, monto, categoria, aplicar_plan) -> int:
    datos = dataclasses.replace(e.datos(monto, categoria=categoria), aplicar_plan=aplicar_plan)
    return e.movs.registrar(e.u, "INGRESO", datos).movimiento.id_movimiento


def _corregir(e, id_mov, monto, categoria, aplicar_plan=None):
    datos = dataclasses.replace(e.datos(monto, categoria=categoria), aplicar_plan=aplicar_plan)
    return e.movs.corregir(e.u, id_mov, datos)


def test_sin_enviarlo_decide_la_categoria(e):
    """Como antes de D-30: Salario (marcada) se reparte; Otros ingresos no."""
    con_plan = e.ingreso("2000000")
    sin_plan = e.ingreso("500000", categoria=_otros_ingresos(e))
    assert e.movs.obtener(e.u, con_plan).movimiento.aplicar_plan is True
    assert e.movs.obtener(e.u, sin_plan).movimiento.aplicar_plan is False
    assert e.valores() == SEIS_JARRAS_2M


def test_aplicar_el_plan_a_un_regalo(e):
    """La razón de D-30: repartir un ingreso de una categoría no marcada, solo esa vez."""
    _registrar(e, "2000000", _otros_ingresos(e), True)
    assert e.valores() == SEIS_JARRAS_2M
    # La categoría sigue sin marcar: el próximo regalo no se reparte.
    e.ingreso("500000", categoria=_otros_ingresos(e))
    assert e.valores() == SEIS_JARRAS_2M


def test_no_aplicar_el_plan_a_un_sueldo(e):
    id_mov = _registrar(e, "2000000", e.salario, False)
    assert e.valores() == EN_CERO
    assert e.movs.repartos.listar(e.u, id_mov) == []


def test_marcar_y_desmarcar_al_corregir(e):
    id_mov = _registrar(e, "2000000", e.salario, False)
    _corregir(e, id_mov, "2000000", e.salario, True)
    assert e.valores() == SEIS_JARRAS_2M
    _corregir(e, id_mov, "2000000", e.salario, False)
    assert e.valores() == EN_CERO


def test_corregir_sin_enviarlo_conserva_la_marca(e):
    """Un regalo repartido a mano sigue repartido al corregirle el monto."""
    id_mov = _registrar(e, "2000000", _otros_ingresos(e), True)
    _corregir(e, id_mov, "1000000", _otros_ingresos(e))
    assert e.movs.obtener(e.u, id_mov).movimiento.aplicar_plan is True
    assert e.valores()["Dar"] == Decimal("50000.00")


def test_la_marca_sobrevive_a_anular_y_reactivar(e):
    id_mov = _registrar(e, "2000000", _otros_ingresos(e), True)
    e.movs.anular(e.u, id_mov)
    assert e.valores() == EN_CERO
    e.movs.reactivar(e.u, id_mov)
    assert e.valores() == SEIS_JARRAS_2M


def test_desmarcar_la_categoria_no_toca_los_ingresos_guardados(e):
    id_mov = e.ingreso("2000000")
    CategoriaServicio(e.con).marcar_reparto(e.u, e.salario, False)
    _corregir(e, id_mov, "2000000", e.salario)   # sin enviar la marca: la conserva
    assert e.valores() == SEIS_JARRAS_2M


def test_un_egreso_no_puede_aplicar_el_plan(e):
    datos = dataclasses.replace(e.datos("50000"), aplicar_plan=True)
    with pytest.raises(ErrorNegocio, match="Solo los ingresos"):
        e.movs.registrar(e.u, "EGRESO", datos)


def test_bd_rechaza_aplicar_plan_en_un_egreso(e):
    id_mov = e.movs.registrar(e.u, "EGRESO", e.datos("50000")).movimiento.id_movimiento
    with pytest.raises(errors.CheckViolation):
        with e.con.transaction():
            e.con.execute("UPDATE movimiento SET aplicar_plan = true WHERE id_movimiento = %s", (id_mov,))


def test_api_aplicar_plan(api):
    categorias = api.get("/api/categorias?tipo=INGRESO").get_json()["categorias"]
    otros = next(c["id_categoria"] for c in categorias if c["nombre"] == "Otros ingresos")
    jarras = api.get("/api/planes/plantillas").get_json()["plantillas"][0]
    plan = api.post("/api/planes", headers=ENCABEZADOS, json={"nombre": "Jarras", "porciones": jarras["porciones"]})
    api.post(f"/api/planes/{plan.get_json()['plan']['id_plan']}/usar", headers=ENCABEZADOS, json={})
    id_cuenta = api.post("/api/cuentas", headers=ENCABEZADOS,
                         json={"nombre": "Nequi", "tipo": "BILLETERA_DIGITAL", "saldo_inicial": "0"}
                         ).get_json()["cuenta"]["id_cuenta"]
    base = {"id_cuenta": id_cuenta, "id_categoria": otros, "monto": "2000000", "fecha": "2026-12-01"}

    r = api.post("/api/movimientos", headers=ENCABEZADOS, json={"tipo": "INGRESO", **base, "aplicar_plan": True})
    assert r.status_code == 201
    assert r.get_json()["movimiento"]["aplicar_plan"] is True
    assert len(r.get_json()["reparto"]) == 6

    id_mov = r.get_json()["movimiento"]["id_movimiento"]
    r = api.put(f"/api/movimientos/{id_mov}", headers=ENCABEZADOS, json={**base, "aplicar_plan": False})
    assert r.get_json()["movimiento"]["aplicar_plan"] is False
    assert all(not x["aplicado"] for x in r.get_json()["reparto"])

    r = api.post("/api/movimientos", headers=ENCABEZADOS, json={"tipo": "INGRESO", **base, "aplicar_plan": "si"})
    assert r.status_code == 400 and "true o false" in r.get_json()["error"]


def test_api_corregir_sin_asignar(api):
    """D-32: la ruta valida el cuerpo; sin negativo responde que no hay nada que corregir."""
    r = api.post("/api/distribucion/corregir-sin-asignar", headers=ENCABEZADOS,
                 json={"origen": "NECESIDAD", "id_bolsillo": 1, "monto": "1000", "x": 1})
    assert r.status_code == 400 and "Campos no permitidos" in r.get_json()["error"]
    r = api.post("/api/distribucion/corregir-sin-asignar", headers=ENCABEZADOS,
                 json={"origen": "NECESIDAD", "id_bolsillo": 1, "monto": "1000"})
    assert r.status_code == 400 and "No hay nada que corregir" in r.get_json()["error"]
