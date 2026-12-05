import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HCCGN_CUBOCTAHEDRON_ADJACENCY,
  solveHccgnHamiltonianCycle,
  verifyHccgnHamiltonianCycle,
} from './hccgnHamiltonianSolver';

test('HCCGN graph is a symmetric 4-regular 12-vertex, 24-edge graph', () => {
  assert.equal(HCCGN_CUBOCTAHEDRON_ADJACENCY.length, 12);
  let directedEdges = 0;
  for (let vertex = 0; vertex < 12; vertex += 1) {
    const neighbors = HCCGN_CUBOCTAHEDRON_ADJACENCY[vertex];
    assert.equal(neighbors.length, 4);
    assert.equal(new Set(neighbors).size, 4);
    directedEdges += neighbors.length;
    for (const neighbor of neighbors) {
      assert.ok(HCCGN_CUBOCTAHEDRON_ADJACENCY[neighbor].includes(vertex));
    }
  }
  assert.equal(directedEdges / 2, 24);
});

test('HCCGN solver finds and independently verifies a closed cycle from every start vertex', () => {
  for (let startVertex = 0; startVertex < 12; startVertex += 1) {
    const receipt = solveHccgnHamiltonianCycle(startVertex);
    assert.equal(receipt.verified, true);
    assert.equal(receipt.cycle.length, 13);
    assert.equal(receipt.cycle[0], startVertex);
    assert.equal(receipt.cycle[12], startVertex);
    assert.equal(new Set(receipt.cycle.slice(0, 12)).size, 12);
    assert.equal(verifyHccgnHamiltonianCycle(receipt.cycle), true);
    assert.ok(receipt.searchNodes > 0);
    assert.match(receipt.graphSha256, /^[0-9a-f]{64}$/);
    assert.match(receipt.receiptSha256, /^[0-9a-f]{64}$/);
  }
});

test('HCCGN verifier rejects an open path, repeated vertex, and non-edge', () => {
  assert.equal(verifyHccgnHamiltonianCycle([0, 1, 2, 6, 10, 11, 7, 3, 8, 9, 5, 4]), false);
  assert.equal(verifyHccgnHamiltonianCycle([0, 1, 2, 6, 10, 11, 7, 3, 8, 9, 5, 5, 0]), false);
  assert.equal(verifyHccgnHamiltonianCycle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0]), false);
});

test('HCCGN solver rejects an invalid start vertex', () => {
  assert.throws(() => solveHccgnHamiltonianCycle(12), /0 through 11/);
});
