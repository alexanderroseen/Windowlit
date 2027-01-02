"""The satellite picture under the map of the area.

It is fetched once, by Home Assistant, from EOX (Sentinel-2 cloudless 2016, CC BY 4.0) and kept here. The screens never ask the
internet. One picture for each level covers the same three by three tiles as the map (area_map.py), so the server learns no more
about where the home is than the map server does. EOX asks for few and spread out questions, and that the pictures are kept.

Close to the home the satellite sees too little. A country that gives its aerial photos away, without an account, has a row in NEAR:
they lie on top of the satellite picture, which is the same everywhere. They cover the same tiles as the streets (level 14), and are
asked for by themselves, since that server learns about where the home is too.
"""
import asyncio
import base64
import logging
import math
import time
from pathlib import Path

from .area_map import NEAR as CLOSE, tile_at
from . import lantmateriet as lm

SWEDEN = {"source": lm.PHOTO, "box": (55.0, 10.9, 69.1, 24.3)}

_LOGGER = logging.getLogger(__name__)
HOST = "https://tiles.maps.eox.at/wms"
SOURCE = "EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016 & 2017)"
VERSION = 1
LEVELS = (3, 5, 6, 7, 8, 9, 10, 11, 12)
TILE = 512                                  # pixels: a picture is sharp to one level below its own, where the satellite sees no more
HALF = math.pi * 6378137                    # metres from the middle of the map to its edge
MOST = 4 * 1024 * 1024
COOLDOWN_SECONDS = 60
# Aerial photos by country: the address up to the box, what has to be said about where they come from, and the corners of the country
# (south, west, north, east). Read the terms at the source before a row is added: they have to allow that the pictures are kept.
NEAR = {
    "NL": {"url": "https://service.pdok.nl/hwh/luchtfotorgb/wms/v1_0?service=WMS&version=1.1.1&request=GetMap&layers=Actueel_ortho25&styles=&srs=EPSG:3857&format=image/jpeg",
           "source": "Beeldmateriaal.nl (CC BY 4.0)", "box": (50.7, 3.3, 53.6, 7.3)},
    "FR": {"url": "https://data.geopf.fr/wms-r/wms?service=WMS&version=1.3.0&request=GetMap&layers=ORTHOIMAGERY.ORTHOPHOTOS&styles=&crs=EPSG:3857&format=image/jpeg",
           "source": "IGN – BD ORTHO® (Licence Ouverte 2.0)", "box": (41.3, -5.2, 51.1, 9.6)},
}
SHARP = 1024                                # pixels: one tile of an aerial photo, about 0.7 m for each on the finest level at 52 degrees north


def pieces(lat, lon, z):
    """(x, y, wide, high) in tiles. One piece, or two where the world ends in the east and goes on in the west."""
    n = 2 ** z
    x, y = tile_at(lat, lon, z)
    top, bottom = max(0, y - 1), min(n - 1, y + 1)
    columns = [(x + d) % n for d in (-1, 0, 1)]
    found = []
    for c in columns:
        if found and c == found[-1][0] + found[-1][1]:
            found[-1][1] += 1
        else:
            found.append([c, 1])
    return [(c, top, wide, bottom - top + 1) for c, wide in found]


def near_source(country, lat, lon):
    """The row of the country the home is in, or None. A home that is said to be in the country but lies outside it has none."""
    found = SWEDEN if (country or "").upper() == "SE" else NEAR.get((country or "").upper())
    return found if found and found["box"][0] <= lat <= found["box"][2] and found["box"][1] <= lon <= found["box"][3] else None


def near_pieces(lat, lon):
    """(z, x, y) of the aerial photos: three by three tiles, and the same ground once more on the level below."""
    n = 2 ** CLOSE
    x, y = tile_at(lat, lon, CLOSE)
    wide = [((x + dx) % n, y + dy) for dy in (-1, 0, 1) for dx in (-1, 0, 1)]
    return [(CLOSE, *t) for t in wide] + [(CLOSE + 1, 2 * a + i, 2 * b + j) for a, b in wide for j in (0, 1) for i in (0, 1)]


def box_of(z, x, y, wide, high):
    size = 2 * HALF / 2 ** z
    return ",".join(f"{v:.3f}" for v in (x * size - HALF, HALF - (y + high) * size, (x + wide) * size - HALF, HALF - y * size))


def address(z, x, y, wide, high):
    return (f"{HOST}?service=WMS&version=1.1.1&request=GetMap&layers=s2cloudless_3857&styles=&srs=EPSG:3857&format=image/jpeg"
            f"&bbox={box_of(z, x, y, wide, high)}&width={wide * TILE}&height={high * TILE}")


