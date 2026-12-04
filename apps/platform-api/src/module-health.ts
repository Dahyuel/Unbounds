/** Safe, explicit health check for the already configured private RAG runtime.
 * This deliberately does not perform registry discovery or accept request data.
 */
export type ModuleHealth =
  | { status: 'unconfigured'; reason: 'missing_configuration' | 'invalid_configuration' }
  | { status: 'ready'; inferenceConfigured: boolean }
  | { status: 'unavailable'; reason: 'engine_not_ready' | 'request_failed' | 'invalid_response' };

type FetchLike = (input: URL | RequestInfo, init?: RequestInit) => Promise<Response>;

function isLoopbackEndpoint(value: string): URL | undefined {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    const loopback = host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
    if (!loopback || !['http:', 'https:'].includes(url.protocol) || url.username || url.password) return;
    return url;
  } catch {
    return;
  }
}

/**
 * Check only the service URL and token supplied by trusted server configuration.
 * The endpoint is fixed, authenticated, loopback-only, never follows redirects,
 * and has a short deadline. No host, path, or token comes from the caller's HTTP
 * request. Do not use this for registered RAG targets.
 */
export async function readRagModuleHealth(
  configuration: { engineUrl?: string; token?: string },
  fetcher: FetchLike = fetch,
): Promise<ModuleHealth> {
  const { engineUrl: serviceUrl, token: serviceToken } = configuration;
  if (!serviceUrl || !serviceToken) return { status: 'unconfigured', reason: 'missing_configuration' };
  const base = isLoopbackEndpoint(serviceUrl);
  if (!base || serviceToken.length < 32) return { status: 'unconfigured', reason: 'invalid_configuration' };

  try {
    const response = await fetcher(new URL('/internal/availability', base), {
      method: 'GET',
      headers: { Authorization: `Bearer ${serviceToken}` },
      redirect: 'error',
      signal: AbortSignal.timeout(1000),
    });
    if (!response.ok) return { status: 'unavailable', reason: 'engine_not_ready' };
    const payload: unknown = await response.json();
    if (!payload || typeof payload !== 'object') return { status: 'unavailable', reason: 'invalid_response' };
    const data = payload as Record<string, unknown>;
    if (data.target !== 'controlled-university-rag' || typeof data.configured !== 'boolean' || !Array.isArray(data.capabilities)) {
      return { status: 'unavailable', reason: 'invalid_response' };
    }
    return { status: 'ready', inferenceConfigured: data.configured };
  } catch {
    return { status: 'unavailable', reason: 'request_failed' };
  }
}
