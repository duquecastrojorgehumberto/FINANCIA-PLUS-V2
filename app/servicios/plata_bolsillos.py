"""Sumar o restar dinero en un bolsillo (v2: D-25, D-26, D-28 y D-29).

La usan el reparto de los ingresos, «Agregar dinero», los traslados, el cierre
del mes (Gustos y aportes mensuales). Así todos siguen las mismas reglas:

  * Cada cambio es un registro nuevo en el historial (RN-44).
  * Un bolsillo archivado no recibe plata.
  * Si al restar falta dinero, el bolsillo queda en 0 y se devuelve un aviso
    (D-25); nunca queda negativo (RN-43).
  * D-29: si el bolsillo tiene subbolsillos con porcentaje, lo que llega (o
    sale) se reparte entre ellos, en pesos enteros, y lo que sobra va al de
    mayor porcentaje. Sin porcentajes, se queda en el bolsillo mismo.

No abre transacciones: se usa dentro de la transacción de quien la llama.
"""

from decimal import Decimal

import psycopg

from app.entidades.bolsillo import Bolsillo
from app.errores import ErrorNegocio
from app.repositorios.bolsillos import BolsilloRepositorio
from app.servicios.montos import calcular_montos, texto_pesos

CERO = Decimal("0")


class PlataBolsillos:
    def __init__(self, con: psycopg.Connection):
        self.bolsillos = BolsilloRepositorio(con)

    def mover(self, id_usuario: int, id_bolsillo: int, diferencia: Decimal) -> list[str]:
        """Suma (diferencia > 0) o resta (< 0). Devuelve los avisos para el usuario."""
        bolsillo = self.bolsillos.obtener_para_actualizar(id_usuario, id_bolsillo)   # FOR UPDATE
        if diferencia > 0 and not bolsillo.activo:
            raise ErrorNegocio(f"El bolsillo «{bolsillo.nombre}» está archivado: no puede recibir dinero. "
                               "Reactívelo o elija otro.")
        hijos = self.subbolsillos_con_porcentaje(id_usuario, id_bolsillo)
        if not hijos:
            aviso = self._mover_uno(id_usuario, bolsillo, diferencia)
            return [aviso] if aviso else []
        signo = 1 if diferencia > 0 else -1
        partes = calcular_montos(abs(diferencia), [h.porcentaje for h in hijos])
        avisos = []
        for hijo, parte in zip(hijos, partes):
            self.bolsillos.obtener_para_actualizar(id_usuario, hijo.id_bolsillo)
            aviso = self._mover_uno(id_usuario, hijo, signo * parte)
            if aviso:
                avisos.append(aviso)
        return avisos

    def valor(self, id_usuario: int, id_bolsillo: int) -> Decimal:
        """El valor propio del bolsillo (sin sus subbolsillos)."""
        return self.bolsillos.obtener_con_valor(id_usuario, id_bolsillo).valor_actual

    def subbolsillos_con_porcentaje(self, id_usuario: int, id_padre: int) -> list[Bolsillo]:
        """Los hijos activos con porcentaje, del mayor al menor (el mayor recibe lo que sobra)."""
        hijos = [b.bolsillo for b in self.bolsillos.listar_con_valor(id_usuario, incluir_archivados=False)
                 if b.bolsillo.id_padre == id_padre and b.bolsillo.porcentaje is not None]
        return sorted(hijos, key=lambda h: (-h.porcentaje, h.id_bolsillo))

    def _mover_uno(self, id_usuario: int, bolsillo: Bolsillo, diferencia: Decimal) -> str | None:
        if diferencia == 0:
            return None
        actual = self.valor(id_usuario, bolsillo.id_bolsillo)
        nuevo = actual + diferencia
        aviso = None
        if nuevo < 0:
            aviso = (f"El bolsillo «{bolsillo.nombre}» no tenía suficiente para devolver lo repartido: "
                     f"quedó en $ 0 (faltaron {texto_pesos(-nuevo)}).")
            nuevo = CERO
        if nuevo != actual:
            self.bolsillos.insertar_valor(id_usuario, bolsillo.id_bolsillo, nuevo)
        return aviso
