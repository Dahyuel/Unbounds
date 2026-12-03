import unittest

from evaluate_relevance import metrics


class RelevanceMetricsTest(unittest.TestCase):
    def test_binary_relevance_and_no_answer_are_reported_separately(self):
        rows = [
            {"relevant_document_ids": ["match-a", "match-b"], "ranked_document_ids": ["other", "match-a"]},
            {"relevant_document_ids": [], "ranked_document_ids": []},
            {"relevant_document_ids": [], "ranked_document_ids": ["other"]},
        ]
        detail = metrics(rows)
        self.assertEqual(detail["recall_at_1"], 0)
        self.assertEqual(detail["recall_at_5"], 0.5)
        self.assertEqual(detail["mrr_at_10"], 0.5)
        self.assertLess(detail["ndcg_at_10"], 0.5)
        self.assertEqual(detail["empty_results_for_no_answer"], 1)
        self.assertEqual(detail["empty_rate_for_no_answer"], 0.5)

    def test_empty_sets_do_not_invent_values(self):
        self.assertIsNone(metrics([])["recall_at_1"])
        self.assertIsNone(metrics([])["empty_rate_for_no_answer"])
