"""Planes de distribución del ingreso (etapa 1: decisiones D-22 y D-23).

Un plan dice cómo se reparte el ingreso: Necesidades 55 %, Educación 10 %...
En esta etapa solo se crean, editan y eligen planes; todavía no se reparte
ningún ingreso (eso llega en la etapa 2).

Reglas que aplica
  D-23  Los porcentajes de las porciones activas suman exactamente 100.
  D-23  Cada porción es NECESIDAD, OCIO o RESERVA, y su naturaleza no cambia.
  D-23  Como máximo un plan en uso por usuario (también lo asegura la base).
  D-23  Un plan archivado no puede estar en uso; el que está en uso no se archiva.
  RN-06 Un plan de otro usuario responde "no encontrado".
  D-15  Nada se borra: una porción quitada queda inactiva.
  D-25  (etapa 2) Cada porción de RESERVA guarda su parte en un bolsillo. Al poner
        el plan en uso, la que no tiene se enlaza con el bolsillo activo de su
        mismo nombre, y si no existe, se crea.
"""

from dataclasses import dataclass, field
from decimal import Decimal

import psycopg
from psycopg import errors

from app.entidades.plan import Naturaleza, Plan, PlanConPorciones, texto_porcentaje
from app.errores import ErrorNegocio, NoEncontrado
from app.repositorios.bolsillos import BolsilloRepositorio
from app.repositorios.planes import PlanRepositorio
from app.servicios.plantillas_plan import DESCRIPCION_BOLSILLO_PLAN, DESCRIPCION_POR_PORCION

CIEN = Decimal("100")


@dataclass(frozen=True)
class DatosPorcion:
    """Una porción como la escribe el usuario. Sin id_porcion: porción nueva."""

    nombre: str
    naturaleza: str
    porcentaje: Decimal
    id_porcion: int | None = None
    id_bolsillo: int | None = None   # solo RESERVA; None = se enlaza solo al usar el plan (D-25)


@dataclass(frozen=True)
class DatosPlan:
    nombre: str
    porciones: list[DatosPorcion] = field(default_factory=list)


