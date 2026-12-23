"""
Builds the static pages of the site.

    python scripts/build.py

- index.html        page structure, and the Italian page at /     (rewritten in place)
- en/index.html     the English page at /en/
- privacy, cookie, note-legali (.html and en/)   from content/legal/*.html
- 404.html, sitemap.xml

Texts live in content/strings.json, one entry per key with "it" and "en". In index.html
an element asks for its text with data-i18n="key" (also data-i18n-ph for placeholders,
data-i18n-aria for aria-label, data-i18n-alt for alt). Crawlers and visitors without
JavaScript get complete, language-specific pages, and css/js links carry a version made
from the file contents, so a deploy never mixes old and new files.

Only the Python standard library is needed. Run it after changing texts, css or js.
"""

import hashlib
import html
import itertools
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BASE = "https://onlyg4bb0.github.io/GabrielLazzara/"
PAGE_URL = {"it": BASE, "en": BASE + "en/"}
UPDATED = "2026-12-23"
OG_IMAGE = {"it": BASE + "assets/og-image.jpg", "en": BASE + "assets/og-image-en.jpg"}
EMAIL = "gabrielelazzara67@gmail.com"
SAME_AS = [
    "https://github.com/OnlyG4BB0",
    "https://www.instagram.com/gabriel_lazzara_/",
    "https://www.youtube.com/@ONLY_G4BB0",
]

SEO = {
    "it": {
        "title": "Gabriel Lazzara · Web Developer e Sviluppatore Web a Palermo",
        "description": "Web developer a Palermo: siti, landing page e web app veloci, multilingua e ottimizzati per Google. Guarda i progetti e richiedi un preventivo senza impegno.",
        "og_title": "Gabriel Lazzara · Web Developer a Palermo",
        "og_description": "Siti web, landing page e web app su misura. Progetti veri da provare nel browser, dal noleggio barche ai giochi in 3D.",
        "og_alt": "Il nome Gabriel Lazzara su carta viola, con una volpe origami di cristallo che ne piega le lettere",
        "locale": "it_IT",
        "locale_alt": "en_US",
        "in_language": "it-IT",
        "job_title": "Web Developer e sviluppatore full-stack",
        "person_description": "Web developer e sviluppatore full-stack a Palermo: siti professionali, landing page e web app con SEO tecnica, multilingua e messa online.",
        "business_name": "Gabriel Lazzara — Sviluppo Web",
        "business_description": "Creazione di siti web, landing page e web app a Palermo e da remoto in tutta Italia: SEO tecnica, dati strutturati, siti multilingua, velocità e messa online.",
        "region": "Sicilia",
        "country": "Italia",
        "projects_name": "Progetti di Gabriel Lazzara",
        "services_name": "Servizi di sviluppo web",
    },
    "en": {
        "title": "Gabriel Lazzara · Full-Stack Web Developer in Palermo, Italy",
        "description": "Full-stack web developer in Palermo, Italy: fast, multilingual websites, landing pages and web apps, optimized for Google. See the work and get a quote.",
        "og_title": "Gabriel Lazzara · Full-Stack Web Developer, Palermo",
        "og_description": "Custom websites, landing pages and web apps. Real projects to try in your browser, from boat rental to 3D games.",
        "og_alt": "The name Gabriel Lazzara on violet paper, with a crystal origami fox bending its letters",
        "locale": "en_US",
        "locale_alt": "it_IT",
        "in_language": "en",
        "job_title": "Full-stack web developer",
        "person_description": "Full-stack web developer in Palermo, Italy: business websites, landing pages and web apps with technical SEO, multilingual delivery and launch.",
        "business_name": "Gabriel Lazzara — Web Development",
        "business_description": "Websites, landing pages and web apps from Palermo and remotely across Italy: technical SEO, structured data, multilingual sites, speed and launch.",
        "region": "Sicily",
        "country": "Italy",
        "projects_name": "Projects by Gabriel Lazzara",
        "services_name": "Web development services",
    },
}

GH = "https://github.com/OnlyG4BB0/"
PAGES = "https://onlyg4bb0.github.io/"
FREE = {"offers": {"@type": "Offer", "price": "0", "priceCurrency": "EUR"}}
# Google wants ratings on a SoftwareApplication or WebApplication. There are none here, so a tool is a CreativeWork
TOOL = {"isAccessibleForFree": True}
# Built but not published: their address is the sheet that shows them
UNSEEN = {"creativeWorkStatus": "Not published yet"}
GAME = {**FREE, "applicationCategory": "GameApplication", "operatingSystem": "Web browser", "gamePlatform": "Web browser"}

