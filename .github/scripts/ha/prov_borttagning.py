"""Reload, switch off, remove and add again, failed starts and roles, in Home Assistant's own code.
A throwaway home in a temporary folder, on this computer only.

  python prov_borttagning.py <checkout of home-assistant/core> [life|errors|roles] [--source <custom_components/windowlit>]

The Python that runs it needs the packages in Home Assistant's requirements.txt."""
import asyncio
import contextlib
import json
import os
import sys
import tempfile
from pathlib import Path
from unittest.mock import patch

ARGS = sys.argv[1:]
sys.argv[1:] = [ARGS[0], "."]   # prov_real_ha reads its own arguments
sys.path.insert(0, str(Path(__file__).parent))
import prov_real_ha as real

SOURCE = Path(ARGS[ARGS.index("--source") + 1]).resolve() if "--source" in ARGS else real.SRC
GLB = b"glTF\x02\x00\x00\x00" + b"x" * 40
SETTINGS = {"language": "sv", "home": "villa-1-storey", "profile": "child", "links": {"sun": "sun.sun"}}
PLAN = {"rooms": ["hall", "kitchen"]}


home = real.home


class Home:
    """One run of Home Assistant with an administrator, an ordinary user and a guest (an account that may only read) signed in."""
    def __init__(self, hass, http):
        self.hass, self.http = hass, http

    @property
    def entry(self):
        return next(iter(self.hass.config_entries.async_entries("windowlit")), None)

    async def add(self):
        flow = await self.hass.config_entries.flow.async_init("windowlit", context={"source": "user"})
        made = await self.hass.config_entries.flow.async_configure(flow["flow_id"], {})
        await self.hass.async_block_till_done()
        return made["result"]

    async def reload(self):
        done = await self.hass.config_entries.async_reload(self.entry.entry_id)
        await self.hass.async_block_till_done()
        return done

    async def scripts(self):
        _, page, _ = await self.ask("GET", "/")
        return [x.split('"')[0] for x in page.split('import("')[1:]]

    async def panel(self):
        return "windowlit" in await self.user("get_panels")

    async def upload(self, ask, data=GLB, path="/api/windowlit/files"):
        import aiohttp
        form = aiohttp.FormData()
        form.add_field("file", data, filename="a.glb")
        status, body, _ = await ask("POST", path, data=form)
        return status, body

    async def value(self, key="sg_planritning"):
        r = await self.admin("windowlit/read", key=key)
        return r["value"] if isinstance(r, dict) else r

    async def works(self):
        """Everything a home needs, once each."""
        assert self.entry.state.name == "LOADED", (self.entry.state, self.entry.reason)
        assert await self.panel()
        scripts = await self.scripts()
        assert len(scripts) == 1, scripts
        assert (await self.ask("GET", scripts[0], signed=False))[0] == 200
        assert await self.admin("windowlit/write", key="sg_check", value=1) == {}
        info = await self.admin("windowlit/data_info")
        assert (await self.ask("GET", info["url"] + "nothing.json", signed=False))[0] == 404
        assert (await self.ask("GET", info["url"] + "house.json", signed=False))[0] == (200 if "house.json" in info["files"] else 404)
        assert "files" in await self.admin("windowlit/list_files")


@contextlib.asynccontextmanager
async def running(config, http, start=True):
    async with home(config) as hass:
        server = await real.serve(hass)
        me = Home(hass, http)
        me.ask, me.admin, me.events, ws = await real.client(hass, http, "system-admin")
        me.ask_user, me.user, _, ws2 = await real.client(hass, http, "system-users")
        me.ask_guest, me.guest, _, ws3 = await real.client(hass, http, "system-read-only")
        try:
            if start and me.entry:
                from homeassistant.setup import async_setup_component
                assert await async_setup_component(hass, "windowlit", {}), "a failed start of the home is not a failed integration"
                await hass.async_block_till_done()
                assert await async_setup_component(hass, "input_boolean", {"input_boolean": {"other": None}})
                await hass.async_block_till_done()
                assert hass.states.get("input_boolean.other"), "the rest of Home Assistant starts"
            yield me
        finally:
            await ws.close()
            await ws2.close()
            await ws3.close()
            await hass.config_entries._store.async_save(hass.config_entries._data_to_save())   # saved after a second in real life
            await server.cleanup()


