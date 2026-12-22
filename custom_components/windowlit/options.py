import re

HOMES = ("automatic", "flat-2-rooms", "flat-two-levels", "villa-1-storey", "mqtt")
PROFILES = ("automatic", "all", "child", "babysitter")


def broker_url(value):
    value = str(value or "").strip()
    return value if re.fullmatch(r"wss://[a-zA-Z0-9.-]+(?::[0-9]{1,5})?(?:/[a-zA-Z0-9_./-]*)?", value) else ""


LANGUAGES = ("auto", "sv", "en")
_MODEL = re.compile(r"^(/|https?://)[^\s]+$")
_ENTITY = re.compile(r"^([a-z_]+)\.[a-z0-9_]+$")

LINKS = {"sun": ("sun",), "snow": ("binary_sensor", "input_boolean"), "weather": ("weather",), "bus": ("sensor",), "bus_against": ("sensor",),
    "lock": ("lock",),
    "car": ("device_tracker",),
    "garage": ("cover",),
    "energy": ("sensor",),
    "camera": ("camera",),
    "robot": ("vacuum",),
    "mower": ("lawn_mower",),
}


def clean(raw: dict | None) -> dict:
    raw = raw or {}
    language = raw.get("language") if raw.get("language") in LANGUAGES else "auto"
    return {"home": raw.get("home") if raw.get("home") in HOMES else "automatic",
            "profile": raw.get("profile") if raw.get("profile") in PROFILES else "automatic",
            "mqtt_url": broker_url(raw.get("mqtt_url")),
            "language": language, "model_url": str(raw.get("model_url") or "").strip(), "links": clean_links(raw.get("links"))}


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
