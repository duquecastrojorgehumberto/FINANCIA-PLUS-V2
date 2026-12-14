"""Bolsillos y metas (RF-08, RF-09, RF-10, RF-12).

Un bolsillo es una reserva virtual: el usuario escribe cuánto quiere tener
apartado, sin decir en qué cuenta está ese dinero (D-10, RN-40). Cambiar su
valor no es un ingreso ni un gasto y no toca ninguna cuenta (RN-47).

Reglas que aplica
  RN-41  Con meta si tiene monto objetivo (> 0); la fecha objetivo solo con monto.
  RN-42  El usuario escribe el valor directamente: no hay aportes ni retiros.
  RN-43  El valor no es negativo (cero sí).
  RN-44  Cada cambio de valor AGREGA un registro al historial.
  RN-45  Crear el bolsillo y su primer valor: una sola transacción.
  RN-46  Si el valor nuevo es igual al actual, no se agrega registro.
  RN-48  Progreso = valor ÷ monto objetivo (BolsilloConValor.progreso_porcentaje).
  RN-49  Se archiva con cualquier valor; conserva su historial.
  RN-06  Un bolsillo de otro usuario responde "no encontrado".
  D-26   (v2) Aportar: sumar dinero libre al valor actual, en vez de escribir el total.
  D-29   (v2) Subbolsillos (dos niveles). Con porcentajes que suman 100, lo que llega
         al padre se reparte entre los hijos (PlataBolsillos). Traslados entre
         bolsillos. Aporte mensual fijo, que se aparta al cerrar cada mes.
"""

from dataclasses import dataclass
from datetime import date
from decimal import Decimal

import psycopg
from psycopg import errors

from app.entidades.bolsillo import Bolsillo, BolsilloConValor, ValorBolsillo
from app.errores import ErrorNegocio, NoEncontrado
from app.repositorios.bolsillos import BolsilloRepositorio
from app.servicios.montos import CIEN, texto_pesos
from app.servicios.plata_bolsillos import PlataBolsillos
from app.servicios.validaciones import validar_dinero

MENSAJE_NOMBRE_REPETIDO = "Ya tiene un bolsillo activo con ese nombre."


@dataclass(frozen=True)
class DatosBolsillo:
    """Lo que el usuario escribe al crear o editar un bolsillo. Sin monto_objetivo: genérico."""

    nombre: str
    descripcion: str | None = None
    monto_objetivo: Decimal | None = None
    fecha_objetivo: date | None = None
    aporte_mensual: Decimal | None = None   # v2 (D-29): monto fijo que se aparta cada mes
    id_padre: int | None = None             # v2 (D-29): solo al crear; no se cambia después


