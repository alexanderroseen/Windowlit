"""Windowlit: serverar kortets filer, registrerar korten och ger lagring med behörighet per nyckel."""
from pathlib import Path
from homeassistant.components.http import StaticPathConfig
from homeassistant.components.frontend import add_extra_js_url
from homeassistant.helpers.storage import Store
from .const import DOMAIN, STORAGE_KEY, STORAGE_VERSION, URL_BAS, KORT
from .store import Lager
from . import websocket


async def async_setup(hass, config):
    return True


async def async_setup_entry(hass, entry):
    if DOMAIN not in hass.data:
        store = Store(hass, STORAGE_VERSION, STORAGE_KEY)
        hass.data[DOMAIN] = {"lager": Lager(await store.async_load(), store.async_save)}
        www = Path(__file__).parent / "www"
        await hass.http.async_register_static_paths([StaticPathConfig(URL_BAS, str(www), False)])
        for fil in KORT.values():
            add_extra_js_url(hass, f"{URL_BAS}/{fil}")
        websocket.registrera(hass)
    return True


async def async_unload_entry(hass, entry):
    return True
