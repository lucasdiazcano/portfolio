"""Verify actual crawler-visible HTML and image responses from local or deployed build."""
import concurrent.futures
import hashlib
import json
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.request import Request, urlopen

BASE = sys.argv[1].rstrip("/") if len(sys.argv) > 1 else "http://127.0.0.1:3191"
SITE = "https://www.lucasdiazcano.com"
ROUTES = {
    "": "home",
    "/projects": "projects",
    "/profile": "profile",
    "/projects/documentary-engine": "documentary",
    "/projects/wiel": "wiel",
    "/projects/matter-engine": "matter",
    "/projects/spatial-asset-engine": "spatial",
}

class Head(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.in_head = False
        self.meta = {}
        self.links = {}
    def handle_starttag(self, tag, attrs):
        d = dict(attrs)
        if tag == "head":
            self.in_head = True
        if not self.in_head:
            return
        if tag == "meta" and ("property" in d or "name" in d):
            key = d.get("property") or d.get("name")
            self.meta.setdefault(key, []).append(d.get("content"))
        if tag == "link" and d.get("rel") in ("canonical", "alternate"):
            self.links.setdefault((d["rel"], d.get("hreflang")), []).append(d.get("href"))
    def handle_endtag(self, tag):
        if tag == "head":
            self.in_head = False

def fetch(path, ua):
    with urlopen(Request(BASE + path, headers={"User-Agent": ua}), timeout=30) as response:
        assert response.status == 200, path
        return response.read(), response.headers.get_content_type()

def audit(case):
    suffix, key, lang = case
    path = "/" + lang + suffix
    html, kind = fetch(path, "Twitterbot/1.0")
    assert kind == "text/html", path
    h = Head()
    h.feed(html.decode())
    canonical = SITE + path
    image = SITE + "/social/" + key + ".jpg"
    assert h.links["canonical", None] == [canonical], path
    for loc, target in (("es", "es"), ("en", "en"), ("x-default", "en")):
        assert h.links["alternate", loc] == [SITE + "/" + target + suffix], path
    for key, expected in {
        "og:url": canonical, "og:locale": "es_AR" if lang == "es" else "en_US",
        "og:image": image, "og:image:width": "1200", "og:image:height": "630",
        "twitter:card": "summary_large_image", "twitter:image": image,
    }.items():
        assert h.meta.get(key) == [expected], (path, key, h.meta.get(key))
    assert h.meta.get("og:image:alt") and h.meta.get("description"), path
    return {"route": path, "title": h.meta["og:title"][0], "description": h.meta["description"][0], "alt": h.meta["og:image:alt"][0], "image": image}

def audit_image(key):
    url = "/social/" + key + ".jpg"
    actual, kind = fetch(url, "Twitterbot/1.0")
    assert kind == "image/jpeg", (url, kind)
    path = Path(__file__).resolve().parent.parent / "public" / "social" / (key + ".jpg")
    assert actual == path.read_bytes(), url
    return {"image": url, "bytes": len(actual), "sha256": hashlib.sha256(actual).hexdigest()}

with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
    rows = list(pool.map(audit, [(suffix, key, lang) for suffix, key in ROUTES.items() for lang in ("es", "en")]))
    images = list(pool.map(audit_image, ROUTES.values()))
for i in range(0, len(rows), 2):
    assert rows[i]["description"] != rows[i+1]["description"]
    assert rows[i]["alt"] != rows[i+1]["alt"]
print(json.dumps({"routes": rows, "images": images}, ensure_ascii=False, indent=2))
