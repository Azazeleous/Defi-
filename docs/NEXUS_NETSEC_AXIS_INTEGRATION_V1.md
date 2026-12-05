# NEXUS NetSec × Cryptic Nexus Axis × Defi

## Roles

- **Defi** remains the computation/service repository.
- **Cryptic Nexus Axis** is the Android operator console.
- The NetSec gateway is a separate process in Defi, bound to loopback by default.
- Remote Android access should traverse Tailscale Serve (TLS termination) or an equivalent trusted private TLS gateway.

## Start the Defi services

Set a strong, unique bearer token in the Defi process environment. Do not commit it,
place it in source control, or put it in a URL.

```bash
export NEXUS_NETSEC_TOKEN="$(openssl rand -hex 32)"
export NEXUS_NETSEC_HOST=127.0.0.1
export NEXUS_NETSEC_PORT=3443
npm run netsec
```

The gateway refuses all control requests until the token is configured. It allows
loopback and Tailscale CGNAT sources (100.64.0.0/10); optional additional IPv4 CIDRs
must be explicitly supplied with NEXUS_NETSEC_ALLOW_CIDRS. Forwarded client-IP
headers are never trusted.

For a Tailscale Serve deployment, publish the local gateway through Serve's HTTPS
endpoint and keep the gateway bound to loopback. Do not open TCP/3443 on the public
WAN and do not forward Stratum, RPC, or management ports from the router.

## Axis connection

In Axis, enter the private HTTPS base URL exposed by Tailscale Serve and the same
bearer token. The app rejects non-HTTPS URLs and does not persist the token. The
current control API exposes:
- authenticated NetSec status;
- local mathematical mining-profile metadata;
- exact bidirectional ARX round-trip execution and a SHA-256 receipt.

## Mathematical and consensus boundary

The ARX endpoint executes the existing NEXUS reversible 256-bit state transform,
then independently checks that the reverse sequence restores the original state.
That is an exact inverse operation for this transform. It is not a SHA-256/BLAKE2b
preimage solver and is not, by itself, a share accepted by an external blockchain
network. External mining requires the target chain's actual work template, consensus
algorithm, target, provider protocol, and a positive provider acceptance response.

## Operational security

- No wallet private keys or pool passwords belong in this gateway.
- Keep provider credentials in a separate secret store and use per-provider scoped
  credentials.
- Use outbound-only pool connections; never expose local Stratum or RPC listeners
  to the public Internet.
- Treat the receipt hash as tamper-evident evidence, not a digital signature.
