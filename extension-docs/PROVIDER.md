# window.blazar provider (Chrome extension 0.1.4)

**Beta · AI security-reviewed, not yet independently audited.**

This describes Chrome extension 0.1.4.

The extension injects a frozen `window.blazar` object. `isBlazar` is `true`. Pages never receive keys, seeds, or the recovery phrase.

## Feature detection

The provider is injected into supported top-level pages at `document_start`. After defining `window.blazar`, it dispatches the window event `blazar#initialized`. Check `window.blazar` first, because the event may already have fired before your code runs. Blazar does not emit an EIP-6963 announcement. Nothing is replayed after the event.

Installing or updating the extension does not necessarily inject the provider into pages that are already open; reload those pages. A page reload creates a new provider and clears that page's listeners.

Pages should wait a limited time for the provider when it may not be installed.

```js
const p = window.blazar;
if (p?.isBlazar && p.features?.includes("deploy") && p.features.includes("signOnly")) {
  // BBC Deployer can use deploy + sign-only
}
```

| Property | Value |
|---|---|
| `isBlazar` | `true` |
| `version` | `"0.1.4"` |
| `capabilities` | `["transfer","assetTransfer","contractCall","nftTransfer","gameLogin"]` (unchanged from 0.1.2) |
| `features` | `["transfer","assetTransfer","contractCall","nftTransfer","gameLogin","deploy","signOnly","nativeCall"]` |

`features` is the additive list. `capabilities` is kept exactly as in 0.1.2 so existing dapps see no change. Note that `nativeCall` is listed in `features` only.

## Existing methods (unchanged)

- `connect()` → `{ address, publicKeyHex, chainId, network }`
- `disconnect()` → `{ disconnected: true }`
- `isConnected()` → `boolean`
- `getAccount()` → `{ address, publicKeyHex, locked }`
- `getChainInfo()` → `{ network, chainId, genesisId, bestHeight }`
- `getBalance()` → `{ baseUnits, formatted, raw }` (spendable BBC balance; `baseUnits` is a decimal string, 18 decimals)
- `getAssetBalances()` → array of holdings `{ assetId, balanceBase, decimals, verifiedSymbol, raw }`. The node's holdings include Module 1 assets and Module 2 NFTs/items (`raw.module`). For pinned QK (`4382b24a92d2b295d1799f6c1aae4dc1a0e39b8e25468cc643ec1ef9a24dd298`), `decimals` is 18 and `verifiedSymbol` is `"QK"`. For other holdings, `decimals` comes from the node or defaults to 0, and `verifiedSymbol` is `null`; do not treat another holding's `raw.symbol` as verified. The wallet reads up to 50 holdings for this method.
- `getTransactionStatus(txid)` → `{ txid, tx, receipt, status, error? }`. See **Transaction status** below.
- `signGameLogin({ gameId, nonce, issuedHeight, expiresHeight, ttlSecs })` → game session login signature, domain `BBC-GAME-SESSION/v1` (used by Kitty Bastion). Miner keystore accounts are restricted to plain BBC transfers on sites by default; full dapp signing for such an account is an opt-in in Settings.
- `signMessage(message)` → `{ signatureHex, publicKeyHex, address, context }`
- `signAndSendTransaction(tx)` → `{ txid, rawTxHex, sender, feeMaxBase, simulation }`
- `signTransaction(tx)` → signed transaction, without broadcasting (see below)
- `request({ method, params })` → calls a provider method. `params` must be cloneable by `postMessage`; for both transaction methods use `{ tx }`.
- `on(event, fn)` / `removeListener(event, fn)`

Errors reject with an `Error` with a `message` and a numeric `code` (see **Errors** below). Wallet messages for user rejection, connection permissions, and locking are unchanged (for example `"User rejected the request."`).

## Game sign-in details

`signGameLogin` requires `gameId` (1 to 64 printable ASCII characters) and `nonce` (64 hex characters). `ttlSecs` defaults to 3600 and must be an integer from 1 to 86400. `issuedHeight` and `expiresHeight` default to 0; they must either both be 0 or satisfy `expiresHeight = issuedHeight + 40`. The wallet binds the signature to the verified top-level origin.

Returns `{ address, publicKeyHex, signatureHex, context, issuedHeight, expiresHeight, ttlSecs }`.

