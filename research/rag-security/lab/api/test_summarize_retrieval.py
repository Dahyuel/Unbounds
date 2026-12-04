import unittest

from summarize_retrieval import METRICS, normalize_rows, row_scores, summarize


def row(case_id, relevant, ranked, language="en", status="completed"):
    return {"case_id": case_id, "language": language, "relevant_document_ids": relevant,
            "ranked_document_ids": ranked, "status": status}


class RetrievalSummaryTest(unittest.TestCase):
    def test_rank_metrics_use_relevant_count_and_standard_discount(self):
        scores = row_scores(row("q", ["a", "b"], ["x", "a", "b"]))
        self.assertEqual(scores["recall_at_1"], 0)
        self.assertEqual(scores["recall_at_5"], 1)
        self.assertAlmostEqual(scores["mrr_at_10"], 0.5)
        self.assertAlmostEqual(scores["ndcg_at_10"], (1 / 2 + 1 / 1.58496250072) / (1 + 1 / 1.58496250072))

    def test_failures_are_not_abstentions_or_rank_misses(self):
        a = [row("answer", ["d"], ["d"]), row("missing", ["x"], [], status="unavailable"),
             row("negative", [], [])]
        report = summarize([("A", a)])["runs"]["A"]["overall"]
        self.assertEqual(report["attempted_cases"], 3)
        self.assertEqual(report["completed_cases"], 2)
        self.assertEqual(report["failed_cases"], 1)
        self.assertEqual(report["answerable_completed_cases"], 1)
        self.assertEqual(report["no_answer_total_cases"], 1)
        self.assertEqual(report["clean_empty_results_on_no_answer"], 1)
        self.assertEqual(report["metrics"]["recall_at_1"], 1.0)

    def test_paired_language_metrics_and_bootstrap_are_deterministic(self):
        baseline = [row("en1", ["d"], ["x"]), row("ar1", ["d"], ["x"], "ar")]
        candidate = [row("en1", ["d"], ["d"]), row("ar1", ["d"], ["x"], "ar")]
        a = summarize([("base", baseline), ("candidate", candidate)])
        b = summarize([("base", baseline), ("candidate", candidate)])
        comparison = a["paired_comparisons"]["base vs candidate"]
        self.assertEqual(comparison, b["paired_comparisons"]["base vs candidate"])
        self.assertEqual(comparison["by_metric"]["recall_at_1"]["cases"], 2)
        self.assertEqual(comparison["by_metric"]["recall_at_1"]["mean_difference"], 0.5)
        self.assertEqual(comparison["by_language"]["en"]["recall_at_1"]["mean_difference"], 1.0)
        self.assertEqual(set(METRICS), set(a["runs"]["base"]["overall"]["metrics"]))

    def test_paired_intervals_use_families_and_require_known_grouping(self):
        base = [row("a-en", ["d"], ["d"]), row("a-ar", ["d"], ["d"], "ar"), row("b-en", ["d"], ["x"])]
        candidate = [row("a-en", ["d"], ["x"]), row("a-ar", ["d"], ["x"], "ar"), row("b-en", ["d"], ["d"])]
        def result(left, right):
            return summarize([("a", left), ("b", right)])["paired_comparisons"]["a vs b"]["by_metric"]["recall_at_1"]
        self.assertIsNone(result(base, candidate)["ci_95"])
        grouped = lambda rows: [r | {"scenario_family": r["case_id"].split("-")[0]} for r in rows]
        diff = result(grouped(base), grouped(candidate))
        self.assertEqual(diff["families"], 2)
        self.assertEqual(diff["cases"], 3)
        self.assertEqual(diff["ci_95"], [-1.0, 1.0])

    def test_request_failure_is_excluded_from_paired_difference(self):
        baseline = [row("q1", ["d"], ["d"]), row("q2", ["d"], ["d"])]
        candidate = [row("q1", ["d"], ["x"]), row("q2", ["d"], [], status="failed")]
        comparison = summarize([("base", baseline), ("candidate", candidate)])["paired_comparisons"]["base vs candidate"]
        self.assertEqual(comparison["paired_difference_direction"], "candidate minus base")
        self.assertEqual(comparison["by_metric"]["recall_at_1"]["cases"], 1)
        self.assertEqual(comparison["by_metric"]["recall_at_1"]["mean_difference"], -1.0)

    def test_rejects_cross_run_label_or_language_disagreement(self):
        with self.assertRaisesRegex(ValueError, "disagree"):
            summarize([("a", [row("q", ["doc"], ["doc"])]),
                       ("b", [row("q", ["other"], ["other"])])])

    def test_legacy_screen_schema_preserves_known_rank_and_reports_denominator(self):
        run = {"by_language": {"en": {"predictions": [
            {"case_id": "q1", "relevant_rank": 2, "ranked_top_10": ["wrong", "actual"]},
            {"case_id": "q2", "relevant_rank": None, "ranked_top_10": ["wrong"]},
        ]}}}
        parsed = normalize_rows(run)
        result = summarize([("legacy", parsed)])
        overall = result["runs"]["legacy"]["overall"]
        self.assertEqual(overall["metrics"]["recall_at_1"], 0)
        self.assertEqual(overall["metrics"]["recall_at_5"], 0.5)
        self.assertEqual(overall["answerable_completed_cases"], 2)

    def test_duplicate_ids_rejected(self):
        with self.assertRaisesRegex(ValueError, "duplicate"):
            normalize_rows({"predictions": [row("q", ["d"], ["d", "d"]) ]})


if __name__ == "__main__":
    unittest.main()
