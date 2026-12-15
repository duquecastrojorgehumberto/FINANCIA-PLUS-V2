"""La interfaz React compilada, servida por Flask en el servidor (app/rutas/interfaz.py)."""

import pytest

from app import create_app
from app.config import Config
from app.rutas import interfaz


@pytest.fixture
def dist(tmp_path, monkeypatch):
    """Una carpeta dist de mentira con index.html y un archivo de assets."""
    (tmp_path / "assets").mkdir()
    (tmp_path / "index.html").write_text("<div id=raiz>FINANCIA+</div>", encoding="utf-8")
    (tmp_path / "assets" / "app.js").write_text("console.log(1)", encoding="utf-8")
    monkeypatch.setattr(interfaz, "CARPETA_INTERFAZ", tmp_path)
    return tmp_path


def test_entrega_index_en_la_raiz_y_en_las_pantallas(cliente_api, dist):
    for ruta in ("/", "/movimientos", "/categorias"):
        r = cliente_api.get(ruta)
        assert r.status_code == 200 and b"FINANCIA+" in r.data, ruta


def test_entrega_los_archivos_que_existen(cliente_api, dist):
    r = cliente_api.get("/assets/app.js")
    assert r.status_code == 200 and r.data == b"console.log(1)"


def test_una_ruta_de_api_que_no_existe_no_devuelve_la_pagina(cliente_api, dist):
    r = cliente_api.get("/api/no-existe")
    assert r.status_code == 404 and b"FINANCIA+" not in r.data


def test_la_api_sigue_respondiendo(cliente_api, dist):
    assert cliente_api.get("/api/salud").get_json() == {"bd": "ok"}


def test_sin_dist_la_raiz_da_404(cliente_api, tmp_path, monkeypatch):
    monkeypatch.setattr(interfaz, "CARPETA_INTERFAZ", tmp_path / "no-existe")
    assert cliente_api.get("/").status_code == 404


def test_en_produccion_la_cookie_solo_viaja_por_https():
    normal = create_app(Config(secret_key="x", database_url="no-se-usa"), bd=object())
    servidor = create_app(Config(secret_key="x", database_url="no-se-usa", produccion=True), bd=object())
    assert normal.config["SESSION_COOKIE_SECURE"] is False
    assert servidor.config["SESSION_COOKIE_SECURE"] is True
