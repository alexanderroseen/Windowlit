"""A new home without data, upgrades from the released 0.4.0 and 0.4.6 with a saved house, back to the earlier version, a restored backup, removed files
put back, and an upgrade that is cut off, in Home Assistant's own code. A throwaway home in a temporary folder, on this computer only.

  python prov_upgrade.py <checkout of home-assistant/core> [new|0.4.0|0.4.6|cut] [--source <custom_components/windowlit>]

The earlier versions come out of this repository's own history. The Python that runs it needs the packages in Home Assistant's requirements.txt."""
import asyncio
import io
import json
import os
import shutil
import subprocess
import sys
import tarfile
import tempfile
from pathlib import Path

ARGS = sys.argv[1:]
sys.path.insert(0, str(Path(__file__).parent))
import prov_borttagning as base   # reads the same arguments: the checkout first, --source

RELEASED = {"0.4.0": "f1e49f34", "0.4.6": "04a57286"}   # the commit whose manifest first says so
NEVER_SAVED = {"sg_ladda_om"}   # "reload, there is a new version": the only key an upgrade may write
HOUSE = base.SOURCE / "www/windowlit/demo_homes/villa-1-storey.json"
KILLED = 9


def earlier(version, folder):
    """The integration as it was released."""
    top = Path(__file__).resolve().parents[3]
    kept = "projekt/produkt/src/custom_components/windowlit"
    data = subprocess.run(["git", "archive", RELEASED[version], kept], cwd=top, capture_output=True, check=True).stdout
    with tarfile.open(fileobj=io.BytesIO(data)) as tar:
        tar.extractall(folder, filter="data")
    source = folder / kept
    assert json.loads((source / "manifest.json").read_text("utf8"))["version"] == version
    return source


def saved(config):
    file = config / ".storage/windowlit"
    return json.loads(file.read_text("utf8"))["data"] if file.is_file() else None


def of_the_user(config):
    """Everything somebody has made: each key of the storage, and each file byte for byte."""
    keys = {k: v for k, v in (saved(config) or {}).items() if k not in NEVER_SAVED}
    files = {k: v for k, v in base.kept(config).items() if not k.startswith(".storage")}
    return keys, files


async def start(me):
    """As Home Assistant does it, also when the integration cannot be started."""
    from homeassistant.setup import async_setup_component
    await async_setup_component(me.hass, "windowlit", {})
    await me.hass.async_block_till_done()
    assert await async_setup_component(me.hass, "input_boolean", {"input_boolean": {"other": None}}), "the rest of Home Assistant starts"


async def furnished(me, config):
    """A saved house: what prov_borttagning fills in, and a whole house file."""
    model = await base.fill(me, config)
    shutil.copyfile(HOUSE, config / "windowlit/data/house.json")
    plan = json.loads(HOUSE.read_text("utf8"))
    assert await me.admin("windowlit/write", key="sg_house_copy", value=plan) == {}
    return model


async def the_same(me, config, model):
    await base.as_before(me, model)
    house = json.loads(HOUSE.read_text("utf8"))
    assert await me.value("sg_house_copy") == house
    url = (await me.admin("windowlit/data_info"))["url"]
    status, body, _ = await me.ask("GET", url + "house.json", signed=False)
    assert status == 200 and (body if isinstance(body, dict) else json.loads(body)) == house
    return url


async def new(root, http):
    config = root / "config"
    config.mkdir(parents=True)
    base.real.install(base.SOURCE, config)
    async with base.running(config, http) as me:
        assert await me.value() == "unknown_command" and not await me.panel() and await me.scripts() == []
        flow = await me.hass.config_entries.flow.async_init("windowlit", context={"source": "user"})
        assert flow["type"] == "form" and set(flow["description_placeholders"].values()) == {"0"}, flow
        assert not (config / "windowlit").exists() and saved(config) is None, "looking at the first step saves nothing"
        me.hass.config_entries.flow.async_abort(flow["flow_id"])
        await me.add()
        assert me.entry.state.name == "LOADED" and await me.panel(), (me.entry.state, me.entry.reason)
        assert (await me.admin("windowlit/list")) == {"keys": ["sg_ladda_om"], "deleted": []}, "nothing is made up"
        for call in (me.admin, me.user, me.guest):
            empty = await call("windowlit/read", key="sg_planritning")
            assert empty["value"] is None and empty["exists"] is False
            options = await call("windowlit/options")
            assert options == {"home": "automatic", "profile": "automatic", "mqtt_url": "", "language": "auto", "model_url": "", "links": {}}, options
            assert set((await call("windowlit/data_info"))["files"]) == ({"lang/sv.json"} if (base.SOURCE / "lang").is_dir() else set()), "only the language that comes with Windowlit"
        assert (await me.admin("windowlit/list_files"))["files"] == []
        assert sorted(base.kept(config)) == [".storage/windowlit", "windowlit/.data_key"]
        twice = await me.hass.config_entries.flow.async_init("windowlit", context={"source": "user"})
        assert twice["type"] == "abort" and twice["reason"] == "single_instance_allowed"
        before = base.kept(config)
    async with base.running(config, http) as me:
        assert base.kept(config) == before, "a restart of an empty home saves nothing"
        await me.works()
    print("New home: empty and working, nothing saved before it is added, nothing more after a restart")


