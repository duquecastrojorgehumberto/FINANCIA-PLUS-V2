"""Envío de correos (D-42): por ahora solo el enlace para recuperar la contraseña.

Usa Gmail por SMTP, con la biblioteca smtplib que ya trae Python. Necesita:
  * CORREO_USUARIO:   la cuenta de Gmail que envía.
  * CORREO_CLAVE_APP: una «contraseña de aplicación» de esa cuenta (Google la da
    en Seguridad → Verificación en dos pasos → Contraseñas de aplicaciones).
    No es la contraseña normal de Gmail.

Si faltan (en su computador), el correo NO se envía: se escribe en la consola de
Flask, y desde ahí se copia el enlace para probar.
"""

import logging
import smtplib
from email.message import EmailMessage

registro = logging.getLogger(__name__)


class EnviadorCorreo:
    def __init__(self, usuario: str, clave: str):
        self.usuario = usuario
        self._clave = clave   # con _ : no se muestra fuera de esta clase

    def configurado(self) -> bool:
        return bool(self.usuario and self._clave)

    def enviar(self, destino: str, asunto: str, texto: str) -> None:
        if not self.configurado():
            registro.warning("Correo SIN enviar (falta CORREO_USUARIO o CORREO_CLAVE_APP).\n"
                             "Para: %s\nAsunto: %s\n%s", destino, asunto, texto)
            return
        mensaje = EmailMessage()
        mensaje["From"] = f"FINANCIA+ <{self.usuario}>"
        mensaje["To"] = destino
        mensaje["Subject"] = asunto
        mensaje.set_content(texto)
        # Puerto 465: la conexión va cifrada desde el principio (SSL).
        with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=15) as servidor:
            servidor.login(self.usuario, self._clave)
            servidor.send_message(mensaje)
