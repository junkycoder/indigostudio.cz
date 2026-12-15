#!/usr/bin/env python3
"""Sestaví nový článek indigostudio.cz ve třech jazycích a zapojí ho do webu.

Použití:
  python3 .claude/skills/clanek/clanek.py <spec.json> [--root REPO] [--log ZAZNAM_PRACE]
  python3 .claude/skills/clanek/clanek.py <spec.json> --kontrola   # čísla cs/en/vi a odkazy na zdroje
  python3 .claude/skills/clanek/clanek.py --feed                   # jen kanál článků a úvod

Šablonou je poslední článek v menu Články (jeho hlavička, styly, lišta a patička).
Skript:
  1. postaví public/<cs>.html, public/en/<slug>.html, public/vi/<slug>.html
     (meta, hreflang, JSON-LD, styly, menu, přepínač jazyka, patička, <main>, palce, ohlasy),
  2. přidá odkaz do menu Články a patičky všech stránek (cs/en/vi),
  3. doplní PAGES (src/worker.js), sitemap.xml, llms.txt a ARTICLES (src/palce.js),
  4. přidá odkaz do hlavičky a patičky Záznamu práce (~/zaznam-prace, cs/en),
  5. přestaví kanál článků public/(en/|vi/)feed.xml (Atom), blok „Nejnovější články“ na úvodu
     (mezi značkami CLANKY-NOVE) a odkaz na kanál v hlavičce úvodu a článků.
Je opakovatelný: druhé spuštění jen přestaví tři stránky, odkazy nezdvojí.

spec.json (cesty k souborům relativně ke spec.json):
{
  "date": "2026-12-09",
  "palce": "doprava",
  "url":            {"cs": "/doprava", "en": "/en/shipping", "vi": "/vi/shipping"},
  "label":          {"cs": "Jak posílat zboží", "en": "...", "vi": "..."},
  "title":          {"cs": "… | Indigo Studio", ...},
  "description":    {...},
  "og_title":       {...},
  "og_description": {...},
  "headline":       {...},
  "about":          {"cs": ["…"], "en": ["…"], "vi": ["…"]},
  "main":           {"cs": "main-cs.html", "en": "main-en.html", "vi": "main-vi.html"},
  "css":            "extra.css",
  "pages_comment":  "článek: jak posílat zboží (Česko, EU, USA, svět)",
  "llms":           "- [Jak posílat zboží zákazníkům](https://indigostudio.cz/doprava): popularizační článek …",
  "sablona":        {"cs": "/platby", "en": "/en/payments", "vi": "/vi/payments"}
}
"css" a "sablona" (jiný článek jako šablona stránky) jsou volitelné. Česká verze <main> dostane &nbsp; za krátká slova automaticky.
"""
import argparse
import html as htmlmod
import ipaddress
import json
import pathlib
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from html.parser import HTMLParser
from collections import Counter
from concurrent.futures import ThreadPoolExecutor

SITE = "https://indigostudio.cz"
LANGS = ("cs", "en", "vi")
CLOSING_CSS = "  /* ---- Závěrečná výzva ---- */"
SHORT = r"(a|i|k|o|s|u|v|z|A|I|K|O|S|U|V|Z|do|na|od|po|se|ve|ze|ke|Do|Na|Od|Po|Ve|Ze|Ke)"
NEED = ("date", "palce", "url", "label", "title", "description", "og_title",
        "og_description", "headline", "about", "main", "pages_comment", "llms")

problems = []


def check(ok, msg):
    if not ok:
        problems.append(msg)
    return ok


def nbsp_cs(html):
    """Neoddělitelná mezera za krátkými slovy, jen v textu (ne v tazích)."""
    parts = re.split(r"(<[^>]+>)", html)
    for i, p in enumerate(parts):
        if not p.startswith("<"):
            parts[i] = re.sub(r"(?<![^\s>(„])" + SHORT + r" (?=\S)", r"\1&nbsp;", p)
    return "".join(parts)


def attr(s):
    return s.replace("&", "&amp;").replace('"', "&quot;")


def text(s):
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def one_line(v):
    if isinstance(v, dict):
        return "{ " + ", ".join(f"{json.dumps(k)}: {one_line(x)}" for k, x in v.items()) + " }"
    return json.dumps(v, ensure_ascii=False)


def ld_dump(ld):
    """JSON-LD ve formátu webu: položky @graph po řádcích, drobné objekty na jednom řádku."""
    out = ["{", f'  "@context": {json.dumps(ld["@context"])},', '  "@graph": [']
    graph = []
    for g in ld["@graph"]:
        rows = []
        for k, v in g.items():
            if isinstance(v, list) and v and isinstance(v[0], dict):
                items = ",\n".join("        " + one_line(x) for x in v)
                rows.append(f'      {json.dumps(k)}: [\n{items}\n      ]')
            else:
                rows.append(f"      {json.dumps(k)}: {one_line(v)}")
        graph.append("    {\n" + ",\n".join(rows) + "\n    }")
    out.append(",\n".join(graph))
    out += ["  ]", "}"]
    return "\n".join(out)


def page_file(public, url):
    return public / (url.strip("/") + ".html")


def lang_of(public, path):
    rel = path.relative_to(public).as_posix()
    return rel.split("/", 1)[0] if rel.startswith(("en/", "vi/")) else "cs"


def article_menu(public, lang):
    index = public / ("index.html" if lang == "cs" else f"{lang}/index.html")
    return re.findall(r'<a class="nav-menu-link" href="([^"]+)"[^>]*>', menu_block(index.read_text()))


def menu_block(s):
    return s[s.index("MENU-CLANKY:START"):s.index("MENU-CLANKY:END")]


