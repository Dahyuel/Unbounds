"""Standalone LlamaIndex research service entry point.

Run with PYTHONPATH=research/rag-security/lab/api and
uvicorn service:app --app-dir research/rag-security/lab/services/llamaindex.
"""
from adapter import retrieve
from app import build_from_env

app = build_from_env(framework="llamaindex", ranker=retrieve)
