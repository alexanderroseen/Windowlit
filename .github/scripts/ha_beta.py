"""Windowlit against Home Assistant's beta, and against the version everybody has, so that it is seen what the beta changes.

  python ha_beta.py plan [version]                 which versions, as step outputs. Nothing when there is no beta
  python ha_beta.py run <result.json>              the tests in the Home Assistant that this Python has installed
  python ha_beta.py compare <stable.json> <beta.json>   what broke. Ends with 1 when something did

The tests start Home Assistant's own code in a throwaway home (the folder ha beside this file). What the cards ask of Home Assistant's
web pages and commands is compared by name: a name that is gone is told. No browser is started, so how it looks is not tested."""
import concurrent.futures
import hashlib
import io
import json
import os
import re
import subprocess
import sys
import time
import urllib.request
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
TESTS = HERE / "ha"
SOURCE = HERE.parents[1] / "custom_components/windowlit"
PARTS = {   # what is tested, in words for the report, and how
    "Install, reload, turn off, remove and add again": ("prov_borttagning.py", "life"),
    "A start that fails leaves the home as it was": ("prov_borttagning.py", "errors"),
    "Who may read, save and upload": ("prov_borttagning.py", "roles"),
    "Locks, gates, alarm, heating and lamps": ("prov_roles.py",),
    "A new home without data": ("prov_upgrade.py", "new"),
}
LIMIT = 600   # seconds for one part
PYPI = "https://pypi.org/pypi/"


def fetch(address):
    with urllib.request.urlopen(address, timeout=60) as r:
        return r.read()


def order(version):
    m = re.fullmatch(r"(\d+)\.(\d+)\.(\d+)(?:b(\d+))?", version)
    return m and tuple(int(x) if x else 10**6 for x in m.groups())   # 2027.1.0 comes after every 2027.1.0b1


def choose(releases, wanted=""):
    """(the newest stable version, the version to test or None), each with the Python it needs."""
    there = {v: files for v, files in releases.items() if order(v) and any(not f["yanked"] for f in files)}
    newest = sorted(there, key=order)
    stable = [v for v in newest if "b" not in v][-1]
    if wanted and wanted not in there:
        raise SystemExit(f"::error::There is no Home Assistant {wanted}")
    beta = wanted or newest[-1]
    if beta == stable or not wanted and "b" not in beta:
        beta = None

    def python(version):
        return "~" + re.search(r">=\s*(\d+\.\d+(?:\.\d+)?)", there[version][0]["requires_python"])[1]   # ~3.14.2: the newest 3.14, and not an older one than that
    return (stable, python(stable)), beta and (beta, python(beta))


def plan(wanted=""):
    stable, beta = choose(json.loads(fetch(PYPI + "homeassistant/json"))["releases"], wanted)
    if not beta:
        print(f"::notice::Home Assistant has no beta now: {stable[0]} is the newest version. Nothing to test", file=sys.stderr)
        return
    for name, (version, python) in (("stable", stable), ("beta", beta)):
        print(f"{name}={version}\n{name}_python={python}")


def asked_for(source):
    """What the cards ask of Home Assistant by name: elements of its pages, functions of the hass object, commands and events."""
    code = "\n".join(p.read_text("utf8", "replace") for p in sorted((source / "www").rglob("*.js")) if not p.name.endswith(".min.js"))
    names = {
        "element": re.findall(r"""(?:customElements\.(?:get|whenDefined)\(|createElement\()["']((?:ha|hui|home|state|more)-[a-z-]+)["']|<((?:ha|hui|state)-[a-z-]+)""", code),
        "function": re.findall(r"\bh(?:ass)?\.(call[A-Z]\w+|format[A-Z]\w+|fetchWithAuth|hassUrl|localize)\b", code),
        "command": re.findall(r"""\btype: ?["']([a-z_]+(?:/[a-z_]+)+)["']""", code),
        "event": re.findall(r"""["'](hass-[a-z-]+|location-changed)["']""", code) + re.findall(r"\b(loadCardHelpers|customCards)\b", code),
    }
    flat = {kind: {x if isinstance(x, str) else next(filter(None, x)) for x in found} for kind, found in names.items()}
    flat["command"] = {c for c in flat["command"] if not c.startswith(("windowlit/", "text/", "image/", "application/", "video/", "audio/"))}
    return flat


