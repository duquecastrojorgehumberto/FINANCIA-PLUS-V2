"""Pruebas de los planes de distribución (v2, etapa 1: migración 0003, D-22 y D-23).

Qué verifican
    * Las 5 plantillas suman 100 % (D-22).
    * Crear un plan con sus porciones en una sola transacción; validar la suma
      de 100 %, los porcentajes, los nombres y la naturaleza (D-23).
    * Editar: cambiar porcentajes, agregar y quitar porciones (quedan inactivas);
      la naturaleza no cambia.
    * Un solo plan en uso; archivar y reactivar; aviso si las necesidades pasan del 55 %.
    * La base rechaza dos planes en uso, porcentajes fuera de rango y la
      naturaleza inválida; el rol de la aplicación no puede borrar.
    * Otro usuario recibe "no encontrado" (RN-06) y la API completa.

Usan con_tx, cliente_api y Mundo (conftest.py): no dejan datos en la base.
"""

import uuid
from decimal import Decimal

import pytest
from psycopg import errors

from app.entidades.plan import texto_porcentaje
from app.errores import ErrorNegocio, NoEncontrado
from app.repositorios.planes import PlanRepositorio
from app.servicios.planes import DatosPlan, DatosPorcion, PlanServicio
from app.servicios.plantillas_plan import PLANTILLAS
from conftest import Mundo

ENCABEZADOS = {"X-Requested-With": "financia"}


@pytest.fixture
def m(con_tx):
    return Mundo(con_tx)


@pytest.fixture
def servicio(con_tx):
    return PlanServicio(con_tx)


def porciones_de(codigo: str) -> list[DatosPorcion]:
    return [DatosPorcion(nombre, naturaleza, porcentaje) for nombre, naturaleza, porcentaje in PLANTILLAS[codigo][1]]


def seis_jarras(nombre="Mis 6 jarras") -> DatosPlan:
    return DatosPlan(nombre, porciones_de("seis_jarras"))


def resumen(plan) -> list[tuple[str, str, Decimal]]:
    """(nombre, naturaleza, porcentaje) de cada porción activa, del mayor porcentaje al menor."""
    return [(p.nombre, p.naturaleza, p.porcentaje) for p in plan.porciones]


# =====================================================================
# 1. Plantillas (D-22)
# =====================================================================

@pytest.mark.parametrize("codigo", list(PLANTILLAS))
def test_cada_plantilla_suma_100(codigo):
    assert sum(p for _, _, p in PLANTILLAS[codigo][1]) == Decimal("100")


@pytest.mark.parametrize("valor, texto", [("70.00", "70 %"), ("12.50", "12,5 %"), ("33.33", "33,33 %"),
                                          ("100", "100 %"), ("0.50", "0,5 %")])
def test_texto_porcentaje(valor, texto):
    assert texto_porcentaje(Decimal(valor)) == texto


def test_seis_jarras_es_la_de_eker():
    assert [(n, p) for n, _, p in PLANTILLAS["seis_jarras"][1]] == [
        ("Necesidades", 55), ("Educación", 10), ("Gastos grandes", 10),
        ("Libertad financiera", 10), ("Diversión", 10), ("Dar", 5)]


# =====================================================================
# 2. Crear y validar (D-23)
# =====================================================================

def test_crear_desde_plantilla(servicio, m):
    plan = servicio.crear(m.u, seis_jarras())
    assert (plan.plan.nombre, plan.plan.en_uso, plan.plan.activo) == ("Mis 6 jarras", False, True)
    assert len(plan.porciones) == 6
    assert resumen(plan)[0] == ("Necesidades", "NECESIDAD", Decimal("55.00"))
    assert plan.aviso() is None


def test_crear_personalizado_con_necesidades_al_70_da_aviso(servicio, m):
    """D-23: el plan del salario mínimo (70 % necesidades) se guarda, con un aviso."""
    porciones = [DatosPorcion("Necesidades", "NECESIDAD", Decimal("70")),
                 DatosPorcion("Libertad financiera", "RESERVA", Decimal("5")),
                 DatosPorcion("Educación", "RESERVA", Decimal("5")),
                 DatosPorcion("Gastos grandes", "RESERVA", Decimal("5")),
                 DatosPorcion("Diversión", "OCIO", Decimal("10")),
                 DatosPorcion("Dar", "RESERVA", Decimal("5"))]
    plan = servicio.crear(m.u, DatosPlan("  Mínimo  ", porciones))
    assert plan.plan.nombre == "Mínimo"
    assert "70 %" in plan.aviso()
    assert plan.datos_publicos()["aviso"] == plan.aviso()