def kept(config):
    """Everything that belongs to the user, byte for byte."""
    files = [p for p in (config / "windowlit").rglob("*") if p.is_file()] + [config / ".storage/windowlit"]
    return {p.relative_to(config).as_posix(): p.read_bytes() for p in files}


async def fill(me, config):
    """A home with a plan, a model, a picture, a deleted key and settings."""
    entry = await me.add()
    assert entry.state.name == "LOADED", (entry.state, entry.reason)
    me.hass.config_entries.async_update_entry(entry, options=SETTINGS)
    assert await me.admin("windowlit/write", key="sg_planritning", value=PLAN) == {}
    assert await me.user("windowlit/write", key="fam_favourites", value=["hall"]) == {}
    await me.admin("windowlit/write", key="sg_gone", value=1)
    assert await me.admin("windowlit/delete", key="sg_gone") == {}
    status, body = await me.upload(me.ask)
    assert status == 200
    (config / "windowlit/data/bild").mkdir(exist_ok=True)
    (config / "windowlit/data/bild/a.png").write_bytes(b"png")
    (config / "windowlit/data/house.json").write_text("{}", "utf8")
    await me.hass.async_block_till_done()
    return body["name"]


async def as_before(me, model):
    await me.works()
    assert await me.value() == PLAN and await me.value("fam_favourites") == ["hall"]
    deleted = await me.admin("windowlit/read", key="sg_gone")
    assert deleted["value"] is None and deleted["exists"] and deleted["finns"], deleted
    options = await me.user("windowlit/options")
    assert {k: options[k] for k in SETTINGS} == SETTINGS, options
    assert (await me.ask_user("GET", "/api/windowlit/files/" + model))[0] == 200


async def gone(me, url, model, script):
    """Switched off or removed without a restart: what Home Assistant lets an integration take away is away, and nothing is saved."""
    assert not await me.panel() and await me.scripts() == []
    assert await me.value() == PLAN, "an open page keeps reading the right home; it must never hear 'unknown command' and save elsewhere"
    assert await me.admin("windowlit/write", key="sg_planritning", value={}) == "not_loaded"
    assert await me.admin("windowlit/delete", key="sg_planritning") == "not_loaded"
    assert await me.admin("windowlit/import", keys={"sg_planritning": {}}, mode="replace") == "not_loaded"
    assert await me.admin("windowlit/delete_file", name=model) == "not_loaded"
    assert await me.admin("windowlit/fetch_neighbourhood") == "not_loaded"
    assert (await me.upload(me.ask))[0] == 503
    assert (await me.ask("GET", url + "house.json", signed=False))[0] == 404, "the private address is closed"
    assert (await me.ask("GET", script, signed=False))[0] == 200, "open pages still get their code"


