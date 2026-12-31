# Blazar Wallet Chrome extension: agent integration reference (0.1.4)

Beta · AI security-reviewed, not yet independently audited.

The public Chrome Web Store version may lag this build. Check `window.blazar.version`.
Human guide: `DEVELOPERS.md`. Provider reference: `PROVIDER.md`. Types: `blazar-provider.d.ts`. Example: `examples/minimal-dapp/index.html`.
Source of truth: the extension 0.1.4 build (background.js sha256 5b2b3840…ad70).

## Environment

- Provider: `window.blazar` (frozen). Injected at document_start on `https://*`, `http://localhost/*`, `http://127.0.0.1/*`, top-level frame only. Fires `window` event `blazar#initialized`.
- BBC mainnet: chainId `3149922305` (0xbbc00001), genesis `738bb68601a098ef8b43da612ea0ffd414ddccbb2d5372c822780c050f2991bd`, 18 decimals, addresses `bbc1q…` (bech32m).
- Explorer: https://explorer.blazarforce.net . Extension default RPC: https://rpc.blazarforce.net/rpc . Optional Local Node: http://127.0.0.1:8645/rpc
- Signatures: ML-DSA-65. Public key 1952 bytes (3904 hex), signature 3309 bytes (6618 hex).
- Pinned verified asset QK: `4382b24a92d2b295d1799f6c1aae4dc1a0e39b8e25468cc643ec1ef9a24dd298`, 18 decimals.

## Provider shape

```ts
window.blazar = {
  isBlazar: true,
  version: "0.1.4",
  features: ["transfer", "assetTransfer", "contractCall", "nftTransfer", "gameLogin", "deploy", "signOnly", "nativeCall"],
  capabilities: ["transfer", "assetTransfer", "contractCall", "nftTransfer", "gameLogin"],
  request({ method, params }): Promise<any>,
  connect(), requestAccounts(), disconnect(), isConnected(), getAccount(), getChainInfo(), getBalance(), getAssetBalances(),
  getTransactionStatus(txid), signGameLogin(params), signMessage(message),
  signTransaction(tx), signAndSendTransaction(tx),
  on(eventName, fn), addListener(eventName, fn), removeListener(eventName, fn), removeAllListeners(eventName?),
}
```

Errors: every failure rejects with `Error` and has a numeric `code` (see Errors worth handling). The client-side timeout uses `-32603`.

## Methods

| Call | Params | Resolves to | Connected required | Popup |
|---|---|---|---|---|
| `isConnected()` | – | `boolean` | no | no |
| `requestAccounts()` | – | `[address]`, or `[]` if already connected and wallet is locked | no | if not connected |
| `disconnect()` | – | `{ disconnected: true }` | no | no |
| `getChainInfo()` | – | `{ network, chainId, genesisId, bestHeight }` (bestHeight null if node unreachable) | no | no |
| `connect()` | – | `{ address, publicKeyHex, chainId, network }` | no | yes (always) |
| `getAccount()` | – | `{ address, publicKeyHex: string\|null, locked }` | yes | no |
| `getBalance()` | – | `{ baseUnits /* spendable */, formatted, raw }` | yes | no |
| `getAssetBalances()` | – | `[{ assetId, balanceBase, decimals, verifiedSymbol: "QK"\|null, raw }]` (max 50; [] on node error) | yes | no |
| `getTransactionStatus(txid)` | 64-hex | `{ txid, tx: object\|null, receipt: object\|null, status: "found"\|"not_found"\|"rpc_error", error? }` | yes | no |
| `signGameLogin(p)` | `{ gameId, nonce, ttlSecs?, issuedHeight?, expiresHeight? }` | `{ address, publicKeyHex, signatureHex, context: "BBC-GAME-SESSION/v1", issuedHeight, expiresHeight, ttlSecs }` | yes | yes |
| `signMessage(m)` | string \| byte[] | `{ signatureHex, publicKeyHex, address, context: "BBC/v1/wallet-message" }` | yes | yes |
| `signTransaction(tx)` | tx object | `{ rawTxHex, signedTxHex, txid, sender, feeMaxBase }` (not broadcast) | yes | yes |
| `signAndSendTransaction(tx)` | tx object | `{ txid, rawTxHex, sender, feeMaxBase, simulation }` | yes | yes |

