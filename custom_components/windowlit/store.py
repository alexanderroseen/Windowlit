from __future__ import annotations
import asyncio, hashlib, json, logging, os, re, secrets, shutil, time, zlib
from pathlib import Path
from .const import (
    SKRIV_REGLER as WRITE_RULES,
    MAX_VARDE_BYTE as MAX_VALUE_BYTES,
    MAX_NYCKEL as MAX_KEY_LENGTH,
    MAX_OPPNA_NYCKLAR as MAX_OPEN_KEYS,
    MAX_OPPNA_BYTE as MAX_OPEN_BYTES,
)

_KEY = re.compile(r"^[a-z0-9][a-z0-9_]*$")
TOMB = "_tomb"
_LOGGER = logging.getLogger(__name__)
PIECE = 400   # values in one piece of text: a fraction of a millisecond
DEEPEST = 200   # levels: Home Assistant's own store stops at 254, with the ones around the value
LEAST = 2 * 1024 * 1024   # bytes of changes before the whole home is written again; more when the home is larger


class AccessDenied(Exception):
    """The key or the value cannot be saved, whoever asks."""


class NotAllowed(AccessDenied):
    """This user may not. An administrator may."""


class Conflict(Exception):
    """Someone else saved the key after it was read: nothing has changed. Read again, make the change again and save."""


class NotSaved(OSError):
    """The disk did not take it: nothing has changed, neither in memory nor in the file."""


def valid_key(key_name) -> bool:
    return isinstance(key_name, str) and 0 < len(key_name) <= MAX_KEY_LENGTH and bool(_KEY.match(key_name))


def is_open(key_name: str) -> bool:
    return any(key_name.startswith(p) and who == "alla" for p, who in WRITE_RULES)


def can_write(key_name: str, is_admin: bool) -> bool:
    return is_admin or is_open(key_name)


def _size(value) -> int:
    return len(json.dumps(value).encode("utf8"))


def _heavy(value) -> int:
    """How many values there are inside, counted no further than PIECE."""
    stack, n = [value], 0
    while stack and n < PIECE:
        x = stack.pop()
        n += 1
        if isinstance(x, dict):
            stack.extend(x.values())
        elif isinstance(x, (list, tuple)):
            stack.extend(x)
    return n


def _pieces(value):
    """json.dumps(value), a piece at a time."""
    if not isinstance(value, (dict, list, tuple)) or _heavy(value) < PIECE:
        yield json.dumps(value)
        return
    named = isinstance(value, dict)
    few, n, between = [], 0, ""
    yield "{" if named else "["
    for item in value.items() if named else value:
        inner = item[1] if named else item
        weight = _heavy(inner)
        if weight < PIECE:
            few.append(item)
            n += weight
        if few and (weight >= PIECE or n >= PIECE):
            yield between + json.dumps(dict(few) if named else few)[1:-1]
            few, n, between = [], 0, ", "
        if weight >= PIECE:
            yield between + (json.dumps({item[0]: 0})[1:-2] if named else "")
            yield from _pieces(inner)
            between = ", "
    if few:
        yield between + json.dumps(dict(few) if named else few)[1:-1]
    yield "}" if named else "]"


async def _text(value) -> str:
    """json.dumps(value) without holding up the rest of Home Assistant. A thread does not help: json keeps the interpreter to itself until it is done."""
    out, since = [], time.perf_counter()
    for piece in _pieces(value):
        out.append(piece)
        if time.perf_counter() - since > 0.002:
            await asyncio.sleep(0)
            since = time.perf_counter()
    return "".join(out)


def _too_deep(value) -> bool:
    level, n = [value], 0
    while level and n <= DEEPEST:
        level = [c for x in level if isinstance(x, (dict, list, tuple)) for c in (x.values() if isinstance(x, dict) else x)]
        n += 1
    return n > DEEPEST


def _with(data: dict, values: dict) -> dict:
    """The whole storage with these values; a key that is written is no longer marked as deleted."""
    data = {**data, **values}
    if TOMB in data:
        data[TOMB] = [k for k in data[TOMB] if k not in values]
    return data


def _without(data: dict, key_name: str) -> dict:
    out = {k: v for k, v in data.items() if k != key_name}
    out[TOMB] = [*(k for k in data.get(TOMB, []) if k != key_name), key_name]
    return out


def _replayed(data: dict, entries) -> dict:
    for e in entries:
        data = _with(data, e["set"])
        for k in e["gone"]:
            data = _without(data, k)
    return data


def _same(a: dict, b: dict) -> bool:
    return {**a, TOMB: set(a.get(TOMB, []))} == {**b, TOMB: set(b.get(TOMB, []))}


