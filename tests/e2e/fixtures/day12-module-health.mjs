// Synthetic health contract fixture; intentionally has no assessment methods.
import { createServer } from 'node:http';
import { timingSafeEqual } from 'node:crypto';

const value = process.env.RAG_ENGINE_TOKEN;
if (!value || value.length < 32) throw new Error('Set a disposable fixture credential');
const expected = Buffer.from('Bearer ' + value);
createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/health') return res.writeHead(204).end();
  if (req.method !== 'GET' || req.url !== '/internal/availability') return res.writeHead(404).end();
  const actual = Buffer.from(req.headers.authorization ?? '');
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return res.writeHead(401).end();
  res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify({ configured: false, target: 'controlled-university-rag', capabilities: [], model: 'fixture-not-exposed' }));
}).listen(3006, '127.0.0.1');