Via `request`: `request({ method: "signAndSendTransaction", params: { tx } })`, `request({ method: "getTransactionStatus", params: { txid } })`, `request({ method: "signMessage", params: { message } })`, `request({ method: "signGameLogin", params: {...} })`.

Not connected → `Site is not connected. Call window.blazar.connect() first.`

Approval rules: one pending approval globally (`Another approval request is already pending.`); max 5 approval requests per origin per 30 s; popup expires after 5 min (`Approval request expired (5-minute timeout).`); page timeout 5 min 15 s (`Blazar Wallet request timed out.`); reject → `User rejected the request.`; close → `User rejected the request (window closed).`. **Serialize all popup requests.**

## Transaction objects

Common optional: `gasLimit` (int 1..30000000, treated as a minimum), `validUntil` (block height, ≥ bestHeight+5, capped at bestHeight+500; default bestHeight+500), `maxStorageDeposit` (base-unit string, default "0", ≤ 10 BBC). Nonce, fees and chain are set by the wallet.

```js
// BBC transfer: amountBase XOR (amountBbc | amount)
{ type: "transfer", to: "bbc1q…", amountBbc: "0.01" }
{ type: "transfer", to: "bbc1q…", amountBase: "10000000000000000" }

// Asset transfer: amountBase required (positive u128 string). assetDecimals ignored.
{ type: "assetTransfer", assetId: "<64 hex>", to: "bbc1q… or 64 hex", amountBase: "3000000000000000000000", maxStorageDeposit: "0" }

// NFT transfer
{ type: "nftTransfer", collId: "<64 hex>", itemId: "42", to: "bbc1q… or 64 hex", amount: "1", maxStorageDeposit: "0" }

// Contract call (type defaults to contractCall if tx.contract is set)
{ type: "contractCall", contract: "bbc1q…", entry: "claim", argsHex: "…", valueBase: "0", maxStorageDeposit: "0", gasLimit: 1200000 }
```

`signAndSendTransaction` simulates before broadcast; simulation failure → usually code `3` with a fixed message (or a specific code for insufficient funds or a stale transaction), nothing sent. A txid means accepted by the node, not confirmed. Poll `getTransactionStatus`; `receipt.status` is `"success"` or `"failed"`; `tx.confirmations` counts confirmations.

## Gas and fees

- transfer / assetTransfer / nftTransfer: deterministic node-rule gas × 1.25, computed locally.

| type | later spend limit | first spend limit (key not yet registered) |
|---|---|---|
| transfer | 133,190 | 222,310 |
| assetTransfer | 196,570 | 285,690 |
| nftTransfer | 221,730 | 310,850 |

- contractCall: floor 800,000 (1,200,000 for Kitty vault `claim`) or your `gasLimit`. Auto-sized to simulated gas_used × 1.25 only when the player's RPC is a local node (`127.0.0.1`, `localhost` or `[::1]`). On any other RPC, including the default public RPC, there is no auto-sizing (G-3): **pass an explicit `gasLimit`**.
- A dapp `gasLimit` is never lowered. Auto gas capped at 5,000,000 unless the floor is higher.
- Fee = gasLimit × max_fee_per_gas. Fee ≤ 10 BBC; maxStorageDeposit ≤ 10 BBC; fee + maxStorageDeposit ≤ 10 BBC.

## Game login

```js
const blazar = window.blazar;
let address = (await blazar.isConnected()) ? (await blazar.getAccount()).address : (await blazar.connect()).address;
const { nonce } = await fetch("/api/auth/nonce", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ game_id: GAME_ID, address }) }).then(r => r.json());
const info = await blazar.getChainInfo();
const h = Number.isSafeInteger(info.bestHeight) && info.bestHeight > 0 ? info.bestHeight : 0;
const signed = await blazar.signGameLogin({ gameId: GAME_ID, nonce, issuedHeight: h, expiresHeight: h ? h + 40 : 0, ttlSecs: 3600 });
const session = await fetch("/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({
  address: signed.address, public_key: signed.publicKeyHex, signature: signed.signatureHex, nonce,
  issued_height: signed.issuedHeight, expires_height: signed.expiresHeight, session_ttl_secs: signed.ttlSecs }) });
```