@pytest.mark.parametrize("porciones, mensaje", [
    ([], "al menos una porción"),
    ([DatosPorcion("A", "NECESIDAD", Decimal("60")), DatosPorcion("B", "OCIO", Decimal("30"))],
     "suman 90 %"),
    ([DatosPorcion("A", "NECESIDAD", Decimal("60")), DatosPorcion("B", "OCIO", Decimal("50"))],
     "suman 110 %"),
    ([DatosPorcion("A", "NECESIDAD", Decimal("100")), DatosPorcion("B", "OCIO", Decimal("0"))],
     "mayor que 0"),
    ([DatosPorcion("A", "NECESIDAD", Decimal("99.995")), DatosPorcion("B", "OCIO", Decimal("0.005"))],
     "máximo 2 decimales"),
    ([DatosPorcion("A", "GASTO", Decimal("100"))], "NECESIDAD, OCIO o RESERVA"),
    ([DatosPorcion("  ", "NECESIDAD", Decimal("100"))], "necesita un nombre"),
    ([DatosPorcion("Ahorro", "RESERVA", Decimal("50")), DatosPorcion("ahorro ", "RESERVA", Decimal("50"))],
     "está repetida"),
])
def test_crear_valida_las_porciones(servicio, m, porciones, mensaje):
    with pytest.raises(ErrorNegocio, match=mensaje):
        servicio.crear(m.u, DatosPlan("Plan", porciones))


def test_crear_acepta_decimales_que_suman_100(servicio, m):
    porciones = [DatosPorcion("A", "NECESIDAD", Decimal("33.33")), DatosPorcion("B", "OCIO", Decimal("33.33")),
                 DatosPorcion("C", "RESERVA", Decimal("33.34"))]
    assert len(servicio.crear(m.u, DatosPlan("Tercios", porciones)).porciones) == 3


def test_crear_sin_nombre_rechazado(servicio, m):
    with pytest.raises(ErrorNegocio, match="nombre del plan es obligatorio"):
        servicio.crear(m.u, DatosPlan("  ", porciones_de("50_30_20")))


def test_nombre_repetido_entre_planes_activos(servicio, m):
    servicio.crear(m.u, seis_jarras())
    with pytest.raises(ErrorNegocio, match="Ya tiene un plan activo con ese nombre"):
        servicio.crear(m.u, seis_jarras("MIS 6 JARRAS"))


def test_crear_es_una_sola_transaccion(servicio, con_tx, m, monkeypatch):
    """Si falla una porción, tampoco queda el plan."""
    def falla(*args, **kwargs):
        raise RuntimeError("falla simulada en una porción")

    monkeypatch.setattr(PlanRepositorio, "insertar_porcion", falla)
    with pytest.raises(RuntimeError):
        servicio.crear(m.u, seis_jarras())
    n = con_tx.execute("SELECT count(*) AS n FROM plan_distribucion WHERE id_usuario = %s", (m.u,)).fetchone()["n"]
    assert n == 0


# =====================================================================
# 3. Editar
# =====================================================================

def test_editar_porcentajes_agregar_y_quitar(servicio, con_tx, m):
    plan = servicio.crear(m.u, DatosPlan("Base", porciones_de("50_30_20")))
    ids = {p.nombre: p.id_porcion for p in plan.porciones}

    # Necesidades 50 -> 60; Deseos 30 -> 20; se quita Ahorro (20) y se agregan Ahorro nuevo (15) e Inversión (5).
    nuevas = [DatosPorcion("Necesidades", "NECESIDAD", Decimal("60"), ids["Necesidades"]),
              DatosPorcion("Ocio", "OCIO", Decimal("20"), ids["Deseos"]),
              DatosPorcion("Ahorro", "RESERVA", Decimal("15")),
              DatosPorcion("Inversión", "RESERVA", Decimal("5"))]
    plan = servicio.editar(m.u, plan.plan.id_plan, DatosPlan("Base 2", nuevas))

    assert plan.plan.nombre == "Base 2"
    assert resumen(plan) == [("Necesidades", "NECESIDAD", Decimal("60.00")), ("Ocio", "OCIO", Decimal("20.00")),
                             ("Ahorro", "RESERVA", Decimal("15.00")), ("Inversión", "RESERVA", Decimal("5.00"))]
    # La porción "Ahorro" original no se borró: quedó inactiva (D-15).
    fila = con_tx.execute("SELECT activa FROM plan_porcion WHERE id_porcion = %s", (ids["Ahorro"],)).fetchone()
    assert fila["activa"] is False


