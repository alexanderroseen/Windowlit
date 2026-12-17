"""WebSocket-kommandon: windowlit/las, windowlit/skriv, windowlit/folj (behörighet per nyckel i store.py).
`finns` = nyckeln har skrivits här; annars läser kortet HA:s system data (övergången, se fn/halager.js)."""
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


# Befintlig import i __init__.py.
registrera = register
