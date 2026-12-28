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
    return ('[out:json][timeout:20];(way[building]%s;way[highway~"^(%s)$"]%s;way[natural=wood]%s;way[landuse=forest]%s;);out geom;'
            % (a, ROAD_TYPES, a, a, a))


def _points(w):
    return [[round(g["lat"], 6), round(g["lon"], 6)] for g in w.get("geometry", []) if "lat" in g and "lon" in g]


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
    for e in reply.get("elements", []):
        if e.get("type") != "way":
            continue
        t, p = e.get("tags", {}), _points(e)
        if len(p) < 2:
            continue
        if "building" in t and len(p) >= 4:
            h = {"id": e["id"], "p": p, "type": t.get("building", "yes")}
            try:
                if "building:levels" in t:
                    h["levels"] = float(t["building:levels"])
                if "height" in t:
                    h["h"] = float(str(t["height"]).replace("m", "").strip())
            except ValueError:
                pass
            if _inside(lat, lon, p):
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
    while len(json.dumps(result)) > MAX_BYTES and (result["woods"] or result["roads"] or len(result["buildings"]) > 20):
        if result["woods"]:
            result["woods"].pop()
        elif len(result["buildings"]) > 20:
            result["buildings"].pop()
        else:
            result["roads"].pop()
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
        result = parse(reply, lat, lon, b)
        await hass.data[DOMAIN]["lager"].write("sg_grannskap", result, True)
        connection.send_result(msg["id"], {"buildings": len(result["buildings"]), "roads": len(result["roads"]), "woods": len(result["woods"]), "fetched": result["fetched"]})

    radius = vol.All(int, vol.Range(min=50, max=300))
    add_command(hass, _fetch, "fetch_neighbourhood", "osm_hamta", {vol.Optional("radius"): radius, vol.Optional("radie"): radius})


registrera = register
