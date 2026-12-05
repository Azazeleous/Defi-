import { useMemo } from 'react';
import type { BellmanFordCycleOpportunity } from '../engine/arbitrage/bellmanFordDetector';

/**
 * Pearl-derived live liquidity projection for Defi.
 *
 * Geometry/color lineage: machackabook/The-Pearl-of-The-Oasis
 *   PearlOasisPackage.ts — golden angle and six-orb palette.
 *   merklePowD3Chart.ts — progression-oriented graph presentation.
 *
 * This view consumes Defi's current Bellman-Ford observations. It creates no
 * market data, no prices, and no synthetic opportunities.
 */
const PEARL_GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const PEARL_ORB_COLORS = [
  '#10b981', '#f59e0b', '#38bdf8', '#06b6d4', '#f43f5e', '#a78bfa',
] as const;

type PearlNode = { asset: string; x: number; y: number; color: string };
type PearlEdge = {
  key: string;
  cycleId: string;
  fromAsset: string;
  toAsset: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  status: string;
  rate: number;
  feeBps: number;
  providerId: string;
};

function statusColor(status: string): string {
  if (status === 'VIABLE') return '#34d399';
  if (status === 'STALE') return '#f87171';
  if (status === 'MARGINAL') return '#fbbf24';
  return '#64748b';
}

export function PearlArbitrageGraph({
  opportunities,
}: {
  opportunities: readonly BellmanFordCycleOpportunity[];
}) {
  const { nodes, edges } = useMemo(() => {
    const cycles = opportunities.slice(0, 24);
    const assets = [...new Set(cycles.flatMap((cycle) => cycle.pathAssets.slice(0, -1)))];
    const cx = 380;
    const cy = 205;
    const positions = new Map<string, PearlNode>();

    assets.forEach((asset, index) => {
      const angle = index * PEARL_GOLDEN_ANGLE;
      const radius = assets.length <= 1 ? 0 : 42 + Math.sqrt(index + 1) * 37;
      positions.set(asset, {
        asset,
        x: cx + Math.cos(angle) * radius,
        y: cy + Math.sin(angle) * radius,
        color: PEARL_ORB_COLORS[index % PEARL_ORB_COLORS.length],
      });
    });

    const projectedEdges: PearlEdge[] = [];
    for (const cycle of cycles) {
      const color = statusColor(cycle.status);
      for (const hop of cycle.hops) {
        const from = positions.get(hop.fromAsset);
        const to = positions.get(hop.toAsset);
        if (!from || !to) continue;
        projectedEdges.push({
          key: `${cycle.cycleId}:${hop.hopIndex}`,
          cycleId: cycle.cycleId,
          fromAsset: hop.fromAsset,
          toAsset: hop.toAsset,
          x1: from.x,
          y1: from.y,
          x2: to.x,
          y2: to.y,
          color,
          status: cycle.status,
          rate: hop.executionRate,
          feeBps: hop.feeBps,
          providerId: hop.providerId,
        });
      }
    }
    return { nodes: [...positions.values()], edges: projectedEdges };
  }, [opportunities]);

  const viableCount = opportunities.filter((item) => item.status === 'VIABLE').length;
  const best = opportunities[0];

  return (
    <section className="rounded-xl border border-cyan-500/20 bg-[#050b14] p-4 space-y-3">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-xs font-semibold tracking-[0.18em] text-cyan-300">PEARL · LIQUIDITY CONSTELLATION</div>
          <p className="mt-1 text-xs text-slate-400">
            Golden-angle asset projection · directed venue edges · live Defi scan input
          </p>
        </div>
        <div className="text-right font-mono text-xs">
          <div className="text-emerald-300">{viableCount} viable / {opportunities.length} observed</div>
          <div className="mt-1 text-slate-400">
            {best ? `Top net: ${best.netReturnBps.toFixed(2)} bps` : 'No opportunity evidence'}
          </div>
        </div>
      </header>

      {opportunities.length === 0 ? (
        <div className="flex min-h-48 items-center justify-center rounded-lg border border-dashed border-slate-700 text-sm text-slate-500">
          Waiting for current arbitrage observations. No synthetic graph is drawn.
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-800 bg-[#02060c]">
          <svg viewBox="0 0 760 410" role="img" aria-label="Pearl directed arbitrage liquidity graph" className="h-auto w-full">
            <defs>
              <radialGradient id="pearl-core-glow">
                <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.2" />
                <stop offset="100%" stopColor="#02060c" stopOpacity="0" />
              </radialGradient>
              <marker id="pearl-edge-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                <path d="M 0 0 L 10 5 L 0 10 z" fill="#94a3b8" />
              </marker>
            </defs>
            <circle cx="380" cy="205" r="190" fill="url(#pearl-core-glow)" />
            {edges.map((edge) => (
              <g key={edge.key} opacity={edge.status === 'STALE' ? 0.35 : 0.82}>
                <line
                  x1={edge.x1} y1={edge.y1} x2={edge.x2} y2={edge.y2}
                  stroke={edge.color} strokeWidth={edge.status === 'VIABLE' ? 2.6 : 1.4}
                  strokeDasharray={edge.status === 'STALE' ? '5 5' : undefined}
                  markerEnd="url(#pearl-edge-arrow)"
                >
                  <title>{`${edge.fromAsset} → ${edge.toAsset} · ${edge.providerId} · rate ${edge.rate} · fee ${edge.feeBps} bps · ${edge.status}`}</title>
                </line>
              </g>
            ))}
            {nodes.map((node) => (
              <g key={node.asset}>
                <circle cx={node.x} cy={node.y} r="17" fill={node.color} fillOpacity="0.12" stroke={node.color} strokeWidth="1.5" />
                <circle cx={node.x} cy={node.y} r="4" fill={node.color} />
                <text x={node.x} y={node.y + 31} textAnchor="middle" fill="#e2e8f0" fontSize="12" fontFamily="monospace">{node.asset}</text>
              </g>
            ))}
          </svg>
        </div>
      )}

      <footer className="flex flex-wrap gap-x-4 gap-y-1 text-[10px] font-mono text-slate-400">
        <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-emerald-400" />VIABLE</span>
        <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-amber-300" />MARGINAL</span>
        <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-slate-500" />UNPROFITABLE</span>
        <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-red-400" />STALE</span>
        <span className="ml-auto">Source: Defi Bellman-Ford scan · top 24 cycles</span>
      </footer>
    </section>
  );
}
