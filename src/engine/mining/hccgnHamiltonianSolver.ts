/**
 * NEXUS HCCGN exact Hamiltonian-cycle solver.
 *
 * Solves the 12-vertex, 4-regular cuboctahedral adjacency constraint directly.
 * It is a graph-constraint solution, not an external blockchain share or a
 * cryptographic-hash inverse. The returned cycle is independently rechecked.
 */
import crypto from 'node:crypto';

export const HCCGN_CUBOCTAHEDRON_ADJACENCY: readonly (readonly number[])[] = [
  [1, 2, 3, 4],
  [0, 2, 5, 6],
  [0, 1, 6, 7],
  [0, 4, 7, 8],
  [0, 3, 8, 5],
  [1, 4, 9, 10],
  [1, 2, 10, 11],
  [2, 3, 11, 8],
  [3, 4, 7, 9],
  [4, 5, 8, 10],
  [5, 6, 9, 11],
  [6, 7, 10, 8],
];

export interface HccgnCycleReceipt {
  readonly schema: 'NEXUS.HCCGN.CYCLE.RECEIPT.v1';
  readonly receiptId: string;
  readonly graphId: 'HCCGN.CUBOCTAHEDRON.12V.24E';
  readonly startVertex: number;
  readonly cycle: readonly number[];
  readonly verticesVisited: number;
  readonly edgesTraversed: number;
  readonly searchNodes: number;
  readonly backtracks: number;
  readonly verified: boolean;
  readonly graphSha256: string;
  readonly createdAtUtc: string;
  readonly receiptSha256: string;
}

export function verifyHccgnHamiltonianCycle(cycle: readonly number[]): boolean {
  const vertexCount = HCCGN_CUBOCTAHEDRON_ADJACENCY.length;
  if (cycle.length !== vertexCount + 1 || cycle[0] !== cycle[vertexCount]) return false;

  const vertices = cycle.slice(0, vertexCount);
  if (new Set(vertices).size !== vertexCount) return false;
  if (vertices.some((vertex) => !Number.isInteger(vertex) || vertex < 0 || vertex >= vertexCount)) {
    return false;
  }

  for (let i = 0; i < vertexCount; i += 1) {
    const from = cycle[i];
    const to = cycle[i + 1];
    if (!HCCGN_CUBOCTAHEDRON_ADJACENCY[from].includes(to)) return false;
  }
  return true;
}

export function solveHccgnHamiltonianCycle(startVertex = 0): HccgnCycleReceipt {
  const vertexCount = HCCGN_CUBOCTAHEDRON_ADJACENCY.length;
  if (!Number.isInteger(startVertex) || startVertex < 0 || startVertex >= vertexCount) {
    throw new RangeError('startVertex must be an integer from 0 through 11.');
  }

  for (let u = 0; u < vertexCount; u += 1) {
    if (HCCGN_CUBOCTAHEDRON_ADJACENCY[u].length !== 4) {
      throw new Error(`HCCGN graph degree invariant failed at vertex ${u}.`);
    }
    for (const v of HCCGN_CUBOCTAHEDRON_ADJACENCY[u]) {
      if (!HCCGN_CUBOCTAHEDRON_ADJACENCY[v]?.includes(u)) {
        throw new Error(`HCCGN adjacency symmetry failed for edge ${u}-${v}.`);
      }
    }
  }

  const path = [startVertex];
  let visitedMask = 1 << startVertex;
  let searchNodes = 0;
  let backtracks = 0;
  let solved: number[] | null = null;

  const visit = (current: number): boolean => {
    searchNodes += 1;
    if (path.length === vertexCount) {
      if (HCCGN_CUBOCTAHEDRON_ADJACENCY[current].includes(startVertex)) {
        solved = [...path, startVertex];
        return true;
      }
      return false;
    }

    for (const next of HCCGN_CUBOCTAHEDRON_ADJACENCY[current]) {
      const bit = 1 << next;
      if ((visitedMask & bit) !== 0) continue;
      path.push(next);
      visitedMask |= bit;
      if (visit(next)) return true;
      visitedMask &= ~bit;
      path.pop();
      backtracks += 1;
    }
    return false;
  };

  visit(startVertex);
  if (!solved || !verifyHccgnHamiltonianCycle(solved)) {
    throw new Error('No independently verifiable Hamiltonian cycle was found.');
  }

  const graphCanonical = JSON.stringify(HCCGN_CUBOCTAHEDRON_ADJACENCY);
  const graphSha256 = crypto.createHash('sha256').update(graphCanonical).digest('hex');
  const createdAtUtc = new Date().toISOString();
  const unsignedReceipt = {
    schema: 'NEXUS.HCCGN.CYCLE.RECEIPT.v1' as const,
    receiptId: `hccgn_cycle_${crypto.randomBytes(12).toString('hex')}`,
    graphId: 'HCCGN.CUBOCTAHEDRON.12V.24E' as const,
    startVertex,
    cycle: solved,
    verticesVisited: vertexCount,
    edgesTraversed: vertexCount,
    searchNodes,
    backtracks,
    verified: true,
    graphSha256,
    createdAtUtc,
  };
  const receiptSha256 = crypto
    .createHash('sha256')
    .update(JSON.stringify(unsignedReceipt))
    .digest('hex');

  return { ...unsignedReceipt, receiptSha256 };
}
