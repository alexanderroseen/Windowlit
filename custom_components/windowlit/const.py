DOMAIN = "windowlit"
STORAGE_VERSION = 1
STORAGE_KEY = DOMAIN
URL_VER = "/windowlit_v"
URL_BAS = "/windowlit_static"
KORT = {"loader": "windowlit/fn/loader.js"}   # loaded on every page; it fetches a card's code when a page asks for the card


SKRIV_REGLER = (
    ("fam_", "alla"),
    ("sg_vila_", "alla"),
)
MAX_VARDE_BYTE = 512 * 1024
MAX_NYCKEL = 64

MAX_OPPNA_NYCKLAR = 200
MAX_OPPNA_BYTE = 4 * 1024 * 1024