def test_editar_no_cambia_la_naturaleza(servicio, m):
    plan = servicio.crear(m.u, DatosPlan("Base", porciones_de("70_20_10")))
    porciones = [DatosPorcion(p.nombre, "OCIO" if p.nombre == "Ahorro" else p.naturaleza, p.porcentaje, p.id_porcion)
                 for p in plan.porciones]
    with pytest.raises(ErrorNegocio, match="naturaleza de «Ahorro» no se puede cambiar"):
        servicio.editar(m.u, plan.plan.id_plan, DatosPlan("Base", porciones))


def test_editar_con_porcion_de_otro_plan_rechazado(servicio, m):
    otro = servicio.crear(m.u, DatosPlan("Otro", porciones_de("pagate_primero")))
    plan = servicio.crear(m.u, DatosPlan("Base", porciones_de("pagate_primero")))
    ajena = otro.porciones[0]
    with pytest.raises(ErrorNegocio, match="no pertenece a este plan"):
        servicio.editar(m.u, plan.plan.id_plan,
                        DatosPlan("Base", [DatosPorcion(ajena.nombre, ajena.naturaleza, Decimal("100"),
                                                        ajena.id_porcion)]))


def test_editar_valida_la_suma(servicio, m):
    plan = servicio.crear(m.u, DatosPlan("Base", porciones_de("50_30_20")))
    porciones = [DatosPorcion(p.nombre, p.naturaleza, Decimal("10"), p.id_porcion) for p in plan.porciones]
    with pytest.raises(ErrorNegocio, match="suman 30 %"):
        servicio.editar(m.u, plan.plan.id_plan, DatosPlan("Base", porciones))


# =====================================================================
# 4. Plan en uso, archivar y reactivar
# =====================================================================

def test_solo_un_plan_en_uso(servicio, m):
    a = servicio.crear(m.u, seis_jarras("A"))
    b = servicio.crear(m.u, seis_jarras("B"))
    assert servicio.usar(m.u, a.plan.id_plan).plan.en_uso
    assert servicio.usar(m.u, b.plan.id_plan).plan.en_uso
    en_uso = [p.plan.nombre for p in servicio.listar(m.u) if p.plan.en_uso]
    assert en_uso == ["B"]
    assert servicio.listar(m.u)[0].plan.nombre == "B"   # el plan en uso va primero


def test_usar_dos_veces_no_falla(servicio, m):
    a = servicio.crear(m.u, seis_jarras())
    servicio.usar(m.u, a.plan.id_plan)
    assert servicio.usar(m.u, a.plan.id_plan).plan.en_uso


def test_dejar_de_usar(servicio, m):
    a = servicio.crear(m.u, seis_jarras())
    with pytest.raises(ErrorNegocio, match="no está en uso"):
        servicio.dejar_de_usar(m.u, a.plan.id_plan)
    servicio.usar(m.u, a.plan.id_plan)
    assert not servicio.dejar_de_usar(m.u, a.plan.id_plan).plan.en_uso


