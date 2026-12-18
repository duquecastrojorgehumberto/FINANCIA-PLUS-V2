"""D-42: recuperar la contraseña con un enlace de un solo uso que vence en 1 hora (migración 0016)."""

import re
import uuid

import pytest

from app.errores import ErrorNegocio, NoAutenticado
from app.servicios.autenticacion import AutenticacionServicio
from app.servicios.recuperacion import RecuperacionServicio, hash_de

CLAVE = "clave-segura-123"
NUEVA = "otra-clave-456"
URL = "https://ejemplo.onrender.com"


class CarteroDePrueba:
    """Guarda los correos en una lista en vez de enviarlos."""

    def __init__(self):
        self.enviados: list[tuple[str, str, str]] = []

    def enviar(self, destino, asunto, texto):
        self.enviados.append((destino, asunto, texto))
        return True

    def token(self) -> str:
        return re.search(r"token=([\w-]+)", self.enviados[-1][2]).group(1)


@pytest.fixture
def cartero():
    return CarteroDePrueba()


@pytest.fixture
def servicio(con_tx, cartero):
    return RecuperacionServicio(con_tx, cartero, URL)


@pytest.fixture
def correo(con_tx):
    correo = f"olvido-{uuid.uuid4().hex[:8]}@prueba.example"
    AutenticacionServicio(con_tx).registrar("Ana", correo, CLAVE)
    return correo


def test_envia_el_enlace_y_guarda_solo_el_hash(con_tx, servicio, cartero, correo):
    servicio.pedir_enlace(f"  {correo.upper()} ")   # mismo correo, escrito distinto
    destino, asunto, texto = cartero.enviados[0]
    assert destino == correo and "contraseña" in asunto
    assert f"{URL}/restablecer-clave?token=" in texto
    guardado = con_tx.execute("SELECT token_hash FROM recuperacion_clave ORDER BY id_recuperacion DESC LIMIT 1"
                              ).fetchone()["token_hash"]
    assert guardado == hash_de(cartero.token()) and cartero.token() not in guardado


def test_correo_que_no_existe_no_envia_ni_avisa(servicio, cartero):
    servicio.pedir_enlace("nadie-registrado@prueba.example")   # no lanza error
    assert cartero.enviados == []


def test_restablecer_cambia_la_clave_y_el_enlace_no_sirve_dos_veces(con_tx, servicio, cartero, correo):
    servicio.pedir_enlace(correo)
    servicio.restablecer(cartero.token(), NUEVA)
    auth = AutenticacionServicio(con_tx)
    assert auth.iniciar_sesion(correo, NUEVA).correo == correo
    with pytest.raises(NoAutenticado):
        auth.iniciar_sesion(correo, CLAVE)
    with pytest.raises(ErrorNegocio, match="ya se usó o venció"):
        servicio.restablecer(cartero.token(), "tercera-clave-789")


def test_enlace_vencido_no_sirve(con_tx, servicio, cartero, correo):
    servicio.pedir_enlace(correo)
    con_tx.execute("UPDATE recuperacion_clave SET creado_en = now() - interval '2 hours', "
                   "vence_en = now() - interval '1 hour' WHERE token_hash = %s", (hash_de(cartero.token()),))
    with pytest.raises(ErrorNegocio, match="ya se usó o venció"):
        servicio.restablecer(cartero.token(), NUEVA)


def test_enlace_inventado_no_sirve(servicio):
    with pytest.raises(ErrorNegocio, match="ya se usó o venció"):
        servicio.restablecer("un-codigo-inventado", NUEVA)


def test_clave_corta_no_gasta_el_enlace(servicio, cartero, correo):
    servicio.pedir_enlace(correo)
    with pytest.raises(ErrorNegocio, match="al menos 8"):
        servicio.restablecer(cartero.token(), "corta")
    servicio.restablecer(cartero.token(), NUEVA)   # sigue sirviendo


def test_al_cambiar_la_clave_los_otros_enlaces_dejan_de_servir(servicio, cartero, correo):
    servicio.pedir_enlace(correo)
    primero = cartero.token()
    servicio.pedir_enlace(correo)
    servicio.restablecer(cartero.token(), NUEVA)
    with pytest.raises(ErrorNegocio):
        servicio.restablecer(primero, "tercera-clave-789")


def test_maximo_tres_enlaces_por_hora(servicio, cartero, correo):
    for _ in range(5):
        servicio.pedir_enlace(correo)
    assert len(cartero.enviados) == 3


def test_si_falla_el_correo_no_se_revela(servicio, correo):
    class CarteroRoto:
        def enviar(self, *args):
            raise OSError("sin conexión")
    servicio.enviador = CarteroRoto()
    servicio.pedir_enlace(correo)   # no lanza error


def test_borrar_la_cuenta_borra_sus_enlaces(con_tx, servicio, cartero, correo):
    servicio.pedir_enlace(correo)
    u = AutenticacionServicio(con_tx).iniciar_sesion(correo, CLAVE).id_usuario
    AutenticacionServicio(con_tx).borrar_cuenta(u, CLAVE)
    assert con_tx.execute("SELECT count(*) AS n FROM recuperacion_clave WHERE id_usuario = %s",
                          (u,)).fetchone()["n"] == 0


def test_api_mismo_mensaje_exista_o_no_y_restablecer(cliente_api, correo, cartero):
    cliente_api.application.extensions["financia_correo"] = cartero
    h = {"X-Requested-With": "financia"}
    existe = cliente_api.post("/api/clave/olvido", json={"correo": correo}, headers=h)
    no_existe = cliente_api.post("/api/clave/olvido", json={"correo": "nadie@prueba.example"}, headers=h)
    assert existe.status_code == no_existe.status_code == 200
    assert existe.get_json() == no_existe.get_json()

    mal = cliente_api.post("/api/clave/restablecer", json={"token": "inventado", "clave": NUEVA}, headers=h)
    assert mal.status_code == 400
    bien = cliente_api.post("/api/clave/restablecer", json={"token": cartero.token(), "clave": NUEVA}, headers=h)
    assert bien.status_code == 200
    entrar = cliente_api.post("/api/sesion", json={"correo": correo, "clave": NUEVA}, headers=h)
    assert entrar.status_code == 200
