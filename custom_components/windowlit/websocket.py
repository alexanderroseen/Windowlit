import functools
import logging
import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import callback
from homeassistant.helpers.dispatcher import async_dispatcher_connect, async_dispatcher_send
from .const import DOMAIN
from .store import AccessDenied, Conflict, NotAllowed

SIGNAL = DOMAIN + "_changed"   # with the key that changed, or None: all of them
READ_ONLY = "system-read-only"   # Home Assistant's group for accounts that may look and not touch (auth/const.py)
_LOGGER = logging.getLogger(__name__)


def add_command(hass, handler, name, old, schema=None):
    """Register a command. `old` is its name up to 0.2.5: open pages keep their old code until they are reloaded."""
    for n in (name, old):
        websocket_api.async_register_command(
            hass, "windowlit/" + n, handler,
            websocket_api.BASE_COMMAND_MESSAGE_SCHEMA.extend({vol.Required("type"): "windowlit/" + n, **(schema or {})}))


def _refuse(connection, msg, err):
    """"unauthorized" is what Home Assistant's own commands answer, and what the card turns into "Only an admin can change this"."""
    connection.send_error(msg["id"], "unauthorized" if isinstance(err, NotAllowed) else "denied", str(err))


def _only_looks(user):
    """An account that Home Assistant lets read and nothing else. It may not save the keys that are open to the family either."""
    groups = [g.id for g in user.groups]
    return not user.is_admin and bool(groups) and all(g == READ_ONLY for g in groups)


def changes(handler):
    """A command that changes something: only while Windowlit runs, and whoever tried is told why it did not work.
    Reading goes on after Windowlit is switched off or removed. "unknown_command" would make open pages save in Home Assistant's own storage instead."""
    @functools.wraps(handler)
    async def run(hass, connection, msg):
        if not hass.data[DOMAIN]["active"]:
            connection.send_error(msg["id"], "not_loaded", "Windowlit is not running: nothing was saved")
            return
        try:
            await handler(hass, connection, msg)
        except AccessDenied as e:
            _refuse(connection, msg, e)
        except Conflict as e:
            connection.send_error(msg["id"], "conflict", str(e))
        except OSError as e:
            _LOGGER.error("Windowlit could not save: %s", e)
            connection.send_error(msg["id"], "not_saved", "Could not save: the disk is full or Home Assistant may not write to it. Nothing was changed")
    return run


def register(hass):
    key = {vol.Required("key"): str}
    add_command(hass, _read, "read", "las", key)
    add_command(hass, _write, "write", "skriv", {**key, vol.Required("value"): object, vol.Optional("version"): str})
    add_command(hass, _subscribe, "subscribe", "folj", key)
    add_command(hass, _options, "options", "val")
    add_command(hass, _list, "list", "lista")
    add_command(hass, _delete, "delete", "radera", key)
    add_command(hass, _export, "export", "exportera")
    add_command(hass, _import, "import", "importera", {vol.Required("keys"): dict, vol.Optional("mode", default="missing"): str})


def _reply(storage, key_name):
    there = storage.exists(key_name)
    return {"value": storage.read(key_name), "version": storage.version(key_name), "exists": there, "finns": there}   # "finns": the name up to 0.2.5


@websocket_api.async_response
async def _read(hass, connection, msg):
    try:
        connection.send_result(msg["id"], _reply(hass.data[DOMAIN]["lager"], msg["key"]))
    except AccessDenied as e:
        _refuse(connection, msg, e)


@websocket_api.async_response
@changes
async def _write(hass, connection, msg):
    if _only_looks(connection.user):
        raise NotAllowed("This account may only read")
    await hass.data[DOMAIN]["lager"].write(msg["key"], msg["value"], connection.user.is_admin, msg.get("version"))
    connection.send_result(msg["id"], {})
    async_dispatcher_send(hass, SIGNAL, msg["key"])


@callback
def _subscribe(hass, connection, msg):
    storage, key_name = hass.data[DOMAIN]["lager"], msg["key"]
    try:
        first = _reply(storage, key_name)
    except AccessDenied as e:
        _refuse(connection, msg, e)
        return

    @callback
    def changed(k):
        if k is None or k == key_name:
            connection.send_message(websocket_api.event_message(msg["id"], _reply(storage, key_name)))

    connection.subscriptions[msg["id"]] = async_dispatcher_connect(hass, SIGNAL, changed)
    connection.send_result(msg["id"])
    connection.send_message(websocket_api.event_message(msg["id"], first))


@websocket_api.async_response
async def _options(hass, connection, msg):
    from .options import clean
    entries = hass.config_entries.async_entries(DOMAIN)
    connection.send_result(msg["id"], clean(entries[0].options if entries else None))


def _admin_only(connection, msg):
    if connection.user.is_admin:
        return True
    _refuse(connection, msg, NotAllowed("Only administrators can see this"))
    return False


@websocket_api.async_response
async def _list(hass, connection, msg):
    if _admin_only(connection, msg):
        s = hass.data[DOMAIN]["lager"]
        connection.send_result(msg["id"], {"keys": s.keys(), "deleted": s.deleted()})


@websocket_api.async_response
@changes
async def _delete(hass, connection, msg):
    await hass.data[DOMAIN]["lager"].delete(msg["key"], connection.user.is_admin)
    connection.send_result(msg["id"], {})
    async_dispatcher_send(hass, SIGNAL, msg["key"])


@websocket_api.async_response
async def _export(hass, connection, msg):
    if _admin_only(connection, msg):
        connection.send_result(msg["id"], hass.data[DOMAIN]["lager"].export_all())


@websocket_api.async_response
@changes
async def _import(hass, connection, msg):
    res = await hass.data[DOMAIN]["lager"].import_all(msg["keys"], msg["mode"], connection.user.is_admin)
    connection.send_result(msg["id"], res)
    for k in res["imported"]:
        async_dispatcher_send(hass, SIGNAL, k)