def test_archivar_y_reactivar(servicio, m):
    a = servicio.crear(m.u, seis_jarras())
    servicio.usar(m.u, a.plan.id_plan)
    with pytest.raises(ErrorNegocio, match="está en uso"):
        servicio.archivar(m.u, a.plan.id_plan)
    servicio.dejar_de_usar(m.u, a.plan.id_plan)

    assert not servicio.archivar(m.u, a.plan.id_plan).plan.activo
    assert servicio.listar(m.u) == []
    assert len(servicio.listar(m.u, incluir_archivados=True)) == 1
    for accion in (servicio.usar, lambda u, i: servicio.editar(u, i, seis_jarras())):
        with pytest.raises(ErrorNegocio, match="archivado"):
            accion(m.u, a.plan.id_plan)
    with pytest.raises(ErrorNegocio, match="ya está archivado"):
        servicio.archivar(m.u, a.plan.id_plan)

    assert servicio.reactivar(m.u, a.plan.id_plan).plan.activo
    with pytest.raises(ErrorNegocio, match="ya está activo"):
        servicio.reactivar(m.u, a.plan.id_plan)


def test_reactivar_con_nombre_repetido(servicio, m):
    a = servicio.crear(m.u, seis_jarras())
    servicio.archivar(m.u, a.plan.id_plan)
    servicio.crear(m.u, seis_jarras())
    with pytest.raises(ErrorNegocio, match="Ya tiene un plan activo con ese nombre"):
        servicio.reactivar(m.u, a.plan.id_plan)


def test_otro_usuario_no_encuentra_el_plan(servicio, con_tx, m):
    """RN-06: el plan de otro usuario responde igual que uno que no existe."""
    plan = servicio.crear(m.u, seis_jarras())
    otro = Mundo(con_tx)
    for accion in (servicio.obtener, servicio.usar, servicio.archivar, servicio.dejar_de_usar):
        with pytest.raises(NoEncontrado):
            accion(otro.u, plan.plan.id_plan)
    with pytest.raises(NoEncontrado):
        servicio.editar(otro.u, plan.plan.id_plan, seis_jarras())


# =====================================================================
# 5. Lo que garantiza la base (migración 0003)
# =====================================================================

def test_bd_rechaza_dos_planes_en_uso(con_tx, m):
    for nombre in ("A", "B"):
        con_tx.execute("INSERT INTO plan_distribucion (id_usuario, nombre) VALUES (%s, %s)", (m.u, nombre))
    con_tx.execute("UPDATE plan_distribucion SET en_uso = true WHERE id_usuario = %s AND nombre = 'A'", (m.u,))
    with pytest.raises(errors.UniqueViolation):
        with con_tx.transaction():
            con_tx.execute("UPDATE plan_distribucion SET en_uso = true WHERE id_usuario = %s AND nombre = 'B'", (m.u,))


def test_bd_rechaza_plan_archivado_en_uso(con_tx, m):
    with pytest.raises(errors.CheckViolation):
        with con_tx.transaction():
            con_tx.execute("INSERT INTO plan_distribucion (id_usuario, nombre, en_uso, activo) "
                           "VALUES (%s, 'X', true, false)", (m.u,))


@pytest.mark.parametrize("naturaleza, porcentaje", [("NECESIDAD", "0"), ("NECESIDAD", "100.01"), ("GASTO", "10")])
def test_bd_rechaza_porciones_invalidas(con_tx, m, naturaleza, porcentaje):
    id_plan = con_tx.execute("INSERT INTO plan_distribucion (id_usuario, nombre) VALUES (%s, 'X') "
                             "RETURNING id_plan", (m.u,)).fetchone()["id_plan"]
    with pytest.raises(errors.CheckViolation):
        with con_tx.transaction():
            con_tx.execute("INSERT INTO plan_porcion (id_usuario, id_plan, nombre, naturaleza, porcentaje) "
                           "VALUES (%s, %s, 'P', %s, %s)", (m.u, id_plan, naturaleza, Decimal(porcentaje)))


def test_bd_rechaza_porcion_en_plan_de_otro_usuario(con_tx, m):
    """D-02: la porción y su plan son del mismo usuario."""
    otro = Mundo(con_tx)
    id_plan = con_tx.execute("INSERT INTO plan_distribucion (id_usuario, nombre) VALUES (%s, 'X') "
                             "RETURNING id_plan", (m.u,)).fetchone()["id_plan"]
    with pytest.raises(errors.ForeignKeyViolation):
        with con_tx.transaction():
            con_tx.execute("INSERT INTO plan_porcion (id_usuario, id_plan, nombre, naturaleza, porcentaje) "
                           "VALUES (%s, %s, 'P', 'OCIO', 100)", (otro.u, id_plan))


