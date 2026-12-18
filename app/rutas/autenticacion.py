"""Rutas de autenticación (RF-01).

    POST   /api/registro   {nombre, correo, clave}  -> 201 {usuario}   y deja la sesión iniciada
    POST   /api/sesion     {correo, clave}          -> 200 {usuario}   inicia sesión
    GET    /api/sesion                               -> 200 {usuario}   quién tiene la sesión (401 si nadie)
    DELETE /api/sesion                               -> 200 {mensaje}   cierra sesión (y revoca el token, si viene)

v2 (D-43): si la petición trae «X-Cliente: app» (la app de Android), registro e
inicio de sesión NO crean la cookie: responden además {token}, que la app envía
después en «Authorization: Bearer <token>» (ver app/sesion.py).
    POST   /api/cuenta/borrar {clave}                -> 200 {mensaje}   borra la cuenta y todos sus datos (D-41)

Como toda petición que modifica datos, POST y DELETE deben enviarse en JSON y
con el encabezado X-Requested-With: financia (app/csrf.py). DELETE puede
llevar un cuerpo vacío: {}.

Cada ruta: lee y valida la forma de los datos, llama a UN método del servicio
y responde JSON. No hay SQL ni reglas de negocio aquí.
"""

from flask import Blueprint, jsonify

from app import sesion
from app.bd import obtener_conexion
from app.entidades.usuario import Usuario
from app.errores import NoAutenticado
from app.rutas.entrada import leer_textos
from app.servicios.autenticacion import AutenticacionServicio

autenticacion_bp = Blueprint("autenticacion", __name__, url_prefix="/api")


@autenticacion_bp.post("/registro")
def registrar():
    datos = leer_textos("nombre", "correo", "clave")
    usuario = AutenticacionServicio(obtener_conexion()).registrar(
        datos["nombre"], datos["correo"], datos["clave"])
    return _responder_con_sesion(usuario), 201


@autenticacion_bp.post("/sesion")
def iniciar_sesion():
    datos = leer_textos("correo", "clave")
    usuario = AutenticacionServicio(obtener_conexion()).iniciar_sesion(datos["correo"], datos["clave"])
    return _responder_con_sesion(usuario)


def _responder_con_sesion(usuario: Usuario):
    """La web recibe la cookie; la app de Android (D-43), un token en la respuesta."""
    if sesion.es_la_app():
        return jsonify(usuario=usuario.datos_publicos(), token=sesion.crear_token(usuario))
    sesion.iniciar(usuario)
    return jsonify(usuario=usuario.datos_publicos())


@autenticacion_bp.get("/sesion")
@sesion.requiere_sesion
def ver_sesion(id_usuario):
    try:
        usuario = AutenticacionServicio(obtener_conexion()).obtener_usuario_activo(id_usuario)
    except NoAutenticado:
        sesion.cerrar()   # la cookie apunta a un usuario que ya no puede entrar
        raise
    return jsonify(usuario=usuario.datos_publicos())


@autenticacion_bp.post("/cuenta/borrar")
@sesion.requiere_sesion
def borrar_cuenta(id_usuario):
    """D-41: el id sale de la sesión; la contraseña se pide otra vez. Después se cierra la sesión."""
    datos = leer_textos("clave")
    AutenticacionServicio(obtener_conexion()).borrar_cuenta(id_usuario, datos["clave"])
    sesion.cerrar()
    return jsonify(mensaje="Su cuenta y todos sus datos se borraron.")


@autenticacion_bp.delete("/sesion")
def cerrar_sesion():
    sesion.cerrar()
    return jsonify(mensaje="Sesión cerrada.")
