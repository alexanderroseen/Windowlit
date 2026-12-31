"""The file behind "Download diagnostics" on the integration's page in Home Assistant.

Everything in it is written down here: numbers, yes or no, and words from the lists in this package. A text that somebody has written, a name,
an address or an entity id is never copied, not even a part of it. What is not known to this file is only counted."""
import json
import logging
import re
import traceback
from collections import deque
from datetime import datetime, timezone
from pathlib import Path

from .const import DOMAIN
from .data_area import FILES, IMAGE_DIR, languages
from .options import clean
from .store import _size

HERE = Path(__file__).parent
MAX_ERRORS = 30

HOUSE_KEYS = frozenset("""sg_utkast sg_plant_strings sg_namn sg_enheter_koppling sg_enheter_pos sg_lampor_pos sg_utelampor_pos sg_lampfolj sg_zigbee_pos sg_vaxt_pos
    sg_plant_months sg_buss sg_vrid sg_klipp_bort sg_nat_pos sg_ytor sg_planritning sg_foremal sg_katalog sg_mobelblock sg_regler sg_lampmodell sg_lamp_ljus
    sg_riktvarden sg_dolda sg_las sg_kameror sg_varme sg_skarmslackare sg_vila_vy sg_dorrtyp sg_rorstyr sg_omraden sg_system
    sg_home_binder sg_home_walls sg_drawing_names sg_house_proposals sg_vaxter""".split())
HOME_KEYS = frozenset("""sg_grannskap sg_hus_lista sg_oversikt sg_hus_skarmar sg_utkast__forslag sg_monster_dolda sg_redtips sg_bildlage sg_skyltar
    sg_aterstallning sg_version sg_ladda_om sg_zigbee_natt sg_scenljus sg_finds_shown sg_screen_measure fam_screens fam_adjusted_light sg_quiet_sensors sg_unika""".split())
STATES = ("loaded", "setup_error", "migration_error", "setup_retry", "not_loaded", "failed_unload", "setup_in_progress", "unload_in_progress")
REASONS = ("storage_unreadable", "storage_damaged", "storage_unseen", "folder_unwritable")
LEVELS = ("WARNING", "ERROR", "CRITICAL")
_LANGUAGE = re.compile(r"[a-z]{2,3}(-([A-Z]{2}|[A-Z][a-z]{3}|[0-9]{3}))?")


class Errors(logging.Handler):
    """The latest warnings and errors that Windowlit's own code wrote or was part of. Kept: when, where in the code, the kind of error and the
    message as it stands in the code, with its {places} still empty. What was put in those places can be a name or a path, and is not kept."""

    def __init__(self):
        super().__init__(logging.WARNING)
        self.rows = deque(maxlen=MAX_ERRORS)

    def emit(self, record):
        try:
            row = self._row(record)
        except Exception:   # an error about an error helps nobody
            return
        if row is None:
            return
        for earlier in list(self.rows):
            if all(earlier[k] == row[k] for k in ("file", "line", "message", "errors")):
                row["times"] += earlier["times"]
                self.rows.remove(earlier)
        self.rows.append(row)

    @staticmethod
    def _row(record):
        found = [e for e in (record.args if isinstance(record.args, tuple) else ()) if isinstance(e, BaseException)]
        error = record.exc_info[1] if isinstance(record.exc_info, tuple) else None
        if error is not None:
            found.append(error)
        own = record.name == __package__ or record.name.startswith(__package__ + ".")
        file, line = (_own_file(record.pathname), record.lineno) if own else (None, None)
        if error is not None:
            for frame, number in traceback.walk_tb(error.__traceback__):   # the last one of ours is where it happened
                name = _own_file(frame.f_code.co_filename)
                if name:
                    file, line = name, number
        if file is None:
            return None
        return {"time": datetime.fromtimestamp(record.created, timezone.utc).isoformat(timespec="seconds"), "times": 1,
                "level": record.levelname if record.levelname in LEVELS else "other", "file": file, "line": line,
                "message": record.msg if own and isinstance(record.msg, str) else None,   # only words from the code: prov_diagnostics.py checks that
                "errors": [_kind(e) for e in found]}


def _own_file(path):
    p = Path(path)
    return p.name if p.parent == HERE and p.suffix == ".py" else None


def _kind(error):
    number = error.errno if isinstance(error, OSError) and isinstance(error.errno, int) else None
    return type(error).__name__ + (f" {number}" if number is not None else "")


def watch(running):
    """Start to remember errors. What was found stays when the integration is reloaded. Gives back what stops it."""
    errors = running.setdefault("errors", Errors())
    root = logging.getLogger()   # Home Assistant itself writes down what our code did not catch
    root.addHandler(errors)
    return lambda: root.removeHandler(errors)


def _count(value):
    return len(value) if isinstance(value, (dict, list)) else 0