def _sync_folder(folder) -> None:
    """A file that was made or replaced is still there after a power cut. Windows has nothing like it."""
    if os.name != "nt":
        fd = os.open(folder, os.O_RDONLY)
        try:
            os.fsync(fd)
        finally:
            os.close(fd)


class Changes:
    """The file beside the saved home with what has changed since the home was written: .storage/windowlit.changes.
    One line for each change: a checksum and {"set": {key: value}, "gone": [key]}. The first line says which saved home the changes belong to, with
    the checksum of that file. An older Windowlit does not know this file, and reads the home. Everything here blocks: call it in a thread."""

    def __init__(self, home):
        self.home = Path(home)
        self.path = self.home.with_name(self.home.name + ".changes")
        self.ready = False   # the file is whole and belongs to the home as it is: it can take one more line
        self.end = self.count = 0   # bytes that are good, changes in them
        self.limit = LEAST

    @staticmethod
    def line(text: str) -> bytes:
        raw = text.encode("ascii")
        return b"%08x %s\n" % (zlib.crc32(raw), raw)

    @staticmethod
    def _entry(line: bytes):
        """What a line says, None when it is damaged or was cut off."""
        try:
            if int(line[:8], 16) == zlib.crc32(line[9:]):
                e = json.loads(line[9:])
                return e if isinstance(e, dict) else None
        except ValueError:
            pass
        return None

    def stamp(self):
        """Another one when the saved home has been written again."""
        try:
            s = self.home.stat()
            return s.st_ino, s.st_mtime_ns, s.st_ctime_ns, s.st_size
        except FileNotFoundError:
            return None

    def _belongs_to(self) -> str:
        try:
            with open(self.home, "rb") as f:
                return hashlib.file_digest(f, "sha256").hexdigest()
        except FileNotFoundError:
            return ""

    def read(self):
        """(changes, whether they belong to the saved home as it is, damaged lines in the middle), or None without a file.
        What comes after the last good line was cut off while it was written: nobody was told that it was saved."""
        try:
            raw = self.path.read_bytes()
        except FileNotFoundError:
            return None
        good, at, bad, damaged = [], 0, 0, 0
        while (stop := raw.find(b"\n", at)) >= 0:
            entry, at = self._entry(raw[at:stop]), stop + 1
            if entry is None:
                bad += 1
            else:
                good.append(entry)
                self.end, damaged = at, bad
        head = good.pop(0) if good and "home" in good[0] else {}
        good = [e for e in good if isinstance(e.get("set"), dict) and isinstance(e.get("gone"), list)]
        self.count, self.ready = len(good), head.get("changes") == 1 and head["home"] == self._belongs_to()
        self._measure()
        return good, self.ready, damaged

    def _measure(self) -> None:
        now = self.stamp()
        self.limit = max(LEAST, now[3] if now else 0)

    def start(self) -> None:
        """An empty file for the saved home as it is now, in one step."""
        self.ready = False
        head = self.line(json.dumps({"changes": 1, "home": self._belongs_to()}))
        self._put(self.path, lambda f: f.write(head))
        self.end, self.count, self.ready = len(head), 0, True
        self._measure()

    def _put(self, path, fill) -> None:
        new = path.with_name(path.name + ".new")
        try:
            with open(new, "wb") as f:
                fill(f)
                f.flush()
                os.fsync(f.fileno())
            os.replace(new, path)
        except OSError:
            try:
                new.unlink(missing_ok=True)
            except OSError:
                pass
            raise
        _sync_folder(path.parent)

    def add(self, line: bytes) -> None:
        """On the disk when this returns. If it cannot be, the line is taken away again."""
        with open(self.path, "r+b") as f:
            if f.seek(0, os.SEEK_END) < self.end:
                raise OSError("the file with changes is shorter than it was")
            f.seek(self.end)
            f.truncate()
            try:
                f.write(line)
                f.flush()
                os.fsync(f.fileno())
            except OSError:
                os.ftruncate(f.fileno(), self.end)
                raise
        self.end += len(line)
        self.count += 1

    def copy_home(self) -> None:
        """The home as it was before changes were first saved on their own. Made once and never written over."""
        copy = self.home.with_name(self.home.name + ".before_changes")
        if not copy.exists():
            with open(self.home, "rb") as old:
                self._put(copy, lambda f: shutil.copyfileobj(old, f))

    def put_aside(self, copy=False):
        aside = self.path.with_name(self.path.name + time.strftime(".unused-%Y%m%d-%H%M%S"))
        (shutil.copyfile if copy else os.replace)(self.path, aside)
        return aside

    def remove(self) -> None:
        self.path.unlink(missing_ok=True)
        self.ready = False


