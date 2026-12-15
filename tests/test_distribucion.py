"""Pruebas de necesidades y ocio del mes (v2, etapa 3: migración 0005, D-27 y D-28).

Qué verifican
    * La naturaleza de las categorías de egreso (D-27): por defecto, Entretenimiento
      es ocio y las demás necesidad; las subcategorías heredan; NINGUNA no cuenta.
    * Las cifras del mes: lo repartido a necesidades y ocio, menos lo gastado.
    * Los avisos del ocio: al 80 % y al pasarse (D-28).
    * El cierre del mes: lo que sobra va al bolsillo Gustos; si se pasa, se cubre con
      Gustos y lo que falte se resta del mes siguiente. Un mes se cierra una sola vez.

Escenario: plan 50/30/20 en uso, Salario marcada, nómina de 2.000.000 el 5 de
noviembre de 2026 -> Necesidades 1.000.000, Deseos (ocio) 600.000, Ahorro 400.000.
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
from app.servicios.distribucion import DistribucionServicio, mes_siguiente
from app.servicios.movimientos import MovimientoServicio
from app.servicios.planes import DatosPlan, DatosPorcion, PlanServicio
from app.servicios.plantillas_plan import PLANTILLAS
from conftest import Mundo

ENCABEZADOS = {"X-Requested-With": "financia"}
NOVIEMBRE = date(2026, 11, 20)
DICIEMBRE = date(2026, 12, 3)


class Escenario(Mundo):
    def __init__(self, con):
        super().__init__(con)
        self.categorias = CategoriaServicio(con)
        self.movs = MovimientoServicio(con)
        self.bolsillos = BolsilloServicio(con)
        self.servicio = DistribucionServicio(con)
        raices = {r.raiz.nombre: r for r in self.categorias.listar_arbol(self.u)}
        self.entretenimiento = raices["Entretenimiento"].raiz.id_categoria
        self.salidas = next(s.id_categoria for s in raices["Entretenimiento"].subcategorias if s.nombre == "Salidas")
        self.ropa = raices["Cuidado personal"].raiz.id_categoria
        planes = PlanServicio(con)
        porciones = [DatosPorcion(n, t, p) for n, t, p in PLANTILLAS["50_30_20"][1]]
        planes.usar(self.u, planes.crear(self.u, DatosPlan("50/30/20", porciones)).plan.id_plan)
        self.categorias.marcar_reparto(self.u, self.salario, True)

    def ingreso(self, monto="2000000", fecha=date(2026, 11, 5)) -> int:
        return self.movs.registrar(self.u, "INGRESO", self.datos(monto, categoria=self.salario, fecha=fecha)
                                   ).movimiento.id_movimiento

    def gasto(self, monto, categoria, fecha=date(2026, 11, 10)) -> int:
        return self.movs.registrar(self.u, "EGRESO", self.datos(monto, categoria=categoria, fecha=fecha)
                                   ).movimiento.id_movimiento

    def mes(self, hoy=NOVIEMBRE):
        return self.servicio.mes_actual(self.u, hoy)

    def gustos(self) -> Decimal | None:
        return next((b.valor_actual for b in self.bolsillos.listar(self.u) if b.bolsillo.nombre == "Me lo gané"), None)

    def cierres(self) -> list[dict]:
        return self.con.execute("SELECT * FROM cierre_ocio WHERE id_usuario = %s ORDER BY mes", (self.u,)).fetchall()


@pytest.fixture
def e(con_tx):
    return Escenario(con_tx)


# =====================================================================
# 1. Naturaleza de las categorías de egreso (D-27)
# =====================================================================

def test_naturaleza_por_defecto(con_tx):
    m = Mundo(con_tx)
    arbol = {r.raiz.nombre: r for r in CategoriaServicio(con_tx).listar_arbol(m.u)}
    assert arbol["Entretenimiento"].raiz.naturaleza == "OCIO"
    assert arbol["Alimentación"].raiz.naturaleza == "NECESIDAD"
    # D-36: no son gastos fijos de cada mes; se pagan con un bolsillo.
    assert [arbol[n].raiz.naturaleza for n in ("Salud", "Educación", "Ropa")] == ["NINGUNA"] * 3
    assert arbol["Cuidado personal"].raiz.naturaleza == "NECESIDAD"
    assert all(s.naturaleza is None for s in arbol["Alimentación"].subcategorias)
    assert arbol["Salario"].raiz.naturaleza is None


def test_categoria_de_egreso_nueva_es_necesidad(con_tx):
    m = Mundo(con_tx)
    assert CategoriaServicio(con_tx).crear(m.u, "Mascotas", "EGRESO").naturaleza == "NECESIDAD"


def test_cambiar_naturaleza(e):
    assert e.categorias.cambiar_naturaleza(e.u, e.ropa, "NINGUNA").naturaleza == "NINGUNA"


@pytest.mark.parametrize("cual, valor, mensaje", [
    ("salario", "OCIO", "Solo las categorías de egreso"),
    ("salidas", "OCIO", "heredan"),
    ("ropa", "RESERVA", "NECESIDAD, OCIO o NINGUNA"),
])
def test_cambiar_naturaleza_rechazada(e, cual, valor, mensaje):
    with pytest.raises(ErrorNegocio, match=mensaje):
        e.categorias.cambiar_naturaleza(e.u, getattr(e, cual), valor)


def test_bd_rechaza_naturaleza_en_subcategoria(e):
    with pytest.raises(errors.CheckViolation):
        with e.con.transaction():
            e.con.execute("UPDATE categoria SET naturaleza = 'OCIO' WHERE id_categoria = %s", (e.salidas,))


# =====================================================================
# 2. Cifras del mes
# =====================================================================

def test_cifras_del_mes(e):
    e.ingreso()
    e.gasto("300000", e.alimentacion)
    e.gasto("100000", e.salidas)        # subcategoría de Entretenimiento: ocio
    e.categorias.cambiar_naturaleza(e.u, e.ropa, "NINGUNA")
    e.gasto("250000", e.ropa)           # no cuenta en ningún límite
    datos = e.mes().datos_publicos()
    assert datos["mes"] == "2026-11" and datos["tiene_plan"] is True
    assert datos["repartido"] == "2000000.00"
    assert datos["necesidades"] == {"asignado": "1000000.00", "gastado": "300000.00", "apartado": "0.00", "tomado": "0.00",
                                    "queda": "700000.00"}
    assert datos["apartados"] == []
    assert datos["ocio"] == {"asignado": "600000.00", "deuda_anterior": "0.00", "tomado": "0.00", "limite": "600000.00",
                             "gastado": "100000.00", "queda": "500000.00", "porcentaje_usado": "16.7",
                             "aviso": None}
    assert datos["gustos"] is None


def test_el_limite_crece_si_se_gana_mas(e):
    e.ingreso()
    e.ingreso("1000000", fecha=date(2026, 11, 20))
    assert e.mes().limite_ocio() == Decimal("900000.00")


def test_ingreso_anulado_no_cuenta(e):
    e.movs.anular(e.u, e.ingreso())
    assert e.mes().limite_ocio() == Decimal("0")


def test_ingreso_de_otro_mes_no_cuenta(e):
    e.ingreso(fecha=date(2026, 10, 30))
    assert e.mes().ocio_asignado == Decimal("0")


def test_aviso_al_80(e):
    e.ingreso()
    e.gasto("480000", e.entretenimiento)
    assert e.mes().aviso_ocio() == "Ya usó el 80 % de su dinero de ocio del mes: le quedan $ 120.000."


def test_aviso_al_pasarse(e):
    e.ingreso()
    e.gasto("700000", e.entretenimiento)
    assert e.mes().aviso_ocio().startswith("Se pasó del ocio del mes por $ 100.000.")


# =====================================================================
# 3. Cierre del mes (D-28)
# =====================================================================

def test_lo_que_sobra_va_a_gustos(e):
    e.ingreso()
    e.gasto("450000", e.salidas)
    diciembre = e.mes(DICIEMBRE)
    assert e.gustos() == Decimal("150000.00")   # Gustos se creó
    assert diciembre.gustos == Decimal("150000.00")
    assert diciembre.ocio_deuda_anterior == Decimal("0")
    cierre = e.cierres()[0]
    assert (cierre["mes"], cierre["sobrante_a_gustos"]) == (date(2026, 11, 1), Decimal("150000.00"))


def test_un_mes_se_cierra_una_sola_vez(e):
    e.ingreso()
    e.mes(DICIEMBRE)
    e.mes(DICIEMBRE)
    assert len(e.cierres()) == 1
    assert e.gustos() == Decimal("600000.00")


def test_el_exceso_se_cubre_con_gustos_y_lo_que_falta_pasa_al_mes_siguiente(e):
    e.bolsillos.crear(e.u, DatosBolsillo("Me lo gané"), Decimal("50000"))
    e.ingreso()
    e.gasto("700000", e.entretenimiento)          # se pasa por 100.000
    e.ingreso(fecha=date(2026, 12, 2))            # ocio de diciembre: 600.000
    diciembre = e.mes(DICIEMBRE)
    assert e.gustos() == Decimal("0.00")          # cubrió 50.000
    assert diciembre.ocio_deuda_anterior == Decimal("50000.00")
    assert diciembre.limite_ocio() == Decimal("550000.00")
    cierre = e.cierres()[0]
    assert (cierre["cubierto_por_gustos"], cierre["deuda_siguiente"]) == (Decimal("50000.00"), Decimal("50000.00"))


def test_la_deuda_sigue_en_meses_sin_ingresos(e):
    e.ingreso()
    e.gasto("700000", e.entretenimiento)          # sin Gustos: deuda de 100.000
    febrero = e.mes(date(2027, 2, 10))            # cierra noviembre, diciembre y enero
    assert [c["mes"].month for c in e.cierres()] == [11, 12, 1]
    assert febrero.ocio_deuda_anterior == Decimal("100000.00")


def test_meses_antes_del_primer_reparto_no_se_cierran(e):
    e.gasto("500000", e.entretenimiento, fecha=date(2026, 9, 10))   # antes del plan
    e.ingreso()
    e.mes(DICIEMBRE)
    assert [c["mes"] for c in e.cierres()] == [date(2026, 11, 1)]


def test_sin_ingresos_repartidos_no_se_cierra_nada(con_tx):
    m = Mundo(con_tx)
    estado = DistribucionServicio(con_tx).mes_actual(m.u, DICIEMBRE)
    assert estado.tiene_plan is False and estado.repartido == Decimal("0")
    assert con_tx.execute("SELECT count(*) AS n FROM cierre_ocio WHERE id_usuario = %s", (m.u,)).fetchone()["n"] == 0


def test_un_mes_cerrado_no_cambia(e):
    e.ingreso()
    salida = e.gasto("100000", e.salidas)
    e.mes(DICIEMBRE)
    e.movs.anular(e.u, salida)                    # corrección después del cierre
    e.mes(DICIEMBRE)
    assert e.gustos() == Decimal("500000.00")     # sigue igual


def test_bd_rechaza_sobrar_y_faltar_a_la_vez(e):
    with pytest.raises(errors.CheckViolation):
        with e.con.transaction():
            e.con.execute(
                "INSERT INTO cierre_ocio (id_usuario, mes, asignado, deuda_anterior, gastado, sobrante_a_gustos, "
                "cubierto_por_gustos, deuda_siguiente) VALUES (%s, '2026-11-01', 0, 0, 0, 10, 0, 5)", (e.u,))


def test_mes_siguiente():
    assert mes_siguiente(date(2026, 12, 1)) == date(2027, 1, 1)
    assert mes_siguiente(date(2026, 1, 1)) == date(2026, 2, 1)


# =====================================================================
# 4. API
# =====================================================================

@pytest.fixture
def api(cliente_api):
    correo = f"api.{uuid.uuid4().hex[:10]}@prueba.example"
    cliente_api.post("/api/registro", headers=ENCABEZADOS,
                     json={"nombre": "Ana", "correo": correo, "clave": "clave-segura-123"})
    return cliente_api


def test_api_mes(api):
    r = api.get("/api/distribucion")
    assert r.status_code == 200
    mes = r.get_json()["mes"]
    assert mes["tiene_plan"] is False and mes["ocio"]["limite"] == "0.00" and mes["ocio"]["porcentaje_usado"] is None


def test_api_naturaleza(api):
    ropa = next(c["id_categoria"] for c in api.get("/api/categorias?tipo=EGRESO").get_json()["categorias"]
                if c["nombre"] == "Cuidado personal")
    r = api.post(f"/api/categorias/{ropa}/naturaleza", headers=ENCABEZADOS, json={"naturaleza": "NINGUNA"})
    assert (r.status_code, r.get_json()["categoria"]["naturaleza"]) == (200, "NINGUNA")
    r = api.post(f"/api/categorias/{ropa}/naturaleza", headers=ENCABEZADOS, json={"naturaleza": "x"})
    assert r.status_code == 400


def test_api_exige_sesion(cliente_api):
    assert cliente_api.get("/api/distribucion").status_code == 401


# =====================================================================
# D-32. «Agregar dinero» a un bolsillo dice de dónde sale
# =====================================================================
# Con 50/30/20 y un ingreso de 2.000.000 en noviembre: para vivir 1.000.000,
# para disfrutar 600.000, al bolsillo 400.000. Nequi empezó con 100.000:
# libre = 2.100.000 − 400.000 = 1.700.000; sin asignar = 1.700.000 − 1.600.000 = 100.000.

def _un_bolsillo(e) -> int:
    return e.bolsillos.crear(e.u, DatosBolsillo("Viaje"), Decimal("0")).bolsillo.id_bolsillo


def test_sin_asignar_es_lo_libre_que_no_es_del_presupuesto(e):
    e.ingreso()
    assert e.servicio.sin_asignar(e.u, NOVIEMBRE) == Decimal("100000")


def test_agregar_desde_sin_asignar_no_toca_el_presupuesto(e):
    e.ingreso()
    viaje = _un_bolsillo(e)
    e.servicio.agregar_a_bolsillo(e.u, viaje, Decimal("60000"), "SIN_ASIGNAR", NOVIEMBRE)
    assert e.servicio.sin_asignar(e.u, NOVIEMBRE) == Decimal("40000")
    mes = e.mes()
    assert (mes.queda_necesidades(), mes.queda_ocio()) == (Decimal("1000000"), Decimal("600000"))


def test_no_se_toma_mas_de_lo_sin_asignar(e):
    e.ingreso()
    viaje = _un_bolsillo(e)
    with pytest.raises(ErrorNegocio, match=r"tiene \$ 100\.000"):
        e.servicio.agregar_a_bolsillo(e.u, viaje, Decimal("150000"), "SIN_ASIGNAR", NOVIEMBRE)
    assert e.bolsillos.obtener(e.u, viaje).valor_actual == 0


def test_agregar_desde_para_vivir_baja_ese_presupuesto(e):
    e.ingreso()
    viaje = _un_bolsillo(e)
    e.servicio.agregar_a_bolsillo(e.u, viaje, Decimal("150000"), "NECESIDAD", NOVIEMBRE)
    mes = e.mes()
    assert (mes.queda_necesidades(), mes.necesidades_tomado) == (Decimal("850000"), Decimal("150000"))
    assert mes.queda_ocio() == Decimal("600000")
    assert e.servicio.sin_asignar(e.u, NOVIEMBRE) == Decimal("100000")   # lo libre cuadra
    assert e.bolsillos.obtener(e.u, viaje).valor_actual == Decimal("150000")


def test_agregar_desde_para_disfrutar_baja_el_limite_de_ocio(e):
    e.ingreso()
    e.servicio.agregar_a_bolsillo(e.u, _un_bolsillo(e), Decimal("100000"), "OCIO", NOVIEMBRE)
    mes = e.mes()
    assert (mes.limite_ocio(), mes.queda_ocio(), mes.ocio_tomado) == (
        Decimal("500000"), Decimal("500000"), Decimal("100000"))


def test_no_se_toma_mas_de_lo_que_queda_para_disfrutar(e):
    e.ingreso()
    e.gasto("550000", e.entretenimiento)
    with pytest.raises(ErrorNegocio, match=r"«Para disfrutar».*\$ 50\.000"):
        e.servicio.agregar_a_bolsillo(e.u, _un_bolsillo(e), Decimal("60000"), "OCIO", NOVIEMBRE)


def test_al_cerrar_el_mes_lo_tomado_del_ocio_no_va_a_gustos(e):
    e.ingreso()
    e.servicio.agregar_a_bolsillo(e.u, _un_bolsillo(e), Decimal("100000"), "OCIO", NOVIEMBRE)
    e.mes(hoy=date(2026, 12, 2))
    assert e.gustos() == Decimal("500000")


@pytest.mark.parametrize("origen", ["RESERVA", "", "sin_asignar"])
def test_origen_invalido(e, origen):
    e.ingreso()
    with pytest.raises(ErrorNegocio, match="SIN_ASIGNAR, NECESIDAD u OCIO"):
        e.servicio.agregar_a_bolsillo(e.u, _un_bolsillo(e), Decimal("1000"), origen, NOVIEMBRE)


def test_bd_guarda_el_traslado_desde_el_presupuesto(e):
    e.ingreso()
    viaje = _un_bolsillo(e)
    e.servicio.agregar_a_bolsillo(e.u, viaje, Decimal("70000"), "NECESIDAD", NOVIEMBRE)
    fila = e.con.execute("SELECT mes, naturaleza, id_bolsillo, monto FROM aporte_presupuesto WHERE id_usuario = %s",
                         (e.u,)).fetchone()
    assert (fila["mes"], fila["naturaleza"], fila["id_bolsillo"], fila["monto"]) == (
        date(2026, 11, 1), "NECESIDAD", viaje, Decimal("70000"))


# --- Corregir un «Sin asignar» negativo (datos de antes de D-32) ---
# Sin asignar era 100.000 y se agregaron 150.000 a «Viaje» sin decir de dónde: queda en −50.000.

def _con_negativo(e) -> int:
    e.ingreso()
    viaje = _un_bolsillo(e)
    e.bolsillos.aportar(e.u, viaje, Decimal("150000"))   # como antes de D-32: sin origen
    assert e.servicio.sin_asignar(e.u, NOVIEMBRE) == Decimal("-50000")
    return viaje


def test_corregir_diciendo_que_salio_de_para_vivir(e):
    viaje = _con_negativo(e)
    e.servicio.corregir_sin_asignar(e.u, "NECESIDAD", viaje, Decimal("50000"), NOVIEMBRE)
    assert e.servicio.sin_asignar(e.u, NOVIEMBRE) == 0
    assert e.mes().queda_necesidades() == Decimal("950000")
    assert e.bolsillos.obtener(e.u, viaje).valor_actual == Decimal("150000")   # el bolsillo no cambia


def test_corregir_devolviendo_desde_el_bolsillo(e):
    viaje = _con_negativo(e)
    e.servicio.corregir_sin_asignar(e.u, "BOLSILLO", viaje, Decimal("50000"), NOVIEMBRE)
    assert e.servicio.sin_asignar(e.u, NOVIEMBRE) == 0
    assert e.bolsillos.obtener(e.u, viaje).valor_actual == Decimal("100000")
    assert e.mes().queda_necesidades() == Decimal("1000000")


def test_corregir_en_partes(e):
    viaje = _con_negativo(e)
    e.servicio.corregir_sin_asignar(e.u, "OCIO", viaje, Decimal("20000"), NOVIEMBRE)
    assert e.servicio.sin_asignar(e.u, NOVIEMBRE) == Decimal("-30000")


@pytest.mark.parametrize("origen, monto, mensaje", [
    ("NECESIDAD", "60000", r"Solo faltan \$ 50\.000"),
    ("RESERVA", "1000", "NECESIDAD, OCIO o BOLSILLO"),
])
def test_corregir_rechazado(e, origen, monto, mensaje):
    viaje = _con_negativo(e)
    with pytest.raises(ErrorNegocio, match=mensaje):
        e.servicio.corregir_sin_asignar(e.u, origen, viaje, Decimal(monto), NOVIEMBRE)


def test_no_se_devuelve_mas_de_lo_que_tiene_el_bolsillo(e):
    _con_negativo(e)
    vacio = e.bolsillos.crear(e.u, DatosBolsillo("Vacío"), Decimal("10000")).bolsillo.id_bolsillo
    with pytest.raises(ErrorNegocio, match=r"«Vacío» solo tiene \$ 10\.000"):
        e.servicio.corregir_sin_asignar(e.u, "BOLSILLO", vacio, Decimal("50000"), NOVIEMBRE)


def test_sin_negativo_no_hay_nada_que_corregir(e):
    e.ingreso()
    with pytest.raises(ErrorNegocio, match="No hay nada que corregir"):
        e.servicio.corregir_sin_asignar(e.u, "NECESIDAD", _un_bolsillo(e), Decimal("1000"), NOVIEMBRE)


# =====================================================================
# D-33. «Me lo gané»: lo ganado el mes pasado, la racha y la meta
# =====================================================================

def test_lo_que_sobra_crea_me_lo_gane_y_se_celebra(e):
    e.ingreso()
    e.gasto("450000", e.salidas)                  # sobran 150.000 de ocio
    datos = e.mes(DICIEMBRE).datos_publicos()["me_lo_gane"]
    assert (datos["valor"], datos["ganado_mes_anterior"], datos["cubierto_mes_anterior"], datos["racha"]) == (
        "150000.00", "150000.00", "0.00", 1)
    nombre = next(b.bolsillo for b in e.bolsillos.listar(e.u) if b.bolsillo.id_bolsillo == datos["id_bolsillo"])
    assert (nombre.nombre, nombre.descripcion) == ("Me lo gané",
                                                   "Lo que no gastó en ocio: su recompensa para un gusto grande.")


def test_la_racha_cuenta_meses_seguidos_con_sobrante(e):
    e.ingreso()                                   # noviembre: sobra
    e.ingreso(fecha=date(2026, 12, 2))            # diciembre: sobra
    assert e.mes(date(2027, 1, 5)).racha == 2
    e.ingreso(fecha=date(2027, 1, 6))
    e.gasto("700000", e.entretenimiento, fecha=date(2027, 1, 7))   # enero: se pasa
    febrero = e.mes(date(2027, 2, 5))
    assert (febrero.racha, febrero.ganado_mes_anterior, febrero.cubierto_mes_anterior) == (
        0, Decimal("0"), Decimal("100000.00"))


def test_sin_cierres_no_hay_racha_ni_me_lo_gane(e):
    e.ingreso()
    datos = e.mes().datos_publicos()["me_lo_gane"]
    assert (datos["id_bolsillo"], datos["valor"], datos["racha"]) == (None, None, 0)


def test_la_meta_de_me_lo_gane(e):
    from app.servicios.bolsillos import DatosBolsillo as Datos
    e.bolsillos.crear(e.u, Datos("Me lo gané", monto_objetivo=Decimal("2000000")), Decimal("500000"))
    datos = e.mes().datos_publicos()["me_lo_gane"]
    assert (datos["valor"], datos["objetivo"], datos["progreso_porcentaje"]) == ("500000.00", "2000000.00", "25.00")
