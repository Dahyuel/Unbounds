from __future__ import annotations

import json
import unittest

from model_interfaces import (
    DisabledReranker,
    LocalModelConfig,
    LocalOpenAICompatibleAdapter,
    ModelDisabledError,
    ModelInterfaceError,
    ModelTransportError,
    MAX_RESPONSE_BYTES,
)


class FixtureTransport:
    def __init__(self, status=200, payload=None, *, raw=None):
        self.status = status
        self.payload = payload if payload is not None else {}
        self.raw = raw
        self.calls = []

    def post(self, url, headers, body, *, timeout, max_bytes):
        self.calls.append((url, headers, json.loads(body), timeout, max_bytes))
        encoded = self.raw if self.raw is not None else json.dumps(self.payload).encode()
        if len(encoded) > max_bytes:
            raise ModelTransportError("Local model response exceeded size limit")
        return self.status, encoded


def config(**kwargs):
    values = {"enabled": True, "base_url": "http://127.0.0.1:11434", "model": "fixture-model"}
    values.update(kwargs)
    return LocalModelConfig(**values)


class LocalModelInterfaceTests(unittest.TestCase):
    def test_disabled_by_default_and_never_sends(self):
        transport = FixtureTransport()
        adapter = LocalOpenAICompatibleAdapter(LocalModelConfig(), transport)
        with self.assertRaises(ModelDisabledError):
            adapter.embed(["hello"])
        self.assertEqual(transport.calls, [])

    def test_rejects_public_hosts_and_misconfigured_endpoints(self):
        for url in ("https://127.0.0.1:11434", "http://example.test", "http://127.0.0.1.attacker.test",
                    "http://user:pass@127.0.0.1", "http://127.0.0.1:11434/path", "http://127.0.0.1?x=1"):
            with self.subTest(url=url):
                adapter = LocalOpenAICompatibleAdapter(config(base_url=url), FixtureTransport())
                with self.assertRaises(ModelInterfaceError):
                    adapter.embed(["hello"])

    def test_embedding_request_and_finite_fixture_response(self):
        transport = FixtureTransport(payload={"data": [{"embedding": [0.25, -1]}]})
        result = LocalOpenAICompatibleAdapter(config(), transport).embed(["synthetic text"])
        self.assertEqual(result, [[0.25, -1.0]])
        url, _, payload, timeout, limit = transport.calls[0]
        self.assertEqual(url, "http://127.0.0.1:11434/v1/embeddings")
        self.assertEqual(payload, {"model": "fixture-model", "input": ["synthetic text"]})
        self.assertGreater(timeout, 0)
        self.assertLessEqual(timeout, 120)
        self.assertLessEqual(limit, MAX_RESPONSE_BYTES)

    def test_rejects_nonfinite_or_malformed_embeddings(self):
        for value in ([float("nan")], [], "not-a-vector"):
            transport = FixtureTransport(payload={"data": [{"embedding": value}]})
            with self.subTest(value=value):
                with self.assertRaises(ModelTransportError):
                    LocalOpenAICompatibleAdapter(config(), transport).embed(["fixture"])

    def test_generation_is_explicitly_local_and_bounded(self):
        transport = FixtureTransport(payload={"choices": [{"message": {"content": "fixture answer"}}]})
        answer = LocalOpenAICompatibleAdapter(config(), transport).generate([{"role": "user", "content": "fixture question"}])
        self.assertEqual(answer, "fixture answer")
        self.assertEqual(transport.calls[0][0], "http://127.0.0.1:11434/v1/chat/completions")
        with self.assertRaises(ModelInterfaceError):
            LocalOpenAICompatibleAdapter(config(timeout_seconds=0), FixtureTransport()).generate([{"role": "user", "content": "x"}])

    def test_auth_never_echoes_key_or_input_on_error(self):
        secret = "fixture-secret-never-log"
        private_input = "fixture-private-input"
        transport = FixtureTransport(status=401, raw=(secret + private_input).encode())
        adapter = LocalOpenAICompatibleAdapter(config(api_key=secret), transport)
        with self.assertRaises(ModelTransportError) as ctx:
            adapter.embed([private_input])
        self.assertNotIn(secret, str(ctx.exception))
        self.assertNotIn(private_input, str(ctx.exception))
        self.assertEqual(transport.calls[0][1]["Authorization"], f"Bearer {secret}")

    def test_reranking_is_disabled_without_a_configured_provider(self):
        with self.assertRaises(ModelDisabledError):
            DisabledReranker().rerank("query", ["document"])


if __name__ == "__main__":
    unittest.main()
