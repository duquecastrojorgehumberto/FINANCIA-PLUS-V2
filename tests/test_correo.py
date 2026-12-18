"""D-42: el envío de correos por la API de Brevo (sin conectarse de verdad a internet)."""

import json
import logging

import pytest

from app import correo
from app.correo import EnviadorCorreo


class RespuestaFalsa:
    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def read(self):
        return b'{"messageId": "x"}'


def test_envia_a_brevo_con_la_clave_y_el_remitente(monkeypatch):
    enviadas = []
    monkeypatch.setattr(correo.urllib.request, "urlopen",
                        lambda peticion, timeout: enviadas.append(peticion) or RespuestaFalsa())
    assert EnviadorCorreo("remitente@prueba.example", "clave-api").enviar(
        "ana@prueba.example", "Asunto", "Hola") is True

    peticion = enviadas[0]
    assert peticion.full_url == "https://api.brevo.com/v3/smtp/email"
    assert peticion.get_method() == "POST"
    assert peticion.get_header("Api-key") == "clave-api"
    cuerpo = json.loads(peticion.data)
    assert cuerpo["sender"]["email"] == "remitente@prueba.example"
    assert cuerpo["to"] == [{"email": "ana@prueba.example"}]
    assert cuerpo["subject"] == "Asunto" and cuerpo["textContent"] == "Hola"


def test_sin_configurar_escribe_en_la_consola_y_no_llama_a_internet(monkeypatch, caplog):
    def no_debe_llamarse(*args, **kwargs):
        raise AssertionError("no debía llamar a Brevo")
    monkeypatch.setattr(correo.urllib.request, "urlopen", no_debe_llamarse)
    with caplog.at_level(logging.WARNING):
        assert EnviadorCorreo("", "").enviar("ana@prueba.example", "Asunto", "enlace-123") is False
    assert "Correo SIN enviar" in caplog.text and "enlace-123" in caplog.text


def test_en_el_servidor_sin_configurar_no_escribe_el_enlace(monkeypatch, caplog):
    with caplog.at_level(logging.WARNING):
        EnviadorCorreo("", "", produccion=True).enviar("ana@prueba.example", "Asunto", "enlace-123")
    assert "BREVO_CLAVE_API" in caplog.text
    assert "enlace-123" not in caplog.text and "ana@prueba.example" not in caplog.text


def test_si_brevo_falla_lanza_error(monkeypatch):
    def falla(*args, **kwargs):
        raise OSError("sin red")
    monkeypatch.setattr(correo.urllib.request, "urlopen", falla)
    with pytest.raises(OSError):
        EnviadorCorreo("r@prueba.example", "clave").enviar("a@prueba.example", "A", "B")
