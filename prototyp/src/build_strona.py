"""Builder strony Talenta — JEDYNE źródło plików HTML w korzeniu repo.

Zasada: NIE edytuj recznie index.html, talent_strona.html ani stron
dokumentow (whitepaper.html itd.) — kazde uruchomienie buildera je nadpisze.
- teksty strony glownej: strona/glowna/*.md oraz lead felietonu
- uklad: prototyp/src/strona_szablon.html i strona_glowna.html
- kalkulator: prototyp/src/kalkulator_szablon.html i strona/kalkulatory/*.md
- artykuly, FAQ, metodologia: strona/ oraz materialy/ — patrz DOCS
- wskaznik edycji: strona/README.md; listy dla CI: --list-outputs, --list-sources
Po zmianach uruchom: python src/build_strona.py
"""
from __future__ import annotations

import argparse
import csv
import html as html_lib
import json
import math
import posixpath
import re
from datetime import date
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit

import markdown
from markdown.extensions import Extension
from markdown.inlinepatterns import InlineProcessor
from latex2mathml.converter import convert as latex_to_mathml
import pandas as pd

import talent_effective

SRC = Path(__file__).resolve().parent
ROOT = SRC.parents[1]          # korzen repo
DATA = SRC.parent / "data" / "processed"

# Jedna mapa źródeł i plików wynikowych. Adresy publikowanych HTML pozostają stałe.
ARTICLE = "strona/artykuly/jak-dziala-talent.md"
FINANCING_STUDY = "materialy/wyniki_finansowania.md"
FAMILY = "strona/artykuly/mieszkanie-z-pomoca-rodziny.md"
SAVINGS = "strona/artykuly/pozyczanie-i-oszczedzanie.md"
SAVINGS_MARKER = "<!-- kalkulator-oszczednosci -->"
SAVINGS_CSV = ROOT / "materialy/badanie-finansowania/dane/obligacje/wyniki_edo_10l.csv"
LEAD_MARKER = "<!-- czytaj-dalej -->"
HOME_SOURCES = {
    "HOME_EXAMPLE": "strona/glowna/01a-przyklad.md",
    "HOME_FAMILY": "strona/glowna/01b-rodzina.md",
    "HOME_FAMILY_NOTE": "strona/glowna/01c-splata.md",
    "HOME_EVIDENCE": "strona/glowna/03a-kurs.md",
    "HOME_RISK": "strona/glowna/07a-ryzyko.md",
    "HOME_INTRO": "strona/glowna/01-wprowadzenie.md",
    "HOME_VALUE": "strona/glowna/03-wartosc.md",
    "HOME_CONVERTER": "strona/glowna/04-przelicznik.md",
    "HOME_CONVERTER_HELP": "strona/glowna/04a-przelicznik-objasnienie.md",
    "HOME_CALCULATORS": "strona/glowna/05-kalkulatory.md",
    "HOME_APPLICATIONS": "strona/glowna/06-zastosowania.md",
    "HOME_RESEARCH": "strona/glowna/07-badania.md",
    "HOME_SAVING": "strona/glowna/07b-oszczednosci.md",
    "HOME_AIM": "strona/glowna/08a-cel.md",
    "HOME_METHOD": "strona/glowna/08-metodologia.md",
}
FOOTER = "strona/glowna/09-stopka.md"
BOOK_PAGE = "kalkulator-rodzinny.html"
BOOK_SOURCES = {
    "BOOK_INTRO": "strona/kalkulatory/rodzina.md",
    "BOOK_PEOPLE": "strona/kalkulatory/rodzina-osoby.md",
    "BOOK_HELP": "strona/kalkulatory/rodzina-zasady.md",
    "BOOK_DATA": "strona/kalkulatory/rodzina-dane.md",
    "BOOK_DEMO": "strona/kalkulatory/rodzina-przyklad.md",
}
CALCULATOR_SOURCES = {
    "CALCULATOR_INTRO": "strona/kalkulatory/wprowadzenie.md",
    "CALCULATOR_INVOICE": "strona/kalkulatory/faktura.md",
    "CALCULATOR_ARCHIVAL": "strona/kalkulatory/pozyczki-archiwalne.md",
    "CALCULATOR_LEDGER": "strona/kalkulatory/pozyczka.md",
}
DOCS = {
    ARTICLE: "jak-dziala.html",
    FAMILY: "mieszkanie-z-pomoca-rodziny.html",
    "strona/artykuly/czym-jest-wartosc.md": "czym-jest-wartosc.html",
    "strona/artykuly/dlaczego-ceny-i-place.md": "dlaczego-ceny-i-place.html",
    SAVINGS: "pozyczanie-i-oszczedzanie.html",
    "strona/metodologia/whitepaper.md": "whitepaper.html",
    "strona/artykuly/wprowadzenie.md": "wprowadzenie.html",
    "strona/pytania-i-odpowiedzi/faq.md": "faq.html",
    "strona/artykuly/przyklady_waloryzacji.md": "przyklady_waloryzacji.html",
    "strona/artykuly/pozyczka_w_talentach.md": "pozyczka_w_talentach.html",
    "strona/metodologia/regula_publikacyjna.md": "regula_publikacyjna.html",
    "strona/metodologia/specyfikacja.md": "specyfikacja.html",
    "strona/metodologia/dla_agenta.md": "dla_agenta.html",
    # Źródła badań zachowują dotychczasowe miejsce i publiczne adresy.
    FINANCING_STUDY: "wyniki_finansowania.html",
    "materialy/wyscig_kandydatow.md": "wyscig_kandydatow.html",
    "materialy/wyniki_test_stulecia_usa.md": "wyniki_test_stulecia_usa.html",
    "materialy/wyniki_kruche_gospodarki.md": "wyniki_kruche_gospodarki.html",
    "materialy/wyniki_talent_dwustronny.md": "wyniki_talent_dwustronny.html",
    "materialy/walidacja_wag_talenta.md": "walidacja_wag_talenta.html",
    "TIP/README.md": "tip.html",
}
GITHUB_BLOB = "https://github.com/kurek0010/talent/blob/main"
SITE_LINKS = {
    **DOCS,
    BOOK_SOURCES["BOOK_INTRO"]: BOOK_PAGE,
    BOOK_PAGE: BOOK_PAGE,
    "materialy/pilot-skladnikow/analiza.py": "materialy/pilot-skladnikow/analiza.py",
    CALCULATOR_SOURCES["CALCULATOR_INTRO"]: "kalkulator.html",
    **{out: out for out in (*DOCS.values(), "index.html", "talent_strona.html", "kalkulator.html")},
}


