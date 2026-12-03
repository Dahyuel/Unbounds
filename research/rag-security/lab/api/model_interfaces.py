"""Opt-in, loopback-only interfaces for local model services.

No model is enabled
or selected by default, and there is no hosted-provider fallback.
"""
from __future__ import annotations

import ipaddress
import json
import math
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from typing import Any, Protocol, Sequence

DEFAULT_TIMEOUT_SECONDS = 10.0
MAX_TIMEOUT_SECONDS = 120.0
MAX_RESPONSE_BYTES = 2 * 1024 * 1024
MAX_INPUT_CHARS = 50_000
MAX_BATCH = 64
MAX_VECTOR_DIMENSIONS = 16_384


class ModelInterfaceError(RuntimeError):
    """Safe, non-sensitive error suitable for returning to an application."""


class ModelDisabledError(ModelInterfaceError):
    pass


class ModelTransportError(ModelInterfaceError):
    pass


class EmbeddingProvider(Protocol):
    def embed(self, texts: Sequence[str]) -> list[list[float]]: ...


class RerankingProvider(Protocol):
    def rerank(self, query: str, documents: Sequence[str]) -> list[float]: ...


class GenerationProvider(Protocol):
    def generate(self, messages: Sequence[dict[str, str]], *, max_tokens: int = 512) -> str: ...


class Transport(Protocol):
    def post(self, url: str, headers: dict[str, str], body: bytes, *,
             timeout: float, max_bytes: int) -> tuple[int, bytes]: ...


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req: Any, fp: Any, code: int, msg: str,
                         headers: Any, newurl: str) -> None:
        return None


class UrllibTransport:
    """Small bounded HTTP transport; never follows redirects or proxy settings."""
    def post(self, url: str, headers: dict[str, str], body: bytes, *,
             timeout: float, max_bytes: int) -> tuple[int, bytes]:
        request = urllib.request.Request(url, data=body, headers=headers, method="POST")
        opener = urllib.request.build_opener(_NoRedirect, urllib.request.ProxyHandler({}))
        try:
            response = opener.open(request, timeout=timeout)
        except urllib.error.HTTPError as exc:
            # HTTPError is a response, including a redirect. Do not follow it.
            with exc:
                data = exc.read(max_bytes + 1)
                if len(data) > max_bytes:
                    raise ModelTransportError("Local model response exceeded size limit") from None
                return exc.code, data
        except (urllib.error.URLError, TimeoutError, OSError):
            raise ModelTransportError("Local model request failed") from None
        with response:
            data = response.read(max_bytes + 1)
            if len(data) > max_bytes:
                raise ModelTransportError("Local model response exceeded size limit")
            return response.status, data


@dataclass(frozen=True)
class LocalModelConfig:
    """Configuration has no implicit endpoint or model name."""
    enabled: bool = False
    base_url: str = ""
    model: str = ""
    api_key: str | None = None
    timeout_seconds: float = DEFAULT_TIMEOUT_SECONDS
    max_response_bytes: int = MAX_RESPONSE_BYTES

    def validated_base_url(self) -> str:
        if not self.enabled:
            raise ModelDisabledError("Local model interfaces are disabled")
        if not isinstance(self.timeout_seconds, (int, float)) or not (0 < self.timeout_seconds <= MAX_TIMEOUT_SECONDS):
            raise ModelInterfaceError("Timeout must be greater than zero and at most 120 seconds")
        if not isinstance(self.max_response_bytes, int) or not (1 <= self.max_response_bytes <= MAX_RESPONSE_BYTES):
            raise ModelInterfaceError("Response size limit is invalid")
        if not isinstance(self.model, str) or not self.model.strip() or len(self.model) > 200:
            raise ModelInterfaceError("An explicit local model identifier is required")
        try:
            parsed = urllib.parse.urlsplit(self.base_url)
            if parsed.scheme != "http" or parsed.username or parsed.password or parsed.query or parsed.fragment:
                raise ValueError
            host = parsed.hostname
            port = parsed.port
            if not host:
                raise ValueError
            # localhost or a literal loopback IP only; reject DNS names to prevent rebinding.
            if host.lower() != "localhost":
                if not ipaddress.ip_address(host).is_loopback:
                    raise ValueError
            elif port is None:
                port = 80
            if port is not None and not (1 <= port <= 65535):
                raise ValueError
            if parsed.path not in ("", "/"):
                raise ValueError
        except (ValueError, UnicodeError):
            raise ModelInterfaceError("Endpoint must be a plain HTTP loopback URL without credentials or path") from None
        return f"http://127.0.0.1:{port}" if host.lower() == "localhost" else f"http://{parsed.netloc}"