def web_pages(core):
    """The code of Home Assistant's own pages, in the version this Home Assistant asks for."""
    needs = json.loads((core / "components/frontend/manifest.json").read_text("utf8"))["requirements"]
    name, version = next(r for r in needs if r.startswith("home-assistant-frontend==")).split("==")
    file = next(f for f in json.loads(fetch(f"{PYPI}{name}/{version}/json"))["urls"] if f["packagetype"] == "bdist_wheel")
    data = fetch(file["url"])
    if hashlib.sha256(data).hexdigest() != file["digests"]["sha256"]:
        raise ValueError("The download of Home Assistant's pages is damaged")
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        return "\n".join(z.read(n).decode("utf8", "replace") for n in z.namelist() if "/frontend_latest/" in n and n.endswith(".js"))


def names(core, source=SOURCE):
    """{kind: {name: is it there}}"""
    asked, pages = asked_for(source), web_pages(core)
    parts = {c.split("/")[0] for c in asked["command"]} | {"auth", "config", "http", "websocket_api"}   # history/… is a command of the part history
    commands = "\n".join(p.read_text("utf8", "replace") for part in sorted(parts) for p in (core / "components" / part).rglob("*.py"))
    quoted = set(re.findall(r"""["'`]([a-z][a-z-]*)["'`]""", pages))
    answered = set(re.findall(r"""["']([a-z_]+(?:/[a-z_]+)+)["']""", commands))
    words = set(re.findall(r"\b(?:call|format|fetch|hass|local|load|custom)\w+", pages))
    if not all(asked.values()) or not pages:
        raise ValueError("Nothing was found to compare")

    def there(kind, n):
        if kind == "command":   # lovelace/dashboards/list: a list that Home Assistant names lovelace/dashboards, and adds the rest to
            return n in answered or n.endswith(("/list", "/create", "/update", "/delete")) and n.rsplit("/", 1)[0] in answered
        return n in (quoted if "-" in n else words)
    return {kind: {n: there(kind, n) for n in sorted(found)} for kind, found in asked.items()}


def reason(lines, code):
    """What went wrong, in a line: the error that began it, the last one, and the line of the test it stopped at."""
    logged = [i for i, x in enumerate(lines) if re.match(r"[A-Z]+ [\w.]+: ", x)]   # an error in the log may be one that the test asks for
    lines = lines[logged[-1] + 1:] if logged and logged[-1] + 1 < len(lines) else lines
    errors = [x for x in lines if re.match(r"[\w.]+(Error|Exception|Handler|Interrupt)\b", x)]
    at = [x.strip() for x in lines if x.startswith("    ") and not re.fullmatch(r"[\s~^]+", x)]
    found = list(dict.fromkeys([*errors[:1], *errors[-1:], *at[-1:]])) if errors else lines[-1:]
    return " · ".join(x[:300] for x in found) or f"ended with {code}"


def one(part, core):
    file, *more = PARTS[part]
    start = time.monotonic()
    try:
        r = subprocess.run([sys.executable, "-X", "utf8", str(TESTS / file), str(core.parent), *more, "--source", str(SOURCE)],
                           stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding="utf8", errors="replace", timeout=LIMIT)
        code, said = r.returncode, r.stdout
    except subprocess.TimeoutExpired as e:
        code, said = 1, (e.stdout or b"").decode("utf8", "replace") + f"\nNot done after {LIMIT} seconds"
    lines = [x for x in said.splitlines() if x.strip()]
    print(f"::group::{part}: {'passed' if code == 0 else 'FAILED'} in {time.monotonic() - start:.0f} s\n{said}\n::endgroup::", flush=True)
    soon = sorted({x.strip()[:400] for x in lines if "windowlit" in x and re.search(r"will stop working|deprecated", x)})
    return {"passed": code == 0, "said": "" if code == 0 else reason(lines, code), "soon": soon}