## Transaction status

`getTransactionStatus(txid)` returns:

```js
{
  txid,      // normalized lowercase transaction id
  tx,        // node transaction record, or null
  receipt,   // node receipt, or null
  status,    // "found" | "not_found" | "rpc_error"
  error      // only when status is "rpc_error": { code: -32603, message }
}
```

| `status` | Meaning |
|---|---|
| `"found"` | The node returned the transaction, its receipt, or both, and neither lookup failed. |
| `"not_found"` | The node has no record of the transaction or its receipt. Both `tx` and `receipt` are `null`. |
| `"rpc_error"` | At least one lookup failed (offline, timeout, rate limit, node error, or invalid response). `error` is always `{ code: -32603, message: "Transaction lookup failed. Try again." }`; node and network error details are kept only in the wallet's own background log. Any record returned successfully by the other lookup is preserved; the failed lookup's field is `null`. |

The field names are `tx` and `receipt`, as in earlier versions. `status` and `error` are additive in 0.1.4. Lookup failures still resolve with this object rather than rejecting, so existing polling code keeps working. Kitty Bastion reads `tx` and `receipt` and ignores the added fields. The receipt's own `receipt.status` remains the execution result.

`txid` must be 64 hex characters; uppercase letters are normalized to lowercase, but a `0x` prefix is rejected with `-32602`. Access and invalid-parameter errors still reject as before. Retry later after `"rpc_error"`, and do not treat `null` values as proof that a transaction was never sent.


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
- assetTransfer: `{ type: "assetTransfer", assetId, to, amountBase, maxStorageDeposit }` (Module 1 asset transfer; `amountBase` is a positive integer string)
- contractCall: `{ type: "contractCall", contract, entry, argsHex, valueBase, maxStorageDeposit, gasLimit }`
- nftTransfer: `{ type: "nftTransfer", collId, itemId, to, amount, maxStorageDeposit, gasLimit }`

## Approval windows

The approval window opens focused. For the same origin, a request while another approval is pending is rejected with `"Another approval request is already pending."`; such a repeated request can bring the existing window to the front at most once every 30 seconds per pending approval. Only one approval can be pending across all sites. Send follow-up requests sequentially after the previous promise settles.

Each approval expires after 5 minutes (`"Approval request expired (5-minute timeout)."`). Closing the approval window rejects with code 4001. Switching accounts cancels pending approvals. Pending approvals exist only in the service worker's memory. If the worker stops, the approval is lost; when the worker starts again it closes any leftover approval window, and the site must make a new request. Before retrying a transaction after an interruption, check whether it was already sent.

The toolbar badge shows a pending approval while the request is live. A site has a limit of 5 approval requests per 30 seconds.

After the user approves a transaction, the wallet checks the account nonce and the transaction's expiry block again. If the nonce changed or the transaction expired, the request fails and nothing is signed. The wallet does not silently replace the fee or nonce the user reviewed.

If `signAndSendTransaction` cannot confirm whether a broadcast was accepted, it may still resolve with `submission: "unknown"`, a `txid`, and a `warning`. This warning names the local transaction id and contains no node error text. It may also resolve with `submission: "found_after_error"`. The wallet does not automatically resend a broadcast. Sites must not automatically send a replacement for an unknown submission.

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

In 0.1.4 `window.blazar.features` includes `"nativeCall"`; `capabilities` is unchanged from 0.1.2 and does not list it.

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
| `accountsChanged` | `[address]` or `[]` | Connect approved (`[address]`, that origin only); wallet unlocked (`[address]`); wallet created or imported (`[address]`); wallet locked or auto-locked (`[]`); site disconnected or revoked (`[]`); active account switched to an account approved for the site (`[address]`). |
| `chainChanged` | `{ chainId, network, genesisId }` | The user changes the RPC endpoint in settings, or answers the one-time migration notice with Restore Local Node, and the endpoint changes. Version 0.1.4 is mainnet-only (chain id 3149922305, genesis 738bb686...), so the payload always names mainnet; there is no regtest/testnet mode. |
| `networkChanged` | same as `chainChanged` | Sent together with `chainChanged` (the staking site listens for this name). |
| `disconnect` | `{ disconnected: true }` | The site calls `disconnect()`, or the user revokes the site in the wallet. |