def list_outputs() -> tuple[str, ...]:
    return ("index.html", "talent_strona.html", "kalkulator.html", BOOK_PAGE, *DOCS.values())


def list_sources() -> tuple[str, ...]:
    """Kanoniczne pliki Markdown rzeczywiście wykorzystywane przez builder."""
    return tuple(dict.fromkeys((*HOME_SOURCES.values(), FOOTER, *CALCULATOR_SOURCES.values(),
                                *BOOK_SOURCES.values(), *DOCS)))


def rewrite_links(rendered: str, src_name: str) -> str:
    """Przepisuje odnośniki href i src obrazu ze ścieżek Markdown do HTML.

    Nie przepisujemy kodu/wzorów, zewnętrznych adresów ani kotwic. Prywatne
    materiały redakcyjne nie mogą być celem linku na publicznej stronie.
    """
    def resolve(raw: str) -> str:
        parsed = urlsplit(html_lib.unescape(raw))
        if "materialy/redakcja/" in parsed.path:
            raise ValueError(f"Niedozwolony link do materiału prywatnego: {src_name}")
        if parsed.scheme or parsed.netloc or not parsed.path:
            return raw
        target = posixpath.normpath(posixpath.join(posixpath.dirname(src_name), parsed.path))
        if target == "materialy/redakcja" or target.startswith("materialy/redakcja/"):
            raise ValueError(f"Niedozwolony link do materiału prywatnego: {src_name}")
        if parsed.path.startswith("/"):
            return raw
        if target in SITE_LINKS:
            resolved = SITE_LINKS[target]
        elif parsed.path in SITE_LINKS and parsed.path.endswith(".html"):
            # Starsze teksty czasem podają już adres wynikowy w korzeniu.
            resolved = SITE_LINKS[parsed.path]
        elif target.startswith("../"):
            return raw
        elif target.endswith((".md", ".py")):
            # Niepublikowane materiały źródłowe, TIP-y oraz skrypty dostępne w repo.
            resolved = f"{GITHUB_BLOB}/{target}"
        else:
            resolved = target
        result = urlunsplit((*urlsplit(resolved)[:3], parsed.query, parsed.fragment))
        return html_lib.escape(result, quote=True)

    rendered = re.sub(r'(href=")([^"\n]+)(")', lambda m: m[1]+resolve(m[2])+m[3], rendered)
    return re.sub(r'(<img\b[^>]*?\bsrc=")([^"\n]+)(")', lambda m: m[1]+resolve(m[2])+m[3], rendered)


