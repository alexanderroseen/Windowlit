import logging
import re
import secrets
import threading
from pathlib import Path

_LOGGER = logging.getLogger(__name__)
NAME_RE = re.compile(r"^glb_[a-z0-9]{6,24}\.glb$")
MAX_FILE = 8 * 1024 * 1024
MAX_HOUSE = 32 * 1024 * 1024   # a whole house in one file, already made lighter by the card (glb-house.js)
MAX_TOTAL = 128 * 1024 * 1024
MAGIC = b"glTF"
_SAVING = threading.Lock()   # two uploads at once are counted one after the other, or both would fit where only one does


class Rejected(Exception):
    pass


class Files:
    def __init__(self, folder):
        self.folder = Path(folder)

    def item_list(self):
        if not self.folder.is_dir():
            return []
        return sorted(({"name": p.name, "size": p.stat().st_size} for p in self.folder.iterdir() if NAME_RE.match(p.name)), key=lambda x: x["name"])

    def total_size(self):
        return sum(f["size"] for f in self.item_list())

    def save(self, data, most=MAX_FILE):
        if not isinstance(data, (bytes, bytearray)) or not data:
            raise Rejected("empty file")
        if len(data) > most:
            raise Rejected(f"the file is larger than {most // 1048576} MB")
        if bytes(data[:4]) != MAGIC:
            raise Rejected("the file is not a .glb (glTF)")
        with _SAVING:
            return self._put(data)

    def _put(self, data):
        if self.total_size() + len(data) > MAX_TOTAL:
            raise Rejected("the storage for 3D models (128 MB) is full")
        self.folder.mkdir(parents=True, exist_ok=True)
        for _ in range(5):
            file_name = "glb_" + secrets.token_hex(6) + ".glb"
            if not (self.folder / file_name).exists():
                part = self.folder / (file_name + ".part")   # a full disk leaves no half model behind
                try:
                    part.write_bytes(bytes(data))
                    part.replace(self.folder / file_name)
                finally:
                    part.unlink(missing_ok=True)
                return file_name
        raise Rejected("could not pick a file name")

    def path_for(self, file_name):
        if not isinstance(file_name, str) or not NAME_RE.match(file_name):
            raise Rejected("invalid file name")
        return self.folder / file_name

    def read(self, file_name):
        p = self.path_for(file_name)
        if not p.is_file():
            raise FileNotFoundError(file_name)
        return p.read_bytes()

    def delete(self, file_name):
        p = self.path_for(file_name)
        if not p.is_file():
            return False
        p.unlink()
        return True


def register(hass):
    import voluptuous as vol
    from aiohttp import web
    from homeassistant.components import websocket_api
    from homeassistant.components.http import HomeAssistantView
    from .const import DOMAIN
    from .websocket import add_command, changes

    files = Files(hass.config.path("windowlit", "files"))
    hass.data[DOMAIN]["files"] = files

    class Upload(HomeAssistantView):
        url = "/api/windowlit/files"
        extra_urls = ["/api/windowlit/fil"]   # the address up to 0.2.5
        name = "api:windowlit:files"
        requires_auth = True

        async def post(self, request):
            if not request["hass_user"].is_admin:
                return self.json_message("Only administrators can upload 3D models", 403)
            if not hass.data[DOMAIN]["active"]:
                return self.json_message("Windowlit is not running: nothing was saved", 503)
            multipart = await request.multipart()
            field = await multipart.next()
            if field is None or field.name != "file":
                return self.json_message("The file field is missing", 400)
            most = MAX_HOUSE if request.query.get("kind") == "house" else MAX_FILE
            data = bytearray()
            while True:
                chunk = await field.read_chunk(256 * 1024)
                if not chunk:
                    break
                data += chunk
                if len(data) > most:
                    return self.json_message(f"the file is larger than {most // 1048576} MB", 400)
            try:
                file_name = await hass.async_add_executor_job(files.save, bytes(data), most)
            except Rejected as e:
                return self.json_message(str(e), 400)
            except OSError as e:
                _LOGGER.error("The 3D model could not be saved: %s", e)
                return self.json_message("Could not save the 3D model: the disk is full or Home Assistant may not write to it", 507)
            return self.json({"name": file_name, "namn": file_name, "size": len(data)})   # "namn": the name up to 0.2.5

    class Download(HomeAssistantView):
        url = "/api/windowlit/files/{name}"
        extra_urls = ["/api/windowlit/fil/{name}"]   # the address up to 0.2.5
        name = "api:windowlit:file"
        requires_auth = True

        async def get(self, request, **route):
            file_name = route["name"]
            try:
                data = await hass.async_add_executor_job(files.read, file_name)
            except Rejected:
                return self.json_message("Invalid file name", 400)
            except FileNotFoundError:
                return self.json_message("The file does not exist", 404)
            return web.Response(body=data, content_type="model/gltf-binary", headers={"Cache-Control": "private, max-age=86400"})

    hass.http.register_view(Upload())
    hass.http.register_view(Download())

    @websocket_api.require_admin
    @websocket_api.async_response
    async def _list_files(hass, connection, msg):
        items = await hass.async_add_executor_job(files.item_list)
        connection.send_result(msg["id"], {"files": items, "filer": [{"namn": f["name"], "byte": f["size"]} for f in items], "max_total": MAX_TOTAL})

    @websocket_api.require_admin
    @websocket_api.async_response
    @changes
    async def _delete(hass, connection, msg):
        try:
            gone = await hass.async_add_executor_job(files.delete, msg.get("name") or msg.get("namn"))
        except Rejected as e:
            connection.send_error(msg["id"], "denied", str(e))
            return
        connection.send_result(msg["id"], {"deleted": gone, "borttagen": gone})

    add_command(hass, _list_files, "list_files", "fil_lista")
    add_command(hass, _delete, "delete_file", "fil_ta_bort", {vol.Optional("name"): str, vol.Optional("namn"): str})


registrera = register
