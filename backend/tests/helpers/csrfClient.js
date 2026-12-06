import assert from 'node:assert/strict';

/**
 * Minimal cookie jar for integration tests. Stores only cookie name/value pairs
 * from Set-Cookie headers; it never prints or persists secrets.
 */
export const createCookieJar = () => {
  const cookies = new Map();

  return {
    absorb(headers) {
      const setCookies =
        typeof headers.getSetCookie === 'function' ? headers.getSetCookie() : [];

      for (const raw of setCookies) {
        const [pair] = raw.split(';');
        const separatorIndex = pair.indexOf('=');
        if (separatorIndex <= 0) continue;

        const name = pair.slice(0, separatorIndex).trim();
        const value = pair.slice(separatorIndex + 1).trim();
        if (!name) continue;

        if (!value || /(?:^|;)\s*max-age=0(?:;|$)/i.test(raw)) {
          cookies.delete(name);
        } else {
          cookies.set(name, value);
        }
      }
    },
    get(name) {
      return cookies.get(name);
    },
    get header() {
      return [...cookies.entries()].map(([name, value]) => `${name}=${value}`).join('; ');
    },
  };
};

/**
 * Executes a request and fully drains the body so Node's fetch never leaves
 * dangling streams or open keep-alive sockets.
 */
export const requestJson = async (baseUrl, urlPath, options = {}) => {
  const headers = new Headers(options.headers || {});
  headers.set('Connection', 'close');

  const response = await fetch(`${baseUrl}${urlPath}`, {
    ...options,
    headers,
  });

  const buffer = Buffer.from(await response.arrayBuffer());
  const text = buffer.toString('utf8');
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    // Binary or non-JSON response
  }

  return {
    status: response.status,
    headers: response.headers,
    buffer,
    text,
    json,
  };
};

export const fetchCsrfToken = async (baseUrl, jar, origin) => {
  const response = await requestJson(baseUrl, '/csrf/token', {
    headers: {
      Origin: origin,
      Cookie: jar.header,
    },
  });

  jar.absorb(response.headers);
  assert.equal(response.status, 200, `CSRF token request failed: ${response.text}`);

  const token = response.json?.data?.csrfToken;
  assert.ok(token, 'CSRF endpoint must return a token');
  return token;
};

export const unsafeRequest = async (
  baseUrl,
  jar,
  urlPath,
  { origin, token, method = 'POST', headers = {}, body, json } = {}
) => {
  const finalHeaders = new Headers(headers);
  if (origin) finalHeaders.set('Origin', origin);
  if (token) finalHeaders.set('X-CSRF-Token', token);
  if (jar?.header) finalHeaders.set('Cookie', jar.header);

  let requestBody = body;
  if (json !== undefined) {
    finalHeaders.set('Content-Type', 'application/json');
    requestBody = JSON.stringify(json);
  }

  const response = await requestJson(baseUrl, urlPath, {
    method,
    headers: finalHeaders,
    body: requestBody,
  });

  jar?.absorb(response.headers);
  return response;
};

export const csrfRequest = async (baseUrl, jar, urlPath, { origin, ...options } = {}) => {
  const token = await fetchCsrfToken(baseUrl, jar, origin);
  return unsafeRequest(baseUrl, jar, urlPath, { ...options, origin, token });
};

export const safeRequest = async (baseUrl, jar, urlPath, options = {}) => {
  const headers = new Headers(options.headers || {});
  if (jar?.header) headers.set('Cookie', jar.header);

  const response = await requestJson(baseUrl, urlPath, { ...options, headers });
  jar?.absorb(response.headers);
  return response;
};
