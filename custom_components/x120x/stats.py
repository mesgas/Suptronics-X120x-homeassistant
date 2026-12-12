"""The statistics page's numbers, worked out from the long history.

A line-for-line port of the native Linux program's stats.go: the same
fields, the same names, so the same page draws both. No Home Assistant
import, so it can be tested on its own.
"""

from __future__ import annotations

from datetime import datetime, timedelta, tzinfo
from typing import Any

from .history import LONG_DAYS
from .rest import REST_CURVE


def _iso(ts: float | None, tz: tzinfo) -> str | None:
    if ts is None:
        return None
    return datetime.fromtimestamp(ts, tz).isoformat()


def _band(capacity: float) -> int:
    if capacity >= 95:
        return 4
    if capacity >= 60:
        return 3
    if capacity >= 30:
        return 2
    if capacity >= 10:
        return 1
    return 0


def _day_start(ts: float, tz: tzinfo) -> datetime:
    d = datetime.fromtimestamp(ts, tz)
    return d.replace(hour=0, minute=0, second=0, microsecond=0)


def _add_days(day: datetime, n: int, tz: tzinfo) -> datetime:
    # Through the calendar date, not 24-hour steps, so a change of daylight
    # saving time does not move midnight.
    d = (day.date() + timedelta(days=n))
    return datetime(d.year, d.month, d.day, tzinfo=tz)


def _seconds(o: dict[str, Any], now: float) -> int:
    end = o["end"] if o.get("end") is not None else now
    return int(end - o["start"])


