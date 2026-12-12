"""The rest check: the charge read from the voltage with charging paused.

The gauge on the HAT works its percentage out of the cell voltage, but
slowly: while the pack charges, the current lifts the voltage and the
percentage trails behind it, so when it reads the upper limit of the charge
window the pack is already well past it, and it keeps climbing for an hour
after charging stops.

The voltage at rest has none of that lag. Near the upper limit the
coordinator pauses charging for a few minutes, reads the voltage with no
current lifting it, and turns it into a charge with the curve below. At or
past the limit, charging stays off.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime

# How long charging is paused before the voltage is read, and how long it
# runs between two checks.
REST_DURATION_SECONDS = 180
REST_EVERY_SECONDS = 600

# Open-circuit voltage of a lithium-ion cell (the 18650s of these boards)
# against its charge: a typical curve, not this pack's own. Good to a few
# percent; flat in the middle, where a few millivolts are worth five percent.
REST_CURVE: tuple[tuple[float, float], ...] = (
    (3.27, 0), (3.61, 5), (3.69, 10), (3.71, 15), (3.73, 20),
    (3.75, 25), (3.77, 30), (3.79, 35), (3.80, 40), (3.82, 45),
    (3.84, 50), (3.85, 55), (3.87, 60), (3.91, 65), (3.95, 70),
    (3.98, 75), (4.02, 80), (4.08, 85), (4.11, 90), (4.15, 95),
    (4.20, 100),
)


def rest_capacity(volts: float) -> float:
    """Charge of a cell at rest at this voltage, in percent."""
    if volts <= REST_CURVE[0][0]:
        return REST_CURVE[0][1]
    for (v0, c0), (v1, c1) in zip(REST_CURVE, REST_CURVE[1:]):
        if volts <= v1:
            return c0 + (volts - v0) * (c1 - c0) / (v1 - v0)
    return REST_CURVE[-1][1]


def rest_voltage(capacity: float) -> float:
    """Voltage at rest of a cell at this charge."""
    if capacity <= REST_CURVE[0][1]:
        return REST_CURVE[0][0]
    for (v0, c0), (v1, c1) in zip(REST_CURVE, REST_CURVE[1:]):
        if capacity <= c1:
            return v0 + (capacity - c0) * (v1 - v0) / (c1 - c0)
    return REST_CURVE[-1][0]


@dataclass(frozen=True, slots=True)
class RestCheck:
    """The result of one rest check."""

    at: datetime
    voltage: float
    capacity: float  # from the voltage
    gauge: float  # what the gauge said at the same time
    stopped: bool  # it ended the charge