async def upgrade(version, root, http):
    config = root / "config"
    config.mkdir(parents=True)
    source = earlier(version, root / "released")
    base.real.install(source, config)
    async with base.running(config, http) as me:
        model = await furnished(me, config)
        url = await the_same(me, config, model)
        pages = await me.scripts()
        base.real.install(base.SOURCE, config)   # HACS has put the files in place; Home Assistant has not been restarted
        assert await me.value() == base.PLAN and await me.admin("windowlit/write", key="sg_between", value=[1]) == {}
        assert (await me.ask("GET", pages[0], signed=False))[0] == 200, "an open page still gets its code"
    before, backup = of_the_user(config), root / "backup"
    shutil.copytree(config, backup)

    async with base.running(config, http) as me:
        assert me.entry.data["version"] != json.loads((source / "manifest.json").read_text("utf8"))["version"]
        assert of_the_user(config) == before, "the upgrade itself changes nothing of the user's"
        assert await the_same(me, config, model) == url and await me.value("sg_between") == [1]
        status, _, headers = await me.ask("GET", pages[0], signed=False)
        assert status == 200 and headers["Cache-Control"] == "no-store", "a page from before the upgrade gets today's code"
        told = await me.value("sg_ladda_om")
        assert told["t"] > 0
        assert await me.admin("windowlit/delete", key="sg_check") == {}
    async with base.running(config, http) as me:
        assert await me.value("sg_ladda_om") == told, "an ordinary restart does not ask the screens again"
        await the_same(me, config, model)
    print(f"{version}: upgraded with a saved house; every key and file as before, the private address too")

    base.real.install(source, config)
    async with base.running(config, http) as me:
        await the_same(me, config, model)
    print(f"{version}: put back over the new one: it still reads everything")

    base.real.install(base.SOURCE, backup)   # the whole configuration folder from a backup, with the new version
    async with base.running(backup, http) as me:
        assert of_the_user(backup) == before
        assert await the_same(me, backup, model) == url
    print(f"{version}: a backup from then starts with the new version, as before")

    base.real.install(base.SOURCE, config)
    shutil.rmtree(config / "custom_components/windowlit")   # the files removed in HACS, the integration not
    before = of_the_user(config)
    async with base.running(config, http, start=False) as me:
        await start(me)
        assert me.entry.state.name != "LOADED" and not await me.panel() and await me.scripts() == []
        assert of_the_user(config) == before
        assert (await me.hass.config_entries.async_remove(me.entry.entry_id)) is not None
        assert of_the_user(config) == before
    base.real.install(base.SOURCE, config)
    async with base.running(config, http) as me:
        assert me.entry is None
        await me.add()
        await the_same(me, config, model)
    print(f"{version}: files removed first, then the integration, then installed again: plan, model, pictures and settings are back")


async def dies(config, at):
    """In a process of its own: the power goes at the `at`:th file of Windowlit's that the first start after an upgrade puts in place."""
    import aiohttp
    from atomicwrites import AtomicWriter
    commit, seen = AtomicWriter.commit, []

    def cut(self, f):
        if Path(self._path).name.startswith("windowlit"):
            seen.append(self._path)
            if len(seen) == at:
                os._exit(KILLED)
        commit(self, f)
    AtomicWriter.commit = cut
    async with aiohttp.ClientSession() as http:
        async with base.running(config, http):
            pass
    print("not cut off:", seen)