def compute_stats(
    now: float,
    days: int,
    hours: list[dict[str, Any]],
    outages: list[dict[str, Any]],
    rests: list[dict[str, Any]],
    window: tuple[float, float],
    tz: tzinfo,
) -> dict[str, Any]:
    days = max(1, min(days or 7, LONG_DAYS))
    today = _day_start(now, tz)
    start = _add_days(today, -(days - 1), tz)
    t_from, t_to = start.timestamp(), now

    st: dict[str, Any] = {
        "days": days,
        "from": start.isoformat(),
        "to": _iso(now, tz),
        "data_from": _iso(hours[0]["t"], tz) if hours else None,
        "minutes": 0,
        "coverage": 0.0,
        "window": [window[0], window[1]],
        "rest_curve": [[v, c] for v, c in REST_CURVE],
        "hourly": [],
        "daily": [],
        "monthly": [],
        "calendar": [],
        "by_hour": [0] * 24,
        "by_weekday": [0] * 7,
        "histogram": [0] * 10,
        "curve": [],
        "outages": [],
        "rests": [],
    }
    mains: dict[str, Any] = {
        "availability": 0.0, "outages": 0, "shutdowns": 0, "blips": 0,
        "battery_seconds": 0, "longest_seconds": 0, "average_seconds": 0,
        "median_seconds": 0, "per_week": 0.0, "last": None,
    }
    bat: dict[str, Any] = {
        "mean": 0.0, "min": 101.0, "max": 0.0, "v_mean": 0.0, "v_min": 99.0, "v_max": 0.0,
        "charged": 0.0, "discharged": 0.0, "cycles": 0.0, "charge_minutes": 0,
        "charge_rate": 0.0, "bands": [0] * 5, "in_window": 0.0,
    }
    drain: dict[str, Any] = {"rate": 0.0, "runtime": 0.0, "samples": 0, "trend": []}
    rec: dict[str, Any] = {
        "longest": None, "deepest": None, "lowest_t": None, "lowest": 0.0,
        "highest_v_t": None, "highest_v": 0.0, "busiest_day": None,
        "busiest_count": 0, "streak_days": 0.0, "best_streak": 0.0,
    }
    st.update(mains=mains, battery=bat, drain=drain, records=rec)

    # ------------------------------------------------- hours in the range
    inside = [h for h in hours if t_from <= h["t"] <= t_to]
    if days <= 31:
        st["hourly"] = inside

    sum_c = sum_v = 0.0
    in_window = bat_minutes = 0
    curve: list[dict[str, Any]] = []
    for h in inside:
        n = h["m"]
        st["minutes"] += n
        sum_c += h["c"] * n
        sum_v += h["v"] * n
        if h["cn"] < bat["min"]:
            bat["min"] = h["cn"]
            rec["lowest_t"], rec["lowest"] = _iso(h["t"], tz), h["cn"]
        bat["max"] = max(bat["max"], h["cx"])
        bat["v_min"] = min(bat["v_min"], h["vn"])
        if h["vx"] > bat["v_max"]:
            bat["v_max"] = h["vx"]
            rec["highest_v_t"], rec["highest_v"] = _iso(h["t"], tz), h["vx"]
        bat["charged"] += h["u"]
        bat["discharged"] += h["d"]
        bat["charge_minutes"] += h["g"]
        bat_minutes += h["b"]
        bat["bands"][_band(h["c"])] += n
        st["histogram"][min(9, max(0, int(h["c"] // 10)))] += n
        if window[0] - 1 <= h["c"] <= window[1] + 1:
            in_window += n
        if h["b"] == n:
            kind = "b"
        elif h["g"] * 2 >= n:
            kind = "g"
        elif h["b"] > 0:
            continue  # a mixed hour says nothing about either
        else:
            kind = "r"
        curve.append({"v": h["v"], "c": h["c"], "k": kind})

    if st["minutes"]:
        m = st["minutes"]
        bat["mean"], bat["v_mean"] = round(sum_c / m, 2), round(sum_v / m, 3)
        bat["in_window"] = round(in_window / m, 4)
        mains["availability"] = round(1 - bat_minutes / m, 5)
    else:
        bat["min"] = bat["v_min"] = 0.0
    bat["charged"], bat["discharged"] = round(bat["charged"], 1), round(bat["discharged"], 1)
    bat["cycles"] = round(bat["discharged"] / 100, 2)
    if bat["charge_minutes"]:
        bat["charge_rate"] = round(bat["charged"] / (bat["charge_minutes"] / 60), 2)

    since = t_from
    if hours and hours[0]["t"] > since:
        since = hours[0]["t"]
    if (span := (t_to - since) / 60) > 0:
        st["coverage"] = round(min(1.0, st["minutes"] / span), 4)

    if len(curve) > 600:
        step = len(curve) / 600
        curve = [curve[int(i * step)] for i in range(600)]
    st["curve"] = curve

    # ---------------------------------------------------------- outages
    lengths: list[int] = []
    drain_drop = drain_hours = 0.0
    for o in reversed(outages):
        end = o["end"] if o.get("end") is not None else now
        if end < t_from:
            continue
        secs = _seconds(o, now)
        drop = round(o["cap_start"] - o["cap_min"], 2)
        view = {
            "start": _iso(o["start"], tz),
            "end": _iso(o.get("end"), tz),
            "last_seen": _iso(o.get("last_seen"), tz),
            "cap_start": o["cap_start"], "cap_end": o["cap_end"], "cap_min": o["cap_min"],
            "v_start": o.get("v_start", 0), "v_end": o.get("v_end", 0),
            "shutdown": bool(o.get("shutdown")),
            "seconds": secs, "drop": drop, "open": o.get("end") is None,
        }
        if len(st["outages"]) < 200:
            st["outages"].append(view)
        mains["outages"] += 1
        mains["shutdowns"] += 1 if o.get("shutdown") else 0
        mains["blips"] += 1 if secs < 60 else 0
        mains["battery_seconds"] += secs
        lengths.append(secs)
        if secs > mains["longest_seconds"]:
            mains["longest_seconds"] = secs
            rec["longest"] = view
        if drop > 0 and (rec["deepest"] is None or o["cap_min"] < rec["deepest"]["cap_min"]):
            rec["deepest"] = view
        if mains["last"] is None:
            mains["last"] = view["start"]
        local = datetime.fromtimestamp(o["start"], tz)
        st["by_hour"][local.hour] += 1
        st["by_weekday"][local.weekday()] += 1
        if secs >= 600 and drop >= 1:
            h = secs / 3600
            drain_drop += drop
            drain_hours += h
            drain["samples"] += 1
            drain["trend"].append(
                {"t": view["start"], "rate": round(drop / h, 2), "seconds": secs, "drop": drop}
            )
    drain["trend"].reverse()
    if lengths:
        mains["average_seconds"] = sum(lengths) // len(lengths)
        mains["median_seconds"] = sorted(lengths)[len(lengths) // 2]
        mains["per_week"] = round(len(lengths) / (days / 7), 2)
    if drain_hours > 0:
        drain["rate"] = round(drain_drop / drain_hours, 2)
        if drain["rate"] > 0:
            drain["runtime"] = round(100 / drain["rate"], 2)

    # ------------------------------------------------- days and months
    day_index: dict[int, int] = {}
    daily: list[dict[str, Any]] = []
    totals: list[list[float]] = []
    d = start
    while d.timestamp() <= t_to:
        day_index[int(d.timestamp())] = len(daily)
        daily.append({"t": int(d.timestamp()), "c": 0.0, "cn": 0.0, "cx": 0.0, "v": 0.0,
                      "m": 0, "b": 0, "g": 0, "u": 0.0, "d": 0.0, "o": 0})
        totals.append([0.0, 0.0])
        d = _add_days(d, 1, tz)
    for h in inside:
        i = day_index.get(int(_day_start(h["t"], tz).timestamp()))
        if i is None:
            continue
        p = daily[i]
        if not p["m"]:
            p["cn"], p["cx"] = h["cn"], h["cx"]
        p["cn"], p["cx"] = min(p["cn"], h["cn"]), max(p["cx"], h["cx"])
        p["m"] += h["m"]
        p["b"] += h["b"]
        p["g"] += h["g"]
        p["u"] += h["u"]
        p["d"] += h["d"]
        totals[i][0] += h["c"] * h["m"]
        totals[i][1] += h["v"] * h["m"]
    for p, (tc, tv) in zip(daily, totals):
        if p["m"]:
            p["c"], p["v"] = round(tc / p["m"], 2), round(tv / p["m"], 3)
        p["u"], p["d"] = round(p["u"], 2), round(p["d"], 2)
    for o in outages:
        i = day_index.get(int(_day_start(o["start"], tz).timestamp()))
        if i is not None:
            daily[i]["o"] += 1
            if daily[i]["o"] > rec["busiest_count"]:
                rec["busiest_count"] = daily[i]["o"]
                rec["busiest_day"] = _iso(daily[i]["t"], tz)
    st["daily"] = daily

    months: dict[int, dict[str, Any]] = {}
    month_c: dict[int, float] = {}
    for p in daily:
        ms = int(datetime.fromtimestamp(p["t"], tz).replace(day=1).timestamp())
        m = months.setdefault(ms, {"t": ms, "c": 0.0, "m": 0, "b": 0, "cycles": 0.0, "o": 0})
        m["m"] += p["m"]
        m["b"] += p["b"]
        m["cycles"] += p["d"] / 100
        m["o"] += p["o"]
        month_c[ms] = month_c.get(ms, 0.0) + p["c"] * p["m"]
    for ms, m in months.items():
        if m["m"]:
            m["c"] = round(month_c[ms] / m["m"], 2)
        m["cycles"] = round(m["cycles"], 2)
    st["monthly"] = sorted(months.values(), key=lambda m: m["t"])

    # ------------------------------------- the calendar: 53 whole weeks
    monday = _add_days(today, -today.weekday(), tz)
    cal_from = _add_days(monday, -52 * 7, tz)
    cal_index: dict[int, int] = {}
    cal: list[dict[str, Any]] = []
    d = cal_from
    while d <= today:
        cal_index[int(d.timestamp())] = len(cal)
        cal.append({"t": int(d.timestamp()), "m": 0, "b": 0, "o": 0})
        d = _add_days(d, 1, tz)
    for h in hours:
        if (i := cal_index.get(int(_day_start(h["t"], tz).timestamp()))) is not None:
            cal[i]["m"] += h["m"]
            cal[i]["b"] += h["b"]
    for o in outages:
        if (i := cal_index.get(int(_day_start(o["start"], tz).timestamp()))) is not None:
            cal[i]["o"] += 1
    st["calendar"] = cal

    # ------------------------------------- streaks without outages
    if hours:
        prev = hours[0]["t"]
        best = 0.0
        for o in outages:
            best = max(best, (o["start"] - prev) / 86400)
            prev = o["end"] if o.get("end") is not None else now
        rec["streak_days"] = round(max(0.0, (now - prev) / 86400), 2)
        rec["best_streak"] = round(max(best, rec["streak_days"]), 2)

    for r in reversed(rests):
        if len(st["rests"]) >= 100:
            break
        if r["at"] >= t_from:
            st["rests"].append({**r, "at": _iso(r["at"], tz)})
    return st