# name, url, text key, image, schema.org type, extra properties
PROJECTS = [
    ("Rent Boat Mondello", "https://rentboatmondello.it", "rb_desc", "assets/work/rent-boat.jpg", "WebSite", {}),
    ("Giò bags", BASE + "#demos", "gb_desc", "assets/work/gio-bags.jpg", "CreativeWork", UNSEEN),
    ("Bobertbot", BASE + "#demos", "bb_desc", "assets/work/bobertbot.jpg", "CreativeWork", UNSEEN),
    ("TeaAmo Palermo", PAGES + "teaamo-palermo/", "ta_desc", "assets/work/teaamo.jpg", "WebSite", {}),
    ("BLOCKSTRIKE", PAGES + "blockstrike/", "bs_desc", "assets/work/blockstrike.jpg", "VideoGame", GAME),
    ("Only Ball", PAGES + "onlyball/", "ob_desc", "assets/work/onlyball.jpg", "VideoGame", GAME),
    ("Video 3D Studio", GH + "video-3d-studio", "v3_desc", "assets/projects/video-3d-studio/cover.jpg", "SoftwareSourceCode", {"codeRepository": GH + "video-3d-studio", "license": "https://opensource.org/license/mit"}),
    ("GTA San Andreas Ultimate Edition", PAGES + "gta-san-andreas-ultimate-edition/", "gta_desc", "assets/projects/gta-sa-ultimate-edition.jpg", "CreativeWork", TOOL),
    ("Botanical", PAGES + "botanical-point-lines/", "bo_desc", "assets/work/botanical.jpg", "CreativeWork", TOOL),
    ("Liquid Cube", PAGES + "LiquidCube/", "lc_desc", "assets/work/liquid-cube.jpg", "VideoGame", GAME),
    ("ColorBlast", PAGES + "ColorBlast/", "cb_desc", "assets/work/colorblast.jpg", "VideoGame", GAME),
    ("Weatherflow", PAGES + "WeatherFlow/", "wf_desc", "assets/work/weatherflow.jpg", "CreativeWork", TOOL),
    ("Liquid Taskbar", GH + "liquid-taskbar", "lt_desc", "assets/work/liquid-taskbar.jpg", "SoftwareSourceCode", {"codeRepository": GH + "liquid-taskbar"}),
    ("ReceiptVault", GH + "ReceiptVault", "rv_desc", None, "SoftwareSourceCode", {"codeRepository": GH + "ReceiptVault"}),
    ("Luxury Sofà", GH + "Luxury-Sof-", "ls_desc", None, "SoftwareSourceCode", {"codeRepository": GH + "Luxury-Sof-"}),
]

KNOWS_ABOUT = [
    "Web development", "Full-stack development", "JavaScript", "TypeScript", "React",
    "Python", "PHP", "MySQL", "Three.js", "WebGL", "Tailwind CSS", "Technical SEO",
    "Local SEO", "Schema.org", "Multilingual websites", "Web performance", "Docker",
]

LEGAL = ["privacy", "cookie", "note-legali"]
LEGAL_UPDATED = {"it": "Ultimo aggiornamento: 22 dicembre 2026", "en": "Last updated: 22 December 2026"}


# ---------- Small HTML helpers ----------

def esc(value):
    return html.escape(value, quote=True)


def plain(fragment):
    """HTML fragment to plain text."""
    text = re.sub(r"</li>\s*<li>", "; ", fragment)
    text = re.sub(r"<[^>]+>", "", re.sub(r"<br\s*/?>", " ", text))
    return re.sub(r"\s+", " ", html.unescape(text)).strip()


