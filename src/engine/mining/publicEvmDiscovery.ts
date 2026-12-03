import { createHash } from 'node:crypto';

export class PublicEvmDiscoveryError extends Error {
  constructor(
    public readonly code: string,
    public readonly statusCode: number
  ) {
    super(code);
    this.name = 'PublicEvmDiscoveryError';
  }
}

type JsonRpcResponse = {
  jsonrpc?: string;
  id?: number;
  result?: unknown;
  error?: { code?: number; message?: string };
};
type FetchLike = typeof fetch;

const SCHEMA = 'cryptic.universal-mining.v1';
const SOURCE_ID = 'cryptic.evm.rpc';
const ADDRESS_PATTERN = /^0x[a-fA-F0-9]{40}$/;
let nextRequestId = 0;

function canonical(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return '{' + Object.keys(record).sort().map((key) =>
      JSON.stringify(key) + ':' + canonical(record[key])
    ).join(',') + '}';
  }
  return JSON.stringify(value);
}

function sha256(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

function validateRpcUrl(value: string): void {
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
      throw new Error('invalid');
    }
  } catch {
    throw new PublicEvmDiscoveryError('RPC_URL_INVALID', 503);
  }
}

function parseHexQuantity(value: unknown, code: string): bigint {
  if (typeof value !== 'string' || !/^0x[0-9a-f]+$/i.test(value)) {
    throw new PublicEvmDiscoveryError(code, 502);
  }
  try {
    return BigInt(value);
  } catch {
    throw new PublicEvmDiscoveryError(code, 502);
  }
}

function weiToNative(wei: bigint): string {
  const base = 10n ** 18n;
  const whole = wei / base;
  const fraction = (wei % base).toString().padStart(18, '0').replace(/0+$/, '');
  return fraction ? whole.toString() + '.' + fraction : whole.toString();
}

async function rpcCall(
  rpcUrl: string,
  method: string,
  params: unknown[],
  fetchImpl: FetchLike
): Promise<unknown> {
  const id = ++nextRequestId;
  let response: Response;
  try {
    response = await fetchImpl(rpcUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
    });
  } catch (error: any) {
    if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
      throw new PublicEvmDiscoveryError('RPC_TIMEOUT', 504);
    }
    throw new PublicEvmDiscoveryError('RPC_TRANSPORT_ERROR', 502);
  }

  if (!response.ok) throw new PublicEvmDiscoveryError('RPC_HTTP_ERROR', 502);
  const declaredLength = Number(response.headers.get('content-length') || 0);
  if (declaredLength > 65536) throw new PublicEvmDiscoveryError('RPC_RESPONSE_TOO_LARGE', 502);

  let raw: string;
  try {
    raw = await response.text();
  } catch {
    throw new PublicEvmDiscoveryError('RPC_RESPONSE_UNREADABLE', 502);
  }
  if (raw.length > 65536) throw new PublicEvmDiscoveryError('RPC_RESPONSE_TOO_LARGE', 502);

  let body: JsonRpcResponse;
  try {
    body = JSON.parse(raw) as JsonRpcResponse;
  } catch {
    throw new PublicEvmDiscoveryError('RPC_INVALID_JSON', 502);
  }
  if (body.jsonrpc !== '2.0' || body.id !== id) {
    throw new PublicEvmDiscoveryError('RPC_RESPONSE_MISMATCH', 502);
  }
  if (body.error) throw new PublicEvmDiscoveryError('RPC_REMOTE_ERROR', 502);
  if (!Object.prototype.hasOwnProperty.call(body, 'result')) {
    throw new PublicEvmDiscoveryError('RPC_RESULT_MISSING', 502);
  }
  return body.result;
}

export interface UniversalMiningEvmReceipt {
  schema: string;
  observation_id: string;
  artifact_id: string;
  domain: 'digital_asset';
  source_id: string;
  observed_at: number;
  status: 'observed';
  payload_sha256: string;
  payload: {
    address: string;
    chain_id_hex: string;
    chain_id_decimal: string;
    block_number: string;
    block_hash: string;
    block_timestamp_utc: string;
    balance_wei: string;
    balance_native: string;
    transaction_count: string;
    history_capability: 'requires_indexer';
  };
}

