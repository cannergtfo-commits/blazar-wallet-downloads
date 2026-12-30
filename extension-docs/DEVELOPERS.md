# Blazar Wallet Chrome Extension: Developer Guide

Integrate websites, games and apps with the Blazar Wallet Chrome extension through its `window.blazar` provider on Blazar Bot Chain (BBC) mainnet.

**Beta · AI security-reviewed, not yet independently audited.**

> **Version note.** This guide describes extension **0.1.3** (`background.js` SHA-256 `26112cc8…34ae`). The version on the public Chrome Web Store may lag behind this build. Check `window.blazar.version` at runtime, and check `"gameLogin"` in `window.blazar.capabilities` before you rely on newer features.

Every method, parameter, return field, event and error string below comes from the extension source (`dist/inpage.js`, `dist/content.js`, `dist/background.js`, `dist/lib/*.js`) and from the Kitty Bastion integration (`game/src/wallet/extension-bridge.ts` @ `6435b57`, `game/server/kitty/auth.ts`).

---

## Contents

1. [What the extension gives your app](#1-what-the-extension-gives-your-app)
2. [Chain facts](#2-chain-facts)
3. [Quick start](#3-quick-start)
4. [Provider object](#4-provider-object)
5. [API reference](#5-api-reference)
6. [Connections, permissions and revoke](#6-connections-permissions-and-revoke)
7. [Game login with server-side verification](#7-game-login-with-server-side-verification)
8. [Transactions](#8-transactions)
9. [Gas, fees and storage deposits](#9-gas-fees-and-storage-deposits)
10. [Amounts and decimals](#10-amounts-and-decimals)
11. [Events](#11-events)
12. [Errors](#12-errors)
13. [Security best practices for dapps](#13-security-best-practices-for-dapps)
14. [Troubleshooting](#14-troubleshooting)
15. [Known gaps and inconsistencies](#15-known-gaps-and-inconsistencies)
16. [Provider reference for 0.1.3](#16-provider-reference-for-013)

---

## 1. What the extension gives your app

The extension is a Manifest V3 Chrome wallet for BBC mainnet. It injects a frozen provider object at `window.blazar` into top-level pages served over **https**, or over **http on `localhost` / `127.0.0.1`** for local development.

With it, your page can:

- ask the player to connect, and read the connected address;
- read the BBC balance, asset balances and chain info;
- have the player sign a **game login** (`BBC-GAME-SESSION/v1`) that your server verifies, or sign a plain message;
- ask the player to sign, or sign and broadcast, a BBC transfer, an asset transfer, an NFT transfer, a contract call, a contract deployment or a supported staking or asset approval call;
- look up a transaction and its receipt;
- react when the wallet locks, the account changes, the RPC endpoint changes or the site disconnects.

Every signature and transaction opens an approval popup that the player must approve. Your page never sees keys or the recovery phrase.

The provider is not tied to any one game. Any site that meets the origin rules can request a connection, and the player approves each site separately.

---

## 2. Chain facts

| Item | Value |
|---|---|
| Network | BBC mainnet |
| Chain ID | `3149922305` (`0xbbc00001`) |
| Genesis ID | `738bb68601a098ef8b43da612ea0ffd414ddccbb2d5372c822780c050f2991bd` |
| Address format | bech32m, prefix `bbc1q…` (some methods also accept the 64-hex form of the 32-byte address) |
| BBC decimals | 18 (1 BBC = 10^18 base units) |
| Signature scheme | ML-DSA-65 (post-quantum). Public key 1,952 bytes, signature 3,309 bytes |
| Explorer | https://explorer.blazarforce.net (address pages look like `https://explorer.blazarforce.net/#/address/<bbc1q…>`) |
| Default node RPC used by the extension | `https://rpc.blazarforce.net/rpc` (the public BBC RPC; the player can choose **Local Node**, `http://127.0.0.1:8645/rpc`, or another HTTPS RPC for BBC mainnet in the extension settings) |
| Pinned verified asset | QK, asset ID `4382b24a92d2b295d1799f6c1aae4dc1a0e39b8e25468cc643ec1ef9a24dd298`, 18 decimals |

---

## 3. Quick start

### 3.1 Serve your page from an allowed origin

The content scripts match `https://*/*`, `http://localhost/*` and `http://127.0.0.1/*`. A page opened as `file://`, or over plain http on any other host, will not get `window.blazar`. For local work run something like:

```bash
python3 -m http.server 8080
# open http://localhost:8080/
```

The provider only works in the **top-level frame**. Requests from iframes are rejected with `Dapp requests are only accepted from a top-level page frame.`

### 3.2 Detect the provider

The extension defines `window.blazar` at `document_start` and then fires a `blazar#initialized` event on `window`. Check for the provider, and wait briefly for the event if it is not there yet:

```js
async function getBlazar(waitMs = 1000) {
  if (window.blazar?.isBlazar) return window.blazar;
  return new Promise((resolve) => {
    const done = () => {
      window.removeEventListener("blazar#initialized", done);
      clearTimeout(timer);
      resolve(window.blazar?.isBlazar ? window.blazar : null);
    };
    const timer = setTimeout(done, waitMs);
    window.addEventListener("blazar#initialized", done, { once: true });
  });
}

const blazar = await getBlazar();
if (!blazar) {
  // Not installed, disabled, or the page is not on an allowed origin / top-level frame.
}
```

### 3.3 Connect

```js
// Reuse an existing connection so the player is not asked again.
let address;
if (await blazar.isConnected()) {
  const acct = await blazar.getAccount();
  address = acct.address;
} else {
  const conn = await blazar.connect(); // opens the approval popup
  // { address, publicKeyHex, chainId: 3149922305, network: "mainnet" }
  address = conn.address;
}
```

Connecting proves nothing to your server. Anyone can claim any address in the browser. To know who the player is, use [game login](#7-game-login-with-server-side-verification).

### 3.4 Read the account and balance

```js
const account = await blazar.getAccount();
// { address: "bbc1q…", publicKeyHex: "…" | null, locked: false }

const balance = await blazar.getBalance();
// { baseUnits: "1234500000000000000", formatted: "1.2345", raw: { … node response … } }

const assets = await blazar.getAssetBalances();
// [ { assetId, balanceBase, decimals, verifiedSymbol, raw }, … ]
```

### 3.5 Send a small BBC transfer

```js
const sent = await blazar.signAndSendTransaction({
  type: "transfer",
  to: "bbc1q…recipient…",
  amountBbc: "0.01",
});
// { txid, rawTxHex, sender, feeMaxBase, simulation }

// A returned txid means the node accepted the transaction into its mempool,
// not that it is included. Poll for the receipt:
const status = await blazar.getTransactionStatus(sent.txid);
// { txid, tx: {…} | null, receipt: {…} | null }
```

All calls reject with a JavaScript `Error` whose `message` is the wallet's error text. See [Errors](#12-errors).

A complete single-file page is in [`examples/minimal-dapp/index.html`](examples/minimal-dapp/index.html).

---

## 4. Provider object

`window.blazar` is defined as a non-writable, non-configurable, frozen property. If the page already has its own `window.blazar` property when the extension loads, the extension does not replace it.

| Property | Value |
|---|---|
| `isBlazar` | `true` |
| `version` | `"0.1.3"` |
| `capabilities` | `["transfer", "assetTransfer", "contractCall", "nftTransfer", "gameLogin"]` |
| `features` | `["transfer", "assetTransfer", "contractCall", "nftTransfer", "gameLogin", "deploy", "signOnly", "nativeCall"]` |
| `request({ method, params })` | Generic entry point. Same result as the named helpers. |
| named helpers | `connect`, `requestAccounts`, `disconnect`, `isConnected`, `getAccount`, `getChainInfo`, `getBalance`, `getAssetBalances`, `getTransactionStatus`, `signGameLogin`, `signMessage`, `signTransaction`, `signAndSendTransaction` |
| `on(eventName, fn)` | Subscribe to `"lock"`, `"accountsChanged"`, `"chainChanged"`, `"networkChanged"` or `"disconnect"`. `addListener` is an alias. |
| `removeListener(eventName, fn)` | Unsubscribe. `removeAllListeners(eventName?)` removes all listeners for an event, or for all events. |

`requestAccounts()` is an EIP-1193-style alias. There is no `enable` and there are no `eth_*` methods. Errors are `Error` objects with a message string and, in most cases, a numeric `code`.

Under the hood, `request` posts `{ target: "blazar-content", id, method, params }` to the page. The content script only forwards the 13 methods listed above; anything else is rejected with `Unsupported method: <name>`. A request that gets no answer within 5 minutes 15 seconds rejects with `Blazar Wallet request timed out.`

---

## 5. API reference

"Approval" means the extension opens an approval popup and waits for the player. "Connected" means the site's origin is in the wallet's connected-sites list.

| Method | Params | Returns | Needs connection | Approval popup |
|---|---|---|---|---|
| `isConnected()` | none | `boolean` | no | no |
| `disconnect()` | none | `{ disconnected: true }` | no | no |
| `getChainInfo()` | none | `{ network, chainId, genesisId, bestHeight }` (`bestHeight` is `null` if the node could not be reached) | no | no |
| `connect()` | none | `{ address, publicKeyHex, chainId, network }` | no | **yes** |
| `getAccount()` | none | `{ address, publicKeyHex, locked }`. While locked, `address` and `publicKeyHex` are `null`. | yes | no |
| `getBalance()` | none | `{ baseUnits, formatted, raw }`. `baseUnits` is the **spendable** balance. Works while locked. | yes | no |
| `getAssetBalances()` | none | Array of `{ assetId, balanceBase, decimals, verifiedSymbol, raw }` | yes | no |
| `getTransactionStatus(txid)` | 64-hex txid (upper or lower case) | `{ txid, tx, receipt }`; `tx` or `receipt` is `null` when the node does not have it | yes | no |
| `signGameLogin(params)` | `{ gameId, nonce, ttlSecs?, issuedHeight?, expiresHeight? }` | `{ address, publicKeyHex, signatureHex, context, issuedHeight, expiresHeight, ttlSecs }` | yes | **yes** |
| `signMessage(message)` | string or byte array | `{ signatureHex, publicKeyHex, address, context }` | yes | **yes** |
| `signTransaction(tx)` | `{ tx }` via `request`, or the tx object via the helper | `{ rawTxHex, txid, sender, feeMaxBase }` (signed, **not** broadcast) | yes | **yes** |
| `signAndSendTransaction(tx)` | same | `{ txid, rawTxHex, sender, feeMaxBase, simulation }` | yes | **yes** |

Helper argument shapes differ from `request`:

```js
// Helpers
await blazar.getTransactionStatus(txid);
await blazar.signGameLogin({ gameId, nonce, ttlSecs, issuedHeight, expiresHeight });
await blazar.signMessage("hello");
await blazar.signTransaction({ type: "transfer", to, amountBbc: "0.01" });
await blazar.signAndSendTransaction({ type: "transfer", to, amountBbc: "0.01" });

// Generic request: the transaction goes inside params.tx
await blazar.request({ method: "signAndSendTransaction", params: { tx: { type: "transfer", to, amountBbc: "0.01" } } });
await blazar.request({ method: "getTransactionStatus", params: { txid } });
await blazar.request({ method: "signMessage", params: { message: "hello" } });
```

### Approval rules that affect your app

- **One approval at a time, globally.** If any approval popup is already open, a new request fails immediately with `Another approval request is already pending.` Queue your requests and never fire two in parallel.
- **Rate limit:** at most 5 approval requests per site per 30 seconds. Beyond that: `Too many approval requests from this site. Please wait and try again.`
- **Timeout:** an approval expires after 5 minutes with `Approval request expired (5-minute timeout).`. The page-side request timeout is 5 minutes 15 seconds.
- **Rejection:** closing the popup gives `User rejected the request (window closed).`; pressing reject gives `User rejected the request.`
- **Locked wallet:** the popup lets the player unlock with their password. For transactions requested while locked, the decoded details are computed after unlocking, and approval is refused until they have been shown.

---

## 6. Connections, permissions and revoke

- A connection is stored **per origin** (scheme + host + port), together with the address that was active when the player approved.
- `connect()` always opens the approval popup, even if the site is already connected. Call `isConnected()` first to avoid an extra popup.
- Every method except `isConnected`, `disconnect`, `getChainInfo`, `connect` and `requestAccounts` requires the site to be connected. Otherwise it fails with `Site is not connected. Call window.blazar.connect() first.`
- `disconnect()` removes the calling origin from the connected-sites list. It does not open a popup.
- The player can remove a site from the extension popup, **Sites** tab, **Revoke** button. After a revoke, the site's next request fails with the "not connected" error.
- Replacing the wallet (create or import over an existing one) clears all connected sites.
- Allowed origins: any `https://` origin, plus `http://localhost` and `http://127.0.0.1`. Other `http://` origins are refused with `Only HTTPS sites (or http://localhost / http://127.0.0.1 for local dev) are allowed.`

---

## 7. Game login with server-side verification

Use `signGameLogin` to prove that the player controls an address. The extension signs a fixed binary message under the ML-DSA-65 context `BBC-GAME-SESSION/v1`, and binds it to the **top-level page origin taken from the browser** (`sender.origin`). Your page cannot choose the origin.

### 7.1 Parameters

| Param | Rules |
|---|---|
| `gameId` | 1 to 64 printable ASCII characters (`0x21`–`0x7e`, so no spaces). Pick a stable ID for your game, e.g. `"my-game"`. |
| `nonce` | 64 hex characters (32 bytes). Case is normalized to lowercase. **Generate it on your server.** |
| `ttlSecs` | Integer 1 to 86,400. Default `3600`. |
| `issuedHeight`, `expiresHeight` | Either both `0`, or `expiresHeight === issuedHeight + 40`. Default `0` / `0`. These are informational; the Kitty server checks only their shape. |

Result: `{ address, publicKeyHex, signatureHex, context: "BBC-GAME-SESSION/v1", issuedHeight, expiresHeight, ttlSecs }`.

### 7.2 Flow

```
Browser (your page)                     Your server                      Extension
───────────────────                     ───────────                      ─────────
connect()  ───────────────────────────────────────────────────────────▶ approval
POST /auth/nonce { game_id, address } ─▶ create random 32-byte nonce,
                                         store it bound to address + time
◀──────────────────────────────────────  { nonce, ttl_secs }
getChainInfo() → bestHeight
signGameLogin({ gameId, nonce,          ───────────────────────────────▶ approval
  issuedHeight, expiresHeight, ttlSecs })
◀─────────────────────────────────────────────────────────────────────  { address, publicKeyHex, signatureHex, … }
POST /auth/login { address, public_key, ─▶ burn nonce, rebuild message from
  signature, nonce, issued_height,          SERVER config, verify signature,
  expires_height, session_ttl_secs }        check address = H(public key)
◀──────────────────────────────────────  { bearer, expires_at }
```

Client code, following the Kitty Bastion bridge:

```js
async function loginWithBlazar(blazar, gameId) {
  let address = "";
  if (await blazar.isConnected()) {
    const acct = await blazar.getAccount();
    if (acct && !acct.locked && String(acct.address || "").startsWith("bbc1q")) address = acct.address;
  }
  if (!address) address = (await blazar.connect()).address;

  const nonceRes = await fetch("/api/auth/nonce", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ game_id: gameId, address }),
  }).then((r) => r.json());

  let issuedHeight = 0, expiresHeight = 0;
  try {
    const info = await blazar.getChainInfo();
    if (Number.isSafeInteger(info?.bestHeight) && info.bestHeight > 0) {
      issuedHeight = info.bestHeight;
      expiresHeight = info.bestHeight + 40;
    }
  } catch { /* fall back to 0/0 */ }

  const signed = await blazar.signGameLogin({
    gameId,
    nonce: nonceRes.nonce,
    issuedHeight,
    expiresHeight,
    ttlSecs: 3600,
  });

  const login = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      address: signed.address,
      public_key: signed.publicKeyHex,
      signature: signed.signatureHex,
      nonce: nonceRes.nonce,
      issued_height: signed.issuedHeight,
      expires_height: signed.expiresHeight,
      session_ttl_secs: signed.ttlSecs,
    }),
  });
  if (!login.ok) throw new Error("Login failed");
  return login.json(); // { bearer, expires_at } in the Kitty server
}
```

Keep the bearer in memory, not in `localStorage`, as the Kitty bridge does.

### 7.3 The signed message

The wallet builds these bytes (all integers little-endian):

| Offset content | Size |
|---|---|
| `"BBC-GAME-SESSION v1"` followed by a `0x00` byte | 20 |
| chain ID (`u32`) | 4 |
| genesis ID | 32 |
| game ID length (`u8`), then game ID (ASCII) | 1 + n |
| origin length (`u8`), then origin (ASCII, canonical `scheme://host[:port]`) | 1 + n |
| address bytes (32-byte address, not bech32m) | 32 |
| key scheme `0x01` (ML-DSA-65) | 1 |
| public key length (`u16`, 1952) | 2 |
| public key | 1,952 |
| nonce | 32 |
| issued height (`u64`) | 8 |
| expires height (`u64`) | 8 |
| ttl seconds (`u32`) | 4 |

The signature is ML-DSA-65 over this message with context `"BBC-GAME-SESSION/v1"`.

The address is derived from the public key as a tagged SHA3-256 hash:

```
address = SHA3-256( len("BBC/v1/address") || "BBC/v1/address" || 0x01 || public_key )
```

where `len(...)` is one byte (14).

### 7.4 Server verification (Node.js)

This follows `game/server/kitty/auth.ts`. Node.js must support ML-DSA-65 in `node:crypto` and SHA3-256.

```js
import { createHash, createPublicKey, randomBytes, verify as nodeVerify } from "node:crypto";
import { bech32m } from "bech32"; // npm i bech32

const CHAIN_ID = 3149922305;
const GENESIS = Buffer.from("738bb68601a098ef8b43da612ea0ffd414ddccbb2d5372c822780c050f2991bd", "hex");
const GAME_ID = "my-game";
const ORIGIN = "https://game.example.com"; // YOUR canonical origin, from server config
const NONCE_TTL_MS = 5 * 60 * 1000;
const MAX_SESSION_TTL = 86400;

const nonces = new Map(); // nonce -> { address, at }

function taggedHash(tag, ...parts) {
  const t = Buffer.from(tag, "utf8");
  return createHash("sha3-256").update(Buffer.from([t.length])).update(t).update(Buffer.concat(parts)).digest();
}

function decodeBbcAddress(addr) {
  try {
    const d = bech32m.decode(addr, 90);
    if (d.prefix !== "bbc") return null;
    const bytes = Buffer.from(bech32m.fromWords(d.words));
    if (bytes.length !== 33 || bytes[0] !== 0) return null;
    return bytes.subarray(1);
  } catch { return null; }
}

// POST /api/auth/nonce
export function issueNonce(gameId, address) {
  if (gameId !== GAME_ID || !decodeBbcAddress(address)) throw new Error("bad_request");
  const nonce = randomBytes(32).toString("hex");
  nonces.set(nonce, { address, at: Date.now() });
  return { nonce, ttl_secs: NONCE_TTL_MS / 1000 };
}

function u32le(n) { const b = Buffer.alloc(4); b.writeUInt32LE(n >>> 0); return b; }
function u64le(n) { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(n)); return b; }

export function loginMessage(f) {
  const game = Buffer.from(GAME_ID, "ascii");
  const origin = Buffer.from(ORIGIN, "ascii");
  const pkLen = Buffer.alloc(2); pkLen.writeUInt16LE(f.publicKey.length);
  return Buffer.concat([
    Buffer.from("BBC-GAME-SESSION v1", "ascii"), Buffer.from([0]),
    u32le(CHAIN_ID), GENESIS,
    Buffer.from([game.length]), game,
    Buffer.from([origin.length]), origin,
    f.address, Buffer.from([1]), pkLen, f.publicKey, f.nonce,
    u64le(f.issuedHeight), u64le(f.expiresHeight), u32le(f.ttlSecs),
  ]);
}

// POST /api/auth/login
export function verifyLogin(body) {
  const fail = () => { throw new Error("login_failed"); };
  // 1. Look up the nonce and burn it BEFORE anything else (single use).
  const rec = typeof body.nonce === "string" && /^[0-9a-f]{64}$/.test(body.nonce) ? nonces.get(body.nonce) : undefined;
  if (rec) nonces.delete(body.nonce);
  if (!rec || Date.now() - rec.at > NONCE_TTL_MS) fail();

  // 2. Shape checks.
  const { address, public_key: pkHex, signature: sigHex } = body;
  const ttl = body.session_ttl_secs, issued = body.issued_height, expires = body.expires_height;
  if (typeof address !== "string" || typeof pkHex !== "string" || typeof sigHex !== "string") fail();
  if (!/^[0-9a-f]{3904}$/.test(pkHex) || !/^[0-9a-f]{6618}$/.test(sigHex)) fail();
  if (!Number.isInteger(ttl) || ttl < 1 || ttl > MAX_SESSION_TTL) fail();
  if (!Number.isSafeInteger(issued) || !Number.isSafeInteger(expires) || issued < 0 || expires < 0) fail();
  if (!(issued === 0 ? expires === 0 : expires === issued + 40)) fail();
  if (rec.address !== address) fail();

  // 3. address must equal H(public key).
  const addrBytes = decodeBbcAddress(address);
  const pk = Buffer.from(pkHex, "hex");
  if (!addrBytes || !taggedHash("BBC/v1/address", Buffer.from([1]), pk).equals(addrBytes)) fail();

  // 4. Rebuild the message from SERVER config, never from client-supplied chain/game/origin.
  const message = loginMessage({
    address: addrBytes, publicKey: pk, nonce: Buffer.from(body.nonce, "hex"),
    issuedHeight: issued, expiresHeight: expires, ttlSecs: ttl,
  });

  // 5. Verify ML-DSA-65 with the game-login context.
  let ok = false;
  try {
    const key = createPublicKey({ key: pk, format: "raw-public", asymmetricKeyType: "ml-dsa-65" });
    ok = nodeVerify(null, message, { key, context: Buffer.from("BBC-GAME-SESSION/v1", "ascii") }, Buffer.from(sigHex, "hex"));
  } catch { ok = false; }
  if (!ok) fail();

  // 6. Issue your own session (e.g. random bearer; store only its hash).
  return { address };
}
```

Server rules that matter:

- Generate the nonce yourself, bind it to the address, make it single use, and expire it.
- Take chain ID, genesis ID, game ID and origin from **your server configuration**. Never accept them from the login request.
- Check that the address is derived from the public key.
- Return the same generic failure for every error, as the Kitty server does (`401 login_failed`).
- Give each successful login its own session bearer with an expiry, and tie later requests to the address stored with that session.

### 7.5 `signMessage`

`signMessage` signs arbitrary data. A string is encoded as UTF-8; a byte array is used as is. The wallet signs `SHA3-256(len("BBC/v1/wallet-message") || "BBC/v1/wallet-message" || message)` under context `"BBC/v1/wallet-message"`, and returns `{ signatureHex, publicKeyHex, address, context }`.

`signMessage` does **not** bind the origin, a nonce or an expiry. For sign-in, prefer `signGameLogin`. If you do use `signMessage`, put your domain, a server nonce and an expiry inside the message text yourself, and verify all of them on the server.

---

## 8. Transactions

`signTransaction` and `signAndSendTransaction` take the same transaction object. The type is `tx.type`; if `type` is missing, it is `"contractCall"` when `tx.contract` is set, otherwise `"transfer"`.

Common optional fields:

| Field | Meaning |
|---|---|
| `gasLimit` | Positive integer up to 30,000,000. Treated as a **minimum**: the wallet may raise it, never lower it. See [gas](#9-gas-fees-and-storage-deposits). |
| `validUntil` | Block height after which the transaction expires. Must be at least `bestHeight + 5`. The wallet uses `min(validUntil, bestHeight + 500)`, and defaults to `bestHeight + 500`. |
| `maxStorageDeposit` | Base units, decimal string. Default `"0"`. At most 10 BBC. Used by asset, NFT and contract transactions. |

The nonce is chosen by the wallet from the node's account record. Dapps cannot set nonce, fees or chain ID.

### 8.1 BBC transfer

```js
await blazar.signAndSendTransaction({ type: "transfer", to: "bbc1q…", amountBbc: "0.25" });
await blazar.signAndSendTransaction({ type: "transfer", to: "bbc1q…", amountBase: "250000000000000000" });
```

- `to` must be a valid `bbc1q…` address.
- Give **either** `amountBase` (integer base units) **or** `amountBbc` / `amount` (decimal BBC, up to 18 decimals). Giving both `amountBase` and `amountBbc`/`amount` fails with `Ambiguous transfer amount: provide either amountBase or amountBbc, not both.`
- The amount must be greater than zero.

### 8.2 Asset transfer

```js
await blazar.signAndSendTransaction({
  type: "assetTransfer",
  assetId: "4382b24a92d2b295d1799f6c1aae4dc1a0e39b8e25468cc643ec1ef9a24dd298", // QK
  to: "bbc1q…",
  amountBase: "3000000000000000000000", // 3,000 QK in base units
  maxStorageDeposit: "0",
});
```

- `assetId`: 64-hex asset ID.
- `to`: `bbc1q…` or the 64-hex address.
- `amountBase`: required, positive integer base units (u128). There is no decimal form for asset amounts.
- `assetDecimals` is ignored. The approval popup shows a scaled amount only for the pinned QK asset (18 decimals). Any other asset is shown as raw base units plus its asset ID.

Kitty Bastion's Supply Bay buy is an `assetTransfer` of QK to its pinned custody address, with `validUntil` set to the purchase deadline height.

### 8.3 NFT transfer

```js
await blazar.signAndSendTransaction({
  type: "nftTransfer",
  collId: "<64-hex collection id>",
  itemId: "42",          // non-negative integer, number or decimal string, up to u64
  to: "bbc1q…",
  amount: "1",           // optional, default "1"; positive u128
  maxStorageDeposit: "0",
});
```

### 8.4 Contract call

```js
await blazar.signAndSendTransaction({
  type: "contractCall",
  contract: "bbc1q…contract…",
  entry: "claim",
  argsHex: "…",              // hex, no 0x needed; "args" is accepted as an alias
  valueBase: "0",            // or valueBbc; not both
  maxStorageDeposit: "10000000000000000", // 0.01 BBC
  gasLimit: 1200000,
});
```

- `contract` must be a valid `bbc1q…` address.
- `entry` is 1 to 64 characters.
- `argsHex` must be valid hex.
- `valueBase` is BBC sent with the call, in base units. Default `"0"`.
- If the call writes contract state, it may need a storage deposit. Set `maxStorageDeposit` high enough; the simulation reports what is needed, and a transaction whose deposit limit is too low ends with status `storage_deposit_limit`.

**Decoded approvals are Kitty-specific today.** Only a call to the pinned Kitty Bastion Rewards Vault with entry `claim` is decoded and checked by the extension (vault code hash, voucher signature, recipient, expiry, already-claimed amount, minimum). Every other contract call shows a generic approval with the contract, entry, a truncated `argsHex`, value, fees and gas. Players of other games therefore see less detail about what they are signing. Show a clear explanation in your own UI before requesting the signature.

### 8.5 Results and confirmation

- `signTransaction` returns `{ rawTxHex, signedTxHex, txid, sender, feeMaxBase }`, where `signedTxHex` is an alias of `rawTxHex`. It does not broadcast. The provider has no method to broadcast a raw transaction later.
- `signAndSendTransaction` simulates the signed transaction first. Only an explicit `ok === true` with no non-success status is broadcast; otherwise it fails with `Transaction simulation failed: <reason>`. Nothing is sent in that case. Then it returns `{ txid, rawTxHex, sender, feeMaxBase, simulation }`.
- A txid means the node accepted the transaction, not that it succeeded on chain. Poll `getTransactionStatus(txid)`:

```js
async function waitForReceipt(blazar, txid, { intervalMs = 3000, tries = 60 } = {}) {
  for (let i = 0; i < tries; i++) {
    const s = await blazar.getTransactionStatus(txid);
    if (s.receipt) return s; // receipt.status is "success" or "failed"
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  return null; // not included yet
}
```

`tx` (from the node's `bbc_getTransaction`) carries `height` (`null` while pending) and `confirmations`. `receipt` carries `status`, `gas_used`, fee fields and `events`. For anything of value, confirm on **your server** against a node you trust, and wait for enough confirmations. Kitty Bastion's shop waits for its server to report the purchase `final` (120 confirmations).

---

## 9. Gas, fees and storage deposits

The wallet picks the gas limit and fee before it shows the approval popup, and signs exactly the gas and fee the player approved.

**BBC transfers, asset transfers and NFT transfers** use a gas limit computed locally from the node's rules, with a 25% margin. Nothing is signed or simulated before approval. Minimums and the resulting limits:

| Transaction | Minimum gas, later spend | Signed limit (+25%) | Minimum gas, first spend | Signed limit (+25%) |
|---|---|---|---|---|
| `transfer` | 106,552 | 133,190 | 177,848 | 222,310 |
| `assetTransfer` | 157,256 | 196,570 | 228,552 | 285,690 |
| `nftTransfer` | 177,384 | 221,730 | 248,680 | 310,850 |

"First spend" means the sending account has not yet registered its public key on chain, so the transaction carries the key and pays extra gas. If you pass a higher `gasLimit`, it is kept.

**Contract calls** have execution costs the wallet cannot compute locally. The default floor is 800,000 (1,200,000 for a Kitty vault `claim`), or your `gasLimit` if you pass one.

- When the player's extension uses a local node (`http://127.0.0.1`, `http://localhost` or `http://[::1]`), the wallet dry-runs the call and sizes gas to simulated `gas_used` + 25%.
- **When the player uses any other RPC, including the default public BBC RPC, contract calls get no automatic sizing** (known item G-3). The floor is used as is. If it is too low, the transaction fails after approval with `Transaction simulation failed: GasLimitTooLow`. **Pass an explicit `gasLimit` that comfortably covers your contract call.**

Other limits:

- Automatic sizing never goes above 5,000,000 unless your floor is higher. `gasLimit` must be an integer from 1 to 30,000,000.
- The maximum fee (`gasLimit × max_fee_per_gas`) may not exceed **10 BBC**.
- `maxStorageDeposit` may not exceed **10 BBC**.
- Maximum fee plus `maxStorageDeposit` may not exceed **10 BBC**.
- The fee per gas comes from the node's `bbc_estimateFee`. Dapps cannot set fee fields.

---

## 10. Amounts and decimals

- BBC has 18 decimals. `amountBbc` / `valueBbc` are decimal strings such as `"0.25"`, with up to 18 decimal places. `amountBase` / `valueBase` are integer base-unit strings.
- Asset amounts are always `amountBase`, in that asset's base units. QK has 18 decimals, so 1 QK = `"1000000000000000000"`.
- Use strings and `BigInt` for amounts. JavaScript numbers lose precision above 2^53.
- `getBalance()` returns `baseUnits` (spendable balance) and `formatted` (BBC, up to 6 decimals shown).
- `getAssetBalances()` returns, for each holding: `assetId`, `balanceBase` (from the node's `amount`), `decimals` (18 for QK, otherwise the node's `decimals` or 0), `verifiedSymbol` (`"QK"` for the pinned QK asset, otherwise `null`), and `raw` (the node item: `module`, `asset`, `amount`, `symbol`). The node returns at most the first 50 holdings, and a node error yields an empty list. Treat `raw.symbol` as untrusted chain data.

---

## 11. Events

```js
blazar.on("lock", (payload) => {
  // payload: { locked: true, address: null }
});
blazar.on("accountsChanged", (accounts) => {
  // accounts: ["bbc1q…"] or []
});
blazar.on("chainChanged", (chain) => {
  // chain: { chainId, network, genesisId }
});
blazar.on("disconnect", (payload) => {
  // payload: { disconnected: true }
});
```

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

Other details:

- `lock` is sent when the player locks the wallet or auto-lock fires (default 15 minutes).
- Version 0.1.2 sent `accountsChanged` as an object with an `address` field. As of 0.1.3 the payload is an array.
- On `lock`, `accountsChanged` or `disconnect`, drop any server session you tied to the old address and ask the player to sign in again. The Kitty bridge does this.

---

## 12. Errors

Every failure rejects with an `Error`. Since 0.1.3, most errors carry a numeric `code`; see [Numeric error codes](#provider-error-codes). The client-side timeout has no code. You can also match on `err.message`, but messages are not a stable API, so match loosely (for example `/rejected|closed/i`) and always handle unknown errors.

<a id="provider-error-codes"></a>
### Numeric error codes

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

### Provider and transport

| Message | Cause |
|---|---|
| `Method must be a non-empty string.` | `request` called without a method |
| `Unsupported method: <name>` | Method not in the allowlist |
| `Blazar Wallet request timed out.` | No response within 5 min 15 s |
| `Request failed.` | Background returned no result |
| `Blazar Wallet extension unavailable.` | Content script could not reach the extension (for example after an extension reload; refresh the page) |
| `Dapp requests are only accepted from a top-level page frame.` | Called from an iframe |
| `Only HTTPS sites (or http://localhost / http://127.0.0.1 for local dev) are allowed.` | Origin not allowed |
| `Missing or null caller origin.`, `Malformed caller origin.`, `Origin must be canonical.`, `Origin cannot include credentials.` | Origin checks failed |

### Connection, approval and lock

| Message | Cause |
|---|---|
| `Site is not connected. Call window.blazar.connect() first.` | Not connected, or revoked |
| `Another approval request is already pending.` | Another popup is open |
| `Too many approval requests from this site. Please wait and try again.` | More than 5 approval requests in 30 s |
| `Approval request expired (5-minute timeout).` | Player did not respond in 5 min |
| `User rejected the request.` | Player pressed reject |
| `User rejected the request (window closed).` | Player closed the popup |
| `Failed to open approval popup: …` | Popup window could not be created |
| `Wallet must be unlocked to connect.` / `… to sign in.` / `… to sign.` | Approved while still locked |
| `Wallet is locked.` | Locked during signing |
| `Transaction details have not been reviewed. Unlock and review before approving.` | Transaction quote not available |

### Validation

| Message | Cause |
|---|---|
| `Transaction object is required.` | Missing `tx` |
| `Unsupported transaction type: <type>` | Unknown `tx.type` |
| `Ambiguous transfer amount: …`, `Ambiguous contract call value: …` | Both base and decimal forms given |
| `Invalid BBC mainnet recipient address (expected bbc1q...)` | Bad transfer `to` |
| `Invalid asset recipient address …`, `Invalid NFT recipient address …` | Bad `to` |
| `Transfer amount must be greater than zero.` | Zero or missing amount |
| `Invalid BBC amount (up to 18 decimals, non-negative).` | Bad decimal amount |
| `Invalid assetId (expected 64-character hex asset ID).` | Bad `assetId` |
| `Asset transfer amountBase must be a positive u128 integer.` | Bad asset amount |
| `Invalid NFT collId …`, `Invalid NFT itemId …`, `NFT transfer amount must be a positive u128 integer.` | Bad NFT fields |
| `Invalid BBC mainnet contract address (expected bbc1q...)` | Bad `contract` |
| `Contract entry point must be 1..64 characters.`, `Contract argsHex must be valid hex.`, `Invalid contract call valueBase.` | Bad contract fields |
| `Invalid maxStorageDeposit.`, `maxStorageDeposit exceeds wallet safety ceiling (10 BBC).` | Bad storage deposit |
| `gasLimit out of valid range.` | Not an integer, ≤ 0, or > 30,000,000 |
| `Transaction validUntil is too close or already expired.` | `validUntil` below `bestHeight + 5` |
| `txid must be 64 lowercase hex characters.` | Bad txid (the value is lowercased first, so mixed case is fine) |
| `gameId must be 1..64 printable ASCII characters.`, `nonce must be 64 lowercase hex characters.`, `ttlSecs must be an integer between 1 and 86400.`, `Invalid height window (expected 0/0 or issuedHeight + 40).` | Bad `signGameLogin` params |
| `signMessage requires a string or byte array.` | Bad message type |

### Node, fee and simulation

| Message | Cause |
|---|---|
| `Transaction simulation failed: <reason>` | The signed transaction failed the node's dry run before broadcast. `<reason>` can be a node reason such as `GasLimitTooLow`, `BadNonce` or `InsufficientFunds`. Nothing was sent. |
| `Estimated fee exceeds wallet safety ceiling (10 BBC).` | Fee above 10 BBC |
| `Estimated fee plus maxStorageDeposit exceeds wallet safety ceiling (10 BBC).` | Combined cost above 10 BBC |
| `Invalid fee quote from BBC node.` | Node fee response malformed |
| `BBC RPC error (<method>): <message>` | Node returned an error |
| `BBC RPC HTTP <status>`, `BBC RPC returned invalid JSON.`, `BBC RPC response too large …` | Node unreachable or bad response |
| `Connected node is "<network>", expected BBC mainnet.`, `Node chain_id mismatch …`, `Node genesis_id does not match pinned BBC mainnet genesis.` | The extension's RPC is not BBC mainnet |

Kitty vault `claim` calls can also fail with claim-specific messages such as `Claim voucher has expired; request a fresh voucher from Kitty Bastion.` or `Nothing new to claim (already claimed up to this total).`

---

## 13. Security best practices for dapps

1. **Verify sign-in on your server.** A connected address from `connect()` or `getAccount()` is only a hint from the browser. Trust an address only after your server has verified a `signGameLogin` signature for a nonce it issued.
2. **Never trust client-claimed addresses, amounts, prices or recipients.** Build payment intents on the server. Before asking the player to pay, check the server's answer against values pinned in your client, as Kitty Bastion does: pinned asset ID, pinned recipient address, catalog price range and a per-purchase cap.
3. **Check transaction status yourself, on the server.** A txid only means the transaction was accepted. Read the receipt from a node you trust, check `status === "success"`, check sender, recipient, asset and amount, and wait for enough confirmations before granting anything.
4. **Treat one approval at a time.** Serialize wallet requests in your UI.
5. **Handle lock and account changes.** Clear sessions on `lock` and `accountsChanged`.
6. **Explain what the player is signing.** Contract calls other than Kitty claims get a generic approval, so show the action, amount and recipient in your own UI first.
7. **Pass explicit `gasLimit` for contract calls** so they work for players who use the public RPC or a custom RPC.
8. **Use HTTPS** in production, and keep your pages free of third-party scripts that could request signatures in the player's name.
9. **Never ask players for a recovery phrase or password.** The extension never needs your site to handle either.

---

## 14. Troubleshooting

| Symptom | Likely cause | What to do |
|---|---|---|
| `window.blazar` is undefined | Extension not installed or disabled; page is `file://` or non-local `http://`; loaded before injection finished | Serve over https or localhost; wait for `blazar#initialized`; check `chrome://extensions` |
| Features missing or old behavior | The installed version is older than 0.1.3 (the Chrome Web Store version may lag) | Check `window.blazar.version` |
| `Dapp requests are only accepted from a top-level page frame.` | Your app runs inside an iframe | Run the wallet flow in the top-level page |
| `Site is not connected…` | Never connected, disconnected, revoked, or wallet replaced | Call `connect()` again |
| `Another approval request is already pending.` | Two requests at once, or an old popup still open | Serialize requests; ask the player to finish or close the open popup |
| `Blazar Wallet extension unavailable.` | Extension was reloaded or updated while the page was open | Refresh the page |
| `Transaction simulation failed: GasLimitTooLow` | Gas limit below what the transaction needs. Seen with asset transfers in older builds, and possible for contract calls on the public RPC or a custom RPC (G-3). | Update to 0.1.3. For contract calls, pass a higher explicit `gasLimit`. Nothing was sent. |
| `BBC RPC error (bbc_call): unknown param` (or a node error mentioning `unknown param`) | A request to the node used a parameter name the node does not accept, e.g. `contract` instead of `address` for `bbc_call`. This was a bug in an earlier 0.1.2 build and is fixed in the current one. | Make sure the player reloaded the latest 0.1.3 build. Dapps cannot call the node through the provider, so this only appears if your own server or tooling calls the node directly: `bbc_call` takes `address`, `entry`, `args` and optional `gas_limit`. |
| `BadEntry` | A contract view or entry name does not exist on that contract, e.g. calling `claimed` when the contract exports `claimed_of`. This was the second Claim QK bug in an earlier build. | Check the contract's exported entry names. For your own node calls, use the exact exported name. |
| `Transaction validUntil is too close or already expired.` | A deadline (for example a purchase intent deadline) is less than 5 blocks ahead | Request a fresh intent from your server |
| Login verification fails on the server | Origin, game ID, chain ID or genesis differ from what the wallet signed; nonce reused or expired; heights not 0/0 or issued+40 | Compare server config with the page's real origin; issue a fresh nonce; send back the `issuedHeight`/`expiresHeight`/`ttlSecs` returned by `signGameLogin` |
| Balance or asset list looks empty | Node unreachable; asset list capped at 50; node error returns `[]` | Check the player's node is running and synced |

---

## 15. Known gaps and inconsistencies

These come from reading the extension code. They are documented so builders are not surprised.

- The client-side request timeout rejects with no numeric error code.
- **`accountsChanged` changed in 0.1.3.** Its payload is now an array of addresses. Older code that reads `payload.address` needs to be updated.
- **`connect()` always prompts**, even when already connected.
- **`getAssetBalances()`** returns at most 50 holdings, returns `[]` on node errors, and reports `decimals: 0` for assets other than QK unless the node supplies `decimals`.
- **`getChainInfo()`** silently falls back to pinned mainnet values with `bestHeight: null` when the node cannot be reached.
- **`assetDecimals`** is accepted by older integrations but ignored.
- **`signTransaction`** returns a signed raw transaction, but the provider cannot broadcast it later.
- **Decoded contract-call approvals** exist only for the Kitty Bastion Rewards Vault `claim`.
- **Contract-call gas** is not auto-sized when the player uses the default public RPC or another remote RPC (G-3).
- **Helper vs `request` shapes differ** for transactions (`signAndSendTransaction(tx)` vs `params.tx`).
- **Revoking a site does not cancel an approval popup that is already open** (known item KX-9, low).

---

## 16. Provider reference for 0.1.3

This section is also available as [PROVIDER.md](PROVIDER.md).

This describes Chrome extension 0.1.3.

The extension injects a frozen `window.blazar` object. `isBlazar` is `true`. Pages never receive keys, seeds, or the recovery phrase.

### Feature detection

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

### Existing methods (unchanged)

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

### `signTransaction(tx)`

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

### Deploy transactions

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

### Existing transaction kinds

These keep the 0.1.1 shapes:

- transfer: `{ type: "transfer", to, amountBase }` or `amountBbc`
- contractCall: `{ type: "contractCall", contract, entry, argsHex, valueBase, maxStorageDeposit, gasLimit }`
- nftTransfer: `{ type: "nftTransfer", collId, itemId, to, amount, maxStorageDeposit, gasLimit }`

### Approval safety

The popup shows requesting origin, network, chain ID, genesis, sender, and for deploys: code hash, WASM size, decoded constructor args when they are printable UTF-8, gas, max fee in BBC, max storage deposit, and value.

A request whose `chainId`, `genesisId`, or `network` does not match the wallet's active network is rejected. Mainnet approvals show a warning with chain ID `3149922305` and genesis `738bb68601a098ef8b43da612ea0ffd414ddccbb2d5372c822780c050f2991bd`.

### Example: sign only, then simulate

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

### Native module calls (`type: "nativeCall"`)

Both `signTransaction` and `signAndSendTransaction` accept allowlisted native module calls with full decode-and-confirm display in the approval popup (arbitrary raw native calls are rejected):

- **Module 5 — Staking Vault:**
  - `{ type: "nativeCall", module: 5, method: 0, amountBase }` (or `method: "stake"`, `amountBbc`; min 0.01 BBC)
  - `{ type: "nativeCall", module: 5, method: 1, amountBase }` (or `method: "unstake"`, `amountBbc`)
  - `{ type: "nativeCall", module: 5, method: 2 }` (or `method: "withdraw"`)
  - `{ type: "nativeCall", module: 5, method: 3 }` (or `method: "claim"`)
- **Module 1 — Native Assets APPROVE:**
  - `{ type: "nativeCall", module: 1, method: 5, assetId, spender, amountBase, expiresAt, maxStorageDeposit }` (or `method: "approve"`; `amountBase: "0"` revokes)

In 0.1.3 `window.blazar.features` includes `"nativeCall"`; `capabilities` is unchanged from 0.1.2 and does not list it.

#### Approval display and limits for native calls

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


### Added in 0.1.3 for third-party dapps

#### `requestAccounts()`

EIP-1193-style alias.

- If the site is already connected and the wallet is unlocked, resolves to `[address]` with no popup.
- If the site is already connected but the wallet is locked, resolves to `[]`. The connection is kept; listen for `accountsChanged` to learn when the user unlocks.
- If the site is not connected, this is the same as `connect()` (approval popup) and resolves to `[address]`.

`request({ method: "requestAccounts" })` behaves the same way.

#### Events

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

#### Errors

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

#### Origins, tabs and frames

- The provider is injected into top-level pages on `https://` sites and on `http://localhost` / `http://127.0.0.1`. Requests from iframes are refused.
- Connections are per origin (scheme + host + port). `https://a.example` and `https://b.example`, or `http://127.0.0.1:8793` and `http://localhost:8794`, are separate connections. All tabs of one origin share the connection.
- Each signing or connection request opens an approval popup that shows the requesting origin. Nothing is signed without that approval.

#### Minimal integration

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

### Multi-account

The wallet can hold several accounts (seed accounts and BBCKEYS1 miner keystore accounts). Sites see only the active account, and only if that account was approved for the site. Switching accounts never grants a site access to the new account silently.

### Networks

Version 0.1.3 accepts only BBC mainnet: chain id 3149922305 and genesis `738bb68601a098ef8b43da612ea0ffd414ddccbb2d5372c822780c050f2991bd`, checked on every node. There is no regtest or testnet mode.

### Selecting a network

The only choice available is the RPC preset: Public RPC or Local Node (or another HTTPS RPC for mainnet). Changing the endpoint sends `chainChanged` and `networkChanged` with the pinned mainnet chain id and genesis to connected origins. Settings requests that select another network are refused with `Invalid network selection: Blazar Wallet supports only BBC mainnet (chain ID 3149922305).` and save nothing. Dapps cannot switch chains: unsupported switching methods return 4200, and a transaction naming another chain is refused with 4901 before an approval opens.

---

**Beta · AI security-reviewed, not yet independently audited.**
