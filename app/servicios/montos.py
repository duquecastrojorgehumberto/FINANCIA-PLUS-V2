"""Cálculos de dinero que usan varios servicios (v2): repartir un monto en partes y
escribir pesos en los avisos. Todo con Decimal, nunca float."""

from decimal import ROUND_FLOOR, Decimal

CIEN = Decimal("100")
PESO = Decimal("1")


def texto_pesos(valor: Decimal) -> str:
    """Decimal("100000") -> "$ 100.000"   (como formatearDinero en la interfaz)."""
    entero = f"{valor:,.0f}".replace(",", ".")
    return f"$ {entero}"


def calcular_montos(monto: Decimal, porcentajes: list[Decimal]) -> list[Decimal]:
    """D-25: la parte de cada porción, en pesos enteros (hacia abajo).

    Lo que sobra (pesos y centavos) va a la porción de mayor porcentaje, que es
    la primera de la lista. Así la suma da exactamente el monto.
        1.000.001 con 50/30/20 -> 500.001, 300.000, 200.000
    """
    partes = [(monto * p / CIEN).quantize(PESO, rounding=ROUND_FLOOR) for p in porcentajes]
    if partes:
        partes[0] += monto - sum(partes)
    return partes