def wire(s, prev, new, label, prefix=""):
    """Přidá odkaz na nový článek za předchozí článek v menu Články a v patičce."""
    p, n = re.escape(prefix + prev), prefix + new
    if "MENU-CLANKY:START" in s and f'class="nav-menu-link" href="{n}"' not in menu_block(s):
        a, b = s.index("MENU-CLANKY:START"), s.index("MENU-CLANKY:END")
        m = re.compile(r'^([ \t]*)<a class="nav-menu-link" href="' + p + r'"(?: aria-current="page")?>[^<]*</a>\n', re.M).search(s, a, b)
        if check(m, f"menu Články bez odkazu {prefix + prev}"):
            s = s[:m.end()] + f'{m.group(1)}<a class="nav-menu-link" href="{n}">{label}</a>\n' + s[m.end():]
    f = s.find("<footer")
    if f >= 0 and f'<a href="{n}"' not in s[f:]:
        foot = s[f:]
        link = r'<a href="' + p + r'"(?: aria-current="page")?>[^<]*</a>'
        inline = re.search("(" + link + r')(<span class="sep">·</span>)', foot)
        line = re.search(r"^([ \t]*)" + link + r"\n", foot, re.M)
        if inline:
            sep = inline.group(2)
            foot = foot[:inline.end(1)] + f'{sep}<a href="{n}">{label}</a>' + foot[inline.end(1):]
        elif line:
            foot = foot[:line.end()] + f'{line.group(1)}<a href="{n}">{label}</a>\n' + foot[line.end():]
        else:
            check(False, f"patička bez odkazu {prefix + prev}")
        s = s[:f] + foot
    return s


# Značky microformats2 (h-entry) pro Webmention: příjemce našich oznámení z nich pozná titulek, perex,
# autora, datum a adresu článku. Neviditelné třídy a prázdné prvky, vzhled stránky se nemění. Opakovatelné.
MF2 = {"h-entry", "p-name", "p-summary", "e-content", "p-author", "h-card", "dt-published", "u-url"}


# skrytý odkaz na most Bridgy Fed: bez něj most Webmention o novém článku zahodí (kontroluje zpětný odkaz)
BRIDGY = '<a class="u-bridgy-fed" href="https://fed.brid.gy/" hidden="from-humans"></a>'


def bridgy_link(main):
    if "u-bridgy-fed" in main:
        return main
    return re.sub(r'(<data class="u-url" value="[^"]*"></data>)', lambda m: m.group(1) + "\n      " + BRIDGY, main, count=1)


def microformats(main, url, date):
    if main.startswith('<main class="h-entry">'):
        return bridgy_link(main)
    main = main.replace("<main>", '<main class="h-entry">', 1)
    main = re.sub(r'<h1(?: class="([^"]*)")?>', lambda m: f'<h1 class="{m.group(1) + " " if m.group(1) else ""}p-name">', main, count=1)
    main = main.replace('<p class="lead">', '<p class="lead p-summary">', 1)
    main = main.replace('<article class="guide">', '<article class="guide e-content">', 1)
    hidden = []
    # autor z řádku pod perexem („Daniel Hromada, Indigo Studio · …“), jinak studio
    main, n = re.subn(r'(<p class="byline">)([^<,·]+?)(,| ·)', lambda m: f'{m.group(1)}<span class="p-author h-card">{m.group(2)}</span>{m.group(3)}', main, count=1)
    if not n:
        hidden.append('<span class="p-author h-card" hidden>Indigo Studio</span>')
    # datum vydání: v nadtitulku „Článek · 9. prosince 2026“, jinak skryté
    main, n = re.subn(r'(<p class="eyebrow">[^<]*? · )([^<]*\d[^<]*)(</p>)',
                      lambda m: f'{m.group(1)}<time class="dt-published" datetime="{date}">{m.group(2)}</time>{m.group(3)}', main, count=1)
    if not n:
        hidden.append(f'<time class="dt-published" datetime="{date}" hidden></time>')
    hidden.append(f'<data class="u-url" value="{url}"></data>')
    hidden.append(BRIDGY)
    main = main.replace("\n    </header>", "\n      " + "\n      ".join(hidden) + "\n    </header>", 1)
    return main


