"""Independent acceptance tests for public HTML build, offline scratch only.

Run: python -m unittest discover -s prototyp/tests -p test_strona.py
The checked-out site is never overwritten by these tests.
"""
from __future__ import annotations

from collections import Counter
from datetime import datetime
from decimal import Decimal
from zoneinfo import ZoneInfo
from fnmatch import fnmatchcase
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit
import csv
import hashlib
import json
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[2]
BUILDER = "prototyp/src/build_strona.py"
ARTICLE = "strona/artykuly/jak-dziala-talent.md"
MARKER = "<!-- czytaj-dalej -->"
EXPECTED_PAGES = {
    "index.html", "talent_strona.html", "jak-dziala.html", "kalkulator.html", "kalkulator-rodzinny.html",
    "specyfikacja.html", "dla_agenta.html", "faq.html", "wprowadzenie.html",
    "regula_publikacyjna.html", "whitepaper.html", "pozyczka_w_talentach.html",
    "przyklady_waloryzacji.html", "tip.html", "walidacja_wag_talenta.html",
    "wyniki_kruche_gospodarki.html", "wyniki_talent_dwustronny.html",
    "wyniki_test_stulecia_usa.html", "wyscig_kandydatow.html",
    "wyniki_finansowania.html", "mieszkanie-z-pomoca-rodziny.html",
    "czym-jest-wartosc.html", "dlaczego-ceny-i-place.html", "pozyczanie-i-oszczedzanie.html",
}
# Hash navigation for the calculator is routed by JS rather than static anchors.
CALC_FRAGMENTS = {"faktura", "pozyczka", "pozyczki-archiwalne", "rozliczenie-pozyczki"}

class Page(HTMLParser):
    def __init__(self, path):
        super().__init__(convert_charrefs=True)
        self.ids = []
        self.links = []
        self.images = []
        self.meta = {}
        self.feed(path.read_text(encoding="utf-8"))

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if 'id' in attrs:
            self.ids.append(attrs['id'])
        if tag == 'a' and attrs.get('href'):
            self.links.append(attrs['href'])
        if tag == 'img' and attrs.get('src'):
            self.images.append((attrs['src'], attrs.get('alt', '')))
        if tag == 'meta' and 'name' in attrs:
            self.meta[attrs['name']] = attrs.get('content')


def run(root, *args):
    result = subprocess.run([sys.executable, BUILDER, *args], cwd=root,
                            text=True, capture_output=True, check=True)
    return result.stdout


def tree_hash(root):
    return {str(p.relative_to(root)): hashlib.sha256(p.read_bytes()).hexdigest()
            for p in (root / "prototyp/data").rglob('*') if p.is_file()}


def copy_repo(src, dest):
    shutil.copytree(src, dest, ignore=shutil.ignore_patterns(
        '.git', '.venv', '__pycache__', '.DS_Store', '.env', '.pytest_cache', 'node_modules', 'redakcja'))


