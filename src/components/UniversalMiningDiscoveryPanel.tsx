import React, { useState } from 'react';
import { Search, ShieldCheck, Wallet, Database, AlertCircle, Loader2 } from 'lucide-react';
import type { UniversalMiningEvmReceipt } from '../engine/mining/publicEvmDiscovery';

export const UniversalMiningDiscoveryPanel: React.FC = () => {
  const [address, setAddress] = useState('');
  const [receipt, setReceipt] = useState<UniversalMiningEvmReceipt | null>(null);
  const [runId, setRunId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const discover = async (event: React.FormEvent) => {
    event.preventDefault();
    setReceipt(null);
    setRunId(null);
    setError(null);
    setBusy(true);
    try {
      const response = await fetch('/api/universal-mining/digital-asset/evm', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ address: address.trim() }),
      });
      const body = await response.json();
      if (!response.ok || !body?.ok) {
        throw new Error(String(body?.code || 'DISCOVERY_NOT_CONFIRMED'));
      }
      setReceipt(body.receipt as UniversalMiningEvmReceipt);
      setRunId(String(body.run_id || ''));
    } catch (err: any) {
      setError(String(err?.message || 'DISCOVERY_NOT_CONFIRMED'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="w-full rounded-2xl border border-cyan-500/25 bg-[#07101c] p-5 text-slate-100 shadow-xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-2 text-cyan-300">
            <Wallet className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold tracking-wide text-white">CRYPTIC // DIGITAL ASSET DISCOVERY</h2>
            <p className="text-[11px] text-slate-400">Public EVM address · read-only RPC · append-audit receipt</p>
          </div>
        </div>
        <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[10px] font-semibold text-emerald-300">
          READ ONLY
        </span>
      </div>

      <form onSubmit={discover} className="flex flex-col gap-3 sm:flex-row">
        <label className="sr-only" htmlFor="cryptic-evm-address">Public EVM address</label>
        <input
          id="cryptic-evm-address"
          value={address}
          onChange={(event) => setAddress(event.target.value)}
          maxLength={42}
          autoComplete="off"
          spellCheck={false}
          placeholder="0x… public wallet address"
          className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 font-mono text-xs text-white outline-none transition focus:border-cyan-400"
        />
        <button
          type="submit"
          disabled={busy || !/^0x[a-fA-F0-9]{40}$/.test(address.trim())}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-3 text-xs font-bold text-slate-950 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
          {busy ? 'DISCOVERING' : 'DISCOVER ADDRESS'}
        </button>
      </form>

      <div className="mt-3 flex items-start gap-2 text-[10px] leading-relaxed text-slate-400">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
        Public address only. No private keys, seed phrases, wallet unlocking, signatures, or transfers are requested or supported.
      </div>

      {error && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
          {error === 'RPC_NOT_CONFIGURED' && <span>Configure CRYPTIC_EVM_RPC_URL on the server.</span>}
        </div>
      )}

      {receipt && (
        <div className="mt-5 grid gap-3 md:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
            <div className="mb-2 flex items-center gap-2 text-[10px] font-bold text-cyan-300">
              <Database className="h-4 w-4" /> OBSERVED CHAIN STATE
            </div>
            <dl className="space-y-2 text-[11px]">
              <div className="flex justify-between gap-3"><dt className="text-slate-500">Chain ID</dt><dd className="font-mono text-white">{receipt.payload.chain_id_decimal}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-slate-500">Head block</dt><dd className="font-mono text-white">{receipt.payload.block_number}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-slate-500">Balance</dt><dd className="font-mono text-white">{receipt.payload.balance_native}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-slate-500">Transaction count</dt><dd className="font-mono text-white">{receipt.payload.transaction_count}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-slate-500">Observed</dt><dd className="font-mono text-white">{new Date(receipt.observed_at * 1000).toISOString()}</dd></div>
            </dl>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
            <div className="mb-2 text-[10px] font-bold text-emerald-300">PROVENANCE</div>
            <dl className="space-y-2 break-all text-[10px]">
              <div><dt className="text-slate-500">Observation</dt><dd className="font-mono text-slate-200">{receipt.observation_id}</dd></div>
              <div><dt className="text-slate-500">Artifact</dt><dd className="font-mono text-slate-200">{receipt.artifact_id}</dd></div>
              <div><dt className="text-slate-500">Payload SHA-256</dt><dd className="font-mono text-slate-200">{receipt.payload_sha256}</dd></div>
              <div><dt className="text-slate-500">Run</dt><dd className="font-mono text-slate-200">{runId}</dd></div>
            </dl>
          </div>
          <div className="md:col-span-2 rounded-xl border border-amber-500/25 bg-amber-500/5 p-3 text-[10px] leading-relaxed text-amber-100/80">
            Standard EVM JSON-RPC does not provide a complete address transaction history. History, token inventory, and cross-chain reconciliation require separately configured indexer adapters. This receipt is observed, not independently verified.
          </div>
        </div>
      )}
    </section>
  );
};
