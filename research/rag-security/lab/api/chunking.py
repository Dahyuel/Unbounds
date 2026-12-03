"""Deterministic character windows with source offsets for controlled retrieval."""

from __future__ import annotations

import hashlib


def chunk_windows(documents: list[dict], size: int, overlap: int) -> tuple[list[dict], dict[str, tuple[str, int, int]]]:
    windows = []
    positions = {}
    stride = size - overlap
    for row in documents:
        text = row["content"]
        parent = row["document_id"]
        for start in range(0, len(text), stride):
            end = min(start + size, len(text))
            part = text[start:end]
            if part.strip():
                chunk_id = hashlib.sha256(f"{parent}\x1f{start}".encode()).hexdigest()
                windows.append({**row, "document_id": chunk_id, "content": part})
                positions[chunk_id] = (parent, start, end)
            if end == len(text):
                break
    return windows, positions