async def life(root, http):
    config = root / "config"
    config.mkdir()
    real.install(SOURCE, config)
    async with running(config, http) as me:
        entries = me.hass.config_entries
        model = await fill(me, config)
        await as_before(me, model)
        url, script = (await me.admin("windowlit/data_info"))["url"], (await me.scripts())[0]
        routes = len(me.hass.http.app.router.routes())

        await me.user("windowlit/subscribe", key="sg_planritning")
        await me.admin("windowlit/subscribe", key="sg_planritning")
        for _ in range(3):
            assert await me.reload()
        await as_before(me, model)
        assert len(me.hass.http.app.router.routes()) == routes, "reloading adds no addresses"
        me.events.clear()
        await me.admin("windowlit/write", key="sg_planritning", value={"rooms": []})
        await me.admin("windowlit/write", key="sg_planritning", value=PLAN)
        await me.value()
        assert [e["event"]["value"] for e in me.events] == [{"rooms": []}, PLAN], "a page that was open before still follows, once"
        file = config / ".storage/windowlit"
        saved = json.loads(file.read_text("utf8"))
        file.write_text(json.dumps({**saved, "data": {**saved["data"], "sg_planritning": {"rooms": ["restored"]}}}), "utf8")
        me.events.clear()
        assert await me.reload() and await me.value() == {"rooms": ["restored"]}, "a file put back by hand is read, not overwritten"
        assert me.events[-1]["event"]["value"] == {"rooms": ["restored"]}, "and open pages are told"
        await me.admin("windowlit/write", key="sg_planritning", value=PLAN)
        print("Reload: same home, one script, one sidebar entry, no extra addresses, open pages go on")

        from homeassistant.config_entries import ConfigEntryDisabler
        before = kept(config)
        await entries.async_set_disabled_by(me.entry.entry_id, ConfigEntryDisabler.USER)
        await gone(me, url, model, script)
        await entries.async_set_disabled_by(me.entry.entry_id, None)
        await me.hass.async_block_till_done()
        assert kept(config) == before
        await as_before(me, model)
        print("Switched off and on: the sidebar entry and the script go and come back, the files are untouched")

        before = kept(config)
        assert await entries.async_remove(me.entry.entry_id) == {"require_restart": False}
        assert kept(config) == before
        await gone(me, url, model, script)
        await me.add()
        await as_before(me, model)
        assert (await me.admin("windowlit/data_info"))["url"] == url
        print("Removed: nothing is deleted. Added again without a restart: plan, model, pictures and settings as before")

        before = kept(config)
        await entries.async_remove(me.entry.entry_id)
    async with running(config, http) as me:
        assert kept(config) == before and me.entry is None
        assert await me.value() == "unknown_command" and not await me.panel() and await me.scripts() == []
        for path in (url + "house.json", script, "/windowlit_static/windowlit/fn/loader.js", "/api/windowlit/files/" + model):
            assert (await me.ask("GET", path))[0] == 404, path
        me.hass.config_entries.async_update_entry(await me.add())
        await as_before(me, model)
        print("Removed and restarted: no commands and no addresses are left. Added again: as before")

        await me.hass.config_entries.async_remove(me.entry.entry_id)
        from homeassistant.components import frontend
        frontend.async_register_built_in_panel(me.hass, "lovelace", "Mine", frontend_url_path="windowlit")
        await me.add()
        await me.hass.config_entries.async_remove(me.entry.entry_id)
        assert await me.panel(), "someone's own dashboard at the same address is not taken away"


