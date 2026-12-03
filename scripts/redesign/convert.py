#!/usr/bin/env python3
"""Convert the static redesign pages (redesign-src/*.html) into per-route content files
used by app/[lang]/(main)/[...slug]/page.tsx.

For every page and language it writes content/pages/<lang>/<route with / as __>.json:
  route, title, description, ogImage, page (nav id), html (inner <main>), scripts, inline, jsonld

Titles, descriptions, share images and structured data come from the crawled live page
(.crawl/pages) when it exists, so SEO metadata carries over unchanged. French files reuse the
English body until the translation step replaces `html` (and title/description when the live
site had no French version).
"""
import glob
import html as htmlmod
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, "redesign-src")
CRAWL = os.path.join(ROOT, ".crawl", "pages")
OUT = os.path.join(ROOT, "content", "pages")

GLOBAL_SCRIPTS = {"js/site.js", "js/reveal.js"}  # loaded by the layout on every page



def own_og(url):
    """A page's own share image from the live site, unless it is one of the old generic banners or an SVG
    (social networks do not show SVG previews); those fall back to the new share card."""
    if not url or url.endswith(".svg") or "/assets/banner-" in url:
        return None
    return url

def route_of(fname):
    stem = os.path.basename(fname)[:-5]
    return "" if stem == "index" else stem.replace("--", "/")


def file_key(route):
    return route.replace("/", "__") or "index"


def localize(fragment, lang):
    """Turn static-site links and asset paths into app paths for one language."""

    def fix_href(m):
        attr, quote, url = m.group(1), m.group(2), m.group(3)
        if re.match(r"^(https?:|mailto:|tel:|#|/|data:|javascript:)", url):
            return m.group(0)
        path, _, frag = url.partition("#")
        path, _, query = path.partition("?")
        if path.endswith(".html"):
            r = route_of(path)
            new = f"/{lang}" + (f"/{r}" if r else "")
            if query:
                new += "?" + query
            if frag:
                new += "#" + frag
            return f"{attr}={quote}{new}{quote}"
        if path.startswith(("assets/", "css/", "js/")):
            base = "/" + path if path.startswith("assets/") else "/r/" + path
            return f"{attr}={quote}{base}{('?' + query) if query else ''}{('#' + frag) if frag else ''}{quote}"
        return m.group(0)

    fragment = re.sub(r'\b(href|src|poster|data-src|action)=(["\'])([^"\']*)\2', fix_href, fragment)
    fragment = re.sub(r'(/r/(?:js|css)/[^"\'?]+)\?v=[0-9]+', r"\1?v=__ASSET_V__", fragment)
    fragment = re.sub(r'(url\(\s*["\']?)assets/', r"\1/assets/", fragment)
    fragment = re.sub(r'(srcset=["\'][^"\']*)', lambda m: re.sub(r'(^|[\s,])assets/', r'\1/assets/', m.group(1)), fragment)
    # spam honeypot on the quote form (checked by /api/contact)
    fragment = fragment.replace(
        '<form class="qf" data-quote-form novalidate>',
        '<form class="qf" data-quote-form novalidate><input type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px">',
    )
    return fragment


def parse_redesign(path):
    s = open(path, encoding="utf-8").read()
    title = htmlmod.unescape(re.search(r"<title>(.*?)</title>", s, re.S).group(1).strip())
    m = re.search(r'<meta name="description" content="([^"]*)"', s)
    desc = htmlmod.unescape(m.group(1)) if m else ""
    m = re.search(r'<body[^>]*data-page="([^"]*)"', s)
    page = m.group(1) if m else "business"
    a = s.find("<main")
    a = s.find(">", a) + 1
    b = s.rfind("</main>")
    main = s[a:b].strip()
    tail = s[b:]
    scripts = []
    for m in re.finditer(r'<script([^>]*)src="([^"]+)"[^>]*>\s*</script>', tail):
        src = m.group(2).split("?")[0]
        if src in GLOBAL_SCRIPTS:
            continue
        scripts.append({"src": "/r/" + src, "module": 'type="module"' in m.group(1)})
    inline = [x.strip() for x in re.findall(r"<script>(.*?)</script>", tail, re.S) if x.strip()]
    # inline scripts placed inside <main> stay in the html; scripts after </main> are collected
    return dict(title=title, description=desc, page=page, html=main, scripts=scripts, inline=inline)


