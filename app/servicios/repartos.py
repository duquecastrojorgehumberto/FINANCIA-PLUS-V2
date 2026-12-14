"""Reparto automático del ingreso (v2, etapa 2: decisiones D-24 y D-25).

Cuando entra un ingreso en una categoría marcada «repartir», se divide con el
plan en uso. Cada porción queda anotada en la tabla reparto; las de RESERVA
además se suman a su bolsillo (un registro nuevo en bolsillo_valor).

Una sola regla, que se aplica cada vez que el ingreso cambia:

    ¿debe contar?  =  el ingreso está VIGENTE  y  su categoría se reparte

  * Si debe contar, cada porción recibe su parte del monto ACTUAL.
  * Si no, su parte vuelve a 0 (se deshace).
  * A cada bolsillo se le suma o se le resta solo la DIFERENCIA entre lo que
    ya tenía de este ingreso y lo que le toca ahora.

Así, registrar, anular, reactivar y corregir usan el mismo método:
sincronizar(). Ejemplos con el 20 % para Ahorro:
  registrar 2.000.000   -> Ahorro +400.000
  corregir a 2.500.000  -> Ahorro +100.000   (solo la diferencia)
  anular                -> Ahorro −500.000
  reactivar             -> Ahorro +500.000   (con los porcentajes de la primera vez)

Reglas
  D-25  Si a un bolsillo le falta para restar, queda en 0 y se avisa cuánto faltó.
  D-25  Se reparte en pesos enteros; lo que sobra va a la porción más grande.
  D-25  Un ingreso que ya se repartió conserva sus porcentajes aunque el plan cambie.
  D-24  La marca de la categoría se consulta en cada cambio del ingreso. Si la
        categoría se desmarca, los ingresos viejos no se tocan hasta que se anulen,
        reactiven o se les corrija el monto o la categoría.

No abre transacciones: se llama DENTRO de la transacción de MovimientoServicio,
para que el ingreso y su reparto queden juntos o ninguno.
"""

from decimal import Decimal

import psycopg

from app.entidades.movimiento import TipoMovimiento
from app.entidades.reparto import Reparto
from app.repositorios.categorias import CategoriaRepositorio
from app.repositorios.movimientos import MovimientoRepositorio
from app.repositorios.planes import PlanRepositorio
from app.repositorios.repartos import RepartoRepositorio
from app.servicios.montos import calcular_montos, texto_pesos  # noqa: F401  (texto_pesos se usa en otros módulos)
from app.servicios.planes import PlanServicio
from app.servicios.plata_bolsillos import PlataBolsillos

class RepartoServicio:
    def __init__(self, con: psycopg.Connection):
        self.con = con
        self.repartos = RepartoRepositorio(con)
        self.movimientos = MovimientoRepositorio(con)
        self.categorias = CategoriaRepositorio(con)
        self.planes = PlanRepositorio(con)
        self.plata = PlataBolsillos(con)

    def listar(self, id_usuario: int, id_movimiento: int) -> list[Reparto]:
        return self.repartos.listar(id_usuario, id_movimiento)

    def sincronizar(self, id_usuario: int, id_movimiento: int) -> list[str]:
        """Deja el reparto del ingreso como debe estar ahora. Devuelve los avisos para el usuario."""
        movimiento = self.movimientos.obtener_para_actualizar(id_usuario, id_movimiento)
        if movimiento is None or movimiento.tipo != TipoMovimiento.INGRESO:
            return []

        debe_contar = movimiento.esta_vigente() and self.categorias.se_reparte(id_usuario, movimiento.id_categoria)
        filas = self.repartos.listar(id_usuario, id_movimiento)
        avisos = []

        if debe_contar and not filas:
            # Primera vez: se copian las porciones del plan en uso.
            plan = self.planes.obtener_en_uso(id_usuario)
            if plan is None:
                return ["No tiene un plan en uso: este ingreso no se repartió. Elija uno en «Planes»."]
            PlanServicio(self.con).enlazar_bolsillos(id_usuario, plan.plan.id_plan)
            for p in self.planes.obtener_con_porciones(id_usuario, plan.plan.id_plan).porciones:
                self.repartos.insertar(id_usuario, id_movimiento, p.id_porcion, p.id_bolsillo, p.porcentaje)
            filas = self.repartos.listar(id_usuario, id_movimiento)

        if debe_contar:
            nuevos = calcular_montos(movimiento.monto, [f.porcentaje for f in filas])
        else:
            nuevos = [Decimal("0")] * len(filas)

        for fila, nuevo in zip(filas, nuevos):
            antes = fila.monto if fila.aplicado else Decimal("0")
            if fila.id_bolsillo is not None and nuevo != antes:
                # D-29: si el bolsillo tiene subbolsillos con porcentaje, se reparte entre ellos.
                avisos += self.plata.mover(id_usuario, fila.id_bolsillo, nuevo - antes)
            # Al deshacer se conserva el monto, para que el historial muestre cuánto fue.
            self.repartos.actualizar(id_usuario, fila.id_reparto, nuevo if debe_contar else fila.monto, debe_contar)
        return avisos