export async function discoverEvmAddress(
  addressInput: string,
  rpcUrl: string,
  fetchImpl: FetchLike = fetch
): Promise<{ run_id: string; receipt: UniversalMiningEvmReceipt }> {
  const address = String(addressInput || '').trim();
  if (!ADDRESS_PATTERN.test(address)) {
    throw new PublicEvmDiscoveryError('EVM_ADDRESS_INVALID', 400);
  }
  if (!rpcUrl) throw new PublicEvmDiscoveryError('RPC_NOT_CONFIGURED', 503);
  validateRpcUrl(rpcUrl);

  const [chainIdRaw, blockNumberRaw, balanceRaw, nonceRaw] = await Promise.all([
    rpcCall(rpcUrl, 'eth_chainId', [], fetchImpl),
    rpcCall(rpcUrl, 'eth_blockNumber', [], fetchImpl),
    rpcCall(rpcUrl, 'eth_getBalance', [address, 'latest'], fetchImpl),
    rpcCall(rpcUrl, 'eth_getTransactionCount', [address, 'latest'], fetchImpl),
  ]);
  const chainId = parseHexQuantity(chainIdRaw, 'RPC_CHAIN_ID_INVALID');
  const blockNumber = parseHexQuantity(blockNumberRaw, 'RPC_BLOCK_NUMBER_INVALID');
  const balanceWei = parseHexQuantity(balanceRaw, 'RPC_BALANCE_INVALID');
  const nonce = parseHexQuantity(nonceRaw, 'RPC_NONCE_INVALID');
  const block = await rpcCall(rpcUrl, 'eth_getBlockByNumber', ['latest', false], fetchImpl);
  if (!block || typeof block !== 'object') {
    throw new PublicEvmDiscoveryError('RPC_HEAD_BLOCK_MISSING', 502);
  }
  const blockRecord = block as Record<string, unknown>;
  if (typeof blockRecord.hash !== 'string' || !/^0x[0-9a-f]{64}$/i.test(blockRecord.hash)) {
    throw new PublicEvmDiscoveryError('RPC_HEAD_HASH_INVALID', 502);
  }
  const timestamp = parseHexQuantity(blockRecord.timestamp, 'RPC_HEAD_TIMESTAMP_INVALID');
  const observedAt = Math.floor(Date.now() / 1000);
  const payload = {
    address,
    chain_id_hex: '0x' + chainId.toString(16),
    chain_id_decimal: chainId.toString(10),
    block_number: blockNumber.toString(10),
    block_hash: blockRecord.hash,
    block_timestamp_utc: new Date(Number(timestamp) * 1000).toISOString(),
    balance_wei: balanceWei.toString(10),
    balance_native: weiToNative(balanceWei),
    transaction_count: nonce.toString(10),
    history_capability: 'requires_indexer' as const,
  };
  const payloadSha = sha256(canonical(payload));
  const runId = sha256(canonical({
    schema: SCHEMA,
    domain: 'digital_asset',
    started_at: observedAt,
    query: { address },
    sources: [SOURCE_ID],
    limit: 1,
  }));
  const artifactId = sha256(canonical({
    schema: SCHEMA,
    domain: 'digital_asset',
    payload_sha256: payloadSha,
  }));
  const observationId = sha256(canonical({
    run_id: runId,
    source_id: SOURCE_ID,
    ordinal: 0,
    payload_sha256: payloadSha,
  }));
  return {
    run_id: runId,
    receipt: {
      schema: SCHEMA,
      observation_id: observationId,
      artifact_id: artifactId,
      domain: 'digital_asset',
      source_id: SOURCE_ID,
      observed_at: observedAt,
      status: 'observed',
      payload_sha256: payloadSha,
      payload,
    },
  };
}