Event delivery is bound to the origin: the background records each tab id together with the origin that used the provider, drops the record when the tab navigates or closes, and sends every tab event with `targetOrigin`. The content script relays events only from the top-level frame's current origin. The content script relays an event only when `targetOrigin` equals `window.location.origin` and the page is the top-level frame. So if a tab that used a connected site navigates to another site, the new site does not receive the old site's events.

Lock and auto-lock are also delivered over the content script's `blazar-events` port, which the background accepts only from a top-level frame of this extension and uses only for origins that are connected. On that path the lock notification is sent as a `lock` event `{ locked: true, address: null }` followed by `accountsChanged` `[]`. If the service worker stops, the content script reconnects this port with backoff from 1 second up to 30 seconds. It stops reconnecting if the extension was removed or updated; in that case reload the page.

Events are not stored or replayed. After a page load or reload, register listeners and then call `isConnected()` and, if connected, `getAccount()` (and `getChainInfo()` if needed) to read the current state.

`accountsChanged` on an account switch is sent only to origins that have approved the newly active account. Switching to an account a site has not approved does not reveal that account to the site; the site's requests then fail with 4100 ("Active account is not connected to this site...") until the site calls `connect()` and the user approves that account.

Events go only to origins that are connected. The wallet registers the top-level page of every tab on a connected origin when that page loads, including tabs that only listen for events and tabs that were open before the user connected the site. A tab that calls the provider is also registered. Every registered tab of the same origin receives events, up to 100 tracked tabs (the least recently registered are dropped first). Other origins never see another site's events, and a site that is not connected receives nothing.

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
| `4001` | User rejected the request in the approval popup or closed it. |
| `4100` | Not authorized: site not connected, or wallet locked / must be unlocked. |
| `4200` | Unsupported method. |
| `4900` | Extension unavailable (for example the extension was reloaded; reload the page). |
| `4901` | Chain or state mismatch: the request names a different chain/network, the node failed the chain-identity check, or the selected network or account changed after a transaction was prepared. |
| `-32002` | A previous submission has an unknown outcome and must be resolved first. |
| `-32005` | Rate limited: too many approval requests from this site (more than 5 in 30 seconds). Also used when the BBC RPC is rate limited. |
| `-32602` | Invalid parameters or transaction shape. |
| `-32603` | Other internal error (including approval expiry, timeouts, another pending approval, and other RPC errors). |
| `3` | Transaction simulation failed. |
| `-32001` | BBC RPC unavailable. |
| `-32003` | The network refused the transaction broadcast. |
| `-32011` | Invalid nonce or stale transaction. |
| `-32012` | Insufficient funds or asset balance. |


Since 0.1.4, all provider methods replace node, network, and unexpected internal errors with fixed messages. The original details are written only to the wallet's background console. Common wallet validation messages (for example `"Wallet is locked."` or `"Transaction object is required."`) keep their existing wording.

| Category | Code | Message |
|---|---:|---|
| RPC unavailable | `-32001` | BBC RPC is unreachable or temporarily unavailable. Check your connection and try again. |
| RPC rate limited | `-32005` | BBC RPC is rate limited. Wait a moment and try again. |
| Other RPC error | `-32603` | BBC RPC could not complete the request. Try again later. |
| Wrong network | `4901` | The wallet could not verify BBC mainnet. Check the selected network in Blazar Wallet. |
| Insufficient funds | `-32012` | Insufficient funds to cover this transaction and its fee. |
| Insufficient assets | `-32012` | Insufficient asset balance for this transaction. |
| Simulation failed | `3` | Transaction simulation failed. Nothing was broadcast. |
| Simulation gas limit | `3` | Transaction simulation failed: gas limit too low. Nothing was broadcast. |
| Broadcast gas limit | `-32003` | Gas limit too low. The network refused the transaction broadcast. |
| Fee too low | `-32003` | Fee too low for this transaction. Create a new transaction and try again. |
| Nonce or stale transaction | `-32011` | Invalid nonce or stale transaction. Review a new transaction. |
| Expired transaction | `-32011` | Expired transaction. Review a new transaction. |
| Broadcast refused by the network | `-32003` | The network refused the transaction broadcast. |
| Previous unknown submission | `-32002` | A previous transaction has an unknown outcome and may already have been sent. Check it in Blazar Wallet before sending a replacement. |
| Unsupported transaction | `-32602` | Unsupported transaction type. |
| Unsupported method | `4200` | Unsupported method. |
| Requested network mismatch | `4901` | The requested network does not match the wallet's active network. |
| Invalid asset recipient | `-32602` | Invalid asset recipient address (expected bbc1q... or 64-char hex). |
| Invalid NFT recipient | `-32602` | Invalid NFT recipient address (expected bbc1q... or 64-char hex). |
| Approval window | `-32603` | Failed to open the approval window. Try again. |
| Unexpected internal error | `-32603` | Blazar Wallet could not complete this request. Try again. |
| Transaction lookup failure (resolved `rpc_error`) | `-32603` | Transaction lookup failed. Try again. |