def build_page(lang, spec, base, prev, tpl_url, tpl, og_image, palce_on, css):
    new = spec["url"]
    head, rest = tpl.split("</head>", 1)

    head = re.sub(r"<title>.*?</title>", lambda m: f"<title>{text(spec['title'][lang])}</title>", head, flags=re.S)
    for key, names in (("description", ['name="description"']),
                       ("og_title", ['property="og:title"', 'name="twitter:title"']),
                       ("og_description", ['property="og:description"', 'name="twitter:description"'])):
        for name in names:
            head, k = re.subn(r'(<meta ' + re.escape(name) + r' content=")[^"]*', lambda m: m.group(1) + attr(spec[key][lang]), head)
            check(k == 1, f"{lang}: v šabloně chybí <meta {name}>")
    for name in ('property="og:image"', 'name="twitter:image"'):
        head = re.sub(r'(<meta ' + re.escape(name) + r' content=")[^"]*', lambda m: m.group(1) + og_image, head)
    for l in LANGS:
        head = head.replace(f'{SITE}{tpl_url[l]}"', f'{SITE}{new[l]}"')

    # JSON-LD: drobečky a článek (načíst jako JSON, zapsat ve formátu ostatních článků)
    m = re.search(r'(<script type="application/ld\+json">\n)(.*?)(\n</script>)', head, re.S)
    if check(m, f"{lang}: v šabloně chybí JSON-LD"):
        ld = json.loads(m.group(2))
        for g in ld["@graph"]:
            if g["@type"] == "BreadcrumbList":
                g["itemListElement"][-1].update(name=spec["label"][lang], item=SITE + new[lang])
            elif g["@type"] == "Article":
                g.update(headline=spec["headline"][lang], description=spec["description"][lang],
                         url=SITE + new[lang], datePublished=spec["date"], dateModified=spec["date"],
                         about=spec["about"][lang])
        head = head[:m.start(2)] + ld_dump(ld) + head[m.end(2):]

    if css and css.strip().splitlines()[0].strip() not in head:
        check(CLOSING_CSS in head, f"{lang}: v šabloně chybí komentář {CLOSING_CSS.strip()}")
        head = head.replace(CLOSING_CSS, css.rstrip("\n") + "\n\n" + CLOSING_CSS)
    if palce_on and '/palce.js' not in head:
        head = head.replace('<script src="/nav.js" defer></script>', '<script src="/nav.js" defer></script>\n<script src="/palce.js" defer></script>')

    # lišta, přepínač jazyka a patička
    for l in LANGS:
        rest = rest.replace(f'href="{tpl_url[l]}" hreflang="{l}"', f'href="{new[l]}" hreflang="{l}"')
    rest = rest.replace(f'<a class="nav-menu-link" href="{tpl_url[lang]}" aria-current="page">', f'<a class="nav-menu-link" href="{tpl_url[lang]}">')
    rest = rest.replace(f'<a href="{tpl_url[lang]}" aria-current="page">', f'<a href="{tpl_url[lang]}">')
    rest = wire(rest, prev[lang], new[lang], spec["label"][lang])
    rest = rest.replace(f'<a class="nav-menu-link" href="{new[lang]}">', f'<a class="nav-menu-link" href="{new[lang]}" aria-current="page">')
    f = rest.index("<footer")
    rest = rest[:f] + rest[f:].replace(f'<a href="{new[lang]}">', f'<a href="{new[lang]}" aria-current="page">', 1)

    # obsah
    main = (base / spec["main"][lang]).read_text().strip()
    check(main.startswith("<main>") and main.endswith("</main>"), f"{lang}: main musí začínat <main> a končit </main>")
    if lang == "cs":
        main = nbsp_cs(main)
    if palce_on:
        if "data-palce=" in main:
            main = re.sub(r'data-palce="[^"]*"', f'data-palce="{spec["palce"]}"', main)
        else:
            main = main.replace('    <section class="closing"', f'    <div class="palce no-print" data-palce="{spec["palce"]}"></div>\n\n    <section class="closing"', 1)
        check(f'data-palce="{spec["palce"]}"' in main, f"{lang}: palce chybí (main bez <section class=\"closing\">?)")
        # ohlasy z jiných webů hned pod palci (obsah vkládá Worker, src/webmention.js; styl /ohlasy.css v hlavičce šablony)
        palce_div = f'<div class="palce no-print" data-palce="{spec["palce"]}"></div>'
        if "data-ohlasy=" in main:
            main = re.sub(r'data-ohlasy="[^"]*"', f'data-ohlasy="{spec["palce"]}"', main)
        else:
            main = main.replace(palce_div, palce_div + f'\n\n    <section class="ohlasy no-print" id="ohlasy" data-ohlasy="{spec["palce"]}"></section>', 1)
        check(f'data-ohlasy="{spec["palce"]}"' in main, f"{lang}: ohlasy chybí")
    main = microformats(main, SITE + new[lang], spec["date"])
    check('p-name"' in main and 'dt-published"' in main, f"{lang}: microformats: chybí <h1> nebo datum")
    rest, k = re.subn(r"<main[^>]*>.*?</main>", lambda m: main, rest, count=1, flags=re.S)  # šablona má <main class="h-entry">
    check(k == 1, f"{lang}: v šabloně chybí <main>")

    out = head + "</head>" + rest
    # třídy v článku, které nemají styl (stránka má všechny styly inline)
    style = "".join(re.findall(r"<style>(.*?)</style>", out, re.S))
    used = {c for cl in re.findall(r'class="([^"]+)"', main) for c in cl.split()}
    bare = sorted(c for c in used - {"guide", "palce", "ohlasy", "no-print", "print-only"} - MF2
                  if not re.search(r"\." + re.escape(c) + r"(?![\w-])", style))
    if bare:
        print(f"pozor, {lang}: třídy bez stylu: {', '.join(bare)} (doplňte do css nebo použijte existující prvky)")
    ld = re.search(r'<script type="application/ld\+json">(.*?)</script>', out, re.S)
    try:
        json.loads(ld.group(1))
    except Exception as e:  # noqa: BLE001
        check(False, f"{lang}: JSON-LD není platný JSON ({e})")
    check(f'<a class="nav-menu-link" href="{new[lang]}" aria-current="page">' in menu_block(out), f"{lang}: menu bez aktuální položky")
    check(f'<a href="{new[lang]}" aria-current="page">' in out, f"{lang}: patička bez aktuální položky")
    for l in LANGS:
        check(f'href="{new[l]}" hreflang="{l}"' in out, f"{lang}: přepínač jazyka nevede na {new[l]}")
        check(f'hreflang="{l}" href="{SITE}{new[l]}"' in out, f"{lang}: chybí hreflang {l}")
        if tpl_url[l] != new[l]:
            check(f'{SITE}{tpl_url[l]}"' not in head + "</head>", f"{lang}: v hlavičce zůstala adresa {tpl_url[l]}")
    return out


# ----- Kanál článků (Atom) a „Nejnovější články“ na úvodu -----
# Obojí se skládá z menu Články a z hlaviček stránek článků (JSON-LD Article, og:*), takže stačí
# článek zapojit do menu. Spouští se samo po sestavení článku, nebo samostatně přes --feed.
MONTHS_CS = ("ledna", "února", "března", "dubna", "května", "června", "července", "srpna",
             "září", "října", "listopadu", "prosince")
