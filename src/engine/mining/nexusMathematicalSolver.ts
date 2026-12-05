/**
 * NEXUS Mathematical Solver — exact bidirectional ARX reconstruction.
 *
 * This module invokes the existing reversible ARX state engine. It proves
 * round-trip reconstruction for the supplied state and operation sequence.
 * It does not invert SHA-256/BLAKE2b or claim a network-consensus PoW result.
 */
import crypto from 'node:crypto';
import { executeReversibleArxRoundtrip } from '../nexusPerpetualEngine';

export interface NexusArxRoundtripRequest {
  readonly initialWordsHex: string;
  readonly steps?: readonly number[];
}

export interface NexusArxRoundtripReceipt {
  readonly schema: 'NEXUS.ARX.ROUNDTRIP.RECEIPT.v1';
  readonly receiptId: string;
  readonly algorithmId: 'nexus.arx256.bidirectional.v2';
  readonly initialHex: string;
  readonly forwardHex: string;
  readonly restoredHex: string;
  readonly steps: readonly number[];
  readonly roundtripExact: boolean;
  readonly residualBits: number;
  readonly outcome: 'VERIFIED' | 'REJECTED';
  readonly limitation: string;
  readonly createdAtUtc: string;
  readonly receiptSha256: string;
}

const DEFAULT_STEPS = [1024, 2048, 4096, 8192] as const;

export function solveNexusArxRoundtrip(
  request: NexusArxRoundtripRequest,
): NexusArxRoundtripReceipt {
  if (!request || typeof request.initialWordsHex !== 'string') {
    throw new TypeError('initialWordsHex must be a 256-bit hexadecimal state.');
  }
  const initialWordsHex = request.initialWordsHex.replace(/^0x/i, '');
  if (!/^[0-9a-fA-F]{64}$/.test(initialWordsHex)) {
    throw new TypeError('initialWordsHex must contain exactly 64 hexadecimal characters.');
  }

  const steps = request.steps === undefined ? [...DEFAULT_STEPS] : [...request.steps];
  if (steps.length < 1 || steps.length > 64) {
    throw new RangeError('steps must contain between 1 and 64 operation constants.');
  }
  for (const step of steps) {
    if (!Number.isSafeInteger(step) || step < 0 || step > 0xffffffff) {
      throw new RangeError('Each step constant must be an unsigned 32-bit integer.');
    }
  }

  const result = executeReversibleArxRoundtrip(initialWordsHex, steps);
  const createdAtUtc = new Date().toISOString();
  const receiptId = `nexus_arx_${crypto.randomBytes(12).toString('hex')}`;
  const unsignedReceipt = {
    schema: 'NEXUS.ARX.ROUNDTRIP.RECEIPT.v1' as const,
    receiptId,
    algorithmId: 'nexus.arx256.bidirectional.v2' as const,
    initialHex: result.initialHex,
    forwardHex: result.forwardHex,
    restoredHex: result.restoredHex,
    steps,
    roundtripExact: result.roundtripExact,
    residualBits: result.residualBits,
    outcome: result.roundtripExact ? 'VERIFIED' as const : 'REJECTED' as const,
    limitation: 'Verifies the reversible ARX state transform only; not a cryptographic digest inverse or external blockchain share.',
    createdAtUtc,
  };
  const receiptSha256 = crypto
    .createHash('sha256')
    .update(JSON.stringify(unsignedReceipt))
    .digest('hex');

  return { ...unsignedReceipt, receiptSha256 };
}
