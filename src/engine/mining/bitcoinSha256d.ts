/**
 * NEXUS Miner Fabric — canonical bounded Bitcoin SHA-256d scanner.
 *
 * This module accepts a caller-supplied canonical 80-byte block header and
 * 256-bit target. It does not invent jobs, targets, pools, wallets, or payouts.
 * The nonce occupies bytes 76..79 in little-endian form. SHA-256d's raw digest
 * is interpreted as a little-endian uint256 for the Bitcoin target comparison.
 *
 * @license SPDX-License-Identifier: Apache-2.0
 */
import { createHash } from 'node:crypto';

export const BITCOIN_HEADER_BYTES = 80;
export const BITCOIN_NONCE_OFFSET = 76;
export const UINT32_NONCE_SPACE = 0x1_0000_0000;

export interface Sha256dCandidate {
  readonly nonce: number;
  /** Conventional displayed block-hash byte order (raw digest reversed). */
  readonly digestHex: string;
  /** 64-character, big-endian hexadecimal representation of the compared uint256. */
  readonly hashValueHex: string;
}

export interface Sha256dScanResult {
  readonly startNonce: number;
  readonly stopNonceExclusive: number;
  readonly attempts: number;
  readonly elapsedNs: string;
  readonly hashesPerSecond: number;
  readonly rangeComplete: boolean;
  readonly nextNonce: number;
  readonly candidate: Sha256dCandidate | null;
}

export interface Sha256dScanOptions {
  readonly header: Uint8Array;
  /** 64 hex characters, optionally prefixed by 0x. */
  readonly targetHex: string;
  readonly startNonce: number;
  /** Exclusive upper bound; may equal 2**32. */
  readonly stopNonceExclusive: number;
}

function validateHeader(header: Uint8Array): Uint8Array {
  if (!(header instanceof Uint8Array) || header.byteLength !== BITCOIN_HEADER_BYTES) {
    throw new TypeError('Bitcoin header must be exactly 80 bytes.');
  }
  return new Uint8Array(header);
}

function validateNonceRange(start: number, stop: number): void {
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(stop)) {
    throw new TypeError('Nonce range bounds must be safe integers.');
  }
  if (start < 0 || stop < start || stop > UINT32_NONCE_SPACE) {
    throw new RangeError('Nonce range must satisfy 0 <= start <= stop <= 2**32.');
  }
}

function parseTarget(targetHex: string): bigint {
  if (typeof targetHex !== 'string') {
    throw new TypeError('Target must be a 256-bit hexadecimal string.');
  }
  const normalized = targetHex.startsWith('0x') ? targetHex.slice(2) : targetHex;
  if (!/^[0-9a-fA-F]{64}$/.test(normalized)) {
    throw new TypeError('Target must contain exactly 64 hexadecimal characters.');
  }
  return BigInt(`0x${normalized}`);
}

function reverseHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = bytes.length - 1; i >= 0; i -= 1) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

export function serializeHeaderWithNonce(header: Uint8Array, nonce: number): Uint8Array {
  const copy = validateHeader(header);
  if (!Number.isInteger(nonce) || nonce < 0 || nonce >= UINT32_NONCE_SPACE) {
    throw new RangeError('Nonce must be an unsigned 32-bit integer.');
  }
  new DataView(copy.buffer, copy.byteOffset, copy.byteLength)
    .setUint32(BITCOIN_NONCE_OFFSET, nonce, true);
  return copy;
}

export function sha256dHeader(header: Uint8Array): Sha256dCandidate['digestHex'] {
  const first = createHash('sha256').update(validateHeader(header)).digest();
  const second = createHash('sha256').update(first).digest();
  return reverseHex(second);
}

/** Independently recomputes the candidate and checks its target. */
export function verifySha256dCandidate(
  header: Uint8Array,
  candidate: Sha256dCandidate,
  targetHex: string,
): boolean {
  try {
    if (!candidate || !Number.isInteger(candidate.nonce)) return false;
    const target = parseTarget(targetHex);
    const digestHex = sha256dHeader(serializeHeaderWithNonce(header, candidate.nonce));
    const hashValue = BigInt(`0x${digestHex}`);
    return digestHex === candidate.digestHex.toLowerCase()
      && hashValue.toString(16).padStart(64, '0') === candidate.hashValueHex.toLowerCase()
      && hashValue <= target;
  } catch {
    return false;
  }
}

/**
 * Scans a finite half-open nonce interval in ascending order. The first hit is
 * therefore the earliest valid nonce in that interval. A hit stops the scan;
 * rangeComplete distinguishes that from a fully exhausted no-hit scan.
 */
export function scanSha256dNonceRange(options: Sha256dScanOptions): Sha256dScanResult {
  const header = validateHeader(options.header);
  const target = parseTarget(options.targetHex);
  validateNonceRange(options.startNonce, options.stopNonceExclusive);

  const started = process.hrtime.bigint();
  const nonceBytes = new Uint8Array(header);
  const view = new DataView(nonceBytes.buffer, nonceBytes.byteOffset, nonceBytes.byteLength);
  let attempts = 0;
  let candidate: Sha256dCandidate | null = null;

  for (let nonce = options.startNonce; nonce < options.stopNonceExclusive; nonce += 1) {
    view.setUint32(BITCOIN_NONCE_OFFSET, nonce, true);
    const first = createHash('sha256').update(nonceBytes).digest();
    const second = createHash('sha256').update(first).digest();
    const digestHex = reverseHex(second);
    attempts += 1;

    const hashValue = BigInt(`0x${digestHex}`);
    if (hashValue <= target) {
      candidate = {
        nonce,
        digestHex,
        hashValueHex: hashValue.toString(16).padStart(64, '0'),
      };
      break;
    }
  }

  const elapsedNs = process.hrtime.bigint() - started;
  const elapsedSeconds = Number(elapsedNs) / 1e9;
  const rangeComplete = candidate === null || options.startNonce + attempts === options.stopNonceExclusive;

  return {
    startNonce: options.startNonce,
    stopNonceExclusive: options.stopNonceExclusive,
    attempts,
    elapsedNs: elapsedNs.toString(),
    hashesPerSecond: elapsedSeconds > 0 ? attempts / elapsedSeconds : 0,
    rangeComplete,
    nextNonce: options.startNonce + attempts,
    candidate,
  };
}
