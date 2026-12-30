# window.blazar provider (Chrome extension 0.1.3)

**Beta · AI security-reviewed, not yet independently audited.**

This describes Chrome extension 0.1.3.

The extension injects a frozen `window.blazar` object. `isBlazar` is `true`. Pages never receive keys, seeds, or the recovery phrase.

## Feature detection

```js
const p = window.blazar;
if (p?.isBlazar && p.features?.includes("deploy") && p.features.includes("signOnly")) {
  // BBC Deployer can use deploy + sign-only
}
```

| Property | Value |
|---|---|
| `isBlazar` | `true` |
| `version` | `"0.1.3"` |
| `capabilities` | `["transfer","assetTransfer","contractCall","nftTransfer","gameLogin"]` (unchanged from 0.1.2) |
| `features` | `["transfer","assetTransfer","contractCall","nftTransfer","gameLogin","deploy","signOnly","nativeCall"]` |

`features` is the additive list. `capabilities` is kept exactly as in 0.1.2 so existing dapps see no change. Note that `nativeCall` is listed in `features` only.

## Existing methods (unchanged)

- `connect()` → `{ address, publicKeyHex, chainId, network }`
- `disconnect()` → `{ disconnected: true }`
- `isConnected()` → `boolean`
- `getAccount()` → `{ address, publicKeyHex, locked }`
- `getChainInfo()` → `{ network, chainId, genesisId, bestHeight }`
- `getBalance()` → balance object
- `getAssetBalances()` → the active account's Module 1 asset balances
- `getTransactionStatus(txid)` → status of a transaction by txid
- `signGameLogin({ gameId, nonce, issuedHeight, expiresHeight, ttlSecs })` → game session login signature, domain `BBC-GAME-SESSION/v1` (used by Kitty Bastion). Miner keystore accounts are restricted to plain BBC transfers on sites by default; full dapp signing for such an account is an opt-in in Settings.
- `signMessage(message)` → `{ signatureHex, publicKeyHex, address, context }`
- `signAndSendTransaction(tx)` → `{ txid, rawTxHex, sender, feeMaxBase, simulation }`
- `request({ method, params })`
- `on(event, fn)` / `removeListener(event, fn)`

Errors reject with an `Error` whose `message` is unchanged from earlier versions (for example `"User rejected the request."`). Since 0.1.3 the error also carries a numeric `code` (see **Errors** below).

## `signTransaction(tx)`

Same approval flow as `signAndSendTransaction`, including the decoded quote. The wallet signs and **does not broadcast**.

Returns:

```js
{
  rawTxHex,      // signed canonical transaction bytes, hex (no 0x)
  signedTxHex,   // same bytes; alias for dapps that look for this name
  txid,          // BBC txid hex
  sender,        // sender address on the active network
  feeMaxBase     // max fee in base units, decimal string
}
```

The approval popup states that the site receives the signed transaction and could broadcast it later. `bbc_simulate` on a local node accepts `rawTxHex`.

## Deploy transactions

`signTransaction` and `signAndSendTransaction` both accept a deploy. Use `kind: "deploy"` or `type: "deploy"`.

```js
await window.blazar.signTransaction({
  kind: "deploy",
  codeHex: wasmHex,              // or `code` / `wasm` as hex or bytes
  argsHex: constructorArgsHex,   // or `initArgsHex` / `constructorArgs`
  saltHex: optional32ByteHex,    // generated if omitted
  gasLimit: 4000000,
  maxStorageDeposit: "5000000000000000000",
  valueBase: "0",                // BBC deploy has no separate value field; must be 0 or omitted
  chainId: 3149922305,           // optional; rejected if it does not match the active network
  genesisId: "738bb68601a098ef8b43da612ea0ffd414ddccbb2d5372c822780c050f2991bd"
});
```

The wallet builds `Action::DeployContract { code, init_args, salt }` and signs with ML-DSA-65. The signing message binds chain id, genesis id, and scheme id. Code hash is `H("BBC/v1/contract-code", code)`. WASM size is capped at the chain parameter `MAX_CODE_BYTES` (192 KiB). Constructor args are capped at 64 KiB.

Sign-only deploy returns the common sign-only fields plus:

```js
{
  codeHash,
  wasmBytes,
  saltHex,
  contractAddress
}
```

`signAndSendTransaction` for deploy still simulates, then broadcasts, and also returns `simulation`.

## Existing transaction kinds

These keep the 0.1.1 shapes:

- transfer: `{ type: "transfer", to, amountBase }` or `amountBbc`
- contractCall: `{ type: "contractCall", contract, entry, argsHex, valueBase, maxStorageDeposit, gasLimit }`
- nftTransfer: `{ type: "nftTransfer", collId, itemId, to, amount, maxStorageDeposit, gasLimit }`

## Approval safety

