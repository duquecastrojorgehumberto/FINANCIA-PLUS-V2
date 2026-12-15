"""Ingresos, egresos e historial; corregir, anular y reactivar (RF-04, RF-05, RF-14, RF-16).

Reglas que aplica
  RN-30  Cuenta, monto > 0, fecha y una sola categoría; descripción opcional.
  RN-31  La categoría de un ingreso es de INGRESO; la de un egreso, de EGRESO (CA-05).
         La base también lo exige (fk_movimiento_categoria); aquí se revisa antes
         para dar un mensaje claro.
  RN-12  Una cuenta archivada no recibe movimientos nuevos, y sus movimientos no
         se corrigen, anulan ni reactivan.
  RN-25  Una categoría desactivada no se usa en un movimiento nuevo (CA-14).
  RN-06  Cuenta, categoría o movimiento de otro usuario: "no encontrado" (CA-06).
  RN-70  Anular cambia el estado; nada se borra (CA-13).
  RN-71  Un anulado se puede reactivar.
  RN-72  Se corrigen monto, fecha, categoría, cuenta y descripción; el tipo no.
  RN-73  Al corregir se actualiza actualizado_en.

v2 (D-30): cada ingreso dice si se reparte («Aplicar mi plan»). Si no se envía,
se usa la marca «Repartir» de su categoría (así funcionaba antes, D-24).

v2 (etapa 2, D-25): al registrar, corregir (monto, categoría o «aplicar mi
plan»), anular o reactivar un INGRESO, RepartoServicio.sincronizar() ajusta su reparto en la
misma transacción. Sus avisos quedan en self.avisos (por ejemplo, "el bolsillo
quedó en $0"), para que la ruta los muestre.

v2 (D-35): un egreso se puede pagar con un bolsillo (id_bolsillo). En la misma
transacción el bolsillo baja en el monto; al anular el gasto el dinero vuelve y al
reactivarlo se vuelve a sacar. No se saca más de lo que tiene el bolsillo (su valor
propio, como «Pasar a otro bolsillo»). Para no descuadrar, en un gasto pagado con un
bolsillo no se cambian el monto ni el bolsillo: se anula y se registra de nuevo.
Ese gasto no cuenta en «Para vivir» ni en «Para disfrutar» (DistribucionRepositorio).

Qué se hace en otro servicio
  * Transferencias y sus cargos: TransferenciaServicio. Aquí se rechaza anular
    o reactivar una TRANSFERENCIA (debe hacerse junto con sus cargos, RN-38) y
    corregir un cargo (su cuenta y fecha dependen de la transferencia). Un
    cargo sí se anula y reactiva aquí, solo (RN-38).
  * Registrar y corregir ajustes: Tarea 12. Anularlos y reactivarlos ya funciona (RN-54).

Bloqueos (para que nada cambie entre la revisión y el cambio)
  * El movimiento que se corrige, anula o reactiva: FOR UPDATE.
  * El bolsillo con el que se paga un gasto (D-35): FOR UPDATE, después del movimiento.
  * La cuenta y la categoría que se usan: FOR SHARE. Varias transacciones
    pueden usarlas a la vez, pero archivar la cuenta o desactivar la
    categoría tiene que esperar a que terminen.
"""

from dataclasses import dataclass
from datetime import date
from decimal import Decimal

import psycopg

from app.entidades.movimiento import EstadoMovimiento, Movimiento, MovimientoDetalle, TipoMovimiento
from app.errores import ErrorNegocio, NoEncontrado
from app.repositorios.bolsillos import BolsilloRepositorio
from app.repositorios.categorias import CategoriaRepositorio
from app.repositorios.movimientos import MovimientoRepositorio
from app.servicios.montos import texto_pesos
from app.servicios.repartos import RepartoServicio
from app.servicios.validaciones import validar_dinero
from app.servicios.verificaciones import VerificadorDeUso

TIPOS_INGRESO_EGRESO = (TipoMovimiento.INGRESO, TipoMovimiento.EGRESO)


@dataclass(frozen=True)
class DatosMovimiento:
    """Lo que el usuario escribe para registrar o corregir un ingreso o un egreso."""

    id_cuenta: int
    id_categoria: int
    monto: Decimal
    fecha: date
    descripcion: str | None = None
    aplicar_plan: bool | None = None   # v2 (D-30): solo ingresos. None = lo que diga la categoría
    id_bolsillo: int | None = None     # v2 (D-35): solo egresos. None = sale del presupuesto del mes


@dataclass(frozen=True)
class FiltroHistorial:
    """Filtros del historial (RF-14). Un valor en None significa "sin filtrar por esto"."""

    desde: date | None = None
    hasta: date | None = None
    id_cuenta: int | None = None
    tipo: str | None = None
    id_categoria: int | None = None
    estado: str | None = None


