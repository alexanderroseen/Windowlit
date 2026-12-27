import re

HOMES = ("automatic", "flat-2-rooms", "flat-two-levels", "villa-1-storey", "show-home", "mqtt")
PROFILES = ("automatic", "all", "child", "babysitter")


def broker_url(value):
    value = str(value or "").strip()
    return value if re.fullmatch(r"wss://[a-zA-Z0-9.-]+(?::[0-9]{1,5})?(?:/[a-zA-Z0-9_./-]*)?", value) else ""


_LANGUAGE = re.compile(r"auto|[a-z]{2,3}")
OWN_NAMES = {"cs": "Čeština", "da": "Dansk", "de": "Deutsch", "en": "English", "es": "Español", "et": "Eesti", "fi": "Suomi", "fr": "Français", "hu": "Magyar",
             "it": "Italiano", "nb": "Norsk bokmål", "nl": "Nederlands", "nn": "Norsk nynorsk", "pl": "Polski", "pt": "Português", "sv": "Svenska", "uk": "Українська"}


def language_choices(codes) -> list:
    """What to choose between in the settings, each language in its own words. codes: the ones there is a file for (data_area.languages)."""
    named = sorted((OWN_NAMES.get(c, c), c) for c in {"en", *codes})
    return [{"value": "auto", "label": "Automatic"}, *({"value": c, "label": name} for name, c in named)]


_MODEL = re.compile(r"^(/|https?://)[^\s]+$")
_ENTITY = re.compile(r"^([a-z_]+)\.[a-z0-9_]+$")

LINKS = {"sun": ("sun",), "snow": ("binary_sensor", "input_boolean", "sensor"), "weather": ("weather",), "bus": ("sensor",), "bus_against": ("sensor",),
    "lock": ("lock",),
    "car": ("device_tracker",),
    "garage": ("cover",),
    "energy": ("sensor",),
    "camera": ("camera",),
    "robot": ("vacuum",),
    "mower": ("lawn_mower",),
}


_OPENINGS = ("door", "window", "garage_door", "opening")


def found(entities) -> dict:
    """What the first start can say about a home. `entities` = (entity_id, state, device_class) of the ones people see. Counts, never guesses."""
    out = dict.fromkeys(("lights", "thermometers", "openings", "locks", "cameras", "silent"), 0)
    for entity_id, state, device_class in entities:
        domain = entity_id.split(".")[0]
        kind = {"light": "lights", "lock": "locks", "camera": "cameras"}.get(domain)
        if domain == "sensor" and device_class == "temperature":
            kind = "thermometers"
        elif (domain == "binary_sensor" and device_class in _OPENINGS) or (domain == "cover" and device_class in ("garage", "door", "gate")):
            kind = "openings"
        if kind:
            out[kind] += 1
            out["silent"] += state in ("unavailable", "unknown")
    return out


def clean(raw: dict | None) -> dict:
    raw = raw or {}
    language = raw.get("language") if _LANGUAGE.fullmatch(str(raw.get("language") or "")) else "auto"
    return {"home": raw.get("home") if raw.get("home") in HOMES else "automatic",
            "profile": raw.get("profile") if raw.get("profile") in PROFILES else "automatic",
            "mqtt_url": broker_url(raw.get("mqtt_url")),
            "language": language, "model_url": str(raw.get("model_url") or "").strip(), "links": clean_links(raw.get("links")),
            **({"save_changes": True} if raw.get("save_changes") is True else {})}   # only when it is chosen: a home without it has the same answer as before


def clean_links(raw) -> dict:
    out = {}
    for slot, domains in LINKS.items():
        v = str((raw or {}).get(slot) or "").strip()
        m = _ENTITY.match(v)
        if m and m.group(1) in domains:
            out[slot] = v
    return out


def model_url_error(value: str) -> str | None:
    v = (value or "").strip()
    if not v:
        return None
    if len(v) > 300 or not _MODEL.match(v) or not v.split("?")[0].split("#")[0].lower().endswith(".json"):
        return "invalid_model_url"
    return None
