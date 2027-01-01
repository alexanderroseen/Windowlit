import logging
import time
from functools import partial
from pathlib import Path
from aiohttp import web
from homeassistant.components.http import HomeAssistantView
from homeassistant.components.frontend import add_extra_js_url, async_remove_panel, remove_extra_js_url
from homeassistant.components import panel_custom
from homeassistant.exceptions import ConfigEntryError, ConfigEntryNotReady
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.storage import Store
from .const import DOMAIN, STORAGE_KEY, STORAGE_VERSION, URL_BAS, URL_VER, KORT
from .options import clean
from .store import NotSaved, Storage
from . import area_map, area_photo, area_weather, lights_rest, websocket, files, osm, data_area, diagnostics, screens


_LOGGER = logging.getLogger(__name__)
CACHE = "public, max-age=2678400"   # as Home Assistant's own static files
PACK_CODE_FROM = 1024   # bytes


def _version(www):
    try:
        return max(int(f.stat().st_mtime) for f in www.rglob("*") if f.is_file())
    except (OSError, ValueError):
        return 0


def _complete(www):
    """The first two files that a page asks for. Without them there is an empty page in the sidebar and nothing that says why."""
    return all((www / f).is_file() for f in (*KORT.values(), "windowlit/panel.js"))


class CodeFiles(HomeAssistantView):
    """The card's own files, packed for whoever reads gzip (data_area.reply). The address holds the version, so a browser may keep a file for a month.
    Pages opened before an update still ask under the earlier version's address: they get the current file, never cached. So does whoever asks for a
    file that is newer than the version: an update has been put in place and Home Assistant has not restarted yet."""
    url = URL_VER + "/{version:[0-9]+}/{path:.+}"
    extra_urls = [URL_BAS + "/{path:.+}"]   # without a version: the browser asks every time whether the file is the same
    name = "windowlit:code"
    requires_auth = False

    def __init__(self, hass, root, version):
        self.hass, self.root, self.version, self.kept = hass, root, version, {}

    async def get(self, request, path, version=None):
        return await self.hass.async_add_executor_job(self._file, path, version, request.headers)

    head = get

    def _file(self, path, version, headers):
        try:
            f = (self.root / path).resolve()
            if f.is_file() and f.is_relative_to(self.root):
                if version is None:
                    keep = "no-cache"
                else:
                    keep = CACHE if version == str(self.version) and int(f.stat().st_mtime) <= self.version else "no-store"
                return data_area.reply(f, headers, self.kept, {"Cache-Control": keep}, types=tuple(data_area.TYPES), least=PACK_CODE_FROM)
        except (OSError, ValueError):
            pass
        return web.Response(status=404)


class CheckedStore(Store):
    """Home Assistant's own store writes a failed save to the log and carries on as if it had worked, up to 2026.12. From 2027.1 it raises an
    error of its own, which is no OSError. Here the one who saves is told in the same way in both.
    Atomic: the file is on the disk before it replaces the earlier one, so a power cut leaves one of the two and never half a home."""
    _error = None

    def __init__(self, hass, key):
        super().__init__(hass, STORAGE_VERSION, key, atomic_writes=True)

    async def _async_write_data(self, *args):   # the step whose errors Home Assistant swallows; its arguments differ between versions
        try:
            await super()._async_write_data(*args)
        except Exception as err:
            self._error = err
            raise

    async def async_save(self, data):
        self._error = None
        try:
            await super().async_save(data)
        except Exception as err:
            if err is not self._error:   # not from the writing
                raise
        if self._error is not None:
            raise NotSaved(str(self._error)) from self._error


def _not_ready(key, text, **values):
    """Home Assistant shows the text beside the integration and tries again by itself."""
    return ConfigEntryNotReady(text.format(**values), translation_domain=DOMAIN, translation_key=key, translation_placeholders=values)


async def _stored(hass, store):
    """What is saved, or None the first time. Raises instead of starting empty when something is there that cannot be read:
    the next save would replace the whole home."""
    try:
        data = await store.async_load()
    except Exception as err:   # everything but a file that is not JSON: Home Assistant puts that one aside itself and tells the user how to restore it
        cause = err if isinstance(err, OSError) else err.__cause__
        if isinstance(cause, OSError):
            raise _not_ready("storage_unreadable", "Windowlit cannot read the saved home in {path} ({error}). Nothing has been changed. Check that "
                             "Home Assistant may read the file. Windowlit tries again by itself.", path=store.path, error=str(cause)) from err
        data = err
    if data is not None and not isinstance(data, dict):
        values = {"path": store.path}
        raise ConfigEntryError(
            "The saved home in {path} is damaged or comes from a newer version of Windowlit. Nothing has been changed. Restore the file from a "
            "backup or update Windowlit, then restart Home Assistant.".format(**values),
            translation_domain=DOMAIN, translation_key="storage_damaged", translation_placeholders=values) from (data if isinstance(data, Exception) else None)

    def unseen():   # Home Assistant lists the storage folder once, at its start
        try:
            return Path(store.path).stat().st_size > 2
        except FileNotFoundError:
            return False
    if data is None and await hass.async_add_executor_job(unseen):
        raise _not_ready("storage_unseen", "A saved home was put in {path} after Home Assistant started. Restart Home Assistant to use it.", path=store.path)
    return data


