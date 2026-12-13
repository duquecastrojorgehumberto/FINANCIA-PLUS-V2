"""Rutas de los planes de distribución (etapa 1: D-22, D-23). Todas exigen sesión.

    GET  /api/planes/plantillas          -> 200 {plantillas: [{codigo, nombre, porciones}]}
    GET  /api/planes                     -> 200 {planes: [...]}   solo activos
    GET  /api/planes?archivados=1        -> 200 {planes: [...]}   también los archivados
    POST /api/planes                     -> 201 {plan}
         {nombre, porciones: [{nombre, naturaleza, porcentaje: "55"}, ...]}
    GET  /api/planes/<id>                -> 200 {plan}
    PUT  /api/planes/<id>                -> 200 {plan}
         {nombre, porciones: [{id_porcion?, nombre, naturaleza, porcentaje, id_bolsillo?}, ...]}
         id_bolsillo: solo en RESERVA; sin él, se enlaza solo al usar el plan (D-25).
         La lista es completa: las porciones que no vienen se quitan.
    POST /api/planes/<id>/usar           -> 200 {plan}
    POST /api/planes/<id>/dejar-de-usar  -> 200 {plan}
    POST /api/planes/<id>/archivar       -> 200 {plan}
    POST /api/planes/<id>/reactivar      -> 200 {plan}

Cada plan en JSON trae "en_uso", "porciones" y "aviso" (texto si las
necesidades pasan del 55 %; null si no). Los porcentajes viajan como texto.
"""

from flask import Blueprint, jsonify, request

from app.bd import obtener_conexion
from app.rutas import entrada
from app.servicios.planes import DatosPlan, DatosPorcion, PlanServicio
from app.servicios.plantillas_plan import plantillas_publicas
from app.sesion import requiere_sesion

planes_bp = Blueprint("planes", __name__, url_prefix="/api/planes")


def _servicio() -> PlanServicio:
    return PlanServicio(obtener_conexion())


def _leer_datos() -> DatosPlan:
    datos = entrada.leer_cuerpo()
    entrada.solo_campos(datos, "nombre", "porciones")
    porciones = []
    for p in entrada.lista_de_objetos(datos, "porciones"):
        entrada.solo_campos(p, "id_porcion", "nombre", "naturaleza", "porcentaje", "id_bolsillo")
        porciones.append(DatosPorcion(
            nombre=entrada.texto(p, "nombre"),
            naturaleza=entrada.texto(p, "naturaleza"),
            porcentaje=entrada.dinero(p, "porcentaje"),   # mismo formato que el dinero: texto "55.5"
            id_porcion=entrada.entero_opcional(p, "id_porcion"),
            id_bolsillo=entrada.entero_opcional(p, "id_bolsillo"),
        ))
    return DatosPlan(nombre=entrada.texto(datos, "nombre"), porciones=porciones)


@planes_bp.get("/plantillas")
@requiere_sesion
def plantillas(id_usuario):
    return jsonify(plantillas=plantillas_publicas())


@planes_bp.get("")
@requiere_sesion
def listar(id_usuario):
    incluir_archivados = request.args.get("archivados", "").lower() in ("1", "true", "si", "sí")
    return jsonify(planes=[p.datos_publicos() for p in _servicio().listar(id_usuario, incluir_archivados)])


@planes_bp.post("")
@requiere_sesion
def crear(id_usuario):
    return jsonify(plan=_servicio().crear(id_usuario, _leer_datos()).datos_publicos()), 201


@planes_bp.get("/<int:id_plan>")
@requiere_sesion
def ver(id_usuario, id_plan):
    return jsonify(plan=_servicio().obtener(id_usuario, id_plan).datos_publicos())


@planes_bp.put("/<int:id_plan>")
@requiere_sesion
def editar(id_usuario, id_plan):
    return jsonify(plan=_servicio().editar(id_usuario, id_plan, _leer_datos()).datos_publicos())


@planes_bp.post("/<int:id_plan>/usar")
@requiere_sesion
def usar(id_usuario, id_plan):
    return jsonify(plan=_servicio().usar(id_usuario, id_plan).datos_publicos())


@planes_bp.post("/<int:id_plan>/dejar-de-usar")
@requiere_sesion
def dejar_de_usar(id_usuario, id_plan):
    return jsonify(plan=_servicio().dejar_de_usar(id_usuario, id_plan).datos_publicos())


@planes_bp.post("/<int:id_plan>/archivar")
@requiere_sesion
def archivar(id_usuario, id_plan):
    return jsonify(plan=_servicio().archivar(id_usuario, id_plan).datos_publicos())


@planes_bp.post("/<int:id_plan>/reactivar")
@requiere_sesion
def reactivar(id_usuario, id_plan):
    return jsonify(plan=_servicio().reactivar(id_usuario, id_plan).datos_publicos())
