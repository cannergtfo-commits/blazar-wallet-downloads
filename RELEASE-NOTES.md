**Beta · AI security-reviewed, not yet independently audited**

Blazar Wallet v0.2.0-beta for Windows (build 2e9017f), December 21, 2026. Size: 97,330,742 bytes (92.8 MB).

**New in v0.2.0-beta**

- New **Arcade** tab featuring **Kitty Bastion**, a bundled game that the wallet runs through a hash-verified release game host
- Kitty Bastion: claim QK rewards from the on-chain rewards vault, and confirm each in-game purchase yourself in the wallet

**Also included (from v0.1.0-beta)**

- On-chain DEX (beta) on Blazar Bot Chain: swaps and liquidity
- Native BBC assets, with QK artwork
- BBC balance, send and receive, with a live transaction tracker that confirms when a transaction's receipt shows success
- Ethereum, Base, Polygon and Solana assets: view, send and receive
- BBC staking vault
- Atomic swaps: Coming soon

**Beta limits:** DEX swaps are capped at 10 BBC per swap and 50 BBC per rolling 24 hours until there is an independent audit. Start small.

**You need your own BBC node for now:** https://github.com/cannergtfo-commits/blazar-bot-chain

**Unsigned build:** Windows SmartScreen may show "Windows protected your PC". Verify the SHA-256, then click **More info**, then **Run anyway**.

**Verify:**
```
Get-FileHash .\blazar-wallet-0.2.0-beta-windows-x86_64.zip -Algorithm SHA256
```
It must match `SHA256SUMS.txt`:
```
d86d47f4f4f17690ba4c6a5d8fc1928e67c2f135bc75225f2b752f7c5e9e5507  blazar-wallet-0.2.0-beta-windows-x86_64.zip
```
blazar-wallet.exe inside the zip: `61092bd6395dcc3b7808af63ddecd833507e68b388bcab834a0d5dc4aaf69626`

Unzip, keep `blazar-wallet.exe`, `ui\`, `game-dist\` and `manifest.json` together, and double-click `blazar-wallet.exe`.
