"""Server-only access to the Swedish STAC catalogues and tiled cloud optimized GeoTIFFs."""
import base64
import http.client
import json
import math
import os
import re
import time
from io import BytesIO
from pathlib import Path

PHOTO = "Ortofoto Nedladdning ©Lantmäteriet (modified, CC BY 4.0)"
GROUND = "Markhöjdmodell Nedladdning ©Lantmäteriet (modified, CC BY 4.0)"
HOST = "dl1.lantmateriet.se"
MIB = 1024 * 1024
FILE = ".windowlit-lantmateriet.json"
PRODUCTS = "photo", "ground"
TRY_AT = 17.63, 59.85, 17.65, 59.87   # the middle of Uppsala: the login is tried there, never where the home is


def accounts(config):
    """{product: (username, password)}. The file is outside the integration, static files and the drawing's data directory."""
    try:
        with Path(config.path(FILE)).open(encoding="utf-8-sig") as f:
            entries = json.loads(f.read(8192))
    except (OSError, ValueError):
        return {}
    found = {}
    for product in PRODUCTS:
        entry = entries.get(product) if isinstance(entries, dict) else None
        user, password = (entry.get("username"), entry.get("password")) if isinstance(entry, dict) else (None, None)
        if isinstance(user, str) and isinstance(password, str) and user and password and ":" not in user:
            found[product] = user, password
    return found


def basic(login):
    return base64.b64encode(":".join(login).encode()).decode("ascii")


def account(config, product):
    login = accounts(config).get(product)
    return basic(login) if login else None


