import unittest

from calibrate_dense_cutoff import select


def receipt(split, positive, negative, group=None):
    return {"mode": "dense", "split": split, "model": "fixture", "model_revision": "fixture",
            "scoring_config_sha256": "1" * 64, "rows": [
        {"case_id": f"{split}-answer", "scenario_family": group or f"{split}-a", "language": "en",
         "status": "completed", "relevant_document_ids": ["one", "two"],
         "hits": [{"document_id": "one", "score": .9}, {"document_id": "two", "score": positive}]},
        {"case_id": f"{split}-negative", "scenario_family": f"{split}-b", "language": "ar",
         "status": "completed", "relevant_document_ids": [],
         "hits": [{"document_id": "three", "score": negative}]},
        {"case_id": f"{split}-fail", "scenario_family": f"{split}-c", "language": "en",
         "status": "failed", "relevant_document_ids": [], "hits": []},
    ]}


class CalibrationTests(unittest.TestCase):
    def test_keeps_both_sources_and_counts_failures(self):
        report = select(receipt("development", .8, .5), receipt("validation", .7, .4), 1)
        self.assertGreater(report["candidate_cosine_cutoff"], .5)
        self.assertLessEqual(report["candidate_cosine_cutoff"], .8)
        self.assertEqual(report["validation"]["selected_cutoff"]["clean_empty"], 1)
        self.assertEqual(report["validation"]["selected_cutoff"]["failed"], 1)
        self.assertEqual(report["validation"]["selected_cutoff"]["answerable_with_all_evidence"], 1)

    def test_validation_scores_do_not_select_cutoff(self):
        dev = receipt("development", .8, .5)
        before = select(dev, receipt("validation", .95, .04), 1)["candidate_cosine_cutoff"]
        after = select(dev, receipt("validation", .35, .99), 1)["candidate_cosine_cutoff"]
        self.assertEqual(before, after)

    def test_excludes_sibling_leakage(self):
        with self.assertRaisesRegex(ValueError, "scenario families"):
            select(receipt("development", .8, .5, "shared"), receipt("validation", .7, .4, "shared"), 1)

    def test_rejects_held_out_and_non_dense(self):
        dev = receipt("development", .8, .5)
        with self.assertRaisesRegex(ValueError, "validation"):
            select(dev, receipt("held-out", .7, .4), 1)
        dev["mode"] = "hybrid"
        with self.assertRaisesRegex(ValueError, "dense"):
            select(dev, receipt("validation", .7, .4), 1)


if __name__ == "__main__":
    unittest.main()