MONTHS_EN = ("January", "February", "March", "April", "May", "June", "July", "August",
             "September", "October", "November", "December")
FEED = {
    "cs": {"title": "Články | Indigo Studio", "home": "/",
           "subtitle": "Články Indigo Studia pro majitele malých firem: internet, weby, platby, AI a provoz firmy.",
           "label": "Nejnovější články", "id": "clanky", "rss": "Odebírat přes RSS",
           "note": "Nové články vám může hlásit čtečka RSS. Stačí do ní vložit adresu",
           "copy": "Kopírovat adresu", "done": "Zkopírováno", "more": "Číst článek"},
    "en": {"title": "Articles | Indigo Studio", "home": "/en/",
           "subtitle": "Articles from Indigo Studio for small business owners: the internet, websites, payments, AI and running a business.",
           "label": "Latest articles", "id": "articles", "rss": "Subscribe via RSS",
           "note": "Your RSS reader can let you know about new articles. Just add the address",
           "copy": "Copy address", "done": "Copied", "more": "Read the article"},
    "vi": {"title": "Bài viết | Indigo Studio", "home": "/vi/",
           "subtitle": "Bài viết của Indigo Studio dành cho chủ doanh nghiệp nhỏ: internet, website, thanh toán, AI và vận hành doanh nghiệp.",
           "label": "Bài viết mới nhất", "id": "articles", "rss": "Theo dõi qua RSS",
           "note": "Trình đọc RSS có thể báo cho Quý khách khi có bài viết mới. Quý khách chỉ cần thêm địa chỉ",
           "copy": "Sao chép địa chỉ", "done": "Đã sao chép", "more": "Đọc bài viết"},
}
RSS_ICON = ('<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="19" r="2.2" fill="currentColor"/>'
            '<path d="M3 10.5a10.5 10.5 0 0 1 10.5 10.5M3 3.5A17.5 17.5 0 0 1 20.5 21" fill="none" '
            'stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>')
HOME_START, HOME_END = "<!-- CLANKY-NOVE:START", "<!-- CLANKY-NOVE:END -->"


def feed_url(lang):
    return "/feed.xml" if lang == "cs" else f"/{lang}/feed.xml"


def human_date(iso, lang):
    y, m, d = (int(x) for x in iso.split("-"))
    return {"cs": f"{d}. {MONTHS_CS[m - 1]} {y}", "en": f"{MONTHS_EN[m - 1]} {d}, {y}",
            "vi": f"{d} tháng {m}, {y}"}[lang]


def articles(public, lang):
    """Články daného jazyka od nejnovějšího: podle data vydání, ve stejný den podle pořadí v menu."""
    out = []
    for i, url in enumerate(article_menu(public, lang)):
        s = page_file(public, url).read_text()
        head = s.split("</head>", 1)[0]
        ld = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', head, re.S).group(1))
        art = next(g for g in ld["@graph"] if g["@type"] == "Article")
        meta = lambda prop: htmlmod.unescape(re.search(r'<meta (?:property|name)="' + re.escape(prop) + r'" content="([^"]*)"', head).group(1))
        image = meta("og:image")
        # na úvodu jen vlastní obrázek článku (og-<česká adresa>…), obecný obrázek webu ne
        own = re.search(r"/og-[a-z0-9-]+\.png$", image) and not re.search(r"/og(-vanoce|-tynecko)?(-en|-vi)?\.png$", image)
        out.append({"i": i, "url": url, "headline": art["headline"], "description": art["description"],
                    "short": meta("og:description"), "published": art["datePublished"],
                    "modified": art.get("dateModified", art["datePublished"]),
                    "image": image if own else None})
    return sorted(out, key=lambda a: (a["published"], a["i"]), reverse=True)


def atom_time(day, i):
    # stránky znají jen den; minuta podle pořadí v menu, aby čtečky řadily články ze stejného dne správně
    return f"{day}T{12 + i // 60:02d}:{i % 60:02d}:00+01:00"


def atom(lang, items):
    from xml.sax.saxutils import escape
    t = FEED[lang]
    home = SITE + t["home"]
    rows = [
        '<?xml version="1.0" encoding="utf-8"?>',
        f'<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="{lang}">',
        f"  <title>{escape(t['title'])}</title>",
        f"  <subtitle>{escape(t['subtitle'])}</subtitle>",
        f'  <link rel="self" type="application/atom+xml" href="{SITE}{feed_url(lang)}"/>',
        f'  <link rel="alternate" type="text/html" href="{home}"/>',
        f"  <id>{SITE}{feed_url(lang)}</id>",
        f"  <updated>{max(atom_time(a['modified'], a['i']) for a in items)}</updated>",
        f"  <author><name>Daniel Hromada</name><uri>{home}</uri></author>",
        f"  <icon>{SITE}/apple-touch-icon.png</icon>",
        f"  <logo>{SITE}/logo.png</logo>",
        f"  <rights>© {max(a['published'] for a in items)[:4]} Indigo Studio s.r.o.</rights>",
    ]
    for a in items:
        link = SITE + a["url"]
        content = (f'<p><a href="{link}"><img src="{a["image"]}" alt="" width="1200" height="630"></a></p>' if a["image"] else "")
        content += f"<p>{text(a['description'])}</p><p><a href=\"{link}\">{text(t['more'])}</a></p>"
        rows += [
            "  <entry>",
            f"    <title>{escape(a['headline'])}</title>",
            f'    <link rel="alternate" type="text/html" href="{link}"/>',
            f"    <id>{link}</id>",
            f"    <published>{atom_time(a['published'], a['i'])}</published>",
            f"    <updated>{atom_time(a['modified'], a['i'])}</updated>",
            f"    <summary>{escape(a['description'])}</summary>",
            f'    <content type="html">{escape(content)}</content>',
            "  </entry>",
        ]
    rows.append("</feed>")
    return "\n".join(rows) + "\n"


