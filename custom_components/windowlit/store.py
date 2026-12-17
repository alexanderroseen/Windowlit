"""Ren lagringslogik utan HA-beroenden (provas fristående). Behörighet per nyckel."""
from __future__ import annotations
import json, re
from .const import (
    SKRIV_REGLER as WRITE_RULES,
    MAX_VARDE_BYTE as MAX_VALUE_BYTES,
    MAX_NYCKEL as MAX_KEY_LENGTH,
    MAX_OPPNA_NYCKLAR as MAX_OPEN_KEYS,
    MAX_OPPNA_BYTE as MAX_OPEN_BYTES,
)

_KEY = re.compile(r"^[a-z0-9_]+$")


class AccessDenied(Exception):
    pass


def valid_key(key_name) -> bool:
    return isinstance(key_name, str) and 0 < len(key_name) <= MAX_KEY_LENGTH and bool(_KEY.match(key_name))


def is_open(key_name: str) -> bool:
    """Nyckeln får skrivas av alla inloggade."""
    return any(key_name.startswith(p) and who == "alla" for p, who in WRITE_RULES)


def can_write(key_name: str, is_admin: bool) -> bool:
    return is_admin or is_open(key_name)


def _size(value) -> int:
    return len(json.dumps(value).encode("utf8"))


class Storage:
    """Nyckel -> JSON-värde. `spara` är en callback som skriver hela dikten (HA:s Store)."""

    def __init__(self, data: dict | None, save):
        self._data = dict(data or {})
        self._save = save

    def read(self, key_name: str):
        if not valid_key(key_name):
            raise AccessDenied("ogiltig nyckel")
        return self._data.get(key_name)

    async def write(self, key_name: str, value, is_admin: bool) -> None:
        if not valid_key(key_name):
            raise AccessDenied("ogiltig nyckel")
        if not can_write(key_name, is_admin):
            raise AccessDenied("saknar behörighet för nyckeln")
        size = _size(value)
        if size > MAX_VALUE_BYTES:
            raise AccessDenied("värdet är för stort")
        if not is_admin and is_open(key_name):
            others = [k for k in self._data if k != key_name and is_open(k)]
            if len(others) >= MAX_OPEN_KEYS:
                raise AccessDenied("för många nycklar")
            if size + sum(_size(self._data[k]) for k in others) > MAX_OPEN_BYTES:
                raise AccessDenied("lagret är fullt")
        self._data[key_name] = value
        await self._save(self._data)

    def exists(self, key_name: str) -> bool:
        return valid_key(key_name) and key_name in self._data

    def keys(self):
        return sorted(self._data)


# Befintlig import i __init__.py.
Lager = Storage
