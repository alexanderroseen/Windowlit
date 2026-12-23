import logging
import time
from pathlib import Path
from aiohttp import web
from homeassistant.components.http import HomeAssistantView, StaticPathConfig
from homeassistant.components.frontend import add_extra_js_url
from homeassistant.components import panel_custom
from homeassistant.helpers.storage import Store
from .const import DOMAIN, STORAGE_KEY, STORAGE_VERSION, URL_BAS, URL_VER, KORT
from .store import Storage
from . import websocket, files, osm, data_area


_LOGGER = logging.getLogger(__name__)


def _version(www):
    try:
        return max(int(f.stat().st_mtime) for f in www.rglob("*") if f.is_file())
    except (OSError, ValueError):
        return 0


class EarlierVersion(HomeAssistantView):
    """Pages opened before an update still ask for files under the earlier version's address: give them the current file, never cached."""
    url = URL_VER + "/{version:[0-9]+}/{path:.+}"
    name = "windowlit:earlier_version"
    requires_auth = False

    def __init__(self, hass, root):
        self.hass, self.root = hass, root

    async def get(self, request, version, path):
        return await self.hass.async_add_executor_job(self._file, path)

    def _file(self, path):
        try:
            base = self.root.resolve()
            f = (base / path).resolve()
            if f.is_file() and f.is_relative_to(base):
                return web.FileResponse(f, headers={"Cache-Control": "no-store"})
        except (OSError, ValueError):
            pass
        return web.Response(status=404)


async def _reload_open_screens(hass, entry, version):
    """After an update: ask open 3D views to reload once nobody is using them, through the same key as the button in the card's settings."""
    if not entry or entry.data.get("version") == version:
        return
    try:
        await hass.data[DOMAIN]["lager"].write("sg_ladda_om", {"t": int(time.time() * 1000)}, True)
    except OSError as err:
        _LOGGER.warning("Open screens were not told about the update: %s", err)
        return
    hass.config_entries.async_update_entry(entry, data={**entry.data, "version": version})


async def async_setup(hass, config):
    return True


async def async_setup_entry(hass, entry):
    if DOMAIN not in hass.data:
        store = Store(hass, STORAGE_VERSION, STORAGE_KEY)
        hass.data[DOMAIN] = {"lager": Storage(await store.async_load(), store.async_save)}
        www = Path(__file__).parent / "www"
        v = await hass.async_add_executor_job(_version, www)
        base = f"{URL_VER}/{v}"
        await hass.http.async_register_static_paths([StaticPathConfig(URL_BAS, str(www), False), StaticPathConfig(base, str(www), True)])
        hass.http.register_view(EarlierVersion(hass, www))
        for fil in KORT.values():
            add_extra_js_url(hass, f"{base}/{fil}")
        try:
            await panel_custom.async_register_panel(
                hass, webcomponent_name="windowlit-panel", frontend_url_path="windowlit", module_url=f"{base}/windowlit/panel.js",
                sidebar_title="Windowlit", sidebar_icon="mdi:home-city-outline", require_admin=False, config={}, embed_iframe=False)
        except ValueError:
            pass
        await _reload_open_screens(hass, entry, v)
        websocket.register(hass)
        files.register(hass)
        osm.register(hass)
        await data_area.register(hass)
    return True


async def async_unload_entry(hass, entry):
    return True
