import test from 'node:test';
import assert from 'node:assert/strict';
import {
  scanSha256dNonceRange,
  serializeHeaderWithNonce,
  sha256dHeader,
  verifySha256dCandidate,
} from './bitcoinSha256d';

const ZERO_HEADER = new Uint8Array(80);
const ZERO_NONCE_HASH = '14508459b221041eab257d2baaa7459775ba748246c8403609eb708f0e57e74b';

test('SHA-256d known-answer vector: zero header, nonce zero', () => {
  const serialized = serializeHeaderWithNonce(ZERO_HEADER, 0);
  assert.equal(serialized.length, 80);
  assert.equal(sha256dHeader(serialized), ZERO_NONCE_HASH);
  assert.equal(verifySha256dCandidate(
    ZERO_HEADER,
    { nonce: 0, digestHex: ZERO_NONCE_HASH, hashValueHex: ZERO_NONCE_HASH },
    ZERO_NONCE_HASH,
  ), true);
});

test('nonce serialization is uint32 little-endian and does not mutate caller header', () => {
  const source = new Uint8Array(80);
  const encoded = serializeHeaderWithNonce(source, 0x78563412);
  assert.deepEqual(Array.from(encoded.slice(76, 80)), [0x12, 0x34, 0x56, 0x78]);
  assert.deepEqual(Array.from(source.slice(76, 80)), [0, 0, 0, 0]);
});

test('scanner returns first target hit and marks early stop as incomplete', () => {
  const result = scanSha256dNonceRange({
    header: ZERO_HEADER,
    targetHex: 'ff'.repeat(32),
    startNonce: 0,
    stopNonceExclusive: 10,
  });
  assert.equal(result.candidate?.nonce, 0);
  assert.equal(result.attempts, 1);
  assert.equal(result.nextNonce, 1);
  assert.equal(result.rangeComplete, false);
  assert.equal(verifySha256dCandidate(ZERO_HEADER, result.candidate!, 'ff'.repeat(32)), true);
});

test('scanner exhausts a no-hit range and reports it complete', () => {
  const result = scanSha256dNonceRange({
    header: ZERO_HEADER,
    targetHex: '00'.repeat(32),
    startNonce: 0,
    stopNonceExclusive: 3,
  });
  assert.equal(result.candidate, null);
  assert.equal(result.attempts, 3);
  assert.equal(result.nextNonce, 3);
  assert.equal(result.rangeComplete, true);
});

test('exact target boundary accepts the known-answer digest', () => {
  const result = scanSha256dNonceRange({
    header: ZERO_HEADER,
    targetHex: ZERO_NONCE_HASH,
    startNonce: 0,
    stopNonceExclusive: 1,
  });
  assert.equal(result.candidate?.digestHex, ZERO_NONCE_HASH);
  assert.equal(result.rangeComplete, true);
});

test('rejects malformed headers, targets, and nonce ranges', () => {
  assert.throws(() => scanSha256dNonceRange({
    header: new Uint8Array(79), targetHex: 'ff'.repeat(32),
    startNonce: 0, stopNonceExclusive: 1,
  }), /80 bytes/);
  assert.throws(() => scanSha256dNonceRange({
    header: ZERO_HEADER, targetHex: 'ff',
    startNonce: 0, stopNonceExclusive: 1,
  }), /64 hexadecimal/);
  assert.throws(() => scanSha256dNonceRange({
    header: ZERO_HEADER, targetHex: 'ff'.repeat(32),
    startNonce: 2, stopNonceExclusive: 1,
  }), /Nonce range/);
  assert.throws(() => serializeHeaderWithNonce(ZERO_HEADER, 0x1_0000_0000), /unsigned 32-bit/);
});

test('rejects tampered candidate receipts', () => {
  assert.equal(verifySha256dCandidate(
    ZERO_HEADER,
    { nonce: 0, digestHex: '00'.repeat(32), hashValueHex: '00'.repeat(32) },
    'ff'.repeat(32),
  ), false);
});
