from __future__ import annotations
import asyncio, json, re, secrets
from .const import (
    SKRIV_REGLER as WRITE_RULES,
    MAX_VARDE_BYTE as MAX_VALUE_BYTES,
    MAX_NYCKEL as MAX_KEY_LENGTH,
    MAX_OPPNA_NYCKLAR as MAX_OPEN_KEYS,
    MAX_OPPNA_BYTE as MAX_OPEN_BYTES,
)

_KEY = re.compile(r"^[a-z0-9][a-z0-9_]*$")
TOMB = "_tomb"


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


class Storage:

    def __init__(self, data: dict | None, save):
        self._data = dict(data or {})
        self._save = save
        self._new_run()
        self._lock = asyncio.Lock()   # one change at a time: each is on the disk before the next one starts from it

    def _new_run(self) -> None:
        """Versions are only counted in memory. The random part makes one from before a restart or a reload never fit again."""
        self._run, self._turns = secrets.token_hex(4), {}

    def version(self, key_name: str) -> str:
        """Another one after every change of the key, also when it is deleted or imported. A key that was never saved has one too."""
        return f"{self._run}-{self._turns.get(key_name, 0)}"

    async def load(self, fetch) -> None:
        """Read again from the file; the pages that follow this object keep following it. What was in memory stays if that fails."""
        async with self._lock:
            self._data = dict(await fetch() or {})
            self._new_run()

    async def _commit(self, data: dict, changed) -> None:
        """Save first, then remember: what a page is shown is what a restart gives back."""
        await self._save(data)
        self._data = data
        for k in changed:
            self._turns[k] = self._turns.get(k, 0) + 1

    def _with(self, values: dict) -> dict:
        """The whole storage with these values; a key that is written is no longer marked as deleted."""
        data = {**self._data, **values}
        if TOMB in data:
            data[TOMB] = [k for k in data[TOMB] if k not in values]
        return data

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
        size = _size(value)
        if size > MAX_VALUE_BYTES:
            raise AccessDenied("the value is too large")
        async with self._lock:
            if version is not None and version != self.version(key_name):
                raise Conflict("changed since it was read")
            if not is_admin and is_open(key_name):
                others = [k for k in self._data if k != key_name and is_open(k)]
                if len(others) >= MAX_OPEN_KEYS:
                    raise AccessDenied("too many keys")
                if size + sum(_size(self._data[k]) for k in others) > MAX_OPEN_BYTES:
                    raise AccessDenied("the storage is full")
            await self._commit(self._with({key_name: value}), [key_name])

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
            data = {k: v for k, v in self._data.items() if k != key_name}
            data[TOMB] = [*(k for k in self._data.get(TOMB, []) if k != key_name), key_name]
            await self._commit(data, [key_name])

    def export_all(self) -> dict:
        return {"keys": {k: self._data[k] for k in self.keys()}, "deleted": self.deleted()}

    async def import_all(self, keys: dict, mode: str, is_admin: bool) -> dict:
        if not is_admin:
            raise NotAllowed("Only administrators can import")
        mode = {"saknade": "missing", "ersatt": "replace"}.get(mode, mode)
        if mode not in ("missing", "replace") or not isinstance(keys, dict):
            raise AccessDenied("invalid import mode")
        for k, v in keys.items():
            if not valid_key(k):
                raise AccessDenied("invalid key: " + str(k)[:40])
            if _size(v) > MAX_VALUE_BYTES:
                raise AccessDenied("the value is too large: " + k)
        async with self._lock:
            skipped = [k for k in keys if mode == "missing" and self.exists(k)]
            done = {k: v for k, v in keys.items() if k not in skipped}
            if done:
                await self._commit(self._with(done), done)
        return {"imported": sorted(done), "skipped": sorted(skipped)}


Lager = Storage
