#!/usr/bin/env python3
"""French translation helper for content/pages.

  python3 scripts/redesign/i18n.py extract <key>   # print the segments to translate (JSON) and save them
  python3 scripts/redesign/i18n.py apply <key>     # read .i18n/work/<key>.fr.json, rebuild content/pages/fr/<key>.json
  python3 scripts/redesign/i18n.py status          # translated / total

A segment is either a run of text with inline markup (<b>, <a>, <br>...) between block tags,
an attribute value (alt, aria-label, placeholder, title), the page title/description, or a
text value inside the structured data (JSON-LD). Translators return {"<id>": "<french>"} and
must keep the inline tags of each segment exactly (same tags, same attributes, same order).
"""
import html as htmlmod
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PAGES = os.path.join(ROOT, "content", "pages")
WORK = os.path.join(ROOT, ".i18n", "work")

INLINE = {"a", "b", "strong", "em", "i", "span", "small", "br", "sup", "sub", "mark", "s", "u", "abbr", "code", "time", "wbr", "q"}
SKIP = {"script", "style", "svg", "canvas", "template", "noscript", "code", "pre"}
ATTRS = ("alt", "aria-label", "placeholder", "title", "data-label")
LD_KEYS = {"name", "text", "description", "headline", "alternativeHeadline", "caption", "about", "abstract", "acceptedAnswer"}
TOKEN = re.compile(r"(<!--.*?-->|<[^>]+>)", re.S)
LETTER = re.compile(r"[A-Za-zÀ-ÿ]")


def tag_name(tok):
    m = re.match(r"</?\s*([a-zA-Z0-9-]+)", tok)
    return m.group(1).lower() if m else ""


def tag_signature(fragment):
    """Inline tags in a segment, with /en/ links normalised, for validation."""
    out = []
    for t in re.findall(r"<[^>]+>", fragment):
        t = re.sub(r'(href|src)="/(en|fr)(/|")', r'\1="/L\3', t)
        t = re.sub(r'\s(alt|aria-label|title|placeholder)="[^"]*"', "", t)
        out.append(t)
    return out


def segment_html(html):
    """Yield ('text', start, end) runs and ('attr', token_index, name) items over the token list."""
    toks = TOKEN.split(html)
    runs = []  # (start_tok, end_tok) inclusive ranges that form a text run
    attrs = []  # (tok_index, attr_name, value)
    skip = 0
    cur = None
    for i, tok in enumerate(toks):
        if not tok:
            continue
        is_tag = tok.startswith("<") and not tok.startswith("<!--")
        if tok.startswith("<!--"):
            if cur is not None:
                runs.append(cur)
                cur = None
            continue
        if is_tag:
            name = tag_name(tok)
            closing = tok.startswith("</")
            selfclose = tok.endswith("/>")
            if name in SKIP:
                if cur is not None:
                    runs.append(cur)
                    cur = None
                if not closing and not selfclose:
                    skip += 1
                elif closing:
                    skip = max(0, skip - 1)
                continue
            if skip:
                continue
            for a in ATTRS:
                m = re.search(r'\s%s="([^"]*)"' % re.escape(a), tok)
                if m and LETTER.search(m.group(1)):
                    attrs.append((i, a, m.group(1)))
            if name in INLINE:
                if cur is None:
                    cur = [i, i]
                else:
                    cur[1] = i
            else:
                if cur is not None:
                    runs.append(cur)
                    cur = None
        else:
            if skip:
                continue
            if cur is None:
                cur = [i, i]
            else:
                cur[1] = i
    if cur is not None:
        runs.append(cur)
    return toks, runs, attrs


def run_text(toks, a, b):
    return "".join(toks[a : b + 1])


def has_words(fragment):
    return bool(LETTER.search(re.sub(r"<[^>]+>", " ", htmlmod.unescape(fragment))))


def trim(fragment):
    """Split a run into (lead_ws, core, trail_ws); also peel leading/trailing tags that hold no text."""
    m = re.match(r"^(\s*)(.*?)(\s*)$", fragment, re.S)
    return m.group(1), m.group(2), m.group(3)


def walk_ld(node, path, out):
    if isinstance(node, dict):
        for k, v in node.items():
            if isinstance(v, str) and k in LD_KEYS and LETTER.search(v) and not v.startswith("http"):
                out.append((path + [k], v))
            elif isinstance(v, (dict, list)):
                walk_ld(v, path + [k], out)
    elif isinstance(node, list):
        for i, v in enumerate(node):
            walk_ld(v, path + [i], out)


def set_path(node, path, value):
    for p in path[:-1]:
        node = node[p]
    node[path[-1]] = value


def load(lang, key):
    with open(os.path.join(PAGES, lang, key + ".json"), encoding="utf-8") as fh:
        return json.load(fh)


