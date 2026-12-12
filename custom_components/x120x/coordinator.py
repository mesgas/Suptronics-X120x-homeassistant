"""Polling coordinator for the Suptronics X120X UPS."""

from __future__ import annotations

from dataclasses import replace
from datetime import datetime, timedelta
from functools import partial
import logging
import time
from typing import Any

from homeassistant.components import persistent_notification
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import CONF_SCAN_INTERVAL
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.storage import Store
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed
from homeassistant.util import dt as dt_util

from .const import (
    CHARGE_LIMIT_FLOOR,
    CONF_CHG_PIN,
    CONF_GPIOCHIP,
    CONF_I2C_ADDRESS,
    CONF_I2C_BUS,
    CONF_LOW_BATTERY,
    CONF_PLD_BIAS,
    CONF_PLD_PIN,
    DEFAULT_CHARGE_LIMIT_MAX,
    DEFAULT_CHARGE_LIMIT_MIN,
    DEFAULT_CHG_PIN,
    DEFAULT_I2C_ADDRESS,
    DEFAULT_I2C_BUS,
    DEFAULT_LOW_BATTERY,
    DEFAULT_PLD_BIAS,
    DEFAULT_PLD_PIN,
    DEFAULT_SCAN_INTERVAL,
    DEFAULT_SHUTDOWN_BELOW,
    DOMAIN,
    EVENT_SHUTDOWN,
    SHUTDOWN_BELOW_MAX,
    SHUTDOWN_BELOW_MIN,
    SHUTDOWN_CONFIRM_SECONDS,
    SHUTDOWN_STARTUP_GRACE_SECONDS,
)
from .hardware import X120XData, X120XDevice, X120XError
from .history import LONG_DAYS, STORAGE_VERSION, LongHistory
from .stats import compute_stats
from .rest import (
    REST_DURATION_SECONDS,
    REST_EVERY_SECONDS,
    RestCheck,
    rest_capacity,
    rest_voltage,
)

_LOGGER = logging.getLogger(__name__)

type X120XConfigEntry = ConfigEntry[X120XCoordinator]


