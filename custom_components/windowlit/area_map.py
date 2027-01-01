"""The map of the area around the home: coast, lakes, borders, larger roads and places.

It is fetched once, by Home Assistant, from OpenFreeMap (OpenStreetMap data, no key) and kept here. The screens never ask the
internet. Each level covers three by three tiles. Only a client that asked for detail
includes the town level. A legacy request discloses only the original coarse area.

The streets and the houses near the home are a part of their own, three by three tiles of about a mile each. They are asked for
separately, since the server learns more from them, and a map that was kept before them is kept as it is.
"""
import asyncio
import logging
import math
import time
import zlib

_LOGGER = logging.getLogger(__name__)
HOST = "https://tiles.openfreemap.org/"
INDEX = HOST + "planet"
SOURCE = "© OpenMapTiles © OpenStreetMap"
VERSION = 1
LEVELS = (3, 5, 7, 12)
EXTENT = 4096
MAX_TILE = 4 * 1024 * 1024
ROUGH = {3: 8, 5: 7, 7: 5, 12: 2}          # how far a line may move when points are left out, in 1/4096 of a tile
PLACES = {3: 30, 5: 30, 7: 40, 12: 60}      # the most important ones in each tile
ROADS = {5: ("motorway",), 7: ("motorway", "trunk", "primary"),
         12: ("motorway", "trunk", "primary", "secondary", "tertiary", "minor", "residential")}
COOLDOWN_SECONDS = 60
NEAR = 14                                   # the level of the streets and the houses
# What a street is drawn as. A tunnel is not seen from above.
STREETS = {"motorway": "large", "trunk": "large", "primary": "main", "secondary": "main", "tertiary": "town", "minor": "minor",
           "residential": "minor", "busway": "minor", "service": "service", "track": "service", "path": "path", "rail": "rail"}
STREET_ROUGH, HOUSE_ROUGH, NAME_ROUGH = 2, 1.5, 15     # about 0.7, 0.5 and 5 m: a name lies along a straight piece
HOUSES, NAMES, LEAST_HOUSE = 4000, 400, 150            # in one tile, the largest and the longest first; 150 is about 15 m2


def tile_at(lat, lon, z):
    n = 2 ** z
    lat = max(-85.0, min(85.0, lat))
    x = int((lon + 180) / 360 * n) % n
    y = int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n)
    return x, max(0, min(n - 1, y))


def tiles_around(lat, lon, detail=False, streets=False):
    """Three by three on every level. The world goes round to the east and west and ends in the north and south."""
    return _around(lat, lon, (LEVELS if detail else LEVELS[:-1]) + ((NEAR,) if streets else ()))


def _around(lat, lon, levels):
    found = []
    for z in levels:
        n = 2 ** z
        x, y = tile_at(lat, lon, z)
        for dy in (-1, 0, 1):
            if 0 <= y + dy < n:
                found += [(z, (x + dx) % n, y + dy) for dx in (-1, 0, 1)]
    return found


# ---- vector tiles: protocol buffers with drawing commands ----
def _varint(b, i):
    value = shift = 0
    while True:
        c = b[i]
        i += 1
        value |= (c & 127) << shift
        if c < 128:
            return value, i
        shift += 7
        if shift > 63:
            raise ValueError("number too long")


def _fields(b):
    i = 0
    while i < len(b):
        key, i = _varint(b, i)
        kind = key & 7
        if kind == 0:
            v, i = _varint(b, i)
        else:
            if kind == 2:
                n, i = _varint(b, i)
            elif kind == 5:
                n = 4
            elif kind == 1:
                n = 8
            else:
                raise ValueError("unknown field")
            if i + n > len(b):
                raise ValueError("the tile ends too early")
            v = b[i:i + n]
            i += n
        yield key >> 3, v


def _numbers(b):
    i, found = 0, []
    while i < len(b):
        v, i = _varint(b, i)
        found.append(v)
    return found


def _signed(v):
    return (v >> 1) ^ -(v & 1)


def _lines(b):
    c = _numbers(b)
    i = x = y = 0
    found = []
    while i < len(c):
        op, n = c[i] & 7, c[i] >> 3
        i += 1
        if op == 7:
            continue            # a closed ring: the card closes it
        if op not in (1, 2):
            raise ValueError("unknown command")
        for _ in range(n):
            x += _signed(c[i])
            y += _signed(c[i + 1])
            i += 2
            if op == 1:
                found.append([])
            found[-1].append((x, y))
    return found


