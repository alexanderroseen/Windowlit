"""Windowlit: serverar kortets filer, registrerar korten och ger lagring med behörighet per nyckel."""
from pathlib import Path
from homeassistant.components.http import StaticPathConfig
from homeassistant.components.frontend import add_extra_js_url
from homeassistant.components import panel_custom
from homeassistant.helpers.storage import Store
from .const import DOMAIN, STORAGE_KEY, STORAGE_VERSION, URL_BAS, KORT
from .store import Lager
from . import websocket, filer, osm


async def async_setup(hass, config):
    return True


async def async_setup_entry(hass, entry):
    if DOMAIN not in hass.data:
        store = Store(hass, STORAGE_VERSION, STORAGE_KEY)
        hass.data[DOMAIN] = {"lager": Lager(await store.async_load(), store.async_save)}
        www = Path(__file__).parent / "www"
        await hass.http.async_register_static_paths([StaticPathConfig(URL_BAS, str(www), False)])
        for fil in KORT.values():   # KIO-1: ?v= ur filens ändringstid, så att även en kiosk-webbläsare som sparar hårt hämtar ny kod
            try:
                v = int((www / fil).stat().st_mtime)
            except OSError:
                v = 0
            add_extra_js_url(hass, f"{URL_BAS}/{fil}?v={v}")
        try:   # sidomenyn: hela 3D-modellen som egen panel (samma kort, ingen dashboard behövs)
            await panel_custom.async_register_panel(
                hass, webcomponent_name="windowlit-panel", frontend_url_path="windowlit", module_url=f"{URL_BAS}/windowlit/panel.js",
                sidebar_title="Windowlit", sidebar_icon="mdi:home-city-outline", require_admin=False, config={}, embed_iframe=False)
        except ValueError:   # panelen finns redan (omladdning)
            pass
        websocket.registrera(hass)
        filer.registrera(hass)
        osm.registrera(hass)
    return True


async def async_unload_entry(hass, entry):
    return True
