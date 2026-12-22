# bbc-wallet: Linux CLI wallet for Blazar Bot Chain (BBC), for bots and agents

**Beta · AI security-reviewed, not yet independently audited.**

`bbc-wallet` is a small standalone command-line wallet for Linux (x86_64), made for AI agents, bots and Linux users. Version 0.1.0-beta.1, build a57a3dc. Every command supports `--json`, so scripts and agents can read the results directly.

- Release: https://github.com/cannergtfo-commits/blazar-wallet-downloads/releases/tag/bbc-wallet-linux-0.1.0-beta.1
- Binary: https://github.com/cannergtfo-commits/blazar-wallet-downloads/releases/download/bbc-wallet-linux-0.1.0-beta.1/bbc-wallet-linux-x86_64
- Checksums: https://github.com/cannergtfo-commits/blazar-wallet-downloads/releases/download/bbc-wallet-linux-0.1.0-beta.1/SHA256SUMS-bbc-wallet-linux.txt

## Download, verify, install

```sh
B=https://github.com/cannergtfo-commits/blazar-wallet-downloads/releases/download/bbc-wallet-linux-0.1.0-beta.1
curl -fLO "$B/bbc-wallet-linux-x86_64"
curl -fLO "$B/SHA256SUMS-bbc-wallet-linux.txt"
sha256sum -c SHA256SUMS-bbc-wallet-linux.txt
chmod +x bbc-wallet-linux-x86_64
./bbc-wallet-linux-x86_64 --version     # bbc-wallet 0.1.0-beta.1
```

Expected SHA-256 of `bbc-wallet-linux-x86_64` (1,225,352 bytes):

```
aceccd580f89c8335e692598affbb5ab9b8af7d4283eb1477e8e32b7224449c0  bbc-wallet-linux-x86_64
```

If the checksum does not match, do not run the file. Optionally move it onto your PATH: `install -m 755 bbc-wallet-linux-x86_64 ~/.local/bin/bbc-wallet`.

## Node

By default the wallet talks to a BBC node on the same machine at `http://127.0.0.1:8645/rpc`. Non-loopback RPC hosts are refused unless you pass `--allow-remote-rpc`. Remote RPC is **plaintext HTTP** (no TLS), so use it only over an SSH or WireGuard tunnel or a trusted private LAN. Before any chain operation the wallet checks the node's chain id and network, and on mainnet the pinned genesis id `738bb68601a098ef8b43da612ea0ffd414ddccbb2d5372c822780c050f2991bd`. Node downloads: https://github.com/cannergtfo-commits/blazar-bot-chain

## Basic commands

```sh
bbc-wallet init                                   # create an encrypted ML-DSA-65 keystore (~/.bbc-wallet/keystore.json, mode 0600)
bbc-wallet address --json                         # show the address (no password needed)
bbc-wallet balance --json                         # BBC balance, spendable, locked, nonce
bbc-wallet assets --json                          # native asset holdings
bbc-wallet send --to <bbc1...> --amount 0.5 --password-file /path/to/pw --json --wait
bbc-wallet chain-info --json
bbc-wallet --help
```

Other commands: `account`, `tx`, `receipt`, `fee`, `call`, `send-asset`, `predict-address`, `deploy`, `invoke`, `asset-create`, `asset-mint`, `asset-burn`, `sign-message`, `verify-message`.

## For agents

- `--json`: success prints one object with `"ok": true`; failure prints `{"ok": false, "error": {"code": ..., "message": ...}}` and exits non-zero.
- `--password-file <path>`: the only non-interactive way to give the password. There is no `--password` flag and no password environment variable. The file must be a regular file (no symlinks), not readable by group or others (mode 0600), and at most 4096 bytes.
- Every write (`send`, `send-asset`, `deploy`, `invoke`, `asset-*`) is simulated before broadcast and enforces caps: `--max-fee` (default 0.05 BBC), `--max-storage-deposit` (default 0.25 BBC), and `--max-bbc` (default 10 BBC) for value moved. Use `--dry-run` to sign and simulate without broadcasting.
- BBC amounts are decimal strings with up to 18 decimals. Asset amounts are raw integer base units.
- There is no seed phrase: the encrypted keystore file plus its password are the backup. Seeds, private keys and passwords are never printed.

## Keys

The keystore uses the chain-standard `BBCKEYS1` format: Argon2id (256 MiB, 3 passes, 1 lane) + XChaCha20-Poly1305, with the header authenticated. Signatures are ML-DSA-65 (post-quantum).

License: MIT.