def keep_accounts(config, logins):
    """Only Home Assistant may read the file. Without any login it is taken away."""
    path = Path(config.path(FILE))
    if not logins:
        path.unlink(missing_ok=True)
        return
    new = path.with_name(path.name + ".new")
    new.unlink(missing_ok=True)
    try:
        with os.fdopen(os.open(new, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w", encoding="utf-8") as f:
            json.dump({product: {"username": user, "password": password} for product, (user, password) in logins.items()}, f, ensure_ascii=False)
        os.replace(new, path)
    finally:
        new.unlink(missing_ok=True)


def refused(login, product):
    """None when the login may download the product, otherwise "invalid_login" or "cannot_reach"."""
    job = Download(basic(login))
    try:
        path, _, size = job.search(TRY_AT, product == "ground")[0]
        job.connection.request("GET", path, headers={"Range": "bytes=0-15", "Authorization": "Basic " + job.token})
        status = job.connection.getresponse().status
        return None if status == 206 else "invalid_login" if status in (401, 403) else "cannot_reach"
    except (OSError, ValueError, KeyError, IndexError, TypeError, http.client.HTTPException):
        return "cannot_reach"
    finally:
        job.connection.close()


def sweref(lat, lon):
    """SWEREF 99 TM, GRS80 transverse Mercator via the fourth-order Krüger series."""
    f = 1 / 298.257222101
    n, e = f / (2 - f), math.sqrt(f * (2 - f))
    radius = 6378137 * .9996 / (1 + n) * (1 + n*n/4 + n**4/64)
    p, l = math.radians(lat), math.radians(lon - 15)
    t = math.sinh(math.asinh(math.tan(p)) - e * math.atanh(e * math.sin(p)))
    x = math.atan2(t, math.cos(l))
    y = math.asinh(math.sin(l) / math.hypot(t, math.cos(l)))
    a = (n/2 - 2*n*n/3 + 5*n**3/16 + 41*n**4/180, 13*n*n/48 - 3*n**3/5 + 557*n**4/1440,
         61*n**3/240 - 103*n**4/140, 49561*n**4/161280)
    east = y + sum(v * math.cos(i*x) * math.sinh(i*y) for i, v in zip((2, 4, 6, 8), a))
    north = x + sum(v * math.sin(i*x) * math.cosh(i*y) for i, v in zip((2, 4, 6, 8), a))
    return 500000 + radius * east, radius * north


def geographic(z, x, y):
    return math.degrees(math.atan(math.sinh(math.pi * (1 - 2*y/2**z)))), 360*x/2**z - 180


def sheets(features, ground):
    """Only the fixed download origin, product, projection and spectral bands we can read."""
    prefix = "hojd/data/grid/mhm" if ground else r"bild/data/orto/se0_(?:16|4|25|5)m_sweref"
    for item in sorted(features, key=lambda i: i["properties"].get("datetime") or "", reverse=True):
        asset = item.get("assets", {}).get("data", {})
        url = asset.get("href", "")
        if not re.fullmatch(r"https://dl1\.lantmateriet\.se/" + prefix + r"/[\w-]+/[\w-]+\.tif", url, re.ASCII):
            continue
        if ground:
            if item["collection"] != "dtm-cog" or asset.get("proj:code") != "EPSG:5845":
                continue
        elif asset.get("proj:code") != "EPSG:3006" or item["properties"].get("spektraltyp") not in ("rgb", "rgbi"):
            continue
        yield url.removeprefix("https://" + HOST), asset["proj:bbox"], asset["file:size"]


class Download:
    """One bounded job in the HA executor. No redirects, proxies, cookies or HTTP debug logging."""
    def __init__(self, token):
        if not token:
            raise ValueError("Missing account")
        self.token = token
        self.left = 128 * MIB
        self.until = time.monotonic() + 180
        self.connection = http.client.HTTPSConnection(HOST, timeout=20)

    def search(self, bounds, ground):
        service = "hojd" if ground else "bild"
        box = ",".join(f"{n:.6f}" for n in bounds)
        path = f"/stac-{service}/v1/search?bbox={box}&limit=100"
        if ground:
            path += "&collections=dtm-cog"
        c = http.client.HTTPSConnection("api.lantmateriet.se", timeout=20)
        try:
            c.request("GET", path)
            r = c.getresponse()
            if r.status != 200:
                raise ValueError("Catalogue unavailable")
            return list(sheets(json.loads(r.read(8 * MIB))["features"], ground))
        finally:
            c.close()

    def read(self, path, start, length, size):
        self.left -= length
        if not 0 < length <= 8*MIB or self.left < 0 or time.monotonic() > self.until or not 0 <= start <= size-length:
            raise ValueError("Range outside budget")
        span = f"{start}-{start+length-1}"
        self.connection.request("GET", path, headers={"Range": "bytes=" + span, "Authorization": "Basic " + self.token})
        r = self.connection.getresponse()
        if r.status != 206 or r.getheader("Content-Range") != f"bytes {span}/{size}":
            raise ValueError("Range unavailable")
        data = r.read(length + 1)
        if len(data) != length:
            raise ValueError("Incomplete range")
        return data


def directory(header, ground):
    """The COG stores the directories and tile indexes before the raster data."""
    from PIL.TiffImagePlugin import ImageFileDirectory_v2
    stream = BytesIO(header)
    head = stream.read(8)
    if head[:4] != b"II*\x00":
        raise ValueError("Expected little endian TIFF")
    offset = int.from_bytes(head[4:], "little")
    best = None
    for _ in range(12):
        if not offset or offset >= len(header):
            break
        stream.seek(offset)
        tags = ImageFileDirectory_v2(head)
        tags.load(stream)
        offset = tags.next
        if tags.get(262) == 4:  # transparency mask
            continue
        if best is None or 3900 <= tags[256] < best[256]:
            best = tags
        if ground:
            break
    if best is None or best.get(284, 1) != 1 or not 0 < best[256] == best[257] <= 32000:
        raise ValueError("Unsupported raster")
    if not 0 < best[322] == best[323] <= 1024 or best[259] not in (1, 5, 7, 8, 32946):
        raise ValueError("Unsupported tiles")
    if ground:
        if best[256] != 10000 or best[258] != (32,) or best.get(339) != (3,):
            raise ValueError("Expected floating point terrain")
    elif best[258] not in ((8,)*3, (8,)*4) or best[262] not in (2, 6):
        raise ValueError("Expected colour")
    return best


def decode(tags, data, ground):
    """Wrap one compressed tile as a single TIFF strip for Pillow/libtiff. Ignore infrared."""
    from PIL import Image, TiffImagePlugin
    small = TiffImagePlugin.ImageFileDirectory_v2()
    for key in (258, 259, 262, 277, 317, 339, 347, 530):
        if key in tags:
            small[key] = tags[key]
    if tags.get(277) == 4:
        small[338] = (0,)
    small[256] = small[257] = small[278] = tags[322]
    small[273], small[279] = (0,), (len(data),)
    with Image.open(BytesIO(b"II*\x00\x08\x00\x00\x00" + small.tobytes(8) + data)) as im:
        if ground and im.mode != "F":
            raise ValueError("Invalid heights")
        return im.copy() if ground else im.convert("RGB")


class Raster:
    def __init__(self, job, sheet, ground):
        self.job, self.ground = job, ground
        self.path, self.box, self.size = sheet
        self.tags = directory(job.read(self.path, 0, min(self.size, 131072), self.size), ground)
        self.step = (self.box[2] - self.box[0]) / self.tags[256]
        if not .1 <= self.step <= 2 or (ground and self.step != 1):
            raise ValueError("Invalid resolution")
        # Share a small decoded tile cache across sheets, even at four-way joins.
        if not hasattr(job, 'tiles'):
            job.tiles = {}
        self.cache = job.tiles

    def crop(self, bounds):
        from PIL import Image
        t, d = self.tags, self.step
        edge, pixels = t[322], t[256]
        x, y = self.box[0], self.box[3]
        a, b, c, e = bounds
        left, top = max(0, math.floor((a-x)/d)), max(0, math.floor((y-e)/d))
        right, bottom = min(pixels, math.ceil((c-x)/d)), min(pixels, math.ceil((y-b)/d))
        if not 0 < right-left <= 4096 or not 0 < bottom-top <= 4096:
            raise ValueError("Invalid crop")
        im = Image.new("F" if self.ground else "RGB", (right-left, bottom-top))
        for row in range(top//edge, (bottom-1)//edge+1):
            for col in range(left//edge, (right-1)//edge+1):
                i = row * math.ceil(pixels/edge) + col
                key = self.path, i
                if key not in self.cache:
                    raw = self.job.read(self.path, t[324][i], t[325][i], self.size)
                    if len(self.cache) >= 8:
                        self.cache.pop(next(iter(self.cache)))
                    self.cache[key] = decode(t, raw, self.ground)
                im.paste(self.cache[key], (col*edge-left, row*edge-top))
        return im, x+left*d, y-top*d


def overlaps(box, bounds):
    return box[0] < bounds[2] and box[2] > bounds[0] and box[1] < bounds[3] and box[3] > bounds[1]


def photos(job, z, x, y, px):
    """Nine tiles around the home, newest available imagery first, including sheet joins."""
    from PIL import Image
    south, west = geographic(z, x-1, y+2)
    north, east = geographic(z, x+2, y-1)
    available = job.search((west, south, east, north), False)
    rasters, result = {}, []
    for j in (y, y-1, y+1):
        for i in (x, x-1, x+1):
            corners = [sweref(*geographic(z, i+u, j+v)) for u, v in ((0,0), (0,1), (1,1), (1,0))]
            easts, norths = zip(*corners)
            bounds = min(easts)-1, min(norths)-1, max(easts)+1, max(norths)+1
            out = Image.new("RGB", (px, px))
            left = Image.new("L", out.size, 255)
            used = set()
            for sheet in available:
                key, box, _ = sheet
                if tuple(box) in used or not overlaps(box, bounds):
                    continue
                used.add(tuple(box))
                if key not in rasters:
                    rasters[key] = Raster(job, sheet, False)
                raster = rasters[key]
                part, a, b = raster.crop(bounds)
                quad = tuple(v for e, n in corners for v in ((e-a)/raster.step, (b-n)/raster.step))
                mask = Image.new("L", part.size, 255).transform(out.size, Image.Transform.QUAD, quad)
                mask.paste(0, mask=left.point(lambda v: 255-v))
                out.paste(part.transform(out.size, Image.Transform.QUAD, quad, Image.Resampling.BILINEAR), mask=mask)
                left.paste(0, mask=mask)
                if not left.getbbox():
                    break
            if left.getbbox() or not out.getbbox():
                if (i, j) == (x, y):
                    raise ValueError("No coverage at home")
                continue
            buf = BytesIO()
            out.save(buf, "JPEG", quality=90)
            result.append((i, j, buf.getvalue()))
    return result


def heights(job, lat, lon):
    """A 128 m square in local grid metres. The search box is rounded out to hide the exact point."""
    east, north = sweref(lat, lon)
    e, n = math.floor(east), math.floor(north)
    bounds = e-64, n-64, e+64, n+64
    search = (math.floor(lon*100)/100-.01, math.floor(lat*100)/100-.01,
              math.floor(lon*100)/100+.02, math.floor(lat*100)/100+.02)
    points = []
    for sheet in job.search(search, True):
        if not overlaps(sheet[1], bounds):
            continue
        raster = Raster(job, sheet, True)
        im, x, y = raster.crop(bounds)
        missing = float(raster.tags.get(42113, -9999))
        for j in range(im.height):
            for i in range(im.width):
                h = im.getpixel((i,j))
                if h != missing and -100 < h < 2200:
                    points.append([round(x+i+.5-east, 3), round(y-j-.5-north, 3), round(h, 3)])
    if len(points) != 128*128:
        raise ValueError("Incomplete terrain")
    a, b = sweref(lat+.0001, lon)
    return {"points": points, "convergence": math.degrees(math.atan2(east-a, b-north)), "source": GROUND}


def fetch(config, product, *args):
    job = Download(account(config, product))
    try:
        return (photos if product == "photo" else heights)(job, *args)
    finally:
        job.connection.close()
