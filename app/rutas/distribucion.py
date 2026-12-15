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

Antes de responder, cierra los meses que ya terminaron (lo que sobró del ocio
pasa al bolsillo Gustos). Por eso puede crear o cambiar el bolsillo Gustos.
Todo el dinero viaja como texto.
"""

from datetime import date

from flask import Blueprint, jsonify

from app.bd import obtener_conexion
from app.servicios.distribucion import DistribucionServicio
from app.sesion import requiere_sesion

distribucion_bp = Blueprint("distribucion", __name__, url_prefix="/api/distribucion")


@distribucion_bp.get("")
@requiere_sesion
def mes_actual(id_usuario):
    servicio = DistribucionServicio(obtener_conexion())
    estado = servicio.mes_actual(id_usuario, date.today())
    sin_asignar = servicio.sin_asignar(id_usuario, date.today())
    return jsonify(mes={**estado.datos_publicos(), "sin_asignar": f"{sin_asignar:.2f}"})
