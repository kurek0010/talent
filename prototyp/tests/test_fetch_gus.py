from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
from fetch_gus import CPI_CSV_LINK_RE


class FetchGusTests(unittest.TestCase):
    def test_selects_monthly_cpi_csv_under_both_gus_naming_conventions(self):
        path = "/download/gfx/portalinformacyjny/pl/defaultstronaopisowa/4741/1/1/"
        names = (
            "miesiecznewskaznikicentowarowiuslugkonsumpcyjnychod1982roku_23.csv",
            "miesieczne_wskazniki_cen_towarow_i_uslug_konsumpcyjnych_od_1982_roku__102026_2.csv",
        )
        for name in names:
            with self.subTest(name=name):
                csv_url = path + name
                xlsx_url = csv_url.removesuffix(".csv") + ".xlsx"
                html = (
                    f'<a href="{path}rocznewskaznikicen.csv">CSV</a>'
                    f'<a href="{xlsx_url}">XLSX</a>'
                    f'<a href="{csv_url}">CSV</a>'
                )
                self.assertEqual(CPI_CSV_LINK_RE.search(html).group(1), csv_url)
