/**
 * NEXUS NetSec Gateway — authenticated Axis-to-Defi control surface.
 *
 * Default bind is loopback. Publish it to the tailnet through Tailscale Serve
 * (TLS termination) rather than exposing this process or its control port to WAN.
 * Direct non-loopback clients are accepted only from Tailscale CGNAT or explicit
 * NEXUS_NETSEC_ALLOW_CIDRS. A bearer token is mandatory; no default credential.
 */
import express, { type Request, type Response, type NextFunction } from 'express';
import { isIP } from 'node:net';
import crypto from 'node:crypto';
import { CANONICAL_MINING_PROFILES } from '../../contracts/mining-profiles';
import { solveNexusArxRoundtrip } from '../mining/nexusMathematicalSolver';
import { solveHccgnHamiltonianCycle } from '../mining/hccgnHamiltonianSolver';

const app = express();
app.disable('x-powered-by');

const host = process.env.NEXUS_NETSEC_HOST || '127.0.0.1';
const port = Number(process.env.NEXUS_NETSEC_PORT || 3443);
const bearerToken = process.env.NEXUS_NETSEC_TOKEN || '';
const allowedCidrs = (process.env.NEXUS_NETSEC_ALLOW_CIDRS || '')
  .split(',')
  .map((entry) => entry.trim())
  .filter(Boolean);

function normalizeIp(value: string | undefined): string {
  return (value || '').replace(/^::ffff:/i, '');
}

function isLoopback(ip: string): boolean {
  return ip === '::1' || ip.startsWith('127.');
}

function ipv4Number(ip: string): number | null {
  if (isIP(ip) !== 4) return null;
  const octets = ip.split('.').map(Number);
  return (((octets[0] << 24) >>> 0) + (octets[1] << 16) + (octets[2] << 8) + octets[3]) >>> 0;
}

function inCidr(ip: string, cidr: string): boolean {
  const [network, rawPrefix] = cidr.split('/');
  const addressNumber = ipv4Number(ip);
  const networkNumber = ipv4Number(network);
  const prefix = rawPrefix === undefined ? 32 : Number(rawPrefix);
  if (addressNumber === null || networkNumber === null || !Number.isInteger(prefix) || prefix < 0 || prefix > 32) {
    return false;
  }
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  return (addressNumber & mask) === (networkNumber & mask);
}

function isTrustedSource(ip: string): boolean {
  if (isLoopback(ip)) return true;
  const tailscaleV4 = ipv4Number(ip);
  if (tailscaleV4 !== null) {
    const first = (tailscaleV4 >>> 24) & 0xff;
    const second = (tailscaleV4 >>> 16) & 0xff;
    if (first === 100 && second >= 64 && second <= 127) return true;
  }
  return allowedCidrs.some((cidr) => inCidr(ip, cidr));
}

function safeTokenMatch(header: string | undefined): boolean {
  if (!bearerToken || !header?.startsWith('Bearer ')) return false;
  const supplied = Buffer.from(header.slice(7));
  const expected = Buffer.from(bearerToken);
  return supplied.length === expected.length && crypto.timingSafeEqual(supplied, expected);
}

function guard(req: Request, res: Response, next: NextFunction): void {
  const remoteIp = normalizeIp(req.socket.remoteAddress);
  if (!isTrustedSource(remoteIp)) {
    res.status(403).json({ ok: false, code: 'NETSEC_SOURCE_DENIED' });
    return;
  }
  if (!bearerToken) {
    res.status(503).json({ ok: false, code: 'NETSEC_TOKEN_NOT_CONFIGURED' });
    return;
  }
  if (!safeTokenMatch(req.header('authorization'))) {
    res.status(401).json({ ok: false, code: 'NETSEC_AUTH_REQUIRED' });
    return;
  }
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.status(405).json({ ok: false, code: 'NETSEC_METHOD_DENIED' });
    return;
  }
  next();
}

// Authorize source and bearer token before parsing any request body.
app.use('/api/nexus', guard);
app.use(express.json({ limit: '16kb', strict: true }));

app.get('/api/nexus/netsec/status', (_req, res) => {
  res.json({
    ok: true,
    service: 'NEXUS NetSec Gateway',
    state: 'ONLINE',
    bindHost: host,
    bindPort: port,
    sourcePolicy: 'LOOPBACK + TAILSCALE_CGNAT + EXPLICIT_CIDRS',
    authentication: 'BEARER_TOKEN',
    tokenConfigured: Boolean(bearerToken),
    tlsBoundary: 'Use Tailscale Serve or another trusted TLS terminator for remote Axis access.',
    forwardedHeadersTrusted: false,
    sampledAtUtc: new Date().toISOString(),
  });
});

app.get('/api/nexus/mining/profiles', (_req, res) => {
  res.json({
    ok: true,
    scope: 'LOCAL_COMPUTATION_PROFILES',
    networkConsensusProfiles: 'Not inferred from local benchmark profiles.',
    profiles: Object.values(CANONICAL_MINING_PROFILES),
  });
});

app.post('/api/nexus/solver/arx-roundtrip', (req, res) => {
  try {
    const receipt = solveNexusArxRoundtrip({
      initialWordsHex: String(req.body?.initialWordsHex || ''),
      steps: Array.isArray(req.body?.steps) ? req.body.steps.map(Number) : undefined,
    });
    res.status(receipt.roundtripExact ? 200 : 422).json({ ok: receipt.roundtripExact, receipt });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'SOLVER_REQUEST_INVALID';
    res.status(400).json({ ok: false, code: 'SOLVER_REQUEST_INVALID', error: message });
  }
});

app.post('/api/nexus/solver/hccgn-cycle', (req, res) => {
  try {
    const startVertex = req.body?.startVertex === undefined ? 0 : Number(req.body.startVertex);
    const receipt = solveHccgnHamiltonianCycle(startVertex);
    res.status(receipt.verified ? 200 : 422).json({ ok: receipt.verified, receipt });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'HCCGN_SOLVER_FAILED';
    res.status(400).json({ ok: false, code: 'HCCGN_SOLVER_FAILED', error: message });
  }
});

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new RangeError('NEXUS_NETSEC_PORT must be an integer from 1 to 65535.');
}
if (isIP(host) === 0 && host !== 'localhost') {
  throw new TypeError('NEXUS_NETSEC_HOST must be localhost or a literal IP address.');
}

const server = app.listen(port, host, () => {
  process.stdout.write(`NEXUS_NETSEC_LISTENING http://${host}:${port}\\n`);
  if (!bearerToken) {
    process.stderr.write('NEXUS_NETSEC_LOCKED: set NEXUS_NETSEC_TOKEN before Axis requests.\\n');
  }
});

function shutdown(signal: string): void {
  process.stdout.write(`NEXUS_NETSEC_SHUTDOWN ${signal}\\n`);
  server.close(() => process.exitCode = 0);
}
process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));
