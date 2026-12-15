"""Ruta de las cifras del mes con el plan (v2, etapa 3: D-27 y D-28). Exige sesión.

    GET /api/distribucion  -> 200 {
      "mes": {
        mes: "2026-12", tiene_plan, repartido,
        necesidades: {asignado, gastado, queda},
        ocio: {asignado, deuda_anterior, limite, gastado, queda, porcentaje_usado, aviso},
        gustos: "150000.00" | null,
        sin_asignar: "50000.00"   (D-32: libre que no es del presupuesto del mes; puede ser negativo)
      }
    }

    POST /api/distribucion/corregir-sin-asignar  -> 200 {mes}   (D-32)
         {origen: "NECESIDAD" | "OCIO" | "BOLSILLO", id_bolsillo: 7, monto: "50000"}
         Arregla un «Sin asignar» negativo: dice de dónde salió lo que se pasó a un bolsillo.

Antes de responder, cierra los meses que ya terminaron (lo que sobró del ocio
pasa al bolsillo Gustos). Por eso puede crear o cambiar el bolsillo Gustos.
Todo el dinero viaja como texto.
"""

from datetime import date

from flask import Blueprint, jsonify

from app.bd import obtener_conexion
from app.rutas import entrada
from app.servicios.distribucion import DistribucionServicio
from app.sesion import requiere_sesion

distribucion_bp = Blueprint("distribucion", __name__, url_prefix="/api/distribucion")


@distribucion_bp.get("")
@requiere_sesion
def mes_actual(id_usuario):
    return jsonify(mes=_datos_del_mes(DistribucionServicio(obtener_conexion()), id_usuario))


@distribucion_bp.post("/corregir-sin-asignar")
@requiere_sesion
def corregir_sin_asignar(id_usuario):
    datos = entrada.leer_cuerpo()
    entrada.solo_campos(datos, "origen", "id_bolsillo", "monto")
    servicio = DistribucionServicio(obtener_conexion())
    servicio.corregir_sin_asignar(id_usuario, entrada.texto(datos, "origen"), entrada.entero(datos, "id_bolsillo"),
                                  entrada.dinero(datos, "monto"), date.today())
    return jsonify(mes=_datos_del_mes(servicio, id_usuario))


def _datos_del_mes(servicio: DistribucionServicio, id_usuario: int) -> dict:
    estado = servicio.mes_actual(id_usuario, date.today())
    sin_asignar = servicio.sin_asignar(id_usuario, date.today())
    return {**estado.datos_publicos(), "sin_asignar": f"{sin_asignar:.2f}"}
