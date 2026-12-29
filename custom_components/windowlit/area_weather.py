"""The weather on the map of the area: fetches the rain radar (radar.py), keeps the last half hour and says what it means at home.

Nothing is fetched until a screen asks, and then no more often than the source has something new. All screens share the same pictures.
"""
import asyncio
import base64
import datetime as dt
import json
import logging
import math
import re
import time
from pathlib import Path

from . import radar

_LOGGER = logging.getLogger(__name__)
KEY = "sg_area_map"         # where the choice of source is kept
NEAR, COUNTRY, CONTINENT = 7, 5, 3
KEEP_SECONDS = 45 * 60
PAST_SECONDS = 30 * 60
AGAIN_SECONDS = 60
SURE_MINUTES = 30           # further ahead than this a picture that is moved on says little (measured 2026-12-28)
NORDIC = {"SE", "NO", "DK", "FI"}
EUROPE = NORDIC | set("AT BE BG CH CY CZ DE EE ES FR GB GR HR HU IE IS IT LT LU LV MD MK MT NL PL PT RO RS SI SK UA BA ME AL".split())
AGENT = {"User-Agent": "Windowlit-HA " + json.loads((Path(__file__).parent / "manifest.json").read_text("utf8"))["documentation"]}   # the services want to know who to write to
UTC = dt.timezone.utc
FLASHES = "https://opendataapi.dmi.dk/v2/lightningdata/collections/observation/items?limit=10000&bbox=3,53,33,72&datetime=%s/.."   # the whole of the Nordic countries
BLIND_SECONDS = 6 * 3600    # how long a radar that does not see the home is left before it is tried again
FLASH_SECONDS, FLASH_MOST = 30 * 60, 3000
STORM_KM = 100              # heavy rain closer than this makes it worth asking for lightning


def km_and_way(lat, lon, lat2, lon2):
    """How far away a place is, and in which direction (degrees from north)."""
    a, b, d = math.radians(lat), math.radians(lat2), math.radians(lon2 - lon)
    far = 2 * math.asin(math.sqrt(min(1, math.sin((b - a) / 2) ** 2 + math.cos(a) * math.cos(b) * math.sin(d / 2) ** 2)))
    way = math.atan2(math.sin(d) * math.cos(b), math.cos(a) * math.sin(b) - math.sin(a) * math.cos(b) * math.cos(d))
    return 6371 * far, math.degrees(way) % 360


def _stamp(text, form):
    return int(dt.datetime.strptime(text, form).replace(tzinfo=UTC).timestamp())


def _at(epoch, form):
    return dt.datetime.fromtimestamp(epoch, UTC).strftime(form)


class Smhi:
    key, name, every, light = "smhi", "SMHI", 300, True
    root = "https://opendata-download-radar.smhi.se/api/version/latest/area/sweden/product/comp"

    async def times(self, get, now):
        found = re.search(r'"radar_(\d{10})","valid":"[^"]*","updated":"[^"]*","formats":\[\{"key":"png"[^]]*?/latest\.png', (await get(self.root)).decode())
        latest = _stamp(found.group(1), "%y%m%d%H%M")
        return [(latest - 300 * i, self.root + _at(latest - 300 * i, "/%Y/%m/%d/radar_%y%m%d%H%M.tif")) for i in range(7)]

    async def picture(self, get, np, run, where, lat, lon, z):
        return await run(radar.read_smhi, np, await get(where))


class _Bucket:
    """A public bucket: the names of the last two hours are asked for, and the pictures picked every five minutes."""
    async def times(self, get, now):
        found = {}
        for hour in (now, now - 3600):
            text = (await get(self.root + "/?list-type=2&max-keys=1000&prefix=" + _at(hour, self.folder))).decode()
            for name, stamp in re.findall(self.pattern, text):
                found[_stamp(stamp, self.form)] = self.root + "/" + name
        if not found:
            raise ValueError("no pictures")
        latest = max(found)
        picked = []
        for i in range(7):
            t = min(found, key=lambda s: abs(s - (latest - 300 * i)))
            if abs(t - (latest - 300 * i)) <= 150 and all(t != p[0] for p in picked):
                picked.append((t, found[t]))
        return picked