class X120XCoordinator(DataUpdateCoordinator[X120XData]):
    """Polls the UPS, owns the hardware handles, and keeps the charge window.

    Two things decide whether the pack is allowed to charge:

    * the charging switch, which is the user's own on/off intent;
    * the charge window, which stops charging once the pack reaches the upper
      limit and lets it start again once it falls back to the lower one.

    Both must allow it before the charge-enable pin is driven, so the window
    works without anyone having to write an automation.

    The gauge's percentage trails the real charge while the pack charges, so
    near the upper limit charging is paused for a few minutes and the window
    is decided on the voltage at rest instead (see rest.py).
    """

    config_entry: X120XConfigEntry

    def __init__(self, hass: HomeAssistant, entry: X120XConfigEntry) -> None:
        super().__init__(
            hass,
            _LOGGER,
            config_entry=entry,
            name=DOMAIN,
            update_interval=timedelta(
                seconds=entry.options.get(CONF_SCAN_INTERVAL, DEFAULT_SCAN_INTERVAL)
            ),
        )
        self.device = X120XDevice(
            i2c_bus=entry.data.get(CONF_I2C_BUS, DEFAULT_I2C_BUS),
            i2c_address=entry.data.get(CONF_I2C_ADDRESS, DEFAULT_I2C_ADDRESS),
            pld_pin=entry.data.get(CONF_PLD_PIN, DEFAULT_PLD_PIN),
            chg_pin=entry.data.get(CONF_CHG_PIN, DEFAULT_CHG_PIN),
            pld_bias=entry.options.get(CONF_PLD_BIAS, DEFAULT_PLD_BIAS),
            gpiochip=entry.data.get(CONF_GPIOCHIP) or None,
        )

        self.charging_switch_on = True
        self.charge_limit_min = DEFAULT_CHARGE_LIMIT_MIN
        self.charge_limit_max = DEFAULT_CHARGE_LIMIT_MAX
        # Latched side of the window: True while the pack is below the upper
        # limit and has not yet been told to stop.
        self._window_allows = True

        # The rest check: when the current one began, when the last one
        # ended (monotonic seconds), and its result.
        self._resting_since: float | None = None
        self._last_rest_at: float | None = None
        self.last_rest: RestCheck | None = None

        # A year of history for the statistics card, kept in .storage.
        self.long = LongHistory()
        self._store: Store[dict[str, Any]] = Store(
            hass, STORAGE_VERSION, f"{DOMAIN}.{entry.entry_id}.history"
        )
        self._last_ac: bool | None = None

        self.shutdown_enabled = False
        self.shutdown_below = DEFAULT_SHUTDOWN_BELOW
        self._started_at = time.monotonic()
        # When the pack was first seen on battery and at or below the threshold,
        # in this unbroken run; None whenever that is not the case.
        self._shutdown_armed_at: float | None = None
        self._shutdown_requested = False

    # --- Derived settings -----------------------------------------------------

    @property
    def low_battery_threshold(self) -> int:
        """Capacity below which the battery is reported as low."""
        return self.config_entry.options.get(CONF_LOW_BATTERY, DEFAULT_LOW_BATTERY)

    @property
    def effective_charge_limit_min(self) -> float:
        """Lower limit, never above the upper one."""
        return min(self.charge_limit_min, self.charge_limit_max)

    @property
    def charge_stop_voltage(self) -> float | None:
        """Rest voltage that stops charging; None for a window ending at 100%."""
        if self.charge_limit_max >= 100:
            return None
        return round(rest_voltage(self.charge_limit_max), 3)

    @property
    def rest_check_running(self) -> bool:
        """Whether charging is paused right now for a rest check."""
        return self._resting_since is not None

    # --- Lifecycle ------------------------------------------------------------

    async def async_open(self) -> None:
        """Claim the I2C bus and the GPIO lines."""
        try:
            await self.hass.async_add_executor_job(
                self.device.open, self.charging_switch_on
            )
        except X120XError as err:
            raise UpdateFailed(str(err)) from err

    async def async_close(self) -> None:
        """Release the hardware, re-enabling charging at the board default."""
        await self.async_save_history()
        await self.hass.async_add_executor_job(self.device.close)

    # --- Long history and statistics ------------------------------------------

    async def async_load_history(self) -> None:
        """Read the long history back from .storage."""
        try:
            self.long.load(await self._store.async_load())
        except Exception:  # noqa: BLE001 - a bad file must not stop the UPS
            _LOGGER.warning("X120X history could not be read; starting afresh", exc_info=True)

    async def async_save_history(self) -> None:
        """Write the long history now, the hour in progress included."""
        try:
            await self._store.async_save(self.long.as_dict())
            self.long.dirty = False
        except Exception:  # noqa: BLE001
            _LOGGER.warning("X120X history could not be saved", exc_info=True)

    def _save_history_soon(self) -> None:
        """Write once something worth it changed: an hour closed, an outage,
        a rest check. Not every reading: the SD card is not rewritten for
        nothing."""
        if self.long.dirty:
            self.long.dirty = False
            self._store.async_delay_save(self.long.as_dict, 30)

    async def async_stats(self, days: int) -> dict[str, Any]:
        """The statistics of the last days, for the card."""
        hours = self.long.all_hours()
        outages = [dict(o) for o in self.long.outages]
        rests = list(self.long.rests)
        window = (self.effective_charge_limit_min, self.charge_limit_max)
        tz = dt_util.get_default_time_zone()
        return await self.hass.async_add_executor_job(
            compute_stats, time.time(), days, hours, outages, rests, window, tz
        )

    def hours_for_export(self, days: int) -> list[dict[str, Any]]:
        """The hourly history of the last days."""
        since = time.time() - days * 86400
        return [h for h in self.long.all_hours() if h["t"] + 3600 > since]

    async def async_backfill_from_recorder(self) -> None:
        """Take the older history from Home Assistant's own recorder, once.

        The recorder keeps hourly statistics of the battery and voltage
        sensors for as long as Home Assistant has been running, and the state
        changes of the mains sensor for its purge window (ten days by
        default). That fills the statistics card from the first day instead
        of leaving it empty for weeks.
        """
        if self.long.backfilled:
            return
        try:
            from homeassistant.components.recorder import get_instance
            from homeassistant.components.recorder import history as rec_history
            from homeassistant.components.recorder.statistics import (
                statistics_during_period,
            )

            instance = get_instance(self.hass)
            await instance.async_db_ready
        except Exception:  # noqa: BLE001 - no recorder, nothing to take
            _LOGGER.debug("No recorder: the X120X history starts from now")
            return

        registry = er.async_get(self.hass)
        entry_id = self.config_entry.entry_id

        def entity(platform: str, key: str) -> str | None:
            return registry.async_get_entity_id(platform, DOMAIN, f"{entry_id}_{key}")

        cap_id = entity("sensor", "battery")
        volt_id = entity("sensor", "battery_voltage")
        ac_id = entity("binary_sensor", "ac_power")
        if cap_id is None:
            return
        start = dt_util.utcnow() - timedelta(days=LONG_DAYS)
        try:
            ids = {i for i in (cap_id, volt_id) if i}
            stats = await instance.async_add_executor_job(
                statistics_during_period,
                self.hass, start, None, ids, "hour", {"voltage": "V"}, {"mean", "min", "max"},
            )
            changes: dict[str, list[Any]] = {}
            if ac_id:
                changes = await instance.async_add_executor_job(
                    partial(
                        rec_history.state_changes_during_period,
                        self.hass, start, None, ac_id,
                        no_attributes=True, include_start_time_state=True,
                    )
                )
        except Exception:  # noqa: BLE001
            _LOGGER.warning("Could not read the older X120X history from the recorder", exc_info=True)
            return

        hours, outages = _history_from_recorder(
            stats.get(cap_id, []),
            stats.get(volt_id, []) if volt_id else [],
            changes.get(ac_id, []) if ac_id else [],
        )
        added = self.long.backfill(hours, outages)
        self.long.backfilled = True
        self.long.dirty = True
        self._save_history_soon()
        _LOGGER.info(
            "X120X history: %d hours and %d outages taken from the recorder",
            added, len(outages),
        )

    # --- Charge control -------------------------------------------------------

    async def async_set_charging_switch(self, allowed: bool) -> None:
        """Set the user's charge on/off intent."""
        self.charging_switch_on = allowed
        if allowed:
            # Re-arm the window, so switching charging back on takes effect
            # immediately instead of waiting for the pack to drain to the
            # lower limit.
            self._window_allows = True
        await self.async_request_refresh()

    async def async_set_charge_limit(self, *, minimum: float | None = None,
                                     maximum: float | None = None) -> None:
        """Move one end of the charge window."""
        if minimum is not None:
            self.charge_limit_min = max(CHARGE_LIMIT_FLOOR, minimum)
        if maximum is not None:
            self.charge_limit_max = max(CHARGE_LIMIT_FLOOR, maximum)

        # Re-arm the latch. Without this, widening the window would not take
        # effect: once charging has been stopped at the old upper limit, the
        # pack sits between the two limits, where neither branch of
        # _charge_target fires, so raising the upper limit would leave charging
        # off until the pack had drained all the way to the lower one. The next
        # evaluation latches it off again if the pack really is above the limit.
        self._window_allows = True
        # A check is due at once if the pack is near the new limit.
        self._last_rest_at = None
        await self.async_request_refresh()

    # --- Automatic shutdown ---------------------------------------------------

    @property
    def host_shutdown_available(self) -> bool:
        """Whether this installation can shut its own host down.

        Only a supervised install (Home Assistant OS, Supervised) has the
        hassio.host_shutdown action. In a container or a plain Python venv the
        integration can still announce the moment with an event, but switching
        the machine off is up to whatever is listening for it.
        """
        return self.hass.services.has_service("hassio", "host_shutdown")

    @property
    def shutdown_seconds_left(self) -> int | None:
        """Seconds until the shutdown, while one is counting down."""
        if self._shutdown_armed_at is None or self._shutdown_requested:
            return None
        elapsed = time.monotonic() - self._shutdown_armed_at
        return max(0, round(SHUTDOWN_CONFIRM_SECONDS - elapsed))

    async def async_set_shutdown(
        self, *, enabled: bool | None = None, below: float | None = None
    ) -> None:
        """Turn the automatic shutdown on or off, or move its threshold."""
        if enabled is not None:
            self.shutdown_enabled = enabled
        if below is not None:
            self.shutdown_below = min(SHUTDOWN_BELOW_MAX, max(SHUTDOWN_BELOW_MIN, below))
        # Any change starts the confirmation over: raising the threshold while
        # a countdown runs must not turn into an instant shutdown.
        self._disarm_shutdown()
        await self.async_request_refresh()

    def _disarm_shutdown(self) -> None:
        if self._shutdown_armed_at is not None and not self._shutdown_requested:
            _LOGGER.info("Automatic shutdown cancelled")
        self._shutdown_armed_at = None
        self._shutdown_requested = False
        persistent_notification.async_dismiss(self.hass, self._notification_id)

    @property
    def _notification_id(self) -> str:
        return f"{DOMAIN}_shutdown_{self.config_entry.entry_id}"

    def _evaluate_shutdown(self, data: X120XData) -> None:
        """Decide, on every sample, whether it is time to shut the host down.

        Three things must all be true, continuously, for a full minute: the
        feature is on, the mains are gone, and the pack is at or below the
        threshold. Mains coming back at any point -- even for one sample --
        cancels it. So does touching either setting.
        """
        if (
            not self.shutdown_enabled
            or data.ac_present
            or data.capacity > self.shutdown_below
        ):
            if self._shutdown_armed_at is not None:
                self._disarm_shutdown()
            return

        now = time.monotonic()
        if now - self._started_at < SHUTDOWN_STARTUP_GRACE_SECONDS:
            return
        if self._shutdown_requested:
            return

        if self._shutdown_armed_at is None:
            self._shutdown_armed_at = now
            _LOGGER.warning(
                "On battery at %.0f%% (threshold %.0f%%): shutting the host down "
                "in %s seconds unless mains power returns",
                data.capacity,
                self.shutdown_below,
                SHUTDOWN_CONFIRM_SECONDS,
            )
            persistent_notification.async_create(
                self.hass,
                (
                    f"The UPS is on battery at {data.capacity:.0f}%, at or below "
                    f"the {self.shutdown_below:.0f}% threshold. The Raspberry Pi "
                    f"will be shut down in {SHUTDOWN_CONFIRM_SECONDS} seconds "
                    "unless mains power returns.\n\n"
                    "To stop it, turn off **Shutdown on low battery** on the UPS "
                    "device."
                ),
                title="UPS: shutting down soon",
                notification_id=self._notification_id,
            )
            return

        if now - self._shutdown_armed_at < SHUTDOWN_CONFIRM_SECONDS:
            return

        self._shutdown_requested = True
        self.hass.async_create_task(self._async_shutdown(data))

    async def _async_shutdown(self, data: X120XData) -> None:
        """Announce the shutdown, then carry it out where that is possible."""
        # The event goes out first and always: on an install that cannot shut
        # its own host down, an automation listening for it is the only way the
        # machine gets switched off in time.
        self.hass.bus.async_fire(
            EVENT_SHUTDOWN,
            {
                "entry_id": self.config_entry.entry_id,
                "capacity": data.capacity,
                "voltage": data.voltage,
                "threshold": self.shutdown_below,
            },
        )

        if not self.host_shutdown_available:
            _LOGGER.error(
                "Battery at %.0f%%: the host should be shut down now, but this "
                "installation has no hassio.host_shutdown action. The %s event "
                "has been fired for an automation to act on",
                data.capacity,
                EVENT_SHUTDOWN,
            )
            persistent_notification.async_create(
                self.hass,
                (
                    f"The battery is at {data.capacity:.0f}% and the Raspberry Pi "
                    "should be shut down now, but this installation type cannot "
                    "shut its own host down. An `x120x_shutdown` event has been "
                    "fired: an automation can react to it."
                ),
                title="UPS: shutdown not possible",
                notification_id=self._notification_id,
            )
            return

        _LOGGER.warning(
            "Battery at %.0f%% on battery power: shutting the host down",
            data.capacity,
        )
        self.long.mark_shutdown()
        self.long.flush_minute()
        await self.async_save_history()
        await self.hass.services.async_call("hassio", "host_shutdown", blocking=False)

    def _record(self, data: X120XData) -> None:
        """Feed the long history: the reading, and any outage it starts or ends."""
        now = time.time()
        h = self.long
        if self._last_ac is None:
            h.resume(now, data.capacity, data.voltage, data.ac_present)
        elif data.ac_present != self._last_ac:
            if data.ac_present:
                h.outage_end(now, data.capacity, data.voltage)
            else:
                h.outage_start(now, data.capacity, data.voltage)
        self._last_ac = data.ac_present
        h.outage_sample(now, data.capacity, data.voltage, data.ac_present)
        h.add_sample(now, data.capacity, data.voltage, data.ac_present, data.is_charging)
        self._save_history_soon()

    def _charge_target(self, capacity: float, voltage: float) -> bool:
        """Decide whether charging is allowed.

        Reaching the top on the gauge is a late stop, since the gauge trails
        the pack while it charges: the rest check usually stops it first.
        The way back down needs both the gauge and the voltage at the lower
        limit; with charging off the voltage is a rest voltage, and the gauge
        may still be catching up.
        """
        low = self.effective_charge_limit_min
        if capacity >= self.charge_limit_max:
            self._window_allows = False
        elif capacity <= low and rest_capacity(voltage) <= low:
            self._window_allows = True
        return self.charging_switch_on and self._window_allows

    def _rest_check_due(self, now: float, target: bool, data: X120XData) -> bool:
        """Whether to pause charging and read the rest voltage now.

        Only while the pack really charges on the mains, and only once the
        voltage under charge reads the upper limit: it reads above the rest
        voltage, so below that the pack is surely short of the limit. A window
        that ends at 100% is left to the charger, which ends a full charge.
        """
        return (
            target
            and self.device.charging_allowed
            and data.ac_present
            and self.charge_limit_max < 100
            and data.capacity < 99
            and rest_capacity(data.voltage) >= self.charge_limit_max
            and (
                self._last_rest_at is None
                or now - self._last_rest_at >= REST_EVERY_SECONDS
            )
        )

    def _rest_step(self, target: bool, data: X120XData) -> bool:
        """Run the rest check; return the charge target, which it may end."""
        now = time.monotonic()
        if self._resting_since is not None:
            if not target or not data.ac_present:
                self._resting_since = None  # the switch, window or mains came first
            elif now - self._resting_since >= REST_DURATION_SECONDS:
                self._resting_since = None
                self._last_rest_at = now
                estimate = rest_capacity(data.voltage)
                stop = estimate >= self.charge_limit_max
                self.last_rest = RestCheck(
                    at=dt_util.utcnow(),
                    voltage=data.voltage,
                    capacity=round(estimate, 2),
                    gauge=data.capacity,
                    stopped=stop,
                )
                self.long.add_rest(
                    {
                        "at": time.time(),
                        "voltage": data.voltage,
                        "capacity": round(estimate, 2),
                        "gauge": data.capacity,
                        "stopped": stop,
                    }
                )
                _LOGGER.info(
                    "Rest check: %.3f V is about %.1f%% (gauge %.1f%%, limit %.0f%%): %s",
                    data.voltage,
                    estimate,
                    data.capacity,
                    self.charge_limit_max,
                    "charge stopped" if stop else "charging on",
                )
                if stop:
                    self._window_allows = False
                    target = False
        elif self._rest_check_due(now, target, data):
            self._resting_since = now
            _LOGGER.debug(
                "Rest check started at %.3f V (gauge %.1f%%)", data.voltage, data.capacity
            )
        return target

    # --- Polling --------------------------------------------------------------

    async def _async_update_data(self) -> X120XData:
        try:
            data = await self.hass.async_add_executor_job(self.device.read)
        except X120XError as err:
            raise UpdateFailed(str(err)) from err

        target = self._rest_step(
            self._charge_target(data.capacity, data.voltage), data
        )
        # The pin is off during a rest check too; the window still allows
        # charging then, and that is what the entities show.
        pin = target and self._resting_since is None
        if pin != self.device.charging_allowed:
            _LOGGER.debug(
                "Charge pin: %s at %.1f%% %.3f V (window %.0f-%.0f%%, switch %s, rest check %s)",
                "charging" if pin else "stopped",
                data.capacity,
                data.voltage,
                self.effective_charge_limit_min,
                self.charge_limit_max,
                "on" if self.charging_switch_on else "off",
                "running" if self._resting_since is not None else "no",
            )
            try:
                await self.hass.async_add_executor_job(self.device.set_charging, pin)
            except X120XError as err:
                raise UpdateFailed(str(err)) from err
        data = replace(data, charging_allowed=target)

        self._record(data)
        self._evaluate_shutdown(data)
        return data


