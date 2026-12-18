from pathlib import Path

DATA_URL = "/windowlit_data"
FILES = ("hus.json", "house.json", "zb-modeller.json", "grasmatta.json", "robotkarta.json")
IMAGE_DIR, IMAGE_EXT, MAX_FILES = "bild", (".png", ".jpg", ".jpeg", ".webp", ".json"), 500


def item_list(folder) -> dict:
    root, out = Path(folder), {}
    if not root.is_dir():
        return out
    base = root.resolve()
    cand = [root / n for n in FILES]
    img = root / IMAGE_DIR
    if img.is_dir():
        cand += sorted(p for p in img.iterdir() if p.suffix.lower() in IMAGE_EXT)[:MAX_FILES]
    for p in cand:
        try:
            if p.is_file() and p.resolve().is_relative_to(base):
                out[p.relative_to(root).as_posix()] = int(p.stat().st_mtime)
        except OSError:
            continue
    return out


def register(hass):
    import voluptuous as vol
    from homeassistant.components import websocket_api
    from homeassistant.components.http import StaticPathConfig
    from .const import DOMAIN

    folder = Path(hass.config.path("windowlit", "data"))

    @websocket_api.websocket_command({vol.Required("type"): "windowlit/data_info"})
    @websocket_api.async_response
    async def _info(hass, connection, msg):
        connection.send_result(msg["id"], {"url": DATA_URL + "/", "files": await hass.async_add_executor_job(item_list, folder)})

    async def setup():
        await hass.async_add_executor_job(lambda: folder.mkdir(parents=True, exist_ok=True))
        await hass.http.async_register_static_paths([StaticPathConfig(DATA_URL, str(folder), False)])
        websocket_api.async_register_command(hass, _info)
        hass.data[DOMAIN]["dataomrade"] = folder
    return setup()