When the wallet itself detects a changed nonce or an expired transaction, it returns `-32011` with one of these messages: `"Another transaction changed this account's nonce. Review a new transaction."`, `"This transaction expired before it was approved. Review a new transaction."`, or `"Transaction validUntil is too close or already expired."`.

If a previous submission is unresolved, `-32002` includes that transaction's wallet-computed id when available. An unknown broadcast outcome still resolves with `submission: "unknown"`; its `warning` is a fixed message containing the local transaction id and tells the site not to send a replacement. Non-empty error fields inside returned balance, asset, simulation, transaction, or receipt records are also replaced with fixed messages. Normal chain records, receipt events, and null error fields are unchanged.

Fixed network errors do not use the word "rejected", which some sites use to recognize a user's refusal. Use the numeric code to distinguish error categories.

Client-side timeout (about 5 minutes 15 seconds, longer than the 5-minute approval expiry) rejects with `Error("Blazar Wallet request timed out.")` and code `-32603`. An invalid method name or parameters that cannot be passed to the extension reject with `-32602`. Request parameters default to an empty object.

### Origins, tabs and frames

- The provider is injected into top-level pages on `https://` sites and on `http://localhost` / `http://127.0.0.1`. Iframes do not receive `window.blazar` or wallet events, and the background refuses requests from iframes. Embedded games and apps should start wallet requests from their top-level page, or open the wallet-enabled page as a top-level page.
- Connections are per origin (scheme + host + port). `https://a.example` and `https://b.example`, or `http://127.0.0.1:8793` and `http://localhost:8794`, are separate connections. All tabs of one origin share the connection.
- Each signing or connection request opens an approval popup that shows the requesting origin. Nothing is signed without that approval.

### Minimal integration

```js
async function getBlazar(timeoutMs = 3000) {
  if (window.blazar?.isBlazar) return window.blazar;
  return await new Promise((resolve) => {
    const finish = () => {
      clearTimeout(timer);
      window.removeEventListener("blazar#initialized", finish);
      resolve(window.blazar?.isBlazar ? window.blazar : null);
    };
    const timer = setTimeout(finish, timeoutMs);
    window.addEventListener("blazar#initialized", finish, { once: true });
    if (window.blazar?.isBlazar) finish();
  });
}
const blazar = await getBlazar();
if (!blazar) throw new Error("Blazar Wallet is not installed.");
const { address, chainId, network } = await blazar.connect();
const chain = await blazar.getChainInfo(); // { network, chainId, genesisId, bestHeight }
if (chain.chainId !== 3149922305) throw new Error("Switch to BBC mainnet");
```

## Multi-account

The wallet can hold several accounts (seed accounts and BBCKEYS1 miner keystore accounts). Sites see only the active account, and only if that account was approved for the site. Switching accounts never grants a site access to the new account silently.

## Networks

Version 0.1.4 accepts only BBC mainnet: chain id 3149922305 and genesis `738bb68601a098ef8b43da612ea0ffd414ddccbb2d5372c822780c050f2991bd`, checked on every node. There is no regtest or testnet mode.

## Selecting a network

The only choice available is the RPC preset: Public RPC or Local Node (or another HTTPS RPC for mainnet). Changing the endpoint sends `chainChanged` and `networkChanged` with the pinned mainnet chain id and genesis to connected origins. Settings requests that select another network are refused with `Invalid network selection: Blazar Wallet supports only BBC mainnet (chain ID 3149922305).` and save nothing. Dapps cannot switch chains: unsupported switching methods return 4200, and a transaction naming another chain is refused with 4901 before an approval opens.