def _row_time(row: dict[str, Any]) -> float:
    start = row["start"]
    return start.timestamp() if isinstance(start, datetime) else float(start)


def _history_from_recorder(
    cap_rows: list[dict[str, Any]],
    volt_rows: list[dict[str, Any]],
    ac_states: list[Any],
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Hours and outages, as the long history keeps them, from the recorder."""
    volts = {int(_row_time(r)): r for r in volt_rows}
    caps: dict[int, dict[str, Any]] = {}
    for r in cap_rows:
        if r.get("mean") is not None:
            caps[int(_row_time(r))] = r

    # Outages from the mains sensor: off is no mains, unknown is a gap.
    outages: list[dict[str, Any]] = []
    current: dict[str, Any] | None = None
    last_t = None
    for state in ac_states:
        t = state.last_changed.timestamp()
        if state.state == "off" and current is None:
            current = {"start": t, "end": None, "last_seen": t, "shutdown": False}
        elif state.state in ("on", "unavailable", "unknown") and current is not None:
            current["end"] = t if state.state == "on" else (last_t or t)
            outages.append(current)
            current = None
        last_t = t
    if current is not None:
        current["end"] = current["last_seen"]
        outages.append(current)

    def cap_at(t: float, key: str = "mean") -> float:
        row = caps.get(int(t) // 3600 * 3600)
        return float(row[key]) if row and row.get(key) is not None else 0.0

    for o in outages:
        o["cap_start"] = cap_at(o["start"], "max")
        o["cap_end"] = cap_at(o["end"], "min")
        o["cap_min"] = min(o["cap_start"], o["cap_end"]) if o["cap_end"] else o["cap_start"]
        o["v_start"] = o["v_end"] = 0

    hours: list[dict[str, Any]] = []
    prev: tuple[int, float] | None = None
    for t in sorted(caps):
        r = caps[t]
        v = volts.get(t, {})
        c = float(r["mean"])
        on_battery = 0.0
        for o in outages:
            on_battery += max(0.0, min(o["end"], t + 3600) - max(o["start"], t))
        up = down = 0.0
        if prev and prev[0] == t - 3600:
            d = c - prev[1]
            if d >= 0.5:
                up = d
            elif d <= -0.5:
                down = -d
        prev = (t, c)
        hours.append(
            {
                "t": t, "c": round(c, 2),
                "cn": round(float(r.get("min") if r.get("min") is not None else c), 2),
                "cx": round(float(r.get("max") if r.get("max") is not None else c), 2),
                "v": round(float(v.get("mean") or 0), 3),
                "vn": round(float(v.get("min") or v.get("mean") or 0), 3),
                "vx": round(float(v.get("max") or v.get("mean") or 0), 3),
                "m": 60, "b": min(60, round(on_battery / 60)), "g": 0,
                "u": round(up, 2), "d": round(down, 2),
            }
        )
    return hours, outages