@contextlib.contextmanager
def full_disk():
    """As a full disk answers: Home Assistant's writer reports it, a plain file is cut off half way."""
    from homeassistant.helpers import storage
    from homeassistant.util.file import WriteError
    whole = Path.write_bytes

    def write(*args, **kw):
        raise WriteError(OSError(28, "No space left on device"))

    def half(self, data):
        whole(self, data[:len(data) // 2])
        raise OSError(28, "No space left on device")
    with patch.object(storage, "write_utf8_file_atomic", write), patch.object(storage, "write_utf8_file", write), patch.object(Path, "write_bytes", half):
        yield


async def errors(root, http):
    config = root / "config"
    config.mkdir()
    real.install(SOURCE, config)
    async with running(config, http) as me:
        model = await fill(me, config)
        before = kept(config)
        with full_disk():
            assert await me.admin("windowlit/write", key="sg_planritning", value={"rooms": ["new"]}) == "not_saved", "the user is told"
            assert await me.admin("windowlit/delete", key="sg_planritning") == "not_saved"
            assert await me.admin("windowlit/import", keys={"sg_planritning": 1}, mode="replace") == "not_saved"
            status, body = await me.upload(me.ask)
            assert status == 507 and "disk is full" in body["message"], body
            assert await me.value() == PLAN, "what is shown is what is saved"
        assert kept(config) == before, "a failed save changes no file and leaves no half model"
        await as_before(me, model)
        print("Full disk: every save says so, the file and what is shown stay as they were")
    async with running(config, http, start=False) as me:   # a first start that stops half way, at each step
        entry = me.entry
        from custom_components import windowlit
        for target, attribute, error in ((windowlit.websocket, "register", RuntimeError("stopped")), (windowlit.data_area, "register", RuntimeError("stopped")),
                                         (windowlit.panel_custom, "async_register_panel", asyncio.CancelledError())):
            with patch.object(target, attribute, side_effect=error):
                assert not await me.hass.config_entries.async_reload(entry.entry_id)
            assert entry.state.name == "SETUP_ERROR" and await me.scripts() == [], attribute
        assert await me.reload()
        await as_before(me, model)
        assert kept(config).keys() == before.keys()
        print("A start that stopped half way goes on where it was, and nothing is there twice")

    file = config / ".storage/windowlit"
    good = file.read_bytes()

    async def refused(content, state, *words):
        """The start is refused with a text a person can use, the file is untouched and nothing is saved."""
        file.write_text(content, "utf8")
        async with running(config, http) as me:
            assert me.entry.state.name == state and all(w in me.entry.reason for w in ("saved home", str(file), *words)), (me.entry.state, me.entry.reason)
            assert me.entry.error_reason_translation_key and not await me.panel() and await me.scripts() == []
            assert file.read_text("utf8") == content
            file.write_bytes(good)
            assert await me.reload()
            await as_before(me, model)
    whole = json.loads(good)
    await refused(json.dumps({**whole, "data": ["not", "a", "home"]}), "SETUP_ERROR", "damaged", "backup")
    await refused(json.dumps({k: v for k, v in whole.items() if k != "version"}), "SETUP_ERROR", "damaged")
    await refused(json.dumps({**whole, "version": 9}), "SETUP_ERROR", "newer version")
    await refused("null", "SETUP_ERROR", "damaged")
    good = file.read_bytes()
    file.unlink()
    file.mkdir()   # cannot be opened as a file, on any system
    async with running(config, http) as me:
        assert me.entry.state.name == "SETUP_RETRY" and "cannot read the saved home" in me.entry.reason, me.entry.reason
        file.rmdir()
        file.write_bytes(good)
        assert await me.reload()
        await as_before(me, model)
    print("A file that cannot be read or is not a home: Windowlit says so and leaves it alone. Put back: as before")

    good = file.read_bytes()
    file.write_bytes(good[:len(good) // 2])
    rename = os.rename
    with patch.object(os, "rename", lambda a, b: rename(a, str(b)[:3] + str(b)[3:].replace(":", "-"))):   # Windows allows no colon in a file name
        async with running(config, http) as me:
            from homeassistant.helpers import issue_registry
            issues = [i for i in issue_registry.async_get(me.hass).issues.values() if i.translation_key == "storage_corruption"]
            assert len(issues) == 1 and issues[0].translation_placeholders["storage_key"] == "windowlit"
            await me.works()
            aside = list(file.parent.glob("windowlit.corrupt*"))
            assert len(aside) == 1 and aside[0].read_bytes() == good[:len(good) // 2], "the damaged file is kept"
    file.write_bytes(good)
    async with running(config, http) as me:
        await as_before(me, model)
    print("Half a file: Home Assistant puts it aside and shows how to restore it under Repairs")

    good = file.read_bytes()
    file.unlink()
    async with running(config, http, start=False) as me:
        file.write_bytes(good)   # restored while Home Assistant was running
        await me.reload()
        assert me.entry.state.name == "SETUP_RETRY" and "Restart Home Assistant" in me.entry.reason and file.read_bytes() == good
    folder = config / "windowlit"
    folder.rename(config / "aside")
    folder.write_text("not a folder")
    async with running(config, http) as me:
        assert me.entry.state.name == "SETUP_RETRY" and str(folder) in me.entry.reason and "disk is not full" in me.entry.reason, me.entry.reason
        assert not await me.panel() and await me.scripts() == []
        folder.unlink()
        (config / "aside").rename(folder)
        key = folder / ".data_key"
        saved = key.read_bytes()
        key.unlink()
        key.mkdir()
        await me.reload()
        assert me.entry.state.name == "SETUP_RETRY" and key.is_dir(), "a key that cannot be read is not replaced"
        key.rmdir()
        key.write_bytes(saved)
        assert await me.reload()
        await as_before(me, model)
    print("A folder or key that cannot be used: a clear text, tried again by itself, the rest of Home Assistant starts")


async def roles(root, http):
    config = root / "config"
    config.mkdir()
    real.install(SOURCE, config)
    async with running(config, http) as me:
        model = await fill(me, config)
        handlers = {n.partition("/")[2] for n in me.hass.data["websocket_api"] if n.startswith("windowlit/")}
        old = {"las": "read", "skriv": "write", "folj": "subscribe", "val": "options", "lista": "list", "radera": "delete", "exportera": "export",
               "importera": "import", "fil_lista": "list_files", "fil_ta_bort": "delete_file", "osm_hamta": "fetch_neighbourhood",
               "area_map_read": "area_map", "area_map_fetch": "fetch_area_map", "area_photo_read": "area_photo", "area_photo_fetch": "fetch_area_photo", "area_rain_read": "area_rain", "area_rain_home_read": "area_rain_home",
               "area_lightning_read": "area_lightning", "lights_rest_start": "lights_rest", "lights_rest_stop": "lights_rest_end"}

        async def not_now(*_, **__):
            return None   # nothing is sent to the map server from here
        me.hass.data["windowlit"]["area_map"].fetch = not_now
        me.hass.data["windowlit"]["area_photo"].fetch = not_now
        no = "unauthorized"
        rows = [   # command, arguments, administrator, ordinary user, guest
            ("options", {}, "yes", "yes", "yes"),
            ("read", {"key": "sg_planritning"}, "yes", "yes", "yes"),
            ("subscribe", {"key": "sg_planritning"}, "yes", "yes", "yes"),
            ("data_info", {}, "yes", "yes", "yes"),
            ("screen", {"name": "Hall"}, "yes", "yes", "yes"),   # a wall tablet often has an account that only reads (screens.py)
            ("write", {"key": "fam_x", "value": 1}, "yes", "yes", no),
            ("write", {"key": "sg_vila_x", "value": 1}, "yes", "yes", no),
            ("write", {"key": "sg_x", "value": 1}, "yes", no, no),
            ("write", {"key": "../x", "value": 1}, "denied", "denied", no),
            ("list", {}, "yes", no, no),
            ("export", {}, "yes", no, no),
            ("import", {"keys": {"fam_y": 1}}, "yes", no, no),
            ("import", {"keys": {"fam_x": 2}, "mode": "replace"}, "yes", no, no),
            ("delete", {"key": "fam_x"}, "yes", no, no),
            ("list_files", {}, "yes", no, no),
            ("delete_file", {"name": "glb_000000.glb"}, "yes", no, no),
            ("fetch_neighbourhood", {"radius": 1}, "invalid_format", "invalid_format", "invalid_format"),   # nothing is sent to the internet from here
            ("area_map", {}, "yes", "yes", "yes"),
            ("fetch_area_map", {}, "too_early", no, no),
            ("area_photo", {}, "yes", "yes", "yes"),
            ("fetch_area_photo", {}, "too_early", no, no),
            ("area_rain", {"z": 7}, "yes", "yes", "yes"),   # no map has been fetched, so nothing is asked of a radar either
            ("area_rain_home", {}, "yes", "yes", "yes"),
            ("area_lightning", {}, "yes", "yes", "yes"),
            ("lights_rest", {"lamps": ["light.none"], "minutes": 5}, "yes", "yes", "yes"),   # each lamp is asked about: one that the account may not control is left out
            ("lights_rest_end", {}, "yes", "yes", "yes"),
        ]
        assert {r[0] for r in rows} | set(old) == handlers, "a new command needs a row here"
        name = lambda r: r if isinstance(r, str) else "yes"
        file = config / ".storage/windowlit"
        for command, args, *wanted in rows:
            for spelling in [command] + [k for k, v in old.items() if v == command]:   # the names up to 0.2.5 lead to the same answers
                got = []
                for call, want in zip((me.guest, me.user, me.admin), reversed(wanted)):   # the administrator last: what is deleted is not there to refuse
                    before = file.read_bytes()
                    got.insert(0, name(await call("windowlit/" + spelling, **args)))
                    if want == no:
                        assert "dministrators" in call.said or "only read" in call.said or call.said == "Unauthorized", call.said
                        assert file.read_bytes() == before, "a refused command changes nothing"
                assert got == wanted, (spelling, args, got)
            print(f"  windowlit/{command:<20}{args.get('key', ''):<16} administrator: {wanted[0]:<16} user: {wanted[1]:<16} guest: {wanted[2]}")
        fetch = me.hass.data["websocket_api"]["windowlit/fetch_neighbourhood"][0]
        from homeassistant.exceptions import Unauthorized
        from types import SimpleNamespace as Some
        try:
            fetch(me.hass, Some(user=Some(is_admin=False)), {"id": 1})
            raise AssertionError("an ordinary user may not fetch the neighbourhood")
        except Unauthorized:
            pass
        _, second, _, ws = await real.client(me.hass, http, "system-admin")   # the first account of a home is its owner and always an administrator
        person = [u for u in await me.hass.auth.async_get_users() if u.name == "system-admin" and not u.is_owner][0]
        for group, want in (("system-admin", "yes"), ("system-users", no), ("system-read-only", no), ("system-admin", "yes")):   # changed while the page is open
            await me.hass.auth.async_update_user(person, group_ids=[group])
            assert name(await second("windowlit/write", key="sg_x", value=2)) == want, group
        await ws.close()
        async with http.ws_connect(f"http://127.0.0.1:{me.hass.http.port_}/api/websocket") as ws:
            assert (await ws.receive_json())["type"] == "auth_required"
            await ws.send_json({"id": 1, "type": "windowlit/read", "key": "sg_planritning"})
            assert (await ws.receive_json())["type"] == "auth_invalid", "no command answers without signing in"

        info = await me.user("windowlit/data_info")
        script = (await me.scripts())[0]
        async def nobody(method, path, **kw): return await me.ask(method, path, signed=False, **kw)
        who = (me.ask, me.ask_user, me.ask_guest, nobody)
        api, last = "/api/windowlit/files/", "/api/windowlit/fil/"   # the second one is the address up to 0.2.5
        for path, *wanted in ((api + model, 200, 200, 200, 401), (last + model, 200, 200, 200, 401),
                              (api + "glb_000000.glb", 404, 404, 404, 401), (api + "..%2f.data_key", 400, 400, 400, 400), (api + "x.glb", 400, 400, 400, 401),   # the 400 before: Home Assistant itself stops ".." first
                              (info["url"] + "house.json", 200, 200, 200, 200), ("/windowlit_data/house.json", 404, 404, 404, 404),
                              ("/windowlit_data/" + "x" * 43 + "/house.json", 404, 404, 404, 404), (info["url"] + "%2e%2e/.data_key", 404, 404, 404, 404),
                              (info["url"] + "%2e%2e/files/" + model, 404, 404, 404, 404), (script, 200, 200, 200, 200),
                              ("/windowlit_v/1/windowlit/fn/loader.js", 200, 200, 200, 200), ("/windowlit_static/windowlit/fn/loader.js", 200, 200, 200, 200)):
            got = [(await ask("GET", path))[0] for ask in who]
            assert got == wanted, (path, got)
            print("  GET", path.replace(info["url"], "/windowlit_data/<key>/"), *got)
        there = sorted(p.name for p in (config / "windowlit/files").iterdir())
        for address in (api[:-1], last[:-1]):
            answers = [await me.upload(ask, path=address) for ask in who]
            assert [a[0] for a in answers] == [200, 403, 403, 401], answers
            assert all("Only administrators" in a[1]["message"] for a in answers[1:3]), answers
            print("  POST", address, *(a[0] for a in answers))
        assert len(list((config / "windowlit/files").iterdir())) == len(there) + 2, "only the administrator's two files were saved"
        for method, path in (("DELETE", api + model), ("PUT", api + model), ("POST", api + model), ("GET", api[:-1])):
            assert {(await ask(method, path))[0] for ask in who} == {405}, (method, path)   # there is no other way to change a file
        assert await me.value() == PLAN
        for ask in who[1:]:
            assert (await ask("DELETE", "/api/config/config_entries/entry/" + me.entry.entry_id))[0] in (401, 403)
        print("Roles: every command and address as in the table; only an administrator removes Windowlit")


async def run(root, names):
    import aiohttp
    real.stand_ins(root)
    async with aiohttp.ClientSession() as http:
        for name in names:
            (root / name).mkdir()
            await {"life": life, "errors": errors, "roles": roles}[name](root / name, http)
    print("OK", ", ".join(names))


if __name__ == "__main__":
    if sys.platform == "win32":
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder:
        asyncio.run(run(Path(folder), [n for n in ("life", "errors", "roles") if n in ARGS] or ["life", "errors", "roles"]))
