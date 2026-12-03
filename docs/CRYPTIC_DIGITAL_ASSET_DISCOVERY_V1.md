# CRYPTIC Digital Asset Discovery — EVM v1

## Scope

This is a read-only EVM address observer for the DeFi workspace. It uses only the server-side `CRYPTIC_EVM_RPC_URL` configuration and the public address entered by the operator.

## Configuration

Set `CRYPTIC_EVM_RPC_URL` in the server environment to an authorized Ethereum-compatible JSON-RPC endpoint. Do not place the endpoint or its credentials in browser code, source control, UI output, or logs. If it is not configured, the API returns `RPC_NOT_CONFIGURED` and performs no network request.

## Observed fields

- EVM chain ID;
- current block number, hash, and timestamp;
- public address balance in wei and native-unit decimal string;
- transaction count (nonce);
- canonical payload SHA-256, artifact ID, observation ID, and run ID.

The service queries `eth_chainId`, `eth_blockNumber`, `eth_getBalance`, `eth_getTransactionCount`, and `eth_getBlockByNumber`. It does not claim complete transaction history; standard JSON-RPC does not provide a generic address-history method. An indexer adapter must be configured separately for history and token inventories.

## Security and provenance

- The endpoint requires the existing `read:snapshot` permission and records an audit event.
- Only a public EVM address is accepted.
- No private key, seed phrase, password, wallet connection, signing, unlocking, or transfer capability exists in this path.
- RPC URLs and provider error messages are not returned to the browser.
- Results are labeled `observed`; discovery does not establish ownership or independent verification.
- The receipt digest is recorded in the existing audit trail. A dedicated full observation ledger integration remains a separate stage.

## API

`POST /api/universal-mining/digital-asset/evm`

Request: `{ "address": "0x..." }`

Response: `{ "ok": true, "run_id": "...", "receipt": { ... } }`
