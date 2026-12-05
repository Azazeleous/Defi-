# NEXUS NetSec × Cryptic Nexus Axis × Defi

## Roles

- **Defi** is the computation and network service repository.
- **Cryptic Nexus Axis** is the Android operator console.
- The NetSec gateway is a separate Defi process, bound to loopback by default.
- Remote Android access traverses Tailscale Serve (TLS termination) or an equivalent trusted private TLS gateway.

## Start the Defi gateway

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
headers are never trusted. The gateway authorizes source and bearer token before
parsing request bodies.

Publish the local gateway through Tailscale Serve's HTTPS endpoint and keep the
gateway bound to loopback. Do not open TCP/3443 on the public WAN and do not forward
Stratum, RPC, or management ports from the router.

## Axis control API

In Axis, enter the private HTTPS base URL exposed by Tailscale Serve and the same
bearer token. The app rejects non-HTTPS URLs and does not persist the token.

Authenticated routes:
- `GET /api/nexus/netsec/status` — gateway state and security boundary.
- `GET /api/nexus/mining/profiles` — local computation profile metadata.
- `POST /api/nexus/solver/arx-roundtrip` — exact bidirectional ARX reconstruction.
- `POST /api/nexus/solver/hccgn-cycle` — exact HCCGN Hamiltonian-cycle construction and independent verification.

## Mathematical solver results

The ARX endpoint executes the existing NEXUS reversible 256-bit state transform,
then checks that the reverse sequence restores the original state exactly.

The HCCGN endpoint constructs a closed Hamiltonian cycle over the 12-vertex,
24-edge cuboctahedral graph. Its canonical adjacency is defined as the line graph
of a cube: each HCCGN vertex represents one cube edge, and two vertices are adjacent
when their cube edges share an endpoint. The graph is checked for degree-four and
adjacency-symmetry invariants before search; the returned cycle is independently
checked for complete vertex coverage, edge validity, and closure.

These are exact mathematical solver results for the supplied reversible transform
and graph constraints. They do not invert SHA-256/BLAKE2b and do not, by themselves,
constitute an externally accepted blockchain share. A live external mining operation
still needs the target chain's actual job format, consensus algorithm, target,
provider protocol, and a positive provider acceptance response.

## Operational security

- No wallet private keys or pool passwords belong in this gateway.
- Keep provider credentials in a separate secret store and use per-provider scoped
  credentials.
- Use outbound-only pool connections; never expose local Stratum or RPC listeners
  to the public Internet.
- Receipt hashes are tamper-evident checksums, not digital signatures.