def home_block(lang, items):
    t = FEED[lang]
    fx = lambda s: nbsp_cs(s) if lang == "cs" else s
    cards = []
    for n, a in enumerate(items[:4]):
        lead = n == 0 and a["image"]
        img = ""
        if lead:
            src = a["image"].replace(SITE, "")
            img = f'        <img src="{src}" alt="" width="1200" height="630" loading="lazy" decoding="async">\n'
        cards.append(
            f'      <article class="panel post{" post-lead" if lead else ""}">\n{img}'
            f'        <div class="post-body">\n'
            f'          <p class="post-date"><time datetime="{a["published"]}">{human_date(a["published"], lang)}</time></p>\n'
            f'          <h3><a href="{a["url"]}">{fx(text(a["headline"]))}</a></h3>\n'
            f'          <p>{fx(text(a["description"] if lead else a["short"]))}</p>\n'
            f'          <span class="post-more" aria-hidden="true">{text(t["more"])}</span>\n'
            f'        </div>\n      </article>')
    feed = SITE + feed_url(lang)
    return (
        f"{HOME_START} (skládá .claude/skills/clanek/clanek.py --feed z menu Články, ručně neupravovat) -->\n"
        f'  <section class="container section" aria-labelledby="{t["id"]}">\n'
        f'    <div class="sec-head">\n'
        f'      <h2 class="section-label" id="{t["id"]}">{t["label"]}</h2>\n'
        f'      <a class="feed-link" href="{feed_url(lang)}" type="application/atom+xml">{RSS_ICON}{fx(t["rss"])}</a>\n'
        f"    </div>\n"
        f'    <div class="posts">\n' + "\n".join(cards) + "\n    </div>\n"
        f'    <p class="feed-note no-print">{fx(t["note"])} <code>{feed}</code>. '
        f'<button type="button" class="feed-copy" data-copy="{feed}" data-done="{t["done"]}" hidden>{t["copy"]}</button></p>\n'
        f"    <script>\n"
        f"      // kopírování adresy kanálu do schránky; bez skriptu zůstane adresa k označení\n"
        f'      document.querySelectorAll(".feed-copy").forEach((b) => {{\n'
        f"        b.hidden = !navigator.clipboard;\n"
        f'        b.addEventListener("click", () => navigator.clipboard.writeText(b.dataset.copy).then(() => {{ b.textContent = b.dataset.done; }}, () => {{}}));\n'
        f"      }});\n"
        f"    </script>\n"
        f"  </section>\n  {HOME_END}")


def feed_head_link(s, lang):
    """<link rel="alternate" type="application/atom+xml"> do hlavičky (za hreflang x-default), jednou."""
    if 'type="application/atom+xml"' in s.split("</head>", 1)[0]:
        return s
    tag = f'<link rel="alternate" type="application/atom+xml" title="{attr(FEED[lang]["title"])}" href="{SITE}{feed_url(lang)}">'
    s, k = re.subn(r'(<link rel="alternate" hreflang="x-default"[^>]*>\n)', lambda m: m.group(1) + tag + "\n", s, count=1)
    check(k == 1, f"{lang}: stránka bez hreflang x-default, odkaz na kanál nevložen")
    return s


def refresh_feeds(root):
    """Kanál public/(en/|vi/)feed.xml, blok „Nejnovější články“ na úvodu a odkaz na kanál v hlavičkách."""
    public = root / "public"
    changed = []
    for lang in LANGS:
        items = articles(public, lang)
        path = public / feed_url(lang).lstrip("/")
        xml = atom(lang, items)
        if not path.exists() or path.read_text() != xml:
            path.write_text(xml)
            changed.append(path)
        index = public / ("index.html" if lang == "cs" else f"{lang}/index.html")
        pages = [index] + [page_file(public, a["url"]) for a in items]
        for p in pages:
            s = p.read_text()
            t = feed_head_link(s, lang)
            if p == index and check(HOME_START in t and HOME_END in t, f"{lang}: úvod bez značek {HOME_START} … {HOME_END}"):
                a, b = t.index(HOME_START), t.index(HOME_END) + len(HOME_END)
                t = t[:a] + home_block(lang, items) + t[b:]
            if t != s:
                p.write_text(t)
                changed.append(p)
    return changed


def plain(main_html, lang):
    """Text článku bez datumu v eyebrow a délky čtení, tisíce bez oddělovačů (18 000 = 18,000 = 18.000)."""
    m = re.sub(r'<p class="(eyebrow|byline)">.*?</p>', " ", main_html, flags=re.S)
    t = re.sub(r"\s+", " ", htmlmod.unescape(re.sub(r"<[^>]+>", " ", m)))
    t = re.sub(r"(?<![\d.,])\d{1,3}(?:[ \u00a0.,]\d{3})+(?![\d])", lambda x: re.sub(r"\D", "", x.group(0)), t)
    if lang == "vi":
        t = re.sub(r"tháng\s+\d+", " ", t, flags=re.I)  # měsíc číslem, česky a anglicky je slovem
    return t


def context(t, num, n=2):
    return ["…" + t[max(0, m.start() - 50):m.end() + 30].strip() + "…"
            for m in list(re.finditer(r"(?<!\d)" + num + r"(?!\d)", t))[:n]]