class Opera(_Bucket):
    key, name, every, light = "opera", "EUMETNET OPERA", 300, False
    root, folder, form = "https://s3.r1.cloud.eumetsat.int/openradar-24h", "%Y/%m/%d/OPERA/COMP/OPERA@%Y%m%dT%H", "%Y%m%dT%H%M"
    pattern = r"<Key>([^<]*OPERA@(\d{8}T\d{4})@0@DBZH\.tiff)</Key>"

    async def picture(self, get, np, run, where, lat, lon, z):
        return await run(radar.read_opera, np, await get(where))


class Mrms(_Bucket):
    key, name, every, light = "mrms", "NOAA MRMS", 300, False
    root = "https://noaa-mrms-pds.s3.amazonaws.com"
    folder = "CONUS/MergedReflectivityQCComposite_00.50/%Y%m%d/MRMS_MergedReflectivityQCComposite_00.50_%Y%m%d-%H"
    form, pattern = "%Y%m%d-%H%M%S", r"<Key>([^<]*_(\d{8}-\d{6})\.grib2\.gz)</Key>"

    async def picture(self, get, np, run, where, lat, lon, z):
        return await run(radar.read_mrms, np, await get(where))


class RainViewer:
    """The only one that is told roughly where: the same map tiles as the map itself. For private use, so it has to be chosen."""
    key, name, every, light = "rainviewer", "RainViewer", 600, True

    async def times(self, get, now):
        d = json.loads(await get("https://api.rainviewer.com/public/weather-maps.json"))
        if not str(d["host"]).startswith("https://tilecache.rainviewer.com"):
            raise ValueError("the pictures have moved")
        if not d["radar"]["past"]:
            raise ValueError("no pictures")
        return [(int(f["time"]), d["host"] + f["path"]) for f in reversed(d["radar"]["past"][-4:])]

    async def picture(self, get, np, run, where, lat, lon, z):
        n = 2 ** z
        x, y = (math.floor(v) - 1 for v in radar.tile_of(lat, lon, z))
        spots = [(i, j) for i in range(3) for j in range(3) if 0 <= y + j < n]
        host = where.split("/v2/")[0]
        got = await asyncio.gather(*(get(u % (z, (x + i) % n, y + j)) for i, j in spots
                                     for u in (where + "/256/%d/%d/%d/2/0_0.png", host + "/v2/coverage/0/256/%d/%d/%d/0/0_0.png")))
        return await run(radar.read_rainviewer, np, dict(zip(spots, got[::2])), dict(zip(spots, got[1::2])), lat, lon, z)


SOURCES = {s.key: s for s in (Smhi(), Opera(), Mrms(), RainViewer())}


def choose(choice, country, z):
    """The source for a level, or None. "auto" never picks RainViewer: its terms ask that the user decides."""
    if choice == "off":
        return None
    if choice not in SOURCES:
        choice = "smhi" if country == "SE" else "opera" if country in EUROPE else "mrms" if country == "US" else None
    # Sweden's own picture ends at the border: further out it is the European one
    return SOURCES["opera"] if choice == "smhi" and z != NEAR else SOURCES.get(choice)


def chosen(data):
    """What the user has chosen on the map: a source, "off" or "auto"."""
    value = data.get("radar") if isinstance(data, dict) else None
    return value if isinstance(value, str) and (value == "off" or value in SOURCES) else "auto"