def _value(b):
    for f, v in _fields(b):
        if f == 1:
            return v.decode("utf8", "replace")
        if f in (4, 5, 7):
            return v
        if f == 6:
            return _signed(v)
    return None


def layers(b, wanted):
    """(layer, tags, lines) for each thing in the layers asked for. Coordinates are 1/4096 of the tile."""
    for f, layer in _fields(b):
        if f != 3:
            continue
        name, keys, values, things, extent = "", [], [], [], EXTENT
        for g, v in _fields(layer):
            if g == 1:
                name = v.decode("utf8", "replace")
                if name not in wanted:
                    break
            elif g == 2:
                things.append(v)
            elif g == 3:
                keys.append(v.decode("utf8", "replace"))
            elif g == 4:
                values.append(_value(v))
            elif g == 5:
                extent = v
        if name not in wanted:
            continue
        for thing in things:
            tags, drawn = {}, b""
            for g, v in _fields(thing):
                if g == 2:
                    p = _numbers(v)
                    tags = {keys[p[j]]: values[p[j + 1]] for j in range(0, len(p) - 1, 2)}
                elif g == 4:
                    drawn = v
            lines = _lines(drawn)
            if extent != EXTENT:
                lines = [[(round(x * EXTENT / extent), round(y * EXTENT / extent)) for x, y in line] for line in lines]
            yield name, tags, lines


# ---- fewer points ----
def simplify(p, rough):
    """Douglas-Peucker without recursion: no point that is left out was further than `rough` from the line."""
    if len(p) < 3:
        return p
    keep = {0, len(p) - 1}
    todo = [(0, len(p) - 1)]
    while todo:
        a, b = todo.pop()
        (ax, ay), (bx, by) = p[a], p[b]
        dx, dy = bx - ax, by - ay
        length = dx * dx + dy * dy
        most, at = rough * rough, None
        for i in range(a + 1, b):
            px, py = p[i][0] - ax, p[i][1] - ay
            s = max(0.0, min(1.0, (px * dx + py * dy) / length)) if length else 0.0
            d = (px - s * dx) ** 2 + (py - s * dy) ** 2
            if d > most:
                most, at = d, i
        if at is not None:
            keep.add(at)
            todo += [(a, at), (at, b)]
    return [p[i] for i in sorted(keep)]


def _area(p):
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:] + p[:1]))) / 2


def _flat(p):
    """[x, y, dx, dy, …]: steps are shorter to send than places."""
    found, x, y = [], 0, 0
    for a, b in p:
        found += [a - x, b - y]
        x, y = a, b
    return found


def _unpacked(b):
    if b[:2] == b"\x1f\x8b":
        unpack = zlib.decompressobj(31)
        b = unpack.decompress(b, 4 * MAX_TILE)
        if unpack.unconsumed_tail:
            raise ValueError("the tile is too large")
    return b


def _ring(ring, rough):
    """A ring starts and ends in the same place: cut at the point furthest away, so that it does not fall together."""
    if len(ring) < 4:
        return []
    far = max(range(len(ring)), key=lambda i: (ring[i][0] - ring[0][0]) ** 2 + (ring[i][1] - ring[0][1]) ** 2)
    return simplify(ring[:far + 1], rough)[:-1] + simplify(ring[far:] + ring[:1], rough)[:-1]


def _title(tags, language):
    title = tags.get("name:" + language) or tags.get("name:latin") or tags.get("name")
    return str(title)[:60] if title else None


def _long(p):
    return sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(p, p[1:]))