def read_md(path: str) -> str:
    return (ROOT / path).read_text(encoding="utf-8")


class MathInlineProcessor(InlineProcessor):
    """Render LaTeX to MathML before Markdown interprets its special characters."""
    def handleMatch(self, match, data):
        display = match.group(1) is not None
        formula = (match.group(1) if display else match.group(2)).strip()
        markup = latex_to_mathml(formula, display="block" if display else "inline")
        return self.md.htmlStash.store(markup), match.start(0), match.end(0)


class MathExtension(Extension):
    def extendMarkdown(self, md):
        # Backtick code (priority 190) and fenced code remain literal. Accept both
        # standard LaTeX delimiters and the older double-escaped Markdown syntax.
        # Single $ is deliberately not a delimiter: financial amounts use it.
        md.inlinePatterns.register(
            MathInlineProcessor(r"\$\$([\s\S]+?)\$\$|\\{1,2}\(([^\n]+?)\\{1,2}\)", md),
            "latex-math", 185)


def render_md(path: str, *, content: str | None = None,
              anchor_month: str = "", published_on: str = "") -> str:
    text = read_md(path) if content is None else content
    if anchor_month:
        text = text.replace("__ANCHORFOR__", anchor_month).replace("__UPDATED__", published_on)
    rendered = markdown.markdown(text.replace(LEAD_MARKER, ""), extensions=["tables", "fenced_code", "md_in_html", "attr_list", MathExtension()])
    return rewrite_links(rendered, path)


def article_lead(anchor_month: str, published_on: str) -> str:
    text = read_md(ARTICLE)
    if text.count(LEAD_MARKER) != 1:
        raise ValueError(f"Oczekiwano dokładnie jednego markera {LEAD_MARKER} w {ARTICLE}")
    lead, rest = text.split(LEAD_MARKER, 1)
    if not lead.strip() or not rest.strip():
        raise ValueError(f"Pusty lead lub felieton: {ARTICLE}")
    fragment = render_md(ARTICLE, content=lead, anchor_month=anchor_month, published_on=published_on)
    if "<h1>" not in fragment:
        raise ValueError(f"Oczekiwano nagłówka # w {ARTICLE}")
    fragment = fragment.replace("<h1>", "<h2>", 1).replace("</h1>", "</h2>", 1)
    return fragment + '\n<p><a href="jak-dziala.html">Czytaj dalej</a></p>'

# ---------------------------------------------------------------- strona glowna