def _first(value, *names):
    """The first of these fields that is there: a drawing has other names in it depending on the version that saved it."""
    return next((value[n] for n in names if n in value), None) if isinstance(value, dict) else None


def _whole(value):
    return int(value) if isinstance(value, (int, float)) and not isinstance(value, bool) and 0 <= value <= 100 else None


def _floors(plan):
    bodies = _first(plan, "bodies", "bodyList", "kroppar")
    found = [_whole(_first(b, "floors", "storeys", "vaningar")) for b in bodies] if isinstance(bodies, list) else []
    return max([n for n in (*found, _whole(_first(plan, "floors", "storeys", "vaningar"))) if n is not None], default=None)


def _home(number, read, sizes):
    """What is in one house, in numbers. read: the value of a key in that house."""
    plan = read("sg_planritning")
    return {"house": number, "drawn": bool(_first(plan, "use", "anvand")), "floors": _floors(plan), "rooms": _count(_first(plan, "rooms", "room", "rum")),
            "lights": _count(read("sg_lampor_pos")) + _count(read("sg_utelampor_pos")),
            "things": _count(read("sg_foremal")) + _count(_first(plan, "items")), "keys": sizes}


def stored(data, deleted):
    """The houses and the keys. An id of a house is made from its name, so a house is a number: 1 is the main one, then as in the list."""
    listed = data.get("sg_hus_lista")
    ids = [h["id"] for h in listed if isinstance(h, dict) and isinstance(h.get("id"), str)] if isinstance(listed, list) else []
    houses = [""] + [i for n, i in enumerate(ids) if i and i not in ids[:n]]
    keys, sizes, other = {}, {h: {} for h in houses}, {"keys": 0, "bytes": 0}
    for name, value in data.items():
        base, _, house = name.partition("__")
        size = _size(value)
        if name in HOME_KEYS:
            keys[name] = size
        elif base in HOUSE_KEYS and house in sizes and (house or name == base):
            sizes[house][base] = size
        else:
            other["keys"] += 1
            other["bytes"] += size
    return {"houses": [_home(n, lambda key, h=h: data.get(f"{key}__{h}" if h else key), sizes[h]) for n, h in enumerate(houses, 1)],
            "shared_keys": keys, "other": other, "deleted_keys": len(deleted)}


def _files(folder):
    """The data area: files whose names Windowlit itself decides, with their size. Pictures are counted."""
    folder, out, house = Path(folder), {}, None
    for name in FILES:
        try:
            out[name] = (folder / name).stat().st_size
        except OSError:
            continue
    for name in ("house.json", "hus.json"):
        if name in out:
            try:
                model = json.loads((folder / name).read_text("utf8"))
                house = {"readable": True, "rooms": _count(_first(model, "rooms", "room", "rum")), "lights": _count(_first(model, "lights", "lamps", "lampor"))}
            except (OSError, ValueError):
                house = {"readable": False}
            break
    try:
        pictures = sum(p.is_file() for p in (folder / IMAGE_DIR).iterdir())
    except OSError:
        pictures = 0
    return {"files": out, "house_file": house, "pictures": pictures, "languages": sorted(languages(folder))}


def _version():
    try:
        version = json.loads((HERE / "manifest.json").read_text("utf8"))["version"]
    except (OSError, ValueError, KeyError):
        return None
    return version if re.fullmatch(r"[0-9]+(\.[0-9]+){1,3}([a-z-]{0,6}[0-9]*)?", str(version)) else None


def _choices(options):
    """What is chosen in the settings: the choices Windowlit offers, and for what can be written freely only whether something is written."""
    now = clean(options)
    return {"home": now["home"], "profile": now["profile"], "language": now["language"], "own_model_address": bool(now["model_url"]),
            "mqtt_address": bool(now["mqtt_url"]), "linked": sorted(now["links"])}


async def async_get_config_entry_diagnostics(hass, entry):
    """Called by Home Assistant, for an administrator. Also works when Windowlit did not start: that is when the file is needed the most."""
    running = hass.data.get(DOMAIN) or {}
    state, reason = getattr(entry.state, "value", None), getattr(entry, "error_reason_translation_key", None)
    storage, errors = running.get("lager"), running.get("errors")
    language = str(hass.config.language)
    kept = storage.export_all() if storage else {"keys": {}, "deleted": []}
    return {
        "version": await hass.async_add_executor_job(_version),
        "running": bool(running.get("active")),
        "state": state if state in STATES else None,
        "reason": reason if reason in REASONS else None,
        "home_assistant_language": language if _LANGUAGE.fullmatch(language) else None,
        "settings": _choices(entry.options),
        "storage": await hass.async_add_executor_job(stored, kept["keys"], kept["deleted"]),
        "data_area": await hass.async_add_executor_job(_files, hass.config.path("windowlit", "data")),
        "errors": list(errors.rows) if errors else [],
    }