def extract(key):
    en = load("en", key)
    fr = load("fr", key)
    toks, runs, attrs = segment_html(en["html"])
    segs = []
    for n, (a, b) in enumerate(runs):
        frag = run_text(toks, a, b)
        if not has_words(frag):
            continue
        _, core, _ = trim(frag)
        segs.append({"id": f"t{n}", "text": htmlmod.unescape(core) if "<" not in core else core})
    for n, (i, name, val) in enumerate(attrs):
        segs.append({"id": f"a{n}", "text": htmlmod.unescape(val), "note": f"{name} attribute"})
    if not fr.get("translatedMeta"):
        segs.append({"id": "meta.title", "text": en["title"], "note": "SEO title, keep under ~65 characters"})
        segs.append({"id": "meta.description", "text": en["description"], "note": "SEO meta description, ~155 characters"})
        ld = []
        for bi, block in enumerate(en.get("jsonld") or []):
            walk_ld(block, [bi], ld)
        for n, (path, v) in enumerate(ld):
            segs.append({"id": f"ld{n}", "text": v, "note": "structured data for Google (plain text)"})
    os.makedirs(WORK, exist_ok=True)
    with open(os.path.join(WORK, key + ".src.json"), "w", encoding="utf-8") as fh:
        json.dump(segs, fh, ensure_ascii=False, indent=0)
    print(json.dumps(segs, ensure_ascii=False))


def apply(key):
    en = load("en", key)
    fr = load("fr", key)
    src = {s["id"]: s for s in json.load(open(os.path.join(WORK, key + ".src.json"), encoding="utf-8"))}
    tr = json.load(open(os.path.join(WORK, key + ".fr.json"), encoding="utf-8"))
    errors = []
    missing = [i for i in src if i not in tr or not str(tr[i]).strip()]
    if missing:
        errors.append(f"missing translations for: {', '.join(missing[:20])}{' ...' if len(missing) > 20 else ''}")

    toks, runs, attrs = segment_html(en["html"])
    toks = list(toks)
    for n, (a, b) in enumerate(runs):
        sid = f"t{n}"
        if sid not in src or sid not in tr:
            continue
        frag = run_text(toks, a, b)
        lead, core, trail = trim(frag)
        new = str(tr[sid])
        if "<" in core:
            if tag_signature(new) != tag_signature(core):
                errors.append(f"{sid}: inline tags changed. Expected {tag_signature(core)} got {tag_signature(new)}")
                continue
            new = re.sub(r'(href|src)="/en(/|")', r'\1="/fr\2', new)
        else:
            new = htmlmod.escape(new, quote=False)
        toks[a] = lead + new + trail
        for k in range(a + 1, b + 1):
            toks[k] = ""
    for n, (i, name, val) in enumerate(attrs):
        sid = f"a{n}"
        if sid in tr:
            toks[i] = toks[i].replace(f'{name}="{val}"', f'{name}="{htmlmod.escape(str(tr[sid]), quote=True)}"', 1)
    out_html = "".join(toks)
    out_html = re.sub(r'(href|action)="/en(/|"|#|\?)', r'\1="/fr\2', out_html)

    doc = dict(fr)
    doc["html"] = out_html
    doc["inline"] = [re.sub(r'(href)="/en(/|")', r'\1="/fr\2', x) for x in en.get("inline", [])]
    if not fr.get("translatedMeta"):
        if "meta.title" in tr:
            doc["title"] = tr["meta.title"]
        if "meta.description" in tr:
            doc["description"] = tr["meta.description"]
        ld_blocks = json.loads(json.dumps(en.get("jsonld") or []))
        found = []
        for bi, block in enumerate(ld_blocks):
            walk_ld(block, [bi], found)
        for n, (path, v) in enumerate(found):
            if f"ld{n}" in tr:
                set_path(ld_blocks, path, tr[f"ld{n}"])
        # point schema URLs at the French page
        doc["jsonld"] = json.loads(json.dumps(ld_blocks).replace("ezpz.coffee/en/", "ezpz.coffee/fr/").replace('ezpz.coffee/en"', 'ezpz.coffee/fr"'))
        doc["translatedMeta"] = True
    if errors:
        print("NOT SAVED. Fix these and run apply again:")
        for e in errors:
            print(" -", e)
        sys.exit(1)
    doc["translated"] = True
    with open(os.path.join(PAGES, "fr", key + ".json"), "w", encoding="utf-8") as fh:
        json.dump(doc, fh, ensure_ascii=False)
    print(f"saved fr/{key}.json ({len(tr)} segments)")


def status():
    import glob
    files = glob.glob(os.path.join(PAGES, "fr", "*.json"))
    done = [f for f in files if json.load(open(f, encoding="utf-8")).get("translated")]
    print(f"{len(done)}/{len(files)} French pages translated")


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "status"
    if cmd == "todo":
        # keys from a batch file whose French page is not translated yet
        for k in open(sys.argv[2]).read().split():
            if not load("fr", k).get("translated"):
                print(k)
        sys.exit(0)
    if cmd == "extract":
        extract(sys.argv[2])
    elif cmd == "apply":
        apply(sys.argv[2])
    else:
        status()