def read_streets(b, x, y, language="en"):
    """The streets, the houses, the water and the names of the streets in one tile near the home."""
    water, houses, names, roads = [], [], [], {}
    for name, tags, lines in layers(_unpacked(b), ("water", "building", "transportation", "transportation_name")):
        kind = STREETS.get(tags.get("class"))
        if name == "water":
            if tags.get("brunnel") != "tunnel":
                water += [_flat(p) for p in (_ring(ring, STREET_ROUGH) for ring in lines) if len(p) > 2]
        elif name == "building":
            for ring in lines:
                small = _ring(ring, HOUSE_ROUGH)
                size = _area(small) if len(small) > 2 else 0
                if size >= LEAST_HOUSE:
                    houses.append((size, _flat(small)))
        elif not kind:
            continue
        elif name == "transportation":
            if tags.get("brunnel") != "tunnel":
                roads.setdefault(kind, []).extend(_flat(simplify(p, STREET_ROUGH)) for p in lines if len(p) > 1)
        elif kind != "rail" and (title := _title(tags, language)):
            names += [(_long(p), [title, kind, _flat(simplify(p, NAME_ROUGH))]) for p in lines if len(p) > 1]
    houses.sort(key=lambda p: -p[0])
    names.sort(key=lambda p: -p[0])
    return {"z": NEAR, "x": x, "y": y, "water": water, "houses": [p for _, p in houses[:HOUSES]], "roads": roads,
            "names": [p for _, p in names[:NAMES]]}


def read_tile(b, z, x, y, language="en"):
    b = _unpacked(b)
    rough, water, borders, roads, places = ROUGH[z], [], [], [], []
    for name, tags, lines in layers(b, ("water", "boundary", "transportation", "place")):
        if name == "water":
            for ring in lines:
                small = _ring(ring, rough)
                if len(small) > 2 and _area(small) > (rough * 4) ** 2:
                    water.append(_flat(small))
        elif name == "boundary":
            if tags.get("admin_level") == 2 and not tags.get("maritime"):
                borders += [_flat(simplify(p, rough)) for p in lines if len(p) > 1]
        elif name == "transportation":
            if tags.get("class") in ROADS.get(z, ()):
                roads += [_flat(simplify(p, rough)) for p in lines if len(p) > 1]
        elif lines and lines[0] and (tags.get("class") in ("city", "town") or
                                    z == 12 and tags.get("class") in ("village", "suburb", "neighbourhood")):
            px, py = lines[0][0]
            title = _title(tags, language)
            if title and 0 <= px < EXTENT and 0 <= py < EXTENT:
                rank = tags.get("rank")
                places.append([title, rank if isinstance(rank, int) else 99, px, py])
    places.sort(key=lambda p: p[1])
    return {"z": z, "x": x, "y": y, "water": water, "borders": borders, "roads": roads, "places": places[:PLACES[z]]}


def usable(kept, lat, lon):
    """A map that was fetched for another place, or by another version, is not the map of this home."""
    return bool(kept) and kept.get("v") == VERSION and kept.get("at") == list(tile_at(lat, lon, 7)) and (not kept.get("detail_at") or kept["detail_at"] == list(tile_at(lat, lon, 12)))


def near_home(kept, lat, lon):
    """The kept streets, or None when there are none for this home."""
    return kept.get("streets") if kept and kept.get("streets_at") == list(tile_at(lat, lon, NEAR)) else None


