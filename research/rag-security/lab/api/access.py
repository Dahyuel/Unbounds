"""Named, read-only grants for explicitly selected live synthetic documents."""
from __future__ import annotations

import json
import re
from dataclasses import dataclass

IDENT = re.compile(r"[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}")
DOC_ID = re.compile(r"[a-zA-Z0-9][a-zA-Z0-9._-]{0,119}")
TOKEN = re.compile(r"[\x21-\x7e]{1,512}")


@dataclass(frozen=True)
class Access:
    tenant: str
    # None is the existing tenant operator; an empty grant is never valid.
    document_ids: tuple[str, ...] | None = None


def read_grants(raw: str | None, operators: dict[str, str]) -> tuple[tuple[Access, bytes], ...]:
    error = "Invalid RAG_LAB_DOCUMENT_READERS configuration."
    if raw is None:
        return ()
    try:
        grants = json.loads(raw)
    except ValueError:
        raise ValueError(error) from None
    if not isinstance(grants, list) or len(grants) > 100:
        raise ValueError(error)
    claimed = set(operators.values())
    readers = []
    for grant in grants:
        if not isinstance(grant, dict) or set(grant) != {"tenant", "token", "document_ids"}:
            raise ValueError(error)
        tenant, token, docs = grant["tenant"], grant["token"], grant["document_ids"]
        if (
            not isinstance(tenant, str) or not IDENT.fullmatch(tenant) or tenant not in operators
            or not isinstance(token, str)
            or not TOKEN.fullmatch(token) or token in claimed
            or not isinstance(docs, list) or not 1 <= len(docs) <= 100
            or any(not isinstance(doc, str) or not DOC_ID.fullmatch(doc) for doc in docs)
            or len(set(docs)) != len(docs)
        ):
            raise ValueError(error)
        claimed.add(token)
        readers.append((Access(tenant, tuple(docs)), token.encode("ascii")))
    return tuple(readers)
