import crypto from 'node:crypto';
import { isIP } from 'node:net';

function normalizeIp(value: string): string {
  return value.replace(/^::ffff:/i, '');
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

/** Trust loopback, Tailscale IPv4 CGNAT, and explicitly configured IPv4 CIDRs. */
export function isNexusNetsecTrustedSource(
  rawIp: string,
  allowedCidrs: readonly string[] = [],
): boolean {
  const ip = normalizeIp(rawIp);
  if (ip === '::1' || ip.startsWith('127.')) return true;

  const address = ipv4Number(ip);
  if (address !== null) {
    const first = (address >>> 24) & 0xff;
    const second = (address >>> 16) & 0xff;
    if (first === 100 && second >= 64 && second <= 127) return true;
  }
  return allowedCidrs.some((cidr) => inCidr(ip, cidr));
}

/** Constant-time bearer comparison after a length check. */
export function isNexusNetsecBearerAuthorized(
  authorizationHeader: string | undefined,
  expectedToken: string,
): boolean {
  if (!expectedToken || !authorizationHeader?.startsWith('Bearer ')) return false;
  const supplied = Buffer.from(authorizationHeader.slice(7));
  const expected = Buffer.from(expectedToken);
  return supplied.length === expected.length && crypto.timingSafeEqual(supplied, expected);
}
