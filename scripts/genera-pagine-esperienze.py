#!/usr/bin/env python3
"""Genera le pagine statiche delle esperienze pubbliche.

Uso, dalla radice del repo:
  python3 -m http.server 8765
  python3 scripts/genera-pagine-esperienze.py

Legge esperienze.json e apre esperienza.html?id=... in Chrome (Playwright),
così ogni pagina ha lo stesso HTML che la scheda attuale costruisce con app.js.
Scrive esperienze/<slug>/index.html, aggiorna l'elenco statico dell'archivio,
la sitemap e i redirect 301 da esperienza.html?id=.

Lo slug è l'id pubblico dell'esperienza: è già leggibile, unico e stabile.
Netlify non esegue questo script (build command vuoto): le pagine generate
sono versionate nel repo e vanno rigenerate quando cambiano esperienze.json o app.js.
"""
from __future__ import annotations

import html
import json
import re
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BASE = "http://127.0.0.1:8777"
SITE = "https://stradadeibambini.it"
GENERIC_OG = f"{SITE}/og-image-2026-11.jpg"
COM_SLUG = {
    "Siracusa": "siracusa",
    "Salento": "salento",
    "Salento · Il paesaggio che sono io": "salento",
    "Valdobbiadene": "valdobbiadene",
    "Druento": "druento",
    "Via Francigena · Salento": "salento",
    "Grado": "grado",
}
COM_NOME = {
    "Salento · Il paesaggio che sono io": "Salento",
    "Via Francigena · Salento": "Salento",
}


def esc(s: str) -> str:
    return html.escape(s or "", quote=True)


