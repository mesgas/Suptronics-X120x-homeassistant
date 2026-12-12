"""A year of the UPS: one point an hour, every mains outage, every rest check.

The same history the native Linux program keeps, in the same shape, so the
same statistics page can draw it. Pure Python, with no Home Assistant import,
so it can be tested on its own.

Times are Unix seconds (floats) in memory and in storage.
"""

from __future__ import annotations

import bisect
import time
from typing import Any

LONG_DAYS = 366
# A change of charge counts towards the charged and discharged totals only
# once it reaches this many points, so the gauge's jitter while the pack sits
# idle does not add up to cycles that never happened.
SWING_STEP = 0.5
MAX_RESTS = 2000
STORAGE_VERSION = 1


def _round(value: float, places: int) -> float:
    return round(value + 0.0, places)


class LongHistory:
    """The long history, built from the readings as they come."""

    def __init__(self) -> None:
        self.hours: list[dict[str, Any]] = []  # closed hours, oldest first
        self._cur: dict[str, Any] | None = None  # the hour in progress
        self._sum_c = 0.0
        self._sum_v = 0.0

        self._ref = 0.0  # charge the last counted swing ended at
        self._ref_t = 0
        self._have_ref = False

        # The minute in progress.
        self._minute = 0
        self._mn = 0
        self._msum_c = 0.0
        self._msum_v = 0.0
        self._mac = True
        self._mch = True

        self.outages: list[dict[str, Any]] = []  # oldest first; the last may be open
        self.rests: list[dict[str, Any]] = []
        self.dirty = False
        # Older history has been taken from Home Assistant's recorder once.
        self.backfilled = False

    # ------------------------------------------------------------ readings

    def add_sample(
        self, now: float, capacity: float, voltage: float, ac: bool, charging: bool
    ) -> None:
        """Take one reading. Each minute that closes is folded into its hour."""
        minute = int(now) // 60 * 60
        if self._mn and minute != self._minute:
            self.flush_minute()
        if not self._mn:
            self._minute, self._mac, self._mch = minute, True, True
        self._msum_c += capacity
        self._msum_v += voltage
        self._mac = self._mac and ac
        self._mch = self._mch and charging
        self._mn += 1

    def flush_minute(self) -> None:
        if not self._mn:
            return
        n = self._mn
        self.add_minute(
            {
                "t": self._minute,
                "c": _round(self._msum_c / n, 2),
                "v": _round(self._msum_v / n, 3),
                "ac": self._mac,
                "ch": self._mch,
            }
        )
        self._mn, self._msum_c, self._msum_v = 0, 0.0, 0.0

    def add_minute(self, p: dict[str, Any]) -> None:
        hour = p["t"] // 3600 * 3600
        if self._cur and hour != self._cur["t"]:
            self._close_hour()
        if not self._cur:
            self._cur = {
                "t": hour, "c": 0.0, "cn": p["c"], "cx": p["c"],
                "v": 0.0, "vn": p["v"], "vx": p["v"],
                "m": 0, "b": 0, "g": 0, "u": 0.0, "d": 0.0,
            }
            self._sum_c = self._sum_v = 0.0
        h = self._cur
        h["m"] += 1
        self._sum_c += p["c"]
        self._sum_v += p["v"]
        h["cn"], h["cx"] = min(h["cn"], p["c"]), max(h["cx"], p["c"])
        h["vn"], h["vx"] = min(h["vn"], p["v"]), max(h["vx"], p["v"])
        if not p["ac"]:
            h["b"] += 1
        if p.get("ch"):
            h["g"] += 1

        # A gap of more than ten minutes is Home Assistant not running: what
        # the pack did meanwhile is not known, so the count starts over.
        if self._have_ref and p["t"] - self._ref_t <= 600:
            d = p["c"] - self._ref
            if d >= SWING_STEP:
                h["u"] += d
                self._ref = p["c"]
            elif d <= -SWING_STEP:
                h["d"] -= d
                self._ref = p["c"]
        else:
            self._ref, self._have_ref = p["c"], True
        self._ref_t = p["t"]

    def _finished(self) -> dict[str, Any]:
        h = dict(self._cur)  # type: ignore[arg-type]
        n = h["m"]
        h["c"] = _round(self._sum_c / n, 2)
        h["v"] = _round(self._sum_v / n, 3)
        h["u"], h["d"] = _round(h["u"], 2), _round(h["d"], 2)
        return h

    def _close_hour(self) -> None:
        self.hours.append(self._finished())
        cutoff = int(time.time() - LONG_DAYS * 86400) // 3600 * 3600
        keys = [h["t"] for h in self.hours]
        if (i := bisect.bisect_left(keys, cutoff)) > 0:
            del self.hours[:i]
        self._cur = None
        self.dirty = True

    def all_hours(self) -> list[dict[str, Any]]:
        """The closed hours and the one in progress."""
        out = list(self.hours)
        if self._cur:
            out.append(self._finished())
        return out

    # ------------------------------------------------------------- outages

    def open_outage(self) -> dict[str, Any] | None:
        if self.outages and self.outages[-1].get("end") is None:
            return self.outages[-1]
        return None

    def outage_start(self, now: float, capacity: float, voltage: float) -> None:
        if self.open_outage() is not None:
            return
        self.outages.append(
            {
                "start": now, "end": None, "last_seen": now,
                "cap_start": capacity, "cap_end": capacity, "cap_min": capacity,
                "v_start": voltage, "v_end": voltage, "shutdown": False,
            }
        )
        cutoff = now - LONG_DAYS * 86400
        while len(self.outages) > 1 and self.outages[0]["start"] < cutoff:
            self.outages.pop(0)
        self.dirty = True

    def outage_end(self, now: float, capacity: float, voltage: float) -> None:
        if (o := self.open_outage()) is None:
            return
        o["end"] = now
        o["cap_end"], o["v_end"] = capacity, voltage
        self.dirty = True

    def outage_sample(self, now: float, capacity: float, voltage: float, ac: bool) -> None:
        if ac or (o := self.open_outage()) is None:
            return
        o["last_seen"] = now
        o["cap_end"], o["v_end"] = capacity, voltage
        o["cap_min"] = min(o["cap_min"], capacity)

    def resume(self, now: float, capacity: float, voltage: float, ac: bool) -> None:
        """The first reading after a start.

        An outage left open by the last run either goes on, or ended while
        nothing was watching: then it ends at its last reading.
        """
        if (o := self.open_outage()) is not None:
            if ac:
                o["end"] = o["last_seen"]
                self.dirty = True
            return
        if not ac:
            self.outage_start(now, capacity, voltage)

    def mark_shutdown(self) -> None:
        if (o := self.open_outage()) is not None:
            o["shutdown"] = True
            self.dirty = True

    def add_rest(self, rest: dict[str, Any]) -> None:
        self.rests.append(rest)
        if len(self.rests) > MAX_RESTS:
            del self.rests[: len(self.rests) - MAX_RESTS]
        self.dirty = True

    # ------------------------------------------------------------- storage

    def as_dict(self) -> dict[str, Any]:
        """What goes to disk: the hour in progress too, so a restart within
        it does not lose it."""
        return {
            "hours": self.all_hours(),
            "outages": self.outages,
            "rests": self.rests,
            "backfilled": self.backfilled,
        }

    def load(self, data: dict[str, Any] | None) -> None:
        if not data:
            return
        self.hours = list(data.get("hours") or [])
        self.outages = list(data.get("outages") or [])
        self.rests = list(data.get("rests") or [])
        self.backfilled = bool(data.get("backfilled"))
        now_hour = int(time.time()) // 3600 * 3600
        if self.hours and self.hours[-1]["t"] == now_hour:
            last = self.hours.pop()
            self._cur = last
            self._sum_c = last["c"] * last["m"]
            self._sum_v = last["v"] * last["m"]

    def backfill(self, hours: list[dict[str, Any]], outages: list[dict[str, Any]]) -> int:
        """Put older history in front: hours before the first one kept, and
        outages before the first one kept. Returns the hours added."""
        first = self.hours[0]["t"] if self.hours else (self._cur["t"] if self._cur else None)
        older = [h for h in hours if first is None or h["t"] < first]
        older.sort(key=lambda h: h["t"])
        self.hours[:0] = older
        first_out = self.outages[0]["start"] if self.outages else None
        old_out = [o for o in outages if first_out is None or (o.get("end") or o["start"]) < first_out]
        old_out.sort(key=lambda o: o["start"])
        self.outages[:0] = old_out
        if older or old_out:
            self.dirty = True
        return len(older)
