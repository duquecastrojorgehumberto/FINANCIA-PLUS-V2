"""Envío de correos (D-42): por ahora solo el enlace para recuperar la contraseña.

Usa la API web de Brevo (https://api.brevo.com), gratis hasta 300 correos al día.
¿Por qué no Gmail por SMTP? El plan gratis de Render bloquea los puertos de SMTP
(25, 465 y 587). La API de Brevo va por HTTPS (puerto 443), que no está bloqueado.
Se usa urllib, que ya trae Python: no hay dependencias nuevas.

Necesita:
  * CORREO_USUARIO:   el correo que aparece como remitente. Debe estar confirmado
                      en Brevo (Senders).
  * BREVO_CLAVE_API:  la clave de la API de Brevo (SMTP & API → API Keys).

Si faltan, el correo NO se envía. En su computador se escribe en la consola de
Flask, y desde ahí se copia el enlace para probar. En el servidor (PRODUCCION=1)
solo se anota que faltan: el enlace no debe quedar escrito en los Logs.
"""

import json
import logging
import urllib.request

registro = logging.getLogger(__name__)

URL_BREVO = "https://api.brevo.com/v3/smtp/email"


class EnviadorCorreo:
    def __init__(self, remitente: str, clave_api: str, produccion: bool = False):
        self.remitente = remitente
        self._clave_api = clave_api   # con _ : no se muestra fuera de esta clase
        self.produccion = produccion

    def configurado(self) -> bool:
        return bool(self.remitente and self._clave_api)

    def enviar(self, destino: str, asunto: str, texto: str) -> bool:
        """Devuelve True si el correo salió; False si faltan las variables y no se envió."""
        if not self.configurado():
            if self.produccion:
                registro.error("Correo SIN enviar: falta la variable CORREO_USUARIO o BREVO_CLAVE_API.")
            else:
                registro.warning("Correo SIN enviar (falta CORREO_USUARIO o BREVO_CLAVE_API).\n"
                                 "Para: %s\nAsunto: %s\n%s", destino, asunto, texto)
            return False
        cuerpo = {
            "sender": {"name": "FINANCIA+", "email": self.remitente},
            "to": [{"email": destino}],
            "subject": asunto,
            "textContent": texto,
        }
        peticion = urllib.request.Request(
            URL_BREVO,
            data=json.dumps(cuerpo).encode(),
            headers={"api-key": self._clave_api, "Content-Type": "application/json",
                     "Accept": "application/json"},
            method="POST",
        )
        # Si Brevo responde un error (clave mala, remitente sin confirmar...), urlopen
        # lanza una excepción y el servicio la anota en los Logs.
        with urllib.request.urlopen(peticion, timeout=15) as respuesta:
            respuesta.read()
        return True
