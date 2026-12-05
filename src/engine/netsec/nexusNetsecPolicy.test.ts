import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isNexusNetsecBearerAuthorized,
  isNexusNetsecTrustedSource,
} from './nexusNetsecPolicy';

test('NetSec trusts loopback and the exact Tailscale IPv4 CGNAT range', () => {
  assert.equal(isNexusNetsecTrustedSource('127.0.0.1'), true);
  assert.equal(isNexusNetsecTrustedSource('::1'), true);
  assert.equal(isNexusNetsecTrustedSource('::ffff:127.0.0.1'), true);
  assert.equal(isNexusNetsecTrustedSource('100.64.0.1'), true);
  assert.equal(isNexusNetsecTrustedSource('100.127.255.254'), true);
  assert.equal(isNexusNetsecTrustedSource('100.63.255.255'), false);
  assert.equal(isNexusNetsecTrustedSource('100.128.0.1'), false);
});

test('NetSec accepts only explicitly configured CIDR ranges beyond loopback and Tailscale', () => {
  assert.equal(isNexusNetsecTrustedSource('192.168.1.44', ['192.168.0.0/16']), true);
  assert.equal(isNexusNetsecTrustedSource('192.169.1.44', ['192.168.0.0/16']), false);
  assert.equal(isNexusNetsecTrustedSource('8.8.8.8'), false);
  assert.equal(isNexusNetsecTrustedSource('not-an-ip', ['0.0.0.0/0']), false);
});

test('NetSec bearer authorization rejects missing, wrong, and unconfigured tokens', () => {
  assert.equal(isNexusNetsecBearerAuthorized('Bearer nexus-secret', 'nexus-secret'), true);
  assert.equal(isNexusNetsecBearerAuthorized('Bearer wrong', 'nexus-secret'), false);
  assert.equal(isNexusNetsecBearerAuthorized(undefined, 'nexus-secret'), false);
  assert.equal(isNexusNetsecBearerAuthorized('Bearer nexus-secret', ''), false);
});
