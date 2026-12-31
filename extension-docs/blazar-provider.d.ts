/**
 * TypeScript types for the Blazar Wallet Chrome extension provider (window.blazar), version 0.1.4.
 * Beta · AI security-reviewed, not yet independently audited.
 * Derived from dist/inpage.js, dist/content.js and dist/background.js of the 0.1.4 build.
 */

export type Hex = string;
export type BbcAddress = string;
/** Integer base units as a decimal string. */
export type BaseUnits = string;

export interface ConnectResult {
  address: BbcAddress;
  publicKeyHex: Hex;
  chainId: number;
  network: string;
}

export interface AccountResult {
  address: BbcAddress | null;
  publicKeyHex: Hex | null;
  locked: boolean;
}

export interface ChainInfoResult {
  network: string;
  chainId: number;
  genesisId: Hex;
  bestHeight: number | null;
}

export interface BalanceResult {
  /** Spendable balance in base units. */
  baseUnits: BaseUnits;
  formatted: string;
  raw: unknown;
}

export interface AssetBalance {
  assetId: Hex;
  balanceBase: BaseUnits;
  decimals: number;
  verifiedSymbol: "QK" | null;
  raw: unknown;
}

export interface TransactionStatusResult {
  txid: Hex;
  /** Node bbc_getTransaction result ({ txid, height, confirmations, raw }) or null. */
  tx: null | { txid: Hex; height: number | null; confirmations: number; raw: Hex; [k: string]: unknown };
  /** Node bbc_getReceipt result ({ txid, status: "success" | "failed", gas_used, events, ... }) or null. */
  receipt: null | { txid: Hex; status: string; gas_used: number; events: unknown[]; [k: string]: unknown };
  status: "found" | "not_found" | "rpc_error";
  /** Present when status is "rpc_error". */
  error?: { code: -32603; message: string };
}

export interface GameLoginParams {
  /** 1..64 printable ASCII characters (0x21..0x7e). */
  gameId: string;
  /** 64 hex characters, issued by your server. */
  nonce: Hex;
  /** Integer 1..86400, default 3600. */
  ttlSecs?: number;
  /** Both 0, or expiresHeight === issuedHeight + 40. Default 0. */
  issuedHeight?: number;
  expiresHeight?: number;
}

export interface GameLoginResult {
  address: BbcAddress;
  publicKeyHex: Hex;
  signatureHex: Hex;
  context: "BBC-GAME-SESSION/v1";
  issuedHeight: number;
  expiresHeight: number;
  ttlSecs: number;
}

export interface SignMessageResult {
  signatureHex: Hex;
  publicKeyHex: Hex;
  address: BbcAddress;
  context: "BBC/v1/wallet-message";
}

interface TxCommon {
  /** Integer 1..30,000,000. Treated as a minimum; the wallet may raise it. */
  gasLimit?: number;
  /** Block height, >= bestHeight + 5; capped at bestHeight + 500. */
  validUntil?: number;
}

export type TransferTx = TxCommon & {
  type?: "transfer";
} & (
  | { to: BbcAddress; amountBase: BaseUnits; amountBbc?: never; amount?: never }
  | { to: BbcAddress; amountBbc: string; amountBase?: never }
  | { to: BbcAddress; amount: string; amountBase?: never }
);

export interface AssetTransferTx extends TxCommon {
  type: "assetTransfer";
  assetId: Hex;
  to: BbcAddress | Hex;
  amountBase: BaseUnits;
  maxStorageDeposit?: BaseUnits;
}

export interface NftTransferTx extends TxCommon {
  type: "nftTransfer";
  collId: Hex;
  itemId: number | string;
  to: BbcAddress | Hex;
  /** Default "1". */
  amount?: BaseUnits;
  maxStorageDeposit?: BaseUnits;
}

export type ContractCallTx = TxCommon & {
  type?: "contractCall";
  contract: BbcAddress;
  entry: string;
  argsHex?: Hex;
  args?: Hex;
  maxStorageDeposit?: BaseUnits;
} & ({ valueBase?: BaseUnits; valueBbc?: never } | { valueBbc?: string; valueBase?: never });

/** See PROVIDER.md for the deploy fields. */
export type DeployTx = TxCommon & {
  argsHex?: Hex;
  saltHex?: Hex;
  maxStorageDeposit?: BaseUnits;
  valueBase?: "0";
} & ({ codeHex: Hex; code?: never } | { code: Hex | Uint8Array | number[]; codeHex?: never }) & (
  | { kind: "deploy"; type?: "deploy" }
  | { type: "deploy"; kind?: "deploy" }
);