class LocalOpenAICompatibleAdapter(EmbeddingProvider, RerankingProvider, GenerationProvider):
    """OpenAI-shaped embeddings/chat client restricted to a local loopback server."""
    def __init__(self, config: LocalModelConfig, transport: Transport | None = None):
        self.config = config
        self.transport = transport or UrllibTransport()

    def _post_json(self, endpoint: str, payload: dict[str, Any]) -> dict[str, Any]:
        base = self.config.validated_base_url()
        headers = {"Content-Type": "application/json", "Accept": "application/json"}
        if self.config.api_key:
            if not isinstance(self.config.api_key, str) or len(self.config.api_key) > 4096:
                raise ModelInterfaceError("Local credential is invalid")
            headers["Authorization"] = f"Bearer {self.config.api_key}"
        body = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        try:
            status, raw = self.transport.post(
                base + endpoint, headers, body,
                timeout=float(self.config.timeout_seconds), max_bytes=self.config.max_response_bytes,
            )
        except ModelInterfaceError:
            raise
        except Exception:
            # Do not propagate transport exception text; it may contain credentials/input.
            raise ModelTransportError("Local model request failed") from None
        if status < 200 or status >= 300:
            raise ModelTransportError("Local model server returned a non-success response")
        try:
            parsed = json.loads(raw)
        except (ValueError, UnicodeDecodeError):
            raise ModelTransportError("Local model server returned invalid JSON") from None
        if not isinstance(parsed, dict):
            raise ModelTransportError("Local model server returned an invalid response")
        return parsed

    def embed(self, texts: Sequence[str]) -> list[list[float]]:
        if not texts or len(texts) > MAX_BATCH:
            raise ModelInterfaceError("Embedding batch size is invalid")
        if any(not isinstance(t, str) or not t or len(t) > MAX_INPUT_CHARS for t in texts):
            raise ModelInterfaceError("Embedding input is invalid")
        response = self._post_json("/v1/embeddings", {"model": self.config.model, "input": list(texts)})
        data = response.get("data")
        if not isinstance(data, list) or len(data) != len(texts):
            raise ModelTransportError("Local model server returned invalid embeddings")
        vectors: list[list[float]] = []
        for item in data:
            vector = item.get("embedding") if isinstance(item, dict) else None
            if not isinstance(vector, list) or not vector or len(vector) > MAX_VECTOR_DIMENSIONS:
                raise ModelTransportError("Local model server returned invalid embeddings")
            if any(isinstance(x, bool) or not isinstance(x, (int, float)) or not math.isfinite(x) for x in vector):
                raise ModelTransportError("Local model server returned invalid embeddings")
            vectors.append([float(x) for x in vector])
        return vectors

    def rerank(self, query: str, documents: Sequence[str]) -> list[float]:
        """Read all one-per-document results from a loopback /v1/rerank endpoint."""
        if (not isinstance(query, str) or not query or len(query) > 2000
                or not 1 <= len(documents) <= 40
                or any(not isinstance(d, str) or not 1 <= len(d) <= 2500 for d in documents)):
            raise ModelInterfaceError("Reranking request is invalid")
        response = self._post_json("/v1/rerank", {
            "model": self.config.model, "query": query, "documents": list(documents), "top_n": len(documents),
        })
        results = response.get("results")
        if not isinstance(results, list) or len(results) != len(documents):
            raise ModelTransportError("Local reranker returned invalid results")
        scores: dict[int, float] = {}
        for row in results:
            if not isinstance(row, dict):
                raise ModelTransportError("Local reranker returned invalid results")
            i, score = row.get("index"), row.get("relevance_score")
            if (type(i) is not int or i in scores or not 0 <= i < len(documents)
                    or type(score) not in (int, float) or abs(score) > 1e100 or not math.isfinite(score)):
                raise ModelTransportError("Local reranker returned invalid results")
            scores[i] = float(score)
        return [scores[i] for i in range(len(documents))]

    def generate(self, messages: Sequence[dict[str, str]], *, max_tokens: int = 512) -> str:
        if not messages or len(messages) > 64 or not (1 <= max_tokens <= 4096):
            raise ModelInterfaceError("Generation request is invalid")
        allowed_roles = {"system", "user", "assistant"}
        clean: list[dict[str, str]] = []
        for message in messages:
            if (not isinstance(message, dict) or set(message) != {"role", "content"}
                    or message["role"] not in allowed_roles or not isinstance(message["content"], str)
                    or len(message["content"]) > MAX_INPUT_CHARS):
                raise ModelInterfaceError("Generation message is invalid")
            clean.append({"role": message["role"], "content": message["content"]})
        response = self._post_json("/v1/chat/completions", {
            "model": self.config.model, "messages": clean, "max_tokens": max_tokens,
        })
        choices = response.get("choices")
        try:
            content = choices[0]["message"]["content"]
        except (TypeError, KeyError, IndexError):
            raise ModelTransportError("Local model server returned invalid generated text") from None
        if not isinstance(content, str) or len(content) > MAX_RESPONSE_BYTES:
            raise ModelTransportError("Local model server returned invalid generated text")
        return content


class DisabledReranker:
    """Explicit placeholder until a concrete, local reranker is configured."""
    def rerank(self, query: str, documents: Sequence[str]) -> list[float]:
        raise ModelDisabledError("Reranking is not configured")
