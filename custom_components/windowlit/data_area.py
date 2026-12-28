import asyncio
import gzip
import hmac
import logging
import os
import re
import secrets
import threading
from email.utils import formatdate
from pathlib import Path

_LOGGER = logging.getLogger(__name__)
DATA_URL = "/windowlit_data"
PLANT_FILES = {"plants.json": "vaxter.json", "care.json": "skotsel.json", "shadow.json": "skugga.json"}
FILES = (*PLANT_FILES, *PLANT_FILES.values(), "hus.json", "house.json", "zb-modeller.json", "grasmatta.json", "robotkarta.json", "robot-map.json")
MEDIA_DIRS = ("sgbild", "sgytor")   # pictures, and surfaces with drawings, in the media folder of Home Assistant
IMAGE_DIR, IMAGE_EXT, MAX_FILES = "bild", (".png", ".jpg", ".jpeg", ".webp", ".json"), 500
LANG_DIR = "lang"
SHIPPED = Path(__file__).with_name("lang")   # the languages that come with Windowlit
PACK_FROM, PACK_KEEP = 64 * 1024, 8 * 1024 * 1024   # bytes: a smaller file goes out as it is; the packed copies kept in memory together
TYPES = {".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".css": "text/css"}   # text that shrinks
_KEEPING = threading.Lock()
SET_OLD, SET_NEW = {"house": "hus", "plot": "tomt"}, {"hus": "house", "tomt": "plot"}   # picture sets; "plan" has the same name in both


def old_name(name):
    if name in PLANT_FILES: return PLANT_FILES[name]
    if name == "quick-plan.json": return "snabbkort-plan.json"
    if name == "robot-map.json": return "robotkarta.json"
    if name == "house.json": return "hus.json"
    m = re.fullmatch(r"quick-(house|plot|plan)(-portrait)?-rooms\.json", name)
    return f"snabbkort-{SET_OLD.get(m[1], m[1])}{m[2] or ''}-rum.json" if m else None


def new_name(name):
    for current, legacy in PLANT_FILES.items():
        if name == legacy: return current
    if name == "snabbkort-plan.json": return "quick-plan.json"
    if name == "robotkarta.json": return "robot-map.json"
    if name == "hus.json": return "house.json"
    m = re.fullmatch(r"snabbkort-(hus|tomt|plan)(-portrait)?-rum\.json", name)
    return f"quick-{SET_NEW.get(m[1], m[1])}{m[2] or ''}-rooms.json" if m else None


def _inside(folder):
    """What is in the folder; nothing when it is missing or may not be read: the other files still count."""
    try:
        return list(folder.iterdir())
    except OSError:
        return []


def languages(folder) -> dict:
    """Which languages there are: code -> file. The one place that says so: the settings and the card read it, English is built into the card.
    A file somebody has put in the data area (windowlit/data/lang) goes before the one that came with Windowlit."""
    out = {}
    for lang in (SHIPPED, Path(folder) / LANG_DIR):
        for p in sorted(_inside(lang)):
            try:
                if re.fullmatch(r"[a-z]{2,3}\.json", p.name) and p.stem != "en" and p.is_file() and p.resolve().is_relative_to(lang.parent.resolve()):
                    out[p.stem] = p
            except OSError:
                continue
    return out


def item_list(folder) -> dict:
    root, out = Path(folder), {}
    for code, p in languages(root).items():
        try:
            out[f"{LANG_DIR}/{code}.json"] = int(p.stat().st_mtime)
        except OSError:
            continue
    if not root.is_dir():
        return out
    base = root.resolve()
    cand = [root / n for n in FILES]
    img = root / IMAGE_DIR
    cand += sorted(p for p in _inside(img) if p.suffix.lower() in IMAGE_EXT)[:MAX_FILES]
    lng = root / LANG_DIR
    cand += sorted(p for p in _inside(lng) if re.fullmatch(r"[a-z]{2,3}(-[A-Za-z]{2,4})?\.json", p.name))[:50]
    for p in cand:
        try:
            if p.is_file() and p.resolve().is_relative_to(base):
                out[p.relative_to(root).as_posix()] = int(p.stat().st_mtime)
        except OSError:
            continue
    for k, v in list(out.items()):
        d, _, n = k.rpartition("/")
        e = new_name(n)
        if e and (d + "/" if d else "") + e not in out:
            out[(d + "/" if d else "") + e] = v
    return out


def load_token(path):
    """Private URL key for the data area (kept outside the served folder). Only authenticated users get it, via windowlit/data_info."""
    p = Path(path)
    try:
        t = p.read_text("utf8").strip()
        if re.fullmatch(r"[A-Za-z0-9_-]{32,}", t):
            return t
    except (FileNotFoundError, UnicodeDecodeError):   # a key that is there but cannot be read is not replaced: every saved address would stop working
        pass
    return new_token(p)


def new_token(path):
    """Write a new key in one step: a full disk or a crash leaves the earlier key in place."""
    p = Path(path)
    p.parent.mkdir(parents=True, exist_ok=True)
    t = secrets.token_urlsafe(32)
    tmp = p.with_name(p.name + ".new")
    tmp.unlink(missing_ok=True)
    with open(os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w", encoding="utf8") as f:   # only Home Assistant itself may read the key
        f.write(t)
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp, p)
    return t


async def replace_key(hass):
    """New private key at once: every address given out earlier stops working. Open cards ask for the new address (fn/datadir.js)."""
    from homeassistant.helpers.dispatcher import async_dispatcher_send
    from .const import DOMAIN
    from .websocket import SIGNAL
    view = hass.data[DOMAIN]["data_view"]
    async with view.lock:
        view.key = await hass.async_add_executor_job(new_token, hass.config.path("windowlit", ".data_key"))
    async_dispatcher_send(hass, SIGNAL, "data_area")


def split_key(path, token):
    """'<token>/<rel>' -> rel when the key matches (constant-time), else None."""
    key, _, rel = path.partition("/")
    return rel if rel and hmac.compare_digest(key.encode(), token.encode()) else None


def packed(f, kept, types=(".json",), least=None):
    """A file of text as (gzip bytes, etag), packed once per version of the file; None = send the file as it is.
    A drawn house shrinks to about a fifth, the card's code to a third. The file is looked at every time, so what is sent is never older than the file."""
    if f.suffix not in types:
        return None
    st = f.stat()
    if st.st_size < (PACK_FROM if least is None else least):
        return None
    tag = f"{st.st_mtime_ns:x}-{st.st_ctime_ns:x}-{st.st_size:x}-gz"   # ctime: also a file that was replaced by one with the same time and size
    with _KEEPING:
        hit = kept.pop(str(f), None)
        if hit is not None and hit[1] == tag:
            kept[str(f)] = hit   # last = used most recently
            return hit
    hit = (gzip.compress(f.read_bytes(), 6, mtime=0), tag)
    with _KEEPING:
        kept[str(f)] = hit
        while len(kept) > 1 and sum(len(b) for b, _ in kept.values()) > PACK_KEEP:
            kept.pop(next(iter(kept)))
    return hit


def reply(f, headers, kept, extra=None, **which):
    """The answer with one file: packed for whoever reads gzip, else the bytes of the file. The same content both ways."""
    from aiohttp import web
    extra = dict(extra or {})
    if f.suffix in TYPES:
        extra["Vary"] = "Accept-Encoding"
    hit = packed(f, kept, **which) if takes_gzip(headers) else None
    if hit:
        body, tag = hit
        head = {**extra, "ETag": f'"{tag}"', "Last-Modified": formatdate(f.stat().st_mtime, usegmt=True)}
        if f'"{tag}"' in headers.get("If-None-Match", ""):
            return web.Response(status=304, headers=head)
        return web.Response(body=body, headers={**head, "Content-Type": TYPES[f.suffix], "Content-Encoding": "gzip"})
    if f.suffix in TYPES:
        extra["Content-Type"] = TYPES[f.suffix]
    if any(f.with_name(f.name + end).exists() for end in (".gz", ".br")):   # the web server would send that copy without asking how old it is
        return web.Response(body=f.read_bytes(), headers={"Content-Type": "application/octet-stream", **extra})
    r = web.FileResponse(f)   # knows Range, HEAD and If-None-Match by itself
    r.headers.update(extra)
    return r


def takes_gzip(headers):
    """The client reads gzip and asks for the whole file."""
    if "Range" in headers:
        return False
    for part in headers.get("Accept-Encoding", "").lower().split(","):
        name, _, q = part.partition(";")
        if name.strip() == "gzip":
            return q.replace(" ", "") not in ("q=0", "q=0.0", "q=0.00", "q=0.000")
    return False


def media_folders(root):
    """Older versions of Home Assistant refuse an upload to a folder that is not there. A media folder that cannot be written to stops nothing else."""
    for name in MEDIA_DIRS if root else ():
        try:
            (Path(root) / name).mkdir(parents=True, exist_ok=True)
        except OSError as err:
            _LOGGER.warning("The folder %s could not be made in the media folder, so pictures cannot be saved: %s", name, err)


async def prepare(hass):
    """The folder and its private key: what can fail, before anything is registered. Raises OSError."""
    from .const import DOMAIN

    def read():
        Path(hass.config.path("windowlit", "data")).mkdir(parents=True, exist_ok=True)
        media_folders(hass.config.media_dirs.get("local"))
        return load_token(hass.config.path("windowlit", ".data_key"))
    running = hass.data[DOMAIN]
    key = await hass.async_add_executor_job(read)
    if "data_view" in running:
        running["data_view"].key = key
    else:
        running["data_key"] = key
    await _changes(hass, running)


async def _changes(hass, running):
    """The setting "save_changes": every change goes to a small file of its own instead of writing the whole home again (store.py). Off until it is chosen."""
    from .const import DOMAIN
    entries = hass.config_entries.async_entries(DOMAIN)
    on = bool(entries) and entries[0].options.get("save_changes") is True
    await running["lager"].keep_changes(running["store"].path, on)
    if running["lager"].keeps_changes and "finish" not in running:
        from homeassistant.const import EVENT_HOMEASSISTANT_FINAL_WRITE

        async def finish(_event):
            await running["lager"].finish()
        running["finish"] = hass.bus.async_listen_once(EVENT_HOMEASSISTANT_FINAL_WRITE, finish)


def register(hass):
    import voluptuous as vol
    from homeassistant.components import websocket_api
    from aiohttp import web
    from homeassistant.components.http import HomeAssistantView
    from .const import DOMAIN

    folder = Path(hass.config.path("windowlit", "data"))

    class DataView(HomeAssistantView):
        url = DATA_URL + "/{path:.*}"
        name = "windowlit:data"
        requires_auth = False

        def __init__(self, root, key):
            self.root, self.key, self.lock, self.kept, self.packing = root, key, asyncio.Lock(), {}, threading.Lock()

        async def get(self, request, path):
            rel = split_key(path, self.key)
            if rel is None or not hass.data[DOMAIN]["active"]:   # removed or switched off: the plan and the pictures are not handed out
                return web.Response(status=404)
            return await hass.async_add_executor_job(self._file, rel, request.headers)

        head = get

        def _file(self, path, headers):
            base = self.root.resolve()
            for rel in (path, (lambda p: (p.parent / old_name(p.name)).as_posix() if old_name(p.name) else None)(Path(path))):
                if not rel:
                    continue
                try:
                    f = (base / rel).resolve()
                    if f.is_file() and f.is_relative_to(base):
                        return self._reply(f, headers)
                except (OSError, ValueError):
                    pass
            try:   # not in the data area: a language that came with Windowlit
                f = languages(base).get(Path(path).stem) if re.fullmatch(LANG_DIR + r"/[a-z]{2,3}\.json", path) else None
                if f:
                    return self._reply(f, headers)
            except OSError:
                pass
            return web.Response(status=404)

        def _reply(self, f, headers):
            with self.packing:   # two screens that start at once pack the file once
                return reply(f, headers, self.kept)

    @websocket_api.websocket_command({vol.Required("type"): "windowlit/data_info"})
    @websocket_api.async_response
    async def _info(hass, connection, msg):
        connection.send_result(msg["id"], {"url": DATA_URL + "/" + hass.data[DOMAIN]["data_view"].key + "/", "files": await hass.async_add_executor_job(item_list, folder)})

    view = DataView(folder, hass.data[DOMAIN].pop("data_key"))
    hass.data[DOMAIN]["data_view"] = view
    hass.http.register_view(view)
    websocket_api.async_register_command(hass, _info)
    hass.data[DOMAIN]["data_area"] = folder