class MovimientoServicio:
    def __init__(self, con: psycopg.Connection):
        self.con = con
        self.movimientos = MovimientoRepositorio(con)
        self.verificar = VerificadorDeUso(con)
        self.repartos = RepartoServicio(con)
        self.categorias = CategoriaRepositorio(con)
        self.bolsillos = BolsilloRepositorio(con)
        self.avisos: list[str] = []   # avisos del reparto de la última acción (v2, D-25)

    # ------------------------------------------------------------------
    # Consultas
    # ------------------------------------------------------------------

    def historial(self, id_usuario: int, filtro: FiltroHistorial) -> list[MovimientoDetalle]:
        """RF-14. Incluye los anulados (CA-13: siguen visibles), salvo que se filtre por estado."""
        if filtro.desde and filtro.hasta and filtro.desde > filtro.hasta:
            raise ErrorNegocio("La fecha inicial no puede ser posterior a la fecha final.")
        if filtro.tipo is not None:
            self._enum_valido(TipoMovimiento, filtro.tipo, "El tipo de movimiento")
        if filtro.estado is not None:
            self._enum_valido(EstadoMovimiento, filtro.estado, "El estado")
        return self.movimientos.listar(
            id_usuario, desde=filtro.desde, hasta=filtro.hasta, id_cuenta=filtro.id_cuenta,
            tipo=filtro.tipo, id_categoria=filtro.id_categoria, estado=filtro.estado)

    def obtener(self, id_usuario: int, id_movimiento: int) -> MovimientoDetalle:
        detalle = self.movimientos.obtener_detalle(id_usuario, id_movimiento)
        if detalle is None:
            raise NoEncontrado("No se encontró el movimiento.")
        return detalle

    # ------------------------------------------------------------------
    # Acciones: cada una es UNA transacción
    # ------------------------------------------------------------------

    def registrar(self, id_usuario: int, tipo: str, datos: DatosMovimiento) -> MovimientoDetalle:
        """RF-04 y RF-05: registra un ingreso o un egreso."""
        tipo_movimiento = self._enum_valido(TipoMovimiento, tipo, "El tipo de movimiento")
        if tipo_movimiento not in TIPOS_INGRESO_EGRESO:
            raise ErrorNegocio("Aquí solo se registran ingresos y egresos. Las transferencias y los "
                               "ajustes tienen su propio registro.")
        descripcion = self._validar_datos(datos)
        self._validar_aplicar_plan(datos, tipo_movimiento)
        if datos.id_bolsillo is not None and tipo_movimiento != TipoMovimiento.EGRESO:
            raise ErrorNegocio("Solo un gasto se paga con un bolsillo.")
        self.avisos = []
        with self.con.transaction():
            self.verificar.cuenta_activa(id_usuario, datos.id_cuenta)
            self.verificar.categoria_utilizable(id_usuario, datos.id_categoria, tipo_movimiento)
            if datos.id_bolsillo is not None:   # D-35
                self._sacar_del_bolsillo(id_usuario, datos.id_bolsillo, datos.monto, "pagar con él")
            aplicar_plan = self._aplicar_plan(id_usuario, tipo_movimiento, datos, anterior=None)
            movimiento = self.movimientos.insertar_ingreso_o_egreso(
                id_usuario, tipo_movimiento, datos.id_cuenta, datos.id_categoria,
                datos.monto, datos.fecha, descripcion, aplicar_plan, datos.id_bolsillo)
            self.avisos = self.repartos.sincronizar(id_usuario, movimiento.id_movimiento)
        return self.obtener(id_usuario, movimiento.id_movimiento)

    def corregir(self, id_usuario: int, id_movimiento: int, datos: DatosMovimiento) -> MovimientoDetalle:
        """RN-72: corrige un ingreso o egreso VIGENTE. El tipo se conserva."""
        descripcion = self._validar_datos(datos)
        self.avisos = []
        with self.con.transaction():
            movimiento = self._bloquear(id_usuario, id_movimiento)
            if movimiento.tipo not in TIPOS_INGRESO_EGRESO or movimiento.es_cargo():
                raise ErrorNegocio("Aquí solo se corrigen ingresos y egresos. Las transferencias, sus "
                                   "cargos y los ajustes se corrigen desde su propio registro.")
            if not movimiento.esta_vigente():
                raise ErrorNegocio("El movimiento está anulado. Reactívelo para corregirlo.")
            self._validar_aplicar_plan(datos, movimiento.tipo)
            self._validar_bolsillo_al_corregir(movimiento, datos)   # D-35
            self.verificar.cuenta_activa(id_usuario, movimiento.id_cuenta,
                                "La cuenta del movimiento está archivada. Reactívela para corregirlo.")
            if datos.id_cuenta != movimiento.id_cuenta:
                self.verificar.cuenta_activa(id_usuario, datos.id_cuenta)
            if datos.id_categoria != movimiento.id_categoria:
                # Una categoría nueva debe poder usarse; si no cambia, se conserva aunque
                # se haya desactivado después (el movimiento no es nuevo).
                self.verificar.categoria_utilizable(id_usuario, datos.id_categoria, movimiento.tipo)
            aplicar_plan = self._aplicar_plan(id_usuario, movimiento.tipo, datos, anterior=movimiento)
            self.movimientos.corregir(id_usuario, id_movimiento, datos.id_cuenta, datos.id_categoria,
                                      datos.monto, datos.fecha, descripcion, aplicar_plan)
            # D-25 y D-30: el reparto depende del monto, de la categoría y de «aplicar mi plan».
            if (datos.monto != movimiento.monto or datos.id_categoria != movimiento.id_categoria
                    or aplicar_plan != movimiento.aplicar_plan):
                self.avisos = self.repartos.sincronizar(id_usuario, id_movimiento)
        return self.obtener(id_usuario, id_movimiento)

    def anular(self, id_usuario: int, id_movimiento: int) -> MovimientoDetalle:
        """RN-70, CA-13: deja de contar, pero sigue en el historial."""
        self.avisos = []
        with self.con.transaction():
            movimiento = self._bloquear_para_cambiar_estado(id_usuario, id_movimiento)
            if not movimiento.esta_vigente():
                raise ErrorNegocio("El movimiento ya está anulado.")
            if movimiento.pagado_con_bolsillo():   # D-35: el dinero vuelve al bolsillo
                self._devolver_al_bolsillo(id_usuario, movimiento.id_bolsillo, movimiento.monto)
            self.movimientos.cambiar_estado(id_usuario, id_movimiento, EstadoMovimiento.ANULADO)
            self.avisos = self.repartos.sincronizar(id_usuario, id_movimiento)   # D-25: se deshace
        return self.obtener(id_usuario, id_movimiento)

    def reactivar(self, id_usuario: int, id_movimiento: int) -> MovimientoDetalle:
        """RN-71: vuelve a contar.

        Un cargo solo se reactiva si su transferencia está vigente. Orden de los
        bloqueos: primero la transferencia y después el cargo, el mismo orden en
        que anular una transferencia bloquea sus cargos (Tarea 11). Bloquear en
        órdenes distintos puede dejar dos transacciones esperándose (deadlock).
        """
        self.avisos = []
        with self.con.transaction():
            # id_transferencia nunca cambia, así que se puede leer sin bloqueo para saber el orden.
            id_transferencia = self.obtener(id_usuario, id_movimiento).movimiento.id_transferencia
            transferencia = self._bloquear(id_usuario, id_transferencia) if id_transferencia else None
            movimiento = self._bloquear_para_cambiar_estado(id_usuario, id_movimiento)
            if movimiento.esta_vigente():
                raise ErrorNegocio("El movimiento ya está vigente.")
            if transferencia is not None and not transferencia.esta_vigente():
                raise ErrorNegocio("Este cargo pertenece a una transferencia anulada. "
                                   "Reactive primero la transferencia.")
            if movimiento.pagado_con_bolsillo():   # D-35: se vuelve a sacar del bolsillo
                self._sacar_del_bolsillo(id_usuario, movimiento.id_bolsillo, movimiento.monto, "reactivar este gasto")
            self.movimientos.cambiar_estado(id_usuario, id_movimiento, EstadoMovimiento.VIGENTE)
            self.avisos = self.repartos.sincronizar(id_usuario, id_movimiento)   # D-25: se reparte otra vez
        return self.obtener(id_usuario, id_movimiento)

    # ------------------------------------------------------------------
    # Métodos internos
    # ------------------------------------------------------------------

    def _bloquear(self, id_usuario: int, id_movimiento: int) -> Movimiento:
        movimiento = self.movimientos.obtener_para_actualizar(id_usuario, id_movimiento)
        if movimiento is None:
            raise NoEncontrado("No se encontró el movimiento.")
        return movimiento

    def _bloquear_para_cambiar_estado(self, id_usuario: int, id_movimiento: int) -> Movimiento:
        """Comprobaciones comunes de anular y reactivar."""
        movimiento = self._bloquear(id_usuario, id_movimiento)
        if movimiento.tipo == TipoMovimiento.TRANSFERENCIA:
            raise ErrorNegocio("Las transferencias se anulan y reactivan junto con sus cargos, "
                               "desde el registro de transferencias.")
        self.verificar.cuenta_activa(id_usuario, movimiento.id_cuenta,
                            "La cuenta del movimiento está archivada. Reactívela primero.")
        return movimiento

    @staticmethod
    def _validar_bolsillo_al_corregir(movimiento: Movimiento, datos: DatosMovimiento) -> None:
        """D-35: el bolsillo de un gasto no se agrega, quita ni cambia, y si se pagó con un
        bolsillo el monto tampoco cambia. Así el bolsillo y el gasto nunca quedan descuadrados."""
        if datos.id_bolsillo != movimiento.id_bolsillo:
            raise ErrorNegocio("No se cambia de dónde salió el dinero de un gasto. "
                               "Anúlelo y regístrelo de nuevo.")
        if movimiento.pagado_con_bolsillo() and datos.monto != movimiento.monto:
            raise ErrorNegocio("El monto de un gasto pagado con un bolsillo no se cambia. "
                               "Anúlelo (el dinero vuelve al bolsillo) y regístrelo de nuevo.")

    def _sacar_del_bolsillo(self, id_usuario: int, id_bolsillo: int, monto: Decimal, accion: str) -> None:
        """D-35: baja el valor propio del bolsillo. No deja sacar más de lo que tiene."""
        bolsillo = self._bloquear_bolsillo(id_usuario, id_bolsillo, accion)
        valor = self.bolsillos.obtener_con_valor(id_usuario, id_bolsillo).valor_actual
        if valor < monto:
            raise ErrorNegocio(f"El bolsillo «{bolsillo.nombre}» tiene {texto_pesos(valor)}: "
                               f"no alcanza para {texto_pesos(monto)}.")
        self.bolsillos.insertar_valor(id_usuario, id_bolsillo, valor - monto)

    def _devolver_al_bolsillo(self, id_usuario: int, id_bolsillo: int, monto: Decimal) -> None:
        """D-35: al anular un gasto pagado con un bolsillo, el dinero vuelve a él."""
        self._bloquear_bolsillo(id_usuario, id_bolsillo, "anular este gasto")
        valor = self.bolsillos.obtener_con_valor(id_usuario, id_bolsillo).valor_actual
        self.bolsillos.insertar_valor(id_usuario, id_bolsillo, valor + monto)

    def _bloquear_bolsillo(self, id_usuario: int, id_bolsillo: int, accion: str):
        bolsillo = self.bolsillos.obtener_para_actualizar(id_usuario, id_bolsillo)
        if bolsillo is None:
            raise NoEncontrado("No se encontró el bolsillo.")
        if not bolsillo.activo:
            raise ErrorNegocio(f"El bolsillo «{bolsillo.nombre}» está archivado. Reactívelo para {accion}.")
        return bolsillo

    @staticmethod
    def _validar_aplicar_plan(datos: DatosMovimiento, tipo: TipoMovimiento) -> None:
        """D-30: solo un ingreso se reparte."""
        if datos.aplicar_plan and tipo != TipoMovimiento.INGRESO:
            raise ErrorNegocio("Solo los ingresos se reparten con el plan.")

    def _aplicar_plan(self, id_usuario: int, tipo: TipoMovimiento, datos: DatosMovimiento,
                      anterior: Movimiento | None) -> bool:
        """D-30: si el ingreso se reparte.

        * Un egreso: nunca.
        * Si el usuario lo eligió (true o false): eso.
        * Si no lo envió: al registrar, o al cambiar de categoría, la marca «Repartir»
          de la categoría (como antes, D-24); al corregir sin cambiar de categoría,
          lo que ya tenía.
        """
        if tipo != TipoMovimiento.INGRESO:
            return False
        if datos.aplicar_plan is not None:
            return datos.aplicar_plan
        if anterior is not None and anterior.id_categoria == datos.id_categoria:
            return anterior.aplicar_plan
        return self.categorias.se_reparte(id_usuario, datos.id_categoria)

    @staticmethod
    def _validar_datos(datos: DatosMovimiento) -> str | None:
        """RN-30. Devuelve la descripción limpia: sin espacios alrededor, o None si queda vacía."""
        validar_dinero(datos.monto, "El monto", permitir_cero=False)
        if datos.descripcion is None:
            return None
        return datos.descripcion.strip() or None

    @staticmethod
    def _enum_valido(enum, valor: str, nombre: str):
        try:
            return enum(valor)
        except ValueError:
            opciones = ", ".join(enum)
            raise ErrorNegocio(f"{nombre} no es válido. Opciones: {opciones}.") from None
