"""Rutas para recuperar la contraseña olvidada (D-42). No piden sesión.

    POST /api/clave/olvido       {correo}        -> 200 {mensaje}   siempre el mismo mensaje
    POST /api/clave/restablecer  {token, clave}  -> 200 {mensaje}   400 si el enlace no sirve
"""

from flask import Blueprint, current_app, jsonify

from app.bd import obtener_conexion
from app.rutas.entrada import leer_textos
from app.servicios.recuperacion import RecuperacionServicio

recuperacion_bp = Blueprint("recuperacion", __name__, url_prefix="/api/clave")


def _servicio() -> RecuperacionServicio:
    return RecuperacionServicio(obtener_conexion(), current_app.extensions["financia_correo"],
                                current_app.config["URL_PUBLICA"])


@recuperacion_bp.post("/olvido")
def olvido():
    datos = leer_textos("correo")
    _servicio().pedir_enlace(datos["correo"])
    return jsonify(mensaje="Si ese correo está registrado, le llegará un enlace para cambiar la contraseña. "
                           "Revise también la carpeta de spam.")


@recuperacion_bp.post("/restablecer")
def restablecer():
    datos = leer_textos("token", "clave")
    _servicio().restablecer(datos["token"], datos["clave"])
    return jsonify(mensaje="Listo: su contraseña cambió. Ya puede iniciar sesión con la nueva.")
