"""D-43: iniciar sesión con token para la app de Android (migración 0017)."""

import re
import uuid

import pytest

from app.sesion import hash_de
from app.servicios.recuperacion import RecuperacionServicio

CLAVE = "clave-segura-123"
APP = {"X-Requested-With": "financia", "X-Cliente": "app"}
WEB = {"X-Requested-With": "financia"}


def _bearer(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def correo():
    return f"app-{uuid.uuid4().hex[:8]}@prueba.example"


@pytest.fixture
def token(cliente_api, correo):
    """Se registra como la app y devuelve el token."""
    r = cliente_api.post("/api/registro", json={"nombre": "Ana", "correo": correo, "clave": CLAVE}, headers=APP)
    assert r.status_code == 201
    return r.get_json()["token"]


def test_la_app_recibe_token_y_no_cookie(cliente_api, correo):
    r = cliente_api.post("/api/registro", json={"nombre": "Ana", "correo": correo, "clave": CLAVE}, headers=APP)
    datos = r.get_json()
    assert len(datos["token"]) >= 40 and datos["usuario"]["correo"] == correo
    assert "Set-Cookie" not in r.headers


def test_la_web_recibe_cookie_y_no_token(cliente_api, correo):
    r = cliente_api.post("/api/registro", json={"nombre": "Ana", "correo": correo, "clave": CLAVE}, headers=WEB)
    assert "token" not in r.get_json() and "Set-Cookie" in r.headers


def test_con_el_token_se_usa_la_api(cliente_api, token, correo):
    cliente_api.delete_cookie("session")
    assert cliente_api.get("/api/sesion", headers=_bearer(token)).get_json()["usuario"]["correo"] == correo
    assert cliente_api.get("/api/cuentas", headers=_bearer(token)).status_code == 200


def test_iniciar_sesion_como_app_da_otro_token(cliente_api, token, correo):
    r = cliente_api.post("/api/sesion", json={"correo": correo, "clave": CLAVE}, headers=APP)
    otro = r.get_json()["token"]
    assert otro != token
    assert cliente_api.get("/api/sesion", headers=_bearer(otro)).status_code == 200


def test_sin_token_o_con_token_inventado_da_401(cliente_api):
    assert cliente_api.get("/api/sesion").status_code == 401
    assert cliente_api.get("/api/sesion", headers=_bearer("inventado")).status_code == 401
    assert cliente_api.get("/api/sesion", headers={"Authorization": "Basic abc"}).status_code == 401


def test_en_la_base_solo_esta_el_hash(con_tx, token):
    guardado = con_tx.execute("SELECT token_hash FROM sesion_token ORDER BY id_token DESC LIMIT 1"
                              ).fetchone()["token_hash"]
    assert guardado == hash_de(token) and token not in guardado


def test_cerrar_sesion_revoca_el_token(cliente_api, token):
    assert cliente_api.delete("/api/sesion", json={}, headers={**WEB, **_bearer(token)}).status_code == 200
    assert cliente_api.get("/api/sesion", headers=_bearer(token)).status_code == 401


def test_token_vencido_no_sirve(cliente_api, con_tx, token):
    con_tx.execute("UPDATE sesion_token SET creado_en = now() - interval '91 days', "
                   "vence_en = now() - interval '1 day' WHERE token_hash = %s", (hash_de(token),))
    assert cliente_api.get("/api/sesion", headers=_bearer(token)).status_code == 401


def test_usuario_desactivado_no_entra_con_token(cliente_api, con_tx, token, correo):
    con_tx.execute("UPDATE usuario SET activo = false WHERE correo = %s", (correo,))
    assert cliente_api.get("/api/sesion", headers=_bearer(token)).status_code == 401


def test_cambiar_la_clave_con_el_enlace_cierra_las_sesiones_de_la_app(cliente_api, con_tx, token, correo):
    class Cartero:
        def enviar(self, destino, asunto, texto):
            self.texto = texto
    cartero = Cartero()
    servicio = RecuperacionServicio(con_tx, cartero, "https://ejemplo")
    servicio.pedir_enlace(correo)
    servicio.restablecer(re.search(r"token=([\w-]+)", cartero.texto).group(1), "otra-clave-456")
    assert cliente_api.get("/api/sesion", headers=_bearer(token)).status_code == 401


def test_borrar_la_cuenta_desde_la_app_borra_sus_tokens(cliente_api, con_tx, token, correo):
    cliente_api.delete_cookie("session")
    r = cliente_api.post("/api/cuenta/borrar", json={"clave": CLAVE}, headers={**WEB, **_bearer(token)})
    assert r.status_code == 200
    assert con_tx.execute("SELECT count(*) AS n FROM sesion_token WHERE token_hash = %s",
                          (hash_de(token),)).fetchone()["n"] == 0


def test_cors_solo_para_el_origen_de_la_app(cliente_api):
    permitido = cliente_api.options("/api/sesion", headers={
        "Origin": "https://localhost", "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "content-type, authorization"})
    assert permitido.headers["Access-Control-Allow-Origin"] == "https://localhost"
    assert "Authorization" in permitido.headers["Access-Control-Allow-Headers"]
    assert "Access-Control-Allow-Credentials" not in permitido.headers   # sin cookies entre orígenes

    otro = cliente_api.get("/api/salud", headers={"Origin": "https://sitio-malo.example"})
    assert "Access-Control-Allow-Origin" not in otro.headers