def replace_inner(source, attr, key, new_inner):
    """Replace the inner HTML of every element carrying attr="key"."""
    start_re = re.compile(r'<([a-zA-Z][\w-]*)\b[^>]*\s%s="%s"[^>]*>' % (re.escape(attr), re.escape(key)))
    pos = 0
    while True:
        m = start_re.search(source, pos)
        if not m:
            return source
        tag = m.group(1).lower()
        tag_re = re.compile(r"<(/?)%s\b[^>]*>" % tag, re.IGNORECASE)
        depth, i, end = 1, m.end(), None
        while depth:
            t = tag_re.search(source, i)
            if not t:
                raise ValueError(f"Unclosed <{tag}> for {attr}={key}")
            depth += -1 if t.group(1) else 1
            i = t.end()
            if depth == 0:
                end = t.start()
        source = source[: m.end()] + new_inner + source[end:]
        pos = m.end() + len(new_inner)


def set_attr_on(source, marker, attr, texts):
    """For every tag with marker="key", set attr to the text of that key."""
    def sub(m):
        tag = m.group(0)
        value = esc(plain(texts[re.search(r'\s%s="([^"]+)"' % re.escape(marker), tag).group(1)]))
        if re.search(r'\s%s="[^"]*"' % re.escape(attr), tag):
            return re.sub(r'(\s%s=")[^"]*(")' % re.escape(attr), lambda a: a.group(1) + value + a.group(2), tag, count=1)
        return f'{tag[:-1]} {attr}="{value}">'
    return re.sub(r'<[a-zA-Z][^>]*\s%s="[^"]+"[^>]*>' % re.escape(marker), sub, source)


# ---------- Versions of css and js ----------

def version(path):
    return hashlib.sha256((ROOT / path).read_bytes().replace(b"\r\n", b"\n")).hexdigest()[:8]


def stamp(source, up):
    """Content-based ?v= on css and js, and an import map so modules import the same versions."""
    source = re.sub(r'((?:href|src)="[^"]*?)((?:css|js)/[\w.-]+\.(?:css|js))(?:\?v=[\w]*)?"',
                    lambda m: f'{m.group(1)}{m.group(2)}?v={version(m.group(2))}"', source)
    modules = {f"{up}js/{p.name}": f"{up}js/{p.name}?v={version('js/' + p.name)}" for p in sorted((ROOT / "js").glob("*.js"))}
    tag = f'<script type="importmap">{json.dumps({"imports": modules}, separators=(",", ":"))}</script>'
    return re.sub(r'<script type="importmap">.*?</script>', lambda _: tag, source, flags=re.S)


# ---------- Structured data and head ----------

