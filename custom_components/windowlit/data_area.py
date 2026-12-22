import hmac
import re
import secrets
from pathlib import Path

DATA_URL = "/windowlit_data"
PLANT_FILES = {"plants.json": "vaxter.json", "care.json": "skotsel.json", "shadow.json": "skugga.json"}
FILES = (*PLANT_FILES, *PLANT_FILES.values(), "hus.json", "house.json", "zb-modeller.json", "grasmatta.json", "robotkarta.json", "robot-map.json")
IMAGE_DIR, IMAGE_EXT, MAX_FILES = "bild", (".png", ".jpg", ".jpeg", ".webp", ".json"), 500
LANG_DIR = "lang"
SET_OLD, SET_NEW = {"house": "hus", "plot": "tomt"}, {"hus": "house", "tomt": "plot"}   # picture sets; "plan" has the same name in both


def old_name(name):
    if name in PLANT_FILES: return PLANT_FILES[name]
    if name == "quick-plan.json": return "snabbkort-plan.json"
    if name == "robot-map.json": return "robotkarta.json"
    m = re.fullmatch(r"quick-(house|plot|plan)(-portrait)?-rooms\.json", name)
    return f"snabbkort-{SET_OLD.get(m[1], m[1])}{m[2] or ''}-rum.json" if m else None


def new_name(name):
    for current, legacy in PLANT_FILES.items():
        if name == legacy: return current
    if name == "snabbkort-plan.json": return "quick-plan.json"
    if name == "robotkarta.json": return "robot-map.json"
    m = re.fullmatch(r"snabbkort-(hus|tomt|plan)(-portrait)?-rum\.json", name)
    return f"quick-{SET_NEW.get(m[1], m[1])}{m[2] or ''}-rooms.json" if m else None


def item_list(folder) -> dict:
    root, out = Path(folder), {}
    if not root.is_dir():
        return out
    base = root.resolve()
    cand = [root / n for n in FILES]
    img = root / IMAGE_DIR
    if img.is_dir():
        cand += sorted(p for p in img.iterdir() if p.suffix.lower() in IMAGE_EXT)[:MAX_FILES]
    lng = root / LANG_DIR
    if lng.is_dir():
        cand += sorted(p for p in lng.iterdir() if re.fullmatch(r"[a-z]{2,3}(-[A-Za-z]{2,4})?\.json", p.name))[:50]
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
    except OSError:
        pass
    p.parent.mkdir(parents=True, exist_ok=True)
    t = secrets.token_urlsafe(32)
    p.write_text(t, "utf8")
    p.chmod(0o600)   # only Home Assistant itself may read the key
    return t


def split_key(path, token):
    """'<token>/<rel>' -> rel when the key matches (constant-time), else None."""
    key, _, rel = path.partition("/")
    return rel if rel and hmac.compare_digest(key.encode(), token.encode()) else None


def register(hass):
    import voluptuous as vol
    from homeassistant.components import websocket_api
    from aiohttp import web
    from homeassistant.components.http import HomeAssistantView
    from .const import DOMAIN

    folder = Path(hass.config.path("windowlit", "data"))
    token = load_token(hass.config.path("windowlit", ".data_key"))

    class DataView(HomeAssistantView):
        url = DATA_URL + "/{path:.*}"
        name = "windowlit:data"
        requires_auth = False

        def __init__(self, root, key):
            self.root, self.key = root, key

        async def get(self, request, path):
            rel = split_key(path, self.key)
            if rel is None:
                return web.Response(status=404)
            return await hass.async_add_executor_job(self._file, rel)

        def _file(self, path):
            base = self.root.resolve()
            for rel in (path, (lambda p: (p.parent / old_name(p.name)).as_posix() if old_name(p.name) else None)(Path(path))):
                if not rel:
                    continue
                try:
                    f = (base / rel).resolve()
                    if f.is_file() and f.is_relative_to(base):
                        return web.FileResponse(f)
                except (OSError, ValueError):
                    pass
            return web.Response(status=404)

    @websocket_api.websocket_command({vol.Required("type"): "windowlit/data_info"})
    @websocket_api.async_response
    async def _info(hass, connection, msg):
        connection.send_result(msg["id"], {"url": DATA_URL + "/" + token + "/", "files": await hass.async_add_executor_job(item_list, folder)})

    async def setup():
        await hass.async_add_executor_job(lambda: folder.mkdir(parents=True, exist_ok=True))
        hass.http.register_view(DataView(folder, token))
        websocket_api.async_register_command(hass, _info)
        hass.data[DOMAIN]["data_area"] = folder
    return setup()
