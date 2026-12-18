import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import callback
from homeassistant.helpers.dispatcher import async_dispatcher_connect, async_dispatcher_send
from .const import DOMAIN
from .store import AccessDenied

SIGNAL = DOMAIN + "_andrad"


def register(hass):
    websocket_api.async_register_command(hass, _read)
    websocket_api.async_register_command(hass, _write)
    websocket_api.async_register_command(hass, _subscribe)
    websocket_api.async_register_command(hass, _options)
    websocket_api.async_register_command(hass, _list)
    websocket_api.async_register_command(hass, _delete)
    websocket_api.async_register_command(hass, _export)
    websocket_api.async_register_command(hass, _import)


def _reply(storage, key_name):
    return {"value": storage.read(key_name), "finns": storage.exists(key_name)}


@websocket_api.websocket_command({vol.Required("type"): "windowlit/las", vol.Required("key"): str})
@websocket_api.async_response
async def _read(hass, connection, msg):
    try:
        connection.send_result(msg["id"], _reply(hass.data[DOMAIN]["lager"], msg["key"]))
    except AccessDenied as e:
        connection.send_error(msg["id"], "nekad", str(e))


@websocket_api.websocket_command({vol.Required("type"): "windowlit/skriv", vol.Required("key"): str, vol.Required("value"): object})
@websocket_api.async_response
async def _write(hass, connection, msg):
    try:
        await hass.data[DOMAIN]["lager"].write(msg["key"], msg["value"], connection.user.is_admin)
        connection.send_result(msg["id"], {})
        async_dispatcher_send(hass, SIGNAL, msg["key"])
    except AccessDenied as e:
        connection.send_error(msg["id"], "nekad", str(e))


@websocket_api.websocket_command({vol.Required("type"): "windowlit/folj", vol.Required("key"): str})
@callback
def _subscribe(hass, connection, msg):
    storage, key_name = hass.data[DOMAIN]["lager"], msg["key"]
    try:
        first = _reply(storage, key_name)
    except AccessDenied as e:
        connection.send_error(msg["id"], "nekad", str(e))
        return

    @callback
    def changed(k):
        if k == key_name:
            connection.send_message(websocket_api.event_message(msg["id"], _reply(storage, key_name)))

    connection.subscriptions[msg["id"]] = async_dispatcher_connect(hass, SIGNAL, changed)
    connection.send_result(msg["id"])
    connection.send_message(websocket_api.event_message(msg["id"], first))


@websocket_api.websocket_command({vol.Required("type"): "windowlit/val"})
@websocket_api.async_response
async def _options(hass, connection, msg):
    from .options import clean
    entries = hass.config_entries.async_entries(DOMAIN)
    connection.send_result(msg["id"], clean(entries[0].options if entries else None))


def _admin_only(connection, msg):
    if connection.user.is_admin:
        return True
    connection.send_error(msg["id"], "nekad", "bara admin")
    return False


@websocket_api.websocket_command({vol.Required("type"): "windowlit/lista"})
@websocket_api.async_response
async def _list(hass, connection, msg):
    if _admin_only(connection, msg):
        s = hass.data[DOMAIN]["lager"]
        connection.send_result(msg["id"], {"keys": s.keys(), "deleted": s.deleted()})


@websocket_api.websocket_command({vol.Required("type"): "windowlit/radera", vol.Required("key"): str})
@websocket_api.async_response
async def _delete(hass, connection, msg):
    try:
        await hass.data[DOMAIN]["lager"].delete(msg["key"], connection.user.is_admin)
        connection.send_result(msg["id"], {})
        async_dispatcher_send(hass, SIGNAL, msg["key"])
    except AccessDenied as e:
        connection.send_error(msg["id"], "nekad", str(e))


@websocket_api.websocket_command({vol.Required("type"): "windowlit/exportera"})
@websocket_api.async_response
async def _export(hass, connection, msg):
    if _admin_only(connection, msg):
        connection.send_result(msg["id"], hass.data[DOMAIN]["lager"].export_all())


@websocket_api.websocket_command({vol.Required("type"): "windowlit/importera", vol.Required("keys"): dict, vol.Optional("mode", default="saknade"): str})
@websocket_api.async_response
async def _import(hass, connection, msg):
    try:
        res = await hass.data[DOMAIN]["lager"].import_all(msg["keys"], msg["mode"], connection.user.is_admin)
        connection.send_result(msg["id"], res)
        for k in res["importerade"]:
            async_dispatcher_send(hass, SIGNAL, k)
    except AccessDenied as e:
        connection.send_error(msg["id"], "nekad", str(e))


registrera = register
