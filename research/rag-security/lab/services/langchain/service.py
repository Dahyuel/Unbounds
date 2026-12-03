"""Independent FastAPI service entry point using the shared contract API."""

try:  # package execution from `services.langchain`
    from .adapter import retrieve
except ImportError:  # direct module execution via `--app-dir`
    from adapter import retrieve

from app import build_from_env

app = build_from_env(framework="langchain", ranker=retrieve)
