import test from 'node:test';
import assert from 'node:assert/strict';
import { solveNexusArxRoundtrip } from './nexusMathematicalSolver';

test('NEXUS ARX engine reconstructs a 256-bit state exactly', () => {
  const receipt = solveNexusArxRoundtrip({
    initialWordsHex: '0123456789abcdef'.repeat(4),
  });
  assert.equal(receipt.outcome, 'VERIFIED');
  assert.equal(receipt.roundtripExact, true);
  assert.equal(receipt.residualBits, 0);
  assert.equal(receipt.restoredHex, receipt.initialHex);
  assert.match(receipt.receiptSha256, /^[0-9a-f]{64}$/);
});

test('NEXUS ARX solver rejects malformed states and operation constants', () => {
  assert.throws(
    () => solveNexusArxRoundtrip({ initialWordsHex: 'abcd' }),
    /64 hexadecimal/,
  );
  assert.throws(
    () => solveNexusArxRoundtrip({
      initialWordsHex: '00'.repeat(32),
      steps: [0x1_0000_0000],
    }),
    /unsigned 32-bit/,
  );
});
