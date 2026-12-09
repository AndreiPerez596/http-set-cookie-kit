# http-set-cookie-kit

Parse a `Set-Cookie` header value into its name, value, domain, path, expires, max-age, and flag fields.

```js
import { parseSetCookie } from './src/index.js';

const cookie = parseSetCookie(
  'sid=abc123; Domain=example.org; Path=/; Max-Age=3600; Secure; HttpOnly; SameSite=Lax'
);

cookie.name;     // 'sid'
cookie.value;    // 'abc123'
cookie.domain;   // 'example.org'
cookie.path;     // '/'
cookie.maxAge;   // 3600
cookie.secure;   // true
cookie.httpOnly; // true
cookie.sameSite; // 'lax'
```

## Why this exists

HTTP `Set-Cookie` headers look simple but carry a surprising amount of variation: attribute names are case-insensitive, values can contain `=` signs, `Max-Age` may be a signed integer or garbage, and unknown attributes appear in the wild. This library focuses on one job: turn a single header string into a predictable object without pulling in a full cookie-jar implementation.

The main trade-off is that `expires` is returned as the raw string rather than a `Date`. Cookie date formats are historically inconsistent, and converting them lossily would hide information the caller may need. If you need a `Date`, parse the string yourself with a format you trust.

## Edge cases

- An empty cookie name (a header starting with `=`) is rejected with an error.
- A header with no `=` at all is rejected with an error.
- Unknown attributes are ignored rather than throwing.
- `Max-Age` is returned as a number when it is a valid integer, and as the original string otherwise. `0` and negative values are preserved.
- `parseSetCookieList` splits on commas outside quoted strings, so it can handle multiple cookies in one header value.

## Performance

The window keeps a bounded buffer, so `push` is constant time and memory does not
grow with the length of the stream. `peak` and `trough` are linear in the window
size, which is the trade that keeps `push` cheap.

## Design notes

The window stores values eagerly rather than keeping running aggregates. Running
sums drift with floating point over long streams, and recomputing from a small
buffer is cheap enough that the drift is not worth the speed.

