"""Lamps that are turned off for a while and come back by themselves: the ones outside while somebody looks at the northern lights.

Kept on disk, so that they come back also when Home Assistant restarts in between. Only the lamps that were lit come back, as they were.
"""
import logging
import time

_LOGGER = logging.getLogger(__name__)
LONGEST = 180               # minutes
ONE_COLOUR = {"color_temp": "color_temp_kelvin", "hs": "hs_color", "rgb": "hs_color", "rgbw": "rgbw_color", "rgbww": "rgbww_color", "xy": "xy_color"}


def how(state):
    """What light.turn_on needs for the lamp to look the way it does now."""
    a, found = state.attributes, {}
    for k in ("brightness", ONE_COLOUR.get(a.get("color_mode")), "effect"):
        if k and a.get(k) not in (None, "off", "None"):
            found[k] = list(a[k]) if isinstance(a[k], (list, tuple)) else a[k]
    if "effect" in found:
        found = {k: v for k, v in found.items() if k in ("brightness", "effect")}
    return found


class LightsRest:
    def __init__(self, hass, store, later, clock=time.time):
        """later(seconds, job) calls job() then, and returns what cancels it."""
        self.hass, self.store, self.later, self.clock = hass, store, later, clock
        self.resting, self.cancel = {}, None        # lamp -> [when it comes back, how]

    async def start(self):
        kept = await self.store.async_load()
        self.resting = {e: v for e, v in (kept or {}).items() if isinstance(v, list) and len(v) == 2}
        self._plan()

    def _plan(self):
        if self.cancel:
            self.cancel()
            self.cancel = None
        if self.resting:
            self.cancel = self.later(max(1, min(v[0] for v in self.resting.values()) - self.clock()), self._due)

    async def _due(self):
        self.cancel = None
        await self.back()

    async def _write_down(self):
        """A full disk is no reason to leave a lamp dark: what is not written down is only lost if Home Assistant restarts."""
        try:
            await self.store.async_save(self.resting)
        except Exception as x:   # Home Assistant only writes it to the log, up to 2026.12
            _LOGGER.warning("The lamps that rest could not be saved: %s", x or type(x).__name__)

    async def rest(self, lamps, minutes, context=None):
        """Turns off the ones that are lit. Returns how many that was. A lamp that rests already keeps how it was before."""
        until, lit = self.clock() + minutes * 60, []
        for e in lamps:
            s = self.hass.states.get(e)
            if s and s.state == "on":
                self.resting[e] = [until, how(s)]
                lit.append(e)
        if lit:
            await self._write_down()       # before they go out: what is not written down does not come back
            self._plan()
            await self.hass.services.async_call("light", "turn_off", {"entity_id": lit}, blocking=True, context=context)
        return len(lit)

    async def back(self, everything=False, may=lambda lamp: True):
        """Lights those whose time has come. One that somebody has lit since is left as it is. may: whether the one who asks may light this lamp."""
        now = self.clock()
        due = {e: v for e, v in self.resting.items() if (everything or v[0] <= now + 1) and may(e)}
        for e in due:
            del self.resting[e]
        await self._write_down()
        self._plan()
        for e, (_, data) in due.items():
            s = self.hass.states.get(e)
            if s and s.state == "on":
                continue
            try:
                await self.hass.services.async_call("light", "turn_on", {"entity_id": e, **data}, blocking=False)
            except Exception as x:  # one lamp that says no must not keep the others dark
                _LOGGER.warning("%s could not be lit again: %s", e, x or type(x).__name__)
        return len(due)


def register(hass):
    import voluptuous as vol
    from homeassistant.auth.permissions.const import POLICY_CONTROL
    from homeassistant.components import websocket_api
    from homeassistant.helpers import config_validation as cv
    from homeassistant.helpers.event import async_call_later
    from homeassistant.helpers.start import async_at_started
    from homeassistant.helpers.storage import Store
    from .websocket import add_command, changes

    def later(seconds, job):
        async def run(_now):
            await job()
        return async_call_later(hass, seconds, run)

    rest = LightsRest(hass, Store(hass, 1, "windowlit.lights_rest", atomic_writes=True), later)

    async def _started(_hass):
        await rest.start()
    async_at_started(hass, _started)

    @websocket_api.async_response
    @changes
    async def _rest(hass, connection, msg):
        lamps = [e for e in msg["lamps"] if connection.user.permissions.check_entity(e, POLICY_CONTROL)]
        n = await rest.rest(lamps, msg["minutes"], connection.context(msg))
        connection.send_result(msg["id"], {"off": n})

    @websocket_api.async_response
    @changes
    async def _back(hass, connection, msg):
        connection.send_result(msg["id"], {"on": await rest.back(True, lambda e: connection.user.permissions.check_entity(e, POLICY_CONTROL))})

    add_command(hass, _rest, "lights_rest", "lights_rest_start",
                {vol.Required("lamps"): vol.All(cv.entities_domain("light"), vol.Length(min=1, max=200)), vol.Required("minutes"): vol.All(int, vol.Range(min=1, max=LONGEST))})
    add_command(hass, _back, "lights_rest_end", "lights_rest_stop")