def check_numbers(mains):
    """Čísla, která jsou jen v některé jazykové verzi. Může jít o posun při překladu, nebo jen o jiný
    zápis (14:00 a 2 p.m., 90. léta a 1990s, 200 tisíc a 200,000): každé projít a rozhodnout."""
    texts = {l: plain(mains[l], l) for l in LANGS}
    cs = Counter(re.findall(r"\d+", texts["cs"]))
    diff = False
    for l in ("en", "vi"):
        other = Counter(re.findall(r"\d+", texts[l]))
        for num in sorted(set(other - cs) | set(cs - other), key=int):
            diff = True
            where, side = (l, "navíc") if other[num] > cs[num] else ("cs", "chybí")
            print(f"čísla {l}: {num} {side} (cs {cs[num]}×, {l} {other[num]}×): " + " | ".join(context(texts[where], num)))
    print("čísla: cs, en a vi se shodují" if not diff else
          "čísla: rozdíly výše projdi; jiný zápis je v pořádku, jiný údaj oprav")
    return not diff


def url_status(url):
    head = {"User-Agent": "Mozilla/5.0 (compatible; link-check)", "Accept": "text/html,*/*"}
    for method in ("HEAD", "GET"):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=head, method=method), timeout=20) as r:
                return r.status
        except urllib.error.HTTPError as e:
            if method == "GET":  # HEAD některé servery odmítají nebo vrací 404, rozhoduje GET
                return e.code
        except urllib.error.URLError as e:
            if "nodename" in str(e.reason) or "Name or service" in str(e.reason):
                return "DNS"  # doména neexistuje
            if method == "GET":
                return type(e.reason).__name__
        except Exception as e:  # noqa: BLE001
            if method == "GET":
                return type(e).__name__
    return "?"


def check_links(mains):
    """Odkazy na zdroje: nefunkční (404, neexistující doména) a ty, které robota nepustí (ověřit ručně)."""
    urls = sorted({u for m in mains.values() for u in re.findall(r'href="(https?://[^"]+)"', m)
                   if not u.startswith(SITE)})
    with ThreadPoolExecutor(8) as ex:
        res = dict(zip(urls, ex.map(url_status, (htmlmod.unescape(u) for u in urls))))
    bad = {u: c for u, c in res.items() if not (isinstance(c, int) and c < 400)}
    broken = {u: c for u, c in bad.items() if c in (404, 410, "DNS")}
    print(f"odkazy: {len(urls)} zdrojů, {len(urls) - len(bad)} v pořádku")
    for u, c in broken.items():
        print(f"  NEFUNGUJE ({c}): {u}")
    for u, c in bad.items():
        if u not in broken:
            print(f"  robota nepustí ({c}), ověř v prohlížeči: {u}")
    return not broken


# ----- Webmention: oznámení webům, na které článek odkazuje (https://www.w3.org/TR/webmention/) -----
# Spouští se až po nasazení článku: příjemce si článek sám stáhne a ověří, že na něj odkazuje.
# Oznamuje se jen z české verze (x-default), ať zdroj nedostane tři oznámení o jednom článku.
WM_UA = "IndigoStudio-Webmention/1.0 (+https://indigostudio.cz)"
WM_MAX = 1_000_000


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    # oznámení se posílá jen na nalezený endpoint, přesměrování POSTu se nenásleduje
    def redirect_request(self, *args, **kwargs):
        return None


class _EndpointParser(HTMLParser):
    """První <link> nebo <a> s rel="webmention" a atributem href (i prázdným) v pořadí dokumentu."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.href = None

    def handle_starttag(self, tag, attrs):
        if self.href is not None or tag not in ("a", "link"):
            return
        a = dict(attrs)
        if "webmention" in (a.get("rel") or "").lower().split() and a.get("href") is not None:
            self.href = a["href"]

    handle_startendtag = handle_starttag


class _LinkParser(HTMLParser):
    """Cizí odkazy uvnitř prvního <article> (bez reklamních rel="sponsored")."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.depth, self.done, self.links = 0, False, []

    def handle_starttag(self, tag, attrs):
        if self.done:
            return
        if tag == "article":
            self.depth += 1
        elif tag == "a" and self.depth:
            a = dict(attrs)
            if a.get("href") and "sponsored" not in (a.get("rel") or "").split():
                self.links.append(a["href"])

    def handle_endtag(self, tag):
        if tag == "article" and self.depth:
            self.depth -= 1
            self.done = self.depth == 0


def _public_host(url):
    host = (urllib.parse.urlsplit(url).hostname or "").lower()
    if not host or host == "localhost" or host.endswith((".localhost", ".local", ".internal")):
        return False
    try:
        ip = ipaddress.ip_address(host)
        return ip.is_global
    except ValueError:
        return "." in host


def wm_discover(target):
    """Endpoint pro Webmention cíle: nejdřív hlavička Link, pak HTML. → (endpoint | None, poznámka)"""
    req = urllib.request.Request(target, headers={"User-Agent": WM_UA, "Accept": "text/html, application/xhtml+xml;q=0.9, */*;q=0.1"})
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            final = r.geturl()
            for value in r.headers.get_all("Link") or []:
                for uri, params in re.findall(r"<([^>]*)>((?:\s*;\s*[^;,]+)*)", value):
                    rel = re.search(r'rel\s*=\s*"([^"]*)"|rel\s*=\s*([^\s;,]+)', params, re.I)
                    if rel and "webmention" in (rel.group(1) or rel.group(2) or "").lower().split():
                        return urllib.parse.urljoin(final, uri), "hlavička Link"
            ctype = r.headers.get_content_type()
            if ctype not in ("text/html", "application/xhtml+xml"):
                return None, ctype
            body = r.read(WM_MAX).decode(r.headers.get_content_charset() or "utf-8", errors="replace")
    except urllib.error.HTTPError as e:
        return None, f"HTTP {e.code}"
    except Exception as e:  # noqa: BLE001
        return None, type(e).__name__
    p = _EndpointParser()
    try:
        p.feed(body)
    except Exception:  # noqa: BLE001
        pass
    return (urllib.parse.urljoin(final, p.href), "HTML") if p.href is not None else (None, "bez endpointu")