def build_index(published_on_override: str | None = None) -> None:
    layout = (SRC / "strona_szablon.html").read_text(encoding="utf-8")
    tpl = (SRC / "strona_glowna.html").read_text(encoding="utf-8")

    anchors = json.load(open(DATA / "talent_anchors.json"))
    anchor_month = max(anchors)
    index_path = ROOT / "index.html"
    # Data publikacji pochodzi z udokumentowanego rejestru, nigdy z daty
    # przebudowy treści. Brak rejestracji świeżej kotwicy zatrzymuje publikację.
    registry = talent_effective.load_registry(DATA)
    last_publication = registry["publications"][-1]
    if last_publication["observationMonth"] != anchor_month:
        raise ValueError("Najnowsza kotwica nie ma potwierdzonej daty publikacji")
    published_on = last_publication["publishedOn"]
    if published_on_override is not None and date.fromisoformat(published_on_override).isoformat() != published_on:
        raise ValueError("Nie można nadpisać udokumentowanej daty publikacji")
    effective_data = json.dumps(talent_effective.build_view(registry), separators=(",", ":"))

    a = pd.read_csv(DATA / "talent_anchors.csv", index_col=0)
    a.index = pd.PeriodIndex(a.index, freq="M")
    # Miesięczne odczyty obu indeksów jako tysięczne punktu. Kalkulator
    # używa tych samych poziomów, które pokazuje obok wyniku.
    contract_data = {}
    for month, price in a["I_c"].items():
        key = str(month)
        anchor = anchors.get(key)
        if anchor is not None and all(math.isfinite(v) and v >= 0.001 for v in (price, anchor)):
            contract_data[key] = [round(price * 1000), round(anchor * 1000)]
    def render(path: str) -> str:
        return render_md(path, anchor_month=anchor_month, published_on=published_on)

    for marker, path in HOME_SOURCES.items():
        fragment = render(path)
        if marker == "HOME_INTRO":
            fragment = fragment.replace("<h1>", '<h1 id="tytul">', 1)
        tpl = tpl.replace(f"__{marker}__", fragment)
    tpl = tpl.replace("__HOME_HOW__", article_lead(anchor_month, published_on))

    def page(title: str, main: str, scripts: str, extra_css: str = "") -> str:
        html = (layout.replace("__PAGE_TITLE__", html_lib.escape(title, quote=True))
                      .replace("__EXTRA_CSS__", extra_css)
                      .replace("__PUBLICATION_METADATA__", f'<meta name="talent-anchor" content="{anchor_month}">\n<meta name="talent-published-on" content="{published_on}">')
                      .replace("__MAIN__", main)
                      .replace("__FOOTER__", render(FOOTER))
                      .replace("__SCRIPTS__", scripts + "<script>" + THEME_JS + "</script>"))
        if re.search(r"__[A-Z][A-Z_0-9]+__", html):
            raise ValueError("Niewypełniony marker szablonu")
        return html

    home_scripts = (SRC / "strona_glowna_scripts.html").read_text(encoding="utf-8")
    contract_core = (SRC / "kalkulator_core.js").read_text(encoding="utf-8").rstrip()
    contract_script = (SRC / "kalkulator_umowy.js").read_text(encoding="utf-8").rstrip()
    home_scripts = (home_scripts.replace("__WAGES__", json.dumps(
                                    {str(m): float(w) for m, w in a["I_w"].items() if math.isfinite(w)},
                                    separators=(",", ":")))
                                .replace("__DATA__", json.dumps(anchors, separators=(",", ":")))
                                .replace("__EFFECTIVE_DATA__", effective_data)
                                .replace("__CONTRACT_CORE__", contract_core)
                                .replace("__CONTRACT_SCRIPT__", contract_script))
    home_title = re.search(r"^# (.+)$", read_md(HOME_SOURCES["HOME_INTRO"]), re.M)[1]
    html = page("Talent (TLN) — " + home_title, tpl, home_scripts)
    index_path.write_text(html, encoding="utf-8")
    (ROOT / "talent_strona.html").write_text(html, encoding="utf-8")

    def contract_assets(template: str) -> str:
        return (template.replace("__CONTRACT_DATA__", json.dumps(contract_data, separators=(",", ":")))
                .replace("__EFFECTIVE_DATA__", effective_data)
                .replace("__CONTRACT_CORE__", contract_core)
                .replace("__CONTRACT_SCRIPT__", contract_script))

    calc = (SRC / "kalkulator_szablon.html").read_text(encoding="utf-8")
    for marker, path in CALCULATOR_SOURCES.items():
        fragment = render(path)
        if marker == "CALCULATOR_INTRO":
            fragment = fragment.replace("<h1>", '<h1 id="contract-heading">', 1)
        calc = calc.replace(f"__{marker}__", fragment)
    calc = contract_assets(calc).replace("__MARKET_3M__", json.dumps(
        json.loads((DATA / "pl_interbank_3m.json").read_text()), separators=(",", ":")))
    calculator_main, calculator_scripts = calc.split("</main>", 1)
    calc_title = re.search(r"^# (.+)$", read_md(CALCULATOR_SOURCES["CALCULATOR_INTRO"]), re.M)[1]
    calculator_html = page(calc_title + " — Talent (TLN)",
                           calculator_main + "</main>", calculator_scripts)
    (ROOT / "kalkulator.html").write_text(calculator_html, encoding="utf-8")
    book = (SRC / "rodzina_szablon.html").read_text(encoding="utf-8")
    for marker, path in BOOK_SOURCES.items():
        book = book.replace(f"__{marker}__", render(path))
    book = (contract_assets(book)
            .replace("__BOOK_CORE__", (SRC / "rodzina_core.js").read_text(encoding="utf-8").rstrip())
            .replace("__BOOK_SCRIPT__", (SRC / "rodzina.js").read_text(encoding="utf-8").rstrip()))
    book_main, book_scripts = book.split("</main>", 1)
    book_title = re.search(r"^# (.+)$", read_md(BOOK_SOURCES["BOOK_INTRO"]), re.M)[1]
    book_html = page(book_title + " — Talent (TLN)", book_main + "</main>", book_scripts,
                     (SRC / "rodzina.css").read_text(encoding="utf-8"))
    (ROOT / BOOK_PAGE).write_text(book_html, encoding="utf-8")
    print("index.html + talent_strona.html + kalkulator.html + " + BOOK_PAGE)

