from adapter import retrieve
from app import build_from_env

app = build_from_env(framework="haystack", ranker=retrieve)