# =====================================================================
# 6. API /api/planes
# =====================================================================

@pytest.fixture
def api(cliente_api):
    correo = f"api.{uuid.uuid4().hex[:10]}@prueba.example"
    cliente_api.post("/api/registro", headers=ENCABEZADOS,
                     json={"nombre": "Ana", "correo": correo, "clave": "clave-segura-123"})
    return cliente_api


def test_api_flujo_completo(api):
    plantillas = api.get("/api/planes/plantillas").get_json()["plantillas"]
    assert [p["codigo"] for p in plantillas] == list(PLANTILLAS)
    jarras = plantillas[0]

    r = api.post("/api/planes", headers=ENCABEZADOS, json={"nombre": "Mis jarras", "porciones": jarras["porciones"]})
    assert r.status_code == 201
    plan = r.get_json()["plan"]
    assert (plan["en_uso"], plan["aviso"], len(plan["porciones"])) == (False, None, 6)
    assert plan["porciones"][0] == {"id_porcion": plan["porciones"][0]["id_porcion"], "nombre": "Necesidades",
                                    "naturaleza": "NECESIDAD", "porcentaje": "55.00",
                                    "id_bolsillo": None, "nombre_bolsillo": None}

    # Subir Necesidades a 60 y bajar Dar a 0 (se quita).
    # nombre_bolsillo solo se muestra: no se envía.
    editables = [{k: v for k, v in p.items() if k != "nombre_bolsillo"} for p in plan["porciones"]]
    porciones = [dict(p, porcentaje="60") if p["nombre"] == "Necesidades" else p
                 for p in editables if p["nombre"] != "Dar"]
    r = api.put(f"/api/planes/{plan['id_plan']}", headers=ENCABEZADOS,
                json={"nombre": "Mis jarras", "porciones": porciones})
    assert r.status_code == 200
    assert "60 %" in r.get_json()["plan"]["aviso"]
    assert len(r.get_json()["plan"]["porciones"]) == 5

    r = api.post(f"/api/planes/{plan['id_plan']}/usar", headers=ENCABEZADOS, json={})
    assert r.get_json()["plan"]["en_uso"] is True
    assert api.post(f"/api/planes/{plan['id_plan']}/dejar-de-usar", headers=ENCABEZADOS, json={}).status_code == 200
    assert api.post(f"/api/planes/{plan['id_plan']}/archivar", headers=ENCABEZADOS, json={}).status_code == 200
    assert api.get("/api/planes").get_json()["planes"] == []
    assert len(api.get("/api/planes?archivados=1").get_json()["planes"]) == 1
    assert api.post(f"/api/planes/{plan['id_plan']}/reactivar", headers=ENCABEZADOS, json={}).status_code == 200
    assert api.get(f"/api/planes/{plan['id_plan']}").get_json()["plan"]["activo"] is True


@pytest.mark.parametrize("cuerpo, mensaje", [
    ({"nombre": "X", "porciones": [{"nombre": "A", "naturaleza": "OCIO", "porcentaje": 100}]}, "no es texto"),
    ({"nombre": "X", "porciones": [{"nombre": "A", "naturaleza": "OCIO", "porcentaje": "100", "otro": 1}]},
     "Campos no permitidos: otro"),
    ({"nombre": "X", "porciones": "mal"}, "lista de objetos"),
    ({"nombre": "X", "porciones": [{"nombre": "A", "naturaleza": "OCIO", "porcentaje": "90"}]}, "suman 90 %"),
])
def test_api_valida_el_cuerpo(api, cuerpo, mensaje):
    r = api.post("/api/planes", headers=ENCABEZADOS, json=cuerpo)
    assert r.status_code == 400
    assert mensaje in r.get_json()["error"]


@pytest.mark.parametrize("metodo, ruta", [
    ("get", "/api/planes"), ("get", "/api/planes/plantillas"), ("post", "/api/planes"),
    ("put", "/api/planes/1"), ("post", "/api/planes/1/usar"),
])
def test_api_sin_sesion_responde_401(cliente_api, metodo, ruta):
    assert getattr(cliente_api, metodo)(ruta, headers=ENCABEZADOS, json={}).status_code == 401