def run(result):
    import homeassistant
    from homeassistant.const import __version__
    core = Path(homeassistant.__file__).parent
    print("Home Assistant", __version__, "Python", sys.version.split()[0])
    with concurrent.futures.ThreadPoolExecutor(3) as pool:   # three small homes at a time
        found = dict(zip(PARTS, pool.map(lambda part: one(part, core), PARTS)))
    try:
        there = names(core)
    except Exception as e:   # a changed package is told in the report, and does not hide the tests
        there = {"error": f"{type(e).__name__}: {e}"[:400]}
    Path(result).write_text(json.dumps({"version": __version__, "parts": found, "names": there}, indent=1), "utf8")


def compare(stable, beta):
    """(lines of the report, what broke)"""
    if not beta:
        return ["Home Assistant's beta could not be installed or started, so nothing was tested. See the step before."], ["Nothing was tested"]
    new = beta["version"]
    old = f"Home Assistant {stable['version']}" if stable else "the stable version (which could not be tested)"
    out, broke = [f"## Windowlit in Home Assistant {new}", "", f"Compared with {old}.", "", f"| Test | {stable['version'] if stable else 'stable'} | {new} |", "|---|---|---|"], []
    word = {True: "passed", False: "**failed**", None: "not tested"}
    for part, now in beta["parts"].items():
        before = stable["parts"].get(part, {}).get("passed") if stable else None
        out.append(f"| {part} | {word[before]} | {word[now['passed']]} |")
        if not now["passed"]:
            also = "fails in the stable version too, so it is not the beta" if before is False else "worked in the stable version" if before else "the stable version was not tested"
            broke.append(f"{part} ({also}): {now['said']}")
    if "error" in beta["names"]:
        broke.append("The names could not be compared: " + beta["names"]["error"])
    elif not stable or "error" in stable["names"]:
        broke.append("The names could not be compared: those of the stable version are missing")
    else:
        count, unknown = 0, []
        for kind, found in beta["names"].items():
            known = [n for n, there in stable["names"][kind].items() if there]
            count += len(known)
            unknown += [f"`{n}`" for n in found if n not in known and not found[n]]
            broke += [f"The {kind} `{n}` that Windowlit asks Home Assistant for is gone" for n in known if not found.get(n)]
        out += ["", f"{count} names that Windowlit asks Home Assistant for were looked up."
                + (f" Not found in either version, so nothing is known about them: {', '.join(unknown)}." if unknown else "")]
    soon = sorted({x for part in beta["parts"].values() for x in part["soon"]})
    out += ["", "### What broke", ""] + [f"- {x}" for x in broke] if broke else ["", "Nothing broke."]
    if soon:
        out += ["", "### Works now, but Home Assistant says it will stop", ""] + [f"- {x}" for x in soon]
    out += ["", "No browser was started: how the cards look is not tested here."]
    return out, broke


def main(action, *args):
    if action == "plan":
        plan(*args)
    elif action == "run":
        run(*args)
    elif action == "compare":
        read = [json.loads(Path(f).read_text("utf8")) if Path(f).is_file() else None for f in args]
        out, broke = compare(*read)
        print("\n".join(out))
        if os.environ.get("GITHUB_STEP_SUMMARY"):
            with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf8") as f:
                f.write("\n".join(out) + "\n")
        for x in broke:
            print("::error title=Home Assistant beta::" + x.replace("%", "%25").replace("\n", " "))
        return int(bool(broke))
    else:
        raise SystemExit(__doc__)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf8")
    sys.exit(main(*sys.argv[1:] or ["help"]))
