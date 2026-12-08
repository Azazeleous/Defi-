# NEXUS / CRYPTIC Mesh Adapter — EVM Digital Assets v1

**Role:** read-only digital-asset observation adapter. This is not a wallet, signer, miner, or mint authority.

## Existing implementation

- Service: `src/engine/mining/publicEvmDiscovery.ts`
- Route: `POST /api/universal-mining/digital-asset/evm`
- UI: `src/components/UniversalMiningDiscoveryPanel.tsx`
- Permission: existing `read:snapshot`
- Provider: server-side `CRYPTIC_EVM_RPC_URL`

The service observes chain ID, current block metadata, public-address balance, transaction count, and canonical observation digests. Standard JSON-RPC does not provide complete address history or token inventory; those require separately approved indexer adapters.

## Mesh event

Publish only an observation receipt through `asset.observation.recorded` after the existing permission and audit checks succeed. Recommended metadata: `asset_id`, `chain_id`, `observation_id`, `run_id`, `block_height`, `block_hash`, `source_digest`, `evidence_state=OBSERVED`, and adapter revision.

The mesh event is a provenance reference, not a replacement for the original observation record. Keep full source data in its authorized owner store; do not publish private user information or provider configuration.

## Authority boundaries

- Only public EVM addresses are accepted.
- RPC credentials and URLs stay server-side.
- No private key, seed phrase, wallet connect, unlock, signing, transfer, or transaction broadcast.
- Discovery does not prove ownership, legal authority, asset value, or recoverability.
- A public address that appears inactive is not an authorization signal.

## ADAM handoff

`OBSERVE` records the source response and block reference. `PROPOSE` may request reconciliation or additional indexing. `VALIDATE` requires independent chain/provider evidence. `PROMOTE` requires policy approval. Unknown history remains unknown; do not mark the asset verified from a balance snapshot alone.

## Activation

The adapter remains inactive until server-side RPC configuration and the existing `read:snapshot` permission are available. Cross-repository mesh connectivity is declared separately and is not implied by this document.