class SiteAcceptance(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory(prefix="talent-qa-")
        cls.addClassCleanup(cls.tmp.cleanup)
        cls.repo = (Path(cls.tmp.name) / "site").resolve()
        copy_repo(ROOT, cls.repo)
        cls.before_data = tree_hash(cls.repo)
        cls.previous_meta = Page(cls.repo / "index.html").meta
        cls.original_index = (cls.repo / "index.html").read_text(encoding="utf-8")
        cls.outputs = set(run(cls.repo, "--list-outputs").splitlines())
        cls.sources = set(run(cls.repo, "--list-sources").splitlines())
        # Force generation of every output except homepage, whose old publication
        # metadata is intentionally kept as input for the unchanged anchor date.
        for path in cls.outputs - {"index.html"}:
            p = cls.repo / path
            if p.is_file():
                p.unlink()
        run(cls.repo)

    def test_build_preserves_all_urls_and_data(self):
        self.assertTrue(EXPECTED_PAGES.issubset(self.outputs),
                        EXPECTED_PAGES - self.outputs)
        self.assertEqual(self.before_data, tree_hash(self.repo))
        for name in sorted(self.outputs):
            with self.subTest(page=name):
                path = self.repo / name
                self.assertTrue(path.is_file())
                text = path.read_text(encoding="utf-8")
                self.assertNotRegex(text, r"__[A-Z][A-Z_0-9]+__")
                self.assertIn("</html>", text)
        self.assertEqual((self.repo / "index.html").read_bytes(),
                         (self.repo / "talent_strona.html").read_bytes())

    def test_math_is_native_and_code_is_literal(self):
        for name in ("specyfikacja.html", "whitepaper.html", "regula_publikacyjna.html",
                     "wyniki_test_stulecia_usa.html", "wyniki_talent_dwustronny.html"):
            with self.subTest(page=name):
                html = (self.repo / name).read_text(encoding="utf-8")
                self.assertIn('<math xmlns="http://www.w3.org/1998/Math/MathML"', html)
                self.assertIn('display="block"', html)
                self.assertIn("<msqrt>", html)
                self.assertNotIn("KaTeX", html)
                self.assertNotIn('href="wyscig_kandydatow.html"', html)
        for name in sorted(self.outputs):
            html = (self.repo / name).read_text(encoding="utf-8")
            with self.subTest(valid_mathml=name):
                for formula in re.findall(r"<math\b.*?</math>", html, re.S):
                    ET.fromstring(formula)
        code = r"""
import sys
sys.path.insert(0, 'prototyp/src')
from build_strona import render_md
text = """ + repr("Kwota 147 $; wzór \\(R<W\\) i starszy zapis \\\\(I_c\\\\).\n\n$$A=\\sqrt{I_c\\cdot I_w}$$\n\n`$$N=1$$`\n\n```text\n$$N=2$$\n```") + r"""
print(render_md('strona/metodologia/specyfikacja.md', content=text))
"""
        rendered = subprocess.run([sys.executable, "-c", code], cwd=self.repo,
                                  capture_output=True, text=True, check=True).stdout
        self.assertIn("Kwota 147 $", rendered)
        self.assertEqual(rendered.count("<math "), 3)
        self.assertIn("<msqrt>", rendered)
        self.assertIn("<code>$$N=1$$</code>", rendered)
        self.assertIn("$$N=2$$", rendered)
        self.assertIn("&#x0003C;", rendered)

    def test_homepage_examples_match_public_data(self):
        html = (self.repo / "index.html").read_text(encoding="utf-8").replace("\u00a0", " ")
        payment = (Decimal(10000) * (Decimal("1.04") * Decimal("1.05")).sqrt()).quantize(Decimal(".01"))
        self.assertIn(f"{payment:,.2f}".replace(",", " ").replace(".", ",") + " zł", html)
        self.assertIn("Ceny rosną o 4%, płace o 5%", html)
        self.assertIn("10 400 zł", html)
        self.assertIn("10 500 zł", html)
        self.assertIn(f"{payment - 10400:.2f}".replace(".", ",") + " zł więcej", html)
        self.assertIn(f"{10500 - payment:.2f}".replace(".", ",") + " zł mniej", html)
        csv_path = "materialy/badanie-finansowania/dane/konsumpcyjne/results/cohorts.csv"
        self.assertIn(csv_path, Page(self.repo / "index.html").links)
        sums = {}
        with (self.repo / csv_path).open(encoding="utf-8", newline="") as stream:
            for row in csv.DictReader(stream):
                if row["horizon_years"] == "7" and row["method"] in {"tln_0", "bank_fixed_gt5y_cap"}:
                    sums.setdefault(row["start"], {})[row["method"]] = Decimal(row["sum_pln"])
        diff = {m: v["tln_0"] - v["bank_fixed_gt5y_cap"] for m, v in sums.items()}
        self.assertEqual(len(diff), 15)
        self.assertEqual([m for m, d in diff.items() if d >= 0], ["2019-01"])
        self.assertIn("14 z 15", html)
        self.assertIn(f"o {round(diff['2019-01'])} zł wyższa", html)

    def test_family_book_uses_shared_rate_table_and_theme_header(self):
        def rates(filename):
            html = (self.repo / filename).read_text(encoding="utf-8")
            self.assertIn('data-theme-btn="sepia"', html.split("</header>")[0])
            self.assertNotIn('data-theme-btn=', html.split("<footer")[1].split("</footer>")[0])
            return json.loads(re.search(r'<script [^>]*id="contract-rates">(.*?)</script>', html, re.S)[1])
        self.assertEqual(rates("kalkulator.html"), rates("kalkulator-rodzinny.html"))
        for name in ("index.html", "kalkulator.html", "mieszkanie-z-pomoca-rodziny.html", "faq.html"):
            self.assertIn("kalkulator-rodzinny.html", Page(self.repo / name).links)
        home = (self.repo / "index.html").read_text(encoding="utf-8")
        self.assertEqual(home.count("Kiedy ceny rosną szybciej niż wynagrodzenia,"), 1)
        self.assertIn("Wartość Talentu wynika ze zmian cen i przeciętnych wynagrodzeń, obliczanych według jawnej reguły.", home)
        self.assertIn('id="przyklad"', (self.repo / "kalkulator-rodzinny.html").read_text(encoding="utf-8"))

    def test_savings_series_matches_gross_bonds(self):
        article = self.repo / "pozyczanie-i-oszczedzanie.html"
        html = article.read_text(encoding="utf-8")
        data = json.loads(re.search(r'<script [^>]*id="savings-data">(.*?)</script>', html, re.S)[1])
        table = "materialy/badanie-finansowania/dane/obligacje/wyniki_edo_10l.csv"
        expected = {}
        with (self.repo / table).open(encoding="utf-8", newline="") as file:
            for row in csv.DictReader(file):
                scenario = row["scenario"]
                if row["matched_basis"] == "gross_bond" and scenario in {"Nominal", "TLN", "EDO", "CPI_GUS"}:
                    expected.setdefault(row["start"], {})[scenario] = float(row["sum_receipts"])
        self.assertEqual(expected, data)
        self.assertEqual(len(data), 13)
        self.assertEqual(sum(r["TLN"] > r["CPI_GUS"] for r in data.values()), 13)
        self.assertEqual(sum(r["TLN"] > r["EDO"] for r in data.values()), 5)
        self.assertEqual(sum(r["TLN"] < r["EDO"] for r in data.values()), 8)
        home = Page(self.repo / "index.html")
        self.assertIn("pozyczanie-i-oszczedzanie.html#porownanie", home.links)
        self.assertIn("mieszkanie-z-pomoca-rodziny.html", home.links)
        self.assertIn(table, home.links)
        self.assertIn(table, Page(article).links)

    def test_pilot_reproduces_without_prototype(self):
        pilot = self.repo / "materialy/pilot-skladnikow"
        with tempfile.TemporaryDirectory() as working:
            for name in ("analiza.py", "dane.csv"):
                shutil.copyfile(pilot / name, Path(working) / name)
            result = subprocess.run([sys.executable, "-I", "analiza.py"], cwd=working,
                                    capture_output=True, text=True, check=True).stdout
        self.assertEqual(result, (pilot / "wyniki.txt").read_text(encoding="utf-8"))
        main = result.split("Roczne zmiany dochodu")[0]
        self.assertIn("Dochód GUS 51", main)
        self.assertIn("TLN | 1.13 | 0.06", main)
        self.assertIn("CPI | 2.18 | 0.05", main)
        variants = re.findall(r"^.+? (?:5|10|20)% [|] ([0-9.]+)", main, re.M)
        self.assertEqual(len(variants), 24)
        self.assertTrue(all(float(score) > 1.13 for score in variants))

    def test_internal_links_and_unique_ids(self):
        parsed = {name: Page(self.repo / name) for name in self.outputs}
        for name, page in parsed.items():
            with self.subTest(page=name):
                self.assertFalse([x for x, count in Counter(page.ids).items() if count > 1],
                                 f"Duplicate ids in {name}")
            for href in page.links:
                url = urlsplit(href)
                if url.scheme or url.netloc:
                    # Self-referential links to the current branch should track
                    # Markdown moves too; pinned historical commit links remain valid.
                    prefix = "/kurek0010/talent/blob/main/"
                    if url.netloc == "github.com" and url.path.startswith(prefix):
                        target = self.repo / unquote(url.path[len(prefix):])
                        with self.subTest(page=name, href=href):
                            self.assertTrue(target.is_file(), f"Stale link to moved repository file: {href}")
                    continue
                target = ((self.repo / unquote(url.path).lstrip('/')) if url.path.startswith('/')
                          else (self.repo / name).parent / unquote(url.path)) if url.path else self.repo / name
                target = target.resolve()
                if target.is_dir():
                    target /= "index.html"
                with self.subTest(page=name, href=href):
                    self.assertTrue(target.is_relative_to(self.repo), f"Outside site: {href}")
                    self.assertTrue(target.is_file(), f"Broken link: {href}")
                    if url.fragment and target.suffix == '.html':
                        key = str(target.relative_to(self.repo))
                        dest = parsed.get(key) or Page(target)
                        frag = unquote(url.fragment)
                        self.assertTrue(frag in dest.ids or
                                        (key == "kalkulator.html" and frag in CALC_FRAGMENTS),
                                        f"Missing target #{frag} in {key}")

    def test_financing_study_public_assets(self):
        """The study builds from public Markdown/assets alone, not private draft files."""
        article = self.repo / 'wyniki_finansowania.html'
        self.assertIn('materialy/wyniki_finansowania.md', self.sources)
        home = Page(self.repo / 'index.html')
        self.assertIn('wyniki_finansowania.html', home.links)
        self.assertFalse((self.repo / 'materialy/redakcja').exists())
        page = Page(article)
        text = article.read_text(encoding='utf-8')
        self.assertNotIn('materialy/redakcja/', text)
        self.assertNotIn('DO UZUPEŁNIENIA', text)
        prefix = 'materialy/badanie-finansowania/'
        chart_points = {
            prefix+'wykresy/konsumpcyjny-7l.svg': [15]*3,
            prefix+'wykresy/hipoteczny-profil-raty.svg': [20]*6,
            prefix+'wykresy/edo-10l.svg': [13]*3,
        }
        self.assertEqual({src for src, _ in page.images}, set(chart_points))
        self.assertEqual(len(page.images), 3)
        additional = prefix+'wykresy/hipoteczny-20l.svg'
        self.assertIn(additional, page.links)
        self.assertTrue((self.repo/additional).is_file())
        self.assertEqual({p.relative_to(self.repo).as_posix() for p in (self.repo/prefix/'wykresy').glob('*.svg')}, set(chart_points)|{additional})
        safe_tags = {'svg','title','desc','rect','g','text','line','polyline','circle','polygon'}
        namespace = {'svg':'http://www.w3.org/2000/svg'}
        for src, alt in page.images:
            with self.subTest(svg=src):
                self.assertTrue(alt.strip())
                self.assertIn(src,page.links,'Full-size chart must be clickable')
                root = ET.parse(self.repo/src).getroot()
                self.assertEqual(root.get('role'),'img')
                self.assertTrue(root.find('svg:title',namespace).text)
                self.assertTrue(root.find('svg:desc',namespace).text)
                self.assertTrue({e.tag.split('}')[-1] for e in root.iter()} <= safe_tags)
                for element in root.iter():
                    self.assertFalse(any(k.lower().startswith('on') or 'href' in k for k in element.attrib))
                self.assertEqual([len(s.get('points').split()) for s in root.findall('.//svg:polyline',namespace)], chart_points[src])
                if 'edo-10l' not in src:
                    self.assertNotIn('tln_2', [s.get('data-series') for s in root.findall('.//svg:polyline',namespace)])
                    self.assertNotIn('TLN +2%', (self.repo/src).read_text(encoding='utf-8'))
                else:
                    self.assertNotIn("('EDO', 'net_bond')", [s.get('data-series') for s in root.findall('.//svg:polyline',namespace)])
        csv_links = {x for x in page.links if x.startswith(prefix+'dane/') and x.endswith('.csv')}
        public_csv = {p.relative_to(self.repo).as_posix() for p in (self.repo/prefix/'dane').rglob('*.csv')}
        self.assertEqual(csv_links, public_csv)
        self.assertEqual(len(csv_links), 28)
        for name in csv_links:
            with self.subTest(csv=name), (self.repo/name).open(newline='',encoding='utf-8-sig') as file:
                rows = csv.reader(file)
                self.assertGreater(len(next(rows)),2)
                self.assertTrue(next(rows))

    def test_publication_date_and_rates(self):
        html = (self.repo / "index.html").read_text(encoding="utf-8")
        meta = Page(self.repo / "index.html").meta
        data = json.loads((self.repo / "prototyp/data/processed/talent_anchors.json").read_text())
        latest_month = max(data)
        # Rebuilding documentation must not pretend to publish a new anchor.
        self.assertEqual(latest_month, meta.get("talent-anchor"))
        expected_date = self.previous_meta.get("talent-published-on")
        if not expected_date:
            match = re.search(rf"Ostatnia kotwica: za {latest_month}, opublikowana (\d{{4}}-\d\d-\d\d)", self.original_index)
            expected_date = match.group(1) if match else None
        if latest_month == '2026-11':
            self.assertEqual(data[latest_month], 581.947)
            self.assertEqual(meta.get("talent-published-on"), '2026-12-25')
        if expected_date:
            self.assertEqual(meta.get("talent-published-on"), expected_date)
        self.assertIn(latest_month, html)
        # Both pages must embed exactly the dataset, not stale demo rates.
        for name, id_, field in (("index.html", "talent-anchors", None),
                                 ("kalkulator.html", "contract-rates", 1)):
            page = (self.repo / name).read_text(encoding="utf-8")
            match = re.search(r'<script\b[^>]*\bid=[\"\']' + id_ + r'[\"\'][^>]*>(.*?)</script>', page, re.S)
            self.assertIsNotNone(match, f"Missing dataset {id_}")
            embedded = json.loads(match.group(1))
            if field is None:
                self.assertEqual(data, embedded)
            else:
                self.assertEqual(round(data[latest_month] * 1000), embedded[latest_month][field])

    def test_effective_registry_is_distinct_and_frozen(self):
        """Independent check of builder materialization; no recalculation of raw rows."""
        registry = json.loads((self.repo / "prototyp/data/processed/talent_effective.json").read_text())
        def embedded(name):
            html = (self.repo / name).read_text(encoding="utf-8")
            match = re.search(r'<script\b[^>]*\bid=[\"\']talent-effective-data[\"\'][^>]*>(.*?)</script>', html, re.S)
            self.assertIsNotNone(match, f"Missing effective dataset in {name}")
            return json.loads(match.group(1))
        home = embedded('index.html')
        calc = embedded('kalkulator.html')
        self.assertEqual(home, calc)
        self.assertEqual(home, embedded('kalkulator-rodzinny.html'))
        self.assertEqual(home['firstMonth'], '2027-01')
        self.assertEqual(home['publications'], registry['publications'])
        current_month = datetime.now(ZoneInfo('Europe/Warsaw')).strftime('%Y-%m')
        first = max((x for x in registry['publications'] if x['publishedOn'] < '2027-01-01'),
                    key=lambda r:(r['publishedOn'],r['observationMonth']))
        if current_month < '2027-01':
            self.assertNotIn('2027-01', home['values'], 'future rate must remain an announcement')
        else:
            self.assertEqual(home['values']['2027-01']['anchor'], first['anchor'])
        self.assertEqual({k:first[k] for k in ('anchor','price','observationMonth','publishedOn')},
                         {'anchor':581947,'price':370809,'observationMonth':'2026-11','publishedOn':'2026-12-25'})
        # Every materialized value must use the latest date strictly before the first day;
        # publication on a later day/month must not retrospectively change an earlier month.
        for month, value in home['values'].items():
            with self.subTest(month=month):
                self.assertGreaterEqual(month, '2027-01')
                eligible = [r for r in registry['publications'] if r['publishedOn'] < month + '-01']
                self.assertTrue(eligible)
                candidate = max(eligible, key=lambda r:(r['publishedOn'],r['observationMonth']))
                for field in ('anchor','price','observationMonth','publishedOn'):
                    self.assertEqual(value[field], candidate[field])
        raw = json.loads((self.repo / "prototyp/data/processed/talent_anchors.json").read_text())
        self.assertEqual(raw['2026-11'],581.947)
        self.assertEqual(raw['2026-10'],582.53)

    def test_single_article_source_and_mutation(self):
        article = self.repo / ARTICLE
        source = article.read_text(encoding="utf-8")
        self.assertEqual(source.count(MARKER), 1)
        self.assertIn(ARTICLE, self.sources)
        self.assertIn('jak-dziala.html', [urlsplit(link).path for link in Page(self.repo/'index.html').links])
        self.assertNotIn('wyscig_kandydatow.html', [urlsplit(link).path for link in Page(self.repo/'index.html').links])
        # A mutation of one source must reach both lead and full article, and a
        # mutation after marker must reach the article only. No site files edited.
        with tempfile.TemporaryDirectory(prefix="talent-lead-mutation-") as temp:
            copy = Path(temp) / 'site'
            copy_repo(self.repo, copy)
            before, after = source.split(MARKER)
            (copy / ARTICLE).write_text(before + '\n\nTestLeadQA20261227\n\n' + MARKER +
                                        '\n\nTestBodyQA20261227\n\n' + after, encoding="utf-8")
            run(copy)
            home = (copy/'index.html').read_text(encoding="utf-8")
            full = (copy/'jak-dziala.html').read_text(encoding="utf-8")
            self.assertEqual(home.count('TestLeadQA20261227'), 1)
            self.assertNotIn('TestBodyQA20261227', home)
            self.assertEqual(full.count('TestLeadQA20261227'), 1)
            self.assertEqual(full.count('TestBodyQA20261227'), 1)
            self.assertEqual(tree_hash(self.repo), tree_hash(copy))
            self.assertEqual(Page(copy/'index.html').meta.get('talent-published-on'),
                             Page(self.repo/'index.html').meta.get('talent-published-on'))

    def test_ci_covers_markdown_and_generated_outputs(self):
        content = (self.repo / '.github/workflows/przebudowa_strony.yml').read_text()
        trigger = content.split('permissions:', 1)[0]
        # GitHub path patterns are validated by inspecting the declared patterns
        # rather than dispatching a production workflow.
        patterns = [m.strip().strip('\"\'') for m in re.findall(r'^\s*-\s+([^\n#]+)', trigger, re.M)]
        for src in self.sources:
            if src.endswith('.md'):
                with self.subTest(source=src):
                    self.assertTrue(any(fnmatchcase(src, p) for p in patterns), f"MD edit won't trigger build: {src}")
        monthly = (self.repo / '.github/workflows/publikacja_kotwicy.yml').read_text()
        for name, workflow in [('content', content), ('monthly', monthly)]:
            with self.subTest(workflow=name):
                self.assertIn('--list-outputs', workflow, 'Output list must be generated from builder')
        self.assertRegex(content, r'git\s+(?:status\s+--porcelain|add\s+[^\n]*\$)',
                         'Untracked generated HTML must not be missed by git diff --quiet')


if __name__ == '__main__':
    unittest.main()
