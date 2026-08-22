export type AssetTransferCategory = "external" | "erc20" | "erc721" | "erc1155" | "internal";

export interface Erc1155Metadata {
  tokenId: string;
  value: string;
}

export interface RawContract {
  address: string | null;
  value: string | null;
  decimal: string | null;
}

export interface TransferMetadata {
  blockTimestamp: string;
}

export interface AlchemyAssetTransfer {
  blockNum: string;
  uniqueId?: string;
  hash: string;
  from: string;
  to: string | null;
  value: number | null;
  erc721TokenId?: string | null;
  erc1155Metadata?: Erc1155Metadata[] | null;
  tokenId?: string | null;
  asset: string | null;
  category: string;
  rawContract?: RawContract;
  metadata?: TransferMetadata;
}

export interface AlchemyGetAssetTransfersParams {
  fromBlock?: string;
  toBlock?: string;
  fromAddress?: string;
  toAddress?: string;
  category: string[];
  withMetadata?: boolean;
  excludeZeroValue?: boolean;
  maxCount?: string | number;
  pageKey?: string;
}

export interface AlchemyGetAssetTransfersResponse {
  transfers: AlchemyAssetTransfer[];
  pageKey?: string;
}

export type TransferDirection = "SEND" | "RECEIVE";

export interface ProcessedTransfer {
  raw: AlchemyAssetTransfer;
  direction: TransferDirection;
  timestamp: string; // ISO string format
  blockNumber: number;
}
