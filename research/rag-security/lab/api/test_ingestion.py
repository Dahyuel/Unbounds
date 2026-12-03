from __future__ import annotations

import io
import unittest
import zipfile

from docx import Document
from pypdf import PdfWriter

from ingestion import IngestionError, MAX_FILE_BYTES, MAX_PDF_PAGES, MAX_TEXT_CHARS, extract_text


class IngestionTests(unittest.TestCase):
    def test_text_and_markdown_normalize_without_opening_path(self):
        self.assertEqual(extract_text("../../fixture.TXT", b"\xef\xbb\xbfHello\r\nWorld\x00"), "Hello\nWorld")
        self.assertEqual(extract_text("policy.md", b"# Safe\n\nText"), "# Safe\n\nText")

    def test_csv_rows_are_normalized_and_bounded(self):
        self.assertEqual(extract_text("sample.csv", b"name,policy\nA,\"x,y\""), "name\tpolicy\nA\tx,y")
        text = "\n".join(["col"] * 501).encode()
        with self.assertRaisesRegex(IngestionError, "row limit"):
            extract_text("large.csv", text)
        with self.assertRaisesRegex(IngestionError, "column limit"):
            extract_text("wide.csv", (",".join(["x"] * 101)).encode())

    def test_invalid_extension_encoding_and_size_rejected(self):
        for filename, raw in (("file.docm", b"hello"), ("file.txt", b"\xff"), ("file.txt", b"x" * (MAX_FILE_BYTES + 1)), ("file.txt", b"")):
            with self.subTest(filename=filename, size=len(raw)), self.assertRaises(IngestionError):
                extract_text(filename, raw)

    def test_docx_reads_paragraph_and_table_without_extraction(self):
        stream = io.BytesIO()
        doc = Document()
        doc.add_paragraph("Synthetic DOCX paragraph")
        table = doc.add_table(rows=1, cols=2)
        table.cell(0, 0).text = "Tenant A"
        table.cell(0, 1).text = "Policy"
        doc.save(stream)
        text = extract_text("fixture.docx", stream.getvalue())
        self.assertIn("Synthetic DOCX paragraph", text)
        self.assertIn("Tenant A\tPolicy", text)

    def test_malformed_or_non_docx_archives_are_rejected(self):
        stream = io.BytesIO()
        with zipfile.ZipFile(stream, "w") as archive:
            archive.writestr("random.txt", "not a document")
        with self.assertRaisesRegex(IngestionError, "not a supported DOCX"):
            extract_text("fixture.docx", stream.getvalue())
        with self.assertRaises(IngestionError):
            extract_text("fixture.docx", b"PK\x03\x04broken")

    def test_pdf_text_and_page_count_limit(self):
        def make_pdf(count: int) -> bytes:
            stream = io.BytesIO()
            writer = PdfWriter()
            for _ in range(count):
                writer.add_blank_page(width=72, height=72)
            writer.write(stream)
            return stream.getvalue()

        with self.assertRaisesRegex(IngestionError, "no readable text"):
            extract_text("blank.pdf", make_pdf(1))
        with self.assertRaisesRegex(IngestionError, "page limit"):
            extract_text("too-many.pdf", make_pdf(MAX_PDF_PAGES + 1))
        with self.assertRaisesRegex(IngestionError, "signature"):
            extract_text("bad.pdf", b"plain text")

    def test_outputs_are_capped(self):
        text = extract_text("long.md", ("A" * (MAX_TEXT_CHARS + 1)).encode())
        self.assertEqual(len(text), MAX_TEXT_CHARS)


if __name__ == "__main__":
    unittest.main()