def parse_live(lang, route):
    f = os.path.join(CRAWL, f"{lang}{'__' + route.replace('/', '__') if route else ''}.html")
    if not os.path.exists(f):
        return None
    s = open(f, encoding="utf-8").read()
    t = re.search(r"<title>(.*?)</title>", s, re.S)
    d = re.search(r'<meta name="description" content="([^"]*)"', s)
    og = re.search(r'<meta property="og:image" content="([^"]*)"', s)
    blocks = []
    for b in re.findall(r'<script type="application/ld\+json"[^>]*>(.*?)</script>', s, re.S):
        try:
            data = json.loads(b)
        except Exception:
            continue
        if isinstance(data, dict) and "@graph" in data and any(
            isinstance(g, dict) and g.get("@type") == "WebSite" for g in data["@graph"]
        ):
            continue  # site-wide graph, emitted by the layout
        blocks.append(data)
    # the first BreadcrumbList is generated by the (main) layout; keep any extra ones
    for i, b in enumerate(blocks):
        if isinstance(b, dict) and b.get("@type") == "BreadcrumbList":
            blocks.pop(i)
            break
    og_url = og.group(1).replace("https://www.ezpz.coffee", "") if og else None
    return dict(
        title=htmlmod.unescape(t.group(1).strip()) if t else None,
        description=htmlmod.unescape(d.group(1)) if d else None,
        ogImage=og_url,
        jsonld=blocks,
    )


def main():
    os.makedirs(os.path.join(OUT, "en"), exist_ok=True)
    os.makedirs(os.path.join(OUT, "fr"), exist_ok=True)
    count = 0
    only = set(sys.argv[1:])  # optional: convert just these source files (e.g. matcha.html)
    for path in sorted(glob.glob(os.path.join(SRC, "*.html"))):
        if only and os.path.basename(path) not in only:
            continue
        if os.path.basename(path) == "404.html":
            continue
        route = route_of(path)
        rd = parse_redesign(path)
        live_en = parse_live("en", route)
        live_fr = parse_live("fr", route)
        for lang in ("en", "fr"):
            live = live_en if lang == "en" else live_fr
            title = rd["title"]
            desc = rd["description"]
            og = f"/assets/og/ezpz-share-{lang}.jpg"
            jsonld = []
            translated_meta = False
            if live_en:
                title = live_en["title"] or title
                desc = live_en["description"] or desc
                og = own_og(live_en["ogImage"]) or og
                jsonld = live_en["jsonld"]
            if lang == "fr" and live_fr and live_fr["title"] and live_en and live_fr["title"] != live_en["title"]:
                title = live_fr["title"]
                desc = live_fr["description"] or desc
                og = own_og(live_fr["ogImage"]) or og
                jsonld = live_fr["jsonld"]
                translated_meta = True
            doc = dict(
                route=route,
                lang=lang,
                title=title,
                description=desc,
                ogImage=og,
                page=rd["page"],
                html=localize(rd["html"], lang),
                scripts=rd["scripts"],
                inline=[localize(x, lang) for x in rd["inline"]],
                jsonld=jsonld,
                translated=(lang == "en"),
                translatedMeta=(lang == "en") or translated_meta,
                live=bool(live_en),
            )
            target = os.path.join(OUT, lang, file_key(route) + ".json")
            if lang == "fr" and os.path.exists(target):
                try:
                    prev = json.load(open(target, encoding="utf-8"))
                except Exception:
                    prev = {}
                if prev.get("translated"):
                    continue  # keep finished translations; delete the file to regenerate
            with open(target, "w", encoding="utf-8") as fh:
                json.dump(doc, fh, ensure_ascii=False)
            count += 1
    print(f"wrote {count} content files")


if __name__ == "__main__":
    sys.exit(main())
