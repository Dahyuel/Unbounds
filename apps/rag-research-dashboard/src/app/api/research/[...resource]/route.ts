import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const rootMethods = new Map<string, Set<string>>([
  ['health', new Set(['GET'])], ['frameworks', new Set(['GET'])], ['documents', new Set(['GET'])],
  ['query', new Set(['POST'])], ['experiments', new Set(['GET', 'POST'])],
]);
const MAX_BODY_BYTES = 384 * 1024;
const FRAMEWORKS = ['custom-python', 'langchain', 'llamaindex', 'haystack'] as const;
type FrameworkId = typeof FRAMEWORKS[number];
const FRAMEWORK_ENV: Record<FrameworkId, string> = {
  'custom-python': 'RAG_LAB_API_URL_CUSTOM_PYTHON',
  langchain: 'RAG_LAB_API_URL_LANGCHAIN',
  llamaindex: 'RAG_LAB_API_URL_LLAMAINDEX',
  haystack: 'RAG_LAB_API_URL_HAYSTACK',
};

/** Accept only private/local service addresses from trusted server configuration. */
function safeServiceUrl(raw: string | undefined): URL | undefined {
  if (!raw) return undefined;
  try {
    const url = new URL(raw);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) return undefined;
    const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    const localName = ['localhost', 'api', 'host.docker.internal'].includes(host) || host.endsWith('.internal') || host.endsWith('.local');
    const parts = host.split('.').map(Number);
    const privateV4 = parts.length === 4 && parts.every(n => Number.isInteger(n) && n >= 0 && n <= 255) &&
      (parts[0] === 10 || parts[0] === 127 || (parts[0] === 192 && parts[1] === 168) || (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31));
    const localV6 = host === '::1';
    if (!localName && !privateV4 && !localV6) return undefined;
    return url;
  } catch { return undefined; }
}
function configuredFrameworks(): FrameworkId[] {
  return FRAMEWORKS.filter(id => Boolean(safeServiceUrl(process.env[FRAMEWORK_ENV[id]])));
}


