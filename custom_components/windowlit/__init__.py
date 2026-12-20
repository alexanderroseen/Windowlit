from pathlib import Path
from homeassistant.components.http import StaticPathConfig
from homeassistant.components.frontend import add_extra_js_url
from homeassistant.components import panel_custom
from homeassistant.helpers.storage import Store
from .const import DOMAIN, STORAGE_KEY, STORAGE_VERSION, URL_BAS, URL_VER, KORT
from .store import Lager
from . import websocket, files, osm, dataomrade


def _version(www):
    try:
        return max(int(f.stat().st_mtime) for f in www.rglob("*") if f.is_file())
    except (OSError, ValueError):
        return 0


async def async_setup(hass, config):
    return True


async def async_setup_entry(hass, entry):
    if DOMAIN not in hass.data:
        store = Store(hass, STORAGE_VERSION, STORAGE_KEY)
        hass.data[DOMAIN] = {"lager": Lager(await store.async_load(), store.async_save)}
        www = Path(__file__).parent / "www"


        v = await hass.async_add_executor_job(_version, www)
        base = f"{URL_VER}/{v}"
        await hass.http.async_register_static_paths([StaticPathConfig(URL_BAS, str(www), False), StaticPathConfig(base, str(www), True)])
        for fil in KORT.values():
            add_extra_js_url(hass, f"{base}/{fil}")
        try:
            await panel_custom.async_register_panel(
                hass, webcomponent_name="windowlit-panel", frontend_url_path="windowlit", module_url=f"{base}/windowlit/panel.js",
                sidebar_title="Windowlit", sidebar_icon="mdi:home-city-outline", require_admin=False, config={}, embed_iframe=False)
        except ValueError:
            pass
        websocket.registrera(hass)
        files.registrera(hass)
        osm.registrera(hass)
        await dataomrade.register(hass)
    return True


async def async_unload_entry(hass, entry):
    return True
