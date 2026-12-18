"""CORS para la app de Android (v2, D-43).

Qué es: el navegador no deja que una página llame a una API de OTRO origen
(otro dominio o puerto) a menos que la API lo permita con unos encabezados.
Eso se llama CORS.

La web no lo necesita: la interfaz y la API están en el mismo origen. La app
de Android sí: dentro del teléfono la interfaz vive en https://localhost y la
API en https://financia-plus-v2.onrender.com.

Solo se permiten los orígenes de ORIGENES_APP, y SIN cookies
(no se envía Access-Control-Allow-Credentials): la app usa el token. Así otro
sitio no puede aprovechar la cookie de alguien, y la protección CSRF sigue igual.
"""

from flask import Flask, request

ENCABEZADOS_PERMITIDOS = "Content-Type, X-Requested-With, Authorization, X-Cliente"
METODOS_PERMITIDOS = "GET, POST, PUT, DELETE, OPTIONS"


def registrar_cors(app: Flask, origenes: tuple[str, ...]) -> None:
    def agregar_encabezados(respuesta):
        origen = request.headers.get("Origin")
        if origen in origenes:
            respuesta.headers["Access-Control-Allow-Origin"] = origen
            respuesta.headers["Access-Control-Allow-Headers"] = ENCABEZADOS_PERMITIDOS
            respuesta.headers["Access-Control-Allow-Methods"] = METODOS_PERMITIDOS
            respuesta.headers["Access-Control-Max-Age"] = "3600"   # el teléfono recuerda el permiso 1 hora
            respuesta.headers["Vary"] = "Origin"
        return respuesta

    app.after_request(agregar_encabezados)