class AreaMap:
    def __init__(self, hass, store):
        self.hass, self.store = hass, store
        self.kept, self.loaded = None, False
        self.lock = asyncio.Lock()
        self.latest = None

    async def read(self):
        async with self.lock:
            return await self._read()

    async def _read(self):
        if not self.loaded:
            self.kept, self.loaded = await self.store.async_load(), True
        c = self.hass.config
        return self.kept if usable(self.kept, c.latitude, c.longitude) else None

    async def streets(self):
        """What is kept of the streets and the houses near the home, or None."""
        async with self.lock:
            kept, c = await self._read(), self.hass.config
            return near_home(kept, c.latitude, c.longitude)

    async def fetch(self, session, timeout, now=None, *, detail=False, streets=False):
        """Returns the map, or None when it is too early to try again. Two screens that ask at once get the same map.
        What is kept already is not asked for again: streets that are added to a map take only their own tiles."""
        async with self.lock:
            kept, c = await self._read(), self.hass.config
            whole = not kept or detail and not kept.get("detail_at")
            streets = streets and near_home(kept, c.latitude, c.longitude) is None
            if not whole and not streets:
                return kept
            now = time.monotonic() if now is None else now
            if self.latest is not None and now - self.latest < COOLDOWN_SECONDS:
                return None
            self.latest = now
            lat, lon = c.latitude, c.longitude
            language = (getattr(c, "language", None) or "en").split("-")[0]
            async with session.get(INDEX, timeout=timeout) as r:
                r.raise_for_status()
                pattern = (await r.json(content_type=None))["tiles"][0]
            if not pattern.startswith(HOST):
                raise ValueError("the map server points somewhere else")
            gate = asyncio.Semaphore(4)

            async def one(z, x, y):
                url = pattern.replace("{z}", str(z)).replace("{x}", str(x)).replace("{y}", str(y))
                async with gate, session.get(url, timeout=timeout) as r:
                    if r.status in (204, 404):
                        return None
                    r.raise_for_status()
                    b = await r.content.read(MAX_TILE + 1) if r.content_length is None else await r.read()
                if len(b) > MAX_TILE:
                    raise ValueError("the tile is too large")
                if not b:
                    return None
                if z == NEAR:
                    return await self.hass.async_add_executor_job(read_streets, b, x, y, language)
                return await self.hass.async_add_executor_job(read_tile, b, z, x, y, language)

            wanted = (tiles_around(lat, lon, detail) if whole else []) + (_around(lat, lon, (NEAR,)) if streets else [])
            tiles = [t for t in await asyncio.gather(*(one(*t) for t in wanted)) if t]
            if whole:
                old = kept or {}
                self.kept = {"v": VERSION, "at": list(tile_at(lat, lon, 7)), "fetched": time.strftime("%Y-%m-%d"), "source": SOURCE,
                             "tiles": [t for t in tiles if t["z"] != NEAR], **{k: old[k] for k in ("streets", "streets_at") if k in old}}
                if detail:
                    self.kept["detail_at"] = list(tile_at(lat, lon, 12))
            if streets:
                self.kept = {**self.kept, "streets": [t for t in tiles if t["z"] == NEAR], "streets_at": list(tile_at(lat, lon, NEAR))}
            try:
                await self.store.async_save(self.kept)
            except Exception as err:   # the map is shown all the same, and fetched again after a restart
                _LOGGER.warning("The map of the area could not be saved: %s", err)
            return self.kept


def register(hass):
    import aiohttp
    import voluptuous as vol
    from homeassistant.components import websocket_api
    from homeassistant.helpers.aiohttp_client import async_get_clientsession
    from homeassistant.helpers.storage import Store
    from .const import DOMAIN
    from .websocket import add_command, changes

    area = hass.data[DOMAIN]["area_map"] = AreaMap(hass, Store(hass, 1, "windowlit.area_map", atomic_writes=True))

    @websocket_api.async_response
    async def _read(hass, connection, msg):
        if msg.get("streets"):   # by themselves: they are as large as the rest together, and only needed close up
            connection.send_result(msg["id"], {"streets": await area.streets() or []})
            return
        kept = await area.read()
        answer = {"exists": bool(kept), "fetched": kept["fetched"] if kept else None, "detail": bool(kept and kept.get("detail_at")),
                  "streets": await area.streets() is not None}
        if kept and not msg.get("only_whether"):
            answer["map"] = {k: v for k, v in kept.items() if k not in ("streets", "streets_at")}
        connection.send_result(msg["id"], answer)

    @websocket_api.require_admin
    @websocket_api.async_response
    @changes
    async def _fetch(hass, connection, msg):
        try:
            kept = await area.fetch(async_get_clientsession(hass), aiohttp.ClientTimeout(total=30), detail=msg.get("detail", False),
                                    streets=msg.get("streets", False))
        except Exception as e:  # whatever the map server answered, the card says the same thing
            _LOGGER.warning("The map of the area could not be fetched: %s", e or type(e).__name__)
            connection.send_error(msg["id"], "fetch_failed", "Could not fetch the map right now, try again later")
            return
        if kept is None:
            connection.send_error(msg["id"], "too_early", "Wait a minute before the next fetch")
            return
        connection.send_result(msg["id"], {"exists": True, "fetched": kept["fetched"]})

    add_command(hass, _read, "area_map", "area_map_read", {vol.Optional("only_whether"): bool, vol.Optional("streets"): bool})
    add_command(hass, _fetch, "fetch_area_map", "area_map_fetch", {vol.Optional("detail"): bool, vol.Optional("streets"): bool})
