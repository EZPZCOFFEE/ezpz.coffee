"""
Saves the header/menu/footer HTML that public/r/js/site.js builds, so the server can put it
in every page (crawlers see the menu and footer links without running JavaScript, and the page
does not jump when the script runs). site.js still replaces it on load with the same markup plus
the per-page bits (highlighted menu item, language switch pointing at the current page).

Run after changing the menu, footer or their French strings (site.js / commerce.js):
    npm run dev            # in another terminal
    python3 scripts/snapshot-chrome.py
Writes content/chrome.json. Needs: pip install playwright && playwright install chromium
"""
import asyncio, json, re, sys
from pathlib import Path
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3000"
OUT = Path(__file__).resolve().parent.parent / "content" / "chrome.json"

def normalize(html, lang):
    html = html.replace(' aria-current="page"', '')                      # no menu item highlighted
    html = re.sub(r'href="/en/[^"]*"( aria-current="true")? lang="en"', r'href="/en"\1 lang="en"', html)
    html = re.sub(r'href="/fr/[^"]*"( aria-current="true")? lang="fr"', r'href="/fr"\1 lang="fr"', html)
    html = re.sub(r'<p id="ezpz-[^"]*".*?</p>', '', html, flags=re.S)  # easter-egg additions
    return html

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await (await b.new_context(viewport={"width": 1440, "height": 900})).new_page()
        out = {}
        for lang in ("en", "fr"):
            await pg.goto(f"{BASE}/{lang}/terms-of-use", wait_until="domcontentloaded")
            await pg.wait_for_selector("footer.footer")
            top, footer = await pg.evaluate(
                "[document.querySelector('.rd-chrome').innerHTML, document.querySelector('footer.footer').outerHTML]")
            assert 'data-chrome' not in top, "site.js did not render the header"
            out[lang] = {"top": normalize(top, lang), "footer": normalize(footer, lang)}
        await b.close()
    OUT.write_text(json.dumps(out, ensure_ascii=False))
    print("wrote", OUT, {k: (len(v["top"]), len(v["footer"])) for k, v in out.items()})

asyncio.run(main())
