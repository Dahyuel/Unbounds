import math
import unittest
from unittest.mock import patch

from adapter import retrieve


def doc(id, title, text):
    return {"document_id": id, "title": title, "content": text, "source": "test", "language": "ar"}


class NativeHaystackTests(unittest.TestCase):
    def test_native_retrieval_filters_unrelated_and_keeps_finite_score(self):
        with patch("adapter.InMemoryBM25Retriever", wraps=__import__("adapter").InMemoryBM25Retriever) as native:
            result = retrieve("حضور", [doc("a", "سياسة حضور", "تجريبي"), doc("b", "استرداد", "تجريبي")])
        native.assert_called_once()
        self.assertEqual([row["document_id"] for row in result], ["a"])
        self.assertTrue(math.isfinite(result[0]["score"]))

    def test_empty_and_independent_snapshots(self):
        self.assertEqual(retrieve("refund", []), [])
        self.assertEqual(len(retrieve("refund", [doc("a", "Refund", "Example")])), 1)
        self.assertEqual(retrieve("refund", [doc("b", "Attendance", "Example")]), [])


if __name__ == "__main__":
    unittest.main()