class Storage:

    def __init__(self, data: dict | None, save):
        self._data = dict(data or {})
        self._save = save
        self._changes = None   # the file that takes each change on its own; None: every change writes the whole home
        self._new_run()
        self._lock = asyncio.Lock()   # one change at a time: each is on the disk before the next one starts from it

    def _new_run(self) -> None:
        """Versions are only counted in memory. The random part makes one from before a restart or a reload never fit again."""
        self._run, self._turns, self._sizes = secrets.token_hex(4), {}, {}

    def version(self, key_name: str) -> str:
        """Another one after every change of the key, also when it is deleted or imported. A key that was never saved has one too."""
        return f"{self._run}-{self._turns.get(key_name, 0)}"

    async def load(self, fetch) -> None:
        """Read again from the file; the pages that follow this object keep following it. What was in memory stays if that fails."""
        async with self._lock:
            self._data = dict(await fetch() or {})
            self._changes = None   # keep_changes comes next
            self._new_run()

    @property
    def keeps_changes(self) -> bool:
        return self._changes is not None

    async def keep_changes(self, home, on: bool) -> None:
        """After load, before anything is shown or saved. home: the file that `save` writes. on: from now on each change is a line in a file beside it.
        A file with changes is read whether it is on or not: nothing that was saved is left behind. Raises OSError when it is there and cannot be read."""
        async with self._lock:
            changes = Changes(home)
            found = await asyncio.to_thread(changes.read)
            if found is None and not on:
                return
            try:
                await self._take_up(changes, found, on)
            except OSError as err:   # a full disk is no reason not to show the home
                _LOGGER.warning("Windowlit saves the whole home at every change until the next start: %s", err)

    async def _take_up(self, changes: Changes, found, on: bool) -> None:
        entries, belong, damaged = found or ([], False, 0)
        if damaged:
            _LOGGER.warning("%s damaged lines in %s were left out", damaged, changes.path)
            try:
                _LOGGER.warning("The file is kept as %s", await asyncio.to_thread(changes.put_aside, True))
            except OSError as err:   # the lines that are good count for more than the copy
                _LOGGER.warning("The file could not be copied: %s", err)
        if belong:
            self._data = _replayed(self._data, entries)
            self._new_run()
            self._changes = changes
            if not await self._fold():   # Home Assistant was cut off last time: from here an older Windowlit has everything too
                return
        elif entries and not _same(_replayed(self._data, entries), self._data):   # else the power went just after the whole home was written
            _LOGGER.warning("The saved home %s was replaced or changed by another version of Windowlit. %s changes made before that are not used, and are kept in %s",
                            changes.home, len(entries), await asyncio.to_thread(changes.put_aside))
        if not on:
            self._changes = None
            await asyncio.to_thread(changes.remove)
        elif not belong:
            if await asyncio.to_thread(changes.stamp) is None:
                await self._save(self._data)
            await asyncio.to_thread(changes.copy_home)
            await asyncio.to_thread(changes.start)
            self._changes = changes

    async def finish(self) -> None:
        """Home Assistant stops: the home is written whole, so that any version can read it at the next start."""
        async with self._lock:
            if self._changes is not None:
                await self._to_the_end(self._fold())

    async def _fold(self) -> bool:
        """Write the whole home and begin with no changes. If that fails the changes stay where they are, and go on being added to."""
        c = self._changes
        if c.ready and not c.count:
            return True
        try:
            await self._whole(self._data)
        except OSError as err:
            c.limit = c.end + max(LEAST, c.limit)
            _LOGGER.warning("The whole home could not be written. The changes are safe in %s: %s", c.path, err)
        return c.ready and not c.count

    async def _whole(self, data: dict) -> None:
        c = self._changes
        before = await asyncio.to_thread(c.stamp)
        await self._save(data)
        if await asyncio.to_thread(c.stamp) == before:   # Home Assistant is stopping and writes later: the changes are still needed
            return
        c.ready = False
        try:
            await asyncio.to_thread(c.start)
        except OSError as err:   # the next change writes the whole home and tries again
            _LOGGER.warning("%s could not be written: %s", c.path, err)

    @staticmethod
    async def _to_the_end(work) -> None:
        """Also when the one who asked is gone: a line that is on its way to the disk must be in memory too before the next change."""
        job, stopped = asyncio.ensure_future(work), None
        while not job.done():
            try:
                await asyncio.wait([job])
            except asyncio.CancelledError as err:
                stopped = err
        if stopped:
            job.exception()   # seen
            raise stopped
        job.result()

    async def _commit(self, data: dict, texts: dict, gone=()) -> None:
        """Save first, then remember: what a page is shown is what a restart gives back. texts: the values that changed, as they are written."""
        if self._changes is None:
            await self._save(data)
            self._remember(data, texts, gone)
        else:
            await self._to_the_end(self._add(data, texts, gone))

    async def _add(self, data: dict, texts: dict, gone) -> None:
        c = self._changes
        line = c.line('{"set": {%s}, "gone": %s}' % (", ".join(json.dumps(k) + ": " + t for k, t in texts.items()), json.dumps(list(gone))))
        try:
            if not c.ready:
                raise NotSaved("no file for the changes")
            await asyncio.to_thread(c.add, line)
        except OSError:
            c.ready = False
            await self._whole(data)
        self._remember(data, texts, gone)
        if c.ready and c.end > c.limit:
            await self._fold()

    def _remember(self, data: dict, texts: dict, gone) -> None:
        self._data = data
        for k in (*texts, *gone):
            self._turns[k] = self._turns.get(k, 0) + 1
            self._sizes.pop(k, None)
        self._sizes.update((k, len(t)) for k, t in texts.items())

    async def _checked(self, value, name="") -> str:
        """The value as text. It has one byte for each character: json writes å as \\u00e5."""
        text = await _text(value)
        if len(text) > MAX_VALUE_BYTES:
            raise AccessDenied("the value is too large" + name)
        if self._changes is not None and _too_deep(value):   # the line would take it, and the whole home could never be written again
            raise NotSaved("too many levels")
        return text

    async def _size_of(self, key_name: str) -> int:
        if key_name not in self._sizes:
            self._sizes[key_name] = len(await _text(self._data[key_name]))
        return self._sizes[key_name]

    def read(self, key_name: str):
        if not valid_key(key_name):
            raise AccessDenied("invalid key")
        return self._data.get(key_name)

    async def write(self, key_name: str, value, is_admin: bool, version: str | None = None) -> None:
        """version: the one that came with the value the change was made from. Without it the value is saved whatever is there, as before."""
        if not valid_key(key_name):
            raise AccessDenied("invalid key")
        if not can_write(key_name, is_admin):
            raise NotAllowed("Only administrators can change this")
        async with self._lock:   # also while it is counted: whoever saves first is saved first
            text = await self._checked(value)
            if version is not None and version != self.version(key_name):
                raise Conflict("changed since it was read")
            if not is_admin and is_open(key_name):
                others = [k for k in self._data if k != key_name and is_open(k)]
                if len(others) >= MAX_OPEN_KEYS:
                    raise AccessDenied("too many keys")
                if len(text) + sum([await self._size_of(k) for k in others]) > MAX_OPEN_BYTES:
                    raise AccessDenied("the storage is full")
            await self._commit(_with(self._data, {key_name: value}), {key_name: text})

    def exists(self, key_name: str) -> bool:
        return valid_key(key_name) and (key_name in self._data or key_name in self._data.get(TOMB, []))

    def keys(self):
        return sorted(k for k in self._data if k != TOMB)

    def deleted(self):
        return sorted(self._data.get(TOMB, []))

    async def delete(self, key_name: str, is_admin: bool) -> None:
        if not valid_key(key_name):
            raise AccessDenied("invalid key")
        if not is_admin:
            raise NotAllowed("Only administrators can delete")
        async with self._lock:
            await self._commit(_without(self._data, key_name), {}, [key_name])

    def export_all(self) -> dict:
        return {"keys": {k: self._data[k] for k in self.keys()}, "deleted": self.deleted()}

    async def import_all(self, keys: dict, mode: str, is_admin: bool) -> dict:
        if not is_admin:
            raise NotAllowed("Only administrators can import")
        mode = {"saknade": "missing", "ersatt": "replace"}.get(mode, mode)
        if mode not in ("missing", "replace") or not isinstance(keys, dict):
            raise AccessDenied("invalid import mode")
        for k in keys:
            if not valid_key(k):
                raise AccessDenied("invalid key: " + str(k)[:40])
        async with self._lock:
            texts = {k: await self._checked(v, ": " + k) for k, v in keys.items()}
            skipped = [k for k in keys if mode == "missing" and self.exists(k)]
            done = {k: v for k, v in keys.items() if k not in skipped}
            if done:
                await self._commit(_with(self._data, done), {k: texts[k] for k in done})
        return {"imported": sorted(done), "skipped": sorted(skipped)}


Lager = Storage
