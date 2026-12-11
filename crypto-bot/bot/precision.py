"""Rounding to the exchange's lot and tick sizes."""
from decimal import Decimal, ROUND_DOWN


def D(x) -> Decimal:
    return x if isinstance(x, Decimal) else Decimal(str(x))


def floor_step(value, step) -> Decimal:
    value, step = D(value), D(step)
    if step <= 0:
        return value
    return (value / step).to_integral_value(rounding=ROUND_DOWN) * step


def fmt(value) -> str:
    """Plain decimal string without exponent or trailing zeros."""
    s = format(D(value).normalize(), "f")
    return s if s not in ("-0",) else "0"
