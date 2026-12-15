"""Categorías que recibe cada usuario nuevo al registrarse (RN-26).

Es la lista de db/semillas/LEEME.md. Está en Python, y no en un archivo .sql,
porque se copia para CADA usuario dentro de la transacción del registro, con
su id_usuario; no es un dato que se cargue una sola vez en la base.

Formato: tipo -> lista de (categoría, [subcategorías]).

v2 (D-40): además, al registrarse cada usuario recibe una cuenta «Efectivo», el plan
50/30/20 en uso (con su bolsillo «Ahorro»), «Salario» marcado para repartir y las
categorías de Ahorro unidas a ese bolsillo. Ver AutenticacionServicio.registrar.
"""

from app.entidades.categoria import NaturalezaGasto, TipoCategoria

CATEGORIAS_POR_DEFECTO: dict[TipoCategoria, list[tuple[str, list[str]]]] = {
    TipoCategoria.INGRESO: [
        ("Salario", ["Sueldo mensual", "Primas y bonificaciones"]),   # D-31: antes «Sueldo»
        ("Trabajo independiente", []),
        ("Rendimientos", []),
        ("Otros ingresos", ["Regalos", "Reembolsos"]),
    ],
    TipoCategoria.EGRESO: [
        # v2 (D-40): Restaurantes y Domicilios pasan a «Comidas fuera» (Ocio): comer afuera es un gusto.
        ("Alimentación", ["Mercado"]),
        ("Vivienda", ["Arriendo", "Servicios públicos", "Hogar y aseo"]),
        ("Transporte", ["Transporte público", "Combustible", "Taxis y aplicaciones"]),
        ("Salud", ["Medicamentos", "Consultas"]),
        ("Educación", ["Matrículas", "Libros y cursos"]),
        ("Entretenimiento", ["Suscripciones", "Salidas"]),
        ("Comidas fuera", ["Restaurantes", "Domicilios"]),   # v2 (D-40)
        # v2 (D-36): antes «Ropa y cuidado personal». Se separan: el cuidado personal es de
        # cada mes; la ropa se compra de vez en cuando, con lo apartado en un bolsillo.
        ("Cuidado personal", []),
        ("Ropa", []),
        ("Deudas y créditos", ["Tarjeta de crédito", "Préstamos"]),   # v2 (D-40)
        # Debe existir siempre: se propone para los cargos de las transferencias (RN-26).
        ("Impuestos y comisiones", ["4×1.000", "Comisiones bancarias"]),
        ("Otros gastos", []),
    ],
}

# v2 (D-27): naturaleza de las raíces de egreso que no son NECESIDAD.
# v2 (D-36): Salud, Educación y Ropa no son gastos fijos de cada mes: vienen en «No cuenta»
# (se pagan con un bolsillo, D-35). Cada usuario puede cambiarlas en «Categorías».
NATURALEZA_POR_DEFECTO: dict[str, NaturalezaGasto] = {
    "Entretenimiento": NaturalezaGasto.OCIO,
    "Comidas fuera": NaturalezaGasto.OCIO,   # v2 (D-40)
    "Salud": NaturalezaGasto.NINGUNA,
    "Educación": NaturalezaGasto.NINGUNA,
    "Ropa": NaturalezaGasto.NINGUNA,
}

# v2 (D-40): lo demás que recibe una cuenta nueva.
CUENTA_POR_DEFECTO = ("Efectivo", "EFECTIVO")   # con saldo 0: el usuario le pone su saldo
PLANTILLA_POR_DEFECTO = "50_30_20"               # se crea y queda en uso
CATEGORIA_QUE_SE_REPARTE = "Salario"             # sus ingresos se reparten con el plan
