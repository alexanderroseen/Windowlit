"""Upgrade from an earlier version in Home Assistant's own code: config entries, settings dialog, HTTP, WebSocket and permissions.
A throwaway home in a temporary folder, on this computer only.

  python prov_real_ha.py <checkout of home-assistant/core> <earlier custom_components/windowlit>

The Python that runs it needs the packages in Home Assistant's requirements.txt."""
import asyncio
import contextlib
import json
import logging
import os
import shutil
import socket
import sys
import tempfile
import types
from pathlib import Path
from unittest.mock import MagicMock

CORE, EARLIER = Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve()
SRC = Path(__file__).resolve().parents[1] / "src/custom_components/windowlit"


def stand_ins(root):
    """What Windows and this small home lack. Nothing that Windowlit talks to is replaced, except the pages of the frontend."""
    logging.basicConfig(level=logging.WARNING, format="%(levelname)s %(name)s: %(message)s")   # what Home Assistant warns about, also after it has begun its own log
    sys.path.insert(0, str(CORE))
    for name in ("fcntl", "resource", "pwd", "grp"):
        try:
            __import__(name)
        except ImportError:
            sys.modules[name] = types.ModuleType(name)
    for name in ("habluetooth", "hass_nabucasa", "hass_nabucasa.remote", "hass_nabucasa.voice", "hass_nabucasa.google_report_state"):
        sys.modules[name] = MagicMock()
    pages = root / "frontend"
    for name in ("static", "frontend_latest", "frontend_es5"):
        (pages / name).mkdir(parents=True)
    (pages / "index.html").write_text('{%- for extra_module in extra_modules -%}import("{{ extra_module }}");{%- endfor -%}', "utf8")
    sys.modules["hass_frontend"] = types.SimpleNamespace(where=lambda: pages, __spec__=None, __file__=str(pages / "__init__.py"))


SKIPPED = ("search",)   # parts of Home Assistant that the frontend starts and Windowlit never meets; they need packages of their own


with socket.socket() as free:
    free.bind(("127.0.0.1", 0))
    PORT = free.getsockname()[1]


@contextlib.asynccontextmanager
async def home(config):
    """One start of Home Assistant. Since 2026 the registries wait for each other, so they load side by side."""
    from homeassistant import auth, config_entries, core, loader
    from homeassistant.helpers import (area_registry, category_registry, device_registry, entity, entity_registry, floor_registry, frame,
                                       issue_registry, label_registry, translation)
    from homeassistant.helpers.storage import get_internal_store_manager
    from homeassistant.setup import async_setup_component
    for name in [n for n in sys.modules if n.startswith("custom_components")]:
        del sys.modules[name]   # a restart
    hass = core.HomeAssistant(str(config))
    hass.config.skip_pip = True
    loader.async_setup(hass)
    hass.config_entries = config_entries.ConfigEntries(hass, {})
    for part in (entity, frame, translation, device_registry):
        if hasattr(part, "async_setup"):
            part.async_setup(hass)
    await get_internal_store_manager(hass).async_initialize()
    await asyncio.gather(hass.config_entries.async_initialize(), *(registry.async_load(hass) for registry in (
        area_registry, category_registry, device_registry, entity_registry, floor_registry, issue_registry, label_registry)))
    hass.auth = await auth.auth_manager_from_config(hass, [{"type": "homeassistant"}], [])
    hass.config.components.update(SKIPPED)
    for name in ("http", "websocket_api", "frontend"):   # later versions take their port at once: a free one, on this computer only
        assert await async_setup_component(hass, name, {"http": {"server_host": ["127.0.0.1"], "server_port": PORT}}), name
    from homeassistant.components import onboarding
    onboarding.async_is_onboarded = lambda hass: True
    from homeassistant.components.config import config_entries as dialogs
    dialogs.async_setup(hass)
    try:
        yield hass
    finally:
        await hass.async_stop(force=True)


async def client(hass, http, group):
    user = await hass.auth.async_create_user(group, group_ids=[group])
    refresh = await hass.auth.async_create_refresh_token(user, client_id="http://localhost/")
    token = hass.auth.async_create_access_token(refresh)
    base = f"http://127.0.0.1:{hass.http.port_}"

    async def ask(method, path, **kw):
        async with http.request(method, base + path, headers={"Authorization": "Bearer " + token} if kw.pop("signed", True) else {}, **kw) as r:
            body = await r.read()
            return r.status, (json.loads(body) if "json" in r.headers.get("Content-Type", "") else body.decode("utf8", "replace")), r.headers
    ws = await http.ws_connect(base + "/api/websocket")
    await ws.receive_json()
    await ws.send_json({"type": "auth", "access_token": token})
    assert (await ws.receive_json())["type"] == "auth_ok"
    ids = iter(range(1, 1000))

    async def call(kind, **kw):
        i = next(ids)
        await ws.send_json({"id": i, "type": kind, **kw})
        while (m := await asyncio.wait_for(ws.receive_json(), 10))["id"] != i or m["type"] != "result":
            events.append(m)
        call.said = "" if m["success"] else m["error"]["message"]
        return m["result"] if m["success"] else m["error"]["code"]
    events = []
    return ask, call, events, ws


async def serve(hass):
    """The server on a free port: Home Assistant itself starts it when everything is set up."""
    from aiohttp import web
    runner = web.AppRunner(hass.http.app)
    await runner.setup()
    site = web.TCPSite(runner, "127.0.0.1", 0)
    await site.start()
    hass.http.port_ = site._server.sockets[0].getsockname()[1]
    return runner