def _settings_store(hass):
    return CheckedStore(hass, DOMAIN + ".settings")


async def kept_settings(hass):
    """The settings from before Windowlit was removed, {} when there are none."""
    try:
        kept = await _settings_store(hass).async_load()
        return clean(kept) if kept else {}
    except Exception as err:   # an added integration without its earlier settings is better than none
        _LOGGER.warning("The earlier Windowlit settings could not be read: %s", err)
        return {}


async def _keep_settings(hass, entry):
    """Home Assistant deletes the settings together with the entry: keep a copy for the day Windowlit is added again."""
    now = clean(entry.options)
    try:
        store = _settings_store(hass)
        if await store.async_load() != now:
            await store.async_save(now)
    except Exception as err:
        _LOGGER.warning("The Windowlit settings could not be copied, and are lost if Windowlit is removed: %s", err)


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


async def _serve(hass, running):
    """Addresses and commands. Home Assistant cannot take them back, so they are added once and stay until it restarts.
    Each step is remembered: a start that was interrupted goes on with the next one."""
    done = running.setdefault("done", set())
    www = Path(__file__).parent / "www"
    if "code" not in done:
        v = await hass.async_add_executor_job(_version, www)
        hass.http.register_view(CodeFiles(hass, await hass.async_add_executor_job(www.resolve), v))
        running["version"], running["base"] = v, f"{URL_VER}/{v}"
        done.add("code")
    for name, register in (("commands", websocket.register),
                           ("files", files.register), ("osm", osm.register), ("area map", area_map.register), ("area photo", area_photo.register), ("area weather", area_weather.register), ("resting lamps", lights_rest.register), ("data", data_area.register), ("screens", screens.register)):
        if name not in done:
            register(hass)
            done.add(name)


async def _show(hass, entry, base):
    """The script on every page and the sidebar entry, both taken away when the entry is unloaded."""
    for fil in KORT.values():
        add_extra_js_url(hass, f"{base}/{fil}")
        entry.async_on_unload(partial(remove_extra_js_url, hass, f"{base}/{fil}"))
    try:
        await panel_custom.async_register_panel(
            hass, webcomponent_name="windowlit-panel", frontend_url_path="windowlit", module_url=f"{base}/windowlit/panel.js",
            sidebar_title="Windowlit", sidebar_icon="mdi:home-city-outline", require_admin=False, config={}, embed_iframe=False)
        entry.async_on_unload(partial(async_remove_panel, hass, "windowlit"))
    except ValueError:   # someone's own dashboard: not ours to remove either
        _LOGGER.warning("The address /windowlit is already used by another dashboard, so Windowlit has no entry of its own in the sidebar")


async def async_setup(hass, config):
    screens.register_actions(hass)
    return True


async def async_setup_entry(hass, entry):
    www = Path(__file__).parent / "www"
    if not await hass.async_add_executor_job(_complete, www):
        raise ConfigEntryError(
            "Some of Windowlit's own files are missing in {path}: the last download was probably cut off. "
            "Your saved home has not been changed. Install Windowlit again from the Marketplace (HACS), then restart Home Assistant.".format(path=www.parent),
            translation_domain=DOMAIN, translation_key="files_missing", translation_placeholders={"path": str(www.parent)})
    running = hass.data.setdefault(DOMAIN, {"active": False})   # stays when the entry is unloaded: open pages still ask
    entry.async_on_unload(diagnostics.watch(running))
    if "lager" not in running:
        running["store"] = CheckedStore(hass, STORAGE_KEY)
        running["lager"] = Storage(None, running["store"].async_save)
    # What can fail comes first: nothing is shown until the home is read.
    await running["lager"].load(partial(_stored, hass, running["store"]))
    try:
        await data_area.prepare(hass)
    except OSError as err:
        raise _not_ready("folder_unwritable", "Windowlit cannot use its folder {path} ({error}). Check that the disk is not full and that Home Assistant "
                         "may write there. Windowlit tries again by itself.", path=hass.config.path("windowlit"), error=str(err)) from err
    await _serve(hass, running)
    await _show(hass, entry, running["base"])
    running["active"] = True
    entry.async_on_unload(partial(running.update, active=False))
    async_dispatcher_send(hass, websocket.SIGNAL, None)   # pages that were open during a reload: every key may be new
    await _keep_settings(hass, entry)
    entry.async_on_unload(entry.add_update_listener(_keep_settings))
    await _reload_open_screens(hass, entry, running["version"])
    return True


async def async_unload_entry(hass, entry):
    """The rest is done by what the start left with async_on_unload, which Home Assistant also runs when a start fails."""
    return True


async def async_remove_entry(hass, entry):
    """Nothing of the user's is deleted here: README says what is left and where."""
    await _keep_settings(hass, entry)
    _LOGGER.info("Windowlit was removed. The home is still in %s and %s", hass.config.path(".storage", STORAGE_KEY), hass.config.path("windowlit"))
