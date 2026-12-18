"""Sesión del usuario y el decorador @requiere_sesion.

Hay dos formas de tener sesión:

1. La WEB usa la cookie firmada de Flask (ARQUITECTURA.md, sección 6). Lo único
   que se guarda en ella es id_usuario. Como está firmada con SECRET_KEY, el
   navegador puede leerla pero no cambiarla sin que el servidor lo note.

2. La APP de Android (v2, D-43) usa un TOKEN: un código al azar que recibe al
   iniciar sesión y envía en cada petición, en el encabezado
       Authorization: Bearer <token>
   En la base solo se guarda su hash (tabla sesion_token). Sirve 90 días.
   ¿Por qué no la cookie? La app llama a la API desde otro origen
   (https://localhost dentro del teléfono), y ahí las cookies no son confiables.

RN-05: el id_usuario de toda operación sale de aquí, nunca del JSON ni de la URL.
"""

import functools
import hashlib
import secrets

from flask import request, session

from app.bd import obtener_conexion
from app.entidades.usuario import Usuario
from app.errores import NoAutenticado
from app.repositorios.sesiones_token import SesionTokenRepositorio

# La app de Android envía este encabezado al iniciar sesión o registrarse para
# recibir un token en vez de la cookie.
ENCABEZADO_CLIENTE = "X-Cliente"
CLIENTE_APP = "app"


def iniciar(usuario: Usuario) -> None:
    """Guarda al usuario en la sesión. Antes borra lo que hubiera de una sesión anterior."""
    session.clear()
    session["id_usuario"] = usuario.id_usuario


def cerrar() -> None:
    """Cierra la sesión de la cookie y, si la petición trae un token, lo revoca."""
    session.clear()
    token = token_de_la_peticion()
    if token is not None:
        SesionTokenRepositorio(obtener_conexion()).revocar(hash_de(token))


def es_la_app() -> bool:
    return request.headers.get(ENCABEZADO_CLIENTE) == CLIENTE_APP


def hash_de(token: str) -> str:
    """SHA-256 en hexadecimal: lo que se guarda en la base en lugar del token."""
    return hashlib.sha256(token.encode()).hexdigest()


def crear_token(usuario: Usuario) -> str:
    """D-43: una sesión nueva para la app. Devuelve el token; en la base queda solo su hash."""
    token = secrets.token_urlsafe(32)   # 43 caracteres al azar, imposibles de adivinar
    SesionTokenRepositorio(obtener_conexion()).insertar(usuario.id_usuario, hash_de(token))
    return token


def token_de_la_peticion() -> str | None:
    """El token del encabezado «Authorization: Bearer <token>», o None si no viene."""
    tipo, _, token = request.headers.get("Authorization", "").partition(" ")
    if tipo.lower() != "bearer" or not token.strip():
        return None
    return token.strip()


def usuario_de_la_peticion() -> int | None:
    """El id_usuario de la cookie o, si no hay cookie, el del token. None si no hay sesión."""
    id_usuario = session.get("id_usuario")
    if id_usuario is not None:
        return id_usuario
    token = token_de_la_peticion()
    if token is None:
        return None
    return SesionTokenRepositorio(obtener_conexion()).obtener_usuario(hash_de(token))


def requiere_sesion(vista):
    """Decorador: la ruta solo se ejecuta si hay sesión, y recibe el id_usuario.

    Uso:
        @cuentas_bp.get("/cuentas")
        @requiere_sesion
        def listar(id_usuario):
            ...

    Un decorador es una función que "envuelve" a otra: hace algo antes (aquí,
    revisar la sesión) y luego llama a la original. Si no hay sesión, lanza
    NoAutenticado y la respuesta es 401 en JSON.
    """

    @functools.wraps(vista)   # conserva el nombre de la función original (Flask lo necesita)
    def envoltura(*args, **kwargs):
        id_usuario = usuario_de_la_peticion()
        if id_usuario is None:
            raise NoAutenticado()
        return vista(*args, id_usuario=id_usuario, **kwargs)

    return envoltura
