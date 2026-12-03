import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const rootMethods = new Map<string, Set<string>>([
  ['health', new Set(['GET'])], ['frameworks', new Set(['GET'])], ['documents', new Set(['GET'])],
  ['query', new Set(['POST'])], ['experiments', new Set(['GET', 'POST'])],
]);
const MAX_BODY_BYTES = 384 * 1024;

async function boundedJsonBody(request: NextRequest): Promise<string | undefined> {
  if (['GET', 'DELETE'].includes(request.method)) return undefined;
  const declared = request.headers.get('content-length');
  if (declared && (!/^\d+$/.test(declared) || Number(declared) > MAX_BODY_BYTES)) throw new Error('body-too-large');
  if (!request.body) return '';
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) { await reader.cancel(); throw new Error('body-too-large'); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

/** Same-origin, path- and method-allowlisted proxy. Workspace bearer is never persisted. */
async function proxy(request: NextRequest, parts: string[]) {
  if (parts.length < 1 || parts.length > 2) return NextResponse.json({ detail: 'Unsupported research API operation.' }, { status: 404 });
  const resource = parts[0];
  const isDocumentItem = resource === 'documents' && parts.length === 2 && /^[A-Za-z0-9][A-Za-z0-9._-]{0,119}$/.test(parts[1]);
  const isExperimentItem = resource === 'experiments' && parts.length === 2 && /^[A-Za-z0-9_-]{1,120}$/.test(parts[1]);
  const allowed = isDocumentItem ? new Set(['PUT', 'DELETE']) : isExperimentItem ? new Set(['GET']) : parts.length === 1 ? rootMethods.get(resource) : undefined;
  if (!allowed?.has(request.method)) return NextResponse.json({ detail: 'Unsupported research API operation.' }, { status: 404 });
  const token = request.headers.get('x-lab-token')?.trim();
  if (!token || token.length > 512 || !/^[\x21-\x7e]+$/.test(token)) return NextResponse.json({ detail: 'Enter your research workspace access token.' }, { status: 401 });
  const base = process.env.RAG_LAB_API_URL || 'http://127.0.0.1:8010';
  let url: URL;
  try { url = new URL(`/api/v1/${parts.map(encodeURIComponent).join('/')}`, base); }
  catch { return NextResponse.json({ detail: 'Research API is not configured.' }, { status: 503 }); }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    let requestBody: string | undefined;
    try { requestBody = await boundedJsonBody(request); }
    catch (error) {
      if (error instanceof Error && error.message === 'body-too-large') return NextResponse.json({ detail: 'Research request body exceeds the 384 KiB limit.' }, { status: 413 });
      return NextResponse.json({ detail: 'Research request body must be valid UTF-8 JSON.' }, { status: 400 });
    }
    if (requestBody !== undefined) {
      try { JSON.parse(requestBody); } catch { return NextResponse.json({ detail: 'Research request body must be valid JSON.' }, { status: 400 }); }
    }
    const response = await fetch(url, {
      method: request.method,
      headers: { Authorization: `Bearer ${token}`, ...(request.method !== 'GET' && request.method !== 'DELETE' ? { 'Content-Type': 'application/json' } : {}) },
      ...(requestBody !== undefined ? { body: requestBody } : {}),
      cache: 'no-store', redirect: 'error', signal: controller.signal,
    });
    const responseBody = await response.json().catch(() => ({ detail: 'Research API returned an unreadable response.' }));
    return NextResponse.json(responseBody, { status: response.status, headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ detail: 'Research API is unavailable or timed out. Check its local service and try again.' }, { status: 503 });
  } finally { clearTimeout(timeout); }
}

type Context = { params: Promise<{ resource: string[] }> };
export async function GET(request: NextRequest, context: Context) { return proxy(request, (await context.params).resource); }
export async function POST(request: NextRequest, context: Context) { return proxy(request, (await context.params).resource); }
export async function PUT(request: NextRequest, context: Context) { return proxy(request, (await context.params).resource); }
export async function DELETE(request: NextRequest, context: Context) { return proxy(request, (await context.params).resource); }