/** See PROVIDER.md for supported native module calls. */
export type NativeCallTx = TxCommon & { type: "nativeCall"; maxStorageDeposit?: BaseUnits } & (
  | { module: 5; method: 0 | 1 | "stake" | "unstake"; amountBase: BaseUnits }
  | { module: 5; method: 0 | 1 | "stake" | "unstake"; amountBbc: string }
  | { module: 5; method: 2 | 3 | "withdraw" | "claim" }
  | { module: 1; method: 5 | "approve"; assetId: Hex; spender: BbcAddress; amountBase: BaseUnits; expiresAt: number | string }
);

export type BlazarTx = TransferTx | AssetTransferTx | NftTransferTx | ContractCallTx | DeployTx | NativeCallTx;

export interface SignedTxResult {
  rawTxHex: Hex;
  txid: Hex;
  sender: BbcAddress;
  feeMaxBase: BaseUnits;
}

export interface SentTxResult extends SignedTxResult {
  simulation: unknown;
  submission?: "unknown" | "found_after_error";
  warning?: string;
}

export interface LockEventPayload {
  locked: true;
  address: null;
}

export type AccountsChangedPayload = BbcAddress[];

export interface ChainChangedPayload {
  chainId: number;
  network: string;
  genesisId: Hex;
}

export type BlazarMethod =
  | "connect" | "requestAccounts" | "disconnect" | "isConnected" | "getAccount" | "getChainInfo" | "getBalance"
  | "getAssetBalances" | "getTransactionStatus" | "signGameLogin" | "signMessage"
  | "signTransaction" | "signAndSendTransaction";

export interface BlazarProvider {
  readonly isBlazar: true;
  readonly version: string;
  readonly capabilities: readonly string[];
  readonly features: readonly string[];
  request(args: { method: BlazarMethod | string; params?: Record<string, unknown> }): Promise<unknown>;
  connect(): Promise<ConnectResult>;
  requestAccounts(): Promise<BbcAddress[]>;
  disconnect(): Promise<{ disconnected: true }>;
  isConnected(): Promise<boolean>;
  getAccount(): Promise<AccountResult>;
  getChainInfo(): Promise<ChainInfoResult>;
  getBalance(): Promise<BalanceResult>;
  getAssetBalances(): Promise<AssetBalance[]>;
  getTransactionStatus(txid: Hex): Promise<TransactionStatusResult>;
  signGameLogin(params: GameLoginParams): Promise<GameLoginResult>;
  signMessage(message: string | number[] | Uint8Array): Promise<SignMessageResult>;
  signTransaction(tx: DeployTx): Promise<SignedTxResult & { signedTxHex: Hex; codeHash: Hex; wasmBytes: number; saltHex: Hex; contractAddress: BbcAddress }>;
  signTransaction(tx: BlazarTx): Promise<SignedTxResult & { signedTxHex: Hex }>;
  signAndSendTransaction(tx: BlazarTx): Promise<SentTxResult>;
  on(eventName: "lock", fn: (payload: LockEventPayload) => void): void;
  on(eventName: "accountsChanged", fn: (payload: AccountsChangedPayload) => void): void;
  on(eventName: "chainChanged" | "networkChanged", fn: (payload: ChainChangedPayload) => void): void;
  on(eventName: "disconnect", fn: (payload: { disconnected: true }) => void): void;
  addListener(eventName: "lock", fn: (payload: LockEventPayload) => void): void;
  addListener(eventName: "accountsChanged", fn: (payload: AccountsChangedPayload) => void): void;
  addListener(eventName: "chainChanged" | "networkChanged", fn: (payload: ChainChangedPayload) => void): void;
  addListener(eventName: "disconnect", fn: (payload: { disconnected: true }) => void): void;
  addListener(eventName: string, fn: (payload: unknown) => void): void;
  on(eventName: string, fn: (payload: unknown) => void): void;
  removeListener(eventName: string, fn: (payload: unknown) => void): void;
  removeAllListeners(eventName?: string): void;
}

declare global {
  interface Window {
    blazar?: BlazarProvider;
  }
  interface WindowEventMap {
    "blazar#initialized": Event;
  }
}