The popup shows requesting origin, network, chain ID, genesis, sender, and for deploys: code hash, WASM size, decoded constructor args when they are printable UTF-8, gas, max fee in BBC, max storage deposit, and value.

A request whose `chainId`, `genesisId`, or `network` does not match the wallet's active network is rejected. Mainnet approvals show a warning with chain ID `3149922305` and genesis `738bb68601a098ef8b43da612ea0ffd414ddccbb2d5372c822780c050f2991bd`.

## Example: sign only, then simulate

```js
const signed = await window.blazar.signTransaction({
  kind: "deploy",
  codeHex,
  argsHex: "",
  gasLimit: 4000000,
  maxStorageDeposit: "0"
});
await fetch("http://127.0.0.1:8645/rpc", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    jsonrpc: "2.0",
    id: 1,
    method: "bbc_simulate",
    params: { tx: signed.rawTxHex }
  })
});
```

## Native module calls (`type: "nativeCall"`)

Both `signTransaction` and `signAndSendTransaction` accept allowlisted native module calls with full decode-and-confirm display in the approval popup (arbitrary raw native calls are rejected):

- **Module 5 — Staking Vault:**
  - `{ type: "nativeCall", module: 5, method: 0, amountBase }` (or `method: "stake"`, `amountBbc`; min 0.01 BBC)
  - `{ type: "nativeCall", module: 5, method: 1, amountBase }` (or `method: "unstake"`, `amountBbc`)
  - `{ type: "nativeCall", module: 5, method: 2 }` (or `method: "withdraw"`)
  - `{ type: "nativeCall", module: 5, method: 3 }` (or `method: "claim"`)
- **Module 1 — Native Assets APPROVE:**
  - `{ type: "nativeCall", module: 1, method: 5, assetId, spender, amountBase, expiresAt, maxStorageDeposit }` (or `method: "approve"`; `amountBase: "0"` revokes)

In 0.1.3 `window.blazar.features` includes `"nativeCall"`; `capabilities` is unchanged from 0.1.2 and does not list it.

### Approval display and limits for native calls

- **APPROVE display:** the confirm popup shows the asset symbol when it can be found in your holdings, the asset ID,
  the allowance in base units, and the expiry block. When the node's `bbc_getTokenBalances` returns the asset's decimals
  (from Module 1 INFO), the popup also shows the decimal amount. Otherwise it labels the allowance
  "base units, decimals unknown" and shows a caution. This is display-only and does not change signing.
- **APPROVE warnings:** the popup shows a danger banner for an unlimited allowance (amount >= 2^120) and a danger
  banner for a non-expiring allowance (`expiresAt = 0` with a non-zero amount). dApps should request bounded,
  expiring approvals (the staking site approves exactly the campaign deposit, expiring at tip + 500 blocks).
- **Signer allowlist:** the Rust WASM signer enforces the same allowlist as the JavaScript layer:
  Module 5 methods 0..=3 and Module 1 method 5. Any other `(module, method)` is refused before signing.
- **STAKE cap exemption:** native Module 5 STAKE is exempt from the beta 10 BBC per-action and 50 BBC per-day amount
  caps, because staked BBC stays in the user's own staking position (the same treatment as atomic swaps, which always
  require a human confirmation). The confirm popup is still required and shows the stake amount prominently.
  The 10 BBC ceilings on the estimated fee, the storage deposit, and their total still apply to STAKE.
  Those 10/50 BBC amount caps are enforced by the desktop wallet and agent API, not by this interactive Chrome
  extension; in the extension the exemption only controls the note shown in the approval popup.


## Added in 0.1.3 for third-party dapps

### `requestAccounts()`

EIP-1193-style alias.

- If the site is already connected and the wallet is unlocked, resolves to `[address]` with no popup.
- If the site is already connected but the wallet is locked, resolves to `[]`. The connection is kept; listen for `accountsChanged` to learn when the user unlocks.
- If the site is not connected, this is the same as `connect()` (approval popup) and resolves to `[address]`.

`request({ method: "requestAccounts" })` behaves the same way.

### Events

Register with `window.blazar.on(event, listener)` or the alias `addListener`. Remove with `removeListener(event, listener)` or `removeAllListeners(event?)`.

| Event | Payload | When |
|---|---|---|
| `accountsChanged` | `[address]` or `[]` | Connect approved (`[address]`, that origin only); wallet unlocked (`[address]`); wallet created or imported (`[address]`); wallet locked or auto-locked (`[]`); site disconnected or revoked (`[]`). |
| `chainChanged` | `{ chainId, network, genesisId }` | The user changes the RPC endpoint in settings, or answers the one-time migration notice with Restore Local Node, and the endpoint changes. Version 0.1.3 is mainnet-only (chain id 3149922305, genesis 738bb686...), so the payload always names mainnet; there is no regtest/testnet mode. |
| `networkChanged` | same as `chainChanged` | Sent together with `chainChanged` (the staking site listens for this name). |
| `disconnect` | `{ disconnected: true }` | The site calls `disconnect()`, or the user revokes the site in the wallet. |