# ------------------------------------------------------------- dokumenty md->html

# Ten sam mechanizm motywu (Ciemny/Sepia/Jasny) co na stronie glownej
# (strona_szablon.html), zeby wybor przenosil sie miedzy stronami przez
# wspolny klucz localStorage "tln-theme". Inline skrypt w <head> ustawia
# atrybut przed renderowaniem (bez blysku zlego motywu).
THEME_HEAD_SCRIPT = """<script>
(function(){
 try{
  var t=localStorage.getItem('tln-theme');
  if(t!=='dark'&&t!=='sepia'&&t!=='light') t='sepia';
  document.documentElement.setAttribute('data-theme',t);
 }catch(e){document.documentElement.setAttribute('data-theme','sepia');}
})();
</script>"""

THEME_SWITCH_HTML = """<div class="theme-switch" role="group" aria-label="Wybierz motyw strony">
<button class="theme-btn" data-theme-btn="dark">Ciemny</button>
<button class="theme-btn" data-theme-btn="sepia">Sepia</button>
<button class="theme-btn" data-theme-btn="light">Jasny</button>
</div>"""

THEME_JS = """function setTheme(t,persist=true){
 document.documentElement.setAttribute('data-theme',t);
 if(persist)try{localStorage.setItem('tln-theme',t);}catch(e){}
 document.querySelectorAll('.theme-btn').forEach(b=>{
  b.classList.toggle('active',b.dataset.themeBtn===t);
  b.setAttribute('aria-pressed',String(b.dataset.themeBtn===t));
 });
}
document.querySelectorAll('.theme-btn').forEach(b=>{
 b.addEventListener('click',()=>setTheme(b.dataset.themeBtn));
});
setTheme(document.documentElement.getAttribute('data-theme')||'sepia',false);"""

