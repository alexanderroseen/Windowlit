"""Ren lagringslogik utan HA-beroenden (provas fristående). Behörighet per nyckel."""
from __future__ import annotations
import json, re
from .const import SKRIV_REGLER, MAX_VARDE_BYTE, MAX_NYCKEL, MAX_OPPNA_NYCKLAR, MAX_OPPNA_BYTE

_NYCKEL = re.compile(r"^[a-z0-9_]+$")


class Nekad(Exception):
    pass


def giltig_nyckel(nyckel) -> bool:
    return isinstance(nyckel, str) and 0 < len(nyckel) <= MAX_NYCKEL and bool(_NYCKEL.match(nyckel))


def oppen(nyckel: str) -> bool:
    """Nyckeln får skrivas av alla inloggade."""
    return any(nyckel.startswith(p) and vem == "alla" for p, vem in SKRIV_REGLER)


def far_skriva(nyckel: str, ar_admin: bool) -> bool:
    return ar_admin or oppen(nyckel)


def _storlek(varde) -> int:
    return len(json.dumps(varde).encode("utf8"))


class Lager:
    """Nyckel -> JSON-värde. `spara` är en callback som skriver hela dikten (HA:s Store)."""

    def __init__(self, data: dict | None, spara):
        self._d = dict(data or {})
        self._spara = spara

    def las(self, nyckel: str):
        if not giltig_nyckel(nyckel):
            raise Nekad("ogiltig nyckel")
        return self._d.get(nyckel)

    async def skriv(self, nyckel: str, varde, ar_admin: bool) -> None:
        if not giltig_nyckel(nyckel):
            raise Nekad("ogiltig nyckel")
        if not far_skriva(nyckel, ar_admin):
            raise Nekad("saknar behörighet för nyckeln")
        storlek = _storlek(varde)
        if storlek > MAX_VARDE_BYTE:
            raise Nekad("värdet är för stort")
        if not ar_admin and oppen(nyckel):
            andra = [k for k in self._d if k != nyckel and oppen(k)]
            if len(andra) >= MAX_OPPNA_NYCKLAR:
                raise Nekad("för många nycklar")
            if storlek + sum(_storlek(self._d[k]) for k in andra) > MAX_OPPNA_BYTE:
                raise Nekad("lagret är fullt")
        self._d[nyckel] = varde
        await self._spara(self._d)

    def finns(self, nyckel: str) -> bool:
        return giltig_nyckel(nyckel) and nyckel in self._d

    def nycklar(self):
        return sorted(self._d)