def install(source, config):
    target = config / "custom_components/windowlit"
    shutil.rmtree(target, ignore_errors=True)
    shutil.copytree(source, target, ignore=shutil.ignore_patterns("__pycache__"))
    (config / "custom_components/__init__.py").touch()
    os.utime(target / "www/windowlit/panel.js")


async def run(root):
    import aiohttp
    config = root / "config"
    config.mkdir()
    stand_ins(root)
    async with aiohttp.ClientSession() as http:
        install(EARLIER, config)
        async with home(config) as hass:
            runner = await serve(hass)
            flow = await hass.config_entries.flow.async_init("windowlit", context={"source": "user"})
            made = await hass.config_entries.flow.async_configure(flow["flow_id"], {})
            await hass.async_block_till_done()
            entry = made["result"]
            hass.config_entries.async_update_entry(entry, options={"language": "sv", "profile": "child", "links": {"sun": "sun.sun"}})
            ask, call, _, ws = await client(hass, http, "system-admin")
            assert await call("windowlit/write", key="sg_planritning", value={"use": True}) == {}
            data = await call("windowlit/data_info")
            (config / "windowlit/data/house.json").write_text("{}", "utf8")
            (config / "windowlit/data/lang").mkdir()
            (config / "windowlit/data/lang/sv.json").write_text("{}", "utf8")   # the source has no languages of its own: the export adds them
            _, page, _ = await ask("GET", "/")
            earlier = [x.split('"')[0] for x in page.split('import("')[1:]]
            assert len(earlier) == 5 and entry.data == {}, earlier
            await ws.close()
            await runner.cleanup()
        print("0.3.1 installed, five files on every page")

        install(SRC, config)
        async with home(config) as hass:
            runner = await serve(hass)
            ask, call, events, ws = await client(hass, http, "system-admin")
            assert await call("windowlit/read", key="sg_planritning") == "unknown_command" and "windowlit" not in hass.config.components
            state = (await call("get_config")) if "get_config" in hass.data["websocket_api"] else {}
            assert state.get("state") in ("NOT_RUNNING", "STARTING"), state   # what fn/commands.js waits for
            entry = hass.config_entries.async_entries("windowlit")[0]
            assert await hass.config_entries.async_setup(entry.entry_id)
            await hass.async_block_till_done()
            assert entry.state.name == "LOADED" and entry.options["profile"] == "child"
            print("Upgraded without any step: Home Assistant answered 'unknown command' first, then the entry loaded")

            assert (await call("windowlit/read", key="sg_planritning"))["value"] == {"use": True}
            assert (await call("windowlit/options"))["links"] == {"sun": "sun.sun"}
            assert (await call("windowlit/data_info"))["url"] == data["url"], "an upgrade keeps the key"
            assert (await call("windowlit/read", key="sg_ladda_om"))["value"]["t"] > 0
            _, page, _ = await ask("GET", "/")
            now = [x.split('"')[0] for x in page.split('import("')[1:]]
            assert len(now) == 1 and now[0].endswith("/windowlit/fn/loader.js"), now
            status, body, headers = await ask("GET", now[0], signed=False)
            assert status == 200 and "whenDefined" in body and "max-age" in headers["Cache-Control"]
            for path in earlier:
                status, _, headers = await ask("GET", path, signed=False)
                assert status == 200 and headers["Cache-Control"] == "no-store", (path, status)
            assert (await ask("GET", earlier[0].split("/windowlit/")[0] + "/%2e%2e/manifest.json", signed=False))[0] == 404
            print("One small file on every page; pages from 0.3.1 still get their files")

            await call("windowlit/subscribe", key="data_area")
            ask2, call2, _, ws2 = await client(hass, http, "system-users")
            path = "/api/config/config_entries/options/flow"
            assert (await ask2("POST", path, json={"handler": entry.entry_id}))[0] in (401, 403), "administrators only"

            async def settings(new_key):
                status, form, _ = await ask("POST", path, json={"handler": entry.entry_id})
                assert status == 200 and any(f["name"] == "new_data_key" for f in form["data_schema"]), form
                for answer in ({"language": "sv", "new_data_key": new_key}, {"home": "automatic", "profile": "child"}, {"sun": "sun.sun"}):
                    status, form, _ = await ask("POST", f"{path}/{form['flow_id']}", json=answer)
                    assert status == 200 and not form.get("errors"), form
                return form
            assert (await settings(False))["type"] == "create_entry"
            assert (await call("windowlit/data_info"))["url"] == data["url"]
            assert (await ask("GET", data["url"] + "house.json", signed=False))[0] == 200
            await settings(True)
            fresh = (await call("windowlit/data_info"))["url"]
            assert fresh != data["url"] and (await call2("windowlit/data_info"))["url"] == fresh
            assert (await ask("GET", data["url"] + "house.json", signed=False))[0] == 404
            assert (await ask("GET", fresh + "house.json", signed=False))[0] == 200
            assert len([e for e in events if e["type"] == "event"]) >= 2, "open cards are told"
            assert entry.options["profile"] == "child" and "new_data_key" not in entry.options
            print("Data key replaced from the settings dialog; refused for a user who is not an administrator")

            hass.states.async_set("light.a", "on")
            hass.states.async_set("lock.a", "unavailable")
            await hass.config_entries.async_remove(entry.entry_id)
            flow = await hass.config_entries.flow.async_init("windowlit", context={"source": "user"})
            found = flow["description_placeholders"]
            assert (found["lights"], found["locks"], found["silent"]) == ("1", "1", "1"), found
            print("First start counts what is there:", found)
            for w in (ws, ws2):
                await w.close()
            await runner.cleanup()
    print("OK real Home Assistant code")


if __name__ == "__main__":
    if sys.platform == "win32":
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder:
        asyncio.run(run(Path(folder)))
