from __future__ import annotations

import math
import unittest

from adapter import retrieve


def doc(document_id: str, title: str, content: str) -> dict[str, str]:
    return {
        "document_id": document_id,
        "title": title,
        "content": content,
        "source": "synthetic-test",
        "language": "en",
    }


class LangChainAdapterTests(unittest.TestCase):
    def test_uses_native_retriever_and_returns_only_query_matches(self):
        rows = [
            doc("policy-b", "Return request", "Submit a damaged item photo and order ID."),
            doc("policy-a", "Damaged item return", "A damaged item requires a photo."),
            doc("unrelated", "Office hours", "The campus library closes on Friday."),
        ]
        results = retrieve("damaged item photo", rows)
        self.assertEqual({row["document_id"] for row in results}, {"policy-a", "policy-b"})
        self.assertEqual(results[0]["document_id"], "policy-a")
        self.assertTrue(all(math.isfinite(row["score"]) and row["score"] > 0 for row in results))
        self.assertTrue(all("_tokens" not in row for row in results))

    def test_zero_hits_do_not_return_all_documents(self):
        rows = [doc("one", "Synthetic policy", "Refunds are reviewed promptly.")]
        self.assertEqual(retrieve("unmatched query terms", rows), [])

    def test_empty_inputs_and_unicode_arabic(self):
        arabic = doc("ar-1", "سياسة الاسترجاع", "اطلب صورة للمنتج التالف.")
        self.assertEqual(retrieve("", [arabic]), [])
        self.assertEqual(retrieve("غير موجود", [arabic]), [])
        matches = retrieve("المنتج التالف", [arabic])
        self.assertEqual([item["document_id"] for item in matches], ["ar-1"])

    def test_ties_are_stable_by_document_id(self):
        rows = [doc("z", "common", "shared token"), doc("a", "common", "shared token")]
        self.assertEqual([x["document_id"] for x in retrieve("shared", rows)], ["a", "z"])

    def test_missing_required_fields_fail_closed(self):
        with self.assertRaises(ValueError):
            retrieve("query", [{"document_id": "incomplete"}])


if __name__ == "__main__":
    unittest.main()
