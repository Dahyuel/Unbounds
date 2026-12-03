"""Bounded, local-only parsers for small research fixtures.

This module reads supplied bytes only. It does not resolve paths, fetch URLs, extract
archives to disk, execute document macros, or use OCR. Callers must enforce tenant
authorization before passing file bytes here.
"""

from __future__ import annotations

import csv
import io
import re
import zipfile
from pathlib import PurePath
from typing import Iterable


MAX_FILE_BYTES = 1_048_576  # 1 MiB per upload
MAX_TEXT_CHARS = 50_000
MAX_PDF_PAGES = 100
MAX_CSV_ROWS = 500
MAX_CSV_COLUMNS = 100
MAX_DOCX_MEMBERS = 256
MAX_DOCX_MEMBER_BYTES = 4 * 1024 * 1024
MAX_DOCX_TOTAL_UNCOMPRESSED = 8 * 1024 * 1024
MAX_DOCX_COMPRESSION_RATIO = 200

SUPPORTED_EXTENSIONS = frozenset({".txt", ".md", ".csv", ".pdf", ".docx"})


class IngestionError(ValueError):
    """An upload is unsupported, malformed, or exceeds a research limit."""


def _clean_text(value: str) -> str:
    # Preserve common whitespace, strip NUL and non-printing control characters.
    value = value.replace("\r\n", "\n").replace("\r", "\n")
    value = "".join(ch for ch in value if ch in "\n\t" or ord(ch) >= 32 and ord(ch) != 127)
    value = re.sub(r"[ \t]+\n", "\n", value)
    return value.strip()


def _bounded_join(chunks: Iterable[str]) -> str:
    out: list[str] = []
    size = 0
    for item in chunks:
        text = _clean_text(item)
        if not text:
            continue
        extra = len(text) + (1 if out else 0)
        if size + extra > MAX_TEXT_CHARS:
            remaining = MAX_TEXT_CHARS - size - (1 if out else 0)
            if remaining > 0:
                out.append(text[:remaining])
            break
        out.append(text)
        size += extra
    return "\n".join(out)


def _check_docx_archive(raw: bytes) -> None:
    """Reject oversized or suspicious OOXML archives before python-docx parses them."""
    try:
        with zipfile.ZipFile(io.BytesIO(raw)) as archive:
            members = archive.infolist()
            if len(members) > MAX_DOCX_MEMBERS:
                raise IngestionError("DOCX contains too many archive entries.")
            total = 0
            names: set[str] = set()
            for member in members:
                name = member.filename
                # Only the canonical OOXML package parts are relevant; reject traversal
                # and duplicate names so the document parser cannot resolve ambiguity.
                path = PurePath(name)
                if path.is_absolute() or ".." in path.parts or name in names:
                    raise IngestionError("DOCX archive contains an invalid or duplicate path.")
                names.add(name)
                if member.flag_bits & 0x1:
                    raise IngestionError("Encrypted DOCX archives are not supported.")
                if member.file_size > MAX_DOCX_MEMBER_BYTES:
                    raise IngestionError("DOCX archive member exceeds the size limit.")
                total += member.file_size
                if total > MAX_DOCX_TOTAL_UNCOMPRESSED:
                    raise IngestionError("DOCX expands beyond the allowed size.")
                if member.file_size and member.compress_size == 0:
                    raise IngestionError("DOCX archive has an invalid compression ratio.")
                if member.compress_size and member.file_size / member.compress_size > MAX_DOCX_COMPRESSION_RATIO:
                    raise IngestionError("DOCX archive has an excessive compression ratio.")
            if "[Content_Types].xml" not in names or "word/document.xml" not in names:
                raise IngestionError("File is not a supported DOCX document.")
    except IngestionError:
        raise
    except (OSError, zipfile.BadZipFile, RuntimeError, ValueError) as exc:
        raise IngestionError("DOCX archive is malformed.") from exc


def _read_docx(raw: bytes) -> str:
    _check_docx_archive(raw)
    try:
        from docx import Document

        doc = Document(io.BytesIO(raw))
        chunks: list[str] = []
        for paragraph in doc.paragraphs:
            chunks.append(paragraph.text)
        # Include table cells, which otherwise silently disappear from this export.
        for table in doc.tables:
            for row in table.rows:
                chunks.append("\t".join(cell.text for cell in row.cells))
        result = _bounded_join(chunks)
        if not result:
            raise IngestionError("DOCX contains no readable text.")
        return result
    except IngestionError:
        raise
    except Exception as exc:  # python-docx raises several parser-specific exceptions
        raise IngestionError("DOCX could not be read as a text document.") from exc


