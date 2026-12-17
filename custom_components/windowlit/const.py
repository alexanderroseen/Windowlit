"""Konstanter. Produktnamn Windowlit (HX-5b-2, 2026-12-12)."""
DOMAIN = "windowlit"
STORAGE_VERSION = 1
STORAGE_KEY = DOMAIN
URL_BAS = "/windowlit_static"         # servar mappen www/ (kortets filer)
KORT = {                            # kortnamn -> fil under URL_BAS (snabbkortet och justera-kortet är egna resurser utan three.js)
    "windowlit-card": "windowlit/sg-hus-3d.js",
    "windowlit-quick-card": "windowlit/fn/snabbkort.js",
    "windowlit-adjust-card": "windowlit/fn/justerakort.js",
    "windowlit-plant-map": "windowlit/vaxter/windowlit-plant-map.js",
}
# Nyckelprefix -> vem som får skriva. "alla" = alla inloggade, annars bara admin.
# Läsa får alla inloggade. Okänd nyckel skrivs bara av admin (säkert som standard).
SKRIV_REGLER = (
    ("fam_", "alla"),      # familjens egna val (favoriter, vy, tema)
    ("sg_vila_", "alla"),  # skärmsläckarens val per platta
)
MAX_VARDE_BYTE = 512 * 1024
MAX_NYCKEL = 64
# Tak för nycklar som alla inloggade får skriva (beta-steg 6: en vanlig användare ska inte kunna fylla disken).
MAX_OPPNA_NYCKLAR = 200
MAX_OPPNA_BYTE = 4 * 1024 * 1024
