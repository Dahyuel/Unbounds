import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import test from 'node:test';

const requestedOrigin = process.env.UNBOUNDS_TEST_ORIGIN;

function decodeBase32(value) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const clean = value.toUpperCase().replace(/=+$/, '');
  assert.ok(/^[A-Z2-7]+$/.test(clean), 'Authenticator secret must be Base32');
  let accumulator = 0;
  let bits = 0;
  const bytes = [];
  for (const character of clean) {
    accumulator = (accumulator << 5) | alphabet.indexOf(character);
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((accumulator >>> bits) & 0xff);
    }
  }
  return Buffer.from(bytes);
}

function totp(secret, step) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const digest = createHmac('sha1', secret).update(counter).digest();
  const offset = digest.at(-1) & 0x0f;
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

test('MFA: verified enrollment, challenge-gated session, TOTP and single-use recovery',
  { skip: !requestedOrigin && 'Set UNBOUNDS_TEST_ORIGIN for a disposable loopback stack', timeout: 60_000 },
  async () => {
    const url = new URL(requestedOrigin);
    assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) &&
      ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password &&
      url.pathname === '/' && !url.search && !url.hash, 'Use a disposable loopback HTTP(S) origin');
    const { origin } = url;
    const auth = '/api/auth';
    const me = '/api/v1/me';
    const step = () => Math.floor(Date.now() / 30_000);

    function client() {
      const cookies = new Map();
      return async (path, body, expected = 200) => {
        const response = await fetch(origin + path, {
          redirect: 'error',
          signal: AbortSignal.timeout(10_000),
          method: body === undefined ? 'GET' : 'POST',
          headers: {
            origin,
            ...(cookies.size && { cookie: Array.from(cookies, ([key, value]) => key + '=' + value).join('; ') }),
            ...(body !== undefined && { 'content-type': 'application/json' }),
          },
          body: body === undefined ? undefined : JSON.stringify(body),
        });
        assert.equal(response.status, expected, path + ' status');
        for (const line of response.headers.getSetCookie()) {
          const [pair, ...attributes] = line.split(';').map(part => part.trim());
          const equals = pair.indexOf('=');
          assert.ok(equals > 0, 'Expected a cookie name and value');
          const name = pair.slice(0, equals);
          const value = pair.slice(equals + 1);
          if (!value || attributes.some(part => /^max-age=-?0$/i.test(part))) {
            cookies.delete(name);
          } else {
            assert.ok(attributes.some(part => /^httponly$/i.test(part)), 'Auth cookies must be HttpOnly');
            cookies.set(name, value);
          }
        }
        try {
          return await response.json();
        } catch {
          assert.fail(path + ' did not return JSON');
        }
      };
    }

    const credentials = { email: randomUUID() + '@example.test', password: randomUUID() };
    const enroll = client();
    await enroll(auth + '/sign-up/email', { name: 'Disposable MFA fixture', ...credentials });
    const registered = await enroll(me);
    assert.ok(registered.email === credentials.email, 'Expected the disposable account');
    assert.equal(registered.twoFactorEnabled, false);
    const setup = await enroll(auth + '/two-factor/enable', { password: credentials.password });
    assert.ok(typeof setup.totpURI === 'string' && URL.canParse(setup.totpURI), 'Expected a valid authenticator URI');
    const uri = new URL(setup.totpURI);
    assert.ok(uri.protocol === 'otpauth:' && uri.hostname === 'totp', 'Expected TOTP setup');
    const secret = decodeBase32(uri.searchParams.get('secret') ?? '');
    const code = setup.backupCodes?.[0];
    assert.ok(typeof code === 'string' && code.length > 0, 'Expected a recovery code');
    const at = step();
    const nearby = new Set([-2, -1, 0, 1, 2].map(offset => totp(secret, at + offset)));
    const invalid = Array.from({ length: 10 }, (_, index) => String(index).repeat(6))
      .find(candidate => !nearby.has(candidate));
    const rejected = await enroll(auth + '/two-factor/verify-totp', { code: invalid }, 401);
    assert.equal(rejected.code, 'INVALID_CODE');
    assert.equal((await enroll(me)).twoFactorEnabled, false, 'Failed verification must not enable MFA');
    await enroll(auth + '/two-factor/verify-totp', { code: totp(secret, step()) });
    assert.equal((await enroll(me)).twoFactorEnabled, true);
    await enroll(auth + '/sign-out', {});

    async function pendingChallenge() {
      const request = client();
      const login = await request(auth + '/sign-in/email', credentials);
      assert.equal(login.twoFactorRedirect, true);
      assert.ok(login.twoFactorMethods?.includes('totp'), 'Expected TOTP challenge');
      await request(me, undefined, 401);
      return request;
    }
    async function expectAuthenticated(request) {
      const active = await request(me);
      assert.ok(active.id === registered.id, 'Expected the same disposable account after MFA');
      assert.equal(active.twoFactorEnabled, true);
    }

    const authenticator = await pendingChallenge();
    await authenticator(auth + '/two-factor/verify-totp', { code: totp(secret, step()), trustDevice: false });
    await expectAuthenticated(authenticator);
    await authenticator(auth + '/sign-out', {});

    const recovery = await pendingChallenge();
    await recovery(auth + '/two-factor/verify-backup-code', { code, trustDevice: false });
    await expectAuthenticated(recovery);
    await recovery(auth + '/sign-out', {});

    const usedRecovery = await pendingChallenge();
    const invalidRecovery = await usedRecovery(auth + '/two-factor/verify-backup-code',
      { code, trustDevice: false }, 401);
    assert.equal(invalidRecovery.code, 'INVALID_BACKUP_CODE');
    await usedRecovery(me, undefined, 401);
  });
