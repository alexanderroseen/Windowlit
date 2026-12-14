"""WebSocket-kommandon: windowlit/las, windowlit/skriv, windowlit/folj (behörighet per nyckel i store.py).
`finns` = nyckeln har skrivits här; annars läser kortet HA:s system data (övergången, se fn/halager.js)."""
import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import callback
from homeassistant.helpers.dispatcher import async_dispatcher_connect, async_dispatcher_send
from .const import DOMAIN
from .store import Nekad

SIGNAL = DOMAIN + "_andrad"


def registrera(hass):
    websocket_api.async_register_command(hass, _las)
    websocket_api.async_register_command(hass, _skriv)
    websocket_api.async_register_command(hass, _folj)


def _svar(lager, nyckel):
    return {"value": lager.las(nyckel), "finns": lager.finns(nyckel)}


@websocket_api.websocket_command({vol.Required("type"): "windowlit/las", vol.Required("key"): str})
@websocket_api.async_response
async def _las(hass, connection, msg):
    try:
        connection.send_result(msg["id"], _svar(hass.data[DOMAIN]["lager"], msg["key"]))
    except Nekad as e:
        connection.send_error(msg["id"], "nekad", str(e))


@websocket_api.websocket_command({vol.Required("type"): "windowlit/skriv", vol.Required("key"): str, vol.Required("value"): object})
@websocket_api.async_response
async def _skriv(hass, connection, msg):
    try:
        await hass.data[DOMAIN]["lager"].skriv(msg["key"], msg["value"], connection.user.is_admin)
        connection.send_result(msg["id"], {})
        async_dispatcher_send(hass, SIGNAL, msg["key"])
    except Nekad as e:
        connection.send_error(msg["id"], "nekad", str(e))


@websocket_api.websocket_command({vol.Required("type"): "windowlit/folj", vol.Required("key"): str})
@callback
def _folj(hass, connection, msg):
    lager, nyckel = hass.data[DOMAIN]["lager"], msg["key"]
    try:
        forsta = _svar(lager, nyckel)
    except Nekad as e:
        connection.send_error(msg["id"], "nekad", str(e))
        return

    @callback
    def andrad(k):
        if k == nyckel:
            connection.send_message(websocket_api.event_message(msg["id"], _svar(lager, nyckel)))

    connection.subscriptions[msg["id"]] = async_dispatcher_connect(hass, SIGNAL, andrad)
    connection.send_result(msg["id"])
    connection.send_message(websocket_api.event_message(msg["id"], forsta))
