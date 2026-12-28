"""Rain radar for the map of the area, from open sources, all turned into the same thing.

Home Assistant fetches, never a screen, and only while somebody looks. A source covers a whole country or continent, so it is not
told where the home is. Each picture becomes a square of three by three map tiles round the home (the levels of area_map.py) with
one number in each cell: 0 dry, 1 light, 2 moderate, 3 heavy, 4 no radar here. A new country is a new reader here and nothing else.
"""
import datetime as dt
import math
import struct
import zlib

DRY, LIGHT, MODERATE, HEAVY, NO_RADAR = range(5)
STEPS_DBZ = (9.0, 21.0, 31.0)       # about 0.1, 0.75 and 3 mm an hour
STEPS_MM = (0.1, 0.75, 3.0)
SPECK = 14                          # km2: smaller than this is birds, ships and wind farms
CELLS = 576                         # along each side of the three tiles
MAX_BYTES = 12 * 1024 * 1024
UTC = dt.timezone.utc


# ---- where things are ----
def _krueger():
    a, f = 6378137.0, 1 / 298.257222101
    n = f / (2 - f)
    return (a / (1 + n) * (1 + n * n / 4 + n ** 4 / 64), math.sqrt(f * (2 - f)),
            (n / 2 - 2 * n * n / 3 + 5 * n ** 3 / 16, 13 * n * n / 48 - 3 * n ** 3 / 5, 61 * n ** 3 / 240))


def sweref(np, lat, lon):
    """SWEREF 99 TM, east and north in metres."""
    radius, e, al = _krueger()
    p, l = np.radians(lat), np.radians(lon - 15)
    t = np.sinh(np.arctanh(np.sin(p)) - e * np.arctanh(e * np.sin(p)))
    x, y = np.arctan2(t, np.cos(l)), np.arctanh(np.sin(l) / np.sqrt(1 + t * t))
    east = y + sum(k * np.cos(2 * (j + 1) * x) * np.sinh(2 * (j + 1) * y) for j, k in enumerate(al))
    north = x + sum(k * np.sin(2 * (j + 1) * x) * np.cosh(2 * (j + 1) * y) for j, k in enumerate(al))
    return 0.9996 * radius * east + 500000, 0.9996 * radius * north


def laea(np, lat, lon, lat0=55.0, lon0=10.0, east0=1950000.0, north0=-2100000.0):
    """The equal-area map of the European picture, east and north in metres. The numbers are the ones in its own file."""
    a, f = 6378137.0, 1 / 298.257223563
    e2 = f * (2 - f)
    e = math.sqrt(e2)

    def q(s):
        return (1 - e2) * (s / (1 - e2 * s * s) - np.log((1 - e * s) / (1 + e * s)) / (2 * e))
    qp = float(q(1.0))
    rq, p0 = a * math.sqrt(qp / 2), math.radians(lat0)
    b0 = math.asin(float(q(math.sin(p0))) / qp)
    d = a * math.cos(p0) / math.sqrt(1 - e2 * math.sin(p0) ** 2) / (rq * math.cos(b0))
    b, l = np.arcsin(np.clip(q(np.sin(np.radians(lat))) / qp, -1, 1)), np.radians(lon - lon0)
    k = rq * np.sqrt(2 / np.maximum(1e-9, 1 + math.sin(b0) * np.sin(b) + math.cos(b0) * np.cos(b) * np.cos(l)))
    return k * d * np.cos(b) * np.sin(l) + east0, k / d * (math.cos(b0) * np.sin(b) - math.sin(b0) * np.cos(b) * np.cos(l)) + north0


def tile_of(lat, lon, z):
    """Where the home is in the map tiles, with decimals."""
    n = 2 ** z
    lat = max(-85.0, min(85.0, lat))
    return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n


def cells(np, lat, lon, z, size=CELLS):
    """Latitude and longitude of every cell in the three by three tiles round the home."""
    x, y = (math.floor(v) - 1 for v in tile_of(lat, lon, z))
    side = (np.arange(size) + 0.5) * 3 / size
    lons = (x + side) / 2 ** z * 360 % 360 - 180
    lats = np.degrees(np.arctan(np.sinh(math.pi * (1 - 2 * np.clip((y + side) / 2 ** z, 0, 1)))))
    return np.meshgrid(lats, lons, indexing="ij")


# ---- the pictures ----
class Picture:
    """dbz: rows from north to south, -99 where it is dry, NaN where no radar sees. place(lat, lon): row and column, with decimals."""
    def __init__(self, dbz, place, steps=STEPS_DBZ):
        self.dbz, self.place, self.steps = dbz, place, steps


