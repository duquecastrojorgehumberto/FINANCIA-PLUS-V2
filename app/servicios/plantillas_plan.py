"""Plantillas de planes de distribución (D-22).

Están en Python, como las categorías por defecto: no son datos de ningún
usuario. Al crear un plan, la interfaz parte de una plantilla, el usuario
puede cambiar los porcentajes, y se guarda como un plan propio.

Formato: código -> (nombre, [(porción, naturaleza, porcentaje), ...]).
Los porcentajes de cada plantilla suman 100 (lo comprueba una prueba).
"""

from decimal import Decimal

from app.entidades.plan import Naturaleza

N = Naturaleza.NECESIDAD
O = Naturaleza.OCIO
R = Naturaleza.RESERVA

PLANTILLAS: dict[str, tuple[str, list[tuple[str, Naturaleza, Decimal]]]] = {
    # Plan base recomendado (decisión del estudiante, 13/12/2026).
    "seis_jarras": ("6 jarras (Eker)", [
        ("Necesidades", N, Decimal("55")),
        ("Educación", R, Decimal("10")),
        ("Gastos grandes", R, Decimal("10")),
        ("Libertad financiera", R, Decimal("10")),
        ("Diversión", O, Decimal("10")),
        ("Dar", R, Decimal("5")),
    ]),
    "50_30_20": ("50/30/20 (Warren)", [
        ("Necesidades", N, Decimal("50")),
        ("Deseos", O, Decimal("30")),
        ("Ahorro", R, Decimal("20")),
    ]),
    # El último 10 % va a inversión: la aplicación no maneja deudas.
    "70_20_10": ("70/20/10", [
        ("Gastos", N, Decimal("70")),
        ("Ahorro", R, Decimal("20")),
        ("Inversión", R, Decimal("10")),
    ]),
    # Sethi da rangos; se fijan estos valores.
    "gasto_consciente": ("Gasto consciente (Sethi)", [
        ("Gastos fijos", N, Decimal("55")),
        ("Inversión", R, Decimal("10")),
        ("Ahorro", R, Decimal("10")),
        ("Gasto sin culpa", O, Decimal("25")),
    ]),
    "pagate_primero": ("Págate a ti primero", [
        ("Ahorro", R, Decimal("10")),
        ("Gastos", N, Decimal("90")),
    ]),
}


# v2 (D-36): descripción del bolsillo que se crea para una porción. Las demás usan
# DESCRIPCION_BOLSILLO_PLAN.
DESCRIPCION_BOLSILLO_PLAN = "Se llena con el plan de distribución."
DESCRIPCION_POR_PORCION: dict[str, str] = {
    "Gastos grandes": ("Imprevistos y compras grandes: una enfermedad, un daño del celular, "
                       "una reparación de la moto…"),
}


def plantillas_publicas() -> list[dict]:
    """Las plantillas en el formato JSON de la API (porcentajes como texto)."""
    return [
        {
            "codigo": codigo,
            "nombre": nombre,
            "porciones": [
                {"nombre": porcion, "naturaleza": naturaleza, "porcentaje": f"{porcentaje:.2f}"}
                for porcion, naturaleza, porcentaje in porciones
            ],
        }
        for codigo, (nombre, porciones) in PLANTILLAS.items()
    ]
