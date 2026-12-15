"""La interfaz React compilada (frontend/dist), servida por Flask en el servidor.

En su computador la interfaz la sirve Vite (puerto 5173) y reenvía /api a Flask.
En el servidor (Render) no hay Vite: se compila la interfaz una vez
(npm run build) y Flask entrega esos archivos. Así la interfaz y la API siguen
en el MISMO origen, y la cookie de sesión funciona igual que en su computador.

    /assets/app-1a2b.js   un archivo que existe en dist: se entrega tal cual
    /movimientos          una pantalla de React: se entrega index.html y React
                          decide qué mostrar (react-router)
    /api/...              nunca llega aquí si la ruta existe; si no existe, 404 en JSON
"""

import pathlib

from flask import Blueprint, abort, send_from_directory

CARPETA_INTERFAZ = pathlib.Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"

interfaz_bp = Blueprint("interfaz", __name__)


@interfaz_bp.get("/")
@interfaz_bp.get("/<path:ruta>")
def interfaz(ruta: str = ""):
    if ruta.startswith("api/"):
        abort(404)   # una ruta de la API que no existe no debe devolver la página
    if not (CARPETA_INTERFAZ / "index.html").exists():
        abort(404)   # en su computador no hay dist: la interfaz está en http://localhost:5173
    if ruta and (CARPETA_INTERFAZ / ruta).is_file():
        return send_from_directory(CARPETA_INTERFAZ, ruta)
    return send_from_directory(CARPETA_INTERFAZ, "index.html")