SHELL = """<!DOCTYPE html>
<html lang="pl" data-theme="sepia">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
{theme_head}
<title>{title} — Talent (TLN)</title>
<style>
:root[data-theme="dark"]{{--bg:#0f1419;--card:#1a2129;--tx:#e8e6e3;--mut:#aab4be;--ac:#d4a017;--border:#2a323c}}
:root[data-theme="sepia"]{{--bg:#f2e8d5;--card:#fbf3e3;--tx:#3a2f1e;--mut:#695a44;--ac:#855311;--border:#ded0b0}}
:root[data-theme="light"]{{--bg:#faf9f6;--card:#ffffff;--tx:#1c1c1c;--mut:#6b6b6b;--ac:#885709;--border:#e2ded4}}
*{{box-sizing:border-box;margin:0;padding:0}}
body{{background:var(--bg);color:var(--tx);font:17px/1.65 Georgia,serif;padding:24px;max-width:830px;margin:0 auto;transition:background-color .2s,color .2s}}
h1{{font-size:1.6em;margin:0 0 14px}}
h2{{font-size:1.2em;margin:28px 0 10px;color:var(--ac)}}
h3{{font-size:1.05em;margin:18px 0 8px}}
p,li{{margin:0 0 10px}}
ul,ol{{padding-left:22px;margin:0 0 12px}}
code{{font:.88em ui-monospace,Menlo,Consolas,monospace;background:var(--card);border-radius:6px;padding:1px 6px}}
pre{{background:var(--card);border-radius:8px;border-left:3px solid var(--ac);padding:14px 16px;overflow-x:auto;margin:0 0 14px}}
pre code{{background:none;padding:0}}
math{{font-size:1.04em}}
math[display="block"]{{display:block;margin:16px 0 20px;max-width:100%;overflow-x:auto;overflow-y:hidden;padding:5px 0;text-align:center}}
@media(max-width:640px){{body{{padding:16px}}}}
.table-wrap{{max-width:100%;overflow-x:auto;margin-bottom:16px}}
body{{overflow-wrap:anywhere}}
h2,h3{{scroll-margin-top:16px}}
h2:target,h3:target{{border-left:3px solid var(--ac);padding-left:12px}}
table{{overflow-wrap:normal;border-collapse:collapse;width:100%;margin:0 0 16px;font-size:.92em}}
th,td{{border:1px solid var(--border);padding:6px 10px;text-align:left;vertical-align:top}}
th{{color:var(--mut);font-weight:normal}}
a{{color:var(--ac)}}
hr{{border:0;border-top:1px solid var(--border);margin:22px 0}}
em{{color:var(--mut)}}
blockquote{{border-left:3px solid var(--border);padding-left:14px;color:var(--mut);margin:0 0 12px}}
.topbar{{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:22px}}
.top{{font-size:.9em;margin:0}}
.theme-switch{{display:flex;gap:6px;flex-shrink:0}}
.theme-btn{{background:var(--border);color:var(--mut);border:1px solid transparent;border-radius:6px;padding:5px 11px;font:.8em/1.2 Georgia,serif;cursor:pointer;white-space:nowrap}}
.theme-btn:hover{{color:var(--tx)}}
.theme-btn.active{{border-color:var(--ac);color:var(--ac)}}
.gen{{color:var(--mut);font-size:.78em;border-top:1px solid var(--border);margin-top:30px;padding-top:12px}}
{extra_css}</style>
</head>
<body>
<div class="topbar">
<p class="top"><a href="index.html">← strona główna Talentu</a></p>
{theme_switch}
</div>
{body}
<p class="gen"><a href="index.html#metoda">Metoda i źródła</a> · <a href="kalkulator.html">Kalkulator</a> · <a id="source-text" href="https://github.com/kurek0010/talent/blob/main/{src}">Tekst źródłowy w repozytorium</a></p>
<script>{theme_js}
if(location.protocol==='file:'){{
 const source=document.getElementById('source-text');
 source.href='{src}';
 source.textContent='Tekst źródłowy (Markdown)';
}}
</script>
</body>
</html>
"""


