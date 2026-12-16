**Beta · AI security-reviewed, not yet independently audited**

Blazar Wallet v0.1.0-beta for Windows (build 63a1e1d). This is the first public beta.

- BBC balance, send and receive, with a transaction tracker
- Ethereum, Base, Polygon and Solana assets: view, send and receive
- On-chain DEX (beta) on Blazar Bot Chain: swaps and liquidity
- BBC staking vault
- Atomic swaps: Coming soon

**Beta limits:** DEX swaps are capped at 10 BBC per swap and 50 BBC per rolling 24 hours until there is an independent audit. Start small.

**You need your own BBC node for now:** https://github.com/cannergtfo-commits/blazar-bot-chain

**Unsigned build:** Windows SmartScreen may show "Windows protected your PC". Verify the SHA-256, then click **More info**, then **Run anyway**.

**Verify:**
```
Get-FileHash .\blazar-wallet-0.1.0-beta-windows-x86_64.zip -Algorithm SHA256
```
It must match `SHA256SUMS.txt`:
```
c258d0ded00c77738ecaf27ead2047cab7efcaf7c1836818dab3702351effb0b  blazar-wallet-0.1.0-beta-windows-x86_64.zip
```
blazar-wallet.exe inside the zip: `06991ca5b8dda81e6803591d0602c6ec6585a1960c8e2ae8cdf4fc58f045592d`

Unzip, keep `blazar-wallet.exe` and `ui\` together, and double-click `blazar-wallet.exe`. (`start-blazar-wallet.cmd` is for the developer's own PC folder.)
