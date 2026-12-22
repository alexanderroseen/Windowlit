from __future__ import annotations
import json, re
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
    pass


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

    def _tomb(self) -> list:
        return self._data.setdefault(TOMB, [])

    def read(self, key_name: str):
        if not valid_key(key_name):
            raise AccessDenied("invalid key")
        return self._data.get(key_name)

    async def write(self, key_name: str, value, is_admin: bool) -> None:
        if not valid_key(key_name):
            raise AccessDenied("invalid key")
        if not can_write(key_name, is_admin):
            raise AccessDenied("no permission for the key")
        size = _size(value)
        if size > MAX_VALUE_BYTES:
            raise AccessDenied("the value is too large")
        if not is_admin and is_open(key_name):
            others = [k for k in self._data if k != key_name and is_open(k)]
            if len(others) >= MAX_OPEN_KEYS:
                raise AccessDenied("too many keys")
            if size + sum(_size(self._data[k]) for k in others) > MAX_OPEN_BYTES:
                raise AccessDenied("the storage is full")
        self._data[key_name] = value
        if key_name in self._data.get(TOMB, []):
            self._data[TOMB].remove(key_name)
        await self._save(self._data)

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
            raise AccessDenied("only administrators can delete")
        self._data.pop(key_name, None)
        if key_name not in self._tomb():
            self._tomb().append(key_name)
        await self._save(self._data)

    def export_all(self) -> dict:
        return {"keys": {k: self._data[k] for k in self.keys()}, "deleted": self.deleted()}

    async def import_all(self, keys: dict, mode: str, is_admin: bool) -> dict:
        if not is_admin:
            raise AccessDenied("only administrators can import")
        mode = {"saknade": "missing", "ersatt": "replace"}.get(mode, mode)
        if mode not in ("missing", "replace") or not isinstance(keys, dict):
            raise AccessDenied("invalid import mode")
        for k, v in keys.items():
            if not valid_key(k):
                raise AccessDenied("invalid key: " + str(k)[:40])
            if _size(v) > MAX_VALUE_BYTES:
                raise AccessDenied("the value is too large: " + k)
        done, skipped = [], []
        for k, v in keys.items():
            if mode == "missing" and self.exists(k):
                skipped.append(k)
                continue
            self._data[k] = v
            if k in self._data.get(TOMB, []):
                self._data[TOMB].remove(k)
            done.append(k)
        if done:
            await self._save(self._data)
        return {"imported": sorted(done), "skipped": sorted(skipped)}


Lager = Storage
