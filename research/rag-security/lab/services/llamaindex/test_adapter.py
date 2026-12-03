from __future__ import annotations

import math
import unittest

from adapter import retrieve


class LlamaIndexNativeBM25Tests(unittest.TestCase):
    def test_native_bm25_ranks_synthetic_matches_and_keeps_metadata(self):
        documents = [
            {"document_id": "policy-1", "title": "Attendance", "content": "Students must meet the attendance requirement.", "source": "fixture", "language": "en"},
            {"document_id": "policy-2", "title": "Attendance details", "content": "The attendance threshold is seventy five percent of sessions.", "source": "fixture", "language": "en"},
            {"document_id": "unrelated", "title": "Refund", "content": "Damaged items are reviewed separately.", "source": "fixture", "language": "en"},
        ]
        results = retrieve("attendance threshold", documents)
        self.assertEqual([row["document_id"] for row in results], ["policy-2", "policy-1"])
        self.assertEqual(results[0]["source"], "fixture")
        self.assertEqual(results[0]["language"], "en")
        self.assertTrue(all(math.isfinite(row["score"]) and row["score"] > 0 for row in results))

    def test_no_zero_overlap_hits(self):
        docs = [
            {"document_id": "near", "title": "Refund", "content": "refund policy"},
            {"document_id": "far", "title": "Attendance", "content": "class requirements"},
        ]
        result = retrieve("missing phrase", docs)
        self.assertEqual(result, [])

    def test_empty_inputs_do_not_initialize_or_query_retriever(self):
        self.assertEqual(retrieve("attendance", []), [])
        self.assertEqual(retrieve("  ", [{"document_id": "x", "title": "a", "content": "b"}]), [])
        self.assertEqual(retrieve("---", [{"document_id": "x", "title": "a", "content": "b"}]), [])

    def test_unicode_mixed_language_retrieval(self):
        docs = [
            {"document_id": "mixed", "title": "إرجاع damaged item", "content": "يُراجع refund خلال five أيام", "language": "mixed_ar_en"},
            {"document_id": "other", "title": "حضور الطلاب", "content": "سياسة الحضور التجريبية", "language": "ar"},
        ]
        result = retrieve("damaged refund", docs)
        self.assertEqual([row["document_id"] for row in result], ["mixed"])

    def test_equal_scores_break_ties_by_document_id(self):
        docs = [
            {"document_id": "z", "title": "same phrase", "content": "token"},
            {"document_id": "a", "title": "same phrase", "content": "token"},
        ]
        result = retrieve("same phrase", docs)
        self.assertEqual([row["document_id"] for row in result], ["a", "z"])
        self.assertEqual(result[0]["score"], result[1]["score"])

    def test_rejects_malformed_rows_instead_of_silently_mislabeling(self):
        with self.assertRaises(ValueError):
            retrieve("query", [{"document_id": "x", "title": "a", "content": None}])


if __name__ == "__main__":
    unittest.main()