def json_ld(lang, t):
    seo = SEO[lang]
    page = PAGE_URL[lang]
    services = [{
        "@type": "Offer",
        "itemOffered": {
            "@type": "Service",
            "name": plain(t[f"srv{n}_title"]),
            "description": plain(t[f"srv{n}_desc"]),
            "provider": {"@id": BASE + "#business"},
            "areaServed": {"@type": "Country", "name": seo["country"]},
        },
    } for n in range(1, 5)]
    faq = [{
        "@type": "Question",
        "name": plain(t[f"faq_q{n}"]),
        "acceptedAnswer": {"@type": "Answer", "text": plain(t[f"faq_a{n}"])},
    } for n in range(1, 20) if f"faq_q{n}" in t]
    address = {"@type": "PostalAddress", "addressLocality": "Palermo", "addressRegion": seo["region"], "addressCountry": "IT"}

    def project(i, entry):
        name, url, key, image, kind, extra = entry
        what = [t[k] for k in (key.replace("_desc", "_sub"), key.replace("_desc", "_state"), key) if k in t]
        item = {"@type": kind, "name": name, "url": url, "description": plain(" ".join(what)), "author": {"@id": BASE + "#person"}, **extra}
        if image:
            item["image"] = BASE + image
        return {"@type": "ListItem", "position": i, "item": item}

    graph = [
        {
            "@type": "WebSite",
            "@id": BASE + "#website",
            "url": BASE,
            "name": "Gabriel Lazzara",
            "alternateName": "Gabriel Lazzara Portfolio",
            "inLanguage": ["it-IT", "en"],
            "publisher": {"@id": BASE + "#person"},
        },
        {
            "@type": "ProfilePage",
            "@id": page + "#webpage",
            "url": page,
            "name": seo["title"],
            "description": seo["description"],
            "inLanguage": seo["in_language"],
            "isPartOf": {"@id": BASE + "#website"},
            "about": {"@id": BASE + "#person"},
            "mainEntity": {"@id": BASE + "#person"},
            "primaryImageOfPage": {"@type": "ImageObject", "url": OG_IMAGE[lang], "width": 1200, "height": 630},
            "dateModified": f"{UPDATED}T08:00:00+01:00",
            "hasPart": [{"@id": page + "#faq"}, {"@id": page + "#projects"}],
        },
        {
            "@type": "Person",
            "@id": BASE + "#person",
            "name": "Gabriel Lazzara",
            "url": BASE,
            "image": BASE + "assets/logo-pfp-1024.png",
            "jobTitle": seo["job_title"],
            "description": seo["person_description"],
            "email": f"mailto:{EMAIL}",
            "address": address,
            "homeLocation": {"@type": "Place", "name": "Palermo"},
            "knowsAbout": KNOWS_ABOUT,
            "knowsLanguage": ["it", "en"],
            "sameAs": SAME_AS,
        },
        {
            "@type": "ProfessionalService",
            "@id": BASE + "#business",
            "name": seo["business_name"],
            "url": page,
            "image": OG_IMAGE["it"],
            "logo": BASE + "assets/icon-512.png",
            "description": seo["business_description"],
            "founder": {"@id": BASE + "#person"},
            "email": EMAIL,
            "address": address,
            "geo": {"@type": "GeoCoordinates", "latitude": 38.1157, "longitude": 13.3615},
            "areaServed": [
                {"@type": "City", "name": "Palermo"},
                {"@type": "AdministrativeArea", "name": seo["region"]},
                {"@type": "Country", "name": seo["country"]},
            ],
            "knowsLanguage": ["it", "en"],
            "sameAs": SAME_AS,
            "hasOfferCatalog": {"@type": "OfferCatalog", "name": seo["services_name"], "itemListElement": services},
        },
        {
            "@type": "ItemList",
            "@id": page + "#projects",
            "name": seo["projects_name"],
            "itemListElement": [project(i, p) for i, p in enumerate(PROJECTS, 1)],
        },
        {"@type": "FAQPage", "@id": page + "#faq", "inLanguage": seo["in_language"], "mainEntity": faq},
    ]
    return json.dumps({"@context": "https://schema.org", "@graph": graph}, ensure_ascii=False, separators=(",", ":"))


def seo_block(lang, t):
    seo = SEO[lang]
    lines = [
        f"<title>{esc(seo['title'])}</title>",
        f'<meta name="description" content="{esc(seo["description"])}">',
        '<meta name="author" content="Gabriel Lazzara">',
        '<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">',
        '<meta name="google-site-verification" content="lyymIbVzK7B49E-pzw095UFG74sf_Gn6T4G6rZdV860">',
        '<meta name="geo.region" content="IT-PA">',
        '<meta name="geo.placename" content="Palermo">',
        '<meta name="geo.position" content="38.1157;13.3615">',
        '<meta name="ICBM" content="38.1157, 13.3615">',
        f'<link rel="canonical" href="{PAGE_URL[lang]}">',
        f'<link rel="alternate" hreflang="it" href="{PAGE_URL["it"]}">',
        f'<link rel="alternate" hreflang="en" href="{PAGE_URL["en"]}">',
        f'<link rel="alternate" hreflang="x-default" href="{PAGE_URL["it"]}">',
        *[f'<link rel="me" href="{u}">' for u in SAME_AS],
        f'<link rel="sitemap" type="application/xml" title="Sitemap" href="{BASE}sitemap.xml">',
        f'<link rel="author" href="{BASE}humans.txt">',
        f'<link rel="manifest" href="{BASE}site.webmanifest">',
        f'<link rel="apple-touch-icon" sizes="180x180" href="{BASE}apple-touch-icon.png">',
        '<meta property="og:type" content="profile">',
        '<meta property="og:site_name" content="Gabriel Lazzara">',
        f'<meta property="og:title" content="{esc(seo["og_title"])}">',
        f'<meta property="og:description" content="{esc(seo["og_description"])}">',
        f'<meta property="og:url" content="{PAGE_URL[lang]}">',
        f'<meta property="og:locale" content="{seo["locale"]}">',
        f'<meta property="og:locale:alternate" content="{seo["locale_alt"]}">',
        f'<meta property="og:image" content="{OG_IMAGE[lang]}">',
        '<meta property="og:image:type" content="image/jpeg">',
        '<meta property="og:image:width" content="1200">',
        '<meta property="og:image:height" content="630">',
        f'<meta property="og:image:alt" content="{esc(seo["og_alt"])}">',
        '<meta property="profile:first_name" content="Gabriel">',
        '<meta property="profile:last_name" content="Lazzara">',
        '<meta name="twitter:card" content="summary_large_image">',
        f'<meta name="twitter:title" content="{esc(seo["og_title"])}">',
        f'<meta name="twitter:description" content="{esc(seo["og_description"])}">',
        f'<meta name="twitter:image" content="{OG_IMAGE[lang]}">',
        f'<meta name="twitter:image:alt" content="{esc(seo["og_alt"])}">',
        f'<script type="application/ld+json">\n{json_ld(lang, t)}\n    </script>',
    ]
    return "\n".join("    " + line for line in lines)