class AreaWeather:
    def __init__(self, get, run, place, clock=time.time):
        """get(url) -> bytes, run(function, *args) in a thread, place() -> (lat, lon, country, choice)."""
        self.get, self.run, self.place, self.clock = get, run, place, clock
        self.frames, self.tried, self.failed, self.home_kept = {}, {}, {}, None
        self.locks, self.here, self.asking, self.flashes, self.blind = {}, None, asyncio.Lock(), [], None

    def _moved(self):
        here = self.place()
        if here != self.here:       # another place or another source: nothing that is kept is about it
            self.flashes, self.blind = [], None
            self.frames, self.tried, self.failed, self.home_kept, self.here = {}, {}, {}, None, here
        return here

    def _source(self, z):
        """The source for a level. Sweden's picture has holes where a radar is away: a home in one gets the European picture, unless SMHI was chosen."""
        _, _, country, choice = self.here
        source = choose(choice, country, z)
        away = self.blind is not None and self.clock() - self.blind < BLIND_SECONDS
        return SOURCES["opera"] if source and source.key == "smhi" and choice == "auto" and away else source

    def _spot(self, z):
        """The cell of the home in the picture of a level."""
        x, y = radar.tile_of(self.here[0], self.here[1], z)
        side = radar.CELLS / 3
        return (x - math.floor(x) + 1) * side, (y - math.floor(y) + 1) * side

    async def level(self, z, most=7):
        """The pictures of one level, oldest first: [(epoch, cells, png)]."""
        self._moved()
        source, frames = await self._level(z, most)
        if source and source.key == "smhi" and self.here[3] == "auto" and frames:
            import numpy as np
            if radar.at_home(np, frames[-1][1], *self._spot(z)) is None:
                self.blind = self.clock()
                other = await self._level(z, most)
                if other[1]:
                    return other
                self.blind = None
        return source, frames

    async def _level(self, z, most):
        lat, lon, _, _ = self._moved()
        source = self._source(z)
        if not source:
            return None, []
        requests = self.tried
        async with self.locks.setdefault(source.key, asyncio.Lock()):
            if requests is not self.tried:
                return None, []
            now, have = self.clock(), self.frames.setdefault((source.key, z), {})
            newest = max(have, default=0)
            wait = AGAIN_SECONDS if self.failed.get(source.key) or now - newest > source.every * 2 else source.every
            if now - self.tried.get((source.key, z), 0) >= wait:
                self.tried[source.key, z] = now
                try:
                    await self._fetch(source, z, have, most, lat, lon)
                    if requests is not self.tried:
                        return None, []
                    self.failed.pop(source.key, None)
                except Exception as e:  # the card says that the radar does not answer, and shows how old the picture is
                    if requests is not self.tried:
                        return None, []
                    self.failed.setdefault(source.key, now)
                    _LOGGER.debug("The radar %s did not answer: %s", source.name, e or type(e).__name__)
            for t in [t for t in have if now - t > KEEP_SECONDS and t != max(have)]:
                del have[t]
            return source, [(t, *have[t]) for t in sorted(have)]

    async def _fetch(self, source, z, have, most, lat, lon):
        import numpy as np
        frames, tried, here = self.frames, self.tried, self.here
        times = await source.times(self.get, self.clock())
        wanted = times[:most]
        if not source.light:        # several MB each: the newest and the one half an hour before it tell which way it goes
            wanted = [times[0]] + ([times[-1]] if len(have) < 2 and len(times) > 1 else [])

        def draw(picture, level):
            found = radar.levels(np, picture, lat, lon, level)
            return found, radar.png(np, found)
        for t, where in wanted:
            if t in have:
                continue
            try:
                picture = await source.picture(self.get, np, self.run, where, lat, lon, z)
            except Exception:
                if t == wanted[0][0]:
                    raise
                continue            # one of the older ones is missing: the others are enough
            have[t] = await self.run(draw, picture, z)
            if source.key in ("opera", "mrms"):     # the whole continent is here already: the other levels cost nothing more to fetch
                for other in (NEAR, COUNTRY, CONTINENT):
                    if other != z and here == self.here and self._source(other) is source:
                        frames.setdefault((source.key, other), {})[t] = await self.run(draw, picture, other)
                        tried[source.key, other] = self.clock()

    async def pictures(self, z):
        source, frames = await self.level(z)
        if not source:
            return {"source": None}
        return {"source": source.key, "credit": source.name, "z": z, "failed_since": self.failed.get(source.key),
                "frames": [[t, base64.b64encode(p).decode()] for t, _, p in frames], "move": await self.run(self._move, frames)}

    def _move(self, frames):
        """Cells a minute east and south, or None: between the newest picture and the one furthest before it."""
        import numpy as np
        if len(frames) < 2:
            return None
        (t0, a, _), (t1, b, _) = frames[0], frames[-1]
        minutes = (t1 - t0) / 60
        m = radar.drift(np, a, b) if 9 <= minutes <= 60 else None
        return [round(m[0] / minutes, 3), round(m[1] / minutes, 3), round(m[2], 2)] if m and m[2] > 0.3 else None

    async def lightning(self):
        """The last half hour of lightning, newest first: [seconds, lat, lon]. DMI's network sees the Nordic countries; elsewhere there is none to ask."""
        lat, lon, country, choice = self._moved()
        if country not in NORDIC or choice == "off":
            return {"source": None, "flashes": []}
        # A change resets the request cache, even when the previous place is selected again.
        requests = self.tried
        async with self.locks.setdefault("lightning", asyncio.Lock()):
            if requests is not self.tried:
                return {"source": None, "flashes": []}
            now = self.clock()
            if now - self.tried.get("lightning", 0) >= 120:
                self.tried["lightning"] = now
                try:
                    found = json.loads(await self.get(FLASHES % _at(now - FLASH_SECONDS, "%Y-%m-%dT%H:%M:%SZ")))["features"]
                    if requests is not self.tried:
                        return {"source": None, "flashes": []}
                    self.flashes = sorted(([_stamp(f["properties"]["observed"][:19], "%Y-%m-%dT%H:%M:%S"), round(f["geometry"]["coordinates"][1], 3),
                                            round(f["geometry"]["coordinates"][0], 3)] for f in found), reverse=True)[:FLASH_MOST]
                    self.failed.pop("lightning", None)
                except Exception as e:
                    if requests is not self.tried:
                        return {"source": None, "flashes": []}
                    self.failed.setdefault("lightning", now)
                    _LOGGER.debug("The lightning did not answer: %s", e or type(e).__name__)
            return {"source": "dmi", "credit": "DMI", "failed_since": self.failed.get("lightning"), "flashes": [f for f in self.flashes if now - f[0] <= FLASH_SECONDS]}

    async def _storm(self, np, cells, spot, km, lat, lon):
        """The closest lightning, asked for only when there is heavy rain around."""
        heavy = radar.nearest(np, np.where(cells == radar.HEAVY, 1, 0), spot, km)
        if not heavy or heavy[0] > STORM_KM:
            return None
        found = [(*km_and_way(lat, lon, la, lo), t) for t, la, lo in (await self.lightning())["flashes"]]
        if not found:
            return None
        far, way, t = min(found)
        return [round(far, 1), round(way), t]

    async def _met(self, lat, lon):
        """The rain at home for the next 90 minutes, from MET Norway. The place is rounded to about a kilometre."""
        d = json.loads(await self.get("https://api.met.no/weatherapi/nowcast/2.0/complete?lat=%.2f&lon=%.2f" % (lat, lon)))["properties"]
        if d["meta"].get("radar_coverage") != "ok":
            return None
        found = []
        for s in d["timeseries"]:
            mm = s["data"]["instant"]["details"].get("precipitation_rate")
            if mm is not None:
                found.append([_stamp(s["time"], "%Y-%m-%dT%H:%M:%SZ"), sum(mm >= v for v in radar.STEPS_MM)])
        return found or None

    async def home(self):
        """What it means at home, without any picture: small enough for every view to ask for."""
        async with self.asking:
            said = await self._home()
            return {**said, "choice": self.here[3]}

    async def _home(self):
        lat, lon, country, choice = self._moved()
        requests = self.tried
        source, frames = await self.level(NEAR)
        now = self.clock()
        if not source or not frames:
            return {"source": source and source.key, "failed_since": source and self.failed.get(source.key), "rain": []}
        if self.home_kept and self.home_kept[0] == frames[-1][0] and now - self.home_kept[1] < 300:
            return {**self.home_kept[2], "failed_since": self.failed.get(source.key)}
        import numpy as np
        latest, cells, _ = frames[-1]
        spot = self._spot(NEAR)
        km = 40075 * math.cos(math.radians(lat)) / 2 ** NEAR / (radar.CELLS / 3)
        move = await self.run(self._move, frames)
        past = [[t, radar.at_home(np, f, *spot)] for t, f, _ in frames]
        ahead, ahead_from = None, "picture"
        if country in NORDIC:
            try:
                ahead, ahead_from = await self._met(lat, lon), "met"
            except Exception as e:
                _LOGGER.debug("The rain forecast did not answer: %s", e or type(e).__name__)
        if not ahead:
            ahead_from = "picture"
            ahead = [[latest + m * 60, v] for m, v in radar.coming(np, cells, move, spot)[1:]] if move else []
        seen = radar.nearest(np, cells, spot, km)
        said = {"source": source.key, "credit": source.name, "latest": latest, "failed_since": self.failed.get(source.key),
                "rain": [p for p in past if p[1] is not None] + [a for a in ahead if a[0] > latest], "ahead": ahead_from, "sure_minutes": SURE_MINUTES,
                "covered": past[-1][1] is not None, "nearest": list(seen) if seen else None, "lightning": await self._storm(np, cells, spot, km, lat, lon),
                "from": round(math.degrees(math.atan2(-move[0], move[1])) % 360) if move and math.hypot(*move[:2]) * km * 60 > 5 else None,
                "kmh": round(math.hypot(*move[:2]) * km * 60) if move else None}
        if requests is not self.tried:
            return {"source": None, "rain": []}
        self.home_kept = (latest, now, said)
        return said