class PlanServicio:
    def __init__(self, con: psycopg.Connection):
        self.con = con
        self.planes = PlanRepositorio(con)
        self.bolsillos = BolsilloRepositorio(con)

    # ------------------------------------------------------------------
    # Consultas
    # ------------------------------------------------------------------

    def listar(self, id_usuario: int, incluir_archivados: bool = False) -> list[PlanConPorciones]:
        return self.planes.listar_con_porciones(id_usuario, incluir_archivados=incluir_archivados)

    def obtener(self, id_usuario: int, id_plan: int) -> PlanConPorciones:
        plan = self.planes.obtener_con_porciones(id_usuario, id_plan)
        if plan is None:
            raise NoEncontrado("No se encontró el plan.")
        return plan

    # ------------------------------------------------------------------
    # Acciones: cada una es UNA transacción
    # ------------------------------------------------------------------

    def crear(self, id_usuario: int, datos: DatosPlan) -> PlanConPorciones:
        """El plan y sus porciones, juntos o ninguno. Se crea sin usar."""
        nombre, porciones = self._validar(datos)
        if any(p.id_porcion is not None for p in porciones):
            raise ErrorNegocio("Un plan nuevo no puede traer porciones existentes.")
        try:
            with self.con.transaction():
                self._verificar_bolsillos(id_usuario, porciones)
                id_plan = self.planes.insertar(id_usuario, nombre)
                for p in porciones:
                    self.planes.insertar_porcion(id_usuario, id_plan, p.nombre, Naturaleza(p.naturaleza),
                                                 p.porcentaje, p.id_bolsillo)
        except errors.UniqueViolation as error:
            self._traducir_nombre_repetido(error)
        return self.obtener(id_usuario, id_plan)

    def editar(self, id_usuario: int, id_plan: int, datos: DatosPlan) -> PlanConPorciones:
        """Cambia el nombre y las porciones, en una transacción.

        La lista recibida es la lista COMPLETA de porciones:
          * con id_porcion  -> se actualizan su nombre y su porcentaje;
          * sin id_porcion  -> porción nueva;
          * las que no vienen -> se quitan (quedan inactivas, D-15).
        """
        nombre, porciones = self._validar(datos)
        try:
            with self.con.transaction():
                plan = self._bloquear_activo(id_usuario, id_plan, "editarlo")
                self._verificar_bolsillos(id_usuario, porciones)
                actuales = {p.id_porcion: p for p in self.obtener(id_usuario, id_plan).porciones}

                for p in porciones:
                    if p.id_porcion is not None:
                        actual = actuales.get(p.id_porcion)
                        if actual is None:
                            raise ErrorNegocio("Una de las porciones no pertenece a este plan.")
                        if actual.naturaleza != p.naturaleza:
                            raise ErrorNegocio(f"La naturaleza de «{actual.nombre}» no se puede cambiar. "
                                               "Quite la porción y agregue otra.")

                # Primero se quitan y se renombran, después se insertan: así una porción
                # nueva puede usar el nombre de una que se quitó (índice único entre activas).
                enviadas = {p.id_porcion for p in porciones if p.id_porcion is not None}
                for id_porcion in actuales.keys() - enviadas:
                    self.planes.quitar_porcion(id_usuario, id_porcion)
                for p in porciones:
                    if p.id_porcion is not None:
                        self.planes.actualizar_porcion(id_usuario, p.id_porcion, p.nombre, p.porcentaje,
                                                       p.id_bolsillo)
                for p in porciones:
                    if p.id_porcion is None:
                        self.planes.insertar_porcion(id_usuario, id_plan, p.nombre,
                                                     Naturaleza(p.naturaleza), p.porcentaje, p.id_bolsillo)
                self.planes.renombrar(id_usuario, id_plan, nombre)
                if plan.en_uso:
                    self.enlazar_bolsillos(id_usuario, id_plan)
        except errors.UniqueViolation as error:
            self._traducir_nombre_repetido(error)
        return self.obtener(id_usuario, id_plan)

    def usar(self, id_usuario: int, id_plan: int) -> PlanConPorciones:
        """D-23: este plan pasa a ser el que reparte; el que estaba en uso deja de estarlo."""
        try:
            with self.con.transaction():
                plan = self._bloquear_activo(id_usuario, id_plan, "usarlo")
                if not plan.en_uso:
                    # Primero se apaga el anterior: el índice único no admite dos en uso ni un instante.
                    self.planes.dejar_todos_sin_uso(id_usuario)
                    self.planes.cambiar_en_uso(id_usuario, id_plan, True)
                self.enlazar_bolsillos(id_usuario, id_plan)
        except errors.UniqueViolation as error:
            if error.diag.constraint_name == "uq_plan_distribucion_en_uso":
                raise ErrorNegocio("Otro plan se acaba de poner en uso. Intente de nuevo.") from error
            raise
        return self.obtener(id_usuario, id_plan)

    def dejar_de_usar(self, id_usuario: int, id_plan: int) -> PlanConPorciones:
        """Sin plan en uso, no se reparte ningún ingreso."""
        with self.con.transaction():
            plan = self._bloquear(id_usuario, id_plan)
            if not plan.en_uso:
                raise ErrorNegocio("Este plan no está en uso.")
            self.planes.cambiar_en_uso(id_usuario, id_plan, False)
        return self.obtener(id_usuario, id_plan)

    def archivar(self, id_usuario: int, id_plan: int) -> PlanConPorciones:
        with self.con.transaction():
            plan = self._bloquear(id_usuario, id_plan)
            if not plan.activo:
                raise ErrorNegocio("El plan ya está archivado.")
            if plan.en_uso:
                raise ErrorNegocio("El plan está en uso. Ponga otro en uso o deje de usarlo antes de archivarlo.")
            self.planes.cambiar_activo(id_usuario, id_plan, False)
        return self.obtener(id_usuario, id_plan)

    def reactivar(self, id_usuario: int, id_plan: int) -> PlanConPorciones:
        try:
            with self.con.transaction():
                plan = self._bloquear(id_usuario, id_plan)
                if plan.activo:
                    raise ErrorNegocio("El plan ya está activo.")
                self.planes.cambiar_activo(id_usuario, id_plan, True)
        except errors.UniqueViolation as error:
            self._traducir_nombre_repetido(error)
        return self.obtener(id_usuario, id_plan)

    def enlazar_bolsillos(self, id_usuario: int, id_plan: int) -> None:
        """D-25: cada porción de RESERVA queda con un bolsillo ACTIVO.

        Si no tiene (o el suyo está archivado), se usa el bolsillo activo con su mismo
        nombre, y si no existe, se crea con valor 0 (RN-45). Se llama dentro de la
        transacción de quien la usa (usar, editar o el reparto de un ingreso).
        """
        for p in self.obtener(id_usuario, id_plan).porciones:
            if p.naturaleza != Naturaleza.RESERVA:
                continue
            if p.id_bolsillo is not None and self._bolsillo_activo(id_usuario, p.id_bolsillo):
                continue
            id_bolsillo = self.bolsillos.buscar_activo_por_nombre(id_usuario, p.nombre)
            if id_bolsillo is None:
                descripcion = DESCRIPCION_POR_PORCION.get(p.nombre, DESCRIPCION_BOLSILLO_PLAN)   # D-36
                id_bolsillo = self.bolsillos.insertar(id_usuario, p.nombre, descripcion, None, None).id_bolsillo
                self.bolsillos.insertar_valor(id_usuario, id_bolsillo, Decimal("0"))
            self.planes.enlazar_bolsillo(id_usuario, p.id_porcion, id_bolsillo)

    # ------------------------------------------------------------------
    # Métodos internos
    # ------------------------------------------------------------------

    def _bolsillo_activo(self, id_usuario: int, id_bolsillo: int) -> bool:
        bolsillo = self.bolsillos.obtener_con_valor(id_usuario, id_bolsillo)
        return bolsillo is not None and bolsillo.bolsillo.activo

    def _verificar_bolsillos(self, id_usuario: int, porciones: list[DatosPorcion]) -> None:
        """El bolsillo elegido para una porción es del usuario y está activo."""
        for p in porciones:
            if p.id_bolsillo is not None and not self._bolsillo_activo(id_usuario, p.id_bolsillo):
                raise ErrorNegocio(f"El bolsillo elegido para «{p.nombre}» no existe o está archivado.")

    def _bloquear(self, id_usuario: int, id_plan: int) -> Plan:
        plan = self.planes.obtener_para_actualizar(id_usuario, id_plan)
        if plan is None:
            raise NoEncontrado("No se encontró el plan.")
        return plan

    def _bloquear_activo(self, id_usuario: int, id_plan: int, accion: str) -> Plan:
        plan = self._bloquear(id_usuario, id_plan)
        if not plan.activo:
            raise ErrorNegocio(f"El plan está archivado. Reactívelo para {accion}.")
        return plan

    @staticmethod
    def _validar(datos: DatosPlan) -> tuple[str, list[DatosPorcion]]:
        """D-23. Devuelve el nombre y las porciones con los nombres limpios."""
        nombre = datos.nombre.strip()
        if not nombre:
            raise ErrorNegocio("El nombre del plan es obligatorio.")
        if not datos.porciones:
            raise ErrorNegocio("El plan necesita al menos una porción.")

        porciones = []
        vistos = set()
        for p in datos.porciones:
            nombre_porcion = p.nombre.strip()
            if not nombre_porcion:
                raise ErrorNegocio("Cada porción necesita un nombre.")
            if nombre_porcion.lower() in vistos:
                raise ErrorNegocio(f"La porción «{nombre_porcion}» está repetida.")
            vistos.add(nombre_porcion.lower())
            if p.naturaleza not in Naturaleza.__members__:
                raise ErrorNegocio("La naturaleza de cada porción debe ser NECESIDAD, OCIO o RESERVA.")
            if p.porcentaje <= 0 or p.porcentaje > CIEN:
                raise ErrorNegocio(f"El porcentaje de «{nombre_porcion}» debe ser mayor que 0 y máximo 100.")
            if p.porcentaje.as_tuple().exponent < -2:
                raise ErrorNegocio(f"El porcentaje de «{nombre_porcion}» admite máximo 2 decimales.")
            if p.id_bolsillo is not None and p.naturaleza != Naturaleza.RESERVA:
                raise ErrorNegocio(f"Solo las porciones de reserva se guardan en un bolsillo («{nombre_porcion}»).")
            porciones.append(DatosPorcion(nombre_porcion, p.naturaleza, p.porcentaje, p.id_porcion, p.id_bolsillo))

        total = sum((p.porcentaje for p in porciones), Decimal("0"))
        if total != CIEN:
            raise ErrorNegocio(f"Los porcentajes suman {texto_porcentaje(total)}; deben sumar exactamente 100 %.")
        return nombre, porciones

    @staticmethod
    def _traducir_nombre_repetido(error: errors.UniqueViolation):
        mensajes = {
            "uq_plan_distribucion_nombre_activo": "Ya tiene un plan activo con ese nombre.",
            "uq_plan_porcion_nombre_activa": "Hay dos porciones activas con el mismo nombre.",
        }
        mensaje = mensajes.get(error.diag.constraint_name)
        if mensaje:
            raise ErrorNegocio(mensaje) from error
        raise error