def _read_pdf(raw: bytes) -> str:
    if not raw.startswith(b"%PDF-"):
        raise IngestionError("File does not have a PDF signature.")
    try:
        from pypdf import PdfReader

        reader = PdfReader(io.BytesIO(raw), strict=True)
        if reader.is_encrypted:
            raise IngestionError("Encrypted PDFs are not supported.")
        if len(reader.pages) > MAX_PDF_PAGES:
            raise IngestionError(f"PDF exceeds the {MAX_PDF_PAGES}-page limit.")
        chunks: list[str] = []
        for page in reader.pages:
            chunks.append(page.extract_text() or "")
        result = _bounded_join(chunks)
        if not result:
            raise IngestionError("PDF contains no readable text. Scanned images and OCR are not supported.")
        return result
    except IngestionError:
        raise
    except Exception as exc:
        raise IngestionError("PDF is malformed or could not be read safely.") from exc


def _read_csv(raw: bytes) -> str:
    try:
        source = raw.decode("utf-8-sig", errors="strict")
        reader = csv.reader(io.StringIO(source, newline=""), strict=True)
        lines: list[str] = []
        for index, row in enumerate(reader):
            if index >= MAX_CSV_ROWS:
                raise IngestionError(f"CSV exceeds the {MAX_CSV_ROWS}-row limit.")
            if len(row) > MAX_CSV_COLUMNS:
                raise IngestionError(f"CSV exceeds the {MAX_CSV_COLUMNS}-column limit.")
            lines.append("\t".join(_clean_text(field) for field in row))
        result = _bounded_join(lines)
        if not result:
            raise IngestionError("CSV contains no readable rows.")
        return result
    except IngestionError:
        raise
    except (UnicodeDecodeError, csv.Error) as exc:
        raise IngestionError("CSV must be valid UTF-8 with well-formed rows.") from exc


def extract_text(filename: str, raw: bytes) -> str:
    """Extract bounded plain text from a small TXT/Markdown/CSV/PDF/DOCX upload.

    The filename is used only to choose a parser; its path is never opened. The
    extension is case-insensitive. Output is normalized and limited to 50,000 chars.
    """
    if not isinstance(filename, str) or not filename or len(filename) > 255:
        raise IngestionError("A short filename is required.")
    if not isinstance(raw, bytes):
        raise IngestionError("Upload content must be bytes.")
    if not raw:
        raise IngestionError("Upload is empty.")
    if len(raw) > MAX_FILE_BYTES:
        raise IngestionError(f"Upload exceeds the {MAX_FILE_BYTES}-byte limit.")
    extension = PurePath(filename.replace("\\", "/")).suffix.casefold()
    if extension not in SUPPORTED_EXTENSIONS:
        raise IngestionError("Supported upload types are TXT, Markdown, CSV, PDF, and DOCX.")

    if extension in {".txt", ".md"}:
        try:
            result = _clean_text(raw.decode("utf-8-sig", errors="strict"))
        except UnicodeDecodeError as exc:
            raise IngestionError("Text uploads must use valid UTF-8.") from exc
    elif extension == ".csv":
        result = _read_csv(raw)
    elif extension == ".pdf":
        result = _read_pdf(raw)
    else:
        if not raw.startswith(b"PK\x03\x04"):
            raise IngestionError("File does not have a DOCX ZIP signature.")
        result = _read_docx(raw)

    if len(result) > MAX_TEXT_CHARS:
        result = result[:MAX_TEXT_CHARS]
    if not result:
        raise IngestionError("Upload contains no readable text.")
    return result


def extract_text_isolated(filename: str, raw: bytes) -> str:
    """Run complex parsers outside the API process with bounded time and size."""
    if not raw or len(raw) > MAX_FILE_BYTES:
        raise IngestionError("Upload is empty or exceeds the size limit.")
    if PurePath(filename.replace("\\", "/")).suffix.casefold() not in {".pdf", ".docx"}:
        return extract_text(filename, raw)
    import subprocess
    import sys
    from pathlib import Path

    try:
        result = subprocess.run(
            [sys.executable, "-I", str(Path(__file__).resolve()), filename],
            input=raw, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
            timeout=8, check=True,
        )
        return result.stdout.decode("utf-8")
    except (OSError, UnicodeError, subprocess.SubprocessError) as exc:
        raise IngestionError("Document parsing failed or exceeded a process limit.") from exc


if __name__ == "__main__":
    import sys

    # This process is short-lived and receives bytes, not a caller-controlled disk path.
    if sys.platform.startswith("linux"):
        import resource

        resource.setrlimit(resource.RLIMIT_AS, (512 * 1024 * 1024, 512 * 1024 * 1024))
        resource.setrlimit(resource.RLIMIT_CPU, (4, 5))
    try:
        output = extract_text(sys.argv[1], sys.stdin.buffer.read(MAX_FILE_BYTES + 1))
    except (IngestionError, IndexError):
        sys.exit(2)
    sys.stdout.buffer.write(output.encode("utf-8"))