def register(hass):
    import aiohttp
    import voluptuous as vol
    from homeassistant.components import websocket_api
    from homeassistant.helpers.aiohttp_client import async_get_clientsession
    from homeassistant.requirements import async_process_requirements
    from yarl import URL
    from .const import DOMAIN
    from .websocket import add_command

    timeout = aiohttp.ClientTimeout(total=40)

    async def get(url):
        # encoded: the bucket wants its @ and : the way they are written here
        async with async_get_clientsession(hass).get(URL(url, encoded=True), timeout=timeout, headers=AGENT) as r:
            if r.status == 404 and "tilecache" in url:
                return b""
            r.raise_for_status()
            found = bytearray()
            async for part in r.content.iter_chunked(65536):
                found += part
                if len(found) > radar.MAX_BYTES:
                    raise ValueError("the answer is too large")
            return bytes(found)

    def place():
        c = hass.config
        return c.latitude, c.longitude, c.country, chosen(hass.data[DOMAIN]["lager"].read(KEY))

    weather, ready = AreaWeather(get, hass.async_add_executor_job, place), []

    async def tools():
        """numpy and Pillow come with most installations. Where they are missing they are fetched the first time, and only the rain has to do without if that fails."""
        if not ready:
            await async_process_requirements(hass, DOMAIN, ["numpy", "Pillow"])
            ready.append(True)

    def reads(ask):
        @websocket_api.async_response
        async def run(hass, connection, msg):
            try:
                # Nothing is asked of anybody until an administrator has said yes to the map: the question there says what is sent
                if not hass.data[DOMAIN]["active"] or not await hass.data[DOMAIN]["area_map"].read():
                    connection.send_result(msg["id"], {"source": None, "choice": place()[3], "flashes": []})
                    return
                await tools()
                connection.send_result(msg["id"], await ask(msg))
            except Exception as e:  # numpy is missing, or a picture nobody foresaw: the map goes on without rain
                _LOGGER.warning("The rain radar could not be read: %s", e or type(e).__name__)
                connection.send_error(msg["id"], "radar_failed", "The radar could not be read")
        return run

    add_command(hass, reads(lambda msg: weather.home()), "area_rain_home", "area_rain_home_read")
    add_command(hass, reads(lambda msg: weather.lightning()), "area_lightning", "area_lightning_read")
    add_command(hass, reads(lambda msg: weather.pictures(msg["z"])), "area_rain", "area_rain_read",
                {vol.Required("z"): vol.In((NEAR, COUNTRY, CONTINENT))})
