"""Filer (.glb) i <config>/windowlit/filer/ (P4d, design 3.2). Logiken i klassen Filer är ren Python (provas utan HA);
HTTP-vyerna och websocket-kommandona nedan binder den till Home Assistant. Bara admin skriver, alla inloggade läser."""
import re
import secrets
from pathlib import Path

NAME_RE = re.compile(r"^glb_[a-z0-9]{6,24}\.glb$")
MAX_FILE = 8 * 1024 * 1024
MAX_TOTAL = 64 * 1024 * 1024
MAGIC = b"glTF"


class Rejected(Exception):
    """Filen eller namnet godtas inte (blir HTTP 400)."""


class Files:
    def __init__(self, folder):
        self.folder = Path(folder)

    def item_list(self):
        if not self.folder.is_dir():
            return []
        return sorted(({"namn": p.name, "byte": p.stat().st_size} for p in self.folder.iterdir() if NAME_RE.match(p.name)), key=lambda x: x["namn"])

    def total_size(self):
        return sum(f["byte"] for f in self.item_list())

    def save(self, data):
        """Kontrollerar och skriver en fil; returnerar det nya namnet. Fel -> Rejected, ingen fil skrivs."""
        if not isinstance(data, (bytes, bytearray)) or not data:
            raise Rejected("tom fil")
        if len(data) > MAX_FILE:
            raise Rejected("filen är större än 8 MB")
        if bytes(data[:4]) != MAGIC:
            raise Rejected("filen är ingen .glb (glTF)")
        if self.total_size() + len(data) > MAX_TOTAL:
            raise Rejected("lagringsutrymmet för 3D-modeller (64 MB) är fullt")
        self.folder.mkdir(parents=True, exist_ok=True)
        for _ in range(5):
            file_name = "glb_" + secrets.token_hex(6) + ".glb"
            if not (self.folder / file_name).exists():
                (self.folder / file_name).write_bytes(bytes(data))
                return file_name
        raise Rejected("kunde inte välja ett filnamn")

    def path_for(self, file_name):
        if not isinstance(file_name, str) or not NAME_RE.match(file_name):
            raise Rejected("felaktigt filnamn")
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
    """Registrerar vyerna och websocket-kommandona (anropas från __init__)."""
    import voluptuous as vol
    from aiohttp import web
    from homeassistant.components import websocket_api
    from homeassistant.components.http import HomeAssistantView
    from .const import DOMAIN

    files = Files(hass.config.path("windowlit", "filer"))
    hass.data[DOMAIN]["filer"] = files

    class Upload(HomeAssistantView):
        url = "/api/windowlit/fil"
        name = "api:windowlit:fil"
        requires_auth = True

        async def post(self, request):
            if not request["hass_user"].is_admin:
                return self.json_message("Bara administratörer får ladda upp 3D-modeller", 403)
            multipart = await request.multipart()
            field = await multipart.next()
            if field is None or field.name != "file":
                return self.json_message("Fältet file saknas", 400)
            data = bytearray()
            while True:
                chunk = await field.read_chunk(256 * 1024)
                if not chunk:
                    break
                data += chunk
                if len(data) > MAX_FILE:
                    return self.json_message("filen är större än 8 MB", 400)
            try:
                file_name = await hass.async_add_executor_job(files.save, bytes(data))
            except Rejected as e:
                return self.json_message(str(e), 400)
            return self.json({"namn": file_name, "byte": len(data)})

    class Download(HomeAssistantView):
        url = "/api/windowlit/fil/{namn}"
        name = "api:windowlit:fil_hamta"
        requires_auth = True

        async def get(self, request, **route):
            file_name = route["namn"]
            try:
                data = await hass.async_add_executor_job(files.read, file_name)
            except Rejected:
                return self.json_message("Felaktigt filnamn", 400)
            except FileNotFoundError:
                return self.json_message("Filen finns inte", 404)
            return web.Response(body=data, content_type="model/gltf-binary", headers={"Cache-Control": "private, max-age=86400"})

    hass.http.register_view(Upload())
    hass.http.register_view(Download())

    @websocket_api.websocket_command({vol.Required("type"): "windowlit/fil_lista"})
    @websocket_api.require_admin
    @websocket_api.async_response
    async def _list_files(hass, connection, msg):
        connection.send_result(msg["id"], {"filer": await hass.async_add_executor_job(files.item_list), "max_totalt": MAX_TOTAL})

    @websocket_api.websocket_command({vol.Required("type"): "windowlit/fil_ta_bort", vol.Required("namn"): str})
    @websocket_api.require_admin
    @websocket_api.async_response
    async def _delete(hass, connection, msg):
        try:
            gone = await hass.async_add_executor_job(files.delete, msg["namn"])
        except Rejected as e:
            connection.send_error(msg["id"], "nekad", str(e))
            return
        connection.send_result(msg["id"], {"borttagen": gone})

    websocket_api.async_register_command(hass, _list_files)
    websocket_api.async_register_command(hass, _delete)


# Befintlig import i __init__.py.
registrera = register
