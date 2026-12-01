#!/usr/bin/env python3
"""Rebuild live-only blog posts (not in the static redesign) in the redesign blog layout,
from the crawled live page. Writes redesign-src/blog--<slug>.html (English source).

  python3 scripts/redesign/legacy_blog.py <lang> <slug> <cover-code> <cover-label>
"""
import html as H
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PLUS = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>'


def clean(fragment):
    fragment = re.sub(r"<!--.*?-->", "", fragment, flags=re.S)
    fragment = re.sub(r'\s(class|style|id|data-[a-z-]+|target|rel)="[^"]*"', "", fragment)
    fragment = re.sub(r'href="/(en|fr)(/[^"]*)?"', lambda m: f'href="{static_href(m.group(2) or "")}"', fragment)
    fragment = re.sub(r"<(/?)(div|span|article|section)\b[^>]*>", "", fragment)
    return re.sub(r"\s+", " ", fragment).strip()


def static_href(path):
    p = path.strip("/")
    return "index.html" if not p else p.replace("/", "--") + ".html"


def build(lang, slug, code, label):
    src = open(os.path.join(ROOT, ".crawl", "pages", f"{lang}__blog__{slug}.html"), encoding="utf-8").read()
    title = H.unescape(re.search(r"<title>(.*?)</title>", src, re.S).group(1))
    desc = H.unescape(re.search(r'<meta name="description" content="([^"]*)"', src).group(1))
    a = src.find("<h1")
    h1 = clean(re.search(r"<h1[^>]*>(.*?)</h1>", src[a:], re.S).group(1))
    sub = re.search(r"</h1>\s*<p[^>]*>(.*?)</p>", src[a:], re.S)
    sub = clean(sub.group(1)) if sub else ""
    mins = re.search(r"(\d+)\s*(min read|min de lecture)", src[a:a + 4000])
    art_start = src.find("<article", a)
    end_markers = [src.find(m, art_start) for m in ("More from the blog", "Plus d’articles", "Plus d&#x27;articles", "</article>")]
    art_end = min(x for x in end_markers if x > 0)
    body = src[src.find(">", art_start) + 1 : art_end]
    blocks = re.findall(r"<(h2|h3|p|ul|ol|blockquote|table)\b[^>]*>(.*?)</\1>", body, re.S)
    out, toc, n = [], [], 0
    for tag, inner in blocks:
        inner = clean(inner)
        if not re.sub(r"<[^>]+>", "", inner).strip():
            continue
        if tag == "h2":
            n += 1
            toc.append(f'<li><a href="#s{n}">{re.sub(r"<[^>]+>", "", inner)}</a></li>')
            out.append(f'<h2 id="s{n}">{inner}</h2>')
        else:
            out.append(f"<{tag}>{inner}</{tag}>")
    # drop the closing CTA headings that duplicate the page CTA
    while out and out[-1].startswith("<h2") and n:
        out.pop(); toc.pop(); n -= 1
    if out and out[0].startswith("<p>"):
        out[0] = out[0].replace("<p>", '<p class="p-lede">', 1)
    # FAQ from structured data, if any
    faq = []
    for b in re.findall(r'<script type="application/ld\+json"[^>]*>(.*?)</script>', src, re.S):
        if '"FAQPage"' in b:
            import json
            data = json.loads(b)
            nodes = data.get("@graph", [data]) if isinstance(data, dict) else data
            for node in nodes:
                if isinstance(node, dict) and node.get("@type") == "FAQPage":
                    for q in node.get("mainEntity", []):
                        faq.append((q["name"], q["acceptedAnswer"]["text"]))
    fr = lang == "fr"
    read = f'{mins.group(1)} {"min de lecture" if fr else "min read"}' if mins else ""
    eyebrow = ("Blogue" if fr else "Blog") + (f" · {read}" if read else "")
    html = [f'<section class="p-ahero"><div class="wrap"><p class="eyebrow eyebrow--orange">{eyebrow}</p><h1 class="h1">{h1}<span class="dot">.</span></h1>'
            + (f'<p class="lede p-ahero__sub">{sub}</p>' if sub else "")
            + f'</div><div class="wrap"><div class="p-cover pc pc--dark pc--code pc--hero" aria-hidden="true"><span class="pc__k">{label}</span><span class="pc__code" style="--k:{min(1, round(3.2 / max(len(code), 1), 2))}">{code}</span><span class="pc__brand">EZPZ</span></div></div></section>']
    html.append('<section class="section"><div class="wrap p-article">'
                + (f'<nav class="p-toc" aria-label="{"Sommaire" if fr else "Contents"}"><p class="eyebrow">{"Sommaire" if fr else "Contents"}</p><ol>{"".join(toc)}</ol></nav>' if toc else "")
                + f'<div class="p-prose">{" ".join(out)}</div></div></section>')
    if faq:
        items = "".join(f"<details><summary>{H.escape(q)} {PLUS}</summary><p>{H.escape(a)}</p></details>" for q, a in faq)
        html.append(f'<section class="section on-gray"><div class="wrap p-split"><div class="p-head"><p class="eyebrow">FAQ</p><h2 class="h2">{"Vos questions" if fr else "Questions, answered"}<span class="dot">.</span></h2></div><div class="faq">{items}</div></div></section>')
    cta_t = "Prêt à lancer votre marque de café" if fr else "Ready to put your brand on specialty coffee"
    html.append(f'<section class="on-orange"><div class="wrap p-cta"><div><h2 class="h2">{cta_t}<span style="color:#111">.</span></h2></div><div class="p-cta__btns"><a class="btn btn--lg" href="design.html">{"Créez votre sac" if fr else "Design your bag"}</a><a class="btn btn--lg btn--white" href="contact.html">{"Soumission gratuite" if fr else "Get a free quote"}</a></div></div></section>')
    doc = f'''<!doctype html>
<html lang="{lang}">
<head>
<meta charset="utf-8">
<title>{H.escape(title)}</title>
<meta name="description" content="{H.escape(desc, quote=True)}">
</head>
<body data-page="learn">
<div data-chrome="top"></div>
<main>
{"".join(html)}
</main>
<div data-chrome="footer"></div>
<script src="js/reveal.js" defer></script>
<script src="js/site.js?v=30"></script>
</body>
</html>
'''
    path = os.path.join(ROOT, "redesign-src", f"blog--{slug}.html")
    open(path, "w", encoding="utf-8").write(doc)
    print(f"wrote {path}: {n} sections, {len(faq)} FAQ, {sum(len(re.sub('<[^>]+>', ' ', x).split()) for x in out)} words")


if __name__ == "__main__":
    build(*sys.argv[1:5])