async function boundedJsonBody(request: NextRequest, maxBytes: number): Promise<string | undefined> {
  if (['GET', 'DELETE'].includes(request.method)) return undefined;
  const declared = request.headers.get('content-length');
  if (declared && (!/^\d+$/.test(declared) || Number(declared) > maxBytes)) throw new Error('body-too-large');
  if (!request.body) return '';
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) { await reader.cancel(); throw new Error('body-too-large'); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

/** Same-origin, path- and method-allowlisted proxy. Workspace bearer is never persisted. */
async function proxy(request: NextRequest, parts: string[]) {
  if (parts.length === 1 && parts[0] === 'configured-frameworks' && request.method === 'GET') {
    const ids = configuredFrameworks();
    return NextResponse.json({ multi_service: FRAMEWORKS.some(id => Boolean(process.env[FRAMEWORK_ENV[id]])), frameworks: ids }, { headers: { 'Cache-Control': 'no-store' } });
  }
  if (parts.length < 1 || parts.length > 3) return NextResponse.json({ detail: 'Unsupported research API operation.' }, { status: 404 });
  const resource = parts[0];
  const importRoute = resource === 'documents' && parts.length === 2 && parts[1] === 'import' && request.method === 'POST';
  const versionsRoute = resource === 'documents' && parts.length === 3 && /^[A-Za-z0-9][A-Za-z0-9._-]{0,119}$/.test(parts[1]) && parts[2] === 'versions';
  const isDocumentItem = resource === 'documents' && parts.length === 2 && /^[A-Za-z0-9][A-Za-z0-9._-]{0,119}$/.test(parts[1]);
  const isExperimentItem = resource === 'experiments' && parts.length === 2 && /^[A-Za-z0-9_-]{1,120}$/.test(parts[1]);
  const allowed = importRoute ? new Set(['POST']) : versionsRoute ? new Set(['GET']) : isDocumentItem ? new Set(['PUT', 'DELETE']) : isExperimentItem ? new Set(['GET']) : parts.length === 1 ? rootMethods.get(resource) : undefined;
  if (!allowed?.has(request.method)) return NextResponse.json({ detail: 'Unsupported research API operation.' }, { status: 404 });
  const token = request.headers.get('x-lab-token')?.trim();
  if (!token || token.length > 512 || !/^[\x21-\x7e]+$/.test(token)) return NextResponse.json({ detail: 'Enter your research workspace access token.' }, { status: 401 });
  const requested = request.headers.get('x-lab-framework');
  const selected = requested && (FRAMEWORKS as readonly string[]).includes(requested) ? requested as FrameworkId : undefined;
  if (requested && !selected) return NextResponse.json({ detail: 'Unsupported research framework.' }, { status: 400 });
  const multiService = FRAMEWORKS.some(id => Boolean(process.env[FRAMEWORK_ENV[id]]));
  if (multiService && !selected) return NextResponse.json({ detail: 'Select a configured research framework before connecting.' }, { status: 400 });
  const configured = selected ? safeServiceUrl(process.env[FRAMEWORK_ENV[selected]]) : undefined;
  if (selected && multiService && !configured) return NextResponse.json({ detail: 'That research framework is not configured.' }, { status: 404 });
  let legacy: URL | undefined;
  try {
    // Preserve the historic trusted server configuration, which can point to
    // a remotely hosted single API. Browser callers never supply this URL.
    legacy = multiService ? undefined : new URL(process.env.RAG_LAB_API_URL || 'http://127.0.0.1:8010');
    if (legacy && (!['http:', 'https:'].includes(legacy.protocol) || legacy.username || legacy.password || legacy.search || legacy.hash)) legacy = undefined;
  } catch { legacy = undefined; }
  const base = configured ?? legacy;
  if (!base) return NextResponse.json({ detail: 'Research API is not configured with a permitted service address.' }, { status: 503 });
  const url = new URL(`/api/v1/${parts.map(encodeURIComponent).join('/')}`, base);
  const controller = new AbortController();
  const runOperation = request.method === 'POST' && parts.length === 1 && ['query', 'experiments'].includes(resource);
  const timeout = setTimeout(() => controller.abort(), runOperation ? 50_000 : 10_000);
  try {
    let requestBody: string | undefined;
    try { requestBody = await boundedJsonBody(request, importRoute ? 1536 * 1024 : MAX_BODY_BYTES); }
    catch (error) {
      if (error instanceof Error && error.message === 'body-too-large') return NextResponse.json({ detail: importRoute ? 'Import request exceeds the 1.5 MiB encoded limit.' : 'Research request exceeds the 384 KiB limit.' }, { status: 413 });
      return NextResponse.json({ detail: 'Research request body must be valid UTF-8 JSON.' }, { status: 400 });
    }
    if (requestBody !== undefined) {
      try { JSON.parse(requestBody); } catch { return NextResponse.json({ detail: 'Research request body must be valid JSON.' }, { status: 400 }); }
    }
    // In multi-service mode, authenticate and verify the selected server's own
    // framework identity before forwarding any tenant-scoped operation.
    if (selected && multiService) {
      const identity = await fetch(new URL('/api/v1/frameworks', base), { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', redirect: 'error', signal: controller.signal });
      if (identity.status === 401 || identity.status === 403) return NextResponse.json({ detail: 'The workspace token is not accepted by the selected research service.' }, { status: identity.status });
      if (!identity.ok) return NextResponse.json({ detail: 'Could not verify the selected research service.' }, { status: 502 });
      const body = await identity.json().catch(() => null) as { frameworks?: Array<{ id?: string; available?: boolean }> } | null;
      if (!Array.isArray(body?.frameworks) || !body.frameworks.some(item => item.id === selected && item.available === true) || body.frameworks.some(item => item.available && item.id !== selected)) {
        return NextResponse.json({ detail: 'The configured service identity does not match the selected framework.' }, { status: 409 });
      }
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