Event delivery is bound to the origin: the background records each tab id together with the origin that used the provider, drops the record when the tab navigates or closes, and sends every event with `targetOrigin` and `{ frameId: 0 }`. The content script relays an event only when `targetOrigin` equals `window.location.origin` and the page is the top-level frame. So if a tab that used a connected site navigates to another site, the new site does not receive the old site's events.

Lock and auto-lock are also delivered over the content script's `blazar-events` port, which the background accepts only from a top-level frame of this extension and uses only for origins that are connected. On that path the lock notification is sent as a `lock` event `{ locked: true, address: null }` followed by `accountsChanged` `[]`.

`accountsChanged` on an account switch is sent only to origins that have approved the newly active account. Switching to an account a site has not approved does not reveal that account to the site; the site's requests then fail with 4100 ("Active account is not connected to this site...") until the site calls `connect()` and the user approves that account.

Events go only to origins that are connected, and only to top-level pages in tabs that have used the provider. Every tab of the same origin receives them. Other origins never see another site's events, and a site that is not connected receives nothing.

A locked wallet reports `accountsChanged` as `[]` but does **not** remove the site's connection: `isConnected()` stays `true`, and `getAccount()` returns `{ address: null, publicKeyHex: null, locked: true }`: no address is returned while locked. Sites that treat `[]` as a disconnect should re-check `isConnected()` (Blazar Bazaar clears its local session on `[]` and the user can reconnect later).

```js
window.blazar.on("accountsChanged", (accounts) => { /* [] means locked or disconnected */ });
window.blazar.on("chainChanged", ({ chainId, network, genesisId }) => { /* re-read state */ });
window.blazar.on("disconnect", () => { /* clear local session */ });
```

### Errors

Rejected promises are `Error` objects with a numeric `code`:

| Code | Meaning |
|---|---|
| `4001` | User rejected the request in the approval popup. |
| `4100` | Not authorized: site not connected, or wallet locked / must be unlocked. |
| `4200` | Unsupported method. |
| `4900` | Extension unavailable (for example the extension was reloaded; reload the page). |
| `4901` | Chain mismatch: the request names a different chain/network, or the node failed the chain-identity check. |
| `-32002` | A previous submission has an unknown outcome and must be resolved first. |
| `-32005` | Rate limited: too many approval requests from this site (more than 5 in 30 seconds). |
| `-32602` | Invalid parameters or transaction shape. |
| `-32603` | Other internal error (including simulation failures and node errors). |

Client-side timeout (about 5 minutes 15 seconds, longer than the 5-minute approval expiry) rejects with `Error("Blazar Wallet request timed out.")` and no code.

### Origins, tabs and frames

- The provider is injected into top-level pages on `https://` sites and on `http://localhost` / `http://127.0.0.1`. Requests from iframes are refused.
- Connections are per origin (scheme + host + port). `https://a.example` and `https://b.example`, or `http://127.0.0.1:8793` and `http://localhost:8794`, are separate connections. All tabs of one origin share the connection.
- Each signing or connection request opens an approval popup that shows the requesting origin. Nothing is signed without that approval.

### Minimal integration

```js
async function getBlazar() {
  if (window.blazar) return window.blazar;
  await new Promise((r) => window.addEventListener("blazar#initialized", r, { once: true }));
  return window.blazar;
}
const blazar = await getBlazar();
const { address, chainId, network } = await blazar.connect();
const chain = await blazar.getChainInfo(); // { network, chainId, genesisId, bestHeight }
if (chain.chainId !== 3149922305) throw new Error("Switch to BBC mainnet");
```

## Multi-account

The wallet can hold several accounts (seed accounts and BBCKEYS1 miner keystore accounts). Sites see only the active account, and only if that account was approved for the site. Switching accounts never grants a site access to the new account silently.

## Networks

Version 0.1.3 accepts only BBC mainnet: chain id 3149922305 and genesis `738bb68601a098ef8b43da612ea0ffd414ddccbb2d5372c822780c050f2991bd`, checked on every node. There is no regtest or testnet mode.

## Selecting a network

The only choice available is the RPC preset: Public RPC or Local Node (or another HTTPS RPC for mainnet). Changing the endpoint sends `chainChanged` and `networkChanged` with the pinned mainnet chain id and genesis to connected origins. Settings requests that select another network are refused with `Invalid network selection: Blazar Wallet supports only BBC mainnet (chain ID 3149922305).` and save nothing. Dapps cannot switch chains: unsupported switching methods return 4200, and a transaction naming another chain is refused with 4901 before an approval opens.
