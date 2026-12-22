"""All internal values use litres and kilometres."""
from dataclasses import dataclass
from decimal import Decimal as D


@dataclass(frozen=True)
class Estimate:
    litres: D
    percent: D
    range_km: D


def estimate(capacity: D, rate: D, level: D, distance: D = D(0),
             added: D = D(0)) -> Estimate:
    """Drive first, then refuel. Rate is litres per 100 km."""
    if not all(x.is_finite() for x in (capacity, rate, level, distance, added)):
        raise ValueError("Values must be finite.")
    if capacity <= 0 or rate <= 0 or not 0 <= level <= capacity:
        raise ValueError("Invalid tank or consumption.")
    if distance < 0 or added < 0:
        raise ValueError("Distance and fuel added must be nonnegative.")
    remaining = max(D(0), level - distance * rate / 100) + added
    if remaining > capacity:
        raise ValueError("Refuel exceeds estimated free capacity. Correct the level first.")
    return Estimate(remaining, remaining * 100 / capacity, remaining * 100 / rate)
