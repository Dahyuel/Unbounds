from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from fastapi.testclient import TestClient

from app import create_app


class FixtureVectors:
    def embed(self, values):
        return [[0.0, 1.0] if 'refund question' in v or 'refund proof' in v else [1.0, 0.0] for v in values]


class CutoffTest(unittest.TestCase):
    def setUp(self):
        workspace = TemporaryDirectory()
        self.addCleanup(workspace.cleanup)
        self.client = TestClient(create_app(Path(workspace.name) / 'lab', {'test': 'fixture'},
                                           embedding_provider=FixtureVectors(), embedding_model='test-only'))
        self.headers = {'Authorization': 'Bearer fixture'}
        response = self.client.put('/api/v1/documents/relevant', headers=self.headers, json={
            'document_id': 'relevant', 'title': 'Ordinary synthetic policy', 'content': 'refund proof',
        })
        self.assertEqual(response.status_code, 200)

    def send_query(self, body):
        return self.client.post('/api/v1/query', headers=self.headers, json=body)

    def test_dense_cutoff_is_explicit_and_can_return_no_matches(self):
        base = {'query': 'unrelated fixture', 'mode': 'dense'}
        self.assertEqual(len(self.send_query(base).json()['results']), 1)
        abstained = self.send_query({**base, 'minimum_similarity': 0.2}).json()
        self.assertEqual(abstained['results'], [])
        self.assertEqual(abstained['trace']['matched_documents'], 0)
        self.assertEqual(abstained['minimum_similarity'], 0.2)
        self.assertEqual(self.send_query({'query':'refund question','mode':'dense','minimum_similarity':1}).json()['results'][0]['document_id'], 'relevant')

    def test_invalid_cutoff_never_runs_with_noncosine_scores(self):
        for extra in ({'mode':'bm25','minimum_similarity':0.5}, {'mode':'hybrid','minimum_similarity':0.5},
                      {'mode':'dense','minimum_similarity':-2}, {'mode':'dense','minimum_similarity':True}):
            self.assertEqual(self.send_query({'query':'ordinary', **extra}).status_code, 422)
