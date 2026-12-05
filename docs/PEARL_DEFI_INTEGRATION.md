# Pearl → Defi Arbitrage Visualization Integration

**Integration branch:** `integration/miner-fabric-ci-v1`  
**Status:** source-linked visualization integration; build verification pending.

## Source lineage

The visual projection derives its geometry and palette from the Pearl source:

- Repository: `machackabook/The-Pearl-of-The-Oasis` (private)
- `src/modules/PearlOasisPackage.ts` — blob `5622966cde12a001c01617e535c44460bf3b7800`; golden angle and six-orb palette.
- `src/merklePowD3Chart.ts` — blob `36cae56738a5b8127900f50bb9741b65667c27f2`; progression-oriented D3 graph.
- `src/components/WeightedRewardChart.tsx` — blob `e21c479fed6b9968ef47a1cee40edce94d907b01`; Recharts reward history.
- CVC archive bridge: `src/modules/PearlOasisPackage.ts` — blob `5622966cde12a001c01617e535c44460bf3b7800`.

Defi's `PearlArbitrageGraph` applies the Pearl golden-angle layout and six-orb color system to the existing Bellman-Ford liquidity graph. It renders actual `BellmanFordCycleOpportunity` objects supplied by the Defi dashboard; it does not generate market observations, prices, edges, or profits.

## Data path

```text
Defi MarketDataRouter
  → Bellman-Ford liquidity graph
  → BellmanFordCycleOpportunity[]
  → PearlArbitrageGraph
  → operator visualization
```

## Verification and limitations

- The visualization consumes the current Defi scan output and displays the observed cycle status, venue, rate, and fee details.
- Empty input renders an explicit empty state; no fabricated graph is inserted.
- The current Defi `MarketDataRouter` still creates baseline prices, provider offsets, volumes, latency, and health values internally with random jitter. Consequently, a graph drawn from that router is **not live exchange evidence**.
- The Pearl graph is a presentation adapter. It does not alter Bellman-Ford weights, execute trades, sign transactions, custody funds, or establish profitability.
- Production arbitrage remains gated on authenticated exchange/DEX market-data adapters, timestamp/freshness validation, executable depth, gas/fee/slippage accounting, wallet custody policy, and independently verified settlement receipts.
- This integration does not activate any exchange order placement or wallet signing.

## NetSec boundary

The existing NEXUS NetSec gateway remains loopback-bound by default, requires a configured bearer token, and accepts remote sources only through Tailscale CGNAT or explicit IPv4 CIDRs. Remote access must use Tailscale Serve HTTPS. Dynamic endpoint failover is not yet activated: no real tailnet endpoint inventory or VLAN route set is committed in this repository, and the gateway does not claim to configure operating-system routes.