def near_address(source, z, x, y):
    return f"{source['url']}&bbox={box_of(z, x, y, 1, 1)}&width={SHARP}&height={SHARP}"


def place(lat, lon):
    return list(tile_at(lat, lon, max(LEVELS)))


def usable(kept, lat, lon):
    return bool(kept) and kept.get("v") == VERSION and kept.get("at") == place(lat, lon)


class AreaPhoto:
    def __init__(self, hass, store, folder):
        self.hass, self.store, self.folder = hass, store, Path(folder)
        self.kept, self.loaded = None, False
        self.lock = asyncio.Lock()
        self.latest = self.latest_near = None

    async def read(self):
        if not self.loaded:
            self.kept, self.loaded = await self.store.async_load(), True
        c = self.hass.config
        return self.kept if usable(self.kept, c.latitude, c.longitude) else None

    def source(self):
        c = self.hass.config
        return near_source(getattr(c, "country", None), c.latitude, c.longitude)

    def near(self, kept):
        """The aerial photos that are kept for this home, or None."""
        found, c = (kept or {}).get("near"), self.hass.config
        source = self.source()
        z = CLOSE + int(source is SWEDEN)
        return found if (found and source and found.get("source") == source["source"]
                         and found.get("at") == list(tile_at(c.latitude, c.longitude, z))) else None

    async def offered(self):
        if self.source() is not SWEDEN:
            return bool(self.source())
        return await self.hass.async_add_executor_job(lambda: bool(lm.account(self.hass.config, "photo")))

    async def picture(self, name):
        """One picture, by a name that the list has. None: it is not there any more."""
        kept = await self.read()
        if not kept or name not in [p["name"] for p in [*kept["pictures"], *(self.near(kept) or {}).get("pictures", [])]]:
            return None
        try:
            return await self.hass.async_add_executor_job((self.folder / name).read_bytes)
        except OSError:
            return None

    def _save(self, name, b):
        self.folder.mkdir(parents=True, exist_ok=True)
        part = self.folder / (name + ".part")
        part.write_bytes(b)
        part.replace(self.folder / name)

    def _whole(self, name):
        """A picture from a fetch that stopped half way is not asked for again."""
        try:
            return (self.folder / name).stat().st_size > 0
        except OSError:
            return False

    def _tidy(self, names):
        for f in [*self.folder.glob("*.jpg"), *self.folder.glob("*.part")]:
            if f.name not in names:
                f.unlink(missing_ok=True)

    async def _get(self, session, timeout, name, url):
        """One picture from the internet to the disk, unless it is there already."""
        run = self.hass.async_add_executor_job
        if await run(self._whole, name):
            return
        async with session.get(url, timeout=timeout) as r:
            r.raise_for_status()
            b = bytearray()
            async for some in r.content.iter_chunked(65536):
                b += some
                if len(b) > MOST:
                    raise ValueError("the picture is too large")
        if b[:3] != b"\xff\xd8\xff" or b[-2:] != b"\xff\xd9":   # a refusal comes as text, with the status 200
            raise ValueError("the answer is not a whole picture")
        await run(self._save, name, bytes(b))

    async def _keep(self, kept):
        self.kept = kept
        try:
            await self.store.async_save(kept)
        except Exception as err:   # shown all the same, and listed again after a restart without asking the servers
            _LOGGER.warning("The list of satellite pictures could not be saved: %s", err)
        await self.hass.async_add_executor_job(self._tidy, {p["name"] for p in [*kept["pictures"], *(self.near(kept) or {}).get("pictures", [])]})

    async def fetch(self, session, timeout, now=None, *, near=False):
        """Returns the list, or None when it is too early to try again. Two screens that ask at once get the same pictures.
        near: the aerial photos too, where the country has them. What is kept already is not asked for again."""
        run = self.hass.async_add_executor_job
        async with self.lock:
            kept = await self.read()
            if kept and not all([await run(self._whole, p["name"]) for p in kept["pictures"]]):
                kept = None
            source = self.source() if near else None
            close = self.near(kept)
            if close and source and not all([await run(self._whole, p["name"]) for p in close["pictures"]]):
                close = None
            if kept and (close or not source):
                return kept
            now = time.monotonic() if now is None else now
            latest = self.latest_near if source and kept else self.latest
            if latest is not None and now - latest < COOLDOWN_SECONDS:
                return None
            if not kept:
                self.latest = now
            if source:
                self.latest_near = now
            c = self.hass.config
            lat, lon = c.latitude, c.longitude
            gate = asyncio.Semaphore(2)

            async def one(z, x, y, wide, high):
                name = f"{z}-{x}-{y}-{wide}.jpg"
                async with gate:
                    await self._get(session, timeout, name, address(z, x, y, wide, high))
                return {"z": z, "x": x, "y": y, "wide": wide, "high": high, "name": name}

            async def sharp(z, x, y):
                name = f"near-{z}-{x}-{y}.jpg"
                async with gate:
                    await self._get(session, timeout, name, near_address(source, z, x, y))
                return {"z": z, "x": x, "y": y, "wide": 1, "high": 1, "px": SHARP, "name": name}

            if not kept:
                pictures = await asyncio.gather(*(one(z, *p) for z in LEVELS for p in pieces(lat, lon, z)))
                kept = {"v": VERSION, "at": place(lat, lon), "fetched": time.strftime("%Y-%m-%d"), "source": SOURCE, "pictures": pictures,
                        **({"near": self.kept["near"]} if self.near(self.kept) else {})}
                await self._keep(kept)
            if source is SWEDEN and not close:
                z = CLOSE + 1
                x, y = tile_at(lat, lon, z)
                tiles = await run(lm.fetch, c, "photo", z, x, y, SHARP)
                pictures = []
                for i, j, data in tiles:
                    name = f"se-{z}-{i}-{j}.jpg"
                    await run(self._save, name, data)
                    pictures.append({"z": z, "x": i, "y": j, "wide": 1, "high": 1, "px": SHARP, "name": name})
                await self._keep({**kept, "near": {"at": [x, y], "fetched": time.strftime("%Y-%m-%d"),
                                                   "source": lm.PHOTO, "pictures": pictures}})
            elif source and not close:
                pictures = await asyncio.gather(*(sharp(*p) for p in near_pieces(lat, lon)))
                await self._keep({**kept, "near": {"at": list(tile_at(lat, lon, CLOSE)), "fetched": time.strftime("%Y-%m-%d"), "source": source["source"], "pictures": pictures}})
            return self.kept