# ---------- The two home pages ----------

def language_link(source, lang):
    """The IT/EN switch is a real link to the other page, for when scripts are off."""
    other = "en" if lang == "it" else "it"
    href = "./en/" if lang == "it" else "./"
    source = re.sub(r'(<a class="lang[^>]*?) href="[^"]*" hreflang="\w+"', rf'\1 href="{href}" hreflang="{other}"', source)
    return re.sub(r'<b class="sr-only" lang="\w+"', f'<b class="sr-only" lang="{other}"', source)


def render(source, lang, strings):
    t = {k: v[lang] for k, v in strings.items() if not k.startswith("_")}
    out = source

    for key in sorted(set(re.findall(r'\sdata-i18n="([^"]+)"', out))):
        if key not in t:
            sys.exit(f"content/strings.json has no text for data-i18n=\"{key}\"")
        out = replace_inner(out, "data-i18n", key, t[key])
    for marker, attr in (("data-i18n-ph", "placeholder"), ("data-i18n-aria", "aria-label"), ("data-i18n-alt", "alt")):
        out = set_attr_on(out, marker, attr, t)

    out = re.sub(r'<html lang="[^"]*" data-lang="[^"]*"', f'<html lang="{lang}" data-lang="{lang}"', out, count=1)
    out = language_link(out, lang)
    runtime = json.dumps(strings["_runtime"][lang], ensure_ascii=False, separators=(",", ":"))
    out = re.sub(r'(<script type="application/json" id="ui-strings">).*?(</script>)', lambda m: m.group(1) + runtime + m.group(2), out, flags=re.S)
    out = re.sub(
        r"(<!-- seo:start[^>]*-->)\n.*?\n?(\s*<!-- seo:end -->)",
        lambda m: m.group(1) + "\n" + seo_block(lang, t) + "\n" + m.group(2).lstrip("\n"),
        out, count=1, flags=re.S,
    )
    if lang == "en":
        out = climb(out)
    return stamp(out, "../" if lang == "en" else "./")


def climb(source):
    """/en/ lives one level down: paths go back up to the root, except to pages that also exist in /en/."""
    legal = "|".join(LEGAL)
    source = re.sub(rf'((?:href|src|data-clip|data-loop)=")\./(?!(?:{legal})\.html|en/)', r"\1../", source)
    source = re.sub(r'srcset="[^"]*"', lambda m: re.sub(r"(?<![.\w])\./", "../", m.group(0)), source)
    return source


def check(page, name):
    """Accessible names must come from strings.json, or one language would keep the other's labels."""
    for tag in re.findall(r"<[a-zA-Z][^>]*>", page):
        for attr, marker in (("aria-label", "data-i18n-aria"), ("placeholder", "data-i18n-ph"), ("alt", "data-i18n-alt")):
            m = re.search(rf'\s{attr}="([^"]+)"', tag)
            if m and marker not in tag:
                sys.exit(f'{name}: {attr}="{m.group(1)}" is written by hand, use {marker}')


# ---------- Legal pages and 404 ----------

