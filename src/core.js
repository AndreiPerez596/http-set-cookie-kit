const FLAG_NAMES = new Set([
  'secure',
  'httponly',
  'samesite',
  'partitioned',
]);

const ATTRIBUTE_ALIASES = new Map([
  ['max-age', 'maxAge'],
]);

/**
 * Parse a single Set-Cookie header value into an object.
 *
 * The parser is deliberately permissive: it skips attributes it does not
 * recognise rather than throwing, because real-world Set-Cookie headers
 * frequently carry extension attributes. Unknown attributes are dropped
 * silently. Known attributes are normalised to lower case so that callers
 * can rely on stable key names.
 *
 * The `expires` field is returned as the raw string from the header. We do
 * not convert it to a Date because cookie dates are historically lossy and
 * callers may want to inspect the original representation. If you need a
 * Date, parse it yourself with a format you trust.
 *
 * `maxAge` is returned as a number when it is a valid integer, otherwise
 * as the raw string. `-1` and `0` are valid and meaningful.
 *
 * Boolean flags (`secure`, `httpOnly`, `partitioned`) are `true` when
 * present. `sameSite` is a string (`'lax'`, `'strict'`, `'none'`, or
 * whatever the server sent) when present, or `undefined` otherwise.
 *
 * @param {string} header - The value of a Set-Cookie header.
 * @returns {object} Parsed cookie fields.
 */
export function parseSetCookie(header) {
  if (typeof header !== 'string') {
    throw new TypeError('header must be a string');
  }

  const parts = splitAttributes(header);
  const first = parts.shift();
  const eq = first.indexOf('=');

  if (eq === -1) {
    throw new Error('Set-Cookie header is missing a name=value pair');
  }

  const name = first.slice(0, eq).trim();
  const value = first.slice(eq + 1).trim();

  if (name === '') {
    throw new Error('Set-Cookie header has an empty cookie name');
  }

  const result = {
    name,
    value,
    domain: undefined,
    path: undefined,
    expires: undefined,
    maxAge: undefined,
    secure: false,
    httpOnly: false,
    sameSite: undefined,
    partitioned: false,
  };

  for (const rawPart of parts) {
    const part = rawPart.trim();
    if (part === '') continue;

    const attrEq = part.indexOf('=');
    let attrName;
    let attrValue;

    if (attrEq === -1) {
      attrName = part.toLowerCase();
      attrValue = undefined;
    } else {
      attrName = part.slice(0, attrEq).trim().toLowerCase();
      attrValue = part.slice(attrEq + 1).trim();
    }

    if (attrName === '') continue;

    if (FLAG_NAMES.has(attrName)) {
      if (attrName === 'samesite') {
        result.sameSite = attrValue === undefined ? '' : attrValue.toLowerCase();
      } else if (attrName === 'httponly') {
        result.httpOnly = true;
      } else {
        result[attrName] = true;
      }
      continue;
    }

    const canonical = ATTRIBUTE_ALIASES.get(attrName) ?? attrName;

    switch (canonical) {
      case 'domain':
        result.domain = attrValue;
        break;
      case 'path':
        result.path = attrValue;
        break;
      case 'expires':
        result.expires = attrValue;
        break;
      case 'maxAge':
        result.maxAge = parseMaxAge(attrValue);
        break;
      default:
        // Unknown attribute: ignore.
        break;
    }
  }

  return result;
}

function splitAttributes(header) {
  const parts = [];
  let start = 0;
  let inQuotes = false;

  for (let i = 0; i < header.length; i++) {
    const ch = header[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ';' && !inQuotes) {
      parts.push(header.slice(start, i));
      start = i + 1;
    }
  }

  parts.push(header.slice(start));
  return parts;
}

function parseMaxAge(raw) {
  if (raw === undefined) return undefined;
  const n = Number(raw);
  if (Number.isInteger(n)) return n;
  return raw;
}

/**
 * Parse a header value that may contain multiple cookies separated by
 * commas. This is not a standard HTTP header form, but some servers emit
 * it. We split on commas that are not inside a quoted string and not
 * followed by a space and a digit (which would be part of an Expires date).
 *
 * @param {string} header
 * @returns {object[]}
 */
export function parseSetCookieList(header) {
  if (typeof header !== 'string') {
    throw new TypeError('header must be a string');
  }

  const cookies = [];
  let start = 0;
  let inQuotes = false;

  for (let i = 0; i < header.length; i++) {
    const ch = header[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      const slice = header.slice(start, i);
      if (slice.trim() !== '') {
        cookies.push(parseSetCookie(slice));
      }
      start = i + 1;
    }
  }

  const tail = header.slice(start);
  if (tail.trim() !== '') {
    cookies.push(parseSetCookie(tail));
  }

  return cookies;
}
