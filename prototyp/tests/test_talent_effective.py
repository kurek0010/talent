"""TIP-0004: dowody publikacji i prospektywne zamrożenie miesięcy, bez zapisu danych."""
from copy import deepcopy
from datetime import date
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
import talent_effective as e


class EffectiveRegistry(unittest.TestCase):
    def setUp(self):
        self.seed = e.load_registry(today=date(2026, 12, 27))
        self.readings = e.data_readings()
        self.before = {p["observationMonth"] for p in self.seed["publications"]}

    def add(self, registry, before, months, date_):
        readings = dict(self.readings)
        for i, month in enumerate(months):
            readings[month] = (371000 + i, 600000 + i)
        return e.append_publications(registry, before, before | set(months),
                                     readings, date_, "https://example.test/run/1"), readings

    def test_seed_december_is_not_operational_and_january_is_announced(self):
        view = e.build_view(self.seed, date(2026, 12, 27))
        self.assertEqual(view["values"], {})
        self.assertIsNone(e.effective_reading(self.seed, "2026-12"))
        self.assertEqual(view["announced"]["month"], "2027-01")
        self.assertEqual(view["announced"]["anchor"], 581947)
        self.assertEqual(view["announced"]["observationMonth"], "2026-11")
        self.assertEqual(view["announced"]["publishedOn"], "2026-12-25")

    def test_january_begins_at_581947_without_new_build(self):
        self.assertEqual(e.effective_reading(self.seed, "2027-01")["anchor"], 581947)
        jan = e.build_view(self.seed, date(2027, 1, 1))
        self.assertEqual(list(jan["values"]), ["2027-01"])
        self.assertEqual(jan["values"]["2027-01"]["anchor"], 581947)
        self.assertNotIn("2027-02", jan["values"])
        self.assertEqual(self.seed["values"], {})

    def test_publication_midmonth_affects_only_next_month(self):
        jan, _ = self.add(self.seed, self.before, ["2026-12"], date(2027, 1, 25))
        self.assertEqual(jan["values"]["2027-01"]["anchor"], 581947)
        self.assertNotIn("2027-02", jan["values"])
        self.assertEqual(e.effective_reading(jan, "2027-02")["anchor"], 600000)
        self.assertEqual(jan["publications"][:3], self.seed["publications"])

    def test_delayed_publication_first_day_does_not_change_started_month(self):
        feb, readings = self.add(self.seed, self.before, ["2026-12", "2027-01"], date(2027, 2, 1))
        self.assertEqual(set(feb["values"]), {"2027-01", "2027-02"})
        self.assertEqual(feb["values"]["2027-01"]["anchor"], 581947)
        self.assertEqual(feb["values"]["2027-02"]["anchor"], 581947)
        self.assertEqual(e.effective_reading(feb, "2027-03")["anchor"], 600001)
        after = self.before | {"2026-12", "2027-01"}
        # No later publication: the second anniversary keeps the actual source.
        mar = e.append_publications(feb, after, after, readings, date(2027, 3, 25), "same")
        self.assertEqual(mar["values"]["2027-03"]["anchor"], 600001)
        self.assertEqual(mar["values"]["2027-02"], feb["values"]["2027-02"])

    def test_month_end_before_midnight_is_next_month(self):
        jan, _ = self.add(self.seed, self.before, ["2026-12"], date(2027, 1, 31))
        self.assertEqual(e.effective_reading(jan, "2027-01")["anchor"], 581947)
        self.assertEqual(e.effective_reading(jan, "2027-02")["anchor"], 600000)

    def test_prior_publications_cannot_be_removed_or_reassigned(self):
        with self.assertRaises(ValueError):
            e.append_publications(self.seed, self.before, set(), self.readings,
                                  date(2027, 1, 25), "test")
        bad = deepcopy(self.seed)
        bad["publications"][-1]["anchor"] += 1
        with self.assertRaises(ValueError): e.validate_registry(bad, self.readings)
        frozen = e.freeze_started(self.seed, date(2027, 1, 1))
        frozen["values"]["2027-01"]["publishedOn"] = "2026-12-11"
        with self.assertRaises(ValueError): e.validate_registry(frozen, self.readings)

    def test_no_backdating_or_unstarted_months(self):
        with self.assertRaises(ValueError):
            self.add(self.seed, self.before, ["2026-12"], date(2026, 12, 24))
        bad = deepcopy(self.seed)
        bad["values"]["2027-01"] = e.effective_reading(self.seed, "2027-01")
        with self.assertRaises(ValueError): e.validate_registry(bad, today=date(2026, 12, 27))
        with self.assertRaises(ValueError): e.validate_registry(self.seed, published=self.before | {"2026-12"})

    def test_warsaw_month_boundary(self):
        from datetime import datetime, timezone
        utc = datetime(2026, 12, 31, 23, 10, tzinfo=timezone.utc)
        self.assertEqual(utc.astimezone(e.WARSAW).date(), date(2027, 1, 1))


if __name__ == "__main__":
    unittest.main()