def shell(source_index, lang, title, head, body, up):
    """Head, sprite, header and consent of index.html around another page's content."""
    part = lambda pattern: re.search(pattern, source_index, re.S).group(0)
    boot = part(r"    <script>\s*\(function \(root\).*?</script>")
    sprite = part(r'    <svg width="0" height="0".*?</svg>')
    skip = part(r'    <a class="skip".*?</a>')
    brand = part(r'<a class="brand".*?</a>').replace('href="#hero"', f'href="{up}"')
    themebtn = part(r'<button class="round theme-btn.*?</button>')
    consent = part(r'    <section class="consent.*?</section>')
    return f"""<!DOCTYPE html>
<html lang="{lang}" data-lang="{lang}">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <meta name="theme-color" content="#0f0a1e">
    <title>{esc(title)}</title>
{head}
    <link rel="icon" type="image/png" sizes="48x48" href="{BASE}favicon-48.png">
    <script type="importmap"></script>
{boot}
    <link rel="preload" href="{up}assets/fonts/mona-sans-wide.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="preload" href="{up}assets/fonts/mona-sans-text.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="stylesheet" href="{up}css/site.css">
</head>

<body>
{sprite}

{skip}

    <header class="nav">
        <div class="wrap nav-bar glass" data-lens="14 20 1">
            {brand}
            <div class="nav-actions">
                {themebtn}
                <!-- lang -->
            </div>
        </div>
    </header>

{consent}

{body}

    <script type="module" src="{up}js/legal.js"></script>
</body>

</html>
"""


def readable_table(match):
    """On a phone the rows become small cards: every cell carries its column name, and the roles keep it a table."""
    table = match.group(0)
    heads = re.findall(r"<th>(.*?)</th>", table)
    table = table.replace("<table>", '<table role="table">').replace("<thead><tr>", '<thead role="rowgroup"><tr role="row">').replace("<tbody>", '<tbody role="rowgroup">')
    table = table.replace("<th>", '<th role="columnheader" scope="col">').replace("<tr><td>", '<tr role="row"><td>')
    names = itertools.cycle(heads)
    return re.sub(r"<td>", lambda _: f'<td role="cell" data-label="{next(names)}">', table)


def legal_page(source_index, name, lang, strings):
    t = {k: v[lang] for k, v in strings.items() if not k.startswith("_")}
    text = (ROOT / "content/legal" / f"{name}.{lang}.html").read_text(encoding="utf-8")
    meta = dict(re.findall(r"<!-- (title|description): (.*?) -->", text))
    sections = re.sub(r"<table>.*?</table>", readable_table, re.sub(r"<!--.*?-->\n?", "", text).strip(), flags=re.S)
    up = "./" if lang == "it" else "../"
    url = {"it": f"{BASE}{name}.html", "en": f"{BASE}en/{name}.html"}
    head = "\n".join([
        f'    <meta name="description" content="{esc(meta["description"])}">',
        '    <meta name="robots" content="index, follow">',
        f'    <link rel="canonical" href="{url[lang]}">',
        *[f'    <link rel="alternate" hreflang="{code}" href="{url[l]}">' for code, l in (("it", "it"), ("en", "en"), ("x-default", "it"))],
        # Old addresses of the English texts
        *([f"    <script>if (new URLSearchParams(location.search).get('lang') === 'en') location.replace('./en/{name}.html');</script>"] if lang == "it" else []),
    ])
    indent = lambda block, n: "\n".join(" " * n + line if line else "" for line in block.split("\n"))
    links = "\n".join(f'            <a href="./{n}.html"{" aria-current=" + chr(34) + "page" + chr(34) if n == name else ""}>{t[k]}</a>' for n, k in zip(LEGAL, ("footer_privacy", "footer_cookie", "footer_imprint")))
    body = f"""    <main class="doc" id="main">
        <div class="wrap">
            <h1>{meta["title"]}</h1>
            <p class="updated">{LEGAL_UPDATED[lang]}</p>

{indent(sections, 12)}
        </div>
    </main>

    <footer class="doc-foot">
        <nav class="wrap" aria-label="{esc(t["footer_legal"])}">
{links}
            <button type="button" class="link" data-open-consent>{t["footer_prefs"]}</button>
        </nav>
    </footer>"""
    home = "./" if lang == "it" else "./"
    page = shell(source_index, lang, f'{meta["title"]} | Gabriel Lazzara', head, body, home)
    if lang == "en":
        page = page.replace('href="./assets', 'href="../assets').replace('href="./css', 'href="../css').replace('src="./js', 'src="../js')
    other = ("./en/" if lang == "it" else "../") + name + ".html"
    lang_link = re.search(r'<a class="lang.*?</a>', source_index, re.S).group(0)
    lang_link = re.sub(r' href="[^"]*" hreflang="\w+" data-lang-link data-lang-toggle', f' href="{other}" hreflang="{"en" if lang == "it" else "it"}"', lang_link)
    lang_link = re.sub(r'<b class="sr-only".*?</b>', f'<b class="sr-only" lang="{"en" if lang == "it" else "it"}">{t["lang_switch"]}</b>', lang_link)
    page = page.replace("<!-- lang -->", lang_link)
    # Texts of the shared parts
    for key in set(re.findall(r'\sdata-i18n="([^"]+)"', page)):
        page = replace_inner(page, "data-i18n", key, t[key])
    page = set_attr_on(page, "data-i18n-aria", "aria-label", t)
    return stamp(re.sub(r'\sdata-i18n(?:-aria)?="[^"]*"', "", page), up)


