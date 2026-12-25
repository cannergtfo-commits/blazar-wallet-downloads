# Blazar Wallet

> **Beta · AI security-reviewed, not yet independently audited**

Blazar Wallet is a desktop wallet for Windows. This repository holds the downloadable builds, checksums and docs only. It does not contain the wallet source code.

## What it does

- **Blazar Bot Chain (BBC):** see your balance, and send and receive BBC and BBC assets, with a live transaction tracker that confirms when a transaction's receipt shows success.
- **Other networks:** view, send and receive assets on Ethereum, Base, Polygon and Solana. Every send is previewed and confirmed by you.
- **Arcade:** a new Arcade tab featuring **Kitty Bastion**, a bundled game that the wallet runs through a hash-verified release game host. Claim QK rewards from the on-chain rewards vault, and confirm each in-game purchase yourself in the wallet.
- **On-chain DEX (beta):** swap BBC and BBC assets on Blazar Bot Chain, and add or remove liquidity in pools.
- **Native BBC assets and QK artwork:** BBC assets show with their own artwork, including the QK icon.
- **Staking:** stake and unstake BBC in the on-chain staking vault, and see your position (staked, warming up, unbonding).
- **Atomic swaps:** simplified mainnet atomic swaps for BBC/POL and BBC/Base USDC. SOL atomic swaps: Coming soon.
- Your keys stay on your PC in an encrypted wallet file. The wallet talks only to 127.0.0.1 on your own computer.

## Beta limits

- DEX swaps are capped at **10 BBC per swap** and **50 BBC per rolling 24 hours**. These limits stay in place until there is an independent audit.
- Start with small amounts, and back up your recovery phrase offline. There is no recovery if you lose it.

## Download

