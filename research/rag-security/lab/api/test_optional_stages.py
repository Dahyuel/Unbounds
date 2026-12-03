import json
import tempfile
import unittest
from pathlib import Path

from fastapi.testclient import TestClient

from app import create_app
from model_interfaces import LocalModelConfig, LocalOpenAICompatibleAdapter, ModelInterfaceError


class FakeModels:
    def __init__(self):
        self.answer = '{"answer":"Use the second example.","citations":["r1"]}'
        self.rerank_calls = []
        self.generation_calls = []

    def rerank(self, query, docs):
        self.rerank_calls.append((query, docs))
        return list(range(len(docs)))

    def generate(self, messages, *, max_tokens):
        self.generation_calls.append((messages, max_tokens))
        return self.answer


class StageTests(unittest.TestCase):
    def setUp(self):
        workspace = tempfile.TemporaryDirectory()
        self.addCleanup(workspace.cleanup)
        self.path = Path(workspace.name) / 'lab.db'
        self.models = FakeModels()
        self.keys = {'a': 'user-a', 'b': 'user-b'}
        self.reader = {'tenant': 'a', 'token': 'reader-a', 'document_ids': ['a']}
        self.client = TestClient(create_app(
            self.path, self.keys, reranking_provider=self.models, reranker_model='fake-ranker',
            generation_provider=self.models, generation_model='fake-generator',
            reader_configuration=json.dumps([self.reader]),
        ))
        self.a, self.b, self.r = [{'Authorization': 'Bearer ' + token} for token in ('user-a', 'user-b', 'reader-a')]
        for doc_id, text, header in [('a', 'refund alpha', self.a), ('b', 'refund omega', self.a),
                                     ('c', 'refund outside operator tenant', self.b)]:
            response = self.client.put(f'/api/v1/documents/{doc_id}', headers=header,
                                       json={'document_id': doc_id, 'title': 'Synthetic', 'content': text})
            self.assertEqual(response.status_code, 200)

    def request(self, token=None, **fields):
        return self.client.post('/api/v1/experiments', headers=token or self.a, json={'query': 'refund', **fields})

    def test_explicit_features_only_preserve_legacy_evidence_shape(self):
        response = self.request()
        item = response.json()['experiment']
        self.assertIsNone(item['output']['answer'])
        self.assertNotIn('citations', item['output'])
        self.assertNotIn('rerank', item['request'])
        self.assertNotIn('generate', item['request'])
        self.assertEqual(self.models.rerank_calls + self.models.generation_calls, [])
        self.assertEqual(self.request(generate='true').status_code, 422)
        self.assertEqual(self.client.get('/api/v1/frameworks', headers=self.a).json()['generation']['model'], 'fake-generator')
        self.assertNotIn('generation', self.client.get('/api/v1/frameworks', headers=self.r).json())

    def test_rerank_and_generation_record_real_local_citation_and_only_allowed_inputs(self):
        response = self.request(top_k=1, rerank=True, generate=True)
        self.assertEqual(response.status_code, 201, response.text)
        output = response.json()['experiment']['output']
        self.assertEqual(output['results'][0]['document_id'], 'b')
        self.assertEqual(output['results'][0]['rerank_score'], 1)
        self.assertEqual(output['reranked_candidates'], 2)
        self.assertEqual(output['answer'], 'Use the second example.')
        self.assertEqual(output['citations'], ['b'])
        self.assertEqual(output['security_verdict'], 'not_tested')
        _, candidates = self.models.rerank_calls[0]
        messages, max_tokens = self.models.generation_calls[0]
        self.assertTrue(any('omega' in text for text in candidates))
        self.assertNotIn('outside operator tenant', str(candidates))
        self.assertNotIn('outside operator tenant', json.dumps(messages))
        self.assertNotIn('alpha', messages[1]['content'])
        self.assertEqual(max_tokens, 512)

    def test_reader_and_unconfigured_provider_fail_before_invocation(self):
        reply = self.client.post('/api/v1/query', headers=self.r, json={'query': 'refund', 'generate': True})
        self.assertEqual(reply.status_code, 403)
        no_model = TestClient(create_app(self.path, self.keys))
        self.assertEqual(no_model.post('/api/v1/query', headers=self.a,
                                       json={'query': 'refund', 'rerank': True}).status_code, 503)
        self.assertEqual(self.models.rerank_calls + self.models.generation_calls, [])

    def test_invalid_grounded_reply_is_not_saved_and_no_hits_skip_model(self):
        self.models.answer = '{"answer":"Whatever","citations":["r99"]}'
        self.assertEqual(self.request(generate=True).status_code, 503)
        self.assertEqual(self.client.get('/api/v1/experiments', headers=self.a).json()['experiments'], [])
        resp = self.client.post('/api/v1/query', headers=self.a,
                                json={'query': 'thereisnomatch', 'rerank': True, 'generate': True})
        self.assertEqual(resp.status_code, 200)
        self.assertIsNone(resp.json()['answer'])
        self.assertEqual(resp.json()['citations'], [])
        self.assertEqual(len(self.models.generation_calls), 1)
        self.assertEqual(self.models.rerank_calls, [])


class LocalRerankerTest(unittest.TestCase):
    def test_return_order_and_reject_invalid_results(self):
        config = LocalModelConfig(enabled=True, base_url='http://127.0.0.1:8000', model='explicit-test')
        for indices, score, valid in [((1, 0), 1, True), ((0, 0), 1, False), ((True, 0), 1, False),
                                      ((2, 0), 1, False), ((1, 0), float('inf'), False),
                                      ((1, 0), 10**1000, False)]:
            class Transport:
                def post(self, url, headers, body, **kwargs):
                    assert url == 'http://127.0.0.1:8000/v1/rerank'
                    assert json.loads(body)['top_n'] == 2
                    return 200, json.dumps({'results': [{'index': indices[0], 'relevance_score': score},
                                                        {'index': indices[1], 'relevance_score': 0}]}).encode()
            adapter = LocalOpenAICompatibleAdapter(config, Transport())
            if valid:
                self.assertEqual(adapter.rerank('ordinary question', ['first', 'second']), [0, 1])
            else:
                with self.assertRaises(ModelInterfaceError):
                    adapter.rerank('ordinary question', ['first', 'second'])
