"""Actions for automations: show a room, show a message, start the screensaver, show a theme.

They only show something on a screen and never control anything in the home. A screen is a browser that has been given a name in its own
settings (fn/screen-actions.js); one without a name is never told anything. Nothing is saved here: a screen says its name when it connects."""
from datetime import timedelta
import logging
import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import SupportsResponse, callback
from homeassistant.exceptions import ServiceValidationError, Unauthorized
from homeassistant.helpers import area_registry, config_validation as cv
from .const import DOMAIN
from .websocket import _only_looks

NAME_MAX, KNOWN_MAX = 40, 200
THEMES = ("graphite", "focus", "focus-green", "neon", "birch", "terracotta", "sketch", "aurora", "gold", "watercolour", "cardmodel", "glass", "cartoon", "bridge", "own")   # fn/themes.js; tests/theme-evening.test.mjs compares them
CHOSEN = "chosen"   # back to the theme that is chosen on the screen
_LOGGER = logging.getLogger(__name__)


def _text(longest):
    return vol.All(cv.string, str.strip, vol.Length(min=1, max=longest))


_SCREEN = {vol.Optional("screen"): vol.All(cv.ensure_list, [_text(NAME_MAX)])}
SCHEMAS = {
    "show_room": vol.Schema({vol.Required("room"): _text(200), **_SCREEN}),
    # From ten seconds: nobody hears or reads a message in less. The screen gives a long one more time than that.
    "show_message": vol.Schema({vol.Required("message"): _text(500), vol.Optional("title"): _text(100),
                                vol.Optional("duration"): vol.All(vol.Coerce(int), vol.Range(min=10, max=3600)), **_SCREEN}),
    "start_screensaver": vol.Schema(_SCREEN),
    # The theme is looked up in the action: an unknown one is told which there are.
    "set_theme": vol.Schema({vol.Required("theme"): _text(40), vol.Optional("duration"): vol.All(
        cv.positive_time_period, vol.Range(min=timedelta(seconds=10), max=timedelta(days=7))), **_SCREEN}),
}


def _no(key, text, **values):
    return ServiceValidationError(text.format(**values), translation_domain=DOMAIN, translation_key=key, translation_placeholders=values)


class Screens:
    """The screens that are open now, and the names that have been open since Home Assistant started."""
    def __init__(self):
        self.open, self.known = {}, {}

    def add(self, name, send):
        own = object()
        self.open[own] = (name, send)
        self.known.pop(name.casefold(), None)   # the one that was here last is last
        self.known[name.casefold()] = name
        while len(self.known) > KNOWN_MAX:
            self.known.pop(next(iter(self.known)))
        return lambda: self.open.pop(own, None)

    def find(self, names):
        """The open screens with these names, all of them without a name. A name nobody has had is a mistake, a screen that is switched off is not:
        an automation goes on with its next step."""
        now = {name.casefold() for name, _ in self.open.values()}
        wanted = {n.casefold(): n for n in names or ()}
        for key, name in wanted.items():
            if key not in now and key not in self.known:
                there = sorted({*self.known.values()}, key=str.casefold)
                if not there:
                    raise _no("no_screens", "There is no screen called {screen}. No screen has been given a name yet: do that in Windowlit's settings "
                              "on the screen itself, under Screensaver.", screen=name)
                raise _no("unknown_screen", "There is no screen called {screen}. These have a name: {screens}.", screen=name, screens=", ".join(there))
        return [(name, send) for name, send in self.open.values() if not wanted or name.casefold() in wanted]


def _area(hass, room):
    """An area by its id, its name or another name it has."""
    areas = area_registry.async_get(hass)
    found = areas.async_get_area(room) or areas.async_get_area_by_name(room)
    if not found:
        found = next(iter(areas.async_get_areas_by_alias(room)), None)
    if not found:
        raise _no("unknown_room", "There is no room called {room}. Choose one of the areas in Home Assistant.", room=room)
    return found


def _theme(theme):
    """What the screen is told: the id of a theme, or nothing for the one that is chosen there."""
    found = theme.casefold()
    if found not in (*THEMES, CHOSEN):
        raise _no("unknown_theme", "There is no theme called {theme}. Choose one of these: {themes}.", theme=theme, themes=", ".join((*THEMES, CHOSEN)))
    return "" if found == CHOSEN else found


def register_actions(hass):
    """The actions. They are there as long as Home Assistant runs, so that an automation that uses one can always be opened and saved."""
    async def act(call):
        user = await hass.auth.async_get_user(call.context.user_id) if call.context.user_id else None
        if user and _only_looks(user):
            raise Unauthorized(context=call.context)
        running = hass.data.get(DOMAIN) or {}
        if not running.get("active") or "screens" not in running:
            raise _no("not_running", "Windowlit is not running: nothing was shown.")
        told = {"action": call.service}
        if call.service == "show_room":
            area = _area(hass, call.data["room"])
            told |= {"area": area.id, "name": area.name}
        elif call.service == "set_theme":
            told["theme"] = _theme(call.data["theme"])
            if told["theme"] and "duration" in call.data:
                told["duration"] = int(call.data["duration"].total_seconds())
        else:
            told |= {k: call.data[k] for k in ("message", "title", "duration") if k in call.data}
        screens = running["screens"].find(call.data.get("screen"))
        for _, send in screens:
            send(told)
        if not screens:
            _LOGGER.warning("%s.%s: no screen with a name is open, so nothing was shown", DOMAIN, call.service)
        return {"screens": sorted({name for name, _ in screens}, key=str.casefold)} if call.return_response else None

    for name, schema in SCHEMAS.items():
        hass.services.async_register(DOMAIN, name, act, schema=schema, supports_response=SupportsResponse.OPTIONAL)


def register(hass):
    hass.data[DOMAIN].setdefault("screens", Screens())
    websocket_api.async_register_command(hass, _screen)


@websocket_api.websocket_command({vol.Required("type"): "windowlit/screen", vol.Required("name"): _text(NAME_MAX)})
@callback
def _screen(hass, connection, msg):
    """This page is on the screen with this name, and wants to hear what automations show there. Every account may: a wall tablet often has one that only reads."""
    def send(told):
        connection.send_message(websocket_api.event_message(msg["id"], told))
    connection.subscriptions[msg["id"]] = hass.data[DOMAIN]["screens"].add(msg["name"], send)
    connection.send_result(msg["id"])
