import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSetCookie, parseSetCookieList } from '../src/index.js';

test('parses a minimal cookie', () => {
  const c = parseSetCookie('sid=abc123');
  assert.equal(c.name, 'sid');
  assert.equal(c.value, 'abc123');
  assert.equal(c.domain, undefined);
  assert.equal(c.path, undefined);
  assert.equal(c.expires, undefined);
  assert.equal(c.maxAge, undefined);
  assert.equal(c.secure, false);
  assert.equal(c.httpOnly, false);
  assert.equal(c.sameSite, undefined);
  assert.equal(c.partitioned, false);
});

test('parses all standard attributes', () => {
  const c = parseSetCookie(
    'id=42; Domain=example.org; Path=/; Expires=Wed, 21 Oct 2015 07:28:00 GMT; Max-Age=3600; Secure; HttpOnly; SameSite=Lax'
  );
  assert.equal(c.name, 'id');
  assert.equal(c.value, '42');
  assert.equal(c.domain, 'example.org');
  assert.equal(c.path, '/');
  assert.equal(c.expires, 'Wed, 21 Oct 2015 07:28:00 GMT');
  assert.equal(c.maxAge, 3600);
  assert.equal(c.secure, true);
  assert.equal(c.httpOnly, true);
  assert.equal(c.sameSite, 'lax');
  assert.equal(c.partitioned, false);
});

test('is case-insensitive for attribute names', () => {
  const c = parseSetCookie('a=b; SECURE; HTTPONLY; SAMESITE=Strict');
  assert.equal(c.secure, true);
  assert.equal(c.httpOnly, true);
  assert.equal(c.sameSite, 'strict');
});

test('handles Max-Age of zero and negative values', () => {
  assert.equal(parseSetCookie('a=b; Max-Age=0').maxAge, 0);
  assert.equal(parseSetCookie('a=b; Max-Age=-1').maxAge, -1);
});

test('keeps non-integer Max-Age as a string', () => {
  assert.equal(parseSetCookie('a=b; Max-Age=abc').maxAge, 'abc');
});

test('skips unknown attributes', () => {
  const c = parseSetCookie('a=b; Priority=High; Secure');
  assert.equal(c.name, 'a');
  assert.equal(c.value, 'b');
  assert.equal(c.secure, true);
  assert.equal(c.priority, undefined);
});

test('handles empty attribute values', () => {
  const c = parseSetCookie('a=b; Domain=; Path=; Secure');
  assert.equal(c.domain, '');
  assert.equal(c.path, '');
  assert.equal(c.secure, true);
});

test('handles values containing equals signs', () => {
  const c = parseSetCookie('token=abc=def=ghi; Path=/');
  assert.equal(c.name, 'token');
  assert.equal(c.value, 'abc=def=ghi');
  assert.equal(c.path, '/');
});

test('handles quoted values', () => {
  const c = parseSetCookie('a="hello; world"; Path=/');
  assert.equal(c.name, 'a');
  assert.equal(c.value, '"hello; world"');
  assert.equal(c.path, '/');
});

test('rejects a header without a name=value pair', () => {
  assert.throws(() => parseSetCookie('Secure'), /missing a name=value pair/);
});

test('rejects an empty cookie name', () => {
  assert.throws(() => parseSetCookie('=value'), /empty cookie name/);
});

test('parses multiple cookies separated by commas', () => {
  const list = parseSetCookieList('a=1; Path=/, b=2; Secure');
  assert.equal(list.length, 2);
  assert.equal(list[0].name, 'a');
  assert.equal(list[0].value, '1');
  assert.equal(list[0].path, '/');
  assert.equal(list[1].name, 'b');
  assert.equal(list[1].value, '2');
  assert.equal(list[1].secure, true);
});

test('parseSetCookieList ignores empty segments', () => {
  const list = parseSetCookieList('a=1, , b=2');
  assert.equal(list.length, 2);
  assert.equal(list[0].name, 'a');
  assert.equal(list[1].name, 'b');
});

test('parseSetCookieList does not split inside quotes', () => {
  const list = parseSetCookieList('a="x,y", b=2');
  assert.equal(list.length, 2);
  assert.equal(list[0].value, '"x,y"');
  assert.equal(list[1].name, 'b');
});