def read_smhi(np, data):
    """471 x 887 cells of 2 km. The value of a cell is dBZ * 2.5 + 75, 0 is no echo and 255 is outside the radars."""
    import io
    from PIL import Image
    with Image.open(io.BytesIO(data)) as im:
        if im.format != "TIFF" or im.mode != "L" or max(im.size) > 4000:
            raise ValueError("not the picture that was expected")
        size, corner = im.tag_v2[33550], im.tag_v2[33922]
        v = np.asarray(im).astype("f4")
    dbz = np.where(v == 255, np.nan, np.where(v == 0, -99, v * 0.4 - 30))

    def place(lat, lon):
        east, north = sweref(np, lat, lon)
        return (corner[4] - north) / size[1], (east - corner[3]) / size[0]
    return Picture(dbz, place)


def read_opera(np, data):
    """The whole of Europe, 3800 x 4400 cells of 1 km in tiles of 512, two numbers in each cell: the echo and its quality."""
    if data[:4] != b"II*\0":
        raise ValueError("not the picture that was expected")
    at = struct.unpack_from("<I", data, 4)[0]
    kinds, tags = {3: "H", 4: "I", 12: "d"}, {}
    for i in range(struct.unpack_from("<H", data, at)[0]):
        tag, kind, count, value = struct.unpack_from("<HHII", data, at + 2 + i * 12)
        if kind in kinds and count < 10000:
            size = struct.calcsize(kinds[kind]) * count
            tags[tag] = struct.unpack_from("<%d%s" % (count, kinds[kind]), data, value if size > 4 else at + 10 + i * 12)
    width, height, tile, bands = tags[256][0], tags[257][0], tags[322][0], tags[277][0]
    if tags[259][0] != 8 or tags[258][0] != 32 or tile != tags[323][0] or width * height > 40e6 or tags.get(317, (1,))[0] != 1:
        raise ValueError("the picture is packed in a new way")
    across, whole = -(-width // tile), np.full((height, width), np.nan, "f4")
    for i, (start, length) in enumerate(zip(tags[324], tags[325])):
        if not length:
            continue
        r, c = i // across * tile, i % across * tile
        raw = zlib.decompressobj().decompress(data[start:start + length], tile * tile * bands * 4)
        part = np.frombuffer(raw, "<f4").reshape(tile, tile, bands)[:height - r, :width - c, 0]
        whole[r:r + tile, c:c + tile] = part
    # The file says -9999000 for "no radar here" and "not a number" for "no echo": the other way round from what is used here.
    dbz = np.where(np.isnan(whole), -99, np.where(whole < -9e6, np.nan, np.maximum(whole, -99))).astype("f4")
    scale = tags[33550]

    def place(lat, lon):
        east, north = laea(np, lat, lon)
        return -north / scale[1], east / scale[0]
    return Picture(dbz, place)


def _box(np, wet, n):
    """How many of the n x n cells round each cell are wet."""
    r = n // 2
    s = np.pad(wet.astype("i4"), ((r + 1, r), (r + 1, r))).cumsum(0).cumsum(1)
    return s[n:, n:] - s[:-n, n:] - s[n:, :-n] + s[:-n, :-n]


def levels(np, picture, lat, lon, z, size=CELLS):
    """The picture as the square round the home."""
    lats, lons = cells(np, lat, lon, z, size)
    row, col = picture.place(lats, lons)
    height, width = picture.dbz.shape
    inside = (row >= 0) & (row < height) & (col >= 0) & (col < width)
    source = picture.dbz
    # a cell on the square can be many cells of the source: the strongest of every block, or a shower falls between two
    step = max(1, int(round(float(np.median(np.abs(np.diff(row, axis=0)))))))
    if step > 1:
        h, w = height // step * step, width // step * step
        with np.errstate(all="ignore"):
            blocks = np.where(np.isnan(source[:h, :w]), -200, source[:h, :w]).reshape(h // step, step, w // step, step).max((1, 3))
        source = np.where(blocks == -200, np.nan, blocks)
        row, col, inside = row / step, col / step, inside & (row < h) & (col < w)
        height, width = source.shape
    # between the cells: the edge of the rain is drawn as a line and not as steps
    r, c = np.where(inside, row - 0.5, 0), np.where(inside, col - 0.5, 0)
    r0, c0 = np.clip(np.floor(r).astype("i4"), 0, height - 2), np.clip(np.floor(c).astype("i4"), 0, width - 2)
    fr, fc = np.clip(r - r0, 0, 1), np.clip(c - c0, 0, 1)
    dry = picture.steps[0] - (picture.steps[1] - picture.steps[0])
    solid = np.where(np.isnan(source), dry, np.maximum(source, dry))
    value = (solid[r0, c0] * (1 - fr) * (1 - fc) + solid[r0, c0 + 1] * (1 - fr) * fc
             + solid[r0 + 1, c0] * fr * (1 - fc) + solid[r0 + 1, c0 + 1] * fr * fc)
    found = np.zeros(value.shape, "u1")
    for i, limit in enumerate(picture.steps):
        found[value > limit] = i + 1
    cell = (40075 * math.cos(math.radians(lat)) / 2 ** z * 3 / size) ** 2       # km2
    found[(found > 0) & (_box(np, found > 0, 7) < max(2, min(20, SPECK / cell)))] = 0
    nearest = source[np.clip(np.floor(row).astype("i4"), 0, height - 1) * inside, np.clip(np.floor(col).astype("i4"), 0, width - 1) * inside]
    found[(~inside | np.isnan(nearest)) & (found == 0)] = NO_RADAR
    return found


def png(np, found):
    """The square as a picture with a palette: a few kB, and every browser can read it. The cell number is the colour number."""
    size = found.shape[0]
    rows = np.zeros((size, size // 2 + 1), "u1")
    rows[:, 1:] = found[:, ::2] << 4 | found[:, 1::2]

    def part(name, b):
        return struct.pack(">I", len(b)) + name + b + struct.pack(">I", zlib.crc32(name + b))
    palette = bytes(v for i in range(5) for v in (i * 50, i * 50, i * 50))
    return (b"\x89PNG\r\n\x1a\n" + part(b"IHDR", struct.pack(">IIBBBBB", size, size, 4, 3, 0, 0, 0)) + part(b"PLTE", palette)
            + part(b"IDAT", zlib.compress(rows.tobytes(), 9)) + part(b"IEND", b""))


# ---- which way it moves, and what it means at home ----
def drift(np, before, now, most=60):
    """How far the rain moved between two squares, in cells east and south, and how sure that is (0 to 1).
    Compared at a third of the size with the Fourier transform: the whole square at once and not one guess at a time."""
    def small(f):
        w = np.where(f == NO_RADAR, 0, f).astype("f4")
        n = w.shape[0] // 3 * 3
        return w[:n, :n].reshape(n // 3, 3, n // 3, 3).mean((1, 3))
    a, b = small(before), small(now)
    if (a > 0).mean() < 0.004 or (b > 0).mean() < 0.004:
        return None
    n = a.shape[0]
    pad = (2 * n, 2 * n)
    m = np.fft.irfft2(np.conj(np.fft.rfft2(a, pad)) * np.fft.rfft2(b, pad), pad)
    r = max(1, most // 3)
    window = np.roll(m, (r, r), (0, 1))[:2 * r + 1, :2 * r + 1]
    i, j = divmod(int(window.argmax()), 2 * r + 1)
    sure = float(window[i, j] / math.sqrt(float((a * a).sum()) * float((b * b).sum())))
    return (j - r) * 3, (i - r) * 3, sure


def at_home(np, found, col, row, reach=1):
    """The strongest of the cells round a place, or None where no radar sees."""
    r, c, n = int(math.floor(row)), int(math.floor(col)), found.shape[0]
    if not (reach <= r < n - reach and reach <= c < n - reach):
        return None
    part = found[r - reach:r + reach + 1, c - reach:c + reach + 1]
    if (part == NO_RADAR).all():
        return None
    return int(np.where(part == NO_RADAR, 0, part).max())


def coming(np, now, move, home, minutes=60, step=5):
    """The level at home every five minutes ahead when the picture goes on the way it went. move: cells per minute east and south."""
    col, row = home
    found = []
    for m in range(0, minutes + 1, step):
        v = at_home(np, now, col - move[0] * m, row - move[1] * m)
        if v is None:
            break
        found.append([m, v])
    return found


def nearest(np, found, home, km_per_cell):
    """(km, degrees from north) to the closest rain, or None."""
    r, c = np.nonzero((found > 0) & (found < NO_RADAR))
    if not len(r):
        return None
    dx, dy = (c + 0.5 - home[0]) * km_per_cell, (r + 0.5 - home[1]) * km_per_cell
    d = np.hypot(dx, dy)
    i = int(d.argmin())
    return round(float(d[i]), 1), round(math.degrees(math.atan2(dx[i], -dy[i])) % 360)


def read_mrms(np, data):
    """The United States, 7000 x 3500 cells of 0.01 degrees: a GRIB2 message with a PNG inside."""
    import io
    from PIL import Image
    unpack = zlib.decompressobj(31)
    data = unpack.decompress(data, 4 * MAX_BYTES)
    if data[:4] != b"GRIB":
        raise ValueError("not the picture that was expected")
    at, grid, pack, picture = 16, None, None, None
    while data[at:at + 4] != b"7777" and at + 5 < len(data):
        length, kind = struct.unpack_from(">IB", data, at)
        if length < 5:
            raise ValueError("the picture ends too early")
        if kind == 3:
            grid = struct.unpack_from(">II", data, at + 30) + struct.unpack_from(">II", data, at + 46) + struct.unpack_from(">II", data, at + 63)
        elif kind == 5:
            if struct.unpack_from(">H", data, at + 9)[0] != 41:
                raise ValueError("the picture is packed in a new way")
            pack = struct.unpack_from(">fHH", data, at + 11)
        elif kind == 7:
            picture = data[at + 5:at + length]
        at += length
    if not (grid and pack and picture):
        raise ValueError("the picture ends too early")
    width, height, north, west, dx, dy = grid
    with Image.open(io.BytesIO(picture)) as im:
        if im.size != (width, height) or width * height > 40e6:
            raise ValueError("not the picture that was expected")
        raw = np.asarray(im).astype("f4")
    signed = [-(v & 0x7FFF) if v & 0x8000 else v for v in pack[1:]]
    v = (pack[0] + raw * 2.0 ** signed[0]) / 10.0 ** signed[1]
    dbz = np.where(v < -900, np.nan, np.maximum(v, -99)).astype("f4")

    def place(lat, lon):
        return (north / 1e6 - lat) / (dy / 1e6) + 0.5, ((lon - west / 1e6 + 540) % 360 - 180) / (dx / 1e6) + 0.5
    return Picture(dbz, place)


# RainViewer gives colours and no numbers. These are the colours of its table "Universal Blue" from 10 dBZ, by strength.
RAINVIEWER = {LIGHT: "cec087 d2c48b d6c88f dacc93 ded097 88ddee 6cd1eb 51c5e8 36bae5 1baee2 00a3e0 009ad5 b8f8ff b2f2ff abebff a5e5ff 9fdfff 98d8ff 92d2ff 8bcbff 85c5ff 7fbfff 78b8ff", MODERATE: "0091ca 0088bf 007fb4 0077aa 0070a3 00699c 006295 005b8e 005588 005180 72b2ff 6babff 65a5ff 5f9fff 5b9bff 5898ff 5595ff 5292ff 4f8fff 4b8bff",
              HEAVY: "004e78 004a70 004768 ffee00 ffe000 ffd200 ffc500 ffb700 ffaa00 ff9f00 ff9500 ff8b00 ff8100 ff4400 f23600 e62800 d91b00 cd0d00 c10000 a80000 8f0000 760000 5d0000 ffaaff ff9fff ff95ff ff8bff ff81ff ff77ff ff6cff ff62ff ff58ff ff4eff ffffff 00ff00 4888ff 4585ff 4282ff 3f7fff 3b7bff 3878ff 3575ff 3272ff 2f6fff 2b6bff 2868ff 2565ff 2262ff 1f5fff 1b5bff 1858ff 1555ff 1252ff 0f4fff 0c4bff 0948ff 0645ff 0242ff 003fff 003bff 0038ff 0035ff 0032ff 002fff 002bff 0028ff 0025ff 0022ff 001fff 001bff 0018ff 0015ff 0012ff 000fff 000cff 0009ff 0006ff 0002ff 0000ff"}


def read_rainviewer(np, tiles, covered, lat, lon, z):
    """Three by three tiles of 256 cells with colours. covered: the tiles that say where a radar sees."""
    import io
    from PIL import Image
    x0, y0 = (math.floor(v) - 1 for v in tile_of(lat, lon, z))
    dbz = np.full((768, 768), np.nan, "f4")
    known = np.full(1 << 24, -99, "f4")
    for level, colours in RAINVIEWER.items():
        for colour in colours.split():
            known[int(colour, 16)] = STEPS_DBZ[level - 1] + 5
    for (i, j), data in covered.items():
        if data:
            with Image.open(io.BytesIO(data)) as im:
                seen = np.asarray(im.convert("RGBA").resize((256, 256)))[:, :, 3]
            dbz[j * 256:j * 256 + 256, i * 256:i * 256 + 256] = np.where(seen > 0, np.nan, -99)
    for (i, j), data in tiles.items():
        if not data:
            continue
        with Image.open(io.BytesIO(data)) as im:
            a = np.asarray(im.convert("RGBA").resize((256, 256), Image.NEAREST)).astype("i4")
        value = np.where(a[:, :, 3] > 0, known[a[:, :, 0] << 16 | a[:, :, 1] << 8 | a[:, :, 2]], -99)
        part = dbz[j * 256:j * 256 + 256, i * 256:i * 256 + 256]
        part[value > -99] = value[value > -99]

    def place(lats, lons):
        n = 2 ** z
        x = ((lons + 180) / 360 * n - x0) % n
        y = (1 - np.arcsinh(np.tan(np.radians(np.clip(lats, -85, 85)))) / math.pi) / 2 * n - y0
        return y * 256, x * 256
    return Picture(dbz, place)
