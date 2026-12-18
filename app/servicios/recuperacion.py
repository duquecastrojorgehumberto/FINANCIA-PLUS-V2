"""Recuperar la contraseña olvidada (D-42).

  1. pedir_enlace(correo): si el correo es de un usuario activo, crea un código
     secreto al azar, guarda solo su hash y le envía el enlace por correo.
  2. restablecer(token, clave): si el enlace sirve, cambia la contraseña y deja
     sin efecto todos sus enlaces.

Reglas de seguridad
  * pedir_enlace responde IGUAL exista o no el correo: así nadie averigua quién
    usa la aplicación.
  * El enlace sirve una vez y vence en 1 hora. En la base solo está su hash.
  * Máximo 3 enlaces por hora por usuario: evita llenarle el correo a alguien.
"""

import hashlib
import logging
import secrets

import psycopg
from werkzeug.security import generate_password_hash

from app.correo import EnviadorCorreo
from app.errores import ErrorNegocio
from app.repositorios.recuperaciones import RecuperacionRepositorio
from app.repositorios.sesiones_token import SesionTokenRepositorio
from app.repositorios.usuarios import UsuarioRepositorio
from app.servicios.autenticacion import AutenticacionServicio

MAXIMO_POR_HORA = 3
MENSAJE_ENLACE_INVALIDO = "El enlace no sirve: ya se usó o venció. Pida uno nuevo."

registro = logging.getLogger(__name__)


def hash_de(token: str) -> str:
    """SHA-256 en hexadecimal: lo que se guarda en la base en lugar del código."""
    return hashlib.sha256(token.encode()).hexdigest()


class RecuperacionServicio:
    def __init__(self, con: psycopg.Connection, enviador: EnviadorCorreo, url_publica: str):
        self.con = con
        self.enviador = enviador
        self.url_publica = url_publica
        self.usuarios = UsuarioRepositorio(con)
        self.recuperaciones = RecuperacionRepositorio(con)

    def pedir_enlace(self, correo: str) -> None:
        usuario = self.usuarios.obtener_por_correo(correo.strip().lower())
        # Los registros (logs) dicen qué pasó, para el administrador; la persona ve siempre lo mismo.
        # No se anota el correo, solo el número de usuario.
        if usuario is None or not usuario.activo:
            registro.info("Recuperación: el correo no es de un usuario activo; no se envió nada.")
            return   # misma respuesta que si existiera
        if self.recuperaciones.contar_ultima_hora(usuario.id_usuario) >= MAXIMO_POR_HORA:
            registro.info("Recuperación: el usuario %s ya pidió %s enlaces esta hora; no se envió.",
                          usuario.id_usuario, MAXIMO_POR_HORA)
            return   # ya pidió suficientes: tampoco se dice

        token = secrets.token_urlsafe(32)   # 43 caracteres al azar, imposibles de adivinar
        with self.con.transaction():
            self.recuperaciones.insertar(usuario.id_usuario, hash_de(token))

        enlace = f"{self.url_publica}/restablecer-clave?token={token}"
        texto = (f"Hola, {usuario.nombre}:\n\n"
                 "Alguien pidió cambiar la contraseña de su cuenta de FINANCIA+.\n"
                 "Si fue usted, abra este enlace y escriba una contraseña nueva:\n\n"
                 f"{enlace}\n\n"
                 "El enlace sirve una sola vez y vence en 1 hora.\n"
                 "Si no fue usted, ignore este correo: su contraseña no cambia.\n")
        try:
            self.enviador.enviar(usuario.correo, "FINANCIA+: cambie su contraseña", texto)
            registro.info("Recuperación: enlace enviado al usuario %s.", usuario.id_usuario)
        except Exception:   # noqa: BLE001 - un fallo del correo no debe decir si el correo existe
            registro.exception("No se pudo enviar el correo de recuperación a un usuario (id %s).",
                               usuario.id_usuario)

    def restablecer(self, token: str, clave_nueva: str) -> None:
        AutenticacionServicio._validar_clave(clave_nueva)   # la misma regla del registro
        with self.con.transaction():
            id_usuario = self.recuperaciones.obtener_vigente(hash_de(token))
            if id_usuario is None:
                raise ErrorNegocio(MENSAJE_ENLACE_INVALIDO)
            usuario = self.usuarios.obtener(id_usuario)
            if usuario is None or not usuario.activo:
                raise ErrorNegocio(MENSAJE_ENLACE_INVALIDO)
            self.usuarios.cambiar_clave_hash(id_usuario, generate_password_hash(clave_nueva))
            self.recuperaciones.usar_todos(id_usuario)
            # D-43: con la contraseña nueva, los teléfonos con sesión abierta deben entrar otra vez.
            SesionTokenRepositorio(self.con).revocar_todos(id_usuario)