def not_found(source_index):
    """Served by GitHub Pages for any missing address, so every path is absolute."""
    root = "/GabrielLazzara/"
    body = f"""    <main class="wrap lost" id="main">
        <svg viewBox="0 0 84 76" aria-hidden="true"><use href="#fox"/></svg>
        <h1>Foglio bianco</h1>
        <p class="lead">Questa pagina non esiste, o è stata spostata.<br><span lang="en">This page does not exist, or has moved.</span></p>
        <a class="btn glass glass-violet" href="{root}">Torna al portfolio</a>
    </main>"""
    head = f'    <meta name="robots" content="noindex, follow">\n    <link rel="canonical" href="{BASE}">'
    page = shell(source_index, "it", "Pagina non trovata | Gabriel Lazzara", head, body, "./").replace("<!-- lang -->", "")
    page = re.sub(r'((?:href|src)=")\./', rf"\1{root}", page)
    page = re.sub(r'    <section class="consent.*?</section>\n+', "", page, flags=re.S)
    return stamp(re.sub(r'\sdata-i18n(?:-aria)?="[^"]*"', "", page), root)


def sitemap():
    def entry(loc, alternates, images=()):
        links = "\n".join(f'    <xhtml:link rel="alternate" hreflang="{c}" href="{u}"/>' for c, u in alternates)
        pics = "".join(f"\n    <image:image><image:loc>{BASE}{i}</image:loc></image:image>" for i in images)
        return f"  <url>\n    <loc>{loc}</loc>\n    <lastmod>{UPDATED}</lastmod>\n{links}{pics}\n  </url>"

    def pair(it, en):
        return [("it", it), ("en", en), ("x-default", it)]

    images = [p[3] for p in PROJECTS if p[3]]
    urls = [entry(PAGE_URL[l], pair(PAGE_URL["it"], PAGE_URL["en"]), [OG_IMAGE[l].removeprefix(BASE)] + images) for l in ("it", "en")]
    for name in LEGAL:
        both = pair(f"{BASE}{name}.html", f"{BASE}en/{name}.html")
        urls += [entry(both[0][1], both), entry(both[1][1], both)]
    return f"""<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
{chr(10).join(urls)}
</urlset>
"""


def write(path, text):
    target = ROOT / path
    target.parent.mkdir(exist_ok=True)
    target.write_text(text, encoding="utf-8", newline="\n")


def main():
    strings = json.loads((ROOT / "content/strings.json").read_text(encoding="utf-8"))
    source = (ROOT / "index.html").read_text(encoding="utf-8")
    if "<!-- seo:start" not in source:
        sys.exit("index.html is missing the <!-- seo:start --> marker")

    unused = [k for k in strings if not k.startswith("_") and not re.search(rf'data-i18n(?:-\w+)?="{k}"', source)]
    if unused:
        print("Texts not used in index.html:", ", ".join(unused))

    home = render(source, "it", strings)
    check(home, "index.html")
    write("index.html", home)
    write("en/index.html", render(home, "en", strings))
    for name in LEGAL:
        write(f"{name}.html", legal_page(home, name, "it", strings))
        write(f"en/{name}.html", legal_page(home, name, "en", strings))
    write("404.html", not_found(home))
    write("sitemap.xml", sitemap())

    missing = sorted({p[3] for p in PROJECTS if p[3] and not (ROOT / p[3]).exists()})
    if missing:
        print("Images still missing:", ", ".join(missing))
    print("Built / and /en/, the legal pages, 404.html and sitemap.xml")


if __name__ == "__main__":
    main()
