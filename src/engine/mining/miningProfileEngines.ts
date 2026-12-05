/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import crypto from 'node:crypto';
import {
  UnifiedMiningProfileId,
  MiningTelemetryReceipt,
  MiningSchedulerMetrics,
  MiningProviderStatus,
} from '../../contracts/mining-profiles';
import { sha256Bytes } from '../algorithmRegistry';
import { verifyHccgnHamiltonianCycle } from './hccgnHamiltonianSolver';

/**
 * Pure double-SHA256 (SHA256d) over an 80-byte block header.
 */
export function executeSha256d80MiningBatch(params: {
  headerTemplate: Uint8Array;
  startNonce: number;
  iterations: number;
  targetLeadingZeros: number;
}): {
  attempts: number;
  verifiedCandidates: number;
  verificationFailures: number;
  lastNonce: number;
  bestDigestHex: string;
  targetHitNonce: number | null;
} {
  const { headerTemplate, startNonce, iterations, targetLeadingZeros } = params;
  const header = new Uint8Array(80);
  header.set(headerTemplate.subarray(0, 80));

  let attempts = 0;
  let verifiedCandidates = 0;
  let verificationFailures = 0;
  let targetHitNonce: number | null = null;
  let bestDigestHex = 'ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff';
  const targetPrefix = '0'.repeat(targetLeadingZeros);

  for (let i = 0; i < iterations; i++) {
    attempts++;
    const currentNonce = (startNonce + i) >>> 0;
    header[76] = currentNonce & 0xff;
    header[77] = (currentNonce >>> 8) & 0xff;
    header[78] = (currentNonce >>> 16) & 0xff;
    header[79] = (currentNonce >>> 24) & 0xff;

    const pass1 = sha256Bytes(header);
    const pass2 = sha256Bytes(pass1);
    const digestHex = Array.from(pass2.reverse())
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');

    if (digestHex < bestDigestHex) bestDigestHex = digestHex;
    if (digestHex.startsWith(targetPrefix)) {
      verifiedCandidates++;
      if (targetHitNonce === null) targetHitNonce = currentNonce;
    } else {
      verificationFailures++;
    }
    if (verifiedCandidates >= 1) break;
  }

  return {
    attempts,
    verifiedCandidates,
    verificationFailures,
    lastNonce: startNonce + attempts - 1,
    bestDigestHex,
    targetHitNonce,
  };
}

/**
 * 4-Lane Pipelined SHA-256 batch evaluation.
 * Evaluates 4 distinct nonces in lockstep; this is a local profile, not a
 * consensus adapter for any external chain unless that chain defines it.
 */
export function executeFourLaneSha256Batch(params: {
  basePayload: Uint8Array;
  startNonce: number;
  iterations: number;
  targetLeadingZeros: number;
}): {
  attempts: number;
  verifiedCandidates: number;
  verificationFailures: number;
  lastNonce: number;
  bestDigestHex: string;
} {
  const { basePayload, startNonce, iterations, targetLeadingZeros } = params;
  const targetPrefix = '0'.repeat(targetLeadingZeros);

  let attempts = 0;
  let verifiedCandidates = 0;
  let verificationFailures = 0;
  let bestDigestHex = 'ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff';
  const quadIterations = Math.max(1, Math.floor(iterations / 4));

  for (let step = 0; step < quadIterations; step++) {
    const baseNonce = startNonce + step * 4;
    for (let lane = 0; lane < 4; lane++) {
      attempts++;
      const currentNonce = (baseNonce + lane) >>> 0;
      const laneBuf = new Uint8Array(basePayload.length + 5);
      laneBuf.set(basePayload, 0);
      laneBuf[basePayload.length] = currentNonce & 0xff;
      laneBuf[basePayload.length + 1] = (currentNonce >>> 8) & 0xff;
      laneBuf[basePayload.length + 2] = (currentNonce >>> 16) & 0xff;
      laneBuf[basePayload.length + 3] = (currentNonce >>> 24) & 0xff;
      laneBuf[basePayload.length + 4] = lane;

      const digestBytes = sha256Bytes(laneBuf);
      const digestHex = Array.from(digestBytes)
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      if (digestHex < bestDigestHex) bestDigestHex = digestHex;

      if (digestHex.startsWith(targetPrefix)) verifiedCandidates++;
      else verificationFailures++;
    }
    if (verifiedCandidates >= 1) break;
  }

  return {
    attempts,
    verifiedCandidates,
    verificationFailures,
    lastNonce: startNonce + attempts - 1,
    bestDigestHex,
  };
}

/**
 * HCCGN candidate batch.
 *
 * A digest-derived 12-vertex permutation is accepted only if it forms a
 * complete closed Hamiltonian cycle in the canonical cuboctahedral graph.
 * The graph definition and independent verifier are shared with the exact
 * HCCGN solver to prevent divergent adjacency tables.
 */
export function executeHccgnWorkBatch(params: {
  seedEntropyHex: string;
  startNonce: number;
  iterations: number;
  targetLeadingZeros: number;
}): {
  attempts: number;
  verifiedCandidates: number;
  verificationFailures: number;
  lastNonce: number;
  bestDigestHex: string;
} {
  const { seedEntropyHex, startNonce, iterations, targetLeadingZeros } = params;
  const targetPrefix = '0'.repeat(targetLeadingZeros);

  let attempts = 0;
  let verifiedCandidates = 0;
  let verificationFailures = 0;
  let bestDigestHex = 'ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff';

  for (let i = 0; i < iterations; i++) {
    attempts++;
    const nonce = (startNonce + i) >>> 0;
    const hasher = crypto.createHash('sha256');
    hasher.update(`${seedEntropyHex}:${nonce}`);
    const digest = hasher.digest();
    const digestHex = digest.toString('hex');

    if (digestHex < bestDigestHex) bestDigestHex = digestHex;

    const path: number[] = [];
    const visited = new Set<number>();
    let validCycle = true;
    for (let step = 0; step < 12; step++) {
      const vertex = digest[step] % 12;
      if (visited.has(vertex)) {
        validCycle = false;
        break;
      }
      visited.add(vertex);
      path.push(vertex);
    }

    if (validCycle && path.length === 12) {
      validCycle = verifyHccgnHamiltonianCycle([...path, path[0]]);
    }

    if (validCycle && digestHex.startsWith(targetPrefix)) {
      verifiedCandidates++;
      break;
    }
    verificationFailures++;
  }

  return {
    attempts,
    verifiedCandidates,
    verificationFailures,
    lastNonce: startNonce + attempts - 1,
    bestDigestHex,
  };
}