class BolsilloServicio:
    def __init__(self, con: psycopg.Connection):
        self.con = con
        self.bolsillos = BolsilloRepositorio(con)
        self.plata = PlataBolsillos(con)

    # ------------------------------------------------------------------
    # Consultas
    # ------------------------------------------------------------------

    def listar(self, id_usuario: int, incluir_archivados: bool = False) -> list[BolsilloConValor]:
        """Cada bolsillo con su valor propio y, si es padre, la suma de sus hijos activos (D-29)."""
        lista = self.bolsillos.listar_con_valor(id_usuario, incluir_archivados=incluir_archivados)
        return self._con_subbolsillos(id_usuario, lista)

    def obtener(self, id_usuario: int, id_bolsillo: int) -> BolsilloConValor:
        bolsillo = self.bolsillos.obtener_con_valor(id_usuario, id_bolsillo)
        if bolsillo is None:
            raise NoEncontrado("No se encontró el bolsillo.")
        return self._con_subbolsillos(id_usuario, [bolsillo])[0]

    def historial(self, id_usuario: int, id_bolsillo: int) -> list[ValorBolsillo]:
        """RF-12: los valores que ha tenido, del más reciente al más antiguo."""
        self.obtener(id_usuario, id_bolsillo)   # NoEncontrado si no es del usuario
        return self.bolsillos.historial(id_usuario, id_bolsillo)

    # ------------------------------------------------------------------
    # Acciones: cada una es UNA transacción
    # ------------------------------------------------------------------

    def crear(self, id_usuario: int, datos: DatosBolsillo, valor_inicial: Decimal = Decimal("0")) -> BolsilloConValor:
        """RN-45: el bolsillo y su primer valor, juntos o ninguno."""
        nombre, descripcion = self._validar(datos)
        validar_dinero(valor_inicial, "El valor del bolsillo", permitir_cero=True)
        try:
            with self.con.transaction():
                if datos.id_padre is not None:
                    self._verificar_padre(id_usuario, datos.id_padre)
                bolsillo = self.bolsillos.insertar(id_usuario, nombre, descripcion,
                                                   datos.monto_objetivo, datos.fecha_objetivo,
                                                   datos.id_padre, datos.aporte_mensual)
                self.bolsillos.insertar_valor(id_usuario, bolsillo.id_bolsillo, valor_inicial)
        except errors.UniqueViolation as error:
            self._traducir_nombre_repetido(error, MENSAJE_NOMBRE_REPETIDO)
        return self.obtener(id_usuario, bolsillo.id_bolsillo)

    def editar(self, id_usuario: int, id_bolsillo: int, datos: DatosBolsillo) -> BolsilloConValor:
        """Nombre, descripción y meta. Convertir un genérico en meta es llenar el monto
        objetivo (D-08); quitarlo lo vuelve genérico. El valor se cambia con cambiar_valor."""
        nombre, descripcion = self._validar(datos)
        try:
            with self.con.transaction():
                self._bloquear_activo(id_usuario, id_bolsillo, "editarlo")
                self.bolsillos.actualizar(id_usuario, id_bolsillo, nombre, descripcion,
                                          datos.monto_objetivo, datos.fecha_objetivo, datos.aporte_mensual)
        except errors.UniqueViolation as error:
            self._traducir_nombre_repetido(error, MENSAJE_NOMBRE_REPETIDO)
        return self.obtener(id_usuario, id_bolsillo)

    def cambiar_valor(self, id_usuario: int, id_bolsillo: int, valor: Decimal) -> tuple[BolsilloConValor, bool]:
        """RN-42 a RN-46. Devuelve el bolsillo y si se agregó un registro (False si el valor no cambió).

        No toca ninguna cuenta ni movimiento (RN-47, CA-07).
        """
        validar_dinero(valor, "El valor del bolsillo", permitir_cero=True)
        with self.con.transaction():
            self._bloquear_activo(id_usuario, id_bolsillo, "cambiarle el valor")
            actual = self.bolsillos.obtener_con_valor(id_usuario, id_bolsillo).valor_actual
            registrado = valor != actual
            if registrado:
                self.bolsillos.insertar_valor(id_usuario, id_bolsillo, valor)
        return self.obtener(id_usuario, id_bolsillo), registrado

    def aportar(self, id_usuario: int, id_bolsillo: int, monto: Decimal) -> BolsilloConValor:
        """D-26: suma el monto al valor actual (por ejemplo, parte de un regalo).

        Es lo mismo que cambiar_valor() con valor actual + monto: un registro más en
        el historial (RN-44), sin tocar ninguna cuenta ni movimiento (RN-47).
        D-29: si tiene subbolsillos con porcentaje, se reparte entre ellos.
        """
        validar_dinero(monto, "El monto", permitir_cero=False)
        with self.con.transaction():
            self._bloquear_activo(id_usuario, id_bolsillo, "agregarle dinero")
            self.plata.mover(id_usuario, id_bolsillo, monto)
        return self.obtener(id_usuario, id_bolsillo)

    def trasladar(self, id_usuario: int, id_origen: int, id_destino: int,
                  monto: Decimal) -> tuple[BolsilloConValor, BolsilloConValor]:
        """D-29: pasa dinero de un bolsillo a otro. Sale del valor propio del origen; si el
        destino tiene subbolsillos con porcentaje, se reparte entre ellos."""
        validar_dinero(monto, "El monto", permitir_cero=False)
        if id_origen == id_destino:
            raise ErrorNegocio("Elija un bolsillo distinto como destino.")
        with self.con.transaction():
            # Se bloquean en orden de id: dos traslados cruzados no se esperan para siempre.
            for id_bolsillo in sorted((id_origen, id_destino)):
                self._bloquear_activo(id_usuario, id_bolsillo, "pasarle dinero")
            origen = self.bolsillos.obtener_con_valor(id_usuario, id_origen)
            if origen.valor_actual < monto:
                raise ErrorNegocio(f"«{origen.bolsillo.nombre}» solo tiene {texto_pesos(origen.valor_actual)} "
                                   "propios para pasar.")
            self.bolsillos.insertar_valor(id_usuario, id_origen, origen.valor_actual - monto)
            self.plata.mover(id_usuario, id_destino, monto)
        return self.obtener(id_usuario, id_origen), self.obtener(id_usuario, id_destino)

    def definir_porcentajes(self, id_usuario: int, id_padre: int,
                            porcentajes: dict[int, Decimal]) -> BolsilloConValor:
        """D-29: cuánto recibe cada subbolsillo de lo que llega al padre.

        Se dan todos a la vez y deben sumar 100. Con un diccionario vacío se quitan:
        lo que llegue se queda en el padre.
        """
        with self.con.transaction():
            self._bloquear_activo(id_usuario, id_padre, "cambiar sus porcentajes")
            hijos = self._hijos_activos(id_usuario, id_padre)
            if not hijos:
                raise ErrorNegocio("Este bolsillo no tiene subbolsillos activos.")
            if porcentajes:
                if set(porcentajes) != {h.id_bolsillo for h in hijos}:
                    raise ErrorNegocio("Indique el porcentaje de cada subbolsillo activo, y solo de ellos.")
                for valor in porcentajes.values():
                    if valor <= 0 or valor > CIEN or valor != valor.quantize(Decimal("0.01")):
                        raise ErrorNegocio("Cada porcentaje debe ser mayor que 0 y máximo 100, con hasta 2 decimales.")
                if sum(porcentajes.values()) != CIEN:
                    raise ErrorNegocio(f"Los porcentajes suman {sum(porcentajes.values()):.2f} %; "
                                       "deben sumar exactamente 100 %.")
            for hijo in hijos:
                self.bolsillos.cambiar_porcentaje(id_usuario, hijo.id_bolsillo, porcentajes.get(hijo.id_bolsillo))
        return self.obtener(id_usuario, id_padre)

    def archivar(self, id_usuario: int, id_bolsillo: int) -> BolsilloConValor:
        """RN-49: con cualquier valor. Deja de sumar en el total reservado; conserva su historial."""
        with self.con.transaction():
            bolsillo = self._bloquear(id_usuario, id_bolsillo)
            if not bolsillo.activo:
                raise ErrorNegocio("El bolsillo ya está archivado.")
            if self._hijos_activos(id_usuario, id_bolsillo):
                raise ErrorNegocio("Primero archive sus subbolsillos.")
            self._verificar_sin_porcentajes(id_usuario, bolsillo, "archivar este subbolsillo")
            self.bolsillos.cambiar_activo(id_usuario, id_bolsillo, False)
        return self.obtener(id_usuario, id_bolsillo)

    def reactivar(self, id_usuario: int, id_bolsillo: int) -> BolsilloConValor:
        try:
            with self.con.transaction():
                bolsillo = self._bloquear(id_usuario, id_bolsillo)
                if bolsillo.activo:
                    raise ErrorNegocio("El bolsillo ya está activo.")
                if bolsillo.es_subbolsillo():
                    padre = self._bloquear(id_usuario, bolsillo.id_padre)
                    if not padre.activo:
                        raise ErrorNegocio(f"Primero reactive «{padre.nombre}».")
                    self._verificar_sin_porcentajes(id_usuario, bolsillo, "reactivar este subbolsillo")
                    self.bolsillos.cambiar_porcentaje(id_usuario, id_bolsillo, None)
                self.bolsillos.cambiar_activo(id_usuario, id_bolsillo, True)
        except errors.UniqueViolation as error:
            self._traducir_nombre_repetido(error, "Ya tiene otro bolsillo activo con ese nombre. Cámbiele "
                                                  "el nombre a ese antes de reactivar este.")
        return self.obtener(id_usuario, id_bolsillo)

    # ------------------------------------------------------------------
    # Métodos internos
    # ------------------------------------------------------------------

    def _con_subbolsillos(self, id_usuario: int, lista: list[BolsilloConValor]) -> list[BolsilloConValor]:
        """D-29: agrega a cada padre la suma de sus subbolsillos ACTIVOS."""
        activos = self.bolsillos.listar_con_valor(id_usuario, incluir_archivados=False)
        suma: dict[int, Decimal] = {}
        for b in activos:
            if b.bolsillo.id_padre is not None:
                suma[b.bolsillo.id_padre] = suma.get(b.bolsillo.id_padre, Decimal("0")) + b.valor_actual
        return [BolsilloConValor(b.bolsillo, b.valor_actual, suma.get(b.bolsillo.id_bolsillo, Decimal("0")))
                for b in lista]

    def _hijos_activos(self, id_usuario: int, id_padre: int) -> list[Bolsillo]:
        return [b.bolsillo for b in self.bolsillos.listar_con_valor(id_usuario, incluir_archivados=False)
                if b.bolsillo.id_padre == id_padre]

    def _verificar_padre(self, id_usuario: int, id_padre: int) -> None:
        """D-29: dos niveles; el padre está activo y no reparte por porcentajes."""
        padre = self._bloquear_activo(id_usuario, id_padre, "agregarle subbolsillos")
        if padre.es_subbolsillo():
            raise ErrorNegocio("Solo hay dos niveles: un subbolsillo no puede tener subbolsillos.")
        if self.plata.subbolsillos_con_porcentaje(id_usuario, id_padre):
            raise ErrorNegocio(f"«{padre.nombre}» reparte por porcentajes entre sus subbolsillos. "
                               "Quite los porcentajes antes de agregar otro.")

    def _verificar_sin_porcentajes(self, id_usuario: int, bolsillo: Bolsillo, accion: str) -> None:
        """Con porcentajes, los hermanos activos deben sumar 100: no se puede quitar ni agregar uno."""
        if bolsillo.es_subbolsillo() and self.plata.subbolsillos_con_porcentaje(id_usuario, bolsillo.id_padre):
            raise ErrorNegocio("Su bolsillo principal reparte por porcentajes. "
                               f"Quite los porcentajes antes de {accion}.")

    def _bloquear(self, id_usuario: int, id_bolsillo: int) -> Bolsillo:
        bolsillo = self.bolsillos.obtener_para_actualizar(id_usuario, id_bolsillo)
        if bolsillo is None:
            raise NoEncontrado("No se encontró el bolsillo.")
        return bolsillo

    def _bloquear_activo(self, id_usuario: int, id_bolsillo: int, accion: str) -> Bolsillo:
        bolsillo = self._bloquear(id_usuario, id_bolsillo)
        if not bolsillo.activo:
            raise ErrorNegocio(f"El bolsillo está archivado. Reactívelo para {accion}.")
        return bolsillo

    @staticmethod
    def _validar(datos: DatosBolsillo) -> tuple[str, str | None]:
        """RN-41. Devuelve el nombre y la descripción limpios (sin espacios alrededor)."""
        nombre = datos.nombre.strip()
        if not nombre:
            raise ErrorNegocio("El nombre del bolsillo es obligatorio.")
        if datos.monto_objetivo is not None:
            validar_dinero(datos.monto_objetivo, "El monto objetivo", permitir_cero=False)
        if datos.fecha_objetivo is not None and datos.monto_objetivo is None:
            raise ErrorNegocio("La fecha objetivo solo se puede indicar si hay un monto objetivo.")
        if datos.aporte_mensual is not None:
            validar_dinero(datos.aporte_mensual, "El aporte mensual", permitir_cero=False)
        descripcion = datos.descripcion.strip() if datos.descripcion is not None else ""
        return nombre, (descripcion or None)

    @staticmethod
    def _traducir_nombre_repetido(error: errors.UniqueViolation, mensaje: str):
        if error.diag.constraint_name == "uq_bolsillo_nombre_activo":
            raise ErrorNegocio(mensaje) from error
        raise error