def slug_ok(s: str) -> bool:
    return bool(re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", s))


def descrizione_meta(testo: str) -> str:
    t = re.sub(r"\s+", " ", testo or "").strip()
    if len(t) <= 160:
        return t
    taglio = t[:157].rsplit(" ", 1)[0].rstrip(" ,;:")
    return taglio + "…"


def foto_og(e: dict) -> str:
    foto = e.get("foto") or []
    if isinstance(foto, str):
        foto = [foto]
    for f in foto:
        if isinstance(f, str) and f.strip():
            f = f.strip()
            if f.startswith("http"):
                return f
            return SITE + "/" + f.lstrip("/")
    return GENERIC_OG


def absolutize(doc: str) -> str:
    def repl(m):
        attr, quote, url = m.group(1), m.group(2), m.group(3)
        if not url or url.startswith(("/", "#", "http://", "https://", "mailto:", "data:", "tel:", "javascript:")):
            return m.group(0)
        return f"{attr}={quote}/{url}{quote}"

    return re.sub(r"\b(href|src|poster)=([\"'])([^\"']*)\2", repl, doc)


def set_attr_meta(doc: str, pattern: str, value: str) -> str:
    nuovo, n = re.subn(pattern, value, doc, count=1)
    if n != 1:
        raise SystemExit(f"meta non trovato: {pattern}")
    return nuovo


def jsonld(e: dict, url: str, image: str, desc: str) -> str:
    com = e.get("community") or ""
    nome_com = COM_NOME.get(com, com)
    slug = COM_SLUG.get(com)
    crumbs = [{"@type": "ListItem", "position": 1, "name": "Archivio", "item": f"{SITE}/archivio.html"}]
    pos = 2
    if slug:
        crumbs.append({
            "@type": "ListItem",
            "position": pos,
            "name": nome_com,
            "item": f"{SITE}/comunita/{slug}.html",
        })
        pos += 1
    crumbs.append({"@type": "ListItem", "position": pos, "name": e["titolo"], "item": url})
    risorsa = {
        "@type": "LearningResource",
        "@id": url + "#esperienza",
        "name": e["titolo"],
        "description": desc,
        "url": url,
        "inLanguage": "it",
        "image": image,
        "isPartOf": {"@id": f"{SITE}/#website"},
        "provider": {
            "@type": "Organization",
            "name": "La Strada dei Bambini",
            "url": f"{SITE}/",
        },
    }
    if nome_com:
        risorsa["about"] = nome_com
    grafo = {
        "@context": "https://schema.org",
        "@graph": [
            {"@type": "BreadcrumbList", "itemListElement": crumbs},
            risorsa,
        ],
    }
    testo = json.dumps(grafo, ensure_ascii=False, separators=(", ", ": "))
    testo = testo.replace("<", "\\u003c")
    return f'<script type="application/ld+json">{testo}</script>'


def prepara(doc: str, e: dict) -> str:
    slug = e["id"]
    url = f"{SITE}/esperienze/{slug}/"
    titolo = f"{e['titolo']} · La Strada dei Bambini"
    desc = descrizione_meta(e.get("descrizione") or e.get("sottotitolo") or e["titolo"])
    image = foto_og(e)
    generica = image == GENERIC_OG

    doc = re.sub(r"<title>.*?</title>", f"<title>{esc(titolo)}</title>", doc, count=1, flags=re.S)
    doc = set_attr_meta(doc, r'<link rel="canonical" href="[^"]*">', f'<link rel="canonical" href="{esc(url)}">')
    doc = set_attr_meta(doc, r'<meta name="description" content="[^"]*">', f'<meta name="description" content="{esc(desc)}">')
    doc = set_attr_meta(doc, r'<meta property="og:title" content="[^"]*">', f'<meta property="og:title" content="{esc(titolo)}">')
    doc = set_attr_meta(doc, r'<meta property="og:description" content="[^"]*">', f'<meta property="og:description" content="{esc(desc)}">')
    doc = set_attr_meta(doc, r'<meta property="og:url" content="[^"]*">', f'<meta property="og:url" content="{esc(url)}">')
    doc = set_attr_meta(doc, r'<meta property="og:image" content="[^"]*">', f'<meta property="og:image" content="{esc(image)}">')
    doc = set_attr_meta(doc, r'<meta name="twitter:title" content="[^"]*">', f'<meta name="twitter:title" content="{esc(titolo)}">')
    doc = set_attr_meta(doc, r'<meta name="twitter:description" content="[^"]*">', f'<meta name="twitter:description" content="{esc(desc)}">')
    doc = set_attr_meta(doc, r'<meta name="twitter:image" content="[^"]*">', f'<meta name="twitter:image" content="{esc(image)}">')
    if not generica:
        doc = re.sub(r'\n<meta property="og:image:width" content="[^"]*">', "", doc, count=1)
        doc = re.sub(r'\n<meta property="og:image:height" content="[^"]*">', "", doc, count=1)
        doc = re.sub(
            r'<meta property="og:image:alt" content="[^"]*">',
            f'<meta property="og:image:alt" content="{esc(e["titolo"])}">',
            doc,
            count=1,
        )
    doc = doc.replace(
        '<main class="page-shell detail scheda-pagina" id="esp-root">',
        f'<main class="page-shell detail scheda-pagina" id="esp-root" data-esperienza-id="{esc(slug)}">',
        1,
    )
    if f'data-esperienza-id="{esc(slug)}"' not in doc:
        raise SystemExit(f"root non marcato per {slug}")
    blocco = jsonld(e, url, image, desc)
    doc = doc.replace("</head>", blocco + "\n</head>", 1)
    doc = absolutize(doc)
    doc = doc.replace("app.js?v=30", "app.js?v=31")
    if "<!doctype html>" not in doc[:40].lower() and "<!DOCTYPE html>" not in doc[:40]:
        doc = "<!doctype html>\n" + doc
    return doc


def aggiorna_archivio(esperienze: list[dict]) -> None:
    path = ROOT / "archivio.html"
    testo = path.read_text(encoding="utf-8")
    voci = []
    for e in sorted(esperienze, key=lambda x: (x.get("community") or "", x.get("titolo") or "")):
        com = COM_NOME.get(e.get("community") or "", e.get("community") or "")
        voci.append(
            f'<li><a href="/esperienze/{esc(e["id"])}/">{esc(e["titolo"])}</a>'
            + (f' <span class="provenance">{esc(com)}</span>' if com else "")
            + "</li>"
        )
    blocco = (
        "<!-- elenco-statico-esperienze -->\n"
        '  <nav class="elenco-statico-esperienze sr-only" inert aria-label="Tutte le esperienze">\n'
        '    <h2 class="page-title" style="font-weight:400;font-size:22px">Tutte le schede</h2>\n'
        "    <ul>\n      " + "\n      ".join(voci) + "\n    </ul>\n"
        "  </nav>\n"
        "  <!-- /elenco-statico-esperienze -->"
    )
    if "<!-- elenco-statico-esperienze -->" in testo:
        testo = re.sub(
            r"<!-- elenco-statico-esperienze -->.*?<!-- /elenco-statico-esperienze -->",
            blocco,
            testo,
            count=1,
            flags=re.S,
        )
    else:
        testo = testo.replace("</main>", blocco + "\n</main>", 1)
    path.write_text(testo, encoding="utf-8")


def aggiorna_sitemap(esperienze: list[dict]) -> None:
    path = ROOT / "sitemap.txt"
    righe = [r.strip() for r in path.read_text(encoding="utf-8").splitlines() if r.strip()]
    righe = [r for r in righe if "/esperienze/" not in r]
    for e in esperienze:
        righe.append(f"{SITE}/esperienze/{e['id']}/")
    path.write_text("\n".join(righe) + "\n", encoding="utf-8")


def aggiorna_redirects(esperienze: list[dict]) -> None:
    path = ROOT / "_redirects"
    testo = path.read_text(encoding="utf-8")
    def siracusa(m):
        slug = m.group(1)
        if slug not in {e["id"] for e in esperienze}:
            return m.group(0)
        return f"/siracusa/schede/{slug}{m.group(2) or ''} /esperienze/{slug}/ 301"
    testo = re.sub(
        r"/siracusa/schede/([a-z0-9-]+)(\.html)?\s+\S+\s+301",
        siracusa,
        testo,
    )
    inizio = "# Pagine statiche delle esperienze\n"
    fine = "# Fine pagine statiche delle esperienze\n"
    righe = [inizio]
    for e in esperienze:
        slug = e["id"]
        righe.append(f"/esperienza.html id={slug} /esperienze/{slug}/ 301!")
        righe.append(f"/esperienza id={slug} /esperienze/{slug}/ 301!")
    righe.append(fine)
    blocco = "".join(x if x.endswith("\n") else x + "\n" for x in righe)
    if inizio in testo:
        testo = re.sub(re.escape(inizio) + r".*?" + re.escape(fine), blocco, testo, count=1, flags=re.S)
    else:
        testo = testo.replace("\n/*    /404.html  404", "\n" + blocco + "\n/*    /404.html  404", 1)
        if inizio not in testo:
            testo = testo.rstrip() + "\n\n" + blocco
    path.write_text(testo, encoding="utf-8")


def aggiorna_link_statici() -> None:
    for path in ROOT.rglob("*.html"):
        if "esperienze" in path.relative_to(ROOT).parts:
            continue
        if path.parts[-2:-1] == ("genius-loci",):
            continue
        testo = path.read_text(encoding="utf-8")
        nuovo = re.sub(
            r"/esperienza\.html\?id=([a-z0-9-]+)",
            r"/esperienze/\1/",
            testo,
        )
        nuovo = nuovo.replace("app.js?v=30", "app.js?v=31")
        if nuovo != testo:
            path.write_text(nuovo, encoding="utf-8")
    dati = ROOT / "esperienze.json"
    testo = dati.read_text(encoding="utf-8")
    nuovo = re.sub(
        r"https://stradadeibambini\.it/esperienza\.html\?id=([a-z0-9-]+)",
        r"https://stradadeibambini.it/esperienze/\1/",
        testo,
    )
    if nuovo != testo:
        dati.write_text(nuovo, encoding="utf-8")


def main() -> None:
    esperienze = json.loads((ROOT / "esperienze.json").read_text(encoding="utf-8"))
    ids = [e["id"] for e in esperienze]
    if len(ids) != len(set(ids)):
        raise SystemExit("id duplicati")
    cattivi = [i for i in ids if not slug_ok(i)]
    if cattivi:
        raise SystemExit(f"slug non validi: {cattivi}")

    out = ROOT / "esperienze"
    out.mkdir(exist_ok=True)
    generati = []
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True)
        page = browser.new_page(viewport={"width": 1280, "height": 900})
        for e in esperienze:
            page.goto(f"{BASE}/esperienza.html?id={e['id']}&genera=1", wait_until="networkidle")
            page.wait_for_selector("#esp-root h1", timeout=20000)
            doc = page.content()
            if "<h1" not in doc:
                raise SystemExit(f"manca h1: {e['id']}")
            dest = out / e["id"]
            dest.mkdir(exist_ok=True)
            (dest / "index.html").write_text(prepara(doc, e), encoding="utf-8")
            generati.append(e["id"])
        browser.close()

    esistenti = {p.name for p in out.iterdir() if p.is_dir()}
    extra = esistenti - set(generati)
    if extra:
        raise SystemExit(f"cartelle non più in esperienze.json, da controllare: {sorted(extra)}")

    aggiorna_link_statici()
    aggiorna_archivio(esperienze)
    aggiorna_sitemap(esperienze)
    aggiorna_redirects(esperienze)
    print(f"generate {len(generati)} pagine")


if __name__ == "__main__":
    main()