def wm_send(endpoint, source, target):
    data = urllib.parse.urlencode({"source": source, "target": target}).encode()
    req = urllib.request.Request(endpoint, data=data, method="POST", headers={
        "User-Agent": WM_UA, "Content-Type": "application/x-www-form-urlencoded"})
    try:
        with urllib.request.build_opener(_NoRedirect).open(req, timeout=20) as r:
            return r.status, r.headers.get("Location") or ""
    except urllib.error.HTTPError as e:
        return e.code, e.read(300).decode("utf-8", "replace").strip()
    except Exception as e:  # noqa: BLE001
        return type(e).__name__, ""


def webmention(source, dry=False):
    """Pošle Webmention všem cizím webům, na které vede odkaz z <article> zveřejněného článku."""
    req = urllib.request.Request(source, headers={"User-Agent": WM_UA})
    with urllib.request.urlopen(req, timeout=20) as r:
        page = r.read().decode("utf-8", "replace")
    if 'class="h-entry"' not in page:
        print(f"pozor: {source} nemá značky h-entry, příjemci neuvidí autora a titulek")
    lp = _LinkParser()
    lp.feed(page)
    targets = []
    for href in lp.links:
        u = urllib.parse.urldefrag(urllib.parse.urljoin(source, href))[0]
        host = (urllib.parse.urlsplit(u).hostname or "").lower()
        if u.startswith(("http://", "https://")) and not host.endswith(("indigostudio.cz", "indg.cz")) and u not in targets:
            targets.append(u)
    with ThreadPoolExecutor(8) as ex:
        found = dict(zip(targets, ex.map(wm_discover, targets)))
    hits = {t: e for t, (e, _) in found.items() if e and _public_host(e)}
    print(f"{source}: {len(targets)} cizích odkazů, endpoint má {len(hits)}")
    for t, endpoint in hits.items():
        if dry:
            print(f"  endpoint {endpoint}  ← {t}")
            continue
        status, note = wm_send(endpoint, source, t)
        ok = isinstance(status, int) and 200 <= status < 300
        print(f"  {'OK' if ok else 'CHYBA'} {status} {t}" + (f"  ({note[:120]})" if note else ""))
    return hits


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("spec", nargs="?")
    ap.add_argument("--root", default=str(pathlib.Path(__file__).resolve().parents[3]))
    ap.add_argument("--log", default=str(pathlib.Path.home() / "zaznam-prace"))
    ap.add_argument("--kontrola", action="store_true",
                    help="nic nestaví: porovná čísla v cs/en/vi a ověří odkazy na zdroje")
    ap.add_argument("--feed", action="store_true",
                    help="jen přestaví kanál článků (feed.xml) a nejnovější články na úvodu")
    ap.add_argument("--webmention", nargs="+", metavar="ADRESA",
                    help="po nasazení: oznámí webům, na které zveřejněný článek odkazuje (česká adresa článku)")
    ap.add_argument("--nanecisto", action="store_true",
                    help="s --webmention jen najde endpointy, nic neposílá")
    a = ap.parse_args()

    if a.webmention:
        for url in a.webmention:
            webmention(url if url.startswith("http") else SITE + url, dry=a.nanecisto)
        return

    if a.feed:
        root = pathlib.Path(a.root).resolve()
        for p in refresh_feeds(root):
            print("upraveno:", p.relative_to(root))
        if problems:
            sys.exit("PROBLÉMY:\n - " + "\n - ".join(problems))
        print("OK: kanál článků a nejnovější články na úvodu")
        return

    if not a.spec:
        ap.error("chybí spec.json")
    specfile = pathlib.Path(a.spec).resolve()
    base = specfile.parent
    spec = json.loads(specfile.read_text())
    if a.kontrola:
        mains = {l: (base / spec["main"][l]).read_text() for l in LANGS}
        check_numbers(mains)
        sys.exit(0 if check_links(mains) else 1)
    missing = [k for k in NEED if k not in spec]
    if missing:
        sys.exit(f"spec.json: chybí {', '.join(missing)}")
    root = pathlib.Path(a.root).resolve()
    public = root / "public"
    new = spec["url"]
    en_slug, vi_slug = new["en"][len("/en"):], new["vi"][len("/vi"):]
    if not (new["en"].startswith("/en/") and new["vi"].startswith("/vi/") and en_slug == vi_slug):
        sys.exit("url: en a vi musí mít stejný anglický slug (/en/x, /vi/x)")
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", spec["date"]):
        sys.exit("date: formát RRRR-MM-DD")

    # předchozí (poslední) článek v menu: za něj přijde odkaz a je to i šablona stránky
    prev = {}
    for l in LANGS:
        items = article_menu(public, l)
        prev[l] = items[items.index(new[l]) - 1] if new[l] in items else items[-1]
    # jiná šablona (stejná kostra, jiné styly), např. "sablona": {"cs": "/platby", "en": "/en/payments", "vi": "/vi/payments"}
    tpl_url = spec.get("sablona") or prev
    print("za článek:", ", ".join(prev[l] for l in LANGS), "| šablona:", ", ".join(tpl_url[l] for l in LANGS))

    palce_on = (public / "palce.js").exists()
    css = (base / spec["css"]).read_text() if spec.get("css") else ""
    changed = []

    # 1. tři stránky článku
    for l in LANGS:
        tpl = page_file(public, tpl_url[l]).read_text()
        services = public / ("sluzby.html" if l == "cs" else f"{l}/services.html")
        # vlastní OG obrázek článku (scripts/og-clanky.mjs), jinak stejný jako ostatní stránky
        own = public / f"og-{new['cs'].strip('/')}{'' if l == 'cs' else '-' + l}.png"
        og = (f"https://indigostudio.cz/{own.name}" if own.exists() else
              re.search(r'<meta property="og:image" content="([^"]+)"', services.read_text()).group(1))
        out = build_page(l, spec, base, prev, tpl_url, tpl, og, palce_on, css)
        target = page_file(public, new[l])
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(out)
        changed.append(target)

    # 2. menu Články a patička všech stránek
    for path in sorted(public.rglob("*.html")):
        s = path.read_text()
        if "MENU-CLANKY:START" not in s or path in changed:
            continue
        l = lang_of(public, path)
        t = wire(s, prev[l], new[l], spec["label"][l])
        if t != s:
            path.write_text(t)
            changed.append(path)

    # 3. PAGES, sitemap, llms.txt, palce
    worker = root / "src/worker.js"
    s = worker.read_text()
    # hledat jen v PAGES: stejná cesta bývá i jinde (zkratka /starlink v SHORT_LINKS)
    pages_block = re.search(r"^const PAGES = \{\n.*?^\};", s, re.M | re.S)
    if check(pages_block, "src/worker.js: nenašel jsem PAGES") and f'"{new["cs"]}":' not in pages_block.group(0):
        m = re.search(r'^  "' + re.escape(prev["cs"]) + r'": "[^"]*",\n', s, re.M)
        if check(m, f"PAGES: chybí řádek {prev['cs']}"):
            s = s[:m.end()] + f'  // {spec["pages_comment"]}\n  "{new["cs"]}": "{en_slug}",\n' + s[m.end():]
            worker.write_text(s)
            changed.append(worker)

    sitemap = public / "sitemap.xml"
    s = sitemap.read_text()
    if f"<loc>{SITE}{new['cs']}</loc>" not in s:
        blocks, end = [], None
        for l in LANGS:
            m = re.search(r"  <url>\s*<loc>" + re.escape(SITE + prev[l]) + r"</loc>.*?</url>\n", s, re.S)
            if not check(m, f"sitemap: chybí {prev[l]}"):
                break
            b = m.group(0)
            for k in LANGS:
                b = b.replace(f'{SITE}{prev[k]}<', f'{SITE}{new[k]}<').replace(f'{SITE}{prev[k]}"', f'{SITE}{new[k]}"')
            blocks.append(re.sub(r"<lastmod>[^<]*</lastmod>", f"<lastmod>{spec['date']}</lastmod>", b))
            end = max(end or 0, m.end())
        if len(blocks) == 3:
            s = s[:end] + "".join(blocks) + s[end:]
            sitemap.write_text(s)
            changed.append(sitemap)

    llms = public / "llms.txt"
    s = llms.read_text()
    if f"({SITE}{new['cs']})" not in s:
        lines = s.splitlines(keepends=True)
        known = [SITE + u for u in article_menu(public, "cs") if u != new["cs"]]
        idx = [i for i, ln in enumerate(lines) if any(f"({u})" in ln for u in known)]
        line = spec["llms"].rstrip("\n") + "\n"
        if idx:
            lines.insert(idx[-1] + 1, line)
        else:
            lines.append(line)
        llms.write_text("".join(lines))
        changed.append(llms)

    palce_js = root / "src/palce.js"
    if palce_on and palce_js.exists():
        s = palce_js.read_text()
        if f'"{spec["palce"]}"' not in s:
            t = re.sub(r"(const ARTICLES = new Set\(\[[^\]]*)\]", lambda m: m.group(1) + f', "{spec["palce"]}"]', s, count=1)
            if check(t != s, "src/palce.js: nenašel jsem ARTICLES"):
                palce_js.write_text(t)
                changed.append(palce_js)

    # 4. Záznam práce (log.indg.cz): kopie hlavičky a patičky, jen cs/en, absolutní odkazy
    log = pathlib.Path(a.log).expanduser()
    for l, rel in (("cs", "public/index.html"), ("en", "public/en/index.html")):
        path = log / rel
        if not path.exists():
            print(f"pozor: {path} neexistuje, Záznam práce přeskakuji")
            continue
        s = path.read_text()
        t = wire(s, prev[l], new[l], spec["label"][l], prefix=SITE)
        if t != s:
            path.write_text(t)
            changed.append(path)

    # 5. kanál článků (Atom) a nejnovější články na úvodu
    changed += [p for p in refresh_feeds(root) if p not in changed]

    # kontrola: každá stránka s menu Články má na článek odkaz v menu i v patičce
    for path in sorted(public.rglob("*.html")):
        s = path.read_text()
        if "MENU-CLANKY:START" in s:
            u = new[lang_of(public, path)]
            check(f'class="nav-menu-link" href="{u}"' in menu_block(s), f"{path.relative_to(root)}: chybí v menu")
            f = s.find("<footer")
            check(f >= 0 and f'<a href="{u}"' in s[f:], f"{path.relative_to(root)}: chybí v patičce")

    for p in changed:
        try:
            print("upraveno:", p.relative_to(root))
        except ValueError:
            print("upraveno:", p)
    if problems:
        print("\nPROBLÉMY:")
        for p in problems:
            print(" -", p)
        sys.exit(1)
    print("\nOK: tři stránky, menu a patičky, PAGES, sitemap, llms.txt" + (", palce" if palce_on else "") + ", Záznam práce, kanál a úvod")


if __name__ == "__main__":
    main()
