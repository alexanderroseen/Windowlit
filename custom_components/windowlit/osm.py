import math
import time

URL = "https://overpass-api.de/api/interpreter"
COOLDOWN_SECONDS = 600
MAX_BYTES = 200 * 1024
MAX_BUILDINGS = 150
ROAD_TYPES = "residential|living_street|service|tertiary|secondary|primary|unclassified|footway|cycleway"


class RateLimited(Exception):
    def __init__(self, wait):
        super().__init__("wait")
        self.wait = wait


def bbox(lat, lon, radius):
    radius = max(50, min(300, int(radius)))
    dlat = radius / 111320.0
    dlon = radius / (111320.0 * max(0.2, math.cos(math.radians(lat))))
    return [round(lat - dlat, 3), round(lon - dlon, 3), round(lat + dlat, 3), round(lon + dlon, 3)]


def query(b):
    a = "(%s,%s,%s,%s)" % tuple(b)
    return ('[out:json][timeout:20];(way[building]%s;relation[building][type=multipolygon]%s;way[highway~"^(%s)$"]%s;way[natural=wood]%s;way[landuse=forest]%s;);out geom;'
            % (a, a, ROAD_TYPES, a, a, a))


def _points(w, decimals=6):
    return [[round(g["lat"], decimals), round(g["lon"], decimals)] for g in w.get("geometry") or [] if g and "lat" in g and "lon" in g]


def _rings(members, role):
    """The closed rings of a building that the map has as a relation, such as one round a courtyard: its ways are put end to end."""
    left = [p for p in (_points(m, 7) for m in members if m.get("type") == "way" and (m.get("role") or "outer") == role) if len(p) > 1]
    rings = []
    while left:
        ring = left.pop(0)
        while ring[0] != ring[-1]:
            i = next((i for i, p in enumerate(left) if ring[-1] in (p[0], p[-1])), None)
            if i is None:
                break
            p = left.pop(i)
            ring += (p if p[0] == ring[-1] else p[::-1])[1:]
        if ring[0] == ring[-1] and len(ring) > 3:
            rings.append(ring)
    return rings


def _whole(elements):
    """The elements with every building as one ring. An outside way of a relation is not given twice."""
    for e in elements:
        t = e.get("tags") or {}
        if e.get("type") == "way":
            yield e, _points(e, 7 if "building" in t else 6), []
        elif e.get("type") == "relation" and "building" in t:
            holes = _rings(e.get("members") or [], "inner")
            for ring in _rings(e.get("members") or [], "outer"):
                yield e, ring, [h for h in holes if _inside(h[0][0], h[0][1], ring)]


def _inside(lat, lon, p):
    ok = False
    j = len(p) - 1
    for i in range(len(p)):
        if (p[i][1] > lon) != (p[j][1] > lon) and lat < (p[j][0] - p[i][0]) * (lon - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]:
            ok = not ok
        j = i
    return ok


def parse(reply, lat, lon, b, now=None):
    buildings, roads, forest, own = [], [], [], None
    elements = reply.get("elements", [])
    parts = {m.get("ref") for e in elements if e.get("type") == "relation" for m in e.get("members") or [] if m.get("role") != "inner"}
    for e, p, holes in _whole(elements):
        t = e.get("tags") or {}
        if len(p) < 2 or ("building" in t and e.get("type") == "way" and e.get("id") in parts):
            continue
        if "building" in t and len(p) >= 4:
            h = {"id": e["id"], "p": p, "type": t.get("building", "yes")}
            if holes:
                h["holes"] = holes
            try:
                if "building:levels" in t:
                    h["levels"] = float(t["building:levels"])
                if "height" in t:
                    h["h"] = float(str(t["height"]).replace("m", "").strip())
            except ValueError:
                pass
            if _inside(lat, lon, p) and not any(_inside(lat, lon, q) for q in holes):
                own = h     # the home's own building: a house is drawn by hand, a flat lies in it
                continue
            buildings.append(h)
        elif "highway" in t:
            v = {"type": t["highway"], "p": p}
            if t.get("name"):
                v["name"] = t["name"][:60]
            roads.append(v)
        elif t.get("natural") == "wood" or t.get("landuse") == "forest":
            forest.append({"p": p})

    def distance_squared(h):
        return min((x[0] - lat) ** 2 + (x[1] - lon) ** 2 for x in h["p"])
    buildings.sort(key=distance_squared)
    # "#" is the main house: the place is the one set in Home Assistant. One saved before this was written down has no "house" and is the main house's too.
    result = {"v": 1, "house": "#", "fetched": now or time.strftime("%Y-%m-%d"), "bbox": b, "source": "OpenStreetMap contributors (ODbL)",
          "buildings": buildings[:MAX_BUILDINGS], "roads": roads, "woods": forest}
    if own:
        result["own"] = own
    import json
    size = len(json.dumps(result))
    while size > MAX_BYTES:
        if result["woods"]:
            items = result["woods"]
        elif len(result["buildings"]) > 20:
            items = result["buildings"]
        elif result["roads"]:
            items = result["roads"]
        else:
            break
        # Default JSON is ASCII. Only a non-final removal also takes away ", ".
        size -= len(json.dumps(items.pop())) + (2 if items else 0)
    return result


class RateLimiter:
    def __init__(self):
        self.latest = None

    def check(self, now=None):
        now = time.monotonic() if now is None else now
        if self.latest is not None and now - self.latest < COOLDOWN_SECONDS:
            raise RateLimited(int(COOLDOWN_SECONDS - (now - self.latest)))
        self.latest = now


def register(hass):
    import voluptuous as vol
    import aiohttp
    from homeassistant.components import websocket_api
    from homeassistant.helpers.aiohttp_client import async_get_clientsession
    from .const import DOMAIN
    from .websocket import add_command, changes

    limiter = RateLimiter()

    @websocket_api.require_admin
    @websocket_api.async_response
    @changes
    async def _fetch(hass, connection, msg):
        try:
            limiter.check()
        except RateLimited as e:
            connection.send_error(msg["id"], "too_early", "Wait %d s before the next fetch" % e.wait)
            return
        lat, lon = hass.config.latitude, hass.config.longitude
        b = bbox(lat, lon, msg.get("radius") or msg.get("radie") or 150)
        try:
            r = await async_get_clientsession(hass).post(URL, data={"data": query(b)}, timeout=aiohttp.ClientTimeout(total=25),
                                                           headers={"User-Agent": "Windowlit-HA/0.1"})
            if r.status != 200:
                raise aiohttp.ClientError("status %s" % r.status)
            reply = await r.json(content_type=None)
        except Exception:
            limiter.latest = None
            connection.send_error(msg["id"], "fetch_failed", "Could not fetch the neighbourhood right now, try again later")
            return
        result = await hass.async_add_executor_job(parse, reply, lat, lon, b)
        await hass.data[DOMAIN]["lager"].write("sg_grannskap", result, True)
        connection.send_result(msg["id"], {"buildings": len(result["buildings"]), "roads": len(result["roads"]), "woods": len(result["woods"]), "fetched": result["fetched"]})

    radius = vol.All(int, vol.Range(min=50, max=300))
    add_command(hass, _fetch, "fetch_neighbourhood", "osm_hamta", {vol.Optional("radius"): radius, vol.Optional("radie"): radius})


registrera = register