def savings_widget() -> str:
    """Wyłącznie zakończone okresy EDO brutto z opisanego w artykule badania."""
    scenarios = {"Nominal", "TLN", "CPI_GUS", "EDO"}
    periods: dict[int, dict[str, float]] = {}
    with SAVINGS_CSV.open(encoding="utf-8-sig", newline="") as stream:
        for row in csv.DictReader(stream):
            name = row["scenario"]
            if row["matched_basis"] != "gross_bond" or name not in scenarios:
                continue
            start = int(row["start"])
            values = periods.setdefault(start, {})
            value = float(row["sum_receipts"])
            if (row["family"] != "EDO" or int(row["end"]) != start + 10 or name in values
                    or not math.isfinite(value) or value <= 0 or float(row["interim_receipts"]) != 0):
                raise ValueError(f"Błędny lub powtórzony wiersz EDO {start} {name}")
            values[name] = value
    if sorted(periods) != list(range(2004, 2017)) or any(
            values.keys() != scenarios or values["Nominal"] != 10000 for values in periods.values()):
        raise ValueError("Oczekiwano 13 pełnych okresów EDO dla 10 000 zł")
    template = (SRC / "oszczednosci_szablon.html").read_text(encoding="utf-8")
    return template.replace("__SAVINGS_DATA__", json.dumps(periods, sort_keys=True))


def build_docs() -> None:
    for src_name, out_name in DOCS.items():
        text = read_md(src_name)
        title = next((l.lstrip("# ").strip() for l in text.splitlines()
                      if l.startswith("# ")), out_name)
        body = render_md(src_name, content=text)
        css = ""
        if src_name == SAVINGS:
            if body.count(SAVINGS_MARKER) != 1:
                raise ValueError(f"Oczekiwano jednego znacznika {SAVINGS_MARKER} w {src_name}")
            body = body.replace(SAVINGS_MARKER, savings_widget())
            css = (SRC / "oszczednosci.css").read_text(encoding="utf-8")
        elif src_name == FAMILY:
            css = """
.family-history table{margin:0;font-variant-numeric:tabular-nums}
.family-history td{vertical-align:middle}
.family-history tr:last-child{background:var(--card)}
@media(max-width:500px){
 .family-history table{font: .85rem/1.45 Arial,sans-serif}
 .family-history th,.family-history td{padding:8px 4px}
 .family-history th{color:var(--tx);font-weight:bold}
}
"""
        elif src_name == FINANCING_STUDY:
            css = "img{display:block;max-width:100%;height:auto;margin:18px auto;border-radius:10px}\n"
        body = body.replace("<table>", '<div class="table-wrap" role="region" aria-label="Tabela" tabindex="0"><table>').replace("</table>", "</table></div>")
        (ROOT / out_name).write_text(
            SHELL.format(title=html_lib.escape(title), body=body, src=html_lib.escape(src_name),
                         theme_head=THEME_HEAD_SCRIPT, theme_switch=THEME_SWITCH_HTML,
                         theme_js=THEME_JS, extra_css=css))
        print(f"{out_name} <- {src_name}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--list-outputs", action="store_true", help="Wygenerowane pliki HTML, po jednym w wierszu")
    group.add_argument("--list-sources", action="store_true", help="Kanoniczne źródła Markdown, po jednym w wierszu")
    args = parser.parse_args()
    if args.list_outputs:
        print(*list_outputs(), sep="\n")
    elif args.list_sources:
        print(*list_sources(), sep="\n")
    else:
        build_index()
        build_docs()