async def cut(root, http):
    source = earlier("0.4.0", root / "released")
    ready = root / "ready"
    ready.mkdir(parents=True)
    base.real.install(source, ready)
    async with base.running(ready, http) as me:
        model = await furnished(me, ready)
    before = of_the_user(ready)
    code = sorted(p.name for p in base.SOURCE.iterdir() if p.is_file())
    new_code = code + ["www", "translations", "brand"]

    def copy(name):
        config = root / name
        shutil.copytree(ready, config)
        return config, config / "custom_components/windowlit"

    def put(target, names):
        for name in names:
            if (base.SOURCE / name).is_dir():
                shutil.copytree(base.SOURCE / name, target / name, dirs_exist_ok=True)
            else:
                shutil.copyfile(base.SOURCE / name, target / name)

    config, target = copy("stopped")
    outcomes = {}
    for way in ("emptied first", "written over"):   # HACS empties the folder; a copy by hand writes over it
        for order in (new_code, new_code[::-1]):
            for n in sorted({0, 1, len(new_code) // 3, 2 * len(new_code) // 3, len(new_code) - 1}):
                shutil.rmtree(target)
                if way == "emptied first":
                    target.mkdir()
                else:
                    shutil.copytree(source, target, ignore=shutil.ignore_patterns("__pycache__"))
                put(target, order[:n])
                async with base.running(config, http, start=False) as me:
                    await start(me)
                    state = me.entry.state.name
                    assert (state == "LOADED") == await me.panel(), (way, n, state)
                    if state == "LOADED":
                        assert await me.value() == base.PLAN, (way, n)
                        assert {(await me.ask("GET", page, signed=False))[0] for page in await me.scripts()} == {200}, (way, n, "running without its code")
                assert of_the_user(config) == before, (way, order[:n], "an unfinished copy must not touch the home")
                outcomes[state] = outcomes.get(state, 0) + 1
    base.real.install(base.SOURCE, config)
    shutil.rmtree(target / "www")   # all the Python and none of the pages
    async with base.running(config, http, start=False) as me:
        await start(me)
        assert me.entry.state.name == "SETUP_ERROR" and "from the Marketplace (HACS)" in me.entry.reason and str(target) in me.entry.reason, (me.entry.state, me.entry.reason)
        assert me.entry.error_reason_translation_key == "files_missing" and not await me.panel() and of_the_user(config) == before
    base.real.install(base.SOURCE, config)
    async with base.running(config, http) as me:
        await the_same(me, config, model)
    print(f"The copy of the files stopped at {sum(outcomes.values())} places ({outcomes}): the home untouched each time; finished: as before")

    for at, what in ((1, "the storage"), (2, "the copy of the settings")):
        config, _ = copy(f"power-{at}")
        base.real.install(base.SOURCE, config)
        ended = await asyncio.to_thread(subprocess.run, [sys.executable, "-X", "utf8", __file__, ARGS[0], "--source", str(base.SOURCE), "--dies", str(config), str(at)],
                                        capture_output=True, text=True, encoding="utf8")
        assert ended.returncode == KILLED, (at, ended.returncode, ended.stdout[-300:], ended.stderr[-1500:])
        assert of_the_user(config) == before, what
        async with base.running(config, http) as me:
            await the_same(me, config, model)
            assert (await me.value("sg_ladda_om"))["t"] > 0, "the screens are told by the start that went well"
        print(f"The power went while {what} was saved in the first start: the whole earlier file is there, and the next start goes well")

    config, _ = copy("full")
    base.real.install(base.SOURCE, config)
    with base.full_disk():
        async with base.running(config, http, start=False) as me:
            await start(me)
            assert me.entry.state.name == "LOADED" and await me.value() == base.PLAN, (me.entry.state, me.entry.reason)
            assert await me.admin("windowlit/write", key="sg_planritning", value={}) == "not_saved"
            asked = me.entry.data.get("version")
    assert of_the_user(config) == before
    async with base.running(config, http) as me:
        assert me.entry.data["version"] != asked
        await the_same(me, config, model)
    print("The disk was full during the first start: the home is shown, a save says no, and the next start finishes the upgrade")


async def run(root, names):
    import aiohttp
    base.real.stand_ins(root)
    async with aiohttp.ClientSession() as http:
        for name in names:
            await (upgrade(name, root / name, http) if name in RELEASED else {"new": new, "cut": cut}[name](root / name, http))
    print("OK", ", ".join(names))


if __name__ == "__main__":
    if sys.platform == "win32":
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder:
        if "--dies" in ARGS:
            i = ARGS.index("--dies")
            base.real.stand_ins(Path(folder))
            asyncio.run(dies(Path(ARGS[i + 1]), int(ARGS[i + 2])))
        else:
            parts = ("new", *RELEASED, "cut")
            asyncio.run(run(Path(folder), [n for n in parts if n in ARGS] or list(parts)))