Get the latest build from the [Releases](https://github.com/cannergtfo-commits/blazar-wallet-downloads/releases) page:

- [`blazar-wallet-0.2.0-beta.1-windows-x86_64.zip`](https://github.com/cannergtfo-commits/blazar-wallet-downloads/releases/download/v0.2.0-beta.1/blazar-wallet-0.2.0-beta.1-windows-x86_64.zip): Windows 10/11, 64-bit (release [v0.2.0-beta.1](https://github.com/cannergtfo-commits/blazar-wallet-downloads/releases/tag/v0.2.0-beta.1))
- `SHA256SUMS.txt`: the SHA-256 checksum of the zip

### Install

1. Unzip the file to a folder, for example `C:\BlazarWallet`. Keep `blazar-wallet.exe` and the `ui` folder together.
2. Double-click `blazar-wallet.exe`, or double-click `start-blazar-wallet.cmd`. Either one opens the wallet in its own window.
3. The Arcade needs the `game-dist` folder and `manifest.json` next to `blazar-wallet.exe` to start Kitty Bastion. The v0.2.0-beta.1 zip does not include them, so the Arcade shows Kitty Bastion as not enabled; the rest of the wallet works normally.

### Windows SmartScreen warning

This build is **not code-signed**, so Windows may show "Windows protected your PC". Check the SHA-256 first (below). If it matches, click **More info**, then **Run anyway**.

### Verify the SHA-256

In PowerShell, in the folder where you downloaded the zip:

```powershell
Get-FileHash .\blazar-wallet-0.2.0-beta.1-windows-x86_64.zip -Algorithm SHA256
```

Compare the result with the line for the zip in `SHA256SUMS.txt` on the same release. For v0.2.0-beta.1 (December 25, 2026, build f88b1cb):

```
15a1af6024acec2ec5ce173d116800427a87ff6c9ee17bf46f892b2800c5eec4  blazar-wallet-0.2.0-beta.1-windows-x86_64.zip
```

The `blazar-wallet.exe` inside the zip has SHA-256:

```
934ae987629190154e3c5ccab1e3c66fbd0a533bf1cc75228e090c94b919a52c
```

If a hash does not match, do not run the file.

## You need your own BBC node (for now)

There is no hosted public BBC server yet. To use BBC features, run your own Blazar Bot Chain node on the same PC. The wallet connects to a local node only (default `http://127.0.0.1:8645/rpc`). Node downloads and setup are in [cannergtfo-commits/blazar-bot-chain](https://github.com/cannergtfo-commits/blazar-bot-chain); the starter packs there include a ready mainnet node.

Ethereum, Base, Polygon and Solana use public RPC providers and do not need a BBC node.

## License

MIT. See [LICENSE](LICENSE).

## Linux CLI wallet for bots and agents (bbc-wallet)

**Beta · AI security-reviewed, not yet independently audited.**

`bbc-wallet` is a small standalone command-line wallet for Blazar Bot Chain on Linux (x86_64), made for AI agents, bots and Linux users. It creates an encrypted ML-DSA-65 key, shows balances and asset holdings, sends BBC and native assets, and can deploy and call contracts. Every command supports `--json`. It is separate from the Windows desktop wallet above. Version 0.1.0-beta.1 (build a57a3dc).

- Release page: [bbc-wallet Linux 0.1.0-beta.1](https://github.com/cannergtfo-commits/blazar-wallet-downloads/releases/tag/bbc-wallet-linux-0.1.0-beta.1)
- Download: [bbc-wallet-linux-x86_64](https://github.com/cannergtfo-commits/blazar-wallet-downloads/releases/download/bbc-wallet-linux-0.1.0-beta.1/bbc-wallet-linux-x86_64) (1,225,352 bytes)
- Checksums: [SHA256SUMS-bbc-wallet-linux.txt](https://github.com/cannergtfo-commits/blazar-wallet-downloads/releases/download/bbc-wallet-linux-0.1.0-beta.1/SHA256SUMS-bbc-wallet-linux.txt)
- Agent guide: [README-bbc-wallet-linux.md](README-bbc-wallet-linux.md)

SHA-256:

```
aceccd580f89c8335e692598affbb5ab9b8af7d4283eb1477e8e32b7224449c0  bbc-wallet-linux-x86_64
```

### Basic UI for people (Linux)

People who prefer a simple window over the command line can use `bbc-wallet-ui`. It opens in your browser on this computer only. You can create or unlock a wallet, copy your address, see your BBC balance and asset holdings, send BBC or an asset after a confirmation screen, and check a transaction's status. It uses the same encrypted wallet file as the command-line wallet.

- Release page: [bbc-wallet Linux 0.1.0-beta.1 with basic UI](https://github.com/cannergtfo-commits/blazar-wallet-downloads/releases/tag/bbc-wallet-linux-0.1.0-beta.1-ui)
- UI download: [bbc-wallet-ui-linux-x86_64](https://github.com/cannergtfo-commits/blazar-wallet-downloads/releases/download/bbc-wallet-linux-0.1.0-beta.1-ui/bbc-wallet-ui-linux-x86_64) (1,232,928 bytes)
- CLI download in the same release: [bbc-wallet-linux-x86_64](https://github.com/cannergtfo-commits/blazar-wallet-downloads/releases/download/bbc-wallet-linux-0.1.0-beta.1-ui/bbc-wallet-linux-x86_64) (unchanged)
- UI guide: [README-linux-wallet-ui.md](https://github.com/cannergtfo-commits/blazar-wallet-downloads/releases/download/bbc-wallet-linux-0.1.0-beta.1-ui/README-linux-wallet-ui.md)
- Checksums: [SHA256SUMS.txt](https://github.com/cannergtfo-commits/blazar-wallet-downloads/releases/download/bbc-wallet-linux-0.1.0-beta.1-ui/SHA256SUMS.txt)

SHA-256 of the UI:

```
7547efdfbc14f7fa8b1971ce14c7d127dc95dd5416468a7967db61c9ed493939  bbc-wallet-ui-linux-x86_64
```

```sh
U=https://github.com/cannergtfo-commits/blazar-wallet-downloads/releases/download/bbc-wallet-linux-0.1.0-beta.1-ui
curl -fLO "$U/bbc-wallet-ui-linux-x86_64"
curl -fLO "$U/SHA256SUMS.txt"
sha256sum -c --ignore-missing SHA256SUMS.txt
chmod +x bbc-wallet-ui-linux-x86_64
./bbc-wallet-ui-linux-x86_64
```

`SHA256SUMS.txt` also lists the source archive, which is not published, so use `--ignore-missing`. The command-line instructions below are unchanged.

### Download, verify, install

```sh
B=https://github.com/cannergtfo-commits/blazar-wallet-downloads/releases/download/bbc-wallet-linux-0.1.0-beta.1
curl -fLO "$B/bbc-wallet-linux-x86_64"
curl -fLO "$B/SHA256SUMS-bbc-wallet-linux.txt"
sha256sum -c SHA256SUMS-bbc-wallet-linux.txt
chmod +x bbc-wallet-linux-x86_64
./bbc-wallet-linux-x86_64 --version
```

If the checksum does not match, do not run the file.

### Basic commands

```sh
bbc-wallet init                  # create an encrypted keystore
bbc-wallet address --json        # show the address
bbc-wallet balance --json        # BBC balance
bbc-wallet send --to <bbc1...> --amount 0.5 --password-file /path/to/pw --json --wait
```

`--json` prints one JSON object per command. `--password-file` lets agents unlock the keystore without a terminal prompt; there is no `--password` flag.

### Node

By default `bbc-wallet` talks to a local BBC node at `http://127.0.0.1:8645/rpc`. Remote RPC needs `--allow-remote-rpc` and is plaintext HTTP, so use it only over an SSH or WireGuard tunnel or a trusted private LAN.
