import test from 'node:test';
import assert from 'node:assert/strict';
import {
  solveHccgnHamiltonianCycle,
  verifyHccgnHamiltonianCycle,
} from './hccgnHamiltonianSolver';

test('HCCGN solver finds and independently verifies a closed 12-vertex cycle', () => {
  const receipt = solveHccgnHamiltonianCycle(0);
  assert.equal(receipt.verified, true);
  assert.equal(receipt.cycle.length, 13);
  assert.equal(receipt.cycle[0], receipt.cycle[12]);
  assert.equal(new Set(receipt.cycle.slice(0, 12)).size, 12);
  assert.equal(verifyHccgnHamiltonianCycle(receipt.cycle), true);
  assert.match(receipt.graphSha256, /^[0-9a-f]{64}$/);
  assert.match(receipt.receiptSha256, /^[0-9a-f]{64}$/);
});

test('HCCGN verifier rejects an open path, repeated vertex, and non-edge', () => {
  assert.equal(verifyHccgnHamiltonianCycle([0, 1, 2, 6, 10, 11, 7, 3, 8, 9, 5, 4]), false);
  assert.equal(verifyHccgnHamiltonianCycle([0, 1, 2, 6, 10, 11, 7, 3, 8, 9, 5, 5, 0]), false);
  assert.equal(verifyHccgnHamiltonianCycle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0]), false);
});

test('HCCGN solver rejects an invalid start vertex', () => {
  assert.throws(() => solveHccgnHamiltonianCycle(12), /0 through 11/);
});
