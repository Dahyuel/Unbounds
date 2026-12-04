"""Freeze the provisional calibration shape and detect sibling split leakage."""
from collections import Counter, defaultdict
import csv
import hashlib
import json
from pathlib import Path
import unittest

from evaluate_relevance import LANGUAGES, validate_fixture


FIXTURE_DIR = Path(__file__).resolve().parents[2] / "datasets" / "relevance"


class CalibrationFixtureTests(unittest.TestCase):
    def setUp(self):
        raw = (FIXTURE_DIR / "trusted-calibration-v1.json").read_bytes()
        self.assertEqual(hashlib.sha256(raw).hexdigest(),
                         "6f85f6852799319f04ba9834f2225164a87d463c9dfe9f61bb10222152c2743e")
        self.fixture = json.loads(raw)
        self.cases = {case["case_id"]: case for case in self.fixture["cases"]}

    def test_balanced_families_and_complete_evidence(self):
        corpora = validate_fixture(self.fixture)
        self.assertEqual(dict.fromkeys(LANGUAGES, 12), {lang: len(docs) for lang, docs in corpora.items()})
        self.assertEqual(len(self.cases), 36)
        families = defaultdict(list)
        for case in self.cases.values():
            families[case["scenario_family"]].append(case)
        self.assertEqual(len(families), 12)
        domain_outcomes = Counter()
        for family in families.values():
            self.assertEqual({c["split"] for c in family}, {"calibration"})
            self.assertEqual({c["language"] for c in family}, set(LANGUAGES))
            self.assertEqual(len(family), len(LANGUAGES))
            self.assertEqual({c["domain"] for c in family}, {family[0]["domain"]})
            self.assertEqual({len(c["relevant_document_ids"]) for c in family},
                             {len(family[0]["relevant_document_ids"])})
            evidence_count = len(family[0]["relevant_document_ids"])
            self.assertIn(evidence_count, (0, 2))
            domain_outcomes[(family[0]["domain"], evidence_count)] += 1
        self.assertEqual(len(domain_outcomes), 12)
        self.assertTrue(all(count == 1 for count in domain_outcomes.values()))

    def test_review_queue_labels_are_provisional(self):
        with (FIXTURE_DIR / "trusted-calibration-v1-review.csv").open(encoding="utf-8", newline="") as file:
            rows = list(csv.DictReader(file))
        self.assertEqual(len(rows), len(self.cases))
        self.assertEqual({row["case_id"] for row in rows}, set(self.cases))
        for row in rows:
            case = self.cases[row["case_id"]]
            for field in ("scenario_family", "domain", "language", "split", "review_status"):
                self.assertEqual(row[field], case[field])
            ids = row["expected_source_ids"].split(";") if row["expected_source_ids"] else []
            self.assertEqual(ids, case["relevant_document_ids"])
            self.assertEqual(row["answerability"], "answerable" if ids else "unanswerable")
            if row["review_status"] == "pending_independent_human_review":
                self.assertFalse(row["reviewer"] or row["adjudication"])