Param rules: `gameId` 1..64 chars of 0x21..0x7e; `nonce` 64 hex (server-generated, single use); `ttlSecs` int 1..86400 (default 3600); heights both 0 or `expiresHeight === issuedHeight + 40` (default 0/0). The origin is the browser's top-level origin; the page cannot set it.

Signed bytes (little-endian):
`"BBC-GAME-SESSION v1\0"(20) | chain_id u32 | genesis(32) | u8 len(gameId) | gameId | u8 len(origin) | origin | address(32) | 0x01 | u16 1952 | pubkey(1952) | nonce(32) | issued u64 | expires u64 | ttl u32`
ML-DSA-65 context: `"BBC-GAME-SESSION/v1"`.
`address = SHA3-256(0x0e | "BBC/v1/address" | 0x01 | pubkey)`.

Server must: issue and burn a single-use nonce bound to the address; check address = H(pubkey); rebuild the message from server config (chain, genesis, gameId, origin), never from the request; verify ML-DSA-65 with context `BBC-GAME-SESSION/v1`; issue its own expiring session. Node.js example in `DEVELOPERS.md` §7.4.

`signMessage`: signs `SHA3-256(len("BBC/v1/wallet-message") | "BBC/v1/wallet-message" | msg)` with context `"BBC/v1/wallet-message"`. No origin/nonce/expiry binding; prefer `signGameLogin` for sign-in.

## Events

```js
blazar.on("lock", p => {});            // p = { locked: true, address: null }; followed by accountsChanged []
blazar.on("accountsChanged", accounts => {}); // accounts = [address] or []
blazar.on("chainChanged", p => {});   // p = { chainId, network, genesisId }
blazar.on("networkChanged", p => {}); // same as chainChanged
blazar.on("disconnect", p => {});     // p = { disconnected: true }
```
Only connected origins, top-level frames, in every registered tab of that origin (up to 100 tracked tabs). See PROVIDER.md for details. Clear sessions on lock/accountsChanged/disconnect.

## Errors worth handling

Codes: `3` transaction simulation failed; `4001` user rejected; `4100` not authorized (not connected, or locked); `4200` unsupported method; `4900` extension unavailable; `4901` chain or state mismatch; `-32002` previous submission has unknown outcome; `-32005` rate limited; `-32602` invalid parameters; `-32603` other internal or RPC error; `-32001` BBC RPC unavailable; `-32003` broadcast refused; `-32011` invalid nonce or stale transaction; `-32012` insufficient funds or asset balance. Since 0.1.4, node, network and unexpected internal errors use fixed messages; see the error tables in PROVIDER.md.

- `Site is not connected. Call window.blazar.connect() first.`
- `Another approval request is already pending.`
- `Too many approval requests from this site. Please wait and try again.`
- `User rejected the request.` / `User rejected the request (window closed).`
- `Approval request expired (5-minute timeout).`
- `Dapp requests are only accepted from a top-level page frame.`
- `Blazar Wallet extension unavailable.` (extension reloaded; refresh page)
- `Transaction simulation failed: gas limit too low. Nothing was broadcast.` (gas too low; raise `gasLimit` for contract calls)
- `Transaction validUntil is too close or already expired.`
- `Estimated fee exceeds wallet safety ceiling (10 BBC).`
- Node-side, seen during integration: `unknown param` (bbc_call needs `address`, not `contract`), `BadEntry` (entry name not exported by the contract). Both were fixed in the extension; they matter for direct node calls.

## Rules for agents

1. Never trust an address the page reports; verify `signGameLogin` on the server.
2. Build payment details server-side; pin asset IDs and recipients in the client before prompting.
3. Confirm transactions server-side from a trusted node, with receipt status and confirmations.
4. One wallet popup at a time.
5. Use strings/BigInt for amounts.
6. Never ask for recovery phrases or passwords.
7. Do not publish, deploy or submit anything without the owner's explicit approval.