def register(hass):
    import aiohttp
    import voluptuous as vol
    from homeassistant.components import websocket_api
    from homeassistant.helpers.aiohttp_client import async_get_clientsession
    from homeassistant.helpers.storage import Store
    from .const import DOMAIN
    from .websocket import add_command, changes

    photo = hass.data[DOMAIN]["area_photo"] = AreaPhoto(
        hass, Store(hass, 1, "windowlit.area_photo", atomic_writes=True), hass.config.path("windowlit", "area_photo"))

    @websocket_api.async_response
    async def _read(hass, connection, msg):
        if "name" in msg:
            b = await photo.picture(msg["name"])
            connection.send_result(msg["id"], {"picture": base64.b64encode(b).decode() if b else None})
            return
        kept = await photo.read()
        connection.send_result(msg["id"], {"exists": bool(kept), **({k: kept[k] for k in ("fetched", "source", "pictures")} if kept else {}),
                                                **({"near": photo.near(kept) is not None, "swedish": photo.source() is SWEDEN} if await photo.offered() else {}),
                                                **({"near_source": near["source"], "near_pictures": near["pictures"]} if (near := photo.near(kept)) else {})})

    @websocket_api.require_admin
    @websocket_api.async_response
    @changes
    async def _fetch(hass, connection, msg):
        try:
            kept = await photo.fetch(async_get_clientsession(hass), aiohttp.ClientTimeout(total=60), near=msg.get("near", False))
        except Exception as e:  # whatever the picture server answered, the card says the same thing
            _LOGGER.warning("Picture fetch failed (%s)", type(e).__name__)
            connection.send_error(msg["id"], "fetch_failed", "Could not fetch the satellite picture right now, try again later")
            return
        if kept is None:
            connection.send_error(msg["id"], "too_early", "Wait a minute before the next fetch")
            return
        connection.send_result(msg["id"], {"exists": True, "fetched": kept["fetched"]})

    last_ground = None

    @websocket_api.require_admin
    @websocket_api.async_response
    @changes
    async def _ground(hass, connection, msg):
        nonlocal last_ground
        now = time.monotonic()
        if photo.source() is not SWEDEN:
            return connection.send_error(msg["id"], "unsupported", "Outside Sweden")
        if last_ground is not None and now - last_ground < COOLDOWN_SECONDS:
            return connection.send_error(msg["id"], "too_early", "Wait a minute")
        last_ground = now
        c = hass.config
        try:
            result = await hass.async_add_executor_job(lm.fetch, c, "ground", c.latitude, c.longitude)
        except Exception:
            return connection.send_error(msg["id"], "fetch_failed", "Ground heights unavailable")
        connection.send_result(msg["id"], result)

    add_command(hass, _ground, "fetch_ground_heights", "ground_heights_fetch")
    add_command(hass, _read, "area_photo", "area_photo_read", {vol.Optional("name"): str})
    add_command(hass, _fetch, "fetch_area_photo", "area_photo_fetch", {vol.Optional("near"): bool})
