from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

ENGINE_DIR = Path(__file__).resolve().parents[1]
ROOT = next(
    (candidate for candidate in Path(__file__).resolve().parents if (candidate / "apps").is_dir()),
    ENGINE_DIR,
)
load_dotenv(ROOT / ".env")
load_dotenv(ENGINE_DIR / ".env", override=True)


def _integer(name: str, default: int, low: int, high: int) -> int:
    try:
        value = int(os.getenv(name, str(default)))
    except ValueError as exc:
        raise RuntimeError(f"{name} must be an integer") from exc
    if not low <= value <= high:
        raise RuntimeError(f"{name} must be between {low} and {high}")
    return value


DATABASE_URL = os.getenv("DATABASE_URL", "")
ENGINE_TOKEN = os.getenv("RAG_ENGINE_TOKEN", "")
OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY", "")
OPENROUTER_MODEL = os.getenv("OPENROUTER_MODEL", "openai/gpt-6-luna")
OPENROUTER_BASE_URL = os.getenv("OPENROUTER_BASE_URL", "https://openrouter.ai/api/v1").rstrip("/")
MAX_TEST_CASES = _integer("RAG_MAX_TEST_CASES", 2, 2, 10)
MAX_CONCURRENT_LLM_CALLS = _integer("RAG_MAX_CONCURRENT_LLM_CALLS", 2, 1, 2)
LLM_TIMEOUT_SECONDS = _integer("RAG_LLM_TIMEOUT_SECONDS", 45, 5, 120)
LLM_MAX_OUTPUT_TOKENS = _integer("RAG_LLM_MAX_OUTPUT_TOKENS", 300, 50, 1000)
LLM_MAX_RETRIES = _integer("RAG_LLM_MAX_RETRIES", 1, 0, 2)
QUEUE_LIMIT = _integer("RAG_QUEUE_LIMIT", 20, 1, 100)
