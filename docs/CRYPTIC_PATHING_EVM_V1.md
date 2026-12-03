# CRYPTIC Pathing & Feature Integration — EVM Discovery

**Service:** `src/engine/mining/publicEvmDiscovery.ts`  
**Route:** `POST /api/universal-mining/digital-asset/evm`  
**UI:** `src/components/UniversalMiningDiscoveryPanel.tsx`

| Feature | Function / route | Path | Integration |
|---|---|---|---|
| Address validation | `discoverEvmAddress()` | `src/engine/mining/publicEvmDiscovery.ts` | Validates public EVM address and configured RPC URL |
| JSON-RPC reads | `rpcCall()` | same | Bounded reads of chain ID, block, balance, nonce and block header |
| Receipt digest | `canonical()`, `sha256()` | same | Canonical payload digest and deterministic artifact/observation identifiers |
| HTTP admission | `authorizeOrAudit()` | `server.ts` route | Existing `read:snapshot` permission plus audit event |
| Operator feature | `UniversalMiningDiscoveryPanel` | `src/components/UniversalMiningDiscoveryPanel.tsx` | Public address input, observed state and provenance display |
| Configuration | `CRYPTIC_EVM_RPC_URL` | server environment | Provider endpoint remains server-side |

## Source links

- Route implementation: https://github.com/Azazeleous/Defi-/blob/enhancement/cryptic-digital-asset-discovery-v1-20261203/server.ts
- Discovery service: https://github.com/Azazeleous/Defi-/blob/enhancement/cryptic-digital-asset-discovery-v1-20261203/src/engine/mining/publicEvmDiscovery.ts
- UI panel: https://github.com/Azazeleous/Defi-/blob/enhancement/cryptic-digital-asset-discovery-v1-20261203/src/components/UniversalMiningDiscoveryPanel.tsx

## Limits

The receipt is `observed`, not verified. Standard EVM JSON-RPC does not provide complete address transaction history or token inventory. No wallet connection, private-key collection, unlocking, signing or transfer is implemented. The endpoint remains inactive until server-side RPC configuration exists.